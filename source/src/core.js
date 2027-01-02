// core.js: үш өлшемді негіз — көрініс, модельдер, анимация, бөлшектер, картаның геометриясы
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {clone as skClone} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {unzlibSync} from 'three/examples/jsm/libs/fflate.module.js';
export {THREE};
export const rnd=(a,b)=>a+Math.random()*(b-a), clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
export const angLerp=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
let seed=7; export const R=()=>((seed=(seed*16807)%2147483647)/2147483647);   // картa әр ашқанда бірдей

/* ---------- карта: s = жол бойымен қашықтық, z = -s ---------- */
export const pathX=s=>Math.sin(s/24)*8+Math.sin(s/57)*3;
export const ARENAS=[52,112,172,232,300].map(s=>({s,x:pathX(s),z:-s,r:16}));
export const HALF=10, END=322;
export function walkable(x,z){
  const s=-z; if(s<-4||s>END)return false;
  if(Math.abs(x-pathX(s))<=HALF)return true;
  return ARENAS.some(a=>(x-a.x)**2+(z-a.z)**2<=(a.r+1)**2);
}
// жүруге болмайтын жерге шықса, шетінен сырғиды
export function keepWalkable(p,ox,oz){
  if(walkable(p.x,p.z))return;
  if(walkable(p.x,oz)){p.z=oz;return}
  if(walkable(ox,p.z)){p.x=ox;return}
  const s=clamp(-p.z,-4,END); p.z=-s; p.x=clamp(p.x,pathX(s)-HALF,pathX(s)+HALF);
}

/* ---------- көрініс ---------- */
const EDU=window.EDU;   // сабақ режимі (edu.js); әдеттегі ойында жоқ
// сабақта: толық сапалы контекст ашылмаса, жеңілірегін сынап көреміз; WebGL мүлде болмаса, сабақ 3D-сіз жүреді
// видеокартасы жоқ (графиканы процессор салатын) компьютерде бірден тегістеусіз: кадр екі есе жылдам
const noGPU=(()=>{try{const g=document.createElement('canvas').getContext('webgl2'),e=g.getExtension('WEBGL_debug_renderer_info'),n=String(g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER));g.getExtension('WEBGL_lose_context')?.loseContext();return /swiftshader|llvmpipe|basic render|software/i.test(n)}catch(_){return false}})();
// өткен жолы осы құрылғыға таңдалған сапа мен кадр жиілігі (main.js жазады)
export const TUNED='batyr-tune-v1';
export const tuned=(()=>{try{const t=JSON.parse(localStorage.getItem(TUNED));return t?.at>Date.now()-2592e5?t:null}catch(_){return null}})();   // үш күннен кейін қайта өлшенеді
const noAA=noGPU||tuned?.fps===30;   // 60 кадрға жетпеген құрылғыда тегістеу де алынады
export const renderer=(()=>{
  let err;for(const o of [...(noAA?[]:[{antialias:true,powerPreference:'high-performance'}]),{antialias:false,powerPreference:'high-performance'},{antialias:false,precision:'mediump',stencil:false}])
    try{return new THREE.WebGLRenderer({canvas:document.getElementById('cv'),...o})}catch(e){err=e}
  EDU?.fail('webgl');throw err})();
// three.js соңғы материал жойылғанда оның шейдерін де жояды: жалмауыздың әр соққысындағы жердегі белгі
// шейдерді қайта жинатып, ойынды тоқтатып тастайтын. Енді бір жиналған шейдер бет жабылғанша сақталады
export function keepShaders(){const list=renderer.info.programs;if(list.kept)return;list.kept=true;for(const p of list)p.usedTimes++;list.push=function(p){p.usedTimes++;return Array.prototype.push.call(this,p)}}
keepShaders();
renderer.debug.checkShaderErrors=!!EDU;   // тексеру видеокартаны әр шейдерде күттіреді; сабақта ол 3D-сіз нұсқаға көшу үшін керек
export const lowEnd=matchMedia('(pointer:coarse)').matches;
renderer.setPixelRatio(Math.min(devicePixelRatio||1,lowEnd?1.5:1.75));
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.05;
export const scene=new THREE.Scene();
scene.fog=new THREE.Fog(0xf0a878,38,120);
export const camera=new THREE.PerspectiveCamera(52,1,.3,400);
export const hemi=new THREE.HemisphereLight(0xcfe3ff,0x6d5a3a,1.5); scene.add(hemi);
export const sun=new THREE.DirectionalLight(0xffdcae,2.6); sun.castShadow=true;
sun.shadow.mapSize.set(1024,1024);
Object.assign(sun.shadow.camera,{left:-17,right:17,top:17,bottom:-17,near:1,far:80}); sun.shadow.bias=-.0008; sun.shadow.normalBias=.04;
scene.add(sun,sun.target);

