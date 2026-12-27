// coop.js: достармен бірге ойнау (4 ойыншыға дейін).
// Хост мобтар мен жалмауызды есептеп, күйін таратады; қонақ соны қайталап көрсетеді. Батырға тиген соққыны әркім өзі тексереді.
// Жалғыз ойында G.coop жоқ, бұл файлдан ештеңе іске қосылмайды.
import {THREE,scene,camera,clamp,lerp,angLerp,pathX,keepWalkable,rnd} from './core.js';
import {heroActor} from './cast.js';
import {applyLook,setArm,LOOKS} from './look.js';
import {WEAPONS,poseHero,aim} from './weapons.js';
import {openDoor} from './world.js';
import {tn} from './themes.js';
import {cam} from './camera.js';
import {MAGIC} from './magic.js';
import * as PH from './physics.js';
import * as VX from './vfx.js';
import {FX,shake,dist,disc,dropMark,dropZone,warn,shoot,hurtEnemy,hurtHero,afflict,clearZones,makeEnemy,updateEnemies,targets,streak} from './fight.js';
import {BOSSES,hurtBoss,updateBoss,quizResult} from './bosses.js';
import {kind as linkKind,connect,tidyCode,newCode,LIMIT} from './net.js';

const SEND=66,DELAY=140,MAX=4,QUIZ=30,REVIVE=6,WIND=2.4;
const MODES=['menu','run','quiz','reward','map','lose','win'],ST=['spawn','exit','chase','windup','recover','hurt','air','down','getup','wind'],BST=['sleep','shield','open','dead'],KIND=['minion','rogue','brute','shaman'],WANT=['rear','tail','fly','stun','sleep','inhale','wild'],ACT=['','atk','cast','dash','hurt'];
const COLORS=['#ffc21a','#5ff0c8','#ff9ad5','#9fc4ff'],ARM_IDS=Object.values(ARMS).map(a=>a.id);
const now=()=>performance.now(),r2=v=>Math.round(v*100)/100||0;
// келген деректің бәріне сенбейміз: саны да, мәтіні де тексеріледі
const num=(v,a,b,d=0)=>typeof v==='number'&&Number.isFinite(v)?clamp(v,a,b):d,int=(v,a,b,d=0)=>Math.round(num(v,a,b,d)),arr=v=>Array.isArray(v)?v:[],obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const clipOf=v=>typeof v==='string'&&/^\w{1,24}$/.test(v)?v:'idle';

let api=null,G=null,S=null;   // S — қазіргі топ
let mute=false,lastTick=0;

/* ---------- клип санағыш: басқа ойыншы қимылдың қайта басталғанын біледі ---------- */
function watch(a){
  if(!a||a._n!==undefined)return;a._n=0;const play=a.play;
  a.play=function(n,o){const r=play.call(this,n,o),c=this.cur;if(c!==this._c||o?.restart){this._c=c;this._n=(this._n+1)%1000}return r};
}
const clipRow=a=>{const c=a.cur;return c?[c.getClip().name,r2(c.timeScale),c.loop===THREE.LoopOnce?1:0,a._n||0]:['idle',1,0,0]};
function applyClip(a,o,[name,ts,once,n]){
  if(o.cn!==n||o.cc!==name){a.play(name,{once:!!once,restart:o.cn!==n&&!!once,fade:.1});o.cn=n;o.cc=name}
  if(a.cur)a.cur.timeScale=ts;
}
const readClip=v=>{v=arr(v);return [clipOf(v[0]),num(v[1],-4,6,1),v[2]?1:0,int(v[3],0,1000)]};

/* ---------- жіберу ---------- */
const lookRow=()=>LOOKS.map(g=>{const i=g.options.findIndex(o=>o.id===PROFILE.data.look?.[g.id]);return Math.max(0,i)});
const ev=(...a)=>{if(S){S.out.push({n:++S.evN,t:Math.round(now()),a,at:0});if(S.out.length>300)S.out.shift()}};
const bytes=new TextEncoder();
function pack(){
  const h=G.hero,s={v:1,q:++S.seq,t:Math.round(now()),nm:PROFILE.data.name,lk:lookRow(),h:S.host?1:0,ep:S.ep};
  if(h){
    const on=['run','pause','hud','quiz'].includes(G.mode);
    s.am=ARM_IDS.indexOf(G.arm);s.p=[r2(h.x),r2(h.y),r2(h.z),r2(h.dir),Math.ceil(h.hp),h.maxHp,(h.dead?1:0)|(on?2:0)];
    s.a=clipRow(h.actor);s.k=[Math.max(0,ACT.indexOf(h.act)),h.combo,S.atk];
  }
  if(S.ans)s.an=S.ans;
  if(S.host)s.w=packWorld();
  // оқиғалар: көлемге сыйғанынша
  let l=S.out,j;for(;;){s.e=l.map(e=>[e.n,e.t,...e.a]);j=JSON.stringify(s);if(!l.length||bytes.encode(j).length<LIMIT)break;l=S.link.keep&&l[0].at?l.slice(1):l.slice(0,-1)}
  const t=now();for(const e of l)e.at=e.at||t;
  S.out=S.out.filter(e=>S.link.keep?!e.at||t-e.at<S.link.keep:!e.at);
  return s;
}
function packWorld(){
  const w={g:S.g,ep:S.ep,m:G.hero?MODES.indexOf(isLive()?'run':G.mode):0,s:PROFILE.SUBJECTS.indexOf(S.subject),i:G.hero?G.bossIndex:S.stage,pl:S.pl,n:S.co.n};
  if(!G.level||!G.boss)return w;
  if(S.quiz)w.q=[S.quiz.id,S.quiz.raw,S.quiz.perm,Math.max(0,Math.ceil(QUIZ-(now()-S.quiz.t0)/1000))];
  const L=G.level;w.ar=L.arena?1:0;w.en=[];
  let d='';for(let i=0;i<S.gone.length;i+=4)d+=(S.gone[i]|S.gone[i+1]<<1|S.gone[i+2]<<2|S.gone[i+3]<<3).toString(16);w.d=d;
  for(const e of L.enemies){const k=ST.indexOf(e.state);if(k<0||e.gone||w.en.length>=16)continue;
    const row=[e.id,r2(e.x),r2(e.z),r2(e.y),r2(e.dir),Math.ceil(e.hp),k,r2(e.tilt),...clipRow(e.actor)];if(e.group<0)row.push(KIND.indexOf(e.kind));w.en.push(row)}
  const b=G.boss,a=b.actor,p=b.plan,t=p?.touch,q=b.rock;
  w.b=[b.index,r2(b.x),r2(b.y),r2(b.z),r2(b.dir),Math.ceil(b.hp),b.maxHp,BST.indexOf(b.state),r2(b.open),b.phase,
    (b.gone?1:0)|(p?.limp?2:0)|(p?.burn?4:0)|(p?.an?.hot?8:0)|(a.limp?16:0)|(b.spin>0?32:0),r2(Math.max(0,b.shock)),t?r2(b.radius+t.r):0,t?r2(b.dmg*b.pw*t.k):0];
  if(a.mixer){w.c=clipRow(a);w.ct=r2(a.cur?.time||0)}
  if(a.want)w.w=[...WANT.map(k=>r2(a.want[k])),a.rate];
  if(a.necks)w.nk=a.necks.map((n,i)=>n.lunge>0||n.look>0||n.fire>0||n.breath>0?[i,r2(n.lunge),r2(n.T),r2(n.aim?.x||0),r2(n.aim?.z||0),r2(n.look),r2(n.fire),r2(Math.max(0,n.breath))]:0).filter(Boolean);
  if(q)w.rk=q.fly?[2,r2(q.T),r2(q.x0),r2(q.y0),r2(q.z0),r2(q.x1),r2(q.z1)]:[1];
  return w;
}

