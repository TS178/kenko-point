// 「画面で見る」の図。幅300・高さ200の中に、スマホの画面を文字と四角だけで描く（画像ファイルは使わない）。
// 押す所は、太い枠と「ここ」などの札。図は KPShots.add で足す（カメラの直し方の図は js/camguide.js、「わからない」の答えの図はこのファイル）。
var KPShots = (function () {
  'use strict';
  var h = KPUi.h, T = KPUi.T, PIC = {}, SAY = {}, VARY = {};
  var HL = '#c4320a', MUTE = '#8a8a8a', BLUE = '#0b4a8f', ORANGE = '#ffa336', PRIZE = '#8a1550';

  // ---------- 描く道具 ----------
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function tx(x, y, s, o) { o = o || {}; return '<text x="' + x + '" y="' + y + '" font-size="' + (o.size || 15) + '" font-weight="' + (o.bold ? 700 : 500) + '" fill="' + (o.fill || '#222') + '"' + (o.anchor ? ' text-anchor="' + o.anchor + '"' : '') + '>' + esc(s) + '</text>'; }
  function box(x, y, w, hh, o) { o = o || {}; return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + hh + '" rx="' + (o.r === undefined ? 8 : o.r) + '" fill="' + (o.fill || '#fff') + '" stroke="' + (o.stroke || '#c8c8c8') + '" stroke-width="' + (o.sw || 1.5) + '"/>'; }
  function line(x1, y1, x2, y2) { return '<path d="M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2 + '" stroke="#d0d0d0" stroke-width="1.5"/>'; }
  // where：札の場所（ふつうは枠の左上。right は右上、left は枠の左、below は枠の右下の外）
  function aim(x, y, w, hh, label, where) {
    label = label || 'ここ'; var tw = label.length * 14 + 12, ax = where === 'left' ? x - tw - 4 : where === 'right' || where === 'below' ? x + w - tw : x, ay = where === 'left' ? y + hh / 2 - 11 : where === 'below' ? y + hh + 2 : y - 22;
    return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + hh + '" rx="8" fill="none" stroke="' + HL + '" stroke-width="4"/>' + box(ax, ay, tw, 22, { r: 5, fill: HL, stroke: HL, sw: 1 }) + tx(ax + 6, ay + 16, label, { size: 14, bold: 1, fill: '#fff' });
  }
  function frame() { return box(2, 2, 296, 196, { r: 14, fill: '#f3f3f3', stroke: '#9a9a9a', sw: 2 }); }
  function site() { var s = location.hostname || ''; return !s || s.length > 22 ? 'このページ' : s; }
  function rows(x, y, w, list, size) { return list.map(function (r, i) { return (i ? line(x, y + i * 36, x + w, y + i * 36) : '') + tx(x + 12, y + i * 36 + 23, r, { size: size || 15, fill: MUTE }); }).join(''); }
  function toggle(x, y, on, muted) { return '<rect x="' + x + '" y="' + y + '" width="42" height="24" rx="12" fill="' + (on ? (muted ? '#c4e8cf' : '#34c759') : muted ? '#dcdcdc' : '#b8b8b8') + '"/><circle cx="' + (on ? x + 30 : x + 12) + '" cy="' + (y + 12) + '" r="9.5" fill="#fff" stroke="#999" stroke-width="1"/>'; }
  function gear(x, y) { return '<g transform="translate(' + x + ' ' + y + ') scale(1.5)" fill="none" stroke="#fff" stroke-width="2"><path d="M9 3h6l1 4 4 1v8l-4 1-1 4H9l-1-4-4-1V8l4-1z"/><circle cx="12" cy="12" r="3"/></g>'; }
  function qr(x, y, s) { var u = s / 7, d = ''; [[0, 0], [4, 0], [0, 4]].forEach(function (c) { d += '<rect x="' + (x + c[0] * u) + '" y="' + (y + c[1] * u) + '" width="' + 3 * u + '" height="' + 3 * u + '" fill="none" stroke="#111" stroke-width="' + u * .7 + '"/>'; }); [[4, 4], [5, 6], [6, 4], [4, 6], [3, 5]].forEach(function (c) { d += '<rect x="' + (x + c[0] * u) + '" y="' + (y + c[1] * u) + '" width="' + u + '" height="' + u + '" fill="#111"/>'; }); return d; }
  // この事業の画面のボタン（on：青く塗ったボタン）
  function btn(x, y, w, hh, label, o) { o = o || {}; var s = o.size || 15; return box(x, y, w, hh, { r: 8, fill: o.on ? BLUE : '#fff', stroke: BLUE, sw: 2.5 }) + tx(x + w / 2, y + hh / 2 + s * .36, label, { size: s, bold: 1, fill: o.on ? '#fff' : BLUE, anchor: 'middle' }); }
  // 世話人の画面の上の帯（参加者は青、世話人はオレンジ）
  function band(c, title) { return box(10, 10, 280, 30, { r: 6, fill: c, stroke: c }) + tx(150, 31, title, { size: 15, bold: 1, fill: c === BLUE ? '#fff' : '#111', anchor: 'middle' }); }
  // 景品を渡すときの帯（えんじ色。ポイントと景品の名前）
  function xband() { return box(10, 10, 280, 36, { r: 6, fill: PRIZE, stroke: PRIZE }) + tx(150, 26, '景品　10ポイント', { size: 13, bold: 1, fill: '#fff', anchor: 'middle' }) + tx(150, 41, 'タオル', { size: 13, bold: 1, fill: '#fff', anchor: 'middle' }); }
  // 世話人のスマホの「交換しました」（mark：押す所に枠を付ける）
  function traded(mark) {
    return frame() + xband() + box(14, 54, 272, 100, { r: 10, fill: '#e4f5e6', stroke: '#0b5a1e', sw: 3 }) + '<circle cx="44" cy="84" r="15" fill="none" stroke="#0b5a1e" stroke-width="7"/>' + tx(72, 82, '0123-4', { size: 22, bold: 1 }) + tx(72, 102, '交換しました', { size: 15, bold: 1 })
      + line(24, 114, 276, 114) + tx(28, 132, '景品を渡してください', { size: 13, bold: 1 }) + tx(28, 148, 'のこり 32ポイント', { size: 13, bold: 1 }) + (mark ? aim(10, 50, 280, 108, 'ここ', 'below') : btn(14, 162, 272, 28, '次の人を読み取る', { on: 1, size: 13 }));
  }
  function arrow(x, y) { return '<path d="M' + x + ' ' + y + 'h24m-8-8l8 8-8 8" fill="none" stroke="#555" stroke-width="3"/>'; }
  // 右に、QRを写しているスマホ
  function phoneQr() { return box(186, 14, 92, 172, { r: 14, fill: '#333', stroke: '#333' }) + box(193, 30, 78, 140, { r: 6, fill: '#666', stroke: '#666' }) + box(206, 72, 52, 52, { r: 3, fill: '#fff', stroke: '#fff' }) + qr(210, 76, 44); }
  // カメラの白い枠（白い線のふちを黒くして、白いものの上でも見えるようにする）
  function camFrame(x, y, s) { return box(x, y, s, s, { r: 10, fill: 'none', stroke: '#111', sw: 7 }) + box(x, y, s, s, { r: 10, fill: 'none', stroke: '#fff', sw: 4 }); }
  // カードの表（幅130・高さ78）
  function cardF(x, y) { return box(x, y, 130, 78, { r: 6, stroke: '#999' }) + qr(x + 8, y + 16, 46) + tx(x + 62, y + 24, '会員番号', { size: 10, fill: MUTE }) + tx(x + 62, y + 46, '0123-4', { size: 17, bold: 1 }) + tx(x + 62, y + 64, 'お名前', { size: 10, fill: MUTE }) + line(x + 62, y + 70, x + 122, y + 70); }

  // ---------- 図を足す・出す ----------
  // vary：スマホの機種で見た目が変わる図（「※機種によって、少し違います。」を添える）
  function add(pics, says, vary) { Object.keys(pics).forEach(function (k) { PIC[k] = pics[k]; SAY[k] = says[k] || ''; if (vary) VARY[k] = true; }); }
  function has(name) { return !!PIC[name]; }
  function pic(name, arg) { return KPUi.svg('class="shot" viewBox="0 0 300 200">' + PIC[name](arg), '図：' + SAY[name]); }
  // 1ページに、手順1つと画面の図。all は { t：文, p：図の名前, n：手順の番号 } の並び。arg は図に渡すもの（ボタンの名前など）
  function pictures(all, arg) {
    var at = 0, now = h('div.now'), num = h('p', { 'aria-live': 'polite' }),
      prev = h('button', { type: 'button', onclick: function () { turn(-1); } }, '← 前へ'), next = h('button', { type: 'button', onclick: function () { turn(1); } }, '次へ →');
    function turn(d) { at = Math.max(0, Math.min(all.length - 1, at + d)); draw(); KPUi.fit(); }
    function draw() {
      var s = all[at]; num.textContent = (at + 1) + '／' + all.length; prev.disabled = !at; next.disabled = at === all.length - 1;
      now.replaceChildren.apply(now, [h('div.step', null, h('b.num', { 'aria-hidden': 'true' }, s.n ? String(s.n) : ''), h('p', null, T(s.t))), pic(s.p, arg), VARY[s.p] && h('p.tip', null, T('※機種によって、|少し違います。'))].filter(Boolean));
    }
    draw();
    return h('div.shots', null, now, all.length > 1 ? h('div.turn', null, prev, num, next) : null);
  }

  // ---------- 「わからない」の答えの図（この事業の画面とカード。数字や名前は見本） ----------
  // 世話人の画面の、読んだ直後（which：押す所 next・undo・finish）
  function after(which) {
    return frame() + band(BLUE, '参加者　1ポイント') + box(14, 46, 272, 40, { r: 8, fill: '#e4f5e6', stroke: '#0b5a1e', sw: 2.5 }) + '<circle cx="38" cy="66" r="10" fill="none" stroke="#0b5a1e" stroke-width="5"/>' + tx(58, 72, '0001-3　付きました', { size: 15, bold: 1 })
      + btn(14, 94, 272, 30, '次の人を読み取る', { on: 1, size: 16 }) + btn(14, 148, 132, 40, '読み取りを終わる', { size: 12 }) + btn(154, 148, 132, 40, '今の人を取り消す', { size: 12 })
      + (which === 'next' ? aim(10, 90, 280, 38, 'ここ', 'right') : which === 'undo' ? aim(150, 144, 140, 48, 'ここ', 'right') : aim(10, 144, 140, 48));
  }
  // 会員の最初の画面（which：押す所 prize・log、pts はポイントの数）
  function home(which) {
    var log = which === 'log';
    return frame() + tx(150, 30, '会員番号 0123-4', { size: 13, fill: MUTE, anchor: 'middle' }) + tx(120, 74, '42', { size: 42, bold: 1, anchor: 'middle' }) + tx(148, 74, 'ポイント', { size: 16, bold: 1 })
      + btn(24, log ? 82 : 92, 252, log ? 36 : 40, '景品を見る', { on: 1, size: 17 }) + btn(24, log ? 146 : 142, 252, 40, 'これまでの記録を見る', { size: 16 })
      + (log ? aim(20, 142, 260, 48, 'ここ', 'right') : which === 'pts' ? aim(70, 36, 160, 48, 'ここ', 'left') : aim(20, 88, 260, 48, 'ここ', 'right'));
  }
  add({
    // 会員：スマホのカメラで、カードの表のQRを写す
    mQr: function () { return frame() + cardF(12, 60) + arrow(150, 99) + phoneQr(); },
    // 会員：カメラの画面に出た文字（このページの住所）を押す
    mLink: function () { return frame() + box(10, 10, 280, 180, { r: 12, fill: '#4a4a4a', stroke: '#4a4a4a' }) + box(112, 24, 76, 76, { r: 4, fill: '#fff', stroke: '#fff' }) + qr(117, 29, 66) + box(36, 126, 228, 40, { r: 20, fill: '#fff', stroke: '#fff' }) + tx(150, 152, site(), { size: 15, bold: 1, anchor: 'middle' }) + aim(32, 122, 236, 48, 'ここ', 'right'); }
  }, { mQr: 'スマホのカメラで、カードの表のQRを写す', mLink: 'カメラの画面に出た文字を押す' }, true);
  add({
    mHome: function () { return home('prize'); },
    mHomeLog: function () { return home('log'); },
    mKeep: function () { return home('pts'); },
    mPrizes: function () {
      function prize(y, name, pt, can) { return box(14, y, 272, 64, { r: 10, stroke: '#777', sw: 2 }) + box(24, y + 8, 56, 48, { r: 4, fill: '#cfe6f5', stroke: '#cfe6f5' }) + box(36, y + 20, 32, 24, { r: 2, fill: '#2b79b9', stroke: '#2b79b9' }) + tx(92, y + 24, name, { size: 16, bold: 1 }) + tx(92, y + 42, pt, { size: 13, bold: 1 }) + tx(92, y + 58, can ? '交換できます' : 'あと8ポイント', { size: 13, bold: 1, fill: can ? '#0b5a1e' : MUTE }); }
      return frame() + tx(16, 26, '景品　今 42ポイントあります', { size: 14, bold: 1 }) + prize(38, 'タオル', '10ポイント', true) + prize(108, 'お米', '50ポイント', false) + aim(88, 90, 108, 18, 'ここ', 'right') + aim(88, 160, 108, 18) + tx(150, 194, '世話人か窓口で、カードを見せて受け取れます', { size: 11, fill: MUTE, anchor: 'middle' });
    },
    // 会場の世話人か役場の窓口で、カードを見せて写してもらう
    mHand: function () {
      return frame() + tx(77, 48, 'カードを見せる', { size: 14, bold: 1, anchor: 'middle' }) + cardF(12, 60) + arrow(150, 99) + box(186, 14, 92, 172, { r: 14, fill: '#333', stroke: '#333' }) + box(193, 30, 78, 140, { r: 6, fill: '#fff', stroke: '#fff' })
        + box(193, 30, 78, 22, { r: 4, fill: PRIZE, stroke: PRIZE }) + tx(232, 46, '景品', { size: 12, bold: 1, fill: '#fff', anchor: 'middle' }) + box(199, 60, 66, 66, { r: 4, fill: '#111', stroke: '#111' }) + camFrame(205, 66, 54)
        + tx(232, 146, '世話人・', { size: 11, bold: 1, anchor: 'middle' }) + tx(232, 160, '窓口のスマホ', { size: 11, bold: 1, anchor: 'middle' }) + tx(77, 166, '写してもらうと、', { size: 12, fill: MUTE, anchor: 'middle' }) + tx(77, 182, 'ポイントが減ります', { size: 12, fill: MUTE, anchor: 'middle' });
    },
    mTraded: function () { return traded(false); },
    mLog: function () { return frame() + tx(16, 30, 'これまでの記録', { size: 16, bold: 1 }) + line(12, 42, 288, 42) + tx(16, 64, '12月23日（水）', { size: 13 }) + tx(284, 68, '−10', { size: 22, bold: 1, anchor: 'end' }) + tx(16, 86, 'タオルと交換', { size: 13 }) + tx(16, 108, '受付番号 K00013', { size: 14, bold: 1 }) + line(12, 120, 288, 120) + tx(16, 142, '12月19日（土）', { size: 13, fill: MUTE }) + tx(284, 146, '＋1', { size: 22, bold: 1, fill: MUTE, anchor: 'end' }) + tx(16, 164, 'いきいき百歳体操', { size: 13, fill: MUTE }) + aim(10, 92, 160, 24, 'ここ', 'right'); },
    mLogPt: function () { return frame() + tx(16, 30, 'これまでの記録', { size: 16, bold: 1 }) + line(12, 42, 288, 42) + tx(16, 66, '12月19日（土）', { size: 13 }) + tx(284, 72, '＋1', { size: 24, bold: 1, anchor: 'end' }) + tx(16, 88, 'いきいき百歳体操', { size: 13 })
      + line(12, 104, 288, 104) + tx(16, 128, '12月12日（土）', { size: 13, fill: MUTE }) + tx(284, 134, '＋3', { size: 22, bold: 1, fill: MUTE, anchor: 'end' }) + tx(16, 150, 'いきいき百歳体操（世話人）', { size: 13, fill: MUTE }) + aim(8, 48, 284, 50, 'ここ', 'right'); },
    // なくしたカードの代わりに、新しいカード
    mNewCard: function () {
      var card = function (x, y) { return '<g transform="translate(' + x + ' ' + y + ') scale(.9)">' + cardF(0, 0) + '</g>'; };
      return frame() + '<g opacity=".4">' + card(10, 40) + '</g>' + '<path d="M22 48l94 56M116 48l-94 56" stroke="#8f0014" stroke-width="6" stroke-linecap="round"/>' + tx(68, 132, 'なくしたカード', { size: 13, fill: MUTE, anchor: 'middle' })
        + arrow(140, 75) + card(172, 40) + tx(230, 132, '新しいカード', { size: 14, bold: 1, anchor: 'middle' }) + tx(150, 176, 'お電話で、作ります', { size: 15, bold: 1, anchor: 'middle' });
    },
    // 世話人
    sFrame: function () { return frame() + band(BLUE, '参加者　1ポイント') + box(10, 46, 280, 120, { r: 8, fill: '#111', stroke: '#111' }) + box(118, 80, 64, 46, { r: 4, fill: '#fff', stroke: '#fff' }) + qr(122, 84, 38) + camFrame(100, 56, 100) + tx(150, 188, '白い枠にQRを入れてください', { size: 14, bold: 1, anchor: 'middle' }) + aim(96, 52, 108, 108, 'ここ', 'left'); },
    sOk: function () { return frame() + band(BLUE, '参加者　1ポイント') + box(14, 52, 272, 84, { r: 10, fill: '#e4f5e6', stroke: '#0b5a1e', sw: 3 }) + '<circle cx="56" cy="94" r="22" fill="none" stroke="#0b5a1e" stroke-width="9"/>' + tx(94, 88, '0001-3', { size: 26, bold: 1 }) + tx(94, 118, '付きました', { size: 17, bold: 1 }) + tx(150, 176, '今 1人', { size: 18, bold: 1, anchor: 'middle' }) + aim(10, 48, 280, 92, 'ここ', 'below'); },
    sNext: function () { return after('next'); },
    sUndo: function () { return after('undo'); },
    sFinish: function () { return after('finish'); },
    sDone: function () { return frame() + band(BLUE, '参加者　1ポイント') + box(14, 52, 272, 104, { r: 10, fill: '#e8f0fb', stroke: BLUE, sw: 3 }) + box(30, 64, 46, 46, { r: 8, fill: BLUE, stroke: BLUE }) + tx(53, 96, '済', { size: 26, bold: 1, fill: '#fff', anchor: 'middle' }) + tx(90, 86, '0001-3', { size: 26, bold: 1 }) + tx(90, 108, 'もう付いています', { size: 15, bold: 1 }) + line(24, 122, 276, 122) + tx(28, 146, 'このままで大丈夫です', { size: 15, bold: 1 }) + aim(10, 48, 280, 112, 'ここ', 'below'); },
    sNg: function () { return frame() + band(BLUE, '参加者　1ポイント') + box(14, 52, 272, 116, { r: 10, fill: '#ffe3e3', stroke: '#8f0014', sw: 3 }) + tx(52, 104, '×', { size: 44, bold: 1, fill: '#8f0014', anchor: 'middle' }) + tx(90, 86, '0132-1', { size: 26, bold: 1 }) + tx(90, 108, '使えないカードです', { size: 15, bold: 1 }) + line(24, 122, 276, 122) + tx(28, 144, '紙に番号とお名前を書けば、', { size: 14, bold: 1 }) + tx(28, 162, '後で付けられます', { size: 14, bold: 1 }) + aim(10, 48, 280, 124, 'ここ', 'below'); },
    sPaperS: function () { return frame() + box(22, 26, 112, 156, { r: 4, stroke: '#999' }) + box(22, 26, 112, 32, { r: 4, fill: ORANGE, stroke: ORANGE }) + tx(78, 48, '世話人用', { size: 15, bold: 1, anchor: 'middle' }) + qr(50, 84, 56) + tx(78, 168, 'イベントの紙', { size: 12, fill: MUTE, anchor: 'middle' }) + arrow(146, 104) + phoneQr(); },
    sOrange: function () { return frame() + box(10, 10, 280, 40, { r: 6, fill: ORANGE, stroke: ORANGE }) + tx(150, 37, '世話人　3ポイント', { size: 17, bold: 1, fill: '#111', anchor: 'middle' }) + box(10, 58, 280, 100, { r: 8, fill: '#111', stroke: '#111' }) + camFrame(112, 66, 76) + tx(150, 184, '世話人のカードを写してください', { size: 14, bold: 1, anchor: 'middle' }) + aim(6, 6, 288, 48, 'ここ', 'below'); },
    sPaper: function () { return frame() + box(50, 14, 200, 172, { r: 4, stroke: '#999' }) + tx(64, 40, '会員番号・お名前', { size: 12, fill: MUTE }) + line(60, 50, 240, 50) + tx(64, 76, '0123-4　健康 花子', { size: 16, bold: 1 }) + line(60, 88, 240, 88) + tx(64, 114, '0207-9　体操 太郎', { size: 16, bold: 1 }) + line(60, 126, 240, 126) + line(60, 164, 240, 164); },
    sFar: function () {
      return frame() + box(14, 22, 128, 128, { r: 8, fill: '#111', stroke: '#111' }) + box(20, 28, 116, 116, { r: 2, fill: '#fff', stroke: '#fff' }) + qr(26, 34, 104) + camFrame(34, 42, 88) + tx(78, 178, '× 近すぎる', { size: 16, bold: 1, fill: '#8f0014', anchor: 'middle' })
        + box(158, 22, 128, 128, { r: 8, fill: '#111', stroke: '#111' }) + box(196, 60, 52, 52, { r: 3, fill: '#fff', stroke: '#fff' }) + qr(200, 64, 44) + camFrame(178, 42, 88) + tx(222, 178, '◯ ちょうどよい', { size: 16, bold: 1, fill: '#0b5a1e', anchor: 'middle' });
    },
    // 景品を渡す
    sPrizeQr: function () { return frame() + box(22, 26, 112, 156, { r: 4, stroke: '#999' }) + box(22, 26, 112, 32, { r: 4, fill: PRIZE, stroke: PRIZE }) + tx(78, 48, '景品の交換', { size: 14, bold: 1, fill: '#fff', anchor: 'middle' }) + tx(78, 78, 'タオル', { size: 15, bold: 1, anchor: 'middle' }) + qr(50, 90, 56) + tx(78, 170, '景品の紙', { size: 12, fill: MUTE, anchor: 'middle' }) + arrow(146, 104) + phoneQr(); },
    sPrizeBand: function () { return frame() + xband() + tx(150, 80, 'カードを写すと、', { size: 15, bold: 1, anchor: 'middle' }) + tx(150, 102, 'すぐにポイントが減ります', { size: 15, bold: 1, anchor: 'middle' }) + btn(24, 140, 252, 44, '始める', { on: 1, size: 18 }) + aim(20, 136, 260, 52, 'ここ', 'right'); },
    sTraded: function () { return traded(true); },
    sShort: function () { return frame() + xband() + box(14, 54, 272, 104, { r: 10, fill: '#ffe3e3', stroke: '#8f0014', sw: 3 }) + tx(44, 98, '×', { size: 40, bold: 1, fill: '#8f0014', anchor: 'middle' }) + tx(72, 82, '0123-4', { size: 22, bold: 1 }) + tx(72, 102, 'ポイントが足りません', { size: 15, bold: 1 }) + line(24, 114, 276, 114) + tx(28, 132, '今 8ポイントです。あと2ポイントです。', { size: 13, bold: 1 }) + tx(28, 148, '景品は渡さないでください', { size: 13, bold: 1 }) + aim(10, 50, 280, 112, 'ここ', 'below'); },
    sSent: function () { return frame() + tx(18, 38, 'お疲れさまでした', { size: 18, bold: 1 }) + tx(18, 82, '全部送りました。', { size: 17, bold: 1 }) + tx(18, 106, '画面を閉じてかまいません。', { size: 17, bold: 1 }) + aim(10, 60, 280, 56, 'これが出たら', 'below') + tx(150, 172, '参加者 5人　世話人 1人', { size: 15, fill: MUTE, anchor: 'middle' }); }
  }, {
    mHome: '「景品を見る」を押す', mPrizes: '交換できる景品と、あと何ポイントか', mHand: '世話人か窓口で、カードを写してもらう', mTraded: '世話人のスマホに「交換しました」が出る', mLog: '「これまでの記録」の受付番号',
    mHomeLog: '「これまでの記録を見る」を押す', mLogPt: '付いたポイントは「＋1」などと出る', mNewCard: 'なくしたカードの代わりに、新しいカード', mKeep: '新しいカードでも、同じポイントが出る',
    sPrizeQr: '景品の紙のQRを写す', sPrizeBand: '帯に景品の名前が出たら「始める」を押す', sTraded: '「交換しました」が出たら景品を渡す', sShort: '「×」のときは景品を渡さない',
    sFrame: 'カードのQRを白い枠に入れる', sOk: '番号と結果が出る', sNext: '「次の人を読み取る」を押す', sUndo: '「今の人を取り消す」を押す', sFinish: '「読み取りを終わる」を押す', sDone: '「済」は、もう付いている人', sNg: '「×」は、ポイントが付いていない人',
    sPaperS: 'オレンジの「世話人用」の紙のQRを写す', sOrange: '画面の上がオレンジになる', sPaper: '紙に会員番号とお名前を書く', sFar: 'カードは、白い枠に入るくらい離す', sSent: '「全部送りました」が出たら終わり'
  });

  return { HL: HL, MUTE: MUTE, BLUE: BLUE, ORANGE: ORANGE, esc: esc, tx: tx, box: box, line: line, aim: aim, frame: frame, site: site, rows: rows, toggle: toggle, gear: gear, qr: qr, add: add, has: has, pic: pic, pictures: pictures };
})();
