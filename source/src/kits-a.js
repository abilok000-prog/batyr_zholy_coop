// kits-a.js: Информатика, Физика, Химия, Биология, География, Математика жауларының киімі (сипаты skins.js басында)
const inf={
  // плата жолдары: торға түскен жіңішке жарық сызықтар, бойымен импульс жүгіреді
  pattern:`vec2 q=vec2(p.x+p.z*.7,p.y)*9.;vec2 c=floor(q),f=fract(q);float h=fract(sin(dot(c,vec2(12.9,78.2)))*43758.5);
    float w=h>.5?abs(f.x-.5):abs(f.y-.5),l=(1.-smoothstep(.03,.09,w))*step(.35,fract(h*7.3)),d=1.-smoothstep(.10,.16,length(f-.5));
    float run=pow(fract(h*3.+t*.6-(h>.5?f.y:f.x)*.3-c.y*.07),6.);diffuseColor.rgb*=1.-.35*l;em+=H*(l*(.10+run*.9)+d*step(.8,h)*.5);`,
  kinds:{
    minion:[{ramp:['#0a1016','#3f566a',.9],cut:['head'],eyes:false,wear:[['bit0','head'],['chip','shl',{p:[.06,.04,0],s:.7,mirror:true}]]},
            {ramp:['#0a1016','#3f566a',.9],cut:['head'],eyes:false,wear:[['bit1','head'],['chip','spine3',{p:[0,-.12,.17],r:[90,0,0],s:.8}]]}],
    rogue:{ramp:['#0c0f1c','#4a5a86',.85],metal:['#1a6a8a','#8af4ff',.9],cut:['head'],eyes:false,wear:[['crt','head',{s:.8}],['chip','shl',{p:[.06,.06,0],mirror:true}]]},
    brute:{ramp:['#10151f','#5a6a80',.85],cut:['head'],arm:.2,wear:[['cam','head',{s:.95}],['rack','spine3'],['chip','shl',{p:[.08,.08,0],s:1.3,mirror:true}],['blade_usb','handr',{p:[-.09,-.02,.02],s:1.5}]]},
    shaman:{ramp:['#0b1a16','#3a8a6a',.85],cut:['head'],eyes:false,wear:[['crt','head'],['rack','spine3',{s:.8}]]},
    b0:{ramp:['#1a0408','#a02838',.8],cut:['head'],eyes:false,wear:[['bug','head',{s:1.15}],['shell_bug','spine3',{s:1.1}]]},
    b1:{ramp:['#0c1408','#5a7a3a',.8],cut:['head'],eyes:false,wear:[['trojan','head',{s:1.1}],['rack','spine3',{s:.9}]]},
    b2:{ramp:['#180c08','#a05038',.75],cut:['head'],wear:[['firewall','head',{s:1.1}],['brickpad','shl',{p:[.08,.06,0],s:1.35,mirror:true}]]},
    b3:{ramp:['#0e131c','#6a7c98',.85],cut:['head'],eyes:false,wear:[['cam','head',{s:1.15}],['rack','spine3',{s:1.25}],['chip','shl',{p:[.08,.1,0],s:1.5,mirror:true}]]}}};
