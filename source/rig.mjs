// rig.mjs: Quaternius адамдары мен UAL қимылдарын бір ортақ қаңқаға келтіреді (CC0 көздер)
// Ортақ қаңқа: T-қалып, барлық буынның бастапқы бұрылысы нөл. Сондықтан бір клип жиыны барлық кейіпкерге жарайды.
import {NodeIO,Document} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {prune,quantize} from '@gltf-transform/functions';
import * as T from 'three';
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
const Q='/home/user/q/quaternius-showcase/public/glb/', U='/home/user/q/tilakverse-assets/quaternius/universal-animation-library';

/* ---------- ортақ қаңқа ---------- */
const side=(s,S)=>[['sh'+s,'spine3'],['armup'+s,'sh'+s],['armlo'+s,'armup'+s],['hand'+s,'armlo'+s],['th'+s,'hand'+s],['ia'+s,'hand'+s],['ib'+s,'ia'+s],['ma'+s,'hand'+s],['mb'+s,'ma'+s]];
export const BONES=[['hips',null],['spine1','hips'],['xspine','spine1'],['spine2','xspine'],['spine3','spine2'],['xneck','spine3'],['neck','xneck'],['head','neck'],
  ...side('l'),...side('r'),...['l','r'].flatMap(s=>[['legup'+s,'hips'],['leglo'+s,'legup'+s],['foot'+s,'leglo'+s]]),['cape1','spine3'],['cape2','cape1'],['cape3','cape2']];
export const PARENT=Object.fromEntries(BONES);
const EXTRA=new Set(['xspine','xneck','cape1','cape2','cape3']);
// саусақтар ойында қозғалмайды: қалпы (жұдырық, тырнақ, ашық) торға күйдіріледі, сондықтан соңғы қаңқада жоқ
const FINGER=/^(th|i[ab]|m[ab])[lr]$/, OUT=BONES.filter(([b])=>!FINGER.test(b)), OIDX=Object.fromEntries(OUT.map(([n],i)=>[n,i]));

