// もじのえ。白い紙の文字を指でぬると、文字がそのまま絵になる ／ 自分の名前 ／ あいうえおの表
import { V, W, spr, mip, rect, canvas, clamp, lerp, ease, rnd, sp, spring, Co, TAU, names } from '../stage.js';
import { Actor, castFiles } from '../actors.js';
import { fx, say, note, talkLeft } from '../sound.js';
import { app } from '../app.js';
import { set } from '../store.js';
import { Fx, pointer, Idle } from './common.js';
import { ink, paperText, strokes, stamp, card } from '../text.js';
import { VOICE } from '../voices.js';

// 形の似た絵。順番は、日本の子が早く読める字から（太田 2018）
const L = [['し', 'shi', 'shippo', ['#BFE0EA', '#E2F2F5', '#B4DB9C']], ['つ', 'tsu', 'tsuki', ['#33497F', '#41598F', '#2A3D6E']], ['く', 'ku', 'kuchibashi', ['#CDE8CF', '#E3F3DF', '#A9D68F']], ['い', 'i', 'imomushi', ['#FBE6B4', '#FDF2D0', '#CFE6A0']], ['う', 'u', 'unagi', ['#D8EFF3', '#EAF7F8', '#A5DCE4']], ['き', 'ki', 'ki', ['#CFE8F2', '#E6F4F7', '#BCE0A0']], ['り', 'ri', 'ribon', ['#F9D6DD', '#FCE8EA', '#F4BFC9']], ['の', 'no', 'norimaki', ['#F6D9B8', '#FAE8CF', '#E9BE8E']], ['こ', 'ko', 'koi', ['#CFEAD8', '#E4F4E6', '#A8D8B4']], ['へ', 'he', 'hebi', ['#CDE6F2', '#E4F2F7', '#A9D68F']]];
const ROMA = Object.fromEntries(('あa いi うu えe おo かka きki くku けke こko さsa しshi すsu せse そso たta ちchi つtsu てte とto なna にni ぬnu ねne のno はha ひhi ふfu へhe ほho まma みmi むmu めme もmo やya ゆyu よyo らra りri るru れre ろro わwa をwo んnn'
  + ' がga ぎgi ぐgu げge ごgo ざza じji ずzu ぜze ぞzo だda ぢji づzu でde どdo ばba びbi ぶbu べbe ぼbo ぱpa ぴpi ぷpu ぺpe ぽpo ぁa ぃi ぅu ぇe ぉo'
  + ' きゃkya きゅkyu きょkyo しゃsha しゅshu しょsho ちゃcha ちゅchu ちょcho にゃnya にゅnyu にょnyo ひゃhya ひゅhyu ひょhyo みゃmya みゅmyu みょmyo りゃrya りゅryu りょryo ぎゃgya ぎゅgyu ぎょgyo じゃja じゅju じょjo ぢゃja ぢゅju ぢょjo びゃbya びゅbyu びょbyo ぴゃpya ぴゅpyu ぴょpyo').split(' ').map(s => [s.replace(/[a-z]+/, ''), s.match(/[a-z]+/)[0]]));
