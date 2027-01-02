import asyncio,sys,base64,io
from playwright.async_api import async_playwright
from PIL import Image
# waves.py out.png s : топқа жақындап, есіктен шығуын кадрлайды
async def main():
  out,s=sys.argv[1],float(sys.argv[2])
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=await b.new_page(viewport={'width':960,'height':540}); pg.on('pageerror',lambda e:print('ERR',e))
    await pg.add_init_script("window.requestAnimationFrame=f=>0")
    await pg.goto('file:///tmp/g6/game.html'); await pg.wait_for_function('window.__game',polling=50,timeout=60000)
    await pg.evaluate("()=>{__game.newGame('Физика');document.querySelector('.tut')?.remove()}")
    ims=[]
    for k in range(8):
      u=await pg.evaluate("""([s,k])=>{const g=__game,G=g.G,h=G.hero;const E=G.level.enemies;h.hp=h.maxHp;h.inv=99;
        if(!k){for(const e of E)if(e.group<s-1){e.state='dead';e.t=9}h.z=-(s-10);h.x=g.pathX?g.pathX(s-10):h.x}
        const n=k?18:3;for(let i=0;i<n;i++){if(!k)g.cam.snap=true;g.cam.yaw=Math.PI+(k%2?.75:-.75);g.frame(1/30,i>n-3)}
        return [document.getElementById('cv').toDataURL('image/jpeg',.85),E.filter(e=>e.group===s).map(e=>e.kind[0]+e.wave+':'+e.state+' '+(e.x-(g.pathX?g.pathX(-e.z):0)).toFixed(1)+','+(-e.z).toFixed(1)+' y'+e.y.toFixed(1)).join(' | ')]}""",[s,k])
      print(k,u[1]); ims.append(Image.open(io.BytesIO(base64.b64decode(u[0].split(',')[1]))))
    w,h=ims[0].size;W=Image.new('RGB',(w*2,h*4))
    for i,m in enumerate(ims):W.paste(m,(i%2*w,i//2*h))
    W.save(out); await b.close()
asyncio.run(main())
