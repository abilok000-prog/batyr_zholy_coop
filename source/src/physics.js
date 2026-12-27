// physics.js: cannon-es әлемі — сынатын заттар, сынықтар, домалайтын тастар; жүргендердің соқтығысуы мен камера сәулесі аналитикалық
import * as C from 'cannon-es';
import {THREE,rnd,clamp,scene} from './core.js';
import {solids,spots,heightAt} from './world.js';
const H=1/60, GRAV=24, MAX_AWAKE=60, NEAR=26, FAR=32;
const G_STATIC=1,G_PROP=2,G_PIECE=4,G_MOVER=8;
export const PHY={onBreak:null,sfx:()=>{},awake:0,bodies:0,ms:0};

/* ---------- жылжымайтын заттардың торы ---------- */
const CELL=4, grid=new Map(), key=(i,j)=>i*4096+j;
function buildGrid(){
  for(const o of solids){const r=Math.max(o.r+1.2,o.see||0);
    for(let i=Math.floor((o.x-r)/CELL);i<=Math.floor((o.x+r)/CELL);i++)for(let j=Math.floor((o.z-r)/CELL);j<=Math.floor((o.z+r)/CELL);j++){const k=key(i,j);(grid.get(k)||grid.set(k,[]).get(k)).push(o)}}
}
// шеңберді (радиусы r) заттардан итеріп шығарады; hitN — соңғы итерген бағыт
const hitN={x:0,z:0};
export function pushOut(p,r,y=0){
  let hit=null;
  for(let it=0;it<2;it++){
    const list=grid.get(key(Math.floor(p.x/CELL),Math.floor(p.z/CELL)));if(!list)break;
    let moved=false;
    for(const o of list){
      if(y>o.y+o.h)continue;
      let dx=p.x-o.x,dz=p.z-o.z,m;
      if(o.box){
        const lx=dx*o.cos-dz*o.sin,lz=dx*o.sin+dz*o.cos,cx=clamp(lx,-o.hx,o.hx),cz=clamp(lz,-o.hz,o.hz);
        let nx=lx-cx,nz=lz-cz,d=Math.hypot(nx,nz);
        if(d>=r)continue;
        if(d<1e-4){ // ортасы қораптың ішінде: ең жақын қабырғадан шығады
          const ex=o.hx-Math.abs(lx),ez=o.hz-Math.abs(lz);if(ex<ez){nx=lx<0?-1:1;nz=0;m=ex+r}else{nx=0;nz=lz<0?-1:1;m=ez+r}
        }else{nx/=d;nz/=d;m=r-d}
        dx=nx*o.cos+nz*o.sin;dz=-nx*o.sin+nz*o.cos;
      }else{const d=Math.hypot(dx,dz);if(d>=o.r+r)continue;if(d<1e-4){dx=1;dz=0}else{dx/=d;dz/=d}m=o.r+r-d}
      p.x+=dx*m;p.z+=dz*m;hitN.x=dx;hitN.z=dz;hit=o;moved=true;
    }
    if(!moved)break;
  }
  return hit;
}
// жүру: кедергіге тірелсе бойымен сырғиды, тура тірелсе бір жағын таңдап жылжиды
export function walk(p,r,dx,dz,y=0){
  const len=Math.hypot(dx,dz);if(len<1e-6)return;
  const n=Math.ceil(len/.25),ox=p.x,oz=p.z;let o=null;
  for(let i=0;i<n;i++){p.x+=dx/n;p.z+=dz/n;o=pushOut(p,r,y)||o}
  if(!o){p.side=0;return}
  if(Math.hypot(p.x-ox,p.z-oz)<len*.45){const s=pickSide(p,o,dx,dz,len);p.x+=-hitN.z*s*len*.7;p.z+=hitN.x*s*len*.7;pushOut(p,r,y)}
}
function pickSide(p,o,dx,dz,len){
  if(!p.side){const tx=-hitN.z,tz=hitN.x,dot=tx*dx+tz*dz;p.side=Math.abs(dot)>len*.15?Math.sign(dot):(p.x-o.x)*tx+(p.z-o.z)*tz<0?-1:1}
  return p.side}
