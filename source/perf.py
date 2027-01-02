import asyncio,sys
from playwright.async_api import async_playwright
# орташа кадр уақыты: бірдей көрініс, 1366x768, бағдарламалық рендер (салыстырмалы)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=await b.new_page(viewport={'width':1366,'height':768}); pg.on('pageerror',lambda e:print('ERR',e))
    await pg.add_init_script("window.requestAnimationFrame=f=>0;try{localStorage.setItem('batyr-gfx-v1','%s')}catch(e){}"%(sys.argv[2] if len(sys.argv)>2 else 'auto'))
    await pg.goto('file://'+sys.argv[1]+('?s='+sys.argv[3] if len(sys.argv)>3 else '')); await pg.wait_for_function('window.__game',polling=50,timeout=60000)
    r=await pg.evaluate("""()=>{const g=__game,G=g.G;g.newGame(new URLSearchParams(location.search).get('s')||'Физика');document.querySelector('.tut')?.remove();const gl=g.renderer.getContext(),px=new Uint8Array(4),out=[];
      for(const s of [4,40,90]){G.hero.z=-s;G.hero.inv=99;G.hero.hp=1e4;for(let i=0;i<4;i++){g.cam.snap=true;g.frame(1/30,true)}gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
        const t=performance.now();for(let i=0;i<4;i++){g.frame(1/30,true);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)}out.push(Math.round((performance.now()-t)/4))}
      return {ms:out,w:gl.drawingBufferWidth,h:gl.drawingBufferHeight,calls:g.renderer.info.render.calls,ktris:g.renderer.info.render.triangles/1000|0}}""")
    print(sys.argv[1:],r); await b.close()
asyncio.run(main())
