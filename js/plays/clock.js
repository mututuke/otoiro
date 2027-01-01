// とけいの まち。大きな時計の針を回すと、町の1日が動く
//   ★1 短い針で、1日を自由に動かす（朝ごはん、おふろ、ねる…の絵が、文字盤のふちに出る） ★2 短い針で「3じ」 ★3 長い針で「3じはん」 ★4 5ふんと 1ぷん きざみ、「30ぷんご」、ごぜんと ごご
import { V, W, spr, clamp, lerp, ease, rnd, sp, spring, Co, TAU, tween, pick, shuffle } from '../stage.js';
import { Actor, castFiles } from '../actors.js';
import { len, talkLeft, load as loadSnd } from '../sound.js';
import { stamp, card } from '../text.js';
import { app } from '../app.js';
import { Level } from '../level.js';
import { Fx, Idle, dot } from './common.js';
import { fx, note, once, speak, follow, talk, glyph, num, glow, light, shine, bubble, dyed, shade, point, sweep, Nudge, Bgm, step } from './lib_c.js';

const mod = (a, n) => ((a % n) + n) % n, wrap = a => mod(a + Math.PI, TAU) - Math.PI, R0 = 122;
// 空の色。時刻で入れかわる
const SKY = { n: ['#1D2857', '#34427F', '#6A6AA8'], d: ['#86AEE0', '#F5C4C4', '#FFE4B4'], h: ['#74BFEA', '#A6D9F2', '#E2F3F4'], g: ['#7FB6E2', '#F7D3AC', '#FFE6B0'], y: ['#6A74C2', '#F0937E', '#FFCB88'] }, INKS = { g: [255, 240, 216], n: [84, 98, 186], d: [255, 228, 218], h: [255, 255, 255], y: [255, 206, 176] };
const KEY = [[0, 'n'], [4.5, 'n'], [6, 'd'], [7.6, 'h'], [15.4, 'h'], [16.7, 'g'], [17.9, 'y'], [19.3, 'n'], [24.01, 'n']];
const skyAt = H => { let i = 0; while (H >= KEY[i + 1][0]) i++; const [a, x] = KEY[i], [b, y] = KEY[i + 1]; return [x, y, x === y ? 0 : ease.io((H - a) / (b - a))]; };
// 家の中のようす
const ROOM = [[0, 'bed'], [6, 'wake'], [7, 'tab0'], [8, 'home'], [12, 'tab1'], [13, 'home'], [15, 'tab2'], [16, 'play'], [18, 'tab3'], [19, 'bath'], [20, 'bed'], [24.1, 'bed']];
const roomAt = H => ROOM.findLast(r => H >= r[0])[1];
// 町のできごと。h は、その時刻
const EV = [{ h: 6, k: 'wake', at: 0, ic: ['clk/niwa', .62, 0, 0], v: ['ohayou'] }, { h: 7, k: 'eat', at: 0, ic: ['clk/tab0', 1.5, -3, 74, 1], v: ['itadakimasu'] }, { h: 8, k: 'go', at: 0, ic: ['clk/loco', .42, 0, 16], v: ['ittekimasu'] }, { h: 10, k: 'pan', at: 1, ic: ['clk/pan', .62, 0, 8], v: ['oishii'] }, { h: 12, k: 'eat', at: 0, ic: ['pic/onigiri', .3, 0, 0, 1], v: ['itadakimasu'] }, { h: 14, k: 'back', at: 0, ic: ['clk/house', .27, -23, 26], v: ['tadaima'] }, { h: 15, k: 'eat', at: 0, ic: ['clk/tab2', 1.5, -3, 74, 1], v: ['oyatsu'] }, { h: 17, k: 'crow', at: 1, ic: ['clk/karasu', .74, 0, 11, '#F6B08A'], v: [] }, { h: 18, k: 'eat', at: 0, ic: ['clk/tab3', 1.6, -5, 68, 1], v: ['itadakimasu'] }, { h: 19, k: 'bath', at: 0, ic: ['clk/bath', .4, 0, 14], v: ['ofuro'] }, { h: 20, k: 'neru', at: 0, ic: ['home/moon', .42, 0, 0, '#34427F'], v: ['oyasumi'] }, { h: 21, k: 'fly', at: 1, ic: ['clk/loco', .36, 0, 15, '#34427F'], v: ['shuppatsu'] }];
// 遠くの家の窓 [家の x, y, 高さ, 窓…]
const TOWN = [[20, -150, 50, 1], [58, -184, 58, 2], [116, -196, 42, 1], [277, -178, 56, 2], [319, -186, 46, 1], [367, -172, 62, 2]].flatMap(([x, y, h, n], i) => Array.from({ length: n * 2 }, (_, j) => [j % 2 ? 8 : -8, 12 + 20 * (j >> 1)]).map(([a, b], j) => ({ x: x + a, y: y - h + b + 6.5, i, on: 16.9 + ((i * 7 + j * 5) % 11) * .16, off: 20.4 + ((i * 5 + j * 3) % 9) * .4 })));
const Z = 1.6, RISE = 620, HX = 5, SX = 390, STOP = 250, GAP = 117, STARS = Array.from({ length: 30 }, (_, i) => ({ x: (i * 97.3 + 31) % W, y: ((i * 61.7) % 100) / 100, s: .16 + (i * 37 % 10) / 32, f: i * 1.7 }));
let who = [];

export default class {
  static files() { who = shuffle(['rabbit', 'bear', 'cat', 'dog', 'panda', 'monkey', 'frog', 'elephant', 'duck']).slice(0, 3); return [...['sky', 'tower', 'head', 'hh', 'hm', 'pin', 'bell', 'town', 'house', 'shop', 'street', 'lamp', 'hachi', 'sig', 'sarm', 'bed0', 'bed1', 'tab0', 'tab1', 'tab2', 'tab3', 'tama', 'bath', 'shopf', 'shut', 'pan', 'cook', 'loco', 'car0', 'car1', 'niwa', 'fuku', 'karasu', 'karaB', 'karaW', 'hato'].map(n => 'clk/' + n), 'home/sun', 'home/moon', 'home/star', 'home/cloud1', 'home/cloud2', 'pic/onigiri', 'pnd/hand1', 'pnd/handD', ...castFiles(who)]; }
  static sounds() { const r = n => Array.from({ length: n }, (_, i) => i + 1); return ['mari', 'mbox', 'bell', 'harp', 'flute', 'fx_pop', 'fx_pop2', 'fx_boing', 'fx_tada', 'fx_sparkle', 'fx_swishU', 'fx_flip', 'fx_woodH', 'fx_ctick', 'fx_cbell', 'fx_ccuck', 'fx_ctrain', 'fx_cwhis', 'fx_ccock', 'fx_cowl', 'fx_ccrow', ...[...r(12).flatMap(i => ['h_' + i, 'hh_' + i]), ...r(11).map(i => 'm_' + i * 5), 'nanji', 'nanpun', 'gozen', 'gogo', 'gozengogo', ...[10, 15, 20, 30, 60].map(i => 'go_' + i), ...[10, 20, 30, 60].map(i => 'mae_' + i), 'ohayou', 'ittekimasu', 'tadaima', 'oyatsu', 'ofuro', 'oyasumi', 'shuppatsu', 'itadakimasu', 'oishii', 'yatta', 'sugoi'].filter(len)]; }
  constructor() {
    this.lv = new Level('clock', [1, 1, 2, 3, 4]); this.buttons = [this.lv.button(0)]; this.co = new Co(); this.act = new Co(); this.fx = new Fx(); this.fg = new Fx(); this.idle = new Idle(5); this.nud = new Nudge(); this.gw = 0; this.t = 0; this.n = 0; this.first = true;
    this.M = sp(60 * pick([5, 6, 6, 17]) + 40); this.tp = this.T = this.M.x; this.lw = null; this.bl = 0; this.slots = Array.from({ length: 13 }, () => ({ e: null, s: Object.assign(sp(0), { to: 0 }), on: 0 })); this.off = sp(0); this.off.to = 0; this.to = null; this.grab = null; this.swing = sp(0); this.face = sp(0); this.cu = sp(0); this.cua = -.7; this.pops = Array.from({ length: 13 }, () => sp(0)); this.bub = sp(0); this.tk = sp(0); this.puffs = []; this.trip = null; this.sum = 0; this.toggle = new Set();
    const [f, b, c] = who; this.fam = [[f, .27], [f, .2], [f, .155]].map(([k, s]) => this.cast(k, s)); this.baker = this.cast(b, .28); this.guest = this.cast(c, .26); this.bakerHop = 0; for (const [i, a] of this.fam.entries()) { a.px = [48, 116, 84][i]; a.x = HX + a.px; }
    this.props = {}; for (const k of ['bed', 'tab0', 'tab1', 'tab2', 'tab3', 'bath']) this.props[k] = sp(0); this.pan = sp(0); this.shut = sp(0); this.sg = sp(0); this.pot = sp(0); this.cz = sp(1); this.cx = sp(0); this.cy = sp(0); this.cz.to = 1; this.layout();
  }
  /** vs = 町での大きさ。できごとで近づく時だけ、Z 倍の細かさで描き、ふだんは2こまに1度だけ描きなおす */
  cast(k, s) { return Object.assign(new Actor(k, { s }), { vs: s, ix: this.nx = (this.nx || 0) + 1 }); }
  actor(g, a) { const { x, y } = a, near = this.cz.to > 1; a.s = a.vs * (near ? Z : 1); if (!near && a.c && (this.fr + a.ix) % 2) a.dirty = false; g.save(); g.translate(x, y); g.scale(a.vs / a.s, a.vs / a.s); a.x = a.y = 0; a.draw(g); a.x = x; a.y = y; g.restore(); }
  /** カメラ。k の場所へ寄る。なしなら、町ぜんたい */
  zoom(k) { const Sy = this.Sy, [z, x, y] = { house: [1.72, HX + 92, Sy - 54], shop: [1.72, SX - 92, Sy - 54], rail: [1.3, W / 2, Sy - 10] }[k] || [1, W / 2, V.h / 2]; this.cz.to = z; if (k) { this.cx.to = x; this.cy.to = y; } if (this.cz.x < 1.02) { this.cx.x = x; this.cy.x = y; } }
  view() { const z = Math.max(1, this.cz.x), w = W / z / 2, h = V.h / z / 2; return [z, clamp(this.cx.x, w, W - w), clamp(this.cy.x, h, V.h - h)]; }
  enter() { this.sk = {}; for (const k in SKY) this.sk[k] = dyed('clk/sky', k === 'n' ? SKY[k] : SKY[k].map(c => '#' + [1, 3, 5].map((i, j) => Math.min(255, Math.round(parseInt(c.slice(i, i + 2), 16) * 255 / INKS[k][j])).toString(16).padStart(2, '0')).join('')), .6); this.bgm = new Bgm('town', 100, .3); this.start(); }
  leave() { this.bgm?.stop(); for (const a of [...this.fam, this.baker, this.guest]) if (a.c) a.c.width = 0; for (const k in this.sk) if (this.sk[k]) this.sk[k].width = 0; }
  get calm() { return this.lv.n > 1 ? 15 : 6; }
  onLevel() { this.co.clear(); this.act.clear(); this.want = null; this.ev = null; this.ask = null; this.trip = null; this.crows = null; this.gone = false; this.gx = null; this.bub.to = 0; this.tk.to = 0; this.busy2 = false; this.to = null; this.zoom(); this.guest.on = 0; for (const a of [...this.fam, this.baker, this.guest]) Object.assign(a, { out: 0, mouth: null, eyes: 'open', aL: .42, aR: -.42, lx: 0, lean: 0, hr: 0 }); this.start(); }
  layout() { this.Dy = V.top + 230; const low = V.h - V.bot * .7; this.Sy = Math.round(Math.max(this.Dy + 318, low - 146)); this.by = Math.max(this.Sy - 215, this.Dy + 184); this.rail = this.Sy + 67; }
  start() { this.idle.touch(); this.miss = 0; this.clean = true; if (this.lv.n > 1) this.co.run(this.task()); else this.M.v = 40; }
  /** 町の時刻。針が とんでも、空と町は なめらかに追いかける */
  get H() { return mod(this.T, 1440) / 60; }
  flow(dt) {
    let d = this.M.x + this.off.x - this.T; while (d > 1440) { this.T += 1440; d -= 1440; } while (d < -1440) { this.T -= 1440; d += 1440; } const m = 380 * dt; this.T += Math.abs(d) < .8 ? d : clamp(d * (1 - Math.exp(-dt * 8)), -m, m);   // ぴったりの時刻まで行く（7じちょうどで、朝ごはん）
    // 空の色は、いつも 1秒より長くかけて変える。何度たたいても、昼と夜が ちかちかしない
    const [a, b, k] = skyAt(this.H), to = q => (q === a ? 1 - k : 0) + (q === b ? k : 0), v = dt / 1.2; if (!this.lw) this.lw = Object.fromEntries(Object.keys(SKY).map(q => [q, to(q)])); else for (const q in this.lw) this.lw[q] += clamp(to(q) - this.lw[q], -v, v);
    this.bl += ((this.dark2 === 'bed' !== !!this.dark ? 1 : 0) - this.bl) * (1 - Math.exp(-dt * 6));
  }

