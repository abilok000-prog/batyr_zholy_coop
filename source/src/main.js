// main.js: күй, камера, цикл, сұрақтар, басқару
import {THREE,ARENAS,pathX,angLerp,LIB,renderer,scene,camera,loadModels,loadKit,updateParticles,lowEnd} from './core.js';
import {setTheme,THEMES,theme} from './themes.js';
import {skinTime} from './skins.js';
import {buildWorld,worldParts,atmosphere,cullWorld,setDetail} from './world.js';
import {cam,updateCamera,bindCamera} from './camera.js';
import {applyLook,setArm,LOOKS,clearHead} from './look.js';
import {FX,makeHero,makeBoss,removeBoss,makeLevel,disposeLevel,updateFight,quizResult,idleFx,clearZones,BOSSES,makeEnemy} from './fight.js';
import {bindCoop} from './coop.js';
import * as FAT from './fatality.js';

const EDU=window.EDU;   // сабақ режимі (edu.js); әдеттегі ойында жоқ
const G={mode:'menu',arm:'sabre',t:0,input:{left:false,right:false,up:false,down:false,jump:false,attack:false,magic:false,dash:false,pressed:{},spell:'fire'},events:[],subject:null,bossIndex:0,boss:null,hero:null,level:null,streak:0,power:0,hints:0,stats:{right:0,wrong:0,kills:0}};
let deck=[];
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
function nextQuestion(){
  if(EDU)return EDU.next();
  if(!deck.length)deck=shuffle(BANK[G.subject].slice());
  const raw=deck.pop(),[q,right,...wrong]=raw.split('|'),options=shuffle([right,...wrong]);
  return {raw,q,options,answer:options.indexOf(right)};
}
function teardown(){if(!G.level)return;disposeLevel(G);if(G.boss)removeBoss(G.boss);G.hero?.actor.remove();if(G.hero)G.hero=null;G.level=null;G.boss=null}
let demo=null;
// stage — қай жалмауыздан бастау (0..4): өткен жолы профильде сақталады
function newGame(subject,stage=0){
  teardown(); if(demo){demo.actor.remove();demo=null}
  setTheme(subject);G.subject=subject;deck=[];G.events=[];G.bossIndex=stage;G.streak=0;G.power=0;G.hints=1;G.stats={right:0,wrong:0,kills:0};
  G.arm=EDU?ARMS[subject].id:PROFILE.armOf(subject);G.level=makeLevel();G.hero=makeHero();if(!EDU)applyLook(G.hero.actor,PROFILE.data.look);setArm(G.hero.actor,G.arm);G.boss=makeBoss(stage);if(stage)skipTo(stage);
  if(EDU){G.mode='wait';return}   // жалғасы start() ішінде
  PROFILE.track('start',{subject,stage});G.mode='run';UI.closeBattle();cam.yaw=Math.PI;cam.snap=true;SCREENS.zone(stage);G.coop?.fresh();
}
// ортасынан бастау: алдыңғы жалмауыздың алаңынан кейін шығады, өткен топтар жоқ, күші сол жерге сай
function skipTo(n){const s=ARENAS[n-1].s+18,h=G.hero;h.x=pathX(s);h.z=-s;h.maxHp=h.hp=100+n*15;G.power=Math.floor(n/2);G.hints=1+Math.ceil(n/2);
  for(const e of G.level.enemies)if(e.group<s-6){e.state='dead';e.t=9;e.actor.root.visible=false}}
