// trees.mjs: ez-tree (MIT) арқылы ағаш жасап, атлас пен packs/trees.js жазады. Іске қосу: node trees.mjs
import fs from 'fs';
import sharp from 'sharp';
globalThis.document??={createElementNS:()=>({addEventListener(){},removeEventListener(){},set src(v){}})};
const THREE=await import('three');
// кітапхана жобаның node_modules-інен three алуы үшін уақытша қасына көшіріледі
const EZ=new URL('.eztree.mjs',import.meta.url);fs.copyFileSync('/home/user/q/eztree/package/build/ez-tree.es.js',EZ);
const {Tree}=await import(EZ);fs.rmSync(EZ);
const TEX='/home/user/q/tex/ez/', PRE='/home/user/q/eztree/package/src/lib/presets/';
const OUT=process.env.OUT||'/tmp/g4t_prev';fs.mkdirSync(OUT,{recursive:true});

/* ---------- атлас: сол жақта 4 бұтақ (384x512), оң жақта 4 қабық (256x256) ---------- */
const AW=1024, atlas=Buffer.alloc(AW*AW*4), CELL={}, BARK={};
const raw=async(img)=>(await img.ensureAlpha().raw().toBuffer({resolveWithObject:true}));
function blit(buf,w,h,x,y){for(let j=0;j<h;j++)buf.copy(atlas,((y+j)*AW+x)*4,j*w*4,(j+1)*w*4)}
// мөлдір пикселдердің түсін көрші жапырақтан толтырады: ақ не қара жиек болмайды
function bleed(d,w,h){
  const lv=[{d:Float32Array.from({length:w*h*4},(_,i)=>i%4===3?(d[i]>40?1:0):d[i]*(d[i-i%4+3]>40?1:0)),w,h}];
  while(lv.at(-1).w>1||lv.at(-1).h>1){const a=lv.at(-1),W=Math.max(1,a.w>>1),H=Math.max(1,a.h>>1),n=new Float32Array(W*H*4);
    for(let y=0;y<a.h;y++)for(let x=0;x<a.w;x++){const o=(Math.min(H-1,y>>1)*W+Math.min(W-1,x>>1))*4,s=(y*a.w+x)*4;for(let k=0;k<4;k++)n[o+k]+=a.d[s+k]}
    lv.push({d:n,w:W,h:H})}
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const o=(y*w+x)*4;if(d[o+3]>40)continue;
    for(let l=1;l<lv.length;l++){const a=lv[l],s=(Math.min(a.h-1,y>>l)*a.w+Math.min(a.w-1,x>>l))*4;if(a.d[s+3]>0){for(let k=0;k<3;k++)d[o+k]=a.d[s+k]/a.d[s+3];break}}
    d[o+3]=Math.max(1,d[o+3])}   // 0 емес: webp мөлдір жердің түсін өшірмейді
}
async function leafCell(name,file,cx,cy,mod){
  const {data,info}=await raw(sharp(TEX+file));
  let x0=1e9,y0=1e9,x1=0,y1=0;for(let y=0;y<info.height;y++)for(let x=0;x<info.width;x++)if(data[(y*info.width+x)*4+3]>60){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
  const w=x1-x0+1,h=y1-y0+1,CW=384,CH=512,P=6;
  let img=sharp(data,{raw:info}).extract({left:x0,top:y0,width:w,height:h}).resize(CW-P*2,CH-P*2,{fit:'fill'}).extend({top:P,bottom:P,left:P,right:P,background:{r:0,g:0,b:0,alpha:0}});
  const out=(await raw(img)).data;
  if(mod)for(let i=0;i<out.length;i+=4)mod(out,i);
  bleed(out,CW,CH);blit(out,CW,CH,cx*CW,cy*CH);
  CELL[name]={x:cx*CW+P,y:cy*CH+P,w:CW-P*2,h:CH-P*2,a:w/h};
}
async function barkCell(name,file,i,mod){
  const {data}=await raw(sharp(TEX+file).resize(256,256).modulate(mod));
  blit(data,256,256,768,i*256);BARK[name]={x:770,y:i*256+2,w:252,h:252};
}
await leafCell('pine','19.png',0,0,(d,i)=>{d[i]*=.72;d[i+1]*=.86;d[i+2]*=.82});
await leafCell('oak','18.png',1,0,(d,i)=>{d[i]*=.86;d[i+1]*=.9;d[i+2]*=.8});
await leafCell('bush','16.png',0,1,(d,i)=>{d[i]*=.95;d[i+1]*=.95;d[i+2]*=.85});
// қайың: сары көктеректі жасылға бояймыз
await leafCell('birch','17.png',1,1,(d,i)=>{const l=d[i]*.3+d[i+1]*.6+d[i+2]*.1;d[i]=Math.min(255,l*.68);d[i+1]=Math.min(255,l*.93);d[i+2]=l*.28});
await barkCell('birch','01.jpeg',0,{brightness:1.12});
await barkCell('oak','05.jpeg',1,{brightness:1.05,saturation:.85});
await barkCell('pine','09.jpeg',2,{brightness:1.05,saturation:.8});
await barkCell('dead','13.jpeg',3,{brightness:.95,saturation:.35});

/* ---------- ағаштар ---------- */
const preset=n=>JSON.parse(fs.readFileSync(PRE+n+'.json'));
const merge=(a,b)=>{for(const k in b)if(b[k]&&typeof b[k]==='object')merge(a[k]??={},b[k]);else a[k]=b[k];return a};
const SPEC={
  pine:{base:'pine_medium',h:8.5,leaf:'pine',bark:'pine',barkTo:1,trunk:.17,o:{seed:2291,branch:{children:{0:44},length:{0:50,1:29},radius:{0:1.3,1:.34},sections:{0:7,1:2},segments:{0:6,1:3},start:{1:.14},angle:{1:104},gnarliness:{1:.04}},leaves:{count:4,size:7.6,start:.2,angle:45,billboard:'double',sizeVariance:.2}}},
  birch:{base:'aspen_medium',h:8,leaf:'birch',bark:'birch',barkTo:1,trunk:.14,low:.5,o:{seed:18020,branch:{levels:2,children:{0:9,1:2},length:{0:42,1:15,2:10},radius:{0:1,1:.45,2:.6},angle:{1:62,2:40},sections:{0:8,1:3,2:2},segments:{0:6,1:3,2:3},start:{1:.45,2:.3},force:{strength:.012}},leaves:{count:3,size:8,start:.1,angle:45,sizeVariance:.3}}},
  oak:{base:'oak_medium',h:6.5,leaf:'oak',bark:'oak',barkTo:1,trunk:.26,o:{seed:9137,branch:{levels:2,children:{0:8,1:2},length:{0:15,1:17,2:9},radius:{0:2,1:.62,2:.6},angle:{1:76,2:55},sections:{0:4,1:3,2:2},segments:{0:7,1:4,2:3},start:{1:.6,2:.3},taper:{0:.5},force:{strength:.014},gnarliness:{0:.03,1:.12,2:.14},twist:{0:0,1:0}},leaves:{count:4,size:8.4,start:.2,angle:48,sizeVariance:.3}}},
  bush:{base:'bush_2',h:1.6,leaf:'bush',bark:'oak',barkTo:0,trunk:.1,low:0,o:{seed:45590,branch:{children:{0:7,1:2},sections:{1:2,2:2},segments:{1:3}},leaves:{count:4,size:9,billboard:'double',angle:45,sizeVariance:.3}}},
  dead:{base:'ash_medium',h:6,leaf:null,bark:'dead',barkTo:3,trunk:.2,o:{seed:777,branch:{levels:3,children:{0:5,1:3,2:2},length:{0:22,1:20,2:11,3:6},radius:{0:3.4,1:.82,2:.8,3:.9},angle:{1:68,2:58,3:55},sections:{0:5,1:4,2:2,3:1},segments:{0:6,1:4,2:3,3:3},start:{1:.5,2:.3,3:.2},gnarliness:{0:.05,1:.22,2:.3,3:.2},force:{strength:.012}},leaves:{count:0}}},
};
const V=THREE.Vector3;
function build(name,S){
  const t=new Tree();
  const skip=t.generateBranchIndices;t.generateBranchIndices=function(o,b){if(b.level<=S.barkTo)skip.call(this,o,b)};
  const opt=merge(preset(S.base),S.o);opt.bark.textured=false;opt.trellis={enabled:false};
  t.loadFromJson(opt);
  const B=t.branches,L=t.leaves,pos=[],nrm=[],uv=[],col=[],idx=[],seen=new Map();
  let H=0;for(const a of [B.verts,L.verts])for(let i=1;i<a.length;i+=3)H=Math.max(H,a[i]);
  const k=S.h/H;
  const put=(p,n,c,u,sh)=>{pos.push(...p);nrm.push(...n);uv.push((c.x+u[0]*c.w)/AW,1-(c.y+(1-u[1])*c.h)/AW);col.push(sh,sh,sh);return pos.length/3-1};
  for(const i of B.indices){if(!seen.has(i)){const p=[0,1,2].map(j=>B.verts[i*3+j]*k);
      seen.set(i,put(p,[B.normals[i*3],B.normals[i*3+1],B.normals[i*3+2]],BARK[S.bark],[B.uvs[i*2],B.uvs[i*2+1]],name==='dead'?1:Math.min(1,.7+p[1]/S.h)))}idx.push(seen.get(i))}
  const quads=[];
  for(let q=0;q<(S.leaf?L.verts.length/12:0);q++){
    const v=[0,1,2,3].map(j=>new V().fromArray(L.verts,q*12+j*3).multiplyScalar(k)),c=CELL[S.leaf],a=Math.min(1,c.a),s=(1-a)/2;
    for(const [l,r] of [[0,3],[1,2]]){const d=v[r].clone().sub(v[l]).multiplyScalar(s);v[l].add(d);v[r].sub(d)}
    quads.push(v);
  }
  const box=new THREE.Box3();for(const q of quads)q.forEach(p=>box.expandByPoint(p));
  const C=quads.length?box.getCenter(new V()):new V(0,S.h*.6,0),half=quads.length?box.getSize(new V()).multiplyScalar(.5):new V(1,1,1);
  // жапырақ нормалі тәж ортасынан сыртқа және жоғары: тәж біртегіс, көлемді жарықтанады
  const crownN=p=>{const d=p.clone().sub(C);d.set(d.x/half.x,d.y/half.y*.6+.55,d.z/half.z);return d.normalize().toArray()};
  const shade=p=>{const r=Math.min(1,Math.hypot((p.x-C.x)/half.x,(p.z-C.z)/half.z)),y=Math.max(0,Math.min(1,(p.y-box.min.y)/(half.y*2)));return Math.min(1,.5+r*.3+y*.35)};
  for(const q of quads){const o=q.map((p,j)=>put(p.toArray(),crownN(p),CELL[S.leaf],[[0,1],[0,0],[1,0],[1,1]][j],shade(p)));idx.push(o[0],o[1],o[2],o[0],o[2],o[3])}
  const ys=quads.map(q=>q[1].y).sort((a,b)=>a-b),low=ys.length?ys[ys.length*.1|0]:0;
  const all=new THREE.Box3();for(let i=0;i<pos.length;i+=3)all.expandByPoint(new V(pos[i],pos[i+1],pos[i+2]));
  return {name,S,low,pos,nrm,uv,col,idx,box:all,C,half,crownN,nq:quads.length,cr:S.leaf?Math.max(half.x,half.z)*.8:Math.max(all.max.x-all.min.x,all.max.z-all.min.z)*.45};
}

/* ---------- алыс көрініс: жақын модельдің суреті (бағдарламалық растр, жарықсыз) ---------- */
const FW=204,FH=512,far=Buffer.alloc(AW*AW*4);
function shot(m,view){
  const SS=3,W=FW*SS,H=FH*SS,rgb=new Float32Array(W*H*3),z=new Float32Array(W*H).fill(-1e9),hit=new Uint8Array(W*H);
  const R=Math.max(-m.box.min.x,m.box.max.x,-m.box.min.z,m.box.max.z),top=m.box.max.y;
  const P=i=>{const x=m.pos[i*3],y=m.pos[i*3+1],zz=m.pos[i*3+2];const a=view?zz:x,d=view?-x:zz;return [(a/R*.48+.5)*W,(1-y/top)*(H-8)+4,d]};
  for(let t=0;t<m.idx.length;t+=3){
    const I=[m.idx[t],m.idx[t+1],m.idx[t+2]],p=I.map(P),[a,b,c]=p;const A=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);if(Math.abs(A)<1e-6)continue;
    for(let y=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1])));y<=Math.min(H-1,Math.max(a[1],b[1],c[1]));y++)for(let x=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0])));x<=Math.min(W-1,Math.max(a[0],b[0],c[0]));x++){
      const px=x+.5,py=y+.5,w1=((px-a[0])*(c[1]-a[1])-(c[0]-a[0])*(py-a[1]))/A,w2=((b[0]-a[0])*(py-a[1])-(px-a[0])*(b[1]-a[1]))/A,w0=1-w1-w2;if(w0<0||w1<0||w2<0)continue;
      const d=w0*a[2]+w1*b[2]+w2*c[2],o=y*W+x;if(d<=z[o])continue;
      const u=w0*m.uv[I[0]*2]+w1*m.uv[I[1]*2]+w2*m.uv[I[2]*2],v=w0*m.uv[I[0]*2+1]+w1*m.uv[I[1]*2+1]+w2*m.uv[I[2]*2+1];
      const s=(Math.min(AW-1,(1-v)*AW|0)*AW+Math.min(AW-1,u*AW|0))*4;if(atlas[s+3]<115)continue;
      const sh=w0*m.col[I[0]*3]+w1*m.col[I[1]*3]+w2*m.col[I[2]*3];
      z[o]=d;hit[o]=1;for(let k=0;k<3;k++)rgb[o*3+k]=atlas[s+k]*sh;
    }
  }
  const out=Buffer.alloc(FW*FH*4);
  for(let y=0;y<FH;y++)for(let x=0;x<FW;x++){let n=0;const c=[0,0,0];for(let j=0;j<SS;j++)for(let i=0;i<SS;i++){const o=(y*SS+j)*W+x*SS+i;if(hit[o]){n++;for(let k=0;k<3;k++)c[k]+=rgb[o*3+k]}}
    const o=(y*FW+x)*4;if(n){for(let k=0;k<3;k++)out[o+k]=c[k]/n;out[o+3]=Math.min(255,n/(SS*SS)*320)}}
  bleed(out,FW,FH);
  return {out,R,top};
}

