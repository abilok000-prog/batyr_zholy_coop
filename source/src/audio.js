// audio.js: дыбыс қозғалтқышы. SOUND_DATA (sounds.js) ішіндегі mp3-терді ойнатады, фон мен музыканы өзі жасайды.
const SND=(()=>{
  const KEY='batyr-snd-v1',MAX=16,PER=3,VOL=.9,STEP=60/112/2;
  // сирек әрі маңызды дыбыстар: орын болмаса да ойнайды
  const VIP={boss:1,roar:1,win:1,wrong:1,hurt:1,break:1,bolt:1,bossfall:1,herodie:1};
  const vip=n=>VIP[n]||/^b\d/.test(n);
  const GAP={step:.16,hit:.045,hitflesh:.045,hitbone:.045,hitmetal:.045,stomp:.09,rock:.09,orb:.05,click:.04,roar:.6,boss:.5,mobatk:.25,mobhurt:.2,mobdie:.12,heroatk:.5,shot:.05,zap:.1,star:.08,herohurt:.4};
  // бір жалмауыз екі дауысты қабаттап шығармайды: жаңасы ескісін басады
  const mouth=n=>/^b\d/.test(n)?n.slice(0,2):null;
  const data=window.SOUND_DATA||{},bufs={},voices=[],last={},prev={};
  let ctx=null,master=null,fx=null,amb=null,mus=null,noise=null,ambOn=false,batOn=false,ambNode=null,timer=0,next=0,beat=0,muted=false,loading=null;
  try{muted=localStorage.getItem(KEY)==='1'}catch(_){}
  const api={listener:null,errors:[]};
  const fail=e=>{if(api.errors.length<20)api.errors.push(String(e&&e.message||e))};

  function build(){
    const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
    ctx=new C();
    // лимитер: қатар ойнаған дыбыстар шықпай қалмасын
    const lim=ctx.createDynamicsCompressor();
    lim.threshold.value=-8;lim.knee.value=4;lim.ratio.value=16;lim.attack.value=.003;lim.release.value=.18;
    master=ctx.createGain();master.gain.value=muted?0:VOL;
    master.connect(lim).connect(ctx.destination);
    const bus=v=>{const g=ctx.createGain();g.gain.value=v;g.connect(master);return g};
    fx=bus(1);amb=bus(0);mus=bus(0);
    noise=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate);
    const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    load();
    if(ambOn)api.ambient(true);
    if(batOn)api.battle(true);
  }
  function decode(b64){
    const s=atob(b64),a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);
    // ескі Safari: тек callback түрі
    return new Promise((ok,no)=>{const p=ctx.decodeAudioData(a.buffer,ok,no);if(p&&p.catch)p.catch(()=>{})});
  }
  function load(){
    // бәрін бірден ашсақ, алғашқы түртуде ойын тұрып қалады: алтау-алтаудан
    const todo=[],nap=ms=>new Promise(ok=>setTimeout(ok,ms));
    for(const name in data){bufs[name]=[];for(const b of data[name].b)todo.push([name,b])}
    todo.sort((a,b)=>(b[0]==='click')-(a[0]==='click'));
    const one=async([name,b])=>{try{const buf=await Promise.race([decode(b),nap(2500)]);if(buf)bufs[name].push(buf)}catch(e){fail(e)}};
    loading=(async()=>{while(todo.length){await Promise.all(todo.splice(0,6).map(one));await nap(8)}})();
  }
  // тек пайдаланушы қимылынан шақырылады
  function unlock(){
    try{
      if(!ctx)build();
      if(ctx&&ctx.state!=='running'&&ctx.state!=='closed'&&!document.hidden){const p=ctx.resume();if(p&&p.catch)p.catch(()=>{})}
    }catch(e){fail(e)}
    return ctx;
  }
  for(const n of ['pointerdown','pointerup','touchend','click','keydown'])addEventListener(n,unlock,true);
  document.addEventListener('visibilitychange',()=>{
    if(!ctx)return;
    const p=document.hidden?ctx.suspend():ctx.resume();if(p&&p.catch)p.catch(()=>{});
  });

  // тыңдаушыға қатысты күш пен панорама; yaw — камераның қарау бағыты
  function place(o){
    let vol=o&&o.vol!=null?o.vol:1,pan=0;
    const l=api.listener;
    if(l&&o&&o.x!=null&&o.z!=null){
      const dx=o.x-l.x,dz=o.z-l.z,d=Math.hypot(dx,dz);
      vol*=d>45?0:1/(1+Math.max(0,d-4)/12);
      if(d>.01)pan=(-dx*Math.cos(l.yaw)+dz*Math.sin(l.yaw))/d*Math.min(1,d/8)*.8;
    }
    return {vol,pan};
  }
  function stopVoice(v){const i=voices.indexOf(v);if(i>=0)voices.splice(i,1);try{v.src.stop()}catch(_){}}
  // true: өңделді (ойнады не әдейі өткізілді), false: бұл дыбыс әлі жоқ
  function play(name,o){
    try{
      if(muted)return true;
      const list=bufs[name];
      if(!ctx||!list||!list.length)return false;
      if(ctx.state!=='running')return true;
      const t=ctx.currentTime;
      if(t-(last[name]??-9)<(GAP[name]||.03))return true;
      const {vol,pan}=place(o);if(vol<=.01||!isFinite(vol+pan))return true;
      const m=mouth(name);
      if(m){
        const weak=/idle|hurt/.test(name),now=voices.find(v=>mouth(v.name)===m);
        if(now){if(weak||/die|roar/.test(now.name)&&!/die/.test(name))return true;stopVoice(now)}
      }
      const same=voices.filter(v=>v.name===name);
      if(same.length>=PER)stopVoice(same[0]);
      if(voices.length>=MAX){
        const old=voices.find(v=>!vip(v.name));
        if(old)stopVoice(old);else if(vip(name))stopVoice(voices[0]);else return true;
      }
      let k=Math.floor(Math.random()*list.length);
      if(k===prev[name]&&list.length>1)k=(k+1)%list.length;
      prev[name]=k;last[name]=t;
      const src=ctx.createBufferSource(),g=ctx.createGain(),r=data[name].r||0;
      src.buffer=list[k];src.playbackRate.value=(1+(Math.random()*2-1)*r)*(o&&o.rate||1);
      g.gain.value=data[name].g*vol;
      let out=g;
      if(pan&&ctx.createStereoPanner){const p=ctx.createStereoPanner();p.pan.value=pan;g.connect(p);out=p}
      src.connect(g);out.connect(fx);
      const v={name,src};voices.push(v);
      src.onended=()=>{const i=voices.indexOf(v);if(i>=0)voices.splice(i,1);out.disconnect();if(out!==g)g.disconnect()};
      src.start();
      return true;
    }catch(e){fail(e);return true}
  }

  /* ---------- дала желі ---------- */
  function startAmbient(){
    const src=ctx.createBufferSource();src.buffer=noise;src.loop=true;
    const lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=420;lp.Q.value=.8;
    const g=ctx.createGain();g.gain.value=.3;
    const mod=(f,depth,to)=>{const o=ctx.createOscillator(),a=ctx.createGain();o.frequency.value=f;a.gain.value=depth;o.connect(a).connect(to);o.start();return o};
    const lfo=[mod(.07,190,lp.frequency),mod(.113,.12,g.gain)];
    src.connect(lp).connect(g).connect(amb);src.start();
    return [src,...lfo];
  }
  function fade(g,v,sec){const t=ctx.currentTime;g.gain.cancelScheduledValues(t);g.gain.setValueAtTime(g.gain.value,t);g.gain.linearRampToValueAtTime(v,t+sec)}
  api.ambient=on=>{
    ambOn=!!on;if(!ctx)return;
    try{
      if(on&&!ambNode)ambNode=startAmbient();
      fade(amb,on?.35:0,1.5);
      if(!on&&ambNode){const n=ambNode;ambNode=null;n.forEach(s=>s.stop(ctx.currentTime+1.6))}
    }catch(e){fail(e)}
  };

  /* ---------- жалмауыз шайқасының музыкасы ---------- */
  function note(t,f,dur,type,vol,cut,to=f){
    const o=ctx.createOscillator(),g=ctx.createGain(),q=ctx.createBiquadFilter();
    o.type=type;o.frequency.setValueAtTime(f,t);if(to!==f)o.frequency.exponentialRampToValueAtTime(to,t+dur);
    q.type='lowpass';q.frequency.value=cut;
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    o.connect(q).connect(g).connect(mus);o.start(t);o.stop(t+dur+.02);
  }
  function tick(t,vol){
    const s=ctx.createBufferSource(),q=ctx.createBiquadFilter(),g=ctx.createGain();
    s.buffer=noise;q.type='highpass';q.frequency.value=5000;
    g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+.05);
    s.connect(q).connect(g).connect(mus);s.start(t,Math.random()*3);s.stop(t+.06);
  }
  // ре минор остинато, 16 сегіздік
  const BASS=[73.4,73.4,110,73.4,73.4,116.5,110,87.3,73.4,73.4,110,73.4,65.4,65.4,69.3,69.3];
  const LEAD=[293.7,0,0,0,349.2,0,329.6,0,0,0,0,0,277.2,0,293.7,0];
  function schedule(){
    if(!ctx||muted||ctx.state!=='running')return;
    try{
      if(next<ctx.currentTime)next=ctx.currentTime+.05;
      while(next<ctx.currentTime+.25){
        const i=beat%16;
        note(next,BASS[i],STEP*.9,'sawtooth',.22,600);
        if(i%4===0)note(next,120,.22,'sine',.6,900,42);
        if(i===6||i===14)note(next,95,.18,'triangle',.4,900,55);
        if(i%2)tick(next,.07);
        if(LEAD[i]&&beat%32>=16)note(next,LEAD[i],STEP*1.8,'square',.05,1400);
        next+=STEP;beat++;
      }
    }catch(e){fail(e)}
  }
  api.battle=on=>{
    const was=batOn;batOn=!!on;if(!ctx)return;
    try{
      if(on&&!timer){beat=0;next=0;timer=setInterval(schedule,60)}
      if(!on&&timer){clearInterval(timer);timer=0}
      if(on||was)fade(mus,on?.45:0,on?.4:1);
    }catch(e){fail(e)}
  };

  api.setMuted=v=>{
    muted=!!v;
    try{localStorage.setItem(KEY,muted?'1':'0')}catch(_){}
    if(!ctx)return;
    try{
      master.gain.cancelScheduledValues(ctx.currentTime);master.gain.value=muted?0:VOL;
      if(muted)voices.slice().forEach(stopVoice);
    }catch(e){fail(e)}
  };
  api.play=play;api.unlock=unlock;
  Object.defineProperties(api,{
    muted:{get:()=>muted},ctx:{get:()=>ctx},out:{get:()=>fx},ready:{get:()=>loading},voices:{get:()=>voices.length}});
  return api;
})();
window.SND=SND;