/* ---------- қимыл көзі ---------- */
const SRC={hips:'pelvis',spine1:'spine_01',spine2:'spine_02',spine3:'spine_03',neck:'neck_01',head:'Head'};
for(const s of 'lr')Object.assign(SRC,{['sh'+s]:'clavicle_'+s,['armup'+s]:'upperarm_'+s,['armlo'+s]:'lowerarm_'+s,['hand'+s]:'hand_'+s,['th'+s]:'thumb_02_'+s,['ia'+s]:'index_01_'+s,['ib'+s]:'index_02_'+s,['ma'+s]:'middle_01_'+s,['mb'+s]:'middle_02_'+s,['legup'+s]:'thigh_'+s,['leglo'+s]:'calf_'+s,['foot'+s]:'foot_'+s});
const FPS=30, src={};
export async function loadSource(){
  for(const f of [U+'/Unreal-Godot/UAL1.glb',U+'-2/Unreal-Godot/UAL2.glb']){
    const root=(await io.read(f)).getRoot(), joints=root.listSkins()[0].listJoints(), rest=new Map();
    for(const j of joints)rest.set(j,new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(new T.Matrix4().fromArray(j.getWorldMatrix()))));
    const byName=Object.fromEntries(joints.map(j=>[j.getName(),j]));
    for(const a of root.listAnimations())src[a.getName()]??={a,joints,rest,byName};
  }
  return Object.keys(src);
}
// клиптің t сәтіндегі ортақ қаңқа қалпы: {буын: дүниелік бұрылыс айырмасы}, hips орны
export function poser(name){
  const S=src[name]; if(!S)throw Error('клип жоқ '+name); if(S.poser)return S.poser;
  const tr=new Map(); let dur=0;
  for(const c of S.a.listChannels()){const s=c.getSampler(),inp=s.getInput().getArray(),o=s.getOutput(); dur=Math.max(dur,inp[inp.length-1]);
    const k=tr.get(c.getTargetNode())||{}; k[c.getTargetPath()]={inp,vals:Array.from({length:o.getCount()},(_,i)=>o.getElement(i,[]))}; tr.set(c.getTargetNode(),k)}
  const at=(ch,t)=>{const {inp,vals}=ch;let i=0;while(i<inp.length-1&&inp[i+1]<=t)i++;if(i>=inp.length-1)return [vals[i],vals[i],0];return [vals[i],vals[i+1],Math.max(0,(t-inp[i])/(inp[i+1]-inp[i]))]};
  const armature=new T.Matrix4().fromArray(S.joints[0].getParentNode().getWorldMatrix());
  const pose=t=>{
    const W=new Map(), out={};
    for(const j of S.joints){const c=tr.get(j)||{}; const q=new T.Quaternion().fromArray(j.getRotation()),p=V().fromArray(j.getTranslation());
      if(c.rotation){const [a,b,k]=at(c.rotation,t);q.fromArray(a).slerp(new T.Quaternion().fromArray(b),k)}
      if(c.translation){const [a,b,k]=at(c.translation,t);p.fromArray(a).lerp(V().fromArray(b),k)}
      W.set(j,new T.Matrix4().compose(p,q,V(1,1,1)).premultiply(W.get(j.getParentNode())||armature))}
    for(const [n,s] of Object.entries(SRC)){const j=S.byName[s]; const get=j=>new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(W.get(j))).multiply(S.rest.get(j).clone().invert());
      out[n]=get(j); if(/^[im]b/.test(n))out[n].slerp(get(S.byName[s.replace('_02','_03')]),.5)}
    out.pos=V().setFromMatrixPosition(W.get(S.byName.pelvis));
    out.hand=V().setFromMatrixPosition(W.get(S.byName.hand_r)); out.handL=V().setFromMatrixPosition(W.get(S.byName.hand_l));
    out.fl=V().setFromMatrixPosition(W.get(S.byName.foot_l)); out.fr=V().setFromMatrixPosition(W.get(S.byName.foot_r));
    return out};
  return S.poser={pose,dur};
}
const mirrorQ=q=>new T.Quaternion(q.x,-q.y,-q.z,q.w), swap=n=>/[lr]$/.test(n)&&/^(sh|arm|hand|th|i[ab]|m[ab]|leg|foot)/.test(n)?n.slice(0,-1)+(n.endsWith('l')?'r':'l'):n;
function mirror(p){const o={pos:V(-p.pos.x,p.pos.y,p.pos.z),hand:p.handL.clone().setX(-p.handL.x),handL:p.hand.clone().setX(-p.hand.x),fl:p.fr.clone().setX(-p.fr.x),fr:p.fl.clone().setX(-p.fl.x)};for(const n in SRC)o[n]=mirrorQ(p[swap(n)]);return o}
// segs: [[клип,басы,соңы,{m:айна}]...]; hit: соққы сәті (сек, segs бойынша) не 'auto'; at: клиптегі үлесі; dur: жаңа ұзақтық
// arms: [{clip,f:сәті|loop,sides,m,w}]; loop: соңы басына тең; y: жамбас биіктігіне қосымша
export function makeClip(name,o){
  const segs=o.segs.map(([c,a=0,b,f={}])=>{const P=poser(c);b??=P.dur;return {P,a,b,f,k:f.x||1,len:(b-a)*(f.x||1)}}), total=segs.reduce((s,x)=>s+x.len,0);
  const raw=t=>{let i=0;while(i<segs.length-1&&t>segs[i].len){t-=segs[i].len;i++}const s=segs[i];const w=Math.min(s.b-s.a,Math.max(0,t)/s.k);let p=s.P.pose(s.f.rev?s.b-w:s.a+w);return s.f.m?mirror(p):p};
  let hit=o.hit;
  if(hit==='auto'){let best=0;const tip=p=>p.hand.clone().add(V(0,0,.7).applyQuaternion(p.handr)),tipL=p=>p.handL.clone().add(V(0,0,.2).applyQuaternion(p.handl));let a=raw(0);
    for(let t=1/60;t<=total;t+=1/60){const b=raw(t),v=Math.max(tip(b).distanceTo(tip(a)),o.left?tipL(b).distanceTo(tipL(a)):0);if(v>best){best=v;hit=t}a=b}}
  const D=o.dur||total, at=o.nat?hit:(o.at??.5)*D, warp=t=>hit==null?t/D*total:t<at?t/at*hit:hit+(t-at)/(D-at)*(total-hit);
  const n=Math.max(2,Math.round(D*FPS)+1), frames=[];
  const local=p=>{const L={pos:p.pos};for(const nm in SRC){let q=PARENT[nm];while(EXTRA.has(q))q=PARENT[q];L[nm]=q?p[q].clone().invert().multiply(p[nm]):p[nm].clone()}return L};
  const A=(o.arms||[]).map(a=>({f:0,sides:'lr',w:1,...a,P:poser(a.clip)}));   // қолды басқа клиптен алу
  for(let i=0;i<n;i++){const t=i/(n-1)*D, L=local(raw(warp(t)));
for(const a of A){let p=a.P.pose(a.f!=null&&!a.loop?a.f:(t/D*(a.n||1)%1)*a.P.dur);if(a.m)p=mirror(p);const l=local(p);for(const nm in SRC)if(/^(sh|arm|hand)/.test(nm)&&a.sides.includes(nm.at(-1)))L[nm]=L[nm].clone().slerp(l[nm],typeof a.w==='function'?a.w(t/D):a.w)}
    if(o.y)L.pos.y+=o.y; if(o.xz!=null){L.pos.x*=o.xz;L.pos.z=-.05+(L.pos.z+.05)*o.xz} if(o.edit)o.edit(L,t/D); frames.push(L)}
  if(o.blend){const k=Math.round(o.blend*FPS);for(let s=1,f=0;s<segs.length;s++){f+=segs[s-1].len; // бөліктер түйісін жұмсарту
    let c=frames.findIndex((_,i)=>warp(i/(n-1)*D)>f+1e-4);if(c<1)continue;const a=Math.max(0,c-k),b=Math.min(n-1,c+k),A0=frames[a],B0=frames[b];
    for(let i=a+1;i<b;i++){const u=(i-a)/(b-a),w=1-Math.abs(u*2-1);for(const nm in SRC){const m=A0[nm].clone().slerp(B0[nm],u*u*(3-2*u));frames[i][nm]=frames[i][nm].clone().slerp(m,w)}frames[i].pos=frames[i].pos.clone().lerp(A0.pos.clone().lerp(B0.pos,u),w)}}}
  if(o.loop){frames[n-1]={...frames[0]}}
  // қадам жылдамдығы: жердегі табан денеге қатысты қаншалықты кейін жылжиды
  let step=null;if(o.loop){const N=60,P=Array.from({length:N+1},(_,i)=>raw(i/N*total)),vs=[];for(let i=0;i<N;i++){const s=P[i].fl.y+P[i+1].fl.y<P[i].fr.y+P[i+1].fr.y?'fl':'fr';vs.push([(P[i][s].x-P[i+1][s].x)/total*N,(P[i][s].z-P[i+1][s].z)/total*N])}
    vs.sort((a,b)=>Math.hypot(...a)-Math.hypot(...b));const m=vs.slice(N*.3|0,N*.85|0);step=[0,1].map(k=>m.reduce((s,v)=>s+v[k],0)/m.length)}
  return {name,D,frames,hit,total,step,at:hit==null?0:at};
}
// артық кілттерді алып тастау
function reduce(vals,err,dist,mix){const keep=new Set([0,vals.length-1]);
  const go=(a,b)=>{if(b-a<2)return;let w=0,wi=-1;for(let i=a+1;i<b;i++){const d=dist(vals[i],mix(vals[a],vals[b],(i-a)/(b-a)));if(d>w){w=d;wi=i}}if(w>err){keep.add(wi);go(a,wi);go(wi,b)}};
  go(0,vals.length-1);const k=[...keep].sort((a,b)=>a-b);return k.length===2&&dist(vals[0],vals[vals.length-1])<err*.3?[0]:k}
