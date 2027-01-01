// 音。楽器・効果音・声を、使う分だけ読みこんで鳴らす
import { VOICE } from './voices.js';
import { manual, time, clamp } from './stage.js';
import { lsGet, lsSet } from './store.js';

const H = [57, 63, 69, 75, 81], L = [48, 55, 62, 69];
const INST = {
  piano: [45, 50, 53, 57, 60, 64, 67, 71, 74, 77, 81, 84], mbox: [60, 65, 70, 75, 80, 85, 90, 95], mari: [43, 48, 53, 58, 63, 68, 73, 78, 84], bell: [55, 61, 67, 73, 79, 85, 91], harp: [45, 52, 59, 66, 73, 80],
  flute: H, brass: H, horn: L, cello: L, pad: L,
};
const LOOP = new Set(['flute', 'brass', 'horn', 'cello', 'pad']);
// 楽器ごとの聞こえる大きさをそろえる
const GAIN = { piano: .62, mbox: .55, mari: .62, bell: .5, harp: .62, flute: .42, brass: .3, horn: .42, cello: .5, pad: .3 };
const P = 1.5;   // 伸ばす音は 1.5 秒で一周する
/** 遊びの部品から楽器を足す。keys: 録ってある音の番号（snd/<n>_<番号>.mp3）、gain: 聞こえる大きさ、loop: 伸ばす楽器か */
export function addInst(n, keys, gain = .5, loop = false) { INST[n] = keys; GAIN[n] = gain; if (loop) LOOP.add(n); }

const KEY = 'otoiro.sound';
let ctx = null, out, duck, fxBus, voiceBus, side = [], scope, on = lsGet(KEY) !== 'off', vol = 1, talking = null;
const buf = new Map();
const log = window.__snd = [];   // 動作の確認用
let nth = 0;
/** いままでに鳴らした音の数 */
export const played = () => nth;

/** 本体の消音スイッチが入っていても鳴らす。アプリの音を消している間は、ほかのアプリの音楽を止めない */
const kind = () => { try { if (navigator.audioSession) navigator.audioSession.type = on ? 'playback' : 'ambient'; } catch { } };
function boot() {
  if (ctx || manual) return;
  kind(); ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
  const lim = ctx.createDynamicsCompressor();
  lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 14; lim.attack.value = .003; lim.release.value = .18;
  out = ctx.createGain(); out.gain.value = 0;
  lim.connect(out); out.connect(ctx.destination);
  // 声の間だけ、音楽と効果音をゆずらせる。声の言葉が分かる高さ（2kHzのまわり）は、さらに深く下げる
  const lane = (lo, cut) => { const g = ctx.createGain(), q = ctx.createBiquadFilter(); q.type = 'peaking'; q.frequency.value = 1900; q.Q.value = .5; q.gain.value = 0; g.connect(q); q.connect(lim); side.push([g.gain, lo, 1], [q.gain, cut, 0]); return g; };
  duck = lane(.36, -10); fxBus = lane(.5, -9); voiceBus = ctx.createGain(); voiceBus.gain.value = 1.3; voiceBus.connect(lim);
  newScope(); level(.6); ctx.onstatechange = () => { if (ctx.state === 'running') level(.35); };
}
/** T 秒から E 秒まで（E がなければ、すぐ元へ） */
const yieldTo = (T, E) => { for (const [p, lo, hi] of side) { p.cancelScheduledValues(ctx.currentTime); if (E) p.setTargetAtTime(lo, T, .018); p.setTargetAtTime(hi, E || T, E ? .2 : .1); } };
function newScope() { scope = { m: ctx.createGain(), f: ctx.createGain(), v: ctx.createGain(), live: new Set() }; scope.m.connect(duck); scope.f.connect(fxBus); scope.v.connect(voiceBus); }
const level = (t = .08) => { if (ctx) { const g = out.gain; g.cancelScheduledValues(ctx.currentTime); g.setTargetAtTime(on ? .9 * vol : 0, ctx.currentTime, t); } };
// 遊びの時計。ふだんは音の時計と同じ。電話や Siri のあとに音の時計が止まることがあるので、0.3秒進まない時は、画面の時計で進める（音が出なくても、遊びは止めない）
let a0 = -1, p0 = 0, off = 0;
export const now = () => {
  if (!ctx) return time(); const a = ctx.currentTime, p = time(), q = p - p0;
  if (a !== a0) { if (q > .3) off += Math.max(0, q - (a - a0)); a0 = a; p0 = p; return a + off; }
  return a + off + (q > .3 ? q : 0);
};
/** 音の時計が止まったままか（now() のすぐ後で見る） */
const stuck = () => time() - p0 > .3;
export const running = () => manual || ctx?.state === 'running';
/** iPhone は指でさわった時にしか音を始められない。何度呼んでもよい */
let asked = -1e9, seen = [-1, 0];
export function unlock() {
  boot(); if (!ctx) return; const t = performance.now();
  if (ctx.state !== 'running') { asked = t; ctx.resume().then(() => level(.1)).catch(() => { }); return; }   // 裏から戻った時に一度断られると、音の大きさが 0 のままなので、ここでも戻す
  // 電話や Siri のあと、「鳴っている」と言いながら時計が止まることがある。止めて、動かし直す
  if (ctx.currentTime !== seen[0]) seen = [ctx.currentTime, t]; else if (t - seen[1] > 250) { seen = [-1, t]; asked = t; ctx.suspend().then(() => ctx.resume()).then(() => level(.1)).catch(() => { }); }
}
for (const e of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, unlock, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend().catch(() => { }); else { const g = out.gain; g.cancelScheduledValues(ctx.currentTime); g.value = 0; ctx.resume().then(() => level(.35)).catch(() => { }); } });   // 戻った時は、小さい音から

