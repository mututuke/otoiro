// 曲のデータ。すべて日本で著作権の切れた旋律（歌詞を使うものは歌詞も）。音は [音の高さ, 拍, 歌詞]
const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** 'G4 E4/2 -/1' のような書き方。/の後は拍（なければ1）、:の後は歌詞 */
const mel = s => s.trim().split(/\s+/).map(w => { const [a, ly] = w.split(':'), [n, d = 1] = a.split('/'); const m = n === '-' ? null : N[n[0]] + (n.includes('#') ? 1 : n.includes('b') ? -1 : 0) + 12 * (+n.at(-1) + 1); return [m, +d, ly]; });
const CH = { C: [48, 60, 64, 67], F: [53, 60, 65, 69], G: [43, 59, 62, 67], G7: [43, 59, 65, 67], Am: [45, 60, 64, 69], Dm: [50, 57, 62, 65], C7: [48, 58, 64, 67], 'C/E': [52, 60, 64, 67] };
const bars = s => s.split('|').map(b => b.trim().split(/\s+/));

/** 伴奏の形 */
const STYLE = {
  // やさしい分散和音
  lull: (c, i, M) => { const o = [], h = M / c.length; c.forEach((n, k) => { const q = CH[n]; o.push([k * h, 'harp', q[0], h, .5]); for (let b = 1; b < h; b++) o.push([k * h + b, 'harp', q[1 + (b - 1) % 3], 1, .3]); if (h === 1) o.push([k * h + .5, 'harp', q[2], .5, .26]); }); return o; },
  // ずん・ちゃっ
  bounce: (c, i, M) => { const o = []; for (let b = 0; b < M; b++) { const q = CH[c[Math.floor(b / (M / c.length))]]; if (b % 2 === 0) o.push([b, 'mari', q[0] + (q[0] < 48 ? 12 : 0), 1, .62]); else for (const m of q.slice(1)) o.push([b, 'piano', m, .4, .26]); } return o; },
  // 踊り：低い音・手拍子・シェイカー
  dance: (c, i, M) => { const o = []; for (let b = 0; b < M; b++) { const q = CH[c[Math.floor(b / (M / c.length))]]; o.push([b, 'mari', b % 2 ? q[1] - 12 + 7 * 0 : q[0], 1, .55]); if (b % 2) { for (const m of q.slice(1)) o.push([b, 'piano', m, .3, .3]); o.push([b, 'fx:clap', 0, 0, .32]); } else o.push([b, 'fx:kick', 0, 0, .5]); o.push([b, 'fx:shaker', 0, 0, .16], [b + .5, 'fx:shaker', 0, 0, .24]); } return o; },
};
const song = (o) => { const M = o.meter || 4, c = bars(o.ch); return { ...o, meter: M, mel: mel(o.mel), chords: c, acc: (q, i) => STYLE[o.style || 'bounce'](q, i, M) }; };

