// 反射神経バトルの CPU の判断（設計 docs/dev/02-architecture.md §15.5）。
// 純粋関数：DOM・ストレージ・通信・Date.now を使わない。乱数は random.ts の random() だけ（録画モードで再現できるように）
import { random } from '../random';
import type { ReactionState } from '../reaction/logic';
import type { CpuPlan, CpuProfile, Skill } from './index';
import type { CpuTuning } from './tuning';

const isReactionState = (s: unknown): s is ReactionState =>
  !!s && typeof s === 'object' && Array.isArray((s as ReactionState).order) && typeof (s as ReactionState).current === 'object';

// 判断が要る局面：wait（フライングするか）と go（いつ押すか）。もう結果がある（押した・フライングした）なら判断しない
export const reactionKey = (state: unknown, cpu: CpuProfile): string | null => {
  if (!isReactionState(state) || !state.order.includes(cpu.id) || cpu.id in state.current) return null;
  if (state.phase === 'wait' || state.phase === 'go') return `r${state.round}:${state.phase}`;
  return null;
};

// 人間のこれまでのタイム（数値のもの）の中央値。フライング・押し忘れは腕前の見積もりに入れない
export const reactionMedian = (state: unknown, human: string): number | null => {
  if (!isReactionState(state)) return null;
  const times = state.history.map((r) => r[human]).filter((o): o is number => typeof o === 'number').sort((a, b) => a - b);
  if (times.length === 0) return null;
  const mid = Math.floor(times.length / 2);
  return times.length % 2 ? times[mid] : (times[mid - 1] + times[mid]) / 2;
};

// その段の CPU が狙うタイムの中心。2 ラウンド目以降は人間の中央値 × 段ごとの倍率に寄せる
export const reactionCenter = (state: ReactionState, cpu: CpuProfile, skill: Skill, t: CpuTuning): number => {
  const base = t.reaction.centerMs[cpu.tier];
  if (!t.adapt.enabled || state.round < t.adapt.fromRound || skill.reactionMedianMs === null) return base;
  const target = skill.reactionMedianMs * t.adapt.ratio[cpu.tier];
  return t.adapt.weight * target + (1 - t.adapt.weight) * base;
};

export const decideReaction = (state: unknown, cpu: CpuProfile, skill: Skill, now: number, t: CpuTuning): CpuPlan => {
  const key = reactionKey(state, cpu);
  if (!key || !isReactionState(state)) return null;
  if (state.phase === 'wait') {
    if (random() >= t.reaction.foulRate[cpu.tier]) return null;
    // 「押せ！」（until）より前に必ず届くよう、残り時間の 9 割の内に押す
    const left = state.until - now;
    if (!(left > 0)) return null;
    return { at: now + Math.floor(random() * left * 0.9), action: { type: 'early' } };
  }
  if (random() < t.reaction.missRate) return null;
  const center = reactionCenter(state, cpu, skill, t);
  const raw = center * (1 + t.reaction.spread * (random() * 2 - 1));
  const ms = Math.min(t.reaction.maxMs, Math.max(t.reaction.minMs, Math.round(raw)));
  // 本物の View も「押せ！」からの経過を ms として自己申告する。CPU は送る時刻とタイムを同じにする
  return { at: now + ms, action: { type: 'tap', ms } };
};
