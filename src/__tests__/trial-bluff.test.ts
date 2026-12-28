// おためし部屋のブラフゲーム（CPU と遊ぶ）のテスト（設計 docs/dev/02-architecture.md §15.14）。
// 時計は SimClock、乱数はシード固定。実時間は使わない
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { init, isMine, questionOf, reduce, roundOf, VOTE_MS, WRITE_MS, type BluffAction, type BluffState } from '../games/bluff/logic';
import { playableQuestions } from '../games/bluff/questions';
import { cpuKey, decideCpu, type CpuProfile } from '../games/cpu';
import { CPU_TIERS, CPU_TUNING, validateCpuTuning, type CpuTuning } from '../games/cpu/tuning';
import { rng, setRandomSource } from '../games/random';
import { TrialRoom, trialRank } from '../room/trialRoom';
import { SimClock } from './sim/network';

const ME = 'p_me';
const NO_SKILL = { reactionMedianMs: null, rushClearRate: null };
const CPUS: CpuProfile[] = CPU_TIERS.map((tier, i) => ({ id: `cpu-${i + 1}`, tier }));
const [FAST] = CPUS;
const decide = (s: unknown, cpu: CpuProfile, now = 0) => decideCpu('bluff', s, cpu, NO_SKILL, now);

beforeEach(() => setRandomSource(rng(42)));
afterEach(() => setRandomSource(null));

// 1 問目を書き始めた瞬間の状態
const writing = (): BluffState => {
  const s = init([{ id: ME, name: '人' }, ...CPUS.map((c) => ({ id: c.id, name: c.id }))], 0);
  return reduce(s, { type: 'advance' }, 'system', s.until);
};
// 全員が書き終えて、答えが並んだ瞬間の状態
const voting = (): BluffState => {
  let s = reduce(writing(), { type: 'lie', round: 1, text: 'ゆでたまご' }, ME, 5000);
  for (const c of CPUS) s = reduce(s, decide(s, c)!.action as BluffAction, c.id, 6000);
  return s;
};

describe('ブラフゲームの CPU の判断', () => {
  it('局面の名前：書く・選ぶ・次へ のうち、まだ済ませていないものだけ', () => {
    expect(cpuKey('bluff', init([{ id: FAST.id, name: 'A' }], 0), FAST)).toBeNull();
    const w = writing();
    expect(cpuKey('bluff', w, FAST)).toBe('b1:write');
    expect(cpuKey('bluff', reduce(w, { type: 'auto', round: 1 }, FAST.id, 1), FAST)).toBeNull();
    const v = voting();
    expect(v.phase).toBe('vote');
    expect(cpuKey('bluff', v, FAST)).toBe('b1:vote');
    expect(cpuKey('bluff', reduce(v, decide(v, FAST)!.action as BluffAction, FAST.id, 1), FAST)).toBeNull();
    const r = reduce(v, { type: 'advance' }, 'system', v.until);
    expect(cpuKey('bluff', r, FAST)).toBe('b1:next');
    expect(cpuKey('bluff', reduce(r, { type: 'next', round: 1 }, FAST.id, 1), FAST)).toBeNull();
    expect(cpuKey('bluff', w, { id: 'いない人', tier: 'fast' })).toBeNull();
  });

  it('壊れた状態では何もしない（例外を投げない）', () => {
    for (const bad of [null, undefined, 1, {}, { order: [FAST.id] }, { ...writing(), lies: null }, { ...writing(), questions: [] }]) {
      expect(decide(bad, FAST)).toBeNull();
    }
  });

  it('嘘：どの問題でも、3 人が用意した嘘を 1 つずつ、重ならずに時間内に出し、受け付けられる', () => {
    for (const q of playableQuestions()) {
      const s = { ...writing(), questions: [q] };
      const texts = CPUS.map((c) => {
        const plan = decide(s, c)!;
        expect(plan.at).toBeLessThan(WRITE_MS);
        const after = reduce(s, plan.action as BluffAction, c.id, plan.at);
        expect(after, `${q.id} ${c.tier}`).not.toBe(s);
        expect(after.lies[c.id].auto).toBe(false);
        return after.lies[c.id].text;
      });
      expect([...texts].sort()).toEqual([...q.decoys].sort());
    }
  });

  it('投票：自分の嘘は選ばず、本当の答えを選ぶ割合は調整値どおり。人間の嘘だけを選びやすくしない', () => {
    const s = voting();
    const { options } = roundOf(s);
    expect(options).toHaveLength(5);
    const N = 4000;
    for (const c of CPUS) {
      const hits = options.map(() => 0);
      for (let i = 0; i < N; i++) {
        const plan = decide(s, c)!;
        expect(plan.at).toBeLessThan(VOTE_MS);
        const a = plan.action as Extract<BluffAction, { type: 'vote' }>;
        expect(reduce(s, a, c.id, plan.at)).not.toBe(s);
        hits[a.option]++;
      }
      const rate = CPU_TUNING.bluff.truthRate[c.tier];
      options.forEach((o, i) => {
        const want = isMine(o, c.id) ? 0 : o.truth ? rate : (1 - rate) / 3;
        expect(Math.abs(hits[i] / N - want), `${c.tier} ${o.text}`).toBeLessThan(0.04);
      });
    }
  });

  it('投票：ふせられた嘘は選ばない。選べる嘘がなければ本当の答えを選ぶ', () => {
    let s = voting();
    roundOf(s).options.forEach((o, i) => {
      if (!o.truth) s = reduce(s, { type: 'hide', round: 1, option: i }, ME, 1);
    });
    const truth = roundOf(s).options.findIndex((o) => o.truth);
    for (let i = 0; i < 50; i++) expect(decide(s, FAST)!.action).toEqual({ type: 'vote', round: 1, option: truth });
  });

  it('調整値の妥当性：確率・締め切り間際の時間・「次へ」の時間の違反を見つける', () => {
    expect(validateCpuTuning(CPU_TUNING)).toEqual([]);
    const t = structuredClone(CPU_TUNING) as CpuTuning;
    t.bluff.truthRate.fast = 1.2;
    t.bluff.writeMs.slow = [5000, WRITE_MS];
    t.bluff.voteMs.slow = [5000, VOTE_MS];
    t.bluff.nextMs = -1;
    expect(validateCpuTuning(t)).toHaveLength(4);
  });
});

