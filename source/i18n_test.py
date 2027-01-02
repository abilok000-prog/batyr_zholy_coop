# Тіл тексерісі.
#   python3 i18n_test.py scan       — бастапқы кодтағы аудармасыз көрінетін қазақша жолдар (браузерсіз)
#   python3 i18n_test.py q          — 216×2 сұрақ және тіл ауыстыру
#   python3 i18n_test.py ru|en [pc port land]  — барлық экран: қалған қазақша мәтін, қиылған мәтін, консоль қатесі, скриншот shots/i18n_*
import asyncio,os,re,sys,pathlib,json
D=os.path.dirname(os.path.abspath(__file__));U='file://'+D+'/game.html';OUT=D+'/shots/';os.makedirs(OUT,exist_ok=True)
ARGS=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
CYR=re.compile('[\u0400-\u04ff]')

# ---------- scan ----------
def strings(src):
    i=0;n=len(src);prev='';out=[];line=1
    while i<n:
        c=src[i]
        if c=='\n':line+=1;i+=1;continue
        if src.startswith('//',i):
            j=src.find('\n',i);i=n if j<0 else j;continue
        if src.startswith('/*',i):
            j=src.find('*/',i+2);j=n if j<0 else j+2;line+=src.count('\n',i,j);i=j;continue
        if c in '\'"`':
            j=i+1
            while j<n and src[j]!=c:j+=2 if src[j]=='\\' else 1
            out.append((line,src[i+1:j]));line+=src.count('\n',i,j);i=j+1;prev='a';continue
        if c=='/' and (prev=='' or prev in '(,=:[!&|?{};+-*%<>~^' or re.search(r'\breturn\s*$',src[max(0,i-8):i])):
            j=i+1;cls=False
            while j<n and src[j]!='\n':
                if src[j]=='\\':j+=2;continue
                if src[j]=='[':cls=True
                elif src[j]==']':cls=False
                elif src[j]=='/' and not cls:break
                j+=1
            i=j+1;prev='a';continue
        if not c.isspace():prev=c
        i+=1
    return out
SKIP_FILES={'q.js','q-ru.js','q-en.js','i18n-dict.js','sounds.js','glyphs.js'}
def scan():
    dict_src=pathlib.Path(D,'src/i18n-dict.js').read_text()
    keys=set(re.findall(r"^'((?:[^'\\]|\\.)*)':\['(?:[^'\\]|\\.)+','(?:[^'\\]|\\.)+'\]",dict_src,re.M))
    miss=[]
    for f in sorted(pathlib.Path(D,'src').glob('*.js')):
        if f.name in SKIP_FILES:continue
        for line,s in strings(f.read_text()):
            s=re.sub(r'//[^\n]*','',s) if '\n' in s else s            # шейдер ішіндегі түсініктеме
            if not CYR.search(s) or s in keys:continue
            if len(s)==1 or s in ('ҚАЗ','РУС','Қазақша','Русский'):continue   # ұқсас әріптер, тіл батырмалары
            if f.name=='skins.js' and s.endswith(': '):continue          # әзірлеуші қатесі
            miss.append(f'{f.name}:{line}: {s[:90]}')
    print('кілт',len(keys),'аудармасыз жол',len(miss));print('\n'.join(miss))
    return not miss

# ---------- браузер ----------
SEED='''(()=>{if(localStorage.getItem('batyr-profile-v1'))return;const s={v:1,name:'Aidana',group:'11A',asked:true,last:'Физика',xp:1340,right:86,kills:140,stage:{'Физика':2},stats:{'Физика':[31,6],'Химия':[40,9],'Математикалық сауаттылық':[15,11]},
 bosses:{'Физика':[0,1],'Химия':[0,1,2,3,4]},medals:{4:1,12:2},notes:NOTES};localStorage.setItem('batyr-profile-v1',JSON.stringify(s))})()'''
# ойдан шығарылған ойыншылар, тек тексеруге
CLOUD='''window.claude={use:async n=>n==='room'?null:n==='user'?{id:async()=>'me-1'}:{collection:()=>({onSnapshot:f=>{setTimeout(()=>f({docs:[
 ['a',{name:'Test One',group:'11A',xp:5200,arm:'gavel',medals:[0,1,3,12,14],at:{},stats:{'Физика':[90,10],'Химия':[20,30]},stage:{'Физика':5}}],
 ['b',{name:'Test Two',group:'11A',xp:900,arm:'sabre',medals:[],stats:{'Физика':[9,1]},stage:{}}],['c',{name:'Test Three',group:'11A',xp:300,arm:'spear',medals:[1],stats:{},stage:{}}],['d',{name:'Test Four',group:'11A',xp:100,arm:'spear',medals:[],stats:{},stage:{}}]
 ].map(([id,d])=>({id,data:()=>d}))}),30);return ()=>{}}}),doc:()=>({set:async()=>{},delete:async()=>{}})}};'''