export const isOn = () => on;
export function setOn(v) { on = v; lsSet(KEY, v ? 'on' : 'off'); if (ctx) kind(); boot(); level(); }
export function setVol(v) { vol = v; level(); }

// ---- 読みこみ
const files = n => INST[n] ? INST[n].map(m => `${n}_${m}`) : [VOICE[n]?.f || n];   // 同じ言葉は、1つの声を使い回す
const url = f => f in VOICE ? `./voice/${f}.mp3` : `./snd/${f}.mp3`;
async function fetchOne(f) {
  if (buf.has(f)) return buf.get(f).p;
  const e = { b: null, at: 0 };
  e.p = (async () => {
    boot(); if (!ctx) return;
    const a = await (await fetch(url(f))).arrayBuffer();
    const b = await new Promise((ok, ng) => ctx.decodeAudioData(a, ok, ng));
    const d = b.getChannelData(0); let pk = 0; for (let i = 0; i < d.length; i += 7) pk = Math.max(pk, Math.abs(d[i]));
    let i = 0; while (i < d.length && Math.abs(d[i]) < pk * .012) i++;
    e.at = Math.max(0, i - 40) / b.sampleRate;   // MP3 の頭に付く無音を飛ばす
    if (LOOP.has(f.replace(/_\d+$/, ''))) {      // くり返しの継ぎ目を混ぜて、切れ目を消す
      const r = b.sampleRate, A = Math.round((e.at + .75) * r), n = Math.round(P * r), c = Math.round(.12 * r);
      for (let k = 0; k < c; k++) { const w = k / c; d[A + n - c + k] = d[A + n - c + k] * (1 - w) + d[A - c + k] * w; }
      e.loop = [A / r, (A + n) / r];
    }
    e.b = b;
  })().catch(x => { buf.delete(f); console.warn('sound', f, x.message); });
  buf.set(f, e);
  return e.p;
}
export const load = names => Promise.all(names.flatMap(files).map(fetchOne));
/** いまの場面で使わない音を手放す */
export function keep(names) { const s = new Set(names.flatMap(files)); for (const [f, e] of buf) if (!s.has(f) && e.b) buf.delete(f); }

