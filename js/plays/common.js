// 遊びの場面で共通に使う小道具
import { V, W, shelf, spr, mip, rect, canvas, rnd, TAU, clamp, lerp, ease, sp, spring } from '../stage.js';
import { paperText, ink, width, stamp, card } from '../text.js';

/** 背景は下にそろえる（どの大きさの画面でも、足もとが切れないように） */
export const bg = (g, n, a = 1, s = 1, cy = 340) => { const y = V.h - 880; if (s === 1) return spr(g, n, 0, y, 1, 0, 1, 1, a); g.save(); g.translate(196.5, y + cy); g.scale(s, s); g.translate(-196.5, -cy); spr(g, n, 0, 0, 1, 0, 1, 1, a); g.restore(); };
export const FONT = '"Hiragino Maru Gothic ProN","Hiragino Sans","BIZ UDPGothic",sans-serif';
/** 大人が読む文（漢字まじり） */
export function txt(g, s, x, y, size, o = {}) { g.save(); g.font = `${o.w || 600} ${size}px ${FONT}`; g.textAlign = o.align || 'center'; g.textBaseline = 'middle'; g.fillStyle = o.color || '#33262A'; if (o.a != null) g.globalAlpha *= o.a; g.fillText(s, x, y, o.max || W - 24); g.restore(); }
/** 紙の札に書いた、かなの文字 */
export function plate(g, s, x, y, size, o = {}) {
  const w = o.width || width(s, size) + size * 1.5, h = size * 1.75, c = o.bg || '#FBF3E2';
  g.save(); g.translate(x, y); if (o.rot) g.rotate(o.rot); if (o.s) g.scale(o.s, o.s); if (o.a != null) g.globalAlpha *= o.a;
  stamp(g, ['pl', s, size, w | 0, c, o.color].join(), -w / 2 - 8, -h / 2 - 8, w + 20, h + 22, q => { card(q, -w / 2, -h / 2, w, h, size * .5, c); ink(q, s, 0, 0, size, { w: .13, color: o.color }); }); g.restore();
}
/** 地面に立てた、文字の立て札 */
export function sign(g, s, x, y, size, color, o = {}) {
  const w = size * 1.42, h = size * 1.36, up = size * .62, c = o.bg || '#FBF3E2';
  g.save(); g.translate(x, y); g.rotate(o.rot || 0); g.scale(o.s || 1, o.s || 1);
  stamp(g, ['sg', s, size, color, c].join(), -w / 2 - 8, -up - h - 8, w + 20, up + h + 14, q => {
    card(q, -size * .075, -up - 4, size * .15, up + 4, 2, '#A8703F', 3); card(q, -w / 2, -up - h, w, h, size * .26, c);
    q.strokeStyle = color; q.globalAlpha = .9; q.lineWidth = size * .06; q.beginPath(); q.roundRect(-w / 2 + size * .1, -up - h + size * .1, w - size * .2, h - size * .2, size * .18); q.stroke(); q.globalAlpha = 1;
    ink(q, s, 0, -up - h / 2, size, { w: .14, color });
  }); g.restore();
}
/** 足もとの位置で立たせる */
export const stand = (a, x, footY) => { a.x = x; a.y = footY - 226 * a.s; return a; };
export const PENTA = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84];

