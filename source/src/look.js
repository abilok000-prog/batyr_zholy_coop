// look.js: батырдың сыртқы түрі мен қолындағы қару
// LOOKS — таңдауға болатын нәрселер; applyLook(actor,look) киімін ауыстырады; setArm(actor,id) қолына қару береді; muzzle(actor,out) — қарудың ұшы (әлемдегі нүкте)
import {THREE,LIB,CLIPS,Actor} from './core.js';
import {clone as skClone} from 'three/examples/jsm/utils/SkeletonUtils.js';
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

/* ---------- сабақ кейіпкері: сайттағы мальчик не қыз (packs/kids.js) ---------- */
// меш аты — <кім>__<киім>__<деталь>. Керекті бөліктер материалы бойынша біріктіріледі: он шақты меш орнына 2–4
const PART=/^(all|boy|girl)__(.+?)__([^_]+)/;
// list: [геометрия, ортақ кеңістікке көшіретін матрица]
function join(list){ // мәндері сығылған түрде әртүрлі сақталуы мүмкін, сондықтан оқып шығып қайта жинаймыз
  const g=new THREE.BufferGeometry(),n=list.reduce((a,[q])=>a+q.attributes.position.count,0),idx=[],P=new THREE.Vector3();let at=0;
  for(const name in list[0][0].attributes){const w=list[0][0].attributes[name].itemSize,out=new (name==='skinIndex'?Uint16Array:Float32Array)(n*w);let o=0;
    for(const [q,m] of list){const a=q.attributes[name];for(let i=0;i<q.attributes.position.count;i++){if(name==='position'){P.fromBufferAttribute(a,i).applyMatrix4(m).toArray(out,o);o+=3}else for(let k=0;k<w;k++)out[o++]=a&&k<a.itemSize?a.getComponent(i,k):1}}
    g.setAttribute(name,new THREE.BufferAttribute(out,w))}
  for(const [q] of list){for(let i=0;i<q.index.count;i++)idx.push(q.index.getX(i)+at);at+=q.attributes.position.count}
  g.setIndex(idx);return g;
}
function kid(who,outfit){
  const root=skClone(LIB.kids.scene),sets=new Map(),drop=[],face=new THREE.Box3();let bones=null;
  root.updateMatrixWorld(true);
  root.traverse(o=>{
    if(!o.isSkinnedMesh)return;const m=PART.exec(o.name)||PART.exec(o.parent.name);drop.push(o);
    if(!m||m[1]!=='all'&&m[1]!==who||m[2]!=='any'&&m[2]!==outfit)return;
    if(m[3]==='face'){const K=o.skeleton,i=K.bones.findIndex(b=>b.name==='head');face.setFromBufferAttribute(o.geometry.attributes.position).applyMatrix4(new THREE.Matrix4().multiplyMatrices(K.boneInverses[i],o.bindMatrix))}   // бастың өлшемі (clearHead)
    bones||=o.skeleton;const lids=m[3]==='lids',key=lids?'lids':o.material.uuid;if(!sets.has(key))sets.set(key,{lids,mat:o.material,list:[]});sets.get(key).list.push(o);
  });
  for(const o of drop)o.removeFromParent();
  const hand={handr:[0,new THREE.Vector3()],handl:[0,new THREE.Vector3()]},P=new THREE.Vector3(),M={};
  for(const n in hand){const i=bones.bones.findIndex(b=>b.name===n);hand[n].i=i;M[n]=bones.boneInverses[i]}
  for(const {lids,mat,list} of sets.values()){
    // сығылған торлардың әрқайсысының өз масштабы бар: бәрін бірінші қаңқаның кеңістігіне келтіреміз
    const g=join(list.map(o=>[o.geometry,bones.boneInverses[0].clone().invert().multiply(o.skeleton.boneInverses[0]).multiply(o.bindMatrix)])),o=new THREE.SkinnedMesh(g,mat);o.name=lids?'lids':'kid_'+mat.name;o.bind(bones,new THREE.Matrix4());o.visible=!lids;root.add(o);
    // алақанның ортасы: қару сол жерге бекітіледі
    const p=g.attributes.position,si=g.attributes.skinIndex,sw=g.attributes.skinWeight;
    for(let v=0;v<p.count;v++)for(const n in hand)for(let k=0;k<4;k++)if(sw.getComponent(v,k)>.6&&si.getComponent(v,k)===hand[n].i){hand[n][1].add(P.fromBufferAttribute(p,v).applyMatrix4(M[n]));hand[n][0]++}
  }
  return {scene:root,skull:[face.getCenter(new THREE.Vector3()),face.getSize(new THREE.Vector3()).multiplyScalar(.5)],grip:Object.fromEntries(Object.entries(hand).map(([n,[k,s]])=>[n,k?s.divideScalar(k).toArray():null]))};
}
// ойынның қимылдары ортақ (қаңқа бірдей), тұруы, қуанышы мен сәлемі балалардың өзінікі
const KID={Idle:'kid_idle',Cheer:'kid_cheer',Death_A:'kneel',Spellcast_Raise:'hraise',Spellcast_Long:'hraise',Spellcast_Summon:'hraise'};
export function kidActor(){
  const me=window.EDU.hero?.()||{},who=me.girl?'girl':'boy';let outfit='coat';LIB.kids.scene.traverse(o=>{if(PART.exec(o.name)?.[2]===me.outfit)outfit=me.outfit});
  const id='kid:'+who+':'+outfit;
  LIB[id]||=kid(who,outfit);
  const a=new Actor(id,{scale:1.06,rate:1.3,lean:.1,cape:.06,neck:-.1,clips:Object.fromEntries(Object.entries(KID).filter(([,c])=>CLIPS[c]))});
  a.lids=a.bone('lids');a.grip=LIB[id].grip;a.skull=LIB[id].skull;return a;
}
// клиптер ересек батырға жасалған, баланың басы үлкенірек: қол басына кіріп кетсе, иығынан сәл бұрып, бастың бетіне шығарамыз.
// Тек сурет салынар алдында; қайтарған функция сүйектерді бұрынғы қалпына келтіреді (клиптер мен қабаттар бұзылмайды)
const HP=new THREE.Vector3(),SP=new THREE.Vector3(),V1=new THREE.Vector3(),V2=new THREE.Vector3(),HM=new THREE.Matrix4(),HI=new THREE.Matrix4(),QW=new THREE.Quaternion(),QD=new THREE.Quaternion();
const PAD=.1,PROBE=[['hand',null],['armlo',.5],['armlo',.1]];   // жұдырық, білектің ортасы, шынтақ
export function clearHead(actor){
  if(!actor.skull)return null;const [c,r]=actor.skull,back=[];actor.root.updateMatrixWorld(true);HM.copy(actor.bone('head').matrixWorld);HI.copy(HM).invert();
  for(const s of ['r','l']){
    const arm=actor.bone('armup'+s),was=arm.quaternion.clone();let moved=false;
    for(let i=0;i<6;i++){let hit=false;
      for(const [n,u] of PROBE){const b=actor.bone(n+s);
        if(u===null)HP.fromArray(actor.grip['hand'+s]||[0,0,0]);else HP.copy(actor.bone('hand'+s).position).multiplyScalar(u);
        HP.applyMatrix4(b.matrixWorld);V1.copy(HP).applyMatrix4(HI).sub(c);const k=Math.hypot(V1.x/(r.x+PAD),V1.y/(r.y+PAD),V1.z/(r.z+PAD));if(k>=1||k<.01)continue;
        V2.copy(V1).divideScalar(k).add(c).applyMatrix4(HM);SP.setFromMatrixPosition(arm.matrixWorld);HP.sub(SP).normalize();V2.sub(SP).normalize();
        QD.setFromUnitVectors(HP,V2);arm.parent.getWorldQuaternion(QW);arm.quaternion.premultiply(QW.clone().invert().multiply(QD).multiply(QW));arm.updateMatrixWorld(true);hit=moved=true}
      if(!hit)break}
    if(moved)back.push(()=>arm.quaternion.copy(was));
  }
  return back.length?()=>back.forEach(f=>f()):null;
}

