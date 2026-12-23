// 画面づくりの小さな道具
var KPUi = (function () {
  'use strict';
  // h('button.main', { onclick: fn }, '文字', 子…)
  function h(tag, attrs) {
    var parts = tag.split('.'), el = document.createElement(parts[0] || 'div'), kids = [].slice.call(arguments, 2);
    if (parts.length > 1) el.className = parts.slice(1).join(' ');
    if (attrs) Object.keys(attrs).forEach(function (k) { if (k.slice(0, 2) === 'on') el[k] = attrs[k]; else if (attrs[k] === true) el.setAttribute(k, ''); else if (attrs[k] !== false && attrs[k] !== null && attrs[k] !== undefined) el.setAttribute(k, attrs[k]); });
    kids.flat(9).forEach(function (c) { if (c !== null && c !== undefined && c !== false) el.append(c); });
    return el;
  }
  function svg(markup, label) { var d = new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg" ' + markup + '</svg>', 'image/svg+xml').documentElement; if (label) { d.setAttribute('role', 'img'); d.setAttribute('aria-label', label); } else d.setAttribute('aria-hidden', 'true'); return document.importNode(d, true); }
  // ---------- 文の折り方：「|」の所だけで折れ、「\n」で行を変える。どの機種でも、言葉の途中では折れない ----------
  function T(text) {
    return String(text).split('\n').map(function (line) { var s = h('span.ln'); line.split('|').forEach(function (w) { if (w) s.append(h('span.w', null, w.replace(/ $/, '\u00a0'))); }); return s; });
  }
  // 催しや景品の名前、お知らせは、「の」「と」などのあとで折れるようにする（1文字だけが残る折り方はしない）
  function soft(s) { return String(s).replace(/\|/g, '｜').replace(/([はがをにへとでのもや、。]|から|まで)(?=[一-龠ァ-ヶ「0-9０-９A-Za-z])|[ 　]+|.(?=（)/g, '$&|').replace(/\|(.)(?=\||$)/g, '$1'); }

  // ---------- 画面の形：上に「戻る」と題、まん中に中身、下に主なボタン、いちばん下に「わからない」（電話は、その案内の最後のページ） ----------
  function page(o) {
    show([(o.back || o.title) && h('div.top', null, o.back && back(o.back === true ? function () { history.back(); } : o.back), o.title && h('h1', null, T(o.title))),
      h('div.mid', null, o.mid), o.acts && h('div.acts', null, o.acts), bar()]);
  }
  function telLink(cls, kids) { var tel = KP_CONFIG.tel; return tel ? h('a.' + cls, { href: 'tel:' + tel.replace(/[^\d+]/g, '') }, kids(tel)) : null; }
  function bar() { return h('footer.bar', null, h('button.ask-help', { type: 'button', onclick: function () { KPHelp.open(); } }, 'わからない')); }
  // 電話をかけてほしいときに出す、大きな番号
  function call() { return telLink('tel', function (tel) { return [h('span', null, KP_CONFIG.telName), h('b', null, tel), h('span', null, T('押すと電話がかかります'))]; }) || h('p', null, T('カードの裏の電話番号へ、|お電話ください')); }
  function show(nodes) { var m = document.getElementById('app'); m.replaceChildren.apply(m, [].concat(nodes).flat(9).filter(Boolean)); scrollTo(0, 0); fit(); }
  function back(fn, text) { return h('button.back', { onclick: fn, type: 'button' }, text || '← 戻る'); }

  // 長い一覧は、画面に入る分ずつめくる（スクロールしない）。want：できれば1回に見せたい数。
  // el.onturn を置くと、めくるたびに「最後のページか」を知らせる。項目に alone を付けると、その項目だけで1ページにする。
  function pager(items, want) {
    var at = 0, starts = [0], box = h('div.items', null, items), num = h('p', { 'aria-live': 'polite' }), prev = h('button', { type: 'button', onclick: function () { turn(-1); } }, '← 前へ'), next = h('button', { type: 'button', onclick: function () { turn(1); } }, '次へ →'), row = h('div.turn', null, prev, num, next), el = h('div.pages', null, box, row);
    function gap() { return parseFloat(getComputedStyle(box).rowGap) || 0; }
    function split() { return items.some(function (x) { return x.alone; }); }
    function now() { var n = 0; starts.forEach(function (s, i) { if (s <= at) n = i; }); return n; }
    function turn(d) { at = starts[Math.max(0, Math.min(starts.length - 1, now() + d))]; draw(); }
    function draw() {
      var n = now(), a = starts[n], b = n + 1 < starts.length ? starts[n + 1] : items.length; items.forEach(function (x, i) { x.hidden = i < a || i >= b; });
      row.hidden = starts.length < 2; num.textContent = (n + 1) + '／' + starts.length; prev.disabled = !n; next.disabled = n === starts.length - 1;
      if (el.onturn) el.onturn(n === starts.length - 1);
    }
    // few：はじめの6つだけで測る（長い一覧でも待たせない）
    el.show = function (few) { items.forEach(function (x, i) { x.hidden = few && i >= 6; }); };
    el.need = function (one) {
      var many = one ? 1 : Math.min(want, items.length), g = gap(), seen = items.filter(function (x) { return !x.hidden; }), tall = seen.filter(function (x) { return !x.alone; }).map(function (x) { return x.offsetHeight; }), most = 0;
      for (var i = 0; i + many <= tall.length; i++) most = Math.max(most, tall.slice(i, i + many).reduce(function (s, v) { return s + v + g; }, -g));
      seen.forEach(function (x) { if (x.alone) most = Math.max(most, x.offsetHeight); });
      row.hidden = many === items.length && !split(); box.style.minHeight = Math.ceil(most) + 'px';
    };
    el.lay = function () {
      var g = gap(), tall = items.map(function (x) { return x.offsetHeight; }), all = tall.reduce(function (s, v) { return s + v + g; }, -g);
      row.hidden = true; starts = [0]; if (all > box.clientHeight + 1 || split()) { row.hidden = false; var room = box.clientHeight + 1, used = -g; tall.forEach(function (v, i) { if (i && (used + g + v > room || items[i].alone || items[i - 1].alone)) { starts.push(i); used = -g; } used += g + v; }); }
      draw();
    };
    return el;
  }

  // ---------- 大きさ合わせ：1画面に入るいちばん大きな倍率（--k）を選ぶ ----------
  // 文は、少し（2割まで、22px 以上）小さくすれば1行に入るなら、1行にする。入らないときは「|」で折る。
  function lines(el) {
    var list = []; el.querySelectorAll('.ln').forEach(function (s) { var p = s.parentNode; if (list.indexOf(p) < 0) { p.style.fontSize = ''; list.push(p); } });
    el.classList.add('one');
    var sizes = list.map(function (p) {
      // least：1つのかたまりが1行に入らないときだけ、ここまで小さくする（高さ640px未満の画面は20px。言葉の途中で折らないため）
      var cs = getComputedStyle(p), base = parseFloat(cs.fontSize), min = Math.min(22, base), least = Math.min(innerHeight >= 640 ? 22 : 20, base), room = p.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), size = base, wrap = !!p.closest('.same'); if (room <= 0) return 0;
      var by = function (w) { return Math.floor(base * room / w * 2) / 2; };
      [].forEach.call(p.children, function (s) {
        if (s.className !== 'ln' || !s.offsetWidth) return; var fits = by(s.offsetWidth); if (fits >= Math.max(min, base * .82) && !wrap) { size = Math.min(size, fits); return; }
        [].forEach.call(s.children, function (w) { var f = by(w.offsetWidth + 1); if (f >= least) size = Math.min(size, f); });
      });
      return size < base ? size : 0;
    });
    el.classList.remove('one'); list.forEach(function (p, i) { if (sizes[i]) p.style.fontSize = sizes[i] + 'px'; });
  }
  function fitOne(el, vh) {
    var most = Math.max(1, Math.min(1.35, innerWidth / 360, vh / 620)), lists = [].slice.call(el.querySelectorAll('.pages')), scroller = (el.id ? document.documentElement : el.parentNode).style;
    el.style.minHeight = vh + 'px'; scroller.scrollbarWidth = 'none'; // 収まる間は、スクロールの棒の幅を取らない
    function at(k, one, few) { el.style.setProperty('--k', k.toFixed(3)); lists.forEach(function (l) { l.show(few); }); lines(el); lists.forEach(function (l) { l.need(one); }); return el.offsetHeight <= vh + 1; }
    function search(one) { for (var k = most; k >= .66; k -= .03) if (at(k, one, true) && (!lists.length || at(k, one))) return true; return false; }
    // とても小さい画面や横向きでは、読める大きさのまま、たてに動かしてもらう
    if (!search(false) && !(lists.length && search(true))) { scroller.scrollbarWidth = ''; at(.8, true); }
    lists.forEach(function (l) { l.lay(); });
  }
  var lastVh = 0;
  function fit() {
    if (!lastVh || !window.visualViewport || visualViewport.scale < 1.02) lastVh = innerHeight; // 指で広げて見ている間は、元の高さで考える
    document.querySelectorAll('.screen').forEach(function (el) { fitOne(el, lastVh); });
  }
  var size = '', timer = null;
  addEventListener('resize', function () { clearTimeout(timer); timer = setTimeout(function () { var s = innerWidth + 'x' + innerHeight; if (s !== size) { size = s; fit(); } }, 60); });
  if (document.fonts) { document.fonts.ready.then(fit); if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', fit); }
  function uuid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    var b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
    return Array.from(b, function (x, i) { return (i === 4 || i === 6 || i === 8 || i === 10 ? '-' : '') + x.toString(16).padStart(2, '0'); }).join('');
  }
  function day(ymd) { var p = ymd.split('/').map(Number), w = '日月火水木金土'[new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay()]; return (p[0] === new Date().getFullYear() ? '' : p[0] + '年') + p[1] + '月' + p[2] + '日（' + w + '）'; }
  function clock(hhmm) { return Number(hhmm.slice(0, 2)) + '時' + (hhmm.slice(2) === '00' ? '' : Number(hhmm.slice(2)) + '分'); }
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === '127.0.0.1')) addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  return { h: h, svg: svg, T: T, soft: soft, page: page, bar: bar, call: call, telLink: telLink, pager: pager, fit: fit, show: show, back: back, uuid: uuid, day: day, clock: clock };
})();
