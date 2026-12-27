// finals-rig.js: ақырғы босстардың ортақ қаңқасы. Бүкіл дене — буындарға байланған 1-2 тор (салу шақыруы аз),
// мойын, құйрық, аяқ буын матрицасымен ғана қозғалады: кадр сайын төбелер есептелмейді, жад бөлінбейді.
import {THREE,clamp,lerp,scene,bossSkin} from './core.js';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {toCreasedNormals} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {GLYPHS} from './glyphs.js';
export const V3=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), C=c=>new THREE.Color(c), PI=Math.PI;
export const M=(x=0,y=0,z=0,rx=0,ry=0,rz=0,s=1)=>new THREE.Matrix4().compose(V3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),Array.isArray(s)?V3(...s):V3(s,s,s));

/* ---------- пішіндер ---------- */
export const box=(w,h,d,r=.05)=>new RoundedBoxGeometry(w,h,d,1,Math.min(r,w/2.01,h/2.01,d/2.01));
export const slab=(w,h,d)=>new THREE.BoxGeometry(w,h,d);
export const ball=(r,n=14,m=10)=>new THREE.SphereGeometry(r,n,m);
export const cone=(r,h,n=7)=>new THREE.ConeGeometry(r,h,n,1).translate(0,h/2,0);
const geo=(P,N,I)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));if(N)g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setIndex(I);if(!N)g.computeVertexNormals();return g};
// айналу денесі: осі Y, prof=[[радиус,биіктік]...]; өткір қыры сақталады
export function lat(prof,n=20,wave=null){
  const P=[],N=[],I=[],S=[];for(let i=0;i<prof.length-1;i++){const [a,b]=[prof[i],prof[i+1]],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;S.push([dy/l,-dx/l])}
  const mix=(i,j)=>{const a=S[i],b=S[j];if(!b||a[0]*b[0]+a[1]*b[1]<.8)return a;const x=a[0]+b[0],y=a[1]+b[1],l=Math.hypot(x,y);return [x/l,y/l]};
  S.forEach((s,i)=>{const o=P.length/3;for(const [p,m] of [[prof[i],mix(i,i-1)],[prof[i+1],mix(i,i+1)]])for(let j=0;j<=n;j++){const w=j/n*PI*2,k=wave?wave(w,p[1]):1;P.push(Math.sin(w)*p[0]*k,p[1],Math.cos(w)*p[0]*k);N.push(Math.sin(w)*m[0],m[1],Math.cos(w)*m[0])}
    for(let j=0;j<n;j++){const a=o+j,b=a+n+1;I.push(a,a+1,b,b,a+1,b+1)}});
  return geo(P,wave?null:N,I)}
// жазық контурдан қалың пішін: pts=[[x,y]...], Z бойымен ортада
const shape=pts=>new THREE.Shape(pts.map(p=>new THREE.Vector2(...p)));
export function ext(shapes,d,b=.03,crease=.5){
  const L=Array.isArray(shapes)&&shapes[0] instanceof THREE.Shape?shapes:[shape(shapes)];
  const g=new THREE.ExtrudeGeometry(L,{depth:Math.max(.001,d-b*2),bevelEnabled:b>0,bevelThickness:b,bevelSize:b,bevelOffset:-b,bevelSegments:1,curveSegments:6,steps:1}).translate(0,0,-d/2+b);
  g.deleteAttribute('uv');return toCreasedNormals(g,crease)}
// әріп: биіктігі h, қалыңдығы d
const memo=new Map();
export function glyph(ch,h=1,d=.3,b=.04){
  const k=[ch,h,d,b].join();if(memo.has(k))return memo.get(k);
  const f=a=>{const r=[];for(let i=0;i<a.length;i+=2)r.push(new THREE.Vector2(a[i]/250*h,a[i+1]/250*h));return r};
  const g=ext(GLYPHS[ch].map(([o,...hs])=>{const s=new THREE.Shape(f(o));for(const q of hs)s.holes.push(new THREE.Path(f(q)));return s}),d,b);memo.set(k,g);return g}