// жаудың жүруі: тірелсе қабырғаны жағалап, соңына жеткенше айналып өтеді (detour — қалған метр)
export function seek(p,r,dx,dz){
  const len=Math.hypot(dx,dz);if(len<1e-6)return;
  if(!(p.detour>0)){
    const ox=p.x,oz=p.z;p.x+=dx;p.z+=dz;const o=pushOut(p,r);
    if(!o){p.side=0;return}
    if(Math.hypot(p.x-ox,p.z-oz)<len*.8){pickSide(p,o,dx,dz,len);p.detour=1.2;p.long=0;p.tx=-hitN.z*p.side;p.tz=hitN.x*p.side;p.nx=hitN.x;p.nz=hitN.z}
    return}
  p.detour-=len;p.long+=len;
  p.x+=p.tx*len-p.nx*len*.3;p.z+=p.tz*len-p.nz*len*.3;
  if(pushOut(p,r)){p.tx=-hitN.z*p.side;p.tz=hitN.x*p.side;p.nx=hitN.x;p.nz=hitN.z;p.detour=1.2;
    if(dx*p.nx+dz*p.nz>len*.2)p.detour=0;           // алда бос жер
    else if(p.long>9){p.side=-p.side;p.long=0}}     // бұл жақта жол жоқ: екінші жағынан байқайды
}
export function insideSolid(x,y,z){
  const list=grid.get(key(Math.floor(x/CELL),Math.floor(z/CELL)));if(!list)return false;
  return list.some(o=>{if(y>o.y+o.h)return false;const dx=x-o.x,dz=z-o.z;
    return o.box?Math.abs(dx*o.cos-dz*o.sin)<o.hx+.1&&Math.abs(dx*o.sin+dz*o.cos)<o.hz+.1:dx*dx+dz*dz<o.r*o.r});
}
/* камера сәулесі: from пен to арасындағы бірінші ірі затқа дейінгі қашықтық немесе null.
   Жіңішке бағаналар есептелмейді; сәуле заттың ішінен басталса, ол зат аталмайды. */
let stamp=0;
export function raycastProps(from,to){
  const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z,len=Math.hypot(dx,dy,dz);if(len<1e-4)return null;
  let best=2;stamp++;
  const i0=Math.floor(Math.min(from.x,to.x)/CELL),i1=Math.floor(Math.max(from.x,to.x)/CELL),j0=Math.floor(Math.min(from.z,to.z)/CELL),j1=Math.floor(Math.max(from.z,to.z)/CELL);
  for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){const list=grid.get(key(i,j));if(!list)continue;
    for(const o of list){
      if(o.stamp===stamp)continue;o.stamp=stamp;
      const r=o.see||o.r;if(r<.3)continue;
      const ax=from.x-o.x,az=from.z-o.z,bot=o.y+(o.y0||0),top=o.y+o.h;let t0=0,t1=1;
      if(o.box){
        const px=ax*o.cos-az*o.sin,pz=ax*o.sin+az*o.cos,vx=dx*o.cos-dz*o.sin,vz=dx*o.sin+dz*o.cos;
        if(Math.abs(vx)<1e-6){if(Math.abs(px)>o.hx)continue}else{const a=(-o.hx-px)/vx,b=(o.hx-px)/vx;t0=Math.max(t0,Math.min(a,b));t1=Math.min(t1,Math.max(a,b))}
        if(Math.abs(vz)<1e-6){if(Math.abs(pz)>o.hz)continue}else{const a=(-o.hz-pz)/vz,b=(o.hz-pz)/vz;t0=Math.max(t0,Math.min(a,b));t1=Math.min(t1,Math.max(a,b))}
      }else{
        const a=dx*dx+dz*dz,b=ax*dx+az*dz,c=ax*ax+az*az-r*r;
        if(a<1e-8){if(c>0)continue}else{const q=b*b-a*c;if(q<=0)continue;const s=Math.sqrt(q);t0=Math.max(t0,(-b-s)/a);t1=Math.min(t1,(-b+s)/a)}
      }
      if(Math.abs(dy)<1e-6){if(from.y<bot||from.y>top)continue}else{const a=(bot-from.y)/dy,b=(top-from.y)/dy;t0=Math.max(t0,Math.min(a,b));t1=Math.min(t1,Math.max(a,b))}
      if(t0<t1&&t0>0&&t0<best)best=t0;
    }}
  return best<=1?best*len:null;
}
window.__occl=raycastProps;

