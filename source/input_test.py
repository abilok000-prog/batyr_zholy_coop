# шынайы басу/түрту тексерісі: 3 экран
import asyncio,os,sys
from playwright.async_api import async_playwright
U='file://'+os.path.dirname(os.path.abspath(__file__))+'/game.html'
ARGS=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
async def one(b,name,w,h,touch):
    c=await b.new_context(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch); pg=await c.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.add_init_script("window.requestAnimationFrame=f=>0")
    await pg.goto(U); await pg.wait_for_function('window.__game',polling=50,timeout=60000)
    run=lambda n,d=False:pg.evaluate("([n,d])=>{for(let i=0;i<n;i++)__game.frame(1/30,false);if(d)__game.frame(1/30,true)}",[n,d])
    st=lambda:pg.evaluate("()=>{const G=__game.G,h=G.hero;return {mode:G.mode,x:+h.x.toFixed(2),z:+h.z.toFixed(2),act:h.act,spell:G.input.spell,mana:h.mana|0,yaw:+__game.cam.yaw.toFixed(2)}}")
    await run(3,True); await pg.screenshot(path=f'in_{name}_menu.png')
    t=pg.get_by_text("Физика",exact=True); await (t.tap() if touch else t.click())   # пән таңдау, сосын «Бастау»
    g=pg.locator(".launch .cta"); await (g.tap() if touch else g.click()); await run(3); a=await st()
    if touch:
        s=await pg.evaluate("()=>[...document.querySelectorAll('#ui button,#ui [class*=stick]')].map(e=>{const r=e.getBoundingClientRect();return [e.className,(e.textContent||e.getAttribute('aria-label')||'').slice(0,12),r.x|0,r.y|0,r.width|0,r.height|0]}).filter(r=>r[4])")
        off=[x for x in s if x[2]<0 or x[3]<0 or x[2]+x[4]>w+1 or x[3]+x[5]>h+1]
        cd=await c.new_cdp_session(pg); st0=[x for x in s if 'stick' in x[0]][0]; cx,cy=st0[2]+st0[4]/2,st0[3]+st0[5]/2
        await cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':cx,'y':cy,'id':1}]})
        await cd.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':cx,'y':cy-45,'id':1}]}); await run(25); m=await st()
        await cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':cx,'y':cy-45,'id':1},{'x':w*.55,'y':h*.45,'id':2}]})
        for k in range(1,6): await cd.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':cx,'y':cy-45,'id':1},{'x':w*.55+k*14,'y':h*.45,'id':2}]})
        await run(4); y=await st(); await cd.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        print(name,'start',a,'\n move',m,'\n cam',y,'\n offscreen',off,'errs',errs)
    else:
        await pg.keyboard.down('KeyW'); await run(25); await pg.keyboard.up('KeyW'); m=await st()
        await pg.mouse.move(w/2,h/2); await pg.mouse.down(); await run(2); k=await st(); await pg.mouse.up()
        await pg.evaluate("()=>__game.newGame('Физика',4)"); r=[]   # төрт сиқыр да ашық
        for key in 'ZXCV':
            await run(30); await pg.evaluate("()=>{__game.G.hero.mana=100;__game.G.hero.hp=60}")
            await pg.keyboard.press('Key'+key); await pg.keyboard.press('KeyK'); await run(2); r.append(await st())
        print(name,'start',a,'\n move',m,'\n click',k,'\n spells',[(q['spell'],q['act'],q['mana']) for q in r],'errs',errs)
    await run(6,True); await pg.screenshot(path=f'in_{name}.png'); await c.close()
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=ARGS)
    await asyncio.gather(one(b,'pc',1280,720,False),one(b,'port',390,844,True),one(b,'land',844,390,True)); await b.close()
asyncio.run(main())
