// おためし部屋のシミュレーション用の「人間役」（設計 docs/dev/02-architecture.md §15.7）。
// 決まった腕前の人間を、CPU と同じく「局面ごとに 1 回判断する」関数で表し、TrialRoom.dispatch から人間として操作する（View と同じ入口）。
// 乱数は random()（テストで setRandomSource によりシードを固定する）。数字は仮定
// ファイル名が *.test.ts ではないので、vitest のテストとしては実行されない。
import { isMine, roundOf, type BluffState } from '../../games/bluff/logic';
import { cpuKey } from '../../games/cpu';
import { random } from '../../games/random';
import type { QuizState } from '../../games/quiz/logic';
import type { ReactionState } from '../../games/reaction/logic';
import type { RushState } from '../../games/rush/logic';
import type { CpuTuning } from '../../games/cpu/tuning';
import { pick } from '../../games/types';
import type { Clock } from '../../lib/clock';
import { TrialRoom, trialRank, type TrialGameId } from '../../room/trialRoom';

export type HumanModel = {
  reaction: { centerMs: number; spread: number; foulRate: number; missRate: number };
  rush: { successAt: (stage: number) => number; submitRatio: number };
};

const normalSuccess = (stage: number) => Math.max(0.1, 0.95 - 0.025 * (stage - 1));

export const HUMANS: Record<'fast' | 'normal' | 'slow', HumanModel> = {
  normal: { reaction: { centerMs: 340, spread: 0.12, foulRate: 0.04, missRate: 0.01 }, rush: { successAt: normalSuccess, submitRatio: 0.6 } },
  fast: {
    reaction: { centerMs: 260, spread: 0.12, foulRate: 0.04, missRate: 0.01 },
    rush: { successAt: (s) => Math.min(1, normalSuccess(s) + 0.04), submitRatio: 0.6 },
  },
  slow: {
    reaction: { centerMs: 480, spread: 0.12, foulRate: 0.04, missRate: 0.01 },
    rush: { successAt: (s) => Math.max(0.02, normalSuccess(s) - 0.08), submitRatio: 0.6 },
  },
};

// 人間役の 1 回の判断（局面に入った瞬間に 1 回）
const decideHuman = (gameId: TrialGameId, state: unknown, model: HumanModel, now: number, me: string): { at: number; action: unknown } | null => {
  if (gameId === 'reaction') {
    const s = state as ReactionState;
    const m = model.reaction;
    if (s.phase === 'wait') {
      if (random() >= m.foulRate) return null;
      return { at: now + Math.floor(random() * (s.until - now) * 0.9), action: { type: 'early' } };
    }
    if (random() < m.missRate) return null;
    const ms = Math.round(m.centerMs * (1 + m.spread * (random() * 2 - 1)));
    return { at: now + ms, action: { type: 'tap', ms } };
  }
  if (gameId === 'quiz') {
    const s = state as QuizState;
    if (s.phase === 'reveal') return { at: now + 4000, action: { type: 'next', round: s.round } };
    const q = s.questions[s.round - 1];
    return { at: now + 5000, action: { type: 'answer', round: s.round, choice: random() < 0.5 ? q.answer : q.trap, ms: 5000 } };
  }
  if (gameId === 'bluff') {
    // 人間役は、10 回に 4 回だけ本当の答えを見ぬく（4 つから当てずっぽうなら 2.5 回）
    const s = state as BluffState;
    if (s.phase === 'reveal') return { at: now + 6000, action: { type: 'next', round: s.round } };
    if (s.phase === 'write') return { at: now + 20_000, action: { type: 'lie', round: s.round, text: 'ゆでたまご' } };
    const open = roundOf(s).options.flatMap((o, i) => (isMine(o, me) ? [] : [{ i, truth: o.truth }]));
    const truth = random() < 0.4;
    return { at: now + 8000, action: { type: 'vote', round: s.round, option: pick(open.filter((o) => o.truth === truth)).i } };
  }
  const s = state as RushState;
  const success = random() < model.rush.successAt(s.stage);
  return {
    at: Math.round(s.round.startAt + s.round.duration * model.rush.submitRatio),
    action: { type: 'submit', result: { score: success ? 100 : 0, success } },
  };
};

// 人間役を TrialRoom につなぐ。状態が変わるたびに自分の局面を見て、新しい局面なら判断して予約する
export const attachHuman = (room: TrialRoom, clock: Clock, me: string, gameId: TrialGameId, model: HumanModel): (() => void) => {
  let lastKey: string | null = null;
  let cancel: (() => void) | null = null;
  const onChange = () => {
    const g = room.getSnapshot().state.game;
    const raw = g ? cpuKey(g.id, g.state, { id: me, tier: 'normal' }) : null;
    const key = g && raw !== null ? `${g.startedAt}:${raw}` : null;
    if (key === lastKey) return;
    lastKey = key;
    cancel?.();
    cancel = null;
    if (!g || key === null) return;
    const plan = decideHuman(gameId, g.state, model, clock.now(), me);
    if (!plan) return;
    cancel = clock.setTimeout(() => {
      cancel = null;
      if (key === lastKey) room.dispatch({ type: 'game', action: plan.action });
    }, Math.max(0, plan.at - clock.now()));
  };
  const unsub = room.subscribe(onChange);
  return () => {
    unsub();
    cancel?.();
  };
};

export type TrialRun = { rank: number | null; stage: number; elapsedMs: number };

type SimLikeClock = Clock & { advance(ms: number): void };

// 1 ゲームを最後まで回す。maxMs を超えたら打ち切り（rank は null）
export const runTrialGame = (clock: SimLikeClock, gameId: TrialGameId, model: HumanModel, me = 'p_human', maxMs = 900_000, tuning?: CpuTuning): TrialRun => {
  const room = new TrialRoom({ gameId, me, name: 'テスト', clock, tuning });
  const detach = attachHuman(room, clock, me, gameId, model);
  room.start();
  const t0 = clock.now();
  room.dispatch({ type: 'startGame', online: [] });
  let rank: number | null = null;
  // タイマーは予定時刻ちょうどに動くので、進める刻みの大きさは結果に影響しない
  while (clock.now() - t0 < maxMs) {
    clock.advance(1000);
    rank = trialRank(room.getSnapshot().state, me);
    if (rank !== null) break;
  }
  const g = room.getSnapshot().state.game;
  const stage = g && g.id === 'rush' ? (g.state as RushState).stage : 0;
  detach();
  room.dispose();
  return { rank, stage, elapsedMs: clock.now() - t0 };
};
