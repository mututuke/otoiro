// 「ことば・かず」の4つの遊び（もじつり・アイスやさん・とけいのまち・けいさんはなび）で、共通に使うもの
import { V, spr, mip, rect, clamp, lerp, ease, rnd, pick, TAU, canvas } from '../stage.js';
import { say, len, talkLeft, note as note0, fx as fx0, now, Song } from '../sound.js';
import { ink, stamp, grain } from '../text.js';
import { pointer } from './common.js';

const ROMA = Object.fromEntries(('あa いi うu えe おo かka きki くku けke こko さsa しshi すsu せse そso たta ちchi つtsu てte とto なna にni ぬnu ねne のno はha ひhi ふfu へhe ほho まma みmi むmu めme もmo やya ゆyu よyo らra りri るru れre ろro わwa をwo んnn がga ぎgi ぐgu げge ごgo ざza じji ずzu ぜze ぞzo だda ぢji づzu でde どdo ばba びbi ぶbu べbe ぼbo ぱpa ぴpi ぷpu ぺpe ぽpo っxtsu ゃxya ゅxyu ょxyo ーbar ぁa ぃi ぅu ぇe ぉo').split(' ').map(s => [s[0], s.slice(1)]));
export const hira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
export const kata = s => s.replace(/[ぁ-ん]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60));
const heard = new Map(), twice = (k, t = 0) => { const T = now() + t, p = heard.get(k); if (p != null && Math.abs(T - p) < .045) return true; heard.set(k, T); return false; };
/** 手のひらでたたいた時、同じ音が何重にも重なって大きくならないように、同時の同じ音は1つだけ鳴らす */
export const fx = (n, o = {}) => twice(n, o.t) ? null : fx0(n, o);
export const note = (i, m, o = {}) => twice(i + m, o.t) ? null : note0(i, m, o);
const last = new Map();
/** 5本の指が同時にさわっても、同じことは1回だけ（前の1回から s 秒は false） */
export const once = (key, s = .4) => { const T = now(), p = last.get(key); if (p != null && T >= p && T - p < s) return false; last.set(key, T); return true; };
/** 1文字の声の名前 */
export const kv = ch => 'k_' + (ROMA[hira(ch)] || 'a');
/** 声があるものだけを残す（まだ録っていない声で、とちゅうで止まらないように） */
export const voices = a => a.filter(id => len(id));
/** はじめに見つかった声を言う。長さ（秒）を返す。声がなければ 0 */
export const speak = (ids, o) => { for (const id of [ids].flat()) if (len(id)) return say(id, o) || len(id); return 0; };
/** いまの声が wait 秒より早く終わるなら、終わってから続けて言う。まだ長ければ言わない（0 を返す） */
export const follow = (ids, wait = .4) => { const l = talkLeft(); return l > wait ? 0 : speak(ids, l > .01 ? { t: l + .03, over: 1 } : {}); };
/** 続けて言う。[id, id, …]。コルーチンの中で yield* する */
export function* talk(ids, gap = .06, o = {}) { const l = talkLeft(); if (l > .02) yield Math.min(2.2, l) + .03; for (const id of ids) { if (typeof id === 'number') { yield id; continue; } const n = speak(id, o); if (n) yield n + gap; } }

