// いろあつめ。カメラの丸い窓で、まわりの色をさがす。集めた色は「おとのえのぐ」の絵の具になる
import { V, W, spr, rect, canvas, clamp, lerp, ease, rnd, sp, spring, Co, tween, pick, TAU } from '../stage.js';
import { Actor, castFiles } from '../actors.js';
import { fx, say, note, len, talkLeft } from '../sound.js';
import { app } from '../app.js';
import { addColor } from '../store.js';
import { bg, Fx, stand, Idle, blob, sign, txt } from './common.js';
import { ink, width, stamp, card } from '../text.js';

// 日本の2歳半〜3歳が言いやすい順（Yang 2025）。[名前, かな, お手本の色]
const C = { red: ['あか', [226, 72, 61]], yellow: ['きいろ', [246, 196, 69]], blue: ['あお', [61, 124, 201]], pink: ['ぴんく', [242, 155, 176]], black: ['くろ', [51, 48, 58]], white: ['しろ', [250, 248, 240]], orange: ['おれんじ', [240, 138, 60]], green: ['みどり', [93, 174, 106]], sky: ['みずいろ', [143, 208, 232]], purple: ['むらさき', [138, 99, 181]], brown: ['ちゃいろ', [140, 90, 60]] };
const ROUND = [['red', 'yellow', 'blue', 'pink'], ['orange', 'green', 'black', 'white'], ['red', 'purple', 'sky', 'brown']];
// カメラが使えない時に、窓の中をただよう物
const THING = [['pic/hiyoko', 'yellow', 66], ['frz/bird_b', 'blue', 76], ['pic/tomato', 'red', 64], ['home/cloud2', 'white', 78], ['pnt/st_sakana', 'orange', 82], ['frz/bird_g', 'green', 76], ['pic/banana', 'yellow', 70], ['pnt/st_hari', 'brown', 78], ['frz/bird_p', 'pink', 72], ['pic/ringo', 'red', 66], ['pnd/flower', 'pink', 60]];   // 外の輪に8つ、内の輪に3つ
const ROUND2 = [['red', 'yellow', 'blue', 'pink'], ['orange', 'green', 'white', 'brown']];
const R0 = 142; let round = 0;

