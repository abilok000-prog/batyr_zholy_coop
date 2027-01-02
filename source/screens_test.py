# экрандар: суреттер (3 өлшем), сақталу, жалған бұлт, карта, медаль, дәптер
import asyncio,os,sys
from playwright.async_api import async_playwright
D=os.path.dirname(os.path.abspath(__file__));U='file://'+D+'/game.html';OUT=D+'/shots/';os.makedirs(OUT,exist_ok=True)
ARGS=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
SEED='''(()=>{if(localStorage.getItem('batyr-profile-v1'))return;const s={v:1,name:'Айдана',asked:true,last:'Физика',xp:1340,right:86,kills:140,stage:{'Физика':2,'Химия':0},stats:{'Физика':[31,6],'Химия':[40,9],'Математика':[15,11]},
 bosses:{'Физика':[0,1],'Химия':[0,1,2,3,4]},medals:{4:1,12:2},notes:BANKQ};localStorage.setItem('batyr-profile-v1',JSON.stringify(s))})()'''
CLOUD='''window.__w=[];window.__del=0;window.__subs=0;window.claude={use:async n=>n==='user'?{id:async()=>'me-1'}:{
  collection:p=>({onSnapshot:(f)=>{window.__subs++;window.__push=rows=>f({metadata:{fromCache:false},docs:rows.map(([id,d])=>({id,data:()=>d}))});setTimeout(()=>window.__push(window.__rows),30);return ()=>{}}}),
  doc:p=>({set:async d=>{window.__w.push([p,d,performance.now()])},delete:async()=>{window.__del++}})}};
window.__rows=[['a',{name:'Нұрлан',xp:5200,arm:'gavel',look:{},medals:[0,1,3,12,14],stats:{'Физика':[90,10]},stage:{'Физика':5}}],['me-1',{name:'Айдана',xp:1340,arm:'tesla',medals:[4,12],stats:{},stage:{}}],
 ['x',{name:'<img src=x onerror=window.__xss=1>',xp:'9e9',arm:'<b>',look:{hat:'evil'},medals:['z',99,2,2,-1],stats:{'Физика':['a',-5]},stage:'no'}],['y',{name:42,xp:9}],['z',null],['w',{name:'Өте ұзын есімді ойыншы батыр '.repeat(30),xp:1e99,medals:[1]}]]'''
async def page(b,w,h,touch=False,seed=True,cloud=False):
    c=await b.new_context(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch);pg=await c.new_page();pg.errs=[]
    pg.on('pageerror',lambda e:pg.errs.append(str(e)));pg.on('console',lambda m:pg.errs.append(m.text) if m.type=='error' else None)
    q=open(D+'/src/q.js').read().split('"Физика":[')[1].split('"\n]')[0].split('",\n');qs=[x.strip().strip('"').split('|')[0] for x in q[:4]]
    import json
    await pg.add_init_script("window.requestAnimationFrame=f=>0;"+(SEED.replace('BANKQ',json.dumps([{'s':'Физика','q':x} for x in qs],ensure_ascii=False)) if seed else '')+(';'+CLOUD if cloud else ''))
    await pg.goto(U);await pg.wait_for_function('window.__game',polling=50,timeout=60000);return c,pg
async def shot(pg,n,steps=30):
    await pg.evaluate("n=>{for(let i=0;i<n;i++)__game.frame(1/30,i===n-1)}",steps);await pg.wait_for_timeout(700);await pg.screenshot(path=OUT+n+'.png')
CLIP='''()=>{const o=[];for(const e of document.querySelectorAll('#ui button,#ui h1,#ui h2,#ui p,#ui .subject .name,#ui b,#ui input')){const r=e.getBoundingClientRect();if(!r.width||getComputedStyle(e).visibility==='hidden')continue;
  if(r.left<-1||r.right>innerWidth+1)if(!e.closest('.board'))o.push([e.className||e.tagName,e.textContent.slice(0,20),r.left|0,r.right|0])
  if(e.scrollWidth>e.clientWidth+2&&e.clientWidth&&!e.closest('.board')&&getComputedStyle(e).textOverflow!=='ellipsis')o.push(['сыймады',e.className||e.tagName,e.textContent.slice(0,24)])}return o}'''
