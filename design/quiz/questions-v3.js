// クイズ大会 第 3 版の試作データ（アプリの実装ではない。並び＝読む順番）
// 作問基準（docs/strategy/new-games/04-quiz-criteria.md）に沿っているかを 1 問ずつ確かめられるよう、
// 裏切る思い込み（belief）・パターン・「あー！」の種類も問題と同じ場所に持たせる。
(() => {
  const INK = '#1c1a17';
  const svg = (w, h, body) =>
    `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
  const range = (n) => Array.from({ length: n }, (_, i) => i);
  const text = (x, y, t, size = 18, extra = '') => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" ${extra}>${t}</text>`;

  // 正面を向いた人。画面の右側に見える手（本人の左手）を上げている
  const person = () => {
    const arm = (d) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="22" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#4a74f5" stroke-width="16" stroke-linecap="round"/>`;
    return svg(200, 200, `
    <circle cx="158" cy="34" r="14" fill="#ffd9b0" stroke="${INK}" stroke-width="3"/><circle cx="46" cy="184" r="12" fill="#ffd9b0" stroke="${INK}" stroke-width="3"/>
    ${arm('M72 124 Q50 142 47 170')}${arm('M128 124 Q156 104 157 56')}
    <rect x="90" y="94" width="20" height="20" fill="#ffd9b0" stroke="${INK}" stroke-width="3"/>
    <path d="M62 198 V130 Q62 110 82 110 H118 Q138 110 138 130 V198 Z" fill="#4a74f5" stroke="${INK}" stroke-width="3"/>
    <circle cx="100" cy="64" r="36" fill="#ffd9b0" stroke="${INK}" stroke-width="3"/>
    <path d="M65 56 Q70 24 100 26 Q130 24 135 56 Q118 40 100 44 Q82 40 65 56 Z" fill="${INK}"/>
    <circle cx="87" cy="66" r="4" fill="${INK}"/><circle cx="113" cy="66" r="4" fill="${INK}"/><path d="M86 80 Q100 92 114 80" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`);
  };

  // 直径の比（1：2）どおりに描く。小さいのを 2 枚重ねても、まだ半分残ることを見せる
  const pancakes = () => svg(300, 190, `
    <circle cx="150" cy="95" r="90" fill="#ffd98a" stroke="${INK}" stroke-width="3"/>
    <circle cx="106" cy="95" r="43" fill="#e59a4c" stroke="${INK}" stroke-width="3"/><circle cx="194" cy="95" r="43" fill="#e59a4c" stroke="${INK}" stroke-width="3"/>
    ${text(106, 101, '1枚分', 17)}${text(194, 101, '1枚分', 17)}${text(150, 36, '残りが、', 15)}${text(150, 168, '2枚分', 15)}`);

  // 前後の区別がつかないバス。ドアだけ描かない（描き忘れではなく、それが答えの手がかり）
  // 答えの図では、ドアのある反対側も見せて「描き忘れでは？」という疑問に答える
  const busBody = (y, door) => `<g transform="translate(0 ${y})"><rect x="14" y="16" width="272" height="92" rx="16" fill="#ffd23f" stroke="${INK}" stroke-width="3"/>
    ${range(5).filter((i) => !door || i > 0).map((i) => `<rect x="${30 + i * 49}" y="32" width="42" height="34" rx="5" fill="#cfeaff" stroke="${INK}" stroke-width="3"/>`).join('')}
    <path d="M14 84 H286" stroke="${INK}" stroke-width="3"/>
    ${[door ? 100 : 72, 228].map((x) => `<circle cx="${x}" cy="108" r="20" fill="${INK}"/><circle cx="${x}" cy="108" r="8" fill="#fff"/>`).join('')}
    ${door ? `<rect x="28" y="28" width="40" height="78" fill="#fff" stroke="${INK}" stroke-width="3"/><path d="M48 28 V106" stroke="${INK}" stroke-width="3"/>` : ''}
    <path d="M4 130 H296" stroke="${INK}" stroke-width="3"/></g>`;
  const bus = () => svg(300, 140, busBody(0, false));
  const busAnswer = () => svg(300, 336, `${text(110, 20, '問題の絵（右側面）', 17)}<path d="M206 14 H282 M268 4 L284 14 L268 24" fill="none" stroke="#ff5b3a" stroke-width="5"/>${busBody(22, false)}
    ${text(200, 188, '反対側（左側面）', 17)}<path d="M94 182 H18 M32 172 L16 182 L32 192" fill="none" stroke="#ff5b3a" stroke-width="5"/>${busBody(190, true)}`);

  // 0 ではなく 2 から 9 に置いたえんぴつ
  const ruler = () => {
    const x = (cm) => 14 + cm * 27;
    const ticks = range(11).map((i) => `<line x1="${x(i)}" y1="70" x2="${x(i)}" y2="84" stroke="${INK}" stroke-width="2"/>${text(x(i), 106, i, 20)}`).join('');
    return svg(300, 118, `<rect x="1" y="70" width="298" height="46" fill="#ffecc9" stroke="${INK}" stroke-width="2"/>${ticks}
      <rect x="${x(2)}" y="34" width="${x(8) - x(2)}" height="24" fill="#4a74f5" stroke="${INK}" stroke-width="2"/>
      <path d="M${x(8)} 34 L${x(9)} 46 L${x(8)} 58 Z" fill="#ffecc9" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`);
  };

  // はば 60・高さ 130。1 周は 60×3.14＝約 188 で、高さより長い。答えの図では 2 本を並べて比べる
  const glass = (guide) => svg(300, guide ? 220 : 170, `
    <path d="M120 22 V152 A30 8 0 0 0 180 152 V22" fill="#fff" stroke="${INK}" stroke-width="3"/><path d="M122 70 A28 7 0 0 0 178 70 V152 A28 7 0 0 1 122 152 Z" fill="#9fd6ff"/><ellipse cx="150" cy="22" rx="30" ry="8" fill="#fff" stroke="${guide ? '#ff5b3a' : INK}" stroke-width="${guide ? 5 : 3}"/>
    ${guide ? `<path d="M100 22 V152" stroke="#4a74f5" stroke-width="5"/>
      <path d="M90 182 h130" stroke="#4a74f5" stroke-width="7"/>${text(46, 188, '高さ', 16)}<path d="M90 206 h188" stroke="#ff5b3a" stroke-width="7"/>${text(46, 212, '1周', 16)}` : ''}`);

  const square = () => svg(180, 180, `<rect x="6" y="6" width="168" height="168" fill="#fff" stroke="${INK}" stroke-width="5"/><path d="M90 6 V174 M6 90 H174" stroke="${INK}" stroke-width="5"/>`);

  // 机を真上から見た図。カードは自分の向きに置いてある
  const table = (flip) => svg(300, 210, `
    ${text(150, 20, '友だち', 18)}<circle cx="150" cy="42" r="14" fill="#ff9cc2" stroke="${INK}" stroke-width="3"/>
    <rect x="40" y="60" width="220" height="92" rx="12" fill="#ffecc9" stroke="${INK}" stroke-width="3"/>
    <g ${flip ? 'transform="rotate(180 150 106)"' : ''}><rect x="103" y="70" width="94" height="72" rx="6" fill="#fff" stroke="${INK}" stroke-width="3"/>${text(150, 126, '86', 56)}</g>
    <circle cx="150" cy="172" r="14" fill="#4a74f5" stroke="${INK}" stroke-width="3"/>${text(150, 206, 'あなた', 18)}`);

  // 白い枠が写真のふち。写っているのは 3 人だけで、3 人とも手を見せて「自撮りではない」と分かるようにする
  const photo = () => {
    const one = (x, fill, h, hair) => `${[-1, 1].map((d) => `<path d="M${x + d * 20} ${h + 40} L${x + d * 31} ${h + 22}" stroke="${INK}" stroke-width="13" stroke-linecap="round"/><path d="M${x + d * 20} ${h + 40} L${x + d * 31} ${h + 22}" stroke="${fill}" stroke-width="8" stroke-linecap="round"/><circle cx="${x + d * 32}" cy="${h + 14}" r="7" fill="#ffd9b0" stroke="${INK}" stroke-width="2.5"/>`).join('')}
      <path d="M${x - 22} 172 V${h + 40} Q${x - 22} ${h + 26} ${x - 8} ${h + 26} H${x + 8} Q${x + 22} ${h + 26} ${x + 22} ${h + 40} V172 Z" fill="${fill}" stroke="${INK}" stroke-width="3"/><circle cx="${x}" cy="${h}" r="22" fill="#ffd9b0" stroke="${INK}" stroke-width="3"/>
      <path d="M${x - 22} ${h - 3} Q${x - 20} ${h - 27} ${x} ${h - 25} Q${x + 20} ${h - 27} ${x + 22} ${h - 3} Q${x} ${h - 18} ${x - 22} ${h - 3} Z" fill="${hair}"/>
      <path d="M${x - 8} ${h} v1 M${x + 8} ${h} v1" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="M${x - 8} ${h + 9} Q${x} ${h + 16} ${x + 8} ${h + 9}" fill="none" stroke="${INK}" stroke-width="3"/>`;
    return svg(290, 200, `<rect x="4" y="4" width="282" height="192" fill="#fff" stroke="${INK}" stroke-width="3"/><rect x="18" y="18" width="254" height="154" fill="#bfe3ff"/>
      <path d="M18 128 L88 62 L132 104 L190 48 L272 128 V172 H18 Z" fill="#8fcf9b"/>${one(64, '#ff8a5c', 92, INK)}${one(145, '#ffd23f', 80, '#8a4b20')}${one(226, '#4a74f5', 92, '#6b6257')}<path d="M18 172 H272" stroke="${INK}" stroke-width="3"/>`);
  };

  // 答えの画像だけで使う。短い針は 3 と 4 の間（97.5 度）、長い針は 3（90 度）
  const clock = () => {
    const at = (deg, r) => [110 + r * Math.sin((deg * Math.PI) / 180), 110 - r * Math.cos((deg * Math.PI) / 180)];
    const hand = (deg, r, w, color) => { const [x, y] = at(deg, r); return `<line x1="110" y1="110" x2="${x}" y2="${y}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`; };
    return svg(220, 220, `<circle cx="110" cy="110" r="104" fill="#fff" stroke="${INK}" stroke-width="4"/>${range(12).map((i) => { const [x, y] = at((i + 1) * 30, 86); return text(x, y + 7, i + 1, 19); }).join('')}${hand(90, 70, 5, INK)}${hand(97.5, 50, 9, '#ff5b3a')}<circle cx="110" cy="110" r="7" fill="${INK}"/>`);
  };

  // 北を右にした地図。方位は見落とさないよう大きく描く
  const map = () => {
    const box = (x, y, t, fill) => `<rect x="${x}" y="${y}" width="72" height="38" rx="6" fill="${fill}" stroke="${INK}" stroke-width="2"/>${text(x + 36, y + 25, t, 17)}`;
    return svg(300, 224, `<rect width="300" height="224" fill="#e7f3df"/><path d="M150 66 V200 M50 135 H250" stroke="#fff" stroke-width="16"/>
      ${box(114, 116, '駅', '#ffd23f')}${box(114, 52, '公園', '#fff')}${box(214, 116, 'パン屋', '#fff')}${box(114, 180, '学校', '#fff')}${box(14, 116, '銀行', '#fff')}
      <path d="M170 26 H244 M228 12 L246 26 L228 40" fill="none" stroke="${INK}" stroke-width="5"/>${text(272, 36, '北', 30)}`);
  };

  const poster = (...rows) => `<div class="menu">${rows.map(([a, b]) => `<span>${a}</span><b>${b}</b>`).join('')}</div>`;

  const P = { word: '言葉の意味の取り違え', premise: '前提のすり替え', view: '視点の固定', amount: '数・量の錯覚', time: '時間・順序の錯覚', self: '自分を主語にしすぎる' };
  const A = { known: '既知の再発見', turn: '視点転換', habit: '自分の癖の自覚', chain: '納得の連鎖' };

  // q：問題文（HTML） / fig：図 / figAnswer：答えの画像でだけ使う図
  // options：文字か { t, css }。並び順も仕掛けのうちなので混ぜない / a：正解の位置（0 始まり） / trap：ひっかかる人が選ぶ位置
  // belief：裏切る思い込み（1 つだけ） / pattern・aha：作問基準の分類 / from：第 2 版から残した問題の番号
  globalThis.QUIZ_V3 = [
    { q: '同じ年の<br>「大みそか」と「元日」。<br>先に来るのは？', options: ['大みそか', '元日', '年によってちがう'], a: 1, trap: 0, why: '元日は1月1日、大みそかは12月31日。ほぼ1年ちがいます', belief: '元日は、大みそかの次の日', pattern: P.time, aha: A.known },
    { q: 'プリンが3個ほしい。<br>安いのは？', fig: poster(['1個', '120円'], ['3個セット', '400円！']), options: ['1個ずつ3個', '3個セット', 'どちらも同じ'], a: 0, trap: 1, why: '120円×3個で360円。セットのほうが40円高い！', belief: 'まとめて買うと安い', pattern: P.premise, aha: A.habit },
    { q: 'この人が上げているのは、<br>どっちの手？', fig: person(), options: ['右手', '左手', '両手'], a: 1, trap: 0, why: '向かい合うと左右は逆。この人にとっては左手です', belief: '自分から見て右にあるから、右手', pattern: P.self, aha: A.turn },
    { q: '1＋1の答えは、何番？', options: ['1番：3', '2番：4', '3番：2'], a: 2, trap: 1, why: '答えの「2」は3番。「2番」に手がのびませんでしたか？', belief: '答えが2だから「2番」', pattern: P.word, aha: A.habit },
    { q: 'コップの高さと、<br>飲み口の1周。<br>長いのは？', fig: glass(false), figAnswer: glass(true), options: ['飲み口の1周', '高さ', 'だいたい同じ'], a: 0, trap: 1, why: '1周は、はばの約3.14倍。高さは、はばの2倍ほどです', belief: '背の高いコップだから、高さのほうが長い', pattern: P.amount, aha: A.known },
    { q: 'ドアの見えないバスが、<br>日本の道を走っています。<br>どっちに進む？', fig: bus(), figAnswer: busAnswer(), options: ['右', '左', 'この絵では決まらない'], a: 0, trap: 2, why: '日本のバスのドアは左側。見えないなら、これは右側面です', belief: '前も後ろも同じ形だから、決められない', pattern: P.view, aha: A.chain },
    { q: '地下2階から、<br>5つ上の階へ。<br>着くのは何階？', options: ['3階', '4階', '5階'], a: 1, trap: 0, why: '地下1→1→2→3→4階。「0階」はありません', belief: '−2＋5＝3で、3階', pattern: P.amount, aha: A.known },
    { q: '「おはよう」の返事が<br>来たのは？', fig: '<div class="chat big"><em>今日</em><p class="me"><small>7:02</small><span>おはよう</span></p><p><span>おはよう！</span><small>19:05</small></p></div>', options: ['3分後', '次の日', 'その日の夜'], a: 2, trap: 0, why: '7:02と19:05。12時間、待たされています', belief: '「おはよう」には、すぐ返事が来る', pattern: P.time, aha: A.habit, from: 'V-11' },
    { q: 'あなたには、兄が1人、<br>弟が1人。兄から見ると、<br>下のきょうだいは何人？', options: ['1人', '2人', '3人'], a: 1, trap: 0, why: '弟と、あなた。自分を数えわすれていませんか？', belief: '下のきょうだいは、弟だけ', pattern: P.self, aha: A.turn },
    { q: 'ひらがなで書いてある<br>答えは、どれ？', options: ['平仮名', 'カタカナ', 'かんじ'], a: 2, trap: 0, why: '意味は「漢字」でも、書いてあるのは、ひらがなです', belief: '「平仮名」と書いてあるのが、ひらがな', pattern: P.word, aha: A.habit },
    { q: '厚さは同じで、直径が2倍の<br>ホットケーキ。<br>量は何倍？', options: ['2倍', '4倍', '8倍'], figAnswer: pancakes(), a: 1, trap: 0, why: 'たても横も2倍になるから、2×2で4倍です', belief: '直径が2倍なら、量も2倍', pattern: P.amount, aha: A.known },
    { q: '1から9のうち、この画面の<br>どこにもない数字は？', fig: `<div class="scatter">${[3, 8, 1, 6, 9, 2, 5].map((n) => `<span>${n}</span>`).join('')}</div>`, options: ['4', '7', 'そんな数字はない'], a: 2, trap: 1, why: '4も7も、答えのボタンに書いてあります', belief: '見るのは、問題の枠の中だけ', pattern: P.view, aha: A.turn, from: 'V-26' },
    { q: '1人5分の窓口が、いま開いた。<br>あなたは前から5番目。<br>呼ばれるのは何分後？', options: ['20分後', '25分後', '30分後'], a: 0, trap: 1, why: '前にいるのは4人。自分の分まで待っていませんか？', belief: '5番目だから、5人分待つ', pattern: P.self, aha: A.habit },
    { q: 'フォロワーが、毎日2倍に。<br>10日目に1000人。<br>500人だったのは？', options: ['5日目', '8日目', '9日目'], a: 2, trap: 0, why: '次の日に2倍になるから、半分なのは前の日です', belief: '人数が半分なら、日数も半分', pattern: P.time, aha: A.chain },
    { q: 'このセーターの値段、<br>どうなった？', fig: '<div class="poster sale"><b>大特価 SALE!!</b><s>1,980円</s><strong>2,980円</strong></div>', options: ['1,000円安くなった', '1,000円高くなった', '変わらない'], a: 1, trap: 0, why: '1,980円が2,980円に。堂々と値上がりしています', belief: 'SALEなら、安くなっている', pattern: P.premise, aha: A.habit, from: 'V-21' },
    { q: '鏡の前で、右手を上げた。<br>鏡の中で上がった手は、<br>あなたから見て、どっち側？', options: ['右側', '左側', '真ん中'], a: 0, trap: 1, why: '右手の正面に、右手が映ります。毎朝見ているはずなのに', belief: '鏡の中は、左右が逆', pattern: P.view, aha: A.known },
    { q: 'コーヒーとクッキーで600円。<br>コーヒーはクッキーより<br>500円高い。クッキーは？', options: ['50円', '100円', '150円'], a: 0, trap: 1, why: '100円だと、差は400円。550円と50円で、差が500円です', belief: '600−500＝100円', pattern: P.amount, aha: A.chain },
    { q: '正方形は、いくつある？', fig: square(), options: ['4つ', '5つ', '6つ'], a: 1, trap: 0, why: '小さいのが4つと、外側の大きいのが1つです', belief: '数えるのは、中のマスだけ', pattern: P.view, aha: A.turn },
    { q: '3時15分。<br>時計の長い針と短い針は？', figAnswer: clock(), options: ['ぴったり重なる', '反対を向いている', '少しずれている'], a: 2, trap: 0, why: '15分の間に、短い針も4時のほうへ少し進んでいます', belief: '3時台の短い針は「3」を指したまま', pattern: P.time, aha: A.known },
    { q: '定価は同じシャツ。<br>いちばん安い店は？', options: ['定価の30%', '定価の50%引き', '定価の60%引き'], a: 0, trap: 2, why: '「30%」は払う割合。1000円なら、300円・500円・400円です', belief: '％は、どれも割引の大きさ', pattern: P.word, aha: A.habit },
    { q: '友だちがとってくれた、<br>旅行の写真。<br>この旅行、何人で行った？', fig: photo(), options: ['2人', '3人', '4人'], a: 2, trap: 1, why: '写っている3人と、写真をとった友だちで、4人です', belief: '写っている人で全員', pattern: P.view, aha: A.turn },
    { q: '10人で腕ずもう大会。<br>負けた人から帰る。<br>優勝が決まるまで何試合？', options: ['5試合', '9試合', '10試合'], a: 1, trap: 0, why: '1試合で1人帰る。9人が帰ったら、残った1人が優勝です', belief: '2人で1試合だから、人数の半分', pattern: P.amount, aha: A.chain },
    { q: '「きょう」という日付は、<br>いつ始まった？', options: ['朝', '昼', '夜'], a: 2, trap: 0, why: '日付が変わるのは夜中の0時。きょうの最初は、まっ暗でした', belief: '1日は朝から始まる', pattern: P.time, aha: A.known },
    { q: 'えんぴつの長さは、<br>何センチ？', fig: ruler(), options: ['7センチ', '8センチ', '9センチ'], a: 0, trap: 2, why: '左のはしは「0」ではなく「2」。9−2で7センチ', belief: 'ものさしは0から当てる', pattern: P.view, aha: A.habit, from: 'V-08' },
    { q: '2キロの道を20分で行きたい。<br>前半の1キロで20分たった。<br>後半は何倍の速さで走る？', options: ['2倍', '3倍', '何倍でも間に合わない'], a: 2, trap: 0, why: '20分は、前半だけで使いきっています', belief: 'おくれは、後半で取り返せる', pattern: P.premise, aha: A.chain },
    { q: '向かいの友だちには、<br>カードの数字は<br>何に見える？', fig: table(false), figAnswer: table(true), options: ['98', '68', '86'], a: 0, trap: 1, why: '向こうからは上下さかさま。86は98に見えます', belief: '反対から見ても、数字の形は変わらない', pattern: P.self, aha: A.turn },
    { q: '7時から30分おきに、<br>3回鳴る目覚まし。<br>最後に鳴るのは？', options: ['7時30分', '8時', '8時30分'], a: 1, trap: 2, why: '7時、7時30分、8時。1回目は、待たずに鳴ります', belief: '30分おきに3回だから、90分後', pattern: P.time, aha: A.chain },
    { q: '駅の北にあるのは？', fig: map(), options: ['公園', 'パン屋', '学校'], a: 1, trap: 0, why: '矢印を見ると、北は右。地図の上が北とはかぎりません', belief: '地図は、上が北', pattern: P.view, aha: A.habit, from: 'V-19' },
    { q: '5人でギョーザ5個を<br>包むと5分。10人で<br>10個包むと何分？', options: ['5分', '10分', '20分'], a: 0, trap: 1, why: '1人が1個を5分で包むペース。人も個数も2倍なら、同じ5分', belief: '5・5・5の次は、10・10・10', pattern: P.amount, aha: A.chain },
    { q: '答えのボタンのうち、<br>いちばん下にあるのは、どれ？', options: ['これが、いちばん下', 'まん中です', 'わたしは、いちばん上'], a: 2, trap: 0, why: '見るのは場所。名札にだまされました', belief: '「いちばん下」と書いてあるのが、いちばん下', pattern: P.word, aha: A.habit, from: 'I-15' },
  ].map((x, i) => ({ id: `W-${String(i + 1).padStart(2, '0')}`, ...x }));
})();
