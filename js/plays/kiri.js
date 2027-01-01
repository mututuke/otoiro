// きりがみ。和紙をえらぶ → 折れる → 切る → ひらいて、窓の光にすかす
import { V, W, fingers, spr, names, canvas, clamp, lerp, ease, rnd, pick, shuffle, sp, spring, Co, TAU, wob, tween } from '../stage.js';
import { Actor, castFiles } from '../actors.js';
import { fx, say, note, Song } from '../sound.js';
import { app } from '../app.js';
import { Level } from '../level.js';
import { Fx, pointer, Idle, stand } from './common.js';
import { stamp, card, ink } from '../text.js';
import { Gl, KINDS, washi, palOf, fibers, blend, glow, rgb, tell, Palm, keepArt } from './lib_b.js';

const S = 1100;   // 紙の1辺（画素）
const YO = [62, 64, 67, 69, 71, 74, 76, 79, 81, 83, 86, 88, 91];   // 民謡の音階（レ ミ ソ ラ シ）

// ---------------------------------------------------------------- 折り紙の計算。紙の中心を (0, 0)、1辺を 1 とする
const mul = (A, B) => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3]];
const ap = (M, p) => [M[0] * p[0] + M[2] * p[1], M[1] * p[0] + M[3] * p[1]], inv = M => [M[0], M[2], M[1], M[3]];   // 折り返しと回転だけなので、逆は入れかえるだけでよい
/** 凸な形を、中心を通る直線で2つに分ける */
function split(P, n) {
  const A = [], B = [], d = P.map(p => p[0] * n[0] + p[1] * n[1]);
  P.forEach((p, i) => { const j = (i + 1) % P.length, a = d[i], b = d[j]; if (a >= -1e-9) A.push(p); if (a <= 1e-9) B.push(p); if (a * b < -1e-14) { const t = a / (a - b), q = [lerp(p[0], P[j][0], t), lerp(p[1], P[j][1], t)]; A.push(q); B.push(q); } });
  const ar = Q => Math.abs(Q.reduce((s, p, i) => { const q = Q[(i + 1) % Q.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)); return [A.length > 2 && ar(A) > 1e-7 ? A : null, B.length > 2 && ar(B) > 1e-7 ? B : null];
}
/** 折り方。[折り線の向き（度）, 動く側の符号]。どの線も中心を通るので、切った形は中心のまわりにくり返す */
const FOLDS = {
  2: { f: [[90, -1]], rot: 0 }, 4: { f: [[90, -1], [0, 1]], rot: 0 }, 8: { f: [[90, -1], [0, 1], [45, -1]], rot: 0 },
  6: { f: [[0, 1], [-60, 1], [-120, -1]], rot: 0 }, 12: { f: [[0, 1], [-60, 1], [-120, -1], [-90, 1]], rot: 15 },
};
const GEO = {};
/** 形（s 四角 / o 丸）と折り方から、面・途中の位置・細かい三角形をまとめて作る */
function geo(shape, n) {
  const id = shape + n; if (GEO[id]) return GEO[id];
  const F = FOLDS[n], K = F.f.length, sq = shape === 's' ? [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]] : Array.from({ length: 120 }, (_, i) => [Math.cos(i * TAU / 120) * .5, Math.sin(i * TAU / 120) * .5]);
  let A = [{ p: sq, m: [-1, 0, 0, 1], z: 0, h: [] }], line = [];   // うら返して置いてから折る。模様が外にくる
  for (const [deg, s] of F.f) {
    const a = deg * TAU / 360, u = [Math.cos(a), Math.sin(a)], nn = [-u[1] * s, u[0] * s], R = [Math.cos(2 * a), Math.sin(2 * a), Math.sin(2 * a), -Math.cos(2 * a)], stay = [], mv = [];
    for (const f of A) { const [M, T] = split(f.p, nn); if (T) stay.push({ ...f, p: T, h: [...f.h, { mv: 0, m: f.m, z: f.z }] }); if (M) mv.push({ ...f, p: M, h: [...f.h, { mv: 1, m: f.m, z: f.z }] }); }
    const zs = Math.max(...stay.map(f => f.z)), zm = Math.max(...mv.map(f => f.z)); let w = 0; for (const f of mv) for (const p of f.p) w = Math.max(w, p[0] * nn[0] + p[1] * nn[1]);
    line.push({ n: nn, u, w, zp: (zs + zm + 1) / 2 }); A = [...stay, ...mv.map(f => ({ ...f, p: f.p.map(q => ap(R, q)), m: mul(R, f.m), z: zs + 1 + zm - f.z }))];
  }
  // 紙の座標で、短い辺だけの三角形にする。長い辺を半分ずつにするので、となりの面との間にすき間ができない
  const tri = [], cut = (a, b, c, f) => { const L = [[a, b, c], [b, c, a], [c, a, b]].map(t => [Math.hypot(t[0][0] - t[1][0], t[0][1] - t[1][1]), t]).sort((p, q) => q[0] - p[0])[0]; if (L[0] > .085) { const [p, q, r] = L[1], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; cut(p, m, r, f); cut(m, q, r, f); } else tri.push([a, b, c, f]); };
  for (const f of A) { const P = f.p.map(q => ap(inv(f.m), q)), c = [0, 1].map(k => P.reduce((s, p) => s + p[k], 0) / P.length); f.sheet = P; P.forEach((p, i) => { const q = P[(i + 1) % P.length], cr = (p[0] - c[0]) * (q[1] - c[1]) - (p[1] - c[1]) * (q[0] - c[0]); cr < 0 ? cut(c, p, q, f) : cut(c, q, p, f); }); }
  const N = tri.length * 3, uv = new Float32Array(N * 2), st = Array.from({ length: K + 1 }, () => ({ x: new Float32Array(N), y: new Float32Array(N), z: new Float32Array(N), d: new Float32Array(N), mv: new Uint8Array(N) }));
  tri.forEach(([a, b, c, f], i) => [a, b, c].forEach((p, j) => { const v = i * 3 + j; uv[v * 2] = p[0] + .5; uv[v * 2 + 1] = p[1] + .5; for (let k = 0; k <= K; k++) { const q = ap(k < K ? f.h[k].m : f.m, p), s = st[k]; s.x[v] = q[0]; s.y[v] = q[1]; s.z[v] = k < K ? f.h[k].z : f.z; if (k < K) { s.mv[v] = f.h[k].mv; s.d[v] = Math.max(0, q[0] * line[k].n[0] + q[1] * line[k].n[1]); } } }));
  const box = k => { const s = st[k]; let a = 9, b = 9, c = -9, d = -9; for (let i = 0; i < N; i++) { a = Math.min(a, s.x[i]); c = Math.max(c, s.x[i]); b = Math.min(b, s.y[i]); d = Math.max(d, s.y[i]); } return [a, b, c, d]; };
  return GEO[id] = { id, shape, n, K, F: A, line, N, uv, st, wedge: A[0].p, box: st.map((_, k) => box(k)), rot: F.rot * TAU / 360 };
}
const inPoly = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };

