// Профиль (нәтиже, медаль, киім, қару), сынып рейтингі, қателер дәптері
(()=>{
  const S=SCREENS,P=PROFILE,{h,icon,medal,button,label,meter,dots,sheet,colorOf,armInfo}=S;
  let tab='stats';
  const total=st=>Object.values(st).reduce((a,[r,w])=>[a[0]+r,a[1]+w],[0,0]);
  const pct=(r,w)=>r+w?Math.round(r*100/(r+w)):0;
  const homeArm=()=>P.armOf(P.data.last||P.SUBJECTS[0]);

  /* ---------- бөліктер: өз профилі де, басқанікі де ---------- */
  function levelLine(xp){const l=P.level(xp);return h('div','level',h('b','',l.n+'-деңгей'),meter(xp-l.from,l.to-l.from,'sun'),h('span','',xp+' / '+l.to+' XP'))}
  function statsView(stats,cities){
    const [r,w]=total(stats),won=Object.values(cities).reduce((a,b)=>a+b,0),fig=(v,t)=>h('div','',h('b','',String(v)),h('span','',t));
    const box=h('div','',h('div','figures',fig(r+w,'жауап'),fig(pct(r,w)+'%','дәлдік'),fig(won,'жеңілген жалмауыз')));
    const list=h('div','subject-stats');
    for(const s of P.SUBJECTS){const v=stats[s];if(!v&&!cities[s])continue;
      const [a,b]=v||[0,0],m=meter(pct(a,b),100);m.firstChild.style.background=colorOf(s);
      list.append(h('div','',medal(ARMS[s].icon),h('span','',s),m,h('b','',pct(a,b)+'%'),dots(cities[s]||0)))}
    if(!list.children.length)list.append(h('p','empty','Мұнда әр пәннің дәлдігі жиналады. Мәзірден пән таңдап, жолға шық.'));
    box.append(list);return box;
  }
  function medalsView(has,own){
    const g=h('div','medals');
    for(const m of P.MEDALS){const on=has.includes(m.id);
      g.append(h('figure',on?'':'off',medal(m.id),h('figcaption','',h('b','',m.name),(!on&&own)&&h('span','',m.how))))}
    return g;
  }

  /* ---------- менің профилім ---------- */
  function nameField(){
    const i=h('input','name-input');Object.assign(i,{value:P.data.name,maxLength:20,placeholder:'Атыңды жаз',autocomplete:'off'});i.setAttribute('aria-label','Атың');
    const save=()=>{const n=P.tidy(i.value);i.value=n;if(n===P.data.name)return;P.data.name=n;P.data.asked=true;if(!n)P.data.share=false;P.save();if(tab==='stats')S.profile()};
    i.addEventListener('change',save);i.addEventListener('keydown',e=>{if(e.key==='Enter')i.blur()});
    return h('label','name-field',i,icon('pen'));
  }
  function groupField(after){
    const i=h('input','group-input');Object.assign(i,{value:P.data.group,maxLength:20,placeholder:'Мысалы, 11А немесе ИС-24-6К',autocomplete:'off'});i.setAttribute('aria-label','Сынып немесе топ');
    const save=()=>{const g=P.group(i.value);i.value=g;if(g===P.data.group)return;P.data.group=g;P.save();after?.()};
    i.addEventListener('change',save);i.addEventListener('keydown',e=>{if(e.key==='Enter'){save();i.blur()}});
    return h('label','group-field',h('b','','Сынып немесе топ'),i);
  }
  const SEEN='Басқалар көреді: атың, сыныбың, нәтижелерің (ұпай, деңгей, жауаптар, медальдар, өтілген қалалар), батырдың түрі мен қаруы.';
  function shareBox(after){
    const d=P.data,b=h('button','switch',h('i'),h('span','','Профилімді басқалар көрсін'));b.setAttribute('role','switch');
    const mark=()=>b.setAttribute('aria-checked',d.share);mark();
    b.disabled=!d.name;S.K.tap(b,()=>{UI.sfx('click');d.share=!d.share;P.save();mark();after?.()});
    return h('section','share',b,h('p','fine',d.name?SEEN+' Ойынды ашқан адамның бәріне көрінеді. Кез келген уақытта өшіре аласың.':'Алдымен атыңды жаз. Сонда нәтижеңді басқаларға көрсете аласың. '+SEEN));
  }
  const allowed=n=>!n||(n.level&&P.level(P.data.xp).n>=n.level)||(n.medal!==undefined&&!!P.data.medals[n.medal]);
  const needText=n=>n.level?n.level+'-деңгейде ашылады':'«'+(P.MEDALS[n.medal]?.name||'')+'» медалімен ашылады';
  function lookView(){
    const box=h('div','looks');
    for(const g of S.K.api.LOOKS){
      const row=h('div','options');
      const now=()=>P.data.look[g.id]||g.options[0]?.id;
      const mark=()=>{for(const b of row.children)b.setAttribute('aria-pressed',b.dataset.o===now())};
      for(const o of g.options){
        const ok=allowed(o.need),sw=o.color!==undefined&&h('i','swatch');
        if(sw)sw.style.background=typeof o.color==='number'?'#'+o.color.toString(16).padStart(6,'0'):o.color;
        const b=button('option'+(ok?'':' locked'),()=>{if(!ok)return;P.data.look[g.id]=o.id;P.save();mark();S.K.api.dress(P.data.look,homeArm())},sw,h('span','',o.name,!ok&&h('small','',needText(o.need))),!ok&&icon('lock'));
        b.dataset.o=o.id;b.disabled=!ok;row.append(b);
      }
      mark();box.append(h('section','set',h('h3','',g.name),row));
    }
    return box;
  }
  function armView(){
    const box=h('div','arm-list'),d=P.data;
    const mark=()=>{for(const b of box.children)b.setAttribute('aria-pressed',b.dataset.a===(b.dataset.a===d.arm||d.arm==='auto'?d.arm:''))};
    const add=(id,ok,...kids)=>{const b=button('arm'+(ok?'':' locked'),()=>{d.arm=id;P.save();mark();S.K.api.dress(d.look,homeArm())},...kids);b.dataset.a=id;b.disabled=!ok;box.append(b)};
    add('auto',true,medal(15),h('span','',h('b','','Пән қаруы'),h('small','','Әр пәнге өз қаруымен шығасың')));
    for(const s of P.SUBJECTS){const a=ARMS[s],ok=!!d.bosses[s];add(a.id,ok,medal(a.icon),h('span','',h('b','',a.name),h('small','',ok?a.text:'«'+s+'» пәнінен бір жалмауызды жең')))}
    mark();return box;
  }
  S.profile=(which=tab)=>{
    tab=which;const K=S.K,d=P.data,tabs=[['stats','Нәтиже'],['medals','Медаль'],...(K.api.LOOKS.length?[['look','Киім']]:[]),['arm','Қару']];
    if(!tabs.some(t=>t[0]===tab))tab='stats';
    K.api.view('hero');K.api.dress(d.look,homeArm());
    const body=sheet('profile',nameField(),()=>{K.api.view('');S.home()}),box=h('div','tab-body'),row=h('div','tabs');
    row.setAttribute('role','tablist');box.setAttribute('role','tabpanel');
    const draw=()=>{
      [...row.children].forEach((b,i)=>b.setAttribute('aria-selected',tabs[i][0]===tab));
      box.replaceChildren(...({medals:()=>[medalsView(Object.keys(d.medals).map(Number),true)],look:()=>[lookView()],arm:()=>[armView()],
        stats:()=>[statsView(d.stats,Object.fromEntries(Object.entries(d.bosses).map(([s,l])=>[s,l.length]))),
          button('notes-link',()=>S.notes(()=>S.profile()),icon('book'),'Қателер дәптері: '+d.notes.length),groupField(),shareBox()]})[tab]());
      body.scrollTop=0;
    };
    for(const [id,name] of tabs){const b=button('',()=>{tab=id;draw()},name);b.setAttribute('role','tab');row.append(b)}
    body.before(h('div','sheet-top',levelLine(d.xp),row));body.append(box);draw();
  };

  /* ---------- рейтинг пен сынып жетістіктері ---------- */
  const view={scope:'mine',tab:'list',sort:'xp',subject:''};
  const SORTS=[['xp','Ұпай'],['right','Дұрыс жауап'],['acc','Дәлдік'],['medals','Медаль']],ENOUGH=10;
  const answers=r=>view.subject?r.stats[view.subject]||[0,0]:total(r.stats);
  // өз жолың осы құрылғыдағы дерекпен: бұлтсыз да, профиль жабық болса да көрінеді
  function myRow(){
    const d=P.data,stage={};for(const s in d.bosses)stage[s]=d.bosses[s].length;
    return {id:CLOUD.me||'me',me:true,name:d.name||'Батыр',group:d.group,look:d.look,arm:homeArm(),xp:d.xp,medals:Object.keys(d.medals).map(Number),at:d.medals,stats:d.stats,stage};
  }
  const everyone=()=>[...CLOUD.rows.filter(r=>!r.me),myRow()];
  const inScope=r=>view.scope==='all'||(!!P.data.group&&r.group===P.data.group);
  // дәлдік бойынша: 10 жауабы жоқтар соңында, әйтпесе 1/1 бірінші болып кетеді
  function ranked(){
    const key=r=>{const [a,b]=answers(r);return view.sort==='right'?[a,pct(a,b)]:view.sort==='acc'?[a+b>=ENOUGH?1:0,a+b?a/(a+b):0,a]:view.sort==='medals'?[r.medals.length,r.xp]:[r.xp,a]};
    return everyone().filter(r=>inScope(r)&&(r.me||!view.subject||r.stats[view.subject]))
      .map(r=>[r,key(r)]).sort(([x,a],[y,b])=>{for(let i=0;i<a.length;i++)if(a[i]!==b[i])return b[i]-a[i];return x.name.localeCompare(y.name)||(x.id<y.id?-1:1)}).map(x=>x[0]);
  }
  function score(r){
    const [a,b]=answers(r);
    return view.sort==='right'?[String(a),'дұрыс, '+pct(a,b)+'%']:view.sort==='acc'?[pct(a,b)+'%',a+' / '+(a+b)+' жауап']:view.sort==='medals'?[String(r.medals.length),'медаль']:[r.xp+' XP',a+' дұрыс'];
  }
  // сынып, деңгей, дәлдік, медаль (пән таңдалса — өтілген қала)
  function facts(r){
    const [a,b]=answers(r);
    return [r.group,P.level(r.xp).n+'-деңгей',a+b?'дәлдік '+pct(a,b)+'%':'жауап жоқ',view.subject?(r.stage[view.subject]||0)+'/5 қала':r.medals.length+' медаль'].filter(Boolean);
  }
  function entry(r,place,podium){
    const [big,small]=score(r);
    const b=button((podium?'step p'+place:'person')+(r.me?' mine':''),()=>other(r),h('span','rank',String(place)),medal(armInfo(r.arm).icon),
      h('span','pl',h('span','name',r.name),r.me&&h('small','you','сен'),h('span','facts',facts(r).map(x=>h('span','',x)))),h('span','score',h('b','',big),h('small','',small)));
    b.dataset.id=r.id;return b;
  }
  function board(list){
    const top=h('ol','podium'),rest=h('ol','people');
    list.forEach((r,i)=>(i<3?top:rest).append(h('li',i<3?'place'+(i+1):'',entry(r,i+1,i<3))));
    return [top,list.length>3&&rest];
  }
  // сынып бойынша қорытынды
  function summaryView(){
    const list=everyone().filter(r=>inScope(r)&&(!r.me||P.data.share||total(r.stats).some(n=>n)));
    if(!list.length)return [h('p','empty','Әзірге дерек жоқ. Ойнап, сұрақтарға жауап берсеңдер, осында жиналады.')];
    const sums={};
    for(const r of list)for(const s in r.stats){const t=sums[s]||(sums[s]=[0,0]);t[0]+=r.stats[s][0];t[1]+=r.stats[s][1]}
    const [right,wrong]=total(sums),fig=(v,t)=>h('div','',h('b','',String(v)),h('span','',t));
    const out=[h('div','figures',fig(list.length,'ойыншы'),fig(right+wrong,'шешілген сұрақ'),fig(right+wrong?pct(right,wrong)+'%':'—','орташа дәлдік'))];
    // пәнді салыстыру үшін кемінде 10 жауап керек
    const known=P.SUBJECTS.filter(s=>sums[s]&&sums[s][0]+sums[s][1]>=ENOUGH).sort((a,b)=>pct(...sums[b])-pct(...sums[a]));
    const side=(t,s,cls)=>h('div','subject-card '+cls,medal(ARMS[s].icon),h('span','',h('small','',t),h('b','',s),h('small','',pct(...sums[s])+'% дәлдік, '+(sums[s][0]+sums[s][1])+' жауап')));
    out.push(known.length>1&&pct(...sums[known[0]])>pct(...sums[known.at(-1)])?h('div','strong-weak',side('Мықты пән',known[0],'strong'),side('Қайталау керек пән',known.at(-1),'weak'))
      :h('p','fine','Мықты және әлсіз пән екі пәннен кемінде '+ENOUGH+' жауаптан жиналып, дәлдігі әртүрлі болғанда шығады.'));
    const got=[],none=[];
    for(const m of P.MEDALS){
      const who=list.filter(r=>r.medals.includes(m.id));if(!who.length){none.push(m.name);continue}
      // «алғашқы» тек бәрінің уақыты белгілі болса айтылады
      const first=who.every(r=>r.at[m.id])?who.reduce((a,b)=>b.at[m.id]<a.at[m.id]?b:a):null;
      got.push(h('li','',medal(m.id),h('span','',h('b','',m.name),h('small','',who.length===1?who[0].name:first?'Алғашқы: '+first.name:'Алғашқысы белгісіз')),h('em','',who.length+' адам')));
    }
    out.push(h('h3','','Медальдар'),got.length?h('ul','class-medals',got):h('p','fine','Әзірге ешкім медаль алмаған.'),
      got.length>0&&none.length>0&&h('p','fine','Әлі ешкім алмаған: '+none.join(', ')+'.'));
    return out;
  }
  // қай жағдайда екенін шын айтамыз: бұлт жоқ, жүктеліп жатыр, жалғыз өзің
  function notes(list){
    const st=CLOUD.state,retry=()=>button('plain',()=>CLOUD.listen(),'Қайта көру');
    if(st==='loading')return [h('p','note','Ойыншылар жүктеліп жатыр…')];
    if(st==='slow')return [h('p','note','Жауап әлі келмеді. Интернетті тексер, байланыс орнаса, тізім өзі шығады.')];
    if(st==='error')return [h('p','note','Тізімді оқу мүмкін болмады. Интернетті тексеріп, қайта көр.'),retry()];
    if(st!=='ready')return [h('p','note','Басқа ойыншылар ойынды claude.ai сілтемесі арқылы ашып, аккаунтқа кіргенде ғана көрінеді. Өз нәтижең осы құрылғыда сақталып тұр.'),retry()];
    if(list.length>1)return [];
    const who=view.subject?'«'+view.subject+'» пәні бойынша':view.scope==='mine'?P.data.group+' сыныбынан':'Рейтингте';
    return [h('p','note',who+' әзірге жалғыз өзіңсің. Басқалар ойынды сілтеме арқылы ашып, «Профилімді басқалар көрсін» дегенді қосқанда осында шығады.')];
  }
  S.rating=()=>{
    const K=S.K;K.api.view('');K.api.dress(P.data.look,homeArm());
    const body=sheet('rating','Рейтинг',S.home,{turn:false}),content=h('div','rating-content'),ask=h('section','ask-group'),join=h('div');
    const seg=(cls,label,items,key)=>{
      const row=h('div','seg '+cls);row.setAttribute('role','group');row.setAttribute('aria-label',label);
      for(const [id,name] of items){const b=button('',()=>{view[key]=id;draw()},name);b.dataset.v=id;row.append(b)}
      return row;
    };
    const scope=seg('scope','Кімдер',[['mine','Менің сыныбым'],['all','Барлығы']],'scope'),tabs=seg('which','Бөлім',[['list','Орындар'],['class','Жетістіктер']],'tab'),sort=seg('sort','Сұрыптау',SORTS,'sort');
    const pick=h('select','pick');pick.setAttribute('aria-label','Пән');
    for(const [v,t] of [['','Барлық пән'],...P.SUBJECTS.map(s=>[s,s])]){const o=h('option','',t);o.value=v;pick.append(o)}
    pick.value=view.subject;pick.addEventListener('change',()=>{view.subject=pick.value;draw()});
    const filters=h('div','filters',pick,sort);
    ask.append(h('p','empty','Сыныбыңды не тобыңды жаз. Сонда сыныптастарыңның арасындағы орның шығады.'),groupField(()=>{view.scope='mine';draw()}),button('plain',()=>{view.scope='all';draw()},'Барлығын көру'));
    // өз жолың көрінбей тұрса, төменде бекітіледі
    const pin=h('div','my-pin');pin.hidden=true;let eye=null;
    body.parentNode.append(pin);
    const draw=()=>{
      if(!body.isConnected){stop();eye?.disconnect();return}
      const d=P.data,noGroup=view.scope==='mine'&&!d.group,at=body.scrollTop,f=document.activeElement,focus=content.contains(f)?f.dataset.id:null;
      // пән бойынша ұпай мен медаль есептелмейді
      if(view.subject&&(view.sort==='xp'||view.sort==='medals'))view.sort='right';
      for(const [row,key] of [[scope,'scope'],[tabs,'tab'],[sort,'sort']])for(const b of row.children){b.setAttribute('aria-pressed',b.dataset.v===view[key]);b.hidden=key==='sort'&&!!view.subject&&(b.dataset.v==='xp'||b.dataset.v==='medals')}
      ask.hidden=!noGroup;tabs.hidden=noGroup;filters.hidden=noGroup||view.tab!=='list';join.hidden=d.share;
      const list=noGroup?[]:ranked();
      if(noGroup)content.replaceChildren();
      else if(view.tab==='class')content.replaceChildren(h('h3','title',view.scope==='mine'?d.group+' сыныбының жетістіктері':'Барлық ойыншының жетістіктері'),...notes(everyone().filter(inScope)),...summaryView().filter(Boolean),
        h('p','fine','Есепке профилін ашқандар ғана кіреді'+(d.share?'.':', оған қоса өз нәтижең (оны басқалар көрмейді).')));
      else content.replaceChildren(...[...board(list),...notes(list),view.sort==='acc'&&h('p','fine',ENOUGH+' жауапқа жетпегендер тізімнің соңында тұрады.')].filter(Boolean));
      body.scrollTop=at;
      if(focus)[...content.querySelectorAll('[data-id]')].find(e=>e.dataset.id===focus)?.focus({preventScroll:true});
      eye?.disconnect();pin.hidden=true;
      const i=list.findIndex(r=>r.me),mine=content.querySelector('.mine');
      if(view.tab==='list'&&mine){
        const copy=entry(list[i],i+1,false);pin.replaceChildren(copy);
        eye=new IntersectionObserver(([e])=>{pin.hidden=e.intersectionRatio>.95},{root:body,threshold:[0,.95,1]});eye.observe(mine);
      }
    };
    body.append(h('div','rating-head',scope,tabs),ask,filters,content,join);
    join.append(h('p','fine',P.data.name?'Сені басқалар көрмейді. Рейтингке қосылғың келсе, өзің қос.':'Сені басқалар көрмейді. Қосылу үшін профиліңе атыңды жаз.'),P.data.name?shareBox(()=>draw()):button('plain',()=>S.profile('stats'),'Профиліме өту'));
    const stop=CLOUD.on(draw);draw();CLOUD.listen();
  };
  function other(r){
    const K=S.K;K.api.view('hero');K.api.dress(r.look,r.arm);
    const body=sheet('profile',h('h2','',r.name),()=>S.rating());
    body.append(h('div','tab-body',levelLine(r.xp),h('p','weapon',r.group&&h('span','',r.group+' · '),'Қаруы: ',h('b','',armInfo(r.arm).name)),statsView(r.stats,r.stage),h('h3','','Медальдар'),
      r.medals.length?medalsView(r.medals,false):h('p','empty','Әзірге медалі жоқ.')));
    if(r.medals.length)body.querySelectorAll('.medals .off').forEach(f=>f.remove());
  }

  /* ---------- қателер дәптері ---------- */
  const lookup=n=>BANK[n.s].find(x=>x.split('|')[0]===n.q).split('|');
  S.notes=back=>{
    const list=P.data.notes,body=sheet('notes','Қателер дәптері',back);
    if(!list.length){body.append(h('p','empty','Дәптер бос. Ойында қателескен сұрақтарың дұрыс жауабымен осында жиналады.'));return}
    body.append(h('div','set-row',button('cta',()=>practice(back),'Қайталау'),h('p','fine','Дұрыс жауап берсең, сұрақ дәптерден өшеді')));
    for(const s of P.SUBJECTS){
      const l=list.filter(n=>n.s===s);if(!l.length)continue;
      body.append(h('section','note-group',h('h3','',medal(ARMS[s].icon),s),h('ul','',l.map(n=>h('li','',h('span','',n.q),h('b','',lookup(n)[1]))))));
    }
  };
  const mix=a=>{for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
  function practice(back){
    const queue=mix(P.data.notes.slice()),all=queue.length,quit=()=>S.notes(back);let fixed=0,at=0;
    const next=()=>{
      const body=sheet('notes','Қателер дәптері',quit);
      if(at>=all){
        body.append(h('p','sum',h('b','',String(fixed)),' қате түзетілді'),h('p','fine',P.data.notes.length?'Дәптерде '+P.data.notes.length+' сұрақ қалды':'Дәптер таза!'),
          h('div','set-row',P.data.notes.length>0&&button('cta',()=>practice(back),'Тағы қайталау'),button('plain',back,'Аяқтау')));
        return;
      }
      const n=queue[at++],[q,right,...wrong]=lookup(n),opts=mix([right,...wrong]),box=h('div','answers'),foot=h('div','set-row');
      const list=opts.map((t,i)=>{
        const b=h('button','answer',h('kbd','',String(i+1)),h('span','',t));
        S.K.tap(b,()=>{
          if(b.disabled)return;const ok=t===right;list.forEach(x=>{x.disabled=true});
          b.classList.add(ok?'right':'bad');list[opts.indexOf(right)].classList.add('right');
          UI.sfx(ok?'pickup':'wrong');if(ok)fixed++;
          P.track('fix',{ok,subject:n.s,q:n.q});
          const go=button('cta',next,at<all?'Келесі сұрақ':'Қорытынды');foot.append(go);go.focus({preventScroll:true});S.K.hotkeys(null);
        });
        box.append(b);return b;
      });
      body.append(h('div','practice',h('p','fine',n.s+', '+at+'/'+all),h('p','q',q),box,foot));S.K.hotkeys(list);
    };
    next();
  }
})();
