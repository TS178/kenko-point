// 世話人の読み取り画面
(function () {
  'use strict';
  var h = KPUi.h, show = KPUi.show, T = KPUi.T, soft = KPUi.soft, page = KPUi.page;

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
  var WRITE = '紙に番号とお名前を|書けば、\n後で付けられます', TEL = '担当へ、|お電話ください', NEXT = '次の人を読み取る', AGAIN = 'もう一度写す';
  var good = ['wait', 'given', 'up'], why = {
    dup: ['もう|付いています', 'このままで大丈夫です'], old: ['前のカードです', '新しいカードを|写すか、\n紙に番号を|書いてください'], stopped: ['使えない|カードです', WRITE], badcard: ['使えない|カードです', WRITE],
    badevent: ['イベントのQRが|正しくありません', TEL], eventstopped: ['このQRは|使えません', TEL], closed: ['受付の|時間外です', WRITE], late: ['7日を|過ぎています', WRITE], other: ['付けられません', WRITE]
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
    if (good.indexOf(x.code) >= 0) { if (shown) last.text = '付きました'; return; }
    if (screen !== 'scan' || (!shown && (paused || x.code === 'dup'))) return;
    // 次の人を写している間に届いた「つかなかった」は、前の人のことだと分かるように出す。
    result(x.code === 'dup' ? 'done' : 'ng', item.no, (shown ? '' : '先ほどの方：|') + w[0], w[1], { id: item.id });
  }
  function failures() { return Object.keys(hist).filter(function (n) { return ['wait', 'cancel', 'dup'].indexOf(hist[n].code) < 0 && good.indexOf(hist[n].code) < 0; }); }
  function already() { return Object.keys(hist).filter(function (n) { return hist[n].code === 'dup'; }).length; }

  // ---------- 読み取り ----------
  function texts(list) {
    var t = Date.now();
    // 写したままのQRを何度も数えない。いちど外れて2秒たてば、また読む。
    Object.keys(seen).forEach(function (k) { if (t - seen[k] > 2000) delete seen[k]; });
    var fresh = list.filter(function (x) { var isNew = !seen[x]; seen[x] = t; return isNew; }), events = list.map(KPCore.fromQr).filter(function (q) { return q && q.type === 'e'; });
    if (events.length > 1) { if (fresh.length) result('warn', '', 'QRが2つ|写っています', '使う紙を1枚だけ|写してください', { next: AGAIN }); return; }
    // 1人読むたびに止まる。2枚いっしょに写っても、1枚ずつ読む。
    for (var i = 0; i < fresh.length && !paused; i++) { lastText = fresh[i]; one(fresh[i]); }
    if (list.length) hint();
  }
  function one(text) {
    var q = KPCore.fromQr(text);
    if (!q) return result('warn', '', '健康ポイントの|QRでは|ありません', screen === 'find' ? 'イベントの紙のQRを|写してください' : 'カードの表のQRを|写してください', { next: AGAIN });
    if (q.type === 'e') {
      if (q.token === token && screen === 'scan') return;
      if (!setEvent(q.token)) return result('ng', '', why.badevent[0], why.badevent[1], { next: AGAIN });
      hello();
      if (screen === 'find') { stopCamera(); return start(); }
      scanView(); var who = ev.role === 'S' ? '世話人' : '参加者';
      return state() === 'open' ? result('ok', who + '用', 'になりました', who + 'のカードだけを|写してください', { next: who + 'を読み取る' }) : result('ng', '', stateText(state()), '紙を確かめてください', { next: AGAIN });
    }
    if (screen === 'find') return result('warn', '', '会員の|カードです', '先に、|イベントの紙のQRを|写してください');
    var card = KPCore.parseCard(q.token); if (!card) return result('ng', '', why.badcard[0], why.badcard[1]);
    loadHist(); var s = state(); if (s !== 'open') return result('ng', card.no, stateText(s), WRITE);
    var old = hist[card.no], had = old && good.indexOf(old.code) >= 0;
    if (had && !(old.role === 'P' && ev.role === 'S')) return result('done', card.no, old.role === 'S' && ev.role === 'P' ? 'もう世話人で|付いています' : why.dup[0], why.dup[1]);
    var item = { id: KPUi.uuid(), t: 'scan', e: token, c: q.token, at: now(), no: card.no, h: histKey };
    hist[card.no] = { id: item.id, role: ev.role, code: 'wait', before: had ? { id: old.id, role: old.role, code: old.code } : null }; saveHist(); push(item);
    result('ok', card.no, '読みました', '', { id: item.id });
  }
  // 会員を読む画面では、結果を出して止まる。ボタンをおすまで、次のカードは読まない。
  function result(kind, no, text, todo, o) { o = o || {}; last = { kind: kind, no: no, text: text, todo: todo || '', id: o.id || '', next: o.next || NEXT, mark: o.mark }; if (screen === 'scan') rest(true); if (!o.quiet) sound(kind === 'ok' || kind === 'ng' ? kind : 'mid'); hint(); refresh(); }
  function rest(on) { paused = on; KPCamera.rest(on); }
  // 写したままのカードを、もう一度読まない（いちど外れて2秒たてば読む）。
  function next() { last = null; seen = {}; if (lastText) seen[lastText] = Date.now(); rest(false); hint(); refresh(); scrollTo(0, 0); var v = document.getElementById('video'); if (v) v.play().catch(function () {}); }
  function ask() { return screen === 'find' ? 'イベントの紙のQRを|写してください' : ev.role === 'S' ? '世話人のカードを|写してください' : count('P') ? '次の人のカードを|写してください' : 'カードを写してください'; }
  function say(t) { var el = document.getElementById('hint'); if (el) { el.replaceChildren.apply(el, T(t)); KPUi.fit(); } }
  function hint() {
    clearTimeout(hintTimer); hintTimer = setTimeout(function next() {
      var tips = ['カードを、少し|離してください', '明るい所で|写してください', '光らないように、|少し傾けてください'], el = document.getElementById('hint');
      if (!el || paused || (screen !== 'scan' && screen !== 'find')) return;
      say(tips[hintNo++ % tips.length]); hintTimer = setTimeout(next, 7000);
    }, 9000);
    say(ask());
  }
  function undo() {
    var no = last && last.no, rec = no && hist[no]; if (!rec || rec.id !== last.id) return;
    screen = 'ask'; stopCamera();
    page({ title: '取り消しますか', mid: h('p.big', null, T(KPCore.formatMember(no) + ' の方の|読み取りを\n取り消します。')),
      acts: [h('button.main', { onclick: function () {
        var item = store.get('q-' + rec.id);
        // 1回も送っていなければ、送らずに消す。送ったかもしれないときは、取り消しを送る。
        if (item && !item.tried) store.del('q-' + rec.id); else push({ id: KPUi.uuid(), t: 'undo', target: rec.id });
        if (rec.before) hist[no] = rec.before; else rec.code = 'cancel';
        saveHist(); last = { kind: 'done', mark: '消', no: no, text: '取り消しました', todo: 'ポイントは、|付いていません', id: '', next: NEXT }; if (rec.before) last.todo = '参加者のポイントに|戻しました'; scan(true);
      } }, 'はい、取り消す'), h('button', { onclick: function () { scan(true); } }, 'いいえ、戻る')] });
  }

  // ---------- 画面 ----------
  function stateText(s) {
    return { open: '', notday: '今日は、このイベントの|日ではありません', early: '受付は|' + KPUi.clock(ev.from) + 'からです', over: '今日の受付は|終わりました', badevent: why.badevent[0], eventstopped: why.eventstopped[0] }[s];
  }
  function band() { return h('div.role.' + ev.role, null, (ev.role === 'S' ? '世話人' : '参加者') + '　' + ev.points + 'ポイント', h('small', null, T(soft(ev.name)))); }
  function pendingText() { var n = queue().length; return n ? h('p.count.wait', null, T('まだ送っていない記録 ' + n + '件')) : null; }
  function start() {
    screen = 'start';
    if (!ev) return page({ title: '世話人の読み取り', mid: [h('p.lead', null, T('イベントの紙のQRを|写してください')), pendingText()], acts: h('button.main', { onclick: find }, 'QRを写す') });
    loadHist();
    var s = shown = state(), today = KPCore.jst(now()).day, day = ev.dates.indexOf(today) >= 0 ? today : ev.dates.filter(function (d) { return d > today; })[0] || ev.dates[ev.dates.length - 1];
    show([band(), h('div.mid', null, h('p', null, T((ev.venue ? soft(ev.venue) + '\n' : '') + KPUi.day(day) + '\n' + KPUi.clock(ev.from) + '〜' + KPUi.clock(ev.to) + 'に|読めます')),
      s === 'open' ? h('ol.steps', null, h('li', null, '「始める」を押す'), h('li', null, 'カメラを「許可」する'), h('li', null, 'カードを1枚ずつ写す')) : h('p.lead', { role: 'alert' }, T(stateText(s))),
      Object.keys(hist).length ? h('p.count', null, h('span', null, '今日読んだ人', h('b', null, String(count('P') + count('S'))), '人')) : null, pendingText()),
    h('div.acts', null, s === 'open' ? h('button.main', { onclick: function () { scan(); } }, '始める') : h('button.main', { onclick: find }, '別のQRを写す')), KPUi.bar()]);
  }
  function camBox() { return h('div.cam', null, h('video', { id: 'video', playsinline: true, muted: true })); }
  function scanView() {
    screen = 'scan';
    var v = document.getElementById('video'), box = v && v.parentNode || camBox();
    show(h('div.scanning', null, band(), box, h('p.count', { id: 'hint' }, T(ask())), h('div', { id: 'live' }), h('div', { id: 'next' }), h('div.row', null, h('button', { onclick: finish }, T('読み取りを|終わる')), h('div', { id: 'undo' })), KPUi.bar()));
    refresh(); var video = document.getElementById('video'); if (video.srcObject) video.play().catch(function () {});
  }
  function refresh() {
    var live = document.getElementById('live'); if (!live) { if (screen === 'finish') finish(); return; }
    var rec = last && last.no && hist[last.no], r = last || { kind: '', no: '', text: '' }, can = screen === 'scan' && paused && rec && last.id && rec.id === last.id && good.indexOf(rec.code) >= 0, n = failures().length;
    live.parentNode.classList.toggle('paused', screen === 'scan' && paused);
    live.replaceChildren.apply(live, [
      last ? h('div.result.' + r.kind, { role: 'status' }, h('span.mark', { 'aria-hidden': 'true' }, r.mark || { ok: '', done: '済', warn: '！', ng: '×' }[r.kind]), h('div', null, r.no && (/^\d+$/.test(r.no) ? h('b', null, KPCore.formatMember(r.no)) : h('b.word', null, r.no)), h('p', null, T(r.text))), r.todo && h('p.todo', null, T(r.todo))) : h('p.tip', null, T('白い枠に|QRを入れてください')),
      screen === 'scan' ? h('p.count', null, h('span', null, '今', h('b', null, String(count(ev.role))), '人'), n ? h('span.bad', null, '付かなかった人 ' + n + '人') : null) : null,
      queue().length > 2 ? pendingText() : null].filter(Boolean));
    var go = document.getElementById('next'); if (go) go.replaceChildren.apply(go, paused ? [h('button.main', { onclick: next }, r.next)] : []);
    // 「終わる」の左はしが動かないよう、取り消しはその右に出す
    var slot = document.getElementById('undo'); if (slot) slot.replaceChildren.apply(slot, can ? [h('button', { onclick: undo }, T('今の人を|取り消す'))] : []);
    KPUi.fit();
  }
  // keep：止まったまま、いまの結果を出しておく（取り消しの画面から戻ったとき）
  async function scan(keep) {
    if (!keep) { last = null; lastText = ''; } seen = {}; rest(!!keep);
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (e) { audio = null; }
    scanView(); await camera();
  }
  async function find() { ev = screen === 'start' ? ev : null; screen = 'find'; last = null; seen = {}; rest(false); show(h('div.scanning', null, h('div.top', null, KPUi.back(function () { stopCamera(); start(); })), camBox(), h('p.count', { id: 'hint' }, T(ask())), h('div', { id: 'live' }), KPUi.bar())); refresh(); await camera(); }
  async function camera() {
    try { await KPCamera.start(document.getElementById('video'), texts); hint(); try { if (navigator.wakeLock) wake = await navigator.wakeLock.request('screen'); } catch (e) { /* 画面が暗くなるだけ */ } }
    catch (e) {
      if (screen !== 'scan' && screen !== 'find') return;
      var denied = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError'); screen = 'nocam';
      var apple = /iPhone|iPad|Macintosh/.test(navigator.userAgent);
      page({ title: 'カメラが使えません', mid: [denied ? [h('p.big', null, T('カメラを「許可」に|してください。')), h('p', null, T(apple ? '「設定」→「アプリ」→|「Safari」→「カメラ」→|「許可」' : 'アドレスの左の印 →|「権限」→「カメラ」→|「許可」'))] : h('p.big', null, T('他のアプリが|カメラを使っていれば、|閉じてください。')),
        h('p', null, T('駄目なときは、|紙に会員番号と|お名前を|書いてください。\n後で付けられます。'))], acts: h('button.main', { onclick: function () { location.reload(); } }, 'もう一度試す') });
    }
  }
  function stopCamera() { clearTimeout(hintTimer); KPCamera.stop(); if (wake) { wake.release().catch(function () {}); wake = null; } }
  function finish() {
    if (screen !== 'finish') stopCamera();
    screen = 'finish'; if (queue().length && !sending) plan(0);
    var left = queue().length, bad = failures();
    page({ title: left ? '送っています…' : 'お疲れさまでした', mid: [
      left ? h('p.notice', { role: 'alert' }, T('まだ送っていない記録が|' + left + '件あります。\n電波のある所で、|この画面を|開いたままに|してください。')) : h('p.big', null, T('全部送りました。\n画面を閉じて|かまいません。')),
      h('p.count', null, h('span', null, '参加者', h('b', null, String(count('P'))), '人'), h('span', null, '世話人', h('b', null, String(count('S'))), '人')),
      totals && !left && totals.p + totals.s !== count('P') + count('S') ? h('p', null, T('他のスマホと合わせて、\n参加者 ' + totals.p + '人・|世話人 ' + totals.s + '人です。')) : null,
      already() ? h('p', null, T('前から付いていた人が|' + already() + '人います。\nこのままで大丈夫です。')) : null,
      bad.length ? h('p.notice', { role: 'alert' }, T('付かなかった人が|' + bad.length + '人います。')) : null],
    acts: [bad.length ? h('button.main', { onclick: missed }, T('付かなかった人を見る')) : null, h('button', { onclick: function () { start(); } }, 'もう一度始める')] });
  }
  function missed() {
    screen = 'missed';
    page({ back: finish, title: '付かなかった人', mid: [h('p', null, T(WRITE + '。')), KPUi.pager(failures().map(function (n) { return h('div.rec', null, h('b', null, KPCore.formatMember(n)), h('p', null, T((why[hist[n].code] || why.other)[0]))); }), 2)] });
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
