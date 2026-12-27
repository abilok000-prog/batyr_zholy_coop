// chars.mjs: барлық кейіпкер мен ортақ клиптерді құрастырып, models.js ішіндегі ескі кейіпкерлерді ауыстырады
// іске қосу: node chars.mjs   (табиғат пен заттар сол күйі қалады, оларды opt.mjs жасайды)
import fs from 'fs';
import * as T from 'three';
import {Char,V,lin,io,loadSource,makeClip,writeAnims} from './rig.mjs';
const M='modular_men/', W='modular_women/', MW='medieval_weapons_pack/', KN='single_knight_pack/';
await loadSource();

/* ---------- көмекші пішіндер ---------- */
const cone=(r,h,n=8)=>new T.ConeGeometry(r,h,n), cyl=(a,b,h,n=10)=>new T.CylinderGeometry(a,b,h,n), ball=(r,a=14,b=10)=>new T.SphereGeometry(r,a,b), torus=(r,t,a=8,b=20,arc)=>new T.TorusGeometry(r,t,a,b,arc);
const lathe=(pts,n=18)=>new T.LatheGeometry(pts.map(p=>new T.Vector2(p[0],p[1])),n);
const ss=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)}, mixc=(c,h,k)=>c.lerp(lin(h),k);
// (реті: жол j, баған i, әрқайсысы 4 үшбұрыш)
// тор бет (екі жағы да көрінеді): f(u,v)->[x,y,z]
function sheet(f,nu,nv,thick=.012){
  const P=[],tri=[];for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++)P.push(V(...f(i/nu,j/nv)));
  const at=(i,j)=>P[j*(nu+1)+i],N=P.map(()=>V());
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=at(i,j),b=at(i+1,j),c=at(i+1,j+1),d=at(i,j+1),n=c.clone().sub(a).cross(b.clone().sub(d));for(const k of [[i,j],[i+1,j],[i+1,j+1],[i,j+1]])N[k[1]*(nu+1)+k[0]].add(n)}
  const B=P.map((p,i)=>p.clone().addScaledVector(N[i].normalize(),thick)),out=[],q=(a,b,c,d)=>out.push(a,b,c,a,c,d);
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const I=[j*(nu+1)+i,j*(nu+1)+i+1,(j+1)*(nu+1)+i+1,(j+1)*(nu+1)+i];q(...I.map(k=>P[k]).reverse());q(...I.map(k=>B[k]))}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(out.flatMap(p=>p.toArray()),3));return g}
// шапан етегі: жамбасқа ілініп, екі санмен бірге қозғалады
function skirt(c,{y0=.99,y1=.55,a=[.155,.115],b=[.25,.21],z=0,gap=.1,color,trim,band=.12,wave=0,n=26}){
  const rows=8, edge=trim&&gap>.05?.035:0, f=(u,v0)=>{const v=v0>=1?1:v0*rows/(rows-1)*(1-band), uu=edge?(u*n<1?u*n*edge:u*n>n-1?1-edge*(n-u*n):edge+(u*n-1)/(n-2)*(1-2*edge)):u;
    const q=gap+uu*(Math.PI*2-gap*2),k=v**.8,w=1+Math.sin(q*9)*wave*v;return [Math.sin(q)*(a[0]+(b[0]-a[0])*k)*w,y0+(y1-y0)*v,z+Math.cos(q)*(a[1]+(b[1]-a[1])*k)*w]};
  c.add(sheet(f,n,rows),'hips',{abs:true,color,s:70,fn:(col,p,mid,tri)=>{const i=Math.floor(tri/4)%n,j=Math.floor(tri/4/n);if(trim&&(j===rows-1||edge&&(i===0||i===n-1)))return mixc(col,trim,1);return col.multiplyScalar(1.05-.3*(y0-p.y)/(y0-y1))},
    w:p=>{const v=(y0-p.y)/(y0-y1),l=ss(-.09,.09,p.x),k=Math.min(.92,ss(-.03,.27,.93-p.y)),lo=ss(.52,.2,p.y)*.7;return {hips:1-k,legupl:k*l*(1-lo),legupr:k*(1-l)*(1-lo),leglol:k*l*lo,leglor:k*(1-l)*lo}}})}
// арқадағы жамылғы: cape1..3 буындарына ілінеді, қозғалысын Actor береді
function cape(c,{w0=.17,w1=.34,len=1,color,trim,z=-.13,y,ragged=0,curve=.07}){
  const top=y??c.piv.cape1.y+.02;
  const f=(u,v0)=>{const v=v0>=1?1:v0*(trim?1.045:1), x=(u*2-1),wd=w0+(w1-w0)*v**.7;return [x*wd,top-len*v+(v>.95?Math.abs(Math.sin(u*17))*ragged:0),z+x*x*(curve+.03*(1-v))+Math.cos(u*22)*.012*v-.02*v]};
  c.add(sheet(f,18,12),'cape1',{abs:true,color,s:75,fn:(col,p,mid)=>{const v=(top-p.y)/len;if(trim&&(top-mid.y)/len>.955)return mixc(col,trim,1);return col.multiplyScalar(1.1-.35*v)},
    w:p=>{const d=(c.piv.cape1.y-p.y)/.4,k=Math.max(0,d);if(k<=.05)return {spine3:1};if(k<1){const q=ss(.6,1.2,k);return {cape1:1-q,cape2:q}}const q=ss(1.6,2.2,k);return {cape2:1-q,cape3:q}}})}
// иыққа жабылған жаға (аң терісі, шүберек): kx, kz — дене жуандығы
function mantle(c,{color,kx=1,kz=1,drop=.3,rag=.05,open=.2,n=30,thick=.018,y=.165}){
  c.add(sheet((u,v)=>{const q=open+u*(Math.PI*2-open*2),r=Math.sin(v*Math.PI/2);return [Math.sin(q)*(.085+.2*r)*kx,y-drop*v**2+(v>.95?Math.sin(u*47)*rag:0),(Math.cos(q)*(.09+.085*r)-.012)*kz]},n,6,thick),'spine3',{color,s:65,fn:(col,p)=>col.multiplyScalar(.85+.6*(p.y-c.piv.spine3.y)),
    w:p=>{const l=Math.min(1,Math.max(0,(Math.abs(p.x)/kx-.13)/.13))*.6;return {spine3:1-l,['armup'+(p.x>0?'l':'r')]:l}}})}