/* ---------- модельдер ---------- */
window.createImageBitmap=undefined;   // суреттер <img> арқылы жүктеледі (fetch қажет емес)
// бәрі күңгірт бет болғандықтан, физикалық (PBR) есеп керек емес: Lambert сол көріністі береді, бірақ 2-3 есе арзан
export function lite(m){
  if(!m.isMeshStandardMaterial)return m;
  const metal=m.metalness>.5,o={color:m.color,map:m.map,emissive:m.emissive,emissiveMap:m.emissiveMap,emissiveIntensity:m.emissiveIntensity,vertexColors:m.vertexColors,flatShading:m.flatShading,side:m.side,transparent:m.transparent,opacity:m.opacity,alphaTest:m.alphaTest,depthWrite:m.depthWrite};
  const n=metal?new THREE.MeshPhongMaterial({...o,specular:0x9aa4b4,shininess:38}):new THREE.MeshLambertMaterial(o);
  n.name=m.name;n.userData={...m.userData};return n;
}
export const LIB={};
export const CLIPS={};   // барлық адам тәріздіге ортақ клиптер (бір қаңқа, бастапқы бұрылыстары нөл)
const text=b=>new TextDecoder().decode(b);
/* ---------- сығылған деректі ашу (build.py squeeze, lite.mjs pack): '~' — zlib, '!' — көрші мәндердің айырмасы, сосын zlib ---------- */
async function inflate(b){ // браузердің өзі ашады: негізгі ағын босап тұрады
  if(window.DecompressionStream)try{return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer())}catch(_){}
  return unzlibSync(b);
}
async function unpack(b64){
  const k=b64[0],zip=k==='~'||k==='!',bin=atob(zip?b64.slice(1):b64);let b=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)b[i]=bin.charCodeAt(i);
  if(zip)b=await inflate(b);
  return k==='!'?join(b):b;
}
const BYTES={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4},PARTS={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16},unzig=(z,p)=>(p+((z>>>1)^-(z&1)))&65535;
function join(b){
  const d=new DataView(b.buffer,b.byteOffset,b.byteLength);if(d.getUint32(0,true)!==0x46546c67)return joinAnims(b,d);
  const n=d.getUint32(12,true),j=JSON.parse(text(b.subarray(20,20+n)));
  j.bufferViews.forEach((v,i)=>{const a=j.accessors.find(a=>a.bufferView===i);if(!a)return;
    const at=28+n+(v.byteOffset||0),s=v.byteStride||BYTES[a.componentType]*PARTS[a.type],N=v.byteLength/s|0,x=b.slice(at,at+v.byteLength);
    if(a.type==='SCALAR'&&s===2)for(let q=0,p=0;q<N;q++)d.setUint16(at+q*2,p=unzig(x[q]|x[N+q]<<8,p),true);
    else for(let c=0;c<s;c++)for(let q=0,p=0,w=at+c;q<N;q++,w+=s)b[w]=p=(p+x[c*N+q])&255});
  return b;
}
function joinAnims(b,d){ // уақыттар, төменгі және жоғарғы байттар бөлек жатады
  const n=d.getUint32(0,true),h=JSON.parse(text(b.subarray(4,4+n))),W=[...h.bones.map(()=>4),3],out=new Uint8Array(b.length),v=new DataView(out.buffer);
  let t=4+n,o=t,sum=0;for(let i=h.clips.length*W.length,q=t;i--;q+=b[q]+1)if(!i)sum=q+b[q]+1;
  const N=(b.length-sum)/2;let l=sum;out.set(b.subarray(0,t));
  for(const _ of h.clips)for(const w of W){const c=b[t];out.set(b.subarray(t,t+c+1),o);t+=c+1;o+=c+1;
    for(let k=0;k<w;k++)for(let i=0,p=0;i<c;i++,l++)v.setUint16(o+(i*w+k)*2,p=unzig(b[l]|b[l+N]<<8,p),true);o+=c*w*2}
  return out;
}
const loader=new GLTFLoader();
async function load(name){
  const buf=await unpack(MODELS[name]);MODELS[name]='';   // мәтін жадта қалмайды
  if(name.startsWith('anim'))return readAnims(buf);
  const g=LIB[name]=await new Promise((res,rej)=>loader.parse(buf.buffer,'',res,rej)),seen=new Map();
  g.scene.traverse(o=>{if(o.isMesh){if(!seen.has(o.material))seen.set(o.material,lite(o.material));o.material=seen.get(o.material)}});
  for(const c of g.animations)CLIPS[c.name]=c;   // балалардың өз қимылдары (kid_*) файлдың ішінде
}
const kits={},isKit=n=>n.startsWith('kit_');
// пәннің жау киімі: сабақта керегі ғана жүктеледі
export const loadKit=key=>kits[key]||=MODELS['kit_'+key]?load('kit_'+key):Promise.resolve();
// progress(0..1). Төрт-төрттен оқылады: бет қатып қалмайды. Сабақта пән киімдері кейінге қалады
export async function loadModels(progress=()=>{}){
  const list=Object.keys(MODELS).filter(n=>!EDU||!isKit(n)),size=n=>MODELS[n].length,sum=list.reduce((a,n)=>a+size(n),0);let done=0;
  await Promise.all([0,1,2,3].map(async()=>{for(let n;n=list.shift();){const s=size(n);await load(n);progress((done+=s)/sum)}}));
}
// rig.mjs writeAnims жазған жинақы клиптерді оқу
export function readAnims(buf){
  const d=new DataView(buf.buffer),n=d.getUint32(0,true),head=JSON.parse(new TextDecoder().decode(buf.subarray(4,4+n)));let o=4+n;
  const read=(w,k,D,F)=>{const c=buf[o++],t=new Float32Array(c),v=new Float32Array(c*w);for(let i=0;i<c;i++)t[i]=buf[o++]/(F-1)*D;for(let i=0;i<c*w;i++,o+=2)v[i]=d.getInt16(o,true)/k;return [t,v]};
  for(const [name,D,F,hit,sx,sz] of head.clips){
    const tr=head.bones.map(b=>new THREE.QuaternionKeyframeTrack(b+'.quaternion',...read(4,32767,D,F)));tr.push(new THREE.VectorKeyframeTrack('hips.position',...read(3,8000,D,F)));
    CLIPS[name]=Object.assign(new THREE.AnimationClip(name,D,tr),{hit,sx,sz});
  }
}

