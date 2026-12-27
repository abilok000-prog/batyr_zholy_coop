// clips_fat.mjs: фаталитидің клиптері (UAL 1/2, CC0) -> packs/anim_fat.js.  Іске қосу: node clips_fat.mjs
import fs from 'fs';
import {loadSource,makeClip,writeAnims} from './rig.mjs';
await loadSource();
const S=(...x)=>x;
const CLIPS={
  // батыр
  fup:{segs:[S('Sword_UpperCut')],nat:1,hit:.4}, faerial:{segs:[S('Sword_Aerial_A'),S('Sword_Aerial_B')],nat:1,hit:.25}, fpound:{segs:[S('Sword_GroundPound')],nat:1,hit:.35},
  fheavy:{segs:[S('Sword_Heavy_Combo')],nat:1,hit:.5}, flight:{segs:[S('Sword_Light_Combo')],nat:1,hit:.4},
  fsheath:{segs:[S('Sword_Exit')],nat:1,hit:.5}, ffold:{segs:[S('Idle_FoldArms_Loop')],loop:1},
  fthrow:{segs:[S('OverhandThrow')],nat:1,hit:.42}, fslide:{segs:[S('Slide_Start'),S('Slide_Loop',0,.5),S('Slide_Exit')],nat:1,hit:.5}, fflip:{segs:[S('JogToFlip')],nat:1,hit:.5},
  fcharge:{segs:[S('Spell_Double_Enter'),S('Spell_Double_Idle_Loop',0,1.2)],nat:1,hit:.5}, fblast:{segs:[S('Spell_Double_Shoot_Loop')],loop:1}, fcall:{segs:[S('Idle_Rail_Call')],nat:1,hit:.8},
  fninja:{segs:[S('NinjaJump_Start',.15),S('NinjaJump_Double')],nat:1,hit:.5}, fpistol:{segs:[S('Pistol_Aim_Neutral')],loop:1},
  // жалмауыз: ауада асылып тұру, шаршап теңселу, тізерлеп отыру
  fair:{segs:[S('LiftAir_Idle_Loop')],loop:1}, flift:{segs:[S('LiftAir')],nat:1,hit:.3}, ftired:{segs:[S('Idle_Tired_Loop')],loop:1}
};
const cl=Object.entries(CLIPS).map(([n,o])=>{const c=makeClip(n,o);console.log(n,c.D.toFixed(2));return c});
fs.writeFileSync(new URL('packs/anim_fat.js',import.meta.url),'// clips_fat.mjs жасаған, қолмен өзгертпе\nMODELS.anim_fat="'+Buffer.from(await writeAnims(cl)).toString('base64')+'";\n');