/** 絵を縦に細く切り、つなぎ目がずれないように傾けて、波のように曲げる。off(u) は、左 0〜右 1 の所の、上下のずれ */
export function bendX(g, name, x, y, s, flip, n, off, a = 1) {
  const im = mip(name, s), R = rect(name); if (!im || a <= 0) return; const w = R[2] / n, k = im.width / R[2], sx = typeof flip === 'number' ? flip : flip ? -1 : 1;
  g.save(); if (a < 1) g.globalAlpha *= a; g.translate(x, y); g.scale(s * sx, s); let p = off(0);
  for (let i = 0; i < n; i++) { const q = off((i + 1) / n), sl = (q - p) / w, X = R[0] + i * w, e = i < n - 1 ? .7 : 0; g.save(); g.transform(1, sl, 0, 1, 0, p - X * sl); g.drawImage(im, i * w * k, 0, (w + e) * k, im.height, X, R[1], w + e, R[3]); g.restore(); p = q; }
  g.restore();
}
/** 横に細く切って、海草のようにゆらす。off(u) は、根もと 0〜先 1 の所の、左右のずれ */
export function bendY(g, name, x, y, s, flip, n, off, a = 1) {
  const im = mip(name, s), R = rect(name); if (!im || a <= 0) return; const h = R[3] / n, k = im.height / R[3];
  g.save(); if (a < 1) g.globalAlpha *= a; g.translate(x, y); g.scale(flip ? -s : s, s); let p = off(1);
  for (let i = 0; i < n; i++) { const q = off(1 - (i + 1) / n), sl = (q - p) / h, Y = R[1] + i * h, e = i < n - 1 ? .7 : 0; g.save(); g.transform(1, 0, sl, 1, p - Y * sl, 0); g.drawImage(im, 0, i * h * k, im.width, (h + e) * k, R[0], Y, R[2], h + e); g.restore(); p = q; }
  g.restore();
}
/** 同じ絵を、横にすきまなくくり返す帯。P はくり返しの幅 */
export function band(g, name, x, y, P, a = 1, sy = 1) { let q = x % P; if (q > 0) q -= P; spr(g, name, q, y, 1, 0, 1, sy, a); }
/** 絵の色を、上から下へ変わる色でそめた写し。時間ごとの空や海に使う */
export function dyed(name, stops, scale = 1, grey = 0) {
  const im = mip(name, 1); if (!im) return null; const c = canvas(Math.round(im.width * scale), Math.round(im.height * scale)), q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(im, 0, 0, c.width, c.height);
  if (grey) { q.globalCompositeOperation = 'saturation'; q.fillStyle = `rgba(128,128,128,${grey})`; q.fillRect(0, 0, c.width, c.height); }
  q.globalCompositeOperation = 'multiply'; const l = q.createLinearGradient(0, 0, 0, c.height); stops.forEach((s, i) => l.addColorStop(i / Math.max(1, stops.length - 1), s)); q.fillStyle = l; q.fillRect(0, 0, c.width, c.height); q.globalCompositeOperation = 'destination-in'; q.drawImage(im, 0, 0, c.width, c.height); return c;
}
/** 1 は、たての棒だけだと「｜」や ただの線に見えるので、頭に小さな はらいを付ける */
export const ONE = [[34, 32], [53, 14], [53, 87]];
const one = (q, w, color) => { q.lineCap = q.lineJoin = 'round'; q.strokeStyle = color; q.lineWidth = w * 60; q.beginPath(); for (const [x, y] of ONE) q.lineTo((x - 50) * .6, (y - 50) * .6); q.stroke(); };
/** 文字を、くり返し描いても軽いように、1枚の絵にして描く */
export function glyph(g, ch, x, y, size, color = '#33262A', w = .135, a = 1, rot = 0) {
  g.save(); if (a < 1) g.globalAlpha *= a; g.translate(x, y); if (rot) g.rotate(rot); const k = size / 60; g.scale(k, k); stamp(g, 'gy' + ch + color + w, -44, -44, 88, 88, q => ch === '1' ? one(q, w, color) : ink(q, ch, 0, 0, 60, { w, color })); g.restore();
}
/** 数字。1 のまわりがあきすぎないように、つめて並べる */
export function num(g, n, x, y, size, color = '#33262A', w = .15, a = 1) { const s = String(n), d = size * .6; for (let i = 0; i < s.length; i++) glyph(g, s[i], x + (i - (s.length - 1) / 2) * d, y, size, color, w, a); }
/** 吹き出しの紙。(x, y) はまん中、t はしっぽの先 */
export function bubble(g, x, y, w, h, tx, ty, s = 1, c = '#FFFDF6') {
  if (s <= .01) return; g.save(); g.translate(tx, ty); g.scale(s, s); g.translate(-tx, -ty);
  const X = x - w / 2, Y = y - h / 2, k = ['bb', w | 0, h | 0, (tx - x) | 0, (ty - y) | 0, c].join(); g.translate(x, y);
  const dx = tx - x, dy = ty - y, ex = Math.abs(dx) + 30, ey = Math.abs(dy) + 30, hw = Math.max(w / 2 + 12, ex), hh = Math.max(h / 2 + 14, ey);
  stamp(g, k, -hw, -hh, hw * 2, hh * 2 + 6, q => {
    const R = Math.min(26, h * .36), shape = d => { q.beginPath(); q.roundRect(-w / 2, -h / 2, w - d * .5, h - d, R);
    // しっぽは、紙と同じ右回りに描く。逆だと、重なりが穴になる
    const vert = Math.abs(dy) / h > Math.abs(dx) / w, b = 15, S = Math.sign(vert ? dy : dx) || 1; let P;
    if (vert) { const bx = clamp(dx * .5, -w / 2 + R + b, w / 2 - R - b), by = S * (h / 2 - 5), m = (by + dy) / 2; P = [[bx - b, by], [bx - b * .1 + (dx - bx) * .35, m], [bx + b * .75 + (dx - bx) * .35, m], [bx + b, by]]; } else { const by = clamp(dy * .5, -h / 2 + R + b, h / 2 - R - b), bx = S * (w / 2 - 5), m = (bx + dx) / 2; P = [[bx, by - b], [m, by - b * .1 + (dy - by) * .35], [m, by + b * .75 + (dy - by) * .35], [bx, by + b]]; }
    if ((vert && S > 0) || (!vert && S < 0)) P.reverse(); q.moveTo(P[0][0], P[0][1] - d); q.quadraticCurveTo(P[1][0] - d * .4, P[1][1], dx - d * .3, dy - d * 1.4); q.quadraticCurveTo(P[2][0] - d * .4, P[2][1], P[3][0] - d * .3, P[3][1] - d); q.closePath(); };
    q.save(); q.shadowColor = 'rgba(40,20,45,.5)'; q.shadowBlur = 9 * V.k; q.shadowOffsetY = 4.4 * V.k; q.shadowOffsetX = 2.2 * V.k; q.fillStyle = '#D9CBB4'; shape(0); q.fill('nonzero'); q.shadowColor = 'transparent'; q.fillStyle = c; shape(1.3); q.fill('nonzero'); q.fillStyle = grain(q); q.fill('nonzero'); q.restore();
  }); g.restore();
}
/** お手本の手。画面の下のへりに近い所は、上からさす（手が画面の外に切れて、見えなくならないように） */
export const point = (g, x, y, t, o = {}) => pointer(g, x, y, t, y > V.h - 88 ? { ...o, down: 1 } : o);
/** ★3・★4 の手。答えは教えず、えらべる物 [[x, y], …] の上を、おさずに1つずつ のぞいていく（ちがう物を「おして」と見せないため） */
export function sweep(g, P, t, o = {}) {
  const n = P.length; if (!n || t < 0) return; const T = 1.05, m = Math.max(1, 2 * n - 2), k = t / T, i = Math.floor(k) % m, at = j => P[j % m < n ? j % m : m - j % m], a = at(i), b = at(i + 1), q = n > 1 ? ease.io(clamp((k % 1 - .5) / .5)) : 0, x = lerp(a[0], b[0], q), y = lerp(a[1], b[1], q) - Math.sin(q * Math.PI) * 7, s = .62, up = 17 + Math.sin(t * 5.4) * 2.6, al = clamp(t * 3) * .95, low = o.down || P.some(p => p[1] > V.h - 88);
  if (low) spr(g, 'pnd/handD', x + 4 * s + up * .3, y - 54 * s - up, s * 1.05, 0, 1, 1, al); else spr(g, 'pnd/hand1', x + 24 * s + up * .5, y + 60 * s + up, s * 1.05, .1, 1, 1, al);
}
/** ★2 の手の出し方。1問目と、まちがえた後は、すぐ答えをさす。ほかは、先に「数える物」をさして考える時間を作り、それでも止まっていたら答えをさす。
    手のまねだけをする子も、1回さわれば答えの番になるので、止まらない。返り値は [さす物, 秒] か null */