const belt=(c,{y=1,r=[.15,.118],color='#6b3f22',h=.05,z=0,buckle='#d9a441'})=>{c.add(cyl(1,1,h,22),'hips',{abs:true,pos:[0,y,z],scale:[r[0],1,r[1]],color,w:()=>({hips:.5,spine1:.5})});if(buckle)c.add(cyl(.035,.035,.02,12),'hips',{abs:true,pos:[0,y,z+r[1]+.004],rot:[Math.PI/2,0,0],color:buckle,m:'m',w:()=>({hips:.5,spine1:.5})})};
const HAND={r:[-.095,-.022,.012],l:[.095,-.022,.012]};
// қару: дайын модель, сабы қолда; grip — саптың қай жерінен ұсталады (0..1), tilt — саусаққа қарай еңіс
async function weapon(c,file,s,{len,grip=.2,tilt=0,colors={},wide=1}){
  const n0=c.tris.length, H='hand'+s; await c.prop(file,H,{abs:true},colors);
  const ts=c.tris.slice(n0),bx=new T.Box3();ts.forEach(t=>t.v.forEach(v=>bx.expandByPoint(v.p)));const k=len/(bx.max.y-bx.min.y),cx=(bx.min.x+bx.max.x)/2,cz=(bx.min.z+bx.max.z)/2,q=new T.Quaternion().setFromEuler(new T.Euler(0,s==='r'?-tilt:tilt,0)),o=V(...HAND[s]).add(c.piv[H]),seen=new Set();
  for(const t of ts)for(const v of t.v){const p=v.p;v.p=V((p.x-cx)*k*wide,-(p.z-cz)*k*wide,(p.y-bx.min.y)*k-grip*len).applyQuaternion(q).add(o)}}
// таяқ: тік ұсталады, ұшында жарқыраған тас
function staff(c,s,{wood='#5b3d26',glow='#7dff5a',down=1.02,up=.62,horn=false}){
  const o={pos:HAND[s]}, pts=[];for(let i=0;i<=9;i++){const t=i/9;pts.push(V(Math.sin(t*7)*.014,Math.cos(t*5)*.012,-down+(down+up)*t))}
  c.add(new T.TubeGeometry(new T.CatmullRomCurve3(pts),26,.017,7),'hand'+s,{...o,color:wood});
  for(let k=0;k<4;k++){const a=k*Math.PI/2+.4,x=Math.cos(a),y=Math.sin(a);const cv=new T.CatmullRomCurve3([V(0,0,up-.03),V(x*.06,y*.06,up+.03),V(x*.075,y*.075,up+.12),V(x*.035,y*.035,up+.2)]);const g=new T.TubeGeometry(cv,8,.011,5);c.add(g,'hand'+s,{...o,color:horn?'#e8dcc0':wood})}
  c.add(ball(.046,12,9),'hand'+s,{pos:[HAND[s][0],HAND[s][1],HAND[s][2]+up+.09],color:glow,m:'g'});
}
const horn=(c,at,pts,r,color)=>{const cv=new T.CatmullRomCurve3(pts.map(p=>V(...p))),g=new T.TubeGeometry(cv,12,1,7),p=g.attributes.position,q=V();for(let i=0;i<=12;i++){const ctr=cv.getPointAt(i/12),k=r*(1-.92*(i/12)**1.2);for(let j=0;j<=7;j++){const n=i*8+j;q.fromBufferAttribute(p,n).sub(ctr).multiplyScalar(k).add(ctr);p.setXYZ(n,q.x,q.y,q.z)}}c.add(g,at,{color,s:60})};
const eyes=(c,color,{y=.107,x=.037,z=.106,r=.0135}={})=>{for(const s of [-1,1])c.add(ball(r,8,6),'head',{pos:[s*x,y,z],scale:[1.35,.75,.7],color,m:'g'})};

const underHelm=(p,m)=>/Hair/.test(m)&&p.y>1.735;   // дулыға астындағы шаш
/* ---------- батыр: көк шапан, алтын жиек, дулыға, қисық қылыш ---------- */
async function hero(){
  const steel='#c3cbd1',teal='#1f6f7c',gold='#d9a03c',leather='#6a3d22';
  const c=await new Char().base({[M+'King']:{King_Body:{Blue:teal,Metal:[steel,'m'],Beige:[gold,'m'],Metal_Dark:[leather],Skin:'#c98f63'},King_Feet:{Metal:leather}},
    [M+'Farmer']:{Farmer_Pants:{'*':'#3a3f4a'}},[M+'Worker']:{Worker_Head:{Worker_Yellow:null,Skin:'#c98f63',Eyebrows:'#241712',Eye:'#1c1210',Moustache:'#241712'}}});
  c.morph({spine3:[1.07,1,1.05],spine2:[1.02,1,1],armupl:[1,1.1,1.1],armupr:[1,1.1,1.1],head:[.95,.96,.95],neck:[1.05,1.02,1.05]}).fit().hide(.74,.985).fingers({r:'fist',l:'relax'});
  // бөлік нөмірі (look.js түсін ауыстырады не алып тастайды): 1 шапан, 2 жамылғы, 3 тері, 4 қас-мұрт, 5 сауыт, 7 дулыға, 8 жамылғы жиегі
  const hex=h=>lin(h).getHex(), BASE={[hex(teal)]:1,[hex('#c98f63')]:3,[hex('#241712')]:4,[hex(steel)]:5};
  for(const t of c.tris)t.part=BASE[t.c[0].getHex()]||0;
  const tag=(f,fn)=>{const n=c.tris.length;fn();for(let i=n;i<c.tris.length;i++)c.tris[i].part=f(c.tris[i])};
  tag(t=>t.c.every(x=>x.getHex()===hex(gold))?0:1,()=>skirt(c,{y0:1.0,y1:.5,a:[.152,.124],b:[.255,.225],color:teal,trim:gold,band:.1,gap:.12}));
  belt(c,{y:1.0,r:[.158,.13],color:leather,h:.065});
  tag(t=>t.c[0].getHex()===hex(gold)?8:2,()=>cape(c,{w0:.17,w1:.36,len:1.0,color:'#a5392e',trim:gold,z:-.15}));
  for(const s of [-1,1])c.add(cyl(.028,.028,.016,12),'spine3',{pos:[s*.13,.125,.085],rot:[1.2,0,0],color:gold,m:'m'});
  // дулыға: конус, желке темір торы, үкі
  const helm=c.tris.length;
  c.add(lathe([[.119,-.012],[.123,.0],[.121,.04],[.108,.085],[.08,.13],[.043,.17],[.016,.2],[.009,.25],[0,.262]],20),'head',{pos:[0,.145,.005],scale:[1,1,1.12],color:steel,m:'m',s:50});
  c.add(torus(.121,.0105,7,24),'head',{pos:[0,.142,.005],rot:[Math.PI/2,0,0],scale:[1,1.12,1],color:gold,m:'m'});
  c.add(new T.BoxGeometry(.018,.075,.012),'head',{pos:[0,.118,.137],rot:[.12,0,0],color:gold,m:'m'});
  c.add(sheet((u,v)=>{const q=1.05+u*(Math.PI*2-2.1),r=.118+v*.028;return [Math.sin(q)*r,-v*.155,Math.cos(q)*r*1.1]},16,3,.01),'head',{pos:[0,.14,.0],color:'#7f8a92',m:'m',w:p=>({head:p.y>c.piv.head.y+.02?1:.55,...(p.y>c.piv.head.y+.02?{}:{spine3:.45})})});
  horn(c,'head',[[0,.4,.0],[0,.47,-.03],[0,.45,-.12],[0,.33,-.19]],.026,'#c8372c');
  for(let i=helm;i<c.tris.length;i++)c.tris[i].part=7;
  return tagParts(c,await c.write('hero'))}
