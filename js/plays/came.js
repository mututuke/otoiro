// いろまぜ カメレオン。実を食べると、体の中で色がまざる。花と同じ色になると、小鳥には見えない
import { V, W, spr, rect, mip, names, canvas, clamp, lerp, ease, rnd, pick, shuffle, sp, spring, Co, TAU, wob, tween, shelf } from '../stage.js';
import { fx, say, note, Song, talkLeft } from '../sound.js';
import { app } from '../app.js';
import { Level } from '../level.js';
import { stamp } from '../text.js';
import { Fx, pointer, Idle, blob, bg } from './common.js';
import { PURE, toRGB } from '../paintgl.js';
import { Gl, fibers, glow, Palm, tell, hear } from './lib_b.js';

const KEY = ['red', 'yellow', 'blue', 'white', 'black'], N = 32, DO = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84, 86, 88];
/** 絵の具のまざり具合を、合計1にそろえる */
const norm = m => { const s = m.reduce((a, b) => a + b, 0) || 1; return m.map(v => v / s); };
const add = l => norm(l.reduce((s, k) => s.map((v, i) => v + PURE[k][i]), [0, 0, 0, 0, 0]));
const lab = c => { const [r, g, b] = c.map(v => { v = clamp(v); return v > .04045 ? ((v + .055) / 1.055) ** 2.4 : v / 12.92; }), f = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116, x = f((r * .4124 + g * .3576 + b * .1805) / .9505), y = f(r * .2126 + g * .7152 + b * .0722), z = f((r * .0193 + g * .1192 + b * .9505) / 1.089); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
/** 2つの色が、目にどれだけちがって見えるか */
const far = (a, b) => { const p = lab(toRGB(a)), q = lab(toRGB(b)); return Math.hypot((p[0] - q[0]) * .8, p[1] - q[1], p[2] - q[2]); };
/** まぜてできる色の名前。[材料, 声, 星] */
const MIX = [['red,yellow', 'c_orange', 2], ['blue,yellow', 'c_green', 2], ['blue,red', 'c_purple', 2], ['red,white', 'c_pink', 3], ['blue,white', 'c_sky', 3], ['black,white', 'c_grey', 3], ['blue,red,yellow', 'c_brown', 3], ['blue,yellow,yellow', 'c_yellowgreen', 4], ['red,yellow,yellow', '', 4], ['red,red,yellow', '', 4], ['blue,blue,yellow', '', 4], ['blue,red,red', '', 4], ['blue,red,white', '', 4], ['red,white,white', 'c_pink', 4], ['blue,white,white', 'c_sky', 4], ['blue,white,yellow', '', 4], ['black,red', '', 4], ['red,white,yellow', '', 4], ['blue,white,yellow,yellow', '', 4]].map(([a, v, n]) => ({ l: a.split(','), v, n, m: add(a.split(',')) }));

// ---------------------------------------------------------------- 体を描く
const VS = `in vec2 p;in vec2 t;in vec2 b;in vec3 q;in vec2 n;uniform vec4 R;out vec2 uv,bd,nr;out vec3 k;void main(){uv=t;bd=b;k=q;nr=n;vec2 a=(p-R.xy)/R.zw*2.-1.;gl_Position=vec4(a.x,-a.y,0.,1.);}`;
/** k = (口からの道のり, 明るさ, 種類 0:絵を染める .25:目のまぶた（もようをのせない。水玉が涙に見えるため） 1:そのままの絵 2:しっぽ 3:影 4:口の中 5:枝 6:舌
 *  -1〜0:うら返した紙。絵の中の影は、左右が反対になるので取りのぞく 7:その代わりの、右下に落ちる影) */
const FS = `precision highp float;in vec2 uv,bd,nr;in vec3 k;uniform sampler2D A,P,M,B;uniform vec4 C[${N}];uniform vec3 D;uniform vec4 S;out vec4 o;
vec4 riv(float t){float x=clamp(t,0.,1.)*${N - 1}.;int i=int(min(${N - 2}.,floor(x)));return mix(C[i],C[i+1],x-float(i));}
void main(){
float v=length(nr),w=fwidth(v),wx=fwidth(nr.x);
if(k.z>5.5&&k.z<6.5){float a=1.-smoothstep(1.-w*1.6,1.,v);o=vec4(mix(vec3(.94,.56,.63),vec3(.85,.41,.50),smoothstep(.60,.74,v))*k.y*a,a);return;}
if(k.z>4.5&&k.z<5.5){o=texture(B,uv);return;}
if(k.z>.5&&k.z<1.5){o=texture(A,uv);return;}
if(k.z>2.5&&k.z<3.5){float a=(1.-v*v);a=a*a*k.y;o=vec4(vec3(.17,.08,.13)*a,a);return;}
float f=texture(P,bd*.0026+S.x*.011,2.6).r-.5,f2=texture(P,bd.yx*.0094+vec2(.3,.7),2.6).r-.5,gr=texture(P,bd*.012).r-.5;
vec4 r=riv(k.x+f*S.y*.42+f2*S.y*.16);vec3 c=r.rgb;
float m;if(S.z<1.5)m=smoothstep(-.12,.12,sin((k.x+f*.02)*44.)+.10);else m=smoothstep(.42,.58,texture(M,bd/S.w).a);if(k.z>.1&&k.z<.5)m=0.;c=mix(c,D,m*r.a);
float lum,al;if(k.z>1.5&&k.z<2.5){vec3 N=vec3(nr*.96,sqrt(max(0.,1.-v*v*.92)));vec3 L=normalize(vec3(-.42,-.60,.92));lum=.50+.56*max(0.,dot(N,L))/L.z*.92;lum=min(lum,1.10)+gr*.05;al=1.-smoothstep(1.-w*1.6,1.,v);}
else if(k.z>3.5&&k.z<4.5){float a=1.-smoothstep(1.-wx*1.6,1.,nr.x);vec3 m=mix(vec3(.25,.04,.09),vec3(.60,.17,.23),nr.x*nr.x)*(.60+.40*smoothstep(-1.,.1,nr.y));o=vec4(m*a,a);return;}
else if(k.z>6.5){vec4 s=textureLod(A,uv,3.3);al=clamp((s.r-.055*s.a)/.72,0.,1.)*k.y;lum=.067/k.y;}
else{vec4 s=texture(A,uv);if(s.a<.004)discard;float n=clamp(-k.z,0.,1.),q=min(s.a,max(clamp((s.r-.055*s.a)/.66,0.,1.),smoothstep(.93,1.,s.a)));al=mix(s.a,q,n);lum=mix(s.r/s.a,(s.r-.055*(s.a-q))/max(q,.01),n)/.815;}
lum*=k.y;vec3 e=c*mix(lum,1.,max(0.,.12*(1.-lum)))+vec3(.045)*lum*(1.-c)*.7;e=mix(e,vec3(1.),clamp((lum-1.03)*1.4,0.,.32));o=vec4(e*al,al);}`;
const LIP = [[-30, 24], [6, 22], [36, 19], [60, 14], [74, 10]], CHIN = [[-30, 30], [6, 36], [36, 33], [58, 28], [72, 25]];
const PARTS = ['body', 'head', 'jaw', 'eye', 'legF', 'legB', 'pup'];
/** 向きを変えるのにかかる秒、うら返す軸（体の座標）、頭からしっぽの先までの長さ */
const TURN = .36, AX = 22, LEN = 491;
/** 回る間だけ見える、厚み。頭と体は、右の面と左の面の2枚。まん中がふくらみ、ふちで 0 になって、ぴたりと合う。[中心x, 半径x, 中心y, 半径y, 厚さの半分] */
const BODY = [-11, 107, -20, 74, 34], HEAD = [-12, 85, -32, 64, 30], thick = (x, y, [a, b, c, d, w]) => w * Math.sqrt(Math.max(0, 1 - ((x - a) / b) ** 4 - ((y - c) / d) ** 4));
/** 下あごの厚み。舟のように、底でとじる */
const keel = (a, b) => thick(a, 12, HEAD) * Math.sqrt(1 - clamp((b - 20) / Math.max(6, 26 - ((a - 5) / 75) ** 2 * 17)) ** 2);
/** 体のもよう。64 の正方形をくり返す */
const PAT = {
  dots: g => { for (const [x, y] of [[16, 16], [48, 48]]) { g.beginPath(); g.arc(x, y, 9.5, 0, TAU); g.fill(); } },
  stars: g => { for (const [x, y, r] of [[16, 17, 13], [48, 49, 13]]) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -TAU / 4 + i * TAU / 10 + r, q = i & 1 ? r * .48 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); } },
  hearts: g => { for (const [x, y] of [[16, 15], [48, 47]]) { g.save(); g.translate(x, y); g.scale(11, 11); g.beginPath(); g.moveTo(0, 1); g.bezierCurveTo(-1.35, 0, -.95, -.95, -.42, -.85); g.bezierCurveTo(-.15, -.8, 0, -.55, 0, -.42); g.bezierCurveTo(0, -.55, .15, -.8, .42, -.85); g.bezierCurveTo(.95, -.95, 1.35, 0, 0, 1); g.fill(); g.restore(); } },
  zig: g => { g.lineWidth = 9; g.lineJoin = 'miter'; for (const y of [10, 42]) { g.beginPath(); for (let i = -1; i < 6; i++) g.lineTo(i * 16, y + (i & 1 ? 9 : -4)); g.stroke(); } },
  check: g => { g.fillRect(0, 0, 32, 32); g.fillRect(32, 32, 32, 32); },
  flower: g => { for (const [x, y] of [[16, 16], [48, 48]]) for (let i = 0; i < 5; i++) { const a = i * TAU / 5; g.beginPath(); g.arc(x + Math.cos(a) * 6.5, y + Math.sin(a) * 6.5, 5, 0, TAU); g.fill(); } },
};
class Cham {
  constructor() {
    this.x = 140; this.y = 500; this.s = .9; this.t = 0; this.pig = Array.from({ length: N }, () => [...PURE.white]); this.pat = new Float32Array(N); this.m = [...PURE.white]; this.kind = 0; this.pc = [1, 1, 1]; this.sw = .16;
    this.open = sp(0); this.nod = sp(0); this.curl = sp(1); this.sq = sp(0); this.lean = sp(0); this.aim = sp(0); this.dir = this.fa = 1; this.tn = this.S = null; this.hop = 0; this.hc = 1; this.hs = 0; this.at0 = 0; this.look = { x: 330, y: 200 }; this.g = [0, 0]; this.blink = 0; this.shut = 0; this.next = 2; this.bul = -1; this.up = sp(0);
  }
  /** 絵を1枚にまとめる（描く回数を減らす） */
  build() {
    const im = PARTS.map(n => mip('cam/' + n, .95)), a = this.at = {}; let x = 2, y = 2, h = 0; const WX = 1500; for (const i of im) { if (x + i.width + 2 > WX) { x = 2; y += h + 4; h = 0; } i._x = x; i._y = y; x += i.width + 4; h = Math.max(h, i.height); }
    const c = this.sheet = canvas(WX, y + h + 2), q = c.getContext('2d'); PARTS.forEach((n, i) => { const m = im[i], r = rect('cam/' + n); q.drawImage(m, m._x, m._y); a[n] = { r, u: [m._x / c.width, m._y / c.height, m.width / c.width, m.height / c.height] }; }); this.tile = canvas(128, 128);
  }
  gl(w, h) {
    this.G?.free(); if (!this.sheet) this.build(); this.G = new Gl(w, h, q => { const gl = q.gl; this.P = q.prog(VS, FS, ['p', 't', 'b', 'q', 'n']); this.vb = gl.createBuffer(); this.ta = q.tex(this.sheet, { mip: 1, pre: 1 }); this.tp = q.tex(fibers(), { mip: 1, wrap: 1 }); gl.bindTexture(gl.TEXTURE_2D, this.tp); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.MIRRORED_REPEAT); this.tb = q.tex(mip('cam/branch', 1), { mip: 1, pre: 1 }); this.tm = null; this.setTile(); }, { depth: false });
  }
  setTile() { const c = this.tile, g = c.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, 64, 64); g.fillStyle = g.strokeStyle = '#fff'; PAT[this.pn]?.(g); if (this.G?.gl) this.tm = this.G.tex(c, { mip: 1, wrap: 1, pre: 1 }, this.tm); }
  /** 口から色が流れこむ。c: 食べた色、to: まざったあとの色、p: もようの名前、pc: もようの色 */
  pour(c, to, p, pc) { this.old = this.pig.map(q => [...q]); this.oldP = Float32Array.from(this.pat); this.c = c; this.to = to; this.f = -.12; this.sw = 1; this.m = to; this.p1 = p ? 1 : 0; this.pend = p ? [p, pc] : null; }
  clear(c = PURE.white) { this.pour(c, c); }
  /** (x, y) に口を向ける。後ろの実なら、とんで体ごと向きを変える。null で右を向く。返すのは、口がそちらを向くまでの秒 */
  turn(x, y) {
    if (x == null) { this.at0 = 0; this.fa = 1; return 0; } const s = this.s, d = x - this.x - AX * s; if (this.fa > 0 ? d < -20 : d > 36) this.fa = -this.fa;
    const nx = this.x + (this.fa > 0 ? 84 : 2 * AX - 84) * s, ny = this.y - 22 * s, p = this.tn; this.at0 = clamp(-Math.atan2(ny - y, Math.max(20, Math.abs(x - nx))) * .42, -.62, .25);
    return (p == null ? this.fa === this.dir ? 0 : .36 : this.fa !== this.dir ? Math.max(0, .36 - p) : 1.36 - p) * TURN;
  }
  /** 頭からの道のり v（0:頭 〜 1:しっぽの先）の所の、向き（0:右 〜 π:左）。頭が先に回り、体、しっぽが追いかける。ぜんぶが同時に横を向いて、うすく見えることがない */
  th(v) { const q = this.tn == null ? 0 : ease.sine(clamp(this.tn * 2 - v)); return Math.PI * (this.dir > 0 ? q : 1 - q); }
  /** 回る間の、背骨の形。-10（足のまん中）から左右へ積み上げる。S は 10 ごとの [横, 手前へ出た分, cos, sin] */
  spine() {
    const p = this.tn, t = this.th(0); this.hc = Math.cos(t); this.hs = Math.sin(t); if (p == null) { this.S = null; this.hop = 0; return; } const q = ease.sine(clamp(p / .74)), S = this.S = []; this.hop = 22 * Math.sin(Math.PI * clamp(p / .74));
    for (let i = 0; i < 30; i++) { const a = this.th(clamp((260 - i * 10) / LEN)); S.push([0, 0, Math.cos(a), Math.sin(a)]); } S[14][0] = lerp(-10, 2 * AX + 10, this.dir > 0 ? q : 1 - q);
    for (let i = 15; i < 30; i++) for (const j of [0, 1]) S[i][j] = S[i - 1][j] + (S[i - 1][j + 2] + S[i][j + 2]) * 5; for (let i = 13; i >= 0; i--) for (const j of [0, 1]) S[i][j] = S[i + 1][j] - (S[i + 1][j + 2] + S[i][j + 2]) * 5;
  }
  bend(x) { const S = this.S; if (!S) return this.dir > 0 ? [x, 0, 1, 0] : [2 * AX - x, 0, -1, 0]; const u = (x + 150) / 10, i = clamp(Math.floor(u), 0, 28), f = u - i, a = S[i], b = S[i + 1]; return [0, 1, 2, 3].map(j => lerp(a[j], b[j], j > 1 ? clamp(f) : f)); }
  gulp() { this.bul = 0; }
  update(dt) {
    this.t += dt; for (const [s, to, hz, z] of [[this.open, this.want || 0, 7, .55], [this.nod, 0, 2.6, .35], [this.curl, this.cw ?? 1, 1.3, .4], [this.sq, 0, 3, .3], [this.lean, 0, 1.8, .4], [this.up, 0, 2, .4], [this.aim, this.at0, 6, .7]]) spring(s, to, hz, z, dt);
    if (this.tn == null && this.fa !== this.dir) { this.tn = 0; this.blink = 1; } if (this.tn != null) { const p = this.tn; this.tn += dt / TURN; if (p < .74 && this.tn >= .74) this.sq.v -= 1.5; if (this.tn >= 1) { this.tn = null; this.dir = -this.dir; } } this.spine();
    this.sw = lerp(this.sw, .16, 1 - Math.exp(-dt * .9)); if (this.bul >= 0) { this.bul += dt * 1.5; if (this.bul > 1.2) this.bul = -1; }
    if (this.f != null) { this.f += dt * 1.35; if (this.pend) { if (this.f < 0) this.pat = this.pat.map(v => v * .72); else { [this.pn, this.pc] = this.pend; this.kind = this.pn === 'stripe' ? 1 : 2; this.pend = null; this.oldP.fill(0); this.pat.fill(0); this.setTile(); } } for (let i = 0; i < N; i++) { const d = this.f - i / (N - 1); if (d <= 0) continue; const a = clamp(d / .16), b = ease.sine(clamp((d - .10) / .5)), t = this.c.map((v, j) => lerp(v, this.to[j], b)); this.pig[i] = norm(this.old[i].map((v, j) => lerp(v, t[j], .55 * a + .45 * clamp(d / .4)))); this.pat[i] = lerp(this.oldP[i], this.p1, a); } if (this.f > 1.75) { this.f = null; this.pig = this.pig.map(() => [...this.to]); } }
    this.next -= dt; if (this.next < 0) { this.next = rnd(1.6, 4.5); this.blink = 1; } this.blink = Math.max(0, this.blink - dt * 6.5); const [ex, ey] = this.P0(22, -26, 1), dx = this.look.x - ex, dy = this.look.y - ey, d = Math.hypot(dx, dy) || 1, q = Math.min(1, d / 60); for (const [i, v] of [[0, dx], [1, dy]]) this.g[i] = lerp(this.g[i], v / d * q, 1 - Math.exp(-dt * 16));
  }
  /** 体の座標を、画面の座標に直す。head=1 なら頭の座標。w: まん中から左の面のほうへ、どれだけはなれているか（右の面は負） */
  P0(x, y, head, op = 0, w = 0) {
    if (head) { const a = this.nod.x + this.aim.x - this.open.x * .10 + op, c = Math.cos(a), s = Math.sin(a), X = x + 40, Y = y - 8; x = 84 + X * c - Y * s; y = -22 + X * s + Y * c; }
    const l = this.lean.x, sy = 1 + this.sq.x + Math.sin(this.t * 1.7) * .010, sx = 1 - this.sq.x * .5, b = 66; y = b + (y - b) * sy; x = x * sx + (b - y) * l * .22;
    // 頭は、首を軸に回る1枚の板。体は、背骨にそって曲がる。手前に出た所ほど、少し大きい
    const n = 84 * sx + 88 * sy * l * .22; let [X, z, c, q] = this.bend(head ? n : x); if (head) { c = this.hc; q = this.hs; X += (x - n) * c; z += (x - n) * q; } X += w * q; z -= w * c; const m = 1 / (1 - z / 1100); return [this.x + (AX + (X - AX) * m) * this.s, this.y + this.up.x + (8 + (y - 8) * m - this.hop) * this.s, m];
  }
  /** あごの座標を、画面の座標に直す */
  J(a, b, w) { const o = this.open.x * .36, c = Math.cos(o), z = Math.sin(o), X = a + 34, Y = b - 24; return this.P0(-34 + X * c - Y * z, 24 + X * z + Y * c, 1, 0, w); }
  /** 開いた口の中の点。s = 0:おく → 1:くちびるの先、q = 0:上くちびる → 1:下あご、sd = -1:右の面 1:左の面 */
  gape(s, q, sd = 0) { const u = clamp(s) * 4, i = Math.min(3, u | 0), at = L => [lerp(L[i][0], L[i + 1][0], u - i), lerp(L[i][1], L[i + 1][1], u - i)], l = at(LIP), h = at(CHIN), a = this.P0(...l, 1, 0, sd * .8 * thick(...l, HEAD)), b = this.J(...h, sd * .68 * thick(h[0], 12, HEAD)); return [lerp(a[0], b[0], q), lerp(a[1], b[1], q)]; }
  get mouth() { return this.gape(1, .46); }
  get top() { return this.P0(-58, -100, 1); }
  /** 頂点を組みたてて、1回で描く */
  draw(g, R) {
    const G = this.G; if (!G?.ok) return; const gl = G.gl, D = this.D ||= new Float32Array(11 * 15000); let n = 0; const put = (x, y, u, v, bx, by, t, sh, k, nx, ny) => { D.set([x, y, u, v, bx, by, t, sh, k, nx, ny], n * 11); n++; };
    // F(x): その所の向きの [cos, sin]。S: 描く面（-1:右 1:左 0:回っていない）。いつも、おくの面 → 手前の面、しっぽのほう → 頭のほう、の順。
    // 右の面は光のほうを向くので明るく、左の面はかげる。左向きと回る間は、焼きこまれた影を取って描き直す
    const part = (name, f, t, nx, ny, sh = 1, k = 0, B = [0, 0], F, S = [0]) => {
      const { r, u } = this.at[name], N = nx + 1, L = S.map(() => []), M = []; let back = false;
      S.forEach((sd, l) => { for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const a = i / nx, b = j / ny, x = r[0] + a * r[2], y = r[1] + b * r[3], [X, Y] = f(x, y, sd), [c, z] = F ? F(x) : [1, 0], far = sd * c > 0, e = far ? 1 : clamp(Math.max(-c, z) * 3), v = [X, Y, u[0] + a * u[2], u[1] + b * u[3], x + B[0], y + B[1], t(x, y), sh * (1 - z * (sd > 0 ? .15 : sd ? .03 : 0)), k || -e, 0, 0]; L[l].push(v); if (F) { back ||= e > 0; M.push([X + 2.4 * this.s, Y + 3 * this.s, ...v.slice(2, 7), (far ? 0 : .54 * e * (1 - z * .9)) + 1e-4, 7, 0, 0]); } } });
      const col = (V, i, o = 0) => { for (let j = 0; j < ny; j++) { const p = o + j * N + i; for (const q of [p, p + 1, p + N, p + 1, p + N + 1, p + N]) put(...V[q]); } };
      const at = i => F ? F(r[0] + (i + .5) / nx * r[2])[0] : 1; if (back) S.forEach((sd, l) => { for (let i = 0; i < nx; i++) if (sd * at(i) <= 0) col(M, i, l * N * (ny + 1)); }); for (let i = 0; i < nx; i++) for (const l of S.length < 2 || at(i) > 0 === S[0] > 0 ? [0, 1] : [1, 0]) if (L[l]) col(L[l], i);
    };
    // 回る間、しっぽは奥や手前へ向かうので、画面の上では急に折り返す。折り目を玉でうめないと、先が平らに切れて見える
    const knob = ([x, y], a, b, h, l, t, sh) => { const ax = x - a[0], ay = y - a[1], bx = b[0] - x, by = b[1] - y, d = Math.hypot(ax, ay), e = Math.hypot(bx, by); if (!d || !e || ax * bx + ay * by > .8 * d * e) return; const v = j => { const q = j / 14 * TAU, c = Math.cos(q), z = Math.sin(q), r = h / this.s; put(x + c * h, y + z * h, 0, 0, l + (c * ax + z * ay) / d * r, (z * ax - c * ay) / d * r, t, sh, 2, c, z); }; for (let j = 0; j < 14; j++) { put(x, y, 0, 0, l, 0, t, sh, 2, 0, 0); v(j); v(j + 1); } };
    const strip = (C, w, t, k, sh, ox = 0, oy = 0) => { const m = C.length; let P = null; for (let i = 0; i < m; i++) { const a = C[Math.max(0, i - 1)], b = C[Math.min(m - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d, h = w(i / (m - 1)) * (C[i][2] || 1), Q = [-1, 0, 1].map(e => [C[i][0] + nx * h * e + ox, C[i][1] + ny * h * e + oy, 0, 0, i * 4.5, e * h / this.s, t(i / (m - 1)), sh, k, nx * e, ny * e]); if (P) for (const e of [0, 1]) for (const q of [P[e], P[e + 1], Q[e], P[e + 1], Q[e + 1], Q[e]]) put(...q); P = Q; if (k === 2 && this.S) knob(C[i], a, b, h, i * 4.5, t(i / (m - 1)), sh); } };
    const s = this.s, T = [], lids = [], cu = this.curl.x, m = 60, Lt = 285 * s; let a = 2.92 + Math.sin(this.t * 1.1) * .05 + this.lean.x * .2, [x, y] = this.P0(-96, 12), z = this.bend(-96)[1]; for (let i = 0; i < m; i++) { const u = i / (m - 1), f = this.th(.42 + u * .58), k = 1 / (1 - z / 1100), d = Lt / m * k; T.push([x, y, k]); x += Math.cos(a) * d * Math.cos(f); y += Math.sin(a) * d; z += Math.cos(a) * 285 / m * Math.sin(f); a -= cu * (.040 + .30 * u ** 1.35 + Math.sin(this.t * 1.3 + u * 4) * .004) * 1.0; }
    const wt = u => s * lerp(23, 6.5, u ** .8) * (1 - .65 * clamp((u - .93) / .07) ** 2), tb = v => .25 + (94 - v) / 212 * .42, th = v => clamp((87 - v) / 167 * .25);
    // 4本の足。右の足と左の足は、回るとちゅうで、手前とおくが入れかわる。丸い柱なので、横を向いてもうすくならない
    const bd = v => this.bend(v).slice(2), hf = () => [this.hc, this.hs], both = this.S ? [-1, 1] : [this.dir > 0 ? -1 : 1], legs = far => { for (const [name, xn, yn, xf, v] of [['legB', -64, 16, -26, .56], ['legF', 44, 22, 76, .36]]) for (const sd of [-1, 1]) { const [c, z] = bd((xn + xf) / 2), u = (1 + sd * c) / 2; if (u > .5 !== far) continue; const hx = lerp(xn, xf, u), hy = lerp(yn, 14, u), W = sd * 22, p = this.P0(hx, hy, 0, 0, W), fx = this.x + (this.bend(hx)[0] + W * z) * s, w = (c < 0 ? -1 : 1) * (.6 + .4 * Math.abs(c)); part(name, (px, py) => { const q = clamp(py / 60); return [lerp(p[0], fx, q) + px * w * s, lerp(p[1], this.y + (hy - this.hop * .7) * s, q) + py * s]; }, (a, b) => v - u * .02 + b * .0012, 1, 3, lerp(1, .74, ease.sine(u)), 0, [hx, hy], () => [c, z]); } };
    const bulge = (px, py) => { if (this.bul < 0) return [px, py]; const X = lerp(130, -90, this.bul), q = Math.exp(-(((px - X) / 34) ** 2)) * .16 * clamp((1.2 - this.bul) * 4); return [px, py * (1 + q) - q * 10]; };
    // 向こうがわの足 → 枝 → しっぽ → 体
    legs(true);
    const Rb = rect('cam/branch'), by = this.y + 84 * s; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 0], [1, 1], [0, 1]]) put(Rb[0] + i * Rb[2], by + Rb[1] * 1 + j * Rb[3], i, j, 0, 0, 0, 1, 5, 0, 0);
    strip(T, u => wt(u) + 5 * s, u => 0, 3, .40, 4 * s, (8 + this.hop * .6) * s); strip(T, wt, u => .64 + u * .36, 2, 1);
    part('body', (a, b, sd) => this.P0(...bulge(a, b), 0, 0, sd * thick(a, b, BODY)), tb, this.S ? 30 : 14, this.S ? 10 : 6, 1, 0, [0, 0], bd, both);
    legs(false);
    // 頭。おくの面と目 → 口の中 → 下あご → 手前の面と目
    const hd = (a, b, sd) => this.P0(...bulge(a, b), 1, 0, sd * thick(a, b, HEAD)), jw = (a, b, sd) => this.J(a, b, sd * keel(a, b)), ajar = this.open.x > .04, F = [this.hc < 0 ? -1 : 1, this.hc < 0 ? 1 : -1];
    const heads = this.S ? F : [F[1]], jaw = sd => part('jaw', jw, th, this.S ? 10 : 5, this.S ? 8 : 1, 1, 0, [124, -30], hf, [sd]), skull = sd => {
      part('head', hd, th, this.S ? 14 : 6, this.S ? 10 : 5, 1, 0, [124, -30], hf, [sd]);
      const [ex, ey, em] = this.P0(22, -26, 1, 0, sd * 33), e = this.shut > 0 ? 1 : Math.sin(this.blink * Math.PI), ew = em * (.62 + .38 * Math.abs(this.hc)), gx = this.g[0] * ew, gy = this.g[1]; part('eye', (a, b) => [ex + (a * ew + gx * 3) * s, ey + (b * em + gy * 3) * s], () => .1, 1, 1, 1, .25, [146, -56]);
      const es = lerp(1, .0, clamp(e * 1.1)); if (es > .06) part('pup', (a, b) => [ex + (gx * 12 + a * ew * (1 - Math.abs(gx) * .12)) * s * 1.06, ey + (gy * 12 + b * es * (1 - Math.abs(gy) * .12)) * s * 1.06], () => 0, 1, 1, 1, 1); else if (sd === F[1] || Math.abs(this.hc) < .5) lids.push([ex + gx * 12 * s, ey + gy * 12 * s, ew]);
    };
    if (this.S) skull(F[0]); if (ajar) for (const sd of heads) {
      if (sd === F[1] && this.S) for (let c = .09; c < .72; c += .09) { const [a, b, d, h] = [[0, -1], [0, 1], [1, -1], [1, 1]].map(([q, i]) => [...this.gape(c, q, i), 0, 0, 0, 0, 0, 1, 4, c, q * 2 - 1]); for (const q of [a, b, d, b, h, d]) put(...q); }
      const Q = []; for (let j = 0; j <= 6; j++) for (let i = 0; i <= 8; i++) { const d = j / 3 - 1; Q.push([...this.gape(i / 8 * (.72 + .28 * d * d), j / 6, sd), 0, 0, 0, 0, 0, 1, 4, i / 8, d]); } for (let j = 0; j < 6; j++) for (let i = 0; i < 8; i++) { const p = j * 9 + i; for (const q of [p, p + 1, p + 9, p + 1, p + 10, p + 9]) put(...Q[q]); }
    }
    if (this.S) jaw(F[0]); if (ajar && !this.licks) strip([[-22, 27], [-6, 29], [10, 29], [24, 26], [36, 22], [44, 19]].map(p => jw(...p, 0)), u => 8.5 * s * Math.sqrt(1 - .75 * u ** 6), () => 0, 6, .92); jaw(F[1]); skull(F[1]);
    gl.viewport(0, 0, G.cv.width, G.cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(this.P.p); const U = this.P.u;
    gl.uniform4f(U.R, ...R); const C = this.C ||= new Float32Array(N * 4); for (let i = 0; i < N; i++) { const c = toRGB(this.pig[i]); C.set([c[0], c[1], c[2], this.pat[i]], i * 4); } gl.uniform4fv(U.C, C); gl.uniform3f(U.D, ...this.pc); gl.uniform4f(U.S, this.t, this.sw, this.kind, 64);
    [this.ta, this.tp, this.tm, this.tb].forEach((t, i) => G.bind(i, t)); gl.uniform1i(U.A, 0); gl.uniform1i(U.P, 1); gl.uniform1i(U.M, 2); gl.uniform1i(U.B, 3);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, D.subarray(0, n * 11), gl.DYNAMIC_DRAW); [2, 2, 2, 3, 2].reduce((o, z, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, z, gl.FLOAT, false, 44, o); return o + z * 4; }, 0); gl.drawArrays(gl.TRIANGLES, 0, n); g.drawImage(G.cv, R[0], R[1], R[2], R[3]);
    for (const [x, y, w] of lids) { g.save(); g.strokeStyle = 'rgba(51,38,42,.85)'; g.lineWidth = 3.6 * s; g.lineCap = 'round'; g.beginPath(); g.ellipse(x, y - 4 * s, 12 * s * w, 12 * s, 0, .5, Math.PI - .5); g.stroke(); g.restore(); }
  }
}