export function gear(R,teeth,h,d,{hole=.3,spokes=0,b=.03}={}){
  const p=[];for(let i=0;i<teeth;i++)for(const [f,r] of [[-.3,R-h],[-.17,R],[.17,R],[.3,R-h]]){const w=(i+f)/teeth*PI*2;p.push(new THREE.Vector2(Math.cos(w)*r,Math.sin(w)*r))}
  const s=new THREE.Shape(p),ring=(r,n,x=0,y=0)=>{const q=[];for(let i=n;i>0;i--)q.push(new THREE.Vector2(x+Math.cos(i/n*PI*2)*r,y+Math.sin(i/n*PI*2)*r));s.holes.push(new THREE.Path(q))};
  if(hole)ring(hole,10);
  if(spokes){const r0=Math.max(hole*1.6,R*.26),r1=(R-h)*.8;for(let i=0;i<spokes;i++){const a=(i+.14)/spokes*PI*2,e=(i+.86)/spokes*PI*2,q=[];for(let j=0;j<=4;j++)q.push([r1,lerp(a,e,j/4)]);for(let j=0;j<=2;j++)q.push([r0,lerp(e-.12,a+.12,j/2)]);s.holes.push(new THREE.Path(q.reverse().map(([r,w])=>new THREE.Vector2(Math.cos(w)*r,Math.sin(w)*r))))}}
  return ext([s],d,b,.4)}
// қисық түтік: rads=[[ені,биіктігі]...]; paint(q,k,w,under) — түсі (k 0..1 бойымен, under 1 = бауыры)
const sm=(a,k,m)=>{const f=k*(a.length-1),i=Math.min(a.length-2,f|0),t=f-i,e=t*t*(3-2*t);return lerp(a[i][m]??a[i][0],a[i+1][m]??a[i+1][0],e)};
export function tubeG(pts,rads,{rings=14,segs=10,paint=null,ref=V3(1,0,0)}={}){
  const cv=new THREE.CatmullRomCurve3(pts.map(p=>V3(...p))),P=[],N=[],K=[],I=[],p=V3(),t=V3(),s=V3(),u=V3(),q=C(0),w1=segs+1;
  for(let i=0;i<=rings;i++){const k=i/rings;cv.getPoint(k,p);cv.getTangent(k,t);s.copy(ref).addScaledVector(t,-t.dot(ref)).normalize();u.crossVectors(t,s);const a=sm(rads,k,0),b=sm(rads,k,1),e=Math.min(1,k+.02),f=Math.max(0,k-.02),sl=(sm(rads,f,0)-sm(rads,e,0))/((e-f)*cv.getLength()||1);
    for(let j=0;j<=segs;j++){const w=j/segs*PI*2,sn=Math.sin(w),cs=Math.cos(w);P.push(p.x+s.x*sn*a+u.x*cs*b,p.y+s.y*sn*a+u.y*cs*b,p.z+s.z*sn*a+u.z*cs*b);
      const n=V3().addScaledVector(s,sn*b).addScaledVector(u,cs*a).normalize().addScaledVector(t,sl).normalize();N.push(n.x,n.y,n.z);if(paint){paint(q,k,j%segs,(1-cs)/2,i);K.push(q.r,q.g,q.b)}}}
  for(let i=0;i<rings;i++)for(let j=0;j<segs;j++){const a=i*w1+j;I.push(a,a+w1,a+1,a+1,a+w1,a+w1+1)}
  const g=geo(P,N,I);if(paint)g.setAttribute('color',new THREE.Float32BufferAttribute(K,3));return g}
