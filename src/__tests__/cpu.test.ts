// CPU の判断の単体テスト（設計 docs/dev/02-architecture.md §15.7 ①）。
// 乱数は setRandomSource(rng(seed)) で固定し、各テストの後に戻す
import { afterEach, describe, expect, it } from 'vitest';
import { cpuKey, decideCpu, estimateSkill, type CpuProfile, type Skill } from '../games/cpu';
import { rushBaseSuccess, rushSuccessRate } from '../games/cpu/rush';
import { CPU_TUNING } from '../games/cpu/tuning';
import { rng, setRandomSource } from '../games/random';
import * as reaction from '../games/reaction/logic';
import * as rush from '../games/rush/logic';

afterEach(() => setRandomSource(null));

const players = [
  { id: 'p_h', name: '人' },
  { id: 'cpu-1', name: 'せっかちロボ' },
  { id: 'cpu-2', name: 'きっちりロボ' },
  { id: 'cpu-3', name: 'のんびりロボ' },
];
const fast: CpuProfile = { id: 'cpu-1', tier: 'fast' };
const normal: CpuProfile = { id: 'cpu-2', tier: 'normal' };
const slow: CpuProfile = { id: 'cpu-3', tier: 'slow' };
const noSkill: Skill = { reactionMedianMs: null, rushClearRate: null };

const reactionAt = (phase: reaction.ReactionState['phase'], round = 1, extra: Partial<reaction.ReactionState> = {}): reaction.ReactionState => ({
  ...reaction.init(players, 0),
  phase,
  round,
  until: 4000,
  ...extra,
});

