// skins.js: пәнге сай киіндіру. Дене торы бір рет қайта құрылады (бояу + кесу + буынға ілінген бөліктер), артық салу шақыруы жоқ
import {THREE,LIB} from './core.js';
import {theme,onTheme} from './themes.js';
import {KITS as A} from './kits-a.js';
import {KITS as B} from './kits-b.js';
const KITS={...A,...B}, cache=new Map(), TIME={value:0};
export const skinTime=t=>{TIME.value=t};
onTheme(()=>{for(const g of cache.values())g?.dispose();cache.clear()});
const lum=c=>c.r*.3+c.g*.59+c.b*.11, turn={};
/* KITS[кілт]={
     pattern:'GLSL',            // p — дене нүктесі (бойы ~1.9), t — уақыт, H — тақырып түсі; diffuseColor.rgb мен em (жарық) өзгертіледі
     kinds:{minion|rogue|brute|shaman|b0|b1|b2|b3: сипат немесе [нұсқа, нұсқа]}}
   сипат={ramp:['#қою','#ашық',күші 0..1], metal:['#қою','#ашық',күші], cut:['head',...] буын түгел кесіледі, arm:қашықтық (қолындағы бұрынғы қару: оң қол буынынан осыдан алысы кесіледі), armL: сол қолға,
          eyes:false (бұрынғы жарық көзді жасыру), wear:[[бөлік, буын, {p:[x,y,z], r:[градус], s:масштаб не [x,y,z], mirror:true}], ...]} */
