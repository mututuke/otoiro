// きりがみ・カメレオン・かたちパズル・しずかなもり で共通に使う道具。小さな WebGL の枠と、和紙の模様
import { canvas, shelf, clamp, lerp, TAU, fingers } from '../stage.js';
import { say, talkLeft } from '../sound.js';
import { addArt } from '../store.js';

/** くり返し同じ形になる乱数 */
export const rng = s => () => ((s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0), ((s ^ s >>> 13) >>> 0) / 4294967296);
export const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const hex = c => '#' + c.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
/** 2つの色のあいだ */
export const blend = (a, b, q) => { const A = rgb(a), B = rgb(b); return hex(A.map((v, i) => lerp(v, B[i], q))); };

/** 作品帳に入れる。入ってから ok（できた、の音）、入らなかった時は知らせて ng */
export const keepArt = (c, st, ok, ng) => addArt(c, { st }).then(ok, e => { console.warn('save', e); ng?.(); import('../ui.js').then(m => m.toast('絵を保存できませんでした')); });
/** 前の言葉が終わってから言う。流れの中の言葉に使う */
export const tell = (id, o = {}) => { const l = talkLeft(); return say(id, l > .02 ? { ...o, t: l + .08 + (o.t || 0), over: 1 } : o); };
/** すぐ続けてさわった時の、物の名前。前の声がもうすぐ終わるなら、そのあとで。まだ続くなら言わない（声がどんどん遅れないように） */
export const hear = (id, max = .4) => talkLeft() > max ? 0 : tell(id);
/** 手のひらでたたいた時は、画面のすみのボタンを動かさない。0.06秒だけ待って、指が1本の時だけ動かす */
export class Palm {
  constructor() { this.t = 0; this.w = null; }
  guard(b) { const on = b.on; b.on = () => { if (!this.t) this.w = { on, t: .06 }; }; return b; }
  update(dt) { this.t = fingers.size > 1 ? .35 : Math.max(0, this.t - dt); if (this.w && (this.w.t -= dt) <= 0) { const { on } = this.w; this.w = null; if (!this.t) on(); } }
}

/** WebGL の小さな枠。画面を裏に回して中身が消えた時は、make をもう一度呼んで作り直す */
export class Gl {
  constructor(w, h, make, o = {}) {
    this.cv = canvas(w, h); const gl = this.gl = this.cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, preserveDrawingBuffer: false, ...o });
    this.make = make; if (!gl) return;
    this.cv.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; }); make(this);
  }
  /** 描ける時だけ true */
  get ok() { const gl = this.gl; if (!gl || gl.isContextLost()) return false; if (this.lost) { this.lost = false; this.make(this); } return true; }
  prog(v, f, at) {
    const gl = this.gl, p = gl.createProgram(), sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\n' + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(o), s.split('\n').map((l, i) => i + 2 + ' ' + l).join('\n').slice(0, 3000)); gl.attachShader(p, o); };
    sh(gl.VERTEX_SHADER, v); sh(gl.FRAGMENT_SHADER, f); at.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) console.error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace(/\[0\]$/, ''); u[k] = gl.getUniformLocation(p, a.name); } return { p, u };
  }
  /** canvas や絵を貼る。mip: 縮めてもちらつかない */
  tex(src, o = {}, t) {
    const gl = this.gl; t ||= gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!o.pre);
    if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, o.w, o.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const w = o.wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (o.mip) { gl.generateMipmap(gl.TEXTURE_2D); const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 4); }
    return t;
  }
  bind(i, t) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }
  free() { this.gl?.getExtension('WEBGL_lose_context')?.loseContext(); this.cv.width = this.cv.height = 1; this.gl = null; }
}

