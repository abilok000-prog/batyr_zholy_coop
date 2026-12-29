// Сабақ режимін басынан аяғына дейін тексереді (python3 build.py edu кейін): node lesson_test.cjs
// 5 сабақ × 5 пән, екі оқушы: бәрін біледі / 40% қателеседі
const {chromium}=require('playwright'),path=require('path');
const URL_='file://'+path.join(__dirname,'lesson.html');
const ARGS=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
const BOT=async(cfg)=>{const g=__game,G=g.G,out={asked:[],rests:0,wrong:0,kills:0};
 const vis=s=>[...document.querySelectorAll('#edu '+s)];
 const start=vis('.e-actions .e-main')[0];if(!start||start.disabled)return {err:'start disabled'};
 const facts=vis('.e-fact b').map(x=>x.textContent);start.click();
 for(let i=0;G.mode!=='run'&&i<200;i++)await new Promise(r=>setTimeout(r,50));   // пәннің жаулары жүктелгенше
 if(G.hero.actor.root.children[0].getObjectByName('lids')===undefined||g.scene.getObjectByName('arm_rifle'))return {err:'hero'};
 if(G.bossIndex!==cfg.lesson-1)return {err:'stage '+G.bossIndex};
 let steps=0,last='',stuck=0;out.enemies=G.level.enemies.length;
 for(let f=0;f<30*900;f++){
  if(G.mode==='win'){for(let k=0;k<100&&!EDU.covering;k++)g.step(1/30);break}   // алдымен қуаныш, сосын қорытынды
  if(G.mode==='quiz'){const q=vis('.e-q')[0].textContent,raw=BANK[G.subject].find(r=>r.split('|')[0]===q);if(!raw)return {err:'no q '+q};
    const right=raw.split('|')[1],ok=Math.random()<cfg.acc,bs=vis('.e-answer');(bs.find(b=>(b.querySelector('span').textContent===right)===ok)).click();
    out.asked.push(BANK[G.subject].indexOf(raw)+(ok?'':'x'));if(!ok)out.wrong++;
    if(!vis('.e-why span')[0].textContent)return {err:'no why'};
    vis('.e-why .e-main')[0].click();if(G.mode==='quiz')return {err:'quiz stuck'};continue}
  if(G.mode==='rest'){out.rests++;vis('.e-ask>.e-main')[0].click();if(G.mode!=='run')return {err:'rest stuck'};g.step(1/30);continue}
  const h=G.hero,L=G.level,b=G.boss,i=G.input;i.left=i.right=i.up=i.down=i.attack=false;g.cam.yaw=Math.PI;
  let t=null,bd=1e9;for(const e of L.enemies)if(e.state!=='dead'&&e.state!=='hidden'){const d=Math.hypot(e.x-h.x,e.z-h.z);if(d<bd){bd=d;t=e}}
  if(L.arena&&!b.dead)t=b;
  const go=(x,z)=>{const dx=x-h.x,dz=z-h.z;if(Math.abs(dx)>.4)i[dx>0?'right':'left']=true;if(Math.abs(dz)>.4)i[dz<0?'up':'down']=true};
  if(t&&Math.hypot(t.x-h.x,t.z-h.z)<22){const d=Math.hypot(t.x-h.x,t.z-h.z),reach=t===b?b.radius+1.8:1.9;if(d>reach)go(t.x,t.z);i.attack=d<reach}
  else{const s=-h.z+6;go(Math.sin(s/24)*8+Math.sin(s/57)*3,-s)}
  const key=[Math.round(h.x/2),Math.round(h.z/2),Math.round(b.hp),L.enemies.reduce((a,e)=>a+e.hp,0)].join();
  if(key===last)stuck++;else{stuck=0;last=key}
  if(stuck>1200)return {err:'stuck',x:h.x,z:h.z,boss:b.state,hp:b.hp,gate:L.gate,en:L.enemies.filter(e=>e.state!=='dead'&&Math.abs(e.z-h.z)<40).map(e=>[e.kind,e.state,e.group,e.wave,+e.x.toFixed(1),+e.z.toFixed(1),e.hp]),out};
  g.step(1/30);steps++}
 out.sec=Math.round(steps/30);out.mode=G.mode;out.score=vis('.e-score b').map(x=>x.textContent).join(' ');out.title=vis('h1')[0]?.textContent;out.bad=vis('.e-fact').length;
 out.saved=localStorage.getItem('zhol-practice:v1');vis('.e-actions .e-main')[0].click();out.after=vis('h1')[0].textContent+' | '+G.mode;return out};
const SUB=['Физика','Қазақстан тарихы','Информатика','Биология','Құқық негіздері'];
async function one(n,acc){
  const b=await chromium.launch({args:ARGS}),pg=await b.newPage({viewport:{width:320,height:180}}),errs=[];
  pg.on('pageerror',e=>errs.push(String(e)));pg.on('console',m=>m.type()==='error'&&errs.push(m.text()));
  await pg.addInitScript(()=>{window.requestAnimationFrame=()=>0;try{localStorage.setItem('zhol-hero:v1','{"v":1,"girl":'+(Math.random()<.5)+',"outfit":"coat","name":""}')}catch(_){}});
  await pg.goto(URL_+`?subject=${encodeURIComponent(SUB[n-1])}&lesson=${n}`);await pg.waitForFunction('window.__game',null,{timeout:90000,polling:200});
  const r=await pg.evaluate(BOT,{lesson:n,acc});console.log(n,acc,JSON.stringify(r),'errs',errs.slice(0,3));await b.close();
  return !r.err&&r.mode==='win'&&!errs.length;
}
(async()=>{const jobs=[];for(let n=1;n<=5;n++)for(const a of [1,.6])jobs.push([n,a]);let bad=0;
  await Promise.all([0,1,2,3].map(async()=>{while(jobs.length){const j=jobs.shift();try{if(!await one(...j))bad++}catch(e){bad++;console.log(j,String(e).slice(0,300))}}}));
  console.log(bad?'ҚАТЕ: '+bad:'БӘРІ ДҰРЫС');process.exit(bad?1:0)})();
