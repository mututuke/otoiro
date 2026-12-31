// モビールの動き。さおの回転（ヨー）、傾き、糸のゆれ、形の回転を、それぞれ軽い物理で動かす
import { V, load, shelf, mip, rect, canvas, clamp, spring, sp, wob, rnd, TAU } from './stage.js';

const tinted = shelf(14e6), TURN = .68;
/** 影・陰・光のために、形だけを1色で塗った絵を作る */
export function sil(n, color, k, blur = 0) {
  const key = [n, color, k.toFixed(2), blur].join();
  let c = tinted.get(key);
  if (c) return c;
  const im = mip(n, k / V.k); if (!im) return null;
  const R = rect(n), p = blur * 1.6;
  c = canvas((R[2] + p * 2) * k, (R[3] + p * 2) * k); c.p = p;
  const x = c.getContext('2d');
  if (blur) { x.shadowColor = color; x.shadowBlur = blur * k; x.shadowOffsetX = 4000; x.drawImage(im, p * k - 4000, p * k, R[2] * k, R[3] * k); }
  else { x.drawImage(im, 0, 0, c.width, c.height); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height); }
  tinted.set(key, c); return c;
}
export const clearSil = () => tinted.clear();

// さお: [左の長さ, 右の長さ, 糸の長さ, 左の子, 右の子]。子は さお か { sh: 形, d: 糸の長さ }
// 左右の重さがつり合い、さおが TURN まで回っても、形どうしが重ならない組み方（tools/check/mobopt4.mjs でさがした）
export const TREE = [44, 82, 58, [83, 31, 52, { sh: 5, d: 22 }, [74, 44, 148, { sh: 0, d: 22 }, [100, 73, 133, { sh: 2, d: 54 }, { sh: 3, d: 22 }]]], [45, 44, 42, { sh: 4, d: 46 }, { sh: 1, d: 148 }]];
export const SMALL = [77, 81, 40, [50, 39, 34, { sh: 3, d: 20 }, { sh: 2, d: 117 }], [44, 47, 36, { sh: 0, d: 20 }, { sh: 1, d: 99 }]];
export const COLOR = ['bird', 'flower', 'fish', 'cloud', 'star', 'moon', 'leaf', 'sun'].map(n => ['mob/' + n, 'mob/' + n + '_b']);
export const MONO = ['face', 'ring', 'fish', 'check', 'spiral', 'sun', 'dots'].map(n => ['mob/bw_' + n, 'mob/bw_' + n]);