  // ---- おだい
  *task() {
    const l = this.lv.n, q = this.lv.q; this.busy2 = true; this.miss = 0; this.clean = true; this.moved = false; this.said = false; this.rest = 0; this.n++; this.nud.next();
    if (l === 4 && this.n % 2 === 0) { yield* this.quiz(); return; }
    const L = l === 2 && q < 1 ? EV.filter(e => !e.at) : EV, st = l === 2 ? 60 : l === 3 ? 30 : 5, m0 = Math.round(this.M.x / st) * st, H = mod(m0 + this.off.to, 1440) / 60, i0 = L.findIndex(e => e.h > H + .02); let i = (i0 < 0 ? 0 : i0) + (this.n === 1 ? 0 : Math.floor(rnd(0, 1.2 + Math.min(3, q)))), e, w;
    // いま針がさしている時刻は、問題にしない（さわらないのに合ってしまう）
    do { e = L[i++ % L.length]; w = e.h * 60 + (l === 3 ? (q < 1 || this.n === 1 || Math.random() < .7 ? 30 : 0) : l === 4 ? 5 * Math.round(rnd(q < 1 ? 1 : 0, 11)) : 0); } while (mod(w - m0, 720) < 1); this.ev = e; this.want = w; this.go = 0;
    if (Math.abs(this.M.x - m0) > .01) this.to = m0; yield () => this.to == null && this.cz.x < 1.05;
    this.bub.to = 1; this.bub.v = 3; fx('pop2', { v: .4 }); const a = this.teller(); if (a) { a.mouth = 'A'; a.hop(.5); } yield .2; yield* talk(this.voice(this.want)); if (a) a.mouth = null; this.busy2 = false; this.idle.touch();
  }
  teller() { return this.ev?.at ? this.baker : this.fam[this.fam[1].out ? 0 : 1]; }
  voice(m) { const h = (Math.floor(m / 60) + 11) % 12 + 1, k = Math.round(mod(m, 60)); return k === 0 ? ['h_' + h] : k === 30 && this.lv.n < 4 ? ['hh_' + h] : ['h_' + h, 'm_' + k]; }
  /** 針が合った。鐘を時刻の数だけ鳴らして、町のできごとを見せる */
  *done() {
    this.busy2 = true; this.act.stop(this.np); this.lv.win(this.clean); fx('sparkle', { v: .4 }); const goal = this.want, d = Math.round((goal - mod(this.M.x + this.off.to, 1440)) / 720) * 720; this.off.to += d; const a = this.teller(); if (a) { a.eyes = 'happy'; a.hop(.8); } this.bub.v = 5; this.fg.confetti(W / 2, this.Dy - 40, 14, .9); yield* talk(this.voice(goal)); this.bub.to = 0; yield* this.strike(goal); yield* this.play(this.ev); if (a) a.eyes = 'open'; yield .1; this.first = false; this.want = null; if (this.n % 3 === 0 || app.session?.said) { if (app.breath()) return; yield () => !talkLeft(); } this.co.clear(); this.co.run(this.task());
  }
  *strike(m) {
    const h = (Math.floor(m / 60) + 11) % 12 + 1; if (mod(m, 60) > .5) { this.ring(1); this.cuckoo(); yield .7; return; }
    for (let i = 1; i <= h; i++) { this.ring(1); this.pops[i].v = 9; step('mbox', i - 1, .35); if (i === 1 || i === h) this.cuckoo(); yield h > 6 ? .21 : h > 3 ? .3 : .42; } yield .2;
  }
  ring(v = 1) { this.swing.v += (this.swing.v >= 0 ? 1 : -1) * 7 * v; fx('cbell', { v: .5 * v }); }
  cuckoo() { const h = mod(this.M.x, 720) / 720 * TAU; this.cua = pick([-1.15, -.75, .75, 1.15].filter(a => Math.abs(wrap(a - h)) > .5)); this.cu.to = 1; this.cu.t = .7; fx('ccuck', { v: .45 }); }
  // ---- できごと
  *play(e) {
    const [p, k, b] = this.fam, all = this.fam.filter(a => !a.out), say = () => { const n = speak(e.v[0] || ''); return n || 1; }, at = e.k === 'pan' ? 'shop' : e.at ? null : 'house'; if (at) { this.zoom(at); yield .55; }
    if (e.k === 'wake') { fx('ccock', { v: .5 }); this.crow = 1.2; yield .7; for (const a of all) { a.aL = 2.1; a.aR = -2.1; a.mouth = 'O'; } yield .4; const n = say(); for (const a of all) { a.mouth = 'Laugh'; a.hop(.7); } yield n + .4; }
    else if (e.k === 'eat') { const n = say(); for (const a of all) { a.aL = 1; a.aR = -1; } yield Math.max(.8, n); for (let i = 0; i < 6; i++) { for (const a of all) { a.mouth = i % 2 ? 'U' : 'A'; if (i % 2) a.squash(.05); } step('mari', 3 + i, .35); yield .19; } for (const a of all) { a.mouth = 'Laugh'; a.hop(.6); } speak('oishii'); yield .8; }
    else if (e.k === 'go') { const n = say(); k.mouth = 'A'; k.aR = -2.2; yield n + .1; k.mouth = null; k.aR = -.42; k.out = 1; k.x = HX + 150; yield* this.walk(k, 205); this.zoom('rail'); yield* this.train(k); }
    else if (e.k === 'back') { k.out = 1; k.x = W + 40; yield* this.walk(k, 152); const n = say(); k.mouth = 'Laugh'; k.aL = 2; k.hop(.8); for (const a of [p, b]) a.hop(.6); yield n + .3; k.out = 0; k.px = 131; }
    else if (e.k === 'pan') { this.pan.to = 1; fx('pop', { v: .5 }); this.baker.mouth = 'Laugh'; this.baker.hop(.7); const c = this.guest; this.act.stop(this.off_); c.on = 1; c.x = W + 36; yield* this.walk(c, 226); c.mouth = 'A'; c.aR = -1.6; yield .3; fx('pop2', { v: .4 }); this.pan.v = -6; for (let i = 0; i < 4; i++) { c.mouth = i % 2 ? 'U' : 'A'; step('mari', 3 + i, .35); yield .17; } c.mouth = 'Laugh'; c.eyes = 'happy'; c.hop(.8); yield say() + .2; this.off_ = this.act.run((function* () { c.aR = -.42; c.eyes = 'open'; c.mouth = null; yield* this.walk(c, -40); c.on = 0; }).bind(this)()); }
    else if (e.k === 'crow') { this.crows = 0; fx('ccrow', { v: .4 }); for (const a of all) { a.aL = 2.2; a.mouth = 'O'; } yield* tween(3.4, q => { this.crows = q; const p = { x: lerp(W, 0, q), y: this.Dy }; for (const a of [...all, this.baker]) a.look = p; if (Math.random() < .02) { const a = pick(all); a.hop(.5); a.mouth = 'Laugh'; } }); this.crows = null; for (const a of all) { a.aL = .42; a.mouth = null; } this.act.run(this.train()); yield .4; }
    else if (e.k === 'bath') { say(); for (let i = 0; i < 6; i++) { const a = all[i % all.length]; a.hop(.4); this.bubbles(HX + 84 + rnd(-40, 40), this.Sy - 56); fx('pop', { v: .25, rate: rnd(1, 1.5) }); step('mbox', 3 + i, .3); a.mouth = 'Laugh'; yield .3; } }
    else if (e.k === 'neru') { for (const a of all) { a.mouth = 'O'; a.eyes = 'shut'; } yield say() + .4; for (const a of all) a.mouth = null; fx('cowl', { v: .35 }); this.owlHop = 1; yield 1.2; }
    else if (e.k === 'fly') { yield* this.train(null, true); }
    if (at) { this.zoom(); yield .15; }
    for (const a of [...this.fam, this.baker]) { a.aL = .42; a.aR = -.42; a.mouth = null; if (e.k !== 'neru') a.eyes = 'open'; }
  }
  *walk(a, x) { const d = Math.sign(x - a.x); let t = this.t, w = 0; while ((x - a.x) * d > 0) { yield 'frame'; const q = 150 * (this.t - t); a.x += d * q; t = this.t; if ((w += q) > 27) { w -= 27; a.hop(.32); fx('woodH', { v: .06, rate: 1.4 }); } a.lx = d; a.lean = d * .06; } a.x = x; a.lx = 0; a.lean = 0; }
  /** 汽車が出る。fly なら、夜空へのぼっていく */
  *train(a, fly) {
    yield () => !this.trip; const T = this.trip = { x: this.trainX(), y: 0, fly, who: a }; if (T.x < STOP - 4 || T.x > STOP + 4) { const x0 = T.x > STOP ? -150 : T.x; yield* tween(1.1, q => { T.x = lerp(x0, STOP, ease.out(q)); }); }
    if (a) { a.hop(.7); yield .3; a.out = 2; fx('pop', { v: .3 }); } fx('cwhis', { v: .45 }); this.puff(STOP + 39, 3); follow('shuppatsu', .2); yield .5; fx('ctrain', { v: .4 });
    if (fly) this.fg.confetti(STOP, this.rail - 40, 10, .7); if (fly) for (let i = 0; i < 9; i++) note('harp', [60, 64, 67, 69, 72, 76, 79, 81, 84][i], { v: .3, t: .5 + i * .11 });
    this.act.run((function* () { yield* tween(fly ? 1.8 : 2.3, q => { T.x = lerp(STOP, fly ? RISE : 760, ease.in(q)); }); if (fly) { let t = this.t; yield* tween(4.2, q => { T.x = RISE + 1000 * q; if (Math.random() < (this.t - t) * 18) this.star(T.x); t = this.t; }); } this.trip = null; this.gone = true; }).bind(this)()); yield fly ? 2.4 : 1.7;
  }
  star(x) { const p = this.carAt(Math.max(RISE + 1, x - rnd(0, 300)), true); this.fg.add({ k: 'f', life: 1.1, x: p.x, y: p.y + 10, vy: rnd(10, 60), step: (q, dt) => { q.y += q.vy * dt; }, draw: (g, q, u) => spr(g, 'home/star', q.x, q.y, .34 * (1 - u), u * 4) }); if (Math.random() < .3) step('mbox', rnd(4, 11) | 0, .25); }
  /** 走った道のりから、車の位置と傾き */
  carAt(s, fly = this.trip?.fly) {
    if (!fly || s < 200) return { x: s, y: this.rail, r: 0 };
    // 線路から浮いて右へ出たあと、左から戻ってきて、時計の前を星の線路でのぼっていく
    const f = s => { if (s < RISE) { const u = (s - 200) / (RISE - 200); return { x: s, y: this.rail - 150 * u * u }; } const u = (s - RISE) / 660; return { x: -100 + u * (W + 220), y: this.Dy + 216 - 330 * (u * u * (3 - 2 * Math.min(1, u))) + Math.sin(u * 7) * 16 }; }, p = f(s), q = f(s < RISE && s > RISE - 7 ? s - 6 : s + 6), d = s < RISE && s > RISE - 7 ? -1 : 1; return { x: p.x, y: p.y, r: Math.atan2((q.y - p.y) * d, (q.x - p.x) * d) };
  }
  /** 空の線路。夜は星、昼は にじ */
  trail(g) {
    const S = this.trip.x, w = this.nt > .5 ? 13 : 8; for (let s = Math.max(RISE, Math.ceil((S - 620) / w) * w); s < S + 74 && s < RISE + 720; s += w) { const p = this.carAt(s, true), a = clamp((S + 74 - s) / 60) * clamp((s - S + 620) / 260), i = Math.round(s / w), n = [Math.sin(p.r), Math.cos(p.r)]; for (const k of this.nt > .5 ? [2, 12] : [0, 4.4, 8.8, 13.2, 17.6]) { const x = p.x - n[0] * k, y = p.y + n[1] * k; if (this.nt > .5) { const z = .27 + .07 * Math.sin(this.t * 7 + i * 2 + k); if (i % 3 === 0) shine(g, x, y, 15, '#FFD873', a * .8); spr(g, 'home/star', x, y, z, i, 1, 1, a); } else dot(g, x, y, 4, ['#F2685C', '#F9A03F', '#FFD84D', '#6CC08B', '#5AA9E6'][k / 4.4 | 0], a * .9); } }
  }
  /** 分から決まる、汽車の位置。針を回すと、汽車も動く */
  trainX() { if (this.lv.n > 1) return this.gone ? -160 : STOP; const m = mod(this.tp, 60); return m < 16 ? lerp(STOP, 720, ease.in(m / 16)) : m < 34 ? 760 : m < 52 ? lerp(-160, STOP, ease.out((m - 34) / 18)) : STOP; }
  puff(x, n = 1) { for (let i = 0; i < n; i++) this.puffs.push({ x: x + rnd(-3, 3), y: this.rail - 78, r: rnd(5, 8), t: -i * .12, vx: rnd(-16, 4), life: rnd(1, 1.5) }); }
  bubbles(x, y) { for (let i = 0; i < 3; i++) this.fg.add({ k: 'f', life: rnd(1.4, 2.4), x: x + rnd(-14, 14), y, r: rnd(3, 7), f: rnd(6), step: (p, dt) => { p.y -= 28 * dt; p.x += Math.sin(p.t * 3 + p.f) * 12 * dt; }, draw: (g, p, u) => { g.save(); g.globalAlpha *= (1 - u) * .9; g.strokeStyle = '#FFFFFF'; g.lineWidth = 1.6; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.stroke(); g.fillStyle = 'rgba(255,255,255,.28)'; g.fill(); g.restore(); } }); }
  // ---- 読む（★4）。15ふん → 5ふん → 「30ぷんご」「20ぷんまえ」と、ごぜん・ごご → 1ぷん きざみ
  *quiz() {
    const q = this.lv.q, K = q < 1 ? ['15'] : q < 2 ? ['5'] : q < 3 ? ['go', '5', 'half'] : ['1', 'go', 'half'], R = n => Math.floor(rnd(0, n - .001)), at = (h, k) => mod(h * 60 + k, 720); this.qz = (this.qz ?? R(3)) + 1; const kind = K[this.qz % K.length], half = kind === 'half'; let m, a, d = 0, bad = [];
    this.ev = null; this.want = null;
    if (half) { const pm = R(2), h = pick(pm ? [1, 2, 3, 7, 8, 9, 10, 11] : q < 4 ? [7, 8, 9, 10, 11] : [2, 3, 4, 7, 8, 9, 10, 11]); m = h * 60 + pick([0, 0, 30]); a = m + 720 * pm; }   // 夜中の「ごぜん 2じ」は、なれてから
    else if (kind === 'go') { do { d = pick(q < 3 ? [10, 20, 30, -10, -20, -30] : [10, 15, 20, 30, 60, -10, -20, -30, -60]); m = at(R(12), 5 * R(12)); } while (q < 3 && (m % 60 + d < 0 || m % 60 + d > 59)); a = mod(m + d, 720); bad = [m - d, at(Math.floor(m / 60), a % 60), a + 60, a - 60]; }
    else { const st = +kind; let k; do k = st * R(60 / st); while (!k || st === 1 && k % 5 === 0); m = a = at(R(12), k); const h = Math.floor(m / 60); bad = [m + 60, m - 60, at(h, k + (st === 1 ? 10 : pick([15, 30, 45]))), at(h, k + (st === 1 ? pick([5, -5]) : 5)), ...(k % 5 ? [] : [at(k / 5, h * 5)])]; }
    bad = bad.map(v => mod(v, 720)).filter((v, i, L) => v !== a && L.indexOf(v) === i); const c = half ? [m, m + 720] : shuffle([a, ...shuffle(bad).slice(0, 2)]), cur = mod(this.M.x, 720), e = mod(m - cur, 720), D = e < 90 ? e + 720 : e; loadSnd(c.flatMap(v => this.voice4(v)).filter(len)).catch(() => 0);
    if (half && Math.abs(mod(this.M.x + D + this.off.to - a + 720, 1440) - 720) > 1) this.off.to += D > 360 ? -720 : 720;   // 空と町も、その時刻にする
    this.to = this.M.x + D; fx('swishU', { v: .3 }); yield () => this.to == null; if (half) yield () => Math.abs(mod(this.T - a + 720, 1440) - 720) < 30; this.ask = { kind, m: a, m0: m, d, c, out: [], w: c.map(() => sp(0)) }; this.tk.to = 1; fx('flip', { v: .5 }); this.cuckoo();
    if (d || half) { this.bub.to = 1; this.bub.v = 3; const p = this.teller(); p.mouth = 'A'; p.hop(.5); yield* talk(this.asking()); p.mouth = null; } else yield* talk(this.asking()); this.busy2 = false; this.idle.touch();
  }
  /** いまの おだいの声 */
  asking() { const q = this.ask; return !q ? this.voice(this.want) : [q.kind === 'half' ? 'gozengogo' : q.d ? (q.d > 0 ? 'go_' : 'mae_') + Math.abs(q.d) : ['nanpun', 'nanji']]; }
  ticket(i) { const n = this.ask?.c.length || 3; return { x: W / 2 + (i - (n - 1) / 2) * (n < 3 ? 166 : 127), y: V.h - V.bot * .7 - (n < 3 ? 45 : 40) }; }
  *answer(i) {
    const a = this.ask, m = a.c[i]; this.busy2 = true; this.act.stop(this.np); a.w[i].v = 9; fx('flip', { v: .5 }); yield* talk([...a.kind === 'half' ? [m < 720 ? 'gozen' : 'gogo'] : [], ...this.voice4(m)]);
    if (m === a.m) {
      this.lv.win(this.clean); a.ok = i; fx('tada', { v: .32 }); this.fg.confetti(this.ticket(i).x, this.ticket(i).y - 30, 14, .9); if (a.d) { this.to = this.M.x + a.d; yield () => this.to == null; }   // 「30ぷんご」まで、針が ほんとうに進む
      yield* this.strike(m); this.tk.to = 0; this.bub.to = 0; if (a.kind === 'half') { this.zoom('house'); yield .6; for (const b of this.fam) if (!b.out) b.hop(.6); yield 1.1; this.zoom(); yield .2; } else yield* this.train(null, this.n % 4 === 0); this.ask = null; this.first = false; yield .3; if (this.n % 3 === 0 || app.session?.said) { if (app.breath()) return; yield () => !talkLeft(); } this.co.clear(); this.co.run(this.task()); return; }
    // えらんだ時刻を、針で見せてから、もどす
    this.miss++; this.clean = false; if (this.miss === 2) this.lv.miss(); fx('boing', { v: .3, rate: 1.2 }); if (a.kind === 'half') { a.out.push(i); this.bub.v = 4; yield 1; this.busy2 = false; this.idle.touch(); return; } const back = this.M.x, d = mod(m - mod(back, 720) + 360, 720) - 360; this.to = back + d; yield () => this.to == null; yield .7; this.to = back; yield () => this.to == null; a.out.push(i); if (a.d) this.bub.v = 4; yield .2; this.busy2 = false; this.idle.touch();
  }
  voice4(m) { const h = (Math.floor(m / 60) + 11) % 12 + 1, k = Math.round(mod(m, 60)); return k ? ['h_' + h, 'm_' + k] : ['h_' + h]; }
  /** ★2 で、行き先の数字を光らせてよい時 */
  get quick() { return this.first || this.miss > 0; }

