// magic.js: қосымша алты сиқыр — жан сорғыш, мұз дауылы, қараңғылық шынжыры, қара құйын, аруақтар, аспан тасы.
// Барлық текстуралы төртбұрыш бір шақырумен салынады (packs/magicfx.js атласы), қатты заттар — бір-бір инстанс торы.
import {THREE,rnd,clamp,lerp,scene,camera} from './core.js';
import {heightAt} from './world.js';
import {targets,nearest,hurtEnemy,afflict,shake,FX} from './fight.js';
import {hurtBoss} from './bosses.js';
import * as PH from './physics.js';
import * as VX from './vfx.js';
const sfx=(n,p)=>UI.sfx(n,p), TAU=Math.PI*2, fr=x=>x-Math.floor(x);

/* ---------- текстуралы төртбұрыштар: BILL камераға қарайды, FLAT жерде жатады, BEAM екі нүкте арасына созылады ---------- */
const BILL=0,FLAT=1,BEAM=2, GLOW=0,RING=1,RUNE=2,TWIRL=3,SMOKE=4,BOLT=5,FLAME=6,SCORCH=7,STAR=8,LIGHT=9;
const tex=new THREE.Texture(new Image());tex.generateMipmaps=false;tex.minFilter=THREE.LinearFilter;tex.image.onload=()=>tex.needsUpdate=true;tex.image.src=MAGICFX.atlas;
const MAX=320,qg=new THREE.InstancedBufferGeometry();
qg.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));qg.setIndex([0,1,2,0,2,3]);qg.instanceCount=0;
const [qA,qB,qC,qD]=['aA','aB','aC','aD'].map(n=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(MAX*4),4);a.setUsage(THREE.DynamicDrawUsage);qg.setAttribute(n,a);return a});
// алдын ала көбейтілген мөлдірлік: теріс alpha — күңгірт (қара сиқыр), оң — жарық
const quads=new THREE.Mesh(qg,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
  uniforms:{map:{value:tex}},
  vertexShader:`attribute vec4 aA,aB,aC,aD;varying vec2 u;varying vec4 c,d;
  void main(){vec2 p=position.xy;u=p*.5+.5;c=aC;d=aD;float s=sin(aD.y),k=cos(aD.y);vec2 o=vec2(p.x*k-p.y*s,p.x*s+p.y*k)*aA.w;
    if(aB.w<.5){vec4 v=viewMatrix*vec4(aA.xyz,1.);v.xy+=o;gl_Position=projectionMatrix*v;v.z=min(v.z+aA.w*aB.x,-.4);vec4 q=projectionMatrix*v;gl_Position.z=q.z/q.w*gl_Position.w;}
    else if(aB.w<1.5)gl_Position=projectionMatrix*viewMatrix*vec4(aA.xyz+vec3(o.x,0.,o.y),1.);
    else{vec4 a=viewMatrix*vec4(aA.xyz,1.),b=viewMatrix*vec4(aB.xyz,1.);vec2 e=b.xy-a.xy;e=length(e)>.001?normalize(e):vec2(0,1);vec4 v=mix(a,b,u.x);v.xy+=vec2(-e.y,e.x)*p.y*aA.w;gl_Position=projectionMatrix*v;}}`,
  fragmentShader:`uniform sampler2D map;varying vec2 u;varying vec4 c,d;
  void main(){vec2 t=u;if(d.w>0.)t=vec2(fract(u.x*d.w+d.z),.5+(u.y-.5)*.5);
    float a=texture2D(map,(vec2(mod(d.x,5.),1.-floor(d.x/5.))+clamp(t,.008,.992))/vec2(5.,2.)).r*min(1.,abs(c.a));if(a<.004)discard;gl_FragColor=vec4(c.rgb*a*max(1.,c.a),c.a<0.?a:0.);}`}));
quads.frustumCulled=false;quads.renderOrder=11;quads.visible=false;scene.add(quads);
let qn=0;
function quad(mode,cell,x,y,z,size,color,a,rot,bx,by,bz,scroll,rep){
  if(qn>=MAX||!a)return;const i=qn++*4,A=qA.array,B=qB.array,C=qC.array,D=qD.array;
  A[i]=x;A[i+1]=y;A[i+2]=z;A[i+3]=size;B[i]=bx;B[i+1]=by;B[i+2]=bz;B[i+3]=mode;
  C[i]=(color>>16&255)/255;C[i+1]=(color>>8&255)/255;C[i+2]=(color&255)/255;C[i+3]=a;D[i]=cell;D[i+1]=rot;D[i+2]=scroll;D[i+3]=rep;
}
// bias: камераға қарай жақындату (0 — нақты тереңдікте, дененің артында қалады)
const bill=(cell,x,y,z,size,color,a,rot=0,bias=.8)=>quad(BILL,cell,x,y,z,size,color,a,rot,bias,0,0,0,0);
const flat=(cell,x,z,size,color,a,rot=0,lift=.07)=>quad(FLAT,cell,x,heightAt(x,z)+lift,z,size,color,a,rot,0,0,0,0,0);
const beam=(x,y,z,x2,y2,z2,w,color,a,scroll)=>quad(BEAM,BOLT,x,y,z,w,color,a,0,x2,y2,z2,scroll,1);

