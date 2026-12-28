// 健康ポイントの共通の決まり（番号・QR・日付）。shared/core.js が元。写し先は直さない。
// 署名の計算（hmac）は、使う側が「32バイトの配列を返す関数」を渡す。
var KPCore = (function () {
  'use strict';
  var ALPHA = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  var DAMM = ['0317598642', '7092154863', '4206871359', '1750983426', '6123045978', '3674209581', '5869720134', '8945362017', '9438617205', '2581436790'];
  var MAX_SERIAL = 99999, MAX_POINTS = 999;
  var COLUMNS = ['通番', '記録ID', '種別', '記録日時', '読取日時', '会員番号', 'カード版', 'ポイント', 'イベントID', '開催日', 'イベント名', '会場', '役割', '数え方', '端末', '景品ID', '景品名', '受付番号', '元の記録ID', '理由', '印'];

  function nfkc(s) { return String(s === null || s === undefined ? '' : s).normalize('NFKC'); }
  function pad(n, len) { n = String(n); while (n.length < len) n = '0' + n; return n; }

  // ---- 会員番号 ----
  function damm(digits) { var t = 0; for (var i = 0; i < digits.length; i++) t = Number(DAMM[t][Number(digits[i])]); return t; }
  function memberFromSerial(serial) {
    if (!Number.isInteger(serial) || serial < 1 || serial > MAX_SERIAL) throw new Error('会員番号は1〜99,999番までです。');
    var s = pad(serial, 4);
    return s + damm(s);
  }
  function validMember(no) { return /^\d{5,6}$/.test(no) && !(no.length === 6 && no[0] === '0') && Number(no.slice(0, -1)) >= 1 && damm(no) === 0; }
  function serialOf(no) { return Number(no.slice(0, -1)); }
  // 手書きから入れた番号を整える。正しくなければ空文字。
  function parseMember(text) {
    var s = nfkc(text).replace(/[\s\-‐‑‒–—―−ーｰ_.]/g, '');
    if (!/^\d{2,6}$/.test(s)) return '';
    s = s.replace(/^0+/, '');
    s = pad(s, 5);
    return validMember(s) ? s : '';
  }
  function formatMember(no) { no = String(no || ''); return no.length > 1 ? no.slice(0, -1) + '-' + no.slice(-1) : no; }

  // ---- 文字の変換 ----
  function utf8(text) {
    var s = unescape(encodeURIComponent(String(text))), out = [];
    for (var i = 0; i < s.length; i++) out.push(s.charCodeAt(i));
    return out;
  }
  function fromUtf8(bytes) { var s = ''; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i] & 255); return decodeURIComponent(escape(s)); }
  function b64url(bytes) {
    var out = '';
    for (var i = 0; i < bytes.length; i += 3) {
      var a = bytes[i] & 255, b = i + 1 < bytes.length ? bytes[i + 1] & 255 : 0, c = i + 2 < bytes.length ? bytes[i + 2] & 255 : 0;
      out += B64[a >> 2] + B64[(a & 3) << 4 | b >> 4];
      if (i + 1 < bytes.length) out += B64[(b & 15) << 2 | c >> 6];
      if (i + 2 < bytes.length) out += B64[c & 63];
    }
    return out;
  }
  function fromB64url(text) {
    var out = [], bits = 0, value = 0;
    for (var i = 0; i < text.length; i++) {
      var n = B64.indexOf(text[i]); if (n < 0) throw new Error('読み取れない文字があります。');
      value = (value << 6 | n) & 0xffffff; bits += 6;
      if (bits >= 8) { bits -= 8; out.push(value >> bits & 255); }
    }
    return out;
  }
  function hex(bytes) { var s = ''; for (var i = 0; i < bytes.length; i++) s += pad((bytes[i] & 255).toString(16), 2); return s; }
  function u32(bytes) { return (bytes[0] & 255) * 16777216 + ((bytes[1] & 255) << 16 | (bytes[2] & 255) << 8 | bytes[3] & 255); }
  function same(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
    var diff = 0; for (var i = 0; i < b.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  }

  // ---- 鍵 ----
  function cleanCode(text) { return nfkc(text).toUpperCase().replace(/[\s\-‐‑‒–—―−ーｰ_.]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1'); }
  function parseSecret(text) { var s = cleanCode(text); return s.length === 32 && s.split('').every(function (c) { return ALPHA.indexOf(c) >= 0; }) ? s : ''; }
  function groups(text) { return String(text).replace(/(.{4})(?=.)/g, '$1-'); }
  function keyCheck(kid, hmac) { var s = pad(u32(hmac('check|' + kid)) % 1000000, 6); return s.slice(0, 3) + '-' + s.slice(3); }

  // ---- カード ----
  function cardSig(kid, no, ver, hmac) { return b64url(hmac('card|' + kid + '|' + no + '|' + ver).slice(0, 12)); }
  function makeCard(kid, no, ver, hmac) { return kid + '.' + no + '.' + ver + '.' + cardSig(kid, no, ver, hmac); }
  function parseCard(token) {
    var m = /^(\d{1,2})\.(\d{5,6})\.(\d{1,3})\.([A-Za-z0-9_-]{16})$/.exec(String(token || ''));
    return m && validMember(m[2]) && Number(m[3]) >= 1 ? { kid: m[1], no: m[2], ver: Number(m[3]), sig: m[4] } : null;
  }
  function verifyCard(card, hmac) { return !!card && same(card.sig, cardSig(card.kid, card.no, card.ver, hmac)); }

  // ---- 景品のQR（世話人・職員が読む。景品の名前やポイントは入れず、いまの値をGASに聞く） ----
  function prizeSig(kid, id, hmac) { return b64url(hmac('prize|' + kid + '|' + id).slice(0, 12)); }
  function makePrize(kid, id, hmac) { return kid + '.' + id + '.' + prizeSig(kid, id, hmac); }
  function parsePrize(token) {
    var m = /^(\d{1,2})\.(G\d{2,5})\.([A-Za-z0-9_-]{16})$/.exec(String(token || ''));
    return m ? { kid: m[1], id: m[2], sig: m[3] } : null;
  }
  function verifyPrize(p, hmac) { return !!p && same(p.sig, prizeSig(p.kid, p.id, hmac)); }

  // ---- 日付（文字だけで扱う。形は 2027/06/01） ----
  function dayNumber(ymd) { var p = String(ymd).split(/[\/-]/).map(Number); return Math.round(Date.UTC(p[0], p[1] - 1, p[2]) / 86400000); }
  function dayText(n) { var d = new Date(n * 86400000); return d.getUTCFullYear() + '/' + pad(d.getUTCMonth() + 1, 2) + '/' + pad(d.getUTCDate(), 2); }
  function validDay(ymd) { return /^\d{4}\/\d{2}\/\d{2}$/.test(ymd) && dayText(dayNumber(ymd)) === ymd; }
  // 時刻は日本時間に固定する（スマホの地域の設定に左右されない）。
  function jst(ms) {
    var d = new Date(Number(ms) + 9 * 3600000);
    return { day: d.getUTCFullYear() + '/' + pad(d.getUTCMonth() + 1, 2) + '/' + pad(d.getUTCDate(), 2), time: pad(d.getUTCHours(), 2) + pad(d.getUTCMinutes(), 2), sec: pad(d.getUTCSeconds(), 2) };
  }
  function stamp(ms) { var t = jst(ms); return t.day + ' ' + t.time.slice(0, 2) + ':' + t.time.slice(2) + ':' + t.sec; }

  // ---- イベント ----
  function newEventId(randomBytes, hmac) { var s = ''; for (var i = 0; i < 7; i++) s += ALPHA[randomBytes[i] & 31]; return s + eidCheck(s, hmac); }
  function eidCheck(seven, hmac) { return ALPHA[hmac('eid|' + seven)[0] & 31]; }
  function parseEventId(text, hmac) { var s = cleanCode(text); return /^[0-9A-HJKMNP-TV-Z]{8}$/.test(s) && eidCheck(s.slice(0, 7), hmac) === s[7] ? s : ''; }
  function eventSig(body, hmac) { return b64url(hmac('event|' + body).slice(0, 16)); }
  function makeEvent(kid, ev, role, hmac) {
    var days = ev.dates.map(dayNumber).sort(function (a, b) { return a - b; }), first = days[0], pts = Number(role === 'S' ? ev.pS : ev.pP);
    if (!Number.isInteger(pts) || pts < 1 || pts > MAX_POINTS) throw new Error('ポイントは1〜' + MAX_POINTS + 'にしてください。');
    var list = days.map(function (d) { if (d - first > 1295) throw new Error('開催日は、最初の日から3年半までにしてください。'); return pad((d - first).toString(36), 2); }).join('');
    var body = [kid, ev.id, role, ev.mode, dayText(first).replace(/\//g, ''), list, ev.from, ev.to, pts, b64url(utf8(ev.name + '|' + (ev.venue || '')))].join('.');
    return body + '.' + eventSig(body, hmac);
  }
  function parseEvent(token) {
    var m = /^((\d{1,2})\.([0-9A-HJKMNP-TV-Z]{8})\.([PS])\.([1D])\.(\d{8})\.((?:[0-9a-z]{2})+)\.(\d{4})\.(\d{4})\.(\d{1,3})\.([A-Za-z0-9_-]+))\.([A-Za-z0-9_-]{22})$/.exec(String(token || ''));
    if (!m) return null;
    try {
      var first = m[6].slice(0, 4) + '/' + m[6].slice(4, 6) + '/' + m[6].slice(6), text = fromUtf8(fromB64url(m[11])), cut = text.lastIndexOf('|');
      if (!validDay(first)) return null;
      var base = dayNumber(first), dates = m[7].match(/../g).map(function (x) { return dayText(base + parseInt(x, 36)); });
      return { body: m[1], kid: m[2], id: m[3], role: m[4], mode: m[5], dates: dates, from: m[8], to: m[9], points: Number(m[10]), name: text.slice(0, cut), venue: text.slice(cut + 1), sig: m[12] };
    } catch (e) { return null; }
  }
  function verifyEvent(ev, hmac) { return !!ev && same(ev.sig, eventSig(ev.body, hmac)); }
  // 読んだ時刻が受付の中か。返り値は open／notday／early／over
  function eventState(ev, ms) {
    var t = jst(ms);
    if (ev.dates.indexOf(t.day) < 0) return 'notday';
    return t.time < ev.from ? 'early' : t.time > ev.to ? 'over' : 'open';
  }
  // QRの文字から c=（カード）・e=（イベント）・p=（景品）を取り出す。置き場所（URLの前半）は見ない。
  function fromQr(text) { var m = /#([cep])=([^&\s]+)$/.exec(String(text || '')); return m ? { type: m[1], token: m[2] } : null; }
  function roleName(r) { return r === 'S' ? '世話人' : '参加者'; }
  function modeName(m) { return m === 'D' ? '日ごとに1回' : '全体で1回'; }
  // 年度の計算に使う日
  function effDay(heldDay, recordedAt) { return heldDay || String(recordedAt).slice(0, 10); }

  return {
    ALPHA: ALPHA, COLUMNS: COLUMNS, MAX_SERIAL: MAX_SERIAL, MAX_POINTS: MAX_POINTS, nfkc: nfkc, pad: pad, damm: damm,
    memberFromSerial: memberFromSerial, validMember: validMember, parseMember: parseMember, formatMember: formatMember, serialOf: serialOf,
    utf8: utf8, fromUtf8: fromUtf8, b64url: b64url, fromB64url: fromB64url, hex: hex, same: same,
    cleanCode: cleanCode, parseSecret: parseSecret, groups: groups, keyCheck: keyCheck,
    makeCard: makeCard, parseCard: parseCard, verifyCard: verifyCard, makePrize: makePrize, parsePrize: parsePrize, verifyPrize: verifyPrize,
    dayNumber: dayNumber, dayText: dayText, validDay: validDay, jst: jst, stamp: stamp,
    newEventId: newEventId, parseEventId: parseEventId, makeEvent: makeEvent, parseEvent: parseEvent, verifyEvent: verifyEvent, eventState: eventState,
    fromQr: fromQr, roleName: roleName, modeName: modeName, effDay: effDay
  };
})();
