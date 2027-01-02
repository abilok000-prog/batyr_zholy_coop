// fight.js: қаһарман, жаулар, бес жалмауыз, соққылар мен сиқыр
import {THREE,rnd,clamp,angLerp,pathX,END,keepWalkable,scene,burst,DOT} from './core.js';
import {theme,tn} from './themes.js';
import {heroActor,enemyActor} from './cast.js';
import {DOORS,openDoor,shutDoors,heightAt} from './world.js';
import {BOSSES,makeBoss,removeBoss,hurtBoss,updateBoss,quizResult,tries} from './bosses.js';
import * as PH from './physics.js';
import * as VX from './vfx.js';
import {startAttack,updateAttack,updateArms,poseHero,arm} from './weapons.js';
import {trace,squash,tickSquash,flinch} from './moves.js';
import {kidActor} from './look.js';
import {EXTRA,CAP,WAIT} from './horde.js';
import {MAGIC,updateMagic,clearMagic} from './magic.js';
import * as FAT from './fatality.js';
const sfx=(n,p)=>UI.sfx(n,p);
// жау дауысы: дәу жуан, шапшаңы жіңішке
const MOB={minion:1,rogue:1.18,brute:.7,shaman:.88}, growl=(e,n,vol=1)=>sfx(n,{x:e.x,z:e.z,vol,rate:MOB[e.kind]});
export const FX={shake:0,hitstop:0,text:()=>{}};
export const shake=a=>FX.shake=Math.max(FX.shake,a);
export {BOSSES,makeBoss,removeBoss,quizResult};
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const face=(from,to)=>Math.atan2(to.x-from.x,to.z-from.z);

/* ---------- жердегі белгілер, толқын, оқтар ---------- */
export function disc(r,color,opacity){const m=new THREE.Mesh(new THREE.CircleGeometry(r,40),new THREE.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false}));m.rotation.x=-Math.PI/2;scene.add(m);return m}
function ring(color){const m=new THREE.Mesh(new THREE.RingGeometry(.9,1,48),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9,depthWrite:false,side:THREE.DoubleSide}));m.rotation.x=-Math.PI/2;scene.add(m);return m}
// алаңда шығатын жалпақ белгілердің үлгілері: main.js ойын басталмай тұрып шейдерлерін жинап қояды
export const markSamples=()=>{const stone=new THREE.Mesh(new THREE.IcosahedronGeometry(.05,0),new THREE.MeshLambertMaterial({flatShading:true}));stone.castShadow=true;stone.frustumCulled=false;
  return [stone,...[disc(.01,0xffffff,.01),ring(0xffffff),glowBall(0xffffff,.01)].map(m=>{scene.remove(m);m.visible=false;return m})]};
export function drop(o){if(!o)return;scene.remove(o);o.geometry?.dispose();o.material?.dispose()}
// line:[x2,z2] — жолақ белгі (сүзе жүгіру); claw — тырнақ/тіс соққысы (жер сілкінбейді); pool:{life,r} — орнында у не от қалады; own — жалмауыз есеңгіресе жойылады
export function warn(G,x,z,r,delay,dmg,{color=0xff3a30,wave=0,rock=false,line=null,claw=false,pool=null,own=false,quiet=false}={}){
  const Z={x,z,r,t:0,delay,dmg,color,wave,rock,stone:null,line:null,claw,pool,own,quiet};
  if(line){const dx=line[0]-x,dz=line[1]-z,len=Math.hypot(dx,dz)||.1,a=Math.atan2(dx,dz);Z.line={x,z,dx:dx/len,dz:dz/len,len};
    const bar=(w,op,y)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2).translate(0,0,.5),new THREE.MeshBasicMaterial({color,transparent:true,opacity:op,depthWrite:false}));m.position.set(x,y,z);m.rotation.y=a;m.scale.set(w,1,len);scene.add(m);return m};
    Z.edge=bar(r*2,.2,.05);Z.fill=bar(r*2,.3,.07)}
  else{Z.edge=ring(color);Z.fill=disc(r,color,.3);Z.edge.scale.setScalar(r);Z.edge.position.set(x,.07,z);Z.fill.position.set(x,.05,z);Z.fill.scale.setScalar(.05)}
  G.level.zones.push(Z);G.coop?.warn(Z,line);return Z;
}
function glowBall(color,size){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:DOT,color,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));s.scale.setScalar(size);scene.add(s);return s}
export function shoot(G,from,dir,speed,dmg,color,mine=false,home=0){
  if(!mine)G.coop?.shot(from,dir,speed,dmg,color,home);
  const s=glowBall(color,mine?1.5:home?1.7:1.1); s.position.copy(from);
  G.level.shots.push({s,vx:dir.x*speed,vz:dir.z*speed,dmg,color,mine,home,t:0});
}

