// いろあつめ。丸い窓の中の景色（公園・海・へや・町・おまつり・いちば）から、色をさがす。集めた色は「おとのえのぐ」の絵の具になる。カメラで、本物からもさがせる
// ★1 さわった物の色が、そのままたまる  ★2 札の色をさがす  ★3 バナナと同じ色は？（色のない絵から思い出す）  ★4 赤と黄色をまぜると？
import { V, W, spr, rect, mip, load, drop, shelf, canvas, clamp, lerp, ease, rnd, pick, shuffle, sp, spring, Co, tween, TAU } from '../stage.js';
import { Actor, castFiles } from '../actors.js';
import { fx, say as say_, note, len, talkLeft } from '../sound.js';
import { app } from '../app.js';
import { addColor, memo, remember } from '../store.js';
import { Level } from '../level.js';
import { Fx, stand, Idle, blob, dot, txt, pointer } from './common.js';
import { ink, width, stamp, card, grain } from '../text.js';

// [かな, お手本の色]。黄緑と灰色は、★4 の「まぜると？」だけに出す
const C = { red: ['あか', [226, 72, 61]], yellow: ['きいろ', [246, 196, 69]], blue: ['あお', [61, 124, 201]], pink: ['ぴんく', [242, 155, 176]], black: ['くろ', [51, 48, 58]], white: ['しろ', [250, 248, 240]], orange: ['おれんじ', [240, 138, 60]], green: ['みどり', [93, 174, 106]], sky: ['みずいろ', [143, 208, 232]], purple: ['むらさき', [138, 99, 181]], brown: ['ちゃいろ', [140, 90, 60]], yellowgreen: ['きみどり', [172, 206, 78]], grey: ['はいいろ', [150, 148, 154]] };
const MAIN = Object.keys(C).slice(0, 11), START = [1, 1, 2, 3, 4], R0 = 142, PAN = 110;
/** まぎらわしい色。はじめは、いっしょに出さない */
const NEAR = { red: ['pink', 'orange'], pink: ['red', 'purple'], orange: ['yellow', 'red', 'brown'], yellow: ['orange', 'yellowgreen'], green: ['yellowgreen'], yellowgreen: ['green', 'yellow'], blue: ['sky', 'purple'], sky: ['blue'], purple: ['blue', 'pink'], brown: ['orange', 'black'], black: ['brown', 'grey'], white: ['grey'], grey: ['white', 'black'] };
/** ★3 の、色を思い出す物。3つめは、ほかにも正解にする色。オレンジのかぼちゃや、黒いくじらを思いうかべた子も、正しい。4つめは、その中で、絵にもうついている色（たまごの黄身） */
const SM = { yellow: ['banana', 'pic/banana', []], red: ['tomato', 'pic/tomato', []], purple: ['nasu', 'tsu/w_nasu', ['black']], brown: ['choko', 'col/t_choko', ['black', 'white', 'pink']], black: ['ari', 'tsu/w_ari', ['brown', 'red']], white: ['tamago', 'tsu/w_tamago', ['brown', 'yellow', 'orange'], ['yellow', 'orange']], blue: ['kujira', 'tsu/w_kujira', ['black', 'white', 'sky']], green: ['kabocha', 'tsu/w_kabocha', ['orange', 'yellow']], orange: ['kitsune', 'tsu/w_kitsune', ['brown', 'yellow']], pink: ['sakura', 'col/t_sakura', ['white']] };
/** 札の色 c に、色 k は合うか */
const fits = (n, c, k) => k === c || n === 3 && !!SM[c]?.[2].includes(k);
/** ★4 の、まぜる2色 */
const MQ = { orange: ['red', 'yellow'], green: ['blue', 'yellow'], purple: ['red', 'blue'], pink: ['red', 'white'], sky: ['blue', 'white'], brown: ['red', 'green'], yellowgreen: ['green', 'yellow'], grey: ['black', 'white'] };

/** 窓の中の物。[絵, もとの色, 長いほうの大きさ, 紙の部分の枠（影をのぞく）, 染めかえられるか] */
const T = {
  fuusen: ['tsu/w_fuusen', 'red', 84, [-32, -46, 32, 57], 1], tako: ['col/t_tako', 'red', 88, [-31, -53, 31, 76], 1], chou: ['tsu/w_chou', 'orange', 54, [-50, -46, 51, 39], 1], kumo: ['home/cloud2', 'white', 70, [-43, -21, 41, 23]],
  tori: ['frz/bird_b', 'blue', 60, [-59, -46, 47, 34], 1], karasu: ['clk/karasu', 'black', 60, [-31, -40, 32, 10]],
  tulip: ['col/t_tulip', 'red', 70, [-29, -52, 32, 55], 1], ball: ['col/t_ball', 'red', 52, [-41, -40, 41, 41], 1], baketsu: ['col/t_baketsu', 'red', 62, [-35, -60, 35, 40], 1], cap: ['col/t_cap', 'red', 62, [-40, -36, 58, 27], 1], kaban: ['col/t_kaban', 'red', 62, [-45, -53, 45, 42], 1], kasa: ['col/t_kasa', 'red', 68, [-51, -50, 52, 48], 1],
  nagagutsu: ['tsu/w_nagagutsu', 'yellow', 58, [-26, -48, 46, 45], 1], kutsu: ['tsu/w_kutsu', 'red', 60, [-56, -42, 57, 39], 1], isu: ['tsu/w_isu', 'brown', 66, [-34, -50, 34, 49], 1], posuto: ['col/t_posuto', 'red', 64, [-33, -35, 33, 48]], kureyon: ['col/t_kureyon', 'red', 60, [-36, -47, 34, 44], 1],
  koppu: ['tsu/w_koppu', 'blue', 52, [-34, -43, 48, 44], 1], tokei: ['tsu/w_tokei', 'red', 54, [-43, -48, 43, 48], 1], doonatsu: ['tsu/w_doonatsu', 'pink', 52, [-45, -41, 46, 46], 1], juusu: ['tsu/w_juusu', 'orange', 62, [-43, -49, 32, 46], 1], daruma: ['tsu/w_daruma', 'red', 56, [-40, -47, 40, 44], 1], hon: ['col/t_hon', 'red', 56, [-38, -44, 37, 45], 1], kakigoori: ['col/t_kakigoori', 'red', 62, [-38, -55, 43, 47], 1],
  sock: ['col/t_sock', 'red', 60, [-34, -51, 38, 47], 1], mitten: ['col/t_mitten', 'red', 56, [-28, -42, 42, 43], 1], chochin: ['col/t_chochin', 'red', 72, [-38, -57, 37, 65], 1], yoyo: ['col/t_yoyo', 'red', 60, [-37, -59, 37, 37], 1],
  kuruma: ['tsu/w_kuruma', 'red', 74, [-52, -36, 53, 34], 1], basu: ['tsu/w_basu', 'yellow', 80, [-52, -34, 52, 40]], yacht: ['col/t_yacht', 'red', 72, [-48, -63, 50, 46], 1], ukiwa: ['col/t_ukiwa', 'red', 56, [-44, -43, 43, 44], 1], sakana: ['pnt/st_sakana', 'orange', 68, [-92, -72, 104, 52], 1], kujira: ['tsu/w_kujira', 'blue', 72, [-51, -52, 60, 33]], yakko: ['tsu/w_tako', 'red', 58, [-54, -52, 54, 47]],
  hiyoko: ['pic/hiyoko', 'yellow', 54, [-58, -61, 60, 64]], usagi: ['col/t_usagi', 'white', 68, [-29, -71, 37, 51]], neko: ['col/t_neko', 'black', 62, [-38, -52, 50, 51]], buta: ['col/t_buta', 'pink', 60, [-42, -39, 53, 44]], kaeru: ['col/t_kaeru', 'green', 56, [-51, -46, 51, 48]], kuma: ['col/t_kuma', 'brown', 60, [-40, -49, 40, 51], 1], risu: ['tsu/w_risu', 'brown', 58, [-40, -47, 49, 46]], hari: ['pnt/st_hari', 'brown', 64, [-93, -58, 120, 64]], kani: ['tsu/w_kani', 'red', 58, [-56, -55, 56, 48]], tentou: ['pic/tentoumushi', 'red', 50, [-56, -66, 56, 56]], kinoko: ['tsu/w_kinoko', 'red', 56, [-49, -48, 49, 45]], ari: ['tsu/w_ari', 'black', 54, [-43, -48, 51, 39]], kitsune: ['tsu/w_kitsune', 'orange', 52, [-43, -49, 43, 40]],
  banana: ['pic/banana', 'yellow', 62, [-63, -66, 33, 58], 2], tomato: ['pic/tomato', 'red', 52, [-54, -58, 54, 46], 2], ringo: ['pic/ringo', 'red', 54, [-46, -58, 46, 47], 2], ichigo: ['pic/ichigo', 'red', 54, [-46, -60, 46, 54], 2], nasu: ['tsu/w_nasu', 'purple', 62, [-28, -49, 32, 44], 2], kabocha: ['tsu/w_kabocha', 'green', 60, [-49, -46, 49, 39], 2], ninjin: ['col/t_ninjin', 'orange', 64, [-27, -58, 45, 43], 2], budou: ['col/t_budou', 'purple', 62, [-47, -52, 47, 57], 2], mikan: ['moc/mikan', 'orange', 46, [-17, -21, 17, 15]], piiman: ['col/t_piiman', 'red', 54, [-39, -52, 39, 38], 1], tamago: ['tsu/w_tamago', 'white', 54, [-35, -44, 46, 40]], onigiri: ['pic/onigiri', 'white', 54, [-52, -52, 52, 48]], choko: ['col/t_choko', 'brown', 58, [-38, -48, 38, 49], 2], sakura: ['col/t_sakura', 'pink', 48, [-46, -44, 46, 44], 2],
};
/** 景色。L は奥から手前へ [絵, 動く割合, 上下, 左右, 波のゆれ]、at は物の置き場所 [x, y, 種類, どの絵の上か]、who は種類ごとの物、big は ★1 のならべ方、no は景色の色とまざる色
 *  種類：a 空 / p とまり木 / g 地面 / r 道 / w 水 / s 台 / h つるす / c 箱 */
