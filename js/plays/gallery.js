// びじゅつかん。かざった絵を見て、「これは なにかな？」と話す
import { V, W, spr, clamp, lerp, ease, rnd, sp, spring, Co, fingers } from '../stage.js';
import { Actor, castFiles } from '../actors.js';
import { fx, say, note } from '../sound.js';
import { app } from '../app.js';
import { artIds, getArt, removeArt, toUrl } from '../store.js';
import { bg, Fx, stand, frame, txt, dot } from './common.js';

export default class {
  static files() { return ['gal/wall', 'gal/frame', ...castFiles(['cat', 'elephant'])]; }
  static sounds() { return ['mbox', 'bell', 'fx_flip', 'fx_stick', 'nanikana', 'kirei', 'p_gallery']; }
  constructor(o) {
    this.free = true; this.from = o.from; this.fx = new Fx(); this.co = new Co(); this.t = 0; this.x = 0; this.vx = 0; this.list = null; this.big = null; this.z = sp(0); this.A = [new Actor('cat', { s: .4 }), new Actor('elephant', { s: .42 })];
    this.buttons = [app.button('pen', 0, () => app.go('paint', {}, { x: W - 32, y: V.top + 26 }), { hide: () => !!this.big }), app.button('close', 0, () => this.close(), { hide: () => !this.big }), app.button('share', 1, () => this.share(), { late: 1, hide: () => !this.big }), app.button('trash', 2, () => this.drop(), { hide: () => !this.big })];
    this.reload();
  }
  async reload() {
    const l = await artIds().catch(() => { this.err = 1; return []; }), old = new Map(this.list?.map(a => [a.id, a]));
    this.list = l.map(id => old.get(id) || { id, w: 345, h: 560 }); this.x = clamp(this.x, 0, this.max); this.to = clamp(this.to ?? 0, 0, this.max); this.layout();
  }
  get pages() { return Math.max(1, Math.ceil((this.list?.length || 0) / 4)); }
  get max() { return (this.pages - 1) * W; }
  /** 1枚なら大きく1つ、2枚なら横に2つ、3枚からは4つずつ */
  layout() {
    this.floor = V.h - 880 + 640; const top = V.top + 62, room = this.floor - 26 - top, n = this.list?.length || 0, few = n === 1 || n === 2;
    this.fw = n === 1 ? 210 : n === 2 ? 140 : 128; this.fs = n === 1 ? .92 : n === 2 ? .74 : .62; this.fh = few ? room - 56 : Math.min(room / 2 - 40, 196); this.gy = few ? [top + room / 2, top + room / 2] : [top + 14 + this.fh / 2, top + 14 + this.fh * 1.5 + 44];
    this.A.forEach((a, i) => stand(a, i ? W - 78 : 84, V.h - 70 - V.bot * .4));
  }
  /** 見えるページの絵だけを読む。遠いページの分は手放す */
  im(a) {
    if (!a.im && !a.wait) { a.wait = 1; getArt(a.id).then(r => { if (!r) throw 0; Object.assign(a, r); const q = a.im = new Image(), u = toUrl(a); q.onload = q.onerror = () => { a.ok = 1; URL.revokeObjectURL(u); }; q.src = u; }).catch(() => { a.ok = 1; }).finally(() => { a.wait = a.ok && !a.im; }); }
    return a.im?.complete && a.im.naturalWidth ? a.im : null;
  }
  drain(a) { if (a.im) { a.im.src = ''; a.im = a.data = null; a.ok = 0; } }
  at(i) { const p = Math.floor(i / 4), k = i % 4; return [p * W + W / 2 + ([0, 0, 97][this.list.length] ?? 88) * (k % 2 ? 1 : -1) - this.x, this.gy[k >> 1]]; }
  size(a, h) { const r = a.w / a.h, w = Math.min(h * r, this.fw); return [w, w / r]; }
  down(f) { f.d.x = this.x; this.drag = f; this.vx = 0; }
  move(f) { if (this.big || this.drag !== f) return; this.x = clamp(f.d.x - (f.x - f.sx), -40, this.max + 40); this.vx = -(f.x - f.px) * 20; }
  up(f) {
    if (this.drag === f) this.drag = null; if (this.big) { if (f.tap) { const [, , w, h] = this.B; if (Math.abs(f.x - W / 2) > w / 2 + 24 || Math.abs(f.y - this.B[1]) > h / 2 + 24) this.close(); else { say('nanikana'); this.z.v += 1.2; } } return; }
    if (!f.tap) { const p = clamp(Math.round(f.d.x / W + (Math.abs(f.x - f.sx) > 44 ? -Math.sign(f.x - f.sx) : 0)), 0, this.pages - 1); this.to = p * W; if (this.to !== f.d.x) fx('flip', { v: .4 }); return; }
    if (this.list && !this.list.length) { if (f.y < this.floor) app.go('paint', {}, f); return; }
    const i = this.list?.findIndex((a, i) => { const [x, y] = this.at(i), [w, h] = this.size(a, this.fh); return Math.abs(f.x - x) < w / 2 + 16 && Math.abs(f.y - y) < h / 2 + 16; }) ?? -1; if (i >= 0) { this.big = { a: this.list[i], i }; this.z.to = 1; fx('stick', { v: .5 }); this.A.forEach(a => a.hop(.7)); this.co.run((function* () { yield .7; if (this.big) say('nanikana'); }).bind(this)()); return; }
    const a = this.A.find(a => a.hit(f.x, f.y)); if (a) { a.hop(1); say('kirei'); }
  }
  close() { this.z.to = 0; const b = this.big; fx('pop', { v: .4 }); this.co.run((function* () { yield () => this.z.x < .03 && this.z.to === 0; if (this.big === b) this.big = null; }).bind(this)()); }
  async share() { const a = this.big?.a; if (!a) return; const f = new File([a.data], `otoiro-${a.id}.jpg`, { type: a.type }); try { if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] }); else { const u = toUrl(a), k = document.createElement('a'); k.href = u; k.download = f.name; k.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); } } catch (e) { if (e.name !== 'AbortError') (await import('../ui.js')).toast('共有できませんでした'); } }
  async drop() { const b = this.big; if (!b) return; const { ask } = await import('../ui.js'); if (!await ask('この絵を消しますか？', '消すと、元にもどせません。', '長押しで消す', 'やめる', .9)) return; await removeArt(b.a.id); this.big = null; this.z.x = this.z.to = 0; fx('swishD', { v: .4 }); this.reload(); }
  update(dt) {
    this.t += dt; this.co.update(dt); this.fx.update(dt); spring(this.z, this.z.to || 0, 2.6, .72, dt); if (!this.drag) this.x += ((this.to ?? clamp(Math.round(this.x / W), 0, this.pages - 1) * W) - this.x) * Math.min(1, dt * 9);
    this.A.forEach((a, i) => { a.look = this.big ? { x: W / 2, y: V.h * .4 } : { x: W / 2 + Math.sin(this.t * .4 + i * 2) * 150, y: V.h * .3 }; a.eyes = this.big && this.z.to ? 'happy' : 'open'; a.update(dt); });
  }
  draw(g) {
    const off = ((this.x % W) + W) % W; g.save(); g.translate(-off, 0); bg(g, 'gal/wall'); if (off > .5) { g.translate(W, 0); bg(g, 'gal/wall'); } g.restore();
    const L = this.list || [], pg = this.x / W;
    L.forEach((a, i) => { const d = Math.abs(Math.floor(i / 4) - pg); if (d < 1.4) this.im(a); else if (d > 1.9 && this.big?.i !== i) this.drain(a); });
    L.forEach((a, i) => { const [x, y] = this.at(i); if (x < -120 || x > W + 120 || this.big?.i === i || !a.ok) return; const [w, h] = this.size(a, this.fh), im = this.im(a); g.save(); g.fillStyle = '#FFFEFA'; g.fillRect(x - w / 2 - 1, y - h / 2 - 1, w + 2, h + 2); if (im) { g.globalAlpha = im.a = Math.min(1, (im.a || 0) + .09); g.drawImage(im, x - w / 2, y - h / 2, w, h); g.globalAlpha = 1; } frame(g, x, y, w, h, this.fs); g.restore(); });
    if (this.list && !L.length) { const y = (this.gy[0] + this.gy[1]) / 2; frame(g, W / 2, y, 150, 200, .9); txt(g, this.err ? '絵を 読みこめません' : 'まだ 絵がありません', W / 2, y - 12, 14.5); txt(g, this.err ? 'アプリを閉じて、開き直してください' : 'さわると、えのぐへ', W / 2, y + 14, this.err ? 9.5 : 12.5, { color: '#7A6672' }); }
    if (this.pages > 14) txt(g, `${clamp(Math.round(pg), 0, this.pages - 1) + 1} / ${this.pages}`, W / 2, this.floor - 14, 14);
    else if (this.pages > 1) for (let i = 0; i < this.pages; i++) { const on = Math.round(this.x / W) === i; dot(g, W / 2 + (i - (this.pages - 1) / 2) * 17, this.floor - 14, on ? 5 : 4, on ? '#D8453A' : '#FFFDF6'); }
    this.A.forEach(a => a.draw(g));
    const b = this.big; if (b) { const z = this.z.x, [x0, y0] = this.at(b.i), [w0, h0] = this.size(b.a, this.fh), r = b.a.w / b.a.h, H = Math.min((V.h - V.top - V.bot) - 150, 292 / r), w1 = H * r, y1 = V.top + 62 + (V.h - V.top - V.bot - 86) / 2, im = this.im(b.a); g.fillStyle = `rgba(48,28,40,${clamp(z) * .62})`; g.fillRect(0, 0, W, V.h); const w = lerp(w0, w1, z), h = w / r, x = lerp(x0, W / 2, z), y = lerp(y0, y1, z), s = lerp(this.fs, 1, z); this.B = [x, y1, w1, H]; if (im) g.drawImage(im, x - w / 2, y - h / 2, w, h); g.save(); g.translate(x, y); g.scale(w / w1, w / w1); frame(g, 0, 0, w1, H, 1); g.restore(); }
    this.fx.draw(g);
  }
}
