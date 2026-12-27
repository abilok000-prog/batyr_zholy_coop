// weapons.js: он екі пәннің қаруы. Әр қару — WEAPONS кестесіндегі бір жол: қимыл адымдары (steps) мен тиген сәттегі әрекеті (hit).
// Ұшатын, жерде қалатын нәрселер — L.arms тізімінде, оларды FLY кестесі қозғайды.
import {THREE,rnd,clamp,angLerp,CLIPS} from './core.js';
import {hurtBoss} from './bosses.js';
import {muzzle} from './look.js';
import * as PH from './physics.js';
import * as VX from './vfx.js';
import {FX,shake,dist,face,targets,hurtEnemy} from './fight.js';
const sfx=(n,p)=>UI.sfx(n,p);
const T=new THREE.Vector3();

/* ---------- ортақ құралдар ---------- */
// зиян: моб та, жалмауыз да бір жолмен. opt: push — итеру күші, hold — байлап ұстау (с), dot — у (селт еткізбейді)
function deal(G,o,dmg,fx,fz,heavy=false,opt){
  const d=Math.max(1,Math.round(dmg*(1+.25*G.power)));
  if(o===G.boss)hurtBoss(G,d,heavy,fx,fz,opt);else hurtEnemy(G,o,d,fx,fz,heavy,opt);
}
const high=(G,o)=>o===G.boss&&o.y>2.5;                                              // айдаһар биікте ұшып жүр
const body=(G,o)=>o===G.boss&&o.state!=='open'?(o.index===4?6:o.height*.5):o.radius; // қалқан денеден үлкен
const chest=(G,o)=>(o.y||0)+(o===G.boss?Math.min(3.2,o.height*.36):1.15*o.k.scale);
// қарудың ұшы; модель әлі дайын болмаса — қолдың тұсы
function tip(h,ahead=.55){muzzle(h.actor,T);if(!(Math.hypot(T.x-h.x,T.z-h.z)<3))T.set(h.x+Math.sin(h.dir)*ahead,h.y+1.35,h.z+Math.cos(h.dir)*ahead);T.y=Math.max(T.y,h.y+.5);return T}
// нысана: ұсталған жау, болмаса ең жақыны (қашықтан ататын қару камера қараған жақты артық көреді)
export function aim(G,W){
  const h=G.hero,L=G.lock,all=targets(G);if(L&&all.includes(L)&&dist(L,h)-L.radius<W.range*1.2)return L;
  let best=null,bd=1e9;for(const o of all){const d=dist(o,h)-o.radius;if(d>W.range)continue;const q=W.far?d+3.5*(1-Math.cos(face(h,o)-(h.view??h.dir))):d;if(q<bd){bd=q;best=o}}
  return best;
}
// нысанаға дейінгі нүкте; нысана жоқ болса — алдындағы жер
const spot=(h,o,far)=>{const d=o?Math.min(far,dist(h,o)):far*.7;return [h.x+Math.sin(h.dir)*d,h.z+Math.cos(h.dir)*d]};
// түзу сәуле: ең жақын жау не кедергі
function ray(G,x,z,dx,dz,max){
  let o=null,d=max;
  for(const e of targets(G)){const ax=e.x-x,az=e.z-z,a=ax*dx+az*dz,q=Math.abs(ax*dz-az*dx),r=body(G,e)+.25;if(a<=-r||q>=r)continue;const n=Math.max(.2,a-Math.sqrt(r*r-q*q)*.8);if(n<d){d=n;o=e}}
  for(let s=.6;s<d;s+=.6){const px=x+dx*s,pz=z+dz*s;if(PH.insideSolid(px,1.2,pz)||PH.propAt(px,pz,.2,.7))return {o:null,d:s}}
  return {o,d};
}
// ұшқан зат тиген бірінші жау
const touch=(G,x,z,r,skip)=>targets(G).find(o=>!skip?.has(o)&&Math.hypot(o.x-x,o.z-z)<body(G,o)+r);

