// けいさん はなび。夜の川で、花火を上げる
//   ★1 空をさわると花火（長くさわると大きい） ★2 10までの たしざん ★3 20までの たしざん・ひきざん ★4 九九と、2けたの たしざん・ひきざん
import { V, W, spr, mip, rect, clamp, lerp, ease, rnd, sp, spring, Co, TAU, tween, pick, shuffle, canvas } from '../stage.js';
import { Actor, castFiles } from '../actors.js';
import { len, talkLeft, load as loadSnd } from '../sound.js';
import { strokes, stamp, card } from '../text.js';
import { set, memo, remember } from '../store.js';
import { app } from '../app.js';
import { Level } from '../level.js';
import { Fx, Idle, plate } from './common.js';
import { fx, note, speak, follow, talk, num, glyph, dyed, light, shine, point, sweep, Nudge, Bgm, step, Bag, ONE } from './lib_c.js';

const RED = '#FF6B57', GOLD = '#FFC44D', PALE = '#FFF0C0', GRN = '#86E88A', SKYB = '#69CCFF', VIO = '#B394FF', PNK = '#FF8CC6', ORG = '#FF9A4D', AQU = '#5FEFD6', COLS = [RED, GOLD, GRN, SKYB, VIO, PNK, ORG, AQU], G0 = 2.39996;
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
// ---- 花火の絵。色ごとに1回だけ作る
const cache = new Map(); const memoize = (k, f) => { let c = cache.get(k); if (!c) { c = f(); if (c) cache.set(k, c); } return c; };
const PROD = new Set(Array.from({ length: 81 }, (_, i) => (1 + i % 9) * (1 + (i / 9 | 0))));   // 九九の答え
const petal = (i, c) => memoize('p' + i + c, () => dyed('hnb/p' + i, [c, c], .8));
/** 球の上に、むらなく並べた点。平らな輪ではなく、丸い玉に見える */
const sph = (n, R, o) => { const a0 = rnd(TAU), tx = rnd(-.5, .5), tz = rnd(-.5, .5); return Array.from({ length: n }, (_, i) => { let z = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - z * z), x = Math.cos(i * G0 + a0) * r, y = Math.sin(i * G0 + a0) * r; [y, z] = [y * Math.cos(tx) - z * Math.sin(tx), y * Math.sin(tx) + z * Math.cos(tx)]; [x, z] = [x * Math.cos(tz) - z * Math.sin(tz), x * Math.sin(tz) + z * Math.cos(tz)]; return { x: x * R, y: y * R, z, k: 2.7, g: 20, L: rnd(1.75, 2.05), p: 1, s: 1, ...o }; }); };
const line = (pts, R, o) => pts.map(([x, y, c]) => ({ x: x * R, y: y * R, z: 0, k: 3.3, g: 9, L: rnd(2.3, 2.6), p: 1, s: .82, ...o, ...(c ? { c } : {}) }));
const loop = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * TAU, i));
const el = (n, x, y, rx, ry = rx, c, a0 = 0, a1 = TAU) => Array.from({ length: n }, (_, i) => { const a = a0 + (a1 - a0) * i / (a1 - a0 >= TAU ? n : n - 1); return [x + Math.cos(a) * rx, y + Math.sin(a) * ry, c]; });
/** 文字や数字の線の上に、同じ間かくで点を置く */
const OPS = { '+': [[[18, 50], [82, 50]], [[50, 18], [50, 82]]], '-': [[[18, 50], [82, 50]]], '×': [[[26, 26], [74, 74]], [[74, 26], [26, 74]]], '=': [[[18, 37], [82, 37]], [[18, 63], [82, 63]]], 1: [ONE] };
function trace(s, gap = 7, c) { const o = [], n = [...s].length; [...s].forEach((ch, i) => { for (const st of OPS[ch] || strokes(ch)) { let left = 0; for (let j = 1; j < st.length; j++) { const [ax, ay] = st[j - 1], [bx, by] = st[j], d = Math.hypot(bx - ax, by - ay); let q = left; while (q <= d) { o.push([(ax + (bx - ax) * q / (d || 1) - 50) / 50 + (i - (n - 1) / 2) * 1.36, (ay + (by - ay) * q / (d || 1) - 50) / 50, c]); q += gap; } left = q - d; } } }); return o; }
const HUE = [RED, SKYB, GRN, VIO], INKS = ['#D8432F', '#2B74B5', '#35864A', '#7A4FB0', '#4A3A44'];
/** なめらかな線の上に、n こ の点 */
const spl = (P, n, close) => { const N = P.length, m = close ? N : N - 1; return Array.from({ length: n }, (_, i) => { const u = i / (close ? n : n - 1) * m * .99999, j = Math.floor(u), t = u - j, q = k => P[close ? (k + N) % N : clamp(k, 0, N - 1)], [a, b, c, d] = [q(j - 1), q(j), q(j + 1), q(j + 2)]; return [0, 1].map(e => .5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t ** 3)); }); };
const two = c => pick(COLS.filter(d => d !== c));
/** 花火の種類。星の並びを返す。x, y は、ひらききった時の位置 */
const KIND = {
  kiku: (R, c) => [...sph(78, R, { T: .62, q: 3, p: 4, c, c2: two(c), h: .5, s: .92 }), ...sph(18, R * .4, { c: PALE, s: .6 })],
  botan: (R, c) => [...sph(70, R, { c, s: 1.05 }), ...sph(30, R * .58, { c: two(c), s: .9 }), ...sph(10, R * .24, { c: PALE, s: .8 })],
  yanagi: R => sph(44, R * .92, { T: .95, q: 3, p: 4, c: GOLD, c2: ORG, h: .6, k: 1.9, g: 50, L: 3.5, s: .8, tw: 11 }),
  yashi: (R, c) => loop(9, (a, i) => { const x = Math.cos(a + .2) * R, y = Math.sin(a + .2) * R - 12; return [{ x, y, z: 0, k: 1.9, g: 62, L: 2.9, T: 1.05, q: 6, p: 0, s: 1.25, c: GOLD, c2: ORG, h: .5 }, ...Array.from({ length: 5 }, (_, j) => ({ X: x * (.46 + j * .11), Y: y * (.46 + j * .11), x: rnd(-13, 13), y: rnd(-6, 10), z: 0, d: .34 + j * .1, k: 2, g: 58, L: 1.9, p: 1, s: .56, c: i % 2 ? c : PALE, tw: 9 }))]; }).flat(),
  senrin: (R, c) => { const a = sph(15, R * .92, { c: PALE, s: .5, L: .72, g: 8 }); return [...a, ...a.flatMap((b, i) => loop(9, t => ({ x: Math.cos(t + i) * R * .25, y: Math.sin(t + i) * R * .25, X: b.x * .85, Y: b.y * .85 + 2, z: 0, d: .6 + i * .035, k: 4, g: 14, L: 1.5, p: 1, s: .74, c: COLS[(i * 3) % 8] })))]; },
  kamuro: R => sph(92, R * 1.04, { T: .5, q: 2, p: 4, c: '#FFD98A', c2: PALE, h: .55, k: 2.1, g: 36, L: 3.3, s: .66, tw: 17 }),
  hachi: (R, c) => sph(17, R * .86, { c, T: .42, q: 7, p: 1, k: 1.7, g: 8, L: 2.6, s: .85, w: 12, wr: pick([-1, 1]) * rnd(8, 10) }).map((b, i) => ({ ...b, wp: i * 1.7, c: i % 3 ? c : PALE })),
  dosei: (R, c) => { const t = -.36, d = two(c); return [...sph(46, R * .56, { c, s: .95 }), ...loop(40, a => { const x = Math.cos(a) * R * 1.12, y = Math.sin(a) * R * .3; return { x: x * Math.cos(t) - y * Math.sin(t), y: x * Math.sin(t) + y * Math.cos(t), z: Math.sin(a), k: 2.9, g: 12, L: 2.2, p: 1, s: .84, c: d }; })]; },
  shin: (R, c) => { const d = two(c); return [...sph(56, R, { c, T: .2, p: 0, s: .84 }), ...sph(34, R * .68, { c: d, s: .86 }), ...sph(18, R * .36, { c: two(d), s: .86 })]; },
  uzu: (R, c) => loop(5, (a, i) => Array.from({ length: 19 }, (_, j) => { const r = (j + 1) / 19, t = a + r * 2.5; return { x: Math.cos(t) * R * r, y: Math.sin(t) * R * r, z: 0, d: r * .2, k: 2.9, g: 12, L: 2.4, p: 1, s: .42 + r * .55, c: [c, PALE][i % 2 * (j % 2)], tw: j % 4 ? 0 : 9 }; })).flat(),
  /** 紙の花が、ひらひら おりてくる */
  hana: (R, c) => sph(17, R * .95, { p: 3, k: 2.2, g: 30, L: 3.6, s: 1.5, w: 7, wr: 2.2, T: .1, q: 1 }).map((b, i) => ({ ...b, wp: i * 2.1, c: [c, PNK, PALE, GOLD][i % 4] })),
  sakura: R => { const f = (t, r) => { const u = t * 5 / TAU % 1, q = r * (.62 + .38 * Math.sin(Math.min(u, 1 - u) * 2 * Math.PI * .5) - (Math.abs(u - .5) < .05 ? .13 : 0)); return [Math.cos(t - TAU / 4 - TAU / 10) * q, Math.sin(t - TAU / 4 - TAU / 10) * q]; }; return [...line(loop(60, t => f(t, 1)), R, { c: PNK }), ...line(loop(30, t => f(t, .6)), R, { c: '#FFC9E4', s: .7 }), ...line(el(8, 0, 0, .16), R, { c: GOLD, s: .7 })]; },
  heart: (R, c) => { const f = (t, k) => [Math.sin(t) ** 3 * k, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16 * k]; return [...line(loop(46, t => f(t, 1)), R, { c: pick([RED, PNK]) }), ...line(loop(26, t => f(t, .58)), R, { c: '#FFD0DF', s: .72 })]; },
  hoshi: (R, c) => { const f = (i, n, k) => { const e = i / n * 10, j = Math.floor(e), v = q => { const a = q * TAU / 10 - TAU / 4, r = q % 2 ? .46 : 1; return [Math.cos(a) * r * k, Math.sin(a) * r * k]; }, a = v(j), b = v((j + 1) % 10); return [lerp(a[0], b[0], e - j), lerp(a[1], b[1], e - j)]; }; return [...line(loop(50, (_, i) => f(i, 50, 1.05)), R, { c: GOLD }), ...line(loop(20, (_, i) => f(i, 20, .5)), R, { c, s: .74 })]; },
  chou: (R, c) => { const d = two(c), M = (pts, n, o) => [-1, 1].flatMap(m => line(spl(pts, n, true).map(([x, y]) => [x * m, y]), R, o)); return [...M([[.07, -.06], [.24, -.62], [.7, -.96], [1.04, -.74], [.94, -.28], [.5, .0], [.08, .06]], 24, { c }), ...M([[.08, .1], [.5, .1], [.82, .34], [.72, .74], [.4, .84], [.14, .44]], 17, { c: d }), ...[-1, 1].flatMap(m => line([...el(7, .66 * m, -.56, .15, .17), ...el(5, .52 * m, .42, .1, .12)], R, { c: PALE, s: .6 })), ...line([[0, -.3], [0, -.16], [0, -.02], [0, .12], [0, .26], [0, .4]], R, { c: PALE, s: .95 }), ...[-1, 1].flatMap(m => line(spl([[.02 * m, -.36], [.1 * m, -.62], [.26 * m, -.82]], 5), R, { c: GOLD, s: .6 }))]; },
  nico: R => line([...el(36, 0, 0, 1, 1, GOLD), ...el(5, -.36, -.22, .08, .13, PALE), ...el(5, .36, -.22, .08, .13, PALE), ...el(11, 0, .06, .56, .5, RED, .3, 2.84)], R, {}),
  neko: R => line([...el(30, 0, .1, .86, .74, ORG, -.95, 4.09), [-.78, -.62, ORG], [-.72, -.82, ORG], [-.66, -.98, ORG], [-.5, -.86, ORG], [-.36, -.72, ORG], [.78, -.62, ORG], [.72, -.82, ORG], [.66, -.98, ORG], [.5, -.86, ORG], [.36, -.72, ORG], [-.18, -.63, ORG], [0, -.64, ORG], [.18, -.63, ORG], ...el(5, -.34, .02, .07, .12, PALE), ...el(5, .34, .02, .07, .12, PALE), [0, .24, PNK], [-.06, .19, PNK], [.06, .19, PNK], ...el(5, -.13, .32, .13, .12, PALE, .1, 3), ...el(5, .13, .32, .13, .12, PALE, .1, 3), ...[-1, 1].flatMap(s => [0, 1, 2].flatMap(j => [[s * .56, .2 + (j - 1) * .1, PALE], [s * .7, .2 + (j - 1) * .15, PALE]]))], R, { s: .74 }),
  usagi: R => line([...el(28, 0, .28, .66, .62, PNK, -1.1, 4.24), ...[-1, 1].flatMap(s => el(17, s * .3, -.62, .19, .46, PNK, 2.1 - (s > 0 ? .5 : 0), 2.1 - (s > 0 ? .5 : 0) + 5.4)), ...el(5, -.24, .18, .06, .1, PALE), ...el(5, .24, .18, .06, .1, PALE), [0, .34, RED], ...el(5, -.1, .4, .1, .1, PALE, .1, 3), ...el(5, .1, .4, .1, .1, PALE, .1, 3)], R * 1.06, { s: .74 }),
  kuma: R => line([...el(34, 0, .1, .82, .76, ORG), ...el(11, -.64, -.62, .27, .27, ORG, 2.2, 6.2), ...el(11, .64, -.62, .27, .27, ORG, 3.2, 7.2), ...el(5, -.3, -.04, .06, .1, PALE), ...el(5, .3, -.04, .06, .1, PALE), ...el(14, 0, .34, .3, .23, PALE), [0, .24, RED], [-.07, .22, RED], [.07, .22, RED]], R, { s: .74 }),
  sakana: (R, c) => line([...loop(40, t => [Math.cos(t) * .8 - .16, Math.sin(t) * .5]), ...[[.74, -.12], [.86, -.28], [1, -.44], [1.02, -.2], [.98, 0], [1.02, .2], [1, .44], [.86, .28], [.74, .12]], ...el(5, -.6, -.1, .06, .08, PALE), ...el(7, -.14, 0, .2, .3, PALE, -1.2, 1.2)], R, { c }),
  niji: R => [RED, ORG, GOLD, GRN, SKYB, VIO].flatMap((c, i) => line(el(30 - i * 2, 0, .4, 1.15 - i * .13, 1.15 - i * .13, c, Math.PI, TAU), R, { d: i * .05, s: .82 })),
  bunka: (R, c) => { const a = loop(14, t => ({ x: Math.cos(t) * R * .7, y: Math.sin(t) * R * .7, z: 0, k: 2.4, g: 12, L: .66, p: 1, T: .6, q: 4, s: 1, c: PALE })); return [...a, ...a.flatMap((b, i) => loop(4, t => ({ x: Math.cos(t + .78) * R * .34, y: Math.sin(t + .78) * R * .34, X: b.x * .79, Y: b.y * .79 + 1, z: 0, d: .58, k: 3, g: 20, L: 1.7, p: 4, T: .42, q: 3, s: .85, c: i % 2 ? c : GOLD, tw: 12 })))]; },
  ji: (R, c, s) => line(trace(s, 6.4, c), R * .92, { L: rnd(2.7, 2.9), s: .84 }),
  /** 式。数は、船の玉と同じ色 */
  shiki: (R, c, s) => { const ch = s.flatMap((v, i) => [...String(v)].map(k => [k, i])), w = ch.map(([k]) => OPS[k] ? 1.15 : k === '1' ? .72 : 1.3), all = w.reduce((a, b) => a + b, 0), r = Math.min(50, 344 / all); let x = -all / 2; const L = 3.1; return ch.flatMap(([k, i], j) => { const X = x + w[j] / 2; x += w[j]; return line(trace(k, 5.6 * 50 / r).map(([a, b]) => [a * (OPS[k] ? .62 : .92) + X, b * (OPS[k] ? .62 : .92)]), r, { c: OPS[k] ? PALE : i === 4 ? GOLD : i ? AQU : ORG, L, d: i === 4 ? .5 : 0, s: i === 4 ? .9 : .78, k: 5, g: 3 }); }); },
  mini: (R, c) => [...loop(11, a => ({ x: Math.cos(a) * R, y: Math.sin(a) * R, z: 0, k: 3.6, g: 14, L: 1.1, p: 0, T: .12, s: .74, c })), ...loop(5, a => ({ x: Math.cos(a) * R * .4, y: Math.sin(a) * R * .4, z: 0, k: 3.6, g: 14, L: .9, p: 1, s: .6, c: PALE }))],
  tane: (R, c) => loop(8, a => ({ x: Math.cos(a) * R, y: Math.sin(a) * R, z: 0, k: 4, g: 10, L: .55, p: 1, s: .5, c })),
};
const MAIN = ['kiku', 'botan', 'yanagi', 'yashi', 'senrin', 'kamuro', 'hachi', 'dosei', 'shin', 'uzu', 'sakura', 'heart', 'hoshi', 'chou', 'niji', 'bunka', 'hana'], RARE = ['nico', 'neko', 'usagi', 'kuma', 'sakana'], CRACK = { yanagi: 1, kamuro: 1, senrin: 1, bunka: 1 };
let who = [];
/** 数の声。100をこえる数は「ひゃく」と のこりに分けて、続けて言う */
const nv = v => v > 100 ? ['n_100', 'n_' + (v - 100)] : ['n_' + v], sayN = v => { const [a, b] = nv(v), d = speak(a); if (b) follow(b, 2); return d + (b ? len(b) : 0); };

