import asyncio,sys,base64,io
from PIL import Image,ImageDraw
from playwright.async_api import async_playwright
JS='''async([i,draw])=>{const g=__game,G=g.G;g.newGame('Физика');UI.closeBattle();document.querySelector('.tut')?.remove();
 G.level.enemies.length=0;const old=G.boss;G.bossIndex=i;old.actor.remove();old.shield.visible=false;G.boss=window.__mk(i);const b=G.boss,h=G.hero,A=b.arena;
 const calls={};const o=UI.sfx;UI.sfx=(n,p)=>{calls[n]=(calls[n]||0)+1;return o(n,p)};
 h.x=A.x;h.z=A.z+A.r-3;h.maxHp=h.hp=9999;let out={},ims=[];
 for(const st of ['shield','open']){
  let D=0,path=0,n=0,moves={},stand=0,px=b.x,pz=b.z,last=null,hp=h.hp;
  for(let f=0;f<30*14;f++){
   if(b.state==='sleep'&&f>5){}
   b.quizT=9;b.lights=0;if(st==='open'&&b.state!=='open'&&f===0){b.state='open';b.open=99}if(st==='open'){b.open=99}
   // батыр арна бойымен айналып қашады
   const q=f/30*.38+i,x=A.x+Math.sin(q)*(A.r-5),z=A.z+Math.cos(q)*(A.r-5),dx=x-h.x,dz=z-h.z,l=Math.hypot(dx,dz)||1,s=Math.min(l,7.4/30);h.x+=dx/l*s;h.z+=dz/l*s;h.inv=0;h.act='';
   g.cam.yaw=Math.atan2(b.x-h.x,b.z-h.z);g.frame(1/30,draw&&f>75&&f%28===0);
   if(draw&&f>75&&f%28===0)ims.push(document.getElementById('cv').toDataURL('image/jpeg',.8));
   if(G.mode!=='run')G.mode='run';
   if(f>75){const d=Math.hypot(b.x-h.x,b.z-h.z)-b.radius,v=Math.hypot(b.x-px,b.z-pz);D+=d;path+=v;n++;if(v<.01)stand++;if(b.plan&&b.plan!==last){moves[b.plan.name]=(moves[b.plan.name]||0)+1}last=b.plan}
   px=b.x;pz=b.z}
  out[st]={dist:+(D/n).toFixed(1),speed:+(path/n*30).toFixed(1),stand:+(stand/n).toFixed(2),lost:hp-h.hp,moves}
 }
 UI.sfx=o;out.snd=Object.fromEntries(Object.entries(calls).filter(([k])=>/^b\\d|boss/.test(k)));return [b.name,out,ims]}'''
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    draw=len(sys.argv)>2
    pg=await b.new_page(viewport={'width':480,'height':300} if draw else {'width':320,'height':200}); pg.on('pageerror',lambda e:print('ERR',e))
    await pg.add_init_script("window.requestAnimationFrame=f=>0")
    await pg.goto('file://'+sys.argv[1]); await pg.wait_for_function('window.__game',polling=50,timeout=60000)
    for i in ([int(sys.argv[3])] if len(sys.argv)>3 else range(5)):
      n,o,ims=await pg.evaluate(JS,[i,draw]); print(n); [print('  ',k,v) for k,v in o.items()]
      if draw:
        I=[Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))) for u in ims][:24]; w,h=I[0].size; W=Image.new('RGB',(w*6,h*4)); [W.paste(m,(k%6*w,k//6*h)) for k,m in enumerate(I)]; W.save(f'{sys.argv[2]}{i}.jpg')
    await b.close()
asyncio.run(main())
