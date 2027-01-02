# шынайы тышқан: басқан сәтте соғады, ұстап тұрса жалғастырады, оң — сиқыр, ортаңғы — нысана, сүйреп бұру, сұрақ пен мәзір соққы ұстамайды
import asyncio,os
from playwright.async_api import async_playwright
U='file://'+os.path.dirname(os.path.abspath(__file__))+'/game.html'
async def one(b,lock):
    pg=await b.new_page(viewport={'width':1000,'height':600}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); res=[]
    await pg.add_init_script("window.requestAnimationFrame=f=>0;"+('' if lock else "Element.prototype.requestPointerLock=function(){document.dispatchEvent(new Event('pointerlockerror'));return Promise.reject(new Error('denied'))};"))
    await pg.goto(U); await pg.wait_for_function('window.__game',polling=50,timeout=60000)
    run=lambda n:pg.evaluate("n=>{for(let i=0;i<n;i++)__game.frame(1/30,false)}",n)
    st=lambda:pg.evaluate("()=>{const G=__game.G,h=G.hero;return {mode:G.mode,act:h&&h.act,combo:h&&h.combo,atk:G.input.attack,yaw:+__game.cam.yaw.toFixed(3),mana:h&&h.mana|0,lock:!!__game.cam.lock,pl:!!document.pointerLockElement,p:JSON.stringify(G.input.pressed)}}")
    ok=lambda n,c,s='':res.append(('ok  ' if c else 'FAIL')+' '+n+(' '+str(s) if not c else ''))
    await pg.mouse.move(985,420); await pg.mouse.down(); s=await st(); ok('menu ignores LMB',s['mode']=='menu' and not s['atk'],s); await pg.mouse.up()
    await pg.locator('button',has_text='Қазақстан тарихы').first.click(); await pg.locator('.launch .cta').click(); await run(5); await pg.evaluate("()=>document.querySelector('.tut')?.remove()")
    await pg.mouse.move(500,300); await pg.mouse.down(); await run(1); s=await st(); ok('LMB strikes on press',s['act']=='atk',s); await pg.wait_for_timeout(150)
    s=await st(); ok('pointer lock '+('on' if lock else 'denied'),s['pl']==lock,s); ok('hold survives lock change',s['atk'],s)
    seen=set()
    for _ in range(12): await run(6); seen.add((await st())['combo'])
    ok('hold chains combo',{1,2,3}<=seen,seen)
    y0=(await st())['yaw']; await pg.mouse.move(560,300,steps=6); s=await st(); ok('camera turns while holding LMB',abs(s['yaw']-y0)>.05,(y0,s)); ok('still attacking',s['atk'],s)
    await pg.mouse.up(); s=await st(); ok('release stops',not s['atk'],s); await run(40)
    y0=(await st())['yaw']; await pg.mouse.move(460,300,steps=6); s=await st(); ok('free move '+('turns' if lock else 'does not turn'),(abs(s['yaw']-y0)>.05)==lock,(y0,s))
    await pg.evaluate("()=>{__game.G.hero.mana=100}"); await pg.mouse.down(button='right'); await run(1); s=await st(); ok('RMB casts',s['act']=='cast' and s['mana']<100,s); await pg.mouse.up(button='right'); await run(30)
    await pg.evaluate("()=>{const G=__game.G,e=G.level.enemies[0];G.hero.z=-8;for(let i=0;i<60;i++)__game.frame(1/30,false)}")
    await pg.mouse.down(button='middle'); await pg.mouse.up(button='middle'); s=await st(); ok('middle locks target',s['lock'],s); await pg.keyboard.press('Tab'); s=await st(); ok('Tab unlocks',not s['lock'],s)
    # сұрақ: басулы тұрған соққы жауап болып кетпейді
    await pg.mouse.down(); await pg.evaluate("()=>{const G=__game.G;G.events.push({type:'quiz'});__game.frame(1/30,false);__game.frame(1/30,false)}"); s=await st(); ok('quiz drops attack',s['mode']=='quiz' and not s['atk'],s); await pg.mouse.up()
    r=await pg.evaluate("()=>{const b=document.querySelector('.answers button').getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]}")
    await pg.evaluate("()=>{__game.frame(1/30,false)}"); await pg.mouse.click(*r); s=await pg.evaluate("()=>__game.G.stats.right+__game.G.stats.wrong"); m=(await st())['mode']; ok('spam click ignored right after quiz opens',m=='quiz' and s==0,(m,s))
    await pg.wait_for_timeout(600); await pg.mouse.click(*r); await pg.wait_for_timeout(2500); await run(30); s=await st(); ok('later click answers, no strike',s['act']!='atk' and not s['atk'],s)
    print('LOCK' if lock else 'NO LOCK',*res,'errs '+str(errs),sep='\n  '); await pg.close()
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for l in (True,False): await one(b,l)
    await b.close()
asyncio.run(main())