function clearInput(){const i=G.input;i.left=i.right=i.up=i.down=i.jump=i.attack=i.magic=i.dash=false;i.pressed={}}
function quiz(asked){
  G.mode='quiz';clearInput();if(!G.coop||!G.hero.dead)G.hero.actor.play(EDU?'kid_think':'Idle_Combat',{fade:.25});
  const next=asked||nextQuestion();G.coop?.asked(next);
  (EDU?EDU.ask:UI.battle)(G,next,(correct,question)=>{
    if(G.mode!=='quiz')return;UI.closeBattle();if(!G.coop)G.mode='run';
    PROFILE.track('answer',{ok:correct,subject:G.subject,q:question.raw});
    if(correct){G.stats.right++;G.streak++}else{G.stats.wrong++;G.streak=0;if(!deck.length)deck=shuffle(BANK[G.subject].filter(x=>x!==question.raw));deck.unshift(question.raw)}
    if(G.coop)G.coop.answered(correct);else quizResult(G,correct);
  });
}
function bossDead(){
  const b=G.boss;G.coop?.rise();PROFILE.track('boss',{index:b.index,subject:G.subject});
  if(EDU){G.mode='win';G.winT=0;clearInput();G.hero.actor.play('Cheer',{fade:.25});cam.close=1;return}   // алдымен қуанады, сосын қорытынды (step)
  if(b.index===BOSSES.length-1){G.mode='win';PROFILE.track('win',{subject:G.subject,stats:G.stats});G.hero.actor.play('Cheer');UI.end(true,G.stats,quit);return}
  G.mode='reward';G.hero.actor.play('Cheer');
  UI.reward(choice=>{const h=G.hero;
    if(choice==='hp'){h.maxHp+=25;h.hp=h.maxHp}else if(choice==='power'){G.power++}else{G.hints+=2}
    h.hp=Math.min(h.maxHp,h.hp+30);
    if(!G.coop||G.coop.next())nextStage()});
}
function nextStage(){
  const old=G.boss;G.bossIndex++;G.boss=makeBoss(G.bossIndex);removeBoss(old);
  // карта: келесі қалаға жол; уақытын step() жүргізеді
  G.mode='map';clearInput();SCREENS.journey(G.subject,G.bossIndex,()=>{G.mode='run';SCREENS.zone(G.bossIndex)});
}
function heroDead(all){
  if(G.coop&&!all)return;   // бірлескен ойында біреу тірі болса, жеңіліс емес
  if(EDU){G.mode='rest';clearInput();EDU.rest(()=>{const h=G.hero;clearZones(G);Object.assign(h,{hp:h.maxHp,mana:h.maxMana,inv:3,dead:false,sent:false,deadT:0,act:''});h.actor.play('Idle',{restart:true});G.mode='run'});return}
  G.mode='lose';PROFILE.track('lose',{subject:G.subject,index:G.boss.index});UI.closeBattle();
  UI.end(false,G.stats,()=>{G.coop?.again();retry()});G.coop?.fallen();
}
function retry(){
    const i=G.bossIndex,h=G.hero,A=G.boss.arena,s=Math.max(2,Math.min(A.s-24,G.level.gate-13));   // жабық қақпадан ары қойылмайды
    clearZones(G);G.level.timers=[];G.level.arena=null;removeBoss(G.boss);G.boss=makeBoss(i);
    for(const e of G.level.enemies)if(e.group<0){e.state='dead';e.t=9}
    Object.assign(h,{x:pathX(s),z:-s,y:0,vy:0,hp:h.maxHp,mana:60,inv:2,dead:false,sent:false,deadT:0,act:'',dir:Math.PI});
    h.actor.play('Idle',{restart:true});cam.yaw=Math.PI;cam.snap=true;G.mode='run';
}

/* ---------- экран өлшемі ---------- */
let RW=0,RH=0;
function resize(){if(EDU?.covering)return;const W=RW=innerWidth,H=RH=innerHeight;if(EDU&&!(W&&H))return;renderer.setSize(W,H,false);camera.aspect=W/H;camera.updateProjectionMatrix()}

