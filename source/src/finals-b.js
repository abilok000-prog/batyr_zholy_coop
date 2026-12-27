// finals-b.js: ақырғы босстар. FINALS[кілт]=()=>актёр (cast.js ішіндегі makeDragon интерфейсі, ортақ қаңқа finals-rig.js)
import {THREE,V3,C,PI,M,box,slab,ball,cone,lat,ext,glyph,gear,tubeG,patch,face,Rig,leg,legs,rel,actor,pathFrames,clamp,lerp} from './finals-rig.js';
export const FINALS={};
const X90=PI/2, glow=(c,k)=>C(c).multiplyScalar(k), IN=new THREE.Matrix4();
const both=f=>{for(const s of [-1,1])f(s)};
const disc=(r,n=18)=>lat([[r,0],[0,0]],n);
const G1={gloss:1},G6={gloss:.6},G3={gloss:.3},LIT={gloss:-1};

/* ---------- Алып сағат (математикалық сауаттылық) ---------- */
FINALS.lit=()=>{
  const R=new Rig(),IR=C(0x5c4c42),BR=C(0xd09a3a),BD=C(0x8c5c22),CR=C(0xf0e2c0),DK=C(0x16100d),ST=C(0x8b8f96),AM=glow(0xff7a14,1.7),HOT=glow(0xffb43c,2.2);
  const inner=R.bone(null,0,3,0),drum=R.bone(inner,0,2.1,0,-.06),hh=R.bone(drum,0,0,1.18),mh=R.bone(drum,0,0,1.27),jaw=R.bone(drum,0,-.72,.35),pend=R.bone(inner,0,-.35,.55);
  // корпус: жез құрсау, эмаль циферблат
  R.put(drum,lat([[0,-1.15],[1.5,-1.15],[2.05,-.95],[2.32,-.6],[2.38,-.2],[2.38,.45]],44),IR,M(0,0,0,X90),G3);
  R.put(drum,lat([[2.38,.35],[2.56,.42],[2.62,.6],[2.62,.85],[2.5,1.0],[2.32,1.02],[2.2,.92],[2.16,.7]],44),BR,M(0,0,0,X90),G1);
  R.put(drum,lat([[2.45,-.35],[2.56,-.28],[2.56,-.02],[2.45,.05]],44),BR,M(0,0,0,X90),G1);
  // эмаль циферблат, ортасында қызған ауыз қуысы
  R.put(drum,lat([[2.2,-.02],[2.18,.06],[1.98,.06],[1.96,.05],[1.45,.05],[1.43,.06],[.8,.06],[0,.06]],44),(q,x,y,z)=>{const r=Math.hypot(x,z);q.copy(r>1.97?BD:CR).multiplyScalar(r>1.97?1:r>1.44?1:.8+.12*r)},M(0,0,.76,X90),{ao:0});
  const mo=new THREE.Shape();mo.moveTo(-1.12,-.66);mo.quadraticCurveTo(0,-.42,1.12,-.66);mo.quadraticCurveTo(.85,-1.4,0,-1.5);mo.quadraticCurveTo(-.85,-1.4,-1.12,-.66);
  R.put(drum,ext([mo],.02,0),C(0x2a0b05),M(0,0,.835),LIT);R.put(drum,disc(.5,20),glow(0xff5a08,1.3),M(0,-1.0,.86,X90,0,0,[1.5,1,.62]),LIT);
  for(let i=0;i<12;i++){const w=i/12*PI*2,x=Math.sin(w),y=Math.cos(w),n=i||12,t=String(n);{const o=t.length>1?.13:0;[...t].forEach((c,j)=>R.put(drum,glyph(c,i%3?.3:.4,.08,.012),DK,M(x*1.72+(j?o:-o)*(i%3?1:1.3),y*1.72,.84)))}
    for(let k=1;k<5;k++){const a=w+k/60*PI*2;R.put(drum,box(.03,.13,.05,.01),DK,M(Math.sin(a)*2.05,Math.cos(a)*2.05,.82,0,0,-a))}}
  // көздер: кіші циферблаттар, ашулы жез қабақ
  const lids=[];both(s=>{R.put(drum,lat([[.38,0],[.5,.02],[.54,.12],[.5,.22],[.4,.2],[.36,.08]],22),BR,M(s*.86,.02,.78,X90),G1);R.put(drum,lat([[.4,0],[.24,.1],[0,.15]],20),(q,x,y,z)=>{const r=Math.hypot(x,z);q.copy(r<.1?DK:r<.26?HOT:AM).multiplyScalar(r<.1?1:1)},M(s*.86,.02,.82,X90),LIT);
    R.put(drum,box(.09,.42,.1,.03),DK,M(s*.84,.02,.97,0,0,-s*.12));
    const l=R.bone(drum,s*.86,.02,1.02);l.userData.s=s;lids.push(l);R.put(l,ext([[-.6,.08],[.56,.08],[.62,.3],[.36,.52],[-.3,.52],[-.62,.3]],.16,.04),BD,M(0,0,0),G1)});
  // тілдер: үлкен қара болат, қастың пішінін береді
  const hand=(b,l,w,c)=>{R.put(b,ext([[-w*.5,-.45],[w*.5,-.45],[w*.35,.15],[w*.9,l*.55],[w*.3,l*.68],[0,l],[-w*.3,l*.68],[-w*.9,l*.55],[-w*.35,.15]],.09,.025),c,null,G6);R.put(b,lat([[.24,0],[.24,.08],[.12,.13]],14),BR,M(0,0,0,X90),G1)};
  hand(hh,1.35,.24,DK);hand(mh,1.85,.18,DK);R.put(mh,ball(.16,12,8),BR,M(0,0,.1),G1);
  // ауыз: үстіңгі тістер циферблатта, астыңғысы жақ сүйегінде
  for(let i=-3;i<=3;i++)R.put(drum,cone(.13,.46-Math.abs(i)*.05,4),BR,M(i*.28,-.6-Math.abs(i)*.025,.8,PI,PI/4,0),G1);
  R.put(jaw,ext([[-1.12,-.02],[-.85,-.18],[0,-.32],[.85,-.18],[1.12,-.02],[1.0,-.36],[.62,-.66],[0,-.78],[-.62,-.66],[-1.0,-.36]],.34,.05),BD,M(0,-.02,.52),G1);
  for(let i=-2;i<=2;i++)R.put(jaw,cone(.13,.42-Math.abs(i)*.05,4),BR,M(i*.3+.0,-.36+Math.abs(i)*.06,.56,0,PI/4,0),G1);
  const bg=R.bone(drum,0,0,-1.3);R.put(bg,gear(1.45,18,.24,.24,{hole:.2,spokes:6,b:.05}),BR,null,G1);R.put(bg,lat([[0,-.3],[.4,-.3],[.4,.2]].reverse(),14),BD,M(0,0,0,-X90),G1);
  // тәж: сағат мұнарасының үшкірлері
  for(let i=-3;i<=3;i++){const w=i*.36,l=i?.72-Math.abs(i)*.08:.95;R.put(drum,lat([[.17,0],[.19,.12],[.1,.2],[.13,.34],[0,l]],8),i%2?BD:BR,M(Math.sin(w)*2.55,Math.cos(w)*2.55,.55,0,0,-w),G1)}
  // сыртқы тегершіктер
  const cogs=[[-2.35,3.2-3,-.65,1.5,16,BD,1],[2.5,4.4-3,-.8,1.25,14,IR,-1],[-1.9,6.9-3,-.85,1.05,12,ST,-1],[1.75,7.2-3,-.75,.85,10,BR,1]].map(([x,y,z,r,n,c,d])=>{const b=R.bone(inner,x,y,z);R.put(b,gear(r,n,r*.17,.3,{hole:r*.14,spokes:5,b:.05}),c,null,G1);R.put(b,lat([[0,-.3],[r*.24,-.3],[r*.24,.26],[r*.12,.34],[0,.34]],12),BD,M(0,0,0,X90),G1);return {b,v:d*1.5/r}});
  // шасси мен маятник
  R.put(inner,box(2.5,.9,1.9,.14),IR,M(0,-.35,-.1),G3);R.put(inner,box(2.75,.16,2.1,.05),BR,M(0,.06,-.1),G1);R.put(inner,box(2.75,.16,2.1,.05),BR,M(0,-.76,-.1),G1);both(s=>{for(let i=-1;i<2;i++)R.put(inner,lat([[.09,0],[.09,.05],[.04,.09]],8),BR,M(s*.45+s*.45*(i+1)*.5+.0,-.35+(i%2?.18:-.16),.86,X90),G1)});
  R.put(pend,lat([[.06,-1.35],[.06,0]],8),BR,M(0,-.3,.6),G1);R.put(pend,lat([[0,-.14],[.42,-.12],[.55,0],[.42,.12],[0,.14]],26),BR,M(0,-1.75,.6,X90),G1);R.put(pend,lat([[.12,0],[.2,.02],[.2,.05],[.12,.07]],16),IR,M(0,-1.75,.73,X90),G1);
  // аяқтар: серіппелі жез сирақ, үш тырнақ
  const L=[];both(s=>{for(const f of [1,-1]){const l=leg(R,[s*1.15,-.35,f>0?.55:-.75],[s*3.05,0,f>0?1.75:-2.1],2.35,3.3,[s*.8,1.3,0],{front:0,ph:(s>0)===(f>0)?0:PI});L.push(l);
    const J=[[.0,-.38],[.38,-.36],[.44,-.22],[.44,.22],[.38,.36],[0,.38]];
    R.put(l.b1,lat(J,14),BD,M(0,0,0,0,0,X90),G1);R.put(l.b1,box(.62,2.0,.5,.1),IR,M(0,1.15,0),G3);R.put(l.b1,box(.72,.2,.6,.05),BR,M(0,.62,0),G1);R.put(l.b1,box(.72,.2,.6,.05),BR,M(0,1.72,0),G1);
    R.put(l.b2,lat(J,14),BR,M(0,0,0,0,0,X90,1.12),G1);R.put(l.b2,lat([[.34,.2],[.36,.5],[.2,.75],[.2,1.5]],10),IR,null,G3);R.put(l.b2,lat([[.15,1.4],[.15,2.7]],10),ST,null,G1);for(let i=0;i<6;i++)R.put(l.b2,lat([[.2,-.06],[.31,0],[.2,.06]],12),BR,M(0,1.55+i*.17,0),G1);R.put(l.b2,lat([[.2,2.55],[.34,2.65],[.34,2.95],[.2,3.05]],12),BD,null,G1);
    R.put(l.bf,lat([[.52,.02],[.56,.12],[.36,.34],[.2,.42]],14),BD,null,G1);for(let i=-1;i<2;i++){const a=Math.atan2(s*.9,f)+i*.75;R.put(l.bf,tubeG([[.2,.22,0],[.55,.3,0],[.85,.18,0],[1.02,.0,0]],[[.17],[.16],[.1],[.01]],{rings:6,segs:7,ref:V3(0,0,1)}),BR,M(0,0,0,0,a-X90,0),G1)}}});
  // жеті буынды қол: тегершік-жақтар мен гір тастары
  const half=(r,n,up)=>{const p=[];for(let i=0;i<n/2;i++)for(const [f,q] of [[.0,r*.82],[.16,r],[.5,r],[.66,r*.82]]){const w=(i+f+.17)/n*PI*2;p.push([Math.cos(w)*q,Math.sin(w)*q])}
    const k=7,z=[];for(let i=0;i<=k*2;i++)z.push([-r*.86+i/(k*2)*r*1.72,i%2?-.0:r*.2]);p.push(...z);return p.map(([x,y])=>up?[x,y]:[-x,-y])};
  const heads=[];for(let i=0;i<7;i++){const k=i-3,g=!(k%2),ch=R.chain(6,1.05),head=R.bone(null,0,8,3),jw=R.bone(head,0,0,-.2);
    ch.b.forEach((b,j)=>{const on={on:null};R.put(b,lat([[0,-.3],[.21,-.28],[.24,-.22],[.24,.22],[.21,.28],[0,.3]],12),j%2?BR:BD,M(0,0,j*1.05,0,0,X90),G1);if(j<6){both(s=>R.put(b,ext([[-.2,.02],[.2,.02],[.15,.5],[.2,1.03],[-.2,1.03],[-.15,.5]],.11,.02),j%2?IR:BD,M(s*.17,0,j*1.05,X90,X90,0),G6));R.put(b,lat([[.075,.15],[.075,.9]],8),ST,M(0,0,j*1.05,X90),G1)}});
    if(g){const r=k?.92:1.15,n=k?12:14;
      R.put(head,ext(half(r,n,1),.62,.06),k?BR:BD,M(0,.02,.1),G1);R.put(jw,ext(half(r,n,0),.62,.06),k?BR:BD,M(0,-.02,.3),G1);
      R.put(head,disc(r*.62),glow(0xff6a08,1.3),M(0,0,-.1,X90),LIT);R.put(head,lat([[.3,-.6],[.42,-.45],[.42,-.1],[.2,0]],14),IR,M(0,0,0,X90),G3);
      both(s=>{R.put(head,ball(.13*r,10,8),HOT,M(s*r*.36,r*.46,.4),LIT);R.put(head,box(.44*r,.12,.16,.03),IR,M(s*r*.36,r*.63,.42,0,0,s*.35),G3)})}
    else{
      R.put(head,lat([[0,-.42],[.78,-.42],[.82,-.32],[.6,.62],[.5,.74],[.24,.8],[.22,1.0],[0,1.0]],22),IR,null,G6);R.put(head,lat([[.79,-.3],[.86,-.26],[.83,-.08],[.76,-.05]],22),BR,null,G1);R.put(head,new THREE.TorusGeometry(.27,.08,7,16),BR,M(0,1.18,0,0,0,0),G1);
      R.put(head,glyph(String([1,,5,,7,,2][i]??9),.38,.08,.012),BR,M(0,.14,.74,-.2),G1);both(s=>R.put(head,ext([[-.17,.0],[.15,.08],[.17,-.06],[-.1,-.1]],.07,.01),HOT,M(s*.26,.45,.69,-.2,s<0?PI:0,0),LIT));
      R.put(jw,lat([[0,-.42],[.55,-.42],[.8,-.22],[.8,-.06],[0,-.06]],22),IR,M(0,-.42,.2),G6);for(let j=0;j<8;j++){const w=(j/7-.5)*2.6;R.put(jw,cone(.09,.26,4),BR,M(Math.sin(w)*.66,-.5,.2+Math.cos(w)*.66),G1)}
      R.put(head,disc(.6,14),glow(0xff7a10,1.4),M(0,-.44,0,PI),LIT)}
    heads.push({head,jaw:jw,ch,scale:k?.95:1.1})}
  let tick=0;
  return actor(R,0xffa63a,{heads,rigid:1,lie:.75,rad:(u,k)=>1.12-.3*u,
    pose(s){const {w,t,live}=s,sl=w.sleep;
      inner.position.set(0,3+Math.sin(s.step*2)*.08*s.walk+s.breath*3-sl*1.35-s.d2*1.9+w.rear*.75-s.air*.2-w.stun*.35,w.rear*-.5);inner.rotation.set(-w.rear*.42+s.air*.18+s.rk.p-w.inhale*.1+w.stun*.16+s.d2*.5+sl*.12,0,s.rk.r-s.turn*.05*live-s.vs*.02+w.stun*Math.sin(t*5)*.05+s.d2*.14);
      const v=live*(1-sl*.9)*(1+w.inhale*5+w.wild*1.5+s.air*7+w.tail*6+s.walk);for(const c of cogs)c.b.rotation.z+=c.v*v*s.dt;bg.rotation.z-=.8*v*s.dt;
      // тілдер секундпен секіреді; ашуланғанда зырылдайды
      tick+=s.dt*(w.inhale*14+w.tail*10+w.stun*9)*live;tick+=(Math.round(tick/PI/2)*PI*2-tick)*(1-Math.exp(-4*s.dt))*(1-Math.min(1,w.inhale+w.tail+w.stun));const e=t%1,j=Math.floor(t)+Math.min(1,e*7)+(e<.25?Math.sin(e*40)*.12*(1-e*4):0);
      hh.rotation.z=1.02+Math.sin(j*.9)*.05+tick;mh.rotation.z=-1.05-Math.sin(j*1.7)*.09-tick*2-s.d2*1.6;hh.rotation.z+=s.d2*1.5;
      pend.rotation.z=Math.sin(t*3.2)*(.42+w.wild*.15)*live*(1-sl*.7)-s.vs*.04-w.tail*.5;pend.rotation.x=-s.vf*.05+w.rear*.4;
      const mw=Math.max(w.rear*.9,s.fire,w.inhale*.5,s.d2*.8,w.stun*.6)+(Math.max(0,Math.sin(t*1.6))*.18+.1)*live*(1-sl);jaw.position.set(0,-.72-mw*.5,.35+mw*.1);
      const b=.24+w.stun*-.3+Math.sin(t*.7)*.03;for(const l of lids){l.position.y=.02+b-(sl+s.d2)*.42+w.rear*.0;l.rotation.z=l.userData.s*(.3*(1-sl)-w.stun*.75)}
      rel(inner,R.root,IN);legs(s,L,IN)},
    base(k,o,s){const a=Math.abs(k);o.set([0,1,1.75,2.1][a]*Math.sign(k),[3.9,3.75,3.1,2.0][a],-.95).applyMatrix4(IN)},
    idle(k,i,o,s){const a=Math.abs(k),q=Math.sign(k),t=s.t*(1+s.w.wild*.7);o.set(q*[0,2.15,4.1,5.0][a]+Math.sin(t*1.1+s.p)*.3-s.vs*.12,[8.6,8.35,6.9,4.5][a]+Math.sin(t*1.7+s.p)*.3,[2.4,2.7,2.9,3.2][a]+Math.sin(t*1.4+s.p*2)*.35+s.vf*.1)},
    whirl(k,i,o,s){const a=(k+.5)*.88;o.set(Math.sin(a)*6.6,2.2+(i%2)*1.1,Math.cos(a)*6.6)},
    low(k,i,o,s){const a=Math.abs(k),q=Math.sign(k);o.set(q*[0,1.9,3.6,4.9][a]+Math.sin(s.t*2.4+s.p)*.4*s.w.stun,(.55+s.w.stun*(1-s.w.sleep)*(1.1+(i%2)*.8)),[4.7,4.6,3.9,2.4][a])}})};

