// ミニゲームラッシュの CPU の判断と、おためしだけの早い終わり方（設計 docs/dev/02-architecture.md §15.4・§15.5）。
// 純粋関数：DOM・ストレージ・通信・Date.now を使わない。乱数は random.ts の random() だけ
import { random } from '../random';
import { alive, type RushAction, type RushState } from '../rush/logic';
import { roundSpeed } from '../micro/core';
import { elevatorFinishMs, shootFinishMs, sortFinishMs } from '../micro/scene-quick-logic';
import { darumaFinishMs, flipFinishMs, quickScore } from '../micro/scene-logic';
import { brushFinishMs, keyFinishMs, stackFinishMs, vacuumFinishMs } from '../micro/scene-chore-logic';
import { TUNING } from '../micro/tuning';
import type { GameDef } from '../types';
import type { CpuPlan, CpuProfile, Skill } from './index';
import type { CpuTuning, ScoreRange } from './tuning';

const isRushState = (s: unknown): s is RushState =>
  !!s &&
  typeof s === 'object' &&
  Array.isArray((s as RushState).order) &&
  typeof (s as RushState).lives === 'object' &&
  typeof (s as RushState).round === 'object';

// 判断が要る局面：そのステージを遊んでいる最中で、生きていて、まだ結果を送っていない
export const rushKey = (state: unknown, cpu: CpuProfile): string | null => {
  if (!isRushState(state) || state.phase !== 'play' || !(state.lives[cpu.id] > 0) || cpu.id in state.round.results) return null;
  return `s${state.stage}`;
};