const b64=a=>Buffer.from(a.buffer).toString('base64');
function pack(m){
  const n=m.pos.length/3;if(n>65535)throw 'тым көп төбе';
  return {n:n,p:b64(Int16Array.from(m.pos,v=>Math.round(v*1000))),nr:b64(Int8Array.from(m.nrm,v=>Math.round(v*127))),
    uv:b64(Uint16Array.from(m.uv,v=>Math.round(v*65535))),c:b64(Uint8Array.from(m.col,v=>Math.round(v*255))),i:b64(Uint16Array.from(m.idx))};
}
const out={};let col=0;
for(const [name,S] of Object.entries(SPEC)){
  const m=build(name,S),f={pos:[],nrm:[],uv:[],col:[],idx:[]};
  for(let view=0;view<2;view++){
    const {out:img,R,top}=shot(m,view),cx=col*FW;
    for(let j=0;j<FH;j++)img.copy(far,((view*FH+j)*AW+cx)*4,j*FW*4,(j+1)*FW*4);
    const W=R/.48/2,base=f.pos.length/3,T=top*(FH-4)/(FH-8),Y0=-top*4/(FH-8);
    for(const [a,y,u,v] of [[-W,T,0,1],[-W,Y0,0,0],[W,Y0,1,0],[W,T,1,1]]){const p=view?[0,y,a]:[a,y,0];
      f.pos.push(...p);f.nrm.push(...(S.leaf?m.crownN(new V(...p)):view?[.6,.8,0]:[0,.8,.6]));f.uv.push((cx+.5+u*(FW-1))/AW,1-(view*FH+.5+(1-v)*(FH-1))/AW);f.col.push(1,1,1)}
    f.idx.push(base,base+1,base+2,base,base+2,base+3);
  }
  col++;
  out[name]={nq:m.nq,near:pack(m),far:pack(f),h:+m.box.max.y.toFixed(2),cr:+m.cr.toFixed(2),cy:+m.C.y.toFixed(2),ry:+(S.leaf?m.half.y:m.S.h*.3).toFixed(2),low:+(S.leaf?m.low:S.h*.45).toFixed(2),trunk:S.trunk};
  console.log(name,'tris',m.idx.length/3,'h',out[name].h,'cr',out[name].cr,'low',out[name].low);
}
const webp=async(buf,q)=>(await sharp(buf,{raw:{width:AW,height:AW,channels:4}}).webp({quality:q,alphaQuality:90,effort:6}).toBuffer());
for(let i=3;i<far.length;i+=4)if(!far[i])far[i]=1;
const a=await webp(atlas,86),b=await webp(far,88);
for(const [n,buf] of [['atlas',atlas],['far',far]])await sharp(buf,{raw:{width:AW,height:AW,channels:4}}).flatten({background:'#ff00ff'}).png().toFile(`${OUT}/${n}.png`);
const js=`// trees.mjs жасаған: ez-tree (MIT, Daniel Greenheck) ағаштары\nconst TREES=${JSON.stringify({atlas:'data:image/webp;base64,'+a.toString('base64'),far:'data:image/webp;base64,'+b.toString('base64'),models:out})};\n`;
fs.writeFileSync(new URL('packs/trees.js',import.meta.url),js);
console.log('atlas',a.length>>10,'KB far',b.length>>10,'KB pack',js.length>>10,'KB');
