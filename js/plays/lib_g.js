// びじゅつかんの「動く名画」。紙の部品を WebGL で曲げたり染めたりしながら重ねる道具と、6枚の絵
import { V, W, canvas, load, drop, mip, rect, clamp, lerp, ease, rnd, pick, shuffle, sp, spring, Co, tween, TAU, time } from '../stage.js';
import { fx as fx0, note as note0, say, addInst, talkLeft, now, Song } from '../sound.js';

addInst('ashino', [69, 74, 79, 84, 89], .36, true); addInst('ashami', [55, 60, 65, 70, 75], .82); addInst('abass', [29, 34, 39, 44, 49, 54], .74); addInst('atrp', [58, 63, 68, 73, 78, 83], .40, true); addInst('axyl', [65, 70, 75, 80, 85, 90, 95], .46); addInst('aglo', [76, 82, 88, 94], .40); addInst('aflu', [60, 66, 72, 78, 84], .42, true); addInst('aacc', [48, 54, 60, 66, 72, 78], .34, true);

// 手のひらで一度にたくさんたたいても音がにごらないように、短い間に鳴らす数をおさえる
let gt = 0, gn = 0; const gate = () => { const t = time(); if (t < gt || t - gt > .14) { gt = t; gn = 0; } return ++gn < 8; };
const note = (i, m, o) => gate() ? note0(i, m, o) : null, fx = (n, o) => gate() ? fx0(n, o) : null;

// ---------------------------------------------------------------- 描く道具
const VS = `#version 300 es
layout(location=0) in vec2 p;layout(location=1) in vec2 t;layout(location=2) in vec4 c;layout(location=3) in vec4 m;uniform vec2 S;out vec2 u;out vec4 k;flat out vec4 q;
void main(){u=t;k=c;q=m*255.;vec2 z=p/S*2.-1.;gl_Position=vec4(z.x,-z.y,0,1);}`;
// q.x 種類：0 絵 / 1 細い紙の帯 / 2 光 / 3 帯の影 / 4 丸い影。光は左上から
const FS = `#version 300 es
precision highp float;in vec2 u;in vec4 k;flat in vec4 q;uniform sampler2D T,N;uniform vec2 Z;out vec4 o;
void main(){vec4 a=texture(T,u);float md=q.x,g=texture(N,(md<.5?u*Z:u*vec2(1.,q.z*.125))/72.).r-.5;
if(md<.5){vec3 c=a.rgb*k.rgb;c=mix(c,vec3(a.a),q.y/255.);c*=1.+g*.13;o=vec4(min(c,vec3(a.a)),a.a)*k.a;return;}
if(md<1.5){float v=u.y,e=fwidth(v)*1.1,al=1.-smoothstep(1.-e,1.,abs(v));vec2 n=vec2(dFdx(v),dFdy(v));n/=max(length(n),1e-5);float l=dot(n,vec2(-.56,.83)),r=abs(v);
float s=1.+l*v*(.10+.20*r*r)*(q.y/128.)+g*.22;vec3 c=k.rgb*s+max(0.,l*sign(v))*smoothstep(.55,.92,r)*.10;o=vec4(c,1.)*al*k.a;return;}
if(md<2.5){float r=length(u),b=max(0.,1.-r);b*=b;o=vec4(k.rgb*b*k.a,0.);return;}
if(md<3.5){float b=(1.-smoothstep(.1,1.,abs(u.y)))*k.a;o=vec4(k.rgb*b,b);return;}
if(md<4.5){float b=(1.-smoothstep(.25,1.,length(u)))*k.a;o=vec4(k.rgb*b,b);return;}
if(md<5.5){float r=length(u),e=fwidth(r)*1.1,al=1.-smoothstep(1.-e,1.,r);float l=dot(u/max(r,1e-4),vec2(-.56,-.83));o=vec4(k.rgb*(1.+l*smoothstep(.5,1.,r)*.20+g*.1),1.)*al*k.a;return;}
o=vec4(k.rgb*(1.+(texture(N,u/72.).r-.5)*.13),1.)*k.a;}`;
const NV = 30000;
export const hex = s => { const n = parseInt(s.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
export const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const WHITE = [255, 255, 255];
let grainPx = null;
/** 紙の目。つなぎ目のない 256 角 */
function grains() {
  if (grainPx) return grainPx; const N = 256, M = N - 1, r = new Float32Array(N * N).map(() => Math.random() - .5), o = new Float32Array(N * N);
  const add = (w, h, k) => { const t = new Float32Array(N * N); let s2 = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) s += r[((y + j) & M) * N + ((x + i) & M)]; t[y * N + x] = s; s2 += s * s; } const q = k / Math.sqrt(s2 / t.length); for (let i = 0; i < t.length; i++) o[i] += t[i] * q; };
  add(2, 2, .5); add(9, 2, .5); add(2, 7, .28); add(6, 6, .3); grainPx = new Uint8Array(N * N); for (let i = 0; i < o.length; i++) grainPx[i] = clamp(128 + o[i] * 46, 0, 255); return grainPx;
}
export class Gl {
  constructor() {
    this.cv = canvas(8, 8); this.T = new Map(); this.F = new Float32Array(NV * 6); this.U = new Uint32Array(this.F.buffer); this.I = new Uint16Array(NV * 6); this.nv = this.ni = 0; this.st = []; this.m = [1, 0, 0, 1, 0, 0]; this.on = false;
    const gl = this.gl = this.cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'high-performance' }); if (!gl) return;
    this.cv.addEventListener('webglcontextlost', e => { e.preventDefault(); this.on = false; }); this.cv.addEventListener('webglcontextrestored', () => { this.init(); for (const [n, e] of [...this.T]) { this.T.delete(n); if (e.f) this.paint(n, e.R, ...e.f); else this.need([n]).catch(() => { }); } }); this.init();
  }
  init() {
    const gl = this.gl, sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(o)); return o; }, p = this.p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { if (!gl.isContextLost()) console.error(gl.getProgramInfoLog(p)); return; }
    gl.useProgram(p); this.uS = gl.getUniformLocation(p, 'S'); this.uZ = gl.getUniformLocation(p, 'Z'); gl.uniform1i(gl.getUniformLocation(p, 'T'), 0); gl.uniform1i(gl.getUniformLocation(p, 'N'), 1);
    gl.bindVertexArray(gl.createVertexArray()); this.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, this.F.byteLength, gl.DYNAMIC_DRAW); this.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.I.byteLength, gl.DYNAMIC_DRAW);
    [[2, gl.FLOAT, false, 0], [2, gl.FLOAT, false, 8], [4, gl.UNSIGNED_BYTE, true, 16], [4, gl.UNSIGNED_BYTE, true, 20]].forEach(([n, t, z, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, z, 24, o); });
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, grains()); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.activeTexture(gl.TEXTURE0);
    this.blank = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.blank); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255])); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this.on = true;
  }
  // ---- 絵の読みこみ。GPU へ送ったら、もとの絵はすぐ手放す
  need(L) { return Promise.all(L.map(n => { let e = this.T.get(n); if (!e) { e = { n, R: rect(n), t: null }; e.p = load([n]).then(() => { if (this.T.get(n) === e) this.up(e); drop([n]); }); this.T.set(n, e); e.p.catch(() => { if (this.T.get(n) === e) this.T.delete(n); }); } return e.p; })); }
  /** その場で描いた物（題字など）を、部品として使えるようにする */
  paint(n, R, k, f) { if (this.T.has(n) || !this.on) return; const c = canvas(R[2] * k, R[3] * k), g = c.getContext('2d'); g.scale(k, k); g.translate(-R[0], -R[1]); f(g); const e = { n, R, t: null, p: Promise.resolve(), f: [k, f] }; this.T.set(n, e); this.send(e, c); }
  up(e) { const im = mip(e.n, 99); if (!this.gl || !im || this.dead) return; const c = canvas(im.width, im.height); c.getContext('2d').drawImage(im, 0, 0); this.send(e, c); }
  send(e, c) {
    const gl = this.gl; e.t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, e.t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); c.width = c.height = 0; this.cur = null;
  }
  has(L) { return L.every(n => this.T.get(n)?.t); }
  free(L) { for (const n of L) { const e = this.T.get(n); if (!e) continue; if (e.t) this.gl.deleteTexture(e.t); this.T.delete(n); } }
  end() { this.dead = true; this.T.clear(); this.gl?.getExtension('WEBGL_lose_context')?.loseContext(); this.cv.width = this.cv.height = 1; }
  // ---- 1コマ。w, h はデザイン単位、k は 1 単位の画素
  begin(w, h, k) {
    if (!this.on) return false; const gl = this.gl, pw = Math.ceil(w * k), ph = Math.ceil(h * k); if (this.cv.width < pw || this.cv.height < ph) { this.cv.width = Math.max(pw, this.cv.width); this.cv.height = Math.max(ph, this.cv.height); }
    this.pw = pw; this.ph = ph; gl.viewport(0, this.cv.height - ph, pw, ph); gl.useProgram(this.p); gl.uniform2f(this.uS, pw, ph); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, this.cv.height - ph, pw, ph); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); this.nv = this.ni = 0; this.cur = null; this.m = [k, 0, 0, k, 0, 0]; this.st.length = 0; return true;
  }
  flush() { if (!this.ni) return; const gl = this.gl, e = this.cur; gl.bindTexture(gl.TEXTURE_2D, e?.t || this.blank); gl.uniform2f(this.uZ, e ? e.R[2] : 1, e ? e.R[3] : 1); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.F, 0, this.nv * 6); gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, this.I, 0, this.ni); gl.drawElements(gl.TRIANGLES, this.ni, gl.UNSIGNED_SHORT, 0); this.nv = this.ni = 0; }
  use(n) { const e = this.T.get(n); if (!e?.t) return null; if (this.cur !== e) { if (this.cur) this.flush(); this.cur = e; } return e; }
  room(v) { if (this.nv + v > NV) this.flush(); }
  // ---- 座標
  save() { this.st.push(this.m.slice()); } restore() { this.m = this.st.pop(); }
  translate(x, y) { const m = this.m; m[4] += m[0] * x + m[2] * y; m[5] += m[1] * x + m[3] * y; }
  rotate(r) { const m = this.m, c = Math.cos(r), s = Math.sin(r), [a, b, d, e] = m; m[0] = a * c + d * s; m[1] = b * c + e * s; m[2] = d * c - a * s; m[3] = e * c - b * s; }
  scale(x, y = x) { const m = this.m; m[0] *= x; m[1] *= x; m[2] *= y; m[3] *= y; }
  v(x, y, u, v, c, k) { const m = this.m, i = this.nv++ * 6, F = this.F; F[i] = m[0] * x + m[2] * y + m[4]; F[i + 1] = m[1] * x + m[3] * y + m[5]; F[i + 2] = u; F[i + 3] = v; this.U[i + 4] = c; this.U[i + 5] = k; }
  // ---- 形
  col(c, a = 1) { return (clamp(c[0], 0, 255) | (clamp(c[1], 0, 255) << 8) | (clamp(c[2], 0, 255) << 16) | (clamp(a) * 255 << 24)) >>> 0; }
  quad(a, b, c, d) { const I = this.I, i = this.ni; I[i] = a; I[i + 1] = b; I[i + 2] = c; I[i + 3] = b; I[i + 4] = d; I[i + 5] = c; this.ni += 6; }
  /** 絵を1枚。tint: 紙の色（かけ算）、fl: 白く光らせる強さ */
  spr(n, x = 0, y = 0, s = 1, r = 0, sx = 1, sy = 1, a = 1, tint = WHITE, fl = 0) {
    const e = this.use(n); if (!e || a <= 0) return; this.room(4); const R = e.R, c = this.col(tint, a), k = (clamp(fl) * 255 << 8) >>> 0, o = this.nv; this.save(); this.translate(x, y); if (r) this.rotate(r); this.scale(s * sx, s * sy);
    this.v(R[0], R[1], 0, 0, c, k); this.v(R[0] + R[2], R[1], 1, 0, c, k); this.v(R[0], R[1] + R[3], 0, 1, c, k); this.v(R[0] + R[2], R[1] + R[3], 1, 1, c, k); this.quad(o, o + 1, o + 2, o + 3); this.restore();
  }
  /** 絵を格子に切って、f(x, y, out) で曲げる */
  mesh(n, nx, ny, f, a = 1, tint = WHITE, fl = 0) {
    const e = this.use(n); if (!e) return; this.room((nx + 1) * (ny + 1)); const R = e.R, c = this.col(tint, a), k = (clamp(fl) * 255 << 8) >>> 0, o = this.nv, q = [0, 0];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { f(R[0] + R[2] * i / nx, R[1] + R[3] * j / ny, q); this.v(q[0], q[1], i / nx, j / ny, c, k); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const b = o + j * (nx + 1) + i; this.quad(b, b + 1, b + nx + 1, b + nx + 2); }
  }
  /** 細い紙の帯。P: [x, y, x, y, …]、w: 半分の太さ（数か、0〜1 → 太さ の関数）、c: 色。mode 3 は影 */
  strip(P, n, w, c, a = 1, mode = 1, round = 128) {
    this.room(n * 2); const o = this.nv, hw = typeof w === 'number' ? w : 0, C = this.col(c, a); let L = 0;
    for (let i = 0; i < n; i++) {
      const i0 = Math.max(0, i - 1) * 2, i1 = Math.min(n - 1, i + 1) * 2, x = P[i * 2], y = P[i * 2 + 1]; let dx = P[i1] - P[i0], dy = P[i1 + 1] - P[i0 + 1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d; if (i) L += Math.hypot(x - P[i * 2 - 2], y - P[i * 2 - 1]);
      const h = hw || w(i / (n - 1)), k = (mode | round << 8 | Math.min(255, h * 8) << 16) >>> 0; this.v(x - dy * h, y + dx * h, L, 1, C, k); this.v(x + dy * h, y - dx * h, L, -1, C, k); if (i) { const b = o + i * 2; this.quad(b - 2, b - 1, b, b + 1); }
    }
  }
  /** 部品をならべた1枚の、i 番めのます（C: ますの大きさ、cols: 横の数）。(ox, oy) が原点になる。dy は回したあとのずらし */
  cell(n, C, cols, i, x = 0, y = 0, s = 1, r = 0, sx = 1, sy = 1, a = 1, tint = WHITE, fl = 0, ox = 0, oy = 0, dy = 0) {
    const e = this.use(n); if (!e || a <= 0) return; this.room(4); const R = e.R, X = i % cols * C, Y = Math.floor(i / cols) * C, u0 = (X - R[0]) / R[2], v0 = (Y - R[1]) / R[3], u1 = u0 + C / R[2], v1 = v0 + C / R[3], c = this.col(tint, a), k = (clamp(fl) * 255 << 8) >>> 0, o = this.nv, h = C / 2; this.save(); this.translate(x, y); if (r) this.rotate(r); if (dy) this.translate(0, dy); this.scale(s * sx, s * sy);
    this.v(-h - ox, -h - oy, u0, v0, c, k); this.v(h - ox, -h - oy, u1, v0, c, k); this.v(-h - ox, h - oy, u0, v1, c, k); this.v(h - ox, h - oy, u1, v1, c, k); this.quad(o, o + 1, o + 2, o + 3); this.restore();
  }
  /** 絵の一部 (X, Y, w, h) を、(x, y, W, H) へ */
  part(n, X, Y, w, h, x, y, W, H, a = 1, tint = WHITE, fl = 0) { const e = this.use(n); if (!e) return; this.room(4); const R = e.R, u0 = (X - R[0]) / R[2], v0 = (Y - R[1]) / R[3], u1 = u0 + w / R[2], v1 = v0 + h / R[3], c = this.col(tint, a), k = (clamp(fl) * 255 << 8) >>> 0, o = this.nv; this.v(x, y, u0, v0, c, k); this.v(x + W, y, u1, v0, c, k); this.v(x, y + H, u0, v1, c, k); this.v(x + W, y + H, u1, v1, c, k); this.quad(o, o + 1, o + 2, o + 3); }
  /** 色の面。上 c から下 d へ。紙の目つき */
  fade(x, y, w, h, c, d, a = 1) { this.room(4); const o = this.nv, A = this.col(c, a), B = this.col(d, a), k = 6; this.v(x, y, x, y, A, k); this.v(x + w, y, x + w, y, A, k); this.v(x, y + h, x, y + h, B, k); this.v(x + w, y + h, x + w, y + h, B, k); this.quad(o, o + 1, o + 2, o + 3); }
  fill(x, y, w, h, c, a = 1) { this.fade(x, y, w, h, c, c, a); }
  /** 紙の丸 */
  disc(x, y, r, c, a = 1) { this.round(x, y, r, r, c, a, 5); }
  round(x, y, rx, ry, c, a, mode) { this.room(4); const o = this.nv, C = this.col(c, a), k = mode; this.v(x - rx, y - ry, -1, -1, C, k); this.v(x + rx, y - ry, 1, -1, C, k); this.v(x - rx, y + ry, -1, 1, C, k); this.v(x + rx, y + ry, 1, 1, C, k); this.quad(o, o + 1, o + 2, o + 3); }
  /** やわらかい光 */
  glow(x, y, r, c, a = 1) { this.round(x, y, r, r, c, a, 2); }
  shade(x, y, rx, ry, a = .3) { this.round(x, y, rx, ry, [34, 18, 40], a, 4); }
}