// ---- 鳴らす
function play(f, { t = 0, v = 1, rate = 1, bus = 'm', off = 0, dur, rel = .06, loop, atk = 0, pan = 0 }) {
  nth++; log.push([+(now() + t).toFixed(3), f, +v.toFixed(2), +rate.toFixed(3)]); if (log.length > 4000) log.splice(0, 2000);
  const e = buf.get(f);
  if (!ctx) return null;
  if (!e?.b) { fetchOne(f); return null; }
  if (ctx.state !== 'running') {   // 止まっている間にたまった音が、あとで一度に鳴るのを防ぐ。ただし、さわったばかりの音は、動き出したら鳴らす
    const t0 = performance.now(); if (t0 - asked < 400 && !loop) ctx.resume().then(() => { if (performance.now() - t0 < (bus === 'v' ? 1600 : 700)) play(f, { t, v, rate, bus, off, dur, rel, atk, pan }); }).catch(() => { });
    return null;
  }
  if (stuck()) return null;   // 止まった時計の時刻でためると、動き出した時に、一度に鳴る
  const s = ctx.createBufferSource(), g = ctx.createGain(), T = ctx.currentTime + t;
  s.buffer = e.b; s.playbackRate.value = rate;
  if (loop && e.loop) { s.loop = true; [s.loopStart, s.loopEnd] = e.loop; }
  if (atk) { g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(v, T + atk); } else g.gain.setValueAtTime(v, T);
  s.connect(g); let o = g;
  if (pan && ctx.createStereoPanner) { o = ctx.createStereoPanner(); o.pan.value = clamp(pan, -1, 1) * .7; g.connect(o); }
  o.connect(scope[bus]);
  s.start(T, e.at + off);
  const h = { s, g, live: scope.live, end: 0 };
  h.stop = (r = rel, at = 0) => { if (h.end) return; h.end = 1; const q = Math.max(ctx.currentTime, T) + at; try { g.gain.cancelAndHoldAtTime ? g.gain.cancelAndHoldAtTime(q) : g.gain.cancelScheduledValues(q); g.gain.setTargetAtTime(0, q, r / 3); s.stop(q + r * 1.6); } catch { } };
  if (dur) { g.gain.setTargetAtTime(0, T + dur, rel / 3); s.stop(T + dur + rel * 1.6); }
  scope.live.add(h); s.onended = () => { h.live.delete(h); o.disconnect(); };
  if (scope.live.size > 56) { const a = scope.live.values().next().value; scope.live.delete(a); a.stop(.05); }
  return h;
}
const near = (n, m) => INST[n].reduce((a, b) => Math.abs(b - m) < Math.abs(a - m) ? b : a);
const rateOf = (m, k) => 2 ** ((m - k) / 12);
/** 音を1つ鳴らす。dur は伸ばす楽器の長さ（秒） */
export function note(inst, m, o = {}) {
  const k = near(inst, m), loop = LOOP.has(inst);
  return play(`${inst}_${k}`, { ...o, v: (o.v ?? 1) * GAIN[inst], rate: rateOf(m, k), loop, rel: o.rel ?? (loop ? .16 : .3), dur: o.dur ?? (loop ? .8 : undefined) });
}
/** 押している間だけ鳴る音。pitch / vol / stop で動かす */
export function hold(inst, m, v = 1) {
  const k = near(inst, m), h = play(`${inst}_${k}`, { v: v * GAIN[inst], rate: rateOf(m, k), loop: true, atk: .03 });
  let cur = m, dead = false;
  return {
    get m() { return cur; },
    pitch(q, glide = .05) { if (dead || q === cur) return; cur = q; log.push([+now().toFixed(3), inst + '~', 0, q]); h?.s.playbackRate.setTargetAtTime(rateOf(q, k), ctx.currentTime, glide); },
    vol(x, t = .05) { if (!dead) h?.g.gain.setTargetAtTime(x * GAIN[inst], ctx.currentTime, t); },
    stop(r = .18) { if (dead) return; dead = true; log.push([+now().toFixed(3), inst + '|', 0, 0]); h?.stop(r); },
  };
}
export const fx = (n, o = {}) => play('fx_' + n, { bus: 'f', ...o, v: (o.v ?? 1) * .6 });
/** 声。前の声は止める。ただし、遊びの名前は最後まで聞かせる。長さ（秒）を返す */
export function say(id, o = {}) {
  const v = VOICE[id]; if (!v) { console.warn('voice?', id); return 0; }
  const left = talkLeft(); if (title && left && !id.startsWith('p_')) o = { ...o, t: (o.t || 0) + left + .15 }; else if (!o.over) talking?.stop(.05);
  title = id.startsWith('p_');
  until = now() + (o.t || 0) + v.d / (o.rate || 1);
  const u = v.f || id, go = () => { talking = play(u, { bus: 'v', v: o.v ?? .95, rate: o.rate || 1, t: o.t || 0 }); if (ctx) { const T = ctx.currentTime + (o.t || 0); yieldTo(T, T + v.d / (o.rate || 1)); } };
  if (ctx && !buf.get(u)?.b) { const t0 = now(); fetchOne(u).then(() => { if (now() - t0 < .8) go(); }); } else go();
  return v.d / (o.rate || 1) + (o.t || 0);
}
export const len = id => VOICE[id]?.d || 0;
let until = 0, title = false;
/** 声が鳴り終わるまでの残り（秒） */
export const talkLeft = () => running() ? Math.max(0, until - now()) : 0;
/** 場面が変わる時に、鳴っている音をなめらかに消す */
export function clearScope(t = .4) {
  const left = title ? talkLeft() : 0, keep = left ? talking : null; if (!left) { talking = null; until = 0; title = false; }
  if (!ctx) return;
  const s = scope; for (const g of [s.m, s.f, ...(left ? [] : [s.v])]) g.gain.setTargetAtTime(0, ctx.currentTime, t / 3);
  setTimeout(() => { s.live.forEach(h => { if (h !== keep) try { h.s.stop(); } catch { } }); s.m.disconnect(); s.f.disconnect(); if (!left) s.v.disconnect(); }, t * 1800);
  if (left) setTimeout(() => s.v.disconnect(), left * 1000 + 600);   // 遊びの名前は、場面が変わっても言い終える
  yieldTo(ctx.currentTime, left && ctx.currentTime + left);
  newScope();
}

