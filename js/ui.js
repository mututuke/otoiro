// 大人が使う画面（DOM）。場面ごとのえらぶ紙・おうちの人へ・たしかめ
import { $, V } from './stage.js';
import { app } from './app.js';
import * as snd from './sound.js';
import * as store from './store.js';
import { state } from './update.js';
import { EVIDENCE, LEVEL, AGES } from './evidence.js';

const ui = $('#ui'), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const img = (n, c = '') => `<img class="${c}" src="./img/${n}.webp" alt="" draggable="false">`;
export function toast(s, ms = 3200) { ui.querySelector('.toast')?.remove(); const e = el(`<div class="toast" role="status">${esc(s)}</div>`); ui.append(e); requestAnimationFrame(() => e.classList.add('on')); setTimeout(() => { e.classList.remove('on'); setTimeout(() => e.remove(), 300); }, ms); }
let typed = false;
function open(node, cls, after) {
  app.sheet?.close?.(1); ui.querySelector('.toast')?.remove();
  const w = el(`<div class="veil ${cls || ''}"></div>`); w.append(node); ui.append(w);
  const close = now => { if (app.sheet === h) app.sheet = null; w.classList.remove('on'); setTimeout(() => w.remove(), now ? 0 : 280); if (!now) after?.(); };
  const h = app.sheet = { close, w }, t0 = performance.now(); w.addEventListener('click', e => { if (e.target.closest('[data-close]')) { snd.fx('pop', { v: .4 }); close(); } });
  // 画面の長押しやスクロールを止めているため、カードの外では click が来ない
  w.addEventListener('pointerup', e => { if (e.target === w && performance.now() - t0 > 250) { snd.fx('pop', { v: .4 }); close(); h.out?.(); } });
  w.offsetWidth; w.classList.add('on'); return h;
}
app.ui = { clear() { app.sheet?.close?.(1); } };

/** はい／いいえ を聞く。hold（秒）があれば、「はい」は長押し。子どもがさわっても進まないように */
export function ask(title, text, yes, no = 'やめる', hold = 0) {
  return new Promise(ok => {
    const n = el(`<div class="card dialog" role="dialog"><h2>${esc(title)}</h2><p>${esc(text)}</p><div class="two"><button class="btn ghost" data-v="0">${esc(no)}</button><button class="btn${hold ? ' hold' : ''}" data-v="1" style="--h:${hold}s">${esc(yes)}</button></div></div>`);
    const h = open(n, 'mid'), y = n.querySelector('.hold'); n.addEventListener('click', e => { const b = e.target.closest('button'); if (b && b !== y) { h.close(); ok(b.dataset.v === '1'); } }); h.out = () => ok(false);
    let w = 0; y?.addEventListener('pointerdown', () => { if (w) return; y.classList.add('on'); w = setTimeout(() => { h.close(); ok(true); }, hold * 1000); }); for (const e of ['pointerup', 'pointercancel', 'pointerleave']) y?.addEventListener(e, () => { y.classList.remove('on'); clearTimeout(w); w = 0; });
  });
}

// ---- こまった時の3枚
const S = {
  cry: { t: 'ないてる', tip: 'まず、だっこ・声・歌。画面はそのあとで。', r: [['0さい〜', 'だっこタイマー', '歩く、座る、下ろす、を順に案内', 'end/gyuu', 'dakko'], ['1さい〜', 'こもりうたの モビール', 'だっこのまま、歌を一緒に口ずさむ', 'mob/moon', 'mobile', { look: 'night', rest: 1, cap: 3 }], ['3さい〜', 'すう・ふう こきゅう', '「かなしかったね」と声をかけて、<br>少し落ち着いてから', 'mob/br2', 'mobile', { breath: 1, rest: 1 }]] },
  bored: { t: 'あきちゃった', tip: '先に大人が、1回やって見せる。', r: [['0さい〜', 'いないいないばあ', 'まず大人の顔で「ばあ！」。画面は短く', 'home/gift', 'baa', { cap: 3 }], ['1さい〜', 'ぽんぽん たいこ', 'ひざにのせて、一緒に体をゆらす', 'home/taiko', 'drum', { cap: 3 }], ['3さい〜', 'いろあつめ', '言われた色をさがす。まわりの物でも', 'home/balloon', 'colors']] },
  still: { t: 'じっとして', tip: '待てたら、すぐ「まてたね」と声をかける。', r: [['0さい〜', 'モビール', 'まず声と歌で。むずかしい時だけ、短く', 'mob/star', 'mobile', { look: 'mono', cap: 3 }], ['1さい〜', 'おとのえのぐ', '座って、指でぬる。音は小さめに', 'home/easel', 'paint', { cap: 3 }], ['3さい〜', 'とりさん あつまれ', 'さわらずに待つと、鳥がとまる', 'frz/bird_b', 'freeze', { birds: 1 }]] },
};
export function situation(k) {
  const s = S[k], n = el(`<div class="card bottom" role="dialog"><header>${img('ui/' + k, 'face')}<div><h2>${s.t}</h2><p>${s.tip}</p></div><button class="x" data-close aria-label="とじる">${img('ui/i_close')}</button></header><div class="rows">${s.r.map((r, i) => `<button class="row a${i}" data-i="${i}"><span class="pic">${img(r[3])}</span><span class="tx"><i>${r[0]}</i><b>${r[1]}</b><small>${r[2]}</small></span>${img('ui/i_play', 'go')}</button>`).join('')}</div></div>`);
  const h = open(n, 'low');
  n.addEventListener('click', e => { const b = e.target.closest('.row'); if (!b) return; const r = s.r[b.dataset.i]; snd.fx('pop2'); b.classList.add('hit'); setTimeout(() => { h.close(); app.go(r[4], r[5] || {}); }, 130); });
}

