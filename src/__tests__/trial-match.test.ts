// おためし部屋の一致ゲーム（CPU と遊ぶ）と、開始前の表示のテスト。時計は SimClock、乱数はシード固定
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cpuKey, decideCpu, type CpuProfile } from '../games/cpu';
import { drawAnswer } from '../games/cpu/match';
import { CPU_TIERS, CPU_TUNING, validateCpuTuning, type CpuTuning } from '../games/cpu/tuning';
import { GATHER_MS, init, reduce, WRITE_MS, type MatchAction, type MatchState } from '../games/match/logic';
import { TOPICS } from '../games/match/topics';
import { rng, setRandomSource } from '../games/random';
import { GAMES } from '../games/registry';
import { TrialRoom, trialRank } from '../room/trialRoom';
import { SimClock } from './sim/network';

const ME = 'p_me';
const NO_SKILL = { reactionMedianMs: null, rushClearRate: null };
const cpu = (tier: CpuProfile['tier'] = 'normal'): CpuProfile => ({ id: 'cpu-1', tier });
const begin = () => init([{ id: ME, name: '人' }, { id: 'cpu-1', name: 'A' }], 0);

beforeEach(() => setRandomSource(rng(42)));
afterEach(() => setRandomSource(null));

describe('一致ゲームの CPU の判断', () => {
  it('まだ書いていないときだけ判断する。まとめる・こうげき！は押さない', () => {
    const s = begin();
    expect(cpuKey('match', s, cpu())).toBe('m1:write');
    const wrote = reduce(s, { type: 'write', round: 1, text: 'あ' }, 'cpu-1', 1);
    expect(cpuKey('match', wrote, cpu())).toBeNull();
    const gather = reduce(wrote, { type: 'write', round: 1, text: 'あ' }, ME, 2);
    expect(gather.phase).toBe('gather');
    expect(cpuKey('match', gather, cpu())).toBeNull();
    expect(cpuKey('match', s, { id: 'いない人', tier: 'fast' })).toBeNull();
    for (const bad of [null, undefined, 1, {}, { order: ['cpu-1'] }]) {
      expect(cpuKey('match', bad, cpu())).toBeNull();
      expect(decideCpu('match', bad, cpu(), NO_SKILL, 0)).toBeNull();
    }
    // 版の違うホストの知らないお題では、何もしない
    expect(decideCpu('match', { ...s, topics: [{ id: 'M-99', q: '？' }] }, cpu(), NO_SKILL, 0)).toBeNull();
  });

  it('どの強さでも、制限時間の内に、受け付けられる答えが届く', () => {
    const s = begin();
    for (const tier of CPU_TIERS) {
      for (let i = 0; i < 300; i++) {
        const plan = decideCpu('match', s, cpu(tier), NO_SKILL, 0)!;
        expect(plan.at).toBeLessThan(WRITE_MS);
        expect(reduce(s, plan.action as MatchAction, 'cpu-1', plan.at)).not.toBe(s);
      }
    }
  });

  it('答えはお題の分布の割合で引く（「その他」の分は主な答えに均等に足す）', () => {
    const N = 20_000;
    const t = TOPICS[0];
    const got = Array.from({ length: N }, () => drawAnswer(t));
    for (const a of t.answers) {
      const want = (a.pct + t.other / t.answers.length) / 100;
      expect(Math.abs(got.filter((x) => x === a.label).length / N - want)).toBeLessThan(0.02);
    }
  });

  it('調整値の妥当性：締め切り間際・逆順の時間を見つける', () => {
    expect(validateCpuTuning(CPU_TUNING)).toEqual([]);
    const t = structuredClone(CPU_TUNING) as CpuTuning;
    t.match.answerMs.slow = [5000, WRITE_MS];
    t.match.answerMs.fast = [6000, 3000];
    expect(validateCpuTuning(t)).toHaveLength(2);
  });
});

describe('おためし部屋の一致ゲームの通し', () => {
  const open = () => {
    const clock = new SimClock();
    const room = new TrialRoom({ gameId: 'match', me: ME, name: '', clock });
    room.start();
    room.dispatch({ type: 'startGame', online: [] });
    return { clock, room, match: () => room.getSnapshot().state.game!.state as MatchState };
  };

  it('CPU が書き終えた後に人間が書くと、そろえる局面へ進み、人間のこうげき！で攻撃する', () => {
    const { clock, room, match } = open();
    clock.advance(14_000);
    expect(Object.keys(match().answers)).toHaveLength(3);
    room.dispatch({ type: 'game', action: { type: 'write', round: 1, text: 'てすと' } });
    expect(match().phase).toBe('gather');
    clock.advance(GATHER_MS);
    room.dispatch({ type: 'game', action: { type: 'attack', round: 1 } });
    expect(match()).toMatchObject({ phase: 'hit', log: [{ counted: 4 }] });
    room.dispose();
  });

  it('人間が何もしなくても最後まで進み、順位は出ない。「もう一度」でもロビー経由でも別のお題が出る', () => {
    const { clock, room, match } = open();
    const ids: string[] = [];
    for (let g = 0; g < 4; g++) {
      clock.advance(400_000);
      expect(match().phase).toBe('over');
      expect(trialRank(room.getSnapshot().state, ME)).toBeNull();
      ids.push(...match().log.map((r) => r.topic.id));
      if (g % 2 === 0) room.restart();
      else {
        room.switchGame('match');
        room.dispatch({ type: 'startGame', online: [] });
      }
    }
    expect(new Set(ids).size).toBe(ids.length);
    room.dispose();
  });
});

it('開始前の手がかり：最大の問題数と 1 問の秒数を出す', () => {
  expect(GAMES.match.pace!({})).toBe('最大6問・1問30秒');
});
