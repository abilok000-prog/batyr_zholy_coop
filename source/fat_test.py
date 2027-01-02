# fat_test.py : фаталити логикасының тексерісі (қадам қолмен жүреді): өзі басталуы, өткізу, кідіріс, шығу, жеңіліс, оқ, моб аяқтауы, бірлескен ойын
import asyncio,pathlib
from playwright.async_api import async_playwright
JS="""async()=>{const g=__game,G=g.G,R={},cv=document.getElementById('cv');const vis=()=>getComputedStyle(document.querySelector('.fat')).visibility;
 let sent=0;const push=G.events.push;const arm=()=>{const E=G.events,p=E.push.bind(E);E.push=(...a)=>{for(const e of a)if(e.type==='bossDead')sent++;return p(...a)}};
 const set=(i=0,sub='Физика')=>{sent=0;g.newGame(sub,i);arm();UI.kit.clear();const b=G.boss,h=G.hero,A=b.arena;h.x=A.x;h.z=A.z+b.radius+4;h.dir=Math.PI;G.level.arena=A;b.state='open';b.open=9;for(let k=0;k<4;k++)g.frame(1/30,false);b.state='open';b.open=9;b.hp=1;b.winDmg=0;return b};
 const run=(n,f)=>{for(let k=0;k<n;k++){f?.(k);g.frame(1/30,false)}},cam=()=>[...g.camera.position.toArray(),g.camera.fov].map(x=>+x.toFixed(2)),H=()=>g.scene.children.find(o=>o.isHemisphereLight).intensity;
 // 1. баспаса, өзі басталады; оқиға бір рет; оқ пен белгі батырды өлтірмейді
 {const b=set();__fat.kill(G);G.hero.hp=1;let t=0,cut=0;while(G.mode==='run'&&t<400){t++;g.frame(1/30,false);if(G.fat?.cut&&!cut)cut=t;if(t%20===5)G.level.shots.length}R.auto={cutAt:+(cut/30).toFixed(2),total:+(t/30).toFixed(2),mode:G.mode,sent,hp:G.hero.hp,dead:!!G.hero.dead,vis:vis(),cls:document.body.className};
  run(90);R.auto.after={sent,hemi:H(),mode:G.mode};document.querySelector('.card').click();run(160);R.auto.next={mode:G.mode,boss:G.bossIndex,hemi:H(),fov:g.camera.fov,heroVis:G.hero.actor.root.visible};}
 // 2. өткізу: жиі басу өткізбейді, жеке басу өткізеді
 {set();__fat.kill(G);run(20);G.input.pressed.attack=true;run(1);let t=0;const c=G.fat.cut;while(G.fat&&t<300){t++;if(t%5===0)G.input.pressed.attack=true;g.frame(1/30,false)}R.mash={cut:c,sec:+(t/30).toFixed(2),sent};
  set();__fat.kill(G);run(20);G.input.pressed.attack=true;run(1);t=0;while(G.fat&&t<300){t++;if(t===42)G.input.pressed.attack=true;g.frame(1/30,false)}run(2);R.skip={sec:+(t/30).toFixed(2),sent,mode:G.mode}}
 // 3. кідіріс: күй қатады, жалғасады
 {set();__fat.kill(G);run(20);G.input.pressed.attack=true;run(30);const t0=G.fat.t;G.mode='pause';run(60);const p={same:G.fat.t===t0,vis:vis(),cls:document.body.className};G.mode='run';run(140);R.pause={...p,mode:G.mode,sent}}
 // 4. ортасында мәзірге шығу, қайта бастау
 for(const at of [10,60,110]){const b=set(2);__fat.kill(G);run(20);G.input.pressed.attack=true;run(at);g.newGame('Химия',0);UI.kit.clear();run(40);R['quit'+at]={fat:!!G.fat,vis:vis(),cls:document.body.className,hemi:H(),fov:+g.camera.fov.toFixed(1),d:+g.camera.position.distanceTo(G.hero.actor.root.position).toFixed(1),mode:G.mode,shown:G.hero.actor.root.visible,time:(()=>{const x=G.hero.z;G.input.up=true;run(15);G.input.up=false;return +(x-G.hero.z).toFixed(1)})()}}
 // 5. жалмауызбен бір мезетте батыр да құлады
 {set();G.hero.dead=true;G.hero.deadT=0;G.hero.hp=0;__fat.kill(G);const f=!!G.fat;run(150);R.bothDead={fat:f,mode:G.mode,sent};}
 // 6. ірі дүркін: үлкен қадам (баяу құрылғы)
 {set(4);__fat.kill(G);let t=0;while(G.mode==='run'&&t<200){g.frame(.1,false);t++}R.slow={mode:G.mode,sent,frames:t}}
 // 7. моб аяқтауы: жиілігі, батыр зиян көрмейді
 {g.newGame('Физика',0);UI.kit.clear();const L=G.level,h=G.hero;let n=0,times=[],was=null,t=0,hurt=0,dur=0;run(4);
  for(;t<30*60;t++){let live=L.enemies.filter(e=>e.state==='chase'||e.state==='windup');if(live.length<3){const e=g.makeEnemy('minion',h.x+Math.random()*4-2,h.z-3,5);e.state='chase';e.x=h.x+Math.random()*4-2;e.z=h.z-3;e.actor.root.visible=true;L.enemies.push(e)}
   const m=__fat.mb,hp=h.hp;if(m&&!was){n++;times.push(+(t/30).toFixed(1))}if(m)dur++;was=m;if(t%9===0&&live[0]&&!m){__he(G,live[0],99,0,-1,true)}g.frame(1/30,false);if(m&&h.hp<hp)hurt++;h.hp=h.maxHp;h.inv=0}
  R.mob={n,times,hurt,avg:+(dur/30/n).toFixed(2),mode:G.mode}}
 return R}"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=await b.new_page(viewport={'width':844,'height':390});pg.on('pageerror',lambda e:print('ERR',e));pg.on('console',lambda m:print('LOG',m.text[:400]) if m.type=='error' else None)
    await pg.add_init_script("window.requestAnimationFrame=f=>0");await pg.goto('file://'+str(pathlib.Path(__file__).parent/'game.html'));await pg.wait_for_function('window.__game',polling=50,timeout=60000)
    for k,v in (await pg.evaluate(JS.replace('__he(','__fat.he('))).items():print(k,v)
    await b.close()
asyncio.run(main())