const spec=(kit,kind)=>{const k=kit.kinds[kind];if(!Array.isArray(k))return [k,kind];const n=turn[kind]=(turn[kind]||0)+1,i=n%k.length;return [k[i],kind+i]};
const D2=Math.PI/180;
function build(mesh,base,S,metal,kitName){
  const at=base.attributes,sk=mesh.skeleton,bi=n=>{const i=sk.bones.findIndex(b=>b.name===n);if(i<0)throw Error('буын жоқ: '+n);return i};
  const pos=[],nor=[],col=[],si=[],sw=[],idx=[],c=new THREE.Color(),p=new THREE.Vector3(),n=new THREE.Vector3(),r=metal?S.metal||S.ramp:S.ramp,lo=r&&new THREE.Color(r[0]),hi=r&&new THREE.Color(r[1]);
  const top=[],cut=new Set((S.cut||[]).map(bi)),toBone=i=>new THREE.Matrix4().multiplyMatrices(sk.boneInverses[i],mesh.bindMatrix),hr=bi('handr'),hl=bi('handl'),R=toBone(hr),L=toBone(hl);
  for(let i=0;i<at.position.count;i++){
    p.fromBufferAttribute(at.position,i);pos.push(p.x,p.y,p.z);nor.push(at.normal.getX(i),at.normal.getY(i),at.normal.getZ(i));
    c.setRGB(at.color.getX(i),at.color.getY(i),at.color.getZ(i));
    if(r){const k=Math.min(1,Math.sqrt(lum(c))*1.15),q=r[2]??1;c.setRGB(c.r+(lo.r+(hi.r-lo.r)*k-c.r)*q,c.g+(lo.g+(hi.g-lo.g)*k-c.g)*q,c.b+(lo.b+(hi.b-lo.b)*k-c.b)*q)}
    col.push(c.r,c.g,c.b);let b=0,w=-1;for(let k=0;k<4;k++){const j=at.skinIndex.getComponent(i,k),v=at.skinWeight.getComponent(i,k);si.push(j);sw.push(v);if(v>w){w=v;b=j}}
    let gone=cut.has(b);if(!gone&&S.arm&&b===hr)gone=p.applyMatrix4(R).length()>S.arm;else if(!gone&&S.armL&&b===hl)gone=p.applyMatrix4(L).length()>S.armL;
    top.push(gone);
  }
  const I=base.index;for(let i=0;i<I.count;i+=3){const a=I.getX(i),b=I.getX(i+1),d=I.getX(i+2);if(top[a]&&top[b]&&top[d]||(top[a]||top[b]||top[d])&&S.arm)continue;idx.push(a,b,d)}
  if(!metal)for(const [name,bone,o={}] of S.wear||[])for(const s of o.mirror?[1,-1]:[1])for(const g of ['','_g']){
    const src=LIB[kitName].scene.getObjectByName(name+g);if(!src){if(!g&&!LIB[kitName].scene.getObjectByName(name+'_g'))throw Error('бөлік жоқ: '+name);continue}
    const bn=s<0?bone.replace(/l$/,'r'):bone,i=bi(bn),q=o.p||[0,0,0],e=o.r||[0,0,0],z=Array.isArray(o.s)?o.s:[o.s||1,o.s||1,o.s||1];
    src.updateWorldMatrix(true,false);
    const M=toBone(i).invert().multiply(new THREE.Matrix4().compose(new THREE.Vector3(q[0]*s,q[1],q[2]),new THREE.Quaternion().setFromEuler(new THREE.Euler(e[0]*D2,e[1]*D2*s,e[2]*D2*s)),new THREE.Vector3(z[0]*s,z[1],z[2]))).multiply(src.matrixWorld);
    const N=new THREE.Matrix3().getNormalMatrix(M),G=src.geometry,K=G.attributes,first=pos.length/3,flip=M.determinant()<0;
    for(let v=0;v<K.position.count;v++){p.fromBufferAttribute(K.position,v).applyMatrix4(M);pos.push(p.x,p.y,p.z);n.fromBufferAttribute(K.normal,v).applyMatrix3(N).normalize();nor.push(n.x,n.y,n.z);
      const f=g?2.2:1;col.push(K.color.getX(v)*f+(g?.02:0),K.color.getY(v)*f+(g?.02:0),K.color.getZ(v)*f+(g?.02:0));si.push(i,0,0,0);sw.push(1,0,0,0)}
    const J=G.index;for(let v=0;v<J.count;v+=3){const a=first+J.getX(v),b=first+J.getX(v+1),d=first+J.getX(v+2);flip?idx.push(a,d,b):idx.push(a,b,d)}
  }
  const g=new THREE.BufferGeometry(),f=(a,k)=>new THREE.Float32BufferAttribute(a,k);
  g.setAttribute('position',f(pos,3));g.setAttribute('normal',f(nor,3));g.setAttribute('color',f(col,3));g.setAttribute('skinWeight',f(sw,4));g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(si,4));g.setIndex(idx);
  base.computeBoundingBox();g.userData.k=1.9/(base.boundingBox.max.y-base.boundingBox.min.y);g.computeBoundingSphere();return g;
}
// kind: моб түрі немесе 'b0'..'b3'
export function dress(actor,kind){
  const kit=KITS[theme.key];if(!kit?.kinds[kind])return;
  const [S,key]=spec(kit,kind),H=new THREE.Color(theme.hot),done=new Set();
  actor.model.traverse(m=>{
    if(!m.isSkinnedMesh)return;
    if(actor.glows.includes(m)){if(S.eyes===false)m.visible=false;return}
    const metal=m.material.name==='m',id=key+(metal?'|m':'|c')+m.geometry.id;let g=cache.get(id);if(!g)cache.set(id,g=build(m,m.geometry,S,metal,'kit_'+theme.key));m.geometry=g;
    const mt=m.material;if(done.has(mt))return;done.add(mt);mt.vertexColors=true;
    const old=mt.onBeforeCompile,ck=actor.u?'boss':'mob',uk={value:g.userData.k};
    mt.customProgramCacheKey=()=>ck+theme.key;
    mt.onBeforeCompile=(s,r)=>{old.call(mt,s,r);Object.assign(s.uniforms,{sH:{value:H},sT:TIME,sK:uk});
      s.vertexShader='varying vec3 vS;uniform float sK;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvS=position*sK;');
      s.fragmentShader='varying vec3 vS;uniform vec3 sH;uniform float sT;\n'+s.fragmentShader
        .replace('#include <color_fragment>',`#include <color_fragment>
          vec3 em=vec3(0.);float lit=step(1.001,max(vColor.r,max(vColor.g,vColor.b)));
          if(lit>.5){em=vColor*.55;}else{vec3 p=vS,H=sH;float t=sT;${kit.pattern||''}}`)
        .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=em;')};
    mt.needsUpdate=true;
  });
}
