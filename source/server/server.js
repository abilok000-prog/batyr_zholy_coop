// Батыр жолы: ойын бетін береді және бір топтағы ойыншылардың күйін бір-біріне таратады.
//   npm install && npm start   (PORT ортадан алынады, әйтпесе 8080)
const http=require('http'),fs=require('fs'),path=require('path'),zlib=require('zlib'),crypto=require('crypto');
const {WebSocketServer}=require('ws');
const PORT=+process.env.PORT||8080, MAX_PLAYERS=4, MAX_ROOMS=300, MAX_SIZE=8192, RATE=45, BURST=90, AWAY=11000;

/* ---------- бет ---------- */
const file=[path.join(__dirname,'game.html'),path.join(__dirname,'..','game.html')].find(f=>fs.existsSync(f));
if(!file){console.error('game.html табылмады');process.exit(1)}
const page=Buffer.from(fs.readFileSync(file,'utf8').replace('<head>','<head><script>window.BATYR_WS=1</script>'));
const packed=zlib.gzipSync(page,{level:6}),tag='"'+crypto.createHash('sha1').update(page).digest('hex').slice(0,16)+'"';
const server=http.createServer((q,r)=>{
  const url=q.url.split('?')[0];
  if(url==='/health'){r.writeHead(200,{'content-type':'text/plain'});return r.end('ok')}
  if(url==='/favicon.ico'){r.writeHead(204);return r.end()}
  if(url!=='/'&&url!=='/index.html'||q.method!=='GET'&&q.method!=='HEAD'){r.writeHead(404,{'content-type':'text/plain'});return r.end('not found')}
  if(q.headers['if-none-match']===tag){r.writeHead(304,{etag:tag});return r.end()}
  const gz=/\bgzip\b/.test(q.headers['accept-encoding']||''),body=gz?packed:page;
  r.writeHead(200,{'content-type':'text/html; charset=utf-8','content-length':body.length,'cache-control':'no-cache',etag:tag,vary:'accept-encoding',...(gz?{'content-encoding':'gzip'}:{})});
  r.end(q.method==='HEAD'?undefined:body);
});

/* ---------- топтар ---------- */
const rooms=new Map(), id=n=>crypto.randomBytes(n).toString('hex');   // код -> Map(ойыншы id -> {id,token,ws,last,timer})
const say=(p,m)=>{if(p.ws&&p.ws.readyState===1&&p.ws.bufferedAmount<1e6)p.ws.send(m)};
function people(room){for(const p of room.values())say(p,JSON.stringify({t:'p',l:[...room.keys()].filter(k=>k!==p.id)}))}
function remove(code,p){const room=rooms.get(code);if(!room||room.get(p.id)!==p)return;clearTimeout(p.timer);room.delete(p.id);if(room.size)people(room);else rooms.delete(code)}
const wss=new WebSocketServer({server,path:'/ws',maxPayload:MAX_SIZE,perMessageDeflate:false});
wss.on('connection',ws=>{
  let me=null,code='',room=null,tokens=BURST,last=Date.now(),bad=0;ws.alive=true;
  const refuse=e=>{ws.send(JSON.stringify({t:'x',e}));ws.close()};
  const early=setTimeout(()=>{if(!me)ws.close()},10000);
  ws.on('pong',()=>{ws.alive=true});ws.on('error',()=>{});
  ws.on('message',(raw,binary)=>{
    const now=Date.now();tokens=Math.min(BURST,tokens+(now-last)/1000*RATE);last=now;
    if(--tokens<0){if(++bad>400)ws.close();return}   // тым жиі жіберсе, артығы тасталады
    let m;if(binary)return;try{m=JSON.parse(raw)}catch(_){return}
    if(!m||typeof m!=='object')return;
    if(!me){
      if(m.t!=='j'||typeof m.c!=='string'||!/^[ABCEHKMOPTXY]{4}$/.test(m.c))return;
      code=m.c;room=rooms.get(code);
      const old=room&&m.r&&[...room.values()].find(p=>p.token===m.r);
      if(old){me=old;clearTimeout(me.timer);if(me.ws&&me.ws!==ws)me.ws.close();me.ws=ws}   // үзіліп қайта қосылды
      else{
        if(m.h&&room)return refuse('busy');
        if(!m.h&&!room)return refuse('none');
        if(room&&room.size>=MAX_PLAYERS)return refuse('full');
        if(!room){if(rooms.size>=MAX_ROOMS)return refuse('many');rooms.set(code,room=new Map())}
        me={id:id(6),token:id(12),ws,last:'',timer:0};room.set(me.id,me);
      }
      say(me,JSON.stringify({t:'j',id:me.id,r:me.token}));people(room);
      for(const p of room.values())if(p!==me&&p.last)say(me,p.last);
      return;
    }
    if(me.ws!==ws)return;
    if(m.t==='b'){remove(code,me);ws.close();return}
    if(m.t==='s'&&m.d&&typeof m.d==='object'){me.last=JSON.stringify({t:'s',p:me.id,d:m.d});for(const p of room.values())if(p!==me)say(p,me.last)}
  });
  ws.on('close',()=>{clearTimeout(early);if(!me||me.ws!==ws)return;me.ws=null;me.timer=setTimeout(remove,AWAY,code,me)});
});
setInterval(()=>{for(const ws of wss.clients){if(!ws.alive){ws.terminate();continue}ws.alive=false;ws.ping()}},25000).unref();
server.listen(PORT,()=>console.log('http://localhost:'+PORT));
