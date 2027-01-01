// でんしゃと ことり。電線が五線になる。とまったことりを、電車が通りながら順に歌わせる。伴奏は、置かれた音から和音を選んで付ける
import { V, W, spr, rect, mip, time, clamp, lerp, ease, rnd, sp, spring, Co, pick, shuffle, TAU, canvas } from '../stage.js';
import { Actor, castFiles } from '../actors.js';
import { fx, note, say, now, talkLeft } from '../sound.js';
import { VOICE } from '../voices.js';
import { memo, remember } from '../store.js';
import { ink, card, stamp, paperText } from '../text.js';
import { app } from '../app.js';
import { Level } from '../level.js';
import { Fx, pointer, Idle, dot } from './common.js';
import { pressed } from './lib_a.js';

const has = l => l.filter(i => i in VOICE), sayIf = (id, o) => id in VOICE ? say(id, o) : 0;
const K = 'cdefgabhde', MIDI = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76], KANA = ['ド', 'レ', 'ミ', 'ファ', 'ソ', 'ラ', 'シ', 'ド', 'レ', 'ミ'], VO = ['do', 're', 'mi', 'fa', 'so', 'ra', 'shi', 'do2', 're', 'mi'], RGB = { c: '#E2483D', d: '#F08A3C', e: '#F6C445', f: '#5DA667', g: '#58B7D3', a: '#3D6FC4', b: '#8A63B5', h: '#F29BB0', z: '#F2C24A' }, DEEP = { c: '#D8402F', d: '#DD7422', e: '#C99512', f: '#3F8E50', g: '#2F9ABD', a: '#3463BE', b: '#7B52AA', h: '#E0708F' };
const GAP = 46, STEP = GAP / 2, N = 8, E4 = 500, RAIL = 730, PEN = [0, 1, 2, 4, 5, 7, 8, 9];
const TRI = { C: [0, 4, 7], F: [5, 9, 0], G: [7, 11, 2], Am: [9, 0, 4], Dm: [2, 5, 9], Em: [4, 7, 11] }, ROOT = { C: 48, F: 41, G: 43, Am: 45, Dm: 50, Em: 40 };
/** 昔からある歌（どれも作者の権利が切れている）。1行が8拍、- は のばす */
const TUNES = {
  kirakira: ['0 0 4 4 5 5 4 -|C C F C', '3 3 2 2 1 1 0 -|F C G C', '4 4 3 3 2 2 1 -|C G C G'], kaeru: ['0 1 2 3 2 1 0 -|C C G C', '2 3 4 5 4 3 2 -|C C G C'], chouchou: ['4 2 2 - 3 1 1 -|C C G G', '0 1 2 3 4 4 4 -|C C C C'], mary: ['2 1 0 1 2 2 2 -|C C C C', '1 1 1 - 2 4 4 -|G G C C'],
  joy: ['2 2 3 4 4 3 2 1|C C G G', '0 0 1 2 2 1 1 -|C C G G', '0 0 1 2 1 0 0 -|C C G C'], london: ['4 5 4 3 2 3 4 -|C C C C', '1 2 3 - 2 3 4 -|G G C C'], jingle: ['2 2 2 - 2 2 2 -|C C C C', '2 4 0 1 2 - - -|C C C C'], farm: ['7 7 7 4 5 5 4 -|C C F C', '9 9 8 8 7 - - -|C G C C'],
};
/** 手がおす場所の高さ。どこから始まっても、歌になる */
const MEL = [[4, 5, 7, 5, 4, 2, 1, 0], [0, 2, 4, 5, 7, 5, 4, 2], [2, 4, 5, 4, 2, 1, 0, 1], [7, 5, 4, 2, 4, 5, 7, 9], [2, 1, 0, 1, 2, 4, 5, 4]];
const SONG = { joy: 'yorokobi', london: 'london', jingle: 'jingle', farm: 'makiba' }, sid = k => 's_' + (SONG[k] || k);
const parse = s => { const [a, c] = s.split('|'), T = a.split(' '); return { n: T.map((v, i) => v === '-' || v === '.' ? null : { p: +v, d: 1 + [...Array(8)].findIndex((_, j) => T[i + 1 + j] !== '-') }), ch: c.split(' ') }; };
const TRAIN = ['steam', 'local', 'shin', 'freight'];

export default class {
  static files() { return ['bgE', 'bgN', 'fgE', 'fgN', ...[0, 1, 2].flatMap(i => ['w' + i + 'E', 'w' + i + 'N']), 'pole', 'swing', 'ft', 'clef', 'clefN', 'gho', 'nest', ...[...'cdefgabhz'].flatMap(k => ['b' + k, 'o' + k, 'v' + k]), 'steam', 'gold', 'wag', 'wagG', 'shin', 'shin2', 'yel', 'yel2', 'local', 'eloco', 'cont0', 'cont1', 'cont2', 'cont3', 'whD', 'whs', 'cross', 'poleN', 'sign', 'sm0', 'sm1'].map(n => 'sco/' + n).concat('pnd/hand1', castFiles(['rabbit', 'bear', 'panda'])); }
  static sounds() { return ['abird', 'abass', 'aukul', 'mbox', ...'achug aclack awhist ahorn awhoosh aflap akick asnare ahat atamb asurdo akane apon sparkle chirp0 chirp1 chirp2 pop2 swishU'.split(' ').map(n => 'fx_' + n), ...has(['yatta', 'sugoi', 'mou1kai', ...Object.keys(TUNES).map(sid), ...VO.map(k => 'dr_' + k)])]; }
  constructor() {
    this.fx = new Fx(); this.co = new Co(); this.idle = new Idle(5); this.t = 0; this.n = 0; this.lv = new Level('score', [1, 1, 2, 3, 4]); this.buttons = [this.lv.button(0)]; this.B = []; this.G = []; this.wire = Array.from({ length: 5 }, () => ({ x: 200, a: 0, t: 9 })); this.night = sp(0); this.tr = []; this.style = 0; this.bpm = 104; this.P = ['rabbit', 'bear', 'panda'].map(k => new Actor(k, { s: .2, contact: 0 })); this.kinds = []; this.signs = null; this.cards = null; this.S = {}; this.gt = 0; this.rd = 0; this.start(true);
  }
  get calm() { return 12; }
  layout() { this.oy = V.h - 880; }
  /** 1つめの列と、列の間。楽譜の時は、ト音記号の分だけ右へよせる */
  get cx() { return this.lv.n > 2 ? 100 : 66; } get cw() { return this.lv.n > 2 ? 37.4 : 40; }
  onLevel() { this.start(); }
  start(first) {
    this.co.clear(); for (const b of this.B) this.away(b, true); this.G = []; this.signs = this.cards = this.ask = this.want = this.got = this.pl = this.pf = null; this.lit = Array(10).fill(0); this.trying = 0; this.song = null; this.lap = -1; this.lapN = 0; this.full = 0; this.spb = 60 / (this.bpm = this.lv.n === 4 ? 92 : 104); this.t0 = now() + (first ? .5 : .3) + 3 * this.spb; this.next = -6; this.seen = -4; this.tr = []; this.chords = null; this.night.to = 0; this.style = 0; this.hold_ = 0; this.gold = this.fresh = this.all = 0; this.mel = MEL[Math.floor(rnd(MEL.length))]; this.sq = null;
    if (this.lv.n < 3) this.co.run(this.play1(first)); else this.co.run(this.lv.n === 3 ? this.puzzle() : this.read());
  }
  pos() { return (now() - this.t0) / this.spb; }
  X(c) { return this.cx + c * this.cw; } Y(p) { return E4 + this.oy - (p - 2) * STEP; } wireY(i, x) { const w = this.wire[i], s = (x - 22) / 349; return E4 + this.oy - i * GAP + 3 * (1 - (2 * s - 1) ** 2) * (s > 0 && s < 1 ? 1 : 0) + w.a * Math.exp(-(((x - w.x) / 70) ** 2)) * Math.cos(w.t * 26) * Math.exp(-w.t * 5); }
  // ---- ことり
  add(c, p, x, y, o = {}) {
    const b = { c, p, k: o.k || K[p], d: o.d || 1, x: x ?? this.X(c), y: y ?? this.Y(p), s: Object.assign(sp(.35), { v: 11 }), a: sp(0), h: sp(0), w: .5, t: rnd(9), st: 'in', q: 0, x0: x, y0: y, sing: 0, blink: rnd(1, 4), look: null, born: this.t }; b.x0 = b.x; b.y0 = b.y; this.B.push(b); if (!o.quiet) { this.voice(p, o.t || 0, .75, b.d); b.sing = .3; } for (const q of this.B) if (q !== b && q.st === 'sit') { q.look = b; q.lookT = rnd(.5, .9); q.h.v -= rnd(20, 60); } return b;
  }
  voice(p, t = 0, v = .8, d = 1) { note('abird', MIDI[p] + 12, { t, v, dur: Math.min(d * .9, 3.4) * this.spb }); }
  away(b, fast) { if (b.st === 'out') return; b.st = 'out'; b.q = 0; b.vx = rnd(60, 150) * (Math.random() < .25 ? -1 : 1); b.vy = rnd(-60, -150); b.w = 1; if (!fast) { fx('aflap', { v: .55 }); fx('chirp' + Math.floor(rnd(3)), { v: .3 }); } this.feathers(b.x, b.y, b.k, 3); }
  feathers(x, y, k, n) { for (let i = 0; i < n; i++) this.fx.add({ k: 'f', x: x + rnd(-10, 10), y: y + rnd(-10, 10), vx: rnd(-60, 60), vy: rnd(-90, 0), r: rnd(TAU), w: rnd(-3, 3), life: rnd(.9, 1.6), step: (p, dt) => { p.vx *= Math.exp(-dt * 2); p.vy += (34 - p.vy) * dt * 2.4; p.x += (p.vx + Math.sin(p.t * 6 + p.r) * 30) * dt; p.y += p.vy * dt; p.r += p.w * dt; }, draw: (g, p, q) => { g.save(); g.globalAlpha = clamp((1 - q) * 2.4); g.translate(p.x, p.y); g.rotate(p.r + Math.sin(p.t * 5) * .5); g.fillStyle = 'rgba(50,30,60,.2)'; g.beginPath(); g.ellipse(1.4, 2, 6, 2.4, 0, 0, TAU); g.fill(); g.fillStyle = RGB[k] || '#fff'; g.beginPath(); g.ellipse(0, 0, 6, 2.4, 0, 0, TAU); g.fill(); g.restore(); } }); }
  /** さわった小鳥。となりの列の鳥は、ほとんど真上をさわった時だけ（空いた列をさわったのに、となりがつかまらないように） */
  at(x, y) { let m = null, d = 27; for (const b of this.B) if (b.st !== 'out') { const q = Math.hypot(x - b.x, y - b.y); if (q < d && (Math.abs(x - b.x) <= this.cw / 2 || q < 13)) { d = q; m = b; } } return m; }
  /** 列と高さ。★1 で電線からはなれた所（海や草や空）をさわった時は、その列の、歌になる高さ（低い所ばかりさわっても、ドだけにならない） */
  snap(x, y) { const c = clamp(Math.round((x - this.cx) / this.cw), 0, N - 1), v = 2 + (E4 + this.oy - y) / STEP, q = clamp(v, 0, 9); return [c, this.lv.n > 1 ? Math.round(q) : v < -1.2 || v > 10.6 ? this.mel[c] : PEN.reduce((a, b) => Math.abs(b - q) < Math.abs(a - q) ? b : a)]; }
  land(b) { b.st = 'sit'; const S = this.S[b.c * 2 + b.p]; if (b.p < 2 && S) { S.a.v += rnd(.5, .9) * (Math.random() < .5 ? -1 : 1); b.a.x = b.a.v = 0; } const i = Math.round((b.p - 2) / 2 - (b.p % 2 ? .5 : 0)), w = this.wire[clamp(i, 0, 4)]; w.x = b.x; w.a = 5; w.t = 0; b.h.v += 60; b.a.v += rnd(-4, 4); }

