// main.js: состояние, игровой цикл и порядок боя. Интерфейсы модулей описаны в CONTRACT.md
const BOSSES=[
 {key:'zhez',name:'Жезтырнақ',x:1500,hp:3,dmg:18,height:300,flip:true,land:'grove'},
 {key:'mystan',name:'Мыстан кемпір',x:3100,hp:3,dmg:20,height:285,flip:true,land:'yurt'},
 {key:'shoyin',name:'Шойынқұлақ',x:4700,hp:4,dmg:22,height:340,flip:true,land:'forge'},
 {key:'dau',name:'Жалғыз көзді дәу',x:6300,hp:4,dmg:25,height:400,flip:true,land:'cave'},
 {key:'aidahar',name:'Жеті басты айдаһар',x:8000,hp:5,dmg:25,height:420,flip:false,land:'gate'}];
const IMG={}, G={mode:'menu',t:0,input:{left:false,right:false,jump:false,jumpPressed:false},subject:null,bossIndex:0,boss:null,hero:null,level:null,streak:0,power:0,hints:0,stats:{right:0,wrong:0}};
let deck=[], timers=[];
const after=(sec,fn)=>timers.push({t:sec,fn});
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
function nextQuestion(){
  if(!deck.length) deck=shuffle(BANK[G.subject].slice());
  const raw=deck.pop(), [q,right,...wrong]=raw.split('|');
  const options=shuffle([right,...wrong]);
  return {raw,q,options,answer:options.indexOf(right)};
}
function newGame(subject){
  G.subject=subject; deck=[]; timers=[]; G.bossIndex=0; G.streak=0; G.power=0; G.hints=1; G.stats={right:0,wrong:0};
  G.level=Physics.createLevel(BOSSES);
  G.hero={x:120,y:0,vx:0,vy:0,w:60,h:190,onGround:true,dir:1,hp:100,maxHp:100,anim:'idle',animT:0,runPhase:0,inv:0};
  G.boss=makeBoss(0); G.mode='run'; UI.closeBattle();
}
function makeBoss(i){const b=BOSSES[i];return {...b,index:i,hpMax:b.hp,anim:'idle',animT:0,dead:false}}
function setAnim(o,a){o.anim=a;o.animT=0}
function startBattle(){ G.mode='battle'; G.input.left=G.input.right=G.input.jump=false; G.hero.vx=0; setAnim(G.hero,'run'); after(1.0,ask); UI.sfx('boss'); }
function ask(){ if(G.mode!=='battle')return; setAnim(G.hero,'idle'); setAnim(G.boss,'idle'); UI.battle(G,nextQuestion(),resolve); }
function resolve(correct,question){
  const h=G.hero,b=G.boss; if(G.mode!=='battle')return;
  if(correct){
    G.stats.right++; G.streak++;
    const dmg=(G.power>0&&G.streak%3===0)?1+G.power:1;
    setAnim(h,'atk'); Render.fx('beam',h.x+60,h.y-130,b.x,-b.height*.5); UI.sfx('hit');
    after(.45,()=>{b.hp=Math.max(0,b.hp-dmg); setAnim(b,'hit'); Render.fx('hit',b.x,-b.height*.55); Render.shake(dmg>1?22:12)});
    after(1.4,()=>b.hp<=0?bossDown():ask());
  }else{
    G.stats.wrong++; G.streak=0; if(!deck.length) deck=shuffle(BANK[G.subject].filter(x=>x!==question.raw)); deck.unshift(question.raw);
    setAnim(b,'atk'); UI.sfx('wrong');
    after(.45,()=>{h.hp=Math.max(0,h.hp-b.dmg); setAnim(h,'hit'); Render.fx('slash',h.x,h.y-110); Render.shake(16); UI.sfx('hurt')});
    after(1.6,()=>h.hp<=0?lose():ask());
  }
}
function bossDown(){
  const b=G.boss; b.dead=true; setAnim(b,'die'); setAnim(G.hero,'win'); UI.closeBattle(); UI.sfx('win');
  after(1.6,()=>{
    if(b.index===BOSSES.length-1){G.mode='win';UI.end(true,G.stats,()=>UI.showMenu());return}
    G.mode='reward';
    UI.reward(choice=>{const h=G.hero;
      if(choice==='hp'){h.maxHp+=25;h.hp=h.maxHp} else if(choice==='power'){G.power++} else {G.hints+=2}
      h.hp=Math.min(h.maxHp,h.hp+20); G.bossIndex++; G.boss=makeBoss(G.bossIndex); setAnim(h,'idle'); G.mode='run';});
  });
}
function lose(){ G.mode='lose'; UI.closeBattle(); UI.end(false,G.stats,()=>{const h=G.hero;h.hp=h.maxHp;h.x=G.boss.x-400;h.y=0;h.vx=h.vy=0;h.inv=2;G.boss=makeBoss(G.bossIndex);setAnim(h,'idle');G.mode='run'}); }
function step(dt){
  G.t+=dt; const h=G.hero;
  for(const t of timers) t.t-=dt;
  const due=timers.filter(t=>t.t<=0); timers=timers.filter(t=>t.t>0); due.forEach(t=>t.fn());
  if(h){
    h.animT+=dt; G.boss.animT+=dt;
    if(G.mode==='run'){ Physics.update(G,dt); if(h.hp<=0) lose(); else if(h.x>G.boss.x-330) startBattle(); }
    else if(G.mode==='battle'&&h.anim==='run'){ const tx=G.boss.x-300; h.dir=tx>h.x?1:-1; const d=tx-h.x; h.x+=Math.sign(d)*Math.min(Math.abs(d),420*dt); h.runPhase+=dt*11; h.y=Math.min(0,h.y+900*dt); if(Math.abs(tx-h.x)<1&&h.y===0){h.dir=1;setAnim(h,'idle')} }
  }
  G.input.jumpPressed=false;
}
let last=0;
function loop(ts){ const dt=Math.min(.033,(ts-last)/1000||0); last=ts; step(dt); Render.draw(G,dt); UI.hud(G); requestAnimationFrame(loop); }
const KEYS={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'jump',KeyW:'jump',Space:'jump'};
addEventListener('keydown',e=>{const k=KEYS[e.code];if(!k)return;if(G.mode==='run')e.preventDefault();if(k==='jump'&&!G.input.jump)G.input.jumpPressed=true;G.input[k]=true});
addEventListener('keyup',e=>{const k=KEYS[e.code];if(k)G.input[k]=false});
addEventListener('blur',()=>{G.input.left=G.input.right=G.input.jump=false});
Promise.all(Object.entries(ART).map(([k,src])=>new Promise(r=>{const i=new Image();i.onload=i.onerror=r;i.src=src;IMG[k]=i}))).then(()=>{
  Render.init(document.getElementById('cv')); UI.init({start:newGame}); UI.showMenu(); requestAnimationFrame(loop);
});
window.__game={G,step,newGame,BOSSES};
