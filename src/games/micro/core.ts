// 瞬間ミニゲーム（数秒で終わる小さなゲーム）の共通部分。
// 各端末がローカルで遊び、結果（スコアと成否）だけをホストに送る。
// 配置などの乱数は seed から生成するので、全員が同じ問題を遊ぶ。
import { random, recordingScript, rng } from '../random';
import { enabledMicroIds, speedForStage, TUNING, type MicroTuning, type Tuning } from './tuning';

export type MicroResult = { score: number; success: boolean };

// 失敗の理由。場面つきのミニゲームが、画で起きたことに合わせて結末を言い分けるために使う
// （生焼けなのに「焦げた」と出ると、画と言葉が食い違って笑えないため）
export type Why =
  | 'shut'
  | 'ghost'
  | 'late'
  | 'over'
  | 'under'
  | 'spill'
  | 'raw'
  | 'burnt'
  | 'seen'
  | 'wrong'
  | 'sock'
  | 'broken';
// 自分の画面だけで使う結果。理由はスコアにも成否にも関わらないので、ホストには送らない
export type PlayResult = MicroResult & { why?: Why };

// 「スキマ時間あるある」の場面（Issue #67、D-108）。命令の代わりに場面の一言で始まり、「クリア！」「ミス！」の代わりに場面の結末で終わる。
// 一言（title）と結末は「前半、後半」の 2 拍で書く。「、」で間を置いて見せるため、「、」は必ず 1 つ
export type Scene = {
  clock: string;
  place: string;
  ok: string;
  // late（時間切れ）は必ず持つ。書いていない理由のときもこれを出す（失敗が 1 通りしかないゲームは late だけを書く）
  ng: { late: string } & Partial<Record<Why, string>>;
};

export type MicroMeta = {
  id: string;
  // 画面に大きく出す言葉。場面つきなら場面の一言（今はすべて場面つき）
  title: string;
  hint: string;
  baseMs: number;
  // ラッシュで速くなるか（時間感覚のゲームなどは固定）
  scales: boolean;
  scene?: Scene;
};

