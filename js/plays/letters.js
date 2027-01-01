// もじのえ。白い紙の文字を指でぬると、文字がそのまま絵になる ／ 50音の表から選ぶ ／ 自分の名前
import { V, W, spr, mip, rect, canvas, shelf, load, drop, has, clamp, lerp, ease, rnd, pick, shuffle, sp, spring, Co, TAU } from '../stage.js';
import { Actor, castFiles } from '../actors.js';
import * as snd from '../sound.js';
import { fx, say, note, talkLeft } from '../sound.js';
import { app } from '../app.js';
import { set, save, memo, remember } from '../store.js';
import { Level } from '../level.js';
import { Fx, Idle, pointer } from './common.js';
import { ink, paperText, strokes, stamp, card, width } from '../text.js';
import { SETS, TINY, DARK, BLANK, OFF, RISE, CLIP, ROW, ROWD, ROWJ, RC, kata } from './letters-data.js';

const ROMA = Object.fromEntries(('あa いi うu えe おo かka きki くku けke こko さsa しshi すsu せse そso たta ちchi つtsu てte とto なna にni ぬnu ねne のno はha ひhi ふfu へhe ほho まma みmi むmu めme もmo やya ゆyu よyo らra りri るru れre ろro わwa をwo んnn'
  + ' がga ぎgi ぐgu げge ごgo ざza じji ずzu ぜze ぞzo だda ぢji づzu でde どdo ばba びbi ぶbu べbe ぼbo ぱpa ぴpi ぷpu ぺpe ぽpo ぁa ぃi ぅu ぇe ぉo'
  + ' きゃkya きゅkyu きょkyo しゃsha しゅshu しょsho ちゃcha ちゅchu ちょcho にゃnya にゅnyu にょnyo ひゃhya ひゅhyu ひょhyo みゃmya みゅmyu みょmyo りゃrya りゅryu りょryo ぎゃgya ぎゅgyu ぎょgyo じゃja じゅju じょjo ぢゃja ぢゅju ぢょjo びゃbya びゅbyu びょbyo ぴゃpya ぴゅpyu ぴょpyo').split(' ').map(s => [s.replace(/[a-z]+/, ''), s.match(/[a-z]+/)[0]]));
export { kata };
/** 名前を、声の1音ずつに分ける。「しょうた」は しょ・う・た。のばす音は前の音の母音、「っ」は声なし */
export const morae = s => { const o = []; for (const c of s) { const p = o[o.length - 1]; if (p && ROMA[p.c + c]) p.c += c; else o.push({ c, before: p }); } for (const m of o) m.r = m.c === 'ー' ? m.before?.r?.match(/[aiueo]$/)?.[0] : ROMA[m.c]; return o; };
const PR = 2;   // ぬりあとの細かさ
const CLOSER = .8;
/** 字の線を、紙の座標にする */
const lines = ch => strokes(ch).map(s => s.map(q => [(q[0] - 50) * 2.3, (q[1] - 50) * 2.3, 0]));
const TWIN = { shi: [54, -6, .52] };   // カタカナの横に出す、ひらがなの絵の [場所, 大きさ]。ふつうは [82, -4, .56]
const NUM = { 1: 'いち', 2: 'に', 3: 'さん', 4: 'よん', 5: 'ご', 6: 'ろく', 7: 'なな', 8: 'はち', 9: 'きゅう', 0: 'ぜろ' };
const PALS = ['duck', 'dog', 'rabbit', 'monkey', 'bear', 'panda', 'frog', 'elephant'], THING = ['pic/ichigo', 'pic/ringo', 'pic/hiyoko', 'pic/tentoumushi', 'pic/onigiri', 'pic/tomato'];

/** 白い紙で描いた絵を、ほしい色に染める。影の濃さは変えない */
const TN = shelf(17e6);
function tinted(n, hex) {
  const id = n + hex; let c = TN.get(id); if (c) return c;
  const im = mip(n, 1); if (!im) return null;
  c = canvas(im.width, im.height); const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data, [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255 / .905);
  for (let i = 0; i < p.length; i += 4) { p[i] *= r; p[i + 1] *= g; p[i + 2] *= b; }
  x.putImageData(d, 0, 0); return TN.set(id, c);
}
const part = (g, n, hex, x, y) => { const im = tinted(n, hex), R = rect(n); if (im) g.drawImage(im, x + R[0], y + R[1], R[2], R[3]); };

// ---- どの字を出すか
const book = () => { const B = memo.letters ||= { set: ['h', 'h', 'h', 'h', 'k', 'j'][set.age] || 'h' };   // はじめに開く組。小1は カタカナ、小2は 漢字
  for (const k in SETS) B[k] ||= { i: 0, d: {} }; return B; };
const today = () => new Date().toDateString();
const bag = {};
/** 次の字。「ばらばら」では、まだ ぬっていない字を先に、同じ字が続かないように選ぶ */
function follow(k, i) {
  const S = SETS[k], d = book()[k].d; if (set.order !== 'r') return (i + 1) % S.length;
  const b = bag[k] ||= []; if (!b.length) b.push(...shuffle(S.map((_, j) => j)).sort((x, y) => (d[S[y].r] || 0) - (d[S[x].r] || 0)));
  const j = b.pop(); return j === i ? follow(k, i) : j;
}
const PART = r => ['_0', '_1', '_b', '_f'].map(s => 'let/' + r + s).filter(rect);
const pics = l => [...(l.plain ? ['let/' + l.img + '_0', ...(l.pal ? PART(l.pal).slice(1) : []), ...(l.count ? [THING[l.count % THING.length]] : []), ...(l.pic || []).map(p => p[0])] : PART(l.img))];
const voices = l => [l.say, l.word].filter(Boolean), own = l => { const [a, b] = l.snd.split(':'); return a === 'f' ? 'fx_' + b : b; };
let plan = null;   // files() で決めた最初の字と、見に来る動物を、constructor でも使う
const start = o => { const B = book(), k = SETS[o.set] ? o.set : B.set, S = SETS[k], j = o.l ? S.findIndex(l => l.r === o.l || l.ch === o.l) : -1; return { k, i: j >= 0 ? j : set.order === 'r' ? follow(k, -1) : B[k].i % S.length, name: !o.l && !o.set && set.name, pal: pick(PALS), o }; };

// ---- 絵になった字の、動き。t は始まってからの秒
const MOVE = {
  hop: t => { const q = Math.exp(-t * 1.6), a = Math.abs(Math.sin(t * 8.4)); return { y: -a * 44 * q, sy: 1 + (a - .45) * .12 * q, sx: 1 - (a - .45) * .1 * q }; },
  shake: t => { const q = Math.exp(-t * 2.4); return { r: Math.sin(t * 36) * .1 * q, x: Math.sin(t * 41) * 7 * q }; },
  sway: t => ({ r: Math.sin(t * 6.4) * .2 * Math.exp(-t * 1.3), x: Math.sin(t * 6.4) * 14 * Math.exp(-t * 1.3) }),
  swing: t => ({ r: Math.sin(t * 5.6) * .34 * Math.exp(-t * 1.1), py: -110 }),
  slither: t => { const q = Math.exp(-t * 1.1); return { x: Math.sin(t * 9) * 26 * q, r: Math.sin(t * 9 + 1.2) * .13 * q, k: Math.cos(t * 9) * .22 * q }; },
  crawl: t => { const q = Math.exp(-t * 1.2), a = Math.sin(t * 10); return { sx: 1 + a * .13 * q, sy: 1 - a * .1 * q, x: Math.sin(t * 5) * 18 * q }; },
  float: t => { const q = Math.exp(-t * .9); return { y: -Math.sin(Math.min(1, t / 1.5) * Math.PI) * 52, r: Math.sin(t * 5) * .12 * q }; },
  pulse: t => { const q = Math.exp(-t * 1.9), a = Math.sin(t * 13); return { sx: 1 + a * .17 * q, sy: 1 + a * .17 * q }; },
  spin: t => ({ r: TAU * ease.io(clamp(t / 1.05)), y: -Math.sin(clamp(t / 1.05) * Math.PI) * 26 }),
  run: t => { const a = clamp(t / .62), b = clamp((t - .7) / .7), q = Math.abs(Math.sin(t * 19)); return { x: t < .66 ? 470 * a * a - 26 * Math.sin(a * Math.PI) : -470 * (1 - ease.out(b)), y: -q * 12 * (1 - b), r: (1 - b) * .1 }; },
  launch: t => { const a = clamp((t - .28) / .7), b = clamp((t - 1.1) / .8); return { y: t < 1.05 ? -a * a * 760 : 620 * (1 - ease.out(b)), x: t < .3 ? Math.sin(t * 60) * 5 : 0, sy: t < .28 ? .93 : 1 }; },
  chomp: t => { const q = Math.exp(-t * 1.3), a = Math.max(0, Math.sin(t * 13)); return { r: -a * .17 * q, sy: 1 - a * .1 * q, x: a * 20 * q }; },
};
const LAP = 1.35 / .62;   // 手本の指が、1画をなぞって消えるまでの秒
const LAST = { run: 1.5, launch: 2, spin: 1.1 };

