// fatality.js: ақырғы соққы (фаталити) — жалмауызды аяқтау көрінісі, киномен түсіретін камера, баяулату, мобты әсерлі құлату.
// Қан мен кесілген дене жоқ: жарық, стихия, пән таңбалары. Күйі — G.fat (жалмауыз) және MB (моб); экрандағы бәрі соған қарап әр кадрда есептеледі.
import {THREE,rnd,clamp,lerp,scene,camera,sun,hemi,LIB,lowEnd} from './core.js';
import * as PH from './physics.js';
import * as VX from './vfx.js';
import {FX,shake,dropMark,hurtEnemy} from './fight.js';
import {heightAt} from './world.js';
import {WEAPONS} from './weapons.js';
import {muzzle} from './look.js';
import {cam,clearLength} from './camera.js';
const sfx=(n,p)=>UI.sfx(n,p), PI=Math.PI, sin=Math.sin, cos=Math.cos, hyp=Math.hypot;
const TOUCH=navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches;
const soft=matchMedia('(prefers-reduced-motion:reduce)').matches;
const V=new THREE.Vector3(),V2=new THREE.Vector3(),V3=new THREE.Vector3(),K=new THREE.Color(),M4=new THREE.Matrix4(),Q=new THREE.Quaternion(),EU=new THREE.Euler(),S3=new THREE.Vector3();
const rgb=c=>[(c>>16&255)/255,(c>>8&255)/255,(c&255)/255], ease=t=>t*t*(3-2*t), out=t=>1-(1-t)**3, inn=t=>t*t*t, span=(t,a,b)=>clamp((t-a)/(b-a),0,1);
const face=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);

/* ==================== эффект пулдары: бәрі алдын ала жасалады, тек көрініс кезінде салынады ==================== */
const BLEND={transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendEquation:THREE.AddEquation};
const NOISE='float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}';
const time={value:0}, vec=c=>new THREE.Vector3(...rgb(c));
const add=(m,o)=>{m.frustumCulled=false;m.renderOrder=o;m.castShadow=m.receiveShadow=false;m.visible=false;scene.add(m);return m};

/* ---------- таңбалар бұлты: дененің бетінен алынған нүктелер таңбаға айналып ұшады (бір салу шақыруы) ---------- */
const CN=lowEnd?560:1000, cg=new THREE.InstancedBufferGeometry();
cg.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));cg.setIndex([0,1,2,0,2,3]);cg.instanceCount=0;
const CA=['aP','aV','aC','aS'].map(n=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(CN*4),4);a.setUsage(THREE.DynamicDrawUsage);cg.setAttribute(n,a);return a});
const sheet=document.createElement('canvas');sheet.width=sheet.height=512;const atlas=new THREE.CanvasTexture(sheet);atlas.generateMipmaps=false;atlas.minFilter=THREE.LinearFilter;
const cu={T:{value:0},life:{value:2},g:{value:0},drag:{value:2},up:{value:0},sw:{value:new THREE.Vector3()},atlas:{value:atlas}};
const cloudM=add(new THREE.Mesh(cg,new THREE.ShaderMaterial({...BLEND,uniforms:cu,
  vertexShader:`attribute vec4 aP,aV,aC,aS;uniform float T,life,g,drag,up;uniform vec3 sw;varying vec2 u;varying vec4 c;
  void main(){float t=max(0.,T-aV.w),e=(1.-exp(-drag*t))/drag;vec3 p=aP.xyz+aV.xyz*e;p.y+=(up*(.5+aS.y)-g)*t*t*.5;
    float a=sw.z*(.5+aS.y)*(1.-exp(-1.6*t)),s=sin(a),k=cos(a);vec2 q=p.xz-sw.xy;p.xz=sw.xy+vec2(q.x*k-q.y*s,q.x*s+q.y*k);
    float r=aP.w*smoothstep(0.,.1,T+.03)*(1.-smoothstep(life*(.62+aS.y*.2),life*(.8+aS.y*.2),T))*(1.+min(t,.5)*.7);p.y=max(p.y,.08+aP.w*.5);
    float w=aS.x*t+aS.z,f=cos(w*.9);f=sign(f)*max(.25,abs(f));vec2 o=position.xy*vec2(t>0.?f:1.,1.)*r;float z=aS.z*(.12+min(t,1.)*.5);o=vec2(o.x*cos(z)-o.y*sin(z),o.x*sin(z)+o.y*cos(z));
    u=(vec2(mod(aC.w,4.),3.-floor(aC.w*.25+.001))+position.xy*.48+.5)*.25;c=vec4(aC.rgb,aS.w);vec4 v=viewMatrix*vec4(p,1.);v.xy+=o;v.z+=.25;gl_Position=projectionMatrix*v;}`,
  fragmentShader:'uniform sampler2D atlas;varying vec2 u;varying vec4 c;void main(){vec4 m=texture2D(atlas,u);if(m.a<.02)discard;vec3 k=mix(c.rgb*.28,mix(c.rgb,vec3(1.),smoothstep(.75,1.,m.r)*.45),m.r);gl_FragColor=vec4(k*m.a,m.a*c.a);}'})),13);
// таңбалар парағы: 16 ұяшық; жазу не сурет салатын функция
const D={
  star(g){poly(g,5,27,11)}, tri(g){poly(g,3,28)}, shard(g){g.moveTo(-4,-29);g.lineTo(9,-4);g.lineTo(3,28);g.lineTo(-9,6)}, chip(g){g.moveTo(-20,-12);g.lineTo(6,-20);g.lineTo(22,4);g.lineTo(2,20);g.lineTo(-18,12)},
  rock(g){poly(g,6,25)}, dia(g){poly(g,4,28)}, ring(g){g.arc(0,0,24,0,7);g.arc(0,0,14,0,7,true)}, dot(g){g.arc(0,0,20,0,7)},
  sun(g){poly(g,8,28,14)}, bolt(g){g.moveTo(8,-29);g.lineTo(-15,4);g.lineTo(-2,4);g.lineTo(-9,29);g.lineTo(16,-6);g.lineTo(3,-6)},
  petal(g){g.moveTo(0,28);g.bezierCurveTo(-30,4,-16,-26,0,-28);g.bezierCurveTo(16,-26,30,4,0,28)}, leaf(g){g.moveTo(-26,22);g.quadraticCurveTo(-22,-22,26,-24);g.quadraticCurveTo(24,20,-26,22)},
  flower(g){for(let i=0;i<5;i++){const a=i*1.2566;g.moveTo(0,0);g.arc(sin(a)*15,-cos(a)*15,12,0,7)}}, drop(g){g.moveTo(0,-29);g.bezierCurveTo(6,-10,20,-2,20,10);g.arc(0,9,20,0,PI);g.bezierCurveTo(-20,-2,-6,-10,0,-29)},
  col(g){g.rect(-22,-28,44,8);g.rect(-22,20,44,8);for(const x of [-15,-4,7])g.rect(x,-18,8,36)}, laurel(g){for(let i=0;i<5;i++)for(const s of [-1,1]){const y=22-i*11;g.moveTo(0,y);g.quadraticCurveTo(s*20,y-2,s*20,y-17);g.quadraticCurveTo(s*4,y-14,0,y)}},
  hex(g){poly(g,6,28);const p=[...Array(6)].map((_,i)=>[sin(i*1.0472)*17,-cos(i*1.0472)*17]).reverse();p.forEach((q,i)=>g[i?'lineTo':'moveTo'](...q));g.closePath()},
  peak(g){g.moveTo(-30,24);g.lineTo(-8,-20);g.lineTo(2,-4);g.lineTo(10,-16);g.lineTo(30,24)},
  scale(g){g.rect(-3,-26,6,46);g.rect(-14,20,28,6);g.rect(-26,-22,52,5);for(const s of [-1,1]){g.moveTo(s*22-12,2);g.arc(s*22-0,2,11,PI,0,true);g.closePath();g.rect(s*22-1.5,-18,3,20)}},
  gavel(g){g.save();g.rotate(-.7);g.rect(-20,-24,40,22);g.rect(-24,-22,5,18);g.rect(19,-22,5,18);g.rect(-4,-2,8,32);g.restore()},
  // қошқар мүйіз
  horn(g){for(const s of [-1,1]){g.moveTo(0,28);g.bezierCurveTo(s*2,0,s*4,-26,s*18,-24);g.bezierCurveTo(s*32,-20,s*28,2,s*14,0);g.bezierCurveTo(s*8,-4,s*12,-12,s*18,-10);g.bezierCurveTo(s*22,-16,s*12,-18,s*10,-8);g.bezierCurveTo(s*8,6,s*7,16,s*6,28)}},
  tunduk(g){g.arc(0,0,28,0,7);g.arc(0,0,21,0,7,true);for(const a of [.78,2.36]){g.save();g.rotate(a);for(const x of [-7,2])g.rect(x,-22,5,44);g.restore()}}};
function poly(g,n,r,r2=0){const k=r2?n*2:n;for(let i=0;i<k;i++){const a=i/k*PI*2,q=r2&&i%2?r2:r;g[i?'lineTo':'moveTo'](sin(a)*q,-cos(a)*q)}g.closePath()}
let sheetOf='';
function glyphs(id,list){
  if(sheetOf===id)return;sheetOf=id;const g=sheet.getContext('2d');g.clearRect(0,0,512,512);g.textAlign='center';g.textBaseline='middle';
  for(let i=0;i<16;i++){const x=list[i%list.length];g.save();g.translate(i%4*128+64,(i>>2)*128+64);g.beginPath();g.rect(-63,-63,126,126);g.clip();g.scale(1.85,1.85);
    const f=g.createLinearGradient(0,-28,0,28);f.addColorStop(0,'#fff');f.addColorStop(.55,'#c4c4c4');f.addColorStop(1,'#8a8a8a');g.fillStyle=f;g.strokeStyle='#000';g.lineWidth=5;g.lineJoin='round';
    if(typeof x==='function'){g.beginPath();x(g);g.stroke();g.fill()}
    else{const n=[...x].length;g.font='900 '+(n>3?22:n>2?28:n>1?36:54)+'px Rubik,system-ui,sans-serif';g.strokeText(x,0,3);g.fillText(x,0,3)}
    g.restore()}
  atlas.needsUpdate=true;
}
// дененің бетінен n нүкте: орны мен түсі
function surface(root,n){
  const L=[];let sum=0;root.updateMatrixWorld(true);
  root.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||!o.visible)return;for(let p=o.parent;p&&p!==root;p=p.parent)if(!p.visible)return;const c=o.geometry.attributes.position?.count||0;if(c){L.push([o,sum+=c])}});
  const R=[];if(!sum)return R;
  for(let i=0;i<n;i++){const w=Math.random()*sum,[o]=L.find(e=>w<e[1])||L[0],g=o.geometry.attributes,k=Math.random()*g.position.count|0;
    if(o.getVertexPosition)o.getVertexPosition(k,V);else V.fromBufferAttribute(g.position,k);V.applyMatrix4(o.matrixWorld);if(!Number.isFinite(V.x+V.y+V.z))continue;
    const m=Array.isArray(o.material)?o.material[0]:o.material;if(g.color)K.fromBufferAttribute(g.color,k);else K.set(1,1,1);if(m?.color)K.multiply(m.color);R.push([V.x,V.y,V.z,K.r**.4545,K.g**.4545,K.b**.4545])}
  return R;
}
let ct=0,cl=0;
// fly(p,i) -> [vx,vy,vz,кідірісі]; mix — дененің өз түсі қаншалықты сақталады
function cloud(pts,{fly,size=.3,cols=[0xffffff],mix=.25,life=2.2,g=0,up=0,drag=2,swirl=0,x=0,z=0,spin=6,solid=.8,pick=null}){
  const n=Math.min(CN,pts.length),[P,W,C,S]=CA.map(a=>a.array),k=cols.map(rgb);
  for(let i=0;i<n;i++){const p=pts[i],v=fly(p,i),c=k[Math.random()*k.length|0],q=i*4;P.set([p[0],p[1],p[2],size*rnd(.6,1.35)],q);W.set(v,q);C.set([lerp(c[0],p[3],mix),lerp(c[1],p[4],mix),lerp(c[2],p[5],mix),pick?pick(i):Math.random()*16|0],q);S.set([rnd(-spin,spin),Math.random(),rnd(-.6,.6),solid],q)}
  for(const a of CA)a.needsUpdate=true;cg.instanceCount=n;cu.T.value=0;cu.life.value=life;cu.g.value=g;cu.up.value=up;cu.drag.value=drag;cu.sw.value.set(x,z,swirl);ct=0;cl=life;cloudM.visible=n>0;
}

/* ---------- жарық кесігі: экранға қараған жіңішке линза ---------- */
const quad=new THREE.PlaneGeometry(2,2);
const cuts=Array.from({length:14},()=>{const u={c:{value:new THREE.Vector3()},q:{value:new THREE.Vector4()},t:{value:0},c0:{value:vec(0xffffff)},c1:{value:vec(0xffffff)}};
  return {u,t:0,life:0,m:add(new THREE.Mesh(quad,new THREE.ShaderMaterial({...BLEND,depthTest:false,uniforms:u,
    vertexShader:'uniform vec3 c;uniform vec4 q;varying vec2 u;void main(){u=position.xy;vec4 v=viewMatrix*vec4(c,1.);vec2 o=u*q.yz;v.xy+=vec2(o.x*cos(q.x)-o.y*sin(q.x),o.x*sin(q.x)+o.y*cos(q.x));gl_Position=projectionMatrix*v;}',
    fragmentShader:`uniform float t;uniform vec4 q;uniform vec3 c0,c1;varying vec2 u;void main(){float x=u.x*q.w,h=smoothstep(0.,.16,t)*2.2-1.1,r=smoothstep(h+.02,h-.1,x),w=pow(max(0.,1.-x*x),1.6)*mix(1.,.0,smoothstep(.55,1.,t))+.0001,y=abs(u.y)/w;
      float a=r*(smoothstep(.16,.05,y)+pow(max(0.,1.-y),3.)*.75);gl_FragColor=vec4((mix(c1,vec3(1.),smoothstep(.3,.08,y))*a+c0*r*pow(max(0.,1.-y),6.)*.4)*(1.-smoothstep(.8,1.,t)),a*.25);}`})),15)}});
function cut(x,y,z,ang,len,w,c0=0xffffff,c1=0x60e0ff,life=.45){const o=cuts.find(q=>!q.life)||cuts.reduce((a,b)=>b.t/b.life>a.t/a.life?b:a);o.t=0;o.life=life;o.u.c.value.set(x,y,z);o.u.q.value.set(ang,len,w,Math.random()<.5?1:-1);o.u.t.value=0;o.u.c0.value.set(...rgb(c0));o.u.c1.value.set(...rgb(c1));o.m.visible=true;return o}

/* ---------- жарық бағанасы ---------- */
const tubeG=new THREE.CylinderGeometry(1,1,1,28,1,true).translate(0,.5,0);
const beams=Array.from({length:4},()=>{const u={t:{value:0},pw:{value:1},time,c0:{value:vec(0xffffff)},c1:{value:vec(0xffffff)}};
  return {u,t:0,life:0,m:add(new THREE.Mesh(tubeG,new THREE.ShaderMaterial({...BLEND,side:THREE.DoubleSide,uniforms:u,
    vertexShader:'varying vec2 u;varying float f;void main(){u=uv;vec4 v=modelViewMatrix*vec4(position,1.);f=abs(dot(normalize(normalMatrix*normal),normalize(-v.xyz)));gl_Position=projectionMatrix*v;}',
    fragmentShader:NOISE+'uniform float t,time,pw;uniform vec3 c0,c1;varying vec2 u;varying float f;void main(){float s=ns(vec2(u.x*34.,u.y*3.-time*7.))*.6+.55,e=smoothstep(0.,.08,t)*smoothstep(1.,.5,t),a=pow(f,1.6)*s*e*smoothstep(1.,.45,u.y);gl_FragColor=vec4(mix(c1,c0,f*f*s*pw)*a*pw,a*.3);}'})),11)}});