/* ---------- қабылдау ---------- */
function readWorld(v){
  v=obj(v);const w={g:int(v.g,0,2e9),ep:int(v.ep,0,1e9),m:MODES[int(v.m,0,6)],s:PROFILE.SUBJECTS[int(v.s,-1,99,-1)],i:int(v.i,0,4),pl:arr(v.pl).filter(x=>typeof x==='string').slice(0,MAX-1),n:int(v.n,1,MAX,1),ar:!!v.ar,q:null,rows:new Map(),gone:null,b:null};
  if(Array.isArray(v.q)){const parts=BANK[w.s]?.[int(v.q[1],0,1e5)]?.split('|'),perm=arr(v.q[2]);
    if(parts&&perm.length===parts.length-1&&parts.slice(1).every((_,i)=>perm.includes(i)))w.q={id:int(v.q[0],0,1e9),raw:parts.join('|'),q:parts[0],options:perm.map(i=>parts[i+1]),answer:perm.indexOf(0),left:int(v.q[3],0,99)}}
  if(typeof v.d==='string'){w.gone=[];for(const c of v.d.slice(0,80)){const n=parseInt(c,16)||0;w.gone.push(n&1,n>>1&1,n>>2&1,n>>3&1)}}
  for(const e of arr(v.en).slice(0,20)){if(!Array.isArray(e))continue;w.rows.set(int(e[0],0,1e6),{x:num(e[1],-80,80),z:num(e[2],-400,40),y:num(e[3],-5,30),dir:num(e[4],-1e4,1e4),hp:num(e[5],0,1e5),st:ST[int(e[6],0,ST.length-1)],tilt:num(e[7],-4,4),clip:readClip(e.slice(8,12)),kind:KIND[int(e[12],0,3)]})}
  if(Array.isArray(v.b)){const q=v.b,k=arr(v.w),r=arr(v.rk);
    w.b={i:int(q[0],0,4),x:num(q[1],-80,80),y:num(q[2],-5,30),z:num(q[3],-400,40),dir:num(q[4],-1e4,1e4),hp:num(q[5],0,1e5),max:num(q[6],1,1e5,1),st:BST[int(q[7],0,3)],open:num(q[8],0,99),phase:int(q[9],1,2,1),fl:int(q[10],0,63),shock:num(q[11],0,9),tr:num(q[12],0,9),td:num(q[13],0,200),
      clip:v.c?readClip(v.c):null,ct:num(v.ct,0,60),want:k.length?WANT.map((_,i)=>num(k[i],0,3)):null,rate:num(k[7],.5,30,5),
      necks:arr(v.nk).slice(0,7).map(n=>{n=arr(n);return {i:int(n[0],0,6),lunge:num(n[1],0,1),T:num(n[2],.1,3,.62),aim:{x:num(n[3],-80,80),z:num(n[4],-400,40)},look:num(n[5],0,4),fire:num(n[6],0,4),breath:num(n[7],0,4)}}),
      rock:r[0]===2?{fly:1,T:num(r[1],.1,3,.6),x0:num(r[2],-80,80),y0:num(r[3],0,30),z0:num(r[4],-400,40),x1:num(r[5],-80,80),z1:num(r[6],-400,40)}:r[0]===1?{fly:0}:null}}
  return w;
}
function receive(id,d){
  if(!S||!d||typeof d!=='object'||d.v!==1)return;
  let m=S.mates.get(id);if(!m){if(S.mates.size>=8)return;m={id,name:'',buf:[],q:-1,n:0,todo:[],off:null,at:0,actor:null,x:0,y:0,z:0,dir:0,hp:1,maxHp:1,vis:{},shown:false,layW:0,act:'',combo:0,atk:-1,arm:'sabre'};S.mates.set(id,m)}
  const q=int(d.q,0,1e9),t=num(d.t,0,1e12),at=now();if(q<=m.q)return;m.q=q;m.at=at;
  const o=at-t;m.off=m.off===null||o<m.off||o-m.off>3000?o:m.off+(o-m.off)*.01;
  m.name=PROFILE.tidy(d.nm);m.h=d.h===1;m.ep=int(d.ep,0,1e9);
  m.look=arr(d.lk);m.armId=ARM_IDS[int(d.am,0,99)]||'sabre';m.an=Array.isArray(d.an)?[int(d.an[0],0,1e9),!!d.an[1]]:null;
  const p=Array.isArray(d.p)?d.p:null,k=arr(d.k);
  const s={t,w:null,p:p?{x:num(p[0],-80,80),y:num(p[1],-5,30),z:num(p[2],-400,40),dir:num(p[3],-1e4,1e4),hp:num(p[4],0,1e4),max:num(p[5],1,1e4,100),fl:int(p[6],0,3),clip:readClip(d.a),act:ACT[int(k[0],0,4)],combo:int(k[1],0,4),atk:int(k[2],0,1e9)}:null};
  if(m.h&&!S.host&&(!S.boss||S.boss===id)){S.boss=id;s.w=readWorld(d.w);S.w=s.w}
  m.buf.push(s);if(m.buf.length>14)m.buf.shift();
  for(const e of arr(d.e).slice(0,200)){if(!Array.isArray(e))continue;const n=int(e[0],0,1e9);if(n<=m.n)continue;m.n=n;if(m.todo.length<300)m.todo.push([num(e[1],0,1e12),at,...e.slice(2)])}
}
// екі күйдің арасы: сәл кешіктіріп көрсетіледі, сонда қозғалыс тегіс
function sample(m){
  const T=now()-m.off-DELAY,l=m.buf;let i=l.length-1;while(i>0&&l[i].t>T)i--;
  const A=l[i],B=l[i+1]||A,gap=Math.min(B.t-A.t,150);
  return {A,B,T,k:B===A?0:clamp((T-(B.t-gap))/gap,0,1)};
}

