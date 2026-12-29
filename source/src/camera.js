// camera.js: үшінші жақтан қарайтын камера — айналу, нысананы ұстау, кедергі, серіппе, тышқан мен саусақ
import {THREE,clamp,lerp,angLerp,pathX,camera} from './core.js';
import {heightAt} from './world.js';
import {FX} from './fight.js';
import * as FAT from './fatality.js';

const PITCH=.3,PMIN=-.4,PMAX=1.15,ZMIN=.6,ZMAX=1.5,LOCK_R=24;
// yaw — қарау бағыты (қаһарман соған қарай жүреді), pitch>0 — жоғарыдан төмен; sens — сезімталдық көбейткіші
// view: мәзірдегі көрініс — '' батыр мен дала, 'hero' батыр жақыннан (профиль, киім ауыстыру)
export const cam={view:'',yaw:Math.PI,pitch:PITCH,zoom:1,lock:null,snap:true,idle:99,sens:{mouse:1,touch:1},dist:9,boom:9,off:0,fov:0,hold:0,intro:0,close:0,near:0,look:new THREE.Vector3()};   // intro, close — тек сабақта: басында кейіпкер жақыннан, соңында қуанышы
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches?.25:1;
const foc=new THREE.Vector3(),vel=new THREE.Vector3(),lead=new THREE.Vector3(),old=new THREE.Vector3(),shift=new THREE.Vector3(),want=new THREE.Vector3(),
  head=new THREE.Vector3(),pos=new THREE.Vector3(),dir=new THREE.Vector3(),ray=new THREE.Vector3(),tmp=new THREE.Vector3();
let G=null,time=0,quizSide=0,quietT=-1e4,wasRun=false,closeUp=0;
const ease=(k,dt)=>1-Math.exp(-k*dt), smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)};
// кадр жиілігіне тәуелсіз серіппе (дәл шешімі, тербелмейді)
function spring(key,to,w,dt){const d=foc[key]-to,j=(vel[key]+w*d)*dt,e=Math.exp(-w*dt);foc[key]=to+(d+j)*e;vel[key]=(vel[key]-w*j)*e}

/* ---------- нысана ---------- */
const alive=o=>o===G.boss?!o.dead&&o.state!=='sleep':o.state!=='dead'&&o.state!=='hidden'&&o.state!=='spawn'&&o.state!=='exit'&&G.level.enemies.includes(o);
const tall=o=>o.height||o.k.scale*2;
const range=o=>Math.hypot(o.x-G.hero.x,o.z-G.hero.z)-o.radius;
function nearest(max){
  let best=null,bd=max;
  for(const e of G.level.enemies)if(alive(e)&&range(e)<bd){bd=range(e);best=e}
  if(G.boss&&alive(G.boss)&&range(G.boss)<bd)best=G.boss;
  return best;
}
export function toggleLock(){if(G.mode==='run'&&G.hero&&!G.hero.dead)cam.lock=cam.lock?null:nearest(LOCK_R)}
const mark=document.createElement('div');
mark.style.cssText='position:absolute;left:-19px;top:-19px;width:38px;height:38px;opacity:0;scale:1.8;transition:opacity .15s,scale .2s ease-out;filter:drop-shadow(0 1px 3px #000b)';
mark.innerHTML='<svg viewBox="0 0 38 38" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"><path d="M12 5.500A15 15 0 0 0 5.500 12M26 5.500A15 15 0 0 1 32.500 12M12 32.500A15 15 0 0 1 5.500 26M26 32.500A15 15 0 0 0 32.500 26"/><circle cx="19" cy="19" r="2.600" fill="#ff5a4a" stroke="none"/></svg>';
document.getElementById('fx').appendChild(mark);
function drawMark(){
  const t=cam.lock;let on=!!t&&G.mode==='run';
  if(on){tmp.set(t.x,tall(t)*.55,t.z).project(camera);on=tmp.z<1;if(on)mark.style.translate=(tmp.x+1)/2*innerWidth+'px '+(1-tmp.y)/2*innerHeight+'px'}
  mark.style.opacity=on?1:0;mark.style.scale=on?1:1.8;
}

