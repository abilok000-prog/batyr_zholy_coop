// bosses.js: бес жалмауыз — қозғалысы, шабуылдары, екінші кезеңі, соққыға жауабы
import {THREE,rnd,clamp,lerp,angLerp,scene,camera,burst,ARENAS} from './core.js';
import {theme,tn} from './themes.js';
import {bossActor} from './cast.js';
import * as PH from './physics.js';
import * as VX from './vfx.js';
import {squash} from './moves.js';
import {FX,shake,dist,face,drop,dropMark,dropZone,warn,shoot,hurtHero,makeEnemy,clearZones,later,streak} from './fight.js';
import * as FAT from './fatality.js';
const sfx=(n,p)=>UI.sfx(n,p);
// жалмауыздың өз дауысы: roar, atk, hurt, idle, die
const cry=(b,n,vol=1)=>{b.voxT=rnd(2.6,4.6);sfx('b'+b.index+n,{x:b.x,z:b.z,vol})};
export const BOSSES=[
  {key:'zhez',name:'Жезтырнақ',hp:140,dmg:11},
  {key:'mystan',name:'Мыстан кемпір',hp:160,dmg:15},
  {key:'shoyin',name:'Шойынқұлақ',hp:200,dmg:20},
  {key:'dau',name:'Жалғыз көзді дәу',hp:240,dmg:23},
  {key:'aidahar',name:'Жеті басты айдаһар',hp:300,dmg:25}];
// осы жалмауыздан неше рет жеңілді: әр қайта бастағанда соққысы сәл жеңілдейді (0,87 → ең азы 0,6 есе), ойыншы тығырыққа тірелмейді
export const tries=[0,0,0,0,0];
const WINDOW=8, CAP=.34;
// сабақта қалқан сұрақ санына сай: бәріне дұрыс жауап бермейінше бітпейді
const EDU=window.EDU, cap=()=>EDU?1/EDU.count():CAP;
// run/side/back — жүру жылдамдықтары; near — қысып тұратын қашықтығы, orbit — серия арасындағы қашықтығы; turn — бұрылуы; acc — екпіні
// ser — қатарынан неше соққы, rest — серия арасындағы үзіліс (ойыншының ұратын сәті)
const CFG=[
  {run:9.8,side:5.4,back:4.5,near:1.9,orbit:3.4,turn:10,acc:8,ser:2,rest:[.85,1.15],sleep:'cry',gait:{i:'prowl',f:'pF',b:'pB',l:'pL',r:'pR'},col:[0xffb060,0x8a1a30],hurt:0xffb070},
  {run:8.8,side:4.6,back:4,near:2.6,orbit:4.6,turn:7,acc:4.5,ser:2,rest:[.9,1.2],sleep:'hover',gait:{i:'hover'},col:[0xa0ff60,0x3a2a5a],hurt:0xb0ff90},
  {run:9.6,side:3.8,back:2.8,near:2.1,orbit:3.6,turn:5.5,acc:6,ser:2,rest:[.9,1.25],sleep:'bow',gait:{i:'guard',f:['gF','gjog'],b:'gB',l:'gL',r:'gR'},col:[0xffa040,0xc03010],hurt:0xffe0a0},
  {run:9.2,side:3.4,back:2.6,near:2.3,orbit:4,turn:4.4,acc:5,ser:2,rest:[.95,1.3],sleep:'sit',gait:{i:'zidle',f:'zwalk',b:'zB',l:'zL',r:'zR'},col:[0xffc080,0x8a5a30],hurt:0xffb070},
  {run:8.8,side:3,back:2.4,near:2.5,orbit:4.2,turn:3.2,acc:4,ser:2,rest:[.95,1.3],col:[0xffd060,0xe04010],hurt:0xffb070}];
// клиптегі соққы сәттері (сек)
const HIT={claw3:[.15,.52,1.19],dive:[.2],lunge:[.396],scast:[.734],sraise:[.7],sslam:[.67],slam:[1.29],ham1:[.46],ham2:[.46,1.09],ham4:[.46,1.09,1.73,2.48],leap:[.785],pickL:[.5],throwL:[.25],stomp:[.58],pound:[.37],roar:[.9],heave:[1.11]};
const DEAD=[[0xb04a40,0xd98a3a],[0x6a9a5a,0x8a7aa0],[0x56626e,0x8a9ab8],[0xc8b07a,0x8a6a4a],[0x3f7a52,0xd8b060]];
const cols=i=>theme.legend?CFG[i].col:[theme.hot,theme.cold], dead=i=>theme.legend?DEAD[i]:theme.gore;
const V=new THREE.Vector3();
// нысанаға алынған батыр: бірлескен ойында ең жақыны
const foe=G=>G.coop?.foe||G.hero;
const inArena=(b,x,z,m=0)=>{const A=b.arena,l=A.r-b.radius-1-m,d=Math.hypot(x-A.x,z-A.z);return d>l?[A.x+(x-A.x)/d*l,A.z+(z-A.z)/d*l]:[x,z]};

/* ---------- қолындағы тас пен қару ізі ---------- */
let rock=null;
function boulder(){if(rock)return rock;const g=new THREE.IcosahedronGeometry(1.15,1),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=1+Math.sin(x*4+y*3)*Math.cos(z*4-y*2)*.16;p.setXYZ(i,x*k,y*k*.9,z*k)}g.computeVertexNormals();
  rock=new THREE.Mesh(g,new THREE.MeshLambertMaterial({color:0x8a7078,flatShading:true}));rock.castShadow=true;rock.visible=false;scene.add(rock);return rock}
const TN=14,TS=TN*4,ribbon=(()=>{const g=new THREE.BufferGeometry(),P=new Float32Array(TS*6),K=new Float32Array(TS*6),I=[];g.setAttribute('position',new THREE.BufferAttribute(P,3).setUsage(THREE.DynamicDrawUsage));g.setAttribute('color',new THREE.BufferAttribute(K,3).setUsage(THREE.DynamicDrawUsage));
  for(let i=0;i<TS-1;i++)I.push(i*2,i*2+1,i*2+2,i*2+2,i*2+1,i*2+3);g.setIndex(I);
  const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));m.frustumCulled=false;m.visible=false;scene.add(m);
  return {m,P,K,l:Array.from({length:TN},()=>({a:new THREE.Vector3(),b:new THREE.Vector3(),t:9})),c:new THREE.Color()}})();
const REACH=[[.12,.42],[.3,.75],[.45,1.15],[.35,.95]];   // қаруының қолдан басталу және біту қашықтығы (қаңқа өлшемінде)
function trail(b,on,dt){
  const R=ribbon;for(const q of R.l)q.t+=dt;
  if(on&&b.index<4){const hand=b.actor.bone('handr'),[n,f]=REACH[b.index],q=R.l.pop();hand.updateWorldMatrix(true,false);const d=b.index?[0,0]:[-1,0];
    q.a.set(d[0]*n,0,b.index?n:0).applyMatrix4(hand.matrixWorld);q.b.set(d[0]*f,0,b.index?f:0).applyMatrix4(hand.matrixWorld);q.t=0;R.l.unshift(q)}
  let n=0;while(n<TN&&R.l[n].t<.2)n++;R.m.visible=n>1;if(n<2)return;
  R.c.set(cols(b.index)[0]);const cr=(a,b,c,d,t)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);
  for(let i=0;i<TS;i++){const f=Math.min(n-1.001,i/4),q=f|0,t=f-q,A=R.l[Math.max(0,q-1)],B=R.l[q],C=R.l[q+1],D=R.l[Math.min(n-1,q+2)],k=Math.max(0,1-lerp(B.t,C.t,t)/.2)**1.5;
    for(const [e,o] of [['a',0],['b',3]]){R.P[i*6+o]=cr(A[e].x,B[e].x,C[e].x,D[e].x,t);R.P[i*6+o+1]=cr(A[e].y,B[e].y,C[e].y,D[e].y,t);R.P[i*6+o+2]=cr(A[e].z,B[e].z,C[e].z,D[e].z,t)}
    R.K[i*6]=R.K[i*6+1]=R.K[i*6+2]=0;R.K[i*6+3]=R.c.r*k*.8;R.K[i*6+4]=R.c.g*k*.8;R.K[i*6+5]=R.c.b*k*.8}
  R.m.geometry.attributes.position.needsUpdate=R.m.geometry.attributes.color.needsUpdate=true;
}

