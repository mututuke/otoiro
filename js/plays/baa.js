// いないいないばあ。画面いっぱいの顔が、手・毛布・ぼうし・たまご・ドアのうしろにかくれて、さわると すぐ「ばあ！」
import { V, W, spr, names, clamp, lerp, ease, sp, spring, Co, tween, pick, rnd, wob, load, keep } from '../stage.js';
import { FACE, EARP } from '../actors.js';
import { fx, say, note, talkLeft } from '../sound.js';
import { app } from '../app.js';
import { Level } from '../level.js';
import { Fx, pointer, Idle } from './common.js';
import { shade } from './lib_c.js';

const WHO = ['bear', 'rabbit', 'cat', 'panda', 'dog', 'frog'], HIDE = ['hands', 'quilt', 'hat', 'egg', 'door'];
const PROP = { hands: [], quilt: ['bab/quilt'], hat: ['bab/hat'], egg: ['bab/eggT', 'bab/eggB'], door: ['bab/wall', 'bab/doorL', 'bab/doorR'] };
// 場所。うしろの絵 baa/名前 と 手前の絵 baa/名前F、そこで動いている物
const PLACE = { hands: ['hill', 'furo', 'umi', 'party'], quilt: ['yoru'], hat: ['yuki'], egg: ['su'], door: ['ie'] };
const LIVE = { hill: ['home/cloud1', 'home/cloud2', 'tsu/w_chou'], furo: ['baa/ahiru', 'tsu/awaB'], umi: ['baa/uoA', 'baa/uoB', 'tsu/awaB'], party: names('baa/bal'), yoru: ['home/star'], yuki: ['baa/yukiS'], su: ['baa/ha'], ie: ['tsu/w_chou'] };
const spot = n => [...names('baa/' + n), ...LIVE[n]];
const ROUTE = ['hands', 'hands', 'quilt', 'hat', 'hands', 'egg', 'door', 'hands'];   // ★1 で まわる順
const PEEK = { hands: .46, quilt: .2, hat: .3, egg: .3, door: .42 };   // のぞく時に、どれだけ開くか
const EARS = { ...EARP, bear: [66, -40], panda: [66, -40] };
// 「ばあ」のあとの、それぞれの とくいわざ：[口, 頭の動き, 音]
const ACT = { bear: ['A', 'up'], rabbit: ['O', 'ears'], cat: ['E', 'tilt'], panda: ['U', 'munch'], dog: ['Laugh', 'shake'], frog: ['O', 'puff'] };

// うで [肩→ひじ, ひじ→手首, 肩の x, 手の大きさ]。手の行き先 [x, y, かたむき, 手のひらを見せるか] は右手の値で、左手は左右を逆にする
const LIMB = { frog: [62, 88, 62, 1.12], all: [50, 68, 73, 1] };
const POSE = { open: [95, 48, .2, 1], high: [95, 4, .12, 1], low: [99, 84, .34, 1], cheek: [82, 34, -.5, 0], mouth: [40, 78, -.8, 0], hat: [94, 34, -.35, 0], paw: [88, -14, -.1, 1], in: [50, 118, 0, 0] };
/** 重なった紙の下の、やわらかい影。うでが回っても、影はいつも右下に落ちる */
const dark = (g, n, x, y, r, sx, sy, a) => { const q = shade(n, 5); if (!q || a <= .01) return; g.save(); g.globalAlpha *= a; g.translate(x + 3.4, y + 6.4); g.rotate(r); g.scale(sx, sy); g.drawImage(q.c, q.x, q.y, q.w, q.h); g.restore(); };
const friend = w => names(`bab/${w}`);   // 犬は、左うでだけ べつの色（dogL_）
const lim = (s, m) => { if (Math.abs(s.x) > m) { s.x = Math.sign(s.x) * m; if (s.v * s.x > 0) s.v = 0; } };