// дайын GLB-дегі әр төбеге бөлік нөмірін жазу: COLOR_0.a = 255 - нөмір
async function tagParts(c,bin){
  const doc=await io.readBinary(bin), prims=doc.getRoot().listMeshes()[0].listPrimitives(), box=()=>new T.Box3(), a=box(), b=box(), by=new Map(), v=V();
  for(const t of c.tris)t.v.forEach((x,i)=>{a.expandByPoint(x.p);const k=[t.c[i].r,t.c[i].g,t.c[i].b].map(n=>Math.round(Math.min(1,Math.max(0,n))*255)).join();(by.get(k)||by.set(k,[]).get(k)).push([x.p,t.part|0])});
  for(const pr of prims){const P=pr.getAttribute('POSITION');for(let i=0;i<P.getCount();i++)b.expandByPoint(v.fromArray(P.getElement(i,[])))}
  const k=a.getSize(V()).y/b.getSize(V()).y, ca=a.getCenter(V()), cb=b.getCenter(V()), count={};
  for(const pr of prims){const P=pr.getAttribute('POSITION'),C=pr.getAttribute('COLOR_0');
    for(let i=0;i<P.getCount();i++){v.fromArray(P.getElement(i,[])).sub(cb).multiplyScalar(k).add(ca);const col=C.getElement(i,[]);let best=9,part=0;
      for(const [p,q] of by.get(col.slice(0,3).map(n=>Math.round(n*255)).join())||[]){const d=p.distanceToSquared(v);if(d<best){best=d;part=q}}
      if(best>1e-5)throw Error('бөлік табылмады '+best);col[3]=(255-part)/255;C.setElement(i,col);count[part]=(count[part]||0)+1}}
  console.log('бөліктер',JSON.stringify(count));return io.writeBinary(doc)}

/* ---------- 0. Жезтырнақ: сымбатты әйел, қара шаш, мыс тырнақ ---------- */
function copper(col,p){return mixc(col,'#b5652a',ss(.38,.5,Math.abs(p.x)))}
function claws(c){for(const s of ['l','r']){const d=s==='l'?1:-1,h=c.piv['hand'+s],[ti,tm]=c['tip'+s];
  const put=(p,yaw,len)=>{const a=p.clone().sub(h);horn(c,'hand'+s,[[a.x,a.y,a.z],[a.x+d*len*.45,a.y-.012,a.z+yaw*len*.45],[a.x+d*len,a.y-len*.32,a.z+yaw*len*.9]],.0125,'#e58a3c')};
  put(ti.clone().add(V(d*.03,0,.004)),.2,.23);put(tm.clone().add(V(d*.035,0,0)),.05,.25);put(tm.clone().add(V(d*.025,0,-.03)),-.1,.24);put(tm.clone().add(V(d*.005,0,-.058)),-.22,.2);
  const t=(c.piv['th'+s]||h);put(t.clone().add(V(d*.02,-.01,.02)),.9,.15)}}
async function zhez(){
  const skin='#d9b9a4',dress='#6e1626';
  const c=await new Char().base({[W+'Formal']:{Formal_Body:{LimeGreen:dress,Skin:[skin,'c',copper],Gold:['#d8873a','m']},Formal_Legs:{LimeGreen:null,Skin:skin},Formal_Feet:{Skin:skin,Red:'#3a1016'}},[W+'Medieval']:{Medieval_Head:{Skin:skin,White:null,DarkBrown:null,Black:null,Brown:'#120a0a'}}});
  c.morph({armupl:[1.1,.95,.95],armupr:[1.1,.95,.95],armlol:[1.16,.95,.95],armlor:[1.16,.95,.95],handl:[1.12,1,1.05],handr:[1.12,1,1.05],legupl:[.88,1,.88],legupr:[.88,1,.88],leglol:[.95,1.05,.95],leglor:[.95,1.05,.95],neck:[.95,1.15,.95],head:[.94,.97,.94]}).fit().hide(.71,.98).fingers({l:'relax',r:'relax'});
  claws(c); eyes(c,'#ffb347',{y:.1,x:.036,z:.098,r:.0105});
  skirt(c,{y0:1.02,y1:.16,a:[.125,.098],b:[.31,.3],z:.018,gap:.2,color:dress,trim:'#c9772f',band:.05,wave:.03,n:30});
  belt(c,{y:1.03,r:[.122,.095],z:.02,color:'#b5652a',h:.045,buckle:'#ffcf7a'});
  // шашы: басын жапқан қалпақ және арқаға түскен ұзын шаш
  const hair='#17121a';
  c.add(ball(.118,20,14),'head',{pos:[0,.125,-.012],scale:[.97,1.06,1.1],color:hair,w:()=>({head:1})});
  c.tris=c.tris.filter(t=>{if(t.c[0].getHexString()!==lin(hair).getHexString())return true;const m=t.v.reduce((a,v)=>a.add(v.p),V()).divideScalar(3).sub(c.piv.head);return !(m.z>.045&&m.y<.138)&&!(m.y<.0)});
  for(const s of [-1,1])c.add(sheet((u,v)=>[s*(.088+.035*Math.sin(v*2.2)+.012*u),.17-v*.42,.06-u*.09-v*.01+.05*v],4,7,.014),'head',{color:hair,s:75,w:p=>{const k=ss(.0,-.2,p.y-c.piv.head.y);return {head:1-k,spine3:k}}});
  cape(c,{w0:.095,w1:.15,len:1.02,color:hair,y:c.piv.head.y+.17,z:-.115,ragged:.1,curve:.05});
  c.tris.forEach(t=>t.v.forEach(v=>{if(v.w.spine3===1&&t.c[0].r<.03&&v.p.z<-.05&&v.p.y>c.piv.head.y-.02)v.w={head:1}}));
  c.add(torus(.118,.009,6,24),'head',{pos:[0,.165,-.004],rot:[Math.PI/2-.12,0,0],scale:[.97,1.1,1],color:'#e08a3a',m:'m'});
  for(let i=-2;i<=2;i++)c.add(cone(.011,.07-.012*Math.abs(i),5),'head',{pos:[i*.03,.2-Math.abs(i)*.004,.118-Math.abs(i)*.008],rot:[.1,0,0],color:'#e08a3a',m:'m'});
  return c.write('zhez')}