const SC = {
  park: { L: [['park_b', .5], ['park_m', 1], ['park_f', 1.25]], sky: 1, no: ['green', 'sky', 'yellowgreen'],
    who: { a: ['fuusen', 'tako', 'chou', 'kumo'], p: ['tori', 'risu'], s: ['cap', 'koppu', 'kaban', 'kuma', 'ball', 'juusu'], g: ['tulip', 'tulip', 'ball', 'hiyoko', 'usagi', 'neko', 'buta', 'kaeru', 'hari', 'kinoko', 'tentou', 'nagagutsu', 'baketsu', 'kasa'] },
    at: [[-4, -94, 'a', 1], [70, -76, 'a', 1], [128, -92, 'a', 1], [206, -84, 'a', 1], [-108, -49, 'p', 1], [-52, -47, 'p', 1], [82, 45, 's', 1], [126, 45, 's', 1], [-134, 70, 'g', 1], [-72, 62, 'g', 1], [-8, 64, 'g', 1], [196, 86, 'g', 1], [-176, 120, 'g', 1], [-104, 116, 'g', 1], [-40, 122, 'g', 1], [28, 124, 'g', 1], [92, 120, 'g', 1], [156, 116, 'g', 1], [222, 116, 'g', 1]],
    big: [{ k: ['fuusen'], s: 98, at: [[-82, -58, 'a', 1], [2, -74, 'a', 1], [84, -54, 'a', 1], [-66, 50, 'a', 1], [18, 38, 'a', 1], [94, 52, 'a', 1]] }, { k: ['tulip'], s: 96, at: [[-86, 38, 'g', 1], [-20, 28, 'g', 1], [52, 34, 'g', 1], [-54, 112, 'g', 1], [16, 118, 'g', 1], [80, 104, 'g', 1]] }] },
  sea: { L: [['sea_b', .45], ['sea_w0', .75, 8, 0, 7], ['sea_w1', .88, 46, 0, -9], ['sea_w2', 1, 82, 0, 8], ['sea_f', 1.05], ['sea_g', 1.3]], sky: 1, no: ['blue', 'sky'],
    who: { a: ['fuusen', 'tako', 'kumo'], w: ['yacht', 'yacht', 'ukiwa', 'kujira', 'sakana', 'sakana', 'yakko', 'ball'], g: ['baketsu', 'ball', 'kani', 'cap', 'nagagutsu', 'kasa', 'kakigoori', 'juusu', 'hiyoko'] },
    at: [[-88, -82, 'a', 4], [-8, -98, 'a', 4], [70, -86, 'a', 4], [-190, -72, 'a', 4], [196, -72, 'a', 4], [-102, 58, 'w', 1], [-20, 60, 'w', 1], [64, 58, 'w', 1], [148, 58, 'w', 1], [-196, 58, 'w', 1], [226, 58, 'w', 1], [-64, 96, 'w', 2], [22, 96, 'w', 2], [106, 94, 'w', 2], [-150, 96, 'w', 2], [-88, 136, 'g', 4], [-24, 134, 'g', 4], [42, 130, 'g', 4], [106, 126, 'g', 4], [-160, 138, 'g', 4], [178, 126, 'g', 4]],
    big: [{ k: ['yacht'], s: 98, at: [[-86, 52, 'w', 1], [2, 50, 'w', 1], [88, 52, 'w', 1], [-50, 112, 'w', 2], [44, 112, 'w', 2]] }, { k: ['sakana', 'sakana', 'ukiwa'], s: 88, at: [[-84, 50, 'w', 1], [0, 46, 'w', 1], [86, 50, 'w', 1], [-52, 108, 'w', 2], [42, 108, 'w', 2]] }] },
  room: { L: [['room_b', .5], ['room_m', 1], ['room_f', 1.25]], no: ['brown', 'orange'],
    who: { h: ['sock', 'mitten', 'sock'], s: ['koppu', 'tokei', 'doonatsu', 'hon', 'kuma', 'banana', 'daruma', 'koppu', 'ringo'], g: ['nagagutsu', 'ball', 'kuruma', 'isu', 'neko', 'kaban', 'kuma', 'kutsu', 'kureyon', 'usagi', 'cap', 'hon'] },
    at: [[-206, -110, 'h', 1], [-148, -106, 'h', 1], [-90, -109, 'h', 1], [-38, -116, 'h', 1], [-182, 3, 's', 1], [-120, 3, 's', 1], [-58, 3, 's', 1], [50, -13, 's', 1], [100, -13, 's', 1], [190, 1, 's', 1], [244, 1, 's', 1], [-150, 92, 'g', 1], [-86, 84, 'g', 1], [-22, 82, 'g', 1], [42, 84, 'g', 1], [108, 90, 'g', 1], [-116, 132, 'g', 1], [-48, 134, 'g', 1], [18, 136, 'g', 1], [82, 132, 'g', 1], [148, 124, 'g', 1]],
    big: [{ k: ['kuma'], s: 86, pan: -96, at: [[-176, 3, 's', 1], [-104, 3, 's', 1], [-34, 104, 'g', 1], [-150, 114, 'g', 1], [-94, 126, 'g', 1]] }, { k: ['kureyon', 'kureyon', 'ball'], s: 84, pan: -96, at: [[-176, 3, 's', 1], [-104, 3, 's', 1], [-34, 104, 'g', 1], [-154, 114, 'g', 1], [-94, 126, 'g', 1]] }] },
  town: { L: [['town_b', .5], ['town_m', 1], ['town_f', 1.25]], sky: 1, no: ['purple', 'grey'],
    who: { p: ['tori', 'tori', 'karasu'], a: ['fuusen', 'chou'], g: ['posuto', 'kasa', 'neko', 'usagi', 'buta', 'kaban', 'hiyoko', 'isu', 'nagagutsu', 'kitsune'], r: ['kuruma', 'kuruma', 'basu'] },
    at: [[-78, -91, 'p', 1], [-20, -84, 'p', 1], [40, -88, 'p', 1], [-214, -92, 'p', 1], [196, -90, 'p', 1], [94, -108, 'a', 1], [-112, 68, 'g', 1], [-50, 68, 'g', 1], [12, 68, 'g', 1], [74, 68, 'g', 1], [138, 68, 'g', 1], [-174, 68, 'g', 1], [200, 68, 'g', 1], [-168, 122, 'r', 1], [-78, 122, 'r', 1], [10, 124, 'r', 1], [96, 122, 'r', 1], [184, 122, 'r', 1]],
    big: [{ k: ['kuruma'], s: 96, at: [[-86, -54, 'a', 1, 'fuusen'], [2, -78, 'a', 1, 'fuusen'], [88, -50, 'a', 1, 'fuusen'], [-52, 120, 'r', 1], [54, 120, 'r', 1]] }] },
  fes: { L: [['fes_b', .5], ['fes_m', 1], ['fes_f', 1.25]], no: ['black', 'blue', 'purple', 'brown'],
    who: { h: ['chochin', 'chochin', 'yoyo'], s: ['kakigoori', 'daruma', 'doonatsu', 'juusu', 'ringo', 'kitsune', 'kakigoori'], g: ['usagi', 'ball', 'buta', 'kuma', 'hiyoko', 'kaeru', 'yoyo', 'kasa', 'risu'] },
    at: [[-76, -118, 'h', 1], [0, -108, 'h', 1], [76, -117, 'h', 1], [-154, -120, 'h', 1], [152, -120, 'h', 1], [-222, -112, 'h', 1], [222, -112, 'h', 1], [-62, 34, 's', 1], [0, 34, 's', 1], [62, 34, 's', 1], [206, 34, 's', 1], [262, 34, 's', 1], [-108, 112, 'g', 1], [-40, 122, 'g', 1], [30, 124, 'g', 1], [98, 114, 'g', 1], [-172, 104, 'g', 1], [166, 108, 'g', 1], [230, 104, 'g', 1]],
    big: [{ k: ['chochin'], s: 82, at: [[-78, -117, 'h', 1], [0, -108, 'h', 1], [78, -116, 'h', 1], [-66, 35, 's', 1, 'kakigoori'], [2, 35, 's', 1, 'kakigoori'], [70, 35, 's', 1, 'kakigoori']] }, { k: ['yoyo'], s: 84, at: [[-78, -117, 'h', 1, 'chochin'], [0, -108, 'h', 1, 'chochin'], [78, -116, 'h', 1, 'chochin'], [-76, 106, 'g', 1], [4, 118, 'g', 1], [82, 106, 'g', 1]] }] },
  mar: { L: [['mar_b', .8], ['mar_i', .92, -20], ['mar_t', .92, -20], ['mar_i', 1, 46, -36], ['mar_t', 1, 46, -36], ['mar_i', 1.1, 112], ['mar_t', 1.1, 112], ['mar_f', 1.25]], no: ['brown', 'green'], more: 8,
    who: { c: ['banana', 'tomato', 'ringo', 'ichigo', 'nasu', 'kabocha', 'ninjin', 'budou', 'mikan', 'tamago', 'onigiri', 'piiman', 'piiman', 'kinoko', 'doonatsu', 'koppu', 'juusu', 'choko'] },
    at: [-216, -144, -72, 0, 72, 144, 216].flatMap(x => [[x, -8, 'c', 1], [x + 36, 58, 'c', 3], [x, 124, 'c', 5]]).filter(s => Math.abs(s[0]) < 226),
    big: [{ real: 1, k: ['banana', 'tomato', 'ringo', 'ichigo', 'nasu', 'kabocha', 'ninjin', 'budou', 'mikan', 'tamago', 'onigiri', 'doonatsu', 'sakura', 'choko'], s: 76, at: [[-72, -8, 'c', 1], [0, -8, 'c', 1], [72, -8, 'c', 1], [-108, 58, 'c', 3], [-36, 58, 'c', 3], [36, 58, 'c', 3], [108, 58, 'c', 3], [0, 124, 'c', 5]] }] },
};
const say = (id, o) => len(id) ? say_(id, o) : 0;
const FILES = ['col/frame', 'col/tray', 'col/t_pin', 'pnt/blob', 'pnd/hand1', 'home/cloud1', 'home/cloud2', 'tsu/w_koppu', ...[0, 1, 2, 3].map(i => 'col/arc' + i)];

