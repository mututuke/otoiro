// 設定と作品の保存。すべてこの端末の中だけ
const S = 'otoiro.set', DEF = { min: 10, flags: 2, name: '', vol: 1, kana: 'h', age: 2, lv: {}, order: 'a' };
/** 端末の設定で使えない時や、いっぱいの時も、遊びは止めない */
export const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
export const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { } };
const lsDel = k => { try { localStorage.removeItem(k); } catch { } };
const read = (k, d) => { try { return JSON.parse(lsGet(k)) ?? d; } catch { return d; } };
export const set = Object.assign({}, DEF, read(S, {}));
export function save(o) { Object.assign(set, o); lsSet(S, JSON.stringify(set)); }
/** 和音の旗の記録：日ごとの [正解, 回数] */
export const log = read('otoiro.flags', {});
const day = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };
export function record(ok) { const k = day(), v = log[k] ||= [0, 0]; v[1]++; if (ok) v[0]++; lsSet('otoiro.flags', JSON.stringify(log)); }
/** 遊びごとの小さな記録（作った曲、できた九九など）。k は遊びの名前 */
export const memo = read('otoiro.memo', {});
export function remember(k, v) { memo[k] = v; lsSet('otoiro.memo', JSON.stringify(memo)); }
/** いろあつめで見つけた色（新しい順に 4 つ）。rgb は 0〜255 */
export const found = read('otoiro.colors', []);
export function addColor(rgb, name) { found.unshift({ rgb, name }); found.length = Math.min(4, found.length); lsSet('otoiro.colors', JSON.stringify(found)); }

// 容量が足りない時に、勝手に消されにくくする
navigator.storage?.persist?.().catch(() => { });

// ---- 作品（IndexedDB）
let dbp;
const db = () => dbp ||= new Promise((ok, ng) => { const r = indexedDB.open('otoiro', 1); r.onupgradeneeded = () => r.result.createObjectStore('art', { keyPath: 'id' }); r.onsuccess = () => { r.result.onclose = () => { dbp = null; }; ok(r.result); }; r.onerror = () => { dbp = null; ng(r.error); }; });
const once = async (mode, f) => { const d = await db(); return new Promise((ok, ng) => { const t = d.transaction('art', mode), q = f(t.objectStore('art')); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => ng(t.error); }); };
// iPhoneは、しばらく裏にいると、つながりを切ることがある。つなぎ直して、もう一度だけやる
const tx = (mode, f) => once(mode, f).catch(() => { dbp = null; return once(mode, f); });
/** 書いている途中の絵の数。0 になるまで、新しい版に入れかえない */
export let writing = 0;
export async function addArt(canvas, meta = {}) { writing++; try { return await put(canvas, meta); } finally { writing--; } }
async function put(canvas, meta) {
  const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', .9));
  // iPhone で Blob のまま入れると壊れる版があったので、中身の列で入れる
  const a = { id: Date.now(), w: canvas.width, h: canvas.height, type: 'image/jpeg', data: await blob.arrayBuffer(), ...meta };
  await tx('readwrite', s => s.put(a)); return a.id;
}
/** 作品の番号（新しい順）。絵の中身は大きいので、見る時に1枚ずつ読む */
export const artIds = async () => (await tx('readonly', s => s.getAllKeys())).sort((a, b) => b - a);
export const getArt = id => tx('readonly', s => s.get(id));
export const removeArt = id => tx('readwrite', s => s.delete(id));

// 絵の保存は少し時間がかかる（はじめて開いた日は、裏でたくさん読みこむので、とくに）。
// アプリが裏に回った時は、その場ですぐ終わる方法でも控えを書き、保存の前に閉じられても、次に開いた時に戻す
const D = 'otoiro.draft', bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)); let did = 0;
export function draft(c, meta) { did = meta.id; lsSet(D, JSON.stringify({ ...meta, w: c.width, h: c.height, type: 'image/jpeg', data: c.toDataURL('image/jpeg', .85).split(',')[1] })); }
export function undraft(id) { if (did === id) { did = 0; lsDel(D); } }
{ const a = read(D, null); if (a?.data) tx('readwrite', s => s.put({ ...a, data: bytes(a.data).buffer })).then(() => { if (!did) lsDel(D); }, () => { }); }
export const toUrl = a => URL.createObjectURL(new Blob([a.data], { type: a.type }));