async def tour(b,tag,w,h,touch):
    c,pg=await page(b,w,h,touch);bad={}
    async def s(n,k=30):
        await shot(pg,f'{tag}_{n}',k);r=await pg.evaluate(CLIP)
        if r:bad[n]=r[:4]
    ev=pg.evaluate
    await s('1menu')
    if tag!='pc':
        await ev("()=>{document.querySelector('.is-menu').scrollTop=9999}");await s('1menu_end',2)
    for t in ['stats','medals','arm']:await ev("t=>SCREENS.profile(t)",t);await s('2profile_'+t)
    # киім: уақытша дерек тек осы тексеруде
    await ev('''()=>{UI.kit.api.LOOKS.length||UI.kit.api.LOOKS.push({id:'cape',name:'Шапан',options:[{id:'red',name:'Қызыл',color:0xc0182c},{id:'blue',name:'Көк',color:'#1c5fd0'},{id:'gold',name:'Алтын',color:'#e8b13a',need:{level:9}}]},{id:'hat',name:'Бас киім',options:[{id:'helm',name:'Дулыға'},{id:'fur',name:'Тымақ'},{id:'crown',name:'Тәж',need:{medal:13}}]});SCREENS.profile('look');document.querySelector('.option:nth-child(2)').click()}''');await s('2profile_look')
    await ev("()=>SCREENS.settings()");await s('3settings')
    await ev("()=>SCREENS.notes(SCREENS.home)");await s('4notes');await ev("()=>document.querySelector('.cta').click()");await s('4practice',2)
    await ev("()=>SCREENS.rating()");await s('5rating_off',2)
    await ev("()=>SCREENS.map('Физика')");await s('6map')
    await ev("()=>{UI.showMenu();document.querySelector('.launch .cta').click()}");await s('7run',12)
    await ev("()=>SCREENS.settings()");await s('7pause',2)
    await ev("()=>{document.querySelector('.sheet .cta').click();const g=__game,G=g.G;G.events.push({type:'quiz'})}");await s('8quiz',2)
    await ev("()=>{UI.closeBattle();const G=__game.G;G.mode='run';for(let i=0;i<5;i++)PROFILE.track('answer',{ok:i!==1,subject:'Физика',q:BANK['Физика'][i+6]});G.stats.right=13;G.stats.wrong=1;for(let i=0;i<9;i++)PROFILE.track('answer',{ok:true,subject:'Физика',q:BANK['Физика'][0]});G.boss.dead=true;G.boss.hp=0;G.events.push({type:'bossDead'})}");await s('9award',3)
    n=await ev("()=>{let n=0;while(document.querySelector('.award-ok')&&n<9){document.querySelector('.award-ok').click();n++}return n}");await s('9reward',3)
    await ev("()=>document.querySelector('.card').click()");await s('9map_go',38);await s('9map_in',45);await s('9zone',38)
    m=await ev("()=>[__game.G.mode,__game.G.bossIndex,PROFILE.data.stage['Физика']]")
    await ev("()=>{const G=__game.G;G.events.push({type:'heroDead'})}");await s('9lose',3)
    print(tag,'медаль',n,'mode/boss/stage',m,'сыймағаны',bad,'errs',pg.errs[:4]);await c.close()