/** 1枚の紙。折った形の上の「切りぬき」を1つだけ持ち、広げた紙の穴は、そこから折り目どおりに写して作る。だから、切った形とひらいた形は必ず合う */
class Paper {
  constructor(o) {
    Object.assign(this, o); this.res = o.res || S; const G = this.G = geo(this.shape, this.n), [a, b, c, d] = G.box[G.K], M = 5; this.x0 = a - M / this.res; this.y0 = b - M / this.res;
    const w = this.w = Math.ceil((c - a) * this.res) + M * 2, h = this.h = Math.ceil((d - b) * this.res) + M * 2;
    this.front = o.front || washi(this.kind, this.col, this.res, this.seed); this.mask = canvas(this.res, this.res); this.mx = this.mask.getContext('2d');
    this.pc = canvas(w, h); this.px = this.pc.getContext('2d', { willReadFrequently: true });
    // 折った形の中か。折り目のすぐ外は、中の鏡うつしで埋める（折り目に細いすき間が出ない）
    const im = this.px; im.save(); im.setTransform(this.res, 0, 0, this.res, -this.x0 * this.res, -this.y0 * this.res); im.beginPath(); G.wedge.forEach(p => im.lineTo(...p)); im.fill(); im.restore(); const D = im.getImageData(0, 0, w, h).data; this.in = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) this.in[i] = D[i * 4 + 3] > 127;
    this.band = []; const Cr = G.wedge.map((p, i) => [p, G.wedge[(i + 1) % G.wedge.length]]).filter(([p, q]) => Math.abs(p[0] * q[1] - p[1] * q[0]) < 1e-6);
    for (const [p, q] of Cr) { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), t = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], n = [-t[1], t[0]]; for (let s = 0; s <= L * this.res + 2; s += .5) for (let e = -4; e <= 4; e += .5) { const X = p[0] + t[0] * s / this.res + n[0] * e / this.res, Y = p[1] + t[1] * s / this.res + n[1] * e / this.res, i = this.idx(X, Y); if (i < 0 || this.in[i]) continue; const j = this.idx(p[0] + t[0] * s / this.res - n[0] * e / this.res, p[1] + t[1] * s / this.res - n[1] * e / this.res); if (j >= 0 && this.in[j]) this.band.push(i, j); } }
    this.A = new Uint8ClampedArray(w * h); for (let i = 0; i < w * h; i++) this.A[i] = D[i * 4 + 3]; for (let i = 0; i < this.band.length; i += 2) this.A[this.band[i]] = 255; this.full = this.A.reduce((s, v, i) => s + (v > 127 && this.in[i] ? 1 : 0), 0); this.push(); this.cuts = 0; this.recipe = [];
  }
  idx(x, y) { const i = Math.round((x - this.x0) * this.res - .5), j = Math.round((y - this.y0) * this.res - .5); return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : j * this.w + i; }
  /** そこに紙が残っているか（折った形の座標） */
  at(x, y) { const i = this.idx(x, y); return i >= 0 && this.in[i] && this.A[i] > 127; }
  /** 折った形の切りぬきを、広げた紙へ写す */
  push() {
    const { w, h, A, px } = this, im = px.createImageData(w, h); for (let i = 0; i < A.length; i++) { im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 255; im.data[i * 4 + 3] = A[i]; } px.putImageData(im, 0, 0);
    const g = this.mx, R = this.res; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, R, R); g.imageSmoothingQuality = 'high';
    for (const f of this.G.F) { g.save(); g.setTransform(R, 0, 0, R, R / 2, R / 2); const P = f.sheet, c = [0, 1].map(k => P.reduce((s, p) => s + p[k], 0) / P.length); g.beginPath(); P.forEach(p => { const d = Math.hypot(p[0] - c[0], p[1] - c[1]), q = 1 + .9 / R / d * 1.5; g.lineTo(c[0] + (p[0] - c[0]) * q, c[1] + (p[1] - c[1]) * q); }); g.clip(); const m = inv(f.m); g.transform(m[0], m[1], m[2], m[3], 0, 0); g.drawImage(this.pc, this.x0, this.y0, w / R, h / R); g.restore(); }
    this.dirty = true; this.flatC = null;
  }
  /** 切る。f(g) は切る線や形を塗る関数。つながりの切れた所は落ちる。落ちた形の一覧を返す */
  cut(f, chip = true) {
    const { w, h, px, A } = this, g = px, R = this.res; g.save(); g.setTransform(R, 0, 0, R, -this.x0 * R, -this.y0 * R); g.globalCompositeOperation = 'destination-out'; g.fillStyle = g.strokeStyle = '#000'; f(g); g.restore();
    const D = g.getImageData(0, 0, w, h).data, L = new Int32Array(w * h), st = new Int32Array(w * h), C = [null];
    for (let i = 0; i < w * h; i++) { if (L[i] || !this.in[i] || D[i * 4 + 3] <= 127) continue; const id = C.length, c = { n: 0, x0: w, y0: h, x1: 0, y1: 0 }; let q = 0; st[q++] = i; L[i] = id; while (q) { const k = st[--q], x = k % w, y = k / w | 0; c.n++; if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y; for (const j of [k - 1, k + 1, k - w, k + w]) if (!L[j] && this.in[j] && D[j * 4 + 3] > 127) { L[j] = id; st[q++] = j; } } C.push(c); }
    if (C.length < 2) { this.push(); return []; }
    let keep = 1; for (let i = 2; i < C.length; i++) if (C[i].n > C[keep].n) keep = i; const out = [], min = R * R * .00022;
    const take = (c, on) => { const m = 2, W_ = c.x1 - c.x0 + 1 + m * 2, H_ = c.y1 - c.y0 + 1 + m * 2, o = canvas(W_, H_), x = o.getContext('2d'), im = x.createImageData(W_, H_); for (let j = 0; j < H_; j++) for (let i = 0; i < W_; i++) { const X = c.x0 - m + i, Y = c.y0 - m + j; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const k = Y * w + X; im.data.fill(255, (j * W_ + i) * 4, (j * W_ + i) * 4 + 3); im.data[(j * W_ + i) * 4 + 3] = on(k); } x.putImageData(im, 0, 0); out.push({ mask: o, x: this.x0 + (c.x0 - m) / R, y: this.y0 + (c.y0 - m) / R, w: W_ / R, h: H_ / R, n: c.n }); };
    for (let i = 1; i < C.length; i++) if (i !== keep && C[i].n > min) take(C[i], k => L[k] === i || L[k - 1] === i || L[k + 1] === i || L[k - w] === i || L[k + w] === i ? A[k] : 0);
    if (chip) { const c = { n: 0, x0: w, y0: h, x1: 0, y1: 0 }; for (let i = 0; i < w * h; i++) if (this.in[i] && A[i] > 127 && D[i * 4 + 3] <= 127) { const x = i % w, y = i / w | 0; c.n++; if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y; } if (c.n > min) take(c, k => this.in[k] ? A[k] - D[k * 4 + 3] : 0); }
    for (let i = 0; i < w * h; i++) A[i] = !this.in[i] ? (A[i] && D[i * 4 + 3]) : L[i] === keep || L[i - 1] === keep || L[i + 1] === keep || L[i - w] === keep || L[i + w] === keep ? D[i * 4 + 3] : 0;
    for (let i = 0; i < this.band.length; i += 2) A[this.band[i]] = A[this.band[i + 1]];
    this.cuts++; this.push(); return out;
  }
  /** 切りぬいた紙を、平らに1枚の絵にする（小さく見せる時と、かざる時） */
  flat(size) {
    if (this.flatC?.width === size) return this.flatC; const c = canvas(size, size), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; if (this.shape === 'o') { g.beginPath(); g.arc(size / 2, size / 2, size / 2, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-in'; }
    g.drawImage(this.front, 0, 0, size, size); g.globalCompositeOperation = 'source-atop'; const p = g.createPattern(fibers(), 'repeat'); p.setTransform(new DOMMatrix().scale(size / 1180)); g.globalCompositeOperation = 'soft-light'; g.globalAlpha = .55; g.fillStyle = p; g.fillRect(0, 0, size, size); g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in'; g.drawImage(this.mask, 0, 0, size, size); if (this.shape === 'o') { g.beginPath(); g.arc(size / 2, size / 2, size / 2, 0, TAU); g.fill(); }
    return this.flatC = c;
  }
  free() { for (const c of [this.shared ? null : this.front, this.mask, this.pc, this.flatC]) if (c) c.width = c.height = 0; }
}

// ---------------------------------------------------------------- 立体の紙を描く
const VS = `in vec3 p;in vec3 n;in vec2 t;uniform vec4 R;uniform vec3 C;uniform vec2 tl;out vec2 uv;out vec3 nn;
void main(){vec3 q=p;float y=q.y-C.y;q.y=C.y+y*tl.x-q.z*tl.y;q.z=y*tl.y+q.z*tl.x;nn=vec3(n.x,n.y*tl.x-n.z*tl.y,n.y*tl.y+n.z*tl.x);uv=t;float s=C.z/(C.z-q.z);vec2 a=C.xy+(q.xy-C.xy)*s;gl_Position=vec4((a-R.xy)/R.zw*2.-1.,-q.z/1400.,1.);gl_Position.y*=-1.;}`;
const CUTA = `float m=texture(M,uv).a;float w=fwidth(m)*.6+.015;float a=smoothstep(.5-w,.5+w,m);if(a<.004)discard;`;
const FT = `precision highp float;in vec2 uv;in vec3 nn;uniform sampler2D F,M,P;out vec4 o;void main(){${CUTA}vec3 al=texture(F,uv).rgb;float f=texture(P,uv*2.1).r-.5;vec3 t=pow(al,vec3(.72))*(.90-f*.55)+.03;o=vec4(mix(vec3(1.),t,a),a);}`;
const FM = `#define XTR 168.
precision highp float;in vec2 uv;in vec3 nn;uniform sampler2D F,M,P,T,B;uniform vec4 L;uniform vec3 K;uniform vec2 ip;uniform vec2 E;out vec4 o;
void main(){${CUTA}
vec3 N=normalize(nn);bool fr=gl_FrontFacing;if(N.z<0.)N=-N;vec2 ux=dFdx(uv),uy=dFdy(uv),up=(uy*.8-ux*.6);
float f=texture(P,uv*2.1).r-.5,f2=texture(P,(uv+up*1.6)*2.1).r-.5;
vec3 al=texture(F,uv).rgb;if(!fr)al=mix(K,textureLod(F,uv,2.).rgb,.12);
vec2 d=uv-.5;float r=length(d),se=6.283185/L.w,th=(atan(d.y,d.x)-E.y)/se,ti=floor(th),fc=th-ti,dc=r*sin(min(min(fc,1.-fc)*se,1.57)),sg=mod(ti,2.)*2.-1.;vec2 et=vec2(-d.y,d.x)/max(r,1e-4);
N.xy-=L.z*sg*smoothstep(0.,.016,dc)*et*smoothstep(0.,.05,r);N=normalize(N);
vec3 Ld=normalize(vec3(-.5,-.62,.95));float df=mix(1.,clamp(dot(N,Ld)/Ld.z,.25,1.6),.85);
float hi=clamp(m-texture(M,uv+up*E.x).a,0.,1.),lo=clamp(m-texture(M,uv-up*E.x).a,0.,1.);
vec3 c=al*df*(1.+f*.10+(f-f2)*.9);c=mix(c,vec3(1.,.985,.95),hi*.55);c*=1.-lo*.30;c*=1.-exp(-dc*dc/9e-6)*L.z*1.2;
float ed=smoothstep(0.,.5,1.-textureLod(M,uv,2.2).a);
vec2 sp=vec2(gl_FragCoord.x,gl_FragCoord.y-XTR)*ip;vec3 t=texture(T,sp).rgb*texture(B,vec2(sp.x,1.-sp.y)).rgb;c=c*L.x+t*L.y*vec3(1.10,1.02,.88);c*=mix(vec3(1.),vec3(.70,.60,.56),ed*min(1.,L.y*1.6));c=mix(c,vec3(1.)-exp(-(c-.72)*3.57)*.28,step(vec3(.72),c));o=vec4(c*a,a);}`;
const XTR = 168;   // 画面の下に足した、光のもようの置き場（画素）
const VQ = `in vec3 p;out vec2 v;void main(){v=p.xy*.5+.5;gl_Position=vec4(p.xy,0.,1.);}`;
/** md 0: つくえに落ちる光（窓のさんの影と、紙をすけた色）/ 1: 紙の影 / 2: 穴からのびる光のすじ。ぼかして、小さい絵にする */
const FQ = `precision highp float;in vec2 v;uniform sampler2D T;uniform vec2 e,Zr;uniform float md,tab;uniform vec4 R,Z;uniform vec3 sun,bc;out vec4 o;
float ins(vec2 P){vec2 d=P-Z.xy;d=vec2(d.x*Zr.x+d.y*Zr.y,d.y*Zr.x-d.x*Zr.y);float r=Z.w>.5?length(d):max(abs(d.x),abs(d.y));return 1.-smoothstep(Z.z-3.,Z.z,r);}
void main(){vec2 P=vec2(R.x+v.x*R.z,R.y+(1.-v.y)*R.w);
if(md>1.5){float s=0.;for(int i=0;i<26;i++){float t=float(i)*.021;vec2 q=v+vec2(-.30,1.)*t;vec2 Q=vec2(R.x+q.x*R.z,R.y+(1.-q.y)*R.w);s+=(1.-texture(T,q).a)*ins(Q)*exp(-t*4.2);}s*=.085*smoothstep(0.,.16,v.y)*mix(1.,.4,ins(P)*texture(T,v).a);o=vec4(sun*s,s);return;}
vec4 s=vec4(0.);float n=0.;for(int i=-3;i<4;i++)for(int j=-3;j<4;j++){float w=exp(-float(i*i+j*j)*.16);s+=texture(T,v+vec2(i,j)*e)*w;n+=w;}s/=n;if(md>.5){o=vec4(0.,0.,0.,s.a);return;}
float h=tab-P.y,k=1.6+h*.013,m=smoothstep(15.-k,15.+k,P.x)*(1.-smoothstep(378.-k,378.+k,P.x))*smoothstep(7.5-k,7.5+k,abs(P.x-196.5))*smoothstep(24.-k,24.+k,h);for(int i=0;i<4;i++)m*=smoothstep(4.-k,4.+k,abs(h-172.-162.*float(i)));
vec3 c=s.rgb*mix(vec3(1.),bc,ins(P)*(1.-s.a));o=vec4(c*c*m*sun*exp(-h*.0009),1.);}`;
class View {
  constructor(x, y, w, h, r) {
    Object.assign(this, { x, y, w, h, r }); this.pw = Math.round(w * r); this.ph = Math.round(h * r); this.tw = this.pw >> 1; this.th = this.ph >> 1; this.lw = XTR; this.lh = Math.min(XTR, Math.round(XTR * h / w)) || XTR; this.T = {};
    this.G = new Gl(this.pw, this.ph + XTR, q => {
      const gl = q.gl; this.pt = q.prog(VS, FT, ['p', 'n', 't']); this.pm = q.prog(VS, FM, ['p', 'n', 't']); this.pq = q.prog(VQ, FQ, ['p']); this.T = {};
      this.vb = gl.createBuffer(); this.ub = gl.createBuffer(); this.qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.qb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), gl.STATIC_DRAW);
      this.tt = q.tex(null, { w: this.tw, h: this.th }); this.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tt, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this.tp = q.tex(fibers(), { mip: 1, wrap: 1 }); this.tb = this.back ? q.tex(this.back) : null; this.gid = null; this.cur = null;
    });
  }
  /** 後ろの明るさ（窓の外の景色をぼかしたもの） */
  light(c) { this.back = c; if (this.G.ok) this.tb = this.G.tex(c, {}, this.tb); }
  /** o: { p: 紙, k: 折った回数, q: 折っている途中 0〜1, un: ひらく向き, x,y: 位置, z: 1辺の長さ, rot, cx,cy: 中心に置く点, tilt, fr: 前の光, bk: 後ろの光, cr: 折りぐせ } */
  draw(o) {
    const q = this.G; if (!q.ok) return false; const gl = q.gl, { p } = o, G = p?.G || geo('s', 2), N = p ? G.N : 0;
    if (p && this.gid !== G.id) { this.gid = G.id; this.B = new Float32Array(N * 6); gl.bindBuffer(gl.ARRAY_BUFFER, this.ub); gl.bufferData(gl.ARRAY_BUFFER, G.uv, gl.STATIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, this.B.byteLength, gl.DYNAMIC_DRAW); }
    if (p && this.cur !== p) { this.cur = p; this.T.f = q.tex(p.front, { mip: 1 }, this.T.f); p.dirty = true; } if (p?.dirty) { p.dirty = false; this.T.m = q.tex(p.mask, { mip: 1 }, this.T.m); }
    if (p) { this.mesh(G, o); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.B); }
    const at = () => { gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12); gl.bindBuffer(gl.ARRAY_BUFFER, this.ub); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0); };
    const uni = P => { gl.useProgram(P.p); gl.uniform4f(P.u.R, this.x, this.y, this.w, this.h); gl.uniform3f(P.u.C, o.x, o.y, 1500); gl.uniform2f(P.u.tl, Math.cos(o.tilt || 0), Math.sin(o.tilt || 0)); q.bind(0, this.T.f); q.bind(1, this.T.m); q.bind(2, this.tp); gl.uniform1i(P.u.F, 0); gl.uniform1i(P.u.M, 1); gl.uniform1i(P.u.P, 2); };
    // すけて見える色。重なった紙の色を、かけ合わせる
    q.bind(3, null); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, this.tw, this.th); gl.clearColor(1, 1, 1, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.DST_COLOR, gl.ZERO, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); if (p) { at(); uni(this.pt); gl.drawArrays(gl.TRIANGLES, 0, N); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.pw, this.ph + XTR); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.viewport(0, XTR, this.pw, this.ph); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); if (p) { at(); uni(this.pm); q.bind(3, this.tt); const u = this.pm.u; gl.uniform1i(u.T, 3); gl.uniform4f(u.L, o.fr ?? .8, o.bk ?? .5, o.cr || 0, G.n); gl.uniform3f(u.K, .965, .93, .86); gl.uniform2f(u.ip, 1 / this.pw, 1 / this.ph); gl.uniform2f(u.E, this.r * .8, G.n === 2 ? TAU / 4 : 0); q.bind(4, this.tb); gl.uniform1i(u.B, 4);
    gl.drawArrays(gl.TRIANGLES, 0, N); }
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(this.pq.p); gl.bindBuffer(gl.ARRAY_BUFFER, this.qb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2); q.bind(0, this.tt); gl.uniform1i(this.pq.u.T, 0); const U = this.pq.u, b = o.bc || [1, 1, 1]; gl.uniform2f(U.e, .55 / this.lw, .55 / this.lh); gl.uniform1f(U.tab, o.tab); gl.uniform4f(U.R, this.x, this.y, this.w, this.h); gl.uniform4f(U.Z, o.x, o.y, o.k || !p ? 0 : o.z / 2, G.shape === 'o' ? 1 : 0); gl.uniform2f(U.Zr, Math.cos(o.rot || 0), Math.sin(o.rot || 0)); gl.uniform3f(U.sun, ...o.sun); gl.uniform3f(U.bc, ...b);
    for (const m of o.beam ? [0, 1, 2] : [0, 1]) { gl.viewport(m * XTR, 0, this.lw, this.lh); gl.uniform1f(this.pq.u.md, m); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    return true;
  }
  mesh(G, o) {
    const B = this.B, k = o.k, s = G.st[k], q = k < G.K ? clamp(o.q || 0) : 0, Z = o.z, co = Math.cos(o.rot || 0) * Z, si = Math.sin(o.rot || 0) * Z, cx = o.cx || 0, cy = o.cy || 0, e = .55, X = o.x, Y = o.y, tc = Math.cos(o.turn || 0), ts = Math.sin(o.turn || 0); let C, H, P, L, zp = 0;
    if (q > 0) { L = G.line[k]; zp = L.zp * e; const n = 40, lag = .55; C = this.C ||= new Float32Array(n + 2); H = this.H ||= new Float32Array(n + 2); P = this.P ||= new Float32Array(n + 2); C[0] = H[0] = 0; for (let i = 0; i <= n; i++) { const t = i / n, u = ease.sine(clamp((o.un ? 1 - q : q) * (1 + lag) - lag * (1 - t))); P[i] = Math.PI * (o.un ? 1 - u : u); if (i) { const a = (P[i] + P[i - 1]) / 2; C[i] = C[i - 1] + Math.cos(a) / n; H[i] = H[i - 1] + Math.sin(a) / n; } } P[n + 1] = P[n]; C[n + 1] = C[n]; H[n + 1] = H[n]; }
    for (let v = 0, j = 0; v < G.N; v++) {
      let x = s.x[v], y = s.y[v], z = s.z[v] * e, nx = 0, ny = 0, nz = 1;
      if (q > 0 && s.mv[v]) { const d = s.d[v], t = Math.min(1, d / L.w) * 40, i = t | 0, f = t - i, a = P[i] + (P[i + 1] - P[i]) * f, sa = Math.sin(a), ca = Math.cos(a), zz = z - zp, d2 = (C[i] + (C[i + 1] - C[i]) * f) * L.w - zz / Z * sa; x += (d2 - d) * L.n[0]; y += (d2 - d) * L.n[1]; z = zp + (H[i] + (H[i + 1] - H[i]) * f) * L.w * Z + zz * ca; nx = -L.n[0] * sa; ny = -L.n[1] * sa; nz = ca; }
      x -= cx; y -= cy; if (ts || tc < 0) { const a = x * tc - z / Z * ts; z = x * Z * ts + z * tc; x = a; const b = nx * tc - nz * ts; nz = nx * ts + nz * tc; nx = b; } B[j++] = X + x * co - y * si; B[j++] = Y + x * si + y * co; B[j++] = z; B[j++] = (nx * co - ny * si) / Z; B[j++] = (nx * si + ny * co) / Z; B[j++] = nz;
    }
  }
  /** m: 0 つくえの光、1 影、2 光のすじ */
  put(g, m) { g.drawImage(this.G.cv, m * XTR, this.ph + XTR - this.lh, this.lw, this.lh, this.x, this.y, this.w, this.h); }
  free() { this.G.free(); }
}

// ---------------------------------------------------------------- 切りぬく形（まん中 0,0、大きさ 1）
const star = (g, n, a, b, r0 = -TAU / 4) => { for (let i = 0; i < n * 2; i++) { const q = i & 1 ? b : a, t = r0 + i * TAU / n / 2; g[i ? 'lineTo' : 'moveTo'](Math.cos(t) * q, Math.sin(t) * q); } g.closePath(); };
const SHAPE = {
  star: g => star(g, 5, 1.05, .46), heart: g => { g.moveTo(0, .95); g.bezierCurveTo(-1.35, 0, -.95, -.95, -.42, -.85); g.bezierCurveTo(-.15, -.8, 0, -.55, 0, -.42); g.bezierCurveTo(0, -.55, .15, -.8, .42, -.85); g.bezierCurveTo(.95, -.95, 1.35, 0, 0, .95); g.closePath(); },
  drop: g => { g.moveTo(0, -1.1); g.bezierCurveTo(.25, -.55, .72, -.1, .72, .32); g.arc(0, .32, .72, 0, Math.PI); g.bezierCurveTo(-.72, -.1, -.25, -.55, 0, -1.1); g.closePath(); }, round: g => { g.moveTo(.82, 0); g.arc(0, 0, .82, 0, TAU); g.closePath(); },
  flower: g => { for (let i = 0; i <= 60; i++) { const t = i / 60 * TAU, r = .74 + .26 * Math.cos(t * 5); g[i ? 'lineTo' : 'moveTo'](Math.sin(t) * r, -Math.cos(t) * r); } g.closePath(); }, leaf: g => { g.moveTo(0, -1.15); g.quadraticCurveTo(.85, 0, 0, 1.15); g.quadraticCurveTo(-.85, 0, 0, -1.15); g.closePath(); },
  moon: g => { g.arc(0, 0, .95, TAU * .12, TAU * .88); g.quadraticCurveTo(-.05, 0, Math.cos(TAU * .12) * .95, Math.sin(TAU * .12) * .95); g.closePath(); }, dia: g => { g.moveTo(0, -1.05); g.lineTo(.66, 0); g.lineTo(0, 1.05); g.lineTo(-.66, 0); g.closePath(); },
  tri: g => { g.moveTo(0, -.95); g.lineTo(.95, .75); g.lineTo(-.95, .75); g.closePath(); },
};
const SHAPES = Object.keys(SHAPE);

