// 起動・場面の切りかえ・左上の「おうち」ボタン・時間がきたら終わる
import { start, setTick, g, load, prog, retry, canvas, keep, onResize, V, W, Q, manual, setHandler, fingers, spr, names, sp, spring, clamp, lerp, ease, time, Co, tween, TAU } from './stage.js';
import * as snd from './sound.js';
import { set } from './store.js';
import { app } from './app.js';
import { grain, stamp, card } from './text.js';

const SCENES = Object.fromEntries(['home', 'mobile', 'baa', 'paint', 'letters', 'colors', 'end', 'gallery', 'band', 'mochi', 'score', 'egg', 'kiri', 'came', 'kata', 'mori', 'tsuri', 'ice', 'clock', 'hanabi'].map(n => [n, n === 'home' ? './home.js' : './plays/' + n + '.js']));
/** Safari は、一度読めなかった部品を「読めない物」と覚えてしまう。やり直す時は、名前の後ろを変える */
let miss = 0; const part = n => retry(i => import(SCENES[n] + (miss ? '?r=' + miss : '')).catch(e => { miss++; throw e; }));
const TINT = { home: ['#F6EEDC', '#7DC27E', '#9CCFE8'], mobile: ['#F3B797', '#F7D2A8', '#FBEBCB'], baa: ['#F0A45E', '#F6C445', '#FBE7A9'], paint: ['#D9A870', '#F29BB0', '#FBF3E2'], letters: ['#8A63B5', '#5DA667', '#CDE6EE'], colors: ['#2C7F84', '#F08A3C', '#F8E7C4'], end: ['#2C4576', '#22335E', '#1B2748'], gallery: ['#B9824F', '#CFA06C', '#E9D9BB'],
  band: ['#9E2B3A', '#D9483B', '#F2B25A'], mochi: ['#2F6B57', '#7DBE7A', '#F3E7CF'], score: ['#F08A3C', '#F7C873', '#BFE3EE'], egg: ['#5B7F3A', '#A9CC6A', '#F7EBC4'], kiri: ['#D2433B', '#E9B44C', '#F3E6D2'], came: ['#3B8F5A', '#8ACB6B', '#F5D76E'],
  kata: ['#35618F', '#7FB2D6', '#F4E3C1'], mori: ['#1E2F4F', '#28476B', '#3C6B78'], tsuri: ['#1F6E93', '#4FAFCB', '#BFE6E6'], ice: ['#E77C8E', '#F7B8B5', '#FBE9D0'], clock: ['#C26A3A', '#EDB05A', '#BFDDE6'], hanabi: ['#141B3C', '#26306B', '#5A3C7A'] };
const HUD = names('ui/'), COMMON = ['fx_pop', 'fx_pop2', 'fx_swishU', 'fx_swishD', 'fx_flip', 'fx_stick', 'fx_rustle', 'tsugide'];

const boot = document.querySelector('#boot');
let scene = null, iris = { p: 1, x: W / 2, y: 400, c: TINT.home }, wait = 0, cancel = null, name = '', first = true;
// 同じ所のボタンが別のボタンに入れかわった時、たたき続けている指で、次のボタンまで動いてしまうのを防ぐ
const tap = { b: null, x: 0, y: 0, t: -9 };
const co = new Co(), home = { x: 32, y: 0, hold: 0, s: sp(1), f: null, hint: 0 };
// 1回の長さ。続けて遊んだ分は、遊びを変えても足していく。t: 遊んだ秒、cap: 小さい子の行から開いた時の上限（分）、said:「つぎで おしまい」を言った時、quiet: 静かな秒
// own: だっこタイマーのように、案内が終わるまで続けたい時の長さ（分）。その間は、ほかの遊びの時間（kept）とは別に数える
const session = { t: 0, cap: 0, own: 0, kept: 0, said: 0, quiet: 0, last: 0 };
/** 指がふれて、動いているか。持っている大人の指が、はしにのっているだけの時は数えない */
const held = () => [...fingers.values()].some(f => !f.hud && time() - f.last < 2.5);
const limit = () => (session.own || (session.cap && set.min ? Math.min(set.min, session.cap) : set.min)) * 60;