async def first(b):
    c,pg=await page(b,1366,768,seed=False);await shot(pg,'pc_0first')
    await pg.fill('.ask input','  Нұр  <b>ай</b> ');await pg.keyboard.press('Enter')
    name=await pg.evaluate("()=>[PROFILE.data.name,document.querySelector('.who-name').textContent,!!document.querySelector('.ask')]")
    # ойын: бірінші жалмауызды жеңіп, бетті қайта ашу
    await pg.get_by_text('Химия',exact=True).click();await pg.locator('.launch .cta').click()
    await pg.evaluate("()=>{const G=__game.G;for(let i=0;i<4;i++)PROFILE.track('answer',{ok:i<3,subject:G.subject,q:BANK[G.subject][i]});G.boss.dead=true;G.events.push({type:'bossDead'});__game.step(1/30);document.querySelector('.card').click();for(let i=0;i<130;i++)__game.step(1/30)}")
    await pg.reload();await pg.wait_for_function('window.__game',polling=50,timeout=60000)
    r=await pg.evaluate("()=>[PROFILE.data.name,PROFILE.data.xp,PROFILE.data.stage,PROFILE.data.notes.length,document.querySelector('.launch .cta').textContent,document.querySelector('.where').textContent]")
    # пернетақта: Esc, Tab, кідіріс
    await pg.locator('.launch .cta').click();await pg.evaluate("()=>__game.frame(1/30,false)");s0=await pg.evaluate("()=>[__game.G.mode,__game.G.bossIndex,__game.G.boss.index]")
    await pg.keyboard.press('Escape');a=await pg.evaluate("()=>{const z=__game.G.t;__game.step(1/30);return [__game.G.mode,!!document.querySelector('.sheet')]}")
    await pg.keyboard.press('Escape');e=await pg.evaluate("()=>[__game.G.mode,!!document.querySelector('.sheet')]")
    await pg.keyboard.press('Escape');await pg.get_by_text('HUD баптау',exact=True).click();h=await pg.evaluate("()=>__game.G.mode");await pg.get_by_text('Дайын',exact=True).click()
    await pg.get_by_text('Мәзірге шығу',exact=True).click();x=await pg.evaluate("()=>[__game.G.mode,!!document.querySelector('.home')]")
    print('аты',name,'\n қайта ашқанда',r,'\n жалғастыру',s0,'esc',a,e,'hud',h,'мәзір',x,'errs',pg.errs[:4]);await c.close()
    # localStorage жабық
    c=await b.new_context(viewport={'width':1366,'height':768});pg=await c.new_page();er=[];pg.on('pageerror',lambda e:er.append(str(e)))
    await pg.add_init_script("window.requestAnimationFrame=f=>0;Object.defineProperty(window,'localStorage',{get(){throw new Error('жабық')}})")
    await pg.goto(U);await pg.wait_for_function('window.__game',polling=50,timeout=60000);await pg.evaluate("()=>{PROFILE.data.name='А';PROFILE.save();SCREENS.profile()}")
    print('localStorage жоқ: errs',er);await c.close()
    # бүлінген дерек
    c=await b.new_context(viewport={'width':1366,'height':768});pg=await c.new_page();er=[];pg.on('pageerror',lambda e:er.append(str(e)))
    await pg.add_init_script("window.requestAnimationFrame=f=>0;localStorage.setItem('batyr-profile-v1',JSON.stringify({v:1,name:{},look:5,xp:'aa',stage:[9],stats:{'Физика':'x'},medals:null,notes:[null,{s:'Физика',q:'жоқ'}],quests:{list:[1,2,3],seq:'a'},bosses:{'Физика':{}},arm:7}))")
    await pg.goto(U);await pg.wait_for_function('window.__game',polling=50,timeout=60000)
    print('бүлінген дерек:',await pg.evaluate("()=>{SCREENS.profile('stats');SCREENS.profile('arm');return PROFILE.data.quests.list.length}"),'errs',er);await c.close()
