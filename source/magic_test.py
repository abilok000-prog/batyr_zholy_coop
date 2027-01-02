# алты сиқырды тексеру: топқа, жалмауызға (қалқан / ашық), ghost және камерадан кадрлар (shots/).
#   python3 magic_test.py                 — бәрі
#   python3 magic_test.py drain,hole      — тек осылар
# Тек тест үшін жаулар қолмен қойылады (ойын кодында мұндай жоқ).
import asyncio,json,os,sys
from playwright.async_api import async_playwright
HERE=os.path.dirname(os.path.abspath(__file__))
SHOTS=HERE+'/shots'
IDS=['drain','ice','chains','hole','spirits','meteor']
# кастан кейін қай сәттерде кадр түсіреміз (с)
TIMES={'drain':[.65,1.25],'ice':[.4,1.3],'chains':[.55,2.2],'hole':[1.3,2.3],'spirits':[1.0,2.6],'meteor':[.78,1.4]}
SETUP='''async()=>{
 window.MT={
  // кадр салынбаса, зиян сандары ескірмейді: оларды қолмен өшіреміз
  step(n){for(let i=0;i<n;i++){__game.frame(1/30,false);for(const e of document.querySelectorAll('#fx .dmg')){e.dataset.age=+(e.dataset.age||0)+1;if(e.dataset.age>22)e.remove()}}},
  draw(){__game.frame(1/30,true);return __game.renderer.info.render.calls},
  // топ: батырдың алдына 6 жау
  mobs(){const g=__game,G=g.G;g.newGame('Математика',4);UI.closeBattle();UI.kit.clear();const h=G.hero,L=G.level,scene=h.actor.root.parent;
    h.maxHp=h.hp=200;h.inv=1e9;h.mana=100;g.cam.yaw=Math.PI;g.cam.snap=true;
    const s=-h.z,pick=L.enemies.filter(e=>e.state!=='dead'),use=[];
    for(const k of ['minion','rogue','rogue','brute','shaman','rogue']){const e=pick.find(o=>o.kind===k&&!use.includes(o));use.push(e)}
    const at=[[-2.6,6.5],[0,7.5],[2.6,6.8],[-1.4,9.5],[1.6,9.8],[4,9]];
    use.forEach((e,i)=>{scene.add(e.actor.root);e.actor.root.visible=true;e.state='chase';e.t=0;e.cool=1e9;e.x=h.x+at[i][0];e.z=h.z-at[i][1];e.group=s+12;e.hp=e.maxHp=400;e.wave=0;e.dir=0});
    for(const e of L.enemies)if(!use.includes(e)){e.state='dead';e.t=9;e.gone=true;e.actor.remove()}
    L.enemies=use;window.__use=use;MT.step(12);return use.length},
  // жалмауыз: алаңға кіргізіп, оятамыз; open — қалқаны ашылған
  boss(open){const g=__game,G=g.G;g.newGame('Математика',4);UI.closeBattle();UI.kit.clear();const h=G.hero,b=G.boss;
    h.maxHp=h.hp=200;h.inv=1e9;h.x=b.arena.x;h.z=b.arena.z+b.arena.r-3;g.cam.yaw=Math.PI;g.cam.snap=true;MT.step(150);
    if(G.boss.state==='sleep')return 'sleep';if(open){__qr(G,true);h.inv=1e9;MT.step(8)}
    for(const e of G.level.enemies){e.state='dead';e.t=9;e.gone=true;e.actor.remove()}G.level.enemies=[];
    b.x=h.x;b.z=h.z-9;b.plan=null;b.cool=1e9;MT.step(2);h.mana=100;return b.state},
  cast(id){const G=__game.G;G.hero.mana=100;G.input.spell=id;G.input.pressed.magic=true;__game.frame(1/30,false);return {act:G.hero.act,mana:Math.round(G.hero.mana),spell:G.hero.spell}},
  sum(){return __use.reduce((a,e)=>a+e.hp,0)},
  nan(){const G=__game.G,b=G.boss,h=G.hero;return !Number.isFinite(h.x+h.z+h.hp+h.mana+b.hp+b.x+b.z)||G.level.enemies.some(e=>!Number.isFinite(e.x+e.z+e.y+e.hp+e.vx+e.vz))}
 };return Object.keys(MAGIC)}'''
