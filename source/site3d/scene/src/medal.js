import {
  BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Group, LatheGeometry, Mesh, PerspectiveCamera,
  PlaneGeometry, Points, Scene, ShaderMaterial, SRGBColorSpace, Vector2,
} from 'three';
import { loadImage } from './model.js';

const TAU = Math.PI * 2, HALF = .085, RIM = .84;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const ease = x => x * x * (3 - 2 * x);

// Отражение студии считаем в шейдере: софтбокс сверху слева, холодная стенка справа, тёплый пол.
const STUDIO = `
vec3 studio(vec3 r){
  float h=r.y*.5+.5;
  vec3 c=mix(vec3(.05,.04,.035),vec3(.44,.47,.53),smoothstep(.2,1.,h));
  c+=vec3(2.9,2.75,2.5)*smoothstep(.76,.97,dot(r,normalize(vec3(-.55,.72,.6))));
  c+=vec3(.55,.68,.95)*smoothstep(.80,.97,dot(r,normalize(vec3(.95,.12,.3))));
  c+=vec3(.9,.85,.78)*smoothstep(.10,.0,abs(r.y+.34))*smoothstep(-.2,.5,r.z);
  c+=vec3(.5,.36,.2)*smoothstep(.55,1.,-r.y);
  return c;
}
vec3 gold(vec3 r,float f){return studio(r)*mix(vec3(1.,.62,.17),vec3(1.,.93,.74),f)*1.12+vec3(.10,.046,.004);}
vec3 iron(vec3 r,float f){return studio(r)*mix(vec3(.17,.18,.205),vec3(.5,.53,.58),f)+vec3(.016,.017,.02);}
`;
const TAIL = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

const metal = (lit = 1) => new ShaderMaterial({
  uniforms: { lit: { value: lit }, flash: { value: 0 } },
  vertexShader: 'varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}',
  fragmentShader: `varying vec3 n,v;uniform float lit,flash;${STUDIO}
void main(){
  vec3 N=normalize(n),V=normalize(v),r=reflect(-V,N);
  float f=pow(1.-clamp(dot(N,V),0.,1.),4.);
  gl_FragColor=vec4(mix(iron(r,f),gold(r,f),lit)+vec3(1.,.82,.5)*flash,1.);
  ${TAIL}}`,
});

const enamel = () => new ShaderMaterial({
  uniforms: { map: { value: null }, live: { value: 1 }, on: { value: 0 }, bump: { value: 1 }, flash: { value: 0 } },
  vertexShader: `varying vec3 n,v,tx,ty;varying vec2 u,q;
void main(){vec4 p=modelViewMatrix*vec4(position,1.);q=position.xy/${RIM.toFixed(3)};u=(uv-.5)*.86+.5;
n=normalMatrix*vec3(0.,0.,1.);tx=normalMatrix*vec3(1.,0.,0.);ty=normalMatrix*vec3(0.,1.,0.);v=-p.xyz;gl_Position=projectionMatrix*p;}`,
  fragmentShader: `varying vec3 n,v,tx,ty;varying vec2 u,q;uniform sampler2D map;uniform float live,on,bump,flash;${STUDIO}
float L(vec2 p){return dot(texture2D(map,p).rgb,vec3(.3,.55,.15));}
void main(){
  vec3 c=texture2D(map,u).rgb;
  vec2 e=vec2(1.3/160.,0.);
  vec2 g=vec2(L(u+e)-L(u-e),L(u+e.yx)-L(u-e.yx))*bump;
  vec3 X=normalize(tx),Y=normalize(ty),Z=normalize(n),V=normalize(v);
  vec3 N=normalize(Z-X*g.x-Y*g.y);
  vec3 G=normalize(Z+(X*q.x+Y*q.y)*.30-X*g.x*.25-Y*g.y*.25);
  float d=clamp(dot(N,normalize(vec3(-.45,.65,.7))),0.,1.);
  c=mix(vec3(.035,.038,.045),c,on);
  float l=dot(c,vec3(.3,.59,.11));
  c=mix(vec3(l)*vec3(.40,.43,.49),c,live);
  c*=.62+.66*d;
  float f=.035+.5*pow(1.-clamp(dot(G,V),0.,1.),5.);
  c+=max(studio(reflect(-V,G))-.35,0.)*f*mix(.8,1.7,live);
  c*=1.-.55*smoothstep(.86,1.,length(q));
  gl_FragColor=vec4(c+vec3(1.,.85,.6)*flash,1.);
  ${TAIL}}`,
});

