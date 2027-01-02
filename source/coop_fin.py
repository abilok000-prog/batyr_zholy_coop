# бірге ойнағанда әр пәннің ақырғы жалмауызы қонақта да дұрыс жүре ме:  python3 coop_fin.py [Пән,Пән]
import asyncio,sys
exec(open(__file__.replace('coop_fin.py','coop_test.py'),encoding='utf-8').read().split('async def run(kind,br):')[0])
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=ARGS); c=await b.new_context(viewport={'width':1100,'height':640}); errs=[]
    await c.add_init_script("window.requestAnimationFrame=f=>0")
    async def page(name):
      pg=await c.new_page(); pg.on('pageerror',lambda e:errs.append(name+': '+str(e))); pg.on('console',lambda m:errs.append(name+': '+m.text) if m.type=='error' else None)
      await pg.goto(FILE); await pg.wait_for_function('window.__game',polling=50,timeout=90000)
      await pg.evaluate("n=>{PROFILE.data.name=n;PROFILE.data.asked=true;UI.showMenu()}",name); await pg.evaluate(STEP,[2,False]); return pg
    H=await page('Айдана'); Q=await page('Бекзат'); d=Duo(H,Q); h=H.evaluate; q=Q.evaluate
    await H.get_by_text('Достармен ойнау').click(); await H.get_by_text('Топ құру',exact=True).click(); await d.go(400,lambda:h("()=>!!document.querySelector('.coop-big')"))
    code=await h("()=>document.querySelector('.coop-big').textContent"); await Q.get_by_text('Достармен ойнау').click(); await Q.locator('.coop-code').fill(code); await Q.get_by_text('Қосылу',exact=True).click(); await d.go(200,lambda:h("()=>document.querySelectorAll('.coop-person').length===2")); await d.go(12)
    subs=sys.argv[1].split(',') if len(sys.argv)>1 else await h("()=>PROFILE.SUBJECTS")
    put="([s,o])=>{const G=__game.G,h=G.hero;h.x=Math.sin(s/24)*8+Math.sin(s/57)*3+o;h.z=-s;h.hp=h.maxHp}"
    for n,sub in enumerate(subs):
      await h("s=>{__coop.S.subject=s;UI.kit.clear();__game.newGame(s,4);__game.G.hero.inv=1e9}",sub); ran=await d.go(150,lambda:q(f"()=>__game.G.subject==='{sub}'&&__game.G.bossIndex===4&&__game.G.mode==='run'"))
      await q("()=>{__game.G.hero.inv=1e9}"); await h("()=>{for(const e of __game.G.level.enemies)if(e.group>0&&e.group<300){e.state='dead';e.t=9}}"); await h(put,[287,-1]); await q(put,[287,1]); await d.go(4)
      far=0; k=0; names=None
      for _ in range(300):
        await d.go(1); a=await h("()=>[__game.G.boss.x,__game.G.boss.z,__game.G.mode]"); r=await q("()=>{const b=__game.G.boss;return [b.x,b.z,b.name,b.state,Number.isFinite(b.x+b.z+b.y+b.hp)]}")
        far+=((a[0]-r[0])**2+(a[1]-r[1])**2)**.5>6; k+=1
        if a[2]=='quiz' and k>90: break
      hn=await h("()=>__game.G.boss.name"); await H.evaluate(STEP,[0,True])
      await Q.evaluate(STEP,[0,True]); await Q.screenshot(path=f'{D}/coop_fin{n}.png')
      ok(f'{sub}: {hn}',ran is not False and r[2]==hn and r[4] and far/k<.12,f'қонақта {r[2]}, {r[3]}, алшақ {far}/{k}')
      if await h("()=>__game.G.mode==='quiz'"):
        for f in (h,q): await f("()=>document.querySelector('.answer')?.click()")
        await H.wait_for_timeout(950); await d.go(30)
    ok('бетте қате жоқ',not errs,errs[:4]); await b.close()
  print('БӘРІ ДҰРЫС' if not fails else 'ҚАТЕ: '+'; '.join(fails)); sys.exit(bool(fails))
asyncio.run(main())
