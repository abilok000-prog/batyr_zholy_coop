import asyncio,sys,base64,io,pathlib
from playwright.async_api import async_playwright
from PIL import Image,ImageDraw,ImageFont
# fin_look.py 'Пән' out.png "күй:бұрыш,..." [өлшем] : ақырғы босстың күйлері. күй: idle rear tail fly stun sleep inhale wild fire bite walk dead
SUB,OUT=sys.argv[1:3];SH=(sys.argv[3] if len(sys.argv)>3 else 'idle:.35,idle:1.5,idle:2.7,rear:.35,tail:.35,fly:.35,stun:.35,sleep:.35,bite:.6,inhale:.35,walk:.9,dead:.35').split(',');N=int(sys.argv[4]) if len(sys.argv)>4 else 400
JS="""async([sub,shots,N])=>{const g=__game,{THREE,scene,renderer}=g,G=g.G,out=[];g.newGame(sub);document.querySelector('.tut')?.remove();
  g.cam.snap=true;for(let i=0;i<3;i++)g.frame(1/30,i>1);const cv=document.getElementById('cv'),X=G.hero.x,Z=G.hero.z;for(const e of G.level.enemies)e.actor.root.visible=false;
  const cam=new THREE.PerspectiveCamera(32,1,.1,400);renderer.setPixelRatio(1);renderer.setSize(N,N,false);let info;
  for(const s of shots){const [st,y0]=s.split(':'),yaw=+y0,t0=performance.now(),b=__mk(4),a=b.actor,mk=performance.now()-t0;b.shield.visible=false;a.root.visible=true;a.root.position.set(X,st==='fly'?2.4:0,Z);a.root.rotation.y=yaw;
    G.hero.actor.root.position.set(X+3.2,0,Z+6.4);const h={x:X+Math.sin(yaw)*9,z:Z+Math.cos(yaw)*9};for(const k in a.want)a.want[k]=k===st?1:0;if(st==='bite')for(const k of [1,3,5]){a.necks[k].aim={x:X+Math.sin(yaw+(k-3)*.25)*8,z:Z+Math.cos(yaw+(k-3)*.25)*8};a.necks[k].T=.62}
    for(let t=0;t<40;t++){if(st==='fire')for(const n of a.necks)n.fire=.4;if(st==='bite')a.necks.forEach((n,k)=>{if(k%2)n.lunge=t<33?1:n.lunge;if(t>=33&&k%2)n.lunge=1-(t-33)*.11-.06});if(st==='walk'){a.root.position.x=X+Math.sin(yaw)*(t-39)*.25;a.root.position.z=Z+Math.cos(yaw)*(t-39)*.25}a.anim(1/20,t/20+3,h,st==='dead'?t/20:0)}
    a.root.updateMatrixWorld(true);const d=10.5*2.55;cam.position.set(X,6.6,Z+d);cam.lookAt(X,4.6,Z);cam.updateMatrixWorld();renderer.render(scene,cam);
    let me=0,tr=0,vx=0;a.root.traverse(o=>{if(o.isMesh){me++;vx+=o.geometry.attributes.position.count;tr+=(o.geometry.index?o.geometry.index.count:o.geometry.attributes.position.count)/3}});
    const T=performance.now();for(let i=0;i<200;i++)a.anim(1/30,i/30,h,0);info={mesh:me,tris:tr,verts:vx,animMs:+((performance.now()-T)/200).toFixed(3),makeMs:+mk.toFixed(0),bones:a.root.children[0].children.find(o=>o.skeleton)?.skeleton.bones.length};
    out.push([s,cv.toDataURL('image/jpeg',.9)]);a.remove()}
  return {out,info}}"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=await b.new_page(viewport={'width':640,'height':480});pg.on('pageerror',lambda e:print('ERR',e));pg.on('console',lambda m:print('LOG',m.text[:1500]) if m.type =='error' and 'metalness' not in m.text else None)
    await pg.add_init_script("window.requestAnimationFrame=f=>0")
    await pg.goto('file://'+str(pathlib.Path(__file__).resolve().parent/'game.html'));await pg.wait_for_function('window.__game',polling=50,timeout=60000)
    r=await pg.evaluate(JS,[SUB,SH,N]);L=r['out'];c=min(4,len(L)) if len(L)!=6 else 3;R=(len(L)+c-1)//c;W=Image.new('RGB',(N*c,N*R));d=ImageDraw.Draw(W)
    for i,(nm,u) in enumerate(L):
      W.paste(Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))),(i%c*N,i//c*N));d.text((i%c*N+6,i//c*N+6),nm,fill=(255,255,255),font=ImageFont.truetype('DejaVuSans-Bold.ttf',14),stroke_width=2,stroke_fill=(0,0,0))
    W.save(OUT);print(OUT,r['info']);await b.close()
asyncio.run(main())
