// moves.js: соққының сезімі — клиптің уақыт қисығы, комбо кестелері, қабаттап қимылдау, қару ізі, салмақ (кідіріс, наезд), денелердің қысылуы.
// Мұндағы жоғарғы деңгейдегі код басқа модульдерге тимейді: weapons.js осы кестелерді бірінші болып оқиды
import {THREE,clamp,CLIPS} from './core.js';
import {cam} from './camera.js';
import {FX,shake} from './fight.js';
import * as VX from './vfx.js';

/* ---------- адымдар ----------
   st(клип, T — тиетін сәті, dur — ұзақтығы, next — келесі соққыға өтетін сәті, dmg, қосымша). Уақыт секундпен; кестеде at, next — dur үлесі (coop.js соны оқиды)
   go — нысанаға қарай қанша метр ұмтылады; side — жүз қай жаққа жүреді (+1 солға, -1 оңға); arc — соққы доғасы (cos), reach — жетуі;
   c — іздің түсі, hot — іздің қалыңдығы мен жарықтығы, p — соққының салмағы (0..1): кідіріс, діріл, наезд осыдан; up, pow — жауды лақтыруы */
export const st=(clip,T,dur,next,dmg,o)=>({clip,dur,at:T/dur,next:next/dur,dmg,p:.2,...o});
export const STEPS={
  sabre:[st('ks1',.15,.52,.31,11,{go:.7,side:.6,c:0x38e0d8,p:.16}),st('ks2',.15,.54,.33,11,{go:.7,side:-1,c:0x5a96ff,p:.2}),
    st('ks3',.24,.6,.46,15,{go:.6,side:.7,arc:-1,reach:2.9,c:0xa070ff,cut:[.05,.36],hot:1.15,p:.34}),st('ks4',.42,1.02,.86,27,{go:1.3,arc:.1,reach:2.9,c:0xffb030,hot:1.7,cut:[.12,.52],p:.8,heavy:true,up:7,pow:5.5})],
  spear:[st('kp1',.16,.46,.31,10,{go:.8,c:0xffb850,p:.16}),st('kp2',.18,.52,.35,11,{go:.7,c:0xffb850,p:.22}),
    st('kp3',.25,.62,.48,14,{go:.5,side:1,arc:-1,reach:3.4,c:0xff9a40,cut:[.06,.4],hot:1.1,p:.36}),st('kp4',.3,.86,.72,25,{go:2.2,c:0xffd070,p:.75,heavy:true,up:5,pow:11})],
  gavel:[st('kg1',.36,.96,.84,27,{go:.9,side:-.9,arc:-.2,reach:3.2,c:0xffa030,hot:1.35,cut:[.1,.46],p:.7,heavy:true,up:6,pow:8}),st('kg2',.33,.92,.8,27,{go:.9,side:.9,arc:-.2,reach:3.2,c:0xffa030,hot:1.35,cut:[.1,.44],p:.7,heavy:true,up:6,pow:8}),
    st('kg3',.5,1.3,1.12,40,{go:1.4,arc:.3,reach:3.1,c:0xffd060,hot:1.9,cut:[.24,.56],p:1,heavy:true,up:8.2,pow:4.5,slam:1})],
  rifle:[st('kr1',.0,.13,.13,4),st('kr1',.0,.13,.13,4),st('kr1',.0,.13,.13,4),st('kr2',.05,.27,.27,8.5,{p:.4,boom:1})],
  tesla:[st('kt1',.17,.46,.46,14),st('kup',.19,.46,.46,14),st('kthrow',.28,.64,.62,21,{p:.55,heavy:true,up:6,pow:4})],
  poison:[st('kthrow',.27,.58,.58,10),st('kfling',.22,.54,.54,10),st('kheave',.4,.84,.82,15,{p:.5,heavy:true,big:1})],
  vine:[st('kup',.21,.6,.54,16),st('kchop',.27,.66,.56,16),st('ks4',.42,1.05,.9,28,{p:.6,heavy:true,up:7.6,pow:2,ring:1})],
  earth:[st('kheave',.27,.62,.52,16),st('kg2',.28,.66,.56,18,{two:1}),st('kg3',.44,1.15,.92,30,{p:.8,heavy:true,up:7.4,pow:4})],
  blade:[st('kfling',.16,.4,.4,17),st('kfling2',.17,.42,.42,17),st('kdash',.23,.56,.56,21,{p:.5,heavy:true,big:1,up:6,pow:4})],
  stars:[st('kfling',.16,.42,.37,3.7,{n:3}),st('kfling2',.17,.42,.37,3.7,{n:3}),st('kthrow',.26,.62,.62,3.9,{n:5,big:1})],
  quill:[st('ks1',.18,.52,.49,15,{roll:.3}),st('ks2',.18,.52,.49,15,{roll:-.3}),st('kchop',.29,.74,.7,24,{roll:1.35,p:.55,heavy:true,big:1,up:6,pow:6})],
  voice:[st('kh1',.17,.48,.48,14),st('kh2',.17,.48,.48,14),st('kh3',.25,.66,.66,21,{p:.5,heavy:true})]};
