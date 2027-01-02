import { recordingScript } from '../random';
import { pick, shuffle, type GameOptions, type GamePlayer, type Presence, type Scheduled } from '../types';
import { cleanQuestion, questionProblem, sameQuestion } from './text';
import { TOPICS, type Topic } from './topics';

// 仕様：docs/strategy/insider-game/02-design.md（D-105・D-106・D-113）。時間はすべて仮の値（試遊で直す）

// 3 人だと、出題者と自分を除いた残りの 1 人が「知ってる人」だと分かってしまう
export const MIN_PLAYERS = 4;
export const MAX_PLAYERS = 8;
export const RULES_MS = 15_000;
export const ROLE_MS = 15_000;
export const ASK_MINUTES = 4;
export const TALK_MS = 90_000;
export const VOTE_MS = 30_000;
// 出題者の接続が切れてから、その回を終わらせるまで。画面を消した・別のアプリを見ただけでは終わらせない
export const AWAY_MS = 30_000;
// 1 回の質問の数の上限。状態の大きさ（64KB）を守るため。質問する人で等分し、1 人で使い切れないようにする（4 人で 46 問ずつ、8 人で 20 問ずつ）
export const QUESTIONS_MAX = 140;

export type Reply = 'yes' | 'no' | 'both';
export type Question = {
  by: string;
  text: string; // ふせたら ''
  reply: Reply | null;
  hidden?: true;
};
// timeout：時間内に当たらず全員の負け／found：知ってる人が見つかった／escaped：逃げ切り／aborted：出題者が抜けて中止
export type Outcome = 'timeout' | 'found' | 'escaped' | 'aborted';

export type KnowerState = {
  order: string[];
  giver: string; // 出題者
  knower: string; // 知ってる人
  topic: Topic;
  askMs: number;
  phase: 'rules' | 'role' | 'ask' | 'talk' | 'vote' | 'over';
  until: number;
  ready: string[]; // この段階で「わかった」「覚えた」「投票へ進む」を押した人
  questions: Question[];
  hit: number | null; // お題を言い当てた質問の番号。口で当てたとき・当たっていないときは null
  votes: Record<string, string>;
  outcome: Outcome | null;
  awayUntil: number | null; // 出題者の接続が切れている間だけ、回を終わらせる時刻
  seen: string[]; // この部屋で出したお題の番号（古い順）
  givers: string[]; // 出題者になった人（古い順）。全員が 1 回ずつ終わるまで、同じ人には回さない
  briefed: string[]; // ルール説明を見た人。全員が見ていれば、「もう一度」では説明を飛ばす
};

export type KnowerAction =
  | { type: 'ready'; phase: 'rules' | 'role' | 'talk' }
  | { type: 'ask'; text: string }
  | { type: 'reply'; q: number; reply: Reply }
  | { type: 'hit'; q?: number } // 正解。q がなければ、口で言い当てた
  | { type: 'hide'; q: number }
  | { type: 'vote'; target: string }
  // ここから下はホスト（system）だけ
  | { type: 'advance' }
  | { type: 'away' }
  | { type: 'back' }
  | { type: 'abort' };

const REPLIES: readonly unknown[] = ['yes', 'no', 'both'];

// ── はじめ方 ──

// 前回の状態は他の端末から届いたものかもしれないので、形を確かめてから使う
const listOf = (prev: unknown, key: 'seen' | 'givers' | 'briefed'): string[] => {
  const list = typeof prev === 'object' && prev !== null ? (prev as Record<string, unknown>)[key] : undefined;
  return Array.isArray(list) ? [...new Set(list.filter((x): x is string => typeof x === 'string'))] : [];
};

export const seenOf = (state: unknown): string[] => listOf(state, 'seen').filter((id) => TOPICS.some((t) => t.id === id));

// まだ出していないお題から選ぶ。使い切ったら、古い方の半分から選ぶ（直前のお題は出ない）。
// script（録画の台本）にお題の番号か言葉があれば、それを出す
export const pickTopic = (seen: readonly string[], script: readonly string[] = [], all: readonly Topic[] = TOPICS): Topic => {
  const fixed = all.find((t) => t.id === script[0] || t.word === script[0]);
  if (fixed) return fixed;
  const fresh = all.filter((t) => !seen.includes(t.id));
  if (fresh.length > 0) return pick(fresh);
  const old = seen.map((id) => all.find((t) => t.id === id)).filter((t) => t !== undefined);
  return pick(old.slice(0, Math.max(1, Math.floor(old.length / 2))));
};

// 出題者を選ぶ。まだやっていない人から。一巡したら、直前の人だけを外して選び直す
const pickGiver = (order: readonly string[], givers: readonly string[]): { giver: string; givers: string[] } => {
  const fresh = order.filter((id) => !givers.includes(id));
  if (fresh.length > 0) {
    const giver = pick(fresh);
    return { giver, givers: [...givers, giver] };
  }
  const giver = pick(order.filter((id) => id !== givers.at(-1)));
  return { giver, givers: [giver] };
};