/** 紙ふぶき・浮かぶ文字・波紋 */
export class Fx {
  constructor() { this.p = []; }
  confetti(x, y, n = 18, v = 1) { for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + rnd(-1.25, 1.25), q = rnd(150, 420) * v; this.p.push({ k: 'c', n: 'ui/conf' + Math.floor(rnd(8)), x: x + Math.cos(a) * 58, y: y + Math.sin(a) * 58, vx: Math.cos(a) * q, vy: Math.sin(a) * q, s: rnd(.62, 1.1), r: rnd(TAU), w: rnd(-4, 4), f: rnd(TAU), fw: rnd(5, 11), t: 0, life: rnd(1.9, 3), sw: rnd(20, 46) }); } return this; }
  /** 上からひらひら降る。大きな達成のとき */
  rain(n = 26) { for (let i = 0; i < n; i++) this.p.push({ k: 'c', n: 'ui/conf' + Math.floor(rnd(8)), x: rnd(W), y: rnd(-220, -20), vx: 0, vy: 90, s: rnd(.7, 1.2), r: rnd(TAU), w: rnd(-3, 3), f: rnd(TAU), fw: rnd(4, 9), t: 0, life: 6.5, sw: rnd(20, 46) }); return this; }
  kana(s, x, y, size = 40, color = '#E2483D', o = {}) { this.p.push({ k: 't', s, x, y, size, color, vx: rnd(-14, 14), vy: -78, t: 0, life: 2.1, r: rnd(-.25, .25), sw: rnd(8, 18), f: rnd(TAU), ...o }); return this; }
  ring(x, y, r = 60, color = '#FFFDF4', o = {}) { this.p.push({ k: 'r', x, y, r, color, t: 0, life: .7, w: 5, sy: 1, f: rnd(TAU), ...o }); return this; }
  add(o) { this.p.push({ t: 0, life: 1, ...o }); return this; }
  update(dt) {
    for (const p of this.p) {
      p.t += dt;
      if (p.k === 'c') { const d = Math.exp(-dt * 2.1); p.vx *= d; p.vy = p.vy * d + 250 * dt; p.vy = Math.min(p.vy, 150); p.f += p.fw * dt; p.r += p.w * dt; p.x += (p.vx + Math.sin(p.f * .5) * p.sw) * dt; p.y += p.vy * dt; if (p.y > V.h + 30) p.t = p.life; }
      if (p.k === 't') { p.x += p.vx * dt; p.y += p.vy * dt; p.vy *= Math.exp(-dt * .5); if (p.grow) p.vx *= Math.exp(-dt * 1.3); }
      if (p.k === 'f') p.step?.(p, dt);
    }
    this.p = this.p.filter(p => p.t < p.life);
  }
  draw(g) {
    for (const p of this.p) {
      const q = p.t / p.life, a = clamp((1 - q) * 4);
      if (p.k === 'c') spr(g, p.n, p.x, p.y, p.s * clamp(p.t * 9, .2, 1), p.r, Math.cos(p.f) || .02, 1, a);
      else if (p.k === 't' && p.card) { const q = clamp(p.t * 4); g.save(); g.globalAlpha *= a; g.translate(p.x + Math.sin(p.t * 2.6 + p.f) * p.sw, p.y); g.rotate(p.r + Math.sin(p.t * 2 + p.f) * .08); g.scale(p.size / 72 * ease.back(q), p.size / 72 * ease.back(q)); plaque(p.s, p.color)(g); g.restore(); }
      else if (p.k === 't') paperText(g, p.s, p.x + Math.sin(p.t * 2.6 + p.f) * p.sw, p.y, p.size, p.color, { rim: .13, rot: p.r + Math.sin(p.t * 2 + p.f) * .12, scale: p.grow ? .25 + .75 * ease.out(clamp(p.t / p.grow)) : ease.back(clamp(p.t * 4)), alpha: a });
      else if (p.k === 'r') { const R = p.r * ease.out(q); g.save(); g.globalAlpha *= (1 - q) * .85; hoop(g, p.x, p.y, R, R * p.sy, p.w * (1 - q * .7), p.color, p.f); g.restore(); }
      else if (p.k === 'f') p.draw(g, p, q);
    }
  }
}
/** 切り紙の輪。手で切ったように、少しゆがませる */
function hoop(g, x, y, rx, ry, w, c, f) {
  for (const [d, col, v] of [[1, 'rgba(52,24,44,.26)', w + 1], [0, c, w]]) { g.strokeStyle = col; g.lineWidth = v; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < 48; i++) { const t = i / 48 * TAU, q = 1 + Math.sin(t * 5 + f) * .018 + Math.sin(t * 8 - f * 2) * .012; g.lineTo(x + d + Math.cos(t) * rx * q, y + d * 2.2 + Math.sin(t) * ry * q); } g.closePath(); g.stroke(); }
}
/** 紙の丸。進みの点などに */
export function dot(g, x, y, r, c, a = 1) { g.save(); g.globalAlpha *= a; g.translate(x, y); g.scale(r / 8, r / 8); stamp(g, 'dot' + c, -13, -13, 28, 29, q => card(q, -8, -8, 16, 16, 8, c, 3)); g.restore(); }
/** お手本の指。(x, y) を軽くたたく */
export function pointer(g, x, y, t, o = {}) {
  const b = t % 1.5, d = b < .3 ? ease.io(b / .3) : b < .45 ? 1 : 1 - ease.io(clamp((b - .45) / .4)), s = o.s || .62, up = (1 - d) * 26;
  if (b > .28 && b < .8) { const q = (b - .28) / .52; g.save(); g.globalAlpha *= (1 - q) * .9 * (o.a ?? 1); hoop(g, x, y, 10 + 34 * ease.out(q), 10 + 34 * ease.out(q), 4, '#FFFDF4', 1); g.restore(); }
  if (o.down) spr(g, 'pnd/handD', x + 4 * s + up * .3, y - 54 * s - up, s * (1 + (1 - d) * .06), 0, 1, 1, o.a ?? 1);
  else spr(g, 'pnd/hand1', x + 24 * s + up * .5, y + 60 * s + up, s * (1 + (1 - d) * .06), .1, 1, 1, o.a ?? 1);
}
/** 動物が両手で持つ、文字の札。人形の座標（おなかのまん中）で描く */
export const plaque = (s, color) => g => stamp(g, 'plq' + s + color, -66, -60, 136, 130, q => {
  card(q, -55, -48, 110, 96, 16, '#FFFBF0', 8); q.strokeStyle = color; q.lineWidth = 5; q.beginPath(); q.roundRect(-46, -39.5, 92, 78, 10); q.stroke();
  if (s === '10') { ink(q, '1', -24, -.5, 66, { w: .155, color }); ink(q, '0', 9.5, -.5, 66, { w: .155, color }); } else ink(q, s, 0, -.5, 72, { w: .15, color });   // 1 は細いので、ふつうに並べると右に寄る
});
/** 触られていない時間をはかる。一定時間たつとお手本を見せる */
export class Idle { constructor(wait = 6) { this.t = 0; this.wait = wait; } touch() { this.t = 0; } update(dt) { this.t += dt; return this.t > this.wait; } }

