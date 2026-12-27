/* world.js: вся игровая логика. const World={createLevel,makeBoss,update,quizResult,respawn,pathY}

=== ЧТО РИСУЕТ render.js (все поля только читать) ===
Координаты: x вправо, y глубина (-170 дальше .. +150 ближе), z высота вверх. x,y у всех = точка ног.
Наземные круги (зоны, пропсы) рисовать ЭЛЛИПСОМ rx=r, ry=r*0.5.
World.pathY(x) -> y центра тропы (рисовать тропу по ней).

G.level = {length:10800, yMin:-170, yMax:150, arena:null|{x0,x1}, enemies[], projectiles[], pickups[], zones[], props[],
  hitstop:сек (мир замер после удара; можно усилить вспышку)}

G.hero = {x,y,z, vx,vy,vz, dir:1|-1, hp,maxHp, mana,maxMana,
  anim:'idle'|'run'|'jump'|'atk'|'cast'|'dash'|'hit', animT:сек с начала анимации,
  runPhase: растёт с пройденным путём (и по y тоже),
  combo:0..3 (номер удара в серии, 3 = сильный), atkDur:сек длительность удара (прогресс = animT/atkDur, дуга на 0.25..0.7),
  castSpell:'fire'|'heal'|'bolt', inv:сек неуязвимости (мигать), flash:сек белой вспышки, dead:bool (лежит; anim='hit')}
  (поля combo/atkDur/flash/dead появляются после первого update: читать как h.combo||0)

enemy = {kind:'imp'|'wolf'|'brute'|'shaman', x,y,z, dir, hp,maxHp, r:радиус тени, h:высота фигуры,
  state:'idle'|'chase'|'windup'|'attack'|'hurt'|'dead', t:сек в этом состоянии,
  windup:сек длительность замаха (прогресс = t/windup при state 'windup': показать «!»), flash:сек белой вспышки}
  imp: мелкий бес (h 110). wolf: волк (h 100), после замаха прыгает по прямой. brute: здоровяк (h 180), бьёт по кругу-зоне.
  shaman: стрелок (h 140). dead: лежит/тает 0.6с (t), потом удаляется.

projectile = {type:'fire'|'poison'|'rock', x,y,z, vx,vy,vz, t, from:'hero'|'enemy', r, visual:bool (урон наносит зона, не сам шар)}

zone = {type:'warn'|'wave'|'bolt', x,y, r, t:сек, delay:сек, from:'enemy'|'hero', kind:'claw'|'poison'|'smash'|'rock'|'fire'}
  warn: круг-предупреждение заполняется по t/delay, при t>=delay удар и зона исчезает. kind='rock': можно рисовать камень,
        падающий сверху (высота (1-t/delay)*500). kind='claw': цепочка кругов = путь рывка.
  wave: кольцо, растёт от 0 до r за delay; текущий радиус zone.rad (эллипс rad x rad*0.5). Перепрыгивается.
  bolt: молния героя (эффект), живёт delay сек; рисовать разряд сверху в x,y и круг r.

pickup = {type:'mana'|'hp', x,y,z, t}   (после t>12 мигать, в 16 исчезает)
prop = {type:'rock'|'stump'|'bush'|'banner', x,y, r, solid:bool, v:0..1 (вариант вида)}

G.boss = {key,name,x,y,z, hp,maxHp, dir, flip, height, land, index, r:радиус тени,
  state:'sleep'|'shield'|'open'|'dead' (купол щита при 'sleep'/'shield'), anim:'idle'|'atk'|'hit'|'die', animT,
  open:сек окна без щита (макс 7), windup:сек до удара (>0 = замах, показать «!»), flash:сек белой вспышки,
  rage:сек яростной атаки после неверного ответа, dead:bool}

Эффекты (World сам вызывает): Render.fx(type,x,y,z): dust land slash hit crit heal hurt spark explode bolt die pickup;
  Render.shake(n) где n 3..16.
*/
const World=(()=>{
const YMIN=-170,YMAX=150,LENGTH=10800,GRAV=1500,WINDOW=7,CAP=.34,BUF=.2;
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const rnd=(a,b)=>a+Math.random()*(b-a);
const pathY=x=>Math.sin(x/640)*65+Math.sin(x/233)*18;
const fx=(t,x,y,z)=>Render.fx(t,x,y,z||0);
const shake=n=>Render.shake(n);
const sfx=n=>UI.sfx(n);
// попадание точки в наземный эллипс радиуса r
const inOval=(dx,dy,r)=>(dx*dx)/(r*r)+(dy*dy)/(r*r*.25)<=1;

const KINDS={
  imp:   {hp:34,speed:150,r:28,h:110,dmg:9, windup:.55,reach:85, cool:1.2,weight:1},
  wolf:  {hp:36,speed:215,r:36,h:100,dmg:12,windup:.6, reach:230,cool:1.6, weight:1},
  brute: {hp:90,speed:80, r:52,h:180,dmg:18,windup:.9, reach:125,cool:1.8,weight:.3},
  shaman:{hp:34,speed:100,r:30,h:140,dmg:11,windup:.75,reach:380,cool:2.2,weight:.9}};

// группы вдоль тропы: [x, виды]
const GROUPS=[
  [700,['imp','imp']],[1050,['imp','imp','imp']],
  [2500,['wolf','imp','imp']],[2950,['wolf','wolf','imp']],
  [4450,['shaman','imp','imp']],[4950,['brute','wolf','imp']],
  [6500,['brute','shaman','imp']],[6950,['wolf','wolf','shaman','imp']],
  [8500,['brute','wolf','shaman']],[9050,['brute','imp','imp','shaman','wolf']]];

function makeEnemy(kind,x,y,max){
  const k=KINDS[kind];
  return {kind,x,y,z:0,vx:0,vy:0,vz:0,dir:-1,hp:k.hp,maxHp:k.hp,r:k.r,h:k.h,state:'idle',t:rnd(0,1),windup:k.windup,flash:0,
    cool:rnd(.4,1.4),home:x,max,side:Math.random()<.5?-1:1,lx:0,ly:0,hitDone:false};
}

function createLevel(BOSSES){
  const L={length:LENGTH,yMin:YMIN,yMax:YMAX,arena:null,enemies:[],projectiles:[],pickups:[],zones:[],props:[],hitstop:0};
  // свободные участки: вне арен боссов
  const free=x=>BOSSES.every(b=>x<b.x-700||x>b.x+420);
  for(const [x,kinds] of GROUPS){
    const boss=BOSSES.find(b=>b.x>x), max=boss?boss.x-560:LENGTH-60;
    const prev=BOSSES.filter(b=>b.x<x).pop(), min=prev?prev.x+380:60, gate=Math.min(x+480,max);
    kinds.forEach((k,i)=>{const e=makeEnemy(k,x+i*70+rnd(-20,20),clamp(pathY(x)+((i%3)-1)*75,YMIN+20,YMAX-20),max);e.gate=gate;e.min=min;L.enemies.push(e)});
  }
  const solid=['rock','stump'];
  let n=0;
  for(let x=430;x<LENGTH-200;x+=330,n++){
    if(!free(x))continue;
    // препятствие у одного края или посередине: с одной стороны всегда остаётся проход шире 100
    const r=34+(n%3)*6, y=[-105,85,-5][n%3];
    L.props.push({type:solid[n%2],x,y,r,solid:true,v:(n*.37)%1});
  }
  for(let x=200,i=0;x<LENGTH;x+=190,i++)
    L.props.push({type:'bush',x:x+rnd(-40,40),y:i%2?YMIN-18:YMAX+22,r:30,solid:false,v:Math.random()});
  for(const b of BOSSES) L.props.push({type:'banner',x:b.x-690,y:YMIN-10,r:20,solid:false,v:0});
  return L;
}

function makeBoss(BOSSES,i){
  const b=BOSSES[i];
  return {...b,index:i,x:b.x,y:0,z:0,hp:b.hp,maxHp:b.hp,dir:-1,r:[75,75,95,115,140][i],state:'sleep',anim:'idle',animT:0,
    open:0,windup:0,flash:0,rage:0,dead:false,home:b.x,quizT:0,asked:false,atkCool:1,winDmg:0,n:0,dashTo:null,deadT:0,sent:false};
}

function initHero(h){
  if(h.buf)return;
  Object.assign(h,{buf:{attack:0,jump:0,dash:0,magic:0},combo:0,comboT:0,atkDur:.3,atkHit:false,castSpell:'fire',castDone:false,
    dashT:0,dashCd:0,dashX:1,dashY:0,hurtT:0,flash:0,dead:false,deadT:0,sent:false});
}
function setAnim(h,a){h.anim=a;h.animT=0}

/* ---------- столкновения ---------- */
function collide(L,o,rad){
  for(const p of L.props){
    if(!p.solid||Math.abs(p.x-o.x)>140||o.z>70)continue;
    const R=p.r+rad, dx=o.x-p.x, dy=(o.y-p.y)*2, d=Math.hypot(dx,dy);
    if(d>=R)continue;
    // соскальзывание: при лобовом ударе уводим в сторону свободного прохода
    const side=Math.abs(dy)>6?Math.sign(dy):(p.y>0?-1:1);
    const ny=clamp(o.y+side*4,YMIN,YMAX), ky=(ny-p.y)*2;
    o.y=ny;
    if(Math.abs(ky)<R) o.x=p.x+(dx<0?-1:1)*Math.max(Math.abs(dx),Math.sqrt(R*R-ky*ky));
  }
}

/* ---------- урон ---------- */
function hurtHero(G,dmg,fromX){
  const h=G.hero,b=G.boss;
  if(h.dead||h.inv>0||b.dead)return false;
  h.hp=Math.max(0,h.hp-Math.round(dmg)); h.inv=1; h.hurtT=.28; h.flash=.12; h.dashT=0; h.combo=0;
  h.vx=(h.x<fromX?-1:1)*330; h.vy=0; setAnim(h,'hit');
  G.level.hitstop=.07; fx('hurt',h.x,h.y,h.z+100); shake(9); sfx('hurt');
  if(h.hp<=0){h.dead=true;h.deadT=0;h.hurtT=0}
  return true;
}
function hurtEnemy(G,e,dmg,dir,heavy){
  if(e.state==='dead')return;
  const k=KINDS[e.kind], L=G.level;
  e.hp-=dmg; e.flash=.12;
  e.vx=dir*(heavy?520:260)*k.weight; e.vy*=.3;
  if(heavy&&k.weight>.5&&e.z===0)e.vz=260;
  fx(heavy?'crit':'hit',e.x,e.y,e.z+e.h*.55);
  L.hitstop=Math.max(L.hitstop,heavy?.1:.055); shake(heavy?8:3); sfx('hit');
  if(e.hp<=0){
    e.hp=0; e.state='dead'; e.t=0; G.stats.kills++; fx('die',e.x,e.y,e.h*.4); sfx('stomp');
    const q=Math.random(), type=q<.45?'mana':q<.75||G.hero.hp<G.hero.maxHp*.4?'hp':null;
    if(type)L.pickups.push({type,x:e.x,y:e.y,z:40,vz:320,t:0});
  } else if(heavy||(k.weight>.5&&e.state!=='windup'&&e.state!=='attack')){e.state='hurt';e.t=0}   // здоровяка обычный удар не сбивает
}
function hurtBoss(G,dmg,heavy){
  const b=G.boss,L=G.level;
  if(b.dead||b.state==='sleep')return;
  const z=b.height*.4;
  if(b.state!=='open'){fx('spark',b.x-b.r*.8,b.y,z);sfx('click');L.hitstop=Math.max(L.hitstop,.03);return}
  const left=Math.ceil(b.maxHp*CAP)-b.winDmg, d=Math.min(dmg,left,b.hp);
  b.hp-=d; b.winDmg+=d; b.flash=.12;
  if(b.windup<=0&&!b.dashTo){b.anim='hit';b.animT=0}
  fx(heavy?'crit':'hit',b.x-b.r*.5,b.y,z); L.hitstop=Math.max(L.hitstop,heavy?.11:.06); shake(heavy?10:4); sfx('hit');
  if(b.hp<=0){
    b.hp=0; b.state='dead'; b.dead=true; b.anim='die'; b.animT=0; b.open=0; b.windup=0; b.dashTo=null; b.deadT=0;
    L.arena=null; L.zones.length=0; L.projectiles.length=0; L.hitstop=.18; shake(16); fx('explode',b.x,b.y,z); sfx('win');
  } else if(b.winDmg>=Math.ceil(b.maxHp*CAP)) closeShield(G);
}
function closeShield(G){
  const b=G.boss;
  b.state='shield'; b.open=0; b.windup=0; b.dashTo=null; b.quizT=1; b.asked=false; b.anim='idle'; b.animT=0;
  G.level.zones=G.level.zones.filter(z=>z.from!=='enemy'); G.level.projectiles=G.level.projectiles.filter(p=>p.from!=='enemy');
  fx('spark',b.x,b.y,b.height*.5); sfx('boss');
}

/* ---------- герой ---------- */
function targets(G){
  const b=G.boss, t=G.level.enemies.filter(e=>e.state!=='dead');
  if(b.state!=='sleep'&&!b.dead)t.push(b);
  return t;
}
function swordHit(G){
  const h=G.hero, heavy=h.combo===3, dmg=Math.round((heavy?18:10)*(1+.25*G.power));
  const reach=heavy?150:125;
  for(const o of targets(G)){
    const dx=(o.x-h.x)*h.dir;
    if(dx<-35||dx>reach+o.r||Math.abs(o.y-h.y)>(o===G.boss?80:58)||h.z>190)continue;
    if(o===G.boss)hurtBoss(G,dmg,heavy); else hurtEnemy(G,o,dmg,h.dir,heavy);
  }
  fx('slash',h.x+h.dir*85,h.y,h.z+95);
}
// мягкое доведение: если перед героем никого, а рядом есть враг, повернуться и подровняться по глубине
function aim(G){
  const h=G.hero; let best=null,bd=1e9;
  for(const o of targets(G)){
    const dx=o.x-h.x, gap=Math.abs(dx)-o.r;
    if(gap>170||Math.abs(o.y-h.y)>80)continue;
    const d=gap+Math.abs(o.y-h.y)+(Math.sign(dx)===h.dir?0:90);
    if(d<bd){bd=d;best=o}
  }
  if(!best)return;
  h.dir=best.x<h.x?-1:1; h.y+=clamp(best.y-h.y,-22,22);
}
function startAttack(G){
  const h=G.hero,i=G.input;
  h.buf.attack=0; h.combo=h.comboT>0&&h.combo<3?h.combo+1:1; h.comboT=0;
  if(i.left!==i.right)h.dir=i.left?-1:1; else aim(G);
  h.atkDur=h.combo===3?.44:.28; h.atkHit=false; setAnim(h,'atk'); h.vx=h.dir*(h.combo===3?300:190); sfx('slash');
}
function tryMagic(G){
  const h=G.hero, s=G.input.spell||'fire';
  h.buf.magic=0;
  const cost={fire:20,heal:35,bolt:45}[s], locked=(s==='heal'&&G.bossIndex<1)||(s==='bolt'&&G.bossIndex<2);
  if(locked||h.mana<cost||(s==='heal'&&h.hp>=h.maxHp)){sfx('wrong');return false}
  h.mana-=cost; h.castSpell=s; h.castDone=false; h.combo=0; aim(G); setAnim(h,'cast'); sfx('magic');
  return true;
}
function castNow(G){
  const h=G.hero,L=G.level,mul=1+.25*G.power;
  h.castDone=true;
  if(h.castSpell==='fire'){
    L.projectiles.push({type:'fire',x:h.x+h.dir*60,y:h.y,z:h.z+95,vx:h.dir*760,vy:0,vz:0,t:0,from:'hero',r:24,dmg:Math.round(24*mul),visual:false});
  } else if(h.castSpell==='heal'){
    h.hp=Math.min(h.maxHp,h.hp+30); fx('heal',h.x,h.y,h.z+100);
  } else {
    let best=null,bd=460;
    for(const o of targets(G)){const d=Math.hypot(o.x-h.x,o.y-h.y); if(d<bd){bd=d;best=o}}
    const x=best?best.x:h.x+h.dir*220, y=best?best.y:h.y, r=180;
    L.zones.push({type:'bolt',x,y,r,t:0,delay:.45,from:'hero',kind:'bolt'});
    for(const o of targets(G)) if(inOval(o.x-x,o.y-y,r+o.r)){
      const d=Math.round(36*mul);
      if(o===G.boss)hurtBoss(G,d,true); else hurtEnemy(G,o,d,o.x<h.x?-1:1,true);
    }
    fx('bolt',x,y,0); shake(10);
  }
}
function updateHero(G,dt){
  const h=G.hero,i=G.input,L=G.level,b=G.boss;
  h.animT+=dt;
  h.inv=Math.max(0,h.inv-dt); h.flash=Math.max(0,h.flash-dt); h.dashCd=Math.max(0,h.dashCd-dt); h.comboT=Math.max(0,h.comboT-dt);
  const want={}; for(const k in h.buf){want[k]=h.buf[k]>0; h.buf[k]=Math.max(0,h.buf[k]-dt)}
  if(h.dead){
    h.deadT+=dt; h.vx*=Math.exp(-6*dt); h.vy=0;
    if(!h.sent&&h.deadT>=.9){h.sent=true;G.events.push({type:'heroDead'})}
  } else {
    h.mana=Math.min(h.maxMana,h.mana+4.5*dt);
    let mx=(i.right?1:0)-(i.left?1:0), my=(i.down?1:0)-(i.up?1:0);
    if(mx&&my){mx*=.75;my*=.75}
    const hurt=h.hurtT>0; h.hurtT=Math.max(0,h.hurtT-dt);
    const busy=h.anim==='atk'||h.anim==='cast';
    // рывок отменяет атаку и каст: всегда можно увернуться
    if(want.dash&&h.dashCd<=0&&!hurt&&h.dashT<=0){
      h.buf.dash=0; h.dashT=.28; h.dashCd=.6; h.inv=Math.max(h.inv,.36); h.combo=0;
      h.dashX=mx||(my?0:h.dir); h.dashY=my; if(mx)h.dir=mx>0?1:-1;
      setAnim(h,'dash'); fx('dust',h.x,h.y,0); sfx('dash');
    }
    if(h.dashT>0){
      h.dashT-=dt; h.vx=h.dashX*640; h.vy=h.dashY*420;
      if(h.dashT<=0){h.vx*=.4;h.vy*=.4}
    } else if(!hurt){
      if(want.jump&&h.z===0){h.buf.jump=0;h.vz=640;h.z=.1;fx('dust',h.x,h.y,0);sfx('jump');if(h.anim==='atk'||h.anim==='cast'){h.combo=0;setAnim(h,'jump')}}
      if(want.attack&&(!busy||(h.anim==='atk'&&h.animT>=h.atkDur*.62)))startAttack(G);
      else if(want.magic&&!busy)tryMagic(G);
      const acting=h.anim==='atk'||h.anim==='cast';
      const acc=acting&&h.z===0?9:16, sx=acting&&h.z===0?0:mx*330, sy=acting&&h.z===0?0:my*230, k=1-Math.exp(-acc*dt);
      h.vx+=(sx-h.vx)*k; h.vy+=(sy-h.vy)*k;
      if(!acting&&mx)h.dir=mx;
      if(h.anim==='atk'){
        if(!h.atkHit&&h.animT>=h.atkDur*.35){h.atkHit=true;swordHit(G)}
        if(h.animT>=h.atkDur){h.comboT=h.combo<3?.35:0; setAnim(h,h.z>0?'jump':'idle')}
      } else if(h.anim==='cast'){
        if(!h.castDone&&h.animT>=.16)castNow(G);
        if(h.animT>=.36)setAnim(h,'idle');
      }
    } else {h.vx*=Math.exp(-7*dt); h.vy*=Math.exp(-7*dt)}
  }
  const ox=h.x, oy=h.y;
  h.x+=h.vx*dt; h.y=clamp(h.y+h.vy*dt,YMIN,YMAX);
  if(h.z>0||h.vz>0){h.vz-=GRAV*dt; h.z+=h.vz*dt; if(h.z<=0){h.z=0;h.vz=0;fx('land',h.x,h.y,0);sfx('land')}}
  collide(L,h,26);
  // тело босса не проходится (кувырком и прыжком можно)
  if(!b.dead&&h.dashT<=0&&h.z<120&&!b.dashTo){
    const dx=h.x-b.x, R=b.r+25;
    if(Math.abs(h.y-b.y)<50&&Math.abs(dx)<R)h.x=b.x+(dx>0?1:-1)*R;
  }
  L.gate=L.arena?null:L.enemies.reduce((g,e)=>e.state!=='dead'&&e.gate<g?e.gate:g,Infinity);
  h.x=clamp(h.x,L.arena?L.arena.x0:40,L.arena?L.arena.x1:Math.min(L.length-40,L.gate));
  const moved=Math.hypot(h.x-ox,h.y-oy);
  if(h.z===0)h.runPhase+=moved;
  if(!h.dead&&h.anim!=='atk'&&h.anim!=='cast'&&h.dashT<=0&&h.hurtT<=0){
    const a=h.z>0?'jump':(Math.hypot(h.vx,h.vy)>40&&moved>.3?'run':'idle');
    if(h.anim!==a)setAnim(h,a);
  }
}

/* ---------- враги ---------- */
function shoot(L,type,x,y,z,tx,ty,speed,dmg){
  const dx=tx-x,dy=ty-y,d=Math.hypot(dx,dy)||1;
  L.projectiles.push({type,x,y,z,vx:dx/d*speed,vy:dy/d*speed,vz:0,t:0,from:'enemy',r:22,dmg,visual:false});
}
function updateEnemies(G,dt){
  const h=G.hero,L=G.level;
  let busy=L.enemies.filter(e=>e.state==='windup'||e.state==='attack').length;
  for(const e of L.enemies){
    const k=KINDS[e.kind], dx=h.x-e.x, dy=h.y-e.y, far=Math.abs(dx);
    e.t+=dt; e.flash=Math.max(0,e.flash-dt);
    let mx=0,my=0;
    if(L.arena&&e.state!=='dead'){ // бой с боссом один на один: остальные ждут за ареной
      e.state='idle';e.t=0;e.vx=e.vy=e.vz=e.z=0;
      e.x=e.x<G.boss.home?Math.min(e.x,L.arena.x0-130):Math.max(e.x,L.arena.x1+130);
      continue;
    }
    if(e.state!=='dead'){
      e.cool-=dt;
      if(e.state==='idle'){
        if(far<520&&!h.dead&&h.x<e.max+260){e.state='chase';e.t=0}
      } else if(e.state==='chase'){
        e.dir=dx<0?-1:1;
        if(far>800||h.dead){e.state='idle';e.t=0}
        const want=e.kind==='shaman'?250:e.kind==='wolf'?190:k.reach*.8+(busy>=2?110:0);
        const tx=h.x-e.dir*want, ty=h.y+(busy>=2?e.side*60:0);
        if(Math.abs(tx-e.x)>14)mx=Math.sign(tx-e.x);
        if(Math.abs(ty-e.y)>10)my=Math.sign(ty-e.y);
        const ready=e.cool<=0&&busy<2&&!h.dead&&(
          e.kind==='shaman'?far<520&&Math.abs(dy)<150:
          e.kind==='wolf'?far<300&&Math.abs(dy)<60:
          far<k.reach+20&&Math.abs(dy)<40);
        if(ready){
          e.state='windup';e.t=0;e.hitDone=false;busy++;e.lx=h.x;e.ly=h.y;
          if(e.kind==='brute')L.zones.push({type:'warn',x:e.x+e.dir*95,y:e.y,r:105,t:0,delay:k.windup,from:'enemy',kind:'smash',dmg:k.dmg,owner:e});
        }
      } else if(e.state==='windup'){
        if(e.t>=k.windup){
          e.state='attack';e.t=0;
          if(e.kind==='shaman'){shoot(L,(e.home|0)%2?'poison':'fire',e.x+e.dir*30,e.y,70,e.lx,e.ly,300,k.dmg);sfx('magic')}
          if(e.kind==='wolf'){const lx=e.lx-e.x,ly=e.ly-e.y,d=Math.hypot(lx,ly)||1;e.lx=lx/d;e.ly=ly/d;e.vz=230;sfx('dash')}
        }
      } else if(e.state==='attack'){
        if(e.kind==='wolf'){e.x+=e.lx*620*dt;e.y+=e.ly*620*dt}
        const touch=e.kind==='imp'?Math.abs(dx)<k.reach+25&&Math.abs(dy)<45&&dx*e.dir>-20&&e.t<.15:
          e.kind==='wolf'?far<60&&Math.abs(dy)<42:false;
        if(touch&&!e.hitDone&&h.z<70&&hurtHero(G,k.dmg,e.x))e.hitDone=true;
        if(e.t>=(e.kind==='brute'?.45:e.kind==='wolf'?.45:.3)){e.state='chase';e.t=0;e.cool=k.cool+rnd(0,.6)}
      } else if(e.state==='hurt'){
        if(e.t>=.32){e.state='chase';e.t=0;e.cool=Math.max(e.cool,.5)}
      }
    }
    e.x+=(mx*k.speed+e.vx)*dt; e.y+=(my*k.speed*.7+e.vy)*dt;
    const damp=Math.exp(-7*dt); e.vx*=damp; e.vy*=damp;
    if(e.z>0||e.vz>0){e.vz-=GRAV*dt;e.z+=e.vz*dt;if(e.z<=0){e.z=0;e.vz=0}}
    // не слипаться
    if(e.state==='chase')for(const o of L.enemies){
      if(o===e||o.state==='dead'||Math.abs(o.x-e.x)>50||Math.abs(o.y-e.y)>30)continue;
      e.x+=(e.x>=o.x?1:-1)*50*dt; e.y+=(e.y>=o.y?1:-1)*40*dt;
    }
    e.y=clamp(e.y,YMIN,YMAX); collide(L,e,e.r*.6); e.x=clamp(e.x,e.min,Math.min(e.max,e.gate-20));
  }
  // замах сбит: убрать предупреждение здоровяка
  L.zones=L.zones.filter(z=>!z.owner||z.owner.state==='windup');
  L.enemies=L.enemies.filter(e=>!(e.state==='dead'&&e.t>.6));
}

/* ---------- босс ---------- */
function warn(G,x,y,r,delay,kind,dmg){
  const A=G.level.arena;
  const z={type:'warn',x:A?clamp(x,A.x0+20,A.x1-20):x,y:clamp(y,YMIN,YMAX),r,t:0,delay,from:'enemy',kind,dmg};
  G.level.zones.push(z); return z;
}
// шар по дуге, прилетает в центр зоны ровно в момент удара (только вид)
function lob(G,type,z){
  const b=G.boss, x=b.x-b.r*.7, z0=b.height*.6, T=z.delay;
  G.level.projectiles.push({type,x,y:b.y,z:z0,vx:(z.x-x)/T,vy:(z.y-b.y)/T,vz:(.5*GRAV*.5*T*T-z0)/T,g:GRAV*.5,t:0,life:T,from:'enemy',r:24,dmg:0,visual:true});
}
function bossAttack(G,strong){
  const b=G.boss,h=G.hero,L=G.level;
  const dmg=b.dmg*(strong?1:.8), d=strong?.85:1.05;
  b.n++; b.anim='atk'; b.animT=0; b.windup=d; b.dir=h.x<b.x?-1:1;
  if(b.index===0){           // рывок когтями: цепочка кругов показывает путь, уходить по глубине или кувырком
    const tx=clamp(h.x+b.dir*60,L.arena.x0+90,L.arena.x1-90), ty=h.y, n=5;
    for(let i=1;i<=n;i++)warn(G,b.x+(tx-b.x)*i/n,b.y+(ty-b.y)*i/n,75,d,'claw',dmg);
    b.dashTo={x:tx,y:ty,t:-d};
  } else if(b.index===1){    // ядовитые шары
    for(const [ox,oy] of strong?[[0,0],[-170,-90],[150,95],[-60,110]]:[[0,0],[-180,(b.n%2?1:-1)*90],[160,(b.n%2?-1:1)*90]])
      lob(G,'poison',warn(G,h.x+ox,h.y+oy,75,d+.1,'poison',dmg));
  } else if(b.index===2){    // удар булавой и волна (перепрыгнуть)
    warn(G,b.x+b.dir*150,b.y,150,d,'smash',dmg).wave=strong?620:520;
  } else if(b.index===3){    // падающие камни
    warn(G,h.x,h.y,80,d+.15,'rock',dmg);
    for(let i=0,n=strong?7:4;i<n;i++)warn(G,L.arena.x0+90+(i+rnd(.2,.8))*(880/n),rnd(YMIN+20,YMAX-20),70,d+.3+i*.12,'rock',dmg);
  } else {                   // огонь семи голов: ряды огня с одним проходом, затем по очереди волна
    if(b.n%3===0){warn(G,b.x-200,b.y,160,d,'smash',dmg).wave=700; return}
    const gap=[-110,0,100][b.n%3===1?(h.y>0?0:2):1];
    for(const y of [-150,-75,0,75,140]) if(Math.abs(y-gap)>60)
      for(let i=0;i<3;i++){const z=warn(G,h.x+(i-1)*150,y,68,d+.1+i*.1,'fire',dmg); if(i===1)lob(G,'fire',z)}
  }
}
function updateBoss(G,dt){
  const b=G.boss,h=G.hero,L=G.level;
  b.animT+=dt; b.flash=Math.max(0,b.flash-dt);
  if(b.dead){
    b.deadT+=dt;
    if(!b.sent&&b.deadT>=1.6){b.sent=true;G.events.push({type:'bossDead'})}
    return;
  }
  if(b.state==='sleep'){
    if(h.x>b.x-520&&!h.dead){
      L.arena={x0:b.home-640,x1:b.home+360}; b.state='shield'; b.quizT=1.2; b.asked=false; sfx('boss'); shake(8);
      L.projectiles.length=0; L.zones.length=0;
      // оставшиеся у арены мелкие враги разбегаются, чтобы бой с боссом был один на один
      for(const e of L.enemies)if(e.state!=='dead'&&e.x>L.arena.x0-90&&e.x<L.arena.x1){e.state='dead';e.t=0;fx('dust',e.x,e.y,0)}
    }
    return;
  }
  if(h.dead)return;
  b.windup=Math.max(0,b.windup-dt);
  if(!b.dashTo)b.dir=h.x<b.x?-1:1;
  if(b.anim!=='idle'&&b.animT>(b.anim==='atk'?1.35:.3)){b.anim='idle';b.animT=0}
  if(b.dashTo){
    b.dashTo.t+=dt;
    if(b.dashTo.t>=0){
      const k=1-Math.exp(-18*dt); b.x+=(b.dashTo.x-b.x)*k; b.y+=(b.dashTo.y-b.y)*k;
      if(b.dashTo.t>.3){b.dashTo=null;fx('dust',b.x,b.y,0)}
    }
  } else if(b.windup<=0){
    // возвращается на свою половину арены и встаёт на глубину героя
    const tx=b.state==='open'?clamp(h.x+250,b.home-200,b.home+120):b.home, sp=b.state==='open'?70:220;
    b.x+=clamp(tx-b.x,-sp*dt,sp*dt); b.y+=clamp((b.state==='open'?h.y*.6:0)-b.y,-60*dt,60*dt);
  }
  const pending=()=>L.zones.some(z=>z.from==='enemy');
  if(b.state==='open'){
    b.open-=dt; b.atkCool-=dt;
    if(b.open<=0){closeShield(G);return}
    if(b.atkCool<=0&&!b.dashTo){bossAttack(G,false);b.atkCool=2.2}
  } else if(b.rage>0){
    b.rage-=dt; b.atkCool-=dt;
    if(b.atkCool<=0&&b.rage>.9&&!b.dashTo){bossAttack(G,true);b.atkCool=1.6}
    if(b.rage<=0){b.quizT=.8;b.asked=false}
  } else if(!b.asked){
    b.quizT-=dt;
    if(b.quizT<=0&&!pending()&&!b.dashTo&&h.z===0){
      b.asked=true; L.projectiles.length=0; b.anim='idle';b.animT=0; G.events.push({type:'quiz'});
    }
  }
}

/* ---------- снаряды, зоны, предметы ---------- */
function updateStuff(G,dt){
  const L=G.level,h=G.hero,b=G.boss;
  const shots=L.projectiles;
  L.projectiles=[];
  for(const p of shots){
    p.t+=dt; if(p.g)p.vz-=p.g*dt;
    p.x+=p.vx*dt; p.y+=p.vy*dt; p.z+=p.vz*dt;
    let gone=p.t>(p.life||2.2);
    if(!gone&&p.from==='hero'){
      for(const o of targets(G)){
        if(Math.abs(o.x-p.x)>o.r+p.r||Math.abs(o.y-p.y)>(o===b?85:55))continue;
        if(o===b)hurtBoss(G,p.dmg,false); else hurtEnemy(G,o,p.dmg,Math.sign(p.vx),false);
        fx('explode',p.x,p.y,p.z); gone=true; break;
      }
    } else if(!gone&&!p.visual&&Math.abs(h.x-p.x)<38&&Math.abs(h.y-p.y)<36&&h.z<p.z+10){
      if(hurtHero(G,p.dmg,p.x-p.vx)){fx('explode',p.x,p.y,p.z);gone=true}
    }
    if(!gone&&!L.projectiles.includes(p))L.projectiles.push(p);
    if(b.dead){break}
  }
  if(b.dead)L.projectiles.length=0;
  const zones=L.zones;
  L.zones=[];
  for(const z of zones){
    z.t+=dt;
    if(z.type==='warn'){
      if(z.t<z.delay){L.zones.push(z);continue}
      fx('explode',z.x,z.y,10); shake(z.kind==='claw'?3:7); sfx('stomp');
      if(inOval(h.x-z.x,h.y-z.y,z.r+12)&&h.z<70)hurtHero(G,z.dmg,z.x);
      if(z.wave)L.zones.push({type:'wave',x:z.x,y:z.y,r:z.wave,rad:z.r*.5,t:0,delay:z.wave/520,from:'enemy',kind:'smash',dmg:z.dmg});
    } else {
      if(z.type==='wave'){
        z.rad=z.r*Math.min(1,z.t/z.delay);
        const d=Math.hypot(h.x-z.x,(h.y-z.y)*2);
        if(Math.abs(d-z.rad)<30&&h.z<30)hurtHero(G,z.dmg,z.x);
      }
      if(z.t<z.delay)L.zones.push(z);
    }
  }
  for(const p of L.pickups){
    p.t+=dt; p.vz-=GRAV*dt; p.z+=p.vz*dt;
    if(p.z<0){p.z=0;p.vz=p.vz<-90?-p.vz*.45:0}
    const dx=h.x-p.x,dy=h.y-p.y,d=Math.hypot(dx,dy);
    if(h.dead||p.t<.3)continue;
    if(d<120){const s=Math.min(1,600*dt/(d||1));p.x+=dx*s;p.y+=dy*s}
    if(d<45&&h.z<90){
      p.taken=true; sfx('pickup'); fx('pickup',h.x,h.y,h.z+90);
      if(p.type==='hp')h.hp=Math.min(h.maxHp,h.hp+18); else h.mana=Math.min(h.maxMana,h.mana+25);
    }
  }
  L.pickups=L.pickups.filter(p=>!p.taken&&p.t<16);
}

/* ---------- интерфейс ---------- */
function update(G,dt){
  const h=G.hero,L=G.level;
  initHero(h);
  // нажатия запоминаются (буфер), в том числе во время хит-стопа
  for(const k in h.buf)if(G.input.pressed[k])h.buf[k]=BUF;
  if(L.hitstop>0){L.hitstop=Math.max(0,L.hitstop-dt);return}
  updateHero(G,dt);
  updateEnemies(G,dt);
  updateBoss(G,dt);
  updateStuff(G,dt);
}

function quizResult(G,correct){
  const b=G.boss,h=G.hero,L=G.level;
  initHero(h);
  if(b.dead||b.state==='sleep')return;
  for(const k in h.buf)h.buf[k]=0;
  h.inv=Math.max(h.inv,.8); h.vx=h.vy=0;
  L.zones.length=0; L.projectiles.length=0; b.asked=true; b.windup=0; b.dashTo=null; b.anim='idle'; b.animT=0;
  if(correct){
    b.state='open'; b.open=WINDOW; b.winDmg=0; b.atkCool=.5; b.rage=0;
    h.mana=Math.min(h.maxMana,h.mana+35);
    fx('spark',b.x,b.y,b.height*.5); fx('explode',b.x,b.y,b.height*.4); shake(10); sfx('scroll');
  } else {
    b.state='shield'; b.rage=3.6; b.atkCool=.35; sfx('boss'); shake(8);
  }
}

function respawn(G,BOSSES){
  const L=G.level, i=G.bossIndex, h=G.hero;
  G.boss=makeBoss(BOSSES,i);
  L.arena=null; L.zones.length=0; L.projectiles.length=0; L.hitstop=0; G.events.length=0;
  const x=BOSSES[i].x-760;
  initHero(h);
  for(const k in h.buf)h.buf[k]=0;
  Object.assign(h,{x,y:clamp(pathY(x),-60,60),z:0,vx:0,vy:0,vz:0,dir:1,hp:h.maxHp,mana:Math.max(h.mana,60),inv:2,runPhase:0,
    dead:false,sent:false,deadT:0,hurtT:0,dashT:0,dashCd:0,combo:0,comboT:0,flash:0});
  setAnim(h,'idle');
  // выжившие враги возвращаются на места
  for(const e of L.enemies)if(e.state!=='dead'){e.x=e.home;e.hp=e.maxHp;e.state='idle';e.t=0;e.vx=e.vy=0;e.cool=1}
}

return {createLevel,makeBoss,update,quizResult,respawn,pathY};
})();