/** 1点の色を、色の名前に分ける。はっきりしない色は '' */
export function nameOf(r, g, b) {
  const M = Math.max(r, g, b), m = Math.min(r, g, b), v = M / 255, d = M - m, s = M ? d / M : 0; let h = 0; if (d) h = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60;
  if (v < .2 || v < .3 && s < .4) return 'black'; if (s < .13) return v > .74 ? 'white' : ''; if (s < .2 && v > .86) return 'white';
  if (h < 12 || h >= 345) return s > .52 ? (v > .32 ? 'red' : 'brown') : v > .62 && s > .2 ? 'pink' : ''; if (h >= 300) return s > .5 && v < .5 ? 'purple' : v > .5 ? 'pink' : 'purple';
  if (h < 40) return v < .56 && s > .32 ? 'brown' : s > .64 && v > .6 ? 'orange' : ''; if (h < 68) return s > .46 && v > .5 ? 'yellow' : ''; if (h < 168) return s > .24 && v > .18 ? 'green' : ''; if (h < 200) return s > .2 ? (v > .55 ? 'sky' : 'green') : '';
  if (h < 252) return s < .52 && v > .62 ? 'sky' : s > .34 && v > .2 ? 'blue' : ''; return s > .22 ? 'purple' : '';
}
export default class {
  static files() { return ['col/frame', 'col/tray', 'pnt/blob', 'pnd/hand1', ...THING.map(t => t[0]), ...castFiles(['dog', 'monkey'])]; }
  static sounds() { return ['mbox', 'mari', 'bell', 'fx_plop', 'fx_sparkle', 'fx_tada', 'fx_flip', 'mitsuketa', 'onaji', 'mawari', 'enogu', 'mitsuke', ...Object.keys(C).flatMap(c => ['c_' + c, 'seek_' + c])]; }
  constructor(o) {
    this.calm = 15; this.fx = new Fx(); this.co = new Co(); this.idle = new Idle(14); this.t = 0; this.mode = 'things'; this.got = []; this.hold = 0; this.pop = sp(0); this.ring = sp(1); this.free = 0; this.cur = null; this.done = sp(0); this.list = ROUND[round % ROUND.length]; this.step = 0;
    this.px = canvas(24, 24); this.pg = this.px.getContext('2d', { willReadFrequently: true }); this.see = { n: '', rgb: [200, 200, 200] }; this.A = ['dog', 'monkey'].map(w => new Actor(w, { s: .34 }));
    this.things = THING.map((t, i) => ({ n: t[0], c: t[1], s: .9 * t[2] / Math.max(rect(t[0])[2], rect(t[0])[3]), on: 1, x: 0, y: 0, j: sp(0), r0: rnd(TAU) }));
    // すぐ遊べるように、窓の中の物から始める。カメラは、右上の印を大人がさわった時だけ
    this.buttons = [app.button('cam', 0, () => this.mode === 'cam' ? this.useThings() : this.ok ? this.camera() : this.askCam(), { hide: () => this.mode === 'ask' || this.busyT > 0, draw: (g, x, y, s) => spr(g, this.mode === 'cam' ? 'ui/i_shapes' : 'ui/i_cam', x, y, s) })]; this.begin();
    this.onHide = () => { if (document.hidden) this.stopCam(); else if (this.mode === 'cam') this.camera(1); }; document.addEventListener('visibilitychange', this.onHide);
    navigator.permissions?.query?.({ name: 'camera' }).then(p => { this.ok = p.state === 'granted'; }, () => { });
  }
  layout() { this.cx = 196.5; this.dy = clamp(774 - V.h, 0, 56); this.cy = V.h - 880 + 352 + this.dy; this.ty = V.h - 74 - V.bot * .5; this.py = Math.max(this.cy + R0 + 78, this.ty - 190); this.A.forEach((a, i) => stand(a, i ? W - 54 : 54, this.ty - 40)); }
  // ---- カメラ。映像はこの端末の中で色を見るだけで、送ることも、残すこともしない
  async camera(again) {
    if (this.wait) return; this.wait = 1; const id = this.req = (this.req || 0) + 1;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('none');
      const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 960 }, height: { ideal: 720 } } }); if (this.gone || id !== this.req) { s.getTracks().forEach(t => t.stop()); this.wait = 0; return; }   // 待つ間に「つかわない」を押した時
      this.stopCam(); this.stream = s; const v = this.video = document.createElement('video'); v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.srcObject = s; await v.play(); this.mode = 'cam'; if (!again) this.begin();
    } catch (e) {
      if (again === 1 && !this.gone && id === this.req) { await new Promise(r => setTimeout(r, 600)); this.wait = 0; if (!this.gone && !document.hidden && this.mode === 'cam') return this.camera(2); return; }   // 表に戻った直後は、1回だけやり直す
      if (!this.gone && id === this.req) { const { toast } = await import('../ui.js'); toast(e.name === 'NotAllowedError' ? 'カメラが使えないので、窓の中の物でさがします' : 'カメラが見つからないので、窓の中の物でさがします'); this.useThings(); } }
    this.wait = 0;
  }
  askCam() { this.co.clear(); this.mode = 'ask'; this.askT = 0; this.cur = null; this.got = []; this.fin = 0; this.done.to = 0; }
  stopCam() { this.stream?.getTracks().forEach(t => t.stop()); this.stream = null; if (this.video) { this.video.srcObject = null; this.video = null; } }
  useThings() { this.req = (this.req || 0) + 1; this.stopCam(); this.mode = 'things'; this.begin(); }
  begin() { this.co.clear(); this.got = []; this.fin = 0; this.step = 0; const R = this.mode === 'things' ? ROUND2 : ROUND; this.list = R[round++ % R.length]; this.co.run((function* () { yield .5; say('mitsuke'); yield len('mitsuke') + .2; yield () => !talkLeft(); if (!this.got.length) this.seek(); }).bind(this)()); }
  seek() { this.cur = this.list[this.step]; this.hold = 0; this.pop.x = 0; this.pop.v = 0; this.idle.touch(); if (this.cur) { say('seek_' + this.cur); fx('flip', { v: .4 }); } }
  /** 窓のまん中の色を読む */
  look() {
    const v = this.video; if (!v || v.readyState < 2) return; const s = Math.min(v.videoWidth, v.videoHeight) * .26; this.pg.drawImage(v, (v.videoWidth - s) / 2, (v.videoHeight - s) / 2, s, s, 0, 0, 24, 24); const d = this.pg.getImageData(0, 0, 24, 24).data, n = {};
    for (let i = 0; i < d.length; i += 4) { const k = nameOf(d[i], d[i + 1], d[i + 2]); if (!k) continue; const q = n[k] ||= [0, 0, 0, 0]; q[0]++; q[1] += d[i]; q[2] += d[i + 1]; q[3] += d[i + 2]; }
    const best = Object.entries(n).sort((a, b) => b[1][0] - a[1][0])[0], mine = this.cur && n[this.cur]; const q = mine && mine[0] > 576 * .36 ? [this.cur, mine] : best && best[1][0] > 576 * .5 ? best : null; this.see = q ? { n: q[0], rgb: [q[1][1], q[1][2], q[1][3]].map(v => v / q[1][0]) } : { n: '', rgb: this.see.rgb };
  }
  /** 見つけた色を、しずくにして箱へ落とす */
  take(c, rgb, x, y) {
    const hit = c === this.cur, i = this.got.length; if (i >= 4 || this.fin) return; this.got.push({ c, rgb, x, y, i, p: 0, s: sp(.2), drop: 1 }); const g = this.got[i]; this.hold = 0; this.busyT = 2.6;
    this.co.run((function* () { this.ring.v += 6; fx('sparkle', { v: .45 }); g.s.to = 1.5; say('mitsuketa'); this.fx.confetti(x, y, 14, .8); yield .72; say('c_' + c); this.A.forEach(a => { a.hop(1); a.eyes = 'happy'; }); yield .6; const sx = g.x, sy = g.y; g.s.to = 1; yield* tween(.55, p => { g.x = lerp(sx, this.slot(i), p); g.y = lerp(sy, this.ty, p) - Math.sin(p * Math.PI) * 60; }, ease.in); g.drop = 0; fx('plop', { v: .7 }); g.s.v -= 6; note('mari', [60, 64, 67, 72][i], { v: .7 }); addColor(rgb.map(Math.round), c); yield .5; this.A.forEach(a => { a.eyes = 'open'; }); if (hit) this.step++; if (this.got.length >= 4 || this.step >= this.list.length) yield* this.finish(); else { yield () => !talkLeft(); if (app.breath(1)) return; yield () => !talkLeft(); this.seek(); } }).bind(this)());
  }
  slot(i) { return W / 2 - 123 + i * 82; }
  *finish() { if (this.fin) return; this.cur = null; this.fin = 1; this.fx.rain(24); fx('tada', { v: .5 }); this.got.forEach((g, i) => { g.s.v += 5; note('bell', [72, 76, 79, 84][i], { v: .25, t: i * .1 }); }); yield .5; say('enogu'); this.done.to = 1; yield 2.2; yield () => !talkLeft(); say(this.mode === 'cam' ? 'onaji' : 'mawari'); yield 3.4; app.breath(); }
  down(f) {
    this.idle.touch(); const inCirc = Math.hypot(f.x - this.cx, f.y - this.cy) < R0;
    if (this.mode === 'ask') { if (Math.hypot(f.x - this.cx, f.y - (this.cy - 36)) < 74) this.camera(); else if (Math.abs(f.y - (this.cy + 80)) < 28 && Math.abs(f.x - this.cx) < 110) this.useThings(); else this.poke(f); return; }
    if (this.fin && this.done.x > .5) { const y = this.py; if (Math.hypot(f.x - (W / 2 - 58), f.y - y) < 48) { fx('pop2'); app.go('paint', {}, f); } else if (Math.hypot(f.x - (W / 2 + 58), f.y - y) < 48) { fx('pop2'); this.done.to = 0; this.begin(); } else this.poke(f); return; }
    const i = this.got.findIndex(g => !g.drop && Math.hypot(f.x - this.slot(g.i), f.y - this.ty) < 34); if (i >= 0) { const g = this.got[i]; g.s.v += 7; if (!this.busyT) say('c_' + g.c); note('mari', [60, 64, 67, 72][i], { v: .6 }); return; }
    if (this.busyT > 0) return; if (this.cur && Math.abs(f.y - this.py) < 40 && Math.abs(f.x - W / 2) < 110) { say('seek_' + this.cur); this.pop.v += 4; return; }
    if (inCirc && this.mode === 'cam') { if (this.see.n) this.take(this.see.n, this.see.rgb, this.cx, this.cy); else { this.ring.v += 3; fx('pop'); } }
    if (inCirc && this.mode === 'things') { const q = [...this.things].reverse().find(q => q.on && Math.hypot(f.x - q.x, f.y - q.y) < 42); if (!q) return this.poke(f); q.j.v += 12; if (q.c === this.cur) { q.on = 0; q.back = 4; this.take(q.c, C[q.c][1], q.x, q.y); } else { say('c_' + q.c); note('mbox', 67, { v: .4 }); } }
    if (!inCirc) this.poke(f);
  }
  /** 何もない所をさわっても、波紋と音で返す。動物は、とびはねる */
  poke(f) { const a = this.A.find(a => a.hit(f.x, f.y)); if (a) { a.hop(1); a.squash(.1); note('mari', a === this.A[0] ? 60 : 67, { v: .5 }); return; } this.fx.ring(f.x, f.y, 34); note('mbox', [72, 74, 76, 79, 81, 84][Math.floor(clamp(1 - f.y / V.h, 0, .99) * 6)], { v: .3 }); }
  update(dt) {
    this.t += dt; this.co.update(dt); this.fx.update(dt); spring(this.pop, 1, 3, .4, dt); spring(this.ring, 1, 3, .3, dt); spring(this.done, this.done.to || 0, 2.6, .5, dt); this.busyT = Math.max(0, (this.busyT || 0) - dt); this.A.forEach((a, i) => { a.look = { x: this.cx, y: this.cy }; const up = this.cur ? 2.25 : .42; if (i) a.aL = up; else a.aR = -up; a.update(dt); }); for (const g of this.got) spring(g.s, g.s.to || 1, 3, .35, dt);
    if (this.mode === 'cam') { if ((this.tick = (this.tick || 0) + dt) > .09) { this.tick = 0; this.look(); } const ok = this.cur && !this.busyT && this.see.n === this.cur; this.hold = clamp(this.hold + (ok ? dt / .75 : -dt * 1.6)); if (ok && !this.was) note('mbox', 79, { v: .3 }); this.was = ok; if (this.hold >= 1) this.take(this.cur, this.see.rgb, this.cx, this.cy); }
    if (this.mode === 'things') this.things.forEach((q, i) => { if (q.back) { q.back -= dt; if (q.back <= 0) { q.back = 0; q.on = 1; } } const out = i < 8, r = out ? 101 : 37, a = out ? i / 8 * TAU + this.t * .06 : i / 3 * TAU - this.t * .09; q.x = this.cx + Math.cos(a) * r + Math.sin(this.t * .8 + q.r0) * 4; q.y = this.cy + Math.sin(a) * r + Math.sin(this.t * 1.1 + q.r0 * 2) * 5; spring(q.j, 0, 3, .2, dt); q.k = lerp(q.k ?? 0, q.on ? 1 : 0, Math.min(1, dt * 6)); });
    if (this.mode === 'ask' && !this.wait && (this.askT += dt) > 15) this.useThings();   // 子どもが印をさわっただけの時は、元にもどる
    if (this.cur && !this.busyT && this.idle.update(dt)) { this.idle.touch(); say('seek_' + this.cur); this.pop.v += 4; }
  }
  draw(g) {
    const { cx, cy } = this;
    g.save(); g.beginPath(); g.arc(cx, cy, R0 + 8, 0, TAU); g.clip(); const v = this.video;
    if (this.mode === 'cam' && v?.readyState >= 2) { const a = v.videoWidth / v.videoHeight, s = (R0 + 8) * 2, w = a > 1 ? s * a : s, h = a > 1 ? s : s / a; g.drawImage(v, cx - w / 2, cy - h / 2, w, h); }
    else { const q = g.createLinearGradient(0, cy - R0, 0, cy + R0); q.addColorStop(0, '#CFE9F1'); q.addColorStop(1, '#F3F0DC'); g.fillStyle = q; g.fillRect(cx - 170, cy - 170, 340, 340); if (this.mode === 'things') for (const q of this.things) if (q.k > .02) spr(g, q.n, q.x, q.y, q.s * q.k * (1 + Math.abs(q.j.x) * .12), Math.sin(this.t + q.r0) * .12 + q.j.x * .3); }
    g.restore();
    spr(g, 'col/frame', 0, V.h - 880 + this.dy);
    if (this.mode === 'ask') { spr(g, 'ui/btn', cx, cy - 38, 2.4 * (1 + Math.sin(this.t * 2.6) * .02)); spr(g, 'ui/i_cam', cx, cy - 38, 2.5); txt(g, 'カメラで さがす', cx, cy + 37, 15); stamp(g, 'cl_no', cx - 104, cy + 50, 210, 66, q => { card(q, cx - 91, cy + 61, 182, 38, 19, '#FFFDF6', 5); txt(q, 'カメラを つかわない', cx, cy + 80.5, 13.5, { color: '#5B4A5E' }); }); txt(g, '映像は、このiPhoneの中で色を見るだけです。', W / 2, cy + R0 + 66, 12.5, { color: '#5B4A5E' }); txt(g, '送ることも、残すこともありません。', W / 2, cy + R0 + 86, 12.5, { color: '#5B4A5E' }); }
    if (this.mode === 'cam' && !this.fin) { const r = 34 * this.ring.x, c = this.see.n; g.save(); g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,.95)'; g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 4 * V.k; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.stroke(); g.restore(); if (c) { g.save(); g.fillStyle = `rgb(${this.see.rgb.map(Math.round)})`; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.arc(cx + r * .74, cy + r * .74, 10, 0, TAU); g.fill(); g.stroke(); g.restore(); } if (this.hold > .01) { g.save(); g.lineCap = 'round'; g.lineWidth = 11; g.strokeStyle = `rgb(${C[this.cur]?.[1] || [255, 255, 255]})`; g.beginPath(); g.arc(cx, cy, R0 + 9, -TAU / 4, -TAU / 4 + TAU * this.hold); g.stroke(); g.restore(); } }
    this.A.forEach(a => a.draw(g)); spr(g, 'col/tray', W / 2, this.ty);
    if (this.cur) { const c = C[this.cur], y = this.py, s = this.pop.x, sz = 38, w = width(c[0], sz) + 86; g.save(); g.translate(W / 2, y); g.scale(s, s); g.rotate(Math.sin(this.t * 1.7) * .015); stamp(g, 'cl_' + this.cur, -w / 2 - 14, -46, w + 30, 100, q => { card(q, -w / 2, -34, w, 68, 22, '#FFFDF6', 8); ink(q, c[0], 28, 0, sz, { w: .15, color: this.cur === 'white' ? '#A89C8C' : `rgb(${c[1].map(v => Math.round(v * .9))})` }); }); blob(g, c[1].map(v => v / 255), -w / 2 + 36, 0, .9 + Math.sin(this.t * 4) * .03); g.restore(); }
    for (const q of this.got) { const x = q.drop ? q.x : this.slot(q.i), y = q.drop ? q.y : this.ty; blob(g, q.rgb.map(v => v / 255), x, y, 1.06 * q.s.x, q.i); }
    const d = this.done.x; if (d > .02) { for (const [x, n, k] of [[-58, 'i_pen', 1], [58, 'i_cam', 0]]) { spr(g, 'ui/btn', W / 2 + x, this.py, 2 * d * (1 + (k ? Math.sin(this.t * 4) * .04 : 0))); spr(g, this.mode === 'things' && !k ? 'ui/i_shapes' : 'ui/' + n, W / 2 + x, this.py, 1.9 * d); } }
    this.fx.draw(g);
  }
  leave() { this.gone = 1; this.stopCam(); document.removeEventListener('visibilitychange', this.onHide); }
}