const rs = (p, n) => { const L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const T = L.at(-1) || 1, o = []; let j = 0; for (let i = 0; i < n; i++) { const d = T * i / (n - 1); while (j < p.length - 2 && L[j + 1] < d) j++; const t = clamp((d - L[j]) / ((L[j + 1] - L[j]) || 1)); o.push([lerp(p[j][0], (p[j + 1] || p[j])[0], t), lerp(p[j][1], (p[j + 1] || p[j])[1], t)]); } return o; };
const box = L => { const x = L.flat().map(p => p[0]), y = L.flat().map(p => p[1]), a = Math.min(...x), b = Math.max(...x), c = Math.min(...y), d = Math.max(...y); return { x: (a + b) / 2, y: (c + d) / 2, s: Math.max(b - a, d - c, 30) }; };
/** 線 A が、手本 B から画ごとにどれだけ離れているか。大きさと場所のちがいは、そろえてから見る */
const gap = (A, B) => { const a = box(A), b = box(B), k = clamp(b.s / a.s, .6, 1.8); return A.map((s, i) => { const p = rs(s.map(([x, y]) => [(x - a.x) * k + b.x, (y - a.y) * k + b.y]), 20), q = rs(B[i], 20); return p.reduce((v, r, j) => v + Math.hypot(r[0] - q[j][0], r[1] - q[j][1]), 0) / 20; }); };
const mean = D => D.reduce((x, y) => x + y) / D.length;
/** 見ないで書いた線 A を、手本 B とくらべる。others は、まちがえやすい ほかの字の線。だめな画の番号か、-1 */
export function judge(A, B, others = []) {
  if (A.length !== B.length) return Math.min(A.length, B.length - 1);
  const D = gap(A, B), w = D.indexOf(Math.max(...D)), m = mean(D); if (D[w] > 40 || m > 27) return w;
  return others.some(O => O.length === A.length && mean(gap(A, O)) < m * CLOSER) ? w : -1;   // 「れ」と「わ」のように、ほかの字の方がはっきり近い時は、書き直す
}