/* ---------- cannon әлемі ---------- */
const world=new C.World({gravity:new C.Vec3(0,-GRAV,0),allowSleep:true});
world.solver.iterations=5;world.defaultContactMaterial.friction=.45;world.defaultContactMaterial.restitution=.28;
const ground=new C.Body({type:C.Body.STATIC,shape:new C.Plane(),collisionFilterGroup:G_STATIC,collisionFilterMask:G_PROP|G_PIECE});
ground.quaternion.setFromEuler(-Math.PI/2,0,0);world.addBody(ground);
const dyn=(mass,shape,group,mask)=>new C.Body({mass,shape,collisionFilterGroup:group,collisionFilterMask:mask,linearDamping:.12,angularDamping:.3,allowSleep:true,sleepSpeedLimit:.35,sleepTimeLimit:.4});
function add(b){if(b.world)return;world.addBody(b);b.wakeUp()}
function del(b){if(b.world)world.removeBody(b)}

// батыр, жалмауыз, жаулар: заттарды итеретін кинематикалық шарлар
const movers=[];
for(let i=0;i<8;i++){const b=new C.Body({type:C.Body.KINEMATIC,mass:0,shape:new C.Sphere(.5),collisionFilterGroup:G_MOVER,collisionFilterMask:G_PROP|G_PIECE});b.allowSleep=false;b.position.set(0,-40,0);b.on=false;movers.push(b)}
export function setMover(i,x,y,z,r,dt){
  const b=movers[i],s=b.shapes[0],cy=y+r*.95;
  if(s.radius!==r){s.radius=r;s.updateBoundingSphereRadius();b.updateBoundingRadius()}
  add(b);
  if(!b.on||Math.hypot(x-b.position.x,z-b.position.z)>3){b.position.set(x,cy,z);b.velocity.setZero();b.on=true;return}
  const k=1/Math.max(dt,H);b.velocity.set(clamp((x-b.position.x)*k,-22,22),clamp((cy-b.position.y)*k,-22,22),clamp((z-b.position.z)*k,-22,22));
}
export function freeMover(i){const b=movers[i];if(b.on){b.on=false;del(b)}}