// ---------------------------------------------------------------- 和紙
let fb;
/** 和紙の地。すきこまれた長い繊維と、厚みのむら（明るい所ほど厚い）。くり返して並べられる */
export function fibers() {
  if (fb) return fb; const N = 512, r = rng(77); fb = canvas(N, N); const g = fb.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, N, N);
  for (const [n, a] of [[6, .30], [16, .22], [48, .13]]) { const c = canvas(n, n), x = c.getContext('2d'), d = x.createImageData(n, n); for (let i = 0; i < n * n; i++) { const v = r() * 255; d.data.set([v, v, v, 255], i * 4); } x.putImageData(d, 0, 0); g.globalAlpha = a; g.imageSmoothingQuality = 'high'; const q = N / n; for (const [X, Y] of [[0, 0], [-N, 0], [0, -N], [-N, -N], [N, 0], [0, N], [N, N], [N, -N], [-N, N]]) g.drawImage(c, X, Y, N, N); }
  g.globalAlpha = 1; g.lineCap = 'round';
  for (let i = 0; i < 620; i++) {
    const L = 40 + r() * 190, a = r() * TAU, x = r() * N, y = r() * N, k = (r() - .5) * 1.7, k2 = (r() - .5) * 1.7, up = r() < .72; g.strokeStyle = up ? `rgba(255,255,255,${.08 + r() * .30})` : `rgba(0,0,0,${.05 + r() * .13})`; g.lineWidth = .5 + r() * r() * 2.1;
    const p = [[x, y], [x + Math.cos(a) * L * .33, y + Math.sin(a) * L * .33], [x + Math.cos(a + k) * L * .66, y + Math.sin(a + k) * L * .66], [x + Math.cos(a + k + k2 * .6) * L, y + Math.sin(a + k + k2 * .6) * L]];
    for (const X of [-N, 0, N]) for (const Y of [-N, 0, N]) { const b = p.map(q => [q[0] + X, q[1] + Y]); if (b.every(q => q[0] < -3) || b.every(q => q[0] > N + 3) || b.every(q => q[1] < -3) || b.every(q => q[1] > N + 3)) continue; g.beginPath(); g.moveTo(...b[0]); g.bezierCurveTo(...b[1], ...b[2], ...b[3]); g.stroke(); }
  }
  return fb;
}

const S3 = Math.sqrt(3);
/** 切りこみのある、桜の花びら1枚（上向き、長さ1） */
const petal = (g, r) => { g.moveTo(0, 0); g.bezierCurveTo(-r * .52, -r * .34, -r * .50, -r * .92, -r * .13, -r); g.lineTo(0, -r * .85); g.lineTo(r * .13, -r); g.bezierCurveTo(r * .50, -r * .92, r * .52, -r * .34, 0, 0); };
const sakura = (g, x, y, r, rot, c, gold, deep) => {
  g.save(); g.translate(x, y); g.rotate(rot);
  for (let i = 0; i < 5; i++) { g.save(); g.rotate(i * TAU / 5); const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, deep); q.addColorStop(.52, c); q.addColorStop(1, c); g.fillStyle = q; g.beginPath(); petal(g, r); g.fill(); g.strokeStyle = gold; g.lineWidth = r * .045; g.stroke(); g.restore(); }
  g.strokeStyle = gold; g.lineWidth = r * .034; for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + .3, L = r * (i & 1 ? .30 : .44); g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * L, Math.sin(a) * L); g.stroke(); g.fillStyle = gold; g.beginPath(); g.arc(Math.cos(a) * L, Math.sin(a) * L, r * .042, 0, TAU); g.fill(); }
  g.restore();
};
/** 梅の花（丸い花びら） */
const ume = (g, x, y, r, rot, c, gold) => { g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = c; g.strokeStyle = gold; g.lineWidth = r * .06; for (let i = 0; i < 5; i++) { const a = i * TAU / 5 - TAU / 4; g.beginPath(); g.arc(Math.cos(a) * r * .56, Math.sin(a) * r * .56, r * .42, 0, TAU); g.fill(); g.stroke(); } g.beginPath(); g.arc(0, 0, r * .46, 0, TAU); g.fill(); g.fillStyle = gold; g.beginPath(); g.arc(0, 0, r * .15, 0, TAU); g.fill(); for (let i = 0; i < 5; i++) { const a = i * TAU / 5 - TAU / 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * r * .5, Math.sin(a) * r * .5); g.stroke(); g.beginPath(); g.arc(Math.cos(a) * r * .5, Math.sin(a) * r * .5, r * .07, 0, TAU); g.fill(); } g.restore(); };
/** 菊（細い花びらを2段） */
const kiku = (g, x, y, r, n, c, c2, gold) => { g.save(); g.translate(x, y); g.lineWidth = r * .04; g.strokeStyle = gold; for (const [k, col, o] of [[1, c, 0], [.62, c2, .5]]) for (let i = 0; i < n; i++) { g.save(); g.rotate((i + o) * TAU / n); g.fillStyle = col; g.beginPath(); g.ellipse(0, -r * k * .56, r * k * TAU / n * .34, r * k * .44, 0, 0, TAU); g.fill(); g.stroke(); g.restore(); } g.fillStyle = gold; g.beginPath(); g.arc(0, 0, r * .14, 0, TAU); g.fill(); g.restore(); };
/** ばらばらに、でも重なりすぎない点 */
function scatter(r, S, d, n) { const o = []; for (let i = 0; i < n * 14 && o.length < n; i++) { const x = r() * S, y = r() * S; if (o.every(p => Math.hypot(p[0] - x, p[1] - y) > d)) o.push([x, y]); } return o; }