// ---- おうちの人へ
const MIN = [[3, '3分'], [5, '5分'], [10, '10分'], [15, '15分'], [0, 'なし']];
function flagInfo() {
  const L = store.log, days = Object.keys(L).sort(), last = days.slice(-7); if (!days.length) return '<p class="note">まだ記録がありません。</p>';
  const max = Math.max(...last.map(d => L[d][1]), 1), start = store.set.flagSince || days[0], n = days.filter(d => d >= start).length, rec = days.filter(d => d >= start).slice(-5).reduce((a, d) => [a[0] + L[d][0], a[1] + L[d][1]], [0, 0]), rate = rec[1] ? rec[0] / rec[1] : 0;
  return `<div class="bars">${last.map(d => `<div><span style="height:${L[d][1] / max * 100}%"><i style="height:${L[d][0] / L[d][1] * 100}%"></i></span><small>${+d.slice(5, 7)}/${+d.slice(8)}</small></div>`).join('')}</div><p class="note">緑が正解。今の旗の数で${n}日、最近の正解は${Math.round(rate * 100)}%。ほとんど間違えなくなって、まだ楽しそうなら、＋で1本ふやせます。毎日やらなくてかまいません。</p>`;
}
export function parents(at) {
  const s = store.set, seg = (k, a) => `<div class="seg" data-k="${k}">${a.map(([v, t]) => `<button data-v="${v}" class="${String(s[k]) === String(v) ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  const n = el(`<div class="page"><header><h1>おうちの人へ</h1><button class="x" data-close aria-label="とじる">${img('ui/i_close')}</button></header><div class="scroll">
  <section class="lead"><p>困った時の<b>つなぎ</b>に使うアプリです。泣いた時は、まず<b>だっこ・声・歌</b>から。一緒に見て、終わったら本物の色や音をさがしてください。</p>
  ${AGES.map(a => `<div class="age"><b>${a[0]}</b><div><p>${a[1]}</p><small>${a[2]}</small></div></div>`).join('')}</section>
  <section><h2>1回の長さ</h2><p>時間がくると「つぎで、おしまい」と言い、もう1回遊んでから終わります。続けて遊んだ分は、合わせて数えます。「0さい〜」「1さい〜」から開いた時は、長くても3分です。</p>${seg('min', MIN)}</section>
  <section><h2>音</h2><p>消音スイッチが入っていても鳴ります。電車の中では、下げるか、ホームのスピーカーの印で消してください。また出す時は、印を長押しします。</p><label class="range">小<input type="range" min="0.15" max="1" step="0.05" value="${s.vol}" data-r="vol">大</label></section>
  <section><h2>名前で あそぶ</h2><p>「もじのえ」に、自分の名前が出ます。ひらがなで6文字まで。このiPhoneの中だけに残ります。</p><div class="line"><input type="text" maxlength="6" placeholder="ひらがな" value="${esc(s.name)}" data-t="name" autocomplete="off" autocapitalize="off" spellcheck="false"><button class="btn small" data-a="name">決定</button></div></section>
  <section id="flags"><h2>わおんのはた</h2><p>旗の数を決めます。はじめは2本。</p><div class="step"><button data-a="less" aria-label="へらす">−</button><b>${s.flags}本</b><button data-a="more" aria-label="ふやす">＋</button></div><div class="fl">${flagInfo()}</div></section>
  <section><h2>さくひん</h2><button class="btn wide" data-a="gallery">びじゅつかんを ひらく</button></section>
  <section><h2>書き出し・読み込み</h2><p>アプリをホーム画面から消すと、作品と記録も消えます。残したい時は、書き出してください。</p><div class="two"><button class="btn ghost" data-a="out">書き出す</button><button class="btn ghost" data-a="in">読み込む</button></div><input type="file" accept="application/json,.json" hidden></section>
  <section><h2>勝手に閉じないように</h2><p>iPhoneの「設定 → アクセシビリティ → アクセスガイド」をオンにして、パスコードを決めておきます。</p><ol><li>遊びを開いて、サイドボタンを3回押し、「アクセスガイド」「開始」。ほかの画面に移れなくなります。</li><li>やめる時は、もう一度3回（iOS 18以前は2回）押してパスコードを入れ、「アクセスガイド」「終了」。</li></ol><p class="care"><b>使っている間は、緊急通報ができません。</b>119番や110番の前に、必ず終了してください。</p><p class="note">見ている途中で画面が暗くなる時は、「設定 → 画面表示と明るさ → 自動ロック」を長くしてください。</p></section>
  <section class="ev"><h2>遊びの根拠</h2><p>調べて確かめられたことと、言えないことを、分けて書きました。</p>${EVIDENCE.map(e => `<details><summary><b>${e.n}</b><i class="l${e.s}">${LEVEL[e.s]}</i></summary><p>${e.t}</p>${e.c ? `<p class="care">${e.c}</p>` : ''}<p class="ref">${e.r.map(([a, u]) => `<a href="${u}" target="_blank" rel="noopener">${a}</a>`).join('')}</p></details>`).join('')}</section>
  <section class="about"><h2>このアプリについて</h2><p>絵・名前・記録は、このiPhoneの中だけに残ります。カメラの映像も、外に送ったり、残したりしません。</p><p>声：VOICEVOX Nemo<br>歌：ゆりかごのうた（詞 北原白秋・曲 草川信）、どんぐりころころ（曲 梁田貞）、むすんでひらいて（曲 ルソー）、ブラームスのこもりうた、きらきらぼし、かえるのがっしょう、ちょうちょう、メリーさんのひつじ、月の光に、5ひきのうた（このアプリの曲）</p><p class="ver"></p></section>
  </div></div>`);
  const box = n.querySelector('[data-t]'), hira = () => [...box.value.normalize('NFC').replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60))].filter(c => /[ぁ-んー]/.test(c)).slice(0, 6).join('');
  const keep = () => { const v = hira(); if (box.value && !v) return false; if (v !== s.name) store.save({ name: v }); return true; };   // 「決定」をおさずに閉じても、残す
  // 字を入れた後は、閉じる時に開き直す。iPhone をふると「取り消す − 入力」が出るのと、キーボードの後に画面がずれるのを防ぐため
  box.addEventListener('focus', () => { typed = true; });
  const h = open(n, 'full', () => { keep(); if (typed && navigator.serviceWorker?.controller) location.reload(); }), sc = n.querySelector('.scroll'); let file = null; const re = () => { keep(); const y = sc.scrollTop; h.close(1); parents(y); };
  if (typeof at === 'number') sc.scrollTop = at; else if (at) n.querySelector(at)?.scrollIntoView();
  n.addEventListener('input', e => { if (e.target.dataset.r) { store.save({ vol: +e.target.value }); snd.setVol(+e.target.value); } });
  n.addEventListener('change', e => { if (e.target.dataset.r) snd.say('iioto'); if (e.target.type === 'file' && e.target.files[0]) store.importAll(e.target.files[0]).then(({ n, bad }) => { re(); toast(`読み込みました（増えた作品 ${n}枚${bad ? `、こわれていた絵 ${bad}枚` : ''}）`, 4500); }, () => toast('このアプリで書き出したファイルを選んでください')); });
  n.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    const g = b.closest('.seg'); if (g) { store.save({ [g.dataset.k]: +b.dataset.v }); g.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); return; }
    const a = b.dataset.a;
    if (a === 'less' || a === 'more') { store.save({ flags: Math.max(2, Math.min(9, s.flags + (a === 'more' ? 1 : -1))), flagSince: new Date().toLocaleDateString('sv') }); re(); }
    if (a === 'name') { if (!keep()) return toast('ひらがなで入れてください'); box.value = s.name; box.blur(); toast(s.name ? '「もじのえ」に出ます' : '名前を消しました'); }
    if (a === 'gallery') { keep(); h.close(1); app.go('gallery'); }
    if (a === 'out') { try { b.textContent = '用意しています'; const f = file ||= await store.exportAll(); if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] }); else { const u = URL.createObjectURL(f), k = document.createElement('a'); k.href = u; k.download = f.name; k.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); } } catch (x) { if (x.name === 'NotAllowedError' && file) { b.textContent = 'もう一度おす'; toast('用意できました。もう一度おしてください'); return; } if (x.name !== 'AbortError') toast('書き出せませんでした'); } file = null; b.textContent = '書き出す'; }   // 絵が多くて時間がかかると、iPhone は「さわった直後」と見なさず、共有を断る
    if (a === 'in') n.querySelector('input[type=file]').click();
  });
  const ver = n.querySelector('.ver'); ver.textContent = '版：確かめています'; state().then(v => { ver.textContent = !v ? '版：確認中（ネットにつないで、開き直してください）' : v.have >= v.all ? `版：${v.v}（ネットがなくても使えます）` : `版：${v.v}（オフラインの準備中 ${Math.floor(v.have / v.all * 100)}%）`; });
}
