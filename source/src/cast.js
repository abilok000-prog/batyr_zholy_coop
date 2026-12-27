// cast.js: кейіпкерлердің сыртқы көрінісі (батыр, жаулар, бес жалмауыз)
import {THREE,clamp,lerp,scene,Actor,bossSkin} from './core.js';
import {theme} from './themes.js';
import {dress} from './skins.js';
import {FINALS as FA} from './finals-a.js';
import {FINALS as FB} from './finals-b.js';
const mat=(c,o={})=>new THREE.MeshLambertMaterial({color:c,...o});
/* ---------- адам тәріздес кейіпкерлер: модель + өз клиптер кестесі + тұлға ерекшелігі ---------- */
// ақырғы босстарға ортақ құралдар: finals-*.js осыларды қолданады
export {mat,Mesher,tube,thorn,xform,tubeInto,tubeIdx};
const atk=(n,m={})=>({'1H_Melee_Attack_Slice_Horizontal':n,'1H_Melee_Attack_Slice_Diagonal':n,'1H_Melee_Attack_Chop':n,'1H_Melee_Attack_Stab':n,'2H_Melee_Attack_Chop':n,'2H_Melee_Attack_Spin':n,Unarmed_Melee_Attack_Punch_A:n,...m});
const STAFF=atk('scast',{Idle:'sidle',Idle_Combat:'sidle',Running_A:'swalk',Walking_A:'swalk',Walking_D_Skeletons:'swalk',Spellcast_Shoot:'scast',Spellcast_Raise:'sraise',Spellcast_Summon:'sraise',Spellcast_Long:'sraise',Hit_B:'hitC',Taunt:'sraise'});
const ZOMBIE=atk('scratch',{Idle:'zidle',Idle_Combat:'zidle',Running_A:'zrun',Walking_A:'zwalk',Walking_D_Skeletons:'zrun',Hit_A:'hitC',Hit_B:'hitC',Death_C_Skeletons:'deathA'});
export const heroActor=()=>new Actor('hero',{scale:1.02,rate:1.4,lean:.1,cape:.1,neck:-.1,clips:atk('h1',{'1H_Melee_Attack_Slice_Diagonal':'h2','1H_Melee_Attack_Chop':'h3','2H_Melee_Attack_Chop':'h3','2H_Melee_Attack_Spin':'h3',Spellcast_Raise:'hraise',Spellcast_Long:'hraise',Spellcast_Summon:'hraise'})});
const ENEMY={
  minion:['minion',.98,{clips:ZOMBIE,neck:-.15,rate:1.25}],
  rogue:['rogue',1.06,{clips:atk('spinslash',{Idle:'guard',Walking_D_Skeletons:'run'}),lean:.15,cape:.12}],
  brute:['brute',1.05,{rate:.82,clips:atk('leap',{Idle:'guard',Walking_D_Skeletons:'jog',Hit_B:'hitC',Death_C_Skeletons:'deathB'})}],
  shaman:['shaman',1,{rate:.72,clips:{...STAFF,Walking_D_Skeletons:'sjog'}}]};
export const enemyActor=(kind,k)=>{const [n,s,o]=ENEMY[kind];const a=new Actor(n,{...o,scale:s*k.scale});dress(a,kind);return a};
const BOSS=[
  ['zhez',2.95,{cape:.1,rate:1.13,lean:.12,bank:.07,aura:0xff5a10,clips:{Death_B:'deathA'}}],
  ['mystan',3.25,{hunch:.3,cape:.05,lean:.18,bank:.1,hover:.55,mass:1.1,aura:0x50ff20,clips:{...STAFF,Death_B:'deathA'}}],
  ['shoyin',3.6,{hunch:.05,bank:.04,mass:1.9,aura:0xff4a08,clips:{Death_B:'deathA'}}],
  ['dau',4.55,{hunch:-.05,bank:.05,mass:2.8,aura:0xff3808,clips:{Death_B:'deathB'}}]];

