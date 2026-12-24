// クイズ大会 第 2 版の試作データ（アプリの実装ではない。並び＝読む順番）
// 画像の撮影（render.mjs）と一覧の表示（quiz.html）の両方が同じ中身を使うよう、ここに 1 か所でまとめる。
// file:// で開いても読めるように、ES モジュールではなく普通のスクリプトにしている。
(() => {
  const svg = (w, h, body) =>
    `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
  const range = (n) => Array.from({ length: n }, (_, i) => i);

  // 曜日の「水」と「木」を入れかえてある。1 日を左から 4 列目に置く
  const calendar = () => {
    const head = ['日', '月', '火', '木', '水', '金', '土'];
    const cells = [...Array(3).fill(''), ...range(30).map((i) => i + 1)];
    return `<div class="cal">${head.map((d) => `<b>${d}</b>`).join('')}${cells.map((c) => `<span>${c}</span>`).join('')}</div>`;
  };

  // 大きい「大」を、小さい「犬」で描く
  const bigDai = () => {
    const rows = ['.....#.....', '.....#.....', '.....#.....', '###########', '.....#.....', '....#.#....', '....#.#....', '...#...#...', '..#.....#..', '.#.......#.', '#.........#'];
    return `<div class="dots">${rows.map((r) => `<div>${[...r].map((c) => `<i>${c === '#' ? '犬' : ''}</i>`).join('')}</div>`).join('')}</div>`;
  };

  // 0 ではなく 2 から 9 に置いたえんぴつ
  const ruler = () => {
    const x = (cm) => 14 + cm * 27;
    const ticks = range(11).map((i) => `<line x1="${x(i)}" y1="70" x2="${x(i)}" y2="86" stroke="#1c1a17" stroke-width="2"/><text x="${x(i)}" y="104" font-size="14" text-anchor="middle">${i}</text>`).join('');
    return svg(300, 116, `<rect x="1" y="70" width="298" height="44" fill="#ffecc9" stroke="#1c1a17" stroke-width="2"/>${ticks}
      <rect x="${x(2)}" y="34" width="${x(8) - x(2)}" height="24" fill="#4a74f5" stroke="#1c1a17" stroke-width="2"/>
      <path d="M${x(8)} 34 L${x(9)} 46 L${x(8)} 58 Z" fill="#ffecc9" stroke="#1c1a17" stroke-width="2" stroke-linejoin="round"/>`);
  };

  // 有名な錯視は「同じ長さ」だが、これは本当に下が長い（196 と 216）
  const arrows = (guide) => {
    const line = (y, len, dir) => {
      const l = 150 - len / 2, r = 150 + len / 2, d = 20 * dir;
      return `<path d="M${l} ${y} H${r} M${l + d} ${y - 16} L${l} ${y} L${l + d} ${y + 16} M${r - d} ${y - 16} L${r} ${y} L${r - d} ${y + 16}" fill="none" stroke="#1c1a17" stroke-width="4"/>`;
    };
    const guides = guide ? [52, 248].map((x) => `<line x1="${x}" y1="6" x2="${x}" y2="144" stroke="#ff5b3a" stroke-width="2" stroke-dasharray="5 4"/>`).join('') : '';
    return svg(300, 150, line(40, 196, 1) + line(110, 216, -1) + guides);
  };

  // 左右の小さい四角は同じ色。答えの画像では、同じ色の帯でつなぐ
  const greys = (bridge) => svg(300, 140, `<rect width="150" height="140" fill="#1f1f1f"/><rect x="150" width="150" height="140" fill="#f1f1f1"/>
    ${bridge ? '<rect x="50" y="58" width="200" height="24" fill="#8a8a8a"/>' : ''}
    <rect x="50" y="45" width="50" height="50" fill="#8a8a8a"/><rect x="200" y="45" width="50" height="50" fill="#8a8a8a"/>`);

  const grid = () => {
    const xs = range(7).map((i) => 24 + i * 42), ys = range(5).map((i) => 21 + i * 42);
    return svg(300, 210, `<rect width="300" height="210" fill="#000"/>
      ${xs.map((x) => `<rect x="${x - 5}" width="10" height="210" fill="#8c8c8c"/>`).join('')}${ys.map((y) => `<rect y="${y - 5}" width="300" height="10" fill="#8c8c8c"/>`).join('')}
      ${xs.flatMap((x) => ys.map((y) => `<circle cx="${x}" cy="${y}" r="7" fill="#fff"/>`)).join('')}`);
  };

  // 文字盤ごと右に 90 度かたむいた 3 時。ふだんの位置で読むと 6 時 15 分に見える
  const clock = () => {
    const at = (deg, r) => [110 + r * Math.sin((deg * Math.PI) / 180), 110 - r * Math.cos((deg * Math.PI) / 180)];
    const nums = range(12).map((i) => { const [x, y] = at((i + 1) * 30 + 90, 82); return `<text x="${x}" y="${y + 6}" font-size="17" text-anchor="middle">${i + 1}</text>`; }).join('');
    const hand = (deg, r, w) => { const [x, y] = at(deg, r); return `<line x1="110" y1="110" x2="${x}" y2="${y}" stroke="#1c1a17" stroke-width="${w}" stroke-linecap="round"/>`; };
    return svg(220, 220, `<circle cx="110" cy="110" r="104" fill="#fff" stroke="#1c1a17" stroke-width="4"/>${nums}${hand(180, 42, 8)}${hand(90, 64, 5)}<circle cx="110" cy="110" r="6" fill="#ff5b3a"/>`);
  };

  const map = () => {
    const box = (x, y, t, fill) => `<rect x="${x}" y="${y}" width="76" height="38" rx="6" fill="${fill}" stroke="#1c1a17" stroke-width="2"/><text x="${x + 38}" y="${y + 25}" font-size="16" text-anchor="middle">${t}</text>`;
    return svg(300, 210, `<rect width="300" height="210" fill="#e7f3df"/><path d="M122 0 V210 M0 105 H244" stroke="#fff" stroke-width="16"/>
      ${box(84, 86, '駅', '#ffd23f')}${box(84, 10, '公園', '#fff')}${box(172, 86, 'パン屋', '#fff')}${box(84, 162, '学校', '#fff')}${box(2, 86, '銀行', '#fff')}
      <path d="M212 32 H252 M244 24 L254 32 L244 40" fill="none" stroke="#1c1a17" stroke-width="3"/><text x="272" y="38" font-size="15" text-anchor="middle">北</text>`);
  };

  const bars = () => {
    const bar = (x, h, n, t, fill) => `<rect x="${x}" y="${170 - h}" width="60" height="${h}" fill="${fill}" stroke="#1c1a17" stroke-width="2"/><text x="${x + 30}" y="${164 - h}" font-size="13" text-anchor="middle">${n}個</text><text x="${x + 30}" y="190" font-size="15" text-anchor="middle">${t}</text>`;
    return svg(300, 200, `${bar(25, 140, 80, 'プリン', '#ffd23f')}${bar(120, 95, 100, 'ケーキ', '#ff9cc2')}${bar(215, 50, 120, 'だんご', '#2bb3a3')}<line x1="8" y1="170" x2="292" y2="170" stroke="#1c1a17" stroke-width="3"/>`);
  };

  const trees = (mark) => `<div class="trees">${range(12).map((i) => ([2, 9].includes(i) ? `<span class="${mark ? 'hit' : ''}">本</span>` : '<span>木</span>')).join('')}</div>`;
  const note = (...lines) => `<div class="note">${lines.join('<br>')}</div>`;

  // q：問題文（HTML） / fig：図 / figAnswer：答えの画像でだけ使う図
  // options：文字か { t, css }。並び順も仕掛けのうちなので混ぜない / a：正解の位置（0 始まり）
  globalThis.QUIZ = [
    { id: 'V-01', q: 'このカレンダーで、<br>15日は何曜日？', fig: calendar(), options: ['木曜日', '水曜日', '金曜日'], a: 0, why: '曜日の「水」と「木」が、入れかわっています', trick: '思いこみ' },
    { id: 'V-02', q: '色が青いボタンは、どれ？', options: [{ t: '青', css: 'background:#d93636;color:#fff' }, { t: '青いボタン', css: 'background:#ffd23f' }, { t: '赤', css: 'background:#2f5be0;color:#fff' }], a: 2, aText: 'いちばん下（「赤」と書いてあるボタン）', why: '聞いたのは色。字は読まなくてよかったんです', trick: '字と見た目のずれ' },
    { id: 'V-03', q: 'このラーメンを食べると、<br>いくら？', fig: '<div class="poster"><span>開店セール</span><b>ラーメン</b><strong>0円！</strong><small>※見るだけの場合。食べると900円</small></div>', options: ['900円', '0円', '450円'], a: 0, why: '0円なのは「見るだけ」。小さい字に書いてあります', trick: '小さい字' },
    { id: 'V-04', q: '本当にあることわざは、<br>どれ？', options: ['大も歩けば棒に当たる', '猿も木から落ちる', '右の上にも三年'], a: 1, why: '「大」も歩けば、「右」の上にも。1字ちがいます', trick: '似た字' },
    { id: 'V-05', q: '小さい四角の色が<br>こいのは、どっち？', fig: greys(false), figAnswer: greys(true), options: ['左', '右', '同じ'], a: 2, why: 'つなげてみると、同じ色。まわりの色のせいです', trick: '目の錯覚' },
    { id: 'V-06', q: '6階にいます。<br>すぐ上の階へ行くボタンは？', fig: `<div class="lift">${[8, 9, 5, 6, 3, 4, 1, 2].map((n) => `<span>${n}</span>`).join('')}</div>`, options: ['8', '7', '5'], a: 0, why: '7を押そうにも、7のボタンがありません。6の次は8です', trick: '思いこみ' },
    { id: 'I-17', q: 'いちばん大きい「字」は、<br>どれ？', options: [{ t: 'アリ', css: 'font-size:46px;line-height:1.1' }, 'ゾウ', { t: 'クジラ', css: 'font-size:10px' }], a: 0, why: '聞いたのは「字」の大きさ。動物ではありません', trick: '字と見た目のずれ' },
    { id: 'V-07', q: 'この文に、まちがいはある？', fig: note('はやく ねないと', 'と、あした ねむい。'), options: ['ない', '1つある', '2つある'], a: 1, why: '「と」が2回。行の終わりと、次の行の頭です', trick: '読みとばし' },
    { id: 'V-08', q: 'えんぴつの長さは、<br>何センチ？', fig: ruler(), options: ['7センチ', '8センチ', '9センチ'], a: 0, why: '左のはしは「2」。9から2を引いて、7センチ', trick: '思いこみ' },
    { id: 'V-09', q: '<span class="huge">正しい計算</span><span class="tiny">ではない</span><br>のは、どれ？', options: ['3＋4＝7', '6＋2＝9', '5＋5＝10'], a: 1, why: '「ではない」が、小さくかくれていました', trick: '小さい字' },
    { id: 'V-10', q: '「木」は、何本？', fig: trees(false), figAnswer: trees(true), options: ['10本', '11本', '12本'], a: 0, why: '「本」が2つ、まざっています', trick: '似た字' },
    { id: 'V-11', q: '「おはよう」の返事が<br>来たのは？', fig: '<div class="chat"><em>今日</em><p class="me"><small>7:02</small><span>おはよう</span></p><p><span>おはよう！</span><small>19:05</small></p></div>', options: ['3分後', 'その日の夜', '次の日'], a: 1, why: '7:02と19:05。12時間たっています', trick: '思いこみ' },
    { id: 'V-12', q: '横線が長いのは、<br>どっち？', fig: arrows(false), figAnswer: arrows(true), options: ['上', '下', '同じ'], a: 1, why: '「目の錯覚で、本当は同じ」と思いましたね？　本当に下が長いです', trick: '目の錯覚' },
    { id: 'V-13', q: '2＋3は？', options: ['4', '6', { t: '5', css: 'background:#e6e2da;color:#aaa49a;border-color:#c9c3b8;box-shadow:none' }], a: 2, why: '押せないとは、だれも言っていません', trick: '画面のお約束' },
    { id: 'V-14', q: 'あなたの番号は、<br>何番？', fig: '<div class="ticket"><small>番号札</small><b>89</b><small>お呼びするまでお待ちください</small></div>', options: ['68番', '89番', '86番'], a: 1, why: '札がさかさま。まわりの字も、ひっくり返っています', trick: '思いこみ' },
    { id: 'I-15', q: '答えのボタンのうち、<br>いちばん下にあるのは、どれ？', options: ['これが、いちばん下', 'まん中です', 'わたしは、いちばん上'], a: 2, why: '見るのは場所。名札にだまされました', trick: '字と見た目のずれ' },
    { id: 'V-15', q: 'かみの毛を切ってもらう<br>お店は？', options: ['びょういん', 'びよういん', 'びょうにん'], a: 1, why: '「よ」が大きいほう。「びょういん」は、お医者さん', trick: '似た字' },
    { id: 'V-16', q: 'いちばん多く売れたのは？', fig: bars(), options: ['プリン', 'ケーキ', 'だんご'], a: 2, why: '数字を見ると120個。棒の長さがデタラメです', trick: '思いこみ' },
    { id: 'V-17', q: '正解は、この文に<br>かくれています。', fig: note('まずは、深呼吸。', 'ん？ と思っても、', 'なやまないで。', 'かならず解けます。'), options: ['上のボタン', 'まん中のボタン', '下のボタン'], a: 1, why: '行の頭をたてに読むと「まんなか」', trick: '読みとばし' },
    { id: 'V-18', q: '大きい「大」は、<br>何の字でできている？', fig: bigDai(), options: ['犬', '大', '太'], a: 0, why: '点は右上。「犬」が集まっていました', trick: '似た字' },
    { id: 'V-19', q: '駅の北にあるのは？', fig: map(), options: ['公園', 'パン屋', '学校'], a: 1, why: '右上の矢印を見ると、北は右。上とはかぎりません', trick: '思いこみ' },
    { id: 'I-16', q: '文字のまちがいが<br>ないのは、どれ？', options: ['おはようごさいます', 'おやすみなさいませ', 'ありがとうごいざます'], a: 1, why: 'よく見ると「ごさいます」と「ごいざます」', trick: '読みとばし' },
    { id: 'V-20', q: '<span class="huge">いちばん大きい数</span><span class="tiny">の1つ下</span><br>は、どれ？', options: ['12', '98', '45'], a: 2, why: '「の1つ下」が、小さく書いてあります。98の下は45', trick: '小さい字' },
    { id: 'V-21', q: 'いくら安くなった？', fig: '<div class="poster sale"><b>大特価 SALE!!</b><s>1,980円</s><strong>1,980円</strong></div>', options: ['0円', '500円', '1,000円'], a: 0, why: '赤くて大きい字になっただけです', trick: '思いこみ' },
    { id: 'V-22', q: '投票を「正」の字で<br>数えました。ねこは何票？', fig: '<div class="tally"><span>いぬ</span><b>正正下</b><span>ねこ</span><b>正止正</b></div>', options: ['13票', '14票', '15票'], a: 1, why: 'まん中は「止」。ここだけ4画です', trick: '似た字' },
    { id: 'V-23', q: '線が交わるところに、<br>黒い丸はいくつ？', fig: grid(), options: ['0個', '5個', '10個以上'], a: 0, why: '丸は全部、白。黒いのは目の錯覚です', trick: '目の錯覚' },
    { id: 'I-18', q: 'この文の中の「の」の数は、<br>いくつ？', options: ['3つ', '4つ', '5つ'], a: 2, why: '「この」の「の」も、「」の中の「の」も数えます', trick: '読みとばし' },
    { id: 'V-24', q: 'この時計は、何時？', fig: clock(), options: ['3時', '6時15分', '9時'], a: 0, why: '数字ごと、かたむいています。短い針は3、長い針は12', trick: '思いこみ' },
    { id: 'V-25', q: 'いちばん近いのは？', fig: '<div class="sign"><span>コンビニ</span><b>2<small>km</small></b><span>公園</span><b>700<small>m</small></b><span>駅</span><b>5<small>km</small></b></div>', options: ['コンビニ', '公園', '駅'], a: 1, why: '公園だけ「メートル」。ほかは「キロ」です', trick: '小さい字' },
    { id: 'V-26', q: '1から9のうち、この画面の<br>どこにもない数字は？', fig: `<div class="scatter">${[3, 8, 1, 6, 9, 2, 5].map((n) => `<span>${n}</span>`).join('')}</div>`, options: ['4', '7', 'そんな数字はない'], a: 2, why: '4も7も、答えのボタンに書いてあります', trick: '画面のお約束' },
  ];
})();