// 表示用の文言だけをここに持ち、制限時間（baseMs / scales）は調整値 TUNING.micro から合成する
const TIMING_SEC = TUNING.micro.timing.params.targetMs / 1000;
// id を TUNING.micro のキーで型付けし、調整値のないミニゲームを足したら型エラーで気づけるようにする（R-06）
type MicroId = keyof typeof TUNING.micro;
const MICRO_TEXT: (Pick<MicroMeta, 'title' | 'hint' | 'scene'> & { id: MicroId })[] = [
  // hint は操作の説明で、場面の一言だけでは指の動きが分からないので小さく添える。命令の形にはしない。
  // 時刻は 1 日の中で重ならないようにする（並びは TUNING.micro と同じで、時刻順ではない）
  {
    id: 'mash',
    title: '先着チケット、10時発売',
    hint: '「更新」ボタンをとにかく連打',
    scene: { clock: '10:00', place: '非常階段', ok: 'まさかの、最前列', ng: { late: 'チケット、3秒で完売' } },
  },
  {
    id: 'stop',
    title: 'シャワー、適温はどこ？',
    hint: '針が緑のところに来たらタップ',
    scene: {
      clock: '6:40',
      place: 'お風呂場',
      ok: 'ちょうどいい、目が覚めた',
      ng: { late: '浴びる前に、出勤時間', under: 'つめたっ、まだ水だった', over: 'あつっ、熱湯だった' },
    },
  },
  {
    id: 'whack',
    title: '画面共有中、通知が来た',
    hint: '出てきた通知をタップ',
    scene: { clock: '11:00', place: 'オンライン会議', ok: '通知、バレずに消した', ng: { late: '通知、全員に見られた' } },
  },
  {
    id: 'dodge',
    title: '急な雨、傘がない',
    hint: '指を左右に動かして、雨つぶをよける',
    scene: { clock: '16:20', place: '外回り', ok: '奇跡的に、ぬれてない', ng: { late: '商談の前に、ずぶぬれ' } },
  },
  {
    id: 'balloon',
    title: 'サプライズ、風船係',
    hint: 'タップでふくらむ。割れる前にストップ',
    scene: {
      clock: '20:30',
      place: 'リビング',
      ok: '主役、うれし泣き',
      ng: { late: '主役、もう帰ってきた', over: 'パーン、サプライズ終了', under: '風船、しょんぼり' },
    },
  },
  {
    id: 'count',
    title: '出張みやげ、何人分？',
    hint: '一瞬だけ出る顔の数は？',
    scene: {
      clock: '13:30',
      place: '駅の売店',
      ok: 'おみやげ、ぴったり配れた',
      ng: { late: '迷ってるうちに、発車', over: '余ったぶんで、もめる', under: 'おみやげ、自分の分がない' },
    },
  },
  {
    id: 'color',
    title: 'お絵かき、これ何色？',
    hint: '言葉ではなく「文字の色」を選ぶ',
    scene: {
      clock: '18:30',
      place: '保育園のお迎え',
      ok: 'ぜんぶ正解、ほめられた',
      ng: { late: 'お絵かき、もう飽きてた', wrong: 'ちがうよ、と泣かれた' },
    },
  },
  {
    id: 'math',
    title: '家計簿、1円合わない',
    hint: '正しい答えを選ぶ',
    scene: {
      clock: '22:30',
      place: '食卓',
      ok: '1円まで、ぴったり',
      ng: { late: '来月から、本気出す', wrong: '計算するほど、ずれていく' },
    },
  },
  {
    id: 'odd',
    title: '待合室の雑誌、まちがい探し',
    hint: '1つだけ違うものをタップ',
    scene: {
      clock: '9:10',
      place: '歯医者',
      ok: '見つけた、誰にも言えない',
      ng: { late: 'いいところで、呼ばれた', wrong: 'これだ、と思ったのに' },
    },
  },
  {
    id: 'timing',
    title: `夜食のレンジ、あと${TIMING_SEC}秒`,
    // 公開済みの動画の説明欄で「1つずつ練習 → 3秒ぴったり！」と案内しているので、この言葉を残して探せるようにする
    hint: `${TIMING_SEC}秒ぴったりだと思ったらタップ`,
    scene: {
      clock: '23:30',
      place: '夜中の台所',
      ok: '夜食、誰にもバレてない',
      ng: { late: 'チーン、家族が起きた', under: 'まんなか、まだ冷たい' },
    },
  },
  {
    id: 'elevator',
    title: '遅刻寸前、エレベーター',
    hint: '友だちなら「開」、おばけなら「閉」',
    scene: {
      clock: '8:55',
      place: '会社の1階',
      ok: '遅刻、ギリギリ回避',
      ng: { late: '結局、階段で8階', shut: '「開」のつもりが、「閉」', ghost: 'おばけと、相乗り' },
    },
  },
  {
    id: 'sort',
    title: '収集車、もう来てる',
    hint: 'ゴミを、合う箱のほうへはらう',
    scene: {
      clock: '7:20',
      place: 'ゴミ捨て場',
      ok: '収集車、間に合った',
      ng: { late: '収集車、行っちゃった', wrong: 'ゴミ袋、戻ってきた' },
    },
  },
  {
    id: 'shoot',
    title: '寝る直前、蚊が1匹',
    hint: 'タップでスプレー。蚊の少し先をねらう',
    scene: {
      clock: '23:50',
      place: '布団の中',
      ok: '今夜は、ぐっすり',
      ng: { late: 'かゆくて、目がさえた', wrong: '耳元で、プ〜ン' },
    },
  },
  {
    id: 'daruma',
    title: '定時、そっと帰る',
    hint: '長押しで進む・離すと止まる',
    scene: {
      clock: '18:00',
      place: 'オフィス',
      ok: '定時で、帰れた',
      ng: { late: '気づけば、終電', seen: '帰りぎわ、「ちょっといい？」' },
    },
  },
  {
    id: 'pour',
    title: 'お昼は、カップ麺',
    hint: '長押しでお湯。線のところで離す',
    scene: {
      clock: '12:05',
      place: '給湯室',
      ok: 'あと3分、待つだけ',
      ng: { late: 'お湯、入れ忘れた', over: 'スープ、うすい', under: '麺、かたいまま', spill: '給湯室、水びたし' },
    },
  },
  {
    id: 'flip',
    title: '料理待ち、3分',
    hint: 'きつね色になったらタップ。両面焼く',
    scene: {
      clock: '19:30',
      place: '台所',
      ok: '料理、お店の味',
      ng: { late: '料理、片面だけ', raw: '料理、中が生', burnt: '料理、焦げた' },
    },
  },
  {
    id: 'grow',
    title: '証明写真、一発勝負',
    hint: '長押しで近づく。点線と重なったら離す',
    scene: {
      clock: '15:10',
      place: '証明写真機',
      ok: '免許証、奇跡の1枚',
      ng: { late: '椅子の高さで、時間切れ', over: 'この顔で、あと5年', under: '豆つぶの顔で、あと5年' },
    },
  },
  {
    id: 'wipe',
    title: '電車、いまどこ？',
    hint: '窓のくもりを指でこする',
    scene: { clock: '8:05', place: '通勤電車', ok: 'ここだ、降ります！', ng: { late: '電車、乗り過ごした' } },
  },
  {
    id: 'vacuum',
    title: '来客まで、あと5分',
    hint: 'なぞってほこりを吸う。靴下は吸わない',
    scene: {
      clock: '20:00',
      // 「リビング」は 20:30 の風船係が使っている
      place: '散らかった部屋',
      ok: '友だちに、「きれいだね」',
      ng: { late: 'ほこりと、お出迎え', sock: '靴下、吸いこんだ' },
    },
  },
  {
    id: 'brush',
    title: '昼休み、あと3分',
    hint: '上の歯と下の歯を、左右にゴシゴシ',
    scene: { clock: '12:55', place: '洗面所', ok: '午後も、いい笑顔', ng: { late: '青のり、夕方まで付いてた' } },
  },
  {
    id: 'key',
    title: 'アイス、溶けそう',
    hint: '矢印の向きに、鍵をぐるっと回す',
    scene: { clock: '19:00', place: '家の前', ok: 'アイス、間に合った', ng: { late: 'アイス、飲み物になった' } },
  },
  {
    id: 'stack',
    title: 'お風呂待ち、皿洗い',
    hint: '皿が真上に来たらタップで重ねる',
    scene: {
      clock: '22:00',
      place: '流し',
      ok: '流しが、からっぽ',
      ng: { late: 'お風呂、冷めた', broken: '割れるのは、お気に入り' },
    },
  },
];

