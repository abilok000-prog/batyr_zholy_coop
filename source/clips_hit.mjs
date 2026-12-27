// clips_hit.mjs: батырдың соққы клиптері мен жаудың ұшып құлауы -> packs/anim_hit.js   (node clips_hit.mjs)
// Көзі: Quaternius Universal Animation Library (CC0). Найза, автомат, зорайтқыш ұстаған қол кодпен (екі буынды IK) қойылады.
// Уақыты табиғи күйінде: замах пен соққының ырғағын ойын ішінде moves.js drive() береді; hit — клиптегі тиген сәт.
import fs from 'node:fs';
import * as T from 'three';
import {V,loadSource,makeClip,writeAnims} from './rig.mjs';
await loadSource();
const S=(c,a,b,f)=>[c,a,b,f], smooth=t=>t*t*(3-2*t);
// k=[[сәт, мән не [x,y,z]]...] арасымен жұмсақ жүру (сәт — секунд)
const kf=(t,k)=>{let i=0;while(i<k.length-1&&k[i+1][0]<=t)i++;const [a,x]=k[i],[b,y]=k[i+1]||k[i],q=b>a?smooth(Math.min(1,Math.max(0,(t-a)/(b-a)))):0;return Array.isArray(x)?x.map((v,j)=>v+(y[j]-v)*q):x+(y-x)*q};

/* ---------- қол IK: батыр қаңқасының буын аралары (models.js hero) ---------- */
const O={spine1:[0,.049,.05],spine2:[0,.156,-.007],spine3:[0,.209,.002],shl:[.102,.017,.023],armupl:[.052,.036,-.004],shr:[-.101,.017,.023],armupr:[-.052,.036,-.004]}, UPL=.176, LOL=.227;
const W=new T.Quaternion(), WEAPON=(up,out)=>V(0,0,1).applyEuler(new T.Euler(-out,up,0));   // look.js HOLD: қарудың қолдағы бағыты
const basis=(d,n)=>new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(d,n,d.clone().cross(n)));
function chest(L){const q=L.hips.clone(),p=L.pos.clone();for(const b of ['spine1','spine2','spine3']){p.add(V(...O[b]).applyQuaternion(q));q.multiply(L[b])}return {p,q}}
// s — қол, at — кеудеден бастап нүкте (дүние осьтерімен: +z алға, +x солға), pole — шынтақ қарайтын жақ, aim — қару бағыты, k — үлесі
function reach(L,s,at,{pole=[s==='r'?-.5:.5,-1,-.2],aim=null,grip=null,k=1}={}){
  if(k<=0)return;const C=chest(L),g=s==='r'?-1:1,P=C.p.clone().add(V(...O['sh'+s]).applyQuaternion(C.q)),qs=C.q.clone().multiply(L['sh'+s]);P.add(V(...O['armup'+s]).applyQuaternion(qs));
  const t=C.p.clone().add(V(...at)).sub(P);if(t.length()>.392)t.setLength(.392);if(t.length()<.12)t.setLength(.12);
  const l=t.length(),d=t.clone().normalize(),a=(UPL*UPL+l*l-LOL*LOL)/(2*l),h=Math.sqrt(Math.max(0,UPL*UPL-a*a)),pl=V(...pole);pl.addScaledVector(d,-pl.dot(d)).normalize();
  const E=d.clone().multiplyScalar(a).addScaledVector(pl,h),u=E.clone().normalize(),f=t.clone().sub(E).normalize();let n=u.clone().cross(f);if(n.lengthSq()<1e-6)n=pl.clone().cross(d).negate();n.normalize();
  const R=basis(V(g,0,0),V(0,-g,0)).invert(),up=basis(u,n).multiply(R),lo=basis(f,n).multiply(R);let H=lo.clone();
  if(aim){const w=grip.clone().applyQuaternion(H);H.premultiply(new T.Quaternion().setFromUnitVectors(w,V(...aim).normalize()))}
  const put=(b,q)=>L[b]=L[b].clone().slerp(q,k), qi=q=>q.clone().invert();
  put('armup'+s,qi(qs).multiply(up));put('armlo'+s,qi(up).multiply(lo));put('hand'+s,qi(lo).multiply(H));
}
const turn=(L,b,x=0,y=0,z=0)=>L[b]=L[b].clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(x,y,z)));
const SPEAR=WEAPON(.55,.12), COIL=WEAPON(.6,.3);
// түйреу: h — қолдың жолы, a — найзаның бағыты, shield — қалқанды қол
const thrust=(D,h,a,sh)=>(L,u)=>{const t=u*D;reach(L,'r',kf(t,h),{aim:kf(t,a),grip:SPEAR,pole:[-1,-.35,-.5]});if(sh)reach(L,'l',kf(t,sh),{pole:[1,-.6,0],k:.85})};

