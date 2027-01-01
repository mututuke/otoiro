// おもちつき。さわると、うさぎが ぺったん！ つく速さに、おまつりの曲がついてくる。★3からは、お皿のおもちの形で、リズムを見てつく
import { V, W, spr, rect, mip, canvas, clamp, lerp, ease, rnd, sp, spring, Co, pick, shuffle, tween, TAU } from '../stage.js';
import { Actor, castFiles } from '../actors.js';
import { fx, note, say, now, talkLeft } from '../sound.js';
import { VOICE } from '../voices.js';
import { app } from '../app.js';
import { Level } from '../level.js';
import { Fx, pointer, Idle } from './common.js';
import { stamp } from '../text.js';
import { SONG, Groove, line, limb, pressed } from './lib_a.js';

// お客さんが、幕から のぞく／とびこえて近くへ来る、つき具合
const PEEK = [.2, .42, .64], NEAR = [.54, .76, .97];

const has = l => l.filter(i => i in VOICE), sayIf = (id, o) => id in VOICE ? say(id, o) : 0;
const NAMES = 'bgD bgN gnd sun moon mkine hzD hzN lan0 lan1 yuki0 yuki1 pine plum usuB usu kine dai tako yuge0 yuge1 yuge2 kona oke kado tray san km1 km2 mikan shichi ymo ypuff daif daifc bowlB bowlF ninjin naruto mitsuba dan0 dan1 dan2 skewer stain zara ban mb mbF ms msF temari gohan0 gohan1 gohan2'.split(' ').map(n => 'moc/' + n);
// つく速さで進む、おまつりの曲。1回つくごとに1拍ぶん鳴る
const TUNE = [SONG.matsuri().P.trp[1].map(e => [e.b, e.m[0] + 12, e.d]), line('A5 A5/.5 G5/.5 E5 D5|E5/.5 G5/.5 A5/.5 G5/.5 E5/2|D5 D5/.5 E5/.5 G5 E5|D5/.5 C5/.5 A4/.5 C5/.5 D5/2|A5 A5/.5 G5/.5 A5 C6|D6/.5 C6/.5 A5/.5 G5/.5 A5/2|G5/.5 E5/.5 G5/.5 A5/.5 E5/.5 D5/.5 C5|A4 C5/.5 D5/.5 A4/2').map(([b, m, d]) => [b, m, d])];
const DISH = ['kagami', 'yaki', 'ichigo', 'zouni', 'dango'], EVENT = ['face', 'long', 'sneeze', 'duck'];

