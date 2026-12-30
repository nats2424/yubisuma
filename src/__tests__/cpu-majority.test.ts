// 多数派ゲームの CPU（Issue #84）。五分五分のくじにせず、人間の「みんなはこっち」の読みが効くことを確かめる。
// 乱数は setRandomSource(rng(seed)) で固定し、各テストの後に戻す（決定的）
import { afterEach, describe, expect, it } from 'vitest';
import { cpuKey, decideCpu, type CpuProfile } from '../games/cpu';
import { supportsCpu } from '../games/cpu/members';
import { pickAProbability } from '../games/cpu/majority';
import { CPU_TUNING, validateCpuTuning, type CpuTuning } from '../games/cpu/tuning';
import { init, reduce, type Choice, type MajorityState } from '../games/majority/logic';
import { leanOf, QUESTIONS } from '../games/majority/questions';
import { rng, setRandomSource } from '../games/random';

afterEach(() => setRandomSource(null));

const noSkill = { reactionMedianMs: null, rushClearRate: null };
const cpus: CpuProfile[] = [
  { id: 'cpu-1', tier: 'fast' },
  { id: 'cpu-2', tier: 'normal' },
];
const players = [{ id: 'p_h', name: '人' }, ...cpus.map((c) => ({ id: c.id, name: c.id }))];

describe('lean（問題ごとの選ばれやすさの目安）', () => {
  it('全問に 0〜1 の lean があり、状態（通信に出る問題）には入らない', () => {
    for (const q of QUESTIONS) expect(q.lean >= 0 && q.lean <= 1).toBe(true);
    const s = init(players, 0, { rounds: 10 });
    for (const q of s.questions) expect(Object.keys(q).sort()).toEqual(['a', 'b', 'q']);
  });

  it('読みが効く問いが十分ある（半分以上が 0.5 から 0.1 以上離れている）', () => {
    const decisive = QUESTIONS.filter((q) => Math.abs(q.lean - 0.5) >= 0.1 - 1e-9).length;
    expect(decisive).toBeGreaterThanOrEqual(QUESTIONS.length / 2);
  });

  it('知らない問題文は五分五分', () => {
    expect(leanOf('ない問題')).toBe(0.5);
  });
});

describe('多数派の CPU の判断', () => {
  it('対応ゲームに入っている', () => {
    expect(supportsCpu('majority')).toBe(true);
    expect(supportsCpu('wordwolf')).toBe(false);
  });

  it('答える前だけ判断する。答えたあと・答え合わせ・参加していない ID・不正な状態は判断しない', () => {
    const s = init(players, 0);
    expect(cpuKey('majority', s, cpus[0])).toBe('m1:answer');
    expect(cpuKey('majority', reduce(s, { type: 'answer', choice: 'a' }, 'cpu-1', 1), cpus[0])).toBeNull();
    const revealed = reduce(s, { type: 'next' }, 'system', 1);
    expect(revealed.phase).toBe('reveal');
    expect(cpuKey('majority', revealed, cpus[0])).toBeNull();
    expect(decideCpu('majority', revealed, cpus[0], noSkill, 0)).toBeNull();
    expect(cpuKey('majority', s, { id: 'cpu-9', tier: 'fast' })).toBeNull();
    for (const bad of [null, 1, 'x', {}, { order: [], questions: [] }]) expect(cpuKey('majority', bad, cpus[0])).toBeNull();
  });

  it('答えは a か b。すぐには答えず、答える速さは段ごとの範囲でばらつく（時間切れより前）', () => {
    setRandomSource(rng(3));
    const s = init(players, 1000);
    const t = CPU_TUNING.majority;
    const times = new Set<number>();
    for (let i = 0; i < 300; i++) {
      for (const cpu of [...cpus, { id: 'cpu-1', tier: 'slow' as const }]) {
        const plan = decideCpu('majority', s, cpu, noSkill, 1000)!;
        const a = plan.action as { type: string; choice: string };
        expect(a.type).toBe('answer');
        expect(['a', 'b']).toContain(a.choice);
        expect(plan.at).toBeGreaterThanOrEqual(1000 + t.answerMs[cpu.tier][0]);
        expect(plan.at).toBeLessThanOrEqual(1000 + t.answerMs[cpu.tier][1]);
        expect(plan.at).toBeLessThan(s.until);
        times.add(plan.at);
      }
    }
    expect(times.size).toBeGreaterThan(100);
  });

  it('lean が高い問いでは a を選びやすく、低い問いでは b を選びやすい。くせ（段）で偏りが変わるが、極端にはならない', () => {
    const t = CPU_TUNING;
    for (const tier of ['fast', 'normal', 'slow'] as const) {
      expect(pickAProbability(0.5, tier, t)).toBe(0.5);
      expect(pickAProbability(0.85, tier, t)).toBeGreaterThan(0.5);
      expect(pickAProbability(0.15, tier, t)).toBeLessThan(0.5);
      for (const lean of [0, 0.2, 0.8, 1]) {
        const p = pickAProbability(lean, tier, t);
        expect(p).toBeGreaterThanOrEqual(t.majority.minP);
        expect(p).toBeLessThanOrEqual(1 - t.majority.minP);
      }
    }
    expect(pickAProbability(0.7, 'normal', t)).toBeCloseTo(0.7);
    // のんびりは目安よりばらつく（五分五分に寄る）、せっかちは目安を強める
    expect(pickAProbability(0.7, 'slow', t)).toBeLessThan(pickAProbability(0.7, 'normal', t));
    expect(pickAProbability(0.7, 'fast', t)).toBeGreaterThan(pickAProbability(0.7, 'normal', t));
  });

  it('実際に引くと、a の割合が目安に近い（ふつうの CPU、lean 0.7 の問い）', () => {
    setRandomSource(rng(11));
    const q = QUESTIONS.find((x) => x.lean === 0.7)!;
    const s: MajorityState = { ...init(players, 0), questions: [{ q: q.q, a: q.a, b: q.b }] };
    let a = 0;
    const n = 4000;
    for (let i = 0; i < n; i++) if ((decideCpu('majority', s, cpus[1], noSkill, 0)!.action as { choice: Choice }).choice === 'a') a++;
    expect(a / n).toBeGreaterThan(0.66);
    expect(a / n).toBeLessThan(0.74);
  });

  it('2 人の CPU が毎回同じ答えにそろいすぎない（lean 0.7 の問いで、そろわない回が 2 割以上）', () => {
    setRandomSource(rng(5));
    const q = QUESTIONS.find((x) => x.lean === 0.7)!;
    const s: MajorityState = { ...init(players, 0), questions: [{ q: q.q, a: q.a, b: q.b }] };
    let split = 0;
    const n = 2000;
    for (let i = 0; i < n; i++) {
      const [x, y] = cpus.map((c) => (decideCpu('majority', s, c, noSkill, 0)!.action as { choice: Choice }).choice);
      if (x !== y) split++;
    }
    expect(split / n).toBeGreaterThan(0.2);
  });
});

