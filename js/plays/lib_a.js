// 音楽の遊び（バンド・おもちつき・でんしゃとことり・たまご）で使う、楽器と曲と、パートごとに出し入れできる演奏の仕組み
import { addInst, note, fx, now } from '../sound.js';
import { mip, rect } from '../stage.js';

// 楽器。最後の数は、同じ強さで鳴らした時に、同じくらいの大きさに聞こえるようにする倍率
addInst('aukul', [57, 62, 67, 72, 77, 82], .72); addInst('abass', [29, 34, 39, 44, 49, 54], .74); addInst('ashami', [55, 60, 65, 70, 75], .82);
addInst('axyl', [65, 70, 75, 80, 85, 90, 95], .46); addInst('aglo', [76, 82, 88, 94], .40);
addInst('atrp', [58, 63, 68, 73, 78, 83], .40, true); addInst('aacc', [48, 54, 60, 66, 72, 78], .34, true); addInst('ashino', [69, 74, 79, 84, 89], .36, true); addInst('aflu', [60, 66, 72, 78, 84], .42, true);
addInst('abird', [72, 77, 82, 87, 92], .42);

const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const midi = a => N[a[0]] + (a.includes('#') ? 1 : a.includes('b') ? -1 : 0) + 12 * (+a.at(-1) + 1);
/** 'E5 G5/.5 -/2' → [[はじまりの拍, 音, 長さ], …]。/ の後ろは長さ（なければ1拍） */
export function line(s, up = 0) { let b = 0; const o = []; for (const w of s.trim().split(/[\s|]+/)) { const [a, d = 1] = w.split('/'); if (a !== '-') o.push([b, midi(a) + up, +d]); b += +d; } o.len = b; return o; }
const PC = { C: [0, 4, 7], C7: [0, 4, 7, 10], F: [5, 9, 0], G: [7, 11, 2], G7: [7, 11, 2, 5], Am: [9, 0, 4], Dm: [2, 5, 9], Em: [4, 7, 11], Fm: [5, 8, 0], A5: [9, 4, 9], G5: [7, 2, 7], C5: [0, 7, 0], D5: [2, 9, 2], E5: [4, 11, 4] };
/** 和音の音を、lo から上へ n こ */
export const vo = (c, lo, n = 3) => { const q = PC[c], o = []; for (let m = lo; o.length < n; m++) if (q.includes((m % 12 + 12) % 12)) o.push(m); return o; };
export const root = (c, lo = 33) => { let m = PC[c][0]; while (m < lo) m += 12; return m; };
const fifth = (c, lo = 33) => { let m = (PC[c][0] + 7) % 12; while (m < lo) m += 12; return m; };

/** 曲ごとの和音。拍 → 和音の名前 */
const chart = (s, M) => { const B = s.split('|').map(b => b.trim().split(/\s+/)); const f = b => { const i = Math.floor(b / M) % B.length, c = B[i]; return c[Math.min(c.length - 1, Math.floor((b % M) / (M / c.length)))]; }; f.bars = B.length; f.M = M; return f; };
/** 1小節ずつ、型を並べる。f(小節の番号, 拍→和音) が、[[小節の中の拍, 楽器, 音, 長さ, 強さ], …] を返す */
const lay = (ch, f) => { const o = []; for (let i = 0; i < ch.bars; i++) for (const [b, n, m, d = .5, v = 1, tag] of f(i, b => ch(i * ch.M + b))) o.push({ b: i * ch.M + b, n, m: m == null ? null : [].concat(m), d, v, tag }); return o.sort((a, b) => a.b - b.b); };
const tune = (n, L, v, under) => { const o = []; for (const [b, m, d] of L) o.push({ b, n, m: under ? [m, ...under(b, m)] : [m], d: d * .92, v: v * (b % 2 ? .9 : 1), tag: 'mel' }); return o; };
const every = (n, step, off = 0) => Array.from({ length: Math.round(n / step) }, (_, i) => i * step + off);
/** メロディーの下に付ける音：和音の中で、3度か4度下 */
const below = ch => (b, m) => { const c = PC[ch(b)]; for (let k = 3; k < 10; k++) if (c.includes(((m - k) % 12 + 12) % 12)) return [m - k]; return []; };
/** 長い音を、こまかくたたき直す（木琴のトレモロ） */
const roll = (L, step, min = 1.5) => L.flatMap(([b, m, d]) => d >= min ? every(d - step, step).map((k, i) => [b + k, m, step, i ? .62 : 1]) : [[b, m, d, 1]]);

