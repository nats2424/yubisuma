// おためし部屋（J-37）の CPU の判断の入口（設計 docs/dev/02-architecture.md §15.5）。
// CPU は「局面ごとに 1 回だけ判断する」。状態が変わるたびに判断し直すと乱数を引き直して振る舞いが揺れ、
// シード固定のテストも崩れるため。判断の結果は「時刻 at に送るゲームのアクション」か「何もしない（null）」。
// ここと reaction.ts・rush.ts・quiz.ts・bluff.ts・majority.ts・match.ts はすべて純粋関数（DOM・ストレージ・通信・Date.now を使わない。乱数は random() だけ）
import { bluffKey, decideBluff } from './bluff';
import { decideMajority, majorityKey } from './majority';
import { decideMatch, matchKey } from './match';
import { decideQuiz, quizKey } from './quiz';
import { decideReaction, reactionKey, reactionMedian } from './reaction';
import { decideRush, rushClearRate, rushKey } from './rush';
import { CPU_TUNING, type CpuTier, type CpuTuning } from './tuning';

export type { CpuTier, CpuTuning };
export type CpuProfile = { id: string; tier: CpuTier };
// action はゲームのアクション（RoomAction の 'game' の中身）。人間の View が送るものと同じ形
export type CpuPlan = { at: number; action: unknown } | null;
export type Skill = { reactionMedianMs: number | null; rushClearRate: number | null };

// 判断が要る局面の名前。前回と同じなら判断しない。null は「この局面ではすることがない」
//   reaction：'r<round>:wait'・'r<round>:go'（まだ結果がないとき）／rush：'s<stage>'（play・生存・未提出のとき）
//   quiz：'q<round>:answer'（未回答のとき）・'q<round>:next'（答え合わせで「次へ」を押していないとき）
//   bluff：'b<round>:write'・'b<round>:vote'・'b<round>:next'（それぞれ、まだ済ませていないとき）
//   majority：'m<round>:answer'（未回答のとき）。「次へ」は押さない（人間が答え合わせを読む前に進んでしまうため）
//   match：'m<round>:write'（まだ書いていないとき）
export const cpuKey = (gameId: string, state: unknown, cpu: CpuProfile): string | null => {
  if (gameId === 'reaction') return reactionKey(state, cpu);
  if (gameId === 'rush') return rushKey(state, cpu);
  if (gameId === 'quiz') return quizKey(state, cpu);
  if (gameId === 'bluff') return bluffKey(state, cpu);
  if (gameId === 'majority') return majorityKey(state, cpu);
  if (gameId === 'match') return matchKey(state, cpu);
  return null;
};

// 人間の腕前の見積もり。状態の中の履歴だけから作り、どこにも保存しない
export const estimateSkill = (gameId: string, state: unknown, human: string): Skill => ({
  reactionMedianMs: gameId === 'reaction' ? reactionMedian(state, human) : null,
  rushClearRate: gameId === 'rush' ? rushClearRate(state, human) : null,
});

// 局面に入った瞬間に 1 回呼ぶ。now は TrialRoom の時刻
export const decideCpu = (gameId: string, state: unknown, cpu: CpuProfile, skill: Skill, now: number, t: CpuTuning = CPU_TUNING): CpuPlan => {
  if (gameId === 'reaction') return decideReaction(state, cpu, skill, now, t);
  if (gameId === 'rush') return decideRush(state, cpu, skill, now, t);
  if (gameId === 'quiz') return decideQuiz(state, cpu, now, t);
  if (gameId === 'bluff') return decideBluff(state, cpu, now, t);
  if (gameId === 'majority') return decideMajority(state, cpu, now, t);
  if (gameId === 'match') return decideMatch(state, cpu, now, t);
  return null;
};
