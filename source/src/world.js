// world.js: егжей-тегжейлі карта — жер, жол, шөп, ағаш, тау, киіз үйлер, бес арена
import {THREE,R,clamp,lerp,pathX,ARENAS,HALF,END,walkable,scene,hemi,sun,LIB,DOT,lowEnd} from './core.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const V=THREE.Vector3, M=(c,o={})=>new THREE.MeshLambertMaterial({color:c,flatShading:true,...o});
const flames=[], cloth=[], motes=[];
let skyMat, flameMesh, moteMesh;
// өнімділік: statics — бір бөлікке біріктірілетін заттар, chunks — қашықтықпен жасырылатын бөліктер,
// ground — жердің жолақтары, fields — әр кадрда тек көрінетіндері салынатын көп данасы
const statics=[], chunks=[], ground=[], fields=[], puff=new THREE.Object3D();
// сапа: шөп қашықтығы мен тығыздығы, толық ағаш қашықтығы, ең алыс шек
const detail={grass:lowEnd?19:37,dens:1,tree:lowEnd?15:27,far:lowEnd?86:120};
let dirty=true;
const wind={value:0}, grove=[];   // жел уақыты; бірінші арена тоғайының орындары
export function setDetail(d){Object.assign(detail,d);dirty=true}
// соқтығысу тізімдері: solids — жылжымайтын заттар, spots — сынатын заттардың орны (physics.js оқиды)
// see — камераны жабатын радиус, y0 — сол бөліктің төменгі биіктігі
export const solids=[], spots=[];
const solid=(x,z,r,h,o={})=>solids.push({x,z,r,h,y:0,...o});
const wall=(x,z,hx,hz,rot,h)=>solids.push({x,z,hx,hz,cos:Math.cos(rot),sin:Math.sin(rot),r:Math.hypot(hx,hz),h,y:0,box:true});
// үлкен тас бір-біріне не дуалға тым жақын болса қойылмайды: арасына ешкім қысылып қалмайды
function roomy(x,z,r){return !solids.some(o=>o.r>.1&&Math.hypot(o.x-x,o.z-z)<o.r+r+1.5)}

// әр жолаушының алдындағы өңірдің реңі: шөп, тұман, аспан
const BIOME=[   // таңғы ашық аспаннан кешкі алауға, соңында түнге
  {s:0,  grass:0x7fa24e,fog:0xb4d0e6,top:0x1454b4,low:0x8fc0ec,sun:0xfff1dc,night:0},
  {s:52, grass:0x6f9c52,fog:0xc2d2d8,top:0x1f5cb0,low:0xa9cbe4,sun:0xffecd0,night:0},
  {s:112,grass:0xa0a046,fog:0xe6c48e,top:0x2f66b0,low:0xf2cf96,sun:0xffdfb0,night:0},
  {s:172,grass:0x8a6a45,fog:0xc98566,top:0x43507e,low:0xf0935c,sun:0xffc492,night:.08},
  {s:232,grass:0x66756a,fog:0x8d86ad,top:0x26305e,low:0xb89ac8,sun:0xe6d0ff,night:.45},
  {s:300,grass:0x4f4565,fog:0x5a3a6e,top:0x120c2a,low:0x7a4484,sun:0xc8b0ff,night:1}];
const ca=new THREE.Color(), cb=new THREE.Color();
function mix(s,key,out){
  let i=0; while(i<BIOME.length-2&&s>BIOME[i+1].s)i++;
  const a=BIOME[i],b=BIOME[i+1],t=clamp((s-a.s)/(b.s-a.s),0,1);
  return out.copy(ca.set(a[key])).lerp(cb.set(b[key]),t);
}
export function atmosphere(x,z,t,dt){
  updateDoors(dt);
  const s=-z; wind.value=t;
  mix(s,'fog',scene.fog.color); mix(s,'top',skyMat.uniforms.top.value); mix(s,'low',skyMat.uniforms.low.value); mix(s,'sun',sun.color); mix(s,'sun',skyMat.uniforms.warm.value);
  const u=skyMat.uniforms;u.haze.value.copy(scene.fog.color);u.t.value=t;{let i=0;while(i<BIOME.length-2&&s>BIOME[i+1].s)i++;const a=BIOME[i],b=BIOME[i+1];u.night.value=lerp(a.night,b.night,clamp((s-a.s)/(b.s-a.s),0,1))}
  sun.position.set(x-18,26,z+10); sun.target.position.set(x,0,z-4);
  sky.position.set(x,0,z);
  flames.forEach((f,i)=>{const far=Math.hypot(f.x-x,f.z-z),k=(1+Math.sin(t*11+f.p)*.18+Math.sin(t*23+f.p)*.08)*clamp((95-far)/35,0,1);puff.position.set(f.x,f.y,f.z);puff.scale.set(f.size*k,f.size*1.5*k,1);puff.updateMatrix();flameMesh.setMatrixAt(i,puff.matrix)});
  flameMesh.instanceMatrix.needsUpdate=true;
  for(const c of cloth)c.rotation.y=c.userData.y+Math.sin(t*2+c.userData.p)*.12;
  motes.forEach((m,i)=>{puff.position.set(x+((m.x+t*m.v)%40+40)%40-20,m.y+Math.sin(t*1.4+m.p)*.5,z+((m.z+t*.3)%40+40)%40-22);puff.scale.setScalar(m.size);puff.updateMatrix();moteMesh.setMatrixAt(i,puff.matrix)});
  moteMesh.instanceMatrix.needsUpdate=true;
}