// ---------------------------------------------------------------- 絵の共通の部分
/** 絵の中の座標は、まん中が (0, 0)。壁では横 393 がもとの絵の横はば。q: 0 壁にかかっている 〜 1 画面いっぱい */
class Pic {
  constructor(host) { this.host = host; this.t = 0; this.q = 0; this.co = new Co(); this.p = []; this.idle = 0; this.F = new Map(); this.played = 0; this.init?.(); }
  get hh() { return V.h / 2; }
  /** 案内の手がさしてよい、いちばん上。これより上は、ボタンのとなり */
  get yTop() { return V.top + 92 - V.h / 2; }
  L(a, b) { const q = this.q; return [lerp(a[0], b[0], q), lerp(a[1], b[1], q), lerp(a[2] ?? 1, b[2] ?? 1, q)]; }
  tick(dt) { this.t += dt; this.idle += dt; this.co.update(dt); for (const p of this.p) { p.t += dt; p.vy += (p.g ?? 0) * dt; if (p.dr) { const d = Math.exp(-dt * p.dr); p.vx *= d; p.vy *= d; } p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.w * dt; } this.p = this.p.filter(p => p.t < p.life); this.bed(dt); this.update(dt); }
  leave() { this.song?.stop(); this.song = null; }
  /** 絵の中にいる間、うすく流れる伴奏。切れ目の曲の間は引っこむ */
  bed(dt) { const on = this.q > .9 && !this.host.live?.out; if (on && !this.song && this.tune) { const s = this.tune(); this.song = new Song({ mel: [[null, s.meter * s.chords.length]], ...s }, { loop: true, v: 0 }).start(.3); } if (!this.song) return; this.song.v += ((on && !this.busy ? 1 : 0) - this.song.v) * Math.min(1, dt * 1.6); this.song.update(); if (!on && this.song.v < .03) this.leave(); }
  /** 小さな紙きれ */
  bit(n, x, y, o = {}) { if (this.p.length < 160) this.p.push({ n, x, y, vx: 0, vy: 0, r: rnd(TAU), w: rnd(-5, 5), s: 1, t: 0, life: 1.2, ...o }); }
  bits(g) { for (const p of this.p) g.spr(p.n, p.x, p.y, p.s * (p.grow ? ease.out(clamp(p.t / p.grow)) : 1), p.r, p.flip ? Math.cos(p.t * p.flip) || .02 : 1, 1, clamp((p.life - p.t) * (p.out ?? 5)), p.c || WHITE); }
  /** 1回の遊びの切れ目。true なら、もうおしまい */
  finish() { this.played = 0; return this.host.breath(); }
  talk(id, wait = 0) { if (this.said === id || talkLeft()) return; this.said = id; this.co.run((function* () { yield wait; say(id); })()); }
}

// 伴奏の和音 [低い音, 上の音…]
const C_ = [48, 60, 64, 67], A_ = [45, 60, 64, 69], F_ = [41, 60, 65, 69], G_ = [43, 59, 62, 67], D_ = [38, 62, 65, 69];
// ================================================================ 1. 北斎「神奈川沖浪裏」
const K = 1.9, SEA = [62, 64, 67, 69, 71, 74, 76, 79, 81, 83, 86];
class Wave extends Pic {
  static key = 'wav'; static size = [393, 267]; static frame = 'f_wood'; static tone = '#264A7C';
  static falls = 'drop'; piece(g, i) { g.spr('gal/wav_d' + i % 3, 0, 0, .9, i); }
  static kana = 'おおきな なみ'; static told = 'ga_t_nami'; static title = '神奈川沖浪裏'; static by = '葛飾北斎　1831年ごろ';
  static files = ['sky', 'body', 'foam', 'fuji', 's0', 's1', 's2', 'boat', 'man0', 'man1', 'd0', 'd1', 'd2', 'b0', 'b1', 'whale'].map(n => 'gal/wav_' + n);
  static sounds = ['ashino', 'ashami', 'harp', 'mari', 'fx_ataiko', 'fx_akatsu', 'fx_bsplash', 'fx_cspl', 'fx_awhoosh', 'fx_ahop', 'fx_gnami', 'fx_gzabun', 'ga_zabun', 'ga_kujira', 'ga_t_nami'];
  static motif = [[0, 'ashino', 74, .3, .4], [.42, 'ashino', 76, .3, .3], [.74, 'ashino', 79, .32, 1.2], [.74, 'ashami', 67, .4], [.74, 'harp', 55, .35]];
  init() {
    this.a = sp(0); this.h = sp(0); this.pull = 0; this.old = null; this.rise = 1; this.sw = sp(0); this.n = 0; this.red = 0; this.bump = [];
    this.boats = [{ w: [325 - 196.5, 170 - 133.5, .50], b: [116, 98, .92], z: 0, n: 5 }, { w: [22 - 196.5, 176 - 133.5, .44], b: [-150, 150, .74], z: 1, n: 3 }, { w: [178 - 196.5, 219 - 133.5, .54], b: [52, 262, 1.08], z: 2, n: 5 }].map((b, i) => ({ ...b, y: sp(0), r: sp(0), m: Array.from({ length: b.n }, () => sp(0)), i }));
    this.next = rnd(1, 2); this.hits = 0; this.held = 0;
  }
  /** 波を曲げる。くぼみのまん中を軸に、波がしらほど大きく回す */
  warp(A, H, x0, y0, s, lag = 0, flut = 0) {
    const ex = 163 * K, ey = 128 * K, by = 226 * K, t = this.t; return (x, y, o) => {
      let dx = x - ex, dy = y - ey, f = Math.atan2(dy, dx), r = Math.hypot(dx, dy), w = f < 0 ? clamp((f + Math.PI) / 2.75) : f < .9 ? 1 - clamp((f - .15) / .75) : 0; w = w * w * (3 - 2 * w);
      const q = f + (A - lag * (1 - w)) * w; r *= 1 + (Math.sin(f * 5 - t * 1.7) * .010 + Math.sin(f * 11 + t * 2.3) * .006) * w; if (flut) r += Math.sin(f * 26 + t * 5.2) * 1.6 * w * clamp((205 - r) / 60); dx = Math.cos(q) * r; dy = Math.sin(q) * r;
      let X = ex + dx, Y = ey + dy; if (Y < by) { const u = (by - Y) / by; Y = by - (by - Y) * (1 + H); X += H * 70 * u * u; } o[0] = x0 + X * s; o[1] = y0 + Y * s;
    };
  }
  sea(x) { let y = Math.sin(x * .016 + this.t * 1.1) * 5 + Math.sin(x * .031 - this.t * .8) * 3; for (const b of this.bump) { const d = (x - b.x) / b.w; y -= b.h * Math.exp(-d * d) * clamp(b.t * 5) * Math.exp(-b.t * 1.1); } return y; }
  down(x, y, f) {
    this.idle = 0; this.F.set(f.id, f); f.d.y0 = y; fx('bsplash', { v: .5, rate: rnd(.95, 1.15) }); note('ashami', pick(SEA.slice(0, 6)), { v: .55 }); note('harp', pick(SEA.slice(2, 8)), { v: .4, t: .03 }); this.spray(x, y, 7, 170);
    const fu = this.L([253 - 196.5, 178 - 133.5, .52], [56, 40, .94]); if (Math.hypot(x - fu[0], y - fu[1]) < 44) { this.red = 1; fx('ataiko', { v: .5, rate: .7 }); note('ashino', 86, { v: .4, dur: 1.2 }); f.d.nw = 1; return; }
    const b = this.boats.find(b => { const [X, Y, s] = this.L(b.w, b.b); return Math.abs(x - X) < 104 * s + 12 && Math.abs(y - Y + 6) < 40 * s + 14; }); if (b) { this.toss(b, 260); f.d.nw = 1; fx('ahop', { v: .4 }); this.phrase(3); return; }
    this.h.v += 1.6; this.a.v -= .8; this.boats.forEach(b => { b.y.v -= 40; b.r.v += rnd(-1, 1); }); if (++this.hits >= 3) this.crash();
  }
  move(x, y, f) { if (f.d.nw) return; f.d.pull = clamp((f.d.y0 - y) / 150, -.3, 1); if (Math.random() < .12) this.spray(x, y, 1, 120); this.idle = 0; }
  up(x, y, f) { this.F.delete(f.id); if (!f.d.nw && !this.busy) { this.crash(); } }
  spray(x, y, n, v) { for (let i = 0; i < n; i++) { const a = rnd(-Math.PI, 0), q = rnd(.4, 1) * v; this.bit('gal/wav_d' + (i % 3), x, y, { vx: Math.cos(a) * q, vy: Math.sin(a) * q * 1.3, g: 620, life: rnd(.6, 1.1), s: rnd(.6, 1.5) }); } }
  toss(b, v) { b.y.v -= v; b.r.v += rnd(-3, 3); b.m.forEach((m, i) => { m.v -= rnd(60, 150); }); }
  phrase(n) { let k = 4 + Math.floor(rnd(4)), t = .12; for (let i = 0; i < n; i++) { const d = pick([.3, .3, .6]); note('ashino', SEA[clamp(k, 3, 10)], { v: .34, t, dur: d * 1.1 }); t += d; k += pick([-2, -1, 1, 2]); } }
  /** 波がせり上がり、くずれて、つぎの波が来る */
  crash() {
    if (this.busy) return; this.busy = 1; this.hits = 0; this.held = 0; this.co.run((function* () {
      this.phrase(3); fx('akatsu', { v: .35 }); const a0 = this.a.x, h0 = this.h.x; yield* tween(.30, p => { this.a.x = lerp(a0, -.30, p); this.h.x = lerp(h0, .26, p); }, ease.io); fx('ataiko', { v: .7 });
      yield* tween(.40, p => { this.a.x = lerp(-.30, 1.55, p); this.h.x = lerp(.26, -.30, p); }, ease.in); const [X, Y, s] = this.L([-196.5, -133.5, 1 / K], [-349, -369, 1.15]), x = X + 232 * K * s, y = Y + 196 * K * s;
      this.n++; fx('gzabun', { v: .8, rate: rnd(.94, 1.08) }); fx('cspl', { v: .3 }); fx('ataiko', { v: .9, rate: .8 }); if (this.q > .5 && this.n === 1) this.talk('ga_zabun', .05); this.spray(x, y, 26, lerp(260, 520, this.q)); for (let i = 0; i < 9; i++) this.bit('gal/wav_b' + (i % 2), x + rnd(-70, 60) * s, y + rnd(-10, 20) * s, { vx: rnd(-160, 190) * s, vy: rnd(-260, -60) * s, g: 420, dr: 1.2, life: rnd(.7, 1.15), s: rnd(.7, 1.5) * s, grow: .16, w: rnd(-3, 3), out: 3 });
      this.bump.push({ x: x + 20, h: 46, w: 90, v: 230, t: 0 }, { x: x - 40, h: 30, w: 80, v: -170, t: 0 }); this.boats.forEach((b, i) => this.co.run((function* () { yield [.12, .34, .06][i]; this.toss(b, 330); }).bind(this)()));
      this.old = { a: 1.55, h: -.30, y: 0 }; const o = this.old; this.a.x = -.55; this.h.x = .1; this.a.v = this.h.v = 0; this.rise = 0; this.co.run((function* () { yield* tween(.66, p => { o.y = p * 1.75; o.a = 1.55 + p * .4; }, ease.in); this.old = null; }).bind(this)()); yield .26; this.co.run(tween(1.05, p => { this.rise = p; }, ease.out)); yield .72; this.busy = 0;
      if (this.q > .5 && this.n % 6 === 0) this.whale();
    }).bind(this)());
  }
  /** くじらが、波のくぼみを左へとびこえる */
  whale() { if (this.wh) return; this.wh = { t: 0 }; fx('awhoosh', { v: .3, rate: .8 }); note('ashino', 69, { v: .4, dur: .5 }); note('ashino', 81, { v: .45, t: .4, dur: 1.4 }); this.co.run((function* () { yield .5; if (this.q > .5) this.talk('ga_kujira'); yield 1.15; const [x, y] = this.whAt(1.72); fx('gzabun', { v: .5, rate: 1.2 }); fx('ataiko', { v: .6 }); this.spray(x, y, 18, 380); this.boats.forEach(b => this.toss(b, 180)); yield 2; if (this.q > .5) this.finish(); }).bind(this)()); }
  whAt(t) { const u = t / 1.9, q = this.q, x = lerp(lerp(96, 210, q), lerp(-86, -120, q), u), y = lerp(70, 210, q) - Math.sin(clamp(u) * Math.PI) * lerp(118, 350, q); return [x, y, lerp(.42, 1.05, q)]; }
  update(dt) {
    // 持ち上げたままでも、いつかは、こらえきれずにくずれる
    this.held = this.pull > .2 && !this.busy ? this.held + dt : 0; if (this.held > 2.4) this.crash();
    let pull = 0; for (const f of this.F.values()) if (!f.d.nw) pull = Math.max(pull, .35 + (f.d.pull || 0)); this.pull += (pull - this.pull) * Math.min(1, dt * 6);
    if (!this.busy || this.rise < 1 && this.rise > 0) { spring(this.a, Math.sin(this.t * .9) * .035 - this.pull * .42, 1.1, .55, dt); spring(this.h, Math.sin(this.t * .9 + 1) * .018 + this.pull * .34, 1.2, .5, dt); }
    for (const b of this.bump) { b.t += dt; b.x += b.v * dt; } this.bump = this.bump.filter(b => b.t < 3.5); this.red = Math.max(0, this.red - dt * .28); if (this.wh && (this.wh.t += dt) > 1.95) this.wh = null;
    for (const b of this.boats) { const [x] = this.L(b.w, b.b), y = this.sea(x), sl = (this.sea(x + 24) - this.sea(x - 24)) / 48; const k = b.y; k.v += (Math.max(-60, (y - k.x) * 60) - k.v * 3.2) * dt; if (k.x < y - 1) k.v += 520 * dt; k.x += k.v * dt; spring(b.r, sl * 1.2, 1.6, .3, dt); b.m.forEach((m, i) => { m.v += (-m.x * 190 - m.v * 6) * dt; m.x += m.v * dt; if (m.x > 5) { m.x = 5; m.v *= -.3; } }); }
    if (this.q > .5 && (this.nami = (this.nami ?? .5) - dt) < 0) { this.nami = 5.6; fx('gnami', { v: .34, rate: rnd(.92, 1.06) }); if (!this.busy) { fx('ataiko', { v: .16, rate: .7, t: 2.4 }); if (this.idle > 4) this.phrase(4); } }
    this.next -= dt; if (this.next < 0) { this.next = rnd(2.4, 4); if (!this.busy && this.idle > 1.5) { this.h.v += .25; const [x, y, s] = this.L([-196.5, -133.5, 1 / K], [-349, -369, 1.15]); for (let i = 0; i < 5; i++) this.bit('gal/wav_d' + (i % 3), x + rnd(196, 232) * K * s, y + rnd(66, 108) * K * s, { vx: rnd(20, 110), vy: rnd(-70, 10), g: 150, dr: .8, life: rnd(1, 1.8), s: rnd(.7, 1.3) * lerp(.6, 1, this.q), out: 2 }); } }
  }
  boat(g, b) {
    const [x, y, s] = this.L(b.w, b.b), t = this.t; g.save(); g.translate(x, y + b.y.x * s * 1.1); g.scale(b.i === 1 ? -s : s, s); g.rotate(b.r.x + Math.sin(t * .9 + b.i * 2) * .03); b.m.forEach((m, i) => { const X = (i - (b.n - 1) / 2) * 27, lean = Math.sin(t * 1.8 + i * .5 + b.i) * .10; g.spr('gal/wav_man' + (i % 2), X, 1 + (X / 100) ** 2 * -9 + m.x * .8, .98, lean); }); g.spr('gal/wav_boat', 0, 0); g.restore();
  }
  draw(g) {
    const q = this.q, t = this.t, L = (a, b) => this.L(a, b); g.spr('gal/wav_sky', -214, lerp(-262, -440, q), 1, 0, 1.09, lerp(.72, 1, q));
    // もとの版画の左上にある、題と名前
    if (q < .5) { g.paint('wav/t', [-2, -2, 40, 84], 5, c => { c.fillStyle = '#EFE3C4'; c.strokeStyle = '#3B3430'; c.lineWidth = .8; c.fillRect(14, 0, 22, 78); c.strokeRect(14, 0, 22, 78); c.strokeRect(15.6, 1.6, 18.8, 74.8); c.fillStyle = '#2B2624'; c.textAlign = 'center'; const v = (s, x, y, z, d) => { c.font = `600 ${z}px "Hiragino Mincho ProN","Yu Mincho",serif`; [...s].forEach((m, i) => c.fillText(m, x, y + i * d)); }; v('冨嶽三十六景', 29.6, 10.5, 7, 7.9); v('神奈川沖', 20.6, 12, 7, 8.2); v('浪裏', 20.6, 47, 7, 8.2); v('北斎改為一筆', 6.6, 14, 6.4, 7.6); }); g.spr('wav/t', lerp(-190, -186, q), -128, .74, 0, 1, 1, clamp(1 - q * 3)); }
    { const [x, y, s] = L([253 - 196.5, 178 - 133.5, .52], [56, 40, .94]), r = this.red; if (r > 0) g.glow(x + 6 * s, y - 40 * s, 150 * s, [255, 150, 80], Math.min(1, r * 2) * .5); g.spr('gal/wav_fuji', x, y, s, 0, 1, 1, 1, mixc(WHITE, [255, 120, 92], Math.min(1, r * 2))); if (r > 0) g.spr('gal/wav_fuji', x, y, s, 0, 1, 1, Math.min(1, r * 2) * .55, [255, 120, 92], .18); }
    // 水平線までの、遠くの海。富士山のすそと下のふちを、波がどう動いても必ずかくす
    { const [, y, s] = L([0, 178 - 133.5, .52], [0, 40, .94]), h = y + 40.4 * s; g.fade(-260, h, 520, V.h, [104, 134, 164], [36, 68, 116]); g.fill(-260, h - .5, 520, 1.1, [214, 226, 226], .8); if (q > .02) this.roll(g, 'gal/wav_s2', lerp(-60, -186, q), lerp(150, 38, q), lerp(.4, .80, q), 6); }
    const base = L([-196.5, -133.5, 1 / K], [-349, -369, 1.15]);
    { const [x, y, s] = L([-196.5, -133.5, 1 / K], [-470, -178, .95]); this.roll(g, 'gal/wav_s0', x, y, s, 1); } this.boat(g, this.boats[0]);
    const big = (a, h, dx, dy, al) => { const [x, y, s] = base; g.mesh('gal/wav_body', 26, 26, this.warp(a, h, x + dx, y + dy, s), al); g.mesh('gal/wav_foam', 44, 20, this.warp(a, h, x + dx, y + dy, s, .05 + this.a.v * .05, 1), al); };
    if (this.rise > 0) { const p = 1 - this.rise; big(this.a.x, this.h.x, -330 * p * base[2], 250 * p * base[2], 1); } if (this.old) big(this.old.a, this.old.h, 40 * this.old.y * base[2], 330 * this.old.y * base[2], 1);
    const w = this.wh; if (w) { const [x, y, s] = this.whAt(w.t), [x2, y2] = this.whAt(w.t + .02); g.shade(x + 8, y + 16, 84 * s, 40 * s, .22); g.spr('gal/wav_whale', x, y, s * (1 + Math.sin(w.t * 9) * .02), Math.atan2(y2 - y, x2 - x) - Math.PI); }
    this.boat(g, this.boats[1]); { const [x, y, s] = L([-196.5, -133.5, 1 / K], [-327, -169, 1.15]); this.roll(g, 'gal/wav_s1', x, y, s, 2); } this.boat(g, this.boats[2]);
    { const [x, y, s] = L([-184, 92, .74], [-250, 268, 1.0]); this.roll(g, 'gal/wav_s2', x, y, s, 3); } if (q > .02) { this.roll(g, 'gal/wav_s2', lerp(-206, -190, q), lerp(150, 330, q), lerp(.6, 1.12, q), 4, -1); this.roll(g, 'gal/wav_s2', lerp(-206, -300, q), lerp(190, 392, q), lerp(.7, 1.3, q), 5); }
    this.bits(g);
  }
  /** 手前の波。ゆっくり左右と上下に動き、うねりが通ると持ち上がる */
  roll(g, n, x, y, s, k, flip = 1) { const t = this.t, dx = Math.sin(t * .7 + k * 1.7) * 7 * s, dy = Math.sin(t * .95 + k * 2.3) * 4 * s; g.mesh(n, 24, 4, (X, Y, o) => { const wx = x + dx + (flip < 0 ? 460 - X : X) * s, u = clamp(1 - Y / 500); o[0] = wx; o[1] = y + dy + Y * s + (this.sea(wx) * .8) * s * u; }); }
}