// қолмен сермеу: доға (cos) не түзу сызық (wide). Тигені болса true
function melee(G,h,S,{reach,cos=.35,wide=0,light=false}){
  const fx=Math.sin(h.dir),fz=Math.cos(h.dir),n=h.combo;let any=false;
  for(const o of targets(G)){
    if(high(G,o))continue;
    const dx=o.x-h.x,dz=o.z-h.z,d=Math.hypot(dx,dz)||.01,al=dx*fx+dz*fz;
    if(wide?al<-.3||al>reach+o.radius||Math.abs(dx*fz-dz*fx)>wide+o.radius:d>reach+o.radius||al/d<(d<1.4+o.radius?-.1:cos))continue;
    const px=o.x-dx/d*o.radius*.7,pz=o.z-dz/d*o.radius*.7,b=o===G.boss;
    if(!b||o.state==='open')VX.slashHit(px,b?1.7:(o.y||0)+1.3,pz,fx,fz,S.heavy?3:n);
    deal(G,o,S.dmg,fx,fz,S.heavy);any=true;
  }
  const broke=PH.breakArc(h.x,h.z,fx,fz,wide?reach*.8:reach,S.heavy?7:4.5);
  if(any){FX.hitstop=S.heavy?.12:.05;shake(S.heavy?.5:.17)}else if(broke){FX.hitstop=.03;shake(.15)}
  return any;
}

/* ---------- қарулар ----------
   range — нысана іздейтін қашықтық; far — қашықтан соғады; free — соғып тұрып жүре алатын жылдамдық (үстіңгі дене бөлек қимылдайды)
   steps: clip, dur — ұзақтығы, at — тиетін сәті, next — келесі соққыға өтетін сәті (dur үлесі), dmg, go — алға ұмтылуы, heavy — ауыр */
