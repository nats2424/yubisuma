// クイズ大会の問題。
// 問題を足す・直す・外す前に、必ず docs/dev/12-quiz-authoring.md（作問基準と手順）を読むこと。
// 「なぜ引っかかるか」を 1 行で書けない問題は入れない決まりなので、その 1 行（hook）を問題と一緒に持たせている。

export type Choice = 0 | 1 | 2;

// 思い込みの裏切り方（作問基準 §2）
export type QuizPattern =
  | '言葉の意味の取り違え'
  | '前提のすり替え'
  | '視点の固定'
  | '数・量の錯覚'
  | '時間・順序の錯覚'
  | '自分を主語にしすぎる';

// 「あー！」の種類（作問基準 §3）
export type QuizAha = '既知の再発見' | '視点転換' | '自分の癖の自覚' | '納得の連鎖';

export type QuizQuestion = {
  // 外した問題の番号は使い回さない（レビューの記録とずれないように）
  id: string;
  // 改行は幅 360px のスマホで読みやすい位置に手で入れる
  q: string;
  // 条件を伝えるための図（絵は View が持つ）。見た目でひっかけるためには使わない
  figure?: 'cups' | 'cards';
  // 並びは固定（混ぜない）。数や曜日の順に並べたほうが不自然に見えないため
  options: readonly [string, string, string];
  answer: Choice;
  // ひっかかった人が選ぶ答え。「N 人がひっかかった」はこれを数える
  trap: Choice;
  why: string;
  // なぜ引っかかるか（脳が何を補完・固定するか）
  hook: string;
  pattern: QuizPattern;
  aha: QuizAha;
  // 題材や仕掛けが似ている問題の組。同じ組からは 1 回のゲームに 1 問しか出さない
  group?: string;
  // 平沢さんが読んで OK した日（YYYY-MM-DD）。null は確認待ちで、ゲームには出ない
  approved: string | null;
};

const V5 = '2026-12-26';