export const init = (players: GamePlayer[], now: number, options: GameOptions = {}, prev?: unknown): KnowerState => {
  const order = players.map((p) => p.id);
  // 抜けた人は数えない（人が入れ替わり続けても増えないように）
  const { giver, givers } = pickGiver(order, listOf(prev, 'givers').filter((id) => order.includes(id)));
  const seen = seenOf(prev);
  const topic = pickTopic(seen, recordingScript().topics);
  // 続けて遊ぶときは説明を飛ばす。途中から加わった人が 1 人でもいれば、もう一度全員に出す
  const briefed = listOf(prev, 'briefed').filter((id) => order.includes(id));
  const skipRules = order.every((id) => briefed.includes(id));
  return {
    order,
    giver,
    // 知ってる人は前回と同じでもよい。「続けては選ばれない」と分かると、推理の材料になってしまう
    knower: shuffle(order.filter((id) => id !== giver))[0],
    topic,
    askMs: (options.askMinutes ?? ASK_MINUTES) * 60_000,
    phase: skipRules ? 'role' : 'rules',
    until: now + (skipRules ? ROLE_MS : RULES_MS),
    ready: [],
    questions: [],
    hit: null,
    votes: {},
    outcome: null,
    awayUntil: null,
    seen: [...seen.filter((id) => id !== topic.id), topic.id],
    givers,
    briefed,
  };
};

// ── 進行 ──

// 説明を見たと数えるのは、説明の段階が終わったとき。途中で始め直した・中止になったときは、次の回でもう一度出す
const role = (s: KnowerState, now: number): KnowerState => ({ ...s, phase: 'role', until: now + ROLE_MS, ready: [], briefed: s.order });
const ask = (s: KnowerState, now: number): KnowerState => ({ ...s, phase: 'ask', until: now + s.askMs, ready: [] });
const talk = (s: KnowerState, hit: number | null, now: number): KnowerState => ({ ...s, phase: 'talk', until: now + TALK_MS, ready: [], hit, awayUntil: null });
const vote = (s: KnowerState, now: number): KnowerState => ({ ...s, phase: 'vote', until: now + VOTE_MS, ready: [] });
const over = (s: KnowerState, outcome: Outcome): KnowerState => ({ ...s, phase: 'over', outcome, awayUntil: null });

// 投票される人（出題者は、知ってる人ではないと全員が知っている）
export const suspects = (s: KnowerState): string[] => s.order.filter((id) => id !== s.giver);
export const votersOf = (s: KnowerState, target: string): string[] => s.order.filter((id) => Object.hasOwn(s.votes, id) && s.votes[id] === target);

// 知ってる人が単独で最多なら見つかった。同じ票数・だれも投票しなかったときは逃げ切り（ワードウルフと同じ）
const tally = (s: KnowerState): KnowerState => {
  const count = (id: string) => votersOf(s, id).length;
  const found = suspects(s).every((id) => id === s.knower || count(id) < count(s.knower));
  return over(s, found ? 'found' : 'escaped');
};

// 出題者の返事を待っている、自分の質問
export const waitingOf = (s: KnowerState, id: string): Question | undefined => s.questions.find((q) => q.by === id && q.reply === null && !q.hidden);
export const isAsked = (s: KnowerState, text: string): boolean => s.questions.some((q) => !q.hidden && sameQuestion(q.text, text));

// もう質問できない数まで聞いたか。ふせた質問も数える（聞いてふせるのをくり返して、いくらでも送れないように）
export const isUsedUp = (s: KnowerState, id: string): boolean => s.questions.filter((q) => q.by === id).length >= Math.floor(QUESTIONS_MAX / (s.order.length - 1));

// 出題者がいないと進まない段階か（お題が当たったあとは、出題者がいなくても進む）。
// ルール説明の間も含める：説明を読み終えても、出題者がいなければその回は始められないため
const needsGiver = (s: KnowerState) => s.phase === 'rules' || s.phase === 'role' || s.phase === 'ask';

const addQuestion = (s: KnowerState, by: string, raw: unknown): KnowerState => {
  // 返事を待つ間は次を聞けない。1 人の連投で出題者の画面が埋まらないように
  if (s.phase !== 'ask' || by === s.giver || isUsedUp(s, by) || waitingOf(s, by)) return s;
  const text = cleanQuestion(raw);
  if (questionProblem(text) !== null || isAsked(s, text)) return s;
  return { ...s, questions: [...s.questions, { by, text, reply: null }] };
};

