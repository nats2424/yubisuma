import { recordingScript } from '../random';
import { shuffle, type GameOptions, type GamePlayer, type Scheduled } from '../types';
import { playableQuestions, type Choice, type QuizQuestion } from './questions';

export const ROUNDS = 10;
// 始まった瞬間はまだ画面を見ていない人がいるので、1 問目の前だけ間を置く（15 秒を読む時間に丸ごと使えるように）
const READY_MS = 3_000;
export const ANSWER_MS = 15_000; // D-97
const REVEAL_MS = 10_000;

export type Answer = { choice: Choice; ms: number };

export type QuizState = {
  order: string[];
  rounds: number;
  // 問題はそのまま状態に入れる。ホストが替わっても、版の違うタブが混ざっても同じ問題が出るように
  questions: QuizQuestion[];
  round: number;
  phase: 'ready' | 'answer' | 'reveal' | 'over';
  until: number;
  // 問題ごとの全員の答え（log[round - 1] が今の問題）。答えなかった人は入らない
  log: Record<string, Answer>[];
  // 解説を読み終えて「次へ」を押した人
  next: string[];
  // この部屋で実際に画面に出した問題の番号（古い順）。「もう一度」で同じ問題を続けて出さないために引き継ぐ。
  // 途中でやり直したときに、まだ見ていない問題まで出題済みにしないよう、出すたびに足す
  seen: string[];
};

export type QuizAction =
  // ms は自分の端末に問題が出てから答えるまでの時間。同点のときの順位だけに使う
  | { type: 'answer'; round: number; choice: Choice; ms: number }
  | { type: 'next'; round: number }
  | { type: 'advance' };

// ── 出題 ──

// 同じ組の問題は 1 回のゲームに 1 問まで。組のない問題は、自分だけの組とみなす
const unitOf = (q: QuizQuestion) => q.group ?? q.id;
// 同じパターンばかりにならない上限（5 問なら 2、10 問なら 3）
const patternCap = (rounds: number) => Math.ceil(rounds * 0.3);

// 候補を前から順に見て、組とパターンの上限を守りながら rounds 問になるまで足す（守ると足りないこともある）
const draw = (fixed: readonly QuizQuestion[], pool: readonly QuizQuestion[], rounds: number): QuizQuestion[] => {
  const out = [...fixed];
  for (const q of pool) {
    if (out.length >= rounds) break;
    if (out.some((x) => unitOf(x) === unitOf(q))) continue;
    if (out.filter((x) => x.pattern === q.pattern).length >= patternCap(rounds)) continue;
    out.push(q);
  }
  return out;
};

// 同じパターンが続かないように並べる（似た仕掛けが続くと、2 問目で気づかれるため）
export const spread = (qs: readonly QuizQuestion[], prevPattern?: string): QuizQuestion[] => {
  const rest = shuffle(qs);
  const out: QuizQuestion[] = [];
  let last = prevPattern;
  while (rest.length > 0) {
    const count = (p: string) => rest.filter((x) => x.pattern === p).length;
    // 残りの半分を超えるパターンは、いま出さないと後で必ず続いてしまう
    let i = rest.findIndex((x) => x.pattern !== last && count(x.pattern) * 2 > rest.length);
    if (i < 0) i = rest.findIndex((x) => x.pattern !== last);
    const [q] = rest.splice(Math.max(i, 0), 1);
    out.push(q);
    last = q.pattern;
  }
  return out;
};

const DRAW_TRIES = 100;

