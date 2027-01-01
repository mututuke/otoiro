// しずかな もり。じっとしていると、森のほうから近づいてくる。来た動物の数だけ、曲の楽器が増えていく
import { V, W, spr, rect, mip, names, canvas, clamp, lerp, ease, rnd, pick, shuffle, sp, spring, Co, TAU, wob, tween, shelf, fingers } from '../stage.js';
import { fx, say, note, Song, talkLeft } from '../sound.js';
import { app } from '../app.js';
import { memo, remember } from '../store.js';
import { Level } from '../level.js';
import { card } from '../text.js';
import { Fx, pointer } from './common.js';
import { glow, tell, Palm, rgb, hex } from './lib_b.js';

const PEN = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84, 86, 88, 91];
/** 動物。hd: 頭の場所、ey: 目の [左右, 高さ, 大きさ]、at: すわる場所、part: その子の楽器とふし（小節ごと） */
const KIND = {
  usagi: { hd: [13, -70], ey: [13, -3, 4.4], s: 1, at: [0, 1, 2], h: 134, part: [[[0, 'mbox', 72, .5, .5], [.5, 'mbox', 76, .5, .4], [1, 'mbox', 79, 1, .5], [2.5, 'mbox', 76, .5, .4], [3, 'mbox', 79, 1, .4]], [[0, 'mbox', 81, 1, .5], [1, 'mbox', 79, .5, .4], [1.5, 'mbox', 76, 1, .4]], [[0, 'mbox', 69, .5, .5], [.5, 'mbox', 72, .5, .4], [1, 'mbox', 77, 1, .5], [2.5, 'mbox', 72, .5, .4], [3, 'mbox', 77, 1, .4]], [[0, 'mbox', 79, 1, .5], [1, 'mbox', 74, .5, .4], [1.5, 'mbox', 71, 1, .4]]] },
  risu: { tail: [-10, -8], hd: [6, -60], ey: [11, -4, 4], s: 1, at: [1, 0, 3], h: 92, part: [[[.5, 'mari', 84, .25, .4], [.75, 'mari', 81, .25, .3], [1, 'mari', 79, .5, .4], [2.5, 'mari', 84, .25, .4], [2.75, 'mari', 81, .25, .3], [3, 'mari', 79, .5, .4]], [[.5, 'mari', 84, .25, .4], [.75, 'mari', 81, .25, .3], [1, 'mari', 76, .5, .4]], [[.5, 'mari', 84, .25, .4], [.75, 'mari', 81, .25, .3], [1, 'mari', 77, .5, .4], [2.5, 'mari', 84, .25, .4], [2.75, 'mari', 81, .25, .3], [3, 'mari', 77, .5, .4]], [[.5, 'mari', 83, .25, .4], [.75, 'mari', 79, .25, .3], [1, 'mari', 74, .5, .4]]] },
  harinezumi: { b: 'hari', hd: null, ey: [30, -19, 3.4], s: 1.12, at: [0, 1, 2], h: 60, part: [[[1, 'piano', 64, .5, .34], [3, 'piano', 67, .5, .34]], [[1, 'piano', 64, .5, .34], [3, 'piano', 69, .5, .34]], [[1, 'piano', 65, .5, .34], [3, 'piano', 69, .5, .34]], [[1, 'piano', 62, .5, .34], [3, 'piano', 67, .5, .34]]] },
  kitsune: { tail: [-10, -6], hd: [14, -88], ey: [13, -4, 4.4], s: .98, at: [2, 3, 0], h: 140, part: [[[0, 'flute', 79, 1.8, .42], [2, 'flute', 76, .9, .38], [3, 'flute', 74, .9, .36]], [[0, 'flute', 72, 2.8, .4]], [[0, 'flute', 69, .9, .36], [1, 'flute', 72, .9, .38], [2, 'flute', 74, .9, .4], [3, 'flute', 72, .9, .38]], [[0, 'flute', 74, 2.8, .4]]] },
  tanuki: { hd: [2, -76], ey: [18, 0, 4.4], ring: 1, s: 1, at: [3, 2, 1], h: 108, part: [[[0, 'fx:bpon', 0, 1, .5], [2, 'fx:bpon', 0, 1, .4], [2.5, 'fx:bpon', 0, 1, .3], [3, 'fx:bpon', 0, 1, .5]], [[0, 'fx:bpon', 0, 1, .5], [2, 'fx:bpon', 0, 1, .4]], [[0, 'fx:bpon', 0, 1, .5], [2, 'fx:bpon', 0, 1, .4], [2.5, 'fx:bpon', 0, 1, .3], [3, 'fx:bpon', 0, 1, .5]], [[0, 'fx:bpon', 0, 1, .5], [1, 'fx:bpon', 0, 1, .4], [2, 'fx:bpon', 0, 1, .5]]] },
  fukurou: { b: 'fuku', hd: [0, -80], ey: [13, -1, 6.4], lid: '#8A6A54', s: .9, at: ['owl'], h: 112, part: [[[2, 'fx:bhoo', 0, 1, .4]], [], [[2, 'fx:bhoo', 0, 1, .4]], []] },
  shika: { hd: [44, -140], ey: [15, -4, 4.6], s: .98, at: ['far'], h: 220, part: [[[0, 'horn', 64, 3.8, .36]], [[0, 'horn', 60, 1.9, .34], [2, 'horn', 64, 1.9, .34]], [[0, 'horn', 65, 3.8, .36]], [[0, 'horn', 62, 1.9, .34], [2, 'horn', 67, 1.9, .34]]] },
  kuma: { hd: [3, -98], ey: [17, -6, 4.8], s: 1.22, at: [4, 5], h: 140, part: [[[0, 'cello', 48, 1.6, .5], [2, 'cello', 43, 1.6, .42]], [[0, 'cello', 45, 1.6, .5], [2, 'cello', 40, 1.6, .42]], [[0, 'cello', 41, 1.6, .5], [2, 'cello', 48, 1.6, .42]], [[0, 'cello', 43, 1.6, .5], [2, 'cello', 50, 1.6, .42]]] },
  uribou: { b: 'uri', hd: [36, -38], ey: [11, -5, 3.8], s: 1.02, at: [0, 1, 3], h: 70, part: [[[0, 'mari', 60, .25, .4], [.25, 'mari', 64, .25, .3], [.5, 'mari', 67, .5, .4], [2, 'mari', 60, .25, .4], [2.25, 'mari', 64, .25, .3], [2.5, 'mari', 67, .5, .4]], [[0, 'mari', 57, .25, .4], [.25, 'mari', 60, .25, .3], [.5, 'mari', 64, .5, .4]], [[0, 'mari', 53, .25, .4], [.25, 'mari', 57, .25, .3], [.5, 'mari', 60, .5, .4], [2, 'mari', 53, .25, .4], [2.25, 'mari', 57, .25, .3], [2.5, 'mari', 60, .5, .4]], [[0, 'mari', 55, .25, .4], [.25, 'mari', 59, .25, .3], [.5, 'mari', 62, .5, .4]]] },
  shirojika: { b: 'shiro', hd: [44, -140], ey: [15, -4, 4.6], s: .98, at: ['far'], h: 220, rare: 1, part: [48, 45, 41, 43].map((r, i) => [0, 1, 2, 3, 4, 5, 6].map(k => [k * .25, 'harp', [[60, 64, 67, 72, 76, 79, 84], [57, 60, 64, 69, 72, 76, 81], [53, 57, 60, 65, 69, 72, 77], [55, 59, 62, 67, 71, 74, 79]][i][k], 1, .3 + k * .02])) },
  tsukiusagi: { b: 'tsuki', hd: [13, -70], ey: [13, -3, 4.4], s: .94, at: ['moon'], h: 134, rare: 1, part: [[[0, 'bell', 88, 1, .22], [1, 'bell', 91, 1, .2], [2, 'bell', 88, 1, .2]], [[0, 'bell', 84, 1, .22], [1, 'bell', 88, 1, .2]], [[0, 'bell', 89, 1, .22], [1, 'bell', 84, 1, .2], [2, 'bell', 89, 1, .2]], [[0, 'bell', 86, 1, .22], [1, 'bell', 91, 1, .2]]] },
};
const ORDER = ['usagi', 'risu', 'harinezumi', 'uribou', 'kitsune', 'tanuki', 'fukurou', 'shika', 'kuma', 'shirojika', 'tsukiusagi'];
/** すわる場所。[横, 地面の線から下へ, 大きさ] */
const SEAT = [[70, 100, 1], [322, 100, 1], [130, 46, .9], [268, 44, .9], [51, 32, .84], [345, 34, .84]];
const SEASON = ['spr', 'sum', 'aut', 'win'], COME = { risu: 'squirrel', harinezumi: 'stroll', uribou: 'trot', kitsune: 'pounce', tanuki: 'shy', kuma: 'stomp' };

