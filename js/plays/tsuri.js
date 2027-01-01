// もじつり。小さな舟から、文字をつけた魚をつる。言葉ができると、雲の上の絵が動きだす
//   ★1 はじめの1文字（うすく見えている） ★2 2〜3文字を、はじめの音から1つずつ ★3 似た形の字の間から・しりとり ★4 カタカナ、っゃゅょー
import { V, W, spr, mip, canvas, rect, load, drop, has, clamp, lerp, ease, rnd, sp, spring, Co, TAU, tween, pick, shuffle } from '../stage.js';
import { Actor, castFiles } from '../actors.js';
import { len, talkLeft } from '../sound.js';
import { app } from '../app.js';
import { Level } from '../level.js';
import { Fx, Idle } from './common.js';
import { fx, note, kv, speak, follow, bendX, bendY, band, dyed, glyph, glow, shine, shade, point, sweep, Nudge, Bgm, step, arc, Bag } from './lib_c.js';
import { stamp } from '../text.js';

const S = 'tsu/w_', P = 'pic/', E = 'let/p_';
// [文字, 声, 絵, できた時の動き]。絵の 'a:' は人形
const EASY = [['ねこ', 'neko', 'a:cat', 'friend'], ['いぬ', 'inu', 'a:dog', 'friend'], ['くま', 'kuma', 'a:bear', 'friend'], ['さる', 'saru', 'a:monkey', 'friend'], ['ぞう', 'zou', 'a:elephant', 'friend'], ['うさぎ', 'usagi', 'a:rabbit', 'friend'], ['かえる', 'kaeru', 'a:frog', 'friend'], ['ぱんだ', 'panda', 'a:panda', 'friend'], ['あひる', 'ahiru', 'a:duck', 'friend'],
  ['りんご', 'ringo', P + 'ringo', 'eat'], ['いちご', 'ichigo', P + 'ichigo', 'eat'], ['ばなな', 'banana', P + 'banana', 'eat'], ['とまと', 'tomato', P + 'tomato', 'eat'], ['すいか', 'suika', P + 'suika', 'roll'], ['ひよこ', 'hiyoko', P + 'hiyoko', 'fly'], ['ほし', 'hoshi', S + 'hoshi', 'sky'], ['つき', 'tsuki', 'home/moon', 'sky'], ['とり', 'tori', 'mob/bird', 'fly'], ['さかな', 'sakana', 'mob/fish', 'swim'], ['はな', 'hana', 'mob/flower', 'grow'], ['くも', 'kumo', 'mob/cloud', 'rain'],
  ['かに', 'kani', S + 'kani', 'walk'], ['たこ', 'tako', S + 'tako', 'swim'], ['くつ', 'kutsu', S + 'kutsu', 'walk'], ['かさ', 'kasa', S + 'kasa', 'wear'], ['ふね', 'fune', S + 'fune', 'drive'], ['くるま', 'kuruma', S + 'kuruma', 'drive'], ['ぼうし', 'boushi', S + 'boushi', 'wear'], ['たまご', 'tamago', S + 'tamago', 'hatch'], ['なす', 'nasu', S + 'nasu', 'roll'], ['こま', 'koma', S + 'koma', 'spin'], ['まり', 'mari', S + 'mari', 'roll'], ['ごりら', 'gorira', S + 'gorira', 'grow'], ['だるま', 'daruma', S + 'daruma', 'roll'], ['めがね', 'megane', S + 'megane', 'wear'], ['きつね', 'kitsune', S + 'kitsune', 'grow'], ['りす', 'risu', S + 'risu', 'walk'], ['にじ', 'niji', S + 'niji', 'sky'], ['あり', 'ari', S + 'ari', 'walk'], ['いす', 'isu', S + 'isu', 'walk'], ['きのこ', 'kinoko', S + 'kinoko', 'grow'], ['とけい', 'tokei', S + 'tokei', 'ring'], ['かぎ', 'kagi', S + 'kagi', 'key'], ['はさみ', 'hasami', S + 'hasami', 'cut'], ['ぶどう', 'budou', E + 'budou', 'eat'], ['げた', 'geta', E + 'geta', 'walk']];
const LONG = [['おにぎり', 'onigiri', P + 'onigiri', 'eat'], ['らっぱ', 'rappa', S + 'rappa', 'ring'], ['ふうせん', 'fuusen', S + 'fuusen', 'fly'], ['くじら', 'kujira', S + 'kujira', 'swim'], ['ながぐつ', 'nagagutsu', S + 'nagagutsu', 'walk'], ['べんとう', 'bento', E + 'bento', 'eat'], ['ざりがに', 'zarigani', E + 'zarigani', 'walk']];
const HARD = [['パンダ', 'panda', 'a:panda', 'friend'], ['ゴリラ', 'gorira', S + 'gorira', 'grow'], ['バナナ', 'banana', P + 'banana', 'eat'], ['トマト', 'tomato', P + 'tomato', 'eat'], ['ケーキ', 'keeki', 'pnt/st_keki', 'eat'], ['ロケット', 'roketto', S + 'roketto', 'fly'], ['バス', 'basu', S + 'basu', 'drive'], ['アイス', 'aisu', S + 'aisu', 'eat'], ['パン', 'pan', S + 'pan', 'eat'], ['ジュース', 'juusu', S + 'juusu', 'eat'], ['チョコ', 'choko', S + 'choko', 'eat'], ['ドーナツ', 'doonatsu', S + 'doonatsu', 'roll'], ['コップ', 'koppu', S + 'koppu', 'spin'], ['シャツ', 'shatsu', S + 'shatsu', 'fly'], ['ピアノ', 'piano', S + 'piano', 'ring'], ['プリン', 'purin', E + 'purin', 'eat'], ['ペンギン', 'pengin', E + 'pengin', 'walk'], ['ポスト', 'posuto', E + 'posuto', 'grow'], ['ズボン', 'zubon', E + 'zubon', 'walk'], ['ゼリー', 'zerii', E + 'zerii', 'eat'], ['グミ', 'gumi', E + 'gumi', 'eat'], ['ビスケット', 'bisuketto', E + 'bisuketto', 'eat'],
  ['らっぱ', 'rappa', S + 'rappa', 'ring'], ['はっぱ', 'happa', 'mob/leaf', 'fly'], ['でんしゃ', 'densha', S + 'densha', 'drive'], ['きんぎょ', 'kingyo', S + 'kingyo', 'swim'], ['ちょう', 'chou', S + 'chou', 'fly'], ['かぼちゃ', 'kabocha', S + 'kabocha', 'roll'], ['きって', 'kitte', S + 'kitte', 'fly'], ['ひこうき', 'hikouki', S + 'hikouki', 'fly'], ['がっこう', 'gakkou', E + 'gakkou', 'grow'], ['じしゃく', 'jishaku', E + 'jishaku', 'grow']];
// 形の似た字。★3 からは、これがまざる
const SIM = Object.fromEntries('さきち きさ ちさら ぬめ めぬ ねれわ れねわ われね はほま ほはま まほも るろ ろる いりこ りい こに にこた たな なた あお おあ うつ つう くへ へく しも もし けは すむ むす んえ えん かや やか がか ぎき ごこ ばぱは ぱばは ぞそ じし だた でて ぐく ぼほ シツ ツシ ソン ンソ クケ ケク タク コユ ロコ スヌ チテ アマ バハパ パバハ トイ ナメ キサ ダタ ゴコ ピヒ ドト プフ ッツ ャヤ ノソ ジシ っつ ゃや ゅゆ ょよ らち ーニ ュコ ョヨ ラフ リソ ペベヘ ポボホ ズスヌ ゼセ ビピヒ グクケ ギキ ミシ'.split(' ').map(s => [s[0], [...s.slice(1)]]));
const HIRA = [...'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわん'], KATA = [...'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワン'];
const INKC = '#33262A', TILE = 60;
let crew = null, cast = null;   // この回の、つり人と、言葉に出る動物
const STARS = [[24, 176, .3], [70, 118, .22], [112, 196, .18], [250, 104, .26], [372, 140, .24], [350, 306, .2], [44, 262, .22], [214, 168, .16]];
const THEMES = [null, null, ['#FFF3DC', '#FFE3C4'], ['#8D9BD6', '#7C8ECB']];

const EDGE = f => f.pic ? 52 : 46;   // 画面のはしから、これより近くへは行かない（絵と字が切れないように）
const NAG = [11, 19, 28, 45, 80, 140];   // だれもさわらない時に、言葉を言いなおす秒。だんだん間をあけて、6回でやめる
const LIFT = 2.3;   // かさを持つ時の、左腕の上げぐあい
/** さかさにした絵。絵に入っている影も上下が逆になるので、消してから、下に付け直す */
const upside = n => {
  const R = rect(n), im = mip(n, 1), k = V.k, p = 10, w = R[2] + p * 2, h = R[3] + p * 2, a = canvas(w * k, h * k), q = a.getContext('2d', { willReadFrequently: true }); q.imageSmoothingQuality = 'high'; q.translate(a.width, a.height); q.rotate(Math.PI); q.drawImage(im, p * k, p * k, R[2] * k, R[3] * k);
  const d = q.getImageData(0, 0, a.width, a.height); for (let i = 3; i < d.data.length; i += 4) d.data[i] = clamp((d.data[i] / 255 - .6) / .35) * 255; q.putImageData(d, 0, 0);
  const c = canvas(a.width, a.height), z = c.getContext('2d'); z.shadowColor = 'rgba(46,24,38,.42)'; z.shadowBlur = 5 * k; z.shadowOffsetX = 2.6 * k; z.shadowOffsetY = 4 * k; z.drawImage(a, 0, 0); a.width = 0; return { c, x: -R[0] - R[2] - p, y: -R[1] - R[3] - p, w, h };
};
const KEEP = [S + 'nagagutsu', S + 'kani', P + 'hiyoko'];   // 言葉の絵のうち、場面でも使う物

export default class {
  static files() {
    const all = shuffle(['cat', 'dog', 'bear', 'monkey', 'elephant', 'rabbit', 'frog', 'panda', 'duck']); crew = pick(['cat', 'bear', 'rabbit', 'dog', 'panda']); cast = [crew, ...all.filter(a => a !== crew).slice(0, 2)];
    return [...['sea', 'oka', 'sky', 'floor', 'wv0', 'wv1', 'cloud', 'tile', 'boat_b', 'boat_f0', 'boat_f1', 'boat_f2', 'maru', 'gyo', 'awaB', 'uki', 'hook', 'dr', 'iwa0', 'iwa1', 'sango0', 'sango1', 'sango2', 'kusa0', 'kusa1', 'kusa2', 'hitode', 'kai0', 'kai1', 'box0', 'box1', 'whale', 'kurage', 'f7b'].map(n => 'tsu/' + n), ...Array.from({ length: 8 }, (_, i) => 'tsu/f' + i), ...KEEP, 'home/star', 'home/moon', 'pnd/hand1', 'pnd/handD', ...castFiles(cast)];
  }
  static sounds() { return ['harp', 'mbox', 'mari', 'bell', 'fx_plop', 'fx_pop', 'fx_pop2', 'fx_splash', 'fx_swishD', 'fx_swishU', 'fx_boing', 'fx_tada', 'fx_sparkle', 'fx_stick', 'fx_creel', 'fx_cspl', 'fx_cblub', 'fx_shaker', 'fx_chirp0', 'cello', 'brass', 'piano', ...[...EASY, ...LONG, ...HARD].map(w => 'wd_' + w[1]), ...[...HIRA, ...'がぎぐげござじずぜぞだでどばびぶべぼぱぴぷぺぽっゃゅょー'].map(kv), 'tsureta', 'yatta', 'sugoi', 'oishii', 'shiritori', 'ntsuita'].filter(s => !/^(k_|wd_|tsur|yat|sug|ois|shi|nts)/.test(s) || len(s)); }
  constructor() {
    this.lv = new Level('tsuri', [1, 1, 2, 3, 4]); this.buttons = [this.lv.button(0)]; this.fx = new Fx(); this.fg = new Fx(); this.co = new Co(); this.act = new Co(); this.idle = new Idle(5); this.nud = new Nudge(); this.t = 0; this.n = 0; this.first = true;
    this.cat = new Actor(crew, { s: .38, noTail: crew !== 'cat', look: null }); this.cat.aR = -1.45; this.cat.aL = 1.05; this.te = this.cat.arms(); this.bob = sp(0); this.tilt = sp(0); this.cx = sp(W / 2 - 4); this.cx.to = W / 2 - 4; this.cw = sp(1); this.cw.to = 1; this.load = sp(0);
    this.fish = []; this.near = []; this.drops = []; this.fly = []; this.bub = []; this.tiles = []; this.pas = null; this.hat = null; this.pic = null; this.cl = sp(0); this.L = { x: 0, y: 0, on: null }; this.q = []; this.sky = []; this.beasts = Object.fromEntries(cast.slice(1).map(k => [k, new Actor(k, { s: .4 })]));
    this.bags = {}; this.seals = []; this.hull = Math.random() * 3 | 0; this.vis = []; this.vt = 9; this.vb = new Bag(['kani', 'kurage', 'boot', 'box']); this.lift = 0; this.gyo = [0, 1].map(i => ({ x: rnd(60, 330), y: i ? .26 : .46, v: i ? -9 : 7, s: i ? .72 : .95 })); this.layout(); this.L.x = this.tip().x; this.L.y = this.ys + 46; this.deco();
  }
  enter() { this.bgm = new Bgm('sea', 84, .34); this.round(); }
  leave() { this.bgm?.stop(); if (this.boots) this.boots.c.width = 0; for (const a of [this.cat, this.te, ...Object.values(this.beasts)]) if (a.c) a.c.width = 0; for (const c of [this.dSky, this.dSea, this.dOka, ...(this.was || [])]) if (c) c.width = 0; }
  get calm() { return this.lv.n > 1 ? 15 : 6; }
  onLevel() { this.co.clear(); this.act.clear(); this.fish.forEach(f => (f.st !== 'swim' || f.pic || f.boot) && (f.gone = 1)); this.quiz = false; this.ready = false; this.whale = null; this.lift = 0; this.box = null; this.vis = []; this.jumper = null; this.old = this.tiles; this.tiles.forEach(t => t.drop = 1); this.tiles = []; if (this.pic) this.pic.gone = 1; this.load.to = 0; this.cat.aR = -1.45; this.cat.aL = 1.05; this.cat.lean = 0; this.cat.eyes = 'open'; this.cat.mouth = null; this.sky = this.sky.filter(q => q.stay); this.fly = []; this.q = []; this.L.on = this.road = null; this.rl = 0; this.busyT = 0; this.chain = null; this.round(); }
  layout() {
    const H = V.h - V.top, sm = H < 720; this.cy = V.top + clamp(H * .121, 80, 100); this.ty = this.cy + (sm ? 70 : 78); this.ys = Math.round(this.ty + (sm ? 136 : 172)); this.y0 = this.ys + 74; this.y1 = V.h - 86 - V.bot * .5; this.bx = 92; this.cs = sm ? .35 : .38;
  }
  get N() { return [4, 5, 6, 6][this.lv.n - 1] + (V.h > 760 ? 0 : -1); }
  tip() { return { x: this.bx + 122 - this.load.x * 16, y: this.ys - 110 + this.load.x * 44 + this.bob.x - this.lift + this.tilt.x * 90 }; }
  deco() { const r = []; for (const [n, x, y, s, k] of [['kusa1', 34, -30, .92, 1], ['sango0', 92, -62, .7], ['iwa0', 356, -14, 1.02], ['kusa0', 304, -40, .9, 1], ['kusa2', 166, -50, .74, 1], ['sango2', 236, -60, .56], ['iwa1', 10, 4, 1.1], ['kusa0', 384, 0, .84, 1], ['sango1', 66, -14, .6]]) if (s) r.push({ n: 'tsu/' + n, x, y, s, k, p: rnd(TAU), v: sp(0) }); this.dec = r; this.kai = { x: 128, y: -13, o: sp(0) }; this.hit = { x: 282, y: -12, r: sp(0) }; }

