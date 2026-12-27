// net.js: бірлескен ойынның байланысы. Үш жол, бір интерфейс:
//   room — claude.ai артефактының ішінде, ws — өз серверіміз (server/server.js), local — бір компьютердегі екі терезе (BroadcastChannel)
// link: {kind, me, keep, send(күй), onstate(кім,күй), onpeers([кімдер]), ondown(себеп), leave()}
// Күй әрқашан толық жіберіледі; оқиғалар соның ішінде барады. keep — оқиғаны неше мс қайталап жіберу керек (room хабарды жоғалтуы мүмкін).
export const LIMIT=3900;                    // бір күйдің ең үлкен көлемі, байт (room шегі 4 КБ)
// код әріптері кирилл мен латында бірдей көрінеді: қай пернетақтада терсе де болады
const LETTERS='ABCEHKMOPTXY',SAME={А:'A',В:'B',С:'C',Е:'E',Н:'H',К:'K',М:'M',О:'O',Р:'P',Т:'T',Х:'X',У:'Y',Ү:'Y',Ұ:'Y',Қ:'K',Ө:'O',Ң:'H',Һ:'H'};
export const tidyCode=s=>[...String(s).toUpperCase()].map(c=>SAME[c]||c).filter(c=>LETTERS.includes(c)).slice(0,4).join('');
export const newCode=()=>Array.from({length:4},()=>LETTERS[Math.random()*LETTERS.length|0]).join('');
const fail=c=>Object.assign(new Error(c),{code:c});
const wait=(p,ms)=>Promise.race([p,new Promise(r=>setTimeout(r,ms,undefined))]);

// room баяу жауап беруі мүмкін (60 с-тан астам), сондықтан бет ашылғанда-ақ сұралады
const claude=window.claude,asked=!window.BATYR_WS&&typeof claude?.use==='function'?Promise.resolve().then(()=>claude.use('room')).catch(()=>null):null;
export async function kind(){
  if(window.BATYR_WS)return 'ws';
  if(asked&&await wait(asked,12000))return 'room';
  return typeof BroadcastChannel==='function'?'local':'none';
}
export async function connect(code,host){
  const k=await kind();if(k==='none')throw fail('fail');
  return {ws:viaServer,room:viaRoom,local:viaTabs}[k](code,host);
}

/* ---------- claude.ai room ---------- */
// Оқиғалар да presence арқылы барады: артефакт «тек көру» құқығымен бөлісілсе, emit рұқсат етілмейді, ал presence бәріне ашық
async function viaRoom(code){
  const ns=await asked,r=await ns.join('batyr-'+code.toLowerCase()).catch(e=>{throw fail(e?.code==='not_permitted'||e?.code==='not_granted'?'denied':'fail')});
  const link={kind:'room',me:'',keep:650,onstate(){},onpeers(){},ondown(){},send(s){r.presence({s}).catch(()=>{})},leave(){dead=true;off();r.leave().catch(()=>{})}};
  let dead=false,off=()=>{};const seen=new Map();
  const scan=list=>{if(dead)return;const ids=[];
    for(const p of list){if(p.sameTab){link.me=p.peer;continue}if(p.kind==='agent')continue;ids.push(p.peer);
      const s=p.presence?.s;if(s&&seen.get(p.peer)!==s){seen.set(p.peer,s);link.onstate(p.peer,s)}}
    for(const id of seen.keys())if(!ids.includes(id))seen.delete(id);
    link.onpeers(ids)};
  link.send({v:0});
  off=r.onPeers(c=>scan(c.peers),()=>{if(!dead)link.ondown('lost')});
  for(let i=0;i<50&&!link.me;i++){scan(r.peers());if(!link.me)await wait(new Promise(()=>{}),100)}
  if(!link.me){link.leave();throw fail('fail')}
  return link;
}

/* ---------- өз серверіміз: байланыс үзілсе, 10 с ішінде сол орнына қайта қосылады ---------- */
function viaServer(code,host){
  return new Promise((ok,no)=>{
    let ws=null,token='',dead=false,lost=0,peers=[];
    const link={kind:'ws',me:'',keep:0,onstate(){},onpeers(){},ondown(){},ready:()=>ws?.readyState===1&&!!link.me&&ws.bufferedAmount<2e5,
      send(d){if(link.ready())ws.send(JSON.stringify({t:'s',d}))},leave(){dead=true;try{ws.send('{"t":"b"}')}catch(_){}ws?.close()}};
    const drop=c=>{if(dead)return;dead=true;ws?.close();if(link.me)link.ondown(c);else no(fail(c))};
    const dial=()=>{
      let on=false;const s=ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws');
      const slow=setTimeout(()=>s.close(),8000);
      s.onopen=()=>s.send(JSON.stringify({t:'j',c:code,h:host?1:0,r:token}));
      s.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(_){return}if(dead||!m)return;
        if(m.t==='j'){clearTimeout(slow);on=true;lost=0;token=String(m.r);const first=!link.me;link.me=String(m.id);if(first)ok(link)}
        else if(m.t==='x')drop(String(m.e));
        else if(m.t==='p'&&Array.isArray(m.l)){peers=m.l.map(String);link.onpeers(peers)}
        else if(m.t==='s'&&peers.includes(m.p))link.onstate(m.p,m.d)};
      s.onclose=()=>{clearTimeout(slow);if(dead||s!==ws)return;const t=performance.now();lost=lost||t;
        if(!link.me&&!on||t-lost>10000)drop('lost');else setTimeout(()=>{if(!dead)dial()},900)};
    };
    dial();
  });
}

/* ---------- бір компьютердегі терезелер ---------- */
async function viaTabs(code){
  const ch=new BroadcastChannel('batyr-'+code),me=Array.from({length:10},()=>'abcdefghijkmnpqrstuvwxyz'[Math.random()*24|0]).join(''),seen=new Map();
  const link={kind:'local',me,keep:0,onstate(){},onpeers(){},ondown(){},send(d){ch.postMessage({p:me,d})},leave(){clearInterval(tick);ch.postMessage({p:me,b:1});ch.close()}};
  const tell=()=>link.onpeers([...seen.keys()]);
  ch.onmessage=({data:m})=>{if(!m||typeof m.p!=='string'||m.p===me)return;
    if(m.b){if(seen.delete(m.p))tell();return}
    const fresh=!seen.has(m.p);seen.set(m.p,performance.now());if(fresh)tell();if(m.d)link.onstate(m.p,m.d)};
  const tick=setInterval(()=>{ch.postMessage({p:me});let n=0;for(const [id,t] of seen)if(performance.now()-t>7000){seen.delete(id);n++}if(n)tell()},1000);
  ch.postMessage({p:me});
  return link;
}
