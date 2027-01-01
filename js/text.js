// ひらがな・カタカナ・数字を、書き順データから「紙の文字」として描く（端末のフォントに頼らない）
import { KANA, FAT } from './kana.js';
import { canvas, V, shelf } from './stage.js';

const DAKU = 'がぎぐげござじずぜぞだぢづでどばびぶべぼガギグゲゴザジズゼゾダヂヅデドバビブベボヴ', SEI = 'かきくけこさしすせそたちつてとはひふへほカキクケコサシスセソタチツテトハヒフヘホウ';
const HAN = 'ぱぴぷぺぽパピプペポ', HAS = 'はひふへほハヒフヘホ', SMALL = 'ぁぃぅぇぉっゃゅょァィゥェォッャュョ', BIG = 'あいうえおつやゆよアイウエオツヤユヨ';
const memo = new Map();
// 点々と丸は細くする。同じ太さだと、つぶれて1つに見える
const thin = (s, k) => Object.assign(s, { k });
// 点々や丸が、もとの字にくっつく字の置き方：[横の縮め, 縦の縮め, 下げる量, 点々の場所]。tools/art_moji5.py と同じ
const POS = { で: [.92, .95, 3, [[[64, 40], [70, 52]], [[78, 34], [84, 46]]]], ぼ: [.84, .9, 12], ぽ: [.84, .9, 12] };
/** 1画ずつの点の列（100×100 の枠）。x+10000 の点は角 */
export function strokes(ch) {
  if (memo.has(ch)) return memo.get(ch);
  let i, out;
  const [sx, sy, dy, dots] = POS[ch] || [.88, .91, 9], deco = (base, extra) => [...strokes(base).map(s => s.map(([x, y]) => [x * sx, y * sy + dy])), ...(dots ? dots.map(q => thin(q.map(p => [...p]), .74)) : extra)];
  if ((i = DAKU.indexOf(ch)) >= 0) out = deco(SEI[i], [thin([[77, 5], [83, 17]], .74), thin([[93, -1], [99, 11]], .74)]);
  else if ((i = HAN.indexOf(ch)) >= 0) out = deco(HAS[i], [thin(Array.from({ length: 21 }, (_, k) => [89 + Math.sin(k / 20 * 6.283) * 10, 8 - Math.cos(k / 20 * 6.283) * 10]), .64)]);
  else if ((i = SMALL.indexOf(ch)) >= 0) out = strokes(BIG[i]).map(s => s.map(([x, y]) => [x * .64 + 12, y * .64 + 34]));
  else if (KANA[ch]) out = KANA[ch].map(s => { const p = []; for (let i = 0; i < s.length; i += 2) p.push(s[i] >= 5000 ? [(s[i] - 10000) / 10, s[i + 1] / 10, 1] : [s[i] / 10, s[i + 1] / 10]); return sample(p); });
  else if (ch === '!' || ch === '！') out = [[[50, 14], [50, 62]], [[50, 84], [50, 84.5]]];
  else if (ch === '?' || ch === '？') out = [sample([[28, 28], [48, 13], [70, 28], [62, 46], [49, 56], [49, 66]]), [[49, 85], [49, 85.5]]];
  else if (ch === '・') out = [[[50, 50], [50, 50.5]]];
  else if (ch === '、') out = [[[14, 76], [26, 88]]];
  else if (ch === '。') out = [Array.from({ length: 21 }, (_, k) => [18 + Math.sin(k / 20 * 6.283) * 9, 82 - Math.cos(k / 20 * 6.283) * 9])];
  else out = [];
  memo.set(ch, out);
  return out;
}
function sample(P) {
  const seg = []; let cur = [P[0]];
  P.slice(1).forEach((p, i) => { cur.push(p); if (p[2] && i < P.length - 2) { seg.push(cur); cur = [p]; } });
  seg.push(cur);
  const out = [];
  for (const s of seg) {
    if (s.length === 2) { const n = 8; for (let j = 0; j < n; j++) out.push([s[0][0] + (s[1][0] - s[0][0]) * j / n, s[0][1] + (s[1][1] - s[0][1]) * j / n]); continue; }
    for (let i = 0; i < s.length - 1; i++) {
      const p1 = s[i], p2 = s[i + 1], p0 = s[i - 1] || [2 * p1[0] - p2[0], 2 * p1[1] - p2[1]], p3 = s[i + 2] || [2 * p2[0] - p1[0], 2 * p2[1] - p1[1]];
      const d = (a, b) => Math.max(1e-3, Math.hypot(a[0] - b[0], a[1] - b[1]) ** .5), t1 = d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3), n = Math.max(3, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 2));
      for (let j = 0; j < n; j++) {
        const t = t1 + (t2 - t1) * j / n, q = k => { const a1 = (t1 - t) / t1 * p0[k] + t / t1 * p1[k], a2 = (t2 - t) / (t2 - t1) * p1[k] + (t - t1) / (t2 - t1) * p2[k], a3 = (t3 - t) / (t3 - t2) * p2[k] + (t - t2) / (t3 - t2) * p3[k], b1 = (t2 - t) / t2 * a1 + t / t2 * a2, b2 = (t3 - t) / (t3 - t1) * a2 + (t - t1) / (t3 - t1) * a3; return (t2 - t) / (t2 - t1) * b1 + (t - t1) / (t2 - t1) * b2; };
        out.push([q(0), q(1)]);
      }
    }
  }
  out.push(P[P.length - 1].slice(0, 2));
  return out;
}
/** 輪のある字は、つぶれない太さまで細くする */
export const fat = (ch, w) => { let i = DAKU.indexOf(ch); const c = i >= 0 ? SEI[i] : (i = HAN.indexOf(ch)) >= 0 ? HAS[i] : (i = SMALL.indexOf(ch)) >= 0 ? BIG[i] : ch; return Math.min(w, FAT[c] ?? 99); };
export const adv = ch => ch === '・' ? .55 : ch === '、' || ch === '。' ? .6 : /[ぁぃぅぇぉっゃゅょァィゥェォッャュョ]/.test(ch) ? .78 : /[0-9]/.test(ch) ? .74 : ch === ' ' || ch === '　' ? .5 : ch === '!' || ch === '！' ? .5 : 1;
export const width = (s, size) => [...s].reduce((a, c) => a + adv(c) * size, 0);
export function path(g, pts) { g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); }
/** 文字列を線で描く。x は中央（align で変更） */
export function ink(g, s, x, y, size, o = {}) {
  const { w = .115, rim = 0, color = '#33262A', align = 'center' } = o;
  let px = x - (align === 'center' ? width(s, size) / 2 : align === 'right' ? width(s, size) : 0);
  g.save(); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = color;
  for (const ch of s) {
    const a = adv(ch) * size;
    g.save(); g.translate(px + a / 2, y); g.scale(size / 100, size / 100); g.translate(/[0-9]/.test(ch) ? -50 : -50, -50);
    const S = strokes(ch), T = S.filter(st => st.k), lw = fat(ch, w * 100) + rim * 100; g.lineWidth = lw; g.beginPath(); for (const st of S) if (!st.k) path(g, st); g.stroke();
    if (T.length) { g.lineWidth = lw * T[0].k; g.beginPath(); for (const st of T) path(g, st); g.stroke(); }
    g.restore(); px += a;
  }
  g.restore();
}
const pc = shelf(6e6);
/** 厚紙を切りぬいた文字。影と、左上の光つき。作った絵は使い回す */
export function paperText(g, s, x, y, size, color, o = {}) {
  const { w = .17, align = 'center', rot = 0, scale = 1, alpha = 1, edge = 'rgba(255,255,255,.5)', rim = 0 } = o;
  const k = V.k, key = [s, size, color, w, rim, k.toFixed(2)].join();
  let c = pc.get(key);
  if (!c) {
    const pad = size * .3 + 6, W_ = width(s, size) + pad * 2, H_ = size + pad * 2;
    c = canvas(W_ * k, H_ * k); c.W = W_; c.H = H_; const a = c.getContext('2d');
    const layer = (rim, col, q0) => {
      const m = canvas(W_ * k, H_ * k), q = m.getContext('2d');
      q.scale(k, k); ink(q, s, W_ / 2, H_ / 2, size, { w, rim, color: col });
      q.globalCompositeOperation = 'source-atop'; q.fillStyle = grain(q); q.fillRect(0, 0, W_, H_);   // 紙の目
      a.save(); a.shadowColor = 'rgba(40,20,45,.42)'; a.shadowBlur = size * .085 * k * q0; a.shadowOffsetX = size * .045 * k * q0; a.shadowOffsetY = size * .075 * k * q0; a.drawImage(m, 0, 0); a.restore();
      a.drawImage(m, 0, 0);
      // 左上のふちの光と、右下のふちの影
      const r = canvas(m.width, m.height), b = r.getContext('2d');
      for (const [d, e] of [[1, edge], [-1, 'rgba(40,10,40,.24)']]) {
        b.globalCompositeOperation = 'source-over'; b.clearRect(0, 0, r.width, r.height); b.drawImage(m, 0, 0);
        b.globalCompositeOperation = 'destination-out'; b.drawImage(m, d * size * .013 * k, d * size * .02 * k);
        b.globalCompositeOperation = 'source-in'; b.fillStyle = e; b.fillRect(0, 0, r.width, r.height);
        a.drawImage(r, 0, 0);
      }
    };
    if (rim) layer(rim, '#FFFDF4', 1);
    layer(0, color, rim ? .35 : 1);
    pc.set(key, c);
  }
  g.save(); if (alpha < 1) g.globalAlpha *= alpha;
  g.translate(x + (align === 'left' ? c.W / 2 - size * .3 - 6 : align === 'right' ? -c.W / 2 + size * .3 + 6 : 0), y); if (rot) g.rotate(rot); g.scale(scale, scale); g.drawImage(c, -c.W / 2, -c.H / 2, c.W, c.H); g.restore();
}
let gp;
/** 紙の目。細かいむらと、横に流れる繊維を、ごくうすく */
export function grain(c) {
  if (!gp) {
    const N = 512, M = N - 1, R = () => { const n = new Float32Array(N * N); for (let i = 0; i < n.length; i++) n[i] = Math.random() - .5; return n; };
    const box = (a, w, dx) => { const o = new Float32Array(N * N), at = dx ? (y, x) => y * N + (x & M) : (y, x) => (x & M) * N + y; for (let y = 0; y < N; y++) { let v = 0; for (let i = -w; i <= w; i++) v += a[at(y, i)]; for (let x = 0; x < N; x++) { o[at(y, x)] = v; v += a[at(y, x + w + 1)] - a[at(y, x - w)]; } } return o; };
    const blur = (a, w, h) => { const o = box(box(a, w, 1), h, 0); let q = 0; for (const v of o) q += v * v; q = Math.sqrt(q / o.length); return o.map(v => v / q); };
    const a = blur(R(), 1, 1), b = blur(blur(R(), 9, 1), 5, 1), e = blur(blur(R(), 5, 5), 5, 5);
    gp = canvas(N, N); const x = gp.getContext('2d'), d = x.createImageData(N, N);
    for (let i = 0; i < N * N; i++) { const v = a[i] * .56 + b[i] * .54 + e[i] * .14,   // 大きなむら（e）を強くすると、しみに見える
         l = v > 0 ? 255 : 0; d.data.set([l || 70, l || 34, l || 24, Math.min(26, Math.abs(v) * 8)], i * 4); }
    x.putImageData(d, 0, 0);
  }
  const p = c.createPattern(gp, 'repeat'); p.setTransform(new DOMMatrix().scale(1.25 / V.k)); return p;
}
const ST = shelf(9e6);
/** 何度も描く札は、1枚の絵にしてとっておく（影の計算は重いので） */
export function stamp(g, key, x0, y0, w, h, draw) {
  const id = key + '|' + V.k.toFixed(2); let c = ST.get(id);
  if (!c) { c = canvas(w * V.k, h * V.k); const q = c.getContext('2d'); q.scale(V.k, V.k); q.translate(-x0, -y0); draw(q); ST.set(id, c); }
  g.drawImage(c, x0, y0, c.width / V.k, c.height / V.k);
}
const dark = (c, q) => { const n = parseInt(c.slice(1), 16), f = (v, t) => Math.round(v + (t - v) * q); return `rgb(${f(n >> 16, 90)},${f(n >> 8 & 255, 50)},${f(n & 255, 50)})`; };
/** 厚みと紙の目のある、角の丸い札。x,y は左上 */
export function card(g, x, y, w, h, r, c, b = 5) {
  const e = Math.min(1.1, .5 + h * .012), R = (W, H) => { g.beginPath(); g.roundRect(x, y, W, H, r); };
  g.save(); g.shadowColor = 'rgba(40,20,45,.36)'; g.shadowBlur = b * V.k; g.shadowOffsetX = b * .28 * V.k; g.shadowOffsetY = b * .54 * V.k; g.fillStyle = dark(c, .3); R(w, h); g.fill(); g.shadowColor = 'transparent';
  g.fillStyle = c; R(w - e * .6, h - e); g.fill(); const n = parseInt(c.slice(1), 16); if ((n >> 16) + (n >> 8 & 255) + (n & 255) < 330) g.globalAlpha = .45;   // 濃い紙では、目が白く浮きすぎる
  g.fillStyle = grain(g); g.fill(); g.restore();
}
