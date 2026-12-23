// 電波が悪くても世話人の画面を開けるようにする。自分のフォルダの、下の一覧のファイルだけを扱う。
'use strict';
const VERSION = '1.3.1';
const FILES = ['index.html', 'scan.html', 'config.js', 'css/font.css', 'css/style.css', 'fonts/ui.woff2', 'img/mochi.jpg', 'js/core.js', 'js/api.js', 'js/ui.js', 'js/help.js', 'js/member.js', 'js/camera.js', 'js/camguide.js', 'js/scan.js', 'vendor/jsqr/jsQR.js', 'icon.svg'];
const base = new URL('./', self.location.href), PREFIX = 'kp:' + base.pathname + ':', CACHE = PREFIX + VERSION;
const allowed = new Set(FILES.map(f => new URL(f, base).href));
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(new URL(f, base), { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== base.origin) return;
  url.search = ''; url.hash = '';
  if (url.href === base.href) url.pathname += 'index.html';
  // めずらしい漢字のフォントは、使ったものだけを控え、次からは控えを使う。
  if (url.href.startsWith(base.href + 'fonts/') && url.pathname.endsWith('.woff2')) { e.respondWith(caches.open(CACHE).then(async c => (await c.match(url.href)) || fetch(url.href).then(async r => { if (r.ok) await c.put(url.href, r.clone()); return r; }))); return; }
  if (!allowed.has(url.href)) return;
  // ふだんは新しいものを読み、3秒待っても来なければ控えを使う。
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), stop = new AbortController(), timer = setTimeout(() => stop.abort(), 3000);
    try { const r = await fetch(url.href, { signal: stop.signal, cache: 'no-cache' }); if (!r.ok) throw new Error('読めません'); const body = await r.clone().arrayBuffer(); await cache.put(url.href, new Response(body, { headers: r.headers })); return r; }
    catch (err) { return (await cache.match(url.href)) || Response.error(); }
    finally { clearTimeout(timer); }
  })());
});
