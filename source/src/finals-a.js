// finals-a.js: ақырғы босстар. FINALS[кілт]=()=>актёр (cast.js ішіндегі makeDragon интерфейсі)
// Құрылымы: бір қаңқа (Rig), бір торға жиналған қатты бөліктер + шыны + жарық қабаты: босс 2-3 салу шақыруы ғана.
// make() жалпы қозғалысты (жеті мойын, күйлер, аяқ басу, соққы) есептейді, әр босс тек пішіні мен дене қимылын береді
import {THREE,clamp,lerp,scene,bossSkin} from './core.js';
import {theme} from './themes.js';
import {tube,xform} from './cast.js';
const V3=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), C=h=>new THREE.Color(h), {sin,cos,PI,abs,min,max,hypot}=Math, TAU=PI*2;
// жарқырайтын түс: ең ашық арнасы 1-ден асады, шейдер соны өзі жанып тұрған жарық деп таниды
const glow=(h,k=1.7)=>{const c=C(h);return c.multiplyScalar(k/max(c.r,c.g,c.b))};
const E1=new THREE.Euler(),Q1=new THREE.Quaternion(),S1=V3(1,1,1),va=V3(),vb=V3(),vc=V3(),vd=V3(),UP=V3(0,1,0);

/* ---------- пішіндер ---------- */
const hash=(x,y,z)=>{const s=sin(x*127.1+y*311.7+z*74.7)*43758.5453;return s-Math.floor(s)};
function noise(x,y,z){const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z),f=t=>t*t*(3-2*t),a=f(x-X),b=f(y-Y),c=f(z-Z),h=(i,j,k)=>hash(X+i,Y+j,Z+k);
  return lerp(lerp(lerp(h(0,0,0),h(1,0,0),a),lerp(h(0,1,0),h(1,1,0),a),b),lerp(lerp(h(0,0,1),h(1,0,1),a),lerp(h(0,1,1),h(1,1,1),a),b),c)}
const geoOf=(P,I)=>{let g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));if(I){g.setIndex(I);g=g.toNonIndexed()}g.computeVertexNormals();return g};
const flat=g=>{g=g.index?g.toNonIndexed():g;g.computeVertexNormals();return g};
// төбелерін өзгерту: f(v) орнында түрлендіреді
const warp=(g,f,smooth)=>{const p=g.attributes.position,v=V3();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);f(v);p.setXYZ(i,v.x,v.y,v.z)}if(smooth!==1)g.computeVertexNormals();return g};
const ball=(r,w=12,h=9)=>new THREE.SphereGeometry(r,w,h), cone=(r,h,n=7)=>new THREE.ConeGeometry(r,h,n), cyl=(a,b,h,n=12,open=false)=>new THREE.CylinderGeometry(a,b,h,n,1,open);
const lathe=(p,n=20)=>new THREE.LatheGeometry(p.map(q=>new THREE.Vector2(q[0],q[1])),n), ring=(R,r,n=32,k=8,arc=TAU)=>new THREE.TorusGeometry(R,r,k,n,arc);
// жиегі қиылған қорап
function cbox(w,h,d,c=.08){
  w/=2;h/=2;d/=2;const P=[],q=(x,y,z,a)=>a===0?[x*w,y*(h-c),z*(d-c)]:a===1?[x*(w-c),y*h,z*(d-c)]:[x*(w-c),y*(h-c),z*d],o=[-1,1];
  const tri=(a,b,e)=>{const nx=(b[1]-a[1])*(e[2]-a[2])-(b[2]-a[2])*(e[1]-a[1]),ny=(b[2]-a[2])*(e[0]-a[0])-(b[0]-a[0])*(e[2]-a[2]),nz=(b[0]-a[0])*(e[1]-a[1])-(b[1]-a[1])*(e[0]-a[0]);
    P.push(...a,...(nx*(a[0]+b[0]+e[0])+ny*(a[1]+b[1]+e[1])+nz*(a[2]+b[2]+e[2])>0?[...b,...e]:[...e,...b]))}, quad=(a,b,e,f)=>{tri(a,b,e);tri(a,e,f)};
  for(const s of o){quad(q(s,-1,-1,0),q(s,1,-1,0),q(s,1,1,0),q(s,-1,1,0));quad(q(-1,s,-1,1),q(1,s,-1,1),q(1,s,1,1),q(-1,s,1,1));quad(q(-1,-1,s,2),q(1,-1,s,2),q(1,1,s,2),q(-1,1,s,2));
    for(const t of o){quad(q(s,t,-1,0),q(s,t,1,0),q(s,t,1,1),q(s,t,-1,1));quad(q(s,-1,t,0),q(s,1,t,0),q(s,1,t,2),q(s,-1,t,2));quad(q(-1,s,t,1),q(1,s,t,1),q(1,s,t,2),q(-1,s,t,2));for(const u of o)tri(q(s,t,u,0),q(s,t,u,1),q(s,t,u,2))}}
  return geoOf(P)}
// жазық контурдан (сағат тіліне қарсы) қалың тақта, жиегі қиық
function plate(out,d,b=.05){
  const n=out.length,P=[],ins=out.map((p,i)=>{const a=out[(i+n-1)%n],c=out[(i+1)%n];let x1=p[0]-a[0],y1=p[1]-a[1],x2=c[0]-p[0],y2=c[1]-p[1];const l1=hypot(x1,y1),l2=hypot(x2,y2);x1/=l1;y1/=l1;x2/=l2;y2/=l2;
    const nx=-(y1+y2),ny=x1+x2,k=max(.35,(nx*nx+ny*ny)/2);return [p[0]+nx/k*b,p[1]+ny/k*b]});
  const tri=THREE.ShapeUtils.triangulateShape(ins.map(p=>new THREE.Vector2(p[0],p[1])),[]),z=d/2,q=(a,b,c,e)=>P.push(...a,...b,...c,...a,...c,...e);
  for(const [i,j,k] of tri){P.push(...ins[i],z,...ins[j],z,...ins[k],z,...ins[i],-z,...ins[k],-z,...ins[j],-z)}
  for(let i=0;i<n;i++){const j=(i+1)%n,e=max(.001,z-b);q([...out[i],e],[...out[j],e],[...ins[j],z],[...ins[i],z]);q([...out[i],-e],[...out[j],-e],[...out[j],e],[...out[i],e]);q([...ins[i],-z],[...ins[j],-z],[...out[j],-e],[...out[i],-e])}
  return geoOf(P)}
// XY жазықтығындағы сызық: цифр мен таңбаларға; w — ені, d — қалыңдығы
function stroke(pts,w,d,{closed=false,b=.03}={}){
  const n=pts.length,W=w/2,D=d/2,sec=[[W,D-b],[W-b,D],[b-W,D],[-W,D-b],[-W,b-D],[b-W,-D],[W-b,-D],[W,b-D]],R=[],P=[],q=(a,b,c,e)=>P.push(...a,...b,...c,...a,...c,...e);
  for(let i=0;i<n;i++){const p=pts[i],a=pts[closed?(i+n-1)%n:max(0,i-1)],c=pts[closed?(i+1)%n:min(n-1,i+1)];let x1=p[0]-a[0],y1=p[1]-a[1],x2=c[0]-p[0],y2=c[1]-p[1];const l1=hypot(x1,y1)||1,l2=hypot(x2,y2)||1;x1/=l1;y1/=l1;x2/=l2;y2/=l2;if(p===a){x1=x2;y1=y2}if(p===c){x2=x1;y2=y1}
    const nx=-(y1+y2),ny=x1+x2,k=max(.5,(nx*nx+ny*ny)/2);R.push(sec.map(s=>[p[0]+nx/k*s[0],p[1]+ny/k*s[0],s[1]]))}
  for(let i=0;i<(closed?n:n-1);i++){const A=R[i],B=R[(i+1)%n];for(let j=0;j<8;j++){const k=(j+1)%8;q(A[j],A[k],B[k],B[j])}}
  if(!closed)for(let j=1;j<7;j++){P.push(...R[0][0],...R[0][j+1],...R[0][j],...R[n-1][0],...R[n-1][j],...R[n-1][j+1])}
  return geoOf(P)}
const arcPts=(x,y,rx,ry,a0,a1,n)=>Array.from({length:n+1},(_,i)=>{const a=a0+(a1-a0)*i/n;return [x+cos(a)*rx,y+sin(a)*ry]});
// сфералық сауыт тақтасы: осі +Z, t — полярлық бұрыш, p — айналым бұрышы
function shell(t0,t1,p0,p1,R,th,nt=3,np=5,b=.04){
  const P=[],pt=(i,j,o)=>{const e=o===2?0:o===1?b*.35:b,t=lerp(t0+e,t1-e,i/nt),k=e/max(.25,sin(t)),p=lerp(p0+k,p1-k,j/np),r=o===2?R:o===1?R+th*.72:R+th;return [sin(t)*cos(p)*r,sin(t)*sin(p)*r,cos(t)*r]},q=(a,b,c,e)=>P.push(...a,...b,...c,...a,...c,...e);
  for(let i=0;i<nt;i++)for(let j=0;j<np;j++)q(pt(i,j,0),pt(i+1,j,0),pt(i+1,j+1,0),pt(i,j+1,0));
  for(const [a,c] of [[2,1],[1,0]]){for(let i=0;i<nt;i++){q(pt(i,0,a),pt(i+1,0,a),pt(i+1,0,c),pt(i,0,c));q(pt(i+1,np,a),pt(i,np,a),pt(i,np,c),pt(i+1,np,c))}for(let j=0;j<np;j++){q(pt(0,j+1,a),pt(0,j,a),pt(0,j,c),pt(0,j+1,c));q(pt(nt,j,a),pt(nt,j+1,a),pt(nt,j+1,c),pt(nt,j,c))}}
  return geoOf(P)}
// қашалған тас: шар жазықтықтармен кесіледі
function chisel(g,N){return warp(g,v=>{for(const n of N){const d=v.x*n[0]+v.y*n[1]+v.z*n[2]-n[3];if(d>0){v.x-=n[0]*d;v.y-=n[1]*d;v.z-=n[2]*d}}})}
function rock(r,seed,s=[1,1,1],cuts=9,det=3){
  const N=[];for(let i=0;i<cuts;i++){const y=1-2*(i+.5)/cuts,a=i*2.4+hash(seed,i,1)*2.2,q=Math.sqrt(1-y*y);N.push([cos(a)*q,y,sin(a)*q,.66+hash(seed,i,2)*.2])}
  return warp(new THREE.IcosahedronGeometry(1,det),v=>{for(const n of N){const d=v.x*n[0]+v.y*n[1]+v.z*n[2]-n[3];if(d>0){v.x-=n[0]*d;v.y-=n[1]*d;v.z-=n[2]*d}}const k=r*(1+(noise(v.x*3+seed,v.y*3,v.z*3)-.5)*.16);v.x*=k*s[0];v.y*=k*s[1];v.z*=k*s[2]})}
// a-дан b-ға сырық; Y осі dir бағытына қаратылған матрица
const along=(p,dir,s=1)=>new THREE.Matrix4().compose(V3(...p),new THREE.Quaternion().setFromUnitVectors(UP,V3(...dir).normalize()),Array.isArray(s)?V3(...s):V3(s,s,s));
const fib=(i,n)=>{const y=1-2*(i+.5)/n,q=Math.sqrt(1-y*y),a=i*2.39996;return [cos(a)*q,y,sin(a)*q]};
// бір нүктедегі нормальдарды біріктіріп, бетті тегістейді
function smooth(g){const p=g.attributes.position,n=g.attributes.normal,m=new Map(),K=i=>Math.round(p.getX(i)*500)+','+Math.round(p.getY(i)*500)+','+Math.round(p.getZ(i)*500);
  for(let i=0;i<p.count;i++){const k=K(i),v=m.get(k)||V3();v.x+=n.getX(i);v.y+=n.getY(i);v.z+=n.getZ(i);m.set(k,v)}for(let i=0;i<p.count;i++){const v=m.get(K(i)),l=v.length()||1;n.setXYZ(i,v.x/l,v.y/l,v.z/l)}return g}
// цифрлар: 0–9 сызықпен
const LOOP=n=>Array.from({length:n},(_,i)=>{const t=i/n*TAU,d=1+sin(t)**2;return [cos(t)/d,sin(t)*cos(t)/d]});
const DIG=[[...arcPts(0,.17,.2,.17,0,PI,6),...arcPts(0,-.17,.2,.17,PI,TAU,6)],[[-.17,.2],[.02,.36],[.02,-.34]],[...arcPts(0,.17,.2,.18,PI*.95,-PI*.18,6),[-.18,-.33],[.22,-.33]],[...arcPts(-.02,.17,.19,.17,PI*.85,-PI*.42,6),...arcPts(-.02,-.16,.21,.19,PI*.42,-PI*.85,7)],
  [[.09,-.36],[.09,.34],[-.22,-.12],[.24,-.12]],[[.19,.34],[-.15,.34],[-.17,.05],...arcPts(-.01,-.13,.2,.21,PI*.55,-PI*.8,7)],[[.13,.36],[-.13,.1],...arcPts(0,-.15,.19,.2,PI*.88,PI*2.7,10)],[[-.2,.33],[.2,.33],[-.06,-.36]],LOOP(18).map(p=>[p[1]*.5,p[0]*.36]),[[-.13,-.36],[.13,-.1],...arcPts(0,.15,.19,.2,-PI*.12,PI*1.7,10)]];
const digit=(n,w=.13,d=.1)=>stroke(DIG[n],w,d,{closed:n===0||n===8});
// бірдей төбелерді біріктіру (хэш кестесі): видеокарта төбені екі рет санамайды
function weld(q){
  const n=q.p.length/3,S=1<<Math.ceil(Math.log2(n*2)),T=new Int32Array(S).fill(-1),I=new Uint32Array(n),W=[[q.p,3,900],[q.n,3,60],[q.c,3,120],[q.k,4,1],[q.w,4,200],[q.a,2,100]],K=new Int32Array(n*19),keep=[];
  for(let i=0;i<n;i++){let h=17,o=i*19,c=0;for(const [a,s,m] of W)for(let j=0;j<s;j++){const v=Math.round(a[i*s+j]*m);K[o+c++]=v;h=Math.imul(h^v,16777619)}h=(h^h>>>15)&S-1;
    for(;;){const e=T[h];if(e<0){T[h]=keep.length;I[i]=keep.length;keep.push(i);break}const b=keep[e]*19;let same=true;for(let j=0;j<19;j++)if(K[o+j]!==K[b+j]){same=false;break}if(same){I[i]=e;break}h=h+1&S-1}}
  for(const [a,s] of W){keep.forEach((v,i)=>{for(let j=0;j<s;j++)a[i*s+j]=a[v*s+j]});a.length=keep.length*s}return I}