const phys={
  // күш сызықтары: денені орайтын толқынды жолақтар, бойымен заряд төмен жүгіреді
  pattern:`float v=p.y*9.+sin(p.x*7.+p.z*5.)*1.3,l=1.-smoothstep(.03,.09,abs(fract(v)-.5)),run=pow(fract(p.y*.55+t*.45),7.);diffuseColor.rgb*=1.-.22*l;em+=H*l*(.04+run*.75);`,
  kinds:{
    minion:[{ramp:['#0e1024','#5a68a0',.85],cut:['head'],eyes:false,wear:[['bulb','head'],['spark','shl',{p:[.07,.05,0],s:.55,mirror:true}]]},
            {ramp:['#0e1024','#5a68a0',.85],cut:['head'],eyes:false,wear:[['magnet','head']]}],
    rogue:{ramp:['#10142c','#4a5a98',.85],metal:['#3a4a8a','#c8d8ff',.8],cut:['head'],eyes:false,wear:[['atom','head'],['spark','shl',{p:[.07,.05,0],s:.8,mirror:true}]]},
    brute:{ramp:['#14141e','#62688a',.85],cut:['head'],arm:.22,eyes:false,wear:[['kettle','head',{s:1.05}],['gear','shl',{p:[.06,.04,0],mirror:true}],['weight','handr',{p:[-.09,-.02,.02]}]]},
    shaman:{ramp:['#121030','#54489a',.85],cut:['head'],eyes:false,wear:[['atom','head',{s:.95}],['tesla','spine3'],['magtip','handr',{p:[-.095,-.02,.76],s:.8}]]},
    b0:{ramp:['#0c1030','#3a62c0',.85],cut:['head'],eyes:false,wear:[['racer','head',{s:1.05}],['backbolt','spine3'],['spark','shl',{p:[.07,.05,0],s:.9,mirror:true}]]},
    b1:{ramp:['#160c28','#5a3c8c',.85],cut:['head'],eyes:false,wear:[['bigmag','head'],['mantle_mag','spine3'],['magtip','handr',{p:[-.095,-.02,.72],s:1.15}]]},
    b2:{ramp:['#141418','#6c7088',.85],cut:['head'],arm:.22,eyes:false,wear:[['kettle','head',{s:1.2}],['chestw','spine3'],['gear','shl',{p:[.07,.06,0],s:1.3,mirror:true}],['weight','handr',{p:[-.09,-.02,.02],s:1.15}]]},
    b3:{ramp:['#0a0818','#453a78',.85],cut:['head'],arm:.22,eyes:false,wear:[['hole','head',{s:1.1}],['rocks','shl',{p:[.08,.05,0],s:1.1,mirror:true}],['gravmace','handr',{p:[-.09,-.02,.02]}]]}}};
const chem={
  // көпіршіктер: дене бойымен баяу көтерілетін жұқа дөңгелектер
  pattern:`vec2 q=vec2(p.x+p.z*.8,p.y-t*.07)*8.;vec2 c=floor(q),f=fract(q)-.5;float h=fract(sin(dot(c,vec2(12.9,78.2)))*43758.5),r=length(f-(vec2(h,fract(h*7.))-.5)*.3),o=(1.-smoothstep(.02,.07,abs(r-.08-.16*fract(h*13.))))*step(.55,fract(h*3.));diffuseColor.rgb*=1.+.25*o;em+=H*o*.2;`,
  kinds:{
    minion:[{ramp:['#0c1a14','#5a8a6a',.85],cut:['head'],eyes:false,wear:[['flaskh','head']]},
            {ramp:['#0c1a1c','#4a8088',.85],cut:['head'],eyes:false,wear:[['tubeh','head'],['belt3','shl',{p:[.08,.06,0],s:.8}]]}],
    rogue:{ramp:['#101c10','#62803a',.85],metal:['#3a5a2a','#d8ff9a',.8],cut:['head'],eyes:false,wear:[['mask','head'],['belt3','shl',{p:[.08,.06,0],mirror:true}]]},
    brute:{ramp:['#14201c','#6a807a',.85],cut:['head'],arm:.22,eyes:false,wear:[['mask','head',{s:1.15}],['barrel','spine3',{s:1.1}],['merchammer','handr',{p:[-.09,-.02,.02],s:0.8}]]},
    shaman:{ramp:['#0e1a24','#3a7a80',.85],cut:['head'],eyes:false,wear:[['cluster','head'],['flasktip','handr',{p:[-.095,-.02,.74],s:.85}]]},
    b0:{ramp:['#0e1a08','#4a7a2a',.85],cut:['head'],eyes:false,wear:[['drop','head',{s:1.05}],['drips','shl',{p:[.06,.04,0],mirror:true}],['claw','handl'],['clawr','handr']]},
    b1:{ramp:['#181020','#62487a',.85],cut:['head'],eyes:false,wear:[['hood','head'],['vials','spine3',{s:1.1}],['flasktip','handr',{p:[-.095,-.02,.72]}]]},
    b2:{ramp:['#14181e','#6a7480',.85],cut:['head'],arm:.22,eyes:false,wear:[['merc','head',{s:1.1}],['mercpad','shl',{p:[.06,.04,0],mirror:true}],['merchammer','handr',{p:[-.09,-.02,.02]}]]},
    b3:{ramp:['#0e1c1c','#3a7068',.85],cut:['head'],arm:.22,eyes:false,wear:[['cluster','head',{s:1.2}],['shards','shl',{p:[.07,.05,0],s:1.1,mirror:true}],['spikes','spine3'],['clubc','handr',{p:[-.09,-.02,.02]}]]}}};