// ---------------------------------------------------------------- 小鳥
class Bird {
  constructor() { this.x = W + 80; this.y = 200; this.s = .8; this.dir = -1; this.t = 0; this.fly = 1; this.hd = sp(0); this.sq = sp(0); this.look = { x: 0, y: 300 }; this.g = [0, 0]; this.on = false; this.flip = sp(-1); this.tilt = 0; }
  update(dt) { this.t += dt; spring(this.hd, this.tilt, 3, .4, dt); spring(this.sq, 0, 4, .3, dt); spring(this.flip, this.dir, 4.5, .7, dt); const dx = this.look.x - this.x, dy = this.look.y - this.y, d = Math.hypot(dx, dy) || 1; for (const [i, v] of [[0, dx], [1, dy]]) this.g[i] = lerp(this.g[i], v / d, 1 - Math.exp(-dt * 12)); }
  /** 足もとが (x, y) */
  draw(g) {
    if (!this.on) return; const f = this.fly, fl = Math.abs(this.flip.x) < .12 ? .12 * Math.sign(this.flip.x || 1) : this.flip.x, b = f ? Math.sin(this.t * 21) : 0, k = -1; g.save(); g.translate(this.x, this.y + (f ? Math.sin(this.t * 21) * -3 : 0)); g.scale(this.s * fl * k * (1 - this.sq.x * .5), this.s * (1 + this.sq.x)); g.translate(0, -48);
    if (!f) for (const x of [-7, 9]) spr(g, 'cam/b_leg', x, 33); else for (const x of [2, 14]) spr(g, 'cam/b_leg', x, 30, .8, -.7);
    g.rotate(f ? .16 : 0); spr(g, 'cam/b_body', 0, 0); spr(g, 'cam/b_wing', 10, -6, .95, f ? -.5 + b * .2 : -.32 + Math.sin(this.t * 2) * .03, 1, f ? b * 1.15 : 1);
    g.translate(-15, -30); g.rotate(this.hd.x); spr(g, 'cam/b_head', 0, 0); spr(g, 'cam/b_pup', -7 + this.g[0] * 3.6 * Math.sign(fl) * k, -7 + this.g[1] * 3.6, 1, 0, 1, this.shut ? .12 : 1); g.restore();
  }
}