/* ---------- кітап бөлшегі: түптемесі сол жақта (-x), парақ жиегі сызықты ---------- */
const PG=C(0xeadfc4);
function tome(R,b,w,h,d,col,m=M(),{band=null,n=2,on=null,gl=.25,page=PG}={}){
  const p=(g,c,q,o)=>R.put(b,g,c,m.clone().multiply(q),o),t=Math.min(.16,d*.16);
  both(s=>p(box(w,h,t,.04),col,M(0,0,s*(d/2-t/2)),{gloss:gl}));
  p(new THREE.CylinderGeometry(d*.5,d*.5,h,10,1,false,PI,PI).scale(.55,1,1),col,M(-w/2+.02,0,0),{gloss:gl});
  p(box(w-t*1.6,h-t*1.8,d-t*1.7,.02),page,M(t*.2,0,0),{line:[0,0,7]});
  if(band)for(let i=0;i<n;i++)p(new THREE.CylinderGeometry(d*.54,d*.54,.1,10,1,false,PI,PI).scale(.6,1,1),band,M(-w/2+.02,h*((i+.5)/n-.5)*.8,0),G1)}
const claws=(R,b,col,{r=.45,l=.6,w=.14,yaw=0,n=3,sp=.6,o=G3}={})=>{for(let i=0;i<n;i++){const a=(i-(n-1)/2)*sp+yaw;R.put(b,tubeG([[r*.5,.26,0],[r+l*.35,.34,0],[r+l*.75,.2,0],[r+l,.0,0]],[[w*1.1],[w],[w*.65],[.01]],{rings:6,segs:7,ref:V3(0,0,1)}),col,M(0,0,0,0,a-X90,0),o)}};