/* ---------- басқа ойыншылар ---------- */
const gg={power:NaN,lock:null,hero:null,coop:{hit:()=>true,hitBoss:()=>true,push:()=>true},get level(){return G.level},get boss(){return G.boss}};
// бөтен қимылдың дыбысы өз орнынан естіледі, экранымыз дірілдемейді
function from(m,fn){const f=UI.sfx,s=FX.shake;UI.sfx=(n,p)=>f(n,{x:m.x,z:m.z,...p});try{fn()}catch(e){console.error(e)}finally{UI.sfx=f;FX.shake=s}}
function hideMate(m){if(m.actor){m.actor.remove();m.actor=null}m.tag?.remove();m.tag=null;m.row?.remove();m.row=null}
const active=m=>S.host?S.pl.includes(m.id):m.id===S.boss||!!S.w?.pl.includes(m.id);
function moveMate(m,dt){
  if(!m.buf.length)return;
  const s=sample(m),p=s.A.p,q=s.B.p||p,had=m.on;
  m.fresh=now()-m.at<3000;m.on=!!p&&m.fresh&&!!(p.fl&2)&&m.ep===S.ep&&!!G.hero;
  if(!p||!G.level||m.ep!==S.ep){hideMate(m);m.dead=false;return}
  const far=Math.hypot(q.x-p.x,q.z-p.z)>6,k=far?(s.k<.5?0:1):s.k;
  m.x=lerp(p.x,q.x,k);m.y=lerp(p.y,q.y,k);m.z=lerp(p.z,q.z,k);m.dir=angLerp(p.dir,q.dir,s.k);
  m.hp=p.hp;m.maxHp=p.max;m.dead=!!(p.fl&1);
  if(!m.actor){m.actor=heroActor();m.vis={};m.atk=p.atk;m.lookKey='';VX.dust(m.x,m.z,8,3)}
  const a=m.actor,lk=m.look.join();
  if(m.lookKey!==lk){m.lookKey=lk;const o={};LOOKS.forEach((g,i)=>{o[g.id]=g.options[int(m.look[i],0,g.options.length-1)].id});applyLook(a,o)}
  if(m.arm!==m.armId||!a.held){m.arm=m.armId;setArm(a,m.arm)}
  a.root.position.set(m.x,m.y,m.z);a.root.rotation.y=m.dir;applyClip(a,m.vis,p.clip);
  m.act=p.act;m.combo=p.combo;m.t=(m.t||0)+dt;m.view=m.dir;
  if(p.atk!==m.atk){m.atk=p.atk;const l=WEAPONS[m.arm].steps;m.step=m.lay=l[clamp(p.combo-1,0,l.length-1)];m.layT=0;m.t=0;m.hit=false;a.aim=.35}
  a.update(dt);if(!m.dead)poseHero({hero:m},dt);
}
// соққының көрінісі: қарудың өз әрекеті, бірақ зияны жоқ (dmg=NaN)
function mateHit(m){
  const L=G.level,W=WEAPONS[m.arm],St=m.step,n=L.arms.length;gg.hero=m;m.tg=aim(gg,W);
  from(m,()=>W.hit(gg,m,St));
  for(const o of L.arms.splice(n)){
    o.dmg=NaN;
    if(o.kind==='blade'||o.kind==='star')S.fly.push({...o,m,left:o.left||14,v:o.kind==='blade'?20:23});
    else if(o.kind==='flask')S.fly.push({...o,m});
    else L.arms.push(o);
  }
}
const FLY={
  fire(o,dt){o.x+=Math.sin(o.dir)*24*dt;o.z+=Math.cos(o.dir)*24*dt;VX.fireTrail(o.x,1.4,o.z,Math.sin(o.dir),Math.cos(o.dir));
    if(o.t<1.3&&!targets(G).some(e=>Math.hypot(e.x-o.x,e.z-o.z)<e.radius+.9)&&!PH.insideSolid(o.x,1.4,o.z))return true;VX.fireBoom(o.x,1.4,o.z);UI.sfx('fireHit',{x:o.x,z:o.z})},
  blade(o,dt){if(!o.back&&(o.left-=o.v*dt)<=0)o.back=true;if(o.back)o.dir=Math.atan2(o.m.x-o.x,o.m.z-o.z);
    o.x+=Math.sin(o.dir)*o.v*dt;o.z+=Math.cos(o.dir)*o.v*dt;VX.shape('blade',o.x,1.15,o.z,o.t*24,.16,0,.92);return o.t<2.2&&!(o.back&&Math.hypot(o.m.x-o.x,o.m.z-o.z)<1)},
  star(o,dt){o.x+=Math.sin(o.dir)*o.v*dt;o.z+=Math.cos(o.dir)*o.v*dt;VX.shape('star',o.x,o.y,o.z,o.t*20,.5,0,1.5);VX.puff(VX.GLOW,o.x,o.y,o.z,{life:.2,s0:.55,s1:.06,c0:0xffd860,c1:0xff7a20});return o.t<.6},
  flask(o){const k=Math.min(1,o.t/o.T),x=lerp(o.x0,o.x,k),z=lerp(o.z0,o.z,k);VX.shape('flask',x,lerp(o.y0,.35,k)+k*(1-k)*(2.4+o.T*4),z,o.t*7,o.t*11,0,1.15);if(k<1)return true;
    UI.sfx('flask',{x,z});VX.splash(x,.4,z,0x86ff4a,0x2c7a18);VX.puddle(x,z,2.7,3.2,0x66e038)},
  whirl(o,dt){o.fx.move(o.x,o.z);o.fx.dust(o.x,o.z);PH.swirl(o.x,o.z,4.2,dt);if(o.t<WIND)return true;o.fx.end();VX.windBurst(o.x,o.z);UI.sfx('wind',{x:o.x,z:o.z})}
};
const whirl=(x,z,big)=>{const b=G.boss,fx=VX.whirl(x,z,big?Math.min(6.5,b.radius+2.4):3.2,WIND+.35,big?b.height+1:5.8);if(fx)VX.shock(x,z,5,0xeafffb,0x58c8c0,.5);return fx};
function ghostCast(m,id,x,y,z,dir){
  if(Object.hasOwn(MAGIC,id)){MAGIC[id].cast(G,m,1,{ghost:true});return}
  if(id==='fire'){S.fly.push({kind:'fire',x:x+Math.sin(dir),z:z+Math.cos(dir),dir,m});UI.sfx('fire')}
  else if(id==='heal'){VX.shock(x,z,3.4,0xd0ffd8,0x40e080,.6);VX.flash(x,2.5,z,0x7dffa0,50,.6);UI.sfx('heal')}
  else if(id==='bolt'){let t=null,bd=16;for(const e of targets(G)){const d=Math.hypot(e.x-x,e.z-z)-e.radius;if(d<bd){bd=d;t=e}}const tx=t?t.x:x+Math.sin(dir)*6,tz=t?t.z:z+Math.cos(dir)*6;VX.strike(tx,t===G.boss?t.height*.55:1.1,tz);UI.sfx('bolt',{x:tx,z:tz})}
}

/* ---------- келген оқиғалар ---------- */
const pos=(a,i)=>[num(a[i],-80,80),num(a[i+1],-400,40)];
// қонақтан: соққы (h), қатыру/тарту (f), құйын (w); бәрінен: сиқыр (c)
function fromMate(m,a){
  const e=a[0];
  if(e==='c'){const [x,z]=pos(a,2);from(m,()=>ghostCast(m,String(a[1]),x,num(a[4],0,20),z,num(a[5],-1e4,1e4)))}
  else if(e==='w'){const [x,z]=pos(a,1),big=!!a[4]&&!G.boss.dead,fx=whirl(x,z,big);if(!fx)return;
    if(S.host&&!m.h)G.level.winds.push({x,z,t:0,tick:.2,mul:num(a[3],1,4,1),fx,boss:big});else S.fly.push({kind:'whirl',x,z,fx,t:0,m})}
  else if(!S.host)return;
  else if(e==='h'){
    const id=int(a[1],-1,1e6,-2),dmg=int(a[2],1,400,1),fx=num(a[3],-1,1),fz=num(a[4],-1,1),h=G.hero,o={push:num(a[6],0,3,1),hold:num(a[7],0,6),dot:!!a[8]},c=[h.chainN,h.chainT];h.chainN=0;h.chainT=0;
    if(id===-1)hurtBoss(G,dmg,!!a[5],fx,fz,o);else{const t=S.byId.get(id);if(t&&t.state!=='hidden')hurtEnemy(G,t,dmg,fx,fz,!!a[5],o)}
    [h.chainN,h.chainT]=c;
  }else if(e==='f'){const t=S.byId.get(int(a[1],0,1e6,-1));if(t)afflict(G,t,{hold:num(a[2],0,8),vx:num(a[3],-30,30),vz:num(a[4],-30,30)})}
}
// хосттан: қауіпті белгі (z), оқ (p), моб соққысы (m), белгілерді өшіру (o, x), дыбыс (s)
function fromHost(a){
  const L=G.level,e=a[0];
  if(e==='z'){const [x,z]=pos(a,1),f=int(a[6],0,63),l=Array.isArray(a[8])?pos(a[8],0):null,p=Array.isArray(a[9])?{life:num(a[9][0],0,12,2),r:num(a[9][1],0,8)}:null;
    if(L.zones.length<60)warn(G,x,z,num(a[3],.2,12,1),num(a[4],.05,5,.6),num(a[5],0,200),{color:int(a[7],0,0xffffff),rock:!!(f&1),claw:!!(f&2),own:!!(f&4),quiet:!!(f&8),line:l,pool:p,wave:num(a[10],0,30)})}
  else if(e==='p'){const [x,z]=pos(a,1);if(L.shots.length<120)shoot(G,V.set(x,num(a[3],0,20,1.4),z),{x:num(a[4],-1,1),z:num(a[5],-1,1)},num(a[6],0,40,8),num(a[7],0,200),int(a[8],0,0xffffff),false,num(a[9],0,5))}
  else if(e==='m'){const [x,z]=pos(a,2),t=S.byId.get(int(a[1],0,1e6)),h=G.hero;if(Math.hypot(h.x-x,h.z-z)<num(a[4],.2,5,1)+.55&&h.y<1.2)hurtHero(G,num(a[5],0,200),t||{x,z});
    if(a[6]){VX.dust(x,z,9,4);VX.shock(x,z,2.6,0xffd0a0,0xc06a30,.35);PH.blast(x,z,2.4,6,1.4);UI.sfx('stomp',{x,z});shake(.3)}}
  else if(e==='o')L.zones=L.zones.filter(z=>!z.own||(dropZone(z),false));
  else if(e==='x')clearZones(G,true);
  else if(e==='s'){const [x,z]=pos(a,2);if(/^[a-zA-Z]\w{0,15}$/.test(a[1]))UI.sfx(a[1],{x,z,vol:num(a[4],0,1,1),rate:num(a[5],.4,2,1)})}
}
const V=new THREE.Vector3();
function runEvents(m){
  if(!m.todo.length)return;const T=now()-m.off-DELAY,live=G.hero&&isLive()&&m.ep===S.ep;
  while(m.todo.length&&(m.todo[0][0]<=T||now()-m.todo[0][1]>1500)){const a=m.todo.shift().slice(2);if(!live||!active(m))continue;try{if(m.id===S.boss)fromHost(a);fromMate(m,a)}catch(e){console.error(e)}}
}

