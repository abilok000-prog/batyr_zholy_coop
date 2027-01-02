# бот ойынды басынан аяғына дейін өтеді.
#   python3 bot.py                 — қылыш, екі бот (дәл, әлсіз)
#   python3 bot.py rifle,tesla     — осы қарулар (G.arm алмастырылады), әрқайсысы бөлек браузерде қатар
#   python3 bot.py all 1           — он екісі де, тек дәл бот; all .7 — тек әлсіз бот
import asyncio,os,sys
from playwright.async_api import async_playwright
BOT='''async(cfg)=>{const g=__game,G=g.G;g.newGame('Математика');G.arm=cfg.arm;UI.closeBattle();
 const A=__arms[cfg.arm],R=A.far?Math.min(A.range-1.5,cfg.arm==='voice'||cfg.arm==='quill'||cfg.arm==='earth'||cfg.arm==='vine'?5:7):0;   // қашықтан соғатын қару арақашықтық сақтайды
 let quiz=0,deaths=0,stuck=0,last='',maxStuck=0,attacks=new Set(),lost=0,ph=100,spells=0,peak=0,ms=0,msMax=0,steps=0,nan=0,dodgeT=0,perBoss=[0,0,0,0,0],press=0,shield=0,plans=0,was=null;
 for(let f=0;f<30*1500;f++){
  if(G.mode==='win')break;
  if(G.mode==='quiz'){quiz++;const bs=[...document.querySelectorAll('.answers button')],q=document.querySelector('.panel').textContent;
    const raw=BANK[G.subject].find(r=>q.includes(r.split('|')[0])),right=raw&&raw.split('|')[1];const ok=Math.random()<cfg.acc;
    const el=bs.find(b=>{const s=b.textContent.replace(/^\\d/,'').trim();return ok?s===right:s!==right})||bs[0];el.click();
    for(let w=0;w<60&&G.mode==='quiz';w++)await new Promise(r=>setTimeout(r,50));if(G.mode==='quiz')return {err:'quiz stuck'};continue}
  if(G.mode==='reward'){document.querySelector('.card').click();g.step(1/30);continue}
  if(G.mode==='lose'){perBoss[G.bossIndex]++;if(++deaths>12)break;document.querySelector('.cta').click();g.step(1/30);continue}
  const h=G.hero,L=G.level,b=G.boss,i=G.input;i.left=i.right=i.up=i.down=i.attack=false;
  // камера бағытына тәуелсіз: yaw=PI деп аламыз
  g.cam.yaw=Math.PI;
  let t=null,bd=1e9;for(const e of L.enemies)if(e.state!=='dead'&&e.state!=='hidden'){const d=Math.hypot(e.x-h.x,e.z-h.z);if(d<bd){bd=d;t=e}}
  if(L.arena&&!b.dead)t=b;
  const go=(x,z)=>{const dx=x-h.x,dz=z-h.z;if(Math.abs(dx)>.4)i[dx>0?'right':'left']=true;if(Math.abs(dz)>.4)i[dz<0?'up':'down']=true};
  if(t&&Math.hypot(t.x-h.x,t.z-h.z)<22){const d=Math.hypot(t.x-h.x,t.z-h.z),reach=R?R+(t===b?b.radius*.6:0):t===b?b.radius+1.8:1.9;
    if(d>reach)go(t.x,t.z);
    i.attack=d<(R?A.range+t.radius:reach);
    // қауіп басылғанша соқпайды: белгі ішінде тұрса, қашады
    if(h.mana>50&&f%45===0){const k=G.bossIndex;i.spell=k>0&&h.hp<h.maxHp*.5?'heal':['fire',k>1?'bolt':'fire',k>2&&h.mana>=60?'wind':'fire'][spells++%3];i.pressed.magic=true}}
  else{const s=-h.z+6;go(Math.sin(s/24)*8+Math.sin(s/57)*3,-s)}
  if(cfg.dodge&&f%3===0){const z=L.zones.find(z=>z.delay-z.t<.3&&Math.hypot(z.x-h.x,z.z-h.z)<z.r+.5);if(z){i.pressed.dash=true;i.left=i.right=i.up=i.down=false;go(h.x+(h.x-z.x||1)*3,h.z+(h.z-z.z)*3)}
    if(L.waves.some(w=>{const d=Math.hypot(h.x-w.x,h.z-w.z)-w.r;return d>0&&d<1.6}))i.pressed.jump=true}
  if(b.plan)attacks.add(b.index+':'+b.actor.name);
  if(L.arena&&!b.dead&&b.state!=='sleep'){press+=Math.hypot(b.x-h.x,b.z-h.z)-b.radius<4.5?1:0;shield++;if(b.plan&&b.plan!==was&&!/broken|stagger|intro|phase2|flip|fade|guardback/.test(b.plan.name)&&b.state==='shield')plans++;was=b.plan}
  if(h.hp<ph)lost+=ph-h.hp;ph=h.hp;
  const key=[G.bossIndex,Math.round(h.x/2),Math.round(h.z/2),L.enemies.length,Math.round(b.hp),L.enemies.reduce((a,e)=>a+e.hp,0)].join();
  if(key===last){if(++stuck>maxStuck)maxStuck=stuck}else{stuck=0;last=key}
  if(stuck>30*40)return {err:'stuck',x:h.x,z:h.z,gate:L.gate,mode:G.mode,boss:b.state,bi:G.bossIndex,en:L.enemies.filter(e=>Math.abs(e.z-h.z)<20).map(e=>[e.kind,e.state,e.x|0,e.z|0])};
  const t0=performance.now();g.step(1/30);const t1=performance.now()-t0;ms+=t1;steps++;if(t1>msMax)msMax=t1;
  const ps=window.__phys&&__phys();if(ps)peak=Math.max(peak,ps.awake);
  if(!Number.isFinite(h.x+h.z+h.y+h.hp+b.x+b.z+b.hp+b.vf+b.vs)||L.enemies.some(e=>!Number.isFinite(e.x+e.z+e.y+e.hp)))nan++;
 }
 return {mode:G.mode,boss:G.bossIndex,kills:G.stats.kills,deaths,perBoss:perBoss.join(''),quiz,sec:Math.round(steps/30),lost:Math.round(lost),near:Math.round(press/shield*100),perQuiz:+(plans/quiz).toFixed(1),stuck:Math.round(maxStuck/30),attacks:attacks.size,peak,ms:+(ms/steps).toFixed(3),msMax:+msMax.toFixed(1),nan}}'''