// екі өлшемді бет: f(u,v)->[x,y,z]
export function patch(f,nu,nv){const P=[],I=[];for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++)P.push(...f(i/nu,j/nv));for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i,b=a+nu+1;I.push(a,a+1,b,a+1,b+1,b)}return geo(P,null,I)}
// бет мүсіні: сопақша + мұрын, қас, көз ұясы, ерін, иек. 1 бірлік = бастың жарты биіктігі
export function face({jaw=.36,stern=1,mouth=0}={}){
  const g=(x,y,cx,cy,sx,sy)=>Math.exp(-(((x-cx)/sx)**2)-(((y-cy)/sy)**2)),st=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)};
  return patch((u,v)=>{const q=(u-.5)*2,th=Math.sign(q)*Math.abs(q)**1.45*PI,ph=(v-.5)*PI,cy=Math.sin(ph),cr=Math.cos(ph);
    let x=Math.sin(th)*cr*.74,y=cy,z=Math.cos(th)*cr*.86;const lo=st(.05,-.95,y);x*=1-jaw*lo;if(z<0)z*=1.05-lo*.25;
    if(z>0){const X=Math.abs(x),f=st(0,.35,z);z+=lo*.1*f;
      let d=.2*g(X,y,0,-.02,.085,.2)*st(.32,.0,y)+.1*g(X,y,0,-.13,.11,.07)+.05*g(X,y,0,.2,.07,.18);                        // мұрын
      d+=.1*stern*g(X,y,.24,.27-.09*stern*(.3-X),.2,.055)-.15*g(X,y,.27,.1,.13,.085);                                      // қас, көз ұясы
      d+=.07*g(X,y,.42,-.08,.15,.12)-.05*g(X,y,.38,-.36,.12,.14);                                                           // бет сүйегі
      d+=.075*g(X,y,0,-.36,.15,.035)+.08*g(X,y,0,-.46-mouth,.12,.04)-.06*g(X,y,0,-.405-mouth/2,.2,.018+mouth)+.12*g(X,y,0,-.72,.17,.12);   // ерін, иек
      z+=d*f}
    return [x,y,z]},40,40)}

