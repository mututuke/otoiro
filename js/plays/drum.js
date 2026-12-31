// ぽんぽん たいこ。子どもの速さに、伴奏がついていく。2人で向かい合う形と、言葉を1音ずつたたく形
import { V, W, spr, clamp, lerp, ease, rnd, sp, spring, Co, pick, TAU } from '../stage.js';
import { Actor, castFiles } from '../actors.js';
import { fx, say, note, mora, len, Song, now, talkLeft } from '../sound.js';
import { SONGS } from '../songs.js';
import { app } from '../app.js';
import { bg, Fx, stand, pointer, Idle, plate, dot } from './common.js';
import { ink, paperText } from '../text.js';
import { VOICE } from '../voices.js';

const WORD = [['ringo', 'りんご', '#E2483D'], ['neko', 'ねこ', '#F08A3C'], ['banana', 'ばなな', '#DB9416'], ['kuma', 'くま', '#8C5A3C'], ['suika', 'すいか', '#3E9A5C'], ['ichigo', 'いちご', '#E2483D'], ['onigiri', 'おにぎり', '#33262A'], ['tomato', 'とまと', '#E4513F'], ['hiyoko', 'ひよこ', '#DB9416'], ['usagi', 'うさぎ', '#E86F8C'], ['shinkansen', 'しんかんせん', '#3D7CC9'], ['tentoumushi', 'てんとうむし', '#E2483D']];
const TUNE = ['donguri', 'musunde', 'kaeru'], PET = { neko: 'cat', kuma: 'bear', usagi: 'rabbit' };
export default class {
  static files() { return ['drm/bg1', 'drm/bg2', 'drm/drum', 'drm/drum2', 'drm/lantern', 'drm/stick', 'drm/stick2', 'drm/sign', 'drm/pawC', 'drm/pawR', 'pnd/hand1', ...WORD.filter(w => !PET[w[0]]).map(w => 'pic/' + w[0]), ...castFiles(['bear', 'cat', 'rabbit'])]; }
  static sounds() { return ['fx_don', 'fx_ka', 'fx_woodH', 'fx_shaker', 'fx_clap', 'fx_kick', 'fx_sparkle', 'mbox', 'mari', 'piano', 'bell', 'ponpon', 'yatta', ...WORD.map(w => 'd_' + w[0])]; }
  constructor(o) {
    this.fx = new Fx(); this.co = new Co(); this.idle = new Idle(7); this.t = 0; this.mode = 'one'; this.D = [0, 1].map(() => ({ s: sp(1), st: [sp(0), sp(0)], to: [[-40, 30], [40, 30]], y: 0, rp: [] })); this.taps = []; this.count = 0; this.ti = 0; this.wi = 0; this.lamp = [sp(0), sp(0), sp(0)];
    this.A = ['cat', 'rabbit'].map(w => new Actor(w, { s: .4 })); this.beat = 0; this.W = Object.fromEntries(Object.entries(PET).map(([k, w]) => [k, new Actor(w, { s: .4 })]));
    this.buttons = [app.button('song', 0, () => this.tune()), app.button('two', 1, () => this.set(this.mode === 'two' ? 'one' : 'two')), { ...app.button('', 2, () => this.set(this.mode === 'word' ? 'one' : 'word')), draw: (g, x, y, s) => ink(g, 'あ', x, y, 24 * s, { w: .14 }), get y() { return V.top + 26; } }];
    this.co.run((function* () { yield .9; if (!this.count) say('ponpon'); }).bind(this)());
  }
  layout() {
    const H = V.h, D = this.D;
    if (this.mode === 'two') { D[0].y = H * .75 + 4; D[1].y = H * .25 + 40; D[0].k = D[1].k = clamp(H / 852, .84, 1) * 1.02; }
    else { D[0].k = 1.18; D[0].y = H - 176 - Math.min(26, (H - 700) * .2); }
    this.A.forEach((a, i) => { a.s = .46; stand(a, i ? W - 74 : 74, this.D[0].y - 118); });
  }
  get calm() { return this.song || this.mode === 'word' ? 15 : 1.2; }
  set(m) { this.mode = m; this.title = null; this.song?.stop(); this.song = null; this.buttons.forEach(b => { b.active = false; }); if (m === 'two') this.buttons[1].active = true; if (m === 'word') { this.buttons[2].active = true; this.word(0); } this.layout(); fx('pop2'); }
  tune() {
    if (this.song) { this.song.stop(); this.song = null; this.buttons[0].active = false; return; }
    if (this.mode === 'word') this.set('one'); this.buttons[0].active = true; const s = SONGS[TUNE[this.ti++ % 3]]; this.title = [s.name, 4];
    this.song = new Song(s, { v: .55, loop: false, inst: 'mbox', bpm: 126 }).start(.7); this.song.onEnd = () => { this.song = null; this.buttons[0].active = false; this.fx.rain(20); say('yatta'); this.co.run((function* () { yield 1.4; if (!app.breath()) { yield 1.2; if (!this.song && this.mode !== 'word') this.tune(); } }).bind(this)()); };
  }
  word(d) { this.wi = (this.wi + d + WORD.length) % WORD.length; this.w = WORD[this.wi]; this.m = 0; this.lit = []; this.pop = sp(.6); this.wait = 0; }
  hit(x, y) { let b = null, q = 1e9; for (const d of this.mode === 'two' ? this.D : [this.D[0]]) { const r = Math.hypot(x - W / 2, y - d.y); if (r < q) { q = r; b = d; } } return [b, q / (134 * b.k)]; }
  down(f) {
    this.idle.touch(); this.count++; const [d, r] = this.hit(f.x, f.y), rim = r > .76, up = this.mode === 'two' && d === this.D[1] ? -1 : 1, lx = (f.x - W / 2) * up, ly = (f.y - d.y) * up, side = lx < 0 ? 0 : 1, m = Math.min(1, 126 * d.k / Math.hypot(lx, ly)) / d.k; d.to[side] = [lx * m, ly * m];   // ばちの先は、指の所へ
    const strong = clamp(1.05 - r * .25, .6, 1); d.s.v -= rim ? 1.4 : 2.6; d.st[side].x = 1; d.st[side].v = 5; d.last = side; const far = r > 1.25;
    if (rim) fx(far ? 'woodH' : 'ka', { v: 1.15, rate: rnd(.98, 1.03), pan: side ? .3 : -.3 }); else fx('don', { v: .85, rate: rnd(.985, 1.015) * (this.mode === 'two' && d === this.D[1] ? 1.12 : 1), pan: side ? .15 : -.15 });
    if (!rim) d.rp.push({ x: f.x - W / 2, y: f.y - d.y, t: 0 }); else this.fx.ring(f.x, f.y, 44, '#F6C445', { life: .45, w: 4 });
    this.lamp.forEach((l, i) => { l.v += (i - 1) * .8 + rnd(-.4, .4); }); this.A.forEach((a, i) => { a.hop(rim ? .35 : .7); });
    this.follow(); if (this.mode === 'word') this.say1(strong);
  }
  /** たたく間隔から速さを出し、曲をゆっくり合わせる。倍や半分の速さも、合っているとみなす */
  follow() {
    const t = now(), L = this.taps; if (L.length && t - L.at(-1) > 1.4) L.length = 0; L.push(t); if (L.length > 6) L.shift(); if (L.length < 4 || !this.song) return;
    const d = []; for (let i = 1; i < L.length; i++) d.push(L[i] - L[i - 1]); d.sort((a, b) => a - b); const m = d[d.length >> 1]; if (d.at(-1) > m * 1.5) return;
    let b = 60 / m; while (b > 172) b /= 2; while (b < 84) b *= 2; if (Math.abs(b - this.song.bpm) / this.song.bpm < .34) this.song.tempo(lerp(this.song.bpm, b, .35));
  }
  say1(v) {
    if (this.wait) return; const [id, w] = this.w, n = VOICE['d_' + id].n; mora('d_' + id, this.m, { v: 1 }); this.lit[this.m] = 1; this.m++; this.pop.v += 2;
    if (this.m >= n) { this.wait = 1; this.co.run((function* () { yield .75; say('d_' + id); for (let i = 0; i < n; i++) { this.lit[i] = 1.5; this.D[0].to[i % 2] = [i % 2 ? 40 : -40, 30]; this.D[0].st[i % 2].x = 1; this.D[0].s.v -= 1.6; this.D[0].rp.push({ x: i % 2 ? 40 : -40, y: 30, t: 0 }); fx('don', { v: .4 }); this.pop.v += 1.4; yield .25; } yield .35; this.fx.confetti(W / 2, this.wy - 90, 16, .9); [76, 79, 84].forEach((m, i) => note('bell', m, { v: .24, t: i * .07 })); yield 1.5; if (app.breath(this.wi % 4 !== 3)) return; yield () => !talkLeft(); this.word(1); fx('swishU', { v: .4 }); }).bind(this)()); }
  }
  update(dt) {
    this.t += dt; this.co.update(dt); this.fx.update(dt); this.song?.update(); if (this.title) { this.title[1] -= dt; if (this.title[1] <= 0) this.title = null; }
    for (const d of this.D) { spring(d.s, 1, 7, .28, dt); for (const s of d.st) spring(s, 0, 2.7, .42, dt); for (const r of d.rp) r.t += dt; d.rp = d.rp.filter(r => r.t < .6); }
    if (this.song) { const p = this.song.pos(), b = Math.floor(p); if (b !== this.beat && p > 0) { this.beat = b; this.lamp.forEach((l, i) => { l.v += b % 2 ? 1 : -1; }); this.A.forEach(a => a.squash(.05)); } const q = p * Math.PI; this.A.forEach((a, i) => { a.lean = Math.sin(q) * .1; a.aL = 1.5 + Math.sin(q * 2) * .5; a.aR = -1.5 + Math.sin(q * 2) * .5; a.eyes = 'happy'; a.mouth = 'A'; a.open = .5 + .3 * Math.sin(q * 2); }); }
    else this.A.forEach(a => { a.lean = 0; a.aL = .5; a.aR = -.5; a.eyes = 'open'; a.mouth = null; });
    this.lamp.forEach((l, i) => spring(l, Math.sin(this.t * .9 + i) * .05, 1, .12, dt)); this.A.forEach(a => a.update(dt)); if (this.w) { spring(this.pop, 1, 4, .4, dt); const a = this.W[this.w[0]]; if (a) a.update(dt); for (let i = 0; i < 6; i++) if (this.lit[i] > 1) this.lit[i] = Math.max(1, this.lit[i] - dt * 2); }
    if (this.mode !== 'word' && !this.song && this.count && this.idle.update(dt)) { this.idle.touch(); this.tune(); } else if (!this.count || this.song) this.idle.t = 0;
  }
  drum(g, d, flip) {
    const k = d.k * d.s.x, n = flip ? 2 : '', q = flip ? -1 : 1; g.save(); g.translate(W / 2, d.y);
    spr(g, 'drm/drum' + n, 0, 0, k);
    if (d.rp.length) {   // 皮の波。ふちの外へは出さない
      g.save(); g.beginPath(); g.arc(0, 0, 96 * k, 0, TAU); g.clip(); for (const r of d.rp) { const p = r.t / .6, R = 16 + 176 * ease.out(p), { x, y } = r; g.globalAlpha = (1 - p) * .34; g.strokeStyle = '#8A5A2E'; g.lineWidth = 7 - 4 * p; g.beginPath(); g.arc(x + 1.5, y + 3, R, 0, TAU); g.stroke(); g.globalAlpha = 1 - p; g.strokeStyle = '#FFFDF4'; g.lineWidth = 6.5 - 4 * p; g.beginPath(); g.arc(x, y, R, 0, TAU); g.stroke(); } g.restore();
    }
    for (const s of [0, 1]) {
      const h = clamp(d.st[s].x, -.24, 1), e = s ? 1 : -1, z = 1.06 - .05 * h, [tx, ty] = d.to[s], a = lerp(-.18 * e, Math.atan2(tx - e * 176, 216 - ty), h), x = lerp(e * 126, tx, h), y = lerp(-12, ty, h);
      spr(g, 'drm/stick' + n, q * (x - Math.sin(a) * 141 * z) * d.k, q * (y + Math.cos(a) * 141 * z) * d.k, z * d.k, a);
    } g.restore();
  }
  draw(g) {
    const two = this.mode === 'two', D = this.D;
    if (two) { g.save(); g.translate(0, V.h / 2 - 440); spr(g, 'drm/bg2', 0, 0); g.restore(); this.drum(g, D[1], 1); this.drum(g, D[0]); this.fx.draw(g); return; }
    bg(g, 'drm/bg1'); const ly = V.top + 136;
    const y0 = Math.max(-10, V.h - 880 + 88);   // 幕の金のふちから、つるす
    [[56, 0], [W / 2, 18], [W - 56, 0]].forEach(([x, dy], i) => { if (this.mode === 'word') return; const d = ly + dy - y0; g.save(); g.translate(x, y0); g.rotate(this.lamp[i].x * 42 / d); g.strokeStyle = '#6B4128'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, d - 48); g.stroke(); spr(g, 'drm/lantern', 0, d, .92); g.restore(); });
    if (this.mode === 'word') this.words(g, y0); else this.A.forEach(a => a.draw(g));
    this.drum(g, D[0]); this.fx.draw(g);
    if (this.title) plate(g, this.title[0], 148, V.top + 26, 13, { a: clamp(this.title[1] * 2) });
    if (!this.count && this.t > 2.6) pointer(g, W / 2, D[0].y, this.t);
  }
  /** 幕からひもでつるした、言葉の札。ねことうさぎが、上からのぞく */
  words(g, y0) {
    const [id, w, c] = this.w, top = V.top + 112, bot = this.D[0].y - 134 * this.D[0].k - 4, K = Math.min(1, (bot - top) / 282), cy = this.wy = top + (143 + Math.max(0, (bot - top) / K - 282) * .4) * K, n = w.length, sz = Math.min(56, 290 / n), a = this.W[id];
    g.save(); g.translate(W / 2, y0); g.rotate(Math.sin(this.t * 1.1) * .006 + this.lamp[1].x * .035); g.translate(0, cy - y0); g.scale(K, K); g.strokeStyle = '#6B4128'; g.lineWidth = 3; for (const x of [-112, 112]) { g.beginPath(); g.moveTo(x, (y0 - cy) / K); g.lineTo(x, -140); g.stroke(); }
    this.A.forEach((b, i) => { b.s = .46; b.x = (i ? 188 : 100) - W / 2; b.y = -176; b.draw(g); });
    spr(g, 'drm/sign', 0, 0); this.A.forEach((b, i) => spr(g, i ? 'drm/pawR' : 'drm/pawC', b.x, -142, .92)); g.translate(0, -34);
    if (a) { a.s = (id === 'usagi' ? .4 : .44) * this.pop.x; stand(a, 0, 74); a.draw(g); } else spr(g, 'pic/' + id, 0, -4, 1.12 * this.pop.x);
    [...w].forEach((ch, i) => { const x = (i - (n - 1) / 2) * sz * 1.04, l = this.lit[i] || 0, next = i === this.m && !this.wait; dot(g, x, 142, sz * .1 + (next ? 2 + Math.sin(this.t * 7) * 1.6 : .5) + (l > 1 ? 3 : 0), l || next ? c : '#A59A9E');
      if (l) paperText(g, ch, x, 106 - (l > 1 ? (l - 1) * 16 : 0), sz * .86, c, { scale: 1 + Math.max(0, l - 1) * .3 }); else ink(g, ch, x, 106, sz * .86, { w: .115, color: '#8F8489' }); });
    g.restore();
  }
  leave() { this.song?.stop(); }
}