/* ---------- Тірі кітап (оқу сауаттылығы) ---------- */
FINALS.read=()=>{
  const R=new Rig(),LE=C(0x5a2d8a),LD=C(0x371a58),GD=C(0xc9a04a),IV=C(0xf6ecd2),TH=glow(0xfff4dc,1.25),INK=C(0x1a1230),INL=C(0x5a3aa8),RB=C(0xb8203c),VI=glow(0xa050ff,2.1),HO=glow(0xc478ff,2.3),PU=C(0x0c0614);
  const inner=R.bone(null,0,1.95,0),bk=R.bone(inner,0,2.65,0),jaw=R.bone(bk,0,-.72,-.55),eye=R.bone(bk,0,.9,.62),lu=R.bone(bk,0,.9,.62),ld=R.bone(bk,0,.9,.62),brow=R.bone(bk,0,.9,1.15);
  // мұқаба: үсті және төменгі жақ болып жыртылған
  const zig=(y,a,n,s)=>{const p=[];for(let i=0;i<=n;i++)p.push([s*(2.35-i/n*4.7),y+(i%2?-a:a)*(i===0||i===n?0:1)]);return p};
  R.put(bk,ext([[-2.35,2.85],[-2.35,-.5],...zig(-.55,.13,14,-1).slice(1,-1),[2.35,-.5],[2.35,2.85]],.24,.05),LE,M(0,0,.95),{gloss:.3,ao:0});
  R.put(jaw,ext([[2.35,-.02],...zig(-.08,.13,14,1).slice(1,-1),[-2.35,-.02],[-2.35,-2.1],[2.35,-2.1]],.24,.05),LE,M(0,0,1.5),{gloss:.3,ao:0});
  R.put(bk,box(4.7,4.95,.24,.05),LD,M(0,.37,-.98),G3);R.put(jaw,box(4.5,2.0,.2,.05),LD,M(.05,-1.1,-.25),G3);
  R.put(bk,box(4.25,3.1,1.62,.03),PG,M(.12,1.13,0),{line:[0,0,9]});R.put(jaw,box(4.25,1.82,1.6,.03),PG,M(.12,-1.05,.55),{line:[0,0,9]});
  R.put(bk,new THREE.CylinderGeometry(1.08,1.08,3.3,14,1,false,PI,PI).scale(.62,1,1),LE,M(-2.3,1.2,0),G3);R.put(jaw,new THREE.CylinderGeometry(1.06,1.06,2,14,1,false,PI,PI).scale(.6,1,1),LE,M(-2.3,-1.1,.55),G3);
  for(const [b,y,z] of [[bk,2.45,0],[bk,1.2,0],[bk,.0,0],[jaw,-.6,.55],[jaw,-1.75,.55]])R.put(b,new THREE.CylinderGeometry(1.13,1.13,.16,14,1,false,PI,PI).scale(.66,1,1),GD,M(-2.3,y,z),G1);
  R.put(bk,disc(1.0),glow(0x5a18b0,.9),M(0,-.6,.2,X90,0,0,[2,1,.5]),LIT);
  // металл бұрыштар, жиек, атауы
  const cor=[[0,0],[1.15,0],[1.0,.2],[.55,.32],[.32,.55],[.2,1.0],[0,1.15]];
  for(const [b,x,y,z,sx,sy] of [[bk,-2.45,2.95,.95,1,-1],[bk,2.45,2.95,.95,-1,-1],[jaw,-2.45,-2.2,1.5,1,1],[jaw,2.45,-2.2,1.5,-1,1],[bk,-2.45,2.95,-.98,1,-1],[bk,2.45,2.95,-.98,-1,-1]]){R.put(b,ext(cor,.36,.05),GD,M(x,y,z,0,0,0,[sx,sy,1]),G1);R.put(b,ball(.1,8,6),GD,M(x+sx*.34,y+sy*.34,z+(z>0?.2:-.2)),G1)}
  const bar=(b,x,y,w,h,z)=>R.put(b,box(w,h,.06,.02),GD,M(x,y,z),G1);bar(bk,0,2.67,2.3,.06,1.09);both(s=>{bar(bk,s*2.12,.75,.06,2.0,1.09);bar(jaw,s*2.12,-.7,.06,.8,1.64)});bar(jaw,0,-1.88,2.3,.06,1.64);
  let x=-1.42;for(const [c,w] of [['T',.33],['I',.18],['P',.31],['I',.32],['K',.33],['I',.19],['T',.33],['A',.36],['П',.3]]){R.put(bk,glyph(c,.34,.07,.012),GD,M(x+w/2,2.4,1.1),G1);x+=w+.045}
  for(const [x,y,w,h] of [[0,2.3,3.2,.07],[0,-1.6,3.2,.07],[-1.75,.35,.07,2.9],[1.75,.35,.07,2.9]])R.put(bk,slab(w,h,.06),GD,M(x,y,-1.12),G1);R.put(bk,new THREE.TorusGeometry(.8,.07,6,24),GD,M(0,.35,-1.12),G1);R.put(bk,ext([[-.5,0],[0,-.62],[.5,0],[0,.62]],.08,.03),GD,M(0,.35,-1.12),G1);
  // көз: жарқыраған қарашық, былғары қабақ, қас
  R.put(bk,lat([[.95,0],[1.24,.02],[1.28,.16],[1.14,.3],[.98,.26],[.92,.1]],30),GD,M(0,.9,1.0,X90),G1);for(let i=0;i<8;i++){const w=i/8*PI*2+.4;R.put(bk,ball(.09,8,6),GD,M(Math.sin(w)*1.18,0.9+Math.cos(w)*1.18,1.24),G1)}
  R.put(eye,ball(.92,26,18),(q,x,y,z)=>{q.copy(IV).lerp(RB,clamp(.75-z*1.1,0,.6))},null,{ao:0});
  R.put(eye,new THREE.SphereGeometry(.935,28,8,0,PI*2,0,.62),(q,x,y,z)=>{const r=Math.hypot(x,z)/.54;q.copy(VI).lerp(HO,Math.max(0,1-r)*.9).multiplyScalar(r>.93?.25:1)},M(0,0,0,X90),LIT);R.put(eye,ball(1,12,12),PU,M(0,0,.87,0,0,0,[.1,.4,.1]),LIT);
  const dome=(a,b)=>new THREE.SphereGeometry(1.0,22,8,0,PI*2,a,b);R.put(lu,dome(0,X90),LE,null,G3);R.put(ld,dome(X90,X90),LE,null,{gloss:.3,ao:0,shade:0});
  R.put(brow,ext([[-1.8,.8],[-1.2,.5],[0,.08],[1.2,.5],[1.8,.8],[1.35,1.06],[.5,.7],[0,.56],[-.5,.7],[-1.35,1.06]],.34,.08),GD,null,G1);
  // тістер: бүктелген қағаз үшкірлері
  for(let i=0;i<7;i++){const X=(i-3)*.6,h=[.55,.75,.6,.8,.6,.75,.55][i];R.put(bk,cone(.24,h,4),TH,M(X,-.45,.72,PI,PI/4,0,[1,1,.7]),{ao:0});if(i<6)R.put(jaw,cone(.23,h*.9,4),TH,M(X+.3,-.12,1.2,0,PI/4,0,[1,1,.7]),{ao:0})}
  // бетбелгі тіл
  const tg=R.chain(7,.5);R.put(null,patch((u,v)=>[(u-.5)*.62*(1-.1*Math.sin(v*9)),0,v*3.5-(v>.99?(1-Math.abs(u-.5)*2)*.42:0)],4,14),(q,x,y,z)=>q.copy(RB).multiplyScalar(Math.abs(x)>.2?.6:1.1),null,{on:tg,layer:1});tg.p=tg.b.map(()=>V3());
  // сыбдырлаған парақтар
  const sheets=[];both(s=>{for(let i=0;i<5;i++){const b=R.bone(bk,s*2.0,1.9-i*.62,-.35-i*.09);b.userData={...b.userData,s,k:i};sheets.push(b);const l=3.1-Math.abs(i-1)*.35,h=1.5;
    R.put(b,patch((u,v)=>[s*(u*l),(v-.5)*h*(1-.25*u)+u*u*.35+(u>.98?Math.sin(v*23+i)*.13:0),-.55*u*u+.12*Math.sin(u*5+i)],7,5),(q,x,y,z)=>q.copy(PG).multiplyScalar(1.15-.2*Math.abs(x)/l),null,{layer:1,line:[0,7,0],ao:0})}});
  // аяқтар: кітаптардан
  const L=[],CO=[0x7a2238,0x24406e,0x2f5a48,0x6a4a1c].map(C);let q=0;both(s=>{for(const f of [1,-1]){const c=CO[q],c2=CO[(q+1)%4];q++;const l=leg(R,[s*1.35,-.1,f>0?.5:-.6],[s*2.35,0,f>0?1.55:-1.75],1.7,1.75,[s*.8,.5,f*.7],{front:0,ph:(s>0)===(f>0)?0:PI,yaw:s*.25});L.push(l);
    tome(R,l.b1,1.0,1.75,.7,c,M(0,.85,0,0,s<0?0:PI,0),{band:GD});tome(R,l.b2,.85,1.7,.6,c2,M(0,.82,0,0,s<0?0:PI,0),{band:GD});R.put(l.b1,ball(.42,10,8),LD,M(0,1.75,0));
    R.put(l.bf,lat([[.5,.02],[.55,.14],[.4,.32],[.0,.42]],12),LD,null,G3);claws(R,l.bf,GD,{r:.38,l:.55,w:.15,o:G1})}});
  // мойындар: сия жыландары мен қағаз жыландары, басы — қаламұш
  const nib=s=>patch((u,v)=>{const a=(u-.5)*2.5,w=.4*(v<.3?.72+v*.93:1-((v-.3)/.7)**1.25)+.012;return [Math.sin(a)*w,s*(Math.cos(a)*w*.85+.02),v*1.65]},12,12);
  const nibC=(q,x,y,z)=>{q.copy(GD);if(Math.abs(x)<.03&&z>.55||Math.hypot(x,z-.55)<.09)q.copy(PU);else if(z>1.2)q.lerp(IV,.55)};
  const heads=[];for(let i=0;i<7;i++){const k=i-3,paper=i%2,ch=R.chain(9,.72),head=R.bone(null,0,8,3),jw=R.bone(head,0,-.06,-.05),N=36;
    if(paper){const rd=[];for(let j=0;j<=N;j++)rd.push([(.4-.13*j/N)*(j%2?1.12:.84)]);R.put(null,tubeG([[0,0,0],[0,0,3],[0,0,6.48]],rd,{rings:N,segs:10,paint:(q,k,w,un,r)=>q.copy(r%2?IV:PG).multiplyScalar(r%2?1:.62)}),null,null,{on:ch})}
    else R.put(null,tubeG([[0,0,0],[0,0,3],[0,0,6.48]],[[.42],[.36],[.27]],{rings:28,segs:11,paint:(q,k,w,un,r)=>un>.7?q.copy(INL).multiplyScalar(r%2?1:.6):q.copy(INK).lerp(INL,(r+w)%2?.0:.28)}),null,null,{on:ch,gloss:.55});
    const hc=paper?PG:INK;R.put(head,tubeG([[0,0,-.75],[0,.05,-.35],[0,.08,.1],[0,.02,.5]],[[.27,.27],[.44,.4],[.42,.36],[.3,.22]],{rings:9,segs:12}),hc,null,{gloss:paper?0:.55});
    R.put(head,lat([[.36,0],[.42,.03],[.42,.15],[.36,.18]],16),GD,M(0,.04,.16,X90),G1);R.put(head,nib(1),nibC,M(0,.02,.28),{gloss:1,layer:1});R.put(jw,nib(-1),nibC,M(0,-.02,.33,0,0,0,[.86,.8,.86]),{gloss:1,layer:1});
    both(s=>{R.put(head,ball(.13,10,8),HO,M(s*.33,.24,.02,0,0,0,[.7,.8,1.1]),LIT);R.put(head,tubeG([[s*.12,.44,.2],[s*.34,.42,.0],[s*.5,.5,-.35]],[[.05],[.09],[.01]],{rings:5,segs:6}),paper?RB:GD,null,G6)});
    // қауырсын айдар
    R.put(head,patch((u,v)=>{const w=.34*Math.sin(Math.min(1,v*1.15+.05)*PI)**.7;return [(u-.5)*2*w*(1+(u*9%2)*.0),.25+v*1.5-.25*v*v,-.45-v*.75-Math.abs(u-.5)*.25]},6,10),(q,x,y,z)=>{q.copy(k?(paper?RB:IV):VI).multiplyScalar(Math.abs(x)<.03?.45:1-.3*(y-.3))},null,{layer:1,line:k?[4,7,0]:null});
    heads.push({head,jaw:jw,ch,scale:k?1:1.3})}
  const P=V3(),bm=new THREE.Matrix4();
  return actor(R,0xb06aff,{heads,rad:(u,k,s)=>(k?1:1.2)*(1+Math.max(0,s.w.inhale)*.16*Math.sin(u*9-s.t*14)),
    pose(s){const {w,t,live}=s,sl=w.sleep;
      inner.position.set(0,1.95+Math.sin(s.step*2)*.1*s.walk+s.breath*3-sl*.95-s.d2*.95+w.rear*.7-w.stun*.35,w.rear*-.4);inner.rotation.set(-w.rear*.42+s.air*.5+s.rk.p-w.inhale*.14+w.stun*.2-s.d2*1.15-sl*.1+.04,0,s.rk.r-s.turn*.05*live-s.vs*.02+Math.sin(s.step)*.05*s.walk+w.stun*Math.sin(t*5)*.06);
      const bite=Math.max(w.rear*.62,s.fire*.62,w.inhale*.4,w.stun*.45,s.d2*.35,w.tail*.4);jaw.rotation.x=.16*(1-sl)+bite+(Math.max(0,Math.sin(t*1.5))*.09+Math.max(0,Math.sin(t*7))*.05*w.wild)*live*(1-sl);
      const ex=clamp(s.lx*.09,-.4,.4),bl=Math.max(0,Math.sin(t*.9)*40-38.9)*.9;eye.rotation.set(.12*live+w.stun*Math.sin(t*9)*.4,ex*live+w.stun*Math.cos(t*9)*.4,0);
      const shut=clamp(Math.max(sl,s.d2*1.3,bl),0,1);lu.rotation.x=lerp(-.62+w.wild*.1-w.rear*.15+w.stun*.35,.12,shut);ld.rotation.x=lerp(.5,0,shut);brow.position.y=.9+.1*w.stun-shut*.18+w.rear*.08;
      for(const b of sheets){const {s:q,k}=b.userData,f=Math.sin(t*(2.2+s.air*8)-k*.7),r=Math.sin(t*9+k*2.1+q)*.03*live;b.scale.setScalar(1+s.air*.45);b.rotation.set(0,q*(.5-s.air*.45-w.rear*.3+Math.cos(t*(2.2+s.air*8)-k*.7)*.12*(1+s.air)+sl*.75+w.tail*.4),q*(lerp((1.0-k*.42),.55-k*.28,s.air)+f*(.09+s.air*.6+w.rear*.12)*live+r+w.rear*.25-s.d2*.5-sl*.35))}
      rel(bk,R.root,bm);const o=.35+bite;for(let i=0;i<8;i++){const u=i/7,h=u<.35?0:(u-.35)/.65;P.set(.55+Math.sin(t*2.3-u*4)*.35*h*(live+.1)+s.vs*-.1*h,-.78-Math.sin(o)*u*.6-h*h*2.0-.0,.3+Math.min(1,u*2.6)*(1.55+o*.4)+Math.sin(t*3.1-u*5)*.16*h+h*(1-h)*.5+w.rear*h*.8);tg.p[i].copy(P).applyMatrix4(bm);tg.p[i].y=Math.max(tg.p[i].y,s.floor+.08)}pathFrames(tg,0);
      rel(inner,R.root,IN);legs(s,L,IN)},
    base(k,o,s){o.set(k*.52,2.25,-.1-Math.abs(k)*.08+(k%2?.25:-.2)).applyMatrix4(bm)},
    // мойын алдымен беттердің арасынан тік шығады
    ctrl(k,a,b,c,h,s,lie){b.set(a.x+k*.25,Math.max(a.y+2.1,a.y+(h.y-a.y)*.75+1.3),a.z+.25);c.set(lerp(a.x,h.x,.85),h.y+.35+(h.y-s.floor<3?1.6*(1-lie*.4):0),h.z-Math.max(1.7,(h.z-a.z)*.55))},
    idle(k,i,o,s){const a=Math.abs(k),q=Math.sign(k),t=s.t*(1+s.w.wild*.7);o.set(q*[0,1.95,3.75,5.0][a]+Math.sin(t*1.1+s.p)*.4-s.vs*.12,[8.7,8.4,7.7,6.2][a]+Math.sin(t*1.7+s.p)*.3,[2.3,2.6,2.7,2.9][a]+Math.sin(t*1.4+s.p*2)*.4+s.vf*.1)},
    whirl(k,i,o,s){const a=(k+.5)*.88;o.set(Math.sin(a)*6.6,2.4+(i%2)*1.3,Math.cos(a)*6.6)},
    low(k,i,o,s){const a=Math.abs(k),q=Math.sign(k);o.set(q*[0,1.7,3.3,4.6][a]+Math.sin(s.t*2.4+s.p)*.5*s.w.stun,(.5+s.w.stun*(1-s.w.sleep)*(1.3+(i%2)*.7)),[4.9,4.7,4.0,2.9][a])}})};

