// CPU の調整値の妥当性（設計 docs/dev/02-architecture.md §15.7 ②）
import { describe, expect, it } from 'vitest';
import { CPU_TUNING, validateCpuTuning, type CpuTuning } from '../games/cpu/tuning';
import { GO_TIMEOUT_MS } from '../games/reaction/logic';

// 複製して一部だけ壊すための補助（元の CPU_TUNING は変えない）
const broken = (mod: (t: CpuTuning) => void): string[] => {
  const t = JSON.parse(JSON.stringify(CPU_TUNING)) as CpuTuning;
  mod(t);
  return validateCpuTuning(t);
};

describe('CPU_TUNING', () => {
  it('今の値は妥当（違反なし）', () => {
    expect(validateCpuTuning(CPU_TUNING)).toEqual([]);
  });

  it('CPU は 3 人（PO 判断 D-76 の推奨で仮置き）、腕前に合わせる方式は有効（D-77）', () => {
    expect(CPU_TUNING.count).toBe(3);
    expect(CPU_TUNING.adapt.enabled).toBe(true);
  });

  it('GO_TIMEOUT_MS の値は変えていない（export にしただけ）', () => {
    expect(GO_TIMEOUT_MS).toBe(3000);
  });

  it.each<[string, (t: CpuTuning) => void, RegExp]>([
    ['確率が 1 を超える', (t) => (t.reaction.foulRate.fast = 1.2), /foulRate\.fast/],
    ['押し忘れの確率が負', (t) => (t.reaction.missRate = -0.1), /missRate/],
    ['minMs が MIN_HUMAN_MS 以下', (t) => (t.reaction.minMs = 90), /minMs/],
    ['maxMs が GO_TIMEOUT_MS 以上', (t) => (t.reaction.maxMs = 3000), /maxMs/],
    ['minMs ≧ maxMs', (t) => ((t.reaction.minMs = 800), (t.reaction.maxMs = 700)), /minMs は maxMs/],
    ['速い CPU が遅い CPU より遅い', (t) => (t.reaction.centerMs.fast = 500), /centerMs/],
    ['弱い CPU の方が成功しやすい', (t) => (t.rush.baseSuccess.slow = 0.99), /baseSuccess/],
    ['submitWindow が逆順', (t) => (t.rush.submitWindow = [0.9, 0.3]), /submitWindow/],
    ['submitWindow が 1 を超える', (t) => (t.rush.submitWindow = [0.5, 1.2]), /submitWindow/],
    ['未知のミニゲーム ID', (t) => (t.rush.score.byMicro.unknown = { success: [1, 2], fail: [0, 0] }), /unknown/],
    ['スコアの範囲が 100000 を超える', (t) => (t.rush.score.byMicro.mash = { success: [0, 200000], fail: [0, 0] }), /mash/],
    ['スコアの範囲が逆順', (t) => (t.rush.score.default = { success: [10, 1], fail: [0, 0] }), /default/],
    ['人数が 0', (t) => (t.count = 0), /count/],
    ['人数が 4（人間と合わせて 5 人）', (t) => (t.count = 4), /count/],
    ['人数が小数', (t) => (t.count = 2.5), /count/],
    ['名前の一覧が空', (t) => (t.names.fast = []), /names\.fast/],
    ['名前が 10 文字を超える', (t) => (t.names.slow = ['とてもながいなまえのロボです']), /names\.slow/],
    ['名前が段をまたいで重なる', (t) => (t.names.normal = ['せっかちロボ']), /重なって/],
    ['寄せる重みが 1 を超える', (t) => (t.adapt.weight = 1.5), /adapt\.weight/],
    ['寄せ始めが 1 ラウンド目', (t) => (t.adapt.fromRound = 1), /fromRound/],
    ['倍率の順が逆', (t) => (t.adapt.ratio.fast = 2), /adapt\.ratio/],
    ['成功確率の下限が上限より大きい', (t) => ((t.rush.minSuccess = 0.9), (t.rush.maxSuccess = 0.5)), /minSuccess は maxSuccess/],
  ])('%s と違反になる', (_label, mod, re) => {
    const errors = broken(mod);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.join('\n')).toMatch(re);
  });
});
