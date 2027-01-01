// どうぶつ バンド。動物をさわると、その楽器が、曲にぴったり合って入ってくる。★3からは、幕のうしろで鳴った楽器を耳で当てる
import { V, W, spr, rect, clamp, lerp, ease, rnd, sp, spring, Co, pick, shuffle, TAU, canvas } from '../stage.js';
import { Actor, castFiles } from '../actors.js';
import { fx, note, say, talkLeft } from '../sound.js';
import { VOICE } from '../voices.js';
import { app } from '../app.js';
import { Level } from '../level.js';
import { ink, stamp } from '../text.js';
import { Fx, pointer, Idle, dot } from './common.js';
import { SONG, Groove, vo, root, pressed } from './lib_a.js';

// 席：[楽器, はじめの動物, 段（0 が奥）, 横の位置]
const SEAT = [['drum', 'elephant', 0, 106], ['bass', 'bear', 0, 282], ['piano', 'cat', 1, 72], ['xylo', 'monkey', 1, 202], ['acc', 'frog', 1, 324], ['tamb', 'rabbit', 2, 71], ['uke', 'dog', 2, 194], ['trp', 'duck', 2, 300]];
const KEYS = ['pop', 'samba', 'matsuri', 'night'], COL = { drum: '#E2483D', bass: '#F08A3C', uke: '#F6C445', piano: '#3D7CC9', xylo: '#5DA667', acc: '#2C9AA0', trp: '#F6B52E', tamb: '#F29BB0' };
const NOTE = ['bnd/noteR', 'bnd/noteY', 'bnd/noteG', 'bnd/noteB'], VO = { drum: 'g_drum', bass: 'g_bass', piano: 'g_piano', tamb: 'g_tamb', uke: 'g_uke', trp: 'g_trp', xylo: 'g_xylo', acc: 'g_acc' };
const NAMES = 'bd_pop bd_samba bd_matsuri bd_night riser0 riser1 riser2 cur val aud0 aud1 aud2 aud3 pad_pop pad_samba pad_matsuri pad_night pad_ear bulb0 bulb1 bulb2 bulb3 kick snare tom cymH cymC pole dstick cbass uke piano xylo xb0 xb1 xb2 xb3 xb4 xb5 xb6 xb7 malR accL accR accM trp tamb noteR noteY noteG noteB'.split(' ').map(n => 'bnd/' + n);
const SPOT = ['255,214,120', '255,150,170', '130,220,235', '190,160,255'];
const sayIf = (id, o) => id in VOICE ? say(id, o) : 0;
const has = l => l.filter(i => i in VOICE);
/** 腕の先（手）の位置。人形の座標 */
const hand = (a, s) => { const S = a.S, q = S['a' + s].x; return [(s === 'L' ? -50 : 50) + S['i' + s].x - Math.sin(q) * 74, 106 - S['l' + s].x + Math.cos(q) * 74]; };

/** 手を、人形の座標の (X, Y) へ。横へずらさず、うでの角度でとどかせる（ずらすと、肩の所に腕の根もとが見えてしまう） */
const reach = (a, s, X, Y) => { const px = s === 'L' ? -50 : 50, q = Math.asin(clamp((px - X) / 74, -.95, .95)); a['a' + s] = q; a['in' + s] = 0; a['lift' + s] = 106 + 74 * Math.cos(q) - Y; };
/** 人形の上に物を重ねるための座標（はずみ・かたむきも同じ） */
const onActor = (g, a) => { const S = a.S, s = a.s; g.translate(a.x, a.y + 222 * s + S.jump.x * s); g.rotate(S.rot.x); g.transform(1, 0, -S.lean.x, 1, 0, 0); g.scale(s * S.sx.x * a.flip, s * S.sy.x); g.translate(0, -222); };

let beam, pool, floor;
function lights() {
  if (beam) return; beam = canvas(160, 420); let c = beam.getContext('2d');
  for (let i = 0; i < 26; i++) { const q = i / 26, w = lerp(1, .12, q); const gr = c.createLinearGradient(0, 0, 0, 420); gr.addColorStop(0, 'rgba(255,240,196,0)'); gr.addColorStop(.12, 'rgba(255,240,196,.030)'); gr.addColorStop(1, 'rgba(255,236,186,.012)'); c.fillStyle = gr; c.beginPath(); c.moveTo(80 - 13 * w, 0); c.lineTo(80 + 13 * w, 0); c.lineTo(80 + 78 * w, 420); c.lineTo(80 - 78 * w, 420); c.fill(); }
  pool = canvas(200, 200); c = pool.getContext('2d'); const r = c.createRadialGradient(100, 100, 0, 100, 100, 100); r.addColorStop(0, 'rgba(255,238,190,.62)'); r.addColorStop(.55, 'rgba(255,232,176,.34)'); r.addColorStop(1, 'rgba(255,226,160,0)'); c.fillStyle = r; c.fillRect(0, 0, 200, 200);
  floor = canvas(256, 256); c = floor.getContext('2d'); const e = c.createRadialGradient(128, 128, 0, 128, 128, 128); for (const [p, a] of [[0, .62], [.7, .5], [.9, .44], [.95, .16], [1, 0]]) e.addColorStop(p, `rgba(255,238,188,${a})`); c.fillStyle = e; c.fillRect(0, 0, 256, 256);
}