export const SONGS = {
  // フランス民謡
  kirakira: song({ name: 'きらきらぼし', bpm: 96, style: 'lull',
    mel: 'C4 C4 G4 G4 A4 A4 G4/2 F4 F4 E4 E4 D4 D4 C4/2 G4 G4 F4 F4 E4 E4 D4/2 G4 G4 F4 F4 E4 E4 D4/2 C4 C4 G4 G4 A4 A4 G4/2 F4 F4 E4 E4 D4 D4 C4/2',
    ch: 'C|F C|F C|G7 C|C F|C G7|C F|C G7|C|F C|F C|G7 C' }),
  // ドイツ民謡
  kaeru: song({ name: 'かえるのがっしょう', bpm: 120,
    mel: 'C4 D4 E4 F4 E4 D4 C4/2 E4 F4 G4 A4 G4 F4 E4/2 C4/2 C4/2 C4/2 C4/2 C4/.5 C4/.5 D4/.5 D4/.5 E4/.5 E4/.5 F4/.5 F4/.5 E4 D4 C4/2',
    ch: 'C G7 C G7|G7 C|C F C F|G7 C|C|C|C G7 C G7|G7 C' }),
  // ドイツの古い童謡 Hänschen klein が元とされる曲
  chouchou: song({ name: 'ちょうちょう', bpm: 116,
    mel: 'G4 E4 E4/2 F4 D4 D4/2 C4 D4 E4 F4 G4 G4 G4/2 G4 E4 E4 E4 F4 D4 D4 D4 C4 E4 G4 G4 E4 E4 E4/2 D4 D4 D4 D4 D4 E4 F4/2 E4 E4 E4 E4 E4 F4 G4/2 G4 E4 E4 E4 F4 D4 D4/2 C4 E4 G4 G4 E4 E4 E4/2',
    ch: 'C|G7|C G7 C G7|C|C|G7|C G7|C|G7|G7 C G7 G7|C|C G7 C C|C|G7|C G7|C' }),
  // 作曲：梁田貞
  donguri: song({ name: 'どんぐりころころ', bpm: 104,
    mel: 'G4 E4/.5 E4/.5 F4/.5 E4/.5 D4/.5 C4/.5 G4 E4/.5 E4/.5 D4/2 E4/.5 E4/.5 G4/.5 G4/.5 A4/.5 A4/.5 -/.5 A4/.5 C5 E4/.5 E4/.5 G4 - G4/.5 G4/.5 E4/.5 E4/.5 F4/.5 E4/.5 D4/.5 C4/.5 G4 E4/.5 E4/.5 D4 - G4 E4 A4 G4/.5 G4/.5 A4/.5 A4/.5 B4/.5 B4/.5 C5/2',
    ch: 'C F|C G7|C F|C G7|C F|C G|C F|G7 C' }),
  // 作曲：ルソー
  musunde: song({ name: 'むすんでひらいて', bpm: 104,
    mel: 'E4 E4/.5 D4/.5 C4 C4 D4 D4 E4/.5 D4/.5 C4 G4 G4/.5 F4/.5 E4 E4 D4/.5 C4/.5 D4/.5 E4/.5 C4 - E4 E4/.5 F4/.5 G4 G4 A4 A4 G4/.5 F4/.5 E4 E4 E4/.5 F4/.5 G4 G4 A4 A4 G4 - E4 E4/.5 D4/.5 C4 C4 D4 D4 E4/.5 D4/.5 C4 G4 G4/.5 F4/.5 E4 E4 D4/.5 C4/.5 D4/.5 E4/.5 C4 -',
    ch: 'C|G7 C|C|G7 C|C|F C|C|F G|C|G7 C|C|G7 C' }),
  // 詞：北原白秋　曲：草川信
  yurikago: song({ name: 'ゆりかごのうた', bpm: 66, style: 'lull', key: 0,
    mel: 'G4 A4/.5 G4/.5 E4 C4 D4/1.5 E4/.5 D4 - A3 C4/.5 A3/.5 G3 C4 E4 G4/.5 E4/.5 D4 - E4/1.5 E4/.5 E4 D4/.5 E4/.5 G4/1.5 G4/.5 A4 G4 E4/1.5 G4/.5 E4 D4 C4/3 -',
    ch: 'C|G7|F C|C G7|C|C F|C G7|C' }),
  // 作曲：ブラームス
  brahms: song({ name: 'ブラームスのこもりうた', bpm: 72, style: 'lull', meter: 3,
    mel: '-/2 E4/.5 E4/.5 G4/1.5 E4/.5 E4 G4/2 E4/.5 G4/.5 C5 B4/1.5 A4/.5 A4 G4 D4/.5 E4/.5 F4 D4 D4/.5 E4/.5 F4/2 D4/.5 F4/.5 B4/.5 A4/.5 G4 B4 C5/2 C4/.5 C4/.5 C5/2 A4/.5 F4/.5 G4/2 E4/.5 C4/.5 F4 G4 A4 G4/2 C4/.5 C4/.5 C5/2 A4/.5 F4/.5 G4/2 E4/.5 C4/.5 F4 E4 D4 C4/3',
    ch: 'C|C|C|C|G7|G7|G7|G7|C|F|C|G7|C|F|C|G7|C' }),
};
/** 抱っこの画面に出す歌詞（北原白秋。著作権は切れている） */
export const LYRIC = [['ゆりかごの うたを', 'カナリヤが 歌うよ'], ['ゆりかごの うえに', 'びわの実が 揺れるよ'], ['ゆりかごの つなを', '木ねずみが 揺するよ'], ['ゆりかごの ゆめに', '黄色い月が かかるよ']];
export const NENNEKO = ['ねんねこ ねんねこ', 'ねんねこよ'];
