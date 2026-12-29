import { recordingScript } from '../random';
import { pick, shuffle, type GameOptions, type GamePlayer, type Scheduled } from '../types';
import { playableQuestions, type BluffQuestion } from './questions';
import { cleanLie, keyOf, lieProblem } from './text';

// 2 人だと「相手の嘘か、本当の答えか」の二択になって成立しない（平沢さん、2026-12-28）。おすすめは 4 人以上
export const MIN_PLAYERS = 3;
// これより多いと、並ぶ答えが増えてスマホで読みきれない
export const MAX_PLAYERS = 8;
export const ROUNDS = 5;

// 時間はすべて仮の値（試遊で直す。docs/strategy/bluff-game/02-design.md §2）
const READY_MS = 4_000;
export const WRITE_MS = 45_000;
export const VOTE_MS = 20_000;
export const REVEAL_MS = 12_000;

// 並べる答えの数の下限。嘘が足りない分は、ゲームが用意した嘘で埋める
export const MIN_OPTIONS = 5;

export const TRUTH_POINTS = 2;
export const FOOL_POINTS = 1;

// auto：「おまかせ」で借りた嘘。騙しても得点にならない
export type Lie = { text: string; auto: boolean };

export type Option = {
  text: string;
  // この嘘を自分で書いた人。同じ嘘を 2 人が書いたら 2 人とも入る
  by: string[];
  // この嘘を「おまかせ」で出した人
  auto: string[];
  truth: boolean;
  // だれかが「ふせる」を押した
  hidden: boolean;
  // その問題が終わってからふせた。文字は消すが、得点は変えない（結果画面で「ふせる」を押して順位をひっくり返せないように）
  late?: boolean;
};

export type BluffRound = {
  options: Option[];
  // 投票した人 → 選んだ答えの番号
  votes: Record<string, number>;
};

export type BluffState = {
  order: string[];
  rounds: number;
  // 問題はそのまま状態に入れる。ホストが替わっても、版の違うタブが混ざっても同じ問題が出るように
  questions: BluffQuestion[];
  round: number;
  phase: 'ready' | 'write' | 'vote' | 'reveal' | 'over';
  until: number;
  // 今の問題で書いた嘘。投票に進むときに log へ移して空にする
  lies: Record<string, Lie>;
  // 問題ごとの答えの並びと投票（log[round - 1] が今の問題。書いている間はまだない）
  log: BluffRound[];
  // 答え合わせで「次へ」を押した人
  next: string[];
  // この部屋で実際に画面に出した問題の番号（古い順）。「もう一度」で同じ問題を出さないために引き継ぐ（ADR-14）
  seen: string[];
};

export type BluffAction =
  | { type: 'lie'; round: number; text: string }
  | { type: 'auto'; round: number }
  | { type: 'vote'; round: number; option: number }
  | { type: 'hide'; round: number; option: number }
  | { type: 'next'; round: number }
  | { type: 'advance' };

// ── 出題 ──

const DRAW_TRIES = 50;

// 出題を選ぶ。まだ出していない問題を先に使い、足りなければ古い順に出し直す。
// 題材の近い問題（tags）は 1 回に 1 問まで。topics（録画の台本）に問題の番号があれば、その順で先頭に出す
export const pickQuestions = (
  rounds: number,
  seen: readonly string[] = [],
  topics: readonly string[] = [],
  all: readonly BluffQuestion[] = playableQuestions(),
): BluffQuestion[] => {
  const byId = (id: string) => all.find((q) => q.id === id);
  const fixed = [...new Set(topics)].map(byId).filter((q) => q !== undefined).slice(0, rounds);
  const old = [...new Set(seen)].map(byId).filter((q) => q !== undefined);
  const isFresh = (q: BluffQuestion) => !old.includes(q);

  // 並べた順に取るだけだと、組の重なりで新しい問題を取りこぼすことがある。何通りか引いて、新しい問題がいちばん多いものを選ぶ。
  // 同点なら、組のある問題を多く使ったものにする（組のない問題ばかり先に使うと、後の回で組の重なりを避けられなくなる）
  let best: BluffQuestion[] = [];
  let bestScore = -1;
  for (let t = 0; t < DRAW_TRIES; t++) {
    const out = [...fixed];
    for (const q of [...shuffle(all.filter(isFresh)), ...old]) {
      if (out.length >= rounds) break;
      if (out.includes(q) || out.some((x) => x.tags?.some((g) => q.tags?.includes(g)))) continue;
      out.push(q);
    }
    const score = out.filter(isFresh).length * 100 + out.filter((q) => q.tags).length;
    if (score > bestScore) [best, bestScore] = [out, score];
  }
  // 組の決まりを守ると足りないときは、問題数をそろえるほうを優先する
  for (const q of all) if (best.length < rounds && !best.includes(q)) best.push(q);
  return [...fixed, ...shuffle(best.slice(fixed.length))];
};