let sky;
function makeSky(){
  const C=()=>({value:new THREE.Color()});
  skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{top:C(),low:C(),haze:C(),warm:C(),t:{value:0},night:{value:0},cloud:{value:tex(SKY.cloud)},star:{value:tex(SKY.star)}},
    vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    // көкжиек тұман түсіне қосылады; бұлт — жоғарыдағы жазықтыққа түскен сурет, күн жақ шеті жарық
    fragmentShader:`uniform vec3 top,low,haze,warm;uniform float t,night;uniform sampler2D cloud,star;varying vec3 p;
void main(){
  vec3 d=normalize(p),S=normalize(vec3(-.38,.30,-.87));float y=max(d.y,0.);
  vec3 c=mix(low,top,1.-exp(-y*4.2));c=mix(haze,c,smoothstep(.0,.10,d.y));
  float s=max(dot(d,S),0.);vec3 glow=warm*(pow(s,8.)*.10+pow(s,48.)*.26);
  float vis=smoothstep(.03,.2,d.y);
  if(night>.02&&vis>0.)c+=texture2D(star,d.xz/(d.y+.35)*1.3).r*night*vis*1.5;
  c+=glow*(1.-night*.75)+warm*smoothstep(.9987,.9993,s)*mix(1.6,.7,night);
  if(vis>0.){
    vec2 u=d.xz/(d.y+.16)*.13+vec2(t*.0011,t*.0005);
    vec3 a=texture2D(cloud,u).rgb,b=texture2D(cloud,u*3.1+.37).rgb;
    float n=a.r*.74+b.g*.26,m=smoothstep(.51,.68,n);
    float l=texture2D(cloud,u+normalize(S.xz-d.xz*.6)*.02).r,k=clamp(.62+(a.r-l)*2.6-(n-.6)*.7,0.,1.);
    vec3 lit=mix(warm,vec3(1.),.35)*mix(1.35,.34,night),sh=mix(low,top,.42)*mix(.86,.6,night);
    c=mix(c,mix(sh,lit,k)+glow*.8,m*vis*mix(.94,.6,night));
  }
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`});
  sky=new THREE.Mesh(new THREE.SphereGeometry(190,lowEnd?20:32,lowEnd?10:16),skyMat);sky.renderOrder=5;scene.add(sky);   // соңынан салынады: жабылған жері есептелмейді
}

