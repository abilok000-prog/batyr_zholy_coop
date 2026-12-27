// Physics: физика героя и уровень между боссами. Ям нет, земля y=0 сплошная.
// Все платформы односторонние (снизу и сбоку проходимы), поэтому по земле всегда можно дойти до босса.
//
// level (для render.js; y вверх отрицательный):
//  length
//  platforms: {x,y,w,h,type:'rock'|'wood'|'cloud'}  x,y = левый верхний угол
//  springs:   {x,y,w,t}       батут на земле: x = центр, y=0, w = ширина; t = секунд с последнего прыжка (сжатие при t<0.3)
//  winds:     {x,y,w,h,type:'up'|'side',push,on,t}  x,y = левый верхний угол. 'up': восходящий поток (частицы вверх).
//             'side': боковой порыв, push px/с (минус = влево); рисовать, только когда on=true
//  weeds:     {x,y,r,vx,rot,minX,maxX}  перекати-поле: x,y = ЦЕНТР, r = радиус, rot = угол (рад)
//  imps:      {x,y,w,h,vx,vy,dir,kind:'walker'|'hopper',state:'walk'|'jump'|'dead',t,minX,maxX}
//             мелкий злой дух: x,y = ноги по центру; t = секунд в текущем состоянии; 'dead' = раздавлен (0.5 с, потом удаляется)
//  scrolls:   {x,y,taken}     x,y = центр свитка (+10 HP); taken=true не рисовать
//  hero.squash: <0 сплющен (приземление), >0 вытянут (прыжок)
const Physics=(()=>{
  const RUN=460, ACC=3200, AIR_ACC=2200, FRIC=3800, AIR_FRIC=900,
    GRAV=2600, FALL=3400, MAXFALL=1500, JUMP=1060, SPRING=1600, COYOTE=.11, BUFFER=.13;

  function createLevel(BOSSES){
    const L={length:Math.max(8600,BOSSES[BOSSES.length-1].x+600),platforms:[],springs:[],winds:[],weeds:[],imps:[],scrolls:[]};
    const P=(x,y,w,type)=>L.platforms.push({x,y,w,h:type==='cloud'?36:type==='wood'?28:46,type});
    const S=(x,y)=>L.scrolls.push({x,y,taken:false});
    const I=(x,minX,maxX,kind)=>L.imps.push({x,y:0,w:54,h:62,vx:0,vy:0,dir:-1,kind,state:'walk',t:0,minX,maxX});
    const W=(x,minX,maxX,vx)=>L.weeds.push({x,y:-34,r:34,vx,rot:0,minX,maxX});
    const J=x=>L.springs.push({x,y:0,w:100,t:9});
    const V=(x,y,w,h,type,push)=>L.winds.push({x,y,w,h,type,push,on:type==='up',t:0});
    // 1. Разминка: камни ступеньками и первый дух
    P(430,-130,170,'rock'); P(660,-270,190,'rock'); P(900,-140,150,'wood');
    S(515,-180); S(755,-325); I(850,700,1040,'walker');
    // 2. Батут и облака, перекати-поле
    J(2050); P(2150,-430,220,'cloud'); P(2450,-520,160,'cloud'); P(2400,-160,190,'wood');
    S(2260,-485); S(2530,-575); W(2350,1960,2640,-210); I(2560,2250,2650,'hopper');
    // 3. Восходящий поток и деревянные мостки
    V(3620,-620,220,620,'up',0); P(3850,-420,200,'wood'); P(4100,-290,150,'rock'); P(3560,-150,130,'rock');
    S(3730,-500); S(3950,-475); I(3980,3850,4200,'walker'); W(4100,3600,4240,240);
    // 4. Порывы встречного ветра, каменные уступы
    V(5200,-460,600,460,'side',-170); P(5180,-150,160,'rock'); P(5420,-290,160,'rock'); P(5660,-420,180,'rock');
    S(5500,-345); S(5750,-475); I(5400,5180,5560,'hopper'); I(5750,5600,5850,'walker');
    // 5. Финальный путь: всё вместе
    P(6780,-150,170,'wood'); J(7030); P(7120,-440,200,'cloud'); V(7340,-600,180,600,'up',0); P(7380,-280,170,'rock');
    S(6865,-200); S(7220,-495); S(7430,-560); W(7200,6800,7540,-260); I(6920,6780,7000,'walker'); I(7450,7250,7550,'hopper');
    return L;
  }

  const clamp=(v,a,b)=>v<a?a:v>b?b:v;
  const toward=(v,t,d)=>v<t?Math.min(t,v+d):Math.max(t,v-d);
  const anim=(h,a)=>{if(h.anim!==a){h.anim=a;h.animT=0}};

  function hurt(h,dmg,fromX){
    h.hp=Math.max(0,h.hp-dmg); h.inv=1.3; h.hurtT=.25;
    h.vx=h.x<fromX?-380:380; h.vy=-480; h.onGround=false; h.coyote=0; h.jumping=false;
    Render.fx('hurt',h.x,h.y-h.h*.5); UI.sfx('hurt');
  }
  function bounce(h,v){
    h.vy=-v; h.onGround=false; h.coyote=0; h.buffer=0; h.jumping=false; h.squash=.22;
  }

  function update(G,dt){
    const h=G.hero, L=G.level, I=G.input;
    h.inv=Math.max(0,(h.inv||0)-dt); h.hurtT=Math.max(0,(h.hurtT||0)-dt);
    h.coyote=h.onGround?COYOTE:Math.max(0,(h.coyote||0)-dt);
    h.buffer=I.jumpPressed?BUFFER:Math.max(0,(h.buffer||0)-dt);
    h.squash=toward(h.squash||0,0,1.6*dt);

    // бег
    const move=h.hurtT>0?0:(I.right?1:0)-(I.left?1:0);
    if(move){
      h.dir=move;
      const a=(h.onGround?ACC:AIR_ACC)*(h.vx*move<0?1.7:1);
      h.vx=toward(h.vx,move*RUN,a*dt);
    }else if(h.hurtT<=0) h.vx=toward(h.vx,0,(h.onGround?FRIC:AIR_FRIC)*dt);

    // прыжок: буфер нажатия + coyote time
    if(h.buffer>0&&h.coyote>0&&h.hurtT<=0){
      h.vy=-JUMP; h.jumping=true; h.onGround=false; h.coyote=h.buffer=0; h.squash=.18;
      Render.fx('dust',h.x,h.y); UI.sfx('jump');
    }
    // переменная высота (отпустил — прыжок короче) и мягкая вершина
    let g=h.vy<0?GRAV:FALL;
    if(h.jumping&&h.vy<0&&!I.jump) g=GRAV*2.6;
    else if(I.jump&&Math.abs(h.vy)<140) g*=.6;
    h.vy=Math.min(MAXFALL,(h.vy||0)+g*dt);

    // ветер
    let drift=0;
    for(const w of L.winds){
      w.t+=dt; if(w.type==='side') w.on=w.t%4<2.4;
      if(!w.on||h.x<w.x||h.x>w.x+w.w||h.y-h.h*.5<w.y||h.y-h.h*.5>w.y+w.h) continue;
      if(w.type==='side') drift+=w.push;
      else if(!h.onGround&&h.vy>-520){h.jumping=false; h.vy=Math.max(-520,h.vy-(I.jump?4600:3100)*dt)} // не гасит сильный прыжок
    }

    const px=h.x, py=h.y, was=h.onGround, impact=h.vy;
    h.x=clamp(h.x+(h.vx+drift)*dt,40,L.length-40);
    h.y+=h.vy*dt; h.onGround=false;
    if(h.vy>=0){
      let floor=h.y>=0?0:null;
      for(const p of L.platforms)
        if(py<=p.y+.5&&h.y>=p.y&&h.x+h.w*.4>p.x&&h.x-h.w*.4<p.x+p.w&&(floor===null||p.y<floor)) floor=p.y;
      if(floor!==null){
        h.y=floor; h.vy=0; h.onGround=true; h.jumping=false;
        if(!was&&impact>350){h.squash=-clamp(impact/4500,.08,.3); Render.fx('land',h.x,h.y); UI.sfx('land')}
      }
    }

    // батуты
    for(const s of L.springs){
      s.t+=dt;
      if(h.vy>=0&&h.y>-24&&Math.abs(h.x-s.x)<s.w*.5+h.w*.2){
        s.t=0; bounce(h,SPRING); Render.fx('dust',s.x,0); UI.sfx('jump');
      }
    }

    // перекати-поле: сверху отпрыгиваем без урона, сбоку лёгкий урон
    for(const w of L.weeds){
      w.x+=w.vx*dt; w.rot+=w.vx/w.r*dt;
      if(w.x<w.minX){w.x=w.minX; w.vx=Math.abs(w.vx)} else if(w.x>w.maxX){w.x=w.maxX; w.vx=-Math.abs(w.vx)}
      if(Math.abs(h.x-w.x)>h.w*.4+w.r*.8||h.y<w.y-w.r||h.y-h.h>w.y+w.r) continue;
      if(h.vy>0&&py<=w.y-w.r*.4){bounce(h,I.jump?950:700); Render.fx('dust',w.x,w.y); UI.sfx('jump')}
      else if(h.inv<=0) hurt(h,4,w.x);
    }

    // духи
    for(const m of L.imps){
      m.t+=dt; if(m.state==='dead') continue;
      const speed=m.kind==='hopper'?110:80;
      if(m.state==='walk'&&m.kind==='hopper'&&m.t>1.4){m.state='jump'; m.t=0; m.vy=-720}
      m.vx=m.dir*speed; m.x+=m.vx*dt;
      if(m.x<m.minX){m.x=m.minX; m.dir=1} else if(m.x>m.maxX){m.x=m.maxX; m.dir=-1}
      if(m.state==='jump'){
        m.vy+=GRAV*dt; m.y+=m.vy*dt;
        if(m.y>=0){m.y=0; m.vy=0; m.state='walk'; m.t=0}
      }
      if(Math.abs(h.x-m.x)>(h.w+m.w)*.45||h.y<m.y-m.h||h.y-h.h>m.y) continue;
      if(h.vy>0&&py<=m.y-m.h*.4){
        m.state='dead'; m.t=0; m.vx=m.vy=0; bounce(h,I.jump?1000:750);
        Render.fx('stomp',m.x,m.y-m.h*.5); UI.sfx('stomp');
      }else if(h.inv<=0){ m.dir=m.x<h.x?-1:1; hurt(h,8,m.x); }
    }
    L.imps=L.imps.filter(m=>m.state!=='dead'||m.t<.5);

    // свитки
    for(const s of L.scrolls){
      if(s.taken||Math.abs(h.x-s.x)>55||s.y<h.y-h.h-25||s.y>h.y+10) continue;
      s.taken=true; h.hp=Math.min(h.maxHp,h.hp+10); Render.fx('heal',s.x,s.y); UI.sfx('scroll');
    }

    // анимация
    const dx=Math.abs(h.x-px);
    if(h.onGround&&dx>.5){
      const step=Math.floor((h.runPhase||0)/Math.PI);
      h.runPhase=(h.runPhase||0)+dx*.026;
      if(Math.floor(h.runPhase/Math.PI)!==step&&Math.abs(h.vx)>300) Render.fx('dust',h.x-h.dir*20,h.y);
    }
    anim(h,h.hurtT>0?'hit':!h.onGround?'jump':dx>.5&&Math.abs(h.vx)>30?'run':'idle');
    // перед боем (main.js перестаёт вызывать update) не оставлять сжатие и мигание
    if(G.boss&&h.x>G.boss.x-330){h.squash=0; h.inv=0}
  }
  return {createLevel,update};
})();