/** 楽器ごとの、かまえ・動き・絵 */
const INST = {
  drum: {
    pose(o, a) { a.aL = lerp(.52, .30, o.L.x); a.aR = lerp(-.52, -.30, o.R.x); a.liftL = lerp(50, 30, o.L.x); a.liftR = lerp(50, 30, o.R.x) + (o.hi ? 14 * o.R.x : 0); },
    draw(c, o, a) {
      const k = o.K.x, z = o.C.x;
      for (const [x, y, h] of [[-134, 128, 116], [128, 92, 152]]) { c.save(); c.translate(x, y); c.scale(1, h / 100); spr(c, 'bnd/pole', 0, 0); c.restore(); }
      spr(c, 'bnd/cymH', -134, 128 + o.H.x * 5, .92, o.H.x * .16); spr(c, 'bnd/cymC', 128, 92, .92, Math.sin(o.t * 17) * z * .34 - .1);
      spr(c, 'bnd/snare', 88, 150 + o.R.x * 3, .95); spr(c, 'bnd/tom', -78, 146 + o.L.x * 2, 1); spr(c, 'bnd/kick', 0, 196, .78 * (1 + k * .09));
    },
    over(c, o, a) { for (const s of ['L', 'R']) { const [x, y] = hand(a, s), d = s === 'L' ? -1 : 1, q = o[s].x, up = o.hi && s === 'R' ? .6 : 0; spr(c, 'bnd/dstick', x + d * 2, y - 6, .95, d * (lerp(.62, 1.95, q) - up)); } },
    hit(o, e) { if (/kick|surdo|taiko/.test(e.n)) { o.K.x = 1; o.a.squash(.05); if (/taiko/.test(e.n)) { o.L.x = 1; o.R.x = .6; } } if (/crash/.test(e.n)) { o.C.x = 1; o.R.x = 1; o.hi = 1; } else if (e.tag === 'R') { o.R.x = 1; o.hi = 0; } if (e.tag === 'L') { o.L.x = 1; o.H.x = e.v > .3 ? 1 : .6; } },
  },
  bass: {
    pose(o, a) { a.aR = -2.86 + o.R.x * .08; a.liftR = 0; a.aL = lerp(-1.0, -1.28, o.L.x); a.inL = lerp(26, 34, o.L.x); a.liftL = 4; },
    draw(c, o) { c.save(); c.translate(72, 92); c.rotate(.11 + Math.sin(o.ph * Math.PI) * .03 * o.lv.x); c.translate(Math.sin(o.t * 90) * o.L.x * 1.2, 0); spr(c, 'bnd/cbass', 0, 0, .8); c.restore(); },
    hit(o) { o.L.x = 1; o.R.x = rnd(-1, 1); },
  },
  uke: {
    pose(o, a) { a.aL = lerp(-.62, -.92, o.L.x); a.inL = -4; a.liftL = 14 + o.L.x * 8; a.aR = -1.62 + o.R.x * .05; a.inR = -34; a.liftR = -4; },
    draw(c, o) { c.save(); c.translate(-10, 142); c.rotate(-.30 + Math.sin(o.ph * Math.PI) * .05 * o.lv.x); spr(c, 'bnd/uke', 0, o.L.x * 1.5, 1.16); c.restore(); },
    hit(o, e) { o.L.x = 1; o.R.x = (o.R.x > 0 ? -1 : 1); },
  },
  piano: {
    pose(o, a) { reach(a, 'L', clamp(-57 + o.xl.x, -112, -6), lerp(144, 156, o.L.x)); reach(a, 'R', clamp(57 + o.xr.x, 6, 112), lerp(144, 156, o.R.x)); },
    draw(c, o) { spr(c, 'bnd/piano', 0, 170, 1.06); for (const k of o.keys) { const q = 1 - k.t / .3; c.globalAlpha = .75 * q; c.fillStyle = k.c; c.beginPath(); c.moveTo(k.x * 1.14 - 10, 170); c.lineTo(k.x * 1.14 + 10, 170); c.lineTo(k.x + 9, 133); c.lineTo(k.x - 9, 133); c.fill(); } c.globalAlpha = 1; },
    hit(o, e) { for (const m of e.m || []) { const i = ((Math.round((m - 55) * 7 / 12) % 12) + 12) % 12, x = -118 + i * 21.6, s = x < 0 ? 'L' : 'R'; o[s].x = 1; o[s === 'L' ? 'xl' : 'xr'].to = clamp(x - (s === 'L' ? -57 : 57), -60, 60); o.keys.push({ x, t: 0, c: ['#F6C445', '#F29BB0', '#8FD0CC'][i % 3] }); } },
  },
  xylo: {
    pose(o, a) { for (const s of ['L', 'R']) reach(a, s, (s === 'L' ? -44 + o.xl.x : 44 + o.xr.x), lerp(140, 154, o[s].x)); },
    draw(c, o, a) {
      spr(c, 'bnd/xylo', 0, 188); for (let i = 0; i < 8; i++) { const q = o.bars[i] || 0; spr(c, 'bnd/xb' + i, -112 + i * 32, 188 + Math.sin(q * 14) * q * 7, 1 + q * .10); }
    },
    over(c, o, a) { for (const s of ['L', 'R']) { const [x, y] = hand(a, s), d = s === 'L' ? -1 : 1, bx = o['b' + s] ?? d * 80; let q = Math.atan2(bx - x, -30); if (q * d < 0) q += d * TAU; spr(c, 'bnd/malR', x, y - 2, .8, lerp(d * .72, q, o[s].x)); } },
    hit(o, e) { const i = clamp(Math.round(((e.m?.[0] ?? 76) - 70) * 7 / 17), 0, 7), x = -112 + i * 32, s = i < 4 ? 'L' : 'R'; o.bars[i] = 1; o[s].x = 1; o['b' + s] = x; o[s === 'L' ? 'xl' : 'xr'].to = s === 'L' ? clamp(x + 36, -78, -24) + 44 : clamp(x - 36, 24, 78) - 44; },
  },
  acc: {
    pose(o, a) { const w = 44 + 24 * o.w.x; a.aL = .30; a.aR = -.30; a.liftL = a.liftR = 32; a.inL = -(w - 24); a.inR = w - 24; },
    draw(c, o) { const w = 40 + 24 * o.w.x, b = Math.sin(o.ph * Math.PI) * .06 * o.lv.x; c.save(); c.translate(0, 146); c.rotate(b); spr(c, 'bnd/accM', 0, 0, 1, 0, w * 2 / 100 + .04, 1); spr(c, 'bnd/accL', -w, 0, 1, -.05 * o.w.x); spr(c, 'bnd/accR', w, 0, 1, .05 * o.w.x); c.restore(); },
    hit(o, e) { o.w.to = o.w.to > .5 ? 0 : 1; o.w.v += o.w.to > .5 ? 3 : -3; },
  },
  trp: {
    pose(o, a) { const u = o.up.x; a.aL = -.72; a.liftL = lerp(14, 34, u); a.inL = 14; a.aR = -.62 - .25 * u; a.liftR = lerp(10, 36, u); a.inR = -14; a.mouth = null; },
    draw() { },
    over(c, o, a) { c.save(); c.translate(a.S.hx.x + 2, 50 + a.S.hy.x); c.rotate(.60 - .52 * o.up.x - o.L.x * .06); spr(c, 'bnd/trp', 4, 0, 1, 0, 1, 1 + o.L.x * .12); c.restore(); },
    hit(o) { o.L.x = 1; o.up.to = 1; o.up.t = .9; },
  },
  tamb: {
    pose(o, a) { a.aR = -1.95 - o.S.x * .16; a.liftR = 8 + o.L.x * 26; a.aL = lerp(.45, .88, o.lv.x) - o.L.x * .7; a.inL = 10 * o.lv.x; },
    draw(c, o, a) { const [x, y] = hand(a, 'R'); spr(c, 'bnd/tamb', x + 4, y - 32, .82, Math.sin(o.t * 46) * o.S.x * .22 - o.L.x * .35, 1 - o.L.x * .2, 1); },
    hit(o, e) { if (e.tag === 'H') o.L.x = 1; o.S.x = Math.max(o.S.x, e.v > .3 ? 1 : .45); },
  },
};