  // ---- さわる
  down(f) {
    const l = this.lv.n, [z, cx, cy] = this.view(), x = (f.x - W / 2) / z + cx, y = (f.y - V.h / 2) / z + cy, dx = x - W / 2, dy = y - this.Dy, r = Math.hypot(dx, dy); this.nud.touch(this.idle); this.idle.touch();
    if (this.ask && this.ask.ok == null && y > this.ticket(0).y - 44) { if (this.busy2) return; let i = 0; for (const j in this.ask.c) if (Math.abs(this.ticket(+j).x - x) < Math.abs(this.ticket(i).x - x)) i = +j; if (!this.ask.out.includes(i)) { this.busy2 = true; this.co.run(this.answer(i)); } return; }
    if (r < (l < 3 ? 160 : 152)) {
      this.face.v += 5; fx('ctick', { v: .3 }); if (this.grab || this.busy2 && this.lv.n > 1 || this.ask) { note('mbox', pick([72, 76, 79, 84]), { v: .4 }); this.pops[1 + (Math.random() * 12 | 0)].v = 7; return; }
      const a = Math.atan2(dx, -dy), am = mod(this.M.x, 60) / 60 * TAU, ah = mod(this.M.x, 720) / 720 * TAU, dh = Math.abs(wrap(a - ah)), dm = Math.abs(wrap(a - am)), hour = l < 3 ? !(dm < .28 && dh > .42 && r > 60) : r < 92 && r > 16 && dh < .42 && dm > .3, u = hour ? 720 : 60;   // ★1・★2 は、どこをさわっても、短い針が指についてくる（長い針の先を持った時だけ、長い針）
      this.to = null; this.grab = { f, u, a, goal: this.M.x, e: wrap(a - (hour ? ah : am)) / TAU * u, t: 0, m0: this.M.x }; f.d.c = 1; return;
    }
    this.poke(x, y);
  }
  move(f) { const G = this.grab; if (!G || G.f !== f) return; const dx = f.x - W / 2, dy = f.y - this.Dy; if (Math.hypot(dx, dy) < 16) return; const a = Math.atan2(dx, -dy); if (f.dist > 9 && G.e) { G.goal += G.e; G.e = 0; } G.goal += wrap(a - G.a) / TAU * G.u; G.a = a; G.drag = f.dist > 9; }
  up(f) {
    const G = this.grab; if (!G || G.f !== f) return; this.grab = null; const l = this.lv.n, st = l === 2 ? 60 : l === 3 ? 30 : 5; this.moved = true; this.said = false; this.rest = 0;
    if (!G.drag && G.u > 60 && l < 3) {
      // さわった数字へ、短い針が行く。★1 は、時間が先へ進むほうへ
      let d = mod(Math.round(mod(G.a, TAU) / TAU * 12) * 60 - this.M.x + 360, 720) - 360; if (l === 1 && d < -45) d += 720; if (Math.abs(d) < 4 && G.t < .3) d += 60; this.to = Math.round((this.M.x + d) / 60) * 60; if (l === 1) this.cuckoo(); return;
    }
    if (!G.drag) { if (l === 1) { this.to = (Math.floor(this.M.x / 60 + .05) + 1) * 60; this.M.v = 0; } else { this.to = (Math.round(this.M.x / st) + 1) * st; this.M.v = 0; } return; }
    this.to = l > 1 ? Math.round(G.goal / st) * st : G.goal; this.hz = 3; const d = this.to - this.M.x; this.M.v = this.M.v * d > 0 ? Math.sign(d) * Math.min(Math.abs(this.M.v), Math.abs(d) * 14) : 0;
  }
  /** おだいを、もう一度言う */
  again() { this.bub.v = 5; if (this.busy2 || talkLeft() > .1 || !once('tell', .8)) return; this.act.stop(this.np); this.np = this.act.run(talk(this.asking())); }
  poke(x, y) {
    const B = this.bx; if (B && this.bub.x > .5 && Math.abs(x - B[0]) < B[2] / 2 + 8 && Math.abs(y - B[1]) < 40) { fx('pop2', { v: .3 }); this.again(); return; }
    const Sy = this.Sy, X = this.trip ? -999 : this.trainX(); if (Math.abs(y - this.rail + 34) < 42 && x < X + 76 && x > X - 290) { fx('cwhis', { v: .4 }); this.puff(X + 39, 4); this.jolt = 1; return; }
    if (Math.abs(x - W / 2) < 46 && y > this.Dy + 140 && y < this.Dy + 240) { this.ring(1.2); this.fg.ring(W / 2, this.Dy + 190, 70, '#FFF1B8', { w: 4 }); return; }
    if (Math.hypot(x - 356, y - Sy - 40) < 40) { this.sg.v += 9; fx('woodH', { v: .4 }); if (!this.trip && this.lv.n > 1 && !this.busy2 && once('sig', 1)) this.act.run(this.train()); return; }
    if (V.h > 740 && y > Sy + 90) for (const X of [40, 316]) if (Math.abs(x - X) < 40) { this.pot.v = 8; step('harp', pick([4, 5, 6, 7]), .4); for (let i = 0; i < 6; i++) this.fg.add({ k: 'f', life: rnd(1, 1.6), x: X + rnd(-18, 18), y: Sy + 108, vx: rnd(-40, 40), vy: rnd(-90, -40), c: pick(['#F28CA8', '#FFD766', '#FFFFFF']), f: rnd(6), step: (p, d) => { p.vy += 70 * d; p.x += (p.vx + Math.sin(p.t * 5 + p.f) * 30) * d; p.y += p.vy * d; }, draw: (g, p, u) => { g.save(); g.globalAlpha *= 1 - u * u; g.translate(p.x, p.y); g.rotate(p.t * 3 + p.f); g.fillStyle = p.c; g.beginPath(); g.ellipse(0, 0, 5, 2.8, 0, 0, TAU); g.fill(); g.restore(); } }); return; }
    for (const a of [...this.fam, this.baker, this.guest]) if (a.vis && a.hit(a.x + (x - a.x) * a.s / a.vs, a.y + (y - a.y) * a.s / a.vs, 16)) { a.hop(.9); a.mouth = 'Laugh'; a.mt = .7; if (a.eyes === 'shut') { a.eyes = 'open'; a.wake = 1.4; } step('mari', pick([2, 3, 4, 5, 6]), .5); if ((this.want != null || this.ask) && a === this.teller()) this.again(); return; }
    if (y > Sy - 200 && y < Sy + 6) { if (x < 182) { this.dark = !this.dark; fx('flip', { v: .4 }); this.fam[0].hop(.5); return; } if (x > 212) { this.pan.v = 8; this.baker.hop(.7); fx('pop', { v: .4 }); this.bubbles; return; } }
    if (y > Sy - 170 && y < Sy - 70 || y < Sy - 70 && y > Sy - 175) { let m = 40, b = null; for (const w of TOWN) { const d = Math.hypot(w.x - x, Sy + w.y - y); if (d < m) { m = d; b = w; } } if (b) { this.toggle.has(b) ? this.toggle.delete(b) : this.toggle.add(b); step('mbox', b.i + 4, .5); return; } }
    this.fg.ring(x, y, 34, '#FFFDF4', { w: 4 }); note('mbox', pick([72, 76, 79, 81]), { v: .35 });
  }

