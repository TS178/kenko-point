// 会員の画面：ポイントを見る・記録を見る・景品と交換する
(function () {
  'use strict';
  var h = KPUi.h, show = KPUi.show, token = '', info = null, order = null, idle = null, busy = false;
  var IDLE_MS = 10 * 60000;
  var messages = {
    badcard: 'このQRは、使えるカードではありません。', old: 'これは前のカードです。新しいカードを使ってください。', stopped: 'このカードは、いま使えません。お電話ください。',
    network: '電波がとどいていないようです。', server: 'いま、うまくつながりません。', busy: 'いま、混み合っています。', config: 'いま、準備中です。', setup: 'いま、準備中です。', bad: 'うまくいきませんでした。'
  };
  function text(r) { return messages[r.error] || messages.server; }

  // 景品の画像。一度取ったものは端末に置き、変わったときだけ取り直す。
  var pics = {};
  function keepPic(id, x) { pics[id] = x; try { localStorage.setItem('kp-pic-' + id, JSON.stringify(x)); } catch (e) { /* 置けなければ、次も取りに行くだけ */ } }
  async function loadPics() {
    var want = info.prizes.filter(function (p) { return p.pic; }), keep = want.map(function (p) { return 'kp-pic-' + p.id; });
    try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf('kp-pic-') === 0 && keep.indexOf(k) < 0) localStorage.removeItem(k); }); } catch (e) { /* 使えない端末 */ }
    want = want.filter(function (p) { if (!pics[p.id]) try { pics[p.id] = JSON.parse(localStorage.getItem('kp-pic-' + p.id)); } catch (e) { /* なし */ } return !pics[p.id] || pics[p.id].v !== p.pic; });
    while (want.length) {
      var some = want.splice(0, 6), r = await KPApi.call('pics', { ids: some.map(function (p) { return p.id; }) }); if (!r.ok) return;
      some.forEach(function (p) { var x = r.pics[p.id]; if (x && /^data:image\/jpeg;base64,/.test(x.d)) { keepPic(p.id, x); document.querySelectorAll('img[data-pic="' + p.id + '"]').forEach(function (i) { i.src = x.d; i.hidden = false; }); } });
    }
  }
  function pic(p) { if (!p.pic) return null; var x = pics[p.id]; return h('img.photo', { 'data-pic': p.id, alt: '', src: x ? x.d : null, hidden: !x }); }

  // 端末の「戻る」でも、ひとつ前の画面に戻れるようにする。
  function go(name) { history.pushState({ kp: name }, '', location.pathname + location.search); draw(name); }
  function home() { order = null; history.replaceState({ kp: 'home' }, '', location.pathname + location.search); draw('home'); }
  addEventListener('popstate', function (e) { if (busy) { history.pushState({ kp: 'pin' }, ''); return; } draw(!info ? 'start' : (e.state && e.state.kp) || 'home'); });
  function draw(name) {
    clearTimeout(idle); if (info) idle = setTimeout(leave, IDLE_MS);
    if (!info) return start();
    if ((name === 'confirm' || name === 'pin') && !order) name = 'home';
    ({ home: main, history: records, prizes: prizes, confirm: confirm, pin: pin, done: main }[name] || main)();
  }
  function leave() { token = ''; info = null; order = null; try { sessionStorage.removeItem('kp-card'); } catch (e) { /* なくてもよい */ } start(); }
  ['pointerdown', 'keydown'].forEach(function (n) { addEventListener(n, function () { if (info) { clearTimeout(idle); idle = setTimeout(leave, IDLE_MS); } }); });

  function start() {
    show([h('h1', null, KP_CONFIG.projectName), h('p.lead', null, 'カードのQRを、スマホのカメラで写してください'),
      KPUi.svg('class="art" viewBox="0 0 300 190"><rect x="8" y="30" width="170" height="104" rx="10" fill="#fff" stroke="#111" stroke-width="4"/><g fill="#111"><path d="M24 54h22v22H24zM66 54h22v22H66zM24 96h22v22H24z"/><path d="M54 62h6v10h-6zM54 84h14v8H54zM74 88h14v12H74zM58 104h10v14H58zM78 108h10v10H78z"/></g><path d="M104 62h56M104 82h56M104 102h36" stroke="#111" stroke-width="5"/><rect x="200" y="12" width="84" height="160" rx="14" fill="#eaf2fc" stroke="#0b4a8f" stroke-width="5"/><rect x="216" y="56" width="52" height="52" fill="none" stroke="#0b4a8f" stroke-width="5"/><circle cx="242" cy="148" r="10" fill="#0b4a8f"/>'),
      h('p', null, 'ポイントを見たり、景品と交換したりできます。'), KPUi.phone()]);
  }
  function failed(r) {
    var again = ['network', 'server', 'busy'].indexOf(r.error) >= 0;
    show([h('h1', null, KP_CONFIG.projectName), h('p.lead', { role: 'alert' }, text(r)), again && h('button.main', { onclick: load }, 'もう一度ためす'), KPUi.phone()]);
  }
  async function load() {
    show([h('h1', null, KP_CONFIG.projectName), h('p.lead', null, 'しらべています…'), h('p', null, '少しお待ちください')]);
    var r = await KPApi.call('balance', { c: token });
    if (!r.ok) { info = null; return failed(r); }
    info = r; home(); loadPics();
  }
  function pointsView(n) { return h('p.points', null, h('b', null, String(n)), h('span', null, 'ポイント')); }
  function main() {
    show([h('p.who', null, '会員番号 ' + KPCore.formatMember(info.no)), pointsView(info.points), info.notice && h('p.notice', null, info.notice),
      !info.exchange && h('p.notice', null, 'いまは、景品の交換を休んでいます'),
      info.exchange && h('button.main', { onclick: function () { go('prizes'); } }, '景品と交換する'), h('button', { onclick: function () { go('history'); } }, 'これまでの記録を見る'), KPUi.phone()]);
  }
  function records() {
    var names = { '調整': '窓口で直しました', '失効': '年度が変わりました', '失効取消': '年度の分を戻しました' };
    show([KPUi.back(function () { history.back(); }), h('h1', null, 'これまでの記録'),
      info.history.length ? h('ul.list', null, info.history.map(function (r) {
        var name = r.kind === '付与' ? r.name + (r.role === '世話人' ? '（世話人）' : '') : r.kind === '交換' ? r.name + 'と交換' : r.kind === '調整' && r.points > 0 ? '窓口でつけました' : names[r.kind] || r.kind;
        return h('li', null, h('div', null, h('small', null, KPUi.day(r.day)), name, r.receipt && h('small', null, '受付番号 ' + r.receipt)), h('b', null, r.cancelled ? '取り消し' : (r.points > 0 ? '＋' : r.points < 0 ? '−' : '') + Math.abs(r.points)));
      })) : h('p.lead', null, 'まだ記録はありません'), info.history.length >= 60 && h('p', null, '新しいほうから60件です。'), KPUi.phone()]);
  }
  function prizes() {
    if (info.locked) return show([KPUi.back(function () { history.back(); }), h('p.lead', null, '確認番号を5回まちがえたので、交換を止めています。お電話ください。'), KPUi.phone()]);
    show([KPUi.back(function () { history.back(); }), h('h1', null, '景品をえらんでください'), h('p', null, 'いま ' + info.points + 'ポイントあります'),
      info.prizes.length ? info.prizes.map(function (p) {
        var short = p.cost - info.points, body = [pic(p), h('strong', null, p.name), p.note && h('small', null, p.note), h('em', null, p.cost + 'ポイント')];
        if (p.left === 0) return h('div.prize', null, body, h('em', null, 'なくなりました'));
        if (short > 0) return h('div.prize', null, body, h('em', null, 'あと' + short + 'ポイント'));
        return h('button.prize.ok', { onclick: function () { order = { prize: p, req: KPUi.uuid(), pin: '' }; go('confirm'); } }, body, h('em.can', null, '→ これにする'));
      }) : h('p.lead', null, 'いま、交換できる景品はありません'), KPUi.phone()]);
  }
  function confirm() {
    var p = order.prize;
    show([KPUi.back(function () { history.back(); }), h('h1', null, 'たしかめてください'), pic(p), h('p.big', null, '「' + p.name + '」と交換します。'), h('p.big', null, p.cost + 'ポイント使い、のこりは' + (info.points - p.cost) + 'ポイントです。'),
      h('p', null, '景品は、申請書に書いた住所へ送ります。'), h('button.main', { onclick: function () { order.pin = ''; go('pin'); } }, 'はい、交換する'), KPUi.phone()]);
  }
  function pin(message) {
    var full = order.pin.length === 4;
    function add(n) { return function () { if (order.pin.length < 4) { order.pin += n; pin(); } }; }
    var key = function (n) { return h('button', { onclick: add(n), 'aria-label': n }, n); };
    show([KPUi.back(function () { history.back(); }), message && h('p.bad', { role: 'alert' }, message), h('p.ask', null, '裏の番号を入れてください'),
      !message && !order.pin && KPUi.svg('class="art back" viewBox="0 0 300 64"><rect x="3" y="3" width="294" height="58" rx="9" fill="#fff" stroke="#111" stroke-width="4"/><text x="18" y="40" font-size="23" font-weight="700" fill="#111">確認番号</text><rect x="124" y="11" width="160" height="42" rx="6" fill="#fff6e5" stroke="#b34700" stroke-width="5"/><g fill="none" stroke="#111" stroke-width="4"><circle cx="150" cy="32" r="10"/><circle cx="186" cy="32" r="10"/><circle cx="222" cy="32" r="10"/><circle cx="258" cy="32" r="10"/></g>', 'カードの裏の、確認番号の場所'),
      h('div.pin', { 'aria-label': '入れた番号 ' + order.pin }, [0, 1, 2, 3].map(function (i) { return h(order.pin.length === i ? 'span.on' : 'span', null, order.pin[i] || ''); })),
      full ? [h('button.main', { onclick: send }, '申しこむ'), h('button', { onclick: function () { order.pin = ''; pin(); } }, '番号を入れなおす')]
        : h('div.keys', null, '123456789'.split('').map(key), h('button.word', { onclick: function () { order.pin = order.pin.slice(0, -1); pin(); } }, '消す'), key('0')), KPUi.phone()]);
  }
  async function send() {
    if (busy) return;
    busy = true; show([h('p.lead', null, '送っています…'), h('p', null, 'このまま、少しお待ちください')]);
    var p = order.prize, r = await KPApi.call('exchange', { c: token, pin: order.pin, prize: p.id, cost: p.cost, req: order.req });
    busy = false;
    if (!order) return;
    if (r.ok) { info.points = r.points; info.history.unshift({ day: KPCore.jst(Date.now()).day, kind: '交換', name: p.name, points: -p.cost, receipt: r.receipt }); if (p.left > 0) p.left--; return done(p, r); }
    if (r.error === 'pin') { order.pin = ''; return pin('番号がちがいます。あと' + r.left + '回ためせます。'); }
    // 届いたか分からないときは、同じ申しこみとして送り直す（二重にはならない）。
    if (['network', 'server', 'busy'].indexOf(r.error) >= 0) return show([h('p.lead', { role: 'alert' }, text(r) + 'もう一度おしてください。'), h('p', null, '何回おしても、申しこみは1回です。'), h('button.main', { onclick: send }, 'もう一度おくる'), KPUi.phone()]);
    if (r.error === 'locked') info.locked = true;
    if (r.error === 'xclosed') info.exchange = false;
    show([h('p.lead', { role: 'alert' }, { locked: '確認番号を5回まちがえたので、交換を止めました。お電話ください。', xclosed: 'いまは、景品の交換を休んでいます。', soldout: 'この景品は、なくなりました。', short: 'ポイントが足りません。', changed: '景品の内容が変わりました。もう一度えらんでください。' }[r.error] || text(r)), h('button.main', { onclick: load }, 'さいしょの画面へ'), KPUi.phone()]);
  }
  function done(p, r) {
    order = null; history.replaceState({ kp: 'done' }, '', location.pathname + location.search);
    show([h('h1', null, '申しこみました'), pic(p), h('p.big', null, '「' + p.name + '」をお送りします。とどくまで、お待ちください。'), h('div.receipt', null, '受付番号', h('b', null, r.receipt)), h('p.big', null, 'のこりは ' + r.points + 'ポイントです'), h('button.main', { onclick: home }, 'おわる'), KPUi.phone()]);
  }

  // カードの情報は、アドレス欄からすぐに消し、このタブの中だけに置く。
  function begin() {
    var q = KPCore.fromQr(location.hash);
    if (q && q.type === 'c') { token = q.token; info = null; order = null; try { sessionStorage.setItem('kp-card', token); } catch (e) { /* 読み直しで消えるだけ */ } } else if (!token) { try { token = sessionStorage.getItem('kp-card') || ''; } catch (e) { token = ''; } }
    if (location.hash) history.replaceState({ kp: 'home' }, '', location.pathname + location.search);
    if (token) load(); else start();
  }
  addEventListener('hashchange', function () { if (location.hash) begin(); });
  begin();
})();