const WORDS = { あ: 'ahiru', い: 'ichigo', う: 'usagi', え: 'enpitsu', お: 'onigiri', か: 'kaeru', き: 'kinoko', く: 'kuma', け: 'keeki', こ: 'koppu', さ: 'sakana', し: 'shinkansen', す: 'suika', せ: 'semi', そ: 'sora', た: 'taiko', ち: 'chizu', つ: 'tsuki', て: 'tentoumushi', と: 'tomato', な: 'nasu', に: 'niji', ぬ: 'nuigurumi', ね: 'neko', の: 'norimaki', は: 'hana', ひ: 'hiyoko', ふ: 'fuusen', へ: 'hebi', ほ: 'hoshi', ま: 'mado', み: 'mikan', む: 'mushi', め: 'megane', も: 'momo', や: 'yama', ゆ: 'yukidaruma', よ: 'yotto', ら: 'rappa', り: 'ringo', る: 'ruupe', れ: 'remon', ろ: 'roketto', わ: 'wani' };
const GRID = ['あいうえお', 'かきくけこ', 'さしすせそ', 'たちつてと', 'なにぬねの', 'はひふへほ', 'まみむめも', 'や　ゆ　よ', 'らりるれろ', 'わ　を　ん'], RC = ['#E2483D', '#F08A3C', '#D9981F', '#5DA667', '#2F7A5B', '#2C9AA0', '#3D7CC9', '#5B62B8', '#8A63B5', '#E86F8C'];
export const kata = s => s.replace(/[ぁ-ん]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60));
/** 名前を、声の1音ずつに分ける。「しょうた」は しょ・う・た。のばす音は前の音の母音、「っ」は声なし */
export const morae = s => { const o = []; for (const c of s) { const p = o[o.length - 1]; if (p && ROMA[p.c + c]) p.c += c; else o.push({ c, before: p }); } for (const m of o) m.r = m.c === 'ー' ? m.before?.r?.match(/[aiueo]$/)?.[0] : ROMA[m.c]; return o; };
const PR = 2;   // ぬりあとの細かさ
/** 白い紙で描いた背景を、文字ごとの色に染める。影の濃さは変えない */
const TINT = new Map();
function tinted(n, hex) {
  const id = n + hex; if (TINT.has(id)) return TINT.get(id);
  const im = mip(n, 1); if (!im) return null;
  const c = canvas(im.width, im.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data, [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255 / .905);
  for (let i = 0; i < p.length; i += 4) { p[i] *= r; p[i + 1] *= g; p[i + 2] *= b; }
  x.putImageData(d, 0, 0); TINT.set(id, c); if (TINT.size > 9) { const k = TINT.keys().next().value; TINT.get(k).width = 0; TINT.delete(k); }
  return c;
}
const part = (g, n, hex, x, y) => { const im = tinted(n, hex), R = rect(n); if (im) g.drawImage(im, x + R[0], y + R[1], R[2], R[3]); };
const INKS = { shi: '#E08A2E', tsu: '#D9981F', ku: '#E87A2C', i: '#5E9F3C', u: '#4C5A82', ki: '#8A5A3B', ri: '#D9402F', no: '#1F5B48', ko: '#D9402F', he: '#8A63B5' };
const OFF = { shi: [-42, 1], he: [16, .9], ku: [16, .93] };   // 絵になった時に、画面からはみ出す字の [横ずらし, 縮め]
export default class {
  static files() { return [...names('let/'), 'home/cloud1', 'home/star', 'pnd/hand1', ...castFiles(['cat'])]; }
  static sounds() { return ['mbox', 'bell', 'fx_brush', 'fx_sparkle', 'fx_tada', 'fx_flip', 'nutte', 'yatta', 'hiragana', 'katakana', 'mitsuketa', ...L.flatMap(l => ['w_' + l[2], 'k_' + l[1]]), ...morae(set.name || '').filter(m => m.r).map(m => 'k_' + m.r)]; }
  constructor() {
    this.calm = 15; this.fx = new Fx(); this.bk = new Fx(); this.co = new Co(); this.idle = new Idle(6); this.t = 0; this.i = 0; this.done = 0; this.cat = new Actor('cat', { s: .62, noTail: true }); this.mode = 'paint'; this.next = { sp: sp(0) };
    this.buttons = [{ ...app.button('', 0, () => this.toggle()), draw: (g, x, y, s) => this.mode === 'table' ? spr(g, 'ui/i_pen', x, y, s) : ink(g, 'あ', x, y, 23 * s, { w: .14 }), get y() { return V.top + 26; } }, { ...app.button('', 1, () => { this.kt = !this.kt; say(this.kt ? 'katakana' : 'hiragana'); fx('flip'); }), hide: true, draw: (g, x, y, s) => ink(g, this.kt ? 'あ' : 'ア', x, y, 23 * s, { w: .14, color: '#E2483D' }), get y() { return V.top + 26; } }];
    this.prev = null; this.show(set.name ? 'name' : 0);
  }
  layout() { this.k = clamp((V.h - 250) / 470, .98, 1.3); this.cx = W / 2; this.cy = V.top + (V.h - V.top) * .43; }
  toggle() { this.mode = this.mode === 'table' ? 'paint' : 'table'; this.buttons[1].hide = this.mode !== 'table'; this.big = null; fx('flip'); }
  show(i) {
    this.layout(); this.a = sp(this.prev ? 1 : 0); this.live = 0; this.p = [sp(0), sp(0)]; this.wob = sp(0); this.next.on = false; this.told = false;
    if (i === 'name') { this.name = morae(set.name).map(({ c, r }, j) => ({ c, r, s: sp(0), h: sp(0), on: false, i: j })); this.L = null; this.bgc = ['#FBE6B4', '#FDF2D0', '#F4D48A']; this.co.run((function* () { for (const b of this.name) { b.s.to = 1; fx('stick', { v: .4, rate: .9 + b.i * .07 }); yield .16; } }).bind(this)()); return; }
    this.name = null; this.i = i; const l = this.L = L[i % L.length]; this.bgc = l[3]; const R = rect(`let/${l[1]}_0`);
    if (this.mask) this.mask.width = 0; this.mask = canvas(R[2] * PR, R[3] * PR); this.mx = this.mask.getContext('2d'); this.mx.lineCap = this.mx.lineJoin = 'round'; this.mx.strokeStyle = '#000'; this.R = R; this.dirty = true;
    this.S = strokes(l[0]).map(s => ({ p: s.map(q => [(q[0] - 50) * 2.3, (q[1] - 50) * 2.3, 0]), done: false })); this.pts = this.S.flatMap(s => s.p); this.lastS = 0; this.dots(); this.ghost = null;
    this.co.run((function* () { yield .35; yield () => !talkLeft(); say('k_' + l[1]); this.wob.v += 2; if (!this.done) { yield 1.1; say('nutte'); } }).bind(this)());
  }
  /** 大きな画用紙は、待たずに手放す。iPhoneは、canvas の合計に上限がある */
  leave() { for (const c of [this.mask, this.col, this.tb, ...TINT.values()]) if (c) c.width = 0; TINT.clear(); }
  get cur() { return this.S.find(s => !s.done); }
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
  /** 1画がほとんどぬれたら、残りを筆でひと息にぬって仕上げる */
  *finish(s) {
    s.done = true; this.dots(); const i = this.S.indexOf(s), P = s.p, n = P.length, m = this.mx, R = this.R; note('bell', [72, 76, 79, 84][i] || 84, { v: .22 });
    for (let k = 0; k < n - 1;) { const e = Math.min(n - 1, k + Math.max(2, Math.ceil(n / 14))); m.lineWidth = 35 * PR; m.beginPath(); for (let j = k; j <= e; j++) m[j === k ? 'moveTo' : 'lineTo']((P[j][0] - R[0]) * PR, (P[j][1] - R[1]) * PR); m.stroke(); for (let j = k; j <= e; j++) P[j][2] = 1; k = e; this.dirty = true; yield .016; }
  }
  paint(x0, y0, x1, y1, b) {
    const q = (x, y) => [(x - this.cx) / this.k, (y - this.cy) / this.k], [ax, ay] = q(x0, y0), [bx, by] = q(x1, y1), r = 21, R = this.R, m = this.mx;
    this.brush(ax, ay, bx, by, r, b); this.dirty = true;
    const L2 = (bx - ax) ** 2 + (by - ay) ** 2; let hit = 0; for (const p of this.pts) if (!p[2]) { const t = L2 ? clamp(((p[0] - ax) * (bx - ax) + (p[1] - ay) * (by - ay)) / L2) : 0; if (Math.hypot(p[0] - ax - (bx - ax) * t, p[1] - ay - (by - ay) * t) < r * .98) { p[2] = 1; hit++; } }
    if (!hit) return; const n = this.pts.reduce((a, p) => a + p[2], 0) / this.pts.length, u = Math.floor(n * 12); if (u > this.lastS) { this.lastS = u; note('mbox', [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84, 86, 88][u] || 72, { v: .5 }); }
    for (const s of this.S) if (!s.done && s.p.reduce((a, p) => a + p[2], 0) / s.p.length > .8) this.co.run(this.finish(s));
  }
  wake() {
    this.live = .001; const l = this.L; this.idle.touch(); this.done++; this.co.clear();
    this.co.run((function* () { for (let q = 0; q < 1; q += .08) { this.fill = q; this.dirty = true; yield .016; } this.fill = 1; this.dirty = true; yield .1; this.p[0].to = 1; fx('tada', { v: .4 }); yield .18; this.p[1].to = 1; this.wob.v += 4; this.cat.hop(1); this.bk.confetti(this.cx, this.cy, 24, 1.25); yield .35; say('w_' + l[2]); yield 2.6; this.next.on = true; }).bind(this)());
  }
  /** 次へ。いまの絵は、丸い紙ごと左へ送り、右から次の紙が来る */
  go() { if (this.done && app.breath(this.done % 4)) return; this.fill = 0; fx('swishU', { v: .5 }); this.prev = { bgc: this.bgc, t: 0, L: this.L, name: this.name, p: this.p, a: this.a, wob: this.wob, live: 1, old: 1 }; this.show(this.name ? 0 : (this.i + 1) % L.length); }
  down(f) {
    this.idle.touch(); if (this.prev && this.mode !== 'table') return;
    if (this.mode === 'table') return this.tableDown(f);
    if (this.next.on && Math.hypot(f.x - (W - 62), f.y - (V.h - 74)) < 58) { this.go(); f.d.no = 1; return; }
    if (this.name) { const b = this.name.reduce((a, q) => Math.abs(q.x - f.x) + Math.abs(q.y - f.y) < Math.abs(a.x - f.x) + Math.abs(a.y - f.y) ? q : a); b.h.v += 7; b.on = true; if (b.r) say('k_' + b.r); note('mbox', [60, 64, 67, 72, 76, 79][b.i], { v: .5 }); this.fx.kana(b.c, b.x, b.y - 40, 46, RC[b.i * 2 % 10]); if (this.name.every(q => q.on) && !this.next.on) { this.next.on = true; this.co.run((function* () { yield .8; this.fx.rain(18); fx('tada', { v: .4 }); for (const q of this.name) { q.h.v += 6; yield .1; } }).bind(this)()); } return; }
    if (this.live) { if (this.p[1].to) { this.wob.v += 3; this.cat.hop(.8); say('w_' + this.L[2]); this.bk.confetti(f.x, f.y, 10, .8); } return; }
    fx('brush', { v: .35, rate: rnd(.9, 1.15) }); f.d.b = { a: null, d: 0, e: Array.from({ length: 17 }, () => rnd(-7, 7)) }; this.paint(f.x, f.y, f.x, f.y, f.d.b);
  }
  move(f) { if (this.mode === 'table' || this.name || this.live || !f.d.b) return; this.paint(f.px, f.py, f.x, f.y, f.d.b); this.idle.touch(); f.d.s = (f.d.s || 0) + Math.hypot(f.x - f.px, f.y - f.py); if (f.d.s > 46) { f.d.s = 0; fx('brush', { v: .22, rate: rnd(.85, 1.25) }); } }
  update(dt) {
    this.t += dt; this.tm = clamp((this.tm || 0) + (this.mode === 'table' ? dt : -dt) * 5); this.co.update(dt); this.fx.update(dt); this.bk.update(dt); spring(this.a, 1, 2.4, .5, dt); for (const p of this.p) spring(p, p.to || 0, 3, .4, dt); spring(this.wob, 0, 2.4, .16, dt); spring(this.next.sp, this.next.on ? 1 : 0, 3, .5, dt); if (this.prev) { this.prev.t += dt * 1.7; if (this.prev.t > 1) this.prev = null; }
    if (this.L && !this.live && !this.cur && this.pts.every(p => p[2])) this.wake();
    if (this.name) for (const b of this.name) { spring(b.s, b.s.to || 0, 3, .45, dt); spring(b.h, 0, 2.6, .2, dt); }
    if (this.L?.[1] === 'shi') { const c = this.cat; c.s = .6 * this.k * clamp(this.p[0].x, .01, 1.15); c.x = this.cx + (118 + OFF.shi[0] * clamp(this.p[0].x)) * this.k; c.y = this.cy + 62 * this.k - 180 * c.s; c.eyes = this.p[1].to ? 'happy' : 'open'; c.update(dt); }
    if (this.mode === 'paint' && this.idle.update(dt)) { this.idle.touch(); if (this.next.on) this.next.sp.v += 3; else if (this.L && !this.live) say('nutte'); }
    if (this.big) { this.big.t += dt; if (this.big.t > 3.4) this.big = null; }
  }
  /** 背景。b が 0 は空、1 は雲と丘（丸い紙は、間にはさむ） */
  scene(g, c, a, b) {
    g.save(); g.globalAlpha = a; if (!b) { part(g, 'let/bg_sky', c[0], 0, V.h - 880); g.restore(); return; }
    if (c === L[1][3]) for (let i = 0; i < 13; i++) { const x = (i * 83 + 26) % 372 + 10, y = V.top + 62 + (i * 47) % 128 + (i % 5 === 2 ? 470 : 0), d = Math.hypot(x - this.cx, y - this.cy) < 224; if (!d) spr(g, 'home/star', x, y, (.34 + (i % 3) * .12) * (.88 + .12 * Math.sin(this.t * 1.4 + i * 2)), i); }
    else if (this.mode !== 'table') for (const [x, y, s, v] of [[70, 74, .5, 5], [300, 122, .4, 3.4]]) spr(g, 'home/cloud1', (x + this.t * v) % 520 - 60, V.top + y, s, 0, 1, 1, .92);
    g.globalAlpha = a; part(g, 'let/bg_hill', c[2], 0, V.h - 158); g.restore();
  }
  draw(g) {
    const o = this.prev, q = o ? ease.io(clamp(o.t)) : 1, D = W + 96, m = this.tm || 0, slide = (x, f) => { g.save(); g.translate(x, 0); f(); g.restore(); }, disk = c => { g.globalAlpha *= 1 - m; part(g, 'let/bg_disk', c[1], this.cx, this.cy); };
    this.scene(g, this.bgc, 1, 0); if (o) this.scene(g, o.bgc, 1 - o.t, 0); if (m < 1) { if (o) slide(-q * D, () => disk(o.bgc)); slide((1 - q) * D, () => disk(this.bgc)); }
    this.scene(g, this.bgc, 1, 1); if (o) this.scene(g, o.bgc, 1 - o.t, 1);
    if (this.mode === 'table') { g.save(); g.globalAlpha = this.tm || 0; g.translate(0, 14 * (1 - (this.tm || 0))); this.table(g); g.restore(); this.fx.draw(g); return; }
    this.bk.draw(g); if (o) slide(-q * D, () => o.name ? this.drawName(g, o.name) : this.letter(g, o)); slide((1 - q) * D, () => this.name ? this.drawName(g) : this.letter(g));
    const n = this.next.sp.x; if (n > .02) { const x = W - 62, y = V.h - 74 - V.bot * .3; spr(g, 'ui/btn', x, y, 1.7 * n * (1 + Math.sin(this.t * 3) * .03)); spr(g, 'ui/i_next', x, y, 1.6 * n); }
    this.fx.draw(g);
    if (this.L && !this.live && this.idle.t > 2.6 && this.done < 2) { const p = this.pts.find(p => !p[2]); if (p) { const j = this.pts.indexOf(p), q = this.pts[Math.min(this.pts.length - 1, j + Math.floor((this.idle.t * 9) % 14))]; spr(g, 'pnd/hand1', this.cx + q[0] * this.k + 15, this.cy + q[1] * this.k + 37, .62, .1); } }
  }
  letter(g, o = this) {
    const l = o.L, k = this.k, id = 'let/' + l[1], R = this.R, a = o.a.x, w = o.wob.x, P = o.p, [ox, os] = OFF[l[1]] || [0, 1], m = clamp(P[0].x), kk = lerp(1, os, m);
    const at = () => { g.translate(this.cx + ox * k * m, this.cy); g.scale(k * a * kk, k * a * kk); g.rotate(w * .06 + (o.live ? Math.sin(this.t * 2.2) * .012 : 0)); };
    if (l[1] === 'shi' && a > .3) { if (P[0].x > .05) this.cat.draw(g); }
    if (l[1] !== 'shi' && P[0].x > .02) { g.save(); if (l[1] === 'ki') { g.beginPath(); g.ellipse(this.cx, this.cy, 207, 216, 0, 0, TAU); g.clip(); } at();   // 地面は、丸い紙の中だけ
      const big = l[1] === 'he' || l[1] === 'u'; g.globalAlpha = clamp(P[0].x * 1.6); if (big) g.translate(0, (1 - P[0].x) * 260); else { g.scale(.6 + .4 * P[0].x, .6 + .4 * P[0].x); } spr(g, id + '_b'); g.restore(); }
    g.save(); at(); if (o.old) spr(g, id + '_1'); else { spr(g, id + '_0');
    if (this.dirty) { this.dirty = false; const c = this.col ||= canvas(1, 1), q = k * V.k; if (this.fill) { this.mx.save(); this.mx.globalAlpha = Math.min(1, this.fill * 1.2); this.mx.fillRect(0, 0, this.mask.width, this.mask.height); this.mx.restore(); } const cw = Math.ceil(R[2] * q), ch = Math.ceil(R[3] * q), x = c.getContext('2d'); if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; } else { x.globalCompositeOperation = 'copy'; } x.imageSmoothingQuality = 'high'; x.drawImage(this.mask, 0, 0, c.width, c.height); x.globalCompositeOperation = 'source-in'; const im = mip(id + '_1', k); if (im) x.drawImage(im, 0, 0, c.width, c.height); }
    if (this.col) g.drawImage(this.col, R[0], R[1], R[2], R[3]); if (!this.live && a > .6) this.guide(g); } g.restore();
    if (P[1].x > .02) { g.save(); at(); g.globalAlpha = clamp(P[1].x * 1.8); spr(g, id + '_f', 0, 0, 1, 0, .8 + .2 * P[1].x, .8 + .2 * P[1].x); g.restore(); }
    const c = clamp(P[1].x); if (c > .02) this.label(g, 20 - (1 - c) * 190, V.h - 74 - V.bot * .3, l[0], INKS[l[1]]);
  }
  /** 道しるべ：いまの1画だけ、点々と、書き始めの丸。字と同じ動きをするように、字の座標で描く */
  guide(g) {
    const G = this.G, k = this.k, c = INKS[this.L[1]], i0 = G.findIndex(p => !p[2]); if (i0 < 0) return; const n = G.length;
    g.save(); g.fillStyle = c; for (let i = i0; i < n; i++) { const p = G[i]; if (p[2]) continue; const w = Math.max(0, 1 - Math.abs(((this.t * 7) % (n + 6)) - i) / 2.4); g.globalAlpha = .38 + w * .5; g.beginPath(); g.arc(p[0], p[1], ((i === n - 1 ? 3.6 : 2.5) + w * 1.3) / k, 0, TAU); g.fill(); } g.restore();
    const p = G[i0], s = (1 + Math.sin(this.t * 4.4) * .09) / k; g.save(); g.translate(p[0], p[1]); g.scale(s, s); stamp(g, 'dot' + c, -16, -16, 32, 32, q => card(q, -10, -10, 20, 20, 10, c, 4)); g.restore();
  }
  /** ひらがなとカタカナを並べた、紙の札 */
  label(g, x, y, h, c) {
    g.save(); g.translate(x, y); stamp(g, 'tag' + h, -8, -48, 178, 100, q => { q.save(); q.strokeStyle = '#B98A5A'; q.lineWidth = 1.8; q.lineCap = 'round'; card(q, 0, -37, 158, 74, 12, '#FFFBF0', 7); q.setLineDash([.1, 5.4]); q.globalAlpha = .55; q.beginPath(); q.moveTo(79, -25); q.lineTo(79, 25); q.stroke(); q.restore(); ink(q, h, 41, 0, 52, { w: .15, color: c }); ink(q, kata(h), 117, 0, 52, { w: .13, color: '#5B4A5E' }); }); g.restore();
  }
  drawName(g, N = this.name) {
    const n = N.length, s = Math.min(1.7, (W - 30) / n / 84), r = n > 4 ? 2 : 1, per = Math.ceil(n / r), ss = r > 1 ? Math.min(1.5, (W - 30) / per / 84) : s;
    N.forEach((b, i) => { const row = Math.floor(i / per), c = row ? n - per : per; b.x = W / 2 + (i % per - (c - 1) / 2) * 80 * ss; b.y = this.cy + (row - (r - 1) / 2) * 104 * ss - Math.abs(b.h.x) * 16; spr(g, 'let/cube' + i % 6, b.x, b.y, ss * b.s.x, b.h.x * .06 + (i % 2 ? .03 : -.03)); paperText(g, b.c, b.x, b.y, (b.c.length > 1 ? 27 : 38) * ss, '#FFFDF4', { scale: b.s.x, rot: b.h.x * .06 + (i % 2 ? .03 : -.03) }); });
  }
  // ---- 表。さわると「くまの、く」と聞こえる（横に別の絵は出さない）
  cell(r, c) { const top = V.top + 62, h = (V.h - top - 26 - V.bot * .5) / 10; return [W / 2 + (c - 2) * 72, top + h * (r + .5), h]; }
  tableDown(f) { const [, y0, h] = this.cell(0, 0), r = Math.floor((f.y - y0) / h + .5), c = Math.round((f.x - W / 2) / 72 + 2), ch = GRID[r]?.[c]; if (!ch || ch === '　') { note('mbox', 72, { v: .2 }); return; } this.big = { ch, r, c, t: 0 }; const w = WORDS[ch]; say('k_' + ROMA[ch]); if (w) this.co.clear(), this.co.run((function* () { yield .62; say('w_' + w); })()); note('mbox', 60 + [0, 2, 4, 7, 9][c], { v: .4 }); }
  table(g) {
    const cell = (q, r, c, on) => { const ch = GRID[r][c]; if (ch === '　') return; const [x, y, h] = this.cell(r, c), s = Math.min(58, h - 7); q.save(); q.translate(x, y); if (on) q.scale(1.16, 1.16); card(q, -32, -s / 2, 64, s, 12, on ? RC[r] : '#FFFBF0', 3.5); ink(q, this.kt ? kata(ch) : ch, 0, 0, Math.min(40, s * .74), { color: on ? '#FFFDF6' : RC[r], w: .13 }); q.restore(); };
    const id = [this.kt, V.k, V.h].join(); if (this.tid !== id) { this.tid = id; const t = this.tb ||= canvas(1, 1); t.width = W * V.k; t.height = V.h * V.k; const q = t.getContext('2d'); q.scale(V.k, V.k); GRID.forEach((row, r) => [...row].forEach((ch, c) => cell(q, r, c))); }
    g.drawImage(this.tb, 0, 0, W, V.h); if (this.big) cell(g, this.big.r, this.big.c, 1);
    if (this.big) { const b = this.big, q = ease.back(clamp(b.t * 4)), a = clamp((3.4 - b.t) * 4), y = b.r < 5 ? V.h * .72 : V.h * .3; g.save(); g.globalAlpha = a; g.translate(W / 2, y); g.scale(q, q); stamp(g, 'big', -128, -124, 260, 268, q => card(q, -104, -104, 208, 208, 34, '#FFFBF0', 14)); g.restore(); paperText(g, this.kt ? kata(b.ch) : b.ch, W / 2, y, 150, RC[b.r], { scale: q, alpha: a }); }
  }
}