export default class {
  static files(o) { plan = start(o); return ['let/bg_sky', 'let/bg_disk', 'let/bg_hill', 'home/cloud1', 'home/star', 'pnd/hand1', ...(plan.name ? [0, 1, 2, 3, 4, 5].map(i => 'let/cube' + i) : []), ...pics(SETS[plan.k][plan.i]), ...castFiles(['cat', plan.pal])]; }
  static sounds() { return ['mbox', 'bell', 'fx_brush', 'fx_tada', 'fx_flip', 'nutte', 'yatta', 'dekita', 'hiragana', 'katakana', 'gagigu', 'kanji', 'mite_kaku', 'oboete_kaku', 'namae_kaku', 'o_jun', 'o_jun2', 'o_bara', ...voices(SETS[plan.k][plan.i]), ...morae(set.name || '').filter(m => m.r).map(m => 'k_' + m.r)]; }
  constructor(o) {
    this.calm = 15; this.fx = new Fx(); this.bk = new Fx(); this.co = new Co(); this.idle = new Idle(6); this.t = 0; this.pens = new Set(); this.penT = -1; this.done = 0; this.mode = 'paint'; this.next = { sp: sp(0) }; this.lv = new Level('letters', [1, 1, 2, 3, 4]);
    this.cat = new Actor('cat', { s: .62, noTail: true }); this.pal = new Actor(plan.pal, { s: .3 }); this.palY = sp(1);
    this.B = book(); this.k_ = this.B.set = plan.k; this.nl = this.spell(); const S = this;
    this.buttons = [this.lv.button(0, { hide: () => S.mode === 'table' || !!S.name }),
      app.button('pen', 0, () => { if (S.prev || S.wait) return; say('namae_kaku'); S.go(S.nl[0]); }, { hide: () => S.mode === 'table' || !S.name || !S.nl.length }),
      this.tbtn = app.button('', 1, () => this.toggle(), { lone: 1, draw: (g, x, y, s) => this.mode === 'table' ? spr(g, 'ui/i_pen', x, y, s) : ink(g, 'あ', x, y, 23 * s, { w: .14 }) }),
      app.button('', 2, () => this.order(set.order === 'r' ? 'a' : 'r'), { press: 1, say: 'ながく おすと かわる', hide: () => S.mode === 'table' || !!S.name, draw: (g, x, y, s) => this.mark(g, x, y, s) })];
    this.prev = null; this.i = plan.i; this.show(plan.name && !o.l ? 'name' : plan.i);
  }
  layout() { this.k = clamp((V.h - 250) / 470, .98, 1.3); this.cx = W / 2; this.cy = V.top + (V.h - V.top) * .43; }
  get S() { return SETS[this.k_]; }
  /** 手本の指が出るまでの秒 */
  get t0() { return this.done < 2 ? 1.5 : 4; }
  /** なぞる順に並べた、名前の字。小さい字は、前の字といっしょの音で読む */
  spell() { const o = []; for (const m of morae(set.name || '')) [...m.c].forEach((c, j, a) => { const l = [...SETS.h, ...SETS.d].find(q => q.ch === c) || TINY[c], r = j < a.length - 1 ? ROMA[c] : m.r; if (l) o.push({ ...l, say: r && 'k_' + r }); }); return o; }
  get own() { return this.nl.includes(this.L); }
  entry(i) { return typeof i === 'number' ? this.S[i] : i; }
  /** ならび順の印。じゅんばんは まっすぐな矢印、ばらばらは 交わる矢印 */
  mark(g, x, y, s) { g.save(); g.translate(x, y); g.scale(s, s); g.lineWidth = 3.4; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#33262A'; g.beginPath(); if (set.order === 'r') { for (const q of [-1, 1]) { g.moveTo(-10, 6 * q); g.bezierCurveTo(0, 6 * q, 0, -6 * q, 9, -6 * q); g.moveTo(5, -6 * q - 4.4); g.lineTo(10, -6 * q); g.lineTo(5, -6 * q + 4.4); } } else for (const q of [-6, 0, 6]) { g.moveTo(-10, q); g.lineTo(q ? 3 : 10, q); if (!q) { g.moveTo(5, -4.6); g.lineTo(10.4, 0); g.lineTo(5, 4.6); } } g.stroke(); g.restore(); }
  order(o) { save({ order: o }); fx('flip'); say(o === 'r' ? 'o_bara' : 'hk'.includes(this.k_) ? 'o_jun' : 'o_jun2'); this.note = { s: o === 'r' ? 'ばらばら' : 'じゅんばん', t: 0 }; if (this.L) this.ahead(); }
  toggle() { this.mode = this.mode === 'table' ? 'paint' : 'table'; this.tid = null; fx('flip'); if (this.mode === 'table') this.thumbs(); }
  /** 表に並べる、ぬり終わった字の絵。大きな絵は、表に描いたら手放す */
  thumbs() { const h = this.k_ === 'h', D = this.B[this.k_].d, L = h ? this.S.map(l => 'let/m_' + l.r).filter(rect) : this.S.filter(l => l.pic && D[l.r]).flatMap(l => l.pic.map(p => p[0])); if (L.length) load(L).then(() => { this.tid = null; if (!h) this.th = L; }, () => { }); }
  onLevel() { if (this.L && !this.prev && !this.wait) { this.mode = 'paint'; this.show(this.own ? this.L : this.i, 1); } }
  /** 次の字の絵と声を、いまのうちに読んでおく */
  ahead() { if (!this.name) { const j = this.nl.indexOf(this.L); this.nx = j < 0 ? follow(this.k_, this.i) : this.nl[j + 1] || 'name'; } const l = this.entry(this.nx); this.ready = l === 'name' ? 1 : 0; const id = this.rid = {}; if (l !== 'name') Promise.all([load(pics(l)), snd.load(voices(l))]).then(() => { if (this.rid === id) this.ready = 1; }, () => { if (this.rid === id) this.ready = 2; }); }
  /** 使い終わった字の絵を手放す */
  using() { return new Set([...(this.L ? pics(this.L) : []), ...(this.nx != null && this.nx !== 'name' ? pics(this.entry(this.nx)) : [])]); }
  tidy() { const live = this.using(); drop((this.used || []).filter(n => !live.has(n))); this.used = [...live]; }
  show(i, again) {
    this.layout(); this.a = sp(this.prev || again ? 1 : 0); this.live = 0; this.p = [sp(0), sp(0)]; this.wob = sp(0); this.act = null; this.fill = 0; this.next.on = false; this.co.clear(); this.idle.touch(); this.ws = []; this.pk = 0; this.see = 0; this.help = 0; this.cnt = 0; this.pens.clear(); this.pal.eyes = 'open';
    if (i === 'name') {
      const end = this.own; if (end) remember('nameDay', today());   // 名前を なぞり終わって、積み木にもどってきた
      this.name = morae(set.name).map(({ c, r }, j) => ({ c, r, s: sp(0), h: sp(0), on: end, i: j })); this.L = null; this.bgc = ['#FBE6B4', '#FDF2D0', '#F4D48A']; this.nx = this.nl.length && memo.nameDay !== today() ? this.nl[0] : this.i; this.ahead();
      this.co.run((function* () { for (const b of this.name) { b.s.to = 1; fx('stick', { v: .4, rate: .9 + b.i * .07 }); yield .16; } if (!end) return; yield .5; yield () => !talkLeft(); say('yatta'); fx('tada', { v: .4 }); this.fx.rain(26); for (const b of this.name) { b.h.v += 9; note('mbox', [60, 64, 67, 72, 76, 79][b.i % 6], { v: .5 }); yield .12; } yield .8; this.next.on = true; }).bind(this)()); return;
    }
    this.name = null; const l = this.L = this.entry(i); if (typeof i === 'number') { this.i = i; this.B[this.k_].i = i; remember('letters', this.B); } this.bgc = l.bg; const R = rect(`let/${l.img}_0`);
    if (this.mask) this.mask.width = 0; this.mask = canvas(R[2] * PR, R[3] * PR); this.mx = this.mask.getContext('2d'); this.mx.lineCap = this.mx.lineJoin = 'round'; this.mx.strokeStyle = '#000'; this.R = R; this.dirty = true;
    this.S_ = lines(l.ch).map(p => ({ p, done: false })); this.pts = this.S_.flatMap(s => s.p); this.lastS = 0; this.dots(); this.mem = this.lv.n > 3 ? 1 : 0; this.see = this.mem && this.lv.q < 1; this.memA = this.mem && !this.see ? 1 : 0; if (this.see) this.mem = 2; if (!again || !this.ready) this.ahead();   // 星4は、はじめは小さな手本を見ながら、できたら覚えて書く
    this.co.run((function* () {
      yield .3; yield () => !talkLeft(); const how = this.mem && (this.see ? 'mite_kaku' : 'oboete_kaku'); if (how && how !== this.told) { this.told = how; say(how); yield .3; yield () => !talkLeft(); yield .1; }
      const v = this.mem ? l.word || l.say : l.say; if (v) say(v); else fx('clap', { v: .5 }); this.wob.v += 2; if (this.mem === 1) { yield 1.9; this.mem = 2; fx('swishU', { v: .4 }); }
    }).bind(this)());
  }
  /** 大きな画用紙は、待たずに手放す。iPhoneは、canvas の合計に上限がある */
  leave() { for (const c of [this.mask, this.col, this.tb]) if (c) c.width = 0; TN.clear(); }
  get cur() { return this.S_.find(s => !s.done); }
  /** いまの1画の、点々の道しるべ */
  dots() { const s = this.cur, o = this.G = []; if (!s) return; let d = 0; s.p.forEach((p, i) => { if (i) d += Math.hypot(p[0] - s.p[i - 1][0], p[1] - s.p[i - 1][1]); if (i && d < 15) return; d = i ? d - 15 : 0; o.push(p); }); const e = s.p.at(-1); if (o.at(-1) !== e) { if (o.length > 2 && Math.hypot(o.at(-1)[0] - e[0], o.at(-1)[1] - e[1]) < 8) o.pop(); o.push(e); } }
  /** 毛の筋が見える筆。b は指ごとの筆のようす { a: 向き, d: 進んだ長さ, e: 毛ごとの長さのちがい } */
  brush(ax, ay, bx, by, r, b) {
    const m = this.mx, R = this.R, L = Math.hypot(bx - ax, by - ay), P = (x, y) => [(x - R[0]) * PR, (y - R[1]) * PR];
    if (L < 1.5) { if (b.d) return; for (let i = 0; i < 22; i++) { const a = i * 2.4, q = Math.sqrt(i / 22) * r * .84; m.beginPath(); m.arc(...P(ax + Math.cos(a) * q, ay + Math.sin(a) * q * .92), (r * .2 + b.e[i % 17] * .22) * PR, 0, TAU); m.fill(); } return; }
    const t = Math.atan2(by - ay, bx - ax); b.a = b.a == null ? t : b.a + Math.atan2(Math.sin(t - b.a), Math.cos(t - b.a)) * Math.min(1, L / 16); b.d += L; const c = Math.cos(b.a), s = Math.sin(b.a);
    for (let i = 0; i < 17; i++) {
      const o = (i / 8 - 1), h = o * r, w = Math.abs(o), e = b.e[i], E = e * .8 + 2 - w * 5, [x, y] = P(ax - s * h - c * 3, ay + c * h - s * 3), [u, v] = P(bx - s * h + c * E, by + c * h + s * E);
      if (w <= .6) { m.lineWidth = r * .2 * PR; m.beginPath(); m.moveTo(x, y); m.lineTo(u, v); m.stroke(); continue; }
      const n = Math.max(1, Math.ceil(L / 4)); for (let k = 0; k < n; k++) { const z = clamp((2.15 - w * 1.9 - Math.sin((b.d - L + L * (k + .5) / n) * .045 + e * 5)) * 1.9); if (z < .06) continue; m.lineWidth = r * .13 * PR * z; m.beginPath(); m.moveTo(lerp(x, u, k / n), lerp(y, v, k / n)); m.lineTo(lerp(x, u, (k + 1) / n), lerp(y, v, (k + 1) / n)); m.stroke(); }   // かすれは、はしほど細く
    }
  }
  /** 道にそって、k から e の点までを、ひと息にぬる */
  along(P, k, e) { const m = this.mx, R = this.R; m.lineWidth = (this.L.fat ? this.L.fat * 1.25 : 35) * PR; m.beginPath(); for (let j = k; j <= e; j++) m[j === k ? 'moveTo' : 'lineTo']((P[j][0] - R[0]) * PR, (P[j][1] - R[1]) * PR); m.stroke(); for (let j = k; j <= e; j++) P[j][2] = 1; this.dirty = true; }
  /** 1画がほとんどぬれたら、残りを筆でひと息にぬって仕上げる */
  *finish(s) {
    s.done = true; this.dots(); const i = this.S_.indexOf(s), P = s.p, n = P.length; note('bell', [72, 76, 79, 84][i] || 84, { v: .22 }); this.pal.hop(.5);
    for (let k = 0; k < n - 1;) { const e = Math.min(n - 1, k + Math.max(2, Math.ceil(n / 14))); this.along(P, k, e); k = e; yield .016; }
  }
  /** ぬれた割合に合わせて、音が上がっていく */
  tick() { const n = this.pts.reduce((a, p) => a + p[2], 0) / this.pts.length, u = Math.floor(n * 12); if (u > this.lastS) { this.lastS = u; note('mbox', [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84, 86, 88][u] || 72, { v: .5 }); } }
  paint(x0, y0, x1, y1, b) {
    const q = (x, y) => [(x - this.cx) / this.k, (y - this.cy) / this.k], [ax, ay] = q(x0, y0), [bx, by] = q(x1, y1), n = this.lv.n;
    if (n >= 3) {   // 書き順どおり。いまの画の、ぬれている先に指がある時だけ進む
      const s = this.cur; if (!s) return; const P = s.p; let i = P.findIndex(p => !p[2]), best = -1; if (i < 0) return;
      for (let j = i; j < Math.min(P.length, i + 12); j++) if (Math.hypot(P[j][0] - bx, P[j][1] - by) < 25) best = j;
      if (best < 0) { if (Math.hypot(P[i][0] - bx, P[i][1] - by) > 52 && this.t - (this.nag || 0) > .8) { this.nag = this.t; note('mari', 55, { v: .2 }); } return; }
      this.along(P, Math.max(0, i - 1), best); this.tick(); if (best >= P.length - 3) this.co.run(this.finish(s)); return;
    }
    const r = n === 1 ? 32 : 21 * (this.L.fat ? clamp(this.L.fat / 26, .6, 1) : 1); this.brush(ax, ay, bx, by, r, b); this.dirty = true;
    const L2 = (bx - ax) ** 2 + (by - ay) ** 2; let hit = 0; for (const p of this.pts) if (!p[2]) { const t = L2 ? clamp(((p[0] - ax) * (bx - ax) + (p[1] - ay) * (by - ay)) / L2) : 0; if (Math.hypot(p[0] - ax - (bx - ax) * t, p[1] - ay - (by - ay) * t) < r * .98) { p[2] = 1; hit++; } }
    if (!hit) return hit; this.tick();
    for (const s of this.S_) if (!s.done && s.p.reduce((a, p) => a + p[2], 0) / s.p.length > (n === 1 ? .5 : .8)) this.co.run(this.finish(s));
    return hit;
  }
  wake() {
    this.live = .001; const l = this.L, D = this.B[l.set]?.d; snd.load([own(l)]); this.idle.touch(); this.done++; if (D) { D[l.r] = (D[l.r] || 0) + 1; if (typeof this.nx === 'number' && l === this.S[this.i]) this.B[this.k_].i = this.nx; remember('letters', this.B); } this.co.clear(); this.lv.win();
    this.co.run((function* () {
      for (let q = 0; q < 1; q += .08) { this.fill = q; this.dirty = true; yield .016; } this.fill = 1; this.dirty = true; yield .1; this.p[0].to = 1; fx('tada', { v: .4 }); yield .18; this.p[1].to = 1; this.wob.v += 4; this.cat.hop(1); this.pal.hop(1.3); this.pal.eyes = 'happy'; this.bk.confetti(this.cx, this.cy, 24, 1.25); yield .35;
      if (l.count != null) { for (let j = 1; j <= l.count; j++) { this.cnt = j; this.cntT = 0; note('mbox', 58 + [2, 4, 6, 9, 11, 14, 16, 18, 21][j - 1], { v: .6 }); say('n_' + j); this.pal.hop(.5); yield j === l.count ? .7 : Math.max(.52, snd.len('n_' + j) * .82); } if (!l.count) { say(l.word); yield 1; } this.play(); }
      else { if (l.word || l.say) say(l.word || l.say); else fx('clap', { v: .5 }); yield .75; this.play(1); yield 1.7; }
      this.next.on = true;
    }).bind(this)());
  }
  /** 絵になった字を、おどらせる */
  play(quiet) { const l = this.L; this.act = { k: l.act, t: 0 }; if (quiet) return; const [a, b, c] = l.snd.split(':'); if (a === 'f') fx(b, { v: .8 }); else c.split(',').forEach((m, i) => note(b, +m, { t: i * .09, v: .7, dur: .16 })); }
  /** 次へ。いまの絵は、丸い紙ごと左へ送り、右から次の紙が来る */
  go(i = this.nx) {
    if (this.wait || this.done && app.breath()) return; fx('swishU', { v: .5 }); this.wait = 1; this.next.on = false;
    const to = () => { this.wait = 0; this.prev = { bgc: this.bgc, t: 0, L: this.L, R: this.R, name: this.name, p: this.p, a: this.a, wob: this.wob, cnt: this.cnt, live: 1, old: 1 }; this.show(i); };
    if (i !== this.nx || this.ready !== 1) { let ok = 0; const l = this.entry(i); load(pics(l)).then(() => { ok = 1; }, () => { ok = 2; }); this.co.run((function* () { yield () => ok; if (ok === 1) to(); else { this.wait = 0; this.next.on = true; } }).bind(this)()); } else to();
  }
  down(f) {
    this.idle.touch(); this.nextT = 0; if (this.mode === 'table') return this.tableDown(f); if (this.prev || this.wait) return;
    if (this.next.on && Math.hypot(f.x - (W - 62), f.y - (V.h - 74)) < 58) { f.hud = 1; this.go(); return; }   // この指を「遊んでいる指」と数えると、時間がきても終わらない
    if (this.name) { const b = this.name.reduce((a, q) => Math.abs(q.x - f.x) + Math.abs(q.y - f.y) < Math.abs(a.x - f.x) + Math.abs(a.y - f.y) ? q : a); b.h.v += 7; b.on = true; if (b.r) say('k_' + b.r); note('mbox', [60, 64, 67, 72, 76, 79][b.i], { v: .5 }); this.fx.kana(b.c, b.x, b.y - 40, 46, RC[b.i * 2 % 10]); if (this.name.every(q => q.on) && !this.next.on) { this.next.on = true; this.co.run((function* () { yield .8; this.fx.rain(18); fx('tada', { v: .4 }); for (const q of this.name) { q.h.v += 6; yield .1; } }).bind(this)()); } return; }
    if (this.live) { if (this.p[1].to && this.p[1].x > .5) { if (!this.act || this.act.t > .5) this.play(); this.wob.v += 3; this.cat.hop(.8); this.pal.hop(1); if (!talkLeft() && (this.L.word || this.L.say)) say(this.L.word || this.L.say); this.bk.confetti(f.x, f.y, 10, .8); } return; }
    const st = !this.pens.size && this.t - this.penT > .3 && this.strip(); if (st) { const j = st.findIndex(q => Math.abs(q.x - f.x) < 24 && Math.abs(q.y - f.y) < 26); if (j >= 0) { f.d.no = 1; if (!st[j].on) { note('mbox', 72 + j * 2, { v: .5 }); this.go(st[j].i); } return; } }
    if (this.lv.n > 1 && this.L && Math.abs(f.x - this.pal.x) < 46 && Math.abs(f.y - this.pal.y + 26) < 66) { f.d.no = 1; this.pal.hop(.8); this.peek(); return; }
    if (this.mem) { const q = [(f.x - this.cx) / this.k, (f.y - this.cy) / this.k]; if (this.pens.size || Math.max(...q.map(Math.abs)) > 168) { f.d.no = 1; return; } if (this.mem === 1) this.mem = 2; this.pens.add(f); f.d.w = [q]; this.ws.push(f.d.w); fx('brush', { v: .35, rate: rnd(.9, 1.15) }); return; }
    this.pens.add(f); fx('brush', { v: .35, rate: rnd(.9, 1.15) }); f.d.b = { a: null, d: 0, e: Array.from({ length: 17 }, () => rnd(-7, 7)) }; const hit = this.paint(f.x, f.y, f.x, f.y, f.d.b);
    if (!hit && this.lv.n === 1) { const x = (f.x - this.cx) / this.k, y = (f.y - this.cy) / this.k, p = this.pts.reduce((a, q) => !q[2] && (!a || Math.hypot(q[0] - x, q[1] - y) < Math.hypot(a[0] - x, a[1] - y)) ? q : a, null); if (p) this.fly(f.x, f.y, p); }   // 字のない所をさわっても、絵の具が字まで飛ぶ
  }
  /** さわった所から、いちばん近い白い所へ、絵の具が飛ぶ */
  fly(x, y, p) { const X = this.cx + p[0] * this.k, Y = this.cy + p[1] * this.k, c = this.L.ink, L = this.L; this.fx.add({ k: 'f', life: .24, step: q => { if (q.t >= .22 && !q.hit) { q.hit = 1; if (this.L === L && !this.live) { this.paint(X, Y, X, Y, { a: null, d: 0, e: Array.from({ length: 17 }, () => rnd(-7, 7)) }); fx('plop', { v: .4, rate: rnd(.9, 1.3) }); } } }, draw: (g, _, q) => { const e = ease.in(q); g.fillStyle = c; g.beginPath(); g.arc(lerp(x, X, e), lerp(y, Y, e) - Math.sin(q * Math.PI) * 40, 13 - 4 * q, 0, TAU); g.fill(); } }); }
  move(f) {
    if (this.mode === 'table' || this.name || this.live || f.d.no) return; this.idle.touch();
    if (f.d.w) { const q = [(f.x - this.cx) / this.k, (f.y - this.cy) / this.k], e = f.d.w.at(-1); if (Math.hypot(q[0] - e[0], q[1] - e[1]) > 2.4) f.d.w.push(q); } else if (f.d.b) this.paint(f.px, f.py, f.x, f.y, f.d.b); else return;
    f.d.s = (f.d.s || 0) + Math.hypot(f.x - f.px, f.y - f.py); if (f.d.s > 46) { f.d.s = 0; fx('brush', { v: .22, rate: rnd(.85, 1.25) }); }
  }
  up(f) {
    if (this.pens.delete(f)) this.penT = this.t; if (!f.d.w || this.live || !this.mem) return; const w = f.d.w; if (w.length < 2) w.push([w[0][0] + .5, w[0][1]]);
    note('bell', [72, 76, 79, 84][this.ws.indexOf(w)] || 84, { v: .2 }); if (this.ws.length < this.S_.length) return;
    const bad = judge(this.ws, this.S_.map(s => s.p), (SETS[this.L.set] || SETS.h).filter(l => l.ch !== this.L.ch).map(l => lines(l.ch))); this.co.run((function* () {
      yield .25; if (bad < 0) { say('dekita'); this.mem = 3; this.pts.forEach(p => { p[2] = 1; }); this.S_.forEach(s => { s.done = true; }); this.wake(); return; }
      this.lost();
    }).bind(this)());
  }
  /** ちがった時は、うすい手本の上を、道しるべつきで なぞる */
  lost() { this.lv.miss(); fx('flip', { v: .5 }); this.mem = 0; this.help = 1; this.wob.v += 3; this.idle.t = 2; }
  /** 音をもう一度。お手本なしで書く時は、お手本も少しだけ見せる */
  peek() { if (this.mem === 2 && !this.ws.length && !this.see) { this.mem = 1; this.co.run((function* () { yield 1.7; if (this.mem === 1) { this.mem = 2; fx('swishU', { v: .3 }); } }).bind(this)()); } this.memT = 0; this.wob.v += 2; const v = this.mem ? this.L.word || this.L.say : this.L.say; if (v && !talkLeft()) say(v); }
  update(dt) {
    this.tbtn.x = W - 32 - (this.mode === 'table' ? 0 : 48); this.t += dt; this.cntT = (this.cntT || 0) + dt; this.tm = clamp((this.tm || 0) + (this.mode === 'table' ? dt : -dt) * 5); this.co.update(dt); this.fx.update(dt); this.bk.update(dt); spring(this.a, 1, 2.4, .5, dt); for (const p of this.p) spring(p, p.to || 0, 3, .4, dt); spring(this.wob, 0, 2.4, .16, dt); spring(this.next.sp, this.next.on ? 1 : 0, 3, .5, dt); this.nextT = this.next.on ? (this.nextT || 0) + dt : 0;
    if (this.prev) { this.prev.t += dt * 1.7; if (this.prev.t > 1) { this.prev = null; this.tidy(); } } if (this.act) { this.act.t += dt; if (this.act.t > 3) this.act = null; } if (this.note) { this.note.t += dt; if (this.note.t > 1.7) this.note = null; }
    this.memA = clamp(this.memA + (this.mem === 2 ? -dt : dt) * 2.6); this.stA = clamp((this.stA || 0) + (!this.live && !this.name && !this.prev && this.lv.n > 1 && (this.own || set.order !== 'r' && this.k_ !== 'n') ? dt : -dt) * 4);
    if (this.L && !this.live && !this.mem && !this.cur && this.pts.every(p => p[2])) this.wake();
    // お手本なしで手が止まったら：まだ何も書いていなければ もう一度見せ、画が足りなければ なぞる方へ進む
    if (this.mem === 2 && !this.live && !this.prev && this.mode === 'paint') { this.memT = this.idle.t < .05 ? 0 : (this.memT || 0) + dt; if (!this.ws.length && this.memT > 5 * 2 ** this.pk) { this.pk++; this.peek(); } else if (this.ws.length && this.ws.length < this.S_.length && this.memT > 3.4) this.lost(); } else this.memT = 0;
    if (this.name) for (const b of this.name) { spring(b.s, b.s.to || 0, 3, .45, dt); spring(b.h, 0, 2.6, .2, dt); }
    const tail = this.L && (this.L.img === 'shi' ? [118 + OFF.shi[0] * clamp(this.p[0].x), 62, 1, this.p[0].x] : this.L.pal === 'shi' ? [TWIN.shi[0] + 118 * TWIN.shi[2], TWIN.shi[1] + 62 * TWIN.shi[2], TWIN.shi[2], this.p[1].x] : 0);
    if (tail) { const c = this.cat; c.s = .6 * this.k * tail[2] * clamp(tail[3], .01, 1.15); c.x = this.cx + tail[0] * this.k; c.y = this.cy + tail[1] * this.k - 180 * c.s; c.eyes = this.p[1].to ? 'happy' : 'open'; c.update(dt); }
    const f = this.pal, F = this.pts?.find(p => !p[2]); spring(this.palY, this.L && !this.prev ? 0 : 1, 2.2, .45, dt); f.s = .33; f.x = this.live ? 236 : 58; if (this.live && !this.palX) { this.palX = 1; this.palY.x = 1; } if (!this.live) { if (this.palX) this.palY.x = 1; this.palX = 0; } f.y = V.h - 92 - V.bot * .3 + this.palY.x * 150 - (this.live ? 6 : 0); f.look = F && !this.live ? { x: this.cx + F[0] * this.k, y: this.cy + F[1] * this.k } : null; f.update(dt);
    if (this.mode === 'paint' && this.idle.update(dt) && this.idle.t > this.t0 + 3 * LAP) { this.idle.t = this.t0; if (this.next.on) this.next.sp.v += 3; }
  }
  /** いまの行（名前の時は、名前の字）の札。いまの字が分かり、となりの字へも行ける（ばらばらの時は出さない） */
  strip() { if (this.stA < .02 || !this.L) return null; const own = this.own, L = own ? this.nl : [...(this.grid().find(r => r.includes(this.L.ch)) || '')].map(c => this.S.find(l => l.ch === c)), n = L.length, d = Math.min(46, 184 / Math.max(1, n - 1)); return L.map((l, j) => l && ({ l, i: own ? l : this.S.indexOf(l), on: l === this.L, x: 238 + (j - (n - 1) / 2) * d, y: V.h - 38 - V.bot * .45 + (1 - this.stA) * 90 })).filter(Boolean); }
  /** 背景。b が 0 は空、1 は雲と丘（丸い紙は、間にはさむ） */
  scene(g, c, a, b) {
    g.save(); g.globalAlpha = a; if (!b) { part(g, 'let/bg_sky', c[0], 0, V.h - 880); g.restore(); return; }
    if (DARK.has(c)) for (let i = 0; i < 13; i++) { const x = (i * 83 + 26) % 372 + 10, y = V.top + 62 + (i * 47) % 128 + (i % 5 === 2 ? 470 : 0), d = Math.hypot(x - this.cx, y - this.cy) < 224; if (!d) spr(g, 'home/star', x, y, (.34 + (i % 3) * .12) * (.88 + .12 * Math.sin(this.t * 1.4 + i * 2)), i); }
    else if (this.mode !== 'table') for (const [x, y, s, v] of [[70, 74, .5, 5], [300, 122, .4, 3.4]]) spr(g, 'home/cloud1', (x + this.t * v) % 520 - 60, V.top + y, s, 0, 1, 1, .92);
    g.globalAlpha = a; part(g, 'let/bg_hill', c[2], 0, V.h - 158); g.restore();
  }
  draw(g) {
    const o = this.prev, q = o ? ease.io(clamp(o.t)) : 1, D = W + 96, m = this.tm || 0, slide = (x, f) => { g.save(); g.translate(x, 0); f(); g.restore(); }, disk = c => { g.globalAlpha *= 1 - m; part(g, 'let/bg_disk', c[1], this.cx, this.cy); };
    this.scene(g, this.bgc, 1, 0); if (o) this.scene(g, o.bgc, 1 - o.t, 0); if (m < 1) { if (o) slide(-q * D, () => disk(o.bgc)); slide((1 - q) * D, () => disk(this.bgc)); }
    this.scene(g, this.bgc, 1, 1); if (o) this.scene(g, o.bgc, 1 - o.t, 1);
    if (this.mode === 'table') { g.save(); g.globalAlpha = this.tm || 0; g.translate(0, 14 * (1 - (this.tm || 0))); this.table(g); g.restore(); this.fx.draw(g); return; }
    const wet = this.live && (this.L?.img === 'u' || this.L?.img === 'he');   // 海と丘は画面の下まであるので、その時だけ動物を手前に
    if (this.L && this.palY.x < .98 && !wet) this.pal.draw(g);
    this.bk.draw(g); if (o) slide(-q * D, () => o.name ? this.drawName(g, o.name) : this.letter(g, o)); slide((1 - q) * D, () => this.name ? this.drawName(g) : this.letter(g));
    if (wet) this.pal.draw(g);
    const st = this.strip(), hid = this.mem && !this.see && !this.live; if (st) for (const s of st) { const on = s.on, ch = on && hid ? '？' : s.l.ch, d = this.B[s.l.set]?.d[s.l.r], c = s.l.ink; g.save(); g.translate(s.x, s.y); g.scale(on ? 1.14 : 1, on ? 1.14 : 1); stamp(g, ['stp', ch, c, on, !!d].join(), -25, -26, 52, 56, x => { card(x, -19, -20, 38, 40, 9, on ? c : '#FFFBF0', 3.5); ink(x, ch, 0, 0, 25, { w: .14, color: on ? '#FFFDF6' : d ? c : '#A2948E' }); }); g.restore(); }
    const n = this.next.sp.x; if (n > .02) { const x = W - 62, y = V.h - 74 - V.bot * .3; spr(g, 'ui/btn', x, y, 1.7 * n * (1 + Math.sin(this.t * 3) * .03)); spr(g, 'ui/i_next', x, y, 1.6 * n); }
    this.fx.draw(g);
    if (this.note) { const t = this.note.t, s = ease.back(clamp(t * 4.5)) * clamp((1.7 - t) * 5), w = width(this.note.s, 30) + 44; g.save(); g.translate(W / 2, V.top + 92); g.scale(s || .001, s || .001); stamp(g, 'ord' + this.note.s, -w / 2 - 8, -34, w + 18, 74, x => { card(x, -w / 2, -26, w, 52, 14, '#FFFBF0', 7); ink(x, this.note.s, 0, 0, 30, { w: .14, color: '#33262A' }); }); g.restore(); }
    if (this.L && !this.live && !this.mem && !o && this.idle.t > this.t0) this.hand(g, this.idle.t - this.t0);
    if (this.nextT > 3) pointer(g, W - 62, V.h - 74 - V.bot * .3, this.nextT - 3); else if (this.name && !o && this.idle.t > 1.5) { const b = this.name.find(q => !q.on); if (b?.y) pointer(g, b.x + 6, b.y + 34, this.idle.t - 1.5); }
  }
  /** お手本の指。いまの画を、はじめから終わりまで動く */
  hand(g, t) { const s = this.cur; if (!s) return; const P = s.p, i0 = Math.max(0, P.findIndex(p => !p[2])), n = P.length - i0, u = (t % LAP) * .62, j = i0 + Math.floor(clamp(ease.io(clamp(u))) * (n - 1)), p = P[j]; if (!p) return; const a = clamp(u * 9) * clamp((1.3 - u) * 6); spr(g, 'pnd/hand1', this.cx + p[0] * this.k + 15, this.cy + p[1] * this.k + 37, .62, .1, 1, 1, a); }
  /** 字の、そのままの場所と大きさ */
  at(g, o, x = 0, y = 0, s = 1) { const k = this.k, m = clamp(o.p[0].x), [ox, os, oy = 0] = o.L.plain ? [0, 1] : OFF[o.L.r] || [0, 1], kk = lerp(1, os, m) * s, a = o.a.x, q = !o.old && this.act && this.act.t < (LAST[this.act.k] || 3) ? MOVE[this.act.k](this.act.t) : {}; g.translate(this.cx + (ox * m + x + (q.x || 0)) * k, this.cy + (oy * m + y + (q.y || 0)) * k); if (q.py) g.translate(0, q.py * k); g.rotate((q.r || 0) + o.wob.x * .06 + (o.live ? Math.sin(this.t * 2.2) * .012 : 0)); if (q.py) g.translate(0, -q.py * k); if (q.k) g.transform(1, 0, q.k, 1, 0, 0); g.scale(k * a * kk * (q.sx || 1), k * a * kk * (q.sy || 1)); }
  letter(g, o = this) {
    const l = o.L, k = this.k, id = 'let/' + l.img, R = o.R, P = o.p, a = o.a.x; if (l.plain) return this.plain(g, o);
    if (l.r === 'shi' && a > .3 && P[0].x > .05) this.cat.draw(g);
    if (l.r !== 'shi' && P[0].x > .02) { g.save(); if (CLIP.has(l.r)) { g.beginPath(); g.ellipse(this.cx, this.cy, 207, 216, 0, 0, TAU); g.clip(); } this.at(g, o);   // 地面や海は、丸い紙の中だけ
      g.globalAlpha *= clamp(P[0].x * 1.6); if (RISE.has(l.r)) g.translate(0, (1 - P[0].x) * 260); else g.scale(.6 + .4 * P[0].x, .6 + .4 * P[0].x); spr(g, id + '_b'); g.restore(); }
    g.save(); this.at(g, o); if (o.old) spr(g, id + '_1'); else this.face(g, l, id, R, a, k, mip(id + '_1', k), BLANK[l.r]); g.restore();
    if (P[1].x > .02) { g.save(); this.at(g, o); g.globalAlpha *= clamp(P[1].x * 1.8); spr(g, id + '_f', 0, 0, 1, 0, .8 + .2 * P[1].x, .8 + .2 * P[1].x); g.restore(); }
    const c = clamp(P[1].x); if (c > .02) this.label(g, 20 - (1 - c) * 190, V.h - 74 - V.bot * .3, l);
  }
  /** 白い字と、ぬった所。im はぬった後の絵、blank は白い字にかける色 */
  face(g, l, id, R, a, k, im, blank) {
    const h = this.mem || this.help ? lerp(this.help ? .5 : .1, 1, this.live ? 1 : this.help ? 0 : this.memA) : 1; if (this.mem === 2 || this.mem === 3 && !this.live) this.sheet(g, l);
    g.save(); g.globalAlpha *= this.mem === 3 ? clamp(this.fill) : this.mem === 2 ? this.memA : h; if (blank && !this.live) part(g, id + '_0', blank, 0, 0); else spr(g, id + '_0');
    if (this.dirty && im) { this.dirty = false; const c = this.col ||= canvas(1, 1), q = k * V.k; if (this.fill) { this.mx.save(); this.mx.globalAlpha = Math.min(1, this.fill * 1.2); this.mx.fillRect(0, 0, this.mask.width, this.mask.height); this.mx.restore(); } const cw = Math.ceil(R[2] * q), ch = Math.ceil(R[3] * q), x = c.getContext('2d'); if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; } else x.globalCompositeOperation = 'copy'; x.imageSmoothingQuality = 'high'; x.drawImage(this.mask, 0, 0, c.width, c.height); x.globalCompositeOperation = 'source-in'; x.drawImage(im, 0, 0, c.width, c.height); }
    g.globalAlpha = Math.min(1, g.globalAlpha / Math.max(.01, h)); if (this.col && !(this.mem === 2)) g.drawImage(this.col, R[0], R[1], R[2], R[3]); g.restore();
    if (this.mem >= 2 && this.ws.length) { g.save(); g.globalAlpha *= 1 - clamp(this.fill || 0); g.lineCap = g.lineJoin = 'round'; const z = l.fat ? l.fat * .9 : 24; for (const [c, w, d] of [['rgba(52,24,44,.22)', z + 1, 3], [l.ink, z, 0]]) { g.strokeStyle = c; g.lineWidth = w; for (const s of this.ws) { const q = s.map(p => [p[0] + d * .4, p[1] + d]), n = q.length; g.beginPath(); g.moveTo(...q[0]); for (let i = 1; i < n - 1; i++) g.quadraticCurveTo(...q[i], (q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2); g.lineTo(...q[n - 1]); g.stroke(); } } g.restore(); }
    if (!this.live && !this.mem && a > .6) this.guide(g);
  }
  /** 自分で書く時の、ます目の紙と、小さな手本の札（覚えて書く時は、手本なし） */
  sheet(g, l) { g.save(); g.globalAlpha *= 1 - this.memA; stamp(g, 'grid', -156, -156, 316, 322, q => { card(q, -142, -142, 284, 284, 20, '#FFFDF6', 7); q.strokeStyle = '#B9C6CF'; q.lineWidth = 2; q.setLineDash([7, 7]); q.beginPath(); q.moveTo(0, -126); q.lineTo(0, 126); q.moveTo(-126, 0); q.lineTo(126, 0); q.stroke(); }); if (this.see) { g.translate((60 - this.cx) / this.k, -142 - 24 / this.k); g.rotate(-.07); g.scale(1 / this.k, 1 / this.k); stamp(g, 'mdl' + l.ch, -52, -52, 106, 112, q => { card(q, -43, -43, 86, 86, 10, '#FFEFB0', 6); ink(q, l.ch, 0, 0, 64, { w: .14, color: l.ink }); }); } g.restore(); }
  /** となりに出てくる絵を、w×h に入る大きさで。[絵, x, y, 大きさ] は、その中での割合 */
  picture(g, l, w, h) { for (const [n, x, y, s] of l.pic) { const R = rect(n), k = Math.min(w / R[2], h / R[3]) * s; spr(g, n, x * w - (R[0] + R[2] / 2) * k, y * h - (R[1] + R[3] / 2) * k, k); } }
  /** カタカナと数字、「が」、漢字。ぬり終わると、カタカナは同じ音の絵が、数字はその数だけの物が、ほかは言葉の絵が出てくる */
  plain(g, o) {
    const l = o.L, k = this.k, id = 'let/' + l.img, m = clamp(o.p[0].x), n = clamp(o.p[1].x), R = o.R, im = tinted(id + '_0', l.ink), sh = l.pal ? [-82 * m, 6 * m, 1 - .42 * m] : l.count != null ? [0, -78 * m, 1 - .45 * m] : l.pic ? [-88 * m, -86 * m, 1 - .5 * m] : [0, 0, 1];
    g.save(); this.at(g, o, ...sh); if (o.old) part(g, id + '_0', l.ink, 0, 0); else this.face(g, l, id, R, o.a.x, k, im); g.restore();
    if (l.pal && n > .02) { const [tx, ty, ts] = TWIN[l.pal] || [82, -4, .56]; if (l.pal === 'shi' && !o.old) this.cat.draw(g); for (const s of ['_b', '_1', '_f']) { const f = 'let/' + l.pal + s; if (!has(f)) continue; g.save(); this.at(g, o, tx, ty, ts * ease.back(n)); spr(g, f); g.restore(); } }
    if (l.pic && n > .02) { g.save(); this.at(g, o, 30, 50, ease.back(n)); this.picture(g, l, 222, 204); g.restore(); }
    if (l.count) { const N = o.cnt || 0, c = l.count, th = THING[c % THING.length]; for (let j = 0; j < N; j++) { const per = c > 5 ? Math.ceil(c / 2) : c, r = Math.floor(j / per), w = r ? c - per : per; g.save(); this.at(g, o, (j % per - (w - 1) / 2) * Math.min(66, 300 / per), 74 + r * 71 - (c > 5 ? 22 : 0)); const e = j === N - 1 ? 1 + .35 * Math.exp(-(this.cntT || 0) * 9) : 1; spr(g, th, 0, 0, (per > 4 ? .46 : c > 5 ? .52 : .62) * e, Math.sin(this.t * 3 + j) * .08); g.restore(); } }
    if (n > .02 && l.r !== 'bar') this.label(g, 20 - (1 - n) * 190, V.h - 74 - V.bot * .3, l);
  }
  /** 道しるべ：いまの1画だけ、点々と、書き始めの丸。字と同じ動きをするように、字の座標で描く */
  guide(g) {
    const G = this.G, k = this.k, c = this.L.ink, i0 = G.findIndex(p => !p[2]); if (i0 < 0) return; const n = G.length;
    g.save(); g.fillStyle = c; for (let i = i0; i < n; i++) { const p = G[i]; if (p[2]) continue; const w = Math.max(0, 1 - Math.abs(((this.t * 7) % (n + 6)) - i) / 2.4); g.globalAlpha = .38 + w * .5; g.beginPath(); g.arc(p[0], p[1], ((i === n - 1 ? 3.6 : 2.5) + w * 1.3) / k, 0, TAU); g.fill(); } g.restore();
    const p = G[i0], s = (1 + Math.sin(this.t * 4.4) * .09) / k * (this.L.fat ? clamp(this.L.fat / 27, .62, 1) : 1), no = this.lv.n > 2 ? this.S_.findIndex(s => !s.done) + 1 : 0; g.save(); g.translate(p[0], p[1]); g.scale(s, s); stamp(g, 'dot' + c + no, -19, -19, 38, 38, q => { card(q, no ? -13 : -10, no ? -13 : -10, no ? 26 : 20, no ? 26 : 20, 13, c, 4); if (no) ink(q, '' + no, 0, 0, 17, { w: .15, color: '#FFFDF6' }); }); g.restore();
  }
  /** ひらがなとカタカナ（数字と漢字は、その読み）を並べた、紙の札 */
  label(g, x, y, l) {
    const n = l.count != null, h = n ? l.ch : l.pal ? this.S0(l) : l.ch, r = n ? NUM[l.ch] : l.yomi || kata(h); g.save(); g.translate(x, y); stamp(g, 'tag' + l.img, -8, -48, 178, 100, q => { q.save(); q.strokeStyle = '#B98A5A'; q.lineWidth = 1.8; q.lineCap = 'round'; card(q, 0, -37, 158, 74, 12, '#FFFBF0', 7); q.setLineDash([.1, 5.4]); q.globalAlpha = .55; q.beginPath(); q.moveTo(79, -25); q.lineTo(79, 25); q.stroke(); q.restore(); ink(q, h, 41, 0, 52, { w: .15, color: l.ink }); ink(q, r, 117, 0, r.length > 2 ? 23 : r.length > 1 ? 32 : 52, { w: .14, color: '#5B4A5E' }); }); g.restore();
  }
  S0(l) { return SETS.h.find(q => q.r === l.r).ch; }
  drawName(g, N = this.name) {
    const n = N.length, s = Math.min(1.7, (W - 30) / n / 84), r = n > 4 ? 2 : 1, per = Math.ceil(n / r), ss = r > 1 ? Math.min(1.5, (W - 30) / per / 84) : s;
    N.forEach((b, i) => { const row = Math.floor(i / per), c = row ? n - per : per; b.x = W / 2 + (i % per - (c - 1) / 2) * 80 * ss; b.y = this.cy + (row - (r - 1) / 2) * 104 * ss - Math.abs(b.h.x) * 16; spr(g, 'let/cube' + i % 6, b.x, b.y, ss * b.s.x, b.h.x * .06 + (i % 2 ? .03 : -.03)); paperText(g, b.c, b.x, b.y, (b.c.length > 1 ? 27 : 38) * ss, '#FFFDF4', { scale: b.s.x, rot: b.h.x * .06 + (i % 2 ? .03 : -.03) }); });
  }
  // ---- 表。じぶんで えらぶ。ぬり終わった字は、絵になって並ぶ
  tabs() { return ['h', 'd', 'k', 'j', 'n'].map((k, i) => ({ k, x: 90 + i * 53, y: V.top + 26 })); }
  orders() { const y = V.h - 34 - V.bot * .6; return [['a', 'じゅんばん'], ['r', 'ばらばら']].map(([k, s], i) => ({ k, s, x: W / 2 + (i ? 88 : -88), y })); }
  cell(r, c) { const top = V.top + 58, bot = V.h - 64 - V.bot * .6, G = this.grid(), n = G.length, [d, w, m] = { n: [118, 104, 108], d: [73, 67, 116], j: [91, 83, 128] }[this.k_] || [73, 67, 99], h = Math.min(m, (bot - top) / n); return [W / 2 + (c - (G[0].length - 1) / 2) * d, top + (bot - top - h * n) / 2 + h * (r + .5), h, w]; }
  grid() { return { n: ['123', '456', '789', '　0　'], k: ROW.map(kata), d: ROWD, j: ROWJ }[this.k_] || ROW; }
  tableDown(f) {
    if (this.wait || this.prev) return;   // 字を開いている途中で組を変えると、無い字を出そうとして止まる
    const near = L => L.find(q => Math.abs(q.x - f.x) < (q.s ? 80 : 26.5) && Math.abs(q.y - f.y) < 26), t = near(this.tabs()), o = near(this.orders());
    if (o) { this.order(o.k); this.note = null; return; }
    if (t) { if (t.k !== this.k_) { this.k_ = this.B.set = t.k; remember('letters', this.B); fx('flip'); const v = { h: 'hiragana', d: 'gagigu', k: 'katakana', j: 'kanji' }[t.k]; if (v) say(v); this.tid = null; this.pickd = 1; this.thumbs(); } return; }
    const G = this.grid(); let b = null, bd = 1e9; G.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === '　') return; const [x, y, h, w] = this.cell(r, c), d = Math.max(Math.abs(x - f.x) / w, Math.abs(y - f.y) / h); if (d < bd) { bd = d; b = { ch, r, c, t: 0 }; } }));
    if (!b || bd > .62) { note('mbox', 72, { v: .2 }); return; }
    const i = this.S.findIndex(l => l.ch === b.ch); note('mbox', 60 + [0, 2, 4, 7, 9][b.c], { v: .5 }); this.big = b; this.next.on = false; this.wait = 1; let ok = 0; load(pics(this.S[i])).then(() => { ok = 1; }, () => { ok = 2; });
    this.co.clear(); this.co.run((function* () { yield .28; yield () => ok; this.wait = 0; this.big = null; if (ok === 2) return; this.mode = 'paint'; if (this.L && this.used) this.used.push(...pics(this.L)); this.name = null; this.show(i); this.tidy(); }).bind(this)());
  }
  table(g) {
    const G = this.grid(), D = this.B[this.k_].d, cell = (q, r, c, on) => {
      const ch = G[r][c]; if (ch === '　') return; const [x, y, h, w] = this.cell(r, c), s = Math.min({ n: 98, d: 106, j: 118 }[this.k_] || 60, h - 6), l = this.S.find(l => l.ch === ch), m = 'let/m_' + l.r, big = l.pic && D[l.r] && l.pic.every(p => has(p[0])), pic = big || this.k_ === 'h' && D[l.r] && has(m), R = this.k_ === 'n' ? RC[l.count % 10] : this.k_ === 'h' || this.k_ === 'k' ? RC[r] : l.ink;
      q.save(); q.translate(x, y); if (on) q.scale(1.18, 1.18); card(q, -w / 2, -s / 2, w, s, 12, on || D[l.r] && !pic ? R : '#FFFBF0', 3.5);
      if (big) { q.save(); q.translate(0, -s * .15); this.picture(q, l, w - 14, s * .58); q.restore(); ink(q, ch, 0, s * .32, s * .29, { color: R, w: .15 }); }
      else if (pic) { const z = Math.min(s - 6, w * .66); spr(q, m, -w / 2 + z / 2 + 3, 0, z / 56); ink(q, ch, w / 2 - (w - z) / 2 + .5, 0, Math.min(20, s * .46), { color: R, w: .16 }); } else ink(q, ch, 0, 0, Math.min({ n: 62, d: 50, j: 58 }[this.k_] || 40, s * .74), { color: on || D[l.r] ? '#FFFDF6' : R, w: .13 }); q.restore();
    };
    const id = [this.k_, V.k, V.h].join(); if (this.tid !== id) { this.tid = id; const t = this.tb ||= canvas(1, 1); t.width = W * V.k; t.height = V.h * V.k; const q = t.getContext('2d'); q.imageSmoothingQuality = 'high'; q.scale(V.k, V.k); G.forEach((row, r) => [...row].forEach((ch, c) => cell(q, r, c))); if (this.th) { const live = this.using(), L = this.th; this.th = null; drop(L.filter(n => !live.has(n))); } }
    g.drawImage(this.tb, 0, 0, W, V.h); if (this.big) cell(g, this.big.r, this.big.c, 1);
    for (const t of this.tabs()) { const on = t.k === this.k_; stamp2(g, 'tab' + t.k + on, t.x, t.y, 47, 42, on ? '#F08A3C' : '#FFFBF0', { h: 'あ', d: 'が', k: 'ア', j: '山', n: '12' }[t.k], t.k === 'n' ? 24 : 27, on ? '#FFFDF6' : '#5B4A5E'); }
    for (const o of this.orders()) { const on = (set.order === 'r' ? 'r' : 'a') === o.k; stamp2(g, 'or' + o.k + on, o.x, o.y, 160, 42, on ? '#F08A3C' : '#FFFBF0', o.s, 24, on ? '#FFFDF6' : '#5B4A5E'); }
  }
}
const stamp2 = (g, key, x, y, w, h, bg, s, size, color) => { g.save(); g.translate(x, y); stamp(g, key, -w / 2 - 7, -h / 2 - 7, w + 16, h + 18, q => { card(q, -w / 2, -h / 2, w, h, 13, bg, 5); ink(q, s, 0, 0, size, { w: .14, color }); }); g.restore(); };