function pop() {
  const ch = chart('C|F C|F C|G7 C|C F|C G7|C F|C G7|C|F C|F C|G7 C', 4), M = line('C5 C5 G5 G5|A5 A5 G5/2|F5 F5 E5 E5|D5 D5 C5/2|G5 G5 F5 F5|E5 E5 D5/2|G5 G5 F5 F5|E5 E5 D5/2|C5 C5 G5 G5|A5 A5 G5/2|F5 F5 E5 E5|D5 D5 C5/2'), dn = M.map(([b, m, d]) => [b, m - 12, d]);
  return { name: 'kirakira', bpm: 116, M: 4, ch, len: 48, P: {
    drum: [lay(ch, () => [[0, 'fx:akick', null, 0, 1.25, 'K'], [2, 'fx:akick', null, 0, 1.2, 'K'], [2.5, 'fx:akick', null, 0, .8, 'K'], [1, 'fx:asnare', null, 0, .8, 'R'], [3, 'fx:asnare', null, 0, .85, 'R'], ...every(4, .5).map(b => [b, 'fx:ahat', null, 0, b % 1 ? .42 : .7, 'L'])]),
      lay(ch, i => [[0, i % 4 ? 'fx:akick' : 'fx:acrash', null, 0, i % 4 ? 1.25 : .55, 'C'], [0, 'fx:akick', null, 0, 1.2, 'K'], [.75, 'fx:akick', null, 0, .7, 'K'], [2, 'fx:akick', null, 0, 1.2, 'K'], [2.5, 'fx:akick', null, 0, .9, 'K'], [1, 'fx:asnare', null, 0, .85, 'R'], ...(i % 4 === 3 ? [[2.5, 'fx:asnare', null, 0, .5, 'L'], [3, 'fx:asnare', null, 0, .7, 'R'], [3.25, 'fx:asnare', null, 0, .5, 'L'], [3.5, 'fx:asnare', null, 0, .8, 'R'], [3.75, 'fx:asnare', null, 0, .9, 'L']] : [[3, 'fx:asnare', null, 0, .9, 'R'], [2.75, 'fx:asnare', null, 0, .25, 'R']]), ...every(i % 4 === 3 ? 2.5 : 4, .25).map(b => [b, 'fx:ahat', null, 0, b % 1 ? b % .5 ? .22 : .42 : .62, 'L']), [3.5, 'fx:ahato', null, 0, .3, 'L']])],
    bass: [lay(ch, (i, c) => [[0, 'abass', root(c(0)), 1.2, 1], [1.5, 'abass', root(c(1.5)), .4, .75], [2, 'abass', root(c(2)), .9, .95], [3, 'abass', fifth(c(3)), .9, .85]]),
      lay(ch, (i, c) => every(4, .5).map(b => [b, 'abass', root(c(b)) + (b % 1 ? 12 : 0), .45, b % 1 ? .72 : 1]))],
    uke: [lay(ch, (i, c) => [.5, 1.5, 2.5, 3.5].map(b => [b, 'aukul', vo(c(b), 60, 4), .35, .56, 'S'])), lay(ch, (i, c) => [0, 1, 1.5, 2.5, 3, 3.5].map(b => [b, 'aukul', vo(c(b), 60, 4), .6, b === 0 || b === 3 ? .64 : .46, 'S']))],
    piano: [lay(ch, (i, c) => [0, 1, 2, 3].map(b => [b, 'piano', vo(c(b), 57, 3), .5, b % 2 ? .40 : .46])), lay(ch, (i, c) => every(4, .5).map((b, k) => [b, 'piano', vo(c(b), 64, 5)[[0, 2, 4, 2, 3, 1, 2, 4][k]], .5, b % 2 ? .5 : .62]))],
    xylo: [lay(ch, (i, c) => every(4, .5).map((b, k) => [b, 'axyl', vo(c(b), 72, 4)[[0, 1, 2, 1, 3, 2, 1, 2][k]], .3, k % 2 ? .42 : .6])), roll(M.map(([b, m, d]) => [b, m + 12, d]), .25, 1.9).flatMap(([b, m, d, v]) => d === 1 ? [{ b, n: 'axyl', m: [m], d: .5, v: .8, tag: 'mel' }, { b: b + .5, n: 'axyl', m: [m], d: .3, v: .5, tag: 'mel' }] : [{ b, n: 'axyl', m: [m], d: .2, v: .8 * v, tag: 'mel' }])],
    acc: [lay(ch, (i, c) => [[0, 'aacc', vo(c(0), 60, 3), 1.85, .34], [2, 'aacc', vo(c(2), 60, 3), 1.85, .34]]), tune('aacc', dn, .62, below(ch))],
    trp: [lay(ch, (i, c) => i % 2 ? [[2.5, 'atrp', vo(c(2.5), 67, 2)[0], .4, .55], [3, 'atrp', vo(c(3), 67, 2)[0], .4, .6], [3.5, 'atrp', vo(c(3.5), 70, 2)[1], .45, .7]] : [[0, 'atrp', vo(c(0), 67, 2), .8, .42]]), tune('atrp', M, .78)],
    tamb: [lay(ch, () => [[1, 'fx:atamb', null, 0, .75, 'H'], [3, 'fx:atamb', null, 0, .8, 'H'], ...every(4, .5).map(b => [b, 'fx:atambs', null, 0, b % 1 ? .16 : .24, 'S'])]), lay(ch, () => [[1, 'fx:aclap', null, 0, .9, 'H'], [3, 'fx:aclap', null, 0, .9, 'H'], [1, 'fx:atamb', null, 0, .5, 'H'], [3, 'fx:atamb', null, 0, .55, 'H'], ...every(4, .25).map(b => [b, 'fx:atambs', null, 0, b % .5 ? .12 : .22, 'S'])])],
  } };
}
function samba() {
  const ch = chart('C C C F|C|C C C F|C|C C C F|C|C|G7|G7 C C G7|C|C7|F|F F C F|C|C G7|C', 4), M = line('- C5 E5 F5|G5/4|- C5 E5 F5|G5/4|- C5 E5 F5|G5/2 E5/2|C5/2 E5/2|D5/4|- E5 E5 D5|C5/3 C5|E5/2 G5/2|F5/4|-/2 E5 F5|G5/2 E5/2|C5/2 D5/2|C5/4'), dn = M.map(([b, m, d]) => [b, m - 12, d]);
  const TB = [[0, 1, 2, 2.5, 3.5], [.5, 1.5, 2.5, 3]], CL = [[0, 1.5, 3], [1, 2]], fill = { 1: 'G5/.5 A5/.5 G5/.5 E5/.5 G5', 3: 'E5/.5 G5/.5 A5/.5 C6/.5 G5', 7: 'B4/.5 D5/.5 G5/.5 F5/.5 D5', 11: 'A5/.5 F5/.5 A5/.5 C6/.5 A5', 15: 'C5/.5 E5/.5 G5/.5 E5/.5 C6' };
  return { name: 'saints', bpm: 176, M: 4, ch, len: 64, P: {
    drum: [lay(ch, i => [[0, 'fx:asurdo', null, 0, .55, 'K'], [2, 'fx:asurdo', null, 0, 1.05, 'K'], ...(i % 2 ? [[3.5, 'fx:asurdo', null, 0, .5, 'K']] : []), ...every(4, .5).map(b => [b, 'fx:asnare', null, 0, [0, 1.5, 3].includes(b) ? .42 : .14, b % 1 ? 'L' : 'R'])]),
      lay(ch, i => [[0, 'fx:asurdo', null, 0, .6, 'K'], [2, 'fx:asurdo', null, 0, 1.1, 'K'], [3, 'fx:asurdo', null, 0, .6, 'K'], [3.5, 'fx:asurdo', null, 0, .75, 'K'], ...(i % 8 === 0 ? [[0, 'fx:acrash', null, 0, .5, 'C']] : []), ...every(4, .5).map(b => [b, 'fx:asnare', null, 0, [0, 1.5, 2.5, 3.5].includes(b) ? .55 : .2, b % 1 ? 'L' : 'R']), ...every(4, 1, .5).map(b => [b, 'fx:ahat', null, 0, .45, 'L'])])],
    bass: [lay(ch, (i, c) => [[0, 'abass', root(c(0)), 1.3, .95], [1.5, 'abass', root(c(0)), .4, .65], [2, 'abass', fifth(c(2), 31), 1.3, 1], [3.5, 'abass', fifth(c(2), 31), .4, .7]]), lay(ch, (i, c) => [[0, 'abass', root(c(0)), .8, .95], [1, 'abass', root(c(0)) + 12, .4, .7], [1.5, 'abass', root(c(0)), .4, .7], [2, 'abass', fifth(c(2), 31), .8, 1], [3, 'abass', fifth(c(2), 31) + 12, .4, .7], [3.5, 'abass', fifth(c(2), 31), .4, .75]])],
    uke: [lay(ch, (i, c) => [0, 1, 1.5, 2.5, 3.5].map(b => [b, 'aukul', vo(c(b), 62, 4), .3, b === 1.5 || b === 3.5 ? .56 : .40, 'S'])), lay(ch, (i, c) => every(4, .5).map(b => [b, 'aukul', vo(c(b), 62, 4), .22, [0, 1.5, 2.5, 3.5].includes(b) ? .56 : .24, 'S']))],
    piano: [lay(ch, (i, c) => (i % 2 ? [.5, 1.5, 2.5, 3.5] : [0, 1.5, 2.5, 3.5]).map(b => [b, 'piano', vo(c(b), 58, 3), .4, .42])), lay(ch, (i, c) => every(4, .5).map((b, k) => [b, 'piano', k % 2 ? [vo(c(b), 64, 4)[1], vo(c(b), 64, 4)[3]] : vo(c(b), 64, 4)[[0, 0, 2, 0, 1, 0, 2, 0][k]], .4, k % 2 ? .40 : .52]))],
    xylo: [lay(ch, (i, c) => TB[i % 2].map((b, k) => [b, 'axyl', vo(c(b), 76, 3)[[0, 2, 1, 2, 0][k]], .3, .56])), roll(M.map(([b, m, d]) => [b, m + 12, d]), .5, 1.5).map(([b, m, d, v]) => ({ b, n: 'axyl', m: [m], d: .3, v: .78 * v, tag: 'mel' }))],
    acc: [lay(ch, (i, c) => [[0, 'aacc', vo(c(0), 60, 3), 1.2, .34], [1.5, 'aacc', vo(c(1.5), 60, 3), .4, .28], [2.5, 'aacc', vo(c(2.5), 60, 3), .4, .30], [3, 'aacc', vo(c(3), 60, 3), .8, .32]]), tune('aacc', dn, .60, below(ch))],
    trp: [lay(ch, i => fill[i] ? line(fill[i]).map(([b, m, d]) => [b + .5, 'atrp', m, d * .8, .62]) : i % 4 === 0 || i % 4 === 2 ? [] : [[2.5, 'atrp', 72, .3, .4], [3.5, 'atrp', 76, .3, .44]]), tune('atrp', M, .76)],
    tamb: [lay(ch, () => every(4, .5).map(b => [b, 'fx:atambs', null, 0, b % 2 ? b % 1 ? .16 : .2 : .36, 'S'])), lay(ch, i => [...CL[i % 2].map(b => [b, 'fx:aclap', null, 0, .8, 'H']), ...every(4, .5).map(b => [b, 'fx:atambs', null, 0, b % 1 ? .18 : .3, 'S']), [2, 'fx:atamb', null, 0, .45, 'H']])],
  } };
}
function matsuri() {
  const ch = chart('A5|A5|D5|E5|A5|C5|G5 D5|A5', 4), M = line('E5 E5/.5 D5/.5 E5/.5 G5/.5 A5|A5/.5 G5/.5 E5/.5 D5/.5 E5/1.5 -/.5|D5/.5 E5/.5 G5/.5 E5/.5 D5/.5 C5/.5 A4|B4/.5 D5/.5 E5/.5 D5/.5 E5/1.5 -/.5|E5 E5/.5 D5/.5 E5/.5 G5/.5 A5|C6/.5 A5/.5 G5/.5 E5/.5 G5 G5|G5/.5 E5/.5 D5/.5 E5/.5 D5/.5 C5/.5 A4/.5 C5/.5|A4 -/.5 A4/.5 A4/1.5 -/.5'), dn = M.map(([b, m, d]) => [b, m - 12, d]), pen = (c, lo, n) => { const q = c === 'E5' ? [4, 7, 9, 11, 2] : [9, 0, 2, 4, 7], o = []; for (let m = lo; o.length < n; m++) if (q.includes(m % 12)) o.push(m); return o; };
  const D = (a, v) => [a, 'fx:ataiko', null, 0, v, 'D'], K = (a, v) => [a, 'fx:akatsu', null, 0, v, 'R'];
  return { name: 'matsuri', bpm: 126, M: 4, ch, len: 32, P: {
    drum: [lay(ch, i => i % 4 === 3 ? [D(0, .9), K(1, .7), D(2, .95), D(2.5, .75), D(3, 1)] : [D(0, 1), K(1, .7), K(1.5, .55), D(2, .85), D(2.5, .75), K(3, .7)]), lay(ch, i => i % 4 === 3 ? [D(0, .9), D(.5, .5), D(1, .7), D(1.5, .5), D(2, .95), D(2.5, .7), D(3, 1.05), K(3.5, .6)] : [D(0, 1), D(.75, .5), D(1, .7), K(1.5, .7), D(2, .9), D(2.5, .7), K(3, .75), K(3.25, .4), K(3.5, .6)])],
    bass: [lay(ch, (i, c) => [[0, 'abass', root(c(0)), 1.3, 1], [2, 'abass', root(c(2)), .8, .9], [3, 'abass', fifth(c(3)), .8, .8]]), lay(ch, (i, c) => [[0, 'abass', root(c(0)), .6, 1], [.75, 'abass', root(c(0)), .3, .6], [1.5, 'abass', fifth(c(1)), .4, .75], [2, 'abass', root(c(2)), .6, .95], [2.5, 'abass', root(c(2)) + 12, .4, .7], [3, 'abass', fifth(c(3)), .8, .85]])],
    uke: [lay(ch, (i, c) => [0, .5, 1.5, 2, 3].map((b, k) => [b, 'aukul', pen(c(b), 62, 3)[k % 3], .4, .72, 'S'])), lay(ch, (i, c) => every(4, .5).map((b, k) => [b, 'aukul', k % 4 === 0 ? [root(c(b), 57), fifth(c(b), 62)] : pen(c(b), 67, 4)[[0, 1, 2, 1, 0, 3, 2, 1][k]], .35, k % 2 ? .58 : .74, 'S']))],
    piano: [lay(ch, (i, c) => [[1, 'piano', [root(c(1), 57), fifth(c(1), 62)], .4, .42], [3, 'piano', [root(c(3), 57), fifth(c(3), 62)], .4, .42]]), lay(ch, (i, c) => [[0, 'piano', root(c(0), 57), .4, .5], ...[.5, 1, 1.5, 2.5, 3, 3.5].map((b, k) => [b, 'piano', pen(c(b), 69, 4)[[2, 1, 3, 2, 1, 0][k]], .4, .48])])],
    xylo: [lay(ch, (i, c) => [0, .5, 1, 2, 2.5, 3].map((b, k) => [b, 'axyl', pen(c(b), 76, 4)[[0, 0, 1, 2, 2, 1][k]], .3, .56])), M.map(([b, m, d]) => ({ b, n: 'axyl', m: [m + 12], d: .3, v: .78, tag: 'mel' }))],
    acc: [lay(ch, (i, c) => [[0, 'aacc', [root(c(0), 57), fifth(c(0), 62)], 3.7, .34]]), tune('aacc', dn, .62, (b, m) => [m - (m % 12 === 9 || m % 12 === 4 ? 5 : m % 12 === 7 ? 5 : 3)].filter(q => [9, 0, 2, 4, 7].includes(q % 12)))],
    trp: [lay(ch, i => i % 4 === 1 || i % 4 === 3 ? [[2.5, 'atrp', 76, .3, .5], [3, 'atrp', 76, .3, .56], [3.5, 'atrp', i % 4 === 1 ? 79 : 81, .4, .62]] : i % 4 === 0 ? [[0, 'atrp', [69, 76], .6, .4]] : []), tune('atrp', M, .74)],
    tamb: [lay(ch, () => [[0, 'fx:akane', null, 0, .55, 'H'], [1, 'fx:akanes', null, 0, .5, 'S'], [1.5, 'fx:akanes', null, 0, .4, 'S'], [2, 'fx:akane', null, 0, .5, 'H'], [3, 'fx:akanes', null, 0, .5, 'S'], [3.5, 'fx:akanes', null, 0, .4, 'S']]), lay(ch, () => [...[0, 1, 2, 3].map(b => [b, 'fx:akane', null, 0, .5, 'H']), ...every(4, 1, .5).map(b => [b, 'fx:akanes', null, 0, .42, 'S']), ...every(4, 1, .75).map(b => [b, 'fx:akanes', null, 0, .3, 'S']), [1, 'fx:aclap', null, 0, .7, 'H'], [3, 'fx:aclap', null, 0, .75, 'H']])],
  } };
}
function night() {
  const ch = chart('C|C|C|C Em Em|G|G|G7|G7|C|F|C|G7|C|F|C|G7|C', 3), M = line('-/2 E5/.5 E5/.5 G5/1.5 E5/.5 E5 G5/2 E5/.5 G5/.5 C6 B5/1.5 A5/.5 A5 G5 D5/.5 E5/.5 F5 D5 D5/.5 E5/.5 F5/2 D5/.5 F5/.5 B5/.5 A5/.5 G5 B5 C6/2 C5/.5 C5/.5 C6/2 A5/.5 F5/.5 G5/2 E5/.5 C5/.5 F5 G5 A5 G5/2 C5/.5 C5/.5 C6/2 A5/.5 F5/.5 G5/2 E5/.5 C5/.5 F5 E5 D5 C5/3'), dn = M.map(([b, m, d]) => [b, m - 12, d]);
  return { name: 'komoriuta', bpm: 80, M: 3, ch, len: 51, P: {
    drum: [lay(ch, () => [[0, 'fx:asurdo', null, 0, .34, 'K'], [1, 'fx:abrush', null, 0, .34, 'L'], [2, 'fx:abrush', null, 0, .3, 'R']]), lay(ch, () => [[0, 'fx:asurdo', null, 0, .38, 'K'], [0, 'fx:abrush', null, 0, .24, 'L'], [1, 'fx:abrush', null, 0, .36, 'R'], [1.5, 'fx:abrush', null, 0, .2, 'L'], [2, 'fx:abrush', null, 0, .34, 'R'], [2.5, 'fx:ahat', null, 0, .16, 'L']])],
    bass: [lay(ch, (i, c) => [[0, 'abass', root(c(0)), 2.6, .8]]), lay(ch, (i, c) => [[0, 'abass', root(c(0)), 1.8, .8], [2, 'abass', fifth(c(2)), .9, .62]])],
    uke: [lay(ch, (i, c) => [[1, 'aukul', vo(c(1), 60, 3), .8, .40, 'S'], [2, 'aukul', vo(c(2), 60, 3), .8, .36, 'S']]), lay(ch, (i, c) => every(3, .5).map((b, k) => [b, 'aukul', vo(c(b), 60, 4)[[0, 1, 2, 3, 2, 1][k]], .5, k ? .48 : .6, 'S']))],
    piano: [lay(ch, (i, c) => [[0, 'piano', vo(c(0), 55, 3), .95, .30], [1, 'piano', vo(c(1), 55, 3), 1.9, .20]]), lay(ch, (i, c) => every(3, .5).map((b, k) => [b, 'piano', vo(c(b), 67, 5)[[0, 2, 4, 3, 2, 1][k]], .5, k ? .34 : .44]))],
    xylo: [lay(ch, (i, c) => [[0, 'aglo', vo(c(0), 84, 3)[0], 1, .30], [1.5, 'aglo', vo(c(1), 84, 3)[1], 1, .22], [2, 'aglo', vo(c(2), 84, 3)[2], 1, .24]]), M.map(([b, m, d]) => ({ b, n: 'aglo', m: [m + 12], d, v: .46, tag: 'mel' }))],
    acc: [lay(ch, (i, c) => [[0, 'aacc', vo(c(0), 57, 3), .95, .24], [1, 'aacc', vo(c(1), 57, 3), 1.85, .24]]), tune('aacc', dn, .44, below(ch))],
    trp: [lay(ch, (i, c) => i % 2 && i !== 3 ? [[0, 'horn', vo(c(0), 60, 2), 2.7, .36]] : []), tune('atrp', M.map(([b, m, d]) => [b, m - 12, d]), .52)],
    tamb: [lay(ch, () => [[1, 'fx:atambs', null, 0, .15, 'S'], [2, 'fx:atambs', null, 0, .12, 'S']]), lay(ch, () => [[0, 'fx:atambs', null, 0, .12, 'S'], [1, 'fx:atambs', null, 0, .18, 'S'], [1.5, 'fx:atambs', null, 0, .10, 'S'], [2, 'fx:atambs', null, 0, .16, 'S']])],
  } };
}
// 全員が鳴っても、だれか一人でも、ちょうどよく聞こえるように、曲とパートごとに大きさをそろえた倍率（[伴奏の型, 目立つ型]）
export const TRIM = {
  pop: { drum: [1.25, 1.02], bass: [.76, .61], uke: [.73, .74], piano: [.47, .49], xylo: [.9, 1.16], acc: [1.35, 1.43], trp: [2.07, 1.44], tamb: [1.38, 1.21] },
  samba: { drum: [1.12, .92], bass: [.72, .65], uke: [.65, .74], piano: [.47, .51], xylo: [.9, 1.24], acc: [1.62, 1.49], trp: [1.53, 1.56], tamb: [1.55, 1.02] },
  matsuri: { drum: [1, .97], bass: [.84, .71], uke: [.93, .84], piano: [.78, .61], xylo: [.9, 1.05], acc: [1.58, 1.54], trp: [2.17, 1.47], tamb: [1.37, 1.06] },
  night: { drum: [1.51, 1.54], bass: [1.01, .97], uke: [1.29, 1.22], piano: [.67, .68], xylo: [1.99, 1.6], acc: [1.61, 1.7], trp: [1.07, 2.03], tamb: [3.07, 2.38] },
};
export const SONG = Object.fromEntries(Object.entries({ pop, samba, matsuri, night }).map(([k, f]) => [k, () => { const s = f(); for (const p in s.P) s.P[p].forEach((L, i) => { for (const e of L) e.v *= TRIM[k][p][i]; }); return s; }]));
/** 鳴っているパートの数が少ない時ほど、一人ずつを大きくする */
const LV = { drum: .0066, bass: .0066, uke: .0037, piano: .0034, xylo: .0050, acc: .0039, trp: .0062, tamb: .0021 };
export const mixOf = on => Math.min(1.45, Math.sqrt(.018 / Math.max(.004, Object.entries(on).reduce((a, [k, o]) => a + (o.pat < 0 ? 0 : LV[k] * (o.pat ? 1.15 : .85)), 0))));
export const PARTS = ['drum', 'bass', 'uke', 'piano', 'xylo', 'acc', 'trp', 'tamb'];
/** 弦をかき鳴らす時は、1本ずつ少しずらす */
export const strike = (e, t, spb, v, key = 0, o = {}) => { if (e.n.startsWith('fx:')) return void fx(e.n.slice(3), { t, v: e.v * v, bus: 'm', ...o }); e.m.forEach((m, i) => note(e.n, m + key, { t: t + (e.tag === 'S' && e.m.length > 2 ? i * .013 : 0), v: e.v * v * (e.m.length > 1 && i ? .88 : 1), dur: e.d * spb, ...o })); };

