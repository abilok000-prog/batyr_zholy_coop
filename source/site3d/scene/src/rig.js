import { Quaternion, Vector3 } from 'three';

export const OUTFITS = ['shirt', 'coat', 'chapan-red', 'chapan-moss', 'chapan-steel'];
export const POSES = ['idle', 'walk', 'cheer', 'think', 'wave'];

const PART = /^(all|boy|girl)__(.+?)__(.+)$/;

// Один скелет и один набор мешей на всех героев: перед каждым рисованием ставим нужную одежду и позу.
export class Rig {
  constructor(gltf) {
    this.root = gltf.scene;
    this.parts = [];
    this.clips = {};
    const joints = new Map();
    const q = new Quaternion(), v = new Vector3();
    this.root.updateMatrixWorld(true);
    this.root.traverse(o => {
      if (o.isMesh) o.frustumCulled = false;
      const m = PART.exec(o.name);
      if (m) this.parts.push({ o, who: m[1], outfit: m[2], lids: /^lids/.test(m[3]) });
    });
    for (const c of gltf.animations) {
      const pose = c.name.replace(/^kid_/, '');
      const tracks = [];
      for (const t of c.tracks) {
        const i = t.name.lastIndexOf('.'), prop = t.name.slice(i + 1);
        const node = this.root.getObjectByName(t.name.slice(0, i));
        if (!node || (prop !== 'quaternion' && prop !== 'position')) continue;
        const key = node.name + '.' + prop, rot = prop === 'quaternion';
        let j = joints.get(key);
        if (!j) joints.set(key, j = { key, rot, to: node[prop], rest: node[prop].clone(), tmp: rot ? q.clone() : v.clone() });
        tracks.push([j, t.createInterpolant()]);
      }
      this.clips[pose] = { name: pose, dur: c.duration || 1, tracks: new Map(tracks) };
    }
    this.joints = [...joints.values()];
    this.node = n => this.root.getObjectByName(n) || null;
    this.q = q; this.v = v;
  }

  has(who, outfit) { return this.parts.some(p => p.outfit === outfit && (p.who === who || p.who === 'all')); }

  outfit(girl, outfit) {
    const who = girl ? 'girl' : 'boy';
    if (OUTFITS.includes(outfit) && (!this.parts.length || this.has(who, outfit))) return outfit;
    return girl ? 'coat' : 'shirt';
  }

  dress(girl, outfit, blink) {
    const who = girl ? 'girl' : 'boy';
    for (const p of this.parts)
      p.o.visible = (p.who === 'all' || p.who === who) && (p.outfit === 'any' || p.outfit === outfit) && (!p.lids || blink);
  }

  // mix: [{clip, t, w}] — взвешенная смесь клипов прямо в кости
  pose(mix) {
    for (const j of this.joints) {
      let sum = 0;
      for (const { clip, t, w } of mix) {
        if (!clip || w <= 0) continue;
        const it = clip.tracks.get(j);
        const src = j.rot ? this.q : this.v;
        if (it) src.fromArray(it.evaluate(t % clip.dur)); else src.copy(j.rest);
        sum += w;
        const k = w / sum;
        if (k === 1) j.tmp.copy(src); else j.rot ? j.tmp.slerp(src, k) : j.tmp.lerp(src, k);
      }
      j.to.copy(sum ? j.tmp : j.rest);
    }
  }
}