// ================================================================ 2. ゴッホ「ひまわり」
/** [横, 縦（0〜1）, 花の種類（0〜2 芯のある花 / 3, 4 八重）, 大きさ] */
const HEADS = [[.53, .125, 0, 1.0], [.325, .175, 3, .94], [.735, .175, 1, 1.02], [.185, .30, 1, .96], [.425, .295, 4, 1.02], [.635, .305, 2, 1.04], [.845, .31, 3, .92], [.115, .455, 0, .86], [.315, .435, 2, 1.0], [.535, .445, 3, 1.06], [.745, .45, 0, 1.0], [.905, .475, 1, .84], [.43, .565, 4, .92]];
const PENT = [57, 60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84, 86];
class Sun extends Pic {
  static key = 'sun'; static size = [393, 498]; static frame = 'f_gold'; static tone = '#E9CC62';
  static falls = 'leaf'; piece(g, i) { g.cell('gal/sun_set', 64, 6, i % 6, 0, 2, .62, 0); }
  static kana = 'ひまわり'; static told = 'ga_t_himawari'; static title = 'ひまわり'; static by = 'フィンセント・ファン・ゴッホ　1888年';
  static files = ['set', 'vase', 'wall', 'table'].map(n => 'gal/sun_' + n);
  static sounds = ['harp', 'aacc', 'mbox', 'aflu', 'fx_bpetal', 'fx_bbloom', 'fx_bflap', 'fx_bwood', 'fx_ka', 'fx_ghachi', 'ga_saita', 'ga_hachi', 'ga_t_himawari'];
  static motif = [60, 64, 67, 72, 76].map((m, i) => [i * .11, 'harp', m, .34]).concat([[.6, 'aacc', 79, .22, .5]]);
  tune() { return { bpm: 96, meter: 3, chords: [C_, C_, F_, C_, A_, D_, G_, G_], acc: ([b, x, y, z]) => [[0, 'harp', b, 1, .22], [1, 'harp', x, 1, .11], [1, 'harp', y, 1, .10], [2, 'harp', y, 1, .10], [2, 'harp', z, 1, .11]] }; }
  init() {
    const L = HEADS.map((h, i) => i).sort((a, b) => HEADS[a][0] - HEADS[b][0]), shut = new Set(shuffle([1, 3, 5, 6, 8, 10, 11, 12]).slice(0, 5));
    this.H = HEADS.map(([u, v, k, s], i) => ({ i, u, v, k, s, n: PENT[L.indexOf(i)], o: shut.has(i) ? .0 : 1, to: shut.has(i) ? 0 : 1, sp: sp(rnd(TAU)), sz: sp(1), tx: sp(0), ty: sp(0), x: 0, y: 0, P: Array.from({ length: 32 }, () => [Math.floor(rnd(6)), rnd(.86, 1.12), rnd(-.09, .09), rnd()]) }));
    this.bee = null; this.gust = sp(0); this.come = rnd(9, 14);
  }
  place(h) { const q = this.q, bt = -V.h / 2 + V.top + 108, bb = V.h * .075, a = [(h.u - .5) * 393, (h.v - .5) * 498, h.s * .90], b = [(h.u - .5) * 366, lerp(bt, bb, (h.v - .125) / .44), h.s * 1.16 * clamp(V.h / 830, .88, 1)]; [h.x, h.y, h.r] = this.L(a, b); }
  near(x, y) { let b = null, d = 74 * (this.q > .5 ? 1.1 : .9); for (const h of this.H) { const e = Math.hypot(x - h.x, y - h.y); if (e < d) { d = e; b = h; } } return b; }
  down(x, y, f) { this.idle = 0; this.F.set(f.id, f); f.d.x = x; f.d.y = y; const b = this.bee; if (b && Math.hypot(x - b.x, y - b.y) < 40) { b.x += rnd(-90, 90); b.y -= 90; fx('ghachi', { v: .5, rate: 1.2 }); note('mbox', 84, { v: .4 }); note('mbox', 88, { v: .4, t: .09 }); this.talk('ga_hachi', .1); return; } const h = this.near(x, y); f.d.h = h; if (h) this.sing(h, 1); else { this.gust.v += (x < 0 ? 1 : -1) * 5; if (y > this.H[12].y + 40) { fx('ka', { v: .4 }); this.H.forEach(h => { h.sz.v += rnd(1, 3); }); note('harp', 45, { v: .5 }); } else { fx('bflap', { v: .35 }); note('harp', pick(PENT), { v: .35 }); this.H.forEach(h => { h.tx.v += rnd(-4, 4); }); } } }
  move(x, y, f) { this.idle = 0; f.d.x = x; f.d.y = y; const h = this.near(x, y); if (h && h !== f.d.h) { f.d.h = h; this.sing(h, .8); } }
  up(x, y, f) { this.F.delete(f.id); }
  sing(h, v) {
    note('harp', h.n, { v: .62 * v }); note('aacc', h.n, { v: .30 * v, dur: .38 }); if (h.n < 69) note('harp', h.n + 12, { v: .2, t: .05 }); h.sz.v += 4.4 + 3.6 * v; h.sp.v = Math.min(15, h.sp.v + (h.o > .6 ? 11 : 4)); this.gust.v += (h.x < 0 ? -1 : 1) * 1.6;
    if (h.to < 1) { h.to = 1; fx('bbloom', { v: .5, rate: rnd(.95, 1.1) }); this.played++; if (this.H.every(h => h.to)) this.full(); } else { fx('bpetal', { v: .35, rate: rnd(.9, 1.2) }); for (let i = 0; i < 7; i++) this.leafOff(h); }
    for (const o of this.H) if (o !== h) { const d = Math.hypot(o.x - h.x, o.y - h.y), k = 7.5 * v * clamp(1.25 - d / 260); o.tx.v += (o.x - h.x) / d * k; o.ty.v += (o.y - h.y) / d * k; o.sz.v += k * .30; }
  }
  leafOff(h) { const a = rnd(TAU); this.bit(Math.floor(rnd(6)), h.x + Math.cos(a) * 40 * h.r, h.y + Math.sin(a) * 40 * h.r, { vx: Math.cos(a) * 60 + rnd(-30, 30), vy: -rnd(20, 90), g: 130, dr: 1.4, w: rnd(-3, 3), life: rnd(1.6, 2.6), s: h.r * .8, flip: rnd(2, 5), out: 3 }); }
  bits(g) { for (const p of this.p) g.cell('gal/sun_set', 64, 6, p.n, p.x + Math.sin(p.t * 3 + p.vx) * 6, p.y, p.s, p.r, Math.cos(p.t * p.flip) || .02, 1, clamp((p.life - p.t) * p.out)); }
  /** みんな さいた。花が左から順に歌い、はちが来る */
  full() {
    if (this.busy) return; this.busy = 1; this.co.run((function* () {
      yield .9; this.n = (this.n || 0) + 1; if (this.q > .5 && this.n % 2) this.talk('ga_saita'); const O = [...this.H].sort((a, b) => a.n - b.n), T = [[3, 1], [5, 1], [7, 1], [9, 1.5], [7, .5], [8, 1], [6, 1], [5, 1], [3, 1], [4, 1.5], [6, .5], [5, 2]]; this.bee = { t: 0, x: -260, y: -120, k: 0, to: this.H[4] }; fx('ghachi', { v: .4 }); if (this.q > .5 && this.n % 2 === 0) this.talk('ga_hachi', .3);
      for (const [k, d] of T) { const h = O[k]; note('aacc', h.n, { v: .5, dur: d * .34 }); note('harp', h.n, { v: .6 }); note('harp', [53, 57, 60, 48][k % 4], { v: .3 }); h.sz.v += 6; h.sp.v += 5; if (Math.random() < .5) this.leafOff(h); this.bee.to = h; yield d * .36; }
      this.H.forEach(h => { h.sp.v = 10; h.sz.v += 4; for (let i = 0; i < 3; i++) this.leafOff(h); }); [60, 64, 67, 72].forEach((m, i) => note('harp', m, { v: .5, t: i * .06 })); yield 1.4; if (this.q > .5 && this.finish()) return; yield 1.2; this.bee.to = null; for (const h of shuffle(this.H).slice(0, 7)) { h.to = 0; yield .12; } yield 1.5; this.busy = 0;
    }).bind(this)());
  }
  update(dt) {
    spring(this.gust, 0, .7, .22, dt); for (const h of this.H) { this.place(h); h.o += clamp(h.to - h.o, -dt * .9, dt * 1.5); spring(h.sz, 1, 2.6, .32, dt); h.sp.x += h.sp.v * dt; h.sp.v *= Math.exp(-dt * 2.2); let tx = Math.sin(this.t * .8 + h.i) * .10 + this.gust.x * .5 + (h.u - .5) * .85, ty = .12 * (1 - h.o) + Math.sin(this.t * .63 + h.i * 2) * .07 + (h.v - .33) * .7; for (const f of this.F.values()) { const dx = f.d.x - h.x, dy = f.d.y - h.y, d = Math.hypot(dx, dy) + 30, k = clamp(1.4 - d / 260) * .8; tx += dx / d * k; ty += dy / d * k; } spring(h.tx, tx, 1.8, .5, dt); spring(h.ty, ty, 1.8, .5, dt); }
    // 遊んでいる間も、ときどき、はちが1ぴき通っていく
    if (!this.busy && !this.bee && this.q > .5 && (this.come -= dt) < 0) { this.come = rnd(16, 26); this.bee = { t: 0, x: 250, y: -200, to: pick(this.H.filter(h => h.to)) || this.H[0] }; fx('ghachi', { v: .3 }); this.co.run((function* () { const b = this.bee; for (let i = 0; i < 3; i++) { yield 2.2; if (this.busy) return; b.to = pick(this.H); b.to.sz.v += 2; } b.to = null; }).bind(this)()); }
    const b = this.bee; if (b) { b.t += dt; const t = b.to ? { x: b.to.x + Math.sin(b.t * 3) * 26, y: b.to.y - 58 * b.to.r + Math.cos(b.t * 4) * 9 } : { x: 330, y: -300 }; b.x += (t.x - b.x) * Math.min(1, dt * 3.2); b.y += (t.y - b.y) * Math.min(1, dt * 3.2); b.d = lerp(b.d ?? 1, t.x > b.x ? -1 : 1, Math.min(1, dt * 6)); if (!b.to && b.x > 260) this.bee = null; }
  }
  head(g, h) {
    const N = 'gal/sun_set', c = (i, x, y, s, r, sx, sy, a, t, fl) => g.cell(N, 64, 6, i, x, y, s, r, sx, sy, a, t, fl), o = h.o, tl = Math.min(.70, Math.hypot(h.tx.x, h.ty.x)), ta = Math.atan2(h.ty.x, h.tx.x), S = h.r * h.sz.x, pom = h.k > 2;
    g.save(); g.translate(h.x + h.tx.x * 10, h.y + h.ty.x * 10); const sh = lerp(.50, 1, o); g.shade(5 * S, 11 * S, 58 * S * sh, 56 * S * sh, .32); g.rotate(ta); g.scale(1 - tl * .52, 1); g.rotate(-ta); g.scale(S); const cx = Math.cos(ta) * tl * 9, cy = Math.sin(ta) * tl * 9; g.rotate(h.sp.x);
    c(11, 0, 0, lerp(1.02, 1.25, o), 0); const ring = (n, k0, r0, len, a0, tint) => { for (let i = 0; i < n; i++) { const [m, L, d, u] = h.P[k0 + i], e = ease.back(clamp(o * 1.7 - u * .7)), f = lerp(-.40, 1, e) * len * L; if (f < 0 !== this.fold) continue; const a = a0 + i * TAU / n + d, q = Math.abs(f) < .08 ? .08 * Math.sign(f || 1) : f; this.P(g, m, a, r0, q, lerp(.86, 1, e), e < .6 ? mixc([255, 246, 176], tint, clamp(e / .6)) : tint, (1 - clamp(e * 2)) * .16); } };
    const front = f => { this.fold = f; ring(17, 0, pom ? 14 : 13, pom ? .86 : 1.04, 0, [236, 214, 196]); ring(15, 17, pom ? 13 : 12, pom ? .72 : .84, .2, WHITE); }; front(false); if (pom) c(6 + h.k, 0, 0, lerp(.62, 1.06, o), .4); else { g.shade(1, 3, 24, 24, .22); c(6 + h.k, 0, 0, lerp(.72, h.k === 2 ? 1.06 : 1.1, o), .3); } front(true); if (o < .55) c(11, 0, 0, .74 * (1 - o * 1.8), .28, 1, 1, 1, [226, 236, 190]); g.restore();
  }
  P(g, m, a, r0, len, w, tint, fl) { g.cell('gal/sun_set', 64, 6, m, 0, 0, 1, a, w, len, 1, tint, fl, 0, 24, -r0); }
  draw(g) {
    const q = this.q, L = (a, b) => this.L(a, b); g.spr('gal/sun_wall', -215, -450, 1.095); { const [, y] = L([0, 134], [0, V.h / 2 - 158]); g.spr('gal/sun_table', -209, y, 1.04, 0, 1, 1.2); }
    const [vx, vy, vs] = L([0, 47, .95], [0, V.h * .075 + 84, 1.27 * clamp((V.h * .425 - 92) / 236, .8, 1)]); g.shade(vx + 40 * vs, vy + 160 * vs, 96 * vs, 18 * vs, .42); g.shade(vx + 26 * vs, vy + 90 * vs, 84 * vs, 92 * vs, .22);
    const st = this.st = this.st || new Float32Array(20); for (const h of this.H) { const mx = vx + (h.u - .5) * 44 * vs, my = vy + 8 * vs; for (let i = 0; i < 10; i++) { const t = i / 9, u = 1 - t; st[i * 2] = u * u * mx + 2 * u * t * lerp(mx, h.x, .25) + t * t * (h.x + h.tx.x * 10); st[i * 2 + 1] = u * u * my + 2 * u * t * lerp(my, h.y, .55) + t * t * h.y; } g.save(); g.translate(3, 5); g.strip(st, 10, 5 * h.r, [40, 24, 30], .26, 3); g.restore(); g.strip(st, 10, 3.2 * h.r, [122, 138, 64]); if (h.i % 3 === 0 || h.i === 7 || h.i === 11) { const t = .55, x = st[10], y = st[11], d = h.x > mx ? 1 : -1; g.cell('gal/sun_set', 64, 6, 12 + h.i % 2, x + d * 22 * h.r, y - 4, h.r * 1.1, d > 0 ? -.35 + Math.sin(this.t + h.i) * .06 : Math.PI + .35 + Math.sin(this.t + h.i) * .06, 1, d > 0 ? 1 : -1, 1, [226, 214, 190]); } }
    const O = this.O = this.O || [...this.H].sort((a, b) => a.v - b.v); for (const h of O) if (h.v < .5) this.head(g, h); g.spr('gal/sun_vase', vx, vy, vs, Math.sin(this.t * 2) * this.gust.x * .02); for (const h of O) if (h.v >= .5) this.head(g, h); this.bits(g);
    const b = this.bee; if (b) { g.save(); g.translate(b.x, b.y); g.scale((b.d < 0 ? -1 : 1) * .9 * Math.max(.3, Math.abs(b.d)), .9); g.rotate(Math.sin(b.t * 5) * .1); for (const s of [-1, 1]) g.cell('gal/sun_set', 64, 6, 15, 5 + s * 4, -8, 1.1, .5 * s + .4 + Math.sin(b.t * 46 + s) * .5, 1, 1, .8, WHITE, 0, 0, 14); g.cell('gal/sun_set', 64, 6, 14, 0, 0, 1); g.restore(); }
  }
  hint() { const h = this.H.find(h => !h.to && h.y > this.yTop + 20) || this.H[4]; return [h.x, h.y + 10]; }
}