  // ---- 言葉えらび
  pool() { const l = this.lv.n, q = this.lv.q; return l === 1 ? EASY : l === 2 ? (q > 1 ? [...EASY, ...LONG] : EASY) : l === 3 ? [...EASY, ...LONG] : HARD; }
  ok(w) { return !w[2].startsWith('a:') || this.beasts[w[2].slice(2)] || w[2] === 'a:' + crew; }
  next() {
    const l = this.lv.n, q = this.lv.q, b = this.bags[l] ||= new Bag(this.pool());
    return b.next(w => this.ok(w) && (l !== 1 || w[0].length < (q > 2 ? 4 : 3) || q > 0) && (l !== 2 || q > 0 || w[0].length < 3) && (l !== 3 || w[0].length > 2));
  }
  round(from) {
    this.idle.touch(); this.miss = 0; this.clean = true; this.done = false; const l = this.lv.n, q = this.lv.q; this.n++;
    if (l === 3 && this.n % 2 === 0 || from) return this.co.run(this.shiri(from));
    this.co.run(this.show(this.next()));
  }
  /** 言葉の絵は、出す前に読みこみ、使い終えた古い物から手放す。全部（約50枚）を持つと iPhone のメモリが苦しい */
  *get(ns) {
    ns = ns.filter(n => !n.startsWith('a:') && !KEEP.includes(n)); const L = this.pics ||= [], q = ns.filter(n => !has(n)); let ok = !q.length; if (!ok) { load(q).then(() => ok = true, () => ok = true); yield () => ok; }
    for (const n of ns) { const i = L.indexOf(n); if (i >= 0) L.splice(i, 1); L.push(n); }
    const u = new Set([...ns, this.pic?.n, this.hat?.n, ...this.sky.map(q => q.n), ...this.seals.map(q => q.w[2]), ...(this.chain || []).map(w => w[2]), ...this.fish.map(f => f.pic?.[2])]);
    for (let i = 0; L.length > 9 && i < L.length;) u.has(L[i]) ? i++ : drop(L.splice(i, 1)); return ns.every(has);
  }
  /** どの文字をあけておくか */
  blanks(w, link) {
    const l = this.lv.n, q = this.lv.q, n = [...w[0]].length, all = [...Array(n).keys()];
    if (l === 1) return [q > 1 ? pick(all) : 0]; if (l === 2) return all; if (link) return [pick(all.slice(1))];
    const k = Math.min(n - (l === 3 ? 1 : 0), l === 3 ? 1 + (q > 1) : 2 + (q > 1) + (q > 3)); return shuffle(all).slice(0, Math.max(1, k)).sort();
  }
  *show(w, link) {
    if (!(yield* this.get([w[2]]))) w = pick(this.pool().filter(v => this.ok(v) && (v[2].startsWith('a:') || has(v[2])))) || w;
    const th = this.first ? 0 : pick([0, 1, 2, 3, 0]); if (!link && th !== this.th) this.theme(th);
    if (this.hat) this.act.run(this.wind()); this.word = w; this.done = false; this.miss = 0; const cs = [...w[0]], bl = this.blanks(w, link), n = cs.length, sm = this.cs < .37, lft = sm ? 158 : 0, d = Math.min(66, (sm ? W - 12 - lft : 276) / n), cx = clamp(W / 2 + (n > 3 ? 34 : n === 3 ? 16 : 0), lft + n * d / 2, W - n * d / 2 - 12);
    this.cx.to = clamp(cx, 128, W - 128); this.cw.to = n > 3 ? 1.22 : 1; const p = this.pic = { w, n: w[2], x: this.cx.to, y: -90, s: this.fit(w[2]), r: 0, sq: sp(0), wob: sp(0), a: 1 };
    if (link) { p.x = link.x; p.y = link.y; p.s *= .8; const a = { x: p.x, y: p.y }; fx('swishU', { v: .4 }); yield* tween(.5, q => { const c = arc(a, { x: this.cx.to, y: this.py(p) }, ease.io(q), 50); p.x = c.x; p.y = c.y; }); }
    else yield* tween(.42, q => { p.y = lerp(-90, this.py(p), ease.in(q)); });
    p.y = this.py(p); p.on = true; p.sq.v = 9; this.cl.v = 130; fx('boing', { v: .32, rate: 1.1 }); step('mari', 5, .5); this.cat.look = { x: p.x, y: p.y };
    yield () => talkLeft() < .2; follow('wd_' + w[1]);
    this.tiles = cs.map((c, i) => ({ c, i, x: cx + (i - (n - 1) / 2) * d, k: d / 66, y: sp(-46), sw: sp(0), h: sp(0), got: !bl.includes(i), hint: this.lv.n === 1 || this.lv.n === 2 && this.lv.q < 0, pop: sp(0), g: 0 }));
    const last = link && this.old?.at(-1); if (last && !last.drop) { const x0 = last.x, x1 = this.tiles[0].x; yield* tween(.32, q => { last.x = lerp(x0, x1, ease.io(q)); last.h.x = -Math.sin(q * 3.14) * 90; }); last.hide = 1; this.tiles[0].y.x = 0; this.tiles[0].pop.x = 1.4; }
    for (const t of this.tiles) { t.go = 1; t.sw.v = rnd(-2, 2); fx('stick', { v: .35, rate: .9 + t.i * .08 }); if (t.got) t.pop.x ||= 1; yield .1; }
    this.stock(); yield .1; this.ready = true; this.idle.touch();
  }
  fit(n) { if (n.startsWith('a:')) return Math.min(.4, (this.cy + 12 - V.top * .6 - 4) / (n === 'a:rabbit' ? 424 : 336));   // 耳の先まで、画面に入る大きさ
    const R = rect(n); return Math.min(112 / R[3], 126 / R[2]) * 1.06; }
  /** 絵の足もとが、雲の上にのる高さ */
  py(p) { if (p.n.startsWith('a:')) return this.cy - 226 * p.s + 12; const R = rect(p.n); return this.cy + 4 - (R[1] + R[3] * .93) * p.s; }
  need() { return this.tiles.filter(t => !t.got && !t.fly && !t.early); }
  /** いま さがす字。★2 は「はじめの音」「つぎの音」と、1つずつ */
  turn() { if (this.lv.n !== 2) return this.need(); const t = this.tiles.find(t => !t.got && !t.early); return t && !t.fly ? [t] : []; }
  // ---- 魚
  stock() {
    if (this.quiz) return; const want = this.need().map(t => t.c), l = this.lv.n, q = this.lv.q, cur = want[0], kana = c => /[ァ-ン]/.test(c), kw = kana(this.word?.[0]?.[0] || 'あ'); for (const f of this.fish) if (f.c && f.st === 'swim' && kana(f.c) !== kw) f.exit = true; const live = this.fish.filter(f => f.st === 'swim' && !f.gone && !f.pic && !f.boot && !f.exit);
    const have = c => live.filter(f => f.c === c).length, used = new Set(live.map(f => f.c)), W_ = [...(this.word?.[0] || '')], base = kw ? KATA : HIRA, add = [];
    for (const c of new Set(want)) for (let k = have(c); k < want.filter(x => x === c).length; k++) add.push(c);
    if (cur && l === 1 && have(cur) + add.filter(c => c === cur).length < (q > 1 ? 1 : 2)) add.push(cur);
    let room = this.N - live.length - add.length; const sim = l >= 3 || q > 2 ? shuffle(W_.filter((c, i) => want.includes(c)).flatMap(c => SIM[c] || [])) : [];
    for (; room > 0; room--) { const c = sim.length && Math.random() < .8 ? sim.pop() : pick(base); if (used.has(c) || add.includes(c) || W_.includes(c)) { if (Math.random() < .9) { room++; continue; } } add.push(c); used.add(c); }
    // 数が多すぎる時は、いらない字の魚から帰ってもらう
    let over = live.length + add.length - this.N; for (const f of live) if (over > 0 && !want.includes(f.c)) { f.exit = true; over--; }
    add.forEach((c, i) => this.spawn(c, i));
  }
  spawn(c, i = 0, o = {}) {
    // すむ場所は、ほかの魚から遠くて、そこまでの道に だれもいない所
    const ks = [0, 1, 2, 3, 4, 5, 6, 7], all = this.fish.filter(f => !f.gone && f.st !== 'air'), live = all.filter(f => !f.exit), used = live.map(f => f.k), free = ks.filter(k => !used.includes(k)), m = o.pic ? 58 : 64; let hx = W / 2, ty = this.y0, d = 1, best = -1e9;
    for (let j = 0; j < 90; j++) {
      const x = rnd(m, W - m), y = o.ty ?? rnd(this.y0, this.y1), q = Math.min(1.7, ...live.map(f => { const [a, b] = this.span(f, o); return Math.hypot((f.hx - x) / a, (f.ty - y) / b); }));
      for (const e of [1, -1]) { let v = q * 3 - (e > 0 ? x : W - x) / 700; for (const f of all) { const u = Math.abs((f.exit ? this.lane(f).y : f.ty) - y) / this.span(f, o)[1]; if (u < 1 && (f.exit ? f.out.d !== e : (x - f.hx) * e > 0)) v -= .4 + (1 - u) * 1.6; } if (v > best) { best = v; hx = x; ty = y; d = e; } }
    }
    const f = { c, k: pick(free.length ? free : ks), x: d > 0 ? -80 - i * 14 : W + 80 + i * 14, hx, tx: hx, y: ty, ty, d, fl: -d, v: rnd(20, 30) * (1 + this.lv.q * .07 + (this.lv.n - 1) * .12), vx: d * 200, vy: 0, rest: 0, ph: rnd(TAU), t: rnd(9), sq: sp(0), r: 0, st: 'swim', s: rnd(.92, 1), dash: 0, g: 0, a: 1, age: all.some(f => f.exit && f.x > -60 && f.x < W + 60) ? -.3 : 0, ...o };
    this.fish.push(f); return f;
  }
  // 魚は だ円の「なわばり」をもち、字の丸の間が いつも指1本ぶん（約40）あく。近づくと、ぶつかる前に そっとよける
  /** 2匹の なわばりの半分ずつを足した、横とたての長さ */
  span(f, o) { const z = q => q.pic ? [75, 75] : q.boot ? [40, 44] : q.st === 'hook' ? [28, 44] : [52, 45], a = z(f), b = z(o); return [a[0] + b[0], a[1] + b[1]]; }
  /** 帰る魚が通る道。ほかの魚のいない高さと向き */
  lane(f) {
    if (f.out) return f.out; let best = 1e9; for (const d of [-1, 1]) for (let y = this.y0 - 14; y <= this.y1 + 14; y += 14) {
      let c = (d > 0 ? W - f.x : f.x) + Math.abs(y - f.y) * 1.4 + (d === f.d ? 0 : 30); for (const o of this.fish) if (o !== f && !o.gone && o.st !== 'air') { const ox = o.in ? o.x : o.hx, u = Math.abs((o.exit ? o.out?.y ?? o.y : o.ty) - y) / this.span(f, o)[1]; if (u < 1.05 && (ox - f.x) * d > -30 && !(o.exit && o.out?.d === d)) c += 70 + (1.05 - u) * 420; }
      if (c < best) { best = c; f.out = { d, y }; }
    } return f.out;
  }
  swim(f, dt) {
    f.t += dt; if ((f.age += dt) < 0) return; f.dash = Math.max(0, f.dash - dt * 1.1); f.turned = Math.max(0, (f.turned || 0) - dt); const roam = f.pic ? 14 : 38 + this.lv.n * 9; let to, lim, k = 4.5;
    if (f.boot && f.age > 26) f.exit = true;
    if (f.exit) { const q = this.lane(f); to = q.d * 200; f.ty = q.y; lim = f.boot ? 90 : 250; if (f.x < -90 || f.x > W + 90) f.gone = 1; }
    else {
      if (Math.abs(f.tx - f.x) < 7 && (f.rest -= dt) < 0) { f.tx = this.next_x(f, roam); f.rest = rnd(.9, 2.8); }
      to = f.tx - f.x; if (!f.in && (Math.abs(to) < 24 || f.age > 2.4)) f.in = 1; lim = f.in ? f.v * (1 + f.dash * 4.5) : 230;
    }
    if (f.st === 'wait' || f.stay > this.t && f.in) lim = 4; if (this.road) { lim = Math.min(lim, f.in && !f.exit ? 10 : 70); if (!f.esc && this.far(f, f.x, f.y) < 0) this.dodge(f); }   // だれかがつられている間は、止まって見ている
    let u = clamp(to * 2.4, -lim, lim), w = (f.ty + Math.sin(f.t * .9 + f.k) * 7 - f.y) * 2.4; if (f.esc && this.road) { u = clamp((f.esc.x - f.x) * 8, -330, 330); w = clamp((f.esc.y - f.y) * 8, -280, 280); k = 9; } const fast = q => q.exit || !q.in || q.st !== 'swim';
    for (const o of this.near) if (o !== f && !(o.age < 0)) {
      const [A, B] = this.span(f, o), dx = f.x - o.x, dy = f.y - o.y || (f.ph > o.ph ? .1 : -.1);
      if (f.in && !f.exit && !o.exit && o.hx != null) { const hx = (f.hx - o.hx) / A, hy = (f.ty - o.ty) / B, h = Math.hypot(hx, hy) || .01; if (h < 1.32) { const m = (1.32 - h) * dt * 120 / h; f.hx = clamp(f.hx + hx * m, 60, W - 60); f.ty = clamp(f.ty + hy * m, this.y0, this.y1); f.tx = clamp(f.tx + hx * m, 56, W - 56); } }
      const now = Math.hypot(dx / A, dy / B), d = Math.min(now, Math.hypot((dx + (f.vx - (o.vx || 0)) * .22) / A, (dy + (f.vy - (o.vy || 0)) * .22) / B)); if (d > 1.45) continue;
      let nx = dx / A / A, ny = dy / B / B; const n = Math.hypot(nx, ny); nx /= n; ny /= n; const v = u * nx + w * ny, p = clamp((1.45 - d) / .45, 0, 1.2);
      if (v < 0) { const c = clamp((1.4 - d) / .4); u -= v * nx * c; w -= v * ny * c; }
      const S = p * p * (fast(f) || fast(o) ? 130 : 44); u += nx * S; w += ny * S + Math.sign(dy) * Math.max(0, 1 - Math.abs(dy) / B) * S * .9; if (S > 60) k = 7;
      if (f.in && !f.exit && d < 1.22 && to * dx < 0 && Math.abs(dy) < B * .8 && !f.turned) { f.tx = this.next_x(f, roam, Math.sign(dx)); f.turned = 2; f.rest = rnd(.8, 2); }
    }
    const e = EDGE(f), wall = f.in && !f.exit; if (wall && !this.road && (f.x < e || f.x > W - e)) u = f.x < e ? 46 : -46;
    const sp_ = Math.hypot(u, w), top = Math.max(lim, k > 8 ? 330 : 240); if (sp_ > top) { u *= top / sp_; w *= top / sp_; }
    f.vx += (u - f.vx) * Math.min(1, dt * k); f.vy += (w - f.vy) * Math.min(1, dt * (k + 1)); if (wall) f.vx *= clamp((f.vx > 0 ? W - e - f.x : f.x - e) / 26, 0, 1);   // 糸をよけた魚が、画面の外に出ないように、はしの手前で止まる
    f.x += f.vx * dt; f.y += f.vy * dt;
    // 向きは、行きたい方へ。小さくよける時や、向きを変えたばかりの時は、そのまま
    f.keep = Math.max(0, (f.keep || 0) - dt); const go = f.esc && this.road ? (Math.abs(f.esc.x - f.x) > 60 ? f.esc.x - f.x : 0) : Math.abs(to) > 12 ? to : 0; if (go * f.d < 0 && !f.keep) { f.d = Math.sign(go); f.keep = .9; } f.ph += dt * (4.4 + Math.hypot(f.vx, f.vy) * .055);
    f.fl += (-f.d - f.fl) * Math.min(1, dt * 11); f.r += (0 - f.r) * Math.min(1, dt * 5);
    const near = this.miss > 1 && this.turn().some(t => t.c === f.c) || f.good && this.miss > 1; f.g += ((near ? 1 : 0) - f.g) * dt * 3;
  }
  /** つぎに泳いでいく所。途中に ほかの魚がいない方をえらぶ */
  next_x(f, roam, side = 0) {
    let r = f.x, m = 40; for (let i = 0; i < 10; i++) { const x = clamp(f.hx + rnd(-roam, roam), 56, W - 56); if ((x - f.x) * side < 0) continue; let c = Math.max(0, 30 - Math.abs(x - f.x)) * 1.2 + rnd(8); for (const o of this.near) if (o !== f && o.st) { const [A, B] = this.span(f, o); if (Math.abs(o.y - f.y) > B) continue; if ((o.x - f.x) * (o.x - x) < 0) c += 90; c += Math.max(0, 1.3 - Math.abs(x - o.x) / A) * 90; } if (c < m) { m = c; r = x; } } return r;
  }
  /** よけきれなかった分は、ここで はなす */
  apart() {
    const go = f => f.st === 'swim' || f.st === 'wait' && this.L.on !== f, L = this.near.filter(f => f.st && !(f.age < 0)), P0 = L.map(f => [f.x, f.y]); for (let k = 0; k < 5; k++) {
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
        const f = L[i], o = L[j], [A, B] = this.span(f, o), dx = f.x - o.x, dy = f.y - o.y || .1, d = Math.hypot(dx / A, dy / B); if (d >= 1) continue; const a = go(f) ? 1 : 0, b = go(o) ? 1 : 0; if (!(a + b)) continue;
        const gx = dx / A / A / d, gy = dy / B / B / d, m = (1 - d) / (gx * gx + gy * gy) / (a + b) * .6; f.x += gx * m * a; f.y += gy * m * a; o.x -= gx * m * b; o.y -= gy * m * b;
      }
      L.forEach((f, i) => { if (!go(f)) return; const [x, y] = P0[i]; f.y = clamp(f.y, Math.min(y, this.y0 - 16), Math.max(y, this.y1 + 18)); const e = EDGE(f); if (f.in && !f.exit) f.x = clamp(f.x, Math.min(x, e), Math.max(x, W - e)); });
    }
    // 1コマで動く量をおさえて、おされた時も なめらかに
    L.forEach((f, i) => { if (!go(f)) return; const [x, y] = P0[i], a = f.x - x, b = f.y - y, m = Math.min(1, 3.6 / (Math.hypot(a, b) || 1)), Q = f.push ||= { x: 0, y: 0 }; Q.x += clamp(a * m - Q.x, -.7, .7); Q.y += clamp(b * m - Q.y, -.7, .7); f.x = x + Q.x; f.y = y + Q.y; });
  }
  // ---- しりとり。前の言葉の、さいごの字ではじまる絵を、あわの中からつる
  *shiri(prev) {
    const all = [...EASY, ...LONG].filter(w => this.ok(w)), used = this.chain ||= [];
    if (!prev) { this.chain = []; prev = pick(all.filter(w => all.filter(v => v[0][0] === w[0].at(-1) && v[0] !== w[0]).length > 1 && w[0].length < 4)); this.told = false; yield* this.show2(prev); }
    this.chain.push(prev); const last = prev[0].at(-1), can = all.filter(w => w[0][0] === last && !this.chain.includes(w));
    if (!can.length || last === 'ん' || this.chain.length > 4) { yield* this.parade(last); return; }
    const w = pick(can.filter(v => v[0].at(-1) !== 'ん').length && this.chain.length < 4 ? can.filter(v => v[0].at(-1) !== 'ん') : can), bad = shuffle(all.filter(v => v[0][0] !== last && !this.chain.includes(v) && v[0][0] !== w[0][0])).slice(0, this.lv.q > 1 ? 3 : 2);
    yield* this.get([w, ...bad].map(v => v[2])); this.quiz = true; this.fish.forEach(f => f.exit = true); if (!this.told) { this.told = true; follow('shiritori', 1.2); }
    const end = this.tiles.at(-1); if (end) { end.sw.v = 5; end.want = 1; } yield Math.max(.5, talkLeft()); follow(kv(last), 1.2); step('bell', 6, .4);
    shuffle([w, ...bad]).forEach((v, i) => this.spawn('', i, { pic: v, good: v === w, k: 0, v: rnd(9, 15), r0: 50 })); this.ready = true; this.idle.touch();
  }
  *show2(w) { const n = this.lv.n; this.word = w; this.tiles = []; yield* this.show(w); for (const t of this.tiles) { t.got = true; t.pop.to = 1; } this.fish.forEach(f => f.exit = true); this.ready = false; yield .7; }
  *linked(f) {
    const w = f.pic; this.quiz = false; this.fish.forEach(o => o.pic && o !== f && (o.exit = true)); const last = this.tiles.at(-1), from = last && { x: last.x, y: this.ty }; const old = this.pic; if (old) this.act.run(this.off(old)); for (const t of this.tiles.slice(0, -1)) t.drop = 1;
    this.old = this.tiles; yield* this.show(w, { x: f.x, y: f.y }); const t = this.tiles[0]; if (from) { t.pop.v = 6; step('bell', 7, .4); }
  }
  *off(p) { const a = p.y; yield* tween(.5, q => { p.y = a - Math.sin(q * 3.14) * 40 + q * q * 0; p.a = 1 - q; p.r = q * .6; }); p.gone = 1; }
  *parade(last) {
    // つながった絵が、順番に水の上をはねていく
    if (last === 'ん') { follow(['ntsuita', 'mou1kai'], 1); this.cat.eyes = 'happy'; this.fx.kana('ん', W / 2, this.ty + 40, 90, '#E2483D'); fx('boing', { v: .4, rate: .8 }); yield 1.2; } else follow(['sugoi', 'yatta'], 1);
    const c = this.chain; if (this.pic) this.act.run(this.off(this.pic)); for (const t of this.tiles) t.drop = 1; fx('tada', { v: .4 });
    if (this.seals.length < 4) { for (let i = 0; i < c.length; i++) { this.act.run(this.bounce({ n: c[i][2], s: this.fit(c[i][2]) * .72, w: c[i] }, i)); yield .42; } yield 2.6; } this.lv.win(this.clean); this.chain = null; this.cat.eyes = 'open'; yield* this.after();
  }
  *bounce(p, i) { p.x = -60; p.y = this.ys - 20; p.r = 0; p.sq = sp(0); this.sky.push(p); for (let k = 0; k < 4; k++) { const a = { x: p.x, y: this.ys - 18 }, b = { x: p.x + 130, y: this.ys - 18 }; yield* tween(.5, q => { const c = arc(a, b, q, 92); p.x = c.x; p.y = c.y; p.r = q * .5 - .25; }); step('mari', i + k * 2, .4); this.splash(p.x, .5); p.sq.v = 7; } p.gone = 1; }

  // ---- つる
  tapFish(f) {
    if (f.st !== 'swim' || f.exit) return; f.sq.v = 9; if (this.q.length > 1) { f.dash = 1; this.bubbles(f.x, f.y, 4); fx('cblub', { v: .4, rate: rnd(.9, 1.2) }); step('harp', rnd(3, 9) | 0, .45); return; } this.bubbles(f.x, f.y, 7); fx('cblub', { v: .5, rate: rnd(.95, 1.15) }); step('harp', 3 + Math.floor((1 - (f.y - this.y0) / Math.max(1, this.y1 - this.y0)) * 5), .55); if (f.k === 7) f.big = 1;
    f.st = 'wait'; this.q.push(f); this.cat.hop(.35); this.cat.look = f; if (!this.rl) { this.rl = 1; this.act.run(this.reel()); }
  }
  *reel() {
    const L = this.L;
    while (this.q.length) {
      const f = L.on = this.q.shift(), z = { x: this.tip().x + 6, y: this.ys + 22 }; const ex = this.way(f, z), a = { x: L.x, y: L.y }; fx('swishD', { v: .3, rate: 1.3 }); this.cat.aR = -1.1; this.cat.lean = .06;
      yield* tween(.2, q => { const e = ease.io(q), b = this.mouth(f); L.x = lerp(a.x, b.x, e); L.y = lerp(a.y, b.y, e); });
      f.st = 'hook'; f.sq.v = 8; this.load.v = 9; fx('pop', { v: .4 }); step('mari', 2, .5); this.bubbles(f.x, f.y, 5); this.cat.aR = -2.2; this.cat.aL = 1.7; this.cat.lean = -.16; this.cat.eyes = 'happy'; const t1 = this.t + .1; yield () => this.t > t1 && (this.t > t1 + .4 || !this.blocked(f));
      const p = { x: f.x, y: f.y }, top = { x: this.tip().x + 6, y: this.ys + 22 }, d = f.fl > 0 ? 1 : -1, T = clamp(.24 + Math.hypot(p.x - top.x, p.y - top.y) / 760, .34, .66); this.load.to = 1; fx('creel', { v: .3 });
      yield* tween(T, q => { const e = ease.in(q); f.x = lerp(p.x, top.x, ex(q)) + Math.sin(q * 16) * 7 * (1 - q); f.y = lerp(p.y, top.y, e * .8 + q * .2); f.r = d * lerp(0, 1.2, ease.out(q)) + Math.sin(q * 22) * .12; const b = this.mouth(f); L.x = b.x; L.y = b.y; if (Math.random() < .3) this.bubbles(f.x, f.y + 14, 1); });
      // 水から とびだす
      this.load.to = 0; this.load.v = -7; this.splash(f.x, 1.5); fx('cspl', { v: .5, rate: 1.08 }); f.st = 'air'; f.vy = -430; f.vx = (W + 18 - f.x) / .95; f.w = d * 7; L.on = this.road = null; L.back = 1; this.cat.hop(.8); this.cat.aR = -1.45; this.cat.aL = 1.05; this.cat.lean = 0;
      this.act.run(this.letter(f)); yield .16;
    }
    this.rl = 0; yield .25; this.cat.eyes = 'open'; this.cat.look = null;
  }
  /** つり上げる道。ほかの魚が いちばん少ない曲がり方をえらぶ */
  way(f, z) {
    let best = 1e9, r; for (const e of [ease.io, ease.in, ease.out]) { const L = Array.from({ length: 11 }, (_, i) => ({ x: lerp(f.x, z.x, e(i / 10)), y: lerp(f.y, z.y, ease.in(i / 10) * .8 + i * .02) })); let c = e === ease.io ? 0 : 6; for (const o of this.near) if (o !== f && o.c != null) c += Math.max(0, 104 - Math.min(...L.map(q => Math.hypot(o.x - q.x, o.y - q.y)))); if (c < best) { best = c; r = e; this.road = L; } }
    for (const o of this.near) o.esc = null; return r;
  }
  /** つり上げる道から、どれだけ はなれているか */
  far(o, x, y) { let m = 1e9; for (const q of this.road) m = Math.min(m, Math.hypot(x - q.x, y - q.y)); return m - (o.pic ? 138 : 96); }
  /** 道の上にいる魚は、いちばん近い あいた所へ、さっとどく */
  dodge(o) {
    let m = 1e9; for (let i = 0; i < 24; i++) for (let h = 15; h < 230; h += 15) {
      const x = o.x + Math.cos(i * TAU / 24) * h, y = o.y + Math.sin(i * TAU / 24) * h; if ((x < EDGE(o) || x > W - EDGE(o)) && o.in || y < this.y0 - 12 || y > this.y1 + 16) continue;
      let c = h + Math.max(0, -this.far(o, x, y)) * 5; for (const q of this.near) if (q !== o && q.st === 'swim') { const [A, B] = this.span(o, q), p = q.esc || q; c += Math.max(0, 1.05 - Math.hypot((x - p.x) / A, (y - p.y) / B)) * 320; } if (c < m) { m = c; o.esc = { x, y }; }
    }
  }
  blocked(f) { return this.near.some(o => o !== f && o.st && this.road.some(q => q.y < f.y + 20 && Math.hypot(o.x - q.x, o.y - q.y) < (o.pic ? 118 : 80))); }
  mouth(f) { const s = f.s * .92, x = -46 * f.fl * s, y = 6 * s, c = Math.cos(f.r), n = Math.sin(f.r); return { x: f.x + x * c - y * n, y: f.y + x * n + y * c }; }
  *letter(f) {
    yield .13; const c = f.c, from = { x: f.x, y: f.y };
    if (f.boot) { yield* this.boot(f); return; }
    if (f.pic) { f.free = 1; if (f.good) { this.lv.win(this.clean); this.co.run(this.linked(f)); } else yield* this.wrongPic(f, from); return; }
    f.c = ''; const t = this.need().find(t => t.c === c), cur = t || this.turn()[0] || this.tiles.find(t => !t.got) || this.tiles[0]; if (!cur) return;
    const o = { c, x: from.x, y: from.y, s: .8, r: 0 }; this.fly.push(o); if (t) t.fly = 1; const quiet = talkLeft() < .25; if (quiet && (t || !this.done)) follow(kv(c), .3); const b = { x: cur.x, y: this.ty }; const a = { ...from };
    yield* tween(.42, q => { const e = arc(a, b, ease.io(q), 46); o.x = e.x; o.y = e.y; o.s = lerp(.8, 1, q) * (1 + Math.sin(q * 3.14) * .5); o.r = (1 - q) * -.5 + Math.sin(q * 6.28) * .2; });
    if (t && this.lv.n === 2 && this.tiles.some(q => q.i < t.i && !q.got)) {
      // まだ番でない字は、うすい色で、番が来るまで待つ
      o.gone = 1; t.fly = 0; t.early = 1; t.sw.v = 4; t.h.v = -70; fx('stick', { v: .35 }); step('mbox', 6, .35); this.idle.touch(); this.stock(); yield .3; const n = this.turn()[0]; if (n) { n.sw.v = 7; n.h.v = -110; step('mbox', 4, .4); }
    } else if (t) {
      o.gone = 1; t.fly = 0; this.fill(t); if (!quiet) follow(kv(c), 1); this.miss = 0; this.idle.touch(); this.stock();   // つった時に言葉を読んでいたら、はまる時に音を言う
      for (let n; (n = this.tiles.find(q => !q.got)) && n.early;) { yield Math.max(.42, talkLeft()); this.fill(n); follow(kv(n.c), .6); }
      if (this.tiles.every(q => q.got) && !this.done) { this.done = true; this.ready = false; this.co.run(this.finish()); }
    } else {
      // ちがう字は、札にぶつかって、水に落ちる
      cur.sw.v = 7; cur.h.v = 60; fx('boing', { v: .34, rate: 1.25 }); step('mari', 1, .4); this.miss++; this.clean = false; if (this.miss === 2) this.lv.miss(); this.cat.look = { x: cur.x, y: this.ty }; this.cat.mouth = 'O'; this.act.run((function* () { yield .5; this.cat.mouth = null; }).bind(this)()); const x0 = o.x, vx = rnd(40, 90) * (x0 > W / 2 ? -1 : 1); let vy = -180;
      for (let q = 0; o.y < this.ys + 6; q += .016) { vy += 760 * .016; o.y += vy * .016; o.x += vx * .016; o.r += .11; yield .016; } o.gone = 1; this.splash(o.x, .5); fx('plop', { v: .4 }); this.bubbles(o.x, this.ys + 20, 5); this.stock(); if (!cur.got && talkLeft() < .02) { speak(kv(cur.c)); cur.h.v = -80; }   // さがす音を、もういちど
    }
  }
  /** 札に、字がはまる */
  fill(t) { t.got = true; t.early = 0; t.pop.x = 1.5; t.pop.to = 1; t.sw.v = rnd(3, 5) * (Math.random() < .5 ? 1 : -1); t.h.v = -120; step('bell', 4 + this.tiles.filter(q => q.got).length, .5); fx('stick', { v: .5 }); this.fx.ring(t.x, this.ty, 44, '#FFF3B0', { w: 5 }); this.fg.confetti(t.x, this.ty, 6, .55); }
  *wrongPic(f, from) { follow('wd_' + f.pic[1], 1); const end = this.tiles.at(-1); this.miss++; this.clean = false; if (this.miss === 2) this.lv.miss(); if (end) { end.sw.v = 7; } fx('boing', { v: .34, rate: 1.2 }); this.cat.mouth = 'O'; this.fx.kana(f.pic[0][0], f.x, this.ys - 80, 46, '#8A63B5'); yield .7; this.cat.mouth = null; if (end) { yield () => !talkLeft(); follow(kv(end.c), 1); step('bell', 6, .4); end.h.v = -90; } }
  *finish() {
    const w = this.word, p = this.pic; yield .32; this.lv.win(this.clean); yield () => talkLeft() < .05;
    for (const t of this.tiles) { t.h.v = -170; t.sw.v = 3; step('bell', 5 + t.i, .42); yield .13; } follow('wd_' + w[1], .6); p.sq.v = 10; this.cl.v = 60; this.fg.confetti(p.x, this.cy - 30, 16, 1); fx('tada', { v: .36 }); this.cat.eyes = 'happy'; this.cat.hop(1); this.fish.forEach(f => f.sq.v += 4); yield .5;
    const act = this['a_' + w[3]] || this.a_grow; yield* act.call(this, p, w); yield .3; for (const f of this.fish) if (f.c && f.st === 'swim') f.dash = .4;
    this.cat.eyes = 'open'; if (this.seals.length < 4) { const j = this.seals.length; if (this.pic === p && !p.gone && !p.under && p.y < this.ys && p.x > -20 && p.x < W + 20 && (p.a ?? 1) > .5) { const a = { x: p.x, y: p.y }, s0 = p.s; p.on = 0; p.fly = 1; fx('swishD', { v: .3, rate: 1.2 }); yield* tween(.42, q => { const e = arc(a, this.slot(j), ease.io(q), 46); p.x = e.x; p.y = e.y; p.s = lerp(s0, s0 * .3, q); p.r = q * TAU; }); } this.seals.push({ w, sq: sp(0) }); this.seals.at(-1).sq.v = 12; this.bob.v += 50; fx('stick', { v: .5 }); step('bell', 4 + j * 2, .5); }
    this.pic && (this.pic.gone = 1);
    if (this.chain) { this.chain && this.co.run(this.shiri(w)); return; }
    for (const t of this.tiles) { t.drop = 1; yield .07; } yield* this.after();
  }
  *after() { this.old = this.tiles; this.first = false; yield .4; if (this.seals.length > 3) yield* this.voyage(); if (this.n % (this.lv.n === 2 ? 2 : 3) === 0 || app.session?.said) { if (app.breath()) return; yield () => !talkLeft(); } this.co.clear(); this.round(); }

  slot(j) { return { x: this.bx - 57 + j * 39, y: this.ys - 14 + this.bob.x - this.lift }; }
  /** 4つはれたら、くじらが舟をもちあげて、はった絵を潮でふきあげる。1つずつ、名前をもう1度。くじらにさわると、つぎの絵がすぐ出る */
  *voyage() {
    const c = this.cat, w = this.whale = { x: this.bx + 24, y: this.ys + 290, sq: sp(0), t: 0, jet: 0 }, P_ = () => [c, this.pas].filter(Boolean); this.vis.forEach(v => v.a > 0 && (v.g = 1)); for (let i = 0; i < 3; i++) { note('cello', [36, 38, 43][i], { v: .42, dur: .5 }); this.bob.v += 46; this.bubbles(w.x + rnd(-90, 110), this.ys + 190, 7); for (const f of this.fish) if (f.st === 'swim') f.dash = 1; yield .22; }
    for (const a of P_()) { a.mouth = 'O'; a.aL = 1.6; } fx('cspl', { v: .6, rate: .72 }); yield* tween(.85, q => { w.y = lerp(this.ys + 290, this.ys - 14, ease.back(q)); }); this.splash(w.x + 160, 1.8); this.splash(14, 1.2); for (const a of P_()) { a.mouth = 'Laugh'; a.eyes = 'happy'; a.hop(.8); } yield .2;
    w.jet = this.t; for (let i = 0; this.seals.length; i++) { const q = this.seals.shift().w; w.sq.v = 9; fx('splash', { v: .45, rate: 1.2 }); step('bell', 5 + i, .45); for (const a of P_()) a.hop(.7); this.act.run(this.blow(q, i)); yield .22; const n = follow('wd_' + q[1], 1), t1 = this.t + Math.max(.62, n + .05); w.go = 0; yield () => w.go || this.t > t1; }
    yield 1.1; w.jet = 0; yield .35; fx('swishD', { v: .4, rate: .8 }); yield* tween(.75, q => { w.y = lerp(this.ys - 14, this.ys + 330, ease.in(q)); }); this.whale = null; fx('cspl', { v: .5 }); this.splash(this.bx - 60, 1.4); this.splash(this.bx + 110, 1.6); this.bob.v += 230; this.hull = (this.hull + 1) % 3; for (const a of P_()) { a.mouth = null; a.eyes = 'open'; a.aL = a === c ? 1.05 : .42; } speak(['yatta', 'sugoi']); yield .9;
  }
  *blow(q, i) {
    const w = this.whale, k = q[2].slice(2); if (q[2].startsWith('a:') && this.pas === this.beasts[k]) { this.pas.hop(1.4); return; } const s1 = this.fit(q[2]) * .8, p = { n: q[2], x: w.x + 58, y: w.y - 84, s: s1 * .4, r: 0, sq: sp(0), a: 1 }, x0 = p.x, y0 = p.y, x1 = W * [.7, .34, .84, .52][i % 4], y1 = this.cy + [34, 6, 90, 52][i % 4]; this.sky.push(p);
    yield* tween(.6, u => { p.x = lerp(x0, x1, u); p.y = lerp(y0, y1, ease.out(u)); p.s = lerp(s1 * .4, s1, u); p.r = Math.sin(u * 9) * .3 * (1 - u); }); p.sq.v = 8; const t0 = 1.5; yield* tween(t0, u => { p.y = y1 + Math.sin(u * 9) * 5; p.r = Math.sin(u * 7) * .1; }); yield* tween(.75, u => { p.y = lerp(y1, this.ys + 6, u * u); p.r = u * 2.6 * (i % 2 ? 1 : -1); }); this.splash(p.x, 1); fx('cblub', { v: .5, rate: 1 + i * .1 }); this.bubbles(p.x, this.ys + 40, 6); p.gone = 1;
  }

  // ---- たまに来る、お客さん。文字とは関係なく、さわると何かが起きる
  visit(k) {
    const d = Math.random() < .5 ? 1 : -1; if (k === 'kani') this.vis.push({ k, x: d > 0 ? -40 : W + 40, y: V.h - 40 - V.bot * .4, d, v: 32, vy: 0, h: 0, sq: sp(0), t: 0, a: 1 });
    if (k === 'kurage') for (let i = 0; i < 3; i++) this.vis.push({ k, x: 70 + i * 124 + rnd(-20, 20), y: V.h + 40 + i * 46, v: 25, sq: sp(0), t: rnd(6), g: 0, a: 1, i });
    if (k === 'boot' && !this.fish.some(f => f.boot)) this.spawn('', 0, { boot: 1, k: 0, ty: this.y1 + 10, y: this.y1 + 10, s: 1, v: 26 }); if (k === 'box' && !this.box) this.box = { x: 288, y: V.h - 64 - V.bot * .4, o: 0, s: sp(.1), t: 0, wait: 1, a: 1 };
  }
  visitors(dt) {
    if (this.ready && !this.whale && (this.vt -= dt) < 0) { this.vt = rnd(15, 24); this.visit(this.vb.next()); }
    for (const v of this.vis) {
      v.t += dt; spring(v.sq, 0, 3.2, .2, dt);
      if (v.k === 'kani') { v.run = Math.max(0, (v.run || 0) - dt); v.x += v.d * v.v * (v.run ? 4.6 : 1) * dt; v.vy += 640 * dt; v.h = Math.min(0, v.h + v.vy * dt); if (v.h === 0) v.vy = 0; if (v.x < -60 || v.x > W + 60) v.gone = 1; }
      else { v.y -= v.v * (1 + .9 * Math.sin(v.t * 2.4)) * (1 + v.g) * dt; v.x += Math.sin(v.t * .7 + v.i) * 9 * dt; v.g -= v.g * dt * 1.1; if (v.y < this.ys + 100) v.a -= dt * 1.4; if (v.a <= 0) v.gone = 1; }
    } this.vis = this.vis.filter(v => !v.gone);
    const b = this.box; if (b?.wait) { b.t += dt; if (b.t % 2.2 < dt) b.s.v = 3.4; if (b.t > 16 && (b.a -= dt * 2) <= 0) this.box = null; }
  }
  tapVis(x, y) {
    const v = this.vis.find(v => Math.hypot(v.x - x, v.y + (v.h || 0) - 8 - y) < 42); if (v) {
      v.sq.v = 10; this.bubbles(v.x, v.y - 10, 5); if (v.k === 'kani') { v.vy = -260; v.run = 1.3; v.d = x > v.x ? -1 : 1; for (const t of [0, .12]) fx('stick', { v: .5, rate: 1.4 + t, t }); step('mari', 3, .5); note('mari', 76, { v: .45, t: .12 }); }
      else { v.g = 1.8; [[60, 64, 67, 72], [62, 67, 69, 74], [64, 67, 72, 76]][v.i].forEach((m, i) => note('bell', m + 12, { v: .34, t: i * .075 })); } return true;
    }
    const b = this.box; if (b?.wait && Math.hypot(b.x - x, b.y - 8 - y) < 54) { this.act.run(this.open(b)); return true; }
  }
  *open(b) { b.wait = 0; b.a = 1; fx('stick', { v: .6 }); b.s.v = 7; yield .16; b.o = 1; b.s.v = 9; fx('tada', { v: .34 }); fx('sparkle', { v: .5 }); this.cat.look = b; this.cat.hop(.8); for (let i = 0; i < 12; i++) { this.bub.push({ x: b.x + rnd(-30, 30), y: b.y - 30, r: rnd(7, 12), v: rnd(70, 140), p: rnd(9), star: 1 }); step('bell', i, .24); yield .08; } yield 1.2; this.cat.look = null; yield* tween(.5, q => { b.a = 1 - q; }); if (this.box === b) this.box = null; }
  /** ながぐつが つれた！ つり人の頭に、すぽっ */
  *boot(f) {
    const c = this.cat; f.st = 'hat'; const a = { x: f.x, y: f.y }; c.mouth = 'O'; c.look = f; yield* tween(.6, q => { const e = arc(a, { x: c.x + 4, y: c.y - 118 * c.s + c.S.jump.x * c.s }, ease.io(q), 66); f.x = e.x; f.y = e.y; f.r = q * Math.PI * 3; }); f.gone = 1;
    const h = this.hat = { n: S + 'nagagutsu', s: .52, d: [0, -120, 1], sq: sp(0), t: 0, r: Math.PI }; h.sq.v = 9; c.squash(.28); c.eyes = 'shut'; c.look = null; fx('plop', { v: .6, rate: .8 }); fx('boing', { v: .3 }); for (let i = 0; i < 16; i++) this.drops.push({ x: c.x + rnd(-26, 26), y: c.y - 30, vx: rnd(-90, 90), vy: rnd(-160, 20), t: 0, s: rnd(.7, 1.2) });
    yield .75; c.eyes = 'happy'; c.mouth = 'Laugh'; if (this.pas) this.pas.mouth = 'Laugh'; for (let i = 0; i < 6; i++) { c.hop(.45); this.pas?.hop(.5); note('mari', [76, 79, 81, 79, 76, 84][i], { v: .42 }); yield .17; } yield .8; c.mouth = null; c.eyes = 'open'; if (this.pas) this.pas.mouth = null;
    if (this.hat === h) yield* this.wind();
  }
  /** かぶっている物が、風にとばされる。次の札に かさならないように */
  *wind() { const h = this.hat, c = this.cat; if (!h) return; this.hat = null; const up = /kasa/.test(h.n), a = up ? this.kasaAt(h.s) : this.headAt(h.d[0], h.d[1]), r = h.r || (up ? a.r : 0); if (up) c.aL = 1.05; const p = { n: h.n, ...a, s: h.s, r, sq: sp(0), a: 1, low: up }; this.sky.push(p); fx('swishU', { v: .35 }); c.look = p; if (up) { yield* tween(1.9, q => { p.x = a.x - q * q * 190; p.y = a.y - 120 * q + Math.sin(q * 9) * 12; p.r = r - Math.sin(q * 8) * .24; }); p.gone = 1; } else { yield* tween(.8, q => { const e = arc(a, { x: 268, y: this.ys + 6 }, q, 90); p.x = e.x; p.y = e.y; p.r = r + q * 7; }); p.gone = 1; this.splash(268, 1.1); fx('splash', { v: .4 }); } if (c.look === p) c.look = null; }

  // ---- 絵が動きだす
  *a_fly(p) { const x = p.x, y = p.y, up = /roketto|fuusen/.test(p.n); fx('swishU', { v: .5 }); if (up) { yield* tween(1.5, q => { p.x = x + Math.sin(q * 9) * 9 + q * 20; p.y = y - ease.in(q) * 330; p.s0 ??= p.s; if (Math.random() < .5) this.puff(p.x - 14, p.y + 46); }); return; } p.s0 = p.s; let k = 0; yield* tween(2.6, q => { const a = q * TAU * 1.15 - 1.6; p.x = x + Math.sin(a + 1.6) * 150 * (q < .85 ? 1 : 1) + (q > .8 ? (q - .8) * 900 : 0); p.y = y + 60 - Math.cos(a + 1.6) * 60 + Math.sin(q * 20) * 5; p.r = Math.sin(q * 9) * .16; const s = Math.floor(q * 9); if (s !== k) { k = s; step('mbox', 3 + s, .36); this.fg.add({ k: 'f', life: .8, x: p.x, y: p.y, draw: (g, o, u) => spr(g, 'home/star', o.x, o.y + u * 20, .5 * (1 - u), u * 3) }); } }); }
  *a_roll(p) { const x0 = p.x; yield* tween(.36, q => { p.x = lerp(x0, x0 + 40, q); p.y = lerp(this.py(p), this.ys - 26, q * q); p.r = q * 1.4; }); let x = p.x; for (let k = 0; k < 4; k++) { step('mari', 3 + k * 2, .55); fx('boing', { v: .22, rate: 1 + k * .12 }); this.splash(p.x, .7 - k * .1); this.bob.v += 60; const x1 = x + 62, h = 118 - k * 22, r = p.r; yield* tween(.44 - k * .04, q => { p.x = lerp(x, x1, q); p.y = this.ys - 26 - Math.sin(q * 3.14) * h; p.r = r + q * 2.4; }); x = x1; } }
  *a_eat(p) {
    const c = this.cat; c.look = p; c.mouth = 'A'; c.open = 1; const a = { x: p.x, y: p.y }, s = p.s; yield* tween(.55, q => { const e = arc(a, { x: c.x + 6, y: c.y + 30 }, ease.io(q), 30); p.x = e.x; p.y = e.y; p.s = lerp(s, s * .62, q); p.r = q * .3; });
    for (let k = 0; k < 4; k++) { c.mouth = k % 2 ? 'A' : 'U'; c.squash(.12); p.s *= .72; fx(k % 2 ? 'pop' : 'pop2', { v: .4, rate: 1.1 + k * .06 }); step('mari', 2 + k, .4); this.crumb(c.x + 4, c.y + 14); yield .2; } p.gone = 1; c.mouth = 'Laugh'; c.eyes = 'happy'; c.hop(1); speak('oishii'); yield 1; c.mouth = null; c.look = null;
  }
  *a_wear(p) { const c = this.cat, hat = p.n.split('_')[1], a = { x: p.x, y: p.y }, s = p.s, d = { megane: [0, -4, .56], boushi: [0, -96, .82], kasa: [0, 0, 1.28] }[hat], u = hat === 'kasa', at = () => u ? this.kasaAt(s * d[2]) : this.headAt(d[0], d[1]); if (u) c.aL = LIFT; yield* tween(.6, q => { const e = arc(a, at(), ease.io(q), 50); p.x = e.x; p.y = e.y; p.s = lerp(s, s * d[2], q); p.r = Math.sin(q * Math.PI * 2) * .3 + (u ? at().r * q : 0); }); p.gone = 1; this.hat = { n: p.n, s: s * d[2], d, sq: sp(0), t: 0 }; this.hat.sq.v = 8; c.squash(.2); fx('pop', { v: .5 }); step('bell', 8, .5); c.hop(1.1); yield .5; c.eyes = 'happy'; c.mouth = 'Smile'; yield .9; c.mouth = null; }
  *a_friend(p) {
    const k = p.n.slice(2), b = k === crew ? null : this.beasts[k], a = { x: p.x, y: p.y }; if (!b) { yield* this.a_grow(p); return; } if (this.pas) { const o = this.pas; this.pas = null; this.act.run(this.dive(o)); yield .3; }
    b.x = p.x; b.y = p.y; b.s = p.s; b.aL = 2; b.aR = -2; b.mouth = 'Laugh'; b.eyes = 'happy'; p.gone = 1; this.jumper = b; fx('swishD', { v: .4 }); yield* tween(.55, q => { const e = arc(a, { x: this.bx - 52, y: this.ys - 8 - 226 * .34 }, ease.io(q), 40); b.x = e.x; b.y = e.y; b.s = lerp(p.s, .34, q); }); this.jumper = null; this.pas = b; b.squash(.3); this.bob.v += 190; this.tilt.v -= 1.6; this.splash(this.bx - 80, .8); this.splash(this.bx + 90, .8); fx('splash', { v: .4 }); step('mari', 6, .5); this.cat.hop(1.2); yield .9; b.mouth = null; b.aL = .42; b.aR = -.42; b.eyes = 'open';
  }
  *dive(b) { const a = { x: b.x, y: b.y }; this.jumper = b; b.eyes = 'happy'; b.aL = 2.6; b.aR = -2.6; yield* tween(.6, q => { const e = arc(a, { x: -46, y: this.ys + 30 }, q, 70); b.x = e.x; b.y = e.y; }); this.splash(10, 1); fx('splash', { v: .4 }); if (this.jumper === b) this.jumper = null; }
  *a_sky(p) { const x = p.x, y = p.y, s = p.s, n = this.sky.filter(q => q.stay).length; if (p.n === 'tsu/w_niji') { fx('sparkle', { v: .5 }); p.gone = 1; const o = { n: p.n, x: W / 2, y: this.ys - 64, s: .1, r: 0, a: .95, stay: 1, back: 1 }; this.sky = this.sky.filter(q => q.n !== p.n); this.sky.push(o); yield* tween(1.3, q => { o.s = 3.3 * ease.back(q); }); return; } if (this.th !== 3) this.theme(3); fx('sparkle', { v: .5 }); const pos = [[40, 66], [352, 62], [92, 30], [300, 24]][n % 4]; yield* tween(1, q => { const e = arc({ x, y }, { x: pos[0], y: this.cy + pos[1] }, ease.io(q), 30); p.x = e.x; p.y = e.y; p.r = q * TAU; p.s = lerp(s, s * .5, q); }); p.gone = 1; this.sky.push({ n: p.n, x: p.x, y: p.y, s: p.s, r: 0, stay: 1, tw: 1 }); for (let i = 0; i < 6; i++) { step('mbox', 5 + i, .3); yield .09; } yield .6; }
  *a_swim(p) { const a = { x: p.x, y: p.y }, s = p.s; yield* tween(.6, q => { const e = arc(a, { x: 236, y: this.ys + 26 }, q, 60); p.x = e.x; p.y = e.y; p.r = q * 1.2; }); this.splash(p.x, 1.3); fx('splash', { v: .5 }); p.under = 1; yield* tween(2.2, q => { p.x = 236 + Math.sin(q * 7) * 40 - q * 330; p.y = this.ys + 40 + Math.sin(q * 3.14) * 150; p.r = Math.sin(q * 12) * .16; if (Math.random() < .12) this.bubbles(p.x + 30, p.y, 2); }); }
  *a_walk(p) { const y = p.y, a = { x: p.x, y }; yield* tween(.5, q => { const e = arc(a, { x: 252, y: this.ys - 34 }, q, 44); p.x = e.x; p.y = e.y; }); this.splash(p.x, .9); for (let i = 0; i < 7; i++) { const x = p.x; step('mari', 2 + (i % 2) * 2 + (i >> 1), .4); this.splash(x, .28); yield* tween(.2, q => { p.x = x + 34 * q; p.y = this.ys - 34 - Math.sin(q * 3.14) * 16; p.r = Math.sin(q * 6.28) * .1 * (i % 2 ? 1 : -1); }); } }
  *a_drive(p) { const a = { x: p.x, y: p.y }; yield* tween(.55, q => { const e = arc(a, { x: 230, y: this.ys - 34 }, q, 40); p.x = e.x; p.y = e.y; p.r = q * .1; }); this.splash(p.x, 1); fx('splash', { v: .35 }); this.bob.v += 90; yield* tween(.24, q => { p.x = 230 - q * 24; }); note('brass', 67, { v: .3, dur: .16 }); note('brass', 71, { v: .3, dur: .16 }); yield .2; note('brass', 67, { v: .3, dur: .3 }); note('brass', 71, { v: .3, dur: .3 }); const x = p.x; yield* tween(1.2, q => { p.x = x + ease.in(q) * 290; p.y = this.ys - 34 + Math.sin(q * 26) * 2.4; p.r = -.05 * q; if (Math.random() < .5) this.splash(p.x - 40, .25); }); }
  *a_hatch(p) { for (let i = 0; i < 3; i++) { p.wob.v = i % 2 ? 9 : -9; fx('stick', { v: .5, rate: 1.2 + i * .1 }); step('mari', 1 + i, .4); yield .36; } p.n = P + 'hiyoko'; p.s = this.fit(p.n); p.y = this.py(p); p.sq.v = 14; fx('pop', { v: .6 }); this.fg.confetti(p.x, p.y, 16, .9); fx('chirp0', { v: .5 }); this.cl.v = 80; yield .7; yield* this.a_fly(p); }
  *a_spin(p) { fx('swishU', { v: .4 }); const x0 = p.x; let k = 0; yield* tween(1.9, q => { p.spin = Math.cos(q * q * 0 + (1 - (1 - q) ** 2) * 60); p.x = x0 + Math.sin(q * 8) * 46 * q; p.r = Math.sin(q * 30) * .08 * q; const s = Math.floor(q * 8); if (s !== k) { k = s; step('mbox', 10 - s, .34); } }); p.spin = 1; yield* tween(.3, q => { p.r = q * 1.2; }); fx('boing', { v: .3 }); yield .4; }
  *a_ring(p) { const T = /tokei/.test(p.n) ? [[79, 0], [76, .16], [79, .32], [76, .48], [79, .64], [76, .8], [84, 1.1]] : [[67, 0], [67, .18], [67, .36], [72, .54], [76, .78], [79, 1.02], [84, 1.26]], inst = /tokei/.test(p.n) ? 'bell' : /piano/.test(p.n) ? 'piano' : 'brass'; let t = 0; for (const [m, at] of T) { yield at - t || .001; t = at; note(inst, m, { v: .5, dur: .3 }); p.sq.v = 6; p.wob.v = rnd(-5, 5); this.fx.kana(pick(['♪']) === '♪' ? '・' : '', 0, 0, 1); this.noteUp(p.x + 40, p.y - 20); this.cat.hop(.5); } yield .7; }
  *a_grow(p) { const s = p.s, H = p.n.startsWith('a:') ? (p.n === 'a:rabbit' ? 424 : 336) : rect(p.n)[3], m = clamp((this.cy + 14) / (H * s), 1.12, 1.55); fx('swishU', { v: .4 }); yield* tween(.5, q => { p.s = lerp(s, s * m, ease.back(q)); p.y = this.py(p) + 8; }); for (let i = 0; i < 4; i++) { p.wob.v = i % 2 ? 7 : -7; p.sq.v = 6; step('mari', 3 + i, .45); this.cl.v = 40; yield .24; } yield* tween(.3, q => { p.s = lerp(s * m, s, ease.io(q)); p.y = this.py(p); }); }
  *a_rain(p) { const y = p.y, x0 = p.x; yield* tween(.6, q => { p.x = lerp(x0, this.bx + 20, ease.io(q)); p.y = lerp(y, this.cat.y - 150, ease.io(q)); }); fx('shaker', { v: .3 }); this.cat.eyes = 'shut'; for (let i = 0; i < 26; i++) { this.drops.push({ x: p.x + rnd(-34, 34), y: p.y + 60, vx: 0, vy: 160, t: 0, s: 1, rain: 1 }); if (i % 4 === 0) step('mbox', rnd(3, 10) | 0, .25); yield .06; } this.cat.squash(.2); this.cat.hop(.6); this.cat.eyes = 'happy'; yield .5; }
  *a_key(p) { const b = { n: 'tsu/box0', x: 292, y: V.h - 60 }, a = { x: p.x, y: p.y }; this.box = { x: 292, y: V.h - 64 - V.bot * .4, o: 0, s: sp(1) }; this.box.s.v = 5; this.splash(292, 1); yield* tween(.7, q => { const e = arc(a, { x: 292, y: this.box.y - 12 }, ease.io(q), 40); p.x = e.x; p.y = e.y; p.r = q * 2; if (p.y > this.ys) p.under = 1; }); fx('stick', { v: .6 }); yield .25; p.gone = 1; this.box.o = 1; this.box.s.v = 9; fx('tada', { v: .4 }); fx('sparkle', { v: .5 }); for (let i = 0; i < 12; i++) { this.bub.push({ x: 292 + rnd(-30, 30), y: this.box.y - 30, r: rnd(6, 11), v: rnd(60, 130), p: rnd(9), star: 1 }); step('bell', i, .22); yield .07; } yield .8; const o = this.box; yield* tween(.4, q => { o.a = 1 - q; }); this.box = null; }
  *a_cut(p) { const y = p.y, x = p.x; for (const t of [...this.tiles].reverse()) { yield* tween(.22, q => { p.x = lerp(p.x, t.x, ease.io(q)); p.y = lerp(p.y, this.ty - 52, ease.io(q)); }); p.wob.v = 8; fx('stick', { v: .6, rate: 1.5 }); note('mari', 84 - t.i * 3, { v: .5 }); t.drop = 1; yield .14; } this.cat.mouth = 'O'; yield .6; this.cat.mouth = null; }

  // ---- 水しぶき、あわ
  splash(x, v = 1) { for (let i = 0; i < 9 * v + 3; i++) { const a = -Math.PI / 2 + rnd(-.85, .85), q = rnd(130, 330) * Math.sqrt(v); this.drops.push({ x: x + rnd(-8, 8) * v, y: this.ys + 2, vx: Math.cos(a) * q, vy: Math.sin(a) * q, t: 0, s: rnd(.6, 1.25) * (.6 + v * .4) }); } this.fg.ring(x, this.ys + 4, 46 * Math.sqrt(v) + 8, '#F4FCFA', { sy: .22, w: 5, life: .8 }); if (this.drops.length > 90) this.drops.splice(0, this.drops.length - 90); }
  bubbles(x, y, n) { for (let i = 0; i < n; i++) this.bub.push({ x: x + rnd(-26, 26), y: y + rnd(-14, 14), r: rnd(3, 8.5), v: rnd(46, 96), p: rnd(9) }); if (this.bub.length > 60) this.bub.splice(0, this.bub.length - 60); }
  puff(x, y) { this.fg.add({ k: 'f', life: .7, x, y, draw: (g, o, u) => { g.save(); g.globalAlpha *= .8 * (1 - u); spr(g, 'home/cloud1', o.x, o.y + u * 26, .14 + u * .16); g.restore(); } }); }
  crumb(x, y) { for (let i = 0; i < 4; i++) this.fg.add({ k: 'f', life: .5, x, y, vx: rnd(-90, 90), vy: rnd(-120, -30), n: 'ui/conf' + (Math.random() * 8 | 0), step: (p, dt) => { p.vy += 500 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }, draw: (g, p) => spr(g, p.n, p.x, p.y, .4) }); }
  noteUp(x, y) { this.fg.add({ k: 'f', life: 1, x: x + rnd(-20, 20), y, n: 'ui/i_note', draw: (g, p, u) => { g.save(); g.globalAlpha *= 1 - u * u; spr(g, 'ui/i_note', p.x + Math.sin(u * 6) * 10, p.y - u * 70, 1, Math.sin(u * 7) * .3); g.restore(); } }); }
  /** 朝・夕方・夜。前の色の上に、新しい色を 0.8秒かけて重ねる（夜から昼へも、一度に明るくならないように） */
  theme(i) { for (const c of this.was || []) if (c) c.width = 0; this.was = [this.dSky, this.dSea, this.dOka]; this.wth = this.th; this.th = i; this.dSky = this.dSea = this.dOka = null; const T = THEMES[i]; if (T) { this.dSky = dyed('tsu/sky', i === 3 ? ['#5C6CB4', '#8C9AD8'] : ['#F6BCD6', '#FFCDB4', '#FFE2BC'], .7, i === 3 ? 0 : .6); const c = i === 3 ? ['#8794D6', '#7484CC'] : ['#F6E6F2', '#D8CCF0']; this.dSea = dyed('tsu/sea', c, .7); this.dOka = dyed('tsu/oka', c, .7); } this.thA = 0; }

  down(f) {
    this.nud.touch(this.idle); this.idle.touch(); const { x, y } = f;
    const wh = this.whale; if (wh && y > this.ys - 210 && y < this.ys + 90) { wh.sq.v = 8; wh.go = 1; this.bob.v += 60; for (let i = 0; i < 9; i++) this.drops.push({ x: wh.x + 58, y: wh.y - 82, vx: rnd(-90, 90), vy: rnd(-520, -300), t: 0, s: rnd(.9, 1.7) }); fx('splash', { v: .35, rate: 1.2 }); step('bell', rnd(4, 10) | 0, .4); return; }
    if (y > this.ys + 26) {
      if (this.tapVis(x, y)) return;
      if (this.kai && Math.hypot(x - this.kai.x, y - V.h - this.kai.y + 6) < 34 && this.lv.n > 1) { this.kai.o.to = this.kai.o.to ? 0 : 1; this.kai.o.v = 8; fx('pop2', { v: .4 }); note('bell', 84, { v: .3 }); this.bubbles(this.kai.x, V.h + this.kai.y - 10, 6); return; }
      const L = this.fish.filter(q => q.st === 'swim' && !q.exit).map(q => [Math.hypot((q.x - x) * .8, q.y - y), q]).sort((a, b) => a[0] - b[0])[0], R = this.lv.n === 1 ? 170 : 58;
      if (L && L[0] < R && this.ready) { if (this.lv.n === 1 && L[0] > 60) { this.bubbles(x, y, 6); } this.tapFish(L[1]); return; }
      this.bubbles(x, y, 9); fx('cblub', { v: .5, rate: rnd(.85, 1.3) }); note('harp', pick([72, 74, 76, 79, 81]), { v: .35 }); for (const q of this.fish) if (q.st === 'swim' && Math.hypot(q.x - x, q.y - y) < 130) { q.hx = clamp(q.hx + (q.x > x ? 60 : -60), 60, W - 60); q.tx = q.hx; q.dash = 1; }
      for (const d of this.dec) if (d.k && Math.abs(d.x - x) < 50 && y > V.h + d.y - 120) d.v.v += (d.x > x ? 1 : -1) * 90; return;
    }
    const c = this.cat; if (c.hit(x, y, 4)) { c.hop(.9); c.eyes = 'happy'; this.bob.v += 70; step('mari', 4, .5); this.act.run((function* () { yield .6; c.eyes = 'open'; }).bind(this)()); return; }
    if (this.pas?.hit(x, y, 2)) { this.pas.hop(1); step('mari', 6, .5); return; }
    const sl = this.seals.findIndex((q, j) => Math.hypot(this.slot(j).x - x, this.slot(j).y - y) < 22); if (sl >= 0) { this.seals[sl].sq.v = 9; step('bell', 4 + sl, .5); if (!this.done) follow('wd_' + this.seals[sl].w[1], .12); return; }
    const t = this.tiles.find(t => Math.abs(t.x - x) < 34 && Math.abs(this.ty - y) < 40); if (t) { t.sw.v += 6; t.h.v = -60; step('bell', 4 + t.i, .4); if ((t.got || this.lv.n < 3) && !this.done) follow(kv(t.c), .12); return; }
    const p = this.pic; if (p?.on && y < this.cy + 34) { p.wob.v = 7; p.sq.v = 7; this.cl.v = 60; step('mbox', 5, .5); if (!this.done) follow('wd_' + p.w[1], .12); return; }
    if (y > this.ys - 44) { this.splash(x, .8); this.bob.v += (Math.abs(x - this.bx) < 110 ? 120 : 30); fx('splash', { v: .25, rate: 1.3 }); step('harp', 5, .4); return; }
    this.fg.add({ k: 'f', life: .9, x, y, draw: (g, o, u) => spr(g, 'home/star', o.x, o.y + u * 34, .8 * (1 - u), u * 3) }); step('mbox', 4 + (x / W * 6 | 0), .4);
  }
  update(dt) {
    this.dt = dt; this.t += dt; const t = this.t; this.co.update(dt); this.act.update(dt); this.bgm?.update(); this.fx.update(dt); this.fg.update(dt); if (this.thA < 1) { this.thA = Math.min(1, this.thA + dt * 1.2); if (this.thA === 1) { for (const c of this.was || []) if (c) c.width = 0; this.was = null; } }
    spring(this.bob, Math.sin(t * 1.5) * 3.4, 1.1, .25, dt); spring(this.tilt, Math.sin(t * 1.1 + 1) * .022, 1.1, .2, dt); spring(this.load, this.load.to || 0, 4, .3, dt); spring(this.cl, 0, 2.2, .2, dt); spring(this.cx, this.cx.to, 1.4, .7, dt); spring(this.cw, this.cw.to, 1.4, .6, dt);
    const w = this.whale; if (w) { w.t += dt; spring(w.sq, 0, 2.6, .3, dt); if (w.jet) this.drops.push({ x: w.x + 58 + rnd(-8, 8), y: w.y - 82, vx: rnd(-66, 66), vy: rnd(-560, -420), t: 0, s: rnd(.9, 1.7) }); } this.lift = w ? Math.max(0, 84 - (w.y - this.ys)) : 0; this.visitors(dt); for (const q of this.seals) spring(q.sq, 0, 3.2, .24, dt);
    const c = this.cat, b = this.bob.x - this.lift; c.s = this.cs; c.x = this.bx + 22; c.y = this.ys - 8 - 226 * c.s + b; c.rot = this.tilt.x + (this.load.to ? -.08 : 0); if (this.hat?.n.endsWith('kasa')) c.aL = LIFT; c.update(dt); if (this.pas) { const p = this.pas; p.s += (.34 - p.s) * dt * 6; p.x = this.bx - 52; p.y = this.ys - 8 - 226 * p.s + b + this.tilt.x * -50; p.rot = this.tilt.x; p.update(dt); } if (this.jumper) this.jumper.update(dt);
    if (this.hat) { this.hat.t += dt; spring(this.hat.sq, 0, 3, .3, dt); }
    this.near = this.fish.filter(f => f.st === 'swim' || f.st === 'wait' || f.st === 'hook'); if (this.pic?.under) this.near.push({ x: this.pic.x, y: this.pic.y, exit: 1 });
    for (const f of this.fish) {
      spring(f.sq, 0, 3.4, .22, dt); if (f.st === 'swim') this.swim(f, dt); else if (f.st === 'wait') { if (this.L.on !== f) this.swim(f, dt); else f.t += dt; f.ph += dt * 16; f.g += (0 - f.g) * dt * 4; }
      else if (f.st === 'hook') f.ph += dt * 26;
      else if (f.st === 'air') { f.vy += 880 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.r += f.w * dt; f.ph += dt * 24; if (f.free) { f.s *= 1 - dt * 3; } if (f.vy > 0 && f.y > this.ys + 4) { this.splash(f.x, .9); fx('splash', { v: .34, rate: 1.2 }); f.gone = 1; } }   // 字をくれた魚は、とんで画面の右へ帰る。ほかの魚の字の上を通らないように
    }
    this.apart();
    this.fish = this.fish.filter(f => !f.gone); this.fly = this.fly.filter(f => !f.gone); this.sky = this.sky.filter(f => !f.gone); for (const s of this.sky) if (s.sq) spring(s.sq, 0, 3, .25, dt);
    for (const d of this.drops) { d.t += dt; d.vy += 760 * dt; d.x += d.vx * dt; d.y += d.vy * dt; } this.drops = this.drops.filter(d => d.vy < 0 || d.y < (d.rain ? this.ys - 60 : this.ys + 6));
    for (const q of this.bub) { q.y -= q.v * dt; q.p += dt * 3; q.x += Math.sin(q.p) * 14 * dt; } this.bub = this.bub.filter(q => q.y > this.ys + 10 && !q.gone); if (Math.random() < dt * .8) this.bub.push({ x: rnd(20, W - 20), y: V.h - 60, r: rnd(2.4, 5), v: rnd(30, 60), p: rnd(9) });
    const now = !this.ready || this.lv.n > 2 && !this.miss ? null : this.quiz ? this.tiles.at(-1) : this.turn()[0]; const upd = L => { for (const q of L) { q.g += ((q === now ? .8 + .2 * Math.sin(t * 4.2) : 0) - q.g) * Math.min(1, dt * 5); if (q === now && Math.sin(t * 2.1) > .995) q.h.v = -26; spring(q.y, q.drop ? 0 : 0, 2.6, .34, q.go || q.got ? dt : 0); spring(q.sw, Math.sin(t * 1.3 + q.i * .8) * .035, 1.3, .13, dt); spring(q.h, 0, 3, .22, dt); spring(q.pop, q.got ? 1 : 0, 4, .4, dt); if (q.drop) { q.vy = (q.vy || -60) + 900 * dt; q.dy = (q.dy || 0) + q.vy * dt; q.dr = (q.dr || 0) + dt * (q.i % 2 ? 2 : -2); if (!q.wet && this.ty + q.dy > this.ys) { q.wet = 1; this.splash(q.x, .6); fx('plop', { v: .35, rate: 1 + q.i * .1 }); } } } }; upd(this.tiles); if (this.old && this.old !== this.tiles) { upd(this.old); if (this.old.every(q => q.dy > 500 || q.wet || q.hide)) this.old = null; }
    const p = this.pic; if (p) { spring(p.sq, 0, 3.4, .24, dt); spring(p.wob, 0, 2.6, .18, dt); if (p.gone) this.pic = null; }
    for (const d of this.dec) spring(d.v, 0, 1.2, .16, dt); spring(this.kai.o, this.kai.o.to || 0, 3, .4, dt); if (this.box) spring(this.box.s, 1, 3, .3, dt);
    // 糸の先は、いつもは うきの下にゆれている
    const L = this.L; if (!L.on) { const q = this.tip(), k = Math.min(1, dt * 7); L.x += (q.x + Math.sin(t * 1.2) * 5 - L.x) * k; L.y += (this.ys + 48 + Math.sin(t * 1.6) * 3 - L.y) * k; }
    this.idle.update(dt); if (this.idle.t < 1) this.nag = 0; if (this.ready && !this.q.length && !this.L.on && this.idle.t > (NAG[this.nag] ?? 1e9)) { this.nag++; const g = this.turn()[0]; if (this.word && !this.quiz) { this.pic && (this.pic.sq.v = 6); speak('wd_' + this.word[1]); } if (g) g.sw.v = 5; }
  }
  // ---- 描く
  picture(g, p, a = 1) {
    if (!p || p.gone) return; const q = p.sq?.x * .05 || 0; if (p.n.startsWith('a:')) { const b = p.n.slice(2) === crew ? this.twin ||= new Actor(crew, { s: .4 }) : this.beasts[p.n.slice(2)]; if (!b) return; b.x = p.x; b.y = p.y; b.s = p.s * (1 + q * .5); b.rot = p.r + (p.wob?.x || 0) * .06; b.alpha = (p.a ?? 1) * a; b.update(this.dt); b.draw(g); b.alpha = 1; return; }
    const R = rect(p.n), dx = -(R[0] + R[2] / 2 - 4) * p.s; g.save(); g.translate(p.x, p.y); g.rotate(p.r + (p.wob?.x || 0) * .06); g.scale((1 + q) * (p.spin ?? 1), 1 - q); spr(g, p.n, dx, 0, p.s, 0, 1, 1, (p.a ?? 1) * a); g.restore();
  }
  drawFish(g, f) {
    if (f.boot) { const w = f.st === 'swim' ? Math.sin(f.t * 4.6) : 0; this.picture(g, { n: S + 'nagagutsu', x: f.x, y: f.y - Math.abs(w) * 13, s: .62, r: f.r + w * .16, sq: f.sq }); return; }
    const s = f.s * .92, q = f.sq.x * .045;
    if (f.pic) { if (f.free && f.good) return; const y = f.y + Math.sin(f.t * 1.6) * 4; g.save(); g.translate(f.x, y); g.rotate(f.st === 'air' ? 0 : Math.sin(f.t * 1.2) * .06); g.scale(1 + q, 1 - q); if (f.g > .02) glow(g, 0, 0, 62, '#FFF3B0', f.g * (.6 + .3 * Math.sin(this.t * 5))); spr(g, 'tsu/awaB', 0, 0, 1.04); g.restore(); this.picture(g, { n: f.pic[2], x: f.x, y: f.pic[2].startsWith('a:') ? y - 8 : y - 2, s: this.fit(f.pic[2]) * (f.pic[2].startsWith('a:') ? .58 : .62), r: 0 }); return; }
    const n = 'tsu/f' + (f.k === 7 && (f.big || f.st !== 'swim') ? '7b' : f.k), A = (f.st === 'hook' ? 9 : 5.5) * (1 + f.dash * .3), wave = u => { const v = f.fl > 0 || true ? u : 1 - u; return A * (.12 + v * v) * Math.sin(f.ph - v * 2.7); };
    g.save(); g.translate(f.x, f.y); g.rotate(f.r); g.scale(1 + q, 1 - q); if (f.g > .02) glow(g, 0, 0, 60, '#FFF3B0', f.g * (.65 + .3 * Math.sin(this.t * 5)));
    const sh = shade(n, 5); if (sh) { g.save(); g.globalAlpha *= f.st === 'air' ? .2 : .36; g.translate(3.5, 7 + wave(.5) * .6 * s); g.scale(s * f.fl, s); g.drawImage(sh.c, sh.x, sh.y, sh.w, sh.h); g.restore(); }
    bendX(g, n, 0, 0, s, f.fl, 9, wave); if (f.c && Math.abs(f.fl) > .06) { g.translate(3 * f.fl * s, 1.5 * s + wave(.42) * s); g.rotate(-f.r); /* 「く」が横になると「へ」に見えるので、字だけは いつも立てる */ g.scale(Math.min(1, Math.abs(f.fl)), 1); glyph(g, f.c, 0, 0, 39 * s * (f.k === 7 ? .96 : 1), INKC, .15); } g.restore();
  }
  tile(g, t, lit) {
    const y0 = this.cy + 14 + this.cl.x * .1, L = this.ty - y0, dr = t.dy || 0, y = t.y.x * (t.go ? 1 : 0); if (t.hide || !t.go && !t.got) return; g.save(); g.translate(t.x, y0 + dr); g.rotate(t.sw.x * .055 + (t.dr || 0)); g.translate(0, t.h.x * .1);
    if (lit) { g.translate(0, L + y); g.scale(t.k, t.k); if (t.g > .02) glow(g, 0, 0, 44, '#FFE27A', t.g); g.restore(); return; }
    if (!t.drop) { g.strokeStyle = 'rgba(92,72,80,.75)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -6); g.lineTo(0, L + y - 24 * t.k); g.stroke(); }
    g.translate(0, L + y); g.scale(t.k, t.k); spr(g, 'tsu/tile', 0, 0, 1.08);
    const sm = 1; if (!t.got && t.hint) glyph(g, t.c, 0, 3, 44, '#C9B79C', .12, .62); if (t.early) glyph(g, t.c, 0, 3, 44, '#EDB9AC', .15); else if (!t.got && !t.hint) { g.save(); g.globalAlpha *= .5 + t.g * .4; g.strokeStyle = t.g > .3 ? '#F0A03A' : '#C9AE86'; g.lineWidth = 2.4; g.setLineDash([5, 5]); g.beginPath(); g.roundRect(-18, -14, 36, 36, 8); g.stroke(); g.restore(); }
    if (t.pop.x > .02) { g.save(); g.translate(0, 3); const k = clamp(t.pop.x, 0, 2); g.scale(k, k); glyph(g, t.c, 0, 0, 46, t.want ? '#E2483D' : '#D8432F', .155); g.restore(); } g.restore();
  }
  draw(g) {
    const t = this.t, ys = this.ys, R = rect('tsu/sky'), S_ = rect('tsu/sea'), k = V.h - ys > 500 ? (V.h - ys + 20) / 520 : 1;
    // 空
    const A = this.thA ?? 1, mix = (i, f) => { if (A < 1) f(this.was?.[i], 1); f([this.dSky, this.dSea, this.dOka][i], A); }, am = k => (this.th === k ? A : 0) + (A < 1 && this.wth === k ? 1 - A : 0); g.fillStyle = this.th === 3 ? '#8F9BCF' : '#DDEFF3'; g.fillRect(0, 0, W, Math.max(0, ys - 440)); mix(0, (im, a) => { if (!im) { spr(g, 'tsu/sky', 0, ys + 8 - 452, 1, 0, 1, 1, a); return; } g.save(); g.globalAlpha *= a; g.drawImage(im, 0, ys + 8 - 452, 393, 452); g.restore(); });
    this.nA = am(3); if (am(2)) shine(g, 316, ys + 8 - 452 + 238, 132, '#FFE9A8', am(2) * .85);
    if (this.nA) { const a = this.nA, y = ys + 8 - 452; shine(g, 322, y + 204, 150, '#FFE3A0', a * .75); spr(g, 'home/moon', 332, y + 196, .84, -.12, 1, 1, a); STARS.forEach(([x, q, s], i) => spr(g, 'home/star', x, y + q, s * (1 + Math.sin(t * 1.6 + i * 2) * .12), i, 1, 1, a * .9)); }
    for (const s of this.sky) if (s.stay && s.back) spr(g, s.n, s.x, s.y, s.s, 0, 1, 1, .9);
    for (const s of this.sky) if (s.stay && !s.back) spr(g, s.n, s.x, s.y, s.s * (1 + Math.sin(t * 2 + s.x) * .06), Math.sin(t + s.x) * .1);
    band(g, 'tsu/wv0', -t * 9, ys - 7 + Math.sin(t * 1.1) * 2, 131, 1, 1.28);   // 縦に少しのばす。下のへりが、手前の波の谷から見えないように
    // 雲と、つるした札。耳の長い子が舟にいても字が読めるように、舟より手前。くじらに持ちあげられた時は、舟が手前
    const p = this.pic, up = this.lift > 2, kumo = () => {
      const cx = Math.sin(t * .5) * 3, cy = this.cy + Math.sin(t * .8) * 2.4 + this.cl.x * .1; g.save(); g.translate(cx, 0); if (this.old && this.old !== this.tiles) for (const q of this.old) this.tile(g, q); for (const q of this.tiles) this.tile(g, q); spr(g, 'tsu/cloud', this.cx.x, cy + 4, .78, 0, this.cw.x + Math.abs(this.cl.x) * .0006, 1 - Math.abs(this.cl.x) * .0012); g.restore();
      if (p && !p.under && p.on !== undefined || p && !p.under) { const y = p.y; if (p.on && Math.abs(p.y - this.py(p)) < 1) { p.y = y + (cy - this.cy); this.picture(g, { ...p, sq: p.sq, wob: p.wob, x: p.x + cx }); p.y = y; } else this.picture(g, p); }
    }; g.save(); g.translate(Math.sin(t * .5) * 3, 0); for (const q of this.tiles) this.tile(g, q, 1); g.restore();   // 札の光は、動物の耳や ぼうしに かぶらないように、舟のうしろ
    if (up) kumo();
    // 舟
    const b = this.bob.x - this.lift, r = this.tilt.x; if (this.whale) this.drawWhale(g); g.save(); g.translate(this.bx, ys - 22 + b); g.rotate(r); spr(g, 'tsu/boat_b', 0, 0, .98); g.restore();
    const kasa = this.hat?.n.endsWith('kasa'); if (this.pas) this.pas.draw(g); if (kasa) this.kasa(g); for (const s of this.sky) if (s.low) this.picture(g, s); this.cat.draw(g); this.rod(g); this.te.follow(); this.te.draw(g); if (this.hat && !kasa) this.wear(g);
    if (!up) kumo();
    g.save(); g.translate(this.bx, ys - 22 + b); g.rotate(r); spr(g, 'tsu/boat_f' + this.hull, 0, 0, .98); this.seals.forEach((q, j) => this.seal(g, q, -57 + j * 39, 8)); g.restore();
    // 海の中
    g.save(); g.beginPath(); g.rect(0, ys + 20, W, V.h); g.clip(); g.translate(0, ys + 4); g.scale(1, k); mix(1, (im, a) => { if (!im) { spr(g, 'tsu/sea', 0, 0, 1, 0, 1, 1, a); return; } g.globalAlpha = a; g.drawImage(im, 0, 0, 393, 540); g.globalAlpha = 1; }); g.restore();
    for (const q of this.gyo) { q.x += q.v * this.dt; if (q.x < -90) q.x = W + 90; if (q.x > W + 90) q.x = -90; spr(g, 'tsu/gyo', q.x, ys + (V.h - ys) * q.y + Math.sin(t * .8 + q.v) * 4, q.s, 0, q.v > 0 ? -1 : 1, 1, .85 - .4 * this.nA); }
    g.save(); g.beginPath(); g.rect(0, ys + 20, W, V.h); g.clip(); mix(2, (im, a) => { if (!im) { spr(g, 'tsu/oka', 0, V.h, 1, 0, 1, 1, a); return; } g.globalAlpha = a; g.drawImage(im, 0, V.h - 396, 393, 396); g.globalAlpha = 1; }); if (this.whale) this.drawWhale(g); g.restore();
    this.rays(g);
    for (const d of this.dec) if (d.y < -30) this.plant(g, d); spr(g, 'tsu/floor', 0, V.h); for (const d of this.dec) if (d.y >= -30) this.plant(g, d);
    const ka = this.kai; spr(g, ka.o.x > .5 ? 'tsu/kai1' : 'tsu/kai0', ka.x, V.h + ka.y, .84, 0, 1 + ka.o.v * .01, 1 - ka.o.v * .02); spr(g, 'tsu/hitode', this.hit.x, V.h + this.hit.y, .72, Math.sin(t * .7) * .12);
    const bx = this.box; if (bx) { if (bx.wait) glow(g, bx.x, bx.y, 64, '#FFF3B0', (.5 + .3 * Math.sin(t * 4)) * clamp(bx.a)); spr(g, bx.o ? 'tsu/box1' : 'tsu/box0', bx.x, bx.y, .9 * bx.s.x, bx.wait ? bx.s.v * .02 : 0, 1, 1, clamp(bx.a ?? 1)); }
    for (const v of this.vis) { const q = v.sq.x * .05; if (v.k === 'kani') this.picture(g, { n: S + 'kani', x: v.x, y: v.y + v.h - Math.abs(Math.sin(v.t * (v.run ? 22 : 8))) * 4, s: .56, r: Math.sin(v.t * (v.run ? 22 : 8)) * .09, sq: v.sq }); else { const u = Math.sin(v.t * 2.4), a = clamp(v.a); if (v.g > .05) shine(g, v.x, v.y, 96, '#F9B8D4', v.g * .5 * a); spr(g, 'tsu/kurage', v.x, v.y, .86, Math.sin(v.t * .8) * .1, 1 + u * .07 + q, 1 - u * .09 - q, a * .94); } }
    for (const q of this.bub) q.star ? spr(g, 'home/star', q.x, q.y, q.r / 14, q.p) : spr(g, 'tsu/awaB', q.x, q.y, q.r / 48);   // 字をかくさないように、あわは魚のうしろ
    for (const f of this.fish) if (f.st === 'swim' || f.st === 'wait') this.drawFish(g, f); if (p?.under) this.picture(g, p); this.line(g); for (const f of this.fish) if (f.st === 'hook') this.drawFish(g, f);
    band(g, 'tsu/wv1', t * 13, ys + 6 + Math.sin(t * 1.3 + 1) * 2, 131);
    this.fg.draw(g); for (const f of this.fish) if (f.st === 'air' || f.st === 'hat') this.drawFish(g, f); for (const d of this.drops) spr(g, 'tsu/dr', d.x, d.y, d.s, Math.atan2(d.vy, d.vx) + Math.PI / 2 + Math.PI, 1, 1, 1);
    if (this.jumper) this.jumper.draw(g); for (const s of this.sky) if (!s.stay && !s.low) this.picture(g, s); for (const o of this.fly) { g.save(); g.translate(o.x, o.y); g.rotate(o.r); g.scale(o.s, o.s); spr(g, 'tsu/tile', 0, 0, .92); glyph(g, o.c, 0, 2, 42, '#D8432F', .155); g.restore(); }
    this.fx.draw(g);
    this.hint(g);
  }
  /** お手本の手。★1 は、まねすれば進む。★2 は、先に「いま つる字」の札をさし、まだ止まっていたら その魚。★3・★4 は、2回まちがえるまで、魚の上を行き来するだけ */
  hint(g) {
    const w = this.whale, l = this.lv.n; if (w) { if (w.jet && l < 3) point(g, w.x + 60, w.y - 40, this.t - w.jet); return; } if (!this.ready || this.q.length) return; const now = this.turn()[0], free = l > 2 && this.miss < 2; if (now !== this.hk) { this.hk = now; this.nud.next(); }
    const N = l === 2 ? this.nud.ask(this.idle.t, this.first || this.miss > 0) : null, t = l === 2 ? N ? N[1] : -1 : this.idle.t - (l < 2 || this.first ? 1.5 : free ? 5 : 3); if (t < 0) { this.hs = null; return; }
    const ok = f => f.st === 'swim' && !f.exit && f.x > 40 && f.x < W - 40, card = this.quiz ? this.tiles.at(-1) : now; if (N?.[0] === 'look' && card) { point(g, card.x, this.ty + 10, t); return; }
    if (free) { const L = this.hs ||= shuffle(this.fish.filter(f => ok(f) && !f.boot)).slice(0, 4).sort((a, b) => a.x - b.x); sweep(g, L.map(f => [clamp(f.x, 40, W - 40), f.y + 16]), t); return; }
    const f = this.fish.find(f => ok(f) && f.good) || this.turn().map(q => this.fish.find(f => ok(f) && f.c === q.c)).find(Boolean);
    if (f) { f.stay = this.t + .3; const d = f.pic ? 30 : 21, low = f.y + d > V.h - 88; if (t % 2 < 1.5) point(g, f.x + 4, low ? f.y - d - 4 : f.y + d, t % 2, { down: low }); }   // 手がさしている魚は、その場で待つ
  }
  plant(g, d) { if (d.k) { const o = u => (Math.sin(this.t * 1.1 + d.p + u * 2) * 7 + d.v.x) * u * u, sh = shade(d.n, 4); if (sh) { g.save(); g.globalAlpha *= .3; g.translate(d.x + 4, V.h + d.y + 5); g.transform(d.s, 0, o(1) / sh.y * d.s, d.s, 0, 0); g.drawImage(sh.c, sh.x, sh.y, sh.w, sh.h); g.restore(); } bendY(g, d.n, d.x, V.h + d.y, d.s, false, 8, o, 1); } else spr(g, d.n, d.x, V.h + d.y, d.s); }
  /** さしこむ光 */
  rays(g) { const h = V.h - this.ys, a = 1 - .5 * this.nA; for (let i = 0; i < 4; i++) { const x = [70, 158, 236, 330][i] + Math.sin(this.t * .23 + i * 2) * 16; g.save(); g.translate(x, this.ys + 20); g.scale([.7, 1.1, .55, .9][i], h * [.62, .8, .55, .7][i] / 300); g.globalAlpha = a * (.34 + .16 * Math.sin(this.t * .5 + i * 1.7)); stamp(g, 'ray', -110, 0, 200, 300, q => { const l = q.createLinearGradient(0, 0, 0, 300); l.addColorStop(0, 'rgba(255,255,248,.75)'); l.addColorStop(1, 'rgba(255,255,248,0)'); q.fillStyle = l; q.beginPath(); q.moveTo(0, 0); q.lineTo(40, 0); q.lineTo(20, 300); q.lineTo(-90, 300); q.fill(); }); g.restore(); } }
  /** 頭の (dx, dy) が、いま画面のどこにあるか。Actor の place と headT と同じ順 */
  headAt(dx, dy) {
    const c = this.cat, S = c.S, s = c.s, h = S.hr.x, r = S.rot.x, y = (dx * Math.sin(h) + (dy - 72) * Math.cos(h) + 72 + S.hy.x - 222) * s * S.sy.x, x = (dx * Math.cos(h) - (dy - 72) * Math.sin(h) + S.hx.x) * s * S.sx.x - S.lean.x * y;
    return { x: c.x + x * Math.cos(r) - y * Math.sin(r), y: c.y + (222 + S.jump.x) * s + x * Math.sin(r) + y * Math.cos(r) };
  }
  /** ぼうし・めがね・ながぐつ。頭と同じ変形で描くので、体がかたむいても、ずれない */
  wear(g) {
    const h = this.hat, c = this.cat, S = c.S, s = c.s, z = h.s / s, q = h.sq.x * .04; g.save(); g.translate(c.x, c.y + (222 + S.jump.x) * s); g.rotate(S.rot.x); g.transform(1, 0, -S.lean.x, 1, 0, 0); g.scale(s * S.sx.x, s * S.sy.x); g.translate(S.hx.x, 72 + S.hy.x - 222); g.rotate(S.hr.x); g.translate(h.d[0], h.d[1] - 72); g.scale(z * (1 + q), z * (1 - q));
    if (h.r) { const b = this.boots ||= upside(h.n); g.drawImage(b.c, b.x - 4, b.y, b.w, b.h); } else { const R = rect(h.n); spr(g, h.n, -(R[0] + R[2] / 2 - 4), h.n.endsWith('boushi') ? -18 : 0); } g.restore();
  }
  /** かさの まん中と、かたむき。柄が、いつも左手を通る */
  kasaAt(z) { const a = this.grip(-1), r = .2 + this.cat.S.rot.x + Math.sin(this.t * 1.3) * .03; return { x: a.x + Math.sin(r) * 38 * z, y: a.y - Math.cos(r) * 38 * z, r }; }
  kasa(g) { const h = this.hat, p = this.kasaAt(h.s), q = h.sq.x * .04; spr(g, h.n, p.x, p.y, h.s, p.r, 1 + q, 1 - q); }
  /** 手の先（右手は 1、左手は -1）。竿や かさは、いつもここを通る（手からはなれて浮かないように） */
  grip(k = 1) {
    const c = this.cat, S = c.S, s = c.s, a = k > 0 ? S.aR.x : S.aL.x, r = S.rot.x, y = (106 + Math.cos(a) * 82 - 222) * s * S.sy.x, x = (50 * k - Math.sin(a) * 82) * s * S.sx.x - S.lean.x * y;
    return { x: c.x + x * Math.cos(r) - y * Math.sin(r), y: c.y + (222 + S.jump.x) * s + x * Math.sin(r) + y * Math.cos(r) };
  }
  rod(g) {
    const k = this.load.x, a = this.grip(), b = this.tip(), m = { x: lerp(a.x, b.x, .5) - 6, y: lerp(a.y, b.y, .5) - 9 - k * 34 }, d = Math.hypot(m.x - a.x, m.y - a.y) || 1, ux = (m.x - a.x) / d, uy = (m.y - a.y) / d; g.save(); g.lineCap = 'round';
    const P_ = (u, o) => [(1 - u) ** 2 * a.x + 2 * u * (1 - u) * m.x + u * u * b.x + o, (1 - u) ** 2 * a.y + 2 * u * (1 - u) * m.y + u * u * b.y + o * 1.2];
    for (const [o, col, w, c2] of [[1.6, 'rgba(52,24,44,.28)', 0, 'rgba(52,24,44,.28)'], [0, '#9A6A34', 0, '#6E3B2C'], [-.8, '#D9A55C', -1.6, '#A8604A']]) {
      g.strokeStyle = col; for (let i = 0; i < 10; i++) { g.lineWidth = Math.max(.8, lerp(4.6, 1.8, i / 10) + w); g.beginPath(); g.moveTo(...P_(i / 10, o)); g.lineTo(...P_((i + 1) / 10, o)); g.stroke(); }
      g.strokeStyle = c2; g.lineWidth = 7 + w * 1.4; g.beginPath(); g.moveTo(a.x - ux * 22 + o, a.y - uy * 22 + o * 1.2); g.lineTo(a.x + ux * 13 + o, a.y + uy * 13 + o * 1.2); g.stroke();
    } g.restore();
  }
  line(g) {
    const L = this.L, a = this.tip(), t = this.t, sl = L.on ? 0 : 7; g.save(); g.strokeStyle = 'rgba(66,82,112,.72)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo(lerp(a.x, L.x, .5) + sl, lerp(a.y, L.y, .5) + (L.on ? 0 : 6), L.x, L.y - 14); g.stroke(); g.restore();
    if (!L.on) spr(g, 'tsu/uki', lerp(a.x, L.x, .7) + 1, this.ys + 5 + Math.sin(t * 2.1) * 2.6, .86, Math.sin(t * 1.4) * .1); if (!L.on || L.on.st === 'wait') spr(g, 'tsu/hook', L.x, L.y, .9);
  }
  drawWhale(g) { const w = this.whale, k = w.sq.x * .01; spr(g, 'tsu/whale', w.x, w.y, 1, Math.sin(w.t * 1.7) * .02, 1 + k, 1 - k); }
  /** 舟にはった、できた言葉の絵 */
  seal(g, q, x, y) {
    const n = q.w[2], z = 1 + q.sq.x * .05; g.save(); g.translate(x, y); g.scale(z, z); spr(g, 'tsu/maru', 0, 0, .9);
    if (n.startsWith('a:')) stamp(g, 'seal' + n, -16, -16, 32, 32, c => { const a = new Actor(n.slice(2), { s: .135 }); a.x = 0; a.y = 1; a.update(.016); c.save(); c.beginPath(); c.arc(0, 0, 14.5, 0, TAU); c.clip(); a.draw(c); c.restore(); if (a.c) a.c.width = 0; }); else { const R = rect(n), k = Math.min(25 / R[2], 25 / R[3]) * 1.12; spr(g, n, -(R[0] + R[2] / 2 - 3) * k, -(R[1] + R[3] / 2 - 3) * k, k); } g.restore();
  }
}
