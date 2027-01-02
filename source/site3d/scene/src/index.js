import { NeutralToneMapping, WebGLRenderer } from 'three';
import { loadRig } from './model.js';
import { HeroStage, HeroState, bindDrag } from './hero.js';
import { MedalStage, MedalState } from './medal.js';
import { OUTFITS } from './rig.js';

export { OUTFITS };

const items = new Set();
const stages = {};      // { hero, medal }: сцены переживают смену рендерера
let gl = null;          // { r, cv, warm }
let dead = false;       // WebGL нет совсем
let raf = 0, prev = 0, frameMs = 16, level = 0, levelAt = 0, raised = false;
let lost = 0, lostAt = 0, idleTimer = 0, retry = 0;
let io, ro, calm;

// ---------- общий рендерер ----------

function open() {
  if (gl || dead) return !!gl;
  try {
    const cv = document.createElement('canvas');
    const ctx = cv.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!ctx) { dead = true; return false; }
    const r = new WebGLRenderer({ canvas: cv, context: ctx, alpha: true, antialias: true });
    r.debug.checkShaderErrors = DEV; // проверка останавливает поток на время сборки шейдера
    r.toneMapping = NeutralToneMapping;
    r.toneMappingExposure = 1;
    r.setScissorTest(true);
    cv.addEventListener('webglcontextlost', () => { if (gl?.cv === cv) onLost(); });
    gl = { r, cv, warm: new Map() };
    return true;
  } catch {
    dead = true;
    return false;
  }
}

function close(kill) {
  if (!gl) return;
  const { r } = gl, { hero, medal } = stages;
  gl = null;
  cancelAnimationFrame(raf); raf = 0;
  for (const s of [hero, medal]) s?.scene.traverse(o => {
    o.geometry?.dispose();
    o.skeleton?.dispose();
    for (const m of [o.material].flat()) if (m) {
      m.map?.dispose();
      m.dispose();
    }
  });
  for (const t of medal?.tex.values() || []) t.map?.dispose();
  medal?.blank.dispose();
  r.dispose();
  if (kill) r.forceContextLoss();
}

// Потерянный контекст не ждём, а открываем новый; на 2D-холстах тем временем остаётся последний кадр.
function onLost() {
  close(false);
  if (performance.now() - lostAt > 60000) lost = 0;
  lostAt = performance.now();
  revive();
}

function revive() {
  clearTimeout(retry);
  if (++lost > 6) return;
  retry = setTimeout(async () => {
    if (gl || !items.size) return;
    if (!open()) { dead = false; revive(); return; }
    for (const it of items) { it.dirty = true; await prepare(it); }
    wake();
  }, 250 * lost);
}

const stage = async kind => stages[kind] ||= kind === 'medal' ? new MedalStage() : new HeroStage(await loadRig());

// Шейдеры собираем заранее и асинхронно, чтобы первый кадр не подвешивал страницу.
async function prepare(it) {
  const s = await stage(it.kind), g = gl;
  if (!g || it.gone) return;
  if (!g.warm.has(it.kind)) {
    const hidden = [];
    s.scene.traverse(o => { if (!o.visible) { hidden.push(o); o.visible = true; } });
    g.warm.set(it.kind, Promise.race([g.r.compileAsync(s.scene, s.cam), new Promise(ok => setTimeout(ok, 4000))]).catch(() => {}));
    for (const o of hidden) o.visible = false;
  }
  await g.warm.get(it.kind);
  if (it.kind === 'medal') it.image();
  it.ready = true;
}

// ---------- расписание кадров ----------

const LEVELS = [[2, 60], [1.6, 60], [1.3, 40], [1, 30]]; // предел dpr и кадров в секунду
const still = () => (calm ||= matchMedia('(prefers-reduced-motion: reduce)')).matches;
const wake = () => { if (!raf && gl && items.size && !document.hidden) { prev = 0; raf = requestAnimationFrame(tick); } };