export const MICRO_META: MicroMeta[] = MICRO_TEXT.map((m) => {
  const t: MicroTuning = TUNING.micro[m.id];
  return { ...m, baseMs: t.baseMs, scales: t.scales };
});

export const MICRO_IDS = MICRO_META.map((m) => m.id);
export const microMeta = (id: string) => MICRO_META.find((m) => m.id === id) ?? MICRO_META[0];

// ひとり用で、終わってから次へ進むまでの時間。場面つきは結末を読む分だけ長い
export const soloVerdictMs = (id: string): number => (microMeta(id).scene ? TUNING.scene.endingMs : TUNING.stage.verdictMs);

// シード付き乱数（mulberry32）。実体は ../random.ts（録画モードの乱数と同じもの）
export { rng };

export const randInt = (r: () => number, min: number, max: number) => min + Math.floor(r() * (max - min + 1));

export const shuffleWith = <T,>(r: () => number, arr: readonly T[]): T[] => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// ---------- ホスト側のラウンド管理 ----------

export const LIVES = TUNING.lives.default;

// 何ステージ目か → スピード倍率（調整値は tuning.ts。既存の import のためにここからも公開する）
export { speedForStage };

// 直前と同じゲームが続かないように次のゲームを選ぶ。enabled: false のミニゲームは出さない。
// stage（1 始まり）を渡すと、録画の台本（?micro=）があればその順に出す（台本の長さを超えたら先頭に戻る）。
// 台本の中の無効な ID・enabled: false のものは飛ばしてふだんどおり選ぶ
export const nextMicroId = (prev?: string, t: Tuning = TUNING, stage?: number) => {
  const enabled = new Set(enabledMicroIds(t));
  const planned = recordingScript().micro;
  if (stage !== undefined && Number.isInteger(stage) && stage >= 1 && planned.length > 0) {
    const id = planned[(stage - 1) % planned.length];
    if (enabled.has(id)) return id;
  }
  const pool = MICRO_IDS.filter((id) => id !== prev && enabled.has(id));
  return pool[Math.floor(random() * pool.length)];
};