/* ---------- қаңқа: әр буын қатты бөлік, мойын кадрлары арасында төбелер жұмсақ араласады ---------- */
class Rig{
  constructor(){this.b=[];this.L=[0,1,2].map(()=>({p:[],n:[],c:[],k:[],w:[],a:[]}));this.nk=[]}
  bone(up=null,x=0,y=0,z=0,free=false){const b={i:this.b.length,up,free,late:!!up?.late,p:V3(x,y,z),r:new THREE.Euler(),s:V3(1,1,1),matrixWorld:new THREE.Matrix4()};this.b.push(b);return b}
  // жеті мойын: N бөлік, бас буыны
  necks(N){this.N=N;for(let k=0;k<7;k++){const f=[];for(let i=0;i<=N;i++)f.push(this.bone(null,0,0,0,true));const h=this.bone(null,0,0,0,true);h.late=true;this.nk.push({f,h})}return this.nk}
  // o: m матрица, g жылтырлығы, w тірі дірілі, L қабаты (0 қатты, 1 шыны, 2 жарық), ao астының көлеңкесі
  add(bone,g,col,{m=null,g:gl=0,w=0,L=0,ao=.3,b2=null}={}){
    const q=this.L[L],p=g.attributes.position,n=g.attributes.normal,c=g.attributes.color,id=g.index,nm=new THREE.Matrix3(),fl=m&&m.determinant()<0,cnt=id?id.count:p.count,co=new THREE.Color(),fn=typeof col==='function';if(m)nm.getNormalMatrix(m);
    let lo=1e9,hi=-1e9;for(let i=0;i<p.count;i++){va.fromBufferAttribute(p,i);if(m)va.applyMatrix4(m);lo=min(lo,va.y);hi=max(hi,va.y)}
    for(let t=0;t<cnt;t++){const e=fl?t-t%3+(2-t%3):t,i=id?id.getX(e):e;va.fromBufferAttribute(p,i);vb.fromBufferAttribute(n,i);if(m){va.applyMatrix4(m);vb.applyMatrix3(nm).normalize()}
      if(fn)col(co,va,vb);else if(col)co.copy(col);else co.fromBufferAttribute(c,i);if(ao&&max(co.r,co.g,co.b)<=1)co.multiplyScalar(1-ao+ao*(va.y-lo)/(hi-lo+1e-6));
      q.p.push(va.x,va.y,va.z);q.n.push(vb.x,vb.y,vb.z);q.c.push(co.r,co.g,co.b);q.k.push(bone.i,0,0,0);q.w.push(1,0,0,0);q.a.push(gl,w)}
    return this}
  // мойын бойымен түтік: r(u), off(u)->[x,y] осьтен ауытқуы, col(u,j)
  neck(f,r,col,{segs=9,rings=0,off=null,g=0,L=0,u0=0,u1=1,w=0}={}){
    const N=f.length-1,q=this.L[L],n=rings||N*2,fn=typeof col==='function',vert=(i,j)=>{const u=lerp(u0,u1,i/n),x=min(N-1,Math.floor(u*N)),t=u*N-x,a=j/segs*TAU,o=off?off(u):[0,0],R=r(u),c=fn?col(u,j%segs,i):col;
      q.p.push(o[0]+sin(a)*R,o[1]+cos(a)*R,0);q.n.push(sin(a),cos(a),0);q.c.push(c.r,c.g,c.b);q.k.push(f[x].i,f[x+1].i,0,0);q.w.push(1-t,t,0,0);q.a.push(g,w)};
    for(let i=0;i<n;i++)for(let j=0;j<segs;j++){vert(i,j);vert(i+1,j+1);vert(i,j+1);vert(i,j);vert(i+1,j);vert(i+1,j+1)}return this}
  mesh(to,pat='',vert=''){
    const B=this.b,sk=new THREE.Skeleton(B,B.map(()=>new THREE.Matrix4())),mats=[],all=[],deep=[],pow={value:1},u=null,out={mats,all,deep,sk,u};
    // төбеде екі буын ғана бар: төрт емес, екі матрица оқылады
    const two=s=>{s.vertexShader=s.vertexShader.replace('#include <skinbase_vertex>','mat4 bX=getBoneMatrix(skinIndex.x),bY=getBoneMatrix(skinIndex.y);mat4 bZ=bX*skinWeight.x+bY*skinWeight.y;').replace('#include <skinnormal_vertex>','objectNormal=mat3(bZ)*objectNormal;').replace('#include <skinning_vertex>','transformed=(bZ*vec4(transformed,1.)).xyz;')};
    this.L.forEach((q,l)=>{if(!q.p.length)return;const I=weld(q),g=new THREE.BufferGeometry(),F=(a,n)=>new THREE.Float32BufferAttribute(a,n);g.setAttribute('position',F(q.p,3));g.setAttribute('normal',F(q.n,3));g.setAttribute('color',F(q.c,3));g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(q.k,4));g.setAttribute('skinWeight',F(q.w,4));g.setAttribute('aM',F(q.a,2));g.setIndex(new THREE.BufferAttribute(I,1));
      const m=l===2?new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,side:THREE.DoubleSide}):new THREE.MeshLambertMaterial({vertexColors:true,transparent:l===1,depthWrite:l!==1});
      m.userData={k:.42,l};all.push(m);if(l<2)mats.push(m);
      const o=new THREE.SkinnedMesh(g,m);o.bindMode='detached';o.bind(sk,new THREE.Matrix4());o.boundingSphere=new THREE.Sphere(V3(0,4,0),9);o.frustumCulled=false;o.castShadow=l===0;if(!l){const d=o.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});d.onBeforeCompile=s=>two(s);d.customProgramCacheKey=()=>'findepth';deep.push(d)}o.receiveShadow=l===0;o.renderOrder=l;to.add(o)});
    out.u=bossSkin(mats,theme.hot);out.u.uPow=pow;
    for(const m of all){const l=m.userData.l,old=m.onBeforeCompile;m.customProgramCacheKey=()=>'fin'+theme.key+l;
      if(l===2)m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uPow:pow,uCut:out.u.uCut});two(s);s.vertexShader='varying vec3 vN,vP;\n'+s.vertexShader.replace('#include <fog_vertex>','#include <fog_vertex>\nvN=normalize(transformedNormal);vP=-mvPosition.xyz;');
        s.fragmentShader='varying vec3 vN,vP;uniform float uPow,uCut;\n'+s.fragmentShader.replace('#include <color_fragment>','float f=abs(dot(normalize(vN),normalize(vP)));diffuseColor.rgb*=vColor*uPow*max(0.,1.-uCut*2.);diffuseColor.a=f*f;')};
      else m.onBeforeCompile=s=>{old(s);two(s);s.uniforms.uPow=pow;s.vertexShader='attribute vec2 aM;varying vec2 vM;uniform float uTime;\n'+s.vertexShader.replace('vB=position*uK;',`vB=position*uK;vM=aM;transformed+=normal*aM.y*sin(uTime*2.8+position.y*3.+position.x*2.5);${vert}`);
        s.fragmentShader='varying vec2 vM;uniform float uPow;\n'+s.fragmentShader.replace('#include <color_fragment>',`vec3 vc=vColor;float gw=max(vc.r,max(vc.g,vc.b)),gk=step(1.01,gw);${pat}
          totalEmissiveRadiance+=vc*gk*uPow;diffuseColor.rgb*=mix(vc,vec3(.04),gk);`).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
          vec3 Vw=normalize(vViewPosition),Rw=reflect(-Vw,normal);float fr=pow(1.-max(dot(normal,Vw),0.),3.),sp=0.;
          #if NUM_DIR_LIGHTS>0
          sp=pow(max(dot(Rw,directionalLights[0].direction),0.),28.);
          #endif
          vec3 env=mix(vec3(.13,.1,.09),vec3(.62,.78,1.),smoothstep(-.2,.4,dot(Rw,(viewMatrix*vec4(0.,1.,0.,0.)).xyz)));
          totalEmissiveRadiance+=(env*(.16+.84*fr)*mix(vec3(1.),min(vec3(1.),vc*2.),.5)+sp*vec3(1.6,1.45,1.2))*vM.x*(1.-gk*.6)+uAura*fr*.1;
          ${l===1?'diffuseColor.a=clamp(.13+fr*.75+sp+gk*.5,0.,1.);':''}`)}}
    return out}
}
// кадрлық есептер: ештеңе жасалмайды, бәрі дайын векторларда
const flush=b=>{if(b.free)return;Q1.setFromEuler(b.r);b.matrixWorld.compose(b.p,Q1,b.s);if(b.up)b.matrixWorld.premultiply(b.up.matrixWorld)};
const basis=(m,x,y,z,p,k=1,kz=1)=>{const e=m.elements;e[0]=x.x*k;e[1]=x.y*k;e[2]=x.z*k;e[3]=0;e[4]=y.x*k;e[5]=y.y*k;e[6]=y.z*k;e[7]=0;e[8]=z.x*kz;e[9]=z.y*kz;e[10]=z.z*kz;e[11]=0;e[12]=p.x;e[13]=p.y;e[14]=p.z;e[15]=1};
// буынды from-нан to-ға қаратады (+Z бойымен), pole — «үсті»
const aim=(b,from,to,pole,len)=>{vd.copy(to).sub(from);const l=vd.length()||1e-4;vd.multiplyScalar(1/l);va.crossVectors(pole,vd).normalize();vb.crossVectors(vd,va);basis(b.matrixWorld,va,vb,vd,from,1,len?l/len:1)};
/* аяқ-қол: екі буынды, табаны жерді табады. hip — дене буынындағы орны, foot — тірек нүктесі, pole — тізе бағыты */
function limb(r,body,hip,foot,l1,l2,pole,ph){return {body,hip:V3(...hip),foot:V3(...foot),l1,l2,pole:V3(...pole).normalize(),ph,up:r.bone(null,0,0,0,true),lo:r.bone(null,0,0,0,true),ft:r.bone(null,0,0,0,true),F:V3(),H:V3(),K:V3(),lift:0,yaw:Math.atan2(foot[0],foot[2])*.6,tilt:0}}
function solve(L){
  const {H,F,K,l1,l2}=L;H.copy(L.hip).applyMatrix4(L.body.matrixWorld);vc.copy(F).sub(H);let d=vc.length();const m=(l1+l2)*.995;if(d>m){vc.multiplyScalar(m/d);F.copy(H).add(vc);d=m}vc.multiplyScalar(1/d);
  const x=clamp((l1*l1-l2*l2+d*d)/(2*d),-l1,l1),h=Math.sqrt(max(0,l1*l1-x*x));va.copy(L.pole).addScaledVector(vc,-L.pole.dot(vc)).normalize();K.copy(H).addScaledVector(vc,x).addScaledVector(va,h);
  aim(L.up,H,K,L.pole);aim(L.lo,K,F,L.pole);E1.set(L.tilt,L.yaw,0);Q1.setFromEuler(E1);L.ft.matrixWorld.compose(F,Q1,S1)}

const IDLE=k=>{const a=abs(k),i=k+3;return [k*1.85,8.2-a*.72+(i%2)*.5,3.5-a*.42+(i%2)*.5]};
function make(build){
  const r=new Rig(),root=new THREE.Group(),inner=new THREE.Group();root.add(inner);
  const cfg=build(r),{mats,all,deep,sk,u}=r.mesh(inner,cfg.pat,cfg.vert),limbs=cfg.limbs||[],body=r.b.filter(b=>!b.free&&!b.late),late=r.b.filter(b=>!b.free&&b.late),N=r.N;
  const idleP=cfg.idle||IDLE,necks=r.nk.map((o,i)=>{const k=i-3,head=new THREE.Object3D();head.scale.setScalar((cfg.hs||(()=>1))(k));inner.add(head);return {k,i,b:o,head,jaw:head,lunge:0,T:.62,aim:null,look:0,fire:0,breath:0,rec:0,p:i*1.7,pos:V3(...idleP(k)),open:0,o:V3(...cfg.anchor(k)),d:V3(...cfg.out(k)),rest:V3(...idleP(k))}});
  scene.add(root);
  const a0=V3(),b1=V3(),b2=V3(),idle=V3(),tgt=V3(),L3=V3(),pt=V3(),pq=V3(),tn=V3(),sd=V3(),un=V3(),X=V3(1,0,0),O=V3();let lastX=0,lastZ=0,lastY=0,step=0;
  const W={rear:0,tail:0,fly:0,stun:0,sleep:0,inhale:0,wild:0},w={...W};
  const S={t:0,dt:0,w,live:1,d2:0,down:0,walk:0,step:0,vf:0,vs:0,turn:0,go:0,lx:0,lz:0,floor:0,rk:null,spin:0,om:3,root,kick:0};
  const local=(x,z,o)=>{const k=root.scale.x,sn=sin(root.rotation.y),cs=cos(root.rotation.y),dx=(x-root.position.x)/k,dz=(z-root.position.z)/k;o.x=dx*cs-dz*sn;o.z=dx*sn+dz*cs;return o};
  const at=(u,o)=>{const m=1-u,c0=m*m*m,c1=3*m*m*u,c2=3*m*u*u,c3=u*u*u;return o.set(a0.x*c0+b1.x*c1+b2.x*c2+idle.x*c3,a0.y*c0+b1.y*c1+b2.y*c2+idle.y*c3,a0.z*c0+b1.z*c1+b2.z*c2+idle.z*c3)};
  const a={root,mats,u,flash:0,lit:false,want:W,rate:5,rk:{p:0,r:0,vp:0,vr:0},
    play(name){this.name=name;return 1},dur(){return 1},bone(n){return n==='head'?necks[3].head:necks[0].head},update(){},
    jolt(dx,dz,p){const y=root.rotation.y,s=sin(y),c=cos(y);this.rk.vp+=(dx*s+dz*c)*p*1.1;this.rk.vr-=(dx*c-dz*s)*p*1.1;for(const n of necks)if(Math.random()<.45)n.rec=min(1,n.rec+p*.6)},
    remove(){scene.remove(root);root.traverse(o=>o.geometry?.dispose());all.concat(deep).forEach(m=>m.dispose());sk.dispose()},
    anim(dt,t,hero,dead){
      const down=dead?min(1,dead/1.9):0,d2=down*down*(3-2*down),yaw=root.rotation.y,live=1-d2,rk=this.rk,Sx=root.scale.x;
      for(const k in W)w[k]+=(W[k]-w[k])*(1-Math.exp(-this.rate*dt));
      const dx0=root.position.x-lastX,dz0=root.position.z-lastZ,sn=sin(yaw),cs=cos(yaw);lastX=root.position.x;lastZ=root.position.z;
      if(dt>0){const k=1-Math.exp(-7*dt),far=hypot(dx0,dz0)>3?0:1/Sx;S.vf+=((dx0*sn+dz0*cs)/dt*far-S.vf)*k;S.vs+=((dx0*cs-dz0*sn)/dt*far-S.vs)*k;const d=Math.atan2(sin(yaw-lastY),cos(yaw-lastY))/dt;S.turn+=(clamp(d,-5,5)-S.turn)*k;
        for(const [p,v] of [['p','vp'],['r','vr']]){rk[v]+=(-70*rk[p]-7*rk[v])*dt;rk[p]=clamp(rk[p]+rk[v]*dt,-.35,.35)}}
      lastY=yaw;const go=S.go=hypot(S.vf,S.vs)+abs(S.turn)*1.6,air=w.fly,st=max(w.stun,w.sleep),om=S.om=2.6+go*1.05,calm=live*(1-air)*(1-w.sleep);
      S.walk=clamp(go/1.2,0,1)*calm;if(S.walk>.04)step+=dt*om;S.step=step;S.t=t;S.dt=dt;S.live=live;S.d2=d2;S.down=down;S.rk=rk;S.floor=-root.position.y/Sx;local(hero.x,hero.z,L3);S.lx=L3.x;S.lz=L3.z;S.spin+=dt*(1+w.tail*14*live+w.wild*.8);const floor=S.floor,lx=S.lx,lz=S.lz;
      u.uTime.value=t;u.uPow.value=(1-w.sleep*.82+w.wild*.3+w.inhale*.45+w.rear*.2)*(1-w.stun*(1-w.sleep)*(.35+.4*sin(t*31)*sin(t*17)))*(1-d2*.75);
      // дене
      cfg.body(S);for(const b of body)flush(b);
      // аяқ: жермен қадамдайды, ұшқанда салбырайды
      for(const L of limbs){const s=sin(step+L.ph),up=max(0,cos(step+L.ph))*S.walk,q=S.walk/om,f=L.foot,sw=L.reach||2.2;
        L.F.set(f.x+clamp(s*q*(S.vs+S.turn*f.z),-sw,sw),f.y+up*(L.high||.7),f.z+clamp(s*q*(S.vf-S.turn*f.x),-sw,sw));L.tilt=up*-.25;
        if(air>.01){O.copy(L.hip).applyMatrix4(L.body.matrixWorld);tgt.set(O.x+f.x*.25,O.y-(L.l1+L.l2)*.72+sin(t*3+L.ph)*.25,O.z+f.z*.3-.7);L.F.lerp(tgt,air);L.tilt+=air*.5}
        cfg.step?.(S,L);solve(L)}
      cfg.after?.(S);
      const hook=cfg.hook.matrixWorld;
      for(const n of necks){
        const i=n.i,k=n.k,ak=abs(k);n.lunge=max(0,n.lunge-dt*.75/n.T);n.fire=max(0,n.fire-dt);n.look=max(0,n.look-dt);n.rec=max(0,n.rec-dt*2.6);const A=n.aim&&(n.lunge>0||n.look>0)?local(n.aim.x,n.aim.z,tgt):null,ax=A?A.x:lx,az=A?A.z:lz;
        a0.copy(n.o).applyMatrix4(hook);b1.copy(n.d).transformDirection(hook).multiplyScalar(n.d.length()*(1-st*.45));
        const wob=1+w.wild*.7;
        idle.set(n.rest.x+sin(t*1.1*wob+n.p)*.45-S.vs*.12,n.rest.y+sin(t*1.7*wob+n.p)*.35,n.rest.z+sin(t*1.4*wob+n.p*2)*.4+S.vf*.1);
        idle.x+=clamp(lx,-6,6)*.16;idle.z+=max(0,sin(t*.9*wob+n.p*3))*.9;
        const l=min(1,n.lunge),wind=l>.25?sin(min(1,(1-l)/.6)*PI)*.9:0,bite=l<=.47&&l>0?sin(clamp((.47-l)/.47,0,1)*PI):0;   // алдымен кейін тартылып, сосын шағады; дәл тиюі l=.25
        cfg.pose?.(S,n,idle);
        idle.z-=wind*1.9+w.inhale*1.5+n.rec*1.1;idle.y+=wind*.8+w.inhale*.7+n.rec*.5;idle.x+=n.rec*sin(n.p*5)*1.2;
        if(bite>0)idle.lerp(tgt.set(clamp(ax,-9,9),1.1+floor,clamp(az,3.2,11.5)),bite);
        if(n.fire>0){idle.z+=1.1;idle.y-=.5}
        if(st>.01){if(cfg.rest)cfg.rest(S,n,tgt);else tgt.set(k*1.8+sin(t*2.4+n.p)*.5*w.stun*(1-w.sleep),(.5+w.stun*(1-w.sleep)*(1.3+(i%2)*.7))+floor,5.2-ak*.7+(i%2)*.8);idle.lerp(tgt,st*(1-n.rec*.2))}
        idle.lerp(tgt.set(k*1.9,.42+floor,5.4-ak*.75+(i%2)*.7),clamp(down*1.7-ak*.16-(i%2)*.12,0,1)**2);
        n.pos.copy(idle);
        const low=clamp((3.4-(idle.y-floor))/3,0,1),reach=idle.z-a0.z;b1.add(a0);b2.set(lerp(a0.x,idle.x,.85),idle.y+.35+low*1.3*live*(1-st*.8),idle.z-max(1.5,reach*.5));if(cfg.back)cfg.back(S,n,a0,idle,b2);
        // мойын кадрлары
        const F=n.b.f;for(let j=0;j<=N;j++){const v=j/N;at(v,pt);at(min(1,v+.03),pq);tn.copy(pq);at(max(0,v-.03),pq);tn.sub(pq).normalize();sd.copy(X).addScaledVector(tn,-tn.x).normalize();un.crossVectors(tn,sd);
          if(cfg.jag){const e=sin(v*PI)*cfg.jag;pt.addScaledVector(sd,(hash(j,i,S.tick)-.5)*e).addScaledVector(un,(hash(i,S.tick,j)-.5)*e)}
          basis(F[j].matrixWorld,sd,un,tn,pt,1+w.inhale*.16*max(0,sin(v*9-t*14)))}
        if(cfg.stretch)for(let j=0;j<=N;j++){const p=F[max(0,j-1)].matrixWorld.elements,q=F[min(N,j+1)].matrixWorld.elements,k=hypot(p[12]-q[12],p[13]-q[13],p[14]-q[14])/(j>0&&j<N?2:1),e=F[j].matrixWorld.elements;e[8]*=k;e[9]*=k;e[10]*=k}
        const look=Math.atan2(ax-idle.x,max(1.5,az-idle.z)),lv=live*(1-st),h=n.head;h.position.copy(idle);
        h.rotation.set(clamp(Math.atan2(idle.y-floor-1.4,hypot(ax-idle.x,az-idle.z))*.55,-.35,.9)*lv+(1-lv)*.05-n.rec*.5-w.inhale*.35,clamp(look,-.9,.9)*lv*.85+k*.1*(1-lv),sin(t*.9+n.p)*.1*lv+d2*k*.22+n.rec*sin(n.p*7)*.6+w.stun*sin(t*3+n.p)*.25);
        cfg.head?.(S,n,h);h.updateMatrix();n.b.h.matrixWorld.copy(h.matrix);
        n.open=max(n.fire>0?.8:0,bite*.95,wind*.85,w.inhale*.25)+max(0,sin(t*1.6+n.p))*.12*live*(1-w.sleep)+d2*.35;cfg.jaws(n.b,n.open,S,n);
      }
      for(const b of late)flush(b);
      if(this.flash>0||this.lit){this.flash=max(0,this.flash-dt);this.lit=this.flash>0;for(const m of mats)m.emissive.setRGB(this.lit?.5:0,this.lit?.45:0,this.lit?.38:0)}
    },
    mouthOf(n){return n.head.getWorldPosition(V3())},necks};
  return a;
}

/* ================= Информатика: Киберядро ================= */
function inf(r){
  const D=C(0x151d2b),M=C(0x34425a),LT=C(0x8a9dbb),GO=C(0xe2ae42),CY=glow(0x12b4f0,1.5),CD=glow(0x0c78c0,1.04),WH=C().setRGB(2.4,3,3.2);
  const base=r.bone(),core=r.bone(null,0,5.1,0),eye=r.bone(core,0,0,.86),lidU=r.bone(core,0,0,.86),lidD=r.bone(core,0,0,.86),halo=r.bone(null,0,5.1,-1.5),ringA=r.bone(core),ringB=r.bone(core),jet=r.bone(core,0,-1.9,0);
  const pet=[],TR=18,tread=[];
  // шынжыр табан: блоктар эллипс бойымен жүреді
  for(const s of [-1,1]){for(let i=0;i<TR;i++){const b=r.bone(base);tread.push({b,s,i});r.add(b,cbox(1.25,.24,.56,.05),i%2?M:D,{g:.35});r.add(b,cbox(1.05,.12,.16,.03),LT,{m:xform(0,.16,0),g:.4})}
    const st=[...arcPts(1.75,0,.62,.62,-PI/2,PI/2,6),...arcPts(-1.75,0,.62,.62,PI/2,PI*1.5,6)];
    r.add(base,plate(st,.9,.08),D,{m:xform(s*2.05,.92,0,0,PI/2),g:.3});
    r.add(base,plate(st.map(p=>[p[0]*.93,p[1]*.72]),.16,.06),M,{m:xform(s*2.62,.95,0,0,PI/2),g:.5});
    for(let i=-1;i<=1;i++){r.add(base,cyl(.36,.36,.14,14),LT,{m:xform(s*2.74,.95,i*1.35,0,0,PI/2),g:.7});r.add(base,cyl(.2,.2,.18,12),CY,{m:xform(s*2.75,.95,i*1.35,0,0,PI/2)})}
    r.add(base,cbox(.7,.34,3.9,.1),M,{m:xform(s*1.75,1.86,-.05),g:.45});r.add(base,cbox(.2,.06,3.1,.02),CD,{m:xform(s*1.95,2.05,-.05)})}
  r.add(base,cbox(3,.95,3.7,.22),M,{m:xform(0,1.15,-.1),g:.4});r.add(base,plate([[-1.25,-.5],[1.25,-.5],[.95,.5],[-.95,.5]],.4,.1),LT,{m:xform(0,1.25,1.86,-.35),g:.5});
  for(let i=0;i<4;i++)r.add(base,cbox(1.5-i*.16,.07,.1,.02),CY,{m:xform(0,1.02+i*.17,2.12-i*.06,-.35)});
  r.add(base,lathe([[0,1.6],[1.45,1.6],[1.5,1.85],[1.25,2.05],[1.2,2.3],[.95,2.42],[0,2.42]],24),D,{g:.5});r.add(base,ring(1.24,.07,28,6),CY,{m:xform(0,2.2,0,PI/2)});r.add(base,lathe([[.9,2.42],[.7,2.5],[0,2.5]],20),CY);
  r.add(base,lathe([[.75,2.45],[.5,3.0],[.75,3.7]],18),glow(0x30c8ff,.55),{L:2});
  // ядро: ішкі шар, сауыт тақталары, артқы радиатор
  r.add(core,ball(1.82,24,16),(q,v)=>q.copy(CD).multiplyScalar(abs(sin(v.y*9))>.35?1:.6));
  for(let i=0;i<6;i++){const p=r.bone(core),a=i*PI/3+PI/6;pet.push({p,a});r.add(p,shell(.62,1.2,a-PI/6+.035,a+PI/6-.035,1.86,.3,3,4,.06),i%2?M:LT,{g:.55});r.add(p,shell(.78,.86,a-.2,a+.2,2.13,.05,1,3,.012),CY)}
  for(let i=0;i<8;i++){const a=i*PI/4;r.add(ringA,shell(1.26,1.86,a+.04,a+PI/4-.04,1.86,.28,3,4,.05),i%2?D:M,{g:.5});r.add(ringA,shell(1.5,1.62,a+.2,a+.5,2.12,.05,1,2,.01),i%2?CY:GO,{g:.3})}
  for(let i=0;i<6;i++){const a=i*PI/3;r.add(ringB,shell(1.92,2.7,a+.05,a+PI/3-.05,1.86,.26,3,4,.05),i%2?M:D,{g:.5})}
  r.add(core,lathe([[0,-1.72],[.95,-1.75],[.8,-2.05],[.55,-2.2],[0,-2.2]],18),D,{g:.5});r.add(core,lathe([[.52,-2.18],[.3,-2.24],[0,-2.24]],14),CY);r.add(jet,lathe([[.5,-.1],[.42,-.9],[.05,-2.3]],14),glow(0x40d8ff,1.1),{L:2});
  // көз: қарашық, шашыраған нұрлы қабық
  r.add(eye,ball(1.16,30,22).rotateX(PI/2),(q,v,n)=>{const t=Math.acos(clamp(n.z,-1,1)),a=Math.atan2(n.y,n.x);if(t<.1)q.copy(WH);else if(t<.28)q.setRGB(.01,.02,.04);else if(t<.6){q.copy(CD).lerp(CY,abs(sin(a*7))*clamp((.62-t)*4,0,1))}else if(t<.68)q.setRGB(.01,.03,.05);else if(t<.74)q.copy(CD);else q.copy(D)},{g:.9,ao:0});
  r.add(eye,ball(1.24,24,14),C(0x20465a),{L:1,g:1,ao:0});
  for(const [l,s] of [[lidU,1],[lidD,-1]]){const g=new THREE.SphereGeometry(1.3,24,8,0,TAU,0,PI*.32);r.add(l,flat(g),C(0x55698c),{m:s<0?xform(0,0,0,PI):null,g:.6});r.add(l,ring(1.3*sin(PI*.32),.07,30,6),LT,{m:xform(0,s*1.3*cos(PI*.32),0,PI/2),g:.8})}
  for(const q of [-1,1])r.add(lidU,plate([[-.95,-.1],[.1,-.16],[.1,.12],[-.9,.3]],.22,.06),LT,{m:xform(q*.02,.98,.98,-.75,0,0).multiply(xform(0,0,0,0,q>0?0:PI,.3)),g:.8});
  r.add(core,ring(1.42,.15,36,8),LT,{m:xform(0,0,1.02),g:.9});r.add(core,ring(1.6,.05,36,6),CY,{m:xform(0,0,.86)});
  // чип-тақта: алтын сирақтары бар шаршы жақтау
  const H=2.75,I=2.12;for(let q=0;q<4;q++){const m=new THREE.Matrix4().makeRotationZ(q*PI/2),mm=(x,y,z,a=0,b=0,c=0)=>m.clone().multiply(xform(x,y,z,a,b,c));
    r.add(halo,plate([[-H+.35,I],[H-.35,I],[H-.35,H],[-H+.35,H]],.34,.06),D,{m:mm(0,0,0),g:.55,ao:.15});r.add(halo,plate([[-.5,-.5],[.5,-.5],[.5,.25],[.25,.5],[-.5,.5]],.44,.07),M,{m:mm(H-.4,H-.4,0),g:.6,ao:.15});r.add(halo,cyl(.17,.17,.5,14),CY,{m:mm(H-.42,H-.42,0,PI/2)});
    r.add(halo,cbox(3.9,.07,.4,.02),CD,{m:mm(0,I+.3,0)});for(let i=0;i<9;i++){const x=(i-4)*.5;r.add(halo,cbox(.2,.78,.15,.03),GO,{m:mm(x,H+.22,.02),g:.95,ao:0});r.add(halo,cbox(.13,.24,.12,.03),GO,{m:mm(x,H+.7,.02),g:.95,ao:0})}
    r.add(halo,cbox(.3,2.3,.24,.05),M,{m:mm(1.25,1.25,.1,0,0,-PI/4),g:.5})}
  // кабельдер мен бит-текшелер
  const nk=r.necks(15);
  nk.forEach((n,i)=>{const one=i%2;
    r.neck(n.f,u=>(.27-.08*u)*(1+.17*(Math.round(u*45)%3===1)),(u,j)=>j%4===0?M:D,{segs:8,rings:45,g:.45});
    for(let j=1;j<15;j+=2){r.add(n.f[j],ring(.27-j*.004,.075,14,6),j%4===1?CY:LT,{g:.6,ao:0})}
    r.add(n.f[0],lathe([[.55,-.2],[.5,.12],[.3,.3]],14),LT,{m:xform(0,0,0,PI/2),g:.6});
    const h=n.h,B=1.02;r.add(h,cbox(B,B,B,.13),D,{m:xform(0,0,.1),g:.55});r.add(h,lathe([[.42,0],[.4,.25],[.22,.42]],12),LT,{m:xform(0,0,-.36,-PI/2),g:.6});
    for(const s of [-1,1])for(const t of [-1,1]){r.add(h,cbox(.16,.16,B+.06,.04),M,{m:xform(s*.46,t*.46,.1),g:.7});r.add(h,cbox(.16,B+.06,.16,.04),M,{m:xform(s*.46,0,.1+t*.46),g:.7});r.add(h,cbox(B+.06,.16,.16,.04),M,{m:xform(0,t*.46,.1+s*.46),g:.7})}
    for(const [x,y,z,b,o] of [[0,0,.62,0,one],[.54,0,.1,PI/2,!one],[-.54,0,.1,-PI/2,!one]]){r.add(h,digit(o?1:0),CY,{m:xform(x,y,z,0,b)});if(o)r.add(h,cbox(.4,.13,.1,.02),CY,{m:xform(x,y,z,0,b).multiply(xform(.02,-.33,0))})}
    n.j=[1,-1].map(s=>{const j=r.bone(h,0,s*.5,.3),cl=[[-.1,-.12],[.35,-.16],[.95,-.42],[1.12,-.66],[1.16,-.38],[1,-.02],[.45,.2],[-.1,.2]].map(p=>[p[0],p[1]*s]);if(s<0)cl.reverse();
      for(const x of [-.36,.36]){r.add(j,plate(cl.map(p=>[p[0]*.86,p[1]*.86]),.17,.04),LT,{m:xform(x,s*.14,0,0,-PI/2),g:.8});r.add(j,ball(.15,10,7),GO,{m:xform(x,s*.13,0),g:.9})}r.add(j,cbox(.8,.13,.16,.04),M,{m:xform(0,s*.24,.42),g:.6});return {j,s}})});
  return {hook:core,limbs:[],anchor:k=>{const a=k*.5;return [sin(a)*1.75,cos(a)*1.75-.15,-.75]},out:k=>{const a=k*.5;return [sin(a)*2.3,cos(a)*2.2+.4,-.9]},idle:k=>{const a=abs(k),i=k+3;return [k*1.75,8.35-a*a*.36-(i%2)*.25,2.9-a*.35+(i%2)*.7]},hs:k=>k?.88:1.02,
    pat:'if(gk<.5){vec3 pq=abs(fract(vB*4.+.25)-.5);vc*=.9+.2*bn(vB*22.);}',
    body(S){const {w,t,live,d2,rk,lx,lz}=S,air=w.fly,off=max(w.sleep,d2),bob=sin(t*1.6)*.13*live*(1-off),run=clamp(S.vf*.02,-.12,.12);S.tr=(S.tr||0)+S.dt*S.vf*S.walk;
      base.p.set(0,air*.3+S.floor*(1-1)*0,0);base.r.set(-w.rear*.22+air*.12+rk.p*.35+run*.4,0,rk.r*.3);base.p.y=max(0,sin(w.rear*.22)*1.6)+sin(t*23)*.012*S.walk;
      core.p.set(sin(t*.8)*.08*live+w.stun*sin(t*2.3)*.18,5.1+bob+w.rear*.9+air*.5-w.sleep*1.15-w.stun*.75-d2*2.4,w.rear*-.5-w.inhale*.35-d2*.3);
      core.r.set(-w.rear*.38+run+rk.p+w.stun*.22*(1+sin(t*2.1)*.4)-w.inhale*.12+w.sleep*.16+d2*.5+air*.25,w.tail*sin(t*20)*.03,rk.r-S.turn*.05*live-S.vs*.02+w.stun*sin(t*1.7)*.16+d2*.35);
      const lk=live*(1-off)*(1-w.stun);eye.r.set(clamp(Math.atan2(3.6,hypot(lx,lz))*.8,-.2,.55)*lk+w.stun*sin(t*5)*.35,clamp(Math.atan2(lx,max(2,lz)),-.55,.55)*lk+w.stun*cos(t*5)*.45,w.stun*t*3%TAU*0);
      // қабақ: ұйқыда жабық, ашуда қысылады, ара-тұра жыпылықтайды
      const blink=max(0,1-abs((t%4.3)-.15)/.12)*live,shut=max(off,blink,w.stun*(.45+.25*sin(t*9))),wide=max(w.inhale,w.rear);lidU.r.set(lerp(.36-wide*.3+w.wild*.12,1.0,shut),0,0);lidD.r.set(-lerp(.06-wide*.2+w.wild*.08,1.0,shut),0,0);
      const op=wide*.28+w.wild*.07+w.tail*.1+(1-off)*(.02+.02*sin(t*2.2))+d2*.35;for(const q of pet){q.p.p.set(cos(q.a)*op*1.1,sin(q.a)*op*1.1,-op*.4);q.p.r.set(-sin(q.a)*op*1.1,cos(q.a)*op*1.1,0)}
      ringA.r.z=S.t*.25*(1-off);ringB.r.z=-S.t*.35*(1-off);ringA.p.z=-op*.5;ringB.p.z=-op*1.1-.02;
      jet.s.set(1+air*.9,(.35+air*1.25+.08*sin(t*40))*(1-off)+.01,1+air*.9);
      // чип-тақта: шабуылда жерге жатып, ара сияқты айналады
      const tl=w.tail*live;halo.p.set(core.p.x*.6,lerp(5.1+bob*.6+w.rear*.7+air*.4,1.55,tl)-w.sleep*1.6-w.stun*1.1-d2*4.6,lerp(-1.55-w.rear*.5,0,tl));halo.r.set(lerp(-w.rear*.3+rk.p*.6-w.stun*.35-d2*1.25,-PI/2,tl),0,sin(t*.5)*.1*(1-off)+S.spin*tl*1.1+w.inhale*.3+w.stun*.35);const hs=1+tl*.62+w.rear*.12+w.wild*.05;halo.s.set(hs,hs,1);
      for(const q of tread){const P=12.05,e=((q.i/TR*P+S.tr*1+(S.turn*q.s*-.0))%P+P)%P;let y,z,a;if(e<3.5){z=1.75-e;y=.12;a=PI}else if(e<3.5+2.52){const g=(e-3.5)/.8;z=-1.75-sin(g)*.8;y=.92-cos(g)*.8;a=PI-g}else if(e<9.52){z=-1.75+(e-6.02);y=1.72;a=0}else{const g=(e-9.52)/.8;z=1.75+sin(g)*.8;y=.92+cos(g)*.8;a=-g}q.b.p.set(q.s*2.05,y,z);q.b.r.set(-a,0,0)}},
    pose(S,n,o){const {w,t}=S;o.y+=w.rear*1+w.fly*.6-w.tail*0;if(w.tail>.01){const a=n.k*.55;o.lerp(vc.set(sin(a)*4.2,8.6-abs(n.k)*.35,-1.2+cos(a)*1.4),w.tail)}},
    rest(S,n,o){const {w,t}=S,sl=w.sleep;o.set(n.k*1.55+sin(t*2.4+n.p)*.6*w.stun*(1-sl),.62+S.floor+(1-sl)*(1.2+(n.i%2)*.9),3.9-abs(n.k)*.55+(n.i%2)*.9)},
    jaws(b,o){for(const {j,s} of b.j)j.r.x=-s*(o*.85+.02)}};
}

/* ================= Физика: Атом әміршісі ================= */
function phys(r){
  const IR=C(0x232a42),I2=C(0x3d4868),ST=C(0x8b97b8),CU=C(0xb8662e),BL=glow(0x3a58ff,1.45),BB=glow(0x7c98ff,1.9),PR=glow(0xff4a1c,1.35),PD=C(0xc23a1a),NE=C(0x3c56b8);
  const T=r.bone(null,0,4.7,0),H=r.bone(T,0,2.95,.62),nu=r.bone(T,0,.1,.62),orb=[],robe=[],arcs=[];
  // ядро: протон мен нейтрон шарлары
  for(let i=0;i<26;i++){const p=fib(i,26),k=.82+(i%3)*.06;r.add(nu,ball(.42,12,9),i%2?PR:NE,{m:xform(p[0]*k,p[1]*k,p[2]*k),g:.5})}r.add(nu,ball(1.75,20,14),glow(0xff5a28,.5),{L:2});
  // орбиталар: сырты бағыт буыны, іші айналу буыны
  for(let i=0;i<3;i++){const o=r.bone(T,0,.1,.3),s=r.bone(o);o.r.order='ZXY';orb.push({o,s});r.add(s,ring(3.75,.06,72,5),BL);r.add(s,ring(3.75,.17,60,5),glow(0x2a48ff,.45),{L:2});for(const a of [0,PI]){r.add(s,ball(.24,12,9),BB,{m:xform(cos(a)*3.75,sin(a)*3.75,0)});r.add(s,ball(.46,10,8),glow(0x5a7cff,.8),{L:2,m:xform(cos(a)*3.75,sin(a)*3.75,0)})}}
  // темір кеуде: омыртқа, қабырға, бел
  for(let i=0;i<6;i++)r.add(T,cbox(.95-abs(i-2.5)*.08,.62,.8,.12),i%2?I2:IR,{m:xform(0,-1.6+i*.6,-1.05-sin(i/5*PI)*.25),g:.5});
  for(const s of [-1,1])for(let i=0;i<4;i++){const y=-1.0+i*.62,w=1.45+sin((i+.7)/4*PI)*.32;r.add(T,tube([[s*.3,y+.1,-1.2],[s*w*.95,y+.12,-.75],[s*w*1.08,y,.25],[s*w*.8,y-.12,1.15],[s*w*.5,y-.2,1.48]],[[.2,.14],[.24,.15],[.22,.14],[.17,.11],[.05,.04]],{rings:12,segs:7,color:i%2?ST:I2}),null,{g:.75})}
  r.add(T,lathe([[0,-1.0],[1.0,-1.1],[1.25,-1.45],[1.05,-1.75],[1.3,-2.1],[1.1,-2.3],[0,-2.3]],18),IR,{m:xform(0,-.05,-.1,0,0,0,[1,1,.85]),g:.6});r.add(T,ring(1.27,.09,28,6),CU,{m:xform(0,-1.5,-.1,PI/2,0,0,[1,.85,1]),g:.9});
  r.add(T,plate([[0,-.5],[.5,0],[0,.42],[-.5,0]],.3,.08),CU,{m:xform(0,-1.62,1.05),g:.9});r.add(T,cyl(.2,.2,.36,12),BL,{m:xform(0,-1.64,1.1,PI/2)});
  // иық пен жаға: Тесла катушкалары
  r.add(T,cbox(3.6,.75,1.5,.25),IR,{m:xform(0,1.72,-.35),g:.55});r.add(T,plate([[-1.5,-.32],[0,-.62],[1.5,-.32],[1.3,.32],[-1.3,.32]],.35,.1),I2,{m:xform(0,1.78,.55,-.15),g:.7});
  for(const s of [-1,1]){const x=s*2.45;r.add(T,lathe([[0,.72],[.55,.66],[1.0,.34],[1.24,-.2],[1.16,-.42],[.9,-.3]],20),I2,{m:xform(x,1.62,-.25,0,0,-s*.24,[1.05,1,1.15]),g:.75});r.add(T,ring(1.2,.1,28,6),CU,{m:xform(x-s*.06,1.36,-.25,PI/2,s*.24,0,[1.05,1.15,1]),g:.95});r.add(T,ring(.86,.06,24,5),BL,{m:xform(x+s*.08,2.05,-.25,PI/2,s*.24,0)});
    r.add(T,cyl(.3,.38,1.5,12),IR,{m:xform(x+s*.18,2.95,-.25,0,0,-s*.12),g:.4});for(let i=0;i<8;i++)r.add(T,ring(.42-i*.008,.075,16,5),CU,{m:xform(x+s*(.1+i*.02),2.42+i*.15,-.25,PI/2,s*.12,0),g:.95,ao:0});
    r.add(T,ring(.56,.24,24,9),ST,{m:xform(x+s*.27,3.78,-.25,PI/2,s*.12,0),g:1});r.add(T,ball(.3,12,8),BB,{m:xform(x+s*.28,3.86,-.25)});
    for(let i=0;i<3;i++)r.add(T,cone(.16,.75),ST,{m:xform(x+s*(.95+i*.02),1.75-i*.12,.45-i*.6,0,0,-s*1.15),g:.8})}
  for(let i=0;i<7;i++){const a=(i-3)*.36;r.add(T,plate([[-.2,0],[.2,0],[.3,1.35],[0,2.1-abs(i-3)*.2],[-.3,1.35]],.14,.05),i%2?I2:IR,{m:xform(sin(a)*1.35,1.9,-1.05+(1-cos(a))*.9,-.22,-a*.8,-a*.55),g:.7});r.add(T,cbox(.07,1.1,.1,.02),BL,{m:xform(sin(a)*1.35,1.9,-1.05+(1-cos(a))*.9,-.22,-a*.8,-a*.55).multiply(xform(0,.85,.05))})}
  // бас: қырлы дулыға, қыр мұрын, жанған көз, катушка тәж
  r.add(H,cyl(.42,.6,.8,12),IR,{m:xform(0,-.72,-.2),g:.5});
  r.add(H,chisel(new THREE.IcosahedronGeometry(1,7).scale(.78,1.02,.86),[[.62,.05,.78,.56],[-.62,.05,.78,.56],[.72,-.62,.3,.6],[-.72,-.62,.3,.6],[1,0,0,.66],[-1,0,0,.66],[.45,.75,.5,.78],[-.45,.75,.5,.78],[0,.3,-1,.7]].map(n=>{const l=hypot(n[0],n[1],n[2]);return [n[0]/l,n[1]/l,n[2]/l,n[3]]})),C(0x66749a),{g:.85});
  for(const s of [-1,1]){const e=xform(s*.33,.02,.6,0,s*.67,0),f=p=>s>0?p:p.map(q=>[-q[0],q[1]]).reverse();r.add(H,plate(f([[-.3,-.17],[.06,-.2],[.4,.06],[.42,.28],[-.28,.06]]),.12,.02),C(0x05070f),{m:e});r.add(H,plate(f([[-.23,-.12],[.05,-.14],[.32,.06],[.33,.19],[-.21,.02]]),.22,.02),glow(0x9fd0ff,2.2),{m:e});r.add(H,plate(f([[-.3,.1],[.46,.34],[.5,.52],[-.26,.25]]),.3,.05),CU,{m:e,g:1});
    r.add(H,plate(s>0?[[-.06,-.62],[.2,-.3],[.22,.0],[.02,-.12]]:[[-.2,-.3],[.06,-.62],[-.02,-.12],[-.22,.0]],.12,.04),CU,{m:xform(s*.44,-.14,.48,0,s*.8,0),g:.9})}
  for(let i=0;i<3;i++)r.add(H,cbox(.3-i*.07,.05,.1,.01),BL,{m:xform(0,-.36-i*.13,.68-i*.05)});
  r.add(H,ring(.66,.1,24,6),CU,{m:xform(0,.66,-.05,PI/2-.1),g:1});for(let i=0;i<9;i++){const a=(i-4)*.52,h=i===4?1.15:.62+(i%2)*.2;r.add(H,cone(.13,h,4),i===4?CU:ST,{m:xform(sin(a)*.66,.7+h*.42,-.05+cos(a)*.62,.12*cos(a),0,-.2*sin(a)),g:1})}
  // мантия: темір тақталар ілініп тұр, қозғалғанда желбірейді
  const pl=(n,R,y,L,W,a0,a1,back)=>{for(let i=0;i<n;i++){const a=lerp(a0,a1,n>1?i/(n-1):.5),b=r.bone(T,sin(a)*R,y,cos(a)*R*.85-.15);b.r.order='YXZ';robe.push({b,a,back,t:back?.17:.3});const o=[[-W*.72,-L*.86],[0,-L],[W*.72,-L*.86],[W*.5,.1],[-W*.5,.1]];
    r.add(b,plate(o,.14,.05),i%2?IR:I2,{g:.65});r.add(b,plate(o.map(p=>[p[0]*1.12,p[1]*1.03]),.07,.02),CU,{m:xform(0,-.02,-.06),g:.9});r.add(b,cbox(.09,L*.6,.08,.02),BL,{m:xform(0,-L*.52,.07)});for(const y of [-.3,-L*.8])r.add(b,ball(.09,8,6),CU,{m:xform(0,y+.02,.08),g:1})}};
  pl(9,1.05,-2.1,2.35,.92,-PI*.8,PI*.8,0);pl(6,1.95,1.2,5.4,1.5,PI-1.25,PI+1.25,1);
  r.add(T,cone(2.4,1.4,24),glow(0x3a60ff,.55),{L:2,m:xform(0,-3.7,-.1,0,0,0,[1,1,1])});
  // катушка мен тәж арасындағы ток
  for(let i=0;i<3;i++){const f=[];for(let j=0;j<=8;j++)f.push(r.bone(null,0,0,0,true));arcs.push(f);r.neck(f,()=>.045,BB,{segs:4,rings:8});r.neck(f,()=>.16,glow(0x3a58ff,.55),{segs:5,rings:8,L:2})}
  // ток доғасындағы жеті электрон
  r.necks(14).forEach((n,i)=>{const h=n.h;
    r.neck(n.f,u=>.085-.025*u,BB,{segs:5,rings:14});r.neck(n.f,u=>.27-.08*u,glow(0x2a48ff,.5),{segs:6,rings:14,L:2});
    r.add(h,ball(.47,18,12),BB,{});r.add(h,ball(.95,12,9),glow(0x3a5cff,.3),{L:2});r.add(h,cbox(.46,.13,.1,.03),IR,{m:xform(0,0,.46)});
    n.j=[1,-1].map(s=>{const j=r.bone(h,0,0,-.5);r.add(j,lathe([[.68,.05],[.66,.24],[.52,.46],[.28,.6],[0,.65]],16),s>0?I2:IR,{m:xform(0,0,.5,s<0?PI:0),g:.8});r.add(j,ring(.67,.075,22,6),CU,{m:xform(0,s*.07,.5,PI/2),g:1});
      for(let q=-2;q<=2;q++){const a=q*.42;r.add(j,cone(.085,.34,5),ST,{m:xform(sin(a)*.64,-s*.08,.5+cos(a)*.64,s>0?PI:0),g:.9})}
      if(s>0){r.add(j,plate([[-.16,0],[.16,0],[0,.62]],.14,.03),CU,{m:xform(0,.6,.42,-.55),g:.95});for(const e of [-1,1])r.add(j,plate(e>0?[[-.18,-.1],[.06,-.13],[.24,.06],[.22,.2],[-.16,.05]]:[[-.06,-.13],[.18,-.1],[.16,.05],[-.22,.2],[-.24,.06]],.12,.02),glow(0xffd090,1.9),{m:xform(e*.27,.33,1.03,-.5,e*.4,0)})}return {j,s}})});
  const pA=V3(),pB=V3(),lp=[[-2.73,3.9,-.25],[2.73,3.9,-.25],[-2.73,3.9,-.25]],hp=[[0,4.3,.4],[0,4.3,.4],[2.73,3.9,-.25]];
  return {hook:T,jag:.62,anchor:k=>abs(k)>1?[Math.sign(k)*2.72,3.8-(abs(k)-2)*1.2,-.25]:k?[k*1.5,2.5,-.9]:[0,4.1,.3],out:k=>abs(k)>1?[Math.sign(k)*1.9,(abs(k)>2?.3:2),.2]:[k*1.2,2.1,-.7],idle:k=>{const a=abs(k),i=k+3;return [k*1.95,[10.0,9.3,7.7,5.2][a],[1.6,1.7,2.0,3.0][a]+(i%2)*.3]},hs:k=>k?.92:1.12,
    pat:'if(gk<.5)vc*=.82+.36*bn(vec3(vB.x*30.,vB.y*3.,vB.z*30.));',
    body(S){const {w,t,live,d2,rk,lx,lz}=S,off=max(w.sleep,d2),bob=sin(t*1.3)*.16*live*(1-off),run=clamp(S.vf*.028,-.16,.2);S.tick=Math.floor(t*17);
      T.p.set(w.stun*sin(t*2)*.2,4.7+bob+w.rear*1.0+w.fly*.5-w.sleep*.75-w.stun*.6-d2*2.5,-w.rear*.5+w.inhale*-.3);T.r.set(-w.rear*.34+run+rk.p-w.inhale*.16+w.stun*(.3+sin(t*2.2)*.08)+w.sleep*.24+d2*1.15+w.fly*.4,0,rk.r-S.turn*.06*live-S.vs*.03+w.stun*sin(t*1.6)*.13);
      H.r.set(clamp(Math.atan2(5,hypot(lx,lz))*.7,0,.5)*live*(1-off)*(1-w.stun)-w.rear*.25+w.stun*.35+w.sleep*.55+d2*.4,clamp(Math.atan2(lx,max(1.5,lz)),-.8,.8)*live*(1-off)*(1-w.stun)+w.stun*sin(t*3)*.3,w.stun*sin(t*2.6)*.25);
      H.s.setScalar(1.42);const beat=1+.05*sin(t*5)*live+w.inhale*.28+w.rear*.18+w.wild*.08-w.sleep*.22-d2*.4;nu.s.setScalar(beat);nu.r.set(t*.5*live,t*.8*live,0);
      const tl=w.tail*live;orb.forEach(({o,s},i)=>{const lie=max(tl,off*.98),wob=w.stun*sin(t*4+i*2)*.5;o.r.z=lerp((i-1)*PI/3+sin(t*.4+i)*.08,0,lie)+wob;o.r.x=lerp(1.2+w.inhale*.2,PI/2+tl*(i-1)*.12*sin(t*9),lie)+wob;o.r.y=0;s.r.z=(S.spin*1.5+i*1.3)*(i%2?-1:1)*(1-off)+off*i;
        o.p.y=lerp(.1,-3.2-T.p.y+4.7+i*.28,max(tl*.98,off));o.p.z=lerp(.3,.1,lie);o.s.setScalar(1+tl*(.55+i*.16)-w.inhale*.28+w.rear*.12+w.wild*.05*sin(t*6+i))});
      for(const q of robe){const sw=sin(t*1.9+q.a*2.3)*.045+S.go*.012*cos(q.a)*-1,fl=q.back?w.fly*.75+w.rear*.35+tl*.55:w.fly*.35+tl*.5+w.rear*.2;q.b.r.set(-(q.t+sw+fl+w.inhale*.08-w.sleep*.02)+max(0,cos(q.a))*T.r.x*.7+(q.back?T.r.x*.55*cos(q.a)*-1*-1:0),q.a,0)}},
    after(S){const {t,live,w}=S;arcs.forEach((f,i)=>{pA.set(...lp[i]).applyMatrix4(T.matrixWorld);pB.set(...hp[i]).applyMatrix4(T.matrixWorld);vc.copy(pB).sub(pA).normalize();const on=hash(S.tick>>1,i,5)<.75*live*(1-w.sleep)?1:0;for(let j=0;j<=8;j++){const v=j/8,e=sin(v*PI);vd.copy(pA).lerp(pB,v);vd.y+=e*(i===2?1.5:.7)+(hash(S.tick,i,j)-.5)*.6*e;vd.z+=(hash(j,S.tick,i)-.5)*.6*e;va.set(0,1,0);vb.set(0,0,1);basis(f[j].matrixWorld,vb,va,vc,vd,on,on)}})},
    pose(S,n,o){const {w}=S;o.y+=w.rear*1.1+w.fly*.5;if(w.tail>.01){const a=n.k*.5;o.lerp(vc.set(sin(a)*3.8,9.2-abs(n.k)*.5,-.5+cos(a)*1.2),w.tail)}},
    rest(S,n,o){const sl=S.w.sleep,t=S.t,a=n.k*.42;o.set(sin(a)*4.6+(1-sl)*sin(t*7+n.p)*.5,.62+S.floor+(1-sl)*(1.6+sin(t*5+n.p*2)*.9),1.2+cos(a)*3.2+(1-sl)*cos(t*6+n.p)*.5)},
    jaws(b,o){for(const {j,s} of b.j)j.r.x=-s*(.1+o*.75)}};
}

/* ================= Химия: Молекула құбыжығы ================= */
function chem(r){
  const GR=C(0x262b33),G2=C(0x4a535f),BO=C(0xb9c4cf),WH=C(0xeef2f4),RE=C(0x9c1f1c),NB=C(0x274a86),GN=C(0x7ce01a),GD=C(0x1d7a14),YE=glow(0xffe23a,1.35),GL=C(0x9fc8d8);
  const B=r.bone(null,0,4.3,0),F=r.bone(B,0,0,0),liq=r.bone(F),face=r.bone(F),bub=[],puff=[],rod=(b,p,q,R,c,n=7,o={})=>{const d=V3(q[0]-p[0],q[1]-p[1],q[2]-p[2]),l=d.length();r.add(b,cyl(R,R,l,n,true),c,{m:along([(p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2],[d.x,d.y,d.z]),g:.6,ao:0,...o})};
  // фуллерен торы: алды ашық кеуде қабырғасы сияқты
  const ph=(1+Math.sqrt(5))/2,A=[],add=(x,y,z)=>{for(const a of x?[-1,1]:[1])for(const b of [-1,1])for(const c of [-1,1]){const v=[x*a,y*b,z*c];A.push(v,[v[1],v[2],v[0]],[v[2],v[0],v[1]])}};add(0,1,3*ph);add(1,2+ph,2*ph);add(ph,2,2*ph+1);
  const RC=2.28,K=RC/Math.sqrt(1+9*ph*ph),at=A.map(v=>v.map(e=>e*K)),ok=at.map(p=>p[2]<.95&&p[1]<1.95);
  at.forEach((p,i)=>{if(!ok[i])return;const q=(i*7)%11;r.add(B,ball(q===3?.36:.31,11,8),q===3?RE:q===6?NB:GR,{m:xform(...p),g:.75});for(let j=i+1;j<60;j++)if(ok[j]&&hypot(p[0]-at[j][0],p[1]-at[j][1],p[2]-at[j][2])<2.1*K)rod(B,p,at[j],.115,G2)});
  // колба, ішінде қайнаған сұйық
  const R=1.78,prof=[[0,-R]];for(let i=1;i<=12;i++){const a=-PI/2+i/12*(PI/2+1.22);prof.push([cos(a)*R,sin(a)*R])}prof.push([.6,1.95],[.56,2.5],[.58,3.1],[.74,3.22],[.74,3.34],[.6,3.38]);
  r.add(F,lathe(prof,30),GL,{L:1,g:1,ao:0});r.add(F,ring(.72,.09,24,7),BO,{m:xform(0,3.3,0,PI/2),g:.9});r.add(F,ring(.6,.07,22,6),G2,{m:xform(0,2.35,0,PI/2),g:.9});
  const lp=[[0,-1.6]];for(let i=1;i<=9;i++){const a=-PI/2+i/9*(PI/2+.5);lp.push([cos(a)*1.6,sin(a)*1.6])}lp.push([.9,.84],[0,.82]);
  r.add(liq,lathe(lp,26),(q,v)=>{q.copy(GD).lerp(GN,clamp((v.y+1.6)/2.3,0,1)).multiplyScalar(.7+.5*noise(v.x*2.2,v.y*2.2,v.z*2.2))},{ao:0,w:.02});
  for(let i=0;i<9;i++){const a=i*2.4;r.add(liq,ball(.13+(i%3)*.06,8,6),GN,{m:xform(cos(a)*(.4+(i%4)*.28),.86,sin(a)*(.4+(i%4)*.28),0,0,0,[1,.7,1])})}
  for(let i=0;i<7;i++){const b=r.bone(F);bub.push(b);r.add(b,ball(.15+(i%3)*.05,9,7),GN,{ao:0})}
  for(let i=0;i<5;i++){const b=r.bone(F);puff.push(b);r.add(b,ball(.55,10,7),glow(0x4fd020,.14),{L:2})}
  // бет: қиғаш көз, өткір тіс
  const FM=(x,y,z,ax=0,ay=0,az=0)=>xform(x,y,z,ax,ay,az);
  for(const s of [-1,1]){const e=FM(s*.62,.22,1.5,-.12,s*.42,0),o=[[-.42,-.16],[.1,-.32],[.46,-.02],[.5,.34],[-.44,.02]],f=p=>s>0?p:p.map(q=>[-q[0],q[1]]).reverse();r.add(face,plate(f(o),.1,.03),C(0x0b1408),{m:e});r.add(face,plate(f(o.map(p=>[p[0]*.74+.01,p[1]*.7+.005])),.16,.03),YE,{m:e});r.add(face,plate(f([[-.05,-.16],[.09,-.14],[.11,.12],[-.03,.05]]),.2,.02),C(0x0b1408),{m:e})}
  r.add(face,plate([[-.98,-.98],[-.45,-.94],[0,-.86],[.45,-.94],[.98,-.98],[.6,-.48],[0,-.3],[-.6,-.48]],.1,.03),C(0x0b1408),{m:FM(0,0,1.62)});
  for(let i=0;i<6;i++){const x=(i-2.5)*.27,y=-.3-abs(x)*.32;r.add(face,cone(.115,.34,4),WH,{m:FM(x,y-.14,1.68,PI),g:.4,ao:0});if(i<5)r.add(face,cone(.09,.24,4),WH,{m:FM(x+.135,-.78-abs(x+.13)*.1,1.68),g:.4,ao:0})}
  // аяқ: шар буындар, қос байланыс
  const limbs=[];for(const s of [-1,1])for(const f of [1,-1]){const l1=2.0,l2=2.15,L=limb(r,B,[s*1.55,-1.25,f*1.15],[s*3.0,.62,f*2.35],l1,l2,[s*.9,1,f*.35],(s>0)===(f>0)?0:PI);L.high=.9;limbs.push(L);
    r.add(L.up,ball(.66,14,10),GR,{g:.8});for(const e of [-1,1]){rod(L.up,[e*.2,0,.1],[e*.2,0,l1],.13,BO);rod(L.lo,[e*.17,0,.1],[e*.17,0,l2],.12,BO)}r.add(L.lo,ball(.56,14,10),f>0?RE:NB,{g:.85});
    r.add(L.up,ball(.24,9,7),WH,{m:xform(0,.62,.5),g:.6});rod(L.up,[0,.1,.4],[0,.62,.5],.08,BO);
    r.add(L.ft,ball(.62,14,10),GR,{g:.8});for(const a of [-.75,0,.75]){r.add(L.ft,ball(.3,10,8),WH,{m:xform(sin(a)*.62,-.3,cos(a)*.62),g:.6});r.add(L.ft,cone(.13,.5,6),G2,{m:xform(sin(a)*1.0,-.42,cos(a)*1.0,PI/2+.3,0,0).multiply(xform(0,0,0)),g:.8})}}
  // тізбек-мойындар: атомдар зигзаг бойымен
  const N=11,zz=j=>(j%2?1:-1)*(j===0?0:.2);
  r.necks(N).forEach((n,i)=>{const h=n.h;
    r.neck(n.f,()=>.115,BO,{segs:6,rings:N,off:u=>[zz(Math.round(u*N)),0],g:.6});
    for(let j=0;j<=N-1;j++){const R=.44-.014*j,c=j%4===2?RE:j===8?NB:GR;r.add(n.f[j],ball(R,12,9),c,{m:xform(zz(j),0,0),g:.75});if(j%2===1&&j<N-1){const s=j%4===1?1:-1;r.add(n.f[j],ball(.2,8,6),WH,{m:xform(zz(j)*1,.62,0),g:.6});rod(n.f[j],[zz(j),.2,0],[zz(j),.62,0],.07,BO,5)}}
    const top=lathe([[.74,.02],[.71,.26],[.55,.52],[.3,.68],[0,.73]],18),bot=lathe([[.7,.02],[.66,.22],[.48,.42],[.24,.53],[0,.56]],18);
    n.j=[1,-1].map(s=>{const j=r.bone(h,0,0,-.48);r.add(j,s>0?top:bot,s>0?GR:G2,{m:xform(0,0,.5,s<0?PI:0,0,0,[1,1,1.12]),g:.85});r.add(j,cyl(.66,.66,.05,18),C(0x0d1c0a),{m:xform(0,s*.02,.5,0,0,0,[1,1,1.12])});r.add(j,cyl(.4,.4,.06,14),GD,{m:xform(0,s*.02,.45,0,0,0,[1,1,1.2])});
      for(let q=-3;q<=3;q++){const a=q*.4;r.add(j,cone(.085,q%3===0?.36:.26,5),WH,{m:xform(sin(a)*.64,-s*.12,.5+cos(a)*.72,s>0?PI:0),g:.5,ao:0})}
      if(s>0)for(const e of [-1,1]){const m=xform(e*.31,.38,1.06,-.42,e*.42,0),f=p=>e>0?p:p.map(q=>[-q[0],q[1]]).reverse();r.add(j,plate(f([[-.24,-.13],[.05,-.2],[.27,.02],[.25,.24],[-.22,.06]]),.12,.02),C(0x0a0d0a),{m});r.add(j,plate(f([[-.17,-.08],[.04,-.12],[.19,.03],[.18,.15],[-.16,.02]]),.2,.02),YE,{m});r.add(j,ball(.25,10,7),i%2?RE:WH,{m:xform(e*.52,.95,-.05),g:.6});rod(j,[e*.32,.5,.25],[e*.52,.95,-.05],.08,BO,6)}return {j,s}})});
  return {hook:B,limbs,pat:'if(vc.g>vc.r*1.6&&vc.g>vc.b*3.)totalEmissiveRadiance+=vc*.42*uPow;',anchor:k=>{const a=k*.55;return [sin(a)*2.0,cos(a)*1.35+.35,-.95]},out:k=>{const a=k*.55;return [sin(a)*2.2,cos(a)*1.8+.8,-.9]},idle:k=>{const a=abs(k),i=k+3;return [k*1.9,8.7-a*a*.36-(i%2)*.3,2.5-a*.2+(i%2)*.7]},hs:k=>k?.9:1.15,
    body(S){const {w,t,live,d2,rk,lx,lz}=S,off=max(w.sleep,d2),run=clamp(S.vf*.02,-.12,.14),boil=(1+w.inhale*1.6+w.wild+w.rear)*live*(1-w.sleep*.9);S.b=(S.b||0)+S.dt*boil;
      B.p.set(w.stun*sin(t*2)*.25,4.3+sin(t*1.8)*.09*live*(1-off)+abs(sin(S.step))*.1*S.walk+w.rear*1.0-w.tail*.95-w.sleep*1.75-w.stun*.75-d2*2.25+w.fly*.3,-w.rear*.7);B.r.set(-w.rear*.42+run+rk.p-w.inhale*.14+w.stun*.2+w.fly*.28+d2*.25,0,rk.r-S.turn*.05*live-S.vs*.02+w.stun*sin(t*1.9)*.24+d2*.4);
      F.s.setScalar(1+w.inhale*.07+sin(t*2.4)*.008*live);liq.r.set(rk.p*-1.6+sin(t*2.1)*.05-S.vf*.012-B.r.x*.6+w.stun*sin(t*4)*.16,t*.3,rk.r*-1.6+sin(t*2.7)*.05-B.r.z*.6+w.stun*cos(t*3.5)*.16);
      const lk=live*(1-off)*(1-w.stun);face.r.set(clamp(Math.atan2(2.6,hypot(lx,lz))*.8,0,.45)*lk+w.sleep*.3+w.stun*.15,clamp(Math.atan2(lx,max(2,lz)),-.7,.7)*lk+w.stun*sin(t*3.4)*.4,w.stun*sin(t*2.2)*.3);face.s.set(1.13,1.13-off*.6,1.02);
      bub.forEach((b,i)=>{const v=(S.b*.32+i/7)%1,a=i*2.4;b.p.set(cos(a)*.42*(1-v*.5),.9+v*2.3,sin(a)*.42*(1-v*.5));b.s.setScalar(sin(min(1,v*1.15)*PI)*.95*(1-off)+.01)});
      puff.forEach((b,i)=>{const v=(S.b*.22+i/5)%1;b.p.set(sin(i*3+v*2)*.5*v,3.4+v*(1.9+w.inhale*1.4),-v*.7);b.s.setScalar((.5+v*1.3+w.inhale*.5)*(v>.93?(1-v)*14:1)*(1-off)+.01)})},
    step(S,L){const {w,t}=S,fr=L.foot.z>0;if(fr&&w.rear>.01){L.F.y+=w.rear*(2.3+sin(t*6+L.ph)*.35);L.F.z+=w.rear*.9;L.tilt-=w.rear*.7}const k=max(w.sleep,S.d2,w.stun*.6);L.F.x*=1+k*.22+w.tail*.12;L.F.z*=1+k*.3},
    pose(S,n,o){const {w}=S;o.y+=w.rear*1.1;if(w.tail>.01){const a=n.k*TAU/7;o.lerp(vc.set(sin(a)*6.5,1.35+S.floor,cos(a)*6.5),w.tail)}},
    back(S,n,a,p,b){const l=S.w.tail;if(l>.01)b.lerp(vc.set(lerp(a.x,p.x,.62),lerp(a.y,p.y,.45)+.5,lerp(a.z,p.z,.62)),l)},
    rest(S,n,o){const sl=S.w.sleep,t=S.t,a=n.k*.4;o.set(sin(a)*5.0+sin(t*2.2+n.p)*.5*S.w.stun*(1-sl),.66+S.floor+(1-sl)*(1.3+(n.i%2)*.8),1.6+cos(a)*3.0+(n.i%2)*.4)},
    head(S,n,h){const l=S.w.tail;if(l>.01)h.rotation.y=lerp(h.rotation.y,n.k*TAU/7,l)},
    jaws(b,o){for(const {j,s} of b.j)j.r.x=-s*(.07+o*.62)}};
}

/* ================= Биология: Вирус патшасы ================= */
function bio(r){
  const SK=C(0x7a2458),SD=C(0x3a1036),SL=C(0xc4587e),PK=C(0xe0436e),CR=C(0xf0c9a0),TH=C(0xfff0dc),LG=C(0x54305e),LJ=C(0xb0406a),GO=C(0xe8a83a),EY=glow(0xd6c400,1.06),HP=glow(0xff2f7a,1.4),TE=C(0x4fc2b4);
  const cap=r.bone(null,0,5.75,0),crown=r.bone(cap,0,0,0),eyes=r.bone(cap),sh=[],P=r.bone(null,0,2.75,0),flowers=[],R=2.0;
  // капсид: жұмсартылған жиырма қырлы қабық
  const ico=new THREE.IcosahedronGeometry(1,0),fn=[],q=ico.attributes.position;for(let i=0;i<60;i+=3){va.set(0,0,0);for(let j=0;j<3;j++){vb.fromBufferAttribute(q,i+j);va.add(vb)}fn.push(va.clone().normalize())}
  const fr=n=>{let a=0,b=0;for(const f of fn){const d=n.dot(f);if(d>a){b=a;a=d}else if(d>b)b=d}return [.7947/a,a-b]},vn=V3();
  r.add(cap,smooth(warp(new THREE.IcosahedronGeometry(1,8),v=>{const [k]=fr(v);v.multiplyScalar(R*lerp(k,.97,.42)*(1+(noise(v.x*5+9,v.y*5,v.z*5)-.5)*.05))})),(c,v)=>{const [,e]=fr(vn.copy(v).normalize()),m=noise(v.x*2.6,v.y*2.6,v.z*2.6);c.copy(SK).lerp(SD,clamp((m-.45)*2.2,0,.75)).lerp(SL,clamp(1-e*9,0,1)*.8)},{w:.05,g:.4});
  r.add(cap,ball(R*1.13,28,18),C(0xff9ac8),{L:1,g:.5,w:.06,ao:0});
  // шип-рецепторлар
  const spike=(b,d,s,big)=>{const m=along([d[0]*R*.93,d[1]*R*.93,d[2]*R*.93],d,s);r.add(b,lathe([[.17,0],[.08,.12],[.07,.5],[.13,.62]],8),big?CR:SL,{m,ao:0,w:.02});for(let i=0;i<3;i++){const a=i*TAU/3;r.add(b,ball(.15,8,6),big?GO:PK,{m:m.clone().multiply(xform(cos(a)*.13,.7,sin(a)*.13)),g:.6,ao:.2})}r.add(b,ball(.11,7,5),big?GO:PK,{m:m.clone().multiply(xform(0,.8,0)),g:.6})};
  for(let i=0;i<38;i++){const d=fib(i,38);if(d[2]>.52&&abs(d[0])<.75&&d[1]>-.8&&d[1]<.75||d[1]<-.78||d[1]>.8)continue;spike(cap,d,1.3,0)}
  // тәж
  r.add(crown,ring(1.12,.16,28,8),GO,{m:xform(0,1.72,0,PI/2),g:.95});r.add(crown,ring(1.18,.07,28,6),CR,{m:xform(0,1.55,0,PI/2),g:.7});
  for(let i=0;i<8;i++){const a=i*PI/4,big=i%2===0,h=big?1.35:.85,c=cos(a),s=sin(a);r.add(crown,tube([[c*1.08,1.7,s*1.08],[c*1.28,1.7+h*.45,s*1.28],[c*1.3,1.7+h*.8,s*1.3],[c*1.18,1.7+h*1.15,s*1.18]],[[.21],[.16],[.09],[.02]],{rings:8,segs:7,color:big?GO:CR}),null,{g:.9});if(big)r.add(crown,ball(.15,10,8),HP,{m:xform(c*1.27,1.78,s*1.27)})}
  // көз бен ауыз
  for(const s of [-1,1]){const m=xform(s*.76,.5,1.5,-.12,s*.42,s*.42);r.add(eyes,ball(.5,20,14),EY,{m:m.clone().multiply(xform(0,0,.05,0,0,0,[1.1,.9,.8]))});r.add(eyes,ball(.2,10,10),C(0x160510),{m:m.clone().multiply(xform(-s*.02,-.07,.35,0,0,-s*.3,[.36,1.6,.7]))});
    r.add(eyes,flat(new THREE.SphereGeometry(.68,16,6,0,TAU,0,PI*.36)),SD,{m:m.clone().multiply(xform(0,.06,.02,.3,0,-s*-.16,[1.1,.95,1.05])),g:.6});r.add(eyes,new THREE.SphereGeometry(.64,16,5,0,TAU,0,PI*.28),SK,{m:m.clone().multiply(xform(0,-.06,0,PI-.3,0,0,[1.1,.9,1])),g:.5});
    r.add(eyes,ball(.17,10,8),EY,{m:xform(s*1.42,-.02,1.22)});r.add(eyes,ball(.2,10,6),SD,{m:xform(s*1.43,.05,1.17),g:.5})}
  // гүл-ауыз: күлтелері бүршік болып жабылады
  const flower=(b,n,R0,L,W,col,inn,T=1)=>{const rad=u=>R0*(.42+.58*sin(PI*min(1,u*.9+.16)))*(u>.8?1-(u-.8)*3.6:1),L1=[];r.add(b,lathe([[0,-.1],[R0*.45*T,-.12],[R0*.5*T,.05],[0,.16*T]],12),HP,{m:xform(0,0,.12,PI/2)});
    for(let i=0;i<n;i++){const a0=i*TAU/n,j=r.bone(b,-sin(a0)*rad(0),cos(a0)*rad(0),0);j.r.order='ZXY';const NU=6,NV=4;
      for(const k of [0,1]){const P=[],pt=(x,y)=>{const u=x/NU,v=(y/NV*2-1)*(u>.75?1-(u-.75)*3:1),a=v*PI/n*1.0,q=rad(u)-(k?.05:0)+(1-v*v)*.05;return [sin(a)*q,cos(a)*q-rad(0),u*L]};for(let x=0;x<NU;x++)for(let y=0;y<NV;y++){const a=pt(x,y),c=pt(x+1,y),d=pt(x+1,y+1),e=pt(x,y+1);if(k)P.push(...a,...d,...c,...a,...e,...d);else P.push(...a,...c,...d,...a,...d,...e)}r.add(j,smooth(geoOf(P)),k?inn:col,{g:.45,ao:.15})}
      for(const s of [-1,1])for(let t=0;t<4;t++){const u=.32+t*.17,v=s*(u>.75?1-(u-.75)*3:1)*.93,a=v*PI/n,q=rad(u);r.add(j,cone(.045*W,.24*W,4),TH,{m:xform(sin(a)*q,cos(a)*q-rad(0)-.08*W,u*L,PI,0,0),g:.5,ao:0})}
      L1.push({j,a:a0})}return L1};
  const mb=r.bone(cap,0,-.72,1.52);mb.r.x=.38;mb.s.set(1.3,1,1);const mouth=flower(mb,6,.8,.5,1.7,SK,C(0x7a1238),.45);r.add(mb,ring(.66,.17,24,7),SD,{m:xform(0,0,.02),g:.5});r.add(mb,cyl(.6,.6,.06,18),C(0x1a0412),{m:xform(0,0,.05,PI/2)});for(let i=0;i<12;i++){const a=i*TAU/12;r.add(mb,cone(.075,.36,4),TH,{m:xform(sin(a)*.5,cos(a)*.5,.16,PI/2,0,0).multiply(xform(0,0,0,.0,0,0)),g:.4,ao:0})}
  // бактериофаг құйрығы: жиырылатын сақиналар, табан тақтасы
  for(let i=0;i<7;i++){const b=r.bone();sh.push(b);r.add(b,lathe([[.4,-.2],[.62,-.12],[.68,0],[.62,.12],[.4,.2]],14),i%2?LG:LJ,{g:.6})}
  r.add(P,lathe([[0,-.62],[.35,-.55],[.95,-.2],[1.12,.05],[.95,.28],[.5,.34],[0,.34]],6),LG,{g:.6});r.add(P,ring(.98,.1,6,6),GO,{m:xform(0,.12,0,PI/2),g:.9});r.add(P,cone(.3,1.1,8),CR,{m:xform(0,-1.0,0,PI),g:.8});r.add(P,ball(.34,12,8),HP,{m:xform(0,-.52,0)});
  // алты өрмекші аяқ
  const limbs=[];for(let i=0;i<6;i++){const a=PI/6+i*PI/3,l1=3.0,l2=4.55,L=limb(r,P,[sin(a)*.95,.05,cos(a)*.95],[sin(a)*4.0,0,cos(a)*3.8],l1,l2,[sin(a)*.25,1,cos(a)*.25],i%2?0:PI);L.yaw=a;L.high=1.1;L.a=a;limbs.push(L);
    const Z=xform(0,0,0,PI/2);r.add(L.up,lathe([[.12,-.1],[.3,.05],[.24,.6],[.2,1.6],[.27,2.6],[.2,3.05]],9),LG,{m:Z,g:.6,ao:0});r.add(L.up,ball(.36,12,9),LJ,{m:xform(0,0,3.0),g:.7});r.add(L.lo,lathe([[.24,0],[.17,.8],[.15,2.2],[.19,3.2],[.12,4.0],[.015,4.6]],9),(c,v)=>c.copy(LG).lerp(CR,clamp((v.z-2.7)/1.6,0,1)),{m:Z,g:.6,ao:0});
    for(let k=0;k<3;k++)r.add(L.lo,cone(.08,.42,5),CR,{m:xform(0,.2,.7+k*.75,-.5),g:.5});r.add(L.up,cone(.12,.7,6),CR,{m:xform(0,.42,3.05,-.25),g:.6})}
  // ДНҚ қармалауыштар
  const N=16,TU=3.1,off=(s)=>u=>{const a=u*TU*TAU+(s?PI:0),q=.3-.09*u;return [cos(a)*q,sin(a)*q]};
  r.necks(N).forEach(n=>{const h=n.h;for(const s of [0,1])r.neck(n.f,u=>.125-.035*u,s?PK:CR,{segs:6,rings:48,off:off(s),g:.55});
    for(let j=0;j<N;j++){const u=j/N,a=u*TU*TAU,q=.3-.09*u;for(const s of [-1,1])r.add(n.f[j],cyl(.055,.055,q,5,true),s>0?TE:GO,{m:xform(0,0,0,0,0,a+PI/2).multiply(xform(0,s*-q/2,0)),g:.3,ao:0})}
    r.add(h,lathe([[.12,-.55],[.2,-.4],[.42,-.1],[.36,.12]],12),LJ,{m:xform(0,0,0,PI/2),g:.5});for(let i=0;i<4;i++){const a=PI/4+i*PI/2;r.add(h,cone(.11,.7,4),TE,{m:xform(sin(a)*.45,cos(a)*.45,-.2,PI/2-.2,0,0).multiply(xform(0,0,0)),g:.4})}
    n.j=flower(h,4,.56,1.45,1,PK,C(0xffa0b4))});
  const open=(L,o)=>{for(const {j,a} of L)j.r.set(-o,0,a)};
  return {hook:cap,limbs,anchor:k=>{const a=k*.62;return [sin(a)*1.75,-.35-cos(a)*-.75,-cos(a)*1.45]},out:k=>{const a=k*.62;return [sin(a)*2.7,1.5+(3-abs(k))*.6,-1.5*cos(a)]},idle:k=>{const a=abs(k),i=k+3;return [k*2.0,8.9-a*a*.42-(i%2)*.2,1.9+(i%2)*.7+(a>2?.7:0)]},hs:k=>k?.95:1.2,
    pat:'if(gk<.5){float cn=bn(vB*11.);vc*=.78+.44*smoothstep(.02,.2,abs(cn-.5))*(.6+.4*bn(vB*4.));}',
    body(S){const {w,t,live,d2,rk,lx,lz}=S,off=max(w.sleep,d2),run=clamp(S.vf*.022,-.13,.15),lk=live*(1-off)*(1-w.stun);
      P.p.set(w.stun*sin(t*1.7)*.35,2.75+sin(t*1.7)*.1*live*(1-off)+w.rear*1.15-w.tail*1.35-w.sleep*1.75-w.stun*.95-d2*2.0+w.fly*.5+abs(sin(S.step))*.12*S.walk,-w.rear*.8);P.r.set(-w.rear*.45+run+rk.p*.6+w.fly*.5,0,rk.r*.6+w.stun*sin(t*1.7)*.2);
      const len=3.0-w.inhale*.75+w.rear*.35+w.wild*.12*sin(t*5)-w.sleep*.85-w.stun*.35-w.tail*.55-d2*.9;va.set(0,len,0).applyEuler(P.r);cap.p.copy(P.p).add(va);cap.p.x+=sin(t*1.1)*.16*live*(1-off)+w.stun*sin(t*2.4)*.5;cap.p.z+=.1+run*2+d2*1.3+w.stun*.4;
      cap.r.set(-w.rear*.3+run+rk.p*1.2-w.inhale*.25+w.stun*.25+w.sleep*.3+w.fly*.35+d2*.75+clamp(Math.atan2(3.4,hypot(lx,lz))*.45,0,.25)*lk,clamp(Math.atan2(lx,max(2,lz)),-.7,.7)*.7*lk,rk.r*1.2-S.turn*.06*live+w.stun*sin(t*2.4)*.3+d2*.3);
      const pu=1+sin(t*2.6)*.022*live+w.inhale*.13+w.wild*.03*sin(t*7);cap.s.set(pu,2-pu+w.inhale*.16,pu);crown.p.y=w.inhale*.12+w.rear*.12;crown.r.y=sin(t*.6)*.1;eyes.s.set(1,1-off*.5+w.rear*.1,1);
      sh.forEach((b,i)=>{const v=(i+.6)/7.4;b.p.copy(P.p).lerp(cap.p,v*.82+.04);b.p.x+=sin(t*2+i*.7)*.03*live;b.r.copy(P.r);const q=1+(3.0-len)*.13+sin(t*2.6-i*.8)*.03*live;b.s.set(q,len/3.0,q)});
      open(mouth,.62+max(w.rear*.75,w.inhale*.6,w.wild*.25,w.fly*.4)+max(0,sin(t*1.4))*.16*live*(1-off)+d2*.3)},
    step(S,L){const {w,t}=S,c=cos(L.a);if(c>.4&&w.rear>.01){L.F.y+=w.rear*(3.3+sin(t*7+L.ph)*.5);L.F.z+=w.rear*1.2;L.F.x*=1+w.rear*.25}const o=1+w.tail*.72+w.sleep*.16+w.stun*.22+S.d2*.5;L.F.x*=o;L.F.z*=o;if(w.tail>.01)L.F.y+=w.tail*.35*(1-S.walk);if(S.d2>0){L.F.y+=S.d2*sin(L.ph+L.a*3)*.25+S.d2*.3}},
    pose(S,n,o){const {w}=S;o.y+=w.rear*1.2+w.fly*.4;if(w.tail>.01){const a=n.k*.8;o.lerp(vc.set(sin(a)*3.4,6.6-abs(n.k)*.2,-1.5-cos(a)*1.5),w.tail)}},
    rest(S,n,o){const sl=S.w.sleep,t=S.t,a=n.k*.44;o.set(sin(a)*4.6+sin(t*2.1+n.p)*.6*S.w.stun*(1-sl),.62+S.floor+(1-sl)*(1.5+(n.i%2)*.9+sin(t*2.7+n.p)*.3),1.3+cos(a)*3.1)},
    head(S,n,h){if(S.w.sleep>.01)h.rotation.x+=S.w.sleep*.1},
    jaws(b,o){open(b.j,.02+o*.95)}};
}

/* ================= География: Жанартау титаны ================= */
function geo(r){
  const BA=C(0x3a3234),BR=C(0x5e4d42),AS=C(0x857568),DK=C(0x211c20),LV=glow(0xff5a0c,1.35),LH=glow(0xffa020,1.8),LD=glow(0xe03806,1.06),TT=C(0xcabba6);
  const B=r.bone(null,0,4.2,-.35),H=r.bone(B,0,.75,2.35),jw=r.bone(H,0,-.28,.1),lake=r.bone(B,0,3.05,-.55),plume=[],emb=[],jet=r.bone(B,0,-2.1,0);
  // тау денесі: қырлы беткей, жарықтарымен лава ағады
  const NA=44,NH=15,CZ=-.55,P=[],K=[[0,2.35],[.12,2.75],[.3,2.62],[.55,2.0],[.8,1.52],[1,1.3]],rad=u=>{let i=0;while(i<K.length-2&&u>K[i+1][0])i++;const t=clamp((u-K[i][0])/(K[i+1][0]-K[i][0]),0,1);return lerp(K[i][1],K[i+1][1],t)};
  const pt=(i,j)=>{const a=(i%NA)/NA*TAU,u=j/NH,rg=abs(sin(a*4.5+noise(cos(a)*2,u*3,sin(a)*2)*3.2)),n=noise(cos(a)*3+5,u*7,sin(a)*3),R=rad(u)*(1+(rg-.5)*.17*(1-u*.4)+(n-.5)*.2),y=-2.5+u*5.75+(u>.96?(n-.5)*.75:(n-.5)*.22);return [sin(a)*R,y,cos(a)*R*.88+CZ*u]};
  for(let j=0;j<NH;j++)for(let i=0;i<NA;i++){const a=pt(i,j),b=pt(i+1,j),c=pt(i+1,j+1),d=pt(i,j+1);if((i+j)%2)P.push(...a,...b,...c,...a,...c,...d);else P.push(...a,...b,...d,...b,...c,...d)}
  for(let i=0;i<NA;i++){const a=pt(i,0),b=pt(i+1,0);P.push(...b,...a,0,-3.1,.05)}
  const flow=[.35,1.35,2.5,3.6,4.7,5.75],cur=(a,u,k)=>{const m=flow[k]+sin(u*9+k*2)*.16;return abs(Math.atan2(sin(a-m),cos(a-m)))*rad(u)};
  r.add(B,geoOf(P),(q,v)=>{const u=(v.y+2.5)/5.75,a=Math.atan2(v.x,(v.z-CZ*u)/.88),n=noise(v.x*2,v.y*2,v.z*2);q.copy(BR).lerp(BA,clamp(u*1.1-.1+(n-.5)*.6,0,1)).lerp(AS,clamp((n-.62)*2.4,0,.6));if(u>.86)q.lerp(DK,.6);let w=9;for(let k=0;k<6;k++)w=min(w,cur(a,u,k)-(.05+.15*u)*(u>.2+.1*(k%3)?1:0));if(w<0&&u<1.02)q.copy(LV).lerp(LH,clamp(-w*8,0,1))},{ao:0});
  {const I=[],n=NA;for(let j=0;j<3;j++)for(let i=0;i<n;i++){const f=(i,j)=>{const p=pt(i,NH),k=1-j*.24;return [p[0]*k,p[1]-j*j*.13-j*.08,(p[2]-CZ)*k+CZ]},a=f(i,j),b=f(i+1,j),c=f(i+1,j+1),d=f(i,j+1);I.push(...a,...b,...c,...a,...c,...d)}r.add(B,geoOf(I),(q,v)=>q.copy(DK).lerp(LD,v.y<2.95?1:.15),{ao:0})}
  r.add(lake,cyl(.95,.95,.1,20),LH);r.add(lake,cone(1.05,1.5,18),glow(0xff4a08,.22),{L:2,m:xform(0,.7,0,PI)});
  for(let i=0;i<6;i++){const b=r.bone(B);plume.push(b);r.add(b,ball(.8,10,7),glow(0xff3a08,.13),{L:2})}for(let i=0;i<8;i++){const b=r.bone(B);emb.push(b);r.add(b,rock(.2+(i%3)*.07,i+40,[1,1,1],6,1),i%2?LV:DK,{ao:0})}
  // бұлшықет орнындағы жартастар
  const rk=(b,R,seed,s,x,y,z,rz=0,c=null,cuts=10,det=3)=>{const base=c||(seed%3===0?AS:seed%3===1?BR:BA);r.add(b,rock(R,seed,s,cuts,det),(q,v)=>{q.copy(base).lerp(BA,clamp(noise(v.x*2.2,v.y*2.2,v.z*2.2)*1.3-.35,0,.8))},{m:xform(x,y,z,0,0,rz),ao:.4})};
  for(const s of [-1,1]){rk(B,1.35,s+5,[1.12,1,1.05],s*2.35,1.05,.35,s*-.2);rk(B,.85,s+11,[1.1,.8,1],s*2.2,2.15,.1,s*-.4,DK);rk(B,1.2,s+21,[1,1,.75],s*1.0,-.25,1.55,s*.15,BR);rk(B,.95,s+31,[1,1,.8],s*.85,-1.4,1.45,s*.2,AS);
    for(let i=0;i<3;i++)r.add(B,chisel(cone(.3-i*.05,1.3-i*.25,5),[[1,0,0,.2]]),DK,{m:xform(s*(2.35+i*.3),2.75-i*.75,-.15-i*.35,-.2,i,s*(-.35-i*.35)),ao:.2})}
  rk(B,1.5,8,[1.25,.85,1],0,-2.1,-.1);
  // бас: қас жартасы астында жанған көз, жақ ішінде лава
  r.add(H,chisel(new THREE.IcosahedronGeometry(1,6).scale(1.05,.95,1.0),[[.55,.1,.83,.78],[-.55,.1,.83,.78],[0,.55,.83,.84],[.9,.2,.1,.86],[-.9,.2,.1,.86],[0,-1,0,.42],[0,.98,.2,.74],[.6,.6,.2,.84],[-.6,.6,.2,.84]].map(n=>{const l=hypot(n[0],n[1],n[2]);return [n[0]/l,n[1]/l,n[2]/l,n[3]]})),(q,v)=>q.copy(AS).lerp(BR,noise(v.x*3,v.y*3,v.z*3)*.7).multiplyScalar(1.25),{});
  for(const s of [-1,1]){const e=xform(s*.42,.1,.8,0,s*.55,0),f=p=>s>0?p:p.map(q=>[-q[0],q[1]]).reverse();r.add(H,plate(f([[-.32,-.12],[.1,-.2],[.4,.02],[.42,.24],[-.3,.05]]),.12,.02),DK,{m:e});r.add(H,plate(f([[-.24,-.08],[.08,-.13],[.32,.03],[.32,.16],[-.22,.03]]),.2,.02),LH,{m:e});
    r.add(H,plate(f([[-.42,.02],[.5,.24],[.56,.5],[-.36,.34]]),.55,.1),DK,{m:e});r.add(H,chisel(cone(.24,1.15,5),[[1,0,0,.16]]),DK,{m:xform(s*.72,.85,-.1,-.35,0,-s*.55)});r.add(H,cone(.12,.42,5),TT,{m:xform(s*.42,-.5,.72,PI)});r.add(H,cone(.09,.28,5),TT,{m:xform(s*.16,-.46,.84,PI)});
    r.add(jw,cone(.13,.46,5),TT,{m:xform(s*.27,.02,.86)});r.add(jw,cone(.1,.3,5),TT,{m:xform(s*.58,.0,.55)})}
  r.add(H,cbox(1.2,.16,1.1,.05),LV,{m:xform(0,-.4,.2)});r.add(jw,rock(.85,17,[1.0,.45,1.0],9,3),(q,v)=>q.copy(BR).lerp(BA,noise(v.x*3,v.y*3,v.z*3)),{m:xform(0,-.3,.22)});r.add(jw,cbox(1,.1,.8,.03),LH,{m:xform(0,-.02,.3)});
  // қол: горилладай жерге тіреледі; қысқа артқы аяқ
  const limbs=[];for(const s of [-1,1]){const A=limb(r,B,[s*2.5,.75,.55],[s*3.35,.95,2.35],2.35,2.35,[s*1,.15,-.65],s>0?0:PI);A.arm=s;A.high=1.0;A.yaw=s*-.1;limbs.push(A);
    r.add(A.up,ball(.62,10,8),LV,{m:xform(0,0,.25)});rk(A.up,.88,s+51,[.95,.95,1.15],0,0,1.0);r.add(A.lo,ball(.62,10,8),LV);rk(A.lo,.72,s+61,[1,1,.75],s*.1,.12,.12,0,DK);rk(A.lo,1.0,s+71,[1.0,1.02,1.2],0,0,1.25);r.add(A.lo,ball(.62,10,8),LV,{m:xform(0,0,2.2)});
    rk(A.ft,.98,s+81,[1.05,.85,1.0],0,-.05,.1);for(let i=0;i<4;i++)rk(A.ft,.36,i+90,[.85,1.15,1.1],(i-1.5)*.46,-.42,.85,0,i%2?AS:BR,7,2);rk(A.ft,.34,95,[.8,.9,1.3],-s*.95,-.35,.35,0,AS,7,2);
    const L=limb(r,B,[s*1.35,-1.75,-.75],[s*1.75,.42,-1.35],1.35,1.35,[s*.7,0,1],s>0?PI:0);limbs.push(L);rk(L.up,.85,s+101,[1,1,1.1],0,0,.6);r.add(L.lo,ball(.45,9,7),LV);rk(L.lo,.72,s+111,[1,1,1.15],0,0,.7);rk(L.ft,.72,s+121,[1.05,.6,1.35],0,-.05,.3)}
  // лава мойындар мен тас жыландар
  const N=11;r.necks(N).forEach((n,i)=>{const h=n.h;
    r.neck(n.f,u=>.33-.1*u,(u,j)=>j%2?LV:LD,{segs:8,rings:22});
    for(let j=0;j<N;j++){const R=.56-.02*j;r.add(n.f[j],warp(rock(R,i*13+j,[1.05,.95,.72],8,1),v=>{if(v.y<-.12)v.y=-.12-(v.y+.12)*.2}),j%3?BA:BR,{m:xform(0,.1,0,0,0,(hash(i,j,1)-.5)*.5),ao:.35});if(j%2)r.add(n.f[j],cone(.13,.5,4),DK,{m:xform(0,R*.95+.08,0,-.5)})}
    const wd=(g,b)=>warp(g,v=>{const k=clamp((v.z+.4)/1.7,0,1);v.x*=1-.48*k;v.y*=1-(b?.5:.42)*k});
    r.add(h,wd(warp(rock(.8,i+200,[.92,.62,1.55],10,3),v=>{if(v.y<-.05)v.y=-.05}),0),(q,v)=>q.copy(i%2?BR:BA).lerp(AS,clamp(v.y*1.2,0,.6)),{m:xform(0,.05,.3)});
    for(const s of [-1,1]){r.add(h,cone(.15,.85,5),DK,{m:xform(s*.4,.55,-.55,-1.0,0,-s*.3)});{const m=xform(s*.3,.27,.95,-.55,s*.55,0),f=p=>s>0?p:p.map(q=>[-q[0],q[1]]).reverse();r.add(h,plate(f([[-.18,-.1],[.06,-.13],[.24,.06],[.22,.18],[-.16,.05]]),.3,.02),LH,{m});r.add(h,plate(f([[-.24,.04],[.28,.18],[.32,.36],[-.2,.24]]),.45,.06),DK,{m});r.add(h,ball(.05,6,5),LV,{m:xform(s*.12,.17,1.42)})}for(let q=0;q<4;q++)r.add(h,cone(.07,q===3?.34:.2,4),TT,{m:xform(s*(.42-q*.07),-.08,.5+q*.28,PI),ao:0})}
    r.add(h,cbox(.62,.07,1.3,.02),LV,{m:xform(0,-.03,.45)});
    const j=r.bone(h,0,-.12,-.35);r.add(j,wd(rock(.7,i+220,[.9,.36,1.6],9,2),1),DK,{m:xform(0,-.12,.62)});r.add(j,cbox(.5,.06,1.1,.02),LH,{m:xform(0,.08,.65)});for(const s of [-1,1])for(let q=0;q<3;q++)r.add(j,cone(.06,.2,4),TT,{m:xform(s*(.36-q*.07),.16,.75+q*.3),ao:0});n.j=j});
  return {hook:B,limbs,anchor:k=>{const a=k*.62;return [sin(a)*.95,2.85,-.6+(1-cos(a))*-.7-.15]},out:k=>{const a=k*.62;return [sin(a)*2.5,2.0+(3-abs(k))*.3,-.6]},idle:k=>{const a=abs(k),i=k+3;return [k*1.9,9.1-a*a*.33-(i%2)*.3,2.1+(i%2)*.7+a*.15]},hs:k=>k?.92:1.2,
    pat:'if(gk<.5){float cr=bn(vB*3.1),c2=1.-smoothstep(.012,.05,abs(cr-.5));vc*=.72+.5*bn(vB*13.);totalEmissiveRadiance+=vec3(2.4,.5,.06)*c2*smoothstep(.5,.66,bn(vB*1.3+5.))*uPow;}',
    body(S){const {w,t,live,d2,rk,lx,lz}=S,off=max(w.sleep,d2),run=clamp(S.vf*.016,-.1,.12);S.b=(S.b||0)+S.dt*(1+w.inhale*1.5+w.wild+w.rear*1.5)*live;
      B.p.set(sin(S.step)*.14*S.walk+w.stun*sin(t*1.5)*.2,4.2+sin(t*1.4)*.06*live*(1-off)+abs(sin(S.step))*.1*S.walk+w.rear*.95-w.sleep*1.65-w.stun*1.25-d2*2.2+w.fly*.4-w.tail*.35,-.35-w.rear*.9-w.sleep*.2);B.r.set(-w.rear*.62+run+rk.p-w.inhale*.16+w.stun*.26+w.sleep*.3+w.fly*.3+d2*.3,sin(S.step)*.09*S.walk,rk.r-S.turn*.04*live-S.vs*.015+sin(S.step)*.05*S.walk+w.stun*sin(t*1.8)*.12+d2*.28);
      const gr=1+w.inhale*.06+sin(t*1.4)*.008*live;B.s.set(gr,1+w.inhale*.04,gr);const lk=live*(1-off)*(1-w.stun);H.r.set(clamp(Math.atan2(2.6,hypot(lx,lz))*.7,0,.4)*lk+w.rear*.35+w.stun*.35+w.sleep*.35-w.inhale*.3,clamp(Math.atan2(lx,max(2,lz)),-.75,.75)*lk+w.stun*sin(t*2.6)*.35,rk.r+w.stun*sin(t*2)*.2);H.p.y=.95-w.sleep*.45;H.s.setScalar(1.24);
      jw.r.x=.05+max(w.rear*.75,w.inhale*.3,w.wild*.2,w.stun*.35,w.fly*.4)+max(0,sin(t*1.2))*.09*live*(1-off);lake.s.set(1,1+w.rear*.8+w.inhale*.6+w.wild*.3+sin(t*6)*.06-off*.95,1);
      plume.forEach((b,i)=>{const v=(S.b*.2+i/6)%1;b.p.set(sin(i*2.3+v*2)*.45*(1+v),3.3+v*(2.4+w.rear*1.5),-.6-v*1.5);b.s.setScalar((.55+v*1.15)*(v>.9?(1-v)*10:1)*(1-off*.8))});
      emb.forEach((b,i)=>{const v=(S.b*.42+i/8)%1,a=i*2.4;b.p.set(sin(a)*v*2.6,3.2+v*5.2-v*v*6.2+w.rear*v*1.5,-.55+cos(a)*v*2.4);b.r.set(t*3+i,t*2,0);b.s.setScalar(min(1,(1-v)*5)*(1-off)+.001)})},
    step(S,L){const {w,t}=S,k=max(w.sleep,S.d2);if(L.arm){const s=L.arm;L.F.x+=s*(w.tail*4.2-w.sleep*.35+w.stun*.5+k*.2);L.F.z+=-w.tail*1.9+w.sleep*.35+w.stun*.7+w.rear*1.0;L.F.y+=w.rear*(6.2+sin(t*9+s)*.12)+w.tail*(1.0-S.walk*.4)-k*.12;L.tilt-=w.rear*.9;L.yaw=s*(-.1+w.tail*1.45)}else if(w.rear>.01)L.F.z-=w.rear*.35},
    pose(S,n,o){const {w}=S;o.y+=w.rear*.9+w.fly*.3;if(w.tail>.01){const a=n.k*.7;o.lerp(vc.set(sin(a)*3.4,8.4-abs(n.k)*.25,-2.2+cos(a)*1.2),w.tail)}},
    rest(S,n,o){const sl=S.w.sleep,t=S.t,k=n.k;o.set(k*1.5+(k?Math.sign(k)*.9:0)+sin(t*2+n.p)*.4*S.w.stun*(1-sl),lerp(2.0+(n.i%2)*.8,abs(k)>1?.9:3.1-abs(k)*.5,sl)+S.floor,lerp(4.2,abs(k)>1?2.4:3.6,sl)-abs(k)*.35+(n.i%2)*.3)},
    jaws(b,o){b.j.r.x=.05+o*.7}};
}

/* ================= Математика: Алып көпжақ ================= */
function math(r){
  const WH=C(0xe9ecf4),W2=C(0xb9c1d6),NV=C(0x1c2550),BU=C(0x3358c8),GO=C(0xe9b23a),GD=glow(0xff9c12,1.22),BL=glow(0x2f6cff,1.35),BB=glow(0x78b0ff,2);
  const D=r.bone(null,0,5.0,0),core=r.bone(D),fc=[],eyes=[],belt=r.bone(null,0,5,0),RI=1.92,RP=1.44,crown=r.bone(D,0,2.75,0);
  const pent=(R,a0=PI/2+PI/5)=>Array.from({length:5},(_,i)=>[cos(a0+i*TAU/5)*R,sin(a0+i*TAU/5)*R]);
  r.add(core,new THREE.IcosahedronGeometry(1.5,0),(q,v)=>q.copy(BL).multiplyScalar(.85+.3*hash(Math.round(v.x*9),Math.round(v.y*9),1)));r.add(core,new THREE.IcosahedronGeometry(2.0,1),glow(0x3a6cff,.4),{L:2});
  // додекаэдр: он екі қақпақ, алтын жиек
  const T1=1.10715,nm=[[0,0,1]];for(let i=0;i<5;i++){const a=PI/2+i*TAU/5;nm.push([sin(T1)*cos(a),sin(T1)*sin(a),cos(T1)])}for(let i=0;i<5;i++){const a=PI/2+PI/5+i*TAU/5;nm.push([sin(T1)*cos(a),sin(T1)*sin(a),-cos(T1)])}nm.push([0,0,-1]);
  const DG=[null,7,3,8,2,5,4,6,9,1,0,null];
  nm.forEach((n,i)=>{const b=r.bone(D),z=V3(...n),f=n[2]>0?1:-1,y=V3(0,0,f).addScaledVector(z,-f*n[2]);if(y.length()<.01)y.set(0,1,0);y.normalize();const x=V3().crossVectors(y,z);b.r.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));fc.push({b,n:z,i,r0:b.r.clone(),a:i*TAU/12});
    r.add(b,plate(pent(RP),.3,.1),GO,{m:xform(0,0,-.1),g:1,ao:.1});r.add(b,plate(pent(RP*.86),.3,.07),i%2||!i?WH:W2,{g:.55,ao:.12});r.add(b,plate(pent(RP*.6),.1,.03),i?BU:NV,{m:xform(0,0,.13),g:.6,ao:.1});
    if(DG[i]!=null){r.add(b,digit(DG[i],.15,.12),GO,{m:xform(0,0,.2,0,0,Math.atan2(-x.y,y.y),[1.25,1.25,1]),g:1,ao:0})}});
  // алдыңғы қақпақтағы бет: ∞ көз, бұрышты қас, үшбұрыш тістер
  const F=fc[0].b,le=LOOP(30).map(p=>[p[0]*1.0,p[1]*1.05]);r.add(F,plate([[-1.2,-.12],[-.75,-.48],[.75,-.48],[1.2,-.12],[1.12,.5],[-1.12,.5]],.16,.05),NV,{m:xform(0,.1,.2),g:.7});r.add(F,stroke(le,.15,.12,{closed:true}),GD,{m:xform(0,.1,.32)});
  for(const s of [-1,1]){const e=r.bone(F,s*.56,.1,.33);eyes.push(e);r.add(e,new THREE.OctahedronGeometry(.17,0),BB,{ao:0});r.add(F,plate(s>0?[[-.1,-.16],[1.0,.3],[.92,.56],[-.08,.12]]:[[-1.0,.3],[.1,-.16],[.08,.12],[-.92,.56]],.34,.07),GO,{m:xform(s*.16,.42,.34),g:1})}
  const jaw=r.bone(F,0,-.62,.12);for(let i=0;i<5;i++){const x=(i-2)*.27;r.add(F,cone(.14,.3,4),GD,{m:xform(x,-.5,.26,PI,PI/4,0)});if(i<4)r.add(jaw,cone(.13,.26,4),GO,{m:xform(x+.135,-.06,.16,0,PI/4,0),g:.9})}r.add(jaw,plate([[-.6,.02],[-.42,-.28],[0,-.42],[.42,-.28],[.6,.02]],.26,.07),W2,{m:xform(0,-.12,.08),g:.6});
  // тәж: алтын пирамида, айналасында цифр белдеуі
  r.add(crown,cone(.62,1.5,4),GO,{m:xform(0,.55,0),g:1});r.add(crown,cone(.62,.5,4),GO,{m:xform(0,-.45,0,PI),g:1});for(let i=0;i<4;i++){const a=PI/4+i*PI/2;r.add(crown,cone(.24,.8,4),W2,{m:xform(cos(a)*1.0,.0,sin(a)*1.0),g:.7});r.add(crown,cone(.24,.3,4),GO,{m:xform(cos(a)*1.0,-.55,sin(a)*1.0,PI),g:1})}
  for(let i=0;i<10;i++){const a=i*TAU/10;r.add(belt,digit(i,.2,.16),GD,{m:xform(sin(a)*3.65,0,cos(a)*3.65,0,a,0,[1.15,1.15,1]),ao:0})}
  r.add(belt,ring(3.65,.03,60,4),BL,{m:xform(0,-.62,0,PI/2)});r.add(belt,ring(3.65,.03,60,4),BL,{m:xform(0,.62,0,PI/2)});
  // төрт тірек: призма сан, төңкерілген обелиск балтыр
  const pr=(a,b,l,n=4)=>flat(new THREE.CylinderGeometry(b,a,l,n,1)).rotateY(PI/n).rotateX(PI/2).translate(0,0,l/2),limbs=[];
  for(const s of [-1,1])for(const f of [1,-1]){const L=limb(r,D,[s*1.35,-1.25,f*.95],[s*2.75,.05,f*2.35],2.1,3.6,[s*1,.9,f*.55],(s>0)===(f>0)?0:PI);L.high=.9;limbs.push(L);
    r.add(L.up,new THREE.OctahedronGeometry(.62,0),GO,{g:1});r.add(L.up,pr(.42,.56,1.25,6),WH,{m:xform(0,0,.45),g:.55,ao:.1});r.add(L.up,pr(.64,.64,.16,6),GO,{m:xform(0,0,1.0),g:1});r.add(L.lo,new THREE.OctahedronGeometry(.62,0),GO,{g:1});
    r.add(L.lo,pr(.36,.66,.7),W2,{m:xform(0,0,.1),g:.6,ao:.1});r.add(L.lo,pr(.7,.7,.12),GO,{m:xform(0,0,.78),g:1});r.add(L.lo,pr(.64,.16,2.2),WH,{m:xform(0,0,.88),g:.55,ao:.1});r.add(L.lo,pr(.24,.02,.6),GO,{m:xform(0,0,3.02),g:1});for(const q of [-1,1])r.add(L.lo,cbox(.05,.05,1.4,.01),GD,{m:xform(q*.36,.36,1.75,.12,-q*.12)})}
  // қол: призма тізбегі, ұшында таңбасы бар қысқыш
  const bar=(w=1)=>cbox(w,.26,.22,.05),dot=()=>new THREE.OctahedronGeometry(.18,0),
    SG=[(h,m)=>{r.add(h,bar(1.0),GD,{m});r.add(h,cbox(.26,1.0,.2,.05),GD,{m})},(h,m)=>{r.add(h,bar(1.05),GD,{m})},(h,m)=>{for(const a of [PI/4,-PI/4])r.add(h,bar(1.15),GD,{m:m.clone().multiply(xform(0,0,0,0,0,a))})},
      (h,m)=>{const q=[...arcPts(-.42,-.02,.0,.0,0,0,1)];r.add(h,stroke(LOOP(26).map(p=>[p[0]*.85,p[1]*1.0]),.2,.2,{closed:true}),GD,{m})},(h,m)=>{r.add(h,bar(1.0),GD,{m});for(const s of [-1,1])r.add(h,dot().scale(1.2,1.2,1),GD,{m:m.clone().multiply(xform(0,s*.42,0))})},
      (h,m)=>{r.add(h,cbox(1.1,.2,.22,.05),GD,{m:m.clone().multiply(xform(0,.38,0))});r.add(h,cbox(.2,.85,.2,.05),GD,{m:m.clone().multiply(xform(-.25,-.05,0))});r.add(h,stroke([[.27,.35],[.25,-.25],[.32,-.42],[.48,-.4]],.2,.2),GD,{m})},(h,m)=>r.add(h,stroke([[-.62,-.05],[-.42,.05],[-.2,-.46],[.12,.46],[.68,.46]],.18,.2),GD,{m})];
  const N=12;r.necks(N).forEach((n,i)=>{const h=n.h;r.neck(n.f,()=>.1,BL,{segs:4,rings:N});
    for(let j=1;j<N;j+=2){const R=.46-.018*j,k=(j>>1)%2;r.add(n.f[j],pr(R*.86,R,1.35,k?3:6),k?BU:NV,{m:xform(0,0,-.68),g:.7,ao:.1});r.add(n.f[j],pr(R*1.12,R*1.12,.16,k?3:6),GO,{m:xform(0,0,.5),g:1,ao:0});r.add(n.f[j],pr(R*.98,R*.98,.14,k?3:6),GO,{m:xform(0,0,-.72),g:1,ao:0})}
    // бас: екі пирамида жақ, үстінде таңба
    const half=s=>{const q=[[0,0,1.35],[.62,0,.1],[0,0,-.75],[-.62,0,.1],[0,s*.62,-.05]],T=[[0,1,4],[1,2,4],[2,3,4],[3,0,4]],P=[];for(const [a,b,c] of T){if(s>0)P.push(...q[a],...q[b],...q[c]);else P.push(...q[b],...q[a],...q[c])}if(s>0)P.push(...q[2],...q[1],...q[0],...q[3],...q[2],...q[0]);else P.push(...q[0],...q[1],...q[2],...q[0],...q[2],...q[3]);return geoOf(P)};
    n.j=[1,-1].map(s=>{const j=r.bone(h,0,s*.03,-.45);r.add(j,half(s),(q,v,m)=>q.copy(m.y*s<-.5?BL:s>0?WH:W2),{m:xform(0,0,.45),g:.6,ao:0});
      for(const [a,b] of [[[0,0,1.38],[.64,0,.1]],[[0,0,1.38],[-.64,0,.1]],[[.64,0,.1],[0,0,-.78]],[[-.64,0,.1],[0,0,-.78]],[[0,s*.64,-.05],[0,0,1.38]],[[0,s*.64,-.05],[.64,0,.1]],[[0,s*.64,-.05],[-.64,0,.1]]])r.add(j,cyl(.05,.05,hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),5,true),GO,{m:xform(0,0,.45).multiply(along([(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],[b[0]-a[0],b[1]-a[1],b[2]-a[2]])),g:1,ao:0});
      for(const e of [-1,1])for(let q=0;q<4;q++)r.add(j,cone(.07,.24,4),GO,{m:xform(e*(.42-q*.11),s*-.1,.78+q*.24,s>0?PI:0),g:1,ao:0});
      if(s>0)for(const e of [-1,1])r.add(j,plate(e>0?[[-.17,-.12],[.08,-.13],[.24,.04],[.2,.18],[-.15,.05]]:[[-.08,-.13],[.17,-.12],[.15,.05],[-.2,.18],[-.24,.04]],.16,.02),BL,{m:xform(e*.26,.3,.72,-.42,e*.62,0)});return {j,s}});
    SG[[0,2,4,3,5,6,1][i]](n.j[0].j,xform(0,1.02,.2,-.12,0,0,i===3?1.15:1))});
  return {hook:D,limbs,stretch:1,anchor:k=>{const a=k*.52;return [sin(a)*1.95,cos(a)*1.5+.3,-1.0]},out:k=>{const a=k*.52;return [sin(a)*2.4,cos(a)*2.0+.5,-1.0]},idle:k=>{const a=abs(k),i=k+3;return [k*1.95,8.4-a*a*.36-(i%2)*.35,2.5-a*.25+(i%2)*.8]},hs:k=>k?.88:1.1,
    pat:'if(gk<.5)vc*=.9+.2*smoothstep(.02,.3,abs(bn(vB*vec3(3.,5.,3.)+bn(vB*9.)*.8)-.5));',
    body(S){const {w,t,live,d2,rk,lx,lz}=S,off=max(w.sleep,d2),run=clamp(S.vf*.02,-.12,.14),lk=live*(1-off)*(1-w.stun),tl=w.tail*live;
      D.p.set(w.stun*sin(t*2)*.25,5.0+sin(t*1.5)*.12*live*(1-off)+w.rear*1.1-w.tail*.5-w.sleep*2.75-w.stun*1.0-d2*2.9+w.fly*.5+abs(sin(S.step))*.08*S.walk,-w.rear*.6);
      D.r.set(-w.rear*.42+run+rk.p-w.inhale*.14+w.stun*.24+w.fly*.32+w.sleep*.12+d2*.6+clamp(Math.atan2(3,hypot(lx,lz))*.4,0,.22)*lk,clamp(Math.atan2(lx,max(2,lz)),-.6,.6)*.55*lk,rk.r-S.turn*.05*live-S.vs*.02+w.stun*sin(t*2)*.28+d2*.5);
      core.r.set(t*.7,t*.9,0);core.s.setScalar((1+sin(t*4)*.03*live+w.inhale*.18+w.wild*.06)*(1-off*.12));const op=(max(w.inhale*.42,w.rear*.34,w.wild*.12+.05*w.wild*sin(t*5),w.fly*.24)+.015+.02*sin(t*1.8)*live)*(1-off)+w.stun*.12+d2*.75;
      // қақпақтар: ашылады, ал сабағанда дене айналасында пышақ сақинасы болып ұшады
      for(const q of fc){const k=q.i?tl:0,o=RI+op*(q.i?1:.45)+w.stun*.12*sin(t*7+q.i*2),a=q.a+S.spin*1.3;q.b.p.copy(q.n).multiplyScalar(o);if(!q.i){q.b.s.setScalar(1.2);q.b.p.z+=.12}if(k>.001)q.b.p.lerp(va.set(sin(a)*(5.9),-3.1+sin(a*2+t*3)*.25,cos(a)*(5.9)),k);q.b.r.set(lerp(q.r0.x,-PI/2,k)+w.stun*.1*sin(t*5+q.i),lerp(q.r0.y,0,k),lerp(q.r0.z,a*2,k));if(d2>0)q.b.r.x+=d2*sin(q.i*5)*.35}
      for(const e of eyes){e.p.x=(e.p.x>0?.56:-.56)+clamp(lx*.02,-.12,.12)*lk;e.r.set(t*2,t*3,0);e.s.setScalar(1-off*.75+w.rear*.4+w.wild*.2)}jaw.p.y=-.62-max(w.rear*.42,w.inhale*.2,w.stun*.25)-max(0,sin(t*1.3))*.06*live;
      crown.p.y=2.85+sin(t*1.7)*.12*live+w.rear*.4+w.inhale*.3-off*.35;crown.r.y=t*.8*(1-off);
      belt.p.copy(D.p);belt.p.y+=lerp(-.35,-2.6,tl)-w.sleep*.9*0;belt.p.y=max(belt.p.y,.75+S.floor*(1-w.fly));belt.r.set(sin(t*.7)*.12*live+w.stun*sin(t*2.7)*.35,S.spin*-.5*(1-off*.9),cos(t*.6)*.1*live+w.stun*cos(t*2.3)*.3);const bon=min(1,max(tl,w.wild,w.inhale,w.rear)*1.3)*(1-off),bs=(1+tl*.28+w.rear*.18)*bon+.001;belt.s.set(bs,bon+.001,bs)},
    step(S,L){const {w,t}=S,f=L.foot.z>0;if(f&&w.rear>.01){L.F.y+=w.rear*(2.6+sin(t*6+L.ph)*.4);L.F.z+=w.rear*1.1}const k=1+w.sleep*.32+w.stun*.18+S.d2*.4+w.tail*.1;L.F.x*=k;L.F.z*=k},
    pose(S,n,o){const {w}=S;o.y+=w.rear*1.1+w.fly*.4;if(w.tail>.01){const a=n.k*.6;o.lerp(vc.set(sin(a)*3.6,8.9-abs(n.k)*.4,-1+cos(a)*1.2),w.tail)}},
    rest(S,n,o){const sl=S.w.sleep,t=S.t,a=n.k*.42;o.set(sin(a)*4.9+sin(t*2.3+n.p)*.5*S.w.stun*(1-sl),.62+S.floor+(1-sl)*(1.4+(n.i%2)*.9),1.5+cos(a)*3.2)},
    jaws(b,o){for(const {j,s} of b.j)j.r.x=-s*(.05+o*.62)}};
}
export const FINALS={inf:()=>make(inf),phys:()=>make(phys),chem:()=>make(chem),bio:()=>make(bio),geo:()=>make(geo),math:()=>make(math)};