export default class {
  static files() { return [...NAMES, 'pnd/hand1', ...castFiles([...SEAT.map(s => s[1])])]; }
  static sounds() { return ['abass', 'aukul', 'axyl', 'aglo', 'atrp', 'aacc', 'piano', 'horn', ...'akick asnare ahat ahato acrash asurdo ataiko akatsu akane akanes atamb atambs aclap abrush swishD swishU pop2'.split(' ').map(n => 'fx_' + n), ...has([...Object.values(VO), 'dare', 'minna', 'yatta', 'sugoi'])]; }
  constructor() {
    lights(); this.fx = new Fx(); this.co = new Co(); this.idle = new Idle(5); this.t = 0; this.lv = new Level('band', [1, 1, 2, 3, 4]); this.buttons = [this.lv.button(0)];
    this.O = SEAT.map(([inst, who, row, x], i) => this.seat(inst, who, row, x, i)); this.cur = sp(0); this.cur.to = 0; this.bd = { k: 'pop', y: sp(0), old: null }; this.pads = KEYS.map(() => sp(0)); this.ear = sp(0); this.heads = [0, 1, 2, 3, 4].map(() => ({ y: sp(0), ph: rnd(1) })); this.glow = sp(0); this.star = null; this.starT = this.starV = this.solo = 0; this.focus = sp(0); this.bulbs = Array.from({ length: 8 }, () => sp(0));
    this.n = 0; this.rep = 0;   /* だれもさわらない時に、問題をいつまでも鳴らさない */ this.show = 0; this.g = new Groove(SONG.pop()); this.g.onHit = (id, e) => { const o = this.O.find(q => q.inst === id); if (o && !this.hide) { INST[id].hit(o, e); if (e.tag === 'mel' || Math.random() < .10) this.puff(o); } else if (o && this.hide) this.bump(o, e); };
    this.begin();
  }
  seat(inst, who, row, x, i) { const a = new Actor(who, { s: .45, front: true, noTail: inst === 'piano' }), o = { inst, who, row, x, i, a, on: -1, v0: 1, st: sp(0), lit: sp(0), lv: sp(0), t: 0, ph: 0, keys: [], bars: [], alt: 0, dim: 1, w: Object.assign(sp(0), { to: 0 }), up: Object.assign(sp(0), { to: 0, t: 0 }), xl: Object.assign(sp(0), { to: 0 }), xr: Object.assign(sp(0), { to: 0 }) }; for (const k of 'LRKHCS') o[k] = sp(0); a.prop = c => INST[o.inst].draw(c, o, a); return o; }
  layout() {
    const F2 = this.F2 = V.h - 122 - V.bot * .6, D = clamp((F2 - V.top - 205) / 2, 128, 172); this.F = [F2 - 2 * D, F2 - D, F2]; const s = this.sc = clamp(D / 380, .38, .455);
    for (const o of this.O) { o.a.s = s; o.a.x = o.x; o.a.y = this.F[o.row] - 226 * s; }
    this.pad = KEYS.map((_, i) => [53 + i * 96, V.h - 84 - V.bot * .5]);
  }
  get calm() { return 12; }
  begin() {
    this.co.clear(); this.quiz = null; this.hide = 0; this.g.stop(); for (const o of this.O) o.on = -1; this.fever = this.rush = 0; this.bow = 0; this.star = null; this.autoAt = 0;
    this.co.run((function* () {
      this.cur.to = 0; yield .25;
      if (this.lv.n < 3) { this.cur.to = 1; fx('swishU', { v: .5 }); this.g.start(.35); if (this.lv.n === 1) this.join(this.O[0], 0, .7); } else yield* this.ask();
    }).bind(this)());
  }
  onLevel() { this.O.forEach((o, i) => { o.a.eyes = 'open'; }); this.begin(); }
  leave() { this.g.stop(); }
  near(x, y) { let b = null, d = 1e9; for (const o of this.O) { const q = Math.hypot((x - o.a.x) * .95, y - (o.a.y + 60 * o.a.s)); if (q < d) { d = q; b = o; } } return b; }
  /** その楽器を、いまの和音で、すぐに鳴らす */
  hitNow(o, v = 1) {
    const g = this.g, c = g.s.ch(((Math.max(0, g.pos()) % g.len) + g.len) % g.len), I = o.inst, N = (n, L, k, dt = 0, d) => L.forEach((m, i) => note(n, m, { v: k * v, t: i * dt, dur: d }));
    if (I === 'drum') { if (this.bd.k === 'matsuri') { fx('ataiko', { v: 1.5 * v }); fx('akatsu', { v: .6 * v }); } else { fx('akick', { v: 1.6 * v }); fx('asnare', { v: .8 * v }); fx('acrash', { v: .42 * v }); } }
    if (I === 'bass') N('abass', [root(c), root(c) + 12], .95, .09); if (I === 'uke') N('aukul', vo(c, 60, 4), .72, .022); if (I === 'piano') N('piano', vo(c, 60, 4), .42, .012); if (I === 'xylo') N('axyl', vo(c, 72, 4), .72, .05);
    if (I === 'acc') N('aacc', vo(c, 60, 3), .56, .01, .42); if (I === 'trp') N('atrp', vo(c, 67, 2), .72, .085, .24); if (I === 'tamb') { fx('atamb', { v: 1.2 * v }); fx('atambs', { v: .5 * v, t: .12 }); }
    INST[I].hit(o, { n: I === 'drum' ? 'fx:acrash' : '', m: vo(c, 72, 3), v: 1, tag: I === 'tamb' ? 'H' : 'R' }); if (I === 'drum') { o.K.x = 1; o.L.x = 1; }
    o.a.hop(1.2); o.lit.v += 6; o.st.v += 5 * v; for (const q of this.O) if (q !== o) { q.a.look = { x: o.a.x, y: o.a.y }; q.lk = .9; } this.fx.ring(o.a.x, o.a.y + 40 * o.a.s, 78, COL[I], { life: .55, w: 6 }); for (let i = 0; i < 4; i++) this.puff(o);
  }
  puff(o) { if (this.fx.p.length > 60) return; const a = o.a, d = Math.random() < .5 ? -1 : 1, x = a.x + d * (100 * a.s + rnd(2, 10)); /* 顔にかぶらないよう、となりとの すき間から のぼらせる */ this.fx.add({ k: 'f', n: pick(NOTE), x: clamp(x, 20, W - 20), y: a.y + rnd(-30, 60) * a.s, vx: d * rnd(0, 8), vy: rnd(-78, -50), f: rnd(TAU), life: 1.5, step: (p, dt) => { p.x += (p.vx + Math.sin(p.t * 5 + p.f) * 16) * dt; p.y += p.vy * dt; }, draw: (g, p, q) => spr(g, p.n, p.x, p.y, .9 * ease.back(clamp(p.t * 6)), Math.sin(p.t * 5 + p.f) * .25, 1, 1, clamp((1 - q) * 3)) }); }
  join(o, pat, v = 1) { o.on = pat; o.v0 = v; this.g.part(o.inst, pat); this.remix(); }
  /** 「自分の番」。ライトが集まり、体が大きくなり、音も前に出る。ほかの動物は、そちらを見る */
  turn(o, v = 1, beats = 4) { this.star = o; this.starV = v; this.starT = beats * this.g.spb; this.bar = Math.floor(this.g.pos() / 4); for (const q of this.O) if (q !== o) { q.a.look = { x: o.a.x, y: o.a.y }; q.lk = this.starT; } else { q.a.look = null; q.lk = 0; } this.remix(); }
  remix() { const s = this.star; for (const q of this.O) { const p = this.g.on[q.inst]; if (p && q.on >= 0) p.v = q.v0 * (!s ? 1 : q === s ? 1 + .3 * this.starV : 1 - .16 * this.starV); } }
  quit(o) { o.on = -1; this.g.part(o.inst, -1); }
  down(f) {
    this.idle.touch(); this.n++; this.rep = 0; if (this.hint) this.hc = (this.hc || 0) + 1;
    if (!this.quiz) for (let i = 0; i < 4; i++) { const [x, y] = this.pad[i]; if (Math.hypot(f.x - x, f.y - y) < 40) return this.song(KEYS[i]); } else if (Math.hypot(f.x - W / 2, f.y - this.pad[0][1]) < 46) return this.again();
    const o = this.near(f.x, f.y); if (this.quiz) return this.answer(o);
    if (this.bow) { o.a.hop(.6); return; }
    this.cur.to = 1; if (this.g.t0 == null) this.g.start(.1); this.cue(o);
  }
  /** 1回鳴らして、曲に入る。だれもさわらない時は、自分たちで1ぴきずつ入ってくる（auto） */
  cue(o, auto) {
    this.hitNow(o, auto ? .8 : 1); const was = o.on; this.autoAt = this.g.pos() + 8;
    if (auto) this.join(o, 0); else if (this.lv.n === 1) { this.join(o, was < 0 ? 0 : 1); if (was >= 0 && !this.rush) this.call(this.O.filter(q => q.on < 0).sort((a, b) => Math.hypot(a.x - o.x, (a.row - o.row) * 150) - Math.hypot(b.x - o.x, (b.row - o.row) * 150)).slice(0, 1)); }   // ★1は、同じ動物をさわりつづけても、となりの動物がつられて入ってくる
    else if (was < 0) { this.join(o, 0); if (!talkLeft()) sayIf(VO[o.inst], { t: .25, v: .8 }); } else if (was === 0) this.join(o, 1); else { this.quit(o); o.a.squash(.2); }
    if (o.on >= 0) this.turn(o); else if (this.star === o) this.star = null; this.full();
  }
  /** 何びきか そろうと、のこりの動物も、1拍に1ぴきずつ とびこんでくる。全員そろったら大合奏 */
  full() { const L = this.O.filter(q => q.on < 0); if (this.fever || this.bow || this.quiz || this.rush) return; if (!L.length) this.goFever(); else if (L.length <= (this.lv.n === 1 ? 4 : 3)) this.call(shuffle(L)); }
  call(L) {
    if (!L.length) return; this.rush = 1; this.co.run((function* () {
      for (const o of L) { const b = Math.ceil(this.g.pos() + .35), t = this.t + this.g.spb * 1.3; yield () => this.g.pos() >= b || this.t > t; if (o.on < 0) { this.hitNow(o, .75); this.join(o, 0); } } this.rush = 0; this.autoAt = this.g.pos() + 8; this.full();
    }).bind(this)());
  }
  /** 曲をかえる。背景の布が、上へ飛んで、新しい布がおりてくる */
  song(k, o = {}) {
    const i = KEYS.indexOf(k); this.pads[i].v += 5; this.heads[i].y.v -= 8; fx('pop2', { v: .5 }); if (!o.force && (k === this.bd.k || this.t < (this.bdT || 0))) { this.O.filter(q => q.on >= 0).forEach(q => q.a.hop(.7)); return; } this.bdT = this.t + .9;   // 何本もの指でさわっても、背景は1つずつかわる
    fx('swishD', { v: .6 }); this.bd = { k, old: this.bd.k, y: Object.assign(sp(1), { v: 0 }) }; const on = { ...this.g.on }; this.g.stop(); this.g.set(SONG[k]()); for (const id in on) on[id].from = 0; this.g.start(.55); this.autoAt = 7; this.fever = 0; if (!this.quiz && this.O.every(q => q.on >= 0)) this.goFever();
  }
  goFever() { this.fever = 1; this.endAt = 0; this.fx.rain(34); this.glow.v += 6; if (!talkLeft()) sayIf('minna', { t: .3 }); const at = this.g.pos(), M = this.g.s.M, end = Math.ceil((at + (this.lv.n === 1 ? 7 : 9) / this.g.spb) / M) * M; this.endAt = end; this.co.run((function* () { yield () => !this.fever || this.g.pos() >= end - .02; if (this.fever) yield* this.finale(); }).bind(this)()); }
  /** 1曲のおわり。ジャン！でそろって、おじぎ。客席から はくしゅ */
  *finale() {
    this.fever = 0; this.bow = 1; this.star = null; const c = this.g.s.ch(0); this.g.stop(); for (const o of this.O) { o.on = -1; this.hitNow(o, .62); } this.g.on = {}; this.fx.rain(24); this.O.forEach(o => this.fx.confetti(o.a.x, o.a.y, 4)); yield .9;
    for (let i = 0; i < 14; i++) fx('aclap', { v: rnd(.25, .5) * (1 - i / 20), t: i * .13 + rnd(.05), rate: rnd(.85, 1.2), pan: rnd(-1, 1) }); this.clap = 2.2; for (const o of this.O) { o.a.eyes = 'happy'; o.bowT = 1.1; } sayIf(pick(['sugoi', 'yatta']), { t: Math.max(.5, talkLeft() + .1), over: 1 }); yield 2.3; for (const o of this.O) o.a.eyes = 'open';
    this.bow = 0; if (app.breath()) return; this.show++; const next = KEYS[(KEYS.indexOf(this.bd.k) + 1) % 4]; if (this.show % 3 === 0) yield* this.swap(); this.song(next, { force: 1 }); this.autoAt = 4; if (this.lv.n === 1) this.join(this.O[0], 0, .7); if (this.idle.t > 130) this.g.stop();   // だれも見ていなければ、次の曲は さわるまで待つ
  }
  /** ときどき、動物が楽器をとりかえっこする */
  *swap() { this.cur.to = 0; fx('swishD', { v: .5 }); yield .75; const w = shuffle(this.O.map(o => o.who)); this.O.forEach((o, i) => { const n = this.seat(o.inst, w[i], o.row, o.x, i); Object.assign(o, { who: w[i], a: n.a }); o.a.prop = c => INST[o.inst].draw(c, o, o.a); }); this.layout(); yield .3; this.cur.to = 1; fx('swishU', { v: .5 }); yield .7; this.O.forEach(o => o.a.hop(.8)); }