function tex(src){const t=new THREE.Texture(),i=new Image();i.onload=()=>{t.image=i;t.needsUpdate=true};i.src=src;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=lowEnd?1:4;return t}
// жартас: бірнеше жазықтықпен кесілген шар, қырлары анық, беті бедерлі
function boulder(seed){
  const g=new THREE.IcosahedronGeometry(1,3),p=g.attributes.position,v=new V(),cuts=[],uv=[];
  let q=seed*7.3+1;const r=()=>{q=Math.sin(q*91.7)*4375.5;return q-Math.floor(q)};
  for(let i=0;i<11;i++)cuts.push([new V(r()-.5,r()*.9-.35,r()-.5).normalize(),.62+r()*.24]);
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);for(const [n,d] of cuts){const o=v.dot(n)-d;if(o>0)v.addScaledVector(n,-o*.92)}
    v.multiplyScalar(1.12+Math.sin(v.x*7+seed)*Math.sin(v.y*6)*Math.sin(v.z*8)*.05);p.setXYZ(i,v.x,v.y*.9,v.z);uv.push((v.x+v.z*.6)*1.1,(v.y+v.z*.45)*1.1)}
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g;
}
function* makeGround(){
  const w=120,h=440,sx=150,sz=440;
  const g=new THREE.PlaneGeometry(w,h,sx,sz); g.rotateX(-Math.PI/2); g.translate(0,0,-h/2+60);
  const p=g.attributes.position, col=new Float32Array(p.count*3), c=new THREE.Color(), dirt=new THREE.Color(0xd8ae72), edge=new THREE.Color(0xb28a55), stone=new THREE.Color(0xb7a392);
  for(let i=0;i<p.count;i++){
    if(i%9060===9059)yield;
    const x=p.getX(i), z=p.getZ(i), s=-z, d=Math.abs(x-pathX(s));
    mix(s,'grass',c);
    const n=Math.sin(x*.9+z*.37)*Math.sin(x*.23-z*.71)+Math.sin(x*2.3)*Math.sin(z*1.9)*.5;
    c.offsetHSL(n*.012,0,n*.045+(R()-.5)*.04);
    const wob=Math.sin(s*.8)*.35+(R()-.5)*.5;
    if(d<3.2+wob)c.copy(dirt).offsetHSL(0,0,(R()-.5)*.07); else if(d<4.1+wob)c.lerp(edge,.75);
    let ar=99; for(const a of ARENAS)ar=Math.min(ar,Math.hypot(x-a.x,z-a.z)/a.r);
    if(ar<.92){const ring=Math.floor(ar*7)%2;c.copy(stone).offsetHSL(0,0,(ring?-.08:0)+(R()-.5)*.04);mix(s,'grass',cb);c.lerp(cb,.14)}
    else if(ar<1.02)c.copy(stone).offsetHSL(0,0,-.2);
    // жол шетінен алыста жер көтеріліп, төбе болады
    let y=0; const far=d-(HALF+3);
    if(far>0&&ar>1.3)y=Math.min(9,far*far*.035)*(.75+.35*Math.sin(x*.21+z*.13)+.2*Math.sin(z*.31));
    p.setY(i,y); col.set([c.r,c.g,c.b],i*3);
  }
  g.setAttribute('color',new THREE.BufferAttribute(col,3)); yield; g.computeVertexNormals(); yield;
  const mat=new THREE.MeshLambertMaterial({vertexColors:true}), rows=20, grain={value:tex(GRAIN)};
  // бедер: жасыл жерге шөптің, қалғанына топырақтың суреті көбейтіледі; екі түрлі ауқым қайталануды жасырады
  mat.onBeforeCompile=q=>{q.uniforms.grain=grain;
    q.vertexShader=q.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 gp;').replace('#include <begin_vertex>','#include <begin_vertex>\ngp=position.xz;');
    q.fragmentShader=q.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 gp;uniform sampler2D grain;').replace('#include <color_fragment>',`#include <color_fragment>
      {vec3 a=texture2D(grain,gp*.27).rgb,b=${lowEnd?'a':'texture2D(grain,gp.yx*.061).rgb'};float k=smoothstep(.0,.12,vColor.g-vColor.r+.03);
      diffuseColor.rgb*=.42+mix(a.g,a.r,k)*.75+mix(b.g,b.r,k)*.45;}`)};
  for(let j0=0;j0<sz;j0+=rows){
    if(j0%80===0)yield;
    const box=new THREE.Box3();for(let i=j0*(sx+1);i<(j0+rows+1)*(sx+1);i++)box.expandByPoint(puff.position.fromBufferAttribute(p,i));
    const lods=[1,2,4].map(step=>{const idx=[], big=Math.min(4,step*2);
      const quad=(i,j,st)=>{const i1=Math.min(sx,i+st),a=j*(sx+1)+i,b=(j+st)*(sx+1)+i,c=(j+st)*(sx+1)+i1,d=j*(sx+1)+i1;idx.push(a,b,d,b,c,d)};
      for(let j=j0;j<j0+rows;j+=big)for(let i=0;i<sx;i+=big){
        // жолдан (14 м) және аренадан алыс ұяшықтар екі есе сирек: реңі онсыз да біркелкі
        const x=-w/2+(i+big/2)*w/sx, z=60-h+(j+big/2)*h/sz;
        if(Math.abs(x-pathX(-z))>14&&!inArena(x,z,3))quad(i,j,big);
        else for(let v=0;v<big;v+=step)for(let u=0;u<big&&i+u<sx;u+=step)quad(i+u,j+v,step);
      }
      const q=new THREE.BufferGeometry();for(const k of ['position','normal','color'])q.setAttribute(k,g.attributes[k]);q.setIndex(idx);
      q.boundingBox=box;q.boundingSphere=box.getBoundingSphere(new THREE.Sphere());return q});
    const m=new THREE.Mesh(lods[0],mat); m.receiveShadow=true; scene.add(m); ground.push({m,lods,box});
  }
}
export function heightAt(x,z){
  const s=-z,d=Math.abs(x-pathX(s)),far=d-(HALF+3);
  if(far<=0||ARENAS.some(a=>Math.hypot(x-a.x,z-a.z)<a.r*1.3))return 0;
  return Math.min(9,far*far*.035)*(.75+.35*Math.sin(x*.21+z*.13)+.2*Math.sin(z*.31));
}

// көп дана: тек көрініп тұрғандары буферге көшіріледі, сондықтан әр деңгейге бір ғана draw call
class Field{
  // levels: [{geo}] жақыннан алысқа; range(деңгей) -> шекара
  constructor(list,mat,geos,{range,shadow,rad,fade=0,thin=false,receive=true}){
    const n=list.length,o=new THREE.Object3D(),c=new THREE.Color();
    Object.assign(this,{n,range,rad,fade,thin,pos:list,mat:new Float32Array(n*16),col:list[0].c!==undefined?new Float32Array(n*3):null});
    list.forEach((t,i)=>{o.position.set(t.x,t.y,t.z);o.rotation.set(t.rx||0,t.r||0,0);o.scale.set(t.k,t.k*(t.h||1),t.k);o.updateMatrix();o.matrix.toArray(this.mat,i*16);if(this.col)c.set(t.c).toArray(this.col,i*3)});
    // деңгей: геометрия не {geo,mat} (алыс көріністің материалы бөлек)
    const make=l=>{const m=new THREE.InstancedMesh(l.geo||l,l.mat||mat,n);m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);if(this.col){m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(n*3),3);m.instanceColor.setUsage(THREE.DynamicDrawUsage)}m.frustumCulled=false;m.receiveShadow=receive;m.count=0;scene.add(m);return m};
    this.levels=geos.map(make);
    // көлеңке бөлек: тек батыр маңындағылар, негізгі камераға салынбайды
    if(shadow){const m=this.caster=make(shadow);m.castShadow=true;m.n=0;m.onBeforeShadow=()=>{m.count=m.n};m.onAfterShadow=()=>{m.count=0}}
    fields.push(this);
  }
  put(m,k,i,sc){const a=m.instanceMatrix.array,o=k*16;for(let j=0;j<16;j++)a[o+j]=this.mat[i*16+j];
    if(sc<1)for(let j=0;j<11;j++)if(j%4!==3)a[o+j]*=sc;
    if(this.col){const c=m.instanceColor.array;c[k*3]=this.col[i*3];c[k*3+1]=this.col[i*3+1];c[k*3+2]=this.col[i*3+2]}}
  update(cam,fx,fz){
    const cnt=[0,0,0],far=this.range(this.levels.length-1),near=this.range(0);let sh=0;
    for(let i=0;i<this.n;i++){const t=this.pos[i];
      if(this.thin&&(i*7)%10>=detail.dens*10)continue;
      const hx=t.x-fx,hz=t.z-fz;
      if(this.caster&&hx*hx+hz*hz<SHADOW*SHADOW)this.put(this.caster,sh++,i,1);
      const dx=t.x-cam.x,dz=t.z-cam.z,d=Math.sqrt(dx*dx+dz*dz);if(d>far)continue;
      sph.center.set(t.x,t.y+this.rad*t.k*.5,t.z);sph.radius=this.rad*t.k+2;if(!frustum.intersectsSphere(sph))continue;
      const l=this.levels.length>1&&d>near?1:0;
      this.put(this.levels[l],cnt[l]++,i,this.fade?clamp((far-d)/this.fade,0,1):1);
    }
    this.levels.forEach((m,l)=>upload(m,cnt[l]));
    if(this.caster){const m=this.caster;m.n=sh;upload(m,sh);m.count=0}
  }
}
function upload(m,n){m.count=n;if(!n)return;for(const a of [m.instanceMatrix,m.instanceColor])if(a){a.clearUpdateRanges();a.addUpdateRange(0,n*a.itemSize);a.needsUpdate=true}}
const SHADOW=lowEnd?13:22, frustum=new THREE.Frustum(), pm=new THREE.Matrix4(), sph=new THREE.Sphere(), last={p:new V(1e9,0,0),q:new THREE.Quaternion(),x:0,z:0};
// әр кадрда салу алдында: алыстағыны жасырады, даналарды қайта жинайды
export function cullWorld(camera,fx,fz){
  const c=camera.position;
  for(const k of cloth)k.visible=Math.hypot(k.position.x-c.x,k.position.z-c.z)<detail.far;
  if(!dirty&&last.p.distanceToSquared(c)<.36&&Math.abs(last.q.dot(camera.quaternion))>.9999&&Math.hypot(last.x-fx,last.z-fz)<1)return;
  dirty=false;last.p.copy(c);last.q.copy(camera.quaternion);last.x=fx;last.z=fz;
  frustum.setFromProjectionMatrix(pm.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  const near=detail.tree*.7;
  for(const g of ground){const d=g.box.distanceToPoint(c),q=g.lods[d<near?0:d<near+40?1:2];if(g.m.geometry!==q)g.m.geometry=q}
  for(const k of chunks)k.m.visible=k.box.distanceToPoint(c)<(k.far||detail.far);
  for(const f of fields)f.update(c,fx,fz);
}

// ағаш материалы: атлас + alphaTest, желмен аздап тербеледі; алыста жапырақ жоғалмасын деп альфа күшейтіледі,
// екі жақты карточканың артында нормаль аударылмайды (тәж біртегіс жарықтанады)
function leafy(url){
  const map=new THREE.TextureLoader().load(url,()=>{dirty=true});map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  const m=new THREE.MeshLambertMaterial({map,alphaTest:.45,side:THREE.DoubleSide,vertexColors:true});
  m.customProgramCacheKey=()=>'tree';
  m.onBeforeCompile=s=>{s.uniforms.uWind=wind;
    s.vertexShader='uniform float uWind;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      float sw=max(position.y-1.,0.)*.009, ph=instanceMatrix[3].x+instanceMatrix[3].z+position.y*.6;
      transformed.x+=sin(uWind*1.5+ph)*sw; transformed.z+=sin(uWind*1.1+ph*1.3+position.x*2.)*sw*.7;`);
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      vec2 tx=vMapUv*1024., ax=dFdx(tx), ay=dFdy(tx); diffuseColor.a*=1.+max(0.,.5*log2(max(dot(ax,ax),dot(ay,ay))))*.3;`)
      .replace('#include <normal_fragment_begin>',THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0','1.0'))};
  return m;
}
function treeGeo(d){
  const bin=(t,T)=>new T(Uint8Array.from(atob(t),c=>c.charCodeAt(0)).buffer), g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(Float32Array.from(bin(d.p,Int16Array),v=>v/1000),3));
  g.setAttribute('normal',new THREE.BufferAttribute(bin(d.nr,Int8Array),3,true));
  g.setAttribute('uv',new THREE.BufferAttribute(bin(d.uv,Uint16Array),2,true));
  g.setAttribute('color',new THREE.BufferAttribute(bin(d.c,Uint8Array),3,true));
  g.setIndex(new THREE.BufferAttribute(bin(d.i,Uint16Array),1));
  return g;
}
// көлеңке пішіні: дің және әр үшінші жапырақ карточкасы (үлкейтілген) — көлеңке жапырақ тәрізді шұбар болады
function treeShade(t,geo){
  const trunk=new THREE.CylinderGeometry(t.trunk*.5,t.trunk,t.h*.6,5,1,true).translate(0,t.h*.3,0);
  const P=geo.attributes.position,U=geo.attributes.uv,pos=[],uv=[],idx=[],first=P.count-t.nq*4,mid=new V(),p=new V();
  for(let q=0;q<t.nq;q+=3){const o=first+q*4,b=pos.length/3;mid.set(0,0,0);for(let j=0;j<4;j++)mid.add(p.fromBufferAttribute(P,o+j));mid.multiplyScalar(.25);
    for(let j=0;j<4;j++){p.fromBufferAttribute(P,o+j).sub(mid).multiplyScalar(1.45).add(mid);pos.push(p.x,p.y,p.z);uv.push(U.getX(o+j),U.getY(o+j))}
    idx.push(b,b+1,b+2,b,b+2,b+3)}
  // дің атластағы мөлдір емес қабықтан үлгі алады
  const T=trunk.attributes.position,base=pos.length/3,bu=U.getX(0),bv=U.getY(0);
  for(let i=0;i<T.count;i++){pos.push(T.getX(i),T.getY(i),T.getZ(i));uv.push(bu,bv)}
  for(const i of trunk.index.array)idx.push(base+i);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new THREE.Float32BufferAttribute(pos.map(()=>1),3));g.setAttribute('normal',new THREE.Float32BufferAttribute(pos.map((_,i)=>i%3===1?1:0),3));g.setIndex(idx);
  return g;
}

// ағаш отырғызу: өңірге қарай түрі ауысады, топ-топ болып, арасында алаң қалады
function forest(){
  const list={pine:[],birch:[],oak:[],bush:[],dead:[]}, all=[], c=new THREE.Color();
  const size={pine:[.65,1.2],birch:[.7,1.15],oak:[.9,1.45],bush:[.7,1.5],dead:[.85,1.45]};
  const plant=(n,x,z,min=HALF+1,r)=>{
    const s=-z, t=TREES.models[n], small=n==='bush';
    if(Math.abs(x-pathX(s))<(n==='dead'?HALF+3:min)||inArena(x,z,small?1.5:3)&&r===undefined)return;
    if(solids.some(o=>o.r>.3&&Math.hypot(o.x-x,o.z-z)<o.r+(o.r>1?3:1))||all.some(o=>Math.hypot(o.x-x,o.z-z)<(small?1:2.2)))return;
    const [a,b]=size[n], k=a+R()*(b-a), v=.8+R()*.2, warm=(R()-.45)*.16;
    const o={x,y:heightAt(x,z)-(small?.45*k:.12),z,r:r??R()*6.28,rx:(R()-.5)*(n==='dead'?.16:.08),k,h:.9+R()*.2,c:c.setRGB(Math.min(1,v*(1+warm)),v,v*(1-warm)).getHex()};
    list[n].push(o); all.push(o);
    if(!small)solid(x,z,t.trunk*k,t.h*k*.6,{y:o.y,see:t.cr*k*.7,y0:t.low*k});
  };
  for(const [x,z,r] of grove)plant(R()<.6?'pine':'birch',x,z,7,r);
  const kind=s=>{const q=R(); return s<55?(q<.55?'birch':'pine'):s<128?(q<.82?'pine':'birch'):s<205?(q<.85?'oak':'pine'):(q<.88?'dead':'pine')};
  // жол бойындағы топтар, содан соң артқы қатар (орман қабырғасы)
  for(const back of [false,true])for(let s0=-18;s0<END+30;s0+=back?5:6.5)for(const sd of [-1,1]){
    const s=s0+R()*5, open=s>=128, dry=s>=205;
    if(R()<(dry?.5:open?(back?.65:.45):(back?.12:.2)))continue;   // алаң
    const off=back?HALF+13+R()*16:HALF+2+R()*R()*9, cx=pathX(s)+sd*off, n=open?1+(R()*2|0):2+(R()*3|0), main=kind(s+R()*20-10);
    for(let i=0;i<n;i++)plant(R()<.75?main:kind(s),cx+(i?(R()-.5)*7:0),-s+(i?(R()-.5)*7:0));
    if(!back&&R()<(dry?.15:.7))for(let i=0;i<2;i++)plant('bush',cx-sd*(1.5+R()*2.5),-s+(R()-.5)*5,HALF+.5);
  }
  // жол мен шеткі ағаштар арасындағы бұталар (аласа, өтуге болады)
  for(let s=4;s<205;s+=7+R()*6){const sd=R()<.5?-1:1, off=6.8+R()*3;plant('bush',pathX(s)+sd*off,-s,6.5)}
  const near=leafy(TREES.atlas), far=leafy(TREES.far);
  for(const n in list){if(!list[n].length)continue;const t=TREES.models[n], geo=treeGeo(t.near);
    new Field(list[n],near,[geo,{geo:treeGeo(t.far),mat:far}],{range:l=>l?detail.far:detail.tree*.9,shadow:treeShade(t,geo),rad:t.h*1.1,receive:false})}
}

// жылжымайтын заттарды материалы мен 40 метрлік бөлігі бойынша біріктіреміз
function bake(){
  const by=new Map(),mats=new Map(),box=new THREE.Box3();
  for(const root of statics){root.updateMatrixWorld(true);root.traverse(o=>{
    if(!o.isMesh)return;
    const m=o.material;
    if(!m.map&&m.metalness>.55){m.metalness=.65;m.roughness=.42}   // металл бөлшектердің бәріне бір материал
    const mk=[m.type,m.map?.uuid,m.roughness,m.metalness,m.side,m.transparent,m.opacity].join();
    let mat=mats.get(mk);if(!mat){mat=m.clone();mat.color.set(0xffffff);mat.vertexColors=true;mats.set(mk,mat)}
    const src=o.geometry,g=new THREE.BufferGeometry(),n=src.attributes.position.count;
    for(const [k,size] of [['position',3],['normal',3],['uv',2]]){const a=src.attributes[k];if(k==='uv'&&!m.map)continue;const f=new Float32Array(n*size);if(a)for(let i=0;i<n;i++)for(let j=0;j<size;j++)f[i*size+j]=a.getComponent(i,j);g.setAttribute(k,new THREE.BufferAttribute(f,size))}
    const col=new Float32Array(n*3),vc=m.vertexColors&&src.attributes.color;for(let i=0;i<n;i++){col[i*3]=m.color.r*(vc?vc.getX(i):1);col[i*3+1]=m.color.g*(vc?vc.getY(i):1);col[i*3+2]=m.color.b*(vc?vc.getZ(i):1)}
    g.setAttribute('color',new THREE.BufferAttribute(col,3));
    g.setIndex(src.index?Array.from(src.index.array):Array.from({length:n},(_,i)=>i));
    g.applyMatrix4(o.matrixWorld);
    // таулар тұманнан силуэт болып көрінеді: қашықтықпен жасырылмайды, көлеңке түсірмейді
    const big=root.userData.far,sil=big||root.userData.sky,key=mk+'|'+big+sil+o.castShadow+'|'+Math.floor(o.matrixWorld.elements[14]/(big?60:40));
    (by.get(key)||by.set(key,{mat,cast:o.castShadow&&!big,recv:o.receiveShadow,sil,big,list:[]}).get(key)).list.push(g);
  })}
  for(const b of by.values()){const g=mergeGeometries(b.list);g.computeBoundingSphere();g.computeBoundingBox();
    const m=new THREE.Mesh(g,b.mat);m.castShadow=b.cast;m.receiveShadow=b.recv;scene.add(m);// таулар аспаннан бұрын салынады: аспан сферасынан (190) арғысы көрінбейді, сондықтан салудың да қажеті жоқ
    if(b.big){m.renderOrder=-1;chunks.push({m,box:g.boundingBox,far:200})}else if(!b.sil)chunks.push({m,box:g.boundingBox})}
  statics.length=0;
}

// жылтыраған нүктелер: бәрі бір draw call, камераға қарап тұрады
function glows(n,o){
  const m=new THREE.MeshBasicMaterial({map:DOT,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,...o});
  m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <project_vertex>','vec4 mvPosition=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);mvPosition.xy+=transformed.xy*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));gl_Position=projectionMatrix*mvPosition;')};
  const mesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),m,n);mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(mesh);return mesh;
}
function parts(name){const out=[];LIB[name].scene.updateMatrixWorld(true);LIB[name].scene.traverse(o=>{if(o.isMesh){const g=o.geometry.clone();
  // квантталған нүктелерді кәдімгі санға айналдырамыз
  for(const k of Object.keys(g.attributes)){const a=g.attributes[k],f=new Float32Array(a.count*a.itemSize);for(let i=0;i<a.count;i++)for(let j=0;j<a.itemSize;j++)f[i*a.itemSize+j]=a.getComponent(i,j);g.setAttribute(k,new THREE.BufferAttribute(f,a.itemSize))}
  g.applyMatrix4(o.matrixWorld);out.push({g,m:o.material})}});return out}
export function prop(name,x,z,k=1,r=0,y){
  const o=LIB[name].scene.clone(); o.position.set(x,y??heightAt(x,z),z); o.scale.setScalar(k); o.rotation.y=r;
  o.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true}}); statics.push(o); return o;
}

// yards — үйлердің ауласы: ішіне ағаш, шөп, тас түспейді
const yards=[], inArena=(x,z,pad=1)=>ARENAS.some(a=>Math.hypot(x-a.x,z-a.z)<a.r+pad)||yards.some(a=>Math.hypot(x-a.x,z-a.z)<a.r+pad*.5);
function vegetation(){
  // шөп түптері
  const blade=new THREE.BufferGeometry(); const v=[];
  for(let i=0;i<5;i++){const a=i*1.9,dx=Math.cos(a)*.12,dz=Math.sin(a)*.12;v.push(dx-.05,0,dz, dx+.05,0,dz, dx*2.2,.22+(i%3)*.05,dz*2.2)}
  for(let i=0,n=v.length;i<n;i+=9)v.push(v[i+3],v[i+4],v[i+5],v[i],v[i+1],v[i+2],v[i+6],v[i+7],v[i+8]);   // екі беті де жоғары қарап жарықтанады
  blade.setAttribute('position',new THREE.Float32BufferAttribute(v,3)); blade.setAttribute('normal',new THREE.Float32BufferAttribute(v.map((_,i)=>i%3===1?1:0),3));
  const nrm=blade.attributes.normal; for(let i=0;i<nrm.count;i++)nrm.setXYZ(i,0,1,0);
  const grass=[],flower=[],c=new THREE.Color();
  for(let i=0;i<(lowEnd?3800:7000);i++){
    const s=R()*(END+16)-8, off=(R()<.5?-1:1)*(3.7+R()*R()*18), x=pathX(s)+off, z=-s; if(inArena(x,z,-.5))continue;
    mix(s,'grass',c).offsetHSL((R()-.5)*.04,.05,R()*.1+.06);
    grass.push({x,y:heightAt(x,z),z,r:R()*6,k:.7+R()*.9,c:c.getHex()});
    if(i%9===0)flower.push({x:x+R()-.5,y:heightAt(x,z)+.22,z:z+R()-.5,k:.6+R()*.7,c:[0xfff2c0,0xff7a6a,0x8fd4ff,0xffd23c,0xd9a0ff][i%5]});
  }
  const grassRange=()=>detail.grass;
  new Field(grass,new THREE.MeshLambertMaterial({side:THREE.FrontSide}),[blade],{range:grassRange,rad:.5,fade:10,thin:true});
  new Field(flower,new THREE.MeshLambertMaterial({}),[new THREE.IcosahedronGeometry(.09,0)],{range:grassRange,rad:.2,fade:8});
  // ағаштар, тастар, таулар
  forest();
  const rocks={rockA:[],rockB:[]};
  for(let i=0;i<260;i++){const s=R()*END, off=(R()<.5?-1:1)*(4.5+R()*14), x=pathX(s)+off, z=-s; if(inArena(x,z,1))continue;
    rocks[R()<.5?'rockA':'rockB'].push({x,y:heightAt(x,z),z,r:R()*6,k:1+R()*R()*5})}
  // ірі тастар өтпейді, ұсақтары тек көрініс
  for(const n in rocks)rocks[n]=rocks[n].filter(t=>{const r=t.k*(n==='rockA'?.15:.17),h=t.k*(n==='rockA'?.07:.19);
    if(r<.42||h<.3)return true;if(!roomy(t.x,t.z,r))return false;solid(t.x,t.z,r,h,{y:t.y});return true});
  for(const n in rocks)for(const {g,m} of parts(n))for(const t of rocks[n]){const o=new THREE.Mesh(g,m);o.position.set(t.x,t.y,t.z);o.rotation.y=t.r;o.scale.setScalar(t.k);o.receiveShadow=true;statics.push(o)}
}

export function flame(x,y,z,size=.55,color=0xffa33a){flames.push({x,y,z,color,size,p:R()*9})}
function add(mesh,x,y,z,cast=true){mesh.position.set(x,y,z);mesh.castShadow=cast;mesh.receiveShadow=true;statics.push(mesh);return mesh}
// үйлер мен ғимараттар: blender/houses.py -> packs/houses.js. Әр модельде толық, low (алыстан), glow (от, терезе), kit (қасындағы зат) бар
const homes={};
function place(name,x,z,k,r,y,yard){(homes[name]||=[]).push({x,y,z,k,r});if(yard)yards.push({x,z,r:yard*k})}
// үй осіндегі нүкте (оңға dx, алға dz) -> карта
const at=(x,z,r,dx,dz)=>[x+Math.cos(r)*dx+Math.sin(r)*dz,z-Math.sin(r)*dx+Math.cos(r)*dz];
const toRoad=(x,z)=>x<pathX(-z)?Math.PI/2:-Math.PI/2;
const smoke=(x,y,z,k)=>{for(let i=0;i<4;i++)flame(x-i*.18*k,y+i*.62*k,z,(1-i*.17)*k,0x3c3438)};
// есіктер: жаулар осыдан шығады. a — ішкі нүкте, b — сыртқы нүкте; ашылғанда орнында қараңғы ойық пен жылы сәуле көрінеді
export const DOORS=[];
function door(x,z,r,y,dx,dz,w,h0,h,out){const [ax,az]=at(x,z,r,dx,dz-1.1),[bx,bz]=at(x,z,r,dx,out),[px,pz]=at(x,z,r,dx,dz);DOORS.push({s:-z,sd:Math.sign(x-pathX(-z)),ax,az,bx,bz,px,pz,r,y,w,h0,h,open:0,to:0})}
export function openDoor(D){D.to=1}
let holes;
function makeDoors(){const g=new THREE.PlaneGeometry(1,1,2,3).translate(0,.5,0),p=g.attributes.position,c=[];
  for(let i=0;i<p.count;i++){const k=(1-p.getY(i))*(1-Math.abs(p.getX(i))*1.1);c.push(.03+k*.62,.018+k*.27,.012+k*.07)}g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
  holes=new THREE.InstancedMesh(g,new THREE.MeshBasicMaterial({vertexColors:true}),DOORS.length);holes.frustumCulled=false;holes.visible=false;scene.add(holes)}
export function shutDoors(){for(const d of DOORS){d.open=d.to=0}if(holes)holes.visible=false}
function updateDoors(dt){let on=false,ch=false;for(const d of DOORS){if(d.open!==d.to){d.open=Math.min(1,d.open+dt*5);ch=true}if(d.open)on=true}
  if(!ch&&holes.visible===on)return;holes.visible=on;
  DOORS.forEach((d,i)=>{puff.position.set(d.px,d.y+d.h0,d.pz);puff.rotation.set(0,d.r,0);puff.scale.set(Math.max(1e-4,d.w*d.open),d.open?d.h:1e-4,1);puff.updateMatrix();holes.setMatrixAt(i,puff.matrix)});puff.rotation.set(0,0,0);holes.instanceMatrix.needsUpdate=true}
export function yurt(x,z,k=1,r=toRoad(x,z),kazan=true){
  const y=heightAt(x,z)*.5; place('yurt',x,z,k,r,y,3.2); solid(x,z,2.66*k,3.3*k,{y}); door(x,z,r,y,0,2.64*k,.98*k,.14*k,1.42*k,4.4*k);
  if(kazan){const [a,b]=at(x,z,r,3.5*k,1.7*k),h=heightAt(a,b);place('yurt:kit',a,b,1.05,r,h);flame(a,h+.3,b,.5);solid(a,b,.75,1.5,{y:h})}
}
export function house(x,z,k=1,r=toRoad(x,z),rail=true){
  const y=heightAt(x,z)*.5, [cx,cz]=at(x,z,r,-.1*k,.75*k), [mx,mz]=at(x,z,r,-3.42*k,-.95*k);
  place('house',x,z,k,r,y,4.6); door(x,z,r,y,-1.05*k,2.56*k,k,.42*k,2*k,5.4*k); wall(cx,cz,3.75*k,3.45*k,r,5*k); solids[solids.length-1].y=y; smoke(mx,y+6.1*k,mz,.7*k);
  if(rail){const [a,b]=at(x,z,r,6.1*k,.6*k),q=r+.25,h=heightAt(a,b);place('house:kit',a,b,1,q,h);wall(...at(a,b,q,0,-.35),1.6,.7,q,1.1);solids[solids.length-1].y=h}
}
// әр түрден бір Field: жақында толық, алыста low; тек көрінгені салынады
function settle(){
  for(const id in homes){const [name,kit]=id.split(':'),n=[];LIB[name].scene.traverse(o=>{if(o.isMesh)n.push(o.name)});
    const p={};parts(name).forEach((q,i)=>{const k=['low','glow','kit'].find(t=>n[i].startsWith(t))||'full';p[k]=q});
    const {g,m}=p[kit||'full'];g.computeBoundingBox();const b=g.boundingBox,rad=Math.max(b.max.y,b.max.x);
    new Field(homes[id],m,kit?[g]:[g,p.low.g],{range:kit?()=>detail.far*.45:l=>l?detail.far:detail.tree,shadow:g,rad});
    if(p.glow&&!kit)new Field(homes[id],new THREE.MeshBasicMaterial({map:p.glow.m.map}),[p.glow.g],{range:()=>detail.far,rad})}
}
function brazier(x,z){
  solid(x,z,.5,1.6);
  add(new THREE.Mesh(new THREE.CylinderGeometry(.28,.45,1.3,8),M(0x6d5560)),x,.65,z);
  add(new THREE.Mesh(new THREE.CylinderGeometry(.5,.3,.3,10),M(0x3a2a30)),x,1.42,z);
  flame(x,1.85,z,.75); flame(x,1.7,z,.45,0xfff0a0);
}
// үлкен жартас жүретін жерге кірмейді: жолдан сыртқа қарай жылжытылады
function pushAside(x,z,r){const sd=x<pathX(-z)?-1:1;
  const hits=()=>{for(let q=0;q<6.28;q+=.4){if(walkable(x+Math.sin(q)*r,z+Math.cos(q)*r))return true}return walkable(x,z)};
  for(let i=0;i<60&&hits();i++)x+=sd*.4;return x}
function arenas(){
  // жол бойындағы дуалдар мен шамдар (бірінші: қалғаны олардан қашықтық сақтайды)
  for(let s=8;s<END-10;s+=13){const sd=(s/13|0)%2?1:-1, x=pathX(s)+sd*5.2, z=-s; if(inArena(x,z,2))continue;
    prop('torch',x,z,1.4,0,1.2); add(new THREE.Mesh(new THREE.CylinderGeometry(.08,.12,1.6,6),M(0x5a3a28)),x,.6,z); flame(x,2.25,z,.5); solid(x,z,.2,2.2);
    const fx2=pathX(s+5)-sd*5.6; for(let k=0;k<4;k++){const zz=-(s+5+k*1.3), xx=pathX(-zz)-sd*5.6; if(inArena(xx,zz,4))continue;
      add(new THREE.Mesh(new THREE.BoxGeometry(.16,1,.16),M(0x8a5a38)),xx,.5,zz); 
      // арқалық пен қабырға келесі бағанаға қарай бұрылады: сатылы бұрыш (тұзақ) қалмайды
      const nx=pathX(-zz+1.3)-sd*5.6, rot=Math.atan2(xx-nx,1.3), mx=(xx+nx)/2, len=Math.hypot(xx-nx,1.3);
      add(new THREE.Mesh(new THREE.BoxGeometry(.08,.12,len+.1),M(0x9a6a42)),mx,.75,zz-.65).rotation.y=rot;wall(mx,zz-.65,.1,len/2+.08,rot,.85)}}
  const tone=[0x2f8f6a,0xc05a3a,0x56626e,0x8a6a3a,0x7a3a8a];
  ARENAS.forEach((a,i)=>{
    // шеңбер бойындағы тас бағаналар мен оттар (кіре беріс пен шығыс ашық)
    for(let k=0;k<20;k++){const q=k/20*Math.PI*2, x=a.x+Math.sin(q)*(a.r+1), z=a.z+Math.cos(q)*(a.r+1);
      if(Math.abs(Math.sin(q))<.45)continue;
      if(k%3===0&&!(i===1&&k===3)&&!(i===2&&k===15))brazier(x,z)}   // үйдің алдын жаппайды
    const rim=new THREE.Mesh(new THREE.RingGeometry(a.r-.45,a.r-.15,64),new THREE.MeshBasicMaterial({color:tone[i],transparent:true,opacity:.65}));
    rim.rotation.x=-Math.PI/2; rim.position.set(a.x,.03,a.z); statics.push(rim);
  });
  const [a0,a1,a2,a3,a4]=ARENAS;
  // 1: тоғай
  for(let k=0;k<40;k++){const q=R()*6.28, r=a0.r+3+R()*7, x=a0.x+Math.sin(q)*r, z=a0.z+Math.cos(q)*r; if(Math.abs(x-pathX(-z))>7)grove.push([x,z,R()*6])}
  // 2: киіз үйлер ауылы: есіктері ортаға қарайды
  const face=(f,a,dx,dz,k,...o)=>f(a.x+dx,a.z+dz,k,Math.atan2(-dx,-dz),...o);
  for(const [dx,dz,k,q] of [[-18.9,6.4,1.12,1],[19.8,2.6,1.12,1],[-18.4,-7.6,1.05,1],[15.4,13.2,1.05,0],[-14.4,14.6,1,0]])face(yurt,a1,dx,dz,k,!!q);
  face(house,a1,16.4,-16.2,1,false);
  for(let k=0;k<8;k++){const q=R()*1.5-.75, l=18.4+R(), x=a1.x+(k%2?1:-1)*Math.cos(q)*l, z=a1.z+Math.sin(q)*l, r=R()*6;if(!roomy(x,z,.2))continue;prop('barrel',x,z,.6,r);solid(x,z,.54,1.2)}
  // 3: ұста дүкені: пештің аузы мен мұржасы, қарсы жақта төстер
  const fz=a2.z, fx=a2.x-19.9;
  place('smithy',fx,fz,1,Math.PI/2,0,5); wall(fx+.8,fz,2.15,4.45,0,5);
  flame(fx+.35,.75,fz+1.75,1.25); flame(fx+.3,.6,fz+1.3,.8,0xffc45a); flame(fx+.3,.6,fz+2.2,.8,0xffc45a); smoke(fx-.62,8.2,fz+1.75,1.5);
  for(const [dx,dz] of [[18,3],[19,-6],[17.5,9]]){place('smithy:kit',a2.x+dx,a2.z+dz,1.1,dz,0);prop('barrel',a2.x+dx,a2.z+dz+1.5,.6);solid(a2.x+dx,a2.z+dz,.6,1.1);solid(a2.x+dx,a2.z+dz+1.5,.54,1.2)}
  // 4: дәудің үңгірі
  const rock=new THREE.MeshLambertMaterial({color:0x9a8a88,map:tex(STONE)}), shapes=[0,1,2,3].map(boulder);
  for(let k=0;k<38;k++){const q=Math.PI*.5+R()*Math.PI, r=a3.r+4+R()*5, z=a3.z+Math.cos(q)*r*.8, s=1.5+R()*3.5; let x=a3.x+Math.sin(q)*r*(k%2?1:-1);
    if(Math.abs(x-pathX(-z))<7)continue; x=pushAside(x,z,s*.92); const m=add(new THREE.Mesh(shapes[k%4],rock),x,s*.45,z); m.scale.setScalar(s); m.rotation.set((R()-.5)*.5,R()*6,(R()-.5)*.5); solid(x,z,s*.92,s*1.5)}
  // сандықтар шеңбердің сыртында тұрады: айқас кезінде ешкім қысылмайды
  for(const [dx,dz] of [[-12,8],[13,-9],[-14,-6],[14,7]]){const q=18.3/Math.hypot(dx,dz);prop('chest',a3.x+dx*q,a3.z+dz*q,1,R()*6);solid(a3.x+dx*q,a3.z+dz*q,.85,1.4)}
  // 5: айдаһар қақпасы: батыр екі тіреудің арасынан өтеді, аузы мен көзі жанады
  const gz=a4.z-a4.r-3, gx=a4.x;
  place('gate',gx,gz,1,0,0); for(const sd of [-1,1]){wall(gx+sd*8.1,gz,1.9,1.85,0,4.8);flame(gx+sd*.95,9.85,gz+2.35,.7,0xc06aff)} flame(gx,8.25,gz+2.6,1.9,0xc06aff);
  for(let k=0;k<12;k++){const x=a4.x+(k%2?1:-1)*(a4.r+2.5), z=a4.z-12+(k>>1)*4.6;prop('pillar',x,z,.9);solid(x,z,.85,3.6)}
  // жол бойы: киіз үй мен дала үйі кезектеседі, есігі жолға қарайды
  for(const [s,sd,f,k] of [[15,-1,yurt,1.15],[27,1,house,1],[79,-1,house,1],[88,1,yurt,1.15],[142,1,house,1],[150,-1,yurt,1.1],[198,1,yurt,1.15],[207,-1,house,1],[259,1,house,1],[270,-1,yurt,1.15],
    // қарсы бет: жаулар екі жақтан да шығады
    [13,1,yurt,1],[31,-1,yurt,1.05],[74,1,yurt,1.05],[91,-1,yurt,1],[137,-1,yurt,1.05],[155,1,yurt,1],[194,-1,yurt,1.05],[210,1,yurt,1.05],[256,-1,yurt,1.1],[274,1,yurt,1.05]])f(pathX(s)+sd*(f===yurt?14.4:15.4),-s,k);
  settle();
}
function makeMotes(){
  for(let i=0;i<60;i++)motes.push({size:.06+R()*.09,x:R()*40,z:R()*40,y:.5+R()*4,v:.3+R(),p:R()*6});
  moteMesh=glows(60,{color:0xffe29a,opacity:.7});
}
// сынатын бөшке, жәшік, құмыра: жол жиегінде топ-топ, ареналарда шеңбер бойымен
function breakables(){
  const put=(x,z)=>{if(roomy(x,z,.1)&&!spots.some(p=>Math.hypot(p.x-x,p.z-z)<1.15))spots.push({x,z,r:R()*6,kind:['barrel','crate','jug'][R()*3|0]})};
  for(let s=9;s<END-12;s+=6.5){
    if(ARENAS.some(a=>Math.abs(s-a.s)<a.r+2))continue;
    const sd=R()<.5?-1:1, off=3.1+R()*1.1, n=1+(R()*3|0);
    for(let k=0;k<n;k++)put(pathX(s+k*.9)+sd*(off+(k%2)*1.1),-s-k*.9);
  }
  for(const a of ARENAS)for(let k=0;k<7;k++){const q=k/7*Math.PI*2+.45, r=11.5+R()*2.2; put(a.x+Math.sin(q)*r,a.z+Math.cos(q)*r)}
}
// arenas() бірінші: тастар дуал мен бағаналардан қашықтықты содан кейін тексереді
// сабақта бөлік-бөлік салынады (main.js): араларында бет жауап бере алады
export function* worldParts(){makeSky();yield;yield* makeGround();for(const f of [arenas,vegetation,makeMotes,breakables,bake,makeDoors]){yield;f()}
  const c=new THREE.Color();flameMesh=glows(flames.length);flames.forEach((f,i)=>flameMesh.setColorAt(i,c.set(f.color)))}
export function buildWorld(){for(const _ of worldParts());}