export const WEAPONS={
  sabre:{range:3.6,trail:[0x38e0d8,0x5a96ff,0xffb030],
    steps:[{clip:'h1',dur:.42,at:.26,next:.68,dmg:11,go:3.5},{clip:'h2',dur:.42,at:.42,next:.68,dmg:11,go:3.5},{clip:'h3',dur:.6,at:.55,next:1,dmg:20,go:3.5,heavy:true}],
    start(G,h){sfx('swing'+h.combo)},
    hit(G,h,S){const x=h.x+Math.sin(h.dir)*1.9,z=h.z+Math.cos(h.dir)*1.9,any=melee(G,h,S,{reach:2.7});
      if(S.heavy){PH.blast(x,z,3,4);if(!any){VX.shock(x,z,2.4,0xffe9a0,0xff9a30,.35);VX.dust(x,z,6,3)}}}},

  spear:{range:5.4,
    steps:[{clip:'lunge',dur:.44,at:.4,next:.7,dmg:11,go:6},{clip:'cast',dur:.4,at:.38,next:.72,dmg:11,go:4},{clip:'lunge',dur:.64,at:.42,next:1,dmg:21,go:9,heavy:true}],
    start(G,h,S){sfx(S.heavy?'swing3':'swing1',{rate:S.heavy?.85:1.2})},
    hit(G,h,S){const dx=Math.sin(h.dir),dz=Math.cos(h.dir),L=S.heavy?5.2:4.3,y=h.y+1.25;
      melee(G,h,S,{reach:L,wide:S.heavy?.75:.55});
      VX.streak(h.x+dx*.6,y,h.z+dz*.6,dx,dz,L,0xffb850,S.heavy?.21:.16);
      if(S.heavy){VX.arc(1,h.x+dx*2,y,h.z+dz*2,h.dir,{v:15,life:.24,r0:.35,r1:1.2,tilt:Math.PI/2,c0:0xfff2c8,c1:0xffa030});PH.blast(h.x+dx*3,h.z+dz*3,2.6,4)}}},

  rifle:{range:15,far:true,free:5.4,
    steps:[{clip:'scast',pose:.73,dur:.13,at:0,next:1,dmg:4}],
    hit(G,h,S){const o=h.tg,p=tip(h),x=p.x,y=p.y,z=p.z,q=(o?Math.atan2(o.x-x,o.z-z):h.dir)+rnd(-.018,.018),dx=Math.sin(q),dz=Math.cos(q),r=ray(G,x,z,dx,dz,W(h).range+3),ty=r.o?chest(G,r.o)+rnd(-.3,.3):1.1,ex=x+dx*r.d,ez=z+dz*r.d;
      VX.tracer(x,y,z,ex,ty,ez);VX.muzzleFlash(x,y,z,dx,dz,0x8ae8ff);if((h.shots=(h.shots||0)+1)%2)VX.flash(x,y,z,0x8ae8ff,22,.09);
      h.actor.jolt(-Math.sin(h.dir),-Math.cos(h.dir),.09);shake(.06);sfx('shot');
      if(r.o)deal(G,r.o,S.dmg,dx,dz,false,{push:.35});
      if(r.d<W(h).range+3){VX.tick(ex,ty,ez,0xffffff,0x58dcff,4);PH.breakIn(ex,ez,.35,dx,dz,4)}}},

  tesla:{range:11,far:true,free:4.4,
    steps:[{clip:'cast',dur:.48,at:.42,next:1,dmg:15},{clip:'scast',dur:.48,at:.42,next:1,dmg:15}],
    start(G,h){const p=tip(h);VX.puff(VX.GLOW,p.x,p.y,p.z,{life:.2,s0:.2,s1:1.1,c0:0x5a90ff})},
    hit(G,h,S){const p=tip(h),b=G.boss,done=new Set();let x=p.x,y=p.y,z=p.z,o=h.tg,k=1;
      sfx('zap');VX.flash(x,y,z,0x6a9cff,60,.2);VX.puff(VX.GLOW,x,y,z,{life:.14,s0:1.3,s1:.4,c0:0x7aa4ff});shake(.12);
      if(!o){const [gx,gz]=spot(h,null,8);VX.lightning(x,y,z,gx,.1,gz,{life:.2,w:.2,n:9,amp:.5});VX.tick(gx,.2,gz,0xffffff,0x5a90ff,8);PH.breakIn(gx,gz,1.3,0,0,5);return}
      PH.breakIn(o.x,o.z,1,0,0,5);
      for(let n=0;n<3&&o;n++){ // бір жаудан келесісіне секіреді
        done.add(o);const ty=chest(G,o),sh=body(G,o)-o.radius,l=Math.hypot(o.x-x,o.z-z)||1,ex=o.x-(o.x-x)/l*sh,ez=o.z-(o.z-z)/l*sh;
        VX.lightning(x,y,z,ex,ty,ez,{life:.24,w:.22,n:9,amp:.45,branch:n===0});VX.arcTo(x,y,z,ex,ty,ez);deal(G,o,S.dmg*k,(o.x-x)/l,(o.z-z)/l,false,{push:.5});if(o===b&&b.state==='open')b.shock=Math.max(b.shock,.25);
        x=ex;y=ty;z=ez;k=n?.5:.7;let nx=null,bd=6.5;for(const e of targets(G)){if(done.has(e))continue;const d=Math.hypot(e.x-x,e.z-z)-e.radius;if(d<bd){bd=d;nx=e}}o=nx}}},

  poison:{range:10,far:true,free:4,
    steps:[{clip:'pound',from:.06,to:.5,dur:.62,at:.5,next:1,dmg:10}],
    start(){sfx('jump',{rate:.9})},
    hit(G,h,S){const p=tip(h),o=h.tg,[x,z]=o?[o.x-(o.x-h.x)/dist(o,h)*(body(G,o)-.2),o.z-(o.z-h.z)/dist(o,h)*(body(G,o)-.2)]:spot(h,null,8),t=clamp(Math.hypot(x-p.x,z-p.z)/15,.24,.6);
      throwOut(G,{kind:'flask',x0:p.x,y0:p.y,z0:p.z,x,z,T:t,dmg:S.dmg});sfx('swing1',{rate:.8,vol:.6})}},

  vine:{range:9,far:true,
    steps:[{clip:'sraise',dur:.58,at:.4,next:.95,dmg:17},{clip:'hraise',dur:.58,at:.36,next:.95,dmg:17}],
    hit(G,h,S){const L=9;sfx('vine');row(G,h,'thorn',[0],L,S,{hold:.75,r:.95,life:.95,gap:.024});shake(.12)}},

  earth:{range:8,far:true,
    steps:[{clip:'pound',from:.02,to:.75,dur:.56,at:.45,next:.92,dmg:16},{clip:'sslam',from:.35,to:1.2,dur:.74,at:.45,next:.95,dmg:22,heavy:true}],
    hit(G,h,S){sfx('rock',{rate:S.heavy?.9:1.15,vol:.8});sfx('stomp',{vol:.6});shake(S.heavy?.4:.22);VX.dust(h.x+Math.sin(h.dir),h.z+Math.cos(h.dir),6,3);
      row(G,h,'spike',S.heavy?[-.42,0,.42]:[0],S.heavy?6.5:8,S,{r:1.05,life:.7,gap:.026})}},

  blade:{range:10,far:true,free:5,
    ready:G=>!G.level.arms.some(a=>a.kind==='blade'),
    steps:[{clip:'h1',dur:.4,at:.42,next:1,dmg:17}],
    start(G,h){sfx('swing1',{rate:.9})},
    hit(G,h,S){const p=tip(h),o=h.tg,d=o?Math.min(11,dist(h,o)+2.2):8;throwOut(G,{kind:'blade',x:p.x,y:1.15,z:p.z,dir:h.dir,left:d,spin:0,back:false,hits:new Set(),dmg:S.dmg,snd:0});sfx('blade')}},

  stars:{range:11,far:true,free:5,
    steps:[{clip:'h1',dur:.44,at:.4,next:.85,dmg:3.7,n:3},{clip:'h2',dur:.44,at:.42,next:.85,dmg:3.7,n:3},{clip:'cast',dur:.62,at:.34,next:1,dmg:3.7,n:5}],
    start(G,h){sfx('swing2',{rate:1.3,vol:.7})},
    hit(G,h,S){const p=tip(h),near=targets(G).filter(o=>dist(o,h)-o.radius<11).sort((a,b)=>a===h.tg?-1:b===h.tg?1:dist(a,h)-dist(b,h));sfx('star');
      for(let i=0;i<S.n;i++){const k=i-(S.n-1)/2,a=h.dir+k*(S.n>3?.2:.24);throwOut(G,{kind:'star',x:p.x,y:p.y,z:p.z,dir:a,tg:near.length?near[Math.min(Math.abs(k)|0,near.length-1)]:null,dmg:S.dmg})}}},

  quill:{range:7.5,far:true,free:4.4,
    steps:[{clip:'h1',dur:.52,at:.4,next:.95,dmg:16,roll:.3},{clip:'h2',dur:.52,at:.42,next:.95,dmg:16,roll:-.3}],
    start(G,h,S){sfx('swing2',{rate:.75,vol:.5})},
    hit(G,h,S){const dx=Math.sin(h.dir),dz=Math.cos(h.dir),x=h.x+dx*.9,z=h.z+dz*.9;sfx('ink');
      VX.arc(0,x,1.05,z,h.dir,{v:17,life:.5,r0:1.5,r1:2.7,tilt:-.62,roll:S.roll,c0:0x140e4a,c1:0x6a5cff});
      throwOut(G,{kind:'ink',x,z,dx,dz,v:17,w0:1.2,w1:2.1,life:.47,hits:new Set(),dmg:S.dmg})}},

  voice:{range:7.5,far:true,free:4,
    steps:[{clip:'scast',dur:.5,at:.36,next:1,dmg:15},{clip:'scast',dur:.5,at:.36,next:1,dmg:15},{clip:'scast',dur:.56,at:.36,next:1,dmg:17,heavy:true}],
    hit(G,h,S){const p=tip(h),dx=Math.sin(h.dir),dz=Math.cos(h.dir),x=p.x,y=Math.max(1.3,p.y),z=p.z,c=S.heavy?0xff6a9a:0x40c8ff;sfx('horn',{rate:S.heavy?.8:1});shake(S.heavy?.3:.12);
      for(let i=0;i<3;i++)VX.arc(1,x+dx*i*.5,y,z+dz*i*.5,h.dir,{v:15-i*2.4,life:.46,r0:.3+i*.1,r1:2.6-i*.35,tilt:Math.PI/2,c0:0xffffff,c1:c});
      for(let i=0;i<7;i++){const a=h.dir+rnd(-.5,.5),v=rnd(9,17);VX.letter(x+dx*.4,y+rnd(-.1,.3),z+dz*.4,Math.sin(a)*v,rnd(-.4,2.2),Math.cos(a)*v,rnd(.26,.38),c)}
      throwOut(G,{kind:'cone',x:h.x,z:h.z,dir:h.dir,r:.5,max:7.6,v:19,hits:new Set(),dmg:S.dmg,heavy:S.heavy});h.actor.jolt(-dx,-dz,.35)}},

  gavel:{range:3.8,
    steps:[{clip:'h3',dur:.98,at:.52,next:1,dmg:33,go:3.2,heavy:true},{clip:'sslam',from:.2,to:1.4,dur:.98,at:.46,next:1,dmg:33,go:3.2,heavy:true}],
    start(G,h){sfx('swing3',{rate:.68})},
    hit(G,h,S){const dx=Math.sin(h.dir),dz=Math.cos(h.dir),x=h.x+dx*2,z=h.z+dz*2,R=4.4,near=new Set(targets(G).filter(o=>Math.hypot(o.x-x,o.z-z)<1.5+o.radius));
      melee(G,h,S,{reach:2.9,cos:.5});
      for(const o of targets(G)){const ax=o.x-x,az=o.z-z,d=Math.hypot(ax,az)||.01;if(near.has(o)||high(G,o)||d>R+o.radius)continue;deal(G,o,S.dmg*.45,ax/d,az/d,true)}
      VX.shock(x,z,R*1.15,0xfff0c0,0xffa030,.45);VX.shock(x,z,R*.7,0xffffff,0xd88a30,.3);VX.dust(x,z,14,7,0xd8b98a,.9);VX.flash(x,1,z,0xffc060,60,.25);
      PH.debris(x,.4,z,5,['chunk'],[0x9a866a,0x7a6a54],0,0,4,6);PH.blast(x,z,R,8,2);sfx('gavel');shake(.65);FX.hitstop=.1}}
};
const W=h=>WEAPONS[h.arm]||WEAPONS.sabre;