/** 画面いっぱいの顔。頭の真ん中が (0, 0) */
class Big {
  constructor(who) {
    this.who = who; this.t = rnd(9); this.S = { r: sp(0), x: sp(0), y: sp(0), q: sp(0), ear: sp(0), open: sp(0), lx: sp(0), ly: sp(0), puff: sp(0), wave: sp(0) }; this.r = 0; this.mouth = null; this.eyes = 'open'; this.open = 1; this.blinkT = 2; this.flap = 0; this.body = 1;
    this.cover = 0; this.pose = ['open', 'open']; this.waves = 0; this.arm = [-1, 1].map(d => ({ d, x: sp(0), y: sp(0), r: sp(0), f: sp(0) })); this.settle();
  }
  /** のび縮み。何本の指でたたいても つぶれすぎないように、速さも大きさも上限をつける */
  squash(v = .2) { this.kick('q', -v * 24, 5.2); return this; }
  kick(k, v, max) { const s = this.S[k]; s.v = clamp(s.v + v, -max, max); }
  update(dt) {
    const S = this.S; this.t += dt; const b = Math.sin(this.t * 2.1); spring(S.r, this.r + wob(this.t * .8, 3) * .03 + S.lx.x * .04, 2.8, .34, dt); lim(S.r, .2); spring(S.x, S.lx.x * 6, 3, .5, dt); spring(S.y, b * 1.6, 3, .5, dt); spring(S.q, b * .009, 3.2, .28, dt); lim(S.q, .17);
    spring(S.ear, this.flap - S.r.v * .05, 2.6, .2, dt); lim(S.ear, .5); spring(S.open, this.mouth ? this.open : 0, 9, .75, dt); spring(S.puff, 0, 2.2, .3, dt); spring(S.wave, this.waves, 1.8, .9, dt); const l = this.look; spring(S.lx, l ? clamp(l[0], -1, 1) : 0, 2.6, .8, dt); spring(S.ly, l ? clamp(l[1], -1, 1) : 0, 2.6, .8, dt);
    this.blinkT -= dt; if (this.blinkT < 0) this.blinkT = rnd(2, 4.6); this.blink = this.blinkT < .15 ? Math.sin(this.blinkT / .15 * Math.PI) : 0; if (this.mouth) this.last = this.mouth;
    for (const a of this.arm) { const p = this.reach(a.d); spring(a.x, p[0], 7.5, .66, dt); spring(a.y, p[1], 7.5, .66, dt); spring(a.r, p[2], 6, .5, dt); spring(a.f, p[3], 9, 1, dt); }
  }
  /** 頭といっしょに動く点 */
  onHead(x, y) { const S = this.S, c = Math.cos(S.r.x), s = Math.sin(S.r.x), X = x * (1 - S.q.x * .85), Y = (y - 74) * (1 + S.q.x); return [S.x.x + X * c - Y * s, 74 + S.y.x + X * s + Y * c]; }
  /** 手の行き先。cover = 1 で目をかくし、0 で pose の所へ。顔の前をまっすぐ横切らず、少し外へふくらんでひらく */
  reach(d) {
    const u = clamp(this.cover, -.12, 1.06), P = POSE[this.pose[d < 0 ? 0 : 1]], [ex, ey] = FACE[this.who], w = this.S.wave.x * Math.sin(this.t * 10.5 + d * .9), [hx, hy] = this.onHead(d * (ex + 1), ey + 2), o = Math.sin(clamp(u) * Math.PI) * 9;
    return [lerp(d * P[0] + w * 5, hx, u) + d * o, lerp(P[1] - Math.abs(w) * 3, hy, u), lerp(d * P[2] + w * .17, d * -.16 + this.S.r.x, u), lerp(P[3], 0, clamp(u * 2))];
  }
  settle() { this.S.wave.x = 0; for (const a of this.arm) { const p = this.reach(a.d); [a.x, a.y, a.r, a.f].forEach((s, i) => { s.x = p[i]; s.v = 0; }); } }
  /** 肩と手首のあいだに、ひじを入れる。ひじは外側の下へ曲げる。届かない時は2本ともその分のばすので、つなぎ目は はなれない。
      手が口の前にある時は、ひじを ななめ下に落とし、上のうでを短く見せる（手前へ出したうで） */
  limb(a) {
    const [A0, B0, X, k] = LIMB[this.who] || LIMB.all, d = a.d, sx = d * X, sy = 117, wx = a.x.x - Math.sin(a.r.x) * 25 * k, wy = a.y.x + Math.cos(a.r.x) * 25 * k, dx = wx - sx, dy = wy - sy, l = Math.max(26, Math.hypot(dx, dy)), e = Math.max(1, l / (A0 + B0 - 2)), A = A0 * e, B = B0 * e;
    const q = clamp((A * A - B * B + l * l) / (2 * l), -A, A), h = Math.sqrt(A * A - q * q), ux = dx / l, uy = dy / l, m = .8 * ux - uy * d >= 0 ? 1 : -1, n = ease.io(clamp((74 - l) / 38)), px = lerp(sx + ux * q - uy * h * m - wx, d * 45, n), py = lerp(sy + uy * q + ux * h * m - wy, 51, n), f = B / Math.hypot(px, py), x = wx + px * f, y = wy + py * f;
    return { d, k, sx, sy, x, y, wx, wy, up: Math.atan2(x - sx, sy - y), fo: Math.atan2(wx - x, y - wy), eu: Math.hypot(x - sx, y - sy) / A0, ef: Math.hypot(wx - x, wy - y) / B0, r: a.r.x, f: clamp(a.f.x) };
  }
  part(d, p) { return `bab/${this.who === 'dog' && d < 0 ? 'dogL' : this.who}_${p}`; }
  upper(g, q) { const n = this.part(q.d, 'U'); dark(g, n, q.sx, q.sy, q.up, q.d, q.eu, .3); spr(g, n, q.sx, q.sy, 1, q.up, q.d, q.eu); }
  fore(g, q) {
    const F = this.part(q.d, 'F'), H = this.part(q.d, q.f < .5 ? 'B' : 'P'), w = Math.max(.35, Math.abs(1 - 2 * q.f)) * q.k * q.d;
    dark(g, F, q.x, q.y, q.fo, q.d, q.ef, .34); dark(g, H, q.wx, q.wy, q.r, w, q.k, .34); spr(g, F, q.x, q.y, 1, q.fo, q.d, q.ef); spr(g, H, q.wx, q.wy, 1, q.r, w, q.k);
  }
  hands(g, x, y, s) { g.save(); g.translate(x, y); g.scale(s, s); for (const a of this.arm) this.fore(g, this.limb(a)); g.restore(); }
  /** ふちに かけた手 */
  grip(g, d, x, y, s, u = 1) { if (u > .04) spr(g, this.part(d, 'G'), x, y, s, d * .05, d, u); }
  draw(g, x, y, s, fore = 1) {
    const S = this.S, w = this.who, [ex, ey, my] = FACE[w], lx = S.lx.x, ly = S.ly.x, n = p => `bab/${w}_${p}`, L = this.arm.map(a => this.limb(a)); g.save(); g.translate(x, y); g.scale(s, s);
    if (this.body) { g.save(); g.translate(0, -26); g.scale(1.3, 1.3); spr(g, n('body')); g.restore(); } for (const q of L) this.upper(g, q);
    g.save(); g.translate(S.x.x, 74 + S.y.x); g.rotate(S.r.x); g.scale(1 - S.q.x * .85, 1 + S.q.x); g.translate(0, -74);
    if (w !== 'frog') for (const d of [-1, 1]) { const [px, py] = EARS[w]; g.save(); g.translate(d * px, py); g.rotate(d * Math.max(-.12, S.ear.x) + S.ear.x * .1); g.translate(-d * px, -py); spr(g, n(d < 0 ? 'earL' : 'earR')); g.restore(); }
    spr(g, n('head'), 0, 0, 1, 0, 1 + S.puff.x * .1, 1 + S.puff.x * .03);
    const e = this.eyes === 'open' && this.blink > .5 ? 'shut' : this.eyes, E = { open: 'eye', happy: 'eyeHappy', shut: 'eyeShut' }[e] + (w === 'panda' && e !== 'open' ? 'W' : ''), z = 1.14;
    for (const d of [-1, 1]) spr(g, 'cast/face_' + E, d * ex + lx * 6, ey + ly * 5, z, 0, 1, e === 'open' ? 1 - this.blink * .8 : 1);
    const o_ = clamp(S.open.x, 0, 1.25), m = this.mouth || this.last; g.translate(lx * 4, my + ly * 3); if (o_ > .08 && m) spr(g, 'cast/face_m' + m, 0, 0, 1.06, 0, .6 + .4 * o_, o_); else spr(g, w === 'frog' ? 'cast/face_mWide' : 'cast/face_mSmile'); g.restore();
    if (fore) for (const q of L) this.fore(g, q); g.restore();
  }
}