// 人間のこれまでの成功率（クリア数 ÷ 終わったステージ数）。1 ステージ目は null
export const rushClearRate = (state: unknown, human: string): number | null => {
  if (!isRushState(state) || state.stage < 2 || !(human in state.cleared)) return null;
  const played = state.stage - 1;
  return Math.min(1, Math.max(0, state.cleared[human] / played));
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

// 腕前に合わせない場合の成功確率：ステージが進むほど下がる
export const rushBaseSuccess = (tier: CpuProfile['tier'], stage: number, t: CpuTuning): number =>
  clamp(t.rush.baseSuccess[tier] - t.rush.decayPerStage * (stage - 1), t.rush.minSuccess, t.rush.maxSuccess);

// 「ふつうの CPU なら 1〜stage-1 ステージでこのくらい成功する」の平均。人間の成功率との差を腕前のずれとみなす
const referenceRate = (stage: number, t: CpuTuning): number => {
  let sum = 0;
  for (let k = 1; k < stage; k++) sum += rushBaseSuccess('normal', k, t);
  return stage > 1 ? sum / (stage - 1) : 1;
};

// 成功確率。腕前に合わせるときは、人間の成功率と基準の差の weight 倍だけ全段を一緒にずらす（段の強弱の順は保つ）
export const rushSuccessRate = (state: RushState, cpu: CpuProfile, skill: Skill, t: CpuTuning): number => {
  const base = rushBaseSuccess(cpu.tier, state.stage, t);
  if (!t.adapt.enabled || state.stage < t.adapt.fromRound || skill.rushClearRate === null) return base;
  const shift = t.adapt.weight * (skill.rushClearRate - referenceRate(state.stage, t));
  return clamp(base + shift, t.rush.minSuccess, t.rush.maxSuccess);
};

const scoreRange = (microId: string, t: CpuTuning): ScoreRange =>
  Object.prototype.hasOwnProperty.call(t.rush.score.byMicro, microId) ? t.rush.score.byMicro[microId] : t.rush.score.default;

const between = ([lo, hi]: [number, number]) => lo + Math.floor(random() * (hi - lo + 1));

// 出題（seed）・倍率・1 手にかける時間 → 終わる時刻（ミリ秒）。null は時間内に終わらない
const FINISH: Record<string, (seed: number, speed: number, paceMs: number) => number | null> = {
  elevator: elevatorFinishMs,
  sort: sortFinishMs,
  shoot: shootFinishMs,
  daruma: darumaFinishMs,
  flip: flipFinishMs,
  vacuum: vacuumFinishMs,
  brush: brushFinishMs,
  key: keyFinishMs,
  stack: stackFinishMs,
};

// 成功時のスコア。勝負ステージでは人間と比べられる値にする（CPU がミニゲームの作りで有利・不利にならないように）
//  - dodge：人間はよけきると score = 制限時間（全員同点）。CPU も同じ値にする
//  - FINISH にあるもの：出せる点が出題（seed）と倍率で決まるので、同じ問題を人なみの速さで遊んだときの点にする
//  - mash・wipe：人間の点は制限時間に比例して減るので、CPU の範囲も制限時間の割合で縮める（速いステージで CPU だけが突出しない）
const successScore = (state: RushState, range: ScoreRange, t: CpuTuning): number => {
  const { microId, duration, seed } = state.round;
  if (microId === 'dodge') return duration;
  if (Object.prototype.hasOwnProperty.call(FINISH, microId)) {
    const speed = roundSpeed(state.round);
    const finishAt = (ms: number) => FINISH[microId](seed, speed, ms) ?? duration;
    // クリアした回の点なので、時間内に終わらない遅さは選ばない（速いステージほど幅が狭くなる）
    const [fast, slow] = range.paceMs ?? t.rush.reactMs;
    let limit = slow;
    while (limit > fast && finishAt(limit) >= duration) limit = Math.max(fast, limit - 10);
    return quickScore(duration, finishAt(between([fast, limit])));
  }
  if (microId === 'mash' || microId === 'wipe') {
    const k = duration / TUNING.micro[microId].baseMs;
    const lo = Math.max(1, Math.round(range.success[0] * k));
    return between([lo, Math.max(lo, Math.round(range.success[1] * k))]);
  }
  return between(range.success);
};

export const decideRush = (state: unknown, cpu: CpuProfile, skill: Skill, _now: number, t: CpuTuning): CpuPlan => {
  if (!rushKey(state, cpu) || !isRushState(state)) return null;
  const success = random() < rushSuccessRate(state, cpu, skill, t);
  const range = scoreRange(state.round.microId, t);
  const score = success ? successScore(state, range, t) : between(range.fail);
  const [w0, w1] = t.rush.submitWindow;
  const ratio = w0 + random() * (w1 - w0);
  // 制限時間の中のばらばらの時刻に送る（一斉に届かないように）。全員そろうと本物の reduce が締め切りを早める
  const at = Math.round(state.round.startAt + state.round.duration * ratio);
  return { at, action: { type: 'submit', result: { score, success } } };
};

// ── おためしだけの早い終わり方 ──

// 自分より厳密に上の人数（ranking と同じ基準：クリア数 → 残りライフ）。同点は同順位にするため「厳密に」で数える
export const rushAhead = (s: RushState, me: string): number =>
  s.order.filter((id) => id !== me && (s.cleared[id] > s.cleared[me] || (s.cleared[id] === s.cleared[me] && s.lives[id] > s.lives[me]))).length;

// ステージ結果の表示が終わる時点で、次のどちらかなら終わりにする（07 §5.5・02 §15.4）
//   ① 人間が脱落した（CPU 同士の戦いを見続けさせない）
//   ② 生き残りが人間だけで、順位でも 1 位（＝「優勝！」）。1 位でなければ追い越すまでひとりで続ける
export const trialStopped = (s: RushState, human: string): boolean => {
  if (!s.order.includes(human)) return false;
  if (!(s.lives[human] > 0)) return true;
  const rest = alive(s);
  return rest.length === 1 && rest[0] === human && rushAhead(s, human) === 0;
};

// おためしの登録にだけ入れるラッシュの定義。rush/logic.ts の reduce には手を入れず、外から包む（本物の部屋への影響を 0 にするため）
export const withTrialStop = (def: GameDef<RushState, RushAction>, human: string): GameDef<RushState, RushAction> => ({
  ...def,
  reduce: (s, a, by, now) =>
    a && a.type === 'next' && by === 'system' && s.phase === 'result' && trialStopped(s, human) ? { ...s, phase: 'over' } : def.reduce(s, a, by, now),
});