/* ---------- сынықтар: бір InstancedMesh, тұрақты пул ---------- */
const cubeMat=new THREE.MeshLambertMaterial({flatShading:true});
function lump(){const g=new THREE.BoxGeometry(1,1,1,1,1,1),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),n=Math.sin(x*7+y*3)*Math.cos(z*5+y*4)*.12;p.setXYZ(i,x*(1+n),y*(1-n),z*(1+n*.7))}g.computeVertexNormals();return g}
const SIZES={plank:[.3,.05,.1],chunk:[.17,.14,.16],bone:[.06,.06,.27]};
const pieces=[], stones=[], shards=[];
let pieceMesh,stoneMesh,shardMesh,live;
const M4=new THREE.Matrix4(),V=new THREE.Vector3(),Q=new THREE.Quaternion(),S=new THREE.Vector3(),COL=new THREE.Color(),ZERO=new THREE.Matrix4().makeScale(0,0,0);
function inst(geo,mat,n,shadow){const m=new THREE.InstancedMesh(geo,mat,n);m.frustumCulled=false;m.castShadow=shadow;m.receiveShadow=shadow;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);for(let i=0;i<n;i++){m.setMatrixAt(i,ZERO);m.setColorAt(i,COL.set(0xffffff))}scene.add(m);return m}
function makePools(){
  const kinds=[...Array(14).fill('plank'),...Array(14).fill('chunk'),...Array(8).fill('bone')];
  pieceMesh=inst(lump(),cubeMat,kinds.length,true);
  kinds.forEach((kind,i)=>{const k=.75+(i%5)*.13,[x,y,z]=SIZES[kind].map(v=>v*k);
    pieces.push({kind,i,mesh:pieceMesh,s:[x*2,y*2,z*2],life:0,age:0,body:dyn(.6,new C.Box(new C.Vec3(x,y,z)),G_PIECE,G_STATIC|G_MOVER)})});
  stoneMesh=inst(new THREE.DodecahedronGeometry(1,0),new THREE.MeshLambertMaterial({color:0x8a7078,flatShading:true}),10,true);
  for(let i=0;i<10;i++)stones.push({kind:'stone',i,mesh:stoneMesh,s:[1,1,1],life:0,age:0,body:dyn(14,new C.Sphere(1),G_PROP,G_STATIC|G_PROP|G_MOVER)});
  const tri=new THREE.TetrahedronGeometry(1);tri.scale(1,1,.25);
  shardMesh=inst(tri,new THREE.MeshLambertMaterial({color:0x2fd4f0,emissive:0x18a8d8,transparent:true,opacity:.8,flatShading:true}),12,false);
  for(let i=0;i<12;i++){const k=.5+(i%4)*.2;shards.push({kind:'shard',i,mesh:shardMesh,s:[k,k,k],life:0,age:0,body:dyn(.4,new C.Box(new C.Vec3(k*.5,k*.5,k*.15)),G_PIECE,G_STATIC)})}
  live=[...pieces,...stones,...shards];
}
function kill(p){p.life=0;del(p.body);p.mesh.setMatrixAt(p.i,ZERO);p.mesh.instanceMatrix.needsUpdate=true}
function take(list,kind){let old=null;for(const p of list){if(p.kind!==kind)continue;if(!p.life)return p;if(!old||p.age>old.age)old=p}return old}
function spawn(list,kind,x,y,z,vx,vy,vz,color,life){
  const p=take(list,kind),b=p.body;b.position.set(x,y,z);b.previousPosition.copy(b.position);
  b.quaternion.setFromEuler(rnd(0,6),rnd(0,6),rnd(0,6));b.velocity.set(vx,vy,vz);b.angularVelocity.set(rnd(-9,9),rnd(-9,9),rnd(-9,9));
  p.life=life;p.age=0;add(b);b.wakeUp();
  if(color!==undefined){p.mesh.setColorAt(p.i,COL.set(color).offsetHSL(0,0,rnd(-.06,.06)));p.mesh.instanceColor.needsUpdate=true}
  return p;
}
// n сынық: fx,fz — соққы бағыты, power — күші
export function debris(x,y,z,n,kinds,colors,fx=0,fz=0,power=4,up=4){
  for(let i=0;i<n;i++){const q=rnd(0,6.28),s=power*rnd(.25,.7);
    spawn(pieces,kinds[i%kinds.length],x+Math.sin(q)*.25,Math.max(.25,y*rnd(.4,1.3)),z+Math.cos(q)*.25,fx*power*rnd(.5,1.1)+Math.sin(q)*s,up*rnd(.6,1.3),fz*power*rnd(.5,1.1)+Math.cos(q)*s,colors[i%colors.length],rnd(3,4.6))}
}
export function shieldShards(x,y,z,r){for(let i=0;i<12;i++){const q=i/12*6.28+rnd(-.2,.2),k=rnd(5,9);spawn(shards,'shard',x+Math.sin(q)*r*.8,y+rnd(-.5,.6)*r*.7,z+Math.cos(q)*r*.8,Math.sin(q)*k,rnd(1,7),Math.cos(q)*k,undefined,rnd(1.6,2.6))}}
// тас дәл T секундтан кейін жерге жететіндей биіктен тасталады
export function dropStone(x,z,r,T){
  const v0=9,p=spawn(stones,'stone',x,r+v0*T+.5*GRAV*T*T,z,0,-v0,0,undefined,5),s=p.body.shapes[0];
  p.body.linearDamping=0;s.radius=r*.85;s.updateBoundingSphereRadius();p.body.updateBoundingRadius();p.body.updateMassProperties();p.s[0]=p.s[1]=p.s[2]=r;p.body.angularVelocity.set(rnd(-3,3),rnd(-3,3),rnd(-3,3));
  return p;
}
export function rollStone(p,x,z,hx,hz){ // жерге тиген соң батырдан сәл бұрыс жаққа домалайды
  if(!p.life)return;const a=Math.atan2(x-hx,z-hz)+rnd(-1.2,1.2),k=rnd(2.5,5);p.body.linearDamping=.25;p.body.velocity.set(Math.sin(a)*k,Math.min(4,Math.abs(p.body.velocity.y)*.3),Math.cos(a)*k);p.body.wakeUp()}
export function fadeStone(p){if(p.life)p.life=Math.min(p.life,p.age+.5)}