const FL = shelf(8e6);
export default class {
  static files() { return [...names('cam/'), ...names('ui/conf'), 'pnd/hand1', 'pnt/blob']; }
  static sounds() { return ['mari', 'mbox', 'harp', 'bell', 'flute', 'fx_sparkle', 'fx_blick', 'fx_bstick', 'fx_bgulp', 'fx_bsneeze', 'fx_btweet', 'fx_bflap', 'fx_bflow', 'fx_bbloom', 'paku', 'nani_iro', 'dokokana', 'inai_na', 'miitsuketa', 'hakkushon', 'ooatari', ...KEY.map(k => 'c_' + k), ...KEY.map(k => 'motto_' + k), 'c_orange', 'c_green', 'c_purple', 'c_pink', 'c_sky', 'c_grey', 'c_brown', 'c_yellowgreen']; }
  constructor() {
    this.co = new Co(); this.fx = new Fx(); this.idle = new Idle(5); this.lv = new Level('came', [1, 1, 2, 3, 4]); this.t = 0; this.round = 0; this.c = new Cham(); this.b = new Bird(); this.fr = []; this.fl = []; this.q = []; this.ate = []; this.bub = null; this.busyT = 0; this.phase = ''; this.drops = []; this.plateS = sp(0); this.tw = sp(0); this.twR = sp(0); this.cho = null; this.choT = 6;
    this.palm = new Palm(); this.buttons = [this.palm.guard(this.lv.button(0))];
    this.song = new Song({ bpm: 96, mel: [[null, 16]], meter: 4, chords: [0, 1, 2, 1], acc: c => { const r = [48, 53, 55][c], t = [[52, 55, 60], [57, 60, 64], [55, 59, 62]][c]; return [[0, 'mari', r, 1, .42], [1, 'mari', t[0], .5, .22], [1.5, 'mari', t[1], .5, .24], [2, 'mari', r + 7, 1, .3], [2.5, 'mari', t[2], .5, .2], [3, 'mari', t[1], .5, .24], [3.5, 'mari', t[2], .5, .16], [0, 'harp', t[0], 2, .12]]; } }, { loop: true, v: .8 });
  }
  layout() {
    const c = this.c; this.sc = clamp((V.h - V.top - 60) / 760, .8, 1); c.s = .90 * this.sc; c.x = 154 + (1 - this.sc) * 30; c.y = Math.round(V.top + (V.h - V.top) * .60); this.fy = V.top + 122 * this.sc + 14;
    const y0 = Math.max(0, c.y - 186 * c.s), y1 = Math.min(V.h, c.y + 178 * c.s), R = [0, y0, W, y1 - y0], k = Math.min(V.k, 2.6), key = [R[2] * k | 0, R[3] * k | 0].join(); this.R = R; if (this.gk !== key) { this.gk = key; c.gl(R[2] * k, R[3] * k); }
    this.fr.forEach(f => this.place(f)); this.fl.forEach(f => this.seat(f));
  }
  /** ★3・4でゆっくり考えている間は、時間が来ても終わらせない */
  get calm() { return this.lv.n > 2 ? 15 : 6; }
  enter() { this.song.start(.4); this.co.run(this.main()); }
  leave() { this.c.G?.free(); FL.clear(); }
  onLevel() { this.co.clear(); this.q = []; this.tg = null; this.bub = null; this.ate = []; this.fr = []; this.fl.forEach(f => f.out = 1); this.b.on = false; this.b.ride = 0; this.b.x = W + 80; this.c.want = 0; this.c.turn(); this.drops = []; this.hint = null; this.cho = null; this.lock = 0; this.c.shut = 0; this.round = 0; this.miss = 0; this.phase = ''; this.co.run(this.main()); }