// 出題を選んで並べる。seen（この部屋で出した問題。古い順）は、まだ出していない問題が足りないときだけ古い順に使う。
// topics（録画の台本）に問題の番号があれば、その順で先頭に出す
export const pickQuestions = (
  rounds: number,
  seen: readonly string[] = [],
  topics: readonly string[] = [],
  all: readonly QuizQuestion[] = playableQuestions(),
): QuizQuestion[] => {
  const byId = (id: string) => all.find((q) => q.id === id);
  const fixed = [...new Set(topics)].map(byId).filter((q) => q !== undefined).slice(0, rounds);
  const old = [...new Set(seen)].map(byId).filter((q) => q !== undefined);
  const isFresh = (q: QuizQuestion) => !old.includes(q);

  // 行き当たりばったりに選ぶと、次の「もう一度」で上限にかかって新しい問題が足りなくなることがある。
  // 何通りか引いて、「今回の新しい問題の数」→「次の回に出せる新しい問題の数」の順で、いちばん多いものを選ぶ
  let best: QuizQuestion[] = [];
  let bestScore = -1;
  for (let t = 0; t < DRAW_TRIES && bestScore < rounds * 100 + rounds; t++) {
    const fresh = shuffle(all.filter(isFresh)).filter((q) => !fixed.includes(q));
    const drawn = draw(fixed, [...fresh, ...old.filter((q) => !fixed.includes(q))], rounds);
    const nextTime = draw([], fresh.filter((q) => !drawn.includes(q)), rounds).length;
    const score = drawn.filter(isFresh).length * 100 + nextTime;
    if (score > bestScore) [best, bestScore] = [drawn, score];
  }
  // 問題の数が少なくて上限を守ると足りないときは、問題数をそろえるほうを優先する
  for (const q of all) if (best.length < rounds && !best.includes(q)) best.push(q);
  return [...fixed, ...spread(best.slice(fixed.length), fixed.at(-1)?.pattern)];
};

// 前回の状態は他の端末から届いたものかもしれないので、形を確かめてから使う
const seenOf = (prev: unknown): string[] => {
  const seen = typeof prev === 'object' && prev !== null ? (prev as { seen?: unknown }).seen : undefined;
  return Array.isArray(seen) ? seen.filter((x): x is string => typeof x === 'string') : [];
};

// ── 進行 ──

export const init = (players: GamePlayer[], now: number, options: GameOptions = {}, prev?: unknown): QuizState => {
  const rounds = Math.min(options.rounds ?? ROUNDS, playableQuestions().length);
  const before = seenOf(prev);
  const known = new Set(playableQuestions().map((q) => q.id));
  return {
    order: players.map((p) => p.id),
    rounds,
    questions: pickQuestions(rounds, before, recordingScript().topics),
    round: 1,
    phase: 'ready',
    until: now + READY_MS,
    log: [],
    next: [],
    seen: [...new Set(before)].filter((id) => known.has(id)),
  };
};

export const answersOf = (s: QuizState, round = s.round): Record<string, Answer> => s.log[round - 1] ?? {};

const ask = (s: QuizState, round: number, now: number): QuizState => {
  const { id } = s.questions[round - 1];
  return { ...s, round, phase: 'answer', until: now + ANSWER_MS, log: [...s.log, {}], next: [], seen: [...s.seen.filter((x) => x !== id), id] };
};
const reveal = (s: QuizState, now: number): QuizState => ({ ...s, phase: 'reveal', until: now + REVEAL_MS });
const afterReveal = (s: QuizState, now: number): QuizState => (s.round >= s.rounds ? { ...s, phase: 'over' } : ask(s, s.round + 1, now));

const isChoice = (x: unknown): x is Choice => x === 0 || x === 1 || x === 2;

export const reduce = (s: QuizState, act: QuizAction, by: string, now: number): QuizState => {
  if (act.type === 'advance') {
    if (by !== 'system') return s;
    if (s.phase === 'ready') return ask(s, 1, now);
    if (s.phase === 'answer') return reveal(s, now);
    return s.phase === 'reveal' ? afterReveal(s, now) : s;
  }
  // round を合わせるのは、遅れて届いた操作を次の問題の操作として数えないため
  if (!s.order.includes(by) || act.round !== s.round) return s;
  if (act.type === 'next') {
    if (s.phase !== 'reveal' || s.next.includes(by)) return s;
    // 読むのが速い 1 人が押しただけでは進めない。遅い人の「あー！」を消さないため、全員がそろうか時間切れで進む
    const next = [...s.next, by];
    return s.order.every((id) => next.includes(id)) ? afterReveal(s, now) : { ...s, next };
  }
  if (act.type !== 'answer' || s.phase !== 'answer' || !isChoice(act.choice)) return s;
  if (typeof act.ms !== 'number' || !Number.isFinite(act.ms) || act.ms < 0) return s;
  const cur = answersOf(s);
  if (Object.hasOwn(cur, by)) return s;
  // 自己申告の時間は、ホストから見て問題を出してからの経過を超えない
  const elapsed = Math.max(0, now - (s.until - ANSWER_MS));
  const answers = { ...cur, [by]: { choice: act.choice, ms: Math.round(Math.min(act.ms, elapsed)) } };
  const log = [...s.log.slice(0, -1), answers];
  const answered = { ...s, log };
  return s.order.every((id) => Object.hasOwn(answers, id)) ? reveal(answered, now) : answered;
};

