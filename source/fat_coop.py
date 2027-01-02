# fat_coop.py : бірге ойнағанда жалмауыз өлімі екі бетте де: кадрлар мен оқиға саны
import asyncio,sys,base64,io
exec(open(__file__.replace('fat_coop.py','coop_test.py'),encoding='utf-8').read().split('async def run(kind,br):')[0])
from PIL import Image
OUT=sys.argv[1]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=ARGS); c=await b.new_context(viewport={'width':844,'height':390}); errs=[]
    await c.add_init_script("window.requestAnimationFrame=f=>0")
    async def page(name):
      pg=await c.new_page(); pg.on('pageerror',lambda e:errs.append(name+': '+str(e))); pg.on('console',lambda m:errs.append(name+': '+m.text) if m.type=='error' else None)
      await pg.goto(FILE); await pg.wait_for_function('window.__game',polling=50,timeout=90000)
      await pg.evaluate("n=>{PROFILE.data.name=n;PROFILE.data.asked=true;UI.showMenu()}",name); await pg.evaluate(STEP,[2,False]); return pg
    H=await page('A'); Q=await page('B'); d=Duo(H,Q); h=H.evaluate; q=Q.evaluate
    await H.get_by_text('Достармен ойнау').click(); await H.get_by_text('Топ құру',exact=True).click(); await d.go(400,lambda:h("()=>!!document.querySelector('.coop-big')"))
    code=await h("()=>document.querySelector('.coop-big').textContent"); await Q.get_by_text('Достармен ойнау').click(); await Q.locator('.coop-code').fill(code); await Q.get_by_text('Қосылу',exact=True).click(); await d.go(200,lambda:h("()=>document.querySelectorAll('.coop-person').length===2")); await d.go(12)
    await h("s=>{__coop.S.subject=s;UI.kit.clear();__game.newGame(s,1);__game.G.hero.inv=1e9}",'Биология'); await d.go(150,lambda:q("()=>__game.G.subject==='Биология'&&__game.G.bossIndex===1&&__game.G.mode==='run'"))
    await h("()=>{for(const e of __game.G.level.enemies)if(e.group>0&&e.group<120){e.state='dead';e.t=9}}")
    put="([s,o])=>{const G=__game.G,h=G.hero;h.x=Math.sin(s/24)*8+Math.sin(s/57)*3+o;h.z=-s;h.hp=h.maxHp}"
    await h(put,[104,-1]); await q(put,[104,1]); await d.go(40)
    for f in (h,q): await f("()=>{window.R=0;PROFILE.track=(o=>function(k,...a){if(k==='boss')window.R++;return o.call(this,k,...a)})(PROFILE.track)}")
    await h("()=>{const b=__game.G.boss;b.state='open';b.open=8;b.winDmg=0;b.hp=1;b.y=0;b.gone=false;__hb(__game.G,9,true)}")
    S=Image.new('RGB',(422*4,195*4)); i=0; dead=await h("()=>__game.G.boss.dead"); fat=False
    for k in range(110):
      await d.go(1); fat=fat or await h("()=>!!__game.G.fat") or await q("()=>!!__game.G.fat")
      if k in (6,20,32,42,48,56,66,74):
        for j,f in enumerate((h,q)):
          u=await f("()=>{__game.frame(.0001,true);return document.getElementById('cv').toDataURL('image/jpeg',.85)}"); S.paste(Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).resize((422,195)),(i%4*422,(i//4*2+j)*195))
        i+=1
    S.save(OUT); print('dead',dead,'fat',fat,'mode',await h("()=>__game.G.mode"),await q("()=>__game.G.mode"),'сый',await h("()=>R"),await q("()=>R"),'errs',errs[:4]); await b.close()
asyncio.run(main())
