import { describe, expect, it } from 'vitest';
import { GAME_LIST } from '../games/registry';
import { groupByTime } from '../games/timeBand';
import type { GameDef } from '../games/types';

const game = (id: string, minutes: string, minPlayers = 1): GameDef => ({ ...GAME_LIST[0], id, minutes, minPlayers });
const summary = (games: readonly GameDef[]) => groupByTime(games).map((b) => [b.key, b.games.map((g) => g.id)]);

describe('ゲーム一覧を時間ごとに分ける（groupByTime）', () => {
  it('今のゲームが、決めた区画と順番に入る', () => {
    expect(summary(GAME_LIST)).toEqual([
      ['short', ['reaction', 'majority']],
      ['mid', ['rush', 'quiz', 'match', 'wordwolf']],
      ['ten', ['bluff', 'knower']],
      ['long', ['daifugo']],
    ]);
    expect(groupByTime(GAME_LIST).map((b) => b.label)).toEqual(['〜3分', '〜5分', '〜10分', '20分〜']);
  });

  it('全ゲームがちょうど 1 回ずつ出る', () => {
    const ids = groupByTime(GAME_LIST).flatMap((b) => b.games.map((g) => g.id));
    expect([...ids].sort()).toEqual(GAME_LIST.map((g) => g.id).sort());
  });

  it('long に入る登録済みゲームは最短でも 20 分以上', () => {
    // 15 分のゲームが足されると「20分〜」が嘘になる。ここで落ちたら区画の分け方を見直す
    const long = groupByTime(GAME_LIST).find((b) => b.key === 'long')?.games ?? [];
    for (const g of long) {
      const numbers = (g.minutes.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
      // 数字なしだと Math.min() が Infinity になり素通りするので、先に確かめる
      expect(numbers.length, g.id).toBeGreaterThan(0);
      expect(Math.min(...numbers), g.id).toBeGreaterThanOrEqual(20);
    }
  });

  it('一番大きい数字で決め、3 分・5 分・10 分は短い方の区画に入る', () => {
    const games = [game('a', '約3分'), game('b', '約3〜4分'), game('c', '約5分'), game('d', '約5〜6分'), game('e', '約10分'), game('f', '約10〜11分')];
    expect(summary(games)).toEqual([
      ['short', ['a']],
      ['mid', ['b', 'c']],
      ['ten', ['d', 'e']],
      ['long', ['f']],
    ]);
  });

  it('空の区画は返さない', () => {
    expect(groupByTime([])).toEqual([]);
    expect(summary([game('a', '約5分')])).toEqual([['mid', ['a']]]);
  });

  it('数字が読めないゲームも漏らさず long に入れる', () => {
    expect(summary([game('a', ''), game('b', '人数しだい')])).toEqual([['long', ['a', 'b']]]);
  });

  it('区画の中は最少人数の順、同じなら渡された順', () => {
    const games = [game('a', '3分', 3), game('b', '3分', 1), game('c', '3分', 3), game('d', '3分', 1)];
    expect(summary(games)).toEqual([['short', ['b', 'd', 'a', 'c']]]);
  });

  it('引数の配列を書き換えない', () => {
    const games = Object.freeze([game('a', '3分', 3), game('b', '3分', 1)]);
    expect(() => groupByTime(games)).not.toThrow();
    expect(games.map((g) => g.id)).toEqual(['a', 'b']);
  });
});
