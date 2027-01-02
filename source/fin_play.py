import asyncio,sys,base64,io,pathlib
from playwright.async_api import async_playwright
from PIL import Image
# fin_play.py 'Пән,Пән' out.png : ақырғы босс нақты ойын камерасынан (шабуыл сәттері) + кадр уақыты
JS="""async(sub)=>{const g=__game,G=g.G,out=[],cv=document.getElementById('cv');g.newGame(sub,4);document.querySelector('.tut')?.remove();UI.closeBattle?.();const h=G.hero,b=G.boss,A=b.arena;h.maxHp=h.hp=1e5;
  h.x=A.x;h.z=A.z+13;g.cam.yaw=Math.PI;g.cam.snap=true;const gl=g.renderer.getContext(),px=new Uint8Array(4);
  const run=(n,r)=>{for(let i=0;i<n;i++){h.inv=9;h.hp=1e5;if(b.state!=='sleep'&&b.quizT<3)b.quizT=6;const dx=b.x-h.x,dz=b.z-h.z;g.cam.yaw=Math.atan2(dx,dz);g.frame(1/30,r&&i===n-1)}},shot=()=>out.push(cv.toDataURL('image/jpeg',.85));
  run(8,1);shot();run(70,1);shot();
  for(const [m,n] of [['bites',16],['tail',27],['rear',22],['arc',24]]){b.plan=null;b.force=m;b.cool=0;b.lights=0;b.farT=0;b.rage=9;for(let i=0;i<90&&!(b.plan&&b.plan.name===m);i++){b.cool=0;run(1)}run(n,1);shot();b.force=null;run(35)}
  __qr(G,true);run(14,1);shot();b.force=null;run(20);b.plan=null;b.phase=2;b.force='flight';for(let i=0;i<120&&!(b.plan&&b.plan.name==='flight');i++){b.cool=0;b.open=9;run(1)}run(50,1);shot();
  const t=performance.now();for(let i=0;i<6;i++){run(1,1);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)}const ms=(performance.now()-t)/6,I=g.renderer.info.render;return {out,ms:+ms.toFixed(0),calls:I.calls,ktris:I.triangles/1000|0}}"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);S=sys.argv[1].split(',');W=None
    for r,sub in enumerate(S):
      pg=await b.new_page(viewport={'width':800,'height':450});pg.on('pageerror',lambda e:print('ERR',e));await pg.add_init_script("window.requestAnimationFrame=f=>0")
      await pg.goto('file://'+str(pathlib.Path(__file__).resolve().parent/'game.html'));await pg.wait_for_function('window.__game',polling=50,timeout=60000)
      R=await pg.evaluate(JS,sub);print(sub,{k:v for k,v in R.items() if k!='out'},flush=True)
      for i,u in enumerate(R['out']):
        im=Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).resize((480,270));W=W or Image.new('RGB',(1920,540*len(S)));W.paste(im,(i%4*480,r*540+i//4*270))
      await pg.close()
    W.save(sys.argv[2]);await b.close()
asyncio.run(main())