export type MicroRound = {
  microId: string;
  seed: number;
  startAt: number;
  duration: number;
  endsAt: number;
  results: Record<string, MicroResult>;
};

export const startMicroRound = (microId: string, now: number, speed = 1, introMs: number = TUNING.rush.introMs): MicroRound => {
  const meta = microMeta(microId);
  const duration = Math.round(meta.scales ? meta.baseMs / speed : meta.baseMs);
  const startAt = now + introMs;
  return {
    microId,
    seed: Math.floor(random() * 2 ** 31),
    startAt,
    duration,
    // 通信遅延・時計のずれを吸収する猶予
    endsAt: startAt + duration + TUNING.rush.graceMs,
    results: {},
  };
};

// 今の倍率。残り時間ではなくラウンドの制限時間から出すので、遅れて画面を開いた人も同じ問題・同じ速さになる
export const roundSpeed = (round: MicroRound): number => {
  const meta = microMeta(round.microId);
  return meta.scales ? Math.max(1, Math.min(TUNING.speed.max, meta.baseMs / round.duration)) : 1;
};

export const submitMicro = (round: MicroRound, by: string, result: unknown): MicroRound => {
  if (by in round.results || !result || typeof result !== 'object') return round;
  const { score, success } = result as Partial<MicroResult>;
  if (typeof score !== 'number' || !Number.isFinite(score)) return round;
  return {
    ...round,
    results: { ...round.results, [by]: { score: Math.max(0, Math.min(100000, Math.round(score))), success: success === true } },
  };
};

// 3秒ぴったりの判定表示。成否（success）は clear 以上、perfect / close は表示だけで、スコア・ライフには影響しない。
// perfect は「画面の誤差表示が 0.00秒 になる」範囲だけ（見た目と判定を食い違わせないため diff < perfectMs）
export type TimingGrade = 'perfect' | 'close' | 'clear' | 'miss';
export const gradeTiming = (
  diffMs: number,
  p: { perfectMs: number; closeMs: number; toleranceMs: number } = TUNING.micro.timing.params,
): TimingGrade => {
  const d = Math.abs(diffMs);
  if (d < p.perfectMs) return 'perfect';
  if (d <= p.closeMs) return 'close';
  if (d <= p.toleranceMs) return 'clear';
  return 'miss';
};

export const allSubmitted = (round: MicroRound, order: string[]) => order.every((id) => id in round.results);

export const resultOf = (round: MicroRound, id: string): MicroResult => round.results[id] ?? { score: 0, success: false };

// スコアの高い順に順位（同点は同順位）を付ける
export const rankByScore = (round: MicroRound, order: string[]): { id: string; rank: number; result: MicroResult }[] => {
  const rows = order.map((id) => ({ id, result: resultOf(round, id) }));
  rows.sort((a, b) => b.result.score - a.result.score);
  return rows.map((r) => ({ ...r, rank: rows.findIndex((x) => x.result.score === r.result.score) }));
};
