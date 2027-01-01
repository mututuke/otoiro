// オフラインのしくみの登録と、新しい版への自動の入れかえ
import { Q } from './stage.js';
import { app } from './app.js';
import { writing, lsGet, lsSet } from './store.js';
const sw = 'serviceWorker' in navigator && !Q.has('manual') ? navigator.serviceWorker : null;
/** いまの版と、端末に入った数 */
export const state = () => new Promise(ok => { const c = sw?.controller; if (!c) return ok(null); const m = new MessageChannel(); m.port1.onmessage = e => ok(e.data); c.postMessage('state', [m.port2]); setTimeout(() => ok(null), 4000); });
if (sw) {
  let reg = null, swapping = false, busy = false, t = 0;
  // 遊んでいる間と、入力の途中と、絵を書きこんでいる間は、入れかえない
  const swap = () => { if (reg?.waiting && !swapping && !writing && !document.hidden && !app.moving && app.name === 'home' && !app.sheet) { swapping = true; reg.waiting.postMessage('go'); } };
  sw.addEventListener('controllerchange', async () => {
    if (swapping) return location.reload();
    if (lsGet('otoiro.offline')) return; const { toast } = await import('./ui.js');
    // 遊んでいる間は出さず、ホームにもどってから知らせる
    const tell = () => {
      if (app.name !== 'home' || app.moving || app.sheet || document.hidden || document.querySelector('.toast')) return void setTimeout(tell, 1500); lsSet('otoiro.offline', '1');
      // ホーム画面のアイコンは、Safari とは別の入れ物を使う。ここで入れた物は、アイコンの方には無い
      if (navigator.standalone === false) toast('ホーム画面に追加したら、ネットのある所で、アイコンから1回ひらいてください', 7000); else toast('ネットがなくても使えるようになりました', 4200);
    }; tell();
  });
  const register = () => { if (busy) return; busy = true; sw.register('./sw.js', { updateViaCache: 'none' }).then(r => { reg = r; }).catch(e => console.warn('sw', e.message)).finally(() => { busy = false; }); };
  // 最初の取りこみが途中で切れると、登録ごと消える。その時は、やり直す
  const alive = () => reg && (reg.installing || reg.waiting || reg.active);
  const look = () => { if (document.hidden) return; if (!alive()) register(); else reg.update().catch(() => { }); sw.controller?.postMessage('check'); swap(); };
  // はじめての時は、ホームが出てから取りこむ（先に始めると、ホームの絵と回線を取り合って、出るのがおそくなる）
  const begin = () => { if (sw.controller || window.__ready) register(); else setTimeout(begin, 200); }; begin();
  document.addEventListener('visibilitychange', look); addEventListener('online', look);
  // 開いただけでは、新しい版を見に行くのが何十秒もあとになることがある。ホームが出たころに、自分で見に行く
  setTimeout(() => { if (sw.controller) look(); }, 4000);
  setInterval(() => { swap(); if (++t % 20 === 0 && !alive() && !document.hidden) register(); }, 1500);
}
