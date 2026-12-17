// gas/Code.gs の panelScript_ の写し（tools/sync.mjs が書く。ここは直さない）。
function panelScript_() {
  /* この関数はブラウザの中で動く */
  var main = document.getElementById('main'), T = null, inputs = {}, word = null, CLOSE = S.closeText || '閉じる';
  document.querySelector('header h1').textContent = S.title;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null && text !== '') e.textContent = text; return e; }
  function svg(markup, cls) { var s = el('span', cls || 'ic'); s.innerHTML = markup || ''; return s; }
  function btn(text, fn, cls) { var b = el('button', cls || '', text); b.type = 'button'; b.onclick = fn; return b; }
  function close() { google.script.host.close(); }
  function out() { return document.getElementById('out'); }
  function bar() { var b = el('div', 'bar'); b.id = 'buttons'; return b; }
  function task(key) { return S.tasks.filter(function (t) { return t.key === key; })[0]; }
  function home() {
    T = null; inputs = {}; word = null; main.textContent = '';
    if (S.note) main.appendChild(el('p', 'note', S.note));
    var box = el('div', 'choices');
    S.tasks.forEach(function (t) { var b = btn('', function () { open(t); }, 'choice'), w = el('span', 'tx'); b.appendChild(svg(t.svg)); w.appendChild(el('b', '', t.label)); if (t.sub) w.appendChild(el('small', '', t.sub)); b.appendChild(w); b.appendChild(svg(S.next, 'go')); box.appendChild(b); });
    main.appendChild(box); var b = bar(); b.appendChild(btn(CLOSE, close)); main.appendChild(b);
  }
  function head(t, backText, backFn) {
    main.textContent = '';
    if (backFn) { var b = btn('', backFn, 'back'); b.appendChild(svg(S.back)); b.appendChild(document.createTextNode(backText)); main.appendChild(b); }
    var h = el('h2'); h.appendChild(svg(t.svg)); h.appendChild(document.createTextNode(t.title || t.label)); main.appendChild(h);
  }
  function open(t) {
    T = t; inputs = {}; word = null;
    head(t, 'ほかの操作を選ぶ', S.tasks.length > 1 ? home : null);
    if (S.note && S.tasks.length === 1) main.appendChild(el('p', 'note', S.note));
    if (t.kind === 'prizes') { prizeList(); return; }
    if (t.intro) main.appendChild(el('p', 'intro', t.intro));
    form(t.fields || []);
    if (t.auto) call('run');
  }
  function form(fields) {
    var f = el('div'); f.id = 'fields'; main.appendChild(f);
    fields.forEach(function (x) { field(f, x); });
    var o = el('pre'); o.id = 'out'; main.appendChild(o); main.appendChild(bar()); buttons(true); visible();
  }
  function field(box, f) {
    var l = el(f.type === 'radio' || f.type === 'image' ? 'div' : 'label', 'f'), t = el('span', '', f.label), i;
    l.appendChild(t); if (f.hint) t.appendChild(el('small', '', f.hint)); box.appendChild(l);
    if (f.type === 'radio') {
      var g = el('div', 'radios'), holder = { value: f.value || f.options[0][0], box: l, f: f };
      f.options.forEach(function (o) { var r = el('label'), x = el('input'), w = el('span'); x.type = 'radio'; x.name = f.name; x.value = o[0]; x.checked = o[0] === holder.value; x.onchange = function () { holder.value = o[0]; changed(); }; r.appendChild(x); w.appendChild(el('b', '', o[1])); if (o[2]) w.appendChild(el('small', '', o[2])); r.appendChild(w); g.appendChild(r); });
      l.appendChild(g); inputs[f.name] = holder; return;
    }
    if (f.type === 'image') { picture(l, f); return; }
    i = el(f.type === 'select' ? 'select' : f.type === 'textarea' ? 'textarea' : 'input');
    if (f.type === 'date') i.type = 'date'; else if (f.type === 'text') i.type = 'text'; else if (f.type === 'password') { i.type = 'password'; i.autocomplete = 'new-password'; }
    if (f.options) f.options.forEach(function (o) { var x = el('option', '', o[1]); x.value = o[0]; i.appendChild(x); });
    if (f.value !== undefined && f.value !== null) i.value = f.value;
    i.oninput = changed; i.onchange = changed; i.name = f.name;
    l.appendChild(i); i.box = l; i.f = f; inputs[f.name] = i;
  }
  /* 画像は、ここで小さくしてから送る（表の1つのマスに入る大きさ） */
  function picture(l, f) {
    var view = el('img', 'pv'), file = el('input'), holder = { value: '', box: l, f: f }, clear = { value: '' };
    file.type = 'file'; file.accept = 'image/jpeg,image/png,image/webp'; inputs[f.name] = holder;
    if (f.current) { view.src = f.current; view.style.display = 'block'; var c = el('label', 'chk'), x = el('input'); x.type = 'checkbox'; x.onchange = function () { clear.value = x.checked ? '1' : ''; view.style.opacity = x.checked ? .3 : 1; changed(); }; c.appendChild(x); c.appendChild(document.createTextNode('いまの画像を消す')); inputs.clearImage = clear; l.appendChild(file); l.appendChild(view); l.appendChild(c); }
    else { l.appendChild(file); l.appendChild(view); }
    file.onchange = function () {
      holder.value = ''; changed(); if (!file.files[0]) { view.style.display = f.current ? 'block' : 'none'; if (f.current) view.src = f.current; return; }
      var r = new FileReader(), img = new Image(); r.onload = function () { img.src = r.result; }; r.readAsDataURL(file.files[0]);
      img.onerror = function () { out().className = 'bad'; out().textContent = 'この画像は開けません。JPEG か PNG の画像を選んでください。'; };
      img.onload = function () {
        var sizes = [640, 560, 480, 400, 320, 240], k = 0, q = 0.82, cv = document.createElement('canvas');
        do {
          var z = Math.min(1, sizes[k] / Math.max(img.naturalWidth, img.naturalHeight)); cv.width = Math.max(1, Math.round(img.naturalWidth * z)); cv.height = Math.max(1, Math.round(img.naturalHeight * z));
          var g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0, cv.width, cv.height); holder.value = cv.toDataURL('image/jpeg', q);
          if (q > 0.65) q -= 0.1; else { q = 0.82; k++; }
        } while (holder.value.length >= 49000 && k < sizes.length);
        view.src = holder.value; view.style.display = 'block'; view.style.opacity = 1;
      };
    };
  }
  function changed() { if (word) buttons(true); var o = out(); if (o) { o.textContent = ''; o.className = ''; } visible(); }
  function shown(x) { var c = x.f && x.f.showIf, h = x.f && x.f.hideIf; return (!c || (inputs[c[0]] && inputs[c[0]].value === c[1])) && (!h || !(inputs[h[0]] && inputs[h[0]].value === h[1])); }
  function visible() { Object.keys(inputs).forEach(function (k) { var x = inputs[k]; if (x.box) x.box.style.display = shown(x) ? '' : 'none'; }); }
  function buttons(first) {
    var b = document.getElementById('buttons'); b.textContent = ''; word = null;
    if (first && T) b.appendChild(btn(T.button || (T.direct ? '見る' : '確かめる'), function () { call(T.direct ? 'run' : 'preview'); }, 'main'));
    if (T && T.back) b.appendChild(btn(T.back[0], T.back[1]));
    b.appendChild(btn(CLOSE, close));
  }
  function data() {
    var d = {}; Object.keys(inputs).forEach(function (k) { if (shown(inputs[k])) d[k] = inputs[k].value; });
    Object.keys(T.fixed || {}).forEach(function (k) { d[k] = T.fixed[k]; }); if (word) d.word = word.value; return d;
  }
  function call(step, action, extra) {
    var d = extra || data(), act = action || T.action || T.key;
    Array.prototype.forEach.call(document.querySelectorAll('button'), function (b) { b.disabled = true; });
    out().className = ''; out().textContent = 'しばらくお待ちください…';
    google.script.run.withSuccessHandler(function (r) { show(r || {}, step); }).withFailureHandler(function (e) { show({ ok: false, message: 'うまくいきませんでした。' + (e && e.message || '') }, step); }).menuCall(act, d, step);
  }
  function show(r, step) {
    var o = out(), b = document.getElementById('buttons');
    Array.prototype.forEach.call(document.querySelectorAll('button'), function (x) { x.disabled = false; });
    o.className = r.ok ? '' : 'bad'; o.textContent = r.message || (r.ok ? '' : 'うまくいきませんでした。もう一度お願いします。');
    if (!r.ok) { buttons(true); return; }
    b.textContent = ''; word = null;
    if (r.file) b.appendChild(btn('ファイルに保存する', function () { save(r.file); }, 'main'));
    if (r.next) b.appendChild(btn(r.next.button, function () { call('run', r.next.action, {}); }, 'main'));
    if (step === 'preview') {
      if (r.word) { word = el('input'); word.placeholder = '確認のため「' + r.word + '」と入れてください'; b.appendChild(word); } else word = { value: '' };
      b.appendChild(btn('実行する', function () { call('run'); }, 'main'));
      b.appendChild(btn('入れ直す', function () { o.textContent = ''; buttons(true); }));
    } else if (T.back) { var f = document.getElementById('fields'); if (f) f.style.display = 'none'; b.appendChild(btn(T.back[0], T.back[1], 'main')); }
    else if (!T.auto && !T.direct) { var g = document.getElementById('fields'); if (g) g.style.display = 'none'; b.appendChild(btn('続けて行う', function () { open(T); })); }
    if (S.tasks.length > 1 && !T.back) b.appendChild(btn('ほかの操作', home));
    b.appendChild(btn(CLOSE, close));
  }
  function save(f) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([(f.bom ? String.fromCharCode(65279) : '') + f.text], { type: 'text/plain' })); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); }
  /* 景品の一覧と、足す・直す */
  function prizeList() {
    var box = el('div'), o = el('pre'), b = bar(); box.id = 'pz'; o.id = 'out'; main.appendChild(box); main.appendChild(o); main.appendChild(b);
    o.textContent = '景品の一覧を読んでいます…';
    google.script.run.withSuccessHandler(function (r) {
      o.textContent = '';
      if (!r || !r.ok) { o.className = 'bad'; o.textContent = (r && r.message) || 'うまくいきませんでした。'; b.appendChild(btn(CLOSE, close)); return; }
      if (!r.exchange) box.appendChild(el('p', 'note', 'いまは、景品交換の受付を全体で止めています（「会員の画面」で再開できます）。'));
      if (!r.prizes.length) box.appendChild(el('p', 'intro', 'まだ景品がありません。下の「新しい景品を足す」から入れてください。'));
      else {
        var tb = el('table', 'pz');
        r.prizes.forEach(function (p) {
          var tr = el('tr'), a = el('td'), m = el('td'), e = el('td', 'end');
          if (p.pic) { var im = el('img'); im.src = p.pic; im.alt = ''; a.appendChild(im); } else a.appendChild(svg(S.noimg, 'noimg'));
          m.appendChild(el('b', '', p.name)); m.appendChild(el('small', '', p.cost + 'ポイント　' + (p.total === null ? '数は決めていない（申請 ' + p.used + '）' : '残り ' + p.left + '（用意 ' + p.total + '・申請 ' + p.used + '）')));
          m.appendChild(el('span', 'tag ' + (p.stopped ? 'off' : p.low ? 'low' : 'on'), p.stopped ? '受付を止めている' : p.low ? '残りが少ない' : '受付中'));
          e.appendChild(btn('直す', function () { prizeEdit(p); })); tr.appendChild(a); tr.appendChild(m); tr.appendChild(e); tb.appendChild(tr);
        });
        box.appendChild(tb);
      }
      b.appendChild(btn('＋ 新しい景品を足す', function () { prizeEdit(null); }, 'main')); if (S.tasks.length > 1) b.appendChild(btn('ほかの操作', home)); b.appendChild(btn(CLOSE, close));
    }).withFailureHandler(function (e) { o.className = 'bad'; o.textContent = 'うまくいきませんでした。' + (e && e.message || ''); b.appendChild(btn(CLOSE, close)); }).menuCall('prizes', {}, 'run');
  }
  function prizeEdit(p) {
    var list = task('prizes'), back = function () { open(list); };
    T = { key: 'prizeSave', svg: list.svg, title: p ? '「' + p.name + '」を直す' : '新しい景品を足す', fixed: { id: p ? p.id : '' }, back: ['景品の一覧へもどる', back] }; inputs = {}; word = null;
    head(T, '景品の一覧へもどる', back);
    var F = [{ name: 'name', label: '景品名', type: 'text', value: p ? p.name : '' }, { name: 'cost', label: '必要ポイント', type: 'text', value: p ? String(p.cost) : '' }, { name: 'note', label: '説明', type: 'text', hint: '60字まで。会員の画面に出ます', value: p ? p.note : '' }];
    if (!p) F.push({ name: 'first', label: 'はじめの数', type: 'text', hint: '空なら決めない（申請できる数に限りなし）' });
    else F.push({ name: 'stockWhat', label: '数を増やす・減らす', type: 'select', hint: 'いま：' + (p.total === null ? '数は決めていない・申請 ' + p.used : '用意 ' + p.total + '・申請 ' + p.used + '・残り ' + p.left), options: [['', '（変えない）']].concat(S.stock) }, { name: 'stockCount', label: '増やす・減らす数', type: 'text', hideIf: ['stockWhat', ''] });
    F.push({ name: 'stopped', label: '受付', type: 'radio', value: p && p.stopped ? '1' : '0', options: [['0', '受け付ける'], ['1', '止める', '会員の画面に出さない']] });
    F.push({ name: 'image', label: '画像', type: 'image', hint: 'JPEG か PNG。自動で小さくします。だれでも見られる画像として扱ってください（人の顔や名前が写ったものは使わない）', current: p ? p.pic : '' });
    F.push({ name: 'alert', label: '残りがこの数になったら知らせる', type: 'text', hint: '空なら3', value: p && p.alert !== null && p.alert !== undefined ? String(p.alert) : '' });
    form(F);
  }
  if (S.start && task(S.start)) open(task(S.start)); else if (S.tasks.length === 1) open(S.tasks[0]); else home();
}