/* ---------- Алфавит айдаһары (ағылшын тілі) ---------- */
FINALS.eng=()=>{
  const R=new Rig(),RD=C(0xc4202e),NV=C(0x1f3f94),WH=C(0xf2f3f8),DN=C(0x0f1c46),SL=C(0xb9c2d6),GLO=glow(0xffc030,1.9),PAL=[RD,WH,NV];
  const inner=R.bone(null,0,3.2,-1.6);
  // дене: қатар тұрған сөздіктер, арқасында әріптер
  const books=[[1.35,3.4,3.2,1.05,3.2,RD],[.35,3.7,3.55,.95,3.45,NV],[-.6,3.3,3.25,.95,3.35,WH],[-1.5,2.7,2.7,.85,3.1,RD],[-2.3,2.0,2.0,.75,2.85,NV]].map(([z,w,h,d,y,c],i)=>{const b=R.bone(inner,0,y-3.2,z+1.6);
    tome(R,b,h,w,d,c,M(0,0,0,0,0,-X90),{band:i===2?RD:SL,n:3,gl:.35});
    if(i)R.put(b,glyph('HIJK'[i-1],1.3-i*.13,.26,.04),c===WH?RD:WH,M(0,h/2+.66-i*.06,0,0,X90,0));return b});
  // кеудесіндегі мұқаба
  const f=books[0];R.put(f,box(2.9,2.6,.08,.03),DN,M(0,-.05,.54),{gloss:.3,ao:0});for(const [y,h] of [[1.16,.07],[-1.26,.07]])R.put(f,box(2.7,h,.06,.02),SL,M(0,y,.6),G1);
  [['A',-.92,RD],['B',.02,WH],['C',.95,glow(0x4a78e0,1)]].forEach(([c,x,q])=>R.put(f,glyph(c,1.05,.24,.04),q,M(x,.48,.68),{ao:0}));
  let x=-1.22;for(const c of 'DICTIONARY'){const w={I:.12,M:.4}[c]||.25;R.put(f,glyph(c,.27,.07,.01),WH,M(x+w/2,-.42,.62),{ao:0});x+=w+.022}
  both(s=>{for(const y of [1.54,-1.54])R.put(f,ext([[0,0],[.75,0],[.55,.2],[.2,.55],[0,.75]],.2,.04),SL,M(s*1.74,y,.5,0,0,0,[-s,y>0?-1:1,1]),G1)});
  // аяқтар: кітап сан, баған сирақ, әріпті текше табан
  const L=[];let q=0;both(s=>{for(const f of [1,-1]){const l=leg(R,[s*(f>0?1.75:1.4),f>0?-.5:-.5,f>0?2.6:.0],[s*(f>0?2.75:2.2),0,f>0?1.55:-2.35],1.7,1.8,[s*.9,.35,f>0?.5:-.9],{front:f>0,ph:(s>0)===(f>0)?0:PI,yaw:s*.18});L.push(l);const c=PAL[q%3===1?0:2],c2=PAL[(q+1)%2?0:2];
    tome(R,l.b1,1.15,1.95,.85,c,M(0,.85,0,0,s<0?0:PI,0),{band:SL});R.put(l.b2,box(.72,1.75,.72,.1),WH,M(0,.85,0));R.put(l.b2,box(.8,.16,.8,.04),RD,M(0,.35,0));R.put(l.b2,box(.8,.16,.8,.04),NV,M(0,1.2,0));
    R.put(l.bf,box(1.12,.95,1.12,.1),c2,M(0,.5,0));[[0,.57,0],[X90,0,.57],[-X90,0,-.57]].forEach(([ry,z,x])=>R.put(l.bf,glyph((ry?'PQRS':'LMNO')[q],.66,.08,.015),WH,M(x,.62,z,0,ry,0),{ao:0}));claws(R,l.bf,WH,{r:.52,l:.42,w:.13,sp:.5});q++}});
  // қағаз қанаттар: қарындаш сүйек, жолақ дәптер беттері
  const wings=[];both(s=>{const g=R.bone(inner,s*1.25,1.45,1.7),pages=[];R.put(g,tubeG([[0,0,0],[s*2,0,0],[s*3.9,0,0]],[[.2],[.2]],{rings:2,segs:6,ref:V3(0,1,0)}),RD,null,G3);R.put(g,new THREE.ConeGeometry(.21,.7,8),C(0xe8c79a),M(s*4.25,0,0,0,0,-s*X90));R.put(g,new THREE.ConeGeometry(.08,.26,8),DN,M(s*4.49,0,0,0,0,-s*X90),{gloss:.5});R.put(g,lat([[.24,-.18],[.24,.18]],10),SL,M(s*.35,0,0,0,0,X90),G1);
    for(let i=0;i<5;i++){const b=R.bone(g,s*(3.95-i*.85),-.05,-.05-i*.02);b.userData={...b.userData,s,k:i};pages.push(b);const l=3.3-i*.22;R.put(b,patch((u,v)=>[(u-.5)*(1.15+v*.55),-v*l+(v>.98?.22*Math.sin(u*PI*3+i):0),-.35*v*v+Math.sin(u*PI)*.13],5,8),(q,x,y)=>{q.copy(WH).multiplyScalar(1.05);if(Math.abs(x+s*-.36)<.12&&0)q.copy(RD);if(y<-l*.86)q.copy(i%2?RD:NV)},null,{layer:1,line:[0,4.5,0],ao:0})}
    wings.push({g,s,pages})});
  // мойын: A-дан G-ге дейін басталатын ағылшын сөздері, жоғарыдан төмен оқылады
  const WORDS=['APPLE','BRAVE','CLOUD','DREAM','EAGLE','FLAME','GHOST'],CUT={A:-.3,B:.02,C:-.02,D:-.05,E:-.1,F:-.14,G:0},
    TT={A:[[-.32,0],[-.11,0],[.11,0],[.32,0]],B:[[-.3,0],[-.05,0],[.2,0]],C:[[-.36,0],[-.24,0],[.33,.2]],D:[[-.34,0],[-.22,0],[.26,0],[.36,0]],E:[[-.26,0],[-.12,0],[.18,.16]],F:[[-.26,0],[-.12,0],[.16,.1]],G:[[-.38,0],[-.24,0],[.32,.12]]};
  const heads=[];for(let i=0;i<7;i++){const k=i-3,wd=WORDS[i],ch=R.chain(8,.62),head=R.bone(null,0,8,3),jw=R.bone(head,0,-.02,-.3),H=1.95,c=wd[0],y0=CUT[c]*H,col=[RD,NV,WH,RD,WH,NV,RD][i],cn=col===NV?C(0x2c56c4):col,tc=col===WH?RD:WH;
    R.put(null,tubeG([[0,0,0],[0,0,2.5],[0,0,4.96]],[[.17],[.14]],{rings:16,segs:7}),DN,null,{on:ch,gloss:.4});
    for(let j=1;j<5;j++){const b=ch.b[9-j*2],z=(9-j*2)*.62;R.put(b,glyph(wd[j],1.16-j*.05,.42,.05),j%2?cn.clone().lerp(DN,col===WH?.1:.28):cn,M(0,0,z,X90,0,0),{gloss:.12})}
    R.put(head,glyph(c+'^',H,1.0,.07),col,M(0,-y0,.1),{gloss:.25,ao:0});R.put(jw,glyph(c+'_',H,1.0,.07),col,M(0,-y0-.0,.4),{gloss:.25,ao:0});
    for(const [x,y] of TT[c]){for(const z of [.46,.05])R.put(head,cone(.11,.34,4),tc,M(x*H,y*H-(y?.0:0),.1+z-.06,PI,PI/4,0),{ao:0});R.put(jw,cone(.1,.3,4),tc,M((x+.05)*H,-.02-(y?y*H*.9:0),.7,0,PI/4,0),{ao:0})}
    // төбесінде: көз, қас, мүйіз
    const top=(.5-CUT[c])*H,hw=c==='A'?.36:.44;both(s=>{R.put(head,ball(.3,12,9),c==='A'||col===DN?DN:DN,M(s*hw,top-.08,.3,0,0,0,[1,.95,1.15]),{gloss:.3,ao:0});R.put(head,ball(.21,12,9),GLO,M(s*(hw+.02),top-.05,.5),LIT);R.put(head,ball(.1,8,8),DN,M(s*(hw+.0),top-.05,.69,0,0,0,[.42,1.35,.4]),LIT);
      R.put(head,box(.62,.16,.6,.05),col===RD?NV:RD,M(s*(hw+.03),top+.17,.42,.1,0,s*.42),{ao:0,gloss:.3});
      R.put(head,tubeG([[s*hw,top+.05,.1],[s*(hw+.3),top+.5,-.25],[s*(hw+.42),top+.95,-.7],[s*(hw+.25),top+1.35,-1.05]],[[.16],[.12],[.075],[.01]],{rings:8,segs:7,paint:(q,k)=>q.copy(WH).multiplyScalar(k*16%2<1?1:.72)}),null,null,{ao:0})});
    if(!k)for(const [x,h] of [[-.2,.5],[0,.8],[.2,.5]])R.put(head,cone(.1,h,5),GLO,M(x,top-.02,-.1,-.15,0,-x),{gloss:.8,ao:0});
    heads.push({head,jaw:jw,ch,scale:k?.86:1.02})}
  // құйрық: T-дан Z-ке дейін
  const tl=R.chain(9,.88);tl.p=tl.b.map(()=>V3());R.put(null,tubeG([[0,0,0],[0,0,4],[0,0,7.92]],[[.55],[.26],[.08]],{rings:20,segs:9}),DN,null,{on:tl,gloss:.4});
  [...'TUVWXYZ'].forEach((c,i)=>{const b=tl.b[i+1];R.put(b,glyph(c,1.5-i*.1,.36,.05),PAL[i%3],M(0,.28-i*.02,(i+1)*.88,0,-X90,0),{gloss:.12})});both(s=>R.put(tl.b[9],cone(.2,1.3,4),WH,M(s*.12,0,7.7,X90,0,s*-.35)));R.put(tl.b[9],cone(.24,1.7,4),RD,M(0,0,7.7,X90));
  let wt=0;
  return actor(R,0xff4a5a,{heads,lie:.95,rad:(u,k,s)=>(k?1:1.12)*(1+Math.max(0,s.w.inhale)*.14*Math.sin(u*9-s.t*14)),
    pose(s){const {w,t,live}=s,sl=w.sleep,pitch=-w.rear*.48-s.air*.22+s.rk.p-w.inhale*.06;
      inner.position.set(0,3.2+Math.sin(s.step*2)*.09*s.walk-sl*1.45-s.d2*1.75-w.stun*.3+w.rear*.25,-1.6);inner.rotation.set(pitch+s.d2*.08,0,s.rk.r-s.turn*.05*live-s.vs*.02+s.d2*.12);
      books.forEach((b,i)=>{b.rotation.set(Math.sin(t*1.9-i*.8)*.025*live,Math.sin(s.step-i*.7)*.06*s.walk+w.tail*Math.sin(t*9-i)*.08,Math.sin(t*1.3-i*.9)*.03*live+Math.sin(s.step-i*.8)*.05*s.walk+s.d2*(i%2?.16:-.12));b.scale.setScalar(1+s.breath*(i<2?1.6:.8)+(i<2?w.inhale*.06:0))});
      wt+=s.dt*(2.1+s.air*7+w.wild*.9);const amp=.14+s.air*.62+w.rear*.22+w.wild*.08,f=Math.sin(wt);
      for(const o of wings){o.g.rotation.set(-w.rear*.2,o.s*(.42+Math.cos(wt)*.1+s.d2*.3+sl*.7-s.air*.3),o.s*((f*amp+.5+w.rear*.3-s.air*.25)*live-s.d2*.35-sl*.55));for(const p of o.pages){const k=p.userData.k;p.rotation.set(.12+Math.sin(wt-k*.6-.8)*(.1+s.air*.35)*live-s.air*.2,0,o.s*(-.5+k*.2+.0)+Math.sin(t*6+k*2)*.025*live)}}
      rel(inner,R.root,IN);legs(s,L,IN);
      for(let i=0;i<=9;i++){const u=i/9,p=tl.p[i],wh=w.tail;p.set((Math.sin(t*1.3-u*4)*u*u*(2.4+s.walk)*live+u*u*1.4)*(1-wh)-clamp(s.turn,-4,4)*u*u*(1.1+wh*.6),Math.max(.62+s.floor,2.9-u*(2.7-wh*1.6)+Math.max(0,u-.6)*2.2+Math.sin(t*1.7-u*5)*.3*u*live*(1-wh)-sl*.9*(1-u)-s.d2*1.2*(1-u)-s.air*u*1.2-w.rear*.9*(1-u)),-2.6-u*(5.6+wh*1.6))}pathFrames(tl,0)},
    base(k,o,s){o.set(k*.56,1.55-Math.abs(k)*.12,2.55+(k%2?.35:0)).applyMatrix4(IN)},
    idle(k,i,o,s){const a=Math.abs(k),q=Math.sign(k),t=s.t*(1+s.w.wild*.7);o.set(q*[0,1.95,3.75,5.3][a]+Math.sin(t*1.1+s.p)*.3-s.vs*.12,[8.9,8.5,7.6,6.0][a]+Math.sin(t*1.7+s.p)*.28,[2.6,2.8,3.0,3.3][a]+Math.sin(t*1.4+s.p*2)*.35+s.vf*.1)},
    // мойын тік көтеріледі, сонда сөз оқылады; шаққанда ғана алға созылады
    ctrl(k,a,b,c,h,s,lie,bite){const f=Math.max(lie,bite);b.set(a.x+k*.45,lerp(a.y+1.1,a.y+1.6,f),a.z+.35+f*.8);c.set(lerp(h.x-k*.12,lerp(a.x,h.x,.8),f),lerp(h.y-1.5,h.y+1.3*(1-lie*.4),f),lerp(h.z-.35,h.z-1.9,f))},
    whirl(k,i,o,s){const a=(k+.5)*.88;o.set(Math.sin(a)*6.4,2.6+(i%2)*1.3,Math.cos(a)*6.4)},
    low(k,i,o,s){o.set(k*1.8+Math.sin(s.t*2.4+s.p)*.5*s.w.stun,(.75+s.w.stun*(1-s.w.sleep)*(1.3+(i%2)*.7)),5.3-Math.abs(k)*.7+(i%2)*.8)}})};

