// look.js: батырдың сыртқы түрі мен қолындағы қару
// LOOKS — таңдауға болатын нәрселер; applyLook(actor,look) киімін ауыстырады; setArm(actor,id) қолына қару береді; muzzle(actor,out) — қарудың ұшы (әлемдегі нүкте)
import {THREE,LIB} from './core.js';
// бірінші нұсқа — әдепкі (қазіргі түрі); need — ашылатын деңгей
const o=(id,name,color,need)=>({id,name,...(color&&{color}),...(need&&{need:{level:need}})});
export const LOOKS=[
  {id:'coat',name:'Киім түсі',options:[o('teal','Көгілдір','#1f6f7c'),o('blue','Көк','#27508f'),o('red','Қызыл','#8e2b2b'),o('green','Жасыл','#3d6b2f'),o('purple','Күлгін','#5b3579'),o('black','Қара','#2b2d36'),o('white','Ақ','#d9d2c0',3),o('gold','Алтын','#c4912e',6)]},
  {id:'cape',name:'Жамылғы',options:[o('red','Қызыл','#a5392e'),o('blue','Көк','#2c5aa0'),o('green','Жасыл','#2f6b45'),o('black','Қара','#25232b'),o('white','Ақ','#e4ddca'),o('purple','Хан күлгіні','#6a2f8a',4),o('none','Жоқ')]},
  {id:'head',name:'Дулыға',options:[o('helmet','Дулыға'),o('bork','Бөрік'),o('tymak','Тымақ'),o('none','Жалаңбас'),o('crown','Алтын тәж',null,8)]},
  {id:'armor',name:'Сауыт',options:[o('steel','Болат','#c3cbd1'),o('dark','Қара болат','#4a515c'),o('bronze','Қола','#b07a48'),o('gold','Алтын сауыт','#f0b93c',5)]},
  {id:'hair',name:'Шаш',options:[o('short','Қысқа'),o('braid','Өрім')]},
  {id:'hairColor',name:'Шаш түсі',options:[o('black','Қара','#241712'),o('brown','Қоңыр','#5a3218'),o('red','Жирен','#9a4a1c'),o('grey','Ақ шалған','#a9a49c')]},
  {id:'beard',name:'Сақал',options:[o('none','Жоқ'),o('short','Қысқа сақал'),o('long','Ұзын сақал')]},
  {id:'skin',name:'Тері реңі',options:[o('wheat','Бидай өңді','#c98f63'),o('light','Ақшыл','#e2b18a'),o('tan','Күнге күйген','#a96e45'),o('dark','Қара торы','#7d4e30')]}];
// hero торындағы бөлік нөмірлері (chars.mjs COLOR_0.a ішіне жазады) және түсі ауысатын бөліктердің бастапқы түсі
const HELM=7,CAPE=[2,8],TINT={1:['coat','#1f6f7c'],2:['cape','#a5392e'],3:['skin','#c98f63'],4:['hairColor','#241712'],5:['armor','#c3cbd1']};
const group=id=>LOOKS.find(g=>g.id===id), opt=(g,id)=>g.options.find(x=>x.id===id)||g.options[0];
const lum=c=>c.r*.2126+c.g*.7152+c.b*.0722;

