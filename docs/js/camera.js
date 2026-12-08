// カメラでQRを続けて読む。使えれば端末の機能、だめなら jsQR（iPhone など）。
var KPCamera = (function () {
  'use strict';
  var stream = null, timer = null, detector = null, frame = 0, running = 0, resting = false, canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });
  async function start(video, onTexts) {
    stop(); var me = ++running;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('nocamera');
    var s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
    if (me !== running) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
    stream = s; video.srcObject = s; video.setAttribute('playsinline', ''); video.muted = true;
    await video.play().catch(function () {});
    detector = null;
    try { if ('BarcodeDetector' in window && (await BarcodeDetector.getSupportedFormats()).includes('qr_code')) detector = new BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { detector = null; }
    loop(me, video, onTexts);
  }
  function stop() { running++; clearTimeout(timer); if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
  // 真ん中の正方形だけを見る。小さなQRも1目3画素以上になる大きさで調べる。
  function byJsQR(video) {
    var w = video.videoWidth, v = video.videoHeight, side = Math.min(w, v), size = Math.min(side, 800);
    canvas.width = canvas.height = size; ctx.drawImage(video, (w - side) / 2, (v - side) / 2, side, side, 0, 0, size, size);
    var code = jsQR(ctx.getImageData(0, 0, size, size).data, size, size, { inversionAttempts: 'dontInvert' });
    return code && code.data ? [code.data] : [];
  }
  async function loop(me, video, onTexts) {
    if (me !== running) return;
    var texts = [];
    try {
      if (!resting && video.readyState >= 2 && video.videoWidth) {
        if (detector) texts = (await detector.detect(video)).map(function (c) { return c.rawValue; }).filter(Boolean);
        // 端末の機能で読めないときも、4回に1回は jsQR で試す。
        if (!texts.length && (!detector || frame++ % 4 === 3)) texts = byJsQR(video);
      }
    } catch (e) { detector = null; }
    if (me !== running) return;
    if (!resting) onTexts(texts);
    timer = setTimeout(loop, 110, me, video, onTexts);
  }
  return { start: start, stop: stop, rest: function (on) { resting = on; }, active: function () { return !!stream && stream.getVideoTracks().some(function (t) { return t.readyState === 'live'; }); } };
})();
