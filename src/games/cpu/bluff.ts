// ブラフゲームの CPU の判断（おためし部屋。設計 docs/dev/02-architecture.md §15.14）。
// 純粋関数：DOM・ストレージ・通信・Date.now を使わない。乱数は random.ts の random()・pick だけ
import { isMine, questionOf, roundOf, type BluffAction, type BluffState } from '../bluff/logic';
import { random } from '../random';
import { pick } from '../types';
import type { CpuPlan, CpuProfile } from './index';
import { CPU_TIERS, type CpuTuning } from './tuning';

const isBluffState = (s: unknown): s is BluffState => {
  if (!s || typeof s !== 'object') return false;
  const { order, questions, log, next, lies } = s as BluffState;
  return [order, questions, log, next].every(Array.isArray) && !!lies && typeof lies === 'object';
};

// 判断が要る局面：write（嘘を書く）・vote（答えを選ぶ）・reveal（「次へ」を押す）。もう済んでいれば判断しない
export const bluffKey = (state: unknown, cpu: CpuProfile): string | null => {
  if (!isBluffState(state) || !state.order.includes(cpu.id)) return null;
  if (state.phase === 'write') return Object.hasOwn(state.lies, cpu.id) ? null : `b${state.round}:write`;
  if (state.phase === 'vote') return Object.hasOwn(roundOf(state).votes, cpu.id) ? null : `b${state.round}:vote`;
  if (state.phase === 'reveal') return state.next.includes(cpu.id) ? null : `b${state.round}:next`;
  return null;
};

// CPU の嘘は、平沢さんが確認した「用意した嘘」から出す（その場で作ると、変な文が出ても止められない）。
// CPU どうしは相談できないので、段の番号でずらして同じ嘘を書かないようにする。問題ごとにもずらし、いつも同じ段が同じ位置の嘘にならないようにする
const lieOf = (s: BluffState, cpu: CpuProfile): string => {
  const { decoys } = questionOf(s);
  return decoys[(CPU_TIERS.indexOf(cpu.tier) + s.round) % decoys.length];
};

// 本当の答えを選ぶ割合だけを決め、外すときは残りの嘘から均等に選ぶ。
// 人間の嘘だけを選びやすくはしない（だませた・だませなかったを、CPU の手加減で決めないため）
const choose = (s: BluffState, cpu: CpuProfile, t: CpuTuning): number | null => {
  const open = roundOf(s).options.flatMap((o, i) => (o.hidden || isMine(o, cpu.id) ? [] : [{ i, truth: o.truth }]));
  const truth = open.find((o) => o.truth);
  const lies = open.filter((o) => !o.truth);
  if (truth && (lies.length === 0 || random() < t.bluff.truthRate[cpu.tier])) return truth.i;
  return lies.length > 0 ? pick(lies).i : null;
};

export const decideBluff = (state: unknown, cpu: CpuProfile, now: number, t: CpuTuning): CpuPlan => {
  if (!bluffKey(state, cpu) || !isBluffState(state)) return null;
  const { round, phase } = state;
  const plan = ([from, to]: [number, number], action: BluffAction): CpuPlan => ({ at: Math.round(now + from + random() * (to - from)), action });
  if (phase === 'write') return questionOf(state) ? plan(t.bluff.writeMs[cpu.tier], { type: 'lie', round, text: lieOf(state, cpu) }) : null;
  if (phase === 'vote') {
    const option = choose(state, cpu, t);
    return option === null ? null : plan(t.bluff.voteMs[cpu.tier], { type: 'vote', round, option });
  }
  // CPU が先に「次へ」を押しておけば、人間が読み終えて押した瞬間に進める（クイズ大会と同じ）
  return { at: now + t.bluff.nextMs, action: { type: 'next', round } };
};