/* ---------- кедергі: a нүктесінен b-ға дейін неше метр бос ---------- */
export function clearLength(a,b){
  const len=a.distanceTo(b);let free=len;
  const hit=window.__occl?.(a,b);if(hit!=null&&hit<len)free=Math.max(0,hit-.35);
  // жер мен төбелер
  let was=a.y-heightAt(a.x,a.z)-.4;
  for(let i=1;i<=8;i++){const t=i/8,c=lerp(a.y,b.y,t)-heightAt(lerp(a.x,b.x,t),lerp(a.z,b.z,t))-.4;
    if(c<0){free=Math.min(free,len*(i-1+clamp(was/(was-c),0,1))/8);break}was=c}
  // жалмауыздың денесі (камера ішіне кірмейді)
  const o=G.boss;
  if(o&&!o.dead&&G.mode==='run'){
    const dx=(b.x-a.x)/len,dz=(b.z-a.z)/len,q=dx*dx+dz*dz,ox=a.x-o.x,oz=a.z-o.z,r=o.radius+.4,c=ox*ox+oz*oz-r*r,h=ox*dx+oz*dz,D=h*h-q*c;
    if(c>0&&h<0&&D>0){const t=(-h-Math.sqrt(D))/q;if(t<free&&lerp(a.y,b.y,t/len)<o.height)free=t}
  }
  return free;
}

