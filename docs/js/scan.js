// 世話人の読み取り画面
(function () {
  'use strict';
  var h = KPUi.h, show = KPUi.show;

  // ---------- 端末の中の保存（頭に kp- を付け、ほかのページと混ざらないようにする） ----------
  var memory = {}, store = {
    get: function (k) { try { var v = localStorage.getItem('kp-' + k); return v === null ? memory[k] || null : JSON.parse(v); } catch (e) { return memory[k] || null; } },
    set: function (k, v) { try { localStorage.setItem('kp-' + k, JSON.stringify(v)); delete memory[k]; } catch (e) { memory[k] = v; } },
    del: function (k) { delete memory[k]; try { localStorage.removeItem('kp-' + k); } catch (e) { /* 覚えていない */ } },
    keys: function (p) { var out = Object.keys(memory); try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k.slice(0, 3) === 'kp-') out.push(k.slice(3)); } } catch (e) { /* 使えない端末 */ } return out.filter(function (k) { return k.indexOf(p) === 0; }); }
  };
  var device = store.get('device');
  if (!device) { device = Array.from(crypto.getRandomValues(new Uint8Array(3)), function (b) { return b.toString(16).padStart(2, '0'); }).join(''); store.set('device', device); }
  var gap = Number(store.get('gap')) || 0, now = function () { return Date.now() + gap; };

  var ev = null, token = '', hist = {}, histKey = '', last = null, totals = null, server = '', screen = '', shown = '', serial = 0;
  var sending = false, sendTimer = null, wait = 0, seen = {}, paused = false, lastText = '', hintTimer = null, hintNo = 0, wake = null, audio = null;
  // 結果ごとの［見出し、つぎにすること］
  var WRITE = '紙に、会員番号とお名前を書いてください。あとで つけられます', TEL = '担当へ、お電話ください', NEXT = '次の人を読み取る', AGAIN = 'もう一度写す';
  var good = ['wait', 'given', 'up'], why = {
    dup: ['もう ついています', 'このままで だいじょうぶです'], old: ['前のカードです', '新しいカードを写してください。なければ、紙に番号を書いてください'], stopped: ['このカードは使えません', WRITE], badcard: ['このカードは使えません', WRITE],
    badevent: ['イベントのQRが正しくありません', TEL], eventstopped: ['このQRは止められています', TEL], closed: ['受付の時間ではありません', WRITE], late: ['日がたちすぎて、つけられません', WRITE], other: ['つけられませんでした', WRITE]
  };

  // ---------- 音 ----------
  function sound(kind) {
    try { if (navigator.vibrate) navigator.vibrate(kind === 'ok' ? 80 : [120, 80, 120]); } catch (e) { /* なくてもよい */ }
    if (!audio) return;
    var notes = kind === 'ok' ? [[1320, 0, .12]] : kind === 'mid' ? [[660, 0, .12], [660, .2, .12]] : [[220, 0, .5]];
    notes.forEach(function (n) { var o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + n[1]; o.type = 'square'; o.frequency.value = n[0]; g.gain.setValueAtTime(.18, t); g.gain.exponentialRampToValueAtTime(.001, t + n[2]); o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + n[2]); });
  }

  // ---------- イベント ----------
  function setEvent(t) {
    var e = KPCore.parseEvent(t); if (!e) return false;
    ev = e; token = t; store.set('event', t); loadHist(); server = ''; return true;
  }
  function loadHist() { var k = 'h-' + ev.id + '-' + KPCore.jst(now()).day.replace(/\//g, ''); if (k !== histKey) { histKey = k; hist = store.get(k) || {}; last = null; totals = null; } }
  function saveHist() { store.set(histKey, hist); }
  function count(role) { return Object.keys(hist).filter(function (n) { return hist[n].role === role && good.indexOf(hist[n].code) >= 0; }).length; }
  function state() { return server === 'badevent' || server === 'eventstopped' ? server : KPCore.eventState(ev, now()); }
  async function hello() {
    var t0 = Date.now(), mine = token, r = await KPApi.call('hello', { e: token }); if (!r.ok) return;
    // GAS の時刻に合わせ、スマホの時計のずれを直す。
    gap = Math.round(r.now - (t0 + Date.now()) / 2); if (Math.abs(gap) < 1500) gap = 0; store.set('gap', gap);
    if (mine === token) server = r.event || '';
    if (screen === 'start') start();
  }

  // ---------- 送信待ち（1件ずつ別の名前で置くので、途中で閉じても消えない） ----------
  function queue() { return store.keys('q-').map(store.get).filter(Boolean).sort(function (a, b) { return a.n - b.n; }); }
  function push(item) { item.n = Date.now() * 1000 + serial++ % 1000; store.set('q-' + item.id, item); plan(700); }
  function plan(ms) { clearTimeout(sendTimer); sendTimer = setTimeout(send, ms); }
  async function send() {
    if (sending) return;
    var items = queue().slice(0, 10); if (!items.length) { wait = 0; return; }
    sending = true; items.forEach(function (i) { i.tried = true; store.set('q-' + i.id, i); });
    var r = await KPApi.call('scan', { device: device, items: items.map(function (i) { return { id: i.id, t: i.t, e: i.e, c: i.c, at: i.at, target: i.target }; }) });
    sending = false;
    if (r.ok) { r.results.forEach(function (x) { var item = store.get('q-' + x.id); store.del('q-' + x.id); if (item) answer(item, x); }); if (r.totals) totals = r.totals; wait = 0; }
    else wait = Math.min(30000, (wait || 2500) * 2);
    refresh(); if (queue().length) plan(wait || 50);
  }
  function answer(item, x) {
    if (item.t === 'undo') return;
    var mine = item.h === histKey, list = mine ? hist : store.get(item.h) || {}, rec = list[item.no];
    if (!rec || rec.id !== item.id) return;
    // 同じスマホで前に付いていた人を、ここで「付いていない」にしない。
    rec.code = x.code; if (mine) saveHist(); else store.set(item.h, list);
    var shown = paused && last && last.id === item.id, w = why[x.code] || why.other;
    if (good.indexOf(x.code) >= 0) { if (shown) last.text = 'つきました'; return; }
    if (screen !== 'scan' || (!shown && (paused || x.code === 'dup'))) return;
    // 次の人を写している間に届いた「つかなかった」は、前の人のことだと分かるように出す。
    result(x.code === 'dup' ? 'done' : 'ng', item.no, (shown ? '' : 'さきほどの方：') + w[0], w[1], { id: item.id });
  }
  function failures() { return Object.keys(hist).filter(function (n) { return ['wait', 'cancel', 'dup'].indexOf(hist[n].code) < 0 && good.indexOf(hist[n].code) < 0; }); }
  function already() { return Object.keys(hist).filter(function (n) { return hist[n].code === 'dup'; }).length; }

  // ---------- 読み取り ----------
  function texts(list) {
    var t = Date.now();
    // 写したままのQRを何度も数えない。いちど外れて2秒たてば、また読む。
    Object.keys(seen).forEach(function (k) { if (t - seen[k] > 2000) delete seen[k]; });
    var fresh = list.filter(function (x) { var isNew = !seen[x]; seen[x] = t; return isNew; }), events = list.map(KPCore.fromQr).filter(function (q) { return q && q.type === 'e'; });
    if (events.length > 1) { if (fresh.length) result('warn', '', 'QRが2つ写っています', '使う紙を1枚だけ写してください', { next: AGAIN }); return; }
    // 1人読むたびに止まる。2枚いっしょに写っても、1枚ずつ読む。
    for (var i = 0; i < fresh.length && !paused; i++) { lastText = fresh[i]; one(fresh[i]); }
    if (list.length) hint();
  }
  function one(text) {
    var q = KPCore.fromQr(text);
    if (!q) return result('warn', '', '健康ポイントのQRではありません', screen === 'find' ? 'イベントの紙のQRを写してください' : 'カードの表のQRを写してください', { next: AGAIN });
    if (q.type === 'e') {
      if (q.token === token && screen === 'scan') return;
      if (!setEvent(q.token)) return result('ng', '', why.badevent[0], why.badevent[1], { next: AGAIN });
      hello();
      if (screen === 'find') { stopCamera(); return start(); }
      scanView(); var who = ev.role === 'S' ? '世話人' : '参加者';
      return state() === 'open' ? result('ok', who + '用', 'になりました', who + 'のカードだけを写してください', { next: who + 'を読み取る' }) : result('ng', '', stateText(state()), '紙をたしかめてください', { next: AGAIN });
    }
    if (screen === 'find') return result('warn', '', 'これは会員のカードです', '先に、イベントの紙のQRを写してください');
    var card = KPCore.parseCard(q.token); if (!card) return result('ng', '', why.badcard[0], why.badcard[1]);
    loadHist(); var s = state(); if (s !== 'open') return result('ng', card.no, stateText(s), WRITE);
    var old = hist[card.no], had = old && good.indexOf(old.code) >= 0;
    if (had && !(old.role === 'P' && ev.role === 'S')) return result('done', card.no, old.role === 'S' && ev.role === 'P' ? 'もう 世話人で ついています' : why.dup[0], why.dup[1]);
    var item = { id: KPUi.uuid(), t: 'scan', e: token, c: q.token, at: now(), no: card.no, h: histKey };
    hist[card.no] = { id: item.id, role: ev.role, code: 'wait', before: had ? { id: old.id, role: old.role, code: old.code } : null }; saveHist(); push(item);
    result('ok', card.no, '読みました', '', { id: item.id });
  }
  // 会員を読む画面では、結果を出して止まる。ボタンをおすまで、次のカードは読まない。
  function result(kind, no, text, todo, o) { o = o || {}; last = { kind: kind, no: no, text: text, todo: todo || '', id: o.id || '', next: o.next || NEXT, mark: o.mark }; if (screen === 'scan') rest(true); if (!o.quiet) sound(kind === 'ok' || kind === 'ng' ? kind : 'mid'); hint(); refresh(); }
  function rest(on) { paused = on; KPCamera.rest(on); }
  // 写したままのカードを、もう一度読まない（いちど外れて2秒たてば読む）。
  function next() { last = null; seen = {}; if (lastText) seen[lastText] = Date.now(); rest(false); hint(); refresh(); scrollTo(0, 0); var v = document.getElementById('video'); if (v) v.play().catch(function () {}); }
  function ask() { return screen === 'find' ? 'イベントの紙のQRを写してください' : ev.role === 'S' ? '世話人のカードを写してください' : count('P') ? '次の人のカードを写してください' : 'カードを写してください'; }
  function hint() {
    clearTimeout(hintTimer); hintTimer = setTimeout(function next() {
      var tips = ['カードを、少しはなしてください', '明るいところで写してください', 'カードを少しかたむけて、光らないようにしてください'], el = document.getElementById('hint');
      if (!el || paused || (screen !== 'scan' && screen !== 'find')) return;
      el.textContent = tips[hintNo++ % tips.length]; hintTimer = setTimeout(next, 7000);
    }, 9000);
    var el = document.getElementById('hint'); if (el) el.textContent = ask();
  }
  function undo() {
    var no = last && last.no, rec = no && hist[no]; if (!rec || rec.id !== last.id) return;
    screen = 'ask'; stopCamera();
    show([h('h1', null, '取り消しますか'), h('p.big', null, KPCore.formatMember(no) + ' の方の、いまの読み取りを取り消します。'),
      h('button.main', { onclick: function () {
        var item = store.get('q-' + rec.id);
        // 1回も送っていなければ、送らずに消す。送ったかもしれないときは、取り消しを送る。
        if (item && !item.tried) store.del('q-' + rec.id); else push({ id: KPUi.uuid(), t: 'undo', target: rec.id });
        if (rec.before) hist[no] = rec.before; else rec.code = 'cancel';
        saveHist(); last = { kind: 'done', mark: '消', no: no, text: '取り消しました', todo: 'ポイントは、ついていません', id: '', next: NEXT }; if (rec.before) last.todo = '参加者のポイントに もどしました'; scan(true);
      } }, 'はい、取り消す'), h('button', { onclick: function () { scan(true); } }, 'いいえ、もどる')]);
  }

  // ---------- 画面 ----------
  function stateText(s) {
    return { open: '', notday: 'きょうは、このイベントの日ではありません', early: '受付は ' + KPUi.clock(ev.from) + ' からです', over: 'きょうの受付は おわりました', badevent: why.badevent[0], eventstopped: why.eventstopped[0] }[s];
  }
  function band() { return h('div.role.' + ev.role, null, (ev.role === 'S' ? '世話人' : '参加者') + '　' + ev.points + 'ポイント', h('small', null, ev.name)); }
  function pendingText() { var n = queue().length; return n ? h('p.count', null, 'まだ送っていない記録 ' + n + '件') : null; }
  function start() {
    screen = 'start';
    if (!ev) return show([h('h1', null, '世話人の読み取り'), h('p.lead', null, 'イベントの紙のQRを写してください'), h('button.main', { onclick: find }, 'QRを写す'), pendingText(), KPUi.phone()]);
    loadHist();
    var s = shown = state(), today = KPCore.jst(now()).day, day = ev.dates.indexOf(today) >= 0 ? today : ev.dates.filter(function (d) { return d > today; })[0] || ev.dates[ev.dates.length - 1];
    show([band(), h('h1', null, ev.name), h('p', null, ev.venue && [ev.venue, h('br')], KPUi.day(day) + '　' + KPUi.clock(ev.from) + '〜' + KPUi.clock(ev.to) + 'に読めます'),
      s === 'open' ? [h('ol.steps', null, h('li', null, '「はじめる」をおす'), h('li', null, 'カメラを「許可」する'), h('li', null, 'カードを1枚ずつ写す')), h('button.main', { onclick: function () { scan(); } }, 'はじめる')] : [h('p.lead', { role: 'alert' }, stateText(s)), h('button.main', { onclick: find }, 'べつのQRを写す')],
      Object.keys(hist).length ? h('p.count', null, 'きょう読んだ人 ', h('b', null, String(count('P') + count('S'))), '人') : null, pendingText(), KPUi.phone()]);
  }
  function camBox() { return h('div.cam', null, h('video', { id: 'video', playsinline: true, muted: true })); }
  function scanView() {
    screen = 'scan';
    var v = document.getElementById('video'), box = v && v.parentNode || camBox();
    show(h('div.scanning', null, band(), box, h('p.count', { id: 'hint' }, ask()), h('div', { id: 'live' }), h('div', { id: 'next' }), h('button', { onclick: finish }, '読み取りをおわる'), h('div', { id: 'undo' }), KPUi.phone()));
    refresh(); var video = document.getElementById('video'); if (video.srcObject) video.play().catch(function () {});
  }
  function refresh() {
    var live = document.getElementById('live'); if (!live) { if (screen === 'finish') finish(); return; }
    var rec = last && last.no && hist[last.no], r = last || { kind: '', no: '', text: '' }, can = screen === 'scan' && paused && rec && last.id && rec.id === last.id && good.indexOf(rec.code) >= 0, n = failures().length;
    live.parentNode.classList.toggle('paused', screen === 'scan' && paused);
    live.replaceChildren.apply(live, [
      last ? h('div.result.' + r.kind, { role: 'status' }, h('span.mark', { 'aria-hidden': 'true' }, r.mark || { ok: '', done: '済', warn: '！', ng: '×' }[r.kind]), h('div', null, r.no && (/^\d+$/.test(r.no) ? h('b', null, KPCore.formatMember(r.no)) : h('b.word', null, r.no)), h('p', null, r.text)), r.todo && h('p.todo', null, r.todo)) : h('p.tip', null, screen === 'scan' ? '白いわくに、カードのQRを入れてください' : '白いわくに、紙のQRを入れてください'),
      screen === 'scan' ? h('p.count', null, 'いま', h('b', null, String(count(ev.role))), '人', n ? h('span.bad', null, '　つかなかった人 ' + n + '人') : null) : null,
      queue().length > 2 ? pendingText() : null].filter(Boolean));
    var go = document.getElementById('next'); if (go) go.replaceChildren.apply(go, paused ? [h('button.main', { onclick: next }, r.next)] : []);
    // 「おわる」の場所が動かないよう、取り消しはその下に出す
    var slot = document.getElementById('undo'); if (slot) slot.replaceChildren.apply(slot, can ? [h('button', { onclick: undo }, 'いまの人を取り消す')] : []);
  }
  // keep：止まったまま、いまの結果を出しておく（取り消しの画面から戻ったとき）
  async function scan(keep) {
    if (!keep) { last = null; lastText = ''; } seen = {}; rest(!!keep);
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (e) { audio = null; }
    scanView(); await camera();
  }
  async function find() { ev = screen === 'start' ? ev : null; screen = 'find'; last = null; seen = {}; rest(false); show(h('div.scanning', null, KPUi.back(function () { stopCamera(); start(); }), camBox(), h('p.count', { id: 'hint' }, 'イベントの紙のQRを写してください'), h('div', { id: 'live' }), KPUi.phone())); await camera(); }
  async function camera() {
    try { await KPCamera.start(document.getElementById('video'), texts); hint(); try { if (navigator.wakeLock) wake = await navigator.wakeLock.request('screen'); } catch (e) { /* 画面が暗くなるだけ */ } }
    catch (e) {
      if (screen !== 'scan' && screen !== 'find') return;
      var denied = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError'); screen = 'nocam';
      show([h('h1', null, 'カメラが使えません'), denied ? h('div', null, h('p.big', null, 'カメラを「許可」にしてください。'), h('p', null, 'iPhone：「設定」→「アプリ」→「Safari」→「カメラ」→「許可」'), h('p', null, 'Android：アドレスの左の印 →「権限」→「カメラ」→「許可」')) : h('p.big', null, 'ほかのアプリがカメラを使っていれば、とじてください。'),
        h('p', null, 'だめなときは、紙の名簿に会員番号を書いてください。あとでポイントをつけられます。'), h('button.main', { onclick: function () { location.reload(); } }, 'もう一度ためす'), KPUi.phone()]);
    }
  }
  function stopCamera() { clearTimeout(hintTimer); KPCamera.stop(); if (wake) { wake.release().catch(function () {}); wake = null; } }
  function finish() {
    if (screen !== 'finish') stopCamera();
    screen = 'finish'; if (queue().length && !sending) plan(0);
    var left = queue().length, bad = failures();
    show([h('h1', null, left ? '送っています…' : 'おつかれさまでした'),
      left ? h('p.notice', { role: 'alert' }, 'まだ送っていない記録が ' + left + '件あります。電波のあるところで、この画面をひらいたままにしてください。') : h('p.big', null, 'ぜんぶ送りました。画面をとじてかまいません。'),
      h('p.count', null, '参加者', h('b', null, String(count('P'))), '人　世話人', h('b', null, String(count('S'))), '人'),
      totals && !left && totals.p + totals.s !== count('P') + count('S') ? h('p', null, 'ほかのスマホとあわせて、参加者 ' + totals.p + '人・世話人 ' + totals.s + '人です。') : null,
      already() ? h('p', null, 'ほかに、前から ついていた人が ' + already() + '人います（このままで だいじょうぶです）。') : null,
      bad.length ? [h('h1', null, 'つかなかった人'), h('p', null, WRITE + '。'), h('ul.list', null, bad.map(function (n) { return h('li', null, h('div', null, h('b', null, KPCore.formatMember(n))), (why[hist[n].code] || why.other)[0]); }))] : null,
      h('button', { onclick: function () { start(); } }, 'もう一度はじめる'), KPUi.phone()]);
  }

  // ---------- はじまり ----------
  function begin() {
    var q = KPCore.fromQr(location.hash);
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    if (q && q.type === 'e') setEvent(q.token); else if (!ev) { var t = store.get('event'); if (t) { setEvent(t); if (ev && KPCore.eventState(ev, now()) === 'notday') { ev = null; token = ''; } } }
    // 8日より前の控えは消す（番号と結果だけの控え）。
    var limit = Number(KPCore.jst(Date.now() - 8 * 86400000).day.replace(/\//g, '')); store.keys('h-').forEach(function (k) { if (Number(k.slice(-8)) < limit) store.del(k); });
    stopCamera(); start(); if (ev) hello(); plan(300);
  }
  addEventListener('hashchange', function () { if (location.hash) begin(); });
  // もちの案内を見ている間は、読み取りを休む。
  addEventListener('kp-help', function (e) { KPCamera.rest(e.detail || paused); var v = document.getElementById('video'); if (!e.detail && v && v.srcObject) v.play().catch(function () {}); });
  addEventListener('online', function () { wait = 0; plan(0); });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) return;
    plan(0); if ((screen === 'scan' || screen === 'find') && !KPCamera.active()) camera();
  });
  setInterval(function () { if (screen === 'start' && ev && shown !== state()) start(); if (queue().length && !sending) plan(0); }, 30000);
  begin();
})();
