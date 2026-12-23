import * as T from 'three';
import {GLTFLoader} from './lib/GLTFLoader.js';
import {clone} from './lib/SkeletonUtils.js';
const PI=Math.PI,clamp=T.MathUtils.clamp,vec=(...p)=>new T.Vector3(...p);
const rgb=(x)=>new T.Color(x);
const material=(color,extra)=>new T.MeshStandardMaterial({color,...extra});
function mesh(parent,geo,mat,x=0,y=0,z=0){
 const obj=new T.Mesh(geo,mat);parent.add(obj);obj.position.set(x,y,z);obj.receiveShadow=obj.castShadow=true;return obj;
}
function block(parent,x,y,z,w,h,d,color){return mesh(parent,new T.BoxGeometry(w,h,d),material(color),x,y,z)}
const fade=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
export async function create(canvas,progress){
 const mobile=matchMedia('(pointer:coarse)').matches;
 const renderer=new T.WebGLRenderer({canvas,antialias:!mobile,powerPreference:'high-performance'});
 const scene=new T.Scene(), cam=new T.PerspectiveCamera(58,1,.06,26000);
 scene.add(cam);
 function resize(){
    renderer.setPixelRatio(Math.min(devicePixelRatio,Math.sqrt((mobile?1200000:2400000)/(innerWidth*innerHeight)),2));
    renderer.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();
 }
 resize();addEventListener('resize',resize);
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
 const light=new T.DirectionalLight(0xfff0e2,2.72);
 scene.add(light,light.target,new T.HemisphereLight(0xdbeaff,0x9fa9c2,1.91));
 light.castShadow=true;light.shadow.mapSize.setScalar(mobile?1024:2048);
 Object.assign(light.shadow.camera,{left:-28,right:28,top:28,bottom:-28,near:.2,far:160});
 light.shadow.camera.updateProjectionMatrix();light.shadow.bias=-.00022;light.shadow.normalBias=.028;
 scene.fog=new T.FogExp2(0xcadcec,.000097);
 const sky=new T.Mesh(new T.SphereGeometry(18000,48,28),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,vertexShader:`varying vec3 v; void main(){ v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
 fragmentShader:`varying vec3 v;
 float rnd(vec2 p){return fract(sin(dot(p,vec2(33.47,74.93)))*25376.392);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(rnd(i),rnd(i+vec2(1,0)),f.x),mix(rnd(i+vec2(0,1)),rnd(i+1.),f.x),f.y);}
 void main(){vec3 d=normalize(v);float y=clamp(d.y,0.,1.);
 vec3 sky=mix(vec3(.78,.86,.94),vec3(.032,.157,.349),pow(smoothstep(0.,.74,y),.58));
 vec2 p=d.xz*3./(.06+y);float a=n(p)*.48+n(p*2.1)*.24+n(p*4.2)*.15+n(p*8.4)*.08+n(p*16.8)*.05;
 sky=mix(sky,vec3(1.,.97,.94),smoothstep(.47,.72,a)*.72*smoothstep(.02,.15,y));
 float sun=max(0.,dot(d,normalize(vec3(-.86,.29,-.36))));
 gl_FragColor=vec4(sky+vec3(1.,.84,.63)*(.37*pow(sun,12.)+.65*pow(sun,110.)+4.*pow(sun,1900.)),1.);
 #include <colorspace_fragment>
 }`}));
 sky.renderOrder=-2;scene.add(sky);
 const bin=async url=>{const r=await fetch(url);if(!r.ok)throw Error(url);return r.arrayBuffer()};
 const loader=new GLTFLoader(),tex=new T.TextureLoader(),assets={};
 const list='jiho_ride soft_boot ski_boots carving_skis ski_poles snowboard ski_lodge loaded_ski_rack snowy_pine hatchback chairlift_quad_chair chairlift_line_tower chairlift_bottom_station winter_grip locker_room_tall_lockers locker_room_floor'.split(' ');
 let done=0;
 const [{instance},buf,snow,rock]=await Promise.all([bin('ride.wasm').then(b=>WebAssembly.instantiate(b)),bin('alps.bin'),tex.loadAsync('snow.webp'),tex.loadAsync('rock.webp'),
 ...list.map(async name=>{assets[name]=await loader.loadAsync('models/'+name+'.glb');progress(6+72*(++done/list.length))})]);
 const p=instance.exports;p._initialize();p.reset(1,2997,0,3);
 const r=new Float64Array(p.memory.buffer,p.state(),32),dem=new Int16Array(buf);
 const {ground,snow:sample,center,clearance}=p;
 for(const t of [rock,snow]){t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;t.anisotropy=4}
 function place(name,parent,x,y,z,rot=0,scale=1){
    const obj=clone(assets[name].scene);
    obj.position.set(x,y,z);obj.rotation.y=rot;obj.scale.setScalar(scale);
    obj.traverse(m=>{if(m.isMesh){m.castShadow=m.receiveShadow=true;m.frustumCulled=!m.isSkinnedMesh}});
    parent.add(obj);return obj;
 }
 let seed=42391;
 function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const terrain=new T.Group();scene.add(terrain);
 function grid(cols,rows,point,mat,peaks=false){
    const vs=[],uv=[],ix=[],cs=[];
    for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
      let [x,y,z,c]=point(i,j);vs.push(x,y,z);uv.push(x/(peaks?280:6),z/(peaks?280:6));cs.push(c,c,c);
      if(i&&j){let k=i*(cols+1)+j;ix.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1)}
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(vs,3));g.setIndex(ix);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
    const ns=g.attributes.normal;
    for(let i=0;i<ns.count;i++){
      const shade=peaks?fade(.58,.86,ns.getY(i)+.145*(rand()-.5)):.5+.5*fade(.28,.8,ns.getY(i));
      const t=cs[i*3]*shade;cs[i*3]=.06+.85*t;cs[i*3+1]=.078+.88*t;cs[i*3+2]=.11+.89*t;
    }
    g.setAttribute('color',new T.Float32BufferAttribute(cs,3));
    const o=mesh(terrain,g,mat);o.castShadow=false;o.receiveShadow=!peaks;return o;
 }
 const powder=material(0xffffff,{map:snow,vertexColors:true,roughness:.94});
 powder.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.86,0.92,0.98),0.39);')};
 // Near snow uses the same diagonal split and spacing as the C++ contact sampler.
 const strips=[];
 for(let i=-1;i<25;i++){
    const strip=grid(360,128,(k,j)=>{
       const x=i*128+k,z=(j-180)*1.5,d=clearance(x,z);
       const c=(x>20&&d>0?.86:.99)+.035*rand();
       return [x,sample(x,z),z,c]
    },powder);
    strips.push({strip,x:i*128+64});
 }
 const alps=material(0xffffff,{vertexColors:true,roughness:1});
 alps.onBeforeCompile=shader=>{
    shader.uniforms.stone={value:rock};
    shader.fragmentShader='uniform sampler2D stone;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 cliff=vSlopeUV;
    float crag=texture2D(stone,cliff/385.).g;
    diffuseColor.rgb*=.82+crag*.55;
    `);
    shader.vertexShader='varying vec2 vSlopeUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vSlopeUV=vec2(position.z+.36*position.x,position.y-.39*position.x);');
    shader.fragmentShader='varying vec2 vSlopeUV;\n'+shader.fragmentShader;
 };
 function noise(x,y){
   const a=Math.floor(x),b=Math.floor(y);
   const hash=(u,v)=>{let h=Math.imul(u,32571)^Math.imul(v,53987);h=Math.imul(h^(h>>>13),1597334677);return ((h^(h>>>16))>>>0)/4294967295};
   let i=fade(0,1,x-a),j=fade(0,1,y-b);
   return (1-j)*((1-i)*hash(a,b)+i*hash(a+1,b))+j*((1-i)*hash(a,b+1)+i*hash(a+1,b+1))
 }
 function ridge(x,z){
    let u=clamp(505-(.92*x-.392*z)/53.1,0,1022),t=clamp(301-(.392*x+.92*z)/53.1,0,766);
    const k=Math.floor(t)*1024+Math.floor(u),a=u%1,b=t%1;
    const elev=(dem[k]*(1-a)+dem[k+1]*a)*(1-b)+(dem[k+1024]*(1-a)+dem[k+1025]*a)*b-1550;
    const d=Math.hypot(Math.max(0,Math.abs(x-1500)-1500),z);
    let rough=0;
    for(let s=480;s>24;s*=.47)rough+=s*(.28-Math.abs(.5-noise((x+.35*z)/s,(z-.55*x)/s)))*.62;
    rough+=rand()*16;
    const foothill=sample(clamp(x,0,3100),clamp(z,-267,267))-22+fade(270,610,d)*(110+rough*.72);
    const y=T.MathUtils.lerp(foothill,elev+rough,fade(320,1050,d));
    return [x,y,z,.94+rand()*.08];
 }
 grid(400,400,(i,j)=>ridge(1500+56*(i-200),56*(j-200)),alps,true);
 // Overlapping fine banks join the distant DEM to the playable edges.
 for(let side of [-1,1])grid(58,330,(i,j)=>ridge(-100+i*10,side*250+(side>0?j:j-58)*10),alps,true);
 progress(86);
 const village=new T.Group();scene.add(village);
 for(const s of [-1,1]){
   place('ski_lodge',village,-3.1,-.12,10*s,PI,.54);
   place('loaded_ski_rack',village,-10.96,0,6.85*s,PI);
   place('hatchback',village,-24,0,s*7,1.46);
   place('ski_lodge',village,-4,-.12,43*s,PI+.3*s,.82);
 }
 for(const s of [-1,1])block(village,-.6,2.1,s*4,.27,4.2,.27,0x29333a);
 block(village,-.6,4.15,0,.32,1.14,8.7,0x222e33);
 const sign=document.createElement('canvas');sign.width=1024;sign.height=128;
 let ctx=sign.getContext('2d');ctx.font='bold 76px Arial';ctx.fillStyle='#fff';ctx.textAlign='center';ctx.fillText('S N O W D I V E',512,94);
 const banner=mesh(village,new T.PlaneGeometry(7.6,.98),new T.MeshBasicMaterial({map:new T.CanvasTexture(sign),transparent:true}),-.77,4.14,0);
 banner.rotation.y=-PI/2;
 place('chairlift_bottom_station',village,8,-.14,-26,0,.9);
 const cable=x=>sample(x,0)+10*fade(0,65,x-8)*fade(0,70,3005-x)+3.2;
 const line=[];
 for(let x=8;x<=3008;x+=20)line.push(vec(x,cable(x),-24));
 scene.add(new T.Line(new T.BufferGeometry().setFromPoints(line),new T.LineBasicMaterial({color:0x202932})));
 const towers=[];
 for(let x=75;x<2980;x+=100)towers.push(place('chairlift_line_tower',scene,x,cable(x)-12.7,-25));
 const chairs=Array.from({length:13},()=>place('chairlift_quad_chair',scene,0,0,0,0,.95));
 const room=new T.Group();scene.add(room);room.position.set(-15,-20,0);
 block(room,0,-.07,0,6,.1,6,0x665548);
 for(let i=-2;i<=2;i++){
    place('locker_room_tall_lockers',room,1.55,0,i*1.18,PI);
    for(let j=-2;j<=2;j++)place('locker_room_floor',room,i*1.2,0,j*1.2);
 }
 const lamp=new T.PointLight(0xffe4bc,9,5);lamp.position.set(.1,2,0);room.add(lamp);
 const cells=new Map(),obstacles=[],trees=[],rocks=[],flags=[];
 function obstacle(x,z,radius,h){
    const obj={x,z,radius,y:ground(x,z),h};obstacles.push(obj);
    const i=Math.floor(x/20);if(!cells.has(i))cells.set(i,[]);cells.get(i).push(obj);return obj;
 }
 for(let k=0;k<4000;k++){
   const x=rand()*3100-50,z=rand()*454-227;
   if(Math.abs(z+25)<6||clearance(x,z)<6||x<28&&Math.abs(z)<33)continue;
   let scale=.45+rand()*.69;
   if(k%7===0){
     let o=obstacle(x,z,1.45*scale,2.85*scale);rocks.push([x,o.y+.17,z,scale,rand()*6.28]);
   }else{
     let o=obstacle(x,z,.24*scale,12*scale);trees.push([x,o.y-.24,z,scale,rand()*6.28]);
   }
 }
 for(const right of [-1,1])for(let i=0;i<42;i++){
    let x=3015-i*4.3,z=right*(16+rand()*14);
    if(Math.abs(z+24)>3){let o=obstacle(x,z,.22,11);trees.push([x,o.y-.12,z,.75+rand()*.45,rand()*6])}
 }
 for(let x=45;x<2995;x+=28)for(let side of [-1,1]){
   let z=center(x)+side*16;flags.push([x,ground(x,z),z,1,0])
 }
 const layers=[];
 function layer(src,points,distance,shadow,min=0){
   const base=new T.Group();base.add(src);base.updateMatrixWorld(true);
   const group=[];
   src.traverse(o=>{
    if(!o.isMesh)return;
    const obj=new T.InstancedMesh(o.geometry,o.material,points.length);obj.frustumCulled=false;
    obj.castShadow=shadow;obj.receiveShadow=true;scene.add(obj);group.push([obj,o.matrixWorld.clone()]);
   });
   const temp=new T.Object3D(),mx=new T.Matrix4();
   layers.push((x,z)=>{
      let n=0;
      for(const [a,b,c,s,t] of points){
        const d=(x-a)**2+(z-c)**2;if(d>distance**2||d<min*min)continue;
        temp.scale.setScalar(s);temp.rotation.y=t;temp.position.set(a,b,c);temp.updateMatrix();
        for(const [o,offset] of group)o.setMatrixAt(n,mx.multiplyMatrices(temp.matrix,offset));
        n++;
      }
      for(const [o] of group){o.count=n;o.instanceMatrix.needsUpdate=true}
   });
 }
 const pine=assets.snowy_pine.scene;
 const treeRange=mobile?68:102;
 layer(pine,trees,treeRange,true);
 // Render the actual snow-covered pine into a transparent impostor for distant trees.
 const targetTree=new T.WebGLRenderTarget(384,600,{samples:2});
 const photo=new T.Scene(),pineCam=new T.OrthographicCamera(-4.5,4.5,13.5,-.2,1,40);
 pineCam.position.set(0,0,20);
 photo.add(pine.clone(),new T.HemisphereLight(0xdbeaff,0x9fa9c2,2.2));
 const fill=new T.DirectionalLight(0xfffaf4,2.4);fill.position.set(-1,1.4,1);photo.add(fill);
 renderer.setClearColor(0,0);renderer.setRenderTarget(targetTree);renderer.render(photo,pineCam);renderer.setRenderTarget(null);
 const distant=new T.Group();
 const branches=new T.MeshBasicMaterial({map:targetTree.texture,side:T.DoubleSide,alphaTest:.37});
 for(let i=0;i<2;i++)mesh(distant,new T.PlaneGeometry(9,13.7),branches,0,6.65,0).rotation.y=i*PI/2;
 layer(distant,trees,725,false,treeRange);
 const boulders=new T.Group();
 mesh(boulders,new T.DodecahedronGeometry(1.8,0),material(0xa39894,{map:rock,flatShading:true}),0,.26,0).scale.set(1.14,1.2,1);
 mesh(boulders,new T.DodecahedronGeometry(1.72,0),material(0xf7fbff),0,1.37,0).scale.set(1,.63,.9);
 layer(boulders,rocks,420,true);
 const flag=new T.Group();
 block(flag,0,1.25,0,.049,2.5,.049,0x3e4850);block(flag,0,2.05,0,.08,.96,.58,0xff4716);block(flag,0,2.35,0,.09,.08,.59,0xffffff);layer(flag,flags,360,true);

 const pivot=new T.Group(),body=new T.Group();scene.add(pivot);pivot.add(body);
 const model=place('jiho_ride',body,0,0,0),bone=k=>model.getObjectByName(k);
 const mask=mesh(bone('head'),new T.SphereGeometry(.1,24,16),material(0x17212e),0,-.009,.039);
 mask.scale.set(1,.78,1.1);
 const mixer=new T.AnimationMixer(model);
 const [walk,idle]=['walk','idle'].map(name=>mixer.clipAction(T.AnimationClip.findByName(assets.jiho_ride.animations,name)).play());
 const shoes=[],skis=[],poles=[],hands=[];
 for(const side of [-1,1]){
    const suf=side===1?'_L':'_R';
    const ankle=bone('foot'+suf);
    let foot=place('soft_boot',ankle,0,-.084,.053,-PI/2);foot.scale.z*=side;
    let boot=place('ski_boots',ankle,0,-.086,.052,-PI/2,.93);boot.scale.z*=side;shoes.push([foot,boot]);
    skis.push(place('carving_skis',pivot,side*.165,.01,0,PI/2));
    const stick=new T.Group();bone('hand'+suf).add(stick);
    const pole=place('ski_poles',stick,0,-.49,0);pole.rotation.z=-PI/2;poles.push(stick);
    const hand=new T.Group();cam.add(hand);hands.push(hand);
    const gl=place('winter_grip',hand,0,0,0,PI/2,1.12);gl.scale.z*=side;
    const sleeve=mesh(hand,new T.CylinderGeometry(.062,.09,.49,16),material(0x1278ad),0,0,.255);sleeve.rotation.x=-PI/2;
    const cuff=mesh(hand,new T.CylinderGeometry(.064,.065,.07,16),material(0x121c25),0,0,.04);cuff.rotation.x=-PI/2;
    const grip=new T.AnimationMixer(gl);grip.clipAction(assets.winter_grip.animations[0]).play();hand.userData.grip=grip;
 }
 const board=place('snowboard',pivot,0,.008,0,PI/2);
 const bootRoom=place('ski_boots',room,.45,.03,.12,0),bootRoom2=place('soft_boot',room,.45,.03,-.15,0);
 const liftSeat=place('chairlift_quad_chair',scene,0,0,0);
 const focus=vec(),target=vec(),v=vec();
 let lx=-1e5,lz=-1e5,time=0;
 const flakes=Array.from({length:240},()=>[rand(),rand()-.5,rand()]);
 const particles=new Float32Array(240*3),dust=new T.BufferGeometry();
 dust.setAttribute('position',new T.BufferAttribute(particles,3));
 const spray=new T.Points(dust,new T.PointsMaterial({color:0xf8fdff,size:.046,transparent:true,opacity:.49,depthWrite:false}));spray.frustumCulled=false;scene.add(spray);
 function draw(g,dt){
    time+=dt;
    let {x,z,heading,look,pitch,first,mode,kit,speed,walkSpeed}=g;
    const demo=mode==='title',plaza=mode==='plaza',lift=mode==='lift',run=mode==='ride',flat=kit&&plaza,fit=mode==='fit';
    if(demo){x=3000;z=3;kit=2;heading=PI+.17;first=false}
    const ride=run||mode==='summit'||demo;
    const isBoard=kit===2;
    const y=lift?cable(x)-2.3:ground(x,z)+(run?r[5]:0);
    if(Math.abs(lx-x)+Math.abs(lz-z)>10){
       for(const fn of layers)fn(x,z);
       for(const {strip,x:k} of strips)strip.visible=Math.abs(k-x)<860;
       for(const tower of towers)tower.visible=Math.abs(tower.position.x-x)<530;
       lx=x;lz=z;
    }
    village.visible=x<520&&!fit;room.visible=fit;terrain.visible=!fit;
    liftSeat.visible=lift;
    if(lift)liftSeat.position.set(x,cable(x)-2.8,-24);
    for(let i=0;i<chairs.length;i++){
       const t=Math.floor((x-time*8)/52)*52+time*8+(i-6)*52;
       const c=chairs[i];c.visible=t>10&&t<2995&&(!lift||Math.abs(t-x)>14);
       if(c.visible)c.position.set(t,cable(t)-2.73,-24);
    }
    const cos=Math.cos(heading),sin=Math.sin(heading);
    const slope=demo?-.048:ride?Math.atan((ground(x+cos,z+sin)-ground(x-cos,z-sin))*.5):0;
    const airborne=run&&r[5]>.06,down=run&&r[8]>0;
    const lean=run?clamp(r[4]*.50+r[7]*.45,-.82,.82):0;
    const crouch=demo?.12:ride?.16+.24*Math.abs(lean)+.20*Number(g.tuck)+.16*Number(airborne)+r[13]*.2:0;
    const turn=isBoard&&(ride||flat)?(demo?1.22:1.34):0;
    pivot.position.set(x,y+.025,z);
    pivot.rotation.set(airborne?-.10+clamp(-r[21]*.024,-.35,.40):-slope,PI/2-heading+(plaza&&!kit?g.walkAngle:0),run?r[6]*.75:0,'YXZ');
    body.rotation.set(ride&&!down?slope*.55:0,turn,0,'ZXY');body.position.set(0,.018,0);
    if(down){
       const drop=clamp(r[8]*2,0,1);
       pivot.rotation.x+=drop*(r[8]>=1?r[9]:1.48);
       pivot.rotation.z+=drop*(r[8]>=1?r[24]:.6);
       body.position.y=-.75*drop;pivot.position.y+=.68*drop;
    }
    pivot.visible=!fit&&(!first||lift||!plaza||!!kit);body.visible=!first&&!lift;
    board.visible=isBoard;skis.forEach(s=>s.visible=kit===1);poles.forEach(s=>s.visible=kit===1&&!first);
    shoes.forEach(([a,b])=>{a.visible=kit!==1;b.visible=kit===1});
    const weight=!kit?clamp(walkSpeed/1.5,0,1):0;
    walk.setEffectiveWeight(weight);idle.setEffectiveWeight(1-weight);
    walk.timeScale=walkSpeed*walk.getClip().duration/1.32;
    mixer.update(dt);
    // Reset non-animated offsets when leaving a carve or returning to the plaza.
    bone('spine').rotation.set(0,0,0);
    if(kit){
       const stroke=flat?Math.sin(2*PI*r[18])*r[20]:0;
       const hips=bone('hips');hips.rotation.set(0,0,0);
       hips.position.set(0,.891-crouch*.32+.01*Math.sin(time*2.5),0);
       const spine=bone('spine');spine.rotation.set(.08+crouch*.75,-turn*.28,-lean*.64,'YXZ');
       bone('chest').rotation.set(.055+stroke*.1,-turn*.24,-lean*.23);
       bone('head').rotation.set(-.14-crouch*.49,clamp(-turn*.52-look*.45,-1,1),lean*.22);
       for(const side of [-1,1]){
          const s=side===1?'_L':'_R',stretch=down?.6*Math.sin(time*9+side):0;
          const flex=.14+crouch*.77;
          bone('thigh'+s).rotation.set(-flex+(flat&&isBoard&&side===1?stroke*.55:0),side*.13,side*(isBoard?.155:0));
          bone('calf'+s).rotation.set(flex*1.92,0,0);
          bone('foot'+s).rotation.set(-flex*.92,0,-side*(isBoard?.155:0));
          bone('upperarm'+s).rotation.set(-.10-crouch*.49+stretch+stroke*.5,-side*.14,side*(demo?.10:isBoard?.55:.2)+lean*.31);
          bone('forearm'+s).rotation.set(-.38+stretch,side*.2,0);
          poles[side===1?1:0].rotation.x=.68+stroke*.55;
       }
    }
    const fov=demo?(cam.aspect<.9?57:44):lift?76:first?78+speed*.39:58+speed*.38;
    if(Math.abs(cam.fov-fov)>.05){cam.fov=fov;cam.updateProjectionMatrix()}
    cam.up.set(0,1,0);
    const yaw=heading+look,dx=Math.cos(yaw),dz=Math.sin(yaw);
    if(demo){
       const wide=cam.aspect>.9;
       cam.position.set(x+3.90+.08*Math.sin(time*.37),y+1.73,z+(wide?1.75:1.17));
       target.set(x-.38,y+(wide?.96:.25),z+(wide?cam.aspect*.84:0));
    }else if(fit){
       cam.position.set(-15,-18.72,0);target.set(-14.45,-19.86,.02);
    }else if(first||lift){
       cam.position.set(x+dx*.32,y+(lift?1.32:down?.67:1.65-crouch*.49)+.012*Math.sin(time*9)*weight,z+dz*.32);
       target.copy(cam.position).add(vec(dx,Math.tan(clamp(pitch+(run?slope*.72:lift?.27:-.056),-1.27,1.17)),dz));
       cam.up.z=.025*lean;
    }else{
       const dist=ride?4.45+speed*.03:4.65;
       const cx=x-dx*dist,cz=z-dz*dist;
       const cy=y+(ride?1.83-slope*dist:2.12)+pitch*4;
       cam.position.set(cx,Math.max(cy,ground(cx,cz)+.48),cz);
       target.set(x+dx*1.35,y+1.19+(ride?slope*.83:0)-pitch*2,z+dz*1.35);
    }
    cam.lookAt(target);cam.updateMatrixWorld();
    for(let i=0;i<2;i++){
       const side=i?1:-1,hand=hands[i];
       hand.visible=fit||(first&&!!kit&&!lift);
       if(!hand.visible)continue;
       const u=fit?Math.sin(PI*g.hold):0;
       hand.position.set(side*(fit?.21-.13*u:Math.min(.42,.31*cam.aspect)),fit?-.165+u*.07:-.277+side*lean*.08,-.46);
       hand.rotation.set(.19,-side*.42,side*.2);hand.userData.grip.setTime(fit?.57*u:kit===1?.74:.20);
    }
    spray.visible=run&&!first&&!airborne&&speed>8;
    if(spray.visible){
       for(let i=0;i<240;i++){
          const [seed,offset,fling]=flakes[i],age=(time*1.8+seed)%1,w=offset;
          const h=age*speed*.12,d=(1+age*3)*w;
          particles.set([x-h*cos-d*sin,y+.045+age*(1-age)*fling*(1.2+Math.abs(lean)*5)-h*slope,z-h*sin+d*cos],i*3);
       }
       dust.attributes.position.needsUpdate=true;
    }
    sky.position.copy(cam.position);
    light.position.set(x-34,y+58,z+35);light.target.position.set(x,y,z);
    scene.fog.density=.000096;
    renderer.render(scene,cam);
 }
 function collide(x0,z0){
   p.state();const k=Math.floor(r[0]/20);
   for(let j=k-1;j<=k+1;j++)for(const o of cells.get(j)||[])p.collide(o.x,o.z,o.radius,o.y,o.h,x0,z0);
   p.state();
 }
 function screen(x,z,h=2.4){
    v.set(x,h,z);if(v.clone().sub(cam.position).dot(cam.getWorldDirection(focus))<=0)return null;
    v.project(cam);return [(1+v.x)*.5*innerWidth,(1-v.y)*.5*innerHeight];
 }
 return {draw,collide,screen,p,r};
}