// ブラフゲーム：問題データの決まり・嘘の判定・出題の選び方・進行・得点・ふせる
import { afterEach, describe, expect, it } from 'vitest';
import {
  bestLies,
  init,
  isMine,
  isOver,
  MIN_OPTIONS,
  pickQuestions,
  playerRound,
  ranking,
  reduce,
  roundOf,
  cumulativeScores,
  schedule,
  VOTE_MS,
  WRITE_MS,
  type BluffAction,
  type BluffState,
} from '../games/bluff/logic';
import { BLANK, BLUFF_QUESTIONS, LIE_MAX, playableQuestions } from '../games/bluff/questions';
import { cleanLie, hasNgWord, keyOf, lieLength, lieProblem } from '../games/bluff/text';
import { rng, setRandomSource } from '../games/random';
import { GAMES } from '../games/registry';
import { createRoom, reduceRoom, START_GUARD_MS } from '../room/logic';
import { MAX_STATE_BYTES } from '../room/protocol';

const P = ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id.toUpperCase() }));
const byId = (id: string) => BLUFF_QUESTIONS.find((q) => q.id === id)!;

afterEach(() => setRandomSource(null));

const tick = (s: BluffState): BluffState => {
  const t = schedule(s)!;
  return reduce(s, t.action, 'system', t.at);
};
const finish = (s: BluffState): BluffState => (isOver(s) ? s : finish(tick(s)));
const start = (players = P, rounds = 3) => tick(init(players, 0, { rounds }));
const act = (s: BluffState, by: string, a: BluffAction) => reduce(s, a, by, s.until - 1);
const lie = (s: BluffState, by: string, text: string) => act(s, by, { type: 'lie', round: s.round, text });
const auto = (s: BluffState, by: string) => act(s, by, { type: 'auto', round: s.round });
// 誰の嘘か（id）か 'truth' を指定して投票する
const indexOf = (s: BluffState, target: string) => roundOf(s).options.findIndex((o) => (target === 'truth' ? o.truth : o.by.includes(target)));
const vote = (s: BluffState, by: string, target: string) => act(s, by, { type: 'vote', round: s.round, option: indexOf(s, target) });
const hide = (s: BluffState, by: string, target: string) => act(s, by, { type: 'hide', round: s.round, option: indexOf(s, target) });
const written = (players = P) => players.reduce((s, p) => lie(s, p.id, `うそ${p.id}`), start(players));

