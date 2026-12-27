// main.js v2: состояние, цикл, вопросы, награды. Весь экшен живёт в world.js. Интерфейсы: CONTRACT.md
const BOSSES=[
 {key:'zhez',name:'Жезтырнақ',x:1900,hp:100,dmg:16,height:300,flip:true,land:'grove'},
 {key:'mystan',name:'Мыстан кемпір',x:3900,hp:120,dmg:18,height:285,flip:true,land:'yurt'},
 {key:'shoyin',name:'Шойынқұлақ',x:5900,hp:150,dmg:20,height:340,flip:true,land:'forge'},
 {key:'dau',name:'Жалғыз көзді дәу',x:7900,hp:180,dmg:24,height:400,flip:true,land:'cave'},
 {key:'aidahar',name:'Жеті басты айдаһар',x:10100,hp:240,dmg:26,height:420,flip:false,land:'gate'}];
const IMG={}, G={mode:'menu',t:0,input:{left:false,right:false,up:false,down:false,jump:false,attack:false,magic:false,dash:false,pressed:{},spell:'fire'},events:[],subject:null,bossIndex:0,boss:null,hero:null,level:null,streak:0,power:0,hints:0,stats:{right:0,wrong:0,kills:0}};
let deck=[];
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
function nextQuestion(){
  if(!deck.length) deck=shuffle(BANK[G.subject].slice());
  const raw=deck.pop(), [q,right,...wrong]=raw.split('|'), options=shuffle([right,...wrong]);
  return {raw,q,options,answer:options.indexOf(right)};
}
const freshHero=x=>({x,y:0,z:0,vx:0,vy:0,vz:0,dir:1,hp:100,maxHp:100,mana:60,maxMana:100,anim:'idle',animT:0,runPhase:0,inv:0});
function newGame(subject){
  G.subject=subject; deck=[]; G.events=[]; G.bossIndex=0; G.streak=0; G.power=0; G.hints=1; G.stats={right:0,wrong:0,kills:0};
  G.level=World.createLevel(BOSSES); G.hero=freshHero(120); G.boss=World.makeBoss(BOSSES,0); G.mode='run'; UI.closeBattle();
}
function clearInput(){const i=G.input;i.left=i.right=i.up=i.down=i.jump=i.attack=i.magic=i.dash=false;i.pressed={}}
function quiz(){
  G.mode='quiz'; clearInput();
  UI.battle(G,nextQuestion(),(correct,question)=>{
    if(G.mode!=='quiz')return; UI.closeBattle(); G.mode='run';
    if(correct){G.stats.right++;G.streak++} else {G.stats.wrong++;G.streak=0; if(!deck.length) deck=shuffle(BANK[G.subject].filter(x=>x!==question.raw)); deck.unshift(question.raw)}
    World.quizResult(G,correct);
  });
}
function bossDead(){
  const b=G.boss;
  if(b.index===BOSSES.length-1){G.mode='win';G.hero.anim='win';G.hero.animT=0;UI.end(true,G.stats,()=>UI.showMenu());return}
  G.mode='reward';
  UI.reward(choice=>{const h=G.hero;
    if(choice==='hp'){h.maxHp+=25;h.hp=h.maxHp} else if(choice==='power'){G.power++} else {G.hints+=2}
    h.hp=Math.min(h.maxHp,h.hp+30); G.bossIndex++; G.boss=World.makeBoss(BOSSES,G.bossIndex); h.anim='idle';h.animT=0; G.mode='run';},
    ['Жаңа сиқыр ашылды: емдеу (X)','Жаңа сиқыр ашылды: найзағай (C)'][b.index]);
}
function heroDead(){ G.mode='lose'; UI.closeBattle(); UI.end(false,G.stats,()=>{World.respawn(G,BOSSES);G.mode='run'}); }
function step(dt){
  G.t+=dt;
  if(G.hero){
    if(G.mode==='run') World.update(G,dt); else {G.hero.animT+=dt;G.boss.animT+=dt}
    for(const e of G.events.splice(0)){ if(G.mode!=='run')continue; if(e.type==='quiz')quiz(); else if(e.type==='bossDead')bossDead(); else if(e.type==='heroDead')heroDead(); }
  }
  G.input.pressed={};
}
let last=0;
function loop(ts){ const dt=Math.min(.033,(ts-last)/1000||0); last=ts; step(dt); Render.draw(G,dt); UI.hud(G); requestAnimationFrame(loop); }
const KEYS={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',Space:'jump',KeyJ:'attack',KeyK:'magic',KeyL:'dash',ShiftLeft:'dash'};
const SPELLS={KeyZ:'fire',KeyX:'heal',KeyC:'bolt'};
addEventListener('keydown',e=>{if(G.mode!=='run')return;if(SPELLS[e.code]){G.input.spell=SPELLS[e.code];return}const k=KEYS[e.code];if(!k)return;e.preventDefault();if(!e.repeat)G.input.pressed[k]=true;G.input[k]=true});
addEventListener('keyup',e=>{const k=KEYS[e.code];if(k)G.input[k]=false});
addEventListener('blur',clearInput);
Promise.all(Object.entries(ART).map(([k,src])=>new Promise(r=>{const i=new Image();i.onload=i.onerror=r;i.src=src;IMG[k]=i}))).then(()=>{
  Render.init(document.getElementById('cv')); UI.init({start:newGame}); UI.showMenu(); requestAnimationFrame(loop);
});
window.__game={G,step,newGame,BOSSES};