/* ---------- қатты заттар: шынжыр буыны, мұз, бас сүйек, аспан тасы, қара шар ---------- */
const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),Q2=new THREE.Quaternion(),E=new THREE.Euler(0,0,0,'YXZ'),P=new THREE.Vector3(),S=new THREE.Vector3(),D=new THREE.Vector3(),UP=new THREE.Vector3(0,1,0);
function inst(geo,mat,n){const m=new THREE.InstancedMesh(geo,mat,n);m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.frustumCulled=false;m.count=0;m.visible=false;scene.add(m);return m}
function put(m,x,y,z,q,sx,sy=sx,sz=sx){if(m.count<m.instanceMatrix.count)m.setMatrixAt(m.count++,M.compose(P.set(x,y,z),q,S.set(sx,sy,sz)))}
const turn=(ry,rx=0,rz=0)=>Q.setFromEuler(E.set(rx,ry,rz));
function skullGeo(){
  const pos=[],col=[],c=new THREE.Color();
  const add=(g,hex,x=0,y=0,z=0,sx=1,sy=1,sz=1)=>{g.scale(sx,sy,sz);g.translate(x,y,z);const p=(g.index?g.toNonIndexed():g).attributes.position;c.set(hex);for(let i=0;i<p.count;i++){pos.push(p.getX(i),p.getY(i),p.getZ(i));col.push(c.r,c.g,c.b)}};
  add(new THREE.SphereGeometry(.3,14,10),0xe4eed8,0,.06,0,1,.95,1.02);add(new THREE.BoxGeometry(.3,.15,.22),0xd4dec6,0,-.18,.11);add(new THREE.BoxGeometry(.23,.08,.2),0xbcc8ae,0,-.32,.09);
  for(const s of [-1,1])add(new THREE.SphereGeometry(.1,10,8),0x06140e,s*.115,.02,.25,1,1.1,.6);
  add(new THREE.ConeGeometry(.045,.09,4),0x06140e,0,-.1,.3);add(new THREE.BoxGeometry(.24,.028,.03),0x06140e,0,-.265,.215);
  for(let i=-2;i<=2;i++)add(new THREE.BoxGeometry(.012,.09,.02),0x2a3a30,i*.05,-.26,.222);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();return g;
}
function rockGeo(){const g=new THREE.IcosahedronGeometry(1,1),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=1+Math.sin(x*7.1+y*3.3)*.17+Math.sin(z*5.7-y*8.9)*.15;p.setXYZ(i,x*k,y*k,z*k)}g.computeVertexNormals();return g}
const links=inst(new THREE.TorusGeometry(.12,.042,5,9).scale(1,1.6,1),new THREE.MeshLambertMaterial({color:0x2c1a48,emissive:0x5a1ea8}),216);
const ices=inst(new THREE.OctahedronGeometry(1,0).scale(.3,1,.3),new THREE.MeshLambertMaterial({color:0xd4f2ff,emissive:0x2874a8,transparent:true,opacity:.74,depthWrite:false,flatShading:true}),160);
const skulls=inst(skullGeo(),new THREE.MeshLambertMaterial({vertexColors:true,emissive:0x143a2a}),9);
const rocks=inst(rockGeo(),new THREE.MeshLambertMaterial({color:0x3a2a26,emissive:0x3a0e00,flatShading:true}),3);
const cores=inst(new THREE.SphereGeometry(1,24,16),new THREE.ShaderMaterial({
  vertexShader:'varying float f;void main(){vec4 v=modelViewMatrix*instanceMatrix*vec4(position,1.);f=abs(dot(normalize(normalMatrix*mat3(instanceMatrix)*normal),normalize(-v.xyz)));gl_Position=projectionMatrix*v;}',
  fragmentShader:'varying float f;void main(){float r=pow(1.-f,2.2);gl_FragColor=vec4(mix(vec3(.015,0.,.04),vec3(.8,.4,1.),r),1.);}'}),3);
const SOLID=[links,ices,skulls,rocks,cores];
// ұшқындар: бір нұсқау нысаны қайта қолданылады, кадр сайын ештеңе жасалмайды
const V=[0,0,0],O={v:V,life:.3,s0:.2,s1:.05,c0:0,c1:0,a:1,solid:false,g:0,drag:0};
function mote(type,x,y,z,vx,vy,vz,life,s0,s1,c0,c1=c0,a=1,solid=false){V[0]=vx;V[1]=vy;V[2]=vz;O.life=life;O.s0=s0;O.s1=s1;O.c0=c0;O.c1=c1;O.a=a;O.solid=solid;O.drag=solid?2:0;VX.puff(type,x,y,z,O)}

