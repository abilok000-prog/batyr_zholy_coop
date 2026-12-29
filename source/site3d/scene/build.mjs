// node build.mjs [модель.glb]  — собирает site3d/zhol3d.js, .mjs, .d.mts из site3d/kids.glb
import { build } from 'esbuild';
import { deflateSync } from 'node:zlib';
import { copyFileSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const here = dirname(fileURLToPath(import.meta.url)), out = join(here, '..');
const model = process.argv[2] || join(out, 'kids.glb');
const glb = readFileSync(model);

// --- Габариты: считаем при сборке по всем образам и позам, чтобы не мерить на телефоне ---
async function frame() {
  const { Vector3, Texture } = await import('three');
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
  const { Rig } = await import('./src/rig.js');
  const stub = p => { p.loadTextureImage = async () => new Texture(); return { name: 'EXT_texture_webp', loadTexture: async () => new Texture() }; };
  const gltf = await new GLTFLoader().register(stub).parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.length), '');
  const rig = new Rig(gltf), meshes = [], v = new Vector3(), bins = 24, top = 3.2, prof = new Float64Array(bins), high = {};
  const parts = new Map(rig.parts.map(p => [p.o, p]));
  gltf.scene.traverse(o => { if (o.isMesh) meshes.push(o); });
  const clips = Object.values(rig.clips);
  for (const clip of clips.length ? clips : [null])
    for (let k = 0; k < 10; k++) {
      rig.pose([{ clip, t: clip ? clip.dur * k / 10 : 0, w: 1 }]);
      gltf.scene.updateMatrixWorld(true);
      for (const m of meshes) {
        const n = m.geometry.attributes.position.count, step = Math.max(1, Math.floor(n / 700));
        for (let i = 0; i < n; i += step) {
          m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld);
          const y = Math.min(bins - 1, Math.max(0, Math.floor(v.y / top * bins)));
          prof[y] = Math.max(prof[y], Math.hypot(v.x, v.z));
          const pt = parts.get(m), key = (clip?.name || 'rest') + ' ' + (pt ? pt.outfit : 'all');
          high[key] = Math.max(high[key] || 0, v.y);
        }
      }
    }
  const h = Math.max(...Object.values(high)) + .02;
  const foot = Math.max(...prof.slice(0, 3));
  const list = [...prof].map((r, i) => [Math.min(h, (i + 1) * top / bins), r]).filter(([, r]) => r > 0).map(p => p.map(x => +x.toFixed(3)));
  if (process.env.VERBOSE) console.log(high, list);
  return { h: +h.toFixed(3), floor: +Math.min(.6, Math.max(.46, foot * 1.05)).toFixed(3), prof: list, clips: clips.map(c => c.name), parts: rig.parts.length };
}

const { clips, parts, ...FRAME } = await frame();
const z = deflateSync(glb, { level: 9 }), PACKED = z.length < glb.length * .97;
const DATA = (PACKED ? z : glb).toString('base64');

// --- Правки three: без fetch, createImageBitmap и AVIF-пробы ---
const swap = (src, pairs) => {
  for (const [a, b] of pairs) {
    if (!(a instanceof RegExp ? a.test(src) : src.includes(a))) throw new Error('three изменился, не найдено: ' + a);
    src = src.replace(a, b);
  }
  return src;
};
const none = name => `export class ${name}{constructor(m){this.manager=m}setCrossOrigin(){return this}setRequestHeader(){return this}setResponseType(){return this}setWithCredentials(){return this}setPath(){return this}setOptions(){return this}load(u,ok,p,no){no&&no(new Error('offline'))}}`;
const slim = {
  name: 'slim',
  setup(b) {
    b.onResolve({ filter: /^kids-data$/ }, () => ({ path: 'kids-data', namespace: 'kids' }));
    b.onLoad({ filter: /.*/, namespace: 'kids' }, () => ({ contents: `export const PACKED=${PACKED};export const FRAME=${JSON.stringify(FRAME)};export const DATA="${DATA}";` }));
    b.onResolve({ filter: /^three$/ }, () => ({ path: join(here, '../../node_modules/three/src/Three.js'), sideEffects: false }));
    const text = (filter, f) => b.onLoad({ filter }, a => ({ contents: f(readFileSync(a.path, 'utf8')), loader: 'js' }));
    text(/loaders\/GLTFLoader\.js$/, s => swap(s, [
      [/data:image\/avif;base64,[A-Za-z0-9+/=]+/, 'data:,'],
      [/if \( typeof createImageBitmap === 'undefined'[^{]+\{/, 'if ( true ) {'],
    ]));
    text(/src\/Three\.js$/, s => swap(s, [[/if \( typeof window !== 'undefined' \) \{[\s\S]*$/, '']]));
    text(/src\/loaders\/FileLoader\.js$/, () => none('FileLoader'));
    text(/src\/loaders\/ImageBitmapLoader\.js$/, () => none('ImageBitmapLoader'));
  },
};

const common = { entryPoints: [join(here, 'src/index.js')], bundle: true, minify: true, target: ['es2020', 'safari15'], legalComments: 'none', charset: 'utf8', plugins: [slim], logLevel: 'warning', write: false, define: { DEV: String(!!process.env.DEV) } };
const put = (name, text) => { const p = join(out, name); writeFileSync(p + '.tmp', text); renameSync(p + '.tmp', p); return text; };
const files = {};
for (const [name, opt] of [
  ['zhol3d.js', { format: 'iife', globalName: 'ZHOL3D', footer: { js: 'window.ZHOL3D=ZHOL3D;' } }],
  ['zhol3d.mjs', { format: 'esm' }],
]) {
  const res = await build({ ...common, ...opt, metafile: true });
  if (process.env.VERBOSE) console.log(Object.entries(Object.values(res.metafile.outputs)[0].inputs).map(([k, v]) => [v.bytesInOutput, k.replace(/.*three\//, '')]).sort((a, b) => b[0] - a[0]).slice(0, 45).map(x => x.join(' ')).join('\n'));
  const text = res.outputFiles[0].text;
  for (const bad of ['image/avif', 'createImageBitmap', 'fetch(', '</script', '<!--', 'new Function', 'eval('])
    if (text.includes(bad)) throw new Error(name + ': в сборке осталось ' + bad);
  files[name] = put(name, text);
}
copyFileSync(join(here, 'src/zhol3d.d.mts'), join(out, 'zhol3d.d.mts'));

const kb = n => (n / 1024).toFixed(0) + ' КБ';
console.log('модель', model, kb(glb.length), PACKED ? 'zlib → ' + kb(z.length) : 'без сжатия', '| клипы', clips.join(',') || 'нет', '| деталей', parts);
console.log('габариты', JSON.stringify(FRAME));
for (const [n, t] of Object.entries(files)) console.log(n, kb(Buffer.byteLength(t)), 'gzip', kb(gzipSync(t).length), '| код без модели', kb(Buffer.byteLength(t) - DATA.length));
