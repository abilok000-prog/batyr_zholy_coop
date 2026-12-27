// Ойыншы профилі: аты, киімі, ұпайы, медальдары, тапсырмалары, қателері, жолы. Осы құрылғыда сақталады.
const PROFILE=(()=>{
  const KEY='batyr-profile-v1',subs=new Set(),SUBJECTS=Object.keys(BANK);
  const CITIES=['Орман бекеті','Киіз ауыл','Ұсталар қаласы','Дәу үңгірі','Айдаһар қамалы'];
  // look — қаһарманның сыртқы түрі (look.js), arm — 'auto' (пән қаруы) не ARMS ішіндегі id, stage — пән бойынша ашылған кезең 0..4
  // stats — пән: [дұрыс, қате]; bosses — пән: жеңілген жалмауыздар; medals — медаль нөмірі: уақыты; notes — қателер дәптері
  const blank=()=>({v:1,name:'',group:'',asked:false,share:false,sens:1,last:'',look:{},arm:'auto',xp:0,right:0,kills:0,stage:{},stats:{},bosses:{},medals:{},notes:[],quests:{list:[],seq:[0,0,0]}});

  /* ---------- оқу мен тазалау: сақталған дерек бүлінген болуы мүмкін ---------- */
  const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
  const int=(v,max=1e7)=>typeof v==='number'&&v>0?Math.min(max,Math.floor(v)):0;
  const tidy=s=>typeof s==='string'?[...s.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g,' ').replace(/\s+/g,' ').trim()].slice(0,20).join('').trim():'';
  // сынып не топ: бір түрге келтіреміз — бос орынсыз, бас әріппен, латынның ұқсас әріптері кириллицаға (11A = 11А)
  const LOOKALIKE={A:'А',B:'В',C:'С',E:'Е',H:'Н',I:'І',K:'К',M:'М',O:'О',P:'Р',T:'Т',X:'Х',Y:'У'};
  const group=s=>typeof s==='string'?[...s.slice(0,100).normalize('NFKC').toUpperCase().replace(/[‐-―−]/g,'-').replace(/[^\p{L}\p{N}\-./]/gu,'')].map(c=>LOOKALIKE[c]||c).slice(0,12).join(''):'';
  const perSubject=(o,f)=>{const r={};for(const s of SUBJECTS){const v=f(obj(o)[s]);if(v)r[s]=v}return r};
  const pair=a=>Array.isArray(a)&&(int(a[0])||int(a[1]))?[int(a[0]),int(a[1])]:null;
  const known=(s,q)=>SUBJECTS.includes(s)&&BANK[s].some(r=>r.split('|')[0]===q);
  function clean(s){
    const d=blank();s=obj(s);
    d.name=tidy(s.name);d.group=group(s.group);d.asked=!!s.asked;d.share=!!s.share&&!!d.name;d.sens=Math.max(.3,Math.min(2.5,+s.sens||1));
    d.last=SUBJECTS.includes(s.last)?s.last:'';
    for(const k in obj(s.look))if(typeof s.look[k]==='string')d.look[k]=s.look[k].slice(0,40);
    if(typeof s.arm==='string')d.arm=s.arm;
    d.xp=int(s.xp);d.right=int(s.right);d.kills=int(s.kills);
    d.stage=perSubject(s.stage,v=>int(v,4));d.stats=perSubject(s.stats,pair);
    d.bosses=perSubject(s.bosses,a=>{const l=[0,1,2,3,4].filter(i=>Array.isArray(a)&&a.includes(i));return l.length?l:null});
    for(let i=0;i<16;i++)if(int(obj(s.medals)[i],1e15))d.medals[i]=int(s.medals[i],1e15);
    if(Array.isArray(s.notes))d.notes=s.notes.filter(n=>n&&known(n.s,n.q)).map(n=>({s:n.s,q:n.q})).slice(-200);
    const q=obj(s.quests);
    if(Array.isArray(q.seq)&&Array.isArray(q.list)&&q.list.length===3&&q.list.every((x,i)=>x&&LANES[i].some(t=>t.k===x.k&&t.need===x.need)&&(!x.s||SUBJECTS.includes(x.s))))
      d.quests={seq:[0,1,2].map(i=>int(q.seq[i])),list:q.list.map(x=>({k:x.k,need:x.need,xp:int(x.xp,500),n:int(x.n,x.need),...(x.s?{s:x.s}:{})}))};
    return d;
  }

  /* ---------- деңгей ---------- */
  const floorOf=n=>60*(n-1)*(n-1);
  function level(xp){const n=Math.floor(Math.sqrt(xp/60))+1;return {n,from:floorOf(n),to:floorOf(n+1)}}

  /* ---------- медальдар: 0–11 пәндердікі, 12–15 ерекше ---------- */
  const MEDALS=[];
  for(const s of SUBJECTS)MEDALS[ARMS[s].icon]={id:ARMS[s].icon,subject:s,name:s,how:'Осы пәннен бес жалмауыздың бәрін жең'};
  MEDALS[12]={id:12,name:'Қыран көзі',how:'Бір жалмауызды қатесіз жең'};
  MEDALS[13]={id:13,name:'Айдаһар жеңген',how:'Айдаһарды үш түрлі пәннен жең'};
  MEDALS[14]={id:14,name:'Өшпес жалын',how:'10 жауапты қатарынан дұрыс тап'};
  MEDALS[15]={id:15,name:'Білім жұлдызы',how:'100 сұраққа дұрыс жауап бер'};

  /* ---------- тапсырмалар: екеуі оқу, біреуі шайқас ---------- */
  const LANES=[
    [{k:'right',need:10,xp:80},{k:'subject',need:5,xp:80},{k:'right',need:20,xp:140},{k:'fix',need:3,xp:80}],
    [{k:'streak',need:5,xp:80},{k:'clean',need:1,xp:100},{k:'streak',need:8,xp:140}],
    [{k:'kill',need:20,xp:40},{k:'boss',need:1,xp:100},{k:'kill',need:30,xp:50}]];
  const questText=q=>({right:q.need+' сұраққа дұрыс жауап бер',subject:'«'+q.s+'» пәнінен '+q.need+' сұраққа дұрыс жауап бер',fix:'Қателер дәптерінен '+q.need+' қатені түзет',
    streak:q.need+' жауапты қатарынан дұрыс тап',clean:'Бір жалмауызды қатесіз жең',kill:q.need+' жауды жең',boss:'«'+q.s+'» пәнінен бір жалмауызды жең'})[q.k];
  // оқу тапсырмасы — ең әлсіз пәннен, жалмауыз тапсырмасы — әлі байқалмаған пәннен
  function weakest(){const l=Object.entries(data.stats).filter(([,[,w]])=>w).sort((a,b)=>a[1][0]/(a[1][0]+a[1][1])-b[1][0]/(b[1][0]+b[1][1]));return l[0]?l[0][0]:data.last||SUBJECTS[0]}
  function untried(){const l=SUBJECTS.filter(s=>!data.bosses[s]&&s!==data.last);return l.length?l[Math.random()*l.length|0]:SUBJECTS[Math.random()*SUBJECTS.length|0]}
  function deal(i){
    const lane=LANES[i];let t=lane[data.quests.seq[i]++%lane.length];
    if(t.k==='fix'&&data.notes.length<t.need)t=lane[data.quests.seq[i]++%lane.length];
    const q={...t,n:0};if(q.k==='subject')q.s=weakest();if(q.k==='boss')q.s=untried();
    data.quests.list[i]=q;
  }

  let data=blank();
  try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&s.v===1)data=clean(s)}catch(_){}
  if(data.quests.list.length!==3)for(let i=0;i<3;i++)deal(i);

  let game={wrong:[]},streak=0,miss=0,hot=0;
  const fresh=[];   // әлі салтанатпен көрсетілмеген медальдар
  const api={hook:null};
  const tell=(type,info)=>{try{api.hook?.(type,info)}catch(e){console.error(e)}};
  function gain(n){const a=level(data.xp).n;data.xp+=n;const b=level(data.xp).n;if(b>a)tell('level',b)}
  function medal(id){if(data.medals[id])return;data.medals[id]=Date.now();fresh.push(id)}
  // test(q) — осы оқиға тапсырманы қаншаға жылжытады
  function advance(test,exact){
    data.quests.list.forEach((q,i)=>{
      const v=test(q);if(v===undefined)return;
      const n=Math.min(q.need,exact?v:q.n+v);if(n===q.n)return;
      q.n=n;hot=i;
      if(n>=q.need){deal(i);tell('quest',{text:questText(q),xp:q.xp});gain(q.xp)}
    });
  }
  const events={
    start({subject}){data.last=subject;streak=0;miss=0;game={wrong:[]}},
    answer({ok,subject,q}){
      const s=data.stats[subject]||(data.stats[subject]=[0,0]);s[ok?0:1]++;
      if(ok){
        streak++;data.right++;gain(8+Math.min(streak,6)*2);
        advance(x=>x.k==='right'||(x.k==='subject'&&x.s===subject)?1:undefined);
        if(streak>=10)medal(14);if(data.right>=100)medal(15);
      }else{
        streak=0;miss++;const text=q.split('|')[0];
        if(!game.wrong.includes(q))game.wrong.push(q);
        if(!data.notes.some(n=>n.q===text&&n.s===subject)){data.notes.push({s:subject,q:text});if(data.notes.length>200)data.notes.shift()}
      }
      advance(x=>x.k==='streak'?streak:undefined,true);
    },
    kill(){data.kills++;gain(2);advance(x=>x.k==='kill'?1:undefined)},
    boss({index,subject}){
      const l=data.bosses[subject]||(data.bosses[subject]=[]);if(!l.includes(index))l.push(index);
      data.stage[subject]=Math.max(data.stage[subject]||0,Math.min(4,index+1));
      gain(40+index*10);
      if(!miss)medal(12);
      if(l.length===5)medal(ARMS[subject].icon);
      if(SUBJECTS.filter(s=>data.bosses[s]?.includes(4)).length>=3)medal(13);
      advance(x=>x.k==='boss'&&x.s===subject||x.k==='clean'&&!miss?1:undefined);
      miss=0;
    },
    win({subject}){data.stage[subject]=0;gain(100)},
    // дәптердегі қатені түзету: дұрыс болса, сұрақ дәптерден өшеді
    fix({ok,subject,q}){if(!ok)return;data.notes=data.notes.filter(n=>n.q!==q||n.s!==subject);gain(6);advance(x=>x.k==='fix'?1:undefined)}
  };
  // getter-лер Object.assign арқылы көшпейді, сондықтан бөлек
  Object.defineProperties(api,{data:{get:()=>data},wrong:{get:()=>game.wrong},quest:{get:()=>data.quests.list[hot]}});
  return Object.assign(api,{
    SUBJECTS,CITIES,MEDALS,fresh,level,questText,tidy,group,int,obj,pair,perSubject,
    save(){try{localStorage.setItem(KEY,JSON.stringify(data))}catch(_){}for(const f of subs)try{f(data)}catch(e){console.error(e)}},
    on(f){subs.add(f);return ()=>subs.delete(f)},
    // ойын оқиғалары: start{subject,stage} answer{ok,subject,q} kill{kind,arm} boss{index,subject,dmgTaken} lose{subject,index} win{subject,stats} fix{ok,subject,q}
    track(type,info){if(events[type]){events[type](info);api.save()}},
    // қай қару қолда: өзі таңдаған не пәннің қаруы
    armOf(subject){const a=data.arm;return a!=='auto'&&Object.keys(ARMS).some(s=>ARMS[s].id===a&&data.bosses[s])?a:ARMS[subject].id}
  });
})();