/* ---------- ұшатын және жерде қалатын нәрселер: true қайтарса, жоғалады ---------- */
const throwOut=(G,o)=>{o.t=0;G.level.arms.push(o);return o};
// жерден шығатын үшкірлер қатары: angs — бағыттардың ауытқуы, әр нүктенің өз кідірісі бар
function row(G,h,look,angs,L,S,{hold=0,r=1,life=.8,gap=.025}){
  const pts=[];for(const a of angs){const q=h.dir+a,n=Math.round(L/.85);for(let i=0;i<n;i++){const d=1.35+i*.85,x=h.x+Math.sin(q)*d+rnd(-.16,.16),z=h.z+Math.cos(q)*d+rnd(-.16,.16);if(PH.insideSolid(x,.6,z))break;
    pts.push({x,z,at:i*gap,ry:rnd(0,6.28),rx:rnd(-.22,.22),rz:rnd(-.22,.22),s:(look==='spike'?.62+i/n*.5:.8+i/n*.3)*rnd(.85,1.15),up:false})}}
  throwOut(G,{kind:'row',look,pts,life,r,hold,hits:new Set(),dmg:S.dmg,heavy:S.heavy,dx:Math.sin(h.dir),dz:Math.cos(h.dir)});
}
const FLY={
  row(G,a){let on=false;
    for(const p of a.pts){const t=a.t-p.at;if(t<0){on=true;continue}
      if(!p.up){p.up=true;const rock=a.look==='spike';if(Math.random()<.7)VX.dust(p.x,p.z,2,2.4,rock?0xc9ad84:0x7a9a58,.6);if(rock&&Math.random()<.4)VX.sparks(p.x,.3,p.z,3,0xe8d0a8,0x8a6a4a,0,1,0,.6,5,.12);PH.breakIn(p.x,p.z,.8,a.dx,a.dz,6);
        for(const o of targets(G)){if(a.hits.has(o)||high(G,o)||Math.hypot(o.x-p.x,o.z-p.z)>o.radius+a.r)continue;a.hits.add(o);deal(G,o,a.dmg,a.dx,a.dz,a.heavy,{hold:a.hold,push:a.hold?.25:1});VX.tick(o.x,1,o.z,0xffffff,rock?0xffc070:0x9aff60,7);FX.hitstop=Math.max(FX.hitstop,a.heavy?.07:.04)}}
      if(t>a.life)continue;on=true;
      const k=t<.09?t/.09*1.18:t<.15?1.18-(t-.09)*3:clamp((a.life-t)/.22,0,1);VX.shape(a.look,p.x,-.12,p.z,p.ry,p.rx,p.rz,p.s,p.s*Math.max(.02,k))}
    return !on},
  flask(G,a,dt){const k=Math.min(1,a.t/a.T),x=a.x0+(a.x-a.x0)*k,z=a.z0+(a.z-a.z0)*k,y=a.y0+(.35-a.y0)*k+k*(1-k)*(2.4+a.T*4),hit=k>=1||k>.3&&PH.insideSolid(x,y,z);
    VX.shape('flask',x,y,z,a.t*7,a.t*11,0,1.15);VX.puff(VX.GLOW,x,y,z,{life:.22,s0:.55,s1:.1,c0:0x70ff40});
    if(!hit)return false;
    sfx('flask',{x,z});VX.splash(x,.4,z,0x86ff4a,0x2c7a18);VX.flash(x,1,z,0x7aff50,50,.3);PH.breakIn(x,z,1.4,0,0,5);
    for(const o of targets(G)){const dx=o.x-x,dz=o.z-z,d=Math.hypot(dx,dz)||.01;if(d<body(G,o)+1.9&&!high(G,o))deal(G,o,a.dmg,dx/d,dz/d,false,{push:.4})}
    const old=G.level.arms.filter(q=>q.kind==='pool');if(old.length>2)old[0].t=99;
    throwOut(G,{kind:'pool',x,z,r:2.3,life:3.2,fx:VX.puddle(x,z,2.7,3.2,0x66e038)});return true},
  pool(G,a){ // у: ішінде тұрған жау уланады, шыққан соң да біраз жейді
    if(Math.random()<.3){const q=rnd(0,6.28),d=rnd(0,a.r*.8);VX.puff(VX.FIRE,a.x+Math.sin(q)*d,.15,a.z+Math.cos(q)*d,{v:[0,rnd(.6,1.5),0],life:rnd(.5,.9),s0:.18,s1:rnd(.4,.8),c0:0x9aff50,c1:0x2a6a1a,a:.4,solid:true})}
    for(const o of targets(G))if(!(o===G.boss&&o.state!=='open')&&!high(G,o)&&Math.hypot(o.x-a.x,o.z-a.z)<a.r+o.radius)o.venom=1.6;
    if(a.t<a.life)return false;if(a.t>90)a.fx.t=Math.max(a.fx.t,a.fx.life*.9);return true},
  blade(G,a,dt){const h=G.hero,v=a.back?21:20-Math.max(0,1.4-a.left)*6;
    if(a.back)a.dir=face(a,h);else{a.left-=v*dt;const o=h.tg;if(o&&!a.hits.has(o)&&o.state!=='dead')a.dir=angLerp(a.dir,face(a,o),1-Math.exp(-9*dt))}
    a.x+=Math.sin(a.dir)*v*dt;a.z+=Math.cos(a.dir)*v*dt;a.spin+=dt*24;
    VX.shape('blade',a.x,a.y,a.z,a.spin,.16,0,.92);for(let i=0;i<2;i++){const q=a.spin+i*3.14;VX.puff(VX.GLOW,a.x+Math.sin(q)*.8,a.y,a.z+Math.cos(q)*.8,{life:.2,s0:.5,s1:.08,c0:0xa8f4ff,c1:0x1a90d0})}
    if((a.snd-=dt)<=0){a.snd=.22;sfx('swing2',{x:a.x,z:a.z,rate:1.35,vol:.35})}
    PH.breakIn(a.x,a.z,.7,Math.sin(a.dir),Math.cos(a.dir),6);
    for(let o;o=touch(G,a.x,a.z,.85,a.hits);){a.hits.add(o);const fx=Math.sin(a.dir),fz=Math.cos(a.dir);deal(G,o,a.dmg,fx,fz,false,{push:.6});VX.tick(a.x,1.2,a.z,0xffffff,0x40d8ff,9);shake(.14);FX.hitstop=Math.max(FX.hitstop,.03)}
    if(!a.back){if(a.left<=0||PH.insideSolid(a.x,1,a.z)){a.back=true;a.hits.clear()}}
    else if(Math.hypot(a.x-h.x,a.z-h.z)<1||a.t>2.2){sfx('hitmetal',{rate:1.5,vol:.35});VX.tick(h.x+Math.sin(h.dir)*.5,1.2,h.z+Math.cos(h.dir)*.5,0xffffff,0x40d8ff,5);return true}
    return false},
  star(G,a,dt){const o=a.tg;if(o&&a.t>.07&&targets(G).includes(o)){const d=Math.atan2(Math.sin(face(a,o)-a.dir),Math.cos(face(a,o)-a.dir));a.dir+=clamp(d,-7*dt,7*dt);a.y+=(chest(G,o)-a.y)*Math.min(1,dt*5)}
    a.x+=Math.sin(a.dir)*23*dt;a.z+=Math.cos(a.dir)*23*dt;VX.shape('star',a.x,a.y,a.z,a.t*20,.5,0,1.5);VX.puff(VX.GLOW,a.x,a.y,a.z,{life:.2,s0:.55,s1:.06,c0:0xffd860,c1:0xff7a20});
    const e=touch(G,a.x,a.z,.35);if(e)deal(G,e,a.dmg,Math.sin(a.dir),Math.cos(a.dir),false,{push:.45});
    if(e||PH.breakIn(a.x,a.z,.3,Math.sin(a.dir),Math.cos(a.dir),4)||a.t>.62||PH.insideSolid(a.x,a.y,a.z)){VX.tick(a.x,a.y,a.z,0xfff6c0,0xffa020,6);return true}
    return false},
  ink(G,a,dt){a.x+=a.dx*a.v*dt;a.z+=a.dz*a.v*dt;const k=a.t/a.life,w=a.w0+(a.w1-a.w0)*k,s=rnd(-1,1);
    VX.puff(VX.FIRE,a.x+a.dz*w*s,rnd(.4,1.4),a.z-a.dx*w*s,{v:[a.dx*4,rnd(0,1.5),a.dz*4],life:rnd(.3,.55),s0:rnd(.2,.4),s1:.12,c0:0x2a1c88,c1:0x0c0830,a:.85,solid:true,g:6});
    PH.breakIn(a.x,a.z,w*.7,a.dx,a.dz,5);
    for(const o of targets(G)){if(a.hits.has(o)||high(G,o))continue;const ox=o.x-a.x,oz=o.z-a.z,r=body(G,o);if(Math.abs(ox*a.dx+oz*a.dz)>r+.7||Math.abs(ox*a.dz-oz*a.dx)>r+w)continue;
      a.hits.add(o);deal(G,o,a.dmg,a.dx,a.dz,false,{push:.7});VX.splash(o.x-a.dx*r*.8,1,o.z-a.dz*r*.8,0x3a2cc0,0x120c48,.42);FX.hitstop=Math.max(FX.hitstop,.04);shake(.14)}
    return k>=1},
  cone(G,a,dt){a.r+=a.v*dt;PH.breakIn(a.x+Math.sin(a.dir)*a.r,a.z+Math.cos(a.dir)*a.r,a.r*.4,Math.sin(a.dir),Math.cos(a.dir),6);
    for(const o of targets(G)){if(a.hits.has(o)||high(G,o))continue;const dx=o.x-a.x,dz=o.z-a.z,d=Math.hypot(dx,dz)||.01,r=body(G,o);if(d-r>a.r||(dx*Math.sin(a.dir)+dz*Math.cos(a.dir))/d<Math.cos(.62+Math.min(.6,r/d)))continue;
      a.hits.add(o);deal(G,o,a.dmg,dx/d,dz/d,a.heavy,{push:1.9});VX.tick(o.x-dx/d*r*.8,1.3,o.z-dz/d*r*.8,0xffffff,a.heavy?0xff6a9a:0x40c8ff,7);shake(.12)}
    return a.r>a.max}
};