async def main():
  ids=sys.argv[1].split(',') if len(sys.argv)>1 else IDS
  os.makedirs(SHOTS,exist_ok=True); fail=[]
  def check(ok,msg):
    print(('  ok   ' if ok else '  FAIL ')+msg,flush=True)
    if not ok: fail.append(msg)
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=await b.new_page(viewport={'width':1366,'height':768}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.on('console',lambda m:errs.append(m.text) if m.type=='error' or 'THREE' in m.text and m.type=='warning' and 'property of THREE.MeshLambertMaterial' not in m.text else None)  # metalness/roughness ескертуі world.js-тен, бізден емес
    await pg.add_init_script("window.requestAnimationFrame=f=>0")
    await pg.goto('file://'+HERE+'/game.html'); await pg.wait_for_function('window.__game',polling=50,timeout=90000)
    await pg.add_style_tag(content='.zone{display:none}')   # қала атауы кадрды жаппасын
    order=await pg.evaluate(SETUP); ev=pg.evaluate
    check(order==IDS,'panel order '+str(order))
    for id in ids:
      print(id,flush=True)
      # 1. топ
      await ev('MT.mobs()'); await ev('__game.G.hero.hp=120')
      if id=='spirits': await ev('__use.forEach((e,i)=>{e.hold=1e9})')
      base=await ev('MT.draw()'); before=await ev('MT.sum()')
      c=await ev(f'MT.cast("{id}")'); check(c['spell']==id and c['act']=='cast',f'cast {c}')
      t=0.0; calls=[]; hold=0; maxz=None
      for i,at in enumerate(TIMES[id]):
        n=max(0,round((at-t)*30)-1); await ev(f'MT.step({n})'); calls.append(await ev('MT.draw()')); t+=(n+1)/30
        await pg.screenshot(path=f'{SHOTS}/{id}_{i+1}.png')
        hold=max(hold,await ev('Math.max(...__use.map(e=>e.hold))')) if id!='spirits' else 0
      await ev(f'MT.step({30*11 if id=="spirits" else 90})')
      r=await ev('({sum:MT.sum(),hp:__game.G.hero.hp,nan:MT.nan(),mode:__game.G.mode})')
      dmg=before-r['sum']
      check(dmg>0,f'mob damage {dmg}')
      if id=='drain': check(r['hp']>120,f'heal 120 -> {r["hp"]}')
      if id in('ice','chains','hole'): check(hold>0,f'hold {hold:.2f}s')
      check(not r['nan'] and r['mode']=='run',f'state {r["mode"]} nan {r["nan"]}')
      check(max(calls)-base<=6,f'draw calls base {base} during {calls}')
      # 2. жалмауыз: қалқан жабық — зиян жоқ, ашық — бар; бақылау әсер етпейді
      for opened in (False,True):
        st=await ev(f'MT.boss({str(opened).lower()})')
        hp=await ev('__game.G.boss.hp'); await ev(f'MT.cast("{id}")')
        t=TIMES[id][0]; await ev(f'MT.step({round(t*30)-1})'); await ev('MT.draw()')
        if opened: await pg.screenshot(path=f'{SHOTS}/{id}_boss.png')
        else: await pg.screenshot(path=f'{SHOTS}/{id}_shield.png')
        await ev(f'MT.step({round((3.4-t)*30) if id!="spirits" else 120})')
        r=await ev('({hp:__game.G.boss.hp,state:__game.G.boss.state,hold:__game.G.boss.hold,nan:MT.nan(),mode:__game.G.mode})')
        if opened: check(r['hp']<hp,f'boss open ({st}) {hp} -> {r["hp"]}')
        else: check(r['hp']==hp,f'boss shield ({st}) {hp} -> {r["hp"]}')
        check(r['hold']<=0 and not r['nan'],f'boss hold {r["hold"]} nan {r["nan"]}')
      # 3. ghost: тек көрініс
      await ev('MT.mobs()'); await ev('__game.G.hero.hp=120;__use.forEach(e=>e.hold=0)')
      before=await ev('MT.sum()'); mana=await ev('__game.G.hero.mana')
      await ev(f'(()=>{{const h=__game.G.hero;MAGIC.{id}.cast(__game.G,{{x:h.x+1,y:0,z:h.z-1,dir:h.dir}},1,{{ghost:true}})}})()')
      await ev('MT.step(100)')
      r=await ev('({sum:MT.sum(),hp:__game.G.hero.hp,hold:Math.max(...__use.map(e=>e.hold)),mana:__game.G.hero.mana,nan:MT.nan()})')
      check(r['sum']==before and r['hp']==120 and r['hold']<=0 and r['mana']>=mana and not r['nan'],f'ghost no damage/heal/hold {r}')
    # бәрі қатар, содан кейін тазалау
    print('all at once',flush=True)
    await ev('MT.mobs()'); base=await ev('MT.draw()')
    await ev('(()=>{const G=__game.G,h=G.hero;for(const m of Object.values(MAGIC))m.cast(G,h,1,{})})()'); await ev('MT.step(20)')
    calls=await ev('MT.draw()'); await pg.screenshot(path=f'{SHOTS}/all.png'); print(f'  draw calls base {base} all six {calls}')
    await ev('__game.newGame("Математика",4);UI.closeBattle()'); await ev('MT.step(2)')
    after=await ev('MT.draw()'); await pg.screenshot(path=f'{SHOTS}/cleared.png'); print(f'  after new game draw calls {after}')
    check(not errs,'errors '+str(errs[:5]))
    await b.close()
  print('RESULT:', 'FAIL '+str(len(fail)) if fail else 'PASS')
  sys.exit(1 if fail else 0)
asyncio.run(main())