  update(dt) {
    this.t += dt; this.fr = (this.fr || 0) + 1; const l = this.lv.n, M = this.M, was = M.x; this.co.update(dt); this.act.update(dt); this.fx.update(dt); this.fg.update(dt); this.bgm?.update(); this.idle.update(dt);
    const G = this.grab; if (G) { G.t += dt; if (G.t > .16 && G.e) { const k = Math.min(1, dt * 12); G.goal += G.e * k; G.e *= 1 - k; } spring(M, G.goal, G.u > 60 ? 4 : 7, 1, dt); this.idle.touch(); }
    else if (this.to != null) { const far = Math.abs(this.to - M.x); spring(M, this.to, this.hz || (far > 200 ? 1.1 : 1.9), 1, dt); if (far < .05 && Math.abs(M.v) < .6) { M.x = this.to; M.v = 0; this.to = null; } }
    else if (l === 1) { const base = this.idle.t > 3 ? 3.2 : 0; M.v = base + (M.v - base) * Math.exp(-dt * 1.15); M.x += M.v * dt; } else M.v = 0; if (this.to == null) this.hz = 0;
    if (l === 1) { const d = mod(M.x - this.tp, 60), k = 26 * dt; this.tp += d > 58.5 || d < k ? (d > 30 ? d - 60 : d) : M.x >= was ? k : -Math.min(k, 60 - d); } this.day(dt);
    spring(this.off, this.off.to, 1, 1, dt); this.flow(dt); this.dm = (M.x - was) / 60 * TAU; const v = Math.abs(M.x - was) / Math.max(.001, dt), up = M.x > was;
    if (Math.floor(M.x / 5) !== Math.floor(was / 5) && this.t - (this.tt || 0) > .05) { this.tt = this.t; if (v > 5) fx('ctick', { v: v > 200 ? .1 : .2, rate: rnd(.95, 1.08) }); }
    if (Math.floor(M.x / 60) !== Math.floor(was / 60)) this.hour(v, up);
    if (l === 1) { this.sum += Math.abs(M.x - was); if (this.sum > 1200 && this.t - (this.tb || 0) > 24 && v < 30 && !G) { this.sum = 0; this.tb = this.t; this.fg.confetti(W / 2, this.Dy - 40, 20, 1); fx('tada', { v: .3 }); this.nap = 2.5; } if (this.nap > 0) this.nap = app.breath() || !app.session?.said ? 0 : this.nap - dt; }   // nap：さわり続ける子でも、指がはなれた すきに 時間を見る
    if (this.want != null && !G && this.to == null && !this.busy2) { this.rest += dt; const ok = Math.abs(mod(M.x - this.want + 360, 720) - 360) < .5; if (ok) this.co.run(this.done()); else if (this.moved) { if (this.rest > .5 && !this.said) { this.said = true; this.act.stop(this.np); this.np = this.act.run(this.nope()); } if (this.rest > 4.5 && this.moved) { this.moved = false; this.miss++; this.clean = false; if (this.miss === 2) this.lv.miss(); } } }
    spring(this.swing, 0, 1.5, .1, dt); spring(this.pot, 0, 3, .2, dt); spring(this.cz, this.cz.to, 1.05, 1, dt); if (this.cx.to != null) { spring(this.cx, this.cx.to, 1.05, 1, dt); spring(this.cy, this.cy.to, 1.05, 1, dt); } spring(this.face, 0, 3.4, .22, dt); spring(this.bub, this.bub.to || 0, 3, .5, dt); spring(this.tk, this.tk.to || 0, 2.6, .6, dt); for (const p of this.pops) spring(p, 0, 3.2, .24, dt); if (this.ask) for (const p of this.ask.w) spring(p, 0, 3.2, .24, dt);
    this.gw += ((this.want != null && !this.busy2 && (l === 2 ? this.quick || this.nud.ask(this.idle.t)?.[0] === 'ans' : l < 3 || this.miss > 0) ? 1 : 0) - this.gw) * (1 - Math.exp(-dt * 7));
    this.cu.t = (this.cu.t || 0) - dt; if (this.cu.t < 0) this.cu.to = 0; spring(this.cu, this.cu.to || 0, 3.4, .34, dt); this.jolt = Math.max(0, (this.jolt || 0) - dt * 2.4); this.crow = Math.max(0, (this.crow || 0) - dt); this.owlHop = Math.max(0, (this.owlHop || 0) - dt);
    this.town(dt, v);
  }
  /** 文字盤のふちの絵を、午前と午後で入れかえる */
  day(dt) {
    const l = this.lv.n, w = this.want != null, half = l === 2 && this.ev ? +(this.ev.h > 12) : +(mod(this.H - .5, 24) >= 12), H = this.H; for (let i = 1; i < 13; i++) {
      const m = this.slots[i], e = EV.find(e => (e.h + 11) % 12 + 1 === i && +(e.h > 12) === half), see = e && (l === 1 || l === 2 && w && (this.lv.q < 1 || this.miss > 0 && e === this.ev)) ? e : null; if (m.e !== see) { m.s.to = 0; if (m.s.x < .06) { m.e = see; m.s.to = see ? 1 : 0; } } else if (see) m.s.to = 1;
      spring(m.s, m.s.to, 3.4, .46, dt); const on = m.e && (l === 1 ? H > m.e.h - .14 && H < m.e.h + .8 : m.e === this.ev) ? 1 : 0; m.on += (on - m.on) * (1 - Math.exp(-dt * 9));
    }
  }
  hour(v, up) {
    const h = mod(Math.floor(this.M.x / 60 + (up ? 0 : 1)) + 11, 12) + 1, l1 = this.lv.n === 1; if (h === this.lh && this.t - this.lt < .9) return; this.lh = h; this.lt = this.t; this.pops[h].v = 8; 
    if (this.idle.t > 50) return;   // だれもさわっていない時は、鐘も声も休む
    if (l1 && !this.trip && h === 12 && (this.H < 1 || this.H > 23)) { this.nights = (this.nights || 0) + 1; if (this.nights % 2) this.act.run(this.train(null, true)); }   // 真夜中に、汽車が空へのぼる
    if (this.busy2 && !l1) { if (v > 60) step('mbox', h, .2); return; }
    if (v > 260) { step('mbox', h, .4); this.swing.v += 1.5; } else { this.ring(.7); if (v < 200) this.cuckoo(); if (talkLeft() <= 0 && l1) speak('h_' + h); }
  }
  *nope() { const a = this.teller(); yield* talk(this.voice(this.M.x)); if (a && this.want != null) { a.hr = .2; yield .14; a.hr = -.2; yield .14; a.hr = 0; this.bub.v = 4; } }
  // ---- 町の人たち
  town(dt, v) {
    const H = this.H, k = this.dark2 = roomAt(H), Sy = this.Sy, fl = Sy - 9, [p, c, b] = this.fam, l1 = this.lv.n === 1, away = H >= 8.1 && H < 14; for (const n in this.props) spring(this.props[n], n === k ? 1 : 0, n === k ? 2.6 : 4, n === k ? .5 : 1, dt);
    if (k !== this.rk) { this.rk = k; if (this.t > .3) { if (this.idle.t < 50) fx('flip', { v: .22 }); for (const a of this.fam) { a.squash(.1); if (!this.busy2) a.eyes = 'open'; } } if (l1 && v < 90 && this.t > 1 && this.idle.t < 50 && talkLeft() <= 0) { const s = { wake: 'ohayou', tab0: 'itadakimasu', tab1: 'itadakimasu', tab3: 'itadakimasu', tab2: 'oyatsu', bath: 'ofuro', bed: 'oyasumi' }[k]; if (s) this.act.run((function* () { yield .3; yield () => talkLeft() < .02; yield .12; if (talkLeft() < .02) speak(s); })()); if (k === 'wake') { this.crow = 1.2; fx('ccock', { v: .4 }); } } }
    if (!this.busy2 || l1) c.out = l1 ? (H > 8.02 && H < 13.98 ? 1 : 0) : away ? 2 : 0; if (l1 && c.out) { const w = H < 8.6 ? lerp(HX + 150, W + 60, (H - 8.02) / .58) : H > 13.4 ? lerp(W + 60, HX + 150, (H - 13.4) / .58) : 999; if (w === 999) c.out = 2; else { c.lx = H < 9 ? 1 : -1; if (Math.abs(w - c.x) > .2 && Math.random() < dt * 5) c.hop(.3); c.x = w; } }
    const spot = { bed: [[56, -48], [116, -42], [89, -38]], wake: [[44], [118], [84]], home: [[42], [131], [90]], play: [[40], [118], [82]], bath: [[50, -70], [90, -66], [120, -60]] }[k] || [[36, -67], [130, -62], [86, -60]];
    this.fam.forEach((a, i) => {
      a.vis = !(i === 1 && a.out === 2); if (i === 1 && a.out) { a.y = Sy + 15 - 226 * a.vs; a.update(dt); return; } const [x, y] = spot[i], d = x - a.px; a.px += clamp(d, -110 * dt, 110 * dt); if (Math.abs(d) > 4 && Math.random() < dt * 6) a.hop(.3); a.x = HX + a.px; const Y = y != null ? fl + y : fl - 226 * a.vs; a.yy = a.yy == null ? Y : a.yy + (Y - a.yy) * Math.min(1, dt * 9); a.y = a.yy;
      if (!this.busy2) { a.wake = (a.wake || 0) - dt; a.eyes = k === 'bed' && a.wake < 0 ? 'shut' : k === 'bath' || k === 'play' ? 'happy' : 'open'; a.mt = (a.mt || 0) - dt; const eat = k.startsWith('tab') && H - Math.floor(H) > .1; a.mouth = a.mt > 0 ? 'Laugh' : v > 700 ? 'O' : eat ? (Math.sin(this.t * 7 + i * 2) > 0 ? 'A' : 'U') : k === 'play' || k === 'bath' ? 'Laugh' : null; a.aL = v > 700 || k === 'bath' ? 2.1 : k.startsWith('tab') ? .9 : .42; a.aR = -a.aL; if (k === 'play' && Math.random() < dt * 1.6) a.hop(.8); if (k === 'bath' && Math.random() < dt * 1.2) this.bubbles(HX + 84 + rnd(-40, 40), Sy - 56); }
      if (this.crows == null) a.look = v > 30 ? this.tip() : null; a.update(dt);
    });
    const open = H > 5.6 && H < 19.4, B = this.baker; B.vis = open; spring(this.shut, open ? 0 : 1, 2, .7, dt); B.x = SX - 88; B.y = fl - 226 * B.vs + 9; if (this.crows == null) B.look = v > 30 ? this.tip() : null; B.mt = (B.mt || 0) - dt; if (!this.busy2) B.mouth = B.mt > 0 ? 'Laugh' : v > 700 ? 'O' : null; if (open) B.update(dt); if (!this.busy2 || l1) this.pan.to = H >= 10 && H < 11.6 || H >= 15 && H < 16.4 ? 1 : 0; else if (this.ev?.k !== 'pan') this.pan.to = 0; spring(this.pan, this.pan.to || 0, 2.8, .4, dt); if (this.pan.x > .5 && Math.random() < dt * 5) this.fg.add({ k: 'f', life: 1.5, x: SX - 126 + rnd(-18, 18), y: Sy - 78, f: rnd(6), step: (p, d) => { p.y -= 17 * d; p.x += Math.sin(p.t * 4 + p.f) * 9 * d; }, draw: (g, p, u) => dot(g, p.x, p.y, 2 + u * 4, '#FFFFFF', (1 - u) * .5) });
    const g = this.guest; if (l1) { const on = H > 10.2 && H < 11.4 || H > 15.3 && H < 16.3; g.on = on; if (on) { const u = H > 15 ? (H - 15.3) / 1 : (H - 10.2) / 1.2; const x = u < .3 ? lerp(W + 40, 226, u / .3) : u < .7 ? 226 : lerp(226, -50, (u - .7) / .3); if (Math.abs(x - g.x) > .2 && Math.random() < dt * 5) g.hop(.3); g.x = x; } } g.vis = g.on; g.y = Sy + 16 - 226 * g.vs; if (g.on) g.update(dt);
    const X = this.trip ? this.trip.x : this.trainX(), dx = Math.abs(X - (this.lx ?? X)) / Math.max(.001, dt); if (!this.trip && this.lv.n > 1 && this.gone) { this.gx = (this.gx ?? -160) + dt * 190; if (this.gx > STOP) { this.gone = false; this.gx = null; } } this.lx = X; const at = this.trip ? X : this.gx ?? X; spring(this.sg, at > -140 && at < 640 ? 1 : 0, 2.2, .34, dt); if (dx > 25 && dx < 3000 && Math.random() < dt * 9 && !this.trip?.fly) this.puff(X + 39); for (const q of this.puffs) { q.t += dt; if (q.t > 0) { q.x += q.vx * dt; q.y -= 34 * dt; } } this.puffs = this.puffs.filter(q => q.t < q.life);
  }
  tip() { const [u, r] = this.lv.n < 3 ? [720, 70] : [60, 100], a = mod(this.M.x, u) / u * TAU; return { x: W / 2 + Math.sin(a) * r, y: this.Dy - Math.cos(a) * r }; }

