// わおんの たまご。木のハープが和音を鳴らす。同じ音の卵をさわると、ひびが入って、だれかが生まれる
import { V, W, spr, rect, clamp, lerp, ease, rnd, sp, spring, Co, pick, shuffle, TAU, canvas, tween } from '../stage.js';
import { Actor, castFiles } from '../actors.js';
import { fx, note, say, now, talkLeft } from '../sound.js';
import { VOICE } from '../voices.js';
import { set, record } from '../store.js';
import { app } from '../app.js';
import { Level } from '../level.js';
import { Fx, pointer, Idle } from './common.js';
import { limb, at, pressed } from './lib_a.js';
import { stamp } from '../text.js';

const has = l => l.filter(i => i in VOICE), sayIf = (id, o) => id in VOICE ? say(id, o) : 0;
// 江口式の順番と和音。増やす順も同じ
const ORDER = ['red', 'yellow', 'blue', 'black', 'green', 'orange', 'purple', 'pink', 'brown'];
const CHORD = { red: [60, 64, 67], yellow: [60, 65, 69], blue: [59, 62, 67], black: [57, 60, 65], green: [62, 67, 71], orange: [64, 67, 72], purple: [65, 69, 72], pink: [67, 71, 74], brown: [67, 72, 76] };
const HUE = { red: '#E2483D', yellow: '#F6C445', blue: '#3D7CC9', black: '#4A4652', green: '#3E9A5C', orange: '#F08A3C', purple: '#8A63B5', pink: '#F29BB0', brown: '#8C5A3C' };
const WHITE = [57, 59, 60, 62, 64, 65, 67, 69, 71, 72, 74, 76];
// 目の位置 [x, y, 大きさ]、うでの位置、鳴き声、大きさ。tl: 体の絵についている しっぽの [根もと x, y, 体との さかい目]
const KID = {
  hiyoko: { e: [13, -10, 4.4], a: [30, 6], fx: 'ac_piyo', go: 'hop' }, pengin: { e: [11, -14, 4], a: [30, -2], fx: 'ac_kyu', go: 'waddle' }, fukurou: { e: [14, -13, 6.4], lid: [12.4, ['#CDA272']], a: [30, -2], fx: 'ac_hoo', go: 'fly' }, ahiru: { e: [13, -16, 4.2], a: [29, 6], fx: 'ac_gwa', go: 'waddle' }, kame: { e: [9, 6, 3.6], a: [27, 20], fx: 'ac_kyu', go: 'slow', rate: .75 }, wani: { e: [14, -28, 4.4], a: [27, 8], fx: 'ac_gao', go: 'hop', rate: 1.25 }, hebi: { e: [12, -20, 4], a: null, fx: 'ac_hyu', go: 'slow' }, kamereon: { e: [18, -18, 4.8], lid: [8.9, ['#A4D68A', '#F7B4C8', '#9CC6EC']], a: [25, 14], tl: [28, 26, [[33, -12], [30.5, -4], [29.5, 4], [28, 14], [26, 24], [25, 31], [28, 38]]], fx: 'ac_hyu', go: 'slow', rate: 1.3 },
  kyouryuu: { e: [14, -20, 4.6], a: [28, 10], tl: [30, 31, [[39, 2], [36.5, 8], [34.5, 16], [32, 23], [29, 31], [27, 36], [30, 44]]], fx: 'ac_gao', go: 'stomp', rate: .8, rare: 1 }, obake: { e: [11, -16, 4.6], a: [31, 2], fx: 'ac_hoo', go: 'float', rate: 1.4, rare: 1 }, kin: { e: [13, -10, 4.4], a: [30, 6], fx: 'ac_piyo', go: 'fly', rate: 1.2, rare: 1 }, futago: { fx: 'ac_piyo', go: 'hop', rare: 1 }, kuma: { fx: 'ac_gao', go: 'stomp', rate: .7, rare: 1 },
};
const COMMON = Object.keys(KID).filter(k => !KID[k].rare), RARE = Object.keys(KID).filter(k => KID[k].rare);
/** 生まれた子たちの、おわりの歌（きらきらぼし）。[拍, 音, 長さ]、和音は 赤=ド 黄=ファ 青=ソ のなかま */
// おわりの歌。昼は ちょうちょう、夜は きらきらぼし
const SONGS = [
  { spb: .42, n: [[0, 79], [1, 76], [2, 76, 2], [4, 77], [5, 74], [6, 74, 2], [8, 72], [9, 74], [10, 76], [11, 77], [12, 79], [13, 79], [14, 79, 2]], c: ['C', 'C', 'F', 'G', 'C', 'G', 'C', 'C'] },
  { spb: .46, n: [[0, 72], [1, 72], [2, 79], [3, 79], [4, 81], [5, 81], [6, 79, 2], [8, 77], [9, 77], [10, 76], [11, 76], [12, 74], [13, 74], [14, 72, 2]], c: ['C', 'C', 'F', 'C', 'F', 'C', 'G', 'C'] }], FAMILY = { C: ['red', 'orange', 'brown'], F: ['yellow', 'black', 'purple'], G: ['blue', 'green', 'pink'] };