/** お手本の指（common.js の pointer）が、画面をおす瞬間だけ true。指の動きと、音や反応をそろえる */
export const pressed = (t, dt) => { const b = t % 1.5; return b >= .3 && b - dt < .3; };

/** 人形の座標を、画面の座標に直す（かたむき・のびちぢみ・ジャンプもふくむ） */
export const at = (a, x, y) => { const S = a.S, s = a.s, v = (y - 222) * s * S.sy.x, u = x * s * S.sx.x * a.flip - S.lean.x * v, c = Math.cos(S.rot.x), q = Math.sin(S.rot.x); return [a.x + u * c - v * q, a.y + 222 * s + S.jump.x * s + u * q + v * c]; };
/** 肩から手先 (X, Y) まで、やわらかく曲がる うで。どこへのばしても、肩は体についたまま。bend: ひじの曲がり */
export function limb(g, a, side, X, Y, bend = 0) {
  const n = `cast/${a.who}_arm${side}`, R = rect(n), S = a.s, im = mip(n, S * 1.3), px = side === 'L' ? -50 : 50; if (!im) return;
  const [x0, y0] = at(a, px, 108), D = Math.hypot(X - x0, Y - y0) || 1, full = 74 * S; if (D < full * .97) { const m = 2 * D * Math.sqrt(.375 * (full * .97 / D - 1)); if (Math.abs(bend) < m) bend = (bend < 0 ? -1 : 1) * m; }
  const cx = (x0 + X) / 2 - (Y - y0) / D * bend, cy = (y0 + Y) / 2 + (X - x0) / D * bend, P = t => [(1 - t) ** 2 * x0 + 2 * t * (1 - t) * cx + t * t * X, (1 - t) ** 2 * y0 + 2 * t * (1 - t) * cy + t * t * Y], len = D * (1 + 2.67 * (bend / 2 / D) ** 2), tw = Math.max(.2, 1 - 19 * S / len), w = P(tw);
  g.save(); g.lineCap = 'round'; g.strokeStyle = 'rgba(52,22,34,.085)'; for (const k of [42, 35, 28]) { g.lineWidth = k * S; g.beginPath(); g.moveTo(x0 + 3 * S, y0 + 8 * S); g.quadraticCurveTo(cx + 3 * S, cy + 7 * S, w[0] + 3 * S + (X - w[0]) * .7, w[1] + 7 * S + (Y - w[1]) * .7); g.stroke(); }
  const kx = im.width / R[2], ky = im.height / R[3], cut = (p, ang, y1, y2, d1, d2) => { g.save(); g.translate(p[0], p[1]); g.rotate(ang - Math.PI / 2); g.drawImage(im, 0, Math.max(0, (y1 - R[1]) * ky), im.width, (y2 - y1) * ky, (R[0] - px) * S, d1, R[2] * S, d2 - d1); g.restore(); }, ang = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]);
  const N = 16, seg = len * tw / N; cut([x0, y0], ang([x0, y0], P(.04)), R[1], 109, (R[1] - 108) * S, S);
  for (let i = 0; i < N; i++) { const t0 = i / N * tw, t1 = (i + 1) / N * tw, y1 = 108 + 55 * i / N, y2 = 108 + 55 * (i + 1) / N, o = .7, oy = o / seg * 55 / N; cut(P((t0 + t1) / 2), ang(P(t0), P(t1)), y1 - oy, y2 + oy, -seg / 2 - o, seg / 2 + o); }
  // 手首で向きが変わる所は、外側にすき間があくので、少しずつ回した細い切れはしで うめる
  const a0 = ang(P((N - 1) / N * tw), w), da = Math.atan2(Math.sin(ang(w, [X, Y]) - a0), Math.cos(ang(w, [X, Y]) - a0)), m = Math.ceil(Math.abs(da) / .05); for (let k = 1; k < m; k++) cut(w, a0 + da * k / m, 161.6, 164.4, -1.4 * S, 1.4 * S);
  cut(w, a0 + da, 162.4, R[1] + R[3], -.6 * S, (R[1] + R[3] - 163) * S); g.restore();
}

