// クイズ大会の CPU の判断（おためし部屋。設計 docs/dev/02-architecture.md §15.13）。
// 純粋関数：DOM・ストレージ・通信・Date.now を使わない。乱数は random.ts の random() だけ
import { ANSWER_MS, answersOf, type QuizState } from '../quiz/logic';
import type { Choice } from '../quiz/questions';
import { random } from '../random';
import type { CpuPlan, CpuProfile } from './index';
import type { CpuTuning } from './tuning';

const isQuizState = (s: unknown): s is QuizState =>
  !!s && typeof s === 'object' && Array.isArray((s as QuizState).order) && Array.isArray((s as QuizState).questions) && Array.isArray((s as QuizState).log);

// 判断が要る局面：answer（どれを選ぶか）と reveal（「次へ」を押す）。もう済んでいれば判断しない
export const quizKey = (state: unknown, cpu: CpuProfile): string | null => {
  if (!isQuizState(state) || !state.order.includes(cpu.id)) return null;
  if (state.phase === 'answer') return Object.hasOwn(answersOf(state), cpu.id) ? null : `q${state.round}:answer`;
  if (state.phase === 'reveal') return state.next.includes(cpu.id) ? null : `q${state.round}:next`;
  return null;
};

export const decideQuiz = (state: unknown, cpu: CpuProfile, now: number, t: CpuTuning): CpuPlan => {
  const key = quizKey(state, cpu);
  if (!key || !isQuizState(state)) return null;
  const { round } = state;
  // 「次へ」は全員が押すと進む。CPU が先に押しておけば、人間が読み終えて押した瞬間に次の問題へ進める
  if (state.phase === 'reveal') return { at: now + t.quiz.nextMs, action: { type: 'next', round } };

  const q = state.questions[round - 1];
  const roll = random();
  const { trapRate, correctRate } = t.quiz;
  const other = ([0, 1, 2] as const).find((c) => c !== q.answer && c !== q.trap) ?? q.trap;
  const choice: Choice = roll < trapRate[cpu.tier] ? q.trap : roll < trapRate[cpu.tier] + correctRate[cpu.tier] ? q.answer : other;
  const [from, to] = t.quiz.answerMs[cpu.tier];
  const at = Math.round(now + from + random() * (to - from));
  // 本物の View も、問題が出てから答えるまでの時間を自己申告する。CPU は送る時刻と同じにする
  return { at, action: { type: 'answer', round, choice, ms: at - (state.until - ANSWER_MS) } };
};