  // ---- だれの音？
  bump(o, e) { if (e.v < .3) return; this.wave = this.wave || []; if (this.quiz?.hint && this.wave.length < 9) this.wave.push({ x: o.a.x, y: o.a.y + 60 * o.a.s, t: 0 }); this.beam = 1; if (Math.random() < .6) { const h = this.quiz?.hint, d = rnd(-1, 1); this.fx.add({ k: 'f', n: pick(NOTE), x: h ? o.a.x : W / 2 + d * 10, y: h ? o.a.y + 60 * o.a.s : this.F[1] + rnd(-70, 50), vx: d * (h ? 24 : 120), vy: rnd(-120, -80), f: rnd(TAU), life: 1.6, step: (p, dt) => { p.x += (p.vx + Math.sin(p.t * 5 + p.f) * 30) * dt; p.y += p.vy * dt; }, draw: (g, p, q) => spr(g, p.n, p.x, p.y, 1.5 * ease.back(clamp(p.t * 6)), Math.sin(p.t * 5 + p.f) * .25, 1, 1, clamp((1 - q) * 3)) }); } }
  *ask() {
    const n = this.lv.n, q = this.lv.q, k = n === 3 ? Math.min(3, 1 + (q >> 1)) : Math.min(5, 3 + (q >> 1)), m = n === 3 ? Math.min(8, 3 + q * 2) : 8, order = n === 4 && this.show % 2 === 1; this.show++;
    if (this.show % 4 === 0) yield* this.swap(); const cand = shuffle([...this.O]).slice(0, Math.max(m, k)), hid = cand.slice(0, k); if (this.last === hid[0].inst && k === 1) hid[0] = cand[1]; this.last = hid[0].inst;
    this.quiz = { cand: new Set(cand), hid, got: [], miss: 0, order, hint: q < 1, open: false }; this.cur.to = 0; this.g.stop(); this.g.on = {}; for (const o of this.O) o.on = -1; fx('swishD', { v: .5 }); yield .7;
    const s = KEYS[this.show % 3]; if (this.bd.k !== s) { this.bd = { k: s, old: null, y: sp(0) }; } this.g.set(SONG[s]()); yield () => !talkLeft(); if (this.show < 3) { sayIf('dare'); yield () => !talkLeft(); } yield* this.playHid(); yield* this.reveal();
  }
  /** 幕のうしろで、かくれている楽器だけが鳴る */
  *playHid() {
    const z = this.quiz; this.hide = 1; z.open = false; this.g.stop(); this.g.on = {}; const at = this.bd.k === 'samba' ? 32 : 0, n = z.order ? 4 * z.hid.length : 8; this.g.start(.2, at);
    if (z.order) for (let i = 0; i < z.hid.length; i++) { this.g.on[z.hid[i].inst] = { pat: 1, from: at + i * 4 }; } else for (const o of z.hid) this.g.on[o.inst] = { pat: 1, from: at };
    yield () => this.g.pos() >= at + n - .05; for (const o of z.hid) this.g.part(o.inst, -1, .01); yield .35; this.g.stop();
  }
  *reveal() { const z = this.quiz; this.hide = 0; this.cur.to = 1; fx('swishU', { v: .5 }); yield .55; z.open = true; this.idle.touch(); }
  again() { const z = this.quiz; if (!z?.open || z.end) return; z.open = false; this.co.run((function* () { this.cur.to = 0; fx('swishD', { v: .5 }); yield .6; yield* this.playHid(); yield* this.reveal(); }).bind(this)()); }
  answer(o) {
    const z = this.quiz; if (!z.open || z.end) { o.a.hop(.5); return; } const ok = this.right(o);
    if (z.got.includes(o)) { o.a.hop(.7); return; }
    this.hitNow(o, .9);
    if (ok) { z.got.push(o); this.fx.confetti(o.a.x, o.a.y, 14); if (this.g.t0 == null) this.g.start(.12, this.bd.k === 'samba' ? 32 : 0); this.join(o, 1); this.turn(o); sayIf(VO[o.inst], { t: .3 }); if (z.got.length === z.hid.length) { z.end = 1; this.co.run(this.won()); } }
    else { z.miss++; o.no = 1.1; o.a.eyes = 'shut'; if (z.miss >= 2) z.show = 1; }
  }
  /** いま さがしている動物か */
  right(o) { const z = this.quiz; return z.order ? z.hid[z.got.length] === o : z.hid.includes(o) && !z.got.includes(o); }
  *won() {
    const z = this.quiz; this.lv.win(!z.miss); if (z.miss > 1) this.lv.miss(); yield 1.4; yield () => !talkLeft(); for (const o of this.O) if (o.on < 0) this.join(o, 0); this.fever = 1; this.fx.rain(26); sayIf(pick(['yatta', 'sugoi']), { t: .2 }); const p = this.g.pos(); yield () => this.g.pos() > p + 12; this.fever = 0;
    this.g.stop(); this.g.on = {}; for (const o of this.O) { o.on = -1; this.hitNow(o, .55); o.bowT = 1; } yield 1.5; if (app.breath()) return; yield* this.ask();
  }

