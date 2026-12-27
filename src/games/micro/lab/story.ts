// 「スキマ時間あるある」（Issue #67）：お題の出し方を変えた試作。
// 「撃ち落とせ！」のような命令の代わりに、スキマ時間の場面の一言で始まり、場面の結末で終わる。
// 遊びの中身は試作 20 種のまま使い、ここには言葉だけを置く（場面を足す・直すときはこのファイルだけ見ればよい）
import type { LabResult } from './hooks';
import type { Why } from './logic';
import type { LabId } from './tuning';

// 一言と結末は「前半、後半」の 2 拍で書く。「、」で間を置いて見せるため、「、」は必ず 1 つ
export type Scene = {
  id: LabId;
  clock: string;
  place: string;
  line: string;
  // 操作の説明。場面の一言だけでは指の動きが分からないので、小さく添える。命令の形にはしない
  how: string;
  ok: string;
  // 失敗の結末。画で起きたことと食い違わないよう、理由ごとに書く。late（時間切れ）は必ず持つ
  ng: { late: string } & Partial<Record<Why, string>>;
};

// 時刻の順。つづけて遊ぶと、朝から寝るまでの 1 日になる
export const SCENES: Scene[] = [
  {
    id: 'sort',
    clock: '7:20',
    place: 'ゴミ捨て場',
    line: '収集車、もう来てる',
    how: 'ゴミを、合う箱のほうへはらう',
    ok: '収集車、間に合った',
    ng: { late: '収集車、行っちゃった', wrong: 'ゴミ袋、戻ってきた' },
  },
  {
    id: 'wipe',
    clock: '8:05',
    place: '通勤電車',
    line: '電車、いまどこ？',
    how: '窓のくもりを指でこする',
    ok: 'ここだ、降ります！',
    ng: { late: '電車、乗り過ごした' },
  },
  {
    id: 'elevator',
    clock: '8:55',
    place: '会社の1階',
    line: '遅刻寸前、エレベーター',
    how: '友だちなら「開」、おばけなら「閉」',
    ok: '遅刻、ギリギリ回避',
    ng: { late: '結局、階段で8階', shut: '「開」のつもりが、「閉」', ghost: 'おばけと、相乗り' },
  },
  {
    id: 'pour',
    clock: '12:05',
    place: '給湯室',
    line: 'お昼は、カップ麺',
    how: '長押しでお湯。線のところで離す',
    ok: 'あと3分、待つだけ',
    ng: { late: 'お湯、入れ忘れた', over: 'スープ、うすい', under: '麺、かたいまま', spill: '給湯室、水びたし' },
  },
  {
    id: 'brush',
    clock: '12:55',
    place: '洗面所',
    line: '昼休み、あと3分',
    how: '上の歯と下の歯を、左右にゴシゴシ',
    ok: '午後も、いい笑顔',
    ng: { late: '青のり、夕方まで付いてた' },
  },
  {
    id: 'grow',
    clock: '15:10',
    place: '証明写真機',
    line: '証明写真、一発勝負',
    how: '長押しで近づく。点線と重なったら離す',
    ok: '免許証、奇跡の1枚',
    ng: { late: '椅子の高さで、時間切れ', over: 'この顔で、あと5年', under: '豆つぶの顔で、あと5年' },
  },
  {
    id: 'daruma',
    clock: '18:00',
    place: 'オフィス',
    line: '定時、そっと帰る',
    how: '長押しで進む・離すと止まる',
    ok: '定時で、帰れた',
    ng: { late: '気づけば、終電', seen: '帰りぎわ、「ちょっといい？」' },
  },
  {
    id: 'change',
    clock: '18:40',
    place: 'スーパーのレジ',
    line: '行列、進まない',
    how: '待つ間に、小銭をタップでぴったり用意',
    ok: '小銭、ぴったり',
    ng: { late: '後ろの視線、痛い', over: 'お釣りで、財布パンパン' },
  },
  {
    id: 'key',
    clock: '19:00',
    place: '家の前',
    line: 'アイス、溶けそう',
    how: '矢印の向きに、鍵をぐるっと回す',
    ok: 'アイス、間に合った',
    ng: { late: 'アイス、飲み物になった' },
  },
  {
    id: 'flip',
    clock: '19:30',
    place: '台所',
    line: '料理待ち、3分',
    how: 'きつね色になったらタップ。両面焼く',
    ok: '料理、お店の味',
    ng: { late: '料理、片面だけ', raw: '料理、中が生', burnt: '料理、焦げた' },
  },
  {
    id: 'vacuum',
    clock: '20:00',
    place: 'リビング',
    line: '来客まで、あと5分',
    how: 'なぞってほこりを吸う。靴下は吸わない',
    ok: '友だちに、「きれいだね」',
    ng: { late: 'ほこりと、お出迎え', sock: '靴下、吸いこんだ' },
  },
  {
    id: 'fold',
    clock: '21:15',
    place: 'テレビの前',
    line: 'ドラマ、いまCM中',
    how: '矢印の向きにはらって、服をたたむ',
    ok: '続きに、間に合った',
    ng: { late: '犯人の名前、聞き逃した' },
  },
  {
    id: 'stack',
    clock: '22:00',
    place: '流し',
    line: 'お風呂待ち、皿洗い',
    how: '皿が真上に来たらタップで重ねる',
    ok: '流しが、からっぽ',
    ng: { late: 'お風呂、冷めた', broken: '割れるのは、お気に入り' },
  },
  {
    id: 'shoot',
    clock: '23:50',
    place: '布団の中',
    line: '寝る直前、蚊が1匹',
    how: 'タップでスプレー。蚊の少し先をねらう',
    ok: '今夜は、ぐっすり',
    ng: { late: 'かゆくて、目がさえた', wrong: '耳元で、プ〜ン' },
  },
];

export const endingOf = (scene: Scene, r: LabResult): string => (r.success ? scene.ok : (scene.ng[r.why ?? 'late'] ?? scene.ng.late));

// 「前半、」と「後半」に分ける
export const beats = (line: string): [string, string] => {
  const i = line.indexOf('、') + 1;
  return [line.slice(0, i), line.slice(i)];
};

// 縦書き用。半角の数字・英字は横に寝るか、iPhone の Safari で前後の字と重なるので、全角にそろえる
export const tategaki = (text: string): string => text.replace(/[!-~]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0xfee0));

// コマの色。時刻から決めて、つづけて遊ぶと日が暮れていくように見せる
export type Tone = 'morning' | 'noon' | 'evening' | 'night';
export const toneOf = (clock: string): Tone => {
  const h = Number(clock.split(':')[0]);
  return h < 11 ? 'morning' : h < 17 ? 'noon' : h < 20 ? 'evening' : 'night';
};
