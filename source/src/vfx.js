// vfx.js: сиқыр мен соққы эффектілері — бәрі тұрақты пулдан, шейдермен салынады
import {THREE,rnd,clamp,scene,lowEnd,renderer,camera} from './core.js';
const NOISE=`float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return ns(p)*.6+ns(p*2.1+7.)*.3+ns(p*4.3+3.)*.1;}`;
const time={value:0};
// алдын ала көбейтілген мөлдірлік: жарқыл да, түтін де бір шақырумен салынады
const BLEND={transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendEquation:THREE.AddEquation};
const rgb=c=>[(c>>16&255)/255,(c>>8&255)/255,(c&255)/255];
const put=(m,o)=>{m.frustumCulled=false;m.renderOrder=o;m.castShadow=m.receiveShadow=false;scene.add(m);return m};
function quadGeo(){const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);g.instanceCount=0;return g}
const attr=(g,name,n,k)=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(n*k),k);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(name,a);return a};

/* ---------- бөлшектер: GLOW жарық, FIRE от пен түтін, SPARK ұшқын, GLYPH+n латын әрпі ---------- */
export const GLOW=0,FIRE=1,SPARK=2,GLYPH=3,LETTERS='ABCDEFGHKLMNRSTY';
const atlas=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');g.font='800 50px system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff';[...LETTERS].forEach((l,i)=>g.fillText(l,i%4*64+32,(i>>2)*64+34));const t=new THREE.CanvasTexture(c);t.generateMipmaps=false;t.minFilter=THREE.LinearFilter;return t})();
const MAX=lowEnd?300:520, P=[];
for(let i=0;i<MAX;i++)P.push({life:0});
const pg=quadGeo(), aPos=attr(pg,'aPos',MAX,4), aCol=attr(pg,'aCol',MAX,4), aVel=attr(pg,'aVel',MAX,4), aMisc=attr(pg,'aMisc',MAX,2);
put(new THREE.Mesh(pg,new THREE.ShaderMaterial({...BLEND,uniforms:{atlas:{value:atlas}},
  vertexShader:`attribute vec4 aPos,aCol,aVel;attribute vec2 aMisc;varying vec2 u;varying vec4 c;varying vec3 m;
  void main(){u=position.xy;c=aCol;m=vec3(aMisc,aVel.w);vec4 v=viewMatrix*vec4(aPos.xyz,1.);vec2 o;
    if(aMisc.x>1.5&&aMisc.x<2.5){vec2 d=(viewMatrix*vec4(aVel.xyz,0.)).xy;float l=length(d);d=l>.01?d/l:vec2(0,1);o=d*u.x*aPos.w*(1.+l*.16)+vec2(-d.y,d.x)*u.y*aPos.w*.22;}
    else{float a=aMisc.y,s=sin(a),k=cos(a);o=vec2(u.x*k-u.y*s,u.x*s+u.y*k)*aPos.w;}
    v.xy+=o;gl_Position=projectionMatrix*v;
    // тереңдігін көзге жақындатамыз: жарық жерге қиылып тұрмайды
    v.z=min(v.z+aPos.w*.9,-.4);vec4 q=projectionMatrix*v;gl_Position.z=q.z/q.w*gl_Position.w;}`,
  fragmentShader:NOISE+`uniform sampler2D atlas;varying vec2 u;varying vec4 c;varying vec3 m;
  void main(){float d=length(u),a;
    if(m.x<.5)a=pow(max(0.,1.-d),2.2);
    else if(m.x<1.5){float n=fb(u*1.6+m.y*3.+vec2(0.,m.z));a=smoothstep(1.,.25,d+n*.75-.2)*smoothstep(0.,.45,n+.35-m.z*.4);}
    else if(m.x<2.5)a=(1.-abs(u.y))*pow(max(0.,1.-abs(u.x)),.7);
    else{float i=floor(m.x-2.5);a=texture2D(atlas,(vec2(mod(i,4.),3.-floor(i/4.))+u*.5+.5)*.25).a;}
    a*=min(1.,abs(c.a));if(a<.004)discard;gl_FragColor=vec4(c.rgb*a,c.a<0.?a:0.);}`})),12);
let pn=0;
// o: x,y,z, v:[vx,vy,vz], s0→s1 өлшемі, c0→c1 түсі, a мөлдірлігі, solid — түтін (жарық емес), g ауырлық, drag кедергі
export function puff(type,x,y,z,o={}){
  const p=P[pn=(pn+1)%MAX],v=o.v||[0,0,0];p.type=type;p.x=x;p.y=y;p.z=z;p.vx=v[0];p.vy=v[1];p.vz=v[2];
  p.life=p.max=o.life||.4;p.s0=o.s0??.4;p.s1=o.s1??p.s0;p.a=o.a??1;p.solid=!!o.solid;p.g=o.g||0;p.drag=o.drag||0;p.rot=type>2?rnd(-.35,.35):rnd(0,6.28);p.spin=type>2?rnd(-.5,.5):rnd(-2,2);
  const a=rgb(o.c0??0xffffff),b=o.c1===undefined?a:rgb(o.c1);p.r0=a[0];p.g0=a[1];p.b0=a[2];p.r1=b[0];p.g1=b[1];p.b1=b[2];return p;
}
function sparks(x,y,z,n,c0,c1,fx,fy,fz,spread,speed,size=.16,g=16){
  for(let i=0;i<n;i++){const s=speed*rnd(.4,1.15);puff(SPARK,x,y,z,{v:[(fx+rnd(-spread,spread))*s,(fy+rnd(-spread,spread))*s,(fz+rnd(-spread,spread))*s],life:rnd(.18,.42),s0:size*rnd(.7,1.4),s1:.02,c0,c1,g,drag:2.5})}
}
export {sparks};
export function dust(x,z,n=8,speed=3,c=0xc9ad84,size=.7){for(let i=0;i<n;i++){const q=rnd(0,6.28),s=speed*rnd(.5,1);puff(FIRE,x+Math.sin(q)*.3,.25,z+Math.cos(q)*.3,{v:[Math.sin(q)*s,rnd(.4,1.4),Math.cos(q)*s],life:rnd(.45,.9),s0:size*.5,s1:size*1.7,c0:c,a:.42,solid:true,drag:3.5})}}
function drawPuffs(dt){
  let n=0;
  for(const p of P){if(p.life<=0)continue;p.life-=dt;if(p.life<=0)continue;
    const d=Math.exp(-p.drag*dt);p.vx*=d;p.vz*=d;p.vy=p.vy*d-p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
    if(p.y<.04&&p.vy<0){p.y=.04;p.vy*=-.35}
    const t=1-p.life/p.max,i4=n*4,e=1-(1-t)*(1-t);
    aPos.array[i4]=p.x;aPos.array[i4+1]=p.y;aPos.array[i4+2]=p.z;aPos.array[i4+3]=p.s0+(p.s1-p.s0)*e;
    const a=p.a*(t<.1?t*10*.5+.5:Math.min(1,(1-t)*1.6));
    aCol.array[i4]=p.r0+(p.r1-p.r0)*t;aCol.array[i4+1]=p.g0+(p.g1-p.g0)*t;aCol.array[i4+2]=p.b0+(p.b1-p.b0)*t;aCol.array[i4+3]=p.solid?-a:a;
    aVel.array[i4]=p.vx;aVel.array[i4+1]=p.vy;aVel.array[i4+2]=p.vz;aVel.array[i4+3]=t;
    aMisc.array[n*2]=p.type;aMisc.array[n*2+1]=p.rot+p.spin*t;n++}
  pg.instanceCount=n;
  for(const [a,k] of [[aPos,4],[aCol,4],[aVel,4],[aMisc,2]]){a.clearUpdateRanges();a.addUpdateRange(0,n*k);a.needsUpdate=true}
}