// бір батырманың басқа соққылары: секіріп жүріп — төбеден, шапшаңдықтан соң — сырғып өтіп
const AIR=st('kair',.27,.74,.62,21,{air:1,c:0xffc860,hot:1.6,cut:[.1,.32],p:.8,heavy:true,up:7,pow:4,go:0});
const DASH={sabre:st('kdash',.2,.62,.46,17,{c:0x60f0ff,hot:1.5,cut:[.03,.32],side:-1}),spear:st('kp4',.2,.62,.48,17,{c:0xffd070}),gavel:st('kg1',.26,.74,.62,26,{c:0xffa030,hot:1.5,cut:[.05,.36],side:-1}),far:st('kslide',.17,.6,.46,15,{})};
for(const k in DASH)Object.assign(DASH[k],{thru:1,p:.6,heavy:true,up:6.5,pow:4});
export const special=(id,kind)=>kind==='air'?id==='gavel'?{...AIR,dmg:32,p:1}:AIR:DASH[id]||DASH.far;

/* ---------- клиптің уақыт қисығы: баяу замах, жылдам тию, жұмсақ проводка ---------- */
export function clipTime(S,t){
  const c=CLIPS[S.clip],D=c.duration,H=c.hit||0,T=S.dur*S.at;
  if(T<.02)return Math.min(D,t);
  const l=Math.min(.075,T*.42,H*.6),v=1.2,a=T-l,b=T+.05,x0=H-l*v,x1=Math.min(D,H+.05*v);
  if(t<=a)return x0*(1-(1-clamp(t/a,0,1))**1.7);
  if(t<=b)return x0+(x1-x0)*(t-a)/(b-a);
  const u=clamp((t-b)/Math.max(.05,S.dur-b),0,1);return x1+(D-x1)*(1-(1-u)**1.35);
}
// толық денелі клипті қисықпен жүргізу. Уақытты timeScale арқылы береміз: бірлескен ойында көршіге дәл солай жетеді
export function drive(h,dt){
  const a=h.actor,c=a.cur,S=h.step;if(!c||!S||c.getClip().name!==S.clip||!(dt>0))return;
  let v=(clipTime(S,h.t)-c.time)/dt;if(h.stick>0){h.stick-=dt;v*=.08}
  c.timeScale=clamp(v,0,6);
}
export const full=(h,A)=>!A.free||!!h.step?.air||!!h.step?.thru;   // бүкіл денемен соғады ма