/* ---------- жасалуы ---------- */
export function makeBoss(i){
  const A=ARENAS[i],a=bossActor(i),B={...BOSSES[i],name:theme.names[i]};
  const shield=new THREE.Mesh(new THREE.IcosahedronGeometry(1,2),new THREE.MeshBasicMaterial({color:0x5ff5e8,wireframe:true,transparent:true,opacity:.14,depthWrite:false}));
  shield.add(new THREE.Mesh(new THREE.IcosahedronGeometry(.98,3),new THREE.MeshBasicMaterial({color:0x40d8ff,transparent:true,opacity:.14,depthWrite:false,blending:THREE.AdditiveBlending})));
  scene.add(shield); shield.visible=false;
  const b={...B,index:i,arena:A,actor:a,shield,x:A.x,z:A.z-5,y:0,maxHp:B.hp,dir:i===0?Math.PI*.75:0,state:'sleep',open:0,rage:0,quizT:0,asked:false,cool:1,winDmg:0,dead:false,deadT:0,sent:false,
    radius:[1.1,1.1,1.6,2,3.8][i],height:[5,5.6,6.6,9,10.5][i],plan:null,hitT:0,hitCd:0,stagCd:0,burn:0,burnT:0,shock:0,spin:0,kx:0,kz:0,
    phase:1,k:1,pw:1,voxT:0,farT:0,vf:0,vs:0,mvT:.4,side:1,lull:0,ser:0,venom:0,shSnd:0,flinch:0,hold:0,lullN:0,slide:null,leap:null,gone:false,lights:0,last:'',pain:0,shT:0,shHit:0,rock:null,force:null,moves:Object.keys(MOVES[i])};
  a.root.position.set(b.x,0,b.z); a.root.rotation.y=b.dir; if(i<4)a.play(CFG[i].sleep); else a.want.sleep=1;
  a.update(0); if(a.anim)a.anim(.5,0,b,0);
  return b;
}
export function removeBoss(b){b.actor.remove();drop(b.shield.children[0]);drop(b.shield);if(rock)rock.visible=false;ribbon.m.visible=false}

/* ---------- шабуыл құралдары. Барлық уақыт b.k қарқынына көбейтіледі ---------- */
// ev: [[сәт, әрекет]...]; turn — шабуыл кезінде бұрылу жылдамдығы; firm — ауыр соққы бөле алмайды
function act(b,name,end,ev=[],o={}){
  b.plan={name,t:0,end:end*b.k,ev:ev.map(([t,f])=>[t*b.k,f]).sort((p,q)=>p[0]-q[0]),i:0,turn:1,an:null,aim:null,...o};return b.plan}
// клип соққысы дәл T сәтіне түседі: баяу қарымдау, жылдам соғу
function swing(b,clip,T,end,{h=HIT[clip],fade=.14}={}){
  const a=b.actor,D=a.dur(clip),p=b.plan;a.play(clip,{once:true,restart:true,fade});a.cur.timeScale=0;T=T.map(t=>t*b.k);end*=b.k;
  const k=[[0,0]];T.forEach((t,i)=>{const [t0,h0]=k[k.length-1],lead=Math.min(.13,(h[i]-h0)*.55,(t-t0)*.45);k.push([t-lead,h[i]-lead],[t,h[i]])});
  const [tl,hl]=k[k.length-1];k.push([Math.max(end,tl+.1),Math.min(D,hl+Math.max(.1,end-tl)*1.15)]);p.an={a:a.cur,k,t0:p.t,T};
}
// батыр тұрған жерді белгілеп, сол жерге дәл жетіп ұрады; reach — денесінен соққы нүктесіне дейін, lim — қанша жерге дейін ұмтылады
function strike(G,b,T,{r=2,reach=1.6,k=1,lim=4,...z}={}){
  const h=foe(G),q=face(b,h),R=b.radius,d=clamp(dist(b,h),R+.5,R+reach+lim),x=b.x+Math.sin(q)*d,y=b.z+Math.cos(q)*d,go=d-R-reach;
  T*=b.k;warn(G,x,y,r,T,b.dmg*b.pw*k,{own:true,...z});b.plan.aim={x,z:y};
  if(go>.25){const m=Math.min(T*.6,go/16+.12);slideTo(b,b.x+Math.sin(q)*go,b.z+Math.cos(q)*go,m,T-m-.02)}
}
const slideTo=(b,x,z,T,wait=0)=>{[x,z]=inArena(b,x,z);b.slide={x,z,T,t:-wait,x0:0,z0:0}};
const leapTo=(b,x,z,T,h)=>{[x,z]=inArena(b,x,z);b.leap={x0:b.x,z0:b.z,x,z,T:T*b.k,h,t:0};b.slide=null};
const zone=(G,b,x,z,r,T,k,o)=>warn(G,x,z,r,T*b.k,b.dmg*b.pw*k,{own:true,...o});
const say=(b,n,p)=>b.actor.play(n,{once:true,restart:true,...p});
// болжам: батыр қай жерде болады
const ahead=(b,h,t)=>{const v=b.hv||{x:0,z:0};return [h.x+v.x*t*.6,h.z+v.z*t*.6]};
function smoke(b,c0,c1){for(let i=0;i<14;i++){const q=rnd(0,6.28);VX.puff(VX.FIRE,b.x+Math.sin(q)*rnd(0,1.2),rnd(.4,b.height*.75),b.z+Math.cos(q)*rnd(0,1.2),{v:[Math.sin(q)*2.4,rnd(.5,2.4),Math.cos(q)*2.4],life:rnd(.5,.9),s0:rnd(.8,1.3),s1:rnd(1.8,2.6),c0,c1,a:.6,solid:true,drag:2.5})}VX.flash(b.x,2,b.z,c0,60,.3)}
function vanish(b){smoke(b,...(b.index?[tn(0x6ad04a),tn(0x2a1a3a)]:[tn(0x5a1828),tn(0x120a10)]));b.gone=true;b.actor.root.visible=false;sfx('dash',{x:b.x,z:b.z})}
// батырдың артына жақын, бірақ камера мен батырдың арасынан тыс жақ (экранды жаппайды)
function besideView(h){const v=Math.atan2(h.x-camera.position.x,h.z-camera.position.z),s=Math.sin(h.dir+Math.PI-v+rnd(-.6,.6))<0?-1:1;return v+s*rnd(.8,1.45)}
function appear(b,x,z,h){[b.x,b.z]=inArena(b,x,z);b.gone=false;b.actor.root.visible=true;b.dir=face(b,h);b.vf=b.vs=0;b.actor.last.set(b.x,0,b.z);b.actor.yaw=b.dir;smoke(b,...(b.index?[tn(0x6ad04a),tn(0x2a1a3a)]:[tn(0x5a1828),tn(0x120a10)]));sfx('spawn',{x:b.x,z:b.z})}
const roar=(b,p=.6)=>{cry(b,'roar');shake(p);VX.shock(b.x,b.z,b.radius+6,tn(0xffffff),cols(b.index)[1],.55)};
const land=(b,p=.4)=>{shake(p);VX.dust(b.x,b.z,12,6);sfx('stomp',{x:b.x,z:b.z});PH.blast(b.x,b.z,b.radius+2.5,6,b.radius)};
const minions=G=>G.level.enemies.filter(e=>e.group<0&&e.state!=='dead').length;

