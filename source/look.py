import asyncio,sys,base64
from playwright.async_api import async_playwright
# look.py game.html out.png  "s,dyaw,z" ...
async def main():
  f,out,*views=sys.argv[1:]
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=await b.new_page(viewport={'width':960,'height':540}); pg.on('pageerror',lambda e:print('ERR',e))
    await pg.add_init_script("window.requestAnimationFrame=f=>0")
    await pg.goto('file://'+f); await pg.wait_for_function('window.__game',polling=50,timeout=60000)
    await pg.evaluate("()=>{__game.newGame('Физика');document.querySelector('.tut')?.remove()}")
    from PIL import Image; import io
    ims=[]
    for v in views:
      s,yaw=[float(x) for x in v.split(',')]
      u=await pg.evaluate("""([s,yaw])=>{const g=__game,G=g.G,h=G.hero;h.z=-s;h.x=(g.pathX?g.pathX(s):h.x);for(const e of G.level.enemies){e.state='dead';e.t=9}h.hp=h.maxHp;h.inv=99;
        for(let i=0;i<12;i++){g.cam.yaw=Math.PI+yaw;g.cam.snap=i<3;g.frame(1/30,i>10)}return document.getElementById('cv').toDataURL('image/jpeg',.85)}""",[s,yaw])
      ims.append(Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))))
    w,h=ims[0].size;W=Image.new('RGB',(w*2,h*((len(ims)+1)//2)))
    for i,m in enumerate(ims):W.paste(m,(i%2*w,i//2*h))
    W.save(out); await b.close()
asyncio.run(main())
