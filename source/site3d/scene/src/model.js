import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { unzlibSync } from 'three/examples/jsm/libs/fflate.module.js';
import { Texture } from 'three';
import { DATA, PACKED } from 'kids-data';
import { Rig } from './rig.js';

const bytes = s => {
  const b = atob(s), a = new Uint8Array(b.length);
  for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i);
  return a;
};

const toDataURL = (buf, mime) => {
  const a = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode.apply(null, a.subarray(i, i + 8192));
  return 'data:' + mime + ';base64,' + btoa(s);
};

export const loadImage = url => new Promise((ok, no) => {
  const im = new Image();
  if (!/^(data|blob):/.test(url)) im.crossOrigin = 'anonymous';
  im.onload = () => ok(im);
  im.onerror = () => no(new Error('image'));
  im.src = url;
});

// Картинки модели идут через <img> с data URL: без fetch, blob и createImageBitmap (CSP, sandbox).
const images = parser => {
  parser.loadImageSource = async i => {
    const d = parser.json.images[i];
    const buf = await parser.getDependency('bufferView', d.bufferView);
    const t = new Texture(await loadImage(toDataURL(buf, d.mimeType)));
    t.needsUpdate = true;
    return t;
  };
  return { name: 'zhol_images' };
};

let rig;
export const loadRig = () => rig ||= (async () => {
  let glb = bytes(DATA);
  if (PACKED) glb = unzlibSync(glb);
  const gltf = await new GLTFLoader().register(images).parseAsync(glb.buffer, '');
  const seen = new Set();
  gltf.scene.traverse(o => {
    for (const m of o.isMesh ? [o.material].flat() : []) {
      if (seen.has(m)) continue;
      seen.add(m);
      if (m.map) m.map.anisotropy = 4;
      // Карты окружения нет, поэтому чистый металл был бы чёрным.
      if ('metalness' in m) { m.metalness = Math.min(m.metalness, .25); m.roughness = Math.max(m.roughness, .45); }
    }
  });
  return new Rig(gltf);
})();