/* ---------- шабуылдар: d — батырға дейінгі қашықтық аралығы, w — салмағы, light — қалқан астында да жасайды, p2 — тек екінші кезеңде ---------- */
const MOVES=[
{ // 0. Жезтырнақ: қатар-қатар тырнау, секіру, көрінбей кету
  claws:{d:[0,5],w:3,light:1,go(G,b){const n=b.phase>1||b.rage>0?3:2,T=[.55,1.1,1.68].slice(0,n);
    act(b,'claws',T[n-1]+.6,T.map((t,i)=>[i?T[i-1]+.05:0,()=>strike(G,b,i?t-T[i-1]-.05:t,{r:2.1,k:.75,claw:true,color:tn(0xff7a30)})]),{turn:5});swing(b,'claw3',T,T[n-1]+.6,{fade:.1})}},
  pounce:{d:[3.5,14],w:3,light:1,go(G,b,h){let x,z;
    act(b,'pounce',1.65,[[.22,()=>{[x,z]=ahead(b,h,.5);zone(G,b,x,z,2.5,.68,1,{claw:true,color:tn(0xff7a30)})}],[.42,()=>{leapTo(b,x,z,.48,3.6);b.actor.play('jumpair',{fade:.08});VX.dust(b.x,b.z,8,4);sfx('dash',b)}],[.72,()=>swing(b,'dive',[.18],.9,{fade:.08})],[.9,()=>land(b,.25)]],{turn:6});
    say(b,'jumpland',{speed:.01,fade:.16})}},
  dash:{d:[2.5,14],w:2,go(G,b,h){const n=b.phase>1?3:b.rage>0?2:1,ev=[];
    for(let i=0;i<n;i++){const t0=i*.98;let x,z;ev.push([t0,()=>{const q=face(b,h),len=dist(b,h)+4.5;[x,z]=inArena(b,b.x+Math.sin(q)*len,b.z+Math.cos(q)*len);b.dir=q;zone(G,b,b.x,b.z,1.5,.6,0,{line:[x,z],quiet:true,color:tn(0xff7a30)});say(b,'guard',{fade:.1})}],
      [t0+.42,()=>swing(b,'lunge',[.2],.55,{fade:.06})],[t0+.58,()=>{b.plan.touch={r:.7,k:.85};slideTo(b,x,z,.2);sfx('swing3',b);VX.dust(b.x,b.z,8,5)}],[t0+.86,()=>{b.plan.touch=null;b.dir=face(b,h)}])}
    act(b,'dash',n*.98+.35,ev,{turn:3})}},
  vanish:{d:[0,15],w:2,go(G,b,h){const n=b.phase>1?2:1,ev=[];
    for(let i=0;i<n;i++){const t=i*1.45;ev.push([t+.18,()=>vanish(b)],[t+.62,()=>{const s=i%2?-.8:.8;appear(b,h.x-Math.sin(h.dir+s)*3.6,h.z-Math.cos(h.dir+s)*3.6,h);strike(G,b,.55,{r:2.3,claw:true,color:tn(0xff7a30)});swing(b,'claw3',[.55],.95,{h:[.52],fade:.02})}])}
    act(b,'vanish',n*1.45+.4,ev,{turn:4});say(b,'kneel',{speed:1.6})}},
  whirl:{d:[0,8],w:3,p2:1,go(G,b,h){let tick=0;
    act(b,'whirl',2.9,[[.45,()=>{b.actor.play('whirl',{speed:1.7,fade:.1});b.plan.each=dt=>{b.vf+=(6.2-b.vf)*dt*4;if((tick-=dt)<=0){tick=.4;const q=b.dir,m=1.2+b.radius;zone(G,b,b.x+Math.sin(q)*m,b.z+Math.cos(q)*m,2.4,.34,.55,{claw:true,color:tn(0xff7a30)});sfx('swing2',b)}}}],[2.35,()=>{b.plan.each=null;say(b,'stagger',{speed:1.5})}]],{turn:2.4,firm:1});say(b,'guard')}}
},
{ // 1. Мыстан: улы шар, шалшық, түтін ішінде секіру, жын шақыру
  orbs:{d:[0,16],w:3,light:1,go(G,b,h){const n=b.phase>1?2:1,m=b.rage>0||b.phase>1?2:1,fan=o=>()=>{const q=face(b,h);b.actor.jolt(-Math.sin(q),-Math.cos(q),.5);for(let i=-m;i<=m;i++)shoot(G,V.set(b.x+Math.sin(q)*1.4,1.8,b.z+Math.cos(q)*1.4),{x:Math.sin(q+(i+o)*.26),z:Math.cos(q+(i+o)*.26)},11,b.dmg*b.pw,tn(0x80ff50));sfx('magic',b)};
    act(b,'orbs',.65+n*.5,[[.65,fan(0)],...(n>1?[[1.05,fan(.5)]]:[])],{turn:5});swing(b,'scast',[.65],1.2)}},
  rain:{d:[0,16],w:2,go(G,b,h){const n=b.phase>1?6:4,o={color:tn(0x60e040),pool:b.phase>1?{life:3}:null};
    act(b,'rain',1.6,[[.15,()=>{const [x,z]=ahead(b,h,.8);zone(G,b,x,z,2.3,.95,1,o);for(let i=0;i<n;i++){const q=i/n*6.28+rnd(-.3,.3),r=rnd(3.2,7);zone(G,b,h.x+Math.sin(q)*r,h.z+Math.cos(q)*r,1.9,1.05+i*.1,1,o)}}]],{turn:3});swing(b,'sraise',[.7],1.5)}},
  blink:{d:[0,16],w:2,light:1,go(G,b,h){const n=b.phase>1?2:1,ev=[];
    for(let i=0;i<n;i++){const t=i*1.7;ev.push([t+.12,()=>vanish(b)],[t+.5,()=>{const q=besideView(h);appear(b,h.x+Math.sin(q)*4.2,h.z+Math.cos(q)*4.2,h);strike(G,b,.75,{r:2.6,reach:2.4,color:tn(0x60e040),wave:b.phase>1||b.rage>0?9:0});swing(b,'sslam',[.75],1.2,{fade:.02})}])}
    act(b,'blink',n*1.7+.25,ev,{turn:4})}},
  skulls:{d:[4,16],w:2,go(G,b,h){const n=b.phase>1?5:3;
    act(b,'skulls',.8+n*.3+.5,Array.from({length:n},(_,i)=>[.7+i*.3,()=>{const q=b.dir+(i%2?1:-1)*(.7+i*.15);shoot(G,V.set(b.x+Math.sin(q)*1.3,2.1,b.z+Math.cos(q)*1.3),{x:Math.sin(q),z:Math.cos(q)},8.5,b.dmg*b.pw*.8,tn(0xc8ff70),false,1.9);sfx('magic',b);b.actor.jolt(-Math.sin(b.dir),-Math.cos(b.dir),.35)}]),{turn:4});b.actor.play('sstream',{once:true,restart:true})}},
  summon:{d:[0,16],w:2,ok:G=>minions(G)<2,go(G,b){
    act(b,'summon',1.7,[[.75,()=>{for(const s of [-1,1]){const q=b.dir+s*1.2,e=makeEnemy('minion',b.x+Math.sin(q)*3,b.z+Math.cos(q)*3,-1);e.state='spawn';e.actor.root.visible=true;e.actor.play('Spawn_Ground_Skeletons',{once:true,speed:1.4});VX.dust(e.x,e.z,7,3,tn(0x6a8a4a));G.level.enemies.push(e)}VX.shock(b.x,b.z,6,tn(0xd0ffa0),tn(0x60a040),.6);sfx('spawn',b)}]],{turn:2});swing(b,'roar',[.75],1.7)}},
  spiral:{d:[0,16],w:3,p2:1,go(G,b){const ev=[];for(let i=0;i<13;i++)ev.push([.75+i*.12,()=>{for(let k=0;k<3;k++){const q=b.sp0+i*.23+k*2.094;shoot(G,V.set(b.x+Math.sin(q)*1.4,1.5,b.z+Math.cos(q)*1.4),{x:Math.sin(q),z:Math.cos(q)},7.5,b.dmg*b.pw*.65,tn(0x80ff50))}if(i%3===0)sfx('magic',b)}]);
    b.sp0=b.dir+.5;act(b,'spiral',2.8,ev,{turn:1,firm:1});b.actor.play('sstream',{once:true,restart:true,speed:1.15})}}
},
{ // 2. Шойынқұлақ: балға, сүзе жүгіру, құлағының шыңылы
  sweep:{d:[0,4.5],w:3,light:1,go(G,b){act(b,'sweep',1.45,[[0,()=>strike(G,b,.68,{r:2.9,reach:2.5,color:tn(0xffa030),claw:true})]],{turn:3});swing(b,'ham1',[.68],1.45)}},
  slam:{d:[0,8],w:3,light:1,go(G,b){act(b,'slam',1.9,[[0,()=>strike(G,b,.9,{r:3,reach:2.9,wave:b.rage>0||b.phase>1?17:12})],[.92,()=>PH.debris(b.x+Math.sin(b.dir)*4,.4,b.z+Math.cos(b.dir)*4,4,['chunk'],[tn(0x8a7078),tn(0x6a565e)],0,0,4,5)]],{turn:2.5});swing(b,'slam',[.9],1.9)}},
  ram:{d:[3.5,15],w:3,go(G,b,h){const q=face(b,h),far=dist(b,h)+7,[x,z]=inArena(b,b.x+Math.sin(q)*far,b.z+Math.cos(q)*far),len=Math.hypot(x-b.x,z-b.z),wall=len<far-.5,T=len/19/b.k;
    act(b,'ram',.85+T+(wall?1.35:.7),[[0,()=>{zone(G,b,b.x,b.z,2.2,.85,0,{line:[x,z],quiet:true,color:tn(0xffa030)});sfx('stomp',b)}],[.45,()=>VX.dust(b.x,b.z,8,4)],[.85,()=>{b.actor.play('ramrun',{speed:1.7,fade:.08});b.plan.touch={r:1,k:1.05};slideTo(b,x,z,len/19);sfx('boss',b)}],
      [.85+T,()=>{b.plan.touch=null;if(wall){land(b,.7);PH.debris(b.x,1.5,b.z,6,['chunk','plank'],[tn(0x8a7078),tn(0x59616b)],-Math.sin(q),-Math.cos(q),4,6);b.actor.jolt(-Math.sin(q),-Math.cos(q),1.6);say(b,'stagger',{speed:.8})}else say(b,'stagger',{speed:1.6})}]],{turn:0,aim:{x,z},firm:1});say(b,'rampose',{speed:.5})}},
  duo:{d:[0,5],w:3,go(G,b){act(b,'duo',2.05,[[0,()=>strike(G,b,.65,{r:2.8,reach:2.5,k:.8,color:tn(0xffa030),claw:true})],[.7,()=>strike(G,b,.62,{r:2.8,reach:2.5,k:.8,color:tn(0xffa030),claw:true})]],{turn:4});swing(b,'ham2',[.65,1.32],2.05)}},
  clang:{d:[0,14],w:2,go(G,b){const n=b.phase>1||b.rage>0?3:2,ev=[];
    for(let i=0;i<n;i++)ev.push([.05+i*.6,()=>zone(G,b,b.x,b.z,b.radius+1.2,.8,.8,{wave:16,color:tn(0x9fd0ff),quiet:true})],[.85+i*.6,()=>{sfx('hitmetal',b);sfx('shield',b);shake(.35);VX.shock(b.x,b.z,7,tn(0xffffff),tn(0x6aa8e0),.5);VX.metalHit(b.x,b.height*.85,b.z,tn(0xbfe0ff));b.actor.jolt(Math.sin(b.dir),Math.cos(b.dir),-.8)}]);
    act(b,'clang',1.4+n*.6,ev,{turn:2,firm:1});swing(b,'roar',[.85],1.4+n*.6)}},
  quad:{d:[0,6],w:3,p2:1,go(G,b){const T=[.65,1.25,1.85,2.65];act(b,'quad',3.5,T.map((t,i)=>[i?T[i-1]+.05:0,()=>strike(G,b,i?t-T[i-1]-.05:t,{r:i<3?2.7:3.2,reach:2.6,k:.7,...(i<3?{color:tn(0xffa030),claw:true}:{wave:16})})]),{turn:4,firm:1});swing(b,'ham4',T,3.5)}},
  meteor:{d:[3,15],w:3,p2:1,go(G,b,h){let x,z;act(b,'meteor',2.2,[[.25,()=>{[x,z]=ahead(b,h,.6);zone(G,b,x,z,3.5,.95,1.15,{wave:17,color:tn(0xff6a20),pool:{life:2.4,r:2.6}})}],[.45,()=>{leapTo(b,x,z,.75,5.5);swing(b,'leap',[.74],1.7,{fade:.08});VX.dust(b.x,b.z,12,6);sfx('dash',b)}],[1.2,()=>{land(b,.8);VX.boom(b.x,.8,b.z,3)}]],{turn:4,firm:1});say(b,'rampose',{speed:.6})}}
},
{ // 3. Дәу: жартасты жұлып лақтырады, шоқпармен айналдыра ұрады, теуіп жер сілкінтеді
  boulder:{d:[4,17],w:3,light:1,go(G,b,h){let x,z;
    act(b,'boulder',2.3,[[.48,()=>{b.rock={t:0,fly:0};boulder().scale.setScalar(.3);VX.dust(b.x+Math.sin(b.dir)*2.5,b.z+Math.cos(b.dir)*2.5,9,3);sfx('rock',b);shake(.2)}],[.85,()=>swing(b,'throwL',[.62],1.4,{fade:.22})],
      [1.2,()=>{[x,z]=ahead(b,h,.7);zone(G,b,x,z,2.6,.85,1.05)}],[1.45,()=>{if(b.rock)Object.assign(b.rock,{fly:1,T:.6*b.k,t:0,x0:rock.position.x,y0:rock.position.y,z0:rock.position.z,x1:x,z1:z});sfx('swing1',b)}],
      ...(b.phase>1||b.rage>0?[[1.5,()=>{for(let i=0;i<4;i++){const q=rnd(0,6.28),r=rnd(3,8);zone(G,b,h.x+Math.sin(q)*r,h.z+Math.cos(q)*r,1.9,.9+i*.14,.9,{rock:true})}}]]:[])],{turn:3});swing(b,'pickL',[.48],.85)}},
  sweep:{d:[0,5],w:3,go(G,b){act(b,'sweep',1.75,[[0,()=>strike(G,b,.85,{r:3.6,reach:2.6,color:tn(0xffa030),claw:true})]],{turn:2.4});swing(b,'ham1',[.85],1.75)}},
  slam:{d:[0,7],w:3,go(G,b){act(b,'slam',2.3,[[0,()=>strike(G,b,1.05,{r:3.3,reach:3,wave:14})],[1.07,()=>{shake(.6);PH.debris(b.x+Math.sin(b.dir)*5,.4,b.z+Math.cos(b.dir)*5,6,['chunk'],[tn(0x8a7078),tn(0x6a565e)],0,0,5,7)}]],{turn:2});swing(b,'slam',[1.05],2.3)}},
  stomp:{d:[0,4],w:2,light:1,go(G,b){act(b,'stomp',1.35,[[0,()=>zone(G,b,b.x,b.z,b.radius+3,.78,.9,{wave:b.phase>1?13:0})],[.78,()=>{shake(.6);PH.debris(b.x,.4,b.z,5,['chunk'],[tn(0x8a7078)],0,0,6,6)}],...(b.phase>1?[[.8,()=>{for(let i=0;i<4;i++){const q=b.dir+i*1.57+rnd(-.4,.4),r=rnd(5,9);zone(G,b,b.x+Math.sin(q)*r,b.z+Math.cos(q)*r,1.9,.9+i*.1,.8,{rock:true})}}]]:[])],{turn:1.5});swing(b,'stomp',[.78],1.35)}},
  tantrum:{d:[0,9],w:4,p2:1,go(G,b){const T=[.7,1.35,2,2.75],ev=[];T.forEach((t,i)=>{const s=i?T[i-1]+.06:0;ev.push([s,()=>{strike(G,b,t-s,{r:2.9,reach:3,k:.75,lim:3,wave:i===3?15:0});swing(b,'pound',[t-s],t-s+.05,{fade:.1})}],[t,()=>{shake(.45);b.actor.jolt(Math.sin(b.dir),Math.cos(b.dir),.5)}])});act(b,'tantrum',3.5,ev,{turn:3.5,firm:1})}}
},
{ // 4. Айдаһар: бастары кезек шағады, құйрығымен сабайды, от бүркеді, ұшып өтіп жерді өртейді
  bites:{d:[0,8],w:3,light:1,go(G,b,h){const L=b.rage>0||b.phase>1?[2,5,1,4]:[4,2],ev=L.map((k,i)=>[.1+i*.42,()=>{const n=b.actor.necks[k],[x,z]=ahead(b,h,.5),d=clamp(Math.hypot(x-b.x,z-b.z),b.radius+1.4,11.5),q=Math.atan2(x-b.x,z-b.z);n.aim={x:b.x+Math.sin(q)*d,z:b.z+Math.cos(q)*d};n.lunge=1;n.T=.62*b.k;zone(G,b,n.aim.x,n.aim.z,2.1,.62,.8,{claw:true,color:tn(0xffa030)})}]);
    act(b,'bites',.1+L.length*.42+.75,ev,{turn:1.6})}},
  tail:{d:[0,6],w:2,light:1,go(G,b){act(b,'tail',1.9,[[0,()=>{zone(G,b,b.x,b.z,b.radius+4.6,1,.9,{color:tn(0xffa030),claw:true});b.actor.want.tail=1}],[.55,()=>{b.plan.spin={t:0,T:.75*b.k,d0:b.dir};sfx('wind',b)}],[1.05,()=>{shake(.4);VX.dust(b.x,b.z,16,10);PH.blast(b.x,b.z,8,10,6)}],[1.35,()=>{b.actor.want.tail=0}]],{turn:0,firm:1})}},
  fan:{d:[3,17],w:3,go(G,b,h){const vol=o=>()=>{const N=b.actor.necks;for(let k=0;k<7;k++){N[k].fire=.45;const q=face(b,h)+(k-3+o)*.26,p=b.actor.mouthOf(N[k]);p.y=1.4;shoot(G,p,{x:Math.sin(q),z:Math.cos(q)},12,b.dmg*b.pw*.9,tn(0xff6a20))}sfx('fire',b);shake(.3)},two=b.rage>0||b.phase>1;
    act(b,'fan',two?2.1:1.6,[[0,()=>{b.actor.want.inhale=1}],[.75,()=>{b.actor.want.inhale=0}],[.8,vol(0)],...(two?[[1.3,vol(.5)]]:[])],{turn:1.5})}},
  arc:{d:[1,10],w:3,go(G,b,h){const s=Math.random()<.5?-1:1,ev=[];let q0,d;for(let i=0;i<7;i++)ev.push([.05+i*.13,()=>{if(!i){q0=face(b,h);d=clamp(dist(b,h),b.radius+2,11)}const q=q0+(i-3)*.32*s,x=b.x+Math.sin(q)*d,z=b.z+Math.cos(q)*d;zone(G,b,x,z,1.8,.8,.9,{color:tn(0xff6a20),pool:{life:1.8}});const n=b.actor.necks[s>0?i:6-i];n.aim={x,z};n.look=1.6}],[.68+i*.13,()=>{const n=b.actor.necks[s>0?i:6-i];n.fire=.45;n.breath=.3;if(i%2===0)sfx('fire',b)}]);
    act(b,'arc',2.3,ev,{turn:.6})}},
  rear:{d:[0,8],w:2,go(G,b){act(b,'rear',2.1,[[0,()=>{b.actor.want.rear=1;cry(b,'roar')}],[.15,()=>strike(G,b,.95,{r:3.8,reach:2.2,lim:1.5,wave:18,color:tn(0xc060ff)})],[1,()=>{b.actor.want.rear=0;b.actor.rate=16}],[1.12,()=>{shake(.8);b.actor.rate=5}]],{turn:1.4})}},
  flight:{d:[0,17],w:4,p2:1,ok:(G,b)=>b.state!=='open'||b.open>4.8,go(G,b,h){let q,x,z,len;const A=b.arena;
    act(b,'flight',4.3,[[0,()=>{b.actor.want.fly=1;sfx('wind',b);VX.dust(b.x,b.z,18,9)}],[.3,()=>{const f=Math.atan2(b.x-A.x,b.z-A.z)||0;leapTo(b,A.x+Math.sin(f)*9,A.z+Math.cos(f)*9,.95,0);b.leap.y1=6.5;roar(b,.4)}],
      [1.3,()=>{q=face(b,h);len=clamp(dist(b,h)+8,14,24);[x,z]=inArena(b,b.x+Math.sin(q)*len,b.z+Math.cos(q)*len);len=Math.hypot(x-b.x,z-b.z);b.plan.aim={x,z};b.plan.turn=3;const n=Math.max(3,Math.round(len/2.6));for(let i=0;i<=n;i++)zone(G,b,b.x+Math.sin(q)*len*i/n,b.z+Math.cos(q)*len*i/n,2.1,.8+i/n*1.05,1,{color:tn(0xff6a20),pool:{life:2.2}})}],
      [1.95,()=>{b.leap={x0:b.x,z0:b.z,x,z,T:1.2*b.k,h:0,t:0,y0:6.5,y1:6.5};b.plan.burn=1}],[3.2,()=>{b.plan.burn=0;b.leap={x0:b.x,z0:b.z,x:b.x,z:b.z,T:.5*b.k,h:0,t:0,y0:6.5,y1:0}}],[3.7,()=>{b.actor.want.fly=0;land(b,.8);VX.shock(b.x,b.z,8,tn(0xffffff),tn(0xc09060),.5)}]],{turn:2.2,firm:1})}}
}];