/* ---------- жүріп жүріп соғу: үстіңгі денесі соққы клипін қайталайды, тұрса — аяғы да ---------- */
const LEG=/^(leg|foot)/,ID=new THREE.Quaternion(),Q=new THREE.Quaternion(),HB=new THREE.Quaternion(),HC=new THREE.Quaternion(),P=new THREE.Vector3();
const parts=c=>c._parts||=c.tracks.map(e=>{const [n,k]=e.name.split('.');return {n,pos:k==='position',leg:LEG.test(n),it:e.createInterpolant()}});
// микшер өзгермеген мәнді қайта жазбайды, сондықтан буынның өз қалпын (base) бөлек есте сақтаймыз
function base(B,actor,n,pos){const o=B[n+pos]||=(()=>{const b=actor.bone(n),v=pos?b.position:b.quaternion;return {v,base:v.clone(),last:v.clone().set(9,9,9,9),snap:v.clone(),cur:v.clone()}})();if(!o.v.equals(o.last))o.base.copy(o.v);return o}
export function poseLayer(h,dt,on){
  const a=h.actor,B=a._lay||={};let w=h.layW||0;
  if(!h.lay||!on&&!w)return;
  w=h.layW=clamp(w+(on?dt*16:-dt*7),0,1);
  const S=h.lay,c=CLIPS[S.clip],L=parts(c);
  if(h.laySeen!==S||h.layT<h.layLast){h.laySeen=S;for(const k in B)B[k].snap.copy(B[k].cur)}
  h.layT+=dt;h.layLast=h.layT;
  if(!w){for(const k in B)B[k].v.copy(B[k].base),B[k].last.set(9,9,9,9);h.legW=0;return}
  const t=Math.min(c.duration-.001,clipTime(S,h.layT)),k=clamp(h.layT/.07,0,1),e=w*w*(3-2*w);
  h.legW=(h.legW||0)+((on&&a.speed<1.1?1:0)-(h.legW||0))*(1-Math.exp(-14*dt));const lw=h.legW<.01?0:h.legW;
  for(const p of L){
    const o=base(B,a,p.n,p.pos),v=p.it.evaluate(Math.max(0,t));
    if(p.pos){o.cur.lerpVectors(o.snap,P.fromArray(v),k);o.v.lerpVectors(o.base,o.cur,e*lw);o.last.copy(o.v);continue}
    Q.fromArray(v);
    if(p.n==='hips'){HC.copy(Q);o.cur.slerpQuaternions(o.snap,Q,k);o.v.slerpQuaternions(o.base,o.cur,e*lw);HB.copy(o.v);o.last.copy(o.v);continue}
    // жамбасы жүрісте қалса, оның бұрылысын белі өтейді: қолы дәл сол бағытқа сермейді
    if(p.n==='spine1'){HB.invert().multiply(HC);const q=2*Math.acos(Math.min(1,Math.abs(HB.w)));if(q>1.15)HB.slerp(ID,1-1.15/q);Q.premultiply(HB)}
    o.cur.slerpQuaternions(o.snap,Q,k);o.v.slerpQuaternions(o.base,o.cur,p.leg?e*lw:e);o.last.copy(o.v);
  }
}

/* ---------- салмақ ---------- */
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches?.3:1;
// p — 0..1: әлем сәл қатып, камера бір сәт жақындайды. Бөтен ойыншының соққысында (power=NaN) сезілмейді
export function feel(G,p){
  if(!(G.power>=0))return;
  if(G.coop)G.hero.stick=.03+p*.05;else FX.hitstop=Math.max(FX.hitstop,.022+.085*p);
  shake(.12+.5*p);if(p>.15)cam.fov=Math.max(cam.fov-(1+5*p)*calm,-7);
}
// дене 2-3 кадр қысылып, серпіліп қайтады
const SQ=new Map();
export function squash(a,p){if(a.want)return;const o=SQ.get(a);if(o&&o.t<.05&&o.p>p)return;SQ.set(a,{t:0,p})}
export function tickSquash(dt){for(const [a,o] of SQ){const s=o.p*Math.exp(-13*o.t)*Math.cos(34*o.t);o.t+=dt;if(o.t>.4){a.root.scale.setScalar(1);SQ.delete(a)}else a.root.scale.set(1+s*.6,1-s,1+s*.6)}}
// күштің жау денесіне қатысты бағытына сай клип: x — күш, dir — жаудың қарап тұрған жағы
export function flinch(e,fx,fz){
  const s=Math.sin(e.dir),c=Math.cos(e.dir),f=fx*s+fz*c,l=fx*c-fz*s;e.alt=!e.alt;
  return f>.55?'hitC':l>.42?'hitL':l<-.42?'hitR':e.alt?'hitA':'hitB';
}
/* ---------- қару ізі ---------- */
export function trace(h,dt){
  const S=h.step,T=S?S.dur*S.at:0,on=h.act==='atk'&&!!S?.c,[a,b]=S?.cut||[T-.08,T+.09];
  VX.slash(h.actor,on&&h.t>a&&h.t<b,S?.c||0xffffff,S?.hot||1,dt);
}
