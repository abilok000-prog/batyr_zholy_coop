// Сабақ режимі (build.py edu): кейіпкер → конспект → 3D жаттығу → белгі мен талдау. Ойынның мәзірі, рейтингі, фаталитиі жоқ.
// Сайтқа iframe болып кіреді: ?embed=1&lang=kz|ru|en&subject=Физика&lesson=2 ; оқиғаларды postMessage арқылы жібереді:
// ready, height{px}, page (жаңа бет ашылды), screen{practice}, lesson_started, answer,
// lesson_completed{right,total,percent,seconds,first,gain,parts 0..5,medal 0..11,unlocked: киім не null}
window.EDU=(()=>{
  const KEY='zhol-practice:v1',HERO_KEY='zhol-hero:v1',SITE_KEY='zhol-kazakhstan:v1';
  const CUTS=[0,4,8,12,15,18],LESSONS=5,SUBJECTS=Object.keys(BANK);
  // киім: id, аты, қысқа аты, неше сабақтан кейін ашылады
  const OUTFITS=[['shirt','Жейде','Жейде',0],['coat','Күрте','Күрте',0],['chapan-red','Қызыл шапан','Қызыл',3],['chapan-moss','Жасыл шапан','Жасыл',8],['chapan-steel','Сұр шапан','Сұр',15]];
  // белгілер: 0–11 пәндердікі, 12–15 ерекше; how — алу шарты
  const MEDALS=[];
  for(const s of SUBJECTS)MEDALS[ARMS[s].icon]={name:s,subject:s,how:'Осы пәннің бес сабағын өт'};
  MEDALS[12]={name:'Қыран көзі',how:'Бір сабақты қатесіз өт'};
  MEDALS[13]={name:'Айдаһар жеңген',how:'Үш пәннің бесінші сабағын өт'};
  MEDALS[14]={name:'Өшпес жалын',how:'Қатарынан 10 сұраққа дұрыс жауап бер'};
  MEDALS[15]={name:'Білім жұлдызы',how:'100 сұраққа дұрыс жауап бер'};
  const picture=id=>id===2?EDU_ART.code:ART.medals[id];

  /* ---------- мәтіндер: қазақша — кілт ---------- */
  Object.assign(I18N,{
    '3D жаттығу':['3D-практика','3D practice'],
    'Сабақтар':['Уроки','Lessons'],'{0}-сабақ':['Урок\u00a0{0}','Lesson\u00a0{0}'],
    '{0} / {1} сабақ өтілді':['Пройдено уроков: {0} из {1}','{0} of {1} lessons done'],
    'Дәлдігі: {0}%':['Точность: {0}%','Accuracy: {0}%'],
    '{0} сұрақ':['{0} {0:вопрос|вопроса|вопросов}','{0} {0:question|questions}'],
    'Келесі':['Дальше','Next up'],'Үздік нәтиже: {0}%':['Лучший результат: {0}%','Best result: {0}%'],'Әлі өтілмеген':['Ещё не пройден','Not done yet'],
    'Конспект':['Конспект','Notes'],'Оқып шық. Дәл осы сұрақтар практикада шығады.':['Прочитай. Именно эти вопросы будут в практике.','Read this. These exact questions come up in practice.'],
    'Практикаға өту':['Перейти к практике','Start practice'],'3D-сіз жауап беру':['Ответить без 3D','Answer without 3D'],
    '3D жүктелуде…':['3D загружается…','Loading 3D…'],'3D жүктелуде {0}%':['3D загружается: {0}%','Loading 3D: {0}%'],
    '{0} / {1} сұрақ':['Вопрос {0} из {1}','Question {0} of {1}'],'Қайталау':['Повторение','Review'],
    'Дұрыс':['Верно','Correct'],'Дұрыс жауап: {0}':['Верный ответ: {0}','Correct answer: {0}'],'Әрі қарай':['Дальше','Continue'],'Бұл сұрақ тағы бір рет шығады':['Этот вопрос появится ещё раз','This question will come up again'],
    'Сабақ аяқталды':['Урок завершён','Lesson complete'],'бірінші реттен':['с первого раза','first try'],'уақыт':['время','time'],'Осыны қайтала':['Повтори это','Review these'],
    'Бәрі бірінші реттен дұрыс. Келесі сабаққа өте аласың.':['Всё верно с первого раза. Можно идти дальше.','Everything right first time. You can move on.'],
    'Келесі сабақ':['Следующий урок','Next lesson'],'Сабақты қайталау':['Повторить урок','Repeat lesson'],'Барлық сабақтар':['Все уроки','All lessons'],
    'Үзіліс: бір ұғымды қайталап ал':['Пауза: повтори одно понятие','Pause: review one idea'],'Практиканы жалғастыру':['Продолжить практику','Continue practice'],
    'Сабаққа оралу':['Вернуться к уроку','Back to the lesson'],'Сабақтан шығу':['Выйти из урока','Leave the lesson'],'Аяқталған сабақтар сақталған':['Пройденные уроки сохранены','Finished lessons are saved'],
    'Алдымен жолды тазала: {0}':['Сначала расчисти путь: {0}','Clear the path first: {0}'],'Сұраққа дейін {0} м':['До вопросов {0} м','{0} m to the questions'],
    'Дұрыс! Енді соқ: {0} с':['Верно! Теперь бей: {0} с','Correct! Now strike: {0} s'],
    'мин':['мин','min'],'с':['с','s'],'Оқушы':['Ученик','Student'],
    // кейіпкер
    'Кейіпкер таңда':['Выбери героя','Choose a hero'],'Кейіпкер':['Герой','Hero'],'Ұл':['Мальчик','Boy'],'Қыз':['Девочка','Girl'],
    'Атың (міндетті емес)':['Имя (необязательно)','Name (optional)'],'Сәлем, {0}!':['Привет, {0}!','Hi, {0}!'],
    'Жейде':['Рубашка','Shirt'],'Күрте':['Куртка','Jacket'],'Қызыл шапан':['Красный чапан','Red chapan'],'Жасыл шапан':['Зелёный чапан','Green chapan'],'Сұр шапан':['Серый чапан','Grey chapan'],
    'Қызыл':['Красный','Red'],'Жасыл':['Зелёный','Green'],'Сұр':['Серый','Grey'],
    '{0} {1} сабақтан кейін ашылады':['{0} откроется после {1} {1:урока|уроков|уроков}','{0} opens after {1} {1:lesson|lessons}'],
    'Жаңа киім: {0}':['Новая одежда: {0}','New outfit: {0}'],'Киіп көру':['Примерить','Try it on'],'Киілді':['Надето','Wearing it'],
    // басты бет пен белгілер
    '3D-сабақты бастау':['Начать 3D-урок','Start the 3D lesson'],'Сабақты бастау':['Начать урок','Start the lesson'],'Пәндер':['Предметы','Subjects'],
    'Белгілер':['Значки','Badges'],'Ерекше белгілер':['Особые значки','Special badges'],'{0} / {1} жиналды':['Собрано {0} из {1}','{0} of {1} collected'],
    '{0} / {1} бөлік':['{0} из {1} частей','{0} of {1} parts'],'Белгінің {0}/{1} бөлігі':['{0} из {1} частей значка','{0} of {1} badge parts'],
    'Белгі толық сенікі':['Значок полностью твой','The badge is all yours'],'Тағы {0} сабақ өтсең, белгі толық сенікі.':['Ещё {0} {0:урок|урока|уроков}, и значок полностью твой.','{0} more {0:lesson|lessons} and the badge is all yours.'],
    'Осы пәннің бес сабағы да өтілді.':['Все пять уроков предмета пройдены.','You have finished all five lessons in this subject.'],
    'Бұл бөлік сенде бұрыннан бар. Жаңасы келесі сабақта.':['Эта часть у тебя уже была. Новая ждёт в следующем уроке.','You already had this part. The next lesson has a new one.'],
    'Жаңа белгі: {0}':['Новый значок: {0}','New badge: {0}'],'Алынды':['Получен','Earned'],'Алынған күні: {0}':['Получен {0}','Earned {0}'],
    'Осы пәннің бес сабағын өт':['Пройди пять уроков этого предмета','Finish all five lessons in this subject'],'Бір сабақты қатесіз өт':['Пройди урок без единой ошибки','Finish a lesson without a single mistake'],
    'Үш пәннің бесінші сабағын өт':['Пройди пятый урок в трёх предметах','Finish lesson 5 in three subjects'],'Қатарынан 10 сұраққа дұрыс жауап бер':['Дай 10 верных ответов подряд','Get 10 answers right in a row'],
    // 3D ашылмаса
    'Бұл құрылғыда 3D көрінбейді':['На этом устройстве 3D не показывается','3D can’t be shown on this device'],
    'Браузерде 3D графика (WebGL) өшірулі. Сабақты 3D-сіз өтуге болады: сұрақтары бірдей, белгі де беріледі.':['В браузере выключена 3D-графика (WebGL). Урок можно пройти без 3D: вопросы те же, значок тоже выдаётся.','3D graphics (WebGL) is off in this browser. You can do the lesson without 3D: same questions, and you still earn the badge.'],
    '3D ашылмады. Сабақты 3D-сіз өтуге болады: сұрақтары бірдей, белгі де беріледі.':['3D не открылось. Урок можно пройти без 3D: вопросы те же, значок тоже выдаётся.','3D did not open. You can do the lesson without it: same questions, and you still earn the badge.'],
    'Бұл құрылғыға 3D ауыр. Сабақты 3D-сіз өтуге болады: сұрақтары бірдей, белгі де беріледі.':['Для этого устройства 3D слишком тяжёлое. Урок можно пройти без 3D: вопросы те же, значок тоже выдаётся.','3D is too heavy for this device. You can do the lesson without it: same questions, and you still earn the badge.'],
    '3D тоқтап қалды':['3D остановилось','3D stopped'],'Жауаптарың сақталды. Сабақты 3D-сіз аяқтай аласың.':['Ответы сохранены. Урок можно закончить без 3D.','Your answers are saved. You can finish the lesson without 3D.'],'Сабақты жалғастыру':['Продолжить урок','Continue the lesson'],'Жауларды жеңіп, сұрақтарға жет':['Победи врагов и дойди до вопросов','Beat the enemies and reach the questions'],'жауды ұру':['бить врага','hit the enemy'],'Сабақтан шығасың ба?':['Выйти из урока?','Leave the lesson?'],'Осы сабақтың жауаптары сақталмайды.':['Ответы этого урока не сохранятся.','Your answers in this lesson will not be saved.'],
    'Браузерде видеокарта өшірулі, сондықтан 3D баяу. Chrome баптауларынан System бөлімін ашып, «Use graphics acceleration when available» дегенді қос.':['В браузере выключена видеокарта, поэтому 3D тормозит. Открой в настройках Chrome раздел System и включи «Use graphics acceleration when available».','Your browser isn’t using the graphics card, so 3D is slow. In Chrome settings open System and turn on “Use graphics acceleration when available”.']});
  // ойынның сөздері сабақта басқаша айтылады
  const SWAP={'Ойынға оралу':'Сабаққа оралу','Мәзірге шығу':'Сабақтан шығу','Өткен қалаларың сақталған':'Аяқталған сабақтар сақталған','Алдымен жауларды жең: {0}':'Алдымен жолды тазала: {0}','Қалқан сынды! Соқ!  {0} с':'Дұрыс! Енді соқ: {0} с','Батыр':'Оқушы','Браузерде видеокарта өшірулі, сондықтан ойын баяу. Chrome баптауларынан System бөлімін ашып, «Use graphics acceleration when available» дегенді қос.':'Браузерде видеокарта өшірулі, сондықтан 3D баяу. Chrome баптауларынан System бөлімін ашып, «Use graphics acceleration when available» дегенді қос.'};
  const T0=T;T=(s,...a)=>s==='{0}, {1} м'?T0('Сұраққа дейін {0} м',a[1]):T0(SWAP[s]||s,...a);

  /* ---------- сақтау: жад бұғатталса не бүлінсе, бәрі осы беттің ішінде жүре береді ---------- */
  const load=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(_){return null}};
  const put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(_){}};
  const int=v=>Number.isSafeInteger(v)&&v>0?v:0;
  // done — сабақ: үздік пайыз; at — белгі: алынған уақыты (0 — күні белгісіз); streak, right — жауаптар есебі
  const store={v:1,done:{},last:null,streak:0,right:0,at:{}};
  const best=(s,i)=>store.done[s+':'+i],passed=()=>Object.keys(store.done).length;
  const doneOf=s=>Array.from({length:LESSONS},(_,i)=>best(s,i)).filter(v=>v!==undefined).length;
  const nextOf=s=>{for(let i=0;i<LESSONS;i++)if(best(s,i)===undefined)return i;let m=0;for(let i=1;i<LESSONS;i++)if(best(s,i)<best(s,m))m=i;return m};
  const dragons=()=>SUBJECTS.filter(s=>best(s,LESSONS-1)!==undefined).length;
  const earned=id=>id<12?doneOf(MEDALS[id].subject)===LESSONS:id===12?Object.values(store.done).includes(100):id===13?dragons()>=3:id===14?store.streak>=10:store.right>=100;
  const got=id=>store.at[id]!==undefined,fresh=[];   // fresh — әлі көрсетілмеген жаңа белгілер
  const award=(now,list)=>MEDALS.forEach((_,id)=>{if(!got(id)&&earned(id)){store.at[id]=now;list?.push(id)}});
  const save=()=>put(KEY,store);
  const saved=load(KEY);
  if(saved?.v===1){
    for(const k in Object(saved.done)){const [a,b]=k.split(':'),v=saved.done[k];if(SUBJECTS.includes(a)&&/^[0-4]$/.test(b)&&typeof v==='number'&&v>=0&&v<=100)store.done[k]=Math.round(v)}
    if(SUBJECTS.includes(saved.last))store.last=saved.last;
    store.streak=int(saved.streak);store.right=int(saved.right);
    for(let id=0;id<16;id++){const t=Object(saved.at)[id];if((t===0||int(t)>1.6e12&&t<Date.now()+864e5)&&(id===12||id===14||earned(id)))store.at[id]=t}
  }
  award(0);   // белгі шықпай тұрып өтілген сабақтар да есепке алынады

  /* ---------- кейіпкер: сайтта жасалған болса, сол; әйтпесе осы жерде таңдалғаны ---------- */
  const need=id=>OUTFITS.find(o=>o[0]===id)[3],open=id=>passed()>=need(id),known=id=>OUTFITS.some(o=>o[0]===id);
  const outfitName=id=>T(OUTFITS.find(o=>o[0]===id)[1]);
  function siteHero(){
    const s=load(SITE_KEY),p=s?.hero;if(!p||typeof p.name!=='string'||typeof p.avatar!=='number')return null;
    const girl=p.avatar===1,robe=s.wardrobe?.robe;return {girl,outfit:known(robe)?robe:girl?'coat':'shirt',name:PROFILE.tidy(p.name)};
  }
  const mine=load(HERO_KEY);
  let own=typeof mine?.girl==='boolean'?{girl:mine.girl,outfit:known(mine.outfit)?mine.outfit:'coat',name:PROFILE.tidy(mine.name)}:null;
  function hero(){
    const s=siteHero();if(s)return s;
    const o=own||{girl:false,outfit:'coat',name:''};return {girl:o.girl,outfit:open(o.outfit)?o.outfit:'coat',name:o.name};
  }
  function wear(o){own=o;put(HERO_KEY,{v:1,...o});callMe()}
  function callMe(){const n=hero().name;if(n&&n!==PROFILE.data.name){PROFILE.data.name=n;PROFILE.save()}}   // практикадағы жолақта да сол ат тұрады

  /* ---------- сайтпен байланыс ---------- */
  const Q=new URLSearchParams(location.search),EMBED=Q.get('embed')==='1'&&parent!==window;
  const BOX=location.origin==='null';   // sandbox: бөлек дереккөз, жад та, origin де жоқ
  const tell=(type,data={})=>{if(EMBED)parent.postMessage({source:'zhol-practice',type,...data},BOX?'*':location.origin)};
  const langOf=v=>({kz:'kk',kk:'kk',ru:'ru',en:'en'})[v];
  if(langOf(Q.get('lang')))LANG.set(langOf(Q.get('lang')));
  // сайттың ішінде: фон мөлдір, тіл ауыстырғыш сайттікі, биіктігі мазмұнға сай (екі жүгірткі болмайды)
  const html=document.documentElement;html.classList.toggle('e-embed',EMBED);html.classList.toggle('e-sitelang',EMBED&&!!langOf(Q.get('lang')));
  let tall=0,practice=null;
  const size=new ResizeObserver(([x])=>{const px=Math.ceil(x.target.offsetHeight);if(px&&px!==tall)tell('height',{px:tall=px})});
  addEventListener('message',e=>{if(!EMBED||e.source!==parent||(!BOX&&e.origin!==location.origin)||e.data?.source!=='zhol-site')return;
    if(langOf(e.data.lang)){html.classList.add('e-sitelang');LANG.set(langOf(e.data.lang))}
    if(tall)tell('height',{px:tall});   // бет кеш қосылса, алғашқы хабарды өткізіп алған болады
    if(typeof e.data.name==='string'){PROFILE.data.name=PROFILE.tidy(e.data.name);PROFILE.save()}});
  addEventListener('storage',e=>{if(e.key===SITE_KEY&&api.covering&&!run)view?.()});   // сайтта киім ауысса, мұнда да ауысады

  /* ---------- бет ---------- */
  const root=document.getElementById('edu');let view=null,shown=null,game=null,failed='',loaded=0,run=null,keys=null;
  function h(tag,cls,...kids){const e=document.createElement(tag);if(cls)e.className=cls;if(tag==='button')e.type='button';for(const k of kids.flat())if(k!==null&&k!==undefined&&k!==false)e.append(k);return e}
  const btn=(cls,fn,...kids)=>{const b=h('button',cls,...kids);b.addEventListener('click',fn);return b};
  const icon=d=>{const s=h('span','e-ic');s.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;return s};
  const LOCK='<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',TURN='<path d="M3 12c0-2.2 4-4 9-4s9 1.8 9 4-4 4-9 4M12 16l3-3M12 16l3 3"/>';
  // mode: page — бет толық жабады; over — практиканың үстіндегі панель; off — жасырын. id өзгермесе (тіл ауысса), орны сақталады
  function show(mode,node,again,id=mode){
    up=way;way=null;const same=id===shown,y=same?root.scrollTop:0;
    keys=null;view=again||null;root.className=mode;root.replaceChildren(...(node?[node]:[]));api.covering=mode==='page';root.scrollTop=y;sweep();
    html.classList.toggle('e-cover',mode==='page');
    if(EMBED){size.disconnect();if(mode==='page')size.observe(node);if(practice!==(mode!=='page'))tell('screen',{practice:practice=mode!=='page'});if(mode==='page'&&!same)tell('page')}
    if(game)SND.ambient(mode!=='page');
    const f=root.querySelector('[data-focus]')||!same&&shown!==null&&root.querySelector('h1,.e-q');
    if(f){if(f.tagName!=='BUTTON')f.tabIndex=-1;f.focus({preventScroll:true})}shown=id;sync();
  }
  /* телефонның «артқа» батырмасы: сайттан шықпай, алдыңғы бетке қайтарады; практикада алдымен кідіріс.
     depth — браузер тарихына қосқан жазбаларымыз: 0 басты бет, 1 пән мен белгілер, 2 конспект, 3 сабақ */
  let up=null,way=null,depth=0,trail=true;
  const level=()=>run?3:!up?0:/^(subject|medals|creator)/.test(shown)?1:2;
  function sync(){
    const to=level();if(!trail||to===depth)return;
    try{
      if(to<depth){history.go(to-depth);depth=to;return}
      const n=history.length,first=!depth;
      while(depth<to)history.pushState({edu:++depth},'');
      if(first&&history.length<=n&&n<50&&!history.state?.edu)trail=false;
    }catch(_){trail=false}
  }
  function goUp(){
    if(up)return up();
    const s=run.s,G=window.__game?.G,out=()=>leave(()=>subject(s));
    if(shown==='finish'||shown==='exit')return out();
    if(shown!=='off')return askExit();
    if(G?.mode==='pause')return out();
    if(G?.mode==='run')SCREENS.settings();
    sync();
  }
  // сұрақ тұрғанда бірден шықпайды: берген жауаптары кетіп қалмасын
  function askExit(){
    const back=view,over=root.className==='over',s=run.s;
    const draw=()=>{const go=btn('e-main',()=>back(),T('Сабақты жалғастыру'));go.dataset.focus='';
      const p=h('section','e-ask',h('p','e-q',T('Сабақтан шығасың ба?')),h('p','e-lead',T('Осы сабақтың жауаптары сақталмайды.')),h('div','e-two',go,btn('e-ghost',()=>leave(()=>subject(s)),T('Сабақтан шығу'))));
      show(over?'over':'page',over?p:page(p),draw,'exit')};
    draw();
  }
  if(history.state?.edu)try{history.replaceState(null,'')}catch(_){}
  addEventListener('popstate',e=>{depth=+e.state?.edu||0;for(let i=0;i<4&&level()>depth;i++)goUp()});
  const langs=()=>{const r=h('div','e-langs');r.setAttribute('role','group');r.setAttribute('aria-label',T('Тіл'));
    for(const [id,t] of [['kk','KZ'],['ru','RU'],['en','EN']]){const b=btn('',()=>LANG.set(id),t);b.lang=id;b.setAttribute('aria-pressed',LANG.get()===id);r.append(b)}return r};
  const head=(title,back)=>(way=back||null,h('header','e-head'+(back?'':' e-top0'),back&&Object.assign(btn('e-back',back,'←'),{ariaLabel:T('Артқа')}),h('h1','',title),langs()));
  const page=(...kids)=>h('main','e-page',...kids);
  const warn=()=>failed&&h('p','e-warn',T(failed));

  /* ---------- 3D: кейіпкер мен белгі (ZHOL3D); ол жоқ кезде сол жерде жазық сурет тұрады ---------- */
  const live=new Map();let g3=null;   // null — әлі белгісіз, true — 3D бар, false — жоқ
  // бес бөліктен тұратын обод; ерекше белгіде ол тұтас
  const rim=(n,on)=>`<svg viewBox="0 0 100 100" aria-hidden="true">${Array.from({length:n},(_,k)=>`<circle cx="50" cy="50" r="47" pathLength="100" stroke-dasharray="${n>1?100/n-4:100} 100" transform="rotate(${360/n*k-90+(n>1?7:0)} 50 50)"${k<on?' class="on"':''}/>`).join('')}</svg>`;
  function disc(id,parts=id<12?doneOf(MEDALS[id].subject):got(id)?5:0){
    const e=h('span','e-disc '+(parts>=LESSONS?'full':parts?'part':'none'));e.innerHTML=rim(id<12?LESSONS:1,parts);
    e.append(Object.assign(h('img'),{src:picture(id),alt:'',draggable:false}));return e;
  }
  // after: [мс, өзгеріс] — 3D көрінген соң бір рет орындалады. Кілті бірдей слот бет қайта сызылғанда да тірі қалады
  function slot(kind,key,o,after){
    let s=live.get(key);if(s)delete o.pop;   // тіл ауысқанда белгі қайта ұшып шықпайды
    if(!s){const flat=h('div','e-flat'),gl=h('div','e-gl'),el=h('div','e-3d is-'+kind,flat,gl);el.setAttribute('role','img');live.set(key,s={kind,el,gl,flat,after,o:{}})}
    update(s,s.fired?{...o,...s.after[1]}:o);return s.el;
  }
  function update(s,patch){
    const o=Object.assign(s.o,patch);
    if(s.kind==='hero'){s.flat.replaceChildren(Object.assign(h('img'),{src:EDU_ART.hero[(o.girl?'girl-':'boy-')+o.outfit],alt:'',draggable:false}));s.el.setAttribute('aria-label',T(o.girl?'Қыз':'Ұл')+', '+outfitName(o.outfit))}
    else{s.flat.replaceChildren(disc(o.id,o.parts));s.el.setAttribute('aria-label',T(MEDALS[o.id].name)+', '+T('{0} / {1} бөлік',o.parts,LESSONS))}
    try{s.api?.set(patch)}catch(e){console.error(e)}
  }
  function sweep(){
    for(const [key,s] of live){
      if(!s.el.isConnected){try{s.api?.destroy()}catch(e){console.error(e)}live.delete(key);continue}
      if(g3===null||s.armed)continue;s.armed=true;
      const go=()=>{if(s.after)setTimeout(()=>{s.fired=true;if(live.get(key)===s)update(s,s.after[1])},s.after[0])};
      try{if(g3){s.api=ZHOL3D[s.kind](s.gl,s.kind==='medal'?{image:picture(s.o.id),...s.o,pop:false}:{...s.o});if(s.o.pop)s.api.set({pop:true})}}catch(e){console.error(e)}
      Promise.resolve(s.api?.ready).then(ok=>{s.el.classList.toggle('on',!!ok);go()});   // алғашқы кадрға дейін жазық сурет тұрады
    }
  }
  const no3d=()=>{g3=false;html.classList.add('e-no3d')};
  (function look(){
    if(window.ZHOL3D)Promise.resolve(ZHOL3D.ready).catch(()=>false).then(v=>{if(v)g3=true;else no3d();sweep()});
    else if(document.readyState==='complete'){no3d();sweep()}else setTimeout(look,40);
  })();

  /* ---------- кейіпкер жасау және ауыстыру ---------- */
  function creator(then,first){
    const d=hero(),dress=girl=>({girl,outfit:d.outfit});let note=OUTFITS.find(o=>!open(o[0]))?.[0];
    const draw=()=>{
      const who=[false,true].map(girl=>{const key=girl?'girl':'boy',b=btn('e-who',()=>{d.girl=girl;const s=live.get(key);update(s,{pose:'wave'});clearTimeout(s.rest);s.rest=setTimeout(()=>update(s,{pose:'idle'}),2400);paint()},
        slot('hero',key,{...dress(girl),pose:'idle',floor:true}),h('b','',T(girl?'Қыз':'Ұл')));return b});
      const looks=OUTFITS.map(([id,name,short,n])=>{const free=open(id),b=btn('e-look'+(free?'':' locked'),()=>{if(free)d.outfit=id;note=free?null:id;paint()},h('span','e-thumb',h('img'),!free&&icon(LOCK)),h('small','',free?T(short):Math.min(n,passed())+' / '+n));
        b.setAttribute('aria-label',free?T(name):T('{0} {1} сабақтан кейін ашылады',T(name),n));if(!free)b.setAttribute('aria-disabled','true');return b});
      const hint=h('p','e-hint');hint.setAttribute('role','status');
      const ok=()=>{d.name=PROFILE.tidy(d.name);wear({...d});hello=true;then()};   // <form> емес: allow-forms жоқ sandbox-та submit келмейді
      const name=Object.assign(h('input','e-input'),{maxLength:20,value:d.name,autocomplete:'off',spellcheck:false,enterKeyHint:'done'});name.addEventListener('input',()=>{d.name=name.value});name.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();ok()}});
      const group=(label,cls,kids)=>{const g=h('div',cls,kids);g.setAttribute('role','group');g.setAttribute('aria-label',T(label));return g};
      const form=h('div','e-make',group('Кейіпкер','e-pair',who),h('div','e-form',h('div','',h('span','e-label',T('Киім')),group('Киім','e-looks',looks),hint),h('label','',h('span','e-label',T('Атың (міндетті емес)')),name),h('div','e-actions',btn('e-main',ok,T(first?'Бастау':'Сақтау')))));
      function paint(){
        who.forEach((b,i)=>b.setAttribute('aria-pressed',d.girl===!!i));
        looks.forEach((b,i)=>{const id=OUTFITS[i][0];b.setAttribute('aria-pressed',d.outfit===id);b.querySelector('img').src=EDU_ART.hero[(d.girl?'girl-':'boy-')+id]});
        for(const k of ['boy','girl'])if(live.get(k).o.outfit!==d.outfit)update(live.get(k),{outfit:d.outfit});
        hint.textContent=note?T('{0} {1} сабақтан кейін ашылады',outfitName(note),need(note)):outfitName(d.outfit);
      }
      paint();show('page',page(head(T(first?'Кейіпкер таңда':'Кейіпкер'),first?null:then),form),draw,'creator');
    };
    draw();
  }

  /* ---------- басты бет ---------- */
  let hello=true;
  function home(){
    const s=[store.last,...SUBJECTS].find(x=>x&&doneOf(x)<LESSONS)||store.last||SUBJECTS[0],n=nextOf(s),me=hero(),all=Object.values(store.done);
    const pose=hello?'wave':'idle',stand=slot('hero','me',{girl:me.girl,outfit:me.outfit,pose,drag:true,floor:true},hello&&[2800,{pose:'idle'}]);hello=false;
    const turn=icon(TURN);turn.classList.add('e-turn');stand.addEventListener('pointerdown',()=>turn.classList.add('gone'),{once:true});
    show('page',page(head(me.name?T('Сәлем, {0}!',me.name):T('3D жаттығу')),
      h('section','e-stage',h('div','e-show',stand,turn,h('small','e-flatnote',T('Бұл құрылғыда 3D көрінбейді'))),
        h('div','e-side',h('small','',T('Келесі')),h('h2','',T(s)),h('p','',T('{0}-сабақ',n+1)+' · '+T('{0} сұрақ',CUTS[n+1]-CUTS[n])),
          h('div','e-go2',btn('e-main',()=>notes(s,n),T(failed?'Сабақты бастау':'3D-сабақты бастау')),!siteHero()&&btn('e-ghost',()=>creator(home),T('Кейіпкер'))),
          all.length>0&&h('p','e-stat',T('{0} / {1} сабақ өтілді',all.length,SUBJECTS.length*LESSONS)+' · '+T('Дәлдігі: {0}%',Math.round(all.reduce((a,b)=>a+b,0)/all.length))),warn())),
      Object.assign(btn('e-shelf',medals,h('span','e-shelf-head',h('b','',T('Белгілер')),h('small','',T('{0} / {1} жиналды',MEDALS.filter((_,i)=>got(i)).length,MEDALS.length))),h('span','e-row16',MEDALS.map((_,i)=>disc(i)))),{ariaLabel:T('Белгілер')+'. '+T('{0} / {1} жиналды',MEDALS.filter((_,i)=>got(i)).length,MEDALS.length)}),
      h('h2','',T('Пәндер')),h('div','e-grid',SUBJECTS.map(x=>btn('e-card',()=>subject(x),disc(ARMS[x].icon),h('span','',h('b','',T(x)),h('small','',T('{0} / {1} бөлік',doneOf(x),LESSONS))))))),home,'home');
  }

  /* ---------- белгілер ---------- */
  const day=t=>new Date(t).toLocaleDateString(LANG.get()==='en'?'en-GB':'ru-RU');
  // шарттың қаншасы орындалды: [бар, керек]
  const tally=id=>id<12?[doneOf(MEDALS[id].subject),LESSONS]:id===13?[dragons(),3]:id===14?[store.streak,10]:id===15?[store.right,100]:[0,1];
  const status=id=>{const [a,b]=tally(id);return got(id)?store.at[id]?T('Алынған күні: {0}',day(store.at[id])):T('Алынды'):id<12?T('{0} / {1} бөлік',a,b):b>1?Math.min(a,b)+' / '+b:''};
  function medals(){
    const tile=(m,i)=>btn('e-badge',()=>medal(i),disc(i),h('b','',T(m.name).replace('Математи','Матема\u00adти').replace('Читательская','Читатель\u00adская')),h('small','',status(i)));
    show('page',page(head(T('Белгілер'),home),h('p','e-lead',T('{0} / {1} жиналды',MEDALS.filter((_,i)=>got(i)).length,MEDALS.length)),h('div','e-badges',MEDALS.slice(0,12).map(tile)),
      h('h2','',T('Ерекше белгілер')),h('div','e-badges',MEDALS.slice(12).map((m,i)=>tile(m,i+12)))),medals,'medals');
  }
  function medal(id){
    const m=MEDALS[id],parts=m.subject?doneOf(m.subject):got(id)?LESSONS:0;
    show('page',page(head(T(m.name),medals),h('section','e-one',slot('medal','medal'+id,{id,parts,spin:true}),
      h('div','',h('p','e-q',T(m.how)),h('p','e-stat',status(id)),m.subject&&!got(id)&&h('div','e-go2',btn('e-main',()=>notes(m.subject,nextOf(m.subject)),T('Келесі')+': '+T('{0}-сабақ',nextOf(m.subject)+1)))))),()=>medal(id),'medal'+id);
  }

  /* ---------- пән мен конспект ---------- */
  function subject(s){
    const n=nextOf(s),d=doneOf(s);
    show('page',page(head(T(s),home),h('div','e-mark',disc(ARMS[s].icon),h('p','',d===LESSONS?T('Белгі толық сенікі'):T('Белгінің {0}/{1} бөлігі',d,LESSONS))),h('ol','e-list',Array.from({length:LESSONS},(_,i)=>{const v=best(s,i);
      return h('li','',btn(i===n?'e-row now':'e-row',()=>notes(s,i),h('span','e-num',String(i+1)),h('span','e-what',h('b','',T('{0}-сабақ',i+1)),h('small','',T('{0} сұрақ',CUTS[i+1]-CUTS[i])+' · '+(v===undefined?T('Әлі өтілмеген'):T('Үздік нәтиже: {0}%',v)))),h('span','e-go','→')))}))),()=>subject(s),'subject:'+s);
  }
  // бір сұрақтың аударылған бөліктері
  const li=()=>['kk','ru','en'].indexOf(LANG.get());
  function item(s,i){const raw=BANK[s][i],[q,right]=raw.split('|'),tq=LANG.q(raw);return {i,raw,q:tq(q),right:tq(right),why:WHY[s][i].split('|')[li()]}}
  const fact=x=>h('article','e-fact',h('p','',x.q),h('b','',x.right),h('span','',x.why));
  let startBtn=null;
  function notes(s,n){
    const ids=Array.from({length:CUTS[n+1]-CUTS[n]},(_,k)=>CUTS[n]+k);
    store.last=s;save();
    startBtn=btn('e-main',()=>begin(s,n,ids,true));refreshStart();
    show('page',page(head(T(s)+' · '+T('{0}-сабақ',n+1),()=>subject(s)),warn()||h('p','e-lead',T('Оқып шық. Дәл осы сұрақтар практикада шығады.')),h('div','e-facts',ids.map(i=>fact(item(s,i)))),
      h('div','e-actions e-read',!failed&&startBtn,btn(failed?'e-main':'e-ghost',()=>begin(s,n,ids,false),T('3D-сіз жауап беру')))),()=>notes(s,n),'notes:'+s+n);
  }
  function refreshStart(){
    if(!startBtn)return;const p=Math.round(loaded*100);
    startBtn.disabled=!game;startBtn.style.setProperty('--p',game?'100%':p+'%');startBtn.classList.toggle('loading',!game);
    startBtn.textContent=game?T('Практикаға өту'):p?T('3D жүктелуде {0}%',p):T('3D жүктелуде…');
  }

  /* ---------- сабақтың барысы ---------- */
  const mix=a=>{for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
  function begin(s,n,ids,in3d){
    run={s,n,ids,left:mix(ids.slice()),miss:new Set(),ok:new Set(),t:performance.now(),in3d,turn:0};callMe();
    tell('lesson_started',{subject:s,lesson:n+1,total:ids.length});
    if(!in3d)return plain();
    show('off');try{game.start(s,n)}catch(e){console.error(e);api.fail(e)}
  }
  // келесі сұрақ: қате кеткені кезектің соңына барады; бәрі бітсе, қателерден қайталаймыз
  function next(){
    if(!run.left.length)run.left=mix(run.miss.size?[...run.miss]:run.ids.slice());
    const i=run.left.shift(),raw=BANK[run.s][i],[q,right,...wrong]=raw.split('|'),options=mix([right,...wrong]);
    return {i,raw,q,options,answer:options.indexOf(right)};
  }
  function ask(_,x,done){
    const id='ask'+ ++run.turn;
    const draw=(picked=-1)=>{
      const it=item(run.s,x.i),tq=LANG.q(x.raw),again=run.ok.has(x.i)||run.miss.has(x.i),seen=new Set([...run.ok,...run.miss]).size+(picked>=0?0:1),ok=picked===x.answer;
      const list=h('div','e-answers',x.options.map((o,k)=>{const b=btn('e-answer'+(picked<0?'':k===x.answer?' right':k===picked?' bad':' dim'),()=>pick(k),h('kbd','',String(k+1)),h('span','',tq(o)));b.disabled=picked>=0;return b}));
      const title=again&&picked<0?T('Қайталау'):T('{0} / {1} сұрақ',Math.min(run.ids.length,Math.max(1,seen)),run.ids.length);
      const p=h('section','e-ask',h('div','e-top',h('span','',T(run.s)),h('span','',title)),h('p','e-q',it.q),list);
      if(picked>=0){const go=btn('e-main',()=>{if(run.in3d)show('off');done(ok,x)},T('Әрі қарай'));go.dataset.focus='';
        const w=h('div','e-why '+(ok?'ok':'no'),h('div','',h('b','',ok?T('Дұрыс'):T('Дұрыс жауап: {0}',it.right)),h('span','',it.why),!ok&&h('small','',T('Бұл сұрақ тағы бір рет шығады'))),go);w.setAttribute('role','status');p.append(w)}
      show(run.in3d?'over':'page',run.in3d?p:page(p),()=>draw(picked),id);keys=picked<0?[...list.children]:null;
    };
    const pick=k=>{const ok=k===x.answer;
      if(ok)run.ok.add(x.i);else{if(!run.ok.has(x.i))run.miss.add(x.i);run.left.push(x.i)}
      store.right+=ok;store.streak=ok?store.streak+1:0;award(Date.now(),fresh);save();
      tell('answer',{subject:run.s,lesson:run.n+1,correct:ok});if(game)UI.sfx(ok?'pickup':'wrong');draw(k)};
    draw();
  }
  function plain(){if(run.ok.size===run.ids.length)return finish();ask(null,next(),(ok,x)=>{PROFILE.track('answer',{ok,subject:run.s,q:x.raw});plain()})}
  function finish(){
    const {s,n,ids,miss}=run,right=ids.filter(i=>!miss.has(i)).length,pct=Math.round(right/ids.length*100),sec=Math.round((performance.now()-run.t)/1000),old=best(s,n);
    const id=ARMS[s].icon,was=doneOf(s),count=passed();
    store.done[s+':'+n]=Math.max(old??0,pct);award(Date.now(),fresh);save();
    const parts=doneOf(s),news=fresh.splice(0).filter(i=>i!==id),unlocked=siteHero()?null:OUTFITS.find(o=>o[3]>count&&o[3]<=passed())?.[0]??null;
    tell('lesson_completed',{subject:s,lesson:n+1,right,total:ids.length,percent:pct,seconds:sec,first:old===undefined,gain:Math.max(0,right-Math.round((old??0)/100*ids.length)),parts,medal:id,unlocked});
    const time=sec<60?sec+' '+T('с'):Math.round(sec/60)+' '+T('мин'),bad=[...miss];
    const draw=()=>{const nx=nextOf(s),more=parts<LESSONS,me=hero(),worn=me.outfit===unlocked;
      const wearIt=()=>{wear({...hero(),outfit:unlocked});draw()};
      show('page',page(head(T('Сабақ аяқталды')),h('p','e-lead',T(s)+' · '+T('{0}-сабақ',n+1)),
        h('section','e-win',h('div','e-duo',slot('medal','win',{id,parts:was,pop:parts>was,spin:parts===was},parts>was&&[1300,{parts}]),slot('hero','champ',{girl:me.girl,outfit:me.outfit,pose:'cheer',floor:true})),
          h('div','e-say',h('h2','',parts===LESSONS?T('Белгі толық сенікі'):T('Белгінің {0}/{1} бөлігі',parts,LESSONS)),h('p','',parts===LESSONS?T('Осы пәннің бес сабағы да өтілді.'):parts>was?T('Тағы {0} сабақ өтсең, белгі толық сенікі.',LESSONS-parts):T('Бұл бөлік сенде бұрыннан бар. Жаңасы келесі сабақта.')))),
        unlocked&&h('section','e-gift',h('span','e-thumb',Object.assign(h('img'),{src:EDU_ART.hero[(me.girl?'girl-':'boy-')+unlocked],alt:''})),h('b','',T('Жаңа киім: {0}',outfitName(unlocked))),Object.assign(btn('e-ghost',wearIt,T(worn?'Киілді':'Киіп көру')),{disabled:worn})),
        news.map(i=>h('section','e-gift',disc(i),h('div','',h('b','',T('Жаңа белгі: {0}',T(MEDALS[i].name))),h('small','',T(MEDALS[i].how))))),
        h('div','e-score',h('div','',h('b','',right+' / '+ids.length),h('span','',T('бірінші реттен'))),h('div','',h('b','',time),h('span','',T('уақыт')))),
        bad.length?[h('h2','',T('Осыны қайтала')),h('div','e-facts',bad.map(i=>fact(item(s,i))))]:h('p','e-lead',T('Бәрі бірінші реттен дұрыс. Келесі сабаққа өте аласың.')),
        h('div','e-actions',btn('e-main',()=>leave(()=>more?notes(s,nx):home()),T(more?'Келесі сабақ':'Барлық сабақтар')),btn('e-ghost',()=>leave(()=>notes(s,n)),T('Сабақты қайталау')),more&&btn('e-ghost',()=>leave(home),T('Барлық сабақтар')))),draw,'finish')};
    draw();
  }
  function leave(then){const r=run;run=null;if(r?.in3d)game?.stop();then()}
  // күші таусылса, жеңіліс жоқ: бір ұғымды қайталап, сол жерден жалғастырады
  function rest(done){
    const pool=run.miss.size?[...run.miss]:run.ids,i=pool[Math.random()*pool.length|0];
    const draw=()=>{const go=btn('e-main',()=>{show('off');done()},T('Практиканы жалғастыру'));go.dataset.focus='';show('over',h('section','e-ask',h('p','e-q',T('Үзіліс: бір ұғымды қайталап ал')),fact(item(run.s,i)),go),draw,'rest')};draw();
  }
  // практиканың ортасында 3D өшсе: берген жауаптары қалады, қалған сұрақтар кәдімгі тестпен жүреді
  function rescue(){
    run.in3d=false;run.left=mix(run.ids.filter(i=>!run.ok.has(i)));const me=hero();
    const draw=()=>show('page',page(head(T('3D тоқтап қалды')),h('p','e-lead',T('Жауаптарың сақталды. Сабақты 3D-сіз аяқтай аласың.')),h('div','e-stop',slot('hero','stop',{girl:me.girl,outfit:me.outfit,pose:'think',floor:true})),h('div','e-actions',btn('e-main',plain,T('Сабақты жалғастыру')))),draw,'rescue');draw();
  }
  addEventListener('keydown',e=>{if(!keys||e.repeat)return;const m=/^(?:Digit|Numpad)([1-4])$/.exec(e.code);if(m&&keys[m[1]-1]){e.preventDefault();keys[m[1]-1].click()}});
  LANG.on(()=>{refreshStart();view?.();tell('lang',{lang:LANG.get()==='kk'?'kz':LANG.get()})});

  const api={covering:true,next,ask,finish,rest,hero,
    count:()=>run?run.ids.length:3,
    zone:()=>run?T(run.s)+' · '+T('{0}-сабақ',run.n+1):'',
    // 3D практиканың жүктелуі: 0..1
    progress(p){loaded=Math.max(0,Math.min(1,+p||0));refreshStart()},
    // main.js дайын болғанда шақырады
    ready(g){const back=failed;game=g;failed='';const cov=SCREENS.covered;SCREENS.covered=()=>api.covering||cov();SCREENS.menu=()=>{UI.kit.clear();if(run){const s=run.s;run=null;subject(s)}};SND.ambient(false);PROFILE.hook=null;refreshStart();if(back&&!run)view?.()},
    // 3D ашылмады не өшіп қалды: сабақ онсыз жүре береді. why — қате не мәтін
    fail(why){
      if(failed)return;const g=game,r=run,w=String(why?.message||why||'');game=null;
      failed=w==='slow'?'Бұл құрылғыға 3D ауыр. Сабақты 3D-сіз өтуге болады: сұрақтары бірдей, белгі де беріледі.':/webgl/i.test(w)?'Браузерде 3D графика (WebGL) өшірулі. Сабақты 3D-сіз өтуге болады: сұрақтары бірдей, белгі де беріледі.':'3D ашылмады. Сабақты 3D-сіз өтуге болады: сұрақтары бірдей, белгі де беріледі.';
      if(!r)return view?.();
      if(r.in3d){run=null;try{g?.stop()}catch(e){console.error(e)}run=r;rescue()}
    }};
  addEventListener('error',e=>{if(!game&&e.error)api.fail(e.error)});   // WebGL жоқ құрылғы: 3D ашылмайды, сабақ онсыз жүреді
  LANG.apply();callMe();
  const qs=Q.get('subject'),ql=+Q.get('lesson'),enter=()=>SUBJECTS.includes(qs)?ql>=1&&ql<=LESSONS?notes(qs,ql-1):subject(qs):home();
  // көрсету api дайын болған соң басталады: show() оған сүйенеді
  if(siteHero()||own)enter();else creator(enter,true);
  tell('ready');
  return api;
})();