/* ---------- сапа сатылары: 0 ең жоғары ---------- */
// pr: пиксель тығыздығы, sh: көлеңке неше кадрда бір, grass/dens: шөп, tree: толық ағаш, far: қашықтық
const DPR=devicePixelRatio||1;
const LEVELS=lowEnd?[
  {pr:1.5, sh:1,grass:24,dens:1, tree:20,far:95},
  {pr:1.3, sh:2,grass:20,dens:1, tree:16,far:86},
  {pr:1.15,sh:2,grass:18,dens:.7,tree:15,far:80},
  {pr:1,   sh:3,grass:16,dens:.5,tree:14,far:72},
  {pr:.9,  sh:4,grass:13,dens:.4,tree:12,far:62}]:[
  {pr:1.5, sh:1,grass:34,dens:1, tree:27,far:115},
  {pr:1.25,sh:2,grass:28,dens:1, tree:22,far:100},
  {pr:1,   sh:2,grass:22,dens:.8,tree:17,far:88},
  {pr:1,   sh:3,grass:17,dens:.5,tree:14,far:74},
  {pr:1,   sh:4,grass:12,dens:.35,tree:11,far:60},
  {pr:.85, sh:5,grass:10,dens:.3,tree:10,far:52}];
const BASE=LEVELS.length;if(EDU)LEVELS.push({pr:.7,sh:6,grass:8,dens:.2,tree:9,far:46},{pr:.5,sh:9,grass:0,dens:0,tree:8,far:40});   // мектептің ескі компьютерлері
// видеокартаның атына қарай бастапқы деңгей: әлсізі бірден жеңіл нұсқадан бастайды
export const GPU=(()=>{try{const g=renderer.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');return String(g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER))}catch(_){return ''}})();
const SOFT=/swiftshader|llvmpipe|basic render|software/i.test(GPU), WEAK=/intel|uhd|iris|hd graphics|vega|radeon\(tm\) graphics|mali|adreno [3-5]/i.test(GPU);
const KEY='batyr-gfx-v1';let pick='auto';try{pick=localStorage.getItem(KEY)||'auto'}catch(_){}
const START=()=>pick==='low'?BASE-2:pick==='high'?0:SOFT?LEVELS.length-1:lowEnd||WEAK?2:0;
window.GFX={get mode(){return pick},soft:SOFT,gpu:GPU,set(v){pick=v;try{localStorage.setItem(KEY,v)}catch(_){}setLevel(START())}};
let level=START(), shadowTick=0;
function setLevel(n){level=n;const q=LEVELS[n];setDetail(q);renderer.setPixelRatio(Math.min(DPR,q.pr));resize();renderer.shadowMap.needsUpdate=true}

// көрінбейтін жауды осы кадрда салмаймыз, алыстағысы көлеңке түсірмейді
const frustum=new THREE.Frustum(),pm=new THREE.Matrix4(),ball=new THREE.Sphere(),meshes=new WeakMap(),hidden=[];
function cullActor(a,size,shadowDist){
  const r=a.root,h=G.hero;if(!r.visible)return;
  const d=h?Math.hypot(r.position.x-h.x,r.position.z-h.z):0;
  ball.center.set(r.position.x,r.position.y+size*.5,r.position.z);ball.radius=size;
  if(d>12&&(Math.hypot(r.position.x-camera.position.x,r.position.z-camera.position.z)>LEVELS[level].far||!frustum.intersectsSphere(ball))){r.visible=false;hidden.push(r);return}
  let list=meshes.get(a);if(!list){list=[];r.traverse(o=>{if(o.isMesh&&o.castShadow)list.push(o)});meshes.set(a,list)}
  const cast=d<shadowDist;for(const m of list)m.castShadow=cast;
}
function render(){
  const h=G.hero;cullWorld(camera,h?h.x:cam.look.x,h?h.z:cam.look.z);
  if(G.level){
    frustum.setFromProjectionMatrix(pm.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const e of G.level.enemies)cullActor(e.actor,3*(e.k?.scale||1),lowEnd?4:8);
    if(G.boss)cullActor(G.boss.actor,14,35);
  }
  // әлсіз құрылғыда көлеңке сирек жаңарады
  const every=LEVELS[level].sh;renderer.shadowMap.autoUpdate=every===1;
  if(every>1&&(cam.snap||++shadowTick%every===0))renderer.shadowMap.needsUpdate=true;
  const undo=EDU&&h?clearHead(h.actor):null;
  renderer.render(scene,camera);undo?.();
  for(const r of hidden)r.visible=true;hidden.length=0;
}
addEventListener('resize',resize);

/* ---------- бетіндегі жазулар ---------- */
const layer=document.getElementById('fx'),texts=[],v=new THREE.Vector3();
FX.text=(x,y,z,s,cls='')=>{const el=document.createElement('b');el.className='dmg '+cls;el.textContent=s;layer.appendChild(el);texts.push({el,x,y,z,t:0})};
const barPool=[];
const hint=document.createElement('div');hint.className='gatehint';layer.appendChild(hint);
function project(x,y,z){v.set(x,y,z).project(camera);return v.z<1?[(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]:null}
function overlay(dt){
  G.coop?.draw();
  for(let i=texts.length-1;i>=0;i--){const t=texts[i];t.t+=dt;const p=project(t.x,t.y+t.t*1.4,t.z);
    if(t.t>.8){t.el.remove();texts.splice(i,1);continue}
    if(p){t.el.style.translate=p[0]+'px '+p[1]+'px';t.el.style.opacity=Math.min(1,(.8-t.t)*3)}else t.el.style.opacity=0}
  let n=0;
  if(G.level&&G.mode==='run')for(const e of G.level.enemies){
    if(e.state==='dead'||e.state==='hidden'||e.hp>=e.maxHp)continue;
    const p=project(e.x,e.k.scale*2.6,e.z);if(!p)continue;
    let bar=barPool[n];if(!bar){bar=document.createElement('div');bar.className='ebar';bar.innerHTML='<i></i>';layer.appendChild(bar);barPool.push(bar)}
    bar.style.display='';bar.style.translate=p[0]+'px '+p[1]+'px';bar.firstChild.style.width=(e.hp/e.maxHp*100)+'%';n++;
  }
  for(;n<barPool.length;n++)barPool[n].style.display='none';
  let msg='';
  if(G.level&&G.mode==='run'&&!G.level.arena&&!G.hero.dead&&G.hero.act!=='hello'){
    const left=G.level.enemies.filter(e=>e.group>0&&e.state!=='dead'&&e.group+5===G.level.gate).length;
    if(left&&-G.hero.z>G.level.gate-9)msg=T('Алдымен жауларды жең: {0}',left);
    else if(!G.boss.dead&&G.boss.state==='sleep')msg=T('{0}, {1} м',T(G.boss.name),Math.max(0,Math.round(G.boss.arena.s+G.hero.z)));
  }else if(G.mode==='run'&&G.boss&&G.boss.state==='open')msg=T('Қалқан сынды! Соқ!  {0} с',Math.ceil(G.boss.open));
  if(EDU&&waiting)msg=T('3D жүктелуде…');
  if(hint.textContent!==msg)hint.textContent=msg;
}

// жол жабық екенін көрсететін сиқырлы перде
function veil(){const c=document.createElement('canvas');c.width=128;c.height=64;const g=c.getContext('2d'),d=g.createImageData(128,64);
  for(let y=0;y<64;y++)for(let x=0;x<128;x++){const e=Math.min(1,Math.min(x,127-x)/26),v=255*e*Math.pow(y/63,1.4);d.data.set([v,v,v,255],(y*128+x)*4)}
  g.putImageData(d,0,0);return new THREE.CanvasTexture(c)}
const gate=new THREE.Mesh(new THREE.PlaneGeometry(20,3.2),new THREE.MeshBasicMaterial({color:0x9a60ff,alphaMap:veil(),transparent:true,opacity:.16,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending}));
gate.visible=false;scene.add(gate);
function updateGate(){
  const L=G.level;gate.visible=!!L&&!L.arena&&L.gate<321&&-G.hero.z>L.gate-20&&L.enemies.some(e=>e.group+5===L.gate&&e.state!=='dead');
  if(gate.visible){gate.position.set(pathX(L.gate),1.6,-L.gate-.6);gate.material.opacity=.12+Math.sin(G.t*4)*.04+(L.blocked>0?.2:0)}
}

/* ---------- цикл ---------- */
function step(dt){
  G.t+=dt;G.coop?.tick(dt);
  if(G.hero){
    if(FX.hitstop>0&&G.mode==='run'&&!G.coop){FX.hitstop-=dt;return}   // басылған батырма келесі кадрға дейін сақталады
    else if(G.mode==='run'||G.coop?.live()){G.lock=cam.lock;updateFight(G,FAT.slow(G,dt),G.t,cam.yaw)}
    else if(G.mode==='map')SCREENS.tick(dt);
    else if(EDU&&G.mode==='wait')return;
    else if(G.mode!=='hud'&&G.mode!=='pause'){idleFx(G,dt);G.hero.actor.update(dt);const b=G.boss,a=b.actor;if(a.anim)a.anim(dt,G.t,G.hero,b.dead?9:0);else a.update(dt);for(const e of G.level.enemies)if(!e.gone&&e.actor.root.visible)e.actor.update(dt)}
    if(EDU&&G.mode==='win'){ // камераға бұрылып қуанады
      const h=G.hero,r=h.actor.root.rotation;r.y=h.dir=angLerp(h.dir,cam.yaw+Math.PI,1-Math.exp(-7*dt));h.y=Math.max(0,h.y-6*dt);h.actor.root.position.y=h.y;
      if(G.winT<2.4&&(G.winT+=dt)>=2.4){cam.close=0;EDU.finish()}}
    if(G.events.length)G.coop?.wake();
    for(const e of G.events.splice(0)){if(G.mode!=='run')continue;if(e.type==='quiz')quiz();else if(e.type==='bossDead')bossDead();else if(e.type==='heroDead')heroDead()}
  }else if(demo){demo.actor.update(dt)}
  G.input.pressed={};
}
let last=0,avg=1/60,hold=3,slowT=0,fastT=0,patience=8,sinceUp=99,music=false;
const ears=SND.listener={x:0,z:0,yaw:0};SND.ambient(true);
function frame(dt,draw=true){
  step(dt);skinTime(G.t);updateCamera(dt,G);updateGate();updateParticles(dt);
  const h=G.hero;ears.x=h?h.x:cam.look.x;ears.z=h?h.z:cam.look.z;ears.yaw=cam.yaw;
  const war=!!(G.level&&G.level.arena)&&(G.mode==='run'||G.mode==='quiz');if(war!==music){music=war;SND.battle(war)}
  atmosphere(h?h.x:cam.look.x,h?h.z:cam.look.z,G.t,dt);FAT.mood(dt);
  if(draw&&!SCREENS.covered()){render();overlay(dt)}   // карта экранды толық жапса, көріністі салмаймыз
  UI.hud(G);if(EDU)guide();
}
// орташа кадр уақыты бойынша: баяу болса тез төмендейді, жылдам болса сақтықпен қайтады
function autoQuality(raw){
  if(EDU?.covering){hold=2;return}   // жабық тұрғанда кадр салынбайды, өлшеу жалған болады
  if(pick!=='auto'||!(raw>0&&raw<(EDU?1.6:.25)))return;   // бет жасырылып тұрған үзіліс есептелмейді
  avg+=(raw-avg)*(EDU?Math.min(.4,.04+raw*.6):.05);sinceUp+=raw;
  if(hold>0){hold-=raw;return}
  slowT=avg>.025?slowT+raw:0;fastT=avg<.0185?fastT+raw:0;
  if(slowT>1.5&&level<LEVELS.length-1){
    if(sinceUp<12)patience=Math.min(120,patience*3);   // көтерілу сәтсіз болса, келесіде ұзақ күтеді
    setLevel(EDU&&avg>.09?Math.min(LEVELS.length-1,level+2):level+1);hold=2;slowT=fastT=0;
  }else if(fastT>patience&&level>0){setLevel(level-1);sinceUp=0;hold=2;slowT=fastT=0}
}
function turn(ts){
  const raw=(ts-last)/1000||0;last=ts;
  autoQuality(raw);
  // баяу компьютерде ойын баяуламайды: бір кадрға бірнеше қадам есептеледі
  let left=Math.min(.14,raw);while(left>.034){step(.033);left-=.033}
  frame(left);
}
function loop(ts){turn(ts);requestAnimationFrame(loop)}

/* ---------- басқару ---------- */
const KEYS={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',Space:'jump',KeyJ:'attack',KeyK:'magic',KeyL:'dash',ShiftLeft:'dash'};
const SPELLS={KeyZ:'fire',KeyX:'heal',KeyC:'bolt',KeyV:'wind'};
addEventListener('keydown',e=>{if(G.mode!=='run')return;
  const num=/^Digit([0-9])$/.exec(e.code)?.[1];if(num){const b=document.querySelectorAll('.spells .spell')[(+num||10)-1];if(b&&!b.classList.contains('locked'))G.input.spell=b.classList[1].slice(2);return}
  const sp=SPELLS[e.code];if(sp){if(document.querySelector('.s-'+sp))G.input.spell=sp;return}const k=KEYS[e.code];if(!k)return;e.preventDefault();if(!e.repeat)G.input.pressed[k]=true;G.input[k]=true});
addEventListener('keyup',e=>{const k=KEYS[e.code];if(k)G.input[k]=false});
addEventListener('blur',clearInput);
bindCamera(G);   // тышқан, саусақ, Q/E, Tab — camera.js ішінде

function idle(){if(demo||EDU)return;demo=makeHero();const s=16;Object.assign(demo,{x:pathX(s),z:-s});demo.actor.root.position.set(demo.x,0,demo.z);demo.actor.root.rotation.y=.1;applyLook(demo.actor,PROFILE.data.look)}
function quit(){G.coop?.leave();teardown();made=want=tried='';idle();UI.showMenu()}

/* ---------- сабақ режимі: көрініс алдын ала құрылады, 3D істен шықса үнсіз қалмайды ---------- */
let made='',want='',tried='',broken='',waiting=false,lost=0,bad=0,slowest=0;
const sign=(s,n)=>[s,n,JSON.stringify(EDU.hero?.()||0)].join();
// батырма басылғанда бірден ашылады; оқушы конспект оқып отырғанда prepare() бәрін дайындап қояды
function start(s,n){
  renderer.domElement.style.display='';resize();const id=want=sign(s,n),key=THEMES[s].key;
  const go=()=>{if(want!==id||broken)return;if(made!==id)newGame(s,n);made=tried='';
    const h=G.hero;Object.assign(h,{act:'hello',t:0,dur:2.1,dir:0,inv:9});cam.yaw=Math.PI;cam.snap=true;cam.intro=2.3;cam.close=0;hold=3;slowest=0;
    h.actor.play('kid_wave');h.actor.update(0);G.mode='run';PROFILE.track('start',{subject:s,stage:n});UI.closeBattle()};
  if(LIB['kit_'+key])go();else{waiting=true;loadKit(key).then(()=>{waiting=false;go()}).catch(broke)}
}
function prepare(s,n){
  if(!EDU.covering||broken||lost||!THEMES[s])return;const id=want=sign(s,n);if(tried===id)return;tried=id;
  loadKit(THEMES[s].key).then(()=>{if(want!==id||!EDU.covering||broken)return;made='';newGame(s,n);made=id;return warm(id)}).catch(e=>console.error(e));   // қате болса, start() қайта құрып көреді
}
// шейдерлер мен суреттер бейнекартаға алдын ала барады: алғашқы кадр қатып қалмайды
async function warm(id){
  const L=G.level.enemies,ok=()=>made===id&&EDU.covering&&!lost;for(const e of L)scene.add(e.actor.root);
  renderer.domElement.style.display='none';   // жасырын кенепті браузер экранға шығармайды, бет күтіп қалмайды
  const all=[...scene.children],maps=new Set();scene.traverse(o=>{for(const m of [o.material].flat())if(m?.map?.image)maps.add(m.map)});for(const e of L)if(e.state==='hidden')scene.remove(e.actor.root);
  // бір-бірлеп: оқушы конспектіні сырғытып отырғанда бет қатпайды
  for(const o of all){renderer.compile(o,camera,scene);for(const p of renderer.info.programs)if(!warmed.has(p)){warmed.add(p);await drained();if(!ok())return;p.getUniforms()}}
  for(const m of maps)if(!warmed.has(m)){if(!ok())return;warmed.add(m);renderer.initTexture(m);await rest()}
  if(!ok())return;
  cam.yaw=Math.PI;cam.snap=true;updateCamera(0,G);renderer.setSize(128,128,false);for(const f of [0,Math.PI]){camera.rotation.y+=f;camera.updateMatrixWorld();render();await drained();if(!ok())return}
}
const warmed=new WeakSet();
// бейнекарта берілген жұмысын бітіргенше күтеміз, бірақ беттің ағынын тоқтатпаймыз
async function drained(){const gl=renderer.getContext(),f=gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE,0);if(!f)return;gl.flush();for(let i=0;i<150&&!lost&&gl.getSyncParameter(f,gl.SYNC_STATUS)!==gl.SIGNALED;i++)await rest(30);gl.deleteSync(f)}
const rest=(ms=0)=>new Promise(r=>setTimeout(r,ms));
// конспект ашық тұрған сабақ: edu.js әр ашқанда соңғы пәнді сақтайды; болмаса, бірінші пән
function guess(){
  let v={};try{v=JSON.parse(localStorage.getItem('zhol-practice:v1'))||{}}catch(_){}
  const s=THEMES[v.last]?v.last:Object.keys(BANK)[0];let n=0;while(n<4&&v.done?.[s+':'+n]!==undefined)n++;return [s,n];
}
function broke(why){
  if(broken)return;broken=String(why?.message||why);console.warn('3D:',broken);
  EDU.fail(broken);if(!EDU.covering)quit();
}
function lesson(ts){
  if(broken)return;requestAnimationFrame(lesson);
  if(lost){last=ts;if(!document.hidden&&ts-lost>5000)broke('context lost');return}
  if(EDU.covering){last=ts;hold=2;UI.hud(G);return}
  if(innerWidth!==RW||innerHeight!==RH)resize();
  slowest=level===LEVELS.length-1&&avg>.45&&G.mode==='run'&&!hold?slowest+Math.min(1,(ts-last)/1000):0;if(slowest>12)return broke('slow');   // 2 кадр/с-тан баяу: ойнау мүмкін емес
  try{turn(ts);bad=0}catch(e){console.error(e);if(++bad>4)broke(e)}
}
if(EDU){
  const cv=renderer.domElement;let bugs=0;
  renderer.debug.onShaderError=(gl,p,v,f)=>{if(gl.isContextLost())return;console.error('shader',gl.getShaderInfoLog(v)||gl.getShaderInfoLog(f)||gl.getProgramInfoLog(p));if(++bugs>2)broke('webgl shader')};
  cv.addEventListener('webglcontextlost',()=>{lost=performance.now();clearInput()});
  cv.addEventListener('webglcontextrestored',()=>{lost=0;made=tried='';hold=3;setLevel(level);if(/context/.test(broken)){broken='';EDU.ready(play);requestAnimationFrame(lesson)}});
  document.addEventListener('visibilitychange',()=>{hold=3;clearInput();if(lost)lost=performance.now()});
}
// батырдың алдындағы із: қай жаққа жүру керек
const steps=EDU&&(()=>{const g=new THREE.ShapeGeometry(new THREE.Shape([[-.55,-.34],[0,.06],[.55,-.34],[.55,-.06],[0,.36],[-.55,-.06]].map(p=>new THREE.Vector2(...p)))).rotateX(-Math.PI/2).rotateY(Math.PI);
  const m=new THREE.InstancedMesh(g,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.8,depthWrite:false,side:THREE.DoubleSide}),3);m.frustumCulled=false;m.visible=false;m.renderOrder=3;scene.add(m);return m})();
const one=new THREE.Object3D(),tone=new THREE.Color(),LIT=new THREE.Color(0xffffff);let seek=0;
function guide(){
  const h=G.hero,L=G.level;let t=null,bd=1e9;
  if(h?.actor.held)for(const w of h.actor.held)w.visible=G.mode!=='win'&&G.mode!=='quiz'&&!(h.act==='hello'&&h.t<1.5);   // сәлем бергенде, ойланғанда, қуанғанда қолы бос
  if(h&&L&&G.mode==='run'&&!L.arena&&!h.dead){for(const e of L.enemies)if(e.state!=='dead'&&e.state!=='hidden'){const d=Math.hypot(e.x-h.x,e.z-h.z);if(d<bd){bd=d;t=e}}}
  steps.visible=!!(h&&L)&&G.mode==='run'&&!L.arena&&!h.dead&&bd>5.5&&!(h.act==='hello'&&h.t<1.2);if(!steps.visible)return;
  const s=7-h.z,x=t&&bd<30?t.x:pathX(s),z=t&&bd<30?t.z:-s,to=Math.atan2(x-h.x,z-h.z);seek=angLerp(seek,to,.18);
  for(let i=0;i<3;i++){const d=1.9+i*1.05;one.position.set(h.x+Math.sin(seek)*d,.09,h.z+Math.cos(seek)*d);one.rotation.y=seek;one.scale.setScalar(.8+i*.08);one.updateMatrix();steps.setMatrixAt(i,one.matrix);steps.setColorAt(i,tone.setHex(0xffc23a).lerp(LIT,Math.max(0,Math.sin(G.t*5-i*.9))))}
  steps.instanceMatrix.needsUpdate=steps.instanceColor.needsUpdate=true;
}
const play=EDU&&{start,stop:quit,prepare};
const loading=document.getElementById('loading');
const panel={start:newGame,quit,LOOKS,sens:cam.sens,view:v=>{cam.view=v},spin:a=>{if(demo)demo.actor.root.rotation.y+=a},dress(look,arm){if(demo){applyLook(demo.actor,look);if(arm)setArm(demo.actor,arm)}}};
const expose=()=>{window.__game={G,step,frame,newGame,BOSSES,cam,renderer};window.__mk=makeBoss;if(EDU)window.__game.clearHead=clearHead;Object.assign(window.__game,{THREE,scene,camera,THEMES,setTheme,makeEnemy})};
if(EDU)(async()=>{ // бет ашық тұрып жүктеледі: әр бөліктен кейін ағынды босатамыз
  await rest();await loadModels(k=>EDU.progress?.(.6+k*.28));
  let k=0;for(const _ of worldParts()){EDU.progress?.(Math.min(.98,.88+ ++k*.007));await rest()}
  setLevel(level);UI.init(panel);loading.remove();expose();EDU.progress?.(1);EDU.ready(play);requestAnimationFrame(lesson);
  // ашық тұрған сабақтың жауы мен көрінісі бос уақытта дайындалады
  for(;!broken;await rest(700))prepare(...guess());
})().catch(broke);
else loadModels().then(()=>{
  buildWorld();setLevel(level);UI.init(panel);bindCoop({G,newGame,quiz,bossDead,nextStage,heroDead,retry,quit,clearInput,step});idle();UI.showMenu();loading.remove();requestAnimationFrame(loop);expose();
}).catch(e=>{loading.textContent=T('Жүктеу қатесі: {0}',e.message);console.error(e)});