/* ---------- жеті басты айдаһар: толық кодпен, тегіс пішіндер, әр мойны бөлек қозғалады ---------- */
const V3=(x,y,z)=>new THREE.Vector3(x,y,z), C=c=>new THREE.Color(c), X=V3(1,0,0);
const G1=C(0x2f7d5b),G2=C(0x1f5a48),G3=C(0x57a878),BL=C(0xe0bd72),BD=C(0xc79a50),HN=C(0xf0e2c0),RD=C(0x9c3346);
// бірнеше пішінді бір торға жинау (бір салу шақыруы)
class Mesher{
  constructor(){this.p=[];this.n=[];this.c=[];this.i=[]}
  add(g,col,m){g=g.clone();if(m)g.applyMatrix4(m);const o=this.p.length/3,p=g.attributes.position,n=g.attributes.normal,c=g.attributes.color,q=new THREE.Color();
    for(let i=0;i<p.count;i++){this.p.push(p.getX(i),p.getY(i),p.getZ(i));this.n.push(n.getX(i),n.getY(i),n.getZ(i));if(c)q.fromBufferAttribute(c,i);else q.copy(col);this.c.push(q.r,q.g,q.b)}
    const id=g.index;for(let i=0;i<(id?id.count:p.count);i++)this.i.push(o+(id?id.getX(i):i));return this}
  geo(){const g=new THREE.BufferGeometry(),f=a=>new THREE.Float32BufferAttribute(a,3);g.setAttribute('position',f(this.p));g.setAttribute('normal',f(this.n));g.setAttribute('color',f(this.c));g.setIndex(this.i);return g}
}
// қабыршақ түсі: үсті жасыл шахмат өрнек, асты сарғыш
const scaleColor=(q,i,j,under)=>under>.62?q.copy(i%2?BL:BD):q.copy((i+j)%2?G1:G2).lerp(G3,Math.max(0,.35-under)*.8);
const xform=(x,y,z,rx=0,ry=0,rz=0,s=1)=>new THREE.Matrix4().compose(V3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),Array.isArray(s)?V3(...s):V3(s,s,s));
// қисық бойымен түтік: at(u)->нүкте, rad(u)->[ені, биіктігі]; төменгі жағы — бауыр
function tubeInto(P,N,o,rings,segs,at,rad,spike=0,flip=1){
  const p=V3(),q=V3(),t=V3(),s=V3(),u=V3();
  for(let i=0;i<=rings;i++){const k=i/rings;at(k,p);at(Math.min(1,k+.02),q);t.copy(q);at(Math.max(0,k-.02),q);t.sub(q).normalize();
    s.copy(X).addScaledVector(t,-t.x).normalize().multiplyScalar(flip);u.crossVectors(t,s);const [a,b]=rad(k);
    for(let j=0;j<=segs;j++){const w=j/segs*Math.PI*2,sn=Math.sin(w),cs=Math.cos(w),h=(i*(segs+1)+j+o)*3,sp=spike&&i%2&&(j===0||j===segs)?spike*(1-k*.5):0;
      for(const [m,v] of [[0,'x'],[1,'y'],[2,'z']]){P[h+m]=p[v]+s[v]*sn*a+u[v]*cs*(b+sp);N[h+m]=s[v]*sn+u[v]*cs}}}
}
const tubeIdx=(I,o,rings,segs)=>{const w=segs+1;for(let i=0;i<rings;i++)for(let j=0;j<segs;j++){const a=o+i*w+j;I.push(a,a+w,a+1,a+1,a+w,a+w+1)}};
function tube(pts,rads,{rings=16,segs=12,color=null,spike=0}={}){
  const cv=new THREE.CatmullRomCurve3(pts.map(p=>V3(...p))), n=(rings+1)*(segs+1), P=new Float32Array(n*3),N=new Float32Array(n*3),K=new Float32Array(n*3),I=[],q=new THREE.Color();
  const rad=k=>{const f=k*(rads.length-1),i=Math.min(rads.length-2,f|0),t=f-i,e=t*t*(3-2*t),a=rads[i],b=rads[i+1];return [lerp(a[0],b[0],e),lerp(a[1]??a[0],b[1]??b[0],e)]};
  tubeInto(P,N,0,rings,segs,(k,o)=>cv.getPoint(k,o),rad,spike);tubeIdx(I,0,rings,segs);
  for(let i=0;i<=rings;i++)for(let j=0;j<=segs;j++){color?q.copy(color):scaleColor(q,i,j%segs,(1-Math.cos(j/segs*Math.PI*2))/2);q.toArray(K,(i*(segs+1)+j)*3)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));g.setAttribute('color',new THREE.BufferAttribute(K,3));g.setIndex(I);return g}