describe('問題データ', () => {
  it('承認された 30 問がそろい、番号が重ならない', () => {
    expect(playableQuestions()).toHaveLength(30);
    expect(new Set(BLUFF_QUESTIONS.map((q) => q.id)).size).toBe(BLUFF_QUESTIONS.length);
  });

  for (const q of BLUFF_QUESTIONS) {
    it(`${q.id}：空欄が 1 つ、答えと用意した嘘の長さ・重なりが決まりどおり`, () => {
      expect(q.q.split(BLANK)).toHaveLength(2);
      expect(q.note).not.toBe('');
      expect(q.url).toMatch(/^https:\/\//);
      expect(q.approved === null || /^\d{4}-\d{2}-\d{2}$/.test(q.approved)).toBe(true);
      // 答えだけ書式が違って目立たないよう、人の嘘と同じ整形・同じ長さに収まること
      expect(cleanLie(q.answer)).toBe(q.answer);
      expect(lieLength(q.answer)).toBeLessThanOrEqual(LIE_MAX);
      expect(lieProblem(q.answer, q)).toBe('truth');
      for (const d of q.decoys) {
        expect(cleanLie(d)).toBe(d);
        expect(lieProblem(d, q), d).toBeNull();
      }
      expect(new Set(q.decoys.map(keyOf)).size).toBe(3);
    });
  }

  it('確認待ち（approved: null）の問題はゲームに出ない', () => {
    expect(playableQuestions([{ ...BLUFF_QUESTIONS[0], approved: null }])).toEqual([]);
  });
});

describe('嘘の判定', () => {
  const q = byId('BF-01'); // アライグマ

  it('全角・半角、かぎかっこ、句点、見えない文字をそろえる', () => {
    expect(cleanLie(' 「ｺｱﾗ」。 ')).toBe('コアラ');
    expect(cleanLie('１２３\nＡＢ')).toBe('123 AB');
    expect(cleanLie('コ​ア‮ラ')).toBe('コアラ');
    expect(cleanLie('ア\u0301\u0302ラ')).toBe('アラ');
    // かっこは全体が 1 組のときだけ外す
    expect(['コアラ（オス）', '「友だち」の家', '「愛」と「平和」'].map(cleanLie)).toEqual(['コアラ(オス)', '「友だち」の家', '「愛」と「平和」']);
    for (const blank of ['', '  ', 'ㅤㅤ', '⠀', '「」']) expect(lieProblem(cleanLie(blank), q)).toBe('empty');
    for (const bad of [null, undefined, 1, {}, ['a'], 'あ'.repeat(101)]) expect(cleanLie(bad)).toBe('');
  });

  it('12 文字まで（絵文字も 1 文字と数える）', () => {
    expect(lieProblem('あ'.repeat(12), q)).toBeNull();
    expect(lieProblem('あ'.repeat(13), q)).toBe('long');
    expect(lieProblem(`${'あ'.repeat(11)}🐶`, q)).toBeNull();
  });

  it('本当の答えは、かな・カナ・言いかえ・前後に言葉を足したものも受け付けない', () => {
    for (const t of ['アライグマ', 'あらいぐま', 'ア ラ イ・グマ', '野生のアライグマ', '洗熊']) expect(lieProblem(cleanLie(t), q), t).toBe('truth');
    // 短い答え（目）は、関係ない言葉まで弾かない
    expect(lieProblem('目', byId('BF-25'))).toBe('truth');
    expect(lieProblem('毛並み', byId('BF-25'))).toBeNull();
    expect(lieProblem('サングラスの色', byId('BF-25'))).toBeNull();
    expect([lieProblem('アクマ', byId('BF-13')), lieProblem('子ぐま', byId('BF-13'))]).toEqual([null, 'truth']);
  });

  it('絵文字だけ・URL は受け付けない', () => {
    for (const t of ['🐶🐶', '!!!', 'https://a.b', 'www.a', 'abc.com']) expect(lieProblem(cleanLie(t), q), t).toBe('format');
  });

  it('はっきりした言葉だけを止め、たまたま含むふつうの言葉は通す', () => {
    for (const t of ['ちんこ', 'チ・ン・コ', 'ﾁﾝｺ', 'きちがい', 'ガイジ', 'ちびっこのちんこ']) expect(hasNgWord(t), t).toBe(true);
    for (const t of ['パチンコ', 'ちびっこ', '目くらまし', 'めくらまし', 'フェラーリ', '聞きちがい', 'ききちがい', '害獣', 'がいじゅう', '苦ーい', 'かたわら', 'おなら', 'うんこ']) expect(hasNgWord(t), t).toBe(false);
  });
});

describe('出題の選び方', () => {
  it('近い題材は 1 回に 1 問まで。「もう一度」を続けても、4 回（20 問）までは同じ問題が出ない（どのシードでも）', () => {
    for (let seed = 0; seed < 200; seed++) {
      setRandomSource(rng(seed));
      let s: BluffState | undefined;
      for (let game = 0; game < 4; game++) {
        s = finish(init(P, 0, { rounds: 5 }, s));
        const tags = s.questions.flatMap((q) => q.tags ?? []);
        expect(new Set(tags).size).toBe(tags.length);
        expect(new Set(s.questions).size).toBe(5);
        expect(new Set(s.seen).size).toBe((game + 1) * 5);
      }
    }
  });

  it('全部出したあとも始められ、古い問題から使う', () => {
    setRandomSource(rng(1));
    const seen = playableQuestions().map((q) => q.id);
    const qs = pickQuestions(7, seen);
    expect(qs).toHaveLength(7);
    expect(qs.map((q) => q.id)).toContain(seen[0]);
  });

  it('どの問題も出る。壊れた前回の状態でも始められる', () => {
    setRandomSource(rng(1));
    expect(new Set(Array.from({ length: 200 }, () => pickQuestions(5).map((q) => q.id)).flat()).size).toBe(30);
    for (const prev of [null, 1, 'x', {}, { seen: 'x' }, { seen: [1, null, 'zz', '__proto__'] }]) {
      const s = init(P, 0, { rounds: 5 }, prev);
      expect([s.questions.length, s.seen]).toEqual([5, []]);
    }
  });
});

describe('進行', () => {
  it('間 → 書く 45 秒 → 選ぶ 20 秒 → 答え合わせ → 次の問題 → 結果', () => {
    let s = start();
    expect([s.phase, s.round]).toEqual(['write', 1]);
    const t0 = s.until;
    s = tick(s);
    expect([s.phase, s.until - t0]).toEqual(['vote', VOTE_MS]);
    s = tick(s);
    expect(s.phase).toBe('reveal');
    const t1 = s.until;
    s = tick(s);
    expect([s.phase, s.round, s.until - t1]).toEqual(['write', 2, WRITE_MS]);
    s = finish(s);
    expect([isOver(s), schedule(s), s.log.length]).toEqual([true, null, 3]);
    // だれも何もしなかったゲームでも集計できる
    expect(ranking(s).every((r) => r.rank === 1 && r.points === 0)).toBe(true);
    expect(bestLies(s)).toEqual([]);
  });

  it('全員が書いたら待たずに投票へ、全員が選んだら答え合わせへ、全員が「次へ」で次の問題へ', () => {
    let s = written();
    expect(s.phase).toBe('vote');
    expect(s.lies).toEqual({});
    for (const p of P) s = vote(s, p.id, 'truth');
    expect(s.phase).toBe('reveal');
    for (const p of P) s = act(s, p.id, { type: 'next', round: 1 });
    expect([s.phase, s.round, s.next]).toEqual(['write', 2, []]);
  });

  it('答えは 5 つ以上並び、本当の答えは 1 つだけ。足りない分は用意した嘘で埋め', () => {
    for (let seed = 0; seed < 50; seed++) {
      setRandomSource(rng(seed));
      const three = P.slice(0, 3);
      const options = roundOf(written(three)).options;
      expect(options).toHaveLength(MIN_OPTIONS);
      expect(options.filter((o) => o.truth)).toHaveLength(1);
      // 自分の嘘のほかに、選べる答えが 4 つある
      expect(options.filter((o) => !isMine(o, 'a'))).toHaveLength(4);
    }
    expect(roundOf(written()).options).toHaveLength(5);
  });

  it('同じ嘘（かな違いも）は 1 つにまとまり、書いた全員の嘘になる', () => {
    let s = start();
    s = lie(s, 'a', 'コアラ');
    s = lie(s, 'b', 'こあら');
    s = lie(s, 'c', 'パンダ');
    s = tick(s);
    const koala = roundOf(s).options.filter((o) => keyOf(o.text) === 'こあら');
    expect(koala).toMatchObject([{ text: 'コアラ', by: ['a', 'b'] }]);
    // b も自分の嘘には投票できない
    expect(vote(s, 'b', 'a')).toBe(s);
  });

  it('全員がおまかせでも進む（8 人でも本当の答えを選べる）', () => {
    const eight = Array.from({ length: 8 }, (_, i) => ({ id: `p${i}`, name: `${i}` }));
    let s = start(eight);
    for (const p of eight) s = auto(s, p.id);
    expect(s.phase).toBe('vote');
    for (const p of eight) s = vote(s, p.id, 'truth');
    expect(s.phase).toBe('reveal');
  });

  it('不正な操作・遅れて届いた操作・2 回目の操作は状態を変えない', () => {
    const w = start();
    const wrote = lie(w, 'a', 'コアラ');
    const v = written();
    const voted = vote(v, 'a', 'b');
    const bad: [BluffState, string, unknown][] = [
      [w, 'a', { type: 'advance' }],
      [w, 'zz', { type: 'lie', round: 1, text: 'コアラ' }],
      [w, 'a', { type: 'lie', round: 2, text: 'コアラ' }],
      [w, 'a', { type: 'lie', round: 1, text: w.questions[0].answer }],
      [w, 'a', { type: 'lie', round: 1, text: 'あ'.repeat(13) }],
      [w, 'a', { type: 'lie', round: 1, text: 'ちんこ' }],
      [w, 'a', { type: 'lie', round: 1, text: { toString: 'x' } }],
      [w, 'a', { type: 'lie', round: 1 }],
      [w, 'a', { type: 'vote', round: 1, option: 0 }],
      [w, 'a', { type: 'hide', round: 1, option: 0 }],
      [w, 'a', { type: 'next', round: 1 }],
      [w, 'a', { type: 'other', round: 1 }],
      [wrote, 'a', { type: 'lie', round: 1, text: 'パンダ' }],
      [wrote, 'a', { type: 'auto', round: 1 }],
      [v, 'a', { type: 'vote', round: 1, option: indexOf(v, 'a') }],
      ...[-1, 5, 0.5, NaN, '0', 'length', null].map((option): [BluffState, string, unknown] => [v, 'a', { type: 'vote', round: 1, option }]),
      ...[-1, 5, 0.5, '0', '__proto__'].map((option): [BluffState, string, unknown] => [v, 'a', { type: 'hide', round: 1, option }]),
      [v, 'zz', { type: 'hide', round: 1, option: 0 }],
      [voted, 'a', { type: 'vote', round: 1, option: indexOf(voted, 'c') }],
    ];
    for (const [s, by, a] of bad) expect(reduce(s, a as BluffAction, by, s.until - 1), JSON.stringify(a)).toBe(s);
  });
});

describe('得点', () => {
  it('見ぬいたら 2 点、騙した 1 人につき 1 点。騙されても減らない', () => {
    let s = written();
    s = vote(s, 'a', 'truth');
    s = vote(s, 'b', 'a');
    s = vote(s, 'c', 'a');
    s = vote(s, 'd', 'b');
    const r = roundOf(s);
    expect(playerRound(s, r, 'a')).toEqual({ spotted: true, fooled: 2, points: 4 });
    expect(playerRound(s, r, 'b')).toEqual({ spotted: false, fooled: 1, points: 1 });
    expect(playerRound(s, r, 'c').points).toBe(0);
    expect(ranking(s).map((x) => [x.id, x.rank, x.points])).toEqual([['a', 1, 4], ['b', 2, 1], ['c', 3, 0], ['d', 3, 0]]);
    expect(bestLies(s)).toEqual([{ round: 1, option: indexOf(s, 'a'), text: 'うそa', by: ['a'], count: 2 }]);
    // グラフ用：内訳は playerRound と一致し、得点の多い順
    expect(cumulativeScores(s, 1).map((x) => [x.id, x.spottedPts, x.foolPts, x.points, x.gain])).toEqual([
      ['a', 2, 2, 4, 4],
      ['b', 0, 1, 1, 1],
      ['c', 0, 0, 0, 0],
      ['d', 0, 0, 0, 0],
    ]);
    // 全問の合計は最終結果（ranking）と一致する
    expect(cumulativeScores(s).map((x) => [x.id, x.points])).toEqual(ranking(s).map((x) => [x.id, x.points]));
  });

  it('同じ嘘を書いた 2 人は両方に入る。おまかせの嘘では入らない', () => {
    let s = start();
    s = lie(s, 'a', 'コアラ');
    s = lie(s, 'b', 'コアラ');
    s = auto(s, 'c');
    s = lie(s, 'd', 'パンダ');
    const i = roundOf(s).options.findIndex((o) => o.auto.includes('c'));
    s = vote(s, 'd', 'a');
    s = act(s, 'a', { type: 'vote', round: 1, option: i });
    expect(['a', 'b', 'c', 'd'].map((id) => playerRound(s, roundOf(s), id).points)).toEqual([1, 1, 0, 0]);
    expect(act(s, 'c', { type: 'vote', round: 1, option: i })).toBe(s);
  });
});

describe('ふせる', () => {
  it('ふせた嘘は文字ごと消え、得点にも「今日いちばんの嘘」にもならない。書いた人の名前は残る', () => {
    let s = written();
    s = vote(s, 'b', 'a');
    s = hide(s, 'c', 'a');
    expect(JSON.stringify(s)).not.toContain('うそa');
    expect(roundOf(s).options[indexOf(s, 'a')]).toMatchObject({ hidden: true, text: '', by: ['a'] });
    s = vote(s, 'd', 'a');
    expect(playerRound(s, roundOf(s), 'a').points).toBe(0);
    expect(bestLies(s)).toEqual([]);
    expect(hide(s, 'd', 'a')).toBe(s);
  });

  it('本当の答えもふせられるが（ばれないように）、選べて、答え合わせで戻る', () => {
    let s = hide(written(), 'a', 'truth');
    const answer = s.questions[0].answer;
    expect(roundOf(s).options[indexOf(s, 'truth')]).toMatchObject({ hidden: true, text: answer });
    s = vote(s, 'b', 'truth');
    s = tick(s);
    expect(roundOf(s).options[indexOf(s, 'truth')].hidden).toBe(false);
    expect(playerRound(s, roundOf(s), 'b').points).toBe(2);
    expect(hide(s, 'a', 'truth')).toBe(s);
    // 答え合わせのあとでも、嘘はふせられる
    expect(roundOf(hide(s, 'a', 'b')).options[indexOf(s, 'b')].hidden).toBe(true);
  });
});

describe('部屋の中で', () => {
  const room = (n: number) => {
    let r = createRoom('ABCD', P[0], 'bluff');
    const ids = Array.from({ length: n }, (_, i) => (i === 0 ? 'a' : `p${i}`));
    for (const id of ids.slice(1)) r = reduceRoom(r, { type: 'join', name: id }, id, 0, GAMES);
    return reduceRoom(r, { type: 'startGame', online: ids }, 'a', 0, GAMES);
  };

  it('2 人では始まらない。3〜8 人で始まり、9 人では始まらない', () => {
    expect([1, 2, 3, 4, 8, 9].map((n) => room(n).game !== null)).toEqual([false, false, true, true, true, false]);
  });

  it('「もう一度」では直前と同じ問題を出さない', () => {
    const r = room(4);
    const over = { ...r, game: { ...r.game!, state: finish(r.game!.state as BluffState) } };
    const again = reduceRoom(over, { type: 'startGame', online: r.players.map((p) => p.id) }, 'a', START_GUARD_MS, GAMES);
    const ids = (x: typeof r) => (x.game!.state as BluffState).questions.map((q) => q.id);
    expect(ids(again).filter((id) => ids(r).includes(id))).toEqual([]);
  });

  it('8 人・7 問を最後まで遊んでも、状態は通信の上限の 4 分の 1 に収まる', () => {
    const eight = Array.from({ length: 8 }, (_, i) => ({ id: `player-${'x'.repeat(28)}-${i}`, name: 'なまえ' }));
    let s = start(eight, 7);
    let most = 0;
    while (!isOver(s)) {
      for (const [i, p] of eight.entries()) if (s.phase === 'write') s = lie(s, p.id, `${'漢'.repeat(11)}${i}`);
      for (const p of eight) if (s.phase === 'vote') s = vote(s, p.id, 'truth');
      s = tick(s);
      most = Math.max(most, new TextEncoder().encode(JSON.stringify(s)).length);
    }
    expect(most).toBeLessThan(MAX_STATE_BYTES / 4);
  });
});
