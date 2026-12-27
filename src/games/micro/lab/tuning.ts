// 試作ミニゲーム（Issue #67）の調整値。本番の tuning.ts とは分けて置く。
// 本番の TUNING.micro に足すと、その時点でラッシュ・ひとり用の出題に混ざるため。採用が決まったものだけ移す。
// 「大きくすると易しい / 難しい」を各値の横に書く。xxxMs のうち「速くなると縮む」ものは、時間 ÷ 倍率で使う
import { TUNING, type MicroTuning } from '../tuning';
import { CHORE_TUNING } from './chore-tuning';

export const LAB_TUNING = {
  pour: {
    enabled: true,
    baseMs: 4500,
    scales: true,
    params: {
      fillMs: 2600, // 空から満タンまでの時間（速くなると縮む）。大きくすると易しい
      targetMin: 50, // 線の高さの下限（%）
      targetMax: 86, // 線の高さの上限（%）
      tolerance: 6, // 線からのずれの許容（±%）。大きくすると易しい
      ignoreMs: 150, // これより短い押しは「触っただけ」として判定しない
    },
  },
  grow: {
    enabled: true,
    baseMs: 4500,
    scales: true,
    params: {
      growMs: 2400, // 最小から最大までの時間（速くなると縮む）。大きくすると易しい
      startScale: 0.22, // 押す前の大きさ（点線の最大を 1 とする目安）
      endScale: 1.2, // 押し続けたときの大きさの上限（ここまで行くと失敗）
      targetMin: 0.6, // 点線の大きさの下限
      targetMax: 1.0, // 点線の大きさの上限
      tolerance: 0.07, // 大きさのずれの許容（±）。大きくすると易しい
      curve: 1.4, // 1 より大きいと後半ほど速く育つ。大きくすると難しい
      ignoreMs: 150,
    },
  },
  daruma: {
    enabled: true,
    baseMs: 5000,
    scales: true,
    params: {
      runMs: 1400, // ゴールまでに進む必要のある時間の合計（速くなると縮む）。大きくすると難しい
      safeMinMs: 600, // 後ろを向いている時間の下限（速くなると縮む）。大きくすると易しい
      safeMaxMs: 800, // 同じく上限
      watchMinMs: 500, // こちらを見ている時間の下限（速くなると縮む）。大きくすると難しい
      watchMaxMs: 650, // 同じく上限
      warnMs: 420, // 振り向く前ぶれの時間（速くなると縮む）。大きくすると易しい
      warnFloorMs: 280, // 前ぶれの時間の下限。人の反応より短くしないため
      graceMs: 120, // 見られてから指を離すまでの猶予。大きくすると易しい
    },
  },
  order: {
    enabled: true,
    baseMs: 5000,
    scales: true,
    params: {
      countMin: 4, // 最初の数字の数
      countMax: 5, // 最高速度での数字の数。大きくすると難しい
      numberMax: 50, // 数字の上限
    },
  },
  memory: {
    enabled: true,
    baseMs: 4500,
    scales: true,
    params: {
      length: 3, // 光る回数。大きくすると難しい
      leadMs: 200, // 光り始めるまでの間（速くなると縮む）
      lightMs: 480, // 1 つが光っている時間（速くなると縮む）。大きくすると易しい
    },
  },
  ring: {
    enabled: true,
    baseMs: 4500,
    scales: true,
    params: {
      beats: 4, // 輪の数
      needHits: 3, // クリアに必要な数。大きくすると難しい
      approachMs: 1000, // 輪が出てから重なるまでの時間（速くなると縮む）。大きくすると易しい
      gapMinMs: 700, // 輪と輪の間隔の下限（速くなると縮む）
      gapMaxMs: 950, // 同じく上限
      toleranceMs: 160, // 重なる瞬間からのずれの許容（±）。大きくすると易しい
    },
  },
  bigger: {
    enabled: true,
    baseMs: 4500,
    scales: true,
    params: {
      needCorrect: 3, // クリアに必要な正解数。1 回でも間違えると失敗
      diffMin: 2, // 2 つの数の差の下限
      diffMax: 30, // 同じく上限
      trickRatio: 0.7, // 「小さい数ほど大きな字」にする割合。大きくすると難しい
      flipFromSpeed: 1.3, // この倍率から「小さいほう」のお題が混ざる。小さくすると難しい
    },
  },
  shadow: {
    enabled: true,
    baseMs: 4500,
    scales: true,
    params: {
      optionsMin: 3, // 最初の影の数
      optionsMax: 4, // 最高速度での影の数。大きくすると難しい
      nearFromSpeed: 1.3, // この倍率から、違いが 1 か所だけの影になる。小さくすると難しい
    },
  },
  shoot: {
    enabled: true,
    baseMs: 4500,
    scales: true,
    params: {
      ammo: 3, // 撃てる回数。大きくすると易しい
      sweepMs: 1500, // 的が端から端まで動く時間（速くなると縮む）。大きくすると易しい
      flightMs: 380, // 弾が届くまでの時間。大きくすると先読みが要って難しい
      radius: 10, // 当たりの幅（±、画面の幅に対する %）。大きくすると易しい
    },
  },
  wipe: {
    enabled: true,
    baseMs: 4500,
    scales: true,
    params: {
      brushRatio: 0.14, // こする太さ（半径、画面の幅に対する割合）。大きくすると易しい
      needStartRatio: 0.65, // 最初にふき取る必要のある割合
      needEndRatio: 0.8, // 最高速度でふき取る必要のある割合。大きくすると難しい
    },
  },
  // 家事・日常アクション系の 10 種
  ...CHORE_TUNING,
} satisfies Record<string, MicroTuning>;

// 「スキマ時間あるある」の間の取り方。難しさには影響しない
export const STORY_TUNING = {
  introMs: 2200, // 場面の一言と遊び方を見せる時間。大きくすると、ゆっくり読める
  endingMs: 2200, // 結末を見せる時間（つづけて遊ぶとき）
  beatMs: 420, // 結末の前半（「電車、」）から後半（「乗り過ごした」）までの間
};

export type LabId = keyof typeof LAB_TUNING;

// 制限時間から今の倍率を逆算する。本番の部品（MicroProps）は制限時間しか受け取らないので、同じ受け渡しのまま移せるように
export const labSpeed = (id: LabId, duration: number): number =>
  duration > 0 ? Math.max(1, Math.min(TUNING.speed.max, LAB_TUNING[id].baseMs / duration)) : TUNING.speed.max;

// 倍率 1 のとき from、最高速度のとき to
export const bySpeed = (from: number, to: number, speed: number): number =>
  from + ((to - from) * (speed - 1)) / Math.max(0.01, TUNING.speed.max - 1);