/* ---------- Қара таразы (құқық негіздері) ---------- */
FINALS.law=()=>{
  const R=new Rig(),RO=C(0x2b2c3c),RI=C(0x6a1626),GD=C(0xcfa04a),GB=C(0x8a6426),SN=C(0xb9b4a8),SD=C(0x8b8780),IR=C(0x4b505e),SK=C(0xcfc9bb),BK=C(0x15131a),HO=glow(0xffc040,2.3),SE=C(0x9c1f2c);
  const inner=R.bone(null,0,2.35,0),torso=R.bone(inner,0,.2,-.1),hd=R.bone(torso,0,4.55,.22),beam=R.bone(torso,0,3.95,-.28);
  const flute=(w,y)=>1-.055*Math.abs(Math.sin(w*7));
  // тұғыр мен бағандар
  R.put(inner,box(4.3,.34,3.5,.06),SN,M(0,.03,0));R.put(inner,box(3.8,.3,3.0,.06),SD,M(0,.32,0));R.put(inner,box(4.0,.3,3.2,.05),SD,M(0,-.26,0));R.put(inner,box(4.34,.07,3.54,.02),GD,M(0,.12,0),G1);
  R.put(inner,box(2.6,.34,.12,.03),BK,M(0,-.02,1.78),{ao:0});
  for(let i=-3;i<=3;i++)R.put(inner,glyph('§',.24,.06,.01),GD,M(i*.34,-.02,1.86),{gloss:1,ao:0});
  const L=[];both(s=>{for(const f of [1,-1]){const l=leg(R,[s*1.6,-.35,f*1.2],[s*1.95,0,f*1.5],1.0,1.05,[s*.4,0,f],{front:f>0,ph:(s>0)===(f>0)?0:PI,air:V3(s*1.5,-2.15,f*1.0-.5)});L.push(l);
    R.put(l.b1,lat([[.62,-.1],[.62,.06],[.5,.14],[.47,.2],[.47,.92]],22,flute),SN);R.put(l.b2,lat([[.46,.06],[.5,.95]],22,flute),SN);R.put(l.b2,lat([[.3,-.04],[.51,-.02],[.51,.1],[.3,.12]],16),GB,null,G1);
    R.put(l.bf,lat([[.0,.42],[.52,.4],[.58,.32],[.52,.24],[.68,.2],[.7,.02]].reverse(),18),SD)}});
  // баған-төреші: каннелюралы діңгек, алдынан ашық мантия
  R.put(torso,lat([[1.0,.2],[1.02,.4],[.84,.56],[.8,.7],[.7,3.5],[.8,3.62],[.95,3.8],[.95,3.95]],36,(w,y)=>y>.6&&y<3.55?1-.07*Math.abs(Math.sin(w*9)):1),SN);
  R.put(torso,lat([[.62,-.05],[.72,0],[.72,.1],[.62,.14]],28),GD,M(0,2.75,.72,X90),{gloss:1,ao:0});R.put(torso,disc(.64,24),BK,M(0,2.75,.8,X90),{ao:0});R.put(torso,glyph('§',.98,.16,.03),HO,M(0,2.75,.88),LIT);
  const robe=(u,v)=>{const th=.42-.24*v+(u)*(PI*2-.84+.48*v),y=.1+v*3.85,r=(1.95-.95*v**.8+.22*Math.sin(v*PI))*(1+.075*(1-v*.75)*Math.sin(th*13+Math.sin(v*4)));return [Math.sin(th)*r,y,Math.cos(th)*r*.92]};
  R.put(torso,patch(robe,84,10),(q,x,y,z,nx,ny,nz)=>{const a=Math.atan2(x,z),e=Math.abs(a)-(.42-.24*(y-.1)/3.85);q.copy(RO);if(e<.1||y<.3)q.copy(GD).multiplyScalar(.8)},null,{layer:1,gloss:.1});
  both(s=>R.put(torso,patch((u,v)=>[s*(.5+v*.55-u*.0+u*.62),4.02-v*2.6-u*.05,.86+.22*Math.sin(u*PI)-v*.0+v*.28-u*.32],4,8),RI,null,{layer:1}));
  R.put(torso,lat([[1.86,3.28],[1.9,3.36],[1.62,3.74],[1.2,4.05],[.7,4.22],[.5,4.3]],34,(w,y)=>1+.03*Math.sin(w*12)),RO,null,G3);R.put(torso,lat([[1.8,3.2],[1.95,3.24],[1.95,3.4],[1.84,3.42]],34),GD,null,G1);
  // жең: иінағашқа жайылған екі қол
  both(s=>{R.put(beam,patch((u,v)=>{const x=.75+u*1.75,dr=v*(1.25-.35*u+.12*Math.sin(u*11));return [s*x,.18-dr,.30+.12*Math.sin(u*9)*v]},14,5),(q,x,y)=>q.copy(y<-.82?GB:RO),null,{layer:1});R.put(beam,patch((u,v)=>{const x=.75+u*1.75,dr=v*(1.2-.35*u+.12*Math.sin(u*9));return [s*x,.18-dr,-.30-.12*Math.sin(u*9)*v]},14,5),RO,null,{layer:1});
    R.put(beam,tubeG([[s*.7,.1,0],[s*1.6,.12,0],[s*2.45,.05,0]],[[.42,.38],[.36,.33],[.3,.26]],{rings:6,segs:10,ref:V3(0,0,1)}),RO);R.put(beam,box(.5,.44,.62,.12),SK,M(s*2.68,.05,.05));for(let i=0;i<4;i++)R.put(beam,box(.11,.5,.2,.04),SK,M(s*(2.51+i*.125),.02,.33,.2,0,0))});
  // иінағаш, табақтар
  R.put(beam,tubeG([[-4.55,.42,0],[-3.6,.12,0],[-1.5,.0,0],[0,.06,0],[1.5,.0,0],[3.6,.12,0],[4.55,.42,0]],[[.09],[.15],[.2],[.24],[.2],[.15],[.09]],{rings:30,segs:9,ref:V3(0,0,1)}),GD,null,G1);
  both(s=>{for(const [x,r] of [[3.1,.27],[3.9,.24]])R.put(beam,lat([[.12,-.1],[r,-.04],[r,.04],[.12,.1]],12),GB,M(s*x,x>3.5?.2:.08,0,0,0,X90),G1);R.put(beam,ball(.2,12,9),GD,M(s*4.6,.46,0),G1);R.put(beam,cone(.12,.6,6),GD,M(s*4.66,.5,0,0,0,-s*.6),G1)});
  const pans=[-1,1].map(s=>{const b=R.bone(beam,s*4.2,.2,0);b.userData.s=s;R.put(b,new THREE.TorusGeometry(.16,.05,6,12),GD,M(0,-.14,0),G1);
    for(let i=0;i<3;i++){const a=i/3*PI*2+PI/6,X=Math.sin(a)*1.14,Z=Math.cos(a)*1.14;for(let j=0;j<7;j++){const u=(j+.5)/7;R.put(b,new THREE.TorusGeometry(.12,.034,4,7).scale(.75,1.25,1),j%2?GB:GD,M(X*u,-.28-u*2.0,Z*u,0,a+(j%2?X90:0),0),{gloss:1,shade:0})}}
    R.put(b,lat([[0,-2.86],[.5,-2.8],[.95,-2.58],[1.2,-2.28],[1.27,-2.27],[1.27,-2.2],[1.18,-2.2],[.9,-2.48],[.45,-2.68],[0,-2.72]],30),GD,null,G1);return b});
  for(let i=0;i<16;i++){const a=i*2.4,r=.18+.17*Math.sqrt(i)*1.1;R.put(pans[0],lat([[0,-.05],[.27,-.05],[.3,0],[.27,.05],[0,.05]],12),i%3?GD:C(0xf0c860),M(Math.sin(a)*r,-2.45+(16-i)*.032,Math.cos(a)*r,Math.sin(i*5)*.5,0,Math.cos(i*3)*.5),G1)}
  tome(R,pans[1],1.05,1.3,.36,RI,M(0,-2.32,0,X90,0,.4),{band:GD});R.put(pans[1],lat([[0,-.3],[.24,-.3],[.27,-.22],[.22,-.14],[.22,.14],[.27,.22],[.24,.3],[0,.3]],14),GB,M(.05,-1.92,.1,0,.5,X90),G6);R.put(pans[1],lat([[.06,0],[.07,1.0]],8),GB,M(.05,-1.92,.1,X90,0,0),G6);
  // бас: тас бет, көзіндегі байлауыш, күкіл мен тәж
  R.put(hd,face({stern:1.2,jaw:.4}),(q,x,y,z)=>{q.copy(SK);if(z>.6&&Math.abs(y+.41)<.05&&Math.abs(x)<.2)q.multiplyScalar(.5)},M(0,.35,.1,0,0,0,.95),{ao:0});
  R.put(hd,lat([[.79,-.19],[.83,-.15],[.85,0],[.83,.17],[.78,.2]],30),BK,M(0,.5,.13,-.06,0,0,[.93,1.05,1.16]),{gloss:.25,ao:0});both(s=>{R.put(hd,ext([[-.24,.02],[.2,.1],[.24,.0],[.05,-.07]],.05,.01),HO,M(s*.3,.5,1.11,0,s*.32+(s<0?PI:0),0),LIT)});R.put(hd,lat([[.8,0],[.84,.02],[.84,.06],[.8,.08]],30),GD,M(0,.68,.12,-.06,0,0,[.94,1,1.16]),{gloss:1,ao:0});
  // кірпік-жарық сызаттары
  both(s=>R.put(hd,ext([[0,0],[.05,-.3],[-.02,-.55],[.02,-.3],[-.05,-.12]],.04,0),HO,M(s*.36,.3,.93,-.1,s*.3,s*.1),LIT));
  const hood=(k,o)=>(u,v)=>{const th=.72+u*(PI*2-1.44),y=-.75+v*2.15,r=(v<.6?1.12-.1*v:1.06*Math.sqrt(Math.max(0,1-((v-.6)/.42)**2)))*k;return [Math.sin(th)*r,y+(1-Math.cos(th))*.0+(v>.6?.0:0),Math.cos(th)*r*1.02-.08-(v>.8?(v-.8)*.9:0)+o]};
  R.put(hd,patch(hood(1.1,0),28,12),(q,x,y,z)=>q.copy(RO).lerp(GD,z>.62&&y<1.3?.8:0),null,{layer:1,gloss:.1});
  for(let i=-2;i<=2;i++)R.put(hd,ext([[-.1,0],[.1,0],[.06,.45-Math.abs(i)*.07],[0,.85-Math.abs(i)*.14],[-.06,.45-Math.abs(i)*.07]],.09,.02),GD,M(Math.sin(i*.42)*.86,.98-Math.abs(i)*.05,.1+Math.cos(i*.42)*.86,-.12,i*.42,-i*.12),{gloss:1,ao:0});
  // байлауыштың екі ұшы
  const tails=[-1,1].map(s=>{const b=R.bone(hd,s*.92,.5,-.1);b.userData.s=s;R.put(b,patch((u,v)=>[s*(v*1.7),(u-.5)*(.34+v*.2)-v*v*.35+Math.sin(v*6)*.06,-.15*v-Math.sin(v*5)*.14],3,9),(q,x)=>q.copy(Math.abs(x)>1.5?GD:BK),null,{layer:1});return b});
  // шынжырлар: құлып-жақ, § және мөр
  const link=(j)=>new THREE.TorusGeometry(.17,.055,4,8).scale(1,1.75,1),heads=[];
  const lockTeeth=(b,y,z,up,n,w)=>{for(let j=0;j<n;j++){const X=(j/(n-1)-.5)*w;R.put(b,cone(.1,.32,4),GD,M(X,y,z,up?PI:0,PI/4,0),{gloss:1,ao:0})}};
  for(let i=0;i<7;i++){const k=i-3,a=Math.abs(k),N=9,ch=R.chain(N,.74),head=R.bone(null,0,8,3),jw=R.bone(head,0,-.05,-.3);
    for(let j=0;j<N;j++)for(const h of [0,1]){const z=(j+.25+h*.5)*.74;R.put(ch.b[j],link(),h?GB:IR,M(0,0,z,X90,h?X90:0,0),{gloss:.8})}
    if(a===1){R.put(head,glyph('§^',2.1,.42,.07),GD,M(0,.05,0),{gloss:1,ao:0});R.put(jw,glyph('§_',2.1,.42,.07),GD,M(0,.0,.3),{gloss:1,ao:0});both(s=>R.put(head,ext([[-.16,.0],[.15,.09],[.16,-.05],[-.08,-.09]],.08,.01),HO,M(s*.2,.62,.27,0,s<0?PI:0,0),LIT));both(s=>{R.put(head,tubeG([[s*.3,1.0,-.05],[s*.62,1.2,-.1],[s*.74,1.6,-.25]],[[.13],[.09],[.01]],{rings:6,segs:6}),GB,null,G1)});lockTeeth(head,-.02,.12,1,3,.5);lockTeeth(jw,.0,.42,0,3,.42);R.put(head,ball(.24,10,8),IR,M(0,.1,-.35),G6)}
    else if(a===3){const half=u=>{const p=[];for(let j=0;j<=18;j++){const w=j/18*PI,r=.86+.07*Math.sin(j*2.1);p.push([Math.cos(w)*r,Math.sin(w)*r])}return p.map(([x,y])=>u?[x,y]:[-x,-y])};
      R.put(head,ext(half(1),.5,.1),SE,M(0,0,.0),{gloss:.45,ao:0});R.put(jw,ext(half(0),.5,.1),SE,M(0,.02,.3),{gloss:.45,ao:0});R.put(head,ext([[-.62,.06],[.62,.06],[.44,.44],[0,.62],[-.44,.44]],.08,.02),SE.clone().multiplyScalar(.6),M(0,0,.25),{ao:0});
      both(s=>{R.put(head,ext([[-.18,.02],[.17,.12],[.18,-.06],[-.1,-.1]],.08,.01),HO,M(s*.27,.3,.31,0,s<0?PI:0,0),LIT);R.put(jw,patch((u,v)=>[s*(.18+v*.34)+(u-.5)*.34,-.7-v*1.05+(v>.99?.16*Math.abs(u-.5)*2:0),.1-.15*Math.sin(v*4)],2,6),(q,x,y)=>q.copy(y<-1.6?GD:RI),null,{layer:1})});
      lockTeeth(head,.03,.18,1,5,1.2);lockTeeth(jw,-.02,.5,0,4,.95);R.put(head,new THREE.CylinderGeometry(.34,.5,.4,12),GD,M(0,.1,-.4,X90),G1)}
    else{const w=k?1.35:1.6,h=k?.72:.85;R.put(head,box(w,h,.85,.12),IR,M(0,h/2+.02,.05),{gloss:.75,ao:0});R.put(head,box(w+.08,.13,.93,.04),GD,M(0,.1,.05),{gloss:1,ao:0});R.put(jw,box(w,h*.7,.85,.12),IR,M(0,-h*.35,.35),{gloss:.75,ao:0});R.put(jw,box(w+.08,.12,.93,.04),GD,M(0,-.08,.35),{gloss:1,ao:0});
      R.put(head,tubeG([[-w*.33,h-.05,.0],[-w*.36,h+.5,0],[0,h+.92,0],[w*.36,h+.5,0],[w*.33,h-.05,0]],[[.13],[.13]],{rings:16,segs:8,ref:V3(0,0,1)}),SD,null,G1);
      both(s=>{R.put(head,ball(.13,10,8),HO,M(s*w*.23,h*.66,.46,0,0,0,[1,1,.5]),LIT);R.put(head,ext([[-.05,0],[.05,0],[.1,-.26],[-.1,-.26]],.06,.01),HO,M(s*w*.23,h*.62,.49),LIT);R.put(head,box(w*.36,.11,.18,.03),GD,M(s*w*.24,h*.66+.2,.5,0,0,s*.36),{gloss:1,ao:0})});
      lockTeeth(head,.04,.4,1,k?5:6,w*.82);lockTeeth(jw,.0,.68,0,k?4:5,w*.68);R.put(head,ball(.3,10,8),IR,M(0,.2,-.42),G6)}
    heads.push({head,jaw:jw,ch,scale:k?.9:1.05})}
  const T=new THREE.Matrix4(),sw=[0,0],sv=[0,0];
  return actor(R,0xffcf5a,{heads,lie:.75,rad:()=>1.05,
    pose(s){const {w,t,live}=s,sl=w.sleep;
      inner.position.set(0,2.35+Math.sin(s.step*2)*.07*s.walk-sl*.55-s.d2*1.5-w.stun*.2+w.rear*.35+s.air*.3,w.rear*-.4);inner.rotation.set(-w.rear*.3+s.rk.p*.7+s.air*.12+s.d2*.12,0,s.rk.r*.7+Math.sin(s.step)*.035*s.walk+s.d2*.14);
      torso.rotation.set(sl*.16+w.stun*.2-w.inhale*.1+s.air*.12+s.d2*.32,Math.sin(t*.7)*.04*live,-s.turn*.04*live);torso.scale.set(.92*(1+s.breath),.9*(1-sl*.1),.92*(1+s.breath));
      hd.rotation.set(sl*.45+w.stun*.35+s.d2*.5-w.rear*.25-w.inhale*.2,clamp(Math.atan2(s.lx,Math.max(1.5,s.lz)),-.7,.7)*live*(1-sl)*(1-w.stun),Math.sin(t*.8)*.04*live+w.stun*Math.sin(t*4)*.12);
      // иінағаш: алтын жақ басып тұрады, айналғанда табақтар сыртқа ұшады
      beam.rotation.set(0,w.tail*0,(.1+Math.sin(t*1.1)*.07*(1+w.wild))*live*(1-w.tail)+w.stun*.28*Math.sin(t*2.6)+w.rear*.18*Math.sin(t*6)-s.d2*.42+sl*.08);
      pans.forEach((b,i)=>{const q=b.userData.s,out=w.tail*1.15+w.rear*.35+s.air*.3;sv[i]+=(-22*(sw[i]-(-s.vs*.07))-2.2*sv[i])*s.dt;sw[i]=clamp(sw[i]+sv[i]*s.dt,-.6,.6);b.rotation.set(-s.vf*.05-inner.rotation.x*.8+Math.sin(t*1.6+i)*.05*live+w.inhale*.3,s.turn*.05,sw[i]+q*out-beam.rotation.z*(1-w.tail)-torso.rotation.z+Math.sin(t*1.3+i*2)*.05*live)});
      for(const b of tails){const q=b.userData.s;b.rotation.set(0,q*(.75+Math.sin(t*2.1+q)*.2-s.air*.2),q*(-.45+Math.sin(t*2.7+q*2)*.16*live+s.air*.5+w.tail*.4-sl*.5))}
      rel(torso,R.root,T);rel(inner,R.root,IN);legs(s,L,IN)},
    base(k,o,s){o.set(k*.36,3.55-Math.abs(k)*.18,-.95).applyMatrix4(T)},
    idle(k,i,o,s){const a=Math.abs(k),q=Math.sign(k),t=s.t*(1+s.w.wild*.7);o.set(q*[0,2.2,4.1,5.6][a]+Math.sin(t*1.1+s.p)*.35-s.vs*.12,[8.7,8.3,7.8,5.9][a]+Math.sin(t*1.7+s.p)*.3,[2.3,2.6,2.7,3.0][a]+Math.sin(t*1.4+s.p*2)*.4+s.vf*.1)},
    whirl(k,i,o,s){const a=(k+.5)*.88;o.set(Math.sin(a)*6.8,3.2+(i%2)*1.4,Math.cos(a)*6.8)},
    ctrl(k,a,b,c,h,s,lie,bite){b.set(a.x+k*1.0+(k?0:0),Math.max(a.y+1.6,lerp(a.y,h.y,.8)+1.2*(1-lie)),a.z-.5);c.set(lerp(a.x,h.x,.9),h.y+.5+bite*1.2,h.z-Math.max(1.6,(h.z-a.z)*.5))},
    low(k,i,o,s){const a=Math.abs(k),q=Math.sign(k);o.set(q*[0,2.0,3.7,5.0][a]+Math.sin(s.t*2.4+s.p)*.5*s.w.stun,(.75+s.w.stun*(1-s.w.sleep)*(1.2+(i%2)*.7)),[4.6,4.4,3.6,2.4][a])}})};