const SH = shelf(20e6), NIGHT = '#8296C0';
/** 同じ形の、青い影。うす暗い所にいる時に、かけ算で重ねる。毛の色や もようが残るので、だれだか分かる */
const sil = (n, s) => { const id = n + V.k.toFixed(1); let c = SH.get(id); if (!c) { const m = mip(n, s); c = canvas(m.width, m.height); const g = c.getContext('2d'); g.drawImage(m, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = NIGHT; g.fillRect(0, 0, c.width, c.height); SH.set(id, c); } return c; };
/** 色 c に、同じ青い影を q だけかける */
const nite = (c, q) => { const N = rgb(NIGHT); return hex(rgb(c).map((v, i) => v * lerp(1, N[i] / 255, q))); };

/** 幹を、頭を下にして下りる りす。手足は木の皮をつかんだまま、体だけが先へ進み、しっぽは おくれてついてくる。(x, y) は せなかの まん中 */
class Climb {
  constructor(x, y, s) { Object.assign(this, { x, y, s, sx: 1, r: 0, wig: 1, tr: sp(0), ts: sp(0), hr: sp(0), hrTo: 0 }); this.plant(); }
  rest(i, x = this.x, y = this.y) { return [x + (i & 1 ? 1 : -1) * (i < 2 ? 31 : 21) * this.s * this.sx, y + (i < 2 ? 13 : -36) * this.s]; }
  plant() { this.P = [0, 1, 2, 3].map(i => this.rest(i)); }
  update(dt) { spring(this.tr, 0, 1.7, .2, dt); spring(this.ts, 0, 2.6, .24, dt); spring(this.hr, this.hrTo, 3, .5, dt); }
}

class Beast {
  constructor(k, o = {}) { const K = KIND[k]; Object.assign(this, { k, K, n: K.b || k, x: 0, y: 0, z: 0, s: 1, dir: 1, layer: 0, dark: 1, eo: 1, sq: sp(0), duck: sp(0), hr: sp(0), rot: sp(0), rotTo: 0, lx: sp(0), ly: sp(0), to: 0, look: null, blink: rnd(3), sleep: 0, happy: 0, w: rnd(9), here: false, tail: sp(0), glow: 0 }, o); }
  get hx() { return this.cl ? this.cl.x : this.x + this.dir * (this.K.hd?.[0] ?? 26) * this.s; }
  get hy() { return this.cl ? this.cl.y + 36 * this.cl.s : this.y - this.z + (this.K.hd?.[1] ?? -20) * this.s; }
  update(dt, t) {
    spring(this.sq, 0, 3.6, .32, dt); spring(this.duck, this.to, 5, .7, dt); spring(this.rot, this.rotTo, 2.6, .4, dt); spring(this.hr, this.hrTo || 0, 2.2, .6, dt); spring(this.tail, 0, 1.6, .18, dt); this.cl?.update(dt); this.blink -= dt; if (this.blink < -.14) this.blink = rnd(1.4, 4.6);
    const l = this.look, d = l ? Math.hypot(l.x - this.hx, l.y - this.hy) || 1 : 1; spring(this.lx, l ? (l.x - this.hx) / d * this.dir : wob(t * .5, this.w) * .6, 2.4, .9, dt); spring(this.ly, l ? (l.y - this.hy) / d : wob(t * .4, this.w + 3) * .4, 2.4, .9, dt);
  }
  part(g, n, x, y, r, sx = 1, sy = 1) { const s = this.s; spr(g, n, x, y, 1, r, sx, sy); if (this.dark > .02) { const R = rect(n), a = g.globalAlpha, c = sil(n, s); g.save(); g.translate(x, y); g.rotate(r); g.scale(sx, sy); g.globalCompositeOperation = 'multiply'; g.globalAlpha = a * Math.min(1, this.dark); g.drawImage(c, R[0], R[1], R[2], R[3]); g.restore(); } }
  draw(g, t) {
    const K = this.K, s = this.s, D = clamp(this.duck.x), q = this.sq.x * .16 + D * .16, br = Math.sin(t * 1.9 + this.w) * .012; g.save(); g.translate(this.x, this.y - this.z); g.scale(s * this.dir, s); g.rotate(this.rot.x); if (this.a != null) g.globalAlpha *= this.a; g.scale(1 + q * .6, 1 - q + br);
    if (K.tail) this.part(g, `mri/${this.n}_t`, ...K.tail, Math.sin(t * 1.3 + this.w) * .10 + this.tail.x); this.part(g, `mri/${this.n}_b`, 0, 0, 0);
    const lx = this.lx.x, ly = this.ly.x, nod = this.sleep * 7; g.translate((K.hd?.[0] ?? 0) + (K.hd ? lx * 3 : 0), (K.hd?.[1] ?? 0) + (K.hd ? ly * 2.4 + nod + D * 9 : 0)); g.rotate(this.hr.x + (K.hd ? lx * ly * .1 + this.sleep * .10 * Math.sin(t * .9 + this.w) : 0)); if (K.hd) this.part(g, `mri/${this.n}_h`, 0, 0, 0, 1, 1 - D * .05); this.eyes(g, t); g.restore();
  }
  /** 頭だけ（りすが、幹のかげから のぞく時と、幹を下りる時） */
  face(g, t, x, y, s, r) { g.save(); g.translate(x + this.lx.x * 3, y + this.ly.x * 2); g.rotate(r); g.scale(s, s); this.part(g, `mri/${this.n}_h`, 0, 0, 0); this.eyes(g, t); g.restore(); }
  climb(g, t) {
    const c = this.cl, s = c.s, P = c.P, mid = i => (P[i][1] + P[i + 1][1]) / 2, st = 1 + ((mid(0) - mid(2)) / (51 * s) - 1) * .42; g.save(); g.translate(c.x, c.y); g.rotate(c.r); g.scale(s * c.sx, s);
    const at = ([x, y]) => { const a = (x - c.x) / (s * c.sx), b = (y - c.y) / s, k = Math.cos(c.r), q = Math.sin(c.r); return [a * k + b * q, b * k - a * q]; };
    this.part(g, 'mri/risu_u', 0, -24 * st, c.tr.x + Math.sin(t * 3.1) * .07, 1, 1 + c.ts.x);
    for (const i of [2, 3]) { const m = i & 1 ? 1 : -1, [fx, fy] = at(P[i]), hx = m * 12, hy = -15 * st, d = Math.hypot(fx - hx, fy - hy), a = Math.atan2(fy - hy, (fx - hx) * m); g.save(); g.translate(hx, hy); g.scale(m, 1); this.part(g, 'mri/risu_l', 0, 0, a + .857, clamp(d / 29, .8, 1.5), clamp(d / 29, .8, 1.5)); g.restore(); }
    this.part(g, 'mri/risu_c', 0, 0, 0, 1 - (st - 1) * .5, st);
    for (const i of [0, 1]) { const m = i & 1 ? 1 : -1, [px, py] = at(P[i]), hx = m * 9, hy = 9 * st, d = Math.hypot(px - hx, py - hy); this.part(g, 'mri/risu_a', hx, hy, Math.atan2(py - hy, px - hx), clamp(d / 24, .7, 1.7), 1); }
    this.face(g, t, 0, 34 * st, 1, c.hr.x); g.restore();
  }
  /** 目。暗い所では、黒い目に あたたかい光を2つ入れる。ふちだけの輪にはしない（こわく見える） */
  eyes(g, t) {
    const K = this.K, [ex, ey, r] = K.ey, L = K.hd ? [-ex, ex] : [ex], shut = this.sleep > .5, glad = this.happy && !shut, dk = clamp((this.dark - .3) * 2.5), wide = 1 + clamp(this.duck.x) * .22, lx = clamp(this.lx.x, -1, 1), ly = clamp(this.ly.x, -1, 1), op = shut || glad ? 0 : this.blink < 0 ? .06 : this.eo; g.lineCap = 'round';
    for (const x of L) {
      const shine = (X, Y, q) => { g.fillStyle = dk > .5 ? '#FFF1C2' : '#FFFFFF'; g.beginPath(); g.arc(X - r * .30, Y - r * .36 * q, r * (.36 + dk * .10), 0, TAU); g.fill(); if (dk > .02) { g.save(); g.globalAlpha *= dk; g.beginPath(); g.arc(X + r * .34, Y + r * .36 * q, r * .17, 0, TAU); g.fill(); g.restore(); } };
      if (K.lid && !shut && !glad) { g.fillStyle = '#2A2030'; g.beginPath(); g.ellipse(x + lx * 2.4, ey + ly * 2, r * wide, r * wide, 0, 0, TAU); g.fill(); shine(x + lx * 2.4, ey + ly * 2, 1); const h = Math.max(1 - op, this.lidv ?? .22); if (h > .02) { g.fillStyle = nite(K.lid, Math.min(1, this.dark)); g.save(); g.beginPath(); g.rect(x - 12, ey - 12, 24, 24 * h); g.clip(); g.beginPath(); g.arc(x, ey, 11.2, 0, TAU); g.fill(); g.restore(); if (h > .9) { g.strokeStyle = '#2E2430'; g.lineWidth = 2.2; g.beginPath(); g.arc(x, ey - 1, 7, .4, Math.PI - .4); g.stroke(); } } continue; }
      if (op < .16) { g.strokeStyle = K.ring ? nite('#F3E6CC', dk * .7) : K.lid ? '#5A3E2E' : '#241C2C'; g.lineWidth = 2.4; g.beginPath(); if (glad) g.arc(x, ey + 2, r * .95, Math.PI * 1.12, Math.PI * 1.88); else g.arc(x, ey - 2, r * .95, .35, Math.PI - .35); g.stroke(); continue; }
      const X = x + lx * 1.5, Y = ey + ly * 1.3; if (K.ring) { g.fillStyle = nite('#EAD9BE', dk); g.beginPath(); g.ellipse(x + lx * .9, ey + ly * .8, r * 1.22 * wide, r * 1.32 * wide * op, 0, 0, TAU); g.fill(); }
      g.fillStyle = '#241C2C'; g.beginPath(); g.ellipse(X, Y, r * wide * .96, r * wide * 1.08 * op, 0, 0, TAU); g.fill(); if (op > .4) shine(X, Y, op);
    }
  }
}

export default class {
  static files() { return [...names('mri/'), 'pnd/hand1', 'ui/conf0']; }
  static sounds() { return ['mbox', 'mari', 'bell', 'harp', 'flute', 'horn', 'cello', 'pad', 'piano', 'fx_sparkle', 'fx_bhop', 'fx_brustle', 'fx_bhoo', 'fx_bpon', 'fx_bnight', 'fx_bthud', 'fx_bpetal', 'shii', 'minna_kita', 'oyasumi', 'otsukisama', ...ORDER.map(k => 'mr_' + k)]; }
  constructor() {
    this.co = new Co(); this.fx = new Fx(); this.lv = new Level('mori', [1, 1, 2, 3, 4]); this.t = 0; this.round = 0; this.B = []; this.fly = []; this.leaf = []; this.calm = 90; this.q = 0; this.open = Array.from({ length: 9 }, () => sp(0)); this.moon = 0; this.dusk = 0; this.pulse = sp(0); this.sea = Math.floor(rnd(4)); this.top = 0; this.rush = 0; this.shake = [sp(0), sp(0)]; this.palm = new Palm(); this.buttons = [this.palm.guard(this.lv.button(0))]; this.book = 0;
    this.song = new Song({ bpm: 74, mel: [[null, 16]], meter: 4, chords: [0, 1, 2, 3], acc: (c, bar) => { const r = [48, 45, 41, 43][c], ch = [[60, 64, 67], [57, 60, 64], [57, 60, 65], [59, 62, 67]][c], o = [[0, 'pad', r, 3.9, .22], ...ch.map(m => [0, 'pad', m, 3.9, .12])]; if (this.fly.length > 2) o.push([1.5, 'bell', [88, 84, 81, 86][c], 1, .12], [3, 'bell', [91, 88, 84, 91][c], 1, .1]); for (const b of this.B) if (b.here && !b.scared) for (const e of b.K.part[c]) o.push([e[0], e[1], e[2], e[3], e[4] * (this.B.length > 5 ? .7 : .85)]); return o; } }, { loop: true, v: .9 });
  }
  layout() { this.G = V.h - 228; this.fy = this.G + 52; if (this.bk) this.bk.width = 0; this.bk = null; }
  enter() { this.song.start(.3); fx('bnight', { v: .4 }); this.co.run(this.main()); }
  leave() { if (this.bk) this.bk.width = 0; SH.clear(); }
  onLevel() { this.co.clear(); this.reset(); this.co.run(this.main()); }
  reset() { this.t0 = this.mh = 0; this.touch = 99; this.B = []; this.fly = []; this.q = 0; this.moon = this.dusk = 0; this.book = 0; this.fin = false; this.open.forEach(o => { o.x = 0; o.v = 0; }); for (const f of fingers.values()) f.d.calm = 1; }   // 前の回から おいたままの手も、「待っている手」に数える

  // ---------------------------------------------------------------- 流れ
  * main() {
    for (; ;) {
      this.reset(); const n = this.lv.n, G = this.guests(); this.dur = [0, 30, 34, 60, 90][n]; const T = G.map((_, i) => 5 + (this.dur - 11) * (i + .6) / G.length); this.T = T; this.G0 = G; this.next = 0; if (!this.round) { yield .8; say('shii'); }
      for (let i = 0; i < G.length; i++) { this.next = i; if (yield* this.until(() => this.q >= T[i])) return; const b = new Beast(G[i], { s: 1 }); this.B.push(b); yield* this.arrive(b); }
      this.next = G.length; yield () => this.q >= this.dur - 2 || n === 1; yield* this.finale(); yield () => !talkLeft(); if (app.breath()) return; yield* this.leaveAll(); this.round++; this.sea = (this.sea + 1) % 4;
    }
  }
  /** f まで待つ。さわり続けて、だれも来ない時は、20秒ごとに、ここも遊びの切れ目にする */
  * until(f) { let t = this.t; while (!f()) { if (this.t - t > 20 && !talkLeft()) { t = this.t; if (app.breath()) return true; } yield 0; } return false; }
  /** この回に来る子。星が多いほど大勢で、めずらしい子もまじる */
  guests() { const n = this.lv.n, seen = memo.mori || [], small = shuffle(['usagi', 'risu', 'harinezumi', 'uribou']), mid = shuffle(['kitsune', 'tanuki']), r = this.round, big = shuffle(['fukurou', 'shika', 'kuma']), m = [0, 4, 4, 5, 7][n], fresh = a => a.sort((x, y) => seen.includes(x) - seen.includes(y)); fresh(big); const L = n === 4 ? [small[0], big.pop(), small[1], mid[0], ...big, mid[1]] : n === 3 ? [small[0], mid[0], big[0], small[1], big[1]] : [small[0], mid[0], small[1], big[0]]; const out = L.slice(0, m); if (n >= 3 && (r % 2 === 1 || n === 4 && r === 0) || Math.random() < .12) out.push(Math.random() < .5 && out.indexOf('shika') < 0 ? 'shirojika' : 'tsukiusagi'); return out; }
  seat(b) { const used = this.B.filter(o => o !== b).map(o => o.seat); return b.K.at.find(i => !used.includes(i)) ?? [0, 1, 2, 3, 4, 5].find(i => !used.includes(i)) ?? 0; }

  // ---------------------------------------------------------------- 来かた。1ぴきずつ、ちがう
  * arrive(b) {
    const k = b.k, G = this.G, i = b.seat = this.seat(b); fx('brustle', { v: .35 }); this.gaze(b);
    if (i === 'owl') { b.x = 294; b.y = this.owlY(); b.s = .8; b.dir = -1; b.layer = 2; b.dark = 1; b.a = 0; b.eo = 0; yield* tween(.5, q => { b.a = q; }); yield .5; fx('bhoo', { v: .7 }); yield* tween(.7, q => { b.eo = q; }); yield .7; yield* tween(1.4, q => { b.dark = lerp(1, .22, q); }); b.hrTo = TAU; this.coolHead = 1; note('mari', 72, { v: .4 }); yield 1.1; b.hr.x -= TAU; b.hrTo = 0; }
    else if (i === 'far') { const x = b.x = pick([150, 232]); b.dir = x < 196 ? 1 : -1; b.s = .82; b.layer = 0; b.y = G + 210; b.dark = 1; b.eo = 0; yield* tween(1.6, q => { b.y = lerp(G + 210, G + 150, q); }, ease.io); yield .5; b.hrTo = .14; yield .5; b.hrTo = -.12; yield .5; b.hrTo = 0; yield* tween(1.7, q => { b.y = lerp(G + 150, G + 58, q); b.dark = lerp(1, .5, q); }, ease.io); yield* tween(.8, q => { b.eo = q; b.dark = lerp(.5, .22, q); }); if (b.k === 'shirojika') { fx('sparkle', { v: .4 }); b.glow = 1; } }
    else if (i === 'moon') { b.rare = 1; b.x = 196; b.y = G - 330; b.s = .5; b.layer = 0; b.dark = 0; b.glow = 1; b.a = 0; yield* tween(.6, q => { b.a = q; }); const j = [1, 0, 3, 2, 5, 4].find(j => !this.B.some(o => o.seat === j)) ?? 5, [X, Y, S] = SEAT[j]; b.seat = j; b.dir = X < 196 ? 1 : -1; for (let m = 0; m < 3; m++) { const x0 = b.x, y0 = b.y, s0 = b.s, q1 = (m + 1) / 3; if (m === 2) b.layer = 1; yield* this.jump(b, lerp(x0, X, m === 2 ? 1 : .5), lerp(y0, G + Y, m === 2 ? 1 : .42), 60, .62, lerp(s0, S * .94, m === 2 ? 1 : .5)); } fx('sparkle', { v: .4 }); }
    else {
      const [X, Y, S] = SEAT[i], L = X < 196; b.dir = L ? 1 : -1; b.layer = .5; b.dark = 1; b.eo = 0; yield* this[COME[k] || 'hide'](b, X, G + Y, S * b.K.s, L ? -1 : 1); b.sq.v = 6; const d0 = b.dark; yield* tween(.5, q => { b.dark = lerp(d0, .12, q); });
    }
    b.here = true; const m = this.B.filter(o => o.here).length; for (let j = 0; j < 3; j++) note('harp', PEN[4 + m + j], { v: .4, t: j * .07 }); tell('mr_' + k); b.said = this.t; b.happy = 1; this.co.run((function* () { yield 1; b.happy = 0; })()); for (let j = 0; j < 3; j++) this.firefly(b.x, b.y - 60); const seen = memo.mori || []; if (!seen.includes(k)) { remember('mori', [...seen, k]); this.fresh = [...(this.fresh || []), k]; }
  }
  /** しげみ（side: 左 -1、右 1）の まん中と、ゆれ */
  bx(side) { return side < 0 ? 34 : 360; }
  rustle(side, v = 7) { this.shake[side < 0 ? 0 : 1].v = v; fx('brustle', { v: .3, rate: rnd(.95, 1.1) }); }
  /** 着いた所から、すわる場所まで、n 回はねる */
  * hops(b, X, Y, n, h, d, s, each) { const x0 = b.x, y0 = b.y; for (let m = 1; m <= n; m++) { yield* this.jump(b, lerp(x0, X, m / n), lerp(y0, Y, m / n), h, d, s); if (each) yield* each(m) || []; } }
  /** うさぎ: しげみの上に、まず耳だけ */
  * hide(b, X, Y, s, side) {
    const G = this.G, z = b.s = s * .94; b.x = this.bx(side) - side * 16; const hid = G + 78 * z, ears = G - 66 + 92 * z, head = G - 62 + 60 * z; b.y = hid; this.rustle(side); yield* tween(.4, q => { b.y = lerp(hid, ears, q); }, ease.back); yield .35; for (const r of [.13, -.13, .1]) { b.hrTo = r; yield .2; } b.hrTo = 0; yield .3; this.rustle(side); yield* tween(.3, q => { b.y = lerp(ears, head, q); }, ease.back); yield* tween(.4, q => { b.eo = q; }); b.hrTo = -side * .1; yield .7; b.hrTo = 0;
    yield* tween(.18, q => { b.y = head + 12 * q; }); this.rustle(side, 9); yield* this.jump(b, lerp(b.x, X, .55), G + 26, 62, .5, s, () => { b.layer = 1; b.dark = .5; }); yield* this.hops(b, X, Y, 3, 24, .3, s, function* (m) { if (m === 1) yield .3; });
  }
  /** きつね: 丘の向こうから 目だけ。左右を見て、ひとっとび */
  * pounce(b, X, Y, s, side) {
    const G = this.G, z = b.s = s * .94, x0 = b.x = side < 0 ? 134 : 258, hid = G + 150 * z, ears = G + 112 * z, eyes = G + 72 * z; b.y = hid; yield* tween(.5, q => { b.y = lerp(hid, ears, q); }, ease.out); yield .5; yield* tween(.4, q => { b.y = lerp(ears, eyes, q); }, ease.out); yield* tween(.4, q => { b.eo = q; }); for (const l of [-1, 1]) { b.look = { x: x0 + l * 200, y: G - 40 }; b.hrTo = l * .07; yield .45; } b.look = null; b.hrTo = 0;
    yield* tween(.22, q => { b.y = eyes + 16 * q; }); b.rot.v = -b.dir * 5; b.tail.v = 5; yield* this.jump(b, X, Y, 104, .78, s, () => { b.layer = 1; b.dark = .5; b.rot.v = b.dir * 7; }); b.tail.v = -7;
  }
  /** たぬき: はずかしがり。しげみの横から 2回のぞいて、よちよち出てきて、おなかを たたく */
  * shy(b, X, Y, s, side) {
    const G = this.G, z = b.s = s * .94, hid = this.bx(side), out = hid - side * 62, y = b.y = G + 30 * z; b.x = hid; for (let m = 0; m < 2; m++) { const o = m ? out : out + side * 14; this.rustle(side, 5); b.rotTo = -side * .26; yield* tween(.42, q => { b.x = lerp(hid, o, q); }, ease.out); if (!m) yield .25; yield* tween(.3, q => { b.eo = q; }); yield m ? .7 : .4; if (!m) { this.rustle(side, 5); yield* tween(.16, q => { b.x = lerp(o, hid, q); }); b.eo = 0; yield .5; } }
    b.rotTo = 0; this.rustle(side, 8); yield* this.jump(b, lerp(b.x, X, .4), G + 24, 30, .42, s, () => { b.layer = 1; b.dark = .5; }); yield* this.hops(b, X, Y, 4, 8, .24, s, function* (m) { b.rot.v = m & 1 ? 3 : -3; }); for (let j = 0; j < 3; j++) { fx('bpon', { v: .45 }); b.sq.v = 5; yield j ? .16 : .3; }
  }
  /** くま: ずしん ずしんと、丘の向こうから 少しずつ大きくなる */
  * stomp(b, X, Y, s, side) {
    const G = this.G, z = b.s = s * .94, thud = v => { fx('bthud', { v }); for (const o of this.B) if (o !== b) o.sq.v = 3; this.shake[0].v += 2; this.shake[1].v += 2; }; b.x = side < 0 ? 126 : 266; let y = b.y = G + 156 * z; for (const [d, v] of [[122, .25], [104, .32], [70, .4]]) { const y0 = y; y = G + d * z; yield* tween(.42, q => { b.y = lerp(y0, y, q); }, ease.io); thud(v); b.rot.v = d === 104 ? 1.6 : -1.6; yield .34; } yield* tween(.45, q => { b.eo = q; }); b.hrTo = -side * .09; yield .55; b.hrTo = 0;
    yield* this.jump(b, lerp(b.x, X, .45), G + 16, 20, .56, s, () => { b.layer = 1; b.dark = .5; }); thud(.42); yield* this.hops(b, X, Y, 2, 9, .46, s, function* (m) { thud(.36); b.rot.v = m & 1 ? 2 : -2; });
  }
  /** うりぼう: 丘の向こうを、背中だけ見せて とことこ走る。止まって、こちらに気づく */
  * trot(b, X, Y, s, side) {
    const G = this.G, z = b.s = s * .96, x0 = this.bx(side), x1 = side < 0 ? 146 : 248, y = G + 30 * z; b.x = x0; b.y = y; b.eo = 1; this.rustle(side); for (let m = 1; m <= 6; m++) { const a = b.x, c = lerp(x0, x1, m / 6); yield* tween(.15, q => { b.x = lerp(a, c, q); b.z = Math.sin(q * Math.PI) * 6; }, ease.lin); fx('bhop', { v: .14, rate: 1.5 }); } b.sq.v = 5; b.look = { x: b.x, y: G + 400 }; yield .5; yield* tween(.22, q => { b.y = lerp(y, G + 8 * z, q); }, ease.out); yield .6; b.look = null;
    b.dir = side; yield* this.jump(b, lerp(x1, X, .35), G + 24, 40, .42, s, () => { b.layer = 1; b.dark = .5; }); yield* this.hops(b, X, Y, 4, 10, .17, s); b.dir = -side;
  }
  /** はりねずみ: 草の上を、はしから とことこ */
  * stroll(b, X, Y, s, side) { b.layer = 1; b.eo = 1; b.x = side < 0 ? -40 : W + 40; b.y = Y; b.s = s; b.dark = .7; let m = 0; while (Math.abs(b.x - X) > 6) { const x0 = b.x, x1 = x0 - side * Math.min(22, Math.abs(X - x0)); yield* tween(.32, q => { b.x = lerp(x0, x1, q); b.z = Math.sin(q * Math.PI) * 3; }, ease.sine); b.dark = Math.max(.4, b.dark - .06); fx('bhop', { v: .16, rate: 1.4 }); m++; if (m === 3) { b.sq.v = 4; yield .5; } } }
  /** 太い幹の [りすの通り道, のぞくふち]（tools/art_b4.py の mri_l1 と同じ数）。画面のはしで切れないように、通り道は少し内がわ */
  trunk(side, y) { const u = (690 - (y - V.h + 880)) / 730; return side < 0 ? [31 - 12 * u, 58.2 - 22.7 * u] : [360 + 16 * u, 330.5 + 27.2 * u]; }
  /** りす: 幹のかげから のぞいて、かくれて、ぐるっと回って出てくる。頭を下にして幹を下り、しげみへ もぐって、ぴょこんと出る */
  * squirrel(b, X, Y, s, side) {
    const G = this.G, z = s * .84, py = G - 226, edge = this.trunk(side, py)[1], hid = edge + side * 30, out = edge - side * 13; b.s = s; b.layer = 0; b.peek = { x: hid, y: py, r: 0, s: z, side, edge, q: 0 }; const p = b.peek; fx('brustle', { v: .3 });
    yield* tween(.34, q => { p.x = lerp(hid, out, q); p.r = -side * .2 * q; p.q = q; }, ease.back); yield .3; yield* tween(.35, q => { b.eo = q; }); yield .45; note('mari', PEN[8], { v: .3 }); yield* tween(.26, q => { p.r = lerp(-side * .2, side * .1, q); }, ease.io); yield .55; yield* tween(.16, q => { p.x = lerp(out, hid + side * 8, q); p.q = 1 - q; }, ease.in); b.peek = null;
    const y0 = G - 250, c = b.cl = new Climb(0, y0, z); b.layer = 3; c.sx = .5; c.x = this.trunk(side, y0)[0] + side * 62; c.plant(); yield .3; fx('brustle', { v: .2 });
    for (const [a, w] of [[26, .75], [0, 1]]) { const x = c.x, w0 = c.sx, x1 = this.trunk(side, y0)[0] + side * a; note('mari', PEN[9], { v: .22 }); yield* tween(.2, q => { c.x = lerp(x, x1, q); c.sx = lerp(w0, w, q); c.r = side * .08 * Math.sin(q * Math.PI); c.plant(); }, ease.io); c.tr.v += side * 3; yield .06; } b.dark = .8; yield .4; c.hrTo = side * .14; yield .35; c.hrTo = 0;
    for (let m = 0; m < 4; m++) { const y = lerp(y0, G - 118, (m + 1) / 4); note('mari', PEN[7 - m], { v: .3 }); yield* this.scurry(c, side, y); b.dark = lerp(.8, .5, (m + 1) / 4); c.hrTo = m & 1 ? .12 : -.12; yield [.16, .5, .14, .4][m]; } c.hrTo = 0;
    this.rustle(side, 9); yield* this.scurry(c, side, G + 46, .34); b.cl = null; b.layer = .5; b.x = this.bx(side) - side * 12; b.y = G + 60; yield .45; this.rustle(side, 9); for (let j = 0; j < 4; j++) this.drop(b.x + rnd(-44, 44), G - 62 - j * 11 - rnd(8)); yield* tween(.3, q => { b.y = lerp(G + 60, G - 14, q); }, ease.back); b.tail.v = 5; yield .5; yield* this.jump(b, lerp(b.x, X, .5), G + 28, 56, .44, s, () => { b.layer = 1; }); b.tail.v = -8; yield* this.hops(b, X, Y, 2, 26, .3, s); b.tail.v = 9;
  }
  /** 幹を1歩ぶん下りる。前足が先に つかみ、体が進み、うしろ足が追いつく */
  * scurry(c, side, y1, d = .3) {
    const y0 = c.y, x0 = c.x, x1 = this.trunk(side, y1)[0], P = c.P, w = c.wig = -c.wig; c.ts.v += 2.4; c.tr.v += w * 5; fx('bhop', { v: .12, rate: 1.6 });
    yield* tween(d, q => { const e = ease.io(clamp((q - .12) / .74)), f = ease.io(clamp(q / .5)), h = ease.io(clamp((q - .42) / .58)); c.x = lerp(x0, x1, e); c.y = lerp(y0, y1, e); c.r = w * .07 * Math.sin(q * Math.PI); c.P = P.map((p, i) => { const r = c.rest(i, x1, y1), k = i < 2 ? f : h; return [lerp(p[0], r[0], k), lerp(p[1], r[1], k)]; }); }, ease.lin); c.ts.v -= 3.4; c.tr.v -= w * 3;
  }
  owlY() { return Math.max(V.top + 190, this.G - 412); }
  gaze(b) { for (const o of this.B) if (o !== b && o.here) { o.look = { get x() { return b.x; }, get y() { return b.hy; } }; this.co.run((function* () { yield rnd(2, 3.4); o.look = null; })()); } }
  * jump(b, x, y, h, d, s, mid) { const x0 = b.x, y0 = b.y, s0 = b.s; let done = !mid; b.sq.v = -3; yield* tween(d, q => { b.x = lerp(x0, x, q); b.y = lerp(y0, y, q); b.z = Math.sin(q * Math.PI) * h; b.s = lerp(s0, s, q); if (!done && q > .5) { done = true; mid(); } }, ease.lin); b.z = 0; b.sq.v = 5; fx('bhop', { v: .3, rate: rnd(.95, 1.1) }); }
  /** 月がのぼって、みんなで見あげる */
  * finale() {
    this.fin = true; for (const o of this.open) o.v = 3; fx('sparkle', { v: .4 }); this.lv.win(true); yield .8; tell('minna_kita'); for (const b of this.B) { b.happy = 1; b.sq.v = 5; } yield 1.4; for (const b of this.B) { b.happy = 0; b.look = { x: 196, y: this.G - 260 }; } yield* tween(3.8, q => { this.moon = q; }, ease.io); tell('otsukisama'); this.mh = this.lv.n < 3 ? .01 : 0; yield 1.9; this.mh = 0; this.hop3 = 1;
    for (const b of shuffle(this.B.slice())) { b.sq.v = 6; b.happy = 1; note('mbox', pick(PEN.slice(5, 10)), { v: .5 }); yield .26; } yield .9; this.hop3 = 0; for (const b of this.B) { b.happy = 0; b.look = null; b.sleep = 1; note('mbox', pick(PEN.slice(2, 7)), { v: .3 }); yield .35; } tell('oyasumi'); yield 1.2; yield* tween(.5, q => { this.book = q; }, ease.out); yield .4; for (const k of this.fresh || []) { this.stick = { k, t: 0 }; fx('stick'); note('bell', 84, { v: .3 }); yield .5; } this.fresh = null; yield 2.2; yield* tween(.4, q => { this.book = 1 - q; });
  }
  * leaveAll() { yield* tween(1.6, q => { for (const b of this.B) { b.a = 1 - q; b.dark = Math.max(b.dark, q); } if (q > .5) { this.moon = 0; this.dusk = 0; } this.top = q; }); this.top = 0; }

  // ---------------------------------------------------------------- 蛍と、指
  firefly(x, y, o = {}) { if (this.fly.length > 26) this.fly.shift(); this.fly.push({ x, y, vx: rnd(-40, 40), vy: rnd(-60, -10), w: rnd(99), t: 0, hx: rnd(30, W - 30), hy: this.G - rnd(20, 330), r: rnd(.7, 1.2), ...o }); }
  /** さわった子の名前。だれかの名前を言っている間は、だまっている（たたき続けても、言葉がとぎれない） */
  name(b) { if (talkLeft() > .02 || this.t - (b.said ?? -9) < 2.4) return; b.said = this.t; say('mr_' + b.k); }
  down(f) {
    const n = this.lv.n, G = this.G; if (n > 1 && !this.fin && f.y > G + 128) { f.d.calm = 1; this.fern = 5; fx('bpetal', { v: .25, rate: .8 }); this.firefly(f.x, f.y - 10, { vy: -80, hy: G - rnd(20, 160) }); return; }   // 手前の草に手をおくのは「そっと待つ」のうち
    this.pulse.v = 6; fx('bpetal', { v: .5, rate: rnd(.9, 1.1) }); note('bell', pick(PEN.slice(4, 10)), { v: .4 }); note('harp', pick(PEN.slice(2, 7)), { v: .4, t: .04 }); this.fx.ring(f.x, f.y, 60, '#FFF0B8'); this.touch = 0;
    for (let i = 0; i < (n === 1 ? 3 : 2); i++) this.firefly(f.x, f.y, { hx: f.x + rnd(-90, 90), hy: clamp(f.y + rnd(-140, 40), V.top + 80, G + 60) }); for (const b of this.fly) { const d = Math.hypot(b.x - f.x, b.y - f.y); if (d < 130) { b.vx += (b.x - f.x) / d * 260; b.vy += (b.y - f.y) / d * 260; } } this.shake[f.x < W / 2 ? 0 : 1].v = 8; for (let i = 0; i < 2; i++) this.drop(f.x + rnd(-40, 40));
    if (this.moon > .9 && Math.hypot(f.x - 206, f.y - this.moonY(1)) < 74) { fx('sparkle', { v: .35 }); if (!talkLeft()) say('otsukisama'); for (let i = 0; i < 6; i++) this.firefly(206 + rnd(-30, 30), this.moonY(1) + rnd(-30, 30), { vx: rnd(-160, 160), vy: rnd(-120, 120) }); }
    let hit = null; for (const b of this.B) if (b.here && Math.hypot(b.x - f.x, b.y - b.K.h * b.s * .5 - f.y) < 62) hit = b; if (n === 1 || this.fin) { if (n === 1 && this.t - (this.qt || 0) > .25) { this.q += 1.2; this.qt = this.t; } for (const b of this.B) if (b.here) { b.look = { x: f.x, y: f.y }; b.sq.v = b === hit ? 9 : 3; b.sleep = 0; if (b === hit) { b.happy = 1; b.rot.v = rnd(-5, 5); this.name(b); } } return; }
    // じっとしていないと、みんな首をすくめる。花もすこし閉じる
    const g0 = this.T?.[Math.max(0, this.next - 1)] ?? 0; this.q = Math.max(g0 * .98, this.q - 4); this.rush = Math.min(4, this.rush + 1); for (const o of this.open) o.v -= 3; for (const b of this.B) if (b.here) { b.to = 1; b.look = { x: f.x, y: f.y }; b.scared = 1; } this.hush2 = 1.7;
  }
  move() { } up() { }
  drop(x, y = V.top + rnd(20, 90)) { if (this.leaf.length < 44) this.leaf.push({ x, y, t: 0, w: rnd(9) }); }
  update(dt) {
    this.t += dt; this.t0 = (this.t0 || 0) + dt; if (this.mh) this.mh += dt; const t = this.t, p0 = this.q / (this.dur || 40); this.palm.update(dt); this.song.update(); this.co.update(dt); this.fx.update(dt); spring(this.pulse, 0, 1.4, .5, dt); for (const s of this.shake) spring(s, 0, 3, .25, dt); this.touch = (this.touch ?? 99) + dt; this.dusk = lerp(this.dusk || 0, this.fin ? 1 : clamp(p0 * .72), 1 - Math.exp(-dt * .8)); if (this.stick) this.stick.t += dt;
    // どこに おいた手でも、2秒じっとしていれば「待っている手」。ボタンをおした指は数えない
    let loud = 0, rest = 0; for (const f of fingers.values()) if (!f.hud) { const d = f.d; if (!(Math.hypot(f.x - d.hx, f.y - d.hy) < 16)) { d.hx = f.x; d.hy = f.y; d.ht = t; } else if (t - d.ht > 2) d.calm = 1; if (d.calm) rest = 1; else loud = 1; }
    this.rest = lerp(this.rest || 0, rest, 1 - Math.exp(-dt * 6)); this.fern = Math.max(0, (this.fern || 0) - dt * 6); if (this.lv.n === 1 || !loud) this.q += dt; this.rush = Math.max(0, this.rush - dt * .4); if (this.hush2 > 0 && !loud) { this.hush2 -= dt; if (this.hush2 <= 0) this.B.forEach((b, i) => { if (b.here) this.co.run((function* () { yield i * .18; b.to = 0; b.scared = 0; b.sq.v = -2; yield .7; b.look = null; })()); }); }
    const p = this.fin ? 1 : clamp(this.q / (this.dur || 40)); this.open.forEach((o, i) => { const on = p * 9 > (i & ~1) + .4 + (i & 1) * .22 ? 1 : 0; if (on && !o.on) { note('bell', PEN[4 + i], { v: .3 }); fx('bpetal', { v: .25 }); } o.on = on; spring(o, on ? 1 : .0, 1.3, .55, dt); }); this.p = p;
    for (const b of this.B) b.update(dt, t); const want = 3 + p * 15; if (this.q > 2 && this.fly.length < want && Math.random() < dt * 1.6) this.firefly(rnd(20, W - 20), this.G + rnd(-40, 60), { vy: -30 });
    for (const f of this.fly) { f.t += dt; const X = f.hx + wob(t * .5, f.w) * 70, Y = f.hy + wob(t * .43, f.w + 5) * 60; f.vx += ((X - f.x) * .9 - f.vx * 1.6) * dt; f.vy += ((Y - f.y) * .9 - f.vy * 1.6) * dt; f.x += f.vx * dt; f.y += f.vy * dt; } for (const l of this.leaf) { l.t += dt; l.y += (26 + l.w * 1.8 + Math.sin(l.t * 2.4 + l.w) * 12) * dt; l.x += Math.sin(l.t * 1.7 + l.w) * 26 * dt; } this.leaf = this.leaf.filter(l => l.y < this.G + 90 && l.t < 14);
    if (Math.random() < dt * .35 && this.leaf.length < 5) this.drop(rnd(10, W - 10));
  }

  // ---------------------------------------------------------------- 絵
  draw(g) {
    const t = this.t, y = V.h - 880, G = this.G, p = this.p || 0, br = .5 + .5 * Math.sin(t * TAU / 8 - 1.4), pu = Math.max(0, this.pulse.x); this.sky(); g.drawImage(this.bk, 0, 0, W, G + 72); if (this.dusk > .3) this.stars(g);
    const s = this.shake, lay = n => { for (const b of this.B) if (b.layer === n) this.beast(g, b); }; lay(0); spr(g, 'mri/l1', 0, y); spr(g, 'mri/eda', 352, this.owlY() + 3); for (const b of this.B) if (b.peek) this.grip(g, b); lay(3); lay(.5); for (const i of [0, 1]) spr(g, 'mri/bush' + i, (i ? 360 : 34) + s[i].x * 4, G + 24, 1, s[i].x * .035, 1, 1 + s[i].x * .02); spr(g, 'mri/hill', 0, y);
    glow(g, W / 2, this.fy - 10, 230 + br * 20 + pu * 30, '#FFC56E', (.16 + p * .30) * (.72 + br * .28) + pu * .14); for (const b of this.B) if (b.layer === 2) this.beast(g, b); const L = this.B.filter(b => b.layer === 1).sort((a, b) => a.y - b.y); for (const b of L) if (b.y <= this.fy + 6) this.beast(g, b); this.flower(g, br, pu); for (const b of L) if (b.y > this.fy + 6) this.beast(g, b);
    for (const l of this.leaf) { const c = ['#F0B9CC', '#7CC58E', '#E09A4C', '#F4FAFF'][this.sea]; g.save(); g.translate(l.x, l.y); g.rotate(Math.sin(l.t * 1.7 + l.w) * .9); g.globalAlpha = clamp((14 - l.t) * 2) * .9; g.fillStyle = c; g.beginPath(); if (this.sea === 3) { g.arc(0, 0, 1.7 + l.w * .24, 0, TAU); g.fill(); } else { g.moveTo(-7, 0); g.quadraticCurveTo(-1, -5.6, 7, 0); g.quadraticCurveTo(-1, 5.6, -7, 0); g.fill(); g.fillStyle = 'rgba(40,20,50,.16)'; g.beginPath(); g.moveTo(-7, 0); g.lineTo(7, 0); g.quadraticCurveTo(-1, 5.6, -7, 0); g.fill(); } g.restore(); }
    for (const f of this.fly) { const a = clamp(f.t * 3) * (.55 + .45 * Math.sin(t * 2.1 + f.w)); glow(g, f.x, f.y, 17 * f.r, '#F4F59A', a * .8); g.fillStyle = `rgba(255,255,226,${(.35 + a * .65).toFixed(2)})`; g.beginPath(); g.arc(f.x, f.y, 1.9 * f.r, 0, TAU); g.fill(); }
    const lt = Math.sin(t * .5) * 2 - 6; spr(g, 'mri/top_' + SEASON[this.sea], lt, Math.min(0, V.top - 60) + 0, 1.03, 0); spr(g, 'mri/l2', 0, y + Math.sin(this.fern * 3.2) * this.fern * .5); this.fx.draw(g); this.hint(g); if (this.book > .01) this.pages(g); if (this.top > 0) { g.fillStyle = `rgba(12,24,44,${Math.sin(this.top * Math.PI) * .9})`; g.fillRect(0, 0, W, V.h); }
  }
  /** 空と、かすんだ木立ち。ゆっくり夜になる。変わった時だけ、小さい絵に描き直す */
  sky() {
    const G = this.G, H = G + 72, K = 1.5, m = this.moon, n = clamp(Math.max(this.dusk, m)), id = [Math.round(n * 160), Math.round(m * 900), this.sea].join(); if (this.bk && this.bkId === id) return; this.bkId = id; if (!this.bk) this.bk = canvas(W * K, H * K); const g = this.bk.getContext('2d'), y = V.h - 880; g.setTransform(K, 0, 0, K, 0, 0); g.imageSmoothingQuality = 'high';
    const R = rect('mri/sky0'), s = Math.max(1, (H + 4) / 652), top = H - 652 * s + 6; g.fillStyle = '#101B40'; g.fillRect(0, 0, W, H); if (n < .99) spr(g, 'mri/sky0', W / 2 * (1 - s), top, s); if (n > .01) spr(g, 'mri/sky1', W / 2 * (1 - s), top, s, 0, 1, 1, ease.sine(n)); if (n < .8) { const sy = lerp(G - 128, G + 30, n / .8); glow(g, 196, sy, 190, '#FFD59A', .55 * (1 - n)); spr(g, 'mri/sun', 196, sy, .9, 0, 1, 1, clamp((.8 - n) * 5)); }
    if (m > .01) { const my = this.moonY(m), mx = lerp(168, 206, m); glow(g, mx, my, 220, '#FFE9AE', .55 * m); spr(g, 'mri/moon', mx, my, .94); } spr(g, 'mri/haze', 0, y); { const l = g.createLinearGradient(0, G - 330, 0, G - 130); l.addColorStop(0, 'rgba(13,24,60,0)'); l.addColorStop(1, `rgba(13,24,60,${(.44 * n).toFixed(3)})`); g.fillStyle = l; g.fillRect(0, 0, W, H); } if (m > .01) glow(g, lerp(168, 206, m), this.moonY(m), 160, '#FFF3CC', .26 * m);
  }
  moonY(m) { return lerp(this.G + 30, Math.max(V.top + 158, this.G - 372), m); }
  stars(g) { const a = clamp((this.dusk - .3) * 2); for (let i = 0; i < 9; i++) { const x = (i * 97 + 41) % W, y = V.top + 96 + (i * 61) % Math.max(60, this.G - V.top - 330), k = clamp(Math.sin(this.t * (.7 + i * .09) + i * 2)); if (k > .02) glow(g, x, y, 8 + k * 5, '#FFF6D0', a * k * .9); } }
  beast(g, b) {
    if (b.cl) return b.climb(g, this.t); if (b.peek) { const p = b.peek; return b.face(g, this.t, p.x, p.y, p.s, p.r); }
    if (b.layer >= 1) { g.save(); g.translate(b.x, b.y + 1); g.scale(1, .24); glow(g, b.x < W / 2 ? -14 : 14, 0, 62 * b.s, '#06202C', .62 * (b.a ?? 1) * clamp(1 - b.z / 120)); g.restore(); } if (b.glow) glow(g, b.x, b.y - b.z - b.K.h * b.s * .55, 130 * b.s, '#EAF6FF', .42 * (b.a ?? 1)); b.draw(g, this.t);
  }
  /** 幹のふちに かけた手 */
  grip(g, b) { const p = b.peek, a = g.globalAlpha; if (p.q < .3) return; g.save(); g.translate(p.edge, p.y); g.scale(p.side * p.s, p.s); g.globalAlpha = a * clamp((p.q - .3) * 5); for (const y of [15, 31]) b.part(g, 'mri/risu_p', (1 - Math.min(1, p.q)) * -10, y, .08); g.restore(); }
  /** まん中の花。じっとしているほど、花びらが開いて明るくなる */
  flower(g, br, pu) {
    const x = W / 2, y = this.fy, s = .66 + br * .02 + pu * .03, F = [[-1.32, .86], [1.32, .86], [-.98, .94], [.98, .94], [-.62, 1], [.62, 1], [-.28, 1.03], [.28, 1.03], [0, 1.04]]; glow(g, x, y - 40, 90 + br * 14, '#FFE2A0', .30 + (this.p || 0) * .4 + pu * .2); g.save(); g.translate(x, y); F.forEach(([a, l], i) => { const o = this.open[Math.min(8, i)], q = o.x, r = lerp(a * .16, a, q) + wob(this.t * .6, i) * .015; spr(g, 'mri/petal', Math.sin(r) * 3, 0, s * l * lerp(.72, 1, q), r, lerp(.8, 1, q)); }); g.restore(); spr(g, 'mri/bed', x, y + 2, .62); if ((this.p || 0) > .25) spr(g, 'mri/core', x, y - 14, .62 * clamp((this.p - .25) * 4), 0, 1, 1); glow(g, x, y - 18, 30 + br * 6 + pu * 10, '#FFF6D2', .25 + (this.p || 0) * .45);
  }
  /** 手をおいて、そっと待つ合図 */
  hint(g) {
    if (this.mh) pointer(g, 206, this.moonY(1) + 6, this.mh); if (app.moving || this.fin) return; const n = this.lv.n, x = W / 2; if (n === 1) { const w = this.touch > 90 ? this.t - 1.6 : this.touch - 3.4; if (w > 0) pointer(g, x, this.fy - 34, w); return; }
    // 両手を、手前の草に そっとおく。はじめと、さわってしまった後と、★2 は時々
    const w = this.touch < 90 ? this.touch - .3 : this.round && n > 2 ? -1 : this.t0 - 1.2, T = n === 2 && w > 0 ? w % 9 : w, D = 4; if (T < 0 || T > D) return; const q = ease.out(clamp(T / .7)) * (1 - ease.in(clamp((T - D + .5) / .5))) * (1 - this.rest), br = Math.sin(clamp((T - .7) / (D - 1.2)) * TAU * 1.5 - 1.5) * .5 + .5, yy = lerp(V.h + 70, V.h - V.bot * .4 - 38, q);
    glow(g, x, yy - 6, 88 + br * 10, '#FFE9B0', .34 * q * (.6 + br * .4)); for (const m of [-1, 1]) spr(g, 'mri/te', x + m * 31, yy + (1 - br) * 1.2, .8 * (1 + br * .015), m * .10, -m);
  }
  /** これまでに会った子の本。まだの子は影だけ */
  pages(g) {
    const q = this.book, h = 214, y = V.h - V.bot - 10 - h * q + (1 - q) * 40, seen = memo.mori || []; g.save(); g.globalAlpha = clamp(q * 2); card(g, 8, y + 5, W - 16, h - 14, 14, '#8A5A3B', 11); card(g, 13, y, (W - 26) / 2 + 1, h - 15, 10, '#FBF3E2', 5); card(g, W / 2 - 1, y, (W - 26) / 2 + 1, h - 15, 10, '#FBF3E2', 5); { const l = g.createLinearGradient(W / 2 - 26, 0, W / 2 + 26, 0); l.addColorStop(0, 'rgba(110,70,50,0)'); l.addColorStop(.5, 'rgba(110,70,50,.34)'); l.addColorStop(1, 'rgba(110,70,50,0)'); g.fillStyle = l; g.save(); g.beginPath(); g.roundRect(13, y, (W - 26) / 2, h - 15, 10); g.roundRect(W / 2, y, (W - 26) / 2, h - 15, 10); g.clip(); g.fillRect(W / 2 - 26, y, 52, h - 15); g.restore(); } const n = ORDER.length, cw = (W - 44) / 6; { const X = 22 + cw * 5.5 + 4, Y = y + 146; for (const [a, b, r] of [[-12, 8, 1], [9, -12, 1.25], [13, 14, .8]]) { const v = .6 + .4 * Math.sin(this.t * 2 + a); glow(g, X + a, Y + b, 19 * r, '#F2C84E', v); g.fillStyle = '#F7E27A'; g.beginPath(); g.arc(X + a, Y + b, 2.8 * r, 0, TAU); g.fill(); } } ORDER.forEach((k, i) => { const K = KIND[k], nm = `mri/${K.b || k}_${K.hd ? 'h' : 'b'}`, R = rect(nm), s = Math.min(.74, 52 / R[2], 76 / R[3]), X = 22 + cw * (i % 6 + .5) + (i % 6 < 3 ? -4 : 4), Y = y + 52 + Math.floor(i / 6) * 94, st = this.stick?.k === k ? ease.back(clamp(this.stick.t * 3)) : (this.fresh || []).includes(k) ? 0 : 1, ok = seen.includes(k) && st > 0; g.save(); g.translate(X - (R[0] + R[2] / 2) * s * (ok ? st : 1), Y - (R[1] + R[3] / 2) * s * (ok ? st : 1)); if (ok) { spr(g, nm, 0, 0, s * st); if (K.hd) { g.scale(s * st, s * st); const e = new Beast(k); e.dark = 0; e.blink = 1; e.eyes(g, 0); } else { g.scale(s, s); const e = new Beast(k); e.dark = 0; e.blink = 1; e.eyes(g, 0); } } else { const c = sil(nm, 1); g.globalAlpha *= .34; g.drawImage(c, R[0] * s, R[1] * s, R[2] * s, R[3] * s); } g.restore(); }); g.restore();
  }
}