/* ---------- әр кадр ---------- */
export function updateCamera(dt,game){
  G=game;time+=dt;cam.idle+=dt;
  const W=innerWidth,H=innerHeight,portrait=H>W,h=G.hero,b=G.boss,run=G.mode==='run',base=portrait?62:52;
  if(!run&&document.pointerLockElement)document.exitPointerLock();
  if(wasRun&&!run&&G.mode!=='menu')quietT=performance.now();wasRun=run;
  let dist,off=0,pull=6;
  if(!h){ // мәзір: батыр экранның бос жағында тұрады, профильде жақындайды
    const t=closeUp+=((cam.view==='hero'?1:0)-closeUp)*ease(5,dt);
    cam.lock=null;cam.snap=true;cam.yaw=Math.PI+.25+Math.sin(G.t*.13)*.09*calm*(1-t);cam.pitch=.07;
    dist=portrait?lerp(8.6,6.6,t):lerp(6,4.9,t);off=H*(portrait?lerp(.2,.24,t):H<500?lerp(.17,.07,t):.06);
    const side=portrait?0:Math.tan(base*Math.PI/360)*W/H*dist*.52;
    foc.set(pathX(16),0,-16);want.set(Math.cos(cam.yaw)*side,1.05,-Math.sin(cam.yaw)*side);
  }else{
    if(cam.snap){cam.lock=null;cam.pitch=PITCH;cam.idle=99;foc.set(h.x,h.y*.5,h.z);vel.set(0,0,0);lead.set(0,0,0);old.copy(foc)}
    // қозғалыс бағытына сәл озып қарайды
    if(dt>0){const vx=(h.x-old.x)/dt,vz=(h.z-old.z)/dt,m=Math.min(1,8/(Math.hypot(vx,vz)||1)),k=ease(5,dt);lead.x+=(vx*m*.2-lead.x)*k;lead.z+=(vz*m*.2-lead.z)*k;old.set(h.x,0,h.z)}
    spring('x',h.x+lead.x,20,dt);spring('z',h.z+lead.z,20,dt);spring('y',h.y*.5,14,dt);
    const r=run?turn.KeyQ-turn.KeyE:0;if(r)look(r*3.1*dt,0);
    if(cam.lock&&(h.dead||!alive(cam.lock)))cam.lock=h.dead?null:nearest(16);
    if(cam.lock&&range(cam.lock)>LOCK_R+6)cam.lock=null;
    const fight=G.level.arena&&b&&!b.dead,quiz=G.mode==='quiz'&&fight,T=quiz?b:cam.lock||(fight?b:null);
    dist=portrait?11:8.2;want.set(0,2.1,0);if(portrait)off=H*.06; // төмендегі батырмалар қаһарманды жаппасын
    if(T){
      const dx=T.x-h.x,dz=T.z-h.z,d=Math.hypot(dx,dz)||.01,to=Math.atan2(dx,dz),big=tall(T);
      if(quiz){ // сұрақ кезінде батыр мен жалмауызды жоғарғы жартыда, жақыннан көрсетеміз
        const mx=(h.x+b.x)/2,mz=(h.z+b.z)/2,t=portrait?0:smooth(5,8,big),ang=portrait?.12:.42-t*.2;
        dist=Math.max(d*(portrait?1.5:.85),big*(portrait?2:1.45+t*.6))+3;
        const p=Math.atan2(.9+big*.3,dist);
        if(!quizSide){ // кедергі жоқ жақты таңдаймыз
          const free=s=>{head.set(mx,1.7+big*.1,mz);pos.set(mx-Math.sin(to+ang*s)*Math.cos(p)*dist,head.y+Math.sin(p)*dist,mz-Math.cos(to+ang*s)*Math.cos(p)*dist);return clearLength(head,pos)};
          quizSide=free(1)>=free(-1)-.5?1:-1}
        cam.yaw=angLerp(cam.yaw,to+ang*quizSide,ease(3,dt));cam.pitch=lerp(cam.pitch,p,ease(4,dt));
        want.set(mx-foc.x,1.7+big*.1,mz-foc.z);off=H*(portrait?.23:.25-t*.1);
      }else{
        // нысанаға бұрылу: ұсталса — тез, жай шайқаста — ойыншы камераға тимегенде ғана, баяу
        if(run&&!r&&cam.idle>(cam.lock?.5:1.6)){
          const near=clamp((d-T.radius-.6)/2.4,.08,1);
          cam.yaw=angLerp(cam.yaw,to,ease((cam.lock?7:2)*near*Math.min(1,(cam.idle-.4)),dt));
          cam.pitch=lerp(cam.pitch,big>6?.2:big>4?.27:.5,ease(1.5,dt));
        }
        // екеуі де толық сыятын қашықтық: әр нүкте үшін қажет ұзындықтың ең үлкені
        const sy=Math.sin(cam.yaw),cy=Math.cos(cam.yaw),sp=Math.sin(cam.pitch),cp=Math.cos(cam.pitch),w=smooth(.15,.8,(dx*sy+dz*cy)/d);
        const m=Math.min(d*.4,5)*w/d,py=2.1+Math.max(0,big-2)*.22*w;want.set(dx*m,py,dz*m);
        const tv=Math.tan(base*Math.PI/360),th=tv*W/H*.9;
        const need=(x,y,z,s)=>Math.max(Math.abs(x*sy*sp+y*cp+z*cy*sp)/(tv*.8),(Math.abs(z*sy-x*cy)+s)/th)-(x*sy*cp-y*sp+z*cy*cp);
        const bx=dx*(1-m),bz=dz*(1-m),side=T.radius*1.7;
        dist=lerp(dist,clamp(Math.max(need(bx,big-py,bz,side),need(bx,-py,bz,side),need(-dx*m,-py,-dz*m,.6)),dist,27),w);pull=4;
      }
    }else if(run&&!r&&cam.idle>2.5&&!document.pointerLockElement&&Math.hypot(lead.x,lead.z)>.5){
      // жолдың бұрылысына ілеседі; ойыншы артқа қарап тұрса, тимейді
      const s=-h.z,path=Math.atan2(pathX(s+10)-pathX(s),-10);
      if(Math.cos(path-cam.yaw)>.4)cam.yaw=angLerp(cam.yaw,path,ease(.9,dt));
    }
    if(!quiz){quizSide=0;dist*=cam.zoom*FAT.mobZoom(dt)}
    if(window.EDU){ // сабақта камера кейіпкерге жақындап, содан соң артына баяу шегінеді
      if(cam.intro>0){cam.intro-=dt;if(h.act!=='hello')cam.intro=Math.min(cam.intro,.35)}
      const goal=cam.close||smooth(0,.9,cam.intro);cam.near=cam.snap?goal:lerp(cam.near,goal,ease(goal>cam.near?3:4.5,dt));
      if(cam.near>.005){const t=cam.near;dist=lerp(dist,portrait?4.6:3.7,t);off*=1-t;want.lerp(tmp.set(0,portrait?1.35:1.3,0),t);pull=9}
    }
  }
  cam.pitch=clamp(cam.pitch,PMIN,PMAX);
  const k=cam.snap?1:ease(pull,dt);shift.lerp(want,k);cam.dist=lerp(cam.dist,dist,k);
  const tilt=lerp(cam.pitch,.1,cam.near),cp=Math.cos(tilt);dir.set(Math.sin(cam.yaw)*cp,-Math.sin(tilt),Math.cos(cam.yaw)*cp);
  cam.look.copy(foc).add(shift);pos.copy(cam.look).addScaledVector(dir,-cam.dist);
  // кедергіге жақындаса тез тартылады, босаса сәл күтіп, баяу шегінеді
  if(h){
    head.set(foc.x,foc.y+1.9,foc.z);const len=head.distanceTo(pos),free=Math.max(1.3,clearLength(head,pos));
    if(cam.snap)cam.boom=free;
    else if(free<cam.boom){cam.boom=lerp(cam.boom,free,ease(28,dt));if(free<len-.05)cam.hold=.2}
    else if((cam.hold-=dt)<=0)cam.boom=lerp(cam.boom,free,ease(3.5,dt));
    if(cam.boom<len)pos.lerpVectors(head,pos,cam.boom/len);
  }
  pos.y=Math.max(pos.y,heightAt(pos.x,pos.z)+.35);
  camera.position.copy(pos);camera.lookAt(ray.copy(pos).add(dir));
  if(FX.shake>.01){const a=FX.shake*calm; // бірқалыпты діріл: кездейсоқ секіріс емес
    camera.translateX(Math.sin(time*61)*a*.12+Math.sin(time*37+1)*a*.08);camera.translateY(Math.sin(time*53+2)*a*.13);camera.rotateZ(Math.sin(time*43)*a*.012);
    camera.position.y=Math.max(camera.position.y,heightAt(pos.x,pos.z)+.3);FX.shake*=Math.exp(-8*dt)}
  // артында тас не ағаш тұрып, камера тақалып қалса, көру бұрышы кеңейеді: жалмауыз кадрға толық сыяды
  const kick=h&&h.act==='dash'?8*calm:0,wide=run&&h&&G.level.arena?clamp((5.5-cam.boom)*4.5,0,14):0,to=Math.max(kick,wide);cam.fov=cam.snap?0:lerp(cam.fov,to,ease(kick?16:5,dt));
  cam.off=cam.snap?off:lerp(cam.off,off,ease(6,dt));
  camera.fov=base+cam.fov;
  if(cam.off>1)camera.setViewOffset(W,H,0,cam.off,W,H);else camera.clearViewOffset();
  FAT.view(dt,W,H,base);   // фаталити көрінісінің камерасы
  camera.updateMatrixWorld();cam.snap=false;drawMark();
}