// ================================================================ 3. ゴッホ「星月夜」
/** [横, 縦, 大きさ]。a: もとの絵（横 393・縦 314）、b: たて長の画面。0 は三日月、1 は明けの明星 */
const STAR = [[[.895, .15, 40], [.80, .185, 62]], [[.305, .515, 25], [.36, .555, 40]], [[.05, .07, 13], [.09, .225, 22]], [[.185, .20, 17], [.33, .235, 27]], [[.345, .075, 14], [.50, .115, 24]], [[.565, .115, 16], [.60, .27, 25]], [[.70, .245, 14], [.90, .385, 23]], [[.795, .36, 15], [.79, .555, 25]], [[.90, .46, 13], [.92, .585, 22]], [[.41, .23, 11], [.17, .33, 19]], [[.06, .40, 13], [.10, .47, 21]]];
/** うず [横, 縦, 半径, 向き, 引きこみ] */
const SWIRL = [[[.475, .40, 62, 1, .42], [.47, .405, 92, 1, .42]], [[.655, .475, 40, -1, .42], [.74, .475, 58, -1, .40]]];
const SNOTE = [60, 67, 72, 74, 76, 79, 81, 84, 86, 88, 91], STA_WIN = [[133, 76.2], [171, 73.1], [278, 67.2], [318, 62.7], [363, 60.2], [211.5, 56.5], [227.8, 81.3], [245.3, 81.3], [114, 109.3], [134, 109.3], [175, 106.8], [218.5, 115.8], [239.5, 115.8], [281, 101.3], [323, 97.9], [345, 97.9], [384, 92.8]];
const NP = 34, NS = 15;
class Star extends Pic {
  static key = 'sta'; static size = [393, 314]; static frame = 'f_gold'; static tone = '#24437C';
  static falls = 'star'; piece(g, i) { const c = [[247, 196, 48], [255, 246, 214], [240, 170, 40]][i % 3], P = new Float32Array(10); g.glow(0, 0, 21, [250, 222, 120], .5); for (let r = 0; r < 2; r++) for (let k = 0, n = 6 + r * 4; k < n; k++) { for (let j = 0; j < 5; j++) { const a = (k + r * .4 + (j / 4 - .5) * .72) / n * TAU; P[j * 2] = Math.cos(a) * (8.4 + r * 4.6); P[j * 2 + 1] = Math.sin(a) * (8.4 + r * 4.6); } g.strip(P, 5, t => 1.7 * Math.min(1, Math.min(t, 1 - t) * 5 + .4), r ? [246, 236, 190] : [246, 206, 92]); } g.disc(0, 0, 5.4, c); }
  static kana = 'ほしづきよ'; static told = 'ga_t_hoshi'; static title = '星月夜'; static by = 'フィンセント・ファン・ゴッホ　1889年';
  static files = ['cyp', 'hill', 'vil'].map(n => 'gal/sta_' + n);
  static sounds = ['mbox', 'bell', 'harp', 'pad', 'aflu', 'fx_sparkle', 'fx_awhoosh', 'fx_abrush', 'fx_crise', 'fx_gkaze', 'ga_kaze', 'ga_t_hoshi'];
  static motif = [84, 79, 76, 72, 79, 88].map((m, i) => [i * .17, 'mbox', m, .3]).concat([[0, 'pad', 60, .14, 1.6], [0, 'pad', 67, .12, 1.6]]);
  tune() { return { bpm: 66, meter: 4, chords: [C_, A_, F_, G_], acc: ([b, x, y, z], n) => [[0, 'pad', b + 12, 3.9, .10], [0, 'pad', y, 3.9, .09], [0, 'pad', z, 3.9, .08], [0, 'harp', b, 1, .20], [1.5, 'mbox', [x, y, z][n % 3] + 24, 1, .09], [2.5, 'mbox', [z, x, y][n % 3] + 12, 1, .08], [3.25, 'mbox', [y, z, x][n % 3] + 24, 1, .07]] }; }
  init() {
    this.hw = 1; this.S = STAR.map((s, i) => ({ i, a: s[0], b: s[1], on: 0, lit: 0, p: sp(1), rot: rnd(TAU), x: 0, y: 0, r: 0 })); this.wind = []; this.sw = [sp(0), sp(0)]; this.win = STA_WIN.map(() => ({ a: 0, to: 0 })); this.win[5].to = 1; this.shoot = null; this.cyp = sp(0); this.w0 = 0; this.rip = [];
  }
  // ---- 風の流れ。もとの絵と、たて長の画面の2つを先に計算しておき、間をなめらかにつなぐ
  field(c, x, y) {
    let vx = 1, vy = Math.sin(x * .017 / c.z + 1.1) * .55 + Math.sin(y * .03 / c.z) * .25; for (const s of c.w) { const dx = x - s[0], dy = y - s[1], r = Math.hypot(dx, dy) + .01, w = Math.exp(-((r / (s[2] * 1.12)) ** 3)); const tx = -dy / r * s[3] - dx / r * s[4] * .35, ty = dx / r * s[3] - dy / r * s[4] * .35; vx = vx * (1 - w) + tx * w; vy = vy * (1 - w) + ty * w; }
    for (const s of c.s) { const dx = x - s[0], dy = y - s[1], r = Math.hypot(dx, dy) + .01, w = Math.exp(-((r / (s[2] * 1.28)) ** 4)), d = s[3]; vx = vx * (1 - w) - dy / r * d * w; vy = vy * (1 - w) + dx / r * d * w; } const l = Math.hypot(vx, vy) || 1; return [vx / l, vy / l];
  }
  /** 縦の場所。もとの絵は額の高さ、たて長の画面では、地平線（下から 300）までを空にする */
  sy(k, v) { return k ? v * (V.h - 300) / .648 - V.h / 2 : (v - .5) * 314; }
  cfg(k) { const z = k ? 1.5 : 1, m = p => [(p[0] - .5) * 393, this.sy(k, p[1]), p[2], p[3], p[4]]; return { z, y1: k ? V.h / 2 - 286 : 314 * .13, s: STAR.map((s, i) => { const p = m(s[k]); p[3] = i % 2 ? 1 : -1; return p; }), w: SWIRL.map(s => m(s[k])) }; }
  build() {
    this.vh0 = V.h; const A = this.cfg(0), B = this.cfg(1), T = []; const q = (c, x, y, ds) => { const P = new Float32Array(NP * 2); let X = x, Y = y; const h = NP >> 1; P[h * 2] = X; P[h * 2 + 1] = Y; for (let i = h - 1; i >= 0; i--) { const [a, b] = this.field(c, X, Y); X -= a * ds; Y -= b * ds; P[i * 2] = X; P[i * 2 + 1] = Y; } X = x; Y = y; for (let i = h + 1; i < NP; i++) { const [a, b] = this.field(c, X, Y); X += a * ds; Y += b * ds; P[i * 2] = X; P[i * 2 + 1] = Y; } return P; };
    // すでに帯が通った所を升目に記録し、空いた所を選んで足していく。すき間も重なりすぎもなくなる
    const GX = 11, gw = Math.ceil(420 / GX), top = -V.h / 2 - 16, sh = B.y1 + 34 - top, gh = Math.ceil(sh / GX), full = new Uint8Array(gw * gh); for (let n = 0; n < 2600 && T.length < 560; n++) {
      const v = rnd(), bx = rnd(-206, 206), by = top + v * sh, gi = ((bx + 210) / GX | 0) + gw * ((by - top) / GX | 0); if (full[gi] > (n < 1500 ? 0 : 1) || B.s.some(s => Math.hypot(bx - s[0], by - s[1]) < s[2] * 1.02) || B.w.some(s => Math.hypot(bx - s[0], by - s[1]) < s[2] * .98)) continue; const ax = bx, ay = lerp(-164, A.y1 + 14, v), pb = q(B, bx, by, 5.4), pa = q(A, ax, ay, 3.7);
      let turn = 0; for (let i = 4; i < NP * 2 - 4; i += 2) { const a = Math.atan2(pb[i + 3] - pb[i + 1], pb[i + 2] - pb[i]) - Math.atan2(pb[i + 1] - pb[i - 1], pb[i] - pb[i - 2]); turn = Math.max(turn, Math.abs(Math.atan2(Math.sin(a), Math.cos(a)))); } if (turn > .34) continue; for (let i = 8; i < NP - 8; i++) { const X = (pb[i * 2] + 210) / GX | 0, Y = (pb[i * 2 + 1] - top) / GX | 0; if (X >= 0 && X < gw && Y >= 0 && Y < gh) full[Y * gw + X]++; }
      let k = rnd(), c, near = 9; for (const s of B.s) near = Math.min(near, Math.hypot(bx - s[0], by - s[1]) / s[2]); let sw = 9; B.w.forEach(s => { sw = Math.min(sw, Math.hypot(bx - s[0], by - s[1]) / s[2]); });
      if (near < 1.4 && k < .5) c = pick(['#C9D9B4', '#9CC3CF', '#E3DE9C', '#7FB0D2']); else if (sw < 1.45 && k < .62) c = pick(['#8DB9D8', '#A9CBDD', '#6FA3D2', '#C7DCE4', '#4E86C4']); else if (v > .86) c = pick(['#A9C4C4', '#C9D6BC', '#7FA9C8', '#5F8FC0']); else c = pick(k < .74 ? ['#234A94', '#2C5AA8', '#1E3F86', '#3A6CB8', '#2A54A0'] : ['#5C90CC', '#86B1DA', '#4A7FC4', '#A9C9E0', '#7D9C6E']);
      T.push({ a: pa, b: pb, c: hex(c), w: rnd(2.9, 4.6), u: rnd(), v: rnd(.05, .11), r: rnd() });
    }
    // すき間は、短い筆あとでうめる。地の色に近い青
    for (let n = 0; n < 1500 && T.length < 860; n++) { const v = rnd(), bx = rnd(-204, 204), by = top + v * sh, X = (bx + 210) / GX | 0, Y = (by - top) / GX | 0; if (full[Y * gw + X] || B.s.some(s => Math.hypot(bx - s[0], by - s[1]) < s[2] * 1.06) || B.w.some(s => Math.hypot(bx - s[0], by - s[1]) < s[2] * 1.0)) continue; full[Y * gw + X] = 1; if (X + 1 < gw) full[Y * gw + X + 1] = 1; T.push({ a: q(A, bx, lerp(-164, A.y1 + 14, v), 3.0), b: q(B, bx, by, 4.2), c: hex(pick(['#2650A0', '#2C5AA8', '#1A3478', '#3565B2', '#24489A', '#4A7FC4'])), w: rnd(2.6, 3.9), u: rnd(), v: rnd(.08, .16), r: rnd() - 1, lo: 9, n: 8 }); }
    this.T = T.sort((a, b) => a.r - b.r); this.buf = new Float32Array(NS * 2);
    // うずの中は、まるく巻きこむ帯で作る。明るい帯と青い帯が、半径ごとに入れかわる
    this.Z = []; SWIRL.forEach((s, i) => { const R = s[1][2], n = Math.round(R / 8.4); for (let k = 0; k < n; k++) { const r = (.10 + .94 * (k + .5) / n), c = Math.max(3, Math.round(TAU * r * R / 62)), t = k / n; for (let j = 0; j < c; j++) { const L = (k + (rnd() < .22 ? 1 : 0)) % 3; this.Z.push({ i, r: r + rnd(-.02, .02), a: (j + rnd(-.16, .16)) * TAU / c + k * .7, l: TAU / c * rnd(.78, 1.04), c: hex(L === 0 ? pick(['#DDE8E4', '#C7DCE4', '#E9EBCF', '#A9CBDD']) : L === 1 ? pick(['#6FA3D2', '#8DB9D8', '#4E86C4']) : pick(['#2F62AE', '#3F74BC', '#264F9A'])), w: rnd(.80, 1.12) * (t < .2 ? .72 : 1), v: rnd(.9, 1.1) }); } } }); this.za = [0, 0];
    const RC = [['#F6E9A6', '#F2C945', '#E9DFA0', '#CFE0B8', '#9CC8CF'], ['#FBF6DC', '#F6EDB6', '#DCE9D2', '#B5D6DC', '#86B6D6']]; this.R = STAR.map((s, i) => { const L = []; for (let k = 0; k < (i < 2 ? 5 : 4); k++) { const n = 5 + k * 3 + (i < 2 ? 3 : 0); for (let j = 0; j < n; j++) L.push({ k, a: j * TAU / n + rnd(-.1, .1), l: TAU / n * rnd(.72, .95), c: hex(RC[i === 1 ? 1 : 0][Math.min(4, k + (rnd() < .3 ? 1 : 0))]), d: rnd(-.03, .03) }); } return L; });
  }
  star(x, y) { let b = null, d = 1; for (const s of this.S) { const e = Math.hypot(x - s.x, y - s.y) / Math.max(s.r * 1.15, 30); if (e < d) { d = e; b = s; } } return b; }
  // 光の輪は、1秒に3回まで。連打しても、空がちかちかしないように
  down(x, y, f) { this.idle = 0; this.F.set(f.id, f); f.d.x = x; f.d.y = y; f.d.n = 0; if (!(this.rip.at(-1)?.t < .34)) this.rip.push({ x, y, t: 0 }); const s = this.star(x, y); if (s) this.ring(s); else { this.puff(x, y, 0, 0); fx('abrush', { v: .3, rate: .8 }); note('harp', pick(SNOTE.slice(0, 7)), { v: .45 }); this.cyp.v += x < 0 ? 1.4 : -1.4; const w = this.window(x, y); if (w >= 0) { this.win[w].to = 1; note('bell', pick([72, 76, 79]), { v: .4 }); } else this.S.forEach(s => { s.p.v += rnd(.4, 1.6); }); } f.d.s = s; }
  move(x, y, f) { this.idle = 0; const dx = x - f.d.x, dy = y - f.d.y, l = Math.hypot(dx, dy); if (l > 9) { this.puff(x, y, dx, dy); f.d.x = x; f.d.y = y; f.d.n += l; this.cyp.v += dx * .012; if (f.d.n > 74) { f.d.n = 0; note('harp', pick(SNOTE.slice(1, 9)), { v: .3 }); if (Math.random() < .25) fx('awhoosh', { v: .12, rate: rnd(.7, .9) }); this.gustN = (this.gustN || 0) + 1; if (this.gustN % 7 === 2) fx('gkaze', { v: .42, rate: pick([1, 1.122, .891]) }); if (this.gustN === 6 && this.q > .5) this.talk('ga_kaze'); } } const s = this.star(x, y); if (s && s !== f.d.s) this.ring(s); f.d.s = s; }
  up(x, y, f) { this.F.delete(f.id); }
  puff(x, y, dx, dy) { this.wind.push({ x, y, dx: clamp(dx, -40, 40), dy: clamp(dy, -40, 40), o: dx || dy ? .28 : .62, t: 0 }); if (this.wind.length > 7) this.wind.shift(); this.w0 = Math.min(3.2, this.w0 + .5); this.cfgq?.forEach((s, i) => { if (Math.hypot(x - s[0], y - s[1]) < s[2] * 1.3) this.sw[i].x = Math.min(6, this.sw[i].x + 1.1); }); }
  window(x, y) { const [hx, hy, hs] = this.vil(); return STA_WIN.findIndex(w => Math.hypot(hx + w[0] * hs - x, hy + w[1] * hs - y) < 26); }
  vil() { return this.L([-218, 54, 1.06], [-238, V.h / 2 - 252, 1.16]); }
  ring(s) { note(s.i ? 'mbox' : 'bell', SNOTE[s.i] + (s.i ? 0 : 12), { v: s.i ? .75 : .6 }); note('mbox', SNOTE[(s.i + 4) % 11], { v: .25, t: .12 }); s.p.v += 7; s.on = 1; const was = s.lit; s.lit = 1; for (let i = 0; i < 6; i++) { const a = rnd(TAU); this.sparks.push({ x: s.x, y: s.y, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, t: 0 }); } if (!was) { const w = shuffle(this.win.map((_, i) => i).filter(i => !this.win[i].to)).slice(0, 2); w.forEach((i, k) => { this.win[i].to = 1; }); this.played++; if (this.S.every(s => s.lit)) this.all(); } }
  all() {
    if (this.busy) return; this.busy = 1; this.co.run((function* () {
      yield .7; this.win.forEach(w => { w.to = 1; }); const O = [2, 4, 5, 7, 5, 4, 2, 3, 5, 6, 8, 7, 5]; let k = 0; for (const i of O) { const s = this.S[i]; note('mbox', SNOTE[i], { v: .6 }); if (k % 4 === 0) note('harp', [48, 53, 55, 48][k / 4 | 0], { v: .5 }); s.p.v += 6; this.w0 = 3; yield k++ % 4 === 3 ? .6 : .3; }
      fx('crise', { v: .3 }); this.shoot = { t: 0 }; this.sw.forEach(s => { s.x = 6; }); [60, 67, 72, 76, 84].forEach((m, i) => { note('harp', m, { v: .5, t: i * .07 }); note('mbox', m + 12, { v: .3, t: i * .07 }); }); yield 2.2; if (this.q > .5 && this.finish()) return; yield 2.5; for (const s of shuffle(this.S)) { s.lit = 0; yield .15; } this.win.forEach((w, i) => { w.to = i === 5 ? 1 : 0; }); this.busy = 0;
    }).bind(this)());
  }
  sparks = [];
  update(dt) {
    if (this.vh0 !== V.h) this.build(); const q = this.q, C = [0, 1].map(i => { const a = SWIRL[i][0], b = SWIRL[i][1]; return [(lerp(a[0], b[0], q) - .5) * 393, lerp(this.sy(0, a[1]), this.sy(1, b[1]), q), lerp(a[2], b[2], q)]; }); this.cfgq = C;
    for (const s of this.S) { s.x = (lerp(s.a[0], s.b[0], q) - .5) * 393; s.y = lerp(this.sy(0, s.a[1]), this.sy(1, s.b[1]), q); s.r = lerp(s.a[2], s.b[2] * clamp(V.h / 852, .84, 1), q); spring(s.p, 1 + s.lit * .10 + Math.sin(this.t * 1.1 + s.i * 1.9) * .03, 1.9, .28, dt); s.rot += dt * (.10 + s.lit * .35 + Math.abs(s.p.v) * .5) * (s.i % 2 ? 1 : -1); s.on = Math.max(0, s.on - dt * .9); }
    this.w0 = Math.max(0, this.w0 - dt * .9); this.sw.forEach((s, i) => { s.x *= Math.exp(-dt * .55); this.za[i] += dt * SWIRL[i][0][3] * (.16 + this.w0 * .22 + s.x * .42); }); for (const w of this.wind) w.t += dt; this.wind = this.wind.filter(w => w.t < 1.5); for (const r of this.rip) r.t += dt; this.rip = this.rip.filter(r => r.t < 1.2); for (const s of this.T) { s.u += dt * s.v * (1 + this.w0 * 1.5); if (s.u > 1) s.u -= 1; }
    for (const w of this.win) w.a += (w.to - w.a) * Math.min(1, dt * 4); spring(this.cyp, Math.sin(this.t * .7) * .03 + this.w0 * .02, .9, .25, dt); for (const s of this.sparks) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; } this.sparks = this.sparks.filter(s => s.t < .8); if (this.shoot && (this.shoot.t += dt) > 1.6) this.shoot = null;
  }
  strips(g) {
    const q = this.q, B = this.buf, W0 = this.wind.map(w => { const k = Math.exp(-w.t * 2.6) * Math.min(1, w.t * 14), r = lerp(46, 74, q); return [w.x, w.y, w.dx * k * .9, w.dy * k * .9, 1 / (r * r), k * w.o]; }), ws = lerp(.66, 1, q);
    const put = (n, x, y) => { for (const w of W0) { const dx = x - w[0], dy = y - w[1], d2 = (dx * dx + dy * dy) * w[4]; if (d2 < 5) { const h = Math.exp(-d2); x += (w[2] + dx * w[5]) * h; y += (w[3] + dy * w[5]) * h; } } B[n * 2] = x; B[n * 2 + 1] = y; };
    const lit = [255, 246, 206], paint = (n, w, c, life = 1) => { const m = (n >> 1) * 2; let k = 0; for (const r of this.rip) { const d = (Math.hypot(B[m] - r.x, B[m + 1] - r.y) - r.t * 340) / 36; k = Math.max(k, Math.exp(-d * d) * (1 - r.t / 1.2)); } if (k > .03) { c = mixc(c, lit, k * .85); w *= 1 + k * .75; } g.save(); g.translate(1.2 * ws, 2.4 * ws); g.strip(B, n, w * 1.25, [12, 16, 44], .30 * life, 3); g.restore(); g.strip(B, n, t => w * Math.min(1, Math.min(t, 1 - t) * 4 + .25), c); };
    for (const s of this.T) { const n = s.n || NS, f = (s.lo || 0) + s.u * (s.lo ? 9 : NP - NS), i0 = f | 0, e = f - i0, life = Math.min(1, Math.min(s.u, 1 - s.u) * 7), a = s.a, b = s.b; if (life < .05) continue; for (let i = 0; i < n; i++) { const k = (i0 + i) * 2; put(i, lerp(a[k] + (a[k + 2] - a[k]) * e, b[k] + (b[k + 2] - b[k]) * e, q), lerp(a[k + 1] + (a[k + 3] - a[k + 1]) * e, b[k + 1] + (b[k + 3] - b[k + 1]) * e, q)); } paint(n, s.w * ws * life, s.c, life); }
    for (const s of this.Z) { const C = this.cfgq[s.i], D = SWIRL[s.i][0][3], w = C[2] / SWIRL[s.i][1][2] * 4.5 * s.w, a0 = s.a + this.za[s.i] * s.v * (1.5 - s.r * .7); for (let i = 0; i < 11; i++) { const u = i / 10, r = s.r * C[2] * (1.07 - .16 * u), a = a0 + D * s.l * u; put(i, C[0] + Math.cos(a) * r * 1.06, C[1] + Math.sin(a) * r * .97); } paint(11, w, s.c); }
  }
  halo(g, s) {
    const R = this.R[s.i], P = this.pb = this.pb || new Float32Array(14), p = s.p.x, r = s.r * p, on = s.on; g.glow(s.x, s.y, r * (1.5 + s.lit * .5), s.i === 1 ? [232, 240, 224] : [250, 222, 120], .30 + s.lit * .30 + on * .25); const nk = s.i < 2 ? 5 : 4; for (const d of R) { const rr = r * ((s.i ? .29 : .50) + (d.k + .5) / nk * (s.i ? .71 : .50) + d.d), a0 = d.a + s.rot * (1 - d.k * .16); for (let i = 0; i < 7; i++) { const a = a0 + d.l * (i / 6 - .5); P[i * 2] = s.x + Math.cos(a) * rr; P[i * 2 + 1] = s.y + Math.sin(a) * rr; } const w = r * (s.i ? .71 : .50) / nk * .44; g.save(); g.translate(1, 2); g.strip(P, 7, w * 1.2, [12, 16, 44], .24, 3); g.restore(); g.strip(P, 7, t => w * Math.min(1, Math.min(t, 1 - t) * 5 + .35), on ? mixc(d.c, WHITE, on * .6) : d.c); }
    const c = s.i === 1 ? [255, 252, 236] : [247, 196, 48]; g.shade(s.x + 1.5, s.y + 3, r * (s.i ? .34 : .54), r * (s.i ? .34 : .54), .35); if (s.i) g.disc(s.x, s.y, r * .27, mixc(c, WHITE, on * .7)); else { g.disc(s.x, s.y, r * .47, mixc([248, 214, 92], WHITE, on * .6)); const M = this.mo = this.mo || new Float32Array(44); for (let i = 0; i < 22; i++) { const a = -.42 + (i / 21 - .5) * 4.0; M[i * 2] = s.x - r * .05 + Math.cos(a) * r * .285; M[i * 2 + 1] = s.y + Math.sin(a) * r * .285; } const f = t => r * .125 * Math.sin(Math.PI * clamp(t, .004, .996)) ** .85; g.save(); g.translate(1.2, 2.2); g.strip(M, 22, t => f(t) * Math.min(1, Math.min(t, 1 - t) * 7), [90, 50, 10], .3, 3); g.restore(); g.strip(M, 22, f, mixc([236, 142, 26], WHITE, on * .4)); }
  }
  draw(g) {
    const q = this.q, L = (a, b) => this.L(a, b); if (!this.T) return; g.fill(-240, -V.h / 2 - 60, 480, V.h + 120, hex('#1D3C80')); this.strips(g); for (const s of this.S) this.halo(g, s); for (const s of this.sparks) g.glow(s.x, s.y, 9 * (1 - s.t), [255, 238, 170], 1 - s.t / .8);
    const o = this.shoot; if (o) { const t = o.t / 1.2, x = lerp(-220, 230, t), y = lerp(-V.h * .40, -V.h * .16, t) * lerp(.4, 1, q); for (let i = 0; i < 16; i++) g.glow(x - i * 9, y - i * 5.4, 17 - i, [255, 240, 180], (1 - i / 16) * clamp((1.5 - o.t) * 4)); }
    { const [x, y, s] = L([-222, 34, 1.05], [-244, V.h / 2 - 316, 1.18]); g.spr('gal/sta_hill', x, y, s); } const [hx, hy, hs] = this.vil(); g.spr('gal/sta_vil', hx, hy, hs); STA_WIN.forEach((w, i) => { const a = this.win[i].a; if (a < .02) return; const x = hx + w[0] * hs, y = hy + w[1] * hs; g.glow(x, y, 22 * hs, [255, 196, 90], a * .55); g.fill(x - 2.6 * hs, y - 3.2 * hs, 5.2 * hs, 6.4 * hs, [255, 214, 104], a); });
    { const [x, y, s] = L([-128, 16, .60], [-124, V.h / 2 - 226, 1.0]), c = this.cyp.x, t = this.t; g.mesh('gal/sta_cyp', 8, 20, (X, Y, O) => { const u = clamp((262 - Y) / 524), k = u * u; O[0] = x + (X + k * c * 170 + Math.sin(t * 1.6 + Y * .02) * 5 * k) * s; O[1] = y + (Y + k * Math.abs(c) * 20) * s; }, 1, [222, 222, 232]); }
  }
  hint() { const s = this.S.find(s => !s.lit && s.i !== 2 && s.y > this.yTop + 30) || this.S[1]; return [s.x, s.y + 8]; }
}