/** ねばる、やわらかい もち。横にならんだ点を、ばねでつないで動かす。上向きが正 */
class Soft {
  constructor() { this.N = 43; this.X = Array.from({ length: 43 }, (_, i) => (i - 21) * 3.6); this.y = this.X.map(() => 0); this.v = this.X.map(() => 0); this.size = 1; this.stuck = 0; this.tip = 0; this.dent = 0; this.w = 18; this.lim = 40; this.shine = 1; this.jig = sp(0); }
  rest(i) { const u = this.X[i] / 77; return 41 * this.size * Math.sqrt(Math.max(0, 1 - u * u)) ** .72; }
  /** hb: 杵の下の面の高さ（ふちが 0） */
  step(dt, hb) {
    const n = 5, h = dt / n, { X, y, v, N } = this;
    for (let k = 0; k < n; k++) {
      let vol = 0; for (let i = 0; i < N; i++) vol += this.rest(i) - y[i]; vol = clamp(vol / N, -4, 13); const w = this.w * (this.stuck ? clamp(1 - Math.max(0, hb) / (this.lim * 1.5), .22, 1) : 1);
      for (let i = 0; i < N; i++) { const a = 190 * (this.rest(i) + vol * 1.7 - y[i]) + 1500 * ((y[i - 1] ?? 0) + (y[i + 1] ?? 0) - 2 * y[i]) - 9 * v[i]; v[i] += a * h; }
      for (let i = 0; i < N; i++) { y[i] += v[i] * h; if (y[i] < -16) { y[i] = -16; v[i] *= -.3; } if (Math.abs(X[i]) < 18.5 && y[i] > hb) { v[i] = Math.min(v[i], (hb - y[i]) / h * .2); y[i] = hb; } if (this.stuck && Math.abs(X[i]) <= w) { y[i] = hb; v[i] = 0; } }
    }
    this.shine = Math.min(1, this.shine + dt / .6); spring(this.jig, 0, 3.4, .16, dt);
    this.tip = hb; if (this.tail) { const q = this.tail; q.t += dt; if (q.t > .5) this.tail = null; } if (this.stuck && hb > this.lim) { this.stuck = 0; if (hb > 140) { this.tail = { h: hb, t: 0 }; for (let i = 0; i < N; i++) { const r = this.rest(i); y[i] = r + clamp(y[i] - r, -6, 16); v[i] = 60 * Math.exp(-((X[i] / 26) ** 2)); } } else for (let i = 0; i < N; i++) v[i] *= .6; return 'snap'; }
  }
  /** もちの色。k: 0 明るい面 1 中間 2 かげ。つくほど白くなる */
  tone(p, k = 0) { const A = [[252, 248, 241, 255, 250, 243], [241, 234, 225, 247, 236, 227], [220, 207, 196, 227, 207, 196]][k], c = i => Math.round(lerp(A[i], A[i + 3], clamp(p * 1.25))); return `rgb(${c(0)},${c(1)},${c(2)})`; }
  over(p) { return ease.io(clamp((p - .52) / .48)); }
  /** 臼のふちから、あふれて たれる ところ。臼の絵の上に重ねる */
  lip(g, p, G) {
    const e = this.over(p); if (e <= 0) return; const n = 96, top = u => 13 * Math.sqrt(Math.max(0, 1 - u * u)) - 9, sag = u => { let s = 0; for (const [c, w, l, k] of [[-.55, .2, 17, 1], [.04, .27, 30, .8], [.62, .17, 12, 1.2]]) { const d = Math.abs(u - c) / w; if (d < 1) s = Math.max(s, (l + 14) * (1 - d ** 2.6) ** .62 * (1 + this.jig.x * .02 * k)); s = Math.max(s, 12 * Math.exp(-((d / 1.2) ** 4))); } s *= e * clamp((.84 - Math.abs(u)) * 9); return s < 2.5 ? 0 : s; };
    const path = (dx, dy) => { g.beginPath(); for (let i = 0; i <= n; i++) { const u = i / n * 1.8 - .9; g[i ? 'lineTo' : 'moveTo'](u * 77 + dx, top(u) + dy + sag(u)); } for (let i = n; i >= 0; i--) { const u = i / n * 1.8 - .9; g.lineTo(u * 77 + dx, top(u) + dy); } g.closePath(); };
    g.save(); g.beginPath(); for (let i = 0; i <= 24; i++) { const u = i / 12 - 1; g.lineTo(u * 77, 13 * Math.sqrt(1 - u * u) + 3); } g.lineTo(80, 90); g.lineTo(-80, 90); g.clip(); path(3, 5); g.fillStyle = 'rgba(60,28,20,.34)'; g.fill(); g.restore(); g.save(); path(0, 0); g.clip(); const f = (c, y0, y1) => { const q = g.createLinearGradient(0, y0, 0, y1), t = c.replace('rgb', 'rgba'); q.addColorStop(0, t.replace(')', ',0)')); q.addColorStop(1, c); g.fillStyle = q; }; f(this.tone(p, 2), 0, 12); g.fillRect(-80, -20, 160, 90); path(-1.8, -2.4); f(this.tone(p, 1), 0, 12); g.fill(); path(-4, -5.4); f(this.tone(p), -8, 7); g.fill(); g.globalAlpha = .55; g.fillStyle = G.side; g.fillRect(-80, 6, 160, 90); g.globalAlpha = 1;
    g.fillStyle = 'rgba(255,255,255,.95)'; for (const [x, y, w, h] of [[-50, 16, 3, 6], [-9, 19, 4, 9], [42, 13, 2.4, 5]]) { g.beginPath(); g.ellipse(x, y * (.4 + .6 * e), w, h * e, .25, 0, TAU); g.fill(); } g.restore();
  }
  /** いまのつき具合の もち米。つぶの絵3枚のうち、となりの2枚をまぜる */
  pile(p) {
    const f = Math.round(clamp(p / .5) * 40) / 20, i = Math.min(1, f | 0), A = mip('moc/gohan' + i, 1), B = mip('moc/gohan' + (i + 1), 1); if (!A || !B || f === i) return A; if (f === i + 1) return B;
    const c = this.mix ||= canvas(1, 1), k = f + ' ' + A.width; if (this.mk !== k) { this.mk = k; if (c.width !== A.width) { c.width = A.width; c.height = A.height; } const q = c.getContext('2d'); q.globalAlpha = 1; q.globalCompositeOperation = 'copy'; q.drawImage(A, 0, 0); q.globalCompositeOperation = 'source-over'; q.globalAlpha = f - i; q.drawImage(B, 0, 0, A.width, A.height); } return c;
  }
  /** もち米の山。絵を たての細い帯に分けて、もちの高さに合わせて動かす。へこんだ所は臼の中へ しずみ、大きく のびた所は、つぶが消えて なめらかになる。杵のきわの急な所は、つぶが線に のびないように、かたむけすぎず、輪郭で切る */
  rice(g, p, a) {
    const c = this.pile(p); if (!c) return; const { X, y, N } = this, R = rect('moc/gohan0'), k = c.width / R[2], m = g.getTransform(), at = x => (Math.round(x * m.a + m.e) - m.e) / m.a;   // 帯のさかいを画面の目に合わせる。ずれると、つなぎ目に たての線が出る
    const P = X.map((x, i) => { const s = Math.sqrt(1 - (x / 77) ** 2), t = -28.7 * s ** .72, h = 13 * s + 5 - t; return [x, -y[i], t, Math.max(1, (y[i] + 13 * s + 5) / h)]; }); P.unshift([R[0], ...P[0].slice(1)]); P.push([R[0] + R[2], ...P[N].slice(1)]);
    g.save(); g.beginPath(); g.moveTo(R[0], 60); for (const [x, y] of P) g.lineTo(x, y - 2.6); g.lineTo(R[0] + R[2], 60); g.clip();
    for (let i = 0; i <= N; i++) { const [x0, y0, t0, d0] = P[i], [x1, y1, t1, d1] = P[i + 1], d = Math.max(d0, d1), f0 = y0 - d * t0, f1 = y1 - d * t1, b = clamp((f1 - f0) / (x1 - x0), -1.1, 1.1), l = at(x0), w = at(x1) - l, o = a * clamp((3 - d) / 1.2); if (o <= 0) continue; g.save(); g.globalAlpha *= o; g.transform(1, b, 0, d, 0, Math.min(f0 - b * x0, f1 - b * x1)); g.drawImage(c, (l - R[0]) * k, 0, w * k, c.height, l, R[1], w, R[3]); g.restore(); } g.restore();
  }
  /** p: つき具合。0 は つぶつぶのもち米、1 は つやつやで、臼からあふれる もち */
  draw(g, p, G) {
    const a = 1 - ease.io(clamp((p - .5) / .34)), f = 1 - a;   // a: もち米のつぶの濃さ。f: なめらかな もちの濃さ
    const { X, y, N } = this, T = this.tail, B = i => 13 * Math.sqrt(Math.max(0, 1 - (X[i] / 77) ** 2)), path = (dx = 0, dy = 0) => { g.beginPath(); g.moveTo(X[0] + dx, dy); for (let i = 1; i < N - 1; i++) { const mx = (X[i] + X[i + 1]) / 2, my = -(y[i] + y[i + 1]) / 2; g.quadraticCurveTo(X[i] + dx, -y[i] + dy, mx + dx, my + dy); } g.lineTo(X[N - 1] + dx, dy); for (let i = N - 1; i >= 0; i--) g.lineTo(X[i] + dx, B(i) + 3 + dy); g.closePath(); };
    const Y = u => { const f = clamp((u * .5 + .5) * (N - 1), 0, N - 1.001), i = f | 0; return -lerp(y[i], y[i + 1], f - i); };
    g.save(); path(2, 3); g.fillStyle = 'rgba(60,28,30,.30)'; g.fill(); path(0, 3 * a); g.fillStyle = this.tone(p, 2); g.fill(); g.save(); g.clip(); path(-2.6, -2.6 + 2.6 * this.over(p)); g.fillStyle = this.tone(p, 1); g.fill(); path(-6.5, -7 + 6.5 * this.over(p)); g.fillStyle = this.tone(p); g.fill();
    g.globalAlpha = .55; g.fillStyle = G.side; g.fillRect(-80, -320, 160, 340); g.globalAlpha = (1 - this.over(p)) * .8; g.fillStyle = G.base; g.fillRect(-80, -30, 160, 50); g.globalAlpha = 1;
    if (f > 0) { path(.8, 1); g.lineWidth = 1.8; g.strokeStyle = `rgba(255,255,255,${.9 * f})`; g.stroke(); } g.restore(); if (a > 0) this.rice(g, p, a); path(); g.clip();
    if (this.dent > .02) { g.globalAlpha = this.dent * .5; g.fillStyle = '#D9BFB2'; g.beginPath(); g.ellipse(1, -y[21] + 5, 21, 5.4, 0, 0, TAU); g.fill(); g.globalAlpha = 1; }
    // つや。つくほど長く、くっきりする
    const gl = clamp((p - .3) / .7), band = (u0, u1, w) => { const P = []; for (let i = 0; i <= 12; i++) { const q = i / 12, u = lerp(u0, u1, q); P.push([u, w * Math.sin(Math.PI * Math.min(1, q * .92 + .04)) ** .6]); } const at = (u, k) => [u * 77 * k, Math.min(4, Y(u)) * k]; g.beginPath(); P.forEach(([u], i) => g[i ? 'lineTo' : 'moveTo'](...at(u, .91))); P.reverse().forEach(([u, w]) => g.lineTo(...at(u, .91 - w))); g.closePath(); g.fill(); };
    if (gl > 0 && f > 0) { g.fillStyle = `rgba(255,255,255,${(.35 + .65 * gl) * f})`; band(-.82, -.64 + .44 * gl, .06 + .17 * gl); if (gl > .3) band(-.11, -.11 + .17 * gl, .16 * gl); }
    if (this.shine < 1 && p > .2) { const x = lerp(-110, 120, ease.io(this.shine)); g.fillStyle = `rgba(255,255,255,${.5 * Math.sin(this.shine * Math.PI) * clamp(p * 1.6)})`; g.beginPath(); g.moveTo(x, 20); g.lineTo(x + 34, -120); g.lineTo(x + 56, -120); g.lineTo(x + 22, 20); g.fill(); }
    g.restore();
    if (T) { const q = T.t / .5, h = T.h * Math.cos(Math.min(1, q * 1.12) * Math.PI / 2) ** 1.4, k = Math.sin(q * 26) * 26 * q * (1 - q), b = -y[21] + 9, w = 17 + 9 * q; for (const [dx, dy, c] of [[2.5, 3, 'rgba(60,28,30,.22)'], [0, 0, '#EFE2D8'], [-1.6, 0, '#FFFCF4']]) { const z = c === '#FFFCF4' ? .74 : 1; g.fillStyle = c; g.beginPath(); g.moveTo(-w * z + dx, b + dy); g.bezierCurveTo(-8 * z + dx, b - h * .22, -4 * z - k + dx, b - h * .6, k * 1.6 - 3 * z + dx, b - h + dy); g.quadraticCurveTo(k * 1.6 + dx, b - h - 5 * z + dy, k * 1.6 + 3 * z + dx, b - h + dy); g.bezierCurveTo(4 * z - k + dx, b - h * .6, 8 * z + dx, b - h * .22, w * z + dx, b + dy); g.closePath(); g.fill(); } }
  }
}