export default class {
  static files() { who = shuffle(['rabbit', 'bear', 'cat', 'dog', 'panda', 'monkey', 'elephant', 'duck']).slice(0, 4); return [...['sky', 'town', 'river', 'w0', 'w1', 'bank', 'fune', 'maku', 'ika', 'yane0', 'yane1', 'mini0', 'mini1', 't0', 't1', 't2', 't3', 'cho0', 'cho1', 'cho2', 'cho3', 'dai', 'p0', 'p1', 'p2', 'p3', 'p4'].map(n => 'hnb/' + n), 'pnd/hand1', 'pnd/handD', ...castFiles(who)]; }
  static sounds() { const r = n => Array.from({ length: n }, (_, i) => i + 1); return ['mbox', 'mari', 'bell', 'harp', 'pad', 'fx_pop2', 'fx_sparkle', 'fx_splash', 'fx_plop', 'fx_boing', 'fx_tada', 'fx_swishU', 'fx_flip', 'fx_cboom', 'fx_cboom2', 'fx_crise', 'fx_ccrk', 'fx_stick', ...[...Array.from({ length: 21 }, (_, i) => 'n_' + i), ...[...PROD].filter(n => n > 20).map(n => 'n_' + n), ...r(9).map(n => 'dan_' + n), ...r(9).flatMap(a => r(9).map(b => 'kk_' + a + b)), 'tamaya', 'kagiya', 'tasu', 'hiku', 'kakeru', 'wa', 'ikutsu', 'yatta', 'sugoi', 'kirei'].filter(len)]; }
  constructor() {
    this.lv = new Level('hanabi', [1, 1, 2, 3, 4]); this.buttons = [this.lv.button(0)]; this.co = new Co(); this.act = new Co(); this.fx = new Fx(); this.fg = new Fx(); this.idle = new Idle(5); this.nud = new Nudge(); this.t = 0; this.n = 0; this.shows = 0; this.first = true; this.past = []; this.B = []; this.up1 = []; this.say2 = []; this.smoke = []; this.amb = [0, 0, 0]; this.lit = [0, 0, 0]; this.hits = 0; this.t0 = 0; this.pk = null; this.bag = new Bag(MAIN); this.rare = new Bag(RARE); this.touches = 0; this.got = []; this.lamps = []; this.boats = []; this.cho = []; this.stars = null; this.marks = []; this.eq = null; this.taker = null; this.balls = new Map();
    this.A = [new Actor(who[0], { s: .46 }), new Actor(who[1], { s: .46 })]; this.C = [new Actor(who[2], { s: .125 }), new Actor(who[3], { s: .125 })]; this.layout();
  }
  enter() { this.bgm = new Bgm('night', 84, .3); this.start(); }
  leave() { this.bgm?.stop(); for (const a of [...this.A, ...this.C]) if (a.c) a.c.width = 0; for (const c of cache.values()) c.width = 0; cache.clear(); }
  get calm() { return this.lv.n > 1 ? 15 : 6; }
  onLevel() { this.co.clear(); this.act.clear(); this.up1 = []; this.boats = []; this.cho = []; this.got = []; this.stars = null; this.chart = null; this.marks = []; this.eq = null; this.taker = null; this.fly = null; this.sums = null; this.pk = null; this.start(); }
  layout() { this.Hz = Math.round(V.h * .575 + (V.h < 740 ? 6 : 0)); this.by = this.Hz + Math.min(104, V.h * .125); this.ay = V.h - V.bot * .75 - 66; this.sky = [V.top + 74, this.Hz - 74]; this.my = this.by - 118; this.top = this.my - 34; this.dy = (this.by + 32 + this.ay - 46) / 2; this.soft?.forEach(c => c.width = 0); this.soft = null; }
  start() { this.idle.touch(); this.busy2 = this.fin = this.show2 = false; this.miss = 0; this.t0 = this.t; if (this.lv.n === 4 && memo.dan == null) this.openDan(); else if (this.lv.n > 1) this.co.run(this.ask()); }
  /** 1回に解く数。だんを決めた時は、3問ずつ 3回で ぜんぶ */
  get N() { return this.lv.n === 2 || this.lv.n === 4 && memo.dan ? 3 : 4; }

  // ---- 花火
  /** (x, y) で、ひらく。音は、光のあとから来る */
  burst(kind, x, y, R = 84, c = pick(COLS), o = {}) {
    const heavy = this.B.reduce((n, b) => n + b.s.length, 0); let s = KIND[kind](R, c, o.str); if (heavy > 460 && s.length > 40) s = s.filter((_, i) => i % (heavy > 900 ? 3 : 2) === 0); for (const b of s) b.c ||= c; const soft = R > 40 && this.t - (this.flT ?? -9) < .5; if (R > 40 && !soft) this.flT = this.t; this.B.push({ kind, x, y, R, c, t: 0, s, life: Math.max(...s.map(b => (b.d || 0) + b.L)), v: o.v ?? 1, fl: soft ? .2 : 1, front: o.front ?? (this.lv.n > 1 && (kind === 'mini' || kind === 'tane' || kind === 'shiki')) }); this.last = { x, y };
    const w = hex(c), k = clamp(R / 110, .2, 1) * (o.v ?? 1); this.lit = this.lit.map((a, i) => Math.max(a, w[i] * k * .72)); if (R > 40) this.smoke.push({ x, y, R, t: 0 }); if (this.smoke.length > 7) this.smoke.shift();
    if (!o.mute) { this.say2.push({ t: clamp(.16 + R / 420, .16, .42), R, kind, v: o.v ?? 1 }); if (o.note !== false) { const i = Math.round(clamp(1 - (y - V.top) / (this.Hz - V.top)) * 7) + 3; step('bell', i, .34 * (o.v ?? 1)); if (R > 60) step('mbox', i + 2, .3); } }
  }
  boom(e) { const big = e.R > 100; fx(big ? 'cboom2' : 'cboom', { v: clamp(e.R / 150, .1, .62) * e.v, rate: rnd(.9, 1.1) * (big ? .9 : 1.08) }); if (CRACK[e.kind]) fx('ccrk', { v: .24 * e.v, t: .5 }); for (const a of [...this.A, ...this.C]) { a.squash(.05); if (big && Math.random() < .6) a.hop(.7); } }
  /** 玉を打ち上げる。尾を引いて上がり、上でひらく */
  shoot(x, y, X, Y, kind, R, c, o = {}) { this.up1.push({ x0: x, y0: y, x, y, X, Y, t: 0, T: o.T || .72, kind, R, c, o }); if (!o.mute) fx('crise', { v: .2, rate: rnd(.95, 1.15) }); }
  kindOf() { this.touches++; const ini = [...(set.name || '')][0]; if (this.touches % 9 === 5) return Math.random() < .3 && ini && /[ぁ-んァ-ヶ]/.test(ini) ? ['ji', ini] : [this.rare.next()]; return [this.bag.next()]; }
  /** 空の、いちばん あいている所 */
  free() { const P = [...this.B.filter(b => b.R > 40 && b.t < 1.4), ...this.up1.map(u => ({ x: u.X, y: u.Y }))]; let best = null; for (let i = 0; i < 16; i++) { const x = rnd(78, W - 78), y = rnd(this.sky[0] + 26, this.sky[1] - 34), d = Math.min(240, ...P.map(p => Math.hypot(p.x - x, (p.y - y) * 1.1))); if (!best || d > best.d) best = { x, y, d }; } return best; }
  colOf() { const l = this.lc; return this.lc = pick(COLS.filter(c => c !== l)); }
  // ---- 最後の、れんぞく花火。きょうの答えも、空に出る
  *finale(ns) {
    const quick = this.shows++ > 0;   // 2回目からは短く。すぐ次の問題へ行けるように
    this.busy2 = this.show2 = true; this.showT = this.t; if (this.lv.n > 1) { this.eq = null; this.boats = [this.boat(102, 0, 0, -1), this.boat(291, 0, 0, 1)]; this.act.run((function* () { for (let i = 0; i < 8; i++) { this.float(20 + ((i * 3) % 8) * 42 + rnd(-8, 8), lerp(this.by + 56, V.h - 46, i / 7)); yield .45; } }).bind(this)()); } for (const [i, n] of ns.entries()) { const x = [118, 276, 196][i % 3], y = lerp(this.sky[0] + 40, this.sky[1] - 60, [.2, .5, .85][i % 3]); if (this.got[i]) this.got[i].gone = 1; this.shoot(x, this.by, x, y, 'ji', n > 99 ? 42 : 58, COLS[(i * 3 + 1) % 8], { str: String(n) }); if (quick) { yield .32; continue; } yield Math.max(.8, talkLeft() + .1); sayN(n); }
    yield ns.length ? quick ? .4 : .6 : .1; const N = quick ? ns.length ? 5 : 9 : ns.length ? 11 : 15; for (let i = 0; i < N; i++) { const { x, y } = this.free(), last = i > N - 3; this.shoot(last ? W / 2 : x + rnd(-20, 20), this.by, last ? W / 2 + (i === N - 1 ? 0 : 40) : x, last ? this.sky[0] + 110 : y, last ? (i === N - 1 ? 'kamuro' : 'kiku') : this.bag.next(), last ? 150 : rnd(56, 80), this.colOf(), { mute: i % 2 === 1 && !last, T: .6, v: last ? 1 : .7 }); step('mbox', i % 8 + 2, .3); yield last ? .5 : lerp(.36, .2, i / N); }
    yield .7; speak([pick(['tamaya', 'kagiya']), 'sugoi']); fx('tada', { v: .3 }); for (const a of this.A) { a.mouth = 'Laugh'; a.hop(1); } yield quick ? 1.3 : 2; for (const b of this.boats) b.in.to = b.side * 1.5; this.busy2 = this.show2 = false; this.first = false;
  }