function beam(x,z,r,h,c0,c1,life=.9,pw=1){const o=beams.find(q=>!q.life)||beams[0];o.u.pw.value=pw;o.t=0;o.life=life;o.r=r;o.h=h;o.m.position.set(x,0,z);o.u.t.value=0;o.u.c0.value.set(...rgb(c0));o.u.c1.value.set(...rgb(c1));o.m.visible=true;o.m.scale.set(r*.2,h,r*.2);return o}

/* ---------- таспа: қисық бойымен өсетін жарық, сия не шырмауық. kind: 0 жарық, 1 сия, 2 шырмауық ---------- */
const ribs=Array.from({length:8},()=>{const u={a:{value:0},b:{value:0},r:{value:1},kind:{value:0},time,c0:{value:vec(0xffffff)},c1:{value:vec(0xffffff)}};
  return {u,on:false,m:add(new THREE.Mesh(new THREE.BufferGeometry(),new THREE.ShaderMaterial({...BLEND,uniforms:u,
    vertexShader:`uniform float a,b,r,kind;varying float s;varying vec3 n;varying vec3 e;void main(){s=uv.x;float w=smoothstep(b,b-.1,s)*smoothstep(a-.001,a+.05,s);if(kind>.5&&kind<1.5)w*=.55+.45*sin(s*23.);vec3 p=position-normal*r*(1.-w);
      vec4 v=modelViewMatrix*vec4(p,1.);n=normalMatrix*normal;e=-v.xyz;gl_Position=projectionMatrix*v;}`,
    fragmentShader:`uniform float a,b,kind,time;uniform vec3 c0,c1;varying float s;varying vec3 n;varying vec3 e;void main(){if(s>b||s<a)discard;float f=abs(dot(normalize(n),normalize(e)));
      if(kind<.5){vec3 N=normalize(n),E=normalize(e),x=cross(N,dFdx(N)+dFdy(N));x/=length(x)+1e-5;f/=max(.12,length(E-x*dot(E,x)));f=min(f,1.);float k=pow(f,1.4);gl_FragColor=vec4((mix(c1,vec3(1.),smoothstep(.55,.95,f)))*k,k*.35);}
      else if(kind<1.5){float w=smoothstep(b-.14,b,s);vec3 c=mix(c0,c1,pow(1.-f,2.)*1.2+w);gl_FragColor=vec4(c,1.);}
      else{float l=.45+.55*clamp(normalize(n).y*.6+.5,0.,1.),q=smoothstep(.35,.65,fract(s*26.));vec3 c=mix(c0,c1,q*.45+pow(1.-f,2.)*.5+smoothstep(b-.1,b,s)*.8);gl_FragColor=vec4(c*l,1.);}}`})),10)}});
function ribbon(pts,r,kind,c0,c1,{x=0,y=0,z=0,closed=false,tension=null,seg=90}={}){
  const o=ribs.find(q=>!q.on);if(!o)return null;const cv=new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p)),closed,tension===null?'centripetal':'catmullrom',tension??.5);
  o.on=true;o.t=0;o.life=0;o.m.geometry.dispose();o.m.geometry=new THREE.TubeGeometry(cv,seg,r,7,closed);o.m.position.set(x,y,z);o.m.rotation.set(0,0,0);o.m.scale.setScalar(1);o.m.visible=true;o.m.material.depthWrite=kind>0;
  o.u.a.value=0;o.u.b.value=0;o.u.r.value=r;o.u.kind.value=kind;o.u.c0.value.set(...rgb(c0));o.u.c1.value.set(...rgb(c1));return o}
const unrib=o=>{if(o){o.on=false;o.m.visible=false}};

/* ---------- көпіршік пен гүл ---------- */
const BN=46,bub=add(new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,3),new THREE.ShaderMaterial({...BLEND,uniforms:{c0:{value:vec(0xd8ffd0)},c1:{value:vec(0x50e030)}},
  vertexShader:'varying float f;varying vec3 n;void main(){vec4 v=modelViewMatrix*instanceMatrix*vec4(position,1.);n=normalize(normalMatrix*mat3(instanceMatrix)*normal);f=abs(dot(n,normalize(-v.xyz)));gl_Position=projectionMatrix*v;}',
  fragmentShader:'uniform vec3 c0,c1;varying float f;varying vec3 n;void main(){float r=pow(1.-f,2.2),h=smoothstep(.9,.97,dot(n,normalize(vec3(-.45,.6,.65))));vec3 c=c1*(r*1.25+.1)+c0*pow(1.-f,5.)+vec3(1.)*h*.9;float a=r*.55+.12+h;gl_FragColor=vec4(c,a*.6);}'}),BN),12);bub.count=0;
const FN=54,flo=add(new THREE.InstancedMesh((()=>{const P=[],C=[],c=(...a)=>C.push(...a);
  for(let i=0;i<6;i++){const a=i*1.0472,b=(k,r,y)=>[sin(a+k)*r,y,cos(a+k)*r],q=[b(0,.12,.02),b(-.42,.62,.2),b(0,1,.12),b(.42,.62,.2)];for(const [x,y,z] of [[0,1,2],[0,2,3]])for(const j of [x,y,z]){P.push(...q[j]);j===0?c(1,.75,.3):j===2?c(1,1,1):c(.92,.86,.9)}
    const m=[[0,.3,0],b(-.52,.2,.12),b(.52,.2,.12)];for(const v of m){P.push(...v);c(1,.72,.1)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.computeVertexNormals();return g})(),new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}),FN),3);flo.count=0;for(let i=0;i<FN;i++)flo.setColorAt(i,K.set([0xff7ab8,0xffd0e8,0xffe27a,0xff5a8a][i%4]));
const place=(m,x,y,z,s,rx=0,ry=0,rz=0,sy=s)=>{if(m.count>=m.instanceMatrix.count||s<=.001)return;m.setMatrixAt(m.count++,M4.compose(V.set(x,y,z),Q.setFromEuler(EU.set(rx,ry,rz)),S3.set(s,sy,s)))};

/* ---------- алып елес қару мен ұшатын сөз ---------- */
const ghostU={c0:{value:vec(0xffffff)},c1:{value:vec(0xffc040)},k:{value:1},time}, ghostM=new THREE.ShaderMaterial({...BLEND,depthWrite:true,uniforms:ghostU,
  vertexShader:'varying vec3 n,e;varying float y;void main(){vec4 v=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-v.xyz;y=position.z;gl_Position=projectionMatrix*v;}',
  fragmentShader:'uniform vec3 c0,c1;uniform float k,time;varying vec3 n,e;varying float y;void main(){vec3 N=normalize(n);float f=abs(dot(N,normalize(e))),r=pow(1.-f,1.8),l=.35+.65*clamp(N.y*.5+N.x*.25+.55,0.,1.);vec3 c=mix(c1*l*1.15,c0,r*.85+smoothstep(.9,1.,sin(y*9.-time*9.))*.35);gl_FragColor=vec4(c*k,k*.92);}'});
add(new THREE.Mesh(new THREE.BoxGeometry(.01,.01,.01),ghostM),9);   // шейдері алдын ала дайындалсын
const ghosts=[];
function ghost(id,s,c0,c1){const g=new THREE.Group(),n=LIB.arms.scene.getObjectByName('arm_'+id).clone();n.position.set(0,0,0);n.traverse(o=>{if(o.isMesh){o.material=ghostM;o.castShadow=false;o.frustumCulled=false;o.renderOrder=9}});g.add(n);g.scale.setScalar(s);g.rotation.order='YXZ';scene.add(g);ghostU.c0.value.set(...rgb(c0));ghostU.c1.value.set(...rgb(c1));ghostU.k.value=1;ghosts.push(g);return g}
const wordC=document.createElement('canvas');wordC.width=512;wordC.height=160;const wordT=new THREE.CanvasTexture(wordC);wordT.colorSpace=THREE.SRGBColorSpace;
const wordM=add(new THREE.Mesh(new THREE.PlaneGeometry(3.2,1),new THREE.MeshBasicMaterial({map:wordT,transparent:true,depthWrite:false,side:THREE.DoubleSide,depthTest:false,fog:false,toneMapped:false})),14);
function word(s,c){const g=wordC.getContext('2d');g.clearRect(0,0,512,160);g.font='900 118px Rubik,system-ui,sans-serif';const w=g.measureText(s).width;g.save();g.translate(256,84);g.scale(Math.min(1,480/w),1);g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.strokeStyle=c;g.lineWidth=20;g.strokeText(s,0,0);g.fillStyle='#fff';g.fillText(s,0,0);g.restore();wordT.needsUpdate=true;wordM.visible=true;return wordM}

function pools(dt){
  time.value+=dt;
  if(cl){ct+=dt;cu.T.value=ct;if(ct>=cl){cl=0;cloudM.visible=false;cg.instanceCount=0}}
  for(const o of cuts)if(o.life){o.t+=dt;if(o.t>=o.life){o.life=0;o.m.visible=false}else o.u.t.value=o.t/o.life}
  for(const o of beams)if(o.life){o.t+=dt;const k=o.t/o.life;if(k>=1){o.life=0;o.m.visible=false}else{o.u.t.value=k;const r=o.r*(.35+.65*out(Math.min(1,k*3)))*(1-k*k*.7);o.m.scale.set(r,o.h,r)}}
  for(const o of ribs)if(o.on&&o.life){o.t+=dt;const k=o.t/o.life;if(k>=1)unrib(o);else{o.u.b.value=o.b1??1;o.u.a.value=k}}
}
function clearPools(){cl=0;cloudM.visible=false;cg.instanceCount=0;for(const l of [cuts,beams])for(const o of l){o.life=0;o.m.visible=false}for(const o of ribs)unrib(o);for(const m of [bub,flo]){m.count=0;m.visible=false}wordM.visible=false;for(const g of ghosts)scene.remove(g);ghosts.length=0}
// таспаны a жағынан өшіріп шығару
const fadeRib=(o,T=.4)=>{if(o){o.t=0;o.life=T;o.b1=o.u.b.value}};

/* ==================== экран қабаты: қара жолақ, жазу, жарқ ету ==================== */
const css=document.createElement('style');css.textContent=`
.fat{position:absolute;inset:0;overflow:hidden;visibility:hidden}.fat.fon{visibility:visible}
.fat i{position:absolute;left:0;right:0;height:9vh;background:#05070c;transition:translate .35s cubic-bezier(.2,.8,.3,1)}
.fat .f-t{top:0;translate:0 -101%}.fat .f-b{bottom:0;translate:0 101%}.fat.fask .f-t,.fat.fask .f-b,.fat.fcut .f-t,.fat.fcut .f-b{translate:0 0}.fat.fask i{height:5vh}
.fat .f-fl{position:absolute;inset:0;background:#fff;opacity:0}
.fat .f-ti{position:absolute;left:0;right:0;top:7vh;text-align:center;font:900 clamp(40px,10.5vmin,104px)/1 var(--font);letter-spacing:.05em;color:#fff3c4;-webkit-text-stroke:.03em #a01818;paint-order:stroke fill;text-shadow:0 0 .1em #ff5a20,0 0 .45em #ff3a10,0 .05em 0 #7a0f0f;opacity:0}
.fat.fask .f-ti{opacity:1;animation:fatin .5s cubic-bezier(.15,1.5,.4,1)}
@keyframes fatin{0%{opacity:0;scale:2.6;letter-spacing:.6em}60%{opacity:1}100%{scale:1}}
.fat .f-go{position:absolute;left:50%;bottom:8vh;translate:-50% 0;display:flex;gap:12px;align-items:center;padding:10px 24px 10px 16px;border-radius:99px;background:#fff;color:#7a1010;font:800 clamp(20px,4.4vmin,34px)/1.1 var(--font);opacity:0;box-shadow:0 0 0 0 #ffc21a}
.fat.fask.frdy .f-go{opacity:1;animation:fatgo .55s ease-in-out infinite alternate}
@keyframes fatgo{to{scale:1.09;box-shadow:0 0 0 9px #ffc21a66}}
.fat .f-go svg{width:1.25em;height:1.6em}.fat .f-go em{position:absolute;left:22px;right:22px;bottom:4px;height:3px;border-radius:3px;background:#e0322a;transform-origin:0 50%}
.fat .f-nm{position:absolute;left:0;right:0;bottom:11vh;text-align:center;font:800 clamp(20px,5vmin,44px)/1.1 var(--font);color:#fff;text-shadow:0 2px 0 #0009,0 0 18px #000;opacity:0;translate:0 16px;transition:opacity .25s,translate .25s}.fat.fcut.fend .f-nm{opacity:1;translate:0 0}
.fat .f-sk{position:absolute;right:calc(18px + env(safe-area-inset-right,0px));top:2.6vh;font:700 clamp(12px,2.4vmin,15px)/1 var(--font);color:#c8d2e4;opacity:0;transition:opacity .3s}.fat.fcut.fskp .f-sk{opacity:.85}
#ui>.hud,#ui>.touch,#ui>.spells,#ui>.questline,#ui>.gear,#ui>.coop-team{transition:opacity .2s}
.fatcut #ui>.hud,.fatcut #ui>.touch,.fatcut #ui>.spells,.fatcut #ui>.questline,.fatcut #ui>.gear,.fatask #ui>.spells,.fatask #ui>.questline,.fatask #ui>.hud,.fatask #ui>.touch>:not(.pad-attack){opacity:0!important;pointer-events:none!important}
.fatcut #ui>.touch *,.fatcut #ui>.spells *,.fatcut #ui>.hud *,.fatask #ui>.spells *,.fatask #ui>.hud *,.fatask #ui>.touch>:not(.pad-attack) *{pointer-events:none!important}
.fatask #ui>.touch>.pad-attack{animation:fatgo .4s ease-in-out infinite alternate}.fatcut #fx .dmg,.fatcut #fx .gatehint,.fatask #fx .gatehint{display:none}
.fat.ftch .f-go{padding-left:24px}
@media(prefers-reduced-motion:reduce){.fat *,.fatask .pad-attack{animation:none!important}}`;document.head.appendChild(css);
const box=document.createElement('div');box.className='fat';box.innerHTML='<i class="f-t"></i><i class="f-b"></i><div class="f-fl"></div><div class="f-ti"></div><div class="f-go"><svg viewBox="0 0 24 32" fill="none" stroke="currentColor" stroke-width="2.4"><rect x="3" y="2" width="18" height="28" rx="9"/><path d="M12 2v11M3 13h18"/><path d="M3.500 12V11A8.500 8.500 0 0 1 12 2.500V12Z" fill="#e0322a" stroke="none"/></svg><span></span><em></em></div><div class="f-nm"></div><div class="f-sk"></div>';
document.getElementById('fx').appendChild(box);
const el=q=>box.querySelector(q),flE=el('.f-fl'),nmE=el('.f-nm'),barE=el('.f-go em'),svgE=el('.f-go svg');let fl=0,shown='';
const white=(a=.6)=>{fl=Math.max(fl,soft?a*.25:a)};
let G=null,press=false;
// көрініс кезінде экранның кез келген жерін басу да «соқ» деген сөз (HUD жасырулы)
addEventListener('pointerdown',e=>{if(G?.fat&&G.mode==='run'&&e.target.id==='cv')press=true},true);
addEventListener('keydown',e=>{if(G?.fat&&G.mode==='run'&&!e.repeat&&(e.code==='Space'||e.code==='Enter'))press=true});
function screen(dt){
  const F=G?.fat,on=!!F&&G.mode==='run',c=on?'fat fon '+(F.cut?'fcut'+(F.t>F.E.boom?' fend':'')+(F.real>1&&F.t<F.E.boom?' fskp':''):'fask'+(F.real>.45?' frdy':''))+(TOUCH?' ftch':''):'fat';
  if(c!==shown){shown=c;box.className=c;document.body.classList.toggle('fatask',on&&!F.cut);document.body.classList.toggle('fatcut',on&&F.cut);svgE.style.display=TOUCH?'none':'';if(F?.cut){nmE.textContent=T(F.E.nm)}if(on){el('.f-ti').textContent=T('ФАТАЛИТИ!');el('.f-go span').textContent=T('Соқ!');el('.f-sk').textContent=T('Өткізу: тағы соқ')}}
  if(on&&!F.cut)barE.style.transform='scaleX('+clamp(1-F.real/ASK,0,1)+')';
  if(fl>0||flE._o){fl=Math.max(0,fl-dt*2.6);flE._o=fl;flE.style.opacity=on||G?.coop?Math.min(.75,fl):0}
}

