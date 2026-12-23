import {create} from './resort.js';
const $=s=>document.querySelector(s),PI=Math.PI,{sin,cos,abs,hypot}=Math;
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x)),near=(x,z)=>hypot(g.x-x,g.z-z);
const startState=()=>({mode:'title',x:-19,z:0,heading:0,pitch:0,look:0,kit:0,first:false,speed:0,walkSpeed:0,walkAngle:0,tuck:false,hold:0,runs:0,meals:0,peak:0});
let g=startState(),world,p,r,modal='',status='',messageTimer,clock=0,last=0,fitStep=0,buckle=false,historyPoint=null,information=false;
let muted=true,context,soundGain,filter,wasFull=false;
const held=new Set(),touch=matchMedia('(pointer:coarse)').matches;
const key=k=>held.has(k),axis=(a,b)=>Number(key(a))-Number(key(b));
document.body.classList.toggle('touch',touch);
function say(t,ms=2050){
 $('#toast').textContent=t;clearTimeout(messageTimer);messageTimer=setTimeout(()=>$('#toast').textContent='',ms)
}
function audio(){
 if(!context){
   context=new AudioContext();const size=2*context.sampleRate,b=context.createBuffer(1,size,context.sampleRate),d=b.getChannelData(0);
   for(let i=0;i<size;i++)d[i]=Math.random()*2-1;
   const src=context.createBufferSource();src.buffer=b;src.loop=true;
   filter=context.createBiquadFilter();filter.type='lowpass';filter.frequency.value=500;
   soundGain=context.createGain();soundGain.gain.value=0;src.connect(filter).connect(soundGain).connect(context.destination);src.start();
 }
 muted=!muted;context.resume();
 $('#waves').setAttribute('d',muted?'m16 9 6 6m0-6-6 6':'M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14');
 $('#sound').title=muted?'소리 켜기':'소리 끄기';$('#sound').setAttribute('aria-label',$('#sound').title);
}
$('#sound').onclick=audio;
async function fullscreen(){
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
 catch{say('이 창에서는 전체화면이 제한됩니다. Chrome이나 Edge에서 열고 F11을 눌러 주세요.')}
}
$('#full').onclick=fullscreen;
document.addEventListener('fullscreenchange',()=>{
 const active=!!document.fullscreenElement;
 $('#full').title=active?'전체화면 해제':'전체화면';$('#full').setAttribute('aria-label',$('#full').title);
 if(wasFull&&!active&&!modal&&g.mode!=='title')pause();
 wasFull=active;
 if(modal==='pause')pause();
});
$('#share').onclick=async()=>{
 const link=location.origin+location.pathname;
 try{await navigator.clipboard.writeText(link);say('게임 링크를 복사했습니다')}catch{window.prompt('친구에게 보낼 게임 링크',link)}
};
function closeMenu(){
 modal='';held.clear();$('#overlay').hidden=true;
 if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
}
function dialog(type,title,msg,items){
 modal=type;held.clear();document.exitPointerLock?.();
 $('#overlay').hidden=false;
 const box=$('#dialog');box.replaceChildren();
 const tag=document.createElement('small');tag.textContent='SNOWDIVE';box.append(tag);
 const h=document.createElement('h2');h.id='dialogTitle';h.textContent=title;box.append(h);
 if(msg){const text=document.createElement('p');text.textContent=msg;box.append(text)}
 for(let i=0;i<items.length;i++){
    const [label,fn]=items[i],btn=document.createElement('button');btn.textContent=label;btn.className=i?'glass':'primary';btn.onclick=fn;box.append(btn);
 }
 box.querySelector('button').focus({preventScroll:true});
}
function guide(){
 const back=modal==='pause'?pause:closeMenu;
 dialog('guide','조작법',touch?'왼쪽 버튼으로 이동하고 화면을 드래그해 시선을 돌립니다. 장비실에서 장비를 선택하고 착용 버튼을 길게 누르세요. 활강할 때 좌우로 엣지를 걸고 균형 버튼으로 자세를 잡으세요.':'WASD로 이동하고 Shift로 달립니다. 마우스 드래그로 주변을 보고 V로 시점을 바꿉니다. E로 시설을 이용하고 장비를 착용합니다. 활강 시 W 직활강, A·D 엣지, S 제동, Q·E 균형, Space 점프, H 신체 상태, R 정상 복귀, Backspace 안전 지점입니다. Esc로 멈출 수 있습니다.',[['돌아가기',back]]);
}
$('#guide').onclick=guide;
function pause(){
 if(g.mode==='title')return;
 dialog('pause','일시 정지','',[
 ['계속하기',closeMenu],[document.fullscreenElement?'전체화면 해제':'전체화면',fullscreen],['조작법',guide],
 ['게임 종료',()=>{if(document.fullscreenElement)document.exitFullscreen();newDay('title')}]
 ]);
}
$('#pause').onclick=pause;

