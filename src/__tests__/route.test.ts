import { describe, expect, it } from 'vitest';
import { GAME_IDS } from '../games/ids';
import { MICRO_IDS } from '../games/micro/core';
import { GAME_LIST } from '../games/registry';
import { routePath } from '../lib/metrics';
import { parseRoute } from '../lib/route';
import { TRIAL_GAMES } from '../room/trialRoom';

// 一覧にない ID。継承プロパティ・綴り違い・大文字・符号化した文字も、例外にせず近い画面へ着ける
const BAD_IDS = ['unknown', '__proto__', 'constructor', 'toString', 'MAJORITY', '%6dajority', '<script>', 'A'.repeat(10_000)];

describe('直行リンク（Issue #46）', () => {
  it('#/new/<id> は、登録している全ゲームで部屋を作る画面に着く', () => {
    expect(GAME_LIST.map((g) => g.id).sort()).toEqual([...GAME_IDS].sort());
    for (const id of GAME_IDS) {
      for (const tail of ['', '/', '?x=1', '/?x=1']) expect(parseRoute(`#/new/${id}${tail}`)).toEqual({ page: 'new', game: id });
    }
  });

  it('#/practice/<id> は、全部の瞬間ミニゲームでそのゲームの開始画面に着く', () => {
    expect(MICRO_IDS).toContain('timing');
    for (const id of MICRO_IDS) {
      for (const tail of ['', '/', '?x=1']) expect(parseRoute(`#/practice/${id}${tail}`)).toEqual({ page: 'practice', micro: id });
    }
  });

  it('知らない ID は、近い画面の道に置き換える', () => {
    for (const id of BAD_IDS) {
      expect(parseRoute(`#/new/${id}`)).toEqual({ page: 'home', fix: '#/' });
      expect(parseRoute(`#/practice/${id}`)).toEqual({ page: 'practice', fix: '#/practice' });
      expect(parseRoute(`#/trial/${id}`)).toEqual({ page: 'trial', fix: '#/trial' });
    }
    expect(parseRoute('#/new')).toEqual({ page: 'home', fix: '#/' });
    // 置き換えた先は、もう一度置き換えない（置き換えが繰り返されない）
    for (const h of ['#/', '#/practice', '#/trial']) expect(parseRoute(h)).not.toHaveProperty('fix');
  });

  it('今までの道は変わらない', () => {
    expect(parseRoute('')).toEqual({ page: 'home' });
    expect(parseRoute('#/')).toEqual({ page: 'home' });
    expect(parseRoute('#/newx')).toEqual({ page: 'home' });
    expect(parseRoute('#/practice')).toEqual({ page: 'practice' });
    expect(parseRoute('#/practice/')).toEqual({ page: 'practice' });
    expect(parseRoute('#/practice?code=ABCD')).toEqual({ page: 'practice' });
    expect(parseRoute('#/privacy')).toEqual({ page: 'privacy' });
    expect(parseRoute('#/r/abcd')).toEqual({ page: 'room', code: 'ABCD' });
    expect(parseRoute('#/r/AB')).toEqual({ page: 'home' });
    expect(parseRoute('#/trial')).toEqual({ page: 'trial' });
    for (const id of TRIAL_GAMES) expect(parseRoute(`#/trial/${id}`)).toEqual({ page: 'trial', game: id });
    // おためしに未対応のゲーム（AC-T13）
    expect(parseRoute('#/trial/majority')).toEqual({ page: 'trial', fix: '#/trial' });
  });

  it('計測に送る URL は増やさない（送る値を足すのはセキュリティ確認のあと。D-79）', () => {
    expect(routePath('#/new/majority')).toBe('/');
    expect(routePath('#/practice/timing')).toBe('/practice');
  });
});