  // ---- ★2〜4 おだい。動物が式の幕を持ち、船の玉が、その数だけ上がる
  make() {
    const l = this.lv.n, q = this.lv.q, R = (a, b) => Math.floor(rnd(a, b + .999)); let e;
    for (let k = 0; k < 60; k++) {
      if (l === 2) { const top = q < 1 ? 5 : q < 2 ? 8 : 10, a = R(1, top - 1), b = R(1, top - a); e = { a, b, op: '+', n: a + b }; }
      if (l === 3) { if (this.n % 2) { const a = R(q < 1 ? 7 : 5, 10), b = R(q < 1 ? 1 : 3, 9); e = { a, b, op: '+', n: a + b }; } else { const a = R(q < 1 ? 6 : 11, q < 1 ? 10 : Math.min(19, 13 + q * 2)), b = R(1, q < 1 ? a - 1 : 9); e = { a, b, op: '-', n: a - b }; } if (e.n > 20 || e.op === '+' && e.n < 9) continue; }
      if (l === 4 && memo.dan === 10) {   // 2けた。くり上がり・くり下がり なし → あり → 100をこえる数。ひき算は、たし算をひっくり返して作る
        const a = R(11, 89), b = q < 1 ? Math.random() < .5 ? R(1, 9) : R(1, 8) * 10 : R(11, 89), c = a + b, up = a % 10 + b % 10 > 9; e = this.n % 2 ? { a, b, op: '+', n: c, two: 1 } : { a: c, b, op: '-', n: a, two: 1 }; if (c > 139 || (q < 2 ? up || c > 99 : q < 3 ? !up || c > 99 : !up && c < 101)) continue;
      } else if (l === 4 && memo.dan) { const d = memo.dan; if (this.dn !== d) { this.dn = d; this.di = 0; this.db = new Bag([1, 2, 3, 4, 5, 6, 7, 8, 9]); } const b = this.di < 9 ? this.di + 1 : this.db.next(); this.di++; e = { a: d, b, op: '×', n: d * b, key: '' }; break; }
      if (l === 4 && !e?.two) { const T = [[2, 5], [3, 4, 2, 5], [6, 7, 3, 4], [8, 9, 1, 6, 7]][Math.min(3, Math.max(0, q >> 0))], m = memo.kuku || {}, c = T.flatMap(a => Array.from({ length: 9 }, (_, i) => [a, i + 1])).filter(([, b]) => b > 1 || q > 1), w = c.map(([a, b]) => Math.random() * (1 / (1 + (m['' + a + b] || 0)))), [a, b] = c[w.indexOf(Math.max(...w))]; e = { a, b, op: '×', n: a * b }; }
      e.key = Math.min(e.a, e.b) + e.op + Math.max(e.a, e.b); if (!this.past.some(p => p.key === e.key) && !this.past.slice(k < 30 ? -3 : -1).some(p => p.n === e.n)) break;
    }
    this.past = [...this.past, e].slice(-4); return e;
  }
  /** まちがいの札は、ほんとうに まちがえやすい数にする：1つちがい、10ちがい、たすとひくの とりちがえ、くり上がり・くり下がりの わすれ、となりの段、かけずに足した数、じゅんばんの入れかえ。
      正しい数が何番目に大きいかも、札のならび方も、かたよらないようにする */
  picks(e) {
    const l = this.lv.n, { a, b, n } = e, m = l === 4 ? 3 : 2, d = [n > 99 ? 0 : n % 10 * 10 + (n / 10 | 0)], C = e.two ? e.op === '+' ? [n - 10, n + 10, n + 1, n - 1, d[0], n + 2, n - 2] : [n + 10, ((a / 10 | 0) - (b / 10 | 0)) * 10 + Math.abs(a % 10 - b % 10), n - 10, n + 1, n - 1, d[0], n + 2, n - 2] : l === 4 ? [a * (b + 1), a * (b - 1), (a + 1) * b, (a - 1) * b, a + b, n + 10, n - 10, n > 9 ? d[0] : 0, n + 1, n - 1, a * (b + 2), a * (b - 2)] : l === 3 ? e.op === '+' ? [n + 1, n - 1, n - 10, n + 10, Math.abs(a - b), n + 2, n - 2] : [n + 1, n - 1, a + b, a > 10 && b > a % 10 ? 10 + b - a % 10 : 0, n + 10, n - 10, n + 2, n - 2] : [n + 1, n - 1, n + 2, n - 2, Math.max(a, b), n + 3, n - 3];
    const u = [...new Set(C)].filter(v => v > 0 && v !== n && nv(v).every(len)), near = q => shuffle(q.slice(0, 4)), lo = u.filter(v => v < n), hi = u.filter(v => v > n), k = clamp(Math.floor(Math.random() * (m + 1)), m - hi.length, lo.length); return shuffle([n, ...near(lo).slice(0, k), ...near(hi).slice(0, m - k)]);
  }
  boat(x, n, k, side, raft) { return { x, n0: n, k, side, raft, in: Object.assign(sp(side * 1.3), { to: 0 }), sh: this.heap(n) }; }
  heap(n) { return Array.from({ length: n }, (_, i) => ({ i, sq: sp(0), on: 1 })); }
  /** 玉の場所。5つで1れつ（ひと目で数がわかるように） */
  seat(b, i) { if (b.pos) return b.pos(i); if (b.raft) return { x: (i % 5 - 2) * 25, y: i > 9 ? -43 : (i / 5 | 0) * 27 - 16 }; const r = i / 5 | 0, m = Math.min(5, b.n0 - r * 5); return { x: (i % 5 - (m - 1) / 2) * 26, y: -12 - r * 23 }; }
  bx(b) { return b.x + b.in.x * 260 + Math.sin(this.t * .7 + b.x) * 2.4; } byy(b) { return (b.y ?? this.by) + Math.sin(this.t * 1.5 + b.x) * 2.4 + (b.raft ? 6 : 0); }
  at(b, i) { const a = this.seat(b, i); return { x: this.bx(b) + a.x, y: this.byy(b) + a.y }; }
  *ask() {
    for (const n of this.lamps) { n.t = Math.max(n.t, 12.34); n.go = 1; }   // さいごの花火の灯ろうが、こたえの ちょうちんと まざらないように、先に消す
    this.busy2 = true; this.miss = 0; this.clean = true; this.n++; const e = this.e = this.make(), l = this.lv.n, ks = shuffle([0, 1, 2, 3]), mid = this.sky[0] + (this.top - this.sky[0]) / 2; this.stars = null; this.marks = []; this.sums = null; this.taker = null; this.rush = 0; this.nud.next(); this.kb = ks[1];
    if (e.op === '×') {
      // 星は、右はしの数字まで入れて、五重の塔（x 314〜）より左に おさめる
      this.boats = [this.boat(102, Math.min(5, e.b), ks[0], -1), this.boat(291, Math.max(0, e.b - 5), ks[0], 1)]; const cw = Math.min(40, 29 + (9 - e.a) * 3), ch = Math.min(40, (this.top - this.sky[0]) / e.b), all = cw * e.a + 38, x0 = Math.min((W - all) / 2, 314 - all) + cw / 2;
      this.stars = Array.from({ length: e.n }, (_, i) => ({ r: i / e.a | 0, x: x0 + (i % e.a) * cw, y: mid + ((i / e.a | 0) - (e.b - 1) / 2) * ch, s: Object.assign(sp(0), { to: 0 }), w: Math.min(cw, ch + 5), on: 0 }));
    } else if (e.two) { this.boats = [this.boat(98, e.a / 10 | 0, ks[0], -1, 1), this.boat(295, e.a % 10, ks[0], 1, 1)]; this.boats[0].ten = 99;
    } else if (l === 3) this.boats = e.op === '+' ? [this.boat(98, e.a, ks[0], -1, 1), this.boat(295, e.b, ks[1], 1, 1)] : [this.boat(98, Math.min(10, e.a), ks[0], -1, 1), this.boat(295, Math.max(0, e.a - 10), ks[0], 1, 1)];
    else this.boats = [this.boat(102, e.a, ks[0], -1), this.boat(291, e.b, ks[1], 1)];
    this.eq = { s: [e.a, e.op, e.b, '='], c: [e.op === '×' ? 1 : ks[0], 4, e.op === '×' ? ks[0] : e.op === '-' ? 0 : ks[1], 4], y: Object.assign(sp(1), { to: 0 }), sq: sp(0), ans: null }; fx('splash', { v: .16, rate: .8 });
    // こたえの ちょうちんは、式といっしょに すぐ出す。わかった子は、読み上げを待たずに さわってよい
    const c = this.picks(e); if (e.two) loadSnd([e.a, e.b, ...c].flatMap(nv).filter(len)).catch(() => 0); this.cho = c.map((v, i) => ({ v, i, k: (i + this.n) % 4, x: W / 2 + (i - (c.length - 1) / 2) * (c.length > 3 ? 95 : 122), s: c.length > 3 ? .86 : 1, in: Object.assign(sp(1.5), { to: 1.5 }), sq: sp(0) })); yield .1; for (const c of this.cho) { c.in.to = 0; fx('plop', { v: .2, rate: 1 + c.i * .1 }); yield .07; }
    yield .2; this.busy2 = false; this.idle.touch(); if (this.stars && (this.lv.q < 2 || memo.dan && this.di < 10)) this.outline(); yield* talk([...nv(e.a), { '×': 'kakeru', '+': 'tasu' }[e.op] || 'hiku', ...nv(e.b), 'wa'], .03);
  }
  outline() { this.act.run((function* () { for (let r = 0; r < this.e.b; r++) { for (const s of this.stars || []) if (s.r === r) s.s.to = 1; step('mbox', r + 2, .22); yield .07; } }).bind(this)()); }
  slot(k, n) { const m = Math.min(5, n - (k / 5 | 0) * 5), rows = Math.ceil(n / 5), h = Math.min(70, (this.top - this.sky[0]) / rows); return { x: W / 2 + (k % 5 - (m - 1) / 2) * 62 - (n > 10 ? 8 : 0), y: (this.sky[0] + this.top) / 2 + ((k / 5 | 0) - (rows - 1) / 2) * h }; }
  shells() { return this.boats.flatMap(b => b.sh.filter(s => s.on).map(s => ({ b, s }))); }
  *answer(c) {
    const e = this.e, l = this.lv.n, v = c.v; this.busy2 = true; c.sq.v = 9; c.lit = 1; fx('pop2', { v: .45 }); sayN(v); yield Math.max(.35, talkLeft() - .15);
    if (e.op === '×') yield* this.rows(v); else if (e.two) { yield* this.tens(e); yield* this.launch2(v); } else { if (e.op === '-') yield* this.take(e.b); if (e.op === '+' && l === 3 && e.n > 10 && e.a < 10) yield* this.ten(); yield* this.launch(v); }
    if (v === e.n) yield* this.right(c); else yield* this.wrong(c);
  }
  /** 1つずつ数えながら上げる。10より多い時は、はじめの10を、いっぺんに。★2 も なれてきたら、左の船は まとめて上げて「5、6・7・8」と つづきを数える */
  *launch(v) {
    let k = 0; const big = v > 10, L = this.boats[0].sh.filter(s => s.on).length === 10 && big; const go = (i, o = {}) => { const q = this.shells()[0], p = this.slot(i, v); if (!q) return false; q.s.on = 0; const a = this.at(q.b, q.s.i); q.b.kick = 3; this.shoot(a.x, a.y, p.x, p.y, 'mini', big ? 25 : 31, HUE[q.s.k ?? q.b.k], { T: .5, note: false, mute: true, count: i + 1, sub: big, ...o }); return true; };
    const e = this.e, m = L ? 10 : this.lv.n === 2 && this.lv.q > 1 && e.a > 2 && v > e.a ? e.a : 0; if (m) { fx('crise', { v: .2 }); for (; k < m; k++) go(k, { hush: k < m - 1 }); yield L ? .85 : .5 + len('n_' + m) * .9; }
    for (; k < v; k++) { if (go(k)) fx('crise', { v: .13, rate: 1 + k * .03 }); else { const b = this.boats[k % 2], p = this.slot(k, v); this.puff(this.bx(b), this.byy(b) - 14); this.marks.push({ x: p.x, y: p.y, n: k + 1, c: '#7D88C8', t: 0, no: 1, r: big ? 25 : 31 }); fx('plop', { v: .3, rate: .7 }); } yield Math.max(.3, k < 10 ? len('n_' + (k + 1)) * .9 : 0); } yield .3;
  }
  hopTo(b, s, get, h, T = .36) { const a = this.at(b, s.i), k = s.k ?? b.k, ten = s.i < (b.ten || 0), z = this.seat(b, s.i).z || .58; s.on = 0; this.fg.add({ k: 'f', life: T, step() { }, draw: (g, p, u) => { const q = get(), x = lerp(a.x, q.x, u), y = lerp(a.y, q.y, u) - Math.sin(u * Math.PI) * h, Z = lerp(z, q.z || .58, u); spr(g, 'hnb/t' + k, x, y, Z, u * 6.28); if (ten) num(g, 10, x, y + 1, 22 * Z, '#FFFFFF', .19); } }); }
  /** 2けたの計算。左の いかだは「10」の玉、右は 1の玉。ひっ算と同じように、1の玉から動かす */
  *tens(e) {
    const [A, B] = this.boats, plus = e.op === '+', t = e.b / 10 | 0, o = e.b % 10; let k = 0;
    const T = this.taker = { x: W / 2, y: this.by + (V.h > 760 ? 70 : 58), k: plus ? this.kb : A.k, n0: t + o, side: 1, in: Object.assign(sp(1.4), { to: 0 }), sh: plus ? this.heap(t + o) : [], ten: t, pos: i => i < t ? { x: (i - (t - 1) / 2) * 17, y: -11, z: .43 } : { x: (i - t - (o - 1) / 2) * 17, y: t ? -30 : -11, z: .43 } };
    const go = (a, s, b, i) => { const c = s.k ?? a.k; this.hopTo(a, s, () => ({ ...this.at(b, i), z: this.seat(b, i).z }), 54, .3); step('mari', Math.min(11, ++k), .4); const q = { i, sq: Object.assign(sp(0), { v: 8 }), on: 0, k: c }; b.sh.push(q); this.act.run((function* () { yield .29; q.on = 1; b.kick = 3; fx('stick', { v: .22 }); })()); }, last = b => b.sh.filter(s => s.on).at(-1);
    fx('splash', { v: .16 }); yield .42;
    if (plus) { for (let j = 0; j < o; j++) { if (B.sh.length > 9) yield* this.pack(B, A); go(T, T.sh[t + j], B, B.sh.length); yield .12; } yield .3; if (B.sh.length > 9) yield* this.pack(B, A); for (let j = 0; j < t; j++) { go(T, T.sh[j], A, A.sh.length); yield .12; } }
    else { for (let j = 0; j < o; j++) { if (!last(B)) yield* this.unpack(A, B); go(B, last(B), T, t + j); yield .12; } yield .2; for (let j = 0; j < t; j++) { go(A, last(A), T, j); yield .12; } }
    yield .38; T.in.to = 1.7; fx('swishU', { v: .25 }); yield .28; this.tw = (this.tw || 0) + 1;
  }
  /** 「10」の玉が、いかだの間を とぶ */
  *ten1(a, get, k) { this.fg.add({ k: 'f', life: .4, step() { }, draw: (g, p, u) => { const q = get(), x = lerp(a.x, q.x, u), y = lerp(a.y, q.y, u) - Math.sin(u * Math.PI) * 58, z = .58 + Math.sin(u * Math.PI) * .3; spr(g, 'hnb/t' + k, x, y, z); num(g, 10, x, y + 1.2, 22 * z, '#FFFFFF', .19); } }); step('mbox', 9, .5); yield .4; fx('stick', { v: .35 }); }
  /** 1の玉が10こ そろった：まとめて「10」の玉1つにして、左の いかだへ（くり上がり） */
  *pack(B, A) {
    yield .3; for (const s of B.sh) s.sq.v = 7; step('bell', 7, .45); fx('sparkle', { v: .3 }); yield .36; const c = { x: this.bx(B), y: this.byy(B) - 4 }, k = B.sh.at(-1).k ?? B.k; for (const s of B.sh) this.hopTo(B, s, () => c, 6, .2); fx('swishU', { v: .25 }); yield .19; B.sh = [];
    const q = { i: A.sh.length, sq: sp(0), on: 0, k }; A.sh.push(q); yield* this.ten1(c, () => this.at(A, q.i), k); q.on = 1; q.sq.v = 9; A.kick = 3;
  }
  /** 1の玉が足りない：「10」の玉1つを もらって、10こに ほどく（くり下がり） */
  *unpack(A, B) {
    yield .32; const s = A.sh.filter(s => s.on).at(-1), a = this.at(A, s.i), k = s.k ?? A.k; s.on = 0; A.kick = 3; yield* this.ten1(a, () => ({ x: this.bx(B), y: this.byy(B) - 4 }), k); fx('pop2', { v: .4 }); step('bell', 7, .45); B.sh = this.heap(10); for (const q of B.sh) { q.k = k; q.sq.v = 10; } B.kick = 4; yield .4;
  }
  /** 空の、10の花と1の花の場所 */
  slot2(i, t, o) {
    const H = this.top - this.sky[0], R = p => Math.ceil(t / p) + Math.ceil(o / p), per = H / R(5) > 43 ? 5 : 8, rows = R(per), h = Math.min(66, H / rows), ten = i < t, j = ten ? i : i - t, n = ten ? t : o, r = j / per | 0, m = Math.min(per, n - r * per);
    return { x: W / 2 - 6 + (j % per - (m - 1) / 2) * (per > 5 ? 43 : ten ? 62 : 50), y: (this.sky[0] + this.top) / 2 + ((ten ? 0 : Math.ceil(t / per)) + r - (rows - 1) / 2) * h, r: Math.min(ten ? 27 : 21, h * .47) };
  }
  /** 2けたの答えを、10の花と1の花で上げる。足りない玉は、くらい花になる */
  *launch2(v) {
    const [A, B] = this.boats, t = v / 10 | 0, o = v % 10;
    for (let i = 0; i < t + o; i++) {
      const ten = i < t, b = ten ? A : B, n = ten ? (i + 1) * 10 : t * 10 + i - t + 1, s = b.sh.find(s => s.on), p = this.slot2(i, t, o);
      if (s) { s.on = 0; b.kick = 3; const a = this.at(b, s.i); this.shoot(a.x, a.y, p.x, p.y, 'mini', p.r, HUE[s.k ?? b.k], { T: .44, note: false, mute: true, count: n, hush: 1, done: () => { step('bell', Math.min(12, i + 1), ten ? .32 : .22); this.say2.push({ t: .1, R: ten ? 40 : 24, kind: 'mini', v: .55 }); } }); fx('crise', { v: .1, rate: 1 + i * .03 }); }
      else { this.puff(this.bx(b), this.byy(b) - 14); this.marks.push({ x: p.x, y: p.y, n, c: '#7D88C8', t: 0, no: 1, r: p.r }); fx('plop', { v: .3, rate: .7 }); }
      yield (i === t - 1 ? .14 : 0) + Math.min(.13, 1.5 / (t + o));
    }
    yield .65;
  }
  /** ひく数だけ、むかえの船が つれていく */
  *take(n) {
    const T = this.taker = { x: W / 2, y: this.by + (V.h > 760 ? 70 : 58), n0: n, k: this.boats[0].k, side: 1, in: Object.assign(sp(1.4), { to: 0 }), sh: [] }; fx('splash', { v: .16 }); yield .62;
    for (let i = 0; i < n; i++) { const q = this.shells().at(-1); if (!q) break; this.hopTo(q.b, q.s, () => this.at(T, i), 74); step('mari', Math.min(10, i + 1), .45); this.act.run((function* () { yield .34; T.sh.push({ i, sq: Object.assign(sp(0), { v: 8 }), on: 1, k: q.b.k }); T.kick = 3; fx('stick', { v: .25 }); })()); yield n > 6 ? .15 : .22; }
    yield .5; speak('n_' + n); yield .35; T.in.to = 1.7; fx('swishU', { v: .25 }); yield .55;
  }
  /** 10のまとまりを作る（さくらんぼ計算と同じ） */
  *ten() { const [A, B] = this.boats; while (A.sh.length < 10 && B.sh.some(s => s.on)) { const s = B.sh.filter(s => s.on).at(-1), i = A.sh.length; this.hopTo(B, s, () => this.at(A, i), 60, .32); step('mbox', i, .4); yield .3; A.sh.push({ i, sq: Object.assign(sp(0), { v: 7 }), on: 1, k: B.k }); A.kick = 2; fx('stick', { v: .3 }); } follow('n_10', 1); for (const s of A.sh) s.sq.v = 6; A.lit = 1; step('bell', 7, .4); yield .6; }
  /** 九九。玉1つが、星の1れつに ひらく。5×4 なら「5こ さく玉」が4つ */
  *rows(v) {
    const e = this.e, S = this.stars; for (const s of S) { s.on = 0; s.s.to = 1; } this.sums = [];
    for (let r = 0; r < e.b; r++) { const q = this.shells()[0], row = S.filter(s => s.r === r), m = clamp(v - r * e.a, 0, e.a); if (m <= 0) break; q.s.on = 0; q.b.kick = 3; const a = this.at(q.b, q.s.i), mx = (row[0].x + row.at(-1).x) / 2; this.shoot(a.x, a.y, mx, row[0].y, 'tane', 16, HUE[q.b.k], { T: .42, note: false, mute: true, done: () => { for (const [i, s] of row.entries()) if (i < m) { s.on = 1; s.s.v = 7; this.burst('mini', s.x, s.y, Math.min(22, s.w * .62), COLS[(r * 3) % 8], { mute: i > 0, note: false, v: .45 }); } step('bell', Math.min(11, r + 2), .4); step('mbox', Math.min(12, r + 4), .3); if (m === e.a) this.sums.push({ n: (r + 1) * e.a, y: row[0].y, x: Math.min(W - 20, row.at(-1).x + row[0].w * .5 + 17), t: 0 }); } }); fx('crise', { v: .13, rate: 1 + r * .04 }); yield e.b > 5 ? .3 : .42; }
    yield .6; if (v > e.n) { for (let i = 0; i < 2; i++) { const b = this.boats[i]; this.puff(this.bx(b), this.byy(b) - 14); fx('plop', { v: .3, rate: .7 }); yield .2; } }
  }
  puff(x, y) { for (let i = 0; i < 5; i++) this.fg.add({ k: 'f', life: rnd(.7, 1.1), x: x + rnd(-8, 8), y, vx: rnd(-22, 22), vy: rnd(-60, -24), r: rnd(6, 11), step: (p, d) => { p.x += p.vx * d; p.y += p.vy * d; }, draw: (g, p, u) => { g.save(); g.globalAlpha *= (1 - u) * .5; g.fillStyle = '#C9CFEA'; g.beginPath(); g.arc(p.x, p.y, p.r * (1 + u), 0, TAU); g.fill(); g.restore(); } }); }
  *right(c) {
    const e = this.e, l = this.lv.n, E = this.eq; this.lv.win(this.clean); if (e.op === '×') { const m = { ...(memo.kuku || {}) }, k = '' + e.a + e.b; m[k] = (m[k] || 0) + 1; remember('kuku', m); }
    // ちょうちんが、幕の「?」に とびこむ → 空に、式が花火で ひらく
    for (const o of this.cho) if (o !== c) o.in.to = 1.7; const a = { x: c.x, y: this.ay }, b = this.box(); this.fly = { v: e.n, k: c.k, x: a.x, y: a.y, s: c.s }; c.gone = this.t; fx('swishU', { v: .35 }); const my = lerp(this.sky[0], this.top, .46); this.act.run((function* () { yield .16; this.shoot(W / 2, this.by - 30, W / 2, my, 'shiki', 0, GOLD, { T: .5, str: [e.a, e.op, e.b, '=', e.n], k: this.boats[0]?.k, w: E.c }); }).bind(this)());
    yield* tween(.5, q => { const u = ease.io(q); this.fly.x = lerp(a.x, b.x, u); this.fly.y = lerp(a.y, b.y, u) - Math.sin(u * 3.14) * 40; this.fly.s = lerp(c.s, .3, u); });
    this.fly = null; E.ans = e.n; E.sq.v = 9; fx('stick', { v: .5 }); step('bell', 8, .5); for (const p of this.A) { p.mouth = 'Laugh'; p.hop(1); } yield .1; for (const m of this.marks) m.bye = 1; this.sums = null; if (this.stars) for (const s of this.stars) { s.s.to = 0; s.bye = 1; } yield .14; fx('tada', { v: .3 });
    if (l === 4) { const n = e.two ? sayN(e.n) : speak(['kk_' + e.a + e.b, 'n_' + e.n]); yield Math.max(1.5, n + .1); } else { yield* talk(['n_' + e.a, e.op === '+' ? 'tasu' : 'hiku', 'n_' + e.b, 'wa'], .01); speak('n_' + e.n); }   // さいごの数を言いながら、次へ進む（待たせない）
    const i = this.got.length, h = this.hook(i), f = this.fly = { v: e.n, k: c.k, ...b, s: .3 }; for (const v of this.boats) v.in.to = v.side * 1.5; E.y.to = 1; this.burst(this.kindOf()[0], pick([110, 200, 290]), rnd(this.sky[0] + 50, this.top - 40), 96, this.colOf(), { v: .8 }); if (Math.random() < .5) follow(['tamaya', 'kagiya'][i % 2], 1); yield* tween(.7, q => { const u = ease.io(q); f.x = lerp(b.x, h.x, u) + Math.sin(q * 6) * 12 * (1 - q); f.y = lerp(b.y, h.y, u); f.s = lerp(.3, .42, u); }); this.fly = null; this.got.push({ v: e.n, k: c.k, sq: Object.assign(sp(0), { v: 7 }) }); step('bell', i + 5, .5); yield .1;
    for (const a of this.A) a.mouth = null; if (this.got.length >= this.N || app.session?.said && app.session.t - app.session.said > 12) {   // 「つぎで、おしまい」のあとは、次の1問で さいごの花火へ
      this.boats = []; this.cho = []; this.stars = null; this.eq = null; if (e.op === '×') yield* this.showChart(); yield* this.finale(this.got.map(g => g.v)); this.got = []; if (app.breath()) return; yield () => !talkLeft(); } this.co.clear(); this.co.run(this.ask());
  }
  *wrong(c) {
    const e = this.e, left = this.shells(); this.miss++; this.clean = false; if (this.miss === 2) this.lv.miss(); fx('boing', { v: .3, rate: 1.15 }); for (const a of this.A) { a.mouth = 'O'; a.hr = .14; }
    for (let k = 0; k < 2; k++) { for (const q of left) q.s.sq.v = 8; for (const m of this.marks) if (m.no) m.t = 0; if (this.stars) for (const s of this.stars) if (!s.on) s.s.v = 7; step('mbox', 3, .3); yield .45; } c.in.to = 1.7; c.out = 1; yield .5; for (const a of this.A) { a.mouth = null; a.hr = 0; }
    // 玉を積みなおして、もういちど
    for (const m of this.marks) m.bye = 1; this.taker = null; const n = e.two ? [e.a / 10 | 0, e.a % 10] : e.op === '×' ? [Math.min(5, e.b), Math.max(0, e.b - 5)] : e.op === '-' ? [Math.min(10, e.a), Math.max(0, e.a - 10)] : [e.a, e.b]; this.boats.forEach((b, j) => { b.sh = this.heap(n[j]); for (const s of b.sh) s.sq.v = 6; }); fx('flip', { v: .3 });
    if (this.stars) { this.sums = null; for (const s of this.stars) s.on = 0; if (this.miss > 1) { this.sums = []; for (let r = 0; r < e.b; r++) { const row = this.stars.filter(s => s.r === r); for (const s of row) s.s.v = 6; this.sums.push({ n: (r + 1) * e.a, y: row[0].y, x: Math.min(W - 20, row.at(-1).x + row[0].w * .5 + 17), t: 0, hint: 1 }); step('mbox', r + 2, .35); yield .22; } } }
    this.busy2 = false; this.idle.touch();
  }
  /** 幕の上の、答えが入る所 */
  box() { return { x: W / 2 + this.eqx().at(-1).x, y: this.my + this.eq.y.x * 30 }; }
  eqx() { const E = this.eq; if (E.pos) return E.pos; const w = E.s.map(s => s === '=' || typeof s === 'string' ? 30 : [...String(s)].reduce((n, d) => n + (d === '1' ? 15 : 21), 8)), box = 48, all = w.reduce((a, b) => a + b, 0) + box; let x = -all / 2; return E.pos = [...E.s.map((s, i) => { const p = { s, x: x + w[i] / 2, c: E.c[i] }; x += w[i]; return p; }), { x: x + box / 2 }]; }
  /** 九九の星図。できた九九の星が光る */
  *showChart() { const z = this.shows ? .55 : 1; this.chart = { a: sp(0), t: 0 }; this.chart.a.to = 1; fx('sparkle', { v: .35 }); for (let i = 0; i < 9; i++) { step('mbox', i + 1, .25); yield .12 * z; } yield 2.4 * z; this.chart.a.to = 0; yield .5; this.chart = null; }