describe('反射神経の CPU', () => {
  const t = CPU_TUNING.reaction;

  it('タイムは常に minMs〜maxMs（100ms 以上・GO_TIMEOUT_MS 未満）で、送る時刻 = 今 + タイム。ラウンドごとにばらつく', () => {
    setRandomSource(rng(1));
    const seen = new Set<number>();
    let taps = 0;
    for (let i = 0; i < 1000; i++) {
      for (const cpu of [fast, normal, slow]) {
        const plan = decideCpu('reaction', reactionAt('go'), cpu, noSkill, 1000);
        if (!plan) continue;
        const a = plan.action as { type: string; ms: number };
        expect(a.type).toBe('tap');
        expect(a.ms).toBeGreaterThanOrEqual(t.minMs);
        expect(a.ms).toBeGreaterThanOrEqual(reaction.MIN_HUMAN_MS);
        expect(a.ms).toBeLessThanOrEqual(t.maxMs);
        expect(a.ms).toBeLessThan(reaction.GO_TIMEOUT_MS);
        expect(plan.at).toBe(1000 + a.ms);
        seen.add(a.ms);
        taps++;
      }
    }
    expect(taps).toBeGreaterThan(2900);
    expect(seen.size).toBeGreaterThan(50);
  });

  it('1,000 回でフライングが 1 回以上起き、その時刻は必ず「押せ！」（until）より前', () => {
    setRandomSource(rng(2));
    let fouls = 0;
    for (let i = 0; i < 1000; i++) {
      const plan = decideCpu('reaction', reactionAt('wait'), fast, noSkill, 1000);
      if (!plan) continue;
      fouls++;
      expect(plan.action).toEqual({ type: 'early' });
      expect(plan.at).toBeGreaterThanOrEqual(1000);
      expect(plan.at).toBeLessThan(4000);
    }
    expect(fouls).toBeGreaterThan(0);
    // せっかちロボは 8%（調整値）前後
    expect(fouls / 1000).toBeGreaterThan(0.04);
    expect(fouls / 1000).toBeLessThan(0.12);
  });

  it('押し忘れは 1% 前後', () => {
    setRandomSource(rng(3));
    let miss = 0;
    for (let i = 0; i < 3000; i++) if (decideCpu('reaction', reactionAt('go'), normal, noSkill, 0) === null) miss++;
    expect(miss / 3000).toBeGreaterThan(0.002);
    expect(miss / 3000).toBeLessThan(0.025);
  });

  it('2 ラウンド目以降は人間の中央値に寄せる（遅い人には遅く、速い人には速く）', () => {
    const avg = (median: number | null, round: number) => {
      setRandomSource(rng(4));
      let sum = 0;
      let n = 0;
      for (let i = 0; i < 500; i++) {
        const plan = decideCpu('reaction', reactionAt('go', round), normal, { reactionMedianMs: median, rushClearRate: null }, 0);
        if (plan) {
          sum += (plan.action as { ms: number }).ms;
          n++;
        }
      }
      return sum / n;
    };
    const base = avg(null, 2);
    expect(avg(600, 1)).toBeCloseTo(base, 5); // 1 ラウンド目は合わせない
    expect(avg(600, 2)).toBeGreaterThan(base + 150);
    expect(avg(250, 2)).toBeLessThan(base - 50);
  });

  it('同じ入力・同じシードなら同じ判断（純粋）', () => {
    const run = () => {
      setRandomSource(rng(5));
      return [decideCpu('reaction', reactionAt('wait'), fast, noSkill, 10), decideCpu('reaction', reactionAt('go'), slow, noSkill, 10)];
    };
    expect(run()).toEqual(run());
  });

  it('cpuKey：同じ局面で同じ値。結果がある・ready・result・over では null', () => {
    expect(cpuKey('reaction', reactionAt('wait', 2), fast)).toBe('r2:wait');
    expect(cpuKey('reaction', reactionAt('wait', 2), fast)).toBe(cpuKey('reaction', reactionAt('wait', 2), fast));
    expect(cpuKey('reaction', reactionAt('go', 2), fast)).toBe('r2:go');
    expect(cpuKey('reaction', reactionAt('go', 2, { current: { 'cpu-1': 'foul' } }), fast)).toBeNull();
    expect(cpuKey('reaction', reactionAt('go', 2, { current: { 'cpu-1': 320 } }), fast)).toBeNull();
    for (const phase of ['ready', 'result', 'over'] as const) expect(cpuKey('reaction', reactionAt(phase), fast)).toBeNull();
    // 参加者でない・知らないゲーム・壊れた状態
    expect(cpuKey('reaction', reactionAt('go'), { id: 'cpu-9', tier: 'fast' })).toBeNull();
    expect(cpuKey('wordwolf', reactionAt('go'), fast)).toBeNull();
    expect(cpuKey('reaction', null, fast)).toBeNull();
    expect(decideCpu('reaction', 'broken', fast, noSkill, 0)).toBeNull();
  });

  it('estimateSkill：人間のタイム（数値のもの）の中央値。フライング・押し忘れは入れない', () => {
    const s = reactionAt('go', 4, { history: [{ p_h: 300 }, { p_h: 'foul' }, { p_h: 500 }] as reaction.ReactionState['history'] });
    expect(estimateSkill('reaction', s, 'p_h')).toEqual({ reactionMedianMs: 400, rushClearRate: null });
    expect(estimateSkill('reaction', reactionAt('go'), 'p_h').reactionMedianMs).toBeNull();
  });
});