/* ---------- 1. Мыстан кемпір: бүкір, қапюшонды, буалдыр таяқты ---------- */
async function mystan(){
  const skin='#9fae7c',robe='#3f3a52',rag='#5a4a3a';
  const c=await new Char().base({[W+'Witch']:{Witch_Body:{Purple:robe,Gold:rag,Brown2:rag,Skin:skin},Witch_Legs:{Purple:null,Gold:null,Brown:'#2c2630'},Witch_Feet:{'*':'#3a2c22'}},[W+'Medieval']:{Medieval_Head:{Skin:skin,DarkBrown:'#4a2f4e',Black:null,White:'#d8d4c6',Brown:'#8c8878'}}});
  c.morph({armlol:[1.12,.85,.85],armlor:[1.12,.85,.85],handl:[1.15,1,1.1],handr:[1.15,1,1.1],head:[1.05,1.08,1.05],spine3:[1.05,1,1.2],neck:[1,1.1,1]}).fit().hide(.4,1).fingers({r:'fist',l:'claw'});
  eyes(c,'#c8ff4a',{y:.112,x:.036,z:.108,r:.0125});
  horn(c,'head',[[0,.095,.1],[0,.085,.15],[0,.055,.185],[0,.02,.19]],.021,skin); c.add(cone(.017,.055,6),'head',{pos:[0,-.0,.118],rot:[2.3,0,0],color:skin});
  skirt(c,{y0:1.02,y1:.1,a:[.135,.105],b:[.33,.33],z:.015,gap:.02,color:robe,trim:'#6a7a3a',band:.05,wave:.045,n:30});
  mantle(c,{color:'#4a2f4e',kx:.95,kz:1.15,drop:.36,rag:.05,open:.35});
  belt(c,{y:1.03,r:[.142,.112],z:.015,color:rag,h:.05,buckle:null});
  for(const [x,q] of [[-.09,.1],[-.02,.12],[.07,.11]])c.add(ball(.026,8,7),'hips',{abs:true,pos:[x,.97,q+.035],scale:[1,1.2,.9],color:'#e6dcc2'}); // белдегі кішкентай бас сүйектер
  cape(c,{w0:.13,w1:.27,len:.95,color:'#4a2f4e',ragged:.12,z:-.125});
  staff(c,'r',{glow:'#8dff4a'});
  return c.write('mystan')}

/* ---------- 2. Шойынқұлақ: шойын сауытты ауыр жауынгер ---------- */
async function shoyin(){
  const iron='#59616b',dark='#2f343b',rust='#8a4a2a',skin='#b9825c';
  const c=await new Char().base({[M+'King']:{King_Body:{Blue:'#4a2a22',Metal:[iron,'m'],Beige:[rust,'m'],Metal_Dark:[dark,'m'],Skin:skin},King_Feet:{Metal:[iron,'m']},King_Legs:{Metal:[iron,'m'],Metal_Dark:[dark,'m'],DarkBrown:'#38241e'},King_Head:{cut:underHelm,Gold:null,Hair_White:'#1d1a1b',Skin:skin,Eye:'#100c0c'}}});
  const arm=[1,1.4,1.4],leg=[1.25,.93,1.25];
  c.morph({spine1:[1.25,1,1.35],spine2:[1.35,1.04,1.4],spine3:[1.38,1.05,1.35],hips:[1.22,1,1.25],shl:[1.3,1.2,1.2],shr:[1.3,1.2,1.2],armupl:arm,armupr:arm,armlol:[1,1.45,1.45],armlor:[1,1.45,1.45],handl:[1.25,1.3,1.35],handr:[1.25,1.3,1.35],legupl:leg,legupr:leg,leglol:leg,leglor:leg,footl:[1.25,1,1.2],footr:[1.25,1,1.2],neck:[1.4,.9,1.4],head:[1.05,1.02,1.05]}).fit().hide(.76,.97).fingers({r:'fist',l:'fist'});
  // шойын құлақтар: қалың, қақпақтай
  for(const s of [-1,1]){const E=(g,col,p=[0,0,0],sc=[1,1,1],r=[0,0,0])=>c.add(g.applyMatrix4(new T.Matrix4().compose(V(...p),new T.Quaternion().setFromEuler(new T.Euler(...r)),V(...sc))),'head',{pos:[s*.135,.115,-.015],rot:[0,s*1.02,0],scale:[-s,1,1],color:col,m:'m',s:55});
    E(ball(.1,18,12),'#525b65',[-.075,.03,0],[1,1.38,.2]); E(torus(.094,.02,9,26),'#7b858f',[-.075,.03,.012],[1,1.42,1]); E(torus(.05,.013,8,16,4.2),'#7b858f',[-.066,.03,.018],[1,1.5,1],[0,0,-1.9]);
    E(ball(.036,12,8),'#7b858f',[-.05,-.115,.008],[1,1.15,.55]); E(torus(.034,.0075,7,16),'#d9a441',[-.05,-.17,.008])}
  c.add(lathe([[.13,-.02],[.134,.02],[.12,.07],[.085,.105],[.03,.125],[0,.128]],18),'head',{pos:[0,.155,.0],scale:[1,1,1.1],color:iron,m:'m',s:50});c.add(torus(.13,.014,6,22),'head',{pos:[0,.145,0],rot:[Math.PI/2,0,0],scale:[1,1.1,1],color:dark,m:'m'});
  // иық қалқандары
  for(const s of [-1,1]){const b=s>0?'armupl':'armupr';for(let k=0;k<3;k++)c.add(new T.SphereGeometry(.15-k*.012,16,8,0,Math.PI*2,0,1.25),b,{pos:[s*(.03+k*.055),.045-k*.02,0],rot:[0,0,-s*(.35+k*.25)],scale:[.95,.85,1.1],color:k===1?dark:iron,m:'m',s:45,w:()=>({[b]:.75,[s>0?'shl':'shr']:.25})});c.add(cone(.028,.12,8),b,{pos:[s*.075,.2,0],rot:[0,0,-s*.35],color:rust,m:'m'})}
  skirt(c,{y0:1.0,y1:.52,a:[.205,.165],b:[.29,.27],gap:.14,color:'#4a2a22',trim:'#2b1a17',band:.08});
  belt(c,{y:1.0,r:[.212,.175],color:dark,h:.085,buckle:'#8a939c'});
  await weapon(c,MW+'Hammer_Double','r',{len:1.25,grip:.22,wide:1.5,colors:{Steel:['#4b525b','m'],LightSteel:['#79838d','m'],DarkWood:'#2f1f18',LightWood:'#5b3a26'}});
  return c.write('shoyin')}