/* ---------- қаһарман ---------- */
export function makeHero(){
  PH.initPhysics();
  const a=window.EDU?kidActor():heroActor();
  a.play('Idle');
  return {actor:a,x:pathX(2),z:-2,y:0,vy:0,dir:Math.PI,hp:100,maxHp:100,mana:60,maxMana:100,inv:0,
    act:'',t:0,dur:0,combo:0,comboT:0,queued:false,hit:false,dashCd:0,dead:false,deadT:0,sent:false,dx:0,dz:-1,side:0,stepT:0};
}
export function targets(G){const l=G.level.enemies.filter(e=>e.state!=='dead'&&e.state!=='hidden'&&e.state!=='spawn'&&e.state!=='exit');const b=G.boss;if(b&&b.state!=='sleep'&&!b.dead&&!b.gone)l.push(b);return l}
export function nearest(G,max){const L=G.lock;if(L&&targets(G).includes(L)&&dist(L,G.hero)-L.radius<max)return L;let best=null,bd=max;for(const o of targets(G)){const d=dist(o,G.hero)-o.radius;if(d<bd){bd=d;best=o}}return best}
export function hurtHero(G,dmg,from){
  const h=G.hero; if(h.dead||h.inv>0||G.boss.dead)return false;
  if(window.EDU)dmg=Math.min(7,dmg*.5);   // сабақта күрес жеңіл әрі бес сабақта да бірдей, негізгісі — сұрақ
  h.hp=Math.max(0,h.hp-Math.round(dmg)); h.inv=.9; h.actor.flash=.12; FX.hitstop=.06; shake(.35); sfx('hurt'); sfx(h.hp>0||window.EDU?'herohurt':'herodie');
  FX.text(h.x,h.y+2.6,h.z,'-'+Math.round(dmg),'bad'); VX.slashHit(h.x,h.y+1.3,h.z,0,0,0);burst(h.x,1.4,h.z,0xff5040,10,4);
  if(h.hp<=0){if(G.level.arena)tries[G.boss.index]++;h.dead=true;h.deadT=0;h.act='';h.actor.play('Death_A',{once:true})}
  else if(h.act!=='dash'){h.act='hurt';h.t=0;h.dur=.3;h.combo=0;h.actor.play('Hit_A',{once:true,speed:1.6,restart:true});
    if(from){const d=Math.max(.1,dist(h,from)),ox=h.x,oz=h.z;h.x+=(h.x-from.x)/d*.7;h.z+=(h.z-from.z)/d*.7;PH.pushOut(h,.45,h.y);keepWalkable(h,ox,oz)}}
  return true;
}
// бағасы мен қай жалмауыздан кейін ашылатыны (ui.js-тегі SPELLS-пен бірдей)
const SPELL={fire:[20,0],heal:[35,1],bolt:[45,2],wind:[60,3]};
function tryMagic(G){
  const h=G.hero, s=G.input.spell||'fire', M=MAGIC[s];
  const [cost,need]=M?[M.cost,M.need]:SPELL[s];
  if(G.bossIndex<need||h.mana<cost||(s==='heal'&&h.hp>=h.maxHp)){sfx('wrong');return}
  PROFILE.track('spell',{id:s}); h.mana-=cost; h.spell=s; h.act='cast'; h.t=0; h.dur=.5; h.hit=false; h.combo=0;
  const t=nearest(G,18); if(t&&s!=='heal')h.dir=face(h,t);
  const clip=M?M.clip:s==='fire'?'Spellcast_Shoot':'Spellcast_Raise';
  h.actor.play(clip,{once:true,speed:h.actor.dur(clip)/.55,restart:true}); sfx(M?M.sfx:{fire:'fire',heal:'heal',bolt:'magic',wind:'wind'}[s]);
}
function castNow(G){
  const h=G.hero, mul=1+.25*G.power, d={x:Math.sin(h.dir),z:Math.cos(h.dir)};G.coop?.cast(h);
  if(MAGIC[h.spell])MAGIC[h.spell].cast(G,h,mul,{});
  else if(h.spell==='fire'){shoot(G,new THREE.Vector3(h.x+d.x,h.y+1.4,h.z+d.z),d,24,Math.round(20*mul),0xff8a2a,true);VX.flash(h.x+d.x,1.8,h.z+d.z,0xff8a3a,60,.25)}
  else if(h.spell==='heal'){h.hp=Math.min(h.maxHp,h.hp+30);FX.text(h.x,2.8,h.z,'+30','good');VX.heal();VX.shock(h.x,h.z,3.4,0xd0ffd8,0x40e080,.6);VX.flash(h.x,2.5,h.z,0x7dffa0,70,1)}
  else if(h.spell==='bolt')castBolt(G,mul,d);
  else castWind(G,mul,d);
}
// найзағай: басты нысана, содан соң тағы 3 жауға дейін секіреді
function castBolt(G,mul,d){
  const h=G.hero,b=G.boss,t=nearest(G,16),x=t?t.x:h.x+d.x*6,z=t?t.z:h.z+d.z*6,big=t===b;
  VX.strike(x,big?b.height*.55:1.1,z);sfx('bolt',{x,z});shake(.7);FX.hitstop=.09;
  PH.blast(x,z,4.5,7,1.6);
  const done=new Set();let cur=t,cx=x,cz=z,cy=big?b.height*.55:1.2,power=40;
  for(let n=0;n<4&&cur;n++){
    done.add(cur);
    if(cur===b){hurtBoss(G,Math.round(power*mul),true);if(b.state==='open'){b.shock=1.1;b.cool+=.7}}
    else{const l=Math.hypot(cur.x-h.x,cur.z-h.z)||1;hurtEnemy(G,cur,Math.round(power*mul),(cur.x-h.x)/l,(cur.z-h.z)/l,true)}
    let next=null,bd=7.5;for(const o of targets(G)){if(done.has(o))continue;const q=Math.hypot(o.x-cx,o.z-cz)-o.radius;if(q<bd){bd=q;next=o}}
    if(next){const y=next===b?b.height*.5:1.2;VX.arcTo(cx,cy,cz,next.x,y,next.z);cx=next.x;cz=next.z;cy=y;power=30}
    cur=next;
  }
}
// құйын: нысананың үстінде 2.4 с айналады, жауды көтереді, соңында лақтырады
const WIND={life:2.4,r:4.2,tick:.4};
function castWind(G,mul,d){
  const h=G.hero,t=nearest(G,14),x=t?t.x:h.x+d.x*6,z=t?t.z:h.z+d.z*6;
  const big=t===G.boss;if(G.coop?.wind(x,z,mul,big))return;const fx=VX.whirl(x,z,big?Math.min(6.5,t.radius+2.4):3.2,WIND.life+.35,big?t.height+1:5.8);if(!fx)return;
  G.level.winds.push({x,z,t:0,tick:.2,mul,fx,boss:big});VX.shock(x,z,5,0xeafffb,0x58c8c0,.5);shake(.3);
}
function endWind(G,w,quiet){
  w.fx.end();
  for(const e of G.level.enemies)if(e.wind===w){e.wind=null;const l=Math.hypot(e.x-w.x,e.z-w.z)||1,fx=(e.x-w.x)/l,fz=(e.z-w.z)/l;
    e.state='air';e.t=0;e.vx=fx*7;e.vz=fz*7;e.vy=5;if(!quiet)hurtEnemy(G,e,Math.round(24*w.mul),fx,fz,true)}
  if(quiet)return;
  VX.windBurst(w.x,w.z);PH.blast(w.x,w.z,6,10);shake(.55);sfx('wind',{x:w.x,z:w.z});
  const b=G.boss;if(b.state==='open'&&Math.hypot(b.x-w.x,b.z-w.z)<WIND.r+b.radius){hurtBoss(G,Math.round(30*w.mul),true);b.spin=0}
}
function updateWinds(G,dt){
  const L=G.level,b=G.boss;
  L.winds=L.winds.filter(w=>{
    w.t+=dt;w.tick-=dt;
    if(w.boss&&b.state==='open'){w.x+=(b.x-w.x)*Math.min(1,dt*4);w.z+=(b.z-w.z)*Math.min(1,dt*4)}
    w.fx.move(w.x,w.z);w.fx.dust(w.x,w.z);PH.swirl(w.x,w.z,WIND.r,dt);
    const hit=w.tick<=0;if(hit)w.tick=WIND.tick;
    for(const e of targets(G)){if(e===b)continue;const dd=Math.hypot(e.x-w.x,e.z-w.z);
      if(!e.wind&&dd<WIND.r+e.radius){e.wind=w;e.state='wind';e.t=0;e.wa=Math.atan2(e.x-w.x,e.z-w.z);e.wr=dd;dropMark(e);e.actor.play('Hit_B',{once:true,speed:.8,restart:true})}
      if(e.wind===w&&hit)hurtEnemy(G,e,Math.round(6*w.mul),0,0,false)}
    if(b.state==='open'&&Math.hypot(b.x-w.x,b.z-w.z)<WIND.r+b.radius){b.spin=.3;b.cool=Math.max(b.cool,.6);if(hit)hurtBoss(G,Math.round(7*w.mul),false)}
    if(w.over)return false; // соққыдан қалқан жабылып, құйын тоқтады
    if(w.t<WIND.life)return true;
    endWind(G,w,false);return false});
}
// әр жауға батырдың айналасынан өз бұрышын береді: кезекте тұрмай, жан-жақтан қоршайды
const crowd=[];
// бірлескен ойында әр батырдың айналасы бөлек есептеледі
function surround(G,h=G.hero){
  const mine=e=>!G.coop||e.foe===h;crowd.length=0;for(const e of G.level.enemies)if(mine(e)&&e.kind!=='shaman'&&(e.state==='chase'||e.state==='windup'||e.state==='recover'||e.state==='hurt')&&dist(e,h)<18){e.ang=Math.atan2(e.x-h.x,e.z-h.z);crowd.push(e)}
  const n=crowd.length;crowd.sort((a,b)=>a.ang-b.ang);
  for(let i=0;i<n;i++){const e=crowd[i];let q=0;
    if(n>1){const gap=6.2832/Math.max(3,n)*.92,p=crowd[(i+n-1)%n],s=crowd[(i+1)%n],w=x=>(x%6.2832+6.2832)%6.2832||6.2832,l=w(e.ang-p.ang),r=w(s.ang-e.ang);q=(Math.max(0,gap-l)-Math.max(0,gap-r))*.6}
    e.sx=Math.sin(e.ang+q);e.sz=Math.cos(e.ang+q)}
  for(const e of G.level.enemies)if(mine(e)&&(e.sx===undefined||e.kind==='shaman')){const d=dist(e,h)||1;e.sx=(e.x-h.x)/d;e.sz=(e.z-h.z)/d}
}
export function updateHero(G,dt,camYaw){
  const h=G.hero,i=G.input,a=h.actor,L=G.level;let gait=false;h.view=camYaw;
  h.t+=dt; h.inv=Math.max(0,h.inv-dt); h.dashCd=Math.max(0,h.dashCd-dt); h.comboT=Math.max(0,h.comboT-dt);
  if(h.act==='hello'){ // сабақ басы: оқушыға қол бұлғап, жолға бұрылады; бірдеңе басылса, бірден жүреді
    if(i.left||i.right||i.up||i.down||i.attack||i.jump||i.magic||i.dash||Object.keys(i.pressed).length){h.act='';h.dir=Math.PI}
    else if(h.t>1.45){h.dir=angLerp(h.dir,Math.PI,1-Math.exp(-9*dt));if(h.t>1.6)a.play('Idle',{fade:.3})}}
  if(h.dead){h.deadT+=dt;if(!h.sent&&h.deadT>1.6){h.sent=true;G.events.push({type:'heroDead'})}}
  else{
    h.mana=Math.min(h.maxMana,h.mana+4.5*dt);
    const f=(i.up?1:0)-(i.down?1:0), r=(i.right?1:0)-(i.left?1:0);
    let mx=Math.sin(camYaw)*f-Math.cos(camYaw)*r, mz=Math.cos(camYaw)*f+Math.sin(camYaw)*r;
    const ml=Math.hypot(mx,mz); if(ml){mx/=ml;mz/=ml}
    if(i.pressed.dash&&h.dashCd<=0){
      h.act='dash';h.buf=false;h.t=0;h.dur=.36;h.dashCd=.65;h.inv=Math.max(h.inv,.45);h.combo=0;
      h.dx=ml?mx:Math.sin(h.dir);h.dz=ml?mz:Math.cos(h.dir);h.dir=Math.atan2(h.dx,h.dz);
      a.play('Dodge_Forward',{once:true,speed:a.dur('Dodge_Forward')/.4,restart:true,fade:.05});VX.dust(h.x,h.z,7,2.5);sfx('dash');
    }
    if(i.pressed.jump&&h.y===0&&h.act!=='dash'){h.vy=8.5;h.y=.01;sfx('jump')}
    // бір батырма: ауада — төбеден соғу, шапшаңдықтан соң (не соның ішінде басылса) — сырғып шалу, әйтпесе комбо
    h.slid=h.act==='dash'?.2:Math.max(0,(h.slid||0)-dt);
    if(h.act==='dash'){if(i.pressed.attack)h.buf=true;if(h.buf&&h.t>.2&&h.y===0){h.buf=false;startAttack(G,0,'dash')}}
    else if(i.pressed.attack){if(h.act==='atk')h.queued=true;else if(h.act===''||h.act==='hurt'&&h.t>.15)startAttack(G,0,h.y>.35?'air':h.slid>0&&h.y===0?'dash':'')}
    else if(i.attack&&h.act==='')startAttack(G);   // басулы тұрса, қатарынан соға береді
    if(i.pressed.magic&&(h.act===''||h.act==='atk'&&h.hit))tryMagic(G);
    let speed=0;
    if(h.act==='dash'){speed=17;mx=h.dx;mz=h.dz}
    else if(h.act==='atk'){speed=updateAttack(G,h,dt,i.attack);
      if(speed===true){speed=arm(h).free;gait=true;if(!ml)speed=0}else{mx=Math.sin(h.dir);mz=Math.cos(h.dir)}}
    else if(h.act===''&&ml){speed=7.4;h.dir=angLerp(h.dir,Math.atan2(mx,mz),1-Math.exp(-16*dt))}
    else if(h.act==='cast'&&!h.hit&&h.t>=.22){h.hit=true;castNow(G)}
    if(h.act&&h.t>=h.dur){h.comboT=h.act==='atk'?arm(h).ready?1.6:.4:0;h.rest=h.act==='atk'?.22:0;h.act=''}
    if(speed){
      const ox=h.x,oz=h.z; PH.walk(h,.45,mx*speed*dt,mz*speed*dt,h.y);
      if(L.arena){const A=L.arena,d=Math.hypot(h.x-A.x,h.z-A.z);if(d>A.r){h.x=A.x+(h.x-A.x)/d*A.r;h.z=A.z+(h.z-A.z)/d*A.r}}
      else{keepWalkable(h,ox,oz); if(-h.z>L.gate){h.z=-L.gate;L.blocked=.3}}
    }
    // денелер бір-бірінен өтпейді
    const thru=h.act==='atk'&&h.step.thru&&h.t<h.step.dur*h.step.at*1.4;
    if(h.act!=='dash'&&h.y<1)for(const o of targets(G)){if(o===G.boss?o.y>2:thru)continue;const d=dist(h,o),m=o.radius+.55;if(d<m&&d>.01){const ox=h.x,oz=h.z;h.x=o.x+(h.x-o.x)/d*m;h.z=o.z+(h.z-o.z)/d*m;PH.pushOut(h,.45,h.y);keepWalkable(h,ox,oz)}}
    if(h.act==='dash'&&PH.breakIn(h.x,h.z,.75,h.dx,h.dz,7))shake(.2);
    if(h.y>0&&!(h.act==='atk'&&h.step.air&&!h.hit)){h.vy-=24*dt;h.y+=h.vy*dt;if(h.y<=0){h.y=0;h.vy=0;VX.dust(h.x,h.z,6,2.5);sfx('land')}}
    // атып жүріп: аяғы жүрген бағытына сай (алға, артқа, бүйірге), денесі нысанаға қарап тұрады
    if(gait){const sn=Math.sin(h.dir),c=Math.cos(h.dir);a.move(GAIT,speed*(mx*sn+mz*c),speed*(mx*c-mz*sn),.15);if(speed&&(h.stepT-=dt)<=0){h.stepT=.36;sfx('step',{vol:.4})}}
    if(h.act===''){
      if(h.y>0)a.play('Jump_Full_Short',{once:true,speed:1.5});
      else if(speed){a.play('Running_A',{speed:1.15});if((h.stepT-=dt)<=0){h.stepT=.31;sfx('step',{vol:.5})}} else a.play(G.level.combat?'Idle_Combat':'Idle',{fade:h.rest||.14});h.rest=0;
    }
  }
  a.root.position.set(h.x,h.y,h.z); a.root.rotation.y=h.dir;
}

