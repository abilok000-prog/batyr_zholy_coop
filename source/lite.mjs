// lite.mjs: сабаққа (build.py edu) арналған жеңіл нұсқалар. Түпнұсқалар (models.js, packs, sounds.js) өзгермейді, build.py өзі шақырады:
// node lite.mjs base КІЛТ → edu/*.js ; node lite.mjs kids ФАЙЛ.glb КІЛТ → packs/kids.js
import {NodeIO,Logger} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {prune,dedup,quantize,resample} from '@gltf-transform/functions';
import {execFileSync} from 'child_process';
import sharp from 'sharp';
import fs from 'fs';
import os from 'os';
import path from 'path';
import zlib from 'zlib';
import {pathToFileURL} from 'url';
const DIR=import.meta.dirname,at=f=>path.join(DIR,f),read=f=>fs.readFileSync(at(f),'utf8'),[,,MODE='base',...ARG]=process.argv,KEY=ARG.at(-1)||'';
const write=(f,js)=>{fs.mkdirSync(path.dirname(at(f)),{recursive:true});fs.writeFileSync(at(f),`// lite.mjs жасаған, қолмен өзгертпе ${KEY}\n${js}`);console.log(f,(js.length/1024|0)+' KB')};
const webp=(buf,size,quality)=>{const s=sharp(buf);if(size)s.resize(size,size,{fit:'inside',withoutEnlargement:true});return s.webp({quality,alphaQuality:70,effort:6,smartSubsample:true}).toBuffer()};
const uri=b=>`data:image/webp;base64,${b.toString('base64')}`,bytes=u=>Buffer.from(u.slice(u.indexOf(',')+1),'base64');
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
const parse=async b=>{const d=await io.readBinary(b);d.setLogger(new Logger(Logger.Verbosity.ERROR));return d};

