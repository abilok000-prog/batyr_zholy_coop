# телефонда бірге ойнағанда экранның көрінісі (скриншот):  python3 coop_phone.py
import asyncio
exec(open(__file__.replace('coop_phone.py','coop_test.py'),encoding='utf-8').read().split('async def run(kind,br):')[0])
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=ARGS)
    for tag,w,hh in (('port',390,844),('land',844,390)):
      c=await b.new_context(viewport={'width':w,'height':hh},has_touch=True,is_mobile=True); errs=[]
      await c.add_init_script("window.requestAnimationFrame=f=>0")
      async def page(name):
        pg=await c.new_page(); pg.on('pageerror',lambda e:errs.append(name+': '+str(e)))
        await pg.goto(FILE); await pg.wait_for_function('window.__game',polling=50,timeout=90000)
        await pg.evaluate("n=>{PROFILE.data.name=n;PROFILE.data.asked=true;UI.showMenu()}",name); await pg.evaluate(STEP,[2,False]); return pg
      H=await page('Айдана'); Q=await page('Бекзат'); d=Duo(H,Q); h=H.evaluate; q=Q.evaluate
      await H.get_by_text('Достармен ойнау').click(); await H.get_by_text('Топ құру',exact=True).click(); await d.go(400,lambda:h("()=>!!document.querySelector('.coop-big')"))
      code=await h("()=>document.querySelector('.coop-big').textContent"); await Q.get_by_text('Достармен ойнау').click(); await Q.locator('.coop-code').fill(code); await Q.get_by_text('Қосылу',exact=True).click(); await d.go(200,lambda:h("()=>document.querySelectorAll('.coop-person').length===2")); await d.go(12)
      await H.locator('.sheet .cta').click(); await d.go(120,lambda:q("()=>__game.G.mode==='run'")); await d.go(40)
      await Q.evaluate(STEP,[0,True]); await Q.evaluate(STEP,[0,True]); await Q.screenshot(path=f'{D}/coop_phone_{tag}.png')
      ok(tag+': қонақ ойында',await q("()=>__game.G.mode==='run'")); ok(tag+': қате жоқ',not errs,errs[:3]); await c.close()
    await b.close()
  print('БӘРІ ДҰРЫС' if not fails else 'ҚАТЕ')
asyncio.run(main())
