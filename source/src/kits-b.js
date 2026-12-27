// kits-b.js: Мат. сауаттылық, Оқу сауаттылығы, Ағылшын тілі, Құқық, Дүниежүзі тарихы және Қазақстан тарихы (тек мобтар) жауларының киімі (сипаты skins.js басында)
const HAND={p:[-.09,-.02,.02]},HANDL={p:[.09,-.02,.02]};
const lit={
  // миллиметрлік қағаз: ұсақ тор, әр бесінші сызық қанық
  pattern:`vec2 q=vec2(p.x+p.z,p.y)*14.;vec2 f=abs(fract(q)-.5),F=abs(fract(q*.2)-.5);
    float a=max(smoothstep(.44,.49,f.x),smoothstep(.44,.49,f.y)),b=max(smoothstep(.475,.495,F.x),smoothstep(.475,.495,F.y));
    diffuseColor.rgb=mix(diffuseColor.rgb,H*.55,a*.2+b*.35);`,
  kinds:{
    minion:[{ramp:['#1c1420','#8a5a4a',.85],cut:['head'],eyes:false,wear:[['clock','head']]},
            {ramp:['#171a26','#56698a',.85],cut:['head'],eyes:false,wear:[['coin','head']]}],
    rogue:{ramp:['#141c22','#4a7480',.85],metal:['#8a5a14','#ffd878',.9],cut:['head'],arm:.2,armL:.2,eyes:false,wear:[['calc','head'],['rulers','spine3'],['ruler_blade','handr',{...HAND,s:.75}],['ruler_blade','handl',{...HANDL,s:.75}]]},
    brute:{ramp:['#1a1216','#7a4a3a',.85],cut:['head'],arm:.2,eyes:false,wear:[['bighead_coin','head',{s:1.05}],['stacks','shl',{p:[.08,.04,0],s:1.15,mirror:true}],['rulers','spine3',{s:1.05}],['gir','handr',HAND]]},
    shaman:{ramp:['#14201c','#4a7a60',.8],cut:['head'],eyes:false,wear:[['abacus','head'],['pbadge','spine3']]},
    b0:{ramp:['#10141f','#4c5a7a',.85],cut:['head'],arm:.17,armL:.17,eyes:false,wear:[['stopwatch','head'],['gears','spine3'],['dial','shl',{p:[.07,.04,0],mirror:true}],['hand_blade','handr',HAND],['hand_blade','handl',HANDL]]},
    b1:{ramp:['#1c0e22','#7a4a86',.8],cut:['head'],eyes:false,wear:[['bigpercent','head'],['coin_fan','spine3']]},
    b2:{ramp:['#1a1614','#6a5a4a',.8],metal:['#4a3410','#c89a48',.8],cut:['head'],arm:.2,eyes:false,wear:[['weight_head','head',{s:1.12}],['scales','spine3'],['gir','handr',{...HAND,s:1.05}]]},
    b3:{ramp:['#101c24','#3f6a80',.85],cut:['head'],arm:.2,eyes:false,wear:[['pie','head',{s:1.15}],['columns','shl',{p:[.09,.06,-.02],mirror:true}],['back_chart','spine3'],['arrow_club','handr',HAND]]}}};