/* ---------- сығу: '~' — zlib, '!' — алдымен көрші мәндердің айырмасы (core.js unpack кері ашады), сосын zlib ---------- */
const zig=(x,p)=>{const d=(x-p)<<16>>16;return ((d<<1)^(d>>31))&65535},W={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4},K={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
function planesGlb(g){
  const n=g.readUInt32LE(12),j=JSON.parse(g.subarray(20,20+n)),out=Buffer.from(g),off=28+n;
  j.bufferViews.forEach((v,i)=>{const a=j.accessors.find(a=>a.bufferView===i);if(!a)return;   // суреттер тиілмейді
    const b=off+(v.byteOffset||0),L=v.byteLength,s=v.byteStride||W[a.componentType]*K[a.type],N=L/s|0,x=g.subarray(b,b+L);
    if(a.type==='SCALAR'&&s===2)for(let q=0,p=0;q<N;q++){const y=x.readUInt16LE(q*2),z=zig(y,p);p=y;out[b+q]=z&255;out[b+N+q]=z>>8}
    else for(let c=0;c<s;c++)for(let q=0,p=0;q<N;q++){const y=x[q*s+c];out[b+c*N+q]=y-p;p=y}});
  return out;
}
function planesAnim(g){
  const n=g.readUInt32LE(0),head=JSON.parse(g.subarray(4,4+n)),T=[],L=[],H=[];let o=4+n;
  for(const _ of head.clips)for(const w of [...head.bones.map(()=>4),3]){const c=g[o];T.push(...g.subarray(o,o+1+c));o+=1+c;
    for(let k=0;k<w;k++)for(let i=0,p=0;i<c;i++){const y=g.readInt16LE(o+(i*w+k)*2),z=zig(y,p);p=y;L.push(z&255);H.push(z>>8)}o+=c*w*2}
  return Buffer.concat([g.subarray(0,4+n),Buffer.from(T),Buffer.from(L),Buffer.from(H)]);
}
const deflate=b=>zlib.deflateSync(b,{level:9});
function pack(g){
  const a=deflate(g),b=deflate(g.readUInt32LE(0)===0x46546c67?planesGlb(g):planesAnim(g)),m=Math.min(a.length,b.length,g.length*.95);
  return m===b.length?'!'+b.toString('base64'):m===a.length?'~'+a.toString('base64'):g.toString('base64');
}

/* ---------- мальчик пен қыз ---------- */
async function kids(file){
  const src=fs.readFileSync(file),doc=await parse(src),root=doc.getRoot();
  for(const t of root.listTextures()){const w=t.getSize()?.[0]||0;const b=await webp(t.getImage(),w>512?768:0,82);if(b.length<t.getImage().length)t.setImage(b).setMimeType('image/webp')}
  await doc.transform(resample(),prune({keepLeaves:true}),dedup(),quantize({quantizePosition:14,quantizeNormal:10}));
  const b=Buffer.from(await io.writeBinary(doc));console.log('kids',src.length,'→',b.length);write('packs/kids.js',`MODELS.kids="${pack(b)}";\n`);
}
if(MODE==='kids'){await kids(ARG[0]);process.exit()}

/* ---------- модельдер ---------- */
// сабақта жоқтары: батыр мен оның киімі (орнына бала), фаталити клиптері, күшті жаулар, картада қойылмаған заттар
const DROP=['hero','looks','anim_fat','brute','shaman','mountain','mountainB','tent','banner'];
const kits={...(await import(pathToFileURL(at('src/kits-a.js')))).KITS,...(await import(pathToFileURL(at('src/kits-b.js')))).KITS};
const worn=k=>new Set(Object.entries(kits[k].kinds).filter(([n])=>n!=='brute'&&n!=='shaman').flatMap(([,s])=>[].concat(s)).flatMap(s=>(s.wear||[]).map(w=>w[0])));
async function model(name,b64){
  const src=Buffer.from(b64,'base64');if(name.startsWith('anim'))return src;
  const doc=await parse(src),root=doc.getRoot(),kit=name.startsWith('kit_')&&worn(name.slice(4));
  for(const n of root.listNodes())if(kit?n.getMesh()&&!kit.has(n.getName().replace(/_g$/,'')):n.getName()==='arm_rifle'){for(const c of n.listChildren())c.dispose();n.dispose()}
  for(const t of root.listTextures()){const b=await webp(t.getImage(),512,72);if(b.length<t.getImage().length)t.setImage(b).setMimeType('image/webp')}
  await doc.transform(prune({keepLeaves:true,keepAttributes:true}),dedup());return Buffer.from(await io.writeBinary(doc));
}
const all={};for(const f of ['models.js',...fs.readdirSync(at('packs')).filter(f=>f!=='kids.js').map(f=>'packs/'+f)])for(const m of read(f).matchAll(/MODELS\.(\w+)="([^"]+)"/g))all[m[1]]=m[2];
let base='const MODELS={};\n',extra='';
for(const [n,b] of Object.entries(all)){if(DROP.includes(n))continue;const s=`MODELS.${n}="${pack(await model(n,b))}";\n`;if(n.startsWith('kit_'))extra+=s;else base+=s}
write('edu/models.js',base);write('edu/kits.js',extra);

/* ---------- суреттер ---------- */
const evalJs=(f,name)=>Function(read(f).replace(/^window\./m,'var ')+`;return ${name}`)();
const T=evalJs('packs/trees.js','TREES');
write('edu/trees.js','const TREES='+JSON.stringify({...T,atlas:uri(await webp(bytes(T.atlas),1024,58)),far:uri(await webp(bytes(T.far),768,58))})+';');
let grain='';for(const n of ['GRAIN','STONE'])grain+=`const ${n}="${uri(await webp(bytes(evalJs('packs/grain.js',n)),0,48))}";\n`;write('edu/grain.js',grain);

/* ---------- дыбыстар: қысқа тізім, жеңіл mp3; бала даусы жіңішкерек, мылтық даусы мен өлім айқайы жоқ ---------- */
const S=evalJs('src/sounds.js','SOUND_DATA'),KEEP={roar:1,atk:2,hurt:1,idle:1,die:1},tmp=fs.mkdtempSync(path.join(os.tmpdir(),'lite-'));
for(const k of ['shot','herodie'])delete S[k];
for(const [k,s] of Object.entries(S)){
  const boss=/^b\d(\w+)$/.exec(k)?.[1],child=k.startsWith('hero');s.b=s.b.slice(0,boss?KEEP[boss]:3).map(b=>{
    const i=path.join(tmp,'i.mp3'),o=path.join(tmp,'o.mp3');fs.writeFileSync(i,Buffer.from(b,'base64'));
    execFileSync('ffmpeg',['-y','-v','error','-i',i,...(child?['-af','asetrate=32000*1.38,aresample=32000,atempo=0.85']:[]),'-ac','1','-ar','32000','-b:a','40k','-write_xing','0','-id3v2_version','0',o]);
    const x=fs.readFileSync(o).toString('base64');return child||x.length<b.length?x:b})}
fs.rmSync(tmp,{recursive:true});
write('edu/sounds.js','window.SOUND_DATA='+JSON.stringify(S)+';');
