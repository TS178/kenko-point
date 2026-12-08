// GAS との通信。ここ以外に通信する所はない。
var KPApi = (function () {
  'use strict';
  function url() {
    var u = KP_CONFIG.gasUrl;
    // 自動確認のときだけ（自分のPCの中）、接続先を差し替えられる。
    if (location.hostname === '127.0.0.1') { var t = new URLSearchParams(location.search).get('api'); if (t) sessionStorage.setItem('kp-api', t); u = sessionStorage.getItem('kp-api') || u; }
    return u;
  }
  async function call(action, data) {
    if (!url()) return { ok: false, error: 'config' };
    var stop = new AbortController(), timer = setTimeout(function () { stop.abort(); }, 40000);
    try {
      // ヘッダーを付けない送り方なので、GAS が受け取れる（事前確認の通信が起きない）。
      var r = await fetch(url(), { method: 'POST', body: JSON.stringify(Object.assign({ a: action }, data)), redirect: 'follow', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', signal: stop.signal });
      var out = await r.json();
      return out && typeof out.ok === 'boolean' ? out : { ok: false, error: 'server' };
    } catch (e) { return { ok: false, error: e instanceof SyntaxError ? 'server' : 'network' }; }
    finally { clearTimeout(timer); }
  }
  return { call: call };
})();
