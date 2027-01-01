// モビール。0歳から：見る・聞く・さわると音がする ／ こきゅう：3歳から、息に合わせてふくらむ
import { V, W, spr, names, clamp, lerp, ease, rnd, time, manual, spring, sp, Co, tween, TAU } from '../stage.js';
import { Mobile, TREE, COLOR, MONO, clearSil } from '../mobile.js';
import { note, fx, say, Song, isOn } from '../sound.js';
import { SONGS, LYRIC, NENNEKO } from '../songs.js';
import { app } from '../app.js';
import { bg, Fx, txt, plate } from './common.js';
import { card, stamp } from '../text.js';

const LOOK = ['color', 'mono', 'night'], ORDER = ['yurikago', 'brahms', 'kirakira'];
// 大きい形ほど低い音
const PITCH = [76, 72, 81, 67, 79, 74];
// だっこタイマー。歩く5分 → 座る（眠ってから5〜8分） → 下ろす
const HUG = [['だっこで、あるく', '頭と体を支えて、同じ調子で5分', 300], ['すわって、まつ', '眠っても、5〜8分は下ろさない', 480], ['そっと、おろす', 'あおむけで、かたく平らな所へ', 0]];
const wall = () => manual ? time() : Date.now() / 1000;   // 画面を消している間も、時間は進む
export default class {
  static files() { return [...names('mob/'), ...names('ui/conf'), 'home/star']; }
  static sounds() { return ['mbox', 'harp', 'bell', 'fx_swishU', 'suu', 'haku']; }
  constructor(o) {
    this.o = o; this.t = 0; this.fx = new Fx(); this.look = o.look ? LOOK.indexOf(o.look) : 0; this.mix = 1; this.prev = this.look; this.co = new Co();
    this.m = new Mobile({ tree: TREE, shapes: COLOR, wall: .2, edge: 1 }); this.skin();
    this.song = 0; this.play(+(o.song || 0));
    this.buttons = [app.button('song', 0, () => this.next()), app.button('shapes', 1, () => this.change())];
    if (o.breath) this.co.run(this.breathe()); if (o.hug) this.hug = { i: 0, at: wall(), s: sp(1), b: 0 };
    if (o.rest) this.hushEnd = this.rest; this.dark = this.hush = 0; this.bw = ''; this.ex = 0;
  }
  /** 「ないてる」から開いた時の終わり方。声も札も出さず、先に画面を暗くする。歌はもう2回くり返してから、小さくして止める */
  rest() { if (this.dark) return; this.dark = .001; this.lit = 0; const s = this.s; this.fade = s.t0 == null ? 0 : (Math.floor(s.pos() / s.beats) + 2) * s.beats; }
  /** 暗くした後に、大人がもう一度つける */
  wake() { this.dark = this.hush = 0; app.again(); this.quiet = false; this.s.stop(); this.play(this.song); }
  layout() { this.m.x = W / 2; this.m.y = V.top + 34; const b = this.o.breath ? 230 : this.o.hug ? 70 : 0; this.m.s = clamp((V.h - V.top - V.bot * .5 - 144 - b) / 560, .6, .96 - b * .0007); }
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
    if (this.hug) { const h = this.hug, T = HUG[h.i][2]; spring(h.s, 1, 4, .4, dt); h.t = wall() - h.at; if (T && h.t >= 300 && !h.b) { h.b = 1; note('bell', 72, { v: .16 }); note('bell', 79, { v: .12, t: .25 }); } }
    if (this.dark) {
      const s = this.s; this.dark = Math.min(1, this.dark + dt / 10); this.lit = Math.max(0, this.lit - dt); this.hush = this.dark * (this.lit ? .2 : .86);
      if (s.t0 != null) { const left = (this.fade - s.pos()) * s.spb; s.v = .5 * clamp(left / 16); if (left <= 0) s.stop(); } else if (this.dark === 1 && !this.off) { this.off = 1; app.rest(); }
    } else { this.off = 0; const n = this.s.t0 == null ? 0 : Math.floor(this.s.pos() / this.s.beats); if (n > (this.lap || 0) && this.t > 40) app.breath(); this.lap = n; }   // 歌の切れ目で「つぎで、おしまい」と言い、もう1回歌ってから終わる
  }
  /** だっこタイマーの札。さわると、次の段へ */
  hugY() { return V.h - 58 - V.bot * .55; }
  step() { const h = this.hug; h.s.v = 5; note('bell', 72, { v: .2 }); note('bell', 79, { v: .16, t: .22 }); if (h.i < 2) { h.i++; h.at = wall(); h.b = 0; } else { this.hug = null; this.rest(); } }
  down(f) {
    if (this.hug && Math.abs(f.y - this.hugY()) < 46) { const seen = !this.dark || this.lit > 0; this.lit = 6; if (seen) this.step(); return; }   // 暗い時は、1回目で札を明るくして、2回目で進む
    if (this.dark) { this.lit = 4; return; }   // 暗くなった後は、鳴らさない。大人のために、ボタンだけ少し明るくする
    const it = this.m.hit(f.x, f.y, 66); f.d.last = it;
    if (it) this.ring(it, f); else { fx('swishU', { v: .22, rate: 1.4 }); this.puff(f.x, f.y); }
  }
  /** かざりの ない所：さわった所に輪が広がり、そこから風が来たように、近いかざりほど大きくゆれる。夜と、息・だっこ・「ないてる」の時は、暗く小さく、そっと */
  puff(x, y) {
    const M = this.m, calm = this.look === 2 || this.o.breath || this.hug || this.o.rest, v = calm ? .42 : 1, mono = this.look === 1, c = mono ? '#2E2B33' : this.look === 2 ? '#8E9AC8' : '#FFFDF4', k = calm ? .62 : 1, o = calm ? .5 : 1, far = n => { const [X, Y] = M.p(n.x, n.y + (n.rod ? 0 : 44), n.z); return [X - x, Math.hypot(X - x, Y - y)]; }, d0 = Math.min(...M.items.map(i => far(i)[1]));
    if (isOn()) this.fx.add({ k: 'f', x, y, life: .5, step() { }, draw: (g, p, q) => { const r = (10 + 26 * (1 - (1 - q) ** 2)) * k; g.save(); g.globalAlpha = (1 - q) * (mono ? .1 : .26) * o; g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.globalAlpha = Math.min(1, (1 - q) * 1.3) * o; for (const [w, s] of [[7, mono ? '#FFFDF4' : 'rgba(84,66,78,.26)'], [4, c]]) { g.lineWidth = w * (1 - q * .5) * k; g.strokeStyle = s; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); } g.restore(); } });   // 音を消している時は、main.js が同じ輪を出す
    for (const n of [...M.items, ...M.rods]) { const [dx, d] = far(n), q = v * (.3 + .7 * Math.exp(-(((d - d0) / 120) ** 2))), s = dx < 0 ? -1 : 1; this.co.run((function* () { yield d / 1500; if (Math.abs(n.sw.v) < 2.2) n.sw.v += s * q * (n.rod ? .17 : 1.7); if (Math.abs(n.w) < (n.rod ? 1 : 8)) n.w += s * q * (n.rod ? .4 : 3.6); if (n.pop) n.pop.v += 1.3 * q; })()); }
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
    if (this.hug) { this.glow = lerp(this.glow ?? 1, this.dark ? lerp(1, this.lit ? .85 : .3, this.dark) : 1, .1); g.save(); g.globalAlpha *= this.glow; this.drawHug(g); g.restore(); }   // 案内の途中で暗くなっても、札はうすく残す
  }
  /** 大人が一緒に歌えるように、いま歌う所を濃く出す（8拍で1行） */
  lyric(g) {
    const p = Math.max(0, this.s.pos()), v = LYRIC[Math.floor(p / 32) % 4], h = Math.floor(p % 32 / 16), on = Math.floor(p % 16 / 8), L = h ? NENNEKO : v, y = V.h - 38 - V.bot * .55 - (this.hug ? 84 : 0), night = this.look === 2, c = night ? '#F6EEDC' : '#33262A';
    stamp(g, 'mbl' + night, W / 2 - 172, y - 32, 344, 72, k => card(k, W / 2 - 162, y - 24, 324, 50, 14, night ? '#26325F' : '#FBF3E2', 6)); txt(g, 'ゆりかごのうた', W / 2, y - 11, 11, { color: night ? '#F6C445' : '#8A5A3E' });
    L.forEach((s, i) => txt(g, s, W / 2 + (i ? 77 : -77), y + 9, 15.5, { color: c, a: p > 0 && i === on ? 1 : .5, max: 150 }));
  }
  /** 1分ごとに、星が1つともる */
  drawHug(g) {
    const h = this.hug, [n, tip, T] = HUG[h.i], y = this.hugY(), t = Math.max(0, h.t || 0), k = h.s.x, over = T && t >= 300; g.save(); g.translate(W / 2, y); g.scale(k, k);
    stamp(g, 'hug' + h.i, -180, -48, 360, 100, q => { card(q, -168, -38, 336, 76, 16, '#26325F', 7); txt(q, n, -152, -14, 18, { color: '#F6EEDC', w: 700, align: 'left' }); txt(q, tip, -152, 10, 12.4, { color: '#CDD5EE', align: 'left' }); card(q, 100, -25, 56, 50, 14, '#F6C445', 4); txt(q, h.i < 2 ? 'つぎ' : 'おわり', 128, 0, 15.5, { color: '#22315E', w: 700 }); });
    if (T) { const N = Math.round(T / 60), m = Math.floor(t / 60); for (let i = 0; i < N; i++) { const on = t / 60 - i, x = -146 + i * (N > 5 ? 21 : 26); spr(g, 'home/star', x, 28, (N > 5 ? .5 : .58) * (on >= 1 ? 1 : .8), 0, 1, 1, on >= 1 ? 1 : .22 + .5 * clamp(on)); } txt(g, m + ':' + String(Math.floor(t % 60)).padStart(2, '0'), 60, -13, 19, { color: over ? '#F6C445' : '#F6EEDC', w: 600 }); }
    g.restore();
  }
  /** 息に合わせてふくらむ、紙のおひさま。光の輪、花びらの紙、顔の3枚が、少しずつちがう大きさで広がる */
  cloud(g) {
    const a = this.o.breath ? clamp(this.t - .4) : this.ba, b = this.b || 0, y = V.h - 172 - V.bot * .5, x = W / 2, f = lerp(.54, .9, b);
    spr(g, 'mob/br0', x, y, lerp(.42, 1, b), b * .3, 1, 1, a); spr(g, 'mob/br1', x, y, lerp(.5, .96, b), -b * .12, 1, 1, a);
    if (this.ex < 1) spr(g, 'mob/br2', x, y, f, 0, 1, 1, a); if (this.ex > 0) spr(g, 'mob/br3', x, y, f, 0, 1, 1, a * this.ex);
  }
  leave() { this.s?.stop(); }
}