  // ---- 描く
  draw(g) {
    const H = this.H, Sy = this.Sy, Dy = this.Dy, L = this.lw || { n: 1 }, sum = Object.values(L).reduce((a, b) => a + b, 0) || 1, hz = Sy - 100, nt = L.n / sum, [z, cx, cy] = this.view(); let acc = 0; this.nt = nt; g.save(); if (z > 1.001) { g.translate(W / 2, V.h / 2); g.scale(z, z); g.translate(-cx, -cy); }
    g.save(); for (const q of Object.keys(L).filter(q => L[q] > .004 && this.sk?.[q]).sort((p, q) => L[q] - L[p])) { acc += L[q]; g.globalAlpha = L[q] / acc; g.drawImage(this.sk[q], 0, 0, W, hz + 4); } g.restore();
    const orb = (n, c, s) => { const u = mod(H - c + 12, 24) - 12; if (Math.abs(u) > 7.4) return; const q = u / 6 * 1.35, x = W / 2 + Math.sin(q) * 172, y = lerp(hz - 60, V.top + 34, Math.cos(q) * 1.02 + .02); const hid = n === 'home/sun' ? 1 : clamp((hz - 150 - y) / 46) * clamp(nt * 3); if (hid <= 0) return; if (n === 'home/moon') shine(g, x, y, 92, '#FFE9B0', hid * .5); spr(g, n, x, y, s, Math.sin(this.t * .6) * .05 + (n === 'home/sun' ? this.T * .004 : 0), 1, 1, hid); }; orb('home/sun', 12, .74);
    for (const [n, x, y, s, w] of [['home/cloud1', 40, .34, .62, 5], ['home/cloud2', 300, .2, .74, 7], ['home/cloud1', 220, .56, .5, 4]]) spr(g, n, mod(x + this.t * w + this.T * .12, W + 160) - 80, V.top + y * (hz - V.top), s, 0, 1, 1, 1 - nt * .45);
    const cr = this.lv.n === 1 && H > 16.7 && H < 18.1 ? (H - 16.7) / 1.4 : null; if (cr != null) for (let i = 0; i < 5; i++) this.karasu(g, lerp(W + 60, -230, cr) + i * 38, V.top + 74 + (i * 17 % 40) + Math.sin(this.t * 2 + i) * 6 + cr * 30, .5 + (i % 3) * .1, 0, Math.cos(this.t * 9 + i));
    spr(g, 'clk/town', 0, Sy); const f = this.face.x * .012; spr(g, 'clk/tower', W / 2, Dy); spr(g, 'clk/bell', W / 2, Dy + 152, .94, this.swing.x * .32);
    this.house(g); this.shop(g); spr(g, 'clk/street', 0, Sy); spr(g, 'clk/lamp', 195, Sy + 6); for (const c of [this.fam[1], this.guest]) if (c.vis && (c === this.guest || c.out === 1)) this.actor(g, c); this.cars(g); this.home(g);
    // 夜の色。家と店の中は、あかりがついている
    const c = [0, 1, 2].map(i => Math.round(Object.keys(L).reduce((v, q) => v + L[q] * INKS[q][i], 0) / sum)); if (c[0] + c[1] + c[2] < 755) { g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = `rgb(${c})`; g.beginPath(); g.rect(0, 0, W, V.h); g.rect(HX + 11.5, Sy - 111, 145, 103); if (this.shut.x < .5) g.rect(SX - 156.5, Sy - 102, 143, 94); g.fill('evenodd'); const b = this.bl; g.fillStyle = `rgb(${lerp(255, 122, nt * b) | 0},${lerp(255, lerp(238, 132, b), nt) | 0},${lerp(255, lerp(200, 204, b), nt) | 0})`; g.fillRect(HX + 11.5, Sy - 111, 145, 103); g.restore(); }
    if (nt > .05) { for (const s of STARS) spr(g, 'home/star', s.x, 14 + s.y * (Sy - 330), s.s * (.8 + .2 * Math.sin(this.t * 2.2 + s.f)), s.f, 1, 1, nt * .95); orb('home/moon', 0, .68); }
    if (nt > .3) { const q = clamp((nt - .3) * 1.5), spill = (x, w, a) => { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.drawImage(light('#FFB84D', 1), x - w * .66, Sy - 152, w * 1.32, 184); g.globalAlpha = a * 1.2; g.drawImage(light('#FFB84D', 1), x - w * .62, Sy - 20, w * 1.24, 56); g.restore(); }; if (this.bl < .97) spill(HX + 84, 150, q * .5 * (1 - this.bl)); if (this.shut.x < .5) spill(SX - 85, 148, q * .5 * (1 - this.shut.x)); }
    for (const w of TOWN) { const on = this.toggle.has(w) !== (H > w.on && H < w.off || H < 6.4 && H > 5.2 && w.i % 2 === 0 && w.on < 17.6); if (on && nt + L.y * .8 > .1) { shine(g, w.x, Sy + w.y, 26, '#FFC45C', .7); g.fillStyle = '#FFE59A'; g.beginPath(); g.roundRect(w.x - 5.2, Sy + w.y - 6.4, 10.4, 12.8, 1.6); g.fill(); g.fillStyle = 'rgba(150,90,40,.5)'; g.fillRect(w.x - .6, Sy + w.y - 6.4, 1.2, 12.8); } }
    if (nt > .3) { const q = clamp((nt - .3) * 1.5); shine(g, 195, Sy - 79, 92, '#FFC45C', q); g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = q * .5; g.drawImage(light('#FFB84D'), 195 - 74, Sy - 8, 148, 44); g.restore(); this.lights(g, nt); } this.dial(g, nt, f); if (this.trip?.fly) { this.trail(g); this.cars(g, true); if (nt > .3) this.lights(g, nt, true); } if (this.crows != null) for (let i = 0; i < 5; i++) { const u = this.crows * 1.5 - i * .11, f = Math.sin(this.t * 10 + i * 2); if (u > 0 && u < 1) this.karasu(g, lerp(W + 50, -60, u), lerp(Dy + 190, V.top + 70, ease.sine(u)) + (i * 41 % 74) - 20 + f * 4, .84 + (i % 3) * .16, .16, f); } this.fg.draw(g); if (nt > .4 && this.dark2 === 'bed') this.zzz(g); this.tasks(g); g.restore(); this.tickets(g); this.fx.draw(g); this.hint(g);
  }
  /** とぶ からす。奥の羽、体、手前の羽。羽は、つけ根で上下する */
  karasu(g, x, y, s, r, f) { g.save(); g.translate(x, y); g.rotate(r); g.scale(s, s); spr(g, 'clk/karaW', 5, 0, .92, .12, 1, f * .75 + .2); spr(g, 'clk/karaB', 0, 0); spr(g, 'clk/karaW', 0, 0, 1, 0, 1, f * .8 + .15); g.restore(); }
  zzz(g) { for (let i = 0; i < 3; i++) { const u = mod(this.t * .32 + i / 3, 1), x = HX + 124 + u * 34 + Math.sin(u * 9) * 4, y = this.Sy - 74 - u * 56, s = 5 + u * 7; g.save(); g.globalAlpha = Math.sin(u * 3.14) * .9; g.strokeStyle = '#FFF6D8'; g.lineWidth = 2.6; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(x - s / 2, y - s / 2); g.lineTo(x + s / 2, y - s / 2); g.lineTo(x - s / 2, y + s / 2); g.lineTo(x + s / 2, y + s / 2); g.stroke(); g.restore(); } }
  house(g) {
    const Sy = this.Sy, fl = Sy - 10, k = this.rk, [p, c, b] = this.fam, P = this.props, x = HX + 84; if (this.H > 5.6 && this.H < 7.4 || this.crow > 0) { const u = this.H > 5.6 && this.H < 7.4 ? 1 : 0; spr(g, 'clk/niwa', HX + 92, Sy - 210 - Math.sin(clamp(this.crow || 0) * 3.14) * 10, .8 * (u || 1), Math.sin((this.crow || 0) * 12) * .1, -1); }
    spr(g, 'clk/house', HX, Sy); g.save(); g.beginPath(); g.rect(HX + 11, Sy - 111, 146, 106); g.clip(); const pop = (n, s) => { const q = P[s].x; if (q > .03) spr(g, 'clk/' + n, x, fl, 1, 0, .9 + .1 * q, q); }; pop('bed0', 'bed'); for (const a of [p, c, b]) if (!(a === c && a.out)) this.actor(g, a); pop('bed1', 'bed'); for (const t of ['tab0', 'tab1', 'tab2', 'tab3']) pop(t, t); pop('bath', 'bath'); if (k === 'play') { const u = this.t * .62 % 2, q = u < 1 ? u : 2 - u; spr(g, 'clk/tama', HX + lerp(58, 122, q), fl - 13 - Math.abs(Math.sin(u % 1 * Math.PI)) * 44, .82, this.t * 5); } g.restore();
  }
  shop(g) {
    const Sy = this.Sy, H = this.H, B = this.baker; if (H > 19 || H < 5.4) spr(g, 'clk/fuku', SX - 84, Sy - 184 - Math.abs(Math.sin((this.owlHop || 0) * 9)) * 6, .74, Math.sin(this.t * .8) * .06); spr(g, 'clk/shop', SX, Sy); g.save(); g.beginPath(); g.rect(SX - 158, Sy - 124, 146, 119); g.clip(); if (B.vis) { this.actor(g, B); spr(g, 'clk/cook', B.x + B.S.hx.x * B.vs, B.y - 62 * B.vs + B.S.jump.x * B.vs, .62, B.S.hr.x); } spr(g, 'clk/shopf', SX - 86, Sy - 8); if (this.pan.x > .03) spr(g, 'clk/pan', SX - 126, Sy - 53, .74, 0, .9 + .1 * this.pan.x, this.pan.x); const s = this.shut.x; if (s > .01) spr(g, 'clk/shut', SX - 85, Sy - 118 - 110 * (1 - s), 1); g.restore(); g.save(); g.beginPath(); g.rect(SX - 176, Sy - 132, 180, s > .01 ? 30 : 23); g.clip(); spr(g, 'clk/shop', SX, Sy); g.restore();
  }
  /** sky = 空を飛んでいる車だけ（時計の前に、夜の色を重ねずに描く） */
  cars(g, sky = false) {
    const T = this.trip, X = T ? T.x : this.gx ?? this.trainX(); if (!sky) this.wagons = []; if (!sky) for (const q of this.puffs) if (q.t > 0) { const u = q.t / q.life; dot(g, q.x, q.y, q.r * (.6 + u * 1.5), '#FFFFFF', (1 - u) * .85); }
    for (let i = 2; i >= 0; i--) { const s = X - i * GAP; if ((!!T?.fly && s >= RISE) !== sky) continue; const p = this.carAt(s, T?.fly); if (p.x < -90 || p.x > W + 90) continue; const y = p.y + Math.sin(s * .11 + i) * .9 - (this.jolt ? Math.abs(Math.sin(this.jolt * 14 + i)) * 3 : 0); spr(g, i ? 'clk/car' + (i - 1) : 'clk/loco', p.x, y, 1, p.r); this.wagons.push([i, p.x, y, p.r, sky]); }
  }
  /** 手前のホーム。汽車が来ると、信号の うでが上がる */
  home(g) { const Sy = this.Sy, lo = Sy + 146 + clamp(this.tk.x) * 130; spr(g, 'clk/sig', 370, Sy + 100); spr(g, 'clk/sarm', 370, Sy + 28, .92, -this.sg.x * .8 + .06, -1); if (V.h > 740) { spr(g, 'clk/hachi', 40, lo, .84 * (1 + this.pot.x * .01), Math.sin(this.t * 1.3) * .012, 1 + this.pot.x * .03, 1 - this.pot.x * .03); spr(g, 'clk/hachi', 316, lo + 6, .84, 0, -1); } }
  lights(g, nt, sky = false) { for (const [i, x, y, r, air] of this.wagons || []) { if (air !== sky) continue; g.save(); g.translate(x, y); g.rotate(r); g.globalAlpha = clamp((nt - .3) * 1.8); g.fillStyle = '#FFE08A'; for (const [a, b, w, h] of i ? [[-42, -53, 25, 21], [-12.5, -53, 25, 21], [17, -53, 25, 21]] : [[-48, -56, 22, 20]]) { g.beginPath(); g.roundRect(a, b, w, h, 4); g.fill(); } if (i) shine(g, 0, -42, 74, '#FFB84D', clamp((nt - .3) * 1.4) * .42); g.restore(); if (!i) { const q = clamp((nt - .3) * 1.4); g.save(); g.translate(x, y); g.rotate(r); shine(g, 60, -29, 44, '#FFD98A', q); g.globalCompositeOperation = 'lighter'; g.globalAlpha = q * .17; const l = this.beam ||= g.createLinearGradient(60, 0, 190, 0); if (!l.ok) { l.ok = 1; l.addColorStop(0, 'rgba(255,217,138,.7)'); l.addColorStop(1, 'rgba(255,217,138,0)'); } g.fillStyle = l; for (const k of [1, .74, .5, .28]) { g.beginPath(); g.moveTo(60, -31); g.lineTo(190, -29 - 34 * k); g.lineTo(190, -27 + 36 * k); g.lineTo(60, -27); g.closePath(); g.fill(); } g.restore(); } } }
  dial(g, nt, f) {
    const Dy = this.Dy, M = this.M.x, l = this.lv.n, X = W / 2; if (nt > .1) shine(g, X, Dy, 330, '#FFC45C', nt * .62);
    const c = this.cu.x; if (c > .02) { const a = this.cua, R = 128 + 40 * c, x = X + Math.sin(a) * R, y = Dy - Math.cos(a) * R; g.save(); g.strokeStyle = '#8A5A3B'; g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i <= 8; i++) { const r = 110 + (R - 116) * i / 8, w = i % 2 ? 6 : -6; g.lineTo(X + Math.sin(a) * r + Math.cos(a) * w, Dy - Math.cos(a) * r + Math.sin(a) * w); } g.stroke(); g.restore(); spr(g, 'clk/hato', x, y, 1.05, Math.sin(this.t * 16) * .1 * c, a < 0 ? -1 : 1); }
    g.save(); g.translate(X, Dy); g.scale(1 + f, 1 + f); g.rotate(this.swing.x * .006); spr(g, 'clk/head', 0, 0); if (nt > .1) { g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = nt * .3; g.fillStyle = '#FFD98A'; g.beginPath(); g.arc(0, 0, R0, 0, TAU); g.fill(); g.restore(); }
    for (let i = 1; i < 13; i++) { const m = this.slots[i], k = m.s.x; if (!m.e || k < .03) continue; const a = i / 12 * TAU, x = Math.sin(a) * 134, y = -Math.cos(a) * 134, z = 1 + m.on * (.16 + .04 * Math.sin(this.t * 6)); if (m.on > .03) glow(g, x, y, 44, '#FFF6CF', m.on); g.save(); g.translate(x, y); g.scale(z * k, z); this.medal(g, m.e); g.restore(); }
    const ah = mod(M, 720) / 720 * TAU, am = mod(M, 60) / 60 * TAU, h = Math.floor(mod(M + (l === 2 ? 1 : 0), 720) / 60), H1 = h || 12;
    // いま「なんじ」の部屋。3じはんでも、短い針は「3」の部屋にいる
    if (l > 2) { g.save(); g.globalAlpha = .5; g.fillStyle = '#FFE3A0'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 112, h / 12 * TAU - TAU / 4, (h + 1) / 12 * TAU - TAU / 4); g.closePath(); g.fill(); g.restore(); }
    const want = this.want != null && this.gw > .02 ? (Math.floor(this.want / 60) + 11) % 12 + 1 : 0, q = this.ask;
    // 「30ぷんご」で まちがえたら、針の進むところを、おびで見せる
    if (q?.d && this.miss > 0 && q.ok == null) { const hr = Math.abs(q.d) === 60, a0 = hr ? q.m0 / 720 * TAU : q.m0 % 60 / 60 * TAU, a1 = a0 + q.d / (hr ? 720 : 60) * TAU, s = Math.sign(q.d), R = hr ? 66 : 111, u = ease.io(clamp((this.t % 2.4) / 1.3)), e = lerp(a0, a1, u), c = s > 0 ? '#E0662C' : '#3E7FC1'; g.save(); g.lineCap = 'round'; g.strokeStyle = c; g.globalAlpha = .28; g.lineWidth = 13; g.beginPath(); g.arc(0, 0, R, a0 - TAU / 4, a1 - TAU / 4, s < 0); g.stroke(); g.globalAlpha = .9; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, R, a0 - TAU / 4, e - TAU / 4, s < 0); g.stroke(); g.fillStyle = c; g.translate(Math.sin(e) * R, -Math.cos(e) * R); g.rotate(e + (s > 0 ? 0 : Math.PI)); g.beginPath(); g.moveTo(15, 0); g.lineTo(-2, -11); g.lineTo(-2, 11); g.closePath(); g.fill(); g.restore(); }
    for (let i = 1; i <= 12; i++) { const a = i / 12 * TAU, p = this.pops[i].x * .07, x = Math.sin(a) * 90, y = -Math.cos(a) * 90, near = i === H1; if (i === want) glow(g, x, y, 25 + Math.sin(this.t * 5) * 3, '#FFC94A', .85 * this.gw); g.save(); g.translate(x, y); g.scale(1 + p, 1 + p); num(g, i, 0, 0, near ? 34 : 29, near ? '#D9402F' : '#4A3A44', .15); g.restore(); if (l === 4 && (this.lv.q < 2 || this.miss)) num(g, i * 5 % 60, Math.sin(a) * 129.5, -Math.cos(a) * 129.5, 14.5, '#6B3F0C', .16); }
    // 長い針が1コマで大きく回る時は、通った所に薄く重ねて、ちらつかせない
    for (const [n, a, z] of [['hh', ah, 3], ['hm', am, 5]]) { const s = shade('clk/' + n, 4), D = n === 'hm' ? this.dm || 0 : 0, k = Math.min(24, Math.max(1, Math.ceil(Math.abs(D) / .045))), o = Math.min(1, 1.9 / k); for (let i = k - 1; i >= 0; i--) { const q = a - D * .75 * i / k; if (s) { g.save(); g.translate(z * .5, z); g.rotate(q); g.globalAlpha *= .34 * o; g.drawImage(s.c, s.x, s.y, s.w, s.h); g.restore(); } spr(g, 'clk/' + n, 0, 0, 1, q, 1, 1, o); } } spr(g, 'clk/pin', 0, 0, 1); g.restore();
  }
  /** できごとの絵の、まるい札 */
  medal(g, e) {
    const [n, s, dx, dy, cut] = e.ic; stamp(g, 'medal', -30, -28, 60, 62, z => { card(z, -23.5, -23.5, 47, 47, 23.5, '#FFFBF0', 5); });
    g.save(); g.beginPath(); g.arc(0, 0, 19.6, 0, TAU); g.fillStyle = typeof cut === 'string' ? cut : e.h > 16 && e.h !== 18 && e.h !== 19 ? '#34427F' : '#BFE0EE'; g.fill(); g.clip(); spr(g, n, dx * .8, dy * .8, s * .8); g.restore();
  }
  /** 「3じ25ふん」を、まん中そろえで書く */
  time(g, m, x, y, S, c = '#33262A', half = true, max = 0) {
    const h = (Math.floor(m / 60) + 11) % 12 + 1, k = Math.round(mod(m, 60)), K = S * .74, P = [[h, 0], ['じ']]; if (k === 30 && half) P.push(['は'], ['ん']); else if (k) P.push([k, 0], [[2, 5, 7, 9].includes(k % 10) ? 'ふ' : 'ぷ'], ['ん']); const w = P.map(p => p.length > 1 ? String(p[0]).length * S * .6 + (String(p[0])[0] === '1' ? -S * .1 : 0) : K * 1.0), all = w.reduce((a, b) => a + b, 0); if (!g) return all; if (max && all > max) return this.time(g, m, x, y, S * max / all, c, half); let X = x - all / 2; P.forEach((p, i) => { if (p.length > 1) num(g, p[0], X + w[i] / 2, y, S, c); else glyph(g, p[0], X + w[i] / 2, y + S * .1, K, '#8A5A3B', .14); X += w[i]; });
  }
  /** 数字と かなを、1行に まん中そろえで書く。P = [[文字, 大きさ, 色]…]。g がなければ、幅だけ返す */
  row(g, P, x, y) { const w = P.map(([s, z]) => [...s].reduce((a, c) => a + z * (/\d/.test(c) ? .6 : c === '？' ? .8 : 1), 0) + 3), all = w.reduce((a, b) => a + b, 0); if (g) { let X = x - all / 2; P.forEach(([s, z, c], i) => { let q = X + 1.5; for (const ch of s) { const d = z * (/\d/.test(ch) ? .6 : ch === '？' ? .8 : 1); if (ch !== ' ') glyph(g, ch, q + d / 2, y, z, c, /\d/.test(ch) ? .15 : .14); q += d; } X += w[i]; }); } return all; }
  /** 「30ぷんご」と「ごぜん？ ごご？」の ふきだし */
  query(g, k) {
    const q = this.ask, y = this.by, a = this.teller(), half = q.kind === 'half', line = half && this.miss > 0, D = Math.abs(q.d), C = q.d < 0 ? '#3E7FC1' : '#E0662C', br = '#8A5A3B', P = half ? [['ごぜん', 23, '#3E7FC1'], ['？', 23, br], ['ごご', 23, '#E0662C'], ['？', 23, br]] : [[D === 60 ? '1' : String(D), 36, C], [D === 60 ? 'じかん' : D === 15 ? 'ふん' : 'ぷん', 21, br], [q.d < 0 ? 'まえ' : 'ご', 27, C], ['？', 27, br]], tw = line ? 232 : this.row(null, P), w = tw + (half ? 30 : 74), h = line ? 74 : 62, x = 8 + w / 2, by = a.y - 78 * a.vs, far = Math.min(1, 80 / Math.max(1, by - y)), px = lerp(x + (a.x - x) * .5, a.x, far), py = y + (by - y) * far; this.bx = [x, y, w];
    bubble(g, x, y, w, h, px, py, k); g.save(); g.translate(px, py); g.scale(k, k); g.translate(-px, -py);
    if (line) {   // まちがえた後は、1日の おびの、どこかを見せる
      const x0 = x - 104, x1 = x + 104, X = lerp(x0, x1, q.m / 1440), Y = y + 14; for (const [i, s, c, cc] of [[0, 'ごぜん', '#CFE2F6', '#3E7FC1'], [1, 'ごご', '#FBDCC0', '#E0662C']]) { g.fillStyle = c; g.beginPath(); g.roundRect(i ? x : x0, Y - 12, 104, 24, i ? [0, 12, 12, 0] : [12, 0, 0, 12]); g.fill(); this.row(g, [[s, 17, cc]], x + (i ? 52 : -52), Y); }
      spr(g, 'home/sun', x, Y - 26, .2); spr(g, 'home/moon', x0 + 8, Y - 26, .17); spr(g, 'home/moon', x1 - 8, Y - 26, .17); const b = Math.abs(Math.sin(this.t * 3)) * 4; g.fillStyle = '#D8432F'; g.beginPath(); g.moveTo(X, Y - 11); g.lineTo(X - 7, Y - 23 - b); g.lineTo(X + 7, Y - 23 - b); g.closePath(); g.fill();
    } else if (half) this.row(g, P, x, y); else {
      const ix = x - w / 2 + 34, s = Math.sign(q.d), r = 15; g.save(); g.translate(ix, y); g.scale(s, 1); g.strokeStyle = g.fillStyle = C; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, r, -2.5, 1.9); g.stroke(); g.translate(Math.cos(1.9) * r, Math.sin(1.9) * r); g.rotate(1.9 + Math.PI / 2 + .25); g.beginPath(); g.moveTo(11, 0); g.lineTo(-3, -9); g.lineTo(-3, 9); g.closePath(); g.fill(); g.restore(); this.row(g, P, x + w / 2 - 14 - tw / 2, y);
    }
    g.restore();
  }
  tasks(g) {
    const e = this.ev, k = this.bub.x; if (k <= .02) this.bx = null; if (this.ask && k > .02 && (this.ask.d || this.ask.kind === 'half')) this.query(g, k); if (e && this.want != null && k > .02) { const R = e.at, y = this.by, a = this.teller(), tx = e.k === 'fly' ? STOP - 8 : R ? SX - 88 : a.x, ty = e.k === 'fly' ? this.rail - 74 : a.y - 78 * a.vs, half = this.lv.n < 4, m = this.want, S = this.lv.n === 4 ? 32 : 38, tw = this.time(null, m, 0, 0, S, 0, half), w = tw + 84, x = R ? Math.min(W - 8 - w / 2, Math.max(296, 222 + w / 2)) : 8 + w / 2, by = Math.max(y + 46, ty), far = Math.min(1, 80 / (by - y)), px = lerp(x + (tx - x) * .5, tx, far), py = y + (by - y) * far; this.bx = [x, y, w]; bubble(g, x, y, w, 62, px, py, k); g.save(); g.translate(px, py); g.scale(k, k); g.translate(-px, -py); const [n, s, dx, dy, cut] = e.ic, ix = x - w / 2 + 37; if (cut) { g.save(); g.beginPath(); g.roundRect(ix - 28, y - 23, 56, 46, 12); g.fillStyle = cut === 1 ? '#BFE0EE' : cut; g.fill(); g.clip(); spr(g, n, ix + dx, y + dy, s); g.restore(); } else spr(g, n, ix + dx, y + dy, s); this.time(g, m, x + w / 2 - 12 - tw / 2, y, S, '#D8432F', half); g.restore(); }
  }
  tickets(g) {
    const q = this.ask, t = this.tk.x; if (q && t > .02) for (let i = 0; i < q.c.length; i++) { const p = this.ticket(i), half = q.kind === 'half', out = q.out.includes(i), y = p.y + (1 - t) * 130 + (out ? 14 : Math.sin(this.t * 2.4 + i * 1.4) * 2), s = 1 + q.w[i].x * .04 + (q.ok === i ? .12 : 0); if (this.miss > 1 && q.c[i] === q.m) glow(g, p.x, y, 66, '#FFE9A0', .7 + .3 * Math.sin(this.t * 5)); g.save(); g.translate(p.x, y); g.scale(s, s); g.rotate((i - 1) * .02); if (out) g.globalAlpha *= .45; if (half) { const c = ['#3E7FC1', '#E0662C'][i]; stamp(g, 'tkh' + i, -84, -44, 170, 92, z => { card(z, -74, -34, 148, 68, 13, '#FFFBF0', 7); z.fillStyle = c; z.beginPath(); z.roundRect(-74, -34, 148, 8, [13, 13, 0, 0]); z.fill(); z.fillStyle = 'rgba(60,30,50,.18)'; for (const x of [-74, 74]) { z.beginPath(); z.arc(x, 4, 6, 0, TAU); z.fill(); } }); this.row(g, [[i ? 'ごご' : 'ごぜん', 21, c]], 0, -10); this.time(g, q.c[i], 0, 16, 28, '#33262A', false, 124); g.restore(); continue; } stamp(g, 'tkt' + i, -66, -40, 134, 84, z => { card(z, -58, -30, 116, 60, 12, '#FFFBF0', 7); z.fillStyle = ['#E8604C', '#4A8FC9', '#5DA667'][i]; z.beginPath(); z.roundRect(-58, -30, 116, 9, [12, 12, 0, 0]); z.fill(); z.fillStyle = 'rgba(60,30,50,.18)'; for (const x of [-58, 58]) { z.beginPath(); z.arc(x, 4, 6, 0, TAU); z.fill(); } }); this.time(g, q.c[i], 0, 4, 28, '#33262A', false, 98); g.restore(); }
  }
  /** 針の先を持って回す、お手本の指 */
  hint(g) {
    const l = this.lv.n, N = l === 2 ? this.nud.ask(this.idle.t, this.quick) : null, t = l === 2 ? N ? N[1] : -1 : this.idle.t - (this.first ? 1.5 : 5); if (t < 0 || this.busy2 || this.grab || this.to != null) return;
    // 読む問題：2回まちがえるまで、手は札の上を行き来するだけで、どれかを おしては見せない
    if (this.ask) { const L = this.ask.c.map((m, i) => i).filter(i => this.miss > 1 ? this.ask.c[i] === this.ask.m : !this.ask.out.includes(i)).map(i => { const p = this.ticket(i); return [p.x, p.y + 8]; }); if (this.miss > 1) point(g, ...L[0], t); else sweep(g, L, t); return; }
    if (N?.[0] === 'look' && this.bx) { point(g, this.bx[0], this.bx[1] + 8, t); return; }
    // ★1・★2 は、まねすれば そのまま できる動き。★3・★4 は、2回まちがえるまで、長い針を回せることだけ
    const far = this.want == null || l > 2 && this.miss < 2 ? null : mod(this.want - this.M.x + 360, 720) - 360, sh = l < 3 || far != null && Math.abs(far) > 45, U = sh ? 720 : 60, u = (t % 2.6) / 2.6, d = far < 0 ? -1 : 1, turn = far != null ? Math.abs(sh && l > 2 ? Math.round(far / 60) * 60 : far) / U * TAU : sh ? 1.2 : 1.5;
    const a0 = mod(this.M.x, U) / U * TAU - TAU / 4, a = a0 + TAU / 4 + d * ease.io(clamp((u - .15) / .6)) * turn, al = clamp(u * 9) * clamp((1 - u) * 7), R = sh ? 66 : 98; g.save(); g.globalAlpha *= al; g.strokeStyle = '#F39A3C'; g.lineWidth = 6.4; g.lineCap = 'round'; g.setLineDash([.1, 13]); g.beginPath(); if ((a - TAU / 4 - a0) * d > .14) g.arc(W / 2, this.Dy, sh ? 68 : 110, a0 + d * .1, a - TAU / 4, d < 0); g.stroke(); g.restore(); spr(g, 'pnd/hand1', W / 2 + Math.sin(a) * R + 15, this.Dy - Math.cos(a) * R + 38, .62, .1, 1, 1, al);
  }
}