const bio={
  // жасуша қабырғалары мен тамырлар: ирек торлы сызықтар, бойымен баяу соғу
  pattern:`float v=sin(p.x*17.+sin(p.y*11.)*1.5)+sin(p.y*15.+sin(p.z*13.)*1.5)+sin(p.z*16.+sin(p.x*12.)),l=1.-smoothstep(.05,.3,abs(v)),b=pow(.5+.5*sin(t*2.2-p.y*5.),6.);diffuseColor.rgb*=1.-.3*l;em+=H*l*(.03+.3*b);`,
  kinds:{
    minion:[{ramp:['#101a0a','#6a8a3c',.85],cut:['head'],eyes:false,wear:[['flytrap','head']]},
            {ramp:['#14180c','#7a8448',.85],cut:['head'],eyes:false,wear:[['celleye','head']]}],
    rogue:{ramp:['#0a1a14','#3a6a48',.85],metal:['#6a5a30','#f0e0b0',.8],cut:['head'],eyes:false,wear:[['beetle','head'],['sprouts','shl',{p:[.07,.05,0],s:.55}]]},
    brute:{ramp:['#1c100e','#8a5a4a',.8],cut:['head'],arm:.22,eyes:false,wear:[['shroom','head'],['sprouts','shl',{p:[.07,.05,0],mirror:true}],['tentclub','handr',{p:[-.09,-.02,.02],s:0.8}]]},
    shaman:{ramp:['#14200e','#507038',.85],cut:['head'],eyes:false,wear:[['bud','head'],['vines','spine3',{s:.8}]]},
    b0:{ramp:['#0c1808','#3e6a28',.85],cut:['head'],eyes:false,wear:[['flower','head',{s:1.05}],['vines','spine3',{s:1.1}],['vinearm','handl'],['vinearmr','handr']]},
    b1:{ramp:['#180e1c','#6a4668',.85],cut:['head'],eyes:false,wear:[['bigshroom','head'],['sprouts','shl',{p:[.07,.05,0],s:.9,mirror:true}],['sprouts','handr',{p:[-.11,-.02,.72],r:[90,0,0],s:.8}]]},
    b2:{ramp:['#14100c','#6a5a44',.85],cut:['head'],arm:.22,eyes:false,wear:[['skull','head',{s:1.1}],['ribs','shl',{p:[.04,.05,0],s:1.15,mirror:true}],['chestrib','spine3'],['bonehammer','handr',{p:[-.09,-.02,.02]}]]},
    b3:{ramp:['#141a0c','#70804a',.85],cut:['head'],arm:.22,eyes:false,wear:[['mutant','head',{s:1.1}],['growth','shl',{p:[.07,.05,0],mirror:true}],['backsp','spine3'],['tentclub','handr',{p:[-.09,-.02,.02]}]]}}};
