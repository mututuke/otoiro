// ぴたっ：曲が止まったら、みんなで止まる ／ とりさん あつまれ：さわらずに待つと、鳥がとまりに来る
import { V, W, spr, canvas, clamp, lerp, ease, rnd, sp, spring, Co, pick, TAU, fingers, tween } from '../stage.js';
import { Actor, castFiles } from '../actors.js';
import { fx, say, note, Song, now, talkLeft } from '../sound.js';
import { SONGS } from '../songs.js';
import { app } from '../app.js';
import { bg, Fx, dot } from './common.js';
import { paperText } from '../text.js';

const TUNE = ['donguri', 'musunde', 'kaeru', 'chouchou'], KEYS = ['r', 'y', 'b', 'g', 'p'], N = 10;
// 枝の上のふち（art_play2 の branch と同じ点）
const BR = [[-60, 60, 13], [40, 26, 12.4], [130, 36, 11.4], [240, 8, 9.8], [330, 16, 8.4], [430, -26, 6.5]];
const branchY = x => { let i = 0; while (i < BR.length - 2 && x > BR[i + 1][0]) i++; const [p0, p1, p2, p3] = [BR[i - 1] || BR[i], BR[i], BR[i + 1], BR[i + 2] || BR[i + 1]], t = (x - p1[0]) / (p2[0] - p1[0]), h = p2[0] - p1[0], m1 = (p2[1] - p0[1]) / (p2[0] - p0[0] || 1) * h, m2 = (p3[1] - p1[1]) / (p3[0] - p1[0] || 1) * h; return (2 * t ** 3 - 3 * t * t + 1) * p1[1] + (t ** 3 - 2 * t * t + t) * m1 + (3 * t * t - 2 * t ** 3) * p2[1] + (t ** 3 - t * t) * m2 - lerp(p1[2], p2[2], t); };
const POSE = [{ aL: 2.4, aR: -2.4, lean: 0, kL: .34, kR: .34 }, { aL: 2.5, aR: -1.1, lean: .1, uL: 24, kL: .6 }, { aL: 1.1, aR: -2.5, lean: -.1, uR: 24, kR: .6 }, { aL: 1.5, aR: -1.5, lean: .08, uR: 18, kR: .95 }, { aL: 2.5, aR: -1.4, lean: -.07, uL: 18, kL: .95 }];
const FEET = { kL: 0, kR: 0, uL: 0, uR: 0 };
// 3びきの場所：後ろの左右に2ひき、手前のまん中に大きく1ぴき。[x, 足もと（下から）, 大きさ, 鳥を待つ時の大きさ]
const AT = [[89, 206, .58, .54], [W / 2, 84, .68, .6], [W - 89, 206, .57, .53]];
// 電球の場所は、絵（tools/art_play2.py の frz_lights）と同じ式
const LIGHT = [[0, 62, 9, 0], [58, 74, 10, 1]].flatMap(([y0, sag, n, k]) => Array.from({ length: n }, (_, i) => { const x = 10 + i * 373 / (n - 1); return [x, y0 + sag * (1 - ((x - 196) / 216) ** 2) + 13, [[255, 206, 92], [255, 140, 104], [120, 224, 200], [255, 160, 190]][(i + k) % 4], i]; }));
const hal = new Map();
const halo = c => { const id = c.join(); let h = hal.get(id); if (!h) { h = canvas(152, 152); const g = h.getContext('2d'), r = g.createRadialGradient(76, 76, 0, 76, 76, 76); [[0, .75], [.13, .62], [.24, .3], [.5, .1], [1, 0]].forEach(([p, a]) => r.addColorStop(p, `rgba(${c},${a})`)); g.fillStyle = r; g.fillRect(0, 0, 152, 152); hal.set(id, h); } return h; };
export default class {
  static files() { return ['frz/bg', 'frz/lights', 'frz/burst', 'frz/branch', ...KEYS.flatMap(k => ['frz/bird_' + k, 'frz/wing_' + k]), ...castFiles(['bear', 'panda', 'frog'])]; }
  static sounds() { return ['mbox', 'mari', 'piano', 'flute', 'bell', 'fx_kick', 'fx_clap', 'fx_shaker', 'fx_boing', 'fx_chirp0', 'fx_chirp1', 'fx_chirp2', 'fx_rustle', 'fx_sparkle', 'pita', 'ugoite', 'odorou', 'yatta', 'torikita', 'shizuka', 'tondetta', 'saigo', ...Array.from({ length: N }, (_, i) => 'n_' + (i + 1))]; }
  constructor(o) {
    this.glow = LIGHT.map(() => .5);
    this.fx = new Fx(); this.co = new Co(); this.t = 0; this.ti = 0; this.rounds = 0; this.B = []; this.dim = 0; this.spot = 0;
    this.A = ['panda', 'bear', 'frog'].map((w, i) => Object.assign(new Actor(w, { s: AT[i][2], legs: true, front: true }), { i })); this.big = 1;
    this.buttons = [Object.assign(app.button('', 0, () => this.set(!this.birds)), { hide: !!o.birds, draw: (g, x, y, s) => this.birds ? spr(g, 'ui/i_song', x, y, s) : spr(g, 'frz/bird_b', x + 1, y + 2, s * .36) })];   // 「じっとして」から来た時は、おどる方へ行けない
    this.set(!!o.birds, 1);
  }
  layout() { this.ly = V.top + 30; const top = this.ly + 148; this.wy = lerp(top, V.h - 88 - 350, .42); this.by = Math.min(V.top + 262, V.h - 470); this.place(); }
  place() { this.A.forEach((a, i) => { const [x, f, s, t] = AT[i]; a.s = lerp(t, s, this.big); a.x = x; a.y = V.h - f - 248 * a.s; }); }
  set(b, first) {
    this.birds = b; this.calm = b ? 90 : 15; this.co.clear(); this.song?.stop(); this.song = null; this.state = ''; this.B = []; this.count = 0; this.layout(); if (!first) fx('pop2');
    this.co.run(b ? this.birdRun() : this.danceRun());
  }
  // ---- おどって、ぴたっ
  *danceRun() {
    yield .5; say('odorou'); yield .8;
    for (; ;) {
      this.state = 'dance'; if (!this.song) { const s = SONGS[TUNE[this.ti++ % 4]]; this.song = new Song(s, { v: .6, loop: true, bpm: 126, inst: 'mbox' }); this.song.start(.15); } else { this.song.tempo(this.song.bpm); this.song.t0 = now() + .1; }
      this.A.forEach(a => { a.eyes = 'happy'; a.mouth = 'A'; }); const wait = this.rounds ? rnd(6, 13) : 7; this.end = this.t + wait; yield () => this.t > this.end;
      // 止める：曲の拍の頭で切る
      this.state = 'freeze'; this.song.b0 = this.song.pos(); this.song.t0 = null; this.rounds++; fx('boing', { v: .4 }); say('pita');
      const p = pick(POSE); this.A.forEach((a, i) => { const q = POSE[(POSE.indexOf(p) + i) % POSE.length]; Object.assign(a, FEET, q, { eyes: 'open', mouth: 'O', open: .5, idle: 0 }); a.squash(.2); });
      yield rnd(3.2, 4.6); this.A.forEach(a => { a.idle = 1; }); say(this.rounds % 5 ? 'ugoite' : 'saigo'); [72, 76, 79].forEach((m, i) => note('bell', m, { v: .22, t: i * .08 })); this.fx.confetti(W / 2, V.h - 330, 16, 1.1); yield .9;
      if (this.rounds % 5 === 0) { this.song.stop(); this.song = null; this.fx.rain(22); yield 2.2; if (app.breath()) return; } else { yield () => !talkLeft(); if (app.breath(1)) return; yield () => !talkLeft(); }
    }
  }
  // ---- 鳥をまつ
  *birdRun() {
    this.A.forEach(a => { Object.assign(a, FEET, { eyes: 'open', mouth: null, lean: 0, idle: 1, aL: .42, aR: -.42 }); }); this.state = 'wait'; yield .5; say('shizuka'); yield 3; this.last = this.t - 1;
    while (this.count < N) {
      yield () => !fingers.size && this.t - this.last > (this.count < 3 ? 2.1 : 2.7); this.last = this.t;
      const i = this.count++, b = this.make(i); this.B.push(b); if (i === 0) { yield .9; say('torikita', { v: .8 }); yield 1.4; } else { yield .85; say('n_' + (i + 1), { v: .7 }); }
    }
    yield 1.4; this.state = 'song'; say('yatta'); this.fx.rain(26); yield 1.2;
    // 10羽の合唱。1羽ずつ鳴いて、いっせいに飛ぶ
    const M = [72, 72, 79, 79, 81, 81, 79, 77, 77, 76, 76, 74, 74, 72]; for (let k = 0; k < M.length; k++) { const b = this.B[k % N]; b.hop = 1; note('flute', M[k], { v: .55, dur: k === 6 || k === 13 ? .8 : .38 }); note('mbox', M[k], { v: .35 }); yield k === 6 ? .92 : .46; }
    yield .8; fx('rustle'); this.B.forEach((b, i) => { b.go = i * .06; }); for (let i = 0; i < 3; i++) fx('chirp' + i, { v: .4, t: i * .15 }); yield 3;
    this.B = []; this.count = 0; if (app.breath()) return; yield .5; this.co.run(this.birdRun());
  }
  make(i) {
    const left = i % 2 === 0, slot = [4, 6, 2, 8, 0, 5, 3, 7, 1, 9][i], x = 30 + slot * 37;
    return { k: KEYS[i % 5], x: left ? -60 : W + 60, y: this.by - 170 - rnd(60), sx: left ? -60 : W + 60, sy: this.by - 170 - rnd(60), tx: x, ty: this.by + branchY(x) + 3, t: 0, s: .44, dir: left ? 1 : -1, w: rnd(TAU), hop: 0, seed: rnd(9), snd: rnd(1, 4) };
  }
  scare() {
    const on = this.B.filter(b => !b.go && b.t >= 1); if (this.state !== 'wait' || !on.length) return; const b = on.at(-1); b.go = .01; b.scared = 1; this.count = Math.max(0, this.count - 1); this.B = this.B.filter(q => q !== b); this.gone = [...(this.gone || []), b]; this.last = this.t; fx('rustle', { v: .8 }); fx('chirp1', { v: .4, rate: 1.2 });
    if (this.t - (this.told || -9) > 6) { this.told = this.t; say('tondetta', { v: .8 }); }
  }
  down(f) {
    if (this.birds) { if (this.state === 'wait') { this.fx.ring(f.x, f.y, 40, 'rgba(255,255,255,.7)'); this.scare(); } else if (this.state === 'song') { const b = this.B.reduce((a, q) => Math.hypot(q.x - f.x, q.y - f.y) < Math.hypot(a.x - f.x, a.y - f.y) ? q : a, this.B[0]); if (b) { b.hop = 1; fx('chirp' + Math.floor(rnd(3)), { v: .5 }); } } return; }
    const a = this.A.find(a => a.hit(f.x, f.y, 10)); if (this.state === 'dance') { if (a) { a.hop(1); note('mari', 60 + [0, 4, 7][a.i], { v: .6 }); } else this.end = Math.min(this.end, this.t); this.fx.ring(f.x, f.y, 50); }
  }
  update(dt) {
    this.t += dt; this.co.update(dt); this.fx.update(dt); spring(this.pop ||= sp(0), this.state === 'freeze' ? 1 : 0, 5, .36, dt); if (this.state !== 'freeze') this.pop.x = 0; if (this.state === 'dance') this.song?.update(); this.dim += ((this.birds ? 1 : 0) - this.dim) * Math.min(1, dt * 3); this.spot += ((this.state === 'freeze' ? 1 : 0) - this.spot) * Math.min(1, dt * 12);
    if (this.state === 'dance' && this.song?.t0 != null) { const p = this.song.pos(), q = p * Math.PI; this.A.forEach((a, i) => { const d = i === 1 ? 1 : -1; a.lean = Math.sin(q) * .08 * d; a.hr = Math.sin(q) * .12 * d; a.aL = 1.6 + Math.sin(q * 2 + i) * .75; a.aR = -1.6 + Math.sin(q * 2 + i) * .75; const e = Math.floor(p + (i === 1 ? 1 : 0)) % 2, z = Math.sin((p % 1) * Math.PI); a.uL = e ? z * 20 : 0; a.kL = e ? z * .5 : 0; a.uR = e ? 0 : z * 20; a.kR = e ? 0 : z * .5; a.open = .5 + .4 * Math.sin(q * 2); if (Math.floor(p) !== a.b) { a.b = Math.floor(p); a.hop(a.b % 2 === (i === 1 ? 0 : 1) ? .75 : .3); } }); }
    if (this.birds) { const b = this.B.at(-1); this.A.forEach(a => { a.look = b ? { x: b.x, y: b.y } : { x: W / 2, y: this.by }; }); } else this.A.forEach(a => { a.look = null; });
    const big = this.birds ? 0 : 1; if (this.big !== big) { this.big += (big - this.big) * Math.min(1, dt * 5); if (Math.abs(big - this.big) < .01) this.big = big; } this.place(); this.A.forEach(a => a.update(dt));
    for (const b of [...this.B, ...(this.gone || [])]) this.fly(b, dt);
    if (this.gone) this.gone = this.gone.filter(b => b.y > -80 && b.x > -90 && b.x < W + 90);
  }
  fly(b, dt) {
    b.t += dt; b.w += dt * (b.t < 1 || b.go ? 24 : 0); b.hop = Math.max(0, b.hop - dt * 3.4);
    if (b.go) { b.go += dt; if (b.go > .7 || b.scared) { b.vy = (b.vy || -60) - 260 * dt; b.vx = (b.vx || (b.scared ? b.dir * -60 : rnd(-30, 30))) * (1 + dt); b.x += b.vx * dt; b.y += b.vy * dt; b.air = 1; if (b.scared) b.dir = Math.sign(b.vx) || 1; } return; }
    if (b.t < 1) { const q = ease.out(b.t); b.x = lerp(b.sx, b.tx, q); b.y = lerp(b.sy, b.ty, q) - Math.sin(q * Math.PI) * 24; b.air = 1; } else { if (b.air) { b.air = 0; b.hop = .5; fx('chirp' + Math.floor(rnd(3)), { v: .28, pan: b.x / W * 2 - 1 }); note('bell', 72 + [0, 2, 4, 7, 9][KEYS.indexOf(b.k)], { v: .14 }); } b.x = b.tx; b.y = b.ty; }
  }
  bird(g, b) {
    const h = Math.sin(clamp(b.hop) * Math.PI) * 13, f = b.air ? Math.sin(b.w) : 0; g.save(); g.translate(b.x, b.y - 34 * b.s - h + Math.sin(this.t * 2 + b.seed) * .8); g.scale(b.s * b.dir, b.s); if (b.air) g.rotate(-.22);
    spr(g, 'frz/bird_' + b.k); g.save(); g.translate(-2, -4); g.rotate(b.air ? f * .9 + .2 : 0); g.scale(1, b.air ? lerp(1, -1, (f + 1) / 2) * 1.2 : 1); spr(g, 'frz/wing_' + b.k); g.restore(); g.restore();
  }
  draw(g) {
    bg(g, 'frz/bg');
    if (this.dim > .02 || this.birds) spr(g, 'frz/branch', 0, this.by + (1 - this.dim) * -260 + Math.sin(this.t * .8) * 1.4);
    if (this.spot > .02) { g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = this.spot * .62; const r = g.createRadialGradient(W / 2, V.h - 260, 130, W / 2, V.h - 260, 380); r.addColorStop(0, '#fff'); r.addColorStop(1, '#2a3f78'); g.fillStyle = r; g.fillRect(0, 0, W, V.h); g.restore(); }
    this.lights(g, 1); spr(g, 'frz/lights', 0, this.ly); this.lights(g);   // 部屋が暗くなっても、電球は暗くならない
    this.A.forEach(a => { if (a.i !== 1) a.draw(g); }); this.A[1].draw(g);
    for (const b of [...this.B, ...(this.gone || [])]) this.bird(g, b);
    if (this.birds && this.state !== 'song') for (let i = 0; i < N; i++) { const x = W / 2 + (i - 4.5) * 21, on = i < this.count; dot(g, x, V.h - 30 - V.bot * .5, on ? 7.5 : 5.5, on ? '#F6C445' : '#FFFDF6', on ? 1 : .3); }
    this.pop ||= sp(0); if (this.state === 'freeze') { g.save(); g.translate(W / 2, this.wy); g.scale(this.pop.x, this.pop.x); g.rotate(-.05); spr(g, 'frz/burst'); paperText(g, 'ぴたっ!', 0, 0, 62, '#E2483D'); g.restore(); }
    this.fx.draw(g);
  }
  /** 電球の明かり。踊る間は拍に合わせて交互に、止まると全部ともる。wall は、後ろの壁にうつる広い光 */
  lights(g, wall) {
    const y0 = this.ly, b = this.state === 'dance' && this.song?.t0 != null ? this.song.pos() : null; g.save(); g.globalCompositeOperation = 'lighter';
    LIGHT.forEach(([x, y, c, i], j) => {
      const on = b == null ? (this.state === 'freeze' ? 1 : .55 + .2 * Math.sin(this.t * 1.1 + j * 1.7)) : (Math.floor(b) + i) % 2 ? .3 : 1 - .5 * (b % 1); if (!wall) this.glow[j] += (on - this.glow[j]) * .2;
      const r = wall ? 88 : 38; g.globalAlpha = clamp(this.glow[j]) * (wall ? .34 : .8); g.drawImage(halo(c), x - r, y0 + y - r, r * 2, r * 2);
    }); g.restore();
  }
  leave() { this.song?.stop(); }
}