// клиптер жинақы екілік пішімде: [u32 ұзындық][JSON тақырып][буын сайын: u8 кілт саны, u8 кадр нөмірлері, i16x4 бұрылыс | i16x3 жамбас орны]
// тақырыптағы әр клип: [аты, ұзақтығы, кадр саны, соққы сәті, қадам жылдамдығы x, z] — core.js readAnims оқиды
export async function writeAnims(clips){
  const bones=OUT.map(([b])=>b).filter(b=>SRC[b]), body=[]; let keys=0;
  const i16=(a,k)=>{const b=Buffer.alloc(a.length*2);a.forEach((x,i)=>b.writeInt16LE(Math.max(-32767,Math.min(32767,Math.round(x*k))),i*2));return b};
  const put=(ks,b)=>{keys+=ks.length;body.push(Buffer.from([ks.length,...ks]),b)};
  for(const c of clips){const n=c.frames.length; if(n>255)throw Error('тым ұзын '+c.name);
    for(const b of bones){const v=c.frames.map(f=>f[b].clone().normalize());for(let i=1;i<n;i++)if(v[i].dot(v[i-1])<0)v[i].set(-v[i].x,-v[i].y,-v[i].z,-v[i].w);
      const ks=reduce(v,.009,(a,b)=>a.angleTo(b),(a,b,t)=>a.clone().slerp(b,t));put(ks,i16(ks.flatMap(k=>v[k].toArray()),32767))}
    const v=c.frames.map(f=>f.pos), ks=reduce(v,.003,(a,b)=>a.distanceTo(b),(a,b,t)=>a.clone().lerp(b,t));put(ks,i16(ks.flatMap(k=>v[k].toArray()),8000))}
  const f=x=>+(x||0).toFixed(3), head=Buffer.from(JSON.stringify({bones,clips:clips.map(c=>[c.name,f(c.D),c.frames.length,f(c.at),f(c.step?.[0]),f(c.step?.[1])])}));
  const len=Buffer.alloc(4);len.writeUInt32LE(head.length);const b=Buffer.concat([len,head,...body]);console.log('anims',clips.length,'keys',keys,(b.length/1024|0)+'KB');return b;
}

