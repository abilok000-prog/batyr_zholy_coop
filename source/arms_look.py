import asyncio,sys,base64,io
from playwright.async_api import async_playwright
from PIL import Image,ImageDraw
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=await b.new_page(viewport={'width':420,'height':300}); pg.on('pageerror',lambda e:print('ERR',e))
    await pg.add_init_script("window.requestAnimationFrame=f=>0")
    await pg.goto('file:///tmp/g6/game.html'); await pg.wait_for_function('window.__game',polling=50,timeout=60000)
    subs=[]
    if not subs: subs=sys.argv[1].split('|')
    W=Image.new('RGB',(420*4,300*6));D=ImageDraw.Draw(W);k=0
    for s in subs:
      r=await pg.evaluate("""s=>{const g=__game;g.newGame(s);document.querySelector('.tut')?.remove();const G=g.G,h=G.hero,o=[];h.z=-6;const e=G.level.enemies[0];
        for(const q of G.level.enemies){q.state='dead';q.t=9}e.state='chase';e.actor.root.visible=true;
        for(let i=0;i<8;i++){e.x=h.x;e.z=h.z-3.2;e.hp=999;e.cool=9;h.inv=9;h.dir=Math.PI;g.cam.zoom=.6;g.cam.yaw=Math.PI+1.35;g.cam.pitch=.12;g.cam.snap=i<4;g.frame(1/30,false)}
        G.input.pressed.attack=true;G.input.attack=true;for(let i=0;i<14;i++){e.x=h.x;e.z=h.z-3.2;e.y=0;e.hp=999;e.cool=9;h.inv=9;g.cam.yaw=Math.PI+1.35;g.cam.pitch=.12;g.frame(1/30,i==4||i==5||i==9||i==10);if(i==5||i==10)o.push(document.getElementById('cv').toDataURL('image/jpeg',.88))}
        G.input.attack=false;return [G.arm,o]}""",s)
      for u in r[1]:
        W.paste(Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).resize((420,300)),(k%4*420,k//4*300));D.text((k%4*420+6,k//4*300+6),r[0],fill='white');k+=1
    W.save('/tmp/live/arms.png'); await b.close()
asyncio.run(main())