/* ---------- қонақ: хосттың әлемін қайталау ---------- */
function world(){const m=S.mates.get(S.boss);if(!m||!m.buf.length)return null;const s=sample(m);return s.A.w&&s.A.w.ep===S.ep&&s.A.w.i===G.bossIndex?s:null}
const quietly=fn=>{const t=FX.text;FX.text=()=>{};mute=true;try{fn()}finally{FX.text=t;mute=false}};
function killMob(e){const l=e.last||{x:-Math.sin(e.dir),z:-Math.cos(e.dir),heavy:false};quietly(()=>{e.hp=1;hurtEnemy(G,e,1,l.x,l.z,l.heavy,{dot:true})})}
function killBoss(){const b=G.boss;quietly(()=>{b.gone=false;b.state='open';b.winDmg=0;b.hp=1;hurtBoss(G,9,true)})}
function bury(e){e.state='dead';e.t=9;e.vy=e.y=e.tilt=0;e.actor.root.visible=false;dropMark(e)}
function puffBoss(b){for(let i=0;i<14;i++){const q=rnd(0,6.28);VX.puff(VX.FIRE,b.x+Math.sin(q)*rnd(0,1.2),rnd(.4,b.height*.75),b.z+Math.cos(q)*rnd(0,1.2),{v:[Math.sin(q)*2.4,rnd(.5,2.4),Math.cos(q)*2.4],life:rnd(.5,.9),s0:rnd(.8,1.3),s1:rnd(1.8,2.6),c0:tn(b.index?0x6ad04a:0x5a1828),c1:tn(b.index?0x2a1a3a:0x120a10),a:.6,solid:true,drag:2.5})}VX.flash(b.x,2,b.z,tn(b.index?0x6ad04a:0xff6040),60,.3)}
// алаңға біреу кірсе, шайқас бәріне басталады: сыртта қалғандар кіреберіске қойылады
function enterArena(){const h=G.hero,A=G.level.arena;if(!A||Math.hypot(h.x-A.x,h.z-A.z)<=A.r+1)return;const s=A.s-A.r+2.5;h.x=pathX(s)+rnd(-1.5,1.5);h.z=-s;cam.snap=true;VX.dust(h.x,h.z,10,4)}
function mirrorMob(e,dt){
  const s=S.now;if(!s)return true;
  const p=s.A.w.rows.get(e.id),a=e.actor;
  if(e.id<S.gone.length?s.A.w.gone?.[e.id]:!p){if(e.state!=='hidden'&&S.sync)killMob(e);else bury(e);return false}
  if(!p)return true;
  const q=s.B.w?.rows.get(e.id)||p,k=s.k,L=G.level;
  if(e.state==='hidden'){scene.add(a.root);a.root.visible=true;a.root.rotation.order='YXZ';e.x=p.x;e.z=p.z;
    if(e.door&&!e.order&&p.st==='exit'){openDoor(e.door);UI.sfx('wood',{x:p.x,z:p.z})}if(e.door)VX.dust(e.door.px,e.door.pz,4,2)}
  if(e.state!==p.st){e.state=p.st;e.t=0;
    if(p.st==='windup'){const r=e.kind==='shaman'?.8:e.kind==='brute'?2.2:1.1;dropMark(e);e.mark=disc(r,0xff3020,.28);e.mr=r;UI.sfx('mobatk',{x:p.x,z:p.z,rate:{brute:.7,rogue:1.18}[e.kind]||1})}
    else dropMark(e)}
  e.t+=dt;if(p.hp<e.hp-.5&&a.flash<=0)a.flash=.07;
  e.hp=p.hp;e.maxHp=Math.max(p.hp,Math.round(e.k.hp*(1+.5*(s.A.w.n-1))));
  e.x=lerp(p.x,q.x,k);e.z=lerp(p.z,q.z,k);e.y=lerp(p.y,q.y,k);e.dir=angLerp(p.dir,q.dir,k);e.tilt=lerp(p.tilt,q.tilt,k);e.vx=e.vz=e.vy=0;
  if(e.mark){const n=e.kind==='brute'?1.9:e.k.reach*.55,o=e.kind==='shaman'?0:n;e.mark.position.set(e.x+Math.sin(e.dir)*o,.06,e.z+Math.cos(e.dir)*o);e.mark.scale.setScalar(clamp(e.t/e.k.windup,.1,1))}
  if(dist(e,G.hero)<14)L.combat=true;
  applyClip(a,e.vis||={},p.clip);a.root.position.set(e.x,e.y+Math.sin(-e.tilt)*.28*e.k.scale,e.z);a.root.rotation.set(e.tilt,e.dir,0);a.update(dt);
  return true;
}
function mirrorBoss(dt){
  const s=S.now,b=G.boss,L=G.level,h=G.hero;if(!s||!s.A.w.b||s.A.w.b.i!==b.index)return;
  const p=s.A.w.b,q=s.B.w?.b?.i===p.i?s.B.w.b:p,a=b.actor,was=b.state,gone=!!(p.fl&1),ox=b.x,oz=b.z;
  L.arena=s.A.w.ar?b.arena:null;if(L.arena)enterArena();
  if(p.st==='dead'){killBoss();return}
  b.maxHp=p.max;if(p.hp<b.hp-.5&&a.flash<=0)a.flash=.06;b.hp=p.hp;b.open=p.open;b.phase=p.phase;b.shock=Math.max(b.shock,p.shock);b.spin=p.fl&32?.3:0;
  const jump=gone!==!!(q.fl&1)||Math.hypot(q.x-p.x,q.z-p.z)>9,k=jump?0:s.k,y0=b.y;
  b.x=lerp(p.x,q.x,k);b.y=lerp(p.y,q.y,k);b.z=lerp(p.z,q.z,k);b.dir=angLerp(p.dir,q.dir,k);
  if(gone!==b.gone){b.gone=gone;puffBoss(b);if(!gone&&a.last)a.last.set(b.x,0,b.z)}
  if(y0>1&&b.y<=.05){VX.dust(b.x,b.z,12,6);shake(.4)}
  if(was!==p.st){b.state=p.st;
    if(p.st==='shield'){b.shT=was==='sleep'?-3.6:0;if(was==='sleep'){VX.shock(b.x,b.z,b.radius+6,0xffffff,0xff9a30,.55);shake(.6)}else{VX.shock(b.x,b.z,7,0xd8ffff,0x30b8e0,.6)}}
    if(p.st==='open')b.winDmg=0}
  b.plan={limp:p.fl&2,burn:p.fl&4,an:{hot:!!(p.fl&8)}};a.limp=!!(p.fl&16);
  a.eye=b.state==='sleep'||p.fl&2||gone?null:near(b)||h;
  // жүгіріп соғу: екі кадр арасындағы жолын тексереміз
  if(p.tr&&Math.hypot(b.x-ox,b.z-oz)<6){const dx=b.x-ox,dz=b.z-oz,l=dx*dx+dz*dz||1e-6,u=clamp(((h.x-ox)*dx+(h.z-oz)*dz)/l,0,1);if(Math.hypot(h.x-ox-dx*u,h.z-oz-dz*u)<p.tr&&h.y<1.6)hurtHero(G,p.td,b)}
  if(p.clip&&a.mixer){applyClip(a,b.vis||={},p.clip);
    if(p.clip[1]===0&&a.cur)a.cur.time=q.clip&&q.clip[3]===p.clip[3]&&q.ct>=p.ct?lerp(p.ct,q.ct,s.k):p.ct}
  if(p.want&&a.want){WANT.forEach((n,i)=>{a.want[n]=p.want[i]});a.rate=p.rate;
    if(S.neck!==s.A){S.neck=s.A;for(const n of p.necks){const o=a.necks[n.i];o.aim=n.aim;o.T=n.T;o.look=n.look;o.fire=n.fire;o.breath=n.breath;if(n.lunge>o.lunge||o.lunge-n.lunge>.15)o.lunge=n.lunge}}}
  const r=p.rock,key=r&&r.fly?r.x1+','+r.z1+','+r.x0:'';
  if(!r)b.rock=b.rock?.fly?b.rock:null;else if(!r.fly){if(!b.rock)b.rock={t:0,fly:0};S.rock=''}else if(S.rock!==key){S.rock=key;b.rock={...r,t:0}}
}