/* ---------- жарылыс қабығы, жердегі сақина, жарық ---------- */
const uni=()=>({t:{value:0},time,c0:{value:new THREE.Vector3(1,1,1)},c1:{value:new THREE.Vector3(1,1,1)},k:{value:0}});
function pool(n,geo,vs,fs,order,side=THREE.DoubleSide){return Array.from({length:n},()=>{const m=put(new THREE.Mesh(geo,new THREE.ShaderMaterial({...BLEND,side,uniforms:uni(),vertexShader:vs,fragmentShader:fs})),order);m.visible=false;return {m,u:m.material.uniforms,t:0,life:0}})}
const booms=pool(4,new THREE.IcosahedronGeometry(1,4),
  NOISE+`uniform float t,time;varying vec3 p;varying float f;void main(){p=position;float n=fb(position.xy*2.+position.z*1.7+time*1.5);vec3 q=position*(1.+(n-.5)*.55);vec4 v=modelViewMatrix*vec4(q,1.);f=abs(dot(normalize(normalMatrix*normal),normalize(-v.xyz)));gl_Position=projectionMatrix*v;}`,
  NOISE+`uniform float t,time;uniform vec3 c0,c1;varying vec3 p;varying float f;void main(){float n=fb(p.xy*3.+p.z*2.3-time*.8);float a=smoothstep(t*1.15-.25,t*1.15+.12,n);if(a<.01)discard;
    vec3 c=mix(c0,c1,clamp(t*1.4+(1.-f)*.55-n*.35,0.,1.));c=mix(c,vec3(1.,.97,.85),smoothstep(.45,0.,t)*f*.8);gl_FragColor=vec4(c*a*(1.-t*.55),a*(1.-t)*.55);}`,11,THREE.FrontSide);
