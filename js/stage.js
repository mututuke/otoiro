// 画面・指の入力・絵の読み込み。座標はすべて「幅 393」のデザイン単位
import { RECT } from './sprites.js';

export const W = 393;
export const V = { h: 852, k: 3, top: 0, bot: 0, u: 1, rot: 0 };
export const Q = new URLSearchParams(location.search);
export const $ = s => document.querySelector(s);
const root = $('#root'), cv = $('#c');
export const g = cv.getContext('2d', { alpha: false });

// ---- 大きさ。iPhone を横にしても絵は回さない（子どもが持つと何度も回るため）
let cx = 0, cy = 0;
function insets() {
  const t = Q.get('safe');
  if (t) { const [a, b] = t.split(',').map(Number); return [a, 0, b, 0]; }
  const p = getComputedStyle($('#safe'));
  return [p.paddingTop, p.paddingRight, p.paddingBottom, p.paddingLeft].map(parseFloat);
}
const resizers = new Set(); let was = '';
export const onResize = f => (resizers.add(f), () => resizers.delete(f));
export function layout() {
  const vw = innerWidth, vh = innerHeight;
  const phone = matchMedia('(pointer:coarse)').matches && Math.min(vw, vh) < 600;
  const land = phone && vw > vh;
  const ang = ((screen.orientation?.angle ?? window.orientation ?? 90) + 360) % 360;
  V.rot = land ? (ang === 270 ? 90 : -90) : 0;
  const rw = land ? vh : vw, rh = land ? vw : vh;
  const s = insets();
  const [t, b] = !land ? [s[0], s[2]] : V.rot < 0 ? [s[3], s[1]] : [s[1], s[3]];
  V.u = Math.min(rw / W, rh / 660);
  V.h = Math.min(rh / V.u, 880);
  V.top = Math.max(12, t / V.u); V.bot = b / V.u;
  cx = vw / 2; cy = vh / 2;
  const w = W * V.u, h = V.h * V.u;
  root.style.cssText = `width:${w}px;height:${h}px;left:${(vw - w) / 2}px;top:${(vh - h) / 2}px;transform:rotate(${V.rot}deg);--u:${V.u}px;--top:${V.top}`;
  const dpr = Math.min(3, window.devicePixelRatio || 1), id = [w, h, dpr, V.top, V.bot, V.rot].join();
  if (id === was) return; was = id;
  V.k = V.u * dpr;
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  resizers.forEach(f => f());
}

// ---- 指
export const fingers = new Map();
let handler = null;
export const setHandler = h => { handler = h; };
const at = e => {
  let x = e.clientX - cx, y = e.clientY - cy;
  if (V.rot) [x, y] = V.rot < 0 ? [-y, x] : [y, -x];
  return [x / V.u + W / 2, y / V.u + V.h / 2];
};
cv.addEventListener('pointerdown', e => {
  e.preventDefault();
  try { cv.setPointerCapture(e.pointerId); } catch { }
  const [x, y] = at(e), p = { id: e.pointerId, x, y, sx: x, sy: y, px: x, py: y, t: performance.now(), last: time(), dist: 0, d: {} };
  fingers.set(p.id, p);
  handler?.down?.(p);
});
cv.addEventListener('pointermove', e => {
  const p = fingers.get(e.pointerId);
  if (!p) return; p.last = time();
  for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
    [p.px, p.py] = [p.x, p.y];
    [p.x, p.y] = at(q);
    p.dist += Math.hypot(p.x - p.px, p.y - p.py);
    handler?.move?.(p);
  }
});
const end = e => {
  const p = fingers.get(e.pointerId);
  if (!p) return;
  fingers.delete(p.id);
  p.cancel = e.type !== 'pointerup'; p.ms = performance.now() - p.t;
  p.tap = !p.cancel && p.dist < 14 && p.ms < 700;
  handler?.up?.(p);
};
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(n, end);
// 裏に回ると、指を離した知らせが届かないことがある
document.addEventListener('visibilitychange', () => { if (document.hidden) for (const p of [...fingers.values()]) end({ pointerId: p.id, type: 'pointercancel' }); });
for (const n of ['touchstart', 'touchmove', 'gesturestart', 'dblclick', 'contextmenu', 'selectstart']) document.addEventListener(n, e => { if (!e.target.closest?.('.scroll,input,textarea,select,button,a')) e.preventDefault(); }, { passive: false });