// 前回の状態は他の端末から届いたものかもしれないので、形を確かめてから使う
const seenOf = (prev: unknown): string[] => {
  const seen = typeof prev === 'object' && prev !== null ? (prev as { seen?: unknown }).seen : undefined;
  if (!Array.isArray(seen)) return [];
  const known = new Set(playableQuestions().map((q) => q.id));
  return [...new Set(seen.filter((x): x is string => typeof x === 'string' && known.has(x)))];
};

// ── 進行 ──

export const init = (players: GamePlayer[], now: number, options: GameOptions = {}, prev?: unknown): BluffState => {
  const rounds = Math.min(options.rounds ?? ROUNDS, playableQuestions().length);
  const seen = seenOf(prev);
  return {
    order: players.map((p) => p.id),
    rounds,
    questions: pickQuestions(rounds, seen, recordingScript().topics),
    round: 1,
    phase: 'ready',
    until: now + READY_MS,
    lies: {},
    log: [],
    next: [],
    seen,
  };
};

export const questionOf = (s: BluffState, round = s.round): BluffQuestion => s.questions[round - 1];
const EMPTY_ROUND: BluffRound = { options: [], votes: {} };
export const roundOf = (s: BluffState, round = s.round): BluffRound => s.log[round - 1] ?? EMPTY_ROUND;

const write = (s: BluffState, round: number, now: number): BluffState => {
  const { id } = s.questions[round - 1];
  return { ...s, round, phase: 'write', until: now + WRITE_MS, lies: {}, next: [], seen: [...s.seen.filter((x) => x !== id), id] };
};

const vote = (s: BluffState, now: number): BluffState => {
  const options: Option[] = [{ text: questionOf(s).answer, by: [], auto: [], truth: true, hidden: false }];
  const find = (text: string) => options.find((o) => keyOf(o.text) === keyOf(text));
  for (const id of s.order) {
    if (!Object.hasOwn(s.lies, id)) continue;
    const { text, auto } = s.lies[id];
    let o = find(text);
    if (!o) options.push((o = { text, by: [], auto: [], truth: false, hidden: false }));
    (auto ? o.auto : o.by).push(id);
  }
  for (const text of shuffle(questionOf(s).decoys)) {
    if (options.length >= MIN_OPTIONS) break;
    if (!find(text)) options.push({ text, by: [], auto: [], truth: false, hidden: false });
  }
  return { ...s, phase: 'vote', until: now + VOTE_MS, lies: {}, log: [...s.log, { options: shuffle(options), votes: {} }] };
};

const withRound = (s: BluffState, r: BluffRound, round = s.round): BluffState => ({ ...s, log: s.log.map((x, i) => (i === round - 1 ? r : x)) });

const reveal = (s: BluffState, now: number): BluffState => {
  const r = roundOf(s);
  // 本当の答えだけは、ふせられていても答え合わせで戻す
  const options = r.options.map((o) => (o.truth && o.hidden ? { ...o, hidden: false } : o));
  return { ...withRound(s, { ...r, options }), phase: 'reveal', until: now + REVEAL_MS };
};

const afterReveal = (s: BluffState, now: number): BluffState => (s.round >= s.rounds ? { ...s, phase: 'over' } : write(s, s.round + 1, now));

const addLie = (s: BluffState, by: string, lie: Lie, now: number): BluffState => {
  const next = { ...s, lies: { ...s.lies, [by]: lie } };
  return s.order.every((id) => Object.hasOwn(next.lies, id)) ? vote(next, now) : next;
};

// 嫌な言葉をふせる。終わった問題や結果画面でもふせられる（いちばん人を騙した嘘は結果画面に大きく出るため。SEC-08）
const hide = (s: BluffState, round: number, option: number): BluffState => {
  if (!Number.isInteger(round) || !Number.isInteger(option)) return s;
  const r = s.log[round - 1];
  const o = r?.options[option];
  // 答え合わせのあとの本当の答えは、ふせる理由がない
  if (!o || o.hidden || (o.truth && !(s.phase === 'vote' && round === s.round))) return s;
  // 嘘は文字ごと消し、この先どの画面にも出ないようにする。本当の答えは、あとで戻すので残す
  const current = round === s.round && s.phase !== 'over';
  const hidden = { ...o, hidden: true, text: o.truth ? o.text : '', ...(current ? {} : { late: true }) };
  return withRound(s, { ...r, options: r.options.map((x) => (x === o ? hidden : x)) }, round);
};

// 自分が出した嘘（おまかせも含む）には投票できない
export const isMine = (o: Option, id: string): boolean => o.by.includes(id) || o.auto.includes(id);