const thorn=(r,h,n=7)=>new THREE.ConeGeometry(r,h,n);

function dragonHead(crown){
  const up=new Mesher(),jaw=new Mesher();
  up.add(tube([[0,.02,-.75],[0,.12,-.35],[0,.2,.05],[0,.12,.5],[0,.06,.95],[0,.03,1.35],[0,.0,1.5]],[[.3,.3],[.43,.38],[.47,.4],[.33,.27],[.27,.2],[.24,.17],[.03,.03]],{rings:22,segs:14}));
  for(const s of [-1,1]){
    up.add(tube([[s*.2,.42,-.2],[s*.42,.72,-.55],[s*.5,.95,-1.05],[s*.42,1.25,-1.5]],[[.12],[.09],[.055],[.005]],{rings:10,segs:8,color:HN}));          // мүйіз
    up.add(tube([[s*.32,.1,-.3],[s*.6,.2,-.6],[s*.8,.32,-1.0]],[[.09],[.06],[.005]],{rings:6,segs:7,color:HN}));
    up.add(tube([[s*.16,.42,.42],[s*.33,.46,.16],[s*.42,.4,-.12]],[[.03],[.085],[.04]],{rings:8,segs:7,color:G2}));                                   // қас
    up.add(new THREE.SphereGeometry(.105,12,9),new THREE.Color(3.2,2.1,.25),xform(s*.335,.29,.2,0,0,0,[.7,1,1.2]));up.add(new THREE.SphereGeometry(.05,8,6),C(0x100804),xform(s*.402,.3,.24,0,0,0,[.4,1.7,.8]));
    up.add(new THREE.SphereGeometry(.05,8,6),G2,xform(s*.13,.16,1.32));
    for(let t=0;t<6;t++){const z=.45+t*.17,h=t===4?.3:.15;up.add(thorn(.034,h,5),HN,xform(s*(.27-t*.018),-.09-h*.3,z,Math.PI,0,0));if(t<5)jaw.add(thorn(.028,.13,5),HN,xform(s*(.2-t*.016),.1,z-.02))}
    up.add(tube([[s*.2,.02,1.3],[s*.55,-.1,1.35],[s*.75,-.35,1.0],[s*.9,-.42,.55]],[[.03],[.024],[.016],[.003]],{rings:9,segs:5,color:BL}));           // мұрт
  }
  if(crown)for(const [x,h] of [[-.22,.4],[0,.62],[.22,.4]])up.add(thorn(.075,h),C(0xffc84a),xform(x,.56+h*.3,-.05,-.18,0,-x*.8));
  jaw.add(tube([[0,-.02,-.3],[0,-.08,.1],[0,-.06,.6],[0,.0,1.1],[0,.04,1.28]],[[.3,.16],[.3,.16],[.23,.11],[.17,.085],[.02,.02]],{rings:12,segs:12,color:BD}));
  jaw.add(tube([[0,.09,-.1],[0,.11,.5],[0,.17,.95]],[[.13,.03],[.11,.03],[.01,.01]],{rings:7,segs:8,color:RD}));
  for(let i=0;i<3;i++)jaw.add(thorn(.05,.3-i*.05,6),HN,xform(0,-.26,.35-i*.28,Math.PI-.5,0,0));
  return [up.geo(),jaw.geo()];
}
function dragonWing(s){
  // жарғанат қанаты: иық, білезік және төрт саусақ арасындағы жарғақ
  const m=new Mesher(),w=V3(2.9,2.5,.1),tips=[V3(7.9,3.3,-.5),V3(7.5,.6,-1.4),V3(5.8,-1.3,-2),V3(3.3,-2.1,-2.3)],root=V3(0,0,0),back=V3(.2,-1.5,-1.7);
  const patch=(f,nu,nv)=>{const P=[],K=[],I=[],q=new THREE.Color();for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const p=f(i/nu,j/nv);P.push(p.x,p.y,p.z);q.copy(RD).lerp(C(0x4d1730),1-j/nv*.75).toArray(K,K.length)}
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i,b=a+nu+1;I.push(a,b,a+1,a+1,b,b+1)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(K,3));g.setIndex(I);g.computeVertexNormals();m.add(g)};
  for(let k=0;k<3;k++)patch((a,b)=>{const e=tips[k].clone().lerp(tips[k+1],a).sub(w);return w.clone().addScaledVector(e,b*(1-.24*Math.sin(Math.PI*a)*b)).add(V3(0,0,-.35*Math.sin(Math.PI*a)*b))},8,8);
  patch((a,b)=>{const t=root.clone().lerp(w,a),e=back.clone().lerp(tips[3],a);e.y+=.9*Math.sin(Math.PI*a);return t.lerp(e,b).add(V3(0,0,-.3*Math.sin(Math.PI*a)*b))},8,8);
  const bone=(a,b,r,bow)=>m.add(tube([a.toArray(),a.clone().lerp(b,.5).add(V3(0,bow,.03)).toArray(),b.toArray()],[[r],[r*.7],[r*.18]],{rings:9,segs:7,color:G2}));
  bone(root,w,.3,.3);tips.forEach((t,i)=>bone(w,t,.15,.18));m.add(thorn(.12,.6),HN,xform(w.x,w.y+.3,w.z));
  const g=m.geo();if(s<0){g.scale(-1,1,1);const I=g.index.array;for(let i=0;i<I.length;i+=3){const t=I[i];I[i]=I[i+1];I[i+1]=t}}
  g.userData.base=g.attributes.position.array.slice();g.attributes.position.setUsage(THREE.DynamicDrawUsage);return g;
}
function makeDragon(){
  const root=new THREE.Group(), inner=new THREE.Group(), skin=mat(0xffffff,{vertexColors:true}), web=mat(0xffffff,{vertexColors:true,side:THREE.DoubleSide}), mats=[skin,web];root.add(inner);skin.userData.k=.42;web.userData.k=.42;const u=bossSkin(mats,0xff4a08);let wt=0;
  const mesh=(g,m=skin,to=inner)=>{const o=new THREE.Mesh(g,m);o.castShadow=true;o.frustumCulled=false;to.add(o);return o};
  // кеуде: иілген ұршық, арқасында қабырға тікендер
  const B=new Mesher();
  B.add(tube([[0,2.35,-3.7],[0,2.7,-2.4],[0,3.0,-.9],[0,3.35,.6],[0,3.95,1.7],[0,4.2,2.35],[0,4.25,2.5]],[[.75,.7],[1.55,1.45],[2.0,1.85],[2.05,1.95],[1.75,1.4],[.8,.7],[.02,.02]],{rings:38,segs:26}));
  for(let i=0;i<9;i++){const z=1.6-i*.62,h=1.05-Math.abs(i-3)*.09;B.add(thorn(.26,h,6),HN,xform(0,[5.35,5.3,5.12,4.95,4.8,4.62,4.35,4.0,3.6][i]+h*.25,z,-.55,0,0,[.55,1,1]))}
  const body=mesh(B.geo());
  // аяқтар: санынан тізесіне, табанына дейін біртұтас
  const legs=[];for(const s of [-1,1])for(const f of [0,1]){const L=new Mesher();
    L.add(f?tube([[-s*.3,.8,0],[0,.25,0],[s*.35,-.7,.1],[s*.42,-1.5,-.35],[s*.42,-2.35,-.1],[s*.42,-2.62,.55]],[[.2,.2],[.75,.85],[.66,.72],[.42,.42],[.36,.36],[.44,.2]],{rings:16,segs:12}):tube([[-s*.3,.9,-.2],[0,.3,0],[s*.4,-.45,.6],[s*.5,-1.25,.1],[s*.5,-1.95,-.35],[s*.5,-2.22,.45]],[[.2,.2],[.95,1.1],[.88,.95],[.48,.48],[.36,.36],[.46,.2]],{rings:16,segs:12}));
    for(let c=-1;c<=1;c++)L.add(thorn(.12,.55,6),HN,xform(s*(f?.42:.5)+c*.27,f?-2.66:-2.26,f?1.0:.9,Math.PI/2+.25,0,0));
    const o=mesh(L.geo());o.position.set(s*(f?1.55:1.6),f?2.86:2.46,f?1.25:-1.9);legs.push({o,p:(s>0)===(f>0)?0:Math.PI,y:o.position.y})}
  const wings=[-1,1].map(s=>{const g=new THREE.Group();g.position.set(s*1.25,4.75,.1);inner.add(g);return {g,s,m:mesh(dragonWing(s),web,g)}});
  // мойындар мен құйрық: бір динамикалық тор
  const NR=20,NS=10,TR=26,per=(NR+1)*(NS+1),n=per*7+(TR+1)*(NS+1),P=new Float32Array(n*3),N=new Float32Array(n*3),K=new Float32Array(n*3),I=[],q=new THREE.Color();
  for(let k=0;k<8;k++){const o=k*per,r=k<7?NR:TR;tubeIdx(I,o,r,NS);for(let i=0;i<=r;i++)for(let j=0;j<=NS;j++){scaleColor(q,i,j%NS,(1-Math.cos(j/NS*Math.PI*2))/2);if((j===0||j===NS)&&i%2)q.copy(HN);q.toArray(K,(o+i*(NS+1)+j)*3)}}
  const dyn=new THREE.BufferGeometry();dyn.setAttribute('position',new THREE.BufferAttribute(P,3).setUsage(THREE.DynamicDrawUsage));dyn.setAttribute('normal',new THREE.BufferAttribute(N,3).setUsage(THREE.DynamicDrawUsage));dyn.setAttribute('color',new THREE.BufferAttribute(K,3));dyn.setIndex(I);mesh(dyn);
  const heads=[dragonHead(false),dragonHead(true)], necks=[];
  for(let i=0;i<7;i++){const k=i-3,[u,j]=heads[k?0:1],head=new THREE.Group();mesh(u,skin,head);const jaw=mesh(j,skin,head);jaw.position.set(0,-.13,0);head.scale.setScalar(k===0?1.25:.95);inner.add(head);
    necks.push({k,head,jaw,lunge:0,T:.62,aim:null,look:0,fire:0,breath:0,rec:0,p:i*1.7,pos:V3(0,6,3)})}
  scene.add(root);
  const a0=V3(),b1=V3(),b2=V3(),idle=V3(),tgt=V3(),L3=V3();let lastX=0,lastZ=0,lastY=0,step=0,vf=0,vs=0,turn=0;
  const W={rear:0,tail:0,fly:0,stun:0,sleep:0,inhale:0,wild:0}, w={...W};
  const a={root,mats,u,flash:0,lit:false,want:W,rate:5,rk:{p:0,r:0,vp:0,vr:0},
    play(name){this.name=name;return 1},dur(){return 1},bone(n){return n==='head'?necks[3].head:legs[0].o},update(){},
    // соққы: денесі шайқалады, жақын бастары серпіледі
    jolt(dx,dz,p){const y=root.rotation.y,s=Math.sin(y),c=Math.cos(y);this.rk.vp+=(dx*s+dz*c)*p*1.1;this.rk.vr-=(dx*c-dz*s)*p*1.1;for(const n of necks)if(Math.random()<.45)n.rec=Math.min(1,n.rec+p*.6)},
    remove(){scene.remove(root);root.traverse(o=>o.geometry?.dispose());mats.forEach(m=>m.dispose())},
    anim(dt,t,hero,dead){
      const down=dead?Math.min(1,dead/1.9):0, d2=down*down*(3-2*down), yaw=root.rotation.y, live=1-d2, rk=this.rk;
      for(const k in W)w[k]+=(W[k]-w[k])*(1-Math.exp(-this.rate*dt));
      u.uTime.value=t;
      // нақты жылдамдығы: аяқтары соған сай басады
      const S=root.scale.x,dx0=root.position.x-lastX,dz0=root.position.z-lastZ,sn=Math.sin(yaw),cs=Math.cos(yaw);lastX=root.position.x;lastZ=root.position.z;
      if(dt>0){const k=1-Math.exp(-7*dt),far=Math.hypot(dx0,dz0)>3?0:1;vf+=((dx0*sn+dz0*cs)/dt*far-vf)*k;vs+=((dx0*cs-dz0*sn)/dt*far-vs)*k;const d=Math.atan2(Math.sin(yaw-lastY),Math.cos(yaw-lastY))/dt;turn+=(clamp(d,-5,5)-turn)*k;
        for(const [p,v] of [['p','vp'],['r','vr']]){rk[v]+=(-70*rk[p]-7*rk[v])*dt;rk[p]=clamp(rk[p]+rk[v]*dt,-.35,.35)}}
      lastY=yaw;const go=Math.hypot(vf,vs)+Math.abs(turn)*2,air=w.fly,walk=clamp(go/1.6,0,1)*live*(1-air),dir=vf<-.3?-1:1;step+=dt*dir*Math.min(11,2.2+go*1.55)*(walk>.05?1:0);
      const breath=Math.sin(t*1.9)*.018*live,bob=Math.sin(step*2)*.09*walk,crouch=w.sleep*1.35;
      // кеуде: артқы аяққа тұрады (rear), ұшқанда көкірегін көтереді
      const pitch=-w.rear*.5-air*.22+rk.p+w.inhale*-.06;
      inner.position.set(0,bob-crouch-d2*1.15,0);inner.rotation.set(pitch,0,rk.r-turn*.05*live-vs*.02);
      const hz=-1.9,hy=2.4;inner.position.y+=hy-(hy*Math.cos(pitch)-hz*Math.sin(pitch));inner.position.z+=hz-(hy*Math.sin(pitch)+hz*Math.cos(pitch));   // айналу нүктесі — жамбасы
      body.scale.set(1+breath+w.inhale*.07,1+breath*.8+w.inhale*.05,1);
      legs.forEach((l,i)=>{const s=Math.sin(step+l.p),up=Math.max(0,Math.cos(step+l.p)),back=!(i%2),sw=clamp(vf*.13+(vf<0?-.12:.12)*dir,-.42,.42)*dir;
        l.o.rotation.x=s*sw*walk+(back?-pitch:w.rear*1.1)-(i%2?.5:-.35)*d2+air*(back?.9:-.7)+w.sleep*(back?-.5:-1.05);
        l.o.rotation.z=(i<2?-1:1)*(d2*.55+w.sleep*.3)+s*clamp(vs*.09+(turn*(back?-.12:.12)),-.3,.3)*walk;
        l.o.position.y=l.y+up*.42*walk+w.sleep*(back?.35:.75)+(i%2?-bob:0)});
      // қанат: тұрғанда баяу, ұшқанда қатты қағады
      const wr=2.1+air*7+w.wild*.9;wt+=dt*wr;const amp=.26+air*.62+w.rear*.25+w.wild*.08,f=Math.sin(wt);
      wings.forEach(o=>{o.g.position.y=4.75;o.g.rotation.set(-w.rear*.2,o.s*(.35+Math.cos(wt)*.1+d2*.3+w.sleep*.75),o.s*(f*amp-.02+w.rear*.35)*live-o.s*(d2*.62+w.sleep*.75));
        const at=o.m.geometry.attributes.position,b=o.m.geometry.userData.base,A=at.array;for(let i=0;i<A.length;i+=3){const x=Math.abs(b[i]);A[i+1]=b[i+1]+Math.sin(wt-x*.38)*x*x*(.018+air*.012)*live;A[i+2]=b[i+2]-x*x*.008*(d2+w.sleep*2)}at.needsUpdate=true});
      // батырдың орны айдаһардың өз координатасында
      const local=(x,z,o)=>{const dx=(x-root.position.x)/S,dz=(z-root.position.z)/S;o.x=dx*cs-dz*sn;o.z=dx*sn+dz*cs;return o};
      local(hero.x,hero.z,L3);const lx=L3.x,lz=L3.z,floor=-inner.position.y-root.position.y/S;
      necks.forEach((n,i)=>{
        n.lunge=Math.max(0,n.lunge-dt*.75/n.T);n.fire=Math.max(0,n.fire-dt);n.look=Math.max(0,n.look-dt);n.rec=Math.max(0,n.rec-dt*2.6);const ak=Math.abs(n.k),A=n.aim&&(n.lunge>0||n.look>0)?local(n.aim.x,n.aim.z,tgt):null,ax=A?A.x:lx,az=A?A.z:lz;
        a0.set(n.k*.42,4.05-ak*.16,1.45-ak*.12);
        const wob=1+w.wild*.7;
        idle.set(n.k*1.85+Math.sin(t*1.1*wob+n.p)*.45-vs*.12,8.2-ak*.72+(i%2)*.5+Math.sin(t*1.7*wob+n.p)*.35,3.5-ak*.42+(i%2)*.5+Math.sin(t*1.4*wob+n.p*2)*.4+vf*.1);
        // бастар батырға қарай ұмтылып, ілгері-кейін теңселеді
        idle.x+=clamp(lx,-6,6)*.16;idle.z+=Math.max(0,Math.sin(t*.9*wob+n.p*3))*.9;
        const l=Math.min(1,n.lunge),wind=l>.25?Math.sin(Math.min(1,(1-l)/.6)*Math.PI)*.9:0,bite=l<=.25+.22&&l>0?Math.sin(clamp((.47-l)/.47,0,1)*Math.PI):0;   // алдымен басын кейін тартып, сосын шағады; дәл тиюі l=.25
        idle.z-=wind*1.9+w.inhale*1.5+n.rec*1.1;idle.y+=wind*.8+w.inhale*.7+n.rec*.5;idle.x+=n.rec*Math.sin(n.p*5)*1.2;
        if(bite>0)idle.lerp(tgt.set(clamp(ax,-9,9),1.1+floor,clamp(az,3.2,11.5)),bite);
        if(n.fire>0){idle.z+=1.1;idle.y-=.5}
        const st=Math.max(w.stun,w.sleep);if(st>.01)idle.lerp(tgt.set(n.k*1.8+Math.sin(t*2.4+n.p)*.5*w.stun*(1-w.sleep),(.5+w.stun*(1-w.sleep)*(1.3+(i%2)*.7))+floor,5.2-ak*.7+(i%2)*.8),st*(1-n.rec*.2));
        idle.lerp(tgt.set(n.k*1.9,.42+floor,5.4-ak*.75+(i%2)*.7),clamp(down*1.7-ak*.16-(i%2)*.12,0,1)**2);
        n.pos.copy(idle);
        const reach=idle.z-a0.z; b1.set(a0.x+n.k*.35,a0.y+(idle.y-a0.y)*.75+1.1*live*(1-st),a0.z+.55+st*.8); b2.set(lerp(a0.x,idle.x,.85),idle.y+.35+(idle.y-floor<3?1.2*live*(1-st*.6):0),idle.z-Math.max(1.7,reach*.55));
        const at=(u,o)=>{const m=1-u,c0=m*m*m,c1=3*m*m*u,c2=3*m*u*u,c3=u*u*u;return o.set(a0.x*c0+b1.x*c1+b2.x*c2+idle.x*c3,a0.y*c0+b1.y*c1+b2.y*c2+idle.y*c3,a0.z*c0+b1.z*c1+b2.z*c2+idle.z*c3)};
        const z=n.k===0?1.2:.95;tubeInto(P,N,i*per,NR,NS,at,u=>{const r=(.62-.3*Math.min(1,u*1.35)+.04*u)*z*(1+Math.max(0,w.inhale)*.12*Math.sin(u*9-t*14));return [r,r*1.06]},.26);
        n.head.position.copy(idle); const look=Math.atan2(ax-idle.x,Math.max(1.5,az-idle.z)),lv=live*(1-st);
        n.head.rotation.set(clamp(Math.atan2(idle.y-floor-1.4,Math.hypot(ax-idle.x,az-idle.z))*.55-pitch,-.35,.9)*lv+(1-lv)*.05-n.rec*.5-w.inhale*.35,clamp(look,-.9,.9)*lv*.85+n.k*.1*(1-lv),Math.sin(t*.9+n.p)*.1*lv+d2*n.k*.22+n.rec*Math.sin(n.p*7)*.6+w.stun*Math.sin(t*3+n.p)*.25);
        n.jaw.rotation.x=Math.max(n.fire>0?.62:0,bite*.75,wind*.7,w.inhale*.2)+Math.max(0,Math.sin(t*1.6+n.p))*.1*live+d2*.3;
      });
      // құйрық: жүргенде ирелеңдейді, сабағанда қамшыдай созылады
      const lift=Math.sin(-pitch),wh=w.tail;tubeInto(P,N,per*7,TR,NS,(u,o)=>{const x=(Math.sin(t*1.3-u*4)*u*u*(2.6+walk)*live+u*u*1.5)*(1-wh)-clamp(turn,-4,4)*u*u*(1.1+wh*.6),z=-3.3-u*(6.6+wh*1.4);
        return o.set(x,Math.max(.22+floor,2.4-u*(3.1-wh*1.6)+Math.max(0,u-.55)*1.6+Math.sin(t*1.7-u*5)*.35*u*live*(1-wh)+lift*(-z-1.9)*.95-w.sleep*u*.5-air*u*1.2),z)},u=>{const r=.78*(1-u)**.85+.05;return [r,r]},.34,-1);
      dyn.attributes.position.needsUpdate=dyn.attributes.normal.needsUpdate=true;
      if(this.flash>0||this.lit){this.flash=Math.max(0,this.flash-dt);this.lit=this.flash>0;for(const m of mats)m.emissive.setRGB(this.lit?.8:0,this.lit?.7:0,this.lit?.55:0)}
    },
    mouthOf(n){return n.head.getWorldPosition(V3())},necks};
  return a;
}
export function bossActor(i){
  if(i<4){const [n,scale,o]=BOSS[i],a=new Actor(n,{...o,scale,...(theme.legend?{}:{aura:theme.hot})});dress(a,'b'+i);return a}
  const a=(FA[theme.key]||FB[theme.key]||makeDragon)();a.root.scale.setScalar(1.15);return a;
}
