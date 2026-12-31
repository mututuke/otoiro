// ホーム：遊びの入り口がならぶ、紙の丘
import { V, W, spr, mip, rect, canvas, shelf, names, has, load, sp, spring, wob, clamp, lerp, rnd, TAU } from './stage.js';
import { Actor, castFiles } from './actors.js';
import { ink, width, stamp, card } from './text.js';
import { Mobile, SMALL, COLOR } from './mobile.js';
import { note, fx, say, isOn, setOn } from './sound.js';
import { app } from './app.js';
import { situation, parents, toast } from './ui.js';
import { set, save } from './store.js';
import { Fx, plate } from './plays/common.js';

const PLAYS = [
  ['mobile', 'モビール'], ['colors', 'いろあつめ'], ['flags', 'わおんのはた'], ['choir', 'あいうえお'], ['paint', 'おとのえのぐ'], ['letters', 'もじのえ'], ['baa', 'ばあ!'], ['drum', 'たいこ'], ['pond', 'かずのいけ'], ['freeze', 'ぴたっ'],
];
const BAR = [['cry', 'cardR', 'ないてる'], ['bored', 'cardY', 'あきちゃった'], ['still', 'cardG', 'じっとして']];
const TURN = ['choir', 'freeze', 'flags', 'pond', 'drum', 'baa'];
const EVE = '#FFD3B8', NIGHT = '#6E80BE', dyes = shelf(3e6);
// 夜の星。物に重ならない所。上の6つは時計の高さの中（割合）、下は題字の下から（この画面での大きさに合わせる）
const STAR = [[22, .34], [58, .72], [122, .3], [246, .62], [318, .28], [372, .7]], STAR2 = [[166, 20], [240, 14], [259, 62], [157, 82], [178, 112], [367, 24], [385, 72], [375, 121], [148, 134]];
/** 雲や雪に、空の色をかける。影は、うすい所の色がにごらないように、点ごとにかける */
function dyed(g, n, c, x, y, s) {
  const im = mip(n, s), R = rect(n); if (!im) return; const k = [n, c, im.width].join(); let q = dyes.get(k);
  if (!q) { q = canvas(im.width, im.height); const a = q.getContext('2d', { willReadFrequently: true }), v = parseInt(c.slice(1), 16), m = [v >> 16, v >> 8 & 255, v & 255]; a.drawImage(im, 0, 0); const D = a.getImageData(0, 0, q.width, q.height), d = D.data; for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) d[i + j] = d[i + j] * m[j] / 255; a.putImageData(D, 0, 0); dyes.set(k, q); }
  g.save(); g.translate(x, y); g.scale(s, s); g.drawImage(q, R[0], R[1], R[2], R[3]); g.restore();
}
export default class Home {
  static files() { return [...names('home/').filter(n => !n.startsWith('home/sky_')), 'home/sky_' + phase(), ...COLOR.flat(), ...names('ui/'), ...castFiles(['duck', 'dog', 'rabbit', 'frog', 'bear', 'cat'])]; }
  static sounds() { return ['mbox', 'mari', ...PLAYS.map(([k]) => 'p_' + k), 'iioto']; }
  constructor() {
    this.ph = ['day', 'eve', 'night'].find(p => has('home/sky_' + p)) || phase(); this.phT = 0;
    this.fx = new Fx(); this.corner = [{ k: 'sound', x: 322, sp: sp(1) }, { k: 'parent', x: 364, sp: sp(1), hold: 0 }]; this.card = [sp(1), sp(1), sp(1)];
    this.A = { duck: new Actor('duck', { s: .27 }), dog: new Actor('dog', { s: .27 }), rabbit: new Actor('rabbit', { s: .27 }), frog: new Actor('frog', { s: .29 }), bear: new Actor('bear', { s: .33 }), cat: new Actor('cat', { s: .29 }) };
    this.sp = Object.fromEntries(PLAYS.map(([k]) => [k, sp()]));
    this.t = 0; this.lid = sp(); this.peek = sp(); this.peekT = 2; this.live = Object.fromEntries(TURN.map(k => [k, 0])); this.turn = 5; this.turnT = 1;
    this.layout();
  }
  layout() {
    const top = V.top + 46, bot = V.h - 87 - V.bot * .36, p = (bot - top) / 5;
    this.top = top; this.bot = bot; this.p = p; this.s = clamp(p / 130, .82, 1.06);
    const s = this.s, G = i => top + p * i - 14 * s;
    this.pos = { mobile: [84, top + p * .9], colors: [316, top + p * .9], flags: [86, G(2) - 4], choir: [296, G(2) + 2], paint: [84, G(3) + 2], letters: [300, G(3) + 4], baa: [98, G(4)], drum: [292, G(4) - 6], pond: [94, G(5) - 7], freeze: [300, G(5) - 8] };
    this.hill = [G(2) - 34 * s, G(3) - 32 * s, G(4) - 32 * s, G(5) - 86 * s];
    const A = this.A, P = this.pos;
    [['rabbit', -38], ['dog', 0], ['duck', 38]].forEach(([k, d]) => { A[k].s = .275 * s; A[k].x = P.choir[0] + d * s; A[k].y = P.choir[1] - 32 * s - 116 * .275 * s; });
    A.frog.s = .29 * s; A.frog.x = P.pond[0]; A.bear.s = .28 * s; A.bear.x = P.freeze[0]; A.bear.y = P.freeze[1] - 18 * s - 226 * .28 * s;
    A.cat.s = .3 * s; A.cat.x = P.baa[0];
    this.mob ||= new Mobile({ tree: SMALL, wall: .1, string: this.ph === 'night' && 'rgba(255,240,205,.85)', wire: this.ph === 'night' && '#E9D3A6', shapes: ['bird', 'star', 'fish', this.ph === 'night' ? 'leaf' : 'moon'].map(n => ['mob/' + n, 'mob/' + n + '_b']) });
    this.mob.s = .4 * s; this.mob.x = 82; this.mob.y = V.top + 16;
  }
  /** 初めて開いた時に、1回だけ知らせる（電車や病院で、急に鳴ると困るため） */
  enter() {
    if (set.hello) return; const here = f => () => { if (app.scene === this && !app.moving && !app.sheet) f(); };
    const go = here(() => { if (document.querySelector('.toast')) return void setTimeout(go, 1000); toast('消音にしていても、音が出ます。右上のスピーカーの印で消せます', 6500); setTimeout(here(() => save({ hello: 1 })), 2500); }); setTimeout(go, 700);
  }
  leave() { document.querySelector('.toast')?.remove(); }
  /** さわった所にいちばん近い遊び */
  hit(x, y) {
    let best = null, bd = 1e9;
    for (const [k] of PLAYS) { const [px, py] = this.pos[k], s = this.s, cx = k === 'mobile' ? this.mob.x : px, cy = k === 'mobile' ? V.top + 78 : k === 'colors' ? py - 60 * s : py - 34 * s, d = Math.hypot((x - cx) * .9, y - cy); if (d < bd && d < 74) { bd = d; best = k; } }
    return best;
  }
  down(f) {
    const y = V.top + 27, c = this.corner.find(c => Math.hypot(f.x - c.x, f.y - y) < 24);
    if (c) { f.d.c = c; c.sp.v = -4; fx('pop', { v: .5 }); if (c.k === 'parent' || !isOn()) { c.f = f; c.hold = 0; } return; }   // 音を消すのは1回さわるだけ。出すのは長押し（電車などで、子どもが出してしまわないように）
    if (f.y > this.bot + 4) { const i = clamp(Math.floor((f.x - 4) / 128.5), 0, 2); f.d.card = i; this.card[i].v = -4; fx('pop', { v: .6 }); return; }
    const k = this.hit(f.x, f.y); if (!k) { this.poke(f); return; }
    f.d.k = k; this.sp[k].v += 1.9; const i = PLAYS.findIndex(p => p[0] === k); note('mbox', [72, 74, 76, 79, 81, 84, 76, 72, 79, 74][i], { v: .5 }); fx('pop2', { v: .5 });
    if (k === 'mobile') this.mob.breeze(1.6); if (k === 'choir') ['duck', 'dog', 'rabbit'].forEach((a, i) => { this.A[a].hop(.7 + i * .1); }); if (k === 'pond') this.A.frog.hop(1); if (k === 'freeze') this.A.bear.hop(1); if (k === 'baa') { this.pk = true; this.peekT = 3; }
  }
  /** 何もない所をさわっても、音と波紋で返す */
  poke(f) { this.fx.ring(f.x, f.y, 34); note('mbox', [72, 74, 76, 79, 81, 84][Math.floor(clamp(1 - f.y / V.h, 0, .99) * 6)], { v: .3 }); }
  up(f) {
    if (f.cancel) { if (f.d.c) { f.d.c.f = null; f.d.c.hold = 0; } return; }   // 下からのスワイプなど、iPhone が取り上げた指
    if (f.d.c) { const c = f.d.c; if (c.f) { if (c.hold < 1) c.hint = 2; } else if (c.k === 'sound' && !c.done) setOn(false); c.f = null; c.hold = 0; c.done = 0; return; }
    if (f.d.card != null) { if (f.y > this.bot - 20) situation(['cry', 'bored', 'still'][f.d.card]); return; }
    const k = f.d.k; if (!k || this.hit(f.x, f.y) !== k) return;
    const [x, y] = this.pos[k]; say('p_' + k); this.sp[k].v += 2.4; app.go(k, {}, { x, y: y - 40 * this.s });
  }
  update(dt) {
    // 朝・夕・夜が変わったら、空の絵を読んでから切りかえる
    if ((this.phT += dt) > 20) { this.phT = 0; const p = phase(); if (p !== this.ph) load(['home/sky_' + p]).then(() => { this.ph = p; this.mob = null; this.layout(); }, () => { }); }
    this.t += dt; this.fx.update(dt); for (const c of this.card) spring(c, 1, 5, .35, dt);
    for (const c of this.corner) { spring(c.sp, c.f ? 1.12 : 1, 5, .4, dt); c.hint = Math.max(0, (c.hint || 0) - dt); if (c.f) { c.hold += dt / .62; if (Math.hypot(c.f.x - c.x, c.f.y - V.top - 27) > 36) { c.f = null; c.hold = 0; } else if (c.hold >= 1) { c.f = null; c.hold = 0; c.done = 1; if (c.k === 'parent') parents(); else setOn(true); fx('pop2'); } } }
    const t = this.t, A = this.A, P = this.pos, s = this.s, L = this.live;
    // 動くのは、順番に2つずつ。全部がいつも動いていると、選びにくい
    this.turnT -= dt; if (this.turnT < 0) { this.turnT = 3.2; this.turn = (this.turn + 1) % TURN.length; const k = TURN[this.turn]; if (k === 'pond') A.frog.hop(.8); if (k === 'baa') { this.pk = true; this.peekT = 2.6; } }
    for (const k of TURN) L[k] += ((k === TURN[this.turn] || k === TURN[(this.turn + TURN.length - 1) % TURN.length] ? 1 : 0) - L[k]) * (1 - Math.exp(-dt * 2.2));
    for (const k in this.sp) spring(this.sp[k], 0, 3, .22, dt);
    this.peekT -= dt; if (this.peekT < 0) this.pk = false;
    spring(this.peek, this.pk ? 1 : 0, 1.8, .55, dt);
    A.cat.y = P.baa[1] - 48 * s + lerp(38, -14, this.peek.x) * s; A.cat.eyes = this.pk ? 'happy' : 'open';
    const b = t * TAU / 1.6, z = L.freeze;
    A.bear.lean = Math.sin(b) * .12 * z; A.bear.aL = 1.5 + Math.sin(b * 2) * .5 * z; A.bear.aR = -1.5 + Math.sin(b * 2) * .5 * z; A.bear.hr = Math.sin(b) * .1 * z; A.bear.eyes = z > .5 ? 'happy' : 'open';
    ['rabbit', 'dog', 'duck'].forEach((k, i) => { const q = (t * .8 + i * .33) % 1.6; A[k].mouth = L.choir > .5 && q < .9 ? ['U', 'A', 'O'][i] : null; A[k].hr = Math.sin(t * 1.9 + i) * .05 * L.choir; });
    for (const k in A) A[k].update(dt);
    this.mob.update(dt);
  }
  draw(g) {
    const { s, pos: P, hill: H, A, t, ph } = this, w = i => wob(t * .9, i) * .012;
    spr(g, 'home/sky_' + ph, 0, 0);
    const eve = ph === 'eve', far = (n, x, y, s) => eve ? dyed(g, n, EVE, x, y, s) : spr(g, n, x, y, s);
    if (ph !== 'night') { spr(g, 'home/sun', 202, this.top + 62 * s, .74 * s, t * .05); far('home/cloud2', 226 + Math.sin(t * .07) * 24, this.top + 98 * s, .8 * s); }
    far('home/cloud1', ((t * 3 + 100) % 560) - 80, this.top + 168 * s, .62 * s); far('home/mount', 204, H[0] - 84 * s, .98 * s);
    spr(g, 'home/pineA', 14, H[0] + 6, .84 * s, w(1)); spr(g, 'home/pineB', 381, H[0] + 8, 1 * s, w(2));
    spr(g, 'home/far', 0, H[0]);
    spr(g, 'home/pineB', 172, H[0] + 16, .78 * s, w(3)); spr(g, 'home/pineA', 188, H[0] + 21, .72 * s, w(4));
    this.flags(g); this.choir(g);
    spr(g, 'home/mid', 0, H[1]);
    spr(g, 'home/treeA', 194, H[1] + 24, .74 * s, w(5));
    this.easel(g); this.blocks(g);
    spr(g, 'home/bushA', 4, H[1] + 24, .8 * s, w(6)); spr(g, 'home/bushB', 392, H[1] + 30, .8 * s, w(7));
    spr(g, 'home/near', 0, H[2]);
    spr(g, 'home/treeB', 404, H[2] + 14, .74 * s, w(8)); spr(g, 'home/pineN', -4, H[2] + 14, 1 * s, w(9)); spr(g, 'home/shroom', 196, H[2] + 34, 1.05 * s);
    this.box(g); this.drum(g);
    spr(g, 'home/pond', 0, H[3]); this.water(g, H[3]);
    this.pond(g); this.stump(g);
    spr(g, 'home/reedL', 10, this.bot - 32 * s, .92 * s, w(10)); spr(g, 'home/reedR', 388, this.bot - 30 * s, .9 * s, w(11));
    g.strokeStyle = 'rgba(96,78,84,.8)'; g.lineWidth = .7; g.beginPath(); g.moveTo(this.mob.x, -4); g.lineTo(this.mob.x, this.mob.y + 1); g.stroke();
    this.mob.draw(g); this.balloon(g);
    if (ph === 'night') { this.bar(g); g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = NIGHT; g.fillRect(0, 0, W, V.h); g.restore(); this.moon(g); this.lights(g); }
    // 夕方は、低い日ざしの色を地面にのせる
    if (ph === 'eve') { g.save(); g.globalCompositeOperation = 'multiply'; const q = g.createLinearGradient(0, H[0] - 60 * s, 0, V.h); q.addColorStop(0, 'rgba(255,214,186,0)'); q.addColorStop(.12, '#FFD8BE'); q.addColorStop(1, '#F3BFA6'); g.fillStyle = q; g.fillRect(0, 0, W, V.h); g.restore(); }
    this.title(g);
    for (const [k, n] of PLAYS) this.label(g, k, n);
    if (ph === 'night') this.words(g); else this.bar(g);
    this.corners(g); this.fx.draw(g);
  }
  corners(g) {
    const y = V.top + 27;
    for (const c of this.corner) {
      const s = c.sp.x * .84; spr(g, 'ui/btn', c.x, y, s); spr(g, 'ui/i_' + (c.k === 'parent' ? 'parent' : isOn() ? 'sound' : 'mute'), c.x, y, s * .94);
      if (c.hold > 0) { g.save(); g.lineCap = 'round'; g.lineWidth = 4.4; g.strokeStyle = '#E2483D'; g.beginPath(); g.arc(c.x, y, 24, -TAU / 4, -TAU / 4 + TAU * clamp(c.hold)); g.stroke(); g.restore(); }
      if (c.hint > 0) plate(g, c.k === 'parent' ? 'ながく おすと ひらく' : 'ながく おすと おとがでる', c.x - 58, y + 38, 11, { a: clamp(c.hint * 3) });
    }
  }
  k(k) { return 1 + this.sp[k].x; }
  /** 月と星は、夜の色をかけた後に描いて、光らせる */
  moon(g) {
    const { s, t, top } = this, x = 202, y = top + 60 * s, r = 84 * s, q = g.createRadialGradient(x - 17 * s, y, 6 * s, x - 12 * s, y, r); q.addColorStop(0, 'rgba(255,236,176,.3)'); q.addColorStop(.4, 'rgba(255,226,160,.1)'); q.addColorStop(1, 'rgba(255,226,160,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2);
    const star = (x, y, i) => spr(g, 'home/star', x, y, .3 + (i % 3) * .11, i * 1.3, 1, 1, .72 + .28 * Math.sin(t * 1.3 + i * 1.7)); STAR.forEach(([x, f], i) => star(x, V.top * f, i)); STAR2.forEach(([x, d], i) => star(x, top + d * s, i + 6));
    spr(g, 'home/moon', x, y, .74 * s, -.2); dyed(g, 'home/cloud2', NIGHT, 226 + Math.sin(t * .07) * 24, top + 98 * s, .8 * s);
  }
  /** 夜は、置き物のそばに明かりがともる */
  lights(g) {
    const { s, pos: P, t } = this; g.save(); g.globalCompositeOperation = 'lighter';
    [[P.choir[0], P.choir[1] - 30 * s, 92, .5], [P.drum[0], P.drum[1] - 46 * s, 96, .5], [P.letters[0], P.letters[1] - 40 * s, 84, .44], [P.paint[0], P.paint[1] - 50 * s, 84, .4], [P.baa[0], P.baa[1] - 30 * s, 84, .44], [P.colors[0], P.colors[1] - 62 * s, 78, .55], [P.freeze[0], P.freeze[1] - 40 * s, 80, .34], [P.pond[0], P.pond[1] - 26 * s, 74, .34], [P.flags[0], P.flags[1] - 40 * s, 80, .34]].forEach(([x, y, r, a], i) => {
      r *= s; const q = g.createRadialGradient(x, y, 0, x, y, r), v = a * (.92 + Math.sin(t * 1.3 + i * 2) * .08); q.addColorStop(0, `rgba(255,176,86,${v})`); q.addColorStop(.45, `rgba(255,150,70,${v * .42})`); q.addColorStop(1, 'rgba(255,140,60,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2);
    });
    // ほたる
    for (let i = 0; i < 9; i++) { const x = 30 + (i * 83) % 340 + wob(t * .22, i) * 34, y = this.hill[1] + (i * 131) % Math.max(60, this.bot - this.hill[1]) + wob(t * .19, i + 20) * 26, v = clamp(Math.sin(t * .8 + i * 1.9) * 1.5 - .2); if (v <= 0) continue; const q = g.createRadialGradient(x, y, 0, x, y, 9); q.addColorStop(0, `rgba(255,246,170,${v})`); q.addColorStop(.22, `rgba(230,240,110,${v * .5})`); q.addColorStop(1, 'rgba(200,230,90,0)'); g.fillStyle = q; g.fillRect(x - 9, y - 9, 18, 18); }
    g.restore();
  }
  flags(g) {
    const [x, y] = this.pos.flags, s = this.s * .92 * this.k('flags');
    spr(g, 'home/mound', x, y, s);
    [['flagR', -32, -10, 80], ['flagB', 32, 10, 80], ['flagY', 0, 0, 98]].forEach(([n, dx, r, L], i) => {
      const a = r * Math.PI / 180, tx = x + (dx + Math.sin(a) * (L - 17)) * s, ty = y + (-8 - Math.cos(a) * (L - 17)) * s;
      const q = .3 + this.live.flags * .7; spr(g, 'home/' + n, tx, ty, s * .74, a + wob(this.t * 1.7, i) * .05 * q, 1 + wob(this.t * 2.3, i + 4) * .05 * q, 1);
    });
  }
  choir(g) { const [x, y] = this.pos.choir; g.save(); g.beginPath(); g.rect(0, 0, W, y - 32 * this.s); g.clip(); for (const k of ['duck', 'rabbit', 'dog']) this.A[k].draw(g); g.restore(); spr(g, 'home/choir', x, y - 6 * this.s, this.s * .96 * this.k('choir')); }
  easel(g) { const [x, y] = this.pos.paint, s = this.s * 1.02 * this.k('paint'); spr(g, 'home/easel', x, y - 6, s); spr(g, 'home/palette', x + 48 * s, y - 8, s * .92, .1); }
  blocks(g) { const [x, y] = this.pos.letters; spr(g, 'home/blocks', x, y - 2, this.s * 1.02 * this.k('letters')); }
  box(g) {
    const [x, y] = this.pos.baa, s = this.s * .98 * this.k('baa'), c = this.A.cat, u = this.peek.x;
    c.clip = q => q.rect(x - 80, y - 200, 160, 200 - 40 * s); c.draw(g);
    // ふたは、箱の口にかぶさっていて、猫が出ると頭にのったまま上がる
    spr(g, 'home/box', x, y - 4 * s, s); const q = clamp(u * 1.4); spr(g, 'home/lid', x + 5 * q * s, Math.min(y - 45 * s, c.y - 60 * c.s), s * .95, q * (.13 + c.S.hr.x));
  }
  drum(g) {
    const [x, y] = this.pos.drum, s = this.s * .96 * this.k('drum'), b = this.t * 2 % 4;
    spr(g, 'home/taiko', x, y - 6 * s, s);
    const h = i => { const q = (b + i * .5) % 1, z = this.live.drum; return 1 - z + z * (q < .16 ? 1 - q / .16 : Math.min(1, (q - .16) / .4)); };
    spr(g, 'home/bachi', x - 50 * s, y + 2 * s, s * .9, .5 - h(0) * .3); spr(g, 'home/bachi', x + 50 * s, y + 2 * s, s * .9, -.5 + h(1) * .3);
  }
  /** 池の水。4枚の紙が、別々の速さですれちがう */
  water(g, y) { const t = this.t; for (let i = 0; i < 4; i++) spr(g, 'home/w' + i, Math.sin(t * [.42, .33, .5, .27][i] + i * 2.1) * [9, 13, 10, 15][i], y + [19, 40, 62, 86][i] * this.s + Math.sin(t * .9 + i * 1.7) * 1.3); }
  pond(g) { const [x, y] = this.pos.pond, s = this.s * this.k('pond'), b = Math.sin(this.t * 1.4) * 1.2; spr(g, 'home/lily', x - 62 * s, y + 6 + b, .52 * s, .2); spr(g, 'home/lotus', x + 60 * s, y - 4 - b, .8 * s); spr(g, 'home/lily', x, y + 2 - b, 1.12 * s); this.A.frog.y = y - b - 226 * this.A.frog.s + 3; this.A.frog.draw(g); }
  stump(g) { const [x, y] = this.pos.freeze, s = this.s * this.k('freeze'); spr(g, 'home/isle', x, y + 8, 1.06 * s); spr(g, 'home/stump', x, y, .74 * s); this.A.bear.draw(g); }
  balloon(g) { const [x, y] = this.pos.colors, s = this.s * .8 * this.k('colors'); spr(g, 'home/balloon', x + wob(this.t * .5, 3) * 5, y - 52 * s + wob(this.t * .7, 1) * 4, s, wob(this.t * .6, 2) * .05); }
  title(g) { const y = V.top + 27; [146, 187, 228, 268].forEach((x, i) => spr(g, 'home/t' + i, x + 3, y + Math.sin(this.t * 1.6 + i * .8) * 1.4, .8, [-.06, .04, -.03, .06][i] + Math.sin(this.t * 1.1 + i) * .02)); }
  label(g, k, n) {
    const [x, y] = this.pos[k], z = 13, w = width(n, z) + 17, c = this.ph === 'night' ? '#C9C3CF' : '#FBF3E2';
    g.save(); g.translate(x, y + 8); stamp(g, 'lb' + n + c, -w / 2 - 6, -16, w + 14, 36, q => { card(q, -w / 2, -10, w, 20, 6, c, 3); ink(q, n, 0, 0, z, { w: .13 }); }); g.restore();
  }
  bar(g) {
    spr(g, 'ui/bar', 0, this.bot + 4);
    BAR.forEach(([f, c], i) => { const x = 68 + i * 128.5, y = this.bot + 46, q = this.card[i].x; spr(g, 'ui/' + c, x, y, q); spr(g, 'ui/' + f, x, y - 11 * q, .72 * q); });
    this.words(g);
  }
  words(g) { const night = this.ph === 'night'; BAR.forEach(([, , n], i) => { const q = this.card[i].x; g.save(); g.translate(68 + i * 128.5, this.bot + 46 + 21 * q); g.scale(q, q); ink(g, n, 0, 0, 15.5, { w: .125, color: night ? '#FFF1D2' : '#33262A' }); g.restore(); }); }
}
export function phase() { const q = new URLSearchParams(location.search).get('phase'); if (q) return q; const h = new Date().getHours(); return h >= 6 && h < 16 ? 'day' : h >= 16 && h < 19 ? 'eve' : 'night'; }