// ---- 書き出しと読み込み
const b64 = async buf => (await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(new Blob([buf])); })).split(',')[1] || '';
/** 絵は1枚を1行に書く。たくさんあっても、全部を1つの大きな字の列にしないため */
export async function exportAll() {
  const parts = [JSON.stringify({ app: 'otoiro', v: 1, set, flags: log, colors: found, memo }).slice(0, -1) + ',"art":[']; let n = 0;
  for (const id of await artIds()) { const a = await getArt(id).catch(() => null); if (a) parts.push(new Blob([(n++ ? ',\n' : '\n') + JSON.stringify({ ...a, data: await b64(a.data) })])); }
  return new File([...parts, '\n]}'], `otoiro-${day()}.json`, { type: 'application/json' });
}
async function* lines(file) {
  const d = new TextDecoder(), N = 1 << 20; let s = '';
  for (let i = 0; i < file.size; i += N) { s += d.decode(await file.slice(i, i + N).arrayBuffer(), { stream: true }); const L = s.split('\n'); s = L.pop(); yield* L; }
  yield s;
}
/** 読み込むファイルの設定を、使える値だけにする。1つおかしいだけで、ホームが止まることがあるため */
function fit(s) {
  const q = Object.fromEntries(Object.entries(s).filter(([k, v]) => !(k in DEF) || typeof v === typeof DEF[k])); if (!q.lv) delete q.lv;
  for (const [k, a, b] of [['flags', 2, 9], ['age', 0, 5]]) if (k in q) q[k] = Math.round(Math.max(a, Math.min(b, q[k])));
  if ('vol' in q) q.vol = Math.max(.15, Math.min(1, q.vol)); if (![0, 3, 5, 10, 15].includes(q.min)) delete q.min; if (q.lv) q.lv = Object.fromEntries(Object.entries(q.lv).filter(([, v]) => [1, 2, 3, 4].includes(v)));
  return q;
}
/** 作品は足すだけで、端末にある絵は上書きしない。こわれた1枚は飛ばす。設定は、絵が入ってから。{ 増えた数, こわれていた数 } を返す */
export async function importAll(file) {
  const it = lines(file), top = (await it.next()).value; let o, rows;
  try { o = JSON.parse(top + ']}'); rows = it; } catch { o = JSON.parse(await file.text()); rows = o.art; }
  if (o?.app !== 'otoiro' || !Array.isArray(o.art)) throw new Error('format');
  const have = new Set(await artIds()); let n = 0, bad = 0;
  for await (const r of rows) {
    if (r === ']}' || r === '') continue;
    try {
      const a = typeof r === 'string' ? JSON.parse(r.replace(/,$/, '')) : r; if (have.has(a.id)) continue;
      const u = bytes(a.data); (await createImageBitmap(new Blob([u], { type: a.type }))).close();
      await tx('readwrite', s => s.put({ ...a, data: u.buffer })); have.add(a.id); n++;
    } catch { bad++; }
  }
  save(fit(o.set || {}));
  for (const [k, v] of Object.entries(o.memo || {})) if (!(k in memo)) memo[k] = v; lsSet('otoiro.memo', JSON.stringify(memo));
  for (const [d, v] of Object.entries(o.flags || {})) if (!(log[d]?.[1] >= v[1])) log[d] = v; lsSet('otoiro.flags', JSON.stringify(log));
  if (o.colors?.length) { found.splice(0, found.length, ...o.colors.slice(0, 4)); lsSet('otoiro.colors', JSON.stringify(found)); }
  return { n, bad };
}