const questionAt = (s: KnowerState, q: unknown): Question | undefined => {
  const found = typeof q === 'number' && Number.isInteger(q) ? s.questions[q] : undefined;
  return found?.hidden ? undefined : found;
};
const withQuestion = (s: KnowerState, old: Question, next: Question): KnowerState => ({ ...s, questions: s.questions.map((x) => (x === old ? next : x)) });

const press = (s: KnowerState, by: string, phase: unknown, now: number): KnowerState => {
  // phase を合わせるのは、遅れて届いた「わかった」を「覚えた」として、「覚えた」を「投票へ進む」として数えないため
  if (phase !== s.phase || (s.phase !== 'rules' && s.phase !== 'role' && s.phase !== 'talk') || s.ready.includes(by)) return s;
  const next = { ...s, ready: [...s.ready, by] };
  if (s.phase !== 'talk') {
    if (next.ready.length < s.order.length) return next;
    return s.phase === 'rules' ? role(next, now) : ask(next, now);
  }
  // 話し合いは過半数で切り上げる。1 人では決められず、だれかが席を外していても止まらない
  return next.ready.length > s.order.length / 2 ? vote(next, now) : next;
};

const reduceSystem = (s: KnowerState, act: KnowerAction, now: number): KnowerState => {
  switch (act.type) {
    case 'advance':
      if (s.phase === 'rules') return role(s, now);
      if (s.phase === 'role') return ask(s, now);
      if (s.phase === 'ask') return over(s, 'timeout');
      if (s.phase === 'talk') return vote(s, now);
      return s.phase === 'vote' ? tally(s) : s;
    case 'away':
      return needsGiver(s) && s.awayUntil === null ? { ...s, awayUntil: now + AWAY_MS } : s;
    case 'back':
      return s.awayUntil === null ? s : { ...s, awayUntil: null };
    case 'abort':
      return needsGiver(s) ? over(s, 'aborted') : s;
    default:
      return s;
  }
};

export const reduce = (s: KnowerState, act: KnowerAction, by: string, now: number): KnowerState => {
  // 参加者を水増しした偽の状態を採用させられても、ホストのタブが固まらないように（SEC-12 と同じ）
  if (typeof act !== 'object' || act === null || s.order.length > MAX_PLAYERS) return s;
  if (by === 'system') return reduceSystem(s, act, now);
  if (!s.order.includes(by)) return s;
  switch (act.type) {
    case 'ready':
      return press(s, by, act.phase, now);
    case 'ask':
      return addQuestion(s, by, act.text);
    case 'reply': {
      // 押しまちがいで全員が迷わないよう、質問の間は何度でも直せる
      const q = questionAt(s, act.q);
      if (s.phase !== 'ask' || by !== s.giver || !q || !REPLIES.includes(act.reply) || q.reply === act.reply) return s;
      return withQuestion(s, q, { ...q, reply: act.reply });
    }
    case 'hit':
      if (s.phase !== 'ask' || by !== s.giver || (act.q !== undefined && !questionAt(s, act.q))) return s;
      return talk(s, act.q ?? null, now);
    case 'hide': {
      // 画面で隠すだけだと、あとから入った人や再読み込みで言葉が残るので、状態から消す。だれが聞いたかは残す
      const q = questionAt(s, act.q);
      return q ? withQuestion(s, q, { ...q, text: '', hidden: true }) : s;
    }
    case 'vote':
      if (s.phase !== 'vote' || act.target === by || !suspects(s).includes(act.target) || (Object.hasOwn(s.votes, by) && s.votes[by] === act.target)) return s;
      return closeVote({ ...s, votes: { ...s.votes, [by]: act.target } });
    default:
      return s;
  }
};

const closeVote = (s: KnowerState): KnowerState => (s.order.every((id) => Object.hasOwn(s.votes, id)) ? tally(s) : s);

// 出題者がいないときの中止は、ここ（時刻だけ）では決めない。ホストがスリープから戻った直後やホスト交代の直後に、
// もう戻っている出題者を「いない」とみなして終わらせてしまうため。presence が、いないことを確かめてから終わらせる
export const schedule = (s: KnowerState): Scheduled<KnowerAction> => (s.phase === 'over' ? null : { at: s.until, action: { type: 'advance' } });

// 出題者が抜けたら終わらせる（GameDef.presence。ADR-17）。自分で退出したらすぐ、接続が切れただけなら AWAY_MS 待つ
export const presence = (s: KnowerState, who: Presence, now: number): KnowerAction | null => {
  if (!needsGiver(s)) return null;
  if (who.left.includes(s.giver)) return { type: 'abort' };
  if (who.online.includes(s.giver)) return s.awayUntil === null ? null : { type: 'back' };
  if (!who.offline.includes(s.giver)) return null;
  if (s.awayUntil === null) return { type: 'away' };
  return now >= s.awayUntil ? { type: 'abort' } : null;
};

export const isOver = (s: KnowerState): boolean => s.phase === 'over';