export const QUIZ_QUESTIONS: readonly QuizQuestion[] = [
  { id: 'Y-01', q: '既婚のAさんがBさんに電話。\nBさんが独身のCさんに電話。\n既婚の人から独身の人への\n電話は、あった？', options: ['あった', 'なかった', 'これでは決まらない'], answer: 0, trap: 2, why: 'Bさんが独身ならA→B、既婚ならB→C。どちらでも「あった」', hook: 'Bさんが分からない時点で、「決まらない」と考えるのをやめる', pattern: '視点の固定', aha: '納得の連鎖', approved: V5 },
  { id: 'Y-02', q: '「うさぎとかめ」の競走。\nとちゅうで昼寝をしたのに\n勝ったのは？', options: ['うさぎ', 'かめ', 'どちらでもない'], answer: 2, trap: 1, why: '昼寝をしたのは、うさぎ。勝ったのは、かめです', hook: '「勝ったのは」と聞かれると、知っている答えの「かめ」が先に出る', pattern: '前提のすり替え', aha: '自分の癖の自覚', approved: V5 },
  { id: 'Y-03', q: 'あなたと友だちは、\n同じ金額を持っている。\nあなたが友だちに\n100円あげた。2人の差は？', options: ['50円', '100円', '200円'], answer: 2, trap: 1, why: 'あなたが100円へって、友だちが100円ふえるから、200円', hook: '自分がへった分だけを見て、相手がふえた分を忘れる', pattern: '自分を主語にしすぎる', aha: '視点転換', approved: V5 },
  { id: 'Y-04', q: '定価は同じシャツ。\nいちばん安い店は？', options: ['定価の30%', '定価の50%引き', '定価の60%引き'], answer: 0, trap: 2, why: '「30%」は払う割合。1000円なら300円・500円・400円', hook: '「30%」を、ほかと同じ「30%引き」だと補完する', pattern: '言葉の意味の取り違え', aha: '自分の癖の自覚', group: '値引き', approved: V5 },
  { id: 'Y-07', q: '締め切りは\n「金曜の0時」。\nいまは木曜の夜9時。\n残り時間は？', options: ['3時間', '27時間', '51時間'], answer: 0, trap: 1, why: '金曜の0時は、木曜の24時と同じ。あと3時間しかありません', hook: '「金曜」だけを読んで、金曜がまるまる使えると補完する', pattern: '言葉の意味の取り違え', aha: '自分の癖の自覚', group: '日付', approved: V5 },
  { id: 'Y-08', q: '水入りと空のコップが、\n交互に並ぶようにしたい。\nさわるコップは最低何個？', figure: 'cups', options: ['1個', '2個', '3個'], answer: 0, trap: 1, why: '左から2番目の水を、5番目にそそぐ。さわるのは1個だけ', hook: '「並べる」と聞いて、コップの場所を動かすものだと固定する', pattern: '視点の固定', aha: '視点転換', approved: V5 },
  { id: 'Y-09', q: '一人っ子の男性が言った。\n「写真の人の父は、\nぼくの父の息子です」\n写真の人は、だれ？', options: ['この男性', 'この男性の父', 'この男性の子'], answer: 2, trap: 0, why: '「ぼくの父の息子」は、ぼく。写真の人の父が、ぼくです', hook: '「ぼくの父の息子＝自分」まで解けた瞬間、写真の人も自分だと決めてしまう', pattern: '自分を主語にしすぎる', aha: '納得の連鎖', group: '親子・きょうだい', approved: V5 },
  { id: 'Y-10', q: '平均年収1000万円の10人。\n1000万円に届かない人は、\n最大で何人？', options: ['5人', '9人', '10人'], answer: 1, trap: 0, why: '1人が大金持ちなら、残りの9人は、いくら少なくても平気', hook: '「平均」を「真ん中」と読みかえて、上と下に半分ずついると思う', pattern: '言葉の意味の取り違え', aha: '自分の癖の自覚', approved: V5 },
  { id: 'Y-11', q: '路線バスにお客さんが10人。\n3人おりて5人乗り、\n発車した。いま、バスに\n乗っているのは全部で何人？', options: ['12人', '13人', '18人'], answer: 1, trap: 0, why: '運転手さんを、わすれていませんか？', hook: '「お客さん」で数えはじめて、バスの中の人＝お客さんだと固定する', pattern: '視点の固定', aha: '自分の癖の自覚', approved: V5 },
  { id: 'Y-12', q: '表は動物、裏は色のカード。\n「犬の裏は必ず赤」か\n確かめたい。必ずめくるのは、\nどれ？', figure: 'cards', options: ['犬だけ', '犬と赤', '犬と青'], answer: 2, trap: 1, why: '青の裏が犬なら、ウソになる。赤の裏は、猫でもかまいません', hook: '「犬なら赤」を、「赤なら犬」とも読んでしまう', pattern: '前提のすり替え', aha: '納得の連鎖', approved: V5 },
  { id: 'Y-13', q: 'ケーキのろうそく10本に火を\nつけた。すぐ風で3本消え、\nあとは放っておいた。\n1時間後、残っているのは？', options: ['3本', '7本', '10本'], answer: 0, trap: 1, why: '消えなかった7本は、燃えてなくなりました', hook: '「残る＝火がついているほう」と決めて、10−3を計算する', pattern: '言葉の意味の取り違え', aha: '視点転換', group: 'ケーキ', approved: V5 },
  { id: 'Y-14', q: '2人が背中合わせに立つ。\nその場で、1人は右を、\nもう1人は左を向いた。\n2人が向いているのは？', options: ['同じほう', '反対のほう', 'おたがいの顔'], answer: 0, trap: 1, why: '背中合わせだと、あなたの右は、相手の左。やってみよう！', hook: '相手の左も、自分の左と同じほうだと思って、「右と左だから反対」と決める', pattern: '自分を主語にしすぎる', aha: '視点転換', approved: V5 },
  { id: 'Y-15', q: 'いつものおかしが特売。\n1グラムあたり\n安いのは？', options: ['値段そのまま50%増量', '量そのまま40%引き', 'どちらも同じ'], answer: 1, trap: 0, why: '50%増量は、約33%引きと同じ。40%引きの勝ちです', hook: '元がちがう％どうしなのに、50と40の大きさで決める', pattern: '前提のすり替え', aha: '自分の癖の自覚', group: '値引き', approved: V5 },
  { id: 'Y-16', q: '外科医のタカハシさんには、\n弟がいる。でも、その弟に\n兄はいない。この話は？', options: ['どこかがまちがい', 'おかしくない', '弟がウソをついている'], answer: 1, trap: 0, why: 'タカハシさんは、お姉さん。弟に「兄」はいません', hook: '「外科医」と読んだだけで、男の人だと補完する', pattern: '前提のすり替え', aha: '自分の癖の自覚', group: '親子・きょうだい', approved: V5 },
  { id: 'Y-17', q: 'しめきった部屋で、\n冷蔵庫のドアを一日中\n開けっぱなし。部屋の温度は？', options: ['下がる', '上がる', '変わらない'], answer: 1, trap: 0, why: '冷やした分の熱と電気の熱が、裏側から部屋に出ています', hook: '前から出る冷たい空気だけを見て、裏から出る熱を忘れる', pattern: '視点の固定', aha: '既知の再発見', approved: V5 },
  { id: 'Y-18', q: '同じ年の\n「大みそか」と「元日」。\n先に来るのは？', options: ['大みそか', '元日', '年によってちがう'], answer: 1, trap: 0, why: '元日は1月1日、大みそかは12月31日。ほぼ1年ちがいます', hook: '「大みそかの次の日が元日」という、いつもの順番で考える', pattern: '時間・順序の錯覚', aha: '既知の再発見', group: '日付', approved: V5 },
  { id: 'Y-19', q: '5人で乾杯。\n全員が、全員と1回ずつ\nグラスを合わせた。\n「カチン」は何回？', options: ['10回', '20回', '25回'], answer: 0, trap: 1, why: '5人×4回＝20回だと、1回の「カチン」を2人で数えています', hook: '自分が合わせた4回を人数分たして、相手も同じ1回を数えたことを忘れる', pattern: '自分を主語にしすぎる', aha: '視点転換', approved: V5 },
  { id: 'Y-20', q: '丸いケーキに、包丁を3回。\n切り方は自由。\n最大で何切れになる？', options: ['6切れ', '7切れ', '8切れ'], answer: 2, trap: 0, why: '上から2回で4切れ。真横から1回切れば、上下に分かれて8切れ', hook: 'ケーキは上から切るもの、と固定する', pattern: '視点の固定', aha: '視点転換', group: 'ケーキ', approved: V5 },
  { id: 'Y-21', q: '降水確率は、\n土曜が90%、日曜が50%。\n雨が強いのは？', options: ['土曜', '日曜', 'これでは決まらない'], answer: 2, trap: 0, why: '90%は「降りやすさ」。強さは、何も言っていません', hook: '大きい数字を、強い雨だと読みかえる', pattern: '言葉の意味の取り違え', aha: '自分の癖の自覚', group: '確率', approved: V5 },
  { id: 'Y-22', q: '北極点に立って、\n右へ1歩。\n進んだ方角は？', options: ['東', '西', '南'], answer: 2, trap: 0, why: '北極点からは、どっちへ歩いても南です', hook: '地図の「上が北、右は東」を、北極点にも当てはめる', pattern: '視点の固定', aha: '既知の再発見', approved: V5 },
  { id: 'Y-23', q: '父と息子のペアが2組、\nラーメン屋へ。\nいちばん少なくて、\n全部で何人？', options: ['2人', '3人', '4人'], answer: 1, trap: 2, why: '祖父・父・息子の3人なら、「父と息子」が2組できます', hook: '「2組」と聞いて、別々の4人だと固定する', pattern: '前提のすり替え', aha: '納得の連鎖', group: '親子・きょうだい', approved: V5 },
  { id: 'Y-24', q: '毎回1%で当たるガチャを、\n100回まわす。\n1回でも当たる確率は？', options: ['約63%', '約90%', 'ほぼ100%'], answer: 0, trap: 2, why: '0.99を100回かけると約0.37。3人に1人は、全部はずれ', hook: '「1%が100回で100%」と、確率を足し算してしまう', pattern: '前提のすり替え', aha: '自分の癖の自覚', group: '確率', approved: V5 },
  { id: 'Y-25', q: '1から100まで、\n全部の数を書く。\n「9」は何回書く？', options: ['10回', '11回', '20回'], answer: 2, trap: 0, why: '9、19…99で10回。90から99の十の位で、もう10回', hook: '一の位の9だけを見て、90番台の頭の9を忘れる', pattern: '視点の固定', aha: '納得の連鎖', approved: V5 },
  { id: 'Y-26', q: '「おとといは19歳だった。\n来年は22歳になる」\nこの人の話は？', options: ['ぜったいにウソ', '本当のこともある', 'うるう年なら本当'], answer: 1, trap: 0, why: '12月31日生まれの人が、1月1日に言えば本当です', hook: '2日前と来年では、年は2つしかちがわないと決める', pattern: '時間・順序の錯覚', aha: '納得の連鎖', group: '日付', approved: V5 },
];