ARMS='sabre,spear,rifle,tesla,poison,vine,earth,blade,stars,quill,voice,gavel'.split(',')
URL='file://'+os.path.dirname(os.path.abspath(__file__))+'/game.html'
async def one(p,sem,arm,acc):
  async with sem:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=await b.new_page(viewport={'width':320,'height':180}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.add_init_script("window.requestAnimationFrame=f=>0")
    await pg.goto(URL); await pg.wait_for_function('window.__game',polling=50,timeout=90000)
    r=await pg.evaluate(BOT,{'arm':arm,'acc':acc,'dodge':acc==1})
    if 'err' in r: print(arm,acc,r,errs[:3],flush=True)
    else: print(f"{arm:7}acc {acc:<4}{r['mode']:5}boss {r['boss']} kills {r['kills']} deaths {r['deaths']:2} [{r['perBoss']}] quiz {r['quiz']:2} sec {r['sec']:4} lost {r['lost']:5} near% {r['near']:3} atk/quiz {r['perQuiz']} stuck {r['stuck']} kinds {r['attacks']} peak {r['peak']} ms {r['ms']}/{r['msMax']} nan {r['nan']} errs {errs[:3]}",flush=True)
    await b.close()
async def main():
  a=sys.argv[1] if len(sys.argv)>1 else 'sabre'; arms=ARMS if a=='all' else a.split(',')
  accs=[float(sys.argv[2])] if len(sys.argv)>2 else [1,.7]; sem=asyncio.Semaphore(4)
  async with async_playwright() as p: await asyncio.gather(*[one(p,sem,x,1 if q==1 else q) for x in arms for q in accs])
asyncio.run(main())