/* ---------- хост: нысана, күш, нөмірлер ---------- */
const alive=()=>{const l=[];if(!G.hero.dead)l.push(G.hero);for(const m of S.mates.values())if(m.on&&!m.dead&&active(m))l.push(m);return l};
function near(o,l=alive()){let best=null,bd=1e9;for(const h of l){const d=dist(o,h)-(h===o.foe?1.5:0);if(d<bd){bd=d;best=h}}return best}
function aimAll(){
  const L=G.level,b=G.boss,l=S.host?alive():[G.hero],co=S.co;co.heroes=l.length?l:[G.hero];
  const kE=1+.5*(co.n-1),kB=1+.6*(co.n-1);
  for(const e of L.enemies){
    if(e.id===undefined){e.id=S.nextId++;S.byId.set(e.id,e)}
    if(!S.host){e.foe=G.hero;continue}
    if(e.id<S.gone.length&&e.state==='dead')S.gone[e.id]=1;
    watch(e.actor);e.foe=near(e,l)||G.hero;e.base||=e.maxHp;
    if(e.kn!==co.n&&(!e.kn||e.state==='hidden')&&e.state!=='dead'){e.kn=co.n;e.hp=e.maxHp=Math.round(e.base*kE)}
  }
  if(!S.host)return;
  if(b.actor.mixer)watch(b.actor);b.base||=b.maxHp;
  if(b.kn!==co.n&&(!b.kn||b.state==='sleep')&&!b.dead){b.kn=co.n;b.hp=b.maxHp=Math.round(b.base*kB)}
  const f=b.plan&&b.foe&&!b.foe.dead&&l.includes(b.foe)?b.foe:near(b,l)||G.hero;
  if(f!==b.foe){b.foe=f;b.hv=null}
}

/* ---------- fight.js, bosses.js, main.js шақыратын крюктер ---------- */
const HOOKS={
  heroes:[],n:1,
  get host(){return S.host},get foe(){return G.boss?.foe},
  tick,draw,leave:()=>close(),
  // кідіріс пен HUD баптау кезінде де әлем жүре береді
  live(){if(G.mode!=='pause'&&G.mode!=='hud')return false;api.clearInput();return true},
  wake(){if(G.mode==='hud')document.querySelector('.editor .ok')?.click();if(G.mode==='pause'){UI.kit.clear();G.mode='run'}},
  world(dt,time){
    aimAll();
    if(S.host){
      updateEnemies(G,dt);
      const f=UI.sfx,b=G.boss,was=G.level.arena;let n=0;UI.sfx=(s,p)=>{f(s,p);if(n++<4)ev('s',s,r2(p?.x??b.x),r2(p?.z??b.z),r2(p?.vol??1),r2(p?.rate??1))};
      try{updateBoss(G,dt,time)}finally{UI.sfx=f}
      if(G.level.arena&&!was)enterArena();
    }else{
      S.now=world();const s=S.now;
      if(s)for(const [id,p] of s.A.w.rows)if(id>=S.gone.length&&!S.byId.has(id)){const e=makeEnemy(p.kind,p.x,p.z,-1);e.id=id;S.byId.set(id,e);G.level.enemies.push(e)}
      updateEnemies(G,dt);if(s)S.sync=true;updateBoss(G,dt,time);
    }
    for(const m of S.mates.values())if(m.actor&&m.act==='atk'&&m.step&&!m.hit&&m.t>=m.step.dur*m.step.at){m.hit=true;mateHit(m)}
    S.fly=S.fly.filter(o=>{o.t=(o.t||0)+dt;return FLY[o.kind](o,dt)});
  },
  mirrors:b=>!S.host&&!b.dead,
  mirror(e,dt){return S.host||e.state==='dead'?false:mirrorMob(e,dt)},
  boss:mirrorBoss,
  // қонақтың соққысы: сан мен жарқылды бірден көрсетеміз, зиянын хост есептейді. NaN — бөтен ойыншының көрінісі ғана
  hit(e,dmg,fx,fz,heavy,o){
    if(mute)return false;if(!(dmg>0))return true;if(S.host)return false;
    ev('h',e.id,Math.round(dmg),r2(fx||0),r2(fz||0),heavy?1:0,r2(o.push??1),r2(o.hold||0),o.dot?1:0);e.last={x:fx||0,z:fz||0,heavy:!!heavy};
    if(!o.dot){streak(G);if(e.actor.flash<=0)e.actor.flash=o.push<.5?.05:.1;UI.sfx(e.kind==='shaman'?'hitflesh':'hitbone',{x:e.x,z:e.z})}
    FX.text(e.x+rnd(-.35,.35),e.y+e.k.scale*2.4,e.z,String(dmg),heavy?'crit':'');return true},
  hitBoss(dmg,heavy,fx,fz,o){
    if(mute)return false;if(!(dmg>0))return true;const b=G.boss,a=b.actor;if(S.host||b.state!=='open')return false;
    const q=Math.atan2(G.hero.x-b.x,G.hero.z-b.z);if(fx===undefined){fx=-Math.sin(q);fz=-Math.cos(q)}
    ev('h',-1,Math.round(dmg),r2(fx),r2(fz),heavy?1:0,r2(o.push??1),r2(o.hold||0),o.dot?1:0);
    FX.text(b.x+rnd(-.6,.6),b.height*.85+b.y,b.z,String(dmg),heavy?'crit':'');
    if(!o.dot){streak(G);a.flash=.08;a.jolt(fx,fz,heavy?1.5:.6);VX.metalHit(b.x+Math.sin(q)*b.radius,rnd(1.2,b.height*.55)+b.y,b.z+Math.cos(q)*b.radius,0xffc080);UI.sfx(b.index===2?'hitmetal':b.index===1?'hitbone':'hitflesh')}
    return true},
  push(e,hold,vx,vz){if(S.host)return false;ev('f',e.id,r2(hold||0),r2(vx||0),r2(vz||0));return true},
  warn(Z,line){if(S.host)ev('z',r2(Z.line?Z.line.x:Z.x),r2(Z.line?Z.line.z:Z.z),r2(Z.r),r2(Z.delay),r2(Z.dmg||0),(Z.rock?1:0)|(Z.claw?2:0)|(Z.own?4:0)|(Z.quiet?8:0),Z.color,line?[r2(line[0]),r2(line[1])]:0,Z.pool?[Z.pool.life,Z.pool.r||0]:0,Z.wave||0)},
  shot(p,d,speed,dmg,color,home){if(S.host)ev('p',r2(p.x),r2(p.z),r2(p.y),r2(d.x),r2(d.z),speed,r2(dmg),color,home||0)},
  blow(e,x,z){if(S.host)ev('m',e.id,r2(x),r2(z),e.mr,e.k.dmg,e.kind==='brute'?1:0)},
  cut(){if(S.host)ev('o')},
  clear(){if(S.host&&G.hero&&G.mode!=='menu')ev('x')},
  cast(h){if(h.spell!=='wind')ev('c',h.spell,r2(h.x),r2(h.z),r2(h.y),r2(h.dir))},
  wind(x,z,mul,big){ev('w',r2(x),r2(z),r2(mul),big?1:0);if(S.host)return false;const fx=whirl(x,z,big);if(fx)S.fly.push({kind:'whirl',x,z,fx});return true},
  // жаңа ойын: екі жақта да бірдей тізім, сондықтан нөмірі ретімен
  fresh(){
    const l=G.level.enemies;S.byId=new Map();S.gone=new Uint8Array(l.length);S.nextId=1000;S.sync=false;S.fly=[];S.now=null;S.quiz=S.ans=S.asked=null;S.waiting=false;S.rock='';
    l.forEach((e,i)=>{e.id=i;S.byId.set(i,e);if(e.state==='dead')S.gone[i]=1});
    if(S.host){S.g=(Math.random()*1e9|0)+1;S.ep++}
    watch(G.hero.actor);spread();
  },
  asked(q){S.ans=null;S.asked=now();if(!S.host)return;const parts=q.raw.split('|').slice(1);
    S.quiz={id:(S.qid=(S.qid||0)+1),raw:BANK[G.subject].indexOf(q.raw),perm:q.options.map(o=>parts.indexOf(o)),t0:now(),need:[...S.mates.values()].filter(m=>m.on&&active(m)).map(m=>m.id),got:new Map()}},
  answered(ok){S.ans=[S.host?S.quiz.id:S.qid,ok?1:0]},
  // өлген батыр жеңіс кезінде орнынан тұрады
  rise(){if(G.hero.dead)revive(null)},
  next(){if(S.host){S.ep++;return true}const w=S.w;if(w&&w.i>G.bossIndex){if(w.i===G.bossIndex+1)S.ep=w.ep;return true}S.waiting=true;return false},
  again(){S.ep++},
  fallen(){const b=document.querySelector('.result .cta:not(.ghost)'),p=document.querySelector('.result>p');if(p)p.textContent=T('Бәрің құладыңдар. Осы жалмауызбен қайта шайқасасыңдар!');
    if(!S.host&&b){const w=document.createElement('p');w.className='coop-hold';w.textContent=T('Хост қайта бастайды, күте тұр…');b.replaceWith(w)}}
};
const isLive=()=>G.mode==='run'||G.mode==='pause'||G.mode==='hud';
const place=()=>S.host?0:1+Math.max(0,S.w?S.w.pl.indexOf(S.link.me):0);
function spread(){const h=G.hero,ox=h.x,oz=h.z;h.x+=[0,2,-2,4][place()]||0;keepWalkable(h,ox,oz)}
function revive(m){const h=G.hero;Object.assign(h,{dead:false,sent:false,deadT:0,act:'',y:0,vy:0,inv:2.5,hp:Math.max(1,Math.round(h.maxHp*.5))});
  if(m){const q=rnd(0,6.28),ox=m.x,oz=m.z,A=G.level.arena;h.x=ox+Math.sin(q)*1.6;h.z=oz+Math.cos(q)*1.6;if(A){const d=Math.hypot(h.x-A.x,h.z-A.z);if(d>A.r-1){const D=Math.hypot(A.x-ox,A.z-oz)||1;h.x=ox+(A.x-ox)/D*1.6;h.z=oz+(A.z-oz)/D*1.6}}else keepWalkable(h,ox,oz);cam.snap=true}
  h.actor.play('Idle',{restart:true});VX.shock(h.x,h.z,3.4,0xd0ffd8,0x40e080,.6);VX.flash(h.x,2.5,h.z,0x7dffa0,70,1);UI.sfx('heal')}
