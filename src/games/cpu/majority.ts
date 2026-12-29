// 多数派ゲームの CPU の判断（オンラインの部屋の「CPU を入れて始める」）。
// 純粋関数：DOM・ストレージ・通信・Date.now を使わない。乱数は random.ts の random() だけ。
// 五分五分のくじにすると、多数派が CPU のくじだけで決まり、人間は当てずっぽうになる。
// そこで問題ごとの lean（ふつうの人が a を選ぶ割合の目安。questions.ts）に沿って答え、「みんなはこっち」と読めば当たりやすくする。
// 「次へ」は押さない：人間が答え合わせを読む前に進んでしまうし、時間が来れば schedule が進める
import { leanOf } from '../majority/questions';
import type { Choice, MajorityState } from '../majority/logic';
import { random } from '../random';
import type { CpuPlan, CpuProfile } from './index';
import type { CpuTier, CpuTuning } from './tuning';

const isMajorityState = (s: unknown): s is MajorityState =>
  !!s && typeof s === 'object' && Array.isArray((s as MajorityState).order) && Array.isArray((s as MajorityState).questions) && !!(s as MajorityState).answers && typeof (s as MajorityState).answers === 'object';

// 判断が要る局面：answer（どちらを選ぶか）だけ。もう答えていれば判断しない
export const majorityKey = (state: unknown, cpu: CpuProfile): string | null => {
  if (!isMajorityState(state) || !state.order.includes(cpu.id)) return null;
  if (state.phase !== 'answer' || !state.questions[state.round - 1]) return null;
  return Object.hasOwn(state.answers, cpu.id) ? null : `m${state.round}:answer`;
};

// a を選ぶ確率：lean を 0.5 からの差として follow 倍し、[minP, 1 - minP] に収める
export const pickAProbability = (lean: number, tier: CpuTier, t: CpuTuning): number => {
  const { follow, minP } = t.majority;
  const p = 0.5 + (lean - 0.5) * follow[tier];
  return Math.min(1 - minP, Math.max(minP, p));
};

export const decideMajority = (state: unknown, cpu: CpuProfile, now: number, t: CpuTuning): CpuPlan => {
  if (!majorityKey(state, cpu) || !isMajorityState(state)) return null;
  const q = state.questions[state.round - 1];
  const choice: Choice = random() < pickAProbability(leanOf(q.q), cpu.tier, t) ? 'a' : 'b';
  const [from, to] = t.majority.answerMs[cpu.tier];
  return { at: Math.round(now + from + random() * (to - from)), action: { type: 'answer', choice } };
};
