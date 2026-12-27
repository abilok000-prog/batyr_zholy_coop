// Ортақ профильдер: claude.ai бетіндегі players жинағы. Әркім тек өз құжатын жазады, қысқаша мәліметті бәрі оқиды.
const CLOUD=(()=>{
  const KEY='batyr-cloud-v1',EVERY=20000,P=PROFILE,ARM_IDS=Object.values(ARMS).map(a=>a.id);
  // state: idle, loading, slow (10 с жауап жоқ), ready, off (бұл жерде қолжетімсіз), error
  let db=null,me='',boot=null,off=null,state='idle',rows=[],wait=0,sent='',busy=false,last=-1e9,pause=EVERY,timer=0;
  const subs=new Set(),emit=()=>{for(const f of subs)f()},to=s=>{state=s;emit()};
  try{sent=localStorage.getItem(KEY)||''}catch(_){}
  function connect(){
    if(boot)return boot;
    if(typeof window.claude?.use!=='function')return Promise.resolve(false);
    return boot=(async()=>{
      try{
        const [d,u]=await Promise.all([window.claude.use('db'),window.claude.use('user')]);
        const id=u?await u.id():null;
        if(typeof id==='string'&&id&&!id.includes('/'))me=id;
        db=d||null;return !!db;
      }catch(e){console.warn('claude.use',e);boot=null;return false}
    })();
  }

  /* ---------- оқу: басқаның дерегіне сенбейміз, түрі мен ұзындығын тексереміз ---------- */
  function read(id,raw){
    const d=P.obj(raw),name=P.tidy(d.name);if(!name)return null;
    const look={};
    for(const g of UI.kit.api.LOOKS){const v=P.obj(d.look)[g.id];if(typeof v==='string'&&g.options.some(o=>o.id===v))look[g.id]=v}
    const medals=Array.isArray(d.medals)?[...new Set(d.medals.filter(m=>Number.isInteger(m)&&m>=0&&m<16))]:[],at={},now=Date.now()+864e5;
    // медаль алынған уақыт: ескі жазбаларда жоқ, ақылға сыймайтыны алынбайды
    for(const m of medals){const t=P.obj(d.at)[m];if(typeof t==='number'&&t>1.6e12&&t<now)at[m]=t}
    return {id,me:id===me,name,group:P.group(d.group),look,arm:ARM_IDS.includes(d.arm)?d.arm:ARM_IDS[0],xp:P.int(d.xp),
      medals,at,
      stats:P.perSubject(d.stats,P.pair),stage:P.perSubject(d.stage,v=>P.int(v,5))};
  }
  async function listen(){
    if(off||state==='loading')return;
    to('loading');clearTimeout(wait);wait=setTimeout(()=>{if(state==='loading')to('slow')},10000);
    if(!await connect()){clearTimeout(wait);to('off');return}
    if(off)return;
    try{
      off=db.collection('players').onSnapshot(snap=>{
        clearTimeout(wait);
        rows=snap.docs.map(d=>read(String(d.id),d.data())).filter(Boolean).sort((a,b)=>b.xp-a.xp).slice(0,300);
        to('ready');
      },e=>{console.warn('players',e);clearTimeout(wait);off=null;to('error')})||(()=>{});
    }catch(e){console.warn('players',e);clearTimeout(wait);off=null;to('error')}
  }

  /* ---------- жазу: тек рұқсат берілсе, өзгеріс болса, 20 секундта бір реттен жиі емес ---------- */
  function summary(){
    const d=P.data;if(!d.share||!d.name)return '';
    const stage={};for(const s in d.bosses)stage[s]=d.bosses[s].length;
    return JSON.stringify({name:d.name,group:d.group,look:d.look,arm:P.armOf(d.last||P.SUBJECTS[0]),xp:d.xp,level:P.level(d.xp).n,medals:Object.keys(d.medals).map(Number),at:d.medals,stats:d.stats,stage});
  }
  const remember=v=>{sent=v;try{localStorage.setItem(KEY,v)}catch(_){}};
  function push(){
    if(busy||timer||(!P.data.share&&!sent))return;
    timer=setTimeout(flush,Math.max(400,last+pause-Date.now()));
  }
  async function flush(){
    timer=0;busy=true;
    try{
      if(await connect()&&me){
        const body=summary(),mark=body&&me+body,doc=db.doc('players/'+me);
        if(mark!==sent){
          last=Date.now();
          if(body)await doc.set({...JSON.parse(body),updatedAt:last});else await doc.delete();
          remember(mark);
        }
        pause=EVERY;busy=false;
        const now=summary();if((now&&me+now)!==sent)push();   // жазып жатқанда өзгерген болса
        return;
      }
    }catch(e){console.warn('players/set',e);pause=Math.min(300000,pause*2);busy=false;push()}
    busy=false;
  }
  P.on(push);
  return {listen,push,on(f){subs.add(f);return ()=>subs.delete(f)},get state(){return state},get rows(){return rows},get me(){return me}};
})();