/* ---------- 3. Жалғыз көзді дәу ---------- */
async function dau(){
  const skin='#b98d6a',fur='#5b3d28';
  const tone=(col,p)=>mixc(col,'#84563f',.6*Math.max(ss(.55,.05,p.y),ss(.35,.8,Math.abs(p.x))));
  const c=await new Char().base({[M+'Beach']:{Beach_Body:{LightBrown:[skin,'c',tone],Skin:[skin,'c',tone]},Beach_Legs:{Skin:[skin,'c',tone],Red_Dark:fur,White:fur},Beach_Feet:{'*':['#8f6249']}},[M+'King']:{King_Head:{Gold:null,Hair_White:null,Eye:null,Skin:[skin,'c']}}});
  const leg=[1.5,.86,1.5];
  c.morph({hips:[1.35,1,1.4],spine1:[1.6,1.02,1.75],spine2:[1.62,1.05,1.65],spine3:[1.62,1.08,1.5],shl:[1.5,1.3,1.4],shr:[1.5,1.3,1.4],armupl:[1.22,1.75,1.8],armupr:[1.22,1.75,1.8],armlol:[1.25,1.7,1.75],armlor:[1.25,1.7,1.75],handl:[1.35,1.6,1.6],handr:[1.35,1.6,1.6],legupl:leg,legupr:leg,leglol:leg,leglor:leg,footl:[1.5,1.1,1.45],footr:[1.5,1.1,1.45],neck:[1.7,.75,1.7],head:[1.16,1.04,1.16]}).fit().hide(.78,.96).fingers({r:'fist',l:'claw'});
  const Z=.118;
  c.add(ball(.062,22,16),'head',{pos:[0,.135,Z-.012],scale:[1.12,1,.82],color:'#f6eedb'});
  c.add(ball(.034,18,12),'head',{pos:[0,.135,Z+.026],scale:[1,1,.45],color:'#ff7a1e',m:'g'});c.add(ball(.017,12,8),'head',{pos:[0,.135,Z+.0405],scale:[.7,1.3,.3],color:'#120a08',m:'g'});
  c.add(torus(.063,.0145,8,22),'head',{pos:[0,.135,Z+.002],rot:[-.08,0,0],scale:[1.14,1,1],color:'#96694d'});   // қабақ
  c.add(new T.SphereGeometry(.0665,20,6,0,Math.PI*2,0,.95),'head',{pos:[0,.137,Z-.012],rot:[.3,0,0],scale:[1.13,1.02,.84],color:'#a5785a'});
  horn(c,'head',[[-.0,.2,Z+.012],[-.045,.212,Z+.004],[-.09,.195,Z-.03]],.019,'#3a261b');horn(c,'head',[[0,.2,Z+.012],[.045,.212,Z+.004],[.09,.195,Z-.03]],.019,'#3a261b');
  for(const s of [-1,1]){horn(c,'head',[[s*.035,.0,.115],[s*.04,.02,.14],[s*.045,.055,.145]],.0125,'#f2e6c8');c.add(ball(.034,10,8),'head',{pos:[s*.125,.1,-.005],scale:[.5,1.25,.9],color:skin});c.add(torus(.022,.005,5,12),'head',{pos:[s*.135,.045,0],color:'#d9a441',m:'m'})}
  horn(c,'head',[[0,.21,.075],[0,.3,.1],[0,.38,.085],[0,.44,.03]],.04,'#e2d3b0');
  // аң терісі: иық пен белде
  skirt(c,{y0:1.0,y1:.56,a:[.235,.21],b:[.32,.3],gap:.05,color:fur,trim:'#3a271b',band:.12,wave:.06});
  belt(c,{y:1.0,r:[.262,.262],color:'#2f2019',h:.075,buckle:'#e2d3b0'});
  for(const s of [-1,1]){const b=s>0?'armupl':'armupr',w=()=>({[b]:.7,[s>0?'shl':'shr']:.3});for(let k=0;k<2;k++)c.add(new T.SphereGeometry(.175-k*.02,22,8,0,Math.PI*2,0,1.35),b,{pos:[s*(.02+k*.09),.01-k*.02,0],rot:[0,0,-s*(.45+k*.35)],scale:[1,.85,1.1],color:k?'#5d3f2a':'#6b4830',s:30,w,fn:(col,p,m,i)=>col.multiplyScalar(i%2?1:.86)});
    for(let k=0;k<3;k++)horn(c,b,[[s*(.0+k*.07),.15-k*.02,(k-1)*.03],[s*(.03+k*.085),.23-k*.02,(k-1)*.04],[s*(.08+k*.09),.29-k*.03,(k-1)*.03]],.022,'#e2d3b0')}
  for(const s of ['l','r'])c.add(cyl(.092,.108,.11,16),'armlo'+s,{pos:[(s==='l'?1:-1)*.2,0,.024],rot:[0,0,(s==='l'?-1:1)*Math.PI/2],color:'#3a271b'});
  await weapon(c,KN+'Club','r',{len:1.05,grip:.2,wide:1.35,colors:{Wood:'#6a4a30',Black:['#4b525b','m']}});
  return c.write('dau')}

