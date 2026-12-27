// Интерфейс: мәзір, HUD, шайқас панелі, сый, соңғы экран, дыбыс, сенсорлық батырмалар.
const UI=(()=>{
  // қошқар мүйіз өрнегі
  const HORN='<svg class="horn" viewBox="0 0 120 40" aria-hidden="true"><path d="M60 36V18C60 4 40 2 36 13s10 17 14 9-6-10-7-4M60 18C60 4 80 2 84 13s-10 17-14 9 6-10 7-4M60 36C48 26 30 36 8 30M60 36c12-10 30 0 52-6"/></svg>';
  const REWARDS=[
    ['hp','M12 21C4 15 2 11 2 7.500a5 5 0 0 1 10-1.500 5 5 0 0 1 10 1.500C22 11 20 15 12 21Z','Зор денсаулық','Ең жоғарғы HP +25, жараң түгел жазылады'],
    ['power','M13 2 4 14h6l-1 8 10-13h-6z','Білім күші','Қатарынан үш дұрыс жауап берсең, соққың ауырлай түседі'],
    ['hint','M12 2a7 7 0 0 0-4 12.700V17h8v-2.300A7 7 0 0 0 12 2ZM9 19h6v1.500H9zm1 2.500h4V23h-4z','Дана кеңесі','50/50 көмегі тағы екеу қосылады']];
  let root,hudEl,touchEl,layer,muteBtn,api,G=null,muted=false,ac=null,keys=null,timer=0,cache='',screen='',touch=false;
  const held={left:new Set(),right:new Set(),jump:new Set()};
  const el=(cls,html='',tag='div')=>{const e=document.createElement(tag);e.className=cls;e.innerHTML=html;if(tag==='button')e.type='button';return e};
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const tap=(b,fn)=>b.addEventListener('click',()=>{b.blur();fn()});

  /* ---------- дыбыс ---------- */
  function audio(){
    if(!ac){const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;ac=new C()}
    if(ac.state==='suspended')ac.resume();
    return ac;
  }
  function tone(f,to,dur,type='sine',vol=.18,at=0){
    const t=ac.currentTime+at,o=ac.createOscillator(),g=ac.createGain();
    o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(to,t+dur);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    o.connect(g).connect(ac.destination);o.start(t);o.stop(t+dur+.02);
  }
  const SOUNDS={
    jump:()=>tone(260,620,.16,'square',.07),
    land:()=>tone(130,60,.1,'triangle',.16),
    stomp:()=>{tone(220,50,.18,'square',.12);tone(500,900,.08,'sine',.1,.06)},
    scroll:()=>[660,880,1320].forEach((f,i)=>tone(f,f,.14,'triangle',.13,i*.07)),
    hurt:()=>tone(320,70,.3,'sawtooth',.13),
    hit:()=>{tone(900,120,.22,'sawtooth',.11);tone(150,45,.25,'triangle',.25,.4)},
    wrong:()=>{tone(200,190,.18,'square',.09);tone(150,135,.3,'square',.09,.16)},
    win:()=>[523,659,784,1047].forEach((f,i)=>tone(f,f,i<3?.18:.55,'triangle',.18,i*.13)),
    boss:()=>{tone(98,92,.9,'sawtooth',.14);tone(147,139,.9,'sawtooth',.09,.05);tone(70,40,.5,'triangle',.3,.45)},
    click:()=>tone(720,520,.06,'triangle',.12)};
  function sfx(name){if(muted||!SOUNDS[name]||!audio())return;SOUNDS[name]()}
  function drawMute(){
    muteBtn.innerHTML='<svg viewBox="0 0 24 24"><path class="f" d="M3 9h4l6-5v16l-6-5H3z"/>'+(muted?'<path d="m16 9 6 6m0-6-6 6"/>':'<path d="M16 8.500a5 5 0 0 1 0 7M19 5.500a9 9 0 0 1 0 13"/>')+'</svg>';
    muteBtn.setAttribute('aria-label',muted?'Дыбысты қосу':'Дыбысты өшіру');
  }

  /* ---------- сенсорлық батырмалар ---------- */
  function release(){for(const k in held){held[k].clear();if(G)G.input[k]=false}touchEl.querySelectorAll('.on').forEach(b=>b.classList.remove('on'))}
  function padButton(k,label,aria){
    const b=el('pad pad-'+k,label,'button');b.setAttribute('aria-label',aria);
    b.addEventListener('pointerdown',e=>{
      e.preventDefault();if(!G)return;audio();
      try{b.setPointerCapture(e.pointerId)}catch(_){}
      if(k==='jump'&&!held.jump.size)G.input.jumpPressed=true;
      held[k].add(e.pointerId);G.input[k]=true;b.classList.add('on');
    });
    const up=e=>{if(held[k].delete(e.pointerId)&&!held[k].size){if(G)G.input[k]=false;b.classList.remove('on')}};
    ['pointerup','pointercancel','lostpointercapture'].forEach(n=>b.addEventListener(n,up));
    return b;
  }

  /* ---------- экрандар ---------- */
  function clear(){clearTimeout(timer);keys=null;screen='';layer.innerHTML='';layer.className='layer'}
  function open(name,node){clear();screen=name;layer.className='layer is-'+name;layer.appendChild(node)}

  function init(handlers){
    api=handlers;root=document.getElementById('ui');
    hudEl=el('hud hidden',
      '<div class="side me"><b>Әбіл</b><div class="bar"><i></i><span></span></div></div>'+
      '<div class="side foe"><b></b><div class="bar"><i></i><span></span></div></div>'+
      '<div class="road">'+'<em></em>'.repeat(5)+'</div><div class="streak"></div>');
    muteBtn=el('mute','','button');drawMute();
    tap(muteBtn,()=>{muted=!muted;drawMute();sfx('click')});
    touchEl=el('touch hidden');
    touchEl.append(padButton('left','◀','Солға'),padButton('right','▶','Оңға'),padButton('jump','<span>▲</span>Секіру','Секіру'));
    layer=el('layer');
    root.append(hudEl,touchEl,layer,muteBtn);
    touch=navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches;
    addEventListener('pointerdown',e=>{if(e.pointerType==='touch')touch=true;audio()},true);
    addEventListener('blur',release);
    addEventListener('contextmenu',e=>e.preventDefault());
    addEventListener('keydown',e=>{
      if(!keys||e.repeat)return;
      const m=/^(?:Digit|Numpad)([1-4])$/.exec(e.code);
      if(m&&keys[m[1]-1]){e.preventDefault();keys[m[1]-1].click()}
    });
  }

  function showMenu(){
    if(G){release();G.mode='menu';G.hero=null;G.boss=null}
    const m=el('menu',
      '<header>'+HORN+'<h1>Батыр жолы</h1><p>Бес жалмауыз жолыңды бөгеп тұр. Біліміңмен жеңіп шық!</p></header>'+
      '<h2>Қай пәннен сынасамыз?</h2><div class="subjects"></div>'+
      '<footer><div class="help"><span><kbd>←</kbd><kbd>→</kbd> жүгіру</span><span><kbd>Бос орын</kbd> секіру</span><span><kbd>1</kbd>–<kbd>4</kbd> жауап беру</span><span class="t">Телефонда экрандағы батырмаларды бас</span></div>'+
      '<small>Сынақ сұрақтары, ресми ЕНТ базасы емес</small></footer>');
    const list=m.querySelector('.subjects');
    for(const s of Object.keys(BANK)){
      const b=el('subject','<span>'+esc(s)+'</span><small>'+BANK[s].length+' сұрақ</small>','button');
      tap(b,()=>{audio();sfx('click');clear();api.start(s)});
      list.appendChild(b);
    }
    open('menu',m);
  }

  // мәтін панельге сыймаса, қаріпті кішірейтеміз
  function fit(p){
    let s=1;p.style.setProperty('--fit',s);
    const body=p.querySelector('.body');
    while(s>.66&&body.scrollHeight>body.clientHeight+1){s-=.04;p.style.setProperty('--fit',s.toFixed(2))}
  }

  function battle(state,question,onResolve){
    G=state;
    const p=el('panel',
      '<div class="top"><span class="who">'+esc(G.boss.name)+' сұрап тұр</span><button type="button" class="hint"></button></div>'+
      '<div class="body"><p class="q">'+esc(question.q)+'</p><div class="answers"></div></div>');
    const list=p.querySelector('.answers'),hint=p.querySelector('.hint');
    let done=false,used=false;
    const buttons=question.options.map((text,i)=>{
      const b=el('answer','<kbd>'+(i+1)+'</kbd><span>'+esc(text)+'</span>','button');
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
    const label=()=>{hint.textContent='50/50 · '+G.hints;hint.disabled=used||G.hints<1};
    tap(hint,()=>{
      if(done||used||G.hints<1)return;
      used=true;G.hints--;label();sfx('scroll');
      buttons.map((b,i)=>i).filter(i=>i!==question.answer).sort(()=>Math.random()-.5).slice(0,2)
        .forEach(i=>{buttons[i].disabled=true;buttons[i].classList.add('gone')});
    });
    label();open('battle',p);keys=buttons;fit(p);
  }
  function closeBattle(){if(screen==='battle')clear()}

  function reward(cb){
    const w=el('reward','<h2>Жеңіс сыйы</h2><p>Біреуін таңда, батыр</p><div class="cards"></div>');
    let done=false;
    const cards=REWARDS.map(([id,path,title,text],i)=>{
      const b=el('card c-'+id,'<svg viewBox="0 0 24 24"><path d="'+path+'"/></svg><b>'+title+'</b><span>'+text+'</span><kbd>'+(i+1)+'</kbd>','button');
      tap(b,()=>{if(done)return;done=true;sfx('scroll');clear();cb(id)});
      w.querySelector('.cards').appendChild(b);return b;
    });
    open('reward',w);keys=cards;
  }

  function end(win,stats,again){
    release();
    const total=stats.right+stats.wrong,pct=total?Math.round(stats.right*100/total):0;
    const w=el('result',HORN+
      '<h2>'+(win?'Жеңіс!':'Әттең, құладың…')+'</h2>'+
      '<p>'+(win?'Бес жалмауыздың бесеуі де тізе бүкті. Нағыз батыр екенсің!':'Батыр бір сүрінгенмен жолдан қайтпайды. Тұр да, қайта сынас!')+'</p>'+
      '<dl><div><dt>Дұрыс</dt><dd class="g">'+stats.right+'</dd></div><div><dt>Қате</dt><dd class="r">'+stats.wrong+'</dd></div><div><dt>Дәлдік</dt><dd>'+pct+'%</dd></div></dl>'+
      '<div class="row"></div>');
    const row=w.querySelector('.row');
    const main=el('cta',win?'Басты мәзірге':'Қайта шайқасу','button');
    tap(main,()=>{sfx('click');clear();again()});row.appendChild(main);
    if(!win){const m=el('cta ghost','Мәзірге','button');tap(m,()=>{sfx('click');showMenu()});row.appendChild(m)}
    open(win?'win':'lose',w);
    sfx(win?'win':'wrong');
  }

  function bar(side,hp,max){
    side.querySelector('i').style.transform='scaleX('+Math.max(0,Math.min(1,hp/max))+')';
    side.querySelector('span').textContent=Math.ceil(hp)+' / '+max;
  }
  function hud(state){
    G=state;
    const h=G.hero,b=G.boss,on=!!h&&!!b&&!['menu','win','lose'].includes(screen),pads=on&&touch&&G.mode==='run';
    if(pads===touchEl.classList.contains('hidden')){touchEl.classList.toggle('hidden',!pads);if(!pads)release()}
    const fight=on&&(G.mode==='battle'||G.mode==='reward');
    const key=on?[h.hp,h.maxHp,b.hp,b.index,b.dead,G.streak,fight].join():'';
    if(key===cache)return;cache=key;
    hudEl.classList.toggle('hidden',!on);if(!on)return;
    bar(hudEl.querySelector('.me'),h.hp,h.maxHp);
    hudEl.querySelector('.me').classList.toggle('low',h.hp<=h.maxHp*.3);
    const foe=hudEl.querySelector('.foe');
    foe.classList.toggle('hidden',!fight);
    foe.querySelector('b').textContent=b.name;bar(foe,b.hp,b.hpMax);
    hudEl.querySelectorAll('.road em').forEach((e,i)=>e.className=i<b.index||(i===b.index&&b.dead)?'done':i===b.index?'now':'');
    const s=hudEl.querySelector('.streak');
    s.textContent=G.streak>1?'Қатарынан '+G.streak+'!':'';
  }
  return {init,showMenu,hud,battle,closeBattle,reward,end,sfx};
})();
