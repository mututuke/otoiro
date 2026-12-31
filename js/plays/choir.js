// あいうえお がっしょう。5匹が、下から高い音へ。押している間うたい、上下にずらすと音の高さが変わる
import { V, W, spr, clamp, lerp, ease, rnd, sp, spring, Co, time, fingers, pick } from '../stage.js';
import { Actor, castFiles } from '../actors.js';
import { fx, say, note, hold, Song, now, talkLeft } from '../sound.js';
import { app } from '../app.js';
import { Fx, stand, pointer, Idle, plaque } from './common.js';

const S = [['duck', 'あ', 'A', 60, '#F08A3C'], ['dog', 'い', 'I', 62, '#8C5A3C'], ['rabbit', 'う', 'U', 64, '#E86F8C'], ['lizard', 'え', 'E', 67, '#3E9A5C'], ['monkey', 'お', 'O', 69, '#8A63B5']];
const SCALE = [57, 60, 62, 64, 67, 69, 72], IX = Object.fromEntries(S.map((s, i) => [s[3], i]));
// 5つの音だけで歌える歌。メリーさんのひつじ（米国の民謡。日本で歌われる、はずむ形）、5ひきのうた（このアプリの曲）、月の光に（フランス民謡）
const T = s => s.split(' ').map(w => { const [n, d = 1] = w.split('/'); return [{ c: 60, d: 62, e: 64, g: 67, a: 69 }[n] ?? null, +d]; });
const SONG = [{ mel: T('e/1.5 d/.5 c d e e e/2 d d d/2 e g g/2 e/1.5 d/.5 c d e e e/2 d d e d c/3 -'), bpm: 112, chords: [['C'], ['C'], ['G'], ['C'], ['C'], ['C'], ['G'], ['C']] }, { mel: T('c c d e g a g/2 e e d c d/3 - c c d e g a g/2 e d/.5 d/.5 e d c/3 -'), bpm: 112, chords: [['C'], ['C'], ['C'], ['G'], ['C'], ['C'], ['G'], ['C']] }, { mel: T('c c c d e/2 d/2 c e d d c/3 - c c c d e/2 d/2 c e d d c/3 -'), bpm: 108, chords: [['C'], ['C'], ['G'], ['C'], ['C'], ['C'], ['G'], ['C']] }];
const CH = { C: [48, 55, 60, 64], G: [43, 55, 59, 62] };
const HOOK = [[60, 64], [64, 62], [60, 62, 64], [67, 64], [64, 67, 69], [69, 67, 64], [60, 64, 67]];
export default class {
  static files() { return ['cho/sky', 'cho/h0', 'cho/h1', 'cho/h2', 'cho/h3', 'cho/h4', 'home/cloud1', 'home/cloud2', 'pnd/hand1', ...castFiles(S.map(s => s[0]))]; }
  static sounds() { return ['v_duck', 'v_dog', 'v_rabbit', 'v_lizard', 'v_monkey', 'mari', 'piano', 'bell', 'fx_shaker', 'fx_clap', 'issho', 'maneko', 'yatta', 'iioto', 'k_a', 'k_i', 'k_u', 'k_e', 'k_o']; }
  constructor() {
    this.fx = new Fx(); this.co = new Co(); this.idle = new Idle(6); this.t = 0; this.k = 0; this.si = 0; this.done = 0;
    this.A = S.map(([who, ch, , , color], i) => { const a = new Actor(who, { s: .5 }), face = plaque(ch, color); a.list = sp(0); a.i = i; a.on = null; a.lit = 0; a.str = sp(0); a.up = sp(0); a.front = true; a.prop = c => { c.translate(0, 166 - a.up.x * 20); c.rotate(a.on ? Math.sin(this.t * 7 + i) * .05 : 0); face(c); }; return a; });
    this.buttons = [app.button('song', 0, () => this.sing()), app.button('two', 1, () => this.echo())];
  }
  layout() {
    const top = V.top + 74, bot = V.h - 26, p = (bot - top) / 5; this.p = p; const s = clamp(p / 268, .42, .56);
    this.A.forEach((a, i) => { a.s = s; const y = bot - p * i + (i ? 0 : 6); stand(a, i % 2 ? W * .71 : W * .29, y - 12); a.fy = y; });
  }
  get calm() { return this.song || this.eq ? 15 : 1.2; }
  get busy() { return this.A.some(a => a.on?.by === 'touch'); }
  who(x, y) { let b = null, d = 1e9; for (const a of this.A) { const q = Math.hypot((x - a.x) * .8, y - (a.y + 40 * a.s)); if (q < d) { d = q; b = a; } } return b; }
  /** 歌い始める。m を変えると、その高さへなめらかに動く */
  on(a, m, by) {
    a.on?.h.stop(.12); a.on = null; const [, ch, v] = S[a.i], q = this.mix(1); a.on = { h: hold('v_' + a.who, m, q), m, by, t: 0, k: 0, end: false }; a.mouth = v; a.open = 1; a.eyes = by === 'touch' ? 'happy' : 'open'; a.squash(.12); a.lit = 1; this.pop(a, ch);
  }
  off(a) { if (!a.on) return; a.on.h.stop(.2); a.on = null; a.mouth = null; a.eyes = 'open'; this.mix(0); }
  /** 何人で歌っても、全体の大きさが急に上がらないように、1人ずつを小さくする */
  mix(add) { const n = this.A.filter(a => a.on).length + add, v = n > 1 ? n ** -.45 : 1; this.A.forEach(a => a.on?.h.vol(v, .09)); return v; }
  pop(a, ch) { if (this.t - (a.popT || -9) < .34) return; a.popT = this.t; a.side = -(a.side || -1); const d = a.x < W / 2 ? 1 : -1;   // 口から出て、だれもいない側へ飛ぶ
    this.fx.kana(ch, a.x + d * 34 * a.s, a.y + 40 * a.s, 46, S[a.i][4], { vx: d * 132, vy: -16 + a.side * 9, life: 1.25, sw: 5, grow: .5 }); }
  down(f) {
    this.idle.touch(); this.demo = null; const a = this.who(f.x, f.y); f.d.a = a; f.d.y = f.y;
    if (this.eq) return this.answer(a, f);
    if (a.on && a.on.by === 'demo') this.off(a); f.d.m = S[a.i][3]; this.on(a, f.d.m, 'touch'); a.look = f;
  }
  move(f) {
    const a = f.d.a; if (!a?.on || a.on.by !== 'touch') return;
    const b0 = SCALE.indexOf(S[a.i][3]), j = clamp(b0 + Math.round((f.d.y - f.y) / 34), 0, SCALE.length - 1), m = SCALE[j]; a.str.to = (j - b0) * .035;
    if (m !== a.on.m) { a.on.m = m; a.on.h.pitch(m, .04); this.pop(a, S[a.i][1]); a.squash(.05); }
    // 横に大きくずらしたら、となりの子が歌いだす
    const w = this.who(f.x, f.y); if (w !== a && !w.on && Math.abs(f.x - f.sx) > 90) { this.off(a); a.look = null; a.str.to = 0; f.d.a = w; f.d.y = f.y; this.on(w, S[w.i][3], 'touch'); }
  }
  up(f) { const a = f.d.a; if (a && a.on?.by === 'touch') { a.on.end = true; a.str.to = 0; } if (a) a.look = null;   // 軽くさわっただけでも、0.85秒はうたう
    this.idle.touch(); }
  /** 1つの音を歌わせる（お手本・歌・まねっこ） */
  *note(i, d, by = 'demo') { const a = this.A[i]; if (a.on?.by === 'touch') { yield d; return; } this.on(a, S[i][3], by); a.hop(.35); yield d * .86; if (a.on?.by === by) this.off(a); yield d * .14; }
  *demoRun() { for (let i = 0; i < 5; i++) { yield* this.note(i, 1.15); yield 1.1; } this.demo = null; this.idle.t = -6; }
  stopAll() { this.song?.stop(); this.song = null; this.eq = null; this.co.clear(); this.demo = null; this.A.forEach(a => { if (a.on?.by !== 'touch') this.off(a); }); this.buttons.forEach(b => { b.active = false; }); }
  sing() {
    const was = this.song; this.stopAll(); if (was) return; this.buttons[0].active = true; const s = SONG[this.si++ % SONG.length]; say('issho');
    const acc = c => { const q = CH[c[0]]; return [[0, 'mari', q[0], 1, .4], [1, 'piano', q[2], .5, .16], [1, 'piano', q[3], .5, .16], [2, 'mari', q[1], 1, .34], [3, 'piano', q[2], .5, .16], [3, 'piano', q[3], .5, .16]]; };
    this.song = new Song({ ...s, meter: 4, acc }, { mute: true }).start(2.1);
    this.song.onNote = e => { if (e.m == null) return; const i = IX[e.m], a = this.A[i], d = e.d * this.song.spb; if (a.on?.by === 'touch') return; this.on(a, e.m, 'song'); a.hop(.55); this.co.run((function* () { yield d * .8; if (a.on?.by === 'song') this.off(a); }).bind(this)()); };
    this.song.onEnd = () => { this.stopAll(); this.finale(); };
  }
  finale() { this.A.forEach((a, i) => this.co.run((function* () { yield i * .09; this.on(a, S[i][3], 'song'); a.hop(1); yield 1.6; this.off(a); }).bind(this)())); this.fx.rain(24); this.co.run((function* () { yield 2.2; say(pick(['yatta', 'iioto'])); yield 1.4; app.breath(); })()); }
  /** まねっこ：2〜3つの音を聞いて、同じ順にさわる。まちがえても、もう一度きけるだけ */
  echo() { const was = this.eq; this.stopAll(); if (was) return; this.buttons[1].active = true; this.eq = { n: 0, miss: 0 }; this.co.run((function* () { say('maneko'); yield 2.1; yield* this.ask(); }).bind(this)()); }
  *ask() { const q = this.eq; if (!q) return; if (!q.p) q.p = HOOK[q.n % HOOK.length].map(m => IX[m]); q.wait = false; q.model = true; yield .55; for (const i of q.p) yield* this.note(i, .72, 'q'); q.model = false; q.at = 0; yield .15; q.wait = true; this.idle.touch(); }
  answer(a, f) {
    const q = this.eq; if (!q.wait) { a.hop(.4); return; }
    this.on(a, S[a.i][3], 'touch'); f.d.a = a;
    if (a.i === q.p[q.at]) { if (++q.at === q.p.length) { q.wait = false; q.n++; q.miss = 0; q.p = null; this.fx.confetti(a.x, a.y, 20); this.co.run((function* () { yield .5; this.A.forEach(b => b.hop(.9)); [72, 76, 79, 84].forEach((m, i) => note('bell', m, { v: .3, t: i * .07 })); if (q.n % 3 === 0) { say('yatta'); this.fx.rain(16); yield 1.4; if (app.breath()) return; } else if (app.breath(1)) return; yield .9; yield () => !talkLeft(); yield* this.ask(); }).bind(this)()); } }
    else { q.wait = false; if (++q.miss > 2) { q.miss = 0; q.n++; q.p = null; } this.co.run((function* () { yield .9; yield* this.ask(); }).bind(this)()); }
  }
  update(dt) {
    this.t += dt; this.co.update(dt); this.song?.update(); this.fx.update(dt);
    this.dusk = clamp((this.dusk || 0) + (this.eq?.model ? dt : -dt) * 3.4);   // まねっこ：お手本の間は少し暗く、番が来たら明るく
    for (const a of this.A) {
      a.lit = Math.max(0, a.lit - dt * 2.2); spring(a.str, a.str.to || 0, 4, .5, dt); a.sy = 1 + a.str.x + (a.on ? Math.sin(this.t * 34) * .004 : 0); a.sx = 1 - a.str.x * .6;
      if (a.on) { a.on.t += dt; a.on.k += dt; a.hr = Math.sin(this.t * 5 + a.i) * .05; a.lift = 1; if (a.on.by === 'touch' && !a.on.end && a.on.k > .62) { a.on.k = 0; this.pop(a, S[a.i][1]); } a.frill = 1; if (a.on.end && a.on.t > .85) this.off(a); } else { a.hr = 0; a.frill = .74; }
      a.liftL = a.liftR = spring(a.up, a.on ? 1 : 0, 3.4, .5, dt) * 20; const h = spring(a.list, this.eq?.wait && !a.on ? 1 : 0, 2.6, .6, dt); a.aL = .05; a.aR = lerp(-.05, -2.42, h); a.liftR = lerp(a.liftR, 6, h); if (!a.on) a.hr = -.09 * h;   // 札を持って、歌う時は上げる。番を待つ間は、耳に手をあてる
      a.update(dt);
    }
    if (!this.song && !this.eq && !this.demo && !this.A.some(a => a.on) && this.idle.update(dt)) { this.idle.touch(); this.demo = this.co.run(this.demoRun()); }
    if (this.eq?.wait && !fingers.size && this.idle.update(dt)) { this.idle.touch(); this.co.run(this.ask()); }
  }
  draw(g) {
    const sky = V.h > 700 ? V.h / 700 : 1; g.save(); g.scale(1, sky); spr(g, 'cho/sky', 0, 0); g.restore();
    spr(g, 'home/cloud1', ((this.t * 4 + 60) % 560) - 80, V.top + 74, .7); spr(g, 'home/cloud2', ((this.t * 2.4 + 330) % 560) - 80, V.top + 128, .7);
    const one = a => { if (a.lit > 0) { g.save(); g.globalAlpha = a.lit * .5; const r = g.createRadialGradient(a.x, a.y + 30, 0, a.x, a.y + 30, 110); r.addColorStop(0, '#FFFBE6'); r.addColorStop(1, 'rgba(255,251,230,0)'); g.fillStyle = r; g.fillRect(a.x - 120, a.y - 90, 240, 240); g.restore(); } a.draw(g); }, D = ease.io(this.dusk || 0), hot = a => D > .01 && (a.on || a.lit > 0);
    for (let i = 4; i >= 0; i--) { const a = this.A[i]; spr(g, 'cho/h' + (4 - i), 0, a.fy - 16); if (!hot(a)) one(a); }
    if (D > .01) { g.fillStyle = `rgba(30,22,64,${D * .4})`; g.fillRect(0, 0, W, V.h); this.A.forEach(a => { if (hot(a)) one(a); }); }
    this.fx.draw(g);
    if (this.t > 3 && this.t < 9 && !this.song && !this.eq && !this.touched && this.idle.t > 2) pointer(g, this.A[2].x + 6, this.A[2].y + 20, this.t);
  }
  leave() { this.A.forEach(a => a.on?.h.stop(.1)); this.song?.stop(); }
}