# көрінетін мәтін мен атрибуттар
TEXTS='''()=>{const o=[],vis=e=>{const r=e.getBoundingClientRect();return r.width&&r.height&&getComputedStyle(e).visibility!=='hidden'};
 const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode())){const p=n.parentElement;if(p.closest('script,style,.langs'))continue;if(p.tagName==='OPTION'||vis(p))o.push(n.textContent.trim())}
 for(const e of document.querySelectorAll('#ui *,#fx *')){if(e.closest('.langs')||!vis(e))continue;for(const a of ['aria-label','title','placeholder','data-name'])if(e.getAttribute(a))o.push(e.getAttribute(a))}
 return o.filter(Boolean)}'''
CLIP='''()=>{const o=[];for(const e of document.querySelectorAll('#ui button,#ui h1,#ui h2,#ui h3,#ui p,#ui span,#ui small,#ui b,#ui dt,#ui em,#ui input,#ui kbd,#ui select,#fx .gatehint,#fx b')){const r=e.getBoundingClientRect(),cs=getComputedStyle(e);
  if(!r.width||cs.visibility==='hidden'||e.closest('.board,.hidden,[hidden]'))continue;const name=String(e.className||e.tagName),t=e.textContent.trim().slice(0,30);
  if(r.left<-1||r.right>innerWidth+1)o.push(['экраннан шықты',name,t,r.left|0,r.right|0]);
  if(e.clientWidth&&e.scrollWidth>e.clientWidth+2&&!/spell/.test(name)&&e.tagName!=='INPUT'&&e.tagName!=='SELECT')o.push(['сыймады',name,t,e.scrollWidth,e.clientWidth]);
  if(e.tagName==='BUTTON'&&e.clientHeight&&e.scrollHeight>e.clientHeight+3&&!/spell|arm|person|step|card|locked/.test(name))o.push(['биіктігі сыймады',name,t,e.scrollHeight,e.clientHeight]);
  if(e.tagName==='INPUT'&&e.placeholder&&!e.value){const c=document.createElement('canvas').getContext('2d');c.font=cs.font;if(c.measureText(e.placeholder).width>e.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight)+2)o.push(['placeholder',name,e.placeholder])}}
 for(const e of document.querySelectorAll('.home .subject .name')){const n=e.firstChild;if(!n)continue;let i=0;for(const w of n.textContent.split(' ')){const g=document.createRange();g.setStart(n,i);g.setEnd(n,i+w.length);if(g.getClientRects().length>1)o.push(['сөз бөлінді',w]);i+=w.length+1}}
 const m=document.querySelectorAll('.map-view .city>span');for(const s of m){const r=s.getBoundingClientRect(),b=s.closest('.board').getBoundingClientRect();if(r.left<b.left-1||r.right>b.right+1)o.push(['қала атауы картадан шықты',s.textContent])}
 return o}'''
# қазақ тілін тексеретін сұрақтардағы қазақша нысан — аудармада әдейі қалады
def kazakh_left(lang,texts,objects):
    bad=[]
    for t in texts:
        s=t
        for x in [*objects,'11А']:s=s.replace(x,'')     # сынып аты — ойыншының дерегі
        if lang=='en' and CYR.search(s):bad.append(t[:70])
        if lang=='ru' and re.search('[ӘәҒғҚқҢңӨөҰұҮүҺһІі]',s):bad.append(t[:70])
    return bad
async def newpage(b,w,h,touch,lang,cloud=True):
    c=await b.new_context(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch);pg=await c.new_page();pg.errs=[]
    pg.on('pageerror',lambda e:pg.errs.append(str(e)));pg.on('console',lambda m:pg.errs.append(m.text) if m.type=='error' else None)
    q=pathlib.Path(D,'src/q.js').read_text().split('"Физика":[')[1].split('"\n]')[0].split('",\n')
    notes=[{'s':'Физика','q':x.strip().strip('"').split('|')[0]} for x in q[:4]]
    await pg.add_init_script("window.requestAnimationFrame=f=>0;"+(f"localStorage.getItem('batyr-lang-v1')||localStorage.setItem('batyr-lang-v1','{lang}');" if lang else '')+SEED.replace('NOTES',json.dumps(notes,ensure_ascii=False))+';'+(CLOUD if cloud else ''))
    await pg.goto(U);await pg.wait_for_function('window.__game',polling=50,timeout=60000);return c,pg
