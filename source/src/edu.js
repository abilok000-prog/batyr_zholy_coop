// Сабақ режимі (build.py edu): конспект → 3D жаттығу → талдау. Ойынның мәзірі, рейтингі, фаталитиі жоқ.
// Сайтқа iframe болып кіреді: ?embed=1&lang=kz|ru|en&subject=Физика&lesson=2 ; оқиғаларды postMessage арқылы жібереді:
// ready, height{px}, page (жаңа бет ашылды), screen{practice}, lesson_started, answer, lesson_completed{right,total,percent,seconds,first,gain}
window.EDU=(()=>{
  const KEY='zhol-practice:v1',CUTS=[0,4,8,12,15,18],LESSONS=5,SUBJECTS=Object.keys(BANK);
  const GLYPH={'Қазақстан тарихы':'1465','Дүниежүзі тарихы':'1789','Информатика':'</>','Физика':'F=ma','Химия':'H₂O','Биология':'А–Т','География':'48°N','Математика':'√x','Математикалық сауаттылық':'%','Оқу сауаттылығы':'«…»','Ағылшын тілі':'Aa','Құқық негіздері':'§'};
  /* ---------- мәтіндер: қазақша — кілт ---------- */
  Object.assign(I18N,{
    '3D жаттығу':['3D-практика','3D practice'],
    'Алдымен конспектіні оқисың, сосын сол сұрақтарға практикада жауап бересің. Бір сабақта 3–4 сұрақ.':['Сначала читаешь конспект, потом отвечаешь на эти же вопросы в практике. В одном уроке 3–4 вопроса.','Read the notes first, then answer the same questions in practice. Each lesson has 3–4 questions.'],
    'Сабақтар':['Уроки','Lessons'],'{0}-сабақ':['Урок\u00a0{0}','Lesson\u00a0{0}'],
    '{0} / {1} сабақ':['{0} из {1} уроков','{0} of {1} lessons'],
    '{0} / {1} сабақ өтілді':['Пройдено уроков: {0} из {1}','{0} of {1} lessons done'],
    'Бірінші жауаптардың дәлдігі: {0}%':['Точность с первой попытки: {0}%','First-try accuracy: {0}%'],
    '{0} сұрақ':['{0} {0:вопрос|вопроса|вопросов}','{0} {0:question|questions}'],
    'Келесі':['Дальше','Next up'],'Үздік нәтиже: {0}%':['Лучший результат: {0}%','Best result: {0}%'],'Әлі өтілмеген':['Ещё не пройден','Not done yet'],
    'Конспект':['Конспект','Notes'],'Оқып шық. Дәл осы сұрақтар практикада шығады.':['Прочитай. Именно эти вопросы будут в практике.','Read this. These exact questions come up in practice.'],
    'Практикаға өту':['Перейти к практике','Start practice'],'3D-сіз жауап беру':['Ответить без 3D','Answer without 3D'],'3D жүктелуде…':['3D загружается…','Loading 3D…'],
    '3D ашылмады, бірақ сабақты онсыз да өтуге болады.':['3D не открылось, но урок можно пройти и без него.','3D did not open, but you can do the lesson without it.'],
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
    'Браузерде видеокарта өшірулі, сондықтан 3D баяу. Chrome баптауларынан System бөлімін ашып, «Use graphics acceleration when available» дегенді қос.':['В браузере выключена видеокарта, поэтому 3D тормозит. Открой в настройках Chrome раздел System и включи «Use graphics acceleration when available».','Your browser isn’t using the graphics card, so 3D is slow. In Chrome settings open System and turn on “Use graphics acceleration when available”.']});
  // ойынның сөздері сабақта басқаша айтылады
  const SWAP={'Ойынға оралу':'Сабаққа оралу','Мәзірге шығу':'Сабақтан шығу','Өткен қалаларың сақталған':'Аяқталған сабақтар сақталған','Алдымен жауларды жең: {0}':'Алдымен жолды тазала: {0}','Қалқан сынды! Соқ!  {0} с':'Дұрыс! Енді соқ: {0} с','Батыр':'Оқушы','Браузерде видеокарта өшірулі, сондықтан ойын баяу. Chrome баптауларынан System бөлімін ашып, «Use graphics acceleration when available» дегенді қос.':'Браузерде видеокарта өшірулі, сондықтан 3D баяу. Chrome баптауларынан System бөлімін ашып, «Use graphics acceleration when available» дегенді қос.'};
  const T0=T;T=(s,...a)=>s==='{0}, {1} м'?T0('Сұраққа дейін {0} м',a[1]):T0(SWAP[s]||s,...a);

  /* ---------- сақтау: сабақ → үздік пайыз ---------- */
  let store={v:1,done:{},last:null};
  try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&s.v===1&&s.done&&typeof s.done==='object'){for(const k in s.done){const [a,b]=k.split(':'),v=s.done[k];if(SUBJECTS.includes(a)&&+b>=0&&+b<LESSONS&&v>=0&&v<=100)store.done[k]=+v}if(SUBJECTS.includes(s.last))store.last=s.last}}catch(_){}
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(store))}catch(_){}};
  const best=(s,i)=>store.done[s+':'+i],doneOf=s=>Array.from({length:LESSONS},(_,i)=>best(s,i)).filter(v=>v!==undefined).length;
  const nextOf=s=>{for(let i=0;i<LESSONS;i++)if(best(s,i)===undefined)return i;let m=0;for(let i=1;i<LESSONS;i++)if(best(s,i)<best(s,m))m=i;return m};

  /* ---------- сайтпен байланыс ---------- */
  const Q=new URLSearchParams(location.search),EMBED=Q.get('embed')==='1'&&parent!==window;
  const tell=(type,data={})=>{if(EMBED)parent.postMessage({source:'zhol-practice',type,...data},location.origin)};
  const langOf=v=>({kz:'kk',kk:'kk',ru:'ru',en:'en'})[v];
  if(langOf(Q.get('lang')))LANG.set(langOf(Q.get('lang')));
  // сайттың ішінде: фон мөлдір, тіл ауыстырғыш сайттікі, биіктігі мазмұнға сай (екі жүгірткі болмайды)
  const html=document.documentElement;html.classList.toggle('e-embed',EMBED);html.classList.toggle('e-sitelang',EMBED&&!!langOf(Q.get('lang')));
  let tall=0,practice=null;
  const size=new ResizeObserver(([x])=>{const px=Math.ceil(x.target.offsetHeight);if(px&&px!==tall)tell('height',{px:tall=px})});
  addEventListener('message',e=>{if(!EMBED||e.source!==parent||e.origin!==location.origin||e.data?.source!=='zhol-site')return;
    if(langOf(e.data.lang)){html.classList.add('e-sitelang');LANG.set(langOf(e.data.lang))}
    if(tall)tell('height',{px:tall});   // бет кеш қосылса, алғашқы хабарды өткізіп алған болады
    if(typeof e.data.name==='string'){PROFILE.data.name=PROFILE.tidy(e.data.name);PROFILE.save()}});

  /* ---------- бет ---------- */
  const root=document.getElementById('edu');let view=null,game=null,failed=false,run=null,keys=null;
  function h(tag,cls,...kids){const e=document.createElement(tag);if(cls)e.className=cls;if(tag==='button')e.type='button';for(const k of kids.flat())if(k!==null&&k!==undefined&&k!==false)e.append(k);return e}
  const btn=(cls,fn,...kids)=>{const b=h('button',cls,...kids);b.addEventListener('click',fn);return b};
  // mode: page — бет толық жабады; over — практиканың үстіндегі панель; off — жасырын
  function show(mode,node,again){
    keys=null;view=again||null;root.className=mode;root.replaceChildren(...(node?[node]:[]));api.covering=mode==='page';root.scrollTop=0;
    html.classList.toggle('e-cover',mode==='page');
    if(EMBED){size.disconnect();if(mode==='page')size.observe(node);if(practice!==(mode!=='page'))tell('screen',{practice:practice=mode!=='page'});if(mode==='page'&&again!==shown)tell('page')}
    if(game)SND.ambient(mode!=='page');
    if(mode!=='page'||again!==shown)root.querySelector('[data-focus]')?.focus({preventScroll:true});shown=again;
  }
  let shown=null;
  const langs=()=>{const r=h('div','e-langs');r.setAttribute('role','group');r.setAttribute('aria-label',T('Тіл'));
    for(const [id,t] of [['kk','KZ'],['ru','RU'],['en','EN']]){const b=btn('',()=>LANG.set(id),t);b.lang=id;b.setAttribute('aria-pressed',LANG.get()===id);r.append(b)}return r};
  const head=(title,back)=>h('header','e-head',back&&Object.assign(btn('e-back',back,'←'),{ariaLabel:T('Артқа')}),h('h1','',title),langs());
  const segs=s=>{const r=h('span','e-segs');for(let i=0;i<LESSONS;i++)r.append(h('i',best(s,i)===undefined?'':best(s,i)>=75?'on':'half'));return r};
  const page=(...kids)=>h('main','e-page',...kids);

  function home(){
    const all=Object.values(store.done),s=store.last||SUBJECTS[0],n=nextOf(s);
    const list=h('div','e-grid',SUBJECTS.map(x=>btn('e-card',()=>subject(x),h('span','e-glyph',GLYPH[x]||'•'),h('b','',T(x)),h('small','',T('{0} / {1} сабақ',doneOf(x),LESSONS)),segs(x))));
    show('page',page(head(T('3D жаттығу')),h('p','e-lead',T('Алдымен конспектіні оқисың, сосын сол сұрақтарға практикада жауап бересің. Бір сабақта 3–4 сұрақ.')),
      h('section','e-next',h('div','',h('small','',T('Келесі')),h('b','',T(s)+' · '+T('{0}-сабақ',n+1)),h('span','',T('{0} / {1} сабақ өтілді',all.length,SUBJECTS.length*LESSONS)+(all.length?' · '+T('Бірінші жауаптардың дәлдігі: {0}%',Math.round(all.reduce((a,b)=>a+b,0)/all.length)):''))),btn('e-main',()=>notes(s,n),T('Конспект'))),
      list),home);
  }
  function subject(s){
    const n=nextOf(s),again=()=>subject(s);
    show('page',page(head(T(s),home),h('ol','e-list',Array.from({length:LESSONS},(_,i)=>{const v=best(s,i);
      return h('li','',btn(i===n?'e-row now':'e-row',()=>notes(s,i),h('span','e-num',String(i+1)),h('span','e-what',h('b','',T('{0}-сабақ',i+1)),h('small','',T('{0} сұрақ',CUTS[i+1]-CUTS[i])+' · '+(v===undefined?T('Әлі өтілмеген'):T('Үздік нәтиже: {0}%',v)))),h('span','e-go','→')))}))),again);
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
    show('page',page(head(T(s)+' · '+T('{0}-сабақ',n+1),()=>subject(s)),h('p','e-lead',T('Оқып шық. Дәл осы сұрақтар практикада шығады.')),h('div','e-facts',ids.map(i=>fact(item(s,i)))),
      h('div','e-actions',startBtn,btn('e-ghost',()=>begin(s,n,ids,false),T('3D-сіз жауап беру'))),failed&&h('p','e-fine',T('3D ашылмады, бірақ сабақты онсыз да өтуге болады.'))),()=>notes(s,n));
  }
  function refreshStart(){if(!startBtn)return;startBtn.disabled=!game;startBtn.hidden=failed;startBtn.textContent=T(game?'Практикаға өту':'3D жүктелуде…')}

  /* ---------- сабақтың барысы ---------- */
  const mix=a=>{for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
  function begin(s,n,ids,in3d){
    run={s,n,ids,left:mix(ids.slice()),miss:new Set(),ok:new Set(),t:performance.now(),in3d};
    tell('lesson_started',{subject:s,lesson:n+1,total:ids.length});
    if(in3d){show('off');game.start(s,n)}else plain();
  }
  // келесі сұрақ: қате кеткені кезектің соңына барады; бәрі бітсе, қателерден қайталаймыз
  function next(){
    if(!run.left.length)run.left=mix(run.miss.size?[...run.miss]:run.ids.slice());
    const i=run.left.shift(),raw=BANK[run.s][i],[q,right,...wrong]=raw.split('|'),options=mix([right,...wrong]);
    return {i,raw,q,options,answer:options.indexOf(right)};
  }
  function ask(_,x,done){
    const draw=(picked=-1)=>{
      const it=item(run.s,x.i),tq=LANG.q(x.raw),again=run.ok.has(x.i)||run.miss.has(x.i),seen=new Set([...run.ok,...run.miss]).size+(picked>=0?0:1),ok=picked===x.answer;
      const list=h('div','e-answers',x.options.map((o,k)=>{const b=btn('e-answer'+(picked<0?'':k===x.answer?' right':k===picked?' bad':' dim'),()=>pick(k),h('kbd','',String(k+1)),h('span','',tq(o)));b.disabled=picked>=0;return b}));
      const title=again&&picked<0?T('Қайталау'):T('{0} / {1} сұрақ',Math.min(run.ids.length,Math.max(1,seen)),run.ids.length);
      const p=h('section','e-ask',h('div','e-top',h('span','',T(run.s)),h('span','',title)),h('p','e-q',it.q),list);
      if(picked>=0){const go=btn('e-main',()=>{show('off');done(ok,x)},T('Әрі қарай'));go.dataset.focus='';
        const w=h('div','e-why '+(ok?'ok':'no'),h('div','',h('b','',ok?T('Дұрыс'):T('Дұрыс жауап: {0}',it.right)),h('span','',it.why),!ok&&h('small','',T('Бұл сұрақ тағы бір рет шығады'))),go);w.setAttribute('role','status');p.append(w)}
      show(run.in3d?'over':'page',run.in3d?p:page(p),()=>draw(picked));keys=picked<0?[...list.children]:null;
    };
    const pick=k=>{const ok=k===x.answer;
      if(ok)run.ok.add(x.i);else{if(!run.ok.has(x.i))run.miss.add(x.i);run.left.push(x.i)}
      tell('answer',{subject:run.s,lesson:run.n+1,correct:ok});if(game)UI.sfx(ok?'pickup':'wrong');draw(k)};
    draw();
  }
  function plain(){if(run.ok.size===run.ids.length)return finish();ask(null,next(),(ok,x)=>{PROFILE.track('answer',{ok,subject:run.s,q:x.raw});plain()})}
  function finish(){
    const {s,n,ids,miss}=run,right=ids.filter(i=>!miss.has(i)).length,pct=Math.round(right/ids.length*100),sec=Math.round((performance.now()-run.t)/1000),old=best(s,n);
    store.done[s+':'+n]=Math.max(old??0,pct);save();
    tell('lesson_completed',{subject:s,lesson:n+1,right,total:ids.length,percent:pct,seconds:sec,first:old===undefined,gain:Math.max(0,right-Math.round((old??0)/100*ids.length))});
    const time=sec<60?sec+' '+T('с'):Math.round(sec/60)+' '+T('мин'),bad=[...miss];
    const draw=()=>{const nx=nextOf(s),more=doneOf(s)<LESSONS,go=btn('e-main',()=>leave(()=>more?notes(s,nx):home()),T(more?'Келесі сабақ':'Барлық сабақтар'));
      show('page',page(head(T('Сабақ аяқталды')),h('p','e-lead',T(s)+' · '+T('{0}-сабақ',n+1)),h('div','e-score',h('div','',h('b','',right+' / '+ids.length),h('span','',T('бірінші реттен'))),h('div','',h('b','',time),h('span','',T('уақыт')))),
        bad.length?[h('h2','',T('Осыны қайтала')),h('div','e-facts',bad.map(i=>fact(item(s,i))))]:h('p','e-lead',T('Бәрі бірінші реттен дұрыс. Келесі сабаққа өте аласың.')),
        h('div','e-actions',go,btn('e-ghost',()=>leave(()=>notes(s,n)),T('Сабақты қайталау')),more&&btn('e-ghost',()=>leave(home),T('Барлық сабақтар')))),draw)};
    draw();
  }
  function leave(then){const r=run;run=null;if(r?.in3d)game.stop();then()}
  // күші таусылса, жеңіліс жоқ: бір ұғымды қайталап, сол жерден жалғастырады
  function rest(done){
    const pool=run.miss.size?[...run.miss]:run.ids,i=pool[Math.random()*pool.length|0];
    const draw=()=>{const go=btn('e-main',()=>{show('off');done()},T('Практиканы жалғастыру'));go.dataset.focus='';show('over',h('section','e-ask',h('p','e-q',T('Үзіліс: бір ұғымды қайталап ал')),fact(item(run.s,i)),go),draw)};draw();
  }
  addEventListener('keydown',e=>{if(!keys||e.repeat)return;const m=/^(?:Digit|Numpad)([1-4])$/.exec(e.code);if(m&&keys[m[1]-1]){e.preventDefault();keys[m[1]-1].click()}});
  LANG.on(()=>{refreshStart();view?.();tell('lang',{lang:LANG.get()==='kk'?'kz':LANG.get()})});

  const api={covering:true,next,ask,finish,rest,
    count:()=>run?run.ids.length:3,
    zone:()=>run?T(run.s)+' · '+T('{0}-сабақ',run.n+1):'',
    // main.js дайын болғанда шақырады
    ready(g){game=g;const cov=SCREENS.covered;SCREENS.covered=()=>api.covering||cov();SCREENS.menu=()=>{UI.kit.clear();if(run){const s=run.s;run=null;subject(s)}};SND.ambient(false);PROFILE.hook=null;refreshStart()},
    fail(){failed=true;refreshStart();if(!run)view?.()}};
  addEventListener('error',()=>{if(!game&&!failed)api.fail()});   // WebGL жоқ құрылғы: 3D ашылмайды, сабақ онсыз жүреді
  LANG.apply();
  const qs=Q.get('subject'),ql=+Q.get('lesson');
  if(SUBJECTS.includes(qs))ql>=1&&ql<=LESSONS?notes(qs,ql-1):subject(qs);else home();
  tell('ready');
  return api;
})();
