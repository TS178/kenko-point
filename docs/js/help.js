// 画面の下の「わからない」で開く案内。決まった質問と答えだけで、どこにもつながない。
var KPHelp = (function () {
  'use strict';
  var h = KPUi.h, T = KPUi.T, box = null, lists = {
    member: [
      ['ポイントを見るには', ['スマホのカメラで、|カードの表のQRを|写します。', '出てきた文字を押すと、|ポイントが出ます。']],
      ['景品と交換するには', ['「景品と交換する」を|押します。', '欲しい景品を|選びます。', 'カードの裏の、|4つの数字を|入れます。', '受付番号が出たら、|完了です。']],
      ['確認番号が|分からない', ['カードの裏に|書いてある、|4つの数字です。', '見つからないときは、|お電話ください。']],
      ['番号を間違えた', ['「消す」か|「番号を入れ直す」を|押して、|もう一度|入れてください。', '5回間違えると、|交換が止まります。|お電話ください。', 'ポイントは、|なくなりません。']],
      ['ポイントが|付いていない', ['会場の電波が悪いと、|後から付くことが|あります。', '次の日になっても|付かないときは、|お電話ください。']],
      ['景品の届け先は？', ['申請書に書いた|住所へ送ります。', '引っ越した方は、|お電話ください。']],
      ['申し込みを|やめたい', ['受付番号を見ながら、|お電話ください。', '受付番号は、|「これまでの記録を|見る」にも出ます。']],
      ['カードをなくした', ['お電話ください。|新しいカードを|作ります。', 'ポイントは、|そのまま|引き継げます。']]
    ],
    scan: [
      ['読み取り方', ['カードの表のQRを、|白い枠に入れます。', '音がして、|番号と結果が出ます。', '「次の人を読み取る」を|押すと、|次のカードを|読めます。']],
      ['カードが読めない', ['カードを、|少し離してください。', '光っているときは、|少し傾けてください。', 'それでも駄目なら、|紙に会員番号と|お名前を|書いてください。|後で付けられます。']],
      ['「済」が出た', ['その方には、もう|ポイントが|付いています。', 'このままで|大丈夫です。', '「次の人を読み取る」を|押してください。']],
      ['「×」が出た', ['ポイントは、|付いていません。', '紙に会員番号と|お名前を書いて、|担当へ渡してください。|後で付けられます。']],
      ['世話人の付け方', ['「次の人を読み取る」を|押します。', 'オレンジの|「世話人用」の紙の|QRを写します。', '画面の上が|オレンジになったら、|世話人のカードを|写します。']],
      ['間違えて読んだ', ['読んだすぐ後なら、|「今の人を取り消す」を|押します。', '次の人を読んだ後なら、|紙に番号を書いて、|担当へ渡してください。']],
      ['カードを忘れた人|がいる', ['紙に、お名前と、|分かれば会員番号を|書いてください。', '担当が、|後で付けます。']],
      ['電波がない', ['電波がなくても、|読み取れます。', '終わったら、|電波のある所で、|この画面を|もう一度|開いてください。|自動で送ります。', '7日を過ぎると、|付けられません。']],
      ['カメラが|使えない', 'cam'],   // スマホの種類で変わるので、js/camguide.js が作る
      ['終わり方', ['「読み取りを終わる」を|押します。', '「全部送りました」が|出たら、|画面を閉じて|かまいません。']]
    ]
  };
  // shots：カメラの答えの「画面で見る」を開いているとき
  // 電話は、質問の一覧の最後のページ（「次へ」でめくった先）と、「お電話ください」と書いてある答えにだけ出す。
  function draw(kind, item, shots) {
    var top = function (fn) { return h('div.top', null, KPUi.back(fn)); }, cam = item && item[1] === 'cam' && KPCamGuide.forHelp();
    if (item) {
      var call = !cam && item[1].some(function (t) { return t.indexOf('電話') >= 0; });
      box.replaceChildren(h('div.screen', null, top(function () { if (shots) draw(kind, item); else draw(kind); }), h('h1', null, T(shots ? '画面で見る' : item[0])), h('div.mid', null, shots ? KPCamGuide.pictures(cam) : cam ? KPCamGuide.list(cam, function () { draw(kind, item, true); }) : h(item[1].length > 1 ? 'ol.answer.same' : 'ul.answer.same', null, item[1].map(function (t) { return h('li', null, T(t)); }))), h('footer.bar', null, call && KPUi.telLink('ask-tel', function () { return '電話で聞く'; }), h('button.main', { onclick: close }, '分かりました'))));
    } else {
      // 電話の欄は、最後のページ以外では見えなくするだけにして、「前へ」「次へ」の場所を動かさない
      var foot = h('footer.bar', null, KPUi.telLink('ask-tel', function (tel) { return '電話 ' + tel; })), list = KPUi.pager(lists[kind].map(function (x) { return h('button.ask-item', { onclick: function () { draw(kind, x); } }, T(x[0])); }), 4);
      list.onturn = function (last) { foot.style.visibility = last ? '' : 'hidden'; };
      box.replaceChildren(h('div.screen', null, top(close), h('p.ask', null, T('知りたいことを|押してください')), list, foot));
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