const ALONE = [5.5, 5.5, 5.5, 5.5, 11, 18, 30];   // ★1 で だれもさわらない時に、自分から「ばあ」をするまでの秒。だんだん間をあけて、7回でやめる

const BASE = () => [...names('cast/face_'), 'pnd/hand1', 'pnd/handD'];
let first = null;   // files() で決めた、はじめの友だちと場所。開くたびに変わる

export default class {
  static files(o = {}) { const hide = o.hide || 'hands'; first = { who: o.who || pick(WHO), hide, at: o.at || pick(PLACE[hide]) }; return [...BASE(), ...spot(first.at), ...friend(first.who), ...PROP[hide]]; }
  static sounds() { return ['fx_boing', 'mari', 'bell', 'mbox', 'fx_swishU', 'fx_swishD', 'fx_tada', 'fx_pop2', 'fx_acrack0', 'fx_don', 'inai', 'baa', 'baa2', 'baa3', 'dareka', ...WHO.map(w => 'a_' + w)]; }
  constructor(o) {
    this.fx = new Fx(); this.co = new Co(); this.idle = new Idle(4); this.t = 0; this.n = 0; this.calm = 15; this.turn = 1; this.old = null; this.shake = sp(0); this.lv = new Level('baa', [1, 1, 2, 3, 3], 3); this.buttons = [this.lv.button(0)]; this.state = 'hide'; this.hideT = 0; this.alone = 0;
    this.bag = []; const { who, hide, at } = first; this.been = { [hide]: PLACE[hide].indexOf(at) }; this.off = pick([0, 1, 4, 7]); this.p = this.page(0, who, hide, at); this.ahead();
  }
  layout() { }
  onLevel() { if (this.state !== 'move') this.next(); }
  /** 1人ぶんの場面 */
  page(i, who, hide, at) { const p = { i, at, who, hide, gr: sp(0), a: new Big(who), bk: new Fx(), cov: sp(1), z: sp(1), ray: sp(0), up: sp(0), tilt: sp(0), turns: 0, tap: 0, pk: 0 }; this.tuck(p); p.a.cover = hide === 'hands' ? 1 : 0; p.a.settle(); return p; }
  /** かくれ方に合う場所を、順ぐりに */
  where(h) { const n = this.been[h] = (this.been[h] ?? -1) + 1; return PLACE[h][n % PLACE[h].length]; }
  /** 次の友だちと、かくれる所。まだ会っていない順に */
  choose() {
    const n = this.lv.n; if (!this.bag.length) { const k = WHO.indexOf(this.p?.who); this.bag = n === 1 ? [...WHO.slice(k + 1), ...WHO.slice(0, k)] : WHO.filter(w => w !== this.p?.who).sort(() => Math.random() - .5); } const who = this.bag.shift(), i = (this.p?.i || 0) + 1;
    const hide = n === 1 ? ROUTE[(i + this.off) % ROUTE.length] : n === 3 ? pick(['quilt', 'egg', 'door']) : pick(HIDE.filter(h => h !== this.p?.hide)); return { i, who, hide, at: this.where(hide) };
  }
  ahead() { this.nx = this.choose(); const F = [...friend(this.nx.who), ...PROP[this.nx.hide], ...PROP[this.p.hide], ...spot(this.nx.at)]; this.ready = 0; const id = this.rid = {}; load(F).then(() => { if (this.rid === id) this.ready = 1; }, () => { if (this.rid === id) this.ready = 2; }); }
  enter() { this.later(.5, () => this.call()); }
  later(s, f) { this.co.run((function* () { yield s; f(); })()); }
  call() { if (this.state !== 'hide') return; if (this.lv.n === 3) say('dareka'); else say('inai'); }
  // ---- かくれる・出る
  hide() { const p = this.p; this.state = 'hide'; this.hideT = 0; p.cov.to = 1; this.tuck(p); fx(p.hide === 'door' ? 'don' : 'swishD', { v: .45 }); note('mari', 55, { v: .3 }); note('mari', 60, { v: .25, t: .2 }); this.later(.25, () => this.call()); }
  /** かくれている時の、顔と手 */
  tuck(p) { const a = p.a; a.mouth = null; a.eyes = 'open'; a.r = a.flap = a.waves = 0; const h = { hat: 'hat', egg: 'in', quilt: 'in' }[p.hide] || 'open'; a.pose = [h, h]; }
  /** ばあ！ 顔が、画面の手前まで とび出す */
  baa(f, right) {
    const p = this.p, a = p.a; this.state = 'baa'; p.pk = 0; this.baaT = 0; this.quiet = 0; this.n++; p.turns++; p.cov.to = 0; p.z.v += 5.4; p.ray.v += 19; this.shake.v += 9; a.eyes = 'open'; a.blinkT = 1.7; a.mouth = 'A'; a.open = 1.12; a.squash(-.16); a.kick('ear', 9, 9); a.pose = p.hide === 'egg' ? ['high', 'high'] : ['open', 'open']; a.waves = 1; p.tilt.v += rnd(-5, 5);
    // 効果音は「ば」の出だしを隠さないように、少しだけ後ろへ
    say(pick(['baa', 'baa2', 'baa3'])); fx('boing', { v: .36, t: .09 }); if (p.hide === 'egg') fx('acrack0', { v: .5, t: .06 }); [72, 76, 79, 84].forEach((m, i) => note('bell', m, { v: .26, t: .13 + i * .05 })); this.idle.touch(); this.co.clear(); this.co.run(this.after(right)); this.lv.win(right !== false);
  }
  *after(right) {
    const p = this.p, a = p.a, [m, k] = ACT[p.who], y = this.cy(p); yield .07; p.bk.confetti(W / 2, y - 40, 34, 1.5); this.fx.confetti(W / 2, y - 60, 10, 1.7); yield .75; a.eyes = 'happy'; a.mouth = 'Laugh'; a.open = 1; a.squash(.12); yield .5; yield () => !talkLeft();
    // とくいわざ
    if (p.turns === 1) say('a_' + p.who); a.mouth = m; a.eyes = m === 'E' || m === 'U' ? 'happy' : 'open'; a.pose = { up: ['high', 'high'], ears: ['high', 'high'], tilt: ['mouth', 'paw'], munch: ['mouth', 'mouth'], shake: ['open', 'high'], puff: ['cheek', 'cheek'] }[k]; if (k === 'munch' || k === 'puff' || k === 'tilt') a.waves = 0;
    for (let i = 0; i < 6; i++) { if (k === 'tilt') a.r = (i % 2 ? 1 : -1) * .13; if (k === 'shake') { a.r = (i % 2 ? 1 : -1) * .09; a.pose = i % 2 ? ['high', 'open'] : ['open', 'high']; } if (k === 'tilt') a.kick('wave', i % 2 ? 5 : -5, 6); if (k === 'ears') a.flap = (i % 2 ? .32 : -.16); if (k === 'puff') { a.S.puff.v += 9; a.open = i % 2 ? .4 : 1.1; } if (k === 'munch') a.open = i % 2 ? .25 : .9; if (k === 'up') { p.z.v += .7; a.open = i % 2 ? 1.15 : .8; } yield .17; }
    a.r = 0; a.flap = 0; a.mouth = 'Laugh'; a.eyes = 'happy'; a.open = .8; a.pose = ['open', 'open']; a.waves = 1; yield .4; yield () => !talkLeft() && (this.quiet > .7 || this.baaT > 6.5); a.eyes = 'open'; a.mouth = null; a.waves = 0; yield .25;
    const lim = [3, 2, 1][this.lv.n - 1]; if (p.turns >= lim) { if (app.breath()) return; yield () => !talkLeft(); this.next(); } else this.hide();
  }
  /** 出ている時にさわると、さわった所で へんな顔をする */
  poke(f) {
    const p = this.p, a = p.a; this.quiet = 0; if (this.t - (this.pokeT ?? -1) < .1) { this.fx.confetti(f.x, f.y, 2, .7); return; } this.pokeT = this.t; p.tap++; a.squash(.16); p.z.v = Math.min(2.4, p.z.v + 1.2); a.kick('r', (f.x < W / 2 ? 1 : -1) * 2.4, 2.4); a.kick('ear', rnd(-8, 8), 9); a.mouth = ['O', 'U', 'A', 'E', 'Laugh'][p.tap % 5]; a.open = 1.1; a.eyes = ['open', 'shut', 'happy'][p.tap % 3]; a.S.puff.v = 5; fx(p.tap % 3 ? 'pop2' : 'boing', { v: .5, rate: rnd(.85, 1.25) }); note('mbox', [72, 74, 76, 79, 81, 84][p.tap % 6], { v: .4 }); this.fx.confetti(f.x, f.y, 7, .7);
  }
  next() {
    this.co.clear(); this.state = 'move'; this.co.run((function* () {
      if (!this.nx) this.ahead(); yield () => this.ready; if (this.ready === 2) { this.ahead(); this.state = 'baa'; this.hide(); return; }
      const { i, who, hide, at } = this.nx, p = this.page(i, who, hide, at); this.old = this.p; this.p = p; this.turn = 0; if (this.lv.n === 3) this.quiz(p); else this.ask = null; fx('swishU', { v: .5 }); yield* tween(.55, q => { this.turn = q; }, ease.io); this.turn = 1; this.old = null; this.state = 'hide'; this.hideT = 0; this.idle.touch(); this.ahead();
      keep([...BASE(), ...names('ui/'), ...friend(who), ...friend(this.nx.who), ...PROP[hide], ...PROP[this.nx.hide], ...spot(at), ...spot(this.nx.at), ...(this.lv.n === 3 ? WHO.flatMap(w => names(`cast/${w}_`)) : [])]); yield .15; this.call();
    }).bind(this)());
  }
  // ---- ★3 だれかな？ 耳や頭の先だけを見て、当てる
  quiz(p) { const L = WHO.filter(w => w !== p.who).sort(() => Math.random() - .5).slice(0, 2); L.splice(Math.floor(Math.random() * 3), 0, p.who); this.ask = L.map((w, i) => ({ w, x: W / 2 + (i - 1) * 112, s: sp(0), h: sp(0), face: null })); this.heads = 0; load(WHO.flatMap(w => [`cast/${w}_head`, `cast/${w}_earL`, `cast/${w}_earR`].filter(n => names(n).length))).then(() => { this.heads = 1; }, () => { this.ask = null; }); }   // 札は、顔の絵がそろってから出す（目だけが先に うかんで見えないように）
  qy() { return V.h - 62 - V.bot * .5; }
  // ---- 指
  down(f) {
    this.idle.touch(); this.alone = 0; if (this.state === 'move') { this.fx.confetti(f.x, f.y, 5, .6); fx('pop2', { v: .3 }); return; }
    if (this.state === 'baa') { this.poke(f); return; }
    if (this.ask && this.heads) { const q = this.ask.find(q => Math.hypot(q.x - f.x, this.qy() - f.y) < 54); if (q) { q.h.v += 8; const ok = q.w === this.p.who; this.ask = null; if (ok) { fx('tada', { v: .5 }); this.fx.rain(20); } this.baa(f, ok); if (!ok) this.lv.miss(); return; } this.p.tilt.v += 4; this.p.cov.v -= 3.4; fx('pop2', { v: .4 }); return; }
    this.baa(f);
  }
  // ---- 時間
  cy(p) { return V.h * .47 + (p.hide === 'egg' ? 6 : p.hide === 'door' ? 20 : 0); }
  update(dt) {
    this.t += dt; this.co.update(dt); this.fx.update(dt); spring(this.shake, 0, 7, .22, dt); this.hideT += dt; this.baaT = (this.baaT || 0) + dt; this.quiet = (this.quiet || 0) + dt; if (this.ask) for (const q of this.ask) { spring(q.s, this.state === 'hide' && this.heads ? 1 : 0, 3, .5, dt); spring(q.h, 0, 2.6, .2, dt); }
    for (const p of [this.p, this.old]) if (p) {
      const h = p.cov.to !== 0; spring(p.cov, h ? 1 - PEEK[p.hide] * p.pk : 0, h ? 2.1 : p.hide === 'hat' || p.hide === 'egg' ? 3 : 3.8, h ? .72 : .52, dt); spring(p.z, h ? .9 : 1, 2.3, .34, dt); spring(p.ray, 0, .9, .75, dt); spring(p.up, h ? PEEK.egg * p.pk * (p.hide === 'egg') : 1, 2.6, .5, dt); spring(p.tilt, 0, 1.7, .22, dt); spring(p.gr, h && (p.pk || p.hide === 'quilt') ? 1 : 0, 6, .8, dt); p.bk.update(dt); p.a.look = h ? null : [Math.sin(this.t * .7) * .25, 0]; p.a.cover = p.hide === 'hands' ? p.cov.x : 0; p.a.update(dt);
      // かくれている間、ときどき のぞく
      if (h && p === this.p && this.state === 'hide') { const c = (this.hideT + 1.6) % 2.6, k = this.hideT > .5 && c < .75 ? 1 : 0; if (k && !p.pk) { p.tilt.v += rnd(2, 4) * (Math.random() < .5 ? -1 : 1); if (this.hideT < 16) note('mari', pick([62, 64, 67]), { v: .16 }); } p.pk = k; }
    }
    if (this.state === 'hide' && !this.ask && this.lv.n === 1 && this.hideT > (ALONE[this.alone] ?? 1e9) && !talkLeft()) { this.alone++; this.baa(); }
    this.idle.update(dt);
  }
  // ---- 絵
  draw(g) {
    const p = this.p, x = Math.round((this.turn - 1) * W * V.k) / V.k; g.save(); g.translate(0, this.shake.x * 1.4);
    if (this.old) {
      this.sheet(g, this.old, 0); const e = x + W, q = g.createLinearGradient(e, 0, e + 30, 0); q.addColorStop(0, 'rgba(52,24,48,.42)'); q.addColorStop(.4, 'rgba(52,24,48,.15)'); q.addColorStop(1, 'rgba(52,24,48,0)'); g.fillStyle = q; g.fillRect(e, 0, 30, V.h);
      g.save(); g.beginPath(); g.rect(0, 0, e, V.h); g.clip(); this.sheet(g, p, x); g.fillStyle = 'rgba(255,253,244,.8)'; g.fillRect(e - 1.2, 0, 1.2, V.h); g.restore();
    } else this.sheet(g, p, 0);
    g.restore(); if (this.ask) this.drawAsk(g); this.fx.draw(g);
    if (this.state === 'hide' && !this.ask && this.hideT > 1.5 && (this.n < 2 || this.hideT > 5)) pointer(g, W / 2 + 26, this.cy(p) + 40, this.hideT - 1.5);
    // ★3 は、札にさわる事だけを、順に見せる（答えは さわらない）
    if (this.ask && this.heads && this.state === 'hide') { const t = this.idle.t - (this.n < 1 ? 2 : 5), q = this.ask[Math.floor(Math.max(0, t) / 1.5) % 3]; if (t > 0) pointer(g, q.x, this.qy() - 30, t, { down: 1 }); }
  }
  drawAsk(g) { for (const q of this.ask) { const y = this.qy(), s = q.s.x; if (s < .02) continue; spr(g, 'ui/btn', q.x, y, 2.05 * s * (1 + q.h.x * .06)); g.save(); g.translate(q.x, y + (q.w === 'rabbit' ? 9 : 2)); g.scale(.3 * s, .3 * s); const w = q.w, [ex, ey, my] = FACE[w]; for (const e of ['earL', 'earR']) spr(g, `cast/${w}_${e}`); spr(g, `cast/${w}_head`); for (const d of [-1, 1]) spr(g, 'cast/face_eye', d * ex, ey, 1.2); g.translate(0, my); spr(g, w === 'frog' ? 'cast/face_mWide' : 'cast/face_mSmile'); g.restore(); } }
  /** 場所で動いている物。f = 1 は、顔より手前 */
  alive(g, p, y0, f) {
    const t = this.t + 30, run = (v, o, m) => ((t * v + o) % (W + m * 2) + W + m * 2) % (W + m * 2) - m, rise = (i, v, lo, hi) => { const u = (t * v + i * .377) % 1; return [y0 + lerp(lo, hi, u), clamp(Math.min(u * 6, (1 - u) * 5))]; }, S = Math.sin;
    const cho = (x, y, s) => spr(g, 'tsu/w_chou', x + S(t * .7) * 12, y0 + y + S(t * 1.9) * 7, s, S(t * .9) * .16 + .2, .62 + .38 * S(t * 13));
    ({
      hill: () => { if (f) return cho(330, 640, .4); spr(g, 'home/cloud1', run(5, 210, 90), y0 + 176, .92); spr(g, 'home/cloud2', run(-4, 60, 90), y0 + 122, .7); },
      furo: () => { if (!f) for (const [i, x, s] of [[0, 30, .34], [1, 362, .42], [2, 96, .24], [3, 318, .26]]) { const [y, a] = rise(i, .06, 660, 120); spr(g, 'tsu/awaB', x + S(t * .8 + i * 2) * 9, y, s, 0, 1, 1, a * .6); } else spr(g, 'baa/ahiru', 322 + S(t * .5) * 5, y0 + 698 + S(t * 1.7) * 2.4, .92, S(t * 1.7 + 1) * .05); },
      umi: () => { if (!f) { spr(g, 'baa/uoA', run(-17, 330, 80), y0 + 262 + S(t * .9) * 6, .62, S(t * 5) * .03); spr(g, 'baa/uoB', run(-11, 90, 80), y0 + 196 + S(t * .7 + 2) * 6, .5, S(t * 4) * .03); } else for (const [i, x, s] of [[0, 26, .2], [1, 368, .26], [2, 52, .13], [3, 346, .14]]) { const [y, a] = rise(i, .085, 700, 170); spr(g, 'tsu/awaB', x + S(t * 1.6 + i * 2) * 6, y, s, 0, 1, 1, a * .8); } },
      party: () => { if (!f) for (const [i, x, y, s] of [[0, 34, 286, .9], [2, 362, 272, .96], [1, 78, 240, .74]]) { const r = S(t * .9 + i * 2) * .07; g.save(); g.translate(x, y0 + y + S(t * 1.2 + i) * 4); g.rotate(r); g.strokeStyle = '#FFF6EA'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, 40 * s); g.quadraticCurveTo(8 * S(t + i), 150, 0, 330); g.stroke(); spr(g, 'baa/bal' + i, 0, 0, s); g.restore(); } },
      yoru: () => { if (!f) for (const [i, x, y, s] of [[0, 100, 128, 1.5], [1, 146, 190, 1.9], [2, 186, 104, 1.3]]) { const r = S(t * .8 + i * 1.9) * .05; g.save(); g.translate(x, y0 - 40); g.rotate(r); g.strokeStyle = 'rgba(222,226,250,.55)'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, y + 30); g.stroke(); spr(g, 'home/star', 0, y + 40, s, S(t * .6 + i) * .3); g.restore(); } },
      yuki: () => { for (let i = f; i < 26; i += f ? 5 : 1) { if (!f && i % 5 === 1) continue; const d = f ? .72 : .26 + i * 7 % 5 * .06, v = 20 + d * 44, y = ((t * v + i * 97) % (V.h + 60)) - 30; spr(g, 'baa/yukiS', ((i * 61 + S(t * .5 + i) * 16) % (W + 20) + W + 20) % (W + 20) - 10, y, d, t * (.3 + i % 3 * .2) + i, 1, 1, .95); } },
      su: () => { for (let i = f; i < 6; i += 2) { const y = ((t * (26 + i * 3) + i * 163) % (V.h + 80)) - 40; spr(g, 'baa/ha', [40, 352, 118, 20, 300, 372][i] + S(t * 1.1 + i * 2) * 26, y, f ? .82 : .6, S(t * 1.1 + i * 2 + .8) * .9 + i, .6 + .4 * S(t * 1.6 + i)); } },
      ie: () => { if (f) cho(326, 700, .42); },
    })[p.at]();
  }
  sheet(g, p, dx) {
    const y0 = V.h - 880, c = p.cov.x, k = clamp((V.h - 210) / 600, .82, 1.06), a = p.a, w = p.who, big = 1.4 * k, cy = this.cy(p), cx = W / 2 + p.tilt.x * 3; g.save(); g.translate(dx, 0);
    // 「ばあ」のとびらで、手前の絵ほど大きくせまる
    const at = 'baa/' + p.at, pop = Math.max(-.3, p.ray.x), layer = (n, z, py) => { g.save(); g.translate(196.5, y0 + py); g.scale(z, z); g.translate(-196.5, -py); spr(g, n); g.restore(); }, back = () => { layer(at, 1.02 + pop * .026, 420); this.alive(g, p, y0, 0); p.bk.draw(g); }, front = () => { if (names(at + 'F').length) layer(at + 'F', 1.01 + pop * .06, 880); this.alive(g, p, y0, 1); };
    if (p.hide === 'door') {
      const open = clamp(1 - c), out = open > .8 && p.cov.to === 0 && p.z.x > .93, inside = () => a.draw(g, cx, cy + 34 * k, big * .9 * p.z.x), hx = 151;
      const wall = () => { spr(g, 'bab/wall', 0, y0); for (const d of [-1, 1]) { const th = open * 1.42 + (c > .9 ? Math.abs(p.tilt.x) * .05 : 0), q = Math.cos(th); g.save(); g.translate(196.5 + d * hx, y0 + 270); g.transform(q, d * Math.sin(th) * .055, 0, 1 + Math.sin(th) * .035, 0, 0); spr(g, d < 0 ? 'bab/doorL' : 'bab/doorR'); g.restore(); } };
      g.save(); g.beginPath(); g.rect(40, y0 + 130, 313, 540); g.clip(); back(); inside(); g.restore(); wall(); if (out) inside();
    } else if (p.hide === 'egg') {
      const s = big * .94 * p.z.x, e = 1.1 * k, r = p.tilt.x * .03, up = p.up.x, ey = cy + 66 * k; back(); a.body = 0; g.save(); g.beginPath(); g.rect(-60, -400, W + 120, ey + 400 + (26 * up + 25) * k); g.clip(); a.draw(g, cx, cy + lerp(w === 'rabbit' ? 92 : 40, -40, up) * k, s); g.restore();
      const shell = (n, x, y, rot) => { g.save(); g.translate(x, y); g.rotate(rot); g.scale(e, e); spr(g, n); g.restore(); };
      shell('bab/eggT', cx + lerp(0, 26, up) * k, ey - lerp(0, w === 'rabbit' ? 268 : w === 'frog' ? 262 : 222, up) * k + a.S.y.x, r + up * .2 + a.S.r.x * up); shell('bab/eggB', cx, ey + 26 * k * up, r * .6);
      g.save(); g.translate(cx, ey + 26 * k * up); g.rotate(r * .6); for (const d of [-1, 1]) a.grip(g, d, d * 96 * k, -20 * k, 1.05 * k, p.gr.x); g.restore();
    } else {
      back(); a.body = 1; a.draw(g, cx, cy, big * p.z.x, p.hide !== 'hat');
      if (p.hide === 'hat') { const u = clamp(1 - c, -.1, 1.1), sc = lerp(1.02, .74, u) * k; g.save(); g.translate(cx + u * 10 + p.tilt.x * 2, cy + lerp(-27, w === 'frog' ? -206 : -134, u) * k - (1 - Math.abs(u * 2 - 1)) * 60 * k + a.S.y.x); g.rotate(u * .13 + p.tilt.x * .035 + a.S.r.x * u); g.scale(sc, sc); spr(g, 'bab/hat'); g.restore(); a.hands(g, cx, cy, big * p.z.x); }
      if (p.hide === 'quilt') { const y = lerp(y0 + 742, cy - 66 * k, clamp(c, -.08, 1.08)); g.save(); g.translate(W / 2, y); g.rotate(p.tilt.x * .012 * clamp(c)); g.transform(1, 0, p.cov.v * .01, 1, 0, 0); spr(g, 'bab/quilt', 0, 0, 1.02, 0, 1, Math.max(1, (V.h - y) / 540)); for (const d of [-1, 1]) a.grip(g, d, d * 74 * k, 2, 1.36 * k, p.gr.x * clamp((c - .42) / .14)); g.restore(); }
    }
    front(); g.restore();
  }
}