// серия: бірнеше соққы үзіліссіз, содан соң қысқа дем (b.lull)
function press(G,b,light){
  if(!choose(G,b,light)){b.cool=.12;return false}
  const C=CFG[b.index],mad=b.phase>1||b.rage>0;if(b.ser<=0)b.ser=C.ser+(mad?1:0);
  if(--b.ser>0)b.cool=.1;else{b.cool=rnd(...C.rest)*(mad?.8:1);b.lullN=b.cool}
  return true;
}
function choose(G,b,light){
  const h=foe(G),d=dist(b,h)-b.radius,L=Object.entries(MOVES[b.index]).filter(([n,m])=>b.force?n===b.force:(!light||m.light)&&(!m.p2||b.phase>1)&&(n!==b.last||light)&&(!m.ok||m.ok(G,b)));
  // алыстан сирек соғады: негізінен батырға жүгіріп жетіп, таяқ тастам жерден ұрады
  const C=CFG[b.index],away=d>C.near+2.6; if(away&&b.farT>0&&!b.force)return false;
  let c=b.force?L:L.filter(([,m])=>d>=m.d[0]&&d<=m.d[1]); if(!c.length)return false;
  b.farT=away?rnd(1.8,2.8)*(b.phase>1?.75:1):Math.max(b.farT,.7);
  let r=Math.random()*c.reduce((s,[,m])=>s+m.w,0),p=c[0];for(const e of c)if((r-=e[1].w)<=0){p=e;break}
  b.k=(b.phase>1?.74:.84)*(b.rage>0?.94:1); b.pw=light||b.state==='shield'&&!(b.rage>0)?.68:b.rage>0?1.25:1.08; b.pw*=Math.max(.6,1-.13*tries[b.index]); b.last=p[0]; b.slide=null; p[1].go(G,b,h); if(Math.random()<.8)cry(b,'atk'); return true;
}

