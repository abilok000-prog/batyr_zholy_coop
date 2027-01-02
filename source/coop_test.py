# бірге ойнауды тексеру: хост пен қонақ екі бетте, кадрлар кезектесіп жүреді.
#   python3 coop_test.py            — үш жолмен де (local, ws, room)
#   python3 coop_test.py ws         — біреуімен
# room — claude.ai-дің өзі емес, оның келісімшартын қайталайтын үлгі (атау ережесі, 4 КБ шегі, 30 Гц, «тек көру» құқығы: emit қабылданбайды)
import asyncio,os,subprocess,sys,time
from playwright.async_api import async_playwright
D=os.path.dirname(os.path.abspath(__file__)); FILE='file://'+D+'/game.html'; PORT=8099
ARGS=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
ROOM='''(()=>{const LAG=30,big=o=>new TextEncoder().encode(JSON.stringify(o)).length>4096,no=(code,m='')=>Promise.reject({code,message:m});
 const me=Math.random().toString(36).slice(2,14);window.__roomBad=[];
 const join=async name=>{if(!/^[a-z0-9][a-z0-9_.-]{0,47}$/.test(name)){__roomBad.push('name '+name);return no('invalid_argument')}
  await new Promise(r=>setTimeout(r,200));const ch=new BroadcastChannel('mock-'+name),all=new Map(),subs=new Set();let mine={},snap=Object.freeze([]),dirty=false,last=0,open=true,change=false;
  const rec=(peer,presence)=>Object.freeze({peer,by:null,isMe:peer===me,sameTab:peer===me,kind:'viewer',guest:false,presence:Object.freeze(presence),updatedAt:Date.now()});
  const put=(p,o)=>{all.set(p,rec(p,o));snap=Object.freeze([...all.values()]);change=true};put(me,{});
  const deep=o=>{if(o&&typeof o==='object'){Object.freeze(o);Object.values(o).forEach(deep)}return o};
  ch.onmessage=({data:d})=>setTimeout(()=>{if(!open)return;if(d.bye){all.delete(d.p);snap=Object.freeze([...all.values()]);change=true;return}const fresh=!all.has(d.p);put(d.p,deep(d.s));if(fresh)dirty=true},LAG);
  setInterval(()=>{if(!open)return;if(dirty){dirty=false;ch.postMessage({p:me,s:mine})}if(change){change=false;const c={peers:snap,joined:[],left:[],updated:[]};subs.forEach(f=>f(c))}},34);dirty=true;
  return Object.freeze({name,connected:()=>true,onConnection:f=>()=>{},peers:()=>snap,
   presence:async p=>{const n=JSON.parse(JSON.stringify({...mine,...p}));if(big(n)){__roomBad.push('4KB');return no('invalid_argument')}mine=n;put(me,n);dirty=true},
   emit:async()=>{__roomBad.push('emit');return no('not_permitted')},on:()=>()=>{},onPeers:f=>{subs.add(f);change=true;return()=>subs.delete(f)},
   leave:async()=>{open=false;ch.postMessage({p:me,bye:1});subs.clear()}})};
 window.claude={use:n=>new Promise(r=>setTimeout(r,300,n==='room'?Object.freeze({join}):null))}})()'''
STEP='([n,d])=>{for(let i=0;i<n;i++)__game.frame(1/30,false);if(d)__game.frame(1/30,true)}'
fails=[]
def ok(name,c,info=''):
  print(('  ok   ' if c else '  FAIL ')+name+(f'  {info}' if info!='' else ''),flush=True)
  if not c: fails.append(name)
class Duo:
  def __init__(s,*p): s.p=list(p)
  async def go(s,n,until=None,k=1):   # n кадр: әр бетте кезекпен бір қадам, арасында нақты 1/30 с
    for i in range(n):
      t=time.time()
      for p in s.p: await p.evaluate(STEP,[k,False])
      await asyncio.sleep(max(.001,1/30*k-(time.time()-t)))
      if until and i%3==0 and await until(): return True
    return False if until else None