class Egg {
  constructor(c, x, y, s) { this.c = c; this.x = x; this.y = y; this.s = s; this.st = 0; this.a = sp(0); this.h = sp(-420); this.q = sp(1); this.t = rnd(9); this.glow = 0; this.wait = 0; }
  hit(x, y) { return ((x - this.x) / (40 * this.s)) ** 2 + ((y - this.y) / (50 * this.s)) ** 2; }
  update(dt) { this.t += dt; if (this.wait > 0) { this.wait -= dt; return; } const o = this.h.x; spring(this.h, 0, 2.6, .55, dt); if (o < -8 && this.h.x >= -8 && !this.landed) { this.landed = 1; this.q.v -= 4; this.onLand?.(); } spring(this.a, 0, 2.4, .13, dt); spring(this.q, 1, 4.2, .3, dt); this.glow = Math.max(0, this.glow - dt * 1.4); }
  draw(g, halo) {
    if (this.wait > 0) return; const { c, s } = this, q = this.q.x; if (this.glow > .01) halo(g, this.x, this.y, 74 * s, this.glow, c); g.save(); g.translate(this.x, this.y + this.h.x + 48 * s); g.rotate(this.a.x * .3); g.scale(s * (2 - q), s * q); g.translate(0, -48);
    if (this.open) { spr(g, 'egg/in', 0, 2); this.kid?.draw(g); spr(g, 'egg/u_' + c, 0, 0); } else { spr(g, 'egg/e_' + c, 0, 0); if (this.st) spr(g, 'egg/k' + (this.st - 1), 0, 0); } g.restore();
  }
}
/** 生まれた子。からだ・うで・目・口を べつべつに動かす。頭に、卵のからをかぶる */
class Kid {
  constructor(n, c) { this.n = n; this.k = KID[n]; this.c = c; this.t = rnd(9); this.x = 0; this.y = 0; this.s = 1; this.r = sp(0); this.h = sp(0); this.q = sp(1); this.up = 0; this.sing = 0; this.arm = 0; this.blink = rnd(1, 4); this.hat = 1; this.v = Math.floor(rnd(3)); this.look = [0, 0]; this.fo = 0; this.tk = sp(0); if (n === 'kuma') this.ac = new Actor('bear', { s: .36, contact: 0 }); if (n === 'futago') this.tw = [new Kid('hiyoko', c), new Kid('hiyoko', c)]; }
  get id() { return this.n === 'kamereon' ? 'kamereon' + this.v : this.n; }
  call(v = .7) { fx(this.k.fx, { v, rate: (this.k.rate || 1) * rnd(.95, 1.06) }); this.sing = .45; }
  /** 羽や しっぽを、体につけて たたむ（1）／ひらく（0）。卵の中では、からの横から はみ出てしまう */
  fold(v) { this.fo = v; if (v) this.tk.x = v; this.tw?.forEach(k => k.fold(v)); }
  update(dt) { this.t += dt; spring(this.tk, this.fo, 3.6, .42, dt); spring(this.r, 0, 2.2, .2, dt); spring(this.h, 0, 3, .45, dt); spring(this.q, 1, 4, .3, dt); this.sing = Math.max(0, this.sing - dt); this.arm = Math.max(0, this.arm - dt); this.blink -= dt; if (this.blink < -.13) this.blink = rnd(1.6, 5); if (this.tw) for (const k of this.tw) { k.sing = this.sing; k.arm = this.arm; k.update(dt); } if (this.ac) { this.ac.mouth = this.sing > 0 ? 'A' : null; this.ac.open = 1; this.ac.aL = this.ac.aR = this.arm > 0 ? 2.4 + Math.sin(this.t * 16) * .3 : .42; this.ac.update(dt); } }
  draw(g) {
    const { k, id } = this, q = this.q.x, sing = this.sing > 0, u = 1 - this.tk.x; g.save(); g.translate(this.x, this.y + this.up + (this.down || 0) + 44 * this.s + this.h.x * .1); g.rotate(this.r.x * .25); g.scale(this.s * (2 - q), this.s * q); g.translate(0, -44); if (this.n === 'obake') g.globalAlpha *= .9;
    if (this.tw) { for (const [i, s] of [[0, -1], [1, 1]]) { g.save(); g.translate(s * lerp(7, 21, u), 8 + Math.sin(this.t * 7 + i * 2) * 2); g.scale(lerp(.6, .68, u), lerp(.6, .68, u)); this.tw[i].hat = i ? this.hat : 0; this.tw[i].bare(g); g.restore(); } g.restore(); return; }
    if (this.ac) { this.ac.x = 0; this.ac.y = -24; this.ac.draw(g); this.shell(g, -56, .9); g.restore(); return; } this.bare(g); g.restore();
  }
  bare(g) {
    const { k, id } = this, sing = this.sing > 0, w = this.arm > 0 ? Math.sin(this.t * 22) * .6 + .7 : this.fly ? Math.sin(this.t * 20) * .8 + .5 : Math.sin(this.t * 2.2) * .06, u = clamp(1 - this.tk.x, 0, 1.25); if (id === 'hebi' && u > .03) { spr(g, 'egg/a_hebi', lerp(-12, -31, Math.min(1, u)), 32, u, w * .8); }
    if (k.a) for (const s of [-1, 1]) { g.save(); g.translate(s * k.a[0] * lerp(.4, 1, Math.min(1, u)), k.a[1]); g.scale(-s * lerp(.25, 1, u), lerp(.25, 1, u)); g.rotate(w); spr(g, 'egg/a_' + id, 0, 0); g.restore(); } this.body(g, 'egg/c_' + id + (sing ? 'O' : ''), u);
    const [ex, ey, er] = k.e, hp = sing && this.arm > 0; g.fillStyle = g.strokeStyle = '#33262A'; g.lineWidth = er * .55; g.lineCap = 'round'; for (const s of [-1, 1]) { const x = s * ex, y = ey; if (hp || this.blink < 0) { if (k.lid) { g.fillStyle = k.lid[1][this.v] || k.lid[1][0]; g.beginPath(); g.arc(x, y, k.lid[0], 0, TAU); g.fill(); g.fillStyle = '#33262A'; } g.beginPath(); if (hp) g.arc(x, y + er * .5, er, Math.PI * 1.12, Math.PI * 1.88); else g.arc(x, y - er * .5, er, Math.PI * .14, Math.PI * .86); g.stroke(); } else { const lx = clamp(this.look[0], -1, 1) * er * .24, ly = clamp(this.look[1], -1, 1) * er * .24; g.beginPath(); g.ellipse(x + lx, y + ly, er * .92, er * 1.06, 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + lx - er * .28, y + ly - er * .38, er * .34, 0, TAU); g.fill(); g.fillStyle = '#33262A'; } }
    this.shell(g, { pengin: -38, fukurou: -40, ahiru: -39, kame: -15, wani: -50, hebi: -43, kamereon: -45, kyouryuu: -43, obake: -38 }[this.n] ?? -33, .8);
  }
  /** 体。しっぽが いっしょに描いてある子は、しっぽだけを 根もとへ縮める */
  body(g, n, u) {
    const T = this.k.tl; if (!T || u > .98) return spr(g, n, 0, 0); const [x, y, P] = T, cut = () => { P.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](a, b)); g.lineTo(99, P.at(-1)[1] + 20); g.lineTo(99, P[0][1] - 20); g.closePath(); };
    g.save(); g.beginPath(); g.rect(-99, -99, 198, 198); cut(); g.clip('evenodd'); spr(g, n, 0, 0); g.restore(); if (u < .04) return; g.save(); g.translate(x, y); g.scale(u, u); g.translate(-x, -y); g.beginPath(); cut(); g.clip(); spr(g, n, 0, 0); g.restore();
  }
  shell(g, y, s) { if (this.hat) { g.save(); g.translate(0, y - (1 - this.hat) * 60); g.rotate(.12 + this.r.v * .01); g.scale(s, s); spr(g, 'egg/t_' + this.c, 0, 12); g.restore(); } }
}

