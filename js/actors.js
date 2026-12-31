// 動物の人形。紙の部品を小さな canvas の上で重ね、部品どうしの影も落とす
import { V, load, shelf, mip, rect, canvas, soften, lerp, clamp, spring, sp, TAU, rnd, wob, names } from './stage.js';

const ORDER = {
  duck: 'tail body feet armL armR head mouth beakL beakU', dog: 'tail body feet armL armR head earL earR mouth', rabbit: 'tail body feet armL armR earL earR head mouth', lizard: 'tail frill body feet armL armR head mouth',
  monkey: 'tail body feet armL armR earL earR head mouth', bear: 'body feet armL armR earL earR head mouth', panda: 'body feet armL armR earL earR head mouth', frog: 'feet body armL armR head mouth',
  cat: 'tail body feet armL armR earL earR head mouth', elephant: 'tail body feet armL armR earL earR head mouth trunk',
};
for (const k in ORDER) ORDER[k] = ORDER[k].split(' ');
// 目の位置 [x, y]、口の上端 y、声の高さの目安
const FACE = {
  duck: [36, -8, 34], dog: [39, -8, 44], rabbit: [41, -6, 40], lizard: [47, -28, 32], monkey: [29, -9, 40], bear: [42, -9, 42], panda: [42, -6, 42], frog: [49, -53, 30], cat: [42, -7, 40], elephant: [40, -6, 52],
};
const PIVOT = { armL: [-50, 106], armR: [50, 106], earL: [-66, -40], earR: [66, -40], tail: [50, 200], frill: [0, 6], trunk: [0, 14], head: [0, 72], legL: [-26, 186], legR: [26, 186] };
const EARP = { rabbit: [34, -62], dog: [64, -58], monkey: [80, 0], elephant: [66, -6], cat: [58, -56] };
export const CAST = Object.keys(ORDER);
export const NAME = { duck: 'あひる', dog: 'いぬ', rabbit: 'うさぎ', lizard: 'えりまきとかげ', monkey: 'おさる', bear: 'くま', panda: 'ぱんだ', frog: 'かえる', cat: 'ねこ', elephant: 'ぞう' };
export const castFiles = who => [...who.flatMap(w => names(`cast/${w}_`)), ...names('cast/face_')];
export const loadCast = who => load(castFiles(who));

const SH = 'rgba(46,24,38,.42)';
const shCache = shelf(5e6);
/** 部品の形をぼかした影。最初の1回だけ作る */
function shadowOf(n, k) {
  const key = n + '@' + k.toFixed(2);
  let c = shCache.get(key);
  if (c) return c;
  const R = rect(n), q = k / 2, pad = 9 * q, im = mip(n, k / V.k);
  if (!im) return null;
  c = canvas(R[2] * q + pad * 2, R[3] * q + pad * 2);
  const x = c.getContext('2d');
  x.shadowColor = SH; x.shadowBlur = 7 * q; x.shadowOffsetX = 4000;
  x.drawImage(im, pad - 4000, pad, R[2] * q, R[3] * q);
  c.pad = 9;
  shCache.set(key, c);
  return c;
}
const X0 = -172, X1 = 172, Y0 = -212, Y1 = 262;