// ================================================================ 4. モンドリアン「赤・青・黄のコンポジション」
const MC = [hex('#F3F0E8'), hex('#C8261C'), hex('#1E4C97'), hex('#EFCB2C')];
/** 線で分けていく木。v: たて線 / h: よこ線。[もとの絵での場所, たて長の画面での場所] */
const bar = (d, a, b, w, x, y, id) => ({ d, a, b, w, x, y, id, o: sp(0) }), pan = c => ({ c, f: 1, z: sp(0), n: 0 });
class Mon extends Pic {
  static key = 'mon'; static size = [393, 393]; static frame = 'f_white'; static tone = '#F3F0E8'; get hangs() { return true; }
  static falls = 'block'; piece(g, i) { const w = [15, 12, 18][i % 3], h = [15, 18, 11][i % 3]; g.shade(1.5, 3, w + 3, h + 3, .3); g.fill(-w, -h, w * 2, h * 2, [28, 27, 29]); g.spr('gal/mon_p', 0, 0, 1, 0, (w * 2 - 6) / 236, (h * 2 - 6) / 236, 1, MC[1 + i % 3]); }
  static kana = 'いろの しかく'; static told = 'ga_t_mondrian'; static title = '赤・青・黄のコンポジション'; static by = 'ピート・モンドリアン　1930年';
  static files = ['gal/mon_h', 'gal/mon_v', 'gal/mon_p', 'pic/tentoumushi'];
  static sounds = ['mari', 'abass', 'atrp', 'axyl', 'aglo', 'fx_flip', 'fx_stick', 'fx_bwood', 'fx_ahat', 'fx_akick', 'fx_asnare', 'fx_awhoosh', 'ga_iro', 'ga_t_mondrian'];
  static motif = [[0, 'abass', 36, .6], [0, 'atrp', 72, .26, .16], [.2, 'atrp', 76, .26, .16], [.4, 'atrp', 79, .28, .3], [.4, 'abass', 43, .6]];
  enter() { this.go = 1; }
  init() {
    this.R = bar('v', .232, .27, 8.6, bar('h', .338, .27, 13.5, pan(0), bar('h', .766, .665, 9.4, pan(0), pan(2), 'H')), bar('h', .766, .665, 9.4, pan(1), bar('v', .912, .70, 9.4, pan(0), bar('h', .884, .835, 14, pan(0), pan(3)))), 'V');
    this.H = []; this.st = 0; this.beat = 0; this.go = 0; this.cut = null; this.nc = 0; this.bug = { b: null, u: .3, d: 1, r: 0, x: 0, y: 0, fly: 0 };
  }
  /** 線と色の面の場所を決める */
  lay() {
    const q = this.q, w = lerp(393, 393, q), h = lerp(393, V.h, q), x0 = -w / 2, y0 = -h / 2, B = this.B = [], P = this.P = []; const go = (n, a, b, c, d) => { if (n.c !== undefined) { n.r = [a, b, c, d]; P.push(n); return; } const v = n.d === 'v', p = lerp(n.a, n.b, q), m = 26; let k = v ? clamp(x0 + p * w + n.o.x, a + m * q, Math.max(a + m * q, c - m * q)) : clamp(y0 + p * h + n.o.x, b + m * q, Math.max(b + m * q, d - m * q)); n.p = k; n.s = v ? [b, d] : [a, c]; B.push(n); if (v) { go(n.x, a, b, k, d); go(n.y, k, b, c, d); } else { go(n.x, a, b, c, k); go(n.y, a, k, c, d); } }; 
    // 額が広がる途中でも、面が額のふちまで届くように、外がわは見えている広さに合わせる
    const X = Math.max(w / 2, this.vw || 0) + 5, Y = Math.max(h / 2, this.vh || 0) + 5; go(this.R, -X, -Y, X, Y);
  }
  /** てんとうむしが、黒い線を道にして歩く。角で曲がり、さわると飛ぶ */
  walk(dt) {
    const k = this.bug, B = this.B; if (!B.length) return; if (!k.b || !B.includes(k.b)) { k.b = pick(B); k.p = lerp(k.b.s[0], k.b.s[1], rnd(.2, .8)); }
    if (k.fly) { k.fly = Math.max(0, k.fly - dt * 1.3); const b = k.b, v = b.d === 'v', u = 1 - k.fly, e = ease.io(u), x = v ? b.p : k.p, y = v ? k.p : b.p; k.x = lerp(k.x0, x, e); k.y = lerp(k.y0, y, e) - Math.sin(u * Math.PI) * 60; k.r = Math.sin(this.t * 40) * .1 + (x > k.x0 ? .5 : -.5); return; }
    const b = k.b, v = b.d === 'v'; k.p += k.d * dt * lerp(17, 30, this.q) * (this.wgi ? 3 : 1) * (Math.sin(this.t * .7) > -.75 ? 1 : 0);
    // 線の端は、ほかの線とつながっている。そこで曲がる。画面の外へは出ない
    const lim = v ? Math.min(this.vh || 1e3, V.h / 2) - 12 : W / 2 - 14; if (k.p < Math.max(b.s[0], -lim) || k.p > Math.min(b.s[1], lim)) { const end = clamp(k.p, Math.max(b.s[0], -lim), Math.min(b.s[1], lim)), o = B.find(n => n.d !== b.d && Math.abs(n.p - end) < 6 && b.p > n.s[0] - 6 && b.p < n.s[1] + 6); k.d = k.d > 0 ? -1 : 1; k.p = end; if (o) { k.b = o; k.p = b.p; k.d = pick([-1, 1]); } }
    else { const o = B.find(n => n.d !== b.d && (n.s[0] - 6 < b.p && b.p < n.s[1] + 6) && Math.abs(n.p - k.p) < .7); if (o && o !== k.last && rnd() < .4) { k.last = o; k.p = b.p; k.b = o; k.d = pick([-1, 1]); } else if (o) k.last = o; }
    const c = k.b, w = c.d === 'v'; k.x = w ? c.p : k.p; k.y = w ? k.p : c.p; const a = w ? (k.d > 0 ? Math.PI : 0) : k.d * Math.PI / 2, da = Math.atan2(Math.sin(a - k.r), Math.cos(a - k.r)); k.r += da * Math.min(1, dt * 12);
  }
  shoo() { const k = this.bug; k.x0 = k.x; k.y0 = k.y; const L = this.B.filter(b => b !== k.b && Math.abs(b.d === 'v' ? b.p : 0) < W / 2 - 20); if (!L.length) return; k.b = pick(L); const v = k.b.d === 'v', m = v ? V.h / 2 - 90 : W / 2 - 30; k.p = clamp(lerp(k.b.s[0], k.b.s[1], rnd(.2, .8)), -m, m); k.fly = 1; fx('awhoosh', { v: .18, rate: 1.6 }); [79, 84, 88].forEach((m, i) => note('axyl', m, { v: .4, t: i * .07 })); }
  panel(x, y) { return this.P?.find(p => x >= p.r[0] && x < p.r[2] && y >= p.r[1] && y < p.r[3]); }
  line(x, y) { let b = null, d = this.B.length > 7 ? 16 : 22; for (const n of this.B) { const v = n.d === 'v', e = Math.abs((v ? x : y) - n.p), u = v ? y : x; if (u > n.s[0] - 10 && u < n.s[1] + 10 && e < d) { d = e; b = n; } } return b; }
  /** 面の、画面に見えているところ */
  vis({ r }) { return [Math.max(r[0], -W / 2), Math.max(r[1], -V.h / 2), Math.min(r[2], W / 2), Math.min(r[3], V.h / 2)]; }
  /** 面が広いほど低い音 */
  pitch(p) { const r = this.vis(p), A = Math.max(900, (r[2] - r[0]) * (r[3] - r[1])), k = clamp(Math.log(180000 / A) / Math.log(60)); return [57, 60, 62, 64, 67, 69, 72, 74, 76, 79, 81][Math.round(k * 10)]; }
  play(p, t = 0, v = 1) { const m = this.pitch(p), c = p.c; if (c === 1) note('atrp', m, { v: .5 * v, t, dur: .22 }); else if (c === 2) note('abass', m - 24, { v: .9 * v, t }); else if (c === 3) note('axyl', m + 12, { v: .55 * v, t }); else fx('ahat', { v: .22 * v, t }); p.z.v += c ? 5 : 2; }
  down(x, y, f) { this.idle = 0; this.F.set(f.id, f); f.d.x = x; f.d.y = y; if (this.q > .5 && !this.bug.fly && Math.hypot(x - this.bug.x, y - this.bug.y) < 30) { this.shoo(); return; } const b = this.q > .5 && this.line(x, y); if (b) { f.d.b = b; f.d.o = b.o.x; f.d.k = this.B.filter(n => n.id && n.id === b.id); fx('bwood', { v: .4 }); note('mari', b.d === 'v' ? 60 : 55, { v: .5 }); f.d.k.forEach(n => { n.g = 1; }); return; } const p = this.panel(x, y); if (p) { this.flip(p); f.d.p = p; } }
  // 裏返っている間にまたさわっても、色は変えず、はずむだけにする。広い面が、ちかちか点滅しないように
  flip(p) { if (p.f < 1) { this.play(p, 0, .7); p.z.v += 3; return; } p.old = p.c; p.c = (p.c + 1) % 4; p.f = 0; fx('flip', { v: .5, rate: rnd(.95, 1.15) }); this.play(p); this.go = 1; this.P.forEach(o => { if (o !== p) o.z.v += rnd(.4, 1.4); }); this.did(); }
  did() { this.played++; if (this.q < .5) return; if (this.played === 3) this.talk('ga_iro', .3); if (this.played >= 14 && !this.busy) this.co.run(this.boogie()); }
  /** しめくくり。黒い線が黄色になり、小さな四角が走りまわる（のちの「ブロードウェイ・ブギ・ウギ」のように） */
  *boogie() {
    this.busy = 1; yield .8; const D = .4, w = this.wgi = { t: 0, T: D * 16 + .5 }, t0 = now(), at = e => Math.floor(e / 2) * D + (e % 2 ? D * .62 : 0); this.shoo();
    const bass = [[36, 40, 43, 45, 48, 45, 43, 40], [36, 40, 43, 45, 48, 45, 43, 40], [41, 45, 48, 50, 53, 50, 48, 45], [43, 47, 50, 52, 48, 43, 40, 36]], mel = [[72, 76, 79, 81, 79, 0, 76, 0], [72, 76, 79, 81, 84, 0, 79, 0], [77, 81, 84, 81, 77, 0, 81, 0], [79, 83, 86, 0, 84, 0, 0, 0]];
    for (let b = 0; b < 4 && this.q > .5; b++) {
      const o = Math.max(0, t0 + b * D * 4 - now()); for (let e = 0; e < 8; e++) { const t = o + at(e), m = mel[b][e]; note0('abass', bass[b][e], { v: .6, t }); if (m) { note0('atrp', m, { v: .34, t, dur: b === 3 && e === 4 ? .7 : .14 }); note0('axyl', m, { v: .26, t }); } fx0('ahat', { v: .12, t }); if (e % 4 === 0) fx0('akick', { v: .34, t }); if (e % 4 === 2) fx0('asnare', { v: .15, t }); }
      const p = pick(this.P); p.old = p.c; p.c = (p.c + 1) % 4; p.f = 0; for (let k = 0; k < 4; k++) { const L = this.P, i = b * 4 + k; for (const j of [i, i * 3 + 1]) { const q = L[j % L.length]; q.z.v += 5; q.hi = 1; } yield D; }
    }
    if (this.q < .5) w.t = Math.max(w.t, w.T - .7); yield .6; this.wgi = null; yield .5; if (this.q > .5 && this.finish()) return; this.played = 0; this.busy = 0;
  }
  /** 線の上の、黄色い帯と小さな四角 */
  tape(g) {
    const w = this.wgi; if (!w) return; this.B.forEach((n, i) => {
      const v = n.d === 'v', H = n.w * lerp(1, 1.5, this.q) * .92, L = n.s[1] - n.s[0], a = L * ease.io(clamp(w.t * 1.5 - i * .1)), z = L * ease.io(clamp((w.t - w.T + .7) * 1.8 - i * .06)), lo = n.s[0] + z, hi = n.s[0] + a; if (hi - lo < 1) return;
      const put = (p, len, c, k = 1) => { const c0 = Math.max(lo, p), c1 = Math.min(hi, p + len), l = c1 - c0, m = (c0 + c1) / 2; if (l < 1) return; v ? g.spr('gal/mon_p', n.p, m, 1, 0, H * k / 238, l / 238, 1, c) : g.spr('gal/mon_p', m, n.p, 1, 0, l / 238, H * k / 238, 1, c); };
      put(lo, hi - lo, MC[3]); const gap = H * 2.2, sh = w.t * (i % 2 ? -70 : 70), b = Math.floor(sh / gap), pl = 1 + .3 * Math.max(0, 1 - (w.t / .4 % 1) * 3); for (let k = 0; k * gap < L + gap; k++) { const id = k - b; put(n.s[0] + k * gap + sh - b * gap - gap, H, MC[[1, 2, 0][((id * 7 + i) % 3 + 3) % 3]], pl); }
    });
  }
  move(x, y, f) {
    this.idle = 0; if (f.d.b) { const v = f.d.b.d === 'v', d = v ? x - f.d.x : y - f.d.y; const p0 = f.d.b.p; f.d.k.length ? f.d.k.forEach(n => { n.o.x = f.d.o + d; }) : (f.d.b.o.x = f.d.o + d); if (Math.floor(p0 / 26) !== Math.floor((f.d.pp ?? p0) / 26)) note('mari', 48 + Math.round(clamp(.5 - p0 / 700) * 4) * 5, { v: .25 }); f.d.pp = p0; return; }
    const p = f.d.p; if (!p?.r || f.d.cut || this.q < .5) return;   // ほかの指が、その面を線で分けた後は r がない
     const dx = x - f.d.x, dy = y - f.d.y; if (Math.hypot(dx, dy) < 52) return; f.d.cut = 1; const r = this.vis(p), v = Math.abs(dy) > Math.abs(dx), room = v ? r[2] - r[0] : r[3] - r[1]; if (room < 110) { const o = this.panel(x, y); if (o && o !== p) { this.flip(o); f.d.p = o; f.d.x = x; f.d.y = y; f.d.cut = 0; } return; } if (this.nc >= 5) return; this.nc++;
    const pos = v ? (f.d.x + 196.5) / 393 : (f.d.y + V.h / 2) / V.h, n = { ...p, z: sp(1), f: 1 }, m = pan(p.c ? 0 : pick([1, 2, 3])); m.f = 0; m.old = p.c; const b = bar(v ? 'v' : 'h', pos, pos, pick([8.6, 9.4, 13]), n, m); b.new = 0; for (const k of Object.keys(p)) delete p[k]; Object.assign(p, b); fx('stick', { v: .8 }); note('mari', v ? 72 : 60, { v: .7 }); note('mari', v ? 79 : 67, { v: .5, t: .08 }); this.did(); f.d.p = null;
  }
  up(x, y, f) { this.F.delete(f.id); f.d.k?.forEach(n => { n.g = 0; }); if (!f.d.b) return; const b = f.d.b, v = b.d === 'v'; if (Math.abs(b.o.x - f.d.o) > 12) { fx('stick', { v: .4 }); this.did(); return; }
    // 線をちょんとたたいただけなら、となりの面の色を変える
    const e = (v ? x : y) < b.p ? -24 : 24, p = this.panel(v ? x + e : x, v ? y : y + e); if (p) this.flip(p); }
  update(dt) {
    this.lay(); for (const p of this.P) { p.f = Math.min(1, p.f + dt * 2.6); spring(p.z, 0, 2.6, .3, dt); } for (const b of this.B) if (b.new !== undefined) b.new = Math.min(1, b.new + dt * 3.4);
    // 色の面が、1つずつ順に鳴る。面の並びが、そのまま曲になる
    if (this.wgi) this.wgi.t += dt; else if (this.q > .9 && this.go) { this.beat += dt * 3.7; if (this.beat >= 1) { this.beat -= 1; const L = this.P, s = this.st++ % 16; if (s % 4 === 0) fx('akick', { v: .34 }); if (s % 8 === 4) fx('asnare', { v: .16 }); const k = L.filter(p => p.c), c = [0, 3, 6, 8, 11, 14].indexOf(s); if (k.length && c >= 0) { const p = k[(c + Math.floor(this.st / 16) * 2) % k.length]; this.play(p, 0, .7); p.hi = 1; } } } for (const p of this.P) p.hi = Math.max(0, (p.hi || 0) - dt * 3.4); this.walk(dt);
  }
  draw(g) {
    if (!this.P) return; if (this.q > 0 && this.q < 1) this.lay(); for (const p of this.P) { const [a, b, c, d] = p.r, w = c - a, h = d - b, e = ease.io(p.f), k = Math.cos(e * Math.PI), col = e < .5 ? MC[p.old ?? p.c] : MC[p.c]; if (p.f < 1) { g.fill(a, b, w, h, mixc(mixc(MC[p.old ?? p.c], MC[p.c], .5), [38, 34, 38], .5)); g.shade(a + w / 2, b + h / 2 + 10, w * .5, h * .5, .4); } const sx = Math.max(.03, Math.abs(k)), z = 1 + Math.sin(e * Math.PI) * .05 - Math.min(0, -p.z.x) * .02; g.spr('gal/mon_p', a + w / 2, b + h / 2, 1, 0, w / 236 * (w < h * 3 ? sx : 1) * z, h / 236 * (w < h * 3 ? 1 : sx) * z, 1, col, (p.hi || 0) * .20 + Math.abs(p.z.x) * .05); }
    for (const n of this.B) { const v = n.d === 'v', t = (n.w / 18) * lerp(1, 1.5, this.q) * (n.g ? 1.18 : 1), e = n.new === undefined ? 1 : ease.out(n.new), l = (n.s[1] - n.s[0]) * e; if (v) g.part('gal/mon_v', -14, 0, 34, l, n.p - 14 * t, n.s[0], 34 * t, l); else g.part('gal/mon_h', 0, -14, l, 34, n.s[0], n.p - 14 * t, l, 34 * t); }
    this.tape(g); const k = this.bug; if (k.b && !this.quiet) { const s = lerp(.15, .235, this.q) * (1 + Math.sin(k.fly * Math.PI) * .5); if (k.fly) g.shade(k.x + 6, k.y + 30 * Math.sin(k.fly * Math.PI), 12, 9, .25); g.spr('pic/tentoumushi', k.x, k.y, s, k.r + Math.sin(this.t * 16) * .05, 1, 1); }
  }
  hint(t) { const L = this.P.map(p => { const r = this.vis(p); r[1] = Math.max(r[1], this.yTop - 16); return r; }).filter(r => r[2] - r[0] > 44 && r[3] - r[1] > 64), r = L[Math.floor(t / 4) % L.length] || [-60, -60, 60, 60]; return [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2]; }
  picture() { this.quiet = 1; const c = this.host.shoot(this, V.h > 760 ? 1.72 : 1.9); this.quiet = 0; return c; }
}