const GAIT={i:'guard',f:['jog','run'],b:'pB',l:'pL',r:'pR'};

/* ---------- ұсақ жаулар ---------- */
const KINDS={
  minion: {model:'minion',hp:34,speed:3.4,reach:2,dmg:8,windup:.75,clip:'Unarmed_Melee_Attack_Punch_A',scale:.95,radius:.6},
  rogue:  {model:'srogue',hp:30,speed:5,reach:2.2,dmg:10,windup:.6,clip:'1H_Melee_Attack_Stab',scale:1,radius:.6},
  brute:  {model:'warrior',hp:90,speed:2.6,reach:2.9,dmg:17,windup:1,clip:'1H_Melee_Attack_Chop',scale:1.35,radius:.95,tint:0xffb0a0},
  shaman: {model:'mystan',hp:34,speed:2.8,reach:13,dmg:11,windup:.9,clip:'Spellcast_Shoot',scale:1,radius:.6,tint:0xb8d8ff}};
export const GROUPS=[[15,['minion','minion','minion','minion']],[30,['minion','rogue','minion','rogue']],
  [76,['rogue','rogue','minion','minion']],[93,['brute','minion','rogue','minion']],
  [136,['shaman','minion','minion','rogue']],[153,['brute','rogue','shaman','minion','rogue']],
  [196,['brute','shaman','rogue','rogue']],[213,['brute','rogue','shaman','brute','minion']],
  [258,['brute','rogue','shaman','rogue','minion']],[276,['brute','shaman','rogue','brute','shaman','rogue']]];
