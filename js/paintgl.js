// 絵の具。赤・青・黄・白・黒の「量」を画面の各点に持ち、本物の絵の具のように混ざって見える色へ直して、厚みに光を当てる
import { canvas } from './stage.js';

export const PURE = { red: [1, 0, 0, 0, 0], yellow: [0, 1, 0, 0, 0], blue: [0, 0, 1, 0, 0], white: [0, 0, 0, 1, 0], black: [0, 0, 0, 0, 1] };
// 混ぜた時の色（赤黄青の立方体の角）
const CUBE = [[.99, .97, .93], [.898, .255, .22], [.975, .775, .2], [.945, .53, .16], [.17, .43, .80], [.50, .30, .66], [.27, .62, .34], [.45, .29, .20]], INKC = [.15, .14, .18];
const mix = (a, b, t) => a + (b - a) * t;
/** 絵の具の割合 → 画面の色（0〜1）。シェーダーと同じ式 */
export function toRGB([r, y, b, w, k]) {
  const p = r + y + b, m = Math.max(r, y, b, 1e-5), R = r / m, Y = y / m, B = b / m, o = [0, 0, 0];
  for (let i = 0; i < 3; i++) { const c = n => CUBE[n][i]; o[i] = mix(mix(mix(c(0), c(1), R), mix(c(2), c(3), R), Y), mix(mix(c(4), c(5), R), mix(c(6), c(7), R), Y), B); const tw = p + w > 1e-5 ? w / (p + w) : 0; o[i] = mix(o[i], CUBE[0][i], tw); o[i] = mix(o[i], INKC[i], Math.min(1, Math.pow(Math.max(0, k), .62))); }
  return o;
}
/** 色にいちばん近い混ぜ方をさがす（いろあつめの色を、絵の具にする） */
export function fromRGB(rgb) {
  let best = null, bd = 9; const S = 6; for (let r = 0; r <= S; r++) for (let y = 0; y <= S - r; y++) for (let b = 0; b <= S - r - y; b++) for (let w = 0; w <= S - r - y - b; w++) { const k = S - r - y - b - w; if (k > 4) continue; const c = [r, y, b, w, k].map(v => v / S), q = toRGB(c), d = (q[0] - rgb[0]) ** 2 * 1.2 + (q[1] - rgb[1]) ** 2 * 1.4 + (q[2] - rgb[2]) ** 2; if (d < bd) { bd = d; best = c; } } return best;
}