/* ---------- нысана мен соққы ---------- */
const alive=(G,o)=>o===G.boss?o.state!=='sleep'&&!o.dead&&!o.gone:o.hp>0&&o.state!=='dead'&&o.state!=='hidden'&&o.state!=='spawn'&&o.state!=='exit'&&!o.gone;
function near(G,x,z,max){
  let best=null,bd=max;const L=G.level.enemies,b=G.boss;
  for(let i=0;i<L.length;i++){const o=L[i];if(!alive(G,o))continue;const d=Math.hypot(o.x-x,o.z-z)-o.radius;if(d<bd){bd=d;best=o}}
  if(b&&alive(G,b)&&Math.hypot(b.x-x,b.z-z)-b.radius<bd)best=b;
  return best;
}
// өз ойыншымыз камераның нысанасын (Tab) ескереді, басқа ойыншы — өзіне ең жақынын
const aim=(G,c,max)=>c===G.hero?nearest(G,max):near(G,c.x,c.z,max);
const inside=(G,x,z,r)=>targets(G).filter(o=>Math.hypot(o.x-x,o.z-z)<r+o.radius);
const size=(G,o)=>o===G.boss?o.radius*1.1:o.k.scale;
const chest=(G,o)=>o===G.boss?o.y+o.height*.42:o.y+1.15*o.k.scale;
// жалмауыздың ортасы емес, бізге қараған беті
function surface(G,o,c,out){
  let x=o.x,z=o.z;if(o===G.boss){const d=Math.hypot(c.x-x,c.z-z)||1;x+=(c.x-x)/d*o.radius;z+=(c.z-z)/d*o.radius}
  out.x=x;out.y=chest(G,o);out.z=z;return out;
}
function hit(G,o,n,from,heavy,opt){
  const dx=o.x-from.x,dz=o.z-from.z,l=Math.hypot(dx,dz)||1;
  if(o===G.boss)hurtBoss(G,Math.round(n),heavy,dx/l,dz/l,opt);else hurtEnemy(G,o,Math.round(n),dx/l,dz/l,heavy,opt);
}
const fade=(e,a=6,b=4)=>clamp(Math.min(e.t*a,(e.life-e.t)*b),0,1);
const ahead=(c,d)=>({x:c.x+Math.sin(c.dir)*d,z:c.z+Math.cos(c.dir)*d});

/* ---------- 1. жан сорғыш: нысанадан батырға созылған қанды сәуле ---------- */
const A={x:0,y:0,z:0};
// доға жоғары әрі бүйірге иіледі: батырдың арқасы жаппайды, сәуленің ұзындығы көрінеді
const arcY=(to,t)=>lerp(A.y,to,t)+Math.sin(t*Math.PI)*.9, bow=(t,time)=>Math.sin(t*Math.PI)*(1.7+Math.sin(t*9+time*13)*.3);
function drain(G,e,dt){
  const c=e.c;
  if(!e.o||!alive(G,e.o))e.o=near(G,c.x,c.z,13);
  const o=e.o,f=fade(e,7,5),hy=(c.y||0)+1.6;
  if(!o){if(!e.miss){e.miss=true;e.life=Math.min(e.life,e.t+.4);const p=ahead(c,6);A.x=p.x;A.y=1.2;A.z=p.z}}
  else surface(G,o,c,A);
  if(o&&!e.ghost&&(e.tick-=dt)<=0){
    e.tick+=.25;const boss=o===G.boss,ok=!boss||o.state==='open';hit(G,o,7*e.mul,c,false,{dot:true});
    if(ok&&!G.hero.dead){const h=G.hero;if(h.hp<h.maxHp){h.hp=Math.min(h.maxHp,h.hp+3);FX.text(h.x+rnd(-.5,.5),h.y+2.7,h.z,'+3','good')}}
  }
  const dx=c.x-A.x,dz=c.z-A.z,l=Math.hypot(dx,dz)||1,sx=-dz/l,sz=dx/l,N=12;
  // толқынды жол: алдымен күңгірт астары, үстінен қызыл өзегі
  for(let pass=0;pass<2;pass++){let px=A.x,py=A.y,pz=A.z;
    for(let i=1;i<=N;i++){const t=i/N,w=bow(t,e.t),x=A.x+dx*t+sx*w,y=arcY(hy,t)+Math.cos(t*7+e.t*11)*.16*Math.sin(t*Math.PI),z=A.z+dz*t+sz*w;
      if(pass)beam(px,py,pz,x,y,z,.55,0xff1038,.95*f,e.t*2.4+i*.37);else beam(px,py,pz,x,y,z,.7,0x3a0028,-f,e.t*1.3+i*.21);
      px=x;py=y;pz=z}}
  // жан түйірлері нысанадан батырға қарай ағады: қызылдан жасылға
  for(let i=0;i<7;i++){const t=fr(e.t*1.5+i/7),w=bow(t,e.t);
    bill(GLOW,A.x+dx*t+sx*w,arcY(hy,t),A.z+dz*t+sz*w,.34+.16*Math.sin(t*Math.PI),t<.65?0xff2848:0x40e880,.9*f)}
  const s=o?size(G,o):1;
  bill(SMOKE,A.x,A.y,A.z,1.05*s,0x200028,-.7*f,e.t*2,.4);bill(TWIRL,A.x,A.y,A.z,1.35*s,0xff1840,f,-e.t*8);bill(TWIRL,A.x,A.y,A.z,.9*s,0xff5068,.7*f,-e.t*11+3);
  if(o)flat(RUNE,o.x,o.z,1.9*(o===G.boss?o.radius:1),0xe01840,1.3*f,e.t*2);
  bill(GLOW,c.x,hy+.3,c.z,1.05,0x20c060,.45*f);
}

