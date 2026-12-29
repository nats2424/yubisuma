// 瞬間ミニゲーム（数秒で終わる小さなゲーム）の共通部分。
// 各端末がローカルで遊び、結果（スコアと成否）だけをホストに送る。
// 配置などの乱数は seed から生成するので、全員が同じ問題を遊ぶ。
import { random, recordingScript, rng } from '../random';
import { enabledMicroIds, speedForStage, TUNING, type MicroTuning, type Tuning } from './tuning';

export type MicroResult = { score: number; success: boolean };

// 失敗の理由。場面つきのミニゲームが、画で起きたことに合わせて結末を言い分けるために使う
// （生焼けなのに「焦げた」と出ると、画と言葉が食い違って笑えないため）
export type Why = 'late' | 'over' | 'under' | 'spill' | 'raw' | 'burnt' | 'seen';
// 自分の画面だけで使う結果。理由はスコアにも成否にも関わらないので、ホストには送らない
export type PlayResult = MicroResult & { why?: Why };

// 「スキマ時間あるある」の場面（Issue #67、D-108）。命令の代わりに場面の一言で始まり、「クリア！」「ミス！」の代わりに場面の結末で終わる。
// 一言（title）と結末は「前半、後半」の 2 拍で書く。「、」で間を置いて見せるため、「、」は必ず 1 つ
export type Scene = {
  clock: string;
  place: string;
  ok: string;
  // late（時間切れ）は必ず持つ。書いていない理由のときもこれを出す
  ng: { late: string } & Partial<Record<Why, string>>;
};

export type MicroMeta = {
  id: string;
  // 画面に大きく出す指示（メイドイン〜風の一言）。場面つきなら場面の一言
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
  { id: 'mash', title: '連打！', hint: 'ボタンをとにかく連打' },
  { id: 'stop', title: '止めろ！', hint: '針が緑のゾーンに来たらタップ' },
  { id: 'whack', title: 'タッチ！', hint: '出てきた的をタップ' },
  { id: 'dodge', title: 'よけろ！', hint: '指（マウス）を左右に動かして落下物をよける' },
  { id: 'balloon', title: 'ふくらませろ！', hint: 'タップでふくらむ。割れる前にストップ' },
  { id: 'count', title: 'かぞえろ！', hint: '一瞬だけ出るマークの数は？' },
  { id: 'color', title: '文字の色は？', hint: '書いてある言葉ではなく「文字の色」を選ぶ' },
  { id: 'math', title: '計算！', hint: '正しい答えを選ぶ' },
  { id: 'odd', title: '仲間はずれ！', hint: '1つだけ違うものをタップ' },
  { id: 'timing', title: `${TIMING_SEC}秒ぴったり！`, hint: `スタートから${TIMING_SEC}秒だと思ったらタップ` },
  // 場面つき。hint は操作の説明で、場面の一言だけでは指の動きが分からないので小さく添える。命令の形にはしない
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