async def tour(b,lang,tag,w,h,touch):
    c,pg=await newpage(b,w,h,touch,lang);ev=pg.evaluate;left={};cut={};n=0
    async def s(name,k=30,keep=False,objects=()):
        nonlocal n;n+=1
        await ev("n=>{for(let i=0;i<n;i++)__game.frame(1/30,i===n-1)}",k);await pg.wait_for_timeout(450)
        if keep:await pg.screenshot(path=OUT+f'i18n_{lang}_{tag}_{name}.png')
        r=kazakh_left(lang,await ev(TEXTS),objects)
        if r:left[name]=r[:6]
        r=await ev(CLIP)
        if r:cut[name]=r[:5]
    await s('menu',keep=True);await ev("()=>{document.querySelector('.is-menu').scrollTop=9999}");await s('menu_end',2,keep=True)
    for t in ['stats','medals','look','arm']:await ev("t=>SCREENS.profile(t)",t);await s('profile_'+t,2,keep=t in('stats','look'))
    await ev("()=>SCREENS.settings()");await s('settings',2,keep=True)
    await ev("()=>SCREENS.notes(SCREENS.home)");await s('notes',2);await ev("()=>document.querySelector('.cta').click()");await s('practice',2,keep=True)
    await ev("()=>{SCREENS.rating();document.querySelector('.scope [data-v=all]').click()}");await s('rating',2,keep=True)
    for k in ['right','acc','medals']:await ev("k=>document.querySelector('.sort [data-v='+k+']').click()",k);await s('rating_'+k,1)
    await ev("()=>document.querySelector('.which [data-v=class]').click()");await s('class',1,keep=True);await ev("()=>{document.querySelector('.sheet-body').scrollTop=99999}");await s('class_end',1)
    await ev("()=>{document.querySelector('.which [data-v=list]').click();document.querySelector('.step').click()}");await s('other',2)
    await ev("()=>SCREENS.map('Физика')");await s('map',keep=True)
    await ev("()=>{UI.showMenu();__coop.lobby()}");await s('coop_lobby',2,keep=True)
    await ev("()=>__coop.create()");await ev("()=>__coop.room()");await s('coop_room',2,keep=True);await ev("()=>{__coop.close();UI.showMenu()}")
    await ev("()=>document.querySelector('.launch .cta').click()");await s('run',12,keep=True)
    await ev("()=>{const G=__game.G;G.streak=4;G.hero.spell='fire';G.boss.hp-=1}");await s('hud',3)
    await ev("()=>document.querySelector('.gear').click()");await s('pause',2,keep=True)
    await ev("()=>[...document.querySelectorAll('.set button.plain')][0].click()");await s('hud_edit',2,keep=True);await ev("()=>document.querySelector('.editor .ok').click()")
    await ev("()=>{document.querySelector('.sheet .cta').click();const G=__game.G;G.events.push({type:'quiz'})}");await s('quiz',2)
    await ev("()=>{UI.closeBattle();__game.G.mode='run'}")
    # ең ұзын екі сұрақ (мәтіні мен нұсқалары бірге)
    for i in range(2):
        objs=await ev('''i=>{const G=__game.G,len=r=>{const t=LANG.q(r);return r.split('|').reduce((a,x)=>a+t(x).length,0)};
          const [s,raw]=Object.entries(BANK).filter(([s])=>s!=='Оқу сауаттылығы').flatMap(([s,l])=>l.map(r=>[s,r])).sort((a,b)=>len(b[1])-len(a[1]))[i];
          const [q,...o]=raw.split('|');G.mode='quiz';UI.battle(G,{raw,q,options:o,answer:0},()=>{});return []}''',i)
        await s(f'quiz_long{i}',2,keep=i==0);await ev("()=>{UI.closeBattle();__game.G.mode='run'}")
    await ev("()=>{const G=__game.G;for(let i=0;i<9;i++)PROFILE.track('answer',{ok:true,subject:'Физика',q:BANK['Физика'][0]});PROFILE.track('answer',{ok:false,subject:'Физика',q:BANK['Физика'][7]});G.boss.dead=true;G.boss.hp=0;G.events.push({type:'bossDead'})}");await s('award',3,keep=True)
    await ev("()=>{let n=0;while(document.querySelector('.award-ok')&&n++<9)document.querySelector('.award-ok').click()}");await s('reward',3,keep=True)
    await ev("()=>document.querySelector('.card').click()");await s('journey',38);await s('journey_in',45,keep=True);await s('zone',38,keep=True)
    await ev("()=>{const G=__game.G;G.boss.state='open';G.boss.open=5;G.level.arena=G.boss.arena}");await s('shield_hint',1)
    await ev("()=>{const G=__game.G;G.level.arena=null;G.events.push({type:'heroDead'})}");await s('lose',3,keep=True)
    await ev("()=>{const G=__game.G;UI.end(true,G.stats,()=>{})}");await s('win',3,keep=True)
    print(f'{lang} {tag}: экран {n}\n  қалған қазақша: {json.dumps(left,ensure_ascii=False)}\n  қиылған: {json.dumps(cut,ensure_ascii=False)}\n  қате: {pg.errs[:4]}');await c.close()
