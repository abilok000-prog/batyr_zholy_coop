// Интерфейс: HUD, шайқас панелі, сый, соңғы экран, дыбыс, сенсорлық батырмалар. Мәзір мен қалған экрандар — screens*.js.
const UI=(()=>{
  const REWARDS=[
    ['hp','M12 21C4 15 2 11 2 7.500a5 5 0 0 1 10-1.500 5 5 0 0 1 10 1.500C22 11 20 15 12 21Z','Зор денсаулық','Ең жоғарғы HP +25, жараң түгел жазылады'],
    ['power','M13 2 4 14h6l-1 8 10-13h-6z','Білім күші','Қару мен сиқырдың күші +25%'],
    ['hint','M12 2a7 7 0 0 0-4 12.700V17h8v-2.300A7 7 0 0 0 12 2ZM9 19h6v1.500H9zm1 2.500h4V23h-4z','Дана кеңесі','50/50 көмегі тағы екеу қосылады']];
  // сиқырлар: id, атауы, мана бағасы, қай жалмауыздан кейін ашылады, белгі
  const SPELLS=[
    ['fire','От',20,0,'Z','M12 2c1 5 7 7 7 12.500a7 7 0 0 1-14 0C5 11 8 9 8.500 6.500c2 1 3 3 3 5C14 9 13 5 12 2Z'],
    ['heal','Ем',35,1,'X','M9 3h6v6h6v6h-6v6H9v-6H3V9h6z'],
    ['bolt','Найзағай',45,2,'C','M13 2 4 14h6l-1 8 10-13h-6z'],
    ['wind','Құйын',60,3,'V','M3 4h18v2.500H3zM5 9h13v2.500H5zM8 14h9v2.500H8zM10 19h4v2.500h-4z']];
  const ACTIONS=[['attack','Соққы'],['magic','Сиқыр'],['jump','Секіру'],['dash','Сырғу']];
  const DIRS=['left','right','up','down'];
  let root,hudEl,touchEl,stickEl,spellsEl,tutEl=null,layer,questEl,api,back=null,G=null,muted=SND.muted,ac=null,noise=null,keys=null,timer=0,tutTimer=0,tutDone=false,cache='',screen='',touch=false,stickId=null;
  const held={};for(const [k] of ACTIONS)held[k]=new Set();
  const stickOn={left:false,right:false,up:false,down:false};
  const el=(cls,html='',tag='div')=>{const e=document.createElement(tag);e.className=cls;e.innerHTML=html;if(tag==='button')e.type='button';return e};
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  // ойын жүріп тұрса, бос орын батырманы қайта баспауы керек
  const tap=(b,fn)=>b.addEventListener('click',()=>{fn();if(!screen)document.activeElement?.blur?.()});

  /* ---------- дыбыс ---------- */
  // негізгі дыбыс — SND (audio.js); төмендегі синтез оның дыбысы дайын болмағанда ғана қосалқы
  function audio(){
    if(SND.unlock()){ac=SND.ctx;return ac}
    if(!ac){const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;ac=new C()}
    if(ac.state==='suspended')ac.resume();
    return ac;
  }
  function tone(f,to,dur,type='sine',vol=.18,at=0){
    const t=ac.currentTime+at,o=ac.createOscillator(),g=ac.createGain();
    o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(to,t+dur);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    o.connect(g).connect(SND.out||ac.destination);o.start(t);o.stop(t+dur+.02);
  }
  // ақ шу: сабля мен сырғудың ысқырығы
  function swish(f,to,dur,vol,at=0){
    if(!noise){noise=ac.createBuffer(1,ac.sampleRate/2,ac.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
    const t=ac.currentTime+at,s=ac.createBufferSource(),q=ac.createBiquadFilter(),g=ac.createGain();
    s.buffer=noise;q.type='bandpass';q.Q.value=1.6;q.frequency.setValueAtTime(f,t);q.frequency.exponentialRampToValueAtTime(to,t+dur);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+dur*.3);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    s.connect(q).connect(g).connect(SND.out||ac.destination);s.start(t);s.stop(t+dur+.02);
  }
  const SOUNDS={
    slash:()=>{swish(5200,900,.16,.3);tone(1800,700,.07,'triangle',.04)},
    magic:()=>{[440,660,990].forEach((f,i)=>tone(f,f*1.5,.2,'sine',.09,i*.05));swish(900,4000,.3,.1)},
    dash:()=>swish(500,2400,.22,.22),
    pickup:()=>{tone(880,890,.08,'sine',.14);tone(1320,1340,.14,'sine',.12,.07)},
    jump:()=>tone(260,620,.16,'square',.07),
    land:()=>tone(130,60,.1,'triangle',.16),
    stomp:()=>{tone(220,50,.18,'square',.12);tone(500,900,.08,'sine',.1,.06)},
    scroll:()=>[660,880,1320].forEach((f,i)=>tone(f,f,.14,'triangle',.13,i*.07)),
    hurt:()=>tone(320,70,.3,'sawtooth',.13),
    hit:()=>{tone(700,110,.1,'sawtooth',.1);tone(160,50,.14,'triangle',.25)},
    wrong:()=>{tone(200,190,.18,'square',.09);tone(150,135,.3,'square',.09,.16)},
    win:()=>[523,659,784,1047].forEach((f,i)=>tone(f,f,i<3?.18:.55,'triangle',.18,i*.13)),
    boss:()=>{tone(98,92,.9,'sawtooth',.14);tone(147,139,.9,'sawtooth',.09,.05);tone(70,40,.5,'triangle',.3,.45)},
    click:()=>tone(720,520,.06,'triangle',.12)};
  // жаңа атаулардың қосалқы дыбысы: ұқсас ескі синтезге бағыттау
  const ALIAS={step:'land',swing1:'slash',swing2:'slash',swing3:'slash',hitflesh:'hit',hitbone:'hit',hitmetal:'hit',shield:'click',break:'hit',
    wood:'hit',rock:'stomp',fire:'magic',fireHit:'stomp',heal:'pickup',bolt:'magic',wind:'dash',roar:'boss',spawn:'magic',orb:'pickup'};
  // opts: {x,z,vol}; контекст тек қимылдан ашылады (SND өзі тыңдайды)
  function sfx(name,opts){
    if(muted||SND.play(name,opts))return;
    const f=SOUNDS[name]||SOUNDS[ALIAS[name]];
    if(f&&SND.ctx&&SND.ctx.state==='running'){ac=SND.ctx;try{f()}catch(_){}}
  }
  function setMuted(v){muted=v;SND.setMuted(v);sfx('click')}

  /* ---------- сенсорлық басқару ---------- */
  function press(k){if(!G.input[k])G.input.pressed[k]=true;G.input[k]=true}
  // джойстик: 8 бағыт, ортасында өлі аймақ
  function steer(x,y){
    const r=stickEl.firstChild.getBoundingClientRect(),R=r.width/2;
    let dx=(x-r.left-R)/R,dy=(y-r.top-R)/R;
    const d=Math.hypot(dx,dy);if(d>1){dx/=d;dy/=d}
    stickEl.querySelector('i').style.transform='translate('+dx*stickEl.firstChild.offsetWidth*.31+'px,'+dy*stickEl.firstChild.offsetWidth*.31+'px)';
    const far=d>.24;
    set('left',far&&dx/Math.min(d,1)<-.38);set('right',far&&dx/Math.min(d,1)>.38);
    set('up',far&&dy/Math.min(d,1)<-.38);set('down',far&&dy/Math.min(d,1)>.38);
  }
  function set(k,v){
    if(v===stickOn[k])return;stickOn[k]=v;
    if(!G)return;
    if(v)press(k);else G.input[k]=false;
  }
  function dropStick(){
    stickId=null;for(const k of DIRS)set(k,false);
    stickEl.classList.remove('on');stickEl.querySelector('i').style.transform='';
  }
  function release(){
    dropStick();
    for(const k in held){if(held[k].size&&G)G.input[k]=false;held[k].clear()}
    touchEl.querySelectorAll('.on').forEach(b=>b.classList.remove('on'));
  }
  function joystick(){
    const z=el('stick','<div class="base"><i></i></div>');z.setAttribute('aria-label',T('Жүру джойстигі'));
    z.addEventListener('pointerdown',e=>{
      e.preventDefault();if(!G||stickId!==null)return;audio();
      stickId=e.pointerId;z.classList.add('on');
      try{z.setPointerCapture(e.pointerId)}catch(_){}
      steer(e.clientX,e.clientY);
    });
    z.addEventListener('pointermove',e=>{if(e.pointerId===stickId)steer(e.clientX,e.clientY)});
    const up=e=>{if(e.pointerId===stickId)dropStick()};
    ['pointerup','pointercancel','lostpointercapture'].forEach(n=>z.addEventListener(n,up));
    return z;
  }
  function padButton(k,label){
    const b=el('pad pad-'+k,label,'button');
    b.addEventListener('pointerdown',e=>{
      e.preventDefault();if(!G)return;audio();
      try{b.setPointerCapture(e.pointerId)}catch(_){}
      press(k);held[k].add(e.pointerId);b.classList.add('on');
    });
    const up=e=>{if(held[k].delete(e.pointerId)&&!held[k].size){if(G)G.input[k]=false;b.classList.remove('on')}};
    ['pointerup','pointercancel','lostpointercapture'].forEach(n=>b.addEventListener(n,up));
    return b;
  }

  /* ---------- сиқыр таңдау ---------- */
  function spellBar(){
    const bar=el('spells hidden');
    for(const [id,m] of Object.entries(window.MAGIC||{}))if(!SPELLS.some(s=>s[0]===id))SPELLS.push([id,m.name,m.cost,m.need,m.key,m.icon]);
    for(const [id,name,cost,,key,path] of SPELLS){
      const b=el('spell s-'+id,'<svg viewBox="0 0 24 24"><path d="'+path+'"/></svg><b>'+cost+'</b><kbd>'+key+'</kbd>','button');
      b.dataset.name=T(name);
      // pointerdown: жүріп келе жатып басқа саусақпен де таңдалады
      const pick=()=>{if(!G||b.classList.contains('locked'))return;G.input.spell=id;sfx('click')};
      b.addEventListener('pointerdown',e=>{e.preventDefault();audio();pick()});
      b.addEventListener('click',e=>{if(e.detail===0)pick()});
      bar.appendChild(b);
    }
    return bar;
  }

  /* ---------- туториал ---------- */
  function closeTutorial(){clearTimeout(tutTimer);if(tutEl){tutEl.remove();tutEl=null}}
  function tutorial(){
    tutDone=true;
    const goal=window.EDU?'<b>'+T('Жауларды жеңіп, сұрақтарға жет')+'</b>':'';
    const list=window.EDU
      ?touch?[[T('Джойстик'),T('жүру')],[T('Соққы'),T('жауды ұру')],[T('Экранды сүйреу'),T('камера')]]
        :[['WASD',T('жүру')],[T('Сол батырма'),T('соққы')],[T('Оң батырма'),T('сиқыр')],['Shift',T('сырғу')]]
      :touch
      ?[[T('Джойстик'),T('жүру')],[T('Экранды сүйреу'),T('камера')],[T('Екі рет түрту'),T('жауды нысанаға алу')],[T('Екі саусақ'),T('жақындату')]]
      :[['WASD',T('жүру')],[T('Сол батырма'),T('соққы')],[T('Оң батырма'),T('сиқыр')],['Shift',T('сырғу')],['Tab',T('нысанаға алу')]];
    tutEl=el('tut'+(touch?' touching':''),goal+list.map(([k,v])=>'<span><kbd>'+k+'</kbd> '+v+'</span>').join('')+'<button type="button" aria-label="'+T('Жабу')+'">✕</button>');
    tap(tutEl.querySelector('button'),closeTutorial);
    root.appendChild(tutEl);
    tutTimer=setTimeout(closeTutorial,12000);
  }

  /* ---------- HUD баптау: орнын сүйреу, өлшемін өзгерту ---------- */
  const KEY='batyr-hud-v1',NAMES={me:'Өмір жолағы',foe:'Жау жолағы',stick:'Джойстик',attack:'Соққы',magic:'Сиқыр',jump:'Секіру',dash:'Сырғу',spells:'Сиқыр таңдау'};
  let parts={},saved={p:{},l:{}},gear,editEl=null,sel=null,drag=null,backMode='';
  try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&s.p&&s.l)saved=s}catch(_){}
  const side=()=>innerHeight>innerWidth?'p':'l';
  const conf=id=>saved[side()][id]||(saved[side()][id]={x:0,y:0,s:1});
  function store(){try{localStorage.setItem(KEY,JSON.stringify(saved))}catch(_){}}
  function applyLayout(){
    for(const id in parts){
      const c=saved[side()][id],e=parts[id];
      e.style.translate=c?(c.x*innerWidth)+'px '+(c.y*innerHeight)+'px':'';
      e.style.scale=c?c.s:'';
    }
  }
  function select(id){
    sel=id;
    for(const k in parts)parts[k].classList.toggle('picked',k===id);
    if(!editEl)return;
    editEl.querySelector('.name').textContent=T(id?NAMES[id]:'Барлығы');
    const s=id?conf(id).s:Object.keys(parts).reduce((a,k)=>a+((saved[side()][k]||{}).s||1),0)/Object.keys(parts).length;
    editEl.querySelector('input').value=Math.round(s*100);
    editEl.querySelector('output').textContent=Math.round(s*100)+'%';
  }
  // элемент экраннан шығып кетпесін
  function keepInside(id){
    const c=conf(id),r=parts[id].getBoundingClientRect();
    if(!r.width)return;
    const dx=Math.max(4-r.left,0)||Math.min(innerWidth-4-r.right,0),dy=Math.max(4-r.top,0)||Math.min(innerHeight-4-r.bottom,0);
    if(dx||dy){c.x+=dx/innerWidth;c.y+=dy/innerHeight;applyLayout()}
  }
  function openEditor(){
    if(editEl||!G)return;
    release();closeTutorial();backMode=G.mode;G.mode='hud';
    layer.classList.add('hidden');gear.classList.add('hidden');
    root.classList.add('editing');
    for(const e of [hudEl,touchEl,spellsEl])e.classList.remove('hidden');
    parts.foe.classList.remove('hidden');
    spellsEl.classList.toggle('touching',touch);
    if(!touch)touchEl.classList.add('hidden');
    if(backMode!=='run'){bar(parts.me.querySelector('.hp'),100,100);bar(parts.me.querySelector('.mana'),60,100);bar(parts.foe.querySelector('.bar'),100,100);parts.foe.querySelector('b').textContent=T('Жау')}
    editEl=el('editor',
      '<p>'+T('Керек батырманы сүйреп апар. Өлшемін өзгерту үшін оны басып, сырғытпаны жылжыт.')+'</p>'+
      '<label><span class="name"></span><input type="range" min="60" max="180" step="5"><output></output></label>'+
      '<div><button type="button" class="all">'+T('Барлығы')+'</button><button type="button" class="reset">'+T('Қалпына келтіру')+'</button><button type="button" class="ok">'+T('Дайын')+'</button></div>');
    editEl.querySelector('input').addEventListener('input',e=>{
      const v=e.target.value/100;
      for(const k of sel?[sel]:Object.keys(parts))conf(k).s=v;
      applyLayout();for(const k of sel?[sel]:Object.keys(parts))keepInside(k);
      editEl.querySelector('output').textContent=e.target.value+'%';store();
    });
    tap(editEl.querySelector('.all'),()=>select(null));
    tap(editEl.querySelector('.reset'),()=>{saved[side()]={};applyLayout();select(null);store()});
    tap(editEl.querySelector('.ok'),closeEditor);
    root.appendChild(editEl);select(null);
  }
  function closeEditor(){
    if(!editEl)return;
    editEl.remove();editEl=null;drag=null;select(null);root.classList.remove('editing');
    layer.classList.remove('hidden');G.mode=backMode;cache='';
    if(backMode==='menu'){hudEl.classList.add('hidden');touchEl.classList.add('hidden');spellsEl.classList.add('hidden')}
    else touchEl.classList.toggle('hidden',!touch);
    store();
  }
  function bindEditor(){
    parts={me:hudEl.querySelector('.me'),foe:hudEl.querySelector('.foe'),stick:stickEl,spells:spellsEl};
    for(const [k] of ACTIONS)parts[k]=touchEl.querySelector('.pad-'+k);
    for(const id in parts)parts[id].dataset.part=id;
    // capture: баптау кезінде батырмалардың өз әрекеті іске қосылмайды
    root.addEventListener('pointerdown',e=>{
      const p=editEl&&e.target.closest('[data-part]');if(!p)return;
      e.preventDefault();e.stopPropagation();
      const c=conf(p.dataset.part);
      drag={id:p.dataset.part,pointer:e.pointerId,x:e.clientX,y:e.clientY,cx:c.x,cy:c.y};
      select(drag.id);
    },true);
    addEventListener('pointermove',e=>{
      if(!drag||e.pointerId!==drag.pointer)return;
      const c=conf(drag.id);
      c.x=drag.cx+(e.clientX-drag.x)/innerWidth;c.y=drag.cy+(e.clientY-drag.y)/innerHeight;
      applyLayout();keepInside(drag.id);
    });
    const up=e=>{if(drag&&e.pointerId===drag.pointer){drag=null;store()}};
    addEventListener('pointerup',up);addEventListener('pointercancel',up);
    addEventListener('resize',()=>{applyLayout();if(editEl)select(sel)});
    applyLayout();
  }

  /* ---------- экрандар ---------- */
  function clear(){clearTimeout(timer);keys=null;back=null;screen='';layer.innerHTML='';layer.className='layer'}
  // onBack — Esc басылғанда не болатыны
  function open(name,node,onBack){clear();screen=name;back=onBack||null;layer.className='layer is-'+name;layer.appendChild(node);layer.scrollTop=0;node.querySelector('[data-focus]')?.focus({preventScroll:true})}

  function init(handlers){
    api=handlers;root=document.getElementById('ui');
    hudEl=el('hud hidden',
      '<div class="side me"><b></b><div class="bar hp"><i></i><span></span></div><div class="bar mana"><i></i><span></span></div></div>'+
      '<div class="side foe"><b></b><div class="bar"><i></i><span></span></div></div>'+
      '<div class="road">'+'<em></em>'.repeat(5)+'</div><div class="streak"></div>');
    touchEl=el('touch hidden');
    stickEl=joystick();
    touchEl.append(stickEl,...ACTIONS.map(([k,t])=>padButton(k,T(t))));
    spellsEl=spellBar();
    layer=el('layer');
    gear=el('gear','<svg viewBox="0 0 24 24"><path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.500"/><circle cx="15" cy="17" r="2.500"/></svg>','button');
    gear.setAttribute('aria-label',T('Баптаулар'));tap(gear,()=>{sfx('click');SCREENS.settings()});
    questEl=el('questline hidden');
    root.append(hudEl,questEl,touchEl,spellsEl,layer,gear);
    // тіл ауысқанда тұрақты элементтерді қайта жазамыз; ашық экранды screens.js жаңартады
    LANG.on(()=>{
      stickEl.setAttribute('aria-label',T('Жүру джойстигі'));gear.setAttribute('aria-label',T('Баптаулар'));
      for(const [k,t] of ACTIONS)touchEl.querySelector('.pad-'+k).textContent=T(t);
      SPELLS.forEach((s,i)=>{spellsEl.children[i].dataset.name=T(s[1])});
      closeTutorial();cache='';
    });
    bindEditor();SCREENS.init();
    touch=navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches;
    addEventListener('pointerdown',e=>{if(e.pointerType==='touch')touch=true;audio()},true);
    addEventListener('blur',release);
    addEventListener('orientationchange',release);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)release()});
    addEventListener('contextmenu',e=>e.preventDefault());
    addEventListener('keydown',e=>{
      if(e.repeat||editEl||SCREENS.awarding())return;
      if(e.code==='Escape'){
        if(back){e.preventDefault();back()}
        else if(!screen&&G&&G.mode==='run'&&!document.pointerLockElement)SCREENS.settings();
        return;
      }
      if(!keys)return;
      const m=/^(?:Digit|Numpad)([1-4])$/.exec(e.code);
      if(m&&keys[m[1]-1]){e.preventDefault();keys[m[1]-1].click()}
    });
  }

  function showMenu(){
    if(G){release();G.mode='menu';G.hero=null;G.boss=null}
    closeTutorial();tutDone=false;SCREENS.menu();
  }

  // мәтін панельге сыймаса, қаріпті кішірейтеміз
  function fit(p){
    let s=1;p.style.setProperty('--fit',s);
    const body=p.querySelector('.body');
    while(s>.66&&body.scrollHeight>body.clientHeight+1){s-=.04;p.style.setProperty('--fit',s.toFixed(2))}
  }

  function battle(state,question,onResolve){
    G=state;
    const tq=LANG.q(question.raw);
    const p=el('panel',
      '<div class="top"><span class="who">'+esc(T('{0} қалқанын сындыр',T(G.boss.name)))+'</span><button type="button" class="hint"></button></div>'+
      '<div class="body"><p class="q">'+esc(tq(question.q))+'</p><div class="answers"></div></div>');
    const list=p.querySelector('.answers'),hint=p.querySelector('.hint');
    let done=false,used=false;
    const buttons=question.options.map((text,i)=>{
      const b=el('answer','<kbd>'+(i+1)+'</kbd><span>'+esc(tq(text))+'</span>','button');
      tap(b,()=>{
        if(done||b.disabled)return;done=true;keys=null;
        const ok=i===question.answer;
        buttons.forEach(x=>x.disabled=true);hint.disabled=true;
        b.classList.add(ok?'right':'bad');buttons[question.answer].classList.add('right');
        sfx('click');
        timer=setTimeout(()=>{clear();onResolve(ok,question)},ok?600:900);
      });
      list.appendChild(b);return b;
    });
    const label=()=>{hint.textContent=T('50/50, қалды {0}',G.hints);hint.disabled=used||G.hints<1};
    tap(hint,()=>{
      if(done||used||G.hints<1)return;
      used=true;G.hints--;label();sfx('scroll');
      buttons.map((b,i)=>i).filter(i=>i!==question.answer).sort(()=>Math.random()-.5).slice(0,2)
        .forEach(i=>{buttons[i].disabled=true;buttons[i].classList.add('gone')});
    });
    label();open('battle',p);keys=buttons;fit(p);
  }
  function closeBattle(){if(screen==='battle')clear()}

  function reward(cb,note){
    if(!note){const l=G&&G.boss?SPELLS.filter(s=>s[3]===G.boss.index+1):[];if(l.length)note=T('Жаңа сиқыр ашылды: {0}',l.map(s=>T(s[1]).toLowerCase()+(touch?'':' ('+s[4]+')')).join(', '))}
    const w=el('reward','<h2>'+T('Жеңіс сыйы')+'</h2><p>'+(note?(touch?note.replace(/ \([A-Z0-9]\)/g,''):note)+'<br>':'')+T('Біреуін таңда, батыр')+'</p><div class="cards"></div>');
    let done=false;
    const cards=REWARDS.map(([id,path,title,text],i)=>{
      const b=el('card c-'+id,'<svg viewBox="0 0 24 24"><path d="'+path+'"/></svg><b>'+T(title)+'</b><span>'+T(text)+'</span><kbd>'+(i+1)+'</kbd>','button');
      tap(b,()=>{if(done)return;done=true;sfx('scroll');clear();cb(id)});
      w.querySelector('.cards').appendChild(b);return b;
    });
    open('reward',w);keys=cards;SCREENS.celebrate();
  }

  // осы ойында қателескен сұрақтар: үшеуін дұрыс жауабымен көрсетеміз
  function review(box){
    const list=PROFILE.wrong;if(!list.length){box.remove();return}
    box.appendChild(el('',T('Қайталап қой'),'h3'));
    const ol=el('','','ul');
    for(const raw of list.slice(-3)){const [q,right]=raw.split('|').map(LANG.q(raw)),li=el('','','li');li.append(el('',esc(q),'span'),el('',esc(right),'b'));ol.appendChild(li)}
    box.appendChild(ol);
    if(list.length>3)box.appendChild(el('',T('Тағы {0} сұрақ қателер дәптерінде',list.length-3),'p'));
  }
  function end(win,stats,again){
    release();closeTutorial();
    const total=stats.right+stats.wrong,pct=total?Math.round(stats.right*100/total):0;
    const w=el('result',
      '<h2>'+T(win?'Жеңіс!':'Әттең, құладың…')+'</h2>'+
      '<p>'+T(win?'Бес жалмауыздың бесеуі де тізе бүкті. Нағыз батыр екенсің!':'Батыр бір сүрінгенмен жолдан қайтпайды. Тұр да, қайта сынас!')+'</p>'+
      '<dl><div><dt>'+T('Дұрыс')+'</dt><dd class="g">'+stats.right+'</dd></div><div><dt>'+T('Қате')+'</dt><dd class="r">'+stats.wrong+'</dd></div><div><dt>'+T('Дәлдік')+'</dt><dd>'+pct+'%</dd></div></dl>'+
      '<div class="review"></div><div class="row"></div>');
    review(w.querySelector('.review'));
    const row=w.querySelector('.row');
    const main=el('cta',T(win?'Басты мәзірге':'Қайта шайқасу'),'button');
    tap(main,()=>{sfx('click');clear();again()});row.appendChild(main);
    if(!win){const m=el('cta ghost',T('Мәзірге'),'button');tap(m,()=>{sfx('click');api.quit()});row.appendChild(m)}
    open(win?'win':'lose',w);
    sfx(win?'win':'wrong');SCREENS.celebrate();
  }

  function bar(el,v,max){
    el.querySelector('i').style.transform='scaleX('+Math.max(0,Math.min(1,v/max))+')';
    el.querySelector('span').textContent=Math.floor(v<1&&v>0?1:v)+' / '+max;
  }
  function hud(state){
    G=state;
    if(editEl)return;
    gear.classList.toggle('hidden',!(screen===''&&G.mode==='run'));
    const h=G.hero,b=G.boss,on=!!h&&!!b&&['','battle','reward'].includes(screen)&&G.mode!=='pause',run=on&&G.mode==='run',pads=run&&touch;
    if(pads===touchEl.classList.contains('hidden')){touchEl.classList.toggle('hidden',!pads);if(!pads)release()}
    if(run&&!tutDone&&(b.index===0||window.EDU))tutorial();
    if(tutEl&&(!run||(G.level&&G.level.arena)))closeTutorial();
    if(on&&SPELLS.some(s=>s[0]===G.input.spell&&b.index<s[3]))G.input.spell='fire';
    const fight=on&&(G.mode!=='run'||!!(G.level&&G.level.arena));
    const mana=on?Math.floor(h.mana):0;
    const key=on?[h.hp,h.maxHp,mana,h.maxMana,b.hp,b.index,b.dead,G.streak,fight,run,touch,G.input.spell,PROFILE.data.name].join():'';
    if(key===cache)return;cache=key;
    hudEl.classList.toggle('hidden',!on);
    questEl.classList.toggle('hidden',!run);
    spellsEl.classList.toggle('hidden',!run);
    spellsEl.classList.toggle('touching',pads);
    if(!on)return;
    const me=hudEl.querySelector('.me');me.querySelector('b').textContent=PROFILE.data.name||T('Батыр');
    bar(me.querySelector('.hp'),Math.ceil(h.hp),h.maxHp);
    bar(me.querySelector('.mana'),h.mana,h.maxMana);
    me.classList.toggle('low',h.hp<=h.maxHp*.3);
    const foe=hudEl.querySelector('.foe');
    foe.classList.toggle('hidden',!fight);
    foe.querySelector('b').textContent=T(b.name);bar(foe.querySelector('.bar'),Math.ceil(b.hp),b.maxHp);
    SPELLS.forEach(([id,name,cost,need],i)=>{
      const s=spellsEl.children[i],locked=b.index<need;
      s.classList.toggle('locked',locked);
      s.classList.toggle('sel',G.input.spell===id);
      s.classList.toggle('poor',!locked&&h.mana<cost);
      s.setAttribute('aria-disabled',locked);
      s.setAttribute('aria-pressed',G.input.spell===id);
      s.setAttribute('aria-label',T('{0}, {1} мана',T(name),cost)+(locked?T(', жабық'):''));
    });
    hudEl.querySelectorAll('.road em').forEach((e,i)=>e.className=i<b.index||(i===b.index&&b.dead)?'done':i===b.index?'now':'');
    const s=hudEl.querySelector('.streak');
    s.textContent=G.streak>1?T('Қатарынан {0}!',G.streak):'';
  }
  // screens*.js үшін ортақ құралдар
  const kit={hotkeys(l){keys=l},el,esc,tap,open,clear,audio,openEditor,release,setMuted,get muted(){return muted},get touch(){return touch},get screen(){return screen},get api(){return api},get root(){return root},get G(){return G},get questEl(){return questEl}};
  return {init,showMenu,hud,battle,closeBattle,reward,end,sfx,kit};
})();