// ---- 色を染めかえる
const hue = (r, g, b) => { const M = Math.max(r, g, b), d = M - Math.min(r, g, b); return d ? 60 * (M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4) : 0; };
const SIRO = [244, 240, 230], USU = [205, 199, 189], dyed = shelf(5e6);
/** 絵の中の、もとの色（own）の紙だけを to の色に染める。陰とつやは残す。all は、ぜんぶを色のない紙にする時 */
function dye(n, own, to, s, all) {
  const im = mip(n, s); if (!im) return null; const key = [n, to, im.width, all || 0].join(), old = dyed.get(key); if (old) return old;
  const c = canvas(im.width, im.height), q = c.getContext('2d', { willReadFrequently: true }); q.drawImage(im, 0, 0);
  const D = q.getImageData(0, 0, c.width, c.height), p = D.data, from = C[own][1], H = hue(...from), flat = own === 'black' || own === 'white', vs = [], ss = [];
  /** その点が、もとの色の紙である度合い */
  const mine = (r, g, b, M, S) => { if (flat) return own === 'black' ? clamp((125 - M) / 45) : clamp((M - 165) / 40) * clamp((.24 - S) / .1); let d = Math.abs(hue(r, g, b) - H); d = Math.min(d, 360 - d); return clamp((31 - d) / 13) * clamp((S - .07) / .13); };
  for (let i = 0; i < p.length; i += 28) if (p[i + 3] > 250) { const M = Math.max(p[i], p[i + 1], p[i + 2]), S = M ? 1 - Math.min(p[i], p[i + 1], p[i + 2]) / M : 0; if (mine(p[i], p[i + 1], p[i + 2], M, S) > .9) { vs.push(M); ss.push(S); } }
  const mid = (a, d) => a.length ? a.sort((x, y) => x - y)[a.length >> 1] : d, Vm = mid(vs, Math.max(...from)), Sm = mid(ss, .6);
  for (let i = 0; i < p.length; i += 4) {
    if (p[i + 3] < 4) continue; const r = p[i], g = p[i + 1], b = p[i + 2], M = Math.max(r, g, b); if (M < 6) continue; const S = 1 - Math.min(r, g, b) / M, w = mine(r, g, b, M, S), k = M / Vm;
    if (all) { const dark = flat && own === 'black' ? 0 : clamp((105 - M) / 45) * (1 - w), f = Math.min(1.12, lerp(clamp(M / 235, .5, 1) * .9, flat && own === 'black' ? .72 + k * .28 : k, w)); if (p[i + 3] < 235 && M < 90) continue; for (let j = 0; j < 3; j++) p[i + j] = lerp(to[j] * f, p[i + j], dark); }
    else if (w > 0) { const t = flat ? 0 : clamp(1 - S / Sm); for (let j = 0; j < 3; j++) p[i + j] = lerp(p[i + j], (to[j] * (1 - t) + 255 * t) * k, w); }
  }
  q.putImageData(D, 0, 0); return dyed.set(key, c);
}
/** 1点の色を、色の名前に分ける。はっきりしない色は ''。fine は ★4 で、黄緑と灰色も分ける時 */
export function nameOf(r, g, b, fine) {
  const M = Math.max(r, g, b), m = Math.min(r, g, b), v = M / 255, d = M - m, s = M ? d / M : 0, h = hue(r, g, b);
  if (v < .2 || v < .3 && s < .4) return 'black'; if (s < .13) return v > .74 ? 'white' : fine && v < .7 ? 'grey' : ''; if (s < .2 && v > .86) return 'white';
  if (h < 12 || h >= 345) return s > .52 ? (v > .32 ? 'red' : 'brown') : v > .62 && s > .2 ? 'pink' : ''; if (h >= 300) return s > .5 && v < .5 ? 'purple' : v > .5 ? 'pink' : 'purple';
  if (h < 40) return v < .56 && s > .32 ? 'brown' : s > .64 && v > .6 ? 'orange' : ''; if (fine && h >= 60 && h < 96 && s > .36 && v > .42) return 'yellowgreen'; if (h < 68) return s > .46 && v > .5 ? 'yellow' : ''; if (h < 168) return s > .24 && v > .18 ? 'green' : ''; if (h < 200) return s > .2 ? (v > .55 ? 'sky' : 'green') : '';
  if (h < 252) return s < .52 && v > .62 ? 'sky' : s > .34 && v > .2 ? 'blue' : ''; return s > .22 ? 'purple' : '';
}

