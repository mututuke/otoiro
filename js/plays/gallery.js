// びじゅつかん。自分の作品の壁の右に、さわると動きだす「めいがの へや」がつづく。横に長い1本のろうか
import { V, W, canvas, spr, mip, rect, clamp, lerp, ease, rnd, pick, sp, spring, Co, tween, fingers } from '../stage.js';
import { Actor, castFiles } from '../actors.js';
import { fx, say, note, talkLeft, load as loadSound } from '../sound.js';
import { app } from '../app.js';
import { artIds, getArt, removeArt, addArt, toUrl, memo, remember } from '../store.js';
import { stamp, card, ink } from '../text.js';
import { bg, Fx, stand, frame, txt, dot, pointer } from './common.js';
import { Gl, PICS } from './lib_g.js';

// ろうかの場所。名画は 0, 1, 2 …（1枚の間は P）、自分の作品は -1（いちばん新しい）, -2 …（1ページは画面の横はば）
const P = 350, GATE = 36, N = PICS.length;
/** 額ぶちの絵ごとの、外の大きさの半分と、ふちのはば、角の飾りの大きさ */
const FR = { f_gold: [104, 132, 21, 46], f_wood: [104, 132, 16, 26], f_white: [104, 132, 14, 24] };
/** 絵ごとの、ねこ・ぞうのかぶり物 [絵, ねこ, ぞう]。それぞれ [x, y, 大きさ, 傾き, 頭の後ろに描くか] */
const HAT = { wav: ['hat_wav', [0, 0, 1, 0], [0, -14, 1.04, 0]], sun: ['hat_sun', [0, 2, 1, 0, 1], [104, -72, .38, .34]], sta: ['hat_sta', [0, 0, 1, 0], [-4, -8, 1, -.08]], mon: ['hat_mon', [0, 0, 1, 0], [0, -10, 1.04, .1]], kan: ['hat_kan', [0, 0, 1, 0], [0, -8, 1, 0]], kle: ['hat_kle', [0, 0, 1, 0], [0, -10, 1.06, 0]] };
const PN = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81];
let pre = null, POOL = null, SHD = null; const ids = () => artIds().then(l => ({ l }), () => ({ l: [], err: 1 }));