/** 模様。d(g, 大きさ, 色 [地, 1, 2, 3, 金], 乱数) */
export const WASHI = {
  asanoha: {
    pal: [['#22406F', '#2B4D82', '#1B345C', '#335A93', '#F3E9D2'], ['#D8433A', '#E2574A', '#C5352F', '#EB6D5C', '#FCEFD9'], ['#3F8F6B', '#4C9F79', '#327A5A', '#61B08B', '#FBF0D8'], ['#8A63B5', '#9A75C2', '#7A53A5', '#AB89CE', '#FBF0E4'], ['#F2B63C', '#F6C65C', '#E8A62B', '#F9D27A', '#FFFBEF']],
    d(g, S, p) {
      const a = S / 5, h = a * S3 / 2; g.fillStyle = p[0]; g.fillRect(0, 0, S, S);
      for (let j = -1; j < S / h + 1; j++) for (let i = -2; i < 7; i++) for (const up of [0, 1]) {
        const x = i * a + (j & 1) * a / 2, y = j * h, T = up ? [[x, y + h], [x + a, y + h], [x + a / 2, y]] : [[x + a / 2, y], [x + a * 1.5, y], [x + a, y + h]], G = [0, 1].map(k => (T[0][k] + T[1][k] + T[2][k]) / 3);
        for (let k = 0; k < 3; k++) { g.fillStyle = p[(k + up) % 4]; g.beginPath(); g.moveTo(...G); g.lineTo(...T[k]); g.lineTo(...T[(k + 1) % 3]); g.fill(); }
      }
      g.strokeStyle = p[4]; g.lineCap = 'round'; g.lineWidth = S * .0062; g.beginPath();
      for (let j = -1; j < S / h + 1; j++) for (let i = -2; i < 7; i++) for (const up of [0, 1]) { const x = i * a + (j & 1) * a / 2, y = j * h, T = up ? [[x, y + h], [x + a, y + h], [x + a / 2, y]] : [[x + a / 2, y], [x + a * 1.5, y], [x + a, y + h]], G = [0, 1].map(k => (T[0][k] + T[1][k] + T[2][k]) / 3); for (let k = 0; k < 3; k++) { g.moveTo(...G); g.lineTo(...T[k]); if (up || k !== 0) { g.moveTo(...T[k]); g.lineTo(...T[(k + 1) % 3]); } } }
      g.stroke();
    },
  },
  seigaiha: {
    pal: [['#2F6FA8', '#8CC7DE', '#1F4F86', '#F7F1E1', '#E7BE5E'], ['#D9534A', '#F4A79A', '#B8362F', '#FFF4E6', '#EFC25A'], ['#3E9C8F', '#A7DCCB', '#22736B', '#FBF6E4', '#E9C468'], ['#6E5BA8', '#BBA9DD', '#4E3E86', '#FBF3E8', '#EBC469'], ['#EE9A3E', '#FBD08A', '#D97722', '#FFF8E6', '#FFF3CF']],
    d(g, S, p, r) {
      const R = S / 10.5, C = [p[0], p[2], p[1], p[0], p[3]]; g.fillStyle = p[0]; g.fillRect(0, 0, S, S);
      for (let j = -2; j < S / (R * .5) + 2; j++) for (let i = -1; i < 7; i++) {
        const x = i * R * 2 + (j & 1) * R, y = j * R * .5 + R, k = C[Math.floor(r() * C.length)], lite = k === p[3];
        g.fillStyle = p[3]; g.beginPath(); g.arc(x, y, R, 0, TAU); g.fill();
        [[.955, k], [.74, lite ? p[1] : p[3]], [.685, k], [.47, lite ? p[1] : p[3]], [.415, k], [.21, lite ? p[2] : p[4]]].forEach(([q, c]) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, R * q, 0, TAU); g.fill(); });
        g.strokeStyle = p[4]; g.lineWidth = S * .0022; g.beginPath(); g.arc(x, y, R * .955, 0, TAU); g.stroke();
      }
    },
  },
  shippo: {
    pal: [['#D9483F', '#F7EBD3', '#F2B64B', '#A92E2B', '#E8C15C'], ['#2C6E8F', '#EAF3EC', '#F2B64B', '#1C5069', '#E8C15C'], ['#5B9A4B', '#F6F2D4', '#E9743F', '#3D7A38', '#EBC769'], ['#E98BA3', '#FFF6EE', '#C94F6D', '#D66B88', '#E9BE5C'], ['#F4EBD6', '#3E6FA5', '#D9483F', '#D9C9A6', '#D9A441']],
    d(g, S, p) {
      const R = S / 9, n = Math.ceil(S / R) + 1, q = R * .27; g.fillStyle = p[0]; g.fillRect(0, 0, S, S);
      for (let j = -1; j < n; j++) for (let i = -1; i < n; i++) {
        // となりあう2つの円の重なり。とがった先どうしが、ちょうど合う
        g.save(); g.translate((i + .5) * R, (j + .5) * R); g.rotate((i + j) & 1 ? TAU / 8 : -TAU / 8); g.fillStyle = p[1]; g.beginPath(); g.moveTo(-R * .7071, 0); g.quadraticCurveTo(0, -R * .575, R * .7071, 0); g.quadraticCurveTo(0, R * .575, -R * .7071, 0); g.fill(); g.strokeStyle = p[4]; g.lineWidth = S * .0036; g.stroke();
        g.strokeStyle = blend(p[1], p[0], .35); g.lineWidth = S * .002; g.beginPath(); g.moveTo(-R * .42, 0); g.quadraticCurveTo(0, -R * .22, R * .42, 0); g.quadraticCurveTo(0, R * .22, -R * .42, 0); g.stroke(); g.restore();
      }
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (!((i + j) & 1)) {
        g.save(); g.translate(i * R, j * R); g.rotate(TAU / 8); g.fillStyle = (i + j) % 4 ? p[2] : p[3];
        for (let k = 0; k < 4; k++) { g.rotate(TAU / 4); g.beginPath(); g.ellipse(0, -q * .66, q * .36, q * .62, 0, 0, TAU); g.fill(); } g.fillStyle = p[4]; g.beginPath(); g.arc(0, 0, q * .28, 0, TAU); g.fill(); g.restore();
      }
    },
  },
  yagasuri: {
    pal: [['#7B4A9E', '#F8F1E4', '#5E3680', '#A97CC6', '#E4B95A'], ['#C8372F', '#FBF2E2', '#9E2824', '#E98A7A', '#E8C15C'], ['#2A4F86', '#F4EFDF', '#1D3A66', '#7FA6CC', '#E4B95A'], ['#2F8A6D', '#F9F3E0', '#1F6A54', '#8CC9A9', '#EBC769']],
    d(g, S, p, r) {
      const n = 9, w = S / n, H = w * 2.9; g.fillStyle = p[1]; g.fillRect(0, 0, S, S);
      for (let i = 0; i < n; i++) for (let j = -2; j < S / H + 2; j++) {
        const up = i & 1 ? -1 : 1, x = i * w, y = j * H + (i & 1 ? H * .5 : 0), c = (j + i) % 3 === 1 ? p[3] : p[0], L = H * .54, k = w * .62;
        for (const s of [0, 1]) { const x0 = x + s * w / 2, n2 = 9; for (let q = 0; q < n2; q++) { const xa = x0 + q * w / 2 / n2, t = s ? 1 - (q + .5) / n2 : (q + .5) / n2, d = (up > 0 ? t : 1 - t) * k, a = (r() - .5) * w * .13, b = (r() - .5) * w * .13; g.fillStyle = s ? c : blend(c, p[2], .28); g.fillRect(xa, y + d + a, w / 2 / n2 + .7, L + b); } }
        g.fillStyle = p[4]; g.fillRect(x + w / 2 - S * .0015, y - H * .1, S * .003, H);
      }
      g.fillStyle = p[1]; for (let i = 0; i <= n; i++) g.fillRect(i * w - S * .0022, 0, S * .0044, S);
    },
  },
  sakura: {
    pal: [['#B7282E', '#FFF7F2', '#F6B7C0', '#E98091', '#E8C15C'], ['#24375F', '#FFF9F4', '#F3AFC0', '#DB7A93', '#EBCB74'], ['#F3A7B5', '#FFFBF7', '#FCE1E4', '#E26A84', '#D9A441'], ['#5E3E86', '#FFF6F4', '#EDB6D2', '#C57BB2', '#EBCB74'], ['#1F6A62', '#FFFAF3', '#F7BFC0', '#E27F85', '#EBCB74']],
    d(g, S, p, r) {
      g.fillStyle = p[0]; g.fillRect(0, 0, S, S); g.strokeStyle = p[4]; g.lineWidth = S * .0028; g.globalAlpha = .8;
      for (let k = 0; k < 5; k++) { const y0 = S * (.08 + k * .21 + r() * .04), ph = r() * 9; for (let l = 0; l < 4; l++) { g.beginPath(); for (let x = -10; x <= S + 10; x += S / 90) { const t = x / S * TAU * 1.5 + ph; g.lineTo(x, y0 + Math.sin(t) * S * .034 + Math.sin(t * 2.1) * S * .008 + l * S * .0125 * (1 + .55 * Math.sin(t + 1))); } g.stroke(); } }
      g.globalAlpha = 1; const P = scatter(r, S, S * .165, 34);
      P.forEach(([x, y], i) => { const q = S * [.108, .078, .06][i % 3] * (.92 + r() * .16); sakura(g, x, y, q, r() * TAU, i % 4 === 1 ? p[2] : i % 4 === 3 ? p[3] : p[1], p[4], i % 4 === 3 ? '#FFF3EE' : p[3]); });
      for (const [x, y] of scatter(r, S, S * .07, 60)) { if (P.some(q => Math.hypot(q[0] - x, q[1] - y) < S * .115)) continue; g.save(); g.translate(x, y); g.rotate(r() * TAU); g.fillStyle = r() < .5 ? p[1] : p[2]; g.beginPath(); petal(g, S * .032); g.fill(); g.restore(); }
    },
  },
  kanoko: {
    pal: [['#C93A4B', '#FBE9E4', '#F6C6C6', '#A62839', '#EBCB74'], ['#3C6FA8', '#EEF4F6', '#BFD9EA', '#2B5486', '#EBCB74'], ['#7A5BA6', '#F6EEF6', '#D9C6E6', '#5F4289', '#EBCB74'], ['#E08A3A', '#FFF3DE', '#FAD6A2', '#C26E22', '#FFF1C4']],
    d(g, S, p, r) {
      g.fillStyle = p[0]; g.fillRect(0, 0, S, S); const n = 27, d = S / n;
      const F = scatter(r, S, S * .30, 8).map(q => [...q, S * (.10 + r() * .035), r() * TAU]);
      for (let j = -1; j < n * 2 + 1; j++) for (let i = -1; i < n + 1; i++) { const x = i * d + (j & 1) * d / 2, y = j * d / 2, e = (r() - .5) * .16; if (F.some(q => Math.hypot(q[0] - x, q[1] - y) < q[2] * 1.05)) continue; g.save(); g.translate(x, y); g.rotate(TAU / 8 + e); const q = d * (.275 + r() * .03); g.fillStyle = p[1]; g.beginPath(); g.roundRect(-q, -q, q * 2, q * 2, q * .55); g.fill(); g.fillStyle = p[3]; g.beginPath(); g.arc(0, 0, q * .32, 0, TAU); g.fill(); g.restore(); }
      for (const [x, y, q, a] of F) ume(g, x, y, q, a, p[1], p[4]);
    },
  },
  ichimatsu: {
    pal: [['#2E6E5E', '#F2E9CF', '#D9483F', '#1F5347', '#E4B95A'], ['#33333E', '#F6EFDF', '#D9483F', '#24242E', '#E4B95A'], ['#C94A3B', '#FBF0DC', '#2F6FA8', '#A93A2E', '#EBC769'], ['#4C7DB5', '#F9F5E8', '#EE9A3E', '#3A669B', '#EBCB74']],
    d(g, S, p) {
      const n = 6, w = S / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const on = (i + j) & 1, x = (i + .5) * w, y = (j + .5) * w; g.fillStyle = on ? p[0] : p[1]; g.fillRect(i * w, j * w, w + 1, w + 1);
        if (on) { g.strokeStyle = p[4]; g.lineWidth = S * .003; for (const q of [.44, .40]) g.strokeRect(x - w * q, y - w * q, w * q * 2, w * q * 2); (i * 3 + j) % 4 < 2 ? kiku(g, x, y, w * .34, 14, p[1], p[4], p[3]) : ume(g, x, y, w * .3, 0, p[1], p[4]); }
        else { g.strokeStyle = blend(p[1], p[0], .30); g.lineWidth = S * .0024; for (let k = 1; k < 6; k++) { g.beginPath(); g.moveTo(i * w + k * w / 6, j * w); g.lineTo(i * w, j * w + k * w / 6); g.moveTo((i + 1) * w - k * w / 6, (j + 1) * w); g.lineTo((i + 1) * w, (j + 1) * w - k * w / 6); g.stroke(); } g.fillStyle = p[2]; g.beginPath(); for (let k = 0; k < 4; k++) { const a = k * TAU / 4; g.moveTo(x, y); g.ellipse(x + Math.cos(a) * w * .1, y + Math.sin(a) * w * .1, w * .1, w * .055, a, 0, TAU); } g.fill(); }
      }
    },
  },
  kikko: {
    pal: [['#1F4F66', '#F4EAD0', '#E2694A', '#2F7F8F', '#E4B95A'], ['#8E2F36', '#FBEFDC', '#E9A23B', '#B5474A', '#EBCB74'], ['#4B7B3F', '#F8F3D8', '#D9483F', '#6C9C52', '#EBCB74'], ['#EBC15A', '#FFF9EA', '#C9402F', '#F4D583', '#B9791F']],
    d(g, S, p) {
      const R = S / 8.2, h = R * S3 / 2, hx = (x, y, q) => { g.beginPath(); for (let k = 0; k < 6; k++) g.lineTo(x + Math.cos(k * TAU / 6) * q, y + Math.sin(k * TAU / 6) * q); g.closePath(); }; g.fillStyle = p[4]; g.fillRect(0, 0, S, S);
      for (let i = -1; i < S / R / 1.5 + 1; i++) for (let j = -1; j < S / h / 2 + 1; j++) { const x = i * R * 1.5, y = j * h * 2 + (i & 1) * h; [[.965, p[0]], [.80, p[4]], [.77, p[3]], [.62, p[1]]].forEach(([q, c]) => { hx(x, y, R * q); g.fillStyle = c; g.fill(); }); kiku(g, x, y, R * .46, 12, p[2], p[1], p[4]); }
    },
  },
  unryu: {
    pal: [['#D9443C', '#F4938A', '#F6D679', '#B7302B', '#F3D070'], ['#2F5F9E', '#86AEDB', '#EBCF7A', '#21477A', '#F3D070'], ['#F6EBD2', '#FFFFFF', '#D9A441', '#E3CFA2', '#E0AE45'], ['#3F9A72', '#97D0B0', '#EFD683', '#2B7A57', '#F3D070'], ['#F0A3B4', '#FFE1E6', '#E9BE5C', '#DD7F95', '#F3D070'], ['#8260AE', '#BFA6DC', '#EBCF7A', '#664590', '#F3D070']],
    d(g, S, p, r) {
      g.fillStyle = p[0]; g.fillRect(0, 0, S, S); g.lineCap = 'round';
      for (let i = 0; i < 26; i++) { const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, i & 1 ? p[1] : p[3]); q.addColorStop(1, (i & 1 ? p[1] : p[3]) + '00'); g.save(); g.globalAlpha = .30; g.translate(r() * S, r() * S); g.rotate(r() * TAU); g.scale(S * (.12 + r() * .2), S * (.05 + r() * .1)); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); g.restore(); }
      for (let i = 0; i < 250; i++) { const x = r() * S, y = r() * S, a = r() * TAU, L = S * (.05 + r() * .20), k = (r() - .5) * 2; g.strokeStyle = r() < .8 ? p[1] : '#FFFFFF'; g.globalAlpha = .22 + r() * .5; g.lineWidth = S * (.0008 + r() * r() * .0034); g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + Math.cos(a) * L * .4, y + Math.sin(a) * L * .4, x + Math.cos(a + k) * L * .7, y + Math.sin(a + k) * L * .7, x + Math.cos(a + k * .6) * L, y + Math.sin(a + k * .6) * L); g.stroke(); }
      g.globalAlpha = 1; for (let i = 0; i < 150; i++) { const x = r() * S, y = r() * S, q = S * (.0022 + r() * r() * r() * .019), n = 4 + Math.floor(r() * 3), a = r() * TAU; const m = g.createLinearGradient(x - q, y - q, x + q, y + q); m.addColorStop(0, '#FFF3C2'); m.addColorStop(.45, p[4]); m.addColorStop(1, '#B98322'); g.fillStyle = m; g.beginPath(); for (let k = 0; k < n; k++) { const b = a + k * TAU / n, z = q * (.55 + r() * .6); g.lineTo(x + Math.cos(b) * z, y + Math.sin(b) * z); } g.fill(); }
    },
  },
  temari: {
    pal: [['#F7E7C6', '#D9483F', '#2F6FA8', '#5B9A4B', '#E0AE45'], ['#24375F', '#E2574A', '#F2B64B', '#8CC7DE', '#EBCB74'], ['#F3B4BF', '#C8372F', '#7B4A9E', '#2E7C6A', '#EBCB74'], ['#2E6E5E', '#F2A03D', '#E9607A', '#F7EBD3', '#EBCB74']],
    d(g, S, p, r) {
      g.fillStyle = p[0]; g.fillRect(0, 0, S, S); const P = scatter(r, S, S * .24, 17), dk = blend(p[0], '#FFFFFF', .28);
      for (const [x, y] of scatter(r, S, S * .055, 170)) { if (P.some(q => Math.hypot(q[0] - x, q[1] - y) < S * .125)) continue; g.fillStyle = dk; for (let k = 0; k < 5; k++) { const a = k * TAU / 5 + x; g.beginPath(); g.arc(x + Math.cos(a) * S * .0085, y + Math.sin(a) * S * .0085, S * .0075, 0, TAU); g.fill(); } }
      P.forEach(([x, y], i) => {
        const R = S * [.112, .088, .1][i % 3], c = p[1 + i % 3], c2 = p[1 + (i + 1) % 3]; g.save(); g.translate(x, y); g.rotate(r() * TAU); g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fillStyle = '#FFFBF0'; g.fill(); g.save(); g.clip();
        const m = i % 2 ? 8 : 6; g.lineWidth = R * .05; for (const [q, col] of [[1.02, c], [.86, c2], [.70, c], [.54, p[4]], [.38, c2]]) { g.strokeStyle = col; for (let k = 0; k < m; k++) { g.save(); g.rotate(k * TAU / m); g.beginPath(); g.moveTo(-R * q * Math.tan(Math.PI / m) * 1.55, -R * q * .98); g.quadraticCurveTo(0, -R * q * .28, R * q * Math.tan(Math.PI / m) * 1.55, -R * q * .98); g.stroke(); g.restore(); } }
        g.strokeStyle = p[4]; g.lineWidth = R * .03; for (let k = 0; k < m; k++) { g.rotate(TAU / m); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -R); g.stroke(); } g.restore(); g.strokeStyle = p[4]; g.lineWidth = R * .05; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke(); g.restore();
      });
    },
  },
};
export const KINDS = Object.keys(WASHI);
/** 和紙を1枚描く。k: 模様、c: 色の番号、S: 画素 */
export function washi(k, c, S, seed = 1) { const o = canvas(S, S), g = o.getContext('2d'), w = WASHI[k]; w.d(g, S, w.pal[c % w.pal.length], rng(seed * 131 + 7)); return o; }
/** その和紙の、代表の色（地, 1, 2, 3, 金） */
export const palOf = (k, c) => WASHI[k].pal[c % WASHI[k].pal.length];

// ---------------------------------------------------------------- 光
const HL = shelf(4e6);
/** ぼんやりした光の玉。加算で重ねる */
export function glow(g, x, y, r, c, a = 1) {
  if (a <= .004) return; let q = HL.get(c); if (!q) { q = canvas(128, 128); const x = q.getContext('2d'), m = x.createRadialGradient(64, 64, 0, 64, 64, 64), [R, G, B] = rgb(c); for (let i = 0; i <= 12; i++) { const t = i / 12; m.addColorStop(t, `rgba(${R},${G},${B},${((1 - t) ** 2.4).toFixed(3)})`); } x.fillStyle = m; x.fillRect(0, 0, 128, 128); HL.set(c, q); }
  const o = g.globalCompositeOperation, b = g.globalAlpha; g.globalCompositeOperation = 'lighter'; g.globalAlpha = b * Math.min(1, a); g.drawImage(q, x - r, y - r, r * 2, r * 2); g.globalCompositeOperation = o; g.globalAlpha = b;
}