/* ---------- ұсақ жаулар ---------- */
async function minion(){ // жын: арық, сұр тәнді, көзі жанған
  const skin='#93b59b',rag='#5a4a3e';
  const tone=(col,p)=>mixc(col,'#3e5a55',.7*ss(.45,.8,Math.abs(p.x))+.5*ss(.5,.0,p.y));
  const c=await new Char().base({[M+'Punk']:{Punk_Body:{Black:'#5d4a3a',White:[skin,'c',tone],Skin:[skin,'c',tone]},Punk_Legs:{Skin:[skin,'c',tone],LightBlue:rag},Punk_Feet:{Black:[skin,'c',tone],Skin:[skin,'c',tone]}},[M+'King']:{King_Head:{Gold:null,Hair_White:null,Skin:skin,Eye:'#101010'}}});
  c.morph({armupl:[1.08,.8,.8],armupr:[1.08,.8,.8],armlol:[1.18,.82,.82],armlor:[1.18,.82,.82],handl:[1.3,1,1.15],handr:[1.3,1,1.15],legupl:[.88,1,.88],legupr:[.88,1,.88],leglol:[.86,1,.86],leglor:[.86,1,.86],spine1:[.86,1,.84],spine2:[.94,1,.92],neck:[.85,1.1,.85],head:[1.02,1.02,1.04]}).fit().hide(.76,.95).fingers({l:'claw',r:'claw'});
  eyes(c,'#9dff6a');
  for(const s of [-1,1]){horn(c,'head',[[s*.06,.19,.03],[s*.1,.25,.02],[s*.105,.31,-.03]],.018,'#d6cba8');horn(c,'head',[[s*.095,.1,0],[s*.15,.13,-.02],[s*.2,.17,-.05]],.022,skin)}
  skirt(c,{y0:.99,y1:.62,a:[.135,.105],b:[.19,.165],gap:.05,color:rag,wave:.08,n:22});
  return c.write('minion')}
async function rogue(){ // қарақшы: қара-қызыл капюшон, қос қанжар
  const cloth='#7a2836',dark='#3d3644',skin='#caa184';
  const c=await new Char().base({[W+'Medieval']:{Medieval_Body:{Black:dark,LightBrown:cloth,DarkBrown:'#3a2a26',Skin:'#3a2a26',Gold:['#c79a45','m'],Metal:['#7f8791','m']},Medieval_Feet:{LightBrown:'#3a2a26',DarkBrown:dark},Medieval_Legs:{Black:dark},Medieval_Head:{Black:dark,DarkBrown:cloth,Skin:skin,Brown:'#120c0c',White:'#1b1518'}}});
  c.morph({head:[.97,1,.97]}).fit().fingers({l:'fist',r:'fist'});
  eyes(c,'#ff5a3a',{y:.1,x:.036,z:.104,r:.011});
  c.add(sheet((u,v)=>{const q=-1.25+u*2.5;return [Math.sin(q)*(.088+.02*v),.078-v*.11,Math.cos(q)*(.108+.012*v)]},12,3,.008),'head',{color:dark,s:70}); // бетперде
  cape(c,{w0:.13,w1:.24,len:.78,color:cloth,ragged:.12,z:-.115});
  for(const s of 'lr')await weapon(c,MW+'Dagger',s,{len:.5,grip:.15,tilt:.15,colors:{Steel:['#c9d2d8','m'],LightSteel:['#e6edf0','m'],DarkSteel:['#7f8791','m'],DarkWood:'#2a1c16',LightWood:'#4a3024'}});
  return c.write('rogue')}
async function brute(){ // дүлей: жалаңаш иық, мүйізді дулыға, қос жүзді балта
  const skin='#a8694c',iron='#6d747c',hide='#4a3226';
  const c=await new Char().base({[M+'Punk']:{Punk_Body:{Black:hide,White:'#6b4636',Skin:skin},Punk_Legs:{Skin:skin,LightBlue:'#3b3436'},Punk_Feet:{Black:'#2a211e',Skin:skin}},[M+'King']:{King_Head:{cut:underHelm,Gold:null,Hair_White:'#7a2f1c',Skin:skin,Eye:'#120c0c'}}});
  const leg=[1.22,.95,1.22];
  c.morph({spine1:[1.2,1,1.3],spine2:[1.32,1,1.35],spine3:[1.36,1.04,1.3],hips:[1.18,1,1.2],shl:[1.35,1.2,1.2],shr:[1.35,1.2,1.2],armupl:[1.08,1.5,1.5],armupr:[1.08,1.5,1.5],armlol:[1.08,1.4,1.4],armlor:[1.08,1.4,1.4],handl:[1.2,1.25,1.25],handr:[1.2,1.25,1.25],legupl:leg,legupr:leg,leglol:leg,leglor:leg,footl:[1.2,1,1.2],footr:[1.2,1,1.2],neck:[1.5,.85,1.5]}).fit().hide(.76,.97).fingers({r:'fist',l:'fist'});
  c.add(lathe([[.126,-.035],[.13,.0],[.12,.06],[.09,.1],[.04,.125],[0,.13]],18),'head',{pos:[0,.155,.0],scale:[1,1,1.12],color:iron,m:'m',s:50});c.add(new T.BoxGeometry(.03,.1,.02),'head',{pos:[0,.12,.138],rot:[.1,0,0],color:iron,m:'m'});c.add(torus(.128,.012,6,22),'head',{pos:[0,.135,0],rot:[Math.PI/2,0,0],scale:[1,1.12,1],color:'#b5652a',m:'m'});
  for(const s of [-1,1]){horn(c,'head',[[s*.11,.17,0],[s*.2,.2,.01],[s*.26,.27,.03],[s*.25,.37,.05]],.036,'#e2d3b0');c.add(new T.SphereGeometry(.12,14,7,0,Math.PI*2,0,1.3),s>0?'armupl':'armupr',{pos:[s*.05,.04,0],rot:[0,0,-s*.5],color:s>0?iron:hide,m:s>0?'m':'c'});for(let k=0;k<3;k++)if(s>0)c.add(cone(.02,.09,6),'armupl',{pos:[.06+k*.045,.17-k*.035,0],rot:[0,0,-.4-k*.35],color:'#e2d3b0'})}
  skirt(c,{y0:1.0,y1:.58,a:[.19,.155],b:[.26,.235],gap:.12,color:'#7a2f1c',trim:hide,band:.12,wave:.04});belt(c,{y:1.0,r:[.2,.166],color:hide,h:.075});
  await weapon(c,MW+'Axe_Double','r',{len:1.15,grip:.25,colors:{Steel:['#9aa3ab','m'],LightSteel:['#dfe6ea','m'],DarkWood:'#2f1f18',LightWood:'#5b3a26'}});
  return c.write('brute')}
