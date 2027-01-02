import {
  CircleGeometry, Color, DirectionalLight, DoubleSide, Group, HemisphereLight, LatheGeometry, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector3,
} from 'three';
import { FRAME } from 'kids-data';
import { POSES } from './rig.js';

const FOV = 20, PITCH = .13, FADE = .32;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const TAU = Math.PI * 2;

const blobMat = () => new ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { a: { value: .5 } },
  vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying vec2 u;uniform float a;void main(){float d=clamp(1.-length(u),0.,1.);gl_FragColor=vec4(0.,0.,0.,a*d*d*(3.-2.*d));}',
});

// Сцена героя: одна на модуль, под каждый холст меняется только состояние.
export class HeroStage {
  constructor(rig) {
    this.rig = rig;
    this.scene = new Scene();
    this.cam = new PerspectiveCamera(FOV, 1, .5, 60);
    this.pivot = new Group();
    this.pivot.add(rig.root);
    this.scene.add(this.pivot);

    const light = (c, i, x, y, z) => { const l = new DirectionalLight(c, i); l.position.set(x, y, z); this.scene.add(l); };
    this.scene.add(new HemisphereLight(0xf3f4fb, 0x988c88, 1.75));
    light(0xffe9d2, 2.15, -2.2, 2.6, 4.4);   // ключевой, тёплый
    light(0xc4d4f6, .7, 4, .9, 3);           // заполняющий, холодный
    light(0xffffff, 2, 2.6, 2.8, -3.6);      // контровые
    light(0xcfdcff, 1.4, -3.2, 2.2, -3.2);

    const R = FRAME.floor, p = (x, y) => new Vector2(x * R, y);
    const base = this.base = new Group();
    const lathe = (pts, mat) => new Mesh(new LatheGeometry(pts.reverse(), 72), mat); // от края к центру: нормали наружу
    const graphite = new MeshStandardMaterial({ color: 0x383b41, roughness: .5, metalness: .1 });
    const silver = new MeshStandardMaterial({ color: 0xa4a7ad, roughness: .3, metalness: .15, emissive: 0x14171c });
    base.add(lathe([p(0, 0), p(.8, 0), p(.805, -.004), p(.82, -.004), p(.825, 0), p(.93, 0)], graphite));
    base.add(lathe([p(.93, -.002), p(.94, .008), p(.97, .010), p(.99, .004), p(1, -.008), p(.995, -.018)], silver));
    base.add(lathe([p(.985, -.016), p(.985, -.05), p(.95, -.062), p(0, -.062)], graphite));
    this.scene.add(base);

    const plane = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.blobs = [.62, .5, .5].map((s, i) => {
      const m = new Mesh(plane, blobMat());
      m.renderOrder = i - 9;
      this.scene.add(m);
      return m;
    });
    this.feet = [rig.node('footl'), rig.node('footr')];
    this.hips = rig.node('hips');
    this.hipY = this.hips ? this.hips.position.y : .9;
    this.v = new Vector3();
    this.world = [this.scene];
  }

  // Подбор расстояния по силуэту всех образов и поз сразу, чтобы рост не прыгал при переодевании.
  fit(aspect) {
    const { cam, v } = this, pts = [];
    for (const [y, r] of [...FRAME.prof, [-.062, FRAME.floor], [.01, FRAME.floor]])
      for (let a = 0; a < 8; a++) pts.push(new Vector3(Math.cos(a / 8 * TAU) * r, y, Math.sin(a / 8 * TAU) * r));
    cam.aspect = aspect;
    cam.updateProjectionMatrix();
    let ty = FRAME.h / 2, dist = 8, lo = 0, hi = 0;
    const span = () => {
      cam.position.set(0, ty + Math.sin(PITCH) * dist, Math.cos(PITCH) * dist);
      cam.lookAt(0, ty, 0);
      cam.updateMatrixWorld(true);
      let x = 0; lo = 9; hi = -9;
      for (const p of pts) { v.copy(p).project(cam); x = Math.max(x, Math.abs(v.x)); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); }
      return Math.max(x, (hi - lo) / 2);
    };
    for (let i = 0; i < 14; i++) {
      const s = span();
      ty += (hi + lo) / 2 * dist * Math.tan(FOV / 360 * Math.PI);
      dist *= s / .955;
    }
    return { ty, dist };
  }

  draw(r, s, aspect) {
    const { rig, cam, pivot, v } = this;
    if (s.aspect !== aspect) { s.aspect = aspect; s.fit = this.fit(aspect); }
    cam.aspect = aspect;
    cam.updateProjectionMatrix();
    cam.position.set(0, s.fit.ty + Math.sin(PITCH) * s.fit.dist, Math.cos(PITCH) * s.fit.dist);
    cam.lookAt(0, s.fit.ty, 0);

    rig.dress(s.girl, rig.outfit(s.girl, s.outfit), s.blink > 0);
    rig.pose(s.mix);
    pivot.rotation.set(0, s.face + s.yaw + s.sway, 0);
    const q = s.squash;
    pivot.scale.set(1 + q * .5, 1 - q, 1 + q * .5);
    pivot.updateMatrixWorld(true);

    this.base.visible = s.floor;
    const [body, ...foot] = this.blobs, dark = s.floor ? 1 : .8;
    const lift = this.hips ? Math.max(0, this.hips.position.y - this.hipY) : 0;
    body.position.set(0, .003, 0);
    body.scale.setScalar(FRAME.floor * (.9 + lift));
    body.material.uniforms.a.value = dark * .62 / (1 + lift * 5);
    foot.forEach((m, i) => {
      const f = this.feet[i];
      if (!(m.visible = !!f)) return;
      f.getWorldPosition(v);
      const up = Math.max(0, v.y - .1);
      m.position.set(v.x, .005 + i * .001, v.z);
      m.scale.set(.2 + up * .3, 1, .26 + up * .3);
      m.material.uniforms.a.value = dark * .6 / (1 + up * 14);
    });
    r.render(this.scene, cam);
  }
}