  // ---- ★4 どの「だん」をやるか。0 は ぜんぶ、10 は 2けたの たしざん・ひきざん。えらんだ物は、次に開いた時も おぼえている
  openDan() { this.pk = { a: Object.assign(sp(0), { to: 1 }), t: 0, sq: Array.from({ length: 11 }, () => sp(0)) }; fx('flip', { v: .4 }); for (let i = 0; i < 4; i++) step('mbox', i * 2 + 1, .2); }
  /** 札の場所。1〜9 は 3つずつ、0（ぜんぶ）と 10（＋ −）は下に横長 */
  danAt(i) { const h = Math.min(116, (V.h - V.top - V.bot - 170) / 4), y0 = V.top + 74 + h * .5 + Math.max(0, (V.h - V.top - V.bot - 150 - h * 4) * .4); return i % 10 ? { x: W / 2 + ((i - 1) % 3 - 1) * 114, y: y0 + ((i - 1) / 3 | 0) * h, r: 54 } : { x: W / 2 + (i ? 86 : -86), y: y0 + h * 3 + 2, r: 82 }; }
  tapDan(x, y) {
    const P = this.pk; if (P.a.to < 1 || P.t < .15) return; for (let i = 0; i < 11; i++) { const q = this.danAt(i); if (Math.abs(q.x - x) < q.r && Math.abs(q.y - y) < (i % 10 ? 52 : 36)) { this.takeDan(i); return; } }
    if (memo.dan != null) { P.a.to = 0; fx('flip', { v: .3 }); }
  }
  takeDan(i) {
    const P = this.pk, same = memo.dan === i && this.eq; P.sq[i].v = 9; P.on = i; remember('dan', i); fx('pop2', { v: .45 }); step('bell', 6, .5); if (i > 9) this.act.run(talk(['tasu', 'hiku'], .02)); else if (i) speak('dan_' + i); this.act.run((function* () { yield .55; P.a.to = 0; }).bind(this)()); if (same) return;
    this.dn = null; this.co.clear(); this.co.run((function* () { yield .7; this.co.clear(); this.up1 = []; this.got = []; this.taker = null; this.fly = null; this.sums = null; this.marks = []; this.chart = null; this.show2 = false; this.co.run(this.ask()); }).bind(this)()); for (const b of this.boats) b.in.to = b.side * 1.5; for (const c of this.cho) c.in.to = 1.7; if (this.eq) this.eq.y.to = 1; for (const s of this.stars || []) s.s.to = 0; this.busy2 = true;
  }
  /** 紙の札に「5のだん」。白い字は使わず、昼の部屋でも読めるようにする */
  danWord(g, d, x, y, z) { const c = '#4A3A44'; if (!d) { ['ぜ', 'ん', 'ぶ'].forEach((h, i) => glyph(g, h, x + (i - 1) * z * .98, y, z, '#C2571B', .16)); return; } if (d > 9) { for (const [op, q] of [['+', -1], ['-', 1]]) { g.save(); g.translate(x + q * z * .74, y); g.scale(z / 20, z / 20); glyphOp(g, op, '#C2571B'); g.restore(); } return; } num(g, d, x - z * 1.32, y, z * 1.3, '#C2571B', .16); glyph(g, 'の', x - z * .3, y + z * .06, z * .78, c, .15); glyph(g, 'だ', x + z * .55, y, z, c, .15); glyph(g, 'ん', x + z * 1.5, y, z, c, .15); }
  tag(g, key, w, h, on) { stamp(g, 'dtg' + key + w + on, -w / 2 - 14, -h / 2 - 12, w + 28, h + 30, c => { card(c, -w / 2, -h / 2, w, h, h * .32, on ? '#FFE9A8' : '#FFFAEC', 7); c.strokeStyle = on ? '#E0A03A' : '#D8483C'; c.lineWidth = 2.6; c.beginPath(); c.roundRect(-w / 2 + 5, -h / 2 + 5, w - 10, h - 10, h * .24); c.stroke(); }); }
  danBtn(g) { const v = Math.min(1 - clamp(this.pk?.a.x ?? 0), this.dbA ?? 1); if (memo.dan == null || this.show2 || this.chart || v < .03) return; const y = this.dy + Math.sin(this.t * 1.3) * 1.6; g.save(); g.globalAlpha = v; g.translate(W / 2, y); g.rotate(Math.sin(this.t * .9) * .008); this.tag(g, 'b', 158, 50, false); this.danWord(g, memo.dan, -12, 0, 23); g.fillStyle = '#E07B39'; g.beginPath(); g.moveTo(50, -5); g.lineTo(66, -5); g.lineTo(58, 7); g.closePath(); g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = '#E07B39'; g.stroke(); g.fill(); g.restore(); }
  danPick(g) {
    const P = this.pk, a = clamp(P.a.x), m = memo.kuku || {}; g.save(); g.globalAlpha = a * .72; g.fillStyle = '#0C1138'; g.fillRect(0, 0, W, V.h); g.globalAlpha = 1;
    { const k = ease.back(clamp(P.t * 4)) * a; if (k > .02) { g.save(); g.translate(W / 2, this.danAt(1).y - 80); g.scale(k, k); plate(g, 'どれに する？', 0, 0, 21, { color: '#8A4A1C' }); g.restore(); } }
    for (let i = 1; i < 10; i++) { const q = this.danAt(i), k = ease.back(clamp(P.t * 4 - i * .12)) * a * (1 + P.sq[i].x * .03), on = P.on === i || P.on == null && memo.dan === i; if (k <= .02) continue; shine(g, q.x, q.y, 92 * k, '#FFB45C', on ? 1 : .5); g.save(); g.translate(q.x, q.y); g.rotate(Math.sin(this.t * 1.2 + i) * .025); this.lamp(g, 0, 0, .92 * k, (i - 1) % 4, i); if (on) { g.strokeStyle = GOLD; g.lineWidth = 5; g.beginPath(); g.roundRect(-51 * k, -51 * k, 102 * k, 100 * k, 26); g.stroke(); } g.restore();
      // 9つとも できた だんには、星
      if ([1, 2, 3, 4, 5, 6, 7, 8, 9].every(b => m['' + i + b])) { const im = petal(2, GOLD), R = rect('hnb/p2'); if (im) { shine(g, q.x + 38, q.y - 36, 22 * k, GOLD, .9); g.drawImage(im, q.x + 38 + R[0] * k, q.y - 36 + R[1] * k, R[2] * k, R[3] * k); } } }
    for (const i of [0, 10]) { const q = this.danAt(i), k = ease.back(clamp(P.t * 4 - 1.2 - i * .02)) * a * (1 + P.sq[i].x * .03); if (k <= .02) continue; g.save(); g.translate(q.x, q.y); g.scale(k, k); this.tag(g, 'z', 156, 60, P.on === i || P.on == null && memo.dan === i); this.danWord(g, i, 0, 0, i ? 28 : 28); g.restore(); } g.restore();
    const t = P.t - (memo.dan == null ? 2 : 5); if (t > 0 && P.on == null) { const q = this.danAt([2, 5, 3][Math.floor(t / 1.5) % 3]); point(g, q.x, q.y + 6, t); }
  }