const bl = shelf(3e6);
/** 絵の具のかたまり。灰色で描いた絵を、好きな色 [0〜1] に染める。つやは白いまま残す */
export function blob(g, rgb, x, y, s = 1, r = 0, sx = 1, sy = 1) {
  const key = rgb.map(v => Math.round(v * 255)).join(); let c = bl.get(key);
  if (!c) {
    const im = mip('pnt/blob', 1.1); if (!im) return; c = canvas(im.width, im.height); const q = c.getContext('2d', { willReadFrequently: true }); q.drawImage(im, 0, 0);
    const D = q.getImageData(0, 0, c.width, c.height), p = D.data, L = []; for (let i = 0; i < p.length; i += 28) if (p[i + 3] > 250) L.push(p[i + 1]); const G = L.sort((a, b) => a - b)[L.length >> 1] || 150;
    for (let i = 0; i < p.length; i += 4) { if (p[i + 3] < 3 || p[i + 3] < 236 && p[i + 1] < 90) continue; const k = p[i + 1] / G; for (let j = 0; j < 3; j++) p[i + j] = 255 * (k <= 1.06 ? rgb[j] * k : rgb[j] * 1.06 + (1 - rgb[j]) * Math.min(1, (k - 1.06) * 1.7)); }
    q.putImageData(D, 0, 0); bl.set(key, c);
  }
  const R = rect('pnt/blob'); g.save(); g.translate(x, y); if (r) g.rotate(r); g.scale(s * sx, s * sy); g.drawImage(c, R[0], R[1], R[2], R[3]); g.restore();
}
const fm = shelf(9e6);
/** 額ぶち。中の大きさ w×h に合わせて、角はそのまま、辺だけ伸ばす */
export function frame(g, x, y, w, h, s = 1) {
  const R = rect('gal/frame'), im = mip('gal/frame', s); if (!im) return; const key = [w, h, s, V.k].map(v => v.toFixed(2)).join(); let c = fm.get(key);
  const x0 = -w / 2 + (R[0] + 82) * s, y0 = -h / 2 + (R[1] + 110) * s, x3 = w / 2 + (R[0] + R[2] - 82) * s, y3 = h / 2 + (R[1] + R[3] - 110) * s;
  if (!c) {
    const K = V.k, k = im.width / R[2], P = v => Math.round(v * K); c = canvas((x3 - x0) * K, (y3 - y0) * K); const q = c.getContext('2d'); q.imageSmoothingQuality = 'high';
    const X = [0, -58 - R[0], 58 - R[0], R[2]], Y = [0, -86 - R[1], 86 - R[1], R[3]], dx = [0, P(-w / 2 + 24 * s - x0), P(w / 2 - 24 * s - x0), c.width], dy = [0, P(-h / 2 + 24 * s - y0), P(h / 2 - 24 * s - y0), c.height];
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) if (i !== 1 || j !== 1) q.drawImage(im, X[i] * k, Y[j] * k, (X[i + 1] - X[i]) * k, (Y[j + 1] - Y[j]) * k, dx[i], dy[j], dx[i + 1] - dx[i], dy[j + 1] - dy[j]);
    fm.set(key, c);
  }
  g.drawImage(c, x + x0, y + y0, x3 - x0, y3 - y0);
}