/* ---------- киім: бір рет қайта құрылған тор (бас киім де соның ішінде, артық салу шақыруы жоқ) ---------- */
const cache=new Map();
function build(mesh,base,v,metal){
  const A=base.attributes, pos=[],nor=[],col=[],si=[],sw=[],idx=[], c=new THREE.Color(), p=new THREE.Vector3(), n=new THREE.Vector3(), tint={};
  for(const [part,[key,from]] of Object.entries(TINT)){const g=group(key),s=opt(g,v[key]);if(s!==g.options[0])tint[part]=[new THREE.Color(s.color),lum(new THREE.Color(from))]}
  const part=i=>A.color.itemSize>3?Math.round((1-A.color.getW(i))*255):0;
  for(let i=0;i<A.position.count;i++){
    pos.push(A.position.getX(i),A.position.getY(i),A.position.getZ(i));nor.push(A.normal.getX(i),A.normal.getY(i),A.normal.getZ(i));
    c.setRGB(A.color.getX(i),A.color.getY(i),A.color.getZ(i));const t=tint[part(i)];if(t){const k=lum(c)/t[1];c.copy(t[0]).multiplyScalar(k)}col.push(c.r,c.g,c.b);
    for(let k=0;k<4;k++){si.push(A.skinIndex.getComponent(i,k));sw.push(A.skinWeight.getComponent(i,k))}}
  const I=base.index;for(let i=0;i<I.count;i+=3){const q=part(I.getX(i));if(q===HELM&&v.head!=='helmet'||CAPE.includes(q)&&v.cape==='none')continue;idx.push(I.getX(i),I.getX(i+1),I.getX(i+2))}
  // қосымша пішіндер: бас буынының кеңістігінен тордың кеңістігіне
  const sk=mesh.skeleton, bone=name=>sk.bones.findIndex(b=>b.name===name), head=bone('head'), back=bone('spine3');
  const M=new THREE.Matrix4().multiplyMatrices(sk.boneInverses[head],mesh.bindMatrix).invert(), N=new THREE.Matrix3().getNormalMatrix(M);
  const hair=new THREE.Color(opt(group('hairColor'),v.hairColor).color);
  const add=(name,keep)=>{
    const src=LIB.looks.scene.getObjectByName(name);src.updateWorldMatrix(true,false);const W=src.matrixWorld,NW=new THREE.Matrix3().getNormalMatrix(W),g=src.geometry,B=g.attributes,first=pos.length/3,local=[];
    for(let i=0;i<B.position.count;i++){p.fromBufferAttribute(B.position,i).applyMatrix4(W);local.push([p.x,p.y,p.z]);
      const down=Math.min(1,Math.max(0,(.04-p.y)/.16));   // мойыннан төмені (өрім) арқамен бірге қозғалады
      p.applyMatrix4(M);pos.push(p.x,p.y,p.z);n.fromBufferAttribute(B.normal,i).applyMatrix3(NW).applyMatrix3(N).normalize();nor.push(n.x,n.y,n.z);
      c.setRGB(B.color.getX(i),B.color.getY(i),B.color.getZ(i));if(Math.abs(c.r-c.b)<.004&&Math.abs(c.r-c.g)<.004)c.multiply(hair);col.push(c.r,c.g,c.b);   // сұр = шаш
      si.push(head,back,0,0);sw.push(1-down,down,0,0)}
    const J=g.index;for(let i=0;i<J.count;i+=3){const t=[J.getX(i),J.getX(i+1),J.getX(i+2)];if(!keep||keep(t.map(j=>local[j])))idx.push(first+t[0],first+t[1],first+t[2])}
  };
  // тәждің алтыны жылтыр торға, қалғаны күңгірт торға
  if(metal){if(v.head==='crown')add('hat_crown',t=>t.some(q=>q[1]>.162&&Math.hypot(q[0],q[2]-.008)>.1))}
  else{
    if(v.head==='bork'||v.head==='tymak'){add('hat_'+v.head);add('hair_short',t=>t.every(q=>q[1]<.19))}
    if(v.head==='none'||v.head==='crown')add('hair_short');
    if(v.hair==='braid')add('hair_braid',t=>t.every(q=>q[1]<.06&&q[2]<-.08));
    if(v.beard!=='none')add('beard_'+v.beard);
  }
  const g=new THREE.BufferGeometry(),f=(a,k)=>new THREE.Float32BufferAttribute(a,k);
  g.setAttribute('position',f(pos,3));g.setAttribute('normal',f(nor,3));g.setAttribute('color',f(col,3));g.setAttribute('skinWeight',f(sw,4));g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(si,4));g.setIndex(idx);
  return g;
}
export function applyLook(actor,look){
  const v={};for(const g of LOOKS)v[g.id]=opt(g,look?.[g.id]).id;
  const plain=LOOKS.every(g=>v[g.id]===g.options[0].id), key=LOOKS.map(g=>v[g.id]).join();
  if(actor.lookKey===key)return; actor.lookKey=key;
  actor.model.traverse(m=>{
    if(!m.isSkinnedMesh)return;
    const base=m.userData.base||(m.userData.base=m.geometry);
    if(plain){m.geometry=base;return}
    const k=key+'|'+base.id;let g=cache.get(k);
    if(!g){g=build(m,base,v,m.material.name==='m');cache.set(k,g);if(cache.size>8){const [old,first]=cache.entries().next().value;cache.delete(old);first.dispose()}}
    m.geometry=g;
  });
}

/* ---------- қару ---------- */
// [ұшы жоғары көтерілу бұрышы, сыртқа (арттан көрінсін) бұрылуы, ұшының жуандығы] — қол түсіп тұрғанда
const HOLD={sabre:[-.18,.45,.04],spear:[.55,.12,.07],rifle:[0,.42,.08],tesla:[.6,.3,.09],poison:[.7,.45,.13],vine:[.95,.25,.12],earth:[.95,.25,.1],
  blade:[.35,.5,.12],stars:[.15,.45,.2],quill:[.55,.35,.1],voice:[0,.45,.22],gavel:[.45,.3,.15],shield:[0,0,.03]};