export default class {
  static files() { return ['bg', 'bgN', 'br', 'lf0', 'lf1', 'lf2', 'nestB', 'nestF', 'in', 'k0', 'k1', 'k2', 'chip0', 'chip1', 'chip2', 'mu0', 'mu1', 'mu2', 'take', 'peg', 'nt0', 'nt1', ...ORDER.flatMap(c => ['e_' + c, 't_' + c, 'u_' + c, 'f_' + c]), ...Object.keys(KID).filter(k => !['futago', 'kuma', 'kamereon'].includes(k)).flatMap(k => ['c_' + k, 'c_' + k + 'O', 'a_' + k]), ...[0, 1, 2].flatMap(i => ['c_kamereon' + i, 'c_kamereon' + i + 'O', 'a_kamereon' + i])].map(n => 'egg/' + n).concat('pnd/hand1', castFiles(['bear', 'panda'])); }
  static sounds() { return ['piano', 'harp', 'mbox', 'abass', 'aflu', ...'acrack0 acrack1 acrack2 aglow ac_piyo ac_gao ac_kyu ac_hoo ac_gwa ac_hyu sparkle plop apon ahop rustle ataiko'.split(' ').map(n => 'fx_' + n), ...has(['yatta', 'sugoi', 'baa', 'mitsuketa', 'dare', ...Object.keys(KID).map(k => 'e_' + k), ...ORDER.map(c => 'c_' + c)])]; }
  constructor() { this.fx = new Fx(); this.co = new Co(); this.idle = new Idle(5); this.t = 0; this.n = 0; this.lv = new Level('egg', [1, 1, 2, 3, 4]); this.buttons = [this.lv.button(0)]; this.E = []; this.K = []; this.P = new Actor('panda', { s: .37, contact: 0, rot: -.07 }); this.P.front = this.P.apart = true; this.hd = { Lx: sp(-94), Ly: sp(124), Rx: sp(70), Ry: sp(177), b: sp(-.5) }; this.cd = 9; this.joy = 0; this.huh = 0; this.str = WHITE.map((m, i) => ({ m, i, a: 0, t: 9, c: null })); this.hist = []; this.known = new Set(); this.rounds = 0; this.nt = Object.assign(sp(0), { to: 0 }); this.gl = {}; this.start(true); }
  get calm() { return 12; }
  layout() { this.oy = V.h - 880; this.P.x = 333; this.P.y = 548 + this.oy - 226 * this.P.s; }
  leave() { this.chordH?.forEach(h => h?.stop?.(.2)); }
  onLevel() { this.start(); }
  start(first) { this.co.clear(); this.E = []; this.ask = null; this.tw = 0; this.beat = undefined; this.S = []; for (const k of this.K) k.bye = 1; this.co.run(this.round(first)); }
  colors() { const n = this.lv.n, q = this.lv.q, f = set.flags || 3; return ORDER.slice(0, n === 1 ? 4 : n === 2 ? (q < 4 ? 2 : 3) : n === 3 ? clamp(Math.max(3, Math.min(f, 5)) + Math.floor(q / 4), 3, 5) : clamp(Math.max(5, f) + Math.floor(q / 4), 5, 9)); }
  /** 卵のならべ方。数が多いときは山につむ */
  seats(n) { const R = { 2: [[2]], 3: [[3]], 4: [[2, 0], [2, 1]], 5: [[2, 0], [3, 1]], 6: [[3, 0], [3, 1]], 7: [[3, 0], [4, 1]], 8: [[1, 0], [3, 1], [4, 2]], 9: [[2, 0], [3, 1], [4, 2]] }[n], s = n < 3 ? 1.22 : n === 3 ? 1.06 : n < 6 ? .92 : n < 8 ? .82 : .74, out = [], rows = R.length; R.forEach(([m], r) => { const y = 604 - (rows - 1 - r) * 62 * s + (rows > 1 ? 8 : 0); for (let i = 0; i < m; i++) out.push([W / 2 + (i - (m - 1) / 2) * 84 * s * (n < 3 ? 1.24 : n === 3 ? 1.12 : 1), y - Math.abs(i - (m - 1) / 2) * 5 * s, s]); }); return out; }
  *round(first) {
    while (true) {
      const C = this.colors(), seats = this.seats(C.length), cs = shuffle([...C]); this.E = cs.map((c, i) => { const e = new Egg(c, seats[i][0], seats[i][1] + this.oy, seats[i][2]); e.wait = .1 + i * .13; e.onLand = () => fx('plop', { v: .5, rate: .8 + i * .06 }); return e; }); yield .5 + C.length * .13; const N = this.lv.n === 1 ? this.rounds ? 4 : 3 : 3 + Math.min(3, Math.floor((this.lv.q + 1) / 2)); this.stools(N); this.rounds++; this.rareAt = this.rounds % 3 === 0 || Math.random() < .25 ? Math.floor(rnd(1, N)) : -1; if (this.lv.n > 1) yield* this.teach();
      if (this.lv.n === 1) yield* this.hatchAll(N); else for (let k = 0; k < N; k++) { yield* this.one(C, k); yield () => !talkLeft(); if (k < N - 1 && app.breath()) return; } yield* this.sing(); if (app.breath()) return; for (const k of this.K) k.bye = 1; for (const e of this.E) { e.bye = 1; e.h.v -= 380; } yield .5; this.nt.to = 1 - this.nt.to; fx('aglow', { v: .5 }); yield 1.4;
    }
  }
  /** はじめて出る色は、先に1つずつ歌って、音と色をむすびつける */
  *teach() { const L = this.E.filter(e => !this.known.has(e.c)).sort((a, b) => ORDER.indexOf(a.c) - ORDER.indexOf(b.c)), d = L.length > 4 ? .95 : 1.35; if (!L.length) return; yield .25; for (const e of L) { this.known.add(e.c); this.play(e.c, e); e.glow = 1.6; e.h.v -= 420; e.q.v -= 3; if (L.length < 5 && 'c_' + e.c in VOICE) say('c_' + e.c, { t: .42, v: .9 }); this.tw = this.t + d; yield () => this.t > this.tw; } this.tw = 0; yield .35; }
  /** 出す和音。おなじ色が3回つづかないように、いちばん新しい色は少し多めに */
  target(C) { const L = this.hist.slice(-2); let c; do { c = Math.random() < .2 ? C[C.length - 1] : pick(C); } while (L.length === 2 && L[0] === c && L[1] === c || !this.E.some(e => e.c === c && !e.open)); this.hist.push(c); return c; }
  /** ★1：いくつ いっしょにさわっても、それぞれ割れる */
  *hatchAll(N) { this.left = N; this.born = 0; this.ask = { free: 1 }; this.t1 = this.t; this.gi = 0; yield () => this.born >= N; this.ask = null; yield .6; }
  *baby(e) { yield* this.hatch(e, Math.random() < .14, true); const n = new Egg(e.c, e.x, e.y, e.s); n.onLand = () => fx('plop', { v: .5 }); this.E[this.E.indexOf(e)] = n; this.born++; }
  /** すわる場所を、生まれる数だけ用意する。空いたいすで、あと何人かが分かる */
  stools(n) { const P = { 3: [[92, 0], [196, 1], [300, 0]], 4: [[54, 0], [148, 1], [245, 1], [339, 0]], 5: [[46, 0], [121, 1], [196, 0], [271, 1], [346, 0]], 6: [[42, 0], [104, 1], [166, 0], [228, 1], [290, 0], [351, 1]] }[n]; this.S = P.map(([x, f], i) => ({ x, y: (f ? 834 : 784) + this.oy - V.bot * .35, i, k: (i * 2 + this.rounds) % 3, s: sp(0), q: sp(1), w: .15 + i * .09, used: 0 })); }
  *one(C, k) {
    const c = this.target(C); this.miss = this.gi = 0; this.seq = null; yield () => !talkLeft(); yield* this.cue(c); yield .3; this.ask = { c }; this.idle.touch(); this.t1 = this.t; while (true) { this.got = null; const t0 = this.t; yield () => this.got || this.t > t0 + 7 && this.idle.t < 30 && !this.hint; if (!this.got) { yield* this.cue(c); continue; } const e = this.got; this.gi++; if (e.led && e.c !== c) { yield 1; continue; } if (e.c === c) { this.ask = null; this.joy = 1.7; this.P.hop(.9); record(!this.miss); this.lv.win(!this.miss); yield* this.hatch(e, this.rareAt === k); yield* this.refill(C); return; } this.miss++; this.lv.miss(); this.huh = 1.1; yield 1.1; yield* this.cue(c); this.E.forEach(q => { q.tell = q.c === c ? Math.min(1, this.miss * .5) : 0; }); }
  }
  *refill(C) { const have = new Set(this.E.filter(e => !e.open).map(e => e.c)); for (const e of this.E) if (e.open && e.done) { const n = new Egg(e.c, e.x, e.y, e.s); n.onLand = () => fx('plop', { v: .5 }); this.E[this.E.indexOf(e)] = n; } this.E.forEach(e => { e.tell = 0; }); yield .55; }
  /** パンダが指揮ぼうをふりおろすと、ハープが鳴る */
  *cue(c) { this.cd = 0; yield .24; this.play(c); }
  /** 和音を鳴らす。from があれば、その卵が歌う。なければ木のハープが鳴る */
  play(c, from) { this.chordH?.forEach(h => h?.stop?.(.24)); const N = CHORD[c]; this.chordH = N.map(m => note('piano', m, { v: .5 })); if (!from) { N.forEach((m, i) => { note('harp', m + 12, { t: .05 + i * .07, v: .14 }); }); for (const s of this.str) if (N.includes(s.m)) { s.t = 0; s.a = 7; s.c = null; } this.fall(N); } else { from.glow = 1; from.a.v += 6; for (const s of this.str) if (N.includes(s.m)) { s.t = 0; s.a = 4; s.c = HUE[c]; } } }
  sx(i) { return 112 + i * 16.4; } sTop(i) { const x = this.sx(i), P = [[92, 243], [112, 236], [134, 230], [182, 243], [228, 265], [252, 266], [276, 264], [292, 256], [312, 240]]; let j = 0; while (j < P.length - 2 && P[j + 1][0] < x) j++; return lerp(P[j][1], P[j + 1][1], clamp((x - P[j][0]) / (P[j + 1][0] - P[j][0]))) + this.oy; } sBot(i) { return 588 - (i / 11) ** 2 * 16 + this.oy; }
  /** 弦から、金の音符が巣へ おりてくる */
  fall(N) { for (const s of this.str) if (N.includes(s.m)) for (let j = 0; j < 2; j++) this.fx.add({ k: 'f', n: 'egg/nt' + (s.i + j) % 2, x0: this.sx(s.i), y0: lerp(this.sTop(s.i), this.sBot(s.i), .28 + j * .22), x1: W / 2 + rnd(-110, 110), y1: 590 + this.oy + rnd(-30, 20), w: rnd(TAU), life: 1.35 + j * .2, step() { }, draw: (g, p, q) => { const e = ease.sine(q), x = lerp(p.x0, p.x1, e) + Math.sin(q * 6 + p.w) * 12, y = lerp(p.y0, p.y1, e * e); spr(g, p.n, x, y, .92 * ease.back(clamp(q * 6)), Math.sin(q * 6 + p.w) * .3, 1, 1, clamp((1 - q) * 5)); } }); }
  orb(c) { const m = canvas(128, 128), q = m.getContext('2d'), h = q.createRadialGradient(64, 64, 0, 64, 64, 64); h.addColorStop(0, c + '1)'); h.addColorStop(.3, c + '.6)'); h.addColorStop(.65, c + '.18)'); h.addColorStop(1, c + '0)'); q.fillStyle = h; q.fillRect(0, 0, 128, 128); return m; }
  halo = (g, x, y, r, a, c) => { const b = this.gl[c] ||= this.orb(`rgba(${parseInt(HUE[c].slice(1, 3), 16)},${parseInt(HUE[c].slice(3, 5), 16)},${parseInt(HUE[c].slice(5), 16)},`); g.save(); g.globalAlpha = a * .8; g.drawImage(b, x - r, y - r, r * 2, r * 2); g.globalAlpha = a * .7; const d = this.gl.dot ||= this.orb('rgba(255,244,196,'); g.drawImage(d, x - r * .9, y - r * .9, r * 1.8, r * 1.8); g.restore(); };