export const reduce = (s: BluffState, act: BluffAction, by: string, now: number): BluffState => {
  if (act.type === 'advance') {
    if (by !== 'system') return s;
    if (s.phase === 'ready') return write(s, 1, now);
    if (s.phase === 'write') return vote(s, now);
    if (s.phase === 'vote') return reveal(s, now);
    return s.phase === 'reveal' ? afterReveal(s, now) : s;
  }
  if (!s.order.includes(by)) return s;
  if (act.type === 'hide') return hide(s, act.round, act.option);
  // round を合わせるのは、遅れて届いた操作を次の問題の操作として数えないため
  if (act.round !== s.round) return s;
  switch (act.type) {
    case 'lie': {
      // 1 問に 1 回だけ受け付ける（送り直しで全員の画面を書き換え続けられないように）
      if (s.phase !== 'write' || Object.hasOwn(s.lies, by)) return s;
      const text = cleanLie(act.text);
      return lieProblem(text, questionOf(s)) === null ? addLie(s, by, { text, auto: false }, now) : s;
    }
    case 'auto': {
      if (s.phase !== 'write' || Object.hasOwn(s.lies, by)) return s;
      const used = Object.values(s.lies).map((l) => keyOf(l.text));
      const all = questionOf(s).decoys;
      const free = all.filter((d) => !used.includes(keyOf(d)));
      return addLie(s, by, { text: pick(free.length > 0 ? free : all), auto: true }, now);
    }
    case 'vote': {
      const r = roundOf(s);
      if (s.phase !== 'vote' || Object.hasOwn(r.votes, by) || !Number.isInteger(act.option)) return s;
      const o = r.options[act.option];
      if (!o || isMine(o, by)) return s;
      const votes = { ...r.votes, [by]: act.option };
      const voted = withRound(s, { ...r, votes });
      return s.order.every((id) => Object.hasOwn(votes, id)) ? reveal(voted, now) : voted;
    }
    case 'next': {
      if (s.phase !== 'reveal' || s.next.includes(by)) return s;
      const next = [...s.next, by];
      return s.order.every((id) => next.includes(id)) ? afterReveal(s, now) : { ...s, next };
    }
    default:
      return s;
  }
};

export const schedule = (s: BluffState): Scheduled<BluffAction> => (s.phase === 'over' ? null : { at: s.until, action: { type: 'advance' } });

export const isOver = (s: BluffState): boolean => s.phase === 'over';

// ── 集計（表示用の純粋関数。View から呼ぶ） ──

// その答えを選んだ人
export const votersOf = (s: BluffState, r: BluffRound, option: number): string[] => s.order.filter((id) => r.votes[id] === option);

export type PlayerRound = { spotted: boolean; fooled: number; points: number };

// spotted：本当の答えを選んだ／fooled：自分の嘘で騙した人数（おまかせと、その問題の間にふせた嘘は数えない）
export const playerRound = (s: BluffState, r: BluffRound, id: string): PlayerRound => {
  const spotted = Object.hasOwn(r.votes, id) && r.options[r.votes[id]]?.truth === true;
  const fooled = r.options.reduce((n, o, i) => ((!o.hidden || o.late) && o.by.includes(id) ? n + votersOf(s, r, i).length : n), 0);
  return { spotted, fooled, points: (spotted ? TRUTH_POINTS : 0) + fooled * FOOL_POINTS };
};

export type RankRow = { id: string; rank: number; points: number; fooled: number; spotted: number };

// 得点の多い順。同点は同じ順位
export const ranking = (s: BluffState): RankRow[] => {
  const rows = s.order.map((id) => {
    const rs = s.log.map((r) => playerRound(s, r, id));
    return {
      id,
      points: rs.reduce((n, r) => n + r.points, 0),
      fooled: rs.reduce((n, r) => n + r.fooled, 0),
      spotted: rs.filter((r) => r.spotted).length,
    };
  });
  return rows.sort((a, b) => b.points - a.points).map((r) => ({ ...r, rank: 1 + rows.filter((x) => x.points > r.points).length }));
};

export type ScoreRow = { id: string; spottedPts: number; foolPts: number; points: number; gain: number };

// 得点グラフ用。upTo 問目までの合計（points）と、その内訳・最後の問題で増えた分（gain）。
// 最終結果の ranking と同じ playerRound を通すので、全問なら数字が一致する。合計の多い順（同点は参加順）
export const cumulativeScores = (s: BluffState, upTo = s.log.length): ScoreRow[] => {
  const logs = s.log.slice(0, upTo);
  const rows = s.order.map((id) => {
    const rs = logs.map((r) => playerRound(s, r, id));
    const spottedPts = rs.filter((r) => r.spotted).length * TRUTH_POINTS;
    const foolPts = rs.reduce((n, r) => n + r.fooled, 0) * FOOL_POINTS;
    return { id, spottedPts, foolPts, points: rs.reduce((n, r) => n + r.points, 0), gain: rs.length > 0 ? rs[rs.length - 1].points : 0 };
  });
  // sort は安定なので、同点は参加順のまま
  return rows.sort((a, b) => b.points - a.points);
};

export type BestLie = { round: number; option: number; text: string; by: string[]; count: number };

// 今日いちばんの嘘（いちばん多くの人を騙した、人が書いた嘘）。同数なら全部
export const bestLies = (s: BluffState): BestLie[] => {
  const all = s.log.flatMap((r, i) =>
    r.options.flatMap((o, k) => (o.by.length > 0 && !o.hidden ? [{ round: i + 1, option: k, text: o.text, by: o.by, count: votersOf(s, r, k).length }] : [])),
  );
  const top = Math.max(0, ...all.map((l) => l.count));
  return top === 0 ? [] : all.filter((l) => l.count === top);
};
