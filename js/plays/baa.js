// いないいないばあ。押している間かくれて、離すと「ばあ！」。同じ動物が同じ所から3回つづけて出て、紙芝居のように次の1枚へ
import { V, W, spr, names, clamp, lerp, ease, sp, spring, Co, tween, pick } from '../stage.js';
import { Actor, castFiles } from '../actors.js';
import { fx, say, note, len, talkLeft } from '../sound.js';
import { app } from '../app.js';
import { Fx, stand, pointer, Idle } from './common.js';
import { ink } from '../text.js';

const WHO = ['cat', 'panda', 'bear', 'monkey', 'elephant', 'rabbit'], HIDE = ['box', 'leaf', 'hands', 'curtain', 'leaf', 'hands'];
const PL = 7, ROD = 53;   // カーテンのひだの数（片側）と、棒の高さ
export default class {
  static files() { return [...['ray', 'flo', 'fro'].flatMap(n => names('baa/' + n)), 'baa/pl0', 'baa/pl1', 'baa/rod', 'baa/leafL', 'baa/leafR', 'baa/box', 'baa/lid', 'pnd/hand1', ...names('cast/bearpaw_'), ...names('cast/rabbitpaw_'), ...castFiles(WHO)]; }
  static sounds() { return ['fx_boing', 'mari', 'bell', 'inai', 'inai2', 'baa', 'baa2', 'baa3', 'dareda', 'tsugide', 'a_bear', 'a_rabbit', 'a_panda', 'a_elephant', 'a_cat', 'a_monkey']; }
  constructor() {
    this.fx = new Fx(); this.co = new Co(); this.idle = new Idle(5); this.t = 0; this.n = 0; this.want = 0; this.state = 'open'; this.quiz = false; this.calm = 15; this.old = null; this.turn = 1;
    this.buttons = [{ ...app.button('', 0, () => { this.quiz = !this.quiz; this.buttons[0].active = this.quiz; this.next(); }), draw: (g, x, y, s) => ink(g, '?', x, y, 25 * s, { w: .16 }), get y() { return V.top + 26; } }];
    this.p = this.page(0);
  }
  /** 紙芝居の1枚。背景、動物、かくれる物をまとめて持つ */
  page(i) { const who = WHO[i % WHO.length], p = { i, k: i % 4, who, hide: this.quiz ? 'curtain' : HIDE[i % HIDE.length], a: new Actor(who, { s: 1 }), bk: new Fx(), cov: sp(0), paw: sp(0), zoom: sp(1), ray: sp(0), round: 0 }; this.place(p); return p; }
  place(p) { p.a.s = clamp((V.h - 200) / 560, .92, 1.16) * (p.who === 'elephant' ? .9 : 1); p.foot = V.h - (p.hide === 'box' ? 74 : 124); stand(p.a, W / 2, p.foot); }
  layout() { this.place(this.p); if (this.old) this.place(this.old); }
  /** かくれる */
  close(auto) {
    if (this.state !== 'open') return; const { a, cov, round } = this.p, v = round % 2 ? 'inai2' : 'inai'; this.state = 'closing'; this.want = 1; this.t0 = this.t; this.auto = auto; a.eyes = 'shut'; a.mouth = null;
    this.sec = say(v) || len(v); fx('swishD', { v: .5 }); note('mari', 55, { v: .35 }); note('mari', 60, { v: .3, t: .22 });
    this.co.run((function* () { yield () => cov.x > .93 || this.t - this.t0 > .9; this.state = 'hidden'; }).bind(this)());
  }
  open() {
    const p = this.p, a = p.a; this.want = 0; this.state = 'baa'; this.n++; p.round++;
    // はじめの1秒は、目を開けて正面を見る。赤ちゃんは、目が合う顔をいちばんよく見る
    a.eyes = 'open'; a.blinkT = 1.6; a.mouth = 'A'; a.open = 1; a.hop(1.15); p.zoom.v += 2.6; p.ray.v += 17;
    say(this.quiz ? 'a_' + p.who : pick(['baa', 'baa2', 'baa3'])); fx('boing', { v: .45 }); [72, 76, 79, 84].forEach((m, i) => note('bell', m, { v: .3, t: .05 + i * .06 }));
    this.co.clear(); this.co.run(this.after());
  }
  *after() {
    const p = this.p, a = p.a; a.aL = 2; a.aR = -2;
    yield .12; p.bk.confetti(W / 2, p.foot - 262 * a.s, 30, 1.3);   // 頭が出きる高さから
    yield .98; a.eyes = 'happy'; a.mouth = 'Laugh'; a.open = .8; a.hop(.5); yield 1; a.eyes = 'open'; a.open = .4; yield 1.3; a.mouth = null; a.aL = .42; a.aR = -.42; if (p.round < (this.quiz ? 1 : 3)) { this.state = 'open'; return; }
    this.state = 'rest'; yield .4; yield () => !talkLeft(); if (app.breath(p.i % 3 !== 2)) return; this.next();
  }
  /** 次の1枚が、左から前の紙の上へすべってくる */
  next() {
    this.co.clear(); this.co.run((function* () {
      const p = this.page(this.p.i + 1), quiz = this.quiz; this.old = this.p; this.p = p; this.turn = 0; this.state = 'move'; p.cov.x = quiz ? .8 : 0; this.want = quiz ? .8 : 0; fx('swishU', { v: .5 });
      yield* tween(.52, q => { this.turn = q; }, ease.io); this.turn = 1; this.old = null; if (p.hide !== 'box') p.a.S.lean.v += 1.5; p.a.S.hr.v += 1.1;   // 止まった時に、動物が少しゆれる
      this.state = quiz ? 'hidden' : 'open'; this.idle.touch(); if (quiz) { yield .2; yield () => !talkLeft(); say('dareda'); }
    }).bind(this)());
  }
  update(dt) {
    this.t += dt; this.co.update(dt); this.fx.update(dt); if (this.old) this.pose(this.old, dt, 0); this.pose(this.p, dt, this.want);
    if (this.state === 'hidden' && !this.down_ && !this.quiz && this.t - this.t0 > this.sec + (this.auto ? .3 : 0)) this.open();
    if (this.state === 'open' && !this.down_ && this.idle.update(dt)) { this.idle.touch(); this.close(true); }
  }
  pose(p, dt, want) {
    const a = p.a, baa = p === this.p && this.state === 'baa' && a.mouth, c = spring(p.cov, want, want ? 1.35 : 3.6, want ? .95 : .5, dt); spring(p.zoom, 1, 2.6, .35, dt); spring(p.ray, 0, .9, .75, dt); p.bk.update(dt);
    if (p.hide === 'hands') { const q = spring(p.paw, want ? 1 : baa ? .68 : 0, want ? 1.6 : 2.9, want ? .9 : .6, dt); a.paw = Math.max(0, q); a.front = q > .03; a.hy = want * 5; if (q > .03) { a.aL = .42; a.aR = -.42; } }
    if (p.who === 'elephant') a.trunk = baa ? -1.25 : 0;   // 口が見えるように、鼻を上げる
    // 出ている時は、顔のよこで手をふる。出入りの間は、手が箱の外で切れないように、頭のうしろへ引く
    if (p.hide === 'box') { a.noTail = true; a.aL = c > .05 ? 2.95 : 2.36 + (baa ? Math.sin(this.t * 8) * .09 : 0); a.aR = -a.aL; a.y = p.foot - 226 * a.s + clamp(c) * 250 * a.s; }
    if (this.quiz && want && p === this.p) { a.lean = Math.sin(this.t * 2) * .1; a.x = W / 2 + Math.sin(this.t * 1.1) * 40; } else { a.lean = 0; a.x += (W / 2 - a.x) * Math.min(1, dt * 8); }
    a.update(dt);
  }
  down(f) { this.idle.touch(); this.down_ = true; const { a, bk } = this.p; if (this.quiz && this.state === 'hidden') { this.open(); return; } if (this.state === 'open') this.close(); else if (this.state === 'baa') { a.hop(.8); fx('pop2', { v: .5 }); bk.confetti(f.x, f.y, 6, .6); } }
  up() { this.down_ = false; this.idle.touch(); }
  draw(g) {
    const p = this.p, x = Math.round((this.turn - 1) * W * V.k) / V.k;
    if (this.old) {
      this.sheet(g, this.old, 0); const e = x + W, q = g.createLinearGradient(e, 0, e + 30, 0); q.addColorStop(0, 'rgba(52,24,48,.42)'); q.addColorStop(.4, 'rgba(52,24,48,.15)'); q.addColorStop(1, 'rgba(52,24,48,0)'); g.fillStyle = q; g.fillRect(e, 0, 30, V.h);
      g.save(); g.beginPath(); g.rect(0, 0, e, V.h); g.clip(); this.sheet(g, p, x); g.fillStyle = 'rgba(255,253,244,.8)'; g.fillRect(e - 1.2, 0, 1.2, V.h); g.restore();
    } else this.sheet(g, p, 0);
    this.fx.draw(g);
    if (this.state === 'open' && this.idle.t > 2.4 && this.n < 3) pointer(g, W / 2 + 24, p.a.y + (p.hide === 'box' ? 150 : 128) * p.a.s, this.idle.t - 2.4);
  }
  sheet(g, p, dx) {
    const { a, k, hide, foot } = p, s = a.s, y0 = V.h - 880, c = p.cov.x; g.save(); g.translate(dx, 0);
    // 「ばあ！」で広がるのは、うしろの光の紙だけ。地面は動かさない
    const z = 1.03 + Math.max(-.02, p.ray.x * .034); spr(g, 'baa/ray' + k, 196.5 - 196.5 * z, y0 + 358 - 358 * z, z); p.bk.draw(g); spr(g, 'baa/flo' + k, 0, y0);
    const grow = f => { g.save(); g.translate(W / 2, foot); g.scale(p.zoom.x, p.zoom.x); g.translate(-W / 2, -foot); f(); g.restore(); };
    if (hide === 'box') {
      const q = 2.5 * s, y = foot + 6, top = y - 58 * q; g.save(); g.translate(W / 2 + 8, y - 4); g.scale(1, .1); const r = g.createRadialGradient(0, 0, 60 * q * .55, 0, 0, 62 * q); r.addColorStop(0, 'rgba(46,20,44,.5)'); r.addColorStop(1, 'rgba(46,20,44,0)'); g.fillStyle = r; g.fillRect(-70 * q, -70 * q, 140 * q, 140 * q); g.restore();
      grow(() => {
        a.clip = b => b.rect(-40, -300, W + 80, top + 314); a.shade = 0; a.draw(g);
        // ふたは、頭にのったまま上がる。閉じている時は、箱の口にかぶさる
        const hy = a.y + (222 + a.S.jump.x - 292 * a.S.sy.x) * s, up = clamp((top - hy) / (70 * s)); spr(g, 'baa/box', W / 2, y - 6 * q, q); spr(g, 'baa/lid', W / 2 + (up * 6 + a.S.hx.x) * s, Math.min(top + 6, hy), q * .95 * lerp(1, .84, up), up * .12 + a.S.hr.x * up);
      });
    } else grow(() => {
      a.draw(g); if (hide === 'leaf') for (const d of [-1, 1]) spr(g, d < 0 ? 'baa/leafL' : 'baa/leafR', W / 2 + d * lerp(268, 62, c), a.y + 60 * s, 1.18 * s, d * lerp(.7, .1, c) + Math.sin(this.t * 1.6 + d) * .02 - d * clamp(p.cov.v * .03, -.2, .2));
    });
    spr(g, 'baa/fro' + k, 0, y0); if (hide === 'curtain') this.curtain(g, p, c); g.restore();
  }
  /** 布のひだを、1つずつ棒にかける。開くと左右に束ねられ、すそは少し遅れてついてくる */
  curtain(g, p, c) {
    const y = V.top + ROD, h = (V.h - 88 - y) / 569, w = lerp(6.4, 30.4, c); spr(g, 'baa/rod', 0, y);
    // どちらの側も、左のひだを上に重ねる向きにすると、光のあたり方がそろう
    for (const d of [-1, 1]) for (let i = 0; i < PL; i++) { const j = d < 0 ? i : PL - 1 - i, x = d < 0 ? 4 + j * w : W - 4 - j * w; spr(g, 'baa/pl' + (j & 1), x, y + 6, 1, d * clamp(p.cov.v * .011 * j / PL, -.09, .09) + Math.sin(this.t * 1.1 + j * .5 + d) * .0035, 1.12, h); }
  }
}