// ================================================================ 5. カンディンスキー「同心円のある正方形」
const KC = ['#23386F', '#D7372B', '#F3C433', '#2F7D57', '#E9762B', '#7B4A93', '#F2B8C0', '#5FA5CF', '#F6EBD3', '#8C1F33', '#A9C46C', '#2B2A33'].map(hex);
/** 四角ごとの色。外の地、外がわの輪 … まん中 */
const KSQ = [[5, 4, 2, 7, 1, 0], [10, 1, 0, 2, 9, 4], [6, 0, 2, 4, 3, 1], [3, 9, 6, 7, 1, 2], [7, 2, 1, 8, 0, 4], [1, 7, 3, 2, 5, 8], [2, 5, 7, 1, 8, 0], [0, 4, 10, 1, 2, 9], [4, 3, 8, 0, 2, 1], [8, 1, 7, 2, 0, 4], [9, 7, 2, 4, 8, 3], [7, 0, 4, 10, 6, 1], [2, 1, 8, 3, 7, 5], [5, 2, 9, 6, 0, 1], [3, 4, 8, 1, 2, 0], [6, 9, 2, 0, 4, 8], [0, 7, 8, 1, 3, 2], [4, 0, 6, 2, 1, 7], [10, 5, 2, 1, 0, 8], [1, 2, 0, 8, 4, 3], [7, 9, 4, 2, 1, 5]];
// 壁に掛かっている時の、4×3のます目（左上から右へ）の番号
const KW = [3, 4, 5, 12, 6, 7, 8, 13, 9, 10, 11, 14];
class Kan extends Pic {
  static key = 'kan'; static size = [393, 298]; static frame = 'f_white'; static tone = '#E9762B'; get hangs() { return true; }
  static falls = 'ball'; piece(g, i) { const C = ['#D8432F', '#F6D24A', '#2F6FA8', '#F4EEDD', '#3E8A5E', '#F0913A', '#7B4A8E', '#F0A6B0'].map(hex); for (let k = 0; k < 4; k++) g.cell('gal/kan_set', 104, 4, (i + k) % 7, 0, 0, .43 * (1 - k * .24), i + k, 1, 1, 1, C[(i * 3 + k * 2 + (i > 3)) % 8]); }
  static kana = 'まるが いっぱい'; static told = 'ga_t_kandinsky'; static title = '色彩の習作：同心円のある正方形'; static by = 'ワシリー・カンディンスキー　1913年';
  static files = ['gal/kan_set'];
  static sounds = ['aglo', 'axyl', 'mari', 'harp', 'abass', 'fx_abrush', 'fx_ahat', 'fx_sparkle', 'fx_pop', 'ga_maru', 'ga_oto', 'ga_t_kandinsky'];
  static motif = [88, 84, 81, 79, 76, 84].map((m, i) => [i * .12, 'aglo', m, .3]);
  enter() { if (!this.played) { shuffle(KW).slice(0, 3).forEach(i => { this.S[i].on = 1; }); this.go = 1; } }
  init() { const O = [...KW, 0, 1, 2, 15, 16, 17, 18, 19, 20]; this.S = KSQ.map((_, i) => KSQ[O.indexOf(i)]).map((c, i) => ({ i, c: [...c], old: null, k: 1, z: sp(1), on: 0, hi: 0, R: Array.from({ length: 6 }, () => [Math.floor(rnd(7)), rnd(TAU), rnd(-1, 1), rnd(-1, 1), rnd(.94, 1.06)]) })); this.step = -1; this.b = 0; }
  // ボタンが円のまん中をかくさないように、ます目のさかいをボタンの高さに合わせる。1段目は、上がすこし切れる
  get y1() { return V.top + 26; }
  get rows() { return Math.min(7, 1 + Math.round((V.h - this.y1) / 134)); }
  cell(i) {
    const n = this.rows, j = i - 3, r = i / 3 | 0, h = this.quiet ? V.h / n : (V.h - this.y1) / (n - 1), b = [(i % 3 - 1) * 131, (this.quiet ? 0 : this.y1 - h) - V.h / 2 + (r + .5) * h, 131.4, h + .4];
    const a = j >= 0 && j < 12 ? [((j < 9 ? j % 3 : 3) - 1.5) * 98.25, ((j < 9 ? j / 3 | 0 : j - 9) - 1) * 99.3, 98.6, 99.6] : [b[0], r ? 200 + (r - 5) * 100 : -200, 131.4, 100.4]; return a.map((v, k) => lerp(v, b[k], this.q));
  }
  /** 見えているます目の番号 */
  get I() { return this.q > .02 ? Array.from({ length: this.rows * 3 }, (_, i) => i) : KW; }
  at(x, y) { const i = this.I.find(i => { const [a, b, w, h] = this.cell(i); return Math.abs(x - a) <= w / 2 && Math.abs(y - b) <= h / 2; }); return i === undefined ? null : this.S[i]; }
  down(x, y, f) { this.idle = 0; this.F.set(f.id, f); const s = this.at(x, y); f.d.s = s; if (s) this.hit(s); }
  move(x, y, f) { this.idle = 0; const s = this.at(x, y); if (s && s !== f.d.s) { f.d.s = s; this.hit(s); } }
  up(x, y, f) { this.F.delete(f.id); }
  /** 輪の数で高さが決まる。少ないほど高い */
  note(s) { return [84, 81, 79, 76, 74, 72, 69][s.c.length - 1] - (Math.floor(s.i / 3) % 2 ? 5 : 0); }
  // 色が変わっている間の連打では、はずんで鳴るだけ（ちかちか防止）
  hit(s) { if (s.k < .85) { s.z.v += 4; this.play(s, .8); return; } s.old = s.c; const n = 3 + Math.floor(rnd(4)), L = shuffle(KC.map((_, i) => i)); s.c = L.slice(0, n); s.k = 0; s.z.v += 5; this.go = 1; if (!s.on) { s.on = 1; this.played++; } this.play(s, 1); fx('abrush', { v: .3, rate: rnd(1, 1.4) }); this.S.forEach(o => { if (o !== s && Math.abs(o.i - s.i) < 4) o.z.v += 1.6; }); if (this.played === 3 && this.q > .5) this.talk('ga_oto', .4); if (this.I.every(i => i < 3 || this.S[i].on) && !this.busy) this.all(); }
  play(s, v, t = 0) { const m = this.note(s); note('aglo', m, { v: .5 * v, t }); note('mari', m - 12, { v: .5 * v, t }); }
  all() { this.busy = 1; this.co.run((function* () { yield .8; fx('sparkle', { v: .5 }); for (const [k, i] of this.I.entries()) { const s = this.S[i]; s.z.v += 7; s.hi = 1; note('harp', [48, 52, 55, 60, 64, 67, 72, 76, 79, 84][k % 10], { v: .4 }); yield .07; } yield .5; if (this.q > .5) this.talk('ga_maru'); yield 1.6; if (this.q > .5 && this.finish()) return; yield 6; this.S.forEach(s => { s.on = 0; }); this.busy = 0; }).bind(this)()); }
  update(dt) {
    for (const s of this.S) { s.k = Math.min(1, s.k + dt * 2.6); spring(s.z, 1, 2.4, .26, dt); s.hi = Math.max(0, s.hi - dt * 2.4); }
    this.b += dt * (this.q > .5 ? 2.9 : 1.6); if (this.b >= 1) { this.b -= 1; const I = this.I; this.step = (this.step + 1) % I.length; const s = this.S[I[this.step]]; s.hi = Math.max(s.hi, s.on ? 1 : .4); s.z.v += s.on ? 3 : .8; if (this.q > .9 && this.go) { if (s.on) this.play(s, .75); if (this.step % 3 === 0) note('abass', [41, 36, 43, 36, 41, 43, 36][this.step / 3 % 7], { v: .55 }); else fx('ahat', { v: .10 }); } }
  }
  draw(g) {
    const I = this.I, N = 'gal/kan_set', c = (i, x, y, s, r, sx, sy, t, fl) => g.cell(N, 104, 4, i, x, y, s, r, sx, sy, 1, t, fl); g.fill(-240, -V.h / 2 - 60, 480, V.h + 120, hex('#EFE6D2'));
    for (const i of I) { const s = this.S[i], [x, y, w, h] = this.cell(i), k = s.k, bg0 = s.old ? mixc(KC[s.old[0]], KC[s.c[0]], clamp(k * 2.4)) : KC[s.c[0]]; c(7, x, y, 1, 0, w / 91, h / 91, bg0, s.hi * .10); }
    for (const i of I) {
      const s = this.S[i], [x, y, w, h] = this.cell(i), R = Math.min(w, h) / 2 * .985, m = s.c.length - 1; const ring = (C, j, M, sc) => { const [kd, a, dx, dy, z] = s.R[j], r = R * (1 - (j - .5) / (M + .35)) * z * sc * (.5 + .5 * s.z.x); if (r < 1) return; c(kd, x + dx * 1.6 * j * .5, y + dy * 1.6 * j * .5, r / 45, a + Math.sin(this.t * .3 + i + j) * .08, 1, 1, KC[C[j]], s.hi * .16); };
      if (s.k < 1 && s.old) { const M = s.old.length - 1; for (let j = 1; j <= M; j++) ring(s.old, j, M, 1); } for (let j = 1; j <= m; j++) ring(s.c, j, m, s.k < 1 ? ease.back(clamp(s.k * 1.9 - (j - 1) * .13)) : 1);
    }
  }
  hint() { const s = this.S[this.I.find(i => i > 5 && !this.S[i].on) ?? this.I.find(i => i > 2 && !this.S[i].on) ?? 7], [x, y] = this.cell(s.i); return [x, y + 8]; }
  picture() { this.quiet = 1; const c = this.host.shoot(this, V.h > 760 ? 1.72 : 1.9); this.quiet = 0; return c; }
}