export default class {
  static files() { return [...NAMES, 'pnd/hand1', ...castFiles(['rabbit', 'bear', 'duck'])]; }
  static sounds() { return ['ashino', 'ashami', 'abass', 'aukul', 'mbox', ...'apeta0 apeta1 apeta2 apull abiyo apoof apon asizz amogu0 amogu1 aslurp ahop ataiko akatsu akane akanes aclap ac_gwa sparkle pop2'.split(' ').map(n => 'fx_' + n), ...has(['petan', 'yoisho', 'hai', 'nobiru', 'hakushon', 'atsuatsu', 'oishii', 'itadakimasu', 'yatta', 'sugoi', 'mou1kai', 'choudai', 'm_kagami', 'm_yaki', 'm_ichigo', 'm_zouni', 'm_dango', 'r_tan', 'r_tata', 'r_un'])]; }
  constructor() {
    this.fx = new Fx(); this.back = new Fx(); this.co = new Co(); this.idle = new Idle(5); this.t = 0; this.n = 0; this.days = 0; this.nt = 0; this.snow = sp(0); this.mh = sp(0); this.lan = Array.from({ length: 6 }, () => sp(0)); this.lv = new Level('mochi', [1, 1, 2, 3, 4]); this.buttons = [this.lv.button(0)];
    this.R = new Actor('rabbit', { s: .66 }); this.B = new Actor('bear', { s: .66 }); this.R.front = this.R.apart = this.B.front = this.B.apart = true; /* 腕は limb() で描く */ for (const a of [this.R, this.B]) a.onFace = c => { if (a === this.B && this.flour > .02) spr(c, 'moc/kona', 0, 0, 1, 0, 1, 1, this.flour); if (this.face && this.faceOf === a) spr(c, 'moc/stain', 3, 40, 1.09 * this.faceS.x, Math.sin(this.t * 3) * .05, 1, 1 + this.faceS.v * .01); }; this.D = new Actor('duck', { s: .4, contact: 0 }); this.D.x = -80; this.gs = [0, 1, 2].map(i => ({ i, a: new Actor('duck', { s: .27, contact: 0 }), st: 0, want: 0, w: 0, px: [196, 264, 331][i], x: 0, y: 0, back: 1 }));
    this.soft = new Soft(); this.k = { q: 0, v: 0, st: 'up', t: 0, up: 0 }; this.sh = sp(0); this.turn = sp(0); this.int = .62; this.last = -9; this.beat = 0; this.tune = 0; this.dish = shuffle([...DISH]); this.ev = shuffle([...EVENT]); this.flour = 0; this.puffT = 0; this.sw = sp(0); this.tray = sp(0); this.usuY = sp(0); this.g = new Groove(SONG.matsuri(), { v: .75 }); this.G = null; this.start(true);
  }
  layout() { const H = V.h, L = this.L = {}; L.by = H - 60 - V.bot * .5; L.rim = L.by - 116; L.foot = L.by - 30; for (const a of [this.R, this.B]) a.y = L.foot - 226 * a.s; this.R.y -= 25; this.R.x = 64; this.B.x = 330; L.cy = L.rim; }
  get calm() { return 12; }
  leave() { this.g.stop(); }
  onLevel() { this.start(); }
  start(first) { this.co.clear(); this.g.stop(); this.ry = null; this.eat = null; this.ball = null; this.duck = this.gone = this.away = this.flour = this.goLong = this.nextLong = this.longT = 0; this.k.up = 0; this.prog = 0; this.hits = 0; this.streak = 0; this.face = 0; this.B.eyes = this.R.eyes = 'open'; this.k.up = 0; this.R.rot = 0; this.usuY.to = 0; this.tray.to = 0; this.nt = Math.round(this.nt); this.lan.forEach(l => { l.to = this.nt; }); this.co.run(this.round(first)); }
  *round(first) {
    while (true) {
      this.prog = 0; this.work = 0; this.evd = 0; this.hits = 0; this.streak = 0; this.beat = 0; this.goal = this.lv.n === 1 ? 9 : 12 + this.lv.q * 2; this.tune = (this.tune + 1) % TUNE.length; this.sw.x = this.sw.v = 0; this.usuY.to = 0; this.ready = false; if (!first) { yield .4; } this.away = 0;
      // 湯気の立つ もち米が、臼に入る
      this.pour(); yield first ? .3 : .55; this.ready = true; first = false; this.idle.touch();
      if (this.lv.n > 2) { if (yield* this.rhythm()) return; } else yield () => this.prog >= 1;
      this.ready = false; yield .35; yield* this.form(); yield* this.feast(); yield () => !talkLeft(); if (app.breath()) return; yield .2; yield* this.turnSky();
    }
  }
  /** 食べおわるたびに、空がかわる。昼 → 夜 → 雪の昼 → 雪の夜。太陽の紙が うらがえると月で、月のうさぎも いっしょにつく */
  *turnSky() {
    this.days++; const n = this.days % 2, from = this.nt; this.snow.to = this.days % 4 > 1 ? 1 : 0; this.R.look = this.B.look = { x: 112, y: V.h - 620 }; fx('swishU', { v: .6 }); if (!n) this.lan.forEach(l => { l.to = 0; });
    yield* tween(1.15, q => { this.nt = lerp(from, n, q); }, ease.io); this.nt = n; this.mh.v = 90; const N = [72, 74, 76, 79, 81, 84]; for (let i = 0; i < 6; i++) { if (n) { this.lan[i].to = 1; fx('pop2', { v: .22, rate: 1 + i * .06 }); } note('mbox', N[n ? i : 5 - i], { v: .55 }); yield .09; } yield .3; this.R.look = this.B.look = null;
  }
  pour() { fx('apoof', { v: .5 }); for (let i = 0; i < 11; i++) this.puff(W / 2 + (i - 5) * 13 + rnd(-6, 6), this.L.rim - rnd(6, 30), rnd(.8, 1.7), rnd(-34, 34), rnd(-120, -40), rnd(1, 1.9), this.fx, .5); this.soft.y.forEach((_, i) => { this.soft.v[i] = rnd(-40, 120); }); }
  puff(x, y, s, vx = 0, vy = -30, life = 1.1, to = this.fx, al = .62) { to.add({ k: 'f', n: 'moc/yuge' + (Math.random() * 3 | 0), x, y, vx, vy, s: s * 1.2, r: rnd(TAU), w: rnd(-.8, .8), life, step: (p, dt) => { const d = Math.exp(-dt * 2.4); p.vx *= d; p.vy = p.vy * d - 14 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.w * dt; }, draw: (g, p, q) => spr(g, p.n, p.x, p.y, p.s * (.45 + .75 * ease.out(q)), p.r, 1, 1, clamp(q * 9) * clamp((1 - q) * 1.5) * al) }); }
  // ---- つく
  down(f) {
    this.idle.touch(); this.n++; if (f.y < this.L.rim - 330 && this.tk) { const k = this.tk; k.n++; k.x.v += clamp((f.x - this.kx) * 2.2, -260, 260); k.y.v += clamp((f.y - this.ky) * 1.6, -160, 200); fx('swishU', { v: .5 }); } if (this.eat ? !this.bite(f) : !this.ready) return this.poke(f); if (!this.eat) this.swing();
  }
  /** つく番や食べる番でない時も、さわれば必ず何か返す */
  poke(f) {
    note('mbox', [72, 74, 76, 79, 81, 84][this.n % 6], { v: .6 }); for (let i = 0; i < 6; i++) this.puff(f.x + rnd(-10, 10), f.y + rnd(-8, 8), rnd(.6, 1.2), rnd(-110, 110), rnd(-110, 20), rnd(.6, 1)); const a = this.crowd().reduce((m, c) => Math.abs(c.x - f.x) < Math.abs(m.x - f.x) ? c : m); a.hop(.8); a.squash(.1); this.twinkle(f.x, f.y, 13); if (this.ball) this.ball.b = 1;
  }
  crowd() { return [this.R, this.B, ...this.gs.filter(q => q.st > 1 && !q.m).map(q => q.a)]; }
  twinkle(x, y, s, d = 0) { this.fx.add({ k: 'f', x, y, life: .55 + d, step: () => {}, draw: (g, p) => { const k = Math.sin(clamp((p.t - d) / .55) * Math.PI); if (k <= 0) return; for (const [c, z] of [['#FFC23E', 1], ['#FFFBEA', .55]]) { g.fillStyle = c; g.beginPath(); for (let j = 0; j < 8; j++) { const r = (j % 2 ? .26 : 1) * s * k * z, th = j * Math.PI / 4; g.lineTo(x + Math.cos(th) * r, y + Math.sin(th) * r); } g.fill(); } } }); }
  /** つくたびに、お客さんが はずむ。つやが出てくると、きらっと光る */
  cheer(p0) {
    const p = this.prog, y = this.L.rim; for (const q of this.gs) if (q.st && !q.m) q.a.hop(rnd(.3, .55)); if (p > .5) for (let i = 0; i < (p > .9 ? 5 : 2); i++) this.twinkle(W / 2 + rnd(-56, 44), y - rnd(12, 56), rnd(7, 13), i * .08);
    if (p >= 1 && p0 < 1) { fx('sparkle', { v: .4 }); for (const a of this.crowd()) { a.hop(.9); a.eyes = 'happy'; } this.co.run((function* () { yield 1.1; for (const a of this.crowd()) a.eyes = 'open'; }).bind(this)()); }
  }
  // ---- お客さん（あひるの子）。つくほど近づく：0 かくれている 1 幕から のぞく 2 臼のそば 3 ごちそうの席
  seat(q, st) { const r = this.L.rim, t = V.h - 408, x = [154, 199, 244][q.i]; return [[q.px, t + 54], [q.px, t - 7], [x, r - 96 - (q.i === 1 ? 7 : 0)], [x, r - 48]][st]; }
  guests(dt) {
    for (const q of this.gs) {
      const { a, i } = q, p = this.prog, want = this.away ? 0 : this.eat || this.gone ? 3 : p >= NEAR[i] ? 2 : p >= PEEK[i] ? 1 : 0; if (want !== q.want) { q.want = want; q.w = [.4 + i * .16, .1, .12, i * .11][want]; } q.w -= dt;
      if (want !== q.st && !q.m && q.w <= 0) {
        const from = q.st, over = from < 2 !== want < 2; if (!from) { q.px = [129, 196, 264, 331].filter(x => this.gs.every(o => o === q || o.px !== x))[Math.random() * 2 | 0]; [q.x, q.y] = this.seat(q, 0); q.back = 1; a.fat = 0; a.sx = 1; }
        q.m = { x: q.x, y: q.y, t: 0, over, d: over ? .82 : want === 3 ? .42 : .3, h: over ? 138 : want === 3 ? 46 : 0 }; q.st = want; a.contact = 0; a.mouth = null; if (over) { a.aL = 1.7; a.aR = -1.7; } fx('ahop', { v: want ? .5 : .3, rate: 1.35 + i * .12 }); if (want && want < 3) fx('ac_gwa', { v: .3, rate: 1.55 + i * .14, t: .1 });
      }
      if (!q.st && !q.m) continue; const [tx, ty] = this.seat(q, q.st), m = q.m; if (m) { m.t += dt; const k = clamp(m.t / m.d); q.x = lerp(m.x, tx, k); q.y = lerp(m.y, ty, k) - Math.sin(k * Math.PI) * m.h; if (m.over) q.back = q.st > 1 === k < .5; if (k >= 1) { q.m = null; a.aL = .42; a.aR = -.42; a.contact = q.st > 1 ? 1 : 0; if (q.st) a.squash(.16); if (q.st === 2 && !i && !talkLeft()) sayIf('choudai', { v: .8 }); } } else { q.x = tx; q.y = ty; }
      a.x = q.x; a.y = q.y; if (!this.eat) a.look = { x: W / 2, y: this.L.rim }; if (q.st === 2 && !m && p > .7) { a.mouth = 'A'; a.open = .3 + .3 * Math.sin(this.t * 7 + i * 2); } this.live(a, dt);
    }
  }
  swing(auto) {
    const t = now(), d = t - this.last; if (!auto && d < .11) return; if (this.lv.n === 2 && !auto && this.turning > 0 && d < this.int * .36) { this.wait(); return; }
    if (!auto) { if (d < 1.3) this.int = lerp(this.int, clamp(d, .2, 1.1), .5); else this.streak = 0; } this.last = t; this.k.st = 'dn'; this.k.t = 0; this.soft.stuck = 0; if (this.nt > .5) this.lan.forEach((l, i) => { if ((i + this.beat) % 2 < 1) l.v += 1.7; }); this.auto = auto; const v = rnd(.9, 1.05);
    fx('apeta' + Math.floor(rnd(3)), { v: 1.35 * v, t: .03, rate: rnd(.95, 1.06) }); fx('ataiko', { v: this.lv.n > 2 ? .5 : .85, t: .03, rate: 1.06 }); if (this.lv.n > 2) this.judge(); else this.play(d);
  }
  /** この1拍ぶんの曲を、いまの速さで鳴らす */
  play(d) {
    const T = TUNE[this.tune], len = 32, k = this.beat % len, spb = clamp(this.int, .24, .8), fast = d < .2; this.beat += fast ? .5 : 1; const st = this.streak = d < 1.3 && Math.abs(d - this.int) < this.int * .28 ? this.streak + 1 : Math.max(0, this.streak - 2);
    for (const [b, m, l] of T) if (b >= k && b < k + (fast ? .5 : 1)) { note('ashino', m, { t: .03 + (b - k) * spb, dur: Math.min(l, 1.5) * spb * .92, v: .85 }); if (st > 6) note('ashami', m - 12, { t: .03 + (b - k) * spb, v: .5 }); }
    if (!fast) { fx('akanes', { t: .03 + spb * .5, v: .38 }); if (st > 2) fx('akane', { t: .03, v: .34 }); if (st > 4) fx('akatsu', { t: .03 + spb * .75, v: .3 }); if (st > 3) note('abass', k % 4 < 2 ? 45 : 40, { t: .03, v: .7, dur: spb * .8 }); }
    if (this.lv.n === 2) { this.turning = 1; this.turnAt = now() + spb * .5; }
  }
  wait() { fx('ahop', { v: .5, rate: 1.2 }); this.B.hop(.5); this.B.no = .5; this.R.squash(.1); this.streak = 0; }
  hit() {
    const s = this.soft, L = this.L; this.goLong = this.nextLong; this.nextLong = 0; s.stuck = 1; s.lim = this.goLong ? 330 : 41 * s.size + lerp(4, 40, this.prog) + rnd(-3, 5); s.dent = 1; s.shine = 0; s.jig.v += 90; this.sh.v += 26; const p0 = this.prog; if (!this.auto || this.lv.n < 3) { const t = now(); this.hits++;   /* お手本の指が ついた分も、もちになる */ if (!this.ry) this.prog = Math.min(1, (this.work += t - this.hitAt < .28 ? .5 : 1) / this.goal); this.hitAt = t; } this.cheer(p0); for (let i = 0; i < s.N; i++) { const u = Math.abs(s.X[i]); if (u > 18) s.v[i] += 260 * Math.exp(-(((u - 32) / 16) ** 2)); }
    for (const d of [-1, 1]) { this.puff(W / 2 + d * rnd(44, 66), L.rim - 8 - this.prog * 14, rnd(.35, .6), d * rnd(70, 150), rnd(-60, -10), rnd(.5, .8)); for (let i = 0; i < 2 + this.prog * 2; i++) this.puff(W / 2 + d * rnd(4, 56), L.rim - 30 - this.prog * 26, rnd(.7, 1.1 + this.prog * .4), d * rnd(0, 40), rnd(-150, -70), rnd(1.1, 1.8), this.back); } for (let i = 0; i < (this.prog < .45 ? 6 : 3); i++) this.bit(W / 2 + rnd(-26, 26), L.rim - 14, this.prog < .45);
    this.R.squash(.06); this.B.squash(.05); this.B.look = this.R.look = { x: W / 2, y: L.rim }; if ((this.hits % 5 === 2 || this.auto && this.demo === 2) && !talkLeft() && this.lv.n < 3) sayIf(pick(['petan', 'yoisho']), { v: .8 });
    if (this.auto && this.lv.n > 2) return; if (!this.evd && this.prog > .42 && !this.ry) { this.evd = 1; this.event(); } else if (this.face && this.hits > this.face) this.faceOff();
  }
  /** 飛びちる 米つぶ（rice）か、もちの かけら */
  bit(x, y, rice) { const s = rice ? rnd(1.5, 1.9) : rnd(2.4, 5), w = rice ? 2.1 : 1, r = rnd(TAU), vr = rnd(-14, 14), o = (g, p, d) => { g.beginPath(); g.ellipse(p.x + d, p.y + d * 2, s * w, s, r + vr * p.t, 0, TAU); g.fill(); }; this.fx.add({ k: 'f', x, y, vx: rnd(-130, 130), vy: rnd(-230, -110), life: rnd(.5, .8), step: (p, dt) => { p.vy += 700 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }, draw: (g, p, q) => { g.globalAlpha = clamp((1 - q) * 4); g.fillStyle = 'rgba(90,50,50,.25)'; o(g, p, 1); g.fillStyle = '#FFFDF6'; o(g, p, 0); g.globalAlpha = 1; } }); }
  // ---- 思いがけないこと
  event() { const e = this.ev.shift(); if (!this.ev.length) this.ev = shuffle([...EVENT]); ({ face: () => this.onFace(), long: () => { this.nextLong = 1; }, sneeze: () => this.co.run(this.sneeze()), duck: () => this.co.run(this.pass()) })[e](); }
  onFace() { const a = pick([this.R, this.B]), x0 = W / 2, y0 = this.L.rim - 20; fx('ahop', { v: .7 }); this.fly(x0, y0, () => [a.x, a.y + 6], .42, () => { this.face = this.hits + 2; this.faceOf = a; this.faceS = Object.assign(sp(.4), { v: 9 }); fx('apeta1', { v: 1 }); a.squash(.2); a.hr = .1; }); }
  faceOff() { const a = this.faceOf; this.face = 0; fx('apon', { v: 1 }); fx('sparkle', { v: .3 }); a.hop(.8); a.eyes = 'happy'; this.co.run((function* () { yield 1; a.eyes = 'open'; })()); this.fly(a.x, a.y, () => [W / 2, this.L.rim - 10], .4, () => { this.soft.v[21] -= 200; this.soft.dent = 1; }, 'moc/stain'); }
  fly(x, y, to, d, end, n = 'moc/mb') { this.fx.add({ k: 'f', x, y, life: d + .02, step: (p) => { if (p.t >= d && !p.done) { p.done = 1; end?.(); } }, draw: (g, p) => { const q = clamp(p.t / d), [tx, ty] = to(); if (!p.done) spr(g, n, lerp(x, tx, q), lerp(y, ty, q) - Math.sin(q * Math.PI) * 90, .8, q * 7); } }); }
  *sneeze() {
    const b = this.B; b.eyes = 'shut'; b.hr = -.16; b.hy = -8; b.mouth = 'A'; b.open = .5; yield .5; b.hy = 14; b.hr = .1; b.open = 1; fx('apoof', { v: 1.1 }); sayIf('hakushon', { over: 1 }); this.flour = 1; for (let i = 0; i < 26; i++) this.puff(b.x - 20, b.y + 40, rnd(1, 2.4), rnd(-460, 40), rnd(-240, 80), rnd(1.1, 2)); this.R.hop(1); b.mouth = null; yield .5; b.hy = 0; b.hr = 0; b.eyes = 'happy'; yield 1; b.eyes = 'open'; this.co.run((function* () { yield 3; yield* tween(1.2, q => { this.flour = 1 - q; }); }).bind(this)());
  }
  *pass() {
    const d = this.D; d.flip = 1; d.x = -60; d.hat = 0; this.duck = 1; yield* tween(1.7, q => { d.x = lerp(-60, W / 2, q); if (Math.floor(q * 7) !== d.k) { d.k = Math.floor(q * 7); d.hop(.35); } }, ease.lin); fx('ahop', { v: .7 }); this.fly(W / 2, this.L.rim - 20, () => [d.x, d.y - 70 * d.s], .4, () => { d.hat = 1; d.squash(.25); d.eyes = 'happy'; fx('apeta1', { v: .9 }); fx('ac_gwa', { v: .5 }); }); yield 1.1; yield* tween(2, q => { d.x = lerp(W / 2, W + 70, q); if (Math.floor(q * 8) !== d.k) { d.k = Math.floor(q * 8); d.hop(.35); } }, ease.lin); this.duck = 0; d.eyes = 'open';
  }