  // ---------------------------------------------------------------- 流れ
  * main() { for (; ;) { const n = this.lv.n; if (n === 1) yield* this.feast(); else if (n === 3 && this.round % 2 === 0) yield* this.guess(); else yield* this.match(); if (app.breath()) return; this.round++; } }
  /** 実をぶら下げる。ks は色の名前 */
  grow(ks) { const n = ks.length; this.fr = ks.map((k, i) => { const f = { k, i, n, s: sp(0), sw: sp(0), a: 0, w: rnd(9) }; this.place(f); f.wait = i * .09; return f; }); }
  place(f) { const m = f.n; f.hx = f.fix ? f.hx : 44 + (W - 88) * (m > 1 ? f.i / (m - 1) : .5); f.hy = this.fy + (f.i % 2 ? 62 : 8) * this.sc + (m < 5 ? 14 : 0); f.x = f.hx; f.y = f.hy; f.z = (m > 4 ? .82 : .96) * lerp(1, this.sc, .5); }
  bloom(m, n = 6) { this.fl.forEach(f => f.out = 1); const c = toRGB(m), P = [[-78, -96, .86, .2], [34, -132, .98, .9], [140, -112, .84, 1.7], [-152, -28, .66, 2.4], [208, -34, .62, .5], [90, 120, .6, 1.2], [-20, 128, .52, 2]]; this.fl = [...this.fl.filter(f => f.s.x > .02), ...P.slice(0, n).map(([x, y, s, r], i) => { const f = { dx: x, dy: y, s0: s, r, c: this.tint(c), s: sp(0), wait: i * .07, sw: sp(0), i }; this.seat(f); return f; })]; fx('bbloom', { v: .6 }); [0, 2, 4, 5].forEach((k, i) => note('harp', DO[k + 3], { t: i * .06, v: .4 })); }
  seat(f) { f.x = this.c.x + f.dx * this.c.s; f.y = this.c.y + f.dy * this.c.s; }
  /** 灰色で描いた花を、絵の具の色に染める。体と同じ計算なので、同じ色に見える */
  tint(c, n = 'cam/fl') { const id = n + c.map(v => Math.round(v * 60)).join() + V.k; let o = FL.get(id); if (o) return o; const im = mip(n, this.sc); o = canvas(im.width, im.height); const q = o.getContext('2d', { willReadFrequently: true }); q.drawImage(im, 0, 0); const d = q.getImageData(0, 0, o.width, o.height), a = d.data; let S = 0, M = 1; for (let i = 0; i < a.length; i += 64) if (a[i + 3] > 250) { S += a[i]; M++; } const base = S / M / .985; for (let i = 0; i < a.length; i += 4) { if (!a[i + 3]) continue; const l = a[i] / base, w = clamp((l - 1.03) * 1.4, 0, .32); for (let j = 0; j < 3; j++) { const v = c[j] * lerp(l, 1, Math.max(0, .12 * (1 - l))) + .045 * l * (1 - c[j]) * .7; a[i + j] = 255 * (v + (1 - v) * w); } } q.putImageData(d, 0, 0); FL.set(id, o); return o; }
  * feast() {
    this.phase = 'feast'; this.ate = []; const L = ['red', 'yellow', 'blue', ...(Math.random() < .6 ? ['white'] : ['black'])]; if (this.round && this.round % 3 === 2) L[Math.floor(rnd(4))] = 'star'; this.grow(shuffle(L)); this.idle.touch(); const n = 3 + Math.floor(rnd(3));
    yield () => this.ate.length >= n || (this.ate.length && this.idle.t > 7); this.lock = 1; this.q = []; yield () => !this.tg; yield .9; yield* this.hide(this.c.m); this.lock = 0;
  }
  /** 小鳥が来る。同じ色の花がさくと、カメレオンは見えなくなる */
  * hide(m) {
    this.phase = 'hide'; const b = this.b, c = this.c; c.turn(); if (!b.on) { b.on = true; b.x = W + 60; b.y = c.y - 230 * this.sc; b.fly = 1; b.dir = -1; } fx('btweet', { v: .6 }); note('flute', 76, { v: .3, dur: .2 }); note('flute', 79, { v: .3, t: .16, dur: .3 }); this.flyTo(W - 58, c.y - 210 * this.sc, .8); c.look = b; c.nod.v = -2; yield .7; if (this.lv.n === 1) { this.bloom(m, 7); if (c.kind) c.pour(c.m, c.m); } yield .35; c.shut = 1; c.sq.v = -2; c.cw = 1.25; tell('dokokana'); b.look = { x: 60, y: c.y }; yield .5;
    for (const [x, y, d] of [[c.x - 70, c.y - 150 * this.sc, -1], [c.x + 100, c.y - 170 * this.sc, 1]]) { this.flyTo(x, y, .7); yield .75; b.dir = d; b.tilt = .4 * d; b.look = { x: x + d * 200, y: y + 120 }; yield .4; b.dir = -d; b.tilt = -.3 * d; b.look = { x: x - d * 200, y: y + 100 }; note('mbox', pick(DO.slice(4, 8)), { v: .3 }); yield .45; }
    tell('inai_na'); b.tilt = 0; this.flyTo(...this.headTop(), .55); yield .6; b.fly = 0; b.sq.v = -5; b.ride = 1; fx('bstick', { v: .5 }); note('mari', 67, { v: .5 }); c.nod.v = 3; c.sq.v = -1.6; b.dir = -1; yield .55; c.shut = 0; c.look = b; c.cw = 1; note('mari', 72, { v: .5 }); yield .55; b.dir = 1; b.look = { x: c.x, y: c.y }; b.tilt = .3; yield .5; b.look = { x: c.eye?.[0] || c.x, y: c.eye?.[1] || c.y }; b.sq.v = 4; fx('btweet', { v: .5, rate: 1.1 }); this.fx.confetti(c.x + 90, c.y - 90, 16, .8); [4, 6, 7, 9].forEach((i, j) => note('mbox', DO[i], { t: j * .08, v: .5 })); c.nod.v = -3; c.sq.v = 2; yield 1.0;
    b.ride = 0; b.fly = 1; b.tilt = 0; fx('bflap', { v: .5 }); b.dir = 1; this.flyTo(W + 90, c.y - 330 * this.sc, .9); c.look = b; yield .8; b.on = false; this.fl.forEach(f => f.out = 1); c.look = { x: 300, y: this.fy }; this.fr = []; yield .4;
  }
  headTop() { const [x, y] = this.c.top; return [x + 14 * this.c.s, y + 12 * this.c.s]; }
  flyTo(x, y, d) { const b = this.b, a = [b.x, b.y]; b.fly = 1; fx('bflap', { v: .35 }); this.co.run(tween(d, q => { b.x = lerp(a[0], x, q); b.y = lerp(a[1], y, q) - Math.sin(q * Math.PI) * 22; }, ease.sine)); }
  /** 花と同じ色を作る */
  * match() {
    const n = this.lv.n, L = MIX.filter(m => (n === 2 ? m.n === 2 : n === 3 ? m.n <= 3 && m.n > 1 : m.n >= (this.lv.q ? 4 : 3)) && m !== this.last), m = this.goal = this.last = pick(L); this.phase = 'mix'; this.ate = []; this.drops = []; this.hint = null; this.plateS.x = 0; this.miss = 0; if (this.c.m[3] < 1) yield* this.sneeze(); this.bloom(m.m, 6); this.grow(n === 2 ? shuffle(['red', 'yellow', 'blue']) : KEY); const b = this.b; b.on = true; b.x = W + 60; b.y = this.c.y - 260 * this.sc; this.perch(); this.idle.touch(); yield .8; this.watch();
    for (this.seen = 0; ;) {
      yield () => this.ate.length > this.seen; const one = !this.seen, k = this.seen = this.ate.length, d = far(this.c.m, m.m); this.watch(); if (n === 2 && !this.miss && one && k === 1 && m.l.includes(this.ate[0]) && (this.asks = (this.asks || 0) + 1) % 2) this.co.run(this.ask()); if (d < (n === 4 ? 7 : 12)) { this.lock = 1; this.q = []; yield () => !this.tg && this.c.f == null; if (m.v) tell(m.v); this.lv.win(this.miss === 0); note('bell', 79, { v: .4 }); yield .5; yield* this.hide(m.m); this.fr = []; this.lock = 0; return; }
      const max = n === 2 ? 3 : 6, bad = this.ate.filter(q => !m.l.includes(q)).length; if (k >= max || bad) { this.lock = 1; this.q = []; yield () => !this.tg && this.c.f == null; this.miss++; if (this.miss === 1) this.lv.miss(); yield* this.found(); this.lock = 0; this.ate = []; this.seen = 0; this.drops = []; this.watch(); if (this.miss >= 2) this.hint = m.l; }
    }
  }
  /** あと何色が要るか。入れすぎても、同じ割合のまま2倍、3倍にすれば合う。もう合わせられない時は空。すでに食べた色を先にならべる */
  need() { const G = this.goal.l, A = this.ate; for (let m = 1; G.length * m <= 6; m++) { const L = [...Array(m)].flatMap(() => G); if (A.every(k => { const i = L.indexOf(k); return i >= 0 && L.splice(i, 1); })) return L.sort((a, b) => A.includes(b) - A.includes(a)); } return []; }
  /** 手が出るまでの秒。はじめの回は早く。考えている子には待つ。まちがえたあとは、少し早く */
  get pause() { const n = this.lv.n; return this.hint || (n < 3 || !this.round) && !this.miss && !this.ate.length ? 1.6 : n < 3 ? 2.6 : this.miss ? 3.5 : n === 4 ? 7 : 5; }
  /** 葉っぱのお皿にさわると、くしゃみで色をぜんぶ出して、やり直せる */
  * wash() { this.lock = 1; this.q = []; fx('pop', { v: .5 }); this.drops.forEach(d => { d.s.v = 7; }); yield () => !this.tg && this.c.f == null; yield* this.sneeze(); this.ate = []; this.seen = 0; this.watch(); this.lock = 0; this.idle.touch(); }
  /** 1つ目の色のあと、2つ目を食べる前に「何色になるかな」。2回に1回だけ */
  * ask() { yield .5; yield () => !talkLeft(); yield .25; if (this.phase !== 'mix' || this.ate.length !== 1 || this.tg || this.lock) return; say('nani_iro'); const b = this.b; b.tilt = .42; b.sq.v = 3; b.look = this.c; note('flute', 76, { v: .25, dur: .16 }); note('flute', 81, { v: .25, t: .18, dur: .3 }); yield 1.3; b.tilt = 0; }
  perch() { const b = this.b; this.twOn = 1; this.flyTo(W - 58, this.c.y - 112 * this.sc, .7); this.co.run((function* () { yield .72; b.fly = 0; b.sq.v = -4; b.dir = -1; this.twR.v = 1.5; }).call(this)); }
  /** 小鳥の目。色が近いほど、きょろきょろする */
  watch() { const d = far(this.c.m, this.goal.m); this.near = clamp(1 - d / 60); }
  * found() { const b = this.b, c = this.c; c.turn(); tell('miitsuketa'); fx('btweet', { v: .6 }); this.flyTo(c.x + 150 * c.s, c.y - 96 * c.s, .5); yield .55; b.fly = 0; b.dir = -1; for (let i = 0; i < 2; i++) { b.hd.v = 9; c.nod.v = -2.4; c.sq.v = 1.4; note('mari', 76 + i * 3, { v: .4 }); yield .22; } yield .3; yield* this.sneeze(); b.sq.v = 5; this.perch(); }
  * sneeze() { const c = this.c, t0 = this.t; c.turn(); yield () => talkLeft() < .06 || this.t - t0 > 1.6; c.want = .5; c.nod.v = -4; fx('bsneeze', { v: .7 }); say('hakkushon'); yield .42; c.want = 1.1; this.drops.forEach(d => { for (let i = 0; i < 4; i++) this.spray(d.x, V.h - V.bot * .5 - 70, toRGB(PURE[d.k])); }); this.drops = []; c.nod.v = 9; c.sq.v = -4; c.lean.v = 5; const [x, y] = c.mouth, C = toRGB(c.m); for (let i = 0; i < 16; i++) this.spray(x, y, C); c.clear(); c.kind && (c.p1 = 0); yield .3; c.want = 0; yield .8; }
  spray(x, y, C) { const a = rnd(-.7, .5), v = rnd(180, 430), s = rnd(.05, .16); this.fx.add({ k: 'f', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(.5, .9), step: (p, dt) => { p.vy += 620 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }, draw: (g, p, q) => blob(g, C, p.x, p.y, s * (1 - q * .4), a) }); }
  /** まぜる前に、できる色を当てる */
  * guess() {
    const L = MIX.filter(m => m.n <= 3 && m !== this.last), m = this.goal = this.last = pick(L); this.phase = 'guess'; if (this.c.m[3] < 1) yield* this.sneeze(); this.ate = []; this.grow(shuffle([...m.l])); const O = shuffle([m, ...shuffle(MIX.filter(q => q.n <= 3 && far(q.m, m.m) > 26)).slice(0, 2)]); this.b.on = true; this.b.x = W + 60; this.b.y = this.c.y - 260 * this.sc; this.perch(); yield .6;
    tell('nani_iro'); this.bub = O.map((o, i) => ({ o, c: this.tint(toRGB(o.m)), i, s: sp(0), wait: i * .1, x: W / 2 + (i - 1) * 124, y: V.h - V.bot * .5 - 78 })); this.pickd = null; this.idle.touch(); yield () => this.pickd; const b = this.b, P = this.pickd; this.flyTo(P.x + 4, P.y - 40, .5); yield .55; b.fly = 0; b.sq.v = -4; P.s.v = -3; b.dir = -1; b.look = this.c;
    for (const f of this.fr) { this.lick(f.x, f.y, f); yield () => !this.tg; yield .9; } yield () => this.c.f == null; const ok = P.o === m; if (m.v) tell(m.v); this.bub.forEach(q => { if (q.o === m) { q.win = 1; q.s.v = 5; } }); yield .4;
    if (ok) { this.lv.win(true); b.sq.v = 5; this.fx.confetti(P.x, P.y - 20, 18, .8); [4, 6, 7, 9].forEach((i, j) => note('mbox', DO[i], { t: j * .08, v: .6 })); } else { this.lv.miss(); b.tilt = .45; note('mari', 60, { v: .4 }); note('mari', 64, { v: .4, t: .18 }); } yield 1.6; b.tilt = 0; this.bub.forEach(q => q.out = 1); this.bloom(m.m, 7); yield* this.hide(m.m); this.bub = null;
  }

