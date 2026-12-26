// クイズ大会：問題データの決まり・出題の選び方・進行・集計
import { afterEach, describe, expect, it } from 'vitest';
import { rng, setRandomSource } from '../games/random';
import { GAMES } from '../games/registry';
import {
  ANSWER_MS,
  answersOf,
  highlights,
  init,
  isOver,
  pickQuestions,
  ranking,
  reduce,
  roundSummary,
  schedule,
  spread,
  type QuizAction,
  type QuizState,
} from '../games/quiz/logic';
import { playableQuestions, QUIZ_QUESTIONS, validateQuestions, type Choice, type QuizQuestion } from '../games/quiz/questions';
import { applyRecording, startRecordingMode } from '../lib/recording';
import { createRoom, reduceRoom, START_GUARD_MS } from '../room/logic';
import { MAX_STATE_BYTES } from '../room/protocol';
import backendAgent from '../../.claude/agents/backend.md?raw';
import claudeMd from '../../CLAUDE.md?raw';
import guide from '../../docs/dev/12-quiz-authoring.md?raw';
import questionsSource from '../games/quiz/questions.ts?raw';

const P = ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id.toUpperCase() }));
const GUIDE = 'docs/dev/12-quiz-authoring.md';

afterEach(() => {
  applyRecording(null, false);
  setRandomSource(null);
});

// タイマーを 1 回進める
const tick = (s: QuizState): QuizState => {
  const t = schedule(s)!;
  return reduce(s, t.action, 'system', t.at);
};
const start = (players = P, rounds = 5) => tick(init(players, 0, { rounds }));
const answer = (s: QuizState, by: string, choice: Choice, ms = 1000): QuizState =>
  reduce(s, { type: 'answer', round: s.round, choice, ms }, by, s.until - ANSWER_MS + ms);
type Pick = 'ok' | 'trap' | 'other';
const choiceOf = (q: QuizQuestion, p: Pick): Choice => (p === 'ok' ? q.answer : p === 'trap' ? q.trap : (([0, 1, 2] as const).find((c) => c !== q.answer && c !== q.trap) as Choice));
// 全員の答えを入れて、次の問題（か結果）まで進める。null は時間切れ
const playRound = (s: QuizState, picks: (Pick | null)[], ms: number[] = []): QuizState => {
  const q = s.questions[s.round - 1];
  let t = s;
  picks.forEach((p, i) => p && (t = answer(t, s.order[i], choiceOf(q, p), ms[i] ?? 1000)));
  if (t.phase === 'answer') t = tick(t);
  return tick(t);
};

describe('問題データ', () => {
  it(`決まりを守っている（直し方は ${GUIDE} を読む）`, () => {
    expect(validateQuestions(QUIZ_QUESTIONS)).toEqual([]);
  });

  it('第 5 版で採用された 24 問が確認済みで、不採用の Y-05・Y-06 はない', () => {
    const ids = playableQuestions().map((q) => q.id);
    const v5 = Array.from({ length: 26 }, (_, i) => `Y-${String(i + 1).padStart(2, '0')}`).filter((id) => id !== 'Y-05' && id !== 'Y-06');
    expect(ids).toEqual(expect.arrayContaining(v5));
    expect(QUIZ_QUESTIONS.map((q) => q.id)).not.toContain('Y-05');
    expect(QUIZ_QUESTIONS.map((q) => q.id)).not.toContain('Y-06');
  });

  it('確認待ち（approved: null）の問題はゲームに出ない', () => {
    const pending = { ...QUIZ_QUESTIONS[0], id: 'Y-99', approved: null };
    expect(playableQuestions([...QUIZ_QUESTIONS, pending]).map((q) => q.id)).not.toContain('Y-99');
  });

  it('決まりを破った問題を見つける', () => {
    const base = QUIZ_QUESTIONS[0];
    const bad = (over: Partial<QuizQuestion>) => validateQuestions([{ ...base, ...over }]);
    expect(bad({ hook: '' })).toHaveLength(1);
    expect(bad({ hook: '1行目\n2行目' })).toHaveLength(1);
    expect(bad({ trap: base.answer })).toHaveLength(1);
    expect(bad({ q: Array(5).fill('あ'.repeat(12)).join('\n') })).toHaveLength(1);
    expect(bad({ q: 'あ'.repeat(15) })).toHaveLength(1);
    expect(bad({ options: ['同じ', '同じ', 'ちがう'] })).toHaveLength(1);
    expect(bad({ approved: 'OK' })).toHaveLength(1);
    expect(validateQuestions([base, base])).toHaveLength(1);
  });

  // 次に問題を作る人（AI）が必ず基準を読むための配線。リンクが切れたらここで気づく
  it('作問の手引きがあり、作問の入口から参照されている', () => {
    expect(guide).toContain('なぜ引っかかるか');
    for (const [name, text] of Object.entries({ claudeMd, backendAgent, questionsSource })) expect(text, name).toContain(GUIDE);
  });
});