  // ---- リズム：お皿の おもちを見て つく。1=大きいの（タン） 2=小さいの2つ（タタ） 0=お休み 3=うしろに1つ（ンタ）
  makePat() {
    const n = this.lv.n, q = this.lv.q, L = n === 3 ? 4 : q < 2 ? 4 : 8, bag = n === 3 ? q < 1 ? [1, 1, 1, 2] : q < 3 ? [1, 1, 2, 2, 0] : [1, 2, 2, 0, 1] : q < 1 ? [1, 1, 2, 0] : q < 3 ? [1, 2, 2, 0, 1] : [1, 2, 2, 0, 3, 1]; let p;
    do { p = Array.from({ length: L }, () => pick(bag)); p[0] = p[0] || 1; if (p[0] === 3) p[0] = 1; if (L === 8 && !p[4]) p[4] = 1; } while (p.join() === this.lastPat || p.every(v => v === p[0]) || p.filter(v => v === 0 || v === 3).length > L / 2 || (n === 3 && q > 0 && !p.includes(2) && !p.includes(0))); this.lastPat = p.join(); return p;
  }
  *rhythm() {
    const need = 3, g = this.g; let ok = 0; yield () => !talkLeft(); this.B.look = null; g.set(SONG.matsuri()); g.bpm = 96 + Math.min(24, this.lv.q * 4); g.on = {}; g.start(.25); g.part('tamb', 0); g.part('bass', 0); g.part('uke', 0);
    while (ok < need) {
      const pat = this.makePat(), ry = this.ry = { pat, ev: [], got: [], extra: 0, miss: 0, on: 'show', items: [] }; pat.forEach((v, i) => { for (const [o, s] of v === 1 ? [[0, 1]] : v === 2 ? [[0, 0], [.5, 0]] : v === 3 ? [[.5, 0]] : []) { ry.ev.push(i + o); ry.items.push({ i, o, big: s, y: sp(0), st: 0 }); } }); this.tray.to = 1; fx('pop2', { v: .4 }); let first = true, done = false;
      while (!done) {
        if (this.idle.t > 26) { g.stop(); ry.on = 'rest'; yield () => this.idle.t < 1; g.start(.25); }
        const L = pat.length, demo = this.lv.n === 3 || ry.miss > 1; yield () => { const p = g.pos(); return p - Math.floor(p / 4) * 4 > 2.6 || p < 0; }; let b0 = Math.ceil((g.pos() + .05) / 4) * 4;
        if (demo) { ry.on = 'demo'; ry.b0 = b0; for (let j = 0; j < ry.ev.length; j++) { yield () => g.pos() >= b0 + ry.ev[j] - .06; this.swing(true); const it = ry.items[j]; it.y.v -= 9; it.st = 0; if (first && ry.miss === 0) sayIf(it.big ? 'r_tan' : it.o === 0 ? 'r_tata' : '', { v: .8 }); } yield () => g.pos() >= b0 + L - .5; b0 += L; } else { ry.on = 'count'; ry.b0 = b0; for (let i = 0; i < 4; i++) { yield () => g.pos() >= b0 + i - .02; fx('akatsu', { v: .8, rate: i ? 1 : 1.25 }); this.B.hop(.3); for (const it of ry.items) if (it.st < 0 && it.i % 4 === i) { it.st = 0; it.y.v -= 6; } } yield () => g.pos() >= b0 + 3.5; b0 += 4; }
        ry.on = 'play'; ry.b0 = b0; ry.got = ry.ev.map(() => 0); ry.extra = 0; ry.items.forEach(i => { i.st = 0; }); yield () => g.pos() >= b0 + L - .5 + .02; ry.on = 'end'; first = false;
        const g0 = ry.got.filter(Boolean).length, good = g0 === ry.ev.length && ry.extra <= (this.lv.n === 3 ? 1 : 0) || g0 >= ry.ev.length - 1 && ry.extra === 0 && ry.ev.length > 5;
        if (good) { done = true; ok++; this.lv.win(!ry.miss); this.prog = ok / need; this.R.hop(.9); this.B.hop(.9); this.R.eyes = this.B.eyes = 'happy'; ry.items.forEach((it, i) => { it.st = 1; it.y.v -= 10 + i; }); this.fx.confetti(W / 2, this.trayY(0), 16); fx('sparkle', { v: .4 }); if (ok < need) sayIf(pick(['yatta', 'sugoi'])); yield () => g.pos() >= b0 + L + 1.4; this.R.eyes = this.B.eyes = 'open'; yield () => !talkLeft(); if (ok < need && app.breath()) return true; yield () => !talkLeft(); }
        else { ry.miss++; if (ry.miss > 1) this.lv.miss(); ry.items.forEach((it, j) => { if (!ry.got[j]) it.st = -1; }); this.B.no = .8; if (ry.miss > 3) done = true; yield () => g.pos() >= b0 + L + .6; if (ry.miss > 1 && app.breath()) return true; }
      }
      this.tray.to = 0; yield .4; this.ry = null;
    }
    this.g.stop(); this.ry = null;
  }
  judge() {
    const r = this.ry; if (!r || this.auto || r.on !== 'play' && r.on !== 'count') return; const p = this.g.pos() - r.b0, tol = .19 / this.g.spb; let b = -1, d = 9; r.ev.forEach((e, i) => { const q = Math.abs(p - e); if (!r.got[i] && q < d) { d = q; b = i; } });
    if (r.on === 'count') { if (p > 3.6 && r.ev[0] === 0) { r.pre = 1; } return; } if (b >= 0 && d < tol) { r.got[b] = 1; const it = r.items[b]; it.st = 1; it.y.v -= 9; note('mbox', [72, 74, 76, 79, 81, 84][b % 6], { v: .7 }); } else if (p > -.3 && p < r.pat.length - .3) r.extra++;
  }
  trayY(k) { return this.L.rim - 292 - ((this.ry?.pat.length > 4 ? 1 : 0) - k) * 84; }