// fight.js/main.js қолданатын ескі атаулар -> ортақ клиптер; кейіпкер өз кестесімен (clips) ауыстыра алады
const NAMES={Idle:'idle',Unarmed_Idle:'idle',Idle_Combat:'guard',Running_A:'run',Walking_A:'walk',Walking_D_Skeletons:'jog',
  '1H_Melee_Attack_Slice_Horizontal':'slashA','1H_Melee_Attack_Slice_Diagonal':'slashB','1H_Melee_Attack_Chop':'slashC','1H_Melee_Attack_Stab':'slashB','2H_Melee_Attack_Chop':'slam','2H_Melee_Attack_Spin':'spin',Unarmed_Melee_Attack_Punch_A:'scratch',
  Spellcast_Shoot:'cast',Spellcast_Raise:'raise',Spellcast_Long:'raise',Spellcast_Summon:'raise',Dodge_Forward:'roll',Jump_Full_Short:'jump',Hit_A:'hitA',Hit_B:'hitB',
  Death_A:'deathA',Death_B:'deathB',Death_C_Skeletons:'deathB',Spawn_Ground_Skeletons:'rise',Cheer:'cheer',Taunt:'roar'};
const UP=new THREE.Vector3(), F=new THREE.Vector3(), QA=new THREE.Quaternion(), QB=new THREE.Quaternion(), ID=new THREE.Quaternion(), glow=new THREE.MeshBasicMaterial({vertexColors:true});

