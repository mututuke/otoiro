// もじのえの中身。[字, ローマ字, [空, 丸い紙, 丘] の色, 札の字の色, さわった時の動き, 音]
import { FAT } from '../kana.js';
const SKY = ['#BFE0EA', '#E2F2F5', '#B4DB9C'], LEAF = ['#CDE8CF', '#E3F3DF', '#A9D68F'], SUN = ['#FBE6B4', '#FDF2D0', '#CFE6A0'], SEA = ['#CBE8EF', '#E6F5F7', '#8FD0DB'], AIR = ['#CFE8F2', '#E6F4F7', '#BCE0A0'], ROSE = ['#F9D6DD', '#FCE8EA', '#F4BFC9'], CORN = ['#F6D9B8', '#FAE8CF', '#E9BE8E'], MINT = ['#CFEAD8', '#E4F4E6', '#A8D8B4'], LILA = ['#DDD5EE', '#EFEBF7', '#C6B9E0'],
  NIGHT = ['#33497F', '#41598F', '#2A3D6E'], FEST = ['#3A3566', '#4B4580', '#2A2852'], DUSK = ['#2F5964', '#41757F', '#234650'];
export const DARK = new Set([NIGHT, FEST, DUSK]);
export const HIRA = [
  ['あ', 'a', LILA, '#4C9A57', 'pulse', 'n:harp:67,72,76,79'], ['い', 'i', SUN, '#5E9F3C', 'crawl', 'f:shaker'], ['う', 'u', SEA, '#4C5A82', 'slither', 'f:splash'], ['え', 'e', SKY, '#5E9F3C', 'run', 'f:shaker'], ['お', 'o', CORN, '#33497F', 'float', 'n:mbox:72,74,76,79,84'],
  ['か', 'ka', ROSE, '#5E9F3C', 'shake', 'f:stick'], ['き', 'ki', AIR, '#8A5A3B', 'sway', 'f:rustle'], ['く', 'ku', LEAF, '#E87A2C', 'hop', 'f:chirp0'], ['け', 'ke', MINT, '#C98B4E', 'swing', 'f:ka'], ['こ', 'ko', MINT, '#D9402F', 'hop', 'f:splash'],
  ['さ', 'sa', LEAF, '#A8683A', 'swing', 'f:boing'], ['し', 'shi', SKY, '#E08A2E', 'hop', 'f:pop'], ['す', 'su', SUN, '#D9402F', 'shake', 'n:bell:84,88,84,88'], ['せ', 'se', AIR, '#A66F3F', 'sway', 'f:swishU'], ['そ', 'so', CORN, '#33497F', 'float', 'f:swishU'],
  ['た', 'ta', SEA, '#E2543F', 'slither', 'f:plop'], ['ち', 'chi', NIGHT, '#D9981F', 'spin', 'n:mbox:67,71,74,79'], ['つ', 'tsu', NIGHT, '#D9981F', 'float', 'f:sparkle'], ['て', 'te', SUN, '#5BA653', 'crawl', 'f:chirp1'], ['と', 'to', SUN, '#3D7CC9', 'shake', 'n:bell:86,86,86,86'],
  ['な', 'na', SUN, '#6B4A9C', 'hop', 'f:pop'], ['に', 'ni', SKY, '#E8832F', 'hop', 'f:pop2'], ['ぬ', 'nu', MINT, '#E2584B', 'pulse', 'f:boing'], ['ね', 'ne', SKY, '#E08A2E', 'sway', 'f:pop'], ['の', 'no', CORN, '#1F5B48', 'spin', 'f:flip'],
  ['は', 'ha', FEST, '#E9A52B', 'pulse', 'f:don'], ['ひ', 'hi', LEAF, '#8A5230', 'shake', 'f:pop2'], ['ふ', 'fu', LILA, '#8A5A3B', 'hop', 'n:flute:62,59'], ['へ', 'he', AIR, '#8A63B5', 'slither', 'f:shaker'], ['ほ', 'ho', DUSK, '#D9A02F', 'pulse', 'f:sparkle'],
  ['ま', 'ma', SKY, '#4C9A57', 'pulse', 'f:pop'], ['み', 'mi', LEAF, '#6B7384', 'shake', 'f:swishU'], ['む', 'mu', SUN, '#9C6B43', 'shake', 'f:stick'], ['め', 'me', ROSE, '#E9A52B', 'shake', 'f:rustle'], ['も', 'mo', SKY, '#5B3A26', 'hop', 'f:plop'],
  ['や', 'ya', SUN, '#4C9A57', 'hop', 'f:plop'], ['ゆ', 'yu', CORN, '#33497F', 'float', 'f:splash'], ['よ', 'yo', LILA, '#5E9F3C', 'sway', 'f:sparkle'],
  ['ら', 'ra', SKY, '#D9981F', 'pulse', 'n:brass:67,72,76,79'], ['り', 'ri', ROSE, '#D9402F', 'sway', 'f:flip'], ['る', 'ru', ROSE, '#D9981F', 'spin', 'f:sparkle'], ['れ', 're', LEAF, '#8F6B44', 'run', 'f:stick'], ['ろ', 'ro', NIGHT, '#F08A3C', 'launch', 'f:swishU'],
  ['わ', 'wa', CORN, '#3E9A78', 'chomp', 'f:clap'], ['を', 'wo', SUN, '#3D9CC9', 'slither', 'f:splash'], ['ん', 'n', MINT, '#D9981F', 'float', 'f:rustle']];