  // ---- さわる
  down(f) {
    const { x, y } = f, l = this.lv.n; this.nud.touch(this.idle); this.idle.touch(); if (l > 2 && this.busy2) this.rush = 1; if (this.pk) { this.pk.t = Math.min(this.pk.t, 2); this.tapDan(x, y); return; }
    if (l === 4 && memo.dan != null && !this.show2 && !this.chart && !this.taker && Math.abs(x - W / 2) < 84 && Math.abs(y - this.dy) < 29) { this.openDan(); return; }
    if (l > 1 && this.cho.length && y > this.ay - 60) { const c = this.cho.filter(c => !c.out && !c.lit).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0]; if (c && Math.abs(c.x - x) < 64 && !this.busy2) { this.busy2 = true; this.co.clear(); this.co.run(this.answer(c)); return; } this.dip(x, y); return; }
    if (l > 1 && Math.abs(y - this.by) < 54) for (const b of this.boats) for (const s of b.sh) { const p = this.seat(b, s.i); if (s.on && Math.hypot(this.bx(b) + p.x - x, this.byy(b) + p.y - y) < 15) { s.sq.v = 8; if (this.e.two) { s.cn = 1; const L = this.shells().filter(q => q.s.cn); step('mari', L.length - 1, .5); if (!this.busy2 && talkLeft() < .3) sayN(L.reduce((m, q) => m + (q.s.i < (q.b.ten || 0) ? 10 : 1), 0)); return; } const n = s.cn ||= this.shells().filter(q => q.s.cn).length + 1; step('mari', n - 1, .5); if (!this.busy2) follow('n_' + (l === 4 ? this.e.a : n), .3); return; } }
    if (y > this.Hz + 10 && (l > 1 || y < V.h - 130)) { this.dip(x, y); if (l === 1) { this.float(x, y); fx('plop', { v: .3 }); } return; } for (const a of this.A) if (l === 1 && a.hit(x, y, 0)) { a.hop(1); a.mouth = 'Laugh'; a.mt = .8; step('mari', pick([3, 4, 5, 6]), .5); return; }
    if (this.busy2 || l > 1) { if (this.t - (this.tapT ?? -9) < .07) return; this.tapT = this.t; this.burst('mini', x, Math.min(y, this.Hz - 20), 26, this.colOf(), { v: .5, front: false }); return; }
    // 1本目は、指の所で すぐひらく。いっしょにさわった指と、もう咲いている所からは、あいている空へ玉を上げる
    const c = this.colOf(), again = this.t - (this.tapT ?? -9) < .16, on = [...this.B.filter(b => b.R > 40 && b.t < 1.4), ...this.up1.map(u => ({ x: u.X, y: u.Y }))]; this.balls.set(f, { t: 0, x, y, c, d: 0 });
    if (!again) { this.tapT = this.t; this.hits++; }
    if (again || y > this.Hz - 70 || on.some(b => Math.hypot(b.x - x, b.y - y) < 96)) {
      this.burst('tane', x, y, 20, c, { mute: true, v: .3 }); if (!again) { fx('pop2', { v: .3 }); step('mbox', 3 + this.hits % 8, .35); } const q = this.free();
      if (on.length < 7 && q.d > 82) { const [k, str] = this.kindOf(); this.shoot(x, y, q.x, q.y, k, clamp(q.d * .6, 52, 84), c, { str, T: .3 + Math.hypot(q.x - x, q.y - y) / 640, mute: again, v: again ? .6 : 1 }); }
    } else { const [k, str] = this.kindOf(); this.burst(k, x, y, Math.min(rnd(78, 100), 80 + (this.Hz - y) * .4), c, { str }); }
    if (this.hits >= 6 && this.t - this.t0 > 22 && !this.fin) { this.fin = true; this.co.run((function* () { yield .9; yield* this.finale([]); this.start(); this.hits = 0; if (!app.breath()) for (let i = 0; i < 25 && app.session?.said; i++) { yield .1; if (app.breath()) return; } }).bind(this)()); }   // さわり続ける子でも、指がはなれた すきに おしまいへ進む
  }
  /** 灯ろうを、水に うかべる */
  float(x, y) { this.lamps.push({ x, y, s: lerp(.2, .42, (y - this.Hz) / 200), k: Math.floor(rnd(4)), t: 0, p: rnd(TAU) }); this.lamps.sort((a, b) => a.y - b.y); if (this.lamps.length > 12) { const n = this.lamps.find(n => n.t < 13); if (n) n.t = 13; } }
  move(f) { const b = this.balls.get(f); if (!b) return; b.d += Math.hypot(f.x - b.x, f.y - b.y); b.x = f.x; b.y = f.y; this.spark(b, 2); if (b.d > 46) { b.d = 0; b.i = (b.i || 0) + 1; this.burst('tane', b.x, b.y, 17, COLS[b.i % 8], { mute: true, v: .2 }); step('mbox', 2 + b.i % 9, .35); } }
  up(f) { const b = this.balls.get(f); this.balls.delete(f); if (b && b.t > .5 && !this.busy2 && this.t - (this.upT ?? -9) > .5) { this.upT = this.t; const k = clamp((b.t - .4) / 1.5); this.burst(pick(['kiku', 'kamuro', 'yanagi', 'shin', 'senrin']), b.x, b.y, 96 + k * 70, b.c); for (const a of this.A) a.mouth = 'O'; } }
  spark(b, n) { for (let i = 0; i < n; i++) { const a = rnd(TAU), v = rnd(20, 120); this.fg.add({ k: 'f', life: rnd(.3, .7), x: b.x, y: b.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, c: pick([GOLD, PALE, b.c]), r: rnd(3, 7), step: (p, d) => { p.vy += 190 * d; p.x += p.vx * d; p.y += p.vy * d; }, draw: (g, p, u) => { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha *= 1 - u; g.drawImage(light(p.c), p.x - p.r * 1.6, p.y - p.r * 1.6, p.r * 3.2, p.r * 3.2); g.restore(); } }); } }
  dip(x, y) { fx('splash', { v: .18, rate: rnd(.95, 1.2) }); step('harp', pick([4, 5, 6, 7]), .4); for (let i = 0; i < 3; i++) this.fg.add({ k: 'f', life: 1 + i * .2, x, y, step() { }, draw: (g, p, u) => { const z = clamp(u * 1.3 - i * .14); if (z <= 0) return; g.save(); g.globalAlpha *= (1 - z) * .8; g.strokeStyle = '#A9C4FF'; g.lineWidth = 2.4 * (1 - z) + .6; g.beginPath(); g.ellipse(x, y, 8 + z * 60, 3 + z * 17, 0, 0, TAU); g.stroke(); g.restore(); } }); }

  update(dt) {
    const D = !this.busy2 ? dt : this.rush ? dt * 2.3 : this.tw && this.e?.two ? dt * 1.3 : dt;   // ★3・★4 は、答えたあとに さわると、早送りになる。2けたは、2問めから少し速く
    this.t += dt; this.co.update(D); this.act.update(D); this.fx.update(dt); this.fg.update(D); this.bgm?.update(); this.dbA = clamp((this.dbA ?? 1) + (this.taker ? -dt : dt) * 5); for (const b of this.B) b.t += dt; this.B = this.B.filter(b => b.t < b.life); for (const s of this.smoke) s.t += dt; this.smoke = this.smoke.filter(s => s.t < 4.5);
    for (const e of this.say2) { e.t -= D; if (e.t <= 0) this.boom(e); } this.say2 = this.say2.filter(e => e.t > 0); this.lit = this.lit.map(a => a * Math.exp(-dt * 1.7)); this.amb = this.amb.map((a, i) => a + (this.lit[i] - a) * (1 - Math.exp(-dt * 6)));
    for (const u of this.up1) { u.t += D; const q = clamp(u.t / u.T), e = 1 - (1 - q) ** 2; u.x = lerp(u.x0, u.X, q) + Math.sin(u.t * 26) * 1.6; u.y = lerp(u.y0, u.Y, e); if (Math.random() < .8) this.fg.add({ k: 'f', life: rnd(.25, .5), x: u.x, y: u.y + 4, vx: rnd(-14, 14), vy: rnd(20, 70), r: rnd(2, 4.6), step: (p, d) => { p.x += p.vx * d; p.y += p.vy * d; }, draw: (g, p, w) => { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha *= (1 - w) * .9; g.drawImage(light(GOLD), p.x - p.r * 2, p.y - p.r * 2, p.r * 4, p.r * 4); g.restore(); } }); if (q >= 1) { u.done = 1; if (u.o.done) u.o.done(); this.burst(u.kind, u.X, u.Y, u.R || 60, u.c, u.o); const n = u.o.count; if (n) { this.marks.push({ x: u.X, y: u.Y, n, c: u.c, t: 0, r: u.R }); if (!u.o.hush) { step('mbox', Math.min(12, n), .45); if (n < 11 || n % 5 === 0) speak('n_' + n, talkLeft() < .16 ? { over: 1 } : {}); this.say2.push({ t: .2, R: 40, kind: 'mini', v: .6 }); } } } } this.up1 = this.up1.filter(u => !u.done);
    for (const b of this.balls.values()) { b.t += dt; if (b.t > .3 && Math.random() < dt * 40) this.spark(b, 1); if (b.t > .3) { b.nt = (b.nt || 0) - dt; if (b.nt <= 0) { b.nt = .16; step('harp', Math.min(12, (b.t * 5) | 0), .22); } } }
    for (const n of this.lamps) { n.t += n.go ? dt * 2.4 : dt; n.x += dt * (7 + n.s * 16); } this.lamps = this.lamps.filter(n => n.t < 14 && n.x < W + 40); for (const m of this.marks) { m.t += dt; if (m.bye) m.bye += dt * 3; } this.marks = this.marks.filter(m => !(m.bye > 2)); if (this.eq) { spring(this.eq.y, this.eq.y.to, 1.7, .62, dt); spring(this.eq.sq, 0, 3, .24, dt); } for (const b of [...this.boats, ...(this.taker ? [this.taker] : [])]) { spring(b.in, b.in.to, 1.1, .8, dt); b.kick = Math.max(0, (b.kick || 0) - dt * 14); for (const s of b.sh) spring(s.sq, 0, 3.2, .24, dt); } for (const c of this.cho) { spring(c.in, c.in.to, 1.6, .55, dt); spring(c.sq, 0, 3.4, .24, dt); } for (const s of this.stars || []) spring(s.s, s.s.to || 0, 3.2, .34, dt); for (const s of this.sums || []) s.t += dt; for (const o of this.got) spring(o.sq, 0, 3, .24, dt); if (this.chart) { this.chart.t += dt; spring(this.chart.a, this.chart.a.to, 2.4, .8, dt); } if (this.pk) { const P = this.pk; P.t += dt; spring(P.a, P.a.to, 3, .9, dt); for (const q of P.sq) spring(q, 0, 3.2, .24, dt); if (!P.a.to && P.a.x < .02) { this.pk = null; this.idle.touch(); } }
    const l1 = this.lv.n === 1, L = this.last, fresh = this.B.find(b => b.t < 1.2 && b.R > 50), m = Math.max(...this.amb), [r, g_, b_] = this.amb, tint = `rgba(${Math.round(18 + r * .5)},${Math.round(22 + g_ * .5)},${Math.round(78 + b_ * .35)},${((l1 ? .5 : .34) - m / 255 * .28).toFixed(2)})`;
    [...this.A, ...this.C].forEach((a, i) => { const big = i < 2; if (big) { a.s = l1 ? .46 : .3; if (l1) { a.x = i ? W - 72 : 72; a.y = V.h - V.bot * .5 - 96; } else { const b = this.boats[i]; a.x = (i ? 299 : 94) + (b ? b.in.x * 260 + Math.sin(this.t * .7 + b.x) * 2.4 : 0); a.y = this.by - 60 + Math.sin(this.t * 1.5 + i) * 2; } } else { a.x = this.yx() + (i - 2.5) * 39; a.y = this.Hz + 32.5 + Math.sin(this.t * 1.3) * 1.5; } a.tint = big ? tint : `rgba(74,30,52,${(.24 - m / 255 * .12).toFixed(2)})`; a.look = L ? { x: L.x, y: L.y } : null; a.mt = (a.mt || 0) - dt; if (!this.busy2 || l1) a.mouth = a.mt > 0 ? 'Laugh' : fresh ? (fresh.R > 100 ? 'Laugh' : 'O') : null; if (big && !l1 && this.eq) { a.aL = i ? 1.1 : 2.5; a.aR = i ? -2.5 : -1.1; } else { a.aL = fresh && fresh.R > 100 ? 1.9 : .42; a.aR = -a.aL; } a.update(dt); });
    // ずっと さわらない時は、だんだん まばらに、静かに
    if (l1 && !this.busy2) { if (this.idle.t > 4.5) { this.auto = (this.auto || 0) - dt; if (this.auto <= 0) { const z = this.idle.t; this.auto = z < 25 ? rnd(2.2, 3.2) : z < 70 ? rnd(4.5, 6.5) : rnd(8, 12); const R = rnd(66, 92), x = rnd(R + 12, W - R - 12); this.shoot(x, this.Hz + 40, x, rnd(this.sky[0] + 40, this.sky[1] - 60), this.bag.next(), R, this.colOf(), { T: .95, v: z < 25 ? 1 : .5, mute: z > 70 }); } } } this.idle.update(dt);
  }
  yx() { return W / 2 + Math.sin(this.t * .05) * 110; }

  // ---- 描く
  draw(g) {
    const Hz = this.Hz, t = this.t, l = this.lv.n, m = Math.max(...this.amb) / 255; spr(g, 'hnb/sky', 0, Hz - 640 + 14);
    for (const s of this.smoke) { const u = s.t / 4.5; g.save(); g.globalAlpha = Math.min(1, s.t * 2) * (1 - u) * (.1 + m * .16); g.translate(s.x + s.t * 9, s.y - s.t * 3); g.scale(1.25, 1); const R = s.R * (1.1 + u * .7); g.drawImage(light('#8E9BD8'), -R, -R, R * 2, R * 2); g.restore(); }
    if (this.last && m > .03) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = m * .34; g.drawImage(this.wash(), this.last.x - 330, this.last.y - 330, 660, 660); g.restore(); }
    this.show(g, 0);
    spr(g, 'hnb/town', 0, Hz); if (m > .03) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = m * .3; g.drawImage(this.wash(), (this.last?.x ?? 196) - 240, Hz - 120, 480, 200); g.restore(); }
    // 数えるための花と星は、町や山より手前。1つもかくれないように
    if (this.stars) this.grid(g); this.flowers(g); this.show(g, 2); for (const s of this.sums || []) { const k = ease.back(clamp(s.t * 5)); num(g, s.n, s.x, s.y, 20 * k, s.hint ? '#FFE9B0' : '#FFFFFF', .17); }
    spr(g, 'hnb/river', 0, Hz + 2); this.water(g); this.wave(g, 0, t * 9, Hz + 40 + Math.sin(t * .9) * 1.6, .75);
    if (l === 1) { const yx = this.yx(), yy = Hz + 48 + Math.sin(t * 1.3) * 1.5; spr(g, 'hnb/yane0', yx, yy, .56); g.save(); g.beginPath(); g.rect(yx - 90, yy - 31, 180, 35); g.clip(); for (const c of this.C) c.draw(g); g.restore(); spr(g, 'hnb/yane1', yx, yy, .56, Math.sin(t * 1.1) * .012); } const near = n => n.y > this.by - 4; for (const n of this.lamps) if (!near(n)) this.drift(g, n);
    this.wave(g, 1, -t * 12, this.by - 4 + Math.sin(t * 1.1 + 1) * 2, .8); if (l > 1) { for (const [i, a] of this.A.entries()) if (this.boats[i]) a.draw(g); this.banner(g); for (const b of this.boats) this.vessel(g, b); this.wave(g, 0, t * 15 + 40, this.by + 30 + Math.sin(t * 1.2 + 2) * 2, .6); if (this.taker) { this.vessel(g, this.taker); this.wave(g, 1, t * 10 + 90, this.taker.y + 26 + Math.sin(t * 1.3 + 1) * 2, .7); } }
    for (const n of this.lamps) if (near(n)) this.drift(g, n);
    for (const u of this.up1) { g.save(); g.globalCompositeOperation = 'lighter'; g.drawImage(light(PALE), u.x - 13, u.y - 13, 26, 26); g.restore(); spr(g, 'hnb/t' + (u.o.k ?? (HUE.indexOf(u.c) + 4) % 4), u.x, u.y, .42, Math.sin(u.t * 20) * .2); }
    if (l === 1) { spr(g, 'hnb/bank', 0, V.h + 2); for (const a of this.A) a.draw(g); } else for (const c of this.cho) this.lantern(g, c);
    for (const b of [...this.balls.values()].slice(0, 2)) if (b.t > .28) { const R = 16 + Math.min(1, (b.t - .28) / 1.5) * 44; g.save(); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 2; i++) g.drawImage(light(i ? PALE : b.c), b.x - R * (2 - i), b.y - R * (2 - i), R * 2 * (2 - i), R * 2 * (2 - i)); g.restore(); }
    if (this.chart) this.map(g); this.fg.draw(g); this.string(g); if (this.fly) { const f = this.fly; shine(g, f.x, f.y, 105 * f.s, '#FFB45C', .75); this.lamp(g, f.x, f.y, f.s, f.k, f.v); } this.fx.draw(g); if (l === 4) this.danBtn(g); if (!this.busy2 || this.show2) this.hint(g); if (this.pk) this.danPick(g);
  }
  /** 波の帯。下のふちを、すかしながら消す */
  wave(g, i, x, y, a) { this.soft ||= [0, 1].map(k => { const im = mip('hnb/w' + k, 1); if (!im) return null; const c = canvas(im.width, im.height), q = c.getContext('2d'), l = q.createLinearGradient(0, 0, 0, im.height); q.drawImage(im, 0, 0); [[0, 1], [.3, .9], [.62, .42], [1, 0]].forEach(([p, a]) => l.addColorStop(p, `rgba(0,0,0,${a})`)); q.globalCompositeOperation = 'destination-in'; q.fillStyle = l; q.fillRect(0, 0, c.width, c.height); return c; }); const c = this.soft[i], R = rect('hnb/w' + i); if (!c) return (this.soft = null); let q = x % 131; if (q > 0) q -= 131; g.save(); g.globalAlpha *= a; g.drawImage(c, q + R[0], y + R[1], R[2], R[3]); g.restore(); }
  wash() { const c = this.amb, k = c.map(v => Math.round(v / 40)).join(); if (this.wk !== k || !this.wc) { this.wk = k; const m = Math.max(...c, 1); this.wc ||= canvas(48, 48); const q = this.wc.getContext('2d'), l = q.createRadialGradient(24, 24, 0, 24, 24, 24), s = c.map(v => Math.round(v / m * 255)); q.clearRect(0, 0, 48, 48); [1, .62, .34, .15, .045, 0].forEach((a, i) => l.addColorStop(i / 5, `rgba(${s},${a})`)); q.fillStyle = l; q.fillRect(0, 0, 48, 48); } return this.wc; }
  /** 星を描く。mode 1 は、川にうつった光 */
  show(g, mode) {
    const M = g.getTransform(), k = M.a, Hz = this.Hz, t = this.t, body = []; g.save(); g.globalCompositeOperation = 'lighter'; const n = this.B.reduce((a, b) => a + b.s.length, 0), skip = mode === 1 && n > 240 ? (n > 480 ? 4 : 2) : 1, thin = n > 420;
    for (const b of this.B) {
      if (mode !== 1 && !!b.front !== (mode === 2)) continue; const dim = 1 / (1 + this.B.reduce((a, o) => o === b ? a : a + o.s.length * clamp(1.15 - Math.hypot(o.x - b.x, o.y - b.y) / (o.R + b.R)), 0) / 55);
      if (mode !== 1 && b.t < .34 && b.R > 24) { const q = b.t / .34, R = Math.min(105, b.R) * (.9 + q * 1.1); g.globalAlpha = (1 - q) * .5 * b.v * b.fl; g.drawImage(light(b.c), b.x - R, b.y - R, R * 2, R * 2); g.globalAlpha = (1 - q) ** 2 * .8 * b.fl; g.drawImage(light(PALE), b.x - R * .5, b.y - R * .5, R, R); }
      for (let i = 0; i < b.s.length; i += skip) {
        const s = b.s[i], q = b.t - (s.d || 0); if (q < 0 || q > s.L) continue; const u = q / s.L; let a = u > .55 ? 1 - ((u - .55) / .45) ** 1.6 : 1; if (s.tw && u > .4) a *= .3 + .7 * Math.abs(Math.sin(q * s.tw + i * 1.9)); const at = q => { const e = 1 - Math.exp(-s.k * q); let X = b.x + (s.X || 0) + s.x * e, Y = b.y + (s.Y || 0) + s.y * e + s.g * (q - e / s.k); if (s.w) { const r = s.w * Math.min(1, q * 1.4); X += Math.cos(q * s.wr + s.wp) * r; Y += Math.sin(q * s.wr + s.wp) * r; } return [X, Y]; };
        const [X, Y] = at(q), c = s.c2 && u > s.h ? s.c2 : s.c, z = s.s * (1 + s.z * .2) * (.35 + .65 * Math.min(1, q * 9)) * (1 - Math.max(0, u - .7) * 1.4);
        if (mode === 1) { const y = Hz + 6 + (Hz - Y) * .46; if (y < Hz + 6 || y > V.h) continue; const w = Math.sin(y * .23 + t * 3.1) * 3.4, r = 9 * z + 3; g.globalAlpha = a * .4 * dim * (1 - (y - Hz) / 420); g.drawImage(light(c), X + w - r * 1.9, y - r * .62, r * 3.8, r * 1.24); continue; }
        const r = 15 * z; g.globalAlpha = a * .8 * dim; g.drawImage(light(c), X - r, Y - r, r * 2, r * 2);
        if (s.T) { const T = Math.min(s.T, q), m = thin ? Math.min(2, s.q || 1) : s.q || 1; let [px, py] = [X, Y]; const im = petal(4, c); if (im) for (let j = 1; j <= m; j++) { const [x2, y2] = at(q - T * j / m), d = Math.hypot(px - x2, py - y2); if (d > .6) { const cs = (px - x2) / d, sn = (py - y2) / d, w = 2.5 * z * (1 - (j - 1) / m * .75); g.globalAlpha = a * .7 * dim ** .6 * (1 - (j - 1) / m * .7); g.setTransform(k * -sn * w / 8, k * cs * w / 8, k * -cs * d / 40, k * -sn * d / 40, M.e + k * (px + x2) / 2, M.f + k * (py + y2) / 2); g.drawImage(im, -12, -26, 24, 52); } px = x2; py = y2; } g.setTransform(M); }
        body.push(s.p, c, X, Y, z, a, s.T || s.p === 0 ? Math.atan2(...(([x, y]) => [Y - y, X - x])(at(Math.max(0, q - .03)))) + TAU / 4 : i);
      }
    } g.globalCompositeOperation = 'source-over'; if (mode !== 1) for (let i = 0; i < body.length; i += 7) { const p = body[i] === 4 ? 1 : body[i], im = petal(p, body[i + 1]); if (!im) continue; const R = rect('hnb/p' + p), z = body[i + 4] * (p === 1 ? .42 : p === 0 ? .52 : .5) * (body[i] === 4 ? .6 : 1), a = body[i + 6], cs = Math.cos(a) * z * k, sn = Math.sin(a) * z * k; g.globalAlpha = body[i + 5]; g.setTransform(cs, sn, -sn, cs, M.e + k * body[i + 2], M.f + k * body[i + 3]); g.drawImage(im, R[0], R[1], R[2], R[3]); } g.setTransform(M); g.restore();
  }
  water(g) {
    const Hz = this.Hz, im = mip('hnb/town', 1), R = rect('hnb/town'); g.save(); g.beginPath(); g.rect(0, Hz + 4, W, V.h - Hz); g.clip();
    // 町が、さかさまに うつる。横に細く切って ゆらす
    if (im) { const n = 14, H = 92, k = im.height / R[3], h = -R[1] / n; for (let i = 0; i < n; i++) { const y = Hz + 5 + i * H / n; g.globalAlpha = .34 * (1 - i / n) ** 1.2; g.drawImage(im, 0, (-R[1] - (i + 1) * h) * k, im.width, h * k, Math.sin(this.t * 1.7 + i * .9) * (1 + i * .3), y + H / n, W, -H / n - .4); } }
    this.show(g, 1); const L = this.last, m = Math.max(...this.amb) / 255; if (L && m > .03) { g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) { g.globalAlpha = m * .24 * (1 - i / 7); g.drawImage(this.wash(), L.x - 70 - i * 9 + Math.sin(this.t * 2 + i) * 6, Hz + i * 27, 140 + i * 18, 34); } } g.restore();
  }
  /** 玉をのせた船（★3は、10のいかだ） */
  vessel(g, b) {
    const x = this.bx(b), y = this.byy(b) + (b.kick || 0), r = Math.sin(this.t * 1.1 + b.x) * .016, num4 = this.e?.op === '×' && this.e.a; g.save(); g.translate(x, y); g.rotate(r); if (b.raft) spr(g, 'hnb/ika', 0, 0);
    for (const s of b.sh) if (s.on) { const p = this.seat(b, s.i), k = s.sq.x * .035; spr(g, 'hnb/t' + (s.k ?? b.k), p.x, p.y, p.z || .58, 0, 1 + k, 1 - k); if (num4) num(g, num4, p.x, p.y + 1.2, 13, '#FFFFFF', .19); else if (s.i < (b.ten || 0)) num(g, 10, p.x, p.y + 1, 22 * (p.z || .58), '#FFFFFF', .19); } if (!b.raft) spr(g, 'hnb/fune', 0, 6); g.restore();
  }
  /** 式を書いた幕 */
  banner(g) {
    const E = this.eq; if (!E) return; const k = 1 - E.y.x; if (k < .02) return; g.save(); g.translate(W / 2, this.my + E.y.x * 30 + Math.sin(this.t * 1.5) * 1.4); g.scale(1, k); g.rotate(Math.sin(this.t * .9) * .006); spr(g, 'hnb/maku', 0, 0); const P = this.eqx(); for (const p of P) { if (p.s == null) continue; if (typeof p.s === 'string') { g.save(); g.translate(p.x, 2); glyphOp(g, p.s, INKS[4]); g.restore(); } else num(g, p.s, p.x, 2, 35, INKS[p.c], .155); }
    const b = P.at(-1), q = E.sq.x * .03, on = E.ans != null; g.save(); g.translate(b.x, 2); g.scale(1 + q, 1 - q); stamp(g, 'hbx' + on, -28, -26, 56, 52, c => { c.fillStyle = on ? '#FFE9A8' : '#FFF1CC'; c.strokeStyle = '#E0A03A'; c.lineWidth = 2.6; c.beginPath(); c.roundRect(-21, -19, 42, 38, 7); c.fill(); c.stroke(); }); if (on) num(g, E.ans, 0, 1, E.ans > 99 ? 20 : E.ans > 9 ? 27 : 32, '#C2571B', .16); else if (!this.busy2) { g.globalAlpha = .35 + .25 * Math.sin(this.t * 4); g.fillStyle = '#F6B93B'; g.beginPath(); g.roundRect(-14, -12, 28, 24, 5); g.fill(); } g.restore(); g.restore();
  }
  /** 上がった数だけ、空にのこる花。数が、あとから見てもわかるように */
  flowers(g) { for (const m of this.marks) { const k = ease.back(clamp((m.t - .22) * 3)) * (1 - clamp(m.bye || 0)) * (1 + Math.sin(this.t * 2.4 + m.n) * .035); if (k <= .01) continue; if (m.no) { g.save(); g.globalAlpha = clamp(1.2 - m.t * .5) * .8; const im = petal(3, '#5B6AB8'), R = rect('hnb/p3'), z = m.r / 13 * k * .8; if (im) g.drawImage(im, m.x + R[0] * z, m.y + R[1] * z, R[2] * z, R[3] * z); g.restore(); continue; } shine(g, m.x, m.y, m.r * 1.5 * k, m.c, .75); const im = petal(3, m.c), R = rect('hnb/p3'), z = m.r / 13 * k * .78; if (im) { g.save(); g.translate(m.x, m.y); g.rotate(Math.sin(this.t + m.n) * .08); g.drawImage(im, R[0] * z, R[1] * z, R[2] * z, R[3] * z); g.restore(); } num(g, m.n, m.x, m.y, m.r * .62 * k, '#FFFFFF', .17); } }
  lamp(g, x, y, s, k, v, sq = 0, dai = 0) { if (dai) spr(g, 'hnb/dai', x, y, s, 0, 1 + sq, 1 - sq); spr(g, 'hnb/cho' + k, x, y, s, 0, 1 + sq, 1 - sq); num(g, v, x, y + 1 * s, (v > 99 ? 35 : v > 9 ? 47 : 55) * s, '#C23A2B', .155); }
  lantern(g, c) { if (c.gone) { const u = (this.t - c.gone) * 1.8; if (u < 1) { g.save(); g.globalAlpha *= 1 - u; spr(g, 'hnb/dai', c.x, this.ay + u * 7, c.s); g.restore(); } return; } if (c.in.x > 2.4) return; const y = this.ay + c.in.x * 120 + Math.sin(this.t * 1.7 + c.i * 1.3) * 3, x = c.x, r = Math.sin(this.t * 1.2 + c.i) * .03, hot = this.miss > 1 && c.v === this.e?.n; shine(g, x, y, 104 * c.s * (hot ? 1.15 + .1 * Math.sin(this.t * 5) : 1), '#FFB45C', hot ? .95 : .55 + .06 * Math.sin(this.t * 7 + c.i * 2)); g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .34; g.drawImage(light('#FFB45C'), x - 74 * c.s, y + 38 * c.s, 148 * c.s, 54); g.restore(); g.save(); g.translate(x, y); g.rotate(r); this.lamp(g, 0, 0, c.s, c.k, c.v, c.sq.x * .035, 1); g.restore(); }
  /** 上に張った、ちょうちんの列。答えがわかるたびに、1つずつ明るくなる */
  hook(i) { const x = this.lx(i * 2 + 1), y0 = V.top + 6; return { x, y: y0 + 34 - ((x - W / 2) / (W / 2)) ** 2 * 30 + 20 }; }
  lx(i) { const n = this.lv.n > 1 ? this.N * 2 : 8; return W / 2 + (i - (n - 1) / 2) * (n > 6 ? 35 : 45); }
  string(g) {
    const y0 = V.top + 6, f = x => y0 + 34 - ((x - W / 2) / (W / 2)) ** 2 * 30, l = this.lv.n; g.save(); g.strokeStyle = '#2A2348'; g.lineWidth = 2; g.beginPath(); for (let x = -4; x < W + 6; x += 14) g.lineTo(x, f(x)); g.stroke(); g.restore();
    for (let i = 0; i < (l > 1 ? this.N * 2 : 8); i++) { const x = this.lx(i), j = i >> 1, o = i % 2 && l > 1 ? this.got[j] : null, dim = i % 2 && l > 1 && !o; if (o) { if (o.gone) continue; const h = this.hook(j); shine(g, h.x, h.y, 42, '#FFB45C', .7); this.lamp(g, h.x, h.y, .42, o.k, o.v, o.sq.x * .04); continue; } g.save(); g.translate(x, f(x)); g.rotate(Math.sin(this.t * 1.4 + i * .9) * .1); if (!dim) shine(g, 0, 18, 26, i % 4 ? '#FFC987' : '#FF8A5C', .42); if (dim) { const im = memoize('dim', () => dyed('hnb/mini1', ['#8286AE', '#62668F'])), R = rect('hnb/mini1'); if (im) g.drawImage(im, R[0] * 1.02, 17 + R[1] * 1.02, R[2] * 1.02, R[3] * 1.02); } else spr(g, 'hnb/mini' + (i % 4 ? 1 : 0), 0, 18, .86); g.restore(); }
  }
  /** ★1。川をさわると、灯ろうが浮いて流れていく */
  drift(g, n) { const u = n.t / 14, a = Math.min(1, n.t * 4) * clamp((14 - n.t) * .6), k = ease.back(clamp(n.t * 3)); if (a <= 0) return; g.save(); g.globalAlpha *= a; shine(g, n.x, n.y - 14 * n.s, 190 * n.s, '#FFA94A', .8); g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha *= .4; g.drawImage(light('#FFB45C'), n.x - 60 * n.s, n.y + 14 * n.s, 120 * n.s, 110 * n.s); g.restore(); g.translate(n.x, n.y + Math.sin(this.t * 1.8 + n.p) * 1.6); g.rotate(Math.sin(this.t * 1.3 + n.p) * .05); spr(g, 'hnb/dai', 0, -14 * n.s, n.s * k); spr(g, 'hnb/cho' + n.k, 0, -14 * n.s, n.s * k); g.restore(); }
  grid(g) { for (const s of this.stars) { const k = s.s.x; if (k < .03) continue; const c = COLS[(s.r * 3) % 8], im = petal(2, s.on ? c : '#5B6AB8'), R = rect('hnb/p2'), z = k * s.w / 40 * 1.05; if (!im) continue; if (s.on) shine(g, s.x, s.y, s.w * .7, c, 1); g.save(); g.translate(s.x, s.y); g.rotate(Math.sin(this.t + s.x + s.r) * .06); g.scale(z, z); g.drawImage(im, R[0], R[1], R[2], R[3]); g.restore(); } }
  map(g) { const m = memo.kuku || {}, a = this.chart.a.x, w = 35, x0 = W / 2 - w * 4 + 10, y0 = this.sky[0] + 62, h = Math.min(35, (V.h - V.bot - 40 - y0) / 9); g.save(); g.globalAlpha = clamp(a) * .5; g.fillStyle = '#0C1138'; g.fillRect(0, 0, W, V.h); g.globalAlpha = clamp(a); for (let i = 1; i <= 9; i++) { num(g, i, x0 + (i - 1) * w, y0 - 30, 18, '#DDE4FF', .16); if (memo.dan === i) shine(g, x0 - 31, y0 + (i - 1) * h, 24, GOLD, .8); num(g, i, x0 - 31, y0 + (i - 1) * h, memo.dan === i ? 22 : 18, memo.dan === i ? GOLD : '#DDE4FF', .16); } for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) { const n = m['' + (r + 1) + (c + 1)] || 0, k = clamp(this.chart.t * 6 - r * .7 - c * .1), x = x0 + c * w, y = y0 + r * h, im = petal(2, n ? (n > 2 ? GOLD : n > 1 ? '#FFDF9A' : '#9FD8FF') : '#4C5AA6'), R = rect('hnb/p2'); if (!im || k <= 0) continue; if (n) shine(g, x, y, 20, n > 1 ? GOLD : SKYB, 1); const z = (n ? .95 : .5) * ease.back(k); g.drawImage(im, x + R[0] * z, y + R[1] * z, R[2] * z, R[3] * z); } g.restore(); }
  hint(g) {
    if (this.balls.size || this.pk) return; const l = this.lv.n;
    if (this.show2 || l === 1) { const w = this.show2 ? 1.2 : this.first ? 1.5 : 4, t = Math.min(this.idle.t, this.show2 ? this.t - this.showT : 99) - w; if (t < 0) return; const i = Math.floor(t / 1.5) % 3; point(g, [120, 270, 190][i], lerp(this.sky[0], this.sky[1], [.5, .3, .7][i]), t); return; }
    // ★2 は、1問目と まちがえた後だけ すぐ正しい札。ほかは、先に玉を数えて見せる。★3・★4 は、2回まちがえるまで、札の上を行き来するだけ
    if (this.busy2) return; const L = this.cho.filter(c => !c.out && !c.lit), ok = t => { const c = L.find(c => c.v === this.e.n); if (c) point(g, c.x, this.ay + 6, t); }; if (!L.length) return;
    if (l === 2) { const h = this.nud.ask(this.idle.t, this.n < 2 || this.miss); if (!h) return; if (h[0] === 'ans') return ok(h[1]); const S = this.shells(), q = S[Math.floor(h[1] / 1.5) % (S.length || 1)]; if (q) { const p = this.at(q.b, q.s.i); point(g, p.x, p.y + 3, h[1]); } return; }
    const t = this.idle.t - (this.first ? 1.5 : 5); if (t < 0) return; if (this.miss > 1) ok(t); else sweep(g, L.map(c => [c.x, this.ay + 6]), t);
  }
}
/** ＋ − × ＝ を、紙を切った形で描く */
function glyphOp(g, op, c) { g.save(); if (op === '×') g.rotate(TAU / 8); g.fillStyle = c; g.beginPath(); if (op === '=') { g.roundRect(-9.5, -7.6, 19, 5, 1.6); g.roundRect(-9.5, 2.6, 19, 5, 1.6); } else { g.roundRect(-10.5, -2.7, 21, 5.4, 1.6); if (op !== '-') g.roundRect(-2.7, -10.5, 5.4, 21, 1.6); } g.fill(); g.restore(); }
