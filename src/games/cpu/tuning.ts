// おためし部屋（J-37）の CPU の調整値を 1 か所に集めたもの（設計 docs/dev/02-architecture.md §15.5）。
// 強さ・確率・時間はすべて仮定の初期値。AC-T6 のシミュレーション（src/__tests__/trial-sim.test.ts）と
// 公開後の trial_over.rank の分布を見て直す。値を変えたら `npm test`（validateCpuTuning・シミュレーション）で確かめる。
// 「大きくすると CPU が強い / 弱い」を各値の横に書いている。
import { VOTE_MS, WRITE_MS } from '../bluff/logic';
import { ANSWER_MS as MAJORITY_ANSWER_MS } from '../majority/logic';
import { MICRO_IDS } from '../micro/core';
import { WRITE_MS as MATCH_WRITE_MS } from '../match/logic';
import { TUNING } from '../micro/tuning';
import { ANSWER_MS } from '../quiz/logic';
import { GO_TIMEOUT_MS, MIN_HUMAN_MS } from '../reaction/logic';

export type CpuTier = 'fast' | 'normal' | 'slow';
export const CPU_TIERS: readonly CpuTier[] = ['fast', 'normal', 'slow'];

// paceMs：成功の点を出題から計算するゲームで、1 手（1 人・1 個・1 往復など）にかける時間の範囲。大きくすると点が下がって弱い。
// 書いていなければ rush.reactMs を使う
export type ScoreRange = { success: [number, number]; fail: [number, number]; paceMs?: [number, number] };

export type CpuTuning = {
  count: number; // CPU の人数（PO 判断 D-76。推奨の 3 人で仮置き）。1〜3
  names: Record<CpuTier, string[]>; // 先頭が既定、残りは人間の名前と重なったときの予備
  reaction: {
    centerMs: Record<CpuTier, number>; // 1 ラウンド目のタイムの中心。大きくすると弱い
    spread: number; // ばらつき（中心 × (1 ± spread)）
    foulRate: Record<CpuTier, number>; // 1 ラウンドあたりのフライングの確率。大きくすると弱い
    missRate: number; // 押し忘れの確率。大きくすると弱い
    minMs: number; // 出すタイムの下限（MIN_HUMAN_MS より上）
    maxMs: number; // 出すタイムの上限（GO_TIMEOUT_MS より十分下）
  };
  rush: {
    baseSuccess: Record<CpuTier, number>; // 1 ステージ目の成功確率。大きくすると強い
    decayPerStage: number; // 1 ステージごとに下がる成功確率。大きくすると早く脱落する
    minSuccess: number; // 成功確率の下限
    maxSuccess: number; // 成功確率の上限
    submitWindow: [number, number]; // 結果を送る時刻（制限時間に対する割合の範囲）
    reactMs: [number, number]; // 「定時、そっと帰る」「料理待ち、3分」での反応の遅れの範囲。大きくすると点が下がって弱い
    score: { default: ScoreRange; byMicro: Record<string, ScoreRange> }; // 送るスコアの「それらしい範囲」
  };
  // クイズ大会は腕前に合わせない（正解を知っているかどうかの勝負なので、合わせる意味がうすい）
  quiz: {
    trapRate: Record<CpuTier, number>; // ひっかけの答えを選ぶ確率。大きくすると弱い
    correctRate: Record<CpuTier, number>; // 正解する確率。大きくすると強い。残りは、もう 1 つのまちがい
    answerMs: Record<CpuTier, [number, number]>; // 問題が出てから答えるまでの時間の範囲
    nextMs: number; // 答え合わせで「次へ」を押すまでの時間
  };
  // ブラフゲームも腕前に合わせない。CPU は嘘の出来を読めないので、だまされるかどうかはくじ引き
  bluff: {
    truthRate: Record<CpuTier, number>; // 本当の答えを選ぶ確率。大きくすると強い（だまされにくい）
    writeMs: Record<CpuTier, [number, number]>; // 問題が出てから嘘を書き終えるまでの時間の範囲
    voteMs: Record<CpuTier, [number, number]>; // 答えが並んでから選ぶまでの時間の範囲
    nextMs: number; // 答え合わせで「次へ」を押すまでの時間
  };
  // 一致ゲームは協力なので強さがない。何を書くかはお題の分布（match/topics.ts）のくじ引きで決め、ここは時間だけ
  match: {
    answerMs: Record<CpuTier, [number, number]>; // お題が出てから書き終えるまでの時間の範囲
  };
  // 腕前に合わせる（PO 判断 D-77。推奨の「採る」で仮置き）
  // 多数派ゲームも腕前に合わせない。CPU は問題ごとの lean（ふつうの人が a を選ぶ割合の目安）に沿って答える。
  // 人間が「みんなはこっち」と読めば当たりやすくするため、五分五分のくじにはしない
  majority: {
    follow: Record<CpuTier, number>; // lean への従い方。1 で目安どおり、小さいほど五分五分に寄る（ばらつく）、大きいほど目安を強める
    minP: number; // a を選ぶ確率の下限（上限は 1 - minP）。全員がいつも同じ答えにならないようにする
    answerMs: Record<CpuTier, [number, number]>; // 問題が出てから答えるまでの時間の範囲
  };
  adapt: {
    enabled: boolean;
    fromRound: number; // 何ラウンド目・何ステージ目から合わせるか
    weight: number; // 0〜1。大きいほど人間の腕前に強く寄せる
    // 反射神経：人間のタイムの中央値に掛ける倍率（CPU の段ごと）。小さくすると強い
    ratio: Record<CpuTier, number>;
  };
};