/* ---------- қару ---------- */
// [ұшы жоғары көтерілу бұрышы, сыртқа (арттан көрінсін) бұрылуы, ұшының жуандығы] — қол түсіп тұрғанда
const HOLD={sabre:[-.18,.45,.04],spear:[.55,.12,.07],rifle:[0,.42,.08],tesla:[.6,.3,.09],poison:[.7,.45,.13],vine:[.95,.25,.12],earth:[.95,.25,.1],
  blade:[.35,.5,.12],stars:[.15,.45,.2],quill:[.55,.35,.1],voice:[0,.45,.22],gavel:[.45,.3,.15],shield:[0,0,.03],code:[.5,.35,.12]};
const HAND={r:[-.095,-.022,.012],l:[.095,-.022,.012]};
let mats;
// бір атлас: қару денесіне бір материал, жарқырайтын жерлерге бір материал; геометрия бәріне ортақ
// информатика (сабақта): код планшеті, екі жағында да жарық экран
function tablet(){
  const c=document.createElement('canvas');c.width=192;c.height=256;const g=c.getContext('2d'),W=192,H=256,bar=(x,y,w,q)=>{g.fillStyle=q;g.beginPath();g.roundRect?g.roundRect(x,y,w,13,6):g.rect(x,y,w,13);g.fill()};
  const bg=g.createLinearGradient(0,0,0,H);bg.addColorStop(0,'#0d4a6e');bg.addColorStop(1,'#07243c');g.fillStyle=bg;g.fillRect(0,0,W,H);
  g.fillStyle='#bff6ff';g.font='700 66px ui-monospace,Menlo,Consolas,monospace';g.textAlign='center';g.textBaseline='middle';g.fillText('</>',W/2,66);
  [[22,122,70,'#55e6ff'],[100,122,46,'#ffd35a'],[42,148,92,'#8dffb4'],[42,174,54,'#ff8fb3'],[104,174,40,'#55e6ff'],[22,200,58,'#55e6ff'],[88,200,74,'#c9d8ff']].forEach(r=>bar(...r));
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  const n=new THREE.Group(),w=.3,h=.4,box=new THREE.Mesh(new THREE.BoxGeometry(w,.026,h),new THREE.MeshPhongMaterial({color:0xdfe5ee,specular:0x99a0ad,shininess:40})),lit=new THREE.MeshBasicMaterial({map});box.position.z=.2;n.add(box);
  for(const s of [1,-1]){const q=new THREE.Mesh(new THREE.PlaneGeometry(w-.035,h-.035),lit);q.rotation.set(-s*Math.PI/2,0,s>0?Math.PI:0);q.position.set(0,s*.0145,.2);n.add(q)}
  const t=new THREE.Object3D();t.name='tip';t.position.set(0,0,.36);n.add(t);return n;
}
let slab=null;
function weapon(id){
  if(id==='code')return (slab||=tablet()).clone();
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
  const h=new THREE.Group(), w=weapon(id); h.add(w);if(actor.grip)w.scale.multiplyScalar(.88);   // баланың қолы кішірек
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
  const R=actor.grip?.handr||HAND.r,L=actor.grip?.handl||HAND.l;
  actor.held=[holder(actor,id,'handr',R)];
  if(id==='spear')actor.held.push(holder(actor,'shield','handl',[L[0]-.06,L[1]+.085,L[2]]));
}
export function muzzle(actor,out){
  const t=actor.held?.[0].getObjectByName('tip');
  if(t)return t.getWorldPosition(out);
  return actor.bone('handr').getWorldPosition(out);
}