// 平沢さんが確認した問題だけを出す
export const playableQuestions = (all: readonly QuizQuestion[] = QUIZ_QUESTIONS): QuizQuestion[] => all.filter((q) => q.approved !== null);

// 長さの上限。超えると 360px の画面で 15 秒以内に読み切れない
export const QUIZ_LIMITS = { q: 60, lines: 4, line: 14, option: 15, why: 40, hook: 45 } as const;
const len = (s: string) => Array.from(s.replace(/\n/g, '')).length;
// 全角を 1、半角（数字・英字・記号）を 0.6 として数えた幅
const width = (s: string) => Array.from(s).reduce((w, c) => w + (c < '\u0080' ? 0.6 : 1), 0);

// 機械で確かめられる決まりだけを見る。空なら問題なし（面白いか・納得できるかは人が読んで決める）
export const validateQuestions = (all: readonly QuizQuestion[]): string[] => {
  const errors: string[] = [];
  const ids = new Set<string>();
  for (const x of all) {
    const ng = (msg: string) => errors.push(`${x.id}：${msg}`);
    if (ids.has(x.id)) ng('番号が重なっている');
    ids.add(x.id);
    if (len(x.q) === 0 || len(x.q) > QUIZ_LIMITS.q) ng(`問題文は 1〜${QUIZ_LIMITS.q} 字`);
    if (x.q.split('\n').length > QUIZ_LIMITS.lines || x.q.split('\n').some((l) => width(l) > QUIZ_LIMITS.line)) ng(`問題文は ${QUIZ_LIMITS.lines} 行まで、1 行は全角 ${QUIZ_LIMITS.line} 字まで（改行を入れる）`);
    if (x.options.some((o) => len(o) === 0 || len(o) > QUIZ_LIMITS.option)) ng(`選択肢は 1〜${QUIZ_LIMITS.option} 字`);
    if (new Set(x.options).size !== 3) ng('選択肢は重ならない 3 つ');
    if (x.answer === x.trap) ng('正解とひっかけの答えが同じ');
    if (len(x.why) === 0 || len(x.why) > QUIZ_LIMITS.why) ng(`解説は 1〜${QUIZ_LIMITS.why} 字`);
    if (len(x.hook) === 0 || len(x.hook) > QUIZ_LIMITS.hook || x.hook.includes('\n')) ng(`「なぜ引っかかるか」を 1 行（${QUIZ_LIMITS.hook} 字まで）で書く`);
    if (x.approved !== null && !/^\d{4}-\d{2}-\d{2}$/.test(x.approved)) ng('approved は確認した日（YYYY-MM-DD）か null');
  }
  return errors;
};