export class Actor {
  constructor(who, o = {}) {
    this.still = 9; this.who = who; this.x = 0; this.y = 0; this.s = 1; this.flip = 1; this.seed = rnd(100); this.t = rnd(10);
    Object.assign(this, { rot: 0, sx: 1, sy: 1, hr: 0, hx: 0, hy: 0, lx: 0, ly: 0, aL: .42, aR: -.42, liftL: 0, liftR: 0, inL: 0, inR: 0, legs: false, kL: 0, kR: 0, uL: 0, uR: 0, eyes: 'open', mouth: null, open: 1, front: false, frill: .74, shade: 1, alpha: 1, blinkT: rnd(1, 4), idle: 1, look: null, jump: 0, lean: 0, ears: 0, hold: 0 }, o);
    this.S = { hr: sp(), hx: sp(), hy: sp(), lx: sp(), ly: sp(), aL: sp(this.aL), aR: sp(this.aR), lL: sp(), lR: sp(), iL: sp(), iR: sp(), sx: sp(1), sy: sp(1), ear: sp(), tail: sp(), trunk: sp(), frill: sp(this.frill), jump: sp(), lean: sp(), rot: sp(), open: sp(0), kL: sp(), kR: sp(), uL: sp(), uR: sp() };
    this.hz = 3.2; this.z = .52;
  }
  /** 腕だけを別の絵にする。体と腕の間に、大きな物をはさむため */
  arms() { this.front = this.apart = true; const a = new Actor(this.who, { only: true, contact: 0 }); a.S = this.S; a.follow = () => { a.x = this.x; a.y = this.y; a.s = this.s; a.br = this.br; a.dirty = true; }; return a; }
  /** ぽよん、とはずませる */
  squash(v = .16) { const { sx, sy } = this.S; sy.v = clamp(sy.v - v * 30, -8, 8); sx.v = clamp(sx.v + v * 22, -6, 6); return this; }
  /** 空中では、とび直さない（連打すると、どこまでも昇ってしまう） */
  hop(v = 1) { const air = this.S.jump.x < -2; if (!air) this.S.jump.v = -260 * v; this.squash(-.07 * v * (air ? .4 : 1)); return this; }
  update(dt) {
    if (this.hold) return;
    this.t += dt;
    const S = this.S, t = this.t, n = this.idle, z = this.z, hz = this.hz;
    const br = Math.sin(t * 2.1 + this.seed);
    this.br = br;
    if (this.look) { const d = Math.hypot(this.look.x - this.x, this.look.y - this.y) || 1; this.tx = clamp((this.look.x - this.x) / Math.max(90, d)); this.tx = clamp((this.look.x - this.x) / 130, -1, 1); this.ty = clamp((this.look.y - this.y) / 160, -1, 1); }
    else { this.tx = this.lx; this.ty = this.ly; }
    spring(S.lx, this.tx, 2.4, .9, dt); spring(S.ly, this.ty, 2.4, .9, dt);
    spring(S.hr, this.hr + wob(t * .8, this.seed) * .035 * n + S.lx.x * .05, hz, z, dt);
    spring(S.hx, this.hx + S.lx.x * 3.5, hz, z, dt); spring(S.hy, this.hy + br * 1.1 * n + S.ly.x * 2.5, hz, z, dt);
    spring(S.aL, this.aL + br * .03 * n, hz, z, dt); spring(S.aR, this.aR - br * .03 * n, hz, z, dt);
    spring(S.lL, this.liftL, hz * 1.2, .7, dt); spring(S.lR, this.liftR, hz * 1.2, .7, dt); spring(S.iL, this.inL, hz * 1.2, .7, dt); spring(S.iR, this.inR, hz * 1.2, .7, dt);
    spring(S.sx, this.sx - br * .006 * n, 3.4, .32, dt); spring(S.sy, this.sy + br * .009 * n, 3.4, .32, dt);
    spring(S.lean, this.lean, 2.6, .5, dt); spring(S.rot, this.rot, 3, .6, dt);
    if (this.legs) for (const q of ['kL', 'kR', 'uL', 'uR']) spring(S[q], this[q], 4, .5, dt);
    // 耳としっぽは、頭と体の動きに遅れてついてくる
    spring(S.ear, this.ears - S.hr.v * .035 - S.jump.v * .0006, 2.8, .22, dt);
    spring(S.tail, Math.sin(t * 2.6 + this.seed) * .06 * n - S.lean.v * .05, 2.4, .3, dt);
    spring(S.trunk, wob(t * .9, this.seed + 3) * .09 * n + S.hr.x * -.6 + (this.trunk || 0), 2, .4, dt);
    spring(S.frill, this.frill, 3.2, .34, dt);
    spring(S.open, this.mouth ? this.open : 0, 9, .8, dt);
    if (S.jump.v || S.jump.x) { S.jump.v += 980 * dt; S.jump.x += S.jump.v * dt; if (S.jump.x > 0) { const hit = S.jump.v; S.jump.x = 0; S.jump.v = 0; if (hit > 60) this.squash(clamp(hit / 2600, 0, .14)); this.onLand?.(); } }
    this.blinkT -= dt;
    if (this.blinkT < 0) this.blinkT = Math.random() < .18 ? .22 : rnd(2.2, 5.5);
    this.blink = this.blinkT < .16 ? Math.sin(clamp(this.blinkT / .16) * Math.PI) : 0;
    this.dirty = true;
  }
  compose(k) {
    // 大きさが動いている間は、作り直さずに伸び縮みさせる。止まったら、ちょうどの細かさで作り直す
    this.still = Math.abs(k - this.lk) < k * .004 ? this.still + 1 : 0; this.lk = k; const q0 = k / this.ck;
    if (this.c && (this.still < 6 ? q0 < 1.25 && q0 > .55 : Math.abs(q0 - 1) < .02)) k = this.ck;
    const w = (X1 - X0) * k, h = (Y1 - Y0) * k;
    if (!this.c || this.ck !== k) { if (this.c) this.c.width = 0; this.c = canvas(w, h); this.ck = k; this.gx = this.c.getContext('2d'); this.gx.imageSmoothingQuality = 'high'; this.dirty = true; }
    if (!this.dirty) return;
    this.dirty = false;
    const c = this.gx, S = this.S, who = this.who, br = this.br || 0;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, this.c.width, this.c.height);
    k = this.ck;
    const lx = S.lx.x, ly = S.ly.x, [ex, ey, my] = FACE[who];
    const base = () => c.setTransform(k, 0, 0, k, -X0 * k, -Y0 * k);
    const headT = (f = 1) => { base(); c.translate(PIVOT.head[0] + S.hx.x * f, PIVOT.head[1] + S.hy.x * f); c.rotate(S.hr.x * f); c.translate(-PIVOT.head[0], -PIVOT.head[1]); };
    const put = (n, shadow = 1, dx = 3.2, dy = 5) => {
      const im = mip(n, k / V.k); if (!im) return;
      const R = rect(n);
      if (shadow) {
        const s = shadowOf(n, k);
        if (s) {
          c.globalCompositeOperation = 'source-atop'; c.globalAlpha = shadow;
          const m = c.getTransform(); c.setTransform(m.a, m.b, m.c, m.d, m.e + dx * k, m.f + dy * k);
          c.drawImage(s, R[0] - s.pad, R[1] - s.pad, R[2] + s.pad * 2, R[3] + s.pad * 2);
          c.setTransform(m); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
        }
      }
      c.drawImage(im, R[0], R[1], R[2], R[3]);
    };
    const about = (px, py, r, sx = 1, sy = 1) => { c.translate(px, py); c.rotate(r); c.scale(sx, sy); c.translate(-px, -py); };
    const arms = () => {
      // 顔をかくす大きな手。0 = 下ろす、1 = 顔の前。横を通って上がる
      if (this.paw > .03) { for (const s of ['L', 'R']) { const [px, py] = PIVOT['arm' + s], d = s === 'L' ? -1 : 1, p = this.paw; base(); about(px, py, d * 2.84 * (1 - p), lerp(.66, 1, p), lerp(.66, 1, p)); put(`cast/${who}paw_${s}`, 1, 5, 9); } return; }
      for (const s of ['L', 'R']) {
        const [px, py] = PIVOT['arm' + s], i = S['i' + s].x, l = S['l' + s].x;
        // 腕を高く上げた時は、肩から出る方の腕も描く。無いと、腕が体から離れて浮いて見える
        if (l > 10) { c.save(); base(); c.beginPath(); c.rect(X0, py - l, X1 - X0, 200); c.clip(); about(px, py, Math.atan2(-i, -l)); put(`cast/${who}_arm${s}`, 1, 3.4, 6); c.restore(); }
        base(); c.translate(i, -l); about(px, py, S['a' + s].x); put(`cast/${who}_arm${s}`, 1, 3.4, 6);
      }
    };
    const mouth = () => {
      const o = clamp(S.open.x), m = this.mouth || this.lastMouth;
      if (this.mouth) this.lastMouth = this.mouth;
      headT();
      c.translate(lx * 4, my + ly * 3);
      if (who === 'duck') { if (o > .06 && m) { c.translate(0, 0); c.scale(.92, clamp(o) * .92); put('cast/face_m' + (m === 'I' ? 'E' : m === 'Laugh' ? 'A' : m), 0); } return; }
      if (o > .08 && m) { c.scale(.6 + .4 * o, o); put('cast/face_m' + m, 0); }
      else if (who === 'frog') put('cast/face_mWide', .5, 1, 2); else if (who !== 'elephant') put('cast/face_mSmile', .5, 1, 2);
    };
    const eyes = () => {
      if (this.noEyes) return;
      const e = this.eyes === 'open' && this.blink > .55 ? 'shut' : this.eyes;
      const n = { open: 'eye', happy: 'eyeHappy', shut: 'eyeShut' }[e] + (who === 'panda' && e !== 'open' ? 'W' : '');
      for (const s of [-1, 1]) {
        headT();
        c.translate(s * ex + lx * 5.5 + (who === 'dog' && s < 0 ? 1 : 0), ey + ly * 4.5);
        c.scale(1 - .1 * Math.max(0, lx * -s), e === 'open' ? 1 - this.blink * .8 : 1);
        put('cast/face_' + n, .55, 1.2, 2);
      }
    };
    // 立っている時の足。体の後ろから出す。k = 外へ開く角度、u = 持ちあげる高さ
    if (this.legs && !this.only) for (const s of ['L', 'R']) { const [px, py] = PIVOT['leg' + s]; base(); c.translate(0, -S['u' + s].x); about(px, py, S['k' + s].x * (s === 'L' ? 1 : -1)); put(`cast/${who}_leg${s}`, 1); }
    if (this.only) arms(); else for (const p of ORDER[who]) {
      if (p === 'armL') { if (!this.front) arms(); continue; }
      if (p === 'armR') continue;
      if (p === 'mouth') { mouth(); eyes(); continue; }
      if (p === 'head') { headT(); put(`cast/${who}_head`, 1, 4.5, 8); continue; }
      if (p === 'beakU') { headT(); c.translate(lx * 5, ly * 3 - clamp(S.open.x) * 3); put(`cast/${who}_beakU`, 1, 2.6, 4); continue; }
      if (p === 'beakL') { headT(); c.translate(lx * 5, ly * 3 + clamp(S.open.x) * (this.mouth === 'U' || this.lastMouth === 'U' ? 8 : 17)); put(`cast/${who}_beakL`, 1, 2.2, 3); continue; }
      if (p === 'trunk') { headT(); c.translate(lx * 6, 16 + ly * 4); about(0, 4, S.trunk.x); put(`cast/${who}_trunk`, 1, 4, 7); continue; }
      if (p === 'earL' || p === 'earR') { const s = p === 'earL' ? -1 : 1, q = EARP[who] || PIVOT.earR; headT(); about(s * q[0], q[1], S.ear.x * (who === 'rabbit' ? 1.5 : 1) * (s > 0 ? 1 : 1) + s * S.ear.v * .012 + s * (this.flap || 0)); put(`cast/${who}_${p}`); continue; }
      if (p === 'frill') { headT(.7); about(0, 6, 0, S.frill.x, S.frill.x); put(`cast/${who}_frill`, 1, 4, 7); continue; }
      if (p === 'tail') { if (this.noTail) continue; base(); about(PIVOT.tail[0], PIVOT.tail[1], S.tail.x); put(`cast/${who}_tail`, 0); continue; }
      if (p === 'feet') { if (this.legs) continue; base(); put(`cast/${who}_feet`, 1); continue; }
      base(); about(0, 220, 0, 1 - br * .004, 1 + br * .008); put(`cast/${who}_${p}${this.legs && who === 'frog' ? 'S' : ''}`, 1);
    }
    if (this.front && !this.apart && !this.only) { if (this.prop) { base(); this.prop(c); } arms(); }   // 手に持つ物は、体と手の間に
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (this.tint) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = this.tint; c.fillRect(0, 0, this.c.width, this.c.height); c.globalCompositeOperation = 'source-over'; }
    if (this.shade) soften(this.c, this.sc ||= canvas((X1 - X0) / 4, (Y1 - Y0) / 4), '#2A1730');   // 地面へ落ちる、ぼけた影
  }
  /** (x, y) は頭の中心。足もとは y + 226*s */
  draw(g) {
    const S = this.S, s = this.s;
    this.compose(Math.min(3.4, Math.max(.4, s * V.k)));
    const F = this.legs ? 245 : 222, X = this.x, Y = this.y + F * s;
    g.save();
    if (this.alpha < 1) g.globalAlpha *= this.alpha;
    if (this.clip) { g.beginPath(); this.clip(g); g.clip(); }
    const place = (dx, dy) => { g.translate(X + dx, Y + dy + S.jump.x * s); g.rotate(S.rot.x); g.transform(1, 0, -S.lean.x, 1, 0, 0); g.scale(s * S.sx.x * this.flip, s * S.sy.x); g.translate(0, -F); };
    if (this.shade) {
      const up = -S.jump.x;
      g.save(); g.globalAlpha *= .30 * this.shade * (1 - clamp(up / 260) * .5); place((9 + up * .10) * s, (12 + up * .14) * s); g.drawImage(this.sc, X0, Y0, X1 - X0, Y1 - Y0); g.restore();
      if (this.contact !== 0) { g.save(); g.translate(X + 5 * s, Y + 5 * s); const r = g.createRadialGradient(0, 0, 0, 0, 0, 72 * s); const a = .34 * this.shade * (1 - clamp(up / 160)); r.addColorStop(0, `rgba(36,18,40,${a})`); r.addColorStop(.6, `rgba(36,18,40,${a * .5})`); r.addColorStop(1, 'rgba(36,18,40,0)'); g.scale(1, .17); g.fillStyle = r; g.fillRect(-80 * s, -80 * s, 160 * s, 160 * s); g.restore(); }
    }
    place(0, 0); g.drawImage(this.c, X0, Y0, X1 - X0, Y1 - Y0);
    g.restore();
  }
  hit(x, y, pad = 0) { const s = this.s; return Math.abs(x - this.x) < 95 * s + pad && y > this.y - 95 * s - pad && y < this.y + 226 * s + pad; }
}