async def run(kind,br):
  print('==',kind,flush=True); proc=None; url=FILE
  if kind=='ws':
    proc=subprocess.Popen(['node',D+'/server/server.js'],env={**os.environ,'PORT':str(PORT)},stdout=subprocess.PIPE); proc.stdout.readline(); url=f'http://localhost:{PORT}/'
  c=await br.new_context(viewport={'width':1366,'height':768}); errs=[]; P=[]
  await c.add_init_script("window.requestAnimationFrame=f=>0"+(";"+ROOM if kind=='room' else ''))
  if kind=='ws': await c.add_init_script("{const W=WebSocket;window.WebSocket=class extends W{constructor(u){super(u);window.__sock=this}}}")
  ext=[]; c.on('request',lambda r:ext.append(r.url) if not r.url.startswith(('file:','data:','blob:',f'http://localhost:{PORT}/')) else None)
  async def page(name):
    p=await c.new_page(); p.on('pageerror',lambda e:errs.append(name+': '+str(e))); p.on('console',lambda m:errs.append(name+': '+m.text) if m.type=='error' else None)
    await p.goto(url); await p.wait_for_function('window.__game',polling=50,timeout=90000)
    await p.evaluate("n=>{PROFILE.data.name=n;PROFILE.data.asked=true;PROFILE.data.look={coat:n==='Айдана'?'red':'blue'};UI.showMenu()}",name); await p.evaluate(STEP,[2,False]); return p
  H=await page('Айдана'); Q=await page('Бекзат'); d=Duo(H,Q); h=H.evaluate; q=Q.evaluate
  try:
    # --- топ
    if kind=='local': await H.evaluate(STEP,[1,True]); await H.screenshot(path=D+'/coop_menu.png')
    await H.get_by_text('Достармен ойнау').click(); await H.get_by_text('Топ құру',exact=True).click()
    await d.go(400,lambda:h("()=>!!document.querySelector('.coop-big')")); code=await h("()=>document.querySelector('.coop-big')?.textContent"); link=await h("()=>__coop.S.link.kind"); ok('топ ашылды',bool(code) and len(code)==4,f'{code} {link}')
    ok('байланыс түрі дұрыс',link==kind)
    await Q.get_by_text('Достармен ойнау').click()
    if kind=='local':   # жоқ код
      wrong='AAAA' if code!='AAAA' else 'BBBB'; await Q.locator('.coop-code').fill(wrong); await Q.get_by_text('Қосылу',exact=True).click(); await d.go(330,lambda:q("()=>!!document.querySelector('.coop-err')")); ok('қате код: хабар шықты',await q("()=>/табылмады/.test(document.querySelector('.coop-err')?.textContent||'')"))
    # кирилл әріппен терілсе де болады
    await Q.locator('.coop-code').fill(''.join({'A':'а','B':'в','C':'с','E':'е','H':'н','K':'к','M':'м','O':'о','P':'р','T':'т','X':'х','Y':'у'}[x] for x in code)); await Q.get_by_text('Қосылу',exact=True).click()
    await d.go(200,lambda:h("()=>document.querySelectorAll('.coop-person').length===2")); await d.go(12)
    ok('екеуі де тізімде',await h("()=>document.querySelectorAll('.coop-person').length")==2 and await q("()=>document.querySelectorAll('.coop-person').length")==2, await q("()=>[...document.querySelectorAll('.coop-person')].map(e=>e.textContent)"))
    if kind=='local':
      for p,n in ((H,'host'),(Q,'guest')): await p.evaluate(STEP,[1,True]); await p.wait_for_timeout(400); await p.screenshot(path=f'{D}/coop_lobby_{n}.png')
    await H.locator('.coop-sub',has_text='Физика').click(); await H.locator('.sheet .cta').click()
    await d.go(120,lambda:q("()=>__game.G.mode==='run'")); ok('қонақ ойынға кірді',await q("()=>__game.G.mode==='run'&&__game.G.subject==='Физика'"))
    await d.go(20); ok('бірін-бірі көреді',await h("()=>[...__coop.S.mates.values()].some(m=>m.actor&&m.on)") and await q("()=>[...__coop.S.mates.values()].some(m=>m.actor&&m.on)"))
    # --- мобтар: екеуі бірге алға шығады
    put="([s,o])=>{const G=__game.G,h=G.hero;h.x=Math.sin(s/24)*8+Math.sin(s/57)*3+o;h.z=-s;h.hp=h.maxHp;h.inv=0}"
    await h(put,[7,-1]); await q(put,[8,1.5])
    near="()=>__game.G.level.enemies.filter(e=>e.state!=='hidden'&&e.state!=='dead').length>1"
    await d.go(200,lambda:h(near)); await d.go(25)
    mobs="()=>__game.G.level.enemies.filter(e=>e.state!=='hidden'&&e.state!=='dead').map(e=>({id:e.id,x:e.x,z:e.z,hp:e.hp,max:e.maxHp,st:e.state}))"
    hist=[]
    for _ in range(15): await d.go(1); hist.append({e['id']:e for e in await h(mobs)})
    B={e['id']:e for e in await q(mobs)}; ids=set(hist[-1])&set(B)
    err=max((min(((x[i]['x']-B[i]['x'])**2+(x[i]['z']-B[i]['z'])**2)**.5 for x in hist if i in x) for i in ids),default=99)
    ok('қонақ сол мобтарды сол жерде көреді',len(ids)>1 and set(hist[-1])==set(B) and err<.35,f'{len(ids)} моб, айырма {err:.2f} м'); ok('екі ойыншыға моб күші x1.5',all(e['max']==51 for e in hist[-1].values()),[e['max'] for e in hist[-1].values()])
    # --- қонақ ұрады: зияны хостта; хосттың өз батыры соқпайды
    await h("()=>{__game.G.hero.inv=1e9}"); await q("()=>{__game.G.hero.inv=1e9}")
    snap="()=>[...__coop.S.byId.values()].filter(e=>e.group===15).reduce((n,e)=>n+Math.max(0,e.hp),0)"
    chase="""()=>{const G=__game.G,h=G.hero,l=G.level.enemies.filter(e=>!['hidden','dead','exit','spawn'].includes(e.state)).sort((a,b)=>Math.hypot(a.x-h.x,a.z-h.z)-Math.hypot(b.x-h.x,b.z-h.z)),e=l[0];G.input.attack=false;if(!e)return;const d=Math.hypot(e.x-h.x,e.z-h.z);if(d>3){h.x+=(e.x-h.x)/d*.3;h.z+=(e.z-h.z)/d*.3}G.input.attack=true}"""
    was=await h(snap)
    for _ in range(45): await q(chase); await d.go(1)
    now=await h(snap); ok('қонақтың соққысы хостта hp азайтты',now<was,f'{was} -> {now}')
    # --- скриншот: екеуі қатар
    for k in range(400):
      if await h("()=>__game.G.level.enemies.filter(e=>['chase','windup'].includes(e.state)).length>=2"): break
      await d.go(2)
    c0=await h("()=>{const G=__game.G,h=G.hero;return [h.x,h.z]}"); await q("([x,z])=>{const G=__game.G,h=G.hero;h.x=x+1.6;h.z=z-2.2;h.dir=0;__game.cam.yaw=0;__game.cam.snap=true}",c0); await h("()=>{__game.G.hero.hp=__game.G.hero.maxHp;__game.cam.yaw=Math.PI;__game.cam.snap=true}"); await q("()=>{const G=__game.G;G.input.attack=true}"); await d.go(14)
    for p,n in ((H,'host'),(Q,'guest')): await p.evaluate(STEP,[0,True]); await p.screenshot(path=f'{D}/coop_{kind}_{n}.png')
    await q("()=>{__game.G.input.attack=false}")
    # --- моб қонақты ұрады
    await q("()=>{const h=__game.G.hero;h.inv=0;h.hp=h.maxHp}"); await h("()=>{const h=__game.G.hero;h.x+=8;h.z+=16}")
    hit=await d.go(700,lambda:q("()=>__game.G.hero.hp<__game.G.hero.maxHp")); ok('моб қонақты ұрды (хост алыста)',hit,await q("()=>__game.G.hero.hp"))
    # --- қонақ бәрін өлтіреді: қақпа екеуінде де ашылады
    await q("()=>{__game.G.hero.inv=1e9}"); await h("()=>{__game.G.hero.inv=1e9;__game.G.power=9}"); await q("()=>{__game.G.power=9}")
    done="()=>__game.G.level.gate>20"
    for _ in range(700):
      await q(chase); await d.go(1)
      if await q(done) and await h(done): break
    ok('топ жеңілді, қақпа екеуінде ашық',await q(done) and await h(done),[await h("()=>__game.G.stats.kills"),await q("()=>__game.G.stats.kills")]); await q("()=>{__game.G.input.attack=false}")
    # --- кідіріс: хостта баптау ашық, әлем жүреді
    await h("()=>SCREENS.settings()"); t0=await h("()=>[__game.G.mode,__game.G.level.clock]"); await d.go(10); t1=await h("()=>[__game.G.mode,__game.G.level.clock]"); ok('хосттың кідірісі әлемді тоқтатпайды',t0[0]=='pause' and t1[1]>t0[1]); await h("()=>{UI.kit.clear();__game.G.mode='run'}")
    # --- жалмауыз: алаңға тек қонақ кіреді, хост та сонда болады
    clean="()=>{const G=__game.G;for(const e of G.level.enemies)if(e.group>0&&e.group<52&&e.state!=='dead'){e.hp=0;e.state='dead';e.t=9}G.power=0;__game.G.hero.inv=1e9}"
    await h(clean); await d.go(10); ok('өлген мобтар қонақта да өлді',await q("()=>__game.G.level.enemies.every(e=>e.group>52||e.state==='dead')"))
    await q(put,[42,0]); await d.go(60,lambda:h("()=>!!__game.G.level.arena")); await d.go(10)
    ok('шайқас екеуінде де басталды',await h("()=>!!__game.G.level.arena") and await q("()=>!!__game.G.level.arena&&__game.G.boss.state==='shield'"),[await h("()=>__game.G.boss.maxHp"),await q("()=>__game.G.boss.maxHp")])
    ok('хост алаңға кірді',await h("()=>{const G=__game.G,A=G.level.arena;return Math.hypot(G.hero.x-A.x,G.hero.z-A.z)<=A.r+.5}"))
    track={'d':0,'pose':set(),'warn':0}; hp0=[]
    async def quiz():
      x=await q("()=>{const b=__game.G.boss;return [b.x,b.z,b.actor.cur.getClip().name,b.actor.cur.time,__game.G.level.zones.length]}"); hp0.append((x[0],x[1])); track['pose'].add(x[2]); track['warn']=max(track['warn'],x[4])
      return await q("()=>__game.G.mode==='quiz'") and await h("()=>__game.G.mode==='quiz'")
    async def toQuiz():
      for _ in range(1500):
        await d.go(1)
        if await quiz(): return True
      return False
    ok('сұрақ екеуінде де ашылды',await toQuiz()); ok('қонақта жалмауыз қозғалады, қауіп белгісі шығады',len(track['pose'])>4 and max(a[0] for a in hp0)-min(a[0] for a in hp0)>1 and track['warn']>0,f"{len(track['pose'])} клип, белгі {track['warn']}")
    same=await h("()=>document.querySelector('.panel .q').textContent")==await q("()=>document.querySelector('.panel .q').textContent") and await h("()=>[...document.querySelectorAll('.answer span')].map(e=>e.textContent).join()")==await q("()=>[...document.querySelectorAll('.answer span')].map(e=>e.textContent).join()"); ok('сұрақ пен жауаптар бірдей',same)
    ans="ok=>{const p=document.querySelector('.panel .q').textContent,raw=BANK[__game.G.subject].find(r=>r.split('|')[0]===p).split('|')[1];[...document.querySelectorAll('.answer')].find(b=>(b.querySelector('span').textContent===raw)===ok).click()}"
    await h("()=>{const h=__game.G.hero;h.hp=h.maxHp}"); await d.go(5); await h(ans,False); await H.wait_for_timeout(1000); await d.go(10); ok('бір жауаптан кейін әлі күтеді',await h("()=>__game.G.mode")=='quiz' and await q("()=>__game.G.mode")=='quiz',await h("()=>document.querySelector('.coop-note').textContent"))
    if kind=='local':
      for p,n in ((H,'host'),(Q,'guest')): await p.evaluate(STEP,[0,True]); await p.screenshot(path=f'{D}/coop_quiz_{n}.png')
    await q(ans,True); await Q.wait_for_timeout(700); await d.go(40,lambda:q("()=>__game.G.boss.state==='open'&&__game.G.mode==='run'")); r=[await h("()=>[__game.G.mode,__game.G.boss.state,__game.G.hero.hp,__game.G.hero.maxHp]"),await q("()=>[__game.G.mode,__game.G.boss.state]")]
    ok('қонақтың дұрыс жауабы қалқанды сындырды',r[0][:2]==['run','open'] and r[1]==['run','open'],r); ok('қате жауап берген 15% hp жоғалтты',r[0][2]==85)
    # қонақ жалмауызды ұрады
    b0=await h("()=>__game.G.boss.hp"); hitb="()=>{const G=__game.G,b=G.boss,h=G.hero;G.input.attack=b.state==='open'&&!b.dead;const d=Math.hypot(b.x-h.x,b.z-h.z);if(d>5){h.x+=(b.x-h.x)/d*.4;h.z+=(b.z-h.z)/d*.4}}"
    for _ in range(45): await q(hitb); await d.go(1)
    b1=await h("()=>__game.G.boss.hp"); await q("()=>{__game.G.input.attack=false}"); await d.go(8); ok('қонақ жалмауызға зиян тигізді',b1<b0,f'{b0} -> {b1}, қонақта {await q("()=>__game.G.boss.hp")}')
    if kind=='local':
      for p,n in ((H,'host'),(Q,'guest')): await p.evaluate(STEP,[0,True]); await p.screenshot(path=f'{D}/coop_boss_{n}.png')
    # --- өлім мен қайту
    await q("()=>{const G=__game.G;G.hero.hp=0;G.hero.dead=true;G.hero.deadT=0;G.hero.actor.play('Death_A',{once:true})}"); await d.go(20); ok('хост қонақтың құлағанын көрді',await h("()=>[...__coop.S.mates.values()].some(m=>m.dead)"),await q("()=>document.querySelector('.coop-note').textContent"))
    async def up():
      if await h("()=>__game.G.mode==='quiz'") : await answer(True)
      return await q("()=>!__game.G.hero.dead")
    async def answer(v):
      for f in (h,q):
        if await f("()=>__game.G.mode==='quiz'&&!!document.querySelector('.answer:not(:disabled)')"): await f(ans,v)
      await H.wait_for_timeout(950)
    alive=await d.go(500,up); r=await q("()=>{const h=__game.G.hero,m=[...__coop.S.mates.values()][0];return [h.hp,h.maxHp,Math.hypot(h.x-m.x,h.z-m.z)]}"); ok('қонақ досының қасында 50% hp-мен тұрды',alive and r[0]<=r[1]*.5+1 and r[2]<6,r)
    # --- екеуі де өледі: хост қайта бастайды (сұрақ ашық тұрса, алдымен соған жауап береді: әлем ол кезде тұрады)
    for f in (h,q): await f("()=>{const G=__game.G;G.hero.hp=0;G.hero.dead=true;G.hero.deadT=0;G.hero.actor.play('Death_A',{once:true})}")
    async def fell():
      if await h("()=>__game.G.mode==='quiz'"): await d.go(8); await answer(True)
      return await q("()=>__game.G.mode==='lose'")
    lost=await d.go(240,fell); ok('бәрі өлсе — жеңіліс екеуінде де',lost and await h("()=>__game.G.mode==='lose'"),[await h("()=>__game.G.mode"),await q("()=>__game.G.mode"),await q("()=>document.querySelector('.coop-hold')?.textContent")])
    if lost:
      await H.locator('.result .cta').first.click(); await d.go(40,lambda:q("()=>__game.G.mode==='run'")); await d.go(8); ok('қонақ хосттың соңынан қайта бастады',await q("()=>{const G=__game.G;return G.mode==='run'&&!G.hero.dead&&G.boss.state==='sleep'&&G.boss.index===0}"))
    # --- байланыс қысқа үзіледі (тек ws): қонақ сол орнына өзі қайта қосылады
    if kind=='ws':
      me=await q("()=>{const m=__coop.S.link.me;__sock.close();return m}"); await d.go(5); down=await q("()=>!__coop.S.link.ready()"); await d.go(150,lambda:q("()=>!!__coop.S&&__coop.S.link.ready()")); await d.go(20)
      ok('байланыс үзіліп, қайта қосылды',down and await q("m=>__coop.S.link.ready()&&__coop.S.link.me===m&&__game.G.mode==='run'",me) and await h("()=>[...__coop.S.mates.values()].length===1&&[...__coop.S.mates.values()][0].fresh"))
    # --- жалмауызды жеңу: екеуінде де өледі, сый әркімде
    for f in (h,q): await f("()=>{__game.G.hero.inv=1e9}"); await f("()=>{__game.G.power=6}")
    await q(put,[42,0]); await d.go(60,lambda:h("()=>!!__game.G.level.arena"))
    won=False
    for _ in range(4000):
      if await h("()=>__game.G.mode==='quiz'"): await d.go(8); await answer(True)
      await h(hitb); await q(hitb); await d.go(1)
      if await h("()=>__game.G.mode==='reward'") and await q("()=>__game.G.mode==='reward'"): won=True; break
    ok('жалмауыз екеуінде де өлді, сый екеуінде де',won,[await h("()=>__game.G.mode"),await q("()=>__game.G.mode")])
    await q("()=>{__game.G.input.attack=false;document.querySelectorAll('.award-ok').forEach(b=>b.click());document.querySelector('.c-power').click()}"); await d.go(15); ok('қонақ хостты күтеді',await q("()=>__game.G.mode==='reward'&&__game.G.bossIndex===0"),await q("()=>document.querySelector('.coop-note').textContent"))
    await h("()=>{__game.G.input.attack=false;document.querySelectorAll('.award-ok').forEach(b=>b.click());document.querySelector('.c-hp').click()}"); await d.go(30); ok('екеуі де картада',[await h("()=>__game.G.mode"),await q("()=>__game.G.mode")]==['map','map'])
    await d.go(200,lambda:q("()=>__game.G.mode==='run'")); await d.go(10); ok('келесі кезең екеуінде де',[await h("()=>[__game.G.mode,__game.G.bossIndex]"),await q("()=>[__game.G.mode,__game.G.bossIndex]")]==[['run',1],['run',1]])
    # --- үшінші ойыншы жүріп жатқан ойынға қосылады
    if kind!='room':
      T=await page('Сара'); await T.get_by_text('Достармен ойнау').click(); await T.locator('.coop-code').fill(code); await T.get_by_text('Қосылу',exact=True).click(); d3=Duo(H,Q,T)
      inn=await d3.go(150,lambda:T.evaluate("()=>__game.G.mode==='run'")); await d3.go(20); ok('үшінші ойыншы ойын ортасында қосылды',inn and await T.evaluate("()=>__game.G.bossIndex===1&&[...__coop.S.mates.values()].filter(m=>m.actor).length===2")and await q("()=>[...__coop.S.mates.values()].filter(m=>m.actor).length===2"))
      ok('оған өлген мобтар көрінбейді',await T.evaluate("()=>__game.G.level.enemies.every(e=>e.group>61||e.state==='dead')")); await T.close(); await d.go(20); ok('кетіп қалған ойыншы жойылды',await d.go(300,lambda:q("()=>[...__coop.S.mates.values()].length===1")))
    # --- әр жалмауыз: қонақтағы көшірмесі хосттікімен бірге жүреді
    for i in range(1,5):
      await h("i=>{const G=__game.G;__coop.S.stage=i;UI.kit.clear();__game.newGame('Физика',i);G.hero.inv=1e9}",i); await d.go(60,lambda:q(f"()=>__game.G.bossIndex==={i}&&__game.G.mode==='run'")); await q("()=>{__game.G.hero.inv=1e9}"); A=[52,112,172,232,300][i]
      await h("a=>{for(const e of __game.G.level.enemies)if(e.group>0&&e.group<a){e.state='dead';e.t=9}}",A); await h(put,[A-13,-1]); await q(put,[A-13,1]); await d.go(4); poses=set(); own=set(); far=0; n=0
      for _ in range(560):
        await d.go(1); a=await h("()=>{const b=__game.G.boss;const c=b.actor;return [b.x,b.z,__game.G.mode,c.cur?.getClip().name||(c.necks?Math.round(c.necks[3].pos.y*2)+'':'')]}"); b=await q("()=>{const b=__game.G.boss,a=b.actor;return [b.x,b.z,a.cur?.getClip().name||(b.actor.necks?Math.round(a.necks[3].pos.y*2)+'':''),b.state,Number.isFinite(b.x+b.z+b.y+b.hp)]}"); poses.add(b[2]); own.add(a[3]); dd=((a[0]-b[0])**2+(a[1]-b[1])**2)**.5; far+=dd>6; n+=1
        if a[2]=='quiz' and n>120: break
      if kind=='local':
        await d.go(3)
        for p,nm in ((H,'host'),(Q,'guest')): await p.evaluate(STEP,[0,True]); await p.screenshot(path=f'{D}/coop_b{i}_{nm}.png')
      if await h("()=>__game.G.mode==='quiz'"): await d.go(8); await answer(True); await d.go(60)
      st=[await h("()=>__game.G.boss.state"),await q("()=>__game.G.boss.state")]; ok(f'жалмауыз {i}: көшірмесі бірге жүреді',far/n<.12 and len(poses)>=len(own)*.7 and len(poses)>2 and st[0]==st[1] and b[4],f'қонақта {len(poses)} қалып, хостта {len(own)}, алшақ {far}/{n}, {st}')
    # --- жеңіс
    await h("()=>{const b=__game.G.boss;b.state='open';b.open=8;b.winDmg=0;b.hp=1;b.y=0;b.gone=false;__hb(__game.G,9,true)}")
    w=await d.go(260,lambda:q("()=>__game.G.mode==='win'")); ok('жеңіс екеуінде де',w and await h("()=>__game.G.mode==='win'"),[await h("()=>__game.G.mode"),await q("()=>__game.G.mode")])
    # --- хост шығады
    await h("()=>{document.querySelectorAll('.award-ok').forEach(b=>b.click());UI.kit.clear();__game.newGame('Физика',0)}"); await d.go(60,lambda:q("()=>__game.G.mode==='run'"))
    await h("()=>UI.kit.api.quit()"); await d.go(30); ok('хост шықты: хабар, мәзірге қайту',await q("()=>__game.G.mode==='menu'&&!__game.G.coop&&/Хост шықты/.test(document.querySelector('.coop-err')?.textContent||'')"),await q("()=>document.querySelector('.coop-err')?.textContent"))
    if kind=='local': await Q.evaluate(STEP,[1,True]); await Q.wait_for_timeout(400); await Q.screenshot(path=D+'/coop_left.png')
    ok('жалғыз ойын қайта таза',await h("()=>{__game.newGame('Физика');for(let i=0;i<60;i++)__game.frame(1/30,false);return !__game.G.coop&&__game.G.mode==='run'&&__game.G.level.enemies.every(e=>e.maxHp===e.k.hp)}"))
    if kind=='room': ok('room шектері сақталды',not await h('()=>__roomBad.length') and not await q('()=>__roomBad.length'),await h('()=>__roomBad.slice(0,3)'))
  finally:
    ok('бетте қате жоқ',not errs,errs[:4]); ok('бөтен сұраныс жоқ',not ext,ext[:3])
    await c.close()
    if proc: proc.kill()
async def main():
  async with async_playwright() as p:
    for k in sys.argv[1:] or ['local','ws','room']:
      b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=ARGS)
      try: await run(k,b)
      except Exception as e: import traceback; traceback.print_exc(); fails.append(k+': '+str(e)[:200])
      await b.close()
  print('БӘРІ ДҰРЫС' if not fails else 'ҚАТЕ: '+'; '.join(fails)); sys.exit(bool(fails))
asyncio.run(main())
