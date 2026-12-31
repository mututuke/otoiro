// おとのえのぐ。5色の絵の具が、本物のように混ざる。色で楽器が、高さで音の高さが変わる
import { V, W, spr, canvas, clamp, lerp, ease, rnd, sp, spring, Co, tween, TAU, fingers } from '../stage.js';
import { fx, say, note, hold } from '../sound.js';
import { app } from '../app.js';
import { addArt, getArt, found, draft, undraft } from '../store.js';
import { bg, Fx, Idle, PENTA, blob, frame } from './common.js';
import { grain } from '../text.js';
import { Paint, PURE, toRGB, fromRGB } from '../paintgl.js';

// 描きかけの絵 [名前, 横, 縦（紙の中の割合）, 大きさ]。1〜2歳は、白い紙より、描きかけに足す方が描きやすい（Yamagata 2001）
const ST = [['hari', .47, .60, 1.12], ['kumo', .5, .22, 1.12], ['ki', .5, .56, 1.16], ['sakana', .5, .5, 1.12], ['keki', .5, .64, 1.02], ['hi', .5, .4, 1.1], null];
const COLOR = ['red', 'yellow', 'blue', 'white', 'black'];
// 絵の具ごとの楽器。混ざると、音も混ざる
const TONE = [['horn', -12], ['brass', 0], ['cello', -12], ['flute', 0], ['pad', -12]];
const MIN = 22;   // これより少ない絵は、残さない
let turn = 0;
const mixName = ([r, y, b, w, k]) => {
  const p = r + y + b; if (k > .16) return ''; if (p < .14) return ''; const R = r / p, Y = y / p, B = b / p, wh = w / (p + w);
  if (wh > .3 && wh < .8) return R > .8 ? 'pink' : B > .8 ? 'sky' : ''; if (wh >= .3) return '';
  if (R > .2 && Y > .2 && B > .2) return 'brown'; if (R > .28 && Y > .28 && B < .1) return 'orange'; if (Y > .28 && B > .28 && R < .1) return 'green'; if (R > .28 && B > .28 && Y < .1) return 'purple'; return '';
};
export default class {
  static files() { return ['pnt/bg', 'pnt/blob', 'pnt/tray', 'pnt/cup', 'pnt/pad', 'pnt/paper', 'gal/frame', 'pnd/hand1', ...ST.filter(Boolean).map(s => 'pnt/st_' + s[0])]; }
  static sounds() { return ['mbox', 'mari', 'bell', ...TONE.map(t => t[0]), 'fx_brush', 'fx_splash', 'fx_plop', 'fx_sparkle', 'fx_tada', 'nutte', 'ippai', 'kaku', 'ensou', 'kazatta', ...ST.filter(Boolean).map(s => 'st_' + s[0]), ...['orange', 'green', 'purple', 'pink', 'sky', 'brown'].map(c => 'mix_' + c)]; }
  constructor(o) {
    this.fx = new Fx(); this.co = new Co(); this.idle = new Idle(6); this.t = 0; this.last = 0; this.sheets = 0; this.said = {}; this.talk = -9; this.peek = sp(0); this.lift = sp(0); this.slide = sp(0); this.fly = null; this.play = null; this.rev = 0; this.kept = 0; this.padT = this.okT = this.wetT = -9; this.dry = null;
    this.F = found.slice(0, 4).map(c => ({ rgb: c.rgb.map(v => v / 255), pure: fromRGB(c.rgb.map(v => v / 255)) }));
    this.items = [{ k: 'cup' }, ...COLOR.map(c => ({ k: 'c', c, pure: PURE[c], rgb: toRGB(PURE[c]) })), { k: 'pad' }].map((q, i) => ({ ...q, i, s: sp(1) })); this.extra = this.F.map((q, i) => ({ k: 'c', ...q, i, s: sp(1) }));
    this.sel = this.items[1 + turn % 3]; this.place(); this.paint = new Paint(this.P.w, this.P.h, clamp(V.k, 2, 2.6)); this.fresh(o.st ? +o.st : turn % ST.length); turn++;
    // まだ何も描いていない時は「びじゅつかん」、描いたら「かざる」と「えんそう」
    this.buttons = [app.button('gallery', 0, () => { if (!this.fly) app.go('gallery', { from: 'paint' }); }, { hide: () => this.drawn }), app.button('check', 0, () => this.ok(), { hide: () => !this.drawn, say: 'もういちどで かざる' }), app.button('song', 1, () => this.perform(), { hide: () => !this.drawn })];
    this.onHide = () => { if (document.hidden) { this.keep(null, 1); this.snap(); } }; document.addEventListener('visibilitychange', this.onHide); addEventListener('pagehide', this.onHide);
    this.co.run((function* () { yield .8; say(this.st ? 'st_' + this.st[0] : 'kaku'); this.talk = this.t; }).bind(this)());
  }
  get drawn() { return this.paint.amount > MIN; }
  get busy() { return this.t - this.last < 6; }
  place() { const top = V.top + 52, bot = V.h - 96 - V.bot * .4 - (this.F.length ? 40 : 0); const h = this.P?.h || clamp(bot - top, 420, 610); this.P = { x: 24, y: this.P ? clamp((top + bot - h) / 2, V.top + 46, 999) : top, w: 345, h }; this.ty = V.h - 46 - V.bot * .4; }
  layout() { this.place(); this.paper = null; }
  // ---- 紙
  fresh(i) { this.st = ST[i % ST.length]; this.sti = i; this.id = 0; this.paper = null; this.dry = this.copy = null; this.praised = 0; this.said = {}; this.paint.clear(); this.kept = this.rev; }
  /** 紙と描きかけの絵 */
  under(k) {
    const { w, h } = this.P, c = canvas(w * k, h * k), g = c.getContext('2d'); g.scale(k, k); g.imageSmoothingQuality = 'high'; spr(g, 'pnt/paper');
    if (this.st) spr(g, 'pnt/st_' + this.st[0], w * this.st[1], h * this.st[2], this.st[3] * Math.min(1, h / 520)); return c;
  }
  compose(k = 2) { const { w, h } = this.P, c = this.under(k), g = c.getContext('2d'); if (this.dry) g.drawImage(this.dry, 0, 0, w, h); g.drawImage(this.paint.render(), 0, 0, w, h); return c; }
  /** 作品を残す。同じ紙は、同じ1枚を上書きする */
  keep(c, now) {
    const r = this.rev, again = this.putting === r; if (!this.drawn || this.kept === r || (again && !now)) return;
    c ||= this.compose(); this.id ||= Date.now(); const id = this.id, q = { id, st: this.st?.[0] || '' }; if (now) draft(c, q); if (again) return; this.putting = r;
    addArt(c, q).then(() => { if (this.kept < r) this.kept = r; if (this.kept === this.rev || this.id !== id) undraft(id); }, e => { this.retry = this.t + 10; console.warn('save', e); if (!this.told) { this.told = 1; import('../ui.js').then(m => m.toast('絵を保存できませんでした')); } }).finally(() => { if (this.putting === r) this.putting = -1; });
  }
  /** 絵の具の画面が捨てられた時は、写しから、写しも消えていれば、残してある作品から戻す */
  async restore() {
    const c = this.copy, id = this.id, n = this.sti; this.copy = null;
    if (c) { const q = canvas(24, 24).getContext('2d'); q.drawImage(c, 0, 0, 24, 24); if (q.getImageData(0, 0, 24, 24).data.some(v => v)) { this.dry = c; return; } }
    this.id = 0; const a = id && await getArt(id).catch(() => null); if (!a || this.sti !== n) return; this.dry = await createImageBitmap(new Blob([a.data], { type: a.type })); this.id = id;
  }
  /** アプリが裏に回ると、絵の具の画面が捨てられることがあるので、写しを取っておく */
  snap() { if (this.paint.amount < 1) return; const c = canvas(this.paint.cv.width, this.paint.cv.height), g = c.getContext('2d'); if (this.dry) g.drawImage(this.dry, 0, 0, c.width, c.height); g.drawImage(this.paint.render(), 0, 0); this.copy = c; }
  /** 1回目は、紙がうくだけ。続けてもう1回で、かざる（描いている途中に、あたってしまうため） */
  ok() { if (this.fly || !this.drawn) return; if (this.t - this.okT < 2.6) { this.okT = -9; return this.hang(); } this.okT = this.t; this.buttons[1].tip = 2.4; this.lift.v = 5; fx('flip', { v: .4 }); }
  hang() {
    if (this.fly || !this.drawn) return; const c = this.compose(); this.told = 0; this.keep(c); this.fly = { c, y: this.P.y + this.P.h / 2, s: 1.28, a: 0, p: 0 }; this.play = null; this.stopAll(); this.fresh(++this.sti); this.slide.x = 1; this.slide.hold = 1; fx('swishD', { v: .5 });
    this.co.run((function* () {
      const f = this.fly; yield* tween(.32, p => { f.s = lerp(1.28, 1, p); f.a = Math.min(1, p * 2); }, ease.in); fx('stick', { v: .9 }); fx('tada', { v: .4, t: .05 }); this.fx.confetti(W / 2, f.y - 60, 26, 1.2); yield .25; say('kazatta'); yield 1.5;
      this.slide.hold = 0; fx('swishU', { v: .5 }); yield* tween(.7, p => { f.p = p; }, ease.io); this.fly = null; const b = this.buttons[0]; b.sp.v += 7; note('bell', 84, { v: .3 }); note('bell', 91, { v: .25, t: .09 }); yield .3; if (app.breath()) return; yield .4; say(this.st ? 'st_' + this.st[0] : 'kaku'); this.talk = this.t; this.idle.touch();
    }).bind(this)());
  }
  turnPage() {
    if (this.fly) return; if (this.drawn && this.t - this.padT > 2.2) { this.padT = this.t; this.peek.v = 8; fx('flip', { v: .5 }); return; }   // 1回目は、めくりかけるだけ
    const had = this.paint.amount > 1; this.padT = -9; if (had) { const c = this.compose(); this.keep(c); this.fly = { c, y: this.P.y + this.P.h / 2, s: 1, a: 0, p: 0, plain: 1 }; } this.play = null; this.stopAll(); this.fresh(++this.sti); this.slide.x = 1; this.slide.hold = 0; fx('flip'); fx('swishU', { v: .4 });
    this.co.run((function* () { const f = this.fly; if (f) { yield* tween(.55, p => { f.p = p; }, ease.io); this.fly = null; } yield .3; if (app.breath()) return; say(this.st ? 'st_' + this.st[0] : 'kaku'); this.talk = this.t; this.idle.touch(); }).bind(this)());
  }
  // ---- 指
  inside(f, m = 0) { const { x, y, w, h } = this.P; return f.x > x - m && f.x < x + w + m && f.y > y - m && f.y < y + h + m; }
  down(f) {
    this.idle.touch(); this.last = this.t;
    const q = [...this.extra, ...this.items].find(q => Math.hypot(f.x - q.x, f.y - q.y) < (q.x2 || 27) || (q.k === 'c' && !this.extra.includes(q) && Math.abs(f.x - q.x) < 26 && Math.abs(f.y - q.y) < 36));
    if (q) { q.s.v += 5; f.d.no = 1; if (q.k === 'pad') return this.turnPage(); this.sel = q; if (q.k === 'cup') { fx('splash', { v: .5 }); this.fx.ring(q.x, q.y, 34, '#DDF3FA'); } else { fx('plop', { v: .6 }); const [inst, d] = this.tone(q.pure); note(inst, 72 + d, { v: .6, dur: .45 }); } return; }
    if (!this.inside(f, 18) || this.fly && !this.fly.p || Math.abs(this.slide.x) > .3) { f.d.no = 1; return; }
    const w = this.sel.k === 'cup'; f.d.b = { c: w ? [0, 0, 0, 0, 0] : [...this.sel.pure], pure: w ? [0, 0, 0, 0, 0] : this.sel.pure, seed: rnd(99), water: w }; f.d.ang = rnd(TAU); f.d.r = 19; f.d.sp = 0; f.d.v = {}; f.d.i = -1; f.d.len = 0;
    for (let i = 0; i < (w ? 1 : 3); i++) { this.dab(f, f.x + rnd(-1.5, 1.5), f.y + rnd(-1.5, 1.5)); f.d.ang += 1.1; } if (w) fx('splash', { v: .3, rate: rnd(1, 1.2) }); else { fx('plop', { v: .35, rate: rnd(.9, 1.15) }); const m = this.pitch(f); note('mbox', m, { v: .5 }); }
  }
  tone(p) { return TONE[p.indexOf(Math.max(...p))]; }
  pitch(f) { return PENTA[clamp(Math.round((1 - (f.y - this.P.y) / this.P.h) * 10), 0, 10)]; }
  /** しぶき。ぬれた絵の具の上に落ちると、びょうを打ったように見えるので、白い所だけ */
  fleck(f, x, y, r) { if (this.paint.under(x - this.P.x, y - this.P.y, 13)[1] > .02) return; const q = f.d.r; f.d.r = r; this.dab(f, x, y); f.d.r = q; }
  /** 水でぬった跡。白い紙でも、少しの間うすく残って、かわく */
  damp(dt) { const q = this.wq; if (!q || this.t - this.wetT > 4) return; q.globalCompositeOperation = 'destination-out'; q.fillStyle = `rgba(0,0,0,${Math.min(1, dt * 1.5)})`; q.fillRect(0, 0, this.wet.width, this.wet.height); q.globalCompositeOperation = 'source-over'; if (this.t - this.wetT > 3.6) q.clearRect(0, 0, this.wet.width, this.wet.height); }
  soak(x, y, r) { const { w, h } = this.P; if (!this.wet) { this.wet = canvas(w / 2, h / 2); this.wq = this.wet.getContext('2d'); } const q = this.wq; this.wetT = this.t; q.globalCompositeOperation = 'source-over'; q.fillStyle = '#5B7488'; q.beginPath(); q.arc(x / 2, y / 2, r / 2, 0, TAU); q.fill(); }
  dab(f, x, y) { if (f.d.b.water) this.soak(x - this.P.x, y - this.P.y, f.d.r * 1.02); this.paint.stamp(f.d.b, x - this.P.x, y - this.P.y, f.d.r, f.d.ang); this.rev++; }
  move(f) {
    if (!f.d.b || f.d.no) return; this.idle.touch(); this.last = this.t; const dx = f.x - f.px, dy = f.y - f.py, L = Math.hypot(dx, dy); if (L < .4) return;
    const a = Math.atan2(dy, dx), d = f.d; let q = a - d.ang; q = Math.atan2(Math.sin(q), Math.cos(q)); if (Math.abs(q) > 1.57) q -= Math.sign(q) * Math.PI; const n = Math.max(1, Math.ceil(L / (d.r * .2)));
    for (let i = 1; i <= n; i++) { d.ang += q * Math.min(1, L / 26) / n; this.dab(f, f.px + dx * i / n, f.py + dy * i / n); }
    d.len += L; d.sum = (d.sum || 0) + L; if (d.len > 58) { d.len = 0; fx(d.b.water ? 'plop' : 'brush', { v: d.b.water ? .16 : .13, rate: rnd(.85, 1.25) }); }
    if (!d.b.water && L > 13 && Math.random() < .22) this.fleck(f, f.x + rnd(-36, 36), f.y + rnd(-36, 36), rnd(2.2, 4.8));
  }
  /** 混ざって新しい色ができたら、名前を言う。1枚の紙で、色ごとに1回だけ */
  mixed(f, dt) {
    const u = this.paint.under(f.x - this.P.x, f.y - this.P.y, 16), x = mixName(f.d.b.c) || (u[0] && u[1] > .5 ? mixName(u[0]) : ''); if (!x || this.said[x] === 1) return;
    this.said[x] = (this.said[x] || 0) + dt * .9; if (this.said[x] < .16 || this.t - this.talk < 2.4) { this.said[x] = Math.min(this.said[x], .9); return; }
    this.said[x] = 1; this.talk = this.t; say('mix_' + x); fx('sparkle', { v: .4 }); this.fx.ring(f.x, f.y, 70, `rgb(${toRGB(f.d.b.c).map(v => v * 255)})`, { w: 8 });
  }
  up(f) { if (f.d.b) { for (const k in f.d.v) f.d.v[k].stop(.3); if (f.tap && !f.d.b.water) for (let i = 0; i < 6; i++) { const a = rnd(TAU); this.fleck(f, f.x + Math.cos(a) * rnd(28, 42), f.y + Math.sin(a) * rnd(28, 42), rnd(1.8, 5)); } f.d.b = null; } }
  stopAll() { for (const f of fingers.values()) { this.up(f); f.d.no = 1; } }
  // ---- えんそう。左から右へ、絵を楽譜として読む
  perform() { if (this.play || this.fly) return; this.play = { p: -.16, c: -1, on: {} }; say('ensou'); }
  column(c, n) {
    const { G, gw, gh, cell } = this.paint, x0 = Math.floor(c / n * gw), x1 = Math.max(x0 + 1, Math.floor((c + 1) / n * gw)), R = []; for (let r = 0; r <= 10; r++) { const yc = (1 - r / 10) * (gh - 1), y0 = Math.max(0, Math.round(yc - gh / 26)), y1 = Math.min(gh, Math.round(yc + gh / 26) + 1); let cov = 0, k = 0; const s = [0, 0, 0, 0, 0]; for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) { const o = (j * gw + i) * 6; cov += G[o + 5]; k++; for (let q = 0; q < 5; q++) s[q] += G[o + q]; } cov /= k; if (cov > .3) { const d = s.indexOf(Math.max(...s)), t = s.reduce((a, b) => a + b); R.push({ r, cov, d, c: s.map(v => v / t), y: yc * cell }); } } return R;
  }
  sweep(dt) {
    const P = this.play, N = 26; if (!P) return; P.p += dt / 9; const c = Math.floor(P.p * N); if (P.p >= 1.1) { this.play = null; this.fx.confetti(W / 2, this.P.y + this.P.h * .4, 16); return; } if (c === P.c || c < 0 || c >= N) return; P.c = c;
    const rows = this.column(c, N), on = {}; let k = 0; for (const q of rows.sort((a, b) => b.cov - a.cov)) { const id = q.r + '-' + q.d, held = (P.on[id] || 0) + 1; on[id] = held; if (held % 4 !== 1 || k > 2) continue; k++; const [inst, d] = TONE[q.d], m = PENTA[q.r]; note(inst, m + d, { v: .62, dur: .62 }); note('mbox', m, { v: .24 }); const x = this.P.x + (c + .5) / N * this.P.w, y = this.P.y + q.y; this.fx.ring(x, y, 34, `rgb(${toRGB(q.c).map(v => v * 255)})`, { life: .8, w: 6 }); this.fx.add({ x, y, life: 1.5, r: rnd(-.3, .3), step: (p, d) => { p.y -= 46 * d; p.x += Math.sin(p.t * 5) * 22 * d; }, draw: (g, p, z) => spr(g, 'ui/i_song', p.x, p.y, .95 * clamp(p.t * 7), p.r, 1, 1, clamp((1 - z) * 3)), k: 'f' }); } P.on = on;
  }
  update(dt) {
    this.t += dt; this.co.update(dt); this.fx.update(dt); this.sweep(dt); spring(this.peek, 0, 1.1, .35, dt); spring(this.lift, 0, 1, .4, dt); this.buttons[1].active = this.t - this.okT < 2.6; this.damp(dt); if (!this.slide.hold) spring(this.slide, 0, 1.7, .8, dt); [...this.items, ...this.extra].forEach(q => spring(q.s, q === this.sel ? 1.16 : 1, 4, .35, dt));
    let n = 0; for (const f of fingers.values()) { const d = f.d; if (!d.b) continue; const s = Math.hypot(f.x - (d.lx ?? f.x), f.y - (d.ly ?? f.y)) / Math.max(dt, .001); d.lx = f.x; d.ly = f.y; d.sp += (s - d.sp) * Math.min(1, dt * (s > d.sp ? 16 : 7)); d.r += (lerp(22, 14.5, clamp(d.sp / 1100)) - d.r) * Math.min(1, dt * 8);
      if (d.b.water || n++ > 1) continue; const vol = Math.pow(clamp(d.sp / 460), .6), m = this.pitch(f), t = d.b.c.reduce((a, b) => a + b, 0) || 1; if (d.i >= 0 && m !== d.i) note('mbox', m, { v: .2 }); d.i = m;
      d.b.c.forEach((c, i) => { const q = c / t, on = q > .2, h = d.v[i]; if (on && !h && vol > .05) d.v[i] = hold(TONE[i][0], m + TONE[i][1], .001); if (d.v[i]) { d.v[i].pitch(m + TONE[i][1], .03); d.v[i].vol(on ? Math.sqrt(q) * vol * .8 : 0, .06); } });
      this.mixed(f, dt); }
    if (!this.praised && this.paint.amount > 190 && ![...fingers.values()].some(f => f.d.b) && this.t - this.last > 1.6 && this.t - this.talk > 5) { this.praised = 1; this.talk = this.t; say('ippai'); }
    if (!this.fly && ![...fingers.values()].some(f => f.d.b)) { const q = this.t - this.last; if (q > .5 && this.shot !== this.rev) { this.shot = this.rev; this.snap(); } if (q > 1.6 && this.rev !== this.kept && this.t > (this.retry || 0)) this.keep(); }   // 急にアプリを閉じられても残るように
    if (this.paint.lost !== this.gone) { this.gone = this.paint.lost; if (this.gone) this.restore(); }
    if (this.paint.amount < 1 && this.idle.update(dt) && this.idle.t > 6 && this.t - this.talk > 9) { this.talk = this.t; say('nutte'); }
  }
  draw(g) {
    bg(g, 'pnt/bg'); const { x, y, w, h } = this.P; this.paper ||= this.under(V.k); const sl = this.slide.x;
    g.save(); g.translate(x + w / 2 + sl * (W + 40), y + h / 2); g.rotate(sl * .12 - .004); const li = Math.max(0, this.lift.x); g.scale(1 + li * .035, 1 + li * .035); if (!this.shade) { const c = this.shade = canvas(w / 2 + 40, h / 2 + 40), q = c.getContext('2d'); q.shadowColor = 'rgba(60,30,30,.42)'; q.shadowBlur = 6; q.shadowOffsetX = 1.5; q.shadowOffsetY = 3; q.fillStyle = '#FFFEFA'; q.fillRect(20, 20, w / 2, h / 2); } g.drawImage(this.shade, -w / 2 - 40 + li * 6, -h / 2 - 40 + li * 14, this.shade.width * 2, this.shade.height * 2); g.drawImage(this.paper, -w / 2, -h / 2, w, h); if (this.t - this.wetT < 3.6) { g.globalAlpha = .2; g.drawImage(this.wet, -w / 2, -h / 2, w, h); g.globalAlpha = 1; } if (this.dry) g.drawImage(this.dry, -w / 2, -h / 2, w, h); if (this.paint.amount > 0) g.drawImage(this.paint.render(), -w / 2, -h / 2, w, h);
    const pk = Math.max(0, this.peek.x); if (pk > .01) this.curl(g, w, h, pk * 124);
    if (this.play && this.play.p > -.05) { const q = clamp(this.play.p) * w - w / 2, a = clamp((this.play.p + .05) * 12) * clamp((1.08 - this.play.p) * 12); g.globalAlpha = a; this.vellum(g, clamp(q, 9 - w / 2, w / 2 - 9), h); g.globalAlpha = 1; }
    g.restore();
    // パレット
    spr(g, 'pnt/tray', W / 2, this.ty); this.items.forEach(q => { q.x = W / 2 + (q.i - 3) * 51.5; q.y = this.ty - 1; const on = q === this.sel, s = q.s.x; if (on) this.mark(g, q.x, q.y, 25 * s); if (q.k === 'cup') spr(g, 'pnt/cup', q.x, q.y, .82 * s); else if (q.k === 'pad') spr(g, 'pnt/pad', q.x, q.y - 3, .86 * s, .06 + pk * .12); else blob(g, q.rgb, q.x, q.y, .8 * s, q.i); });
    this.extra.forEach(q => { q.x = W / 2 + (q.i - (this.extra.length - 1) / 2) * 50; q.y = this.ty - 54; q.x2 = 22; spr(g, 'ui/btn', q.x, q.y, .84 * q.s.x); if (q === this.sel) this.mark(g, q.x, q.y, 21 * q.s.x); blob(g, q.rgb, q.x, q.y, .56 * q.s.x, q.i * 2); });
    if (this.paint.amount < 1 && this.idle.t > 2.6 && Math.abs(sl) < .02) { const u = (this.idle.t - 2.6) % 2.6, p = clamp(u / 1.7), e = ease.sine(p), hx = lerp(W * .3, W * .7, e), hy = y + h * .74 + Math.sin(e * Math.PI * 2) * 26, a = clamp(u * 6) * clamp((2.3 - u) * 4); spr(g, 'pnd/hand1', hx + 15, hy + 37, .7, .1, 1, 1, a); }
    this.fx.draw(g);
    const f = this.fly; if (f) { const b = this.buttons[0], q = f.p, s = f.s * lerp(1, .07, q), cx = lerp(W / 2, b.x, q), cy = lerp(f.y, b.y, q) - Math.sin(q * Math.PI) * 30; g.save(); g.translate(cx, cy); g.rotate(q * .3); g.scale(s, s); if (f.plain) { g.shadowColor = 'rgba(60,30,30,.4)'; g.shadowBlur = 12 * V.k; g.shadowOffsetY = 6 * V.k; } g.drawImage(f.c, -w / 2, -h / 2, w, h); g.shadowColor = 'transparent'; if (!f.plain) { g.globalAlpha = f.a; frame(g, 0, 0, w - 4, h - 4, 1); } g.restore(); }
  }
  /** えんそうの時に、左から右へ動く、うすい紙の帯 */
  vellum(g, x, h) {
    const s = g.createLinearGradient(x + 8, 0, x + 17, 0); s.addColorStop(0, 'rgba(60,30,30,.26)'); s.addColorStop(1, 'rgba(60,30,30,0)'); g.fillStyle = s; g.fillRect(x + 8, 2 - h / 2, 9, h - 2);
    g.fillStyle = 'rgba(255,226,128,.6)'; g.fillRect(x - 8, -h / 2, 16, h); g.fillStyle = grain(g); g.fillRect(x - 8, -h / 2, 16, h); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(x - 8, -h / 2, 1.2, h); g.fillStyle = 'rgba(190,130,40,.4)'; g.fillRect(x + 7.2, -h / 2, .8, h);
  }
  mark(g, x, y, r) { g.save(); g.shadowColor = 'rgba(60,30,30,.35)'; g.shadowBlur = 5 * V.k; g.shadowOffsetY = 2 * V.k; g.fillStyle = '#FFFDF6'; g.beginPath(); g.arc(x, y, r + 1.5, 0, TAU); g.fill(); g.restore(); }
  /** 紙の右下のめくれ */
  curl(g, w, h, r) { g.save(); g.translate(w / 2, h / 2); g.fillStyle = '#E0BE88'; g.beginPath(); g.moveTo(1, 1); g.lineTo(-r, 1); g.lineTo(1, -r); g.fill(); g.shadowColor = 'rgba(60,30,30,.4)'; g.shadowBlur = 8 * V.k; g.shadowOffsetX = -2 * V.k; const q = g.createLinearGradient(-r, -r, -r * .4, -r * .4); q.addColorStop(0, '#FFFDF6'); q.addColorStop(1, '#E4DACA'); g.fillStyle = q; g.beginPath(); g.moveTo(-r, 1); g.quadraticCurveTo(-r * 1.02, -r * .8, -r * .92, -r * .92); g.quadraticCurveTo(-r * .8, -r * 1.02, 1, -r); g.closePath(); g.fill(); g.restore(); }
  leave() { this.stopAll(); this.keep(); document.removeEventListener('visibilitychange', this.onHide); removeEventListener('pagehide', this.onHide); setTimeout(() => this.paint.free(), 1500); }
}