/* ---------- соққыға жауап ---------- */
function cancel(G,b){if(!b.plan)return;G.coop?.cut();G.level.zones=G.level.zones.filter(z=>!z.own||(dropZone(z),false));b.plan=null;b.slide=null;if(b.rock&&!b.rock.fly){b.rock=null;rock.visible=false}calm(b)}
function calm(b){const w=b.actor.want;if(w)for(const k in w)w[k]=0}
// push — итеру үлесі, hold — баяулату (с), dot — у: селт еткізбейді. Селт ету күші зиянға сай: ұсақ оқтар жинала келе ғана әсер етеді
export function hurtBoss(G,dmg,heavy,fx,fz,{push:pk=1,hold=0,dot=false}={}){
  const b=G.boss,h=G.hero,C=CFG[b.index],a=b.actor; if(b.dead||b.state==='sleep'||b.gone||G.coop?.hitBoss(dmg,heavy,fx,fz,{push:pk,hold,dot}))return;
  const q=face(b,h); if(fx===undefined){fx=-Math.sin(q);fz=-Math.cos(q)}
  if(b.state!=='open'){const r=b.index===4?5.5:b.height*.5;VX.metalHit(b.x+Math.sin(q)*r,1.8,b.z+Math.cos(q)*r);b.shHit=1;a.jolt(fx,fz,Math.min(1,dmg/11)*.25);if(b.shSnd<=0){b.shSnd=.16;sfx('shield',{x:b.x,z:b.z,vol:Math.min(1,.45+dmg/20)})}return}
  const w=heavy?1:Math.min(1,dmg/11);if(!dot)streak(G);
  const d=Math.min(dmg,Math.ceil(b.maxHp*cap())-b.winDmg,b.hp);
  b.hp-=d;b.winDmg+=d;if(!dot&&w>.6)a.flash=.1;if(b.hp>0&&(heavy||Math.random()<.45*w))cry(b,'hurt'); FX.text(b.x+rnd(-.6,.6),b.height*.85+b.y,b.z,String(d),heavy?'crit':'');
  if(!dot){VX.metalHit(b.x+Math.sin(q)*b.radius+rnd(-.5,.5),rnd(1.2,b.height*.55)+b.y,b.z+Math.cos(q)*b.radius,C.hurt); sfx(b.index===2?'hitmetal':b.index===1?'hitbone':'hitflesh')}
  // дене соққы бағытына қарай серпіледі, ауыр соққыда шегінеді
  if(!dot){a.jolt(fx,fz,heavy?1.6+Math.min(1,dmg/40):.8*w);if(b.index<4)squash(a,heavy?.09:.035*w); b.pain+=heavy?2:w; b.flinch+=w; if(hold)b.hold=hold*.6;
  const push=heavy?[7,7,4.5,3.2,1.6][b.index]:[2.2,2.2,1.2,.8,.3][b.index]; b.kx+=fx*push*w*pk;b.kz+=fz*push*w*pk}
  if(b.hp<=0){die(G,b);return}
  if(b.winDmg>=Math.ceil(b.maxHp*cap())){closeShield(G);return}
  if(dot||b.y>.5||b.leap)return;
  if(heavy&&b.stagCd<=0&&!b.plan?.firm){cancel(G,b);b.stagCd=[3.5,3.5,4.5,5.5,6][b.index];b.vf=b.vs=0;act(b,'stagger',.8,[],{turn:0,limp:1});b.k=1;if(a.want){a.want.stun=.6;later(G,.6,()=>calm(b))}else{say(b,'stagger',{speed:1.25,fade:.07})}VX.dust(b.x,b.z,6,3)}
  else if(!b.plan&&(b.hitCd<=0||heavy&&b.hitCd<.7)&&b.flinch>=.9){b.flinch=0;b.hitCd=1.3;b.hitT=heavy?.4:.26;b.vf*=.2;b.vs*=.2;if(!a.want){const side=fx*Math.cos(b.dir)-fz*Math.sin(b.dir);say(b,heavy?dmg>24?'stagger':'hitC':side>.3?'hitL':side<-.3?'hitR':Math.random()<.5?'hitA':'hitB',{speed:heavy?1.7:1.3,fade:.05})}}
}
function die(G,b){
  const a=b.actor;cancel(G,b);b.state='dead';b.dead=true;b.deadT=0;b.leap=null;b.slide=null;G.level.arena=null;clearZones(G,true);b.shield.visible=false;a.eye=null;a.limp=true;
  if(!FAT.begin(G,b)){   // жалғыз ойында өлімді фаталити көрінісі жүргізеді
  a.play('Death_B',{once:true,restart:true,speed:.85,fade:.1});a.jolt(0,0,0);FX.hitstop=.3;shake(1);burst(b.x,b.height*.4,b.z,tn(0xffd060),40,9,.7,5,1.2);cry(b,'die');sfx('bossfall',{x:b.x,z:b.z});
  VX.boom(b.x,b.height*.4,b.z,b.height*.6,tn(0xffe9a0),tn(0xc06a20),.7);VX.shock(b.x,b.z,12,tn(0xfff0c0),tn(0xff9a30),.8);VX.flash(b.x,b.height*.6,b.z,tn(0xffd080),260,.7);PH.debris(b.x,b.height*.5,b.z,12,['chunk','plank','bone'],dead(b.index),0,0,8,8);PH.blast(b.x,b.z,9,9,3)}
  for(const e of G.level.enemies)if(e.group<0&&e.state!=='dead'){e.wind=null;dropMark(e);e.state='dead';e.t=0;e.actor.play('Death_C_Skeletons',{once:true,restart:true})}
}
// өлім: құлайды, жер сілкінеді, денесі күйіп шоққа айналады
function dying(b,dt){
  const a=b.actor,t0=b.deadT-dt,t=b.deadT,at=s=>t0<s&&t>=s,c=cols(b.index),H=b.height;
  if(at(.95)){land(b,b.index>1?.9:.4);VX.dust(b.x,b.z,14,8)}
  if(b.index===4)for(let i=0;i<7;i++)if(at(.25+i*.16)){const p=a.necks[i].head.getWorldPosition(V);VX.metalHit(p.x,p.y,p.z,tn(0xffb040));VX.fireTrail(p.x,p.y,p.z,0,0);sfx('hitflesh',b)}
  const u=a.u;u.uGlow.value=Math.max(0,1.3-t*.4);u.uCut.value=clamp((t-1.35)/1.2,0,1)*1.02;
  if(t>1.8&&a.glows)for(const g of a.glows)g.visible=false;
  if(t>1.3&&t<2.6)for(let i=0;i<(b.index>2?4:2);i++){const q=rnd(0,6.28),r=rnd(0,b.radius*1.6);VX.puff(i%2?VX.GLOW:VX.FIRE,b.x+Math.sin(q)*r,rnd(.2,H*.3),b.z+Math.cos(q)*r,{v:[Math.sin(q),rnd(2,5),Math.cos(q)],life:rnd(.5,1),s0:rnd(.25,.6),s1:.05,c0:c[0],c1:c[1]})}
  if(at(2.5)){VX.shock(b.x,b.z,7,tn(0xffffff),c[0],.6);VX.flash(b.x,2,b.z,c[0],140,.5);a.root.visible=false}
}
function closeShield(G){const b=G.boss;cancel(G,b);b.state='shield';b.open=0;b.quizT=EDU?2:6;b.lights=0;b.cool=.5;b.asked=false;b.shT=0;b.leap=null;b.y=0;clearZones(G,true);b.burn=b.shock=b.spin=b.venom=b.hold=0;b.ser=0;b.lull=b.lullN=0;sfx('boss');burst(b.x,b.height*.5,b.z,0x7ff0ff,24,6);VX.shock(b.x,b.z,7,0xd8ffff,0x30b8e0,.6);
  // қалқан қайта жабылғанда батырдан секіріп алыстайды
  const q=face(foe(G),b);b.k=1;const [x,z]=[b.x+Math.sin(q)*4,b.z+Math.cos(q)*4];
  if(b.index===0){act(b,'flip',.95,[],{turn:0,firm:1});say(b,'backflip',{speed:1.4,fade:.08});slideTo(b,x,z,.5,.1)}
  else if(b.index===1){act(b,'fade',.7,[[.1,()=>vanish(b)],[.45,()=>appear(b,x+Math.sin(q)*3,z+Math.cos(q)*3,foe(G))]],{turn:0,firm:1})}
  else{act(b,'guardback',.9,[[.1,()=>roar(b,.3)]],{turn:2,firm:1});if(b.index<4){swing(b,'roar',[.35],.9);slideTo(b,x-Math.sin(q)*2,z-Math.cos(q)*2,.5)}else{b.actor.want.rear=.5;later(G,.6,()=>calm(b))}}
}
export function quizResult(G,correct){
  const b=G.boss,h=G.hero,a=b.actor; if(b.dead||b.state==='sleep')return;
  h.inv=Math.max(h.inv,1); h.act=''; clearZones(G); cancel(G,b); b.asked=true; b.leap=null; b.y=0; b.k=1;
  if(correct){b.state='open';b.open=EDU?12:WINDOW;b.winDmg=0;b.cool=.3;b.rage=0;b.pain=0;b.stagCd=1.6;h.mana=Math.min(h.maxMana,h.mana+35);
    // қалқан жарылғанда әркім өзінше құлайды: шалқасынан, тізерлеп, отырып
    const q=face(h,b);act(b,'broken',[1.9,1.8,1.9,2.1,1.8][b.index],b.index===0?[[.95,()=>say(b,'kipup',{speed:1.1,fade:.05})]]:[],{turn:0,limp:1});a.jolt(Math.sin(q),Math.cos(q),2);b.kx=Math.sin(q)*6;b.kz=Math.cos(q)*6;
    if(a.want){a.want.stun=1;later(G,1.4,()=>calm(b))}else say(b,['knock','kneel','kneel','kneel'][b.index],{speed:[1,1.25,1.2,1.1][b.index],fade:.08});
    burst(b.x,b.height*.45,b.z,0x7ff0ff,30,9,.6);
    PH.shieldShards(b.x,b.height*.42,b.z,b.index===4?6:b.height*.5);VX.shock(b.x,b.z,9,0xffffff,0x38c8f0,.6);VX.flash(b.x,b.height*.5,b.z,0x7fe8ff,180,.5);PH.blast(b.x,b.z,8,6);shake(.6);sfx('break');cry(b,'hurt')}
  else{b.state='shield';b.rage=EDU?.8:4;b.cool=.25;roar(b,.5);a.jolt(Math.sin(b.dir),Math.cos(b.dir),1)}
}