const dur=segs=>segs.reduce((s,[,a=0,b])=>s+b-a,0), clip=(segs,hit,o={})=>({segs,hit,nat:1,blend:.05,...o});
const both=(segs,hit,mk)=>clip(segs,hit,{edit:mk(dur(segs))});
const CLIPS={
  /* қылыш: қиғаш төменнен, кері қиғаш, айнала тілу, секіріп төбеден */
  ks1:clip([S('Sword_Regular_A',0,.43),S('Sword_Regular_A_Rec',0,.6)],.25),
  ks2:clip([S('Sword_Regular_B',0,.53),S('Sword_Regular_B_Rec',0,.65)],.27),
  ks3:clip([S('Sword_Light_A',0,.37),S('Sword_Light_A_Rec',0,.45)],.24),
  ks4:clip([S('Sword_Regular_C',0,1.75)],.645),
  kdash:clip([S('Sword_Dash',0,1.25)],.33), kair:clip([S('Sword_GroundPound',0,1.17)],.3),
  /* балға */
  kg1:clip([S('Sword_Heavy_A',0,.73),S('Sword_Heavy_A_Rec',0,.75)],.47), kg2:clip([S('Sword_Heavy_B',0,.5),S('Sword_Heavy_B_Rec',0,.7)],.41), kg3:clip([S('Sword_Heavy_D',0,2.1)],.62),
  /* найза: төте түйреу, жоғарыдан түйреу, құйын, ұшып түйреу */
  kp1:both([S('Punch_Cross',.05,.75)],.17,D=>thrust(D,[[0,[-.31,-.16,.02]],[.09,[-.34,-.12,-.16]],[.17,[-.24,-.02,.36]],[.3,[-.25,-.04,.33]],[D,[-.3,-.22,.08]]],[[0,[.16,.02,1]],[.17,[.16,.02,1]],[D,[.05,.45,1]]],[[0,[.16,-.05,.26]],[.17,[.26,-.1,.1]],[D,[.18,-.06,.24]]])),
  kp2:both([S('OverhandThrow',.1,1.05)],.29,D=>thrust(D,[[0,[-.24,.1,.0]],[.14,[-.26,.24,-.16]],[.29,[-.14,.1,.36]],[.42,[-.14,.02,.36]],[D,[-.3,-.22,.08]]],[[0,[.1,.1,1]],[.14,[.1,-.12,1]],[.29,[.12,-.24,1]],[D,[.05,.45,1]]],[[0,[.18,.02,.26]],[.29,[.3,-.12,-.02]],[D,[.18,-.06,.24]]])),
  kp3:clip([S('Sword_Light_A',0,.37),S('Sword_Light_B',0,.12),S('Sword_Light_A_Rec',.12,.5)],.24),
  kp4:both([S('Melee_Hook',0,.47),S('Melee_Hook_Rec',0,.6)],.25,D=>thrust(D,[[0,[-.31,-.14,.0]],[.13,[-.34,-.02,-.2]],[.25,[-.23,.02,.37]],[.47,[-.24,.0,.36]],[D,[-.3,-.22,.08]]],[[0,[.16,.05,1]],[.25,[.15,.02,1]],[.47,[.15,.05,1]],[D,[.05,.45,1]]],[[0,[.12,.0,.3]],[.25,[.32,.06,-.14]],[.47,[.32,.02,-.1]],[D,[.18,-.06,.24]]])),
  /* сырғып шалу: алыстан ұратын қаруларға ортақ */
  kslide:clip([S('Slide_Start',.1,.6),S('Slide_Exit',0,.5)],.2),
  /* жайпап сілтеу, лақтыру, көтеру, төбеден ұру */
  kfling:clip([S('Sword_Light_B',.08,.43),S('Sword_Light_B_Rec',0,.45)],.19), kfling2:clip([S('Sword_Light_C',.27,.87),S('Sword_Light_C_Rec',0,.4)],.2),
  kthrow:clip([S('OverhandThrow',.05,1.15)],.32), kheave:clip([S('Zombie_Scratch',.25,1.65)],.33), kup:clip([S('Sword_UpperCut',.05,.5),S('Sword_Light_B_Rec',0,.5)],.22), kchop:clip([S('Sword_Attack',.05,1.4)],.36),
  /* тесла: алға нұсқау, төменнен сермеу */
  kt1:both([S('Punch_Cross',.05,.75)],.17,D=>(L,u)=>{const t=u*D;reach(L,'r',kf(t,[[0,[-.2,-.1,.1]],[.1,[-.26,.02,-.04]],[.17,[-.04,.08,.4]],[.32,[-.08,.1,.36]],[D,[-.2,-.18,.16]]]),{aim:kf(t,[[0,[-.1,.8,.6]],[.1,[-.2,1,-.1]],[.17,[0,.08,1]],[.32,[0,.3,1]],[D,[-.1,.8,.6]]]),grip:COIL,pole:[-1,-.5,-.3]})}),
  /* автомат: екі қолдап ұстау; kr2 — күшейтілген оқтың серпілісі */
  kr1:both([S('Sword_Idle',0,.4)],0,D=>rifle(t=>[kf(t,[[0,.0],[.03,.05],[.13,.0]]),0])), kr2:both([S('Sword_Idle',0,.5)],.05,D=>rifle(t=>[kf(t,[[0,-.02],[.05,-.03],[.09,.15],[.4,.0]]),kf(t,[[0,0],[.05,.03],[.1,-.3],[.42,0]])])),
  /* зорайтқыш: дем алып шалқаяды, айқайлап алға еңкейеді */
  kh1:both([S('Punch_Jab',0,.7)],.2,D=>shout(D,.2,[[0,[.24,-.16,.1]],[.12,[.35,-.03,.05]],[.2,[.34,.1,.16]],[D,[.24,-.16,.1]]],1)),
  kh2:both([S('Punch_Cross',0,.7)],.2,D=>shout(D,.2,[[0,[.2,-.1,.2]],[.12,[.16,-.02,.16]],[.2,[.12,.1,.4]],[D,[.2,-.1,.2]]],1)),
  kh3:both([S('Melee_Hook',0,.47),S('Melee_Hook_Rec',0,.5)],.25,D=>shout(D,.25,[[0,[.1,.0,.28]],[.14,[.08,.22,.2]],[.25,[.07,.22,.3]],[.47,[.07,.2,.3]],[D,[.2,-.1,.2]]],1.7)),
  /* жау: шалқалай ұшып құлау, жерге соғылып қалу, орнынан тұру */
  kfly:clip([S('Hit_Knockback',.03,.83)],null), krise:clip([S('LayToIdle',.1,1.53)],null)
};
function rifle(f){return (L,u)=>{const t=u*.5,[b,p]=f(t);turn(L,'spine2',p*.7,.12,0);turn(L,'neck',-p*.5,0,0);reach(L,'r',[-.13,.05-p*.25,.2-b],{pole:[-1,-.8,-.1]});reach(L,'l',[.01,.05-p*.5,.36-b],{pole:[.6,-1,0]})}}
function shout(D,hit,left,k){return (L,u)=>{const t=u*D,a=kf(t,[[0,0],[hit*.6,-.3*k],[hit+.02,.3*k],[hit+.2,.2*k],[D,0]]);turn(L,'spine2',a*.75,0,0);turn(L,'spine3',a*.35,0,0);turn(L,'neck',-a*.55,0,0);
  const w=kf(t,[[0,.4],[hit*.6,1],[hit+.22,1],[D,.3]]);reach(L,'r',[-.09,.21,.2],{pole:[-1,-.7,-.1],k:w});reach(L,'l',kf(t,left),{pole:[1,-.7,-.2],k:.9})}}

const list=Object.entries(CLIPS).map(([n,o])=>{const c=makeClip(n,o);
  // тиген сәтте жүздің қай жаққа жүріп бара жатқаны: moves.js side/up осыдан алынды
  if(c.hit){const at=t=>{const i=Math.min(c.frames.length-1,t/c.D*(c.frames.length-1)),a=c.frames[i|0],q=chest(a),h=q.q.clone().multiply(a.shr).multiply(a.armupr).multiply(a.armlor).multiply(a.handr);return V(0,0,1).applyQuaternion(h).multiplyScalar(.8).add(q.p)},v=at(c.hit+1/30).sub(at(c.hit-1/30)).normalize();console.log(n.padEnd(8),c.D.toFixed(2),'hit',c.hit.toFixed(2),'бағыты',v.toArray().map(x=>x.toFixed(2)).join(' '))}
  return c});
const bin=await writeAnims(list);
fs.writeFileSync(new URL('./packs/anim_hit.js',import.meta.url),`// clips_hit.mjs жазған: соққы клиптері. Көзі — Quaternius Universal Animation Library (CC0)\nMODELS.anim_hit="${bin.toString('base64')}";\n`);