// ---- 絵
const cache = new Map();
/** 読みこみの進みぐあい */
export const prog = { n: 0, all: 0 };
const later = ms => new Promise(r => setTimeout(r, ms));
/** 電波がとぎれた時は、少し待ってやり直す */
export async function retry(f) { for (let i = 0; ; i++) { try { return await f(i); } catch (e) { if (i > (navigator.onLine ? 2 : 0)) throw e; await later(350 * 3 ** i); } } }
/** 作った絵をとっておく棚。合計が上限（画素の数）をこえたら、長く使っていない物から手放す。iPhone は canvas の合計に上限がある */
class Shelf {
  constructor(max) { this.max = max; this.m = new Map(); this.sum = 0; }
  get(k) { const c = this.m.get(k); if (c) { this.m.delete(k); this.m.set(k, c); } return c; }
  set(k, c) { this.m.set(k, c); this.sum += c.width * c.height; while (this.sum > this.max && this.m.size > 1) { const [q, o] = this.m.entries().next().value; this.m.delete(q); this.sum -= o.width * o.height; o.width = o.height = 0; } return c; }
  clear() { for (const o of this.m.values()) o.width = o.height = 0; this.m.clear(); this.sum = 0; }
}
const shelves = [];
export const shelf = max => { const s = new Shelf(max); shelves.push(s); return s; };
const ppu = (n, im) => im.width / RECT[n][2];
export function load(names) {
  return Promise.all(names.map(n => {
    let c = cache.get(n);
    if (!c) {
      c = { n, p: null, im: null, mips: [] };
      prog.all++; c.p = retry(async () => { const r = await fetch(`./img/${n}.webp`); if (!r.ok) throw new Error(n); return createImageBitmap(await r.blob()); }).then(im => { prog.n++; c.im = im; c.k = ppu(n, im); c.mips = [im]; }).catch(e => { cache.delete(n); throw e; });
      cache.set(n, c);
    }
    return c.p;
  }));
}
export const has = n => !!cache.get(n)?.im;
/** いまの場面で使わない絵を捨てる。canvas のメモリに上限があるため */
export function keep(names) { const s = new Set(names); for (const [n, c] of cache) if (!s.has(n) && c.im) { c.mips.forEach(m => m.close ? m.close() : (m.width = 0)); cache.delete(n); } shelves.forEach(q => q.clear()); }
/** 名ざしの絵だけを捨てる（同じ場面の中で、次の絵に入れかえる時） */
export function drop(names) { for (const n of names) { const c = cache.get(n); if (!c?.im) continue; c.mips.forEach(m => m.close ? m.close() : (m.width = 0)); cache.delete(n); } }
export const names = pre => Object.keys(RECT).filter(n => n.startsWith(pre));
/** 小さく描くときは、半分ずつ縮めた絵を使う（ちらつき防止） */
export function mip(n, scale) {
  const c = cache.get(n);
  if (!c?.im) return null;
  let i = 0, r = scale * V.k / c.k;
  while (r < .55 && i < 4) {
    i++; r *= 2;
    if (!c.mips[i]) {
      const a = c.mips[i - 1], m = document.createElement('canvas');
      m.width = Math.max(1, a.width >> 1); m.height = Math.max(1, a.height >> 1);
      const x = m.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(a, 0, 0, m.width, m.height);
      c.mips[i] = m;
    }
  }
  return c.mips[i];
}
export function spr(c, n, x = 0, y = 0, s = 1, r = 0, sx = 1, sy = 1, a = 1) {
  const R = RECT[n], im = mip(n, s * Math.max(Math.abs(sx), Math.abs(sy)));
  if (!im) return;
  c.save();
  c.translate(x, y);
  if (r) c.rotate(r);
  c.scale(s * sx, s * sy);
  if (a < 1) c.globalAlpha *= a;
  c.drawImage(im, R[0], R[1], R[2], R[3]);
  c.restore();
}
export const rect = n => RECT[n];
export function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }

let sm = null;
/** 切り紙の形から、ふちのやわらかい影の絵を作る。小さく縮めた形を、1目ずつずらして9枚重ねる。引きのばしても、ふちに段が出ない */
export function soften(src, to, color) {
  const w = to.width, h = to.height; if (!sm || sm.width < w || sm.height < h) sm = canvas(Math.max(w, sm?.width || 0), Math.max(h, sm?.height || 0));
  const a = sm.getContext('2d'), b = to.getContext('2d'); a.globalCompositeOperation = 'copy'; a.imageSmoothingQuality = 'high'; a.drawImage(src, 0, 0, w, h);
  b.globalCompositeOperation = 'source-over'; b.clearRect(0, 0, w, h); b.globalCompositeOperation = 'lighter';
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { b.globalAlpha = (2 - Math.abs(i)) * (2 - Math.abs(j)) / 16; b.drawImage(sm, 0, 0, w, h, i * 1.3, j * 1.3, w, h); }
  b.globalAlpha = 1; b.globalCompositeOperation = 'source-in'; b.fillStyle = color; b.fillRect(0, 0, w, h);
}

// ---- 数の道具
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const TAU = Math.PI * 2;
export const ease = {
  io: t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, out: t => 1 - (1 - t) ** 3, in: t => t * t * t, sine: t => .5 - .5 * Math.cos(Math.PI * t),
  back: t => { const c = 1.70158; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; }, lin: t => t,
};
/** ばね。v={x,v} を目標へ動かす。hz=速さ、z=1 で行きすぎなし */
export function spring(s, to, hz, z, dt) {
  const w = TAU * hz, n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
  for (let i = 0; i < n; i++) { s.v += (w * w * (to - s.x) - 2 * z * w * s.v) * h; s.x += s.v * h; }
  return s.x;
}
export const sp = (x = 0) => ({ x, v: 0 });
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];
export function shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
/** なめらかな乱れ（風など） */
export const wob = (t, s = 0) => Math.sin(t * 1.13 + s * 5.1) * .5 + Math.sin(t * .71 + s * 2.3) * .32 + Math.sin(t * 2.17 + s * 8.7) * .18;

// ---- 台本。yield 秒 / yield () => 条件 / yield* tween(...)
export class Co {
  constructor() { this.l = []; }
  run(gen) { const s = { it: gen, w: 0 }; this.l.push(s); return s; }
  stop(s) { if (s) s.dead = true; }
  clear() { this.l.forEach(s => s.dead = true); this.l = []; }
  update(dt) {
    for (const s of [...this.l]) {
      let left = dt;
      for (let guard = 0; guard < 50 && !s.dead; guard++) {
        if (typeof s.w === 'function') { if (!s.w()) break; s.w = 0; }
        if (s.w > left) { s.w -= left; break; }
        left -= s.w;
        const r = s.it.next(left);
        if (r.done) { s.dead = true; break; }
        s.w = r.value ?? 0;
        if (s.w === 'frame') { s.w = 0; break; }
      }
    }
    this.l = this.l.filter(s => !s.dead);
  }
}
export function* tween(dur, f, e = ease.io) { let t = 0, last = T; f(0); while (t < dur) { yield 'frame'; t += T - last; last = T; f(e(Math.min(1, t / dur))); } }

// ---- くり返し
let T = 0, prev = 0, tickers = [];
export const time = () => T;
export const setTick = (...f) => { tickers = f; };
export function step(dt) { T += dt; for (const f of tickers) f(dt); }
export const manual = Q.has('manual');
export function start() {
  layout();
  addEventListener('resize', layout);
  // iPhone は、向きを変えた直後や、表に戻った直後に、まちがった高さを返すことがある
  const again = () => { setTimeout(layout, 250); setTimeout(layout, 1000); };
  addEventListener('orientationchange', again); addEventListener('pageshow', again); document.addEventListener('visibilitychange', () => { if (!document.hidden) again(); }); document.addEventListener('focusout', again);
  if (manual) { window.__step = (ms, n = 1) => { for (let i = 0; i < n; i++) step(ms / 1000); }; return; }
  const f = t => { requestAnimationFrame(f); const dt = Math.min(.05, (t - prev) / 1000 || 0); prev = t; if (dt > 0 && !document.hidden) step(dt); };
  requestAnimationFrame(f);
}