async def cloud(b):
    c,pg=await page(b,1366,768,cloud=True);ev=pg.evaluate
    await pg.wait_for_timeout(700);w0=await ev("()=>__w.length")
    await ev("()=>SCREENS.rating()");await pg.wait_for_timeout(200)
    none=await ev("()=>[!document.querySelector('.ask-group').hidden,document.querySelectorAll('.person,.step').length]")
    await ev("()=>document.querySelector('.scope [data-v=all]').click()");await shot(pg,'pc_5rating',2)
    rows=await ev("()=>[...document.querySelectorAll('.rating-content .person,.rating-content .step')].map(e=>e.textContent.slice(0,60))")
    await ev("()=>[...document.querySelectorAll('.step')].find(e=>e.textContent.includes('Нұрлан')).click()");await shot(pg,'pc_5other',25)
    print('сыныпсыз:',none)
    await ev("()=>{SCREENS.profile('stats');document.querySelector('.switch').click()}");await pg.wait_for_timeout(700)
    w1=await ev("()=>__w.map(x=>[x[0],JSON.stringify(x[1]).slice(0,230)])")
    await ev("()=>{for(let i=0;i<50;i++)PROFILE.track('kill',{})}");await pg.wait_for_timeout(1500);w2=await ev("()=>__w.length")
    await pg.wait_for_timeout(20000);w3=await ev("()=>__w.map(x=>x[2]|0)");await pg.wait_for_timeout(300)
    await ev("()=>document.querySelector('.switch').click()");await pg.wait_for_timeout(20500)
    print('бұлт: рұқсатсыз жазу',w0,'\n тізім',rows,'\n жазу',w1,'\n бірден',w2,'20 с кейін',w3,'өшіру',await ev("()=>[__del,__w.length,__subs,window.__xss]"),'errs',pg.errs[:4]);await c.close()
def players(n):
    import random;R=random.Random(n);now=1798000000000;out=[]   # ойдан шығарылған, тек тексеруге
    for i in range(n):
        g=['11A',' 11 а','11Б','ис-24-6k',''][i%5] if n>3 else '11a'
        med=sorted(R.sample(range(16),R.randint(0,5)))
        out.append(['p%d'%i,{'name':'Сынақ %d'%(i+1),'group':g,'xp':R.randint(50,6000),'arm':'gavel','medals':med,'at':{str(m):now-R.randint(0,10**8) for m in med},
          'stats':{s:[R.randint(0,60),R.randint(0,20)] for s in R.sample(['Физика','Химия','Математика','Информатика'],2)},'stage':{'Физика':R.randint(0,5)}}])
    return out
JUNK=[['j1',None],['j2',{'name':{}}],['j3',{'name':'<img src=x onerror=window.__xss=1>','group':'<img src=x onerror=window.__xss=1>','xp':'9e9','at':'no','medals':'x','stats':[1]}],
  ['j4',{'name':'Ұзын есім '*40,'group':'Ұ'*500,'xp':1e99,'medals':[1,1,99],'at':{'1':1e99}}],['j5',{'name':'Ескі жазба','xp':10}]]
