// ネットがなくても動くようにする。公開するたびに VERSION を1つ上げる（上げないと iPhone に古い画面が残る）
const VERSION = 2;
const MARK = '5d17b1af';   // 全体の印。tools/files.mjs が書く
importScripts('./files.js?m=' + MARK);   // self.FILES = { ファイル: 中身の印 }、self.MARK = 全体の印。tools/files.mjs が作る
// 公開の直後は、新しい sw.js と古い files.js が組で届くことがある。そのまま入れると、古い画面のまま止まりうるので、やめて次の機会に取り直す
if (self.MARK !== MARK) throw new Error('old files.js');
// 中身が1つでも変わったら、別の入れ物にする。VERSION を上げ忘れても、新旧がまざらない
const PRE = 'otoiro-', NAME = PRE + 'v' + VERSION + '-' + MARK;
const LIST = Object.entries(self.FILES);
const good = (r, h) => r && r.headers.get('x-mark') === h;

/** 電波がとぎれても、少し待って3回までやり直す */
async function get(f, h) { for (let i = 0; ; i++) try { return await once(f, h); } catch (e) { if (i > 1) throw e; await new Promise(r => setTimeout(r, 400 * 4 ** i)); } }
async function once(f, h) {
  const r = await fetch(f, { cache: 'reload' }); if (!r.ok) throw new Error(f + ' ' + r.status);
  const b = await r.arrayBuffer(), d = new Uint8Array(await crypto.subtle.digest('SHA-256', b));
  // 公開の直後は、古い中身が届くことがある。印と合わない物は入れず、次の機会に取り直す
  if ([...d.slice(0, 5)].map(v => v.toString(16).padStart(2, '0')).join('') !== h) throw new Error('old ' + f);
  return new Response(b, { headers: { 'content-type': r.headers.get('content-type') || '', 'x-mark': h } });
}
/** 足りない物だけを入れる。途中で閉じても、続きから進む。前の版と同じ中身は、前の版から写す */
async function fill() {
  const c = await caches.open(NAME), old = await Promise.all((await caches.keys()).filter(k => k.startsWith(PRE) && k !== NAME).map(k => caches.open(k)));
  const todo = [...LIST], errs = [];
  await Promise.all(Array.from({ length: 5 }, async () => {
    for (let q; (q = todo.shift());) {
      const [f, h] = q;
      try {
        if (good(await c.match(f), h)) continue;
        let r = null; for (const o of old) { const m = await o.match(f); if (good(m, h)) { r = m; break; } }
        await c.put(f, r || await get(f, h));
      } catch (e) { errs.push(e); if (errs.length > 8) todo.length = 0; }
    }
  }));
  if (errs.length) throw errs[0];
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
