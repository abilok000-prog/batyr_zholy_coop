import asyncio,sys,base64,io,time
from playwright.async_api import async_playwright
from PIL import Image,ImageDraw,ImageFont
# cast_look.py 'Пән' out.png [mobs|bosses|final|all] : пәннің барлық жауы, алдынан және жанынан, ойын жарығында
SUB,OUT=sys.argv[1],sys.argv[2];WHAT=sys.argv[3] if len(sys.argv)>3 else 'all'
JS="""async([sub,what])=>{const g=__game,{THREE,scene,renderer,camera}=g,G=g.G,out=[];g.newGame(sub);document.querySelector('.tut')?.remove();
  g.cam.snap=true;for(let i=0;i<3;i++)g.frame(1/30,i>1);const cv=document.getElementById('cv'),X=G.hero.x,Z=G.hero.z;for(const e of G.level.enemies)e.actor.root.visible=false;G.hero.actor.root.visible=false;
  const cam=new THREE.PerspectiveCamera(32,480/480,.1,400);renderer.setPixelRatio(1);renderer.setSize(480,480,false);
  const shot=(a,h,r,yaw,name,setup,ref)=>{a.root.visible=true;a.root.position.set(X,0,Z);a.root.rotation.y=yaw;setup();a.root.updateMatrixWorld(true);
    const d=h*(h>3?2.6:2.15)*r;cam.position.set(X,h*.62,Z+d);cam.lookAt(X,h*.47,Z);cam.updateMatrixWorld();renderer.render(scene,cam);out.push([name,cv.toDataURL('image/jpeg',.88)]);a.root.visible=false};
  if(what!=='bosses'&&what!=='final')for(const k of ['minion','minion','rogue','brute','shaman']){const e=g.makeEnemy(k,X,Z,-1),a=e.actor;for(const y of [.35,2.2]){shot(a,k==='brute'?2.6:1.9,1,y,k,()=>{a.play('Idle_Combat');a.update(.4)})}}
  if(what!=='mobs')for(let i=what==='final'?4:0;i<5;i++){const b=__mk(i),a=b.actor;b.shield.visible=false;b.x=X;b.z=Z;
    const poses=i<4?[[.35,0],[2.2,0]]:[[.35,{}],[1.5,{}],[.35,{rear:1}],[.35,{fire:1}],[2.6,{}],[.35,{stun:1}]];
    for(const [y,w] of poses){const nm=b.name+(w?' '+Object.keys(w):'');if(i<4)shot(a,b.height*.98,1,y,nm,()=>{a.play('Idle_Combat');a.update(.5)});
      else shot(a,b.height,.92,y,nm,()=>{for(const k in a.want)a.want[k]=w[k]||0;const h={x:X+Math.sin(y)*9,z:Z+Math.cos(y)*9};for(let t=0;t<30;t++){if(w.fire)for(const n of a.necks)n.fire=.4;a.anim(1/20,t/20+3,h,0)}})}}
  return {out,calls:renderer.info.render.calls}}"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=await b.new_page(viewport={'width':640,'height':480});pg.on('pageerror',lambda e:print('ERR',e));pg.on('console',lambda m:print('LOG',m.text[:600]) if m.type=='error' else None)
    await pg.add_init_script("window.requestAnimationFrame=f=>0")
    import pathlib
    await pg.goto('file://'+str(pathlib.Path(__file__).parent/'game.html'));await pg.wait_for_function('window.__game',polling=50,timeout=60000)
    r=await pg.evaluate(JS,[SUB,WHAT]);L=r['out'];n=6 if WHAT=='final' else 5;c=3 if WHAT=='final' else 5
    S=360 if len(L)>6 else 480;R=(len(L)+c-1)//c if WHAT!='all' else 4;W=Image.new('RGB',(S*c,S*R),(40,40,40));d=ImageDraw.Draw(W)
    # жұп кадрлар (алды, арты) бірінің астында бірі
    for i,(nm,u) in enumerate(L):
      im=Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).resize((S,S))
      if WHAT=='final':x,y=i%c,i//c
      elif i<10 or WHAT=='mobs':x,y=(i//2)%5,(i//10)*2+i%2
      else:
        j=i-10;x,y=(j//2,2+j%2) if j<8 else (4,2+j-8)
        if j>9:continue
      W.paste(im,(x*S,y*S));d.text((x*S+6,y*S+6),nm,fill=(255,255,255),font=ImageFont.truetype('DejaVuSans-Bold.ttf',15),stroke_width=2,stroke_fill=(0,0,0))
    if WHAT=='bosses':
      W=Image.new('RGB',(S*5,S*2))
      for i,(nm,u) in enumerate(L[:10]):W.paste(Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).resize((S,S)),(i//2*S,i%2*S))
    W.save(OUT);print('дайын',OUT,len(L));await b.close()
asyncio.run(main())