// タイマーだけで最後まで進める
const finish = (s: QuizState): QuizState => (isOver(s) ? s : finish(tick(s)));

const noAdjacentPattern = (qs: QuizQuestion[]) => qs.every((q, i) => i === 0 || q.pattern !== qs[i - 1].pattern);
const groupsUnique = (qs: QuizQuestion[]) => {
  const g = qs.flatMap((q) => q.group ?? []);
  return new Set(g).size === g.length;
};

describe('出題の選び方', () => {
  it('同じ組は 1 回に 1 問まで、同じパターンは続かず、多くても 3 割（どのシードでも）', () => {
    for (let seed = 0; seed < 300; seed++) {
      setRandomSource(rng(seed));
      for (const rounds of [5, 10]) {
        const qs = pickQuestions(rounds);
        expect(new Set(qs.map((q) => q.id)).size).toBe(rounds);
        expect(groupsUnique(qs)).toBe(true);
        expect(noAdjacentPattern(qs)).toBe(true);
        for (const q of qs) expect(qs.filter((x) => x.pattern === q.pattern).length).toBeLessThanOrEqual(Math.ceil(rounds * 0.3));
      }
    }
  });

  it('「もう一度」の 2 回目の 10 問は、1 回目と 1 問も重ならない', () => {
    for (let seed = 0; seed < 300; seed++) {
      setRandomSource(rng(seed));
      const first = finish(init(P, 0, { rounds: 10 }));
      const second = finish(init(P, 0, { rounds: 10 }, first));
      const before = first.questions.map((q) => q.id);
      expect(second.questions.filter((q) => before.includes(q.id))).toEqual([]);
      expect(groupsUnique(second.questions)).toBe(true);
      expect(second.seen).toHaveLength(20);
      // 3 回目からは足りない分だけ、古いほうから使う
      const third = finish(init(P, 0, { rounds: 10 }, second));
      expect(third.questions).toHaveLength(10);
      expect(groupsUnique(third.questions)).toBe(true);
      expect(new Set(third.seen).size).toBe(third.seen.length);
    }
  });

  it('途中でやり直したら、画面に出した問題だけを出題済みにする', () => {
    let s = init(P, 0, { rounds: 10 });
    expect(s.seen).toEqual([]);
    for (let i = 0; i < 3; i++) s = tick(s); // 1 問目 → 答え合わせ → 2 問目
    expect(init(P, 0, { rounds: 10 }, s).seen).toEqual(s.questions.slice(0, 2).map((q) => q.id));
  });

  it('どの問題も出る', () => {
    setRandomSource(rng(1));
    const out = new Set(Array.from({ length: 200 }, () => pickQuestions(5).map((q) => q.id)).flat());
    expect(out.size).toBe(playableQuestions().length);
  });

  it('壊れた前回の状態を渡されても始められる', () => {
    for (const prev of [null, 1, 'x', {}, { seen: 'x' }, { seen: [1, null, 'zz', '__proto__'] }]) {
      const s = init(P, 0, { rounds: 5 }, prev);
      expect(s.questions).toHaveLength(5);
      expect(s.seen).toEqual([]);
    }
  });

  it('spread：半分までなら同じパターンが必ず離れる', () => {
    const [x, y, z] = ['視点の固定', '前提のすり替え', '時間・順序の錯覚'] as const;
    const qs = [x, x, x, y, z].map((pattern, i) => ({ ...QUIZ_QUESTIONS[0], id: `t${i}`, pattern }));
    for (let seed = 0; seed < 50; seed++) {
      setRandomSource(rng(seed));
      expect(noAdjacentPattern(spread(qs))).toBe(true);
    }
  });

  it('録画モードでは topic に番号を書いた問題が先頭から順に出る', () => {
    startRecordingMode('?rec=1&seed=1&topic=Y-16&topic=Y-02&topic=nothing', false);
    const s = init(P, 0, { rounds: 5 });
    expect(s.questions.map((q) => q.id).slice(0, 2)).toEqual(['Y-16', 'Y-02']);
    expect(s.questions).toHaveLength(5);
  });
});