// ================================================================ 6. クレー「城と太陽」
const KLP = ['#D9532C', '#E98A2E', '#F2B83C', '#B5342A', '#8C2F3A', '#F0CF7A', '#C8703A', '#4E7F86', '#5C4A7A', '#E8A088', '#A9B06A', '#7A2B33', '#EFE0B8', '#3D5E78'].map(hex), KLW = [0, 0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 9, 9, 9, 10, 10, 11, 12, 12, 13, 13];
/** 塔。[はば, 高さ, 屋根の形（0 なし / 3 三角 / 5 半円 / 7 まる屋根）, 屋根の高さ, 旗] */
const TOWER = [[31, 196, 3, 40], [37, 258, 3, 52, 1], [27, 214, 0, 0], [45, 322, 3, 62, 1], [30, 246, 5, 15], [43, 392, 3, 74, 1], [29, 288, 0, 0], [41, 254, 7, 42], [31, 208, 3, 38], [43, 262, 0, 0], [27, 172, 3, 46], [37, 214, 5, 18]];
/** 時間ごとの空の色 [上, 下, まわりの光, まぜる強さ, 太陽]。朝 / 昼すぎ（もとの絵） / 夕 / 夜 */
const SKY = [['#8FBFC4', '#F2C9A0', '#FFF2DC', .10, '#F7D667'], ['#8E3527', '#BC5233', '#FFEBD2', .0, '#F2A636'], ['#4E2140', '#A03B30', '#FFB48C', .24, '#EA6A2C'], ['#151B40', '#2E2C5C', '#6474B8', .60, '#F6EBC0']].map(([a, b, c, k, s]) => ({ a: hex(a), b: hex(b), c: hex(c), k, s: hex(s) }));
class Kle extends Pic {
  static key = 'kle'; static size = [393, 333]; static frame = 'f_wood'; static tone = '#8E3527';
  static falls = 'block'; piece(g, i) { const f = [3, 0, 3, 5, 0, 3][i % 6]; g.cell('gal/kle_set', 80, 4, f, 0, f === 5 ? -7 : 0, .48, 0, 1, 1, 1, KLP[[0, 2, 7, 1, 3, 8][i % 6]]); if (f !== 5) g.cell('gal/kle_set', 80, 4, f, 0, f ? 4 : 0, .24, 0, 1, 1, 1, KLP[[5, 7, 2, 12, 9, 1][i % 6]]); }
  static kana = 'おしろと おひさま'; static told = 'ga_t_klee'; static title = '城と太陽'; static by = 'パウル・クレー　1928年';
  static files = ['gal/kle_set', 'gal/kle_cat'];
  static sounds = ['mari', 'bell', 'harp', 'pad', 'fx_bwood', 'fx_pop', 'fx_bmeow', 'ga_yoru', 'ga_neko', 'ga_t_klee'];
  static motif = [[0, 'mari', 60, .5], [.16, 'mari', 67, .45], [.32, 'mari', 64, .45], [.48, 'mari', 72, .5], [.8, 'mari', 67, .4]];
  tune() { return { bpm: 104, meter: 4, chords: [C_, F_, A_, G_], acc: ([b, x, y, z]) => this.d > 2.3 ? [[0, 'pad', b + 12, 3.9, .10], [0, 'pad', z, 3.9, .08], [0, 'harp', x, 1, .12], [1, 'harp', y, 1, .10], [2, 'harp', z, 1, .11], [3, 'harp', y, 1, .09]] : [[0, 'mari', b, 1, .28], [1, 'mari', y, 1, .10], [1.5, 'mari', z, 1, .10], [2, 'mari', b + 7, 1, .20], [3, 'mari', x, 1, .10], [3.5, 'mari', y, 1, .08]] }; }
  init() {
    let q = 7919; const R = (a = 1, b) => { q = q * 16807 % 2147483647; const v = q / 2147483647; return b === undefined ? v * a : a + v * (b - a); }, P = a => a[Math.floor(R(a.length))]; this.B = []; let x = -8; const last = [];
    TOWER.forEach(([w, H, f, fh, flag], c) => {
      let y = 0, j = 0; while (y < H) { let h = R(24, 58); if (H - y - h < 20) h = H - y; let k; do k = P(KLW); while (k === last[0] || k === this.B.at(-1)?.k); if (j % 2 === 0) last[0] = k; const e = R(), b = { x, w, y, h, k, f: 0, c, j, o: sp(0), r: sp(0), hi: 0, X: [] }, other = () => { let n; do n = P(KLW); while (n === k); return n; }, k2 = other(), k3 = other();
        // ブロックの中の、小さな形 [形, 横, 縦, はば, 高さ（0〜1）, 色, 夜に光る]
        if (e < .20) b.X.push([3, 0, .10, .72, .70, k2]); else if (e < .36) b.X.push([0, 0, 0, .62, .60, k2], [0, 0, 0, .30, .30, k3, 1]); else if (e < .50) { b.X.push([0, -.25, -.25, .5, .5, k2], [0, .25, .25, .5, .5, k2]); if (h > 40) b.X.push([0, .25, -.25, .26, .26, k3, 1]); } else if (e < .58) for (const u of [-.32, 0, .32]) b.X.push([2, u, 0, .16, .86, k2]); else if (e < .67) b.X.push([7, 0, .14, .46, .72, k2, 1]); else if (e < .80 && w > 34) for (const u of [-.26, .26]) b.X.push([0, u, -.04, .24, .40, k2, 1]); else if (e < .86) b.X.push([4, 0, 0, 1, 1, k2]);
        this.B.push(b); y += h; j++; }
      if (f) { let k; do k = P([0, 2, 3, 4, 5, 7, 1]); while (k === this.B.at(-1).k); this.B.push({ x: x - 2, w: w + 4, y, h: fh, k, f, c, j, o: sp(0), r: sp(0), hi: 0, X: f === 3 && w > 36 ? [[3, 0, .16, .42, .42, P([5, 12, 1])]] : [], flag }); } x += w;
    });
    this.B.forEach(b => { b.top = !this.B.some(o => o.c === b.c && o.y > b.y); }); this.top = 470;
    // 空も、すこしずつ色のちがう紙のつぎはぎ
    this.K = []; for (let y = 0; y < 1;) { const h = R(.10, .19); for (let x = -210; x < 210;) { const w = R(44, 104); this.K.push([x + w / 2, y + h / 2, w, h, R(-1, 1), Math.floor(R(3))]); x += w; } y += h; }
    this.d = 1; this.sun = sp(1); this.st = Array.from({ length: 30 }, () => [rnd(-190, 190), rnd(), rnd(.5, 1.3), rnd(TAU)]); this.cat = 0; this.nc = 0; this.ct = 9; this.leap = null; this.rp = []; this.B.forEach(b => { b.z = sp(0); });
  }
  /** 太陽の場所。d: 0 朝 〜 1 昼すぎ（もとの絵） 〜 2 夕 〜 3 夜 */
  sunAt(d = this.d) { const q = this.q, u = clamp(d / 3), up = Math.sin((.12 + u * .76) * Math.PI), X = lerp(-142, 142, d <= 1 ? d * .80 : .80 + (d - 1) * .10), yb = -V.h / 2 + V.top, a = [X, -40 - up * 78, 29], b = [X, yb + 206 - up * 92, 46]; return this.L(a, b); }
  geo() { return { y0: Math.max(lerp(170, V.h / 2 + 4, this.q), (this.vb || 0) + 4), k: lerp(.585, clamp((V.h - V.top - 214) / this.top, .8, 1.32), this.q), x0: -198 }; }
  rect(b) { const G = this.geo(); return [G.x0 + b.x + b.w / 2, G.y0 - (b.y + b.h / 2) * G.k, b.w, b.h * G.k]; }
  at(x, y) { return this.B.find(b => { const [a, c, w, h] = this.rect(b); return Math.abs(x - a) <= w / 2 && Math.abs(y - c) <= h / 2; }); }
  tone(b) { return PENT[clamp(Math.round((b.y + b.h / 2) / this.top * 12), 0, 12)]; }
  down(x, y, f) { this.idle = 0; this.F.set(f.id, f); f.d.x = x; f.d.y = y; const [sx, sy, sr] = this.sunAt(); if (Math.hypot(x - sx, y - sy) < sr + 24) { f.d.sun = 1; f.d.dx = sx - x; note('bell', 72, { v: .5 }); note('harp', 60, { v: .5 }); this.sun.v += 6; return; } if (this.nc > .5 && !this.leap) { const [cx, cy, cs] = this.catAt(); if (Math.hypot(x - cx, y - cy + 32 * cs) < 40 * cs + 10) { this.meow(); return; } } const b = this.at(x, y); f.d.b = b; if (b) this.hop(b); else { note('harp', pick(PENT.slice(4)), { v: .45 }); fx('pop', { v: .25 }); const T = this.B.filter(b => b.top), c0 = T.reduce((a, b) => Math.abs(this.rect(b)[0] - x) < Math.abs(this.rect(a)[0] - x) ? b : a).c; if (this.rp.length < 26) T.forEach(b => { const n = Math.abs(b.c - c0); this.rp.push({ c: b.c, y: 1e4, t: n * .055, v: 400 * .86 ** n }); }); this.sun.v += 4; } }
  move(x, y, f) {
    this.idle = 0; if (f.d.sun) { const d0 = this.d, X = clamp((x + f.d.dx + 142) / 284, 0, 1.02); this.d = X < .80 ? X / .80 : clamp(1 + (X - .80) / .10, 1, 3); if (Math.floor(this.d * 5) !== Math.floor(d0 * 5)) note('harp', PENT[clamp(Math.round(11 - this.d * 3), 0, 12)], { v: .4 }); this.clock(d0); return; }
    const b = this.at(x, y); if (b && b !== f.d.b) { f.d.b = b; this.hop(b, .7); }
  }
  up(x, y, f) { this.F.delete(f.id); if (f.d.sun && Math.hypot(x - f.d.x, y - f.d.y) < 12) this.tour = 1; }
  hop(b, v = 1) { const m = this.tone(b); note('mari', m, { v: .85 }); note('mari', m + 12, { v: .22, t: .02 }); fx('bwood', { v: .18, rate: rnd(1, 1.5) }); b.hi = 1; b.r.v += rnd(-3, 3); b.z.v += 6.5; this.sun.v += 1.6 * v; for (const o of this.B) if (o.c === b.c && o.y >= b.y) o.o.v -= 520 * v * (o === b ? 1 : .8); if (this.rp.length < 26) for (let c = 0; c < TOWER.length; c++) { const n = Math.abs(c - b.c); if (n) this.rp.push({ c, y: b.y, t: n * .055, v: v * 390 * .82 ** n }); } this.played++; if (this.played === 26 && this.q > .5) this.co.run((function* () { yield* this.dayrun(); }).bind(this)()); }
  clock(d0) { if (this.d > 2.4 && d0 <= 2.4) this.night(); if (this.d < 1.8) { this.isN = 0; this.cat = 0; } }
  night() { if (this.isN) return; this.isN = 1; if (this.q > .5) this.talk('ga_yoru', .2); [60, 64, 67, 72].forEach((m, i) => note('harp', m, { v: .4, t: i * .1 })); this.co.run((function* () { yield 1.4; if (this.isN) { this.cat = 1; fx('bmeow', { v: .4 }); if (this.q > .5) this.talk('ga_neko', .5); } }).bind(this)()); }
  /** 夜だけ、平らな屋根にすわるねこ */
  catAt() { const b = this.B.find(b => b.c === this.ct && b.top), [x, y, , h] = this.rect(b); return [x, y - h / 2 + b.o.x * lerp(.55, 1, this.q), lerp(.62, 1.12, this.q)]; }
  meow() { const [x0, y0] = this.catAt(), L = [2, 6, 9].filter(c => c !== this.ct); this.ct = pick(L); const [x1, y1] = this.catAt(); this.leap = { x0, y0, x1, y1, t: 0 }; fx('bmeow', { v: .5, rate: rnd(.95, 1.15) }); note('mari', 72, { v: .5 }); note('mari', 79, { v: .5, t: .09 }); this.co.run((function* () { yield .48; const b = this.B.find(b => b.c === this.ct && b.top); if (b) { b.o.v -= 90; b.hi = .7; note('mari', this.tone(b), { v: .8 }); } }).bind(this)()); }
  drawCat(g) {
    const n = ease.out(clamp(this.nc)); if (n < .01) return; let [x, y, s] = this.catAt(); const o = this.leap, t = this.t; if (o) { const u = clamp(o.t / .48); x = lerp(o.x0, x, u); y = lerp(o.y0, y, u) - Math.sin(u * Math.PI) * 64 * s; } y += (1 - n) * 74 * s + 2 * s;
    const P = this.tl = this.tl || new Float32Array(18), w = Math.sin(t * 1.7) * .5; for (let i = 0; i < 9; i++) { const u = i / 8; P[i * 2] = x + (13 + 22 * Math.sin(u * 1.7) + w * u * u * 12) * s; P[i * 2 + 1] = y - (3 + 36 * u * u + (o ? 10 * u : 0)) * s; } g.strip(P, 9, u => (3.6 - u * 1.2) * s, [70, 52, 98]);
    g.spr('gal/kle_cat', x, y, s, 0, 1, 1 + Math.sin(t * 2.2) * .012); const bl = Math.sin(t * .9) > .985 ? .12 : 1; for (const d of [-1, 1]) { g.glow(x + d * 8 * s, y - 48 * s, 13 * s, [255, 214, 90], .34); g.round(x + d * 8 * s, y - 48 * s, 4.6 * s, 4.6 * s * bl, [252, 214, 84], 1, 5); g.round(x + d * 8 * s + Math.sin(t * .6) * 1.1 * s, y - 48 * s, 1.5 * s, 3.5 * s * bl, [26, 18, 40], 1, 5); }
  }
  /** 切れ目。太陽がひとりでに動いて、夜になり、また朝が来る */
  *dayrun() { if (this.busy) return; this.busy = 1; const d0 = this.d; yield* tween(4, p => { this.d = lerp(d0, 3, p); }); this.night(); yield 3.4; if (this.finish()) return; this.isN = 0; this.cat = 0; this.d = 0; yield* tween(3, p => { this.d = p; }); this.busy = 0; }
  update(dt) {
    if (this.tour && !this.busy) { this.tour = 0; this.co.run((function* () { this.busy = 1; const n = Math.floor(this.d + 1.01) % 4, d0 = n ? this.d : 0, e = this.d; yield* tween(1.3, p => { this.d = n ? lerp(d0, n, p) : p < .5 ? e : 0; }); this.clock(e); this.busy = 0; }).bind(this)()); }
    for (const b of this.B) { b.o.v += (-b.o.x * 260 - b.o.v * 9) * dt; b.o.x += b.o.v * dt; if (b.o.x > 0) { b.o.x = 0; b.o.v *= -.35; } spring(b.r, 0, 2.6, .3, dt); spring(b.z, 0, 3, .3, dt); b.hi = Math.max(0, b.hi - dt * 1.8); } for (const r of this.rp) if ((r.t -= dt) <= 0) for (const b of this.B) if (b.c === r.c && (b.y + b.h > r.y || b.top)) { b.o.v -= r.v; b.r.v += rnd(-2, 2); if (b.y <= r.y || b.top) b.hi = Math.max(b.hi, r.v / 560); } this.rp = this.rp.filter(r => r.t > 0); spring(this.sun, 1, 1.6, .3, dt); this.nc += (this.cat - this.nc) * Math.min(1, dt * 5); if (this.leap && (this.leap.t += dt) > .5) this.leap = null;
  }
  pal() { const d = clamp(this.d, 0, 3), i = Math.min(2, Math.floor(d)), t = d - i, A = SKY[i], B = SKY[i + 1]; return { a: mixc(A.a, B.a, t), b: mixc(A.b, B.b, t), c: mixc(A.c, B.c, t), k: lerp(A.k, B.k, t), s: mixc(A.s, B.s, t) }; }
  /** 形 i を、中心 (x, y)、はば w、高さ h で */
  sh(g, i, x, y, w, h, r, t, fl, a = 1) { const f = i || (h > w * 1.55 ? 2 : h < w * .66 ? 1 : 0); g.cell('gal/kle_set', 80, 4, f, x, y, 1, r, w / (f === 2 ? 31.4 : 62.8), h / (f === 1 ? 31.4 : f === 5 ? 32 : 62.8), a, t, fl, 0, f === 5 ? 0 : 0); }
  draw(g) {
    const p = this.pal(), q = this.q, H = lerp(333, V.h, q), n = clamp(this.d - 2); g.fade(-240, -V.h / 2 - 60, 480, V.h + 120, p.a, p.b);
    for (const [x, y, w, h, l, f] of this.K) { const c = mixc(p.a, p.b, clamp(y * 1.5)), k = l > 0 ? mixc(c, p.s, l * .10) : mixc(c, [30, 10, 24], -l * .13); this.sh(g, 0, x + (f - 1) * 2, -H / 2 + y * H, w * 1.05, h * H * 1.05, 0, k, 0); }
    for (const s of this.st) if (n > 0) g.glow(s[0], lerp(lerp(-160, -60, s[1]), lerp(-V.h / 2 + 20, -V.h * .1, s[1]), q), 5.4 * s[2], [255, 244, 200], n * (.6 + .4 * Math.sin(this.t * 2 + s[3])));
    const [sx, sy, sr] = this.sunAt(), R = sr * this.sun.x; g.glow(sx, sy, R * 3.2, p.s, .34 + .06 * Math.sin(this.t * 1.3)); g.shade(sx + 3, sy + 7, R * 1.12, R * 1.12, .34 * (1 - n)); const mn = ease.io(clamp((n - .35) / .5)); this.sh(g, 6, sx, sy, R * 2, R * 2, this.t * .05, p.s, 0, 1 - mn); if (mn > 0) { const M = this.mo = this.mo || new Float32Array(48); for (let i = 0; i < 24; i++) { const a = -.5 + (i / 23 - .5) * 3.9; M[i * 2] = sx - R * .12 + Math.cos(a) * R * .74; M[i * 2 + 1] = sy + Math.sin(a) * R * .74; } g.strip(M, 24, t => R * .30 * Math.sin(Math.PI * clamp(t, .01, .99)) ** .85, p.s, mn); }
    this.drawCat(g); const amb = (c, hi) => mixc(mixc(mixc([c[0] * p.c[0] / 255, c[1] * p.c[1] / 255, c[2] * p.c[2] / 255], p.a, p.k * .45), [c[0] * .36 + 22, c[1] * .30 + 22, c[2] * .44 + 72], n * .92), WHITE, hi * .32), lit = [255, 214, 104];
    for (const top of [false, true]) for (const b of this.B) {
      if (b.z.x > .02 !== top) continue; const [x, y0, w0, h0] = this.rect(b), z = 1 + b.z.x, w = w0 * z, h = h0 * z, y = y0 + b.o.x * lerp(.55, 1, q), k = b.hi, r = b.r.x * .05; if (b.flag) { const fy = y - h / 2, s = lerp(.62, 1, q), P = this.fp = this.fp || new Float32Array(12); P[0] = x; P[1] = fy + 4; P[2] = x; P[3] = fy - 26 * s; g.strip(P, 2, 1.1 * s, amb([70, 44, 40], 0)); const d = (b.c % 2 ? 1 : -1); for (let i = 0; i < 6; i++) { P[i * 2] = x + d * i * 4.6 * s; P[i * 2 + 1] = fy - 20 * s + Math.sin(this.t * 4 - i * .8 + b.c) * i * .55 * s; } g.strip(P, 6, t => 6.4 * s * (1 - t * .92) + .2, amb(KLP[b.c === 5 ? 7 : b.c === 3 ? 2 : 0], k)); }
      if (b.f === 5) g.cell('gal/kle_set', 80, 4, 5, x, y + h / 2, 1, r, w / 64, h / 32, 1, amb(KLP[b.k], k), k * .2, 0, 16); else this.sh(g, b.f, x, y, w * 1.02, h * 1.02, r, amb(KLP[b.k], k), k * .2);
      for (const [f, u, v, ww, hh, c, l] of b.X) { const on = l ? clamp(n * 1.5 - (b.j * 7 + b.c * 3) % 5 * .1 + k) : 0; this.sh(g, f, x + u * w, y + v * h, ww * w, hh * h, r, on > 0 ? mixc(amb(KLP[c], k), lit, on) : amb(KLP[c], k), k * .2 + on * .1); if (on > .1 && n > 0) g.glow(x + u * w, y + v * h, Math.max(ww * w, hh * h) * 1.5, [255, 190, 90], on * .34); }
    }
  }
  hint(t) { if (Math.floor(t / 5) % 2) { const [x, y] = this.sunAt(); return [x, y + 10]; } const b = this.B[(Math.floor(t / 5) * 7 + 23) % this.B.length], [x, y] = this.rect(b); return [x, y]; }
}

export const PICS = [Wave, Sun, Star, Mon, Kan, Kle];