/** 白い絵になる字は、ぬる前の紙に、うすい影の色をつけておく（白い紙に白をぬっても、見えないため） */
export const BLANK = { me: '#A3ABBE', yu: '#AEBFD6', ya: '#D3C6A8', ro: '#A9BAD8', n: '#FFFFFF' };
/** 絵になった時に、画面からはみ出す字の [横ずらし, 縮め, 縦ずらし] */
export const OFF = { shi: [-42, 1], he: [16, .9], ku: [16, .93], me: [0, .88, -8], so: [0, .92, -14], ke: [0, .93, 12], ha: [0, .94, 0] };
/** 下から せり上がる絵と、丸い紙の中だけに見せる絵 */
export const RISE = new Set(['he', 'u', 'mo', 'ma', 'wo', 'yu', 'so', 'wa']), CLIP = new Set(['ki', 'wo']);
export const ROW = ['あいうえお', 'かきくけこ', 'さしすせそ', 'たちつてと', 'なにぬねの', 'はひふへほ', 'まみむめも', 'や　ゆ　よ', 'らりるれろ', 'わ　を　ん'];
export const RC = ['#E2483D', '#F08A3C', '#D9981F', '#5DA667', '#2F7A5B', '#2C9AA0', '#3D7CC9', '#5B62B8', '#8A63B5', '#E86F8C'];
export const kata = s => s.replace(/[ぁ-ん]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60));
const PAL = [SKY, SUN, ROSE, MINT, LILA, CORN, SEA, LEAF];
/** 声の名前。「ん」だけ、絵の名前とちがう */
export const vo = r => r === 'n' ? 'nn' : r;
/** 点々と丸の字。[字, ローマ字, 絵, 言葉の声, 動き, 音] */
const DAKU = [
  ['が', 'ga', 'let/p_gakkou', 'gakkou', 'hop', 'n:bell:76,72,74,67'], ['ぎ', 'gi', 'let/p_gyuunyuu', 'gyuunyuu', 'sway', 'f:plop'], ['ぐ', 'gu', 'let/p_gumi', 'gumi', 'hop', 'f:boing'], ['げ', 'ge', 'let/p_geta', 'geta', 'crawl', 'f:stick'], ['ご', 'go', 'tsu/w_gorira', 'gorira', 'hop', 'f:don'],
  ['ざ', 'za', 'let/p_zarigani', 'zarigani', 'crawl', 'f:ka'], ['じ', 'ji', 'let/p_jishaku', 'jishaku', 'shake', 'f:stick'], ['ず', 'zu', 'let/p_zubon', 'zubon', 'run', 'f:rustle'], ['ぜ', 'ze', 'let/p_zerii', 'zerii', 'pulse', 'f:boing'], ['ぞ', 'zo', 'let/p_zou', 'zou', 'swing', 'n:brass:60,64,67'],
  ['だ', 'da', 'tsu/w_daruma', 'daruma', 'swing', 'f:don'], ['ぢ', 'di', 'let/p_hanaji', 'hanaji', 'shake', 'f:pop'], ['づ', 'du', 'let/p_tsuki', 'mikazuki', 'float', 'f:sparkle'], ['で', 'de', 'tsu/w_densha', 'densha', 'run', 'n:mbox:67,72'], ['ど', 'do', 'tsu/w_doonatsu', 'doonatsu', 'spin', 'f:pop2'],
  ['ば', 'ba', 'pic/banana', 'banana', 'sway', 'f:pop'], ['び', 'bi', 'let/p_bisuketto', 'bisuketto', 'hop', 'f:ka'], ['ぶ', 'bu', 'let/p_budou', 'budou', 'swing', 'f:plop'], ['べ', 'be', 'let/p_bento', 'bento', 'pulse', 'n:mbox:72,76,79'], ['ぼ', 'bo', 'tsu/w_boushi', 'boushi', 'hop', 'f:flip'],
  ['ぱ', 'pa', 'tsu/w_pan', 'pan', 'pulse', 'f:pop'], ['ぴ', 'pi', 'tsu/w_piano', 'piano', 'hop', 'n:mbox:60,64,67,72'], ['ぷ', 'pu', 'let/p_purin', 'purin', 'pulse', 'f:boing'], ['ぺ', 'pe', 'let/p_pengin', 'pengin', 'swing', 'f:splash'], ['ぽ', 'po', 'let/p_posuto', 'posuto', 'hop', 'f:ka']];