describe('進行', () => {
  it('間 → 15 秒で時間切れ → 答え合わせ → 次の問題 → 結果', () => {
    let s = init(P, 0, { rounds: 5 });
    expect(s.phase).toBe('ready');
    s = tick(s);
    expect([s.phase, s.round, s.until - schedule(init(P, 0, {}))!.at]).toEqual(['answer', 1, 15_000]);
    s = tick(s);
    expect(s.phase).toBe('reveal');
    s = tick(s);
    expect([s.phase, s.round]).toEqual(['answer', 2]);
    for (let i = 0; i < 8; i++) s = tick(s);
    expect(isOver(s)).toBe(true);
    expect(schedule(s)).toBeNull();
    expect(ranking(s).every((r) => r.rank === 1 && r.correct === 0)).toBe(true);
  });

  it('全員が答えたらすぐ答え合わせ。答え直しはできない', () => {
    let s = start();
    s = answer(s, 'a', 0);
    expect(answer(s, 'a', 1)).toBe(s);
    for (const id of ['b', 'c', 'd']) s = answer(s, id, 1);
    expect(s.phase).toBe('reveal');
    expect(answersOf(s).a.choice).toBe(0);
  });

  it('答え合わせは全員が「次へ」を押したら進み、1 人だけでは進まない', () => {
    let s = tick(start());
    s = reduce(s, { type: 'next', round: 1 }, 'a', s.until - 1);
    expect(reduce(s, { type: 'next', round: 1 }, 'a', s.until - 1)).toBe(s);
    expect([s.phase, s.next]).toEqual(['reveal', ['a']]);
    for (const id of ['b', 'c', 'd']) s = reduce(s, { type: 'next', round: 1 }, id, s.until - 1);
    expect([s.phase, s.round, s.next]).toEqual(['answer', 2, []]);
  });

  it('不正な操作・遅れて届いた操作は状態を変えない', () => {
    const s = start();
    const bad: [unknown, string][] = [
      [{ type: 'advance' }, 'a'],
      [{ type: 'next', round: 1 }, 'a'],
      [{ type: 'answer', round: 1, choice: 3, ms: 1 }, 'a'],
      [{ type: 'answer', round: 1, choice: '0', ms: 1 }, 'a'],
      [{ type: 'answer', round: 2, choice: 0, ms: 1 }, 'a'],
      [{ type: 'answer', round: 1, choice: 0, ms: NaN }, 'a'],
      [{ type: 'answer', round: 1, choice: 0, ms: -1 }, 'a'],
      [{ type: 'answer', round: 1, choice: 0 }, 'a'],
      [{ type: 'answer', round: 1, choice: 0, ms: 1 }, 'zz'],
      [{ type: 'answer', round: 1, choice: 0, ms: 1 }, 'system'],
      [{ type: 'other', round: 1 }, 'a'],
    ];
    for (const [act, by] of bad) expect(reduce(s, act as QuizAction, by, 5000), JSON.stringify(act)).toBe(s);
    const r = tick(s);
    expect(reduce(r, { type: 'answer', round: 1, choice: 0, ms: 1 }, 'a', r.until - 1)).toBe(r);
  });

  it('申告した時間は、ホストから見た経過を超えない', () => {
    const s = start();
    const at = s.until - ANSWER_MS + 2000;
    expect(answersOf(reduce(s, { type: 'answer', round: 1, choice: 0, ms: 1e9 }, 'a', at)).a.ms).toBe(2000);
  });
});