/* ---------- құрастырушы ---------- */
const q0=C(0),nm=new THREE.Matrix3(),p0=V3(),n0=V3(),ID=new THREE.Matrix4();
export class Rig{
  constructor(){this.root=new THREE.Group();this.B=[];this.inv=[];this.L=[0,1].map(()=>({p:[],n:[],c:[],m:[],a:[],b:[],w:[],i:[]}))}
  bone(par,x=0,y=0,z=0,rx=0,ry=0,rz=0){const b=new THREE.Bone();b.position.set(x,y,z);b.rotation.set(rx,ry,rz);(par||this.root).add(b);b.userData.i=this.B.length;this.B.push(b);this.inv.push(ID);return b}
  // матрицасы қолмен қойылатын буындар тізбегі: түзу күйінде Z бойымен, әр буын аралығы L
  chain(n,L){const b=[];for(let i=0;i<=n;i++){const x=this.bone(null);x.matrixAutoUpdate=false;x.matrix.makeTranslation(0,0,i*L);this.inv[x.userData.i]=new THREE.Matrix4().makeTranslation(0,0,-i*L);b.push(x)}return {b,L,n}}
  free(){const b=this.bone(null);b.matrixAutoUpdate=false;return b}
  // g пішінін b буынына қосу. col: түс не col(q,x,y,z,nx,ny,nz); gloss: 0 күңгірт, 1 металл, -1 жарық; line: сызықтар бағыты [x,y,z]; on: тізбек
  put(b,g,col,m=null,{gloss=0,line=null,layer=0,on=null,shade=1,ao=1}={}){
    const L=this.L[layer],P=g.attributes.position,N=g.attributes.normal,K=g.attributes.color,o=L.p.length/3,flip=m&&m.determinant()<0,map=new Map(),ref=[];if(m)nm.getNormalMatrix(m);
    let next=o;for(let i=0;i<P.count;i++){p0.fromBufferAttribute(P,i);n0.fromBufferAttribute(N,i);
      const key=((Math.round(p0.x*400)+8192)*16384+Math.round(p0.y*400)+8192)*16384*512+(Math.round(p0.z*400)+8192)*512+(Math.round(n0.x*3.5+3.5)*64+Math.round(n0.y*3.5+3.5)*8+Math.round(n0.z*3.5+3.5)),old=map.get(key);
      if(old!==undefined){ref.push(old);continue}map.set(key,next);ref.push(next++);
      if(K&&!col)q0.fromBufferAttribute(K,i);else if(col.isColor)q0.copy(col);else col(q0,p0.x,p0.y,p0.z,n0.x,n0.y,n0.z);
      const ln=line?p0.x*line[0]+p0.y*line[1]+p0.z*line[2]+100:0;
      if(m){p0.applyMatrix4(m);n0.applyMatrix3(nm).normalize()}
      if(gloss>=0&&shade)q0.multiplyScalar(.87+.13*n0.y);
      L.p.push(p0.x,p0.y,p0.z);L.n.push(n0.x,n0.y,n0.z);L.c.push(q0.r,q0.g,q0.b);L.m.push(gloss,ln);L.a.push(ao);
      if(on){const f=clamp(p0.z/on.L,0,on.n),a=Math.min(on.n-1,f|0),t=f-a;L.b.push(on.b[a].userData.i,on.b[a+1].userData.i,0,0);L.w.push(1-t,t,0,0)}else{L.b.push(b.userData.i,0,0,0);L.w.push(1,0,0,0)}}
    const id=g.index,c=id?id.count:P.count;for(let i=0;i<c;i+=3){const a=ref[id?id.getX(i):i],d=ref[id?id.getX(i+1):i+1],e=ref[id?id.getX(i+2):i+2];if(a===d||d===e||a===e)continue;flip?L.i.push(a,e,d):L.i.push(a,d,e)}
    return this}
  // тығыз жерлерді қараңғылау (AO): тыныш қалыптағы дене ұсақ ұяшықтарға салынады, әр төбеден бірнеше сәуле
  occlude(skip){
    const S=.2,W=72,H=60,G=new Uint8Array(W*H*W),at=(x,y,z)=>{const i=Math.floor(x/S)+36,j=Math.floor(y/S)+5,k=Math.floor(z/S)+36;return i<0||j<0||k<0||i>=W||j>=H||k>=W?-1:(j*W+k)*W+i};
    this.root.updateMatrixWorld(true);const D=[];for(let i=0;i<10;i++){const y=1-(i+.5)/5,r=Math.sqrt(1-y*y),a=i*2.4;D.push([Math.cos(a)*r,y,Math.sin(a)*r])}
    const Q=this.L.map(L=>{const n=L.p.length/3,p=new Float32Array(n*3),m=new Float32Array(n*3);for(let i=0;i<n;i++){const b=this.B[L.b[i*4]];p0.fromArray(L.p,i*3).applyMatrix4(this.inv[b.userData.i]).applyMatrix4(b.matrixWorld).toArray(p,i*3);n0.fromArray(L.n,i*3).transformDirection(b.matrixWorld).toArray(m,i*3)}return [p,m]});
    const a=V3(),b=V3(),c=V3();this.L.forEach((L,l)=>{const p=Q[l][0];for(let i=0;i<L.i.length;i+=3){if(skip.has(L.b[L.i[i]*4]))continue;a.fromArray(p,L.i[i]*3);b.fromArray(p,L.i[i+1]*3).sub(a);c.fromArray(p,L.i[i+2]*3).sub(a);const n=Math.min(40,Math.ceil(Math.max(b.length(),c.length())/S*1.2));
      for(let u=0;u<=n;u++)for(let v=0;v<=n-u;v++){const j=at(a.x+b.x*u/n+c.x*v/n,a.y+b.y*u/n+c.y*v/n,a.z+b.z*u/n+c.z*v/n);if(j>=0)G[j]=1}}});
    this.L.forEach((L,l)=>{const [p,m]=Q[l];for(let i=0;i<p.length/3;i++){if(L.m[i*2]<0||!L.a[i]||skip.has(L.b[i*4]))continue;let hit=0,all=0;const x=p[i*3],y=p[i*3+1],z=p[i*3+2],nx=m[i*3],ny=m[i*3+1],nz=m[i*3+2];
      for(const d of D){const e=d[0]*nx+d[1]*ny+d[2]*nz;if(e<.15)continue;all+=e;for(let r=.34;r<1.7;r*=1.45){const j=at(x+nx*.12+d[0]*r,y+ny*.12+d[1]*r,z+nz*.12+d[2]*r);if(j>=0&&G[j]){hit+=e*(1-r/2.2);break}}}
      const k=1-.72*hit/(all||1);for(let j=0;j<3;j++)L.c[i*3+j]*=k}})}
  finish(hot,{k=.42,sky=[.95,.97,1.05]}={}){
    const chains=new Set();this.B.forEach((b,i)=>{if(!b.matrixAutoUpdate)chains.add(i)});this.occlude(chains);
    const mats=[0,1].map(i=>{const m=new THREE.MeshLambertMaterial({color:0xffffff,vertexColors:true,side:i?THREE.DoubleSide:THREE.FrontSide});m.userData.k=k;return m}),u=bossSkin(mats,hot);
    for(const m of mats){const f=m.onBeforeCompile;m.customProgramCacheKey=()=>'fin'+sky.join();m.onBeforeCompile=s=>{f(s);
      s.vertexShader='attribute vec2 aM;varying vec2 vM;\n'+s.vertexShader.replace('vB=position*uK;','vB=position*uK;vM=aM;');
      s.fragmentShader='varying vec2 vM;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        if(vM.y>0.){float w=fwidth(vM.y),d=abs(fract(vM.y)-.5);diffuseColor.rgb*=1.-.42*smoothstep(.36-w,.36+w,d)*clamp(1.4-w*2.,0.,1.)-.2*clamp(w*2.-.4,0.,1.);}
        vec3 base=diffuseColor.rgb;diffuseColor.rgb*=vM.x<-.5?0.:1.-.55*vM.x;`).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        if(vM.x<-.5)totalEmissiveRadiance+=base;else if(vM.x>.01){vec3 r=reflect(-normalize(vViewPosition),normal);
          totalEmissiveRadiance+=base*vM.x*(mix(vec3(.05,.04,.05),vec3(${sky.join()}),smoothstep(-.15,.6,r.y))*.55+vec3(1.,.7,.42)*exp(-pow((r.y-.02)*5.,2.))*.28+pow(max(dot(r,vec3(.46,.62,.63)),0.),22.)*1.5);}`)}}
    const sk=new THREE.Skeleton(this.B,this.inv),meshes=[];
    this.L.forEach((L,i)=>{if(!L.i.length)return;const g=new THREE.BufferGeometry(),F=(a,n)=>new THREE.Float32BufferAttribute(a,n);
      g.setAttribute('position',F(L.p,3));g.setAttribute('normal',F(L.n,3));g.setAttribute('color',F(L.c,3));g.setAttribute('aM',F(L.m,2));g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(L.b,4));g.setAttribute('skinWeight',F(L.w,4));g.setIndex(L.i);
      const o=new THREE.SkinnedMesh(g,mats[i]);o.castShadow=true;o.frustumCulled=false;o.bind(sk,new THREE.Matrix4());this.root.add(o);meshes.push(o)});
    this.L=null;return {mats,u,sk,meshes}}
}

