// クイズ大会 第 4 版の試作データ（アプリの実装ではない。並び＝読む順番）
// 全問が「絵を見て答える」問題。fig(t) は t=0 が問題、t=1 が答えで、答えは図が動いて証明する。
// belief・pattern・aha・trap は作問基準（docs/strategy/new-games/04-quiz-criteria.md）の確認用。
// basis：ひっかかる根拠。illusion＝有名な錯覚、study＝まちがえる人が多いと調べられている、none＝作った側の見込みだけ
(() => {
  const V4 = globalThis.V4;
  globalThis.V4_MS = 2600; // 答えの図が動く長さ（ミリ秒）
  const P = { word: '言葉の意味の取り違え', premise: '前提のすり替え', view: '視点の固定', amount: '数・量の錯覚', time: '時間・順序の錯覚', self: '自分を主語にしすぎる' };
  const A = { known: '既知の再発見', turn: '視点転換', habit: '自分の癖の自覚', chain: '納得の連鎖' };
  globalThis.QUIZ_V4 = [
    { fig: V4.munker, q: 'しまのうしろのボールは、<br>全部で何色？', options: ['1色', '2色', '3色'], a: 0, trap: 2, why: '全部同じ色！　上のしまの色を、脳が勝手にまぜていました', belief: '見えた色が、ボールの色', pattern: P.premise, aha: A.habit, basis: 'illusion' },
    { fig: V4.can, q: '長いのは、<br>どっち？', options: ['缶の高さ', 'ふちの1周', '同じ'], a: 1, trap: 0, why: '高さはボール3個分。1周は、ボール3.14個分です', belief: '細長い缶だから、高さのほうが長い', pattern: P.amount, aha: A.chain, basis: 'none' },
    { fig: V4.gears, q: 'オレンジを矢印のほうへ<br>回そうとすると？', options: ['3つとも回る', '黄色だけ止まる', 'どれも動かない'], a: 2, trap: 0, why: 'となりどうしは逆に回る。青と黄色がぶつかって、動けません', belief: '歯車は、1つ回せば全部回る', pattern: P.premise, aha: A.chain, basis: 'none' },
    { fig: V4.tables, q: '左の天板の絵を切りぬいて、<br>回して右に重ねると？', options: ['小さくて、すき間ができる', 'ぴったり重なる', '長くて、はみ出す'], a: 1, trap: 2, why: '2つは同じ形。奥にのびると、脳が勝手に長く見つもります', belief: '左のほうが、細長いテーブル', pattern: P.view, aha: A.habit, basis: 'illusion' },
    { fig: V4.contrail, q: 'ビルのうしろを通る飛行機雲。<br>つづきは、どれ？', options: ['A', 'B', 'C'], a: 1, trap: 2, why: 'ビルを消すと一直線。かくれた所を、脳がずらしてつないでいます', belief: 'かくれた所も、目でまっすぐ追える', pattern: P.view, aha: A.habit, basis: 'illusion' },
    { fig: V4.mirrorStep, q: '鏡に、胸まで映っている。<br>後ろに下がると、体は？', options: ['もっと上までしか映らない', 'もっと下まで映る', '変わらず、胸まで'], a: 2, trap: 1, why: '下がっても、映るのは胸まで。今夜、洗面所でためせます', belief: '鏡からはなれれば、全身が映る', pattern: P.view, aha: A.known, basis: 'study' },
    { fig: V4.martini, q: '満タンのちょうど<br>半分の量は、どれ？', options: ['A', 'B', 'C'], a: 2, trap: 0, why: '上ほど広いから。Aは、たった8分の1しか入っていません', belief: '高さが半分なら、量も半分', pattern: P.amount, aha: A.chain, basis: 'none' },
    { fig: V4.spiral, q: '白黒の線を、赤い点から<br>時計回りにたどると？', options: ['元の場所に戻る', 'まん中に着く', '外へ出る'], a: 0, trap: 1, why: 'うずまきではなく、ただの丸が8つ。1周して戻ります', belief: 'うずまきだから、まん中へ進む', pattern: P.premise, aha: A.turn, basis: 'illusion' },
    { fig: V4.coin, q: '銀のコインを、金のまわりで<br>すべらせずに1周転がす。<br>矢印は、何回転する？', options: ['1回転', '2回転', '3回転'], a: 1, trap: 0, why: '半周で、もう1回転。まわりを1周する分が足されます', belief: '同じ大きさだから、1周で1回転', pattern: P.amount, aha: A.turn, basis: 'study' },
    { fig: V4.moon, q: '地球がこの大きさなら、<br>月があるのは？', options: ['A', 'B', 'C（画面の外）'], a: 2, trap: 0, why: '地球30個ぶん先。教科書の絵は、近づけてかいてあります', belief: '月は、地球のすぐとなりにある', pattern: P.view, aha: A.turn, basis: 'none' },
    { fig: V4.drop, q: '走りながら、ボールを<br>そっとはなす。<br>落ちるのは、地面のどこ？', options: ['A', 'B', 'C'], a: 2, trap: 1, why: 'ボールも、走る速さで前へ進みつづけます', belief: 'はなした物は、真下に落ちる', pattern: P.view, aha: A.turn, basis: 'study' },
    { fig: V4.kanizsa, q: '三角形は、<br>いくつかいてある？', options: ['0こ', '1こ', '2こ'], a: 0, trap: 2, why: '欠けた丸と、V字だけ。三角形は、脳がかき足していました', belief: '見えているなら、かいてある', pattern: P.premise, aha: A.habit, basis: 'illusion' },
    { fig: V4.pizza, q: 'このピザ、<br>広いのはどっち？', options: ['耳（茶色い所）', '具（黄色い所）', '同じ'], a: 0, trap: 1, why: '耳が52%。外側ほど、1周が長いからです', belief: '目立つまん中のほうが、広い', pattern: P.amount, aha: A.chain, basis: 'none' },
    { fig: V4.cats, q: '大きくかいてあるネコは、<br>どっち？', options: ['A', 'B', '同じ'], a: 2, trap: 1, why: 'ならべると同じ。遠い物は大きいはず、と脳が足していました', belief: '奥のネコのほうが大きい', pattern: P.view, aha: A.habit, basis: 'illusion' },
    { fig: V4.tube, q: '真上から見た図。<br>くだを出たボールは、<br>どう転がる？', options: ['A', 'B', 'C'], a: 1, trap: 0, why: '曲げていたのは、くだのかべ。出たら、まっすぐです', belief: '曲がってきたから、まだ曲がる', pattern: P.time, aha: A.chain, basis: 'study' },
    { fig: V4.cake, q: 'バウムクーヘン、<br>大きいのは？', options: ['上', '下', '同じ'], a: 0, trap: 1, why: '重ねると、上がはみ出す。となり合うはしだけで比べていました', belief: '下のほうが、横に長い', pattern: P.amount, aha: A.habit, basis: 'illusion' },
    { fig: V4.salon, q: '美容室で、前を見たところ。<br>いま、何時？', options: ['1時50分', '2時10分', '10時10分'], a: 2, trap: 0, why: '見ていたのは、鏡の中の時計。看板のCUTも、逆さまです', belief: '見えている時計を、そのまま読めばいい', pattern: P.view, aha: A.turn, basis: 'none' },
    { fig: V4.ramps, q: 'つるつるの坂で、<br>同時にボールをはなす。<br>先にゴールするのは？', options: ['まっすぐな坂', 'へこんだ坂', '同時'], a: 1, trap: 0, why: '遠回りでも、先に急な坂でスピードに乗ったほうが早い', belief: 'いちばん短い道が、いちばん早い', pattern: P.time, aha: A.chain, basis: 'study' },
    { fig: V4.wateringCan, q: '水を入れつづけると、<br>どこまでたまる？', options: ['A', 'B', 'C'], a: 1, trap: 0, why: '口の先の高さで、あふれ出す。上の部分は、使えません', belief: '入れ物は、ふちまで入る', pattern: P.view, aha: A.chain, basis: 'none' },
    { fig: V4.checker, q: '画面の色が、★のマスと<br>同じなのは？', options: ['A', 'B', 'C'], a: 0, trap: 2, why: '影の中だから本当は白いはず、と脳が明るく直していました', belief: '★は、白いほうのマス', pattern: P.premise, aha: A.habit, basis: 'illusion' },
    { fig: V4.mirrorFace, q: '鏡に映った自分の顔を、<br>指でなぞった。かいた顔の、<br>たての長さは？', options: ['本物と同じ', '本物より長い', '本物の半分'], a: 2, trap: 0, why: '鏡は、自分と「鏡の中の顔」のちょうど真ん中にあるからです', belief: '鏡の顔は、本物と同じ大きさ', pattern: P.self, aha: A.known, basis: 'study' },
    { fig: V4.rings, q: '赤い輪だけを切ると、<br>青と黄色は？', options: ['はなれる', 'つながったまま', '絵では分からない'], a: 0, trap: 1, why: '青は黄色に、のっているだけ。赤だけが2つをとめていました', belief: '1つ切っても、残りはつながっている', pattern: P.premise, aha: A.turn, basis: 'none' },
  ].map((x, i) => ({ id: `X-${String(i + 1).padStart(2, '0')}`, ...x }));
})();