export const CPU_TUNING: CpuTuning = {
  count: 3,
  names: {
    fast: ['せっかちロボ', 'すばやロボ', 'いそぎロボ'],
    normal: ['きっちりロボ', 'まじめロボ', 'ふつうロボ'],
    slow: ['のんびりロボ', 'ゆったりロボ', 'まったりロボ'],
  },
  reaction: {
    centerMs: { fast: 300, normal: 340, slow: 400 },
    spread: 0.1,
    foulRate: { fast: 0.08, normal: 0.03, slow: 0.03 },
    missRate: 0.01,
    minMs: 150,
    maxMs: 1200,
  },
  rush: {
    baseSuccess: { fast: 0.97, normal: 0.93, slow: 0.88 },
    // 07 §5.5 の仮定は 0.03。AC-T6 のシミュレーションで、ふつうの人間役の 1 位が 30% を割ったので 0.0375 に上げた（02 §13）
    decayPerStage: 0.0375,
    minSuccess: 0.05,
    maxSuccess: 0.99,
    submitWindow: [0.35, 0.9],
    reactMs: [150, 300], // 仮定。画の変化を見て指を動かすまでの、人の反応の目安
    score: {
      default: { success: [300, 900], fail: [0, 299] },
      // 各ミニゲームの View が出すスコアの形（micro/action.tsx・brain.tsx）に合わせた目安
      byMicro: {
        mash: { success: [25, 45], fail: [5, 24] },
        stop: { success: [880, 1000], fail: [0, 870] },
        whack: { success: [6, 12], fail: [0, 5] },
        dodge: { success: [4000, 6000], fail: [300, 3999] },
        balloon: { success: [100, 280], fail: [0, 0] },
        count: { success: [1000, 4000], fail: [0, 0] },
        color: { success: [3, 8], fail: [0, 2] },
        math: { success: [3, 7], fail: [0, 2] },
        odd: { success: [1000, 4000], fail: [0, 0] },
        timing: { success: [2750, 3000], fail: [0, 2749] },
        // タップ・はらう操作の 3 種。失敗はどれも 0 点。paceMs は順に、1 人・1 個・ねらい始めてから撃つまで（仮定）
        elevator: { success: [1900, 2850], fail: [0, 0], paceMs: [380, 680] },
        sort: { success: [2200, 3300], fail: [0, 0], paceMs: [420, 750] },
        shoot: { success: [1950, 3900], fail: [0, 0], paceMs: [300, 900] },
        // ここから下は、場面つきで足したもの。失敗はどれも 0 点。
        // cpu/rush.ts の FINISH にあるもの（daruma・flip など）の成功の点は出題から計算する。ここの success は倍率 1 のときの幅の目安
        daruma: { success: [1150, 2600], fail: [0, 0] },
        pour: { success: [880, 1000], fail: [0, 0] },
        flip: { success: [1250, 2150], fail: [0, 0] },
        grow: { success: [880, 1000], fail: [0, 0] },
        // 指を 1 秒に 600〜1800px 動かして拭いたときの点に合わせた（制限時間に比例して縮む）
        wipe: { success: [1800, 3200], fail: [0, 0] },
        // なぞる・回す・重ねる 4 種。paceMs は順に、ほこり 1 つ・こする 1 回・90 度・タップの遅れ（仮定）
        vacuum: { success: [2200, 3350], fail: [0, 0], paceMs: [280, 460] },
        brush: { success: [2650, 3550], fail: [0, 0], paceMs: [140, 260] },
        key: { success: [2800, 3650], fail: [0, 0], paceMs: [220, 420] },
        stack: { success: [1800, 2100], fail: [0, 0], paceMs: [1, 90] },
      },
    },
  },
  // 値はすべて仮定。人が実際にひっかかる割合は分かっていない
  quiz: {
    trapRate: { fast: 0.6, normal: 0.35, slow: 0.45 },
    correctRate: { fast: 0.3, normal: 0.55, slow: 0.4 },
    answerMs: { fast: [2500, 5000], normal: [4000, 7500], slow: [6000, 10000] },
    nextMs: 800,
  },
  // 値はすべて仮定。人より先に書き終えて、人間を待たせないようにしている
  bluff: {
    truthRate: { fast: 0.25, normal: 0.4, slow: 0.35 },
    writeMs: { fast: [3000, 6000], normal: [5000, 9000], slow: [7000, 13000] },
    voteMs: { fast: [2500, 5000], normal: [4000, 7500], slow: [6000, 10000] },
    nextMs: 800,
  },
  // 値はすべて仮定。lean も作り手の見立てで、調査データではない
  majority: {
    follow: { fast: 1.2, normal: 1.0, slow: 0.6 },
    minP: 0.1,
    answerMs: { fast: [2500, 5000], normal: [4000, 7500], slow: [6000, 10000] },
  },
  match: {
    answerMs: { fast: [3000, 6000], normal: [5000, 9000], slow: [7000, 13000] },
  },
  adapt: {
    enabled: true,
    fromRound: 2,
    // 07 §5.5 の仮定は weight 0.7・倍率 0.92 / 1.0 / 1.12。AC-T6 のシミュレーションで、ふつうの人間役の 1 位が 17%・
    // 遅い人間役の 1 位が 2% だったので、寄せ方を強め、倍率を全体に遅い側へずらした（02 §13）
    weight: 0.9,
    ratio: { fast: 1.0, normal: 1.08, slow: 1.18 },
  },
};

