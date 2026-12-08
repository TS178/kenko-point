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
  function phone(plain) {
    var tel = KP_CONFIG.tel;
    return h('footer', null, h('p', null, 'わからないときは'), !plain && h('button.call-mochi', { onclick: function () { KPHelp.open(); } }, h('img', { src: 'img/mochi.jpg', alt: '', width: 64, height: 64 }), 'もちに聞く'), tel ? h('a.tel', { href: 'tel:' + tel.replace(/[^\d+]/g, '') }, h('span', null, KP_CONFIG.telName), h('b', null, tel), h('span', null, 'おすと電話がかかります')) : h('p', null, 'カードの裏の電話番号へ、お電話ください'));
  }
  function show(nodes) { var m = document.getElementById('app'); m.replaceChildren.apply(m, [].concat(nodes).flat(9).filter(Boolean)); scrollTo(0, 0); }
  function back(fn, text) { return h('button.back', { onclick: fn, type: 'button' }, text || '← もどる'); }
  function uuid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    var b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
    return Array.from(b, function (x, i) { return (i === 4 || i === 6 || i === 8 || i === 10 ? '-' : '') + x.toString(16).padStart(2, '0'); }).join('');
  }
  function day(ymd) { var p = ymd.split('/').map(Number), w = '日月火水木金土'[new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay()]; return (p[0] === new Date().getFullYear() ? '' : p[0] + '年') + p[1] + '月' + p[2] + '日（' + w + '）'; }
  function clock(hhmm) { return Number(hhmm.slice(0, 2)) + '時' + (hhmm.slice(2) === '00' ? '' : Number(hhmm.slice(2)) + '分'); }
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === '127.0.0.1')) addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  return { h: h, svg: svg, phone: phone, show: show, back: back, uuid: uuid, day: day, clock: clock };
})();