function tick(now) {
  raf = 0;
  if (!gl || document.hidden) return;
  const gapMs = prev ? now - prev : 16;
  prev = now;
  const quiet = still(), live = [];
  let small = 0, needW = 1, needH = 1;
  const dpr = Math.min(devicePixelRatio || 1, LEVELS[level][0]);
  for (const it of items) {
    if (!it.w || !it.h) continue;
    it.W = Math.max(1, Math.round(it.w * dpr)); it.H = Math.max(1, Math.round(it.h * dpr));
    needW = Math.max(needW, it.W); needH = Math.max(needH, it.H);
    if (!it.seen || !it.ready || !it.cv.isConnected) continue;
    if (!it.dirty && (quiet || !it.moving)) continue;
    if (it.kind === 'medal' && !stages.medal.ready(it.state.url)) continue; // картинка разбудит сама
    live.push(it);
    it.big = it.h >= 200 && it.w >= 120;
    if (!it.big) small++;
  }
  if (!live.length) return;
  raf = requestAnimationFrame(tick);

  // Если устройство не тянет, снижаем чёткость и частоту. Пороги растут: 30 к/с в режиме экономии батареи — ещё не повод мельчить
  if (!quiet && gapMs < 400) frameMs += (gapMs - frameMs) * .06;
  if (frameMs > [30, 40, 52][level] && now - levelAt > 1500) { level++; levelAt = now; frameMs = 18; }
  if (frameMs < 17.4 && level && !raised && now - levelAt > 8000) { level--; levelAt = now; raised = true; }

  if (globalThis.ZHOL3D_HOLD) return; // соседняя игра греет видеокарту: копирование холста ждало бы её целую секунду
  const { r, cv } = gl;
  if (cv.width !== needW || cv.height !== needH) r.setSize(needW, needH, false);

  const fps = LEVELS[level][1], slow = Math.min(30, small > 4 ? 24 : 30, fps);
  for (const it of live) {
    const step = 1000 / (it.big || it.busy ? fps : slow);
    it.late = it.dirty ? 1e6 + (now - it.at) : (now - it.at + (it.big ? 5 : 0)) / step;
  }
  live.sort((a, b) => b.late - a.late);
  let budget = 2.01;
  for (const it of live) {
    if (it.late < .9) break;
    const cost = it.big ? 1 : .32;
    if (cost > budget) continue;
    budget -= cost;
    try { paint(it, now, quiet); } catch (e) {
      // Один сломанный холст не должен останавливать остальные
      if (++it.bad > 2) { it.ready = false; it.finish(false); }
      it.at = now;
    }
    if (!gl) return;
  }
}

function paint(it, now, quiet) {
  const { r, cv } = gl, { W, H } = it;
  const dt = it.at ? Math.min(.1, (now - it.at) / 1000) : 0;
  it.at = now;
  it.dirty = false;
  const s = stages[it.kind];
  it.state.step(dt, s.rig, quiet);
  r.setViewport(0, 0, W, H);
  r.setScissor(0, 0, W, H);
  s.draw(r, it.state, W / H, Math.min(W, H));
  if (r.getContext().isContextLost()) return;
  if (it.cv.width !== W || it.cv.height !== H) { it.cv.width = W; it.cv.height = H; }
  it.ctx.clearRect(0, 0, W, H);
  it.ctx.drawImage(cv, 0, cv.height - H, W, H, 0, 0, W, H);
  if (!it.first) {
    it.first = true;
    it.state.shown = true;
    it.cv.style.opacity = 1;
    it.el.dataset.zhol3d = 'on';
    it.finish(true);
  }
}

// ---------- холст на странице ----------

function watch() {
  if (io) return;
  io = new IntersectionObserver(es => {
    for (const e of es) { const it = e.target._z; if (it) { it.seen = e.isIntersecting; if (it.seen) it.dirty = true; } }
    wake();
  }, { rootMargin: '60px' });
  ro = new ResizeObserver(es => { for (const e of es) e.target._z?.measure(); wake(); });
  const all = () => { for (const it of items) it.dirty = true; wake(); };
  document.addEventListener('visibilitychange', all);
  addEventListener('pageshow', all);
  addEventListener('resize', all);
  still();
  calm.addEventListener?.('change', all);
}

