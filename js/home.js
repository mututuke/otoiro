// ホーム：遊びの入り口がならぶ、3ページの紙の景色（おんがくの森・いろの丘・うみの町）
import { V, W, spr, mip, rect, canvas, shelf, names, has, load, sp, spring, wob, clamp, lerp, rnd, TAU } from './stage.js';
import { Actor, castFiles } from './actors.js';
import { ink, width, stamp, card } from './text.js';
import { Mobile, SMALL, COLOR } from './mobile.js';
import { note, fx, say, isOn, setOn } from './sound.js';
import { app } from './app.js';
import { situation, parents, toast, ages } from './ui.js';
import { set, save, memo, remember } from './store.js';
import { AGES as AGE } from './level.js';
import { Fx, plate } from './plays/common.js';

export const NAME = { mobile: 'モビール', band: 'どうぶつバンド', mochi: 'おもちつき', score: 'でんしゃと ことり', egg: 'わおんの たまご', mori: 'しずかな もり', gallery: 'びじゅつかん', colors: 'いろあつめ', paint: 'おとのえのぐ', kiri: 'きりがみ', came: 'いろまぜ カメレオン', kata: 'かたち パズル', letters: 'もじのえ', hanabi: 'けいさん はなび', tsuri: 'もじつり', ice: 'アイスやさん', clock: 'とけいの まち', baa: 'ばあ!' };
// 左上から右下へ、2つずつ3段
const PAGES = [['おんがく', ['mobile', 'band', 'mochi', 'score', 'egg', 'mori']], ['びじゅつ', ['gallery', 'colors', 'paint', 'kiri', 'came', 'kata']], ['ことば・かず', ['letters', 'hanabi', 'tsuri', 'ice', 'clock', 'baa']]];
const PLAYS = PAGES.flatMap(p => p[1]), TAB = ['#E2675C', '#F0A83C', '#4B9FC0'];
// 年れいごとの、おすすめ（名札に星がつく）
const REC = [['mobile', 'baa', 'band'], ['baa', 'mochi', 'band', 'paint', 'colors', 'letters', 'egg'], ['letters', 'paint', 'colors', 'kiri', 'band', 'came', 'ice', 'mori'], ['tsuri', 'ice', 'score', 'kata', 'came', 'letters', 'kiri', 'hanabi'], ['letters', 'hanabi', 'tsuri', 'clock', 'score', 'kiri', 'kata', 'ice'], ['clock', 'hanabi', 'letters', 'score', 'tsuri', 'ice', 'kata', 'kiri']];
const OWN = { mobile: 1, colors: 1, paint: 1, letters: 1, baa: 1 }, BAR = [['cry', 'cardR', 'ないてる'], ['bored', 'cardY', 'あきちゃった'], ['still', 'cardG', 'じっとして']];
const EVE = '#FFD3B8', NIGHT = '#6E80BE', dyes = shelf(3e6);
// 夜の星。物に重ならない所。上の6つは時計の高さの中（割合）、下の3つは月のまわり
const STAR = [[22, .34], [58, .72], [122, .3], [246, .62], [318, .28], [372, .7]], STAR2 = [[168, 8], [252, 4], [176, 62]];
// 木や花。[絵, ページをまたいだ x, 段, y のずれ, 大きさ]。段の地面のすぐ後に描く
const DECO = [['pineA', 6, 0, 12, .66], ['pineB', 196, 0, 18, .66], ['bushA', 194, 1, 26, .62], ['pineN', -2, 2, 22, .8], ['shroom', 197, 2, 40, .9], ['bushB', 4, 1, 24, .6],
  ['pineB', 384, 0, 14, .92], ['saku', 412, 0, 14, .74], ['treeA', 391, 1, 22, .7], ['gink', 396, 2, 20, .8], ['cosmos', 590, 0, 22, .7], ['maple', 588, 1, 22, .62], ['sunfl', 590, 2, 34, .78], ['cosmos', 420, 1, 40, .62],
  ['light', 786, 0, 12, .9], ['palm', 1172, 2, 26, .86], ['palm', 786, 2, 22, .78], ['rocks', 985, 2, 26, .66]];