function punish(){const h=G.hero;if(S.ans&&!S.ans[1]&&!h.dead){const d=Math.min(h.hp-1,Math.round(h.maxHp*.15));if(d>0){h.hp-=d;FX.text(h.x,h.y+2.6,h.z,'-'+d,'bad');UI.sfx('hurt')}}S.ans=S.host?null:S.ans;S.asked=null}

/* ---------- әр қадам ---------- */
function tick(dt){
  lastTick=now();
  for(const m of S.mates.values()){if(!active(m)){hideMate(m);continue}moveMate(m,dt);runEvents(m)}
  if(!S)return;
  const h=G.hero;
  if(h){if(h.act==='atk'&&(S.wasAct!=='atk'||h.t<S.wasT||h.combo!==S.wasC))S.atk++;S.wasAct=h.act;S.wasT=h.t;S.wasC=h.combo}
  if(S.host)lead();else follow(dt);
  if(!S)return;
  // өлгеннен кейін 6 с өткенде тірі досының қасында тұрады
  if(h&&h.dead&&isLive()&&h.deadT>=REVIVE){const m=[...S.mates.values()].find(m=>m.on&&!m.dead&&active(m));if(m)revive(m)}
  team();
  if(now()-S.sent>=SEND&&(!S.link.ready||S.link.ready())){S.sent=now();S.link.send(pack())}
}
function lead(){
  S.pl=S.pl.filter(id=>S.mates.has(id));
  for(const m of S.mates.values())if(!m.h&&S.pl.length<MAX-1&&!S.pl.includes(m.id)){S.pl.push(m.id);tell(T('{0} қосылды',nick(m.name)))}
  S.co.n=1+S.pl.length;if(!G.hero)return;
  const q=S.quiz;
  if(q&&G.mode==='quiz'){
    for(const m of S.mates.values())if(m.an&&m.an[0]===q.id)q.got.set(m.id,m.an[1]);
    const wait=q.need.filter(id=>!q.got.has(id)&&S.mates.get(id)?.fresh);q.wait=wait.length;
    if(S.ans&&!wait.length||now()-q.t0>QUIZ*1000){const ok=!!S.ans?.[1]||[...q.got.values()].includes(true);S.quiz=null;UI.closeBattle();G.mode='run';punish();quizResult(G,ok)}
  }
  // ешкім тірі қалмаса ғана жеңіліс
  if(isLive()&&G.hero.dead&&G.hero.deadT>1.6&&!alive().length){HOOKS.wake();api.heroDead(true)}
}
function follow(){
  const m=S.mates.get(S.boss),t=now();
  if(!m||!m.buf.length){if(t-S.born>7000)close('none');return}
  if(t-m.at>15000){close('lost');return}
  const w=sample(m).A.w;if(!w)return;
  if(!w.pl.includes(S.link.me)){if(w.pl.length>=MAX-1)close('full');return}
  S.co.n=w.n;
  if(!w.g)return;
  if(w.g!==S.g){ // жаңа ойын, не жүріп жатқан ойынға қосылу
    if(!w.s)return;S.g=w.g;S.ep=w.ep;S.subject=w.s;UI.kit.clear();api.newGame(w.s,w.i);
    const p=sample(m).A.p,h=G.hero;if(p&&Math.hypot(p.x-h.x,p.z-h.z)>12){h.x=p.x;h.z=p.z;cam.snap=true}return}
  if(!G.hero||G.mode==='win')return;
  if(w.i>G.bossIndex){
    if(G.mode==='reward'||G.mode==='map'){if(S.waiting){S.waiting=false;if(w.i===G.bossIndex+1)S.ep=w.ep;api.nextStage()}}
    else{HOOKS.wake();if(!G.boss.dead)killBoss();api.bossDead()}   // жалмауыздың өлгенін байланыс үзілгенде көрмей қалған
    return}
  if(w.ep!==S.ep){if(w.i===G.bossIndex&&G.mode!=='reward'&&G.mode!=='map'){S.ep=w.ep;HOOKS.wake();UI.kit.clear();api.retry();S.ans=null;spread()}else if(w.i===G.bossIndex)S.ep=w.ep;return}
  if(w.m==='lose'&&(isLive()||G.mode==='quiz')){HOOKS.wake();if(!G.hero.dead)G.hero.dead=true;api.heroDead(true);return}
  if(w.q&&w.m==='quiz'){S.left=w.q.left;if(isLive()&&S.qid!==w.q.id){HOOKS.wake();S.qid=w.q.id;clearZones(G);api.quiz(w.q)}}
  else if(G.mode==='quiz'){ // хост нәтижесін шығарды
    const b=G.boss,h=G.hero,ok=w.b?.st==='open';UI.closeBattle();G.mode='run';h.inv=Math.max(h.inv,1);h.act='';punish();
    if(ok){h.mana=Math.min(h.maxMana,h.mana+35);PH.shieldShards(b.x,b.height*.42,b.z,b.index===4?6:b.height*.5);VX.shock(b.x,b.z,9,0xffffff,0x38c8f0,.6);VX.flash(b.x,b.height*.5,b.z,0x7fe8ff,180,.5);PH.blast(b.x,b.z,8,6);shake(.6);UI.sfx('break')}
    else{VX.shock(b.x,b.z,b.radius+6,0xffffff,0xff4030,.55);shake(.5)}}
}