  // ---- さわる
  down(f) {
    this.idle.touch(); this.n++; for (const k of [...this.K].reverse()) if (Math.hypot(f.x - k.x, f.y - k.y - k.up) < 40 * Math.max(.7, k.s)) return this.poke(k); const y = f.y - this.oy;
    if (this.P.hit(f.x, f.y, 4) && !this.E.some(e => !e.open && e.hit(f.x, f.y) < 1)) return this.panda();
    let m = null, d = 1.7; for (const e of this.E) if (!e.open && !(e.wait > 0)) { const q = e.hit(f.x, f.y); if (q < d) { d = q; m = e; } } if (!m && this.lv.n === 1) m = this.E.filter(e => !e.open && !(e.wait > 0)).sort((a, b) => a.hit(f.x, f.y) - b.hit(f.x, f.y))[0]; if (!m) { if (y > 230 && y < 560) return this.strum(f); this.K.forEach(k => { k.h.v -= 120; }); return; }
    if (this.lv.n === 1) { if (m.st >= 3) return; const T = now(); if (T - (this.chT ?? -9) > .16) { this.chT = T; this.play(m.c, m); } else m.glow = 1; m.a.v += 5; m.q.v -= 3; this.crack(m); return; }
    if (!this.ask || this.got) { m.a.v += 6; m.q.v -= 2; if (this.tw) { this.play(m.c, m); this.tw = this.t + 1; } else fx('plop', { v: .3, rate: .9 + ORDER.indexOf(m.c) * .07 }); return; } this.got = m; m.led = this.lv.n === 2 && this.hint === m; if (m.c !== this.ask.c) { this.play(m.c, m); m.a.v += 9; m.q.v -= 2; }
  }
  /** ★1：ひびが1つすすむ */
  crack(m) { if (!this.ask || !this.left && m.st === 2) return; m.st++; m.own = 0; this.cd = .24; if (m.st === 3) { this.joy = 1.4; this.P.hop(.8); } fx('acrack' + (m.st - 1), { v: .8 }); this.chips(m, 3); if (m.st === 3) { this.left--; this.co.run(this.baby(m)); } }
  /** ★1：1回さわった卵は、中の子が、自分でも割っていく。1回のタッチでも、かならず生まれる */
  push(e, dt) { if (!e.st || e.st > 2 || e.open || !this.left && e.st === 2) return; const o = e.own || 0; e.own = o + dt; if (o < 1.1 && e.own >= 1.1 || o < 1.6 && e.own >= 1.6) { e.a.v += o < 1.3 ? 5 : -6; e.q.v -= 1.6; fx('rustle', { v: .22, rate: 1.3 }); } if (e.own > 2) { if (e.st === 2) this.play(e.c, e); e.a.v += 5; e.q.v -= 3; this.crack(e); } }
  /** パンダにさわると、もう一度ふってくれる。問題がない時は、弦を端からかき鳴らす */
  panda() { this.P.hop(.7); this.cd = 0; if (this.ask?.c) this.play(this.ask.c); else for (const s of this.str) { note('harp', s.m, { v: .3, t: s.i * .045 }); s.t = -s.i * .045; s.a = 6; s.c = null; } }
  strum(f) { const i = clamp(Math.round((f.x - 112) / 16.4), 0, 11), s = this.str[i]; s.t = 0; s.a = 6; s.c = null; note('harp', s.m, { v: .5 }); f.str = i; }
  move(f) { if (f.str === undefined) return; const i = clamp(Math.round((f.x - 112) / 16.4), 0, 11); if (i !== f.str) this.strum(f); }
  up(f) { if (f.str !== undefined && f.dist < 12 && this.ask?.c) this.play(this.ask.c); }
  twinkle(x, y) { this.fx.add({ k: 'f', x, y, life: .7, step() { }, draw: (g, p, q) => { const s = Math.sin(q * Math.PI) * 6.5; g.save(); g.translate(p.x, p.y); g.rotate(q); g.fillStyle = '#FFF6C8'; g.beginPath(); for (let j = 0; j < 8; j++) g.lineTo(Math.cos(j * Math.PI / 4) * (j % 2 ? s * .26 : s), Math.sin(j * Math.PI / 4) * (j % 2 ? s * .26 : s)); g.fill(); g.restore(); } }); }
  poke(k) { if (k.seat) k.seat.q.v -= 3; k.call(.7); k.arm = .8; k.h.v -= 420; k.q.v -= 3; if (k.n === 'kamereon') { k.v = (k.v + 1) % 3; fx('sparkle', { v: .3 }); } if (k.n === 'kyouryuu') this.quake = .4; this.fx.kana('♪', k.x + rnd(-14, 14), k.y - 60 * k.s, 24, HUE[k.c], { life: .9 }); }
  chips(e, n) { for (let i = 0; i < n; i++) { const a = rnd(-2.8, -.3); this.fx.add({ k: 'f', n: 'egg/chip' + Math.floor(rnd(3)), x: e.x + rnd(-14, 14), y: e.y - 6, vx: Math.cos(a) * rnd(60, 190), vy: Math.sin(a) * rnd(120, 260), r: rnd(TAU), w: rnd(-9, 9), life: .9, step: (p, dt) => { p.vy += 760 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.w * dt; }, draw: (g, p, q) => spr(g, p.n, p.x, p.y, e.s, p.r, 1, 1, clamp((1 - q) * 4)) }); } }