// ---- 曲。先の音を少しだけ予約しながら進む。絵は pos() や onNote で合わせる
export class Song {
  /** mel: [音(null は休み), 拍, 歌詞?][]、acc: (小節の頭からの拍, 小節の番号, 和音) => [[楽器, 音, 拍, 強さ], …] */
  constructor(s, o = {}) {
    Object.assign(this, { inst: 'mbox', bpm: s.bpm || 100, v: 1, loop: false, mute: false }, s, o);
    let b = 0; this.ev = [];
    for (const [m, d, w] of s.mel) { this.ev.push({ b, m, d, w }); b += d; }
    this.beats = b; this.i = 0; this.base = 0; this.t0 = null; this.q = []; this.bar = 0;
  }
  start(delay = .1) { this.t0 = now() + delay; this.b0 = 0; this.i = 0; this.base = 0; this.bar = 0; this.done = false; return this; }
  get spb() { return 60 / this.bpm; }
  pos() { return this.t0 == null ? -1 : this.b0 + (now() - this.t0) / this.spb; }
  tempo(bpm) { if (this.t0 != null) { this.b0 = this.pos(); this.t0 = now(); } this.bpm = bpm; }
  stop() { this.done = true; this.t0 = null; }
  update() {
    if (this.t0 == null) return;
    const p = this.pos(), ahead = .12 / this.spb;
    if (p > this.lastP + 2 && this.lastP != null) { }   // 裏に回って戻ったときは、続きから
    this.lastP = p;
    for (; ;) {
      if (this.i >= this.ev.length) { if (this.loop) { this.i = 0; this.base += this.beats; continue; } if (p > this.base + this.beats) { this.stop(); this.onEnd?.(); } break; }
      const e = this.ev[this.i], at = this.base + e.b; if (at > p + ahead) break;
      this.i++;
      const t = Math.max(0, (at - p) * this.spb);
      if (e.m != null && !this.mute && p - at < 1) for (const m of [].concat(e.m)) note(this.inst, m + (this.key || 0), { t, v: this.v * (e.b % (this.meter || 4) === 0 ? 1 : .84), dur: e.d * this.spb * .9 });
      this.q.push({ at, e });
    }
    if (this.chords) for (; ;) {
      const at = this.bar * this.meter; if (at > p + ahead || (!this.loop && at >= this.beats)) break;
      const c = this.chords[this.bar % this.chords.length], t = Math.max(0, (at - p) * this.spb);
      if (p - at < 1) for (const [b, inst, m, d, v] of this.acc(c, this.bar)) inst.startsWith("fx:") ? fx(inst.slice(3), { t: t + b * this.spb, v: v * this.v, bus: "m" }) : note(inst, m + (this.key || 0), { t: t + b * this.spb, v: v * this.v, dur: d * this.spb });
      this.bar++;
    }
    while (this.q.length && this.q[0].at <= p) { const { e } = this.q.shift(); this.onNote?.(e); }
  }
}