const read={
  // сиямен жазылған жолдар: сөздерге бөлінген көлденең сызықтар
  pattern:`float y=p.y*17.,r=floor(y),x=(p.x+p.z)*9.+r*.37,h=fract(sin(floor(x)*12.9+r*78.2)*437.5);
    float l=(1.-smoothstep(.12,.2,abs(fract(y)-.5)))*step(.22,h)*step(.08,fract(x))*step(fract(x),.92);
    diffuseColor.rgb=mix(diffuseColor.rgb,H*.08,l*.55);`,
  kinds:{
    minion:[{ramp:['#2a2030','#b8a88a',.85],cut:['head'],eyes:false,wear:[['bookhead','head']]},
            {ramp:['#201a34','#8a7ab0',.85],cut:['head'],eyes:false,wear:[['inkpot','head']]}],
    rogue:{ramp:['#2a1c18','#b09870',.85],cut:['head'],arm:.2,armL:.2,eyes:false,wear:[['scroll','head'],['quills','spine3',{s:.85}],['quill_blade','handr',HAND],['quill_blade','handl',HANDL]]},
    brute:{ramp:['#10202a','#5a8088',.85],cut:['head'],arm:.2,eyes:false,wear:[['tome','head',{s:1.05}],['bookpad','shl',{p:[.08,.05,0],mirror:true}],['quills','spine3'],['pen_big','handr',HAND]]},
    shaman:{ramp:['#2a1420','#9a5a70',.8],cut:['head'],eyes:false,wear:[['scroll','head'],['scrolls_back','spine3']]},
    b0:{ramp:['#0c0a1c','#4a3c7a',.85],cut:['head'],arm:.17,armL:.17,eyes:false,wear:[['inkhood','head',{s:1.1}],['inkwell_back','spine3'],['claws','handr',HAND],['claws','handl',HANDL]]},
    b1:{ramp:['#101c30','#48688a',.8],cut:['head'],eyes:false,wear:[['teller','head',{s:1.1}],['wings','spine3'],['lantern','handl',{p:[.09,-.03,.02]}]]},
    b2:{ramp:['#1c1614','#7a6450',.8],metal:['#2a2830','#8a8490',.8],cut:['head'],arm:.2,eyes:false,wear:[['press','head',{s:1.05}],['sorts','shl',{p:[.09,.06,0],s:1.15,mirror:true}],['rollers','spine3'],['stamp','handr',HAND]]},
    b3:{ramp:['#1a140e','#8a7454',.85],cut:['head'],arm:.2,eyes:false,wear:[['stack','head',{s:1.2}],['lock','spine3',{s:1.12}],['booksback','spine3'],['bookpad','shl',{p:[.12,.1,0],s:1.4,mirror:true}],['pen_big','handr',{...HAND,s:1.1}]]}}};
const eng={
  // дәптер: көлденең сызықтар мен бір қызыл жиек сызық
  pattern:`float l=1.-smoothstep(.04,.1,abs(fract(p.y*11.)-.5)),m=1.-smoothstep(.008,.02,abs(abs(p.x)-.11));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.62,.9),l*.3);diffuseColor.rgb=mix(diffuseColor.rgb,H*.6,m*.45);`,
  kinds:{
    minion:[{ramp:['#141c3a','#5a6ea8',.85],cut:['head'],eyes:false,wear:[['head_a','head']]},
            {ramp:['#2a1018','#a85a62',.85],cut:['head'],eyes:false,wear:[['head_b','head']]}],
    rogue:{ramp:['#121a34','#4c5c92',.85],cut:['head'],arm:.2,armL:.2,eyes:false,wear:[['bubble','head'],['pen_blade','handr',HAND],['pen_blade','handl',HANDL]]},
    brute:{ramp:['#1c1416','#80505a',.8],cut:['head'],arm:.2,eyes:false,wear:[['cubehead','head'],['cubepad','shl',{p:[.08,.02,0],mirror:true}],['pencil','handr',HAND]]},
    shaman:{ramp:['#141030','#5a4a90',.8],cut:['head'],eyes:false,wear:[['hatbubble','head'],['bubbleback','spine3']]},
    b0:{ramp:['#1a1410','#7a6448',.85],cut:['head'],arm:.17,armL:.17,eyes:false,wear:[['spy','head',{s:1.1}],['magnifier','handr',HAND],['pen_blade','handl',HANDL]]},
    b1:{ramp:['#160c26','#6a3e80',.85],cut:['head'],eyes:false,wear:[['witch','head',{s:1.15}],['letterback','spine3']]},
    b2:{ramp:['#1a1a20','#66687a',.8],metal:['#40141c','#c0505c',.8],cut:['head'],arm:.2,eyes:false,wear:[['edhead','head',{s:1.1}],['ingpad','shl',{p:[.07,.07,0],s:1.1}],['ingpad','shr',{p:[-.19,.07,0],s:1.1}],['hammer_letter','handr',HAND]]},
    b3:{ramp:['#141a2c','#56648a',.85],cut:['head'],arm:.2,eyes:false,wear:[['bigben','head',{s:1.05}],['benshoulder','shl',{p:[.13,.04,0],s:1.25,mirror:true}],['clockhand','handr',HAND]]}}};