export default class {
  static files() { return ['gal/wall', 'gal/frame', 'gal/wall2', 'gal/gate', 'gal/f_gold', 'gal/f_wood', 'gal/f_white', 'gal/lamp', ...Object.values(HAT).map(h => 'gal/' + h[0]), 'pnd/hand1', ...castFiles(['cat', 'elephant'])]; }
  static sounds() { pre = ids(); return ['mbox', 'bell', 'fx_bwood', 'nanikana', 'kirei', 'p_gallery', 'kazatta', 'ga_tsugi', 'ga_mieru']; }
  constructor(o) {
    this.from = o.from; this.fx = new Fx(); this.co = new Co(); this.t = 0; this.list = null; this.big = null; this.z = sp(0); this.live = null; this.idle = 0; this.nud = 0; this.push = 0; this.x = 0; this.vx = 0; this.A = [new Actor('cat', { s: .45 }), new Actor('elephant', { s: .47 })]; this.res = 1; this.H = this.A.map((a, i) => ({ k: null, y: 0, v: 0, out: 0, r: sp(0), i })); this.O = []; this.drip = 1.6; this.poke = 0; this.lit = PICS.map(() => 0);
    this.gl = new Gl(); this.S = PICS.map(C => { const s = new C(this); s.C = C; return s; }); const last = memo.gallery?.last ?? -1; let k = Math.floor(rnd(N)); if (k === last) k = (k + 1 + Math.floor(rnd(N - 1))) % N; if (o.pic != null) k = clamp(+o.pic, 0, N - 1); this.first = k; this.at0(this.from === 'paint' ? -1 : k);
    this.buttons = [app.button('pen', 0, () => app.go('paint', {}, { x: W - 32, y: V.top + 26 }), { hide: () => !!this.big || !!this.live }), app.button('close', 0, () => this.live ? this.shut() : this.close(), { hide: () => !this.big && !this.live }), app.button('share', 1, () => this.share(), { late: 1, hide: () => !this.big }), app.button('trash', 2, () => this.drop(), { hide: () => !this.big }),
      app.button('gallery', 1, () => this.hang(), { hide: () => !this.live?.s.hangs, active: false })];
    (pre || ids()).then(r => { this.err = r.err; this.fill(r.l); if (r.l.length && !this.from && o.pic == null && this.t < .6) this.at0(-1); }); if (o.big) this.co.run((function* () { yield () => this.S[k].ready; this.open(k); }).bind(this)());
  }
  /** 作品を見ている間は、遊んだ時間に数えない。名画で遊んでいる間は数える */
  get free() { return !this.live; }
  fill(l) { const old = new Map(this.list?.map(a => [a.id, a])); this.list = l.map(id => old.get(id) || { id, w: 345, h: 560 }); if (this.to < 0) this.to = Math.max(this.to, -this.pages); this.x = clamp(this.x, this.stop(-this.pages), this.stop(N - 1)); this.layout(); }
  async reload() { const r = await ids(); this.err = r.err; this.fill(r.l); }
  get pages() { return Math.max(1, Math.ceil((this.list?.length || 0) / 4)); }
  stop(n) { return n < 0 ? n * W : GATE - 14 + n * P; }
  at0(n) { this.to = n; this.x = this.stop(n); this.want(); }
  /** 1枚なら大きく1つ、2枚なら横に2つ、3枚からは4つずつ */
  layout() {
    this.floor = V.h - 880 + 640; const top = V.top + 62, room = this.floor - 26 - top, n = this.list?.length || 0, few = n === 1 || n === 2;
    this.fw = n === 1 ? 210 : n === 2 ? 140 : 128; this.fs = n === 1 ? .92 : n === 2 ? .74 : .62; this.fh = few ? room - 56 : Math.min(room / 2 - 40, 196); this.gy = few ? [top + room / 2, top + room / 2] : [top + 14 + this.fh / 2, top + 14 + this.fh * 1.5 + 44];
    const t = V.top + 54, r = this.floor - 48 - 34 - t; this.cy = t + r / 2; this.S.forEach(s => { const [w, h] = s.C.size, f = FR[s.C.frame], e = 2 * f[2] * .82; s.bw = Math.min(312, (r - e) * w / h); s.bh = s.bw * h / w; });
    this.A.forEach((a, i) => stand(a, i ? W - 84 : 84, V.h - 58 - V.bot * .4));
  }
  // ---------------------------------------------------------------- 絵に合わせて、かぶり物が落ちてくる・絵の中の物がこぼれ出る
  get key() { const i = this.live ? this.live.i : this.to; return i >= 0 ? this.S[i].C.key : null; }
  dress(dt) {
    const k = this.key; this.H.forEach((h, i) => {
      const a = this.A[i]; spring(h.r, a.S.ear.x * .5 - a.S.hr.v * .02, 2.6, .24, dt);
      if (h.k !== k && !h.out) h.out = .01; if (h.out) { h.out += dt * 5; if (h.out < 1) return; h.k = k; h.out = 0; h.y = k ? -330 - i * 170 : 0; h.v = 0; return; }
      if (h.k && (h.y < 0 || h.v)) { h.v += 2100 * dt; h.y += h.v * dt; if (h.y >= 0) { h.y = 0; if (h.v > 260) { a.squash(-.10); h.r.v += i ? 3 : -3; fx('pop', { v: .3, rate: .9 + i * .16 }); h.v *= -.22; } else h.v = 0; } }
    });
  }
  hat(g, i, back) {
    const h = this.H[i], c = h.k && HAT[h.k]; if (!c) return; const [x, y, s, r, b] = c[i + 1]; if (!!b !== back) return; const a = this.A[i], S = a.S, u = h.out;
    g.save(); g.translate(a.x, a.y + 222 * a.s + S.jump.x * a.s); g.rotate(S.rot.x); g.transform(1, 0, -S.lean.x, 1, 0, 0); g.scale(a.s * S.sx.x, a.s * S.sy.x); g.translate(S.hx.x, S.hy.x - 150); g.rotate(S.hr.x); g.translate(x, y - 72 + h.y - u * u * 130); g.translate(0, -52); g.rotate(r + h.r.x + u * .5); g.translate(0, 52); spr(g, 'gal/' + c[0], 0, 0, s, 0, 1, 1, 1 - u); g.restore();
  }
  /** 絵の中の物を、額の外へこぼす。x, y は画面の場所 */
  spill(i, x, y, n, v = 1) {
    const s = this.S[i], C = s.C; if (!s.ready) return; s.pc = s.pc || this.pieces(s); if (!s.pc.length) return;
    for (let j = 0; j < n; j++) { if (this.O.length > 40) this.O.shift(); const c = pick(s.pc), up = C.falls === 'star'; this.O.push({ c, k: C.falls, x: x + this.x + rnd(-18, 18), y: y + rnd(-10, 10), vx: rnd(-1, 1) * (v > .5 ? 170 : 24), vy: up ? rnd(-1, 1) * 90 * v : rnd(-330, -120) * v, r: rnd(-1, 1), w: rnd(-5, 5) * v, t: 0, s: rnd(.8, 1.12), life: rnd(7, 11), f: this.floor + rnd(40, V.h - this.floor - 26 - V.bot * .4), n: 0, a: rnd(7) }); }
  }
  /** こぼれる物の絵を、絵の部品から作っておく */
  pieces(s) { const L = [], k = 3, gl = this.gl; for (let i = 0; i < 6; i++) { if (!gl.begin(56, 56, k)) return []; gl.translate(28, 28); s.piece(gl, i); gl.flush(); const c = canvas(56 * k, 56 * k); c.getContext('2d').drawImage(gl.cv, 0, 0, gl.pw, gl.ph, 0, 0, c.width, c.height); L.push(c); } return L; }
  things(dt) {
    const L = this.live; if (!L && this.to >= 0 && !this.big && (this.drip -= dt) < 0) { this.drip = rnd(1.8, 3.4); const [x, y, w, h] = this.box(this.to), up = this.S[this.to].C.falls === 'star'; this.spill(this.to, x + rnd(-.42, .42) * w, up ? y - h * .4 : y + h * .44, 1, .3); }
    for (const o of this.O) {
      o.t += dt; if (o.k === 'star') { o.vx += Math.sin(o.t * 1.1 + o.a) * 16 * dt; o.vy += Math.cos(o.t * .9 + o.a) * 16 * dt; const d = Math.exp(-dt * 1.4); o.vx *= d; o.vy *= d; const e = this.cy - (this.S[clamp(this.to, 0, N - 1)].bh / 2 + 30), lo = V.top + 66; o.vy += ((o.y < e ? clamp(o.y, lo, e) : e) - o.y) * dt * 1.4; o.x += o.vx * dt; o.y += o.vy * dt; o.r += dt * .5; continue; }
      if (o.down) { o.x += o.vx * dt; o.vx *= Math.exp(-dt * 5); o.r += o.vx * dt * .04; continue; }
      if (o.k === 'leaf') { o.vy = Math.min(o.vy + 300 * dt, 74); o.vx += Math.sin(o.t * 3.4 + o.a) * 260 * dt; o.vx *= Math.exp(-dt * 1.4); o.r += Math.sin(o.t * 3.4 + o.a) * dt * 2.6; } else { o.vy += 900 * dt; o.r += o.w * dt; }
      o.x += o.vx * dt; o.y += o.vy * dt; if (o.y > o.f && o.vy > 0) { o.y = o.f; const v = o.vy, on = Math.abs(o.x - this.x - W / 2) < W * .6; if (o.k === 'leaf' || o.k === 'drop') { o.down = 1; o.vx *= .2; if (o.k === 'drop') o.life = Math.min(o.life, o.t + 1.6); } else { const b = o.k === 'ball' ? .56 : .34; o.vy = -v * b; o.vx *= .8; o.w = o.vx * .05; if (on && v > 150 && o.n < 3) fx(o.k === 'ball' ? 'pop' : 'bwood', { v: Math.min(.16, v / 3400), rate: 1.1 + o.a * .06 }); if (v < 90) { o.down = 1; o.vy = 0; if (o.k === 'block') o.r = Math.round(o.r / (Math.PI / 2)) * Math.PI / 2 + (o.a - 3.5) * .05; } o.n++; } }
    }
    this.O = this.O.filter(o => o.t < o.life);
  }
  bits(g, front) {
    if (!SHD) { SHD = canvas(48, 48); const c = SHD.getContext('2d'), r = c.createRadialGradient(24, 24, 0, 24, 24, 24); r.addColorStop(0, 'rgba(42,20,32,.8)'); r.addColorStop(.45, 'rgba(42,20,32,.5)'); r.addColorStop(1, 'rgba(42,20,32,0)'); c.fillStyle = r; c.fillRect(0, 0, 48, 48); }
    const y0 = this.A[0].y + 222 * this.A[0].s - 8; for (const o of this.O) { if ((o.k !== 'star' && o.f > y0) !== front) continue; const x = o.x - this.x; if (x < -40 || x > W + 40) continue; const e = clamp((o.life - o.t) * 2.4), flat = o.down && (o.k === 'leaf' || o.k === 'drop'), s = o.s * (o.k === 'star' ? .9 + Math.sin(o.t * 3 + o.a) * .1 : 1) * (o.k === 'drop' ? 1 : e) * clamp(o.t * 9);
      if (o.k !== 'star') { const h = clamp((o.f - o.y) / 260); g.globalAlpha = .5 * (1 - h * .8) * e; const rw = 20 * s * (1 + h * .7); g.drawImage(SHD, x + 3 + h * 16 - rw, o.f + 9 * s - rw * .36, rw * 2, rw * .72); }
      g.globalAlpha = o.k === 'drop' ? e : 1; g.save(); g.translate(x, o.y); if (flat) g.scale(1.1, .62); g.rotate(o.r); g.drawImage(o.c, -28 * s, -28 * s, 56 * s, 56 * s); g.restore(); g.globalAlpha = 1; }
  }
  /** 絵に合わせた、ねこ・ぞうの動き */
  dance() {
    const t = this.t, k = this.key; this.A.forEach((a, i) => {
      a.rot = a.lean = a.hr = a.hx = a.hy = 0; a.sx = a.sy = 1; const d = i ? -1 : 1;
      if (k === 'wav') { a.rot = Math.sin(t * 1.7 + i * .5) * .085; a.hy = Math.cos(t * 1.7 + i * .5) * 3; } else if (k === 'sun') { a.lean = Math.sin(t * 1.2 + i * .7) * .075; a.sy = 1 + Math.sin(t * 2.4 + i) * .022; } else if (k === 'sta') a.hr = Math.sin(t * .8 + i) * .07;
      else if (k === 'mon') { const n = Math.floor(t * 1.9 + i * 2) % 4; a.hr = [.13, 0, -.13, 0][n]; a.hx = [7, 0, -7, 0][n]; } else if (k === 'kan') { const n = Math.floor(t * 1.5); if (n !== this.bt && (n & 1) === i) { a.hop(.5); this.H[i].r.v += d * 1.6; } if (i) this.bt = n; } else if (k === 'kle') { const u = Math.sin(t * 2 + i * Math.PI); a.sy = 1 + .055 * u; a.sx = 1 - .035 * u; }
    });
  }
  // ---------------------------------------------------------------- 名画
  /** いま見ている絵と、その両どなりだけを読む。遠い絵は手放す */
  want() {
    const c = clamp(this.to, -1, N - 1); this.S.forEach((s, i) => { const d = Math.abs(i - c); if (d <= 1 && !s.asked) { s.asked = 1; this.co.run((function* () { yield d ? .5 : 0; if (!s.asked) return; const F = s.C.files; this.gl.need(F).then(() => { if (s.asked) { s.ready = 1; s.fa = 0; this.safe(s, () => s.tick(0)); } }, () => { s.asked = 0; this.co.run((function* () { yield 3; this.want(); }).bind(this)()); }); if (d < 1) loadSound(s.C.sounds); }).bind(this)()); } else if (d < 1) loadSound(s.C.sounds); else if (d > 1 && s.asked && this.live?.s !== s) { s.asked = s.ready = 0; this.gl.free(s.C.files); } });
  }
  /** 絵1枚ずつ守る。1枚でつまずいても、ほかの絵と壁は消えない */
  safe(s, f) { try { f(); return true; } catch (e) { if (!s.bad) { s.bad = 1; console.error(s.C.key, e); } return false; } }
  /** 額の中の、絵の場所 [中心x, 中心y, 横, 縦, 大きさ] */
  box(i, q = this.live?.i === i ? this.z2 : 0) { const s = this.S[i], cx = this.stop(i) + W / 2 - this.x; return [lerp(cx, W / 2, q), lerp(this.cy, V.h / 2, q), lerp(s.bw, W + 64, q), lerp(s.bh, V.h + 90, q), lerp(s.bw / s.C.size[0], 1, q)]; }
  get z2() { return this.live?.z ?? 0; }
  /** 画面の点を、絵の中の点へ */
  into(i, f) { const [x, y, , , s] = this.box(i); return [(f.x - x) / s, (f.y - y) / s]; }
  hitPic(f) { if (this.to < 0) return -1; for (const i of [this.to, this.to - 1, this.to + 1]) { if (!this.S[i]) continue; const [x, y, w, h] = this.box(i); if (Math.abs(f.x - x) < w / 2 + 14 && Math.abs(f.y - y) < h / 2 + 14) return i; } return -1; }
  /** 絵の中へ入る。額が広がって、画面のふちをこえていく */
  open(i) {
    if (this.live || !this.S[i].ready) return; const s = this.S[i]; this.to = i; this.live = { i, s, z: 0 }; this.idle = 0; remember('gallery', { last: i }); fx('swishU', { v: .4 }); s.enter?.(); const L = this.live;
    this.co.run((function* () { const x0 = this.x; yield* tween(.75, p => { L.z = p; this.x = lerp(x0, this.stop(i), Math.min(1, p * 2)); }, ease.io); L.in = 1; if (this.told !== s.C.key) { this.told = s.C.key; if (!talkLeft()) say(s.C.told); } }).bind(this)());
  }
  shut(next) { const L = this.live; if (!L || L.out) return; L.out = 1; fx('swishD', { v: .35 }); L.s.leave?.(); for (const f of fingers.values()) f.d.no = 1; L.s.F.clear(); const z0 = L.z; this.co.run((function* () { yield* tween(.65, p => { L.z = z0 * (1 - p); }, ease.io); if (this.live === L) this.live = null; this.idle = 0; this.A.forEach(a => a.hop(.7)); this.tour = next ? 1 : 0; this.drip = 2.4; for (let i = 0; i < 4; i++) this.spill(L.i, W / 2 + rnd(-110, 110), this.cy + rnd(0, .3) * this.S[L.i].bh, 3, .9); }).bind(this)()); }
  breath() { return app.breath(true); }
  /** いまの絵を、画像にする（かざる時に使う） */
  shoot(s, k) { const gl = this.gl, c = canvas(W * k, V.h * k); if (!gl.begin(W, V.h, k)) return null; gl.translate(W / 2, V.h / 2); s.q = 1; s.draw(gl); gl.flush(); c.getContext('2d').drawImage(gl.cv, 0, 0, gl.pw, gl.ph, 0, 0, c.width, c.height); return c; }
  /** 自分で作った絵を、作品の壁にかざる */
  async hang() { const s = this.live?.s; if (!s?.hangs || this.fly) return; const c = s.picture(); if (!c) return; fx('stick', { v: .8 }); this.fly = { c, p: 0 }; this.co.run((function* () { yield* tween(.9, p => { this.fly.p = p; }, ease.io); this.fly = null; this.fx.confetti(60, V.h * .4, 14); say('kazatta'); }).bind(this)()); try { await addArt(c, { st: s.C.key }); this.reload(); } catch (e) { console.warn('save', e); (await import('../ui.js')).toast('絵を保存できませんでした'); } }
  // ---------------------------------------------------------------- 自分の作品
  /** 見えるページの絵だけを読む。遠いページの分は手放す */
  im(a) {
    if (!a.im && !a.wait) { a.wait = 1; getArt(a.id).then(r => { if (!r) throw 0; Object.assign(a, r); const q = a.im = new Image(), u = toUrl(a); q.onload = q.onerror = () => { a.ok = 1; URL.revokeObjectURL(u); }; q.src = u; }).catch(() => { a.ok = 1; }).finally(() => { a.wait = a.ok && !a.im; }); }
    return a.im?.complete && a.im.naturalWidth ? a.im : null;
  }
  drain(a) { if (a.im) { a.im.src = ''; a.im = a.data = null; a.ok = 0; } }
  at(i) { const p = Math.floor(i / 4), k = i % 4; return [this.stop(-1 - p) + W / 2 + ([0, 0, 97][this.list.length] ?? 88) * (k % 2 ? 1 : -1) - this.x, this.gy[k >> 1]]; }
  size(a, h) { const r = a.w / a.h, w = Math.min(h * r, this.fw); return [w, w / r]; }
  // ---------------------------------------------------------------- 指
  down(f) {
    this.idle = 0; this.tour = 0; if (this.live) { if (this.live.out) { f.d.no = 1; return; } const [x, y] = this.into(this.live.i, f); f.d.live = 1; this.live.s.down(x, y, f); return; }
    // f.d.x は、下で絵のほうが使う。同じ名前にすると、なぞった時に、ろうかがはしまで飛ぶ
    f.d.gx = this.x; f.d.to = this.to; f.d.t = this.t; this.nud = 1; this.push = 0; if (!this.drag) this.drag = f; this.vx = 0; if (this.big) return;
    const i = this.hitPic(f); if (i >= 0 && this.S[i].ready) { const [x, y] = this.into(i, f); f.d.pic = i; this.S[i].down(x, y, f); this.S[i].F.delete(f.id); this.A.forEach(a => a.hop(.6)); this.spill(i, f.x, f.y, 6); this.poke = 1; return; }
    if (this.to >= 0 && this.S[this.to].ready) { const [x, y, , h] = this.box(this.to); if (Math.abs(f.x - x) < 116 && Math.abs(f.y - y - h / 2 - 46) < 28) { f.d.bit = 1; note('mbox', 76, { v: .4 }); say(this.S[this.to].C.told); this.told = this.key; return; } }
    const o = this.O.find(o => Math.hypot(o.x - this.x - f.x, o.y - f.y) < 28); if (o) { f.d.bit = 1; o.down = 0; o.n = 0; o.vy = o.k === 'star' ? -120 : rnd(-460, -330); o.vx += rnd(-90, 90); o.w = rnd(-9, 9); o.life = Math.max(o.life, o.t + 4); if (o.k === 'drop') o.life = o.t + 2; note('mbox', pick(PN) + 12, { v: .5 }); fx('pop', { v: .3, rate: rnd(1, 1.3) }); this.A.forEach(a => a.hop(.4)); }
  }
  move(f) {
    if (f.d.no) return; if (f.d.live) { if (this.live) { this.idle = 0; const [x, y] = this.into(this.live.i, f); this.live.s.move(x, y, f); } return; }
    if (this.big || this.live || this.drag !== f) return; this.idle = 0; this.x = clamp(f.d.gx - (f.x - f.sx), this.stop(-this.pages) - 40, this.stop(N - 1) + 40);
  }
  up(f) {
    if (this.drag === f) this.drag = null; if (f.d.no) return; if (f.d.live) { if (this.live) { const [x, y] = this.into(this.live.i, f); this.live.s.up(x, y, f); } return; } if (this.live) return;
    if (this.big) { if (f.tap) { const [, , w, h] = this.B; if (Math.abs(f.x - W / 2) > w / 2 + 24 || Math.abs(f.y - this.B[1]) > h / 2 + 24) this.close(); else { say('nanikana'); this.z.v += 1.2; } } return; }
    if (f.dist > 14 && !f.tap) { const dx = f.x - f.sx, far = Math.round(Math.abs(dx) / W); if (f.d.to == null) return; this.go(f.d.to + (Math.abs(dx) > 36 ? -Math.sign(dx) * Math.max(1, far) : 0)); return; }
    if (f.d.pic >= 0) { if (!f.cancel) this.open(f.d.pic); return; }
    if (!f.tap || f.d.bit) return; const e = this.edge(f); if (e) { this.go(this.to + e); return; }
    if (this.to < 0 && this.list && !this.list.length) { if (f.y < this.floor && f.x < -this.x) app.go('paint', {}, f); return; }
    const i = this.list?.findIndex((a, i) => { const [x, y] = this.at(i), [w, h] = this.size(a, this.fh); return Math.abs(f.x - x) < w / 2 + 16 && Math.abs(f.y - y) < h / 2 + 16; }) ?? -1; if (i >= 0) { this.big = { a: this.list[i], i }; this.z.to = 1; fx('stick', { v: .5 }); this.A.forEach(a => a.hop(.7)); this.co.run((function* () { yield .7; if (this.big) say('nanikana'); }).bind(this)()); return; }
    const a = this.A.find(a => a.hit(f.x, f.y)); if (a) { a.hop(1); say('kirei'); }
  }
  /** 名画のへやで、画面のはしにのぞいている、となりの額 */
  edge(f) { return this.to < 0 || Math.abs(f.y - this.cy) > 200 ? 0 : f.x < 26 ? -1 : f.x > W - 26 && this.to < N - 1 ? 1 : 0; }
  go(n) { n = clamp(n, -this.pages, N - 1); if (n !== this.to) { fx('flip', { v: .4 }); note('mbox', 72 + [0, 2, 4, 7, 9, 12][((n % 6) + 6) % 6], { v: .3 }); this.A.forEach((a, i) => { a.hop(.5); }); } this.to = n; this.want(); this.idle = 0; if (n >= 0) this.co.run((function* () { yield .42; if (this.to === n && !this.live) for (const [t, i, m, v, dur] of this.S[n].C.motif) note(i, m, { v: v * .8, t, dur }); if (this.to === n && !this.live && n === 0) fx('gnami', { v: .2 }); }).bind(this)()); }
  close() { this.z.to = 0; const b = this.big; fx('pop', { v: .4 }); this.co.run((function* () { yield () => this.z.x < .03 && this.z.to === 0; if (this.big === b) this.big = null; }).bind(this)()); }
  async share() { const a = this.big?.a; if (!a) return; const f = new File([a.data], `otoiro-${a.id}.jpg`, { type: a.type }); try { if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] }); else { const u = toUrl(a), k = document.createElement('a'); k.href = u; k.download = f.name; k.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); } } catch (e) { if (e.name !== 'AbortError') (await import('../ui.js')).toast('共有できませんでした'); } }
  async drop() { const b = this.big; if (!b) return; const { ask } = await import('../ui.js'); if (!await ask('この絵を消しますか？', '消すと、元にもどせません。', '長押しで消す', 'やめる', .9)) return; await removeArt(b.a.id); this.big = null; this.z.x = this.z.to = 0; fx('swishD', { v: .4 }); this.reload(); }
  leave() { this.gl.end(); this.S.forEach(s => s.leave?.()); }
  // ---------------------------------------------------------------- 進める
  update(dt) {
    this.t += dt; this.idle += dt; this.co.update(dt); this.fx.update(dt); spring(this.z, this.z.to || 0, 2.6, .72, dt); const L = this.live;
    // 押したままでも、少し待てば絵の中へ入る
    const d = this.drag; if (d && !L && !this.big && d.d.pic >= 0 && d.dist < 10 && this.t - d.d.t > .26) { this.drag = null; const i = d.d.pic; d.d.live = 1; this.open(i); if (this.live) { const [x, y] = this.into(i, d); this.live.s.F.set(d.id, d); d.d.y0 = y; } }
    this.hintSwipe(dt); if (!this.drag && !L) { const to = this.stop(this.to) + this.push; this.x += (to - this.x) * Math.min(1, dt * (Math.abs(to - this.x) > W * 1.6 ? 3 : 8)); }
    this.S.forEach((s, i) => { if (!s.ready) return; s.fa = Math.min(1, s.fa + dt * 4); if (L ? L.s === s : Math.abs(this.stop(i) - this.x) < W) this.safe(s, () => s.tick(dt)); });
    if (L && !L.out && this.idle > 16) this.shut(1); if (!L && this.tour && this.idle > 3.2 && !this.big) { this.tour = 0; this.go(this.to >= N - 1 ? 0 : this.to + 1); say('ga_tsugi'); }
    if (!L || L.out || L.z < .9) { this.dance(); this.dress(dt); } this.things(dt); this.poke *= Math.exp(-dt * 2); this.lit.forEach((v, i) => { this.lit[i] = v + ((i === this.to ? 1 : 0) - v) * Math.min(1, dt * 3.2); });
    this.A.forEach((a, i) => { const st = this.key === 'sta' ? 1 : 0; a.look = this.big ? { x: W / 2, y: V.h * .4 } : this.to >= 0 ? { x: W / 2 + (st ? Math.cos(this.t * 1.3) * 150 : Math.sin(this.t * .4 + i * 2) * 60), y: this.cy + (st ? Math.sin(this.t * 1.3) * 150 : 0) } : { x: W / 2 + Math.sin(this.t * .4 + i * 2) * 150, y: V.h * .3 }; a.eyes = this.big && this.z.to ? 'happy' : 'open'; if (!L || L.z < .6) a.update(dt); });
  }
  /** 入って1秒ほどで1回だけ、ろうかを少し引いて見せる。となりにも絵があることが、字を読まなくても分かる */
  hintSwipe(dt) { this.push = 0; if (!this.asked && this.to >= 0 && !this.live && this.idle > 6.5 && this.t > 6.5) { this.asked = 1; say('ga_mieru'); } if (this.nud === 0 && this.idle > 1 && this.t > 1 && !this.live && !this.big) this.nud = .001; if (this.nud > 0 && this.nud < 1) { this.nud += dt / 1.9; const u = this.nud, e = u < .7 ? ease.io(clamp((u - .2) / .5)) : 1 - ease.io((u - .7) / .3); this.push = (this.to < N - 1 ? 92 : -92) * e; } }
  // ---------------------------------------------------------------- 描く
  draw(g) {
    const L = this.live, z = L?.z ?? 0; if (z < .995) this.walls(g); const k = this.x; if (L) { if (z < .995) for (const i of [L.i - 1, L.i + 1]) if (this.S[i]) this.pic(g, i); this.pic(g, L.i); } else this.S.forEach((s, i) => { if (Math.abs(this.stop(i) - k) < W + 10) this.pic(g, i); });
    if (z < .995) { if (!z) this.bits(g, false); g.save(); g.translate(0, z * 260); this.A.forEach((a, i) => { this.hat(g, i, true); a.draw(g); this.hat(g, i, false); }); g.restore(); if (!z) this.bits(g, true); } if (!L) this.dots(g); if (this.big) this.bigView(g); this.hints(g); this.fx.draw(g);
    const f = this.fly; if (f) { const s = lerp(.86, .12, f.p), r = f.c.width / f.c.height, h = 420 * s, w = h * r, x = lerp(W / 2, -40, f.p), y = lerp(V.h / 2, V.h * .4, f.p) - Math.sin(f.p * Math.PI) * 60; g.save(); g.translate(x, y); g.rotate(-f.p * .3); g.drawImage(f.c, -w / 2, -h / 2, w, h); frame(g, 0, 0, w, h, .8 * s + .1); g.restore(); }
  }
  walls(g) {
    const x = this.x, y = V.h - 880; if (x < 0) for (let i = Math.floor(x / W); i * W - x < W && i < 0; i++) { g.save(); g.translate(i * W - x, 0); bg(g, 'gal/wall'); g.restore(); }
    const im = mip('gal/wall2', 1), R = rect('gal/wall2'), k = im ? im.width / R[2] : 1; for (let i = Math.max(0, Math.floor((x - 20) / P)); im && i * P - x < W + 20; i++) { const X = i * P - x, e = i ? 40 : 0; g.drawImage(im, e * k, 0, (R[2] - e) * k, im.height, X - 20 + e, y, R[2] - e, 880); if (i && X > -30) for (let j = 0; j < 10; j++) { g.globalAlpha = (j + .5) / 10; g.drawImage(im, j * 4 * k, 0, 4 * k, im.height, X - 20 + j * 4, y, 4, 880); } g.globalAlpha = 1; } if (Math.abs(x + W / 2) < W) spr(g, 'gal/gate', -x, y); const e = this.stop(N - 1) + W + 24 - x; if (e < W + 60) spr(g, 'gal/gate', e, y); this.works(g);
  }
  works(g) {
    const L = this.list || [], pg = -this.x / W - 1; L.forEach((a, i) => { const d = Math.abs(Math.floor(i / 4) - pg); if (d < 1.4) this.im(a); else if (d > 1.9 && this.big?.i !== i) this.drain(a); });
    L.forEach((a, i) => { const [x, y] = this.at(i); if (x < -120 || x > W + 120 || this.big?.i === i || !a.ok) return; const [w, h] = this.size(a, this.fh), im = this.im(a); g.save(); g.fillStyle = '#FFFEFA'; g.fillRect(x - w / 2 - 1, y - h / 2 - 1, w + 2, h + 2); if (im) { g.globalAlpha = im.a = Math.min(1, (im.a || 0) + .09); g.drawImage(im, x - w / 2, y - h / 2, w, h); g.globalAlpha = 1; } frame(g, x, y, w, h, this.fs); g.restore(); });
    if (this.list && !L.length && this.x < -20) { const x = -W / 2 - this.x, y = (this.gy[0] + this.gy[1]) / 2; frame(g, x, y, 150, 200, .9); txt(g, this.err ? '絵を 読みこめません' : 'まだ 絵がありません', x, y - 12, 14.5); txt(g, this.err ? 'アプリを閉じて、開き直してください' : 'さわると、えのぐへ', x, y + 14, this.err ? 9.5 : 12.5, { color: '#7A6672' }); }
  }
  /** 額の上の明かりと、壁に落ちる光。いま見ている絵だけ、ともる */
  light(g, i, cx, cy, w, h, q) {
    const v = this.lit[i] * clamp(1 - q * 4), y = cy - h / 2 - FR[this.S[i].C.frame][2] * .82 - 19, sw = Math.sin(this.t * 1.3) * .012; if (q > .3) return;
    if (!POOL) { POOL = canvas(120, 150); const c = POOL.getContext('2d'), f = (x, y, r, e, m) => { const o = c.createRadialGradient(0, 0, 0, 0, 0, r); o.addColorStop(0, `rgba(255,232,170,${m})`); o.addColorStop(.5, `rgba(255,226,160,${m * .5})`); o.addColorStop(1, 'rgba(255,222,150,0)'); c.save(); c.translate(x, y); c.scale(1, e); c.fillStyle = o; c.fillRect(-r, -r, r * 2, r * 2); c.restore(); }; f(60, 40, 58, .64, .55); f(60, 76, 60, 1.2, .26); }
    if (v > .01) { g.globalAlpha = v; g.drawImage(POOL, cx - w * .82, y - h * .30 - 20, w * 1.64, h * 1.62 + 60); g.globalAlpha = 1; }
    spr(g, 'gal/lamp', cx, y, .82, sw * (1 + this.poke * 5), 1, 1, clamp(1 - q * 4));
  }
  pic(g, i) {
    const s = this.S[i], [cx, cy, w, h, sc] = this.box(i), q = this.live?.i === i ? this.live.z : 0, R = v => Math.round(v * V.k) / V.k, x0 = R(Math.max(0, cx - w / 2)), x1 = Math.min(W, cx + w / 2), y0 = R(Math.max(0, cy - h / 2)), y1 = Math.min(V.h, cy + h / 2), gl = this.gl;
    this.light(g, i, cx, cy, w, h, q); if (x1 - x0 > 1) { const tone = () => { g.fillStyle = s.C.tone; g.fillRect(x0, y0, x1 - x0, y1 - y0); }; if (!s.ready || s.fa < 1) tone(); const K = Math.min(V.k, lerp(V.k, 2.4, clamp(q * 3))) * this.res; if (s.ready && gl.begin(x1 - x0, y1 - y0, K)) { gl.translate(cx - x0, cy - y0); gl.scale(sc); s.q = q; s.vw = w / sc / 2; s.vh = h / sc / 2; s.vb = Math.min(s.vh, (V.h - cy) / sc); if (this.safe(s, () => { s.draw(gl); gl.flush(); })) { if (s.fa < 1) g.globalAlpha = s.fa; g.drawImage(gl.cv, 0, 0, gl.pw, gl.ph, x0, y0, gl.pw / K, gl.ph / K); g.globalAlpha = 1; } else tone(); } }
    if (q < .995) { this.rim(g, s.C.frame, cx, cy, w, h, .82 + q * .5); if (q < .3) { g.save(); g.globalAlpha = 1 - q / .3; this.label(g, s.C, cx, cy + h / 2 + 46); g.restore(); } }
  }
  /** 額ぶち。角はそのまま、辺だけ伸ばす */
  rim(g, n, x, y, w, h, s) {
    const N2 = 'gal/' + n, R = rect(N2), im = mip(N2, s); if (!im) return; const [a, b, f, c] = FR[n], k = im.width / R[2], P2 = v => Math.round(v * V.k) / V.k, ox = x - w / 2 - f * s, ox2 = x + w / 2 + f * s, oy = y - h / 2 - f * s, oy2 = y + h / 2 + f * s;
    const X = [0, -a + c - R[0], a - c - R[0], R[2]], Y = [0, -b + c - R[1], b - c - R[1], R[3]], dx = [P2(ox + (R[0] + a) * s), P2(ox + c * s), P2(ox2 - c * s), P2(ox2 + (R[0] + R[2] - a) * s)], dy = [P2(oy + (R[1] + b) * s), P2(oy + c * s), P2(oy2 - c * s), P2(oy2 + (R[1] + R[3] - b) * s)];
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) if (i !== 1 || j !== 1) g.drawImage(im, X[i] * k, Y[j] * k, (X[i + 1] - X[i]) * k, (Y[j + 1] - Y[j]) * k, dx[i], dy[j], dx[i + 1] - dx[i], dy[j + 1] - dy[j]);
  }
  /** 題の札。上は子供が読むひらがな、下は大人が読む題名・作者・年。さわると、題を声で言う */
  label(g, C, x, y) { stamp(g, 'lb' + C.key, x - 114, y - 34, 230, 72, q => { card(q, x - 105, y - 27, 210, 54, 4, '#FBF7EC', 5); ink(q, C.kana, x, y - 11, 21, { w: .13 }); q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = '#5E5049'; q.font = '600 9px "Hiragino Mincho ProN","Yu Mincho",serif'; q.fillText(C.title, x, y + 8, 198); q.fillStyle = '#75665F'; q.font = '500 8px "Hiragino Sans","Yu Gothic",sans-serif'; q.fillText(C.by, x, y + 19, 198); }); }
  dots(g) {
    const n = this.pages, y = this.floor + 8, cur = Math.round(this.to), m = n > 7 ? 0 : n, all = m + N, x0 = W / 2 - (all - 1) * 8.5; if (!m) txt(g, `${clamp(-cur, 1, n)} / ${n}`, W / 2, this.floor - 14, 14, { a: cur < 0 ? 1 : 0 });
    for (let i = 0; i < all; i++) { const k = i - m, on = k === cur, X = x0 + i * 17; if (k < 0) dot(g, X, y, on ? 5 : 3.6, on ? '#D8453A' : '#FFFDF6'); else stamp(g, 'sq' + this.S[k].C.key + on, X - 9, y - 9, 20, 20, q => { const r = on ? 5.4 : 3.8; card(q, X - r, y - r, r * 2, r * 2, 1.4, '#FFFDF6', 2.5); q.fillStyle = this.S[k].C.tone; q.fillRect(X - r + 1.5, y - r + 1.5, r * 2 - 3.2, r * 2 - 3.2); }); }
  }
  bigView(g) { const b = this.big, z = this.z.x, [x0, y0] = this.at(b.i), [w0, h0] = this.size(b.a, this.fh), r = b.a.w / b.a.h, H = Math.min((V.h - V.top - V.bot) - 150, 292 / r), w1 = H * r, y1 = V.top + 62 + (V.h - V.top - V.bot - 86) / 2, im = this.im(b.a); g.fillStyle = `rgba(48,28,40,${clamp(z) * .62})`; g.fillRect(0, 0, W, V.h); const w = lerp(w0, w1, z), h = w / r, x = lerp(x0, W / 2, z), y = lerp(y0, y1, z); this.B = [x, y1, w1, H]; if (im) g.drawImage(im, x - w / 2, y - h / 2, w, h); g.save(); g.translate(x, y); g.scale(w / w1, w / w1); frame(g, 0, 0, w1, H, 1); g.restore(); }
  /** お手本の指。壁では「絵をたたく」と「横へはらう」、絵の中では、その絵の遊びかた */
  hints(g) {
    const L = this.live, t = this.idle; if (this.big || fingers.size || this.fly) return;
    if (L) { const t0 = L.s.played ? 5 : 1.5; if (L.in && !L.out && !L.s.busy && t > t0) { const h = L.s.hint?.(t) || [0, 0], [x, y, , , s] = this.box(L.i); pointer(g, x + h[0] * s, Math.max(V.top + 92, y + h[1] * s), t - t0, { a: clamp((t - t0) * 3) }); } return; }
    if (this.nud > 0 && this.nud < 1) { const u = this.nud, e = ease.io(clamp((u - .2) / .5)), a = clamp(Math.min(u * 7, (1 - u) * 6)), k = this.to < N - 1 ? 1 : -1; spr(g, 'pnd/hand1', W / 2 + k * (96 - e * 190) + 16, this.cy + 88 + Math.sin(u * 3.1) * -10, .74, k * (.12 - e * .22), 1, 1, a); return; }
    if (this.to >= 0 && this.S[this.to].ready && t > 3.4) { const s = this.S[this.to], u = t - 3.4; pointer(g, W / 2 + s.bw * .12, this.cy + s.bh * .1, u, { s: .7, a: clamp(Math.min(u * 3, 1)) }); }
    else if (this.to < 0 && this.list && !this.list.length && t > 3.4) pointer(g, W / 2, (this.gy[0] + this.gy[1]) / 2 + 40, t - 3.4, { a: clamp((t - 3.4) * 3) });
  }
}
