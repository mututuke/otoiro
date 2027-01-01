// アイスやさん。アイスを、ばねのように ゆれる塔に積む
//   ★1 どこまでも高く。たおれると、お客の顔に ★2 「3こ ちょうだい」 ★3 2つの味・あと いくつ？ ★4 お金と おつり
import { V, W, spr, load, drop, has, clamp, lerp, ease, rnd, sp, spring, Co, TAU, tween, pick, shuffle } from '../stage.js';
import { Actor, castFiles } from '../actors.js';
import { len, talkLeft } from '../sound.js';
import { stamp } from '../text.js';
import { app } from '../app.js';
import { Level } from '../level.js';
import { Fx, Idle } from './common.js';
import { fx, note, speak, follow, talk, glyph, num, glow, bubble, point, sweep, Nudge, Bgm, step, arc } from './lib_c.js';

/** 数のあとの「こ」。小さく太く書くと「＝」に見えるので、はねと、下の線の ふくらみを大きくした形で書く */
const ko1 = (g, x, y, size, c = '#7A4A2C') => { g.save(); g.translate(x, y); g.scale(size / 60, size / 60); stamp(g, 'ice_ko' + c, -44, -44, 88, 88, q => { q.scale(.6, .6); q.translate(-50, -50); q.lineCap = q.lineJoin = 'round'; q.strokeStyle = c; q.lineWidth = 16.5; q.beginPath(); q.moveTo(24, 22); q.quadraticCurveTo(48, 27, 77, 17); q.quadraticCurveTo(76, 28, 60, 39); q.moveTo(24, 58); q.quadraticCurveTo(10, 88, 50, 88); q.quadraticCurveTo(70, 88, 84, 79); q.stroke(); }); g.restore(); };
const FLV = ['ichigo', 'banira', 'choko', 'meron', 'souda', 'budou'], P = 36, G = 900;
/** 積んだアイス。1つずつが、下のアイスの上で、ばねのように傾く */
class Tower {
  constructor(x, y, o = {}) { Object.assign(this, { x, y, s: 1, cap: 10, j: [], pend: [], lean: 0, sway: sp(0) }, o); this.K = 0; }
  get n() { return this.j.length; }
  add(f, kick = 1) { const j = { f, a: rnd(-.05, .05) * kick, v: rnd(-1.4, 1.4) * kick, r: rnd(-.045, .045) * kick, sq: sp(0), t: 0 }; this.j.push(j); this.hit(this.n - 1, 1); for (let i = 0; i < this.n - 1; i++) this.j[i].v += rnd(-.22, .22) * kick * (i ? .5 : 1); return j; }
  /** のった重さが、上から下へ伝わる */
  hit(i, v) { for (let k = i, d = 0; k >= 0; k--, d++) this.pend.push({ i: k, t: d * .028, v: v * 8.5 * .8 ** d }); }
  /** 台の上の点から、順番に位置を出す */
  pts() { let x = this.x, y = this.y - 13 * this.s, th = 0; const o = []; for (const j of this.j) { th += j.a; const d = P * this.s * (o.length ? 1 : .55) * (1 - j.sq.x * .035); x += Math.sin(th) * d; y -= Math.cos(th) * d; o.push({ x, y, r: th }); } return o; }
  top() { const p = this.pts().at(-1); return p || { x: this.x, y: this.y - 6 * this.s, r: 0 }; }
  /** くずれる時は、くずれる所の番号を返す */
  update(dt) {
    for (const j of this.j) { j.t += dt; spring(j.sq, 0, 4.4, .2, dt); } for (const p of this.pend) { p.t -= dt; if (p.t <= 0 && this.j[p.i]) this.j[p.i].sq.v += p.v; } this.pend = this.pend.filter(p => p.t > 0);
    const n = this.n; if (!n) return -1; const c = this.cap, K = G * P * c * c * .82, H = 3, h = Math.min(dt, .034) / H;
    for (let q = 0; q < H; q++) {
      const X = [0], Y = [0]; let th = 0; for (const j of this.j) { th += j.a; X.push(X.at(-1) + Math.sin(th) * P); Y.push(Y.at(-1) + Math.cos(th) * P); }
      for (let i = 0; i < n; i++) { let T = 0, I = P * P * .5; for (let k = i + 1; k <= n; k++) { const dx = X[k] - X[i], dy = Y[k] - Y[i]; T += dx * G; I += dx * dx + dy * dy; } const j = this.j[i]; j.v += (T - K * (j.a - j.r) - 2 * .13 * Math.sqrt(K * I) * j.v) / I * h; }
      for (const j of this.j) j.a += j.v * h;
    }
    let th = 0, worst = 0, w = -1; this.j.forEach((j, i) => { th += j.a; if (Math.abs(j.a) > worst) { worst = Math.abs(j.a); w = i; } }); this.lean = th;
    return worst > .4 || Math.abs(th) > .95 ? Math.max(0, w) : -1;
  }
  poke(i, d) { for (let k = 0; k <= i; k++) this.j[k].v += d * (k === i ? 1.6 : .35); this.hit(i, .6); }
}
const DINO = ['dino', 'dinoJ', 'dinoB', 'dinoZ'].map(n => 'ice/' + n);   // 大きな絵なので、来る時だけ読みこむ
const CAST = ['cat', 'dog', 'bear', 'monkey', 'elephant', 'rabbit', 'frog', 'panda', 'duck'];
let who = [];

