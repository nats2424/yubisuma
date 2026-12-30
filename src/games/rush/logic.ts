import {
  LIVES,
  nextMicroId,
  resultOf,
  speedForStage,
  startMicroRound,
  submitMicro,
  type MicroRound,
} from '../micro/core';
import { TUNING, type Tuning } from '../micro/tuning';
import type { GameOptions, GamePlayer, Scheduled } from '../types';

// テンポの値は調整値（micro/tuning.ts）から読む。
// 通信があるので指示表示はひとり用より少し長め
const INTRO_MS = TUNING.rush.introMs;
const RESULT_MS = TUNING.rush.resultMs;
// 全員そろってから結果画面へ移るまでの間（自分の判定を見る時間）
const VERDICT_MS = TUNING.rush.verdictMs;

// ステージの種類：ふつう / ❤️ 回復（クリアでライフ+1）/ ⚔️ 勝負（クリア者のスコア 1 位以外はライフ-1）
export type StageKind = 'normal' | 'heal' | 'duel';

// 何ステージ目で、生き残りが何人いるときの種類か（純粋関数）。
// 回復と勝負が重なったら回復を優先する。生き残りが 1 人なら勝負にしない（削る相手がいない）
export const stageKind = (stage: number, aliveCount: number, t: Tuning = TUNING): StageKind => {
  if (stage >= 1 && stage % t.rush.healEvery === 0) return 'heal';
  if (aliveCount >= 2 && stage >= t.rush.duelFirst && (stage - t.rush.duelFirst) % t.rush.duelEvery === 0) return 'duel';
  return 'normal';
};

export type RushState = {
  order: string[];
  stage: number;
  // このステージの種類（ステージを始めるときの生き残り人数で決める）
  kind: StageKind;
  phase: 'play' | 'result' | 'over';
  round: MicroRound;
  startLives: number;
  lives: Record<string, number>;
  // クリアしたステージ数
  cleared: Record<string, number>;
  // 直近ステージで失敗した人
  lastFailed: string[];
  // 直近ステージでライフが回復した人
  lastHealed: string[];
  // 直近の勝負ステージで 1 位（同点は全員）だった人。勝負でない・誰もクリアしなかったときは空
  lastWinners: string[];
  // 直近の勝負ステージで 1 位に削られた人（ミスした人は lastFailed だけ。2 減らさない）
  lastHit: string[];
  until: number;
};

export type RushAction = { type: 'submit'; result: unknown } | { type: 'timeout'; stage: number } | { type: 'next' };

export const alive = (s: RushState) => s.order.filter((id) => s.lives[id] > 0);

// 順位：クリア数が多い順（同数なら残りライフ）
export const ranking = (s: RushState) =>
  [...s.order].sort((a, b) => s.cleared[b] - s.cleared[a] || s.lives[b] - s.lives[a]);

export const init = (players: GamePlayer[], now: number, options: GameOptions = {}): RushState => {
  const order = players.map((p) => p.id);
  const lives = options.lives ?? LIVES;
  return {
    order,
    stage: 1,
    kind: stageKind(1, order.length),
    phase: 'play',
    round: startMicroRound(nextMicroId(undefined, TUNING, 1), now, speedForStage(1), INTRO_MS),
    startLives: lives,
    lives: Object.fromEntries(order.map((id) => [id, lives])),
    cleared: Object.fromEntries(order.map((id) => [id, 0])),
    lastFailed: [],
    lastHealed: [],
    lastWinners: [],
    lastHit: [],
    until: 0,
  };
};

const finishStage = (s: RushState, now: number): RushState => {
  const lives = { ...s.lives };
  const cleared = { ...s.cleared };
  const lastFailed: string[] = [];
  const lastHealed: string[] = [];
  const passed: string[] = [];
  for (const id of alive(s)) {
    if (resultOf(s.round, id).success) {
      cleared[id] += 1;
      passed.push(id);
      // 回復は最初のライフまで。満タンなら増えない（脱落者は alive に入らないので戻らない）
      if (s.kind === 'heal' && lives[id] < s.startLives) {
        lives[id] += 1;
        lastHealed.push(id);
      }
    } else {
      lives[id] -= 1;
      lastFailed.push(id);
    }
  }
  // 勝負：クリアした人の中でスコア最高（同点は全員）以外の生き残りを削る。ミスした人は -1 済みなので重ねない
  const lastWinners: string[] = [];
  const lastHit: string[] = [];
  if (s.kind === 'duel' && passed.length > 0) {
    const top = Math.max(...passed.map((id) => resultOf(s.round, id).score));
    for (const id of passed) {
      if (resultOf(s.round, id).score === top) lastWinners.push(id);
      else {
        lives[id] -= 1;
        lastHit.push(id);
      }
    }
  }
  return { ...s, lives, cleared, lastFailed, lastHealed, lastWinners, lastHit, phase: 'result', until: now + RESULT_MS };
};

export const reduce = (s: RushState, a: RushAction, by: string, now: number): RushState => {
  switch (a.type) {
    case 'submit': {
      if (s.phase !== 'play' || !(s.lives[by] > 0)) return s;
      const round = submitMicro(s.round, by, a.result);
      if (round === s.round) return s;
      const next = { ...s, round };
      // 全員そろったら締め切りを早める（判定を見せてから結果へ）
      if (alive(s).every((id) => id in round.results)) {
        return { ...next, round: { ...round, endsAt: Math.min(round.endsAt, now + VERDICT_MS) } };
      }
      return next;
    }
    case 'timeout':
      if (by !== 'system' || s.phase !== 'play' || a.stage !== s.stage) return s;
      return finishStage(s, now);
    case 'next': {
      if (by !== 'system' || s.phase !== 'result') return s;
      if (alive(s).length === 0) return { ...s, phase: 'over' };
      const stage = s.stage + 1;
      return {
        ...s,
        stage,
        kind: stageKind(stage, alive(s).length),
        lastHealed: [],
        lastWinners: [],
        lastHit: [],
        phase: 'play',
        round: startMicroRound(nextMicroId(s.round.microId, TUNING, stage), now, speedForStage(stage), INTRO_MS),
      };
    }
  }
};

export const schedule = (s: RushState): Scheduled<RushAction> => {
  if (s.phase === 'play') return { at: s.round.endsAt, action: { type: 'timeout', stage: s.stage } };
  if (s.phase === 'result') return { at: s.until, action: { type: 'next' } };
  return null;
};

// 終了判定（結果画面・共有の表示に使う）。'result' はラウンドごとの結果で、まだ続く
export const isOver = (s: RushState): boolean => s.phase === 'over';