// ---------------------------------------------------------------- 季節。1回ごとに、窓の外が変わる
const SEA = { spr: { sun: [.44, .35, .23], fall: ['#F9C3D2', '#FDE3EA', '#F2A5BA'], v: 34 }, sum: { sun: [.48, .39, .23], fall: ['#FFFFFF', '#FFF6D8'], v: -7 }, aut: { sun: [.52, .32, .14], fall: ['#E2483D', '#F08A3C', '#F6C445'], v: 44 }, win: { sun: [.37, .34, .30], fall: ['#FFFFFF', '#F4F9FF'], v: 26 } };
const BACK = ['#F6C445', '#E2483D', '#3D7CC9', '#5DA667', '#F29BB0', '#8A63B5', '#F08A3C', '#8FD0E8'];
/** 二枚目の紙。色がゆっくり変わる「ぼかし染め」の和紙 */
function bokashi(col, shape) {
  const N = 420, c = canvas(N, N), g = c.getContext('2d'), l = g.createLinearGradient(0, 0, N * .3, N); l.addColorStop(0, blend(col, '#FFFDF4', .34)); l.addColorStop(.55, col); l.addColorStop(1, blend(col, '#5A2B4A', .16)); g.fillStyle = l; g.beginPath(); shape === 'o' ? g.arc(N / 2, N / 2, N / 2 - 1, 0, TAU) : g.rect(0, 0, N, N); g.fill();
  g.globalCompositeOperation = 'soft-light'; g.globalAlpha = .8; g.fillStyle = g.createPattern(fibers(), 'repeat'); g.beginPath(); shape === 'o' ? g.arc(N / 2, N / 2, N / 2 - 1, 0, TAU) : g.rect(0, 0, N, N); g.fill(); return c;
}

export default class {
  static files() { return [...names('kir/'), ...names('ui/conf'), 'pnd/hand1', 'pnd/handD', ...castFiles(['cat'])]; }
  static sounds() { return ['mari', 'harp', 'mbox', 'bell', 'pad', 'fx_sparkle', 'fx_bsnip', 'fx_bpunch', 'fx_bfold', 'fx_bcrease', 'fx_bopen', 'chokichoki', 'pattan', 'hiraku', 'ohana_mitai', 'yuki_mitai', 'hoshi_mitai', 'kirei', 'dekita', 'sugoi', 'dorekana', 'ooatari', 'onajik', 'mou1kai']; }
  constructor() {
    this.co = new Co(); this.fx = new Fx(); this.idle = new Idle(5); this.lv = new Level('kiri', [1, 1, 2, 3, 4]); this.t = 0; this.round = 0; this.hung = []; this.scr = []; this.phase = ''; this.st = { k: 0, q: 0 }; this.pose = { x: W / 2, y: 380, z: 300, rot: 0, cx: 0, cy: 0 }; this.lit = 0; this.cut = new Map(); this.sci = []; this.pq = []; this.bf = []; this.spin = 0; this.pk = 0;
    this.cat = new Actor('cat', { s: .4 }); this.nap = 0; this.seas = shuffle(Object.keys(SEA)); this.sea = this.seas[0]; this.sun = [...SEA[this.sea].sun]; this.air = Array.from({ length: 15 }, (_, i) => ({ x: rnd(W), y: rnd(700), s: rnd(.6, 1.3), p: rnd(TAU), c: i })); this.mote = Array.from({ length: 16 }, () => ({ x: rnd(W), y: rnd(1), p: rnd(TAU), s: rnd(.6, 1.5) }));
    this.sc = { x: 0, y: 0, r: -.1, o: .12, on: 0 }; this.buttons = [this.lv.button(0), Object.assign(app.button('open', 0, () => this.open()), { s: 1.35, hide: () => this.phase !== 'cut' || this.lv.n === 1 || !this.p?.cuts, draw: (g, x, y, s) => this.openIcon(g, x, y, s) }), Object.assign(app.button('gallery', 0, () => this.save()), { s: 1.15, hide: () => this.phase !== 'show' || this.saved })];
    this.palm = new Palm(); this.palm.guard(this.buttons[0]); this.palm.guard(this.buttons[2]); for (const b of this.buttons.slice(1)) Object.defineProperties(b, { x: { get: () => W - 44 }, y: { get: () => this.tab + 40 } }); Object.defineProperty(this.buttons[1], 's', { get: () => 1.35 * (1 + .42 * this.pk) });
    this.song = new Song({ bpm: 66, mel: [[null, 16]], chords: [0, 1, 0, 2], meter: 4, acc: c => [[0, 'pad', [50, 47, 43][c], 3.6, .32], [0, 'harp', [50, 47, 43][c], 2, .34], [1, 'harp', [57, 59, 50][c], 2, .22], [2, 'harp', [62, 62, 59][c], 2, .26], [3, 'harp', [66, 67, 62][c] + (c === 0 ? -2 : 0), 1, .18]] }, { loop: true, v: .8 });
  }
  layout() {
    const k = Math.min(V.k, 2.4); this.tab = V.h - clamp(V.h * .225, 150, 196); this.top = V.top + 66; this.y0 = (this.top + this.tab - 6) / 2; this.size = Math.min(330, this.tab - this.top - 26);
    const id = [V.h, V.top, k].join(); if (this.v?.key !== id) { this.v?.free(); this.v = new View(-8, V.top + 36, W + 16, V.h - 118 - V.top - 36, k); this.v.key = id; this.look(this.sea); }
    stand(this.cat, 58, V.h - 26); if (!this.phase) this.pose.y = this.y0; Object.assign(this.sc, this.on(this.lv.n === 1 ? 'punch' : 'sc'));
  }
  /** 道具を置いておく所 */
  on(k) { return k === 'sc' ? { x: 236, y: V.h - 46 - V.bot * .3, r: -.13 } : { x: 246, y: V.h - 30 - V.bot * .3, r: .06 }; }
  /** ゆっくり考えている間は、時間が来ても終わらせない */
  get calm() { return 15; }
  enter() { this.song.start(.4); this.co.run(this.main()); }
  leave() { this.gone = 1; this.wipe(); this.v?.free(); for (const h of this.hung) h.c.width = 0; for (const s of this.scr) s.c.width = 0; if (this.vw) this.vw.width = 0; if (this.vw0) this.vw0.width = 0; }
  /** とちゅうの紙を、ぜんぶ片づける */
  wipe() { this.p?.free(); this.off?.forEach(o => { o.c.width = 0; if (o.front) o.front.width = 0; }); this.qs?.forEach(o => { if (o.p !== this.p) o.p.free(); o.c.width = 0; }); for (const k of ['ref', 'back', 'back0']) { if (this[k]?.c) this[k].c.width = 0; this[k] = null; } if (this.mod) { this.mod.c.width = this.mod.m.width = 0; this.mod = null; } if (this.dif) { this.dif.c.width = 0; this.dif = null; } this.two = null; this.tries = 0; if (this.fr4) { this.fr4.width = 0; this.fr4 = null; } this.p = this.off = this.qs = this.marks = this.guideA = null; this.bf = []; }
  onLevel(n) { this.co.clear(); this.cut.clear(); this.sci = []; this.pq = []; this.wipe(); this.phase = ''; this.round = 0; this.want = false; this.blow(); Object.assign(this.sc, this.on(n === 1 ? 'punch' : 'sc')); this.co.run(this.main()); }

  // ---------------------------------------------------------------- 窓の外
  /** 景色を、ピントの外れた絵にしておく。紙の後ろの明るさにも使う（小さな赤いヨットなどが、紙のしみに見えないように、うんとぼかす） */
  look(n) {
    this.sea = n; const H = this.tab, w = 196, h = Math.round(H / 2), a = canvas(w, h), q = a.getContext('2d'); q.scale(.5, .5); q.imageSmoothingQuality = 'high'; spr(q, 'kir/v_' + n, 0, H);
    const c = canvas(W * 1.2, H * 1.2), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(a, 0, 0, c.width, c.height); const r = g.createRadialGradient(c.width * .2, c.height * .16, 0, c.width * .2, c.height * .16, c.height * .8); r.addColorStop(0, 'rgba(255,250,225,.42)'); r.addColorStop(.5, 'rgba(255,248,225,.13)'); r.addColorStop(1, 'rgba(255,248,225,0)'); g.fillStyle = r; g.fillRect(0, 0, c.width, c.height); this.vw = c;
    const v = this.v, B = 72, b = canvas(B, Math.round(B * v.h / v.w)), x = b.getContext('2d'), z = B / v.w; x.fillStyle = '#FFF'; x.fillRect(0, 0, B, b.height); const far = [118, 30, 11].reduce((s, w) => { const t = canvas(w, Math.max(2, Math.round(s.height * w / s.width))), q = t.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(s, 0, 0, t.width, t.height); return t; }, c); x.globalAlpha = .42; x.imageSmoothingQuality = 'high'; x.drawImage(far, 0, 0, far.width, far.height, -v.x * z, -v.y * z, W * z, H * z); x.globalAlpha = 1; x.setTransform(z, 0, 0, z, -v.x * z, -v.y * z);
    for (const [d, al] of [[13, .10], [9, .13], [5, .16]]) { x.fillStyle = `rgba(82,50,34,${al})`; x.fillRect(196.5 - d - 3, 0, d * 2 + 6, H); for (let i = 0; i < 4; i++) x.fillRect(-10, H - 172 - i * 162 - d, W + 20, d * 2); } v.light(b);
  }
  turnSeason() { const i = (this.seas.indexOf(this.sea) + 1) % 4; if (this.vw0) this.vw0.width = 0; this.vw0 = this.vw; this.look(this.seas[i]); this.fade = 0; }