/* ---------- 2. мұз дауылы: айнала мұз тікендері, ішіндегі жау қатады ---------- */
const ICE=6.5;
function ice(G,e){
  const c=e,t=e.t,grow=Math.min(1,t/.35),f=fade(e,12,2.5);
  flat(SMOKE,c.x,c.z,ICE*1.25*grow,0xcdefff,-.5*f,.4);flat(SMOKE,c.x,c.z,ICE*.85*grow,0xeafaff,-.42*f,2.6);
  flat(RUNE,c.x,c.z,ICE*1.12*grow,0x2888e0,.55*f,t*.5,.09);
  for(const k of e.spikes){
    const up=clamp((t-k.r/ICE*.3)/.14,0,1)*clamp((e.life-t)/.45,0,1);if(!up)continue;
    const x=c.x+Math.sin(k.a)*k.r,z=c.z+Math.cos(k.a)*k.r,low=clamp((Math.hypot(x-camera.position.x,z-camera.position.z)-4)/6,.25,1),h=k.h*up*low;   // камера жақтағылар аласа: көріністі жаппайды
    put(ices,x,heightAt(x,z)+h*.55,z,turn(k.a,.4,k.tilt),h*.85,h,h*.85);
  }
  for(const v of e.frozen){
    const o=v.o;if(v.done)continue;
    if(t>=v.t||o.hp<=0||o.state==='dead'){v.done=true;VX.sparks(o.x,o.y+1.1,o.z,14,0xffffff,0x7ad0ff,0,.4,0,1,7,.2);continue}
    const s=size(G,o),g=Math.min(1,t*6),r=o.radius*.95;
    for(let i=0;i<5;i++){const a=i*TAU/5+v.ph,h=(i%2?.62:.95)*s*g;put(ices,o.x+Math.sin(a)*r,o.y+h*.7,o.z+Math.cos(a)*r,turn(a,.22),h*.8,h,h*.8)}
    put(ices,o.x,o.y+1.9*o.k.scale,o.z,turn(t*1.5),.45*s*g);
    bill(GLOW,o.x,o.y+1.1*s,o.z,1.25*s,0x50b8ff,.5*g,0,.3);flat(LIGHT,o.x,o.z,1.3*s,0x80d8ff,.8*g,v.ph);
  }
  if(t<1)for(let i=0;i<3;i++){const a=rnd(0,TAU),r=rnd(1,ICE)*grow;mote(VX.GLOW,c.x+Math.sin(a)*r,rnd(.3,2.4),c.z+Math.cos(a)*r,Math.cos(a)*6,rnd(-.6,.8),-Math.sin(a)*6,.5,rnd(.08,.18),.02,0xffffff,0x9ad8ff)}
}

/* ---------- 3. қараңғылық шынжыры: жерден шыққан шынжырлар ---------- */
function chains(G,e){
  for(const v of e.held){
    if(v.done)continue;const o=v.o,t=e.t;
    if(t>=v.t||o&&(o.hp<=0||o.state==='dead')){v.done=true;VX.sparks(v.x,v.y,v.z,16,0xe8c8ff,0x6a20d0,0,.6,0,1,8,.22);continue}
    const boss=o===G.boss,s=o?size(G,o):1,x=o?o.x:v.px,z=o?o.z:v.pz,gy=heightAt(x,z),body=(o?o.y:0)+.95*s,g=Math.min(1,t/.25),f=Math.min(1,t*6,(v.t-t)*4),R=(o?o.radius:.6)+1.15;
    flat(SMOKE,x,z,(R+.5)*g,0x0c0016,-.95*f,t*.7);flat(TWIRL,x,z,R*1.15*g,0x9a40ff,1.4*f,-t*3);flat(TWIRL,x,z,R*g,0xc080ff,1*f,-t*3+Math.PI,.09);flat(RING,x,z,(R+.25)*g,0x7a28d0,.9*f);
    for(let i=0;i<3;i++){
      const a=v.ph+i*TAU/3,ax=x+Math.sin(a)*R,az=z+Math.cos(a)*R,ex=x-Math.sin(a)*.18*s,ez=z-Math.cos(a)*.18*s,ey=body+(i-1)*.3*s,
        len=Math.hypot(ex-ax,ey-gy,ez-az),n=Math.min(12,Math.ceil(len/.27));
      for(let j=0;j<n*g;j++){const k=(j+.5)/n,sag=Math.sin(k*Math.PI),px=lerp(ax,ex,k)+Math.sin(t*23+j+i)*.02,py=lerp(gy,ey,k)+sag*.35,pz=lerp(az,ez,k);
        D.set(ex-ax,ey-gy+Math.cos(k*Math.PI)*1.1,ez-az).normalize();Q.setFromUnitVectors(UP,D).multiply(Q2.setFromAxisAngle(UP,j%2*Math.PI/2));
        put(links,px,py,pz,Q,boss?2:1.15*Math.sqrt(s))}
      bill(SMOKE,ax,gy+.25,az,.55*s,0x14001e,-.8*f,t*2+i,.3);
    }
    v.x=x;v.y=body;v.z=z;
    bill(GLOW,x,body,z,1.15*s,0x7a28ff,.6*f,0,.3);
    if(Math.random()<.25){const a=rnd(0,TAU);mote(VX.FIRE,x+Math.sin(a)*R*.7,gy+.15,z+Math.cos(a)*R*.7,0,rnd(1,2.4),0,rnd(.4,.8),.28,.6,0x1c0830,0x3a1060,.7,true)}
  }
}