  update(dt) {
    this.t += dt; this.co.update(dt); this.fx.update(dt); this.g.update(); const p = this.g.pos(), beat = Math.max(0, p), run = p >= 0; spring(this.cur, this.cur.to, 1.5, .82, dt); spring(this.bd.y, 0, 1.7, .62, dt); spring(this.glow, this.fever ? 1 : 0, 2, .7, dt); spring(this.ear, this.quiz ? 1 : 0, 2.4, .55, dt);
    KEYS.forEach((k, i) => spring(this.pads[i], this.quiz ? -1.6 : this.bd.k === k ? 1 : 0, 2.8, .4, dt)); this.clap = Math.max(0, (this.clap || 0) - dt);
    for (const [i, h] of this.heads.entries()) { const j = run ? Math.abs(Math.sin((beat + (i % 2) * .5) * Math.PI)) : 0; spring(h.y, -j * (this.fever ? 15 : 5) - (this.clap ? Math.abs(Math.sin(this.t * 11 + i)) * 7 : 0), 5, .5, dt); }
    this.beam = Math.max(0, (this.beam || 0) - dt * 3.2); if (this.wave) this.wave = this.wave.filter(w => (w.t += dt) < .45);
    const N = this.O.filter(o => o.on >= 0), any = N.length > 0, free = run && !this.bow && !this.hide && (!this.quiz || this.quiz.end);
    if (this.star && ((this.starT -= dt) <= 0 || this.bow || this.hide || this.star.on < 0)) { this.star = null; this.remix(); } if (free && any && !this.star && Math.floor(p / 4) !== this.bar) this.turn(N[this.solo++ % N.length], .62);   // さわらない間は、1小節ごとに、鳴らしている動物へ番が回る
    spring(this.focus, this.star ? this.starV : 0, 2.6, .8, dt); const left = this.fever && this.endAt ? Math.ceil(this.endAt - p) : 9; this.bulbs.forEach((b, i) => spring(b, this.bow || i < Math.min(N.length, left) ? 1 : 0, 3.4, .35, dt));
    for (const [i, o] of this.O.entries()) {
      const a = o.a, on = o.on >= 0, star = o === this.star; spring(o.st, star ? this.starV : 0, 3, .42, dt); a.s = this.sc * (1 + .21 * o.st.x); a.y = this.F[o.row] - 226 * a.s + 5 * o.st.x; const b = o.on === 1, z = this.quiz; o.t += dt; o.ph = beat; o.hl = lerp(o.hl || 0, z?.miss && z.open && !z.end && this.right(o) ? .62 + .3 * Math.sin(this.t * 5) : 0, 1 - Math.exp(-dt * 7));   /* 1回まちがえたら、さがしている動物に、そっと光が当たる */
      spring(o.lv, on ? 1 : 0, 2.6, .6, dt); spring(o.lit, (on || this.bow ? 1 : z ? (z.open ? z.cand.has(o) ? .96 : .34 : .7) : any ? .6 : .9) * (star || !this.star || this.fever || on && this.starV < 1 ? 1 : 1 - .38 * this.starV), 3, .6, dt);
      for (const k of 'LRKHCS') o[k].x = Math.max(0, o[k].x - dt * (k === 'C' ? 1.1 : k === 'S' ? 6 : k === 'H' ? 5 : 7.5)); o.keys = o.keys.filter(k => (k.t += dt) < .3); for (let k = 0; k < 8; k++) if (o.bars[k]) o.bars[k] = Math.max(0, o.bars[k] - dt * 2.6);
      spring(o.w, o.w.to, 1.7, .75, dt); o.up.t -= dt; spring(o.up, o.up.t > 0 ? 1 : 0, 3.4, .5, dt); spring(o.xl, o.xl.to, 7, .75, dt); spring(o.xr, o.xr.to, 7, .75, dt);
      a.inL = a.inR = 0; INST[o.inst].pose(o, a); a.lean = on ? Math.sin(beat * Math.PI) * (b ? .13 : .07) : 0; a.hr = on ? Math.sin(beat * Math.PI + .6) * (b ? .12 : .06) : 0; a.sy = on ? 1 - Math.abs(Math.sin(beat * Math.PI)) * (b ? .045 : .025) : 1; if (!this.bow) a.eyes = o.no > 0 ? 'shut' : on ? (b || star ? 'happy' : 'open') : 'open'; if (star && run) { const k = Math.floor(beat); if (k !== o.sk) { o.sk = k; a.hop(.2 + .5 * this.starV); this.puff(o); } }
      if (b && run && !star) { const k = Math.floor(beat); if (k !== o.bk) { o.bk = k; if ((k + i) % 2 === 0) a.hop(.42); } } if (this.fever && run && !star) { const k = Math.floor(beat * 1); if (k !== o.fk) { o.fk = k; if ((k + o.row) % 2 === 0) a.hop(.5); } }
      if (o.lk > 0) { o.lk -= dt; if (o.lk <= 0) a.look = null; }
      if (o.no > 0) { o.no -= dt; a.hr = Math.sin(o.t * 15) * .13; a.aR = -1.2; a.aL = 1.2; if (o.no <= 0) a.eyes = 'open'; } if (o.bowT > 0) { o.bowT -= dt; a.hy = 26 * Math.sin(clamp(o.bowT / 1.1) * Math.PI); a.sy = 1 - .06 * Math.sin(clamp(o.bowT / 1.1) * Math.PI); } else a.hy = 0;
      if (z?.show && z.open && !z.end && this.right(o) && (this.t % 1.6) < dt) { a.hop(.6); INST[o.inst].hit(o, { n: '', m: [72], v: 1, tag: 'H' }); this.puff(o); }
      a.tint = o.lit.x < .97 ? `rgba(38,20,56,${(.46 * (1 - clamp(o.lit.x))).toFixed(3)})` : null; a.update(dt); if (!star && (!on || N.length > 4) && (i + (this.odd | 0)) % 2) a.dirty = false;   // 主役でない動物の手や顔は、1コマおきに作り直す（はずみと かたむきは毎コマ動く）
    }
    this.guide(dt, run, any, p);
    this.odd = 1 - (this.odd | 0); if (this.idle.update(dt) && this.quiz?.open && !this.quiz.end && this.idle.t > 7 && this.rep < 4) { this.rep++; this.idle.touch(); this.again(); }
  }
  /** お手本の指。おすと、その動物がほんとうに曲に入る。3回に1回は、下の丸い札をさして、舞台をかえてみせる */
  guide(dt, run, any, p) {
    if (!(!this.n && this.t > 1.9 || this.idle.t > 3) || this.fever || this.bow || this.quiz || this.rush) { this.hint = null; if (this.idle.t < 1) this.demo = 0; return; } if (run ? any && p < this.autoAt - 4 : this.g.t0 != null) { this.hint = null; return; }
    if (!this.hint) { const i = (KEYS.indexOf(this.bd.k) + 1) % 4, [x, y] = this.pad[i], L = this.O.filter(q => q.on < 0); this.hint = (this.hc || 0) % 3 === 2 ? { x, y, k: KEYS[i] } : { o: pick(L) }; this.hintT = 0; if (!this.hint.k && !this.hint.o) { this.hint = null; return; } }
    const h = this.hint; this.hintT += dt; if (run && (this.demo < 3 ? this.hintT > 1.2 && pressed(this.hintT, dt) : p >= this.autoAt)) { this.demo++; this.hc = (this.hc || 0) + 1; if (h.k) { this.song(h.k); this.autoAt = 6; } else this.cue(h.o, 1); this.hint = null; }
  }
  draw(g) {
    const F = this.F, b = this.bd, y0 = F[0] - 436, c = this.cur.x, night = b.k === 'night' ? 1 : 0;
    if (y0 > 0) { g.fillStyle = '#3A2036'; g.fillRect(0, 0, W, y0 + 2); } if (b.old && b.y.x > .02) spr(g, 'bnd/bd_' + b.old, 0, y0 - (1 - b.y.x) * 460); spr(g, 'bnd/bd_' + b.k, 0, y0 - clamp(b.y.x, -.02, 1) * 460 * (b.old ? 1 : 0));
    const beat = Math.max(0, this.g.pos());
    const lit = this.O.reduce((n, o) => n + clamp(o.lv.x), 0); if (this.glow.x > .02) for (let i = 0; i < 6; i++) { const q = this.t * .32 + i * 1.05, x = W / 2 + Math.sin(q) * 190, y = F[0] - 190 + Math.sin(q * 1.7 + i) * 90; this.spot(g, SPOT[i % 4], x, y, 58, .5 * clamp(this.glow.x)); }
    for (const o of this.O) o.li = Math.max(clamp(o.lv.x), this.quiz?.cand.size < 8 ? clamp((o.lit.x - .72) / .22) : 0) * (1 - .75 * clamp(this.focus.x) * (1 - clamp(o.st.x)));   // クイズでは、えらべる動物にだけ光を当てる
    if (V.h < 760) this.bulb(g, beat);   // 低い画面では、顔に重ならないよう、動物のうしろに下げる
    for (let r = 0; r < 3; r++) {
      for (const o of this.O) if (o.row === r && o.li > .03) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = o.li * (o.on === 1 ? .5 : this.quiz ? .42 : .3) * Math.min(1, 3 / Math.max(3, lit)); const top = r ? F[r - 1] - 8 : V.top + 30, h = F[r] - top - 20; g.translate(o.a.x, top); g.rotate((W / 2 - o.a.x) * .0005); g.drawImage(beam, -62, 0, 124, h); g.restore(); }
      for (const o of this.O) if (o.row === r && o.st.x + o.hl > .03) { const q = Math.max(clamp(o.st.x), o.hl), top = V.top + 20, h = F[r] - top - 14; g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = q * (r ? .36 : .85); g.translate(o.a.x, top); g.rotate((W / 2 - o.a.x) * .0004); g.drawImage(beam, -96, 0, 192, h); g.restore(); }
      spr(g, 'bnd/riser' + r, 0, F[r] - 26);
      for (const o of this.O) if (o.row === r && o.li > .03) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .40 * o.li; g.drawImage(pool, o.a.x - 70, F[r] - 20, 140, 44); g.restore(); }
      for (const o of this.O) if (o.row === r && o.st.x + o.hl > .03) { const q = Math.max(clamp(o.st.x), o.hl), w = 88 * (.7 + .3 * o.st.x); g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = q * .85; g.drawImage(floor, o.a.x - w, F[r] - 23, w * 2, 50); g.restore(); }
      for (const o of [...this.O].sort((a, b) => a.st.x - b.st.x)) if (o.row === r) { o.a.draw(g); const I = INST[o.inst]; if (I.over) { g.save(); onActor(g, o.a); I.over(g, o, o.a); g.restore(); } }
    }
    if (c > .5) this.fx.draw(g); this.curtain(g, c); this.front(g, beat); if (c <= .5) this.fx.draw(g);
    const z = this.quiz, L = z?.open && !z.end && this.idle.t > 3.5 ? this.O.filter(o => z.cand.has(o) && !z.got.includes(o)) : null, h = this.hint, o = L?.length ? L[Math.floor(this.t / 1.5) % L.length] : h?.o; if (o) pointer(g, o.a.x, o.a.y + 70 * o.a.s, L ? this.t : this.hintT); else if (h?.k) pointer(g, h.x, h.y + 4, this.hintT);
  }
  spot(g, c, x, y, r, a) { this.sp ||= {}; const b = this.sp[c] ||= (() => { const m = canvas(96, 96), q = m.getContext('2d'), h = q.createRadialGradient(48, 48, 0, 48, 48, 48); h.addColorStop(0, `rgba(${c},.8)`); h.addColorStop(.6, `rgba(${c},.55)`); h.addColorStop(1, `rgba(${c},0)`); q.fillStyle = h; q.fillRect(0, 0, 96, 96); return m; })(); g.save(); g.globalAlpha = a; g.drawImage(b, x - r, y - r, r * 2, r * 2); g.restore(); }
  curtain(g, c) {
    const y = this.F2 + 34 - 704, k = lerp(1.0, .135, ease.sine(clamp(c))) + (c > 1 ? (1 - c) * .2 : 0), sw = Math.sin(this.t * 1.3) * .006 + clamp(this.cur.v * .008, -.035, .035);
    for (const s of [0, 1]) { g.save(); if (s) { g.translate(W, 0); g.scale(-1, 1); } g.translate(-6 - 6 * clamp(c), y); g.transform(1, 0, Math.min(sw, .004), 1, 0, 0); g.scale(k * (1 + Math.max(0, sw - .004) * 2.4), 1); spr(g, 'bnd/cur', 0, 0); g.restore(); }
    if (c < .6) {   // ふちのくっきりした丸い照明が2つ、まくの上を動く。足し算の光なので、ひだが白っぽくならない
      const m = this.disc ||= (() => { const m = canvas(256, 256), q = m.getContext('2d'), h = q.createRadialGradient(128, 128, 0, 128, 128, 128); for (const [p, a] of [[0, .36], [.6, .32], [.86, .25], [.93, .1], [1, 0]]) h.addColorStop(p, `rgba(255,168,92,${a})`); q.fillStyle = h; q.fillRect(0, 0, 256, 256); return m; })(), b = this.beam || 0;
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp((.6 - c) * 3) * (.62 + .38 * b); for (const s of [-1, 1]) { const x = W / 2 + s * (44 + 38 * Math.sin(this.t * .9)), y = this.F[1] - 34 + Math.sin(this.t * .7 + s * 1.3) * 38, r = 112 + 7 * b; g.drawImage(m, x - r, y - r * 1.08, r * 2, r * 2.16); } g.restore();
    }
    if (c < .5 && this.wave) for (const w of this.wave) { const q = w.t / .45, R = 30 + 26 * q; g.save(); g.globalAlpha = (1 - q) * .5; const r = g.createRadialGradient(w.x - 8, w.y - 10, 2, w.x, w.y, R); r.addColorStop(0, 'rgba(255,190,160,.9)'); r.addColorStop(.6, 'rgba(255,150,130,.25)'); r.addColorStop(1, 'rgba(90,10,30,0)'); g.fillStyle = r; g.fillRect(w.x - R, w.y - R, R * 2, R * 2); g.restore(); }
  }
  /** 電球8つ = 動物8ひき。曲に入るたびに1つともり、全部ともると大合奏。終わりが近づくと、1拍に1つずつ消えて、ジャン！ */
  bulb(g, beat) {
    const top = V.top - 22, z = this.quiz, fy = x => top + 74 + 26 * (1 - ((x - W / 2) / (W / 2 + 8)) ** 2); g.strokeStyle = '#4A2A3A'; g.lineWidth = 1.6; g.beginPath(); for (let i = 0; i <= 16; i++) g.lineTo(i * W / 16, fy(i * W / 16)); g.stroke();
    for (let i = 0; i < 8; i++) { const x = 24 + i * 49.3, y = fy(x) + 13, n = 'bnd/bulb' + i % 4, b = this.bulbs[i], on = z && !z.end ? ((Math.floor(beat * 2) + i) % 4 === 0 ? 1 : .3) : clamp(b.x), s = 1.05 * (1 + clamp(b.v * .02, -.1, .3)), [x0, y0, w, h] = rect(n); g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .75 * on; g.drawImage(pool, x - 32, y - 30, 64, 64); g.restore(); g.save(); g.translate(x, y); g.scale(s, s); stamp(g, n + 'D', x0, y0, w, h, q => { spr(q, n, 0, 0); q.globalCompositeOperation = 'source-atop'; q.fillStyle = 'rgba(38,18,52,.66)'; q.fillRect(x0, y0, w, h); }); g.restore(); if (on > .02) spr(g, n, x, y, s, 0, 1, 1, on); }
  }
  front(g, beat) {
    const top = V.top - 22, z = this.quiz; spr(g, 'bnd/val', 0, top); if (V.h >= 760) this.bulb(g, beat);
    if (z) this.slots(g, z, top + 146);
    for (let i = 0; i < 4; i++) { const [x, y] = this.pad[i], q = this.pads[i].x, h = this.heads[i].y.x; if (q > -1.4) spr(g, 'bnd/pad_' + KEYS[i], x, y + h - q * 9, .92 + q * .10, Math.sin(this.t * 2 + i) * .04 + Math.sin(beat * Math.PI) * .05 * clamp(q)); }
    if (this.ear.x > .02) spr(g, 'bnd/pad_ear', W / 2, this.pad[0][1] + (1 - this.ear.x) * 130, 1.12, Math.sin(this.t * 2.4) * .06);
    for (let i = 0; i < 5; i++) { const x = 5 + i * 96, h = this.heads[i].y; spr(g, 'bnd/aud' + [0, 1, 2, 3, 0][i], x, V.h - 26 - V.bot * .35 + h.x, .98, Math.sin(this.t * 1.4 + i * 2) * .03 + h.v * .0006); }
  }
  /** さがす数だけの丸。見つけたら、その楽器の絵が入る */
  slots(g, z, y) { const n = z.hid.length, d = 54; for (let i = 0; i < n; i++) { const x = W / 2 + (i - (n - 1) / 2) * d, o = z.got[i]; dot(g, x + 1.5, y + 3, 26, '#1E1026', .3); dot(g, x, y, 25.5, '#F7D98C'); dot(g, x, y, 22.5, o ? '#FFFBF0' : '#5A3E66'); if (o) { const [nm, s, dy] = { drum: ['kick', .22, 0], bass: ['cbass', .11, 3], uke: ['uke', .24, 0], piano: ['piano', .12, 0], xylo: ['malR', .3, 11], acc: ['accM', .26, 0], trp: ['trp', .22, 0], tamb: ['tamb', .32, 0] }[o.inst]; spr(g, 'bnd/' + nm, x - (o.inst === 'trp' ? 16 : 0), y + dy, s); } else ink(g, z.order ? '123456'[i] : '?', x, y, 26, { w: .13, color: '#FBE6A8' }); } }
}