export default class {
  static files() { who = shuffle(CAST).slice(0, 4); return [...['case', 'awn', 'yane', 'fuda', 'hiki', 'pole', 'bg', 'sky', 'bell', 'hold', 'c10', 'c50', 'c100', 'tray', 'mouse', 'cone0', 'cone1', 'cone2'].map(n => 'ice/' + n), ...Array.from({ length: 6 }, (_, i) => ['ice/s' + i, 'ice/t' + i, 'ice/p' + i]).flat(), 'mob/bird', 'home/moon', 'home/cloud1', 'home/cloud2', 'home/balloon', 'pnd/hand1', 'pnd/handD', ...castFiles(who)]; }
  static sounds() { return ['mari', 'mbox', 'bell', 'piano', 'cello', 'fx_pop', 'fx_pop2', 'fx_plop', 'fx_boing', 'fx_tada', 'fx_sparkle', 'fx_swishU', 'fx_swishD', 'fx_flip', 'fx_chirp0', 'fx_kick', 'fx_cscoop', 'fx_cland', 'fx_ccoin', 'fx_cfall', ...[...Array.from({ length: 21 }, (_, i) => 'n_' + i), ...Array.from({ length: 10 }, (_, i) => 'ko_' + (i + 1)), ...Array.from({ length: 20 }, (_, i) => 'en_' + (i + 1) * 10), ...FLV.map(f => 'ai_' + f), 'irasshai', 'choudai', 'ottotto', 'aaa', 'ato', 'zenbude', 'otsuri', 'otsuri2', 'arigatou', 'oishii', 'douzo', 'yatta', 'sugoi', 'seeno'].filter(len)]; }
  constructor() {
    this.lv = new Level('ice', [1, 1, 2, 3, 4]); this.buttons = [this.lv.button(0)]; this.fx = new Fx(); this.fg = new Fx(); this.co = new Co(); this.act = new Co(); this.idle = new Idle(5); this.nud = new Nudge(); this.t = 0; this.n = 0; this.first = true; this.nums = [];
    this.A = who.map(k => new Actor(k, { s: .6 })); this.tubs = Array.from({ length: 6 }, (_, i) => ({ i, sq: sp(0) })); this.air = []; this.loose = []; this.splat = []; this.cam = sp(0); this.bell = sp(0); this.slow = 1; this.guests = []; this.bub = sp(0); this.money = sp(0); this.gave = []; this.cq = { 10: sp(0), 50: sp(0), 100: sp(0) }; this.layout(); this.T = null;
  }
  enter() { this.bgm = new Bgm('shop', 112, .34); this.round(); }
  leave() { this.bgm?.stop(); for (const a of this.A) if (a.c) a.c.width = 0; }
  get calm() { return this.lv.n > 1 ? 15 : 6; }
  onLevel() { this.co.clear(); this.act.clear(); this.air = []; this.rung = this.tEnd = 0; this.loose = []; this.guests = []; this.slow = 1; this.T = null; this.bird = null; this.ret = null; this.pay = null; this.gave = []; this.want = null; this.bub.to = 0; this.money.to = 0; this.round(); }
  layout() {
    this.Cy = Math.round(V.h - V.bot * .8 - 264); const h = V.h - V.bot * .8 - this.Cy - 58; this.tk = Math.min(1.02, h / 2 / 104); this.cellH = h / 2; this.th = V.top;
  }
  cell(i) { return { x: W / 6 + (i % 3) * W / 3, y: this.Cy + 50 + 22 * this.tk + (i / 3 | 0) * this.cellH }; }
  // ---- 1人ぶん
  round() {
    this.idle.touch(); this.nud.next(); this.n++; this.miss = 0; this.clean = true; this.busy2 = true; const l = this.lv.n; this.loose = []; this.air = []; this.rung = 0; this.guests = []; if (l > 1 && l < 4 && this.n % 4 > 1) load(DINO).catch(() => 0); else drop(DINO);
    if (l === 1) return this.co.run(this.open1()); this.co.run(this.order());
  }
  *dino() { if (!DINO.every(has)) { load(DINO).catch(() => 0); const t = this.t; yield () => DINO.every(has) || this.t - t > 2; } return DINO.every(has); }
  *open1() {
    const [a, b] = shuffle(this.A).slice(0, 2); this.splat = []; this.T = new Tower(W / 2, this.Cy - 92, { cap: pick([6.4, 7.4, 8.6, 9.6, 11, this.n % 5 === 4 ? 19 : 8]), cone: Math.random() * 3 | 0, in: sp(1.2) }); this.T.in.to = 0; this.guests = [this.guest(a, 74, .57, -1), this.guest(b, W - 74, .57, 1)]; this.want = null; this.hi = 0; this.eaten = 0; fx('swishU', { v: .3 }); yield .5; this.busy2 = false; this.idle.touch();
  }
  guest(a, x, s, side) { const g = { a, x, s, side, in: sp(1.4), on: [], look: 1 }; g.in.to = 0; a.s = s; a.mouth = null; a.eyes = 'open'; a.aL = .42; a.aR = -.42; a.hr = 0; return g; }
  gy(g) { return this.Cy - 96 * (g.s / .6) - 0; }
  // ---- 注文（★2〜4）
  *order() {
    const l = this.lv.n, q = this.lv.q; let rare = this.n % 4 === 3 ? l === 4 || l === 3 && Math.random() < .5 || l === 2 && this.nums.at(-1) !== 1 && Math.random() < .5 ? 'mouse' : 'dino' : null, w; const num = (a, b) => { const R = Array.from({ length: b - a + 1 }, (_, i) => a + i), old = this.nums.slice(R.length > 2 ? -2 : -1); return pick(R.filter(v => !old.includes(v))); }; const a = this.A[(this.n - 1) % this.A.length]; if (rare === 'dino' && !(yield* this.dino())) rare = this.nums.at(-1) === 1 ? null : 'mouse';
    if (l === 2) w = { n: rare === 'dino' ? 10 : rare === 'mouse' ? 1 : num(q > 2 ? 3 : 1, Math.min(10, 3 + Math.floor(q))), f: null };
    else if (l === 3) { const two = this.two = rare ? rare === 'mouse' : !this.two; if (two) { const [f, g] = shuffle([0, 1, 2, 3, 4, 5]), m = 2 + Math.min(4, Math.floor(q)), n = rare ? 3 : num(2 + Math.min(3, Math.floor(q)), Math.min(9, m * 2)), x = Math.round(rnd(Math.max(1, n - m) - .49, Math.min(m, n - 1) + .49)); w = { n, f: [[f, x], [g, n - x]] }; } else { const n = rare ? 10 : num(4, Math.min(10, 6 + Math.floor(q))), h = Math.max(1, Math.round(rnd(1, n - 1))); w = { n, have: h, ato: 1 }; } }
    else for (let k = 0; k < 60; k++) { const [f, g] = shuffle([0, 1, 2, 3, 4, 5]), pr = this.price = Array.from({ length: 6 }, () => 10 * Math.round(rnd(1, 4 + Math.min(4, q)))); const x = q < 1 ? 1 : Math.round(rnd(1, 2)), two = q > 0 || Math.random() < .4; w = { f: two ? [[f, x], [g, 1]] : [[f, x]], n: x + (two ? 1 : 0) }; w.yen = w.f.reduce((s, [i, k]) => s + pr[i] * k, 0); if (w.yen > 190 || w.yen === 100) continue;
      // はらうお金は、よけいな1枚がない出し方だけ（50、100、100と50、100が2枚）。声も 200円まで
      w.pay = pick(w.yen < 50 ? q < 1 ? [50] : [50, 100] : w.yen < 100 ? [100] : w.yen < 150 ? [150, 200] : [200]); if (f !== this.lf && !this.nums.slice(-2).includes(w.yen)) { this.lf = f; break; } }
    this.nums.push(w.yen || w.n); this.splat = []; const big = w.n > 6, s = Math.min(1, (this.Cy - 92 - V.top - 96) / (w.n * P + 34)); this.T = new Tower(287, this.Cy - 92 * s, { s: rare === 'mouse' && w.n < 4 ? .62 : s, cap: 34, cone: Math.random() * 3 | 0, in: sp(1.2) }); if (rare === 'mouse' && w.n < 4) this.T.y = this.Cy - 92 * .62; this.T.in.to = 0;
    if (rare) { const g = { rare, x: rare === 'dino' ? 66 : 104, s: rare === 'dino' ? 1.06 : 1, in: sp(1.6), on: [], side: -1, a: null, sq: sp(0), jaw: 0 }; g.in.to = 0; this.guests = [g]; fx(rare === 'dino' ? 'kick' : 'chirp0', { v: .5 }); if (rare === 'dino') for (let i = 0; i < 3; i++) { this.shake = 1; note('cello', 48, { v: .4, dur: .3 }); yield .28; } } else this.guests = [this.guest(a, 96, .72, -1)];
    yield .45; for (let i = 0; i < (w.have || 0); i++) { this.T.add(i % 2 ? 1 : 0, .2); step('mari', i, .4); yield .1; }
    this.want = w; w.t = 0; this.bub.to = 1; this.bub.v = 3; fx('pop2', { v: .4 }); const g = this.guests[0]; if (g.a) { g.a.mouth = 'A'; g.a.aR = -2.2; } yield* this.sayWant(); if (g.a) { g.a.mouth = null; g.a.aR = -.42; } this.busy2 = false; this.idle.touch();
  }
  /** お客か ふきだしに さわると、注文を もういちど言う */
  again() { if (!this.want || this.busy2 || this.air.length || this.t < this.tEnd || talkLeft() > .05) return; if (this.pay) { speak(['otsuri2', 'otsuri']); return; } this.tEnd = this.t + 1; this.tw = this.act.run(this.sayWant()); }
  /** 読みなおしを やめる。言いかけの1語は、最後まで言う */
  stopWant() { this.act.stop(this.tw); this.tEnd = 0; }
  *sayWant() { const w = this.want; if (!w) return; this.tEnd = this.t + .15 + (w.f ? w.f.reduce((s, [f, k]) => s + len('ai_' + FLV[f]) + len('ko_' + k) + .2, 0) : len('ko_' + w.n) + .06) + len('choudai'); if (w.f) yield* talk(w.f.flatMap(([f, k]) => ['ai_' + FLV[f], 'ko_' + k, .08])); else yield* talk(['ko_' + w.n]); yield* talk(['choudai']); }
  // ---- 積む
  scoop(i, x, y) {
    const T = this.T, u = this.tubs[i]; u.sq.v = 10; fx('cscoop', { v: .5, rate: rnd(.94, 1.08) }); if (this.busy2 || !T || this.pay || this.air.length > (this.want ? 9 : 3) || T.fall) { note('mbox', pick([72, 76, 79]), { v: .3 }); return; }
    const c = this.cell(i), n = T.n + this.air.length; if (this.want && n >= Math.max(this.want.n + 3, 3)) { fx('boing', { v: .3 }); this.guests[0].a?.hop(.4); return; }
    // 同時にさわっても、1つずつ順に積む。注文の時は、前の数を言い終えてから のせる（1つに1つの数）
    let gap = .1, t0 = 0; if (this.want) { this.stopWant(); this.rung = 0; gap = Math.max(.27, (n ? len('n_' + n) : 0) + .03); t0 = talkLeft() + .03; }
    const at = Math.max(this.t + .42, this.t + t0, (this.at1 || 0) + gap); this.at1 = at; this.air.push({ f: i, x: c.x, y: c.y - 10, x0: c.x, y0: c.y - 10, e: 0, T: at - this.t, r: 0 }); this.idle.touch();
  }
  land(o) {
    const T = this.T; if (!T) return; T.fixed = 0; T.add(o.f, this.lv.n === 1 ? 1 : .35); const n = T.n; fx('cland', { v: .55, rate: 1 + n * .015 }); step('mari', n - 1, .6); if (n > 2) step('mbox', n + 1, .25);
    const p = T.top(); this.crumb(p.x, p.y + this.cam.x + 14, o.f, 24); for (const g of this.guests) { if (g.a) { g.a.squash(.05); if (n > 5) g.a.mouth = 'O'; if (this.lv.n === 1 && n % 5 === 0) g.a.hop(.8); } }
    const w = this.want; if (w) { speak('n_' + n); if (this.lv.n === 2 && this.lv.q < 1 && n === w.n && this.air.every(q => q.gone) && !this.busy2) { this.busy2 = true; this.co.run((function* () { yield .55; yield* this.serve(); }).bind(this)()); } else if (this.lv.n === 2 && n === w.n) this.bell.v = 3; }
    else { if (n % 5 === 0) { follow('n_' + n, .15); fx('sparkle', { v: .3 }); this.fg.confetti(p.x, p.y + this.cam.x, 10, .7); } this.hi = Math.max(this.hi, n); if (n === 6) load(DINO).catch(() => 0); if (n === 6 && Math.random() < .7) this.bird = { x: W + 50, y: p.y - 60, t: 0, st: 'in' }; }
  }
  // ---- たおれる（★1）
  topple(i) {
    const T = this.T, p = T.pts(), d = Math.sign(T.lean) || 1; T.fall = 1; this.busy2 = true; const g = this.guests.find(q => q.side === d) || this.guests[0]; let hits = 0; follow(['aaa', 'ottotto'], .6); fx('cfall', { v: .5 }); this.slow = .3; if (this.bird) this.bird.st = 'out';
    T.j.splice(i).forEach((j, k) => { const q = p[i + k], b = { f: j.f, x: q.x, y: q.y, r: q.r, w: d * rnd(1, 4), t: 0, st: 'fly' }; const tgt = hits < 3 && k % 2 === 0 ? { x: g.x + [0, -26, 24][hits] * g.s, y: this.gy(g) + [-74, -6, -30][hits] * g.s } : null, T_ = clamp(.62 + (this.Cy - q.y) / 900, .6, 1.3) + k * .05; if (tgt) { b.hit = g; b.h = hits; hits++; b.vx = (tgt.x - q.x) / T_; b.vy = (tgt.y - q.y - .5 * G * T_ * T_) / T_; b.T = T_; } else { b.vx = d * rnd(60, 210) + rnd(-60, 60); b.vy = rnd(-160, 20); } this.loose.push(b); });
    for (const q of this.guests) if (q.a) { q.a.mouth = 'O'; q.a.eyes = 'open'; q.a.aL = 1.9; q.a.aR = -1.9; } this.act.run(this.laugh(g));
  }
  *laugh(g) {
    yield .5; this.slow = .42; yield () => !this.loose.length; this.slow = 1; yield .5; const a = g.a; a.eyes = 'shut'; yield .45; a.eyes = 'happy'; a.mouth = 'Laugh'; for (const q of this.guests) { q.a.mouth = 'Laugh'; q.a.eyes = 'happy'; q.a.aL = 1.2; q.a.aR = -1.2; }
    for (let i = 0; i < 7; i++) { for (const q of this.guests) if (Math.random() < .7) q.a.hop(.55); note('mari', [76, 79, 81, 79, 76, 79, 84][i], { v: .42 }); if (i === 1) this.fg.confetti(g.x, this.gy(g) - 60, 14, .9); yield .16; }
    // 顔のアイスを、ぺろり
    for (const o of [...g.on]) { o.eat = 1; fx('pop2', { v: .4 }); step('bell', 4 + g.on.indexOf(o), .4); a.mouth = 'U'; yield .22; a.mouth = 'Laugh'; } speak('oishii'); g.on = []; while (this.T?.n) { this.T.j.pop(); fx('pop', { v: .3 }); this.T.hit(this.T.n - 1, .5); yield .07; } yield .7; yield* this.bye();
  }
  // ---- わたす
  ring() { this.bell.v = 9; note('bell', 84, { v: .5 }); note('bell', 88, { v: .3, t: .09 }); if (this.busy2 || !this.T?.n) return; if (this.air.length) { this.rung = 1; return; } this.stopWant(); this.busy2 = true; this.co.run(this.pay ? this.change() : this.serve()); }
  right() { const w = this.want, T = this.T; if (!w) return true; if (T.n !== w.n) return false; return !w.f || w.f.every(([f, k]) => T.j.filter(j => j.f === f).length === k); }
  *serve() {
    const w = this.want, T = this.T, g = this.guests[0]; yield* this.count();
    if (!this.right()) { yield* this.wrong(); return; }
    yield () => talkLeft() < .05; this.lv.n < 4 && this.lv.win(this.clean); this.act.run(talk([...(this.lv.n === 3 ? ['zenbude'] : []), 'ko_' + w.n], .02));   // 数の言葉は、さいごに もういちど（ぜんぶで 3こ）
     if (!T.fixed) { fx('tada', { v: .32 }); this.fg.confetti(T.x, T.top().y, 14, .8); } if (g.a) { g.a.eyes = 'happy'; g.a.hop(.9); } yield .9; if (w.yen) { yield* this.bill(); return; } yield* this.eat();
  }
  /** 注文のアイスと、積んだアイスを、1つずつ くらべる */
  *count() { const w = this.want, T = this.T; w.lit = 0; const n = Math.max(T.n, 0); if (this.lv.n === 2 && this.lv.q < 1) { w.lit = n; return; } for (let i = 0; i < n; i++) { w.lit = i + 1; T.j[i].sq.v = 6; step('mbox', i, .45); yield n > 6 ? .1 : .16; } yield .15; }
  *wrong() {
    const w = this.want, T = this.T, g = this.guests[0]; this.miss++; this.clean = false; if (this.miss === 2) this.lv.miss(); if (g.a) { g.a.mouth = 'O'; g.a.hr = .16; } fx('boing', { v: .32, rate: 1.2 });
    if (w.f) { const bad = T.j.filter(j => !w.f.some(([f]) => f === j.f)); const over = []; for (const [f, k] of w.f) over.push(...T.j.filter(j => j.f === f).slice(k)); for (const j of [...bad, ...over].reverse()) yield* this.back(j); } else if (T.n > w.n) { follow('ottotto', .7); while (T.n > w.n) yield* this.back(T.j.at(-1)); }
    yield .3; if (this.right()) { T.fixed = 1; yield* this.sayWant(); if (g.a) { g.a.mouth = null; g.a.hr = 0; } this.bell.v = 5; this.busy2 = false; this.idle.touch(); return; } w.short = 1;   // 多い分を返してもらっただけ。もう一度ベルを鳴らしてから、わたす w.ghost = this.miss > 1 || w.n - T.n < 3; g.a?.hop(.4); if (!w.f) yield* talk(['ato', 'ko_' + (w.n - T.n)]); else yield* this.sayWant(); if (g.a) { g.a.mouth = null; g.a.hr = 0; } this.busy2 = false; this.idle.touch();
  }
  *back(j) { const T = this.T, i = T.j.indexOf(j), p = T.pts()[i], c = this.cell(j.f); T.j.splice(i, 1); T.hit(T.n - 1, .6); fx('swishD', { v: .3, rate: 1.3 }); const o = { f: j.f, x: p.x, y: p.y, r: 0 }; this.ret = o; yield* tween(.42, q => { const e = arc(p, { x: c.x, y: c.y - 6 }, ease.io(q), 60); o.x = e.x; o.y = e.y; o.r = q * 5; }); this.ret = null; this.tubs[j.f].sq.v = 9; fx('plop', { v: .4 }); }
  *eat() {
    const T = this.T, g = this.guests[0], a = g.a; this.bub.to = 0; T.fly = sp(0); const x0 = T.x, y0 = T.y, s0 = T.s;
    if (g.rare === 'dino') { yield .3; const c = { ...g }; yield* tween(.5, q => { g.dx = lerp(0, T.x - 92 - g.x, ease.io(q)); g.dy = lerp(0, T.top().y - this.Cy + 120, ease.io(q)); g.jaw = q; }); yield .15; fx('kick', { v: .6 }); fx('boing', { v: .3, rate: .7 }); while (T.n) T.j.pop(); g.jaw = 0; g.sq.v = 9; yield* this.gulp(g); yield* this.bye(); return; }
    if (a) { a.mouth = 'A'; a.aR = -1.2; a.hx = 7; } const tx = g.x + (a ? 124 * g.s : 40), ty = () => (a ? this.gy(g) + 100 * g.s : this.Cy - 40); fx('swishU', { v: .35 }); const k1 = Math.min(1, 150 / (T.n * P + 60)) * (a ? .8 : .6);
    yield* tween(.5, q => { const e = ease.io(q); T.x = lerp(x0, tx, e); T.y = lerp(y0, ty(), e) - Math.sin(q * 3.14) * 30; T.s = lerp(s0, k1, e); }); if (!a) g.sq.v = 8;
    while (T.n) { const m = a; if (m) { m.mouth = T.n % 2 ? 'U' : 'A'; m.squash(.05); m.hr = .1; } else g.sq.v = 6; const f = T.j.pop().f; fx(T.n % 2 ? 'pop' : 'pop2', { v: .4, rate: 1 + T.n * .03 }); step('mari', T.n, .45); this.crumb(T.top().x, T.top().y - 10, f); yield T.n > 5 ? .12 : .2; }
    if (a) { a.mouth = 'Laugh'; a.eyes = 'happy'; a.hr = a.hx = 0; a.aL = 1.2; a.hop(1); } yield* talk(['oishii']); yield .5; yield* this.bye();
  }
  /** ひとのみ。ふくらみが、長い首を ごくんと おりていく */
  *gulp(g) { note('cello', 43, { v: .5, dur: .5 }); this.shake = 1; yield .25; note('cello', 48, { v: .4, dur: .4 }); fx('swishD', { v: .35, rate: .7 }); const y0 = g.dy || 0; yield* tween(1.2, q => { g.bulge = q; g.dy = lerp(y0, this.guests.length > 1 ? -128 : 0, ease.io(q)); }); g.bulge = null; for (const q of this.guests) if (q.a) { q.a.mouth = 'Laugh'; q.a.eyes = 'happy'; q.a.hop(.8); } fx('boing', { v: .35, rate: .6 }); g.sq.v = 6; this.shake = .6; g.happy = 1; for (let i = 0; i < 6; i++) { g.jaw = i % 2 ? 0 : .5; step('mari', i, .4); yield .15; } speak('oishii'); yield .9; }
  *bye() { for (const g of this.guests) { g.in.to = 1.5; if (g.a) { g.a.mouth = 'Smile'; if (g.side > 0) g.a.aL = 2.2; else g.a.aR = -2.2; } } if (this.T) this.T.in.to = 1.4; follow('arigatou', .6); fx('swishD', { v: .3 }); this.cam.to = 0; yield .7; this.first = false; this.want = null; this.pay = null; if (this.n % [1, 2, 3, 3][this.lv.n - 1] === 0 || app.session?.said) { if (app.breath()) return; yield () => !talkLeft(); } this.co.clear(); this.round(); }
  // ---- お金（★4）
  *bill() { const w = this.want, g = this.guests[0]; this.pay = { on: [], back: w.pay - w.yen, sum: 0 }; this.money.to = 1; if (g.a) g.a.aR = -1.25; else g.sq.v = 8; fx('flip', { v: .5 }); yield .35; const L = [...Array(w.pay / 100 | 0).fill(100), ...(w.pay % 100 ? [50] : [])]; this.act.run(talk(['en_' + w.pay])); this.gave = []; for (const [i, v] of L.entries()) { this.gave.push({ v, x: g.x + (g.a ? 130 * g.s : 20), y: g.a ? this.gy(g) + 128 * g.s : this.Cy - 50, tx: (g.a ? 172 : 150) + i * 42, ty: this.Cy + 1, r: rnd(-.3, .3) }); fx('ccoin', { v: .5, rate: v === 50 ? 1 : .88 }); yield .26; } yield () => talkLeft() <= 0; yield .1; speak(['otsuri2', 'otsuri']); if (g.a) g.a.aR = -.42; this.busy2 = false; this.idle.touch(); }
  coins() { return [100, 50, 10].map((v, i) => ({ v, x: W / 2 + (i - 1) * 121, y: V.h - V.bot * .8 - 74 })); }
  tray() { return { x: 142, y: this.Cy + 82 }; }
  put(v, x, y) { const p = this.pay; p.fixed = 0; this.cq[v].v = 9; if (p.on.length > 9 || p.sum + v > 200) { fx('boing', { v: .3 }); return; } const o = { v, x, y, x0: x, y0: y, t: 0, r: rnd(-.4, .4) }; p.on.push(o); this.sort(); fx('ccoin', { v: .5, rate: v === 10 ? 1.12 : v === 50 ? 1 : .88 }); note('bell', { 10: 88, 50: 84, 100: 79 }[v], { v: .4 }); }
  /** 皿の上に、大きいお金から並べる。2回まちがえたら、足りないお金を、うすく見せる */
  sort() {
    const p = this.pay, q = this.tray(); p.on.sort((a, b) => b.v - a.v); p.sum = p.on.reduce((s, o) => s + o.v, 0); p.gh = []; let r = this.miss > 1 ? p.back - p.sum : 0; for (const v of [100, 50, 10]) for (; r >= v; r -= v) p.gh.push({ v });
    const all = [...p.on, ...p.gh].sort((a, b) => b.v - a.v); const st = clamp(182 / (all.length - 1 || 1), 18, 47); all.forEach((o, i) => { o.tx = q.x - 91 + i * st; o.ty = q.y + (i % 2 ? 4 : -4); });
  }
  /** 多すぎた お金は、引き出しへ とんで帰る */
  *refund(o, T) { const p = this.pay, c = this.coins().find(c => c.v === o.v), a = { x: o.x, y: o.y }; p.on.splice(p.on.indexOf(o), 1); this.sort(); p.fly = o; fx('pop2', { v: .3, rate: 1.1 }); yield* tween(T, q => { const e = arc(a, { x: c.x, y: c.y - 6 }, ease.io(q), 46); o.x = e.x; o.y = e.y; o.r = q * 6; }); p.fly = null; this.cq[o.v].v = 9; fx('ccoin', { v: .4, rate: o.v === 10 ? 1.12 : o.v === 50 ? 1 : .88 }); }
  *change() {
    const p = this.pay, w = this.want, g = this.guests[0]; p.show = 1; yield () => talkLeft() < .02; yield* talk(['en_' + p.sum]); yield .2;
    if (p.sum === p.back) { this.lv.win(this.clean); if (!p.fixed) fx('tada', { v: .32 }); if (g.a) { g.a.eyes = 'happy'; g.a.hop(1); } else g.sq.v = 12; if (!p.fixed) this.fg.confetti(W / 2, this.Cy, 14, .9); for (const o of p.on) { o.go = 1; } yield .7; this.money.to = 0; this.pay = null; this.gave = []; yield* this.eat(); return; }
    this.miss++; this.clean = false; if (this.miss === 2) this.lv.miss(); if (g.a) { g.a.mouth = 'O'; g.a.eyes = 'open'; g.a.hr = .16; } else g.sq.v = 8; fx('boing', { v: .32, rate: 1.2 }); yield .45; p.hint = 1;
    if (p.sum > p.back) { follow('ottotto', .7); let s = 0; const out = p.on.filter(o => s + o.v > p.back || !(s += o.v)); for (const o of out.reverse()) yield* this.refund(o, out.length > 3 ? .2 : .34); yield .3; } else this.sort();
    if (g.a) { g.a.mouth = null; g.a.hr = 0; } if (p.sum === p.back) { p.fixed = 1; this.bell.v = 5; this.busy2 = false; this.idle.touch(); return; } yield* talk(['ato', 'en_' + (p.back - p.sum)]); this.busy2 = false; this.idle.touch();
  }
  crumb(x, y, f, w = 0) { for (let i = 0; i < 4; i++) this.fg.add({ k: 'f', life: .5, x: x + (i % 2 ? w : -w), y, vx: w ? (i % 2 ? 1 : -1) * rnd(50, 130) : rnd(-110, 110), vy: rnd(-140, -30), step: (p, dt) => { p.vy += 600 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }, draw: (g, p, u) => spr(g, 'ice/s' + f, p.x, p.y, .16 * (1 - u)) }); }