/** 小学1年の漢字14と、2年の漢字10。形が絵に近い字や、身近なもの。[字, 絵の名前, 読み, 絵（[絵, x, y, 大きさ] をならべることもある）, 動き, 音] */
const KANJI = [
  ['山', 'yama', 'やま', 'let/p_yama', 'pulse', 'n:flute:67,74'], ['川', 'kawa', 'かわ', 'let/p_kawa', 'slither', 'f:splash'], ['木', 'ki', 'き', 'home/treeA', 'sway', 'f:rustle'], ['日', 'hi', 'ひ', 'pnt/st_hi', 'spin', 'n:harp:67,72,76'],
  ['月', 'tsuki', 'つき', 'let/p_tsuki', 'float', 'f:sparkle'], ['火', 'hi2', 'ひ', 'let/p_hi2', 'shake', 'f:rustle'], ['水', 'mizu', 'みず', 'let/p_mizu', 'hop', 'f:plop'], ['雨', 'ame', 'あめ', 'let/p_ame', 'float', 'f:splash'],
  ['目', 'me', 'め', 'let/p_me', 'pulse', 'f:pop'], ['口', 'kuchi', 'くち', 'let/p_kuchi', 'chomp', 'f:pop2'], ['田', 'ta', 'た', 'let/p_ta', 'crawl', 'f:rustle'], ['石', 'ishi', 'いし', 'let/p_ishi', 'hop', 'f:stick'],
  ['林', 'hayashi', 'はやし', [['home/treeA', -.24, .02, .74], ['home/treeA', .24, .06, .74]], 'sway', 'f:rustle'], ['森', 'mori', 'もり', [['home/treeA', 0, -.12, .66], ['home/treeA', -.31, .1, .66], ['home/treeA', .31, .12, .66]], 'sway', 'f:rustle'],
  ['星', 'hoshi', 'ほし', 'tsu/w_hoshi', 'spin', 'f:sparkle'], ['雲', 'kumo', 'くも', 'let/p_kumo', 'float', 'n:harp:67,72,76'], ['雪', 'yuki', 'ゆき', 'let/p_yuki', 'spin', 'n:mbox:84,79,76,72'], ['海', 'umi', 'うみ', 'let/p_umi', 'sway', 'f:splash'],
  ['米', 'kome', 'こめ', 'let/p_kome', 'hop', 'f:rustle'], ['羽', 'hane', 'はね', 'let/p_hane', 'float', 'f:swishU'], ['牛', 'ushi', 'うし', 'let/p_ushi', 'shake', 'n:horn:50,48'], ['馬', 'uma', 'うま', 'let/p_uma', 'run', 'f:ka'],
  ['鳥', 'tori', 'とり', 'frz/bird_b', 'float', 'f:chirp0'], ['魚', 'sakana', 'さかな', 'pnt/st_sakana', 'slither', 'f:splash']];