const VS = `#version 300 es
in vec2 q;in vec4 a;in vec4 s;in vec4 c0;in vec4 c1;in vec2 c2;uniform vec2 S;out vec2 u;flat out vec4 sd;flat out vec4 A;flat out vec4 B;flat out vec2 C;
void main(){float t=a.w;vec2 p=q*a.z*1.25;p=mat2(cos(t),sin(t),-sin(t),cos(t))*p+a.xy;u=q*1.25;sd=s;A=c0;B=c1;C=c2;gl_Position=vec4(p/S*2.-1.,0,1);gl_Position.y=-gl_Position.y;}`;
// 筆のあと：進む向きに沿った毛の筋と、ゆらいだ輪郭
const FS = `#version 300 es
precision highp float;in vec2 u;flat in vec4 sd;flat in vec4 A;flat in vec4 B;flat in vec2 C;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
float h(float n){return fract(sin(n*127.1)*43758.5453);}float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h(i),h(i+1.),f);}
void main(){float br=n1(u.y*7.+sd.x)*.5+n1(u.y*17.+9.-sd.x*.6)*.32+n1(u.y*39.+4.)*.18;float ang=atan(u.y,u.x);float e=1.-.10*n1(ang*2.3+3.)-.06*n1(ang*6.);float d=length(u)/e;float a=smoothstep(1.,.80,d)*sd.y;a*=mix(1.,.5+.9*br,sd.w);a=clamp(a,0.,1.);if(a<.003)discard;
float m=clamp((br-.44)*2.6,0.,1.)*sd.z;vec4 a0=vec4(A);vec4 pure=vec4(B);vec3 ryb=mix(a0.rgb,pure.rgb,m);vec2 wk=mix(vec2(a0.a,C.x),vec2(pure.a,C.y),m);
o0=vec4(ryb*a,a);o1=vec4(wk*a,mix(.62,.16+.84*br,min(1.,sd.w*1.3))*a,a);}`;
const VD = `#version 300 es
in vec2 q;out vec2 v;void main(){v=q*.5+.5;gl_Position=vec4(q,0,1);}`;
const cube = `const vec3 K0=vec3(${CUBE[0]}),K1=vec3(${CUBE[1]}),K2=vec3(${CUBE[2]}),K3=vec3(${CUBE[3]}),K4=vec3(${CUBE[4]}),K5=vec3(${CUBE[5]}),K6=vec3(${CUBE[6]}),K7=vec3(${CUBE[7]}),KK=vec3(${INKC});`.replace(/([(,])(\d)([,)])/g, '$1$2.$3');
const FD = `#version 300 es
precision highp float;in vec2 v;uniform highp sampler2D T0,T1;uniform vec2 px;out vec4 o;${cube}
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float H(vec2 p){vec4 t=texture(T1,p);return t.b*1.5+smoothstep(.05,.75,t.a)*.55;}
void main(){vec4 a=texture(T0,v),b=texture(T1,v);float g=ns(v/px*.55)*.5+ns(v/px*.22)*.5;float cov=smoothstep(.10+.16*g,.42+.16*g,a.a);float tot=max(a.r+a.g+a.b+b.r+b.g,1e-4);vec3 c=a.rgb/tot;float w=b.r/tot,k=b.g/tot;float p=c.r+c.g+c.b,m=max(max(c.r,c.g),max(c.b,1e-5));vec3 n=c/m;
vec3 col=mix(mix(mix(K0,K1,n.r),mix(K2,K3,n.r),n.g),mix(mix(K4,K5,n.r),mix(K6,K7,n.r),n.g),n.b);col=mix(col,K0,p+w>1e-4?w/(p+w):0.);col=mix(col,KK,min(1.,pow(max(k,0.),.62)));
vec2 e=px*1.3;float hx=H(v+vec2(e.x,0))-H(v-vec2(e.x,0)),hy=H(v+vec2(0,e.y))-H(v-vec2(0,e.y));vec3 N=normalize(vec3(-hx*1.35,-hy*1.35,1.));N.xy+=(g-.5)*.10;N=normalize(N);vec3 L=normalize(vec3(-.5,.72,.95));float df=mix(1.,clamp(dot(N,L)/L.z,.5,1.5),.6);col*=pow(vec3(df),df<1.?vec3(.62,1.02,1.18):vec3(1.));
float sp=pow(max(dot(N,normalize(L+vec3(0,0,1.))),0.),60.);col+=sp*.26*smoothstep(.35,.9,a.a);col*=.975+.05*g;
float sh=0.;for(int i=1;i<=3;i++){float f=float(i);sh+=smoothstep(.2,.6,texture(T0,v+vec2(-px.x*1.7,px.y*2.5)*f).a);}sh=max(0.,sh/3.-cov)*.30;float al=cov+(1.-cov)*sh;o=vec4(col*cov+vec3(.12,.05,.12)*sh*(1.-cov),al);}`;

