import asyncio,os
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=await b.new_page(viewport={'width':480,'height':270}); errs=[]; net=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
    pg.on('request',lambda r:net.append(r.url[:80]) if not r.url.startswith(('file:','data:','blob:')) else None)
    await pg.goto('file://'+os.path.abspath('game.html')); await pg.wait_for_function('window.__game',polling=50,timeout=60000)
    await pg.get_by_text("Физика",exact=True).click();await pg.locator(".launch .cta").click()
    await pg.keyboard.down('KeyW'); await pg.wait_for_timeout(9000)
    for _ in range(6): await pg.keyboard.press('KeyJ'); await pg.wait_for_timeout(500)
    print(await pg.evaluate("()=>({mode:__game.G.mode,t:+__game.G.t.toFixed(2),z:__game.G.hero.z|0,hp:__game.G.hero.hp,snd:SND.ctx&&SND.ctx.state,serr:SND.errors,calls:__game.renderer.info.render.calls,tris:__game.renderer.info.render.triangles})"),'errs',errs[:5],'net',net[:5])
    await b.close()
asyncio.run(main())