const law={
  // заң мәтіні: жіңішке тік жолақтар мен сирек алтын сызық
  pattern:`float x=(p.x+p.z*.6)*13.,a=1.-smoothstep(.06,.12,abs(fract(x)-.5)),b=1.-smoothstep(.015,.04,abs(fract(x*.25)-.5));
    diffuseColor.rgb*=1.-.28*a;diffuseColor.rgb=mix(diffuseColor.rgb,H*.55,b*.4);`,
  kinds:{
    minion:[{ramp:['#14161e','#565e74',.85],cut:['head'],eyes:false,wear:[['thief','head']]},
            {ramp:['#1c1822','#6a5a6a',.85],cut:['head'],eyes:false,wear:[['sect','head']]}],
    rogue:{ramp:['#101420','#465272',.85],cut:['head'],arm:.2,armL:.2,eyes:false,wear:[['thief','head'],['casefolder','spine3',{s:.85}],['keyblade','handr',HAND],['keyblade','handl',HANDL]]},
    brute:{ramp:['#1a1618','#6a5650',.85],cut:['head'],arm:.2,eyes:false,wear:[['lockhead','head',{s:1.05}],['lockpad','shl',{p:[.08,.03,0],mirror:true}],['foldershield','spine3'],['gavel','handr',HAND]]},
    shaman:{ramp:['#14201c','#44685a',.8],cut:['head'],eyes:false,wear:[['folderhead','head'],['casefolder','spine3']]},
    b0:{ramp:['#1a0c14','#7a3044',.8],cut:['head'],arm:.17,armL:.17,eyes:false,wear:[['twoface','head',{s:1.15}],['cards','spine3'],['cardhand','handr',{...HAND,s:1.1}],['keyblade','handl',HANDL]]},
    b1:{ramp:['#0e1a12','#3e6a48',.85],cut:['head'],eyes:false,wear:[['snake','head',{s:1.2}],['scroll_seal','spine3'],['handscroll','handl',{p:[.09,-.03,.02]}]]},
    b2:{ramp:['#121418','#5a6070',.85],cut:['head'],arm:.2,eyes:false,wear:[['cagehelm','head',{s:1.12}],['ballchain','shl',{p:[.09,.06,0],s:1.2,mirror:true}],['chaincross','spine3',{s:1.15}],['flail','handr',HAND]]},
    b3:{ramp:['#160e1e','#5a3c6a',.85],cut:['head'],arm:.2,eyes:false,wear:[['greed','head',{s:1.2}],['bag','spine3'],['coinpad','shl',{p:[.12,.1,0],s:1.3,mirror:true}],['goldbag','handr',HAND]]}}};