// ---- 次の回を作る
let made = null, past = [], count = 0;
const thing = (k, c, [x, y, kind, l], size) => { const [n, own, d, B] = T[k]; return { k, n, own, c, B, kind, l, x, y, s: (size || d) / Math.max(B[2] - B[0], B[3] - B[1]), t0: rnd(99), j: sp(0), u: sp(0), z: sp(0), w: 0, glow: 0, tick: rnd(2, 7) }; };
const midY = (y, kind, d) => kind === 'a' ? y : kind === 'h' ? y + d / 2 : y - d / 2;
const can = (k, c) => T[k][1] === c || T[k][4] === 1;
/** 丸い窓の中に見えている割合（0〜1）。x は、窓のまん中からの横のずれ。水や箱の物は、下のほうがかくれているので数えない */
const seen = (q, x) => { const w = (q.B[2] - q.B[0]) * q.s * .9, h = (q.B[3] - q.B[1]) * q.s, y = q.y - (q.kind === 'a' ? h / 2 : q.kind === 'h' ? 0 : h), H = h * (q.kind === 'w' ? .76 : q.kind === 'c' ? .8 : 1); let n = 0; for (let i = 0; i < 36; i++) n += Math.hypot(x + (i % 6 / 5 - .5) * w, y + (Math.floor(i / 6) / 5 * .9 + .05) * H) < R0 - 6; return n / 36; };
/** その物がよく見える、景色の動かし方をぜんぶ。f は動く割合、lim は、まん中からどこまでずれてよいか */
const views = (q, f, lim = R0) => { const L = []; for (let p = -PAN; p <= PAN; p += 5) { const x = q.x - p * f; if (Math.abs(x) <= lim && seen(q, x) > .64) L.push(p); } return L; };
function plan(n, q, id) {
  id ||= pick(Object.keys(SC).filter(k => !past.includes(k))); past = [id, ...past].slice(0, 3); count++;
  const S = SC[id], ok = (n === 4 ? Object.keys(C) : MAIN).filter(c => !S.no.includes(c)), seen = memo.colq || [], late = c => { const i = seen.indexOf(c); return (i < 0 ? 13 : i) + rnd(4); };
  const pool = ok.filter(c => n === 3 ? SM[c] : n === 4 ? MQ[c] : 1).map(c => [late(c), c]).sort((a, b) => b[0] - a[0]).map(a => a[1]), list = [];   // しばらく出ていない色から
  for (const c of pool) if (list.length < 4 && !list.some(d => NEAR[c].includes(d) || NEAR[d].includes(c))) list.push(c);
  for (const c of pool) if (list.length < 4 && !list.includes(c)) list.push(c);
  remember('colq', [...list, ...seen.filter(c => !list.includes(c))].slice(0, 13));
  const th = [], ask = list.map(c => ({ c })); let pan = 0;
  if (n === 1) {
    const F = pick(S.big), cs = [...list, ...shuffle(ok.filter(c => !list.includes(c)))], left = shuffle(F.k); pan = F.pan || 0;
    for (const s of shuffle(F.at)) {
      if (F.real) { const k = left.find(k => !th.some(t => t.k === k || t.c === T[k][1])) || left.find(k => !th.some(t => t.k === k)); th.push(thing(k, T[k][1], s, F.s)); th.at(-1).real = left; continue; }
      th.push(thing(s[4] || pick(F.k), cs.find(c => !th.some(t => t.c === c)) || pick(cs), s, F.s));
    }
  } else {
    if (n === 4 && q > 1) for (const [i, a] of ask.entries()) if (i % 2) { const [x, y] = MQ[a.c], hide = ok.includes(y) ? 1 : ok.includes(x) ? 0 : -1; if (hide >= 0) { a.r = a.c; a.miss = hide; a.c = MQ[a.r][hide]; } }   // なれてきたら「赤と、何で、オレンジ？」も出す
    const want = ask.map(a => a.c), used = {}, slots = shuffle(S.at), d0 = 48;
    const put = (c, far, trap, see) => {
      for (const s of slots) {
        if (s.on === th || Math.abs(s[0]) > far) continue; const ks = shuffle(trap ? [trap] : S.who[s[2]]).filter(k => (trap || can(k, c)) && (used[k] || 0) < 2 && !th.some(t => t.k === k && t.c === c) && !(n === 3 && !trap && SM[c]?.[0] === k)); if (!ks.length) continue;
        const k = ks.find(k => T[k][1] === c) && Math.random() < .6 ? ks.find(k => T[k][1] === c) : ks[0], y = midY(s[1], s[2], T[k][2] * .8); if (th.some(t => Math.hypot(t.x - s[0], midY(t.y, t.kind, T[t.k][2] * .8) - y) < d0)) continue;
        const o = thing(k, c, s); if (see && !views(o, S.L[s[3]][1]).length) continue; th.push(o); used[k] = (used[k] || 0) + 1; s.on = th; return 1;
      } return 0;
    };
    want.forEach(c => put(c, 160, 0, 1) || put(c, 230, 0, 1) || put(c, 230));
    if (n === 3 && q > 0) for (const a of shuffle(ask).slice(0, q > 2 ? 2 : 1)) { const k = SM[a.c][0], o = ok.filter(c => !fits(3, a.c, c) && !want.includes(c)); if (T[k]?.[4] && o.length) put(pick(o), 160, k); }   // むらさきのバナナ。物の形ではなく、色でさがす
    const mix = q > 1 ? ok : ok.filter(c => want.includes(c) || !want.some(w => NEAR[w].includes(c))), N = [0, 0, 10, 11, 11][n] + Math.min(q, 3) + (S.more || 0);
    for (const c of [...shuffle(q > 1 ? [...ok, ...want.flatMap(w => NEAR[w])].filter(c => ok.includes(c)) : mix), ...shuffle(mix), ...shuffle(mix), ...shuffle(mix)]) if (th.length < N) put(c, 230);
  }
  const pics = [...new Set([...S.L.map(l => 'col/' + l[0]), ...th.map(t => t.n), ...(n === 3 ? ask.map(a => SM[a.c][1]) : [])])];
  return { id, n, q, S, ask, th, pan, pics, rare: count % 4 === 0 };
}
const ready = P => { load(P.pics).then(() => { P.ok = 1; }, () => { P.ng = 1; }); return P; };
export default class {
  static files() { const lv = new Level('colors', START); made = plan(lv.n, lv.q); made.ok = 1; return [...new Set([...FILES, ...made.pics, ...castFiles(['dog', 'monkey'])])]; }
  static sounds() { return ['mbox', 'mari', 'bell', 'harp', 'fx_plop', 'fx_sparkle', 'fx_tada', 'fx_flip', 'fx_boing', 'fx_swishU', 'fx_btweet', 'fx_bmeow', 'fx_ahorn', 'fx_splash', ...['mitsuketa', 'mawari', 'enogu', 'mitsuke', 'nanikana', 'yatta', 'sugoi', 'kirei', 'ooatari', 'dorekana', ...Object.keys(C).flatMap(c => ['c_' + c, 'seek_' + c, 'mix_' + c, 'mq_' + c]), ...Object.values(SM).map(s => 'sm_' + s[0])].filter(id => len(id))]; }
  constructor() {
    this.calm = 15; this.free = 0; this.lv = new Level('colors', START); this.fx = new Fx(); this.co = new Co(); this.idle = new Idle(14); this.t = 0; this.rep = 0; this.mode = 'things'; this.got = []; this.hold = 0; this.pop = sp(0); this.ring = sp(1); this.nod = sp(0); this.cur = null; this.done = sp(0); this.step = 0; this.bad = 0; this.busyT = 0; this.rounds = 0; this.iris = 1; this.bow = 0; this.pan = 0; this.pv = 0; this.panTo = null; this.P = null; this.nx = made || ready(plan(this.lv.n, this.lv.q)); made = null; this.th = [];
    this.px = canvas(24, 24); this.pg = this.px.getContext('2d', { willReadFrequently: true }); this.see = { n: '', rgb: [200, 200, 200] }; this.A = ['dog', 'monkey'].map(w => new Actor(w, { s: .34 }));
    // すぐ遊べるように、窓の中の物から始める。カメラは、右上の印を大人がさわった時だけ
    this.buttons = [this.lv.button(0, { hide: () => this.mode === 'ask' }), app.button('cam', 1, () => this.mode === 'cam' ? this.useThings() : this.ok ? this.camera() : this.askCam(), { hide: () => this.mode === 'ask', draw: (g, x, y, s) => spr(g, this.mode === 'cam' ? 'ui/i_shapes' : 'ui/i_cam', x, y, s) })]; this.begin();
    this.onHide = () => { if (document.hidden) this.stopCam(); else if (this.mode === 'cam') this.camera(1); }; document.addEventListener('visibilitychange', this.onHide);
    navigator.permissions?.query?.({ name: 'camera' }).then(p => { this.ok = p.state === 'granted'; }, () => { });
  }
  layout() { this.cx = 196.5; this.dy = clamp(774 - V.h, 0, 56); this.cy = V.h - 880 + 352 + this.dy; this.ty = V.h - 74 - V.bot * .5; this.py = Math.max(this.cy + R0 + 78, this.ty - 190); this.A.forEach((a, i) => stand(a, i ? W - 54 : 54, this.ty - 40)); }
  onLevel() { if (this.mode !== 'ask') this.begin(); }
  // ---- カメラ。映像はこの端末の中で色を見るだけで、送ることも、残すこともしない
  async camera(again) {
    if (this.wait) return; this.wait = 1; const id = this.req = (this.req || 0) + 1;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('none');
      const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 960 }, height: { ideal: 720 } } }); if (this.gone || id !== this.req) return s.getTracks().forEach(t => t.stop());   // 待つ間に「つかわない」を押した時
      this.stopCam(); this.stream = s; const v = this.video = document.createElement('video'); v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.srcObject = s;
      await Promise.race([v.play(), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 6000))]);   // ホーム画面のアプリでは、play() が終わらないことがある
      if (this.gone || id !== this.req) return s.getTracks().forEach(t => t.stop()); this.mode = 'cam'; if (!again) this.begin();
    } catch (e) {
      if (again === 1 && !this.gone && id === this.req) { await new Promise(r => setTimeout(r, 600)); this.wait = 0; if (!this.gone && !document.hidden && this.mode === 'cam') return this.camera(2); return; }   // 表に戻った直後は、1回だけやり直す
      if (!this.gone && id === this.req) { const { toast } = await import('../ui.js'); toast((e.name === 'NotAllowedError' ? 'カメラが使えない' : e.message === 'slow' ? 'カメラが動かない' : 'カメラが見つからない') + 'ので、窓の中の物でさがします'); this.useThings(); } }
    if (id === this.req) this.wait = 0;
  }
  askCam() { this.co.clear(); this.mode = 'ask'; this.askT = 0; this.cur = null; this.got = []; this.fin = 0; this.done.to = 0; this.busyT = 0; this.bow = 0; this.iris = 0; }
  stopCam() { this.stream?.getTracks().forEach(t => t.stop()); this.stream = null; if (this.video) { this.video.srcObject = null; this.video = null; } }
  useThings() { this.req = (this.req || 0) + 1; this.wait = 0; this.stopCam(); this.mode = 'things'; this.begin(); }
  // ---- 1回の流れ
  begin() { this.co.clear(); this.got = []; this.fin = 0; this.step = 0; this.bad = 0; this.cur = this.Q = null; this.busyT = 0; this.done.to = 0; this.hold = 0; this.tip = null; this.vis = null; this.idle.touch(); this.co.run(this.open()); }
  *open() {
    const n = this.lv.n; let P = this.nx?.n === n ? this.nx : ready(plan(n, this.lv.q)); this.nx = null; const first = !this.rounds++;
    if (this.mode === 'things') {
      const i0 = this.iris; if (this.P) { if (i0 < .5) fx('flip', { v: .4 }); yield* tween(.42 * (1 - i0), p => { this.iris = lerp(i0, 1, p); }); } this.bow = 0;
      yield () => P.ok || P.ng; if (P.ng && this.P) P = { ...plan(n, this.lv.q, this.P.id), pics: this.P.pics, th: this.P.th, ask: this.P.n === n ? shuffle(this.P.ask) : shuffle(this.P.th).slice(0, 4).map(t => ({ c: t.c })) };   // 電波がない時は、いまの景色のままつづける
      const old = this.P; this.P = P; if (old) drop(old.pics.filter(k => !P.pics.includes(k) && !FILES.includes(k)));
      this.th = P.th; this.pan = P.pan; this.pv = 0; this.panTo = null; for (const q of this.th) { this.look(q); yield 'frame'; }
      yield* tween(.55, p => { this.iris = 1 - p; });
    } else { this.iris = 0; this.bow = 0; }
    this.ask = P.ask; this.co.run((function* () { yield 1.6; if (!this.nx) this.nx = ready(plan(this.lv.n, this.lv.q)); }).bind(this)());
    if (n === 1) { yield .1; if (first) say('nanikana'); this.idle.touch(); this.on = 1; return; }
    this.seek(first && n === 2 && 'mitsuke');
  }
  seek(intro) {
    const Q = this.Q = this.ask[this.step]; if (!Q) return; this.cur = Q.c; Q.a = 0; this.hold = 0; this.bad = 0; this.pop.x = 0; this.pop.v = 0; this.show = 0; this.sw = 0; this.idle.touch(); this.rep = 0; fx('flip', { v: .4 });
    if (intro) this.co.run((function* () { say(intro); yield len(intro) + .1; yield () => !talkLeft(); if (this.Q === Q && !this.busyT) this.speak(); }).bind(this)()); else this.speak();
    if (this.mode === 'things') {
      const F = q => this.P.S.L[q.l][1], ok = q => views(q, F(q)).length; let L = this.th.filter(q => q.c === Q.c && ok(q)), V = [];
      if (!L.length) { const D = this.th.filter(q => T[q.k][4] === 1 && ok(q)), q = pick(D.filter(q => !this.ask.some(a => a.c === q.c)).concat(D).slice(0, 3)); if (q) { q.c = Q.c; this.look(q); L = [q]; } }
      // 答えが窓のふちにかくれている時だけ、いちばん近い答えが半分より多く見える所まで、景色を動かす
      const far = v => Math.min(...v.map(p => Math.abs(p - this.pan))); for (const lim of [this.lv.n === 2 && this.lv.q < 2 ? 70 : R0, R0]) if (!V.length) V = L.map(q => views(q, F(q), lim)).filter(v => v.length).sort((a, b) => far(a) - far(b));
      if (V.length && far(V[0]) > 2.5) this.panTo = pick(V[0]);
    }
  }
  speak() { const n = this.lv.n, Q = this.Q; if (!Q) return 0; return n === 3 ? say('sm_' + SM[Q.c][0]) || say('seek_' + Q.c) : n === 4 ? (Q.r ? say('dorekana') : say('mq_' + Q.c)) : say('seek_' + Q.c); }
  slot(i) { return W / 2 - 123 + i * 82; }
  // ---- 窓の中
  X(q) { return this.cx + q.x - this.pan * this.P.S.L[q.l][1] + (q.dx || 0); }
  Y(q) { return this.cy + q.y + (q.dy || 0) + q.u.x + (q.sink ? q.sink * (q.B[3] - q.B[1]) * q.s : 0); }
  mid(q) { const h = (q.B[3] - q.B[1]) * q.s, y = this.Y(q); return [this.X(q), q.kind === 'a' ? y : q.kind === 'h' ? y + h / 2 : q.kind === 'w' ? y - h * .62 : q.kind === 'c' ? y - h * .6 : y - h / 2]; }
  look(q) { return q.c === q.own ? mip(q.n, q.s) : dye(q.n, q.own, C[q.c][1], q.s); }
  /** 指のいちばん近くの物 */
  near(x, y, r) { let b = null, m = 1; for (const q of this.th) { const [a, c] = this.mid(q), w = Math.max(r, (q.B[2] - q.B[0]) * q.s * .55), h = Math.max(r, (q.B[3] - q.B[1]) * q.s * .55), d = Math.hypot((x - a) / w, (y - c) / h); if (d < m && Math.hypot(a - this.cx, c - this.cy) < R0 + 24) { m = d; b = q; } } return b; }
  /** 景色そのものの色。海の青や、屋根の色も、正しい色なら見つけたことにする */
  under(x, y) { const g = this.pg; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 24, 24); g.setTransform(2, 0, 0, 2, 12 - x * 2, 12 - y * 2); this.layers(g); g.restore(); const d = g.getImageData(8, 8, 8, 8).data; let r = 0, u = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; u += d[i + 1]; b += d[i + 2]; } return [r / 64, u / 64, b / 64]; }
  /** さわられた時の、体の動きと音 */
  react(q, v = 1) { q.u.v -= (q.kind === 'h' ? 0 : 190) * v; q.z.v += 5 * v; q.j.v += (Math.random() < .5 ? -1 : 1) * (q.kind === 'h' ? 5 : 3) * v; const x = this.X(q), n = [60, 62, 64, 67, 69, 72, 74, 76][clamp(Math.floor((x - this.cx + 140) / 35), 0, 7)]; note(q.kind === 'a' ? 'harp' : q.kind === 'h' ? 'bell' : q.kind === 's' ? 'mbox' : 'mari', n + (q.kind === 'h' ? 12 : 0), { v: .6 }); if (q.k === 'tori') fx('btweet', { v: .4 }); else if (q.k === 'neko') fx('bmeow', { v: .45 }); else if (q.k === 'kuruma' || q.k === 'basu') fx('ahorn', { v: .3 }); else if (q.kind === 'w') fx('splash', { v: .3 }); }
  /** 見つけた色を、しずくにして箱へ落とす。物は一度白い紙にもどり、べつの色にぬり直される */
  take(c, rgb, x, y, q) {
    const i = this.got.length, n = this.lv.n, one = n === 1; if (i >= 4 || this.fin) return; const hit = one || fits(n, this.cur, c), g = { c, rgb, x, y, i, s: sp(.1), drop: 1, a: 0 }; this.got.push(g); this.hold = 0; this.tip = null; this.busyT = one ? 1.35 : 2.4; this.idle.touch(); this.panTo = null; this.pv = 0; if (!one && hit) { this.Q.a = c; this.lv.win(this.bad === 0); this.cur = null; }
    if (q) { this.react(q, 1.25); q.hot = 1; }
    this.co.run((function* () {
      this.ring.v += 6; fx('sparkle', { v: .45 }); this.fx.ring(x, y, 52, `rgb(${rgb.map(Math.round)})`); this.fx.confetti(x, y, 12, .7); this.show = 1; this.A.forEach(a => { a.hop(1); a.eyes = 'happy'; });
      // 「つぎで、おしまい」は消さずに、そのあとで色の名前を言う
      if (n === 1 || n === 3) { const s = app.session, l = s.said && s.t - s.said < 1.6 ? talkLeft() : 0; say('c_' + c, l > .02 ? { t: l + .08, over: 1 } : {}); } else if (n === 4) say('mix_' + (this.Q?.r || c)); else { say('mitsuketa'); this.co.run((function* () { yield .72; say('c_' + c); })()); }
      yield one ? .12 : .5; g.a = 1; g.s.to = 1.45; if (q) this.co.run(tween(.34, p => { q.w = p; }));
      yield one ? .3 : .5; const sx = g.x, sy = g.y, tail = this; g.s.to = 1; let last = 0;
      yield* tween(.55, p => { g.x = lerp(sx, this.slot(i), p); g.y = lerp(sy, this.ty, p) - Math.sin(p * Math.PI) * 60; if (p - last > .07) { last = p; tail.fx.add({ k: 'f', x: g.x + rnd(-4, 4), y: g.y + rnd(-4, 4), life: .5, r: rnd(3, 6), step: (o, dt) => { o.y += 40 * dt; }, draw: (h, o, u) => dot(h, o.x, o.y, o.r * (1 - u), `rgb(${rgb.map(Math.round)})`) }); } }, ease.in);
      g.drop = 0; fx('plop', { v: .7 }); g.s.v -= 6; note('mari', [60, 64, 67, 72][i], { v: .7 }); addColor(rgb.map(Math.round), c); this.A.forEach(a => { a.eyes = 'open'; });
      if (q?.real) { q.hot = 0; this.swap(q); } else if (q) { q.hot = 0; q.c = this.fresh(q); this.look(q); this.co.run((function* () { yield .15; yield* tween(.6, p => { q.w = 1 - p; }); q.w = 0; q.z.v += 3; })()); }
      yield one ? .3 : .4; if (hit) this.step++;
      if (this.got.length >= 4 || !one && this.step >= this.ask.length) { if (this.got.some(g => g.drop)) return; yield () => !talkLeft(); yield* this.finish(); return; }
      yield () => !talkLeft(); if (app.breath()) return; yield () => !talkLeft(); if (one) this.idle.touch(); else this.seek();
    }).bind(this)());
  }
  /** ぬり直す色。いつも同じ色の物（トマトなど）は、もとの色にもどる */
  fresh(q) { if (T[q.k][4] !== 1) return q.own; const S = this.P.S, all = (this.lv.n === 4 ? Object.keys(C) : MAIN).filter(c => !S.no.includes(c) && c !== q.c), on = this.th.map(t => t.c), rest = all.filter(c => !on.includes(c) && !this.got.some(g => g.c === c)), next = this.ask.slice(this.step).map(a => a.c); return pick(this.lv.n === 1 && rest.length ? rest : all.filter(c => this.lv.q > 1 || !next.some(n => NEAR[n].includes(c)))) || q.own; }
  /** 市場の食べ物は、箱のうしろへ下がって、まだ集めていない色の、べつの物が出てくる */
  swap(q) { this.co.run((function* () { yield* tween(.3, p => { q.sink = p; }, ease.in); const have = c => this.got.some(g => g.c === c), L = q.real.filter(k => !this.th.some(t => t.k === k) && !have(T[k][1])), k = L.find(k => !this.th.some(t => t.c === T[k][1])) || L[0] || q.k; Object.assign(q, thing(k, T[k][1], [q.x, q.y, q.kind, q.l], (q.B[2] - q.B[0] > q.B[3] - q.B[1] ? q.B[2] - q.B[0] : q.B[3] - q.B[1]) * q.s), { real: q.real, sink: 1, w: 0 }); this.look(q); yield .1; fx('pop', { v: .4 }); yield* tween(.42, p => { q.sink = 1 - p; }, ease.back); q.sink = 0; }).bind(this)()); }
  /** ちがう色をさわった時。物は自分の色を言って、首をふる */
  wrong(q) { q.j.v += 13; q.no = .7; say('c_' + q.c); note('mbox', 62, { v: .4 }); note('mbox', 60, { v: .35, t: .14 }); this.nod.v += 9; this.bad++; this.rep = 6; if (this.bad === 2) this.lv.miss(); this.A.forEach(a => { a.no = .8; }); }
  *finish() {
    if (this.fin) return; this.cur = null; this.fin = 1; this.bows = this.got.map(g => g.rgb.map(Math.round)); this.tip = null; this.vis = null; const one = this.lv.n === 1; this.fx.rain(24); fx('tada', { v: .5 }); this.A.forEach(a => { a.eyes = 'happy'; a.hop(1.3); }); this.co.run((function* () { for (let i = 0; i < 4; i++) { const g = this.got[i]; if (g) { g.s.v += 5; note('bell', [72, 76, 79, 84][i], { v: .3 }); } yield* tween(.42, p => { this.bow = i + p; }, ease.sine); } for (const q of this.th) { q.u.v -= rnd(90, 190); yield .05; } }).bind(this)());
    yield .7; const w = this.rounds % 2 ? 'enogu' : pick(['kirei', 'yatta', 'sugoi']); say(w); yield 1.6; yield () => !talkLeft(); this.A.forEach(a => { a.eyes = 'open'; }); this.done.to = 1; this.idle.touch(); if (this.rounds % 2 && !one) { yield .3; say('mawari'); } yield 2.6; yield () => !talkLeft(); if (app.breath()) return;
    if (one) { yield () => this.idle.t > 6; if (this.fin && this.mode === 'things') this.begin(); }   // 赤ちゃんは、ボタンを押さなくても、次の景色へ進む
  }
  // ---- 指
  down(f) {
    this.idle.touch(); this.asked = 0; const inCirc = Math.hypot(f.x - this.cx, f.y - this.cy) < R0;
    if (this.mode === 'ask') { if (Math.hypot(f.x - this.cx, f.y - (this.cy - 36)) < 74) this.camera(); else if (Math.abs(f.y - (this.cy + 80)) < 28 && Math.abs(f.x - this.cx) < 110) this.useThings(); else this.poke(f); return; }
    if (this.fin && this.done.x > .5) { const y = this.py; if (Math.hypot(f.x - (W / 2 - 62), f.y - y) < 48) { fx('pop2'); return app.go('paint', {}, f); } if (Math.hypot(f.x - (W / 2 + 62), f.y - y) < 54) { fx('pop2'); return this.begin(); } }
    const i = this.got.findIndex(g => !g.drop && Math.hypot(f.x - this.slot(g.i), f.y - this.ty) < 34); if (i >= 0) { const g = this.got[i]; g.s.v += 7; if (!this.busyT) say('c_' + g.c); note('mari', [60, 64, 67, 72][i], { v: .6 }); return; }
    if (this.Q && !this.fin && Math.abs(f.y - this.py) < 44 && Math.abs(f.x - W / 2) < 118) { if (!this.busyT) { this.speak(); this.rep = 0; } this.pop.v += 4; note('mbox', 76, { v: .3 }); return; }
    if (!inCirc) return this.poke(f);
    if (this.mode === 'cam') return this.shoot(f);
    if (this.iris > .3) return this.poke(f);
    if (this.vis && Math.hypot(f.x - this.vis.x, f.y - this.vis.y) < 40) return this.lucky();
    f.win = 1; f.pan0 = this.pan; const q = this.near(f.x, f.y, this.lv.n === 1 ? 62 : 34);
    if (this.lv.n === 1) { if (!q) return this.poke(f); if (this.busyT > 0 || this.fin || !this.on) return this.react(q, .7); return this.take(q.c, C[q.c][1], ...this.mid(q), q); }
    // ★2 から上は、景色を指で動かせる。動かしたのか、えらんだのかは、離した時か、少し止まった時に決める
    f.pick = q; f.held = 0; if (q) this.react(q, .55); else { this.fx.ring(f.x, f.y, 30); note('mbox', [72, 74, 76, 79, 81, 84][Math.floor(clamp((f.x - this.cx + R0) / R0 / 2, 0, .99) * 6)], { v: .26 }); } this.fs ||= new Set(); this.fs.add(f);
  }
  move(f) { if (!f.win || this.mode !== 'things' || this.lv.n === 1) return; this.idle.touch(); if (!f.slide && Math.hypot(f.x - f.sx, f.y - f.sy) > 13) { f.slide = 1; f.pan0 = this.pan + (f.x - f.sx); this.panTo = null; } if (f.slide && this.lead(f) && !this.busyT) { const to = clamp(f.pan0 - (f.x - f.sx), -PAN, PAN); this.pv = (to - this.pan) * 14; this.pan = to; } }
  lead(f) { for (const q of this.fs || []) if (q.slide) return q === f; return false; }
  up(f) { if (!this.fs?.has(f)) return; this.fs.delete(f); if (!f.slide && !f.cancel) this.choose(f); }
  choose(f) {
    if (f.done || this.busyT > 0 || !this.cur || this.fin) return; f.done = 1; const q = f.pick;
    if (q) { if (fits(this.lv.n, this.cur, q.c)) this.take(q.c, C[q.c][1], ...this.mid(q), q); else this.wrong(q); return; }
    const c = nameOf(...this.under(f.x, f.y), this.lv.n === 4); if (c && fits(this.lv.n, this.cur, c)) this.take(c, C[c][1], f.x, f.y);
  }
  /** カメラの時。さわると、いま見えている色をとる */
  shoot(f) { const c = this.see.n; if (this.busyT > 0) return this.poke(f); if (!c) { this.ring.v += 3; fx('pop'); return; } if (this.lv.n > 2 && !fits(this.lv.n, this.cur, c)) { say('c_' + c); this.nod.v += 9; note('mbox', 62, { v: .4 }); this.bad++; return; } this.take(c, this.see.rgb, this.cx, this.cy); }
  /** 虹色のお客さんをつかまえた。景色の色が、ぜんぶ入れかわる */
  lucky() {
    const { x, y } = this.vis; this.vis = null; fx('sparkle', { v: .6 }); [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => note('harp', m, { v: .6, t: i * .07 })); if (!this.busyT) say('ooatari'); this.fx.confetti(x, y, 26, 1); this.A.forEach(a => { a.hop(1.2); a.eyes = 'happy'; }); this.busyT = Math.max(this.busyT, 1.6);
    const keep = new Set((this.ask || []).slice(this.step).map(a => this.th.find(q => q.c === a.c))), L = this.th.filter(q => T[q.k][4] === 1 && !q.hot && !keep.has(q));
    this.co.run((function* () { for (const q of L.sort((a, b) => Math.hypot(...this.off(a, x, y)) - Math.hypot(...this.off(b, x, y)))) { q.c = this.fresh(q); this.look(q); this.react(q, .5); this.fx.ring(...this.mid(q), 40, `rgb(${C[q.c][1]})`); yield .1; } yield .4; this.A.forEach(a => { a.eyes = 'open'; }); }).bind(this)());
  }
  off(q, x, y) { const m = this.mid(q); return [m[0] - x, m[1] - y]; }
  /** 何もない所をさわっても、波紋と音で返す。動物は、とびはねる */
  poke(f) { const a = this.A.find(a => a.hit(f.x, f.y)); if (a) { a.hop(1); a.squash(.1); note('mari', a === this.A[0] ? 60 : 67, { v: .5 }); return; } this.fx.ring(f.x, f.y, 34); note('mbox', [72, 74, 76, 79, 81, 84][Math.floor(clamp(1 - f.y / V.h, 0, .99) * 6)], { v: .3 }); }
  /** カメラの窓のまん中の色を読む */
  read() {
    const v = this.video; if (!v || v.readyState < 2) return; const s = Math.min(v.videoWidth, v.videoHeight) * .26, fine = this.lv.n === 4; this.pg.setTransform(1, 0, 0, 1, 0, 0); this.pg.drawImage(v, (v.videoWidth - s) / 2, (v.videoHeight - s) / 2, s, s, 0, 0, 24, 24); const d = this.pg.getImageData(0, 0, 24, 24).data, n = {};
    for (let i = 0; i < d.length; i += 4) { const k = nameOf(d[i], d[i + 1], d[i + 2], fine); if (!k) continue; const q = n[k] ||= [0, 0, 0, 0]; q[0]++; q[1] += d[i]; q[2] += d[i + 1]; q[3] += d[i + 2]; }
    const best = Object.entries(n).sort((a, b) => b[1][0] - a[1][0])[0], mine = this.cur && Object.entries(n).filter(([k]) => fits(this.lv.n, this.cur, k)).sort((a, b) => b[1][0] - a[1][0])[0]; const q = mine && mine[1][0] > 576 * .36 ? mine : best && best[1][0] > 576 * .5 ? best : null; this.see = q ? { n: q[0], rgb: [q[1][1], q[1][2], q[1][3]].map(v => v / q[1][0]) } : { n: '', rgb: this.see.rgb };
  }
  update(dt) {
    this.t += dt; const t = this.t, n = this.lv.n, things = this.mode === 'things'; this.co.update(dt); this.fx.update(dt); spring(this.pop, 1, 3, .4, dt); spring(this.ring, 1, 3, .3, dt); spring(this.nod, 0, 3.4, .16, dt); spring(this.done, this.done.to || 0, 2.6, .5, dt); this.busyT = Math.max(0, this.busyT - dt); if (this.show) this.sw = clamp((this.sw || 0) + dt / 1.7); for (const g of this.got) spring(g.s, g.s.to || 1, 3, .35, dt);
    const on = !this.fin && this.mode !== 'ask' && (this.cur || n === 1), live = this.tip && things ? this.mid(this.tip) : null;
    this.A.forEach((a, i) => { a.no = Math.max(0, (a.no || 0) - dt); a.hr = a.no ? Math.sin(a.no * 22) * .16 : 0; a.look = live && (this.bad || n === 1) ? { x: live[0], y: live[1] } : { x: this.cx, y: this.cy }; const up = this.fin ? 2.2 + Math.sin(t * 9 + i * 2) * .3 : on ? 2.25 : .42; if (i) a.aL = up; else a.aR = -up; if (this.fin) { if (i) a.aR = -up; else a.aL = up; } else if (i) a.aR = -.42; else a.aL = .42; a.update(dt); });
    if (this.mode === 'cam') { if ((this.tick = (this.tick || 0) + dt) > .09) { this.tick = 0; this.read(); } const c = this.see.n, ok = !this.busyT && !this.fin && (n === 1 ? c && !this.got.some(g => g.c === c) : c && fits(n, this.cur, c)); this.hold = clamp(this.hold + (ok ? dt / .75 : -dt * 1.6)); if (ok && !this.was) note('mbox', 79, { v: .3 }); this.was = ok; if (ok) this.idle.touch(); if (this.hold >= 1) this.take(c, this.see.rgb, this.cx, this.cy); }
    if (things && this.P) this.live(dt);
    if (this.mode === 'ask' && !this.wait && (this.askT += dt) > 15) this.useThings();   // 子どもが印をさわっただけの時は、元にもどる
    this.buttons[1].active = !!this.wait; this.idle.update(dt); if (on && !this.busyT && !talkLeft()) { this.rep += dt; if (this.Q && this.rep > ([14, 14, 14, 40, 90][this.asked || 0] ?? 240)) { this.rep = 0; this.asked = (this.asked || 0) + 1; this.speak(); this.pop.v += 4; } }   // 置いたままの時に、うるさくないように、だんだん間をあける
  }
  /** 窓の中の、小さなくらし */
  live(dt) {
    const t = this.t, n = this.lv.n, S = this.P.S, sea = this.P.id === 'sea';
    if (!this.lead2()) { if (this.panTo != null) { this.pan += (this.panTo - this.pan) * Math.min(1, dt * 2.2); if (Math.abs(this.panTo - this.pan) < .5) this.panTo = null; } else { this.pan = clamp(this.pan + this.pv * dt, -PAN, PAN); this.pv *= Math.exp(-dt * 4); } }
    for (const f of this.fs || []) { f.held += dt; if (!f.slide && !f.done && f.held > .22) this.choose(f); }
    for (const q of this.th) {
      const a = t + q.t0; spring(q.j, 0, 3, .16, dt); spring(q.z, 0, 3.6, .22, dt); if (q.u.v || q.u.x) { q.u.v += 900 * dt; q.u.x += q.u.v * dt; if (q.u.x > 0) { q.u.x = 0; if (q.u.v > 70) q.z.v -= 2.4; q.u.v = 0; } } q.no = Math.max(0, (q.no || 0) - dt);
      if (q.kind === 'a') { q.dx = Math.sin(a * .5) * 5; q.dy = Math.sin(a * .8) * 6; q.r = Math.sin(a * .7) * .07; } else if (q.kind === 'w') { q.dx = Math.sin(a * .45) * 6; q.dy = Math.sin(a * 1.25) * 3; q.r = Math.sin(a * 1.25 + .9) * .07; } else if (q.kind === 'h') q.r = Math.sin(a * 1.2) * .06; else if (q.kind === 'r') { q.dx = Math.sin(a * .4) * 9; q.dy = -Math.abs(Math.sin(a * 9)) * .7; q.r = 0; } else q.r = Math.sin(a * 1.3) * .014;
      if ((q.tick -= dt) < 0) { q.tick = rnd(3, 8); if (!q.hot && !this.tip) { if (q.k === 'tori' || q.k === 'hiyoko' || q.k === 'usagi' || q.k === 'kaeru') q.u.v -= 110; else q.j.v += rnd(-1, 1) * 1.6; } }
      const want = this.cur ? q.c === this.cur : n === 1, lit = want && !this.busyT && (this.bad >= 2 || this.bad === 1 && n > 1 && this.idle.t > .8) ? (this.bad >= 2 ? 1 : .5) : 0; q.glow += (lit - q.glow) * Math.min(1, dt * 4);
    }
    // 手本の指が、さす物
    const go = !this.busyT && !this.fin && this.iris < .1 && (n === 1 ? this.on : this.cur), w = n < 3 ? 2 : this.bad >= 2 ? 1.6 : 1e9;
    if (go && this.idle.t > w) { if (!this.tip || !this.th.includes(this.tip) || (n === 1 ? this.got.some(g => g.c === this.tip.c) && this.th.some(q => !this.got.some(g => g.c === q.c)) : this.tip.c !== this.cur)) { const L = this.th.filter(q => n === 1 ? !this.got.some(g => g.c === q.c) : q.c === this.cur), o = q => Math.hypot(...this.off(q, this.cx, this.cy)); this.tip = L.sort((a, b) => o(a) - o(b))[0] || (n === 1 ? this.th[0] : null); } if (this.tip && n > 1) { const x = this.X(this.tip) - this.cx; if ((Math.abs(x) > 92 || seen(this.tip, x) < .64) && this.panTo == null) this.panTo = clamp(this.pan + (x - Math.sign(x) * 40) / S.L[this.tip.l][1], -PAN, PAN); } } else if (!go || this.idle.t < .1) this.tip = null;
    // ときどき来る、虹色のお客さん
    if (this.P.rare && !this.fin && go && !this.vis && (this.P.late = (this.P.late ?? 5) - dt) < 0) { const s = Math.random() < .5 ? 1 : -1; this.P.late = 9; this.vis = { s, t: 0, x: this.cx - s * (R0 + 40), y0: rnd(-60, 10), k: sea ? 'sakana' : 'chou' }; fx('sparkle', { v: .3 }); }
    if (this.vis) { const v = this.vis; v.t += dt; v.x += v.s * 46 * dt; v.y = this.cy + v.y0 + Math.sin(v.t * 2.2) * 26; if (Math.abs(v.x - this.cx) > R0 + 46) this.vis = null; }
  }
  lead2() { for (const q of this.fs || []) if (q.slide) return true; return false; }
  // ---- 描く
  layers(g, after) { const { cx, cy, t } = this, L = this.P.S.L; for (let i = 0; i < L.length; i++) { const [n, f, y = 0, x = 0, w = 0] = L[i]; if (i === 1 && this.P.S.sky) this.clouds(g); spr(g, 'col/' + n, cx + x - this.pan * f + (w ? Math.sin(t * .5 + i) * w : 0), cy + y + (w ? Math.sin(t * .9 + i * 1.7) * 2.4 : 0)); after?.(i); } }
  clouds(g) { const { cx, cy, t, pan } = this; for (const [n, x, y, s, v] of [['home/cloud1', 40, -104, .5, 3.2], ['home/cloud2', 210, -70, .52, 4.6]]) spr(g, n, cx - 230 + ((x + t * v - pan * .6) % 460 + 460) % 460, cy + y, s); }
  world(g) {
    if (!this.P) return; const { cx, cy } = this; this.layers(g, i => { for (const q of this.th) if (q.l === i) this.item(g, q); });
    if (this.vis) { const v = this.vis, q = T[v.k], s = 62 / Math.max(q[3][2] - q[3][0], q[3][3] - q[3][1]), im = rainbow(q[0], s), R = rect(q[0]); if (im) { g.save(); g.translate(v.x, v.y); g.rotate(Math.sin(v.t * 3) * .14); g.scale(s * (v.k === 'sakana' ? -v.s : 1) * (v.k === 'chou' ? .72 + Math.abs(Math.sin(v.t * 7)) * .28 : 1), s); g.drawImage(im, ...R); g.restore(); if (Math.random() < .3) this.fx.add({ k: 'f', x: v.x + rnd(-20, 20), y: v.y + rnd(-16, 16), life: .7, r: rnd(2, 4), step() { }, draw: (h, o, u) => dot(h, o.x, o.y, o.r * (1 - u), '#FFF1B8') }); } }
    if (this.bow > .01) this.arch(g);
  }
  /** ごほうび。集めた4色の、紙の虹。足もとは雲でかくす */
  arch(g) {
    const { cx, cy } = this, y = cy + 54; for (let i = 0; i < 4; i++) { const a = clamp(this.bow - i), q = this.bows?.[i]; if (!a || !q) continue; const n = 'col/arc' + i, im = dye(n, 'red', q, 1), R = rect(n); if (!im) continue; g.save(); g.beginPath(); g.moveTo(cx, y); g.arc(cx, y, 170, Math.PI, Math.PI * (1 + a)); g.closePath(); g.clip(); g.translate(cx, y); g.drawImage(im, ...R); g.restore(); } for (const [i, x, dy, k] of [[0, -54, 5, .74], [1, 52, 5, .74], [0, -104, 6, .92], [1, 103, 6, .92]]) { const s = ease.back(clamp(this.bow * 1.4 - i * 1.1)); if (s > 0) spr(g, 'home/cloud2', cx + x, y + dy, k * s); }
  }
  item(g, q) {
    const im = this.look(q); if (!im) return; const x = this.X(q), y = this.Y(q); if (Math.abs(x - this.cx) > R0 + 70) return; const { B, s } = q, R = rect(q.n), h = B[3] - B[1], px = (B[0] + B[2]) / 2, py = q.kind === 'a' ? (B[1] + B[3]) / 2 : q.kind === 'h' ? B[1] : B[3], big = 1 + q.z.x * .14 + (q.tk || 0);
    if (q.glow > .02) { const [a, b] = this.mid(q), r = Math.max(h, B[2] - B[0]) * s * (.92 + Math.sin(this.t * 5) * .06); g.save(); g.globalAlpha *= q.glow * .9; g.drawImage(halo(), a - r, b - r, r * 2, r * 2); g.restore(); }
    if ('gsrp'.includes(q.kind)) { const w = (B[2] - B[0]) * s * (q.kind === 'p' ? .4 : 1.06), up = clamp(-q.u.x / 50); g.save(); g.globalAlpha *= .8 * (1 - up * .6); g.drawImage(shade(), x - w * .46, this.cy + q.y - w * .1, w, w * .2); g.restore(); }
    g.save(); g.translate(x, y); g.rotate((q.r || 0) + q.j.x * .12 + (q.no ? Math.sin(q.no * 24) * .12 : 0) + (q.glow > .1 ? Math.sin(this.t * 6) * .06 * q.glow : 0)); g.scale(s * big, s * (1 + q.z.x * .1)); g.translate(-px, -py);
    if (q.glow > .3) { const o = rim(im, R), k = o.pad * R[2] / im.width; g.save(); g.globalAlpha *= clamp((q.glow - .3) * 2) * (.72 + Math.sin(this.t * 5) * .28); g.drawImage(o.c, R[0] - k, R[1] - k, R[2] + k * 2, R[3] + k * 2); g.restore(); }
    if (q.w < .01) g.drawImage(im, ...R); else { const P = dye(q.n, q.own, SIRO, s, 1), cut = clamp(B[1] - R[1] + h * q.w, 0, R[3]), k = P.height / R[3], j = im.height / R[3]; if (cut > 0) g.drawImage(P, 0, 0, P.width, cut * k, R[0], R[1], R[2], cut); if (cut < R[3] - .5) g.drawImage(im, 0, cut * j, im.width, im.height - cut * j, R[0], R[1] + cut, R[2], R[3] - cut); }
    g.restore(); if (q.kind === 'h' && (q.k === 'sock' || q.k === 'mitten')) spr(g, 'col/t_pin', x, y + 1, .8, 0);
  }
  /** 花の形に開く、紙のしぼり */
  shut(g, a, cx = this.cx, cy = this.cy) { for (const [q, c] of [[0, '#226A70'], [.1, '#2C7F84'], [.2, '#3A9AA0']]) { const p = clamp(a * 1.2 - q); if (p <= 0) continue; const r = (R0 + 14) * (1 - ease.io(p)); g.save(); g.beginPath(); g.arc(cx, cy, R0 + 14, 0, TAU); for (let i = 72; i >= 0; i--) { const b = i / 72 * TAU, u = r * (1 + .07 * Math.cos(b * 8 + q * 9 + p)); g.lineTo(cx + Math.cos(b) * u, cy + Math.sin(b) * u); } g.closePath(); g.shadowColor = 'rgba(20,20,45,.45)'; g.shadowBlur = 9 * V.k; g.shadowOffsetY = 3 * V.k; g.fillStyle = c; g.fill('evenodd'); g.shadowColor = 'transparent'; g.fillStyle = grain(g); g.fill('evenodd'); g.restore(); } }
  draw(g) {
    const { cx, cy } = this, n = this.lv.n, v = this.video, cam = this.mode === 'cam';
    g.save(); g.beginPath(); g.arc(cx, cy, R0 + 8, 0, TAU); g.clip();
    if (cam && v?.readyState >= 2) { const a = v.videoWidth / v.videoHeight, s = (R0 + 8) * 2, w = a > 1 ? s * a : s, h = a > 1 ? s : s / a; g.drawImage(v, cx - w / 2, cy - h / 2, w, h); }
    else if (this.mode === 'things') { g.fillStyle = '#BFE3EE'; g.fillRect(cx - 160, cy - 160, 320, 320); this.world(g); }
    else { g.fillStyle = '#CFE4E6'; g.fillRect(cx - 160, cy - 160, 320, 320); }
    if (cam && this.bow > .01) this.arch(g); if (this.iris > .001 && this.mode === 'things') this.shut(g, this.iris); g.restore();
    spr(g, 'col/frame', 0, V.h - 880 + this.dy);
    if (this.mode === 'ask') { const w = this.wait, z = w ? .92 : 1 + Math.sin(this.t * 2.6) * .02; spr(g, 'ui/btn', cx, cy - 38, 2.4 * z); spr(g, 'ui/i_cam', cx, cy - 38, 2.5 * z); if (w) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, q = (1 - (this.t * .9 + i / 8) % 1) ** 2; blob(g, C[MAIN[i]][1].map(v => v / 255), cx + Math.sin(a) * 62, cy - 38 - Math.cos(a) * 62, .1 + .1 * q); } txt(g, w ? 'カメラを じゅんびしています' : 'カメラで さがす', cx, cy + 37, 15); stamp(g, 'cl_no', cx - 104, cy + 50, 210, 66, q => { card(q, cx - 91, cy + 61, 182, 38, 19, '#FFFDF6', 5); txt(q, 'カメラを つかわない', cx, cy + 80.5, 13.5, { color: '#5B4A5E' }); }); txt(g, '映像は、このiPhoneの中で色を見るだけです。', W / 2, cy + R0 + 66, 12.5, { color: '#5B4A5E' }); txt(g, '送ることも、残すこともありません。', W / 2, cy + R0 + 86, 12.5, { color: '#5B4A5E' }); }
    if (cam && !this.fin) this.sight(g);
    this.A.forEach(a => a.draw(g)); spr(g, 'col/tray', W / 2, this.ty); if (!this.fin) this.label(g);
    for (const q of this.got) if (!q.drop) blob(g, q.rgb.map(v => Math.round(v) / 255), this.slot(q.i), this.ty, 1.06 * q.s.x, q.i);
    const d = this.done.x; if (d > .02) this.ends(g, d);
    this.fx.draw(g); for (const q of this.got) if (q.drop && q.a) blob(g, q.rgb.map(v => Math.round(v) / 255), q.x, q.y, 1.06 * q.s.x, q.i);
    this.hint(g);
  }
  /** カメラの照準。見えている色と、待つ間の輪 */
  sight(g) {
    const { cx, cy } = this, r = 34 * this.ring.x, c = this.see.n, k = this.cur && !fits(this.lv.n, this.cur, c) ? this.cur : c; g.save(); g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,.95)'; g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 4 * V.k; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.stroke(); g.restore();
    if (c) { g.save(); g.fillStyle = `rgb(${this.see.rgb.map(Math.round)})`; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.arc(cx + r * .74, cy + r * .74, 10, 0, TAU); g.fill(); g.stroke(); g.restore(); }
    let h = this.hold; const u = this.idle.t - 2.2, on = !this.busyT && (this.cur || this.lv.n === 1);
    // お手本：同じ色の物が、輪の中へ入ってきて、待つと輪がいっぱいになる
    if (on && u > 0 && h < .02) { const p = u % 6.5, a = clamp(p * 4) * clamp((3.6 - p) * 4); if (a > 0) { const c0 = this.lv.n === 2 ? this.cur : null, q = T.koppu, e = ease.io(clamp(p / 1.2)), x = lerp(cx + 96, cx, e), y = lerp(cy + 84, cy, e), s = 58 / 91, im = c0 ? c0 === q[1] ? mip(q[0], s) : dye(q[0], q[1], C[c0][1], s) : dye(q[0], q[1], USU, s, 1); if (im) { g.save(); g.globalAlpha *= a * .96; g.translate(x, y); g.scale(s, s); g.translate(-7, 0); g.drawImage(im, ...rect(q[0])); g.restore(); h = clamp((p - 1.35) / 1.1) * a; if (p > 2.5 && p < 2.5 + 1 / 30) { this.ring.v += 4; } } } }
    if (h > .01) { g.save(); g.lineCap = 'round'; g.strokeStyle = k ? `rgb(${C[k][1]})` : '#F6C445'; g.lineWidth = 11; g.beginPath(); g.arc(cx, cy, R0 + 9, -TAU / 4, -TAU / 4 + TAU * h); g.stroke(); g.lineWidth = 7; g.beginPath(); g.arc(cx, cy, r + 8, -TAU / 4, -TAU / 4 + TAU * h); g.stroke(); g.restore(); }
  }
  /** 札。★2 色の名前 / ★3 色のない絵 / ★4 2つの絵の具 */
  label(g) {
    const n = this.lv.n, y = this.py, s = this.pop.x, last = this.got.at(-1); if (this.mode === 'ask') return; g.save(); g.translate(W / 2 + this.nod.x * 5, y); g.rotate(Math.sin(this.t * 1.7) * .015 + this.nod.x * .03);
    if (n === 1) { if (last && !this.fin) { const k = clamp(last.s.x, 0, 1.2); g.scale(k, k); this.name(g, last.c); } g.restore(); return; }
    if (!this.Q) { g.restore(); return; } g.scale(s, s); const Q = this.Q, shown = this.show && this.sw > .55;
    if (n === 2 || n === 3 && shown) this.name(g, Q.a || Q.c);
    else if (n === 3) { stamp(g, 'cl_q3', -108, -50, 220, 108, q => { card(q, -96, -40, 192, 80, 24, '#FFFDF6', 8); q.fillStyle = '#C9BBA6'; for (const d of [-6, 6]) { q.beginPath(); q.roundRect(2, d - 3, 20, 6, 3); q.fill(); } }); const [, p] = SM[Q.c], im0 = Object.values(T).find(t => t[0] === p), B = im0 ? im0[3] : [-50, -50, 50, 50], k = 62 / Math.max(B[2] - B[0], B[3] - B[1]), a = dye(p, Q.c, USU, k, 1), R = rect(p), w = this.show ? clamp(this.sw * 2.6) : 0; if (a) { g.save(); g.translate(-46, 0); g.rotate(Math.sin(this.t * 2.2) * .04); g.scale(k, k); g.translate(-(B[0] + B[2]) / 2, -(B[1] + B[3]) / 2); g.drawImage(a, ...R); const m = Q.a && Q.a !== Q.c && !SM[Q.c][3]?.includes(Q.a) ? dye(p, Q.c, C[Q.a][1], k) : mip(p, k); if (w && m) { const cut = R[3] * (1 - w), j = m.height / R[3]; g.drawImage(m, 0, cut * j, m.width, m.height - cut * j, R[0], R[1] + cut, R[2], R[3] - cut); } g.restore(); } this.what(g, 54, 0); }
    else { stamp(g, 'cl_q4', -130, -50, 262, 108, q => { card(q, -118, -40, 236, 80, 24, '#FFFDF6', 8); q.fillStyle = '#C9BBA6'; for (const [x, y, w, h] of [[-52, -3, 18, 6], [-46, -9, 6, 18], [29, -9, 19, 6], [29, 3, 19, 6]]) { q.beginPath(); q.roundRect(x, y, w, h, 3); q.fill(); } }); this.mixing(g, Q); }
    g.restore();
  }
  name(g, c) { const [k, rgb] = C[c], sz = 38, w = width(k, sz) + 86; stamp(g, 'cl_' + c, -w / 2 - 14, -46, w + 30, 100, q => { card(q, -w / 2, -34, w, 68, 22, '#FFFDF6', 8); ink(q, k, 28, 0, sz, { w: .15, color: c === 'white' ? '#A89C8C' : `rgb(${rgb.map(v => Math.round(v * .9))})` }); }); blob(g, rgb.map(v => v / 255), -w / 2 + 36, 0, .9 + Math.sin(this.t * 4) * .03); }
  /** まだ分からない色。灰色の丸に「?」 */
  what(g, x, y) { const s = 1 + Math.sin(this.t * 4) * .05; g.save(); g.translate(x, y); g.scale(s, s); stamp(g, 'cl_what', -30, -30, 62, 64, q => { q.save(); q.setLineDash([5, 5]); q.lineWidth = 3; q.strokeStyle = '#C9BBA6'; q.beginPath(); q.arc(0, 0, 23, 0, TAU); q.stroke(); q.restore(); ink(q, '?', 0, 1, 34, { w: .16, color: '#B8A88F' }); }); g.restore(); }
  /** 見つかると、2つの絵の具がまわりながら1つになる */
  mixing(g, Q) {
    const r = Q.r || Q.c, [a, b] = MQ[r], p = this.show ? this.sw : 0, xs = [-82, -4, 80], col = c => C[c][1].map(v => v / 255), e = ease.io(clamp(p * 2.4)), th = p * 11, m = clamp((p - .4) / .5), st = Math.round(m * 5) / 5, blend = (u, v) => u.map((x, i) => Math.round(lerp(x, v[i], st) * 255) / 255);
    [[a, 0], [b, 1]].forEach(([c, i]) => { const q = Q.miss === i && !this.show; const d = 25 * (1 - clamp((p - .5) / .4)), x = lerp(xs[i], xs[2] + Math.cos(th + i * Math.PI) * d, e), y = Math.sin(th + i * Math.PI) * d * e; if (q) this.what(g, xs[i], 0); else blob(g, col(c), xs[i], 0, 1 + Math.sin(this.t * 3 + i) * .03, i); if (p > 0 && m < 1) blob(g, blend(col(c), col(r)), x, y, lerp(1, .82, e), th * .6 + i); });
    if (Q.r && !this.show) blob(g, col(r), xs[2], 0, 1.05 + Math.sin(this.t * 4) * .03); else if (m >= 1) blob(g, col(r), xs[2], 0, 1.12 + Math.sin(clamp((p - .9) * 10) * Math.PI) * .2, th * .6); else if (!p) this.what(g, xs[2], 0);
  }
  /** 終わりの2つのボタン。絵の具であそぶ / 次の景色へ */
  ends(g, d) {
    const y = this.py, x0 = W / 2 - 62, x1 = W / 2 + 62; spr(g, 'ui/btn', x0, y, 2 * d); this.got.forEach((q, i) => blob(g, q.rgb.map(v => Math.round(v) / 255), x0 + [-15, 1, 15, 3][i] * d, y + [3, -14, 1, 15][i] * d, .34 * d, i)); spr(g, 'ui/i_pen', x0 + 13 * d, y + 13 * d, 1.5 * d);
    const k = d * (1 + Math.sin(this.t * 4) * .035); if (this.mode === 'cam') { spr(g, 'ui/btn', x1, y, 2 * k); spr(g, 'ui/i_cam', x1, y, 1.9 * k); return; }
    g.save(); g.translate(x1, y); g.scale(k, k); stamp(g, 'cl_nx0', -60, -60, 122, 126, q => card(q, -46, -46, 92, 92, 46, '#2F868B', 7)); const N = this.nx; g.save(); g.beginPath(); g.arc(0, 0, 38, 0, TAU); g.clip(); if (N?.ok && !N.pics.some(p => !mip(p, .27))) { for (const [n, , y = 0, x = 0] of N.S.L) spr(g, 'col/' + n, x * .27, y * .27, .27); } else { g.fillStyle = '#CFE9F1'; g.fillRect(-40, -40, 80, 80); } g.restore();
    stamp(g, 'cl_nx1', -60, -60, 122, 126, q => { q.lineWidth = 9; q.strokeStyle = '#36949A'; q.beginPath(); q.arc(0, 0, 41, 0, TAU); q.stroke(); q.strokeStyle = 'rgba(255,255,255,.25)'; q.lineWidth = 2; q.beginPath(); q.arc(-1, -1, 43, Math.PI, Math.PI * 1.6); q.stroke(); }); spr(g, 'ui/btn', 32, 30, .82); spr(g, 'ui/i_next', 32, 30, .9); g.restore();
  }
  /** お手本の指 */
  hint(g) {
    if (app.moving || this.mode === 'ask') return; const t = this.idle.t, n = this.lv.n;
    if (this.fin) { if (this.done.x > .9 && t > 2.6) pointer(g, W / 2 + 62, this.py, t - 2.6); return; }
    if (this.mode !== 'things' || this.busyT) return;
    if (this.tip) { const [x, y] = this.mid(this.tip); if (Math.hypot(x - this.cx, y - this.cy) < R0) pointer(g, x, y, t - (n < 3 ? 2 : 1.6)); return; }
    if (n > 2 && this.cur && this.bad < 2 && t > 6) { const u = (t - 6) % 7.5; if (u < 2.6) { const p = ease.io(clamp((u - .4) / 1.5)), a = clamp(u * 4) * clamp((2.6 - u) * 4); spr(g, 'pnd/hand1', this.cx + 60 - p * 120 + 15, this.cy + 66 + 37, .62, .1, 1, 1, a); if (u > .4 && u < 1.9) this.pv = -(this.sgn ||= this.pan > 0 ? -1 : 1) * 40; } else { this.sgn = 0; if (u > 3.4 && u < 6.4) pointer(g, W / 2 + 60, this.py + 6, u - 3.4); } }   // 答えは教えず、窓を動かせることと、札をさわると もう一度聞けることだけを見せる
  }
  leave() { this.gone = 1; this.stopCam(); document.removeEventListener('visibilitychange', this.onHide); }
}
// ---- 絵の小道具
let sh = null, ha = null;
/** 足もとの影 */
function shade() { if (sh) return sh; sh = canvas(96, 32); const g = sh.getContext('2d'); g.scale(1, 1 / 3); const q = g.createRadialGradient(48, 48, 4, 48, 48, 48); q.addColorStop(0, 'rgba(38,20,48,.5)'); q.addColorStop(.5, 'rgba(38,20,48,.26)'); q.addColorStop(1, 'rgba(38,20,48,0)'); g.fillStyle = q; g.fillRect(0, 0, 96, 96); return sh; }
/** ヒントの光 */
function halo() { if (ha) return ha; ha = canvas(160, 160); const g = ha.getContext('2d'), q = g.createRadialGradient(80, 80, 10, 80, 80, 80); q.addColorStop(0, 'rgba(255,248,214,1)'); q.addColorStop(.5, 'rgba(255,240,180,.8)'); q.addColorStop(1, 'rgba(255,236,170,0)'); g.fillStyle = q; g.fillRect(0, 0, 160, 160); return ha; }
const rims = shelf(1.5e6);
/** 物の形にそった、うす黄色のふちどり。影は数えない */
function rim(im) {
  const old = rims.get(im); if (old) return old; const pad = Math.round(im.width * .05) + 2, a = canvas(im.width, im.height), q = a.getContext('2d', { willReadFrequently: true }); q.drawImage(im, 0, 0); const D = q.getImageData(0, 0, a.width, a.height), p = D.data;
  for (let i = 0; i < p.length; i += 4) { p[i] = 255; p[i + 1] = 246; p[i + 2] = 190; p[i + 3] = clamp((p[i + 3] - 215) / 30) * 255; } q.putImageData(D, 0, 0);
  const c = canvas(im.width + pad * 2, im.height + pad * 2), g = c.getContext('2d'); for (let i = 0; i < 20; i++) g.drawImage(a, pad + Math.cos(i / 20 * TAU) * pad * .8, pad + Math.sin(i / 20 * TAU) * pad * .8); const o = { c, pad, width: c.width, height: c.height }; rims.set(im, o); return o;
}
/** 虹色に染めた絵 */
function rainbow(n, s) {
  const im = mip(n, s); if (!im) return null; const key = 'niji' + n + im.width, old = dyed.get(key); if (old) return old; const c = canvas(im.width, im.height), q = c.getContext('2d'); q.drawImage(im, 0, 0); const L = q.createLinearGradient(0, 0, c.width, c.height * .5); ['#F0625A', '#F59A4A', '#F8D25A', '#6CC27A', '#5BA9E0', '#9A78CC', '#F0625A'].forEach((v, i) => L.addColorStop(i / 6, v)); q.globalCompositeOperation = 'color'; q.fillStyle = L; q.fillRect(0, 0, c.width, c.height); q.globalCompositeOperation = 'destination-in'; q.drawImage(im, 0, 0); return dyed.set(key, c);
}