export class Nudge {
  constructor() { this.k = 0; }
  next() { this.k = 0; }
  /** down() で、idle.touch() より先に呼ぶ */
  touch(idle) { if (idle.t > 2) this.k = 1; }
  ask(t, quick) { const [a, b] = quick ? [9e9, 1] : this.k ? [9e9, 3] : [2.2, 7.5]; return t > b ? ['ans', t - b] : t > a ? ['look', t - a] : null; }
}
/** 光の輪。次にさわるとよい所に、やわらかく出す */
export function glow(g, x, y, r, c = '#FFF3B0', a = 1) {
  if (a <= .01) return; g.save(); g.globalAlpha *= a; g.translate(x, y); g.scale(r / 40, r / 40);
  stamp(g, 'glw' + c, -60, -60, 120, 120, q => { const l = q.createRadialGradient(0, 0, 20, 0, 0, 58); l.addColorStop(0, c); l.addColorStop(.45, c + 'B0'); l.addColorStop(1, c + '00'); q.fillStyle = l; q.beginPath(); q.arc(0, 0, 58, 0, TAU); q.fill(); }); g.restore();
}

const LIT = new Map(), hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
/** 夜の明かりや火花に使う、やわらかい光の玉。soft は、まん中が白く飛ばない広い明かり */
export const light = (c, soft) => { let k = LIT.get(c + (soft || '')); if (k) return k; k = canvas(64, 64); const q = k.getContext('2d'), [r, g, b] = hex(c), l = q.createRadialGradient(32, 32, 0, 32, 32, 32), m = v => Math.round(lerp(v, 255, .55)); if (soft) for (const [p, a] of [[0, .5], [.3, .4], [.55, .2]]) l.addColorStop(p, `rgba(${r},${g},${b},${a})`); else { l.addColorStop(0, `rgba(${m(r)},${m(g)},${m(b)},1)`); l.addColorStop(.14, `rgba(${r},${g},${b},.62)`); l.addColorStop(.4, `rgba(${r},${g},${b},.18)`); } l.addColorStop(.72, `rgba(${r},${g},${b},.045)`); l.addColorStop(1, `rgba(${r},${g},${b},0)`); q.fillStyle = l; q.fillRect(0, 0, 64, 64); LIT.set(c + (soft || ''), k); return k; };
/** 足し算の光。まわりを灰色にしない */
export function shine(g, x, y, r, c, a = 1) { if (a <= .01) return; g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha *= a; g.drawImage(light(c), x - r, y - r, r * 2, r * 2); g.restore(); }

