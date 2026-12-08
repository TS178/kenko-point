// 「もち」の案内。決まった質問と答えだけで、どこにもつながない。
var KPHelp = (function () {
  'use strict';
  var h = KPUi.h, box = null, lists = {
    member: [
      ['ポイントを見るには', ['スマホのカメラで、カードの表のQRを写します。', '出てきた文字をおすと、ポイントが出ます。']],
      ['景品と交換するには', ['「景品と交換する」をおします。', 'ほしい景品をえらびます。', 'カードの裏の、4つの数字を入れます。', '受付番号が出たら、できあがりです。']],
      ['確認番号がわからない', ['カードの裏に書いてある、4つの数字です。', '見つからないときは、下の番号へお電話ください。']],
      ['番号をまちがえた', ['「番号を入れなおす」か「消す」をおして、もう一度入れてください。', '5回まちがえると、交換が止まります。止まったら、お電話ください。ポイントはなくなりません。']],
      ['ポイントがついていない', ['会場の電波が悪いと、あとからつくことがあります。', '次の日になってもつかないときは、お電話ください。']],
      ['景品のとどけ先は？', ['申請書に書いた住所へ送ります。', '引っ越した方は、お電話ください。']],
      ['申しこみをやめたい', ['受付番号を見ながら、お電話ください。', '受付番号は「これまでの記録を見る」にも出ます。']],
      ['カードをなくした', ['お電話ください。新しいカードを作ります。', 'ポイントは、そのまま引き継げます。']]
    ],
    scan: [
      ['読み取りのしかた', ['カードの表のQRを、白いわくに入れます。', '音がして、番号と結果が出ます。', '「次の人を読み取る」をおすと、次のカードを読めます。']],
      ['カードが読めない', ['カードを、少しはなしてください。', '光っているときは、少しかたむけてください。', 'それでもだめなら、紙に会員番号とお名前を書いてください。あとでつけられます。']],
      ['「済」が出た', ['その方には、もうポイントがついています。', 'このままで、だいじょうぶです。', '「次の人を読み取る」をおしてください。']],
      ['「×」が出た', ['ポイントは、ついていません。', '紙に会員番号とお名前を書いて、担当へわたしてください。あとでつけられます。']],
      ['世話人のつけかた', ['「次の人を読み取る」をおします。', 'オレンジの「世話人用」の紙のQRを写します。', '画面の上がオレンジになったら、世話人のカードを写します。']],
      ['まちがえて読んだ', ['読んだすぐあとなら「いまの人を取り消す」をおします。', '次の人を読んだあとなら、紙に番号を書いて、担当へわたしてください。']],
      ['カードを忘れた人がいる', ['紙に、お名前と、わかれば会員番号を書いてください。', '担当が、あとでつけます。']],
      ['電波がない', ['電波がなくても、読み取れます。', 'おわったら、電波のあるところで、この画面をもう一度ひらいてください。自動で送ります。', '7日をすぎると、つけられません。']],
      ['カメラがうごかない', ['カメラを使ってよいか聞かれたら「許可」をおします。', '画面をとじて、紙のQRをもう一度写してください。']],
      ['おわりかた', ['「読み取りをおわる」をおします。', '「ぜんぶ送りました」が出たら、画面をとじてかまいません。']]
    ]
  };
  function face() { return h('img.mochi', { src: 'img/mochi.jpg', alt: '', width: 88, height: 88 }); }
  function draw(kind, item) {
    var say = function (t) { return h('div.say', null, face(), h('p', null, t)); };
    box.replaceChildren.apply(box, item
      ? [KPUi.back(function () { draw(kind); }, '← 質問にもどる'), say(item[0]), h(item[1].length > 1 ? 'ol.answer' : 'ul.answer', null, item[1].map(function (t) { return h('li', null, t); })), h('button.main', { onclick: close }, 'わかりました'), KPUi.phone(true)]
      : [KPUi.back(close), say('もちです。知りたいことを おしてください'), lists[kind].map(function (x) { return h('button.ask-mochi', { onclick: function () { draw(kind, x); } }, x[0]); }), KPUi.phone(true)].flat(9));
    box.scrollTop = 0;
  }
  function open() {
    if (box) return;
    box = h('div.help', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'もちの案内' }); document.body.append(box); document.getElementById('app').inert = true; document.body.classList.add('helping');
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