const HAND={r:[-.095,-.022,.012],l:[.095,-.022,.012]};
let mats;
// бір атлас: қару денесіне бір материал, жарқырайтын жерлерге бір материал; геометрия бәріне ортақ
function weapon(id){
  const node=LIB.arms.scene.getObjectByName('arm_'+id).clone();
  if(!mats){let map;LIB.arms.scene.traverse(x=>{map||=x.material?.map});
    mats={body:new THREE.MeshPhongMaterial({map,specular:0x55565c,shininess:34}),glow:new THREE.MeshBasicMaterial({map,color:new THREE.Color(1.08,1.08,1.08)})}}
  for(const ch of [...node.children])if(ch.name.startsWith('tip')){const t=new THREE.Object3D();t.name='tip';t.position.copy(ch.position);node.remove(ch);node.add(t)}
  node.traverse(x=>{if(x.isMesh){x.material=x.name.startsWith('glow')?mats.glow:mats.body;x.castShadow=false;x.frustumCulled=false}});
  return node;
}
const UP=new THREE.Vector3(),D=new THREE.Vector3(),AX=new THREE.Vector3(),Q=new THREE.Quaternion(), angle=c=>Math.acos(Math.max(-1,Math.min(1,c)));
const AIM={rifle:1,voice:1},FW=new THREE.Vector3(),SD=new THREE.Vector3(),TOP=new THREE.Vector3(0,1,0),PV=new THREE.Vector3(),PV2=new THREE.Vector3(),QA=new THREE.Quaternion(),QP=new THREE.Quaternion(),MX=new THREE.Matrix4();
// ұстағыш: қару жерге кіріп бара жатса, ұшы мен түбін жер бетіне көтереді (құлағанда, еңкейгенде)
function holder(actor,id,side,offset){
  const [up,out,thick]=HOLD[id];
  const h=new THREE.Group(), w=weapon(id); h.add(w);
  h.updateMatrixWorld(true);const bx=new THREE.Box3().setFromObject(w);
  const ends=(id==='shield'?[[.34,0,0],[-.34,0,0],[0,0,.34],[0,0,-.34]]:[[0,0,bx.max.z],[0,0,bx.min.z]]).map(e=>new THREE.Vector3(...e));
  h.position.set(...offset); const base=new THREE.Quaternion().setFromEuler(new THREE.Euler(-out,up,0)); h.quaternion.copy(base);
  h.updateMatrixWorld=function(force){
    const e=this.parent.matrixWorld.elements, s=Math.hypot(e[1],e[5],e[9]), floor=actor.root.position.y+.04;
    UP.set(e[1]/s,e[5]/s,e[9]/s);this.quaternion.copy(base);
    this.position.set(...offset);
    const low=(floor+Math.min(thick,.14)-e[13])/s-UP.dot(this.position);if(low>0)this.position.addScaledVector(UP,low);   // қол жерде жатса, ұстағышты да көтереді
    for(let i=0;i<ends.length*2;i++){   // екі өтім: бір ұшын көтергенде екіншісі түсіп кетпесін
      D.copy(ends[i%ends.length]).applyQuaternion(this.quaternion);const len=D.length();if(len<.05)continue;
      const need=(floor+(i%ends.length?0:thick)-e[13])/s-UP.dot(this.position), have=UP.dot(D);if(have>=need)continue;
      AX.crossVectors(D,UP);if(AX.lengthSq()<1e-8)continue;
      this.quaternion.premultiply(Q.setFromAxisAngle(AX.normalize(),angle(have/len)-angle(need/len)));
    }
    if(AIM[id]&&actor.aimW>.01){ // атқанда ұңғы нысанаға қарайды, қол қимылы бұрып жібермейді
      const y=actor.root.rotation.y;FW.set(Math.sin(y),0,Math.cos(y));SD.set(FW.z,0,-FW.x);MX.makeBasis(TOP,SD.crossVectors(FW,TOP),FW);
      this.parent.matrixWorld.decompose(PV,QP,PV2);QA.setFromRotationMatrix(MX).premultiply(QP.invert());this.quaternion.slerp(QA,actor.aimW);
    }
    THREE.Object3D.prototype.updateMatrixWorld.call(this,force);
  };
  actor.bone(side).add(h);return h;
}
export function setArm(actor,id){
  if(!(id in HOLD)||id==='shield')id='sabre';
  if(actor.arm===id&&actor.held)return;
  actor.held?.forEach(h=>h.removeFromParent());   // геометрия мен материал ортақ, босатудың керегі жоқ
  actor.arm=id;actor._blade=null;
  actor.held=[holder(actor,id,'handr',HAND.r)];
  if(id==='spear')actor.held.push(holder(actor,'shield','handl',[HAND.l[0]-.06,HAND.l[1]+.085,HAND.l[2]]));
}
export function muzzle(actor,out){
  const t=actor.held?.[0].getObjectByName('tip');
  if(t)return t.getWorldPosition(out);
  return actor.bone('handr').getWorldPosition(out);
}