const flat=new THREE.PlaneGeometry(2,2);flat.rotateX(-Math.PI/2);
const VUV='varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const rings=pool(12,flat,VUV,NOISE+`uniform float t,time,k;uniform vec3 c0,c1;varying vec2 u;void main(){float d=length(u),a;
    if(k<.5){float w=mix(.32,.06,t);a=smoothstep(t-w,t,d)*smoothstep(t+.035,t,d)*(1.-t)*1.3;a*=.7+.6*ns(vec2(atan(u.y,u.x)*6.,d*4.));gl_FragColor=vec4(mix(c0,c1,t)*a,0.);}
    else if(k>1.5){float n=fb(u*2.6+c1.xy*9.+time*.35),b=ns(u*7.+vec2(0.,-time*1.6)+c1.yx*5.),e=smoothstep(0.,.06,t)*smoothstep(1.,.86,t),s=d+n*.42-.2;
      a=smoothstep(.92,.74,s)*e;float q=smoothstep(.16,.02,abs(s-.76))*e;vec3 g=mix(c0*.35,c0,smoothstep(.35,.7,n))+vec3(.75,1.,.5)*smoothstep(.74,.8,b)*.8;gl_FragColor=vec4(g*a*.75+c0*q*.7,a*.72);}
    else{a=smoothstep(1.,.35,d+fb(u*3.+c0.xy*9.)*.5-.15)*(1.-smoothstep(.6,1.,t))*.62;vec3 g=vec3(1.,.38,.08)*smoothstep(.55,.75,fb(u*5.))*max(0.,1.-t*3.)*a;gl_FragColor=vec4(g,a);}}`,2);
const pick=l=>l.find(o=>!o.life)||l.reduce((a,b)=>b.t/b.life>a.t/a.life?b:a);
function fire(o,x,y,z,r,life,c0,c1,kind=0){o.t=0;o.life=life;o.r=r;o.kind=kind;o.m.visible=true;o.m.position.set(x,y,z);o.u.c0.value.set(...rgb(c0));o.u.c1.value.set(...rgb(c1));o.u.k.value=kind;return o}
export const boom=(x,y,z,r,c0=0xffd24a,c1=0xc02a08,life=.5)=>fire(pick(booms),x,y,z,r,life,c0,c1);
export const shock=(x,z,r,c0=0xffffff,c1=c0,life=.45,y=.09)=>fire(pick(rings),x,y,z,r,life,c0,c1);
const scorch=(x,z,r)=>{const o=fire(pick(rings),x,.045,z,r,3.2,0xffffff,0xffffff,1);o.u.c0.value.set(Math.random(),Math.random(),0)};
export const puddle=(x,z,r,life,c)=>{const o=fire(pick(rings),x,.055,z,r,life,c,c,2);o.u.c1.value.set(Math.random(),Math.random(),0);return o};
// ұшып бара жатқан толқындар: k=0 сия жарты айы, k=1 дыбыс сақинасы. x,z — басы, dir — бағыты, v — жылдамдығы, r0→r1 — өлшемі
const arcs=pool(6,flat,VUV,NOISE+`uniform float t,time,k;uniform vec3 c0,c1;varying vec2 u;void main(){float a;
    if(k<.5){vec2 p=vec2(u.x,-u.y);float n=fb(vec2(u.x*4.,u.y*2.+time*3.)),o=length(p-vec2(0.,-.35)),i=length(p-vec2(0.,-1.2)),w=smoothstep(1.,.72,abs(u.x)),f=smoothstep(1.,.7,t)*smoothstep(0.,.08,t);
      a=smoothstep(1.2,1.16,o)*smoothstep(1.5,1.85,i+(n-.5)*.75)*w*f;float e=smoothstep(1.05,1.19,o)*smoothstep(1.2,1.17,o)*w*f;gl_FragColor=vec4(c0*a+c1*(e*1.1+a*n*.35),a*.95);}
    else{float d=length(u),q=atan(u.y,u.x),z=.86+sin(q*22.+time*30.)*.035;a=(smoothstep(.09,.0,abs(d-z))+smoothstep(.05,0.,abs(d-z*.72))*.55+smoothstep(.9,.2,d)*.06)*(1.-t)*smoothstep(0.,.1,t);gl_FragColor=vec4(mix(c0,c1,t)*a,a*.25);}}`,10);
export function arc(kind,x,y,z,dir,{v=16,life=.5,r0=1,r1=1.7,tilt=0,roll=0,c0=0x1a1450,c1=0x7a6cff}={}){const o=fire(pick(arcs),x,y,z,r0,life,c0,c1,kind);o.r1=r1;o.vx=Math.sin(dir)*v;o.vz=Math.cos(dir)*v;o.m.rotation.set(tilt,dir,roll,'YXZ');return o}
const lamp=new THREE.PointLight(0xffffff,0,17,1.5);scene.add(lamp);let lampT=0,lampMax=1,lampK=0;
export function flash(x,y,z,color,power=90,life=.35){lamp.position.set(x,y,z);lamp.color.set(color);lampK=power*.3;lampT=lampMax=life}

/* ---------- батыр қаруының заттары: тас пен тікен үшкірі, жұлдыз, үшбұрыш, құты. Әр кадрда қайта жазылатын инстанстар ---------- */
const merge=list=>{ // [геометрия, түсі(x,y,z)] тізімін түсі төбелерде тұрған бір торға жинайды
  const g=new THREE.BufferGeometry(),P=[],K=[],q=new THREE.Color();
  for(const [a,col] of list){const p=(a.index?a.toNonIndexed():a).attributes.position;for(let i=0;i<p.count;i++){P.push(p.getX(i),p.getY(i),p.getZ(i));q.set(col(p.getX(i),p.getY(i),p.getZ(i)));K.push(q.r,q.g,q.b)}}
  g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(K,3));g.computeVertexNormals();return g};
const cone=(r,h,seg,x=0,y=0,z=0,rz=0,rx=0)=>{const g=new THREE.ConeGeometry(r,h,seg,2);g.translate(0,h/2,0);g.rotateZ(rz);g.rotateX(rx);g.translate(x,y,z);return g};
function plate(pts,hole,d){const s=new THREE.Shape(pts.map(p=>new THREE.Vector2(...p)));if(hole)s.holes.push(new THREE.Path(hole.map(p=>new THREE.Vector2(...p))));const g=new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:false});g.translate(0,0,-d/2);g.rotateX(-Math.PI/2);return g}
const ngon=(n,r,r2=r)=>Array.from({length:r2===r?n:n*2},(_,i)=>{const q=i/(r2===r?n:n*2)*6.2832,k=r2!==r&&i%2?r2:r;return [Math.sin(q)*k,Math.cos(q)*k]});
const rockCol=(x,y)=>y>1.35?0xd8c49a:y>.7?0xa88a66:0x6e5846, vineCol=(x,y)=>y>1.5?0xf0e6a0:y>.8?0x7ab838:0x2f6e28;
const bend=g=>{const p=g.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i);p.setX(i,p.getX(i)+y*y*.22)}return g};
const SHAPE={
  spike:[72,true,()=>merge([[cone(.42,2,5),rockCol],[cone(.26,1.15,5,.36,0,.1,-.35),rockCol],[cone(.24,.95,4,-.3,0,-.16,.42),rockCol]])],
  thorn:[72,true,()=>merge([[bend(cone(.2,1.9,6)),vineCol],[cone(.07,.45,4,.1,.55,0,1.1),()=>0xf0e6a0],[cone(.07,.4,4,.28,.95,.05,-1.3),()=>0xf0e6a0],[bend(cone(.13,1.2,5,-.28,0,.2,.5)),vineCol],[cone(.32,.12,6,.1,.3,.25,.9,.5),()=>0x4f9a34]])],
  star:[24,false,()=>merge([[plate(ngon(5,.34,.14),null,.07),(x,y,z)=>Math.hypot(x,z)<.2?0xffe070:y>0?0xffa81c:0xc86408]])],
  blade:[2,false,()=>merge([[plate(ngon(3,.95),ngon(3,.5).reverse(),.09),(x,y,z)=>Math.hypot(x,z)>.6?0xe8ffff:y>0?0x38d0ea:0x1a7ab0]])],
  flask:[4,true,()=>merge([[new THREE.IcosahedronGeometry(.24,1),(x,y)=>y>.08?0xd8ffe0:0x58e030],[new THREE.CylinderGeometry(.07,.09,.2,7).translate(0,.28,0),()=>0xd8ffe0],[new THREE.CylinderGeometry(.09,.08,.08,7).translate(0,.4,0),()=>0x8a5a34]])]};
const SM=new THREE.Matrix4(),SQ=new THREE.Quaternion(),SE=new THREE.Euler(0,0,0,'YXZ'),SP=new THREE.Vector3(),SS=new THREE.Vector3();
for(const k in SHAPE){const [n,lit,geo]=SHAPE[k],m=new THREE.InstancedMesh(geo(),lit?new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true}):new THREE.MeshBasicMaterial({vertexColors:true}),n);m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.frustumCulled=false;m.count=0;m.visible=false;scene.add(m);SHAPE[k]=m}
export function beginShapes(){for(const k in SHAPE)SHAPE[k].count=0}
export function shape(kind,x,y,z,ry=0,rx=0,rz=0,s=1,sy=s){const m=SHAPE[kind];if(m.count>=m.instanceMatrix.count)return;m.setMatrixAt(m.count++,SM.compose(SP.set(x,y,z),SQ.setFromEuler(SE.set(rx,ry,rz)),SS.set(s,sy,s)))}
function endShapes(){for(const k in SHAPE){const m=SHAPE[k];if(m.visible=m.count>0){m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,m.count*16);m.instanceMatrix.needsUpdate=true}}}

/* ---------- найзағай: сынық сызықтар бір сеткада ---------- */
const SEG=260,lg=quadGeo(),lA=attr(lg,'aA',SEG,4),lB=attr(lg,'aB',SEG,4);
put(new THREE.Mesh(lg,new THREE.ShaderMaterial({...BLEND,
  vertexShader:`attribute vec4 aA,aB;varying vec2 u;varying float a;void main(){u=position.xy;a=aB.w;vec4 p=viewMatrix*vec4(aA.xyz,1.),q=viewMatrix*vec4(aB.xyz,1.);
    vec2 d=q.xy-p.xy;d=length(d)>.001?normalize(d):vec2(0,1);vec4 v=mix(p,q,u.x*.5+.5);v.xy+=d*u.x*aA.w*.3+vec2(-d.y,d.x)*u.y*aA.w;gl_Position=projectionMatrix*v;}`,
  fragmentShader:`varying vec2 u;varying float a;void main(){float d=abs(u.y),c=smoothstep(.22,.06,d),g=pow(1.-d,2.6);gl_FragColor=vec4((vec3(.35,.6,1.)*g*.9+vec3(1.)*c)*a,0.);}`})),13);
const bolts=[];let ln=0;
function seg(x0,y0,z0,x1,y1,z1,w,a){if(ln>=SEG)return;const i=ln++*4;lA.array.set([x0,y0,z0,w],i);lB.array.set([x1,y1,z1,a],i)}
function jag(x0,y0,z0,x1,y1,z1,n,amp,w,a,branch){
  let px=x0,py=y0,pz=z0;
  for(let i=1;i<=n;i++){const t=i/n,j=i===n?0:amp*Math.min(1,(1-t)*3);const x=x0+(x1-x0)*t+rnd(-j,j),y=y0+(y1-y0)*t+rnd(-j,j)*.5,z=z0+(z1-z0)*t+rnd(-j,j);
    seg(px,py,pz,x,y,z,w,a);if(branch&&Math.random()<.42&&i<n){const q=rnd(0,6.28),l=rnd(1.4,3.4);jag(x,y,z,x+Math.sin(q)*l,Math.max(.1,y-rnd(.6,2.6)),z+Math.cos(q)*l,4,.35,w*.45,a*.7,false)}px=x;py=y;pz=z}
}
export function lightning(x0,y0,z0,x1,y1,z1,{life=.38,w=.3,n=12,amp=.8,branch=true}={}){bolts.push({x0,y0,z0,x1,y1,z1,life,max:life,w,n,amp,branch})}
let flick=0;
function drawBolts(dt){
  for(let i=bolts.length-1;i>=0;i--)if((bolts[i].life-=dt)<=0)bolts.splice(i,1);
  if(!bolts.length){lg.instanceCount=0;return}
  flick-=dt;if(flick>0)return;flick=.045;ln=0;
  for(const b of bolts){const k=b.life/b.max;jag(b.x0,b.y0,b.z0,b.x1,b.y1,b.z1,b.n,b.amp,b.w*(.5+k*.7),Math.min(1,k*1.7)*rnd(.75,1),b.branch)}
  lg.instanceCount=ln;lA.needsUpdate=lB.needsUpdate=true;
}

/* ---------- ем бағанасы мен шеңбері ---------- */
const cyl=new THREE.CylinderGeometry(1,1,1,32,1,true);cyl.translate(0,.5,0);
const VCYL='varying vec2 u;varying float f;void main(){u=uv;vec4 v=modelViewMatrix*vec4(position,1.);f=abs(dot(normalize(normalMatrix*normal),normalize(-v.xyz)));gl_Position=projectionMatrix*v;}';
const healM=pool(1,cyl,VCYL,NOISE+`uniform float t,time;varying vec2 u;varying float f;void main(){float e=smoothstep(0.,.15,t)*smoothstep(1.,.55,t);
    float s=pow(ns(vec2(u.x*26.,u.y*1.5-time*2.2)),3.)*1.7+.28;float a=pow(1.-u.y,1.5)*s*e*(.35+.65*f);gl_FragColor=vec4(mix(vec3(.35,1.,.55),vec3(1.,1.,.75),s*.4)*a,0.);}`,10)[0];
const healC=pool(1,flat,VUV,`uniform float t,time;varying vec2 u;void main(){float d=length(u),a=atan(u.y,u.x),e=smoothstep(0.,.12,t)*smoothstep(1.,.6,t);
    float r=smoothstep(.035,0.,abs(d-.93))+smoothstep(.02,0.,abs(d-.78))*step(.35,fract((a+time*1.2)*.9549*2.))+smoothstep(.03,0.,abs(d-.5))*step(.5,fract((a-time*1.8)*.9549))+smoothstep(.95,0.,d)*.3;
    r+=smoothstep(.05,0.,abs(d-fract(time*.8)))*.5*(1.-d);gl_FragColor=vec4(vec3(.4,1.,.6)*r*e,0.);}`,3)[0];
let healT=0;
export function heal(){for(const o of [healM,healC]){o.t=0;o.life=1.35;o.m.visible=true}healT=1.35}
export function healAt(x,y,z){healM.m.position.set(x,.02,z);healM.m.scale.set(1.25,7,1.25);healC.m.position.set(x,.08,z);healC.m.scale.setScalar(2.3);
  if(healT>.4&&Math.random()<.75){const q=rnd(0,6.28),r=rnd(.5,1.4);puff(GLOW,x+Math.sin(q)*r,y+.1,z+Math.cos(q)*r,{v:[0,rnd(2,4.5),0],life:rnd(.5,.9),s0:rnd(.12,.3),s1:.03,c0:0xb8ffc8,c1:0x30d070})}}

/* ---------- құйын ---------- */
const funnel=new THREE.CylinderGeometry(1,.4,1,36,14,true);funnel.translate(0,.5,0);
const winds=pool(4,funnel,`uniform float t,time,k;varying vec2 u;varying float f;void main(){u=uv;vec3 p=position;float h=uv.y;p.x+=sin(time*5.+h*5.+k)*.16*h;p.z+=cos(time*4.3+h*4.+k)*.16*h;p.xz=k>9.?normalize(position.xz)*(.82+h*.2+sin(time*6.+h*9.+k)*.05):p.xz*(.75+h*h*.45);vec4 v=modelViewMatrix*vec4(p,1.);f=abs(dot(normalize(normalMatrix*normal),normalize(-v.xyz)));gl_Position=projectionMatrix*v;}`,
  NOISE+`uniform float t,time,k;uniform vec3 c0,c1;varying vec2 u;varying float f;void main(){float w=u.x*6.2832,s=fb(vec2(cos(w),sin(w))*1.4+vec2(u.y*4.-time*(2.6+mod(k,10.)),u.y*2.5+k*5.)+vec2(sin(w-time*7.+u.y*7.))*.55);
    float e=smoothstep(0.,.1,t)*smoothstep(1.,.86,t)*smoothstep(0.,.08,u.y)*smoothstep(1.,.6,u.y);float a=smoothstep(.36,.62,s)*e*(.45+.55*f);gl_FragColor=vec4(mix(c1,c0,smoothstep(.4,.75,s))*a*.9,a*.7);}`,9);
export function whirl(x,z,r,life,h=5.8){const l=winds.filter(o=>!o.life).slice(0,2);if(l.length<2)return null;
  l.forEach((o,i)=>{fire(o,x,.02,z,r,life,0xeafcff,i?0x5fc8c0:0x9ab8c8,i*1.3+(h>5.8?10:0));o.m.scale.set(r*(i?h>5.8?.88:.6:1),h*(i?.9:1),r*(i?h>5.8?.88:.6:1))});
  return {move(nx,nz){for(const o of l){o.m.position.x=nx;o.m.position.z=nz}},
    dust(nx,nz){for(let i=0;i<2;i++){const q=rnd(0,6.28),k=r*rnd(.5,1);puff(FIRE,nx+Math.sin(q)*k,rnd(.1,.5),nz+Math.cos(q)*k,{v:[Math.cos(q)*8,rnd(1.5,5),-Math.sin(q)*8],life:rnd(.4,.8),s0:.35,s1:1,c0:0xcdbb98,a:.38,solid:true,drag:1.5})}
      const q=rnd(0,6.28);puff(SPARK,nx+Math.sin(q)*r*.8,rnd(.4,h*.7),nz+Math.cos(q)*r*.8,{v:[Math.cos(q)*11,1,-Math.sin(q)*11],life:.28,s0:.3,s1:.05,c0:0xd8fff8,c1:0x70d0d0})},
    end(){for(const o of l)o.t=Math.max(o.t,o.life*.86)}};
}

/* ---------- сабля ізі: жүздің түбі мен ұшының жолы бойынша лента ---------- */
const HIST=14,SUB=5,TN=(HIST-1)*SUB+1,TLIFE=.17;
const tg=new THREE.BufferGeometry(),tPos=new THREE.BufferAttribute(new Float32Array(TN*6),3),tUv=new THREE.BufferAttribute(new Float32Array(TN*4),2);
tPos.setUsage(THREE.DynamicDrawUsage);tUv.setUsage(THREE.DynamicDrawUsage);tg.setAttribute('position',tPos);tg.setAttribute('uv',tUv);
{const ix=[];for(let i=0;i<TN-1;i++)ix.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2);tg.setIndex(ix)}
const trailM=put(new THREE.Mesh(tg,new THREE.ShaderMaterial({...BLEND,side:THREE.DoubleSide,uniforms:{c:{value:new THREE.Vector3(1,1,1)}},
  vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform vec3 c;varying vec2 u;void main(){float e=smoothstep(0.,.55,u.y)*smoothstep(1.02,.9,u.y),a=pow(max(0.,u.x),1.3)*e;vec3 k=mix(c,vec3(1.),smoothstep(.8,.95,u.y)*u.x);gl_FragColor=vec4(k*a,a*.35);}'})),8);
trailM.visible=false;
const hist=[],va=new THREE.Vector3(),vb=new THREE.Vector3(),vc=new THREE.Vector3();
for(let i=0;i<HIST;i++)hist.push({a:new THREE.Vector3(),b:new THREE.Vector3(),age:9});
// қаруды модельден іздейді; табылмаса білектің бағытымен алады
function bladeOf(actor){
  if(actor._blade)return actor._blade;
  const hand=actor.bone('handr')||actor.bone('handslotr');if(!hand)return actor._blade={none:true};
  let mesh=null;hand.traverse(o=>{if(!mesh&&o.isMesh&&!o.isSkinnedMesh&&o.visible&&o.parent.visible)mesh=o});
  if(!mesh)return actor._blade={hand};
  mesh.geometry.computeBoundingBox();const b=mesh.geometry.boundingBox,c=b.getCenter(new THREE.Vector3()),s=b.getSize(new THREE.Vector3()),ax=s.x>s.y&&s.x>s.z?'x':s.y>s.z?'y':'z';
  // екі ұштың қолдан алысырағы — жүздің ұшы
  mesh.updateWorldMatrix(true,false);const p=new THREE.Vector3().setFromMatrixPosition(hand.matrixWorld),tip=c.clone(),t2=c.clone();tip[ax]=b.max[ax];t2[ax]=b.min[ax];
  const far=v=>v.clone().applyMatrix4(mesh.matrixWorld).distanceTo(p);if(far(t2)>far(tip))tip.copy(t2);return actor._blade={mesh,tip,hand};
}
function bladeAt(actor,A,B){
  const w=bladeOf(actor);if(w.none)return false;
  if(w.mesh){w.mesh.updateWorldMatrix(true,false);B.copy(w.tip).applyMatrix4(w.mesh.matrixWorld);A.setFromMatrixPosition(w.hand.matrixWorld)}
  else{w.hand.updateWorldMatrix(true,false);A.setFromMatrixPosition(w.hand.matrixWorld);vc.setFromMatrixPosition(w.hand.parent.matrixWorld);B.copy(A).sub(vc).normalize().multiplyScalar(1.1).add(A)}
  B.sub(A).multiplyScalar(1.22).add(A);A.lerp(B,.22);return true;
}
let trailC=[1,1,1];
export function trail(actor,on,color,dt){
  for(const h of hist)h.age+=dt;
  if(on&&bladeAt(actor,va,vb)){const h=hist.pop();h.a.copy(va);h.b.copy(vb);h.age=0;hist.unshift(h);trailC=rgb(color)}
  let n=0;while(n<HIST&&hist[n].age<TLIFE)n++;
  trailM.visible=n>1;if(n<2)return;
  trailM.material.uniforms.c.value.set(...trailC);
  const cr=(k,p0,p1,p2,p3,t)=>{const a=p1[k],b=p2[k];return .5*(2*a+(b-p0[k])*t+(2*p0[k]-5*a+4*b-p3[k])*t*t+(3*a-p0[k]-3*b+p3[k])*t*t*t)};
  let j=0;
  for(let i=0;i<TN;i++){const f=Math.min(n-1.0001,i/SUB),q=Math.floor(f),t=f-q,h0=hist[Math.max(0,q-1)],h1=hist[q],h2=hist[q+1],h3=hist[Math.min(n-1,q+2)];
    for(const e of ['a','b']){tPos.array[j*3]=cr('x',h0[e],h1[e],h2[e],h3[e],t);tPos.array[j*3+1]=cr('y',h0[e],h1[e],h2[e],h3[e],t);tPos.array[j*3+2]=cr('z',h0[e],h1[e],h2[e],h3[e],t);
      tUv.array[j*2]=1-(h1.age+(h2.age-h1.age)*t)/TLIFE;tUv.array[j*2+1]=e==='a'?0:1;j++}}
  tPos.needsUpdate=tUv.needsUpdate=true;
}
export const cutTrail=()=>{for(const h of hist)h.age=9};

/* ---------- дайын эффектілер ---------- */
// комбо ұшқындары: 1 — қырынан көк, 2 — қиғаш көгілдір, 3 — жан-жаққа алтын
export function slashHit(x,y,z,fx,fz,combo){
  const rx=fz,rz=-fx;
  puff(GLOW,x,y,z,{life:.12,s0:combo===3?2.6:1.5,s1:.4,c0:combo===3?0xffe9a8:0xdffbff});
  if(combo===1)sparks(x,y,z,12,0xffffff,0x35d6d0,rx*.9+fx*.4,.15,rz*.9+fz*.4,.35,9);
  else if(combo===2)sparks(x,y,z,14,0xffffff,0x5a8cff,-rx*.7+fx*.4,.75,-rz*.7+fz*.4,.35,10);
  else{sparks(x,y,z,24,0xfff6c8,0xff8a20,fx*.5,.6,fz*.5,1,11,.22);shock(x,z,3,0xffe9a0,0xff9a30,.38);dust(x,z,7,4)}
}
export function metalHit(x,y,z,c=0x9ff4ff){puff(GLOW,x,y,z,{life:.14,s0:1.6,s1:.5,c0:c});sparks(x,y,z,12,0xffffff,c,0,.4,0,1,8)}
export function fireTrail(x,y,z,dx,dz){
  puff(GLOW,x,y,z,{life:.07,s0:1.5,s1:1.2,c0:0xff8a2a});puff(GLOW,x,y,z,{life:.07,s0:.65,s1:.5,c0:0xfff2c0});
  for(let i=0;i<3;i++)puff(FIRE,x-dx*i*.27+rnd(-.12,.12),y+rnd(-.12,.12),z-dz*i*.27+rnd(-.12,.12),{v:[-dx*2+rnd(-.7,.7),rnd(.2,1.4),-dz*2+rnd(-.7,.7)],life:rnd(.25,.5),s0:rnd(.42,.62),s1:.12,c0:0xffc24a,c1:0xd02808});
  if(Math.random()<.5)puff(FIRE,x-dx*.8,y+.1,z-dz*.8,{v:[0,1,0],life:.6,s0:.3,s1:.8,c0:0x40302c,a:.3,solid:true});
}
export function fireBoom(x,y,z){
  boom(x,y,z,2.3);puff(GLOW,x,y,z,{life:.18,s0:3.6,s1:1.6,c0:0xff9a40,a:.7});shock(x,z,4,0xffd080,0xff5a20);scorch(x,z,1.9);flash(x,y+.6,z,0xff8a3a,150,.45);
  sparks(x,y,z,22,0xfff0b0,0xff4a10,0,.5,0,1,11,.2);
  for(let i=0;i<9;i++){const q=rnd(0,6.28);puff(FIRE,x+Math.sin(q)*.6,y,z+Math.cos(q)*.6,{v:[Math.sin(q)*3.5,rnd(1,4),Math.cos(q)*3.5],life:rnd(.6,1.1),s0:.5,s1:1.9,c0:0xff8428,c1:0x1c1615,a:.5,solid:true,drag:3})}
}
export function flames(x,y,z,r){for(let i=0;i<2;i++)puff(FIRE,x+rnd(-r,r),y+rnd(-.4,.6),z+rnd(-r,r),{v:[0,rnd(1.5,3.2),0],life:rnd(.3,.55),s0:rnd(.5,.9),s1:.15,c0:0xffb840,c1:0xd02a08})}
export function strike(x,y,z){
  lightning(x+rnd(-3,3),17,z+rnd(-3,3),x,.1,z,{life:.42,w:.34,n:20,amp:.85});lightning(x+rnd(-1,1),17,z+rnd(-1,1),x,.1,z,{life:.24,w:.16,n:18,amp:1.4,branch:false});
  puff(GLOW,x,y,z,{life:.2,s0:3.6,s1:1.5,c0:0x4a78ff,a:.6});puff(GLOW,x,.6,z,{life:.3,s0:1.3,s1:.5,c0:0xa8c4ff});
  shock(x,z,4.6,0x9ab8ff,0x3060ff,.4);scorch(x,z,1.5);flash(x,3,z,0x6a9cff,120,.4);sparks(x,.6,z,20,0xffffff,0x5a90ff,0,.8,0,1,10,.18);
}
export function arcTo(x0,y0,z0,x1,y1,z1){lightning(x0,y0,z0,x1,y1,z1,{life:.36,w:.24,n:8,amp:.55,branch:false});puff(GLOW,x1,y1,z1,{life:.2,s0:1.7,s1:.5,c0:0x7aa4ff});sparks(x1,y1,z1,9,0xffffff,0x5a90ff,0,.4,0,1,7)}
export function crackle(x,y,z,r,h){const q=rnd(0,6.28),w=q+rnd(.8,2);lightning(x+Math.sin(q)*r,y+rnd(-h,h),z+Math.cos(q)*r,x+Math.sin(w)*r,y+rnd(-h,h),z+Math.cos(w)*r,{life:.12,w:.14,n:6,amp:.4,branch:false})}
export function windBurst(x,z){shock(x,z,7,0xeafffb,0x58c8c0,.5);shock(x,z,4.5,0xffffff,0x9ae8e0,.35,.6);dust(x,z,16,8,0xcdbb98,1.1);puff(GLOW,x,1.6,z,{life:.2,s0:5,s1:2,c0:0xbffff4})}

// қару тиген жердегі шағын ұшқын; қисаю ізі
export function tick(x,y,z,c0,c1,n=5){puff(GLOW,x,y,z,{life:.09,s0:.75,s1:.2,c0:c1});sparks(x,y,z,n,c0,c1,0,.3,0,1,7,.13)}
export function streak(x,y,z,dx,dz,len,c,w=.13,dy=0){puff(SPARK,x+dx*len*.42,y,z+dz*len*.42,{v:[dx*80,dy*80,dz*80],drag:30,life:.12,s0:w,s1:w*.8,c0:0xffffff,c1:c})}
export function muzzleFlash(x,y,z,dx,dz,c){puff(GLOW,x,y,z,{life:.06,s0:.85,s1:.4,c0:c});puff(SPARK,x,y,z,{v:[dx*22,0,dz*22],life:.06,s0:.24,s1:.1,c0:0xffffff,c1:c});puff(SPARK,x,y,z,{v:[-dz*7,3,dx*7],life:.05,s0:.2,s1:.1,c0:c});puff(SPARK,x,y,z,{v:[dz*7,3,-dx*7],life:.05,s0:.2,s1:.1,c0:c});
  puff(SPARK,x-dx*.5,y,z-dz*.5,{v:[-dz*rnd(2,3.4)-dx,rnd(3,4.4),dx*rnd(2,3.4)-dz],life:.75,s0:.09,s1:.08,c0:0xffc860,c1:0xb8741a,g:17})}
// оқтың ізі: түзу жарық сызық
export function tracer(x0,y0,z0,x1,y1,z1){lightning(x0,y0,z0,x1,y1,z1,{life:.085,w:.09,n:1,amp:0,branch:false});flick=0}
export function splash(x,y,z,c0,c1,r=1){for(let i=0;i<14;i++){const q=rnd(0,6.28),k=rnd(1.5,4.5)*r;puff(FIRE,x+Math.sin(q)*.2,y,z+Math.cos(q)*.2,{v:[Math.sin(q)*k,rnd(1.5,5),Math.cos(q)*k],life:rnd(.35,.7),s0:rnd(.25,.45),s1:rnd(.5,.95)*r,c0,c1,a:.8,solid:i%3>0,g:9,drag:1.2})}puff(GLOW,x,y,z,{life:.2,s0:2.2*r,s1:.8,c0,a:.6})}
export function letter(x,y,z,vx,vy,vz,s,c){puff(GLYPH+(Math.random()*LETTERS.length|0),x,y,z,{v:[vx,vy,vz],life:rnd(.6,.85),s0:s,s1:s*1.5,c0:0xffffff,c1:0xffffff,solid:true,drag:1.6})}

export function updateVFX(dt){
  time.value+=dt;
  for(const l of [booms,rings,winds,arcs])for(const o of l){if(!o.life)continue;o.t+=dt;const k=o.t/o.life;if(k>=1){o.life=0;o.m.visible=false;continue}
    o.u.t.value=k;if(l===booms)o.m.scale.setScalar(o.r*(.35+.65*(1-(1-k)**3)));else if(l===rings)o.m.scale.setScalar(o.r);else if(l===arcs){o.m.scale.setScalar(o.r+(o.r1-o.r)*k);o.m.position.x+=o.vx*dt;o.m.position.z+=o.vz*dt}}
  for(const o of [healM,healC])if(o.life){o.t+=dt;o.u.t.value=o.t/o.life;if(o.t>=o.life){o.life=0;o.m.visible=false}}
  healT=Math.max(0,healT-dt);
  lampT=Math.max(0,lampT-dt);lamp.intensity=lampK*(lampT/lampMax)**2;
  drawBolts(dt);drawPuffs(dt);endShapes();
}
// барлық шейдерді ойын басталғанда бір рет дайындаймыз: алғашқы соққыда кідіріс болмайды
let warmed=false;
export function warm(){if(warmed)return;warmed=true;try{renderer.compile(scene,camera)}catch(_){}}
export const healing=()=>healT>0;
// сұрақ, жеңіліс, жаңа ойын алдында ауада қатып қалған эффект қалмасын
export function clearVFX(){for(const p of P)p.life=0;bolts.length=0;for(const l of [booms,rings,winds,arcs,[healM,healC]])for(const o of l){o.life=0;o.m.visible=false}healT=lampT=0;lamp.intensity=0;pg.instanceCount=lg.instanceCount=0;cutTrail();trailM.visible=false;beginShapes();endShapes()}
export const vfxStats=()=>({puffs:P.filter(p=>p.life>0).length,bolts:bolts.length});

/* ---------- соққы ізі (moves.js): екі кадрдың арасы доғамен толтырылады, сондықтан 30 кадрда да тегіс; hot — қалыңдығы мен жарықтығы ---------- */
const SN=60,sg=new THREE.BufferGeometry(),sP=new THREE.BufferAttribute(new Float32Array(SN*6),3),sU=new THREE.BufferAttribute(new Float32Array(SN*4),2),sL=Array.from({length:SN},()=>({a:new THREE.Vector3(),b:new THREE.Vector3(),age:9}));
sP.setUsage(THREE.DynamicDrawUsage);sU.setUsage(THREE.DynamicDrawUsage);sg.setAttribute('position',sP);sg.setAttribute('uv',sU);{const ix=[];for(let i=0;i<SN-1;i++)ix.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2);sg.setIndex(ix)}
const slashM=put(new THREE.Mesh(sg,new THREE.ShaderMaterial({...BLEND,side:THREE.DoubleSide,uniforms:{c:{value:new THREE.Vector3(1,1,1)},h:{value:1}},
  vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:NOISE+`uniform vec3 c;uniform float h;varying vec2 u;void main(){float q=1.-u.x,in0=.12+q*.75,v=smoothstep(in0,in0+.3,u.y)*smoothstep(1.,.95,u.y),n=ns(vec2(u.y*26.,u.x*5.)),
    a=v*pow(max(0.,u.x),.8)*(.55+.45*n),e=smoothstep(.72,.95,u.y)*smoothstep(1.,.965,u.y)*u.x;vec3 k=mix(c,vec3(1.),clamp(e*.9+(h-1.)*.2*u.x*v,0.,1.));gl_FragColor=vec4(k*(a*(.5+.25*h)+e*(.35+.45*h)),a*.45);}`})),8);
slashM.visible=false;
const s0=new THREE.Vector3(),s1=new THREE.Vector3(),sA=new THREE.Vector3(),sB=new THREE.Vector3(),sC=new THREE.Vector3(),sD=new THREE.Vector3(),sE=new THREE.Vector3();let sOn=false,sLife=.15;
const swingTo=(o,p,q,k)=>{const a=p.length(),b=q.length(),w=Math.acos(clamp(p.dot(q)/(a*b||1),-1,1)),s=Math.sin(w);if(s<.05)return o.lerpVectors(p,q,k);return o.copy(p).multiplyScalar(Math.sin((1-k)*w)/s/a).addScaledVector(q,Math.sin(k*w)/s/b).multiplyScalar(a+(b-a)*k)};
export function slash(actor,on,color,hot,dt){
  for(const s of sL)s.age+=dt;
  if(on&&bladeAt(actor,va,vb)){
    vb.sub(va).multiplyScalar(.9+hot*.16).add(va);sC.copy(actor.root.position);sC.y+=1.25;va.sub(sC);vb.sub(sC);
    const n=sOn?dt>.024?5:3:1;for(let i=1;i<=n;i++){const k=i/n,s=sL.pop();if(n>1){swingTo(s.a,s0,va,k);swingTo(s.b,s1,vb,k)}else{s.a.copy(va);s.b.copy(vb)}sE.lerpVectors(n>1?sD:sC,sC,k);s.a.add(sE);s.b.add(sE);s.age=dt*(1-k);sL.unshift(s)}
    s0.copy(va);s1.copy(vb);sD.copy(sC);sOn=true;sLife=.11+hot*.055;slashM.material.uniforms.c.value.set(...rgb(color));slashM.material.uniforms.h.value=hot;
  }else sOn=false;
  let n=0;while(n<SN&&sL[n].age<sLife)n++;slashM.visible=n>1;if(n<2)return;
  for(let i=0;i<n;i++){const s=sL[i];s.a.toArray(sP.array,i*6);s.b.toArray(sP.array,i*6+3);const k=1-s.age/sLife;sU.array.set([k,0,k,1],i*4)}
  sg.setDrawRange(0,(n-1)*6);sP.needsUpdate=sU.needsUpdate=true;
}
export const cutSlash=()=>{sOn=false;for(const s of sL)s.age=9;slashM.visible=false};
// соққы тиген нүкте: ұшқындар мен сызықтар жүз жүрген бағытпен атқылайды. p — күші 0..1
export function impact(x,y,z,dx,dy,dz,p,c0,c1){
  puff(GLOW,x,y,z,{life:.08+p*.04,s0:.55+p*.75,s1:.2,c0:c1,a:.8});
  sparks(x,y,z,8+p*14|0,c0,c1,dx,dy+.12,dz,.34+p*.2,10+p*6,.14+p*.1);
  for(let i=0;i<2+p*4;i++){const s=16+p*9;puff(SPARK,x+rnd(-.2,.2),y+rnd(-.25,.25),z+rnd(-.2,.2),{v:[dx*s*rnd(.6,1.1),(dy+rnd(-.1,.1))*s,dz*s*rnd(.6,1.1)],drag:9,life:rnd(.1,.17),s0:.14+p*.08,s1:.04,c0:0xffffff,c1})}
}