const world={
  // мәрмәр жарықшақтары: бұралаң жіңішке тамырлар
  pattern:`float w=p.y*7.+sin(p.x*9.+sin(p.y*13.))*1.3+sin(p.z*11.+p.x*4.),v=1.-smoothstep(.0,.12,abs(sin(w*1.7)));
    diffuseColor.rgb*=1.-.22*v;diffuseColor.rgb=mix(diffuseColor.rgb,H*.8,v*.14*step(.3,fract(w*.37)));`,
  kinds:{
    minion:[{ramp:['#5a4a34','#d8c8a0',.85],cut:['head'],eyes:false,wear:[['mummy','head']]},
            {ramp:['#2a1612','#9a5a40',.8],cut:['head'],eyes:false,wear:[['greek','head'],['pauldron','shl',{p:[.06,.02,0],s:.6,mirror:true}]]}],
    rogue:{ramp:['#14202a','#5a7088',.8],cut:['head'],arm:.2,armL:.2,eyes:false,wear:[['viking','head'],['shieldback','spine3',{s:.85}],['waraxe','handr',{...HAND,s:.65}],['gladius','handl',{...HANDL,s:.8}]]},
    brute:{ramp:['#1a1c22','#6a707c',.85],metal:['#3a3e48','#c8ced8',.8],cut:['head'],arm:.2,eyes:false,wear:[['knight','head',{s:1.05}],['pauldron','shl',{p:[.08,.05,0],mirror:true}],['shieldback','spine3',{s:1.15}],['waraxe','handr',HAND]]},
    shaman:{ramp:['#4a3820','#c8b080',.8],cut:['head'],eyes:false,wear:[['pharaoh','head'],['collar','spine3',{s:.8}]]},
    b0:{ramp:['#14100e','#5a4434',.85],cut:['head'],arm:.17,armL:.17,eyes:false,wear:[['jackal','head',{s:1.12}],['collar','spine3'],['ankh','spine3'],['khopesh','handr',HAND],['khopesh','handl',HANDL]]},
    b1:{ramp:['#141c10','#566a38',.85],cut:['head'],eyes:false,wear:[['druid','head',{s:1.12}],['leaves_back','spine3']]},
    b2:{ramp:['#1e100c','#8a4c36',.75],metal:['#5a3c14','#d8a850',.8],cut:['head'],arm:.2,eyes:false,wear:[['glhelm','head',{s:1.12}],['manica','shl',{p:[.14,.01,-.02],s:1.05}],['pauldron','shr',{p:[-.07,.04,0],s:.9}],['scutum','spine3'],['gladius','handr',{...HAND,s:1.35}]]},
    b3:{ramp:['#1c100a','#7a4a30',.85],cut:['head'],arm:.2,eyes:false,wear:[['bull','head',{s:1.2}],['bullpad','shl',{p:[.13,.1,0],s:1.35,mirror:true}],['labrys','handr',HAND]]}}};
const kaz={
  // ою-өрнек жоқ: тері мен киіздің жұмсақ дағы ғана
  pattern:`float g=sin(p.x*23.+sin(p.y*17.))*sin(p.y*19.+p.z*21.);diffuseColor.rgb*=1.+.1*g;`,
  kinds:{
    minion:[{ramp:['#1c1610','#8a6a48',.75],cut:['head'],eyes:false,wear:[['shishak','head']]},
            {ramp:['#181614','#6a6258',.75],cut:['head'],eyes:false,wear:[['wolfhead','head'],['furpad','shl',{p:[.06,.02,0],s:.8,mirror:true}]]}],
    rogue:{ramp:['#1c100c','#90483a',.7],cut:['head'],arm:.2,armL:.2,eyes:false,wear:[['goldcap','head'],['sword','handr',HAND],['sword','handl',HANDL]]},
    brute:{ramp:['#16120e','#7a5c40',.75],cut:['head'],arm:.2,eyes:false,wear:[['shishak','head',{s:1.08}],['kalkan','spine3',{s:1.1}],['furpad','shl',{p:[.08,.05,0],s:1.2,mirror:true}],['axe','handr',HAND]]},
    shaman:{ramp:['#141820','#56647a',.75],cut:['head'],eyes:false,wear:[['plume','head'],['furpad','shl',{p:[.04,.04,0],mirror:true}],['drum','handl',{p:[.09,-.02,.02]}]]}}};
export const KITS={lit,read,eng,law,world,kaz};