const pics = p => Array.isArray(p) ? p : [[p, 0, 0, 1]];
/** 名前の中の、小さい字と、のばす音。表には出さない */
export const TINY = Object.fromEntries([['っ', 'xtu'], ['ゃ', 'xya'], ['ゅ', 'xyu'], ['ょ', 'xyo'], ['ー', 'bar']].map(([ch, r], i) => [ch, { ch, r, bg: PAL[(i * 3 + 2) % 8], ink: RC[i * 2 + 1], act: 'hop', snd: 'f:pop', img: 'dk_' + r, plain: 1 }]));
/** 組ごとの字。img: 絵の名前、say: 字の声、word: 言葉の声、pic: となりに出てくる絵、fat: 線の太さ */
export const SETS = {
  h: HIRA.map(([ch, r, bg, ink, act, snd]) => ({ ch, r, bg, ink, act, snd, img: r, say: 'k_' + vo(r), word: 'w_' + vo(r) })),
  k: HIRA.map(([ch, r, , , act, snd], i) => { const row = ROW.findIndex(s => s.includes(ch)); return { ch: kata(ch), r, bg: PAL[(row * 3 + i) % 8], ink: RC[row], act, snd, img: 'kt_' + r, plain: 1, pal: r, say: 'k_' + vo(r), word: 'w_' + vo(r) }; }),
  d: DAKU.map(([ch, r, p, w, act, snd], i) => ({ ch, r, bg: PAL[(Math.floor(i / 5) * 3 + i) % 8], ink: RC[[1, 2, 3, 5, 6][Math.floor(i / 5)]], act, snd, img: 'dk_' + r, plain: 1, pic: pics(p), say: 'k_' + ({ di: 'ji', du: 'zu' }[r] || r), word: 'wd_' + w })),
  j: KANJI.map(([ch, r, yomi, p, act, snd], i) => ({ ch, r, yomi, bg: PAL[(i * 3 + 1) % 8], ink: RC[(i * 3) % 10], act, snd, img: 'kj_' + r, plain: 1, pic: pics(p), fat: FAT[ch] * 2.3, say: 'j_' + r, word: 'j_' + r })),
  n: [...'1234567890'].map((ch, i) => ({ ch, r: ch, bg: PAL[i % 8], ink: RC[i], act: 'hop', snd: 'f:pop', img: 'dg_' + ch, plain: 1, count: +ch, say: 'n_' + ch, word: 'n_' + ch })),
};
for (const k in SETS) for (const l of SETS[k]) l.set = k;
export const ROWD = ['がぎぐげご', 'ざじずぜぞ', 'だぢづでど', 'ばびぶべぼ', 'ぱぴぷぺぽ'], ROWJ = ['山川木日', '月火水雨', '目口田石', '林森星雲', '雪海米羽', '牛馬鳥魚'];
