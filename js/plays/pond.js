// かずのいけ。①かえるが1から順にとぶ ②さかなを数える ③お花をあげる
import { V, W, spr, rect, clamp, lerp, ease, rnd, sp, spring, Co, pick, TAU, shuffle, tween } from '../stage.js';
import { sil } from '../mobile.js';
import { Actor, castFiles } from '../actors.js';
import { fx, say, note, len, talkLeft } from '../sound.js';
import { app } from '../app.js';
import { Fx, pointer, Idle, plaque } from './common.js';

const COL = ['#E2483D', '#F08A3C', '#E8AE2C', '#3E9A5C', '#3D7CC9', '#8A63B5', '#E86F8C', '#2C9AA0', '#8C5A3C', '#E2483D'], DO = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76];
const D = 106, FS = .52;
export default class {
  static files() { return ['pnd/bg', 'pnd/w0', 'pnd/w1', 'pnd/w2', 'pnd/w3', 'pnd/w4', 'pnd/w5', 'pnd/w6', 'pnd/clL', 'pnd/clR', 'pnd/shore', 'pnd/pad', 'pnd/rock', 'pnd/drop', 'pnd/flower', 'pnd/koi_r', 'pnd/koi_o', 'pnd/koi_s', 'pnd/tonbo', 'pnd/tonboW', 'pnd/hand1', 'pnd/hand2', 'pnd/hand3', 'pnd/handD', 'home/reedL', 'home/reedR', ...castFiles(['frog', 'bear'])]; }
  static sounds() { return ['mbox', 'mari', 'bell', 'fx_splash', 'fx_plop', 'fx_ribbit', 'fx_boing', 'fx_swishU', 'fx_sparkle', 'ikutsu', 'yatta', 'arigatou', 'kazoeyou', 'saigo', ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].flatMap(n => ['n_' + n]), ...[1, 2, 3].flatMap(n => ['c_' + n, 'give_' + n, 'zen_' + n]), ...[1, 2, 3, 5, 10].map(n => 'all_' + n)]; }
  constructor() {
    this.calm = 15; this.fx = new Fx(); this.wx = new Fx(); this.co = new Co(); this.idle = new Idle(6); this.t = 0; this.frog = new Actor('frog', { s: FS }); this.bear = new Actor('bear', { s: .62 }); this.fish = []; this.flo = []; this.drops = []; this.cx = W / 2; this.z = 1; this.to = [W / 2, 1]; this.round = 0; this.game = ''; this.bx = sp(1); this.hand = sp(0); this.jump = null;
    this.fly = { x: -30, y: 90, i: 0, t: 0, v: 0 }; this.layout(); this.co.run(this.flow());
  }
  /** 水は7枚の紙の帯。岸と岸の間に、遠くほど細く並べる */
  layout() { const o = Math.min(0, (V.h - 880) * .3), a = o + 168, b = V.h - 70; this.oy = o; this.wy = [0, .1, .215, .345, .49, .645, .845].map(k => a + (b - a) * k); this.y = this.wy[5] + 30; this.bear.s = .62; }
  *flow() {
    for (; ;) {
      const r = this.round; for (const [i, play] of [() => this.hopGame(r && r % 2 === 0 ? 10 : 5), () => this.fishGame(r ? pick([2, 3]) : 2), () => this.fishGame(r ? pick([1, 3]) : 3), () => this.giveGame(r ? pick([1, 2, 3]) : 1), () => this.giveGame(r ? pick([2, 3]) : 2)].entries()) { yield* play(); yield .2; yield () => !talkLeft(); if (i < 4) { if (app.breath(1)) return; yield () => !talkLeft(); } }
      this.round++; say('saigo'); this.fx.rain(24); yield 2.4; if (app.breath()) return;
    }
  }
  // ---- ① まっすぐ並んだ葉っぱを、1から順に。0 の場所は、かえるが待つ岩
  px(i) { return 62 + (i - 1) * D; }
  wide() { return 124 + (this.n - 1) * D; }
  /** 池の中の場所 → 画面の場所。はじめと終わりは引いて、1からの並びを全部見せる */
  sx(x) { return W / 2 + (x - this.cx) * this.z; }
  far(now) { const w = this.wide() + D; this.to = [w / 2 - D, W / w]; if (now) [this.cx, this.z] = this.to; }
  near() { this.to = [clamp((this.fx0 || 0) + 62, W / 2 - D, this.wide() - W / 2), 1]; }
  *hopGame(n) {
    this.game = 'hop'; this.n = n; this.at = 0; this.goal = 0; this.far(1); this.pads = Array.from({ length: n }, (_, i) => ({ i: i + 1, s: sp(0), d: sp(0), on: 0 })); this.fx0 = -190; this.fy0 = this.y + 20; this.frog.eyes = 'open'; this.rock = sp(0); this.rock.to = 1;
    for (const p of this.pads) { p.s.to = 1; fx('plop', { v: .3, rate: .8 + p.i * .06 }); yield n > 5 ? .1 : .16; } yield .3; yield* this.hop(this.px(0), this.y - 6); fx('ribbit', { v: .6 }); yield .3; this.near(); if (!this.round) say('ikutsu'); yield this.round ? .8 : 1.4; this.idle.touch(); this.play = 1;
    while (this.at < n) {
      yield () => this.goal > this.at; const i = this.at + 1; yield* this.hop(this.px(i), this.y - 4); this.at = i; const p = this.pads[i - 1]; p.on = 1; p.d.v += 5; fx('plop', { v: .6 }); say('n_' + i, { rate: 1 }); note('mari', DO[i - 1], { v: .7 }); note('mbox', DO[i - 1] + 12, { v: .35 }); this.wx.ring(this.sx(this.px(i)), this.y + 10, 96, '#EAF8FB', { sy: .4, life: .9 }); this.fx.kana(String(i), this.sx(this.px(i)), this.y - 212, 66, COL[i - 1], { card: 1, vy: -34, life: 1.7, vx: 0, sw: 3, r: rnd(-.06, .06) }); this.idle.touch(); yield .5;
    }
    this.play = 0; yield .75; this.far(); yield .55; say('all_' + n); this.frog.hop(1.2); this.frog.eyes = 'happy'; this.pads.forEach((p, i) => { p.d.v += 3; p.fl = sp(0); p.fl.to = 1; p.fd = i * .06; }); [72, 76, 79, 84].forEach((m, i) => note('bell', m, { v: .28, t: i * .07 })); this.fx.confetti(this.frog.x, this.frog.y, 22); yield 1.9; fx('ribbit'); this.frog.hop(.8); yield .9;
    this.rock.to = 0; this.pads.forEach(p => { p.s.to = 0; }); yield* this.hop(this.cx + (W / 2 + 90) / this.z, this.y + 30); this.game = ''; yield .3;
  }
  *hop(x, y) { const a = this.fx0, b = this.fy0, h = 104; this.frog.squash(-.1); fx('boing', { v: .16, rate: 1.5 }); this.air = 1; yield* tween(.42, p => { this.fx0 = lerp(a, x, p); this.fy0 = lerp(b, y, p) - Math.sin(p * Math.PI) * h; }, ease.lin); this.air = 0; this.frog.squash(.2); }
  // ---- ② 先に「ぜんぶで」を言ってから、1ぴきずつ
  *fishGame(n) {
    this.game = 'fish'; this.n = n; this.play = 0; const X = { 1: [0], 2: [-88, 88], 3: [-112, 0, 112] }[n];
    this.fish = X.map((d, i) => ({ x: W + 90 + i * 60, tx: W / 2 + d - 13, y: this.y - 6 + (n === 3 && i === 1 ? -98 : 0), k: i % 2 ? 'pnd/koi_o' : 'pnd/koi_r', j: 0, on: 0, seed: rnd(9) })); fx('splash', { v: .35 }); yield 1.7;
    const all = function* () { say('all_' + n); this.hand.to = 1; this.fish.forEach(f => { f.j = 1; }); fx('splash', { v: .4, t: .55 }); note('mari', 60, { v: .5 }); note('mari', 67, { v: .5 }); yield len('all_' + n) + .5; }.bind(this);
    yield* all(); if (!this.said) { this.said = 1; say('kazoeyou'); yield 1.9; } this.c = 0; this.play = 1; this.idle.touch(); yield () => this.c >= n; this.play = 0; yield .75; yield* all(); this.fx.confetti(W / 2, this.y - 60, 18); yield .8; this.hand.to = 0; this.fish.forEach(f => { f.tx = -120; f.fast = 1; }); yield 1.3; this.fish = []; this.game = '';
  }
  countFish(f) { if (f.on) { f.j = Math.max(f.j, .7); return; } f.on = ++this.c; f.j = 1; say('n_' + f.on); note('mari', DO[f.on - 1] + 0, { v: .7 }); fx('splash', { v: .3, t: .5 }); this.fx.kana(String(f.on), f.x + 10, f.y - 146, 60, COL[f.on - 1], { card: 1, vy: -30, life: 1.7, vx: 0, sw: 3, r: rnd(-.06, .06) }); }
  /** 紙の水しぶき */
  splash(x, y) { this.wx.ring(x, y, 104, '#EAF8FB', { sy: .42, life: 1.1 }); this.wx.ring(x, y, 72, '#EAF8FB', { sy: .42, life: .8 }); for (let i = 0; i < 9; i++) this.drops.push({ x: x + (i - 4) * 5 + rnd(-6, 6), y: y - 2, vx: (i - 4) * 27 + rnd(-14, 14), vy: -rnd(130, 270) * (1 - Math.abs(i - 4) * .07), t: 0, s: rnd(.3, .62), y0: y + rnd(-4, 12) }); }
  // ---- ③ くまさんに、お花を
  *giveGame(n) {
    this.game = 'give'; this.n = n; this.got = 0; this.play = 0; const S = shuffle([[62, 0], [150, 40], [240, -6], [330, 36], [196, 104]]); const q = Math.min(1, (V.h - 156 - this.y) / 104); this.flo = S.map(([x, y], i) => ({ x, y: this.y + 34 + y * q, hx: x, hy: this.y + 34 + y * q, s: sp(0), seed: rnd(9), i })); this.flo.forEach(f => { f.s.to = 1; }); this.bx.to = 0; fx('swishU', { v: .3 }); yield 1; this.bear.mouth = 'A'; this.bear.open = .7; say('give_' + n); this.hand.to = 1; this.bear.front = true; this.bear.prop = c => this.tray(c); yield len('give_' + n); this.bear.mouth = null; this.play = 1; this.idle.touch();
    yield () => this.got >= n && !this.flo.some(f => f.go > 0 && f.go < 1); this.play = 0; yield .45; this.bear.eyes = 'happy'; this.bear.mouth = 'A'; this.bear.hop(1); say('zen_' + n); yield len('zen_' + n) + .3; say('arigatou'); this.fx.confetti(this.bear.x, this.bear.y, 18); this.bear.hop(.7); yield 1.6; this.hand.to = 0; this.bx.to = 1; this.flo.forEach(f => { if (!f.go) f.s.to = 0; }); yield .8; this.bear.eyes = 'open'; this.bear.mouth = null; this.flo = []; this.bear.front = false; this.bear.prop = null; this.game = '';
  }
  /** くまが両手で持つ、葉っぱのお皿。もらった花がならぶので、いくつか見て分かる（座標は、くまの体の中） */
  spot(k) { return [(k - (this.n - 1) / 2) * 47, 139 - (this.n === 3 && k === 1 ? 7 : 0)]; }
  tray(c) { spr(c, 'pnd/pad', 0, 158, 1.42, 0, 1, .62); }
  down(f) {
    this.idle.touch();
    if (this.game === 'hop' && this.play) { const x = this.cx + (f.x - W / 2) / this.z, i = clamp(Math.round((x - 62) / D) + 1, 1, this.n), near = Math.abs(f.y - this.y - 20) < 96; this.goal = near && i > this.at ? Math.max(this.goal, i) : Math.max(this.goal, this.at + 1); if (this.goal > this.at + 3) this.goal = this.at + 3; if (near) this.pads[i - 1].d.v += 3; return; }
    if (this.game === 'fish') { const k = this.fish.filter(k => Math.hypot(f.x - k.x, f.y - k.y) < 78).sort((a, b) => Math.abs(f.x - a.x) - Math.abs(f.x - b.x))[0]; if (k) { if (this.play) this.countFish(k); else k.j = Math.max(k.j, .6); return; } }
    if (this.game === 'give' && this.play && this.got < this.n) { const k = this.flo.filter(k => !k.go && Math.hypot(f.x - k.x, f.y - k.y) < 64).sort((a, b) => Math.hypot(f.x - a.x, f.y - a.y) - Math.hypot(f.x - b.x, f.y - b.y))[0]; if (k) { k.go = .001; k.sx = k.x; k.sy = k.y; k.to = this.got; this.got++; say('c_' + this.got); note('mari', DO[this.got * 2 - 2], { v: .7 }); fx('plop', { v: .5 }); return; } }
    fx('plop', { v: .5, rate: rnd(.85, 1.2) }); this.fx.ring(f.x, f.y, 54, '#EAF8FB', { sy: .42, life: 1 }); this.fx.ring(f.x, f.y, 30, '#EAF8FB', { sy: .42, life: .8 });
  }
  update(dt) {
    this.t += dt; this.tonbo(dt); this.co.update(dt); this.fx.update(dt); this.wx.update(dt); spring(this.bx, this.bx.to ?? 1, 2, .6, dt); spring(this.hand, this.hand.to || 0, 3, .5, dt);
    if (this.game === 'hop') { if (this.play) this.near(); const e = Math.min(1, dt * 3.6); this.cx += (this.to[0] - this.cx) * e; this.z += (this.to[1] - this.z) * e; spring(this.rock, this.rock.to, 3, .6, dt); for (const p of this.pads) { spring(p.s, p.s.to || 0, 3, .45, dt); spring(p.d, 0, 3, .22, dt); if (p.fl) { p.fd -= dt; if (p.fd < 0) spring(p.fl, 1, 3, .4, dt); } } }
    this.frog.s = FS * (this.game === 'hop' ? this.z : 1); this.frog.x = this.sx(this.fx0); this.frog.y = this.y + (this.fy0 - this.y) * this.z - 226 * this.frog.s + 6 * this.z; this.frog.contact = this.air ? 0 : 1; this.frog.shade = this.air ? .4 : 1; this.frog.aL = this.air ? 1.8 : .42; this.frog.aR = -this.frog.aL; this.frog.update(dt);
    for (const f of this.fish) { f.x += (f.tx - f.x) * Math.min(1, dt * (f.fast ? 1.6 : 2.4)); if (f.j > 0) { const j = f.j; f.j = Math.max(0, f.j - dt * 1.35); if (j > .1 && f.j <= .1 && !f.fast) this.splash(f.x - 34, f.y + 10); } }   // 鼻先が、水面に着く時
    for (const d of this.drops) { d.t += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 640 * dt; } this.drops = this.drops.filter(d => d.y < d.y0 || d.vy < 0);
    for (const f of this.flo) { spring(f.s, f.s.to || 0, 3, .4, dt); if (f.go) { f.go = Math.min(1, f.go + dt * 1.5); const q = ease.io(f.go), [bx, by] = this.spot(f.to), tx = this.bear.x + bx * this.bear.s, ty = this.bear.y + by * this.bear.s; if (f.go === 1 && !f.in) { f.in = 1; this.bear.squash(.06); } f.x = lerp(f.sx, tx, q); f.y = lerp(f.sy, ty, q) - Math.sin(q * Math.PI) * 90; } }
    this.bear.x = W - 84 + this.bx.x * 220; this.bear.y = this.y - 60 - 226 * this.bear.s; { const b = this.bear, on = b.front; b.aL = on ? .36 : .42; b.aR = -b.aL; b.liftL = b.liftR = on ? 19 : 0; } this.bear.update(dt);
    if (this.play && this.idle.update(dt)) { this.idle.touch(); if (this.game === 'hop') this.goal = Math.max(this.goal, this.at + 1); else if (this.game === 'fish') { const k = this.fish.find(k => !k.on); if (k) this.countFish(k); } else { say('give_' + this.n); this.bear.hop(.5); } }
  }
  /** とんぼ。数えている間はガマの穂にとまる（目を引かないように） */
  tonbo(dt) {
    const y0 = this.oy, P = [[319, y0 + 106], [196, y0 + 84], [112, y0 + 92]], f = this.fly; f.t += dt; if (!this.play && f.t > 2.2) { f.t = 0; f.i = (f.i + 1) % P.length; } if (this.play) f.i = 0;
    const [x, y] = P[f.i], dx = x - f.x, dy = y - f.y, d = Math.hypot(dx, dy); f.x += dx * Math.min(1, dt * 2.6); f.y += dy * Math.min(1, dt * 2.6) + (d > 6 ? Math.sin(this.t * 9) * .5 : 0); f.go = clamp(d / 40); f.r = (f.r || 0) + (clamp(dx * .012, -.7, .7) * f.go + (f.i ? -.35 : .3) * (1 - f.go) - (f.r || 0)) * Math.min(1, dt * 6);
  }
  draw(g) {
    const t = this.t, [w0, w1, w2, w3, w4, w5, w6] = this.wy, w = (i, y) => spr(g, 'pnd/w' + i, Math.sin(t * [.31, .4, .27, .36, .3, .42, .33][i] + i * 2.3) * (9 + i * 2.4), y + Math.sin(t * (.8 - i * .04) + i * 1.7) * (.8 + i * .22));
    spr(g, 'pnd/bg', 0, this.oy); w(0, w0); w(1, w1); spr(g, 'pnd/clR', W - 34, w1 + 26 + Math.sin(t * .9) * 1.4, 1, Math.sin(t * .5) * .02); w(2, w2); spr(g, 'pnd/clL', 34, w2 + 42 + Math.sin(t * .8 + 2) * 1.6, 1, Math.sin(t * .45 + 1) * .02); w(3, w3); w(4, w4); w(5, w5);
    // 深い所を泳ぐ、こいの影。魚を数える間は出さない
    this.dim = clamp((this.dim ?? 1) + (this.fish.length ? -.04 : .02));
    if (this.dim > 0) for (const [k, y, v, s] of [[.6, w4 + 44, 15, .84], [3.4, w3 + 40, -11, .62]]) {
      const x = ((t * v + k * 90) % 520 + 520) % 520 - 64, q = Math.sin(t * 3 + k);
      spr(g, 'pnd/koi_s', x, y + Math.sin(t * .4 + k) * 3, s, q * .05, v > 0 ? -1 : 1, 1 + q * .04, this.dim * .75);
    }
    w(6, w6);
    { const f = this.fly, w = 1 - (.5 + .5 * Math.sin(t * (f.go > .1 ? 46 : 3))) * (f.go > .1 ? .75 : .1); g.save(); g.translate(f.x, f.y); g.rotate(f.r || 0); g.scale(.62, .62); spr(g, 'pnd/tonboW', 1, 0, 1, 0, 1, w); g.scale(-1, 1); spr(g, 'pnd/tonboW', 1, 0, 1, 0, 1, w); g.scale(-1, 1); spr(g, 'pnd/tonbo'); g.restore(); }
    if (this.game === 'give' || this.bx.x < .98) { const b = this.bear; spr(g, 'pnd/pad', b.x, this.y - 58, 1.5); b.draw(g); for (const f of this.flo) if (f.in) { const [x, y] = this.spot(f.to); spr(g, 'pnd/flower', b.x + x * b.s, b.y + (y + b.S.jump.x) * b.s, 1.12 * b.s); } }
    this.wx.draw(g);
    if (this.game === 'hop') {
      const z = this.z, rx = this.sx(this.px(0)); if (this.rock.x > .02 && rx > -80) spr(g, 'pnd/rock', rx, this.y + 4 * z, z * this.rock.x);
      for (const p of this.pads) { const x = this.sx(this.px(p.i)), k = z * p.s.x; if (x < -70 || x > W + 70 || p.s.x < .02) continue; const y = this.y + (Math.sin(t * 1.5 + p.i) * 1.6 + p.d.x * 5) * z; g.save(); g.globalAlpha = .22; g.fillStyle = '#12384a'; g.beginPath(); g.ellipse(x + 7 * k, y + 14 * k, 50 * k, 26 * k, 0, 0, TAU); g.fill(); g.restore(); spr(g, 'pnd/pad', x, y, .98 * k, .03 * Math.sin(t + p.i)); g.save(); g.translate(x, y + 38 * z); g.rotate(Math.sin(t * 1.2 + p.i * 2) * .03); const q = .54 * k * (1 + p.d.x * .07); g.scale(q, q); plaque(String(p.i), p.on ? COL[p.i - 1] : '#5A6B86')(g); g.restore(); if (p.fl && p.fl.x > .02 && p.i !== this.at) spr(g, 'pnd/flower', x, y - 8 * z, 1.1 * z * p.fl.x, Math.sin(t + p.i) * .06); }
      this.frog.draw(g);
    }
    for (const d of this.drops) spr(g, 'pnd/drop', d.x, d.y, d.s, Math.atan2(d.vy, d.vx) - Math.PI / 2);
    for (const f of this.fish) { const h = Math.sin(clamp(f.j) * Math.PI), y = f.y - h * 84 + Math.sin(t * 2 + f.seed) * 3; { const m = sil('pnd/koi_r', '#12384a', V.k, 7), R = rect('pnd/koi_r'); if (m) { g.save(); g.globalAlpha = .4 * (1 - h * .55); g.translate(f.x + 9 + h * 10, f.y + 13 + h * 12); g.scale(1.09 - h * .1, 1.09 - h * .1); g.drawImage(m, R[0] - m.p, R[1] - m.p, R[2] + m.p * 2, R[3] + m.p * 2); g.restore(); } } spr(g, f.k, f.x, y, 1.12, (f.j > 0 ? (f.j - .5) * 1.25 * clamp((1 - f.j) * 7) * clamp(f.j * 10) : 0) + Math.sin(t * 5 + f.seed) * .05, 1, 1 + Math.sin(t * 5 + f.seed) * .03); }
    for (const f of this.flo) if (f.s.x > .02 && !f.in) spr(g, 'pnd/flower', f.x, f.y + (f.go ? 0 : Math.sin(t * 1.4 + f.seed) * 2.5), 1.02 * f.s.x * (f.go ? lerp(1, .68, f.go) : 1), Math.sin(t + f.seed) * .08 + (f.go || 0) * TAU * (f.go < 1 ? 1 : 0));
    if (this.hand.x > .02) { const x = this.game === 'give' ? 112 : W / 2, y = V.top + 150; g.save(); g.globalAlpha = clamp(this.hand.x * 1.5); spr(g, 'pnd/hand' + this.n, x - 42, y + 10, .82 * this.hand.x, Math.sin(t * 2) * .04); g.translate(x + 46, y + 4); g.rotate(Math.sin(t * 1.7) * .025); g.scale(.92 * this.hand.x, .92 * this.hand.x); plaque(String(this.n), COL[this.n - 1])(g); g.restore(); }
    spr(g, 'pnd/shore', 0, V.h - 78);
    spr(g, 'home/reedL', 6, V.h - 24, 1.1, Math.sin(t * .8) * .03); spr(g, 'home/reedR', W - 6, V.h - 20, 1.1, Math.sin(t * .7 + 2) * .03);
    this.fx.draw(g);
    if (this.play && this.idle.t > 2.6 && this.round < 1) { const p = this.game === 'hop' ? [this.sx(this.px(this.at + 1)), this.y + 2] : this.game === 'fish' ? (f => f && [f.x, f.y])(this.fish.find(f => !f.on)) : (f => f && [f.x, f.y])(this.flo.find(f => !f.go)); if (p) pointer(g, p[0], p[1] - (this.game === 'hop' ? 12 : 0), this.idle.t - 2.6, { down: this.game === 'hop' }); }
  }
}