/* ---------- буын есебі (бәрі алдын ала бөлінген векторлармен) ---------- */
const T=V3(),S1=V3(),U=V3(),A=V3(),Bp=V3(),K=V3(),H=V3(),F=V3(),cx=new Float32Array(75),cl=new Float32Array(25);
const basis=(m,s,u,t,p,rs,ru,rt)=>{const e=m.elements;e[0]=s.x*rs;e[1]=s.y*rs;e[2]=s.z*rs;e[4]=u.x*ru;e[5]=u.y*ru;e[6]=u.z*ru;e[8]=t.x*rt;e[9]=t.y*rt;e[10]=t.z*rt;e[12]=p.x;e[13]=p.y;e[14]=p.z};
// Безье қисығы бойымен тізбек (доға ұзындығы тең бөлінеді); rad(u) — жуандық еселігі
export function bend(ch,a,b,c,d,rad,k,s){
  let len=0;for(let i=0;i<25;i++){const u=i/24,m=1-u,c0=m*m*m,c1=3*m*m*u,c2=3*m*u*u,c3=u*u*u,o=i*3;cx[o]=a.x*c0+b.x*c1+c.x*c2+d.x*c3;cx[o+1]=a.y*c0+b.y*c1+c.y*c2+d.y*c3;cx[o+2]=a.z*c0+b.z*c1+c.z*c2+d.z*c3;
    if(i)len+=Math.hypot(cx[o]-cx[o-3],cx[o+1]-cx[o-2],cx[o+2]-cx[o-1]);cl[i]=len}
  let j=1;const n=ch.n;for(let i=0;i<=n;i++){const w=len*i/n;while(j<24&&cl[j]<w)j++;const f=(w-cl[j-1])/(cl[j]-cl[j-1]||1),o=j*3;
    A.set(lerp(cx[o-3],cx[o],f),lerp(cx[o-2],cx[o+1],f),lerp(cx[o-1],cx[o+2],f));ch.p[i].copy(A)}
  pathFrames(ch,len/(n*ch.L),rad,k,s)}