  // ---- できあがり。たべる
  *form() {
    if (this.face) this.faceOff(); const y = this.L.rim; fx('abiyo', { v: .55 }); this.gone = 0; const s = this.soft; for (let i = 0; i < s.N; i++) s.v[i] = 500 * Math.exp(-((s.X[i] / 40) ** 2)); yield .22; this.gone = 1; fx('ahop', { v: .8 }); this.usuY.to = 1; const k = this.kind = this.dish.shift(); if (!this.dish.length) this.dish = shuffle([...DISH.filter(d => d !== k), k]);
    this.ball = { x: W / 2, y, s: 1, r: 0 }; yield* tween(.55, q => { this.ball.y = lerp(y, y - 210, ease.out(q)); this.ball.r = q * TAU; this.ball.s = 1 + q * .4; }, ease.lin); for (let i = 0; i < 14; i++) this.puff(W / 2, y - 210, rnd(.9, 1.7), rnd(-170, 170), rnd(-150, 110), 1); fx('apoof', { v: .7 }); this.ball = null; note('mbox', 72, { v: .8 }); note('mbox', 79, { v: .8, t: .09 }); note('mbox', 84, { v: .8, t: .18 });
    this.eat = this.serve(k); this.eat.y.x = -230; fx('sparkle', { v: .35 }); sayIf('m_' + k, { t: .15 }); yield .75;
  }
  serve(k) {
    const P = { kagami: () => Array.from({ length: 6 }, (_, i) => [(i % 3 - 1) * 46, i < 3 ? -20 : 4, i % 2 ? 'moc/mbF' : 'moc/mbF']), yaki: () => [[-46, -10], [0, -14], [46, -10], [-24, 6], [24, 6]].map(p => [...p, 'y']), ichigo: () => [[-58, -14], [0, -20], [58, -14], [-30, 6], [30, 6]].map(p => [...p, 'moc/daif']), zouni: () => [[-28, -2], [14, -8], [-6, 4], [30, 4]].map(p => [...p, 'moc/mb']), dango: () => [0, 1].flatMap(j => [0, 1, 2].map(i => [(i - 1) * 32 + (j ? 14 : -14), j ? 20 : -2, 'moc/dan' + i])) }[k]();
    return { k, y: sp(-230), n: 0, open: k !== 'kagami', P: P.map(([x, y, n]) => ({ x, y, n, s: sp(1), st: 0, puf: 0 })), top: { y: sp(0), r: 0 } };
  }
  dishY() { return this.L.by - 46 + this.eat.y.x; }
  bite(f) {
    const e = this.eat; if (e.y.x < -30) return 0; if (!e.open) { e.n++; fx('ahop', { v: .7 }); e.top.y.v -= 13; e.P.forEach(p => { p.s.v += 3; }); if (e.n > 1) { e.open = true; fx('apon', { v: 1 }); for (let i = 0; i < 8; i++) this.puff(W / 2, this.dishY() - 30, rnd(.6, 1.1), rnd(-120, 120), rnd(-90, 20), .8); } return 1; }
    const L = e.P.filter(p => !p.st); if (!L.length) return 0; const x = f?.x ?? rnd(W), p = L.reduce((a, b) => Math.hypot(x - W / 2 - b.x, (f?.y ?? 0) - this.dishY() - b.y) < Math.hypot(x - W / 2 - a.x, (f?.y ?? 0) - this.dishY() - a.y) ? b : a); if (e.k === 'yaki' && !p.puf) { p.puf = .01; p.st = 0; p.go = 1; fx('asizz', { v: .35 }); this.co.run((function* () { yield* tween(.42, q => { p.puf = q * 1.1; }, ease.out); fx('apon', { v: 1.1 }); this.puff(W / 2 + p.x, this.dishY() + p.y - 30, .8, 0, -60, .9); this.toMouth(p, x); }).bind(this)()); p.st = .5; return 1; }
    this.toMouth(p, x); return 1;
  }
  toMouth(p, x) {
    const e = this.eat, fed = e.fed ||= new Map(), far = c => Math.abs(x - c.x) / 130 + (fed.get(c) || 0) * 1.5, a = this.crowd().reduce((m, c) => far(c) < far(m) ? c : m); fed.set(a, (fed.get(a) || 0) + 1); p.st = 1; p.a = a; p.t = 0; fx(e.k === 'zouni' ? 'aslurp' : 'abiyo', { v: e.k === 'zouni' ? .7 : .42, rate: rnd(1.25, 1.5) }); a.mouth = 'A'; a.open = 1; a.hr = a === this.R ? .12 : a === this.B ? -.12 : 0; if (Math.random() < .3 && !talkLeft() && e.said) sayIf('nobiru');
    this.co.run((function* () { yield .5; p.st = 2; a.squash(.16); a.chew = 1.5; a.hr = 0; if (a.s < .4) a.fat = (a.fat || 0) + .09; e.done = (e.done || 0) + 1; fx('apeta1', { v: .4, rate: 1.4 }); this.fx.kana(pick(['♪', '♥']), a.x + rnd(-20, 20), a.y - 50, 26, '#E2483D', { life: 1 }); }).bind(this)());
  }
  *feast() {
    const e = this.eat; this.co.run((function* () { yield () => !talkLeft(); yield .12; if ((e.done || 0) < 3) sayIf('itadakimasu'); e.said = 1; })());   // 食べ物の名前を言い終えてから
    while ((e.done || 0) < e.P.length) { const n = this.n, t0 = this.t; yield () => this.n !== n || this.t > t0 + 2.6 || (e.done || 0) >= e.P.length; if (this.n === n) this.bite(); yield .03; } yield .7; yield () => !talkLeft(); const all = this.crowd(); all.forEach(a => { a.hop(1); a.eyes = 'happy'; }); sayIf('oishii'); this.fx.rain(22); [72, 76, 79, 84].forEach((m, i) => note('mbox', m, { t: i * .09, v: .8 })); yield 1.5; all.forEach(a => { a.eyes = 'open'; }); e.y.to = -260; e.bye = 1; this.away = 1; yield .5; this.eat = null; this.gone = 0; this.prog = 0; this.R.look = this.B.look = null;
  }