/* ---------- экрандағы жазулар: аттары, өмірлері, хабар ---------- */
// аты жоқ ойыншы: желіде бос келеді, әркім өз тілінде көреді
const nick=n=>n||T('Батыр');
const el=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls;if(text)e.textContent=text;return e};
let teamBox=null,noteBox=null,tellBox=null,tellT=0;
const colorOf=m=>COLORS[m.id===S.boss?0:1+Math.max(0,(S.host?S.pl:S.w?.pl||[]).indexOf(m.id))];
function team(){
  if(!teamBox){teamBox=el('div','coop-team');noteBox=el('div','coop-note');noteBox.setAttribute('role','status');document.getElementById('ui').append(teamBox,noteBox)}
  const show=!!G.hero&&(isLive()&&G.mode!=='hud'||G.mode==='quiz');teamBox.classList.toggle('hidden',!show||G.mode==='pause');
  for(const m of S.mates.values()){
    if(!m.actor){m.row?.remove();m.row=null;continue}
    if(!m.row){m.row=el('div','coop-mate');m.row.append(el('b',''),el('i',''));m.row.lastChild.append(el('s',''));teamBox.append(m.row)}
    const b=m.row.firstChild,t=m.dead?T('{0} · құлады',nick(m.name)):!m.fresh?T('{0} · байланыс жоқ',nick(m.name)):nick(m.name);if(b.textContent!==t)b.textContent=t;
    b.style.color=colorOf(m);m.row.lastChild.firstChild.style.transform='scaleX('+clamp(m.hp/m.maxHp,0,1).toFixed(2)+')';m.row.classList.toggle('off',m.dead||!m.fresh)}
  let s='';const h=G.hero,host=S.mates.get(S.boss);
  if(h){
    if(!S.host&&host&&now()-host.at>2500)s=T('Хостпен байланыс баяу, күте тұр…');
    else if(G.mode==='quiz'){const left=S.host?Math.max(0,Math.ceil(QUIZ-(now()-S.quiz.t0)/1000)):S.left??QUIZ;s=T(S.ans?'Достарыңның жауабын күтіп тұрмыз… {0} с':'Бірге жауап беріңдер: {0} с',left)}
    else if(S.waiting)s=T('Хост келесі қалаға бастайды, күте тұр…');
    else if(h.dead&&isLive())s=alive().length?T('Құладың! {0} с кейін досыңның қасында тұрасың',Math.max(1,Math.ceil(REVIVE-h.deadT))):'';
    else if(G.mode==='pause')s=T('Бірге ойнағанда ойын тоқтамайды');
  }
  if(noteBox.textContent!==s)noteBox.textContent=s;
}
function tell(t){clearTimeout(tellT);tellBox?.remove();tellBox=el('div','coop-tell',t);tellBox.setAttribute('role','status');document.getElementById('ui').append(tellBox);tellT=setTimeout(()=>{tellBox?.remove();tellBox=null},3200)}
function draw(){
  const layer=document.getElementById('fx');
  for(const m of S.mates.values()){
    if(!m.actor)continue;
    if(!m.tag){m.tag=el('div','coop-tag');m.tag.append(el('b',''));layer.appendChild(m.tag)}
    const t=m.tag;if(t.firstChild.textContent!==nick(m.name)){t.firstChild.textContent=nick(m.name)}t.style.color=colorOf(m);
    V.set(m.x,m.y+(m.dead?1:2.75),m.z).project(camera);const on=V.z<1&&Math.abs(V.x)<1.1&&G.mode!=='map';
    t.style.opacity=on?m.dead?.6:1:0;if(on)t.style.translate=(V.x+1)/2*innerWidth+'px '+(1-V.y)/2*innerHeight+'px';
  }
}

/* ---------- топ: ашу, қосылу, жабу ---------- */
const WHY={none:'Мұндай топ табылмады. Кодты тексеріп, қайта жаз.',full:'Топ толық: онда төрт ойыншы бар.',many:'Қазір топ тым көп. Сәлден соң қайталап көр.',denied:'Бұл бетте бірге ойнауға рұқсат жоқ. Claude-қа кіріп, қайта аш.',
  fail:'Қосыла алмадық. Интернетті тексеріп, қайталап көр.',lost:'Байланыс үзілді. Интернетті тексеріп, топқа қайта қосыл.',left:'Хост шықты. Топ жабылды.'};
async function join(code,host){
  const mine=S={host,code,link:null,mates:new Map(),pl:[],boss:null,w:null,out:[],evN:0,seq:0,atk:0,g:0,ep:0,subject:PROFILE.data.last||PROFILE.SUBJECTS[0],stage:0,sent:0,born:now(),fly:[],byId:new Map(),gone:[],co:null};
  S.stage=PROFILE.data.stage[S.subject]||0;
  let link;try{link=await connect(code,host)}catch(e){if(S===mine)S=null;throw e}
  if(S!==mine){link.leave();return}
  S.link=link;S.born=now();
  link.onstate=(id,d)=>{if(S===mine)receive(id,d)};
  link.onpeers=ids=>{if(S!==mine)return;for(const m of [...S.mates.values()])if(!ids.includes(m.id)){const known=active(m);hideMate(m);S.mates.delete(m.id);
    if(m.id===S.boss){close('left');return}if(known)tell(T('{0} шықты',nick(m.name)))}};
  link.ondown=why=>{if(S===mine)close(why==='lost'?'lost':'fail')};
  G.coop=S.co=Object.create(HOOKS,{n:{value:1,writable:true},heroes:{value:[],writable:true}});
}
async function create(){
  for(let i=0;i<4;i++){
    const code=newCode();try{await join(code,true)}catch(e){if(e.code==='busy')continue;throw e}
    if(!S)return;if(S.link.kind==='ws')return;
    await new Promise(r=>setTimeout(r,900));   // осы кодпен біреу ойнап отырған жоқ па
    if(!S||![...S.mates.values()].some(m=>m.h))return;drop();
  }
  throw Object.assign(new Error('fail'),{code:'fail'});
}
function drop(){
  if(!S)return;const s=S;for(const m of s.mates.values())hideMate(m);S=null;G.coop=null;FX.hitstop=0;s.link?.leave();
  teamBox?.remove();noteBox?.remove();teamBox=noteBox=null;
}
// why болса — себебін айтып, мәзірге қайтарамыз. Жеңіп қойған болса, экраны бұзылмайды
function close(why){
  if(!S)return;const won=G.mode==='win'||G.boss?.dead&&G.bossIndex===BOSSES.length-1,game=!!G.hero;drop();
  if(!why||won&&game)return;
  if(game)api.quit();lobby(WHY[why]||WHY.fail);
}