  // ---------------------------------------------------------------- 舌
  lick(x, y, f, cho) { if (this.tg) { if (this.q.length < 3) this.q.push([x, y, f]); return; } if (!f && !cho && this.phase !== 'guess') f = this.bud(x, y); if (f) { f.held = 1; x = f.hx; y = f.hy; } const c = this.c, w = c.turn(x, y); this.tg = { x, y, f, cho, t: -w, p: 0, L: 0 }; c.want = 1; c.look = { x, y }; if (!w) c.aim.x = lerp(c.aim.x, c.at0, .7); c.nod.v += clamp((y - c.y) / 120, -1.6, 1.2) - .6; c.lean.v += 1.4; fx('blick', { v: .7, rate: rnd(.95, 1.08) }); note('mari', DO[Math.floor(clamp(1 - (y - V.top) / 500) * 7) + 2], { v: .6 }); }
  /** これから出てくる実。同じ所を続けてさわった時も、空ぶりにしない。★2・3は、同じ色を2つ食べると失敗になるので、出てからだけ */
  bud(x, y) { const n = this.lv.n; let F = null, d = n === 1 ? 130 : 76; for (const q of this.fr) { const e = Math.hypot(q.hx - x, q.hy - y); if (!q.held && e < d && (n % 3 === 1 || q.s.x > .02)) { d = e; F = q; } } return F; }
  /** 舌の先が、さわった所にとどいた */
  hit(T) { const { f, x, y } = T; if (f) f.wait = 0; if (f && this.lv.n === 1 && !talkLeft() && Math.random() < .35) say('paku'); if (T.cho) { fx('bstick', { v: .5 }); this.dust(T.cho); return; } if (f && f.k) { fx('bstick', { v: .7 }); note('mari', DO[3 + this.ate.length % 8], { v: .7 }); this.fx.ring(x, y, 40); f.on = T; } else { this.fx.ring(x, y, 34); fx('bstick', { v: .45 }); const b = this.b; if (b.on && Math.hypot(b.x - x, b.y - 30 - y) < 60) { b.sq.v = 7; b.hd.v = 8; fx('btweet', { v: .5, rate: 1.15 }); this.fx.confetti(x, y, 5, .4); } this.fl.forEach(q => { const d = Math.hypot(q.x - x, q.y - y); if (d < 120) q.sw.v += (q.x > x ? 3 : -3); }); } }
  eat(T) { const f = T.f, c = this.c; c.want = 0; if (!this.q.length) this.co.run((function* () { yield .22; if (!this.tg) c.at0 = 0; }).call(this)); if (!f) return; const k = f.k; this.fr = this.fr.filter(q => q !== f); fx('bgulp', { v: .7 }); c.gulp(); c.sq.v = 1.6; c.nod.v = 2.2; this.eatN = (this.eatN || 0) + 1; if (this.phase !== 'guess' || this.ate.length === 0) k === 'star' ? tell('ooatari') : hear('c_' + k); this.ate.push(k); this.told = 0; fx('bflow', { v: .5 }); [0, 2, 4, 6].forEach((i, j) => note('harp', DO[i + this.ate.length % 5], { t: .1 + j * .12, v: .35 }));
    if (this.lv.n === 1) { if (k === 'star') { const to = add(pick([['red'], ['blue'], ['red', 'blue'], ['blue', 'yellow']])); c.pour(PURE.yellow, to, 'stars', [1, .95, .6]); this.fx.confetti(c.x, c.y - 60, 24, 1); fx('sparkle'); } else { const same = far(c.m, PURE[k]) < 25, odd = same || Math.random() < .42, pc = !same ? toRGB(c.m) : k === 'white' ? toRGB(PURE[pick(['red', 'blue', 'yellow'])]) : [1, 1, .97]; c.pour(PURE[k], [...PURE[k]], odd ? pick(['stripe', ...Object.keys(PAT)].filter(p => p !== c.pn)) : null, pc); if (odd) this.fx.confetti(c.x, c.y - 80, 8, .6); } }
    else { c.pour(PURE[k], add(this.ate)); if (this.phase === 'mix') { const d = { k, s: sp(0), x: W / 2, z: 60, r: rnd(9) }; this.drops.push(d); this.co.run(tween(.32, q => { d.z = 60 * (1 - q) * (1 - q); }, ease.lin)); d.s.x = .5; } }
    if (this.phase !== 'guess') { const have = this.fr.map(q => q.k), rest = KEY.filter(q => q !== k && !have.includes(q)), g = { k: this.lv.n === 1 ? pick(rest.length ? rest : KEY) : k, i: f.i, n: f.n, s: sp(0), sw: sp(0), w: rnd(9), wait: .5 }; this.place(g); this.fr.push(g); }
  }
  down(f) {
    this.idle.touch(); const { x, y } = f; if (this.phase === 'guess' && this.bub && !this.pickd) { const b = this.bub.find(b => Math.hypot(b.x - x, b.y - y) < 60); if (b) { this.pickd = b; fx('bstick'); note('mbox', DO[5 + b.i], { v: .7 }); this.fx.ring(b.x, b.y, 60); return; } }
    if (this.phase === 'hide' || this.lock || this.phase === 'guess' && this.pickd) { this.fx.ring(x, y, 30); note('mbox', pick(DO.slice(3, 8)), { v: .3 }); return; }
    if (this.phase === 'mix' && this.lv.n > 2 && this.ate.length && Math.hypot((x - W / 2) / 160, (y - V.h + V.bot * .5 + 62) / 36) < 1) { this.co.run(this.wash()); return; }
    const c = this.c; if (Math.hypot(x - c.x - 20, y - c.y) < 110 * c.s) { c.sq.v += 3; c.nod.v += rnd(-4, 4); c.curl.v -= 6; fx('pop', { v: .5 }); note('mari', pick(DO.slice(2, 7)), { v: .6 }); this.fx.ring(x, y, 40); c.look = { x, y }; return; }
    let F = null, d = this.lv.n === 1 ? 130 : 76; for (const q of this.fr) { const e = Math.hypot(q.hx - x, q.hy - y); if (e < d) { d = e; F = q; } } const B = this.cho; if (B && !B.to && !B.sit && !B.off && Math.hypot(B.x - x, B.y - y) < 72) { this.lick(B.x, B.y, null, B); return; } const gone = F && (F.held || F.wait > 0); if (gone && this.lv.n % 3 !== 1) { F.sw.v += x > F.hx ? -2 : 2; this.fx.ring(x, y, 30); note('mbox', pick(DO.slice(3, 8)), { v: .3 }); return; } this.lick(F ? F.hx : x, F ? F.hy : y, gone || this.phase === 'guess' ? null : F);
  }
  move() { } up() { }
  /** ときどき、ちょうちょが横切る。舌でさわると、羽の粉で体にもようがつく */
  flutter(dt) {
    let b = this.cho; if (!b) { if (this.lv.n === 1 && this.phase === 'feast' && this.ate.length && (this.choT -= dt) < 0) { const d = Math.random() < .5 ? 1 : -1, k = pick([[.95, .52, .62], [.98, .78, .25], [.55, .80, .95], [.72, .55, .92]]); this.cho = { x: d > 0 ? -40 : W + 40, y: this.c.y - 150 * this.sc, d, t: 0, c: this.tint(k, 'cam/cho_w'), k }; this.choT = rnd(12, 20); } return; }
    b.t += dt; if (b.sit) { [b.x, b.y] = this.c.P0(64, -34, 1); if (b.t > b.sit) { b.sit = 0; b.off = 1; } return; } if (b.off) { b.x += b.d * 60 * dt; b.y -= 190 * dt; if (b.y < -60) this.cho = null; return; } if (b.to) { const q = clamp(b.t / .7), [x, y] = this.c.P0(64, -34, 1); b.x = lerp(b.to[0], x, ease.io(q)); b.y = lerp(b.to[1], y, ease.io(q)) - Math.sin(q * Math.PI) * 40; if (q >= 1) { b.sit = 2; b.t = 0; b.to = null; this.c.sq.v = 1; note('bell', 84, { v: .3 }); } return; } b.x += b.d * 62 * dt; b.y += Math.sin(b.t * 2.6) * 46 * dt; if (b.x < -60 || b.x > W + 60) this.cho = null;
  }
  dust(b) { const c = this.c, C = b.k; for (let i = 0; i < 22; i++) { const x = b.x + rnd(-14, 14), y = b.y + rnd(-12, 12), X = c.x + rnd(-100, 130) * c.s, Y = c.y + rnd(-60, 40) * c.s, d = rnd(.4, .8); this.fx.add({ k: 'f', x, y, life: d, step: () => { }, draw: (g, p, q) => { g.fillStyle = `rgba(${C.map(v => Math.round(v * 255))},${(1 - q * .6).toFixed(2)})`; g.beginPath(); g.arc(lerp(x, X, q), lerp(y, Y, q) - Math.sin(q * Math.PI) * 50, 2.8, 0, TAU); g.fill(); } }); } this.co.run((function* () { yield .3; if (this.phase === 'feast') c.pour(c.m, c.m, pick(Object.keys(PAT)), C); }).call(this)); fx('sparkle', { v: .4 }); b.to = [b.x, b.y]; b.t = 0; [7, 9, 10, 12].forEach((i, j) => note('bell', DO[i], { t: j * .07, v: .3 })); }

