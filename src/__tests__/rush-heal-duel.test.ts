import { describe, expect, it } from 'vitest';
import { decideCpu } from '../games/cpu';
import { CPU_TUNING } from '../games/cpu/tuning';
import { setRandomSource } from '../games/random';
import { rng } from '../games/micro/core';
import * as rush from '../games/rush/logic';

const ids = ['a', 'b', 'c'];
const P = ids.map((id) => ({ id, name: id }));
const win = (score: number) => ({ score, success: true });
const lose = { score: 0, success: false };

// 指定ステージ・種類のステージを作り、結果を出して finishStage まで進める
const play = (
  base: Partial<rush.RushState>,
  results: Record<string, { score: number; success: boolean }>,
): rush.RushState => {
  let s: rush.RushState = { ...rush.init(P, 0, { lives: 4 }), ...base };
  for (const [id, r] of Object.entries(results)) s = rush.reduce(s, { type: 'submit', result: r }, id, 0);
  return rush.reduce(s, { type: 'timeout', stage: s.stage }, 'system', 10);
};

describe('ステージの種類', () => {
  it('5 の倍数は回復、4, 9, 14 … は勝負。生き残り 1 人では勝負にならない', () => {
    expect([1, 2, 3, 4, 5, 9, 10, 14, 15].map((n) => rush.stageKind(n, 3))).toEqual([
      'normal', 'normal', 'normal', 'duel', 'heal', 'duel', 'heal', 'duel', 'heal',
    ]);
    expect(rush.stageKind(4, 1)).toBe('normal');
    // ひとりでも回復は働く
    expect(rush.stageKind(5, 1)).toBe('heal');
  });

  it('次のステージの種類は、そのときの生き残り人数で決まる', () => {
    const s = play({ stage: 3, kind: 'normal', lives: { a: 4, b: 1, c: 4 } }, { a: win(1), b: lose, c: win(1) });
    expect(rush.alive(s)).toEqual(['a', 'c']);
    expect(rush.reduce(s, { type: 'next' }, 'system', 20).kind).toBe('duel');
    const solo = play({ stage: 3, kind: 'normal', lives: { a: 4, b: 1, c: 1 } }, { a: win(1), b: lose, c: lose });
    expect(rush.reduce(solo, { type: 'next' }, 'system', 20).kind).toBe('normal');
  });
});

describe('❤️ 回復ステージ', () => {
  it('クリアでライフ +1。上限は最初のライフ', () => {
    const s = play({ stage: 5, kind: 'heal', lives: { a: 2, b: 4, c: 3 } }, { a: win(1), b: win(1), c: lose });
    expect(s.lives).toEqual({ a: 3, b: 4, c: 2 });
    expect(s.lastHealed).toEqual(['a']);
  });

  it('脱落した人は戻らない', () => {
    const s = play({ stage: 5, kind: 'heal', lives: { a: 0, b: 2, c: 2 } }, { a: win(1), b: win(1), c: win(1) });
    expect(s.lives.a).toBe(0);
    expect(rush.alive(s)).not.toContain('a');
  });
});

describe('⚔️ 勝負ステージ', () => {
  const duel = { stage: 4, kind: 'duel' as const };

  it('クリアした人の 1 位以外はライフ -1', () => {
    const s = play(duel, { a: win(10), b: win(5), c: win(7) });
    expect(s.lives).toEqual({ a: 4, b: 3, c: 3 });
    expect(s.lastWinners).toEqual(['a']);
    expect(s.lastHit).toEqual(['b', 'c']);
  });

  it('同点 1 位は全員無傷', () => {
    const s = play(duel, { a: win(10), b: win(10), c: win(3) });
    expect(s.lastWinners).toEqual(['a', 'b']);
    expect(s.lives).toEqual({ a: 4, b: 4, c: 3 });
  });

  it('ミスした人は -1 だけ（攻撃と合わせて 2 減らない）', () => {
    const s = play(duel, { a: win(10), b: lose, c: win(2) });
    expect(s.lives).toEqual({ a: 4, b: 3, c: 3 });
    expect(s.lastHit).toEqual(['c']);
  });

  it('スコアが高くてもミスした人は 1 位になれない', () => {
    const s = play(duel, { a: { score: 99, success: false }, b: win(1), c: win(1) });
    expect(s.lastWinners).toEqual(['b', 'c']);
    expect(s.lives).toEqual({ a: 3, b: 4, c: 4 });
  });

  it('誰もクリアしなければふだんのステージと同じ', () => {
    const s = play(duel, { a: lose, b: lose, c: lose });
    expect(s.lives).toEqual({ a: 3, b: 3, c: 3 });
    expect(s.lastWinners).toEqual([]);
    expect(s.lastHit).toEqual([]);
  });
});

describe('CPU の勝負ステージのスコア', () => {
  it('dodge は人間のよけきりと同じ値（制限時間）で、CPU だけが 1 位にならない', () => {
    setRandomSource(rng(3));
    const s = { ...rush.init(P, 0), stage: 4, kind: 'duel' as const };
    const round = { ...s.round, microId: 'dodge' };
    const cpu = { id: 'a', name: 'a', tier: 'fast' as const };
    let ok = 0;
    for (let i = 0; i < 200; i++) {
      const plan = decideCpu('rush', { ...s, round }, cpu, { reactionMedianMs: null, rushClearRate: null }, 0);
      const r = (plan!.action as { result: { score: number; success: boolean } }).result;
      if (r.success) {
        ok++;
        expect(r.score).toBe(round.duration);
      }
    }
    expect(ok).toBeGreaterThan(0);
    expect(CPU_TUNING.rush.score.byMicro.dodge).toBeDefined();
  });
});