// 人間 1 人 ＋ CPU 2 人で本物の init / reduce を回し、人間の平均得点を比べる
const averageScore = (strategy: 'lean' | 'coin', games: number, seed: number, t: CpuTuning = CPU_TUNING): number => {
  setRandomSource(rng(seed));
  const coin = rng(seed + 1000);
  let total = 0;
  for (let g = 0; g < games; g++) {
    let s = init(players, 0, { rounds: 5 });
    while (s.phase !== 'over') {
      for (const cpu of cpus) {
        const plan = decideCpu('majority', s, cpu, noSkill, 0, t);
        if (plan) s = reduce(s, plan.action as { type: 'answer'; choice: Choice }, cpu.id, 1);
      }
      const q = s.questions[s.round - 1];
      const mine: Choice = strategy === 'lean' ? (leanOf(q.q) >= 0.5 ? 'a' : 'b') : coin() < 0.5 ? 'a' : 'b';
      s = reduce(s, { type: 'answer', choice: mine }, 'p_h', 2);
      expect(s.phase).toBe('reveal');
      s = reduce(s, { type: 'next' }, 'p_h', 3);
    }
    total += s.scores.p_h;
  }
  return total / games;
};

describe('運だけのゲームにしない（人間 1 人 ＋ CPU 2 人・5 問）', () => {
  it('目安の多い側を選び続けた人間は、くじで選んだ人間より平均得点が明らかに高い', () => {
    const games = 2000;
    const read = averageScore('lean', games, 42);
    const lot = averageScore('coin', games, 42);
    // PR に書く数字
    console.log(`[多数派 CPU] 目安の多い側を選ぶ人間の平均得点 ${read.toFixed(3)} / くじで選ぶ人間 ${lot.toFixed(3)}（${games} ゲーム・5 問・人間 1 人＋CPU 2 人）`);
    expect(read).toBeGreaterThan(lot + 0.5);
    // 読んでも満点にはならない（CPU が目安どおりに固まりすぎない）
    expect(read).toBeLessThan(4.5);
  });

  it('結果はシードで決まる（同じシードなら同じ平均）', () => {
    expect(averageScore('lean', 50, 7)).toBe(averageScore('lean', 50, 7));
  });
});

describe('調整値の検証', () => {
  const broken = (mod: (t: CpuTuning) => void): string[] => {
    const t = JSON.parse(JSON.stringify(CPU_TUNING)) as CpuTuning;
    mod(t);
    return validateCpuTuning(t);
  };
  it('今の値は妥当', () => expect(validateCpuTuning(CPU_TUNING)).toEqual([]));
  it.each<[string, (t: CpuTuning) => void, RegExp]>([
    ['follow が負', (t) => (t.majority.follow.slow = -1), /majority\.follow\.slow/],
    ['follow が大きすぎる', (t) => (t.majority.follow.fast = 3), /majority\.follow\.fast/],
    ['minP が 0.5 超', (t) => (t.majority.minP = 0.6), /majority\.minP/],
    ['答える時間が制限時間の間際', (t) => (t.majority.answerMs.normal = [1000, 25000]), /majority\.answerMs\.normal/],
  ])('%s は違反として拾う', (_n, mod, re) => expect(broken(mod).join('\n')).toMatch(re));
});