/** パートを、鳴らしながら出し入れできる演奏。少し先の音まで予約して、時計どおりに鳴らす */
export class Groove {
  constructor(s, o = {}) { Object.assign(this, { v: 1, key: 0, t0: null, b0: 0 }, o); this.set(s); this.on = {}; this.q = []; this.pan = {}; }
  set(s) { this.s = s; this.bpm = s.bpm; this.len = s.len; }
  get spb() { return 60 / this.bpm; }
  start(delay = .1, at = 0) { this.t0 = now() + delay; this.b0 = this.done = at; return this; }
  stop() { this.t0 = null; this.q.length = 0; }
  pos() { return this.t0 == null ? -1 : this.b0 + (now() - this.t0) / this.spb; }
  tempo(b) { if (this.t0 != null) { this.b0 = this.pos(); this.t0 = now(); } this.bpm = b; }
  /** 次の「半拍」から入る。pat: 0 か 1、いなくなる時は -1 */
  part(id, pat, wait = .5) { const p = this.pos(); this.on[id] = { pat, from: p < 0 ? 0 : Math.ceil((p + .02) / wait) * wait }; }
  update() {
    if (this.t0 == null) return; const p = this.pos(), end = p + .14 / this.spb; if (p - this.done > 2) this.done = p;   // 裏に回っていた分は、とばす
    if (end > this.done && end > 0) {
      const a = Math.max(0, this.done), L = this.len; this.mx = (this.mx ?? mixOf(this.on)) * .8 + mixOf(this.on) * .2;
      for (const id in this.on) {
        const o = this.on[id]; if (o.pat < 0) continue; const E = this.s.P[id][o.pat];
        for (let k = Math.floor(a / L); k * L < end; k++) for (const e of E) { const b = k * L + e.b; if (b < a || b >= end || b < o.from) continue; const t = Math.max(0, (b - p) * this.spb); strike(e, t, this.spb, this.v * this.mx * (o.v ?? 1), this.key, this.pan[id] ? { pan: this.pan[id] } : {}); this.q.push({ b, id, e }); }
      }
      this.done = end;
    }
    if (this.q.length) { const r = []; for (const h of this.q) h.b <= p ? this.onHit?.(h.id, h.e) : r.push(h); this.q = r; }
  }
}