// нүктелері белгілі тізбек: ch.p -> матрицалар
export function pathFrames(ch,st,rad,k,s){const n=ch.n,P=ch.p;
  for(let i=0;i<=n;i++){T.copy(P[ch.rigid?Math.min(n,i+1):Math.min(n,i+1)]).sub(P[ch.rigid?Math.min(i,n-1):Math.max(0,i-1)]);const l=T.length()||1;T.multiplyScalar(1/l);
    if(ch.up){const q=clamp((i/n*12-1.2)/2.6,0,1);U.set(0,q,q-1);U.addScaledVector(T,-U.dot(T)).normalize();S1.crossVectors(U,T);basis(ch.b[i].matrix,S1,U,T,P[i],1,1,l/((i&&i<n?2:1)*ch.L));continue}   // құйрық: белі тік, арғы жағы жерде бауырымен жатады
    S1.set(1,0,0).addScaledVector(T,-T.x);if(S1.lengthSq()<.02)S1.set(0,0,-1).addScaledVector(T,T.z);S1.normalize();U.crossVectors(T,S1);const r=rad?rad(i/n,k,s):1;basis(ch.b[i].matrix,S1,U,T,P[i],r,r,st||l/((i&&i<n&&!ch.rigid?2:1)*ch.L))}}
// екі буынды аяқ: H жамбас, F табан; бөліктері Y бойымен 0..l салынған
const aim=(b,p,q,pole,l)=>{T.copy(q).sub(p);const d=T.length()||1;T.multiplyScalar(1/d);S1.crossVectors(T,pole).normalize();U.crossVectors(S1,T);basis(b.matrix,S1,T,U,p,1,d/l,1)};
export function legs(s,list,body){
  for(const l of list){H.copy(l.hip).applyMatrix4(body);const sn=Math.sin(s.step+l.ph),up=Math.max(0,Math.cos(s.step+l.ph));
    F.copy(l.foot);F.x*=1+s.d2*.22+s.w.sleep*.06;F.z*=1+s.d2*.2;const fr=l.front?s.w.rear:0;A.copy(l.foot).applyMatrix4(body);if(fr>0){A.y+=1.1;A.z+=.6;F.lerp(A,fr)}
    if(l.air)A.copy(l.air).applyMatrix4(body);else A.set(l.foot.x*.72,1.3+(l.front?.3:0),l.foot.z*.8-.5);F.lerp(A,s.air);
    F.z+=sn*clamp(s.vf*.16,-.75,.75)*s.walk+sn*(l.foot.x>0?-1:1)*clamp(s.turn*.25,-.5,.5)*s.walk;F.x+=sn*clamp(s.vs*.16,-.6,.6)*s.walk;F.y+=up*.62*s.walk;
    A.copy(F).sub(H);const d=A.length(),r=l.l1+l.l2;let k=d>=r*.999||l.air?l.l1/r:(l.l1*l.l1-l.l2*l.l2+d*d)/(2*d*d),h=d>=r*.999||l.air?0:Math.sqrt(Math.max(0,l.l1*l.l1-k*k*d*d));
    T.copy(A).multiplyScalar(1/d);U.copy(l.pole).addScaledVector(T,-T.dot(l.pole)).normalize();K.copy(H).addScaledVector(A,k).addScaledVector(U,h);
    aim(l.b1,H,K,l.pole,l.l1);aim(l.b2,K,F,l.pole,l.l2);const e=l.bf.matrix;e.makeRotationY(l.yaw||0);e.setPosition(F);l.up=F.y}}
// аяқ сипаттамасы (air берілсе — бүгілмейтін тік баған: ұшқанда сол нүктеге асылады); b1,b2 +Y бойымен, bf табанда
export const leg=(R,hip,foot,l1,l2,pole,o)=>({hip:V3(...hip),foot:V3(...foot),l1,l2,pole:V3(...pole).normalize(),b1:R.free(),b2:R.free(),bf:R.free(),...o});
export function rel(b,root,out){b.updateMatrix();out.copy(b.matrix);for(let p=b.parent;p&&p!==root;p=p.parent){p.updateMatrix();out.premultiply(p.matrix)}return out}