  update(dt) {
    this.t += dt; this.palm.update(dt); this.song.update(); this.co.update(dt); this.fx.update(dt); this.idle.update(dt); this.c.update(dt); this.b.update(dt); this.flutter(dt); spring(this.plateS, this.phase === 'mix' ? 1 : 0, 2.4, .6, dt); if (this.phase === 'hide' || this.lv.n === 1) this.twOn = 0; spring(this.tw, this.twOn ? 1 : 0, 2, .8, dt); spring(this.twR, 0, 2.2, .22, dt); for (const d of this.drops) spring(d.s, 1, 3.4, .35, dt); if (this.b.ride) [this.b.x, this.b.y] = this.headTop();
    for (const f of this.fr) { if (f.wait > 0) { f.wait -= dt; continue; } spring(f.s, 1, 2.6, .45, dt); spring(f.sw, wob(this.t * .6, f.w) * .07, 1.1, .16, dt); if (!f.on) { f.x = f.hx + Math.sin(f.sw.x) * 150; f.y = f.hy; } }
    for (const f of this.fl) { if (f.wait > 0) { f.wait -= dt; continue; } spring(f.s, f.out ? 0 : 1, f.out ? 2 : 2.1, f.out ? 1 : .5, dt); spring(f.sw, wob(this.t * .5, f.i) * .05, 1.2, .2, dt); } this.fl = this.fl.filter(f => !(f.out && f.s.x < .02));
    for (const b of this.bub || []) { if (b.wait > 0) { b.wait -= dt; continue; } spring(b.s, b.out ? 0 : b.win ? 1.2 : this.pickd && this.pickd !== b ? .8 : 1, 2.4, .4, dt); }
    this.nd = this.phase === 'mix' ? this.need() : []; if (this.lv.n > 2 && this.ate.length && !this.told && !this.lock && this.nd.length && this.idle.t > (this.miss ? this.pause : 14)) { this.told = 1; if (this.ate.includes(this.nd[0])) tell('motto_' + this.nd[0]); }
    const T = this.tg; this.c.licks = T && (T.p || T.t > 0); this.stay = T ? 0 : (this.stay || 0) + dt; if (this.stay > 1.6 && this.c.fa < 0) this.c.turn(); if (T) { const c = this.c, [mx, my] = c.mouth; T.t += dt; if (!T.p && T.f) { T.x = T.f.x; T.y = T.f.y; } const out = .085 + Math.hypot(T.x - mx, T.y - my) / 5200; if (!T.p) { T.L = ease.out(clamp(T.t / out)); if (T.t >= out) { T.p = 1; T.t = 0; this.hit(T); } } else if (T.p === 1) { T.L = 1 + Math.sin(T.t * 40) * .02; if (T.t > .07) { T.p = 2; T.t = 0; } } else { T.L = 1 - ease.io(clamp(T.t / .20)); T.i = clamp((T.t - .165) / .07); if (T.t > .235) { this.tg = null; this.eat(T); const n = this.q.shift(); if (n) { const [x, y, f] = n; if (!f || this.fr.includes(f)) this.lick(x, y, f); else if (this.lv.n % 3 === 1) this.lick(x, y); } } } T.tx = lerp(mx, T.x, T.L); T.ty = lerp(my, T.y, T.L); if (T.i) { const a = c.gape(.46, .40); T.tx = lerp(mx, a[0], T.i); T.ty = lerp(my, a[1], T.i); } if (T.f?.on) { T.f.x = T.tx; T.f.y = T.ty; T.f.z2 = clamp(T.L * 1.3 + .5) * (1 - (T.i || 0) * .5); } }
    else if (this.phase !== 'hide' && this.idle.t > 2) this.c.look = this.b.on && Math.sin(this.t * .7) > .3 ? this.b : { x: 300 + Math.sin(this.t * .5) * 120, y: this.fy };
    if (this.phase === 'mix' && this.b.on && !this.b.fly) { const n = this.near || 0, w = Math.sin(this.t * lerp(1, 4, n)) * n; this.b.look = { x: lerp(this.c.x + 60, this.b.x + w * 300, clamp(n * 1.3)), y: this.c.y - n * 60 }; this.b.dir = w > .45 ? 1 : -1; this.b.tilt = w * .4; }
  }
  draw(g) {
    bg(g, 'cam/bg'); const c = this.c, k = this.sc;
    for (const f of this.fl) if (f.c && f.s.x > .02) { const R = rect('cam/fl'), s = f.s0 * f.s.x * k; g.save(); g.translate(f.x, f.y); g.rotate(f.r + f.sw.x + (1 - Math.min(1, f.s.x)) * 1.2); g.scale(s, s); g.drawImage(f.c, R[0], R[1], R[2], R[3]); g.restore(); spr(g, 'cam/flc', f.x, f.y, s, f.r); }
    for (const f of this.fr) if (!f.on) this.vine(g, f);
    c.draw(g, this.R); for (const f of this.fr) if (!f.on && !(f.wait > 0)) this.fruit(g, f);
    if (this.bub) for (const b of this.bub) { if (b.s.x < .02) continue; g.save(); g.translate(b.x, b.y); g.scale(b.s.x, b.s.x); spr(g, 'cam/pad', 0, 44, .84); { const R = rect('cam/fl'); g.save(); g.rotate(b.i * .4 + Math.sin(this.t * 1.4 + b.i) * .05); g.scale(.54, .54); g.drawImage(b.c, ...R); g.restore(); spr(g, 'cam/flc', 0, 0, .62); } g.restore(); if (b.win) glow(g, b.x, b.y, 96, '#FFF0B0', .34 + .16 * Math.sin(this.t * 5)); }
    if (this.phase === 'guess' && !this.pickd && this.fr.length === 2) this.plus(g, W / 2, this.fy + 40 * this.sc, clamp(this.fr[1].s.x)); if (this.phase === 'mix') this.plate(g); if (this.cho) this.butterfly(g);
    if (this.tw.x > .01) { const x = W + 34, y = c.y - 112 * k; g.save(); g.translate(x + (1 - this.tw.x) * 130, y); g.rotate(this.twR.x + Math.sin(this.t * .8) * .008); spr(g, 'cam/twig', -92, 0); g.restore(); }
    this.b.draw(g); this.tongue(g); this.fx.draw(g); this.guide(g);
  }
  /** 紙を切った「たす」 */
  plus(g, x, y, s) { if (s <= 0) return; g.save(); g.translate(x, y); g.scale(s, s); stamp(g, 'came+', -32, -32, 64, 64, q => { q.shadowColor = 'rgba(50,24,40,.42)'; q.shadowBlur = 5 * V.k; q.shadowOffsetX = 2 * V.k; q.shadowOffsetY = 4 * V.k; q.fillStyle = '#FFFBF0'; q.beginPath(); q.roundRect(-6.5, -21, 13, 42, 3.4); q.roundRect(-21, -6.5, 42, 13, 3.4); q.fill(); }); g.restore(); }
  /** 食べた色を、葉っぱのお皿にならべる。2回まちがえたら、いる色がうすく出る */
  plate(g) {
    const y = V.h - V.bot * .5 - 62, L = this.drops, H = this.hint ? this.nd : [], n = Math.max(L.length + H.length, 2), st = Math.min(46, 250 / n), at = i => W / 2 + (i - (n - 1) / 2) * st - 6; spr(g, 'cam/plate', W / 2, y, .92 * Math.min(1, this.plateS.x));
    H.forEach((k, j) => { const i = L.length + j; g.save(); g.globalAlpha = .42 + .2 * Math.sin(this.t * 4 + i); glow(g, at(i), y - 4, 26, '#FFFBE0', 1); g.globalAlpha = .5; blob(g, toRGB(PURE[k]), at(i), y - 4, .62, i); g.restore(); }); L.forEach((d, i) => { d.x = lerp(d.x, at(i), .2); if (d.s.x > .02) blob(g, toRGB(PURE[d.k]), d.x, y - 4 - d.z, .74 * d.s.x, d.r); });
  }
  butterfly(g) { const b = this.cho, f = Math.abs(Math.cos(this.t * (b.sit ? 5 : 17))), a = Math.sin(this.t * 2.2) * .3 + .2, R = rect('cam/cho_w'); g.save(); g.translate(b.x, b.y); g.rotate(a); g.scale(.86, .86); for (const d of [-1, 1]) { g.save(); g.scale(d * lerp(.16, 1, f), 1); g.drawImage(b.c, ...R); g.restore(); } spr(g, 'cam/cho_b', 0, 0, .8); g.restore(); }
  vine(g, f) { const s = clamp(f.s.x); g.save(); g.translate(f.hx, f.hy - 230); g.rotate(-f.sw.x * .6); spr(g, 'cam/vine', 0, 230 - 40 * f.z * s, 1); g.restore(); }
  fruit(g, f) { const h = this.hint && this.nd?.includes(f.k), q = 1 + Math.sin(this.t * 2.2 + f.w) * .02 + (h ? Math.max(0, Math.sin(this.t * 6)) * .12 : 0); if (h) glow(g, f.x, f.y, 70, '#FFF3B8', .5); spr(g, 'cam/f_' + f.k, f.x, f.y, f.z * f.s.x * q, -f.sw.x * 1.4); }
  tongue(g) {
    const T = this.tg; if (!T || !T.p && T.L < .01) return; const c = this.c, k = this.sc, A = c.gape(.46, .38), M = c.mouth, D = [T.tx, T.ty], d = Math.hypot(D[0] - M[0], D[1] - M[1]), u = Math.hypot(M[0] - A[0], M[1] - A[1]) || 1, vx = (M[0] - A[0]) / u, vy = (M[1] - A[1]) / u, r = Math.min(48 * k, d * .34), B = T.i ? D : [M[0] + vx * r, M[1] + vy * r], C = [lerp(B[0], D[0], .42), lerp(B[1], D[1], .42)], nx = -(D[1] - M[1]) / (d || 1), ny = (D[0] - M[0]) / (d || 1), a = T.p === 2 ? Math.sin(T.t * 34) * 14 * T.L : T.p ? 6 : 0;
    const L = []; for (let i = 0; i <= 20; i++) { const q = i / 20, p = 1 - q, w = Math.sin(clamp((q - .22) / .78) * Math.PI) * a * Math.sin(q * 5 + T.t * 30), b = [p * p * p, 3 * p * p * q, 3 * p * q * q, q * q * q]; L.push([0, 1].map(j => b[0] * A[j] + b[1] * B[j] + b[2] * C[j] + b[3] * D[j] + (j ? ny : nx) * w)); }
    const wd = lerp(1.2, .82, clamp(d / 320)) * k, line = (m, n, ox, oy) => { g.beginPath(); for (let i = m; i <= n; i++) g.lineTo(L[i][0] + ox, L[i][1] + oy); g.stroke(); };
    g.save(); g.lineCap = g.lineJoin = 'round'; for (const [w, col, ox, oy] of [[13, 'rgba(70,20,40,.28)', 3, 6], [12.5, '#D9687F', 0, 0], [8.5, '#F08FA0', -.8, -.9], [2.4, 'rgba(255,235,238,.65)', -2, -2.2]]) { g.strokeStyle = col; g.lineWidth = w * wd; line(oy > 1 ? 6 : 0, 20, ox, oy); }
    const G = g.createLinearGradient(A[0], A[1], M[0], M[1]); G.addColorStop(.02, 'rgba(82,14,30,.92)'); G.addColorStop(.85, 'rgba(82,14,30,0)'); g.strokeStyle = G; g.lineWidth = 13.4 * wd; line(0, 8, 0, 0); g.restore();
    const [dx, dy] = [L[20][0] - L[18][0], L[20][1] - L[18][1]];
    if (T.f?.on) spr(g, 'cam/f_' + T.f.k, T.tx, T.ty, T.f.z * T.f.z2, 0); spr(g, 'cam/tip', T.tx, T.ty, 1.1 * this.sc * (1 - (T.i || 0) * .62), Math.atan2(dy, dx));
  }
  guide(g) {
    const t = this.idle.t - this.pause; if (t < 0 || app.moving || this.tg || this.lock || this.phase === 'hide' || !this.fr.length && !this.bub) return; if (this.phase === 'guess') { if (!this.bub || this.pickd) return; const b = this.bub[Math.floor(t / 3) % 3]; return pointer(g, b.x, b.y - 22, t); }
    if (this.phase === 'mix' && !this.nd.length) return pointer(g, W / 2 + 60, V.h - V.bot * .5 - 78, t); const L = this.phase === 'mix' && (this.lv.n < 3 || this.miss) ? [...new Set(this.nd)].map(k => this.fr.find(f => f.k === k)).filter(Boolean) : this.fr, f = L[Math.floor(t / 3) % L.length]; if (f && f.s.x > .8) pointer(g, Math.min(f.x, W - 52), f.y, t);
  }
}
