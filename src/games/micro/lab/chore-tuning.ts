// 家事・日常アクション系の試作（Issue #67 の 2 回目）の調整値。書き方の決まりは tuning.ts と同じ。
// 「xxxPct」は遊ぶ面の横幅に対する %（縦横で長さの単位をそろえるため、距離はすべて横幅を基準にする）
import type { MicroTuning } from '../tuning';

export const CHORE_TUNING = {
  fold: {
    enabled: true,
    baseMs: 4500,
    scales: true,
    params: {
      stepsMin: 3, // 最初のたたむ回数
      stepsMax: 4, // 最高速度でのたたむ回数。大きくすると難しい
      swipePct: 12, // はらったと見なす長さ。大きくすると難しい
    },
  },
  stack: {
    enabled: true,
    baseMs: 4500,
    scales: true,
    params: {
      platesMin: 3, // 最初の重ねる枚数
      platesMax: 4, // 最高速度での枚数。大きくすると難しい
      sweepMs: 1200, // 皿が端から端まで動く時間（速くなると縮む）。大きくすると易しい
      fallMs: 200, // 皿が落ちて次が出るまでの時間（速くなると縮む）
      tolerancePct: 12, // 下の皿からのずれの許容（±）。大きくすると易しい
    },
  },
  sort: {
    enabled: true,
    baseMs: 4500,
    scales: true,
    params: {
      itemsMin: 3, // 最初のゴミの数
      itemsMax: 4, // 最高速度でのゴミの数。大きくすると難しい
      swipePct: 12, // はらったと見なす長さ。大きくすると難しい
    },
  },
  vacuum: {
    enabled: true,
    baseMs: 5000,
    scales: true,
    params: {
      dustMin: 6, // 最初のほこりの数
      dustMax: 7, // 最高速度でのほこりの数。大きくすると難しい
      socksMin: 1, // 最初の靴下の数（吸うと失敗）
      socksMax: 2, // 最高速度での靴下の数。大きくすると難しい
      suckPct: 11, // ほこりを吸える距離。大きくすると易しい
      sockPct: 7, // 靴下を吸ってしまう距離。大きくすると難しい
    },
  },
  brush: {
    enabled: true,
    baseMs: 4500,
    scales: true,
    params: {
      strokesMin: 3, // 上下それぞれの、みがく回数（最初）
      strokesMax: 4, // 同じく最高速度のとき。大きくすると難しい
      strokePct: 20, // 1 回と数える横の長さ。大きくすると難しい
    },
  },
  key: {
    enabled: true,
    baseMs: 4500,
    scales: true,
    params: {
      turnDeg: 270, // 鍵を回す角度。大きくすると難しい
      doubleFromSpeed: 1.3, // この倍率から二重ロック（右に回したあと左、など）になる。小さくすると難しい
      doubleTurnDeg: 180, // 二重ロックのときの 1 つあたりの角度
    },
  },
  elevator: {
    enabled: true,
    baseMs: 4500,
    scales: true,
    params: {
      visitorsMin: 3, // 最初の来る人数
      visitorsMax: 4, // 最高速度での人数。大きくすると難しい
      swapFromSpeed: 1.3, // この倍率から、開と閉のボタンの位置が入れ替わることがある。小さくすると難しい
      settleMs: 260, // 扉が動いて次が来るまでの時間（速くなると縮む）
    },
  },
  change: {
    enabled: true,
    baseMs: 5000,
    scales: true,
    params: {
      need: 3, // 答えの枚数。大きくすると難しい
      extra: 3, // 余分に混ぜる硬貨の枚数。大きくすると難しい
      wideFromSpeed: 1.3, // この倍率から 500 円と 5 円も混ざる。小さくすると難しい
    },
  },
  fridge: {
    enabled: true,
    baseMs: 5000,
    scales: true,
    params: {
      snapPct: 12, // すき間に吸いつく距離。大きくすると易しい
      grabPct: 14, // 食材をつかめる距離。大きくすると易しい
      decoyFromSpeed: 1.3, // この倍率から、冷蔵庫に入れない物が混ざる。小さくすると難しい
    },
  },
  flip: {
    enabled: true,
    baseMs: 4800,
    scales: true,
    params: {
      sides: 2, // 焼く面の数
      cookMinMs: 1900, // 焼き始めてからこげるまでの時間の下限（速くなると縮む）。大きくすると易しい
      cookMaxMs: 2300, // 同じく上限。下限との差があるので、時間だけを覚えても当たらない
      goodFromRatio: 0.55, // きつね色になる焼け具合。小さくすると易しい
      goodToRatio: 0.88, // こげ始める焼け具合。大きくすると易しい
      flipMs: 340, // 宙に浮いている時間（速くなると縮む）
    },
  },
} satisfies Record<string, MicroTuning>;