export class Mobile {
  constructor(o = {}) {
    Object.assign(this, { x: 196, y: 40, s: 1, shapes: COLOR, tree: TREE, wall: .2, wind: 1 }, o);
    this.t = rnd(40); this.rods = []; this.items = [];
    this.root = this.make(this.tree, 0);
  }
  make(n, depth) {
    if (Array.isArray(n)) {
      const [L, R, d, a, b] = n, r = { rod: 1, L, R, d, yaw: rnd(-.5, .5), w: 0, roll: sp(), sw: sp(), rest: rnd(-.05, .05), seed: rnd(100), depth };
      this.rods.push(r); r.a = this.make(a, depth + 1); r.b = this.make(b, depth + 1); return r;
    }
    const it = { ...n, spin: rnd(-.3, .3), w: 0, sw: sp(), pop: sp(), seed: rnd(100), glow: 0, i: this.items.length }; this.items.push(it); return it;
  }
  update(dt) {
    this.t += dt; const t = this.t, W_ = this.wind;
    for (const r of this.rods) {
      // 糸のねじれで、正面へもどる。TURN をこえると、もどす力が強くなる
      r.w += (wob(t * .3, r.seed) * .26 * W_ - Math.sin(r.yaw) * .34 - Math.sign(r.yaw) * Math.max(0, Math.abs(r.yaw) - TURN) * 9) * dt - r.w * .42 * dt; r.w = clamp(r.w, -1.6, 1.6);
      r.yaw += r.w * dt;
      spring(r.roll, r.rest + wob(t * .5, r.seed + 9) * .02 * W_, .42, .1, dt); spring(r.sw, wob(t * .4, r.seed + 4) * .012 * W_, .55, .08, dt);
    }
    for (const it of this.items) {
      it.w += (-Math.sin(it.spin - wob(t * .36, it.seed) * .62) * 5.2) * dt - it.w * (Math.abs(it.w) > 3 ? .5 : 1.1) * dt; it.spin += it.w * dt;
      spring(it.sw, wob(t * .6, it.seed) * .03 * W_, .7, .07, dt); spring(it.pop, 0, 2.6, .2, dt); it.glow = Math.max(0, it.glow - dt * 1.6);
    }
    this.place(); if (this.edge) this.inside(dt);
  }
  /** 形が画面の外へ出そうになったら、つながっているさおを、そっと内側へ回す */
  inside(dt) {
    const go = (n, up) => {
      if (n.rod) { go(n.a, [...up, [n, -n.L]]); go(n.b, [...up, [n, n.R]]); return; }
      const R = rect(this.shapes[n.sh % this.shapes.length][0]), [X, , k] = this.p(n.x, n.y, n.z), l = 24 - R[0] * k, m = 24 + (R[0] + R[2]) * k, over = X < l ? l - X : X > 393 - m ? 393 - m - X : 0; if (!over) return;
      for (const [r, arm] of up) r.w += clamp(over * -arm * Math.sin(r.yaw) * .0011, -4, 4) * dt;
    };
    go(this.root, []);
  }
  place() {
    const s = this.s, go = (n, x, y, z, par) => {
      const a = n.sw.x, d = n.d;
      n.hx = x; n.hy = y; n.hz = z;
      const X = x + Math.sin(a) * d, Y = y + Math.cos(a) * d;
      n.x = X; n.y = Y; n.z = z;
      if (n.rod) {
        const c = Math.cos(n.yaw), q = Math.sin(n.yaw), rl = n.roll.x;
        go(n.a, X - n.L * c, Y - rl * n.L, z - n.L * q, n); go(n.b, X + n.R * c, Y + rl * n.R, z + n.R * q, n);
        n.ax = X - n.L * c; n.ay = Y - rl * n.L; n.az = z - n.L * q; n.bx = X + n.R * c; n.by = Y + rl * n.R; n.bz = z + n.R * q;
      }
    };
    go(this.root, 0, 0, 0);
  }
  p(x, y, z) { const k = 1 + z * .00125; return [this.x + x * k * this.s, this.y + (y * (1 + z * .0004)) * this.s, k * this.s]; }
  hit(x, y, r = 62) { let best = null, bd = 1e9; for (const it of this.items) { const [X, Y, k] = this.p(it.x, it.y + 44, it.z), d = Math.hypot(X - x, Y - y); if (d < r * k + 14 && d - it.z * .1 < bd) { bd = d - it.z * .1; best = it; } } return best; }
  poke(it, x, y, v = 1) {
    const [X] = this.p(it.x, it.y, it.z), dir = X >= x ? 1 : -1;
    it.w += dir * 9.5 * v; it.sw.v += dir * 1.5 * v; it.pop.v += 3.4 * v; it.glow = 1;
    const up = (n, tgt) => { if (!n.rod) return n === tgt; for (const s of ['a', 'b']) if (up(n[s], tgt)) { n.w += dir * (s === 'b' ? 1 : -1) * .7 * v; n.roll.v += (s === 'b' ? 1 : -1) * .5 * v; n.sw.v += dir * .16 * v; return true; } return false; };
    up(this.root, it);
  }
  breeze(v) { for (const r of this.rods) { r.w += v * rnd(.2, .8); r.sw.v += v * .1; } for (const it of this.items) { it.sw.v += v * rnd(.3, 1); it.w += v * rnd(1, 4); } }
  draw(g) {
    const s = this.s, els = [];
    for (const r of this.rods) { els.push({ z: r.hz - .1, r, k: 's' }, { z: (r.az + r.bz) / 2, r, k: 'r' }); }
    for (const it of this.items) { els.push({ z: it.hz - .1, r: it, k: 's' }, { z: it.z, r: it, k: 'i' }); }
    els.sort((a, b) => a.z - b.z);
    const K = Math.min(3, s * V.k);
    if (this.wall) for (const e of els) {   // 壁に落ちる影
      const dx = 26 * s, dy = 40 * s, n = e.r;
      g.save(); g.translate(dx, dy);
      if (e.k === 'i') {
        const q = Math.cos(n.spin), nm = this.shapes[n.sh % this.shapes.length][q >= 0 ? 0 : 1], im = sil(nm, '#2b1a35', Math.max(.5, K * .4), 9), R = rect(nm), [X, Y, k] = this.p(n.x, n.y, n.z);
        if (im) { g.globalAlpha *= this.wall; g.translate(X, Y); g.rotate(-n.sw.x * .8); g.scale(k * (Math.sign(q) || 1) * Math.max(.06, Math.abs(q)), k); g.drawImage(im, R[0] - im.p, R[1] - im.p, R[2] + im.p * 2, R[3] + im.p * 2); }
      } else { g.globalAlpha *= this.wall * .5; g.strokeStyle = '#2b1a35'; g.lineCap = 'round'; g.lineWidth = (e.k === 'r' ? 4 : 1.6) * s; this.line(g, e); }
      g.restore();
    }
    for (const e of els) {
      const n = e.r;
      if (e.k === 's') { g.strokeStyle = this.string || 'rgba(96,78,84,.85)'; g.lineWidth = Math.max(.7, 1.05 * s); this.line(g, e); continue; }
      if (e.k === 'r') { g.lineCap = 'round'; g.strokeStyle = this.wire || '#4A3B44'; g.lineWidth = 3.1 * s; this.line(g, e); g.strokeStyle = 'rgba(255,255,255,.34)'; g.lineWidth = .9 * s; g.save(); g.translate(-.4 * s, -.8 * s); this.line(g, e); g.restore(); const [X, Y] = this.p(n.x, n.y, n.z); g.fillStyle = '#F6C445'; g.beginPath(); g.arc(X, Y - 6 * s, 3.4 * s, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.arc(X - 1 * s, Y - 7 * s, 1.2 * s, 0, TAU); g.fill(); continue; }
      this.shape(g, n, K);
    }
  }
  line(g, e) {
    const n = e.r; g.beginPath();
    if (e.k === 's') { const [a, b] = this.p(n.hx, n.hy, n.hz), [c, d] = this.p(n.x, n.y - (n.rod ? 8 : -2), n.z); g.moveTo(a, b); g.lineTo(c, d); }
    else { const [a, b] = this.p(n.ax, n.ay, n.az), [c, d] = this.p(n.bx, n.by, n.bz), [m, q] = this.p(n.x, n.y - 15, n.z); g.moveTo(a, b); g.quadraticCurveTo(m, q, c, d); }
    g.stroke();
  }
  shape(g, n, K) {
    const q = Math.cos(n.spin), S = this.shapes[n.sh % this.shapes.length], nm = S[q >= 0 ? 0 : 1], R = rect(nm), [X, Y, k] = this.p(n.x, n.y, n.z), im = mip(nm, k);
    if (!im) return;
    const w = Math.max(.035, Math.abs(q)), pop = 1 + n.pop.x * .16;
    g.save(); g.translate(X, Y); g.rotate(-n.sw.x * .8); g.scale(k * w * pop, k * pop);
    g.drawImage(im, R[0], R[1], R[2], R[3]);
    // 左上からの光：右を向くほど暗く、左を向くと少し明るい
    const side = Math.sin(n.spin) * (q >= 0 ? 1 : -1), a = side > 0 ? side * .32 : -side * .2;
    if (a > .03) { const t = sil(nm, side > 0 ? '#1d1430' : '#fff6de', Math.max(.5, K * .5)); if (t) { g.globalAlpha *= a; g.drawImage(t, R[0], R[1], R[2], R[3]); g.globalAlpha = 1; } }
    if (n.glow > 0) { const t = sil(nm, '#fff6de', Math.max(.5, K * .5)); g.globalAlpha *= n.glow * .35; g.drawImage(t, R[0], R[1], R[2], R[3]); }
    g.restore();
  }
}