async def rating(b,tag,w,h,touch):
    c,pg=await page(b,w,h,touch,cloud=True);ev=pg.evaluate;bad={};out={}
    await ev("()=>{PROFILE.data.group=PROFILE.group('11a');PROFILE.save();SCREENS.rating()}");await pg.wait_for_timeout(200)
    async def s(n):
        await shot(pg,f'{tag}_r{n}',2);r=await ev(CLIP)
        if r:bad[n]=r[:4]
    q="()=>[document.querySelectorAll('.rating-content .step').length,document.querySelectorAll('.rating-content .person').length,!document.querySelector('.my-pin').hidden,document.querySelector('.rating-content .note')?.textContent.slice(0,40)||'']"
    for n in [0,1,3,40]:
        await ev("r=>__push(r)",players(n)+(JUNK if n==40 else []));await pg.wait_for_timeout(200);await s(str(n));out[n]=await ev(q)
    await ev("()=>document.querySelector('.scope [data-v=all]').click()");await pg.wait_for_timeout(200);await s('all');out['all']=await ev(q)
    await ev("()=>document.querySelector('.rating-content .people li:nth-child(8)').scrollIntoView()");await pg.wait_for_timeout(200);await s('scroll');out['scroll']=await ev(q)
    await ev("()=>{const e=document.querySelector('.sheet-body');e.scrollTop=99999}");await pg.wait_for_timeout(200);await s('end')
    sorts={}
    for k in ['right','acc','medals','xp']:
        sorts[k]=await ev("k=>{document.querySelector('.sort [data-v='+k+']').click();return [...document.querySelectorAll('.rating-content .score b')].slice(0,5).map(e=>e.textContent)}",k)
    sub=await ev("()=>{const p=document.querySelector('.pick');p.value='Химия';p.dispatchEvent(new Event('change'));return [document.querySelectorAll('.rating-content [data-id]').length,[...document.querySelectorAll('.sort button:not([hidden])')].map(e=>e.textContent),[...document.querySelectorAll('.rating-content .score b')].slice(0,4).map(e=>e.textContent)]}")
    await ev("()=>{document.querySelector('.sheet-body').scrollTop=0}");await s('subject')
    await ev("()=>document.querySelector('.which [data-v=class]').click()");await s('class')
    await ev("()=>{document.querySelector('.sheet-body').scrollTop=99999}");await s('class_end')
    await ev("()=>document.querySelector('.which [data-v=list]').click()")
    await pg.focus('.rating-content .step');await pg.keyboard.press('Enter');await s('open')
    await pg.keyboard.press('Escape');back=await ev("()=>document.querySelector('.layer').className")
    x=await ev("()=>[window.__xss||0,document.querySelectorAll('.layer img:not(.medal)').length,PROFILE.group(' 11 A ')===PROFILE.group('11а'),PROFILE.group('ис-24-6k'),CLOUD.rows.filter(r=>r.id[0]==='j').map(r=>[r.id,r.group,r.medals,r.at])]")
    await ev("()=>{UI.showMenu();PROFILE.data.group='';PROFILE.save();SCREENS.rating()}");await ev("()=>document.querySelector('.scope [data-v=mine]').click()");await s('nogroup')
    await pg.fill('.ask-group input',' 11 a');await pg.keyboard.press('Enter')
    g=await ev("()=>[PROFILE.data.group,document.querySelector('.ask-group').hidden]")
    w0=await ev("()=>__w.length");await ev("()=>document.querySelector('.is-rating .switch').click()");await pg.wait_for_timeout(1200)
    wr=await ev("()=>__w.slice(-1).map(x=>[x[0],x[1].group,Object.keys(x[1])])")
    await ev("()=>SCREENS.profile('stats')");await s('profile_group')
    await ev("()=>{document.querySelector('.sheet-body').scrollTop=99999}");await s('profile_share')
    before=await ev("()=>[PROFILE.data.group,PROFILE.data.share,JSON.parse(localStorage.getItem('batyr-profile-v1')).group]");await pg.wait_for_timeout(1500)
    await pg.reload();await pg.wait_for_function('window.__game',polling=50,timeout=60000)
    print('қайта ашу алдында',before,'кейін',await ev("()=>[PROFILE.data.group,PROFILE.data.share]"))
    print(tag,'рейтинг [пьедестал,жол,бекітілген,хабар]',out,'\n сұрыптау',sorts,'\n пән',sub,'артқа',back,'\n қоқыс',x,'\n сынып',g,'жазу',w0,wr,'қайта ашқанда',await ev("()=>PROFILE.data.group"),'\n сыймағаны',bad,'errs',pg.errs[:4]);await c.close()
async def slow(b):
    c,pg=await page(b,1366,768);await pg.evaluate("()=>{window.claude={use:()=>new Promise(()=>{})};SCREENS.rating();document.querySelector('.scope [data-v=all]').click()}");a=await pg.inner_text('.sheet-body');await pg.wait_for_timeout(10300)
    print('баяу байланыс:',a,'|',await pg.inner_text('.sheet-body'));await c.close()
async def main():
  what=sys.argv[1:] or ['pc','port','land','first','cloud','slow','rpc','rport','rland']
  J={'pc':lambda b:tour(b,'pc',1366,768,False),'port':lambda b:tour(b,'port',390,844,True),'land':lambda b:tour(b,'land',844,390,True),'first':first,'rpc':lambda b:rating(b,'pc',1366,768,False),'rport':lambda b:rating(b,'port',390,844,True),'rland':lambda b:rating(b,'land',844,390,True),'cloud':cloud,'slow':slow}
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=ARGS)
    r=await asyncio.gather(*[J[w](b) for w in what],return_exceptions=True);await b.close()
    for x in r:
        if x:print('ҚАТЕ',repr(x)[:900])
asyncio.run(main())