/** やさしい伴奏を、ずっと続ける。和音は何通りかの流れから、毎回えらぶ */
const CH = { C: [48, 60, 64, 67], F: [53, 60, 65, 69], G: [43, 59, 62, 67], Am: [45, 60, 64, 69], Dm: [50, 57, 62, 65], Em: [52, 59, 64, 67] };
const WAY = ['C Am F G', 'C G Am F', 'C F C G', 'Am F C G', 'C Em F G', 'F G C Am'];
export class Bgm {
  /** kind: 'sea' 分散和音 ／ 'shop' はずむ ／ 'town' 時計のように刻む ／ 'night' 静か */
  constructor(kind, bpm, v = .34) { this.kind = kind; const bars = []; for (let i = 0; i < 4; i++) bars.push(...pick(WAY).split(' ')); this.song = new Song({ name: '', bpm, meter: 4, mel: Array.from({ length: bars.length * 4 }, () => [null, 1]), chords: bars.map(c => [c]), acc: (c, i) => this.acc(CH[c[0]] || CH.C, i) }, { v, loop: true }).start(.5); }
  acc(q, i) {
    const o = [], P = [72, 74, 76, 79, 81, 84], k = this.kind;
    if (k === 'sea') { const a = [0, 1, 2, 3, 2, 1, 2, 3]; a.forEach((n, b) => o.push([b * .5, 'harp', q[n] + (n ? 0 : 0), 1, n ? .24 : .4])); if (i % 2) o.push([rnd(0, 3) | 0, 'mbox', pick(P), 1, .16]); }
    if (k === 'shop') { for (let b = 0; b < 4; b++) { o.push([b, 'mari', b % 2 ? q[1] - 5 + 0 : q[0] + (q[0] < 48 ? 12 : 0), .6, b % 2 ? 0 : .5]); if (b % 2) for (const m of q.slice(1)) o.push([b, 'piano', m, .3, .2]); } if (i % 4 === 3) o.push([2.5, 'mari', 79, .4, .3], [3, 'mari', 84, .4, .3]); }
    if (k === 'town') { for (let b = 0; b < 4; b++) o.push([b, 'mari', b % 2 ? q[2] : q[1], .3, .22]); o.push([0, 'flute', q[3] + (i % 2 ? 0 : 0), 2.6, .12], [0, 'harp', q[0], 2, .4], [2, 'harp', q[2], 2, .24]); if (i % 4 === 2) o.push([1, 'mbox', pick(P), .8, .2], [2.5, 'mbox', pick(P), .8, .16]); }
    if (k === 'night') { o.push([0, 'pad', q[1], 4, .16], [0, 'pad', q[2], 4, .13], [0, 'harp', q[0], 3, .34], [2, 'harp', q[3], 2, .2]); if (i % 2) o.push([1 + (i % 3), 'mbox', pick(P), 1, .13]); }
    return o.filter(e => e[4]);
  }
  update() { this.song.update(); }
  stop() { this.song.stop(); }
  /** 次の拍まで、あと何秒か */
  next(d = 1) { const p = this.song.pos(); return p < 0 ? 0 : (Math.ceil(p / d) * d - p) * 60 / this.song.bpm; }
}
/** 上がっていく音。続けてうまくいくほど高くなる */
export const SCALE = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84, 86, 88];
export const step = (inst, i, v = .5) => note(inst, SCALE[clamp(i, 0, SCALE.length - 1)], { v });
/** 放物線。t 0〜1、h は山の高さ */
export const arc = (a, b, t, h) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) - Math.sin(t * Math.PI) * h });
/** 順番を、つづけて同じにならないように、まぜて出す */
export class Bag { constructor(items) { this.all = items; this.q = []; } next(ok = () => true) { for (let k = 0; k < 2; k++) { const i = this.q.findIndex(ok); if (i >= 0) return this.last = this.q.splice(i, 1)[0]; this.q = [...this.q, ...this.all.filter(a => a !== this.last && !this.q.includes(a)).map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1])]; } return this.all.find(ok) || this.all[0]; } }
/** 絵の形の、ぼけた影。回る物（時計の針など）の影を、いつも同じ向きに落とすために使う */
const SHD = new Map();
export function shade(name, blur = 4) {
  const im = mip(name, 1), R = rect(name); if (!im) return null; const key = name + V.k.toFixed(2); let s = SHD.get(key); if (s) return s; const k = V.k * .6, p = blur * 2.5, c = canvas((R[2] + p * 2) * k, (R[3] + p * 2) * k), q = c.getContext('2d'); q.shadowColor = '#2A1430'; q.shadowBlur = blur * k; q.shadowOffsetX = 5000; q.drawImage(im, p * k - 5000, p * k, R[2] * k, R[3] * k); s = { c, x: R[0] - p, y: R[1] - p, w: R[2] + p * 2, h: R[3] + p * 2 }; if (SHD.size > 26) SHD.clear(); SHD.set(key, s); return s;
}
