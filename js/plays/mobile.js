// モビール。0歳から：見る・聞く・さわると音がする ／ こきゅう：3歳から、息に合わせてふくらむ
import { V, W, g as G, spr, names, clamp, lerp, ease, rnd, time, spring, sp, Co, tween, TAU } from '../stage.js';
import { Mobile, TREE, COLOR, MONO, clearSil } from '../mobile.js';
import { note, fx, say, Song } from '../sound.js';
import { SONGS, LYRIC, NENNEKO } from '../songs.js';
import { app } from '../app.js';
import { bg, Fx, txt, plate } from './common.js';
import { card, stamp } from '../text.js';

const LOOK = ['color', 'mono', 'night'], ORDER = ['yurikago', 'brahms', 'kirakira'];
// 大きい形ほど低い音
const PITCH = [76, 72, 81, 67, 79, 74];
export default class {
  static files() { return [...names('mob/'), ...names('ui/conf'), 'home/star']; }
  static sounds() { return ['mbox', 'harp', 'bell', 'fx_swishU', 'suu', 'haku']; }
  constructor(o) {
    this.o = o; this.t = 0; this.fx = new Fx(); this.look = o.look ? LOOK.indexOf(o.look) : 0; this.mix = 1; this.prev = this.look; this.co = new Co();
    this.m = new Mobile({ tree: TREE, shapes: COLOR, wall: .2, edge: 1 }); this.skin();
    this.song = 0; this.play(+(o.song || 0));
    this.buttons = [app.button('song', 0, () => this.next()), app.button('shapes', 1, () => this.change())];
    if (o.breath) this.co.run(this.breathe());
    if (o.rest) this.hushEnd = this.rest; this.dark = this.hush = 0; this.bw = ''; this.ex = 0;
  }
  /** 「ないてる」から開いた時の終わり方。声も札も出さず、先に画面を暗くする。歌はもう2回くり返してから、小さくして止める */
  rest() { if (this.dark) return; this.dark = .001; this.lit = 0; const s = this.s; this.fade = s.t0 == null ? 0 : (Math.floor(s.pos() / s.beats) + 2) * s.beats; }
  /** 暗くした後に、大人がもう一度つける */
  wake() { this.dark = this.hush = 0; app.again(); this.quiet = false; this.s.stop(); this.play(this.song); }
  layout() { this.m.x = W / 2; this.m.y = V.top + 34; const b = this.o.breath ? 230 : 0; this.m.s = clamp((V.h - V.top - V.bot * .5 - 144 - b) / 560, .6, .96 - b * .0007); }
  skin() { const n = LOOK[this.look]; this.m.shapes = n === 'mono' ? MONO : COLOR; this.m.wall = n === 'night' ? .3 : .2; this.m.wire = n === 'mono' ? '#2E2B33' : n === 'night' ? '#C9A56B' : '#4A3B44'; this.m.string = n === 'night' ? 'rgba(214,220,240,.7)' : null; }
  change() { if (this.dark) return this.wake(); this.prev = this.look; this.look = (this.look + 1) % 3; this.mix = 0; this.skin(); clearSil(); fx('swishU', { v: .5 }); this.m.breeze(1.6); }
  play(i) {
    this.s?.stop(); this.song = i % ORDER.length; const n = ORDER[this.song];
    this.s = new Song(SONGS[n], { v: .5, loop: true, bpm: SONGS[n].bpm * .94 }).start(.8); this.title = 4.5;
    this.s.onNote = e => { if (e.m == null) return; const it = this.m.items[(e.m * 5) % this.m.items.length]; it.pop.v += 1.5; it.sw.v += rnd(-.25, .25); it.glow = Math.max(it.glow, .35); };
  }
  next() { if (this.dark) return this.wake(); if (this.quiet) { this.quiet = false; this.play(this.song + 1); } else if (this.song === ORDER.length - 1) { this.quiet = true; this.s.stop(); } else this.play(this.song + 1); }
  *breathe() {
    yield 1.2;
    for (let i = 0; i < 6; i++) {
      say('suu', { v: .8 }); this.bw = 'すうー'; this.bwT = 0; yield* tween(3, p => { this.b = p; }, ease.sine); yield .5;
      say('haku', { v: .8 }); this.bw = 'ふうー'; this.bwT = 0; this.m.breeze(1.1); yield* tween(4, p => { this.b = 1 - p; }, ease.sine); yield .7;
    }
    yield* tween(1, p => { this.ba = 1 - p; });
    this.o.breath = 0;
  }
  update(dt) {
    this.t += dt; this.co.update(dt); this.m.update(dt); this.s?.update(); this.fx.update(dt); this.mix = Math.min(1, this.mix + dt * 1.8); this.title = Math.max(0, this.title - dt); this.bwT = (this.bwT || 0) + dt; this.ex = clamp(this.ex + (this.bw === 'ふうー' ? dt : -dt) / .28);
    if (this.dark) {
      const s = this.s; this.dark = Math.min(1, this.dark + dt / 10); this.lit = Math.max(0, this.lit - dt); this.hush = this.dark * (this.lit ? .2 : .86);
      if (s.t0 != null) { const left = (this.fade - s.pos()) * s.spb; s.v = .5 * clamp(left / 16); if (left <= 0) s.stop(); } else if (this.dark === 1 && !this.off) { this.off = 1; app.rest(); }
    } else { this.off = 0; if (this.t > 40 && this.s.t0 != null && this.s.pos() % this.s.beats < .05) app.breath(); }
  }
  down(f) {
    if (this.dark) { this.lit = 4; return; }   // 暗くなった後は、鳴らさない。大人のために、ボタンだけ少し明るくする
    const it = this.m.hit(f.x, f.y, 66); f.d.last = it;
    if (it) this.ring(it, f); else { fx('swishU', { v: .22, rate: 1.4 }); }
  }
  ring(it, f) {
    this.m.poke(it, f.x, f.y); const i = it.i % PITCH.length, m = PITCH[i];
    note('bell', m, { v: .5 }); note('mbox', m, { v: .5 }); note('harp', m - 12, { v: .3 });
    const [x, y, k] = this.m.p(it.x, it.y + 42, it.z); this.fx.ring(x, y, 74 * k, this.look === 1 ? '#2E2B33' : '#FFFDF4');
    for (let a = 0; a < 6; a++) { const q = a / 6 * TAU + rnd(.5); this.fx.add({ k: 'f', x, y, vx: Math.cos(q) * rnd(60, 120), vy: Math.sin(q) * rnd(60, 120) - 30, r: rnd(TAU), life: rnd(.7, 1.1), s: rnd(.3, .55), step: (p, d) => { p.x += p.vx * d; p.y += p.vy * d; p.vy += 90 * d; p.r += d * 3; }, draw: (g, p, q) => spr(g, 'home/star', p.x, p.y, p.s * (1 - q * .5), p.r, 1, 1, clamp((1 - q) * 2)) }); }
  }
  move(f) {
    if (this.dark) return; const v = Math.hypot(f.x - f.px, f.y - f.py); if (v > 5) this.m.breeze(Math.min(.5, v * .012) * Math.sign(f.x - f.px || 1));
    const it = this.m.hit(f.x, f.y, 50); if (it && it !== f.d.last) this.ring(it, f); f.d.last = it;
  }
  draw(g) {
    const n = 'mob/wall_' + LOOK[this.look];
    if (this.mix < 1) bg(g, 'mob/wall_' + LOOK[this.prev]);
    bg(g, n, this.mix);
    const breath = this.o.breath || this.ba > 0;
    if (breath) this.cloud(g);
    g.save(); g.strokeStyle = this.m.string || 'rgba(96,78,84,.85)'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(this.m.x, -4); g.lineTo(this.m.x, this.m.y + 2); g.stroke(); g.restore();
    this.m.draw(g); this.fx.draw(g);
    if (breath && this.bw) plate(g, this.bw, W / 2, V.h - 42 - V.bot * .5, 24, { a: (this.o.breath ? 1 : this.ba) * clamp(this.bwT * 6), s: .92 + .08 * ease.back(clamp(this.bwT * 3)) });
    if (!breath) { if (ORDER[this.song] === 'yurikago' && this.s.t0 != null) this.lyric(g); else if (this.title > 0) plate(g, SONGS[ORDER[this.song]].name, W / 2, V.h - 34 - V.bot * .6, 13, { a: clamp(this.title) * clamp((4.5 - this.title) * 3) }); }
    if (this.dark) { g.fillStyle = `rgba(7,8,22,${.97 * ease.sine(this.dark)})`; g.fillRect(0, 0, W, V.h); }
  }
  /** 大人が一緒に歌えるように、いま歌う所を濃く出す（8拍で1行） */
  lyric(g) {
    const p = Math.max(0, this.s.pos()), v = LYRIC[Math.floor(p / 32) % 4], h = Math.floor(p % 32 / 16), on = Math.floor(p % 16 / 8), L = h ? NENNEKO : v, y = V.h - 38 - V.bot * .55, night = this.look === 2, c = night ? '#F6EEDC' : '#33262A';
    stamp(g, 'mbl' + night, W / 2 - 172, y - 32, 344, 72, k => card(k, W / 2 - 162, y - 24, 324, 50, 14, night ? '#26325F' : '#FBF3E2', 6)); txt(g, 'ゆりかごのうた', W / 2, y - 11, 11, { color: night ? '#F6C445' : '#8A5A3E' });
    L.forEach((s, i) => txt(g, s, W / 2 + (i ? 77 : -77), y + 9, 15.5, { color: c, a: p > 0 && i === on ? 1 : .5, max: 150 }));
  }
  /** 息に合わせてふくらむ、紙のおひさま。光の輪、花びらの紙、顔の3枚が、少しずつちがう大きさで広がる */
  cloud(g) {
    const a = this.o.breath ? clamp(this.t - .4) : this.ba, b = this.b || 0, y = V.h - 172 - V.bot * .5, x = W / 2, f = lerp(.54, .9, b);
    spr(g, 'mob/br0', x, y, lerp(.42, 1, b), b * .3, 1, 1, a); spr(g, 'mob/br1', x, y, lerp(.5, .96, b), -b * .12, 1, 1, a);
    if (this.ex < 1) spr(g, 'mob/br2', x, y, f, 0, 1, 1, a); if (this.ex > 0) spr(g, 'mob/br3', x, y, f, 0, 1, 1, a * this.ex);
  }
  leave() { this.s?.stop(); }
}
