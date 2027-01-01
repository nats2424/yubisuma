// AC-T6：CPU の強さのシミュレーション（設計 docs/dev/02-architecture.md §15.7 ④）。
// 決まった腕前の人間役（sim/trialHuman.ts）で、シード固定で各 1,000 回（ラッシュは 5,000 回）、TrialRoom を通して最後まで遊ぶ。
// 時計は SimClock、乱数は setRandomSource(rng(seed))。実時間・Date.now・vi.useFakeTimers は使わない。
// 結果の数字は console に出さず、外れたときだけ失敗のメッセージに分布を入れる
import { afterEach, describe, expect, it } from 'vitest';
import { rng, setRandomSource } from '../games/random';
import { SimClock } from './sim/network';
import { HUMANS, runTrialGame } from './sim/trialHuman';

// ラッシュの「25 ステージ超」は 0.6% 前後（速い人間役）で、上限の 1% に近い。1,000 回ではミニゲームを足して乱数の並びが
// 変わるだけで外れることがあるので、回数を増やして運の幅を小さくする
const RUNS = { reaction: 1000, rush: 5000, bluff: 1000 } as const;

type Dist = { first: number; last: number; ranks: number[]; unfinished: number; stageOver25: number; maxStage: number };

const simulate = (gameId: keyof typeof RUNS, human: keyof typeof HUMANS, seed: number): Dist => {
  const runs = RUNS[gameId];
  setRandomSource(rng(seed));
  const ranks = [0, 0, 0, 0, 0];
  let unfinished = 0;
  let stageOver25 = 0;
  let maxStage = 0;
  for (let i = 0; i < runs; i++) {
    const r = runTrialGame(new SimClock(), gameId, HUMANS[human]);
    if (r.rank === null) unfinished++;
    else ranks[r.rank]++;
    if (r.stage > 25) stageOver25++;
    maxStage = Math.max(maxStage, r.stage);
  }
  return { first: ranks[1] / runs, last: ranks[4] / runs, ranks: ranks.slice(1), unfinished, stageOver25, maxStage };
};

const show = (d: Dist) => `1〜4 位の回数 ${JSON.stringify(d.ranks)}・1 位 ${(d.first * 100).toFixed(1)}%・最下位 ${(d.last * 100).toFixed(1)}%・未終了 ${d.unfinished}・25 ステージ超 ${d.stageOver25}・最長 ${d.maxStage}`;

afterEach(() => setRandomSource(null));

describe.each(['reaction', 'rush'] as const)('AC-T6 強さ（%s）', (gameId) => {
  const seed = gameId === 'reaction' ? 3701 : 3702;

  it('ふつうの人間役：1 位が 30〜50%、最下位が 30% 以下', () => {
    const d = simulate(gameId, 'normal', seed);
    expect(d.unfinished, show(d)).toBe(0);
    expect(d.first >= 0.3 && d.first <= 0.5, show(d)).toBe(true);
    expect(d.last <= 0.3, show(d)).toBe(true);
    if (gameId === 'rush') expect(d.stageOver25 <= RUNS.rush * 0.01, show(d)).toBe(true);
  });

  it.each(['fast', 'slow'] as const)('%s の人間役：1 位が 5〜90%（0% にも 100% にもならない）', (human) => {
    const d = simulate(gameId, human, seed + (human === 'fast' ? 10 : 20));
    expect(d.unfinished, show(d)).toBe(0);
    expect(d.first >= 0.05 && d.first <= 0.9, show(d)).toBe(true);
    if (gameId === 'rush') expect(d.stageOver25 <= RUNS.rush * 0.01, show(d)).toBe(true);
  });
});

// ブラフゲームは腕前に合わせないので、人間役は 1 種類だけ（10 回に 4 回見ぬく。sim/trialHuman.ts）
it('AC-T6 強さ（bluff）：1 位が 30〜50%、最下位が 30% 以下', () => {
  const d = simulate('bluff', 'normal', 3703);
  expect(d.unfinished, show(d)).toBe(0);
  expect(d.first >= 0.3 && d.first <= 0.5, show(d)).toBe(true);
  expect(d.last <= 0.3, show(d)).toBe(true);
});