async function shaman(){ // бақсы: көк шапан, бұғы мүйізі, көк от таяғы
  const robe='#3d5a80',skin='#8e9aa8';
  const c=await new Char().base({[M+'Suit']:{Suit_Body:{'*':robe,Skin:skin},Suit_Legs:{'*':'#23283a'},Suit_Feet:{'*':'#2a2420'}},[M+'King']:{King_Head:{Gold:null,Hair_White:'#c9d3dd',Skin:skin,Eye:'#101018'}}});
  c.fit().hide(.4,.98).fingers({r:'fist',l:'open'}); eyes(c,'#7fe0ff');
  skirt(c,{y0:1.0,y1:.1,a:[.145,.115],b:[.29,.28],gap:.04,color:robe,trim:'#c9b98a',band:.06,wave:.025,n:28});
  mantle(c,{color:'#cfc2a4',kx:1.05,kz:1.15,drop:.27,rag:.03,open:.15,n:36,thick:.024});
  belt(c,{y:1.0,r:[.152,.126],color:'#c9b98a',h:.05,buckle:'#7fe0ff'});
  c.add(torus(.118,.017,7,22),'head',{pos:[0,.16,0],rot:[Math.PI/2,0,0],scale:[1,1.12,1],color:'#8c5a34'});
  for(const s of [-1,1]){const b='#e6dcc2';horn(c,'head',[[s*.07,.2,0],[s*.13,.3,-.03],[s*.22,.38,-.03],[s*.24,.52,.03]],.02,b);horn(c,'head',[[s*.13,.3,-.03],[s*.12,.38,.05],[s*.14,.44,.09]],.014,b);horn(c,'head',[[s*.21,.375,-.03],[s*.3,.42,.0],[s*.34,.5,.02]],.013,b)}
  cape(c,{w0:.15,w1:.27,len:1.0,color:'#2c4265',ragged:.08});
  staff(c,'r',{wood:'#6b4a30',glow:'#6fd8ff',horn:true});
  return c.write('shaman')}

