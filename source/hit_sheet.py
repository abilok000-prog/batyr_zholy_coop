# hit_sheet.py out.jpg arm сценарий[,сценарий..] [yaw=150] : соққылардың ойын ішіндегі раскадровкасы.
#   сценарий: combo (басулы тұрады), air (секіріп соғу), dash (шапшаңдықтан соң), move (жүріп атады), enemy (жауға көрініс), boss (ашық жалмауыз)
import asyncio,sys,base64,pathlib,os
from playwright.async_api import async_playwright
D=pathlib.Path(__file__).parent
OUT,ARM,SC=sys.argv[1],sys.argv[2],sys.argv[3].split(',');YAW=float(sys.argv[4]) if len(sys.argv)>4 else 150;COLS=int(sys.argv[5]) if len(sys.argv)>5 else 8;EVERY=int(sys.argv[6]) if len(sys.argv)>6 else 0;KIND=sys.argv[7] if len(sys.argv)>7 else 'minion'
JS="""async([arm,scs,yaw,N,every,KIND])=>{const g=__game,{THREE,renderer,scene,camera}=g,G=g.G,S=232,rows=[];const cv=document.getElementById('cv');
 const A=__arms[arm],cam=new THREE.PerspectiveCamera(34,1,.1,300);renderer.setPixelRatio(1);
 for(const sc of scs){g.newGame('Қазақстан тарихы');UI.closeBattle();document.querySelector('.tut')?.remove();G.arm=arm;__setArm(G.hero.actor,arm);const h=G.hero,L=G.level;L.enemies.forEach(e=>{e.group=9999});
  h.dir=Math.PI;g.cam.yaw=Math.PI;const d=sc==='air'||sc==='dash'?(arm==='gavel'||1)?3.4:3:A.far?4.2:2.3,E=[];h.inv=99;
  if(sc==='boss'){G.boss.x=h.x;G.boss.z=h.z-3.4;G.boss.state='open';G.boss.open=60;G.boss.arena={...G.boss.arena,x:h.x,z:h.z};G.boss.hp=G.boss.maxHp=9999;L.arena=G.boss.arena}
  else for(const [x,z] of [[0,0],[1.5,.5],[-1.6,.6]]){const e=g.makeEnemy(KIND,h.x+x,h.z-d-z,-1);e.actor.root.visible=true;e.state='chase';e.hp=e.maxHp=500;e.cool=99;L.enemies.push(e)}
  for(let i=0;i<8;i++)g.frame(1/60,false);
  const dt=1/60;let f=0,n=0,row=[],last='';G.hero.inv=99;const K=every||(sc==='combo'||sc==='enemy'||sc==='boss'||sc==='move'?3:3),tot=N*K*(sc==='combo'?Math.max(2,Math.ceil(1.05*A.steps.reduce((s,q)=>s+q.dur*q.next,0)/dt/K/N)):sc==='enemy'||sc==='boss'?4:sc==='move'?2:2);
  G.input.pressed.jump=sc==='air';if(sc==='dash')G.input.pressed.dash=true;let done=false;
  renderer.setSize(S,S,false);
  for(f=0;f<tot;f++){G.boss.cool=9;h.inv=9;
    if(sc==='combo'||sc==='boss')G.input.attack=true;if(sc==='enemy')G.input.attack=f<(A.steps.length>2?70:60);if(sc==='move'){G.input.attack=true;G.input.right=true}
    if(sc==='air'&&f===12)G.input.pressed.attack=true;if(sc==='dash'&&f===6)G.input.pressed.attack=true;
    g.step(dt);if(f%K===0){const y=yaw*Math.PI/180+Math.PI,cx=h.x-Math.sin(0)*0,cz=h.z-1.1,R=sc==='boss'?13:sc==='enemy'?8.5:6.6;cam.position.set(cx+Math.sin(y)*R,sc==='boss'?4:2.5,cz+Math.cos(y)*R);cam.lookAt(cx,sc==='boss'?2:1.05,cz);cam.updateMatrixWorld();
      renderer.render(scene,cam);const c=document.createElement('canvas');c.width=c.height=S;const q=c.getContext('2d');q.drawImage(cv,0,0,S,S);q.font='bold 12px sans-serif';q.fillStyle='#fff';q.shadowColor='#000';q.shadowBlur=3;q.fillText(arm+' '+sc+' '+(f*dt).toFixed(2)+(h.act==='atk'?' #'+h.combo+' '+h.step.clip+' '+(h.t/h.step.dur/h.step.at).toFixed(2):' '+h.act),4,13);row.push(c)}}
  G.input.attack=G.input.right=false;while(row.length)rows.push(row.splice(0,N))}
 const o=document.createElement('canvas');o.width=S*N;o.height=S*rows.length;const c=o.getContext('2d');rows.forEach((r,j)=>r.forEach((m,i)=>c.drawImage(m,i*S,j*S)));return o.toDataURL('image/jpeg',.86)}"""
async def main():
  f=D/f'shots/tmp{os.getpid()}.html';f.write_text((D/'game.html').read_text().replace('window.__mk = makeBoss;','window.__mk=makeBoss;window.__setArm=setArm;'))
  try:
   async with async_playwright() as pw:
    b=await pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=await b.new_page(viewport={'width':300,'height':300});pg.on('pageerror',lambda e:print('ERR',e));pg.on('console',lambda m:print('LOG',m.text[:300]) if m.type=='error' else None)
    await pg.add_init_script("window.requestAnimationFrame=f=>0");await pg.goto('file://'+str(f));await pg.wait_for_function('window.__game',polling=50,timeout=60000)
    u=await pg.evaluate(JS,[ARM,SC,YAW,COLS,EVERY,KIND]);open(OUT,'wb').write(base64.b64decode(u.split(',')[1]));await b.close()
  finally:f.unlink()
asyncio.run(main())