export function makeEnemy(kind,x,z,group){
  const k=KINDS[kind], a=enemyActor(kind,k); a.root.visible=false; a.root.rotation.order='YXZ';
  return {kind,k,actor:a,x,z,hx:x,hz:z,group,hp:k.hp,maxHp:k.hp,radius:k.radius,state:'hidden',t:0,cool:rnd(.3,1.4),dir:0,vx:0,vz:0,y:0,vy:0,tilt:0,side:0,detour:0,wind:null,mark:null,bar:null,pain:0,hold:0,holdCd:0,venom:0};
}
export function spawnGroups(){
  const list=[];
  shutDoors();
  // әр топ үш толқынмен, екі жақтағы үйдің есігінен шығады; кезегі келгенше көріністе тұрмайды
  GROUPS.forEach(([s,kinds],n)=>{
    if(window.EDU)kinds=['minion','rogue','minion'];   // үшеу ғана, күштілері жоқ
    const near=DOORS.filter(d=>Math.abs(d.s-s)<9).sort((a,b)=>Math.abs(a.s-s)-Math.abs(b.s-s)),a=near[0],b=near.find(d=>d.sd!==a.sd)||a,half=Math.ceil(kinds.length/2);
    [kinds.slice(0,half),kinds.slice(half),!window.EDU&&EXTRA[n]||[]].forEach((set,w)=>set.forEach((kind,i)=>{const d=w%2?b:a,e=makeEnemy(kind,d.ax,d.az,s);scene.remove(e.actor.root);list.push(Object.assign(e,{door:d,wave:w,order:i}))}))});
  return list;
}
export const dropMark=e=>{drop(e.mark);e.mark=null};
// сынықтардың түсі мен түрі жаудың түріне қарай
const GORE={minion:[['bone','chunk','bone'],[0xe6dcc0,0xcfc4a4]],rogue:[['bone','chunk','bone'],[0xe0d6ba,0x5a4a6e]],brute:[['chunk','bone','plank'],[0xe8c8b4,0x8a4a40,0x70727c]],shaman:[['chunk','bone','chunk'],[0xc8d8ee,0x6a5aa0]]};
// ауыр соққы: жау артына қарай шалқалап ұшып, құлап, қайта тұрады. flat — жатуын клиптің өзі көрсетеді, тік денені қисайтпаймыз.
// Дәу жау жерден көтерілмейді: шайқалып, кері сырғиды
function launch(e,fx,fz,power,up){
  const w=e.kind==='brute'?.6:1,a=e.actor;dropMark(e);if(fx||fz)e.dir=Math.atan2(-fx,-fz);
  if(w<1&&e.hp>0&&e.y<=0&&e.state!=='down'&&e.state!=='getup'){e.state='hurt';e.t=0;e.stunT=.8;e.vx=fx*(4+power*.8);e.vz=fz*(4+power*.8);a.play('stagger',{once:true,speed:1.25,restart:true,fade:.05});return}
  e.state='air';e.t=0;e.vx=fx*power*w;e.vz=fz*power*w;e.vy=up*w;e.y=Math.max(e.y,.02);e.flat=true;
  a.play('kfly',{once:true,speed:clamp(4.6/Math.max(1,e.vy),.6,1.1),restart:true,fade:.05});
}
// push — итеру күші, hold — орнында байлау (с), dot — у: селт еткізбейді
export function hurtEnemy(G,e,dmg,fx,fz,heavy,{push=1,hold=0,dot=false,up=7,pow=6}={}){
  if(e.state==='dead'||G.coop?.hit(e,dmg,fx,fz,heavy,{push,hold,dot}))return;
  if(!dot)streak(G);
  e.hp-=dmg; if(!dot&&(push>=.5||e.actor.flash<=0&&Math.random()<.35))e.actor.flash=push<.5?.05:.075; FX.text(e.x+rnd(-.35,.35),e.y+e.k.scale*2.4,e.z,String(dmg),heavy?'crit':''); if(!dot)sfx(e.kind==='shaman'?'hitflesh':'hitbone',{x:e.x,z:e.z});
  if(e.hp<=0){
    e.hp=0;e.t=0;e.wind=null;G.stats.kills++;PROFILE.track('kill',{kind:e.kind,arm:G.arm});dropMark(e);growl(e,'mobdie');
    if(FAT.mob(G,e,fx,fz,heavy,dot));   // әсерлі аяқтау: қалғанын fatality.js көрсетеді
    else if(heavy||e.state==='air'||e.state==='wind'){ // бөлшектеніп шашылады
      let [kinds,cols]=GORE[e.kind];if(theme.gore)cols=theme.gore;PH.debris(e.x,e.y+1.1*e.k.scale,e.z,e.kind==='brute'?9:7,kinds,cols,fx,fz,heavy?6.5:4,5.5);
      e.actor.root.visible=false;VX.dust(e.x,e.z,6,3,0xd8d0c0);sfx('break',{x:e.x,z:e.z});
    }else{launch(e,fx,fz,5,4);sfx('stomp',{x:e.x,z:e.z})}
    e.state='dead';
    const h=G.hero,q=Math.random(); if(q<.4||h.hp<h.maxHp*.45)orb(G,e.x,e.z,q<.2&&h.hp>h.maxHp*.45?'mana':h.hp<h.maxHp*.8?'hp':'mana')}
  else if(!dot&&Math.random()<.5)growl(e,'mobhurt');
  if(e.hp<=0||dot||e.state==='wind')return;
  // дене соққы бағытына серпіліп, бір сәт қысылады
  {const p=(heavy?1:Math.min(1,dmg/12)*Math.min(1,push+.3))*(e.kind==='brute'?1.15:1);e.actor.jolt(fx,fz,.35+p*.55);squash(e.actor,(e.kind==='brute'?.12:.2)*p)}
  if(hold&&e.holdCd<=0){e.hold=hold*(e.kind==='brute'?.6:1);e.holdCd=hold+1}
  if(heavy)launch(e,fx,fz,pow,up);
  else if(e.state==='air'){e.vy=Math.max(e.vy,3.4);e.actor.play('kfly',{once:true,speed:.9,restart:true,fade:.08})}
  else if(e.state==='down'||e.state==='getup'){e.vx=fx*4;e.vz=fz*4}
  else{const w=(e.kind==='brute'?.3:1)*push;if(push>=1||Math.hypot(e.vx,e.vz)<4){e.vx=fx*7*w;e.vz=fz*7*w}
    // ұсақ оқтар жинала келе ғана есеңгіретеді
    if((e.pain+=dmg)>=(e.kind==='brute'?30:9)&&e.state!=='windup'){e.pain=0;e.state='hurt';e.t=0;e.stunT=.38;e.actor.play(flinch(e,fx,fz),{once:true,speed:1.15,restart:true,fade:.05});dropMark(e)}}
}
// сиқырдың жаудағы әсері: hold — орнында қатыру (с), vx,vz — тарту не итеру (жалмауызға әсер етпейді)
export function afflict(G,e,{hold=0,vx=0,vz=0}={}){
  if(e===G.boss||e.state==='dead'||e.state==='hidden'||G.coop?.push(e,hold,vx,vz))return;
  if(hold){e.hold=Math.max(e.hold,hold*(e.kind==='brute'?.6:1));dropMark(e);if(e.state==='windup'){e.state='chase';e.t=0}}
  e.vx+=vx;e.vz+=vz;
}
// ұшу, құлау, жату, тұру; true — жау қазір өз еркімен қозғалмайды
function tumble(e,dt){
  if(e.state==='wind'){const w=e.wind;
    e.wa+=dt*6.5;e.wr+=((1.5+e.radius)-e.wr)*Math.min(1,dt*3);e.y+=((e.kind==='brute'?1.5:2.5)+Math.sin(e.t*5+e.radius)*.3-e.y)*Math.min(1,dt*3.5);
    e.x=w.x+Math.sin(e.wa)*e.wr;e.z=w.z+Math.cos(e.wa)*e.wr;e.dir+=dt*9;e.tilt+=(-.75-e.tilt)*Math.min(1,dt*5);e.vx=e.vz=0;return true}
  if(e.y>0||e.vy>0){
    e.vy-=22*dt;e.y+=e.vy*dt;e.tilt=e.flat?e.tilt+(-.02-e.tilt)*Math.min(1,dt*12):Math.max(-1.5,e.tilt-dt*4.5);
    if(e.y<=0){e.y=0;const v=e.vy;e.vy=v<-6?-v*.3:0;VX.dust(e.x,e.z,v<-6?8:4,3);
      if(v<-6){sfx('land',{x:e.x,z:e.z});shake(e.kind==='brute'?.25:.1)}
      if(!e.vy&&e.state==='air'){e.state='down';e.t=0}}
    const q=Math.exp(-.6*dt);e.vx*=q;e.vz*=q}
  else{const q=Math.exp(-9*dt);e.vx*=q;e.vz*=q;
    if(e.state==='air'){e.state='down';e.t=0}
    if(e.state==='dead'||e.state==='down')e.tilt+=((e.flat?-.02:-1.5)-e.tilt)*Math.min(1,dt*14);
    if(e.state==='down'&&e.t>(e.flat?.25:.45)){e.state='getup';e.t=0;if(e.flat)e.actor.play('krise',{once:true,speed:2.4,fade:.12,restart:true});else e.actor.play('Idle_Combat',{fade:.3})}
    else if(e.state==='getup'){e.tilt+=-e.tilt*Math.min(1,dt*9);if(e.t>(e.flat?.6:.4)){e.tilt=0;e.flat=false;e.state='chase';e.t=0;e.cool=Math.max(e.cool,.5)}}}
  return e.state==='air'||e.state==='down'||e.state==='getup';
}
// үзіліссіз соққылар саны: профильдегі тапсырмалар үшін
export function streak(G){const h=G.hero;h.chainN=h.chainT>0?h.chainN+1:1;h.chainT=2.5;if(h.chainN%5===0)PROFILE.track('combo',{n:h.chainN})}
function orb(G,x,z,type){const s=glowBall(type==='hp'?0xff5a6a:0x5aa0ff,.9);s.position.set(x,.8,z);G.level.orbs.push({s,x,z,type,t:0})}
export function updateEnemies(G,dt){
  let h=G.hero;const L=G.level;
  L.clock=(L.clock||0)+dt;
  let busy=L.enemies.reduce((n,e)=>n+(e.state==='windup'),0);
  L.combat=false;const lim=(h.z<-130?3:2)+(G.coop?G.coop.n-1:0);if(G.coop)for(const q of G.coop.heroes)surround(G,q);else surround(G);
  L.active=L.enemies.reduce((n,e)=>n+(e.state!=='dead'&&e.state!=='hidden'),0);
  for(const e of L.enemies){
    if(G.coop){if(G.coop.mirror(e,dt))continue;h=e.foe}   // бірлескен ойын: жауды хост есептейді, қонақ көшірмесін көрсетеді
    const k=e.k,a=e.actor,d=dist(e,h); e.t+=dt; e.cool-=dt; e.hold-=dt; e.holdCd-=dt;
    if(e.state==='hidden'){
      if(L.arena||G.fat||h.dead||-h.z<=e.group-17)continue;
      // бірінші толқын бірден, келесілері алдыңғылардан бір жау қалғанда не уақыты жеткенде
      const w=L.waves2[e.group]||(L.waves2[e.group]={t:0,at:[.15],clock:-1});
      if(w.clock!==L.clock){w.clock=L.clock;w.t+=dt}
      if(w.at[e.wave]===undefined){
        if(w.at[e.wave-1]===undefined||w.t<w.at[e.wave-1]+1)continue;
        const left=L.enemies.reduce((n,o)=>n+(o.group===e.group&&o.wave<e.wave&&o.state!=='dead'),0);
        if(left<2||w.t-w.at[e.wave-1]>WAIT[e.wave])w.at[e.wave]=w.t;else continue}
      if(w.t-w.at[e.wave]<e.order*.55||L.active>=CAP)continue;
      L.active++;scene.add(a.root);
      e.state='exit';e.t=0;e.dir=Math.atan2(e.door.bx-e.x,e.door.bz-e.z);a.root.visible=true;
      if(!e.order){openDoor(e.door);sfx('wood',{x:e.x,z:e.z});growl(e,'mobatk')}
      VX.dust(e.door.px,e.door.pz,4,2);continue}
    if(e.state==='dead'){ if(e.fat)FAT.mobStep(e,dt);else if(e.vy||e.y>0||e.tilt){tumble(e,dt);const ox=e.x,oz=e.z;e.x+=e.vx*dt;e.z+=e.vz*dt;PH.pushOut(e,e.radius,e.y);keepWalkable(e,ox,oz)} if(e.t>2.6&&!e.gone){e.gone=true;a.remove()} dropMark(e); }
    else if(e.state==='spawn'){if(e.t>1.3){e.state='chase';e.t=0}}
    else if(e.state==='exit'){ // есіктен жүгіріп шығып, жолға жеткенше түзу барады
      const D=e.door,v=Math.max(4.6,k.speed)*dt,done=Math.hypot(e.x-D.ax,e.z-D.az)>Math.hypot(D.bx-D.ax,D.bz-D.az),tx=pathX(-D.bz)+D.sd*8.6,tz=D.bz+(e.order-.5)*1.8;
      if(done)e.dir=angLerp(e.dir,Math.atan2(tx-e.x,tz-e.z),1-Math.exp(-8*dt));
      e.x+=Math.sin(e.dir)*v;e.z+=Math.cos(e.dir)*v;e.y=done?heightAt(e.x,e.z):Math.max(D.y,heightAt(e.x,e.z));a.play('Running_A',{speed:1});
      if(Math.abs(e.x-pathX(-e.z))<9.3||e.t>4){e.state='chase';e.t=0;e.y=0;e.cool=rnd(.2,.8)}
    }
    else{
      L.combat=L.combat||d<14;
      if(tumble(e,dt)){}
      else if(e.state==='chase'){
        e.dir=angLerp(e.dir,face(e,h),1-Math.exp(-10*dt));
        // өз орнына (sx,sz) жүреді: кезегі келмесе, сәл алысырақ айналып тұрады
        const near=e.kind==='shaman'?10:k.reach*.8,want=e.kind!=='shaman'&&(busy>=lim||e.cool>.5)?near+1.5:near;
        let mx=0,mz=0;if(!h.dead&&e.hold<=0){
          if(d>want+3){mx=h.x+e.sx*want-e.x;mz=h.z+e.sz*want-e.z}                       // алыстан: бірден өз жағына қарай
          else{const rx=(e.x-h.x)/(d||1),rz=(e.z-h.z)/(d||1),t=e.sx*rz-e.sz*rx,g=d-want;mx=-rx*g*1.6+rz*t*2.2;mz=-rz*g*1.6-rx*t*2.2}
          const l=Math.hypot(mx,mz);if(l<.45)mx=mz=0;else{const q=Math.min(1,l)/l;mx*=q;mz*=q}}
        if(mx||mz){const back=mx*Math.sin(e.dir)+mz*Math.cos(e.dir)<-.2?.6:1;PH.seek(e,e.radius*.75,mx*k.speed*back*dt,mz*k.speed*back*dt);a.play(e.kind==='rogue'?'Running_A':'Walking_D_Skeletons',{speed:e.kind==='brute'?.8:1.1})}
        else a.play('Idle_Combat');
        if(!h.dead&&e.cool<=0&&e.hold<=0&&busy<lim&&d<=k.reach){
          e.state='windup';e.t=0;e.done=false;busy++;growl(e,'mobatk');
          a.play(k.clip,{once:true,speed:a.dur(k.clip)*.5/k.windup,restart:true});
          const r=e.kind==='shaman'?.8:e.kind==='brute'?2.2:1.1;
          e.mark=disc(r,0xff3020,.28);e.mr=r;
        }
      }else if(e.state==='windup'){
        e.dir=e.t<k.windup*.6?face(e,h):e.dir;
        const reach=e.kind==='brute'?1.9:k.reach*.55, mx=e.kind==='shaman'?e.x:e.x+Math.sin(e.dir)*reach, mz=e.kind==='shaman'?e.z:e.z+Math.cos(e.dir)*reach;
        if(e.mark){e.mark.position.set(mx,.06,mz);e.mark.scale.setScalar(clamp(e.t/k.windup,.1,1))}
        if(e.t>=k.windup){
          e.state='recover';e.t=0;drop(e.mark);e.mark=null;
          if(e.kind==='shaman'){const q=face(e,h);shoot(G,new THREE.Vector3(e.x,1.4,e.z),{x:Math.sin(q),z:Math.cos(q)},11,k.dmg,tn(0xc070ff));sfx('magic',{x:e.x,z:e.z})}
          else{const H=G.hero;if(Math.hypot(H.x-mx,H.z-mz)<e.mr+.55&&H.y<1.2)hurtHero(G,k.dmg,e);G.coop?.blow(e,mx,mz); if(e.kind==='brute'){VX.dust(mx,mz,9,4);VX.shock(mx,mz,2.6,0xffd0a0,0xc06a30,.35);PH.blast(mx,mz,2.4,6,1.4);sfx('stomp',{x:mx,z:mz});shake(.3)}}
        }
      }else if(e.state==='recover'){if(e.t>.55){e.state='chase';e.t=0;e.cool=rnd(1,1.9)}}
      else if(e.state==='hurt'){if(e.t>(e.stunT||.38)){e.state='chase';e.t=0;e.cool=Math.max(e.cool,.45)}}
      e.x+=e.vx*dt;e.z+=e.vz*dt;
      for(const o of L.enemies){if(o===e||o.state==='dead'||o.state==='hidden'||e.y>1||o.y>1)continue;const dd=dist(e,o),m=e.radius+o.radius;if(dd<m&&dd>.01){e.x+=(e.x-o.x)/dd*(m-dd)*.5;e.z+=(e.z-o.z)/dd*(m-dd)*.5}}
      // өз тобының қақпасынан әрі кетпейді
      const s=clamp(-e.z,e.group-15,e.group+4.5); e.z=-s; {const lo=pathX(s)-9.5,hi=pathX(s)+9.5,m=9*dt;e.x=e.x<lo?Math.min(lo,e.x+m):e.x>hi?Math.max(hi,e.x-m):e.x} if(e.state!=='wind')PH.pushOut(e,e.radius*.75,e.y);
    }
    if(!e.gone){a.root.position.set(e.x,e.y+Math.sin(-e.tilt)*.28*k.scale-(e.state==='dead'?Math.max(0,e.t-1.6)*.9:0),e.z);a.root.rotation.set(e.tilt,e.dir,0);a.update(dt)}
  }
  L.enemies=L.enemies.filter(e=>!e.gone);
}

