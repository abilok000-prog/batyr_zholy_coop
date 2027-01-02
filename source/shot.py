import asyncio,sys
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=await b.new_page(viewport={'width':960,'height':540}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m:errs.append(m.text) if m.type in('error','warning') else None)
    await pg.add_init_script("window.__raf=requestAnimationFrame;window.requestAnimationFrame=f=>0")
    await pg.goto('file://'+__import__("os").path.dirname(__import__("os").path.abspath(__file__))+'/game.html'); await pg.wait_for_function('window.__game',polling=50,timeout=90000)
    async def snap(n,js='',steps=30):
      await pg.evaluate("async()=>{%s; for(let i=0;i<%d;i++)__game.frame(1/30,false); __game.frame(1/30,true)}"%(js,steps)); await pg.screenshot(path=f'{n}.png')
    await snap('menu','',10)
    await pg.get_by_text("Математика",exact=True).click()
    await snap('run','__game.G.input.up=true',60)
    await snap('fight','__game.G.input.up=false;__game.G.input.pressed.attack=true',8)
    for i in range(5):
      await snap(f'b{i}',"""const g=__game,G=g.G; G.mode='run'; UI.closeBattle(); if(%d>0){G.bossIndex=%d}
        if(%d>0){const m=await 0}"""%(i,i,0) + ("""G.level.enemies.forEach(e=>{e.state='dead';e.t=0});""") + ("" if i==0 else "") + f"""
        if(G.boss.index!=={i}){{G.boss.actor.remove();G.boss.shield.visible=false;G.boss=window.__mk({i})}}
        const A=G.boss.arena; G.hero.x=A.x; G.hero.z=A.z+8; G.hero.hp=999;G.hero.maxHp=999;g.cam.snap=true""",95)
    print(errs[:8]); await b.close()
asyncio.run(main())