/* ---------- 4. қара құйын: бәрін бір нүктеге сорып, содан жарылады ---------- */
const HOLE=8,BURST=2.2;
function hole(G,e,dt){
  const t=e.t,x=e.x,z=e.z,y=e.y;
  if(t<BURST){
    const g=Math.min(1,t/.3),pre=clamp((t-BURST+.4)/.4,0,1),r=.8*g*(1-pre*.6);
    if(!e.ghost){
      for(const o of G.level.enemies){if(!alive(G,o))continue;const dx=x-o.x,dz=z-o.z,d=Math.hypot(dx,dz);if(d>HOLE||d<.5)continue;
        const k=(o.kind==='brute'?50:85)*Math.min(1,d/2)*dt;afflict(G,o,{hold:.2,vx:dx/d*k,vz:dz/d*k})}
      if((e.tick-=dt)<=0){e.tick+=.4;for(const o of inside(G,x,z,HOLE*.7))hit(G,o,3*e.mul,e,false,{dot:true,push:0})}
    }
    PH.swirl(x,z,6,dt);
    flat(SMOKE,x,z,3.6*g,0x07000e,-.85,-t*2);flat(TWIRL,x,z,5.2*g,0x8028ff,1.2,t*6,.09);flat(TWIRL,x,z,3.4*g,0xff50d8,.9,t*9+2,.1);
    for(let k=0;k<3;k++){const s=fr(t*1.2+k/3);flat(RING,x,z,HOLE*(1-s)+.6,0xa860ff,s*.85*g)}
    bill(LIGHT,x,y,z,r*2.7,0x8a30ff,1.5,t*3,0);bill(GLOW,x,y,z,r*3.2,0x4010a0,.8,0,0);
    put(cores,x,y,z,turn(0),Math.max(.01,r));
    bill(TWIRL,x,y,z,r*2.3,0xd890ff,1.2,t*11,1);bill(TWIRL,x,y,z,r*3.3,0x7040ff,1,t*7+2.5,1);
    for(let i=0;i<30;i++){const s=fr(t*.95+i*.618),rr=(HOLE-1)*(1-s)*g+r*.6,a=i*2.4+t*3+s*4.5;
      bill(STAR,x+Math.sin(a)*rr,lerp(.25+(i%5)*.3,y,s*s),z+Math.cos(a)*rr,.18+.24*s,i%3?0xc890ff:0xff80e8,Math.min(1,s*2.5),a)}
    return;
  }
  if(!e.burst){
    e.burst=true;
    VX.boom(x,y,z,3,0xe8b0ff,0x2c0c64,.6);VX.shock(x,z,8,0xffffff,0x8a30ff,.55);VX.flash(x,y+.5,z,0xa060ff,170,.55);VX.sparks(x,y,z,34,0xffffff,0x9a40ff,0,.3,0,1,15,.24);
    if(!e.ghost){shake(.6);FX.hitstop=.08}sfx('bossfall',{x,z});PH.blast(x,z,7,11,e.ghost?0:2.5);
    if(!e.ghost)for(const o of inside(G,x,z,5.5))hit(G,o,(o===G.boss?45:36)*e.mul,e,true);
  }
  const k=(t-BURST)/(e.life-BURST);
  flat(SCORCH,x,z,3.4,0x10001c,-.8*(1-k),1);flat(RING,x,z,2+k*7,0xc080ff,1.2*(1-k));bill(GLOW,x,y,z,4*(1-k)+.5,0x8a30ff,.8*(1-k)**2);
}