/** 雲や雪に、空の色をかける。影は、うすい所の色がにごらないように、点ごとにかける */
function dyed(g, n, c, x, y, s) {
  const im = mip(n, s), R = rect(n); if (!im) return; const k = [n, c, im.width].join(); let q = dyes.get(k);
  if (!q) { q = canvas(im.width, im.height); const a = q.getContext('2d', { willReadFrequently: true }), v = parseInt(c.slice(1), 16), m = [v >> 16, v >> 8 & 255, v & 255]; a.drawImage(im, 0, 0); const D = a.getImageData(0, 0, q.width, q.height), d = D.data; for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) d[i + j] = d[i + j] * m[j] / 255; a.putImageData(D, 0, 0); dyes.set(k, q); }
  g.save(); g.translate(x, y); g.scale(s, s); g.drawImage(q, R[0], R[1], R[2], R[3]); g.restore();
}
export default class Home {
  static files() { return [...names('home/').filter(n => !n.startsWith('home/sky_')), 'home/sky_' + phase(), ...COLOR.flat(), ...names('ui/'), ...castFiles(['cat'])]; }
  static sounds() { return ['mbox', 'mari', ...PLAYS.map(k => 'p_' + k), 'iioto']; }
  constructor() {
    this.ph = ['day', 'eve', 'night'].find(p => has('home/sky_' + p)) || phase(); this.phT = 0; this.fx = new Fx(); this.t = 0;
    this.corner = [{ k: 'sound', x: 322, sp: sp(1) }, { k: 'parent', x: 364, sp: sp(1), hold: 0 }]; this.card = [sp(1), sp(1), sp(1)]; this.tab = [sp(1), sp(1), sp(1)]; this.chip = sp(1);
    this.cat = new Actor('cat', { s: .3 }); this.sp = Object.fromEntries(PLAYS.map(k => [k, sp()])); this.hop = Object.fromEntries(PLAYS.map(k => [k, sp()])); this.peek = sp(); this.peekT = 2;
    this.page = clamp(memo.page || 0, 0, 2); this.x = this.page * W; this.vx = 0; this.turn = -1; this.turnT = 1.6; this.nudge = memo.nudge > 2 ? 0 : 2.4; this.layout();
  }
  layout() {
    this.bot = V.h - 87 - V.bot * .36; const top = this.top = V.top + 46, floor = this.bot - 46, p = this.p = (floor - top) / 3; this.s = clamp(p / 160, .9, 1.3);
    const s = this.s; this.gy = [1, 2, 3].map(i => top + p * i - 21); this.hill = this.gy.map(y => y - 34 * s); this.pos = {}; this.fit = {};
    PAGES.forEach(([, K], i) => K.forEach((k, j) => { this.pos[k] = [i * W + (j % 2 ? 291 : 102), this.gy[j >> 1]]; const n = 'home/lm_' + k; if (!OWN[k] && names(n).length) { const [x, y, w, h] = rect(n), z = Math.min(1.22 * s, 178 / w, (p - 22) / h); this.fit[k] = [-(x + w / 2) * z, 18 - (y + h) * z, z]; } }));
    this.cat.s = .3 * s; this.cat.x = this.pos.baa[0];
    this.mob ||= new Mobile({ tree: SMALL, wall: .1, string: this.ph === 'night' && 'rgba(255,240,205,.85)', wire: this.ph === 'night' && '#E9D3A6', shapes: ['bird', 'star', 'fish', this.ph === 'night' ? 'leaf' : 'moon'].map(n => ['mob/' + n, 'mob/' + n + '_b']) });
    this.mob.s = (p - 60) / 222; this.mob.x = this.pos.mobile[0]; this.mob.y = V.top + 57;
  }
  /** 初めて開いた時に、1回だけ知らせる（電車や病院で、急に鳴ると困るため） */
  enter() {
    if (set.hello) return; const here = f => () => { if (app.scene === this && !app.moving && !app.sheet) f(); };
    const go = here(() => { if (document.querySelector('.toast')) return void setTimeout(go, 1000); toast('消音にしていても、音が出ます。右上のスピーカーの印で消せます', 6500, 1); setTimeout(here(() => save({ hello: 1 })), 2500); }); setTimeout(go, 700);
  }
  leave() { document.querySelector('.toast')?.remove(); }
  /** さわった所の遊び。名札までふくめた、大きな四角で見る */
  hit(x, y) { const wx = x + this.x; return PLAYS.find(k => { const [px, py] = this.pos[k]; return Math.abs(wx - px) < 84 && y > py - this.p + 38 && y < py + 24; }); }
  go(i) { this.page = clamp(i, 0, 2); remember('page', this.page); this.turnT = 1.6; }
  down(f) {
    const y = V.top + 27, c = this.corner.find(c => Math.hypot(f.x - c.x, f.y - y) < 24); this.nudge = 0;
    if (c) { f.d.c = c; c.sp.v = -4; fx('pop', { v: .5 }); if (c.k === 'parent' || !isOn()) { c.f = f; c.hold = 0; } return; }   // 音を消すのは1回さわるだけ。出すのは長押し（電車などで、子どもが出してしまわないように）
    if (Math.abs(f.x - 238) < 46 && Math.abs(f.y - y) < 22) { f.d.age = 1; this.chip.v = -4; fx('pop', { v: .5 }); return; }
    if (f.y > this.bot + 4) { const i = clamp(Math.floor((f.x - 4) / 128.5), 0, 2); f.d.card = i; this.card[i].v = -4; fx('pop', { v: .6 }); return; }
    if (f.y > this.bot - 42) { const i = clamp(Math.floor((f.x - 4) / 128.5), 0, 2); f.d.tab = i; this.tab[i].v = -4; if (i !== this.page) { this.go(i); fx('swishU', { v: .45 }); } else fx('pop', { v: .5 }); note('mbox', [72, 76, 79][i], { v: .4 }); return; }
    if (!this.fg) { this.fg = f; f.d.pan = this.x; }
    const k = this.hit(f.x, f.y); if (!k) { this.poke(f); return; }
    f.d.k = k; this.sp[k].v += 1.9; note('mbox', [72, 74, 76, 79, 81, 84][PLAYS.indexOf(k) % 6], { v: .5 }); fx('pop2', { v: .5 }); if (k === 'mobile') this.mob.breeze(1.6); if (k === 'baa') { this.pk = true; this.peekT = 3; }
  }
  move(f) {
    if (f !== this.fg) return; const dx = f.x - f.sx;
    if (!f.d.on && Math.abs(dx) > 11 && Math.abs(dx) > Math.abs(f.y - f.sy) * 1.1) { f.d.on = 1; f.d.k = null; f.d.off = dx; }   // 横に動かしたら、ページめくり。遊びは始めない
    if (f.d.on) { const q = f.d.pan - (dx - f.d.off), lim = 2 * W, v = (f.px - f.x) * 60; this.vx = lerp(this.vx, v, .4); this.x = q < 0 ? q * .35 : q > lim ? lim + (q - lim) * .35 : q; }
  }
  /** 何もない所をさわっても、音と波紋で返す */
  poke(f) { this.fx.ring(f.x, f.y, 34); note('mbox', [72, 74, 76, 79, 81, 84][Math.floor(clamp(1 - f.y / V.h, 0, .99) * 6)], { v: .3 }); }
  up(f) {
    const mine = f === this.fg; if (mine) this.fg = null;
    if (mine && f.d.on) { const from = Math.round(f.d.pan / W), d = this.x - f.d.pan, to = Math.abs(this.vx) > 260 ? from + Math.sign(this.vx) : Math.abs(d) > W * .28 ? from + Math.sign(d) : from; if (clamp(to, 0, 2) !== from) fx('swishU', { v: .4 }); this.go(to); return; }
    if (f.cancel) { if (f.d.c) { f.d.c.f = null; f.d.c.hold = 0; } return; }   // 下からのスワイプなど、iPhone が取り上げた指
    if (f.d.c) { const c = f.d.c; if (c.f) { if (c.hold < 1) c.hint = 2; } else if (c.k === 'sound' && !c.done) setOn(false); c.f = null; c.hold = 0; c.done = 0; return; }
    if (f.d.age) { ages(); return; } if (f.d.card != null) { if (f.y > this.bot - 20) situation(['cry', 'bored', 'still'][f.d.card]); return; }
    const k = f.d.k; if (!k || this.hit(f.x, f.y) !== k) return;
    const [x, y] = this.pos[k]; remember('page', this.page); say('p_' + k); this.sp[k].v += 2.4; app.go(k, {}, { x: x - this.x, y: y - 56 * this.s });
  }
  update(dt) {
    // 朝・夕・夜が変わったら、空の絵を読んでから切りかえる
    if ((this.phT += dt) > 20) { this.phT = 0; const p = phase(); if (p !== this.ph) load(['home/sky_' + p]).then(() => { this.ph = p; this.mob = null; this.layout(); }, () => { }); }
    this.t += dt; this.fx.update(dt); for (const c of [...this.card, ...this.tab, this.chip]) spring(c, 1, 5, .35, dt);
    for (const c of this.corner) { spring(c.sp, c.f ? 1.12 : 1, 5, .4, dt); c.hint = Math.max(0, (c.hint || 0) - dt); if (c.f) { c.hold += dt / .62; if (Math.hypot(c.f.x - c.x, c.f.y - V.top - 27) > 36) { c.f = null; c.hold = 0; } else if (c.hold >= 1) { c.f = null; c.hold = 0; c.done = 1; if (c.k === 'parent') parents(); else setOn(true); fx('pop2'); } } }
    if (!this.fg?.d.on) { const q = { x: this.x / W, v: this.vx / W }; spring(q, this.page, 2.4, .92, dt); this.x = q.x * W; this.vx = q.v * W; if (Math.abs(this.x - this.page * W) < .15 && Math.abs(this.vx) < 2) { this.x = this.page * W; this.vx = 0; } }
    if (this.nudge > 0 && !app.sheet && (this.nudge -= dt) <= 0 && this.page < 2) { this.vx = 420; remember('nudge', (memo.nudge || 0) + 1); }   // 初めの何回かは、となりのページを少し見せる
    // 1つずつ順番に、ぴょんとはねて呼ぶ。全部がいつも動いていると、選びにくい
    this.turnT -= dt; if (this.turnT < 0 && !this.fg) { this.turnT = 2.6; const K = PAGES[this.page][1]; this.turn = (this.turn + 1) % 6; const k = K[this.turn]; this.hop[k].v = 3.1; this.call(k); }
    for (const k of PLAYS) { spring(this.sp[k], 0, 3, .22, dt); spring(this.hop[k], 0, 2.2, .2, dt); }
    this.peekT -= dt; if (this.peekT < 0) this.pk = false; spring(this.peek, this.pk ? 1 : 0, 1.8, .55, dt);
    this.cat.y = this.pos.baa[1] - 48 * this.s + lerp(38, -14, this.peek.x) * this.s; this.cat.eyes = this.pk ? 'happy' : 'open'; this.cat.update(dt); this.mob.update(dt);
  }
  /** 呼ぶ時に、その遊びらしい物が、ふわっと出る */
  call(k) {
    const [x, y] = this.pos[k], i = this.page, X = x - i * W, Y = y - 74 * this.s; if (k === 'mobile') { this.mob.breeze(1.2); return; } if (k === 'baa') { this.pk = true; this.peekT = 2.4; return; }
    for (let j = 0; j < 3; j++) { const o = { x: X + (j - 1) * 30, y: Y - 14 * (j % 2), vx: (j - 1) * 14, r: rnd(-.3, .3), w: rnd(-.6, .6), life: 1.7, s: rnd(.8, 1.05), dl: j * .1 }, c = 'ui/conf' + Math.floor(rnd(8)); this.fx.add({ k: 'f', ...o, step: (p, d) => { p.x += p.vx * d; p.y -= 34 * d; p.r += p.w * d; }, draw: (g, p, q) => { const a = clamp(p.t * 6) * clamp((1 - q) * 3); if (i === 0) spr(g, 'ui/pg0', p.x, p.y, p.s * .62, p.r, 1, 1, a); else if (i === 1) spr(g, c, p.x, p.y, p.s * 1.5, p.r, 1, 1, a); else { g.save(); g.globalAlpha *= a; ink(g, ({ hanabi: '123', ice: '234', clock: '369', tsuri: 'さかな' }[k] || 'あいう')[j], p.x, p.y, 23 * p.s, { w: .15, color: ['#E2483D', '#3D7CC9', '#4C9A57'][j] }); g.restore(); } } }); }
  }
  // ---- 絵
  draw(g) {
    const { s, hill: H, t, ph } = this, X = this.x, on = [0, 1, 2].filter(i => Math.abs(i * W - X) < W - .3), eve = ph === 'eve', far = (n, x, y, s) => eve ? dyed(g, n, EVE, x, y, s) : spr(g, n, x, y, s), px = Math.round(X * V.k) / V.k;
    spr(g, 'home/sky_' + ph, 0, 0); const sx = 197 - (X - W) * .07;
    if (ph !== 'night') { spr(g, 'home/sun', sx, this.top + 26 * s, .66 * s, t * .05); }
    far('home/cloud2', sx + 26 + Math.sin(t * .07) * 24, this.top + (ph === 'night' ? 84 : 56) * s, .8 * s);
    far('home/cloud1', ((t * 3 + 100 - X * .3) % 560 + 560) % 560 - 80, this.top + 122 * s, .62 * s); far('home/mount', 204 - X * .24, H[0] - 74 * s, .9 * s);
    g.save(); g.translate(-px, 0);
    if (on.includes(2)) { const y = H[0] - 26 * s; for (let i = 0; i < 2; i++) spr(g, 'home/s' + i, 2 * W + Math.sin(t * [.5, .4][i] + i) * 9, y + i * 14 * s); spr(g, 'home/yacht', 2 * W + 200 + Math.sin(t * .16) * 46, y + 2 * s + Math.sin(t * 1.3) * 1.4, .62 * s, Math.sin(t * 1.1) * .04); }
    for (let r = 0; r < 3; r++) {
      // 右のページから描く。左のページの右はしが、少し重なる
      for (const i of [2, 1, 0]) if (on.includes(i)) { if (i === 2 && r === 1) this.sea(g, H[1], H[2]); else spr(g, `home/g${i}${r}`, i * W, H[r]); if (i === 2 && r === 2) spr(g, 'home/foam', 2 * W, H[2] - 6 * s + Math.sin(t * .9) * 2.4); }
      for (const [n, x, q, dy, z] of DECO) if (q === r && Math.abs(x - X - W / 2) < W / 2 + 90) spr(g, 'home/' + n, x, H[r] + dy * s, z * s, wob(t * .9, x) * .012);
      for (const i of on) for (const j of [0, 1]) { const k = PAGES[i][1][r * 2 + j]; this.mark(g, k); }
    }
    g.restore();
    if (ph === 'night') { g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = NIGHT; g.fillRect(0, 0, W, V.h); g.restore(); this.moon(g); this.lights(g, on, px); }   // 札と顔は、夜の色をかけた後に、うすい夜の色で描く（顔色が悪く見えないように）
    // 夕方は、低い日ざしの色を地面にのせる
    if (eve) { g.save(); g.globalCompositeOperation = 'multiply'; const q = g.createLinearGradient(0, H[0] - 60 * s, 0, V.h); q.addColorStop(0, 'rgba(255,214,186,0)'); q.addColorStop(.12, '#FFD8BE'); q.addColorStop(1, '#F3BFA6'); g.fillStyle = q; g.fillRect(0, 0, W, V.h); g.restore(); }
    this.title(g); g.save(); g.translate(-px, 0); for (const i of on) for (const k of PAGES[i][1]) this.label(g, k); g.restore();
    this.tabs(g); this.bar(g); this.tabw(g);
    this.corners(g); this.fx.draw(g);
  }
  /** 海。5枚の紙が、別々の速さですれちがう */
  sea(g, y0, y1) { const t = this.t, h = (y1 - y0) / 5; for (let i = 0; i < 5; i++) spr(g, 'home/s' + i, 2 * W + Math.sin(t * [.42, .33, .5, .27, .38][i] + i * 2.1) * [9, 13, 10, 15, 11][i], y0 + 4 + i * h + Math.sin(t * .9 + i * 1.7) * 1.3); }
  /** 遊びの置き物 */
  mark(g, k) {
    const [x, y] = this.pos[k], h = this.hop[k].x, z = 1 + this.sp[k].x, s = this.s, up = Math.max(0, h) * 74 * s, qy = 1 + h * .22, qx = 1 - h * .16;
    if (k === 'mobile') { g.strokeStyle = 'rgba(96,78,84,.8)'; g.lineWidth = .7; g.beginPath(); g.moveTo(x, -4); g.lineTo(x, this.mob.y + 1); g.stroke(); this.mob.draw(g); return; }
    if (k === 'colors') { const q = (this.p - 62) / 146 * z; spr(g, 'home/balloon', x + wob(this.t * .5, 3) * 5, y - 58 * q - 12 + wob(this.t * .7, 1) * 4 - up * .4, q, wob(this.t * .6, 2) * .05 + h * .12); return; }
    if (k === 'baa') return this.box(g, x, y, s * 1.12 * z); g.save(); g.translate(x, y - up); g.scale(z * qx, z * qy);
    if (k === 'paint') { spr(g, 'home/easel', -8 * s, -6, 1.2 * s); spr(g, 'home/palette', 50 * s, -9, 1.06 * s, .1); } else if (k === 'letters') spr(g, 'home/blocks', 0, -2, 1.22 * s); else if (this.fit[k]) spr(g, 'home/lm_' + k, ...this.fit[k]); g.restore();
  }
  box(g, x, y, s) {
    const c = this.cat, u = this.peek.x; c.clip = q => q.rect(x - 80, y - 200, 160, 200 - 40 * s); c.draw(g);
    // ふたは、箱の口にかぶさっていて、猫が出ると頭にのったまま上がる
    spr(g, 'home/box', x, y - 4 * s, s); const q = clamp(u * 1.4); spr(g, 'home/lid', x + 5 * q * s, Math.min(y - 45 * s, c.y - 60 * c.s), s * .97, q * (.13 + c.S.hr.x));
  }
  corners(g) {
    const y = V.top + 27, z = this.chip.x; g.save(); g.translate(238, y); g.scale(z, z); stamp(g, 'age' + set.age, -54, -24, 110, 52, q => { card(q, -46, -15.5, 92, 31, 15.5, '#FBF3E2', 4); ink(q, AGE[set.age], -5, .5, 14.2, { w: .13 }); q.fillStyle = '#B98A5E'; q.beginPath(); q.moveTo(30, -3); q.lineTo(39, -3); q.lineTo(34.5, 4); q.fill(); }); g.restore();
    for (const c of this.corner) {
      const s = c.sp.x * .84; spr(g, 'ui/btn', c.x, y, s); spr(g, 'ui/i_' + (c.k === 'parent' ? 'parent' : isOn() ? 'sound' : 'mute'), c.x, y, s * .94);
      if (c.hold > 0) { g.save(); g.lineCap = 'round'; g.lineWidth = 4.4; g.strokeStyle = '#E2483D'; g.beginPath(); g.arc(c.x, y, 24, -TAU / 4, -TAU / 4 + TAU * clamp(c.hold)); g.stroke(); g.restore(); }
      if (c.hint > 0) plate(g, c.k === 'parent' ? 'ながく おすと ひらく' : 'ながく おすと おとがでる', c.x - 58, y + 38, 11, { a: clamp(c.hint * 3) });
    }
  }
  /** 月と星は、夜の色をかけた後に描いて、光らせる */
  moon(g) {
    const { s, t, top } = this, x = 214, y = top + 32 * s, r = 84 * s, q = g.createRadialGradient(x - 17 * s, y, 6 * s, x - 12 * s, y, r); q.addColorStop(0, 'rgba(255,236,176,.3)'); q.addColorStop(.4, 'rgba(255,226,160,.1)'); q.addColorStop(1, 'rgba(255,226,160,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2);
    const star = (x, y, i) => spr(g, 'home/star', x, y, .3 + (i % 3) * .11, i * 1.3, 1, 1, .72 + .28 * Math.sin(t * 1.3 + i * 1.7)); STAR.forEach(([x, f], i) => star(x, V.top * f, i)); STAR2.forEach(([x, d], i) => star(x, top + d * s, i + 6));
    spr(g, 'home/moon', x, y, .6 * s, -.2);
  }
  /** 夜は、置き物のそばに明かりがともる */
  lights(g, on, px) {
    const { s, t } = this; g.save(); g.globalCompositeOperation = 'lighter';
    for (const i of on) PAGES[i][1].forEach((k, j) => { const [X, Y] = this.pos[k], x = X - px, y = Y - 50 * s, r = 96 * s, q = g.createRadialGradient(x, y, 0, x, y, r), v = .46 * (.92 + Math.sin(t * 1.3 + j * 2) * .08); q.addColorStop(0, `rgba(255,176,86,${v})`); q.addColorStop(.45, `rgba(255,150,70,${v * .42})`); q.addColorStop(1, 'rgba(255,140,60,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); });
    // ほたる
    for (let i = 0; i < 9; i++) { const x = 30 + (i * 83) % 340 + wob(t * .22, i) * 34, y = this.hill[1] + (i * 131) % Math.max(60, this.bot - this.hill[1] - 40) + wob(t * .19, i + 20) * 26, v = clamp(Math.sin(t * .8 + i * 1.9) * 1.5 - .2); if (v <= 0) continue; const q = g.createRadialGradient(x, y, 0, x, y, 9); q.addColorStop(0, `rgba(255,246,170,${v})`); q.addColorStop(.22, `rgba(230,240,110,${v * .5})`); q.addColorStop(1, 'rgba(200,230,90,0)'); g.fillStyle = q; g.fillRect(x - 9, y - 9, 18, 18); }
    g.restore();
  }
  title(g) { const y = V.top + 27; [36, 74, 111, 148].forEach((x, i) => spr(g, 'home/t' + i, x, y + Math.sin(this.t * 1.6 + i * .8) * 1.4, .76, [-.06, .04, -.03, .06][i] + Math.sin(this.t * 1.1 + i) * .02)); }
  label(g, k) {
    const n = NAME[k], [x, y] = this.pos[k], z = 13.6, w = width(n, z) + 18, c = this.ph === 'night' ? '#C9C3CF' : '#FBF3E2', r = REC[set.age].includes(k);
    g.save(); g.translate(x, y + 9); stamp(g, 'lb' + n + c, -w / 2 - 6, -17, w + 14, 38, q => { card(q, -w / 2, -10.5, w, 21, 6, c, 3); ink(q, n, 0, 0, z, { w: .13 }); }); if (r) spr(g, 'home/star', -w / 2 - 1, -7, .62 + Math.sin(this.t * 2 + x) * .03, -.2); g.restore();
  }
  tabs(g) { const night = this.ph === 'night', K = night ? ['#C6C1D2', ['#B75A5C', '#C08C48', '#4384A6'], '#DCD8E4'] : ['#EFE3CB', TAB, '#FFFBF0']; PAGES.forEach(([n], i) => { const x = 68 + i * 128.5, a = 1 - clamp(Math.abs(this.x / W - i)), y = this.bot - 19 - a * 3, q = this.tab[i].x * (1 + a * .03); g.save(); g.translate(x, y); g.scale(q, q); stamp(g, 'tb' + i + night, -66, -24, 132, 52, k => { card(k, -58, -16, 116, 33, 10, K[0], 4); }); g.save(); g.globalAlpha *= a; stamp(g, 'ta' + i + night, -66, -24, 132, 52, k => { card(k, -58, -16, 116, 33, 10, K[1][i], 5); card(k, -53, -13, 28, 27, 13, K[2], 1); }); g.restore(); spr(g, 'ui/pg' + i, -39, 0, .6); g.restore(); }); }
  tabw(g) { PAGES.forEach(([n], i) => { const x = 68 + i * 128.5, a = 1 - clamp(Math.abs(this.x / W - i)), y = this.bot - 19 - a * 3, q = this.tab[i].x * (1 + a * .03); g.save(); g.translate(x, y); g.scale(q, q); ink(g, n, 15, .5, n.length > 5 ? 11.6 : 14, { w: .13, color: a > .5 ? '#FFFDF4' : this.ph === 'night' ? '#33262A' : '#4A3A38' }); g.restore(); }); }
  bar(g) { const at = this.ph === 'night' ? (n, x, y, s, c) => dyed(g, n, c, x, y, s) : (n, x, y, s) => spr(g, n, x, y, s); at('ui/bar', 0, this.bot + 4, 1, '#8E93BE'); BAR.forEach(([f, c], i) => { const x = 68 + i * 128.5, y = this.bot + 46, q = this.card[i].x; at('ui/' + c, x, y, q, '#A9ACD0'); at('ui/' + f, x, y - 11 * q, .72 * q, '#E8E2EC'); }); this.words(g); }
  words(g) { const night = this.ph === 'night'; BAR.forEach(([, , n], i) => { const q = this.card[i].x; g.save(); g.translate(68 + i * 128.5, this.bot + 46 + 21 * q); g.scale(q, q); ink(g, n, 0, 0, 15.5, { w: .125, color: night ? '#FFF1D2' : '#33262A' }); g.restore(); }); }
}
export function phase() { const q = new URLSearchParams(location.search).get('phase'); if (q) return q; const h = new Date().getHours(); return h >= 6 && h < 16 ? 'day' : h >= 16 && h < 19 ? 'eve' : 'night'; }