/* ---------- соққының жүрісі: fight.js шақырады ---------- */
export const arm=h=>W(h);
// n-адымды бастау; carry — алдыңғы қимылдан артылған уақыт (автоматтың ырғағы кадр жиілігіне тәуелді болмасын)
export function startAttack(G,carry=0){
  const h=G.hero;h.arm=G.arm;const A=W(h);if(A.ready&&!A.ready(G)){h.queued=false;return false}
  h.combo=h.comboT>0&&h.combo<A.steps.length?h.combo+1:1;h.comboT=0;h.queued=false;
  const S=h.step=A.steps[h.combo-1];h.tg=aim(G,A);
  if(h.tg)h.dir=face(h,h.tg);else if(A.far&&h.view!==undefined)h.dir=h.view;
  h.act='atk';h.actor.aim=.35;h.t=carry;h.dur=S.dur;h.hit=false;
  if(!A.free){const a=h.actor,D=a.dur(S.clip),f=S.from||0,t=S.to||D;a.play(S.clip,{once:true,speed:(t-f)/S.dur,restart:true,fade:.08});if(f)a.cur.time=f}
  h.lay=S;h.layT=0;A.start?.(G,h,S);if(!A.free||S.heavy){if(S.heavy||Math.random()<.4)sfx('heroatk')}
  if(A.trail){h.actor._blade=null;VX.cutTrail()}
  return true;
}
// шабуыл кезіндегі жүріс жылдамдығы; тиетін сәтте hit шақырады. Келесі соққыға дайын болса, соны бастайды
export function updateAttack(G,h,dt,held){
  const A=W(h),S=h.step;
  if(h.tg&&(A.free||h.t<h.dur*S.at)&&targets(G).includes(h.tg))h.dir=angLerp(h.dir,face(h,h.tg),1-Math.exp(-(A.free?18:9)*dt));
  if(!h.hit&&h.t>=h.dur*S.at){h.hit=true;A.hit(G,h,S)}
  if((h.queued||held)&&h.t>=h.dur*S.next){h.comboT=1;startAttack(G,A.free?Math.min(dt,h.t-h.dur*S.next):0)}
  return A.free||(h.t<h.dur*.35?h.step.go||0:0);
}
export function updateArms(G,dt){
  const L=G.level;VX.beginShapes();
  const list=L.arms,n=list.length;let gone=false;   // n: осы кадрда қосылғандары (шалшық) келесі кадрдан бастап жүреді
  for(let i=0;i<n;i++){const a=list[i];a.t+=dt;if(FLY[a.kind](G,a,dt))a.gone=gone=true;if(L.arms!==list)return}
  if(gone)L.arms=list.filter(a=>!a.gone);
  // уланған жау
  for(const o of targets(G))if(o.venom>0){o.venom-=dt;if((o.venomT=(o.venomT||0)-dt)<=0){o.venomT=.4;deal(G,o,5,0,0,false,{dot:true})}
    if(Math.random()<.35)VX.puff(VX.FIRE,o.x+rnd(-.5,.5)*o.radius,rnd(.4,chest(G,o)+.5),o.z+rnd(-.5,.5)*o.radius,{v:[0,rnd(.8,1.8),0],life:.6,s0:.2,s1:.5,c0:0x9aff50,c1:0x2a7a1a,a:.6,solid:true})}
}
// жүріп жүріп соғу: аяғы жүреді, үстіңгі денесі соққы клипін қайталайды
const UPPER=/^(spine|neck|head|sh|arm|hand)/;
const Q=new THREE.Quaternion();
// w — қабаттың үлесі; k — ескі қалыптан жаңасына жылжу (соққылар арасында қол секірмейді)
function layer(actor,name,t,w,k){
  const c=CLIPS[name],L=c._up||=c.tracks.filter(e=>UPPER.test(e.name)).map(e=>[e.name.split('.')[0],e.createInterpolant()]),B=actor._bones||={};
  for(const [n,it] of L){const o=B[n]||={b:actor.bone(n),q:new THREE.Quaternion()};if(k>=1)o.q.copy(o.b.quaternion);o.q.slerp(Q.fromArray(it.evaluate(t)),Math.min(.6,k));o.b.quaternion.slerp(o.q,w)}
}
export function poseHero(G,dt){
  const h=G.hero,A=W(h),on=h.act==='atk'&&A.free,was=h.layW||0;
  if(!A.free||!h.lay||h.act&&!on){h.layW=0;return}
  h.layW=clamp(was+(on?dt*14:-dt*7),0,1);if(!h.layW)return;
  h.layT+=dt;const S=h.lay,f=S.from||0,e=S.to||CLIPS[S.clip].duration;
  layer(h.actor,S.clip,S.pose??Math.min(e,f+(e-f)*h.layT/S.dur),h.layW*h.layW*(3-2*h.layW),was?1-Math.exp(-26*dt):1);
}
window.__arms=WEAPONS;   // тексеру үшін (bot.py)