/* ---------- тышқан, саусақ, пернелер ---------- */
const turn={KeyQ:0,KeyE:0};
function look(yaw,pitch){cam.yaw+=yaw;cam.pitch=clamp(cam.pitch+pitch,PMIN,PMAX);cam.idle=0}
const zoomBy=f=>{cam.zoom=clamp(cam.zoom*f,ZMIN,ZMAX)};
export function bindCamera(game){
  G=game;
  const cv=document.getElementById('cv'),run=()=>G.mode==='run',locked=()=>document.pointerLockElement===cv;
  // тышқан: сол — соққы (басқан сәтте, ұстап тұрса жалғаса береді), оң — сиқыр, ортаңғы — нысананы ұстау.
  // Меңзерді ұстап алуға рұқсат болмаса (файл, кірістірілген бет), камераны басулы батырмамен сүйреп бұрады
  let grab=0,fails=0,failT=0;
  const capture=()=>{if(locked()||!cv.requestPointerLock||fails>2&&performance.now()-failT<2e4)return;try{cv.requestPointerLock()?.catch?.(()=>{})}catch(_){fails++;failT=performance.now()}};
  document.addEventListener('pointerlockerror',()=>{fails++;failT=performance.now()});
  document.addEventListener('pointerlockchange',()=>{if(locked()){fails=0;grab=0}else G.input.attack=false});
  cv.addEventListener('mousedown',e=>{
    if(!run())return;
    if(e.button===1){e.preventDefault();toggleLock();return}
    if(e.button===0)G.input.pressed.attack=G.input.attack=true;else if(e.button===2)G.input.pressed.magic=true;else return;
    if(!locked()){grab=e.button?2:1;capture()}   // grab — басулы батырманың buttons белгісі
  });
  addEventListener('mousemove',e=>{
    const on=locked();if(!run()||!on&&!(grab&e.buttons))return;
    const dx=clamp(e.movementX,-250,250),dy=clamp(e.movementY,-250,250),s=(on?.0023:.0045)*cam.sens.mouse;if(dx||dy)look(-dx*s,dy*s*.8);
  });
  addEventListener('mouseup',e=>{if(e.button===0)G.input.attack=false;if(!(e.buttons&grab))grab=0});
  // шайқаста шапшаң басып жатқанда сұрақ ашылып кетсе, сол басулар жауап болып есептелмейді
  const guard=e=>{if(e.isTrusted&&performance.now()-quietT<450){e.preventDefault();e.stopPropagation()}};
  for(const n of ['mousedown','pointerdown','click'])addEventListener(n,guard,true);
  cv.addEventListener('wheel',e=>{if(!run())return;e.preventDefault();zoomBy(Math.exp(clamp(e.deltaY*(e.deltaMode?30:1),-240,240)*.0012))},{passive:false});
  // саусақ: біреуі бұрады, екеуі қашықтықты өзгертеді, екі рет түрту нысананы ұстайды
  const fingers=new Map();let tapT=0,tapX=0,tapY=0;
  const gap=()=>{const [a,b]=[...fingers.values()];return Math.hypot(a.x-b.x,a.y-b.y)};
  cv.addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse')return;
    e.preventDefault();if(fingers.size>1)return;
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY,moved:0,t:e.timeStamp});if(fingers.size>1)for(const f of fingers.values())f.moved=99;
    try{cv.setPointerCapture(e.pointerId)}catch(_){}
  });
  cv.addEventListener('pointermove',e=>{
    const f=fingers.get(e.pointerId);if(!f)return;
    const two=fingers.size>1,was=two?gap():0,dx=e.clientX-f.x,dy=e.clientY-f.y;
    f.x=e.clientX;f.y=e.clientY;f.moved+=Math.abs(dx)+Math.abs(dy);if(!run())return;
    if(two)zoomBy(was/Math.max(20,gap()));
    else if(f.moved>8){const s=3/Math.min(innerWidth,innerHeight)*cam.sens.touch;look(-dx*s,dy*s*.7)}
  });
  const up=e=>{
    const f=fingers.get(e.pointerId);if(!f)return;fingers.delete(e.pointerId);
    if(e.type!=='pointerup'||f.moved>12||e.timeStamp-f.t>260){tapT=0;return}
    if(tapT&&e.timeStamp-tapT<340&&Math.hypot(f.x-tapX,f.y-tapY)<48){tapT=0;toggleLock()}else{tapT=e.timeStamp;tapX=f.x;tapY=f.y}
  };
  cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  addEventListener('keydown',e=>{
    if(e.code==='Escape'){if(locked())document.exitPointerLock();return}
    if(!run())return;
    if(e.code in turn)turn[e.code]=1;
    else if(e.code==='Tab'){e.preventDefault();if(!e.repeat)toggleLock()}
  });
  addEventListener('keyup',e=>{if(e.code in turn)turn[e.code]=0});
  addEventListener('blur',()=>{turn.KeyQ=turn.KeyE=0;grab=null;fingers.clear()});
}