/* ---------- клиптер: hit — соққы сәті, at — клиптегі орны (батырда .42, қалғанында .5) ---------- */
const down=k=>(L)=>{L.handr.multiply(new T.Quaternion().setFromAxisAngle(V(0,1,0),-k))};
const TORCH=[{clip:'Idle_Torch_Loop',loop:1,m:1,sides:'r'}];
const S=(...x)=>x, turnBy=(q,a)=>q.multiply(new T.Quaternion().setFromAxisAngle(V(1,0,0),a));
const gait=(p,m,arms)=>Object.fromEntries(Object.entries(m).map(([k,c])=>[p+k,{segs:[S(c)],loop:1,arms}]));
const CLIPS={
  idle:{segs:[S('Idle_Loop')],loop:1,edit:down(.45)}, guard:{segs:[S('Sword_Idle')],loop:1}, run:{segs:[S('Sprint_Loop')],loop:1,edit:down(.35)}, jog:{segs:[S('Jog_Fwd_Loop')],loop:1,edit:down(.3)}, walk:{segs:[S('Walk_Loop')],loop:1,edit:down(.3)},
  h1:{segs:[S('Sword_Regular_A'),S('Sword_Regular_A_Rec',0,.3)],hit:'auto',at:.42,dur:.62}, h2:{segs:[S('Sword_Regular_B'),S('Sword_Regular_B_Rec',0,.3)],hit:'auto',at:.42,dur:.66}, h3:{segs:[S('Sword_Regular_C',0,1.35)],hit:.7,at:.42,dur:1.1},
  cast:{segs:[S('Spell_Simple_Enter',.1),S('Spell_Simple_Shoot',0,.4)],hit:.42,at:.4}, hraise:{segs:[S('Celebration',.05,1.3)],hit:.55,at:.4,dur:1},
  roll:{segs:[S('Roll',.12,1.12)]}, jump:{segs:[S('Jump_Start',.14,1.33)]},
  hitA:{segs:[S('Hit_Chest')]}, hitB:{segs:[S('Hit_Head')]}, hitC:{segs:[S('Hit_Stomach')]},
  deathA:{segs:[S('Death02',0,2)]}, deathB:{segs:[S('Death01',0,1.9)]}, rise:{segs:[S('Zombie_Spawn',.35,2.83)],dur:1.8}, cheer:{segs:[S('Celebration')],loop:1}, roar:{segs:[S('MonsterTransformation')]},
  // жын
  zidle:{segs:[S('Zombie_Idle_Loop')],loop:1}, zrun:{segs:[S('Zombie_Run_Fwd_Loop')],loop:1}, zwalk:{segs:[S('Zombie_Walk_Fwd_Loop')],loop:1}, scratch:{segs:[S('Zombie_Scratch')],hit:.7},
  // қарақшы, дүлей, бақсы
  spinslash:{segs:[S('Sword_Light_C'),S('Sword_Light_C_Rec')],hit:'auto'}, leap:{segs:[S('Sword_UpperCut',.3,.7),S('Sword_GroundPound')],hit:.75,blend:.06},
  sidle:{segs:[S('Idle_Loop')],loop:1,arms:TORCH}, swalk:{segs:[S('Walk_Loop')],loop:1,arms:TORCH},
  sjog:{segs:[S('Jog_Fwd_Loop')],loop:1,arms:TORCH},
  scast:{segs:[S('Spell_Simple_Enter'),S('Spell_Simple_Shoot'),S('Spell_Simple_Exit')],hit:.55,arms:[{clip:'Idle_Torch_Loop',m:1,sides:'r',f:.3},{clip:'Celebration',sides:'r',f:.25,w:u=>.75*ss(.08,.36,u)*(1-ss(.44,.6,u))}],edit:(L,u)=>{const a=(ss(.0,.36,u)*-.32+ss(.4,.52,u)*.62)*(1-ss(.65,1,u));L.spine2.multiply(new T.Quaternion().setFromAxisAngle(V(1,0,0),a));L.neck.multiply(new T.Quaternion().setFromAxisAngle(V(1,0,0),-a*.6))}}, sraise:{segs:[S('Celebration',0,1.4)],hit:.62},
  // жезтырнақ
  claw2:{segs:[S('Sword_Light_A'),S('Sword_Light_B'),S('Sword_Light_B_Rec')],hit:.64}, lunge:{segs:[S('Sword_Dash')],hit:.3,at:.36,dur:1.1}, prowl:{segs:[S('Sword_Idle')],loop:1,arms:[{clip:'Spell_Double_Idle_Loop',loop:1,w:.55}]}, stride:{segs:[S('Walk_Formal_Loop')],loop:1},
  // шойынқұлақ, дәу
  slam:{segs:[S('Sword_Heavy_C',.45,.7),S('Sword_Heavy_D')],hit:.9,blend:.05}, clubdown:{segs:[S('OverhandThrow')],hit:.45}, spin:{segs:[S('Sword_Heavy_A'),S('Sword_Heavy_A_Rec')],hit:'auto'},
  heave:{segs:[S('MonsterTransformation')],hit:.75},
  // жалмауыздардың жүрісі: төрт бағыт (табан сырғымайтын жылдамдығы rig.mjs-те өлшенеді)
  ...gait('p',{F:'Jog_Fwd_Loop',B:'Jog_Bwd_Loop',L:'Jog_Left_Loop',R:'Jog_Right_Loop'},[{clip:'Spell_Double_Idle_Loop',loop:1,w:.7}]),
  ...gait('g',{F:'Walk_Fwd_Loop',B:'Walk_Bwd_Loop',L:'Walk_L_Loop',R:'Walk_R_Loop'},[{clip:'Sword_Idle',loop:1,w:.75}]),
  ...gait('z',{B:'Zombie_Walk_Bwd_Loop',L:'Zombie_Walk_L_Loop',R:'Zombie_Walk_R_Loop'}),
  gjog:{segs:[S('Jog_Fwd_Loop')],loop:1,arms:[{clip:'Sword_Idle',loop:1,w:.6}]},
  // соққыға жауап, есеңгіреу
  hitL:{segs:[S('Hit_Shoulder_L')]}, hitR:{segs:[S('Hit_Shoulder_R')]}, stagger:{segs:[S('Idle_Shield_Break')]}, knock:{segs:[S('Hit_Knockback')]}, kipup:{segs:[S('KipUp',.3)]},
  kneel:{segs:[S('PickUp_Kneeling',.1,.55),S('PickUp_Kneeling',.55,.75,{x:4}),S('PickUp_Kneeling',.75,1.7)]}, bow:{segs:[S('PickUp_Kneeling',.55,.7,{x:12})],loop:1},
  // жезтырнақ: жылап тұрады, секіріп тырнайды, құйындай айналады
  cry:{segs:[S('Crying',1.1,3.7)],loop:1}, claw3:{segs:[S('Sword_Light_A',.08),S('Sword_Light_B'),S('Sword_Light_C'),S('Sword_Light_C_Rec',0,.5)],nat:1,hit:.2},
  jumpup:{segs:[S('NinjaJump_Start',.2,.75)]}, jumpair:{segs:[S('NinjaJump_Idle_Loop')],loop:1}, jumpland:{segs:[S('NinjaJump_Land',.45,1.27)]}, dive:{segs:[S('Sword_Aerial_A'),S('Sword_Aerial_A_Rec'),S('Sword_Light_A_Rec',.1)],nat:1,hit:.24}, whirl:{segs:[S('Sword_Aerial_Combo_Loop')],loop:1}, backflip:{segs:[S('BackFlip',.35,1.7)]},
  // мыстан: қалқып жүреді, аяғы бос салбырайды
  hover:{segs:[S('Idle_Loop')],loop:1,arms:TORCH,edit:L=>{for(const s of 'lr'){turnBy(L['legup'+s],s==='l'?.22:.05);turnBy(L['leglo'+s],s==='l'?.5:.3);turnBy(L['foot'+s],.6)}}},
  sstream:{segs:[S('Spell_Double_Enter'),...Array(7).fill(S('Spell_Double_Shoot_Loop')),S('Spell_Double_Exit')],nat:1,hit:.63}, sslam:{segs:[S('Sword_Regular_C',0,1.6)],nat:1,hit:.66},
  // шойынқұлақ: балға комбосы, сүзе жүгіру
  ham2:{segs:[S('Sword_Heavy_A'),S('Sword_Heavy_B'),S('Sword_Heavy_B_Rec')],nat:1,hit:.42}, ham4:{segs:[S('Sword_Heavy_A'),S('Sword_Heavy_B'),S('Sword_Heavy_C'),S('Sword_Heavy_D',.1,2.1)],nat:1,hit:.42}, ham1:{segs:[S('Sword_Heavy_A'),S('Sword_Heavy_A_Rec',0,.8)],nat:1,hit:.42},
  ramrun:{segs:[S('Sprint_Shield_Loop')],loop:1}, rampose:{segs:[S('Shield_Dash',0,.3)]}, block:{segs:[S('Sword_Block')]},
  // дәу: отырады, тұрады, тас көтеріп лақтырады, теуіп жер сілкінтеді
  sit:{segs:[S('GroundSit_Idle_Loop')],loop:1}, getup:{segs:[S('GroundSit_Exit',.7)]}, pickL:{segs:[S('PickUp_Kneeling',.1,1.05,{m:1})],nat:1,hit:.5}, throwL:{segs:[S('OverhandThrow',.1,1.2,{m:1})],nat:1,hit:.25}, stomp:{segs:[S('Kick',.25,1.05)],nat:1,hit:.58}, clubslam:{segs:[S('Zombie_Scratch',.35,1.8)],nat:1,hit:.28}, pound:{segs:[S('Sword_Heavy_D',.3,.95),S('Sword_Heavy_D',.3,.95,{rev:1,x:.75})],loop:1},
};
const only=process.argv.slice(2), out={}, MAKE={hero,zhez,mystan,shoyin,dau,minion,rogue,brute,shaman};
if(!only.length||only.includes('anim')){const cl=Object.entries(CLIPS).map(([n,o])=>{const c=makeClip(n,o);console.log(n,c.D.toFixed(2),'соққы',c.hit?.toFixed?.(2)??'');return c});out.anim=await writeAnims(cl)}
for(const n in MAKE)if(!only.length||only.includes(n))out[n]=await MAKE[n]();
// models.js: ескі кейіпкер жолдарын алып, жаңасын қосу
const OLD=['hero','zhez','barb','minion','srogue','warrior','mystan'], keep=fs.readFileSync('models.js','utf8').split('\n').filter(l=>{const m=l.match(/^MODELS\.(\w+)=/);return l&&!(m&&(out[m[1]]||!only.length&&OLD.includes(m[1])||['barb','srogue','warrior'].includes(m[1])))});
fs.writeFileSync('models.js',[...keep,...Object.entries(out).map(([n,b])=>`MODELS.${n}="${Buffer.from(b).toString('base64')}";`)].join('\n')+'\n');
console.log('models.js',(fs.statSync('models.js').size/1024|0)+'KB');