function mount(kind, el, state) {
  let finish;
  const ready = new Promise(ok => finish = ok);
  const none = { set() {}, destroy() {}, ready };
  if (!el || dead) { finish(false); return none; }

  const cv = document.createElement('canvas');
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;opacity:0;' + (matchMedia('(prefers-reduced-motion: reduce)').matches ? '' : 'transition:opacity .25s;')
    + '-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;';
  const it = {
    kind, el, cv, state, ctx: cv.getContext('2d'), finish,
    w: 0, h: 0, at: 0, bad: 0, dirty: true, seen: false, ready: false,
    get moving() { return kind === 'hero' || state.moving; },
    get busy() { return state.held || state.pop < 1 || Math.abs(state.vel) > .05; },
    measure() {
      const w = cv.clientWidth, h = cv.clientHeight;
      // Пустой блок без высоты: задаём пропорцию сами, иначе герой был бы невидим
      if (w && !h && !it.ratio) { it.ratio = true; el.style.aspectRatio = kind === 'hero' ? '3/4' : '1'; }
      if (w !== it.w || h !== it.h) { it.w = w; it.h = h; it.dirty = true; }
    },
    image() {
      if (it.url === state.url || !stages.medal) return;
      it.free?.();
      it.url = state.url;
      it.free = state.url ? stages.medal.take(state.url, () => { it.dirty = true; wake(); }) : null;
    },
    pointer() {
      cv.style.pointerEvents = state.drag ? 'auto' : 'none';
      cv.style.touchAction = 'pan-y';
      cv.style.cursor = state.drag ? 'grab' : '';
    },
  };
  cv._z = it;
  const pos = getComputedStyle(el).position === 'static';
  if (pos) el.style.position = 'relative';
  el.appendChild(cv);
  it.pointer();
  if (kind === 'hero') bindDrag(cv, state, () => { it.dirty = true; wake(); });

  items.add(it);
  clearTimeout(idleTimer);
  watch();
  io.observe(cv);
  ro.observe(cv);
  it.measure();

  // Разметка страницы важнее: WebGL открываем уже после текущей задачи
  Promise.resolve().then(async () => {
    if (it.gone) return;
    if (!open()) { drop(); return; }
    await prepare(it);
    wake();
  }).catch(() => drop());

  const drop = () => { handle.destroy(); };
  const handle = {
    ready,
    set(o) {
      if (it.gone || !o) return;
      state.set(o);
      if (kind === 'medal') it.image(); else it.pointer();
      it.dirty = true;
      wake();
    },
    destroy() {
      if (it.gone) return;
      it.gone = true;
      items.delete(it);
      io.unobserve(cv);
      ro.unobserve(cv);
      it.free?.();
      cv._z = null;
      cv.remove();
      cv.width = cv.height = 0; // Safari держит память холста до сборки мусора
      if (pos) el.style.position = '';
      if (it.ratio) el.style.aspectRatio = '';
      if (!el.querySelector(':scope > canvas')) delete el.dataset.zhol3d;
      finish(false);
      // Никого не осталось: чуть ждём (StrictMode сразу монтирует снова) и отдаём видеопамять
      if (!items.size) { clearTimeout(idleTimer); idleTimer = setTimeout(() => { if (!items.size) { close(true); lost = level = 0; raised = false; } }, 8000); }
    },
  };
  return handle;
}

export const hero = (el, o) => mount('hero', el, new HeroState(o || {}));
export const medal = (el, o) => mount('medal', el, new MedalState(o || {}));

// ready ленивый: сам импорт ничего не создаёт, WebGL проверяется при первом then/await.
let probe;
class Lazy extends Promise {
  static get [Symbol.species]() { return Promise; }
  then(a, b) { return (probe ||= check()).then(a, b); }
}
async function check() {
  try {
    if (typeof document === 'undefined' || !open()) return false;
    await stage('hero');
    return true;
  } catch { return false; }
}
export const ready = new Lazy(() => {});

// Для проверок: счётчики видеопамяти и расписания
export const _info = () => ({
  items: items.size, level, frameMs, running: !!raf, lost, dead,
  memory: gl && { ...gl.r.info.memory }, programs: gl?.r.info.programs.length, tex: stages.medal?.tex.size, render: gl && { ...gl.r.info.render },
  context: gl?.r.getContext(),
});
