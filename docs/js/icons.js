// 健康ポイントのアイコン（自作の線画。24×24 のます目）。shared/icons.js が元。写し先は直さない。
// 管理ツール・スプレッドシートの窓・メニューのシートの絵が、同じ形を使う。
var KPIcons = (function () {
  'use strict';
  var DOT = ' stroke-width="2.7"';
  // 歯車は、歯の角を計算で作る（8枚の歯）
  function gear() {
    var pts = [];
    for (var i = 0; i < 8; i++) {
      var a = i * 45;
      [[7.1, a - 18], [9.6, a - 9.5], [9.6, a + 9.5], [7.1, a + 18]].forEach(function (p) {
        var r = p[1] * Math.PI / 180;
        pts.push((12 + p[0] * Math.sin(r)).toFixed(2) + ' ' + (12 - p[0] * Math.cos(r)).toFixed(2));
      });
    }
    return '<path d="M' + pts.join('L') + 'Z"/><circle cx="12" cy="12" r="3.1"/>';
  }
  var P = {
    home: '<path d="M3.5 11.2 12 4l8.5 7.2"/><path d="M5.8 9.6V20h12.4V9.6"/><path d="M10 20v-5.2h4V20"/>',
    members: '<circle cx="9" cy="8.2" r="3.2"/><path d="M3.3 19.6c.3-3.3 2.7-5.4 5.7-5.4s5.4 2.1 5.7 5.4"/><circle cx="16.8" cy="8.9" r="2.5"/><path d="M16 13.9c2.9-.4 5 1.6 5.2 4.6"/>',
    card: '<rect x="2.5" y="5" width="19" height="14" rx="2.2"/><rect x="5.4" y="8.3" width="5.2" height="5.2" rx=".7"/><path d="M13.6 9.4h5M13.6 12.4h3.6M5.4 16.2h13.2"/>',
    qr: '<rect x="3.5" y="3.5" width="6.8" height="6.8" rx="1.2"/><rect x="13.7" y="3.5" width="6.8" height="6.8" rx="1.2"/><rect x="3.5" y="13.7" width="6.8" height="6.8" rx="1.2"/><path d="M6.9 6.9h.01M17.1 6.9h.01M6.9 17.1h.01M14.3 14.3h.01M17.4 17.4h.01M20 20h.01M20 14.3h.01M14.3 20h.01"' + DOT + '/>',
    events: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.2"/><path d="M3.5 9.6h17M8 3v4M16 3v4"/><path d="M7.8 13.3h.01M12 13.3h.01M16.2 13.3h.01M7.8 16.9h.01M12 16.9h.01"' + DOT + '/>',
    import: '<path d="M12 3.2v10.3M7.9 9.6 12 13.7l4.1-4.1"/><path d="M3.5 13.8h4.1l1.7 2.7h5.4l1.7-2.7h4.1v4.6a2 2 0 0 1-2 2H5.5a2 2 0 0 1-2-2z"/>',
    csv: '<path d="M13.8 3H6.6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10.8a2 2 0 0 0 2-2V8.6z"/><path d="M13.8 3v5.6h5.6"/><path d="M12 11v6.6M9 14.8l3 3 3-3"/>',
    ship: '<path d="M2.8 6.2h10.7v9.6H2.8z"/><path d="M13.5 9.2h4.1l3 3.5v3.1h-7.1"/><circle cx="7" cy="17.6" r="1.9"/><circle cx="17.2" cy="17.6" r="1.9"/>',
    stock: '<rect x="3" y="13" width="8" height="7.5" rx="1.1"/><rect x="13" y="13" width="8" height="7.5" rx="1.1"/><rect x="8" y="4" width="8" height="7.5" rx="1.1"/><path d="M7 13v2.2M17 13v2.2M12 4v2.2"/>',
    stats: '<path d="M3.5 20.5h17"/><rect x="5" y="12" width="3.3" height="6.5" rx=".9"/><rect x="10.35" y="6.5" width="3.3" height="12" rx=".9"/><rect x="15.7" y="9.3" width="3.3" height="9.2" rx=".9"/>',
    checks: '<path d="M10.3 4.6a2 2 0 0 1 3.4 0l7.6 13.2a2 2 0 0 1-1.7 3H4.4a2 2 0 0 1-1.7-3z"/><path d="M12 9.4v4.8"/><path d="M12 17.4h.01"' + DOT + '/>',
    gear: gear(),
    points: '<circle cx="12" cy="12" r="8.8"/><path d="M9.7 16.8V7.3h3.3a2.85 2.85 0 0 1 0 5.7H9.7"/>',
    prize: '<rect x="3.5" y="8.6" width="17" height="4" rx="1"/><path d="M5 12.6v7a1.2 1.2 0 0 0 1.2 1.2h11.6a1.2 1.2 0 0 0 1.2-1.2v-7M12 8.6v12.2"/><path d="M12 8.6C10.9 5.3 7.3 4.3 7.1 6.5c-.2 1.9 2.6 2.1 4.9 2.1zM12 8.6c1.1-3.3 4.7-4.3 4.9-2.1.2 1.9-2.6 2.1-4.9 2.1z"/>',
    receipt: '<path d="M6 3h12v18l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4L6 21z"/><path d="M9.6 9.1l4.8 4.8M14.4 9.1l-4.8 4.8"/>',
    notice: '<path d="M4 10.2v3.6a1 1 0 0 0 1 1h2.2l6 4.2V5l-6 4.2H5a1 1 0 0 0-1 1z"/><path d="M16.4 9.2a3.9 3.9 0 0 1 0 5.6M18.9 6.6a7.6 7.6 0 0 1 0 10.8"/>',
    phone: '<rect x="6.3" y="2.5" width="11.4" height="19" rx="2.3"/><path d="M10.5 18.4h3M9.2 7h5.6M9.2 10h5.6M9.2 13h3.6"/>',
    year: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.2"/><path d="M3.5 9.6h17M8 3v4M16 3v4"/><path d="M15.2 15.6a3.3 3.3 0 1 1-.9-3.1"/><path d="M14.9 11.1v1.9H13"/>',
    key: '<circle cx="8" cy="15.6" r="4.3"/><path d="M11.1 12.5 19.6 4M16.3 7.3l2.5 2.5M14 9.6l2 2"/>',
    stop: '<circle cx="12" cy="12" r="8.6"/><path d="M5.9 5.9l12.2 12.2"/>',
    restore: '<path d="M4.6 12a7.4 7.4 0 1 0 2.2-5.3"/><path d="M4.4 4.6v4.6H9"/>',
    swap: '<path d="M4 8h14M14.4 4.4 18 8l-3.6 3.6M20 16H6M9.6 12.4 6 16l3.6 3.6"/>',
    unlock: '<rect x="5" y="10.6" width="14" height="10" rx="2"/><path d="M8.5 10.6V7.6a3.5 3.5 0 0 1 6.8-1.2M12 14.4v2.4"/>',
    status: '<path d="M3 12.5h3.8l2.6-6.3 4.2 12 2.5-5.7H21"/>',
    rebuild: '<path d="M19.4 9.2A7.9 7.9 0 0 0 5.4 7.1M4.6 14.8a7.9 7.9 0 0 0 14 2.1"/><path d="M19.8 3.9v5.3h-5.3M4.2 20.1v-5.3h5.3"/>',
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/>',
    form: '<rect x="4" y="4.6" width="13" height="16.4" rx="2"/><path d="M8 4.6V3h5v1.6M7.6 10h5.8M7.6 13.4h3.6"/><path d="M20.6 11.3 14.4 17.5l-2.6.7.7-2.6 6.2-6.2a1.35 1.35 0 0 1 1.9 1.9z"/>',
    clock: '<circle cx="12" cy="12" r="8.8"/><path d="M12 7v5.3l3.5 2.1"/>',
    pencil: '<path d="M4 20h4.2L19.3 8.9a2.1 2.1 0 0 0-3-3L5.2 17v3"/><path d="M14.6 7.6l3 3"/>',
    plusminus: '<path d="M7.5 3.8v7.4M3.8 7.5h7.4M13 16.5h7.2"/><path d="M18.5 4.5 5.5 19.5"/>',
    image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.2"/><circle cx="9" cy="9.6" r="1.8"/><path d="M20.5 15.8l-4.8-4.8-8.7 8.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    list: '<path d="M9.2 6.5h10.8M9.2 12h10.8M9.2 17.5h10.8"/><path d="M4.6 6.5h.01M4.6 12h.01M4.6 17.5h.01"' + DOT + '/>',
    todo: '<path d="M10.5 6.5h9.5M10.5 12h9.5M10.5 17.5h9.5"/><path d="M3.8 6.6l1.6 1.6 2.6-3M3.8 12.1l1.6 1.6 2.6-3"/><rect x="4" y="15.8" width="3.6" height="3.6" rx=".8"/>',
    back: '<path d="M14.8 5.2 8 12l6.8 6.8"/>',
    next: '<path d="M9.2 5.2 16 12l-6.8 6.8"/>',
    exchange: '<path d="M4.5 9.5h13l-3.6-3.6M19.5 14.5h-13l3.6 3.6"/>',
    lock: '<rect x="5" y="10.6" width="14" height="10" rx="2"/><path d="M8.5 10.6V7.6a3.5 3.5 0 0 1 7 0v3M12 14.4v2.4"/>'
  };
  function svg(name, size, more) {
    if (!P[name]) throw new Error('アイコンがありません：' + name);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="' + (size || 24) + '" height="' + (size || 24) + '" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"' + (more ? ' ' + more : '') + '>' + P[name] + '</svg>';
  }
  return { paths: P, names: Object.keys(P), svg: svg };
})();