/* ---------- арнаға шығу және екінші кезең ---------- */
function intro(G,b,h){
  const a=b.actor,i=b.index,A=b.arena;b.k=1;
  if(i===0){act(b,'intro',1.75,[[.35,()=>roar(b,.7)],[.8,()=>{const q=face(h,b);leapTo(b,h.x+Math.sin(q)*8,h.z+Math.cos(q)*8,.5,3.5);a.play('jumpair',{fade:.1});VX.dust(b.x,b.z,8,4)}],[1.1,()=>swing(b,'dive',[.2],.65,{fade:.1})],[1.3,()=>land(b,.4)]],{turn:10,firm:1});say(b,'roar',{speed:1.9,fade:.1})}
  else if(i===1){act(b,'intro',1.8,[[.1,()=>vanish(b)],[.6,()=>{const q=face(h,b);appear(b,h.x+Math.sin(q)*9,h.z+Math.cos(q)*9,h);b.leap={x0:b.x,z0:b.z,x:b.x,z:b.z,T:.9,h:0,t:0,y0:4,y1:0};swing(b,'sraise',[.45],1.2,{fade:.02});roar(b,.5)}],[1.1,()=>{VX.shock(b.x,b.z,8,tn(0xd0ffa0),tn(0x60a040),.7);sfx('magic',b)}]],{turn:4,firm:1})}
  else if(i===2){act(b,'intro',1.8,[[.2,()=>sfx('hitmetal',b)],[1,()=>{roar(b,.8);land(b,.8);VX.shock(b.x+Math.sin(b.dir)*4,b.z+Math.cos(b.dir)*4,7,tn(0xffe0b0),tn(0xc06a30),.6);PH.debris(b.x+Math.sin(b.dir)*4,.4,b.z+Math.cos(b.dir)*4,8,['chunk'],[tn(0x8a7078),tn(0x6a565e)],0,0,5,7)}]],{turn:3,firm:1});swing(b,'slam',[1],1.8,{fade:.25})}
  else if(i===3){act(b,'intro',2,[[.75,()=>swing(b,'heave',[.45],1.25,{fade:.25,h:[.84]})],[1.15,()=>{roar(b,.9);VX.dust(b.x,b.z,14,7)}]],{turn:2.5,firm:1});say(b,'getup',{speed:1.7,fade:.2})}
  else{act(b,'intro',2,[[.7,()=>{a.want.rear=.6;roar(b,.9);a.necks.forEach(n=>n.fire=1)}],[1.5,()=>{a.want.rear=0}],[1.75,()=>land(b,.6)]],{turn:1.5,firm:1});a.want.sleep=0;a.rate=3.2;later(G,1.6,()=>{a.rate=5})}
}
function secondPhase(G,b){
  const a=b.actor,c=cols(b.index);b.phase=2;b.k=1;a.u.uGlow.value=.01;
  act(b,'phase2',1.35,[[.5,()=>{roar(b,1);VX.boom(b.x,b.height*.45,b.z,b.height*.5,c[0],c[1],.6);VX.flash(b.x,b.height*.6,b.z,c[0],200,.6);VX.shock(b.x,b.z,11,tn(0xffffff),c[0],.8);PH.blast(b.x,b.z,7,7,3);PH.debris(b.x,b.height*.4,b.z,6,['chunk'],dead(b.index),0,0,6,6)}]],{turn:2,firm:1});
  if(a.want){a.want.rear=.7;a.want.wild=1;later(G,.9,()=>{a.want.rear=0})}else{swing(b,b.index===3?'heave':'roar',[.5],1.35);a.o.hunch+=[.14,.1,.12,.16][b.index];a.o.lean+=.06}
}