/* ---------- сынатын заттар ---------- */
const props=[],pmesh={};
const KIND={
  barrel:{r:.42,h:1.02,mass:3,cols:[0x9a6238,0x7d4c2a,0x5b5f68],kinds:['plank','plank','plank','chunk'],n:6},
  crate:{r:.42,h:.84,mass:4,cols:[0xb98a52,0x9c7040],kinds:['plank','plank','chunk'],n:6},
  jug:{r:.3,h:.78,mass:1.2,cols:[0xc4714a,0xa85a3a],kinds:['chunk'],n:5}};
function paint(g,fn){const p=g.attributes.position,c=new Float32Array(p.count*3),k=new THREE.Color();for(let i=0;i<p.count;i++){k.set(fn(p.getX(i),p.getY(i),p.getZ(i),i));c.set([k.r,k.g,k.b],i*3)}g.setAttribute('color',new THREE.BufferAttribute(c,3));return g}
function lathe(pts,seg){const g=new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(...p)),seg).toNonIndexed();return g}
function propGeo(kind){
  if(kind==='barrel')return paint(lathe([[0,-.51],[.34,-.51],[.345,-.4],[.4,-.36],[.4,-.24],[.42,0],[.4,.24],[.4,.36],[.345,.4],[.34,.51],[0,.47]],12),(x,y,z,i)=>Math.abs(Math.abs(y)-.3)<.08?0x4d525c:(i/6|0)%2?0x9a6238:0x85502c);
  if(kind==='jug')return paint(lathe([[0,-.39],[.17,-.39],[.29,-.12],[.28,.08],[.13,.24],[.11,.32],[.17,.39],[.06,.36]],12),(x,y)=>Math.abs(y+.02)<.12?0xe8c08a:0xc4714a);
  // жәшік: жақтауы шығыңқы тақталар
  const list=[new THREE.BoxGeometry(.76,.76,.76)];
  const e=.4,t=.12;for(const a of [-1,1])for(const b of [-1,1]){const v=[[t,.84,t,a*e,0,b*e],[.84,t,t,0,a*e,b*e],[t,t,.84,a*e,b*e,0]];for(const [w,h,d,x,y,z] of v){const g=new THREE.BoxGeometry(w,h,d);g.translate(x*.92,y*.92,z*.92);list.push(g)}}
  let n=0;const parts=list.map((g,k)=>paint(g.toNonIndexed(),()=>k?0x8c6236:0xc2935a));parts.forEach(g=>n+=g.attributes.position.count);
  const out=new THREE.BufferGeometry();for(const a of ['position','normal','color']){const f=new Float32Array(n*3);let o=0;for(const g of parts){f.set(g.attributes[a].array,o);o+=g.attributes[a].array.length}out.setAttribute(a,new THREE.BufferAttribute(f,3))}
  return out;
}
function makeProps(){
  for(const kind in KIND){const n=spots.filter(s=>s.kind===kind).length;pmesh[kind]=inst(propGeo(kind),new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true}),Math.max(1,n),true)}
  const cnt={};
  for(const s of spots){const k=KIND[s.kind],i=cnt[s.kind]=(cnt[s.kind]??-1)+1;
    const shape=s.kind==='crate'?new C.Box(new C.Vec3(.42,.42,.42)):new C.Cylinder(k.r,k.r*(s.kind==='jug'?.8:1),k.h,8);
    const b=dyn(k.mass,shape,G_PROP,G_STATIC|G_PROP|G_MOVER);b.angularDamping=.45;b.linearDamping=.2;
    const p={kind:s.kind,k,i,s,body:b,broken:false,smash:0,dirty:true};
    // қатты соғылса өзі сынады (келесі қадамда)
    b.addEventListener('collide',e=>{const v=Math.abs(e.contact.getImpactVelocityAlongNormal());if(v>9.5&&e.body.collisionFilterGroup!==G_MOVER)p.smash=1;else if(v>3)p.bump=true});
    props.push(p)}
}
function resetProp(p){p.broken=false;p.smash=0;p.dirty=true;const b=p.body;del(b);b.position.set(p.s.x,p.k.h/2+.005,p.s.z);b.previousPosition.copy(b.position);b.quaternion.setFromEuler(0,p.s.r,0);b.velocity.setZero();b.angularVelocity.setZero()}
export function breakProp(p,fx=0,fz=0,power=4){
  if(p.broken)return;p.broken=true;p.dirty=true;const b=p.body.position;del(p.body);
  debris(b.x,b.y,b.z,p.k.n,p.k.kinds,p.k.cols,fx,fz,power,4.5);
  PHY.sfx('break',{x:b.x,z:b.z});PHY.onBreak?.(b.x,b.z,p.kind);
}
const nearProps=[];   // денесі әлемде тұрған бүтін заттар
export function propAt(x,z,r,y=.6){for(const p of nearProps)if(!p.broken){const b=p.body.position;if(Math.hypot(b.x-x,b.z-z)<r+p.k.r&&Math.abs(b.y-y)<1.3)return p}return null}
export function breakIn(x,z,r,fx=0,fz=0,power=4){let n=0;for(const p of nearProps)if(!p.broken){const b=p.body.position;if(b.y<2.6&&Math.hypot(b.x-x,b.z-z)<r+p.k.r){const d=Math.hypot(b.x-x,b.z-z)||1;breakProp(p,fx||(b.x-x)/d,fz||(b.z-z)/d,power);n++}}return n}
// сабля доғасы: алдыңғы жартысындағы заттар
export function breakArc(x,z,fx,fz,r,power){let n=0;for(const p of nearProps)if(!p.broken){const b=p.body.position,dx=b.x-x,dz=b.z-z,d=Math.hypot(dx,dz)||.01;if(d<r+p.k.r&&(d<1||(dx*fx+dz*fz)/d>.2)){breakProp(p,fx,fz,power);n++}}return n}
function each(fn){for(const p of nearProps)if(!p.broken)fn(p.body,p.k.mass);for(const p of live)if(p.life)fn(p.body,p.body.mass)}
// жарылыс: центрден сыртқа итереді, breakR ішіндегілер сынады
export function blast(x,z,r,power,breakR=0){
  if(breakR)breakIn(x,z,breakR,0,0,power);
  each((b,m)=>{const dx=b.position.x-x,dz=b.position.z-z,d=Math.hypot(dx,dz);if(d>r||b.position.y>5)return;const k=power*(1-d/r*.7)/Math.max(1,Math.sqrt(m*.6)),q=1/(d||1);b.wakeUp();b.velocity.x+=dx*q*k;b.velocity.z+=dz*q*k;b.velocity.y+=k*.75;b.angularVelocity.set(rnd(-6,6),rnd(-6,6),rnd(-6,6))});
}
// толқын жүзігі өткенде заттар бір рет ытқиды
export function waveKick(x,z,r0,r1,power){each((b,m)=>{const dx=b.position.x-x,dz=b.position.z-z,d=Math.hypot(dx,dz);if(d<r0||d>=r1||b.position.y>1.6)return;const k=power/Math.max(1,Math.sqrt(m*.5));b.wakeUp();b.velocity.x+=dx/d*k*.7;b.velocity.z+=dz/d*k*.7;b.velocity.y+=k})}
// құйын: айналдырып көтереді
export function swirl(x,z,r,dt){each((b,m)=>{const dx=x-b.position.x,dz=z-b.position.z,d=Math.hypot(dx,dz)||.01;if(d>r||m>10)return;b.wakeUp();
  const k=1-Math.exp(-6*dt),pull=clamp((d-1.7)*3.5,-3,6),vx=-dz/d*9+dx/d*pull,vz=dx/d*9+dz/d*pull,vy=(2.6-b.position.y)*2.5+GRAV*.1;
  b.velocity.x+=(vx-b.velocity.x)*k;b.velocity.z+=(vz-b.velocity.z)*k;b.velocity.y+=(vy-b.velocity.y)*k+GRAV*dt})}