/* ---------- 5. аруақтар: үш бас сүйек айналып жүріп, жақын жауға атылады ---------- */
const B={x:0,y:0,z:0};
function spirits(G,e,dt){
  const c=e.c,cy=c.y||0,end=clamp((e.life-e.t)/.5,0,1),born=Math.min(1,e.t/.35);
  flat(RUNE,c.x,c.z,2.4*born,0x30e8a0,.28*end,e.t*.9);
  for(let i=0;i<3;i++){
    const s=e.skull[i],a=e.t*2.3+i*TAU/3,ox=c.x+Math.sin(a)*1.85*born,oz=c.z+Math.cos(a)*1.85*born,oy=cy+2+Math.sin(e.t*3+i*2)*.22;
    if(s.state===0){
      const k=1-Math.exp(-14*dt);s.x+=(ox-s.x)*k;s.y+=(oy-s.y)*k;s.z+=(oz-s.z)*k;
      if((s.cool-=dt)<=0&&end>.5){s.o=near(G,c.x,c.z,9);if(s.o){s.state=1;s.k=0;s.fx=s.x;s.fy=s.y;s.fz=s.z;sfx('dash',{x:s.x,z:s.z,vol:.5,rate:1.5})}else s.cool=.2}
    }else if(s.state===1){
      if(!alive(G,s.o)){s.state=2;s.k=0;s.fx=s.x;s.fy=s.y;s.fz=s.z}
      else{surface(G,s.o,s,B);s.k=Math.min(1,s.k+dt/.26);const q=s.k*s.k;s.x=lerp(s.fx,B.x,q);s.z=lerp(s.fz,B.z,q);s.y=lerp(s.fy,B.y,q)+Math.sin(s.k*Math.PI)*.8;
        if(s.k>=1){
          if(!e.ghost)hit(G,s.o,(s.o===G.boss?6:7)*e.mul,c,false,{push:.4});
          VX.sparks(s.x,s.y,s.z,12,0xeafff4,0x20d090,0,.3,0,1,7,.18);mote(VX.GLOW,s.x,s.y,s.z,0,0,0,.2,1.5,.3,0x70ffc0);
          s.state=2;s.k=0;s.fx=s.x;s.fy=s.y;s.fz=s.z}}
    }else{s.k=Math.min(1,s.k+dt/.32);const q=s.k*(2-s.k);s.x=lerp(s.fx,ox,q);s.y=lerp(s.fy,oy,q);s.z=lerp(s.fz,oz,q);if(s.k>=1){s.state=0;s.cool=rnd(.9,1.3)}}
    // әрқашан камераға қарайды: артынан ақ шар болып көрінбей, бас сүйек екені анық тұрады
    const yaw=Math.atan2(camera.position.x-s.x,camera.position.z-s.z)+Math.sin(e.t*2.2+i)*.35,size=.95*born*end;if(size<.02)continue;
    bill(SMOKE,s.x,s.y,s.z,1.1*size,0x04241a,-.7*end,e.t*2+i,0);bill(GLOW,s.x,s.y,s.z,1.6*size,0x20e8a0,.75*end,0,0);
    put(skulls,s.x,s.y,s.z,turn(yaw,-.18,Math.sin(e.t*4+i)*.12),size);
    const sn=Math.sin(yaw),cs=Math.cos(yaw);
    for(let k=-1;k<=1;k+=2)bill(GLOW,s.x+(cs*.115*k+sn*.34)*size,s.y+(.02+.06)*size,s.z+(-sn*.115*k+cs*.34)*size,.2*size,0x80ffd0,1.6*end,0,.3);
    if(Math.random()<dt*26)mote(VX.GLOW,s.x+rnd(-.12,.12),s.y-.2,s.z+rnd(-.12,.12),0,rnd(-.2,.6),0,rnd(.3,.5),.3*size,.03,0x70ffc0,0x0a6040,.8);
  }
}

/* ---------- 6. аспан тасы: жерде белгі, көктен отты тас, жарылыс ---------- */
const FALL=.95,T={x:0,y:0,z:0};
// тастың жолы: соңына қарай үдейді
function path(e,q){const k=q*(.45+.55*q);T.x=lerp(e.sx,e.x,k);T.y=lerp(e.sy,e.y,k);T.z=lerp(e.sz,e.z,k);return T}
function meteor(G,e){
  const t=e.t,x=e.x,z=e.z;
  if(t<FALL){
    const k=t/FALL,w=1+Math.sin(t*22)*.04;
    flat(SMOKE,x,z,4.4,0x1a0600,-.45*k,t);flat(RUNE,x,z,4.6*w,0xff6a18,1.3*Math.min(1,t*7),t*2.4,.09);flat(RING,x,z,5.2,0xffb040,.9*Math.min(1,t*7));flat(GLOW,x,z,5*k,0xff3a08,.7,0,.1);
    for(let j=12;j>0;j--){const q=k-j*.028;if(q<0)continue;const u=j/12,p=path(e,q);
      if(j>5)bill(SMOKE,p.x,p.y+.2,p.z,1+u*1.6,0x1c100c,-.65*(1-u)-.15,j*1.7+t*3,0);
      else bill(FLAME,p.x,p.y,p.z,3.1-u*2,j>2?0xff4a08:0xffb030,1.6-u,j*2.1+t*11,0)}
    const p=path(e,k),rx=p.x,ry=p.y,rz=p.z;
    bill(GLOW,rx,ry,rz,4.5,0xff6a18,.85,0,0);put(rocks,rx,ry,rz,turn(t*5,t*7),.95);bill(FLAME,rx,ry,rz,2.4,0xffc050,1.2,-t*13,1.2);bill(FLAME,rx,ry-.2,rz,2,0xff6010,1,t*9,1.3);
    mote(VX.SPARK,rx,ry,rz,rnd(-5,5),rnd(-2,6),rnd(-5,5),.35,.2,.02,0xfff0b0,0xff4a10);mote(VX.FIRE,rx+rnd(-.5,.5),ry+rnd(-.5,.5),rz+rnd(-.5,.5),0,1,0,.45,.7,.15,0xffc040,0xc02808,.8);
    return;
  }
  if(!e.burst){
    e.burst=true;
    VX.boom(x,e.y,z,3.6);VX.shock(x,z,8,0xfff0c0,0xff5a20,.55);VX.flash(x,e.y+1,z,0xff8a30,220,.6);VX.sparks(x,e.y,z,34,0xfff0b0,0xff4a10,0,.8,0,1,15,.26);VX.dust(x,z,18,9,0x8a6a54,1.1);VX.flames(x,e.y,z,2);
    PH.debris(x,e.y+.4,z,9,['chunk'],[0x5a3c30,0x2e201a,0x8a5a3a],0,0,7,8);PH.blast(x,z,6,13,e.ghost?0:3);
    if(!e.ghost){shake(.95);FX.hitstop=.11}sfx('rock',{x,z});sfx('fireHit',{x,z});
    if(!e.ghost)for(const o of inside(G,x,z,5)){const d=Math.hypot(o.x-x,o.z-z);hit(G,o,(o===G.boss?70:d<2.8?60:38)*e.mul,e,true)}
  }
  const s=t-FALL,k=s/(e.life-FALL);
  flat(SCORCH,x,z,4.2,0x0a0402,-.9*Math.min(1,(1-k)*2),2.1,.05);flat(SCORCH,x,z,3,0xff5a10,1.4*clamp(1-s/1.2,0,1),2.1,.08);
  if(s<.3)bill(LIGHT,x,e.y+.6,z,2+s*14,0xffa040,1.2*(1-s/.3),s*3);
  if(!e.air&&s<1.5)put(rocks,x,heightAt(x,z)+.35-Math.max(0,s-.8)*1.6,z,turn(e.spin,.5),1.05);
  if(s<1.2&&Math.random()<.5)mote(VX.FIRE,x+rnd(-1.6,1.6),.3,z+rnd(-1.6,1.6),0,rnd(1,2.5),0,.6,.6,.1,0xffa030,0x801808,.8);
}