/* ---------- кейіпкер торы ---------- */
const MAP={Root:'hips',Hips:'hips',Abdomen:'spine1',Torso:'spine2',Chest:'spine3',Neck:'neck',Head:'head'};
for(const [S,s] of [['L','l'],['R','r']]){Object.assign(MAP,{['Shoulder.'+S]:'sh'+s,['UpperArm.'+S]:'armup'+s,['LowerArm.'+S]:'armlo'+s,['Hand.'+S]:'hand'+s,['UpperLeg.'+S]:'legup'+s,['LowerLeg.'+S]:'leglo'+s,['Foot.'+S]:'foot'+s})}
export const lin=c=>new T.Color(c);   // sRGB -> сызықтық
const cache={};
async function readChar(file,women){
  if(cache[file])return cache[file];
  const root=(await io.read(Q+file+'.glb')).getRoot(), out={parts:{},piv:{}};
  for(const node of root.listNodes()){const mesh=node.getMesh(),skin=node.getSkin();if(!mesh||!skin)continue;
    const js=skin.listJoints(), ibm=skin.getInverseBindMatrices(), M=js.map((j,i)=>new T.Matrix4().fromArray(j.getWorldMatrix()).multiply(new T.Matrix4().fromArray(ibm.getElement(i,[]))));
    const canon=js.map(j=>{const n=j.getName();if(MAP[n])return MAP[n];const [,f,k,S]=n.match(/^(Index|Middle|Ring|Pinky|Thumb)(\d)\.([LR])$/),s=S.toLowerCase(),first=+k===(women?1:2);return f==='Thumb'?'th'+s:(f==='Index'?'i':'m')+(first?'a':'b')+s});
    js.forEach((j,i)=>{const n=j.getName(),c=canon[i];if(MAP[n]||/^(Index|Middle)[1-3]|Thumb/.test(n))out.piv[c]??=V().setFromMatrixPosition(new T.Matrix4().fromArray(j.getWorldMatrix()))});
    out.parts[node.getName()]=mesh.listPrimitives().map(p=>{const P=p.getAttribute('POSITION'),J=p.getAttribute('JOINTS_0'),W=p.getAttribute('WEIGHTS_0'),I=p.getIndices();
      const vs=[];for(let i=0;i<P.getCount();i++){const v=V().fromArray(P.getElement(i,[])),j=J.getElement(i,[]),w=W.getElement(i,[]),r=V(),m={};let sum=0;
        j.forEach((q,k)=>{if(w[k]>0){r.addScaledVector(v.clone().applyMatrix4(M[q]),w[k]);m[canon[q]]=(m[canon[q]]||0)+w[k];sum+=w[k]}});r.divideScalar(sum);for(const k in m)m[k]/=sum;vs.push({p:r,w:m})}
      const idx=I?Array.from(I.getArray()):vs.map((_,i)=>i), f=p.getMaterial().getBaseColorFactor();
      return {mat:p.getMaterial().getName(),color:new T.Color(f[0],f[1],f[2]),tris:Array.from({length:idx.length/3},(_,i)=>[vs[idx[i*3]],vs[idx[i*3+1]],vs[idx[i*3+2]]])}});
  }
  return cache[file]=out;
}
const GRIP={fist:['Sword_Idle',0,'r'],open:['Zombie_Idle_Loop',0,'r'],relax:['Idle_Loop',0,'l'],claw:['Zombie_Idle_Loop',0,'r',1.5]};
export class Char{
  constructor(){this.tris=[];this.piv={}}               // tris: {v:[{p,w}*3], c:[Color*3], m:'c'|'m'|'g', s:жұмсақ бұрыш}
  // parts: {'modular_men/King':{King_Body:{Blue:[түс,'m']|null}}}
  async base(parts){
    for(const [file,meshes] of Object.entries(parts)){const src=await readChar(file,/women/.test(file));
      if(!this.piv.hips){for(const k in src.piv)this.piv[k]=src.piv[k].clone()} // алғашқы файл қаңқаны береді
      const sc={},dz={};
      for(const [mesh,mats] of Object.entries(meshes)){if(!src.parts[mesh])throw Error(file+' '+mesh+' жоқ: '+Object.keys(src.parts));
        for(const pr of src.parts[mesh]){let o=mats[pr.mat]; if(o===undefined)o=mats['*']; if(o===null)continue; let [col,m='c',fn]=Array.isArray(o)?o:[o]; const c=col!=null?lin(col):pr.color;
          for(const t of pr.tris){
            // басқа қаңқадан алынған бөлік: буын айырмасын салмақпен жылжыту
            const v=t.map(x=>{const p=x.p.clone();if(src.piv!==this.srcPiv){const d=V();for(const b in x.w)if(src.piv[b]&&this.piv[b])d.addScaledVector(this.piv[b].clone().sub(src.piv[b]),x.w[b]);p.add(d)}return {p,w:{...x.w}}});
            const mid=V().add(v[0].p).add(v[1].p).add(v[2].p).divideScalar(3); if(mats.cut&&mats.cut(mid,pr.mat))continue;
            this.tris.push({v,c:v.map(x=>fn?fn(c.clone(),x.p):c),m,s:55})}}}}
    return this}
  // дене мөлшері: S={буын:[x,y,z]} — T-қалыптағы ось бойымен созу; балаларға ось жылжуы беріледі
  morph(S){
    const N={},sc=b=>V(...(S[b]||[1,1,1]));
    for(const [b,p] of BONES){if(!this.piv[b]){continue}let q=p;while(q&&!this.piv[q])q=PARENT[q];N[b]=q?N[q].clone().add(this.piv[b].clone().sub(this.piv[q]).multiply(sc(q))):this.piv[b].clone()}
    for(const t of this.tris)for(const v of t.v){const r=V();for(const b in v.w){r.addScaledVector(v.p.clone().sub(this.piv[b]).multiply(sc(b)).add(N[b]),v.w[b])}v.p=r}
    this.piv=N; return this}
  // бәрін UAL қаңқасының бойына келтіру (сан сүйек басы 0.932)
  fit(){
    let y0=9;for(const t of this.tris)for(const v of t.v)if(v.w.footl||v.w.footr)y0=Math.min(y0,v.p.y);
    const k=.932/(this.piv.legupl.y-y0), z=this.piv.legupl.z;
    const f=p=>{p.z-=z;p.y-=y0;p.multiplyScalar(k);return p}; for(const b in this.piv)f(this.piv[b]); const seen=new Set();for(const t of this.tris)for(const v of t.v)if(!seen.has(v)){seen.add(v);f(v.p)}
    let lo=9;for(const t of this.tris)for(const v of t.v)lo=Math.min(lo,v.p.y); this.lo=lo;
    const P=this.piv; P.hips.set(0,.917,-.05);for(const s of 'lr'){P['foot'+s].y=.1;P['foot'+s].z=-.02}
    P.xspine=P.spine2.clone();P.xneck=P.neck.clone();
    P.cape1=V(0,P.spine3.y+.1,P.spine3.z-.12);P.cape2=P.cape1.clone().add(V(0,-.4,0));P.cape3=P.cape1.clone().add(V(0,-.8,0));
    return this}
  // киім астында қалған сан бөлігін алып тастау (тесіп шықпасын)
  hide(y0,y1){this.tris=this.tris.filter(t=>{const y=(t.v[0].p.y+t.v[1].p.y+t.v[2].p.y)/3;return y<y0||y>y1||t.v.some(v=>/^(arm|hand|sh)/.test(Object.entries(v.w).sort((a,b)=>b[1]-a[1])[0][0]))});return this}
  fingers(P){for(const [s,name] of Object.entries(P)){const [clip,t,src,k=1]=GRIP[name];let p=poser(clip).pose(t);if(src!==s)p=mirror(p);const L=b=>p[PARENT[b]+''].clone().invert().multiply(p[b]);
      const W={['hand'+s]:new T.Matrix4()};for(const f of ['th','ia','ib','ma','mb']){const b=f+s,c=this.piv[b]||this.piv['hand'+s],q=new T.Quaternion().slerp(L(b),k);W[b]=W[PARENT[b]].clone().multiply(new T.Matrix4().makeTranslation(c.x,c.y,c.z)).multiply(new T.Matrix4().makeRotationFromQuaternion(q)).multiply(new T.Matrix4().makeTranslation(-c.x,-c.y,-c.z))}
      for(const t of this.tris)for(const v of t.v){const f=Object.keys(v.w).filter(b=>W[b]&&FINGER.test(b));if(!f.length)continue;const r=V();let n=0;for(const b in v.w){r.addScaledVector(W[b]?v.p.clone().applyMatrix4(W[b]):v.p,v.w[b]);if(f.includes(b)){n+=v.w[b];delete v.w[b]}}v.p=r;v.w['hand'+s]=(v.w['hand'+s]||0)+n}
      this['tip'+s]=['ib','mb'].map(f=>V(...(this.piv[f+s]||this.piv['hand'+s]).toArray()).applyMatrix4(W[PARENT[f+s]]))}
    return this}
  // қосымша пішін. at: буын; pos буынға қатысты; w: салмақ функциясы (болмаса толық буынға)
  add(g,at,{pos=[0,0,0],rot=[0,0,0],scale=1,color='#888',m='c',w=null,s=40,abs=false,fn=null}={}){
    g=g.index?g.toNonIndexed():g.clone(); const S=Array.isArray(scale)?V(...scale):V(scale,scale,scale);
    g.applyMatrix4(new T.Matrix4().compose(V(...pos).add(abs?V():this.piv[at]),new T.Quaternion().setFromEuler(new T.Euler(...rot,'YXZ')),S));
    const p=g.attributes.position,flip=S.x*S.y*S.z<0, c0=lin(color);
    for(let i=0;i<p.count;i+=3){let v=[0,1,2].map(k=>{const q=V().fromBufferAttribute(p,i+k);return {p:q,w:w?w(q):{[at]:1}}});if(flip)v.reverse();
      const a=v[1].p.clone().sub(v[0].p).cross(v[2].p.clone().sub(v[0].p)); if(a.lengthSq()<1e-14)continue;
      const mid=V().add(v[0].p).add(v[1].p).add(v[2].p).divideScalar(3);this.tris.push({v,c:v.map(x=>fn?fn(c0.clone(),x.p,mid,i/3):c0),m,s})}
    return this}
  // дайын зат (қару, дулыға): дүниелік координатасымен
  async prop(file,at,o={},colors={}){const root=(await io.read(Q+file+'.glb')).getRoot();
    for(const n of root.listNodes()){if(!n.getMesh())continue;const M=new T.Matrix4().fromArray(n.getWorldMatrix());
      for(const p of n.getMesh().listPrimitives()){const g=new T.BufferGeometry(),P=p.getAttribute('POSITION'),a=[];for(let i=0;i<P.getCount();i++)a.push(...P.getElement(i,[]));g.setAttribute('position',new T.Float32BufferAttribute(a,3));if(p.getIndices())g.setIndex(Array.from(p.getIndices().getArray()));
        const mn=p.getMaterial().getName(),f=p.getMaterial().getBaseColorFactor(),c=colors[mn]??colors['*'];g.applyMatrix4(M); if(o.pre)o.pre(g);
        const [col,m]=Array.isArray(c)?c:[c??('#'+new T.Color(f[0],f[1],f[2]).getHexString()),/metal|steel|gold|iron|blade/i.test(mn)?'m':'c']; this.add(g,at,{...o,color:col,m})}}
    return this}
  async write(name){
    const key=p=>(p.x*2e4|0)+','+(p.y*2e4|0)+','+(p.z*2e4|0), adj=new Map();
    for(const t of this.tris){t.n=t.v[1].p.clone().sub(t.v[0].p).cross(t.v[2].p.clone().sub(t.v[0].p));t.u=t.n.clone().normalize();for(const v of t.v){const k=key(v.p);(adj.get(k)||adj.set(k,[]).get(k)).push(t)}}
    const doc=new Document(),buf=doc.createBuffer(),scene=doc.createScene(),nodes=OUT.map(([b])=>doc.createNode(b));
    OUT.forEach(([b,p],i)=>{const P=this.piv[b];if(!P)throw Error(b);const o=p?P.clone().sub(this.piv[p]):P.clone();nodes[i].setTranslation(o.toArray());p?nodes[OIDX[p]].addChild(nodes[i]):scene.addChild(nodes[i])});
    const ib=new Float32Array(OUT.length*16);OUT.forEach(([b],i)=>new T.Matrix4().makeTranslation(this.piv[b].clone().negate()).toArray(ib,i*16));
    const acc=(t,a,n=false)=>doc.createAccessor().setBuffer(buf).setType(t).setArray(a).setNormalized(n);
    const skin=doc.createSkin('s').setInverseBindMatrices(acc('MAT4',ib)); nodes.forEach(n=>skin.addJoint(n));
    const mesh=doc.createMesh(name); let count=0;
    for(const m of ['c','m','g']){const ts=this.tris.filter(t=>t.m===m);if(!ts.length)continue;
      const pos=[],nor=[],col=[],jo=[],we=[],idx=[],seen=new Map();
      for(const t of ts)for(let i=0;i<3;i++){const v=t.v[i],n=V(),lim=Math.cos(t.s*Math.PI/180);for(const o of adj.get(key(v.p)))if(o.m===t.m&&o.u.dot(t.u)>lim)n.add(o.n);if(n.lengthSq()<1e-20)n.copy(t.u);n.normalize();
        const c=t.c[i],k=key(v.p)+'|'+n.toArray().map(x=>x*50|0)+'|'+c.getHex(); let id=seen.get(k);
        if(id===undefined){id=pos.length/3;seen.set(k,id);pos.push(...v.p.toArray());nor.push(...n.toArray());col.push(...[c.r,c.g,c.b].map(x=>Math.round(Math.min(1,Math.max(0,x))*255)),255);
          let w=Object.entries(v.w).filter(x=>x[1]>.02).sort((a,b)=>b[1]-a[1]).slice(0,4);const s=w.reduce((a,x)=>a+x[1],0);w=w.map(([b,x])=>[OIDX[b],Math.round(x/s*255)]);w[0][1]+=255-w.reduce((a,x)=>a+x[1],0);while(w.length<4)w.push([0,0]);jo.push(...w.map(x=>x[0]));we.push(...w.map(x=>x[1]))}
        idx.push(id)}
      count+=idx.length/3;
      const mat=doc.createMaterial(m).setBaseColorFactor([1,1,1,1]).setMetallicFactor(m==='m'?.18:0).setRoughnessFactor(m==='m'?.34:.8); if(m==='g')mat.setEmissiveFactor([1,1,1]);
      mesh.addPrimitive(doc.createPrimitive().setMaterial(mat).setIndices(acc('SCALAR',pos.length/3>65535?new Uint32Array(idx):new Uint16Array(idx))).setAttribute('POSITION',acc('VEC3',new Float32Array(pos))).setAttribute('NORMAL',acc('VEC3',new Float32Array(nor))).setAttribute('COLOR_0',acc('VEC4',new Uint8Array(col),true)).setAttribute('JOINTS_0',acc('VEC4',new Uint8Array(jo))).setAttribute('WEIGHTS_0',acc('VEC4',new Uint8Array(we),true)))}
    scene.addChild(doc.createNode('body').setMesh(mesh).setSkin(skin));
    doc.setLogger({debug(){},info(){},warn:console.warn,error:console.error}); await doc.transform(quantize({quantizeWeight:8,quantizeColor:8,quantizeNormal:8,quantizePosition:14}));
    const b=await io.writeBinary(doc); let hi=0;for(const t of this.tris)for(const v of t.v)hi=Math.max(hi,v.p.y); console.log(name,count,'tris',(b.length/1024|0)+'KB','h',hi.toFixed(2),'lo',this.lo?.toFixed(3)); return b}
}