const halo = () => new ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { a: { value: 0 } },
  vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 u;uniform float a;void main(){float d=length(u);float x=(d-.71)/(d<.71?.16:.12);float k=exp(-x*x)*smoothstep(1.,.9,d);gl_FragColor=vec4(1.,.62,.16,a*k);${TAIL}}`,
});

// Искры вылета и мерцание полного обода: точки, движение считает вершинный шейдер.
const sparks = (seed, vertex) => {
  const n = seed.length / 4, g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('s', new BufferAttribute(new Float32Array(seed), 4));
  const m = new ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false,
    uniforms: { t: { value: 0 }, px: { value: 100 } },
    vertexShader: `attribute vec4 s;uniform float t,px;varying float a;varying float star;void main(){vec3 p;float z;${vertex}
gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=max(1.,z*px);}`,
    fragmentShader: `varying float a;varying float star;void main(){vec2 c=abs(gl_PointCoord*2.-1.);
float r=clamp(1.-length(c),0.,1.);
float k=mix(smoothstep(0.,.7,r),r*r+smoothstep(.10,0.,c.x*c.y*3.+max(c.x,c.y)*.045)*r,star);
k=clamp(k,0.,1.)*a;if(k<.004)discard;gl_FragColor=vec4(mix(vec3(1.,.62,.16),vec3(1.,.95,.8),k),k);${TAIL}}`,
  });
  const p = new Points(g, m);
  p.frustumCulled = false;
  p.renderOrder = 5;
  return p;
};

const indexed = (pos, idx) => {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};

// Сегмент обода: скруглённый профиль вдоль дуги с закруглёнными концами
function arc(a0, a1, r, w, h) {
  const S = 34, P = 20, pos = [], idx = [], L = (a1 - a0) * r;
  for (let i = 0; i <= S; i++) {
    const u = .5 - .5 * Math.cos(i / S * Math.PI), d = Math.min(u, 1 - u) * L;
    const cap = d < w ? Math.sqrt(Math.max(0, 1 - ((w - d) / w) ** 2)) : 1, a = a0 + (a1 - a0) * u;
    for (let j = 0; j < P; j++) {
      const t = j / P * TAU, sq = x => Math.sign(x) * Math.abs(x) ** .62;
      const R = r + sq(Math.cos(t)) * w * cap;
      pos.push(Math.sin(a) * R, Math.cos(a) * R, sq(Math.sin(t)) * h * (.35 + .65 * cap) * Math.min(1, cap * 3));
      if (i < S) { const n = (j + 1) % P, A = i * P + j, B = i * P + n; idx.push(A, B, A + P, B, B + P, A + P); }
    }
  }
  return indexed(pos, idx);
}

// Гурт: мелкие рёбра по окружности
function reeds() {
  const N = 84, Q = 6, pos = [], idx = [], n = N * Q;
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU, r = .982 + .016 * Math.cos(i / Q * TAU);
    for (const z of [-HALF, HALF]) pos.push(Math.cos(a) * r, Math.sin(a) * r, z);
    const A = i * 2, B = (i + 1) % n * 2;
    idx.push(A, B, A + 1, B, B + 1, A + 1);
  }
  return indexed(pos, idx);
}

export class MedalStage {
  constructor() {
    this.scene = new Scene();
    this.cam = new PerspectiveCamera(24, 1, .5, 40);
    const back = this.halo = new Mesh(new PlaneGeometry(3.3, 3.3), halo());
    back.position.z = -.5;
    this.scene.add(back);

    const all = this.all = new Group(), coin = this.coin = new Group(), ring = this.ring = new Group();
    this.scene.add(all);
    all.add(coin, ring);

    this.face = enamel();
    const disc = new CircleGeometry(RIM + .01, 72);
    for (const back of [0, 1]) {
      const m = new Mesh(disc, this.face);
      m.position.z = back ? -HALF + .02 : HALF - .02;
      m.rotation.y = back * Math.PI;
      coin.add(m);
    }
    this.gold = metal();
    const T = .035, rim = [];
    for (let i = 0; i <= 14; i++) {
      const a = Math.PI * i / 14;
      rim.push(new Vector2((RIM + 1) / 2 + Math.cos(a) * (1 - RIM) / 2, HALF - .02 + Math.abs(Math.sin(a)) ** .6 * T));
    }
    const lathe = new LatheGeometry(rim, 96).rotateX(Math.PI / 2);
    for (const s of [0, 1]) {
      const m = new Mesh(lathe, this.gold);
      m.rotation.y = s * Math.PI;
      coin.add(m);
    }
    coin.add(new Mesh(reeds(), this.gold));

    const step = TAU / 5, gap = .055;
    this.seg = [0, 1, 2, 3, 4].map(i => {
      const m = new Mesh(arc(i * step + gap, (i + 1) * step - gap, 1.2, .092, .065), metal(0));
      ring.add(m);
      return m;
    });

    const seed = [];
    for (let i = 0; i < 34; i++) seed.push(i / 34 * TAU + Math.random() * .25, .55 + Math.random() * .45, .5 + Math.random() * .7, Math.random());
    this.burst = sparks(seed, `
      float k=clamp((t-.10-s.w*.14)/(.62+.2*s.w),0.,1.),o=1.-pow(1.-k,2.6);
      float R=.9+o*s.y*.62;p=vec3(cos(s.x)*R,sin(s.x)*R-k*k*.16,.3);
      z=s.z*.2*(1.-k*.6);a=smoothstep(0.,.08,k)*(1.-smoothstep(.55,1.,k));star=step(.55,s.w);`);
    this.stars = sparks([.62, 1.19, 1, 0, 2.5, 1.02, .7, .37, 3.95, 1.2, .8, .71, 5.4, .98, .9, .18], `
      float k=fract(t*.31+s.w),b=smoothstep(0.,.12,k)*(1.-smoothstep(.12,.34,k));
      p=vec3(cos(s.x)*s.y,sin(s.x)*s.y,.32);z=s.z*.46*b;a=b;star=1.;`);
    this.scene.add(this.burst, this.stars);
    this.blank = new CanvasTexture(Object.assign(document.createElement('canvas'), { width: 1, height: 1 }));
    this.world = [this.scene];
    this.tex = new Map();
  }

  // Одна текстура на адрес картинки, живёт, пока ею пользуется хоть одна медаль
  take(url, done) {
    let t = this.tex.get(url);
    if (!t) {
      this.tex.set(url, t = { n: 0, map: null, wait: new Set() });
      loadImage(url).then(im => {
        const c = document.createElement('canvas');
        c.width = c.height = 256;
        const g = c.getContext('2d');
        g.imageSmoothingQuality = 'high';
        g.drawImage(im, 0, 0, 256, 256);
        g.getImageData(0, 0, 1, 1); // чужой домен без CORS: бросит здесь, а не внутри WebGL
        if (this.tex.get(url) !== t) return;
        t.map = new CanvasTexture(c);
        t.map.colorSpace = SRGBColorSpace;
        t.map.anisotropy = 4;
      }).catch(() => {}).then(() => { t.wait.forEach(f => f()); t.wait.clear(); t.done = true; });
    }
    t.n++;
    if (!t.done) t.wait.add(done);
    return () => {
      t.wait.delete(done);
      if (--t.n || this.tex.get(url) !== t) return;
      this.tex.delete(url);
      t.map?.dispose();
    };
  }

  ready(url) { return !url || !!this.tex.get(url)?.done; }

  draw(r, s, aspect, px) {
    const { cam, coin, ring, all } = this;
    const half = Math.tan(12 * Math.PI / 180), R = 1.4;
    cam.aspect = aspect;
    cam.position.set(0, 0, R / half / Math.min(1, aspect));
    cam.updateProjectionMatrix();

    const pop = s.pop, live = s.live, full = s.full;
    let k = 1, turn = 0, flash = 0;
    if (pop < 1) {
      const b = pop / .55, x = Math.min(1, b) - 1;
      k = .15 + .85 * (1 + 2.2 * x ** 3 + 1.2 * x * x);
      turn = -TAU * 1.5 * (1 - pop) ** 3;
      flash = Math.exp(-((pop - .34) ** 2) / .008) * .55;
    }
    all.scale.setScalar(k);
    all.rotation.x = .13;
    coin.rotation.y = s.angle + turn;
    ring.rotation.y = s.tilt;

    const f = this.face.uniforms, tex = s.url && this.tex.get(s.url)?.map;
    f.map.value = tex || this.blank;
    f.on.value = tex ? 1 : 0;
    f.live.value = live;
    f.bump.value = clamp(px / 180, .5, 1.5) * 1.5;
    f.flash.value = flash;
    this.gold.uniforms.lit.value = .10 + .9 * live;
    this.gold.uniforms.flash.value = flash * .6;
    this.seg.forEach((m, i) => {
      m.material.uniforms.lit.value = ease(s.lit[i]);
      m.material.uniforms.flash.value = s.hot[i] * .75 + full * .05;
      m.scale.setScalar(1 + s.hot[i] * .035);
    });
    this.halo.material.uniforms.a.value = (full * (.33 + .07 * Math.sin(s.time * 1.7)) + flash * .5) * k;
    this.halo.visible = this.halo.material.uniforms.a.value > .004;
    this.burst.visible = pop < 1;
    this.stars.visible = full > .5 && pop >= 1;
    for (const p of [this.burst, this.stars]) p.material.uniforms.px.value = px / 2;
    this.burst.material.uniforms.t.value = pop;
    this.stars.material.uniforms.t.value = s.time;
    r.render(this.scene, cam);
  }
}

const REST = -.34;

export class MedalState {
  constructor(o) {
    this.url = null; this.parts = 0; this.spin = false;
    this.pop = 1; this.angle = REST; this.tilt = 0; this.time = Math.random() * 9;
    this.lit = [0, 0, 0, 0, 0]; this.hot = [0, 0, 0, 0, 0]; this.full = 0;
    this.set(o);
    if (this.pop === 1) this.settle(); else this.live = this.parts ? 1 : 0;
  }

  settle() {
    this.lit = this.lit.map((_, i) => i < this.parts ? 1 : 0);
    this.hot.fill(0);
    this.live = this.parts ? 1 : 0;
    this.full = this.parts === 5 ? 1 : 0;
  }

  set(o) {
    if ('image' in o) this.url = o.image || null;
    if ('parts' in o) this.parts = clamp(Math.round(+o.parts || 0), 0, 5);
    if ('spin' in o) this.spin = !!o.spin;
    if (o.pop) { this.pop = 0; this.lit.fill(0); this.hot.fill(0); }
  }

  // Нужны ли ещё кадры
  get moving() {
    return this.spin || this.pop < 1 || this.full > 0 && this.full < 1 || this.live > 0 && this.live < 1
      || this.lit.some((x, i) => x !== (i < this.parts ? 1 : 0)) || this.hot.some(Boolean) || Math.abs(this.angle - REST) > .001;
  }

  step(dt, _, still) {
    if (still) { this.settle(); this.pop = 1; this.angle = REST; this.tilt = 0; this.time = 3.5; return; }
    this.time += dt;
    if (this.pop < 1) this.pop = Math.min(1, this.pop + dt / 1.05);
    const to = (x, y, s) => x < y ? Math.min(y, x + dt / s) : Math.max(y, x - dt / s);
    for (let i = 0; i < 5; i++) {
      const y = i < this.parts && this.pop > .4 + i * .1 ? 1 : 0; // при вылете части загораются по очереди
      if (this.lit[i] === 0 && y) this.hot[i] = 1;
      this.lit[i] = to(this.lit[i], y, .45);
      this.hot[i] = to(this.hot[i], 0, .8);
    }
    this.live = to(this.live, this.parts ? 1 : 0, .6);
    this.full = to(this.full, this.parts === 5 ? 1 : 0, .8);
    if (this.spin) {
      this.angle += dt * .75;
      if (this.angle > Math.PI) this.angle -= TAU;
    } else {
      this.angle += (REST - this.angle) * (1 - Math.exp(-dt * 4));
      if (Math.abs(this.angle - REST) < .001) this.angle = REST;
    }
    this.tilt = this.spin ? Math.sin(this.time * .6) * .16 : 0;
  }
}
