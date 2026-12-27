// Экрандар: басты мәзір мен баптаулар. Қалғандары — screens-profile.js, screens-map.js.
const SCREENS={};
(()=>{
  const P=PROFILE,S=SCREENS;let K,sel='';
  /* ---------- ортақ құралдар ---------- */
  // h: элемент жасау; мәтін әрқашан textContent арқылы түседі
  function h(tag,cls,...kids){const e=document.createElement(tag);if(cls)e.className=cls;if(tag==='button')e.type='button';for(const k of kids.flat())if(k!==null&&k!==undefined&&k!==false)e.append(k);return e}
  const ICONS={back:'M15 4 7 12l8 8',gear:'M4 7h9m6 0h1M4 17h1m6 0h9M16 4.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5ZM8 14.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5Z',
    cup:'M7 4h10v5a5 5 0 0 1-10 0zM7 6H3.500c0 3 1.500 4.500 4 4.500M17 6h3.500c0 3-1.500 4.500-4 4.500M12 14v3.500M8 20h8M9.500 17.500h5',
    people:'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7ZM2.500 20c0-4 3-6 6.500-6s6.500 2 6.500 6M16 4.500a3.200 3.200 0 0 1 0 6.200M18 14.500c2.300.7 3.500 2.700 3.500 5.500',
    map:'M3 6.500 9 4l6 2.500L21 4v13.500L15 20l-6-2.500L3 20zM9 4v13.500M15 6.500V20',book:'M5 18.500V5.500A2.500 2.500 0 0 1 7.500 3H19v18H7.500a2.500 2.500 0 0 1 0-5H19M9.500 7.500h5.500',check:'m4 12.500 5.500 5.500L20 6.500',
    lock:'M6 11h12v9H6zM8.500 11V7.500a3.500 3.500 0 0 1 7 0V11',pen:'M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19z'};
  function icon(n){const s=h('span','ic');s.setAttribute('aria-hidden','true');s.innerHTML='<svg viewBox="0 0 24 24"><path d="'+ICONS[n]+'"/></svg>';return s}
  function medal(i,cls=''){const m=h('img','medal '+cls);m.src=ART.medals[i];m.alt='';m.draggable=false;return m}
  function button(cls,fn,...kids){const b=h('button',cls,...kids);K.tap(b,()=>{K.audio();UI.sfx('click');fn(b)});return b}
  const label=(b,t)=>{b.setAttribute('aria-label',t);return b};
  function meter(v,max,cls=''){const m=h('span','meter '+cls,h('i'));m.firstChild.style.width=Math.max(0,Math.min(1,max?v/max:0))*100+'%';return m}
  // бес нүкте: жеңілген жалмауыздар
  function dots(n){const d=h('span','dots');for(let i=0;i<5;i++)d.append(h('i',i<n?'on':''));d.setAttribute('role','img');d.setAttribute('aria-label',T('5 қаланың {0} өтілді',n));return d}
  const COLOR=['#c4161f','#7d4a24','#007f99','#1546d6','#0a7538','#1b6a34','#8f5c0c','#5b23b4','#173f9f','#7a5426','#c71f78','#8f1029'];
  const colorOf=s=>COLOR[ARMS[s].icon],armInfo=id=>Object.values(ARMS).find(a=>a.id===id);
  const passed=s=>(P.data.bosses[s]||[]).length;
  // батырды саусақпен не тышқанмен айналдыру
  function turner(){
    const t=h('div','turner');let x=null;
    t.addEventListener('pointerdown',e=>{x=e.clientX;try{t.setPointerCapture(e.pointerId)}catch(_){}});
    t.addEventListener('pointermove',e=>{if(x===null)return;K.api.spin((e.clientX-x)*.012);x=e.clientX});
    for(const n of ['pointerup','pointercancel'])t.addEventListener(n,()=>{x=null});
    return t;
  }
  // бүйірдегі парақ: тақырып, артқа батырмасы, айналдырылатын мазмұн
  function sheet(name,title,onBack,{turn=true}={}){
    const body=h('div','sheet-body'),head=h('header','sheet-head',label(button('round',onBack,icon('back')),T('Артқа')),typeof title==='string'?h('h2','',title):title);
    K.open(name,h('div','side-view',turn&&turner(),h('section','sheet',head,body)),onBack);
    return body;
  }

  /* ---------- басты мәзір ---------- */
  const home=()=>UI.showMenu();
  S.menu=()=>{
    const d=P.data;sel=sel||d.last||P.SUBJECTS[0];K.api.view('');
    const chip=button('chip',()=>S.profile(),h('span','lvl',String(P.level(d.xp).n)),h('span','who-name',d.name||T('Батыр')));
    label(chip,T('Профиль: {0}, {1}-деңгей',d.name||T('Батыр'),P.level(d.xp).n));
    const bar=h('header','home-bar',chip,button('chip rating-chip',()=>S.rating(),icon('cup'),h('span','',T('Рейтинг'))),button('chip slim',()=>S.settings(),icon('gear'),h('span','',T('Баптаулар'))));
    bar.prepend(langSwitch());
    const list=h('div','subjects'),launch=h('section','launch');
    for(const s of P.SUBJECTS){
      const b=button('subject',()=>{sel=s;mark();launchBox(launch)},medal(ARMS[s].icon),h('span','name',T(s)),h('span','arm-name',T(ARMS[s].name)),dots(passed(s)));
      b.dataset.s=s;b.style.setProperty('--c',colorOf(s));list.append(b);
    }
    const mark=()=>{for(const b of list.children)b.setAttribute('aria-pressed',b.dataset.s===sel)};
    const m=h('div','home',turner(),bar,h('h1','',T('Батыр жолы')),list,quests(),launch,keysLine());
    if(!d.name&&!d.asked)bar.append(askName(chip));
    mark();launchBox(launch);K.open('menu',m);
  };
  // таңдалған пән: қару, қала, бастау батырмасы
  function launchBox(box){
    const d=P.data,s=sel,n=passed(s),stage=d.stage[s]||0,a=armInfo(P.armOf(s)),again=n===5&&!stage;
    K.api.dress(d.look,a.id);
    const go=from=>{K.clear();K.api.start(s,from)};
    const where=again?T('Бес қаланың бәрі өтілді. Жолды қайта бастай аласың'):stage?T('Келесі қала: {0} ({1}/5)',T(P.CITIES[stage]),stage+1):T('Алғашқы қала: {0} (1/5)',T(P.CITIES[0]));
    box.replaceChildren(
      h('div','launch-head',medal(a.icon,'big'),h('div','',h('h2','',T(s)),h('p','weapon',h('b','',T(a.name))),h('p','weapon-text',T(a.text)))),
      h('p','where',where),
      h('div','launch-row',button('cta',()=>go(stage),T(stage?'Жалғастыру':again?'Қайта өту':'Бастау')),
        stage>0&&button('plain',()=>go(0),T('Басынан')),label(button('plain',()=>S.map(s),icon('map'),h('span','lbl',T('Карта'))),T('Карта'))),
      h('p','fine',T('{0} сынақ сұрағы, ресми ЕНТ базасы емес',BANK[s].length)));
  }
  function quests(){
    const box=h('section','quests',h('h3','',T('Тапсырмалар')));
    for(const q of P.data.quests.list)box.append(h('div','quest',h('span','',P.questText(q)),h('b','',q.n+'/'+q.need),meter(q.n,q.need),h('em','','+'+q.xp+' XP')));
    const n=P.data.notes.length;
    if(n)box.append(button('notes-link',()=>S.notes(home),icon('book'),T('Қателер дәптері: {0}',n)));
    return box;
  }
  const KEYS=[['WASD','жүру'],['Тышқан','камера'],['Сол батырма','соққы'],['Оң батырма','сиқыр'],['Shift','сырғу'],['Бос орын','секіру'],['Z X C V','сиқыр таңдау'],['Tab','нысана'],['1–4','жауап']];
  const TOUCH=[['Сол жақ','джойстикпен жүру'],['Оң жақ','соққы, сиқыр, секіру'],['Экранды сүйреу','камера'],['Екі рет түрту','нысана']];
  const keyList=l=>l.map(([k,v])=>h('span','',k==='Z X C V'?k.split(' ').map(c=>h('kbd','',c)):h('kbd','',T(k)),' '+T(v)));
  const keysLine=()=>h('footer','keys',keyList(K.touch?TOUCH:KEYS));
  // алғашқы ашылуда ғана: атын сұрау, өткізіп жіберуге болады
  function askName(chip){
    const input=h('input');Object.assign(input,{maxLength:20,placeholder:T('Мысалы, Айдана'),autocomplete:'off'});input.setAttribute('aria-label',T('Батырдың аты'));
    const f=h('form','ask',h('b','',T('Батырдың аты кім?')),h('div','',input,h('button','ok',T('Сақтау'))));
    f.querySelector('.ok').type='submit';
    const done=name=>{P.data.asked=true;if(name)P.data.name=name;P.save();f.remove();chip.querySelector('.who-name').textContent=P.data.name||T('Батыр')};
    f.addEventListener('submit',e=>{e.preventDefault();done(P.tidy(input.value))});
    f.append(button('skip',()=>done(''),T('Кейін')));
    return f;
  }

  /* ---------- тіл ауыстырғыш: мәзірдің үстінде және баптауларда ---------- */
  const LANGS=[['kk','ҚАЗ','Қазақша'],['ru','РУС','Русский'],['en','ENG','English']];
  function langSwitch(){
    const row=h('div','langs');row.setAttribute('role','group');row.setAttribute('aria-label',T('Тіл'));
    for(const [id,short,full] of LANGS){const b=button('',()=>LANG.set(id),short);b.lang=id;b.title=full;b.setAttribute('aria-pressed',id===LANG.get());row.append(b)}
    return row;
  }

  /* ---------- баптаулар: ойын кезінде ашылса, кідіріс ---------- */
  function choice(options,now,pick){
    const row=h('div','seg');
    const mark=v=>{[...row.children].forEach((b,i)=>b.setAttribute('aria-pressed',options[i][0]===v))};
    for(const [id,name] of options)row.append(button('',()=>{pick(id);mark(id)},name));
    mark(now);return row;
  }
  S.settings=()=>{
    const G=K.G,game=!!(G&&G.hero&&(G.mode==='run'||G.mode==='pause'));
    if(game){K.release();G.mode='pause'}
    const close=()=>{if(game){K.clear();G.mode='run'}else home()};
    const body=sheet('settings',T(game?'Кідіріс':'Баптаулар'),close,{turn:!game}),X=window.GFX;
    const part=(t,...kids)=>body.append(h('section','set',h('h3','',t),...kids));
    if(game)body.append(h('div','set-row',button('cta',close,T('Ойынға оралу')),button('plain',()=>K.api.quit(),T('Мәзірге шығу'))),h('p','fine',T('Өткен қалаларың сақталған')));
    part(T('Тіл'),langSwitch());
    part(T('Графика'),choice([['auto',T('Авто')],['low',T('Жеңіл')],['high',T('Әдемі')]],X.mode,v=>X.set(v)),
      X.soft&&h('p','warn',T('Браузерде видеокарта өшірулі, сондықтан ойын баяу. Chrome баптауларынан System бөлімін ашып, «Use graphics acceleration when available» дегенді қос.')));
    part(T('Дыбыс'),choice([[true,T('Қосулы')],[false,T('Өшірулі')]],!K.muted,v=>K.setMuted(!v)));
    const range=h('input'),out=h('output','',Math.round(P.data.sens*100)+'%');
    Object.assign(range,{type:'range',min:30,max:250,step:10,value:Math.round(P.data.sens*100)});range.setAttribute('aria-label',T('Камера сезімталдығы'));
    range.addEventListener('input',()=>{P.data.sens=range.value/100;out.textContent=range.value+'%';sens()});range.addEventListener('change',()=>P.save());
    part(T(K.touch?'Камера сезімталдығы':'Тышқан сезімталдығы'),h('label','range',range,out));
    part(T('Экрандағы батырмалар'),button('plain',()=>K.openEditor(),T('HUD баптау')));
    part(T('Басқару'),h('div','keys-grid',keyList(K.touch?TOUCH:KEYS)));
  };
  const sens=()=>{const s=K.api.sens;if(s)s.mouse=s.touch=P.data.sens};

  // тіл ауысса, ашық мәзір не баптаулар бірден қайта салынады (coop.js SCREENS.menu-ді кеңейтеді)
  LANG.on(()=>{if(!K)return;const at=document.querySelector('.sheet-body')?.scrollTop||0;
    if(K.screen==='menu')S.menu();else if(K.screen==='settings'){S.settings();document.querySelector('.sheet-body').scrollTop=at}
    document.querySelector('.layer .langs [aria-pressed="true"]')?.focus({preventScroll:true})});
  S.init=()=>{K=UI.kit;S.K=K;sens();S.start?.();CLOUD.push()};
  Object.assign(S,{h,icon,medal,button,label,meter,dots,sheet,turner,colorOf,armInfo,passed,home});
})();