/* ---------- ортақ актёр: AI makeDragon сияқты пайдаланады ---------- */
// D: pose(s) дене қимылы; base(k,o,s) мойын түбі; idle(k,i,o,s) бас орны; low(k,i,o,s) құлап/ұйықтап жатқандағы орны; heads[i]={head,jaw,ch,scale}; rad(u,k,s)
export function actor(R,hot,D,opt){
  const root=R.root,{mats,u,sk}=R.finish(hot,opt);scene.add(root);
  const necks=D.heads.map((h,i)=>({k:i-3,head:h.head,jaw:h.jaw,lunge:0,T:.62,aim:null,look:0,fire:0,breath:0,rec:0,p:i*1.7,pos:V3(0,6,3),ch:h.ch}));
  for(const n of necks){n.ch.p=n.ch.b.map(()=>V3());n.ch.rigid=D.rigid}
  const a0=V3(),b1=V3(),b2=V3(),idle=V3(),tgt=V3(),L3=V3(),W={rear:0,tail:0,fly:0,stun:0,sleep:0,inhale:0,wild:0},w={...W};let lastX=0,lastZ=0,lastY=0;
  const s={t:0,dt:0,w,step:0,vf:0,vs:0,turn:0,live:1,d2:0,down:0,walk:0,go:0,air:0,floor:0,lx:0,lz:8,breath:0,dir:1,S:1.15,fire:0};
  const a={root,mats,u,flash:0,lit:false,want:W,rate:5,rk:{p:0,r:0,vp:0,vr:0},necks,s,
    play(name){this.name=name;return 1},dur(){return 1},bone(n){return n==='head'?necks[3].head:D.hand||necks[0].head},update(){},
    jolt(dx,dz,p){const y=root.rotation.y,q=Math.sin(y),c=Math.cos(y);this.rk.vp+=(dx*q+dz*c)*p*1.1;this.rk.vr-=(dx*c-dz*q)*p*1.1;for(const n of necks)if(Math.random()<.45)n.rec=Math.min(1,n.rec+p*.6)},
    remove(){scene.remove(root);root.traverse(o=>o.geometry?.dispose());sk.dispose();mats.forEach(m=>m.dispose())},
    mouthOf(n){return n.head.getWorldPosition(V3())},
    anim(dt,t,hero,dead){
      const down=dead?Math.min(1,dead/1.9):0,yaw=root.rotation.y,rk=this.rk,sn=Math.sin(yaw),cs=Math.cos(yaw);s.down=down;s.d2=down*down*(3-2*down);const live=s.live=1-s.d2;
      for(const k in W)w[k]+=(W[k]-w[k])*(1-Math.exp(-this.rate*dt));
      u.uTime.value=s.t=t;s.dt=dt;const S=s.S=root.scale.x,dx=root.position.x-lastX,dz=root.position.z-lastZ;lastX=root.position.x;lastZ=root.position.z;
      if(dt>0){const k=1-Math.exp(-7*dt),far=Math.hypot(dx,dz)>3?0:1,d=Math.atan2(Math.sin(yaw-lastY),Math.cos(yaw-lastY))/dt;s.vf+=((dx*sn+dz*cs)/dt*far-s.vf)*k;s.vs+=((dx*cs-dz*sn)/dt*far-s.vs)*k;s.turn+=(clamp(d,-5,5)-s.turn)*k;
        rk.vp+=(-70*rk.p-7*rk.vp)*dt;rk.p=clamp(rk.p+rk.vp*dt,-.35,.35);rk.vr+=(-70*rk.r-7*rk.vr)*dt;rk.r=clamp(rk.r+rk.vr*dt,-.35,.35)}
      lastY=yaw;s.rk=rk;s.go=Math.hypot(s.vf,s.vs)+Math.abs(s.turn)*2;s.air=w.fly;s.walk=clamp(s.go/1.6,0,1)*live*(1-s.air);s.dir=s.vf<-.3?-1:1;s.step+=dt*s.dir*Math.min(11,2.2+s.go*1.55)*(s.walk>.05?1:0);
      s.breath=Math.sin(t*1.9)*.018*live;s.floor=-root.position.y/S;
      let mx=(hero.x-root.position.x)/S,mz=(hero.z-root.position.z)/S;s.lx=mx*cs-mz*sn;s.lz=mx*sn+mz*cs;let fire=0;for(const n of necks)fire=Math.max(fire,n.fire>0?1:0);s.fire+=(fire-s.fire)*(1-Math.exp(-12*dt));
      D.pose(s);
      const floor=s.floor;
      for(let i=0;i<7;i++){const n=necks[i],ak=Math.abs(n.k);
        n.lunge=Math.max(0,n.lunge-dt*.75/n.T);n.fire=Math.max(0,n.fire-dt);n.look=Math.max(0,n.look-dt);n.rec=Math.max(0,n.rec-dt*2.6);
        let ax=s.lx,az=s.lz;if(n.aim&&(n.lunge>0||n.look>0)){mx=(n.aim.x-root.position.x)/S;mz=(n.aim.z-root.position.z)/S;ax=mx*cs-mz*sn;az=mx*sn+mz*cs}
        D.base(n.k,a0,s);s.p=n.p;D.idle(n.k,i,idle,s);
        idle.x+=clamp(s.lx,-6,6)*.16;idle.z+=Math.max(0,Math.sin(t*.9*(1+w.wild*.7)+n.p*3))*.7;idle.y+=w.rear*1.2;idle.z-=w.rear*.5;
        // бәрін сыртқа жаяды: құйрықпен (денесімен) айнала ұрғанда
        if(w.tail>.01){D.whirl(n.k,i,tgt,s);idle.lerp(tgt,w.tail*live)}
        const l=Math.min(1,n.lunge),wind=l>.25?Math.sin(Math.min(1,(1-l)/.6)*PI)*.9:0,bite=l<=.47&&l>0?Math.sin(clamp((.47-l)/.47,0,1)*PI):0;
        idle.z-=wind*1.9+w.inhale*1.5+n.rec*1.1;idle.y+=wind*.8+w.inhale*.7+n.rec*.5;idle.x+=n.rec*Math.sin(n.p*5)*1.2;
        if(bite>0)idle.lerp(tgt.set(clamp(ax,-9,9),1.1+floor,clamp(az,3.2,11.5)),bite);
        if(n.fire>0){idle.z+=1.1;idle.y-=.5}
        const st=Math.max(w.stun,w.sleep);if(st>.01){D.low(n.k,i,tgt,s);tgt.y+=floor;idle.lerp(tgt,st*(1-n.rec*.2))}
        if(down>0){D.low(n.k,i,tgt,s);tgt.y=(D.lie||.42)+floor;const c=clamp(down*1.7-ak*.16-(i%2)*.12,0,1);idle.lerp(tgt,c*c)}
        n.pos.copy(idle);const lie=Math.max(st,s.d2),reach=idle.z-a0.z;
        if(D.ctrl)D.ctrl(n.k,a0,b1,b2,idle,s,lie,bite);
        else{b1.set(a0.x+n.k*.35,a0.y+(idle.y-a0.y)*.75+1.1*live*(1-st),a0.z+.55+st*.8);b2.set(lerp(a0.x,idle.x,.85),idle.y+.35+(idle.y-floor<3?1.2*live*(1-st*.6):0),idle.z-Math.max(1.7,reach*.55))}
        bend(n.ch,a0,b1,b2,idle,D.rad,n.k,s);
        const h=n.head,look=Math.atan2(ax-idle.x,Math.max(1.5,az-idle.z)),lv=live*(1-st);h.position.copy(idle);h.scale.setScalar(D.heads[i].scale||1);
        h.rotation.set(clamp(Math.atan2(idle.y-floor-1.4,Math.hypot(ax-idle.x,az-idle.z))*.55,-.35,.9)*lv+(1-lv)*.05-n.rec*.5-w.inhale*.35,clamp(look,-.9,.9)*lv*.85+n.k*.1*(1-lv),Math.sin(t*.9+n.p)*.1*lv+s.d2*n.k*.22+n.rec*Math.sin(n.p*7)*.6+w.stun*Math.sin(t*3+n.p)*.25);
        n.jaw.rotation.x=Math.max(n.fire>0?.62:0,bite*.75,wind*.7,w.inhale*.2)+Math.max(0,Math.sin(t*1.6+n.p))*.1*live+s.d2*.3}
      D.after?.(s);
      if(this.flash>0||this.lit){this.flash=Math.max(0,this.flash-dt);this.lit=this.flash>0;for(const m of mats)m.emissive.setRGB(this.lit?.8:0,this.lit?.7:0,this.lit?.55:0)}
    }};
  return a}
export {clamp,lerp,THREE};