/* ---------- қадам ---------- */
let ready=false,acc=0,streamT=0;
const statics=new Map();
function stream(x,z){
  for(const o of solids){const d=Math.hypot(o.x-x,o.z-z)-o.r,on=statics.has(o);
    if(!on&&d<NEAR){const hh=Math.min(o.h,4)/2,b=new C.Body({type:C.Body.STATIC,shape:o.box?new C.Box(new C.Vec3(o.hx,hh,o.hz)):new C.Cylinder(o.r,o.r,hh*2,8),collisionFilterGroup:G_STATIC,collisionFilterMask:G_PROP|G_PIECE});
      b.position.set(o.x,o.y+hh,o.z);if(o.box)b.quaternion.setFromEuler(0,Math.atan2(o.sin,o.cos),0);world.addBody(b);statics.set(o,b)}
    else if(on&&d>FAR){world.removeBody(statics.get(o));statics.delete(o)}}
  nearProps.length=0;
  for(const p of props){if(p.broken)continue;const b=p.body,d=Math.hypot(b.position.x-x,b.position.z-z);
    if(d<NEAR&&!b.world){world.addBody(b);b.sleep()}else if(d>FAR&&b.world)del(b);
    if(b.world)nearProps.push(p)}
}
export function initPhysics(){if(ready)return;ready=true;buildGrid();makePools();makeProps();resetPhysics()}
export function resetPhysics(){
  props.forEach(resetProp);live.forEach(p=>p.life&&kill(p));movers.forEach((_,i)=>freeMover(i));nearProps.length=0;acc=0;streamT=0;draw();
}
const bad=b=>!(Math.abs(b.position.x)<1e4&&Math.abs(b.position.y)<1e3&&Math.abs(b.position.z)<1e4&&Number.isFinite(b.quaternion.x+b.quaternion.w)&&Number.isFinite(b.velocity.x+b.velocity.y+b.velocity.z));
function tame(b){ // жылдамдық шегі және төбе беті
  const v=b.velocity,s=Math.hypot(v.x,v.y,v.z);if(s>24){const k=24/s;v.x*=k;v.y*=k;v.z*=k}
  const h=heightAt(b.position.x,b.position.z);if(h>.05&&b.position.y<h+.2){b.position.y=h+.2;if(v.y<0)v.y=0;v.x*=.9;v.z*=.9}
}
export function updatePhysics(dt,x,z){
  const t=performance.now();
  if((streamT-=dt)<=0){streamT=.3;stream(x,z)}
  acc+=dt;let n=0;
  while(acc>=H-1e-6&&n<4){world.step(H);acc-=H;n++}
  if(n===4||acc<0)acc=0;
  let awake=0;
  for(const p of props){const b=p.body;if(p.broken||!b.world)continue;
    if(bad(b)){resetProp(p);continue}
    if(b.sleepState!==C.Body.SLEEPING){awake++;p.dirty=true;tame(b);if(p.bump){p.bump=false;if(Math.random()<.4)PHY.sfx('wood',{x:b.position.x,z:b.position.z,vol:.5})}
      if(p.smash)breakProp(p,0,0,5)}}
  let old=null;
  for(const p of live){if(!p.life)continue;p.age+=dt;if(p.age>=p.life||bad(p.body)){kill(p);continue}
    if(p.body.sleepState!==C.Body.SLEEPING){awake++;tame(p.body);if(p.mesh===pieceMesh&&(!old||p.age>old.age))old=p}}
  if(awake>MAX_AWAKE&&old)kill(old);
  PHY.awake=awake;PHY.bodies=world.bodies.length;
  draw();PHY.ms=performance.now()-t;
}
function draw(){
  const a=acc/H;
  for(const p of props){if(!p.dirty)continue;p.dirty=false;const m=pmesh[p.kind];if(p.broken)m.setMatrixAt(p.i,ZERO);else{const b=p.body;m.setMatrixAt(p.i,M4.compose(V.copy(b.previousPosition).lerp(b.position,a||1),Q.copy(b.quaternion),S.set(1,1,1)))}m.instanceMatrix.needsUpdate=true}
  for(const p of live){if(!p.life)continue;const b=p.body,k=Math.min(1,(p.life-p.age)/.45);
    p.mesh.setMatrixAt(p.i,M4.compose(V.copy(b.previousPosition).lerp(b.position,a||1),Q.copy(b.quaternion),S.set(p.s[0]*k,p.s[1]*k,p.s[2]*k)));p.mesh.instanceMatrix.needsUpdate=true}
}
export const physStats=()=>({awake:PHY.awake,bodies:PHY.bodies,live:live.filter(p=>p.life).length,props:props.filter(p=>!p.broken).length,ms:PHY.ms,statics:statics.size});
window.__phys=physStats;   // тексеру үшін (bot.py)