  // ---- さわる
  down(f) {
    this.idle.touch(); this.n++; const y = f.y - this.oy; if (this.cards) return this.card(f); if (y > RAIL - 106 && y < RAIL + 26) { if (this.toot(f.x)) return; }
    if (this.lv.n > 2) return this.choose(f); if (y > RAIL + 24) { this.petals(f); if (this.lv.n === 2) return; }
    const b = this.at(f.x, f.y); if (b) { if (this.lv.n === 1) { f.lc = b.c; this.chirp(b); this.friend(b); } else { f.bird = b; b.st = 'drag'; b.ox = b.x - f.x; b.oy = b.y - f.y; b.from = [b.c, b.p]; b.w = 1; this.voice(b.p); b.sing = .3; } return; }
    const [c, p] = this.snap(f.x, f.y); f.lc = c; f.ly = f.y; this.put(c, p, f.x, this.lv.n === 1 ? Math.max(f.y, this.Y(10)) : clamp(f.y, this.Y(10), this.Y(-1)));
  }
  chirp(b, t = 0) { b.h.v -= 260; b.sing = .4 + t; this.voice(b.p, t); this.feathers(b.x, b.y, b.k, 2); }
  /** 鳴いた小鳥のところへ、なかまが1わ来る。同じ所ばかりさわる子も、全部うめられる */
  friend(b) { if (this.t - (this.ft || -9) < .3 || this.all || this.gold) return; const c = [...Array(N).keys()].filter(c => !this.B.some(q => q.c === c && q.st !== 'out')).sort((a, c) => Math.abs(a - b.c) - Math.abs(c - b.c))[0]; if (c === undefined) return; this.ft = this.t; const q = this.add(c, this.mel[c], c < 4 ? -30 : W + 30, this.Y(this.mel[c]) - rnd(60, 130), { quiet: 1 }); q.sing = .5; this.voice(q.p, .16, .7); fx('aflap', { v: .25 }); this.fresh++; this.chords = null; }
  put(c, p, x, y, t = 0) {
    const here = this.B.filter(q => q.c === c && q.st !== 'out'); for (const q of here) if (q.p === p) this.away(q); const L = here.filter(q => q.p !== p); if (this.lv.n === 1 ? L.length > 1 : L.some(q => Math.abs(q.p - p) < 2) || L.length > 1) this.away(L.sort((a, b) => Math.abs(a.p - p) - Math.abs(b.p - p))[0]); const b = this.add(c, p, x, y, { t }); this.feathers(x, y, b.k, 5); this.fx.ring(x, y, 30, '#FFFDF4'); fx('aflap', { v: .3 }); this.chords = null; this.fresh++; this.save(); return b;
  }
  /** ★1：ゆびでなぞると、通った列に1わずつとまって、じゅんに鳴く */
  trail(f) {
    const [c1] = this.snap(f.x, f.y), c0 = f.lc ?? c1 - 1; if (c1 === c0) return; this.idle.touch(); const s = Math.sign(c1 - c0), y0 = f.ly ?? f.y; let i = 0;
    for (let c = c0 + s; ; c += s) { const y = lerp(y0, f.y, Math.abs(c - c0) / Math.abs(c1 - c0)), p = this.snap(this.X(c), y)[1], b = this.B.find(b => b.c === c && b.st !== 'out' && Math.abs(b.p - p) < 2); if (b) this.chirp(b, i * .06); else { const n = this.put(c, p, lerp(this.X(c), f.x, .4), Math.max(y, this.Y(10)) - 8, i * .06); n.sing = .3 + i * .06; } i++; if (c === c1) break; } f.lc = c1; f.ly = f.y;
  }
  /** 花にさわると、花びらが舞う */
  petals(f) { const c = ['#F29BB0', '#FBF3E2', '#F6C445', '#E86A7C']; [0, 1].forEach(i => note('mbox', [72, 76, 79, 84][(Math.floor(f.x / 50) + i * 2) % 4], { v: .5, t: i * .07 })); fx('swishU', { v: .3 }); for (let i = 0; i < 12; i++) this.fx.add({ k: 'f', x: f.x + rnd(-30, 30), y: f.y + rnd(-10, 10), vx: rnd(-90, 90), vy: rnd(-260, -120), r: rnd(TAU), w: rnd(-4, 4), life: rnd(1.1, 1.9), step: (p, dt) => { p.vx *= Math.exp(-dt * 1.6); p.vy += (46 - p.vy) * dt * 2.2; p.x += (p.vx + Math.sin(p.t * 5 + p.r) * 34) * dt; p.y += p.vy * dt; p.r += p.w * dt; }, draw: (g, p, q) => { g.save(); g.globalAlpha = clamp((1 - q) * 2.4); g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, .55 + .45 * Math.sin(p.t * 6)); g.fillStyle = 'rgba(50,30,60,.2)'; g.beginPath(); g.ellipse(1.4, 2, 5, 3.6, 0, 0, TAU); g.fill(); g.fillStyle = c[i % 4]; g.beginPath(); g.ellipse(0, 0, 5, 3.6, 0, 0, TAU); g.fill(); g.restore(); } }); }
  move(f) { if (this.lv.n === 1) return this.trail(f); if (this.pf === f) this.idle.touch(); const b = f.bird; if (!b || b.st !== 'drag') return; this.idle.touch(); b.tx = f.x + b.ox * .4; b.ty = f.y - 14; const [c, p] = this.snap(b.tx, b.ty); if (p !== b.p || c !== b.c) { if (p !== b.p) { this.voice(p, 0, .6); b.sing = .25; b.k = K[p]; } b.p = p; b.c = c; } }
  up(f) { if (this.pf === f) { this.pf = null; return this.release(f); } const b = f.bird; if (!b || b.st !== 'drag') return; if (f.dist < 10 && this.t - b.born < 3) { b.st = 'in'; b.q = 0; b.x0 = b.x; b.y0 = b.y; b.h.v -= 200; return; } if (f.dist < 10) { this.away(b); this.save(); this.chords = null; return; } for (const q of this.B) if (q !== b && q.st !== 'out' && q.c === b.c && Math.abs(q.p - b.p) < 2) this.away(q); b.st = 'in'; b.q = 0; b.x0 = b.x; b.y0 = b.y; this.voice(b.p, .1); this.chords = null; this.fresh++; this.save(); }
  save() { if (this.lv.n === 2) remember('score', this.B.filter(b => b.st !== 'out').map(b => [b.c, b.p])); }
  /** 電車にさわると、汽笛 */
  toot(x) { for (const t of this.tr) { const fx0 = this.front(t); if (x < fx0 + 8 && x > fx0 - t.L) { fx(t.kind === 'steam' || t.kind === 'gold' ? 'awhist' : 'ahorn', { v: .8 }); t.hop.v -= 160; this.P.forEach(a => { a.hop(1); a.eyes = 'happy'; }); for (let i = 0; i < 5; i++) this.smoke(fx0 - 20 + rnd(-8, 8), RAIL + this.oy - 92, 1.3); return true; } } return false; }

  // ---- 伴奏
  harmony() {
    if (this.song) return this.song.ch; const m = Array(8).fill(null); for (const b of this.B) if (b.st !== 'out') (m[b.c] ||= []).push(MIDI[b.p] % 12); const names = Object.keys(TRI); let best = names.map(n => ({ v: n === 'C' ? .8 : n === 'Am' || n === 'F' ? .2 : -.6, path: [n] }));
    const fit = (n, i) => { let s = 0; for (const [k, w] of [[i * 2, 1.5], [i * 2 + 1, .8]]) for (const pc of m[k] || []) s += TRI[n].includes(pc) ? w * (pc === TRI[n][0] ? 1.15 : 1) : w * (TRI[n].some(q => (pc - q + 12) % 12 === 1) ? -1.5 : -.5); return s; }; best.forEach((b, i) => { b.v += fit(names[i], 0); });
    const go = (a, b) => a === b ? -.1 : (a + b).match(/^(CF|CG|GC|FG|FC|AmF|AmDm|DmG|CAm|EmAm|EmF|GAm|FDm)$/) ? .25 : -.5; for (let i = 1; i < 4; i++) best = names.map(n => { const c = best.map(b => ({ v: b.v + go(b.path[i - 1], n) + fit(n, i) + (i === 3 ? n === 'G' ? .35 : n === 'C' ? .3 : -.2 : 0), path: [...b.path, n] })); return c.reduce((a, b) => b.v > a.v ? b : a); }); return best.reduce((a, b) => b.v > a.v ? b : a).path;
  }
  /** 半拍ごとの伴奏。k は 8分音符の番号 */
  comp(k, t) {
    const s = ((k % 16) + 16) % 16, ch = (this.chords ||= this.harmony())[s >> 2], T = TRI[ch], r = ROOT[ch], on = this.B.filter(b => b.st !== 'out').length, half = s % 4, st = this.style, v = this.song || on > 2 ? 1 : .72, vo = lo => T.map(pc => { let m = pc; while (m < lo) m += 12; return m; }).sort((a, b) => a - b), kind = this.tr[this.tr.length - 1]?.kind;
    if (st === 3) { const A = vo(64), q = [0, 1, 2, 1][half]; note('mbox', A[q], { t, v: .42 * v }); if (half === 0) note('abass', r, { t, v: .5 * v, dur: this.spb * 1.8 }); return; }
    if (half === 0) note('abass', r, { t, v: .8 * v, dur: this.spb * .9 }); if (half === 2) note('abass', r + 7 > 55 ? r - 5 : r + 7, { t, v: .62 * v, dur: this.spb * .8 }); const U = vo(60);
    if (st === 0) { if (s % 2) U.forEach((m, i) => note('aukul', m, { t: t + i * .012, v: .36 * v })); else if (half === 0) note('aukul', U[0], { t, v: .3 * v }); if (s % 2 === 0) fx(kind === 'steam' || kind === 'gold' ? 'achug' : 'aclack', { t, v: half ? .2 : .3 }); else fx('ahat', { t, v: .1 }); }
    else if (st === 1) { if (s % 2) { U.forEach(m => note('aukul', m, { t, v: .34 * v })); fx('asnare', { t, v: .2 }); } else fx('akick', { t, v: .42 }); if (half === 3) fx('ahat', { t, v: .16 }); }
    else { if ([0, 3, 4, 6, 7, 10, 11, 14].includes(s)) U.forEach((m, i) => note('aukul', m, { t: t + i * .008, v: .34 * v })); fx('atamb', { t, v: s % 2 ? .12 : .2 }); if (s % 4 === 2) fx('asurdo', { t, v: .5 }); }
  }
  // ---- 電車
  newTrain(lap) {
    let kind = this.gold ? 'gold' : null; if (!kind) { if (!this.kinds.length) this.kinds = shuffle([...TRAIN]); kind = this.lapN > 2 && Math.random() < .09 ? 'yel' : this.kinds.shift(); } const L = { steam: 246, gold: 246, local: 128, shin: 286, yel: 286, freight: 230 }[kind], t = { kind, lap, L, hop: sp(0), c: shuffle([0, 1, 2, 3]) }; this.tr.push(t); if (this.tr.length > 2) this.tr.shift(); this.lapN++;
    if (lap >= 0 || this.lapN === 1) { fx(kind === 'steam' || kind === 'gold' ? 'awhist' : kind === 'shin' || kind === 'yel' ? 'awhoosh' : 'ahorn', { v: .42 }); } if (kind === 'yel' || kind === 'gold') { fx('sparkle', { v: .4 }); this.rare = this.t; }
  }
  front(t) { return this.cx + (this.pos() - t.lap * N) * this.cw; }
  smoke(x, y, s = 1) { this.fx.add({ k: 'f', n: 'sco/sm' + (Math.random() < .5 ? 0 : 1), x, y, vx: rnd(-26, -8), vy: rnd(-44, -30), r: rnd(TAU), life: 1.5, step: (p, dt) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy *= Math.exp(-dt * .9); }, draw: (g, p, q) => spr(g, p.n, p.x, p.y, s * (.4 + ease.out(q) * .95), p.r + p.t * .4, 1, 1, clamp((1 - q) * 1.5) * .85) }); }

  // ---- ★1・★2：じゆうに置く
  *play1(first) {
    if (this.lv.n === 2) for (const [c, p] of (memo.score || []).slice(0, 12)) { this.add(c, p, this.X(c) - 40, this.Y(p) - 90 - rnd(60), { quiet: 1 }); yield .06; } let l0 = 0;
    while (true) {
      yield () => this.all || this.lap - l0 >= 7;
      if (this.all) {
        // 全部うまった、その時に、電車が金になって空の色が変わる。半分より長く走ってから、みんなで飛ぶ
        yield .3; this.dusk(); this.golden(); const L = this.B.filter(b => b.st === 'sit').sort((a, b) => a.c - b.c); for (const b of L) { b.h.v -= 330; b.sing = .3; note('mbox', MIDI[b.p] + 24, { v: .5 }); this.sparkle(b); yield .07; }
        const end = Math.ceil((this.pos() + 3.4) / N) * N; yield () => this.pos() >= end - .1; this.gold = 0; this.lv.win(true); yield* this.flock(); this.all = this.fresh = 0; this.mel = MEL[(MEL.indexOf(this.mel) + 1) % MEL.length]; this.sq = null;
      } else this.dusk();
      l0 = this.lap; if (app.breath()) return;
    }
  }
  /** 夕方と夜が入れかわって、伴奏も変わる */
  dusk() { this.night.to = this.night.to ? 0 : 1; this.style = this.night.to ? 3 : (this.day = (this.day || 0) + 1) % 3; }
  golden() {
    this.gold = 1; const t = this.tr.at(-1), x = t ? this.front(t) : -99; fx('awhist', { v: .5 }); fx('sparkle', { v: .4 }); if (!t || x > W + t.L - 20) return; t.kind = 'gold'; t.L = 246; t.hop.v -= 240; this.rare = this.t;
    for (let i = 0; i < 26; i++) { const q = i / 26, a = rnd(-2.8, -.3); this.fx.add({ k: 'f', x: x - q * 246, y: RAIL + this.oy - rnd(6, 80), vx: Math.cos(a) * rnd(40, 130), vy: Math.sin(a) * rnd(60, 170), life: rnd(.7, 1.2), step: (p, dt) => { p.vy += 150 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }, draw: (g, p, k) => this.star(g, p.x, p.y, 8, p.t * 3, clamp((1 - k) * 2)) }); }
  }
  star(g, x, y, r, a, o) { g.save(); g.globalAlpha = o; g.translate(x, y); g.rotate(a); g.fillStyle = '#FFF3C4'; g.beginPath(); for (let j = 0; j < 8; j++) { const q = j % 2 ? r * .3 : r; g.lineTo(Math.cos(j * Math.PI / 4) * q, Math.sin(j * Math.PI / 4) * q); } g.fill(); g.restore(); }
  /** 全部うまったら、金の電車のあと、みんなで空をひとまわり */
  *flock() { fx('aflap', { v: .8 }); fx('awhoosh', { v: .3 }); const L = this.B.filter(b => b.st === 'sit'); L.forEach((b, i) => { b.st = 'fly'; b.q = -i * .07; b.x0 = b.x; b.y0 = b.y; b.go = this.lv.n !== 2; }); this.co.run(this.boom()); yield 3; if (this.lv.n !== 2) this.B.forEach(b => this.away(b, true)); }
  *boom() { for (let i = 0; i < 4; i++) { this.burst(rnd(70, 320), rnd(150, 290) + this.oy * .6, pick(Object.values(RGB))); yield rnd(.45, .7); } }
  burst(x, y, c) { fx('apon', { v: .5, rate: rnd(.7, .9) }); fx('sparkle', { v: .22, t: .08 }); const n = 22, k = [...Array(n)].map((_, i) => [i / n * TAU + rnd(-.05, .05), rnd(.85, 1.1)]); this.fx.add({ k: 'f', x, y, life: 1.5, step() { }, draw: (g, p, q) => { const r = 78 * ease.out(clamp(q * 1.7)), a = clamp((1 - q) * 1.8); g.save(); g.globalAlpha = a; for (const [th, m] of k) { const px = x + Math.cos(th) * r * m, py = y + Math.sin(th) * r * m + q * q * 34; g.fillStyle = c; g.beginPath(); g.arc(px, py, 4.6 * (1 - q * .5), 0, TAU); g.fill(); g.fillStyle = '#FFF6DA'; g.beginPath(); g.arc(px - 1, py - 1, 1.8 * (1 - q * .5), 0, TAU); g.fill(); const r2 = r * .55; g.fillStyle = '#FBE08A'; g.beginPath(); g.arc(x + Math.cos(th + .14) * r2 * m, y + Math.sin(th + .14) * r2 * m + q * q * 26, 2.8 * (1 - q * .5), 0, TAU); g.fill(); } g.restore(); } }); }

  // ---- ★3：歌の中の、いない1羽をさがす
  nextSong() { if (!this.bag?.length) this.bag = shuffle(Object.keys(TUNES)); let k = this.bag.shift(); if (k === this.lastK) { this.bag.push(k); k = this.bag.shift(); } this.lastK = k; return k; }
  *puzzle() {
    while (true) {
      const key = this.nextSong(), T = TUNES[key].map(parse), parts = this.lv.q < 2 ? 1 : 2; for (let j = 0; j < parts; j++) {
        const S = this.song = T[j % T.length], idx = S.n.map((v, i) => v ? i : -1).filter(i => i >= 0), miss = shuffle(idx.slice(1)).slice(0, this.lv.q < 1 ? 1 : this.lv.q < 4 ? 2 : 3).sort((a, b) => a - b); this.chords = null; for (const b of this.B) this.away(b, true); yield .3; for (const i of idx) if (!miss.includes(i)) { this.add(i, S.n[i].p, this.X(i) - 60, this.Y(S.n[i].p) - 120, { quiet: 1, d: S.n[i].d }); yield .07; } let bad = 0;
        // 丸が重なると、ねらえない。どの2つも、2段より近くしない
        for (const c of miss) { const p = S.n[c].p, lo = this.lv.q > 2 ? 2 : 3, near = [...Array(10).keys()].filter(q => Math.abs(q - p) >= lo && Math.abs(q - p) <= lo + 2), opt = shuffle([p, ...pick(near.flatMap(a => near.filter(b => b > a + 1).map(b => [a, b])))]); this.G = opt.map(q => ({ c, p: q, ok: q === p, s: sp(0), hint: 0, d: S.n[c].d })); fx('pop2', { v: .3 }); this.got = null; let k = 0; while (true) { yield () => this.got; const G = this.got; this.got = null; if (G.ok) { this.G = []; this.fx.confetti(this.X(c), this.Y(p), 14); fx('sparkle', { v: .4 }); break; } bad++; k++; this.lv.miss(); if (k > 1) this.G.forEach(q => { q.hint = q.ok ? 1 : 0; }); } }
        // 完成。つぎの電車が、はじめから終わりまで演奏する
        this.lv.win(!bad); this.style = this.night.to ? 3 : j ? 1 : 0; yield* this.show(key, j === parts - 1);
      } this.dusk(); if (app.breath()) return;
    }
  }
  *show(key, last) { this.gold = last; if (last && this.lv.n === 3) { yield .35; yield () => !talkLeft(); sayIf(sid(key), { v: .95 }); } const l = this.lap; yield () => this.lap > l; const m = this.lap; yield () => this.lap > m; if (last) { this.gold = 0; yield* this.flock(); } this.song = null; this.signs = null; this.chords = null; }
  choose(f) {
    if (this.lv.n === 4) { if (this.want) return this.grab(f); this.pf = f; f.d.pre = 1; } let m = null, d = 40; for (const q of this.G) { const e = Math.hypot(f.x - this.X(q.c), (f.y - this.Y(q.p)) * 1.2); if (e < d) { d = e; m = q; } }
    if (!m) { const b = this.at(f.x, f.y); if (b) { b.h.v -= 220; b.sing = .4; this.voice(b.p); this.name(b); } return; } if (this.trying) return; const b = this.add(m.c, m.p, f.x, f.y, { d: m.d }); this.feathers(f.x, f.y, b.k, 5); this.name(b); this.trying = 1; m.off = 1; this.co.run(this.tryIt(m, b));
  }
  /** えらんだ音を、前後の音といっしょに鳴らして、耳でたしかめる */
  *tryIt(m, b) { yield .34; const at = c => this.B.find(q => q.c === c && q.st === 'sit' && q !== b), S = [at(m.c - 1) || at(m.c - 2), b, at(m.c + 1) || at(m.c + 2)].filter(Boolean); for (const q of S) { this.voice(q.p, 0, .9); q.sing = .3; q.h.v -= 200; yield .3; } if (!m.ok) { b.no = .6; fx('chirp1', { v: .4, rate: .8 }); yield .55; this.away(b); m.off = 0; } this.trying = 0; this.got = m; }
  name(b) { this.fx.kana(KANA[b.p], b.x + 6, b.y - 30, 24, RGB[K[b.p]], { life: .9 }); if (this.lv.n === 4) this.solfa(b.p); }
  /** ドレミの名前。つづけてさわったら、前のドレミは止めて、すぐに言う。「つぎで、おしまい」など、ほかの声は止めない */
  solfa(p) { const l = talkLeft(); if (l && Math.abs(now() + l - (this.drT || 0)) > .05) return; sayIf('dr_' + VO[p], { v: .95 }); this.drT = now() + talkLeft(); }

  // ---- ★4：かんばんの ドレミを読んで、五線に置く／ことりの名前を当てる
  *read() {
    while (true) {
      const key = this.nextSong(), T = TUNES[key].map(parse), S = this.song = T[0], idx = S.n.map((v, i) => v ? i : -1).filter(i => i >= 0), rev = this.mode = !this.mode; this.chords = null; this.col = this.rd++ < 2; for (const b of this.B) this.away(b, true); let bad = 0; this.hold_ = 1; const n = clamp(3 + this.lv.q, 3, idx.length), ask = shuffle([...idx]).slice(0, n).sort((a, b) => a - b); yield .3;
      this.signs = idx.map(i => ({ c: i, p: S.n[i].p, q: rev && ask.includes(i), ok: !ask.includes(i), s: sp(0) })); for (const i of idx) if (rev || !ask.includes(i)) { this.add(i, S.n[i].p, this.X(i) - 60, this.Y(S.n[i].p) - 120, { quiet: 1, d: S.n[i].d }); yield .06; }
      for (const c of ask) {
        const s = this.signs.find(q => q.c === c), p = S.n[c].p; s.now = 1; let k = 0; if (rev) { const names = shuffle([p % 7, ...shuffle([0, 1, 2, 3, 4, 5, 6].filter(q => q !== p % 7)).slice(0, 2)]); this.cards = names.map((q, i) => ({ q, i, s: sp(0) })); this.ask = this.B.find(b => b.c === c && b.st !== 'out'); this.askT = 0; while (true) { this.got = null; yield () => { if (!this.got && this.t > this.askT) { const b = this.ask, r = this.askN = this.idle.t < 3 ? 0 : (this.askN || 0) + 1; this.askT = this.t + (r < 3 ? 2.6 : Math.min(45, 6 * 1.8 ** (r - 3))); /* だれもさわらない時は、だんだん間をあける */ this.voice(p); b.sing = .4; b.h.v -= 330; } return this.got; }; if (this.got.q === p % 7) break; bad++; k++; this.col = true; this.lv.miss(); this.got.off = 1; this.askT = this.t + 1.1; } s.q = 0; this.cards = null; this.ask = null; }
        else { this.want = { c, p, d: S.n[c].d, k: 0 }; while (true) { this.got = null; yield () => this.got; if (this.got.ok) break; bad++; k++; this.want.k = k; this.col = true; this.lv.miss(); if (k > 1) this.G = [{ c, p, ok: 1, s: sp(0), hint: 1, d: 1 }]; } this.G = []; this.want = null; }
        s.ok = 1; s.now = 0; s.s.v += 9; this.fx.confetti(this.X(c), this.Y(p), 10); fx('sparkle', { v: .35 }); yield .25;
      }
      this.lv.win(!bad); if (bad) this.rd = Math.min(this.rd, 1); yield .2; yield () => !talkLeft(); sayIf(sid(key), { v: .95 }); yield .5; this.hold_ = 0; this.t0 = now() + 3 * this.spb; this.lap = -1; this.next = -6; this.seen = -4; this.tr = []; this.gold = 0; yield () => this.lap >= 0; yield* this.show(key, true); this.dusk(); if (app.breath()) return;
    }
  }
  /** 五線の何段目か（ド が 0） */
  row(y) { return 2 + (E4 + this.oy - y) / STEP; }
  /** 1段は 4ミリもない。ゆびを おいている間は、うすい鳥と 光る線が ついてくるだけ。上下に すべらせて直せて、はなした時に決まる */
  grab(f) {
    const o = this.pl?.f, X = this.X(this.want.c); if (o && time() - o.last < 1.5 && Math.abs(o.x - X) < Math.abs(f.x - X) + 30) return; this.pf = f;   // 鳥を持っている間は、べつの指に とられない。電話を持つ親指が 置いたままの時は、あとの指に わたす
    const s = this.signs.find(s => Math.hypot(f.x - this.X(s.c), f.y - RAIL - 46 - this.oy) < (s.now ? 32 : 19)); if (s) { s.s.v += 6; this.solfa(s.p); } else this.slide(0);
  }
  slide(dt) {
    const f = this.pf, w = this.want, v = f ? this.row(f.y) : 0, inn = v > -1.8 && v < 10.8; let h = this.pl; if (f && (h?.f === f || time() - f.last < 2)) this.idle.touch();
    if (f && w && !this.trying && v > -8 && v < 16 && (inn || time() - f.last < 2)) {   // 五線の外で休んでいる指（電話を持つ親指）は、鳥を持っていない
      const q = clamp(Math.round(v), 0, 9); if (h?.f !== f) { h = this.pl = this.pale(q, h); h.f = f; h.t0 = this.t; h.y0 = f.y; this.step(h, q, .42); } else if (q !== h.p && Math.abs(v - h.p) > .62) this.step(h, q, .32);   // 段のさかい目で、行ったり来たりしないように
      h.in = inn;
    } else if (h?.f) h.f = null; const m = !h?.f && this.ghost && w && !this.trying ? this.palm(this.gt) : null; if (m?.[3]) { const q = clamp(Math.round(this.row(m[0])), 0, 9), v = this.gt < 5 ? .2 : 0; if (!h) { h = this.pl = this.pale(q, h); this.step(h, q, v); this.fx.ring(this.X(w.c), m[0], 34, '#FFFDF4'); } else if (q !== h.p) this.step(h, q, v); h.demo = this.t; h.in = true; }
    if (!h) { if (this.lit) this.lit = this.lit.map(a => a * Math.exp(-dt * 12)); return; }
    if (h.wait > 0) h.wait -= dt; const on = w && !h.gone && !this.trying && (h.f || h.wait > 0 || this.t - (h.demo ?? -9) < .05), b = h.b; spring(h.a, on ? 1 : 0, 4.4, .6, dt); spring(b.h, 0, 3.2, .4, dt); b.t += dt; b.x = this.X(h.c); b.y = lerp(b.y, this.Y(h.p), 1 - Math.exp(-dt * 30)); b.s.x = clamp(h.a.x, 0, 1.2); b.sing = Math.max(0, b.sing - dt); b.blink -= dt; if (b.blink < -.12) b.blink = rnd(1.6, 5);
    if (!h.gone) h.z = lerp(h.z, h.f ? clamp((92 - Math.abs(h.f.x - b.x)) / 30) : 0, 1 - Math.exp(-dt * 16)); this.lit = this.lit.map((a, p) => lerp(a, on && p === h.p ? h.in ? 1 : .45 : 0, 1 - Math.exp(-dt * 16))); if (!on && h.a.x < .03) this.pl = null;
  }
  /** うすい鳥。色は、答えの札との色あわせに ならないように、1回まちがえるまでは白い紙のまま */
  pale(p, h) { this.lc = this.want.c; return { c: this.want.c, p, was: p, at: -9, in: true, z: 0, a: h?.a || sp(0), b: { c: this.want.c, p, k: 'z', d: 1, x: 0, y: h?.b.y ?? this.Y(p), s: sp(0), a: sp(0), h: sp(0), w: .4, t: rnd(9), st: 'in', sing: 0, blink: rnd(1, 4), born: this.t } }; }
  step(h, p, v) { if (p !== h.p) { h.was = h.p; h.at = this.t; } h.p = h.b.p = p; const k = this.want.k; h.b.pale = !k; h.b.k = k ? K[p] : 'z'; if (v) { this.voice(p, 0, v); h.b.sing = .25; } h.b.h.v -= 70; if (p > 1 && p % 2 === 0) { const w = this.wire[(p - 2) / 2]; w.x = this.X(h.c); w.a = 3; w.t = 0; } }
  release(f) {
    const h = this.pl, w = this.want; if (h?.f !== f) return; h.f = null; if (f.cancel || !w || !h.in) return;   // 五線の外で はなした時は、決めない
    const p = this.t - h.at < .09 && Math.abs(f.y - this.Y(h.was)) < STEP ? h.was : h.p;   // はなす時に ゆびの腹がずれて、となりの段に変わることがある
    if ((Math.abs(p - w.p) === 1 && this.t - h.t0 < .25 && f.dist < 12 || p !== w.p && f.d.pre && Math.abs(f.y - h.y0) < 12) && w.near !== p) { w.near = this.dp = p; h.wait = .8; this.idle.t = 9; return; } this.dp = undefined;   // さっとさわって 1段だけちがうのは、たぶん ゆびの太さのせい。問題が出る前から おいていた指を、そのまま はなしただけの時も、答えではない。まちがいに数えず、すべらせる手本を見せる（同じ所を もう一度さわったら、それが答え）
    h.gone = 1; this.placeAt(p);
  }
  placeAt(p) { const w = this.want, b = this.add(w.c, p, this.X(w.c), this.Y(p) - 12, { d: w.d }); b.s.x = .92; b.s.v = 5; this.feathers(b.x, b.y, b.k, 4); this.name(b); this.trying = 1; this.co.run((function* () { yield .5; if (p !== w.p) { b.no = .6; yield .55; this.away(b); } this.trying = 0; this.got = { ok: p === w.p }; }).bind(this)()); }
  card(f) { const m = this.cards.reduce((a, b) => Math.abs(f.x - this.cardX(b.i)) < Math.abs(f.x - this.cardX(a.i)) ? b : a); if (m.off) return; m.s.v += 8; this.voice(m.q, 0, .7); this.solfa(m.q); this.got = m; }
  cardX(i) { return W / 2 + (i - 1) * 104; }

  update(dt) {
    this.t += dt; const p = this.hold_ ? -9 : this.pos(), oy = this.oy; this.co.update(dt); this.fx.update(dt); spring(this.night, this.night.to || 0, .22, 1, dt);
    if (!this.hold_) {
      // 音は少し先まで予約し、絵は、鳴る時にあわせる
      while (this.next / 2 < p + .13 / this.spb) { const k = this.next++, t = Math.max(0, (k / 2 - p) * this.spb); if (k >= 0) { this.comp(k, t); if (k % 2 === 0) for (const b of this.B) if (b.c === (k / 2) % N && b.st !== 'out' && b.st !== 'drag' && b.st !== 'fly') { this.voice(b.p, t, this.style === 3 ? .7 : .95, b.d); if (this.tr.at(-1)?.kind === 'gold') note('mbox', MIDI[b.p] + 24, { t, v: .4 }); } } }
      const lap = Math.floor((p + 2.6) / N); if (lap !== this.lapT && p > -3) { this.lapT = lap; this.newTrain(lap); } const L2 = Math.floor(p / N); if (L2 !== this.lap && p >= 0) { this.lap = L2; }
      while (this.seen <= Math.floor(p)) { const c = ((this.seen % N) + N) % N; if (this.seen >= 0) for (const b of this.B) if (b.c === c && b.st === 'sit') { b.sing = Math.min(b.d * this.spb * .8, 1.6); b.h.v -= 210; if (b.p < 2 && this.S[b.c * 2 + b.p]) this.S[b.c * 2 + b.p].a.v += .5 * (this.S[b.c * 2 + b.p].a.v < 0 ? -1 : 1); else b.a.v += rnd(-3, 3); this.sparkle(b); } this.P.forEach((a, i) => { a.hop(.35); a.aL = this.seen % 2 ? 2.3 : 2.7; a.aR = this.seen % 2 ? 2.7 : 2.3; }); const t = this.tr.at(-1); if (t && (t.kind === 'steam' || t.kind === 'gold')) this.smoke(this.front(t) - 20, RAIL + oy - 90, .9); this.seen++; }
    }
    if (this.lv.n === 4) this.slide(dt); this.swings(dt); if (this.lv.n < 3 && !this.all && this.fresh > 2 && new Set(this.B.filter(b => b.st === 'sit').map(b => b.c)).size === N) this.all = 1;
    for (const b of this.B) {
      b.t += dt; b.q += dt; spring(b.s, 1, 3.6, .42, dt); spring(b.a, 0, 2.6, .25, dt); spring(b.h, 0, 3.2, .4, dt); b.sing = Math.max(0, b.sing - dt); b.lookT = Math.max(0, (b.lookT || 0) - dt); b.blink -= dt; if (b.blink < -.12) b.blink = rnd(1.6, 5); if (b.no > 0) b.no -= dt; const X = this.X(b.c), wi = clamp(Math.floor((b.p - 2) / 2), 0, 4), Y = this.Y(b.p) + this.wireY(wi, X) - (E4 + oy - wi * GAP);
      if (b.st === 'in') { const d = Math.hypot(X - b.x0, Y - b.y0), T = clamp(.1 + d / 420, .12, .7), q = clamp(b.q / T), e = ease.sine(q); b.x = lerp(b.x0, X, e); b.y = lerp(b.y0, Y, e) - Math.sin(q * Math.PI) * Math.min(26, 8 + d * .1); b.w = 1; if (q >= 1) this.land(b); } else if (b.st === 'sit') { b.w = Math.max(0, b.w - dt * 5); b.x = lerp(b.x, X, 1 - Math.exp(-dt * 14)); b.y = Y; } else if (b.st === 'drag') { b.x = lerp(b.x, b.tx ?? b.x, 1 - Math.exp(-dt * 24)); b.y = lerp(b.y, b.ty ?? b.y, 1 - Math.exp(-dt * 24)); }
      else if (b.st === 'out') { b.vy -= 150 * dt; b.vx *= 1 + dt * .5; b.x += b.vx * dt; b.y += b.vy * dt + Math.sin(b.t * 9) * .5; } else if (b.st === 'fly') { const q = clamp(b.q / 2.6), i = b.c / 7; if (b.go && q > .74) { this.away(b, true); b.vx = rnd(130, 230); b.vy = rnd(-60, -20); } else if (q >= 1) { b.st = 'in'; b.q = 0; b.x0 = b.x; b.y0 = b.y; } else if (q > 0) { const th = q * TAU + .3, cx = W / 2 + Math.sin(th) * 150, cy = 250 + oy * .7 - Math.sin(th * 2) * 60 + (i - .5) * 30, m = Math.min(1, q * 5, (1 - q) * 5); b.x = lerp(q < .5 ? b.x0 : X, cx, ease.sine(m)); b.y = lerp(q < .5 ? b.y0 : Y, cy, ease.sine(m)); b.w = 1; } }
    } this.B = this.B.filter(b => !(b.st === 'out' && (b.y < -40 || b.x < -50 || b.x > W + 50))); for (const w of this.wire) w.t += dt; for (const G of this.G) spring(G.s, 1, 3, .5, dt); this.signs?.forEach(s => spring(s.s, 1, 3, .45, dt)); this.cards?.forEach(s => spring(s.s, 1, 3, .5, dt)); for (const t of this.tr) spring(t.hop, 0, 3, .4, dt);
    if (this.tr.some(t => t.kind === 'steam' || t.kind === 'gold')) for (const a of this.P) a.update(dt); this.idle.update(dt);
    // お手本の指がおした所へ、ほんとうに小鳥がとまる（★2は、まだ何も置いていない時だけ）
    this.ghost = !this.all && (this.idle.t > [0, 2.8, 3, 5, 6][this.lv.n] || !this.n && this.t > 1.6); this.gt = this.ghost ? this.gt + dt : 0; if (!this.ghost) { this.demo = 0; if (this.sq) this.sq.k = -1; } else if (this.lv.n < 3 && this.demo < 3 && pressed(this.gt, dt) && (this.lv.n === 1 || !this.n)) { this.demo++; const [c, p] = this.spot(); if (c !== null) this.put(c, p, this.X(c), this.Y(p)); }
  }
  /** 下の線より低い音は、電線からさげた ぶらんこにとまる。縄は、鳥が来る時におりて、いなくなると上がる */
  swings(dt) {
    const on = (c, p) => { const k = c * 2 + p; (this.S[k] ||= { c, p, l: sp(0), a: sp(0) }).on = this.t; }; for (const b of this.B) if (b.p < 2 && b.st !== 'out' && b.st !== 'fly') on(b.c, b.p); for (const q of this.G) if (q.p < 2 && !q.off) on(q.c, q.p); if (this.pl?.p < 2) on(this.pl.c, this.pl.p);
    for (const k in this.S) { const s = this.S[k], up = this.t - s.on < .15; spring(s.l, up ? 1 : 0, 2.6, .5, dt); spring(s.a, Math.sin(this.t * 1.9 + s.c * 1.3) * .035, .85, .1, dt); if (!up && s.l.x < .03) delete this.S[k]; }
  }
  /** ゆれたぶんだけ、板と鳥をいっしょに動かす。縄の上のはしは、電線に結ばれたまま */
  hang(g, s, f) { const L = ((2 - s.p) * STEP + 24) * s.l.x, x = this.X(s.c), y = this.wireY(0, x), a = s.a.x, r = a * .4, bx = x - Math.sin(a) * L, by = y + Math.cos(a) * L; g.save(); g.translate(bx, by); g.rotate(r); g.translate(-x, -y - L); f(x, y + L); g.restore(); return [bx, by, r]; }
  sparkle(b) { for (let i = 0; i < 3; i++) { const a = rnd(-2.6, -.5); this.fx.add({ k: 'f', x: b.x, y: b.y - 8, vx: Math.cos(a) * rnd(40, 90), vy: Math.sin(a) * rnd(50, 100), life: .7, step: (p, dt) => { p.vy += 60 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }, draw: (g, p, q) => { g.save(); g.restore(); this.star(g, p.x, p.y, 6, p.t * 3, clamp((1 - q) * 2)); } }); } }

  bird(g, b) { const S = b.p < 2 && b.st === 'sit' && this.S[b.c * 2 + b.p]; if (S) this.hang(g, S, () => this.bird_(g, b)); else this.bird_(g, b); }
  bird_(g, b) {
    const spr_ = b.pale ? this.paper : spr, s = b.s.x * (this.lv.n > 2 ? .86 : 1), nod = b.no > 0 ? Math.sin(b.no * 30) * .28 : 0, fly = b.w > .3, r = b.a.x * .12 + nod + (b.st === 'out' ? -.25 : 0), y = b.y + b.h.x * .12, flip = b.st === 'out' && b.vx < 0 ? -1 : 1; if (b.d > 1 && !fly) this.scarf(g, b, b.x, y); g.save();
    // 線と線のあいだの音は、下の電線に立つ。線の上の音は、電線が体のうしろを通る（足は見えない）
    if (b.st === 'sit') { if (b.p % 2 || !b.p) spr_(g, 'sco/ft', b.x, b.y + 24 * (1 - s), 1, 0, s, s); } else { g.save(); g.translate(b.x, y); g.rotate(r * flip); g.scale(s * flip, s); spr_(g, 'sco/ft', fly ? -5 : 0, fly ? -5 : 1, 1, fly ? .7 + Math.sin(b.t * 17) * .12 : Math.sin(b.t * 9) * .14); g.restore(); }
    g.translate(b.x, y); g.rotate(r * flip); g.scale(s * flip, s * (1 + b.h.v * .0005)); spr_(g, 'sco/' + (b.sing > 0 ? 'o' : 'b') + b.k, 0, 0);
    // 目は、来る電車や、仲間を見る
    let lx = 1, ly = .3; const q = b.look && b.lookT > 0 ? b.look : null, tr = this.tr.at(-1); if (q) { lx = q.x - b.x; ly = q.y - b.y; } else if (tr) { lx = this.front(tr) - b.x; ly = 230; } const d = Math.hypot(lx, ly) || 1; g.fillStyle = '#33262A'; g.strokeStyle = '#33262A'; g.lineWidth = 1.8; g.lineCap = 'round'; if (b.sing > .05 || b.blink < 0) { g.fillStyle = RGB[b.k]; g.beginPath(); g.ellipse(10, -6.4, 5.6, 6, 0, 0, TAU); g.fill(); g.beginPath(); g.arc(10, -4.4, 3.6, Math.PI * 1.12, Math.PI * 1.88); g.stroke(); } else { g.beginPath(); g.arc(10 + lx / d * 1.7, -6.4 + ly / d * 1.8, 3.1, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(9 + lx / d * 1.7, -7.8 + ly / d * 1.8, 1.1, 0, TAU); g.fill(); }
    const w = fly ? Math.sin(b.t * 34) * .95 - .35 : b.sing > 0 ? Math.sin(b.t * 26) * .22 - .1 : 0; g.save(); g.translate(-1, 2); g.rotate(w > 0 ? w * .6 : -w * 1.3 * (fly ? 1 : .6)); if (fly) g.scale(1.12, w < 0 ? 1.15 : .8); spr_(g, 'sco/v' + b.k, 0, 0); g.restore(); g.restore();
  }
  /** 白い紙で作った、同じ形。影は、もとのまま */
  paper(g, n, x = 0, y = 0, s = 1, r = 0, sx = 1, sy = 1) { const [X, Y, w, h] = rect(n); g.save(); g.translate(x, y); g.rotate(r); g.scale(s * sx, s * sy); stamp(g, n + 'W', X, Y, w, h, q => { const im = mip(n, 1); if (!im) return; const c = canvas(im.width, im.height), z = c.getContext('2d'); z.drawImage(im, 0, 0); z.globalCompositeOperation = 'destination-in'; for (let i = 0; i < 4; i++) z.drawImage(im, 0, 0); z.globalCompositeOperation = 'source-in'; z.fillStyle = '#FFFDF6'; z.fillRect(0, 0, c.width, c.height); q.drawImage(im, X, Y, w, h); q.globalAlpha = .8; q.drawImage(c, X, Y, w, h); }); g.restore(); }
  /** のばす音は、長いマフラーで見せる */
  scarf(g, b, x, y) { const L = this.cw * (b.d - 1) + 8, n = 10; for (const [o, c, w] of [[3, 'rgba(40,24,60,.22)', 7], [0, RGB[b.k], 7], [-1.6, 'rgba(255,255,255,.35)', 1.6]]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'butt'; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i <= n; i++) { const q = i / n; g[i ? 'lineTo' : 'moveTo'](x + 12 + q * L + (o > 0 ? 1.5 : 0), y + 11 + o + Math.sin(q * 5 - this.t * 5) * 3 * q); } g.stroke(); } }
  train(g, t) {
    const x = this.front(t), y = RAIL + this.oy; if (x < -20 || x - t.L > W + 20) return; const p = this.pos(), r = x / 13, sh = Math.abs(Math.sin(p * Math.PI)) * -1.2 + t.hop.x * .06, wh = (n, dx, rr) => spr(g, 'sco/' + n, x + dx, y - rr, 1, x / rr); g.save();
    if (t.kind === 'steam' || t.kind === 'gold') { const w = t.kind === 'gold' ? 'wagG' : 'wag'; for (let i = 0; i < 2; i++) { const wx = x - 112 - i * 68, a = this.P[i]; a.x = wx - 34; a.y = y - 60 + sh; a.draw(g); spr(g, 'sco/' + w, wx, y + sh * .6); wh('whs', -112 - i * 68 - 14, 7.4); wh('whs', -112 - i * 68 - 53, 7.4); } spr(g, 'sco/' + (t.kind === 'gold' ? 'gold' : 'steam'), x, y + sh); wh('whs', -16, 7.4); for (const dx of [-88, -60, -34]) wh('whD', dx, 13); g.strokeStyle = '#C9CCD8'; g.lineWidth = 3.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 88 + Math.cos(r) * 7, y - 13 + Math.sin(r) * 7); g.lineTo(x - 34 + Math.cos(r) * 7, y - 13 + Math.sin(r) * 7); g.stroke(); }
    else if (t.kind === 'shin' || t.kind === 'yel') { const n = t.kind === 'shin' ? 'shin' : 'yel'; spr(g, 'sco/' + n + '2', x - 177, y + sh * .4); spr(g, 'sco/' + n, x, y + sh * .4); for (const dx of [-40, -58, -140, -158, -200, -216, -254, -270]) wh('whs', dx, 7.4); }
    else if (t.kind === 'local') { spr(g, 'sco/local', x, y + sh); for (const dx of [-24, -44, -88, -108]) wh('whs', dx, 7.4); } else { spr(g, 'sco/cont' + t.c[1], x - 170, y + sh * .7); spr(g, 'sco/cont' + t.c[0], x - 107, y + sh * .7); spr(g, 'sco/eloco', x, y + sh); for (const dx of [-20, -38, -72, -90, -122, -156, -185, -219]) wh('whs', dx, 7.4); }
    g.restore();
  }
  beam(g) { this.bm ||= (() => { const c = canvas(120, 440), q = c.getContext('2d'); for (let i = 0; i < 60; i++) { const u = (i + .5) / 60 * 2 - 1, a = Math.exp(-u * u * 5); q.fillStyle = `rgba(255,240,190,${a * .5})`; q.fillRect(i * 2, 0, 2, 440); } q.globalCompositeOperation = 'destination-in'; const h = q.createLinearGradient(0, 0, 0, 440); h.addColorStop(0, 'rgba(0,0,0,0)'); h.addColorStop(.25, 'rgba(0,0,0,.7)'); h.addColorStop(.78, 'rgba(0,0,0,1)'); h.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = h; q.fillRect(0, 0, 120, 440); return c; })(); const t = this.tr.at(-1); if (!t || this.hold_) return; const x = this.front(t) - 4, p = this.pos() - t.lap * N; if (p < -2 || p > N + .6) return; g.save(); g.globalAlpha = clamp(Math.min(p + 2, N + .6 - p) * 1.4) * (.75 + .25 * (1 - (p - Math.floor(p)))); g.drawImage(this.bm, x - 24, 262 + this.oy, 48, 440); g.restore(); }
  draw(g) {
    const oy = this.oy, nq = clamp(this.night.x), two = (n, f) => { if (nq < .995) f('sco/' + n + 'E', 1); if (nq > .005) f('sco/' + n + 'N', nq); }; two('bg', (n, a) => spr(g, n, 0, oy, 1, 0, 1, 1, a)); for (let i = 0; i < 3; i++) two('w' + i, (n, a) => spr(g, n, Math.sin(this.t * (.5 - i * .07) + i * 2) * (5 + i * 2), 628 + i * 26 + oy + Math.sin(this.t * .8 + i) * 1.4, 1, 0, 1, 1, a));
    if (nq > .05) this.light(g, nq); this.beam(g); this.wires(g); two('fg', (n, a) => spr(g, n, 0, RAIL + oy, 1, 0, 1, 1, a)); spr(g, 'sco/cross', 366, RAIL + 60 + oy); const bl = !this.hold_ && this.tr.length, on = Math.floor(this.pos()) % 2; if (bl) this.glow(g, 366 + (on ? 10.4 : -10.4), RAIL + 60 - 49.6 + oy, 20, 'rgba(255,90,70,', 1); for (const t of this.tr) if (!this.hold_) this.train(g, t);
    if (this.want) this.column(g, this.want.c); if (!this.cards) this.signs?.forEach(s => this.board(g, s)); this.drawBirds(g); if (this.pl) this.held(g); this.fx.draw(g); if (this.cards) this.drawCards(g); this.hint(g);
  }
  /** 夜の灯台。光の帯が、ゆっくり回る */
  light(g, a) {
    this.lt ||= (() => { const c = canvas(260, 80), q = c.getContext('2d'), h = q.createLinearGradient(0, 0, 260, 0); h.addColorStop(0, 'rgba(255,240,180,.75)'); h.addColorStop(.4, 'rgba(255,240,180,.28)'); h.addColorStop(1, 'rgba(255,240,180,0)'); q.fillStyle = h; for (const [k, m] of [[1, .4], [.66, .4], [.33, .5]]) { q.globalAlpha = m; q.beginPath(); q.moveTo(0, 38); q.lineTo(260, 40 - 38 * k); q.lineTo(260, 40 + 38 * k); q.lineTo(0, 42); q.fill(); } return c; })();
    const x = 366, y = 533 + this.oy, u = Math.cos(this.t * .7), d = Math.sin(this.t * .7); for (const s of [1, -1]) { g.save(); g.globalAlpha = a * (.35 + .65 * Math.abs(u)) * (s * d > 0 ? 1 : .6); g.translate(x, y); g.scale(s * u, 1); g.drawImage(this.lt, 0, -40); g.restore(); } g.save(); g.translate(x, y); const k = 1 + Math.max(0, .3 - Math.abs(u)) * 2.6; g.scale(k, k); this.glow(g, 0, 0, 34, 'rgba(255,240,180,', a * .9); g.restore();
  }
  glow(g, x, y, r, c, a) { const k = c + r; this.gl ||= {}; const b = this.gl[k] ||= (() => { const m = canvas(r * 4, r * 4), q = m.getContext('2d'), h = q.createRadialGradient(r * 2, r * 2, 0, r * 2, r * 2, r * 2); h.addColorStop(0, c + '.95)'); h.addColorStop(.18, c + '.55)'); h.addColorStop(.5, c + '.16)'); h.addColorStop(1, c + '0)'); q.fillStyle = h; q.fillRect(0, 0, r * 4, r * 4); return m; })(); g.save(); g.globalAlpha = a; g.drawImage(b, x - r, y - r, r * 2, r * 2); g.restore(); }
  wires(g) {
    const nx = clamp(this.night.x), wc = `rgb(${lerp(74, 176, nx)},${lerp(63, 184, nx)},${lerp(92, 222, nx)})`;   // 夜は、月に照らされた明るい線
    const lit = this.lv.n === 4 && this.lit.some(a => a > .02); if (lit) this.rows(g, 1); for (let pass = 0; pass < 2; pass++) { g.strokeStyle = pass ? wc : 'rgba(50,30,70,.18)'; g.lineWidth = pass ? 2.2 : 2.6; for (let i = 0; i < 5; i++) { g.beginPath(); for (let x = -6; x <= W + 8; x += 12) g[x < 0 ? 'moveTo' : 'lineTo'](x + (pass ? 0 : 3), this.wireY(i, x) + (pass ? 0 : 5)); g.stroke(); } } if (lit) this.rows(g); const nq = clamp(this.night.x); for (const x of [20, W - 14]) { if (nq < .995) spr(g, 'sco/pole', x, E4 + this.oy); if (nq > .005) spr(g, 'sco/poleN', x, E4 + this.oy, 1, 0, 1, 1, nq); } if (this.lv.n > 2) { spr(g, 'sco/clef', 43, E4 - GAP + this.oy, .8); if (nq > .005) spr(g, 'sco/clefN', 43, E4 - GAP + this.oy, .8, 0, 1, 1, nq); }
    for (const k in this.S) { const s = this.S[k], x = this.X(s.c), z = this.lv.n > 2 ? .86 : 1, w = 19 * z, [bx, by, r] = this.hang(g, s, () => { }); for (let i = 0; i < 2; i++) { g.strokeStyle = i ? '#6E5A50' : 'rgba(50,30,70,.18)'; g.lineWidth = i ? 1.7 : 2; g.beginPath(); for (const d of [-w, w]) { g.moveTo(x + d + (i ? 0 : 3), this.wireY(0, x + d) + (i ? 0 : 4)); g.lineTo(bx + Math.cos(r) * d + (i ? 0 : 3), by + Math.sin(r) * d + (i ? 0 : 4)); } g.stroke(); } g.fillStyle = '#6E5A50'; for (const d of [-w, w]) { g.beginPath(); g.arc(x + d, this.wireY(0, x + d), 2.6, 0, TAU); g.fill(); } this.hang(g, s, (x, y) => spr(g, 'sco/swing', x, y, z)); }
  }
  drawBirds(g) { for (const q of this.G) if (!q.off) { const b = Math.sin(this.t * 4 + q.p) * 2; spr(g, 'sco/gho', this.X(q.c), this.Y(q.p) + b, clamp(q.s.x, 0, 1.3) * (q.hint ? 1.08 + Math.sin(this.t * 7) * .1 : 1), 0, 1, 1, q.hint ? 1 : .86); } if (this.ask) { const b = this.ask; this.glow(g, b.x, b.y - 2, 62, 'rgba(255,248,214,', 1); } if (this.ask) this.dim(g, q => { for (const b of this.B) if (b !== this.ask && b.st !== 'out') this.bird(q, b); }); for (const b of this.B) if (this.ask ? b === this.ask || b.st === 'out' : b.st !== 'drag') this.bird(g, b); if (this.ask) { const b = this.ask, y = b.y - 48 + b.h.x * .12 + Math.sin(this.t * 4) * 2; dot(g, b.x, y, 17, '#FFFDF6'); g.fillStyle = '#FBF8EF'; g.beginPath(); g.moveTo(b.x - 6, y + 14); g.quadraticCurveTo(b.x + 1, y + 18, b.x + 2, y + 25); g.quadraticCurveTo(b.x + 6, y + 19, b.x + 7, y + 13); g.fill(); ink(g, '?', b.x, y + 1, 24, { color: '#5A3E6E' }); } for (const b of this.B) if (b.st === 'drag') this.bird(g, b); }
  /** ほかの鳥は、空の色の紙をかぶせたように、遠くへ下げる（すかすと、うしろの山や足が見えてしまう） */
  dim(g, f) { const k = V.k, y = 200 + this.oy, w = Math.ceil(W * k), h = Math.ceil(420 * k), c = this.dm ||= canvas(w, h); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const q = c.getContext('2d'); q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, w, h); q.setTransform(k, 0, 0, k, 0, -y * k); f(q); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-atop'; q.fillStyle = this.night.x > .5 ? 'rgba(66,80,134,.62)' : 'rgba(247,212,186,.62)'; q.fillRect(0, 0, w, h); q.globalCompositeOperation = 'source-over'; g.drawImage(c, 0, y, w / k, h / k); }
  /** ゆびの高さの 線、または線と線の間（gap）を、はしから はしまで光らせる */
  rows(g, gap) {
    const X = this.X(this.lc), y0 = this.Y(0) + 24, m = lerp(1, .55, clamp(this.night.x)); g.save(); g.lineCap = 'round'; this.lit.forEach((a, p) => {
      if (a < .02 || !gap === !!(p % 2)) return; const i = (p - 2) >> 1, y = E4 + this.oy - i * GAP + 3; g.globalAlpha = a;
      if (gap) { const h = p > 1 ? GAP : 42, q = g.createLinearGradient(0, y - GAP, 0, y - GAP + h); for (const [k, v] of [[0, 0], [.2, .5], [.5, .95], [.8, .5], [1, 0]]) q.addColorStop(k, `rgba(255,246,196,${v * m})`); g.fillStyle = q; g.fillRect(0, y - GAP, W, h); }
      else for (const [w, c] of [[16, 'rgba(255,190,50,.34)'], [8, 'rgba(255,222,110,.75)'], [3.6, '#FFFCEA']]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); if (p) for (let x = -6; x <= W + 8; x += 12) g.lineTo(x, this.wireY(i, x)); else { g.moveTo(X - 24, y0); g.lineTo(X + 24, y0); } g.stroke(); }
    }); g.restore();
  }
  /** ゆびで おさえている鳥。ゆびの下は見えないので、少し上の まるい紙の窓に、同じ所を大きく写す */
  held(g) {
    const h = this.pl, b = h.b, q = clamp(h.a.x) * h.z, one = g => { g.save(); g.globalAlpha *= .9 * clamp(h.a.x * 1.6); const S = b.p < 2 && this.S[b.c * 2 + b.p]; if (S) this.hang(g, S, () => this.bird_(g, b)); else this.bird_(g, b); g.restore(); }; if (!h.gone) one(g); let nx = b.x + 8, ny = b.y - 34;
    if (q > .03) {
      const R = 47, k = 1.24, y = Math.max(V.top + R + 16, b.y - 104), x = clamp(b.x, R + 10, W - R - (y < V.top + 118 ? 62 : 10)), th = Math.atan2(b.y - 40 - y, b.x - x); g.save(); g.globalAlpha = clamp(q * 2); g.translate(b.x, b.y - 38); g.scale(q, q); g.translate(x - b.x, y - b.y + 38);
      stamp(g, 'sclens', -R - 12, -R - 12, R * 2 + 26, R * 2 + 28, q => card(q, -R, -R, R * 2, R * 2, R, '#FFFDF6', 8)); g.save(); g.rotate(th); g.fillStyle = '#F6F1E4'; g.beginPath(); g.moveTo(R - 4, -10); g.quadraticCurveTo(R + 3, -3, R + 14, 0); g.quadraticCurveTo(R + 3, 3, R - 4, 10); g.fill(); g.restore();
      g.beginPath(); g.arc(0, 0, R - 5, 0, TAU); g.clip(); g.save(); g.scale(k, k); g.translate(-b.x, -b.y - (b.p < 2 ? 8 : 0)); const nq = clamp(this.night.x); if (nq < .995) spr(g, 'sco/bgE', 0, this.oy); if (nq > .005) spr(g, 'sco/bgN', 0, this.oy, 1, 0, 1, 1, nq); this.wires(g); this.drawBirds(g); if (!h.gone) one(g); g.restore();
      g.strokeStyle = 'rgba(60,30,60,.3)'; g.lineWidth = 5; g.beginPath(); g.arc(1.6, 3, R - 3.4, 0, TAU); g.stroke(); g.restore(); nx = lerp(nx, x + R * .8, q); ny = lerp(ny, y - R * .72, q);
    }
    if (h.f && this.want?.k) paperText(g, KANA[h.p], nx, ny, 30, RGB[K[h.p]], { rim: .13, alpha: clamp(h.a.x) });   // 1回まちがえた後だけ、音の名前も出す
  }
  /** いま置く列を、上から光で照らす */
  column(g, c) { if (!this.bm) return; g.save(); g.globalAlpha = .7 + Math.sin(this.t * 4) * .2; g.drawImage(this.bm, this.X(c) - 30, 262 + this.oy, 60, 520); g.restore(); }
  board(g, s) { const x = this.X(s.c), y = RAIL + 52 + this.oy - (s.now ? 13 + Math.abs(Math.sin(this.t * 4)) * 6 : 0), k = s.s.x * (s.now ? 1.42 : 1); if (s.now) this.glow(g, x, y, 56, 'rgba(255,240,170,', 1); g.save(); g.globalAlpha = s.ok || s.now ? 1 : .6; g.translate(x, y); g.scale(k, k); spr(g, 'sco/sign', 0, 0); g.restore(); g.save(); g.translate(x, y - 2); g.scale(k, k); const t = s.q ? '?' : KANA[s.p]; ink(g, t, 0, 0, t.length > 1 ? 17 : 23, { w: .13, color: this.col || s.ok ? DEEP[K[s.p]] : '#4A3A5E' }); g.restore(); }
  drawCards(g) { const y = V.h - 58 - V.bot * .5; for (const c of this.cards) { const x = this.cardX(c.i), k = c.s.x, t = KANA[c.q]; g.save(); g.translate(x, y); g.scale(k, k); g.globalAlpha = c.off ? .4 : 1; spr(g, 'sco/sign', 0, 3, 2.1); ink(g, t, 0, -2, t.length > 1 ? 34 : 46, { w: .13, color: this.col ? DEEP[K[c.q]] : '#4A3A5E' }); g.restore(); } }
  /** ★4 の手本の手。[高さ, うき, こさ, おしているか]。おいて、上下に すべらせる。答えは教えないので、はなす所は見せずに、すべりながら消える。2回まちがえた後だけ、答えの段で はなす */
  palm(t) {
    const w = this.want, A = w.k > 1, p0 = A ? w.p + (w.p > 4 ? -3 : 3) : this.dp ?? 5, u = t % (A ? 3.5 : 5), e = (a, b) => ease.sine(clamp((u - a) / (b - a))), p = A ? lerp(p0, w.p, e(.7, 1.6)) : lerp(lerp(lerp(p0, 8, e(.7, 1.6)), 1, e(1.7, 3.2)), 5, e(3.3, 4.6)), up = 26 * (1 - ease.io(clamp(u / .4)) + (A ? ease.io(clamp((u - 2.1) / .35)) : 0));
    return [this.Y(p), up, clamp(u * 5) * (A ? 1 - clamp((u - 2.5) / .3) : 1 - clamp((u - 3.5) / .5)), u > .36 && u < (A ? 2.14 : 3.9)];
  }
  /** 手がさす所。まだ空いている列を、左から順に。★2 で全部うまったら、きれいに重なる音を足す。何もなければ電車 */
  spot() {
    const k = Math.floor(this.gt / 1.5); if (this.sq && this.sq.k === k) return this.sq.v; const up = this.B.filter(b => b.st !== 'out'), last = this.sq?.v[0] ?? -1, next = L => L.find(c => c > last) ?? L[0], free = [...Array(N).keys()].filter(c => !up.some(b => b.c === c)); let v = [null, 0];
    if (free.length) { const c = next(free); v = [c, this.mel[c]]; } else if (this.lv.n === 2) { const one = [...Array(N).keys()].filter(c => up.filter(b => b.c === c).length === 1); if (one.length) { const c = next(one), q = up.find(b => b.c === c).p, ch = TRI[(this.chords ||= this.harmony())[c >> 1]], fit = [2, -2, 3, -3, 4, 5, -4, -5].map(d => q + d).filter(p => p >= 0 && p <= 9); v = [c, fit.find(p => ch.includes(MIDI[p] % 12)) ?? fit[0]]; } }
    this.sq = { k, v }; return v;
  }
  hint(g) {
    if (!this.ghost) return; const t = this.gt, k = Math.floor(t / 1.5);
    if (this.lv.n < 3) { const [c, p] = this.spot(); if (c !== null) pointer(g, this.X(c), this.Y(p), t); else { const x = this.tr.length ? this.front(this.tr.at(-1)) - 60 : -99; if (x > 40 && x < W - 60) pointer(g, x, RAIL + this.oy - 50, t); } }
    else if (this.cards) pointer(g, this.cardX(k % 3), V.h - 60 - V.bot * .5, t);   // 3枚を順に指す（1枚だけだと、それが答えに見える）
    else if (this.G.length && !this.want) { const q = this.G[k % this.G.length]; pointer(g, this.X(q.c), this.Y(q.p), t); } else if (this.want && !this.trying) { const [y, up, a] = this.palm(t); if (a > 0) spr(g, 'pnd/hand1', this.X(this.want.c) + 15 + up * .5, y + 37 + up, .62 * (1 + up * .002), .1, 1, 1, a); }
  }
}