describe('おためし部屋のブラフゲームの通し', () => {
  const open = () => {
    const clock = new SimClock();
    const room = new TrialRoom({ gameId: 'bluff', me: ME, name: '', clock });
    room.start();
    room.dispatch({ type: 'startGame', online: [] });
    return { clock, room, bluff: () => room.getSnapshot().state.game!.state as BluffState, send: (action: BluffAction) => room.dispatch({ type: 'game', action }) };
  };

  it('CPU 3 人と 1 問を遊べる：人間が書く・選ぶ・「次へ」を押すと、時間切れを待たずに進む', () => {
    const { clock, room, bluff, send } = open();
    clock.advance(4_000);
    expect(bluff().phase).toBe('write');
    clock.advance(14_000);
    expect(Object.keys(bluff().lies).sort()).toEqual([...room.cpuIds].sort());
    send({ type: 'lie', round: 1, text: 'ゆでたまご' });
    expect(bluff().phase).toBe('vote');
    // 本当の答え＋人間の嘘＋CPU の嘘 3 つ。CPU の嘘には書いた CPU の名前が付く
    const { options } = roundOf(bluff());
    expect(options).toHaveLength(5);
    expect(options.flatMap((o) => o.by).sort()).toEqual([ME, ...room.cpuIds].sort());
    clock.advance(11_000);
    expect(bluff().phase).toBe('vote');
    send({ type: 'vote', round: 1, option: options.findIndex((o) => o.text === questionOf(bluff()).answer) });
    expect(bluff().phase).toBe('reveal');
    expect(Object.keys(roundOf(bluff()).votes)).toHaveLength(4);
    clock.advance(CPU_TUNING.bluff.nextMs);
    expect(bluff()).toMatchObject({ phase: 'reveal', round: 1 });
    send({ type: 'next', round: 1 });
    expect(bluff()).toMatchObject({ phase: 'write', round: 2 });
    room.dispose();
  });

  it('「おまかせ」を先に押しても止まらず、選べる答えが残る', () => {
    const { clock, room, bluff, send } = open();
    clock.advance(4_000);
    send({ type: 'auto', round: 1 });
    clock.advance(14_000);
    expect(bluff().phase).not.toBe('write');
    expect(roundOf(bluff()).options.filter((o) => !isMine(o, ME))).toHaveLength(3);
    room.dispose();
  });

  it('人間が何もしなくても最後まで進み、順位が出る。「もう一度」では別の問題が出る', () => {
    const { clock, room, bluff } = open();
    clock.advance(1_000);
    expect(trialRank(room.getSnapshot().state, ME)).toBeNull();
    clock.advance(600_000);
    expect(bluff().phase).toBe('over');
    expect(bluff().log).toHaveLength(5);
    // 人間は 0 点なので最下位
    expect(trialRank(room.getSnapshot().state, ME)).toBe(4);
    const first = bluff().questions.map((q) => q.id);
    room.restart();
    expect(bluff().questions.filter((q) => first.includes(q.id))).toEqual([]);
    room.dispose();
  });
});