const isProb = (v: number) => Number.isFinite(v) && v >= 0 && v <= 1;
const isRange = (r: unknown, lo: number, hi: number): boolean =>
  Array.isArray(r) && r.length === 2 && r.every((v) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi) && r[0] <= r[1];

// 違反の説明（日本語）の配列。空なら妥当（micro/tuning.ts の validateTuning と同じ書き方）
export function validateCpuTuning(t: CpuTuning): string[] {
  const errors: string[] = [];
  const prob = (path: string, v: number) => {
    if (!isProb(v)) errors.push(`${path} は 0〜1 にしてください（今は ${v}）`);
  };

  // 人間と合わせて 4 人まで（結果画面を幅 360px で崩さない前提）
  if (!Number.isInteger(t.count) || t.count < 1 || t.count > 3) errors.push(`count は 1〜3 の整数にしてください（今は ${t.count}）`);

  const seen = new Set<string>();
  for (const tier of CPU_TIERS) {
    const list = t.names[tier];
    if (!Array.isArray(list) || list.length === 0) {
      errors.push(`names.${tier} が空です`);
      continue;
    }
    for (const n of list) {
      if (!n.trim() || n.length > 10) errors.push(`names.${tier} の「${n}」は 1〜10 文字にしてください`);
      if (seen.has(n)) errors.push(`names の「${n}」が重なっています`);
      seen.add(n);
    }
  }

  const r = t.reaction;
  for (const tier of CPU_TIERS) {
    prob(`reaction.foulRate.${tier}`, r.foulRate[tier]);
    if (!(Number.isFinite(r.centerMs[tier]) && r.centerMs[tier] > 0)) errors.push(`reaction.centerMs.${tier} は正の数にしてください`);
  }
  if (!(r.centerMs.fast <= r.centerMs.normal && r.centerMs.normal <= r.centerMs.slow)) errors.push('reaction.centerMs は 速い ≦ ふつう ≦ 遅い にしてください');
  prob('reaction.spread', r.spread);
  prob('reaction.missRate', r.missRate);
  if (!(r.minMs > MIN_HUMAN_MS)) errors.push(`reaction.minMs は ${MIN_HUMAN_MS} より大きくしてください（今は ${r.minMs}）`);
  if (!(r.maxMs < GO_TIMEOUT_MS)) errors.push(`reaction.maxMs は ${GO_TIMEOUT_MS} より小さくしてください（今は ${r.maxMs}）`);
  if (!(r.minMs < r.maxMs)) errors.push('reaction.minMs は maxMs より小さくしてください');

  const u = t.rush;
  for (const tier of CPU_TIERS) prob(`rush.baseSuccess.${tier}`, u.baseSuccess[tier]);
  if (!(u.baseSuccess.fast >= u.baseSuccess.normal && u.baseSuccess.normal >= u.baseSuccess.slow)) errors.push('rush.baseSuccess は 速い ≧ ふつう ≧ 遅い にしてください');
  prob('rush.decayPerStage', u.decayPerStage);
  prob('rush.minSuccess', u.minSuccess);
  prob('rush.maxSuccess', u.maxSuccess);
  if (!(u.minSuccess <= u.maxSuccess)) errors.push('rush.minSuccess は maxSuccess 以下にしてください');
  if (!isRange(u.submitWindow, 0, 1)) errors.push('rush.submitWindow は 0〜1 の小さい順の 2 つにしてください');
  // 前ぶれの下限（warnFloorMs）＋猶予より遅いと、成功したはずの CPU が見つかっていることになる
  const reactMax = TUNING.micro.daruma.params.warnFloorMs + TUNING.micro.daruma.params.graceMs;
  if (!isRange(u.reactMs, 0, reactMax)) errors.push(`rush.reactMs は 0〜${reactMax} の小さい順の 2 つにしてください`);
  const ranges: [string, ScoreRange][] = [['default', u.score.default], ...Object.entries(u.score.byMicro)];
  for (const [id, sr] of ranges) {
    if (id !== 'default' && !MICRO_IDS.includes(id)) errors.push(`rush.score.byMicro の「${id}」はミニゲームの ID にありません`);
    if (!isRange(sr?.success, 0, 100000) || !isRange(sr?.fail, 0, 100000)) errors.push(`rush.score の「${id}」は 0〜100000 の小さい順の範囲にしてください`);
    if (sr?.paceMs && !isRange(sr.paceMs, 1, 2000)) errors.push(`rush.score の「${id}」の paceMs は 1〜2000 の小さい順の 2 つにしてください`);
  }

  const q = t.quiz;
  for (const tier of CPU_TIERS) {
    prob(`quiz.trapRate.${tier}`, q.trapRate[tier]);
    prob(`quiz.correctRate.${tier}`, q.correctRate[tier]);
    if (q.trapRate[tier] + q.correctRate[tier] > 1) errors.push(`quiz の ${tier} は trapRate と correctRate の合計を 1 以下にしてください`);
    // 時間切れの間際だと、CPU の答えが締め切りに間に合わないことがある
    if (!isRange(q.answerMs[tier], 0, ANSWER_MS - 1000)) errors.push(`quiz.answerMs.${tier} は 0〜${ANSWER_MS - 1000} の小さい順の 2 つにしてください`);
  }
  if (!(Number.isFinite(q.nextMs) && q.nextMs >= 0 && q.nextMs <= 3000)) errors.push(`quiz.nextMs は 0〜3000 にしてください（今は ${q.nextMs}）`);

  const b = t.bluff;
  for (const tier of CPU_TIERS) {
    prob(`bluff.truthRate.${tier}`, b.truthRate[tier]);
    if (!isRange(b.writeMs[tier], 0, WRITE_MS - 1000)) errors.push(`bluff.writeMs.${tier} は 0〜${WRITE_MS - 1000} の小さい順の 2 つにしてください`);
    if (!isRange(b.voteMs[tier], 0, VOTE_MS - 1000)) errors.push(`bluff.voteMs.${tier} は 0〜${VOTE_MS - 1000} の小さい順の 2 つにしてください`);
  }
  if (!(Number.isFinite(b.nextMs) && b.nextMs >= 0 && b.nextMs <= 3000)) errors.push(`bluff.nextMs は 0〜3000 にしてください（今は ${b.nextMs}）`);

  const m = t.majority;
  for (const tier of CPU_TIERS) {
    if (!(Number.isFinite(m.follow[tier]) && m.follow[tier] >= 0 && m.follow[tier] <= 2)) errors.push(`majority.follow.${tier} は 0〜2 にしてください（今は ${m.follow[tier]}）`);
    if (!isRange(m.answerMs[tier], 0, MAJORITY_ANSWER_MS - 1000)) errors.push(`majority.answerMs.${tier} は 0〜${MAJORITY_ANSWER_MS - 1000} の小さい順の 2 つにしてください`);
  }
  if (!(Number.isFinite(m.minP) && m.minP >= 0 && m.minP <= 0.5)) errors.push(`majority.minP は 0〜0.5 にしてください（今は ${m.minP}）`);

  for (const tier of CPU_TIERS) {
    if (!isRange(t.match.answerMs[tier], 0, MATCH_WRITE_MS - 1000)) errors.push(`match.answerMs.${tier} は 0〜${MATCH_WRITE_MS - 1000} の小さい順の 2 つにしてください`);
  }

  const a = t.adapt;
  if (!Number.isInteger(a.fromRound) || a.fromRound < 2) errors.push(`adapt.fromRound は 2 以上の整数にしてください（今は ${a.fromRound}）`);
  prob('adapt.weight', a.weight);
  for (const tier of CPU_TIERS) {
    if (!(Number.isFinite(a.ratio[tier]) && a.ratio[tier] > 0)) errors.push(`adapt.ratio.${tier} は正の数にしてください`);
  }
  if (!(a.ratio.fast <= a.ratio.normal && a.ratio.normal <= a.ratio.slow)) errors.push('adapt.ratio は 速い ≦ ふつう ≦ 遅い にしてください');
  return errors;
}
