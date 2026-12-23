// カメラが使えないときの案内。理由とスマホの種類で、直し方を変える（読み取りの画面と「わからない」の案内で同じものを使う）。
// 画面の言葉は、各ブラウザに出る言葉のまま（2026年12月のもの）。機種やバージョンで違うことがあるので、最後に一言そえる。
// 「画面で見る」は、手順ごとに、そのスマホの画面の図（文字と四角だけで描いたもの）と押す所を見せる。
var KPCamGuide = (function () {
  'use strict';
  var h = KPUi.h, T = KPUi.T;
  var NOTE = '※機種によって、|画面の言葉が|少し違います。';
  var PAPER = '駄目なときは、|紙に番号とお名前を|書けば、|後で付けられます。';
  var PLAIN = /^(聞かれないときは|「許可しない」を|それでも駄目なら)/;   // 番号を付けない、手順の間の説明
  // スマホの種類（LINE などのアプリの中の画面は、まずそれを見分ける）
  function kind(ua) {
    ua = ua || navigator.userAgent;
    if (/ Line\//i.test(ua)) return 'line';
    if (/FBAN|FBAV|Instagram/.test(ua)) return 'inapp';
    if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return /CriOS/.test(ua) ? 'ios-chrome' : /FxiOS|EdgiOS|OPiOS/.test(ua) ? 'ios-other' : 'ios';
    if (/Android/.test(ua)) return /Chrome\//.test(ua) && !/SamsungBrowser|EdgA|OPR|YaBrowser|UCBrowser|Firefox/.test(ua) ? 'android' : 'android-other';
    return 'other';
  }
  // カメラが動かなかった理由：denied（許可しない）・none（この画面では使えない）・busy（ほかのアプリなど）
  function reason(e) {
    var n = e && e.name || '';
    if (/NotAllowed|Security|PermissionDenied/.test(n)) return 'denied';
    if (/NotFound|Overconstrained|DevicesNotFound/.test(n) || (e && e.message === 'nocamera')) return 'none';
    return 'busy';
  }
  var NAME = { ios: 'iPhone（Safari）', 'ios-chrome': 'iPhone（Chrome）', 'ios-other': 'iPhone', android: 'Android（Chrome）', 'android-other': 'Android', other: '' };
  // 「許可しない」になっているときの直し方。手順は [文, 図の名前]。back は、設定を直したあとにすること。
  // Android の道は Google の Chrome ヘルプ（Android）のとおり：その他（︙）→「サイトの設定」→「権限」
  function route(k, back) {
    return {
      ios: [['アドレスの左の|「≡」か「ぁあ」を|押します。', 'iosBar'], ['「ウェブサイトの|設定」を|押します。', 'iosMenu'], ['「カメラ」を押して、|「許可」にします。', 'iosSite'], back],
      'ios-chrome': [['「設定」アプリを|開きます。', 'home'], ['「アプリ」→|「Chrome」を|押します。', 'apps'], ['「カメラ」を|オンにします。', 'chromeCam'], back],
      'ios-other': ['「設定」アプリを|開きます。', '「アプリ」を押して、|いま使っている|アプリを押します。', '「カメラ」を|オンにします。', back],
      android: [['画面の右上の「︙」を|押します。', 'aBar'], ['「サイトの設定」を|押します。', 'aMenu'], ['「権限」を押します。', 'aSite'], ['「カメラ」のスイッチを|オンにします。', 'aPerm'], back],
      'android-other': ['アドレスの左の|印を押します。', '「権限」で、|「カメラ」を|許可にします。', back],
      other: ['ブラウザの設定で、|このページのカメラを|「許可」にします。', back]
    }[k] || [back];
  }
  // 読み取りの画面で、カメラが動かなかったとき
  function forError(e, retry) {
    var k = kind(), why = reason(e), app = k === 'line' ? 'LINE' : 'アプリ';
    if (k === 'line' || k === 'inapp') return { head: app + 'の中の画面では、|カメラが使えない|ことがあります。', steps: ['この画面を|閉じます。', '紙のQRを、|スマホのカメラで|もう一度写します。', '出てきた文字を押すと、|いつものブラウザで|開きます。'], more: [PAPER] };
    if (why === 'none') return { head: 'この画面では、|カメラが|使えません。', steps: ['この画面を|閉じます。', '紙のQRを、|スマホのカメラで|もう一度写します。'], more: [PAPER] };
    if (why === 'busy') return { head: 'ほかのアプリが、|カメラを使っている|かもしれません。', steps: ['ビデオ通話や|カメラのアプリを|閉じます。', '「' + retry + '」を|押します。', 'それでも駄目なら、|スマホの電源を|入れ直します。'], more: [PAPER] };
    var steps = route(k, ['この画面にもどって、|「' + retry + '」を|押します。', 'retry']);
    // iPhone の Safari は、開き直すともう一度聞かれることが多いので、まずそれを試す
    if (k === 'ios') steps = [['下の「' + retry + '」を|押して、|聞かれたら|「許可」を押します。', 'askIos'], '聞かれないときは、|次のようにします。'].concat(steps);
    return { head: 'カメラが「許可しない」に|なっています。', who: NAME[k], steps: steps, more: [PAPER, NOTE], retry: retry };
  }
  // 「わからない」の案内の答え（理由が分からないので、聞かれたときの押し方から）
  function forHelp() {
    var k = kind(), ask = k === 'android' ? 'askAndroid' : k === 'ios' || k === 'ios-chrome' ? 'askIos' : '';
    if (k === 'line' || k === 'inapp') return forError(null, '');
    return { who: NAME[k], steps: [['カメラを使ってよいか|聞かれたら、|「許可」を押します。', ask], '「許可しない」を|押してしまったら、|次のようにします。'].concat(route(k, ['画面を閉じて、|紙のQRを|もう一度写します。', 'qr'])), more: ['ほかのアプリが|カメラを使っていると、|使えません。|閉じてください。', PAPER, NOTE] };
  }
  // 手順に番号を付ける（説明の行には付けない）
  function steps(g) {
    var n = 0;
    return g.steps.map(function (s) { s = [].concat(s); return { t: s[0], p: s[1] || '', n: PLAIN.test(s[0]) ? 0 : ++n }; });
  }
  function canShow(g) { return steps(g).filter(function (s) { return s.p; }).length >= 2; }
  // 手順を番号つきで並べる。入りきらないときは「次へ」でめくる。図があれば「画面で見る」（open）を下に置く。
  function list(g, open) {
    var items = steps(g).map(function (s) { return h('div.step' + (s.n ? '' : '.plain'), null, h('b.num', { 'aria-hidden': 'true' }, s.n ? String(s.n) : ''), h('p', null, T(s.t))); })
      .concat((g.more || []).map(function (t) { return h('div.step.plain', null, h('b.num', { 'aria-hidden': 'true' }, ''), h('p', null, T(t))); }));
    return [g.who ? h('p.dev', null, T(g.who + 'の|直し方')) : null, KPUi.pager(items, 2), open && canShow(g) ? h('button.look', { type: 'button', onclick: open }, '画面で見る') : null];
  }

  // ---------- 画面で見る：1ページに、手順1つと画面の図 ----------
  function pictures(g) {
    var all = steps(g).filter(function (s) { return s.p; }), at = 0, now = h('div.now'), num = h('p', { 'aria-live': 'polite' }),
      prev = h('button', { type: 'button', onclick: function () { turn(-1); } }, '← 前へ'), next = h('button', { type: 'button', onclick: function () { turn(1); } }, '次へ →');
    function turn(d) { at = Math.max(0, Math.min(all.length - 1, at + d)); draw(); KPUi.fit(); }
    function draw() {
      var s = all[at]; num.textContent = (at + 1) + '／' + all.length; prev.disabled = !at; next.disabled = at === all.length - 1;
      now.replaceChildren(h('div.step', null, h('b.num', { 'aria-hidden': 'true' }, String(s.n)), h('p', null, T(s.t))), pic(s.p, g.retry), h('p.tip', null, T('※機種によって、|少し違います。')));
    }
    draw();
    return h('div.shots', null, now, h('div.turn', null, prev, num, next));
  }

  // ---------- 図：幅300・高さ200。押す所は、太い枠と「ここ」の札 ----------
  var HL = '#c4320a', MUTE = '#8a8a8a';
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function tx(x, y, s, o) { o = o || {}; return '<text x="' + x + '" y="' + y + '" font-size="' + (o.size || 15) + '" font-weight="' + (o.bold ? 700 : 500) + '" fill="' + (o.fill || '#222') + '"' + (o.anchor ? ' text-anchor="' + o.anchor + '"' : '') + '>' + esc(s) + '</text>'; }
  function box(x, y, w, hh, o) { o = o || {}; return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + hh + '" rx="' + (o.r === undefined ? 8 : o.r) + '" fill="' + (o.fill || '#fff') + '" stroke="' + (o.stroke || '#c8c8c8') + '" stroke-width="' + (o.sw || 1.5) + '"/>'; }
  function line(x1, y1, x2, y2) { return '<path d="M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2 + '" stroke="#d0d0d0" stroke-width="1.5"/>'; }
  // where：札の場所（ふつうは枠の左上。right は右上、left は枠の左）
  function aim(x, y, w, hh, label, where) {
    label = label || 'ここ'; var tw = label.length * 14 + 12, ax = where === 'left' ? x - tw - 4 : where === 'right' ? x + w - tw : x, ay = where === 'left' ? y + hh / 2 - 11 : y - 22;
    return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + hh + '" rx="8" fill="none" stroke="' + HL + '" stroke-width="4"/>' + box(ax, ay, tw, 22, { r: 5, fill: HL, stroke: HL, sw: 1 }) + tx(ax + 6, ay + 16, label, { size: 14, bold: 1, fill: '#fff' });
  }
  function frame() { return box(2, 2, 296, 196, { r: 14, fill: '#f3f3f3', stroke: '#9a9a9a', sw: 2 }); }
  function site() { var s = location.hostname || ''; return !s || s.length > 22 ? 'このページ' : s; }
  function rows(x, y, w, list, size) { return list.map(function (r, i) { return (i ? line(x, y + i * 36, x + w, y + i * 36) : '') + tx(x + 12, y + i * 36 + 23, r, { size: size || 15, fill: MUTE }); }).join(''); }
  function toggle(x, y, on, muted) { return '<rect x="' + x + '" y="' + y + '" width="42" height="24" rx="12" fill="' + (on ? (muted ? '#c4e8cf' : '#34c759') : muted ? '#dcdcdc' : '#b8b8b8') + '"/><circle cx="' + (on ? x + 30 : x + 12) + '" cy="' + (y + 12) + '" r="9.5" fill="#fff" stroke="#999" stroke-width="1"/>'; }
  function gear(x, y) { return '<g transform="translate(' + x + ' ' + y + ') scale(1.5)" fill="none" stroke="#fff" stroke-width="2"><path d="M9 3h6l1 4 4 1v8l-4 1-1 4H9l-1-4-4-1V8l4-1z"/><circle cx="12" cy="12" r="3"/></g>'; }
  function qr(x, y, s) { var u = s / 7, d = ''; [[0, 0], [4, 0], [0, 4]].forEach(function (c) { d += '<rect x="' + (x + c[0] * u) + '" y="' + (y + c[1] * u) + '" width="' + 3 * u + '" height="' + 3 * u + '" fill="none" stroke="#111" stroke-width="' + u * .7 + '"/>'; }); [[4, 4], [5, 6], [6, 4], [4, 6], [3, 5]].forEach(function (c) { d += '<rect x="' + (x + c[0] * u) + '" y="' + (y + c[1] * u) + '" width="' + u + '" height="' + u + '" fill="#111"/>'; }); return d; }
  var PIC = {
    // iPhone の、カメラを使ってよいかの確認
    askIos: function () { return frame() + box(45, 16, 210, 168, { r: 14, fill: '#fbfbfb', stroke: '#b5b5b5' }) + tx(150, 48, '“' + site() + '”が', { bold: 1, anchor: 'middle' }) + tx(150, 70, 'カメラへのアクセスを', { bold: 1, anchor: 'middle' }) + tx(150, 92, '求めています', { bold: 1, anchor: 'middle' }) + line(45, 130, 255, 130) + line(150, 130, 150, 184) + tx(97, 163, '許可しない', { size: 16, fill: '#1a5fd0', anchor: 'middle' }) + tx(203, 163, '許可', { size: 16, bold: 1, fill: '#1a5fd0', anchor: 'middle' }) + aim(155, 134, 96, 46, 'ここ', 'right'); },
    // Android の Chrome の、カメラを使ってよいかの確認（ボタンの言葉は Google の Chrome ヘルプのとおり）
    askAndroid: function () { return frame() + box(14, 12, 272, 176, { r: 14 }) + box(28, 28, 22, 16, { r: 3, fill: 'none', stroke: '#555', sw: 2 }) + '<circle cx="39" cy="36" r="4" fill="none" stroke="#555" stroke-width="2"/>' + tx(60, 42, site(), { bold: 1 }) + box(28, 80, 244, 32, { r: 16, fill: '#e8f0fe', stroke: '#e8f0fe' }) + tx(150, 101, 'サイトへのアクセス時は許可', { size: 14, bold: 1, fill: '#174ea6', anchor: 'middle' }) + aim(26, 78, 248, 36, 'ここ', 'right') + tx(150, 142, '今回のみ許可', { size: 14, fill: MUTE, anchor: 'middle' }) + tx(150, 176, '許可しない', { size: 14, fill: MUTE, anchor: 'middle' }); },
    // Safari のアドレスの欄（新しい iPhone は「≡」、古い iPhone は「ぁあ」）
    iosBar: function () { return frame() + box(24, 52, 252, 40, { r: 20 }) + '<path d="M40 64h18M40 72h18M40 80h18" stroke="#333" stroke-width="2.5"/>' + tx(160, 78, site(), { anchor: 'middle' }) + aim(32, 56, 34, 32) + box(24, 140, 252, 40, { r: 20 }) + tx(38, 166, 'ぁあ', { size: 16, bold: 1 }) + tx(160, 166, site(), { anchor: 'middle' }) + aim(30, 144, 46, 32, '古いiPhoneはここ'); },
    iosMenu: function () { return frame() + box(14, 10, 272, 180, { r: 12 }) + rows(14, 10, 272, ['プライバシーとセキュリティ', 'デスクトップ用ウェブサイトを表示', 'ツールバーを非表示', '', 'ウェブサイトの問題を報告']) + tx(26, 141, 'ウェブサイトの設定…', { bold: 1 }) + aim(18, 120, 264, 32, 'ここ', 'right'); },
    iosSite: function () { return frame() + tx(16, 22, site() + 'の設定', { size: 14, bold: 1 }) + box(12, 48, 276, 142, { r: 12 }) + tx(28, 74, 'カメラ', { bold: 1 }) + tx(272, 74, '拒否 ›', { fill: MUTE, anchor: 'end' }) + line(12, 88, 288, 88) + tx(28, 110, 'マイク', { fill: MUTE }) + line(12, 124, 288, 124) + tx(28, 146, '位置情報', { fill: MUTE }) + aim(16, 54, 268, 30, '①') + box(158, 94, 126, 96, { r: 10, stroke: '#9a9a9a' }) + tx(174, 116, '確認', { fill: MUTE }) + tx(174, 146, '拒否', { fill: MUTE }) + tx(268, 146, '✓', { fill: MUTE, anchor: 'end' }) + tx(174, 176, '許可', { bold: 1 }) + aim(162, 158, 118, 28, '②', 'left'); },
    // 世話人の画面の「もう一度試す」
    retry: function (label) { return frame() + tx(22, 38, 'カメラが使えません', { size: 18, bold: 1 }) + '<g fill="#d6d6d6"><rect x="22" y="52" width="220" height="8" rx="4"/><rect x="22" y="66" width="170" height="8" rx="4"/><rect x="22" y="80" width="200" height="8" rx="4"/></g>' + '<rect x="26" y="126" width="248" height="50" rx="12" fill="#0b4a8f"/>' + tx(150, 158, label || 'もう一度試す', { size: 20, bold: 1, fill: '#fff', anchor: 'middle' }) + aim(20, 120, 260, 62); },
    // 紙のQRを、スマホのカメラで写す
    qr: function () { return frame() + box(22, 36, 112, 140, { r: 4, stroke: '#999' }) + tx(78, 60, 'イベントの紙', { size: 13, fill: MUTE, anchor: 'middle' }) + qr(50, 80, 56) + '<path d="M146 106h26m-8-8l8 8-8 8" fill="none" stroke="#555" stroke-width="3"/>' + box(186, 14, 92, 172, { r: 14, fill: '#333', stroke: '#333' }) + box(193, 30, 78, 140, { r: 6, fill: '#666', stroke: '#666' }) + box(206, 72, 52, 52, { r: 3, fill: '#fff', stroke: '#fff' }) + qr(210, 76, 44); },
    // iPhone のホーム画面の「設定」
    home: function () { var d = frame(); [58, 128, 198].forEach(function (x) { d += box(x, 26, 44, 44, { r: 11, fill: '#d8d8d8', stroke: '#d8d8d8' }); if (x !== 128) d += box(x, 108, 44, 44, { r: 11, fill: '#d8d8d8', stroke: '#d8d8d8' }); }); return d + box(128, 108, 44, 44, { r: 11, fill: '#8e8e93', stroke: '#8e8e93' }) + gear(132, 112) + tx(150, 172, '設定', { size: 14, bold: 1, anchor: 'middle' }) + aim(118, 100, 64, 82); },
    // 「設定」→「アプリ」→「Chrome」
    apps: function () { return frame() + box(12, 14, 132, 172, { r: 10 }) + tx(22, 38, '設定', { bold: 1 }) + line(12, 50, 144, 50) + tx(24, 72, '一般', { fill: MUTE }) + line(12, 86, 144, 86) + tx(24, 108, 'サウンド', { fill: MUTE }) + line(12, 122, 144, 122) + tx(24, 144, 'アプリ', { bold: 1 }) + aim(16, 125, 124, 28, '①', 'right') + box(156, 14, 132, 172, { r: 10 }) + tx(166, 38, '＜ アプリ', { bold: 1 }) + line(156, 50, 288, 50) + tx(168, 72, 'カメラ', { fill: MUTE }) + line(156, 86, 288, 86) + tx(168, 108, 'Chrome', { bold: 1 }) + aim(160, 89, 124, 28, '②', 'right') + line(156, 122, 288, 122) + tx(168, 144, 'カレンダー', { fill: MUTE }); },
    // 「設定」→「Chrome」の「カメラ」
    chromeCam: function () { return frame() + tx(16, 30, '＜ Chrome', { bold: 1 }) + box(12, 42, 276, 146, { r: 12 }) + tx(28, 70, '位置情報', { fill: MUTE }) + line(12, 84, 288, 84) + tx(28, 108, 'カメラ', { bold: 1 }) + toggle(232, 90, false) + aim(16, 88, 268, 32, 'ここ', 'right') + line(12, 124, 288, 124) + tx(28, 146, 'マイク', { fill: MUTE }) + toggle(232, 130, true, true) + line(12, 160, 288, 160); },
    // Android の Chrome の上の帯（右上の「︙」）
    aBar: function () { return frame() + box(10, 44, 280, 48, { r: 10 }) + '<path d="M22 70l9-8 9 8v9H22z" fill="none" stroke="#555" stroke-width="2"/>' + box(50, 52, 168, 32, { r: 16, fill: '#efefef', stroke: '#efefef' }) + tx(62, 73, site(), { size: 13 }) + box(228, 56, 24, 24, { r: 5, fill: 'none', stroke: '#555', sw: 2 }) + tx(240, 73, '1', { size: 13, bold: 1, anchor: 'middle' }) + '<g fill="#222"><circle cx="272" cy="59" r="2.8"/><circle cx="272" cy="68" r="2.8"/><circle cx="272" cy="77" r="2.8"/></g>' + aim(260, 50, 24, 36, 'ここ', 'right') + '<g fill="#dcdcdc"><rect x="20" y="112" width="260" height="12" rx="6"/><rect x="20" y="134" width="200" height="12" rx="6"/><rect x="20" y="156" width="230" height="12" rx="6"/></g>'; },
    aMenu: function () { return frame() + '<g fill="#dcdcdc"><rect x="16" y="40" width="80" height="10" rx="5"/><rect x="16" y="60" width="60" height="10" rx="5"/><rect x="16" y="80" width="70" height="10" rx="5"/></g>' + box(104, 8, 186, 184, { r: 10, stroke: '#aaa' }) + rows(104, 12, 186, ['新しいタブ', '履歴', '閲覧履歴データを削除', '', 'ダウンロード']) + tx(116, 143, 'サイトの設定', { bold: 1 }) + aim(108, 122, 178, 32, 'ここ', 'left'); },
    aSite: function () { return frame() + box(12, 12, 276, 178, { r: 12 }) + tx(26, 40, site(), { bold: 1 }) + tx(26, 64, 'この接続は保護されています', { size: 13, fill: MUTE }) + line(12, 80, 288, 80) + tx(26, 104, 'Cookie とサイトデータ', { fill: MUTE }) + line(12, 118, 288, 118) + tx(26, 142, '権限', { bold: 1 }) + aim(16, 121, 268, 32, 'ここ', 'right') + line(12, 156, 288, 156); },
    aPerm: function () { return frame() + tx(16, 32, '← 権限', { bold: 1 }) + box(12, 44, 276, 144, { r: 12 }) + tx(28, 72, 'カメラ', { bold: 1 }) + line(226, 50, 226, 84) + toggle(236, 55, false) + aim(231, 50, 52, 34, 'ここ', 'right') + line(12, 90, 288, 90) + tx(28, 116, 'マイク', { fill: MUTE }) + toggle(236, 100, true, true) + line(12, 134, 288, 134) + tx(28, 160, '位置情報', { fill: MUTE }) + toggle(236, 144, true, true); }
  };
  var SAY = { askIos: 'カメラを使ってよいかの確認。「許可」を押す', askAndroid: 'カメラを使ってよいかの確認。「サイトへのアクセス時は許可」を押す', iosBar: 'Safari のアドレスの欄。左の「≡」か「ぁあ」を押す', iosMenu: '出てきた一覧の「ウェブサイトの設定」を押す', iosSite: '「カメラ」を押して「許可」を選ぶ', retry: '「もう一度試す」を押す', qr: '紙のQRを、スマホのカメラで写す', home: 'ホーム画面の「設定」を押す', apps: '「アプリ」を押し、「Chrome」を押す', chromeCam: '「カメラ」のスイッチを押す', aBar: '右上の「︙」を押す', aMenu: '「サイトの設定」を押す', aSite: '「権限」を押す', aPerm: '「カメラ」のスイッチを押す' };
  function pic(name, retry) { return KPUi.svg('class="shot" viewBox="0 0 300 200">' + PIC[name](retry), '図：' + SAY[name]); }

  return { kind: kind, reason: reason, forError: forError, forHelp: forHelp, list: list, canShow: canShow, pictures: pictures };
})();
