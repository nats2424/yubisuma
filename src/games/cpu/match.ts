// 一致ゲームの CPU の判断（おためし部屋）。
// 純粋関数：DOM・ストレージ・通信・Date.now を使わない。乱数は random.ts の random()・pick だけ
import type { MatchState } from '../match/logic';
import { topicOf, type Topic } from '../match/topics';
import { random } from '../random';
import { pick } from '../types';
import type { CpuPlan, CpuProfile } from './index';
import type { CpuTuning } from './tuning';

const isMatchState = (s: unknown): s is MatchState => {
  if (!s || typeof s !== 'object') return false;
  const { order, topics, answers } = s as MatchState;
  return Array.isArray(order) && Array.isArray(topics) && !!answers && typeof answers === 'object';
};

// 判断が要るのは書く局面だけ。まとめる・こうげき！は押さない（人間がカードを見て決める時間を奪わないため）
export const matchKey = (state: unknown, cpu: CpuProfile): string | null => {
  if (!isMatchState(state) || !state.order.includes(cpu.id) || state.phase !== 'write') return null;
  return Object.hasOwn(state.answers, cpu.id) ? null : `m${state.round}:write`;
};

// お題の分布の割合で答えを 1 つ引く。「その他」は中身が決まっていないので、主な答えの中から均等に選ぶ
export const drawAnswer = (topic: Topic): string => {
  let r = random() * 100;
  for (const a of topic.answers) if ((r -= a.pct) < 0) return a.label;
  return pick(topic.answers).label;
};

export const decideMatch = (state: unknown, cpu: CpuProfile, now: number, t: CpuTuning): CpuPlan => {
  if (!matchKey(state, cpu) || !isMatchState(state)) return null;
  const topic = topicOf(state.topics[state.round - 1]?.id);
  if (!topic) return null;
  const [from, to] = t.match.answerMs[cpu.tier];
  return { at: Math.round(now + from + random() * (to - from)), action: { type: 'write', round: state.round, text: drawAnswer(topic) } };
};
