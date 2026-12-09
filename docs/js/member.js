// 会員の画面：ポイントを見る・記録を見る・景品と交換する
(function () {
  'use strict';
  var h = KPUi.h, T = KPUi.T, soft = KPUi.soft, page = KPUi.page, token = '', info = null, order = null, idle = null, busy = false;
  var IDLE_MS = 10 * 60000;
  var messages = {
    badcard: 'このQRは、|使えるカードでは|ありません。', old: 'これは前のカードです。\n新しいカードを|使ってください。', stopped: 'このカードは、|今は使えません。\nお電話ください。',
    network: '電波が届いて|いないようです。', server: '今、うまく|つながりません。', busy: '今、混み合って|います。', config: '今、準備中です。', setup: '今、準備中です。', bad: 'うまく|いきませんでした。'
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
      some.forEach(function (p) { var x = r.pics[p.id]; if (x && /^data:image\/jpeg;base64,/.test(x.d)) { keepPic(p.id, x); document.querySelectorAll('img[data-pic="' + p.id + '"]').forEach(function (i) { i.src = x.d; i.hidden = false; }); KPUi.fit(); } });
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
    page({ title: KP_CONFIG.projectName, mid: [h('p.lead', null, T('カードのQRを、\nスマホのカメラで|写してください')),
      KPUi.svg('class="art" viewBox="0 0 300 190"><rect x="8" y="30" width="170" height="104" rx="10" fill="#fff" stroke="#111" stroke-width="4"/><g fill="#111"><path d="M24 54h22v22H24zM66 54h22v22H66zM24 96h22v22H24z"/><path d="M54 62h6v10h-6zM54 84h14v8H54zM74 88h14v12H74zM58 104h10v14H58zM78 108h10v10H78z"/></g><path d="M104 62h56M104 82h56M104 102h36" stroke="#111" stroke-width="5"/><rect x="200" y="12" width="84" height="160" rx="14" fill="#eaf2fc" stroke="#0b4a8f" stroke-width="5"/><rect x="216" y="56" width="52" height="52" fill="none" stroke="#0b4a8f" stroke-width="5"/><circle cx="242" cy="148" r="10" fill="#0b4a8f"/>'),
      h('p', null, T('ポイントを見たり、\n景品と交換したりできます'))] });
  }
  function failed(r) {
    var again = ['network', 'server', 'busy'].indexOf(r.error) >= 0;
    page({ title: KP_CONFIG.projectName, mid: [h('p.lead', { role: 'alert' }, T(text(r))), !again && KPUi.call()], acts: again && h('button.main', { onclick: load }, 'もう一度試す') });
  }
  async function load() {
    page({ title: KP_CONFIG.projectName, mid: [h('p.lead', null, T('調べています…\n少しお待ちください'))] });
    var r = await KPApi.call('balance', { c: token });
    if (!r.ok) { info = null; return failed(r); }
    info = r; home(); loadPics();
  }
  function main() {
    page({ mid: [h('p.who', null, '会員番号 ' + KPCore.formatMember(info.no)), h('p.points', null, h('b', null, String(info.points)), h('span', null, 'ポイント')), info.notice && h('p.notice', null, T(soft(info.notice))), !info.exchange && h('p.notice', null, T('今は、景品の交換を|休んでいます'))],
      acts: [info.exchange && h('button.main', { onclick: function () { go('prizes'); } }, T('景品と交換する')), h('button', { onclick: function () { go('history'); } }, T('これまでの|記録を見る'))] });
  }
  function records() {
    var names = { '調整': '窓口で直しました', '失効': '年度が変わりました', '失効取消': '年度の分を戻しました' };
    page({ back: true, title: 'これまでの|記録', mid: info.history.length ? KPUi.pager(info.history.map(function (r) {
      var name = r.kind === '付与' ? r.name + (r.role === '世話人' ? '（世話人）' : '') : r.kind === '交換' ? r.name + 'と交換' : r.kind === '調整' && r.points > 0 ? '窓口で付けました' : names[r.kind] || r.kind;
      return h('div.rec', null, h('p', null, KPUi.day(r.day)), h('b', null, r.cancelled ? '取り消し' : (r.points > 0 ? '＋' : r.points < 0 ? '−' : '') + Math.abs(r.points)), h('p.wide', null, T(soft(name) + (r.receipt ? '\n受付番号 ' + r.receipt : ''))));
    }), 3) : h('p.lead', null, T('まだ記録はありません')) });
  }
  function prizes() {
    if (info.locked) return page({ back: true, title: '景品を選ぶ', mid: [h('p.lead', null, T('確認番号を|5回間違えたので、\n交換を止めています。\nお電話ください。')), KPUi.call()] });
    page({ back: true, title: '景品を選ぶ', mid: info.prizes.length ? [h('p.now', null, T('今 ' + info.points + 'ポイントあります')), KPUi.pager(info.prizes.map(function (p) {
      var short = p.cost - info.points, body = function (last) { return [pic(p), h('div', null, h('strong', null, T(soft(p.name))), p.note && h('small', null, T(soft(p.note))), h('em', null, p.cost + 'ポイント'), last)]; };
      if (p.left === 0) return h('div.prize', null, body(h('em', null, T('品切れです'))));
      if (short > 0) return h('div.prize', null, body(h('em', null, T('あと' + short + 'ポイント'))));
      return h('button.prize.ok', { onclick: function () { order = { prize: p, req: KPUi.uuid(), pin: '' }; go('confirm'); } }, body(h('em.can', null, T('→ これにする'))));
    }), 2)] : h('p.lead', null, T('今、交換できる|景品はありません')) });
  }
  function confirm() {
    var p = order.prize;
    page({ back: true, title: '確かめて|ください', mid: [pic(p), h('p.big', null, T('「' + soft(p.name) + '」と|交換します。\n' + p.cost + 'ポイント|使います。\n残りは|' + (info.points - p.cost) + 'ポイントです。')), h('p', null, T('申請書の住所へ|お送りします。'))],
      acts: h('button.main', { onclick: function () { order.pin = ''; go('pin'); } }, 'はい、交換する') });
  }
  // 例の絵と「番号が違います」は、数字を入れても消さない。どの段階でも、場所が動かないようにする。
  function pin(message) {
    if (message) order.bad = message;
    function add(n) { return function () { if (order.pin.length < 4) { order.pin += n; pin(); } }; }
    var key = function (n) { return h('button', { onclick: add(n), 'aria-label': n }, n); };
    page({ back: true, title: '確認番号', mid: [order.bad ? h('p.ask.bad', message ? { role: 'alert' } : null, T(order.bad)) : h('p.ask', null, T('裏の番号を入れてください')),
      KPUi.svg('class="art back" viewBox="0 0 300 64"><rect x="3" y="3" width="294" height="58" rx="9" fill="#fff" stroke="#111" stroke-width="4"/><text x="18" y="40" font-size="23" font-weight="700" fill="#111">確認番号</text><rect x="124" y="11" width="160" height="42" rx="6" fill="#fff6e5" stroke="#b34700" stroke-width="5"/><g fill="none" stroke="#111" stroke-width="4"><circle cx="150" cy="32" r="10"/><circle cx="186" cy="32" r="10"/><circle cx="222" cy="32" r="10"/><circle cx="258" cy="32" r="10"/></g>', 'カードの裏の、確認番号の場所'),
      h('div.pin', { 'aria-label': '入れた番号 ' + order.pin }, [0, 1, 2, 3].map(function (i) { return h(order.pin.length === i ? 'span.on' : 'span', null, order.pin[i] || ''); })),
      order.pin.length === 4 ? h('div.keys.full', null, h('button.main', { onclick: send }, '申し込む'), h('button', { onclick: function () { order.pin = ''; pin(); } }, '番号を入れ直す'))
        : h('div.keys', null, '123456789'.split('').map(key), h('button.word', { onclick: function () { order.pin = order.pin.slice(0, -1); pin(); } }, '消す'), key('0'))] });
  }
  async function send() {
    if (busy) return;
    busy = true; page({ mid: [h('p.lead', null, T('送っています…\n少しお待ちください'))] });
    var p = order.prize, r = await KPApi.call('exchange', { c: token, pin: order.pin, prize: p.id, cost: p.cost, req: order.req });
    busy = false;
    if (!order) return;
    if (r.ok) { info.points = r.points; info.history.unshift({ day: KPCore.jst(Date.now()).day, kind: '交換', name: p.name, points: -p.cost, receipt: r.receipt }); if (p.left > 0) p.left--; return done(p, r); }
    if (r.error === 'pin') { order.pin = ''; return pin('番号が違います。|あと' + r.left + '回です。'); }
    // 届いたか分からないときは、同じ申し込みとして送り直す（二重にはならない）。
    if (['network', 'server', 'busy'].indexOf(r.error) >= 0) return page({ mid: h('div', null, h('p.lead', { role: 'alert' }, T(text(r) + '\nもう一度|押してください。')), h('p.after', null, T('何回押しても、|申し込みは1回です。'))), acts: h('button.main', { onclick: send }, 'もう一度送る') });
    if (r.error === 'locked') info.locked = true;
    if (r.error === 'xclosed') info.exchange = false;
    page({ mid: [h('p.lead', { role: 'alert' }, T({ locked: '確認番号を|5回間違えたので、\n交換を止めました。\nお電話ください。', xclosed: '今は、景品の交換を|休んでいます。', soldout: 'この景品は、|品切れです。', short: 'ポイントが足りません。', changed: '景品の内容が|変わりました。\nもう一度|選んでください。' }[r.error] || text(r))), r.error === 'locked' && KPUi.call()], acts: h('button.main', { onclick: load }, '最初の画面へ') });
  }
  function done(p, r) {
    order = null; history.replaceState({ kp: 'done' }, '', location.pathname + location.search);
    page({ title: '申し込みました', mid: [pic(p), h('p.big', null, T('「' + soft(p.name) + '」を|お送りします。\n届くまで|お待ちください。')), h('div.receipt', null, '受付番号', h('b', null, r.receipt)), h('p.big', null, T('残りは ' + r.points + 'ポイントです'))], acts: h('button.main', { onclick: home }, '終わる') });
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