  // ---------------------------------------------------------------- 1回の流れ
  * main() {
    for (; ;) {
      const n = this.lv.n; if (n === 4) yield* (this.round % 2 ? this.copy() : this.quiz()); else { yield* this.choose(); yield* this.fold(); yield* this.cutting(); yield* this.unfold(); yield* this.show(); this.lv.win(true); }
      if (app.breath()) return; yield* this.hang(); this.round++; this.blow(); this.turnSeason(); yield .35;
    }
  }
  /** 3枚の和紙が、窓の前に下がっている */
  * choose() {
    const L = this.lv.n, ks = shuffle(KINDS.filter(k => !this.last?.includes(k))).slice(0, 3); this.last = [...(this.last || []).slice(-3), ...ks]; this.pickd = null; const s = Math.min(156, (this.tab - this.top - 78) / 2.12), S2 = Math.round(s * V.k);
    const at = [[W / 2 - s * .5 - 30, this.top + 14], [W / 2 + 4, this.top + s + 62], [W / 2 + s * .5 + 30, this.top + 26]]; this.off = []; this.phase = 'choose'; this.idle.touch();
    for (let i = 0; i < 3; i++) {
      const kind = ks[i], q = Math.floor(rnd(9)), col = this.sea === 'win' && kind === 'unryu' && q % 6 === 2 ? q + 1 : q /* 雪の窓に 生成りの紙だと、切った形が見えにくい */, seed = 1 + Math.floor(rnd(999)), shape = L >= 3 && i !== 1 ? 'o' : 's', c = canvas(S2, S2), g = c.getContext('2d'), a = washi(kind, col, S, seed), arc = () => { g.beginPath(); shape === 'o' ? g.arc(S2 / 2, S2 / 2, S2 / 2, 0, TAU) : g.rect(0, 0, S2, S2); };
      g.imageSmoothingQuality = 'high'; arc(); g.clip(); g.drawImage(a, 0, 0, S2, S2); g.globalCompositeOperation = 'soft-light'; g.globalAlpha = .5; const p = g.createPattern(fibers(), 'repeat'); p.setTransform(new DOMMatrix().scale(S2 / 560)); g.fillStyle = p; g.fillRect(0, 0, S2, S2); g.globalCompositeOperation = 'screen'; g.globalAlpha = .13; g.fillStyle = '#FFF2D0'; g.fillRect(0, 0, S2, S2);
      const o = { kind, col, seed, shape, c, front: a, x: at[i][0], y: at[i][1], s, dy: sp(-420), r: sp(0), i, on: true }; this.off.push(o); fx('swishD', { v: .3, rate: 1 + i * .1 }); note('harp', YO[i * 2 + 1], { v: .5 }); yield .13;
    }
    yield () => this.pickd != null || (this.idle.t > (L === 1 ? 6 : 12) && (this.pickd = 1, true)); const o = this.off[this.pickd]; o.gone = true; note('harp', YO[4], { v: .8 }); note('mbox', YO[8], { t: .06, v: .5 }); fx('stick', { v: .5 }); this.cat.look = { x: o.x, y: o.y };
    this.p = new Paper({ kind: o.kind, col: o.col, seed: o.seed, shape: o.shape, n: this.foldN(o.shape), front: o.front }); o.front = null; for (const q of this.off) if (q !== o) { q.out = true; q.front.width = 0; q.front = null; }
    const P = this.pose; Object.assign(P, { x: o.x, y: o.y + o.s / 2 + 8, z: o.s, rot: o.r.x, cx: 0, cy: 0 }); this.st = { k: 0, q: 0 }; this.phase = 'fly'; this.turn = Math.PI; this.lit = 1; const a = { ...P };
    yield* tween(.5, q => { P.x = lerp(a.x, W / 2, q); P.y = lerp(a.y, this.y0, q) - Math.sin(q * Math.PI) * 14; P.z = lerp(a.z, this.size, q); P.rot = lerp(a.rot, 0, q); this.tilt = Math.sin(q * Math.PI) * .5; }); yield .15; this.off.forEach(o => o.c.width = 0); this.off = null;
  }
  foldN(shape) { const { n, q } = this.lv; if (shape === 'o') return n >= 3 && (q > 0 || this.round % 2) ? 12 : 6; return n === 1 ? (this.round ? pick([4, 4, 8]) : 4) : n === 2 ? (q > 0 ? pick([4, 8]) : pick([2, 4, 4])) : 8; }
  /** k 回折った時の、紙の置き方。小さくなるほど近づいて、画面いっぱいに見せる */
  at(k) { const G = this.p.G, b = G.box[k], w = b[2] - b[0], h = b[3] - b[1], cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2; if (!k) return { z: this.size, cx, cy, rot: 0 }; const rot = k === G.K ? G.rot : 0, z = Math.min(312 / (w * Math.cos(rot) + h * Math.sin(rot)), (this.tab - this.top - 30) / h, k === G.K ? 640 : 480); return { z, cx, cy, rot }; }
  mix(a, b, q) { for (const k of ['z', 'cx', 'cy', 'rot']) this.pose[k] = lerp(a[k], b[k], q); this.pose.x = W / 2; this.pose.y = this.y0; }
  * fold() {
    this.phase = 'fold'; const K = this.p.G.K; if (!this.said1) { this.said1 = 1; say('pattan'); } fx('flip', { v: .6 }); yield* tween(.42, q => { this.turn = Math.PI * (1 - q); });
    for (let k = 0; k < K; k++) { fx('bfold', { v: .7, rate: 1 + k * .08 }); note('harp', YO[2 + k * 2], { v: .55 }); const a = this.at(k), b = this.at(k + 1); let hit = 0; yield* tween(.62 - k * .05, q => { this.st = { k, q }; this.mix(a, b, ease.io(clamp(q * 1.25 - .2))); if (q > .86 && !hit) { hit = 1; fx('bcrease', { v: .6, rate: 1 + k * .1 }); note('mbox', YO[4 + k], { v: .5 }); } }, ease.sine); this.st = { k: k + 1, q: 0 }; this.pop = .03; yield .06; }
  }
  * cutting() {
    this.phase = 'cut'; this.idle.touch(); this.hits = 0; this.cutT = 0; this.auto = false; if (this.lv.n > 1 && this.round < 1) say('chokichoki', { t: .2 });
    if (this.lv.n < 4) this.co.run(this.demo(this.p));
    if (this.lv.n === 1) { yield () => (this.hits >= 5 && this.cutT > 1.6 && !this.pq.length) || (this.hits > (this.auto ? 2 : 0) && this.idle.t > (this.auto ? 1.4 : 4.6)); yield .75; }
    else yield () => this.want || (this.p.cuts > 0 && this.idle.t > this.wait() + 3.9 && !this.cut.size);
    this.want = false; this.pk = 0; this.st = { k: this.p.G.K, q: 0 }; this.pq = []; this.cut.clear(); this.sci.forEach(s => s.out = 1);
  }
  /** 切ったあと、この秒数さわらないでいると、ひらく方へさそう。4つめの星は、お手本の数だけ切るまでは考える時間が要るので長め */
  wait() { return this.auto ? 2 : this.lv.n < 4 ? 4.6 : this.p.cuts >= (this.guideA?.length || 1) ? 3.4 : 7; }
  /** 見ているだけの子には、道具が自分で切ってみせる */
  * demo(p) {
    const on = () => this.p === p && this.phase === 'cut', w = p.G.wedge, c = [0, 1].map(i => w.reduce((s, q) => s + q[i], 0) / w.length); yield () => !on() || (!p.cuts && !this.cut.size && this.idle.t > 4.8); if (!on() || this.hits) return; this.auto = true;
    if (this.lv.n === 1) { for (let i = 0; i < 3 && on() && this.auto; i++) { const v = w[i % w.length], q = this.toS(lerp(c[0], v[0], .42), lerp(c[1], v[1], .42)); this.pq.push(q); yield .62; } return; }
    const n = Math.floor(rnd(3)), F = t => n === 0 ? [Math.sin(t) ** 3, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16] : n === 1 ? [Math.sin(t) * (1 + .26 * Math.cos(5 * t)) * .9, -Math.cos(t) * (1 + .26 * Math.cos(5 * t)) * .9] : [Math.sin(t) * .5 * Math.abs(Math.sin(t / 2)) * 1.7, -Math.cos(t)], o = this.toS(...c); let r = 46;
    for (; r > 14; r -= 3) { let ok = true; for (let i = 0; i < 24; i++) { const q = F(i / 24 * TAU); if (!p.at(...this.toF(o[0] + q[0] * r * 1.15, o[1] + q[1] * r * 1.15))) ok = false; } if (ok) break; }
    const f = { id: 'demo', d: {}, x: 0, y: 0 }, put = t => { const q = F(t); f.x = o[0] + q[0] * r; f.y = o[1] + q[1] * r; }; put(0); this.down(f); let t = 0; const t0 = this.t; while (t < 1 && on() && this.cut.has('demo')) { yield 'frame'; t = Math.min(1, (this.t - t0) / 1.7); put(t * TAU * .995); this.move(f); } if (on() && this.cut.has('demo')) this.up(f);
  }
  open() { if (this.phase === 'cut' && this.p?.cuts) { this.want = true; note('bell', YO[5], { v: .4 }); } }
  /** 1つずつひらく。後ろから光がさして、穴から明かりがこぼれる */
  * unfold(quiet) {
    this.phase = 'open'; const K = this.p.G.K; if (!quiet) tell('hiraku'); yield .25;
    for (let k = K - 1; k >= 0; k--) { const a = this.at(k + 1), b = this.at(k), j = K - 1 - k; fx('bopen', { v: .7, rate: 1 + j * .06 }); for (let i = 0; i < 5; i++) note('harp', YO[Math.min(12, j * 2 + i)], { t: i * .07, v: .5 + j * .05 }); yield* tween(.72, q => { this.st = { k, q: 1 - q, un: 1 }; this.mix(a, b, ease.io(clamp(q * 1.3 - .1))); this.lit = (j + q) / K; }, ease.sine); this.st = { k, q: 0 }; this.pop = .02; yield .05; }
    fx('flip', { v: .7 }); note('harp', YO[10], { v: .6 }); yield* tween(.5, q => { this.turn = Math.PI * q; });
  }
  /** 光にすかして見る。さわると回る。★3からは、後ろに二枚目の紙が入る */
  * show() {
    this.phase = 'show'; this.saved = false; this.lit = 1; this.idle.touch(); this.pop = .05; this.spin = 0; const y = this.y0, n = this.p.G.n; fx('sparkle', { v: .6 }); [2, 5, 7, 9].forEach((i, j) => note('bell', YO[i], { t: j * .09, v: .4 })); this.fx.confetti(W / 2, y, 14, .7); this.cat.hop(1); this.cat.eyes = 'happy'; this.cat.mouth = 'Laugh'; yield .7; tell(pick(n > 6 ? ['yuki_mitai', 'kirei', 'ohana_mitai'] : ['kirei', 'dekita', 'ohana_mitai', 'hoshi_mitai']));
    if (this.lv.n >= 3) { yield .7; this.slide(); } else if (this.round && Math.random() < .34) { yield .5; pick([() => this.fly(), () => this.dance()])(); }
    this.idle.t = 0; yield* this.rest(this.lv.n === 1 ? 4.4 : 6, this.lv.n === 1 ? 11 : 30); this.cat.eyes = 'open'; this.cat.mouth = null;
  }
  /** a 秒さわらないか、b 秒たったら、つぎへ。たたき続けていても先へ進む */
  * rest(a, b) { const t = this.t; yield () => this.idle.t > a || this.t - t > b; }
  slide() {
    const r = this.p.shape === 'o', cs = BACK.filter(c => c !== this.back?.col && palOf(this.p.kind, this.p.col).every(p => { const a = rgb(p.length === 7 ? p : '#ffffff'), b = rgb(c); return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > 74; })), col = pick(cs.length ? cs : BACK);
    if (this.back0?.c) this.back0.c.width = 0; this.back0 = this.back; this.back = { col, c: bokashi(col, r ? 'o' : 's'), x: sp(1), d: Math.random() < .5 ? 1 : -1 }; if (this.dif) this.dif.on = 0; fx('swishU', { v: .5 }); note('harp', YO[3], { v: .6 }); note('harp', YO[7], { v: .6, t: .16 }); note('bell', YO[9], { v: .4, t: .34 }); this.idle.touch();
  }
  /** 同じ紙でできた、ちょうちょが飛び出す */
  fly() {
    for (let i = 0; i < 4; i++) { const c = canvas(150, 150), g = c.getContext('2d'); g.translate(4, 75); g.beginPath(); g.moveTo(0, 8); g.bezierCurveTo(14, -52, 62, -78, 118, -62); g.bezierCurveTo(142, -52, 122, -6, 70, 4); g.bezierCurveTo(112, 14, 112, 58, 72, 66); g.bezierCurveTo(38, 70, 12, 44, 0, 18); g.closePath(); g.save(); g.clip(); const f = this.p.front; g.drawImage(f, rnd(300), rnd(300), 640, 640, -10, -76, 170, 170); const l = g.createLinearGradient(0, 0, 130, 0); l.addColorStop(0, 'rgba(50,20,40,.32)'); l.addColorStop(.3, 'rgba(255,250,235,.16)'); l.addColorStop(1, 'rgba(255,250,235,0)'); g.fillStyle = l; g.fillRect(0, -76, 150, 150); g.restore(); g.strokeStyle = 'rgba(255,253,244,.85)'; g.lineWidth = 3.4; g.stroke(); this.bf.push({ c, x: W / 2, y: this.y0, t: -i * .22, i, p: rnd(TAU), s: rnd(.8, 1.1) }); }
    fx('sparkle', { v: .5 }); [4, 6, 8, 10].forEach((n, i) => note('bell', YO[n], { t: i * .22, v: .4 }));
  }
  /** つくえの切れはしが舞い上がって、紙のまわりで輪になっておどる */
  dance() { const L = this.scr.filter(s => s.land), n = L.length; L.forEach((s, i) => { s.land = 0; s.ring = { a: i / n * TAU, t: -i * .03, x: s.x, y: s.y }; }); fx('swishU', { v: .5 }); [2, 4, 6, 7, 9, 11].forEach((i, j) => note('harp', YO[i], { t: j * .16, v: .55 })); }
  /** できた切り紙を、小さくして、上のひもにとめる */
  * hang() {
    const px = 56, c = this.p.flat(Math.round(px * V.k * 1.5)), P = this.pose, a = { ...P }, r0 = P.rot % TAU; const h = { c, s: px, sw: sp(.5), a: 0 }; this.p.flatC = null; if (this.hung.length > 3) this.hung.shift().c.width = 0; this.hung.push(h); this.phase = 'hang'; fx('swishU', { v: .4 }); if (this.back) { const b = this.back.c, q = canvas(c.width, c.width), g = q.getContext('2d'); g.drawImage(b, 0, 0, q.width, q.width); g.drawImage(c, 0, 0); c.getContext('2d').drawImage(q, 0, 0); }
    const i = this.hung.length - 1; yield* tween(.6, q => { const [x, y] = this.pin(i); P.x = lerp(a.x, x, q); P.y = lerp(a.y, y + px / 2 + 4, q); P.z = lerp(a.z, px, q); P.rot = lerp(r0, 0, q); this.lit = 1 - q * .4; }); h.a = 1; h.sw.v = 3; fx('stick', { v: .5 }); note('mbox', YO[7], { v: .5 }); this.wipe(); this.phase = ''; yield .25;
  }
  pin(i) { const n = this.hung.length, x = W / 2 + (i - (n - 1) / 2) * 66; return [x, V.top + 6 + Math.sin((x - 56) / (W - 112) * Math.PI) * 7]; }
  /** 風がふいて、つくえの上がきれいになる */
  blow() { if (!this.scr.length) return; fx('swishU', { v: .35 }); for (const s of this.scr) { s.land = 0; s.ring = null; s.wind = rnd(.7, 1.3); s.t = -s.x / W * .25; } }
  save() {
    if (this.saved || !this.p) return; this.saved = true; const w = 690, h = Math.round(w * 1.42), c = canvas(w, h), g = c.getContext('2d'); this.wall(g, w, h); const a = this.p.flat(620); g.save(); g.shadowColor = 'rgba(60,30,40,.35)'; g.shadowBlur = 22; g.shadowOffsetX = 5; g.shadowOffsetY = 12; if (this.back) { g.drawImage(this.back.c, (w - 636) / 2, (h - 636) / 2, 636, 636); g.shadowBlur = 9; g.shadowOffsetX = 2; g.shadowOffsetY = 5; } g.drawImage(a, (w - 600) / 2, (h - 600) / 2, 600, 600); g.restore(); this.p.flatC = null; const p = this.p; keepArt(c, 'kiri', () => { if (!this.gone) [7, 9, 11].forEach((i, j) => note('mbox', YO[i], { t: j * .08, v: .6 })); }, () => { if (this.p === p) this.saved = false; });
    this.flash = 1; fx('stick'); this.idle.touch(); this.fx.ring(W / 2, this.y0, this.size * .6);
  }
  /** 作品帳に入れる時の、台紙 */
  wall(g, w, h) { const p = palOf(this.p.kind, this.p.col), c = blend('#FBF3E2', p[0], .10); g.fillStyle = c; g.fillRect(0, 0, w, h); const q = g.createPattern(fibers(), 'repeat'); g.save(); g.globalCompositeOperation = 'soft-light'; g.globalAlpha = .8; g.fillStyle = q; g.fillRect(0, 0, w, h); g.restore(); }