const SLOW = 7;   // 電波が悪くて、これより長く待つ時は、さわって前の画面にもどれるようにする（秒）
/** 白い札に入った小さな字 */
const tag = (s, x, y) => stamp(g, 'tag' + s, x - 64, y - 24, 130, 52, q => { card(q, x - 54, y - 14, 108, 28, 9, '#FBF3E2', 6); q.fillStyle = '#33262A'; q.font = '600 12.5px "Hiragino Maru Gothic ProN","Hiragino Sans",sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(s, x, y + 1, 100); });
/** 長押しの進み（ボタンのまわりの赤い輪） */
const hold = (x, y, p) => { g.save(); g.lineCap = 'round'; g.lineWidth = 4.6; g.strokeStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(x, y, 25, 0, TAU); g.stroke(); g.strokeStyle = '#E2483D'; g.beginPath(); g.arc(x, y, 25, -TAU / 4, -TAU / 4 + TAU * clamp(p)); g.stroke(); g.restore(); };
/** 紙の輪が重なりながら閉じる・開く。奥の輪ほど先に閉じる */
function drawIris() {
  const { p, x, y, c } = iris; if (p <= 0) return;
  const R = Math.hypot(Math.max(x, W - x), Math.max(y, V.h - y)) + 26, n = c.length, D = .34;
  c.forEach((col, i) => {
    const q = clamp(p * (1 + D) - D * i / (n - 1)); if (q <= 0) return;
    const r = R * (1 - q);
    // 穴のふちの影。shadowBlur を画面いっぱいに使うと重いので、輪のグラデーションで描く
    if (r > 2) { const a = Math.max(0, r - 24), s = g.createRadialGradient(x + 3, y + 8, a, x + 3, y + 8, r + 5); s.addColorStop(0, 'rgba(38,18,44,0)'); s.addColorStop(.45, 'rgba(38,18,44,.09)'); s.addColorStop(1, 'rgba(38,18,44,.46)'); g.fillStyle = s; g.fillRect(-10, -10, W + 20, V.h + 20); }
    g.save(); g.fillStyle = col;
    g.beginPath(); g.rect(-60, -60, W + 120, V.h + 120);
    if (r > .5) { for (let a = 0; a <= 90; a++) { const t = a / 90 * TAU, w = r + Math.sin(t * 11 + i * 2) * 1.6 + Math.sin(t * 23 + i) * .8; g[a ? 'lineTo' : 'moveTo'](x + Math.cos(t) * w, y + Math.sin(t) * w); } }
    g.fill('evenodd'); g.globalAlpha = .6; g.fillStyle = grain(g); g.fill('evenodd'); g.restore();
  });
  if (wait > .35) for (let i = 0; i < 3; i++) spr(g, 'ui/conf0', W / 2 - 34 + i * 34, V.h / 2 - Math.abs(Math.sin(time() * 5 - i * .6)) * 22, 1.4, 0, 1, 1, clamp((wait - .35) * 4));
  if (wait > SLOW && scene) { g.save(); g.globalAlpha = clamp((wait - SLOW) * 3); tag('さわると もどる', W / 2, V.h / 2 + 52); g.restore(); }
}

app.go = async (to, o = {}, at) => {
  if (app.moving) return; app.moving = true; app.sheet?.close?.(); co.clear();   // 前の「開く」動きが残っていると、2つの移動が重なって、絵が欠ける
  const mod = part(to), p0 = iris.p; let closed = false; mod.catch(() => { });
  if (!scene || p0 < .02) Object.assign(iris, { x: at?.x ?? W / 2, y: at?.y ?? V.h * .45, c: TINT[to] });   // 開ききる前なら、同じ輪をそのまま閉じる
  if (scene) { snd.fx('swishU', { v: .5 }); co.run((function* () { yield* tween(.42, p => { iris.p = lerp(p0, 1, p); }, ease.io); closed = true; })()); } else closed = true;
  const until = f => new Promise(r => { const t = () => f() ? r() : manual ? setTimeout(t, 4) : requestAnimationFrame(t); t(); });
  try {
    const C = (await mod).default, files = C.files?.(o) || [], sounds = C.sounds?.(o) || [];
    const all = Promise.all([load([...files, ...HUD]), snd.load([...sounds, ...COMMON])]); let ok = false; all.then(() => { ok = true; }, () => { });
    await until(() => closed); wait = .001; await Promise.race([all, new Promise((_, ng) => { cancel = () => ng(new Error('cancel')); })]); await until(() => ok);
    scene?.leave?.(); snd.clearScope(.35); app.ui?.clear?.();
    keep([...files, ...HUD]); snd.keep([...sounds, ...COMMON]);
    scene = app.scene = window.__scene = new C(o); app.name = name = to; scene.layout?.(); for (const f of fingers.values()) { f.hud = 1; f.b = null; }   // 前の場面から置いたままの指は、次の場面に渡さない
    if (session.own) { session.t = session.kept; session.own = 0; }
    if (to === 'end') session.t = 0;
    else if (to !== 'home') { if (Date.now() - session.last > 3e5) session.t = 0; session.cap = +o.cap || 0; if (o.own) { session.own = +o.own; session.kept = session.t; session.t = 0; } session.said = session.quiet = 0; if (limit()) session.t = Math.min(session.t, limit() - 60); }   // 5分あいたら、数え直す。新しく開いた遊びは、少なくとも1分は遊べる
    home.hold = 0; home.f = null; wait = 0; snd.fx('swishD', { v: .35 });
    // 半分ひらいたら、もうさわれる
    co.run((function* () { yield* tween(.6, p => { iris.p = 1 - p; if (p > .45 && app.moving) { app.moving = false; scene.enter?.(); } }, ease.io); })());
  } catch (e) {
    console.error(e);
    if (!scene) { wait = 0; app.moving = false; boot?.classList.add('ng'); addEventListener('online', () => location.reload(), { once: true }); return; }
    await until(() => closed); wait = 0; app.moving = false;
    if (to !== 'home') { import('./ui.js').then(m => m.toast('電波が弱くて、読みこめませんでした')); if (name === 'home') co.run(tween(.5, p => { iris.p = 1 - p; }, ease.io)); else app.go('home'); } else iris.p = 0;
  }
  if (first) { first = false; boot?.remove(); window.__ready = true; }
};
/** 遊びの切れ目で呼ぶ。時間がきていたら、まず「つぎで、おしまい」と言って、もう1回遊ばせる。そのあとの切れ目では「おしまい」へ進み、true を返す */
app.breath = () => {
  if (!limit() || app.moving || session.t < limit()) return false;
  if (!scene.hushEnd && !session.said) { session.said = session.t; snd.say('tsugide'); return false; }   // 予告は、指がふれている時も言う（ずっとさわっている子にも、早く伝わるように）
  if (held()) return false;
  if (scene.hushEnd) { scene.hushEnd(); return true; }   // 静かに終わる遊び（こもりうた）は、自分で画面を暗くする
  if (session.t - session.said < 15) return false;   // 予告のすぐ後の切れ目で終わると、「もう1回」にならない
  app.go('end', { from: name }); return true;
};
app.again = () => { session.t = session.said = session.quiet = 0; };
app.session = session;

const hid = b => typeof b.hide === 'function' ? b.hide() : b.hide;
const rip = [];
const over = f => name !== 'home' && !scene?.noHud && Math.hypot(f.x - home.x, f.y - home.y) < 28;
const handler = {
  down(f) {
    for (const q of fingers.values()) if (q !== f) q.lone = 0;
    const same = time() - tap.t < .8 && Math.hypot(f.x - tap.x, f.y - tap.y) < 34; if (same) tap.t = time();
    if (app.moving) { f.hud = 1; if (wait > SLOW && scene) cancel?.(); return; }
    if (over(f)) { home.f = f; home.hold = 0; home.s.v = -3; snd.fx('pop', { v: .5 }); f.hud = 1; return; }
    const b = scene.buttons?.find(b => !hid(b) && Math.hypot(f.x - b.x, f.y - b.y) < 26 * (b.s || 1) + 4);
    if (b && same && b !== tap.b) { f.hud = 1; b.sp.v -= 3; return; }
    if (b) { Object.assign(tap, { b, x: b.x, y: b.y, t: time() }); f.hud = 1; b.sp.v -= 5; snd.fx('pop', { v: .6 }); if (b.late || b.press) { f.b = b; b.held = .001; b.f = f; } else if (b.lone) { f.b = b; f.lone = fingers.size === 1; } else b.on(f); return; }
    const n = snd.played(); scene.down?.(f);
    if ((snd.played() === n || !snd.isOn()) && !(scene.hush > .5) && rip.length < 8) rip.push({ x: f.x, y: f.y, t: 0 });   // 音で返さなかった時も、さわった所に小さな波紋を出す。どこをさわっても、返事があるように
  },
  move(f) { if (!f.hud) scene?.move?.(f); },
  up(f) {
    if (f.b?.lone) { if (f.lone && !f.cancel && !app.moving && Math.hypot(f.x - f.b.x, f.y - f.b.y) < 40) f.b.on(f); return; }   // 手のひらや、ほかの指といっしょにさわった時は、変えない
    if (f.b) { const b = f.b, near = Math.hypot(f.x - b.x, f.y - b.y) < 44; if (b.held >= 1 && !f.cancel && !app.moving && near) b.on(f); else if (near) b.tip = 1.6; b.f = null; return; }   // 共有は、長く押してから離した時。離した時でないと iPhone が許さない
    if (home.f === f) { if (home.hold > .02 && home.hold < 1) home.hint = 1.6; home.f = null; home.s.v = 2; return; } if (!f.hud) scene?.up?.(f);
  },
};
/** 右上のボタン。icon は ui/i_* */
export const button = (icon, i, on, o = {}) => ({ icon, x: W - 32 - i * 48, get y() { return V.top + 26 + (o.dy || 0); }, on, sp: sp(1), ...o });
app.button = button;

function update(dt) {
  co.update(dt); if (wait) wait += dt;
  for (let i = rip.length - 1; i >= 0; i--) if ((rip[i].t += dt) > .5) rip.splice(i, 1);
  if (!scene) { boot?.style.setProperty('--p', prog.all ? prog.n / prog.all : 0); return; }
  try { scene.update(dt); scene.lv?.update?.(dt); } catch (e) { if (!scene.ng) { scene.ng = 1; console.error(e); } }   // 遊びの中でまちがいが起きても、「おうち」で抜けられるように
  home.y = V.top + 26; spring(home.s, home.f ? 1.12 : 1, 5, .4, dt); home.hint = Math.max(0, home.hint - dt);
  for (const b of scene.buttons || []) { spring(b.sp, b.f ? 1.1 : 1, 5, .35, dt); if (b.f && !fingers.has(b.f.id)) b.f = null; b.held = b.f && !(b.press && fingers.size > 1) ? Math.min(1, b.held + dt / .6) : 0; b.tip = Math.max(0, (b.tip || 0) - dt); if (b.press && b.held >= 1) { b.f.b = null; b.f = null; b.held = 0; b.tip = 0; b.on(); } }
  if (home.f && Math.hypot(home.f.x - home.x, home.f.y - home.y) > 36) { home.f = null; home.hint = 0; }   // 指がすべって離れたら、やめる
  if (home.f && fingers.size > 1) home.hold = 0;   // ほかの指もふれている時は、子どもが遊んでいる途中なので数えない
  if (home.f) { home.hold += dt / .9; if (home.hold >= 1) { home.f = null; home.hold = 0; snd.fx('pop2'); app.go('home', {}, home); } } else home.hold = Math.max(0, home.hold - dt * 4);
  if (name !== 'home' && name !== 'end' && scene.free !== true && !app.moving && !document.hidden) {
    const late = limit() && Math.max(0, session.t - limit() - 120);   // ずっと切れ目が来ない時は、2分すぎたら、だんだん短い間でも終わるようにする
    session.t += dt; session.last = Date.now(); session.quiet = held() || snd.talkLeft() || scene.busy && !late ? 0 : session.quiet + dt;
    // 時間をすぎても切れ目が来ない時。指が離れ、声も止んでから「つぎで、おしまい」と言い、20秒おいて終わる。1回の途中（calm 秒さわらない間）では終わらない
    if (limit() && session.t > limit() + 40 && session.quiet > (late ? Math.max(.25, 1.2 - late / 60) : scene.calm ?? 1.2) && (!session.said || session.t - session.said > 20)) app.breath();
  }
}
/** 音の出ない所をさわった時の、小さな波紋 */
function ripples() {
  for (const r of rip) { const q = r.t / .5, u = 10 + 26 * (1 - (1 - q) ** 2); g.save(); g.globalAlpha = (1 - q) * .26; g.fillStyle = '#FFFDF4'; g.beginPath(); g.arc(r.x, r.y, u, 0, TAU); g.fill(); g.globalAlpha = Math.min(1, (1 - q) * 1.3); for (const [w, c] of [[7, 'rgba(84,66,78,.26)'], [4, '#FFFDF4']]) { g.lineWidth = w * (1 - q * .5); g.strokeStyle = c; g.beginPath(); g.arc(r.x, r.y, u, 0, TAU); g.stroke(); } g.restore(); }
}
function draw() {
  g.setTransform(V.k, 0, 0, V.k, 0, 0); g.imageSmoothingQuality = 'high'; g.globalAlpha = 1;
  if (scene) {
    try { scene.draw(g); scene.lv?.draw?.(g); } catch (e) { if (!scene.ngD) { scene.ngD = 1; console.error(e); } for (let i = 0; i < 40; i++) g.restore(); g.setTransform(V.k, 0, 0, V.k, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    if (rip.length) ripples();
    if (name !== 'home' && !scene.noHud) {
      const s = home.s.x * .86; g.save(); if (scene.hush) g.globalAlpha = 1 - scene.hush;
      spr(g, 'ui/btn', home.x, home.y, s); spr(g, 'ui/i_home', home.x, home.y, s);
      if (home.hold > 0) hold(home.x, home.y, home.hold);
      if (home.hint > 0) { g.save(); g.globalAlpha = clamp(home.hint * 3); tag('ながく おすと もどる', home.x + 82, home.y); g.restore(); }
      for (const b of scene.buttons || []) { if (hid(b)) continue; const q = b.sp.x * (b.s || .86); spr(g, 'ui/btn', b.x, b.y, q); if (b.active) { g.save(); g.lineWidth = 3; g.strokeStyle = '#F08A3C'; g.beginPath(); g.arc(b.x, b.y, 19 * q, 0, TAU); g.stroke(); g.restore(); } b.draw ? b.draw(g, b.x, b.y, q) : spr(g, 'ui/i_' + b.icon, b.x, b.y, q); if (b.held > .05) hold(b.x, b.y, b.held); if (b.tip > 0) { g.save(); g.globalAlpha *= clamp(b.tip * 3); tag(b.say || 'ながく おすと ひらく', b.x - 30, b.y + 42); g.restore(); } }
      g.restore();
    }
  } else { g.fillStyle = '#A9D6E6'; g.fillRect(0, 0, W, V.h); }
  drawIris();
}

// 画面が消えないようにする（使えない端末では何もしない）
let lock, asking; const wake = async () => { if (asking || lock && !lock.released) return; asking = true; try { lock = await navigator.wakeLock?.request('screen'); } catch { } asking = false; };   // 頼んでいる途中にもう一度頼むと、2つ取って、1つが残る
/** 画面が自動で消えるのを、じゃましない（こもりうたが終わった後） */
app.rest = () => { lock?.release?.().catch(() => { }); };
// iPhone は、指を離した時でないと、これを許さない
for (const e of ['pointerup', 'touchend', 'click']) addEventListener(e, wake, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden && lock) wake(); });
// 裏にいる間に、iPhone が canvas の中身を捨てることがある。試しの絵が消えていたら、開き直す
const probe = canvas(256, 256).getContext('2d'); probe.fillStyle = '#f00'; probe.fillRect(0, 0, 256, 256);
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(() => { if (!probe.getImageData(9, 9, 1, 1).data[3] && (navigator.serviceWorker?.controller || navigator.onLine)) location.reload(); }, 400); });

start(); setHandler(handler); onResize(() => scene?.layout?.()); setTick(update, draw); snd.setVol(set.vol);
const q = Q.get('go'); app.go(q && SCENES[q] ? q : 'home', Object.fromEntries(Q));
import('./update.js');