  down(f) {
    const { x, y } = f; this.nud.touch(this.idle); this.idle.touch(); if (this.pay && y > this.Cy + 20) {
      const o = this.pay.on.findLast?.(o => Math.hypot(o.x - x, o.y - y) < 24); if (Math.hypot(x - 338, y - this.Cy - 82) < 42) { this.ring(); return; } if (this.busy2) return; if (o) { this.pay.fixed = 0; this.pay.on.splice(this.pay.on.indexOf(o), 1); this.sort(); fx('flip', { v: .4 }); return; }
      const c = this.coins().sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]; if (Math.hypot(c.x - x, c.y - y) < 84) this.put(c.v, c.x, c.y); return;
    }
    if (y > this.Cy + 26) { let b = 0, m = 1e9; for (let i = 0; i < 6; i++) { const c = this.cell(i), d = Math.hypot((c.x - x), (c.y + 34 - y)); if (d < m) { m = d; b = i; } } this.scoop(b, x, y); return; }
    if (this.lv.n > 1 && Math.hypot(x - 350, y - (this.Cy - 16)) < 42) { this.ring(); return; }
    const T = this.T; if (T?.n && !T.fall) { const p = T.pts(), i = p.findIndex(q => Math.hypot(q.x - x, q.y + this.cam.x - y) < 36 * T.s + 8); if (i >= 0) { T.poke(i, (p[i].x > x ? 1 : -1) * (this.lv.n === 1 ? 1.5 : 1)); fx('boing', { v: .28, rate: 1 + i * .05 }); step('mbox', i + 2, .45); return; } if (Math.abs(T.x - x) < 40 && y > T.y + this.cam.x - 10 && this.lv.n > 1) { this.ring(); return; } }
    for (const g of this.guests) if (g.a ? g.a.hit(x, y, 6) : Math.hypot(g.x - x, this.Cy - 60 - y) < 70) { g.a?.hop(.8); if (g.sq) g.sq.v = 8; step('mari', 4, .5); this.again(); return; }
    if (this.want && this.bub.x > .5 && y < this.Cy - 180 && x < 270) { this.bub.v = 4; this.again(); return; }
    this.fg.ring(x, y, 34, '#FFFDF4', { w: 4 }); note('mbox', pick([72, 76, 79, 81]), { v: .35 });
  }
  update(dt) {
    this.t += dt; this.co.update(dt); this.act.update(dt); this.bgm?.update(); this.fx.update(dt); this.fg.update(dt); const sd = dt * this.slow, T = this.T, l1 = this.lv.n === 1;
    for (const u of this.tubs) spring(u.sq, 0, 3.6, .26, dt); spring(this.bell, 0, 3.4, .2, dt); spring(this.bub, this.bub.to || 0, 3, .5, dt); spring(this.money, this.money.to || 0, 2.6, .7, dt); this.shake = Math.max(0, (this.shake || 0) - dt * 4);
    if (T) { spring(T.in, T.in.to || 0, 2.2, .6, dt); const i = T.update(sd); if (i >= 0 && l1 && !T.fall) this.topple(i); }
    // すくったアイスは、弧をえがいて、塔の上へ
    // とび上がって、上で順番を待ち、番が来たら のる
    for (const o of this.air) { o.e += dt; const p = T?.top(); if (!p) { o.gone = 1; continue; } const k = this.air.filter(q => !q.gone).indexOf(o), b = { x: p.x, y: p.y - P * T.s * (T.n ? 1 : .55) * (1 + k) + this.cam.x }, v = clamp(o.e / .26), pk = b.y - 58 * lerp(.45, 1, T.s) - k * 9 * T.s * T.s + Math.sin(this.t * 7 + o.f) * 3 * clamp((o.e - .26) * 5) * clamp((o.T - .16 - o.e) * 9), d = clamp((o.e - o.T + .16) / .16); o.h = o.h == null ? pk : lerp(o.h, pk, Math.min(1, dt * 14)); o.x = lerp(o.x0, b.x, ease.io(v)); o.y = d ? lerp(o.h, b.y, d * d) : lerp(o.y0, o.h, ease.out(v)); o.r = (1 - ease.out(v)) * (o.x0 < W / 2 ? 5 : -5); if (o.e >= o.T) { o.gone = 1; this.land(o); } }
    this.air = this.air.filter(o => !o.gone); if (this.rung && !this.air.length) { this.rung = 0; if (!this.busy2 && this.T?.n) { this.busy2 = true; this.co.run(this.serve()); } }
    for (const b of this.loose) {
      b.t += sd; b.vy += G * sd; b.x += b.vx * sd; b.y += b.vy * sd; b.r += b.w * sd; const g = b.hit;
      if (g && b.t >= b.T) { b.done = 1; g.on.push({ f: b.f, dx: (b.x - g.x) / g.s, dy: (b.y - this.gy(g)) / g.s, sq: sp(0), r: b.r }); g.on.at(-1).sq.v = 14; g.a.squash(.24); g.a.mouth = 'O'; fx('plop', { v: .6, rate: .85 + b.h * .12 }); step('mari', 2 + b.h * 2, .5); }
      else if (!g && b.y > this.Cy + 2) { b.done = 1; this.splat.push({ f: b.f, x: clamp(b.x, 20, W - 20), t: 0, sq: sp(0) }); this.splat.at(-1).sq.v = 9; fx('plop', { v: .45, rate: rnd(.8, 1.1) }); }
    } this.loose = this.loose.filter(b => !b.done); for (const s of this.splat) { s.t += dt; spring(s.sq, 0, 3, .3, dt); }
    const top = T ? T.top().y : 0, need = l1 && T && !T.fall ? Math.max(0, V.top + 210 - top) : 0; this.cam.to = need; spring(this.cam, need, T?.fall ? 1.6 : 1.1, .9, dt);
    for (const g of this.guests) {
      spring(g.in, g.in.to || 0, 2, .7, dt); if (g.sq) spring(g.sq, 0, 3, .25, dt); for (const o of g.on) { spring(o.sq, 0, 3, .22, dt); if (o.eat) o.k = (o.k ?? 1) - dt * 6; }
      if (g.a) { const a = g.a; a.x = g.x + g.side * g.in.x * 150; a.y = this.gy(g) + this.cam.x + Math.abs(Math.sin(g.in.x * 9)) * -10 * clamp(g.in.x * 2); a.s = g.s; const p = T?.top(); a.look = this.loose[0] || (T && T.n ? { x: p.x, y: p.y } : this.air[0]) || null; a.update(dt); }
    }
    if (this.bird) { const b = this.bird; b.t += dt; const p = T?.top(); if (!p || b.st === 'out') { b.x -= 160 * dt; b.y -= 120 * dt; if (b.x < -80) this.bird = null; } else { const tx = p.x, ty = p.y - 30; b.x += (tx - b.x) * dt * 3; b.y += (ty - b.y) * dt * 3; if (this.air.length) b.y -= 160 * dt; } }
    const y = this.pay; if (y) for (const o of y.on) { o.t += dt; const k = Math.min(1, dt * 12); o.x += (o.tx - o.x) * k; o.y += (o.ty - o.y) * k; } for (const o of this.gave) { const k = Math.min(1, dt * 9); o.x += (o.tx - o.x) * k; o.y += (o.ty - o.y) * k; } for (const v in this.cq) spring(this.cq[v], 0, 3.4, .24, dt);
    if (l1 && !this.busy2 && T?.n > 2 && this.idle.t > 4 && !T.fall) { this.busy2 = true; this.co.run(this.share()); } this.idle.update(dt);
  }
  /** ★1 しばらく さわらないと、お客が食べる。高い塔には、きょうりゅうが来る */
  *share() {
    const T = this.T; if (T.n > 8 && (yield* this.dino())) { const s = 1.1 * Math.max(1, (T.n * P + 130) / 700), g = { rare: 'dino', x: -60 * s, s, in: sp(0), on: [], side: -1, sq: sp(0), jaw: 0 }; for (let i = 0; i < 3; i++) { this.shake = 1; note('cello', 48, { v: .4, dur: .3 }); yield .26; } this.guests.unshift(g); yield* tween(.8, q => { g.dx = lerp(0, T.x - 84 * s - g.x, ease.io(q)); g.dy = lerp(160, T.top().y - this.Cy + 120, ease.io(q)); g.jaw = q; }); fx('kick', { v: .6 }); T.j = []; g.jaw = 0; g.sq.v = 9; for (const q of this.guests) if (q.a) { q.a.mouth = 'O'; q.a.hop(1); } yield* this.gulp(g); yield* this.bye(); return; }
    let k = 0; while (T.n) { const g = this.guests[k++ % 2], o = T.pts().at(-1), f = T.j.pop().f; g.a.mouth = 'A'; const b = { f, r: 0 }; this.ret = b; yield* tween(.26, q => { const e = arc(o, { x: g.x, y: this.gy(g) + 34 * g.s }, q, 40); b.x = e.x; b.y = e.y; b.s = 1 - q * .4; }); this.ret = null; g.a.mouth = 'U'; g.a.squash(.08); g.a.eyes = 'happy'; fx('pop', { v: .4 }); step('mari', k, .45); this.crumb(g.x, this.gy(g) + 34 * g.s, f); yield .1; }
    for (const g of this.guests) { g.a.mouth = 'Laugh'; g.a.hop(1); } speak('oishii'); this.lv.win(); yield 1.1; yield* this.bye();
  }

  // ---- 描く
  draw(g) {
    const Cy = this.Cy, T = this.T, c = this.cam.x, sh = Math.sin(this.t * 60) * 2.4 * (this.shake || 0); g.save(); g.translate(0, sh);
    spr(g, 'ice/sky', 0, Cy - 424 + c * .8); spr(g, 'ice/bg', 0, Cy - 630 + c * .8);
    for (const [x, y, s, v] of [[60, -520, .8, 5], [300, -760, .6, 7], [230, -1130, .9, 4]]) spr(g, 'home/cloud1', (x + this.t * v) % 520 - 60, Cy + y + c, s); spr(g, 'home/balloon', 318 + Math.sin(this.t * .4) * 10, Cy - 900 + c, .8); spr(g, 'home/moon', 112, Cy - 1010 + c, 1);
    for (const x of [8, W - 8]) spr(g, 'ice/pole', x, V.top + 34 + c); const ay = V.top - 26 + c + (V.top < 30 ? -8 : 0); spr(g, 'ice/awn', 0, ay); if (c > 20) spr(g, 'ice/yane', 0, ay);
    for (const q of this.guests) this.guest_(g, q); if (T) this.tower(g, T);
    if (this.bird) { const b = this.bird; spr(g, 'mob/bird', b.x - 8, b.y + c - 34 + Math.sin(this.t * 9) * 2, .5); }
    // カウンター
    spr(g, 'ice/case', 0, Cy); for (const s of this.splat) spr(g, 'ice/p' + s.f, s.x, Cy + 8 + Math.min(12, s.t * 2), .86, 0, 1 + s.sq.x * .06, 1 - s.sq.x * .06 + Math.min(.5, s.t * .1));
    if (this.lv.n > 1) { const k = this.bell.x * .03, go = !this.busy2 && T?.n && (!this.pay || this.pay.on.length); const b = this.pay ? { x: 338, y: Cy + 82 } : { x: 350, y: Cy - 18 }; if (go) glow(g, b.x, b.y, 46, '#FFF3B0', .5 + .35 * Math.sin(this.t * 4)); spr(g, 'ice/bell', b.x, b.y, .92, this.bell.x * .04, 1 + k, 1 - k); }
    const m = this.money.x, dy = m * 300; if (m < .98) for (const u of this.tubs) { const p = this.cell(u.i), q = u.sq.x * .03; if (this.lv.n > 2 && this.miss && !this.busy2 && !this.pay && this.lack(u.i) > 0) glow(g, p.x, p.y + 30 * this.tk, 74 * this.tk, '#FFF3B0', .6 + .3 * Math.sin(this.t * 4)); spr(g, 'ice/t' + u.i, p.x, p.y + dy, this.tk, 0, 1 + q, 1 - q); if (this.lv.n === 4 && this.price) { const x = p.x + 30, y = p.y + 7 + dy - q * 60; spr(g, 'ice/fuda', x, y, .84, .04 + q * .8); num(g, this.price[u.i], x - 9, y - 31.5, 23, '#33262A', .15); glyph(g, 'え', x + 11, y - 30.5, 13, '#8A5A3B', .13); glyph(g, 'ん', x + 22.5, y - 30.5, 13, '#8A5A3B', .13); } }
    if (m > .02) this.purse(g, (1 - m) * 300); for (const o of this.gave) this.coin(g, o.v, o.x, o.y + (1 - Math.min(1, m)) * 40, .9, o.r);
    for (const o of this.air) spr(g, 'ice/s' + o.f, o.x, o.y, (T?.s || 1) * (.7 + .3 * clamp(o.e / .14)), o.r); if (this.ret) spr(g, 'ice/s' + this.ret.f, this.ret.x, this.ret.y + c, (T?.s || 1) * (this.ret.s || 1), this.ret.r);
    for (const b of this.loose) spr(g, 'ice/s' + b.f, b.x, b.y + c, 1, b.r); g.save(); this.fg.draw(g); g.restore(); this.order_(g); g.restore(); this.fx.draw(g);
    if (!this.busy2 && !this.air.length) this.guide(g);
  }
  /** あと何こ いる味か */
  lack(f) { const e = this.want?.f?.find(e => e[0] === f); return e ? e[1] - this.T.j.filter(j => j.f === f).length : 0; }
  /** 案内の手。★1 は、まねするだけで ごほうびまで行ける。★2 は、先に注文をさして数えさせ、まだ止まっていたら次の1手。★3・★4 は、2回まちがえるまで、さわる所の上を行き来するだけ */
  guide(g) {
    const l = this.lv.n, T = this.T, W_ = this.want, Cy = this.Cy; if (!T || T.fall) return; const bell = this.pay ? { x: 338, y: Cy + 82 } : { x: 350, y: Cy - 18 }, tub = i => { const p = this.cell(i); return { x: p.x, y: p.y + 4 }; }, free = l > 2 && this.miss < 2, N = l === 2 ? this.nud.ask(this.idle.t, this.first || this.miss > 0) : null, t = l === 2 ? N ? N[1] : -1 : this.idle.t - (l < 2 || this.first && !T.n ? 1.5 : free ? 5 : 3); if (t < 0) return; let q;
    if (free) { const L = [...(this.pay ? this.coins() : [0, 1, 2, 5, 4, 3].map(tub)), ...(this.pay ? this.pay.on.length : T.n) ? [bell] : []]; sweep(g, L.map(p => [p.x, p.y]), t); return; }
    if (N?.[0] === 'look') q = this.bq || bell; else if (this.pay) q = this.pay.sum === this.pay.back ? bell : this.coins().find(k => k.v <= this.pay.back - this.pay.sum); else if (W_ && (this.right() || T.n >= W_.n)) q = bell; else q = tub(W_ ? W_.f ? W_.f.find(([f]) => this.lack(f) > 0)?.[0] ?? 0 : 0 : [1, 3, 5, 0][T.n % 4]);
    const c = t % 2; if (q && c < 1.5) point(g, q.x, q.y, c, { a: clamp(c * 8) * clamp((1.5 - c) * 8) });
  }
  guest_(g, q) {
    const c = this.cam.x; if (q.rare === 'dino') { const x = q.x - q.in.x * 220 + (q.dx || 0), y = this.Cy - 118 + c + (q.dy || 0), k = q.sq.x * .02; g.save(); g.translate(x, y); g.scale(q.s * (1 + k), q.s * (1 - k)); if (q.bulge != null) { const b = q.bulge; spr(g, 'ice/dinoB', -20, 60 + b * 420, .8 + .3 * Math.sin(b * 3.1), 0, 1, 1 + .1 * Math.sin(b * 20)); } g.save(); g.translate(26, 22); g.rotate(q.jaw * .62); spr(g, 'ice/dinoJ', 0, 0); g.restore(); g.rotate(-q.jaw * .16); spr(g, 'ice/dino', 0, 0); if (q.happy) spr(g, 'ice/dinoZ', 22, -14, 1.05); g.restore(); return; }
    if (q.rare === 'mouse') { const k = q.sq.x * .03, y = this.Cy - 44 + c + Math.sin(this.t * 3) * 1.4; spr(g, 'ice/mouse', q.x - q.in.x * 170, y, 1, Math.sin(this.t * 2) * .04, 1 + k, 1 - k); return; }
    const a = q.a; a.draw(g); const S = a.S; for (const o of q.on) { const k = o.sq.x * .05, z = clamp(o.k ?? 1); if (z > .02) spr(g, 'ice/s' + o.f, a.x + (o.dx + S.hx.x) * a.s, a.y + S.jump.x * a.s + o.dy * a.s, .86 * z, S.hr.x + o.dx * .006, 1.12 + k, .84 - k); }
  }
  tower(g, T) {
    const c = this.cam.x, off = T.in.x * 300, s = T.s, p = T.pts(); g.save(); g.translate(off, c); if (!T.fly) spr(g, 'ice/hold', T.x, this.Cy - 36 * s, s * .94); spr(g, 'ice/cone' + T.cone, T.x, T.y, s, 0); if (!T.fly) { g.save(); g.beginPath(); g.rect(T.x - 60, this.Cy - 34 * s, 120, 60); g.clip(); spr(g, 'ice/hold', T.x, this.Cy - 36 * s, s * .94); g.restore(); }
    const w = this.want; if (w?.ghost && !this.busy2 && !this.pay) for (let i = T.n; i < w.n; i++) spr(g, 'ice/s1', T.x, T.y - 13 * s - P * s * (i + .55), s, 0, 1, 1, .42 + .16 * Math.sin(this.t * 4 - i * .6));
    T.j.forEach((j, i) => { const q = p[i], k = j.sq.x * .042; spr(g, 'ice/s' + j.f, q.x, q.y, s, q.r, 1 + k, 1 - k); }); g.restore();
  }
  /** 注文の吹き出し */
  order_(g) {
    const w = this.want, k = this.bub.x; if (!w || k < .02) return; const l = this.lv.n, two = w.f?.length > 1, ic = !w.f && l === 2 && this.lv.q < 2, n10 = w.n > 9 ? 1 : 0, col = w.n > 5 ? 2 : 1, H = this.pay ? 98 : two ? 122 : 104, W_ = this.pay ? 224 : two ? 164 : w.f ? 178 : ic ? 154 + n10 * 30 + col * 24 : 142 + n10 * 30, q = this.guests[0], tx = q ? q.x + 14 : 100, ty = this.Cy - (q?.rare === 'mouse' ? 96 : q?.rare === 'dino' ? 176 : 196), y = Math.max(V.top + 128 + (this.Cy > 480 ? 8 : -14), ty - 132), X = (W_ > 200 ? 24 : 32) + W_ / 2, by = Math.max(y + H / 2 + 16, ty), T = this.T; this.bq = { x: X + (ic ? W_ / 2 - 30 : 0), y: y + 10 }; bubble(g, X, y, W_, H, tx, by, k); g.save(); g.translate(tx, by); g.scale(k, k); g.translate(-tx, -by);
    if (this.pay) { this.sum(g, X, y); g.restore(); return; }
    /** 「3こ」を、x を左はしにして書く。S は数字の大きさ */
    const ko = (n, x, S, c, y1 = y) => { const wd = n > 9 ? 1.2 : .6; num(g, n, x + S * wd / 2, y1, S, c, .17); ko1(g, x + S * (wd + .42), y1 + S * .06, S * .8); };
    if (w.f) w.f.forEach(([f, n], i) => { const x = X + (two ? -62 : -72), y1 = y + (two ? i ? 27 : -27 : 0), S = two ? 47 : 58, z = two ? .62 : .8, ok = this.miss && !this.lack(f); spr(g, 'ice/s' + f, x + 38 * z, y1 + 2, z); ko(n, x + 76 * z + (two ? 7 : 1), S, ok ? '#4E9A58' : '#D8432F', y1); });
    else { const x0 = X - W_ / 2 + (ic ? 16 : 24); ko(w.n, x0, 64, '#D8432F'); if (ic) { const n = w.n, h = Math.min(17, 78 / n), x1 = x0 + 64 * (n10 ? 1.98 : 1.38) + 19; for (let i = 0; i < n; i++) { const c = col > 1 ? i % 2 : 0, r = col > 1 ? i >> 1 : i, rows = Math.ceil(n / col); g.save(); if (w.lit != null && w.lit <= i) g.globalAlpha *= .35; spr(g, 'ice/s0', x1 + c * 29, y + (rows - 1) * (col > 1 ? 16.5 : h) / 2 - r * (col > 1 ? 16.5 : h) + 2, .37); g.restore(); } } }
    g.restore();
  }
  /** 100 − 80 = □。むずかしい時は、ねだんを足すところから */
  sum(g, X, y) {
    const w = this.want, p = this.pay, hard = this.lv.q > 1 && !p.hint, RD = '#C9505A', BK = '#33262A', op = (k, x, y, s) => { g.fillStyle = '#8A5A3B'; g.beginPath(); const t = s * .13; if (k === '=') { g.roundRect(x - s * .26, y - s * .2, s * .52, t, t / 2); g.roundRect(x - s * .26, y + s * .08, s * .52, t, t / 2); } else { g.roundRect(x - s * .26, y - t / 2, s * .52, t, t / 2); if (k === '+') g.roundRect(x - t / 2, y - s * .26, t, s * .52, t / 2); } g.fill(); };
    const row = (P, y, S) => { const wd = P.map(q => typeof q === 'object' ? (q.box ? S * 1.5 : String(q.n).length * S * .6) : S * .74); let x = X - wd.reduce((a, b) => a + b, 0) / 2; P.forEach((q, i) => { const c = x + wd[i] / 2; if (typeof q !== 'object') op(q, c, y, S); else if (q.box === 2) { g.fillStyle = '#FBE1DC'; g.strokeStyle = RD; g.lineWidth = 2.4; g.setLineDash([5, 4]); g.beginPath(); g.arc(c, y, S * .58, 0, TAU); g.fill(); g.stroke(); g.setLineDash([]); } else if (q.box) { g.fillStyle = '#FFE9B8'; g.strokeStyle = '#D9A067'; g.lineWidth = 2.6; g.beginPath(); g.roundRect(c - S * .66, y - S * .62, S * 1.32, S * 1.24, 8); g.fill(); g.stroke(); if (p.on.length && (!hard || p.show)) num(g, p.sum, c, y, S * (p.sum > 99 ? .62 : .84), BK); } else num(g, q.n, c, y, S, q.c); x += wd[i]; }); };
    if (hard) { const L = w.f.flatMap(([i, n]) => Array(n).fill(this.price[i])); row(L.flatMap((v, i) => i ? ['+', { n: v, c: RD }] : [{ n: v, c: RD }]), y - 22, 29); row([{ n: w.pay, c: BK }, '-', { box: 2 }, '=', { box: 1 }], y + 21, 28); } else row([{ n: w.pay, c: BK }, '-', { n: w.yen, c: RD }, '=', { box: 1 }], y, w.yen > 99 ? 32 : 37);
  }
  coin(g, v, x, y, s, r = 0) { g.save(); g.translate(x, y); g.rotate(r); spr(g, 'ice/c' + v, 0, 0, s); num(g, v, 0, v === 50 ? -13.5 * s : 0, (v === 100 ? 21 : v === 50 ? 14.5 : 26) * s, v === 10 ? '#6E3F1C' : '#3F4A57', .16); g.restore(); }
  purse(g, dy) {
    const p = this.pay || { on: [], sum: 0 }, q = this.tray(); g.save(); g.translate(0, dy); spr(g, 'ice/tray', q.x, q.y, 1); const C = this.coins(); spr(g, 'ice/hiki', W / 2, C[0].y); for (const c of C) { const k = this.cq[c.v].x * .03; this.coin(g, c.v, c.x, c.y - 4 - k * 20, 1.36 * (1 + k)); }
    if (p.gh?.length && !this.busy2) { g.save(); g.globalAlpha *= .3 + .12 * Math.sin(this.t * 4); for (const o of p.gh) this.coin(g, o.v, o.tx, o.ty, .96); g.restore(); }
    for (const o of p.on) this.coin(g, o.v, o.x, o.y, .96, o.r * .6); if (p.fly) this.coin(g, p.fly.v, p.fly.x, p.fly.y, 1.06, p.fly.r); g.restore();
  }
}