  // ---- 生まれる
  *hatch(e, rare, fast) {
    const c = e.c; if (!fast) { this.play(c, e); e.glow = 1.6; for (let i = 0; i < 3; i++) { yield i ? .34 : .16; e.st = i + 1; e.a.v += (i % 2 ? -1 : 1) * 7; e.q.v -= 2.4; fx('acrack' + i, { v: .8 }); this.chips(e, 3 + i); } yield .3; } else yield .22;
    const names = rare ? RARE : COMMON; if (!this.pool?.[rare ? 1 : 0]?.length) (this.pool ||= [[], []])[rare ? 1 : 0] = shuffle([...names]); const n = this.pool[rare ? 1 : 0].shift(), k = new Kid(n, c); e.open = 1; e.kid = k; k.s = .9; k.up = 60; k.hat = 0; k.fold(1); e.q.v += 6; fx('apon', { v: .8 }); if (rare) { fx('sparkle', { v: .6 }); this.fx.rain(16); } this.chips(e, 6); e.glow = 1.4;
    this.fx.add({ k: 'f', x: e.x, y: e.y - 20 * e.s, life: 1.3, step() { }, draw: (g, p, q) => { if (q > .92) return; const h = Math.sin(clamp(q * 1.05) * Math.PI), x = p.x + Math.sin(q * 3) * 26, y = p.y - h * 150 * e.s, n = 'egg/f_' + c; this.shade(g, n, x + 3 + h * 5, y + 6 + h * 9, e.s, q * 7, .42 - h * .14); spr(g, n, x, y, e.s, q * 7); } });
    yield* tween(.42, q => { k.up = lerp(60, -16, q); if (q > .9 && k.fo && n !== 'hebi') k.fold(0); }, ease.back); k.call(.9); k.arm = 1; { const l = talkLeft(); if (l < 2.2) sayIf('e_' + n, { t: l ? l + .1 : .25, over: 1 }); /* いくつも いっしょに生まれたら、名前は順番に */ } yield .75; k.hat = 1; k.q.v -= 4; fx('ahop', { v: .5 }); yield .35;
    // 卵から出て、草の上の なかまの所へ
    const o = k.up; k.fold(0); e.kid = null; k.x = e.x; k.y = e.y; k.s = .9 * e.s; const st = this.S.find(q => !q.used) || this.S[0], seat = [st.x, st.y - 40, .86]; st.used = 1; k.seat = st; this.K.push(k); fx('ahop', { v: .5 }); const x0 = k.x, y0 = k.y + o * e.s; k.up = 0; e.gone = .01; yield* tween(.62, q => { k.x = lerp(x0, seat[0], q); k.y = lerp(y0, seat[1], q) - Math.sin(q * Math.PI) * 130; k.s = lerp(.9 * e.s, seat[2], q); k.r.x = Math.sin(q * Math.PI) * 1.4 * (seat[0] < x0 ? -1 : 1); }, ease.lin); k.q.v -= 5; k.h.v = 0; st.q.v -= 7; fx('ahop', { v: .4, rate: .8 }); fx('plop', { v: .3, rate: .8 }); e.done = 1; if (k.n === 'kyouryuu' || k.n === 'kuma') { fx('ataiko', { v: .6 }); this.quake = .35; }
  }
  // ---- おわりの歌。みんなで、自分の和音を歌う
  *sing() {
    const L = this.K.filter(k => !k.bye); if (!L.length) return; yield .5; const { spb, n: LINE, c: CH } = SONGS[this.nt.to], t0 = now() + .15, who = f => { const a = L.filter(k => FAMILY[f].includes(k.c)); return a.length ? a : null; }; const ev = [...LINE.map(([b, m, d]) => ({ b, f: t => { note('mbox', m, { t, v: .62 }); note('aflu', m, { t, v: .36, dur: spb * (d || 1) * .94 }); } })), ...CH.flatMap((c, i) => [{ b: i * 2, f: t => { const a = who(c), col = a ? pick(a).c : FAMILY[c][0]; CHORD[col].forEach(m => note('piano', m, { t, v: .34, dur: spb * 1.9 })); note('abass', { C: 48, F: 41, G: 43 }[c], { t, v: .6, dur: spb * 1.8 }); }, g: () => { for (const k of who(c) || [L[i % L.length]]) { k.call(.22); k.arm = .5; k.h.v -= 380; k.r.v += rnd(-6, 6); } const a = who(c); if (a) for (const s of this.str) if (CHORD[a[0].c].includes(s.m)) { s.t = 0; s.a = 6; s.c = HUE[a[0].c]; } } }, { b: i * 2 + 1, f: t => note('harp', CHORD[FAMILY[c][0]][2] + 12, { t, v: .2 }), g: () => L.forEach(k => { k.h.v -= 90; }) }])].sort((a, b) => a.b - b.b); let i = 0, j = 0; const G = ev.filter(e => e.g);
    while (i < ev.length || j < G.length) { const p = (now() - t0) / spb; this.beat = p; while (i < ev.length && ev[i].b < p + .12 / spb) { ev[i].f(Math.max(0, (ev[i].b - p) * spb)); i++; } while (j < G.length && G[j].b <= p) G[j++].g(); yield 0; } this.beat = undefined; yield 1; this.joy = 1.8; this.P.hop(1); this.fx.rain(20); L.forEach(k => { k.arm = 1.4; k.h.v -= 520; k.sing = .8; }); fx('sparkle', { v: .4 }); yield 1.4;
  }