// жалмауыз терісі: екінші кезеңде жарықтары мен жиегі жанады (uGlow), өлгенде күйіп жоғалады (uCut)
const NOISE3=`float bh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float bn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(0.,1.);return mix(mix(mix(bh(i),bh(i+e.yxx),f.x),mix(bh(i+e.xyx),bh(i+e.yyx),f.x),f.y),mix(mix(bh(i+e.xxy),bh(i+e.yxy),f.x),mix(bh(i+e.xyy),bh(i+e.yyy),f.x),f.y),f.z);}\n`;
export function bossSkin(mats,color){
  const u={uAura:{value:new THREE.Color(color)},uGlow:{value:0},uCut:{value:0},uTime:{value:0}};
  for(const m of mats){const k={value:m.userData.k||1};m.customProgramCacheKey=()=>'boss';m.onBeforeCompile=s=>{Object.assign(s.uniforms,u,{uK:k});
    s.vertexShader='varying vec3 vB;uniform float uK;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvB=position*uK;');
    s.fragmentShader='varying vec3 vB;uniform vec3 uAura;uniform float uGlow,uCut,uTime;\n'+NOISE3+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      if(uCut>0.){float n=bn(vB*13.)*.7+bn(vB*31.)*.3;if(n<uCut)discard;totalEmissiveRadiance+=mix(uAura,vec3(1.,.7,.3),.4)*4.*smoothstep(uCut+.12,uCut,n);}
      if(uGlow>0.){float c=1.-smoothstep(.0,.13,abs(bn(vB*7.+3.)-.5)),r=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.5);
        totalEmissiveRadiance+=uAura*uGlow*(c*smoothstep(.42,.7,bn(vB*2.6))*(1.6+sin(uTime*3.+vB.y*5.)*.7)+r*.36);}`)}}
  return u}

// анимацияланатын кейіпкер. hunch/neck: бүкірлік пен бас еңісі, cape: артқы шашақтың (жамылғы, шаш) бастапқы көлбеуі, rate: қадам жиілігі
// жалмауыздарға: bank — бүйірге жантаю, hover — жерден қалқу биіктігі, mass — соққыдан тербелу баяулығы, aura — жарық түсі
export class Actor{
  static clips=CLIPS;
  constructor(name,{scale=1,clips={},hunch=0,neck=0,cape=.08,lean=0,rate=1,bank=0,hover=0,mass=1,aura=null}={}){
    const g=LIB[name]; this.root=new THREE.Group(); this.model=skClone(g.scene); this.model.scale.setScalar(scale); this.root.add(this.model);
    this.mats=[]; this.glows=[]; const seen=new Map();
    this.model.traverse(o=>{
      if(!o.isMesh)return;
      o.castShadow=true; o.frustumCulled=false;
      if(o.material.name==='g'){o.material=glow;this.glows.push(o);return}
      let m=seen.get(o.material); if(!m){m=o.material.clone(); m.userData.glow=m.emissive.clone(); if(aura){o.geometry.computeBoundingBox();const b=o.geometry.boundingBox;m.userData.k=1.9/(b.max.y-b.min.y)} seen.set(o.material,m); this.mats.push(m)} o.material=m;
    });
    if(aura!=null)this.u=bossSkin(this.mats,aura);
    this.mixer=new THREE.AnimationMixer(this.model); this.map=clips; this.o={hunch,neck,cape,lean,rate,bank,hover,mass}; this.hunch=hunch; this.air=1; this.limp=false;
    this.x=Object.fromEntries(['xspine','xneck','cape1','cape2','cape3','neck','head'].map(n=>[n,this.bone(n)])); this.spine=['hips','spine1','xspine','spine2','spine3'].map(n=>this.bone(n));
    this.last=new THREE.Vector3(); this.speed=0; this.yaw=0; this.turn=0; this.vf=0; this.vs=0; this.clock=Math.random()*9;
    this.kick={p:0,r:0,vp:0,vr:0}; this.eye=null; this.eyeW=0; this.gaze=new THREE.Quaternion();
    this.cur=null; this.name=''; this.aim=-9; this.aimW=0; this.flash=0; scene.add(this.root); this.sway(0);
  }
  bone(n){return this.model.getObjectByName(n)}
  clip(name){return CLIPS[this.map[name]||NAMES[name]||name]||CLIPS[this.map.Idle||'idle']}
  play(name,{once=false,speed=1,fade=.14,restart=false}={}){
    const clip=this.clip(name), a=this.mixer.clipAction(clip); if(/^(Run|Walk)/.test(name))speed*=this.o.rate;   // қадам жүру жылдамдығына сай, табан сырғымайды
    if(!restart&&(this.name===name||this.cur===a&&!once)){this.name=name;a.timeScale=speed;return clip.duration/speed}
    a.reset(); a.timeScale=speed; a.enabled=true;
    a.setLoop(once?THREE.LoopOnce:THREE.LoopRepeat,Infinity); a.clampWhenFinished=once;
    if(this.cur&&this.cur!==a){this.cur.fadeOut(fade); a.fadeIn(fade)}
    a.play(); this.cur=a; this.name=name; return clip.duration/speed;
  }
  dur(name){return this.clip(name).duration}
  // бағытты жүріс: set={i,f:[...],b,l,r}; vf — алға, vs — солға (бірлік/с). Клип пен қадам жиілігі нақты жылдамдыққа сай таңдалады
  move(set,vf,vs,fade=.2){
    const v=Math.hypot(vf,vs),S=this.model.scale.x; let d='i',go=v;
    if(v>.35)d=Math.abs(vf)>=Math.abs(vs)*.8?(vf>0?'f':'b'):(vs>0?'l':'r');
    else if(Math.abs(this.turn)>.7&&set.l){d=this.turn>0?'l':'r';go=Math.min(3,Math.abs(this.turn))*.16*S}   // орнында бұрылса, аяғын ауыстырып басады
    if(d==='i'||!set[d]){this.play(set.i,{fade});return}
    let best=null,bq=9;for(const n of [].concat(set[d])){const c=CLIPS[n],k=go/(Math.hypot(c.sx,c.sz)*S),q=Math.abs(Math.log(k))-(this.name===n?.25:0);if(q<bq){bq=q;best=[n,k]}}
    const old=this.cur,ph=this.gait&&old?old.time/old.getClip().duration:null, fresh=this.name!==best[0];
    this.play(best[0],{speed:Math.max(.35,Math.min(2.2,best[1])),fade}); if(fresh&&ph!=null)this.cur.time=ph*this.cur.getClip().duration; this.gait=best[0];
  }
  // соққыдан дене серпіледі: dx,dz — итерген бағыт (әлемде), p — күші
  jolt(dx,dz,p){const y=this.root.rotation.y,s=Math.sin(y),c=Math.cos(y),k=p*7/this.o.mass;this.kick.vp+=(dx*s+dz*c)*k;this.kick.vr-=(dx*c-dz*s)*k}
  // қимыл үстіне қосылатын жанды қозғалыс: еңкею, бұрылысқа жантаю, жамылғының желбіреуі
  sway(dt){
    const r=this.root,x=this.x,o=this.o,K=this.kick; this.clock+=dt;
    if(dt>0){
      const k=1-Math.exp(-9*dt), S=this.model.scale.x*dt, dx=(r.position.x-this.last.x)/S, dz=(r.position.z-this.last.z)/S, v=Math.min(9,Math.hypot(dx,dz)), y=r.rotation.y;
      this.speed+=(v-this.speed)*k; const d=Math.atan2(Math.sin(y-this.yaw),Math.cos(y-this.yaw))/dt; this.turn+=(Math.max(-6,Math.min(6,d))-this.turn)*k*.6;
      const c=v>8.9?0:1; this.vf+=((dx*Math.sin(y)+dz*Math.cos(y))*c-this.vf)*k*.7; this.vs+=((dx*Math.cos(y)-dz*Math.sin(y))*c-this.vs)*k*.7;
      const w=11/Math.sqrt(o.mass); for(const [a,b] of [['p','vp'],['r','vr']]){K[b]+=(-w*w*K[a]-w*.9*K[b])*dt;K[a]=Math.max(-.7,Math.min(.7,K[a]+K[b]*dt))}
      this.hunch+=(o.hunch-this.hunch)*Math.min(1,dt*3);
    }
    this.last.copy(r.position); this.yaw=r.rotation.y;
    const t=this.clock, s=this.speed/9;
    x.xspine.rotation.set(this.hunch+o.lean*s+K.p+o.bank*this.vf*.5+(o.bank?Math.sin(t*1.7)*.028:0),0,-this.turn*(.03+o.bank*.25)*Math.min(1,s*2+o.bank*4)-this.vs*o.bank+K.r); x.xneck.rotation.set(o.neck-o.lean*s*.8-K.p*.5,0,-K.r*.5);
    if(o.bank){this.model.rotation.set(K.p*.35,0,K.r*.35-this.vs*o.bank*.25);if(o.hover){this.air+=((this.limp?0:1)-this.air)*Math.min(1,dt*6);this.model.position.y=(o.hover+Math.sin(t*2)*.16+Math.sin(t*3.3)*.05)*this.air}}
    if(this.u){this.u.uTime.value=t;this.look(dt)}
    // шашақ дененің еңісіне қарамай төмен салбырайды
    UP.set(0,1,0); for(let i=4;i>=0;i--)UP.applyQuaternion(this.spine[i].quaternion); const tilt=Math.max(-.7,Math.min(1.5,Math.atan2(UP.z,UP.y)));
    x.cape1.rotation.set(o.cape+s*.75-tilt*.2+Math.sin(t*2.1)*.03+K.p*.6,0,Math.sin(t*1.3)*.03-this.turn*.03+K.r*.6);
    x.cape2.rotation.set(s*.22-tilt*.45+Math.sin(t*(2.3+s*9)-1)*(.04+s*.09),0,Math.sin(t*1.6-.8)*.03);
    x.cape3.rotation.set(s*.12-tilt*.3+Math.sin(t*(2.3+s*9)-2.1)*(.05+s*.16),0,Math.sin(t*1.9-1.6)*.04);
  }
  // басы нысанаға (eye) қарайды: клип қандай қалыпта болса да, мойын буыны айырмасын жабады
  look(dt){
    const e=this.eye,x=this.x; let on=0;
    if(e){
      const r=this.root,H=1.62*this.model.scale.x,y=-r.rotation.y; QA.identity();for(const b of this.spine)QA.multiply(b.quaternion);
      UP.set(e.x-r.position.x,(e.y||0)+1.4-r.position.y-H,e.z-r.position.z);const X=UP.x*Math.cos(y)+UP.z*Math.sin(y),Z=UP.z*Math.cos(y)-UP.x*Math.sin(y);UP.x=X;UP.z=Z;UP.normalize().applyQuaternion(QA.invert());
      F.set(0,0,1).applyQuaternion(x.head.quaternion).applyQuaternion(x.neck.quaternion);QB.setFromUnitVectors(F,UP);
      const a=2*Math.acos(Math.min(1,Math.abs(QB.w))); on=a>2.1?0:1; if(a>.95)QB.slerp(ID,1-.95/a);
      this.gaze.slerp(QB,1-Math.exp(-9*dt));
    }
    this.eyeW+=(on-this.eyeW)*Math.min(1,dt*6); if(this.eyeW>.01)x.xneck.quaternion.slerp(this.gaze,this.eyeW*.9);
  }
  update(dt){
    if(this.aim>-1){this.aim-=dt;this.aimW+=((this.aim>0?1:0)-this.aimW)*(1-Math.exp(-dt*(this.aim>0?26:9)))}
    this.mixer.update(dt); this.sway(dt);
    if(this.lids){this.blink=(this.blink||2)-dt;this.lids.visible=this.blink<.12;if(this.blink<=0)this.blink=rnd(2,5)}   // бала көзін жыпылықтатады
    if(this.flash>0||this.lit){this.flash=Math.max(0,this.flash-dt); this.lit=this.flash>0;
      for(const m of this.mats){m.emissive.copy(m.userData.glow); if(this.lit){m.emissive.setRGB(.9,.75,.6)}}}
  }
  remove(){scene.remove(this.root); this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.model); this.mats.forEach(m=>m.dispose()); this.model.traverse(o=>o.skeleton?.dispose())}
}

/* ---------- бөлшектер ---------- */
function dot(){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),q=g.createRadialGradient(32,32,0,32,32,32);
  q.addColorStop(0,'rgba(255,255,255,1)');q.addColorStop(.35,'rgba(255,255,255,.8)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)}
export const DOT=dot();
const pool=[];
for(let i=0;i<260;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:DOT,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));s.visible=false;scene.add(s);pool.push({s,v:new THREE.Vector3(),life:0,max:1,size:1,g:0})}
let pi=0;
export function burst(x,y,z,color,n=10,speed=4,size=.35,g=6,life=.55){
  for(let i=0;i<n;i++){const p=pool[pi=(pi+1)%pool.length];p.s.visible=true;p.s.position.set(x,y,z);p.s.material.color.set(color);
    p.v.set(rnd(-1,1),rnd(-.3,1.2),rnd(-1,1)).multiplyScalar(speed);p.life=p.max=life*rnd(.6,1.2);p.size=size*rnd(.6,1.4);p.g=g}
}
export function updateParticles(dt){
  for(const p of pool){if(p.life<=0)continue;p.life-=dt;if(p.life<=0){p.s.visible=false;continue}
    p.v.y-=p.g*dt;p.s.position.addScaledVector(p.v,dt);const k=p.life/p.max;p.s.scale.setScalar(p.size*(.4+k*.6));p.s.material.opacity=k}
}