  update(dt) {
    this.t += dt; this.co.update(dt); this.fx.update(dt); this.back.update(dt); this.g.update(); const { R, B, k, L, soft } = this, t = now();
    // 杵。さわった時は 55ミリ秒で打ち下ろし、もちが はがれるまでは重く、はがれたら軽く上がる
    k.t += dt; if (k.st === 'dn') { k.q = Math.min(1, k.q + dt / .055); if (k.q >= 1) { k.st = 'hold'; k.t = 0; this.hit(); } } else if (k.st === 'hold') { if (k.t > (this.goLong ? .12 : .07)) { k.st = 'rise'; k.v = 0; } } else if (k.st === 'rise') { const s = soft.stuck; k.v += (s ? -26 : -70) * dt; k.v *= Math.exp(-dt * (s ? 5 : 3)); k.q += k.v * dt; if (k.q < -.12) { k.q = -.12; k.st = 'up'; k.v = 0; } } else { k.v += ((0 - k.q) * 90 - k.v * 11) * dt; k.q += k.v * dt; }
    if (this.goLong && k.st === 'rise') { this.goLong = 0; k.uv = 0; this.longT = 1.25; fx('abiyo', { v: 1.1 }); if (!talkLeft()) sayIf('nobiru', { t: .25 }); } if (this.longT > 0) { this.longT -= dt; k.up = lerp(k.up, 290, 1 - Math.exp(-dt * 3.4)); k.q = Math.max(k.q, .8); if (this.longT <= 0) soft.lim = 0; } else if (k.up > 0) { k.uv += 1500 * dt; k.up -= k.uv * dt; if (k.up <= 0) { k.up = 0; R.S.jump.x = R.S.jump.v = 0; R.squash(.2); fx('apon', { v: .9 }); this.sh.v += 40; } } if (k.up > 0) { R.S.jump.x = -Math.max(0, k.up - 14) / R.s; R.S.jump.v = 0; }
    const q = clamp(k.q, -.15, 1), rise = clamp((1 - q) / .45), rot = clamp((.55 - q) / .55), th = lerp(-.1, -1.38, ease.sine(rot)) + Math.min(0, q) * .8; this.K = { x: lerp(131, 111, rot), y: L.rim - 34 - rise * 34 - rot * 16 - k.up - Math.sin(clamp(1 - q) * Math.PI) * 40 * clamp(this.sw.x), th }; R.rot = R.S.rot.x = lerp(.07, -.05, clamp(1 - q)); R.S.rot.v = 0;
    const K = this.K, hx = K.x + 62.5 * Math.cos(th) - 36 * -Math.sin(th) * -1, fy = K.y + 62.5 * Math.sin(th) + 36 * Math.cos(th); this.hb = L.rim - fy; if (!this.gone) { if (soft.step(Math.min(dt, .034), k.st === 'up' || rot > .5 ? 999 : this.hb) === 'snap') { fx('apull', { v: .8, rate: rnd(.9, 1.15) }); if (this.hb > 140) { fx('apeta2', { v: 1.2, t: .12 }); this.fx.confetti(W / 2, L.rim - 60, 10); this.sh.v += 40; } } } soft.dent = Math.max(0, soft.dent - dt * 1.6);
    spring(this.sw, this.prog, 2.6, .34, dt); soft.size = lerp(.7, 1.44, clamp(this.sw.x, 0, 1.12)); this.guests(dt); spring(this.sh, 0, 6, .3, dt); spring(this.usuY, this.usuY.to || 0, 1.8, .7, dt); spring(this.tray, this.tray.to || 0, 2.2, .6, dt); if (this.ry) this.ry.items.forEach(i => { spring(i.y, 0, 3.6, .3, dt); });
    spring(this.mh, 0, 2.6, .35, dt); spring(this.snow, this.snow.to || 0, .5, 1, dt); for (const l of this.lan) spring(l, l.to || 0, 3, .38, dt);
    // くま：次の一つきまでの間に、もちを返す
    if (this.turning && t >= this.turnAt && this.turning === 1) { this.turning = 2; this.turn.x = 1; fx('apull', { v: .35, rate: 1.3 }); soft.v.forEach((_, i) => { soft.v[i] += Math.sin(i * .3) * 90; }); if (this.hits % 4 === 1 && !talkLeft()) sayIf('hai', { v: .7 }); } if (this.turning === 2 && t > this.turnAt + this.int * .3) this.turning = 0; if (this.lv.n !== 2 && !this.ry && k.st === 'hold' && k.t < dt * 1.5) { this.turnT = .22; } if (this.turnT > 0) { this.turnT -= dt; if (this.turnT <= 0) this.turn.x = 1; } this.turn.x = Math.max(0, this.turn.x - dt * 3.4);
    this.live(R, dt); this.live(B, dt);
    const e = this.eat; if (e) { this.A = [[R, 'L', R.x - 34, R.y + 114, 5], [R, 'R', R.x + 44, R.y + 108, -5], [B, 'L', B.x - 44, B.y + 108, 5], [B, 'R', B.x + 34, B.y + 114, -5]]; spring(e.y, e.y.to || 0, 2, e.bye ? .9 : .5, dt); spring(e.top.y, 0, 2.4, .3, dt); for (const p of e.P) { spring(p.s, 1, 4, .3, dt); if (p.st >= 1) p.t += dt; } }
    else { const c = Math.cos(th), s = Math.sin(th); const w = Math.sin(clamp(this.turn.x) * Math.PI); this.A = [[R, 'L', K.x - 42 * c, K.y - 42 * s, 13], [R, 'R', K.x + 7 * c, K.y + 7 * s, 9], [B, 'L', lerp(B.x - 80, W / 2 + 24, w), lerp(L.rim - 9, L.rim + 9 - Math.max(8, soft.y[28]), w) - Math.sin(w * 3) * 9, -12], [B, 'R', B.x + 44, B.y + 116, -5]]; }
    if (this.duck) { this.D.y = L.rim - 74 - 226 * this.D.s; this.D.update(dt); } if (this.face) spring(this.faceS, 1, 3.4, .28, dt);
    this.puffT -= dt; if (this.puffT < 0 && !this.gone && !this.eat) { this.puffT = rnd(.16, .34); this.puff(W / 2 + rnd(-52, 52), L.rim - 16 - rnd(12) - this.sw.x * 22, rnd(.55, 1), rnd(-8, 8), rnd(-56, -34), 1.9, this.back); }
    // お手本の指に合わせて、うさぎが ついて見せる。だれもさわらなければ、★1は、もちができるまで つづける
    this.idle.update(dt); this.hint = this.ready && !this.ry && !this.eat && (!this.n && this.t > 1.6 || this.idle.t > 3); this.ht = this.hint ? (this.ht || 0) + dt : 0; if (!this.hint) this.demo = 0; else if (this.lv.n < 3 && this.demo < (this.lv.n === 1 ? 9 : 3) && pressed(this.ht, dt)) { this.demo++; this.swing(true); }
    const e2 = this.eat, eh = e2 && !e2.bye && this.idle.t > (this.lv.n < 3 ? 1.3 : 2.2) && e2.y.x > -8 && e2.P.find(p => !p.st); this.eh = eh ? { x: e2.open ? eh.x : 0, y: e2.open ? eh.y : -34, t: this.eh?.p === eh ? this.eh.t + dt : 0, p: eh } : null;
    const k2 = this.tk; if (k2) { spring(k2.x, 0, .7, .4, dt); spring(k2.y, 0, .7, .4, dt); spring(k2.r, k2.n * TAU, .9, .55, dt); }
  }
  /** 首ふり、もぐもぐ */
  live(a, dt) { a.br = 0; if (a.no > 0) { a.no -= dt; a.hr = Math.sin(a.t * 18) * .1; if (a.no <= 0) a.hr = 0; } if (a.chew > 0) { a.chew -= dt; a.mouth = Math.sin(a.t * 20) > 0 ? 'E' : 'U'; a.open = .7; a.sx = 1.05 + (a.fat || 0) + Math.sin(a.t * 20) * .02; if (Math.floor(a.t * 6.4) !== a.ck2) { a.ck2 = Math.floor(a.t * 6.4); fx('amogu' + (a.ck2 & 1), { v: .28 }); } if (a.chew <= 0) { a.mouth = null; a.sx = 1 + (a.fat || 0); } } a.update(dt); }
  draw(g) {
    const { L, R, B, K, soft } = this, H = V.h, u = this.usuY.x * 230, sh = Math.sin(this.sh.x * .4) * 1.5; this.G ||= this.grads(g); this.sky(g);
    const low = clamp((770 - V.h) / 60); /* 低い画面では、枝を上へよけて、月のうさぎを かくさない */ this.bough(g, 'moc/pine', -34 * low, V.top + 26 - 62 * low, Math.sin(this.t * .7) * .012); this.bough(g, 'moc/plum', W - 122, V.top + 44, Math.sin(this.t * .6 + 1) * .012); spr(g, 'moc/kado', 24, L.rim - 6, .8); spr(g, 'moc/oke', W - 34, L.by + 4, .9);
    this.back.draw(g); if (this.duck) { this.D.draw(g); if (this.D.hat) spr(g, 'moc/mbF', this.D.x, this.D.y - 84 * this.D.s + this.D.S.jump.x * this.D.s, .9, 0, 1 + this.D.S.sx.v * .02, 1); }
    for (const q of this.gs) if (!q.back && (q.st || q.m)) q.a.draw(g);
    const arms = a => { for (const q of this.A || []) if (q[0] === a) limb(g, ...q); }; spr(g, 'moc/dai', R.x, L.foot + 2); R.draw(g); B.draw(g);
    g.save(); g.translate(W / 2, L.rim + sh + u); if (u < 228) { spr(g, 'moc/usuB', 0, 0); if (!this.gone) soft.draw(g, clamp(this.sw.x), this.G); } g.restore();
    if (!this.eat) { arms(B); spr(g, 'moc/kine', K.x, K.y, 1, K.th); arms(R); if (u < 228) spr(g, 'moc/usu', W / 2, L.rim + sh + u); if (!this.gone && u < 228) { g.save(); g.translate(W / 2, L.rim + sh + u); soft.lip(g, clamp(this.sw.x), this.G); g.restore(); } } else { if (u < 228) spr(g, 'moc/usu', W / 2, L.rim + sh + u); arms(R); arms(B); this.table(g); }
    if (this.ball) { const b = this.ball; b.b = (b.b || 0) * .9; spr(g, 'moc/mb', b.x, b.y, 2 * b.s * (1 + b.b * .3), b.r); } if (this.ry || this.tray.x > .02) this.trays(g); this.fx.draw(g);
    if (this.hint) pointer(g, W / 2, L.rim + 30, this.ht); else if (this.eh) pointer(g, W / 2 + this.eh.x, this.dishY() + this.eh.y, this.eh.t); if (this.ry?.on === 'rest') pointer(g, W / 2, L.rim + 30, this.t); else if (this.ry?.on === 'play' && !this.ry.got.some(Boolean) && this.lv.q < 1) pointer(g, W / 2 + 60, L.rim + 44 + Math.sin(this.t * 4) * 3, 1.2);   // 「きみの番」だけを伝える。リズムは おさない
  }
  /** 空と、地面。昼と夜の絵を重ねて入れかえる */
  sky(g) {
    const y0 = V.h - 880, t = this.t, a = this.na = ease.io(clamp((this.nt - .15) / .7)), q = Math.cos(this.nt * Math.PI), up = Math.sin(this.nt * Math.PI), G = this.glo ||= this.orb(), add = (x, y, r, k) => { g.globalAlpha = k; g.drawImage(G, x - r, y - r, r * 2, r * 2); };
    if (a < 1) spr(g, 'moc/bgD', 0, y0); if (a > 0) spr(g, 'moc/bgN', 0, y0, 1, 0, 1, 1, a); const sx = 112, sy = y0 + 298 - up * 30 + this.mh.x * .12;
    if (a > .02) { g.save(); g.globalCompositeOperation = 'lighter'; add(sx, sy, 150, .34 * a); for (let i = 0; i < 7; i++) { const k = Math.max(0, Math.sin(t * (1 + i * .13) + i * 2.1)) ** 6 * a; if (k > .02) { const x = (i * 97 + 40) % W, y = y0 + 60 + (i * 83) % 230, r = 7 * k; g.globalAlpha = k; g.fillStyle = '#FFF1BE'; g.beginPath(); for (let j = 0; j < 8; j++) { const R = j % 2 ? r * .24 : r, th = j * Math.PI / 4; g.lineTo(x + Math.cos(th) * R, y + Math.sin(th) * R); } g.fill(); } } g.restore(); }
    g.save(); g.translate(sx, sy); g.scale((1 + up * .12) * Math.max(.02, Math.abs(q)), 1 + up * .12); spr(g, q > 0 ? 'moc/sun' : 'moc/moon', 0, 0); if (q < 0) spr(g, 'moc/mkine', -10, 10, 1, lerp(-1.22, -.28, clamp(this.k.q))); g.restore();
    if (a < 1) spr(g, 'moc/hzD', 66, y0 + 342, 1, 0, 1, 1, 1 - a); if (a > 0) spr(g, 'moc/hzN', 66, y0 + 342, 1, 0, 1, 1, a); this.kite(g);
    for (const [i, l] of this.lan.entries()) if (l.x > .01) { const x = 28 + i * 67.4, y = y0 + 481 + (1 - l.x) * 84 - (i % 2) * 8; g.save(); g.globalCompositeOperation = 'lighter'; add(x, y - 33, 54, .5 * clamp(l.x) * (.92 + .08 * Math.sin(t * 5 + i * 2))); g.restore(); spr(g, 'moc/lan' + i % 2, x, y, 1, Math.sin(t * 1.1 + i) * .035); }
    for (const q of this.gs) if (q.back && (q.st || q.m)) q.a.draw(g);
    spr(g, 'moc/gnd', 0, y0); if (a > 0) { g.save(); g.globalAlpha = a; g.globalCompositeOperation = 'multiply'; g.fillStyle = '#8583C6'; g.fillRect(0, y0 + 465, W, 420); g.globalCompositeOperation = 'lighter'; add(W / 2, this.L.rim - 10, 250, .42 * a); g.restore(); }
    const s = this.snow.x; if (s > .02) for (let i = 0; i < 28; i++) { const H = V.h * .9, y = (i * 137 + t * (24 + (i % 5) * 7)) % H, x = ((i * 83.7 + Math.sin(t * .6 + i) * 16) % W + W) % W; spr(g, 'moc/yuki' + i % 2, x, y, .9 + (i % 3) * .25, t * .5 + i, 1, 1, clamp((H - y) / 120) * clamp(y / 30) * clamp(s * 1.6 - i * .03)); }
  }
  orb() { const m = canvas(128, 128), q = m.getContext('2d'), h = q.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [p, a] of [[0, 1], [.25, .72], [.5, .36], [.75, .1], [1, 0]]) h.addColorStop(p, `rgba(255,176,92,${a})`); q.fillStyle = h; q.fillRect(0, 0, 128, 128); return m; }
  /** 上の枝。夜は、青くかげった絵を重ねる */
  bough(g, n, x, y, r) { g.save(); g.translate(x, y); g.rotate(r); if (this.na < 1) spr(g, n, 0, 0); if (this.na > 0) { const [x0, y0, w, h] = rect(n); g.globalAlpha = this.na; stamp(g, n + 'N', x0, y0, w, h, q => { spr(q, n, 0, 0); q.globalCompositeOperation = 'source-atop'; q.fillStyle = 'rgba(24,28,92,.52)'; q.fillRect(x0, y0, w, h); }); } g.restore(); }
  /** 空の たこ。空をさわると、くるりと回る。夜は、しまってある */
  kite(g) {
    if (this.na > .98) return; const t = this.t, k = this.tk ||= { r: sp(0), x: sp(0), y: sp(0), n: 0 }, x = 214 + Math.sin(t * .5) * 9 + k.x.x, y = V.top + 74 + Math.sin(t * .8 + 1) * 6 + k.y.x - this.na * 260, r = Math.sin(t * .9) * .09 + k.r.x; this.kx = x; this.ky = y;
    g.save(); g.lineCap = 'round'; g.strokeStyle = 'rgba(120,90,80,.5)'; g.lineWidth = .8; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - 24, y + 170, 196, this.L.rim - 226); g.stroke();
    g.translate(x, y); g.rotate(r); for (const d of [-1, 1]) for (const [w, c, o] of [[5.4, 'rgba(60,40,60,.13)', 4], [5, '#F6F0E2', 0], [2.2, '#E2483D', 0]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = 0; i <= 12; i++) { const q = i / 12; g[i ? 'lineTo' : 'moveTo'](d * 17 + Math.sin(t * 3 - i * .62 + d) * 9 * q + o, 32 + q * 58 + o); } g.stroke(); } g.restore(); spr(g, 'moc/tako', x, y, .92, r);
  }
  grads(g) { const a = g.createLinearGradient(-80, 0, 80, 0); a.addColorStop(0, 'rgba(255,255,255,0)'); a.addColorStop(.55, 'rgba(232,212,198,.05)'); a.addColorStop(1, 'rgba(192,164,158,.38)'); const b = g.createLinearGradient(0, -26, 0, 18); b.addColorStop(0, 'rgba(210,186,172,0)'); b.addColorStop(1, 'rgba(198,172,160,.42)'); return { side: a, base: b }; }
  /** もちの のびる ひも。a から b へ、細くたるむ */
  strand(g, x0, y0, x1, y1, w) { const n = 14, L = Math.hypot(x1 - x0, y1 - y0), sag = 16; const P = [], nx = -(y1 - y0) / (L || 1), ny = (x1 - x0) / (L || 1); for (let i = 0; i <= n; i++) { const q = i / n, k = w * (.34 + .66 * Math.abs(q - .5) * 2) * clamp(90 / (L + 40), .3, 1); P.push([lerp(x0, x1, q), lerp(y0, y1, q) + Math.sin(q * Math.PI) * sag, k]); } const path = (dx, dy, z) => { g.beginPath(); P.forEach(([x, y, k], i) => g[i ? 'lineTo' : 'moveTo'](x + nx * k * z + dx, y + ny * k * z + dy)); [...P].reverse().forEach(([x, y, k]) => g.lineTo(x - nx * k * z + dx, y - ny * k * z + dy)); g.closePath(); }; path(2, 4, 1); g.fillStyle = 'rgba(60,28,30,.22)'; g.fill(); path(0, 0, 1); g.fillStyle = '#EFE0D6'; g.fill(); path(-.8, -1, .72); g.fillStyle = '#FFFDF6'; g.fill(); }
  table(g) {
    const e = this.eat, y = this.dishY(), x = W / 2, k = e.k; if (k === 'kagami') { if (!e.open) { spr(g, 'moc/san', x, y); const h = e.P[0].s.x; spr(g, 'moc/km1', x, y - 26, 1, 0, 2 - h, h); spr(g, 'moc/km2', x, y - 56 * h, 1, 0, 2 - h, h); spr(g, 'moc/mikan', x, y - 86 + e.top.y.x * 9, 1, e.top.y.x * .6); return; } spr(g, 'moc/tray', x, y + 12); }
    if (k === 'yaki') spr(g, 'moc/shichi', x, y); if (k === 'ichigo' || k === 'dango') spr(g, 'moc/tray', x, y + 12); if (k === 'zouni') { spr(g, 'moc/bowlB', x, y - 10, 1.25); spr(g, 'moc/ninjin', x + 34, y - 18, 1.1, .3); spr(g, 'moc/naruto', x - 44, y - 14, 1.1); spr(g, 'moc/mitsuba', x + 6, y - 26, 1.2); } if (k === 'dango') for (const j of [0, 1]) spr(g, 'moc/skewer', x + (j ? 14 : -14) + 8, y + (j ? 20 : -2), 1, Math.PI / 2);
    for (const p of [...e.P].sort((a, b) => a.y - b.y)) if (p.st < 1) { const px = x + p.x, py = y + p.y; if (p.n === 'y') { spr(g, 'moc/ymo', px, py); if (p.puf) spr(g, 'moc/ypuff', px, py - 6, clamp(p.puf, 0, 1.2)); } else spr(g, p.n, px, py, k === 'zouni' ? .95 : 1, 0, 2 - p.s.x, p.s.x); }
    if (k === 'zouni') spr(g, 'moc/bowlF', x, y - 10, 1.25);
    for (const p of e.P) if (p.st === 1) { const a = p.a, q = clamp(p.t / .5), u = ease.io(clamp(q * 1.25)), mx = a.x + a.S.hx.x * a.s, my = a.y + 48 * a.s, px = x + p.x, py = y + p.y, hx = lerp(px, mx, u), hy = lerp(py, my, u) - Math.sin(u * Math.PI) * 36; if (q < .82 && k !== 'dango') this.strand(g, px, py, hx, hy, 12 * (1 - q * .5)); const n = p.n === 'y' ? 'moc/ypuff' : p.n === 'moc/daif' ? 'moc/daifc' : p.n; spr(g, n, hx, hy, lerp(1, .62, u), (mx - px) * .002 * u); }
  }
  trays(g) {
    const r = this.ry, q = this.tray.x, L = r?.pat.length || 4, p = r ? this.g.pos() - (r.b0 || 0) : 0; for (let row = 0; row < L / 4; row++) spr(g, 'moc/ban', W / 2, this.trayY(row) - (1 - q) * 330, 1); if (!r) return; const X = i => W / 2 + (i % 4 - 1.5) * 84, Y = i => this.trayY(i >> 2) - (1 - q) * 330;
    for (let i = 0; i < L; i++) { const on = p >= i - .1 && p < i + .9 && (r.on === 'demo' || r.on === 'play'); spr(g, 'moc/zara', X(i), Y(i) + 14, on ? 1.08 : 1); } for (const it of r.items) { const x = X(it.i) + (it.big ? 0 : it.o ? 17 : r.pat[it.i] === 2 ? -17 : 0), y = Y(it.i) + 2 + it.y.x * 5, f = it.st > 0 ? 'F' : ''; const z = it.z = lerp(it.z || 0, it.st < 0 ? 1 : 0, .16); /* つけなかった おもちは、ぺしゃんこ */ spr(g, 'moc/m' + (it.big ? 'b' : 's') + f, x, y + z * (it.big ? 9 : 6), it.big ? 1.08 : 1.05, 0, (1 - it.y.v * .004) * (1 + .16 * z), (1 + it.y.v * .006) * (1 - .56 * z)); }
    // てまりが、拍に合わせて皿から皿へ はねる
    if (r.on === 'demo' || r.on === 'play' || r.on === 'count') { const cnt = r.on === 'count', pp = cnt ? p - 4 : p, i = Math.floor(pp), f = pp - i, a = clamp(i, -1, L - 1), b = clamp(i + 1, -1, L - 1), x0 = a < 0 ? X(0) - 60 : X(a), x1 = b < 0 ? X(0) - 60 : X(b), y0 = Y(Math.max(0, a)), y1 = Y(Math.max(0, b)); if (pp < L) spr(g, 'moc/temari', lerp(x0, x1, f), lerp(y0, y1, f) - 26 - Math.sin(f * Math.PI) * 30, .9, pp * 1.4, 1, 1, r.on === 'demo' ? .75 : 1); }
  }
}