/* ---------- қозғалыс ---------- */
// қысу: батырдың алдын кесіп шығады да, арна ортасы жағына тұрып алып, оны шетке тығыздайды.
// Алыстаса — екпіндеп қуады; серия арасында (b.lull) сәл шегініп, баяу айналады
function steer(b,h,dt,C,m=1){
  const A=b.arena,R=dist(b,h)||.01,d=R-b.radius,p2=b.phase>1,v=b.hv,lull=b.lull>0,lead=clamp((d-C.near)/C.run,0,.75);
  if((b.mvT-=dt)<=0){b.side=Math.random()<.5?-1:1;b.mvT=rnd(.5,1.1)*(p2?.75:1)}
  const px=h.x+v.x*lead,pz=h.z+v.z*lead,ox=A.x-px,oz=A.z-pz,off=Math.hypot(ox,oz);
  const now=Math.atan2(b.x-px,b.z-pz),mid=Math.atan2(ox,oz),pin=clamp((off-3)/6,0,1);
  let turn=Math.atan2(Math.sin(mid-now),Math.cos(mid-now))*pin;turn=clamp(turn,-.8,.8)+b.side*(lull?.45:.18);
  const stand=(lull?C.orbit:C.near)+b.radius,q=now+(d>C.near+4?turn*.35:turn),dx=px+Math.sin(q)*stand-b.x,dz=pz+Math.cos(q)*stand-b.z,e=Math.hypot(dx,dz)||.01;
  const far=clamp((d-C.near-2.2)/5,0,1),top=(C.run*(1+far*(p2?.8:.65))*far+C.side*(lull?.75:1.35)*(1-far))*(p2?1.18:1)*m,g=top*Math.min(1,e/1.1)/e;
  let wx=dx*g,wz=dz*g;
  if(d<C.near*.4&&!lull){wx+=Math.sin(b.dir)*-C.back*.6;wz+=Math.cos(b.dir)*-C.back*.6}   // үстіне шығып кетпейді: батыр көрініп тұрады
  const s=Math.sin(b.dir),c=Math.cos(b.dir),k=1-Math.exp(-C.acc*dt);b.vf+=(wx*s+wz*c-b.vf)*k;b.vs+=(wx*c-wz*s-b.vs)*k;
}
function moveBody(G,b,h,dt){
  const p=b.plan,s=b.slide,l=b.leap;
  if(l){l.t+=dt;const k=clamp(l.t/l.T,0,1),e=l.y1===undefined?k:k*k*(3-2*k);b.x=lerp(l.x0,l.x,e);b.z=lerp(l.z0,l.z,e);b.y=lerp(l.y0||0,l.y1||0,e)+4*l.h*k*(1-k);if(k>=1){b.y=l.y1||0;b.leap=null}}
  else if(s){s.t+=dt;if(s.t>=0){if(!s.on){s.on=1;s.x0=b.x;s.z0=b.z}const k=clamp(s.t/s.T,0,1),e=k*(2-k)*.5+k*.5,ox=b.x,oz=b.z;b.x=lerp(s.x0,s.x,e);b.z=lerp(s.z0,s.z,e);if(Math.random()<.6)VX.dust(b.x,b.z,2,2);
      if(p?.touch){const h=G.hero,dx=b.x-ox,dz=b.z-oz,L=dx*dx+dz*dz||1e-6,u=clamp(((h.x-ox)*dx+(h.z-oz)*dz)/L,0,1);if(Math.hypot(h.x-ox-dx*u,h.z-oz-dz*u)<b.radius+p.touch.r&&h.y<1.6)hurtHero(G,b.dmg*b.pw*p.touch.k,b)}
      if(k>=1)b.slide=null}}
  if(b.vf||b.vs){const q=b.dir,sn=Math.sin(q),c=Math.cos(q);b.x+=(sn*b.vf+c*b.vs)*dt;b.z+=(c*b.vf-sn*b.vs)*dt}
  b.x+=b.kx*dt;b.z+=b.kz*dt;const f=Math.exp(-8*dt);b.kx*=f;b.kz*=f;
  if(b.y<1)PH.breakIn(b.x,b.z,b.radius,0,0,6);
  [b.x,b.z]=inArena(b,b.x,b.z);
}
function runPlan(b,dt){
  const p=b.plan;p.t+=dt;
  while(p===b.plan&&p.i<p.ev.length&&p.ev[p.i][0]<=p.t)p.ev[p.i++][1]();
  if(b.plan!==p)return;
  if(p.each)p.each(dt);
  if(p.an){const n=p.an,t=p.t-n.t0;if(b.actor.cur!==n.a)p.an=null;else{let i=1;while(i<n.k.length-1&&t>n.k[i][0])i++;const [a,x]=n.k[i-1],[c,y]=n.k[i];n.a.time=x+(y-x)*clamp((t-a)/(c-a||1),0,1);n.hot=n.T.some(s=>t>s-.14&&t<s+.1)}}
  if(p.spin){const s=p.spin;s.t+=dt;const k=clamp(s.t/s.T,0,1);b.dir=s.d0+Math.PI*2*(k*k*(3-2*k));if(k>=1)p.spin=null}
  // соңғы соққыдан кейін ұзақ тұрып қалмайды: бірден қайта қуады
  const hot=Math.max(p.ev.length?p.ev[p.ev.length-1][0]:0,p.an?p.an.T[p.an.T.length-1]+(p.an.t0||0):0);
  if(p.t>=p.end||!p.firm&&!p.limp&&!p.each&&p.i>=p.ev.length&&hot>.3&&p.t>hot+.34&&!b.slide&&!b.leap&&!b.rock&&!p.spin&&!b.actor.want){b.plan=null;b.vf*=.5;b.vs*=.5}
}
function carryRock(G,b,dt){
  const r=b.rock,m=boulder();if(!r){m.visible=false;return}
  m.visible=true;r.t+=dt;m.scale.setScalar(Math.min(1,m.scale.x+dt*3));
  if(!r.fly){const hand=b.actor.bone('handl');hand.updateWorldMatrix(true,false);V.set(.12,0,.06).applyMatrix4(hand.matrixWorld);m.position.lerp(V,r.t<.05?1:Math.min(1,dt*22));m.position.y=Math.max(m.position.y,.7);if(r.t>2.5)b.rock=null;return}
  const k=clamp(r.t/r.T,0,1);m.position.set(lerp(r.x0,r.x1,k),lerp(r.y0,.6,k)+k*(1-k)*9,lerp(r.z0,r.z1,k));m.rotation.x+=dt*9;m.rotation.z+=dt*5;VX.dust(m.position.x,m.position.z,0);
  if(k>=1){PH.debris(r.x1,.6,r.z1,9,['chunk'],[tn(0x8a7078),tn(0x6a565e)],0,0,7,6);sfx('rock',{x:r.x1,z:r.z1});shake(.5);b.rock=null}
}
// сиқырдың жалмауыздағы ізі: жану, ток
function bossEffects(G,b,dt){
  b.shock-=dt;b.spin-=dt;if((b.voxT-=dt)<=0&&!b.gone)cry(b,'idle');
  if(b.shock>0&&Math.random()<.5)VX.crackle(b.x,b.height*.45,b.z,b.radius+.3,b.height*.3);
  if(b.burn>0){b.burn-=dt;b.burnT-=dt;VX.flames(b.x,b.height*.4,b.z,b.radius*.8);if(b.burnT<=0&&b.state==='open'){b.burnT=.5;hurtBoss(G,3,false)}}
  if(b.phase>1&&Math.random()<.4){const q=rnd(0,6.28),c=cols(b.index);VX.puff(VX.GLOW,b.x+Math.sin(q)*b.radius,b.y+rnd(.3,b.height*.7),b.z+Math.cos(q)*b.radius,{v:[0,rnd(1,2.6),0],life:rnd(.4,.8),s0:rnd(.2,.45),s1:.05,c0:c[0],c1:c[1]})}
  if(b.plan?.burn){for(const n of b.actor.necks)if(Math.random()<.7){n.fire=.2;const p=b.actor.mouthOf(n);VX.puff(VX.FIRE,p.x,p.y,p.z,{v:[Math.sin(b.dir)*5+rnd(-1,1),-9,Math.cos(b.dir)*5+rnd(-1,1)],life:.55,s0:.6,s1:1.5,c0:tn(0xffc040),c1:tn(0xd02a08)})}}
  if(b.actor.necks)for(const n of b.actor.necks)if(n.breath>0){n.breath-=dt;const p=b.actor.mouthOf(n),t=n.aim;if(t)for(let i=0;i<2;i++){const T=.3;VX.puff(VX.FIRE,p.x,p.y,p.z,{v:[(t.x-p.x)/T+rnd(-2,2),(.3-p.y)/T,(t.z-p.z)/T+rnd(-2,2)],life:T,s0:.5,s1:1.5,c0:tn(0xffc040),c1:tn(0xd02a08)})}}
}
export function updateBoss(G,dt,time){
  const b=G.boss,h=foe(G),L=G.level,a=b.actor,A=b.arena,C=CFG[b.index];
  b.hitT-=dt;b.hitCd-=dt;b.stagCd-=dt;b.farT-=dt;b.shSnd-=dt;b.hold-=dt;if(!b.plan){if(b.lullN){b.lull=b.lullN;b.lullN=0}b.lull-=dt}
  // батырдың жылдамдығы (болжап ұру үшін)
  if(!(dt>0))return;
  b.hv=b.hv||{x:0,z:0,px:h.x,pz:h.z};const hk=1-Math.exp(-8*dt);b.hv.x+=(clamp((h.x-b.hv.px)/dt,-9,9)-b.hv.x)*hk;b.hv.z+=(clamp((h.z-b.hv.pz)/dt,-9,9)-b.hv.z)*hk;b.hv.px=h.x;b.hv.pz=h.z;
  if(G.coop?.mirrors(b)){G.coop.boss(dt);if(b.state!=='sleep'&&!b.dead)bossEffects(G,b,dt)}
  else if(G.fat?.b===b)FAT.bossStep(G,dt);
  else if(b.dead){
    b.deadT+=dt;b.y=Math.max(0,b.y-dt*14);if(G.coop)FAT.coop(G,b,dt);dying(b,dt);
    if(!b.sent&&b.deadT>=2.6){b.sent=true;G.events.push({type:'bossDead'})}
  }else if(b.state==='sleep'){
    if((b.voxT-=dt)<=0&&Math.hypot(h.x-A.x,h.z-A.z)<A.r+16)cry(b,'idle');   // жақындағанда алдымен дауысы естіледі
    if(Math.hypot(h.x-A.x,h.z-A.z)<A.r-1.5&&!h.dead){
      L.arena=A;b.state='shield';b.quizT=EDU?3:6.5;b.lights=0;b.cool=.25;b.asked=false;b.shT=-3.6;a.eye=h;intro(G,b,h);
      for(const e of L.enemies)if(e.state!=='dead'&&e.group<A.s){e.wind=null;dropMark(e);e.state='dead';e.t=0;e.actor.play('Death_C_Skeletons',{once:true,restart:true})}
    }
  }else if(!h.dead){
    bossEffects(G,b,dt);
    const p=b.plan,to=p?.aim||h;a.eye=p?.limp||b.gone?null:h;a.limp=!!p?.limp&&p.name==='broken';
    if(!p?.spin)b.dir=angLerp(b.dir,face(b,to),1-Math.exp(-(p?p.turn:b.hitT>0?1:C.turn)*(b.phase>1?1.15:1)*dt));
    if(b.spin>0){b.vf*=.8;b.vs*=.8}
    if(b.hold>0){const k=Math.exp(-6*dt);b.vf*=k;b.vs*=k}   // шырмауық аяғын орап тұр
    if(p){
      // қалқып жүретін мыстан мен айдаһар шабуылдап тұрып та қуады
      if((b.index===1||b.index===4)&&!p.firm&&!p.limp&&!p.each&&!b.slide&&!b.leap&&!b.gone&&dist(b,h)-b.radius>C.near)steer(b,h,dt,C,b.index===4?.62:.5);
      else if(!p.each){const f=Math.exp(-7*dt);b.vf*=f;b.vs*=f}runPlan(b,dt)}
    else if(b.hitT>0||b.spin>0){b.vf*=.9;b.vs*=.9}
    else steer(b,h,dt,C);
    moveBody(G,b,h,dt);
    if(!b.plan&&b.hitT<=0&&!a.want)a.move(C.gait,b.vf,b.vs);
    if(b.state==='open'){b.open-=dt;if(!b.plan)b.cool-=dt;
      if(b.open<=0)closeShield(G);
      else if(!b.plan&&b.hitT<=0&&b.spin<=0){
        if(b.phase<2&&b.hp<=b.maxHp*.5)secondPhase(G,b);
        else if(b.pain>=7&&b.index<2&&b.open>2){b.pain=0;const q=face(h,b);if(b.index){act(b,'fade',.6,[[.08,()=>vanish(b)],[.4,()=>appear(b,h.x-Math.sin(q)*5,h.z-Math.cos(q)*5,h)]],{turn:0})}else{act(b,'flip',.9,[],{turn:3});say(b,'backflip',{speed:1.5,fade:.08});slideTo(b,b.x+Math.sin(q)*4.5,b.z+Math.cos(q)*4.5,.5,.08)}b.cool=.1}
        else if(b.cool<=0&&b.open>.9)press(G,b,false)}}
    else if(b.rage>0){b.rage-=dt;if(!b.plan)b.cool-=dt;if(b.cool<=0&&b.rage>1&&!b.plan)press(G,b,false);if(b.rage<=0){b.quizT=1;b.lights=9;b.asked=false}}
    else if(!b.asked){b.quizT-=dt;if(!b.plan)b.cool-=dt;
      if(!b.plan&&b.lights<4&&b.quizT>-3.5&&b.cool<=0&&press(G,b,b.lights%3!==2))b.lights++;
      if(b.quizT<=0&&(b.lights>=(EDU?1:4)||b.quizT<-3.5)&&!L.zones.length&&!L.waves.length&&!b.plan&&!b.slide&&!b.leap&&!b.rock&&h.y===0){b.asked=true;clearZones(G);b.vf=b.vs=0;if(!a.want)a.move(C.gait,0,0,.3);G.events.push({type:'quiz'})}}
    a.root.rotation.y=b.dir;
  }else if(!a.want){b.vf*=.9;b.vs*=.9;b.plan=null;a.move(C.gait,0,0)}
  carryRock(G,b,dt);
  a.root.visible=!b.gone&&!(b.dead&&b.deadT>2.5);
  a.root.position.set(b.x,b.y+(b.spin>0?.35:0),b.z); a.root.rotation.y=b.dir+(b.spin>0?Math.sin(time*7)*.7:0); a.root.rotation.z=b.shock>0?Math.sin(time*60)*.03:b.spin>0?Math.sin(time*9)*.09:0;
  if(b.phase>1&&!b.dead)a.u.uGlow.value=Math.min(1,a.u.uGlow.value+dt*1.5);
  if(a.anim)a.anim(dt,time,h,b.dead&&!G.fat?b.deadT+.001:0); else a.update(dt);
  trail(b,b.plan?.an?.hot,dt);
  const on=!b.dead&&!b.gone&&b.state==='shield'; b.shT=on?Math.min(1,b.shT+dt*2.4):b.shT; b.shHit=Math.max(0,b.shHit-dt*4); b.shield.visible=on&&b.shT>0;
  if(b.shield.visible){const r=(b.index===4?7.2:b.height*.55)*(1-(1-b.shT)**3);b.shield.position.set(b.x,b.height*.42+b.y,b.z);b.shield.scale.setScalar(Math.max(.01,r*(1+Math.sin(time*3)*.015+b.shHit*.04)));b.shield.rotation.y=time*.4;b.shield.material.opacity=.14+b.shHit*.4}
}
Object.assign(window,{__qr:quizResult,__hb:hurtBoss});