// keep: батыр лақтырған нәрселер қалады
export function clearZones(G,keep=false){
  const L=G.level;G.coop?.clear(keep);if(!keep){L.arms=[];VX.beginShapes();clearMagic(G)} L.zones.forEach(dropZone); L.waves.forEach(w=>drop(w.m)); L.pools.forEach(p=>drop(p.m)); L.shots.forEach(p=>{drop(p.s);p.over=true}); L.winds.forEach(w=>{w.over=true;endWind(G,w,true)}); L.zones=[];L.waves=[];L.shots=[];L.winds=[];L.pools=[];
}
export const dropZone=z=>{drop(z.edge);drop(z.fill);if(z.stone)PH.fadeStone(z.stone)};
export const later=(G,t,fn)=>G.level.timers.push({t,fn});

/* ---------- белгілер, оқтар, заттар ---------- */
// от шары: тікелей соққы, айналасына жарты күш, бәрін шашады
function explode(G,p,s,hit){
  const b=G.boss;VX.fireBoom(s.x,s.y,s.z);sfx('fireHit',{x:s.x,z:s.z});shake(.4);FX.hitstop=.05;PH.blast(s.x,s.z,4,9,2);
  for(const o of targets(G)){const dx=o.x-s.x,dz=o.z-s.z,d=Math.hypot(dx,dz)||.01;if(o!==hit&&d>3+o.radius)continue;
    if(o===b){if(o===hit){hurtBoss(G,p.dmg,true);if(b.state==='open'){b.burn=1.6;b.burnT=.5}}}
    else{const v=o===hit?{x:p.vx/24,z:p.vz/24}:{x:dx/d,z:dz/d};hurtEnemy(G,o,o===hit?Math.round(p.dmg*1.3):Math.round(p.dmg*.5),v.x,v.z,o===hit)}}
}
function updateStuff(G,dt){
  const L=G.level,h=G.hero,b=G.boss;
  L.timers=L.timers.filter(t=>(t.t-=dt)>0||(t.fn(),false));
  L.zones=L.zones.filter(z=>{
    z.t+=dt;const k=clamp(z.t/z.delay,0,1),l=z.line;
    if(l){const q=clamp((h.x-l.x)*l.dx+(h.z-l.z)*l.dz,0,l.len);z.x=l.x+l.dx*q;z.z=l.z+l.dz*q;z.fill.scale.z=l.len*Math.max(.02,k)}   // жолақтың батырға ең жақын нүктесі
    else z.fill.scale.setScalar(Math.max(.05,k));
    if(z.rock&&!z.stone&&z.delay-z.t<=.8)z.stone=PH.dropStone(z.x,z.z,z.r*.5,Math.max(.05,z.delay-z.t));
    if(z.t<z.delay)return true;
    drop(z.edge);drop(z.fill);
    if(z.claw){VX.puff(VX.GLOW,z.x,1.2,z.z,{life:.12,s0:z.r*1.2,s1:.4,c0:z.color,a:.6});VX.dust(z.x,z.z,4,z.r*1.6);sfx('swing3',{x:z.x,z:z.z});PH.blast(z.x,z.z,z.r,5,z.r*.8)}
    else if(l||z.quiet){PH.blast(z.x,z.z,z.r,6,z.r)}
    else{burst(z.x,.3,z.z,z.color,10,5,.5);VX.shock(z.x,z.z,z.r*1.35,0xffffff,z.color,.4);VX.dust(z.x,z.z,9,z.r*2);shake(.3);sfx(z.rock?'rock':'stomp',{x:z.x,z:z.z});PH.blast(z.x,z.z,z.r+1.5,7,z.r)}
    if(z.stone){PH.rollStone(z.stone,z.x,z.z,h.x,h.z);PH.debris(z.x,.5,z.z,3,['chunk'],[0x8a7078,0x6a565e],0,0,5,5)}
    if(z.dmg&&Math.hypot(h.x-z.x,h.z-z.z)<z.r+.35&&h.y<1.3)hurtHero(G,z.dmg,z);
    if(z.pool&&L.pools.length<9){const m=disc(z.pool.r||z.r,z.color,.34);m.position.set(z.x,.04,z.z);L.pools.push({x:z.x,z:z.z,r:z.pool.r||z.r,t:0,life:z.pool.life,dmg:z.dmg*.45,color:z.color,m})}
    if(z.wave){const m=ring(z.color);m.position.set(z.x,.25,z.z);L.waves.push({m,x:z.x,z:z.z,r:z.r*.6,max:z.wave,dmg:z.dmg})}
    return false});
  // улы шалшық пен жанған жер: ішінде тұрса, зиян тигізеді
  L.pools=L.pools.filter(p=>{p.t+=dt;p.m.material.opacity=.34*Math.min(1,(p.life-p.t)*2,p.t*5);p.m.scale.setScalar(1+Math.sin(p.t*5)*.03);
    if(Math.random()<.35){const q=rnd(0,6.28),d=rnd(0,p.r);VX.puff(VX.FIRE,p.x+Math.sin(q)*d,.2,p.z+Math.cos(q)*d,{v:[0,rnd(1,2.4),0],life:rnd(.35,.7),s0:rnd(.35,.7),s1:.1,c0:p.color,c1:p.color===0x60e040?0x204a10:0xc02a08,a:.7})}
    if(h.y<.6&&Math.hypot(h.x-p.x,h.z-p.z)<p.r)hurtHero(G,p.dmg,null);
    if(p.t<p.life)return true;drop(p.m);return false});
  L.waves=L.waves.filter(w=>{PH.waveKick(w.x,w.z,w.r,w.r+9*dt,6);w.r+=9*dt;w.m.scale.setScalar(w.r);w.m.material.opacity=1-w.r/w.max*.7;
    if(Math.abs(Math.hypot(h.x-w.x,h.z-w.z)-w.r)<.6&&h.y<.7)hurtHero(G,w.dmg,w);
    if(Math.random()<.8){const q=rnd(0,6.3);burst(w.x+Math.sin(q)*w.r,.15,w.z+Math.cos(q)*w.r,0xd8b080,1,1,.5,2,.3)}
    if(w.r<w.max)return true;drop(w.m);return false});
  L.shots=L.shots.filter(p=>{p.t+=dt;const s=p.s.position;
    if(p.home&&p.t<1.5){const v=Math.hypot(p.vx,p.vz),a=Math.atan2(p.vx,p.vz),t=Math.atan2(h.x-s.x,h.z-s.z),d=Math.atan2(Math.sin(t-a),Math.cos(t-a)),n=a+clamp(d,-p.home*dt,p.home*dt);p.vx=Math.sin(n)*v;p.vz=Math.cos(n)*v}s.x+=p.vx*dt;s.z+=p.vz*dt;
    let gone=p.t>(p.mine?1.3:2.6)||PH.insideSolid(s.x,s.y,s.z);
    if(p.mine){VX.fireTrail(s.x,s.y,s.z,p.vx/24,p.vz/24);let hit=null;
      for(const o of targets(G))if(Math.hypot(o.x-s.x,o.z-s.z)<(o===b&&b.state!=='open'?(b.index===4?6:b.height*.5):o.radius)+.8){hit=o;break}
      if(hit||PH.propAt(s.x,s.z,.35,s.y))gone=true;
      if(gone)explode(G,p,s,hit)}
    else{VX.puff(VX.GLOW,s.x,s.y,s.z,{life:.3,s0:.85,s1:.15,c0:p.color,a:.7});if(Math.hypot(h.x-s.x,h.z-s.z)<.8&&h.y<1.4)gone=hurtHero(G,p.dmg,{x:s.x-p.vx*.1,z:s.z-p.vz*.1})||gone;
      if(gone){VX.metalHit(s.x,s.y,s.z,p.color);PH.blast(s.x,s.z,1.6,4,.6)}}
    if(gone)drop(p.s);return !gone&&!p.over});
  L.orbs=L.orbs.filter(o=>{o.t+=dt;const d=Math.hypot(h.x-o.x,h.z-o.z);if(d<4&&o.t>.3){const k=Math.min(1,12*dt/d);o.x+=(h.x-o.x)*k;o.z+=(h.z-o.z)*k}
    o.s.position.set(o.x,.8+Math.sin(o.t*5)*.15,o.z);
    if(d<.9&&!h.dead){if(o.type==='hp'){h.hp=Math.min(h.maxHp,h.hp+18);FX.text(h.x,2.8,h.z,'+18','good')}else h.mana=Math.min(h.maxMana,h.mana+25);sfx('orb');drop(o.s);return false}
    if(o.t>18){drop(o.s);return false}return true});
}
export function makeLevel(){tries.fill(0);PH.initPhysics();PH.resetPhysics();VX.clearVFX();VX.cutSlash();VX.warm();return {enemies:spawnGroups(),zones:[],waves:[],shots:[],orbs:[],pools:[],winds:[],arms:[],waves2:{},timers:[],arena:null,gate:END,blocked:0,combat:false}}
export function disposeLevel(G){const L=G.level;if(!L)return;FAT.stop();clearZones(G);L.enemies.forEach(e=>{e.actor.remove();drop(e.mark)});L.orbs.forEach(o=>drop(o.s));PH.resetPhysics();VX.clearVFX()}
PH.PHY.sfx=sfx;
export function updateFight(G,dt,time,camYaw){
  const L=G.level;
  L.gate=L.enemies.reduce((g,e)=>e.group>0&&e.state!=='dead'&&e.group+5<g?e.group+5:g,END);
  L.blocked=Math.max(0,L.blocked-dt);
  if(G.fat)FAT.heroStep(G,dt);else updateHero(G,dt,camYaw); 
  const h=G.hero,b=G.boss;h.actor.update(dt);
  h.chainT=Math.max(0,(h.chainT||0)-dt);
  // фаталити кезінде жүздің ізі үзілмейді
  if(G.fat){const c=arm(h).steps[0].c;VX.slash(h.actor,!!(G.fat.cut&&c&&G.fat.t<G.fat.E.boom),c||0xffffff,1.6,dt)}else trace(h,dt);tickSquash(dt);
  poseHero(G,dt); updateArms(G,dt);
  updateWinds(G,dt); updateMagic(G,dt); if(G.coop)G.coop.world(dt,time);else{updateEnemies(G,dt); updateBoss(G,dt,time)} updateStuff(G,dt); FAT.tick(G,dt,time);
  PH.PHY.onBreak=(x,z,kind)=>{PROFILE.track('break',{kind});if(Math.random()<.3)orb(G,x,z,h.hp<h.maxHp*.7&&Math.random()<.6?'hp':'mana')};
  PH.setMover(0,h.x,h.y,h.z,.5,dt);
  if(b.state==='sleep'||b.dead)PH.freeMover(1);else PH.setMover(1,b.x,b.y,b.z,b.radius,dt);
  let n=2;for(const e of L.enemies)if(n<8&&e.state!=='dead'&&e.state!=='hidden'&&e.state!=='wind'&&dist(e,h)<20)PH.setMover(n++,e.x,e.y,e.z,e.radius*.8,dt);
  for(;n<8;n++)PH.freeMover(n);
  PH.updatePhysics(dt,h.x,h.z);
  if(VX.healing())VX.healAt(h.x,h.y,h.z);
  VX.updateVFX(dt);
  // сұрақ, жеңіліс, сый ашылса әлем тоқтайды: ауада қатып қалған эффектілерді өшіреміз
  if(G.events.length){VX.clearVFX();VX.cutSlash()}
}
// сұрақ пен марапат кезінде де сынықтар мен жарықтар қозғала береді
export function idleFx(G,dt){PH.updatePhysics(dt,G.hero.x,G.hero.z);VX.updateVFX(dt);FAT.pools(dt)}
