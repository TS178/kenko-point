// 画面の下の「わからない」で開く案内。決まった質問と答えだけで、どこにもつながない。
var KPHelp = (function () {
  'use strict';
  // 答えの1行は「文」か「[文, 図の名前]」。図は js/shots.js（カメラは js/camguide.js）。図のある答えには「画面で見る」を出す。
  // 会員の答えは、全部に図を付ける（phone.mjs で確かめる）。
  var h = KPUi.h, T = KPUi.T, box = null, lists = {
    member: [
      ['ポイントを見るには', [['スマホのカメラで、|カードの表のQRを|写します。', 'mQr'], ['出てきた文字を押すと、|ポイントが出ます。', 'mLink']]],
      ['景品を見るには', [['「景品を見る」を|押します。', 'mHome'], ['交換できる景品と、|あと何ポイントかが|出ます。', 'mPrizes']]],
      ['景品と交換するには', [['会場の世話人か、|役場の窓口で、|カードを見せます。', 'mHand'], ['カードを写すと、|ポイントが減ります。|そのまま、|景品を|受け取ります。', 'mTraded']]],
      ['ポイントが|付いていない', [['「これまでの記録を|見る」を押します。', 'mHomeLog'], ['付いていれば、|「＋1」と出ます。', 'mLogPt'], '電波が悪いと、|後から付くことが|あります。|次の日も付かなければ、|お電話ください。']],
      ['交換を|取り消したい', [['受け取ってすぐなら、|その場で、|世話人か窓口に|言ってください。', 'mHand'], 'あとからは、|景品を持って、|役場の窓口へ|お越しください。', ['受付番号は、|「これまでの記録を|見る」に出ます。', 'mLog']]],
      ['カードをなくした', [['お電話ください。|新しいカードを|作ります。', 'mNewCard'], ['ポイントは、|そのまま|引き継げます。', 'mKeep']]]
    ],
    scan: [
      ['カメラが|使えない|（許可・権限）', 'cam'],   // 問い合わせが多いので先頭に。スマホの種類で変わるので、js/camguide.js が作る
      ['読み取り方', [['カードの表のQRを、|白い枠に入れます。', 'sFrame'], ['音がして、|番号と結果が出ます。', 'sOk'], ['「次の人を読み取る」を|押すと、|次のカードを|読めます。', 'sNext']]],
      ['カードが読めない', [['カードを、|少し離してください。', 'sFar'], '光っているときは、|少し傾けてください。', ['それでも駄目なら、|紙に会員番号と|お名前を|書いてください。|後で付けられます。', 'sPaper']]],
      ['「済」が出た', [['その方には、もう|ポイントが|付いています。', 'sDone'], 'このままで|大丈夫です。', ['「次の人を読み取る」を|押してください。', 'sNext']]],
      ['「×」が出た', [['ポイントは、|付いていません。', 'sNg'], ['紙に会員番号と|お名前を書いて、|担当へ渡してください。|後で付けられます。', 'sPaper']]],
      ['世話人の付け方', [['「次の人を読み取る」を|押します。', 'sNext'], ['オレンジの|「世話人用」の紙の|QRを写します。', 'sPaperS'], ['画面の上が|オレンジになったら、|世話人のカードを|写します。', 'sOrange']]],
      ['景品の渡し方', [['景品の紙の|QRを写します。', 'sPrizeQr'], ['上の帯に|景品の名前が|出たら、|「始める」を|押します。', 'sPrizeBand'], ['カードを写して、|「交換しました」が|出たら、|景品を渡します。', 'sTraded']]],
      ['景品で|「×」が出た', [['景品は、|渡さないで|ください。', 'sShort'], '足りないときは、|あと何ポイントかを|伝えます。', '「届いたか|分かりません」は、|「もう一度送る」を|押します。']],
      ['間違えて読んだ', [['読んだすぐ後なら、|「今の人を取り消す」を|押します。', 'sUndo'], '景品のときは、|景品を返して|もらってください。', ['次の人を読んだ後なら、|紙に番号を書いて、|担当へ渡してください。', 'sPaper']]],
      ['カードを忘れた人|がいる', [['紙に、お名前と、|分かれば会員番号を|書いてください。', 'sPaper'], '担当が、|後で付けます。']],
      ['電波がない', ['ポイントは、|電波がなくても、|読み取れます。', '電波のある所で、|この画面を開くと、|自動で送ります。', '7日を過ぎると、|付けられません。', '景品の交換は、|電波のある所|だけです。']],
      ['終わり方', [['「読み取りを終わる」を|押します。', 'sFinish'], ['「全部送りました」が|出たら、|画面を閉じて|かまいません。', 'sSent']]]
    ]
  };
  function text(a) { return [].concat(a)[0]; }
  // 答えのうち図のある行（番号は答えの番号のまま）
  function shotsOf(item) { return item[1].map(function (a, i) { a = [].concat(a); return { t: a[0], p: a[1] || '', n: i + 1 }; }).filter(function (s) { return s.p && KPShots.has(s.p); }); }
  // shots：答えの「画面で見る」を開いているとき
  // 電話は、質問の一覧の後に足した最後のページ（電話だけ）と、「お電話ください」と書いてある答えにだけ出す。
  function draw(kind, item, shots) {
    var top = function (fn) { return h('div.top', null, KPUi.back(fn)); }, cam = item && item[1] === 'cam' && KPCamGuide.forHelp();
    if (item) {
      var pics = cam ? [] : shotsOf(item), look = function () { draw(kind, item, true); }, call = !cam && item[1].some(function (a) { return text(a).indexOf('電話') >= 0; });
      var mid = shots ? (cam ? KPCamGuide.pictures(cam) : KPShots.pictures(pics)) : cam ? KPCamGuide.list(cam, look) : [h(item[1].length > 1 ? 'ol.answer.same' : 'ul.answer.same', null, item[1].map(function (a) { return h('li', null, T(text(a))); })), pics.length ? h('button.look', { type: 'button', onclick: look }, '画面で見る') : null];
      box.replaceChildren(h('div.screen', null, top(function () { if (shots) draw(kind, item); else draw(kind); }), h('h1', null, T(shots ? '画面で見る' : item[0])), h('div.mid', null, mid), h('footer.bar', null, call && KPUi.telLink('ask-tel', function () { return '電話で聞く'; }), h('button.main', { onclick: close }, '分かりました'))));
    } else {
      // 質問をめくり終わった後のページは、電話だけ（上の「知りたいことを押してください」も隠す）
      var ask = h('p.ask', null, T('知りたいことを|押してください')), tel = h('div.call-only', null, KPUi.call()); tel.alone = true;
      var list = KPUi.pager(lists[kind].map(function (x) { return h('button.ask-item', { onclick: function () { draw(kind, x); } }, T(x[0])); }).concat(tel), 4);
      list.onturn = function (last) { ask.style.visibility = last ? 'hidden' : ''; };
      box.replaceChildren(h('div.screen', null, top(close), ask, list));
    }
    box.scrollTop = 0; KPUi.fit();
  }
  function open() {
    if (box) return;
    box = h('div.help', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'わからないときの案内' }); document.body.append(box); document.getElementById('app').inert = true; document.body.classList.add('helping');
    history.pushState(history.state, ''); draw(document.body.className.indexOf('scan') >= 0 ? 'scan' : 'member'); dispatchEvent(new CustomEvent('kp-help', { detail: true })); box.querySelector('button').focus({ preventScroll: true });
  }
  function close() { history.back(); }
  // 端末の「戻る」でも、案内だけを閉じる。
  addEventListener('popstate', function (e) {
    if (!box) return;
    e.stopImmediatePropagation(); box.remove(); box = null; document.getElementById('app').inert = false; document.body.classList.remove('helping'); dispatchEvent(new CustomEvent('kp-help', { detail: false }));
  });
  return { open: open };
})();