const geo={
  // карта горизонтальдары: биіктікке сай ирек жіңішке сызықтар, баяу жылжитын ыстық жарық
  pattern:`float v=p.y*10.+sin(p.x*8.+sin(p.z*6.))*.9+sin(p.z*9.+p.y*4.)*.6,l=1.-smoothstep(.03,.08,abs(fract(v)-.5)),b=pow(.5+.5*sin(p.y*4.-t*1.6),8.);diffuseColor.rgb*=1.-.35*l;em+=H*l*(.02+.5*b);`,
  kinds:{
    minion:[{ramp:['#141c24','#4a6a82',.8],cut:['head'],eyes:false,wear:[['globe','head']]},
            {ramp:['#14200e','#62803c',.8],cut:['head'],eyes:false,wear:[['cactus','head']]}],
    rogue:{ramp:['#201408','#9a7440',.85],metal:['#7a5a20','#ffe4a0',.8],cut:['head'],eyes:false,wear:[['compass','head'],['sandpad','shl',{p:[.06,.05,0],s:.7,mirror:true}]]},
    brute:{ramp:['#1c1814','#7a6a58',.85],cut:['head'],arm:.22,eyes:false,wear:[['stone','head',{s:1.1}],['boulders','shl',{p:[.07,.04,0],mirror:true}],['pack','spine3'],['ghammer','handr',{p:[-.09,-.02,.02],s:0.8}]]},
    shaman:{ramp:['#2a1a0c','#b08a54',.8],cut:['head'],eyes:false,wear:[['turban','head'],['compass','handr',{p:[-.095,-.02,.76],s:.55}]]},
    b0:{ramp:['#2a1a0a','#c49a5a',.85],cut:['head'],eyes:false,wear:[['sandhood','head',{s:1.05}],['whirl','spine3'],['sandpad','shl',{p:[.06,.05,0],mirror:true}]]},
    b1:{ramp:['#0e1c2c','#5a8ab0',.85],cut:['head'],eyes:false,wear:[['icecrown','head',{s:1.05}],['icepad','shl',{p:[.07,.05,0],mirror:true}],['icetip','handr',{p:[-.095,-.02,.72]}]]},
    b2:{ramp:['#201a20','#8a7c86',.85],cut:['head'],arm:.22,eyes:false,wear:[['granite','head',{s:1.1}],['slab','shl',{p:[.07,.05,0],s:1.1,mirror:true}],['ghammer','handr',{p:[-.09,-.02,.02]}]]},
    b3:{ramp:['#1a1410','#72604e',.85],cut:['head'],arm:.22,eyes:false,wear:[['mhead','head',{s:1.1}],['mpad','shl',{p:[.07,.04,0],s:1.1,mirror:true}],['ridge','spine3'],['mclub','handr',{p:[-.09,-.02,.02]}]]}}};
const math={
  // дәптер торы: денедегі жіңішке координата сызықтары, бойымен баяу өтетін есептеу жарығы
  pattern:`vec3 g=abs(fract(p*8.)-.5);float l=max(smoothstep(.44,.49,g.y),smoothstep(.44,.49,max(g.x,g.z))),b=pow(.5+.5*sin((p.x+p.y)*4.-t*2.),10.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.22,.34,.72),l*.3);em+=H*l*b*.3;`,
  kinds:{
    minion:[{ramp:['#0c1228','#48609c',.85],cut:['head'],eyes:false,wear:[['seven','head']]},
            {ramp:['#161028','#64508c',.85],cut:['head'],eyes:false,wear:[['pie','head']]}],
    rogue:{ramp:['#181008','#8a5a34',.8],metal:['#4a5a8a','#e0e8ff',.8],cut:['head'],eyes:false,wear:[['times','head'],['plusminus','shl',{p:[.04,.02,0],s:.85}],['minuspad','shr',{p:[-.04,.02,0],s:.85}]]},
    brute:{ramp:['#10141e','#6a748c',.85],cut:['head'],arm:.22,eyes:false,wear:[['cube','head',{s:1.05}],['plusminus','shl',{p:[.07,.04,0],s:1.2}],['minuspad','shr',{p:[-.07,.04,0],s:1.2}],['hammer','handr',{p:[-.09,-.02,.02],s:0.8}]]},
    shaman:{ramp:['#0e1834','#3c5aac',.85],cut:['head'],eyes:false,wear:[['tri','head'],['ruler','spine3'],['compasst','handr',{p:[-.095,-.02,.74]}]]},
    b0:{ramp:['#0e1024','#5a6490',.85],cut:['head'],eyes:false,wear:[['pyr','head',{s:1.05}],['setsq','shl',{p:[.06,.04,0],mirror:true}],['blade','handl'],['blader','handr']]},
    b1:{ramp:['#140a24','#58408c',.85],cut:['head'],eyes:false,wear:[['bigx','head'],['qmarks','spine3'],['compasst','handr',{p:[-.095,-.02,.72],s:1.1}]]},
    b2:{ramp:['#101624','#566a9c',.85],cut:['head'],arm:.22,eyes:false,wear:[['frac','head',{s:1.1}],['weights','shl',{p:[.06,.04,0],s:1.15,mirror:true}],['hammer','handr',{p:[-.09,-.02,.02]}]]},
    b3:{ramp:['#0a0e22','#2e3e80',.85],cut:['head'],arm:.22,eyes:false,wear:[['infin','head',{s:1.1}],['ipad','shl',{p:[.08,.05,0],mirror:true}],['rings','spine3'],['imace','handr',{p:[-.09,-.02,.02]}]]}}};
export const KITS={inf,phys,chem,bio,geo,math};