describe('ラッシュの CPU', () => {
  const at = (stage: number, extra: Partial<rush.RushState> = {}): rush.RushState => {
    setRandomSource(rng(stage));
    const s = rush.init(players, 0);
    return { ...s, stage, ...extra };
  };

  it('成功率はステージとともに下がり、強い CPU ほど高い', () => {
    expect(rushBaseSuccess('fast', 1, CPU_TUNING)).toBeGreaterThan(rushBaseSuccess('fast', 10, CPU_TUNING));
    expect(rushBaseSuccess('fast', 5, CPU_TUNING)).toBeGreaterThan(rushBaseSuccess('slow', 5, CPU_TUNING));
    const rate = (stage: number) => {
      const s = at(stage);
      setRandomSource(rng(6));
      let ok = 0;
      for (let i = 0; i < 1000; i++) {
        const plan = decideCpu('rush', s, normal, noSkill, 0);
        if ((plan!.action as { result: { success: boolean } }).result.success) ok++;
      }
      return ok / 1000;
    };
    expect(rate(1)).toBeGreaterThan(rate(10));
    expect(rate(10)).toBeGreaterThan(rate(20));
  });

  it('送る時刻は startAt〜startAt + duration の中でばらつき、スコアは範囲内', () => {
    const s = at(3);
    setRandomSource(rng(7));
    const times = new Set<number>();
    const range = CPU_TUNING.rush.score.byMicro[s.round.microId] ?? CPU_TUNING.rush.score.default;
    for (let i = 0; i < 500; i++) {
      const plan = decideCpu('rush', s, fast, noSkill, 0)!;
      expect(plan.at).toBeGreaterThanOrEqual(s.round.startAt);
      expect(plan.at).toBeLessThanOrEqual(s.round.startAt + s.round.duration);
      times.add(plan.at);
      const { score, success } = (plan.action as { type: string; result: { score: number; success: boolean } }).result;
      expect((plan.action as { type: string }).type).toBe('submit');
      const [lo, hi] = success ? range.success : range.fail;
      expect(Number.isInteger(score)).toBe(true);
      expect(score).toBeGreaterThanOrEqual(lo);
      expect(score).toBeLessThanOrEqual(hi);
    }
    expect(times.size).toBeGreaterThan(50);
  });

  it('腕前に合わせる：人間の成功率が低いほど CPU も成功しにくい（1 ステージ目は合わせない）', () => {
    const s = at(8);
    const good = rushSuccessRate(s, normal, { reactionMedianMs: null, rushClearRate: 1 }, CPU_TUNING);
    const bad = rushSuccessRate(s, normal, { reactionMedianMs: null, rushClearRate: 0.5 }, CPU_TUNING);
    expect(good).toBeGreaterThan(bad);
    const first = at(1);
    expect(rushSuccessRate(first, normal, { reactionMedianMs: null, rushClearRate: 0 }, CPU_TUNING)).toBe(rushBaseSuccess('normal', 1, CPU_TUNING));
  });

  it('cpuKey：play 中・生存・未提出のときだけ s<stage>。提出済み・脱落・結果表示中は null', () => {
    const s = at(4);
    expect(cpuKey('rush', s, fast)).toBe('s4');
    expect(cpuKey('rush', { ...s, round: { ...s.round, results: { 'cpu-1': { score: 1, success: true } } } }, fast)).toBeNull();
    expect(cpuKey('rush', { ...s, lives: { ...s.lives, 'cpu-1': 0 } }, fast)).toBeNull();
    expect(cpuKey('rush', { ...s, phase: 'result' }, fast)).toBeNull();
    expect(cpuKey('rush', { ...s, phase: 'over' }, fast)).toBeNull();
  });

  it('estimateSkill：人間の成功率（クリア数 ÷ 終わったステージ数）。1 ステージ目は null', () => {
    expect(estimateSkill('rush', at(1), 'p_h').rushClearRate).toBeNull();
    const s = at(5, { cleared: { p_h: 3, 'cpu-1': 4, 'cpu-2': 4, 'cpu-3': 4 } });
    expect(estimateSkill('rush', s, 'p_h')).toEqual({ reactionMedianMs: null, rushClearRate: 0.75 });
  });

  it('同じ入力・同じシードなら同じ判断（純粋）', () => {
    const s = at(2);
    const run = () => {
      setRandomSource(rng(8));
      return [decideCpu('rush', s, fast, noSkill, 0), decideCpu('rush', s, slow, noSkill, 0)];
    };
    expect(run()).toEqual(run());
  });
});