describe('集計', () => {
  // a：全問正解、b：毎回ひっかかる、c：1 問だけひっかかる、d：時間切れと別の外れ
  const done = () => {
    let s = start();
    s = playRound(s, ['ok', 'trap', 'trap', null]);
    s = playRound(s, ['ok', 'trap', 'other', 'other']);
    for (let i = 0; i < 3; i++) s = playRound(s, ['ok', 'trap', 'ok', 'other'], [3000, 1000, 1000, 1000]);
    return s;
  };

  it('問題ごとに、正解・ひっかかった・時間切れの人を分ける', () => {
    expect(roundSummary(done(), 1)).toEqual({ correct: ['a'], trapped: ['b', 'c'], missed: ['d'] });
  });

  it('正解数の順。ひっかかった回数も数える', () => {
    const s = done();
    expect(isOver(s)).toBe(true);
    expect(ranking(s)).toEqual([
      { id: 'a', rank: 1, correct: 5, trapped: 0 },
      { id: 'c', rank: 2, correct: 3, trapped: 1 },
      { id: 'b', rank: 3, correct: 0, trapped: 5 },
      { id: 'd', rank: 3, correct: 0, trapped: 0 },
    ]);
  });

  it('同じ正解数なら、正解した問題に速く答えた人が上。時間も同じなら同順位', () => {
    let s = start(P.slice(0, 3));
    for (let i = 0; i < 5; i++) s = playRound(s, ['ok', 'ok', 'ok'], [3000, 1000, 1000]);
    expect(ranking(s).map((r) => [r.id, r.rank])).toEqual([['b', 1], ['c', 1], ['a', 3]]);
  });

  it('見どころ：いちばんの意地悪・素直で賞・ひとりだけ見やぶった', () => {
    expect(highlights(done())).toEqual({
      hardest: { round: 1, trapped: 2 },
      honest: { ids: ['b'], count: 5 },
      lone: { ids: ['a'], count: 2 },
    });
  });

  it('だれもひっかからなければ見どころは空。2 人のときは「ひとりだけ」を出さない', () => {
    let s = start(P.slice(0, 2));
    for (let i = 0; i < 5; i++) s = playRound(s, ['ok', 'other']);
    expect(highlights(s)).toEqual({ hardest: null, honest: null, lone: null });
  });
});

describe('部屋の中で', () => {
  const room = () => {
    let r = createRoom('ABCD', P[0], 'quiz');
    r = reduceRoom(r, { type: 'join', name: 'B' }, 'b', 0, GAMES);
    return reduceRoom(r, { type: 'startGame', online: ['a', 'b'] }, 'a', 0, GAMES);
  };
  const ids = (r: ReturnType<typeof room>) => (r.game!.state as QuizState).questions.map((q) => q.id);

  it('「もう一度」では直前と同じ問題を出さない。別のゲームの状態は渡らない', () => {
    let r = room();
    for (let t = schedule(r.game!.state as QuizState); t; t = schedule(r.game!.state as QuizState)) r = reduceRoom(r, { type: 'gameSystem', action: t.action }, 'a', t.at, GAMES);
    const now = 1e6 + START_GUARD_MS;
    const again = reduceRoom(r, { type: 'startGame', online: ['a', 'b'] }, 'a', now, GAMES);
    expect(ids(again).filter((id) => ids(r).includes(id))).toEqual([]);
    // 動いているゲームと選んでいるゲームが食い違う状態（他端末から届きうる）では、前回の状態を渡さない
    let got: unknown = 'none';
    const spy = { ...GAMES, rush: { ...GAMES.rush, init: (...a: Parameters<typeof GAMES.rush.init>) => ((got = a[3]), GAMES.rush.init(...a)) } };
    reduceRoom({ ...r, selectedGame: 'rush' }, { type: 'startGame', online: ['a', 'b'] }, 'a', now, spy);
    expect(got).toBeUndefined();
  });

  it('10 人・10 問を最後まで遊んでも、状態は通信の上限の 4 分の 1 に収まる', () => {
    const ten = Array.from({ length: 10 }, (_, i) => ({ id: `player-${'x'.repeat(28)}-${i}`, name: 'なまえ' }));
    let s = start(ten, 10);
    for (let i = 0; i < 10; i++) s = playRound(s, ten.map(() => 'trap' as const), ten.map(() => 12345));
    expect(isOver(s)).toBe(true);
    expect(new TextEncoder().encode(JSON.stringify(s)).length).toBeLessThan(MAX_STATE_BYTES / 4);
  });
});
