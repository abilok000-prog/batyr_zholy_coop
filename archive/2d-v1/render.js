// Render: весь мир на одном canvas. Координаты мира: земля y=0, вверх отрицательные y.
const Render=(()=>{
  const TAU=Math.PI*2, sin=Math.sin, cos=Math.cos;
  const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
  const hash=n=>{const s=sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s)};
  let cv,ctx,W=0,H=0,dpr=1,T=0,shakeAmp=0;
  const cam={x:400,gy:0,s:1,init:false};
  const parts=[], beams=[], slashes=[], motes=[];
  const C={}, platCache=new Map();
  const pose={thL:-.42,thR:.34,liftL:0,liftR:0,lean:0,face:1};

  function off(w,h){const c=document.createElement('canvas');c.width=Math.max(1,Math.ceil(w));c.height=Math.max(1,Math.ceil(h));return c}
  function paint(w,h,fn){const c=off(w,h);fn(c.getContext('2d'));return c}
  function poly(g,pts,fill,stroke,lw){g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.closePath();if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.strokeStyle=stroke;g.lineWidth=lw||2;g.lineJoin='round';g.stroke()}}
  function ell(g,x,y,rx,ry,fill){g.beginPath();g.ellipse(x,y,rx,ry,0,0,TAU);g.fillStyle=fill;g.fill()}
  function vgrad(g,y0,y1,stops){const q=g.createLinearGradient(0,y0,0,y1);stops.forEach(s=>q.addColorStop(s[0],s[1]));return q}
  function glowSprite(rgb){return paint(128,128,g=>{const q=g.createRadialGradient(64,64,0,64,64,64);q.addColorStop(0,`rgba(${rgb},1)`);q.addColorStop(.35,`rgba(${rgb},.45)`);q.addColorStop(1,`rgba(${rgb},0)`);g.fillStyle=q;g.fillRect(0,0,128,128)})}
  function glow(name,x,y,r,a,ry){if(!(a>0))return;const o=ctx.globalAlpha;ctx.globalAlpha=o*Math.min(1,a);ry=ry||r;ctx.drawImage(C[name],x-r,y-ry,r*2,ry*2);ctx.globalAlpha=o}
  // орнамент «қошқар мүйіз»
  function horn(g,x,y,s,col){g.strokeStyle=col;g.lineWidth=s*.16;g.lineCap='round';for(const d of[-1,1]){g.beginPath();g.moveTo(x,y+s*.45);g.quadraticCurveTo(x,y-s*.1,x+d*s*.35,y-s*.35);g.quadraticCurveTo(x+d*s*.75,y-s*.45,x+d*s*.65,y-s*.05);g.quadraticCurveTo(x+d*s*.5,y+s*.18,x+d*s*.38,y-s*.04);g.stroke()}}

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
  function prepare(){
    C.gold=glowSprite('255,206,90');C.white=glowSprite('255,250,230');C.red=glowSprite('255,70,60');C.green=glowSprite('110,255,120');C.teal=glowSprite('70,230,220');C.violet=glowSprite('170,90,255');C.dark=glowSprite('30,10,45');
    C.upper=IMG.upper;
    C.legL=makeLeg(IMG.legL,532);C.legR=makeLeg(IMG.legR,535);
    // посторонние обрезки на кадрах удара и победы
    C.atk=cut(IMG.atk,[[370,574,140,46]]);
    C.win=cut(IMG.win,[[220,0,135,30]]);
    C.hit=IMG.hit;
    C.flashAtk=silhouette(C.atk,'#fff');C.flashHit=silhouette(C.hit,'#fff6e8');
    for(const k of['zhez','mystan','shoyin','dau','aidahar']){C[k]=IMG[k];C[k+'W']=silhouette(IMG[k],'#fff3df')}
    buildBg();buildHills();buildGround();buildArena();buildLands();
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
  function buildGround(){
    C.ground=paint(480,300,g=>{
      g.fillStyle=vgrad(g,0,300,[[0,'#9a5530'],[.18,'#6d3429'],[.55,'#43202f'],[1,'#231233']]);g.fillRect(0,0,480,300);
      for(let i=0;i<90;i++){const x=hash(i)*460+10,y=30+hash(i+40)*250,r=3+hash(i+80)*9;ell(g,x,y,r*1.4,r,'rgba(30,8,30,.35)');ell(g,x-1,y-2,r*1.1,r*.65,'rgba(214,130,80,.22)')}
      g.fillStyle='#2b1b45';g.fillRect(0,54,480,30);g.fillStyle='#d9a23c';g.fillRect(0,54,480,3);g.fillRect(0,81,480,3);
      for(let x=30;x<480;x+=60){horn(g,x,69,22,'#2fb7ab');poly(g,[[x+30,63],[x+36,69],[x+30,75],[x+24,69]],'#f0bc4c')}
      g.fillStyle=vgrad(g,0,22,[[0,'#ffd05a'],[.4,'#e79a2e'],[1,'#a95c28']]);g.beginPath();g.moveTo(0,0);g.lineTo(480,0);for(let x=480;x>=0;x-=20)g.lineTo(x,15+(x%40?9:0));g.closePath();g.fill();
      g.fillStyle='#ffe9a0';g.fillRect(0,0,480,3);
    });
  }
  function buildArena(){
    C.arena=paint(820,120,g=>{
      const cx=410,cy=52;
      ell(g,cx,cy+14,404,48,'#35213f');ell(g,cx,cy+6,404,48,'#54405a');ell(g,cx,cy,404,46,'#8b7078');
      ell(g,cx,cy,350,38,'#b08a7a');ell(g,cx,cy,338,35,'#7d6474');ell(g,cx,cy,250,25,'#a5837a');ell(g,cx,cy,236,22,'#6f5570');
      g.strokeStyle='rgba(45,25,55,.75)';g.lineWidth=2.5;
      for(let i=0;i<34;i++){const a=i/34*TAU;g.beginPath();g.moveTo(cx+cos(a)*350,cy+sin(a)*38);g.lineTo(cx+cos(a)*404,cy+sin(a)*46);g.stroke()}
      for(let i=0;i<22;i++){const a=(i+.5)/22*TAU;g.beginPath();g.moveTo(cx+cos(a)*250,cy+sin(a)*25);g.lineTo(cx+cos(a)*338,cy+sin(a)*35);g.stroke()}
      g.save();g.translate(cx,cy);g.scale(1,.24);for(let i=0;i<8;i++){g.save();g.rotate(i*TAU/8);horn(g,0,-120,90,'#eec25c');g.restore()}g.restore();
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

  function init(canvas){
    cv=canvas;ctx=cv.getContext('2d');
    if(!cv.style.width){cv.style.position='fixed';cv.style.left=cv.style.top='0'}
    prepare();resize();addEventListener('resize',resize);
    motes.length=0;for(let i=0;i<46;i++)motes.push({x:hash(i),y:hash(i+100),z:.4+hash(i+200),leaf:i%4===0,p:hash(i+300)*TAU});
  }
  function resize(){
    dpr=Math.min(2,window.devicePixelRatio||1);W=innerWidth;H=innerHeight;
    cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);cv.style.width=W+'px';cv.style.height=H+'px';cam.init=false;scaled.clear();C.vig=null;
  }

  /* ---------- эффекты ---------- */
  function emit(n,o){for(let i=0;i<n;i++){if(parts.length>600)parts.shift();parts.push({...o(i),age:0})}}
  const R=(a,b)=>a+Math.random()*(b-a);
  function dust(x,y,n,v){emit(n,()=>({k:'dust',x:x+R(-20,20),y:y-R(0,8),vx:R(-v,v),vy:R(-v*.5,-10),g:60,life:R(.35,.7),r:R(8,17)}))}
  function sparks(x,y,n,col,v,g){emit(n,()=>{const a=R(0,TAU),s=R(v*.25,v);return{k:'spark',x,y,vx:cos(a)*s,vy:sin(a)*s,g:g==null?700:g,life:R(.3,.75),r:R(3,7),col}})}
  const ring=(x,y,col,r,life)=>emit(1,()=>({k:'ring',x,y,vx:0,vy:0,g:0,life,r,col}));
  function fx(type,x,y,tx,ty){
    if(type==='dust')dust(x,y,6,90);
    else if(type==='land'){dust(x,y,14,200);ring(x,y,'255,220,150',80,.35)}
    else if(type==='stomp'){sparks(x,y,22,'#c48bff',420);dust(x,y,10,180);ring(x,y,'200,150,255',100,.4)}
    else if(type==='heal'){ring(x,y,'120,255,190',90,.5);emit(18,()=>({k:'plus',x:x+R(-40,40),y:y+R(-30,30),vx:R(-20,20),vy:R(-150,-60),g:0,life:R(.6,1.1),r:R(5,10),col:Math.random()<.5?'#7dffb5':'#ffe27a'}))}
    else if(type==='hurt'){sparks(x,y,16,'#ff5a4a',380);ring(x,y,'255,80,70',90,.3)}
    else if(type==='hit'){sparks(x,y,40,'#ffd75a',760,500);sparks(x,y,16,'#fff',500,0);ring(x,y,'255,240,190',170,.45);emit(1,()=>({k:'flash',x,y,vx:0,vy:0,g:0,life:.25,r:190}))}
    else if(type==='slash'){slashes.push({x,y,age:0});sparks(x,y,22,'#ff4d5e',520);ring(x,y,'255,60,90',110,.35)}
    else if(type==='beam')beams.push({x,y,tx,ty,age:0,dur:.45});
  }
  function shake(n){shakeAmp=Math.max(shakeAmp,n)}

  function drawFx(dt){
    for(let i=beams.length-1;i>=0;i--){
      const b=beams[i];b.age+=dt;const p=b.age/b.dur;if(p>1.35){beams.splice(i,1);continue}
      const pt=q=>[lerp(b.x,b.tx,q),lerp(b.y,b.ty,q)-sin(q*Math.PI)*70];
      ctx.globalCompositeOperation='lighter';
      for(let k=14;k>=0;k--){const q=Math.min(1,p*1.0)-k*.035;if(q<0||(p>1&&k<(p-1)*40))continue;const[x,y]=pt(Math.min(1,q));glow(k<2?'white':'gold',x,y+sin(k*1.7+T*30)*k,58-k*3,1-k/17)}
      if(p<1){const[x,y]=pt(p);ctx.save();ctx.translate(x,y);ctx.rotate(T*9);horn(ctx,0,0,44,'#fff6c8');ctx.restore();if(Math.random()<.8)sparks(x,y,2,'#ffe27a',220,200)}
      ctx.globalCompositeOperation='source-over';
    }
    for(let i=parts.length-1;i>=0;i--){
      const p=parts[i];p.age+=dt;if(p.age>=p.life){parts.splice(i,1);continue}
      p.vy+=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;const q=p.age/p.life,a=1-q;
      if(p.k==='dust'){p.vx*=1-3*dt;ctx.globalAlpha=a*.55;ell(ctx,p.x,p.y,p.r*(.6+q),p.r*(.45+q*.7),'#f4c58c')}
      else if(p.k==='spark'){ctx.globalAlpha=a;ctx.strokeStyle=p.col;ctx.lineWidth=p.r*a+1;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-p.vx*.035,p.y-p.vy*.035);ctx.stroke()}
      else if(p.k==='plus'){ctx.globalAlpha=a;ctx.fillStyle=p.col;ctx.fillRect(p.x-p.r,p.y-p.r*.3,p.r*2,p.r*.6);ctx.fillRect(p.x-p.r*.3,p.y-p.r,p.r*.6,p.r*2)}
      else if(p.k==='ring'){ctx.globalAlpha=1;ctx.strokeStyle=`rgba(${p.col},${a})`;ctx.lineWidth=10*a+1;ctx.beginPath();ctx.ellipse(p.x,p.y,p.r*(.2+q),p.r*(.2+q)*.7,0,0,TAU);ctx.stroke()}
      else if(p.k==='shard'){ctx.globalAlpha=Math.min(1,a*1.6);ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.vx*p.age*.02);if(p.flip)ctx.scale(-1,1);ctx.drawImage(p.img,p.sx,p.sy,p.sw,p.sh,-p.w/2,-p.hh/2,p.w,p.hh);ctx.restore()}
      else{glow('white',p.x,p.y,p.r*(.6+q*.6),a)}
      ctx.globalAlpha=1;
    }
    for(let i=slashes.length-1;i>=0;i--){
      const s=slashes[i];s.age+=dt;if(s.age>.4){slashes.splice(i,1);continue}
      const q=s.age/.4;ctx.lineCap='round';
      for(let k=-1;k<=1;k++){const x0=s.x+90+k*34,y0=s.y-110+k*14,e=Math.min(1,q*3);ctx.strokeStyle=`rgba(255,${60+(k+1)*40},90,${1-q})`;ctx.lineWidth=13*(1-q)+2;ctx.beginPath();ctx.moveTo(x0,y0);ctx.quadraticCurveTo(x0-40,y0+120*e,x0-190*e,y0+210*e);ctx.stroke()}
    }
  }

  /* ---------- камера ---------- */
  const bossW=b=>{const i=IMG[b.key];return b.height*i.width/i.height};
  let panelTop=.62;
  function camera(G,dt){
    const h=G.hero,portrait=H>W*1.15;let tx,tgy,ts;
    if(!h){ts=Math.min(W/(portrait?620:1150),H/700);tgy=H*.8;tx=300+sin(T*.07)*140}
    else if(G.mode!=='run'&&G.boss&&Math.abs(G.boss.x-h.x)<800){
      const b=G.boss,bw=bossW(b),left=Math.min(b.x-440,h.x-130),right=b.x+Math.max(bw/2,150)+20;
      const pn=document.querySelector('.answers'),pr=pn&&pn.parentNode.parentNode.getBoundingClientRect();
      if(pr&&pr.height>60&&pr.top>H*.3){panelTop=pr.top/H} // панель меряется, чтобы арена была сразу над ней
      tgy=H*clamp(panelTop-.07,.45,.68);const top=H<520?56:82;
      ts=Math.min(W/(right-left),(tgy-top)/(Math.max(b.height,240)*1.06),1.25);
      tx=(left+right)/2;
    }else{
      ts=Math.min(W/(portrait?660:1180),H/(H<520?660:750));
      tx=h.x+h.dir*Math.min(140,W/ts*.14)+clamp(h.vx*.08,-40,40);
      const half=W/ts/2;tx=clamp(tx,half-160,(G.level?G.level.length:8600)+200-half);
      tgy=H*(portrait?.72:H<520?.8:.77);
      const lift=-h.y*ts;if(lift>H*.3)tgy+=lift-H*.3;
    }
    if(!cam.init||Math.abs(tx-cam.x)>1600){cam.x=tx;cam.gy=tgy;cam.s=ts;cam.init=true}
    else{const k=1-Math.exp(-dt*5),z=1-Math.exp(-dt*3);cam.x=lerp(cam.x,tx,k);cam.gy=lerp(cam.gy,tgy,k*.8);cam.s=lerp(cam.s,ts,z)}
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
    const gy=cam.gy;
    const sc=Math.max((gy+20)/500,W/1672*.75);
    layer(C.bg,.07,gy-505*sc,sc,true);
    // плывущие облака
    for(let i=0;i<6;i++){const w=W+500,x=((hash(i)*w+T*(5+i*1.5)-cam.x*.03)%w+w)%w-250,y=H*.04+hash(i+7)*gy*.28;glow('white',x,y,90+hash(i+2)*120,.16,16+hash(i)*14);glow('gold',x+40,y+10,80,.18,10)}
    const k=clamp(cam.s*1.1,.4,1.1);
    layer(C.far,.2,gy-190*k,k);
    for(let i=-1;i<8;i++){const x=(i*1150+500-cam.x*.38)*cam.s+W*.3;if(x>-300&&x<W+300){ctx.globalAlpha=.9;ctx.save();ctx.translate(x,gy-52*k);yurt(ctx,0,0,.34*k*(i&1?1:.75));ctx.restore();ctx.globalAlpha=1}}
    layer(C.near,.55,gy-105*k,k);
    ctx.fillStyle=vgrad(ctx,gy-140*k,gy,[[0,'rgba(255,170,90,0)'],[1,'rgba(255,170,90,.22)']]);ctx.fillRect(0,gy-140*k,W,140*k);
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
  function ground(x0,x1,bottom){
    for(let x=Math.floor(x0/480)*480;x<x1;x+=480)ctx.drawImage(C.ground,x,0,481,300);
    if(bottom>298){ctx.fillStyle='#231233';ctx.fillRect(x0,298,x1-x0,bottom-298)}
  }

  /* ---------- объекты уровня ---------- */
  function platformSprite(p){
    const key=p.type+p.w+'x'+p.h;let c=platCache.get(key);if(c)return c;
    const w=p.w,h=p.h;
    c=paint(w+40,h+110,g=>{
      g.translate(20,30);
      if(p.type==='wood'){
        for(const x of[w*.15,w*.85]){g.strokeStyle='#d8b070';g.lineWidth=4;g.beginPath();g.moveTo(x,h);g.quadraticCurveTo(x+6,h+28,x-4,h+44);g.stroke();ell(g,x-4,h+47,6,9,'#b0463c')}
        const n=Math.round(w/42),pw=w/n;for(let i=0;i<n;i++){const x=i*pw;poly(g,[[x+1,0],[x+pw-1,0],[x+pw-2,h],[x+2,h]],i%2?'#a35f38':'#b56d3e','#4b2430',3);g.fillStyle='#e0a262';g.fillRect(x+4,3,pw-8,5);ell(g,x+pw/2,h*.7,3,3,'#3c1c28')}
        g.fillStyle='#4b2430';g.fillRect(-4,h*.42,w+8,5);
      }else if(p.type==='cloud'){
        const puff=(dy,col,k)=>{for(let i=0,n=Math.ceil(w/38);i<=n;i++){const r=(19+hash(i+w)*13)*k;ell(g,clamp(i*w/n,18,w-18),dy+hash(i*5+w)*6,r,r*.72,col)}};
        puff(24,'#a277b8',1.05);puff(18,'#f0b6b4',1);puff(13,'#fff0dc',.84);g.fillStyle='#fffaf0';g.beginPath();g.roundRect?g.roundRect(4,0,w-8,14,7):g.rect(4,0,w-8,14);g.fill();
        for(let x=34;x<w-20;x+=52)horn(g,x,20,17,'#e9b35a');
      }else{
        const pts=[[0,0],[w,0],[w-6,h*.55]];for(let x=w-22;x>10;x-=26)pts.push([x,h+hash(x+w)*(16+28*sin(x/w*Math.PI))]);pts.push([7,h*.6]);
        poly(g,pts,vgrad(g,0,h+44,[[0,'#a9738a'],[.5,'#75496c'],[1,'#3f2248']]),'#2b1235',4);
        for(let x=16;x<w-24;x+=36)poly(g,[[x,h*.3],[x+20,h*.25],[x+13,h*.75]],'rgba(255,195,150,.2)');
        horn(g,w/2,h*.55,24,'#3fd0c2');
        g.fillStyle=vgrad(g,-4,16,[[0,'#ffd966'],[1,'#c07a2c']]);g.beginPath();g.moveTo(-6,0);g.lineTo(w+6,0);for(let x=w+6;x>=-6;x-=14)g.lineTo(x,9+hash(x)*11);g.closePath();g.fill();
        g.strokeStyle='#ffcf55';g.lineWidth=2.5;for(let x=4;x<w;x+=9){g.beginPath();g.moveTo(x,2);g.quadraticCurveTo(x+1,-6,x+hash(x)*12-4,-8-hash(x+2)*11);g.stroke()}
      }
    });
    platCache.set(key,c);return c;
  }
  function levelObjects(L,x0,x1,G){
    for(const w of L.winds||[]){
      if(w.x+w.w<x0||w.x>x1)continue;
      ctx.lineCap='round';
      if(w.type==='up'){
        ctx.fillStyle=vgrad(ctx,w.y,w.y+w.h,[[0,'rgba(90,240,230,0)'],[1,'rgba(90,240,230,.3)']]);ctx.fillRect(w.x,w.y,w.w,w.h);
        for(let i=0;i<22;i++){const q=(T*(.45+hash(i)*.35)+hash(i+5))%1,x=w.x+hash(i+2)*w.w+sin(T*3+i)*10,y=w.y+w.h-q*w.h;ctx.strokeStyle=`rgba(200,255,245,${sin(q*Math.PI)*.85})`;ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+9,y-18,x,y-40);ctx.stroke()}
        ell(ctx,w.x+w.w/2,0,w.w*.5,10,'rgba(90,240,230,.5)');
      }else if(w.on){
        const fade=Math.min(1,(w.t%4)*3,(2.4-w.t%4)*3),dir=Math.sign(w.push)||-1;
        for(let i=0;i<20;i++){const q=(T*(.7+hash(i)*.5)+hash(i+5))%1,x=dir>0?w.x+q*w.w:w.x+w.w-q*w.w,y=w.y+hash(i+2)*w.h;ctx.strokeStyle=`rgba(255,246,220,${sin(q*Math.PI)*.8*fade})`;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x-dir*30,y-8,x-dir*55,y+8,x-dir*90,y);ctx.stroke()}
      }
    }
    for(const p of L.platforms||[]){
      if(p.x+p.w<x0||p.x>x1)continue;
      const bob=p.type==='cloud'?sin(T*1.5+p.x)*2:0;
      if(p.type==='wood'){ctx.strokeStyle='rgba(74,36,48,.8)';ctx.lineWidth=9;ctx.beginPath();ctx.moveTo(p.x+14,p.y+10);ctx.lineTo(p.x+22,0);ctx.moveTo(p.x+p.w-14,p.y+10);ctx.lineTo(p.x+p.w-22,0);ctx.stroke()}
      else if(p.type==='rock')glow('teal',p.x+p.w/2,p.y+p.h+34,p.w*.45,.5,18);
      ctx.drawImage(platformSprite(p),p.x-20,p.y-30+bob);
      if(p.y>-600)ell(ctx,p.x+p.w/2,6,p.w*.42,7,'rgba(40,10,40,.22)');
    }
    for(const s of L.springs||[]){
      if(s.x<x0-80||s.x>x1+80)continue;
      const t=s.t,hh=t<.3?34-sin(t/.3*Math.PI*1.5)*20:34,w=s.w;
      ctx.strokeStyle='#4b2430';ctx.lineWidth=7;ctx.beginPath();for(const d of[-.36,0,.36]){ctx.moveTo(s.x+d*w-14,0);ctx.lineTo(s.x+d*w+14,-hh);ctx.moveTo(s.x+d*w+14,0);ctx.lineTo(s.x+d*w-14,-hh)}ctx.stroke();
      ell(ctx,s.x,-hh,w*.55,13,'#8f2e3c');ell(ctx,s.x,-hh-4,w*.55,11,'#e4553f');ell(ctx,s.x,-hh-5,w*.36,6,'#ffd45c');horn(ctx,s.x,-hh-5,14,'#178c8a');
      glow('gold',s.x,-hh-10,w*.6,.35+sin(T*5)*.15,26);
    }
    for(const s of L.scrolls||[]){
      if(s.taken||s.x<x0-60||s.x>x1+60)continue;
      const y=s.y+sin(T*3+s.x)*6;
      ctx.globalCompositeOperation='lighter';glow('gold',s.x,y,58,.6+sin(T*4+s.x)*.15);ctx.globalCompositeOperation='source-over';
      ctx.save();ctx.translate(s.x,y);ctx.rotate(-.2+sin(T*2+s.x)*.08);
      poly(ctx,[[-19,-22],[19,-22],[19,22],[-19,22]],'#fbe6b4','#6b3a2a',3);for(const d of[-22,22]){poly(ctx,[[-25,d-6],[25,d-6],[25,d+6],[-25,d+6]],'#d89a48','#6b3a2a',3)}horn(ctx,0,1,22,'#14877f');ctx.restore();
      for(let i=0;i<3;i++){const a=T*2+i*2.1+s.x,r=2+sin(T*6+i)*1.5;glow('white',s.x+cos(a)*36,y+sin(a)*24,r*3,.9)}
    }
    for(const w of L.weeds||[]){
      if(w.x<x0-60||w.x>x1+60)continue;
      ell(ctx,w.x,2,w.r,7,'rgba(40,10,40,.3)');
      ctx.save();ctx.translate(w.x,w.y);ctx.rotate(w.rot);ell(ctx,0,0,w.r*.86,w.r*.86,'rgba(110,62,30,.55)');ctx.lineCap='round';
      for(let i=0;i<22;i++){const a=i*2.4,r=w.r*(.55+hash(i)*.45);ctx.strokeStyle=['#6b3a20','#a86a2c','#d9a04a'][i%3];ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(cos(a)*r,sin(a)*r);ctx.quadraticCurveTo(cos(a+1.6)*r*1.1,sin(a+1.6)*r*1.1,cos(a+3)*r*.9,sin(a+3)*r*.9);ctx.stroke()}
      ctx.restore();
    }
    for(const m of L.imps||[])if(m.x>x0-80&&m.x<x1+80)imp(m,G);
  }
  function imp(m,G){
    const dead=m.state==='dead',q=dead?Math.min(1,m.t/.5):0;
    const hop=m.state==='jump',sy=dead?.3:hop?1.14:1+sin(T*9+m.x*.05)*.07,sx=dead?1.5:2-sy;
    const d=G.hero?Math.sign(G.hero.x-m.x)||1:m.dir;
    ell(ctx,m.x,2,30*(1-clamp(-m.y/300,0,.6)),6,'rgba(40,10,40,.35)');
    ctx.save();ctx.translate(m.x,m.y);ctx.globalAlpha=1-q;glow('violet',0,-32,52,.55);ctx.scale(sx,sy);
    const f=i=>sin(T*11+i*2+m.x*.03)*5;
    ctx.beginPath();ctx.moveTo(-27,-22);ctx.bezierCurveTo(-34,-52,-18,-56,-16+f(1),-70);ctx.quadraticCurveTo(-6,-56,0+f(2),-74);ctx.quadraticCurveTo(8,-56,18+f(3),-68);ctx.bezierCurveTo(20,-52,36,-50,27,-22);ctx.quadraticCurveTo(22,-2,0,-4);ctx.quadraticCurveTo(-22,-2,-27,-22);
    ctx.fillStyle=vgrad(ctx,-70,0,[[0,'#b45cf0'],[.55,'#4b1f72'],[1,'#22103f']]);ctx.fill();ctx.strokeStyle='#17082a';ctx.lineWidth=3.5;ctx.stroke();
    for(const k of[-1,1]){poly(ctx,[[k*14,-52],[k*31,-70],[k*25,-45]],'#f2c35a','#3a1640',2);const step=m.state==='walk'?sin(T*12+k*1.6)*5:0;ell(ctx,k*12+step,-3-Math.max(0,step*.6),9,5,'#22103f')}
    for(const k of[-1,1]){const ex=k*10+d*5;if(dead){ctx.strokeStyle='#ffe58a';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(ex-5,-38);ctx.lineTo(ex+5,-28);ctx.moveTo(ex+5,-38);ctx.lineTo(ex-5,-28);ctx.stroke()}else{ell(ctx,ex,-33,7,8,'#ffe58a');ell(ctx,ex+d*2.5,-32,3,4,'#8a1430');poly(ctx,[[ex-k*9,-41],[ex+k*9,-47],[ex+k*9,-42]],'#17082a')}}
    poly(ctx,[[d*5-9,-19],[d*5+9,-19],[d*5+4,-13],[d*5,-17],[d*5-4,-13]],'#ffd7c0','#17082a',1.5);
    ctx.restore();ctx.globalAlpha=1;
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
  function hero(h,G,dt){
    let floor=0;if(G.level)for(const p of G.level.platforms)if(h.x+24>p.x&&h.x-24<p.x+p.w&&p.y>=h.y-2&&p.y<floor)floor=p.y;
    const sh=clamp(1-(floor-h.y)/600,.35,1);ell(ctx,h.x,floor+3,52*sh,11*sh,'rgba(45,12,45,.45)');
    pose.face+=clamp(h.dir-pose.face,-dt*16,dt*16);const face=Math.abs(pose.face)<.25?.25*h.dir:pose.face;
    const sq=h.squash||0,a=h.anim,t=h.animT;
    ctx.save();ctx.translate(h.x,h.y);
    if(G.mode==='run'&&h.inv>0&&a!=='hit')ctx.globalAlpha=.55+.45*Math.abs(sin(T*18));
    glow('gold',0,-95,130,.2);
    if(a==='atk'||a==='hit'||a==='win'){
      let img,k,ax,dx=0,dy=0,sx=1,sy=1,rot=0;
      if(a==='atk'){img=C.atk;k=K*.93;ax=370;const e=t<.12?-t/.12*.5:t<.3?-.5+(t-.12)/.18*1.5:t<.7?1:Math.max(0,1-(t-.7)/.4);dx=e*34;sx=1+e*.04;sy=1-e*.02}
      else if(a==='hit'){img=C.hit;k=K*.92;ax=214;const e=Math.exp(-t*4);dx=-48*Math.min(1,t*12)*e;dy=-24*sin(Math.min(1,t*4)*Math.PI);rot=-.14*e;sy=1-.05*e*sin(t*30)}
      else{img=C.win;k=K*1.13;ax=200;const j=t*7.5,up=Math.abs(sin(j));dy=-up*26*Math.exp(-t*.35);sy=1+(up-.6)*.06;sx=2-sy;if(Math.random()<dt*14)sparks(h.x+R(-70,70),h.y-R(60,230),1,'#ffe27a',60,-60)}
      const ground={atk:603,hit:610,win:612}[a];
      ctx.translate(dx*h.dir,dy);ctx.rotate(rot*h.dir);ctx.scale(face*sx*k,sy*k);
      ctx.drawImage(img,-ax,-ground);
      if(a==='hit'&&t<.3){ctx.globalAlpha=(1-t/.3)*.6;ctx.drawImage(C.flashHit,-ax,-ground)}
      ctx.restore();return;
    }
    // позы ног: бег в противофазе, прыжок с поджатыми ногами, покой в исходной стойке
    let thL=REST.L,thR=REST.R,liftL=0,liftR=0,lean=0,rate=14,bob=0;
    const ph=h.runPhase||0;
    if(a==='run'){thL=sin(ph)*.5;thR=-sin(ph)*.5;liftL=Math.max(0,cos(ph))*46;liftR=Math.max(0,-cos(ph))*46;lean=.075;rate=26;bob=-Math.abs(cos(ph))*9}
    else if(a==='jump'){const up=h.vy<0;thL=up?-.12:-.5;thR=up?.62:.42;liftL=up?34:14;liftR=up?66:28;lean=up?.05:-.02}
    const m=1-Math.exp(-dt*rate);
    pose.thL=lerp(pose.thL,thL,m);pose.thR=lerp(pose.thR,thR,m);pose.liftL=lerp(pose.liftL,liftL,m);pose.liftR=lerp(pose.liftR,liftR,m);pose.lean=lerp(pose.lean,lean,1-Math.exp(-dt*9));
    const L=legPose(C.legL,'L',pose.thL,pose.liftL),Rg=legPose(C.legR,'R',pose.thR,pose.liftR);
    // опорная нога всегда стоит на земле
    const air=a==='jump',dy=air?618-Math.max(L.low+L.lift,Rg.low+Rg.lift):618-Math.max(L.low,Rg.low)+(a==='run'?bob:0);
    const br=a==='idle'?sin(T*2.4):0;
    ctx.rotate(pose.lean*pose.face);ctx.scale(face*K*(1-sq*.7),K*(1+sq));
    ctx.translate(-260,-618+dy);
    // таз под халатом, чтобы между ногами не было просвета
    poly(ctx,[[220,366],[300,366],[312,416],[262,424],[214,416]],'#2b1b1a');
    drawLeg(C.legR,'R',Rg);drawLeg(C.legL,'L',L);
    ctx.save();ctx.translate(260,430);ctx.rotate(a==='run'?sin(ph*2)*.012:br*.004);ctx.scale(1-br*.006,1+br*.012);ctx.translate(-260,-430+br*1.5);ctx.drawImage(C.upper,0,0);ctx.restore();
    ctx.restore();
  }

  /* ---------- боссы ---------- */
  const AURA={zhez:'red',mystan:'green',shoyin:'gold',dau:'violet',aidahar:'red'};
  const dying=new WeakSet();
  function boss(b,h,active,dt){
    const img=C[b.key],hh=b.height,ww=bossW(b),flip=b.flip?-1:1,t=b.animT||0,a=active?b.anim:'idle';
    const toHero=h&&h.x>b.x?1:-1, face=flip*(toHero<0?1:-1);
    if(b.dead&&a==='die'){
      if(!dying.has(b)){dying.add(b);shatter(b,img,ww,hh,face);shake(18)}
      glow('white',b.x,-hh*.5,hh*.6,1-t*1.6);
      if(t<1.2&&Math.random()<dt*40)sparks(b.x+R(-ww,ww)*.35,-R(0,hh*.8),3,'#ffe27a',140,-250);
      return;
    }
    if(b.dead)return;
    let dx=0,rot=0,sx=1,sy=1,flash=0;
    const br=sin(T*(b.key==='dau'?1.6:2.2)+b.x);
    sy+=br*.016;sx-=br*.008;
    if(a==='atk'){
      if(t<.25){const q=t/.25;dx=-toHero*40*q;rot=-toHero*.1*q;sy-=.04*q;sx+=.04*q}
      else if(t<.45){const q=(t-.25)/.2,e=q*q;dx=lerp(-toHero*40,toHero*140,e);rot=lerp(-toHero*.1,toHero*.14,e);sx+=.08*sin(q*Math.PI)}
      else{const q=Math.min(1,(t-.45)/.6),e=1-(1-q)**3;dx=toHero*140*(1-e);rot=toHero*.14*(1-e)}
    }else if(a==='hit'){
      const e=Math.exp(-t*5);dx=-toHero*60*Math.min(1,t*14)*e+sin(t*55)*10*e;rot=-toHero*.09*e;sy-=.07*e*cos(t*22);flash=t<.3?1-t/.3:0;
    }
    ell(ctx,b.x+dx*.8,4,ww*.42,hh*.055,'rgba(35,8,40,.5)');
    ctx.globalCompositeOperation='lighter';
    glow(AURA[b.key],b.x+dx,-hh*.5,ww*.72,.22+br*.05+(a==='atk'&&t<.45?t:0),hh*.62);
    glow('gold',b.x+dx,-hh*.55,ww*.55,.16,hh*.55);
    ctx.globalCompositeOperation='source-over';
    ctx.save();ctx.translate(b.x+dx,2);ctx.rotate(rot);ctx.scale(face*sx,sy);
    // волна горизонтальными полосами: низ неподвижен, верх колышется
    const N=28,sh=img.height/N,dh=hh/N,amp=(b.key==='aidahar'?11:b.key==='mystan'?7:4.5)*(a==='atk'?1.6:1);
    const strips=(src,alpha)=>{ctx.globalAlpha=alpha;for(let i=0;i<N;i++){const v=1-(i+.5)/N,w=Math.pow(v,1.4)*amp,o=sin(T*(b.key==='aidahar'?3:2)-i*(b.key==='aidahar'?.42:.22))*w;ctx.drawImage(src,0,i*sh,img.width,Math.min(sh+1.5,img.height-i*sh),-ww/2+o,-hh+i*dh,ww,dh+(i<N-1?1.5*dh/sh:0))}ctx.globalAlpha=1};
    strips(img,1);
    if(flash>0)strips(C[b.key+'W'],flash*.7);
    ctx.restore();
    if(b.key==='mystan')glow('green',b.x+dx+toHero*ww*.27,-hh*.52,60+sin(T*7)*8,.55);
    if(b.key==='aidahar'&&Math.random()<dt*14)sparks(b.x+R(-ww,ww)*.3,-R(hh*.4,hh*.9),1,'#ff9a3a',50,-160);
    if(a==='atk'&&t>.25&&t<.55&&Math.random()<dt*60)dust(b.x+dx,0,3,160);
  }
  function shatter(b,img,ww,hh,face){
    const nx=9,ny=11,sw=img.width/nx,sh=img.height/ny;
    for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
      const col=face<0?nx-1-i:i,x=b.x-ww/2+(col+.5)*ww/nx,y=-hh+(j+.5)*hh/ny;
      parts.push({k:'shard',img,flip:face<0,sx:i*sw,sy:j*sh,sw,sh,w:ww/nx+1,hh:hh/ny+1,x,y,vx:(x-b.x)*R(.5,1.6)+R(-50,50),vy:R(-320,40),g:520,age:-R(0,.25)*0,life:R(.8,1.5),r:0});
    }
  }

  /* ---------- атмосфера ---------- */
  function atmosphere(dt){
    for(const m of motes){
      const sp=m.leaf?46:14,x=((m.x*(W+80)+T*sp*m.z-cam.x*cam.s*m.z*.25)%(W+80)+(W+80))%(W+80)-40,
        y=((m.y*H+T*(m.leaf?22:-9)*m.z+sin(T+m.p)*18)%H+H)%H;
      if(m.leaf){ctx.save();ctx.translate(x,y);ctx.rotate(T*1.5*m.z+m.p);ctx.scale(1,.35+Math.abs(sin(T*2+m.p))*.65);ctx.globalAlpha=.85;poly(ctx,[[-7*m.z,0],[0,-3.5*m.z],[7*m.z,0],[0,3.5*m.z]],m.p>3?'#ffbe3d':'#d4603a');ctx.restore()}
      else glow('gold',x,y,3+m.z*4,.35+.4*Math.abs(sin(T*1.3+m.p)));
    }
    ctx.globalAlpha=1;
  }

  function draw(G,dt){
    if(!ctx)return;
    dt=dt||0;T+=dt;
    if(innerWidth!==W||innerHeight!==H)resize();
    camera(G,dt);
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.globalAlpha=1;
    background();
    const h=G.hero,s=cam.s;
    shakeAmp*=Math.exp(-dt*7);if(shakeAmp<.3)shakeAmp=0;
    const ox=W/2-cam.x*s+sin(T*71)*shakeAmp,oy=cam.gy+cos(T*89)*shakeAmp*.7;
    ctx.setTransform(dpr*s,0,0,dpr*s,ox*dpr,oy*dpr);
    const x0=cam.x-W/2/s-40,x1=cam.x+W/2/s+40,bottom=(H-cam.gy)/s+40;
    const bosses=typeof BOSSES!=='undefined'?BOSSES:[];
    // пейзажи за аренами
    bosses.forEach(b=>{const lx=b.x+40;if(lx+380<x0||lx-380>x1)return;ctx.globalAlpha=.97;ctx.drawImage(C['land_'+b.land],lx-380,-446);ctx.globalAlpha=1;
      if(b.land==='forge'){glow('gold',lx,-50,140,.4+sin(T*8)*.08+sin(T*13)*.05,90);for(let i=0;i<7;i++){const q=(T*.22+i/7)%1;ctx.globalAlpha=(1-q)*.35;ell(ctx,lx+145+sin(q*6+i)*18+q*70,-395-q*170,16+q*40,13+q*30,'#6d4a68')}ctx.globalAlpha=1}});
    grassRow(x0,x1,26,6,30,34,['#b8662c','#e79b2f','#ffc647'],9,3);
    ground(x0,x1,bottom);
    bosses.forEach(b=>{const ax=b.x-150;if(ax+420<x0||ax-420>x1)return;ctx.drawImage(C.arena,ax-410,-26);
      for(const d of[-390,330]){const x=ax+d;poly(ctx,[[x-11,8],[x-8,-74],[x+8,-74],[x+11,8]],'#6c4a66','#2e1838',3);const f=sin(T*13+x)*4;ctx.globalCompositeOperation='lighter';glow('gold',x,-92,62+f*2,.7);ctx.globalCompositeOperation='source-over';poly(ctx,[[x-12,-76],[x-7,-96],[x+f,-118-f],[x+7,-94],[x+12,-76]],'#ff8a2e');poly(ctx,[[x-6,-76],[x+f*.5,-102],[x+6,-76]],'#ffe27a')}});
    const arenaNear=x=>bosses.some(b=>x>b.x-570&&x<b.x+260);
    ctx.save();
    for(let x=Math.floor(x0/300)*300;x<x1;x+=300)if(!arenaNear(x+150))grassRow(x,x+300,15,3,9,15,['#ffcf4d','#e79b2f','#ffe487'],6,11);
    ctx.restore();
    if(G.level)levelObjects(G.level,x0,x1,G);
    if(h&&G.boss){
      bosses.forEach((b,i)=>{if(i>G.boss.index&&b.x+320>x0&&b.x-320<x1)boss({...b,anim:'idle',animT:0},h,false,dt)});
      if(G.boss.x+420>x0&&G.boss.x-420<x1)boss(G.boss,h,true,dt);
      hero(h,G,dt);
    }else{
      hero({x:cam.x-Math.min(190,W/s*.22),y:0,vy:0,dir:1,anim:'idle',animT:T,runPhase:0},{mode:'menu'},dt);
    }
    drawFx(dt);
    // передний план
    ctx.globalAlpha=.92;
    const fy=(H-cam.gy)/s-55;
    for(let i=Math.floor(x0*1/520);i*520<x1+300;i++){const x=i*520+hash(i)*300-((cam.x*.25)%520);grassRow(x,x+90,17,fy+70,40,50,['#3b1a36','#5a2a35','#80402f'],12,i)}
    ctx.globalAlpha=1;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    atmosphere(dt);
    if(!C.vig||C.vigW!==W||C.vigH!==H){C.vigW=W;C.vigH=H;C.vig=paint(cv.width,cv.height,g=>{const w=cv.width,hh=cv.height,q=g.createRadialGradient(w/2,hh*.46,Math.min(w,hh)*.35,w/2,hh/2,Math.hypot(w,hh)*.62);q.addColorStop(0,'rgba(40,10,60,0)');q.addColorStop(1,'rgba(40,10,60,.46)');g.fillStyle=q;g.fillRect(0,0,w,hh)})}
    ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(C.vig,0,0);
  }
  return {init,draw,fx,shake};
})();