/* ---------- Медуза Горгона (дүниежүзі тарихы) ---------- */
FINALS.world=()=>{
  const R=new Rig(),SK=C(0x8fa684),SG=C(0x2f6a4c),S2=C(0x1f4c3c),S3=C(0x5a9a5c),BL=C(0xd9c58a),BD=C(0xb39a5c),BZ=C(0xc48a3c),B2=C(0x8a5a26),GO=C(0xe0b048),CR=C(0x9a2430),MB=C(0xe2dccd),M2=C(0xb8b0a0),DK=C(0x14180f),GL=glow(0xffc42e,2.2),IV=C(0xf4ead0),RD=C(0x8c2434);
  const inner=R.bone(null,0,3.0,0),torso=R.bone(inner,0,.35,0),hd=R.bone(torso,0,3.05,.1),sc=(q,i,j,u)=>u>.66?q.copy(i%2?BL:BD):q.copy((i+j)%2?SG:S2).lerp(S3,Math.max(0,.4-u)*.7);
  // денесі: белден төмен ұзын жылан
  const N=26,tl=R.chain(N,.62);tl.up=1;tl.p=tl.b.map(()=>V3());R.put(null,tubeG([[0,0,0],[0,0,8],[0,0,16.12]],[[.6,.42],[.84,.7],[1.02,.97],[1.0,.95],[.92,.88],[.82,.78],[.7,.68],[.56,.54],[.4,.4],[.24,.24],[.05,.05]],{rings:62,segs:14,paint:(q,k,j,u,i)=>{sc(q,i,j,u);if(u<.3*Math.max(0,Math.sin(i*.9)))q.lerp(BZ,.7)}}),null,null,{on:tl,gloss:.18});
  // сауыт: қола кеуде, белдік, былғары жолақтар
  const EL=[1.12,1,.8];R.put(torso,lat([[.80,-.35],[.84,-.1],[.76,.35],[.84,.85],[1.0,1.35],[1.04,1.75],[.94,2.1],[.62,2.35],[.42,2.42]],36),BZ,M(0,0,0,0,0,0,EL),G1);
  R.put(torso,lat([[.86,-.5],[.93,-.44],[.93,-.16],[.86,-.1]],32),GO,M(0,0,0,0,0,0,EL),G1);R.put(torso,lat([[.42,2.36],[.52,2.42],[.5,2.56],[.4,2.62]],24),GO,M(0,0,0,0,0,0,EL),G1);R.put(torso,lat([[.34,2.4],[.3,3.0],[.32,3.2]],14),SK);
  both(s=>{R.put(torso,ext([[0,-.02],[.78,.1],[.86,.36],[.66,.56],[.05,.44]],.12,.05),GO,M(s*.05,1.42,.79,-.12,s*.28,0,[s,1,1]),G1);R.put(torso,tubeG([[s*.06,1.36,.86],[s*.32,1.18,.8],[s*.5,.75,.63],[s*.36,.2,.62],[s*.04,-.06,.7]],[[.03],[.055],[.06],[.05],[.03]],{rings:14,segs:6}),GO,null,G1)});R.put(torso,tubeG([[0,1.3,.85],[0,.8,.71],[0,.1,.68]],[[.02],[.045],[.03]],{rings:6,segs:6}),B2,null,G1);
  R.put(torso,lat([[0,.1],[.2,.08],[.28,0],[.34,.02],[.36,.08],[.3,.1]],20),GO,M(0,1.62,.86,X90),{gloss:1,ao:0});R.put(torso,ball(.13,10,8),GL,M(0,1.62,.94),LIT);
  for(let i=0;i<18;i++)for(const l of [0,1]){const a=(i+l*.5)/18*PI*2,X=Math.sin(a)*(1.0-l*.04),Z=Math.cos(a)*(.78-l*.03),L=l?1.35:1.0;R.put(torso,slab(.28,L,.06),l?C(0x5c3418):CR,M(X*1.1,-.45-L/2,Z*1.2,-.25,a,0),{gloss:.1});R.put(torso,box(.3,.2,.1,.03),GO,M(X*1.08+Math.sin(a)*L*.1,-.42-L,Z*1.2+Math.cos(a)*L*.12,-.25,a,0),G1)}
  // қолдар: оңында қылыш, солында қалқан
  const arms=[-1,1].map(s=>{const u=R.bone(torso,s*1.2,1.95,0),f=R.bone(u,0,-1.25,0);u.userData.s=s;
    R.put(u,ball(.44,14,10),GO,M(s*.04,.02,0,0,0,0,[1.05,.9,1]),G1);for(let i=0;i<3;i++)R.put(u,lat([[.36,-.12],[.5-i*.02,-.16],[.5-i*.03,-.02],[.3,.14]],16),i%2?B2:BZ,M(s*(.1+i*.05),-.12-i*.17,0,0,0,s*.12),G1);
    R.put(u,tubeG([[0,0,0],[0,-.6,.03],[0,-1.25,0]],[[.27],[.29],[.21]],{rings:8,segs:10}),SK);R.put(f,tubeG([[0,.05,0],[0,-.45,.02],[0,-1.05,0]],[[.22],[.25],[.15]],{rings:7,segs:10}),SK);R.put(f,lat([[.18,-1.0],[.24,-.92],[.29,-.3],[.33,-.2],[.27,-.14]],14),BZ,null,G1);
    R.put(f,ball(.2,10,8),SK,M(0,-1.16,0,0,0,0,[1,1.1,.8]));for(let i=0;i<4;i++)R.put(f,tubeG([[(i-1.5)*.1,-1.22,.1],[(i-1.5)*.12,-1.34,.2],[(i-1.5)*.11,-1.3,.34]],[[.06],[.055],[.012]],{rings:4,segs:5}),GO,null,G1);return {u,f,s}});
  R.put(arms[0].f,lat([[.07,-.35],[.07,.3]],8),B2,M(0,-1.22,.1,X90));R.put(arms[0].f,box(.62,.12,.16,.04),GO,M(0,-1.22,.42,0,0,X90),G1);R.put(arms[0].f,ball(.12,8,6),GO,M(0,-1.22,-.3),G1);
  R.put(arms[0].f,ext([[-.12,0],[-.1,.9],[-.24,1.7],[-.2,2.2],[.06,2.85],[.2,2.1],[.14,1.3],[.12,0]],.09,.035),C(0xd8dce2),M(0,-1.22,.48,X90,0,X90),{gloss:1,ao:0});
  // дөңгелек қалқан: меандр жиек, ортасында жылан-ирек
  const sh=arms[1].f;R.put(sh,lat([[1.36,-.1],[1.4,-.04],[1.36,.04],[1.18,.05],[1.12,.1],[.7,.24],[0,.32]],40),(q,x,y,z)=>{const r=Math.hypot(x,z);q.copy(r>1.15?GO:CR)},M(0,-.75,.36,X90),{gloss:.8,ao:0});R.put(sh,lat([[0,-.06],[1.34,-.1]].reverse().reverse(),30),B2,M(0,-.75,.36,X90),G3);
  for(let i=0;i<14;i++){const a=i/14*PI*2,m=M(0,-.75,.36,X90).multiply(M(Math.sin(a)*.93,.2,Math.cos(a)*.93,0,a,0));for(const [x,z,w,d] of [[0,.1,.3,.055],[-.12,0,.055,.25],[0,-.1,.2,.055],[.08,-.04,.055,.12]])R.put(sh,slab(w,.05,d),GO,m.clone().multiply(M(x,0,z)),{gloss:1,ao:0})}
  {const p=[];for(let i=0;i<=20;i++){const w=i/20*PI*3.6,r=.1+.028*i;p.push([Math.cos(w)*r,-.75+Math.sin(w)*r,.69])}R.put(sh,tubeG(p,[[.06],[.07],[.03]],{rings:40,segs:5}),GO,null,{gloss:1,ao:0})}
  // басы: қатал бет, жанған көз, азу тіс
  R.put(hd,face({stern:1.5,jaw:.42}),(q,x,y,z)=>{q.copy(SK);const X=Math.abs(x);if(z>.5){if(Math.abs(y+.41)<.075&&X<.21)q.copy(RD);const e=Math.exp(-(((X-.27)/.17)**2)-(((y-.1)/.12)**2));q.lerp(S2,e*.85)}if(X>.5||y>.62)q.lerp(SG,clamp((Math.max(X-.45,(y-.6)))*2.4,0,.8))},M(0,.42,.12,0,0,0,.92),{ao:0});
  both(s=>{R.put(hd,ext([[-.19,-.02],[-.05,.07],[.12,.1],[.21,.09],[.1,-.05],[-.06,-.07]],.12,.03),GL,M(s*.26,.52,.83,0,s*.32+(s<0?PI:0),0),LIT);R.put(hd,ball(1,8,8),DK,M(s*.27,.535,.9,0,s*.3,0,[.028,.075,.03]),LIT);
    R.put(hd,tubeG([[s*.05,.57,.96],[s*.24,.7,.93],[s*.5,.84,.7]],[[.035],[.07],[.02]],{rings:6,segs:6}),S2);for(const [x,y,l] of [[.11,.06,.17]])R.put(hd,cone(.032,l,5),IV,M(s*x,y,.97,PI+.1,0,0),{ao:0});for(let i=0;i<4;i++)R.put(hd,box(.1,.07,.03,.02),S3,M(s*(.42+i*.035),.36-i*.11,.72-i*.02,0,s*.8,0),{ao:0})});
  R.put(hd,lat([[.8,0],[.84,.03],[.84,.17],[.8,.2]],30),GO,M(0,.93,.1,-.24,0,0,[.8,1,.98]),{gloss:1,ao:0});for(let i=-2;i<=2;i++)R.put(hd,cone(.09,.55-Math.abs(i)*.09,4),GO,M(Math.sin(i*.4)*.66,1.08,.12+Math.cos(i*.4)*.84-.02,-.05,0,-i*.2),{gloss:1,ao:0});
  // шаш: қозғалмайтын ұсақ жыландар
  for(let i=0;i<14;i++){const a=.95+i/13*(PI*2-1.9),up=i%3,X=Math.sin(a),Z=Math.cos(a),y0=1.0-up*.22,l=.75+(i%4)*.14,w=i%2?.3:-.3;R.put(hd,tubeG([[X*.5,y0,Z*.55+.05],[X*(.85+up*.1),y0+.12-up*.1,Z*.8],[X*(.98+up*.12)+w*Z*.4,y0-.5,Z*.92],[X*(1.05+up*.12)-w*Z*.4,y0-.5-l*.6,Z*.95+.08],[X*(1.25+up*.1),y0-.5-l,Z*1.1+.22]],[[.17],[.18],[.16],[.13],[.1],[.13],[.02]],{rings:15,segs:6,paint:(q,k,j,u,r)=>q.copy((r+j)%2?SG:S2).lerp(i%2?S3:BZ,.25)}),null,null,{gloss:.25})}
  // алтын қанаттар (мифтегі Горгонадай)
  const feather=(l,w)=>ext([[0,-w*.35],[l*.3,-w*.5],[l*.8,-w*.42],[l,-.02],[l*.82,w*.4],[l*.3,w*.5],[0,w*.35]],.05,.018);
  const wings=[-1,1].map(s=>{const a=R.bone(torso,s*.55,1.75,-.62),b=R.bone(a,s*1.7,0,0),F=[];R.put(a,tubeG([[0,0,0],[s*.85,.14,0],[s*1.7,0,0]],[[.2],[.2],[.17]],{rings:6,segs:8,ref:V3(0,1,0)}),BZ,null,G1);R.put(b,tubeG([[0,0,0],[s*.8,.06,0],[s*1.6,-.05,0]],[[.18],[.13],[.04]],{rings:6,segs:8,ref:V3(0,1,0)}),BZ,null,G1);R.put(b,ball(.24,10,8),GO,null,G1);
    const flip=s<0?PI:0;for(let i=0;i<4;i++){R.put(a,feather(1.9+i*.12,.5),i%2?BZ:GO,M(s*(.3+i*.42),-.05,-.05-i*.03,0,flip,-X90+.1),{gloss:.85});R.put(a,feather(.95,.42),B2,M(s*(.3+i*.42),0,.06,0,flip,-X90+.1),{gloss:.85})}
    for(let i=0;i<7;i++){const r=-X90+.2+i*.2;R.put(b,feather(2.2+i*.17,.46),i%2?BZ:GO,M(s*(.05+i*.24),-.03,-.18-i*.025,0,flip,r),{gloss:.85});if(i<6)R.put(b,feather(1.05,.4),B2,M(s*(.05+i*.26),.02,.06,0,flip,r),{gloss:.85})}
    return {a,b,s}});
  // жеті жылан бас
  const heads=[];for(let i=0;i<7;i++){const k=i-3,big=k===0,A=[SG,C(0x7a5a22),C(0x2d5f6a),C(0x8a2c2c),C(0x2d5f6a),C(0x7a5a22),SG][i],A2=A.clone().multiplyScalar(.55),A3=A.clone().lerp(BL,.45),ch=R.chain(9,.6),head=R.bone(null,0,8,3),jw=R.bone(head,0,-.1,-.32);
    const pt=(q,k,j,u,r)=>u>.68?q.copy(r%2?BL:BD):q.copy(r%5===0?A3:(r+j)%2?A:A2);
    R.put(null,tubeG([[0,0,0],[0,0,2.7],[0,0,5.4]],[[.3],[.38],[.37],[.33],[.3]],{rings:30,segs:10,paint:pt}),null,null,{on:ch,gloss:.22});
    R.put(head,tubeG([[0,0,-.95],[0,.06,-.5],[0,.13,-.1],[0,.1,.35],[0,.05,.8],[0,.02,1.08],[0,.0,1.16]],[[.29,.29],[.5,.33],[.62,.36],[.46,.29],[.34,.22],[.22,.15],[.02,.02]],{rings:18,segs:14,paint:(q,k,j,u,r)=>u>.75?q.copy(RD):pt(q,k,j,u,r)}),null,null,{gloss:.25,ao:0});
    R.put(jw,tubeG([[0,.02,-.2],[0,-.03,.25],[0,-.02,.7],[0,.02,1.15],[0,.04,1.32]],[[.42,.13],[.46,.15],[.36,.12],[.23,.08],[.02,.02]],{rings:12,segs:12,paint:(q,k,j,u,r)=>u<.4?q.copy(RD):q.copy(r%2?BL:BD)}),null,null,{ao:0});
    both(s=>{R.put(head,ball(.13,12,9),GL,M(s*.4,.27,.18,0,s*.5,0,[.75,.95,1.1]),LIT);R.put(head,ball(1,6,8),DK,M(s*.475,.27,.235,0,s*.9,0,[.026,.11,.05]),LIT);R.put(head,tubeG([[s*.17,.36,.5],[s*.38,.45,.22],[s*.54,.4,-.15],[s*.62,.44,-.42]],[[.03],[.085],[.07],[.01]],{rings:8,segs:6}),A2,null,{ao:0,gloss:.3});
      R.put(head,tubeG([[s*.2,-.04,.78],[s*.21,-.28,.86],[s*.2,-.56,.76]],[[.06],[.05],[.006]],{rings:6,segs:6}),IV,null,{ao:0});for(let t=0;t<3;t++)R.put(head,cone(.032,.13,4),IV,M(s*(.35-t*.02),-.1,.5-t*.2,PI,0,0),{ao:0});R.put(jw,cone(.036,.24,5),IV,M(s*.17,.07,1.02),{ao:0});R.put(head,ball(.04,6,5),DK,M(s*.1,.12,1.05),{ao:0});
      R.put(jw,tubeG([[s*.015,.1,.6],[s*.02,.13,1.25],[s*.05,.1,1.55],[s*.16,.14,1.8]],[[.045,.02],[.04,.018],[.03,.015],[.005,.005]],{rings:8,segs:5}),C(0xc82a4a),null,{ao:0})});
    if(big)for(let t=0;t<5;t++)R.put(head,cone(.09,.55-t*.07,5),GO,M(0,.42-t*.02,.12-t*.24,-.75,0,0),{gloss:1,ao:0});
    heads.push({head,jaw:jw,ch,scale:big?1.12:.92})}
  // ежелгі бағандардың сынықтары: айналасында қалқып жүреді, құйрық ұшы біреуін орап алған
  const ST=[],fl=(w,y)=>1-.07*Math.abs(Math.sin(w*8)),drum=(b,r,h,m)=>{R.put(b,lat([[r*.7,-h/2-.02],[r,-h/2],[r,h/2],[0,h/2+.1]],32,fl),MB,m);R.put(b,lat([[0,0],[r*.7,0]],16),M2,(m||M()).clone().multiply(M(0,-h/2-.02,0)))};
  const cap=(b,m)=>{const p=(g,c,q)=>R.put(b,g,c,(m||M()).clone().multiply(q));p(lat([[.0,-.5],[.42,-.5],[.42,-.12],[.6,.05],[0,.06]],24),MB,M());p(box(1.5,.2,1.0,.04),MB,M(0,.2,0));both(s=>{p(new THREE.CylinderGeometry(.36,.36,1.04,16),M2,M(s*.62,-.1,0,X90));for(const z of [-1,1]){p(new THREE.TorusGeometry(.3,.06,6,16),MB,M(s*.62,-.1,z*.52));p(new THREE.TorusGeometry(.14,.05,6,12),MB,M(s*.62,-.1,z*.52));}})};
  for(const [x,y,z,rx,ry,rz,t] of [[-4.0,1.25,-1.4,.5,.3,.7,0],[4.15,1.5,-1.2,-.3,.8,-.5,1],[-3.2,2.9,-3.0,.9,.2,-.6,2],[3.3,3.2,-2.9,.2,.5,.9,0],[-4.7,.7,1.0,1.2,.4,.3,3],[4.8,.75,.9,.9,.2,-1.0,3]]){const b=R.bone(null,x,y,z);b.userData={...b.userData,x,y,z,rx,ry,rz};ST.push(b);t===0?drum(b,.56,1.25):t===1?cap(b):t===2?drum(b,.5,.8):R.put(b,new THREE.DodecahedronGeometry(.36,0).scale(1.2,.8,1),MB)}
  {const b=tl.b[N-2];drum(b,.62,1.5,M(0,.0,(N-2)*.62-.1,X90*.0,0,X90))}
  // құйрық жолдары: оралған, жүргендегі, қамшыдай созылған
  const hip=[0,2.8,-.1],w0=[0,2,.1],w1=[.05,1.25,-.35],coil=[hip,w0,w1,[.8,.96,-1.6],[2.3,.92,-1.7],[3.05,.9,-.3],[2.3,.86,1.2],[.5,.82,1.9],[-1.5,.76,1.65],[-2.9,.7,.6],[-3.6,.6,-.9],[-4.5,.55,-1.9],[-5.4,1.3,-1.6]],
    trail=[hip,w0,[0,1.2,-.4],[.4,.95,-1.5],[1.4,.9,-2.3],[1.4,.86,-3.4],[.1,.82,-4.1],[-1.2,.76,-4.8],[-1.1,.68,-6],[.2,.6,-6.8],[1.1,.55,-7.8],[.6,.55,-9],[-.2,.8,-9.9]],
    whip=[hip,w0,[0,1.2,-.4],[-.3,1,-1.6],[-1.4,1,-2.5],[-2.8,1.05,-2.8],[-4.2,1.1,-2.5],[-5.3,1.15,-1.7],[-6.1,1.2,-.6],[-6.6,1.3,.7],[-6.6,1.4,2],[-6.1,1.5,3.2],[-5.2,1.6,4.2]],
    nest=[hip,[0,1.6,.1],[.05,1.05,-.4],[.8,.92,-1.6],[2.2,.9,-1.5],[2.7,.88,-.1],[1.9,.84,1.3],[.2,.8,1.8],[-1.6,.74,1.4],[-2.6,.66,.1],[-2.7,.6,-1.5],[-1.7,.55,-2.8],[-.2,.6,-3.3]],
    soar=[hip,w0,[0,1.1,-.45],[.2,.3,-1.3],[.8,-.2,-2.3],[.9,-.4,-3.4],[.1,-.5,-4.4],[-.8,-.5,-5.4],[-.7,-.4,-6.5],[.2,-.2,-7.5],[.9,0,-8.5],[.6,.3,-9.5],[0,.7,-10.3]],P=coil.map(()=>V3()),T=new THREE.Matrix4(),HM=new THREE.Matrix4(),pv=V3(),cm=(a,b,c,d,u)=>.5*(2*b+(c-a)*u+(2*a-5*b+4*c-d)*u*u+(3*b-a-3*c+d)*u*u*u);
  return actor(R,0xffc23a,{heads,rad:(u,k,s)=>(k?.92:1.1)*(1+Math.max(0,s.w.inhale)*.16*Math.sin(u*9-s.t*14)),hand:arms[0].f,
    pose(s){const {w,t,live}=s,sl=w.sleep,air=s.air,hy=3.0+Math.sin(t*1.5)*.08*live-sl*1.15-s.d2*2.2+w.rear*1.0-w.stun*.45+air*.4;
      inner.position.set(Math.sin(t*1.1)*.12*live*(1-sl)+Math.sin(s.step*.8)*.18*s.walk,hy,-w.rear*.3+s.d2*.3);inner.rotation.set(s.rk.p*.7-w.rear*.12+air*.25+s.walk*.08+s.d2*.5,0,s.rk.r*.7-s.turn*.05*live+Math.sin(s.step*.8+.6)*.05*s.walk+s.d2*.25);
      torso.rotation.set(sl*.55+w.stun*.35-w.inhale*.16+s.breath*1.5+s.d2*.7,Math.sin(t*.8)*.06*live+w.tail*.35*Math.sin(t*2),Math.sin(t*1.1+.7)*.04*live);
      hd.rotation.set(sl*.35+w.stun*.3-w.rear*.2-w.inhale*.15+s.d2*.3,clamp(Math.atan2(s.lx,Math.max(1.5,s.lz)),-.8,.8)*live*(1-sl)*(1-w.stun),Math.sin(t*.9)*.05*live+w.stun*Math.sin(t*4)*.15);
      for(const {u,f,s:q} of arms){const c=Math.sin(t*1.5+q)*.05*live,up=w.rear*(q>0?.35:1);u.rotation.set(-.32-up*1.5-w.inhale*.2+c+sl*.2+w.stun*.35+air*.3+s.d2*.6,0,q*(.5+up*.45+w.tail*.6+air*.35-sl*.25)+c);f.rotation.set((q<0?-1.0:-.42)+up*.55+w.stun*.4+sl*.1+s.d2*.4,q>0?.3:0,q>0?-.55:0)}
      const fw=2+air*7+w.wild,f=Math.sin(s.wt=(s.wt||0)+s.dt*fw),open=clamp(air*1+w.rear*.75+w.tail*.4+w.wild*.15,0,1);
      for(const {a,b,s:q} of wings){a.rotation.set(-.1,q*(.75-open*.5+s.d2*.2),q*(lerp(.62,.5,open)+f*(.05+air*.6)*live-s.d2*.9-sl*.55-w.stun*.4));b.rotation.set(0,q*lerp(.35,.05,open),q*(lerp(-.55,.12,open)+Math.sin(s.wt-.7)*(.05+air*.4)*live-s.d2*.4))}
      ST.forEach((b,i)=>{const d=b.userData,g=clamp(sl+w.stun*.8+s.d2,0,1),o=1+w.tail*.35;b.position.set(d.x*o,lerp(d.y+Math.sin(t*1.2+i*1.9)*.25+w.rear*.8+air*.4,.42,g)+Math.max(0,s.floor)*0,d.z*o);b.rotation.set(d.rx+t*.12*(1-g)*0+Math.sin(t*.6+i)*.25*(1-g),d.ry+Math.sin(t*.4+i*2)*.4,d.rz+Math.cos(t*.5+i)*.2*(1-g))});
      rel(inner,R.root,IN);rel(hd,R.root,HM);
      const wk=clamp(s.walk*1.1,0,1)*(1-w.tail),wh=w.tail,ns=sl;
      for(let i=0;i<13;i++){const a=coil[i],b=trail[i],c=whip[i],d=nest[i],e=soar[i],p=P[i],u=i/12;let x=lerp(lerp(lerp(lerp(a[0],b[0],wk),c[0],wh),d[0],ns),e[0],air),y=lerp(lerp(lerp(lerp(a[1],b[1],wk),c[1],wh),d[1],ns),e[1],air),z=lerp(lerp(lerp(lerp(a[2],b[2],wk),c[2],wh),d[2],ns),e[2],air);
        const v=i>2?Math.min(1,(i-2)/3):0;x+=v*(Math.sin(t*1.2-i*.9)*.16*live+Math.sin(s.step*.8-i*.95)*.5*s.walk)-clamp(s.turn,-3,3)*u*u*.9*(1-wh);z+=v*Math.cos(t*1.1-i*.8)*.1*live;y+=(i===12?Math.sin(t*2)*.12*live:0)+air*Math.sin(t*3-i*.8)*.3*v;p.set(x,y,z);
        if(i<2){pv.set(0,i?-1.0:-.18,i?.05:0).applyMatrix4(IN);i?p.lerp(pv,.7):p.copy(pv)}else if(i===2)p.x+=inner.position.x*.4;else if(i>4)p.z+=w.rear*-.3}
      for(let i=0;i<=N;i++){const g=i/N*12,j=Math.min(11,g|0),u=g-j,a=P[Math.max(0,j-1)],b=P[j],c=P[j+1],d=P[Math.min(12,j+2)];tl.p[i].set(cm(a.x,b.x,c.x,d.x,u),cm(a.y,b.y,c.y,d.y,u),cm(a.z,b.z,c.z,d.z,u))}pathFrames(tl,0)},
    base(k,o,s){const a=Math.abs(k),q=Math.sign(k);o.set(q*[0,.32,.58,.72][a],[1.22,1.12,.92,.6][a],[-.1,.05,-.15,-.1][a]).applyMatrix4(HM)},
    idle(k,i,o,s){const a=Math.abs(k),q=Math.sign(k),t=s.t*(1+s.w.wild*.7);o.set(q*[0,1.75,3.2,4.1][a]+Math.sin(t*1.1+s.p)*.35-s.vs*.12,[9.0,8.7,7.9,6.6][a]+Math.sin(t*1.7+s.p)*.28,[2.0,2.2,2.5,2.9][a]+Math.sin(t*1.4+s.p*2)*.35+s.vf*.1)},
    whirl(k,i,o,s){const a=(k+.5)*.85;o.set(Math.sin(a)*5.6,4.6+(i%2)*1.5,Math.cos(a)*5.2)},
    low(k,i,o,s){const a=Math.abs(k),q=Math.sign(k),st=s.w.stun*(1-s.w.sleep);o.set(q*[0,1.6,3.0,4.0][a]+Math.sin(s.t*2.4+s.p)*.5*s.w.stun,(.55+st*(1.5+(i%2)*.8)),[4.4,4.2,3.6,2.7][a])}})};
