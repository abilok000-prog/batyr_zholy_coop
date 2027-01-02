import asyncio,pathlib
from playwright.async_api import async_playwright
ROOT=pathlib.Path(__file__).resolve().parent
# destination алдына тіркегіш қоямыз
TAP='''window.requestAnimationFrame=f=>0;
const C=AudioContext,conn=AudioNode.prototype.connect;window.__peak=0;window.__sq=0;window.__n=0;window.__made=0;
AudioNode.prototype.connect=function(d,...a){if(d instanceof AudioDestinationNode){const c=this.context;if(!c.__tap){const s=c.createScriptProcessor(1024,2,2);
 s.onaudioprocess=e=>{for(let ch=0;ch<2;ch++)for(const v of e.inputBuffer.getChannelData(ch)){__peak=Math.max(__peak,Math.abs(v));__sq+=v*v;__n++}};conn.call(s,d);c.__tap=s}return conn.call(this,c.__tap)}return conn.call(this,d,...a)};
window.AudioContext=class extends C{constructor(){super();window.__made++}};'''
M='()=>{const r={peak:+__peak.toFixed(3),rms:+Math.sqrt(__sq/(__n||1)).toFixed(4)};__peak=0;__sq=0;__n=0;return r}'
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=user-gesture-required'])
    pg=await b.new_page(viewport={'width':640,'height':360});errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:m.type=='error' and errs.append(m.text))
    await pg.add_init_script(TAP)
    await pg.goto((ROOT/'game.html').as_uri());await pg.wait_for_function('window.__game',polling=50,timeout=90000)
    await pg.evaluate("()=>{UI.sfx('hit');UI.sfx('unknown')}")
    print('contexts before gesture',await pg.evaluate('__made'))
    await pg.mouse.click(5,5)
    await pg.evaluate('async()=>{await SND.ready}')
    print('state',await pg.evaluate('[SND.ctx.state,__made]'))
    names=await pg.evaluate('Object.keys(SOUND_DATA)');print('names',len(names))
    # әр нұсқаның декодталған шыңы мен деңгейі
    st=await pg.evaluate('''async()=>{const o={};for(const n in SOUND_DATA){o[n]=[];for(const s of SOUND_DATA[n].b){const a=Uint8Array.from(atob(s),c=>c.charCodeAt(0));
      const buf=await SND.ctx.decodeAudioData(a.buffer),d=buf.getChannelData(0);let p=0,q=0;for(const v of d){p=Math.max(p,Math.abs(v));q+=v*v}
      o[n].push([p,Math.sqrt(q/d.length),buf.duration,d.filter(v=>Math.abs(v)>=.999).length])}}return o}''')
    for n,l in st.items():
      print(f'{n:9} x{len(l)} peak {min(x[0] for x in l):.2f}-{max(x[0] for x in l):.2f} rms {min(x[1] for x in l):.3f} dur {max(x[2] for x in l):.2f} clip {sum(x[3] for x in l)}')
    silent=[]
    for n in names:
      await pg.evaluate(M)
      ok=await pg.evaluate('n=>SND.play(n)',n);await pg.wait_for_timeout(350);m=await pg.evaluate(M)
      if not ok or m['peak']<.03 or m['peak']>.99:silent.append((n,ok,m))
    print('bad playback',silent,'internal',await pg.evaluate('SND.errors'))
    # бәрі қатар: лимитер мен дауыс шегі
    await pg.wait_for_timeout(1800);await pg.evaluate(M)
    print('voices',await pg.evaluate("()=>{for(let i=0;i<3;i++)for(const n in SOUND_DATA)SND.play(n);return SND.voices}"))
    await pg.wait_for_timeout(1200);print('stress',await pg.evaluate(M))
    await pg.wait_for_timeout(1500)
    for n in ['ambient','battle']:
      await pg.evaluate(f'SND.{n}(true)');await pg.wait_for_timeout(2000);await pg.evaluate(M);await pg.wait_for_timeout(5000);print(n,await pg.evaluate(M));await pg.evaluate(f'SND.{n}(false)');await pg.wait_for_timeout(2500)
    await pg.evaluate(M);await pg.wait_for_timeout(500);print('after off',await pg.evaluate(M))
    print('pan',await pg.evaluate("()=>{SND.listener={x:0,z:0,yaw:Math.PI};const r=[SND.play('hit',{x:10,z:0}),SND.play('roar',{x:999,z:0}),SND.play('click',{vol:.5})];return r}"))
    await pg.evaluate('SND.ambient(true)');await pg.click('.mute');await pg.wait_for_timeout(600);await pg.evaluate(M)
    await pg.evaluate("UI.sfx('boss')");await pg.wait_for_timeout(500);print('muted',await pg.evaluate(M),await pg.evaluate("localStorage.getItem('batyr-snd-v1')"))
    await pg.reload();await pg.wait_for_function('window.__game',polling=50,timeout=90000);print('after reload muted',await pg.evaluate('SND.muted'))
    print('errs',errs[:5]);await b.close()
asyncio.run(main())