  // ---------------------------------------------------------------- ★4。どの切り方が、この形になる？ / 見本と同じに切ってみよう
  area(gap) { this.gap = gap; this.y0 = (this.top + gap + this.tab - 6) / 2; this.size = Math.min(330, this.tab - this.top - gap - 26); }
  /** 折った形の上の、型のならべ方。中心からの遠さ d と、折り目のどちら側か f（0 と 1 が折り目の上）で決める */
  recipe(n, shape, m, edge) {
    const G = geo(shape, n), v = G.wedge.filter(p => Math.hypot(...p) > .01), c = Math.atan2(v.reduce((s, p) => s + p[1], 0), v.reduce((s, p) => s + p[0], 0)), rel = v.map(p => { const a = Math.atan2(p[1], p[0]) - c; return Math.atan2(Math.sin(a), Math.cos(a)); }), a0 = c + Math.min(...rel), wd = Math.max(...rel) - Math.min(...rel), ks = shuffle(edge ? ['round', 'dia', 'heart', 'leaf', 'tri'] : ['heart', 'star', 'round', 'dia', 'drop', 'tri', 'moon']), L = [];
    const put = o => { const a = a0 + wd * o.f, R = shape === 'o' ? 1 : Math.min(1.25, 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)))), d = o.d * R; o.p = [Math.cos(a) * d, Math.sin(a) * d]; o.r = Math.min(edge ? .13 : .088, d * Math.sin(Math.min(wd, Math.PI) * (o.f === .5 ? .5 : .62)) * .84); o.a = a + TAU / 4 + (o.up ? 0 : Math.PI); return o; };
    for (let t = 0; t < 300 && L.length < m; t++) { const o = put({ k: ks[L.length % ks.length], d: pick(edge ? [.2, .33] : [.17, .29, .41]), f: pick(edge ? [0, 1] : [0, .5, 1]), up: Math.random() < .5 }); if (L.every(p => Math.hypot(p.p[0] - o.p[0], p.p[1] - o.p[1]) > p.r + o.r + .025)) L.push(o); }
    L.put = put; return L;
  }
  /** まちがいの切り方。1つか2つだけ、場所か形がちがう */
  decoys(A, q) {
    const key = L => L.map(o => [o.k, o.d, o.f, ['round', 'dia', 'star', 'leaf'].includes(o.k) ? 1 : o.up].join()).sort().join('/'), out = [], used = new Set([key(A)]);
    for (let t = 0; t < 400 && out.length < 2; t++) {
      const L = A.map(o => ({ ...o })); for (const o of shuffle(L).slice(0, q > 1 ? 1 : 2)) { const w = pick(['f', 'f', 'k', 'd', 'up']); if (w === 'f') o.f = pick([0, .5, 1].filter(v => v !== o.f)); if (w === 'k') o.k = pick(['heart', 'star', 'round', 'dia', 'drop', 'tri'].filter(k => !A.some(p => p.k === k))); if (w === 'd') o.d = pick([.17, .29, .41].filter(v => v !== o.d)); if (w === 'up') o.up = !o.up; A.put(o); }
      if (used.has(key(L)) || L.some((o, i) => L.some((p, j) => j > i && Math.hypot(p.p[0] - o.p[0], p.p[1] - o.p[1]) < p.r + o.r + .012))) continue; used.add(key(L)); out.push(L);
    } return out;
  }
  stampAll(p, L) { p.cut(g => { for (const o of L) { g.save(); g.translate(...o.p); g.rotate(o.a); g.scale(o.r, o.r); g.beginPath(); SHAPE[o.k](g); g.fill(); g.restore(); } }, false); }
  /** ひらいた紙を、光にすかした姿のまま、1枚の絵にとる */
  snap(p, z) { const v = this.v, y = v.y + v.h / 2, m = 3, w = z + m * 2, c = canvas(w * v.r, w * v.r); if (v.draw({ p, k: 0, q: 0, x: W / 2, y, z, cx: 0, cy: 0, rot: 0, turn: Math.PI, fr: .43, bk: .68, cr: .2, sun: this.sun, tab: this.tab })) c.getContext('2d').drawImage(v.G.cv, (W / 2 - w / 2 - v.x) * v.r, (y - w / 2 - v.y) * v.r, c.width, c.height, 0, 0, c.width, c.height); return c; }
  /** 折った紙の絵。重なった紙のふちが、少しずつ見える */
  folded(p, z) {
    const G = p.G, b = G.box[G.K], w = (b[2] - b[0]) * z, h = (b[3] - b[1]) * z, m = 7, k = V.k, c = canvas((w + m * 2) * k, (h + m * 2) * k), t = canvas(c.width, c.height), x = t.getContext('2d'), g = c.getContext('2d'), f = G.F.reduce((a, b) => b.z > a.z ? b : a); x.imageSmoothingQuality = 'high'; x.setTransform(k * z, 0, 0, k * z, (m - b[0] * z) * k, (m - b[1] * z) * k); x.save(); x.transform(...f.m, 0, 0); x.drawImage(p.front, -.5, -.5, 1, 1); x.restore(); x.globalCompositeOperation = 'destination-in'; x.drawImage(p.pc, p.x0, p.y0, p.w / p.res, p.h / p.res);
    g.shadowColor = 'rgba(52,26,40,.5)'; g.shadowBlur = 5 * k; g.shadowOffsetX = 1.6 * k; g.shadowOffsetY = 3.4 * k; g.drawImage(t, 1.7 * k, 1.7 * k); g.shadowBlur = .8 * k; g.shadowOffsetX = g.shadowOffsetY = .4 * k; g.drawImage(t, .85 * k, .85 * k); g.drawImage(t, 0, 0); g.shadowColor = 'transparent'; g.globalCompositeOperation = 'source-atop'; const l = g.createLinearGradient(0, 0, c.width, c.height); l.addColorStop(0, 'rgba(255,250,235,.22)'); l.addColorStop(1, 'rgba(60,20,40,.16)'); g.fillStyle = l; g.fillRect(0, 0, c.width, c.height); t.width = 0; return { c, w: w + m * 2, h: h + m * 2, z };
  }
  /** 穴の形が見やすいように、模様をしずめた濃い色の紙を使う。まん中の金の印は、折ると角にくるので、向きを考える手がかりになる */
  paper4() { const kind = pick(KINDS.filter(k => !this.last?.includes(k))), col = Math.floor(rnd(9)), seed = 1 + Math.floor(rnd(999)), res = 760; this.last = [...(this.last || []).slice(-4), kind]; const f = this.fr4 = washi(kind, col, res, seed), g = f.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = .70; g.fillStyle = pick(['#C9362E', '#2B5FA8', '#2F7A55', '#7A4DA8', '#D4652A', '#1F6F7A'].filter(c => c !== this.dye)); this.dye = g.fillStyle.toUpperCase(); g.fillRect(0, 0, res, res); g.globalAlpha = 1; for (const [r, c] of [[.040, '#FFF6DC'], [.031, '#EDB93C'], [.013, '#FFF6DC']]) { g.fillStyle = c; g.beginPath(); g.arc(res / 2, res / 2, res * r, 0, TAU); g.fill(); } return { kind, col, seed, res, front: this.fr4, shared: true }; }
  * quiz() {
    this.area(0); const { q } = this.lv, shape = Math.random() < .4 ? 'o' : 's', n = shape === 'o' ? 6 : q > 0 ? pick([4, 8]) : 4, o = this.paper4(); this.phase = 'build'; yield 'frame';
    const A = this.recipe(n, shape, q > 0 ? 3 : 2), tz = clamp((this.tab - this.top - 74) / 1.66, 170, 244), qs = []; for (const L of shuffle([A, ...this.decoys(A, q)])) { const p = new Paper({ ...o, shape, n }); this.stampAll(p, L); const b = p.G.box[p.G.K], z = Math.min(tz, 110 / Math.max(b[2] - b[0], b[3] - b[1])); qs.push({ p, ...this.folded(p, z), ok: L === A, dy: sp(260), r: sp(0) }); yield 'frame'; }
    this.qs = qs; qs.forEach((c, i) => { c.x = W / 2 + (i - 1) * 124; c.y = this.tab - 14 - c.h / 2; c.dy.x = V.h - c.y + c.h / 2 + 8; }); this.ref = { c: this.snap(qs.find(c => c.ok).p, tz), o: shape === 'o', x: W / 2, y: this.top + 8 + tz / 2, s: 0, z: tz, r: sp(0) }; const home = { ...this.ref, s: tz };
    fx('bopen', { v: .5 }); [2, 4, 7, 9].forEach((i, j) => note('harp', YO[i], { t: j * .08, v: .5 })); yield* tween(.5, p => { this.ref.s = tz * p; }, ease.back); if (this.round < 3) say('dorekana', { t: .1 }); this.phase = 'quiz'; this.sel = null; this.idle.touch(); let miss = 0;
    for (; ;) {
      yield () => this.sel != null; const c = this.sel; this.phase = 'cmp'; c.gone = true; this.p = c.p; const P = this.pose, G = c.p.G, b = G.box[G.K], a = { x: c.x, y: c.y, z: c.z, cx: (b[0] + b[2]) / 2, cy: (b[1] + b[3]) / 2, rot: 0 }; Object.assign(P, a); this.st = { k: G.K, q: 0 }; this.turn = 0; this.lit = 0; this.area(0); const e = this.at(G.K), r = { ...this.ref };
      yield* tween(.55, p => { for (const k of ['z', 'cx', 'cy', 'rot']) P[k] = lerp(a[k], e[k], p); P.x = lerp(a.x, W / 2, p); P.y = lerp(a.y, this.y0, p) - Math.sin(p * Math.PI) * 30; this.ref.x = lerp(r.x, 66, p); this.ref.y = lerp(r.y, this.top + 44, p); this.ref.s = lerp(r.s, 104, p); }); yield* this.unfold(true); yield .3; yield* this.beside();
      if (c.ok) { yield* this.match(); this.lv.win(!miss); this.qs.forEach(o => { if (o !== c) o.out = true; }); this.phase = 'show'; this.saved = false; this.idle.touch(); this.spin = 1.4; yield* this.rest(4, 16); this.cat.eyes = 'open'; this.cat.mouth = null; return; }
      if (!miss++) this.lv.miss(); this.ref.r.v = 7; fx('pop2', { v: .5 }); note('mari', 50, { v: .5 }); note('mari', 47, { t: .16, v: .5 }); this.cat.mouth = 'O'; yield 1; this.cat.mouth = null; const w = this.qs, f = this.ref; this.qs = null; this.ref = null; yield* this.away(c); this.qs = w.filter(o => o !== c); this.ref = f; const s = { ...f }; yield* tween(.45, p => { for (const k of ['x', 'y', 's']) f[k] = lerp(s[k], home[k], p); }); this.phase = 'quiz'; this.sel = null; this.idle.touch(); if (miss > 1) this.qs.forEach(o => o.r.v = 5);
    }
  }
  /** ちがう形になった紙も、きれいなので、ひもにかざる */
  * away(c) { const P = this.pose, a = { ...P }, px = 56, h = { c: c.p.flat(Math.round(px * V.k * 1.5)), s: px, sw: sp(.5), a: 0 }; c.p.flatC = null; if (this.hung.length > 3) this.hung.shift().c.width = 0; this.hung.push(h); const i = this.hung.length - 1; fx('swishU', { v: .4 }); yield* tween(.55, q => { const [x, y] = this.pin(i); P.x = lerp(a.x, x, q); P.y = lerp(a.y, y + px / 2 + 4, q); P.z = lerp(a.z, px, q); }); h.a = 1; h.sw.v = 3; fx('stick', { v: .4 }); this.p = null; c.p.free(); c.c.width = 0; }
  * beside() { const P = this.pose, a = { ...P }, r = { ...this.ref }, s = Math.min(180, this.size); fx('swishD', { v: .3 }); yield* tween(.5, q => { P.x = lerp(a.x, W * .745, q); P.z = lerp(a.z, s, q); this.ref.x = lerp(r.x, W * .255, q); this.ref.y = lerp(r.y, this.y0, q); this.ref.s = lerp(r.s, s, q); }); note('harp', YO[3], { v: .5 }); yield .7; }
  /** 見本と、できた形が、ぴったり重なる */
  * match() { const P = this.pose, a = P.x, b = this.ref.x, z = P.z; yield* tween(.42, q => { P.x = lerp(a, W / 2, q); this.ref.x = lerp(b, W / 2, q); }, ease.in); fx('sparkle', { v: .7 }); fx('pop', { v: .6 }); this.flash = .7; [2, 5, 7, 9, 11].forEach((i, j) => { note('bell', YO[i], { t: j * .08, v: .5 }); note('harp', YO[i], { t: j * .08, v: .6 }); }); say('onajik'); this.fx.confetti(W / 2, this.y0, 22, 1); this.cat.hop(1.1); this.cat.eyes = 'happy'; this.cat.mouth = 'Laugh'; if (!this.ref.keep) this.ref.c.width = 0; this.ref = null; yield* tween(.5, q => { P.z = lerp(z, this.size, q); }, ease.back); }
  /** 見本を見て、同じように切る */
  * copy() {
    this.area(0); const { q } = this.lv, shape = q > 0 && Math.random() < .5 ? 'o' : 's', n = shape === 'o' ? 6 : q > 1 ? 8 : q > -1 ? 4 : 2, o = this.paper4(); this.phase = 'build'; yield 'frame'; const A = this.recipe(n, shape, q > 0 ? 3 : q > -1 ? 2 : 1, true), T = new Paper({ ...o, shape, n }); this.stampAll(T, A); const tz = Math.min(280, this.size), M = this.mod = { c: this.snap(T, tz), hole: this.holes(T), m: canvas(480, 480) }; { const g = M.m.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(T.mask, 0, 0, 480, 480); } T.free();
    for (this.tries = 0; ; this.tries++) {
    this.area(0); this.ref = { c: M.c, keep: 1, o: shape === 'o', x: W / 2, y: this.y0, s: 0, r: sp(0) };
    [2, 4, 7, 9].forEach((i, j) => note('harp', YO[i], { t: j * .08, v: .5 })); yield* tween(.5, p => { this.ref.s = tz * p; }, ease.back); yield this.tries ? .35 : 1; this.area(118); const r = { ...this.ref }, P = this.pose; this.p = new Paper({ ...o, shape, n }); this.guideA = A; this.st = { k: 0, q: 0 }; this.turn = Math.PI; this.lit = 1; Object.assign(P, { x: W / 2, y: V.h + 200, z: this.size, rot: .3, cx: 0, cy: 0 }); fx('swishU', { v: .4 });
    yield* tween(.6, p => { this.ref.x = lerp(r.x, 74, p); this.ref.y = lerp(r.y, this.top + 54, p); this.ref.s = lerp(r.s, 124, p); P.y = lerp(V.h + 200, this.y0, p); P.rot = lerp(.3, 0, p); }); yield* this.fold(); yield* this.cutting(); this.guideA = null; yield* this.unfold(true); yield .2; yield* this.beside();
    const B = this.holes(this.p); let d = 0, s = 1e-6; for (let i = 0; i < B.length; i++) { d += Math.abs(B[i] - M.hole[i]); s += B[i] + M.hole[i]; } const sc = 1 - d / s, I = this.alike(this.p, A), k = sc > .6 && Math.min(...I) > .54 ? 3 : sc > .36 || Math.max(...I) > .5 ? 2 : 1; this.sc3 = [sc, ...I]; this.marks = Array.from({ length: k }, (_, i) => ({ s: sp(0), t: -i * .28, i })); yield .3 + k * .28;
    if (k === 3) yield* this.match(); else { this.ref.r.v = 3; say(k === 2 ? 'sugoi' : 'kirei'); yield .9; yield* this.lay(M); }
    this.phase = 'show'; this.saved = false; this.idle.touch(); this.spin = k === 3 ? 1.2 : 0; this.two = { s: sp(0), on: 1, sel: 0, a: sp(0), b: sp(0) }; fx('pop', { v: .5 }); note('harp', YO[5], { v: .4 }); note('harp', YO[8], { t: .1, v: .4 });
    yield () => this.two.sel || this.idle.t > 25; const more = this.two.sel === 1; this.two.on = 0; if (this.dif) this.dif.on = 0; this.marks = null; this.cat.eyes = 'open'; this.cat.mouth = null;
    if (!more) { k > 1 ? this.lv.win(k === 3 && !this.tries) : this.lv.miss(); break; }
    this.spin = 0; this.phase = 'cmp'; if (this.back0?.c) this.back0.c.width = 0; if (this.back?.c) this.back.c.width = 0; this.back = this.back0 = null; yield .18; this.dif = null; yield* this.away({ p: this.p, c: canvas(1, 1) });
    }
    this.area(0); yield .2;
  }
  /** 見本を、切った紙の上に重ねる。切り残した所は金色に、切りすぎた所は見本の紙の色に見える */
  * lay(M) {
    const P = this.pose, a = { ...P }, r = { ...this.ref }, z = Math.min(this.size, 300), e = z * M.c.width / (M.c.width - 6 * this.v.r); this.dif = { c: this.differ(M), a: 0, on: 1 }; this.ref.over = .66; fx('swishD', { v: .35 });
    yield* tween(.75, q => { P.x = lerp(a.x, W / 2, q); P.z = lerp(a.z, z, q); this.ref.x = lerp(r.x, W / 2, q); this.ref.y = lerp(r.y, this.y0, q); this.ref.s = lerp(r.s, e, q); }); fx('stick', { v: .6 }); note('mari', YO[4], { v: .5 }); note('bell', YO[8], { t: .1, v: .35 });
    yield .25; yield* tween(.55, q => { this.ref.over = .66 * (1 - q); }); this.ref = null;
  }
  /** 見本とのちがいの絵 */
  differ(M) {
    const N = 480, dif = (a, b, paint) => { const c = canvas(N, N), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(a, 0, 0, N, N); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 3; i++) g.drawImage(b, 0, 0, N, N); g.globalCompositeOperation = 'source-in'; paint(g); return c; };
    const left = dif(this.p.mask, M.m, g => { const l = g.createLinearGradient(0, 0, 0, N); l.addColorStop(0, '#FFE98F'); l.addColorStop(1, '#FFC93C'); g.fillStyle = l; g.fillRect(0, 0, N, N); }), over = dif(M.m, this.p.mask, g => { g.fillStyle = blend(this.dye, '#FFFDF2', .42); g.fillRect(0, 0, N, N); g.globalCompositeOperation = 'source-atop'; g.strokeStyle = blend(this.dye, '#FFFDF2', .62); g.lineWidth = 3; for (let i = -N; i < N; i += 14) { g.beginPath(); g.moveTo(i, N); g.lineTo(i + N, 0); g.stroke(); } });
    const c = canvas(N, N), g = c.getContext('2d'); g.globalAlpha = .82; g.drawImage(over, 0, 0); g.globalAlpha = 1; g.shadowColor = '#FFFDF2'; g.shadowBlur = 7; g.drawImage(left, 0, 0); g.drawImage(left, 0, 0); left.width = over.width = 0; return c;
  }
  /** 穴のならび方を、あらい升目で数える。少しずれていても、同じとみなせる */
  holes(p) { const n = 15, c = canvas(p.w, p.h), g = c.getContext('2d', { willReadFrequently: true }), im = g.createImageData(p.w, p.h); for (let i = 0; i < p.A.length; i++) im.data[i * 4 + 3] = p.in[i] && p.A[i] < 128 ? 255 : 0; g.putImageData(im, 0, 0); const o = canvas(n, n), q = o.getContext('2d', { willReadFrequently: true }); q.imageSmoothingQuality = 'high'; let a = c; for (let s = p.w; s > n * 2.5; s /= 2) { const t = canvas(a.width / 2, a.height / 2), x = t.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(a, 0, 0, t.width, t.height); a = t; } q.drawImage(a, 0, 0, n, n); const D = q.getImageData(0, 0, n, n).data; return Array.from({ length: n * n }, (_, i) => D[i * 4 + 3] / 255); }

  // ---------------------------------------------------------------- 指
  /** 見本の形ごとに、同じ所が同じ形に切れているか（重なりの割合 0〜1）。1つでも切り忘れたら「おなじ」にしない */
  alike(p, L) {
    const g = p.mx; return L.map(o => { let a = 0, b = 0; const c = Math.cos(o.a), s = Math.sin(o.a); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.beginPath(); SHAPE[o.k](g); for (let i = -20; i <= 20; i++) for (let j = -20; j <= 20; j++) { const u = i / 14, v = j / 14, x = o.p[0] + (u * c - v * s) * o.r, y = o.p[1] + (u * s + v * c) * o.r, k = p.idx(x, y); if (k < 0 || !p.in[k] || L.some(q => q !== o && Math.hypot(x - q.p[0], y - q.p[1]) < Math.hypot(u, v) * o.r)) continue; const m = g.isPointInPath(u, v), h = !p.at(x, y); if (m && h) a++; if (m || h) b++; } g.restore(); return b ? a / b : 1; });
  }
  toF(x, y) { const P = this.pose, r = -P.rot, a = (x - P.x) / P.z, b = (y - P.y) / P.z; return [a * Math.cos(r) - b * Math.sin(r) + P.cx, a * Math.sin(r) + b * Math.cos(r) + P.cy]; }
  toS(x, y) { const P = this.pose, a = x - P.cx, b = y - P.cy; return [P.x + (a * Math.cos(P.rot) - b * Math.sin(P.rot)) * P.z, P.y + (a * Math.sin(P.rot) + b * Math.cos(P.rot)) * P.z]; }
  down(f) {
    this.idle.touch(); const { x, y } = f, P = this.pose; if (this.auto && f.id !== 'demo') { this.auto = false; const c = this.cut.get('demo'); if (c) { c.out = 1; this.cut.delete('demo'); } }
    if (this.phase === 'choose' && this.pickd == null && this.off.length === 3) { let b = 1, d = 1e9; this.off.forEach((o, i) => { const q = Math.hypot(o.x - x, o.y + o.s / 2 - y); if (q < d) { d = q; b = i; } }); this.pickd = b; return; }
    if (Math.hypot(x - this.cat.x, y - this.cat.y + 40) < 56) { this.cat.hop(.8); this.cat.eyes = 'happy'; this.nap = 1.2; note('mbox', pick([79, 81, 83]), { v: .6 }); fx('pop', { v: .5 }); return; }
    if (this.phase === 'cut' && y < this.tab + 8) { if (this.lv.n === 1) { if (this.pq.length < 5) this.pq.push([x, y]); return; } f.d.cut = 1; const c = { P: [[x, y]], len: 0, s: sp(this.cut.size ? 0 : 1), id: f.id, main: !this.cut.size, dir: this.cut.size ? -.9 : null }; this.cut.set(f.id, c); this.sci.push(c); return; }
    if (this.phase === 'quiz') { let b = null, d = 80; for (const o of this.qs) { const q = Math.hypot(o.x - x, (o.y - y) * .8); if (!o.gone && q < d) { d = q; b = o; } } if (b) { this.sel = b; b.r.v = 4; note('harp', YO[4], { v: .7 }); note('mbox', YO[7], { t: .06, v: .5 }); fx('stick', { v: .5 }); return; } if (Math.hypot(x - this.ref.x, y - this.ref.y) < this.ref.s * .6) { this.ref.r.v = 4; this.qs.forEach((o, i) => this.co.run((function* () { yield i * .09; o.r.v = 4; }).call(this))); note('bell', YO[6], { v: .4 }); this.fx.ring(x, y, 50); return; } }
    if (this.two?.on && this.two.s.x > .5) for (const [i, bx] of [[1, this.twoX[0]], [2, this.twoX[1]]]) if (Math.abs(x - bx) < 62 && Math.abs(y - this.twoY) < 52) { this.two.sel = i; this.two[i === 1 ? 'a' : 'b'].v = 6; fx('pop2'); note('mbox', YO[5 + i * 2], { v: .6 }); return; }
    if (this.phase === 'show' && y < this.tab + 6) { f.d.rot = Math.atan2(y - P.y, x - P.x); f.d.rt = 0; const i = Math.floor(clamp(1 - Math.hypot(x - P.x, y - P.y) / 200) * 6) + 4; this.pop = .03; note('harp', YO[i], { v: .6 }); note('bell', YO[i], { v: .25, t: .05 }); this.fx.ring(x, y, 44); return; }
    if (y > this.tab - 10) return this.puff(x, y); this.pop = .03; this.fx.ring(x, y, 34); note('harp', pick(YO.slice(3, 9)), { v: .4 });
  }
  move(f) {
    if (f.d.rot != null && this.phase === 'show') { const P = this.pose, a = Math.atan2(f.y - P.y, f.x - P.x), d = Math.atan2(Math.sin(a - f.d.rot), Math.cos(a - f.d.rot)), r = Math.hypot(f.x - P.x, f.y - P.y); this.idle.touch(); f.d.rot = a; const q = d * clamp(r / 60); f.d.rt += Math.abs(q); P.rot += q; this.spin = lerp(this.spin, clamp(q * 60, -9, 9), .3); return; }
    const c = this.cut.get(f.id); if (!c || this.phase !== 'cut') return; this.idle.touch(); const l = c.P.at(-1), d = Math.hypot(f.x - l[0], f.y - l[1]); if (d < 2.2) return; c.P.push([f.x, f.y]); c.len += d; const a = Math.atan2(f.y - l[1], f.x - l[0]); c.dir = c.dir == null ? a : c.dir + Math.atan2(Math.sin(a - c.dir), Math.cos(a - c.dir)) * Math.min(1, d / 22);
    if (this.p.at(...this.toF(f.x, f.y))) { c.in = (c.in || 0) + d; if (c.in > (c.snip || 0)) { c.snip = c.in + 30; c.n = (c.n || 0) + 1; fx('bsnip', { v: .55, rate: rnd(.94, 1.08), pan: f.x / W - .5 }); note('harp', YO[2 + c.n % 9], { v: .34 }); this.cat.ears = .25; } }
  }
  up(f) {
    if (f.d.rot != null && this.phase === 'show' && !f.cancel) { if (f.d.rt < .12) { this.spin += (f.x < W / 2 ? -1 : 1) * 2.4; if (this.lv.n >= 3 && !this.qs && Math.hypot(f.x - this.pose.x, f.y - this.pose.y) < this.size * .7) this.slide(); } return; }
    const c = this.cut.get(f.id); if (!c) return; this.cut.delete(f.id); c.out = 1; if (this.phase === 'cut') this.snip(c);
  }
  /** 1歳でも切れる「型ぬき」。紙の外をさわったら、いちばん近い所をぬく */
  punch(x, y) {
    if (this.hits >= 9) return; let p = this.toF(x, y); if (!this.p.at(...p)) { let b = null, d = 1e9; for (let i = 0; i < 260; i++) { const q = [rnd(this.p.x0, this.p.x0 + this.p.w / S), rnd(this.p.y0, this.p.y0 + this.p.h / S)], e = Math.hypot(q[0] - p[0], q[1] - p[1]); if (e < d && this.p.at(...q)) { d = e; b = q; } } if (!b) return; p = b; }
    const k = this.deck?.length ? this.deck.pop() : (this.deck = shuffle(SHAPES)).pop(), r = rnd(30, 40) / this.pose.z; let a = rnd(-.5, .5) - this.pose.rot; this.hits++;
    // 折り目の近くでは、折り目の上にまっすぐ置く。ひらいた時に、形がきれいに半分ずつ合わさる
    { const w = this.p.G.wedge; let b = null, e = r * 1.05; w.forEach((A, i) => { const B = w[(i + 1) % w.length]; if (Math.abs(A[0] * B[1] - A[1] * B[0]) > 1e-6) return; const L = Math.hypot(B[0] - A[0], B[1] - A[1]), u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], t = (p[0] - A[0]) * u[0] + (p[1] - A[1]) * u[1], d = Math.abs((p[0] - A[0]) * u[1] - (p[1] - A[1]) * u[0]); if (d < e) { e = d; b = [A[0] + u[0] * clamp(t, 0, L), A[1] + u[1] * clamp(t, 0, L), Math.atan2(u[1], u[0])]; } }); if (b) { p = [b[0], b[1]]; const o = Math.atan2(p[1], p[0]); a = b[2] + TAU / 4 + (Math.cos(b[2] - o) < 0 ? Math.PI : 0); } }
    const q = this.toS(...p);
    const out = this.p.cut(g => { g.translate(...p); g.rotate(a); g.scale(r, r); g.beginPath(); SHAPE[k](g); g.fill(); }); this.drop(out, 3); this.pop = -.05; fx('bpunch', { v: .8, rate: rnd(.96, 1.05), pan: q[0] / W - .5 }); const i = this.hits; note('harp', YO[1 + i], { v: .7 }); note('mbox', YO[3 + i], { t: .05, v: .5 }); this.fx.ring(...q, 52); this.tool = { x: q[0], y: q[1], t: 0 }; this.cat.look = { x: q[0], y: q[1] };
  }
  /** 指でなぞった線で切る。はしからはしまで、または輪になっていれば、その形が落ちる。とちゅうで止めた線は、細い葉の形の切りこみになる */
  snip(c) {
    if (c.len < 16) return this.nick(c); const P = c.P.map(p => this.toF(...p)), z = this.pose.z, at = q => this.p.at(...q), a = P[0], b = P.at(-1), L = c.len; if (!P.some(at)) return;
    const near = q => { for (let r = 4; r < 30; r += 4) for (let i = 0; i < 20; i++) { const s = [q[0] + Math.cos(i * TAU / 20) * r / z, q[1] + Math.sin(i * TAU / 20) * r / z]; if (!at(s)) { const k = 1 + 6 / r; return [q[0] + (s[0] - q[0]) * k, q[1] + (s[1] - q[1]) * k]; } } return null; };
    const A = at(a) ? near(a) : a, B = at(b) ? near(b) : b, line = Q => g => { g.lineWidth = 1.8 / S; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(...Q[0]); for (let i = 1; i < Q.length - 1; i++) g.quadraticCurveTo(...Q[i], (Q[i][0] + Q[i + 1][0]) / 2, (Q[i][1] + Q[i + 1][1]) / 2); g.lineTo(...Q.at(-1)); };
    const gap = Math.hypot(a[0] - b[0], a[1] - b[1]) * z; let out;
    if (gap < Math.max(30, L * .2) && L > 70) out = this.p.cut(g => { line([...P, P[0]])(g); g.closePath(); g.fill(); g.stroke(); });
    else if (A && B) { out = this.p.cut(g => { line([A, ...P, B])(g); g.stroke(); }, false); if (!out.length) out = this.leaf(P, L); } else out = this.leaf(P, L);
    this.drop(out, 4); this.pop = -.03; if (out.length) { const i = this.p.cuts; fx('rustle', { v: .4 }); note('harp', YO[Math.min(11, 3 + i)], { v: .7 }); note('mbox', YO[Math.min(12, 5 + i)], { t: .07, v: .5 }); }
  }
  leaf(P, L) { const z = this.pose.z, w = clamp(L * .07, 5, 13) / z, D = [0]; for (let i = 1; i < P.length; i++) D[i] = D[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); const T = D.at(-1), l = [], r = []; P.forEach((p, i) => { const a = P[Math.max(0, i - 2)], b = P[Math.min(P.length - 1, i + 2)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / d, (b[0] - a[0]) / d], h = w * .5 * Math.sin(Math.PI * D[i] / T) ** .7; l.push([p[0] + n[0] * h, p[1] + n[1] * h]); r.unshift([p[0] - n[0] * h, p[1] - n[1] * h]); }); return this.p.cut(g => { g.beginPath(); [...l, ...r].forEach(p => g.lineTo(...p)); g.closePath(); g.fill(); }); }
  /** ちょんとさわっただけの時は、小さな三角の切りこみ */
  nick(c) { const p = this.toF(...c.P[0]); if (!this.p.at(...p)) return; const r = 15 / this.pose.z, a = rnd(TAU); this.drop(this.p.cut(g => { g.translate(...p); g.rotate(a); g.scale(r, r); g.beginPath(); SHAPE.dia(g); g.fill(); }), 3); fx('bsnip', { v: .6 }); note('harp', YO[3 + this.p.cuts % 8], { v: .6 }); this.fx.ring(...c.P[0], 30); }

  // ---------------------------------------------------------------- 切れはし
  /** 落ちた形は、重なっていた紙の数だけ、それぞれの模様で舞い落ちる */
  drop(out, n) {
    const F = this.p.G.F, Z = this.pose.z, k = V.k * .9, m = Math.min(n, F.length), R = this.pose.rot;
    for (const o of out) for (let i = 0; i < m; i++) {
      const w = o.w * Z, h = o.h * Z, p = 5, big = Math.max(w, h); if (big > 200 && i > 1) break; const f = F[(i * Math.floor(F.length / m)) % F.length], c = canvas((w + p * 2) * k, (h + p * 2) * k), t = canvas(c.width, c.height), x = t.getContext('2d'), g = c.getContext('2d');
      x.setTransform(k * Z, 0, 0, k * Z, (p - o.x * Z) * k, (p - o.y * Z) * k); x.save(); x.transform(...f.m, 0, 0); x.drawImage(this.p.front, -.5, -.5, 1, 1); x.restore(); x.globalCompositeOperation = 'destination-in'; x.drawImage(o.mask, o.x, o.y, o.w, o.h);
      g.shadowColor = 'rgba(52,26,40,.42)'; g.shadowBlur = 3.4 * k; g.shadowOffsetX = 1 * k; g.shadowOffsetY = 2 * k; g.drawImage(t, 0, 0); g.shadowColor = 'transparent'; g.globalCompositeOperation = 'source-atop'; const l = g.createLinearGradient(0, 0, c.width, c.height); l.addColorStop(0, 'rgba(255,250,235,.20)'); l.addColorStop(1, 'rgba(60,20,40,.14)'); g.fillStyle = l; g.fillRect(0, 0, c.width, c.height); t.width = 0;
      const [X, Y] = this.toS(o.x + o.w / 2, o.y + o.h / 2); this.scr.push({ c, w: w + p * 2, h: h + p * 2, x: X, y: Y, vx: rnd(-50, 50) * (i ? 1.5 : .6), vy: rnd(-120, -20) - i * 24, r: R, vr: rnd(-1.6, 1.6), f: 0, fw: rnd(2.6, 5) * (Math.random() < .5 ? -1 : 1), ph: rnd(TAU), sw: rnd(50, 110), ly: rnd(this.tab + 22, V.h - 12), t: -i * .05, s: 1, to: Math.min(1, 68 / big) });
    }
    while (this.scr.length > 40) this.scr.shift().c.width = 0; this.cat.look = out[0] ? { x: this.toS(out[0].x, out[0].y)[0], y: this.tab } : null;
  }
  /** つくえの上をさわると、近くの切れはしが、ふわっと舞い上がる */
  puff(x, y) { let n = 0; for (const s of this.scr) { const d = Math.hypot(s.x - x, (s.y - y) * 1.6); if (s.land && d < 90) { s.land = 0; s.vy = -rnd(150, 330) * (1.2 - d / 110); s.vx = (s.x - x) * 1.4 + rnd(-30, 30); s.vr = rnd(-3, 3); s.t = 0; n++; } } fx('rustle', { v: n ? .6 : .3 }); note('harp', pick(YO.slice(2, 8)), { v: .5 }); this.fx.ring(x, y, 40, '#FFFDF4', { sy: .45 }); }

  update(dt) {
    this.t += dt; this.palm.update(dt); this.song.update(); this.co.update(dt); this.fx.update(dt); this.idle.update(dt); this.cat.update(dt); this.nap = Math.max(0, this.nap - dt); if (!this.nap && !['show', 'cmp'].includes(this.phase) && this.cat.eyes === 'happy') this.cat.eyes = 'open'; this.cat.ears = lerp(this.cat.ears || 0, 0, dt * 6); if (this.phase === 'cut' && this.hits) this.cutT += dt;
    this.pop = lerp(this.pop || 0, 0, 1 - Math.exp(-dt * 14)); this.tilt = lerp(this.tilt || 0, 0, 1 - Math.exp(-dt * 5)); this.op = lerp(this.op || 0, this.phase === 'cut' || this.phase === 'fold' ? 0 : this.lit, 1 - Math.exp(-dt * 6)); this.veil = lerp(this.veil || 0, ['show', 'hang', 'cmp'].includes(this.phase) || (this.phase === 'open' && this.st?.k === 0 && !this.st.q) ? 1 : 0, 1 - Math.exp(-dt * 5)); if (this.flash) this.flash = Math.max(0, this.flash - dt * 2); this.fade = Math.min(1, (this.fade ?? 1) + dt / 1.6); this.sun = this.sun.map((v, i) => lerp(v, SEA[this.sea].sun[i], 1 - Math.exp(-dt * 2)));
    if (this.pq.length && this.phase === 'cut') this.punch(...this.pq.shift()); this.beckon(dt);
    if (this.phase === 'show') { if (![...this.fingers()].length) { const P = this.pose, n = this.p?.G.n || 4, b = Math.floor(P.rot / (TAU / 12)); P.rot += this.spin * dt; this.spin *= Math.exp(-dt * .8); if (Math.floor(P.rot / (TAU / 12)) !== b && Math.abs(this.spin) > .5) note('harp', YO[3 + (Math.abs(b) * 2) % 9], { v: .28 }); if (Math.abs(this.spin) < .35) { const s = TAU / Math.min(n, 4), to = Math.round(P.rot / s) * s; P.rot = lerp(P.rot, to, 1 - Math.exp(-dt * 2)); } } }
    for (const o of this.off || []) { spring(o.dy, o.out ? -620 : 0, o.out ? 1.2 : 1.7, o.out ? 1 : .55, dt); spring(o.r, wob(this.t * .7, o.i) * .05, 1.4, .3, dt); } for (const o of this.qs || []) { spring(o.dy, o.out ? V.h - o.y + o.h / 2 + 24 : 0, o.out ? 1.6 : 2.2, o.out ? 1 : .6, dt); spring(o.r, wob(this.t * .8, o.x) * .03, 2.2, .16, dt); } if (this.ref) spring(this.ref.r, this.ref.over ? 0 : wob(this.t * .6, 4) * .02, 2.2, this.ref.over ? .8 : .16, dt); if (this.dif) this.dif.a += ((this.dif.on && !this.ref?.over ? 1 : 0) - this.dif.a) * Math.min(1, dt * (this.dif.on ? 5 : 12)); if (this.two) { spring(this.two.s, this.two.on ? 1 : 0, 2.6, .55, dt); spring(this.two.a, 0, 3, .3, dt); spring(this.two.b, 0, 3, .3, dt); if (!this.two.on && this.two.s.x < .02) this.two = null; } if (this.back) spring(this.back.x, 0, 1.9, .75, dt); if (this.marks) for (const m of this.marks) { const t = m.t; m.t += dt; if (t < 0 && m.t >= 0) { note('bell', YO[4 + m.i * 2], { v: .5 }); fx('pop', { v: .5, rate: 1 + m.i * .12 }); } if (m.t > 0) spring(m.s, 1, 3, .35, dt); }
    this.hung.forEach((h, i) => spring(h.sw, wob(this.t * .6, i * 3) * .06, 1.2, .2, dt));
    for (const s of this.sci) if (!s.main) spring(s.s, s.out ? 0 : 1, 5, .6, dt); this.sci = this.sci.filter(s => !s.out || (!s.main && s.s.x > .03));
    { const c = this.sci.find(s => s.main && !s.out), T = this.sc, k = 1 - Math.exp(-dt * (c ? 26 : 7)); let to; if (c) { const [x, y] = c.P.at(-1); to = { x, y, r: c.dir ?? -.5, o: .16 + .2 * Math.abs(Math.cos((c.in || 0) / 30 * Math.PI)) }; } else to = { ...this.on(this.lv.n === 1 ? 'punch' : 'sc'), o: .09 }; T.x = lerp(T.x, to.x, k); T.y = lerp(T.y, to.y, k); T.r += Math.atan2(Math.sin(to.r - T.r), Math.cos(to.r - T.r)) * (1 - Math.exp(-dt * (c ? 18 : 7))); T.o = lerp(T.o, to.o, 1 - Math.exp(-dt * 24)); T.on = c ? 1 : 0; }
    if (this.tool) { this.tool.t += dt; if (this.tool.t > .3) { this.sc.x = this.tool.x; this.sc.y = this.tool.y - 26; this.tool = null; } }
    for (const s of this.scr) {
      s.s = lerp(s.s, s.to, 1 - Math.exp(-dt * 2.4)); if (s.land) continue; s.t += dt; if (s.t < 0) continue; s.f += s.fw * dt;
      if (s.wind) { s.vx = lerp(s.vx, 520 * s.wind, dt * 3); s.vy = lerp(s.vy, -170 * s.wind + Math.sin(s.t * 7 + s.ph) * 110, dt * 4); s.x += s.vx * dt; s.y += s.vy * dt; s.r += s.vr * dt * 2; continue; }
      if (s.ring) { const R = s.ring, q = ease.io(clamp(R.t += dt)), a = R.a + this.t * 1.15, r = this.size * .62 + Math.sin(R.t * 3 + R.a * 3) * 12, X = this.pose.x + Math.cos(a) * Math.min(r, 178), Y = this.pose.y + Math.sin(a) * r; if (R.t > 0) { s.x = lerp(R.x, X, q); s.y = lerp(R.y, Y, q); s.r += dt * 1.4; } if (R.t > 5.2) { s.ring = null; s.vx = -Math.sin(a) * 120; s.vy = Math.cos(a) * 120; s.t = 0; } continue; }
      const d = Math.exp(-dt * 1.6); s.vy = Math.min(s.vy + 560 * dt, 190); s.vx *= d; if (s.x < 128 && s.y > this.tab - 120) s.vx += 420 * dt; s.ph += dt * 3.1; s.x += (s.vx + Math.cos(s.ph) * s.sw) * dt; s.y += s.vy * dt; s.r += (s.vr + Math.sin(s.ph) * .8) * dt; s.x = clamp(s.x, s.y > this.tab ? 112 : 8, W - 8); if (s.y > s.ly && s.vy > 0) { s.y = s.ly; s.land = 1; if (Math.random() < .3) fx('stick', { v: .12, rate: rnd(1.2, 1.6) }); }
    }
    this.scr = this.scr.filter(s => { if (s.wind && (s.x > W + 90 || s.y < -80)) { s.c.width = 0; return false; } return true; });
    for (const b of this.bf) { b.t += dt; if (b.t < 0) continue; const t = b.t, q = ease.io(clamp(t / 1.4)), e = clamp((t - 6) / 1.6), a = b.p + t * (.7 + b.i * .13) * (b.i & 1 ? 1 : -1), x = this.pose.x + Math.cos(a) * 150 + Math.sin(t * 2.1 + b.i) * 18, y = this.y0 + Math.sin(a * 1.3) * 150 + Math.sin(t * 3.3 + b.i) * 16; b.x = lerp(lerp(W / 2, x, q), W * (b.i & 1 ? 1.2 : -.2), e * e); b.y = lerp(lerp(this.y0, y, q), this.top - 60, e * e); } this.bf = this.bf.filter(b => b.t < 7.8);
    const A = SEA[this.sea]; for (const a of this.air) { a.y += A.v * a.s * dt; a.x += Math.sin(this.t * .8 + a.p) * 16 * dt + (this.sea === 'sum' ? 9 * dt : 0); if (a.y > this.tab + 10) { a.y = -10; a.x = rnd(W); } if (a.y < -12) { a.y = this.tab; a.x = rnd(W); } if (a.x > W + 8) a.x = -8; }
    const m = this.sci.find(s => !s.out); this.cat.look = m ? { x: m.P.at(-1)[0], y: m.P.at(-1)[1] } : this.phase === 'show' || this.phase === 'open' ? { x: this.pose.x, y: this.y0 } : this.cat.look;
  }
  /** 「ひらいてみる？」。ボタンがはずみ、折った紙のはしが、ふわっと開いてはもどる */
  beckon(dt) {
    if (this.phase !== 'cut') return; const u = this.p.cuts && !this.want && !this.cut.size && this.lv.n > 1 ? this.idle.t - this.wait() : -1, b = Math.floor(u / 1.3), was = this.pk;
    if (u < 0) this.pk = was < .004 ? 0 : was * Math.exp(-dt * 18); else { this.pk = Math.sin(clamp(u % 1.3 / 1.05) * Math.PI) ** 2; if (b !== this.pkb) { fx('bfold', { v: .4, rate: 1.15 }); [4, 6, 8].forEach((i, j) => note('harp', YO[i], { t: j * .08, v: .42 })); this.cat.look = { x: W - 44, y: this.tab }; } } this.pkb = u < 0 ? -1 : b;
    if (this.pk || was) this.st = this.pk ? { k: this.p.G.K - 1, q: 1 - .34 * this.pk, un: 1 } : { k: this.p.G.K, q: 0 };
  }
  * fingers() { for (const f of fingers.values()) if (f.d.rot != null) yield f; }

  // ---------------------------------------------------------------- 絵
  openIcon(g, x, y, s) { g.save(); g.translate(x, y); const n = this.p?.cuts || 0, q = 1 + Math.sin(this.t * 5) * .06 * (n > 1 ? 1 : 0); g.rotate(this.t * .3); g.scale(s * q, s * q); stamp(g, 'kiropen', -16, -16, 32, 32, c => { c.fillStyle = '#D2433B'; for (let i = 0; i < 8; i++) { c.save(); c.rotate(i * TAU / 8); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(6, -7, 0, -14); c.quadraticCurveTo(-6, -7, 0, 0); c.fill(); c.restore(); } c.fillStyle = '#FFFDF4'; c.beginPath(); c.arc(0, 0, 2.6, 0, TAU); c.fill(); }); g.restore(); }
  draw(g) {
    const P = this.pose, on = this.p && !['choose', '', 'build', 'quiz'].includes(this.phase), op = clamp(this.op), z = P.z * (1 + (this.pop || 0)) * (this.phase === 'show' && this.p?.shape === 's' ? 1 - .17 * Math.abs(Math.sin(2 * P.rot)) : 1), T = this.tab, v = this.v;
    this.outside(g); spr(g, 'kir/win', 0, T);
    const ok = v.draw({ p: on ? this.p : null, ...this.st, ...P, z, turn: this.turn, tilt: this.tilt || 0, fr: lerp(.96, .43, op), bk: lerp(.10, .68, op), cr: ['show', 'hang', 'cmp'].includes(this.phase) ? .20 : this.phase === 'open' ? .12 : 0, sun: this.sun, tab: T, beam: op > .02 && on, bc: this.back && this.phase !== 'hang' ? rgb(this.back.col).map(c => lerp(c / 255, 1, .12)) : null });
    this.desk(g); for (const s of this.scr) if (s.land) this.scrap(g, s);
    if (ok) { g.save(); g.beginPath(); g.rect(0, T, W, V.h - T); g.clip(); g.globalCompositeOperation = 'lighter'; g.transform(1, 0, -.22, -.42, T * .22, T * 1.42); v.put(g, 0); g.restore(); }
    this.cat.draw(g); if (!this.sc.on && this.lv.n > 1) this.scissors(g, this.sc, 1 - clamp((this.two?.s.x || 0) * 1.4)); if (this.lv.n === 1 && !this.tool) spr(g, 'kir/punch', this.sc.x, this.sc.y, .8, this.sc.r);
    if (this.off) for (const o of this.off) if (!o.gone) this.offer(g, o); this.garland(g); if (this.qs) for (const o of this.qs) if (!o.gone) { g.save(); g.translate(o.x, o.y + o.dy.x + o.h / 2); g.rotate(o.r.x); g.drawImage(o.c, -o.w / 2, -o.h, o.w, o.h); g.restore(); }
    if (this.ref && !this.ref.over) this.drawRef(g); if (this.back) this.behind(g, z); else if (on && this.veil > .01) this.shine(g, z);
    if (ok && on) { if (op < .98) { g.save(); g.globalAlpha = .34 * (1 - op * .75); g.translate(5, 11); v.put(g, 1); g.restore(); } g.drawImage(v.G.cv, 0, 0, v.pw, v.ph, v.x, v.y, v.w, v.h); if (op > .02) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = op; v.put(g, 2); g.restore(); this.dust(g, op); } }
    if (this.dif?.a > .01) { const s = z; g.save(); g.translate(P.x, P.y); g.rotate(P.rot); g.globalAlpha = this.dif.a * (.68 + .32 * Math.sin(this.t * 3.4)); g.drawImage(this.dif.c, -s / 2, -s / 2, s, s); g.restore(); } if (this.ref?.over) this.drawRef(g);
    if (this.guideA && this.phase === 'cut' && this.idle.t > this.late) this.outline(g); for (const b of this.bf) if (b.t > 0) this.butterfly(g, b); for (const s of this.scr) if (!s.land && (s.t >= 0 || s.wind)) this.scrap(g, s);
    for (const c of this.sci) { if (c.P.length > 1 && !c.out) this.trace(g, c); if (c.main) { if (!c.out) this.scissors(g, this.sc, 1); } else { const [x, y] = c.P.at(-1); this.scissors(g, { x, y, r: c.dir ?? -.9, o: .16 + .2 * Math.abs(Math.cos((c.in || 0) / 30 * Math.PI)) }, c.s.x); } }
    if (this.tool) this.punchTool(g); if (this.marks) { const y = this.phase === 'show' || this.dif ? Math.max(this.top + 28, this.y0 - this.pose.z / 2 - 38) : this.y0 - 132; for (let i = 0; i < 3; i++) { const m = this.marks[i], x = W / 2 + (i - 1) * 62; this.bud(g, x, y); if (m?.s.x > .01) this.flower(g, x, y, m.s.x); } } if (this.two) this.both(g); this.fx.draw(g); this.guide(g); if (this.flash) { g.save(); g.globalAlpha = this.flash * .45; g.fillStyle = '#FFFDF4'; g.fillRect(0, 0, W, V.h); g.restore(); }
  }
  /** 窓の外。景色と、花びらや雪 */
  outside(g) {
    const T = this.tab; if (this.vw0 && this.fade < 1) { g.drawImage(this.vw0, 0, 0, W, T); g.save(); g.globalAlpha = ease.sine(this.fade); g.drawImage(this.vw, 0, 0, W, T); g.restore(); } else g.drawImage(this.vw, 0, 0, W, T);
    const A = SEA[this.sea], w = this.sea === 'win', sm = this.sea === 'sum'; g.save(); for (const a of this.air) { const s = a.s * (w ? 3.2 : sm ? 2.6 : 4.4); g.globalAlpha = (sm ? .35 + .3 * Math.sin(this.t * 1.5 + a.p) : .82) * this.fade; g.fillStyle = A.fall[a.c % A.fall.length]; g.beginPath(); w || sm ? g.arc(a.x, a.y, s, 0, TAU) : g.ellipse(a.x, a.y, s, s * (.35 + .45 * Math.abs(Math.sin(this.t * 1.4 + a.p))), this.t * .8 + a.p, 0, TAU); g.fill(); } g.restore(); glow(g, W * .2, T * .16, 170, '#FFF6D8', .30 + .05 * Math.sin(this.t * .9));
  }
  desk(g) { const T = this.tab, H = V.h - T; stamp(g, 'kirdesk' + H.toFixed(), 0, T, W, H, q => { spr(q, 'kir/table', 0, T); q.globalCompositeOperation = 'multiply'; const l = q.createLinearGradient(0, T, 0, V.h); l.addColorStop(0, '#8F7466'); l.addColorStop(.10, '#B79C88'); l.addColorStop(1, '#C2A792'); q.fillStyle = l; q.fillRect(0, T, W, H); }); }
  dust(g, a) { const T = this.tab; g.save(); g.fillStyle = '#FFF8DC'; for (const m of this.mote) { const y = this.top + 60 + ((m.y + this.t * .013 * m.s) % 1) * (V.h - this.top - 90); g.globalAlpha = a * clamp(.5 + .5 * Math.sin(this.t * 1.3 + m.p)) * .8; g.beginPath(); g.arc(m.x + Math.sin(this.t * .5 + m.p) * 20, y, m.s * 1.25, 0, TAU); g.fill(); } g.restore(); }
  scrap(g, s) { const q = s.land ? 1 : Math.cos(s.f), k = s.s; g.save(); g.translate(s.x, s.y); g.rotate(s.r); g.scale((s.land ? 1 : Math.max(.12, Math.abs(q))) * k, (s.land ? .82 : 1) * k); g.drawImage(s.c, -s.w / 2, -s.h / 2, s.w, s.h); g.restore(); }
  butterfly(g, b) { const f = .2 + .8 * Math.abs(Math.cos(b.t * 9 + b.i)); g.save(); g.translate(b.x, b.y); g.rotate(Math.sin(b.t * 2 + b.i) * .35); g.scale(b.s * .42, b.s * .42); for (const d of [-1, 1]) { g.save(); g.scale(d * f, 1); g.drawImage(b.c, -4, -75); g.restore(); } g.fillStyle = '#4A2B3A'; g.beginPath(); g.ellipse(0, 6, 4.6, 30, 0, 0, TAU); g.fill(); g.restore(); }
  /** 見本の紙。窓ぎわにつるしてある */
  drawRef(g) { const r = this.ref, s = r.s; if (s < 2) return; g.save(); g.translate(r.x, r.y); g.rotate(r.r.x); if (r.over) { g.globalAlpha = r.over; g.drawImage(r.c, -s / 2, -s / 2, s, s); g.restore(); return; } g.globalAlpha = .58; g.fillStyle = '#FFFDF2'; g.beginPath(); const h = s / 2 * (1 - 9 / r.c.width); r.o ? g.arc(0, 0, h, 0, TAU) : g.rect(-h, -h, h * 2, h * 2); g.fill(); g.globalAlpha = 1; g.drawImage(r.c, -s / 2, -s / 2, s, s); if (s < 200) spr(g, 'kir/pin', 0, -s / 2 - 3, .8); g.restore(); }
  /** 二枚目の紙を、後ろにすべりこませる */
  /** 穴から見える外は、まぶしい。紙の色と似た景色でも、切った形がはっきり見える */
  shine(g, z) { const P = this.pose; g.save(); g.translate(P.x, P.y); g.rotate(P.rot); g.globalAlpha = this.veil * .58; g.fillStyle = '#FFFDF2'; g.beginPath(); this.p.shape === 'o' ? g.arc(0, 0, z / 2 - 1.5, 0, TAU) : g.rect(-z / 2 + 1.5, -z / 2 + 1.5, z - 3, z - 3); g.fill(); g.restore(); }
  behind(g, z) { const P = this.pose, r = this.p?.shape === 'o'; for (const b of [this.back0, this.back]) { if (!b || (b === this.back0 && this.back.x.x < .01)) continue; const s = z + (b === this.back ? 15 : 13), o = b === this.back ? this.back.x.x * (W * .5 + s * .7) * b.d : 0; g.save(); g.translate(P.x + o, P.y + Math.abs(o) * .06); g.rotate(P.rot + o * .0012); g.shadowColor = 'rgba(52,26,40,.36)'; g.shadowBlur = 9 * V.k; g.shadowOffsetX = 2 * V.k; g.shadowOffsetY = 5 * V.k; g.drawImage(b.c, -s / 2, -s / 2, s, s); g.restore(); } if (Math.abs(this.back.x.x) < .5) { g.save(); g.beginPath(); r ? g.arc(P.x, P.y, z / 2 + 7, 0, TAU) : (g.translate(P.x, P.y), g.rotate(P.rot), g.rect(-z / 2 - 7, -z / 2 - 7, z + 14, z + 14), g.rotate(-P.rot), g.translate(-P.x, -P.y)); g.clip(); g.globalAlpha = .42; g.translate(3, 6); this.v.put(g, 1); g.restore(); } }
  /** まだ咲いていない花の場所。3つで満点だとわかるように */
  bud(g, x, y) { stamp(g, 'kirbud', x - 34, y - 34, 68, 68, q => { q.translate(x, y); q.fillStyle = 'rgba(255,253,244,.5)'; q.strokeStyle = 'rgba(122,76,44,.5)'; q.lineWidth = 1.6; q.setLineDash([4, 4]); q.beginPath(); for (let i = 0; i <= 90; i++) { const t = i / 90 * TAU, r = 19 + 7 * Math.abs(Math.cos(t * 2.5)); q.lineTo(Math.sin(t) * r, -Math.cos(t) * r); } q.closePath(); q.fill(); q.stroke(); }); }
  get twoY() { return Math.min(this.tab + 122, V.h - V.bot * .5 - 50); }
  get twoX() { return [162, 290]; }
  /** 手本を見せるまでの秒。はじめの1回は、自分で考える時間を長く取る */
  get late() { return this.tries ? 3 : 10; }
  /** くらべた後の2つのボタン。同じ見本で もういちど / つぎの かたち */
  both(g) {
    const T = this.two, s = clamp(T.s.x, 0, 1.2), y = this.twoY; if (s < .02) return;
    [['もういちど', T.a], ['つぎの かたち', T.b]].forEach(([word, b], i) => {
      const k = s * (1 + b.x * .1 + (i ? Math.sin(this.t * 3.6) * .025 : 0)); g.save(); g.translate(this.twoX[i], y); g.rotate(i ? .02 : -.025); g.scale(k, k);
      stamp(g, 'kirtwo' + i, -66, -56, 134, 118, q => { card(q, -58, -47, 116, 94, 20, i ? '#FFF3CF' : '#FBF3E2', 7); ink(q, word, 0, 32, i ? 13.5 : 14.5, { w: .13, color: '#4A2B3A' }); q.lineCap = q.lineJoin = 'round'; q.strokeStyle = i ? '#E2783D' : '#2F868B'; q.fillStyle = q.strokeStyle; q.lineWidth = 5.4; if (i) { q.beginPath(); q.moveTo(12, -14); q.lineTo(38, -14); q.moveTo(28, -25); q.lineTo(39, -14); q.lineTo(28, -3); q.stroke(); card(q, -40, -34, 38, 38, 4, '#8FC7DB', 3); ink(q, '？', -21, -15, 23, { w: .15, color: '#FFFDF4' }); } else { q.beginPath(); q.arc(0, -13, 26, -TAU * .19, TAU * .60); q.stroke(); const a = -TAU * .19; q.save(); q.translate(Math.cos(a) * 26, -13 + Math.sin(a) * 26); q.rotate(a - TAU / 4); q.beginPath(); q.moveTo(12, 0); q.lineTo(-3, -8.5); q.lineTo(-3, 8.5); q.closePath(); q.fill(); q.restore(); } });
      if (!i && this.mod) { g.rotate(.05); g.drawImage(this.mod.c, -17, -30, 34, 34); } g.restore();
    });
  }
  flower(g, x, y, s) { g.save(); g.translate(x, y); g.scale(s, s); stamp(g, 'kirfl', -34, -34, 68, 68, q => { q.shadowColor = 'rgba(52,26,40,.4)'; q.shadowBlur = 5 * V.k; q.shadowOffsetY = 3 * V.k; q.fillStyle = '#F29BB0'; q.beginPath(); for (let i = 0; i <= 90; i++) { const t = i / 90 * TAU, r = 20 + 7 * Math.abs(Math.cos(t * 2.5)) - (Math.abs(Math.cos(t * 2.5)) > .97 ? 2.4 : 0); q.lineTo(Math.sin(t) * r, -Math.cos(t) * r); } q.fill(); q.shadowColor = 'transparent'; q.fillStyle = '#FBE0E6'; q.beginPath(); for (let i = 0; i <= 90; i++) { const t = i / 90 * TAU, r = 11 + 5 * Math.abs(Math.cos(t * 2.5)); q.lineTo(Math.sin(t) * r, -Math.cos(t) * r); } q.fill(); q.fillStyle = '#F6C445'; q.beginPath(); q.arc(0, 0, 5, 0, TAU); q.fill(); }); g.restore(); }
  garland(g) { g.save(); g.lineCap = 'round'; for (const [w, c, d] of [[2.6, '#7A4C2C', .6], [1.5, '#C99A62', 0]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = 0; i <= 24; i++) { const x = -6 + (W + 12) * i / 24; g.lineTo(x, V.top + 2 + d + Math.sin(clamp((x - 56) / (W - 112)) * Math.PI) * 7 - (x < 56 ? (56 - x) * .16 : x > W - 56 ? (x - W + 56) * .16 : 0)); } g.stroke(); } g.restore(); this.hung.forEach((h, i) => { if (!h.a) return; const [x, y] = this.pin(i); g.save(); g.translate(x, y - 4); g.rotate(h.sw.x); g.shadowColor = 'rgba(52,26,40,.3)'; g.shadowBlur = 4 * V.k; g.shadowOffsetY = 2 * V.k; g.drawImage(h.c, -h.s / 2, 5, h.s, h.s); g.shadowColor = 'transparent'; spr(g, 'kir/pin', 0, 6, .62); g.restore(); }); }
  offer(g, o) { const y = o.y + o.dy.x; g.save(); g.lineCap = 'round'; for (const [w, c] of [[2.4, '#7A4C2C'], [1.3, '#C99A62']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(o.x, -10); g.lineTo(o.x, y); g.stroke(); } g.translate(o.x, y); g.rotate(o.r.x); g.shadowColor = 'rgba(52,26,40,.34)'; g.shadowBlur = 9 * V.k; g.shadowOffsetX = 2 * V.k; g.shadowOffsetY = 6 * V.k; g.drawImage(o.c, -o.s / 2, 8, o.s, o.s); g.shadowColor = 'transparent'; spr(g, 'kir/pin', 0, 8, 1.05); g.restore(); }
  /** 切っている線 */
  trace(g, c) { g.save(); g.lineCap = g.lineJoin = 'round'; for (const [w, col, d] of [[4, 'rgba(255,253,244,.9)', -.8], [2.6, 'rgba(70,30,40,.8)', 0]]) { g.lineWidth = w; g.strokeStyle = col; g.beginPath(); c.P.forEach((p, i) => { if (this.p?.at(...this.toF(...p))) g[i && this.p.at(...this.toF(...c.P[i - 1])) ? 'lineTo' : 'moveTo'](p[0] + d, p[1] + d); }); g.stroke(); } g.restore(); }
  /** はさみ。t.x, t.y は、刃と刃が出会う所（指の下） */
  scissors(g, t, s) { if (s < .02) return; g.save(); g.translate(t.x, t.y); g.rotate(t.r); g.scale(s, s); g.translate(-30, 0); for (const [n, k] of [['kir/scA', -1], ['kir/scB', 1]]) { g.save(); g.rotate(k * t.o); spr(g, n, 0, 0, 1); g.restore(); } g.restore(); }
  punchTool(g) { const t = this.tool, d = t.t < .07 ? 1 - t.t / .07 : t.t < .12 ? 0 : ease.out(clamp((t.t - .12) / .18)); spr(g, 'kir/punch', t.x, t.y + 14 - d * 40, 1, .06 + d * .06); }
  outline(g) { const P = this.pose, a = .62 + .3 * Math.sin(this.t * 3); g.save(); g.globalAlpha = a; g.translate(P.x, P.y); g.rotate(P.rot); g.scale(P.z, P.z); g.translate(-P.cx, -P.cy); g.beginPath(); this.p.G.wedge.forEach(p => g.lineTo(...p)); g.clip(); g.setLineDash([.018, .016]); g.lineCap = 'round'; for (const o of this.guideA) { g.save(); g.translate(...o.p); g.rotate(o.a); g.beginPath(); g.scale(o.r, o.r); SHAPE[o.k](g); g.scale(1 / o.r, 1 / o.r); g.strokeStyle = '#4A2B3A'; g.lineWidth = .017; g.stroke(); g.strokeStyle = '#FFFDF4'; g.lineWidth = .010; g.stroke(); g.restore(); } g.restore(); }
  /** 何もしないでいると、指が動いて見せる */
  guide(g) {
    if (this.idle.t < 1.6 || app.moving) return; const t = this.idle.t - 1.6; if (this.phase === 'choose' && this.off?.length === 3) { const o = this.off[Math.floor(t / 3) % 3]; return pointer(g, o.x, o.y + o.s * .6, t); } if (this.phase === 'quiz') { const o = this.qs.filter(o => !o.gone)[Math.floor(t / 2.4) % this.qs.filter(o => !o.gone).length]; return pointer(g, o.x, o.y, t); }
    if (this.two) { if (this.idle.t > 3 && this.two.on) pointer(g, this.twoX[1] + 24, this.twoY - 40, this.idle.t - 3); return; } if (this.phase === 'show' && this.lv.n >= 3 && !this.qs && t < 2.4) return pointer(g, W / 2 + 40, this.y0 + 40, t); if (this.phase !== 'cut' || this.cut.size) return; const G = this.p.G, c = this.toS((G.box[G.K][0] + G.box[G.K][2]) / 2, (G.box[G.K][1] + G.box[G.K][3]) / 2);
    if (this.lv.n === 1) return pointer(g, c[0] + 30 * Math.sin(Math.floor(t / 1.5) * 2.4), c[1] + 36 * Math.cos(Math.floor(t / 1.5) * 1.7), t);
    // 1つ切れたら、ひらく方だけを見せる（同じ所をなぞり続けないように）
    if (this.p.cuts) { const w = this.lv.n < 4 ? 2.4 : this.wait(); if (this.idle.t > w) pointer(g, W - 44, this.tab + 22, this.idle.t - w, { down: 1 }); return; } if (this.guideA && this.idle.t > this.late) return;
    const q = t % 3.4 / 3.4, p = clamp((q - .1) / .7), X = s => lerp(c[0] - 150, c[0] + 150, s), Y = s => c[1] + Math.sin(s * Math.PI) * -86 + 40, al = Math.sin(q * Math.PI) ** .5; g.save(); g.globalAlpha = al; g.lineCap = 'round'; g.strokeStyle = 'rgba(255,253,244,.95)'; g.lineWidth = 3.4; g.setLineDash([7, 8]); g.beginPath(); for (let i = 0; i <= p * 30; i++) g.lineTo(X(i / 30), Y(i / 30)); g.stroke(); this.scissors(g, { x: X(p), y: Y(p), r: Math.atan2(Y(p + .02) - Y(p), X(p + .02) - X(p)), o: .16 + .2 * Math.abs(Math.cos(p * 18)) }, 1); g.restore(); spr(g, 'pnd/hand1', X(p) + 15, Y(p) + 37, .62, .1, 1, 1, al);
  }
}
