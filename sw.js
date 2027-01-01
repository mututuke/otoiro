// ネットがなくても動くようにする。公開するたびに VERSION を1つ上げる（上げないと iPhone に古い画面が残る）
const VERSION = 3;
const MARK = '74178250';   // 全体の印。tools/files.mjs が書く
importScripts('./files.js?m=' + MARK);   // self.FILES = { ファイル: 中身の印 }、self.MARK = 全体の印。tools/files.mjs が作る
// 公開の直後は、新しい sw.js と古い files.js が組で届くことがある。そのまま入れると、古い画面のまま止まりうるので、やめて次の機会に取り直す
if (self.MARK !== MARK) throw new Error('old files.js');
// 中身が1つでも変わったら、別の入れ物にする。VERSION を上げ忘れても、新旧がまざらない
const PRE = 'otoiro-', NAME = PRE + 'v' + VERSION + '-' + MARK;
const LIST = Object.entries(self.FILES);
const good = (r, h) => r && r.headers.get('x-mark') === h;

const TYPE = { webp: 'image/webp', mp3: 'audio/mpeg' };
const seal = (b, type, h) => new Response(b, { headers: { 'content-type': type, 'x-mark': h } });
const hash = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b)).slice(0, 5)].map(v => v.toString(16).padStart(2, '0')).join('');
/** n個ずつ同時に進める。失敗した物は、間をあけて、もう一度。失敗だけが続く間は電波が切れているとみて、残りも次の回に回す。最後まで残った物を返す */
async function each(L, n, fn) {
  let todo = [...L];
  for (const ms of [0, 500, 2000, 6000, 15000]) {
    if (!todo.length) break; if (ms) await new Promise(r => setTimeout(r, ms));
    const left = []; let miss = 0;
    await Promise.all(Array.from({ length: n }, async () => { for (let q; (q = todo.shift());) if (miss < n) try { await fn(q); miss = 0; } catch { miss++; left.push(q); } else left.push(q); }));
    todo = left;
  }
  return todo;
}
/** 足りない物だけを入れる。途中で閉じても、続きから進む。前の版と同じ中身は、前の版から写す */
async function fill() {
  const c = await caches.open(NAME), old = await Promise.all((await caches.keys()).filter(k => k.startsWith(PRE) && k !== NAME).map(k => caches.open(k))), need = new Map();
  await each(LIST, 16, async ([f, h]) => {
    if (good(await c.match(f), h)) return;
    for (const o of old) { const m = await o.match(f); if (good(m, h)) return c.put(f, m); }
    need.set(f, h);
  });
  // 絵と音は、つないだ束で読んで、ほどく。1個ずつだと、公開先の返事を待つだけで2〜3分かかる。ほしい物が半分に満たない束は、1個ずつ読む方が軽い
  const want = ([, [, at, ...size]]) => size.reduce((s, n, j) => s + (need.has(LIST[at + j][0]) ? n : -n), 0) > 0;
  const rest = await each(Object.entries(self.PACKS).filter(want), 6, async ([p, [mark, at, ...size]]) => {
    const r = await fetch(p + '?' + mark, { cache: 'no-store', priority: 'low' }); if (r.status === 404) return; if (!r.ok) throw r.status;
    const b = await r.arrayBuffer(); let from = 0;
    for (let j = 0; j < size.length; from += size[j++]) {
      const [f, h] = LIST[at + j], s = b.slice(from, from + size[j]);
      if (need.has(f) && await hash(s) === h) { await c.put(f, seal(s, TYPE[f.split('.').pop()], h)); need.delete(f); }
    }
  });
  // 束が残るのは、たいてい電波が切れた時。切れたままなら、ここで失敗にして、次の機会に束の続きから読む
  if (rest.length) await fetch('./sw.js', { cache: 'no-store' });
  await each(need, 16, async ([f, h]) => {
    const r = await fetch(f, { cache: 'reload', priority: 'low' }); if (!r.ok) throw r.status;
    // 公開の直後は、古い中身が届くことがある。印と合わない物は入れず、次の機会に取り直す
    const b = await r.arrayBuffer(); if (await hash(b) !== h) throw 'old';
    await c.put(f, seal(b, r.headers.get('content-type') || '', h));
  });
  const n = LIST.length - (await c.keys()).length; if (n > 0) throw new Error('あと' + n + '個');
}
let job = null;
const heal = () => job ||= caches.open(NAME).then(c => c.keys()).then(k => k.length < LIST.length && fill()).catch(e => console.warn('fill', e.message)).finally(() => { job = null; });

// 新しい版は、全部そろってから待つ。入れかわるのは、画面がホームに戻った時（遊びの途中で、新旧の絵や音が混ざらないように）
self.addEventListener('install', e => e.waitUntil(fill()));
// 同じアドレスに別のアプリもあるので、消すのは自分の名前で始まる物だけ
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PRE) && k !== NAME).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    // 入れ物が開けない時（端末がいっぱい、など）は、ネットから読む
    // ? から後ろを取った名前で探す（ignoreSearch で探すと、入っている数だけ時間がかかり、遊びを開くのが何秒もおそくなる）
    try { const c = await caches.open(NAME), hit = await c.match(e.request.mode === 'navigate' ? './index.html' : u.origin + u.pathname); if (hit) return hit; } catch { }
    return fetch(e.request);
  })());
});
// となりのアプリの更新で、保存した物がまとめて消されることがある。開くたびに数え、足りなければ入れ直す
self.addEventListener('message', e => {
  if (e.data === 'go') self.skipWaiting();
  if (e.data === 'check') e.waitUntil(heal());
  if (e.data === 'state') e.waitUntil((async () => { const c = await caches.open(NAME); e.ports[0].postMessage({ v: VERSION, have: (await c.keys()).length, all: LIST.length }); })());
});
