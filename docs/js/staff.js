// 職員のページ。パスワードで入り、スプレッドシートの窓と同じ操作をする（窓は js/panel.js。スプレッドシートの窓の写し）。
// 鍵・最初の設定・集計の作り直しは、ここではできない（GAS の側でも断る）。
// 入ると、その日の夜12時まで使える札を、このパソコンのブラウザに置く。パスワードそのものは置かない。
// 年度の切り替えは、もう1つのパスワードを入れたときだけ開く。そのときの札（30分）はブラウザに置かず、
// メニューにもどる・ログアウトする・読み込み直すと捨てる。
(function () {
  'use strict';
  // ほかのページの中に入れられたときは、何も出さない（知らないうちに押させられないように）
  if (window.top !== window.self) { document.body.textContent = ''; return; }
  var KEY = 'kp:staff:' + location.pathname, BLUE = ['#1d5a9e', '#e8eef6', '#d2deec'], DARK = ['#17375c', '#e8edf3', '#d1dbe7'];
  var card = document.getElementById('card'), title = card.querySelector('header h1'), hic = document.getElementById('hic'), main = document.getElementById('main');
  var until = document.getElementById('until'), logout = document.getElementById('logout'), tiles = null, ytok = null, yearTile = null;
  document.getElementById('logo').innerHTML = KPIcons.svg('points', 24);

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function icon(markup) { var s = el('span', 'ic'); s.innerHTML = markup; return s; }
  function button(text, fn, cls) { var b = el('button', cls || '', text); b.type = 'button'; b.onclick = fn; return b; }
  function load() { try { var s = JSON.parse(localStorage.getItem(KEY) || 'null'); return s && s.token && s.until > Date.now() ? s : null; } catch (e) { return null; } }
  function keep(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* 置けなくても、この画面を開いている間は使える */ } }
  function forget() { tiles = null; ytok = null; try { localStorage.removeItem(KEY); } catch (e) { /* なければよい */ } }
  // 窓の枠（見出しの色・アイコン・名前）
  function frame(name, svg, colors, size) {
    title.textContent = name; hic.innerHTML = svg; card.className = 'card' + (size ? ' ' + size : '');
    ['--c', '--pale', '--mid'].forEach(function (k, i) { card.style.setProperty(k, colors[i]); });
    main.textContent = ''; window.scrollTo(0, 0);
  }
  function note(text, cls) { var o = el('pre', cls || '', text); o.id = 'out'; main.appendChild(o); return o; }
  function why(r) {
    if (r.message) return r.message;
    if (r.error === 'network') return 'つながりませんでした。インターネットにつながっているか確かめて、もう一度お願いします。';
    if (r.error === 'config') return 'このページの設定（受け口のアドレス）がありません。';
    if (r.error === 'bad') return 'スプレッドシートの仕組みが古い版です。Code.gs を 1.4.0 以降にしてください。';
    return 'うまくいきませんでした。少し待ってから、もう一度お願いします。';
  }
  // 札を付けて送る。札が使えなくなっていたら（日がかわった・パスワードが変わった）、入り直しの画面にする。
  async function send(act, extra) {
    var s = load();
    if (!s) { forget(); login('入り直してください（日がかわりました）。', 'info'); return null; }
    var r = await KPApi.call('staff', Object.assign({ t: s.token, act: act }, extra || {}));
    if (!r.ok && r.error === 'staffauth') { forget(); login(r.message || '入り直してください。', 'info'); return null; }
    if (!r.ok && r.error === 'yearauth' && yearTile) { gate(yearTile, r.message, 'info'); return null; }
    return r;
  }

  // スプレッドシートの窓が使う google.script.run の代わり（同じ形で GAS を呼ぶ）
  function runner() {
    var ok = function () {}, ng = function () {}, r = {
      withSuccessHandler: function (f) { ok = f; return r; },
      withFailureHandler: function (f) { ng = f; return r; },
      menuCall: function (act, data, step) {
        send(act, Object.assign({ data: data, step: step }, ytok ? { y: ytok } : {})).then(function (x) { if (!x) return; if (!x.ok) x.message = why(x); ok(x); }, function (e) { ng(e); });
      }
    };
    return r;
  }
  window.google = { script: { host: { close: function () { menu(); } } } };
  Object.defineProperty(window.google.script, 'run', { get: runner });

  function login(message, cls) {
    frame('職員のページ', KPIcons.svg('lock', 30), DARK, 'narrow');
    until.textContent = ''; logout.hidden = true;
    main.appendChild(el('p', 'intro', '健康ポイントの職員用のページです。\nパスワードは、担当の人に聞いてください。'));
    var l = el('label', 'f'), pw = el('input'); l.appendChild(el('span', '', 'パスワード')); pw.type = 'password'; pw.id = 'pw'; pw.autocomplete = 'current-password'; l.appendChild(pw); main.appendChild(l);
    var o = note(message || '', cls === 'info' ? 'info' : message ? 'bad' : ''), bar = el('div', 'bar'), go = button('入る', enter, 'main');
    bar.appendChild(go); main.appendChild(bar);
    main.appendChild(el('p', 'foot', '入ると、今日の夜12時まで入ったままになります。\nほかの人も使うパソコンでは、終わったら右上の「ログアウト」を押してください。'));
    pw.onkeydown = function (e) { if (e.key === 'Enter') enter(); };
    pw.focus();
    async function enter() {
      if (go.disabled) return;
      if (!pw.value) { o.className = 'bad'; o.textContent = 'パスワードを入れてください。'; pw.focus(); return; }
      go.disabled = true; o.className = ''; o.textContent = '確かめています…';
      var r = await KPApi.call('staffLogin', { pw: pw.value });
      go.disabled = false;
      if (r.ok) { pw.value = ''; keep({ token: r.token, until: r.until }); menu(); return; }
      o.className = 'bad'; o.textContent = r.error === 'bad' && !r.message ? why({ error: 'bad' }) : why(r); pw.select();
    }
  }

  async function menu() {
    var s = load(); if (!s) { login(); return; }
    ytok = null;
    until.textContent = '今日の夜12時まで入ったままです'; logout.hidden = false;
    frame('メニュー', KPIcons.svg('grid', 30), BLUE, 'wide');
    if (!tiles) {
      var o = note('読んでいます…'), r = await send('tiles');
      if (!r) return;
      if (!r.ok) { o.className = 'bad'; o.textContent = why(r); var b = el('div', 'bar'); b.appendChild(button('もう一度', menu, 'main')); main.appendChild(b); return; }
      tiles = r.tiles; main.textContent = '';
    }
    main.appendChild(el('p', 'intro', 'したいことを選んでください。'));
    tiles.forEach(function (g) {
      main.appendChild(el('h2', 'group', g.head));
      var box = el('div', 'tiles');
      g.tiles.forEach(function (t) {
        var b = button('', function () { open(t); }, 'tile'), tx = el('span', 'tx');
        b.style.setProperty('--c', t.color); b.style.setProperty('--pale', tint(t.color, 0.1)); b.style.setProperty('--mid', tint(t.color, 0.22));
        var name = el('b', '', t.label); if (t.lock) { var k = el('span', 'lk'); k.innerHTML = KPIcons.svg('lock', 18); name.appendChild(k); }
        b.appendChild(icon(t.svg)); tx.appendChild(name); tx.appendChild(el('small', '', t.sub)); b.appendChild(tx); box.appendChild(b);
      });
      main.appendChild(box);
    });
    var year = tiles.some(function (g) { return g.tiles.some(function (t) { return t.lock; }); });
    main.appendChild(el('p', 'foot', '鍵・最初の設定・' + (year ? '' : '年度の切り替え・') + '集計の作り直しは、スプレッドシートの「メニュー」のシートで行います。'));
  }
  // GAS の tint_ と同じ（白に近づけた色）
  function tint(hex, a) { var n = parseInt(hex.slice(1), 16); return '#' + [n >> 16 & 255, n >> 8 & 255, n & 255].map(function (v) { return ('0' + Math.round(255 - (255 - v) * a).toString(16)).slice(-2); }).join(''); }

  async function open(t) {
    if (t.lock) { gate(t); return; }
    frame(t.label, t.svg, [t.color, tint(t.color, 0.1), tint(t.color, 0.22)]);
    var o = note('開いています…'), r = await send('panel', { name: t.name });
    if (!r) return;
    if (!r.ok) { o.className = 'bad'; o.textContent = why(r); var b = el('div', 'bar'); b.appendChild(button('メニューにもどる', menu, 'main')); main.appendChild(b); return; }
    panel(r.spec);
  }
  function panel(spec) {
    spec.closeText = 'メニューにもどる';
    frame(spec.title, spec.icon, spec.colors);
    window.S = spec; window.panelScript_();
  }
  // 年度の切り替え：もう1つのパスワードを入れてから開く（まちがえて押しても、すぐには開かない）
  function gate(t, message, cls) {
    ytok = null; yearTile = t;
    frame(t.label, t.svg, [t.color, tint(t.color, 0.1), tint(t.color, 0.22)], 'narrow');
    main.appendChild(el('p', 'intro', '年度の切り替えは、まちがえると全員のポイントが変わるので、別のパスワードで守っています。\n年度の切り替えのパスワードを入れてください。'));
    var l = el('label', 'f'), pw = el('input'); l.appendChild(el('span', '', '年度の切り替えのパスワード')); pw.type = 'password'; pw.id = 'ypw'; pw.autocomplete = 'off'; l.appendChild(pw); main.appendChild(l);
    var o = note(message || '', cls === 'info' ? 'info' : message ? 'bad' : ''), bar = el('div', 'bar'), go = button('開く', enter, 'main');
    bar.appendChild(go); bar.appendChild(button('メニューにもどる', menu)); main.appendChild(bar);
    main.appendChild(el('p', 'foot', '開いてから30分の間、または「メニューにもどる」を押すまで使えます。\nパスワードを知らないときは、年度の切り替えの担当の人に頼んでください。'));
    pw.onkeydown = function (e) { if (e.key === 'Enter') enter(); };
    pw.focus();
    async function enter() {
      if (go.disabled) return;
      if (!pw.value) { o.className = 'bad'; o.textContent = 'パスワードを入れてください。'; pw.focus(); return; }
      go.disabled = true; o.className = ''; o.textContent = '確かめています…';
      var r = await send('yearOpen', { pw: pw.value });
      if (!r) return;
      go.disabled = false;
      if (r.ok) { pw.value = ''; ytok = r.y; panel(r.spec); return; }
      if (r.error === 'yearoff') tiles = null;   // スプレッドシートで止められた。メニューを読み直す
      o.className = 'bad'; o.textContent = why(r); pw.select();
    }
  }

  logout.onclick = function () { forget(); login('ログアウトしました。', 'info'); };
  if (load()) menu(); else login();
})();