/* ---------- терезелер ---------- */
let page=null;
function field(label,input){const l=el('label','coop-field');l.append(el('span','',label),input);return l}
function sheet(title){const b=SCREENS.sheet('coop',T(title),()=>{page=null;close();SCREENS.home()});b.classList.add('coop-body');return b}
const showErr=(b,t)=>{b.querySelector('.coop-err')?.remove();if(t){const e=el('p','warn coop-err',T(t));e.setAttribute('role','alert');b.prepend(e)}};
function lobby(err){
  page=null;const {button}=SCREENS,b=sheet('Достармен ойнау'),name=el('input','coop-name'),code=el('input','coop-code');
  Object.assign(name,{maxLength:20,value:PROFILE.data.name,placeholder:T('Мысалы, Айдана'),autocomplete:'off'});
  Object.assign(code,{maxLength:8,placeholder:T('КОД'),autocomplete:'off',spellcheck:false});code.setAttribute('aria-label',T('Топ коды, төрт әріп'));
  code.addEventListener('input',()=>{const v=tidyCode(code.value);if(v!==code.value)code.value=v;go.disabled=v.length<4});
  const save=()=>{const n=PROFILE.tidy(name.value);if(n&&n!==PROFILE.data.name){PROFILE.data.name=n;PROFILE.data.asked=true;PROFILE.save()}};
  let busy=false;
  const run=async(btn,fn)=>{if(busy)return;busy=true;save();showErr(b,'');const t=btn.textContent;btn.textContent=T('Қосылып жатыр…');make.disabled=true;go.disabled=true;
    try{await fn();if(S)room()}catch(e){if(b.isConnected)showErr(b,WHY[e.code]||WHY.fail)}
    busy=false;btn.textContent=t;make.disabled=false;go.disabled=tidyCode(code.value).length<4};
  const make=button('cta',x=>run(x,create),T('Топ құру')),go=button('cta',x=>run(x,()=>join(tidyCode(code.value),false)),T('Қосылу'));go.disabled=true;
  code.addEventListener('keydown',e=>{if(e.key==='Enter'&&!go.disabled)go.click()});
  const join1=el('div','coop-row');join1.append(code,go);
  const c1=el('section','coop-card'),c2=el('section','coop-card'),where=el('p','fine');
  c1.append(el('h3','',T('Жаңа топ')),el('p','',T('Топ құрып, шыққан кодты достарыңа айт.')),make);c2.append(el('h3','',T('Досыңның тобы')),el('p','',T('Досың айтқан төрт әріпті жаз.')),join1);
  b.append(el('p','coop-lead',T('Төрт ойыншыға дейін жауларды да, жалмауызды да бірге жеңесіңдер.')),field(T('Атың'),name),c1,c2,where);
  if(err)showErr(b,err);
  linkKind().then(k=>{where.textContent=k==='local'?(window.claude?T('Интернет арқылы қосылу бұл жерде ашылмады (Claude-қа кіру керек болуы мүмкін).')+' ':'')+T('Назар аудар: қазір топ тек осы компьютердегі екі терезе арасында жұмыс істейді.'):k==='none'?T('Бұл браузерде бірге ойнау жұмыс істемейді.'):'';
    // ойынның өз сервері: топ сол бетте аккаунтсыз ашылады
    if(k!=='ws'&&k!=='room'&&!window.BATYR_WS){const a=el('a','coop-link',T('Бірге ойнау бетін ашу'));a.href='https://batyr-joly-coop.onrender.com/';a.target='_blank';a.rel='noopener';where.before(el('p','coop-lead',T('Достармен интернет арқылы осы бетте ойнай аласың:')),a)}});
}
function room(){
  const {button,h,medal,home}=SCREENS,b=sheet(S.host?'Сенің тобың':'Топ'),big=el('div','coop-big',S.code),list=el('ul','people coop-people'),foot=el('div','set-row coop-go'),pick=el('div','options');big.setAttribute('aria-label',T('Топ коды {0}',[...S.code].join(' ')));
  const card=el('section','coop-card coop-top');card.append(el('p','',T(S.host?'Достарыңа осы кодты айт':'Топ коды')),big);
  b.append(card,el('h3','coop-h'),list);const count=b.querySelector('.coop-h');
  if(S.host){
    b.append(el('h3','',T('Пәнді таңда')),pick,foot);
    const start=from=>{const {subject}=S;page=null;UI.kit.clear();api.newGame(subject,from)};
    const mark=()=>{for(const o of pick.children)o.setAttribute('aria-pressed',o.dataset.s===S.subject);S.stage=PROFILE.data.stage[S.subject]||0;
      foot.replaceChildren(button('cta',()=>start(S.stage),S.stage?T('Жалғастыру: {0}',T(PROFILE.CITIES[S.stage])):T('Бастау')),...(S.stage?[button('plain',()=>start(0),T('Басынан'))]:[]))};
    for(const s of PROFILE.SUBJECTS){const o=button('option coop-sub',()=>{S.subject=s;mark()},medal(ARMS[s].icon),h('span','',T(s)));o.dataset.s=s;pick.append(o)}
    mark();
  }else{foot.append(el('p','coop-wait',T('Хост пәнді таңдап, ойынды бастайды. Күте тұр…')));b.append(foot)}
  b.append(button('plain coop-exit',()=>{page=null;close();home()},T('Топтан шығу')));
  let key='';page=()=>{
    if(!S||!b.isConnected){page=null;return}
    const ids=S.host?S.pl:S.w?.pl||[],l=[[S.host,nick(PROFILE.data.name),true]];
    if(!S.host){const m=S.mates.get(S.boss);if(m)l.unshift([true,nick(m.name),false])}
    for(const id of ids){const m=S.mates.get(id);if(m)l.push([false,nick(m.name),false])}
    const sub=S.host?'':S.w?.s||'',k=JSON.stringify([l,sub]);if(k===key)return;key=k;
    count.textContent=T('Ойыншылар: {0} / {1}',l.length,MAX);
    list.replaceChildren(...l.map(([host,n,me],i)=>{const li=el('li','coop-person'+(me?' mine':'')),d=el('i','');d.style.background=COLORS[i];li.append(d,el('b','',n),el('span','',[host&&T('хост'),me&&T('сен')].filter(Boolean).join(', ')));return li}));
    if(!S.host)b.querySelector('.coop-wait').textContent=sub?T('Пән: {0}. Хост ойынды бастағанша күте тұр…',T(sub)):T('Хост пәнді таңдап, ойынды бастайды. Күте тұр…');
  };
  page();
}

export function bindCoop(a){
  api=a;G=a.G;
  // басты мәзірдегі батырма: «Бастау» панелінің үстінде
  const menu=SCREENS.menu;
  SCREENS.menu=()=>{menu();const l=document.querySelector('.home .launch');if(!l)return;const w=el('div','coop-launch');l.replaceWith(w);
    const b=SCREENS.button('coop-open',()=>lobby(),SCREENS.icon('people'),SCREENS.h('span','',SCREENS.h('b','',T('Достармен ойнау')),SCREENS.h('small','',T('Төртеуге дейін бірге'))));w.append(b,l)};
  setInterval(()=>{page?.();
    // бет жасырылғанда браузер кадр бермейді: хост әлемді таймермен жүргізеді, достары тоқтап қалмайды
    if(!S||!S.link||!document.hidden)return;let left=Math.min(1.2,(now()-lastTick)/1000);if(left<.05)return;while(left>.001){api.step(Math.min(.033,left));left-=.033}
  },100);
  addEventListener('pagehide',()=>drop());
}
// тексеру үшін (coop_test.py)
window.__coop={get S(){return S},create,join,lobby,room,close};
