// むずかしさの星（1〜4）。右上の星のボタンで変える。はじめの星は「だれと あそぶ」で決まる
import { V, W, sp, spring, clamp, TAU } from './stage.js';
import { set, save, memo, remember } from './store.js';
import { app } from './app.js';
import { note } from './sound.js';
import { stamp } from './text.js';

/** ホームで選ぶ、あそぶ人。set.age は 0〜5 */
export const AGES = ['0さい', '1・2さい', '3・4さい', '5・6さい', '小1', '小2'];
const GOLD = '#F6B52E', EDGE = '#8A4B12';
const star = (g, r) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -TAU / 4 + i * TAU / 10, q = i & 1 ? r * .54 : r; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); };
/** 紙の星。r は外の半径 */
export function paperStar(g, x, y, r, o = {}) {
  g.save(); g.translate(x, y); if (o.rot) g.rotate(o.rot); if (o.a != null) g.globalAlpha *= o.a; const k = r / 40; g.scale(k, k);
  stamp(g, 'lvs' + (o.off ? 0 : 1), -52, -52, 106, 112, q => {
    q.save(); q.shadowColor = 'rgba(52,24,44,.38)'; q.shadowBlur = 7 * V.k; q.shadowOffsetY = 4 * V.k; q.lineJoin = 'round'; q.lineWidth = 9; q.fillStyle = q.strokeStyle = o.off ? '#D9CDB4' : GOLD; star(q, 36); q.fill(); q.stroke(); q.restore();
    if (!o.off) { q.lineWidth = 3; q.lineJoin = 'round'; q.strokeStyle = 'rgba(255,255,255,.5)'; star(q, 25); q.stroke(); }
  }); g.restore();
}
/** 星の数ごとの、ならべ方 [x, y, 半径] （ボタンの半径を 1 とする） */
const LAY = [[[0, .02, .66]], [[-.36, .02, .45], [.36, .02, .45]], [[0, -.32, .4], [-.38, .3, .4], [.38, .3, .4]], [[-.33, -.31, .36], [.33, -.31, .36], [-.33, .34, .36], [.33, .34, .36]]];

export class Level {
  /** key: 遊びの名前。start: あそぶ人ごとの、はじめの星 [0さい, 1・2, 3・4, 5・6, 小2]。小1は、5・6さいと同じ星の、少し進んだ所から。max: 星の数 */
  constructor(key, start = [1, 1, 2, 3, 4], max = 4) {
    const age = set.age ?? 2, m = memo.lvq?.[key]; this.key = key; this.max = max; this.n = clamp(Math.round(set.lv?.[key] || start[[0, 1, 2, 3, 3, 4][age]] || 1), 1, max); this.t = 9; this.s = [sp(0), sp(0), sp(0), sp(0)];
    /** 同じ星の中での進みぐあい。正解が続くと上がり、まちがいが続くと下がる。遊びは、これを見て少しずつむずかしくする */
    this.run = 0; this.q = m?.[0] === this.n ? Math.max(0, m[1] - 1) : age === 4 && !set.lv?.[key] ? 2 : 0;   // 前の時の、1つ手前から始める
  }
  keep() { remember('lvq', { ...memo.lvq, [this.key]: [this.n, this.q] }); }
  /** うまくいった時。まよわず できた（clean）が2回続いたら、1つ進む */
  win(clean = true) { this.run = clean ? Math.max(0, this.run) + 1 : Math.min(0, this.run); if (this.run >= 2) { this.q++; this.run = 0; this.keep(); return true; } return false; }
  /** まちがえた時。2回続いたら、1つもどす */
  miss() { this.run = Math.min(0, this.run) - 1; if (this.run <= -2) { this.q = Math.max(0, this.q - 1); this.run = 0; this.keep(); return true; } return false; }
  set(n) {
    this.n = clamp(n, 1, this.max); this.q = this.run = 0; save({ lv: { ...set.lv, [this.key]: this.n } }); this.t = 0;
    for (let i = 0; i < this.n; i++) note('mbox', [72, 76, 79, 84][i], { t: i * .11, v: .9 }); app.scene?.onLevel?.(this.n);
  }
  /** 右上のボタン。子どもの指で変わらないように、長く押した時だけ。i は右から何番目か（0 から） */
  button(i = 0, o = {}) { return app.button('star', i, () => this.set(this.n % this.max + 1), { press: 1, say: 'ながく おすと かわる', draw: (g, x, y, s) => this.badge(g, x, y, 22 * s), ...o }); }
  badge(g, x, y, R) { for (const [a, b, r] of LAY[this.n - 1]) paperStar(g, x + a * R, y + b * R, r * R); }
  /** 星を変えた時に、まん中に大きく出す。main.js が、場面の上に描く */
  update(dt) { if (this.t > 2) return; this.t += dt; this.s.forEach((s, i) => { const on = i < this.n && this.t > i * .11; spring(s, this.t > 1.15 ? 0 : on ? 1 : 0, 4.2, .42, dt); }); }
  draw(g) {
    if (this.t > 2) return; const y = V.h * .4, w = 74;
    this.s.forEach((s, i) => { if (i < this.max && s.x > .02) paperStar(g, W / 2 + (i - (this.n - 1) / 2) * w, y + Math.sin(this.t * 6 + i) * 3, 40 * s.x, { rot: Math.sin(this.t * 5 + i) * .1, a: clamp(s.x * 2) }); });
  }
}
