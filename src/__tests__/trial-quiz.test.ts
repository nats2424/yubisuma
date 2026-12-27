// おためし部屋のクイズ大会（CPU と遊ぶ）と、開始前の「問題数・秒数」の表示のテスト（設計 docs/dev/02-architecture.md §15.13）。
// 時計は SimClock、乱数はシード固定。実時間は使わない
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cpuKey, decideCpu, type CpuProfile } from '../games/cpu';
import { CPU_TIERS, CPU_TUNING, validateCpuTuning, type CpuTuning } from '../games/cpu/tuning';
import { ANSWER_MS, init, reduce, type QuizAction, type QuizState } from '../games/quiz/logic';
import { rng, setRandomSource } from '../games/random';
import { GAMES } from '../games/registry';
import { resolveOptions } from '../games/types';
import { TrialRoom, trialRank } from '../room/trialRoom';
import { SimClock } from './sim/network';

const ME = 'p_me';
const NO_SKILL = { reactionMedianMs: null, rushClearRate: null };
const cpu = (tier: CpuProfile['tier'] = 'normal'): CpuProfile => ({ id: 'cpu-1', tier });

beforeEach(() => setRandomSource(rng(42)));
afterEach(() => setRandomSource(null));

// 1 問目が出た瞬間（時刻 3000）の状態
const asked = (): QuizState => {
  const s = init([{ id: ME, name: '人' }, { id: 'cpu-1', name: 'A' }], 0);
  return reduce(s, { type: 'advance' }, 'system', s.until);
};

describe('クイズの CPU の判断', () => {
  it('局面の名前：未回答なら answer、答え合わせで未操作なら next。それ以外はすることがない', () => {
    const ready = init([{ id: ME, name: '人' }, { id: 'cpu-1', name: 'A' }], 0);
    expect(cpuKey('quiz', ready, cpu())).toBeNull();
    const s = asked();
    expect(cpuKey('quiz', s, cpu())).toBe('q1:answer');
    const done = reduce(s, { type: 'answer', round: 1, choice: 0, ms: 100 }, 'cpu-1', 4000);
    expect(cpuKey('quiz', done, cpu())).toBeNull();
    const reveal = reduce(done, { type: 'advance' }, 'system', done.until);
    expect(cpuKey('quiz', reveal, cpu())).toBe('q1:next');
    expect(cpuKey('quiz', reduce(reveal, { type: 'next', round: 1 }, 'cpu-1', reveal.until - 1), cpu())).toBeNull();
    expect(cpuKey('quiz', s, { id: 'いない人', tier: 'fast' })).toBeNull();
    for (const bad of [null, undefined, 1, {}, { order: ['cpu-1'] }]) expect(cpuKey('quiz', bad, cpu())).toBeNull();
  });

  it('どの強さでも、制限時間の内に答えが届く。ひっかかる割合・正解する割合は調整値どおり', () => {
    const s = asked();
    const start = s.until - ANSWER_MS;
    const q = s.questions[0];
    const N = 2000;
    for (const tier of CPU_TIERS) {
      let trapped = 0;
      let correct = 0;
      for (let i = 0; i < N; i++) {
        const plan = decideCpu('quiz', s, cpu(tier), NO_SKILL, start)!;
        const a = plan.action as Extract<QuizAction, { type: 'answer' }>;
        expect(plan.at).toBeLessThan(s.until);
        expect(a.ms).toBe(plan.at - start);
        expect(reduce(s, a, 'cpu-1', plan.at)).not.toBe(s);
        if (a.choice === q.trap) trapped++;
        if (a.choice === q.answer) correct++;
      }
      expect(Math.abs(trapped / N - CPU_TUNING.quiz.trapRate[tier])).toBeLessThan(0.05);
      expect(Math.abs(correct / N - CPU_TUNING.quiz.correctRate[tier])).toBeLessThan(0.05);
    }
  });

  it('調整値の妥当性：合計が 1 を超える割合・締め切り間際の時間を見つける', () => {
    expect(validateCpuTuning(CPU_TUNING)).toEqual([]);
    const t = structuredClone(CPU_TUNING) as CpuTuning;
    t.quiz.trapRate.fast = 0.9;
    t.quiz.answerMs.slow = [5000, ANSWER_MS];
    t.quiz.nextMs = -1;
    expect(validateCpuTuning(t)).toHaveLength(3);
  });
});

describe('おためし部屋のクイズの通し', () => {
  it('人間が「次へ」を押すと、答え合わせの時間切れを待たずに次の問題へ進む（CPU は先に押している）', () => {
    const clock = new SimClock();
    const room = new TrialRoom({ gameId: 'quiz', me: ME, name: '', clock });
    const quiz = () => room.getSnapshot().state.game!.state as QuizState;
    room.start();
    room.dispatch({ type: 'startGame', online: [] });
    clock.advance(3_000);
    expect(quiz().phase).toBe('answer');
    room.dispatch({ type: 'game', action: { type: 'answer', round: 1, choice: 0, ms: 10 } });
    clock.advance(10_000);
    expect(quiz().phase).toBe('reveal');
    expect(Object.keys(quiz().log[0])).toHaveLength(4);
    clock.advance(CPU_TUNING.quiz.nextMs);
    expect(quiz()).toMatchObject({ phase: 'reveal', round: 1 });
    room.dispatch({ type: 'game', action: { type: 'next', round: 1 } });
    expect(quiz()).toMatchObject({ phase: 'answer', round: 2 });
    room.dispose();
  });

  it('人間が何もしなくても 10 問の最後まで進み、順位が出る。「もう一度」では別の 10 問が出る', () => {
    const clock = new SimClock();
    const room = new TrialRoom({ gameId: 'quiz', me: ME, name: '', clock });
    const quiz = () => room.getSnapshot().state.game!.state as QuizState;
    room.start();
    room.dispatch({ type: 'startGame', online: [] });
    clock.advance(1_000);
    expect(trialRank(room.getSnapshot().state, ME)).toBeNull();
    clock.advance(300_000);
    expect(quiz().phase).toBe('over');
    expect(quiz().log).toHaveLength(10);
    // 人間は 0 問正解なので最下位（CPU が全員 0 問でないかぎり 1 位にはならない）
    expect(trialRank(room.getSnapshot().state, ME)).toBe(4);
    const first = quiz().questions.map((q) => q.id);
    room.restart();
    expect(quiz().questions.filter((q) => first.includes(q.id))).toEqual([]);
    room.dispose();
  });
});

describe('開始前の手がかり（pace）', () => {
  it('クイズ大会は問題数と 1 問の秒数を出し、問題数の設定に合わせて変わる', () => {
    const g = GAMES.quiz;
    expect(g.pace!(resolveOptions(g, undefined))).toBe('10問・1問15秒');
    expect(g.pace!(resolveOptions(g, { rounds: 5 }))).toBe('5問・1問15秒');
    // 選択肢にない値が届いても既定に戻す
    expect(g.pace!(resolveOptions(g, { rounds: 999 }))).toBe('10問・1問15秒');
  });
});