export class Paint {
  /** w,h はデザイン単位。1単位あたり res 画素 */
  constructor(w, h, res = 2) {
    this.w = w; this.h = h; this.cv = canvas(w * res, h * res); this.res = res; const gl = this.gl = this.cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false, depth: false });
    this.cell = 10; this.gw = Math.ceil(w / this.cell); this.gh = Math.ceil(h / this.cell); this.G = new Float32Array(this.gw * this.gh * 6); this.q = []; this.amount = 0; this.dirty = true;
    if (!gl) { this.flat = this.cv.getContext('2d'); return; }
    this.cv.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; }); this.init();
  }
  init(again) {
    const gl = this.gl, sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(o)); return o; }, pr = (v, f, at) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); at.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); return p; };
    const half = gl.getExtension('EXT_color_buffer_half_float'), full = gl.getExtension('EXT_color_buffer_float'), F = half || full; gl.getExtension('EXT_float_blend');
    this.pb = pr(VS, FS, ['q', 'a', 's', 'c0', 'c1', 'c2']); this.pd = pr(VD, FD, ['q']); this.uS = gl.getUniformLocation(this.pb, 'S');
    const mk = fl => { const t = [0, 1].map(() => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, fl ? gl.RGBA16F : gl.RGBA8, this.cv.width, this.cv.height, 0, gl.RGBA, fl ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return x; }); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); t.forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0)); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); return gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE ? { t, f } : null; };
    this.fb = (F && mk(true)) || mk(false); this.quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); this.inst = gl.createBuffer();
    this.va = gl.createVertexArray(); gl.bindVertexArray(this.va); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, this.inst); [4, 4, 4, 4, 2].reduce((o, n, i) => { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, n, gl.FLOAT, false, 72, o); gl.vertexAttribDivisor(i + 1, 1); return o + n * 4; }, 0);
    this.vd = gl.createVertexArray(); gl.bindVertexArray(this.vd); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); if (again) this.wipe(); else this.clear();
  }
  clear() { this.G.fill(0); this.q = []; this.amount = 0; this.dirty = true; if (this.gl) this.wipe(); else this.flat.clearRect(0, 0, this.cv.width, this.cv.height); }
  wipe() { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb.f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
  /** 筆の下にある絵の具 [割合5つ, 濃さ] */
  under(x, y, r) { const { G, gw, gh, cell } = this, s = [0, 0, 0, 0, 0]; let c = 0, n = 0; for (let j = Math.max(0, Math.floor((y - r) / cell)); j <= Math.min(gh - 1, Math.floor((y + r) / cell)); j++) for (let i = Math.max(0, Math.floor((x - r) / cell)); i <= Math.min(gw - 1, Math.floor((x + r) / cell)); i++) { if (Math.hypot((i + .5) * cell - x, (j + .5) * cell - y) > r) continue; const o = (j * gw + i) * 6; for (let k = 0; k < 5; k++) s[k] += G[o + k]; c += G[o + 5]; n++; } const t = s.reduce((a, b) => a + b, 0); return [t > .01 ? s.map(v => v / t) : null, n ? c / n : 0]; }
  /** 筆を1回押す。b = {c: いまの筆の色, pure: もとの色, seed} */
  stamp(b, x, y, r, ang) {
    // ぬれた絵の具の上では、少しずつしか置きかわらない。だから重ねるほど混ざる
    const [u, cov] = this.under(x, y, r * .8), dot = r < 8, flow = dot ? .8 : b.water ? .15 : mix(.42, .1, cov);
    if (!b.water && !dot) { if (u) for (let i = 0; i < 5; i++) b.c[i] = mix(b.c[i], u[i], .075 * cov); for (let i = 0; i < 5; i++) b.c[i] = mix(b.c[i], b.pure[i], .06); b.seed += .012; }
    const { G, gw, gh, cell } = this, c = b.water ? [0, 0, 0, 0, 0] : b.c, wa = b.water ? 1 : 0;
    for (let j = Math.max(0, Math.floor((y - r) / cell)); j <= Math.min(gh - 1, Math.floor((y + r) / cell)); j++) for (let i = Math.max(0, Math.floor((x - r) / cell)); i <= Math.min(gw - 1, Math.floor((x + r) / cell)); i++) { const d = Math.hypot((i + .5) * cell - x, (j + .5) * cell - y) / r; if (d > 1) continue; const a = Math.min(1, (1 - d) * 5) * flow * .85, o = (j * gw + i) * 6, was = G[o + 5]; for (let k = 0; k < 5; k++) G[o + k] = G[o + k] * (1 - a) + c[k] * a; G[o + 5] = was * (1 - a) + (wa ? 0 : a); this.amount += G[o + 5] - was; }
    const R = this.res; if (this.q.at(-1)?.wa !== wa) this.q.push({ wa, d: [] });
    this.q.at(-1).d.push(x * R, y * R, r * R, ang, b.seed, flow, wa || dot ? 0 : .5, wa ? .3 : dot ? 0 : .85, c[0], c[1], c[2], c[3], ...(wa ? c : b.pure).slice(0, 4), c[4], wa ? 0 : b.pure[4]); this.dirty = true;
  }
  render() {
    if (!this.dirty) return this.cv; this.dirty = false; const gl = this.gl;
    if (!gl) { const g = this.flat; for (const { wa, d: D } of this.q) for (let i = 0; i < D.length; i += 18) { const [x, y, r, , , f, , , a, b, c, d] = D.slice(i, i + 12), k = D[i + 16], q = toRGB([a, b, c, d, k]); g.globalCompositeOperation = wa ? 'destination-out' : 'source-over'; g.globalAlpha = f; g.fillStyle = `rgb(${q.map(v => v * 255)})`; g.beginPath(); g.arc(x, y, r * .92, 0, 7); g.fill(); } this.q = []; return this.cv; }
    if (gl.isContextLost()) { this.dirty = true; return this.cv; }
    if (this.lost) { this.lost = false; this.init(true); }
    if (this.q.length) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb.f); gl.viewport(0, 0, this.cv.width, this.cv.height); gl.useProgram(this.pb); gl.uniform2f(this.uS, this.cv.width, this.cv.height); gl.bindVertexArray(this.va); gl.bindBuffer(gl.ARRAY_BUFFER, this.inst); gl.enable(gl.BLEND);
      for (const { wa, d } of this.q) { gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.DYNAMIC_DRAW); if (wa) gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, d.length / 18); } this.q = []; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.cv.width, this.cv.height); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(this.pd); gl.bindVertexArray(this.vd); [0, 1].forEach(i => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, this.fb.t[i]); gl.uniform1i(gl.getUniformLocation(this.pd, 'T' + i), i); }); gl.uniform2f(gl.getUniformLocation(this.pd, 'px'), 1 / this.cv.width, 1 / this.cv.height); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); return this.cv;
  }
  free() { this.gl?.getExtension('WEBGL_lose_context')?.loseContext(); this.cv.width = this.cv.height = 1; }
}
