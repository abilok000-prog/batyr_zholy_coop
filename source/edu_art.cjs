// src/edu-medals.js файлын жинайды: site3d/zhol3d.js кейіпкерлерін суретке түсіреді (3D жоқ кездегі сурет пен киім таңдау) және информатика белгісін қосады
// NODE_PATH=$(npm root -g) node edu_art.cjs
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const at=f=>path.join(__dirname,f),OUT=process.env.OUT||at('site3d');
(async()=>{
  const b=await chromium.launch({args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),pg=await b.newPage({viewport:{width:900,height:900},deviceScaleFactor:2});
  await pg.setContent('<div id="e" style="width:360px;height:480px"></div>');await pg.addScriptTag({path:path.join(OUT,'zhol3d.js')});
  const hero=await pg.evaluate(async()=>{
    const r={},e=document.getElementById('e');if(!await ZHOL3D.ready)throw Error('3D жоқ');
    for(const who of ['boy','girl'])for(const outfit of ZHOL3D.OUTFITS){
      const s=ZHOL3D.hero(e,{girl:who==='girl',outfit,pose:'idle',floor:true});await s.ready;await new Promise(f=>setTimeout(f,350));
      const c=Object.assign(document.createElement('canvas'),{width:360,height:480}),g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(e.querySelector('canvas'),0,0,360,480);
      r[who+'-'+outfit]=c.toDataURL('image/webp',.8);s.destroy();
    }
    return r;
  });
  await b.close();
  const code='data:image/webp;base64,'+fs.readFileSync(path.join(OUT,'medal-02-code.webp')).toString('base64');
  const js='// Сабақ режимінің суреттері: кейіпкердің жазық түрі (3D шыққанша не 3D жоқ кезде, киім таңдағанда) мен информатика белгісі. Жинайтын: edu_art.cjs\n'
    +`const EDU_ART={code:"${code}",hero:{\n${Object.entries(hero).map(([k,v])=>`"${k}":"${v}"`).join(',\n')}}};\n`;
  fs.writeFileSync(at('src/edu-medals.js'),js);console.log(js.length>>10,'KB');
})();