  update(dt) {
    this.t += dt; this.co.update(dt); this.fx.update(dt); for (const s of this.str) s.t += dt; for (const e of this.E) { e.update(dt); e.kid?.update(dt); if (e.open && e.done || e.bye) e.fade = Math.min(1, (e.fade || 0) + dt * 3); if (this.lv.n === 1 && this.ask) this.push(e, dt); if (e.tell && !e.open && this.ask) { e.glow = Math.max(e.glow, (.5 + Math.sin(this.t * 6) * .32) * e.tell); if (e.tell === 1 && Math.random() < dt * 1.2) e.a.v += 4; } } this.quake = Math.max(0, (this.quake || 0) - dt);
    for (const k of this.K) { k.update(dt); if (k.bye) { k.up -= 420 * dt * (k.byT = (k.byT || .2) + dt * 2); k.fly = 1; } else { if (k.n === 'obake') k.up = -8 + Math.sin(this.t * 2 + k.t) * 5; if (k.n === 'fukurou' || k.n === 'kin') k.fly = k.arm > 0; k.look = [Math.sin(this.t * .5 + k.v), -.6]; if (Math.random() < dt * .12) { k.h.v -= 160; k.arm = .4; } } } for (const s of this.S) { if (s.w > 0) { s.w -= dt; continue; } if (!s.on) { s.on = 1; s.s.v = 9; fx('pop2', { v: .16, rate: .8 + s.i * .07 }); } spring(s.s, 1, 3, .42, dt); spring(s.q, 1, 3.4, .25, dt); } for (const k of this.K) if (k.seat && !k.bye) { k.down = (1 - k.seat.q.x) * 26; if (k.n === 'kin' && Math.random() < dt * 5) this.twinkle(k.x + rnd(-34, 34), k.y + rnd(-44, 30)); } this.K = this.K.filter(k => !(k.bye && k.y + k.up < -80)); this.idle.update(dt); this.moveP(dt); this.guide(dt); spring(this.nt, this.nt.to, .42, 1, dt);
  }
  /** お手本の指。★1は、まだ割れていない卵。★2は、ハープを聞いたあと、卵を順に歌わせて、さいごは答えの卵で止まる。★3・★4は、もう一度聞けるハープと、えらぶ動きだけで、答えは言わない（2回まちがえた時だけ、答えを指す） */
  guide(dt) {
    const n = this.lv.n, a = this.ask, w = n === 1 ? this.n ? 2.6 : .9 : n === 2 ? this.gi ? 1.7 : 2.4 : this.miss > 1 ? 2.4 : 6.6, L = this.E.filter(q => !q.open && !(q.wait > 0) && q.st < 3);
    if (!a || !L.length || this.got || this.idle.t < w && this.n || !this.n && this.t - (this.t1 || 0) < w) { this.hint = null; this.demo = 0; return; }
    if (this.hint && (this.hs += dt) > (this.hint.sweep ? 2.7 : 1.5)) { this.gi++; this.hint = null; } if (!this.hint || this.hint.open) { this.hint = this.point(L, a.c); this.hs = 0; }
    const e = this.hint; if (e.sweep) { const X = L.map(q => q.x), q = clamp((this.hs - .3) / 2); e.x = lerp(Math.min(...X), Math.max(...X), ease.sine(q)); for (const o of L) if (Math.abs(o.x - e.x) < 14 && !(o.gw > this.t)) { o.gw = this.t + 1; o.a.v += 3.4; o.q.v -= 1; } return; }
    if (this.demo > 7 || !pressed(this.hs, dt)) return; this.demo++; if (e.harp) { this.cd = .24; this.play(a.c); return; } if (n === 1) this.cd = .24; this.play(e.c, e); e.q.v -= 2; if (n === 1 && !this.n && !e.st) this.crack(e);
  }
  point(L, c) {
    const n = this.lv.n, harp = { harp: 1, x: 210, y: (n > 2 ? 330 : 420) + this.oy }, ans = L.find(q => q.c === c); if (n === 1) { const M = L.filter(q => !q.st && q !== this.lastH); return this.lastH = M[0] || L.find(q => q.st) || L[0]; }
    if (this.miss > 1 && ans) return ans; if (n > 2) return this.gi % 2 ? { sweep: 1, x: 0, y: Math.max(...L.map(q => q.y)) + 8 } : harp;
    this.seq ||= [...shuffle(L.filter(q => q.c !== c)), ans, ans, harp].filter(Boolean); const q = this.seq[this.gi % this.seq.length]; return q.open ? harp : q;
  }
  draw(g) {
    const oy = this.oy, sh = this.quake ? Math.sin(this.t * 60) * this.quake * 6 : 0; g.save(); g.translate(0, sh); const na = clamp(this.nt.x); if (na < 1) spr(g, 'egg/bg', 0, oy); if (na > 0) { spr(g, 'egg/bgN', 0, oy, 1, 0, 1, 1, na); const G = this.gl.dot ||= this.orb('rgba(255,244,196,'); g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .26 * na; g.drawImage(G, W / 2 - 200, 596 + oy - 150, 400, 300); g.restore(); } this.strings(g); this.drawP(g); spr(g, 'egg/nestB', W / 2 + 4, 618 + oy); for (const e of this.E) { if (e.fade) { g.save(); g.globalAlpha = 1 - e.fade; e.draw(g, this.halo); g.restore(); } else e.draw(g, this.halo); } spr(g, 'egg/nestF', W / 2 + 4, 622 + oy);
    const ly = V.top + Math.min(0, oy * .3); this.leaves(g, 'egg/br', 0, ly, 0, na); this.leaves(g, 'egg/lf0', 60, ly + 40, Math.sin(this.t * .6) * .02, na); this.leaves(g, 'egg/lf1', 330, ly + 26, Math.sin(this.t * .7 + 1) * .02, na); this.leaves(g, 'egg/lf2', 200, ly + 2, Math.sin(this.t * .8 + 2) * .025, na); for (const f of [0, 1]) { for (const s of this.S) if (s.on && (s.y > this.S[0].y) == f) na > .02 && this.halo(g, s.x, s.y + 6, 50, .5 * na * clamp(s.s.x), ['orange', 'red', 'purple'][s.k]), spr(g, 'egg/mu' + s.k, s.x, s.y + 40 * (1 - s.s.x * s.q.x), 1, 0, s.s.x * (2 - s.q.x), Math.max(.01, s.s.x * s.q.x)); for (const k of this.K) if ((k.seat && k.seat.y > this.S[0]?.y || 0) == f) { if (k.n === 'kin') this.halo(g, k.x, k.y - 4, 70, .75, 'yellow'); k.draw(g); } } if (na > .02) this.flies(g, na); this.fx.draw(g); g.restore();
    if (this.hint?.sweep) { const q = clamp(this.hs * 4) * clamp((2.7 - this.hs) * 4); spr(g, 'pnd/hand1', this.hint.x + 21, this.hint.y + 46 + Math.sin(this.hs * 5) * 2, .64, .1, 1, 1, q); } else if (this.hint) pointer(g, this.hint.x, this.hint.y, this.hs);
  }
  /** 回りながら飛ぶ物の影。絵に焼きこむと、影の向きまで回ってしまう */
  shade(g, n, x, y, s, r, a) { const [x0, y0, w, h] = rect(n), m = 14; g.save(); g.translate(x, y); g.rotate(r); g.scale(s, s); g.globalAlpha *= a; stamp(g, n + 'S', x0 - m, y0 - m, w + m * 2, h + m * 2, q => { q.shadowColor = '#2A1A30'; q.shadowBlur = 7 * V.k; q.shadowOffsetX = 600 * V.k; spr(q, n, -600, 0); }); g.restore(); }
  /** 上の葉。夜は、青くかげった絵を重ねる */
  leaves(g, n, x, y, r, a) { g.save(); g.translate(x, y); g.rotate(r); if (a < 1) spr(g, n, 0, 0); if (a > 0) { const [x0, y0, w, h] = rect(n); g.globalAlpha = a; stamp(g, n + 'N', x0, y0, w, h, q => { spr(q, n, 0, 0); q.globalCompositeOperation = 'source-atop'; q.fillStyle = 'rgba(16,30,84,.60)'; q.fillRect(x0, y0, w, h); }); } g.restore(); }
  /** 夜のほたる。ゆっくり まわりながら、またたく */
  flies(g, a) { const G = this.gl.fly ||= this.orb('rgba(214,240,120,'), t = this.t; g.save(); for (let i = 0; i < 11; i++) { const x = W / 2 + Math.sin(t * (.21 + i * .017) + i * 2.4) * 178, y = this.oy + 520 + Math.sin(t * (.27 + i * .021) + i * 1.7) * 96 + (i % 4) * 62, k = a * clamp(.62 + .5 * Math.sin(t * (1.1 + i * .13) + i * 3)); g.globalCompositeOperation = 'lighter'; g.globalAlpha = k * .8; g.drawImage(G, x - 17, y - 17, 34, 34); g.globalCompositeOperation = 'source-over'; g.globalAlpha = k; g.fillStyle = '#FBFFD2'; g.beginPath(); g.arc(x, y, 2.3, 0, TAU); g.fill(); } g.restore(); }
  strings(g) { g.lineCap = 'round'; for (const s of this.str) { const x = this.sx(s.i), y0 = this.sTop(s.i), y1 = this.sBot(s.i), a = s.t < 0 ? 0 : s.a * Math.exp(-s.t * 2.6), d = a * Math.sin(s.t * 70 + s.i), q = clamp(a / 5); g.strokeStyle = 'rgba(80,60,40,.25)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 3, y0 + 3); g.quadraticCurveTo(x + d * 2 + 3, (y0 + y1) / 2, x + 3, y1); g.stroke(); if (q > .02) { g.strokeStyle = s.c || '#FFAE2B'; g.globalAlpha = q * .34; g.lineWidth = 13; g.beginPath(); g.moveTo(x, y0); g.quadraticCurveTo(x + d * 2, (y0 + y1) / 2, x, y1); g.stroke(); g.globalAlpha = q * .75; g.lineWidth = 6.5; g.beginPath(); g.moveTo(x, y0); g.quadraticCurveTo(x + d * 2, (y0 + y1) / 2, x, y1); g.stroke(); g.globalAlpha = 1; } g.strokeStyle = q > .1 ? '#FFFBEA' : s.i % 7 === 2 ? '#E9B8A0' : '#F6EBD2'; g.lineWidth = 2.2 + q * 1.4; g.beginPath(); g.moveTo(x, y0); g.quadraticCurveTo(x + d * 2, (y0 + y1) / 2, x, y1); g.stroke(); spr(g, 'egg/peg', x, y0); } }
  /** 指揮のパンダ。腕と、ささの指揮ぼう */
  drawP(g) { const P = this.P, h = this.hd; P.draw(g); const [rx, ry] = at(P, h.Rx.x, h.Ry.x), [x, y] = at(P, h.Lx.x, h.Ly.x); limb(g, P, 'R', rx, ry, -5); spr(g, 'egg/take', x, y - 3 * P.s, P.s * 1.4, h.b.x); limb(g, P, 'L', x, y, 5); }
  moveP(dt) {
    const P = this.P, h = this.hd, t = this.cd += dt; this.joy = Math.max(0, this.joy - dt); this.huh = Math.max(0, this.huh - dt); let L = [-94, 124 + Math.sin(this.t * 2.1) * 3], R = [70, 177], b = -.42 + Math.sin(this.t * 1.3) * .06, hz = 3.4;
    if (this.beat !== undefined) { const u = Math.sin(this.beat * Math.PI); L = [-92 - 14 * u, 76 + 40 * u]; R = [92 - 14 * u, 76 - 40 * u]; b = -.35 - .5 * u; hz = 4.6; } else if (this.joy > 0) { const u = Math.sin(this.t * 13) * 12; L = [-84, 26 + u]; R = [84, 26 - u]; b = -.15; } else if (t < .24) { L = [-84, 26]; b = .15; hz = 5; } else if (t < .62) { L = [-116, 118]; b = -1.45; hz = 6.5; } else if (this.huh > 0) { R = [72, 60]; }
    for (const [k, v] of [['Lx', L[0]], ['Ly', L[1]], ['Rx', R[0]], ['Ry', R[1]], ['b', b]]) spring(h[k], v, hz, .62, dt);
    P.eyes = this.joy > 0 || this.beat !== undefined ? 'happy' : 'open'; P.mouth = this.joy > 0 || this.beat !== undefined ? 'A' : this.huh > 0 ? 'O' : null; P.open = .9; P.hr = this.huh > 0 ? .2 : this.beat !== undefined ? Math.sin(this.beat * Math.PI) * .12 : t < .24 ? .08 : t < .62 ? -.1 : 0; P.lean = t > .24 && t < .62 ? -.09 : 0;
    const e = this.got || this.E.find(q => q.glow > .5 || q.kid); P.look = e ? { x: e.x, y: e.y - 20 } : t < .9 ? { x: 200, y: 400 + this.oy } : { x: W / 2 + Math.sin(this.t * .7) * 60, y: 600 + this.oy }; P.update(dt);
  }
}
