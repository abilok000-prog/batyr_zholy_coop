// Render: 2.5D belt-scroller на одном canvas. Мир: x вправо, y глубина, z высота; на холсте точка = (x, y - z).
const Render=(()=>{
  const TAU=Math.PI*2, sin=Math.sin, cos=Math.cos;
  const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
  const hash=n=>{const s=sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s)};
  const R=(a,b)=>a+Math.random()*(b-a);
  const HZ=-205; // дальний край земли
  let cv,ctx,W=0,H=0,dpr=1,T=0,shakeAmp=0,panelTop=.6,flashA=0;
  const cam={x:400,gy:0,s:1,lead:0,init:false};
  const parts=[], trail=[];
  let motes=[];
  const C={}, sprites=new Map();
  const pose={thL:-.42,thR:.34,liftL:0,liftR:0,lean:0,face:1};
  const pathY=x=>typeof World!=='undefined'&&World.pathY?World.pathY(x):sin(x/640)*65+sin(x/233)*18;

  function off(w,h){const c=document.createElement('canvas');c.width=Math.max(1,Math.ceil(w));c.height=Math.max(1,Math.ceil(h));return c}
  function paint(w,h,fn){const c=off(w,h);fn(c.getContext('2d'));return c}
  function poly(g,pts,fill,stroke,lw){g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.closePath();if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.strokeStyle=stroke;g.lineWidth=lw||2;g.lineJoin='round';g.stroke()}}
  function ell(g,x,y,rx,ry,fill){g.beginPath();g.ellipse(x,y,rx,ry,0,0,TAU);g.fillStyle=fill;g.fill()}
  function vgrad(g,y0,y1,stops){const q=g.createLinearGradient(0,y0,0,y1);stops.forEach(s=>q.addColorStop(s[0],s[1]));return q}
  function glowSprite(rgb){return paint(128,128,g=>{const q=g.createRadialGradient(64,64,0,64,64,64);q.addColorStop(0,`rgba(${rgb},1)`);q.addColorStop(.35,`rgba(${rgb},.45)`);q.addColorStop(1,`rgba(${rgb},0)`);g.fillStyle=q;g.fillRect(0,0,128,128)})}
  function glow(name,x,y,r,a,ry){if(!(a>0))return;const o=ctx.globalAlpha;ctx.globalAlpha=o*Math.min(1,a);ry=ry||r;ctx.drawImage(C[name],x-r,y-ry,r*2,ry*2);ctx.globalAlpha=o}
  // орнамент «қошқар мүйіз»
  function horn(){} // орнамент өшірілді: стиль заманауи, таза болуы керек

  /* ---------- подготовка картинок ---------- */
  function cut(img,rects){return paint(img.width,img.height,g=>{g.drawImage(img,0,0);for(const r of rects)g.clearRect(...r)})}
  function silhouette(img,color){return paint(img.width,img.height,g=>{g.drawImage(img,0,0);g.globalCompositeOperation='source-in';g.fillStyle=color;g.fillRect(0,0,img.width,img.height)})}
  function makeLeg(img,ankleY){
    // убрать бирюзовые куски подкладки, отделить ботинок от штанины, найти точки подошвы
    const full=paint(img.width,img.height,g=>{g.drawImage(img,0,0);const d=g.getImageData(0,0,img.width,455),p=d.data;for(let i=0;i<p.length;i+=4)if(p[i+2]>p[i]+8&&p[i+1]>p[i]+4)p[i+3]=0;g.putImageData(d,0,0)});
    const data=full.getContext('2d').getImageData(0,0,img.width,img.height).data, sole=[];
    let ax0=1e9,ax1=-1;
    for(let x=0;x<img.width;x++){for(let y=img.height-1;y>ankleY;y--)if(data[(y*img.width+x)*4+3]>90){if(x%4===0)sole.push([x,y]);break}if(data[(ankleY*img.width+x)*4+3]>90){ax0=Math.min(ax0,x);ax1=Math.max(ax1,x)}}
    return {shin:cut(full,[[0,0,img.width,480],[0,ankleY+10,img.width,img.height]]),shoe:cut(full,[[0,0,img.width,ankleY-6]]),sole,ankle:[(ax0+ax1)/2,ankleY]};
  }
  function buildBg(){
    const img=IMG.bg;
    C.bg=paint(img.width,img.height,g=>{
      g.drawImage(img,0,0);
      // убрать размытый столб в середине: заплатка из соседнего участка с мягкими краями
      const pw=130,ph=170,patch=paint(pw,ph,p=>{p.drawImage(img,925,360,pw,ph,0,0,pw,ph);p.globalCompositeOperation='destination-in';let q=p.createLinearGradient(0,0,pw,0);q.addColorStop(0,'#0000');q.addColorStop(.25,'#000');q.addColorStop(.75,'#000');q.addColorStop(1,'#0000');p.fillStyle=q;p.fillRect(0,0,pw,ph);q=p.createLinearGradient(0,0,0,ph);q.addColorStop(0,'#0000');q.addColorStop(.12,'#000');q.addColorStop(.9,'#000');q.addColorStop(1,'#0000');p.fillStyle=q;p.fillRect(0,0,pw,ph)});
      g.drawImage(patch,787,358);
    });
  }
  function buildHills(){
    const make=(h,base,amp,cols,seed,deco)=>paint(1600,h,g=>{
      const y=x=>base+sin(x/1600*TAU*2+seed)*amp+sin(x/1600*TAU*5+seed*3)*amp*.4;
      g.beginPath();g.moveTo(0,h);for(let x=0;x<=1600;x+=10)g.lineTo(x,y(x));g.lineTo(1600,h);g.closePath();
      g.fillStyle=vgrad(g,base-amp*1.4,h,[[0,cols[0]],[1,cols[1]]]);g.fill();
      g.strokeStyle='rgba(255,196,110,.55)';g.lineWidth=3;g.beginPath();for(let x=0;x<=1600;x+=10)x?g.lineTo(x,y(x)):g.moveTo(x,y(x));g.stroke();
      deco&&deco(g,y);
    });
    C.far=make(240,80,34,['rgba(132,78,128,.85)','rgba(196,112,92,.9)'],1.3);
    C.near=make(220,100,30,['#8d4a4e','#6d3540'],4.1,(g,y)=>{
      for(let i=0;i<150;i++){const x=hash(i)*1600,yy=y(x)+8+hash(i+9)*60;g.strokeStyle=i%3?'#c07a3e':'#d99a45';g.lineWidth=2;g.beginPath();for(let k=-2;k<=2;k++){g.moveTo(x,yy);g.quadraticCurveTo(x+k*3,yy-8,x+k*7,yy-13-hash(i+k)*6)}g.stroke()}
      for(let i=0;i<9;i++){const x=80+i*180+hash(i*7)*60,yy=y(x)+6,s=18+hash(i)*18;poly(g,[[x-s,yy+8],[x-s*.7,yy-s*.5],[x-s*.1,yy-s*.8],[x+s*.8,yy-s*.3],[x+s,yy+8]],'#6b3f55','#4a2740',2)}
    });
  }
  function yurt(g,x,y,s){
    g.save();g.translate(x,y);g.scale(s,s);
    g.fillStyle=vgrad(g,-90,0,[[0,'#f7e3bd'],[1,'#c99a7a']]);g.beginPath();g.moveTo(-130,0);g.lineTo(-124,-90);g.lineTo(124,-90);g.lineTo(130,0);g.fill();
    g.fillStyle=vgrad(g,-200,-85,[[0,'#fff0cc'],[1,'#d4a584']]);g.beginPath();g.moveTo(-138,-86);g.bezierCurveTo(-105,-150,-55,-172,-34,-184);g.lineTo(34,-184);g.bezierCurveTo(55,-172,105,-150,138,-86);g.fill();
    g.strokeStyle='#8a4a48';g.lineWidth=3;for(let i=-3;i<=3;i++){g.beginPath();g.moveTo(i*9,-184);g.quadraticCurveTo(i*30,-140,i*43,-90);g.stroke()}
    g.fillStyle='#a83a3c';g.fillRect(-137,-96,274,22);for(let i=-110;i<=110;i+=36)horn(g,i,-85,18,'#ffd36a');
    g.fillStyle='#1f8f8a';g.fillRect(-127,-28,254,9);
    g.fillStyle='#7a2f2e';g.fillRect(-36,-74,72,74);g.fillStyle='#3a1620';g.fillRect(-27,-65,54,65);horn(g,0,-46,28,'#e9a93e');
    ell(g,0,-185,36,11,'#7a3b34');ell(g,0,-188,26,7,'#e9b650');
    g.restore();
  }
  function tree(g,x,y,s,col){ // степная берёза: тонкий ствол, крона из мелких листьев
    g.strokeStyle='#5a3040';g.lineCap='round';g.lineWidth=8*s;g.beginPath();g.moveTo(x,y);g.lineTo(x+3*s,y-90*s);g.stroke();
    g.lineWidth=4*s;g.beginPath();g.moveTo(x+2*s,y-55*s);g.lineTo(x-22*s,y-92*s);g.moveTo(x+2*s,y-66*s);g.lineTo(x+24*s,y-100*s);g.stroke();
    for(let i=0;i<150;i++){const a=hash(i+x)*TAU,r=Math.sqrt(hash(i*3+x)),px=x+cos(a)*r*40*s,py=y-112*s+sin(a)*r*55*s;ell(g,px,py,(4+hash(i)*5)*s,(3+hash(i+1)*4)*s,py<y-125*s&&i%2?'#e8a83c':col)}
  }
  function buildLands(){
    const land=fn=>paint(760,460,g=>{g.translate(380,440);fn(g);g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='source-atop';g.fillStyle=vgrad(g,0,460,[[0,'rgba(255,150,90,.10)'],[1,'rgba(150,70,130,.28)']]);g.fillRect(0,0,760,460)});
    C.land_grove=land(g=>{const cols=['#b07a2e','#3f7a62','#c9772f','#2f6660','#a85f34'];for(let i=0;i<13;i++)tree(g,-310+i*52+hash(i)*20,-6-hash(i+3)*16,.9+hash(i+5)*.9,cols[i%5]);for(let i=0;i<14;i++)ell(g,-320+i*49,0,42,18+hash(i)*14,i%2?'#8c5a32':'#6f6a3c')});
    C.land_yurt=land(g=>{yurt(g,-230,-20,.72);yurt(g,110,0,1.45);for(let x=-340;x<-100;x+=34){g.fillStyle='#6d3c34';g.fillRect(x,-42,7,42);g.fillRect(x-14,-32,34,5)}});
    C.land_forge=land(g=>{
      poly(g,[[-230,0],[-230,-190],[230,-190],[230,0]],'#5b4150','#2c1a30',4);
      for(let r=0;r<6;r++)for(let c=0;c<8;c++){g.strokeStyle='#3b2538';g.lineWidth=2;g.strokeRect(-230+c*58-(r%2)*29,-190+r*32,58,32)}
      poly(g,[[-280,-180],[0,-300],[280,-180]],'#8a3540','#3b1628',5);for(let i=-200;i<=200;i+=80)horn(g,i,-196,26,'#f0b64a');
      poly(g,[[110,-250],[110,-380],[180,-380],[180,-220]],'#4c3346','#2c1a30',4);g.fillStyle='#d9a23c';g.fillRect(100,-390,90,14);
      g.beginPath();g.moveTo(-90,0);g.lineTo(-90,-80);g.arc(0,-80,90,Math.PI,0);g.lineTo(90,0);g.closePath();g.fillStyle='#240c18';g.fill();g.strokeStyle='#d98a3a';g.lineWidth=8;g.stroke();
      const q=g.createRadialGradient(0,-25,5,0,-25,110);q.addColorStop(0,'#fff0a0');q.addColorStop(.35,'#ff8a2a');q.addColorStop(1,'rgba(160,30,20,0)');g.save();g.clip();g.fillStyle=q;g.fillRect(-90,-170,180,170);g.restore();
      poly(g,[[150,-30],[150,-52],[270,-52],[300,-44],[250,-32],[235,-30],[245,0],[175,0],[185,-30]],'#38283c','#e0a860',3);
    });
    C.land_cave=land(g=>{
      poly(g,[[-350,0],[-310,-150],[-220,-190],[-170,-330],[-60,-370],[40,-330],[110,-390],[200,-280],[270,-240],[350,0]],vgrad(g,-390,0,[[0,'#b07a78'],[1,'#4f3250']]),'#35203c',5);
      for(const[a,b,c]of[[[-170,-330],[-100,-240],[-150,-120]],[[110,-390],[150,-260],[260,-150]],[[-60,-370],[-20,-290],[60,-260]]])poly(g,[a,b,c],'rgba(60,30,60,.35)');
      poly(g,[[-135,0],[-125,-130],[-60,-215],[30,-230],[110,-170],[140,0]],'#160a20','#6a4058',8);
      for(let i=-100;i<=90;i+=38)poly(g,[[i,-185+Math.abs(i)*.35],[i+10,-135+Math.abs(i)*.3],[i+22,-188+Math.abs(i+22)*.35]],'#7a5266');
      for(const[x,r]of[[-250,46],[-180,30],[210,40],[285,26]])ell(g,x,-r*.5,r,r*.7,'#6c465c');
    });
    C.land_gate=land(g=>{
      const stone=vgrad(g,-400,0,[[0,'#9a7488'],[1,'#4a2d4c']]);
      for(const d of[-1,1]){poly(g,[[d*150,0],[d*160,-300],[d*250,-300],[d*265,0]],stone,'#2c1735',5);poly(g,[[d*140,-300],[d*140,-335],[d*270,-335],[d*270,-300]],'#6e4a6a','#2c1735',5);poly(g,[[d*165,-335],[d*205,-405],[d*245,-335]],'#b0593e','#2c1735',4);
        g.fillStyle='#168a88';poly(g,[[d*180,-270],[d*230,-270],[d*230,-130],[d*205,-150],[d*180,-130]],'#178c8a','#ffd46a',4);horn(g,d*205,-215,34,'#ffd46a');poly(g,[[d*265,0],[d*270,-180],[d*350,-170],[d*360,0]],stone,'#2c1735',4)}
      g.beginPath();g.moveTo(-155,-240);g.quadraticCurveTo(0,-420,155,-240);g.lineTo(155,-200);g.quadraticCurveTo(0,-345,-155,-200);g.closePath();g.fillStyle=stone;g.fill();g.strokeStyle='#2c1735';g.lineWidth=5;g.stroke();horn(g,0,-300,44,'#ffd46a');
    });
  }

  const PAL=[ // оттенок земли по участкам пути: перед каждым боссом свой
    [0,'rgba(90,150,60,.10)'],[1900,'rgba(60,150,80,.20)'],[3900,'rgba(255,190,70,.14)'],[5900,'rgba(190,50,30,.26)'],[7900,'rgba(80,80,150,.30)'],[10100,'rgba(70,20,110,.36)']];
  function buildGround(){
    // бесшовная плитка земли 960×520 (мировые y от HZ)
    C.ground=paint(960,520,g=>{
      g.fillStyle=vgrad(g,0,520,[[0,'#d3a152'],[.12,'#b98a42'],[.45,'#97703a'],[.75,'#71502f'],[1,'#3c2430']]);g.fillRect(0,0,960,520);
      const wrap=(x,fn)=>{fn(x);if(x<80)fn(x+960);if(x>880)fn(x-960)};
      for(let i=0;i<70;i++){const y=20+hash(i+5)*440,r=26+hash(i+9)*60;wrap(hash(i)*960,x=>ell(g,x,y,r,r*.28,i%2?'rgba(255,214,120,.13)':'rgba(92,96,36,.20)'))}
      g.lineCap='round';
      for(let i=0;i<520;i++){const y=8+hash(i+11)*500,k=.5+y/520;wrap(hash(i+3)*960,x=>{g.strokeStyle=['#7d7a30','#d9ab4c','#a5853a','#e9c466'][i%4];g.lineWidth=1.6*k;g.beginPath();for(let d=-1;d<=1;d++){g.moveTo(x+d*2,y);g.quadraticCurveTo(x+d*4,y-7*k,x+d*8*k,y-(11-Math.abs(d)*3)*k)}g.stroke()})}
      for(let i=0;i<110;i++){const y=14+hash(i+71)*490,r=1.6+hash(i+33)*4;wrap(hash(i+57)*960,x=>{ell(g,x,y+r*.4,r*1.5,r*.8,'rgba(50,24,30,.35)');ell(g,x,y,r*1.3,r*.75,'#b7977a')})}
      for(let i=0;i<60;i++){const y=20+hash(i+201)*470,col=['#fff0c8','#ff7a62','#8ed4ff','#ffd23c'][i%4];wrap(hash(i+101)*960,x=>{for(let p=0;p<5;p++)ell(g,x+cos(p*1.26)*3.4,y+sin(p*1.26)*2,2.4,1.7,col);ell(g,x,y,1.8,1.3,'#8a4a20')})}
    });
    C.arena=paint(1100,400,g=>{
      g.translate(550,195);g.scale(1,.34);
      const disc=(r,c)=>{g.beginPath();g.arc(0,0,r,0,TAU);g.fillStyle=c;g.fill()};
      g.save();g.translate(0,34);disc(540,'rgba(45,22,40,.45)');g.restore();
      disc(530,'#8d6f70');disc(505,'#b99a82');disc(455,'#8a6f74');disc(440,'#a98d80');disc(300,'#c2a283');disc(284,'#8f7276');disc(120,'#a98d80');
      g.strokeStyle='rgba(60,34,52,.55)';g.lineWidth=5;
      for(const[a,b,n]of[[455,530,40],[300,440,26],[120,284,16]])for(let i=0;i<n;i++){const q=i/n*TAU;g.beginPath();g.moveTo(cos(q)*a,sin(q)*a);g.lineTo(cos(q)*b,sin(q)*b);g.stroke()}
      for(let i=0;i<12;i++){g.save();g.rotate(i*TAU/12);horn(g,0,-372,86,'#f3c862');g.restore()}
      for(let i=0;i<4;i++){g.save();g.rotate(i*TAU/4);horn(g,0,-66,84,'#2f9e94');g.restore()}
    });
    // дальняя растительность у горизонта
    C.edge=paint(960,200,g=>{
      for(let i=0;i<9;i++){const x=50+i*104+hash(i)*30;tree(g,x,190-hash(i+4)*10,.55+hash(i+8)*.55,['#8e7a2e','#4c7a52','#b8722f','#6b7436'][i%4])}
      for(let i=0;i<34;i++){const x=20+hash(i+61)*920;ell(g,x,192,20+hash(i)*22,11+hash(i+2)*10,['#7c7030','#a5742f','#55683a'][i%3]);ell(g,x-5,188,12,7,'rgba(255,215,110,.4)')}
    });
  }
  function prepare(){
    C.gold=glowSprite('255,206,90');C.white=glowSprite('255,250,230');C.red=glowSprite('255,70,60');C.green=glowSprite('110,255,120');C.teal=glowSprite('70,230,220');C.violet=glowSprite('170,90,255');C.blue=glowSprite('80,160,255');
    C.upper=IMG.upper;
    C.legL=makeLeg(IMG.legL,532);C.legR=makeLeg(IMG.legR,535);
    C.atk=cut(IMG.atk,[[370,574,140,46]]);C.win=cut(IMG.win,[[220,0,135,30]]);C.hit=IMG.hit;
    C.flashAtk=silhouette(C.atk,'#fff');C.flashHit=silhouette(C.hit,'#fff6e8');C.flashUpper=silhouette(C.upper,'#fff');C.ghost=silhouette(C.upper,'#46e0d4');
    for(const k of['zhez','mystan','shoyin','dau','aidahar']){C[k]=IMG[k];C[k+'W']=silhouette(IMG[k],'#fff3df')}
    buildBg();buildHills();buildGround();buildLands();
  }
  function init(canvas){
    cv=canvas;ctx=cv.getContext('2d');
    if(!cv.style.width){cv.style.position='fixed';cv.style.left=cv.style.top='0'}
    prepare();resize();addEventListener('resize',resize);
    const vig=document.createElement('div');
    vig.style.cssText='position:fixed;inset:0;pointer-events:none;background:radial-gradient(ellipse 75% 75% at 50% 48%,#280a3c00 55%,#280a3c70 100%)';
    cv.after(vig);
    motes=[];for(let i=0;i<40;i++)motes.push({x:hash(i),y:hash(i+100),z:.4+hash(i+200),leaf:i%4===0,p:hash(i+300)*TAU});
  }
  function resize(){
    W=innerWidth;H=innerHeight;dpr=Math.min(2,window.devicePixelRatio||1,Math.max(1,Math.sqrt(3.2e6/(W*H))));
    cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);cv.style.width=W+'px';cv.style.height=H+'px';cam.init=false;scaled.clear();gc=null;
  }

  /* ---------- эффекты ---------- */
  function emit(n,o){for(let i=0;i<n;i++){if(parts.length>500)parts.shift();parts.push({...o(i),age:0})}}
  function dust(x,y,n,v){emit(n,()=>({k:'dust',x:x+R(-20,20),y:y-R(0,8),vx:R(-v,v),vy:R(-v*.35,-10),g:50,life:R(.35,.75),r:R(8,18)}))}
  function sparks(x,y,n,col,v,g){emit(n,()=>{const a=R(0,TAU),s=R(v*.25,v);return{k:'spark',x,y,vx:cos(a)*s,vy:sin(a)*s,g:g==null?700:g,life:R(.25,.65),r:R(3,7),col}})}
  const ring=(x,y,col,r,life,flat)=>emit(1,()=>({k:'ring',x,y,vx:0,vy:0,g:0,life,r,col,flat:flat||.75}));
  const flash=(x,y,r,life)=>emit(1,()=>({k:'flash',x,y,vx:0,vy:0,g:0,life,r}));
  const star=(x,y,r,col)=>emit(1,()=>({k:'star',x,y,vx:0,vy:0,g:0,life:.2,r,col,rot:R(0,TAU)}));
  function fx(type,x,y,z){
    const q=y-(z||0);
    switch(type){
      case'dust':dust(x,q,6,90);break;
      case'land':dust(x,q,13,190);ring(x,q,'255,228,170',80,.35,.4);break;
      case'slash':sparks(x,q,5,'#cffcff',220,100);break;
      case'hit':sparks(x,q,18,'#ffd75a',620,500);sparks(x,q,6,'#fff',420,0);star(x,q,62,'#fff6c0');flash(x,q,90,.16);break;
      case'crit':sparks(x,q,32,'#ffb53c',860,500);sparks(x,q,14,'#fff',640,0);star(x,q,120,'#fff');ring(x,q,'255,230,160',160,.4);flash(x,q,190,.22);flashA=.16;break;
      case'spark':sparks(x,q,14,'#8ff3ff',440,300);ring(x,q,'140,240,255',60,.25);break;
      case'heal':ring(x,y,'120,255,190',100,.6,.4);flash(x,q,120,.3);emit(20,()=>({k:'plus',x:x+R(-45,45),y:q+R(-50,60),vx:R(-15,15),vy:R(-150,-55),g:0,life:R(.6,1.2),r:R(5,10),col:Math.random()<.5?'#7dffb5':'#ffe27a'}));break;
      case'hurt':sparks(x,q,18,'#ff5a4a',420);ring(x,q,'255,80,70',90,.3);star(x,q,80,'#ff8a70');flashA=.1;break;
      case'explode':sparks(x,q,18,'#ff9a3a',520,500);dust(x,q,8,170);flash(x,q,110,.22);ring(x,q,'255,180,90',95,.35,.5);break;
      case'bolt':sparks(x,q,30,'#bfe9ff',700,300);ring(x,q,'160,220,255',220,.45,.5);flashA=.28;break;
      case'die':emit(14,()=>({k:'dust',x:x+R(-30,30),y:q+R(-30,30),vx:R(-90,90),vy:R(-160,-20),g:-30,life:R(.5,1),r:R(12,24),col:'#6b3a86'}));sparks(x,q,16,'#d79bff',420,200);flash(x,q,110,.25);break;
      case'pickup':ring(x,q,'255,240,170',55,.35);sparks(x,q,9,'#fff2a0',230,-100);break;
    }
  }
  function shake(n){shakeAmp=Math.max(shakeAmp,Math.min(18,n))}
  function drawFx(dt){
    for(let i=parts.length-1;i>=0;i--){
      const p=parts[i];p.age+=dt;if(p.age>=p.life){parts.splice(i,1);continue}
      p.vy+=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;const q=p.age/p.life,a=1-q;
      if(p.k==='dust'){p.vx*=1-3*dt;ctx.globalAlpha=a*.55;ell(ctx,p.x,p.y,p.r*(.6+q),p.r*(.45+q*.7),p.col||'#f4cf98')}
      else if(p.k==='spark'){ctx.globalAlpha=a;ctx.strokeStyle=p.col;ctx.lineWidth=p.r*a+1;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-p.vx*.035,p.y-p.vy*.035);ctx.stroke()}
      else if(p.k==='plus'){ctx.globalAlpha=a;ctx.fillStyle=p.col;ctx.fillRect(p.x-p.r,p.y-p.r*.3,p.r*2,p.r*.6);ctx.fillRect(p.x-p.r*.3,p.y-p.r,p.r*.6,p.r*2)}
      else if(p.k==='ring'){ctx.globalAlpha=1;ctx.strokeStyle=`rgba(${p.col},${a})`;ctx.lineWidth=10*a+1;ctx.beginPath();ctx.ellipse(p.x,p.y,p.r*(.2+q),p.r*(.2+q)*p.flat,0,0,TAU);ctx.stroke()}
      else if(p.k==='star'){ctx.globalAlpha=a;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rot);const r=p.r*(.5+q*.8),pts=[];for(let j=0;j<12;j++){const d=j%2?r*.16:r*(j%4?1:.6);pts.push([cos(j/12*TAU)*d,sin(j/12*TAU)*d])}poly(ctx,pts,p.col);ctx.restore()}
      else if(p.k==='shard'){ctx.globalAlpha=Math.min(1,a*1.6);ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.vx*p.age*.02);if(p.img){if(p.flip)ctx.scale(-1,1);ctx.drawImage(p.img,p.sx,p.sy,p.sw,p.sh,-p.w/2,-p.hh/2,p.w,p.hh)}else poly(ctx,[[-p.r,0],[p.r*.3,-p.r],[p.r,p.r*.7]],'rgba(130,245,240,.55)','#e8ffff',2);ctx.restore()}
      else{ctx.globalCompositeOperation='lighter';glow('white',p.x,p.y,p.r*(.6+q*.6),a);ctx.globalCompositeOperation='source-over'}
      ctx.globalAlpha=1;
    }
  }

  /* ---------- камера ---------- */
  const bossW=b=>{const i=IMG[b.key];return b.height*i.width/i.height};
  function camera(G,dt){
    const h=G.hero,b=G.boss,portrait=H>W*1.15,short=H<520;
    // базовый масштаб: герой (~190) не меньше 14% высоты экрана
    const base=Math.max(portrait?W/600:Math.min(W/1150,H/(short?630:740)),H*.14/190);
    let tx,tgy,ts=base;
    const gyRun=H*(portrait?.62:short?.66:.655);
    if(!h){tgy=gyRun;tx=520+sin(T*.07)*160}
    else if(G.mode==='quiz'&&b){
      const pn=document.querySelector('.answers'),pr=pn&&pn.parentNode.parentNode.getBoundingClientRect();
      if(pr&&pr.height>60&&pr.top>H*.2)panelTop=pr.top/H; // панель меряется, чтобы бой был виден над ней
      const bw=bossW(b),left=Math.min(h.x-90,b.x-bw/2),right=Math.max(h.x+90,b.x+bw/2),floor=H*panelTop-(short?8:22),top=short?40:portrait?92:80;
      const low=Math.max(h.y,b.y)+14,tall=b.height+low-Math.min(b.y,h.y-20)+10;
      ts=Math.min(W/(right-left+40),(floor-top)/tall,1.2);
      tx=(left+right)/2;tgy=floor-low*ts;
    }else{
      cam.lead=lerp(cam.lead,h.dir*Math.min(150,W/base*.13),1-Math.exp(-dt*2.2));
      tx=h.x+cam.lead;tgy=gyRun;
      const A=G.level&&G.level.arena;
      if(A&&b&&!b.dead){
        const span=Math.abs(b.x-h.x)+bossW(b)/2+240;
        ts=Math.max(Math.min(base,W/span),H*(portrait?.105:.137)/190);
        const half=W/ts/2,mid=(h.x-120+b.x+bossW(b)/2)/2;
        tx=clamp(mid,h.x-half+160,h.x+half-160); // герой всегда в кадре
      }else{const half=W/ts/2;tx=clamp(tx,Math.min(half-140,h.x),(G.level?G.level.length:10800)+100-half)}
      const need=b&&A&&!b.dead?b.height+(short?44:70):0;
      if(need)ts=Math.max(Math.min(ts,(tgy-10)/need),H*(portrait?.105:.137)/190);
    }
    if(!cam.init||Math.abs(tx-cam.x)>1500){cam.x=tx;cam.gy=tgy;cam.s=ts;cam.init=true}
    else{const k=1-Math.exp(-dt*6),z=1-Math.exp(-dt*3);cam.x=lerp(cam.x,tx,k);cam.gy=lerp(cam.gy,tgy,z*1.6);cam.s=lerp(cam.s,ts,z)}
  }

  /* ---------- фон ---------- */
  // слой кешируется под текущий масштаб экрана и копируется пиксель в пиксель: так в разы дешевле
  const scaled=new Map();
  function layer(img,par,y,sc,mirror){
    let c=scaled.get(img);
    const want=sc*dpr;
    if(!c||Math.abs(c.k/want-1)>.04){
      const k=want,cw=Math.round(img.width*k),ch=Math.round(img.height*k);
      c={k,n:paint(cw,ch,g=>g.drawImage(img,0,0,cw,ch))};
      if(mirror)c.m=paint(cw,ch,g=>{g.translate(cw,0);g.scale(-1,1);g.drawImage(c.n,0,0)});
      scaled.set(img,c);
    }
    const r=want/c.k,w=Math.round(c.n.width*r),h=Math.round(c.n.height*r),o=cam.x*par*cam.s*dpr,py=Math.round(y*dpr);
    let i=Math.floor(o/w);
    ctx.setTransform(1,0,0,1,0,0);
    for(let x=Math.round(i*w-o);x<cv.width;x+=w,i++)ctx.drawImage(mirror&&(i&1)?c.m:c.n,x,py,w,h);
    ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  function background(){
    const gy=cam.gy+HZ*cam.s+6; // горизонт на экране
    const sc=Math.max((gy+40)/470,W/1672*.75);
    layer(C.bg,.05,gy-470*sc,sc,true);
    for(let i=0;i<6;i++){const w=W+500,x=((hash(i)*w+T*(6+i*1.7)-cam.x*.03)%w+w)%w-250,y=H*.03+hash(i+7)*gy*.4;glow('white',x,y,90+hash(i+2)*120,.17,16+hash(i)*14);glow('gold',x+40,y+10,80,.18,10)}
    const k=clamp(Math.round(cam.s*1.1*12)/12,.4,1.1);
    layer(C.far,.16,gy-175*k,k);
    for(let i=-1;i<9;i++){const x=(i*1150+500-cam.x*.3)*cam.s+W*.3;if(x>-200&&x<W+200){ctx.save();ctx.translate(x,gy-44*k);yurt(ctx,0,0,.3*k*(i&1?1:.75));ctx.restore()}}
    layer(C.near,.42,gy-110*k,k);
  }
  function grassRow(x0,x1,step,base,hmin,hvar,cols,sway,seed){
    ctx.lineCap='round';
    for(let c=0;c<cols.length;c++){
      ctx.strokeStyle=cols[c];ctx.lineWidth=3.2-c*.5;ctx.beginPath();
      for(let i=Math.floor(x0/step);i*step<x1;i++){
        if(((i%cols.length)+cols.length)%cols.length!==c)continue;
        const x=i*step+hash(i+seed)*step,hh=hmin+hash(i*3+seed)*hvar,w=sin(T*1.8+x*.012)*sway+sin(T*3.1+x*.04)*sway*.35;
        for(let k=-1;k<=1;k++){ctx.moveTo(x+k*4,base);ctx.quadraticCurveTo(x+k*7,base-hh*.6,x+k*13+w,base-hh*(1-Math.abs(k)*.25))}
      }
      ctx.stroke();
    }
  }
  // плитка земли кешируется под экранный масштаб и копируется пиксель в пиксель
  let gc=null;
  function groundTiles(){
    const m=ctx.getTransform(),k=m.a;
    if(!gc||Math.abs(gc.k/k-1)>.03)gc={k,img:paint(Math.ceil(960*k),Math.ceil(520*k),g=>{g.drawImage(C.ground,0,0,g.canvas.width,g.canvas.height)})};
    const r=k/gc.k,w=gc.img.width*r,y=Math.round(m.f+HZ*k),x=((m.e%w)-w)%w;
    ctx.save();ctx.setTransform(1,0,0,1,0,0);
    for(let px=x;px<cv.width;px+=w){const a=Math.round(px);ctx.drawImage(gc.img,a,y,Math.round(px+w)-a,Math.round(gc.img.height*r))}
    ctx.restore();
  }
  function ground(x0,x1,bottom,bosses){
    groundTiles();
    if(bottom>HZ+518){ctx.fillStyle='#3c2430';ctx.fillRect(x0,HZ+518,x1-x0,bottom-HZ-518)}
    // цвет участка
    const q=ctx.createLinearGradient(x0,0,x1,0),at=x=>{let i=1;while(i<PAL.length-1&&x>PAL[i][0]-500)i++;return PAL[i][1]};
    q.addColorStop(0,at(x0));
    for(const[px]of PAL){const m=px+400;if(m>x0&&m<x1){const u=(m-x0)/(x1-x0);q.addColorStop(Math.max(0,u-.12),at(m-1));q.addColorStop(Math.min(1,u+.12),at(m+200))}}
    q.addColorStop(1,at(x1));ctx.fillStyle=q;ctx.fillRect(x0,HZ,x1-x0,bottom-HZ);
    // извилистая тропа
    const a=Math.floor((x0-120)/40)*40;
    ctx.beginPath();for(let x=a;x<x1+160;x+=40)x===a?ctx.moveTo(x,pathY(x)):ctx.lineTo(x,pathY(x));
    ctx.lineJoin=ctx.lineCap='round';
    for(const[w,c]of[[176,'rgba(70,40,30,.28)'],[156,'#a8754a'],[132,'#d3a468'],[70,'rgba(240,200,135,.55)']]){ctx.lineWidth=w;ctx.strokeStyle=c;ctx.stroke()}
    for(let i=Math.floor((x0-40)/34);i*34<x1+40;i++){const x=i*34+hash(i)*20,py=pathY(x);
      const y=py+(hash(i+7)-.5)*108,r=2.5+hash(i+3)*5;ell(ctx,x,y+r*.35,r*1.7,r*.8,'rgba(90,52,36,.4)');ell(ctx,x,y,r*1.4,r*.62,'#eccd98');
      for(const d of[-1,1]){const ey=py+d*(74+hash(i+d*9)*8),er=6+hash(i*3+d)*7;ell(ctx,x+d*9,ey,er*1.5,er*.55,d<0?'#8f7a34':'#a98a38')}}
    for(let i=Math.floor(x0/420);i*420<x1+100;i++){const x=i*420+210;ctx.save();ctx.translate(x,pathY(x));ctx.scale(1,.42);ctx.globalAlpha=.5;horn(ctx,0,0,62,'#8a4a32');ctx.restore()}
    // каменные арены
    for(const b of bosses){const cx=b.x-140;if(cx+560<x0||cx-560>x1)continue;ctx.globalAlpha=.93;ctx.drawImage(C.arena,cx-550,-205,1100,400);ctx.globalAlpha=1}
  }

  /* ---------- пейзаж и предметы ---------- */
  function sprite(key,w,h,ox,oy,fn){let c=sprites.get(key);if(!c){c={img:paint(w*2,h*2,g=>{g.scale(2,2);g.translate(ox,oy);fn(g)}),w,h,ox,oy};sprites.set(key,c)}return c}
  const put=(c,x,y)=>ctx.drawImage(c.img,x-c.ox,y-c.oy,c.w,c.h);
  const shadow=(x,y,rx,a)=>ell(ctx,x,y,rx,rx*.3,`rgba(40,14,34,${a||.4})`);
  function prop(p){
    const r=Math.round(p.r),v=Math.floor((p.v||0)*4);
    if(p.type==='rock'){shadow(p.x+6,p.y+6,r*1.35);put(sprite('rock'+r+v,r*3.2,r*2.6,r*1.6,r*2,g=>{
      const j=i=>.85+hash(v*11+i)*.3;
      poly(g,[[-r*1.1,4],[-r*.95,-r*.8*j(1)],[-r*.3,-r*1.45*j(2)],[r*.45,-r*1.3*j(3)],[r*1.1,-r*.6*j(4)],[r*1.15,4],[r*.4,r*.35],[-r*.5,r*.32]],vgrad(g,-r*1.5,r*.3,[[0,'#d8b8a4'],[.5,'#9b7480'],[1,'#553a58']]),'#35203a',3);
      poly(g,[[-r*.3,-r*1.45*j(2)],[r*.45,-r*1.3*j(3)],[r*.1,-r*.6]],'rgba(255,235,200,.35)');poly(g,[[r*.45,-r*1.3*j(3)],[r*1.1,-r*.6*j(4)],[r*1.15,4],[r*.4,r*.35],[r*.1,-r*.6]],'rgba(60,30,60,.3)');
      horn(g,-r*.3,-r*.45,r*.55,'rgba(70,235,215,.75)');
      g.strokeStyle='#8d7f34';g.lineWidth=2.5;for(let i=-4;i<=4;i++){g.beginPath();g.moveTo(i*r*.27,r*.3);g.lineTo(i*r*.31,r*.3-7-hash(i+v)*9);g.stroke()}}),p.x,p.y)}
    else if(p.type==='stump'){shadow(p.x+5,p.y+5,r*1.3);put(sprite('stump'+r,r*3.4,r*2.6,r*1.7,r*1.9,g=>{
      poly(g,[[-r,-r*.9],[r,-r*.9],[r*.95,-r*.1],[r*1.4,r*.3],[r*.5,r*.15],[0,r*.45],[-r*.5,r*.15],[-r*1.4,r*.3],[-r*.95,-r*.1]],vgrad(g,-r,r*.4,[[0,'#8d5a3a'],[1,'#4c2a2c']]),'#2e1620',3);
      for(let i=-2;i<=2;i++){g.strokeStyle='#4a2726';g.lineWidth=2.5;g.beginPath();g.moveTo(i*r*.36,-r*.8);g.lineTo(i*r*.4+3,0);g.stroke()}
      ell(g,0,-r*.9,r,r*.42,'#e0ab68');for(const k of[.7,.42,.18]){g.strokeStyle='#96603a';g.lineWidth=2;g.beginPath();g.ellipse(0,-r*.9,r*k,r*.42*k,0,0,TAU);g.stroke()}
      g.strokeStyle='#2e1620';g.lineWidth=3;g.beginPath();g.ellipse(0,-r*.9,r,r*.42,0,0,TAU);g.stroke()}),p.x,p.y)}
    else if(p.type==='bush'){const sw=sin(T*1.6+p.x*.01)*3;shadow(p.x,p.y+2,36,.25);
      const c=sprite('bush'+v,110,70,55,62,g=>{const cols=[['#55703a','#8da242'],['#80662c','#d0a03c'],['#8d4a30','#d9783a'],['#3f6a4c','#6ea060']][v];
        for(let i=0;i<34;i++){const a=hash(i+v*9)*TAU,d=Math.sqrt(hash(i*3+v)),x=cos(a)*d*38,y=-20+sin(a)*d*22;ell(g,x,y,8+hash(i)*7,6+hash(i+1)*5,cols[y<-22&&i%2?1:0])}
        for(let i=0;i<6;i++)ell(g,hash(i+v)*60-30,-18-hash(i+40)*22,2.6,2.6,'#ffdd7a')});
      ctx.save();ctx.translate(p.x,p.y);ctx.transform(1,0,-sw/50,1,0,0);put(c,0,0);ctx.restore()}
    else if(p.type==='banner'){shadow(p.x,p.y+3,26,.35);
      ctx.strokeStyle='#4a2630';ctx.lineWidth=9;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x,p.y-230);ctx.stroke();
      const w=i=>sin(T*3-i*.9+p.x)*i*2.2,pt=[];for(let i=0;i<=6;i++)pt.push([p.x+i*16,p.y-222+w(i)]);for(let i=6;i>=0;i--)pt.push([p.x+i*16,p.y-150+w(i)-(i===6?22:0)]);
      poly(ctx,pt,'#19928c','#ffd46a',4);horn(ctx,p.x+44,p.y-186+w(3),38,'#ffd46a');ell(ctx,p.x,p.y-236,9,9,'#ffd46a')}
  }
  function torch(x,y){
    shadow(x,y+3,26,.4);poly(ctx,[[x-13,y+6],[x-9,y-76],[x+9,y-76],[x+13,y+6]],'#7a586c','#2e1838',3);poly(ctx,[[x-17,y-72],[x+17,y-72],[x+12,y-84],[x-12,y-84]],'#d69a44','#2e1838',3);
    const f=sin(T*13+x+y)*4;ctx.globalCompositeOperation='lighter';glow('gold',x,y-102,66+f*2,.65);ctx.globalCompositeOperation='source-over';
    poly(ctx,[[x-12,y-84],[x-8,y-104],[x+f,y-128-f],[x+8,y-101],[x+12,y-84]],'#ff8a2e');poly(ctx,[[x-6,y-84],[x+f*.5,y-110],[x+6,y-84]],'#ffe27a');
    if(Math.random()<.04)sparks(x,y-115,1,'#ffb545',40,-200);
  }

  /* ---------- враги ---------- */
  const OUT='#1d0c26';
  let tint=false;const c=col=>tint?'#fff':col; // белая вспышка при попадании
  const blob=(x,y,rx,ry,col,rot,line)=>{ctx.beginPath();ctx.ellipse(x,y,rx,ry,rot||0,0,TAU);ctx.fillStyle=c(col);ctx.fill();if(line!==0){ctx.strokeStyle=OUT;ctx.lineWidth=line||3;ctx.stroke()}};
  const limb=(x0,y0,x1,y1,x2,y2,w,col)=>{ctx.lineCap=ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(x0,y0);ctx.quadraticCurveTo(x1,y1,x2,y2);ctx.strokeStyle=OUT;ctx.lineWidth=w+6;ctx.stroke();ctx.strokeStyle=c(col);ctx.lineWidth=w;ctx.stroke()};
  const tri=(pts,col)=>poly(ctx,pts,c(col),OUT,3);
  const eye=(x,y,r,col)=>{ctx.globalCompositeOperation='lighter';glow('gold',x,y,r*3.4,.6);ctx.globalCompositeOperation='source-over';ell(ctx,x,y,r,r*.85,col||'#ffe876');ell(ctx,x+r*.35,y,r*.35,r*.6,'#7c0f22')};
  const ease=q=>1-(1-q)*(1-q);
  function imp(e,st){
    const{walk,wind,hit}=st,bob=walk?-Math.abs(sin(walk))*9:sin(T*5+e.home)*3;
    for(const k of[-1,1]){const s=walk?sin(walk+k*1.57)*13:0;limb(k*12,-34+bob,k*18+s*.4,-18,k*13+s,-4-Math.max(0,s*.5),9,'#4a1f6a');blob(k*13+s+5,-4-Math.max(0,s*.5),11,6,'#2a1140')}
    limb(-24,-40+bob,-54,-28+sin(T*7)*8,-48,-62+sin(T*7+1)*10,6,'#6a2c92');tri([[-48,-72+sin(T*7+1)*10],[-38,-60+sin(T*7+1)*10],[-58,-58+sin(T*7+1)*10]],'#f2c35a');
    blob(0,-48+bob,30,31,'#7b35a8',0,3.5);blob(5,-38+bob,18,16,'#c98be0',0,0);
    for(const k of[-1,1]){tri([[k*12,-72+bob],[k*30,-106+bob],[k*27,-68+bob]],'#f2c35a');tri([[k*24,-58+bob],[k*50,-70+bob+sin(T*6)*3],[k*28,-44+bob]],'#8d42b8')}
    for(const k of[-1,1])eye(8+k*11,-58+bob,7);
    tri([[-4,-42+bob],[24,-44+bob],[18,-30+bob-wind*4],[10,-37+bob],[3,-30+bob]],'#fff0d8');
    const ax=hit?58:wind?-22-wind*10:30,ay=hit?-46:wind?-92:-30;
    limb(18,-44+bob,30,-30,ax,ay+bob,9,'#8d42b8');for(let i=-1;i<=1;i++)tri([[ax,ay+bob-4+i*5],[ax+17,ay+bob+i*9],[ax,ay+bob+4+i*5]],'#ffe6b0');
  }
  function wolf(e,st){
    const{walk,wind,hit}=st,crouch=wind*16,br=sin(T*4+e.home)*2;
    const leg=(x,ph,far)=>{let fx=x,fy=-3;if(hit){fx=x+(x>0?30:-30);fy=-16}else if(walk){fx=x+cos(walk+ph)*24;fy=-3-Math.max(0,sin(walk+ph))*18}limb(x,-50+crouch,x+(x<0?-14:8),-28+crouch*.6,fx,fy,far?9:12,far?'#4b4658':'#756c80');blob(fx+5,fy,9,5,far?'#3a3448':'#d8cfc8')};
    leg(-34,2.6,1);leg(30,.5,1);
    const tw=sin(T*(wind?14:6))*9;tri([[-46,-58+crouch],[-84,-74+tw+crouch],[-102,-60+tw],[-80,-52+tw],[-44,-40+crouch]],'#8b8194');
    blob(-6,-52+crouch+br*.3,52,27,'#8b8194',hit?-.1:wind*.16);blob(2,-42+crouch,34,13,'#e2d8cf',0,0);
    tri([[-30,-74+crouch],[-20,-90+crouch+br],[-8,-76+crouch],[4,-92+crouch+br],[12,-76+crouch],[28,-88+crouch],[30,-64+crouch]],'#5d546c');
    leg(-28,0,0);leg(36,3.6,0);
    const hx=44+(hit?14:-wind*8),hy=-68+crouch*1.5+br;
    tri([[hx-14,hy-14],[hx-12,hy-44],[hx+4,hy-18]],'#756c80');tri([[hx+2,hy-18],[hx+16,hy-42],[hx+18,hy-12]],'#756c80');
    blob(hx,hy,24,21,'#958a9e');
    const jaw=hit?13:wind*8;
    tri([[hx+10,hy-8],[hx+46,hy+1],[hx+44,hy+8],[hx+12,hy+8]],'#a69bad');tri([[hx+8,hy+8],[hx+40,hy+9+jaw],[hx+12,hy+18+jaw*.5]],'#d8cfc8');
    if(jaw>3){tri([[hx+32,hy+8],[hx+36,hy+16],[hx+40,hy+8]],'#fff');}
    blob(hx+45,hy+2,5,4,'#241228',0,0);eye(hx+10,hy-7,5.5,wind?'#ff5a3a':'#ffe876');
  }
  function brute(e,st){
    const{walk,wind,hit,t}=st,bob=walk?-Math.abs(sin(walk*.6))*8:sin(T*2.2+e.home)*3,lean=wind*-.14+(hit?.3:0);
    for(const k of[-1,1]){const s=walk?sin(walk*.6+k*1.57)*17:k*5,up=walk?Math.max(0,cos(walk*.6+k*1.57))*10:0;limb(k*22,-66,k*34+s*.4,-38,k*26+s,-12-up,27,k<0?'#8c4a3c':'#a75a45');blob(k*26+s+7,-10-up,23,12,'#3d2230')}
    ctx.save();ctx.translate(0,-62);ctx.rotate(lean);ctx.translate(0,62+bob);
    const armx=hit?84:wind?-38-wind*12:58,army=hit?-28:wind?-205:-70;
    limb(-40,-130,-70,-100,-52+(walk?sin(walk*.6)*10:0),-62,24,'#8c4a3c');blob(-52,-58,16,16,'#8c4a3c');
    blob(0,-108,56,58,'#b8654a',0,4);blob(10,-92,34,34,'#d9906a',0,0);
    tri([[-52,-84],[50,-84],[40,-52],[22,-66],[6,-46],[-14,-66],[-40,-50]],'#5b3550');
    ctx.fillStyle=c('#e0a844');ctx.fillRect(-52,-88,102,10);horn(ctx,4,-82,16,'#177e7a');
    for(const k of[-1,1])tri([[-20+k*24,-166],[-22+k*52,-196],[-14+k*48,-160]],'#f0dcae');
    blob(6,-158,32,30,'#c2704f',0,4);blob(-20,-168,20,12,'#43233a',-.5,0);
    for(const k of[-1,1])eye(16+k*12,-162,5.5,wind?'#ff5a3a':'#ffe876');
    tri([[2,-178],[18,-168],[34,-177],[34,-171],[18,-163],[2,-171]],'#43233a');
    tri([[-4,-142],[36,-142],[28,-130],[6,-130]],'#5a1a24');for(const x of[2,28])tri([[x,-142],[x+5,-154],[x+9,-141]],'#fff0d8');
    // дубина
    const hx=armx,hy=army,ang=hit?1.35:wind?-.75:.35+sin(T*2)*.04;
    ctx.save();ctx.translate(hx,hy);ctx.rotate(ang);
    tri([[-7,18],[-11,-52],[-27,-86],[-18,-118],[10,-124],[29,-96],[13,-54],[7,18]],'#8a5636');
    for(const[x,y,d]of[[-24,-92,-1],[-8,-119,0],[24,-102,1]])tri([[x-7,y+5],[x+d*16,y-13],[x+7,y+4]],'#e8d6c0');
    ctx.fillStyle=c('#e0a844');ctx.fillRect(-13,-58,28,8);ctx.restore();
    limb(36,-136,hit?70:wind?52:78,hit?-92:wind?-150:-98,hx,hy,27,'#c2704f');blob(hx,hy,18,17,'#c2704f');
    ctx.restore();
  }
  function shaman(e,st){
    const{walk,wind,hit}=st,fl=sin(T*3+e.home)*5,bob=walk?-Math.abs(sin(walk))*5:fl*.5;
    for(const k of[-1,1]){const s=walk?sin(walk+k*1.57)*9:0;blob(k*13+s,-6,13,7,'#2a1430')}
    ctx.save();ctx.translate(0,bob);
    const sw=sin(T*4+e.home)*3+(walk?sin(walk)*4:0);
    tri([[-22,-100],[22,-100],[40+sw,-10],[24,-20],[12+sw,-4],[0,-18],[-16+sw,-6],[-26,-20],[-42+sw,-8]],'#2f6a5c');
    tri([[-4,-92],[12,-92],[16,-24],[-6,-24]],'#e0b45a');horn(ctx,5,-58,20,'#7a2f4a');
    const tip=hit?[70,-96]:wind?[18,-176]:[44,-128+fl*.4];
    limb(tip[0]-10,-14,tip[0]-4,-70,tip[0],tip[1],7,'#7a4a30');
    limb(14,-92,34,-68,tip[0]-4,(tip[1]-60)*.5,11,'#2f6a5c');blob(tip[0]-4,(tip[1]-60)*.5,8,8,'#c9b08a');
    blob(0,-116,27,29,'#244e48');blob(7,-112,17,19,'#2a1430',0,0);
    tri([[-27,-118],[-14,-156],[4,-142],[-6,-138]],'#244e48');
    for(const k of[-1,1]){tri([[k*14,-138],[k*30,-160],[k*24,-130]],'#d8c3a0');eye(10+k*7,-116,4.5,'#aaff7a')}
    const orb=((e.home|0)%2)?'green':'red';
    ctx.globalCompositeOperation='lighter';glow(orb,tip[0],tip[1],30+wind*46,.95);glow('white',tip[0],tip[1],10+wind*18,.9);ctx.globalCompositeOperation='source-over';
    if(wind)for(let i=0;i<5;i++){const a=T*9+i*1.26,d=54*(1-wind)+12;ell(ctx,tip[0]+cos(a)*d,tip[1]+sin(a)*d*.7,3.5,3.5,orb==='green'?'#c8ff9a':'#ffb080')}
    ctx.restore();
  }
  const DRAW={imp,wolf,brute,shaman}, prevPos=new WeakMap();
  function enemy(e,dt){
    let m=prevPos.get(e);if(!m){m={x:e.x,y:e.y,ph:hash(e.home)*6,walk:0,face:e.dir||-1};prevPos.set(e,m)}
    const dx=e.x-m.x,dy=e.y-m.y,d=Math.hypot(dx,dy);m.x=e.x;m.y=e.y;
    if(e.state==='chase'&&d>.2){m.ph+=d*.085;m.walk=Math.min(1,m.walk+dt*8)}else m.walk=Math.max(0,m.walk-dt*8);
    m.face+=clamp((e.dir||1)-m.face,-dt*12,dt*12);
    const dead=e.state==='dead',wind=e.state==='windup'?ease(clamp(e.t/(e.windup||.6),0,1)):0,hit=e.state==='attack';
    const q=dead?clamp(e.t/.6,0,1):0,face=Math.abs(m.face)<.25?.25*(e.dir||1):m.face;
    const z=e.z||0;
    shadow(e.x,e.y+2,e.r*1.15*(1-clamp(z/300,0,.6)),.4*(1-q));
    ctx.save();ctx.translate(e.x,e.y-z);
    let rot=0,sx=1,sy=1,ox=0;
    if(dead){rot=-(e.dir||1)*ease(Math.min(1,q*2))*1.35;ctx.globalAlpha=1-Math.max(0,q-.35)/.65}
    else if(e.state==='hurt'){const k=1-clamp(e.t/.32,0,1);rot=-(e.dir||1)*.25*k;sy=1-.1*k;sx=1+.1*k}
    else if(wind){ox=sin(T*50)*wind*3;sy=1-.07*wind;sx=1+.07*wind}
    else if(hit){const k=1-clamp(e.t/.3,0,1);ox=(e.dir||1)*k*22;sx=1+.14*k;sy=1-.07*k}
    ctx.translate(ox,0);ctx.rotate(rot);ctx.scale(face*sx*(e.h/({imp:104,wolf:100,brute:184,shaman:146}[e.kind]||110)),sy*(e.h/({imp:104,wolf:100,brute:184,shaman:146}[e.kind]||110)));
    tint=e.flash>.04;
    (DRAW[e.kind]||imp)(e,{walk:m.walk>.3&&!dead?m.ph:0,wind,hit,t:e.t});
    tint=false;
    ctx.restore();ctx.globalAlpha=1;
  }
  function bang(x,y,q){
    const s=1+.25*Math.abs(sin(T*14));
    ctx.save();ctx.translate(x,y);ctx.scale(s,s);
    ctx.globalCompositeOperation='lighter';glow('red',0,0,30+q*16,.85);ctx.globalCompositeOperation='source-over';
    poly(ctx,[[0,-22],[19,0],[0,22],[-19,0]],'#d8262e','#fff0c0',3);ctx.fillStyle='#fff';ctx.fillRect(-3.5,-13,7,16);ctx.fillRect(-3.5,7,7,7);ctx.restore();
  }
  function enemyUi(e){
    if(e.state==='dead')return;
    const y=e.y-(e.z||0)-e.h-16;
    if(e.hp<e.maxHp||e.state!=='idle'){
      const w=Math.max(54,e.r*1.9),p=clamp(e.hp/e.maxHp,0,1);
      ctx.fillStyle='#1c0b22';ctx.fillRect(e.x-w/2-3,y-3,w+6,13);ctx.fillStyle='#5a2036';ctx.fillRect(e.x-w/2,y,w,7);
      ctx.fillStyle=p>.5?'#ff5a46':'#ffb02e';ctx.fillRect(e.x-w/2,y,w*p,7);ctx.fillStyle='#ffffff66';ctx.fillRect(e.x-w/2,y,w*p,2.5);
    }
    if(e.state==='windup')bang(e.x,y-28,e.t/(e.windup||.6));
  }

  /* ---------- зоны, снаряды, предметы ---------- */
  const ZC={claw:'255,60,60',poison:'110,230,70',smash:'255,140,40',rock:'255,110,60',fire:'255,100,30'};
  const oval=(x,y,r,fill,stroke,lw)=>{if(r<=0)return;ctx.beginPath();ctx.ellipse(x,y,r,r*.5,0,0,TAU);if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.stroke()}};
  function zoneGround(z){
    if(z.type==='warn'){
      const q=clamp(z.t/z.delay,0,1),col=ZC[z.kind]||ZC.claw,pulse=.6+.4*sin(T*(8+q*14));
      oval(z.x,z.y,z.r,`rgba(${col},.34)`,`rgba(30,0,25,.65)`,9);
      oval(z.x,z.y,z.r*q,`rgba(${col},${.42+q*.3})`);
      oval(z.x,z.y,z.r,null,`rgba(${col},${.7+pulse*.3})`,3.5);
      oval(z.x,z.y,z.r*q,null,'rgba(255,245,200,.9)',2);
      if(z.kind==='claw'){ctx.strokeStyle=`rgba(255,230,200,${.35+q*.5})`;ctx.lineWidth=4;ctx.lineCap='round';for(let i=-1;i<=1;i++){ctx.beginPath();ctx.moveTo(z.x-26+i*22,z.y-16);ctx.lineTo(z.x+4+i*22,z.y+16);ctx.stroke()}}
      if(z.kind==='rock')shadow(z.x,z.y,z.r*.75*q,.55*q);
    }else if(z.type==='wave'){
      const rad=z.rad||0,a=1-clamp(z.t/z.delay,0,1)*.6;
      oval(z.x,z.y,rad,null,`rgba(90,30,20,${a*.45})`,26);oval(z.x,z.y,rad,null,`rgba(255,160,60,${a})`,13);oval(z.x,z.y,rad,null,`rgba(255,250,210,${a})`,4);
      for(let i=0;i<26;i++){const an=i/26*TAU,x=z.x+cos(an)*rad,y=z.y+sin(an)*rad*.5,h=(14+hash(i)*20)*a;if(y<HZ)continue;poly(ctx,[[x-9,y+2],[x+hash(i+3)*8-4,y-h],[x+9,y+2]],'#c9925a','#5a2c28',2)}
    }else if(z.type==='bolt')oval(z.x,z.y,z.r*Math.min(1,.4+z.t/z.delay),`rgba(120,190,255,${.35*(1-z.t/z.delay)})`,`rgba(210,240,255,${1-z.t/z.delay})`,6);
  }
  function zoneAir(z){
    if(z.type==='warn'&&z.kind==='rock'){
      const q=clamp(z.t/z.delay,0,1),y=z.y-(1-q*q)*560,r=30+z.r*.12;
      ctx.save();ctx.translate(z.x,y-r*.6);ctx.strokeStyle='rgba(255,220,170,.45)';ctx.lineWidth=5;for(let i=-1;i<=1;i++){ctx.beginPath();ctx.moveTo(i*r*.6,-r);ctx.lineTo(i*r*.6,-r-60*q);ctx.stroke()}
      ctx.rotate(q*3+z.x);stone(r);ctx.restore();
    }else if(z.type==='warn'&&z.kind==='fire'){
      const q=clamp(z.t/z.delay,0,1);if(q<.55)return;const k=(q-.55)/.45;
      ctx.globalCompositeOperation='lighter';for(let i=0;i<4;i++){const x=z.x+(i-1.5)*z.r*.4,h=(24+hash(i+z.x)*40)*k+sin(T*20+i)*7;glow('gold',x,z.y-h*.4,18,.6*k,h*.6)}ctx.globalCompositeOperation='source-over';
    }else if(z.type==='bolt'){
      const q=clamp(z.t/z.delay,0,1),a=1-q,top=z.y-900;
      ctx.globalCompositeOperation='lighter';glow('blue',z.x,z.y-40,z.r*1.1,a,z.r*.8);glow('white',z.x,z.y-20,90,a);
      ctx.lineJoin=ctx.lineCap='round';
      for(let b=0;b<3;b++){const pts=[[z.x+(b-1)*90,top]];for(let i=1;i<10;i++)pts.push([z.x+(b-1)*90*(1-i/10)+R(-34,34),top+900*i/10]);pts.push([z.x+(b-1)*(q*70),z.y+(b-1)*12]);
        for(const[w,c2]of[[b===1?24:12,`rgba(90,150,255,${a*.6})`],[b===1?7:3.5,`rgba(235,250,255,${a})`]]){ctx.lineWidth=w;ctx.strokeStyle=c2;ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.stroke()}}
      ctx.globalCompositeOperation='source-over';
    }
  }
  function stone(r){
    poly(ctx,[[-r,-r*.2],[-r*.5,-r*.9],[r*.4,-r],[r,-r*.3],[r*.75,r*.7],[-r*.1,r],[-r*.85,r*.55]],'#8d6a72','#2b1430',4);
    poly(ctx,[[-r*.5,-r*.9],[r*.4,-r],[0,-r*.2]],'#c9a294');poly(ctx,[[r,-r*.3],[r*.75,r*.7],[0,-r*.2]],'#634560');
  }
  const PC={fire:['gold','#fff6c8','#ff9a2c'],foe:['red','#ffe0a0','#ff4a2a'],poison:['green','#e8ffc0','#59c838']};
  function projectile(p){
    const z=p.z||0,y=p.y-z;
    shadow(p.x,p.y,(p.r||20)*.9,clamp(.4-z/900,.12,.4));
    if(p.type==='rock'){ctx.save();ctx.translate(p.x,y);ctx.rotate(p.t*7);stone(p.r||22);ctx.restore();return}
    const col=PC[p.type==='poison'?'poison':p.from==='hero'?'fire':'foe'],r=(p.r||22)*(p.from==='hero'?1.15:1);
    const vx=p.vx||0,vy=(p.vy||0)-((p.vz||0)),d=Math.hypot(vx,vy)||1,ux=vx/d,uy=vy/d;
    ctx.globalCompositeOperation='lighter';
    for(let i=9;i>=0;i--){const k=i*r*.42,w=sin(T*26+i*1.4)*i*1.1;glow(col[0],p.x-ux*k-uy*w,y-uy*k+ux*w,r*(2.1-i*.16),1-i/11)}
    ctx.globalCompositeOperation='source-over';
    ell(ctx,p.x,y,r*.75,r*.75,col[2]);ell(ctx,p.x+ux*4,y+uy*4,r*.45,r*.45,col[1]);
    if(p.from==='hero'){ctx.save();ctx.translate(p.x,y);ctx.rotate(T*14);horn(ctx,0,0,r*1.6,'#fff9dc');ctx.restore()}
    if(Math.random()<.4)sparks(p.x-ux*20,y-uy*20,1,col[2],90,60);
  }
  function pickup(p){
    if(p.t>12&&sin(p.t*18)<0)return;
    const bob=sin(T*4+p.x)*4,y=p.y-(p.z||0)-24+bob,hp=p.type==='hp';
    shadow(p.x,p.y,16,.35);
    ctx.globalCompositeOperation='lighter';glow(hp?'red':'blue',p.x,y,44+sin(T*6+p.x)*5,.85);ctx.globalCompositeOperation='source-over';
    ell(ctx,p.x,y,17,17,hp?'#c81e3a':'#1f66d8');ctx.strokeStyle='#ffe6a0';ctx.lineWidth=3;ctx.beginPath();ctx.arc(p.x,y,17,0,TAU);ctx.stroke();
    if(hp){ctx.fillStyle='#fff';ctx.fillRect(p.x-9,y-3,18,6);ctx.fillRect(p.x-3,y-9,6,18)}else poly(ctx,[[p.x,y-11],[p.x+7,y+2],[p.x,y+10],[p.x-7,y+2]],'#dff4ff');
    ell(ctx,p.x-6,y-7,4,3,'#ffffffcc');
  }

  /* ---------- герой ---------- */
  const K=190/618, HIPS={L:[215,400],R:[300,400]}, REST={L:-.42,R:.34};
  function legPose(leg,side,th,lift){
    const hip=HIPS[side],a=REST[side]-th,c=cos(a),s=sin(a),sa=a*.25; // ботинок почти не крутится
    const rot=(x,y)=>[hip[0]+(x-hip[0])*c-(y-hip[1])*s,hip[1]+(x-hip[0])*s+(y-hip[1])*c];
    const an=rot(...leg.ankle),c2=cos(sa),s2=sin(sa);let low=-1e9;
    for(const[x,y]of leg.sole){const dx=x-leg.ankle[0],dy=y-leg.ankle[1];low=Math.max(low,an[1]+dx*s2+dy*c2)}
    return {a,sa,an,low:low-lift,lift};
  }
  function drawLeg(leg,side,p){
    const hip=HIPS[side];
    ctx.save();ctx.translate(0,-p.lift);
    ctx.save();ctx.translate(hip[0],hip[1]);ctx.rotate(p.a);
    // ровное бедро кодом: верх штанины на картинке обрезан ступеньками и в движении вылезает из-под халата
    ctx.translate(-hip[0],-hip[1]);
    const q=side==='L'?[[210,398],[259,398],[199,488],[124,488]]:[[272,398],[320,398],[354,488],[292,488]];
    poly(ctx,q,'#291b1b');ctx.strokeStyle='#0d0708';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(...q[0]);ctx.lineTo(...q[3]);ctx.moveTo(...q[1]);ctx.lineTo(...q[2]);ctx.stroke();
    ctx.translate(hip[0],hip[1]);
    ctx.drawImage(leg.shin,-hip[0],-hip[1]);ctx.restore();
    ctx.translate(p.an[0],p.an[1]);ctx.rotate(p.sa);ctx.drawImage(leg.shoe,-leg.ankle[0],-leg.ankle[1]);
    ctx.restore();
  }
  // позы ног и торс из общих картинок; точка (0,0) — земля под героем
  function body(face,P,o){
    const L=legPose(C.legL,'L',P.thL,P.liftL),Rg=legPose(C.legR,'R',P.thR,P.liftR);
    const dy=o.air?618-Math.max(L.low+L.lift,Rg.low+Rg.lift):618-Math.max(L.low,Rg.low)+(o.bob||0);
    ctx.save();ctx.rotate(P.lean*face);ctx.scale(face*K,K);ctx.translate(-260,-618+dy);
    poly(ctx,[[220,366],[300,366],[312,416],[262,424],[214,416]],'#2b1b1a');
    drawLeg(C.legR,'R',Rg);drawLeg(C.legL,'L',L);
    ctx.translate(260,430);ctx.rotate(o.tw||0);const br=o.br||0;ctx.scale(1-br*.006,1+br*.012);ctx.translate(-260,-430+br*1.5);
    ctx.drawImage(C.upper,0,0);
    if(o.flash>0){ctx.globalAlpha*=o.flash;ctx.drawImage(C.flashUpper,0,0)}
    ctx.restore();
  }
  // дуга сабли: светящийся полумесяц, растущий за клинком
  function arc(x,y,dir,q,combo){
    const big=combo===3,r=big?172:138,e=ease(clamp(q/.6,0,1)),fade=1-clamp((q-.45)/.55,0,1);
    const from=combo===2?1.5:-2.2,to=combo===2?-1.5:big?2.5:1.35,head=lerp(from,to,e),tail=lerp(from,to,Math.max(0,e-.7*fade-.1));
    ctx.save();ctx.translate(x,y);ctx.scale(dir,big?.82:combo===2?.58:.72);ctx.rotate(combo===2?-.1:.12);
    ctx.globalCompositeOperation='lighter';
    for(const[w,col,a]of[[62,big?'255,150,30':'40,190,255',.45],[34,big?'255,215,90':'130,240,255',.8],[13,'255,255,255',1]]){
      ctx.beginPath();const n=16;
      for(let i=0;i<=n;i++){const a2=lerp(tail,head,i/n);i?ctx.lineTo(cos(a2)*r,sin(a2)*r):ctx.moveTo(cos(a2)*r,sin(a2)*r)}
      for(let i=n;i>=0;i--){const a2=lerp(tail,head,i/n),rr=r-w*(big?1.25:1)*sin(i/n*Math.PI*.62);ctx.lineTo(cos(a2)*rr,sin(a2)*rr)}
      ctx.closePath();ctx.fillStyle=`rgba(${col},${a*fade})`;ctx.fill();
    }
    glow('white',cos(head)*(r-8),sin(head)*(r-8),34,fade);
    ctx.globalCompositeOperation='source-over';ctx.restore();
  }
  const SPELLC={fire:['gold','#ffd45a'],heal:['green','#8dffb0'],bolt:['blue','#a8dcff']};
  function hero(h,G,dt){
    const z=h.z||0,a=h.dead?'dead':h.anim,t=h.animT;
    const sh=1-clamp(z/400,0,.6);shadow(h.x,h.y+3,50*sh,.5*sh);
    // кольцо под ногами, чтобы героя не терять в толпе
    oval(h.x,h.y+3,46*sh,null,'rgba(90,240,225,.6)',3);
    pose.face+=clamp(h.dir-pose.face,-dt*16,dt*16);const face=Math.abs(pose.face)<.25?.25*h.dir:pose.face;
    for(let i=trail.length-1;i>=0;i--){const g=trail[i];g.a-=dt*3.6;if(g.a<=0){trail.splice(i,1);continue}ctx.save();ctx.globalAlpha=g.a*.5;ctx.translate(g.x,g.y-90);ctx.rotate(g.rot);ctx.scale(g.f*K,K);ctx.drawImage(C.ghost,-260,-330);ctx.restore()}
    ctx.save();ctx.translate(h.x,h.y-z);
    if(G.mode==='run'&&h.inv>0&&a!=='hit'&&a!=='dash'&&a!=='dead')ctx.globalAlpha=.55+.45*Math.abs(sin(T*20));
    glow('gold',0,-95,130,.22);
    const pic=(img,flashImg,ax,ground,k,o)=>{ctx.save();ctx.translate((o.dx||0)*h.dir,o.dy||0);ctx.rotate((o.rot||0)*h.dir);ctx.scale(h.dir*(o.sx||1)*k,(o.sy||1)*k);ctx.drawImage(img,-ax,-ground);if(o.flash>0){ctx.globalAlpha*=o.flash;ctx.drawImage(flashImg,-ax,-ground)}ctx.restore()};
    const flashK=h.flash>0?.75:0;
    if(a==='dead'){const q=ease(Math.min(1,t*2.2));pic(C.hit,C.flashHit,214,610,K*.92,{rot:-1.42*q,dx:-14*q,dy:-22*q,flash:flashK})}
    else if(a==='hit'){const e=Math.exp(-t*7);pic(C.hit,C.flashHit,214,610,K*.95,{dx:-16*e,dy:-18*sin(Math.min(1,t*4)*Math.PI),rot:-.16*e,sy:1-.05*e*sin(t*34),flash:flashK})}
    else if(a==='win'){const j=t*7.5,up=Math.abs(sin(j));pic(C.win,null,200,612,K*1.13,{dy:-up*30*Math.exp(-t*.3),sy:1+(up-.6)*.06,sx:1-(up-.6)*.05});if(Math.random()<dt*14)sparks(h.x+R(-70,70),h.y-R(60,230),1,'#ffe27a',60,-60)}
    else if(a==='cast'){
      const q=clamp(t/.36,0,1),e=ease(clamp(q/.45,0,1)),col=SPELLC[h.castSpell]||SPELLC.fire;
      ctx.globalCompositeOperation='lighter';oval(0,3,70+q*30,null,col[1],4);glow(col[0],0,-100,120+q*50,.55);ctx.globalCompositeOperation='source-over';
      pic(C.atk,C.flashAtk,370,603,K*.95,{dx:lerp(-20,14,e),dy:-sin(q*Math.PI)*10,sx:1+.06*sin(e*Math.PI),flash:flashK});
      ctx.globalCompositeOperation='lighter';glow(col[0],h.dir*102,-112,44+sin(q*Math.PI)*46,1);glow('white',h.dir*102,-112,22+sin(q*Math.PI)*24,.9);ctx.globalCompositeOperation='source-over';
      for(let i=0;i<7;i++){const an=T*12+i*.9;ell(ctx,h.dir*102+cos(an)*(52-q*30),-112+sin(an)*(52-q*30),4,4,col[1])}
    }
    else if(a==='atk'){
      const q=clamp(t/(h.atkDur||.3),0,1),combo=h.combo||1,go=ease(clamp((q-.2)/.35,0,1)),back=clamp((q-.75)/.25,0,1),dx=lerp(-18,26,go)*(1-back*.6);
      if(combo===2){ // обратный взмах: выпад на ногах
        ctx.translate(dx*h.dir,0);
        body(h.dir,{thL:-.62,thR:.55,liftL:0,liftR:8,lean:lerp(-.16,.3,go)*(1-back*.7)},{tw:lerp(.2,-.28,go)*(1-back),flash:flashK});
      }else{
        const hop=combo===3?-sin(clamp(q/.55,0,1)*Math.PI)*38:0;
        if(q<.2){ctx.translate(-14*h.dir,hop);body(h.dir,{thL:-.55,thR:.4,liftL:0,liftR:0,lean:-.17},{flash:flashK})}
        else pic(C.atk,C.flashAtk,370,603,K*(combo===3?1:.95),{dx,dy:hop,rot:(combo===3?.08:.02)*(1-back),sx:1+.07*(1-go),sy:1-.03*(1-go),flash:flashK});
      }
      ctx.restore();
      if(q>.18)arc(h.x+h.dir*22,h.y-z-92,h.dir,clamp((q-.18)/.72,0,1),combo);
      return;
    }
    else if(a==='dash'){
      const q=clamp(t/.3,0,1),rot=q*TAU*h.dir,f=h.dir*(1);
      if(!trail.length||Math.abs(trail[trail.length-1].x-h.x)+Math.abs(trail[trail.length-1].y-(h.y-z))>26)trail.push({x:h.x,y:h.y-z,rot,f,a:1});
      ctx.translate(0,-78);ctx.rotate(rot);ctx.scale(1-.1*sin(q*Math.PI),1-.22*sin(q*Math.PI));ctx.translate(0,78);
      const tuck=sin(q*Math.PI);body(h.dir,{thL:-.42-.5*tuck,thR:.34+.7*tuck,liftL:90*tuck,liftR:110*tuck,lean:.3*tuck},{air:true});
    }
    else{
      let thL=REST.L,thR=REST.R,liftL=0,liftR=0,lean=0,rate=14,bob=0,tw=0;
      const ph=(h.runPhase||0)*.038;
      if(a==='run'){
        const deep=clamp(Math.abs(h.vy||0)/(Math.abs(h.vx||0)+Math.abs(h.vy||0)+1),0,1); // шаг «в глубину»: выше колени
        const sw=.52-.2*deep,lf=48+34*deep;
        thL=sin(ph)*sw;thR=-sin(ph)*sw;liftL=Math.max(0,cos(ph))*lf;liftR=Math.max(0,-cos(ph))*lf;lean=.09-.06*deep;rate=28;bob=-Math.abs(cos(ph))*(14+6*deep);tw=sin(ph*2)*.018+sin(ph)*.03*deep;
        if(Math.sign(cos(ph))!==pose.step){pose.step=Math.sign(cos(ph));dust(h.x-h.dir*16,h.y,2,45)}
      }else if(a==='jump'){const up=(h.vz||0)>0;thL=up?-.14:-.52;thR=up?.64:.42;liftL=up?40:16;liftR=up?76:30;lean=up?.07:-.03}
      const m=1-Math.exp(-dt*rate);
      pose.thL=lerp(pose.thL,thL,m);pose.thR=lerp(pose.thR,thR,m);pose.liftL=lerp(pose.liftL,liftL,m);pose.liftR=lerp(pose.liftR,liftR,m);pose.lean=lerp(pose.lean,lean,1-Math.exp(-dt*9));
      const br=a==='idle'?sin(T*2.6):0;
      body(face,pose,{air:a==='jump',bob,br,tw:tw||br*.004,flash:flashK});
    }
    ctx.restore();
  }

  /* ---------- боссы ---------- */
  const AURA={zhez:'red',mystan:'green',shoyin:'gold',dau:'violet',aidahar:'red'};
  const dying=new WeakSet(), bstate=new WeakMap();
  function boss(b,active,dt){
    const img=C[b.key],hh=b.height,ww=bossW(b),flip=b.flip?-1:1,t=b.animT||0,a=active?b.anim:'idle';
    const dir=active?b.dir:-1, face=flip*(dir<0?1:-1), by=b.y||0;
    let st=bstate.get(b);if(!st){st={state:b.state,rel:-1};bstate.set(b,st)}
    if(active&&b.dead&&a==='die'){
      if(!dying.has(b)){dying.add(b);shatter(b,img,ww,hh,face);shake(18)}
      ctx.globalCompositeOperation='lighter';glow('white',b.x,by-hh*.5,hh*.7,1-t*1.2);ctx.globalCompositeOperation='source-over';
      if(t<1.4&&Math.random()<dt*40)sparks(b.x+R(-ww,ww)*.35,by-R(0,hh*.8),3,'#ffe27a',140,-250);
      return;
    }
    if(b.dead)return;
    let dx=0,rot=0,sx=1,sy=1,white=0;
    const br=sin(T*(b.key==='dau'?1.6:2.2)+b.index);
    sy+=br*.018;sx-=br*.009;
    if(active&&b.windup>0){const q=ease(clamp(t/.4,0,1));st.rel=-1;dx=-dir*36*q+sin(T*55)*3;rot=-dir*.11*q;sy-=.05*q;sx+=.05*q}
    else if(a==='atk'){
      if(st.rel<0||st.rel>t)st.rel=t;const u=t-st.rel;
      if(u<.14){const e=(u/.14)**2;dx=lerp(-dir*36,dir*95,e);rot=lerp(-dir*.11,dir*.15,e);sx+=.07*e}
      else{const e=1-ease(clamp((u-.14)/.35,0,1));dx=dir*95*e;rot=dir*.15*e}
    }else if(a==='hit'){const e=Math.exp(-t*6);dx=-dir*40*Math.min(1,t*14)*e+sin(t*55)*9*e;rot=-dir*.08*e;sy-=.06*e*cos(t*22)}
    if(active&&b.flash>0)white=clamp(b.flash/.12,0,1)*.8;
    const lift=(b.z||0),x=b.x+dx;
    shadow(x,by+4,(b.r||ww*.35)*1.35,.5);
    ctx.globalCompositeOperation='lighter';
    const rage=active&&b.rage>0;
    glow(rage?'red':AURA[b.key],x,by-hh*.5,ww*(rage?.9:.72),(rage?.55:.22)+br*.05+(active&&b.windup>0?.3:0),hh*.62);
    ctx.globalCompositeOperation='source-over';
    ctx.save();ctx.translate(x,by+6-lift);ctx.rotate(rot);ctx.scale(face*sx,sy);
    // волна горизонтальными полосами: низ неподвижен, верх колышется
    const N=24,sh=img.height/N,dh=hh/N,amp=(b.key==='aidahar'?11:b.key==='mystan'?7:4.5)*(a==='atk'?1.6:1);
    const strips=(src,alpha)=>{ctx.globalAlpha=alpha;for(let i=0;i<N;i++){const v=1-(i+.5)/N,o=sin(T*(b.key==='aidahar'?3:2)-i*(b.key==='aidahar'?.46:.25))*Math.pow(v,1.4)*amp;ctx.drawImage(src,0,i*sh,img.width,Math.min(sh+1.5,img.height-i*sh),-ww/2+o,-hh+i*dh,ww,dh+(i<N-1?1.5*dh/sh:0))}ctx.globalAlpha=1};
    strips(img,1);
    if(white>0)strips(C[b.key+'W'],white);
    ctx.restore();
    ctx.globalCompositeOperation='lighter';
    if(b.key==='mystan')glow('green',x+dir*ww*.27,by-hh*.52,60+sin(T*7)*8,.55);
    if(b.key==='dau')glow('gold',x+dir*ww*.08,by-hh*.83,26+sin(T*5)*4,.7);
    ctx.globalCompositeOperation='source-over';
    if((b.key==='aidahar'||rage)&&Math.random()<dt*14)sparks(x+R(-ww,ww)*.3,by-R(hh*.4,hh*.9),1,'#ff9a3a',50,-160);
    if(a==='atk'&&st.rel>=0&&t-st.rel<.2&&Math.random()<dt*60)dust(x,by,3,170);
  }
  function shatter(b,img,ww,hh,face){
    const nx=9,ny=11,sw=img.width/nx,sh=img.height/ny;
    for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
      const col=face<0?nx-1-i:i,x=b.x-ww/2+(col+.5)*ww/nx,y=-hh+(j+.5)*hh/ny;
      parts.push({k:'shard',img,flip:face<0,sx:i*sw,sy:j*sh,sw,sh,w:ww/nx+1,hh:hh/ny+1,x,y,vx:(x-b.x)*R(.5,1.6)+R(-50,50),vy:R(-320,40),g:520,age:-R(0,.25)*0,life:R(.8,1.5),r:0});
    }
  }

  // щит-купол: живой, пока сиқыр не разбит правильным ответом
  function shield(b,dt){
    const st=bstate.get(b);if(!st||b.dead)return;
    const ww=bossW(b),rx=Math.max(ww*.62,110),ry=b.height*.6,cx=b.x,cy=(b.y||0)-b.height*.48;
    if(st.state!==b.state){
      if(st.state==='shield'&&b.state==='open'){
        for(let i=0;i<46;i++){const a=R(0,TAU),k=R(.55,1),x=cx+cos(a)*rx*k,y=cy+sin(a)*ry*k;emit(1,()=>({k:'shard',x,y,vx:cos(a)*R(200,620),vy:sin(a)*R(150,500)-180,g:800,life:R(.6,1.2),r:R(10,30)}))}
        flash(cx,cy,ry*1.4,.35);ring(cx,cy,'170,255,250',rx*1.3,.55,ry/rx);shake(14);flashA=.22;
      }else if(b.state==='shield'){ring(cx,cy,'170,255,250',rx,.5,ry/rx);st.born=T}
      st.state=b.state;
    }
    if(b.state==='shield'||b.state==='sleep'){
      const grow=st.born?ease(clamp((T-st.born)/.35,0,1)):1,pulse=1+sin(T*3)*.015;
      ctx.save();ctx.translate(cx,cy);ctx.scale(grow*pulse,grow*pulse);
      ctx.beginPath();ctx.ellipse(0,0,rx,ry,0,0,TAU);
      const q=ctx.createRadialGradient(0,0,0,0,0,Math.max(rx,ry));q.addColorStop(.45,'rgba(60,220,230,0)');q.addColorStop(1,'rgba(90,240,235,.34)');ctx.fillStyle=q;ctx.fill();
      ctx.strokeStyle='rgba(200,255,250,.85)';ctx.lineWidth=4;ctx.stroke();ctx.strokeStyle='rgba(60,210,220,.35)';ctx.lineWidth=13;ctx.stroke();
      ctx.lineWidth=2;ctx.strokeStyle='rgba(190,255,250,.3)';
      for(let i=0;i<4;i++){const w=Math.abs(cos(T*.5+i*Math.PI/4))*rx;ctx.beginPath();ctx.ellipse(0,0,w,ry,0,0,TAU);ctx.stroke()}
      for(let i=0;i<8;i++){const an=T*.7+i*TAU/8;ctx.save();ctx.translate(cos(an)*rx,sin(an)*ry*.22+ry*.18);ctx.globalAlpha=.55+.45*sin(an);horn(ctx,0,0,30,'#ffe58a');ctx.restore()}
      glow('white',-rx*.45,-ry*.55,rx*.35,.55,ry*.18);
      ctx.restore();
    }else if(b.state==='open'&&b.open>0){
      const y=(b.y||0)-b.height-30,p=clamp(b.open/7,0,1);
      ctx.lineCap='round';ctx.fillStyle='#1c0b22cc';ctx.beginPath();ctx.arc(cx,y,21,0,TAU);ctx.fill();
      ctx.strokeStyle='#ffd45a';ctx.lineWidth=7;ctx.beginPath();ctx.arc(cx,y,21,-Math.PI/2,-Math.PI/2+TAU*p);ctx.stroke();
      ctx.save();ctx.translate(cx,y);ctx.rotate(sin(T*8)*.12);poly(ctx,[[2,-13],[-8,2],[-1,2],[-3,13],[9,-3],[2,-3]],'#fff3b0');ctx.restore();
    }
  }
  function atmosphere(dt){
    for(const m of motes){
      const sp=m.leaf?46:14,x=((m.x*(W+80)+T*sp*m.z-cam.x*cam.s*m.z*.25)%(W+80)+(W+80))%(W+80)-40,
        y=((m.y*H+T*(m.leaf?22:-9)*m.z+sin(T+m.p)*18)%H+H)%H;
      if(m.leaf){ctx.save();ctx.translate(x,y);ctx.rotate(T*1.5*m.z+m.p);ctx.scale(1,.35+Math.abs(sin(T*2+m.p))*.65);ctx.globalAlpha=.85;poly(ctx,[[-7*m.z,0],[0,-3.5*m.z],[7*m.z,0],[0,3.5*m.z]],m.p>3?'#ffbe3d':'#d4603a');ctx.restore()}
      else glow('gold',x,y,3+m.z*4,.35+.4*Math.abs(sin(T*1.3+m.p)));
    }
    ctx.globalAlpha=1;
  }


  function arrow(G,bosses){
    const h=G.hero,L=G.level,b=G.boss;
    if(G.mode!=='run'||!L||L.arena||h.dead||!b)return;
    if(h.x>L.gate-130){ctx.save();ctx.font='800 '+(W<500?17:21)+'px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.lineWidth=5;ctx.strokeStyle='#3a1420';ctx.fillStyle='#ffd45a';const ty=H*(H>W?.25:.3);ctx.strokeText('Алдымен жауларды жең!',W/2,ty);ctx.fillText('Алдымен жауларды жең!',W/2,ty);ctx.restore();return}
    if(h.x>b.x-560)return;
    if(L.enemies.some(e=>e.state!=='dead'&&Math.abs(e.x-h.x)<520&&e.x>h.x-200))return;
    const k=H<520?.85:1,x=W-(H<520&&W>H?280:74)*k+sin(T*4)*6,y=H*(H>W?.36:.4);
    ctx.save();ctx.translate(x,y);ctx.scale(k,k);
    ctx.fillStyle='rgba(14,18,32,.72)';ctx.strokeStyle='rgba(255,255,255,.25)';ctx.lineWidth=1.5;
    ctx.beginPath();ctx.roundRect(-52,-21,104,42,21);ctx.fill();ctx.stroke();
    ctx.font='700 18px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff';ctx.fillText('алға →',0,1);
    ctx.restore();
  }

  const order=[];
  function draw(G,dt){
    if(!ctx)return;
    dt=dt||0;T+=dt;
    if(innerWidth!==W||innerHeight!==H)resize();
    camera(G,dt);
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
    background();
    const h=G.hero,L=G.level,s=cam.s;
    shakeAmp*=Math.exp(-dt*9);if(shakeAmp<.3)shakeAmp=0;
    const ox=W/2-cam.x*s+sin(T*71)*shakeAmp,oy=cam.gy+cos(T*89)*shakeAmp*.8;
    ctx.setTransform(dpr*s,0,0,dpr*s,ox*dpr,oy*dpr);
    const x0=cam.x-W/2/s-40,x1=cam.x+W/2/s+40,bottom=(H-cam.gy)/s+40;
    const bosses=typeof BOSSES!=='undefined'?BOSSES:[];
    // дальний край: заросли и пейзажи боссов
    for(let x=Math.floor(x0/960)*960;x<x1;x+=960)ctx.drawImage(C.edge,x,HZ-184,960,200);
    for(const b of bosses){const lx=b.x-20;if(lx+380<x0||lx-380>x1)continue;ctx.drawImage(C['land_'+b.land],lx-380,HZ+12-440);
      if(b.land==='forge'){glow('gold',lx,HZ-35,140,.4+sin(T*8)*.08+sin(T*13)*.05,90);for(let i=0;i<7;i++){const q=(T*.22+i/7)%1;ctx.globalAlpha=(1-q)*.35;ell(ctx,lx+145+sin(q*6+i)*18+q*70,HZ-383-q*170,16+q*40,13+q*30,'#6d4a68')}ctx.globalAlpha=1}}
    ground(x0,x1,bottom,bosses);
    ctx.fillStyle=vgrad(ctx,HZ-6,HZ+70,[[0,'rgba(255,196,120,.42)'],[1,'rgba(255,196,120,0)']]);ctx.fillRect(x0,HZ-6,x1-x0,76);
    grassRow(x0,x1,22,HZ+7,10,22,['#8d7a30','#c99a3a','#efc35c'],7,3);
    // всё, что стоит на земле, рисуется по глубине
    order.length=0;
    const add=(y,f,o)=>order.push({y,f,o});
    const vis=(x,m)=>x>x0-(m||120)&&x<x1+(m||120);
    for(const b of bosses){const cx=b.x-140;for(const[dx,y]of[[-470,-120],[470,-120],[-430,128],[430,128]])if(vis(cx+dx))add(y,()=>torch(cx+dx,y))}
    if(L){
      for(const z of L.zones)zoneGround(z);
      for(const p of L.props)if(vis(p.x))add(p.y,prop,p);
      for(const e of L.enemies)if(vis(e.x))add(e.y,e2=>enemy(e2,dt),e);
      for(const p of L.pickups)if(vis(p.x))add(p.y,pickup,p);
      for(const p of L.projectiles)if(vis(p.x,200))add(p.y+1,projectile,p);
    }
    if(h&&G.boss){
      bosses.forEach((b,i)=>{if(i>G.boss.index&&vis(b.x,320)){const sleeper=sleepers[i]||(sleepers[i]={...b,index:i,y:0,anim:'idle',animT:0,state:'sleep',dead:false});add(0,o=>boss(o,false,dt),sleeper)}});
      if(vis(G.boss.x,420))add(G.boss.y||0,o=>boss(o,true,dt),G.boss);
      add(h.y+.5,o=>hero(o,G,dt),h);
    }else{
      const x=cam.x-Math.min(200,W/s*.22);
      add(pathY(x),()=>hero({x,y:pathY(x),z:0,dir:1,anim:'idle',animT:T,runPhase:0},{mode:'menu'},dt));
    }
    order.sort((a,b)=>a.y-b.y);
    for(const it of order)it.f(it.o);
    if(G.boss&&h&&vis(G.boss.x,420))shield(G.boss,dt);
    if(L){for(const z of L.zones)zoneAir(z);for(const e of L.enemies)if(vis(e.x))enemyUi(e)}
    const b=G.boss;
    if(h&&b&&b.windup>0&&!b.dead)bang(b.x,(b.y||0)-b.height-24,1);
    drawFx(dt);
    // передний план: тёмные травы по нижнему краю
    ctx.setTransform(dpr*s,0,0,dpr*s,(ox-cam.x*s*.18)*dpr,oy*dpr);
    const fy=(H-cam.gy)/s+8;
    for(let i=Math.floor((x0+cam.x*.18)/470);i*470<x1+cam.x*.18+100;i++){const x=i*470+hash(i)*250;grassRow(x,x+110,15,fy,34,48,['#3b1a2e','#5a2c2c','#8a4c2c'],11,i)}
    ctx.setTransform(dpr,0,0,dpr,0,0);
    atmosphere(dt);
    if(flashA>.005){ctx.fillStyle=`rgba(255,248,225,${flashA})`;ctx.fillRect(0,0,W,H);flashA*=Math.exp(-dt*12)}
    if(h){
      arrow(G,bosses);
      // босс за краем экрана во время боя
      if(L&&L.arena&&b&&!b.dead){const sx=(b.x-cam.x)*s+W/2;if(sx>W+20||sx<-20){const d=sx>W?1:-1,x=d>0?W-22:22,y=cam.gy-110*s;poly(ctx,[[x+d*14,y],[x-d*10,y-16],[x-d*10,y+16]],'#ff5446','#fff0c0',3)}}
    }
  }
  const sleepers=[];
  return {init,draw,fx,shake};
})();