/* ==================== әлем реңі: көрініс кезінде дала қараяды ==================== */
let dim=0,sky=null;const tint=new THREE.Color(0x0a1424),TT=new THREE.Color();
export function mood(dt){ // main.js: atmosphere() түстерді қалпына келтірген соң шақырылады
  const F=G?.fat,to=F?(F.cut?F.t>F.E.boom+.45?.5:.82:.5):0;dim+=(to-dim)*(1-Math.exp(-dt*(F?6:4)));if(!F&&dim<.004){if(dim){dim=0;hemi.intensity=1.5}screen(dt);return}
  if(F)tint.lerp(TT.set(F.cut?F.E.tint:0x101a30),1-Math.exp(-dt*8));
  const q=1-(1-dim)**2.2;hemi.intensity=1.5*(1-q*.66);sun.color.multiplyScalar(1-q*.6);scene.fog.color.lerp(tint,q*.96);
  sky=sky||scene.children.find(o=>o.material?.uniforms?.haze);if(sky){const u=sky.material.uniforms;for(const k of ['top','low','haze'])u[k].value.lerp(tint,q*.97);u.warm.value.multiplyScalar(1-q*.92);u.night.value=Math.max(u.night.value,q)}
  screen(dt);
}

/* ==================== кинокамера ==================== */
const cp=new THREE.Vector3(),cq=new THREE.Quaternion(),fw=new THREE.Vector3(),rt=new THREE.Vector3(),upv=new THREE.Vector3(),lk=new THREE.Vector3(),pts=Array.from({length:16},()=>new THREE.Vector3());let cw=0,cfov=52,shk=0,pn=0;
function frameUp(F,S,yaw,el,W,H,fov){ // S.k: both — екеуі, hero — батыр, boss — жалмауыз кадрға толық сыятын қашықтық
  const h=G.hero,b=F.b,tv=Math.tan(fov*PI/360),th=tv*W/H;let n=0;const put=(x,y,z)=>pts[n++].set(x,y,z);
  fw.set(sin(yaw)*cos(el),-sin(el),cos(yaw)*cos(el));rt.set(-cos(yaw),0,sin(yaw));upv.crossVectors(rt,fw);
  if(S.k!=='boss'){const p=S.k==='hero'?.5:.75;put(h.x,h.y-.1,h.z);put(h.x,h.y+(S.k==='hero'?2.25:2.2),h.z);put(h.x+rt.x*p,h.y+1,h.z+rt.z*p);put(h.x-rt.x*p,h.y+1,h.z-rt.z*p)}
  if(S.k!=='hero'){const w=F.w*(S.wide||1),y1=b.y+F.h*(S.top||1);for(const s of [-1,1]){put(b.x+rt.x*w*s,b.y,b.z+rt.z*w*s);put(b.x+rt.x*w*.8*s,y1,b.z+rt.z*w*.8*s)}}
  pn=n;const o=pts[0];let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(let i=0;i<n;i++){V.copy(pts[i]).sub(o);const x=V.dot(rt),y=V.dot(upv);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
  let cx=(x0+x1)/2,cy=(y0+y1)/2,d=0;const sx=th*.86,sy=tv*(F.cut?.68:.72);
  for(let it=0;it<3;it++){let l=0,r=0,a=0,c=0;d=2.2;const m=(x,z,s)=>Math.abs(x)/s-z;
    for(let i=0;i<n;i++){V.copy(pts[i]).sub(o);const x=V.dot(rt)-cx,y=V.dot(upv)-cy,z=V.dot(fw);d=Math.max(d,m(x,z,sx),m(y,z,sy))}
    for(let i=0;i<n;i++){V.copy(pts[i]).sub(o);const x=V.dot(rt)-cx,y=V.dot(upv)-cy,z=V.dot(fw)+d;l=Math.min(l,x/z);r=Math.max(r,x/z);a=Math.min(a,y/z);c=Math.max(c,y/z)}cx+=(l+r)*.4*d;cy+=(a+c)*.4*d}
  lk.copy(o).addScaledVector(rt,cx).addScaledVector(upv,cy);return d;
}
// камера алаңнан шықпайды: сыртта ағаш пен қақпа кадрды жабады. 0..1 — қажет қашықтықтың қанша бөлігі бос
function reach(F,a,b,d){
  let q=clearLength(a,b)/d;const A=F.b.arena,R=A.r+1.5,dx=b.x-a.x,dz=b.z-a.z,ox=a.x-A.x,oz=a.z-A.z,k=dx*dx+dz*dz,h=ox*dx+oz*dz,c=ox*ox+oz*oz-R*R,D=h*h-k*c;
  if(k>.01&&c<0&&D>0)q=Math.min(q,(-h+Math.sqrt(D))/k);return Math.min(1,q)}
// алаң шетінде: камера ортаға қарай шығатын тура бұрыштар (e<0 — белгі)
const EDGE=[[1.57,-.05],[-1.57,-.05],[2.05,-.08],[-2.05,-.08],[2.5,-.14],[-2.5,-.14]];
// бос жақты таңдау: үй, ағаш не төбе кадрды жаппасын
function aimShot(F,S,W,H,fov){
  const h=G.hero,b=F.b,ax=hyp(b.x-h.x,b.z-h.z)>.5?face(h,b):F.ax+PI,z=H>W&&S.k==='both'?.5:1;let best=-1;
  for(const [a,e] of [[1,0],[-1,0],[.6,.1],[-.6,.1],[1.35,.1],[-1.35,.1],[.25,.15],[-.25,.15],[1,.45],[-1,.45],[.3,.7],...EDGE]){const yaw=ax+(e<0?a:S.az*a*z),el=(S.el??.1)+Math.abs(e),d=frameUp(F,S,yaw,el,W,H,fov)*(S.d?.[0]||1);
    V2.copy(lk);V2.y=Math.max(V2.y,1.4);V3.copy(lk).addScaledVector(fw,-d);const q=Math.min(1,reach(F,V2,V3,d)/.6)-Math.abs(e)*.45;if(q>best+.04){best=q;S.yaw=yaw;S.e=el;S.sg=a<0?-1:1}if(q>.96)break}
}
// камера тарылып қалса (S.free<1), жақын тұрған батыр кадрдан шығып кетеді: нысананы қайта ортаға алып, қажет бұрышты есептейді
const aim=new THREE.Vector3(),fx=new THREE.Vector3(),fy=new THREE.Vector3(),fz=new THREE.Vector3();
function refit(look,W,H,free,sy){
  aim.copy(look);const w=clamp((1-free)*5,0,1);if(w<=0)return 0;let need=0;
  for(let it=0;it<3;it++){
    fz.copy(aim).sub(cp);const D=fz.length()||1;fz.divideScalar(D);fx.set(-fz.z,0,fz.x).normalize();fy.crossVectors(fx,fz);
    let l=9,r=-9,a=9,c=-9;for(let i=0;i<pn;i++){V.copy(pts[i]).sub(cp);const z=Math.max(V.dot(fz),.8),x=clamp(V.dot(fx)/z,-3,3),y=clamp(V.dot(fy)/z,-3,3);l=Math.min(l,x);r=Math.max(r,x);a=Math.min(a,y);c=Math.max(c,y)}
    need=Math.max(Math.max(Math.abs(l),Math.abs(r))*H/W/.88,Math.max(Math.abs(a),Math.abs(c))/sy);
    if(it<2)aim.addScaledVector(fx,(l+r)/2*D*w).addScaledVector(fy,(a+c)/2*D*w)}
  return need*w}
export function view(dt,W,H,base){ // camera.js әр кадрдың соңында шақырады
  const F=G?.fat,S=F&&F.shot;cw=clamp(cw+(F&&S?dt/.4:-dt/.6),0,1);if(cw<=0)return;
  if(F&&S){
    const fov=(S.fov||(H>W?56:46)),k=S.on?1-Math.exp(-(S.k==='hero'?40:12)*dt):1,p=clamp((F.cut?F.t-S.t:F.real)/(S.len||1),0,1);
    if(!S.on)aimShot(F,S,W,H,fov);
    const yaw=S.yaw+(S.orb||0)*(p-.5)*(S.sg||1)*(soft?.4:1);let d=frameUp(F,S,yaw,S.e,W,H,fov)*lerp(S.d?.[0]||1,S.d?.[1]||S.d?.[0]||1,ease(p));
    if(!S.on){S.lk=lk.clone();S.dd=d;S.free=1}S.lk.lerp(lk,k);S.dd+=(d-S.dd)*k;d=S.dd;
    V2.copy(S.lk);V2.y=Math.max(V2.y,1.4);cp.copy(S.lk).addScaledVector(fw,-d);const q=Math.max(.25,reach(F,V2,cp,d));S.free=S.on?Math.min(1,S.free+(q-S.free)*(q<S.free?.5:.1)):q;cp.copy(S.lk).addScaledVector(fw,-d*S.free);
    // жалмауыздың ішіне кірмейді
    const b=F.b,r=F.w+.9;if(!b.gone&&cp.y<b.y+F.h+.6){const x=cp.x-b.x,z=cp.z-b.z,l=hyp(x,z)||.01;if(l<r){cp.x=b.x+x/l*r;cp.z=b.z+z/l*r}}
    cp.y=Math.max(cp.y,heightAt(cp.x,cp.z)+.4);S.on=true;
    const need=refit(S.lk,W,H,S.free,F.cut?.7:.74);
    M4.lookAt(cp,V3.copy(aim),upv.set(0,1,0));cq.setFromRotationMatrix(M4);if(S.roll)cq.multiply(Q.setFromAxisAngle(V.set(0,0,1),S.roll*(soft?0:1)));cfov=Math.min(H>W?88:82,2*Math.atan(Math.max(Math.tan(fov*PI/360)/S.free,need))*180/PI);F.yaw=yaw;shk=F.shk||0;
    if(F.cut)cw=1;
  }else shk=0;
  const w=ease(cw);camera.position.lerp(cp,w);camera.quaternion.slerp(cq,w);camera.fov=lerp(camera.fov,cfov,w);
  if(cam.off>1)camera.setViewOffset(W,H,0,cam.off*(1-w),W,H);
  if(FX.shake>.01&&w>.3){const a=FX.shake*(soft?.25:1),t=G.t;camera.translateX(sin(t*61)*a*.14);camera.translateY(sin(t*53+2)*a*.16);camera.rotateZ(sin(t*43)*a*.012)}
  camera.position.y=Math.max(camera.position.y,heightAt(camera.position.x,camera.position.z)+.3);
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
}

/* ==================== көріністің жүрісі ==================== */
const GAIT={i:'guard',f:['jog','run'],b:'pB',l:'pL',r:'pR'};   // жалмауыздан көз алмай қырынан жүру
const ASK=3;   // осынша секунд баспаса, көрініс өзі басталады
export function begin(game,b){ // bosses.js die(): true — аяқтауды осы файл жүргізеді
  G=game;const h=G.hero;if(window.EDU||G.coop||!h||h.dead||G.mode!=='run')return false;
  const f=b.index===4;endMob();press=false;
  G.fat={b,real:0,t:0,cut:false,ax:face(b,h),rate:.3,down:0,h:b.height*(f?.98:.96),w:f?4.6:b.radius*1.45,lastP:-9,ok:false,
    shot:{k:'both',az:clamp(Math.atan2(sin(cam.yaw-face(h,b)),cos(cam.yaw-face(h,b))),-.6,.6)||.35,el:.1,d:[1.06,.9],len:3,orb:.2}};
  h.act='';h.layW=0;h.inv=9;h.hp=Math.max(1,h.hp);cam.lock=null;b.y=Math.max(0,b.y);
  if(f){const w=b.actor.want;for(const k in w)w[k]=0;w.stun=1}else b.actor.play('kneel',{once:true,restart:true,speed:1.15,fade:.12});
  FX.hitstop=.16;shake(.8);white(.35);sfx('boss');sfx('bossfall',{x:b.x,z:b.z,vol:.6});sfx('b'+b.index+'hurt',{x:b.x,z:b.z});
  VX.shock(b.x,b.z,b.radius+6,0xffffff,0xff5a20,.7);VX.flash(b.x,b.height*.5,b.z,0xff8a40,160,.6);VX.dust(b.x,b.z,12,6);
  return true;
}
export function stop(){ // меню, қайта бастау, соңы: бәрі өз қалпына келеді
  const F=G?.fat;if(F){G.fat=null;G.hero&&(G.hero.actor.root.visible=true,G.hero.y=0,G.hero.vy=0,G.hero.act='',G.hero.inv=Math.max(0,Math.min(2,G.hero.inv)));if(F.yaw!==undefined)cam.yaw=F.yaw;cw=0;cam.snap=true}
  endMob();clearPools();press=false;
}
export const on=()=>!!G?.fat;
// main.js: осы қадамның баяулатылған уақыты
export function slow(game,dt){
  G=game;if(G.coop)return dt;const F=G.fat;
  if(F){let r=F.cut?1:F.real<.7?.3:.55;if(F.cut)for(const [a,b,k] of F.E.slow)if(F.t>=a&&F.t<b)r=Math.min(r,k);F.rate+=(r-F.rate)*(1-Math.exp(-dt*(r<F.rate?30:14)));return dt*F.rate}
  if(MB){const k=MB.real/MB.D;return dt*(k<.12?.3:k<.5?.55:lerp(.55,1,ease((k-.5)/.5)))}
  return dt;
}
function startCut(F){
  const h=G.hero,b=F.b,id=WEAPONS[G.arm]?G.arm:'sabre',f=b.index===4,rn=b.radius+(f?2.7:1.6),A=b.arena;
  // батыр жүгіріп келетін бос жақ
  let ax=face(b,h);const far=rn+4.4;for(const d of [0,.35,-.35,.7,-.7,1.1,-1.1,1.6,-1.6,2.2,-2.2,PI]){const a=face(b,h)+d;let ok=true;for(let r=rn;r<=far+.1;r+=1.1){const x=b.x+sin(a)*r,z=b.z+cos(a)*r;if(hyp(x-A.x,z-A.z)>A.r+1||PH.insideSolid(x,.8,z)){ok=false;break}}if(ok){ax=a;break}}
  F.ax=ax;b.dir=ax;F.cut=true;F.real=0;F.t=0;F.rate=1;F.i=0;F.mv=null;F.bm=null;F.face='boss';h.y=0;h.vy=0;G.level.arms=[];VX.clearVFX();clearPools();
  const c=F.c=ctx(F,id,rn,far);F.E=ENDS[id](c);glyphs(id,GLYPH[id]);F.E.ev=F.E.ev.sort((p,q)=>p[0]-q[0]);F.E.shots.forEach((s,i,l)=>s.len=(l[i+1]?.t??F.E.T)-s.t);F.shot=F.E.shots[0];
  c.go(0,far);b.actor.kick&&(b.actor.limp=false);if(f)b.actor.want.stun=.55;else b.actor.play('ftired',{speed:1.3,fade:.25});
  tint.set(F.E.tint);h.actor.root.visible=true;h.actor.eye=null;
}
// батырдың орнына: жүрісін көрініс кестесі басқарады
export function heroStep(game,dt){
  G=game;const F=G.fat,h=G.hero,real=dt/Math.max(.05,F.rate),hit=press||G.input.pressed.attack;press=false;F.real+=real;h.inv=9;h.hp=Math.max(1,h.hp);
  if(!F.cut){
    if(h.y>0){h.vy-=24*dt;h.y=Math.max(0,h.y+h.vy*dt)}else h.vy=0;
    h.actor.play('Idle_Combat',{fade:.25});h.dir+=Math.atan2(sin(face(h,F.b)-h.dir),cos(face(h,F.b)-h.dir))*Math.min(1,real*8);
    if((hit&&F.real>.45)||F.real>=ASK)startCut(F);
  }else{
    if(hit){if(F.real>1&&F.real-F.lastP>.4&&F.t<F.E.boom)skip(F);F.lastP=F.real}   // жай жиілете басу өткізбейді
    F.t+=dt;const E=F.E;while(F.i<E.ev.length&&E.ev[F.i][0]<=F.t)E.ev[F.i++][1]();
    let s=E.shots[0];for(const q of E.shots)if(q.t<=F.t)s=q;F.shot=s;
    const m=F.mv;if(m){m.t+=dt;const k=clamp(m.t/m.T,0,1),e=m.e(k),x0=h.x,z0=h.z;h.x=lerp(m.x0,m.x,e);h.z=lerp(m.z0,m.z,e);if(m.side){const x=(h.x-x0)/dt,z=(h.z-z0)/dt,a=sin(h.dir),c=cos(h.dir);h.actor.move(GAIT,x*a+z*c,x*c-z*a,.12)}h.y=lerp(m.y0,m.y,k)+4*m.hop*k*(1-k);if(m.run&&Math.random()<.4)VX.dust(h.x,h.z,1,2);if(k>=1){F.mv=null;if(m.hop){sfx('land');VX.dust(h.x,h.z,7,3)}}}
    if(F.face!==null){const q=F.face==='boss'?face(h,F.b):F.face==='away'?face(F.b,h):F.face;h.dir+=Math.atan2(sin(q-h.dir),cos(q-h.dir))*Math.min(1,dt*16)}
    if(F.t>=E.T)finish(F);
  }
  h.actor.root.position.set(h.x,h.y,h.z);h.actor.root.rotation.y=h.dir;h.actor.root.visible=!G.fat||F.shot.k!=='boss';   // жақын түсірілімде батыр кадрға кіріп кетпейді
}
function skip(F){const E=F.E,b=F.b,h=G.hero;VX.clearVFX();clearPools();while(F.i<E.ev.length&&E.ev[F.i][0]<E.boom)F.i++;F.t=E.boom;F.mv=null;h.y=0;const d=hyp(h.x-b.x,h.z-b.z);if(d<F.c.rn)F.c.go(0,F.c.rn+1);F.bm=null;b.y=0;b.actor.root.scale.setScalar(F.s0||b.actor.root.scale.x);F.skipped=true}
function finish(F){const b=F.b;b.deadT=3;b.gone=true;b.actor.root.visible=false;stop();if(!b.sent){b.sent=true;G.events.push({type:'bossDead'})}}
// жалмауыз: bosses.js updateBoss оның орнын тамырына жазады
export function bossStep(game,dt){
  const F=G.fat,b=F.b,a=b.actor;b.kx=b.kz=b.vf=b.vs=0;b.shock=b.spin=0;
  if(!F.cut){b.y=Math.max(0,b.y-dt*14);if(b.index<4&&a.cur&&a.name==='kneel'&&a.cur.time>1.15)a.play('bow',{fade:.3});const c=0xffb070;if(a.u)a.u.uGlow.value=.35+.3*sin(F.real*9);
    if(Math.random()<.35)VX.sparks(b.x+rnd(-1,1)*b.radius,rnd(.5,b.height*.5),b.z+rnd(-1,1)*b.radius,2,0xffffff,c,0,.6,0,1,4);if(F.real%.9<dt*2)shake(.12);return}
  const m=F.bm;if(m){m.t+=dt;const k=ease(clamp(m.t/m.T,0,1));b.y=lerp(m.y0,m.y,k);b.x=lerp(m.x0,m.x,k);b.z=lerp(m.z0,m.z,k);if(m.t>=m.T)F.bm=null}
}
// updateBoss-тан кейін: әр көріністің өз эффектісі
export function tick(game,dt,time){
  G=game;const F=G.fat;for(const m of [bub,flo])m.count=0;
  if(F?.cut&&F.E.each)F.E.each(F.t,dt);
  if(MB)mobFx(dt);
  for(const m of [bub,flo])if(m.visible=m.count>0)m.instanceMatrix.needsUpdate=true;
  pools(dt);
}
export {pools};

/* ---------- көрініс құралдары ---------- */
function ctx(F,id,rn,far){
  const b=F.b,h=G.hero,a=b.actor,f=b.index===4,H=b.height,R=b.radius;F.s0=a.root.scale.x;
  const P=(r,q,y=0)=>new THREE.Vector3(b.x+sin(F.ax+q)*r,y,b.z+cos(F.ax+q)*r);
  const C={get x(){return b.x},get z(){return b.z},get y(){return b.y+H*(f?.4:.46)}};
  const c={b,h,F,f,H,R,rn,far,P,C,
    run:(T,r,q=0,o={})=>{const p=P(r,q);F.mv={x0:h.x,z0:h.z,y0:h.y,x:p.x,z:p.z,y:o.y||0,hop:o.hop||0,t:0,T,e:o.e||(k=>k),run:!o.hop,side:o.side};if(o.pose!==0)c.pose(o.pose||'run',0,{loop:1,speed:1.35})},
    go:(q,r)=>{const p=P(r,q);h.x=p.x;h.z=p.z;h.y=0;h.dir=face(h,b);F.mv=null},
    face:x=>{F.face=x},
    pose(n,T,{from=0,to,fade=.09,loop=0,speed=1}={}){const A=h.actor;if(loop){A.play(n,{fade,speed});return}const D=A.dur(n);to=Math.min(D,to??D);A.play(n,{once:true,restart:true,fade,speed:(to-from)/T});A.cur.time=from},
    // жалмауыздың селт етуі
    hit(k=1,n){const q=face(h,b);a.jolt(sin(q),cos(q),k*1.3);a.flash=.025;if(!f&&n!==0)a.play(n||['hitA','hitL','hitR','hitC'][Math.random()*4|0],{once:true,restart:true,fade:.04,speed:1.1});sfx(b.index===2?'hitmetal':'hitflesh',{x:b.x,z:b.z});if(k>=1)shake(.3*k)},
    anim(n,o={}){if(!f)a.play(n,{once:!o.loop,restart:true,fade:o.fade??.12,speed:o.speed||1})},
    want(o){if(f)Object.assign(a.want,o)},
    move:(T,y,r=0,q=0)=>{F.bm={t:0,T,y0:b.y,y,x0:b.x,z0:b.z,x:b.x+sin(F.ax+q)*r,z:b.z+cos(F.ax+q)*r}},
    glow(k,col){if(!a.u)return;a.u.uGlow.value=k;if(col!==undefined)a.u.uAura.value.set(col)},
    scale(x,y=x){a.root.scale.set(F.s0*x,F.s0*y,F.s0*x)},
    tip(){muzzle(h.actor,V);return hyp(V.x-h.x,V.z-h.z)<4?V.clone():new THREE.Vector3(h.x,h.y+1.4,h.z)},
    on:y=>new THREE.Vector3(b.x+rnd(-.7,.7)*R,b.y+(y??rnd(.15,.75)*H),b.z+rnd(-.7,.7)*R),
    // соңғы жарылыс: денесі таңбаға айналады
    boom(o={}){const E=F.E,y=C.y,p=surface(a.root,o.n||CN);b.gone=true;a.root.visible=false;
      const force=(o.force||1)*(f?1.5:1);
      cloud(p,{cols:[E.c0,E.c1,E.c1],size:(f?.42:.3)*(H>8&&!f?1.2:1)*(o.size||1),x:b.x,z:b.z,life:o.life||2.1,fly:o.fly||(q=>{const x=q[0]-b.x,Y=q[1]-y*.8,z=q[2]-b.z,l=hyp(x,Y,z)||1,v=rnd(5,15)*force;return [x/l*v+rnd(-2,2),Y/l*v+rnd(1,6),z/l*v+rnd(-2,2),rnd(0,o.lag||.04)]}),...o.cloud});
      if(o.quiet)return;
      VX.boom(b.x,y,b.z,H*(o.r||.62),E.c0,E.c1,.6);VX.shock(b.x,b.z,H*1.5,0xffffff,E.c1,.7);VX.shock(b.x,b.z,H*.9,E.c0,E.c1,.45,.3);VX.flash(b.x,y,b.z,E.c1,300,.9);VX.sparks(b.x,y,b.z,26,0xffffff,E.c1,0,.4,0,1,17,.3,9);
      for(let i=0;i<16;i++){const q=rnd(0,6.28),s=rnd(3,8);VX.puff(VX.FIRE,b.x+sin(q),rnd(.4,y),b.z+cos(q),{v:[sin(q)*s,rnd(.5,3),cos(q)*s],life:rnd(.6,1.2),s0:rnd(.7,1.3),s1:rnd(2,3.4),c0:E.c1,c1:E.tint,a:.5,solid:true,drag:2.6})}
      PH.blast(b.x,b.z,11,10,4);if(o.debris!==0)PH.debris(b.x,y,b.z,12,['chunk','plank'],[E.c1,E.c0],0,0,8,9);
      white(o.white??.6);shake(1.1);FX.hitstop=.07;sfx('b'+b.index+'die',{x:b.x,z:b.z});sfx('bossfall',{x:b.x,z:b.z});sfx('fireHit',{x:b.x,z:b.z})}};
  return c;
}

/* ==================== он екі қарудың концовкасы ====================
   T — ұзақтығы, boom — шешуші жарылыс сәті, slow — [басы, соңы, баяулату], shots — ракурстар (az: 0 — батырдың артынан, k — кімді кадрға сыйғызу), ev — [сәт, әрекет], each — әр кадр */
const GLYPH={sabre:[D.horn,D.tunduk,D.shard,D.sun,D.shard,D.dia,D.horn,D.shard],spear:[D.col,D.laurel,'Ω',D.shard,D.col,'Σ',D.sun,'Δ','XII',D.laurel,D.dia,'Ψ'],rifle:['0','1','0','1','1','0','{ }','0','1','</>','0','1',';','1','0','#'],
  tesla:[D.bolt,'Ω','E','+',D.bolt,'mc²','−','F',D.ring,'λ',D.bolt,'V','А','+','Вт','∇'],poison:['H₂O','Na','O₂',D.hex,'Cl',D.drop,'CO₂','Fe',D.hex,'pH','H','C',D.drop,'He','K','N'],vine:[D.petal,D.petal,D.leaf,D.flower,D.petal,D.leaf,D.petal,D.flower],
  earth:[D.rock,D.chip,D.rock,D.peak,D.chip,D.rock,D.dia,D.chip],blade:[D.tri,'π','√','∑',D.tri,'∞','x²','∫',D.tri,'+','÷','%',D.tri,'=','7','3'],stars:[D.star,D.star,'12',D.star,'3','%',D.star,'6',D.star,'9',D.star,'1',D.star,'5',D.star,'½'],
  quill:['Ә','Ғ','Қ','Ң','Ө','Ұ','Ү','І','А','Б','Ш','Ж','Ы','М','Т','Р'],voice:['A','B','C','D','E','F','G','H','K','L','M','R','S','!','?','Y'],gavel:['§',D.scale,D.gavel,'§',D.dia,D.scale,'§',D.sun,D.gavel,D.scale]};
const line=(a,b,n=8,w=0)=>Array.from({length:n+1},(_,i)=>{const k=i/n,q=sin(k*PI)*w;return [lerp(a.x,b.x,k)+rnd(-q,q),lerp(a.y,b.y,k)+rnd(-q,q),lerp(a.z,b.z,k)+rnd(-q,q)]});
const ENDS={
  // қылыш: екі сермеу, секіріп айқыш кесу, жалт етіп өтіп кету; қылыш қынабына кіргенде жарық жарылады
  sabre(c){const {b,C,H,rn}=c,s=c.f?1.25:1,big=(q,w=.5,l=.5,L=H*.95)=>cut(C.x,C.y,C.z,q,L,w*s,0xffffff,0x48e8e0,l),marks=[];let rib;
    return {nm:'Жеті жарық',c0:0xfff2b8,c1:0x3fe0d8,tint:0x06222c,T:3.45,boom:2.62,slow:[[1.14,1.46,.5],[2.05,2.6,.52]],
      shots:[{t:0,k:'hero',az:2.35,el:.06,d:[1.5,1.25]},{t:.4,k:'both',az:1.1,el:.12,orb:.35,d:[1,.94]},{t:1.06,k:'both',az:.42,el:.02,roll:.07,d:[.98,.9]},{t:1.72,k:'both',az:-1.25,el:.14,d:[1,1]},{t:2.05,k:'both',az:.3,el:.06,d:[1.04,.92]}],
      ev:[[0,()=>{c.run(.42,rn+.2);sfx('dash')}],[.42,()=>{c.pose('h1',.34);sfx('swing1')}],[.55,()=>{big(-.35,.4,.35,H*.6);c.hit(.8);sfx('slash')}],[.74,()=>{c.pose('h2',.34);sfx('swing2')}],[.87,()=>{big(.5,.4,.35,H*.6);c.hit(.8);sfx('slash')}],
        [1.06,()=>{c.pose('faerial',.62,{from:.05});c.run(.62,rn,0,{hop:H*.42,pose:0});sfx('heroatk');sfx('swing3')}],[1.3,()=>{big(.78,.75,.5);c.hit(1.2);sfx('slash');VX.flash(C.x,C.y,C.z,0x60fff0,160,.3)}],[1.42,()=>{big(-.78,.75,.55);c.hit(1.4);sfx('slash');white(.25)}],
        [1.74,()=>{c.pose('lunge',.5,{from:.25,to:.8});c.face(c.F.ax+PI);const p0=c.P(rn+1,0,1.2),p1=c.P(rn+3.2,PI,1.2);c.h.x=p0.x;c.h.z=p0.z;c.run(.16,rn+2.8,PI,{pose:0});rib=ribbon(line(p0,p1,4),.16,0,0xffffff,0x48e8e0);sfx('dash');sfx('swing3',{rate:.8})}],
        [1.9,()=>{c.face('away');PH.breakIn(c.h.x,c.h.z,2.2,0,0,6);b.actor.cur&&(b.actor.cur.timeScale=.05);fadeRib(rib,.6);c.pose('fsheath',.95,{from:.1,to:1.1,fade:.16});for(let i=0;i<5;i++)marks.push(1)}],
        ...[0,1,2,3,4].map(i=>[1.98+i*.1,()=>{const p=c.on((.2+i*.14)*H);cut(p.x,p.y,p.z,[-.3,.55,-.8,.2,1][i],H*rnd(.35,.6),.42*s,0xffffff,0x7af8e8,.95-i*.09);sfx('hitmetal',{rate:1.5+i*.12,vol:.5})}]),
        [2.62,()=>{big(.78,1.4,.4,H*1.2);big(-.78,1.4,.4,H*1.2);c.boom({force:1.1,cloud:{size:c.f?.5:.36,spin:9}});beam(b.x,b.z,b.radius*1.2,H*2.2,0xffffff,0x48e8e0,.8)}],[2.95,()=>c.pose('Idle_Combat',0,{loop:1,fade:.3})]],
      each(t){if(marks.length&&t<2.62){c.glow(span(t,1.98,2.55)*1.5,0x40fff0);VX.flash(C.x,C.y,C.z,0x50fff0,60*span(t,1.98,2.6),.2)}}}},

  // найза: үш түйреу, шалқасынан секіріп шегіну, аспан найзасын лақтыру
  spear(c){const {b,C,H,rn,far}=c;let g,p0,rays=[];const st=(t,dy)=>[t,()=>{const h=c.h,q=face(h,b);VX.streak(h.x+sin(q)*.6,h.y+1.3+dy,h.z+cos(q)*.6,sin(q),cos(q),5,0xffc040,.24);c.hit(.7);VX.metalHit(C.x+sin(c.F.ax)*b.radius,1.6+dy,C.z+cos(c.F.ax)*b.radius,0xffd060);sfx('swing2',{rate:1.25})}];
    return {nm:'Аспан найзасы',c0:0xfff0b0,c1:0xffb028,tint:0x2a1806,T:3.6,boom:2.75,slow:[[1.82,2.1,.5],[2.34,2.7,.55]],
      shots:[{t:0,k:'hero',az:-2.3,el:.06,d:[1.5,1.25]},{t:.4,k:'both',az:-1.1,el:.1,d:[.98,.92],orb:-.25},{t:1.2,k:'both',az:1.15,el:.16,d:[1,1]},{t:1.74,k:'both',az:.62,el:.03,d:[1.02,.94],top:1.15},{t:2.3,k:'both',az:-.95,el:.06,d:[.96,1.02]}],
      ev:[[0,()=>{c.run(.4,rn+.5);sfx('dash')}],[.4,()=>c.pose('lunge',.26,{from:.12,to:.62})],st(.52,0),[.66,()=>c.pose('lunge',.26,{from:.12,to:.62})],st(.78,.4),[.92,()=>c.pose('lunge',.28,{from:.12,to:.7})],st(1.04,.8),
        [1.2,()=>{c.pose('backflip',.56);c.run(.56,far+.6,0,{hop:2.6,pose:0});sfx('jump')}],[1.76,()=>{c.pose('fthrow',.62,{from:0,to:1.1});sfx('magic');g=ghost('spear',3.4,0xffffff,0xffb830);const h=c.h;p0=new THREE.Vector3(h.x,h.y+3.6,h.z)}],
        [2.12,()=>{sfx('heroatk');sfx('swing3',{rate:.7});sfx('fire');shake(.4)}],[2.27,()=>{white(.35);c.anim('knock',{speed:.55});c.want({wild:1,stun:1});b.actor.jolt(-sin(c.F.ax),-cos(c.F.ax),2.4);sfx('hitmetal');sfx('stomp');shake(.8);FX.hitstop=.09;VX.shock(b.x,b.z,9,0xffffff,0xffb030,.5);for(let i=0;i<8;i++)VX.metalHit(...c.on().toArray(),0xffd060);
          rays=[0,1,2,3,4].map(i=>[i/5*PI+.2])}],
        ...[0,1,2,3].map(i=>[2.3+i*.1,()=>{cut(C.x,C.y,C.z,i*.8+.3,H*(.5+i*.12),.5,0xffffff,0xffc040,.6);sfx('hitmetal',{rate:1+i*.2,vol:.6})}]),
        [2.75,()=>{c.boom({});for(let i=0;i<3;i++){const p=c.P(b.radius+2.6,i*2.09+1);beam(p.x,p.z,.55,H*1.7,0xfff4c8,0xffa020,.9)}beam(b.x,b.z,b.radius*1.3,H*2.4,0xffffff,0xffb030,.9);g.visible=false}],[2.85,()=>c.pose('cheer',0,{loop:1,fade:.25})]],
      each(t){if(!g)return;const h=c.h;if(t<2.12){const k=span(t,1.76,2.1);g.position.set(p0.x,p0.y-.3*k,p0.z);V.set(C.x,C.y,C.z);g.lookAt(V);g.scale.setScalar(3.4*out(k)+.01);for(let i=0;i<2;i++){const q=rnd(0,6.28),r=rnd(1.5,2.6);VX.puff(VX.SPARK,p0.x+sin(q)*r,p0.y+rnd(-1.4,1.4),p0.z+cos(q)*r,{v:[-sin(q)*6,0,-cos(q)*6],life:.25,s0:.16,s1:.05,c0:0xffffff,c1:0xffb030})}VX.flash(p0.x,p0.y,p0.z,0xffc050,90*k,.2)}
        else if(t<2.75){const k=span(t,2.12,2.27),y=span(t,2.27,2.75);g.position.set(lerp(p0.x,C.x,k),lerp(p0.y,C.y,k),lerp(p0.z,C.z,k));if(k<1)for(let i=0;i<4;i++)VX.puff(VX.GLOW,g.position.x+rnd(-.3,.3),g.position.y+rnd(-.3,.3),g.position.z+rnd(-.3,.3),{life:.35,s0:1.5,s1:.2,c0:0xfff0b0,c1:0xff8a10});else{c.glow(y*1.6,0xffb020);g.rotation.z+=.02;VX.flash(C.x,C.y,C.z,0xffc040,60+140*y,.2)}}}}},

  // автомат: сырғып жүріп үздіксіз ату, зарядталған сәуле, дене 0 мен 1-ге айналып төгіледі
  rifle(c){const {b,C,H,rn}=c;let nx=0,ray,fire=[.4,1.75];const shot=()=>{const p=c.tip(),q=c.on();VX.tracer(p.x,p.y,p.z,q.x,q.y,q.z);const d=V.copy(q).sub(p).normalize();VX.muzzleFlash(p.x,p.y,p.z,d.x,d.z,0x8ae8ff);VX.tick(q.x,q.y,q.z,0xffffff,0x40d8ff,4);sfx('shot');if(Math.random()<.35)c.hit(.35);c.h.actor.aim=.2};
    return {nm:'Нөлге теңелді',c0:0xc8ffff,c1:0x28d8ff,tint:0x03141e,T:3.65,boom:2.5,slow:[[1.17,1.45,.5],[2,2.28,.55]],
      shots:[{t:0,k:'both',az:.75,el:.07,d:[.98,.92],orb:.3},{t:1.08,k:'both',az:-.9,el:.05,d:[.98,.94],roll:-.05},{t:1.78,k:'hero',az:2.55,el:.05,d:[1.6,1.25]},{t:2.24,k:'both',az:.55,el:.08,d:[1.02,1.08]}],
      ev:[[0,()=>{c.run(.34,rn+3,-.62,{pose:0,side:1});sfx('dash')}],[.3,()=>c.pose('fpistol',0,{loop:1,fade:.1})],[1.08,()=>{c.pose('fflip',.66);c.run(.66,rn+3.2,.35,{hop:3,pose:0});sfx('jump')}],[1.76,()=>{c.pose('fpistol',0,{loop:1,fade:.12});sfx('magic',{rate:1.3})}],
        [2.28,()=>{const q=c.h.dir,p=new THREE.Vector3(c.h.x+sin(q)*.95,c.h.y+1.45,c.h.z+cos(q)*.95);ray=ribbon(line(p,C,6),c.f?.55:.42,0,0xffffff,0x28d8ff);ray.u.b.value=1.2;sfx('zap',{rate:.6});sfx('bolt');shake(.8);white(.3);c.hit(1.6,'knock');c.want({wild:1})}],
        [2.5,()=>{fadeRib(ray,.2);const top=b.y+H;c.boom({white:.35,r:.4,debris:0,n:CN,life:2.6,fly:p=>{const d=(top-p[1])/H;return [rnd(-.8,.8),rnd(.2,1.6),rnd(-.8,.8),.1+Math.max(0,d)*.34+rnd(0,.1)]},cloud:{g:13,drag:.6,size:c.f?.46:.34,mix:.05,cols:[0x9ff4ff,0x28d8ff,0x30ffb0],spin:3,solid:.6}});sfx('shield')}],
        ...[0,1,2].map(i=>[2.72+i*.22,()=>{VX.shock(b.x,b.z,5+i*2,0xa0ffff,0x18a0d8,.5);sfx('click',{rate:1+i*.2})}]),[2.8,()=>c.pose('Idle_Combat',0,{loop:1,fade:.3})]],
      each(t,dt){if(t>fire[0]&&t<fire[1])while(nx<t){nx=Math.max(nx,fire[0])+.055;shot()}
        if(t>1.76&&t<2.28){const p=c.tip(),k=span(t,1.76,2.25);c.h.actor.aim=.3;VX.puff(VX.GLOW,p.x,p.y,p.z,{life:.09,s0:.4+k*1.7,s1:.3,c0:0x9ff4ff});for(let i=0;i<2;i++){const q=rnd(0,6.28),r=1.5;VX.puff(VX.SPARK,p.x+sin(q)*r,p.y+rnd(-1,1),p.z+cos(q)*r,{v:[-sin(q)*6,0,-cos(q)*6],life:.2,s0:.14,s1:.04,c0:0xffffff,c1:0x28d8ff})}VX.flash(p.x,p.y,p.z,0x40d8ff,70*k,.2)}
        if(ray&&t<2.5){ray.m.scale.setScalar(1);c.glow(1.6,0x28e0ff);VX.flash(C.x,C.y,C.z,0x40e0ff,200,.2);b.actor.root.position.x+=rnd(-.25,.25);b.actor.root.position.z+=rnd(-.25,.25);for(let i=0;i<3;i++)VX.metalHit(...c.on().toArray(),0x40e0ff)}}}},

  // тесла: найзағай қоршауы көтереді, аспаннан асқын кернеу
  tesla(c){const {b,C,H,R,rn}=c,ring=[0,1,2,3,4].map(i=>c.P(R+2.6,i*1.2566+.6,.2));let f=0;
    return {nm:'Асқын кернеу',c0:0xd8e8ff,c1:0x4a80ff,tint:0x050a24,T:3.65,boom:2.62,slow:[[1.95,2.3,.45],[2.45,2.62,.5]],
      shots:[{t:0,k:'hero',az:2.2,el:.02,d:[1.55,1.35]},{t:.42,k:'both',az:.95,el:.2,d:[1.05,1],orb:.5},{t:1.55,k:'both',az:-.55,el:.02,d:[.98,.9]},{t:2.4,k:'both',az:.8,el:.12,d:[1.1,1.04]}],
      ev:[[0,()=>{c.pose('hraise',.62,{to:.62});sfx('magic')}],...ring.map((p,i)=>[.45+i*.13,()=>{VX.strike(p.x,.3,p.z);sfx(i%2?'zap':'bolt',{x:p.x,z:p.z,vol:.7});shake(.35)}]),
        [1.1,()=>{c.pose('fcharge',.7,{to:.9});c.anim('fair',{loop:1});c.want({fly:.6,stun:.4,wild:1});c.move(1,c.f?1.4:1.9);sfx('wind')}],[1.95,()=>{c.pose('fcharge',.5,{from:.9,to:1.8});sfx('magic',{rate:.7})}],[2.36,()=>{c.pose('fpound',.5,{from:.2,to:.9});sfx('heroatk')}],
        [2.45,()=>{for(let i=0;i<3;i++)VX.lightning(b.x+rnd(-4,4),26,b.z+rnd(-4,4),b.x,C.y,b.z,{life:.5,w:c.f?1.1:.85,n:18,amp:1.2});white(.5);sfx('bolt');shake(1);FX.hitstop=.08;c.glow(2,0x80b0ff)}],
        [2.62,()=>{c.boom({force:1.15,cloud:{cols:[0xffffff,0x6a9cff,0xffe070],spin:8}});for(let i=0;i<5;i++){const p=ring[i];VX.lightning(b.x,C.y,b.z,p.x*2-b.x,.1,p.z*2-b.z,{life:.5,w:.35,n:12,amp:.8})}beam(b.x,b.z,R*1.4,H*2.6,0xffffff,0x4a80ff,.7);sfx('zap')}],
        [2.78,()=>{VX.lightning(b.x,18,b.z,b.x,.1,b.z,{life:.4,w:.4,n:20,amp:1.3});c.pose('ffold',0,{loop:1,fade:.3})}]],
      each(t,dt){if(t>.6&&t<2.6&&(f-=dt)<=0){f=.07;const p=ring[Math.random()*5|0],q=ring[Math.random()*5|0],k=c.on();VX.lightning(p.x,p.y,p.z,q.x,q.y,q.z,{life:.13,w:.16,n:7,amp:.5,branch:false});if(t>1)VX.lightning(p.x,p.y,p.z,k.x,k.y,k.z,{life:.16,w:.22+span(t,1.4,2.4)*.2,n:9,amp:.6,branch:false});if(t>1.1){const s=c.tip();VX.lightning(s.x,s.y,s.z,k.x,k.y,k.z,{life:.12,w:.2,n:10,amp:.5,branch:false});if(Math.random()<.3){c.hit(.3,0);sfx('zap',{vol:.5,rate:rnd(.8,1.3)})}}}
        if(t>1.1&&t<2.45){c.glow(span(t,1.1,2.4)*1.4,0x5a90ff);VX.flash(C.x,C.y,C.z,0x5a90ff,60+90*Math.random(),.15)}}}},

  // улы құты: үш құты, жалмауыз көпіршік ішінде кішірейіп көтеріледі де жарылады
  poison(c){const {b,C,H,rn,far}=c,B=Array.from({length:34},()=>({q:rnd(0,6.28),r:rnd(.2,1.25),s:rnd(.16,.5),v:rnd(1.2,3),t:rnd(.6,2),x:rnd(0,6)})),fl=[.36,.62,.88].map((t,i)=>({t,q:(i-1)*.5,on:false}));const top=c.f?3.2:2.4;
    return {nm:'Еріп кетті',c0:0xe4ffc0,c1:0x6ae838,tint:0x071d08,T:3.9,boom:3,slow:[[2.45,2.95,.55]],
      shots:[{t:0,k:'both',az:.85,el:.1,d:[1,.96],orb:.3},{t:1.12,k:'boss',az:-.6,el:.05,d:[1.1,.98]},{t:1.9,k:'both',az:.5,el:.08,d:[1.04,.98],top:1.3}],
      ev:[[0,()=>{c.pose('fthrow',.36,{to:.55});c.run(.9,rn+2.2,.2,{pose:0});sfx('jump')}],...fl.slice(0,2).map((e,i)=>[e.t,()=>{c.pose('fthrow',.27,{from:.18,to:.62})}]),...fl.map(e=>[e.t-.16,()=>{e.p=c.tip();sfx('swing1',{rate:.8})}]),
        ...fl.map((e,i)=>[e.t+.16,()=>{e.done=1;const p=c.P(b.radius*.7,e.q,H*(.3+i*.12));VX.splash(p.x,p.y,p.z,0xb8ff6a,0x2c7a18,1.8);VX.flash(p.x,p.y,p.z,0x7aff50,110,.4);c.hit(.9);sfx('flask',{x:p.x,z:p.z});VX.puddle(b.x+rnd(-1,1),b.z+rnd(-1,1),b.radius+2.4+i*.5,3,0x66e038)}]),
        [1.15,()=>{c.anim('ftired',{loop:1,speed:1.8});c.want({stun:1});c.pose('Idle_Combat',0,{loop:1,fade:.25});sfx('ink',{rate:.6})}],[1.7,()=>{c.anim('fair',{loop:1,speed:1.6});c.move(1.1,top);c.want({fly:.7,stun:.3,wild:1});sfx('heal',{rate:.7});c.pose('hraise',1.2,{to:.62})}],[2.6,()=>c.pose('h1',.42)],
        [2.86,()=>sfx('click',{rate:.6})],
        [3,()=>{c.boom({force:1.05,r:.5,white:.3,debris:0,cloud:{cols:[0xe8ffd0,0x7af040,0x40d0a0],g:7,drag:1.6,mix:.05,spin:4,size:c.f?.62:.46}});VX.splash(b.x,b.y+1.6,b.z,0xc8ff7a,0x2c7a18,3);for(let i=0;i<6;i++){const p=c.P(rnd(2,6),rnd(0,6.28));VX.puddle(p.x,p.z,rnd(.7,1.4),1.6,0x66e038)}sfx('flask');sfx('jump',{rate:1.4});c.pose('ffold',0,{loop:1,fade:.25})}]],
      each(t){for(const e of fl)if(e.p&&!e.done){const k=span(t,e.t-.1,e.t+.16),q=c.P(b.radius*.7,e.q,H*.4);VX.shape('flask',lerp(e.p.x,q.x,k),lerp(e.p.y,q.y,k)+k*(1-k)*4,lerp(e.p.z,q.z,k),t*9,t*13,0,1.9);VX.puff(VX.GLOW,lerp(e.p.x,q.x,k),lerp(e.p.y,q.y,k)+k*(1-k)*4,lerp(e.p.z,q.z,k),{life:.25,s0:.9,s1:.1,c0:0x70ff40})}
        if(t>.5&&t<3){const m=span(t,1.15,2.7),z=1-ease(m)*.62;c.glow(span(t,.5,1.4)*1.3,0x80ff30);c.scale(z*(1+sin(t*17)*.05*m),z*(1-sin(t*17)*.07*m));
          const y0=b.y+H*z*.45,big=span(t,1.6,2.1);if(big>0){const r=lerp(H*.62,H*z*.62,ease(big))*(1+sin(t*9)*.03)*(t>2.86?1+span(t,2.86,3)*.35:1);place(bub,b.x,y0,b.z,r*out(big),0,t,0,r*out(big)*(1+sin(t*7+1)*.035))}
          for(const o of B){const k=((t*o.v*.28+o.x)%1),w=span(t,.6,1.3);place(bub,b.x+sin(o.q+t*.6)*o.r*(b.radius+.8),.2+k*H*.95,b.z+cos(o.q+t*.6)*o.r*(b.radius+.8),o.s*(c.f?1.6:1.1)*w*Math.min(1,k*6)*(k>.92?(1-k)*12:1))}
          VX.flash(C.x,C.y,C.z,0x7aff50,70,.2)}
        else if(t>=3)for(const o of B){const k=span(t,3,3.8);place(bub,b.x+sin(o.q)*(1+k*6*o.r),top+1+k*o.v*2.6,b.z+cos(o.q)*(1+k*6*o.r),o.s*1.3*(1-k))}}}},

  // шырмауық: төрт сабақ оралып қысады, гүлдеп кетеді
  vine(c){const {b,C,H,R,rn}=c,hh=H*(c.f?.72:.86),vs=[],fs=[],N=4;
    const spiral=i=>{const p=[],q0=i/N*6.283,s=i%2?1:-1;for(let k=0;k<=22;k++){const u=k/22,y=u*hh,w=(R+(c.f?1.6:.55))*(1.9-1.0*Math.min(1,u*5))*(1-Math.max(0,u-.55)*.9);p.push([sin(q0+s*u*8.5)*w,y+.05,cos(q0+s*u*8.5)*w])}return p};
    return {nm:'Гүлдеу',c0:0xffe0f0,c1:0xff6aa8,tint:0x0c1f14,T:3.85,boom:2.75,slow:[[2.05,2.6,.6]],
      shots:[{t:0,k:'hero',az:-2.25,el:.05,d:[1.5,1.25]},{t:.55,k:'both',az:.9,el:.22,d:[1.04,.98],orb:.7},{t:1.6,k:'boss',az:-.35,el:.04,d:[1.12,.98]},{t:2.3,k:'both',az:.75,el:.12,d:[1,1.05],orb:.3}],
      ev:[[0,()=>{c.run(.3,rn+2.6);sfx('dash')}],[.3,()=>{c.pose('fpound',.6,{from:.25,to:.95});sfx('heroatk')}],[.55,()=>{const h=c.h;VX.shock(h.x,h.z,4,0xd8ffb0,0x50b030,.5);VX.dust(h.x,h.z,10,5,0x7a9a58);shake(.5);sfx('vine');sfx('rock');
          for(let i=0;i<N;i++){const r=ribbon(spiral(i),(c.f?.36:.26)*(H>8?1.2:1),2,0x2c6a24,0x8ad048,{x:b.x,z:b.z,seg:110});if(r)vs.push(r)}
          for(let i=0;i<FN;i++){const s=spiral(i%N),k=1+(i/FN*20|0),p=s[k];fs.push({x:p[0],y:p[1],z:p[2],q:Math.atan2(p[0],p[2]),s:rnd(.35,.65)*(c.f?1.9:1.25)*(H>8&&!c.f?1.25:1),d:k/22*.45+rnd(0,.12),r:rnd(0,6)})}}],
        [1,()=>{c.hit(.8,'hitC');sfx('vine')}],[1.35,()=>{c.hit(.8,'hitC');sfx('vine',{rate:.8});sfx('wood')}],[1.7,()=>{c.anim('ftired',{loop:1,speed:2});sfx('vine',{rate:.65});shake(.4);c.pose('hraise',.9,{to:.62})}],[1.95,()=>{sfx('heal');VX.shock(b.x,b.z,R+6,0xffe0f0,0xff6aa8,.7)}],
        [2.45,()=>{c.pose('hraise',.5,{from:.55,to:1})}],
        [2.75,()=>{c.boom({white:.35,force:.55,debris:0,life:3,r:.45,cloud:{swirl:3.4,up:3,drag:1.7,mix:0,cols:[0xff9ac8,0xffd0e4,0xff5a96,0xa8e060],size:c.f?.5:.36,spin:4}});for(const r of vs)fadeRib(r,.5);sfx('heal');sfx('wind',{vol:.6})}],[2.95,()=>c.pose('ffold',0,{loop:1,fade:.3})]],
      each(t){const g=span(t,.6,1.75),q=1.12-ease(span(t,1.5,2))*.24+sin(t*30)*.012*span(t,1.4,1.6);if(t<2.75){vs.forEach((r,i)=>{r.u.b.value=Math.max(.001,clamp(g*1.25-i*.07,0,1));r.m.scale.set(q,1,q)});c.glow(span(t,1.9,2.7)*1.2,0xff80b8)}
          for(let i=0;i<16;i++){const a=i/16*6.283,k=span(t,.62+i%4*.05,.85+i%4*.05)*(1-span(t,2.8,3.1));if(k>0){const p=c.P(R+(c.f?3:1.7)*q,a);VX.shape('thorn',p.x,-.1,p.z,a+c.F.ax+PI,.35,0,1.25,1.4*out(k))}}
          const Z=t<2.75?1:1+span(t,2.75,3.6)*.9;for(const f of fs){const k=span(t,1.95+f.d*.9,2.2+f.d*.9);if(!k||f.y>99)continue;const e=t<2.75?1:1-span(t,3.2,3.75),fall=t>2.75?Math.max(.12,f.y-9*(t-2.75)**2):f.y;place(flo,b.x+f.x*q*1.06*Z,fall,b.z+f.z*q*1.06*Z,f.s*out(k)*(1+.25*sin(k*PI))*e,fall<.2?0:1.25,f.q+f.r*(fall<.2?1:.05),0)}
          if(t>1.9)VX.flash(C.x,C.y,C.z,0xff90c0,60,.2)}}},

  // жер: тас бағаналар қоршап шығып, екі жақтан қысады
  earth(c){const {b,C,H,R,rn}=c,N=11,W=Array.from({length:N},(_,i)=>({q:i/N*6.283+rnd(-.1,.1),s:rnd(.85,1.2),t:.95+i*.05,y:rnd(0,6)})),k0=H/2.05;let cr=[];
    return {nm:'Тау құшағы',c0:0xffd890,c1:0xff6a1a,tint:0x1e0e06,T:3.6,boom:2.5,slow:[[2,2.44,.5]],
      shots:[{t:0,k:'both',az:.95,el:.08,d:[.98,.94]},{t:.92,k:'both',az:-.75,el:.24,d:[1.08,1.02],orb:-.5},{t:1.85,k:'boss',az:.5,el:.03,d:[1.18,1.02]},{t:2.42,k:'both',az:.7,el:.14,d:[1.08,1.12]}],
      ev:[[0,()=>{c.run(.26,rn+3.4);sfx('dash')}],[.24,()=>{c.pose('leap',.8,{to:1.15});c.run(.62,rn+2,0,{hop:3.4,pose:0});sfx('heroatk');sfx('jump')}],
        [.88,()=>{const h=c.h;shake(.9);FX.hitstop=.06;sfx('stomp');sfx('rock');VX.shock(h.x,h.z,8,0xffe0b0,0xc06a30,.55);VX.dust(h.x,h.z,14,7);PH.debris(h.x,.3,h.z,6,['chunk'],[0x8a7078,0x6a565e],0,0,5,6)}],
        ...W.map((w,i)=>[w.t,()=>{const p=c.P(R+2.6,w.q);VX.dust(p.x,p.z,4,3);if(i%2)sfx('rock',{x:p.x,z:p.z,vol:.7,rate:rnd(.8,1.1)});shake(.22);if(i%4===0)c.hit(.5)}]),
        [1.62,()=>{c.pose('fcharge',.75,{to:1.2});c.anim('ftired',{loop:1,speed:2.4})}],[2.0,()=>{sfx('rock',{rate:.6});sfx('stomp',{rate:.7})}],[2.4,()=>{c.pose('h3',.3,{from:.3,to:.8})}],
        [2.44,()=>{c.hit(1.4,'hitC');sfx('stomp');shake(1)}],
        [2.5,()=>{c.boom({force:.8,white:.35,life:2.4,cloud:{g:20,drag:.6,cols:[0x9a7a60,0x6e5846,0xff8a30,0xc8a880],mix:.1,size:c.f?.5:.36,solid:1,spin:7}});for(let i=0;i<4;i++){const p=c.P(R+1,i*1.57+.5,1.5);VX.boom(p.x,p.y,p.z,2.2,0xffc060,0xa03008,.5);VX.dust(p.x,p.z,8,8)}PH.debris(b.x,H*.4,b.z,14,['chunk'],[0x8a7078,0x6a565e],0,0,9,9);sfx('rock')}],[2.8,()=>c.pose('ffold',0,{loop:1,fade:.3})]],
      each(t){for(const w of W){const u=span(t,w.t,w.t+.2);if(!u)continue;const s=ease(span(t,2.0,2.42)),o=span(t,2.5,2.95);const r=lerp(R+2.9,R*.72+.2,s)+o*2.2,p=c.P(r,w.q),k=(u<1?u*1.12:1)*(1-o);if(k>0)VX.shape('spike',p.x,-.2-o*1.4,p.z,w.q+c.F.ax+PI,lerp(-.1,.44,s)-o*.7,0,k0*.6*w.s,k0*w.s*k*.95);
          if(u<1&&Math.random()<.5)VX.sparks(p.x,.4,p.z,2,0xffd890,0xff6a1a,0,1,0,.5,7)}
        if(t>1.2&&t<2.5){const k=span(t,1.6,2.45);c.glow(k*1.7,0xff5a10);VX.flash(b.x,1,b.z,0xff6a1a,40+150*k,.2);if(Math.random()<.5)VX.puff(VX.FIRE,b.x+rnd(-1,1)*R,rnd(.2,1.5),b.z+rnd(-1,1)*R,{v:[0,rnd(3,6),0],life:.5,s0:.8,s1:.1,c0:0xffc040,c1:0xd03008})}}}},

  // үшбұрыш қалақ: орбитамен айнала тіледі, үшбұрыштар қысылып, дене формулаға ыдырайды
  blade(c){const {b,C,H,R,rn}=c;let rs=[],from,nx=.6;const ra=R+(c.f?2.4:1.5),TR=H*(c.f?.62:.72);
    const pos=(t,k)=>{const q=t*(6+span(t,.5,2)*9)+k*PI,y=C.y+sin(t*3.1+k*2)*H*.32;return [b.x+sin(q)*ra,y,b.z+cos(q)*ra,q]};
    return {nm:'Теорема дәлелденді',c0:0xfff0a0,c1:0x30d0f0,tint:0x071a30,T:3.7,boom:2.6,slow:[[2.1,2.55,.5]],
      shots:[{t:0,k:'both',az:.6,el:.08,d:[.96,.98]},{t:.72,k:'boss',az:-.7,el:.1,d:[1.15,1.05],orb:-1},{t:1.6,k:'both',az:.42,el:.04,d:[1.04,.96]},{t:2.5,k:'both',az:.9,el:.1,d:[1.04,1.1]}],
      ev:[[0,()=>{c.run(.24,rn+3);sfx('dash')}],[.22,()=>{c.pose('h1',.42);sfx('heroatk')}],[.4,()=>{from=c.tip();c.h.actor.held?.forEach(o=>o.visible=false);sfx('blade');sfx('swing1',{rate:.9})}],
        ...[0,1,2].map(i=>[.95+i*.22,()=>{const pts=[0,1,2,3].map(k=>[sin(k*2.0944+PI)*TR,-cos(k*2.0944+PI)*TR*1.05+TR*.1,0]),e=[];for(let k=0;k<3;k++)for(let j=0;j<6;j++)e.push([lerp(pts[k][0],pts[k+1][0],j/6),lerp(pts[k][1],pts[k+1][1],j/6),0]);e.push(e[0].slice());const r=ribbon(e,.13*(c.f?1.5:1),0,0xffffff,[0x30d0f0,0xffd23a,0x7a8cff][i],{x:C.x,y:C.y,z:C.z,tension:.1,seg:120});if(r){r.i=i;r.t1=.95+i*.22;rs.push(r)}sfx('star',{rate:.7+i*.2})}]),
        [1.62,()=>{c.pose('hraise',.55,{to:.62})}],[2.06,()=>{sfx('magic',{rate:.8})}],[2.42,()=>{c.h.actor.held?.forEach(o=>o.visible=true);from=null;c.pose('h2',.35);sfx('hitmetal',{rate:1.4})}],
        ...[0,1,2].map(i=>[2.45+i*.05,()=>{cut(C.x,C.y,C.z,i*1.047+.1,H,.7,0xffffff,[0x30d0f0,0xffd23a,0x7a8cff][i],.45);sfx('slash')}]),
        [2.6,()=>{for(const r of rs)unrib(r);c.boom({cloud:{cols:[0xffffff,0xffd23a,0x38d0f0],mix:.08,spin:7,size:c.f?.56:.4}})}],[2.85,()=>c.pose('ffold',0,{loop:1,fade:.3})]],
      each(t){if(from&&t>.4){const back=span(t,2.12,2.42),h=c.h;for(let k=0;k<2;k++){let [x,y,z]=pos(t,k);const g=out(span(t,.4,.6));x=lerp(from.x,x,g);y=lerp(from.y,y,g);z=lerp(from.z,z,g);if(back){const p=c.tip();x=lerp(x,p.x,back);y=lerp(y,p.y,back);z=lerp(z,p.z,back)}if(k&&back>.6)continue;VX.shape('blade',x,y,z,t*24,.3,0,(c.f?2.5:1.9)*(1-back*.5));for(let j=0;j<2;j++){const q=t*24+j*3.14;VX.puff(VX.GLOW,x+sin(q)*1.4,y,z+cos(q)*1.4,{life:.24,s0:.8,s1:.1,c0:0xb8f8ff,c1:0x1a90d0})}}
          if(t>nx&&t<2.1){nx=t+.13;const p=c.on();cut(p.x,p.y,p.z,rnd(-1.4,1.4),H*.32,.26,0xffffff,0x60e8ff,.28);c.hit(.4,t<1.6?undefined:0);sfx('swing2',{rate:1.4,vol:.4})}}
        for(const r of rs){if(!r.on)continue;const k=span(t,r.t1,r.t1+.35),s=1.35-ease(span(t,1.7,2.55))*.85;r.u.b.value=Math.max(.001,k*1.12);r.m.scale.setScalar(s*(1-r.i*.09));r.m.rotation.set(0,c.F.ax+r.i*1.05+t*(r.i%2?-1.6:1.6),r.i*.4+t*.4)}
        if(t>.6&&t<2.6){c.glow(span(t,1.6,2.5)*1.5,0x40e0ff);VX.flash(C.x,C.y,C.z,0x50d8ff,70,.2)}}}},

  // жұлдызшалар: он екі жұлдыз сағат болып тұрады, он екіде аспан жұлдызы түседі
  stars(c){const {b,C,H,R,rn,far}=c,S=12,rad=H*(c.f?.6:.62),cy=()=>Math.max(rad+.5,C.y);let ph=0;const w=()=>{const q=c.F.ax;return [cos(q),-sin(q)]};
    const seat=i=>{const a=i/S*6.283,[x,z]=w();return [b.x+x*sin(a)*rad+sin(c.F.ax)*(R+.4),cy()+cos(a)*rad,b.z+z*sin(a)*rad+cos(c.F.ax)*(R+.4)]};const hands=[];
    return {nm:'Уақыт бітті',c0:0xfff0a8,c1:0xffa020,tint:0x120c2a,T:3.8,boom:2.75,slow:[[2.2,2.5,.5]],
      shots:[{t:0,k:'hero',az:2.4,el:.04,d:[1.5,1.3]},{t:.42,k:'both',az:.45,el:.06,d:[1.02,.98],top:1.35,orb:.25},{t:1.5,k:'both',az:-.35,el:.03,d:[1,.94],top:1.35},{t:2.3,k:'both',az:.8,el:.16,d:[1.12,1.02],top:1.45}],
      ev:[[0,()=>{c.run(.3,far-1);sfx('dash')}],[.28,()=>{c.pose('fninja',.95,{from:.1,to:1.5});c.run(.9,far-1.6,0,{hop:3.2,pose:0});sfx('heroatk');sfx('jump')}],...Array.from({length:S},(_,i)=>[.5+i*.075,()=>{sfx('star',{rate:.8+i*.06});if(i%4===0)sfx('swing2',{rate:1.3,vol:.6})}]),
        [1.2,()=>c.pose('hraise',.6,{to:.62,fade:.15})],[1.5,()=>{ph=1;c.hit(.5);sfx('click')}],...[1.62,1.74,1.84,1.93,2.01,2.08,2.14].map(t=>[t,()=>{sfx('click',{rate:1.2});c.hit(.25,0)}]),[2.2,()=>{sfx('gavel',{rate:1.3});white(.3);c.anim('ftired',{loop:1});c.want({stun:1});c.pose('h3',.55,{to:.85})}],
        [2.45,()=>sfx('fire',{rate:.7})],[2.75,()=>{ph=3;c.boom({r:.7,cloud:{cols:[0xfff4b0,0xffc030,0xff8a20,0xffffff],mix:.05,g:6,spin:6,size:c.f?.58:.42}});beam(b.x,b.z,R*1.3,H*2.4,0xffffff,0xffb030,.7);VX.fireBoom(b.x,1,b.z);sfx('rock')}],[2.9,()=>c.pose('cheer',0,{loop:1,fade:.25})]],
      each(t,dt){const s=c.f?4.6:3.2;for(let i=0;i<S;i++){const t0=.42+i*.075,k=out(span(t,t0,t0+.16)),z=inn(span(t,2.35,2.72));if(!k||t>2.75)continue;const h=c.h,p=seat(i);const x=lerp(lerp(h.x,p[0],k),b.x,z),y=lerp(lerp(h.y+1.4,p[1],k),C.y,z),q=lerp(lerp(h.z,p[2],k),b.z,z);VX.shape('star',x,y,q,c.F.ax,PI/2,t*2.5+i,s*(1+(ph&&Math.abs((t*9%S)-i)<1?.35:0))*(1-z*.5));if(Math.random()<.3||k<1)VX.puff(VX.GLOW,x,y,q,{life:.3,s0:1.1,s1:.1,c0:0xffd860,c1:0xff7a20})}
        if(t>1.5&&t<2.7){const u=span(t,1.5,2.2),a=6.283*ease(u)*3,[x,z]=w();for(const [m,l,wd] of [[1,.86,.2],[1/12,.55,.26]]){const q=a*m,L=rad*l;for(let j=0;j<14;j++){const d=j/14*L;VX.puff(VX.GLOW,b.x+x*sin(q)*d+sin(c.F.ax)*(R+.5),cy()+cos(q)*d,b.z+z*sin(q)*d+cos(c.F.ax)*(R+.5),{life:.05,s0:.42+wd,s1:.4,c0:j%2?0xffffff:0xffc040,a:.8})}}c.glow(u*1.3,0xffb030)}
        if(t>2.3&&t<2.75){const k=inn(span(t,2.3,2.75)),y=lerp(30,C.y,k),x=b.x+(1-k)*9,z=b.z+(1-k)*5;VX.shape('star',x,y,z,t*9,.9,t*5,c.f?15:11);for(let i=0;i<4;i++)VX.puff(VX.FIRE,x+rnd(-1,1),y+rnd(0,2.4),z+rnd(-1,1),{v:[4,9,2],life:.5,s0:2.4,s1:.4,c0:0xffd860,c1:0xe05010});VX.flash(x,y,z,0xffc040,260,.2)}
        else if(t>.5&&t<2.75)VX.flash(C.x,C.y+1,C.z+2,0xffb040,70,.2)}}},

  // сиялы қауырсын: ауаға сиямен жазып, жалмауызды сызып тастайды; ол әріпке айналып төгіледі
  quill(c){const {b,C,H,R,rn}=c,rs=[];const loop=(y,n,amp,s)=>{const p=[];for(let k=0;k<=40;k++){const u=k/40,q=(u-.5)*3.6*s,r=R+(c.f?2.6:1.3)+sin(u*n*6.283)*.35;p.push([sin(q)*r,y+cos(u*n*6.283)*amp+sin(u*9)*.12,cos(q)*r])}return p};
    const wr=(t,y,n,a,s,T)=>[t,()=>{const r=ribbon(loop(y*H,n,a*H,s),.15*(c.f?1.8:H>7?1.35:1),1,0x120c40,0x8a78ff,{x:b.x,z:b.z,seg:150});if(r){r.m.rotation.y=c.F.ax;r.t1=t;r.T=T;rs.push(r)}sfx('ink');sfx('swing2',{rate:.8,vol:.6});c.hit(.5)}];
    return {nm:'Соңғы нүкте',c0:0xd8d0ff,c1:0x7a60ff,tint:0x0e0826,T:3.95,boom:2.72,slow:[[2.05,2.4,.45]],
      shots:[{t:0,k:'hero',az:2.3,el:.05,d:[1.5,1.25]},{t:.38,k:'both',az:.55,el:.08,d:[1,.94],orb:.5},{t:1.3,k:'both',az:-.5,el:.05,d:[.98,.94],orb:-.3},{t:2.02,k:'both',az:.35,el:.02,d:[1,.95]},{t:2.6,k:'both',az:.7,el:.1,d:[1.02,1.08]}],
      ev:[[0,()=>{c.run(.36,rn+.8);sfx('dash')}],[.36,()=>c.pose('flight',1.65,{from:.1,to:2.2})],wr(.42,.24,4,.06,1,.42),wr(.88,.46,5,.07,-1,.42),wr(1.34,.67,4,.06,1,.4),
        [1.8,()=>{c.pose('faerial',.8,{from:0});c.run(.8,rn+.4,0,{hop:H*.45,pose:0});sfx('heroatk');sfx('jump')}],[2.12,()=>{cut(C.x,C.y,C.z,-.62,H*1.05,1.1,0xb0a0ff,0x6a50ff,.8);sfx('slash');sfx('ink',{rate:.7});c.hit(1.4,'hitC');shake(.7)}],
        [2.3,()=>{cut(C.x,C.y,C.z,.62,H*1.05,1.1,0xb0a0ff,0x6a50ff,.7);sfx('slash');c.hit(1.4,0);VX.splash(C.x,C.y,C.z,0x4a38d8,0x120c48,2.6)}],[2.6,()=>{c.face('away');c.pose('Idle_Combat',0,{loop:1,fade:.2})}],
        [2.72,()=>{for(const r of rs)fadeRib(r,.35);const top=b.y+H;c.boom({white:.3,debris:0,life:2.9,r:.5,fly:p=>{const d=(top-p[1])/H,x=p[0]-b.x,z=p[2]-b.z,l=hyp(x,z)||1,v=rnd(2,7);return [x/l*v,rnd(1,6),z/l*v,Math.max(0,d)*.3+rnd(0,.08)]},cloud:{g:7,drag:1.1,mix:0,cols:[0xffffff,0xc8b8ff,0x8a70ff,0xf0e4c8],size:c.f?.5:.37,spin:4}});sfx('ink');VX.splash(C.x,C.y,C.z,0x5a48f0,0x120c48,3.4)}]],
      each(t){for(const r of rs)if(r.on&&!r.life){const k=span(t,r.t1,r.t1+r.T);r.u.b.value=Math.max(.001,k*1.1);r.m.rotation.y=c.F.ax+(t-r.t1)*.25;if(k<1){const h=c.tip();VX.puff(VX.FIRE,h.x,h.y,h.z,{v:[rnd(-1,1),rnd(0,2),rnd(-1,1)],life:.4,s0:.3,s1:.1,c0:0x3a2cc0,c1:0x120c48,solid:true,g:6})}}
        if(t>.8&&t<2.72){c.glow(span(t,1.4,2.6)*1.5,0x6a50ff);VX.flash(C.x+2,C.y,C.z,0x8a70ff,80,.2)}}}},

  // дауыс зорайтқыш: дем алып, үш рет айқайлайды; сөзі жалмауызды әріпке ұшырады
  voice(c){const {b,C,H,R,rn}=c;let wd=null;const cry=(k,col)=>{const p=c.tip(),h=c.h,q=face(h,b),dx=sin(q),dz=cos(q),d=hyp(b.x-p.x,b.z-p.z);sfx('horn',{rate:1.1-k*.22});sfx('heroatk');shake(.3+k*.35);
      for(let i=0;i<3+k;i++)VX.arc(1,p.x+dx*i*.7,p.y+i*.12*H/6,p.z+dz*i*.7,q,{v:d*2.6-i*1.6,life:.5,r0:.4+i*.15,r1:(2+k*1.1)*(c.f?1.6:1.15),tilt:PI/2,c0:0xffffff,c1:col});
      for(let i=0;i<10+k*5;i++){const a=q+rnd(-.45,.45),v=rnd(9,18);VX.letter(p.x+dx*.5,p.y+rnd(-.2,.4),p.z+dz*.5,sin(a)*v,rnd(-.5,3.5),cos(a)*v,rnd(.3,.5),col)}};
    const hit=(k,col)=>{c.hit(.8+k*.4,'hitC');c.move(.25,0,-.6-k*.3);VX.shock(b.x,b.z,R+4+k*2,0xffffff,col,.5);VX.flash(C.x,C.y,C.z,col,120,.3);VX.dust(b.x,b.z,8,6)};
    return {nm:'Good bye!',c0:0xe0f8ff,c1:0xff5a7a,tint:0x1c0a1c,T:3.7,boom:2.72,slow:[[1.75,2.2,.45]],
      shots:[{t:0,k:'both',az:.8,el:.06,d:[.98,.94]},{t:.92,k:'both',az:-.45,el:.05,d:[.96,.92]},{t:1.7,k:'hero',az:2.55,el:.02,d:[1.4,1.05]},{t:2.2,k:'both',az:.7,el:.08,d:[1,1.04]}],
      ev:[[0,()=>{c.run(.26,rn+2.6);sfx('dash')}],[.26,()=>{c.pose('scast',.6,{from:.2,to:1});c.h.actor.aim=.5}],[.5,()=>cry(0,0x40c8ff)],[.74,()=>hit(0,0x40c8ff)],[.95,()=>{c.pose('scast',.6,{from:.2,to:1});c.h.actor.aim=.5}],[1.18,()=>cry(1,0xffc040)],[1.42,()=>hit(1,0xffc040)],
        [1.66,()=>{c.pose('fcharge',.6,{to:.8,fade:.16});sfx('wind',{rate:1.3,vol:.7})}],[2.16,()=>{c.pose('scast',.5,{from:.5,to:.95,fade:.05});c.h.actor.aim=1}],
        [2.24,()=>{cry(2,0xff4a6a);wd=word('BYE!','#d81f3f');sfx('horn',{rate:.6});white(.3);const h=c.h;VX.dust(h.x,h.z,12,7)}],[2.52,()=>{c.hit(2,'knock');c.want({wild:1,rear:1});c.move(.3,1.2,-3);shake(1.1);FX.hitstop=.08;sfx('stomp');for(let i=0;i<6;i++)VX.metalHit(...c.on().toArray(),0xff6a9a)}],
        [2.72,()=>{if(wd)wd.visible=false;const a=c.F.ax;c.boom({force:.9,cloud:{cols:[0xffffff,0xff5a7a,0x4a8aff],mix:.03,g:7,drag:1.4,size:c.f?.55:.42},fly:p=>{const v=rnd(4,17);return [-sin(a)*v+rnd(-6,6),rnd(1,10),-cos(a)*v+rnd(-6,6),rnd(0,.05)]}})}],[2.95,()=>c.pose('cheer',0,{loop:1,fade:.25})]],
      each(t){if(t>1.68&&t<2.2){const p=c.tip(),k=span(t,1.68,2.2);for(let i=0;i<4;i++){const q=rnd(0,6.28),r=rnd(1.8,3.4);VX.puff(VX.SPARK,p.x+sin(q)*r,p.y+rnd(-1.4,1.6),p.z+cos(q)*r,{v:[-sin(q)*11,0,-cos(q)*11],life:.24,s0:.18,s1:.04,c0:0xffffff,c1:0xff8aa8})}VX.puff(VX.GLOW,p.x,p.y,p.z,{life:.08,s0:.4+k*1.6,s1:.3,c0:0xff6a8a})}
        if(wd&&t<2.72){const k=span(t,2.24,2.56),p=c.tip(),s=lerp(.6,H*.42,k);wd.position.set(lerp(p.x,b.x+sin(c.F.ax)*(R+.5),k),lerp(p.y,C.y,k),lerp(p.z,b.z+cos(c.F.ax)*(R+.5),k));wd.quaternion.copy(camera.quaternion);wd.rotateZ(sin(t*50)*.05);wd.scale.setScalar(s)}
        if(t>2.5&&t<2.72)c.glow(1.6,0xff4a6a)}}},

  // төреші балғасы: аспаннан алып алтын балға үкім шығарады
  gavel(c){const {b,C,H,R,rn}=c;let g,rk=[];const S=H*(c.f?.95:1.05);
    return {nm:'Үкім шықты',c0:0xfff0c0,c1:0xffb030,tint:0x20140a,T:3.6,boom:2.4,slow:[[1.45,1.95,.55],[2.14,2.37,.4]],
      shots:[{t:0,k:'hero',az:-2.3,el:.05,d:[1.5,1.25]},{t:.42,k:'both',az:1.05,el:.1,d:[1,.96],orb:.2},{t:1.2,k:'both',az:.95,el:.02,d:[1.05,1],top:2.1},{t:2.3,k:'both',az:.9,el:.18,d:[1.15,1.2],orb:.3}],
      ev:[[0,()=>{c.run(.42,rn+.6);sfx('dash')}],[.42,()=>{c.pose('h3',.55,{to:1});sfx('swing3',{rate:.7})}],[.68,()=>{c.hit(1.4,'kneel');c.want({stun:1});c.F.h*=.8;sfx('gavel',{vol:.7});VX.shock(b.x,b.z,6,0xfff0c0,0xffa030,.4);VX.dust(b.x,b.z,10,5);shake(.5)}],
        [1.0,()=>{c.pose('backflip',.5);c.run(.5,rn+4,0,{hop:1.8,pose:0});sfx('jump')}],[1.25,()=>{g=ghost('gavel',S,0xffffff,0xffb428);sfx('magic',{rate:.6});for(let i=0;i<3;i++)rk.push(1);beam(b.x,b.z,R*1.6,H*3,0xfff4d0,0xffb030,1.7)}],[1.55,()=>{c.pose('hraise',.55,{to:.62})}],
        [2.12,()=>{c.pose('fpound',.42,{from:.3,to:.95});sfx('heroatk');sfx('swing3',{rate:.55})}],
        [2.4,()=>{c.scale(1.25,.12);c.boom({force:1,r:.55,white:.7,cloud:{cols:[0xffffff,0xffd060,0xffa020],mix:.05,g:9,spin:5,size:c.f?.5:.42}});FX.hitstop=.14;sfx('gavel');sfx('stomp');shake(1.6);for(let i=0;i<3;i++)VX.shock(b.x,b.z,7+i*5,0xffffff,0xffa030,.45+i*.18,.1+i*.05);VX.dust(b.x,b.z,20,13,0xd8b98a,1.3);PH.debris(b.x,.5,b.z,14,['chunk'],[0x9a866a,0x7a6a54],0,0,8,10)}],[2.75,()=>c.pose('ffold',0,{loop:1,fade:.3})]],
      each(t){if(t>1.25&&t<2.4){for(let i=0;i<3;i++){const q=rnd(0,6.28),r=R+1.4+i*.8;VX.puff(VX.GLOW,b.x+sin(q)*r,.2,b.z+cos(q)*r,{v:[0,rnd(3,7),0],life:.5,s0:.4,s1:.05,c0:0xfff0b0,c1:0xff9a20})}VX.flash(C.x,C.y+3,C.z,0xffc050,120,.2);c.glow(span(t,1.4,2.4)*1.2,0xffb030)}
        if(!g)return;const a=c.F.ax,up=out(span(t,1.25,1.75)),d=span(t,2.1,2.4)**2,o=span(t,2.95,3.3),L=S*.42;ghostU.k.value=Math.min(up*1.3,1)*(1-o);if(o>=1){g.visible=false;return}
        // сабы артта, басы жалмауыздың үстінде: доғамен түседі
        const ang=lerp(.7+.35*span(t,1.7,2.1),-.02,d),py=lerp(H*1.35,.35,d);g.position.set(b.x+sin(a)*L*2.1,py*.62+H*.05,b.z+cos(a)*L*2.1);g.rotation.set(-ang,a+PI,0);const z=S*(.6+.4*up);g.scale.set(z*1.35,z*1.35,z)}}}
};

/* ==================== бірлескен ойын: кідіріссіз, камерасыз қысқа түрі ==================== */
export function coop(game,b,dt){ // bosses.js dying(): денесі күйіп жатқанда қарудың стихиясы қосылады
  G=game;const t0=b.deadT-dt,t=b.deadT,at=s=>t0<s&&t>=s,id=WEAPONS[G.arm]?G.arm:'sabre',H=b.height,[c0,c1]=TONE[id],y=H*.4;
  if(at(.12)){glyphs(id,GLYPH[id]);for(let i=0;i<3;i++)cut(b.x,y,b.z,i*1.05+.4,H*.9,.7,0xffffff,c1,.6);sfx('slash',{x:b.x,z:b.z})}
  if(at(.55)){beam(b.x,b.z,b.radius*1.5,H*2.2,c0,c1,1.1);VX.shock(b.x,b.z,H*1.3,0xffffff,c1,.7);if(id==='tesla')VX.strike(b.x,y,b.z);if(id==='gavel')sfx('gavel',{x:b.x,z:b.z})}
  if(at(1.35))cloud(surface(b.actor.root,CN*.8|0),{cols:[c0,c1],size:b.index===4?.42:.32,x:b.x,z:b.z,life:1.9,up:5,swirl:2,drag:1.4,mix:.15,fly:()=>[rnd(-2.5,2.5),rnd(1,4),rnd(-2.5,2.5),rnd(0,.7)]});
}
const TONE={sabre:[0xfff2b8,0x3fe0d8],spear:[0xfff0b0,0xffb028],rifle:[0xc8ffff,0x28d8ff],tesla:[0xd8e8ff,0x4a80ff],poison:[0xe4ffc0,0x6ae838],vine:[0xffd0e4,0xff6aa8],earth:[0xffd890,0xff6a1a],blade:[0xfff0a0,0x30d0f0],stars:[0xfff0a8,0xffa020],quill:[0xd8d0ff,0x7a60ff],voice:[0xe0f8ff,0xff5a7a],gavel:[0xfff0c0,0xffb030]};

/* ==================== моб: топтың соңғысы не әр 5-6-шы ауыр соққы ==================== */
let MB=null,mobT=-99,heavyN=0,need=5,zoom=1,lastKind=-1;
const GAP=12;   // екі аяқтаудың арасы (с)
function endMob(){if(MB){MB.e.actor.root.visible=false;MB=null}}
export const mobZoom=dt=>{const to=MB&&!soft?.8:1;return zoom+=(to-zoom)*(1-Math.exp(-dt*(to<1?9:4)))};
// fight.js hurtEnemy: true — жаудың өлімін осы файл көрсетеді
export function mob(game,e,fx,fz,heavy,dot,force=-1){
  G=game;const h=G.hero,L=G.level;if(window.EDU||G.coop||dot||e.group<0||L.arena||h.dead||G.fat||MB||G.mode!=='run')return false;
  if(heavy||!(WEAPONS[G.arm]||WEAPONS.sabre).steps.some(s=>s.heavy))heavyN++;
  const lastOne=!L.enemies.some(o=>o!==e&&o.group===e.group&&o.state!=='dead'),d=hyp(e.x-h.x,e.z-h.z);
  if(force<0&&(!lastOne&&heavyN<need||G.t-mobT<GAP||d>13))return false;
  heavyN=0;need=5+(Math.random()*2|0);mobT=G.t;const id=WEAPONS[G.arm]?G.arm:'sabre';glyphs(id,GLYPH[id]);
  let k=force;if(k<0)do k=Math.random()*6|0;while(k===lastKind);lastKind=k;
  if(!fx&&!fz){const l=d||1;fx=(e.x-h.x)/l;fz=(e.z-h.z)/l}
  MB=e.fat={e,k,t:0,real:0,D:[.85,.95,1,.95,.9,1.05][k],T:[.4,.52,.5,.5,.48,.52][k],fx,fz,c:TONE[id],s:e.k.scale,done:false,id};e.vx=e.vz=e.vy=0;e.y=Math.max(0,e.y);e.tilt=0;
  // қалғандары осы сәтте ұрмайды
  h.inv=Math.max(h.inv,MB.D+.25);for(const o of L.enemies)if(o!==e&&o.state!=='dead'&&o.state!=='hidden'){o.cool=Math.max(o.cool,1);if(o.state==='windup'){o.state='chase';o.t=0;dropMark(o)}}
  e.actor.play(k===1||k===3?'fair':'Hit_B',{once:k!==1&&k!==3,restart:true,speed:k===1||k===3?1.6:.9,fade:.05});e.actor.flash=.08;
  const y=1.1*MB.s,[c0,c1]=MB.c,p=[e.x,e.y+y,e.z];sfx('slash',{x:e.x,z:e.z});shake(.3);
  if(k===0){cut(...p,.7,2.6*MB.s,.34,0xffffff,c1,.5);sfx('swing3')}
  else if(k===1){sfx('swing3',{rate:1.1});VX.shock(e.x,e.z,2.4,c0,c1,.35);VX.dust(e.x,e.z,7,4)}
  else if(k===2){sfx('magic');beam(e.x,e.z,1.1*MB.s,5,c0,c1,.8,.4)}
  else if(k===3){sfx('wind',{vol:.7});MB.w=VX.whirl(e.x,e.z,1.7*MB.s,.75,3.4*MB.s)}
  else if(k===4){sfx('magic',{rate:.6})}
  else{sfx('heal',{rate:1.2,vol:.7});beam(e.x,e.z,1.25*MB.s,14,c0,c1,1.1,.42)}
  return true;
}
// updateEnemies ішінен: аяқталып жатқан жаудың қозғалысы
export function mobStep(e,dt){
  const m=e.fat;m.t+=dt;const t=m.t,u=clamp(t/m.T,0,1),r=e.actor.root;if(m.done)return;
  if(m.k===0){e.x+=m.fx*dt*.6;e.z+=m.fz*dt*.6;e.tilt=-.12*u}
  else if(m.k===1){const k=t/m.T;e.y=k<.68?3.3*out(k/.68):3.3*(1-((k-.68)/.32)**2);e.dir+=dt*(k<.68?9:3);e.tilt=k<.68?-1.1*k:-1.45;e.x+=m.fx*dt*1.8;e.z+=m.fz*dt*1.8}
  else if(m.k===2){e.y=.7*ease(u);e.dir+=dt*3*u}
  else if(m.k===3){e.y=1.5*ease(u);e.dir+=dt*(6+u*34);r.scale.set(1-u*.3,1+u*.18,1-u*.3)}
  else if(m.k===4){const s=u<.55?1+.12*ease(u/.55):Math.max(.04,1.12*(1-inn((u-.55)/.45)));r.scale.setScalar(s);e.y=(1-Math.min(1,s))*1.1*m.s;e.dir+=dt*u*12}
  else{e.y=2.3*ease(u);e.tilt=-.35*u;e.dir+=dt*1.5}
  if(t>=m.T)burstMob(m);
}
function burstMob(m){
  const e=m.e,a=e.actor,[c0,c1]=m.c,s=m.s,y=e.y+1.1*s,n=lowEnd?170:300;m.done=true;
  // жинақталған денеден нүкте алу үшін өлшемін қалпына келтіреміз
  if(m.k===4){a.root.scale.setScalar(.35)}a.root.position.set(e.x,e.y,e.z);const p=surface(a.root,n);a.root.visible=false;a.root.scale.setScalar(1);
  const rad=(v0,v1,up)=>q=>{const x=q[0]-e.x,Y=q[1]-y,z=q[2]-e.z,l=hyp(x,Y,z)||1,v=rnd(v0,v1);return [x/l*v+m.fx*2,Y/l*v+up,z/l*v+m.fz*2,rnd(0,.05)]},base={cols:[c0,c1],size:.17*s,x:e.x,z:e.z,life:1.1,mix:.35};
  if(m.k===0){cut(e.x,y,e.z,-.7,3*s,.42,0xffffff,c1,.35);cut(e.x,y,e.z,.7,3*s,.42,0xffffff,c0,.3);cloud(p,{...base,fly:rad(3,9,2),g:9,spin:9});sfx('slash')}
  else if(m.k===1){VX.shock(e.x,e.z,4.6*s,0xffffff,c1,.5);VX.shock(e.x,e.z,2.8*s,c0,c1,.35);VX.dust(e.x,e.z,14,7);PH.debris(e.x,.3,e.z,8,['chunk'],[0x8a7058,0x6a5848],0,0,5,7);PH.blast(e.x,e.z,3.5,6,1.5);cloud(p,{...base,fly:rad(4,9,5),g:16,drag:1.2});sfx('stomp',{x:e.x,z:e.z});sfx('rock',{x:e.x,z:e.z,vol:.6});shake(.7)}
  else if(m.k===2){cloud(p,{...base,size:.25*s,mix:.05,life:1.6,up:5,swirl:3,drag:1.8,solid:.65,fly:()=>[rnd(-1.6,1.6),rnd(.4,2),rnd(-1.6,1.6),rnd(.05,.32)]});sfx('star')}
  else if(m.k===3){m.w?.end();VX.windBurst(e.x,e.z);cloud(p,{...base,fly:q=>{const a=rnd(0,6.28),v=rnd(5,12);return [sin(a)*v,rnd(-1,3),cos(a)*v,0]},g:7,spin:10});PH.debris(e.x,y,e.z,7,['bone','chunk'],[c1,c0],0,0,7,4);sfx('break',{x:e.x,z:e.z})}
  else if(m.k===4){VX.boom(e.x,y,e.z,1.9*s,c0,c1,.45);VX.shock(e.x,e.z,4.4*s,0xffffff,c1,.45,.8);for(let i=0;i<5;i++)cut(e.x,y,e.z,i*.63,2.6*s,.2,0xffffff,c1,.3);cloud(p,{...base,fly:rad(7,14,1),spin:9});PH.blast(e.x,e.z,3.5,6,1);sfx('fireHit',{x:e.x,z:e.z,rate:1.2})}
  else{cloud(p,{...base,size:.2*s,mix:.1,life:1.6,up:9,swirl:1.5,drag:1.2,solid:.55,fly:q=>[rnd(-.5,.5),rnd(1.5,4),rnd(-.5,.5),Math.max(0,(e.y+2*s-q[1])*.12)+rnd(0,.08)]});sfx('heal',{x:e.x,z:e.z,rate:1.5})}
  VX.flash(e.x,y,e.z,c1,110,.4);FX.hitstop=.05;shake(.35);VX.puff(VX.GLOW,e.x,y,e.z,{life:.2,s0:3.2*s,s1:1,c0:c0});sfx('mobdie',{x:e.x,z:e.z});
}
function mobFx(dt){
  const m=MB,e=m.e;m.real+=dt/Math.max(.2,slow(G,1));if(m.real>=m.D){MB=null;return}
  if(m.done||e.gone)return;const u=clamp(m.t/m.T,0,1),y=e.y+1.1*m.s,[c0,c1]=m.c;
  if(m.k===2||m.k===5||m.k===4){for(const q of e.actor.mats)q.emissive.set(c1).multiplyScalar(u*.9);if(Math.random()<.6){const q=rnd(0,6.28),r=m.k===4?2.4:.8;VX.puff(VX.SPARK,e.x+sin(q)*r,y+rnd(-.8,.8),e.z+cos(q)*r,{v:m.k===4?[-sin(q)*9,0,-cos(q)*9]:[0,rnd(2,5),0],life:.25,s0:.16,s1:.04,c0:0xffffff,c1})}}
  if(m.k===0&&u>.35&&!m.x){m.x=1;cut(e.x,y,e.z,-.7,2.6*m.s,.34,0xffffff,m.c[0],.4);sfx('swing2')}
  VX.flash(e.x,y,e.z,c1,40*u,.15);
}
Object.assign(window,{__fat:{he:hurtEnemy,ENDS,mob,begin,stop,get mb(){return MB},kill(g,e,k){if(e){e.hp=0;e.t=0;mob(g,e,0,-1,true,false,k);e.state='dead'}else __hb(g,9,true)}}});   // тексеру үшін (fat_look.py)