async def questions(b):
    c,pg=await newpage(b,1366,768,False,None);ev=pg.evaluate
    r=await ev('''()=>{const bad=[],digits=s=>(s.replace(/[₀-₉⁰-⁹²³¹]/g,'').match(/\\d+/g)||[]).sort().join(' ');let n=0;
      for(const [lang,B] of [['ru',BANK_RU],['en',BANK_EN]])for(const s in BANK){if(B[s]?.length!==BANK[s].length)bad.push([lang,s,'саны']);
        BANK[s].forEach((raw,i)=>{const a=raw.split('|'),t=(B[s][i]||'').split('|');n++;
          if(t.length!==5||t.some(x=>!x.trim()))bad.push([lang,s,i,'5 бөлік емес']);
          if(new Set(t.slice(1).map(x=>x.trim().toLowerCase())).size!==4)bad.push([lang,s,i,'нұсқа қайталанды',t]);
          a.forEach((x,j)=>{if(j&&digits(x)!==digits(t[j]||''))bad.push([lang,s,i,'сан өзгерді',x,t[j]])})})}
      return [n,bad.slice(0,12),bad.length]}''')
    print('сұрақ тексерілді',r[0],'мәселе',r[2],r[1])
    # ауыстырғыш: бірінші экран, кідіріс, қайта ашу
    state="()=>[document.documentElement.lang,document.querySelector('.home h1')?.textContent,document.querySelector('.launch .cta')?.textContent,document.querySelector('.coop-open b')?.textContent,document.querySelector('.questline').textContent]"
    print('қазақша',await ev(state))
    await pg.click('.home .langs [lang=ru]');print('РУС басылды',await ev(state))
    await pg.click('.home .langs [lang=en]');print('ENG басылды',await ev(state))
    await pg.locator('.launch .cta').click();await ev("()=>__game.frame(1/30,true)");await pg.click('.gear')
    await pg.click('.set .langs [lang=ru]');await ev("()=>__game.frame(1/30,true)")
    print('кідірісте РУС',await ev("()=>[__game.G.mode,document.querySelector('.sheet-head h2').textContent,document.querySelector('.pad-attack').textContent,document.querySelector('.foe b').textContent,document.querySelector('.spell').dataset.name]"))
    await ev("()=>{document.querySelector('.set-row .cta').click();__game.frame(1/30,true)}")   # анимация кезінде тышқанмен басу headless-те сенімсіз (бастапқы нұсқада да)
    print('ойынға оралды',await ev("()=>[__game.G.mode,document.querySelector('.gatehint').textContent]"))
    # бірлескен ойын: сұрақ түпнұсқамен келеді, әркім өз тілінде көреді
    print('аударма түпнұсқа бойынша',await ev("()=>{const raw=BANK['Физика'][0],t=LANG.q(raw);return raw.split('|').map(t)}"))
    await pg.reload();await pg.wait_for_function('window.__game',polling=50,timeout=60000)
    print('қайта ашқанда',await ev(state),'қате',pg.errs[:4]);await c.close()
async def main(what):
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=ARGS)
        if what[0]=='q':await questions(b)
        else:
            J={'pc':(1366,768,False),'port':(390,844,True),'land':(844,390,True)}
            r=await asyncio.gather(*[tour(b,what[0],k,*J[k]) for k in what[1:] or J],return_exceptions=True)
            for x in r:
                if x:print('ҚАТЕ',repr(x)[:900])
        await b.close()
if sys.argv[1:2]==['scan']:sys.exit(0 if scan() else 1)
asyncio.run(main(sys.argv[1:] or ['q']))