export const schedule = (s: QuizState): Scheduled<QuizAction> => (s.phase === 'over' ? null : { at: s.until, action: { type: 'advance' } });

// 終了判定（結果画面・共有の表示に使う）
export const isOver = (s: QuizState): boolean => s.phase === 'over';

// ── 集計（表示用の純粋関数。View から呼ぶ） ──

export type RoundSummary = { correct: string[]; trapped: string[]; missed: string[] };

// correct：正解した人／trapped：ひっかけの答えを選んだ人／missed：時間切れの人
export const roundSummary = (s: QuizState, round: number): RoundSummary => {
  const q = s.questions[round - 1];
  const answers = answersOf(s, round);
  const picked = (c: Choice) => s.order.filter((id) => answers[id]?.choice === c);
  return { correct: picked(q.answer), trapped: picked(q.trap), missed: s.order.filter((id) => !answers[id]) };
};

const summaries = (s: QuizState) => s.log.map((_, i) => roundSummary(s, i + 1));

export type RankRow = { id: string; rank: number; correct: number; trapped: number };

// 正解数の多い順。同数なら、正解した問題にかかった時間の合計が短い人が上。それも同じなら同順位
export const ranking = (s: QuizState): RankRow[] => {
  const sums = summaries(s);
  const rows = s.order.map((id) => ({
    id,
    correct: sums.filter((r) => r.correct.includes(id)).length,
    trapped: sums.filter((r) => r.trapped.includes(id)).length,
    ms: sums.reduce((sum, r, i) => (r.correct.includes(id) ? sum + answersOf(s, i + 1)[id].ms : sum), 0),
  }));
  type Row = (typeof rows)[number];
  const cmp = (a: Row, b: Row) => b.correct - a.correct || a.ms - b.ms;
  return rows
    .sort(cmp)
    .map((r) => ({ id: r.id, rank: 1 + rows.filter((x) => cmp(x, r) < 0).length, correct: r.correct, trapped: r.trapped }));
};

export type Highlights = {
  // いちばん多くの人がひっかかった問題
  hardest: { round: number; trapped: number } | null;
  // いちばん多くひっかかった人（素直で賞）
  honest: { ids: string[]; count: number } | null;
  // ほかの全員がまちがえた問題で、ひとりだけ正解した回数がいちばん多い人
  lone: { ids: string[]; count: number } | null;
};

const topOf = (ids: readonly string[], count: (id: string) => number) => {
  const top = Math.max(0, ...ids.map(count));
  return top === 0 ? null : { ids: ids.filter((id) => count(id) === top), count: top };
};

// 結果画面の「みんなで笑う」部分。順位が下の人にも話題が回るように、正解数とは別の見どころを出す
export const highlights = (s: QuizState): Highlights => {
  const sums = summaries(s);
  const most = Math.max(0, ...sums.map((r) => r.trapped.length));
  return {
    hardest: most === 0 ? null : { round: sums.findIndex((r) => r.trapped.length === most) + 1, trapped: most },
    honest: topOf(s.order, (id) => sums.filter((r) => r.trapped.includes(id)).length),
    // 2 人だと「相手がまちがえた」だけになるので、3 人以上のときだけ
    lone: s.order.length < 3 ? null : topOf(s.order, (id) => sums.filter((r) => r.correct.length === 1 && r.correct[0] === id).length),
  };
};
