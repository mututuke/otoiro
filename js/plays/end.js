// おしまい。画面のほうが終わり、次にすることを、子どもが選ぶ
import { V, W, spr, clamp, lerp, ease, sp, spring, Co, shuffle, tween } from '../stage.js';
import { Actor, castFiles } from '../actors.js';
import { fx, say, note, Song } from '../sound.js';
import { SONGS } from '../songs.js';
import { app } from '../app.js';
import { bg, Fx, stand, txt, plate } from './common.js';
import { width } from '../text.js';

const NEXT = ['soto', 'gyuu', 'ocha', 'ohanashi', 'aruku'], NAME = { soto: 'そとをみる', gyuu: 'ぎゅー', ocha: 'おちゃ', ohanashi: 'おはなし', aruku: 'あるく' };
const STAR = [[34, 74], [88, 143], [142, 74], [196, 150], [214, 56], [322, 178], [364, 126]];   // 月に重ならない所
export default class {
  static files() { return ['end/bg', 'end/mura', 'end/back', ...NEXT.map(n => 'end/' + n), 'home/moon', 'home/star', ...castFiles(['duck', 'dog', 'rabbit'])]; }
  static sounds() { return ['mbox', 'harp', 'bell', 'fx_stick', 'fx_swishU', 'oshimai', 'tsugi', 'mata', ...NEXT]; }
  constructor() {
    this.free = true; this.t = 0; this.fx = new Fx(); this.co = new Co(); this.dark = 0; this.pickd = null;
    this.A = ['duck', 'dog', 'rabbit'].map((w, i) => Object.assign(new Actor(w, { s: .42 }), { i })); this.C = shuffle(NEXT).slice(0, 3).map((k, i) => ({ k, i, s: sp(0), m: 0, up: 0 })); this.still = 0;
    this.song = new Song(SONGS.brahms, { v: .3, bpm: 66 }).start(.6);
    this.co.run((function* () {
      yield .9; say('oshimai'); this.A.forEach(a => { a.eyes = 'happy'; a.aL = 1.9; }); yield 2.9; this.A.forEach((a, i) => { a.aL = .42; });
      // 見えている札は、いつでも選べる。前の遊びで連打していた指が選んでしまわないように、指が止むのを待ってから札を出す。止まない時は、待つ長さをだんだん短くする
      yield () => this.still > .9 - (this.t - 3.8) * .15; say('tsugi'); yield .5; for (const c of this.C) { c.s.to = 1; fx('stick', { v: .4 }); yield .22; }
    }).bind(this)());
  }
  layout() { this.gy = V.h - 283; this.place(); }
  /** 札を選んだら、動物は手前の野原へとんで来て、大きな札の下にならぶ */
  place() {
    this.A.forEach((a, i) => {
      const q = ease.io(clamp((this.near || 0) * 1.3 - i * .15)), d = i === 1 ? 10 : 0; a.s = lerp(.42, .52, q);
      stand(a, W / 2 + (i - 1) * lerp(106, 122, q), lerp(this.gy, V.h - 96 - V.bot * .6, q) + d - Math.sin(q * Math.PI) * 54);
      if (q >= 1 && a.far) { a.far = 0; a.squash(-.12); }
    });
  }
  down(f) {
    this.still = 0; if (this.pickd) return; const c = this.C.find(c => c.up > .25 && Math.abs(f.x - c.x) < 62 && Math.abs(f.y - c.y) < 82); if (!c) { this.fx.ring(f.x, f.y, 30, 'rgba(255,255,255,.6)'); return; }
    this.pickd = c; this.co.clear(); this.A.forEach(a => { a.aL = .42; }); note('bell', 72, { v: .2 }); note('bell', 79, { v: .2, t: .12 }); say(c.k);
    this.co.run((function* () { this.C.forEach(q => { if (q !== c && q.up) { q.fly = .001; q.dir = Math.sign(q.i - c.i); } }); this.A.forEach(a => { a.far = 1; }); fx('swishU', { v: .35 }); yield* tween(.9, p => { c.m = ease.io(clamp(p * 1.4)); this.near = p; this.place(); }, ease.lin); yield 1.5; say('mata'); this.wave = 1; yield 2.6; this.wave = 0;   // 手をふって、あくびをして、ねむる
      for (const a of this.A) { a.aL = .42; a.mouth = 'O'; a.open = .7; a.eyes = 'shut'; a.hy = -5; yield .34; } yield .7; this.A.forEach(a => { a.mouth = null; a.hy = 5; a.hr = .13 * (a.i - 1); }); yield* tween(3.2, p => { this.dark = p; }, ease.sine); this.song.stop(); }).bind(this)());
  }
  update(dt) { this.t += dt; this.still += dt; this.co.update(dt); this.fx.update(dt); this.song.update(); this.A.forEach(a => { if (this.wave) a.aL = 2.2 + Math.sin(this.t * 9 + a.i * 1.4) * .34; a.update(dt); }); for (const c of this.C) { spring(c.s, c.s.to || 0, 2.8, .5, dt); if (c.s.to) c.up += dt; if (c.fly) c.fly += dt; } if (!this.pickd && this.t > 45 && this.A[0].eyes !== 'shut') this.A.forEach(a => { a.eyes = 'shut'; }); }
  draw(g) {
    bg(g, 'end/bg'); spr(g, 'end/mura', 196, V.h - 478); const q = ease.io(this.near || 0); spr(g, 'home/moon', lerp(W * .7, W - 52, q), V.top + lerp(116, 54, q), lerp(1.25, .92, q), -.2 + Math.sin(this.t * .5) * .03); STAR.forEach(([x, y], i) => spr(g, 'home/star', x, V.top + y, .5 + (i % 3) * .14, i, 1, 1, .55 + .45 * Math.sin(this.t * 1.4 + i * 2)));
    this.A.forEach(a => a.draw(g)); if (this.t > 46) this.zz(g);
    for (const c of this.C) { c.x = lerp(W / 2 + (c.i - 1) * 124, W / 2, c.m); c.y = lerp(V.h - 128 - V.bot * .4, Math.max(V.top + 158, (V.top + V.h - 330 - V.bot * .6) / 2 - 8), c.m); if (c.fly) this.flutter(g, c); else if (c.s.x > .02 && c !== this.pickd) this.tag(g, c, .86 * c.s.x, Math.sin(this.t * 1.6 + c.i * 2) * .03); }
    // 選んだ札は、いちばん最後まで見えるように、まわりより少し明るく残す
    const veil = a => { g.fillStyle = `rgba(10,14,36,${a})`; g.fillRect(0, 0, W, V.h); }, d = this.dark, over = d * .26; if (d > 0) { veil(1 - (1 - d * .72) / (1 - over)); this.zz(g, d); }
    const c = this.pickd; if (c) this.tag(g, c, lerp(.86 * c.s.x, 1.9, c.m), Math.sin(this.t * 1.2) * .015); if (d > 0) veil(over);
    this.fx.draw(g); if (this.dark > .9) txt(g, 'おうちの印を長く押すと、もどります', W / 2, V.h - 34 - V.bot * .5, 12.5, { color: '#F6EEDC', a: (this.dark - .9) * 5 });
  }
  tag(g, c, s, r, sx = 1) { g.save(); g.translate(c.x, c.y); g.rotate(r); g.scale(s * sx, s); spr(g, sx < 0 ? 'end/back' : 'end/' + c.k, 0, 0); plate(g, sx < 0 ? '' : NAME[c.k], 0, 78, 16, { width: width(NAME[c.k], 16) + 24 }); g.restore(); }
  /** えらばれなかった札は、風にのって、ひらひら去る */
  flutter(g, c) {
    const p = Math.max(0, c.fly - .08 * (1 + Math.abs(c.i - 1))); if (p > 1.9) return; const e = Math.min(1, p * 3), q = Math.cos(p * 7.2), x = c.x, y = c.y;
    c.x = x + c.dir * (24 * p + 120 * p * p) + Math.sin(p * 6.4) * 16 * e; c.y = y - 118 * p + 172 * p * p; this.tag(g, c, .86 * c.s.x, c.dir * p * .55 + Math.sin(p * 6.4 + 1) * .24 * e, Math.sign(q) * Math.max(.07, Math.abs(q))); c.x = x; c.y = y;
  }
  zz(g, a = 1) { g.save(); g.strokeStyle = '#F6EEDC'; g.lineCap = g.lineJoin = 'round'; for (let i = 0; i < 3; i++) { const q = (this.t * .35 + i / 3) % 1, r = 4 + q * 5, x = this.A[1].x + 48 + q * 34 + Math.sin(q * 6) * 5, y = this.A[1].y - 34 - q * 60; g.globalAlpha = Math.sin(q * Math.PI) * .85 * a; g.lineWidth = r * .42; g.beginPath(); g.moveTo(x - r * .6, y - r * .6); g.lineTo(x + r * .6, y - r * .6); g.lineTo(x - r * .6, y + r * .6); g.lineTo(x + r * .6, y + r * .6); g.stroke(); } g.restore(); }
  leave() { this.song.stop(); }
}
