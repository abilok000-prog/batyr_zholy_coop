// Жол картасы, қала атауы, хабарламалар, медаль салтанаты, тапсырма жолы
(()=>{
  const S=SCREENS,P=PROFILE,{h,icon,medal,button,label}=S;
  // қалалар мен олардың арасындағы жол, суреттегі пиксельмен (1280×720)
  const CITY=[[209,560],[475,457],[708,371],[957,283],[1170,157]];
  const ROAD=[[[262,561],[318,540],[332,512],[372,494],[432,482]],[[520,455],[566,432],[590,412],[655,400]],[[770,369],[826,358],[852,330],[905,306]],[[1010,277],[1072,257],[1106,232],[1088,208],[1130,190]]];
  const NS='http://www.w3.org/2000/svg',calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
  let trip=null;
  function curve(i){ // нүктелерден тегіс қисық
    const p=[CITY[i],...ROAD[i],CITY[i+1]];let d='M'+p[0];
    for(let k=1;k<p.length-1;k++){const e=k===p.length-2?p[k+1]:[(p[k][0]+p[k+1][0])/2,(p[k][1]+p[k+1][1])/2];d+='Q'+p[k]+' '+e}
    return d;
  }
  // done — өтілген қала саны, now — батыр тұрған қала
  function build(subject,done,now){
    const img=h('img','map-img');img.src=ART.map;img.alt='';img.draggable=false;
    const svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox','0 0 1280 720');
    const roads=ROAD.map((_,i)=>[0,1].map(k=>{const e=document.createElementNS(NS,'path');e.setAttribute('d',curve(i));e.setAttribute('class',k?'way':'way base');if(k)e.style.strokeDasharray=i<now?'':'0 9999';svg.append(e);return e})[1]);
    const cities=CITY.map(([x,y],i)=>{
      const c=h('div','city',h('i'),h('span','',T(P.CITIES[i])));c.style.left=x/12.8+'%';c.style.top=y/7.2+'%';return c});
    const pin=h('div','pin',medal(S.armInfo(P.armOf(subject)).icon));
    const board=h('div','board',img,svg,...cities,pin),view=h('div','map-view',board);
    const m={board,view,cities,roads,pin,
      state(d,n){cities.forEach((c,i)=>{c.className='city'+(i===4?' end':'')+(i<d?' done':i===n?' now':'');c.firstChild.replaceChildren(...(i<d?[icon('check')]:[]))})},
      size(){const k=Math.max(innerWidth/1280,innerHeight/720);m.k=k;board.style.width=1280*k+'px';board.style.height=720*k+'px';m.at(...m.xy)},
      at(x,y){m.xy=[x,y];pin.style.left=x/12.8+'%';pin.style.top=y/7.2+'%';if(m.k){view.scrollLeft=x*m.k-innerWidth/2;view.scrollTop=y*m.k-innerHeight*.45}},
      xy:CITY[now]};
    m.state(done,now);return m;
  }
  const fit=()=>S.board?.view.isConnected&&S.board.size();
  addEventListener('resize',fit);

  // мәзірден ашылған карта
  S.map=subject=>{
    const K=S.K,n=S.passed(subject),stage=P.data.stage[subject]||0,m=S.board=build(subject,n,stage),back=S.home;
    K.open('map',h('div','map-screen',m.view,h('header','map-head',label(button('round',back,icon('back')),T('Артқа')),h('h2','',T(subject)),S.dots(n)),
      h('div','map-foot',h('p','',n===5?T('Бес қаланың бәрі өтілді'):T('Батыр қазір: {0}',T(P.CITIES[stage]))),button('cta',()=>{K.clear();K.api.start(subject,stage)},T(stage?'Жалғастыру':n===5?'Қайта өту':'Бастау')))),back);
    m.size();
  };
  // жеңістен кейін: батыр келесі қалаға барады; уақытты main.js tick() арқылы береді
  S.journey=(subject,to,done)=>{
    closeAward(true);
    const m=S.board=build(subject,to,to-1),text=h('p','',T('Жолда…')),go=button('cta',()=>finish(),T('Әрі қарай'));
    m.state(to,-1);
    S.K.open('map',h('div','map-screen',m.view,h('div','map-foot',text,go)),()=>finish());
    m.size();trip={t:0,m,to,done,text,go,arrived:false,path:m.roads[to-1]};trip.len=trip.path.getTotalLength();
    text.replaceChildren(h('b','',T(P.CITIES[to-1])),' '+T('артта қалды'));
  };
  S.tick=dt=>{
    const g=trip;if(!g)return;g.t+=dt;
    const k=calm?1:Math.max(0,Math.min(1,(g.t-.35)/1.8)),e=k*k*(3-2*k),p=g.path.getPointAtLength(g.len*e);
    g.path.style.strokeDasharray=g.len*e+' 9999';if(!g.arrived)g.m.at(p.x,p.y);
    if(k===1&&!g.arrived){g.arrived=true;g.m.state(g.to,g.to);g.text.replaceChildren(T('Келесі қала:')+' ',h('b','',T(P.CITIES[g.to])));UI.sfx('pickup')}
    g.go.style.setProperty('--wait',Math.max(0,Math.min(1,(g.t-2.1)/1.7)));
    if(g.t>=3.8)finish();
  };
  function finish(){const g=trip;if(!g)return;trip=null;S.K.clear();g.done()}
  S.covered=()=>S.K?.screen==='map';

  /* ---------- қала атауы: жаңа аймаққа кіргенде ---------- */
  let zoneEl=null,zoneT=0;
  S.zone=i=>{
    clearTimeout(zoneT);zoneEl?.remove();
    zoneEl=h('div','zone',h('b','',window.EDU?EDU.zone():T(P.CITIES[i])));S.K.root.append(zoneEl);zoneT=setTimeout(()=>{zoneEl.remove();zoneEl=null},1700);
  };

  /* ---------- қысқа хабар: ойынды тоқтатпайды ---------- */
  const line=[];let toastEl=null;
  function toast(...kids){line.push(kids);if(line.length>4)line.shift();if(!toastEl)nextToast()}
  function nextToast(){
    const kids=line.shift();if(!kids){toastEl=null;return}
    toastEl=h('div','toast',...kids);toastEl.setAttribute('role','status');S.K.root.append(toastEl);
    setTimeout(()=>{toastEl.remove();nextToast()},2600);
  }

  /* ---------- жаңа медаль: шайқас біткен соң ---------- */
  let award=null;
  S.awarding=()=>!!award;
  function closeAward(all){if(!award)return;award.remove();award=null;removeEventListener('keydown',awardKey,true);if(all)P.fresh.length=0;else S.celebrate()}
  function awardKey(e){if(['Enter','Space','Escape'].includes(e.code)&&!e.repeat){e.preventDefault();e.stopPropagation();closeAward()}else if(e.code==='Tab')e.preventDefault()}
  S.celebrate=()=>{
    if(award||!P.fresh.length)return;
    const m=P.MEDALS[P.fresh.shift()],ok=button('award-ok',()=>closeAward(),T('Керемет!'));
    award=h('div','award',h('div','award-in',h('div','rays'),medal(m.id),h('p','',T('Жаңа медаль')),h('h2','',T(m.name)),h('p','how',T(m.how)),ok));
    award.setAttribute('role','dialog');award.setAttribute('aria-label',T('Жаңа медаль: {0}',T(m.name)));
    S.K.root.append(award);addEventListener('keydown',awardKey,true);ok.focus({preventScroll:true});UI.sfx('win');
  };

  S.start=()=>{
    P.hook=(type,x)=>{
      if(type==='quest')toast(icon('check'),h('span','',x.text),h('b','','+'+x.xp+' XP'));
      else if(type==='level')toast(h('span','lvl',String(x)),h('span','',T('Жаңа деңгей!')));
      UI.sfx('scroll');
    };
    const q=()=>{const a=P.quest;S.K.questEl.replaceChildren(P.questText(a)+' ',h('b','',a.n+'/'+a.need))};
    P.on(q);LANG.on(q);q();
  };
})();