/* ---------- сиқырлар кестесі ---------- */
const live=[];
// ghost — басқа ойыншының сиқыры: тек көрініс, зиян да, ем де жоқ
function add(run,life,o){live.push(Object.assign({run,t:0,life,tick:0},o));return live[live.length-1]}
export const MAGIC={
  drain:{name:'Жан сорғыш',cost:30,need:0,key:'5',clip:'Spellcast_Shoot',sfx:'magic',
    icon:'M12 22C5 16 2 12 2 8a5 5 0 0 1 10-1.500A5 5 0 0 1 22 8c0 4-3 8-10 14ZM6 10.500v3h5v3.500l7-5-7-5v3.500Z',
    cast(G,c,mul,{ghost}={}){add(drain,1.55,{c,mul,ghost,o:aim(G,c,14),tick:.05})}},
  ice:{name:'Мұз дауылы',cost:35,need:0,key:'6',clip:'Spellcast_Raise',sfx:'wind',
    icon:'M11 2h2v5l3-2.500 1.300 1.500L13 9.600v.7l4.500-2.600.9-3.900 2 .5-.6 2.800 2.200-1.300 1 1.700-2.200 1.300 2.700.8-.6 1.900-3.800-1.100L14.600 12l4.500 2.600 3.800-1.100.6 1.900-2.700.8 2.200 1.300-1 1.700-2.200-1.300.6 2.800-2 .5-.9-3.900-4.500-2.600v.7l4.300 3.600-1.300 1.500-3-2.500v5h-2v-5l-3 2.500L6.700 18.500l4.300-3.600v-.7l-4.500 2.600-.9 3.900-2-.5.6-2.800L2 18.700 1 17l2.200-1.300-2.700-.8.600-1.900 3.800 1.100L9.400 12 4.900 9.400l-3.800 1.100-.6-1.900 2.7-.8L1 6.500l1-1.700 2.200 1.300-.6-2.800 2-.5.900 3.900L11 9.300v-.7L6.700 5 8 3.500 11 6Z',
    cast(G,c,mul,{ghost}={}){
      const found=inside(G,c.x,c.z,ICE);
      if(!ghost)for(const o of found){if(o===G.boss)hit(G,o,16*mul,c,false);else{hit(G,o,10*mul,c,false,{push:0});afflict(G,o,{hold:2.8})}}
      const spikes=[];for(let i=0;i<34;i++){const out=i<24;spikes.push({a:(out?i/24:(i-24)/10+.05)*TAU+rnd(-.08,.08),r:(out?ICE-.5:3)+rnd(-.35,.35),h:(out?rnd(.55,1.05):rnd(.3,.55)),tilt:rnd(-.2,.2)})}
      add(ice,3.2,{x:c.x,z:c.z,spikes,frozen:found.filter(o=>o!==G.boss).map(o=>({o,t:o.kind==='brute'?1.7:2.8,ph:rnd(0,TAU),done:false}))});
      VX.shock(c.x,c.z,ICE,0x5ab8f0,0x1850a0,.45);VX.flash(c.x,2.5,c.z,0x9ad8ff,40,.45);if(!ghost)shake(.35);
    }},
  chains:{name:'Қараңғылық шынжыры',cost:30,need:1,key:'7',clip:'Spellcast_Raise',sfx:'spawn',
    icon:'M8 2a5 5 0 0 1 5 5v3h-3V7a2 2 0 0 0-4 0v5a2 2 0 0 0 3 1.700V17a5 5 0 0 1-6-5V7a5 5 0 0 1 5-5Zm8 20a5 5 0 0 1-5-5v-3h3v3a2 2 0 0 0 4 0v-5a2 2 0 0 0-3-1.700V7a5 5 0 0 1 6 5v5a5 5 0 0 1-5 5Z',
    cast(G,c,mul,{ghost}={}){
      const all=inside(G,c.x,c.z,14).sort((a,b)=>(a===G.boss)-(b===G.boss)||Math.hypot(a.x-c.x,a.z-c.z)-Math.hypot(b.x-c.x,b.z-c.z)).slice(0,4);
      const held=all.map(o=>({o,t:o===G.boss?.9:o.kind==='brute'?2.4:4,ph:rnd(0,TAU),done:false,x:o.x,y:1,z:o.z}));
      if(!all.length){const p=ahead(c,6);held.push({o:null,t:1,ph:0,done:false,px:p.x,pz:p.z,x:p.x,y:1,z:p.z})}
      if(!ghost)for(const o of all){if(o===G.boss)hit(G,o,24*mul,c,false);else{hit(G,o,12*mul,c,false,{push:0});afflict(G,o,{hold:4})}}
      for(const o of all){VX.dust(o.x,o.z,6,2.5,0x4a2a70);sfx('hitmetal',{x:o.x,z:o.z,rate:.7})}
      add(chains,4.1,{held});VX.flash(c.x,2,c.z,0x8a40ff,70,.5);
    }},
  hole:{name:'Қара құйын',cost:55,need:2,key:'8',clip:'Spellcast_Raise',sfx:'boss',
    icon:'M12 7.500a4.500 4.500 0 1 1 0 9 4.500 4.500 0 0 1 0-9ZM12 1c6.500 0 11 4.500 11 10.500h-3.500C19.500 7 16 4.500 12 4.500ZM12 23C5.500 23 1 18.500 1 12.500h3.500C4.500 17 8 19.500 12 19.500Z',
    cast(G,c,mul,{ghost}={}){
      const o=aim(G,c,15),p=o?{x:o.x,z:o.z}:ahead(c,7);
      if(o&&o===G.boss){const d=Math.hypot(c.x-o.x,c.z-o.z)||1;p.x+=(c.x-o.x)/d*(o.radius+.8);p.z+=(c.z-o.z)/d*(o.radius+.8)}
      add(hole,BURST+.8,{x:p.x,y:heightAt(p.x,p.z)+(o===G.boss?2.4:1.7),z:p.z,mul,ghost,burst:false,tick:.2});
      VX.shock(p.x,p.z,6,0xe0c0ff,0x6018c0,.45);
    }},
  spirits:{name:'Аруақтар',cost:45,need:3,key:'9',clip:'Spellcast_Raise',sfx:'spawn',
    icon:'M12 2a9 8.500 0 0 0-9 8.500c0 3 1.500 5 3.500 6V20h3v2h2v-2h1v2h2v-2h3v-3.500c2-1 3.500-3 3.500-6A9 8.500 0 0 0 12 2ZM8.500 9a2.200 2.200 0 1 1 0 4.400 2.200 2.200 0 0 1 0-4.400Zm7 0a2.200 2.200 0 1 1 0 4.400 2.200 2.200 0 0 1 0-4.400Z',
    cast(G,c,mul,{ghost}={}){
      const old=live.find(e=>e.run===spirits&&(ghost?e.ghost&&e.c===c:!e.ghost));
      if(old){old.t=.35;old.c=c;old.mul=mul}
      else add(spirits,10,{c,mul,ghost,skull:[0,1,2].map(i=>({x:c.x,y:(c.y||0)+1.4,z:c.z,fx:0,fy:0,fz:0,k:0,state:0,cool:.6+i*.4,o:null}))});
      VX.shock(c.x,c.z,3.5,0xd0ffe8,0x20c080,.5);VX.flash(c.x,2.5,c.z,0x40ffb0,70,.6);
    }},
  meteor:{name:'Аспан тасы',cost:70,need:4,key:'0',clip:'Spellcast_Raise',sfx:'fire',
    icon:'M9 9.500a6.500 6.500 0 1 1 0 13 6.500 6.500 0 0 1 0-13ZM22 2l-9 5.500 3.500 1ZM22.500 8.500 17 11.500l1.500 2.500ZM15.500 1.500 10.500 7.500l3-.500Z',
    cast(G,c,mul,{ghost}={}){
      const o=aim(G,c,20),p={x:0,y:0,z:0};
      if(o)surface(G,o,c,p);else Object.assign(p,ahead(c,9));
      const air=o===G.boss;if(!air)p.y=heightAt(p.x,p.z)+.7;
      const d=Math.hypot(p.x-c.x,p.z-c.z)||1,fx=(p.x-c.x)/d,fz=(p.z-c.z)/d;
      // тас алыстан, сәл оң жақтан түседі: камераға ұшу жолы түгел көрінеді
      add(meteor,FALL+2.2,{x:p.x,y:p.y,z:p.z,sx:p.x+fx*6-fz*7,sy:p.y+10,sz:p.z+fz*6+fx*7,mul,ghost,air,burst:false,spin:rnd(0,TAU)});
    }}};
window.MAGIC=MAGIC;

export function updateMagic(G,dt){
  qn=0;for(const m of SOLID)m.count=0;
  // батыр не жалмауыз құласа, созылып тұрған сиқыр тез бітеді: марапат терезесінде қатып қалмайды
  const over=G.hero.dead?.5:G.boss.dead?1.2:0;
  for(let i=0;i<live.length;i++){const e=live[i];e.t+=dt;if(over)e.life=Math.min(e.life,e.t-dt+over);
    if(e.t>=e.life){live.splice(i--,1);continue}e.run(G,e,dt)}
  flush();
}
function flush(){
  qg.instanceCount=qn;if(quads.visible=qn>0){qA.needsUpdate=qB.needsUpdate=qC.needsUpdate=qD.needsUpdate=true}
  for(const m of SOLID)if(m.visible=m.count>0)m.instanceMatrix.needsUpdate=true;
}
export function clearMagic(G){live.length=0;qn=0;for(const m of SOLID)m.count=0;flush()}