function mode(name){
 g.mode=name;g.hold=0;held.clear();status='';
 const home=name==='title';
 document.body.classList.toggle('playing',!home);
 $('#home').hidden=!home;$('#hud').hidden=home;$('#pause').hidden=home;
 $('#labels').hidden=name!=='plaza';
 if(name==='plaza')g.look=g.pitch=g.speed=g.walkAngle=0;
 closeMenu();controls();
}
function newDay(name='plaza'){
 g=startState();p.reset(1,2997,0,3);p.state();information=false;
 mode(name);
}
$('#start').onclick=()=>newDay();
$('#quick').onclick=()=>gear(true);
function gear(fast){
 function equip(kit){
    if(fast)newDay('summit');
    g.kit=kit;fitStep=0;
    if(fast)summit(true);else mode('fit');
 }
 dialog('gear',fast?'정상에서 시작':'장비실',fast?'장비를 고르면 정상으로 이동합니다. 출발 지점에서 베이스까지 표고차는 1,310m입니다.':'장비를 고른 후 지퍼와 부츠, 바인딩을 차례로 고정하세요.',[['1　스키',()=>equip(1)],['2　스노보드',()=>equip(2)],['돌아가기',closeMenu]]);
}
const stops=[[-10,-10,'장비실'],[-10,10,'카페'],[-22,5,'주차장'],[8,-24,'리프트']];
let signButtons=stops.map(([x,z,name],i)=>{
 const b=document.createElement('button');b.className='sign';$('#labels').append(b);
 b.onclick=()=>{if(near(x,z)<4)facility(i);else say(name+' 앞 4m 안으로 이동해 주세요.')};return b;
});
const nearby=()=>stops.findIndex(([x,z])=>near(x,z)<4);
function facility(i=nearby()){
 if(i<0){say(g.kit?'리프트 또는 시설 앞으로 이동하세요.':'왼쪽 장비실 앞으로 이동하세요.');return}
 if(i===0)return gear(false);
 if(i===1){
    const eat=d=>{g.meals++;say(d+'로 몸을 녹였습니다.');closeMenu()};
    return dialog('cafe','산장 카페','잠시 쉬어 가세요.',[['우동',()=>eat('우동')],['핫초코',()=>eat('핫초코')],['돌아가기',closeMenu]])
 }
 if(i===2)return home();
 if(!g.kit){say('장비실에서 먼저 장비를 착용하세요.');return}
 g.x=8;g.z=-24;g.heading=g.look=g.pitch=g.speed=0;mode('lift');
}
function home(){
 dialog('home','오늘의 라이딩','완주 '+g.runs+'회 · 최고 '+Math.round(g.peak*3.6)+' km/h · 식사 '+g.meals+'회',[['새 하루 시작',()=>newDay()],['타이틀로',()=>newDay('title')],...(g.mode==='plaza'?[['더 타기',closeMenu]]:[])]);
}
function summit(ready=false){
 g.x=2997;g.z=0;g.heading=PI;g.look=g.pitch=g.speed=0;g.tuck=false;
 p.reset(0,2997,0,3);p.state();historyPoint=[2997,0];
 buckle=g.kit===2&&!ready;mode('summit');
}
function safe(){
 if(g.mode!=='ride'||r[10]>=2)return;
 p.reset(0,...historyPoint,0);p.state();g.look=0;say('직전 안전 지점으로 돌아왔습니다.');
}
function activate(k){
 if(k==='Escape'||k==='KeyP'){
    if(modal==='pause')closeMenu();
    else if(modal&&modal!=='injury')closeMenu();
    else if(!modal)pause();
    return;
 }
 if(modal){
   const choices=[...document.querySelectorAll('#dialog button')];
   if(k==='ArrowDown'||k==='ArrowUp')choices[(choices.indexOf(document.activeElement)+(k==='ArrowDown'?1:-1)+choices.length)%choices.length].focus();
   if(k==='Enter'||k==='Space')(choices.includes(document.activeElement)?document.activeElement:choices[0]).click();
   if(k==='Digit1'||k==='Digit2')choices[k==='Digit1'?0:1]?.click();
   return;
 }
 if(k==='KeyF')return fullscreen();
 if(g.mode==='title'){if(k==='Enter'&&world)newDay();return}
 if(k==='KeyV'&&!['lift','fit'].includes(g.mode))g.first=!g.first;
 if(k==='KeyH')information=!information;
 if(k==='KeyC')g.look=g.pitch=0;
 if(k==='KeyR'&&g.mode==='ride'&&r[10]<2)summit(true);
 if(k==='Backspace'&&g.mode==='fit'){g.kit=0;mode('plaza');return}
 if(k==='Backspace')safe();
 if(k==='Space'&&g.mode==='ride')g.pop=true;
 if(k==='Space'&&g.mode==='lift')summit();
 if(k==='KeyE'&&g.mode==='plaza')facility();
 else if(k==='KeyE'&&g.mode==='summit'&&!buckle)mode('ride');
}
window.addEventListener('keydown',e=>{
 const k=e.code;if(e.ctrlKey||e.altKey||e.metaKey||k==='Tab')return;
 if(g.mode==='title'&&!modal&&['Enter','Space'].includes(k)&&document.activeElement.tagName==='BUTTON')return;
 if(['Space','Backspace','ArrowUp','ArrowDown','Enter'].includes(k))e.preventDefault();
 if(!e.repeat){held.add(k);activate(k)}
});
window.addEventListener('keyup',e=>held.delete(e.code));
window.addEventListener('blur',()=>{held.clear();if(!modal&&g.mode!=='title')pause()});
const canvas=$('#world');
let drag=null;
canvas.onpointerdown=e=>{if(!modal&&g.mode!=='title'){drag=e.pointerId;canvas.setPointerCapture(drag)}};
canvas.onlostpointercapture=()=>drag=null;
canvas.onpointermove=e=>{
 if(drag!==e.pointerId||modal)return;
 const dx=e.movementX*.005;
 if(g.mode==='plaza')g.heading+=dx;else g.look=clamp(g.look+dx,-2.65,2.65);
 g.pitch=clamp(g.pitch-e.movementY*.004,-1.1,.83);
};
function controls(){
 const root=$('#touch');root.replaceChildren();
 if(!touch)return;
 let pad=[['▲','KeyW'],['◀','KeyA'],['▼','KeyS'],['▶','KeyD']],actions=[['시점','KeyV'],['이용','KeyE']];
 if(g.mode==='fit'){pad=[];actions=[['취소','Backspace'],['착용','KeyE']]}
 if(g.mode==='lift'){pad=[];actions=[['정면','KeyC'],['정상 이동','Space']]}
 if(g.mode==='summit'){pad=[];actions=[['시점','KeyV'],[buckle?'고정':'출발','KeyE']]}
 if(g.mode==='ride')actions=[['시점','KeyV'],['복귀','Backspace'],['균형 L','KeyQ'],['균형 R','KeyE'],['상태','KeyH'],['점프','Space']];
 for(const [name,list] of [['pad',pad],['keys',actions]]){
   const div=document.createElement('div');div.className=name;root.append(div);
   for(const [title,k] of list){
      const b=document.createElement('button');b.textContent=title;div.append(b);
      b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);held.add(k);activate(k)};
      b.onlostpointercapture=b.onpointercancel=b.onpointerup=()=>held.delete(k);
   }
 }
}
const tasks=['재킷 지퍼 올리기','왼쪽 부츠 신기','오른쪽 부츠 신기','왼쪽 버클 조이기','오른쪽 버클 조이기','바인딩 고정'];
function tick(dt){
 if(modal||g.mode==='title')return;
 const a=axis('KeyD','KeyA'),b=axis('KeyW','KeyS'),shift=key('ShiftLeft')||key('ShiftRight');
 const turn=axis('ArrowRight','ArrowLeft');
 if(g.mode!=='plaza')g.look=clamp(g.look+turn*dt*1.8,-2.55,2.55);
 g.pitch=clamp(g.pitch+axis('ArrowUp','ArrowDown')*dt,-1.2,.98);
 if(g.mode==='plaza'){
   g.heading+=turn*dt*1.8;
   const c=cos(g.heading),s=sin(g.heading);
   let dx=0,dz=0;
   if(!g.kit){
     const move=hypot(a,b);
     if(move){
       const d=-Math.atan2(a,b)-g.walkAngle;
       g.walkAngle+=clamp(Math.atan2(sin(d),cos(d)),-dt*8,dt*8);
       const len=(shift?4.1:1.65)*dt/move;
       dx=(c*b-s*a)*len;dz=(s*b+c*a)*len;
     }
   }else{
     g.heading+=a*dt*2.13;
     const dist=p.push(dt,g.kit===2,key('KeyW'),shift,key('KeyS'));p.state();dx=c*dist;dz=s*dist;
   }
   const free=(x,z)=>!(x>-10.75&&x<4.6&&abs(abs(z)-10)<4.66)&&!(abs(x+.6)<.65&&abs(abs(z)-4)<.6)&&!(abs(x+24)<1.6&&abs(abs(z)-7)<2.35);
   const ox=g.x,oz=g.z;
   if(free(ox+dx,oz))g.x=clamp(ox+dx,-29,13);
   if(free(g.x,oz+dz))g.z=clamp(oz+dz,-28,24);
   g.speed=hypot(g.x-ox,g.z-oz)/dt;g.walkSpeed=g.kit?0:g.speed;
 }else if(g.mode==='fit'){
   g.hold=clamp(g.hold+(key('KeyE')?dt*1.14:-dt*.55),0,1);
   if(g.hold>=1){
      g.hold=0;
      if(++fitStep>=6){p.coast();g.heading=-PI/2;mode('plaza');say('리프트까지 W로 밀어 이동하세요.')}
   }
 }else if(g.mode==='lift'){
   g.x+=dt*14;if(g.x>=2997)summit();
 }else if(g.mode==='summit'&&buckle){
   g.hold=clamp(g.hold+(key('KeyE')?dt*.7:-dt*.6),0,1);
   if(g.hold>=1){buckle=false;controls()}
 }else if(g.mode==='ride'){
   const num=Math.ceil(dt*120);g.tuck=key('KeyW');
   for(let j=0;j<num;j++){
      const ox=r[0],oz=r[1];p.step(dt/num,a,g.kit===2,g.tuck,key('KeyS'),!!g.pop,axis('KeyE','KeyQ'));g.pop=false;
      world.collide(ox,oz);
   }
   g.x=r[0];g.z=r[1];g.speed=r[2];g.heading=PI+r[3]*PI/180;g.peak=Math.max(g.peak,g.speed);
   if(g.speed>5&&!r[5]&&!r[8]&&p.clearance(g.x,g.z)<-1&&historyPoint[0]-g.x>9)historyPoint=[g.x,g.z];
   if(r[10]>=2&&r[8]<1){
     dialog('injury',r[10]===3?'라이딩 종료':'구조 요청','부상으로 활강을 마쳤습니다. 최고 속도 '+Math.round(g.peak*3.6)+' km/h',[['새 하루 시작',()=>newDay()],['게임 종료',()=>newDay('title')]]);return
   }
   if(abs(g.z)>268)safe();
   if(g.x<=14){g.runs++;g.x=11;g.z=0;g.heading=PI;p.coast();mode('plaza');say('완주했습니다. 다시 리프트를 타거나 카페에 들러 보세요.')}
 }
}
const sections=['머리','몸통','왼팔','오른팔','왼다리','오른다리'];
function label(el,t){if(el.textContent!==t)el.textContent=t}
function hud(){
 if(g.mode==='title')return;
 const run=g.mode==='ride',loc=g.mode==='plaza',board=g.kit===2;
 let help='',notice='';
 label($('#stats'),(g.kit?(board?'보드':'스키'):'도착')+'　'+g.runs+'회 완주　식사 '+g.meals);
 if(loc){
   const used=[];
   for(let i=0;i<4;i++){
      const [x,z,name]=stops[i],d=near(x,z),q=world.screen(x,z),b=signButtons[i];b.hidden=!q||q[1]<85||q[1]>innerHeight-120;
      if(!b.hidden){
        const xx=clamp(q[0],72,innerWidth-72);let yy=q[1];
        while(used.some(([a,b])=>abs(xx-a)<132&&abs(yy-b)<43))yy+=44;
        used.push([xx,yy]);b.style.left=xx+'px';b.style.top=yy+'px';
        b.classList.toggle('near',d<4);label(b,name+'  '+Math.round(d)+' m');
      }
   }
   const n=nearby();
   if(n>=0)notice=stops[n][2]+'　'+(touch?'이용 버튼':'E 이용');
   else if(!g.kit)notice='왼쪽 장비실로 이동하세요';
   else notice='리프트까지 '+Math.round(near(8,-24))+' m';
   help=g.kit?(board?'W 뒷발로 밀기':'W 폴로 밀기')+'　A·D 회전　S 감속　V 시점　E 이용':'WASD 이동　Shift 달리기　드래그 시선　V 시점　E 이용';
 }else if(g.mode==='fit'){
   notice=(fitStep+1)+' / 6　'+tasks[fitStep]+'　'+Math.floor(100*g.hold)+'%';
   help='E 길게 눌러 착용　Backspace 취소';
 }else if(g.mode==='lift'){
   help='드래그로 둘러보기　C 정면　Space 정상으로 이동';
 }else if(g.mode==='summit'){
   notice=buckle?'뒷발 스트랩 고정　'+Math.floor(g.hold*100)+'%':'정상　·　'+(touch?'출발 버튼':'E 활강 시작');
   help=buckle?'E 길게 누르기':'V 시점　드래그 시선　Esc 메뉴';
 }else if(run){
   help='A·D 엣지　Q·E 균형　W 직활강　S 제동　Space 점프　V 시점　H 상태';
   if(r[8])notice=r[8]>=1?'넘어짐　'+Math.round(r[23]*3.6)+' km/h':'일어나는 중';
   else if(r[5]>.05)notice='공중　'+r[5].toFixed(1)+' m';
   else if(g.speed<1)notice=touch?'▲ 밀기　복귀 버튼':'W 밀기　Backspace 직전 안전 지점';
   let tilt=clamp(r[5]?r[6]:r[7],-1,1);$('#balance b').style.left=50+tilt*50+'%';
 }
 $('#balance').hidden=!run||!!r[8];$('#readout').hidden=!run&&g.mode!=='lift';
 if(run||g.mode==='lift'){
   $('#speed').innerHTML=run?Math.round(g.speed*3.6)+' <span>km/h</span>':'<span>정상까지</span>';
   label($('#range'),(run?(p.clearance(g.x,g.z)>0?'비정설':abs(g.z-p.center(g.x))<22?'RIDGE':g.z>p.center(g.x)?'BLUEBIRD':'CEDAR')+'　':'')+((run?g.x-14:2997-g.x)/1000).toFixed(2)+' km');
 }
 label($('#help'),help);label($('#notice'),notice);
 $('#condition').hidden=!information&&!r[8];
 if(!$('#condition').hidden)$('#condition').innerHTML='신체 상태'+sections.map((s,i)=>'<div>'+s+'<b class="'+(r[i+26]?'hurt':'')+'">'+['정상','멍','골절','치명상'][r[26+i]]+'</b></div>').join('');
}
function frame(now){
 const dt=clamp((now-last)*.001,.0001,.05);last=now;
 if(soundGain){
   soundGain.gain.setTargetAtTime(muted||modal?0:.011+g.speed*.005,context.currentTime,.08);
   filter.frequency.value=310+g.speed*19+abs(r[4])*730;
 }
 if(!modal){
    tick(dt);world.draw(g,dt);clock+=dt;
    if(clock>.055){hud();clock=0}
 }
 requestAnimationFrame(frame);
}
try{
 world=await create(canvas,n=>$('#progress div').style.width=n+'%');p=world.p;r=world.r;
 world.draw(g,0);$('#progress').hidden=true;$('#actions').hidden=false;
 requestAnimationFrame(frame);
}catch(error){
 console.error(error);$('#progress span').textContent='3D 화면을 열 수 없습니다. WebGL 2를 지원하는 브라우저에서 새로고침해 주세요.';
}