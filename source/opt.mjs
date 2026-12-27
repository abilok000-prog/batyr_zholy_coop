import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {prune,dedup,resample,quantize,meshopt,textureCompress} from '@gltf-transform/functions';
import {MeshoptEncoder} from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'fs';
await MeshoptEncoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder});
const KEEP=['Idle','Idle_Combat','Unarmed_Idle','Running_A','Walking_A','Walking_D_Skeletons','1H_Melee_Attack_Chop','1H_Melee_Attack_Slice_Diagonal','1H_Melee_Attack_Slice_Horizontal','1H_Melee_Attack_Stab','2H_Melee_Attack_Chop','2H_Melee_Attack_Spin','Spellcast_Shoot','Spellcast_Raise','Spellcast_Long','Spellcast_Summon','Dodge_Forward','Jump_Full_Short','Hit_A','Hit_B','Death_A','Death_B','Death_C_Skeletons','Spawn_Ground_Skeletons','Cheer','Taunt','Unarmed_Melee_Attack_Punch_A'];
const [,, out, ...files]=process.argv;
let js='';
for(const f of files){
  const [name,path]=f.split('=');
  const doc=await io.read(path);
  for(const a of doc.getRoot().listAnimations()) if(!KEEP.includes(a.getName())){for(const s of a.listSamplers())s.dispose();for(const c of a.listChannels())c.dispose();a.dispose()}
  await doc.transform(resample(),prune(),dedup(),textureCompress({encoder:sharp,targetFormat:'webp',resize:[+(process.env.TEX||512),+(process.env.TEX||512)]}),quantize());
  const b=await io.writeBinary(doc);
  console.log(name,(b.length/1024|0)+'KB');
  js+=`MODELS.${name}="${Buffer.from(b).toString('base64')}";\n`;
}
// packs/*.js негізгі models.js-тен кейін жүктеледі
fs.writeFileSync(out,(out.includes('packs/')?'':'const MODELS={};\n')+js);
