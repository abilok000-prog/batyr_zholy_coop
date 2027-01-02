# fat_look.py : фаталити раскадровкасы.  python3 fat_look.py boss 'Пән,Пән|all' индекс 844x390 out_ [8]   |   python3 fat_look.py mob 'Пән' 0 844x390 out_
import asyncio,sys,base64,io,pathlib
from playwright.async_api import async_playwright
from PIL import Image,ImageDraw,ImageFont
KIND,SUBS,IDX,SIZE,OUT=sys.argv[1:6];W,H=map(int,SIZE.split('x'));IDX=int(IDX);ONE=int(sys.argv[6]) if len(sys.argv)>6 else 0   # ONE — бір кадрды толық өлшемде сақтау
ALL='Қазақстан тарихы,Дүниежүзі тарихы,Информатика,Физика,Химия,Биология,География,Математика,Математикалық сауаттылық,Оқу сауаттылығы,Ағылшын тілі,Құқық негіздері'
BOSS="""async([sub,idx])=>{const g=__game,G=g.G,out=[],cv=document.getElementById('cv');g.newGame(sub,idx);document.querySelector('.tut')?.remove();UI.closeBattle();
  const b=G.boss,h=G.hero,A=b.arena;for(const e of G.level.enemies)if(e.state!=='dead'){e.state='dead';e.t=9;e.actor.root.visible=false}
  h.x=A.x;h.z=A.z+b.radius+4;h.dir=Math.PI;g.cam.yaw=Math.PI;G.level.arena=A;b.state='open';b.open=9;b.quizT=9;g.cam.snap=true;for(let i=0;i<12;i++)g.frame(1/30,i>9);
  b.state='open';b.hp=1;b.winDmg=0;__fat.kill(G);const snap=n=>{out.push([n,cv.toDataURL('image/jpeg',.9)])};let real=0,calls=0,sent=0;
  for(let i=0;i<26;i++){g.frame(1/30,i>23)}snap('ask');G.input.pressed.attack=true;g.frame(1/30,false);if(!G.fat?.cut)return {err:'no cut'};
  const F=G.fat,E=F.E,B=E.boom,T=[.3,.62,1.02,1.4,1.85,2.2,B-.12,B+.1,B+.35,B+.75].sort((a,b)=>a-b);let k=0,ms=0,tris=0;
  for(let i=0;i<300&&G.fat;i++){const nxt=k<T.length&&F.t+1/30*F.rate>=T[k];const t0=performance.now();g.frame(1/30,nxt);ms+=performance.now()-t0;real+=1/30;if(nxt){calls=Math.max(calls,g.renderer.info.render.calls);snap(E.nm+' '+F.t.toFixed(2));k++}}
  for(let i=0;i<4;i++)g.frame(1/30,i>2);snap('end');return {out,real:+real.toFixed(2),mode:G.mode,hp:h.hp,calls,arm:G.arm}}"""
MOB="""async([sub,idx])=>{const g=__game,G=g.G,out=[],cv=document.getElementById('cv');g.newGame(sub);document.querySelector('.tut')?.remove();const h=G.hero;g.cam.snap=true;for(let i=0;i<4;i++)g.frame(1/30,i>2);
  for(let k=0;k<6;k++){for(const e of G.level.enemies){e.state='dead';e.t=9;e.actor.root.visible=false}g.frame(1/30,false);const e=g.makeEnemy(['minion','rogue','minion','brute','minion','shaman'][k],h.x+.3,h.z-2.6,5);e.state='chase';e.actor.root.visible=true;G.level.enemies.push(e);const o=g.makeEnemy('minion',h.x+4,h.z-6,5);o.state='chase';o.actor.root.visible=true;G.level.enemies.push(o);h.dir=Math.PI;
    for(let i=0;i<5;i++){h.hp=h.maxHp;e.cool=o.cool=9;g.frame(1/30,false)}e.x=h.x+.3;e.z=h.z-2.6;__fat.kill(G,e,k);let real=0;const T=[.1,.3,.5,.7,.9,1.25];let j=0;for(let i=0;i<48;i++){real+=1/30;const n=j<T.length&&real>=T[j];g.frame(1/30,n);if(n){out.push([k+' '+real.toFixed(2),cv.toDataURL('image/jpeg',.9)]);j++}}}
  return {out,mode:G.mode,hp:h.hp}}"""
def sheet(L,cols,name):
  s=min(1,(1690/cols)/W);w,h=int(W*s),int(H*s);R=(len(L)+cols-1)//cols;S=Image.new('RGB',(w*cols,h*R));d=ImageDraw.Draw(S);f=ImageFont.truetype('DejaVuSans-Bold.ttf',14)
  for i,(nm,u) in enumerate(L):
    x,y=i%cols*w,i//cols*h;S.paste(Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGB').resize((w,h)),(x,y));d.text((x+5,y+4),nm,fill=(255,255,255),font=f,stroke_width=2,stroke_fill=(0,0,0))
  S.save(name,quality=90)
  if ONE:Image.open(io.BytesIO(base64.b64decode(L[ONE][1].split(',')[1]))).convert('RGB').save(name.replace('.jpg','_%d.jpg'%ONE),quality=92)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=await b.new_page(viewport={'width':W,'height':H});pg.on('pageerror',lambda e:print('ERR',e));pg.on('console',lambda m:print('LOG',m.text[:700]) if m.type in('error','warning') and 'GPU stall' not in m.text else None)
    await pg.add_init_script("window.requestAnimationFrame=f=>0");await pg.goto('file://'+str(pathlib.Path(__file__).parent/'game.html'));await pg.wait_for_function('window.__game',polling=50,timeout=60000)
    for s in (ALL if SUBS=='all' else SUBS).split(','):
      r=await pg.evaluate(BOSS if KIND=='boss' else MOB,[s,IDX]);L=r.pop('out',[]);print(s,r,flush=True)
      if L:sheet(L,(4 if W>H else 6) if KIND=='boss' else 6,f"{OUT}{r.get('arm','mob')}.jpg")
    await b.close()
asyncio.run(main())
