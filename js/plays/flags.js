// わおんのはた。ぞうさんの和音を聞いて、同じ色の旗をあげる
import { V, W, spr, rect, mip, canvas, soften, clamp, lerp, ease, rnd, sp, spring, Co, pick, TAU } from '../stage.js';
import { Actor, castFiles } from '../actors.js';
import { fx, say, note, len, talkLeft } from '../sound.js';
import { app } from '../app.js';
import { set, record } from '../store.js';
import { bg, Fx, pointer, Idle } from './common.js';

// 順番と音の並びは、榊原（2014）の方法と同じ
export const CHORD = [['red', [60, 64, 67]], ['yellow', [60, 65, 69]], ['blue', [59, 62, 67]], ['black', [57, 60, 65]], ['green', [62, 67, 71]], ['orange', [64, 67, 72]], ['purple', [65, 69, 72]], ['pink', [67, 71, 74]], ['brown', [67, 72, 76]]];
const ROWS = { 2: [2], 3: [3], 4: [2, 2], 5: [3, 2], 6: [3, 3], 7: [4, 3], 8: [4, 4], 9: [3, 3, 3] };
// ピアノの白い鍵盤。いちばん左がソ（G3）
const KEY = { 55: 0, 57: 1, 59: 2, 60: 3, 62: 4, 64: 5, 65: 6, 67: 7, 69: 8, 71: 9, 72: 10, 74: 11, 76: 12, 77: 13 }, kx = m => -117 + KEY[m] * 18;
export default class {
  static files() { return ['flg/bg', 'flg/sun', 'flg/bunt', 'flg/h0', 'flg/h1', 'flg/h2', 'flg/h3', 'flg/keys', 'flg/pole', 'flg/mound', ...CHORD.map(c => 'flg/' + c[0]), 'pnd/hand1', ...castFiles(['elephant'])]; }
  static sounds() { return ['piano', 'bell', 'fx_swishU', 'fx_sparkle', 'hata', 'donoiro', 'mouikkai', 'yatta', 'saigo', ...CHORD.map(c => 'c_' + c[0])]; }
  constructor() {
    this.calm = 15; this.fx = new Fx(); this.co = new Co(); this.idle = new Idle(9); this.t = 0; this.n = 0; this.last = []; this.prs = sp(0); this.hold = 0; this.notes = [60, 72];
    this.F = CHORD.slice(0, clamp(set.flags, 2, 9)).map(([c, m], i) => ({ c, m, i, up: sp(0), sh: sp(0), sc: sp(1), pop: sp(0) })); this.e = new Actor('elephant', { s: .8 }); this.arm = this.e.arms();
    this.co.run(this.intro());
  }
  /** はじめに、旗が1本ずつ出て、和音と色の名前を聞かせる。4本より多い時は、新しい1本だけ。旗をさわれば、先へ進む */
  *intro() {
    const F = this.F, all = F.length < 4; F.forEach(f => { f.pd = 1e9; }); yield .5; this.pre = true; if (!all) { F.slice(0, -1).forEach((f, i) => { f.pd = i * .1; }); yield F.length * .1 + .3; }
    for (const f of all ? F : F.slice(-1)) { f.pd = 0; if (this.early) { yield .1; continue; } yield .45; if (this.early) continue; this.wave(f, .7); this.play(f, .8, f.c); yield .6; if (!this.early) say('c_' + f.c); yield .8; }
    if (this.early) yield 1.1; yield () => !talkLeft(); say('hata'); yield len('hata') + .25; this.pre = false; yield* this.ask();
  }
  /** 旗の列ごとに丘を1つ。いちばん奥の丘に、ぞうさんがすわる */
  layout() {
    const n = this.F.length, R = ROWS[n], s = n === 2 ? 1.26 : n === 3 ? .95 : n <= 6 ? (R[0] === 3 ? .86 : 1.05) : R[0] === 4 ? .7 : .76, h = 168 * s; this.fs = s; let k = 0;
    const base = V.h - 34 - V.bot * .5; this.G = R.map((c, r) => base - (R.length - 1 - r) * h * (R.length > 2 ? .84 : .95)); R.forEach((c, r) => { for (let j = 0; j < c; j++) { const w = W / c, f = this.F[k++]; f.x = w * (j + .5) - 39 * s; f.y = this.G[r]; } });
    const top = V.top + 92, room = this.G[0] - 172 * s - top, K = clamp(room / 296, .6, 1.2); this.K = K; this.e.s = .8 * K; this.e.x = W / 2; this.e.y = top + 84 * K + Math.max(0, room - 296 * K) * .5; this.ky = this.e.y + 118 * K; this.g0 = this.e.y + 178 * K;
    this.H = R.length === 1 ? [this.g0, (this.g0 + this.G[0]) / 2 + 12, this.G[0]] : [this.g0, ...this.G];
  }
  play(f, v = 1, color = null) { this.ring?.forEach(h => h?.stop(.24)); this.ring = f.m.map(m => note('piano', m, { v: .46 * v }));   // 前の和音は止める。まざると聞き分けられない
    this.notes = f.m; this.color = color; this.prs.x = 1; this.hold = 1.15; this.e.squash(.05); this.chord = 1; }
  *ask(same) {
    if (!same) { let f; do f = pick(this.F); while (this.F.length > 1 && this.last.length > 1 && this.last.every(x => x === f)); if (this.F.length > 2 && Math.random() < .2) f = this.F.at(-1); this.cur = f; this.last = [...this.last.slice(-1), f]; this.missed = false; }
    this.wait = false; this.notes = this.cur.m; yield .3; this.play(this.cur); yield .5; this.wait = true; this.idle.touch(); if (!this.n && !this.asked) { this.asked = 1; yield .9; if (this.wait) say('donoiro'); }
  }
  down(f) {
    if (f.y < this.g0 + 16 && f.y > V.top + 50) { if (this.wait) { this.play(this.cur); this.idle.touch(); } else this.e.hop(.4); return; }
    const s = this.fs, k = this.F.filter(q => q.pop.x > .3).reduce((b, q) => { const d = Math.hypot(f.x - (q.x + 45 * s), f.y - (q.y - 84 * s)); return d < b[1] ? [q, d] : b; }, [null, 1e9])[0]; if (!k) return; k.sc.v += 1.6; this.idle.touch();
    if (this.pre) { this.wave(k, .8); this.play(k, .8, k.c); this.early = 1; return; }   // 問題が始まる前は、さわった旗の和音が鳴る
    if (!this.wait) { this.wave(k, .4); return; }
    this.wait = false; this.co.run(k === this.cur ? this.right(k) : this.wrong(k));
  }
  wave(k, v = 1) { k.sh.v += 9 * v; }
  *right(k) {
    record(!this.missed); this.n++; k.up.to = 1; this.wave(k); this.play(k, 1, k.c); fx('swishU', { v: .3 }); this.e.eyes = 'happy'; this.e.mouth = 'A'; yield .55; say('c_' + k.c); this.fx.confetti(k.x + 50 * this.fs, k.y - 150 * this.fs, 16, .9); yield .5; this.e.hop(.8); yield 1.7; k.up.to = 0; this.e.eyes = 'open'; this.e.mouth = null; yield .5;
    if (this.n % 8 === 0) { say('saigo'); this.fx.rain(22); this.F.forEach(q => this.wave(q)); yield 2.4; if (app.breath()) return; } else if (app.breath(1)) return; yield () => !talkLeft(); yield* this.ask();
  }
  /** ちがう時は、正しい旗が自分であがり、もう一度きく（まちがいの音は鳴らさない） */
  *wrong(k) { record(false); this.missed = true; this.wave(k, .5); yield .5; const c = this.cur; c.up.to = 1; this.wave(c); this.play(c, .9, c.c); yield .6; say('c_' + c.c); yield 1.9; c.up.to = 0; yield .4; this.n++; if (app.breath(this.n % 8)) return; yield () => !talkLeft(); yield* this.ask(); }
  update(dt) {
    this.t += dt; this.co.update(dt); this.fx.update(dt); this.hold = Math.max(0, this.hold - dt); if (!this.hold) spring(this.prs, 0, 5, .7, dt); this.chord = Math.max(0, (this.chord || 0) - dt * .8);
    const e = this.e, on = this.hold > 0, u = e.s / .8, N = this.notes;
    // 両手を、鳴らす音の上へ動かす。ひじの曲がりは、腕のかたむきと上下で見せる
    for (const [a, l, n, sh] of [['aL', 'liftL', N[0], -40], ['aR', 'liftR', N.at(-1), 40]]) { const q = Math.asin(clamp((kx(n) - sh) / 74, -.72, .72)); e[a] = -q; e[l] = (on ? 0 : 9) - 80 * (1 - Math.cos(q)); }
    e.trunk = on ? -1.05 : -.55 + Math.sin(this.t * 1.3) * .05; e.look = this.wait ? { x: W / 2, y: V.h } : null; e.lean = on ? Math.sin(this.t * 5) * .02 : 0; e.update(dt); this.arm.follow();
    for (const f of this.F) { spring(f.up, f.up.to || 0, 3, .45, dt); spring(f.sh, 0, 2.6, .13, dt); spring(f.sc, 1, 4, .3, dt); f.pd -= dt; if (f.pd < 0) { if (!f.in) { f.in = 1; if (f.i < 6) fx('plop', { v: .16, rate: .9 + f.i * .07 }); } spring(f.pop, 1, 3.4, .42, dt); } }
    if (this.wait && this.idle.update(dt)) { this.idle.touch(); this.co.run((function* () { this.wait = false; say('mouikkai'); yield 2.1; yield* this.ask(1); }).bind(this)()); }
  }
  /** 旗1本。布は細く切り、少しずつずらして波にする。波のかげも、いっしょに動かす */
  flag(g, f) {
    const s = this.fs * f.sc.x, t = this.t, n = 'flg/' + f.c, R = rect(n), q = V.k * this.fs, up = -f.up.x * 36 * s + (1 - f.pop.x) * 190 * s, turn = Math.sin(t * 1.5 + f.i) * .014 + f.sh.x * .3 + (this.wait ? Math.sin(t * 3 + f.i * 1.7) * .02 : 0);
    if (f.pop.x < .01) return;
    g.save(); g.translate(f.x, f.y); g.save(); g.beginPath(); g.rect(-200 * s, -420 * s, 500 * s, 426 * s); g.clip(); g.translate(0, up); g.rotate(turn); g.scale(s, s); spr(g, 'flg/pole');
    const w = Math.ceil(R[2] * q), h = Math.ceil((R[3] + 28) * q), c = this.oc?.width === w ? this.oc : (this.oc = canvas(w, h)), x = c.getContext('2d'), im = mip(n, this.fs), N = 14, cw = w / N, P = 6.4;
    if (im) {
      const A = a => Math.sin(a * P - t * 4.6 + f.i * 1.3) * Math.min(1, a * 1.7) * (5 + Math.min(9, Math.abs(f.sh.x) * 16 + f.up.x * 2)) * q;
      x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, w, h);
      for (let i = 0; i < N; i++) { const a = A(i / N), b = A((i + 1) / N); x.setTransform(1, (b - a) / cw, 0, 1, i * cw, 14 * q + a); x.drawImage(im, i * im.width / N, 0, im.width / N, im.height, 0, 0, cw + .8, R[3] * q); }
      x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-atop'; const L = w * TAU / P, o = ((t * 4.6 - f.i * 1.3) / TAU % 1 + 1) % 1; for (let j = -1; j < 2; j++) x.drawImage(this.fold ||= folds(), (o + j - 1 + .25) * L, 0, L + 1, h);
      soften(c, this.sc ||= canvas(R[2] / 2.4, (R[3] + 28) / 2.4), '#2A1730'); g.globalAlpha = .3; g.drawImage(this.sc, R[0] + 6, R[1] - 5, R[2], R[3] + 28); g.globalAlpha = 1; g.drawImage(c, R[0], R[1] - 14, R[2], R[3] + 28);
    }
    g.restore(); spr(g, 'flg/mound', 0, 0, s * Math.min(1, f.pop.x)); g.restore();
  }
  draw(g) {
    bg(g, 'flg/bg'); const s = this.fs, e = this.e, K = this.K, ky = this.ky;
    spr(g, 'flg/sun', W / 2, e.y + 60 * K); spr(g, 'flg/bunt', 0, V.top + 42);
    if (this.chord > 0) for (let i = 0; i < 3; i++) { const q = 1 - this.chord, r = (130 + q * 130 + i * 24) * K; g.save(); g.globalAlpha = this.chord * .7; g.strokeStyle = '#FFFDF4'; g.lineWidth = 7 - i; g.beginPath(); g.arc(W / 2, e.y + 60 * K, r, -2.75, -.39); g.stroke(); g.restore(); }
    spr(g, 'flg/h0', 0, this.H[0]); e.draw(g); spr(g, 'flg/keys', W / 2, ky, K);
    if (this.prs.x > .04) {   // 押された鍵盤。答えの時は、旗の色になる
      g.save(); g.translate(W / 2, ky); g.scale(K, K); const p = clamp(this.prs.x); for (const m of this.notes) { const x = kx(m) - 8.4; g.globalAlpha = p; g.fillStyle = this.color ? HUE[this.color] : '#EFE2CB'; g.beginPath(); g.roundRect(x, 31, 16.8, 21.5, [0, 0, 3, 3]); g.fill(); const r = g.createLinearGradient(0, 30, 0, 53); r.addColorStop(0, 'rgba(70,30,50,.5)'); r.addColorStop(.35, 'rgba(70,30,50,.12)'); r.addColorStop(1, 'rgba(70,30,50,0)'); g.fillStyle = r; g.fill(); } g.restore();
    }
    this.arm.draw(g); let k = 0; const R = ROWS[this.F.length];
    if (R.length === 1) spr(g, 'flg/h1', 0, this.H[1]);
    R.forEach((c, r) => { spr(g, 'flg/h' + Math.min(3, r + (R.length === 1 ? 2 : 1)), 0, this.G[r] - 6); for (let j = 0; j < c; j++) this.flag(g, this.F[k++]); });
    this.fx.draw(g);
    if (this.wait && !this.n && this.idle.t > 2.5) pointer(g, this.cur.x + 50 * s, this.cur.y - 100 * s, this.idle.t);   // 初めの1問は、正しい旗をさして見せる
  }
}
const HUE = { red: '#E2483D', yellow: '#F6C445', blue: '#3D7CC9', black: '#4A4652', green: '#3E9A5C', orange: '#F08A3C', purple: '#8A63B5', pink: '#F29BB0', brown: '#8C5A3C' };
/** 布のかげ。横に1つ分の波 */
function folds() { const c = canvas(256, 2), x = c.getContext('2d'); for (let i = 0; i < 256; i++) { const v = Math.sin(i / 256 * TAU); x.fillStyle = v > 0 ? `rgba(50,16,40,${v * .2})` : `rgba(255,255,255,${-v * .17})`; x.fillRect(i, 0, 1, 2); } return c; }
