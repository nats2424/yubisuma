// お題（全 30 個。docs/strategy/insider-game/01-topics-30.md と同じ番号）と、種類ごとの定番の質問。
// 使わないお題は、その行を消すだけでよい（番号は詰めない）

export type Kind = 'food' | 'thing' | 'place' | 'event' | 'being';
export type Topic = { id: string; word: string; kind: Kind };

// 種類は最初に全員へ見せる。quick は、書けない・思いつかない人がタップで聞ける質問（「？」は画面で付ける）。
// どのお題にも使える広い質問だけにする（狭い質問を並べると、それがお題のヒントになるため）
export const KINDS: Record<Kind, { label: string; quick: string[] }> = {
  food: { label: '食べ物・飲み物', quick: ['甘い', '温かい', 'お菓子', '手で食べる', 'コンビニで買える', '毎日食べる', '家で作る', '大人も好き'] },
  thing: { label: '物', quick: ['家にある', '手で持てる', '電気を使う', '毎日使う', '身につける', '音が出る', 'お店で買える', '一年中使う'] },
  place: { label: '場所', quick: ['建物の中', 'お金を使う', '遊ぶところ', '食べるところ', '一人でも行く', '家族で行く', '座って過ごす', '夜も開いてる'] },
  event: { label: 'できごと・すること', quick: ['楽しい', '一人でする', 'お金がかかる', '家でする', '学校でする', '大人もする', '毎日ある', '体に関係ある'] },
  being: { label: '人・生き物', quick: ['人間', '飛ぶ', '家で飼う', '会ったことある', '人より大きい', '夏に見る', '冬に見る', 'かわいい'] },
};

export const TOPICS: readonly Topic[] = [
  { id: 'IN-01', word: 'おにぎり', kind: 'food' },
  { id: 'IN-02', word: 'ポップコーン', kind: 'food' },
  { id: 'IN-03', word: 'かき氷', kind: 'food' },
  { id: 'IN-04', word: '納豆', kind: 'food' },
  { id: 'IN-05', word: '誕生日ケーキ', kind: 'food' },
  { id: 'IN-06', word: 'こたつ', kind: 'thing' },
  { id: 'IN-07', word: 'リモコン', kind: 'thing' },
  { id: 'IN-08', word: '目覚まし時計', kind: 'thing' },
  { id: 'IN-09', word: '冷蔵庫', kind: 'thing' },
  { id: 'IN-10', word: '傘', kind: 'thing' },
  { id: 'IN-11', word: '鍵', kind: 'thing' },
  { id: 'IN-12', word: 'マスク', kind: 'thing' },
  { id: 'IN-13', word: '充電器', kind: 'thing' },
  { id: 'IN-14', word: '福袋', kind: 'thing' },
  { id: 'IN-15', word: '卒業アルバム', kind: 'thing' },
  { id: 'IN-16', word: 'エレベーター', kind: 'thing' },
  { id: 'IN-17', word: 'コインランドリー', kind: 'place' },
  { id: 'IN-18', word: '水族館', kind: 'place' },
  { id: 'IN-19', word: '映画館', kind: 'place' },
  { id: 'IN-20', word: '回転寿司', kind: 'place' },
  { id: 'IN-21', word: '満員電車', kind: 'event' },
  { id: 'IN-22', word: '二度寝', kind: 'event' },
  { id: 'IN-23', word: '健康診断', kind: 'event' },
  { id: 'IN-24', word: '花粉症', kind: 'event' },
  { id: 'IN-25', word: '席替え', kind: 'event' },
  { id: 'IN-26', word: '修学旅行', kind: 'event' },
  { id: 'IN-27', word: 'じゃんけん', kind: 'event' },
  { id: 'IN-28', word: 'サンタクロース', kind: 'being' },
  { id: 'IN-29', word: '蚊', kind: 'being' },
  { id: 'IN-30', word: 'ペンギン', kind: 'being' },
];