// Где остановить кадр при «меньше движения», доля клипа.
const STILL = { idle: 0, walk: .12, cheer: .45, think: .5, wave: .4 };

// Состояние одного героя: поза, моргание, поворот пальцем.
export class HeroState {
  constructor(o) {
    Object.assign(this, { girl: false, outfit: null, pose: 'idle', drag: false, turn: 0, floor: false });
    this.mix = []; this.yaw = 0; this.vel = 0; this.free = 9; this.held = false;
    this.squash = 0; this.sway = 0; this.blink = 0; this.face = +o.turn || 0;
    this.seed = Math.random();
    this.time = this.seed * 20;
    this.nextBlink = 1 + this.seed * 3;
    this.set(o);
  }

  set(o) {
    const dressed = this.outfit + this.girl;
    for (const k of ['girl', 'drag', 'floor']) if (k in o) this[k] = !!o[k];
    if ('turn' in o) this.turn = +o.turn || 0;
    if ('outfit' in o) this.outfit = o.outfit;
    if ('pose' in o) this.pose = POSES.includes(o.pose) ? o.pose : 'idle';
    if (this.shown && dressed !== this.outfit + this.girl) this.hop = 0;
  }

  step(dt, rig, still) {
    const clip = rig.clips[this.pose] || rig.clips.idle;
    if (still) {
      this.mix = [{ clip, t: clip ? clip.dur * (STILL[this.pose] || 0) : 0, w: 1 }];
      this.sway = this.squash = this.blink = this.vel = 0;
      this.face = this.turn;
      return;
    }
    this.time += dt;
    this.face += (this.turn - this.face) * (1 - Math.exp(-dt * 7));
    let cur = this.mix.find(m => m.clip === clip);
    if (!cur) this.mix.push(cur = { clip, t: !this.mix.length && clip ? this.seed * clip.dur : 0, k: this.mix.length ? 0 : 1 });
    // k растёт у текущей позы и гаснет у прежних, w — сглаженный вес
    for (const m of this.mix) {
      m.t += dt;
      m.k = clamp((m.k ?? 1) + (m === cur ? dt : -dt) / FADE, 0, 1);
      m.w = m.k * m.k * (3 - 2 * m.k);
    }
    if (cur.k >= 1) this.mix = this.mix.filter(m => m === cur || m.k > 0);

    this.blink = Math.max(0, this.blink - dt);
    if ((this.nextBlink -= dt) <= 0) {
      this.blink = .12;
      this.nextBlink = Math.random() < .18 ? .3 : 2 + Math.random() * 3.4;
    }

    if (this.hop !== undefined) {
      this.hop += dt / .42;
      this.squash = this.hop < 1 ? Math.sin(this.hop * TAU) * .07 * (1 - this.hop) : 0;
      if (this.hop >= 1) this.hop = undefined;
    }

    if (!this.held) {
      this.free += dt;
      this.yaw += this.vel * dt;
      this.vel *= Math.exp(-dt * 2.6);
      if (this.free > 1.7) {
        // Возврат лицом вперёд по ближайшей дуге: критически затухающая пружина
        const near = Math.round(this.yaw / TAU) * TAU, x = this.yaw - near;
        this.yaw = x; this.vel += (-9 * x - 6 * this.vel) * dt;
        if (Math.abs(x) < .002 && Math.abs(this.vel) < .01) this.yaw = this.vel = 0;
      }
    }
    const calm = this.pose === 'walk' ? .3 : 1;
    this.sway = this.held ? this.sway : Math.sin(this.time * .7) * .07 * calm;
  }
}

// Поворот пальцем. touch-action: pan-y оставляет вертикальную прокрутку странице.
export function bindDrag(cv, s, wake) {
  let id = null, x = 0, y = 0, at = 0, moved = 0;
  const down = e => {
    if (!s.drag || id !== null || e.button > 0) return;
    id = e.pointerId; x = e.clientX; y = e.clientY; at = e.timeStamp; moved = 0;
    if (e.pointerType === 'mouse') { grab(); e.preventDefault(); }
  };
  const grab = () => {
    if (s.held) return;
    s.held = true; s.vel = 0;
    cv.style.cursor = 'grabbing';
    try { cv.setPointerCapture(id); } catch {}
  };
  const move = e => {
    if (e.pointerId !== id) return;
    const dx = e.clientX - x, dt = Math.max(4, e.timeStamp - at) / 1000;
    if (!s.held) {
      if (Math.abs(dx) < 5 || Math.abs(dx) < Math.abs(e.clientY - y)) return;
      grab();
    }
    const k = Math.PI * 1.15 / Math.max(120, cv.clientWidth);
    s.yaw += dx * k;
    s.vel = clamp(s.vel * .5 + dx * k / dt * .5, -14, 14);
    moved += Math.abs(dx);
    x = e.clientX; at = e.timeStamp;
    wake();
  };
  const up = e => {
    if (e.pointerId !== id) return;
    id = null;
    if (s.held && e.timeStamp - at > 90) s.vel = 0;
    s.held = false; s.free = 0;
    cv.style.cursor = s.drag ? 'grab' : '';
    wake();
  };
  // После прокрутки героя не нажимаем кнопку, внутри которой он стоит.
  const click = e => { if (moved > 8) { e.stopPropagation(); e.preventDefault(); } moved = 0; };
  const on = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: up, lostpointercapture: up, click };
  for (const k in on) cv.addEventListener(k, on[k]);
}
