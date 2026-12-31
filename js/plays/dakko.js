// だっこタイマー（大人が見る画面）。歩く 5分 → 座る（眠ってから5〜8分）→ 下ろす
import { V, W, spr, clamp, lerp, TAU, time, manual } from '../stage.js';
import { Song, note } from '../sound.js';
import { SONGS, LYRIC } from '../songs.js';
import { app } from '../app.js';
import { bg, txt, dot } from './common.js';
import { card, stamp, grain } from '../text.js';

const STEP = [
  { sec: 300, big: 'だっこして、歩く', lines: ['頭と体をしっかり支えて、同じ調子で', '足もとに気をつけて。画面は見なくて大丈夫'], next: '次へ（座る）' },
  { sec: 480, big: '座って、待つ', lines: ['眠っても、すぐには下ろさない', '眠った時に円をさわると、そこから数えます'], next: '次へ（下ろす）' },
  { sec: 0, big: 'そっと、下ろす', lines: ['あおむけで、かたく平らな寝床へ', '顔のまわりに、やわらかい物を置かない'], next: '終わる' },
];
const CARE = ['10分歩いても泣きやまない時は、熱・けが・おむつを見る。', '熱、吐く、心配な時は、お医者さんへ。夜と休日は #8000。', 'つらい時は、安全な所に寝かせて離れ、少ししたら戻る。', '強くゆさぶらない。口をふさがない。', '大人が眠くなったら、待たずに赤ちゃんを寝床へ。'];
const wall = () => manual ? time() : Date.now() / 1000;   // 画面を消している間も、時間は進む
const CREAM = '#F6EEDC', INK = '#22375E', NAVY = '#26325F', A0 = -TAU / 4;
export default class {
  static files() { return ['end/bg', 'home/moon', 'home/star']; }
  static sounds() { return ['mbox', 'harp', 'bell']; }
  constructor() { this.free = true; this.i = 0; this.t = 0; this.at = [wall()]; this.a = 0; this.song = null; this.buttons = [app.button('song', 0, () => this.sing())]; }
  layout() {
    this.by = V.h - 74 - V.bot * .7; const top = V.top + 48, q = this.q = clamp((this.by - 34 - top - 478) / 150);
    this.R = lerp(76, 102, q); this.cy = top + lerp(10, 26, q) + this.R;
  }
  /** 楽譜どおりのオルゴール。歌うのは大人の声 */
  sing() { if (this.song) { this.song.stop(); this.song = null; this.buttons[0].active = false; return; } this.song = new Song(SONGS.yurikago, { v: .34, loop: true, inst: 'mbox' }).start(.4); this.buttons[0].active = true; }
  bell() { note('bell', 72, { v: .16 }); note('bell', 79, { v: .12, t: .25 }); }
  /** 上の札で、前にもどれる。時間は、それぞれの段で数えつづける */
  to(i) { if (i === this.i) return; this.bell(); this.back = i < this.i; this.i = i; this.at[i] ??= wall(); this.t = Math.max(0, wall() - this.at[i]); }
  go() { if (this.i === 2) { this.bell(); return app.go('home'); } this.to(this.i + 1); }
  // 5分たっても、勝手には進まない。まだ泣いている時は、歩き続ける方がよいため
  update(dt) { const o = this.t; this.a += dt; this.t = Math.max(0, wall() - this.at[this.i]); this.song?.update(); if (this.i < 2 && o < 300 && this.t >= 300) this.bell(); }
  down(f) { this.press = f.y > this.by - 32 && f.y < this.by + 32 && Math.abs(f.x - W / 2) < 130; this.top = Math.abs(f.y - V.top - 28) < 24 && Math.abs(f.x - W / 2) < 135 ? Math.round((f.x - W / 2) / 90) + 1 : null; this.ring = this.i < 2 && Math.hypot(f.x - W / 2, f.y - this.cy) < this.R + 12; }
  up(f) { if (f.cancel) { this.press = this.ring = false; return; } if (this.top != null && Math.abs(f.y - V.top - 28) < 30 && Math.abs(f.x - W / 2 - (this.top - 1) * 90) < 50) this.to(this.top); if (this.press && Math.abs(f.y - this.by) < 40) this.go(); if (this.ring && Math.hypot(f.x - W / 2, f.y - this.cy) < this.R + 20) { this.t = 0; this.at[this.i] = wall(); if (this.i) this.slept = 1; note('mbox', 76, { v: .2 }); } this.press = this.ring = false; }
  draw(g) {
    const s = STEP[this.i], cx = W / 2, { cy, R, q } = this, over = this.t >= 300;
    bg(g, 'end/bg'); g.fillStyle = 'rgba(14,18,44,.55)'; g.fillRect(0, 0, W, V.h);
    ['歩く', '座る', '下ろす'].forEach((n, i) => { const x = cx + (i - 1) * 90, y = V.top + 28, on = i === this.i, c = on ? '#F6C445' : '#3A4778'; stamp(g, 'dk' + i + on, x - 46, y - 22, 92, 46, k => { card(k, x - 38, y - 14, 76, 27, 9, c, 4); txt(k, `${i + 1} ${n}`, x, y, 13, { color: on ? INK : '#CDD2E4' }); }); });
    stamp(g, 'dkR' + [this.i === 1, R | 0], cx - R - 26, cy - R - 24, R * 2 + 52, R * 2 + 56, k => {
      card(k, cx - R - 11, cy - R - 11, R * 2 + 22, R * 2 + 22, R + 11, '#3A4778', 9); card(k, cx - R + 7, cy - R + 7, R * 2 - 14, R * 2 - 14, R - 7, '#1B2450', 2);
      if (this.i === 1) { const m = A0 + TAU * 5 / 8; card(k, cx + Math.cos(m) * R - 6.5, cy + Math.sin(m) * R - 6.5, 13, 13, 6.5, '#8CCB8A', 2); }
    });
    if (s.sec) {
      const a = A0 + TAU * clamp(this.t / s.sec);
      const end = a - 22 / R;   // 帯は、三日月の手前で止める（月の内側に、のぞかないように）
      const st = A0 + Math.max(0, 22 / R - (A0 + TAU - a)); if (end > st + .02) for (const [d, w, c] of [[1.6, 10, 'rgba(12,10,34,.4)'], [0, 9.4, '#F6C445'], [0, 9.4, grain(g)]]) { g.save(); g.lineCap = 'round'; g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.arc(cx + d * .6, cy + d, R, st, end); g.stroke(); g.restore(); }
      spr(g, 'home/moon', cx + Math.cos(a) * R, cy + Math.sin(a) * R, .42, -.2);
      const m = Math.floor(this.t / 60), c = String(Math.floor(this.t % 60)).padStart(2, '0'), n = this.i ? (over ? ['眠って5分たっていたら、', '下ろしてみる'] : [this.slept ? '眠ってから' : '座ってから', '目安は、眠って5〜8分']) : over ? ['まだ泣いていたら、', this.back ? '円をさわって、0から' : 'もう少し歩く'] : ['5分、歩く'];
      txt(g, `${m}:${c}`, cx, cy - (n[1] ? 16 : 8), lerp(44, 54, q), { color: CREAM, w: 500 }); n.forEach((t, i) => txt(g, t, cx, cy + lerp(18, 24, q) + (n[1] ? 0 : 6) + i * 17, lerp(11.5, 12.8, q), { color: CREAM, a: .92 }));
    } else spr(g, 'home/moon', cx, cy, R / 74, -.2 + Math.sin(this.a * .7) * .04);
    let y = cy + R + lerp(32, 46, q); txt(g, s.big, cx, y, lerp(23, 26, q), { color: CREAM, w: 700 }); y += lerp(27, 33, q);
    for (const l of s.lines) { txt(g, l, cx, y, 14.5, { color: CREAM, w: 500 }); y += 22; }
    if (this.i < 2) {
      const v = Math.floor(this.song ? Math.max(0, this.song.pos()) / 32 : this.a / 30) % 4, h = lerp(80, 106, q > .7 ? 1 : 0), y0 = y - 2 + 12 * q;
      stamp(g, 'dkL' + [y0 | 0, h], 26, y0 - 8, W - 52, h + 20, k => { card(k, 34, y0, W - 68, h, 12, NAVY, 5); txt(k, '♪ ゆりかごのうた（小さな声で、歌ってあげる）', cx, y0 + 16, 11.8, { color: '#F6C445' }); });
      txt(g, LYRIC[v][0], cx, y0 + 38, 16, { color: CREAM }); txt(g, LYRIC[v][1], cx, y0 + 60, 16, { color: CREAM }); if (q > .7) txt(g, 'ねんねこ ねんねこ ねんねこよ', cx, y0 + 84, 13.5, { color: CREAM, a: .75 });
    }
    CARE.forEach((l, i) => { const y = this.by - 50 - (4 - i) * 19.5; dot(g, 17, y, 2.5, '#F6C445'); txt(g, l, 25, y + .5, 13.5, { color: CREAM, w: 500, align: 'left', max: W - 34 }); });
    const p = over && this.i < 2 ? 1 + Math.sin(this.a * 3) * .02 : 1; g.save(); g.translate(cx, this.by); g.scale(p * (this.press ? .97 : 1), p * (this.press ? .97 : 1));
    stamp(g, 'dkB' + this.i, -126, -34, 252, 74, k => { card(k, -114, -25, 228, 50, 14, CREAM, 6); txt(k, s.next, 0, 0, 16.5, { color: INK, w: 700 }); }); g.restore();
  }
  leave() { this.song?.stop(); }
}
