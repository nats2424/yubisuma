// 一致ゲームを部屋の中で続けて遊ぶ：ロビーに戻っても、ホストが替わっても、出したお題を忘れない（ADR-16）
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { init, reduce, schedule, type MatchState } from '../games/match/logic';
import { rng, setRandomSource } from '../games/random';
import { GAMES } from '../games/registry';
import type { GameDef } from '../games/types';
import { createRoom, reduceRoom, SEEN_GAMES, SEEN_PER_GAME, START_GUARD_MS, type GameRegistry, type RoomAction, type RoomState } from '../room/logic';
import { MAX_STATE_BYTES, parseRoomState, parseWireMessage } from '../room/protocol';
import { createSimRoom } from './sim/harness';

const CODE = 'ABCD';
beforeEach(() => setRandomSource(rng(7)));
afterEach(() => setRandomSource(null));

const matchOf = (r: RoomState) => r.game!.state as MatchState;
const people = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);
const newRoom = (n: number) =>
  people(n).slice(1).reduce((r, id) => reduceRoom(r, { type: 'join', name: id }, id, 0, GAMES), createRoom(CODE, { id: 'p0', name: 'p0' }, 'match'));
let clock = 0;
const host = (r: RoomState, a: RoomAction, games: GameRegistry = GAMES) => reduceRoom(r, a, r.hostId, (clock += START_GUARD_MS), games);
const start = (r: RoomState) => host(r, { type: 'startGame', online: r.players.map((p) => p.id) });
// 誰も書かずに 6 問目の終わりまで進める（6 問すべてが画面に出る）
const finish = (r: RoomState) => {
  for (let t = schedule(matchOf(r)); t; t = schedule(matchOf(r))) r = reduceRoom(r, { type: 'gameSystem', action: t.action }, r.hostId, (clock = t.at), GAMES);
  return r;
};
const shown = (r: RoomState) => matchOf(r).log.map((l) => l.topic.id);
const lobby = (r: RoomState) => host(r, { type: 'endGame' });
// 通信・保存を通ったのと同じ状態
const wire = (r: RoomState) => parseRoomState(JSON.parse(JSON.stringify(r)), CODE)!;

describe('続けて遊んでもお題が重ならない', () => {
  const routes: Record<string, (r: RoomState) => RoomState> = {
    'もう一度': (r) => r,
    'ロビー経由': lobby,
    'ロビー経由（通信を通った状態）': (r) => wire(lobby(r)),
  };
  for (const n of [2, 4]) {
    for (const [name, back] of Object.entries(routes)) {
      it(`${n} 人・${name}で 5 回`, () => {
        for (let seed = 0; seed < 30; seed++) {
          setRandomSource(rng(seed));
          let r = newRoom(n);
          const ids: string[] = [];
          for (let g = 0; g < 5; g++) {
            r = finish(start(r));
            ids.push(...shown(r));
            r = back(r);
          }
          expect(new Set(ids).size, `seed ${seed}`).toBe(30);
        }
      });
    }
  }

  it('「もう一度」とロビー経由が混ざり、間に別のゲームを挟んでも重ならない', () => {
    let r = finish(start(newRoom(4)));
    const ids = [...shown(r)];
    r = finish(start(r));
    ids.push(...shown(r));
    r = lobby(r);
    expect(r.seen).toEqual({ match: ids });
    r = lobby(start(host(r, { type: 'selectGame', gameId: 'rush' })));
    expect(r.seen).toEqual({ match: ids });
    r = finish(start(host(r, { type: 'selectGame', gameId: 'match' })));
    ids.push(...shown(r));
    r = finish(start(r));
    ids.push(...shown(r));
    expect(new Set(ids).size).toBe(24);
  });

  it('途中でロビーに戻ったら、画面に出したお題だけを覚える', () => {
    const r = start(newRoom(2));
    const first = matchOf(r).topics[0].id;
    expect(lobby(r).seen).toEqual({ match: [first] });
  });

  it('ホストが替わっても覚えている', () => {
    const room = createSimRoom({ ids: ['a', 'b', 'c'] });
    room.settle();
    const state = (id: string) => room.peers[id].engine.getSnapshot().state!;
    const go = (id: string, a: RoomAction) => {
      room.peers[id].engine.dispatch(a);
      room.settle(2000);
    };
    go('a', { type: 'selectGame', gameId: 'match' });
    go('a', { type: 'startGame', online: ['a', 'b', 'c'] });
    room.settle(300_000);
    expect(matchOf(state('b')).phase).toBe('over');
    const first = shown(state('b'));
    go('a', { type: 'endGame' });
    room.peers.a.engine.leave();
    room.settle(30_000);
    const next = state('b').hostId;
    expect(next).not.toBe('a');
    expect(state('c').seen).toEqual({ match: first });
    go(next, { type: 'startGame', online: ['b', 'c'] });
    room.settle(300_000);
    expect(shown(state('b'))).toHaveLength(6);
    expect(shown(state('b')).filter((id) => first.includes(id))).toEqual([]);
  });
});

describe('出題済みの記録（endGame・startGame）', () => {
  // seenOf の返す値だけを差し替えたゲーム
  const withSeen = (seenOf: GameDef['seenOf'], id = 'match'): GameRegistry => ({ ...GAMES, [id]: { ...GAMES.match, id, seenOf } });
  const playing = (seen?: RoomState['seen']): RoomState => ({ ...start(newRoom(2)), ...(seen ? { seen } : {}) });

  it('例外・配列でない・空のときは前の記録を残し、どの場合もロビーに戻る', () => {
    const bad: (() => unknown)[] = [
      () => {
        throw new Error('ゲーム側の不具合');
      },
      () => 'M-01',
      () => undefined,
      () => [],
      () => [1, null, '', 'あ', 'x'.repeat(17), 'a b'],
    ];
    for (const f of bad) {
      const games = withSeen(f as GameDef['seenOf']);
      const kept = host(playing({ match: ['M-09'] }), { type: 'endGame' }, games);
      expect(kept.game).toBeNull();
      expect(kept.seen).toEqual({ match: ['M-09'] });
      const none = host(playing(), { type: 'endGame' }, games);
      expect(none.game).toBeNull();
      expect('seen' in none).toBe(false);
    }
  });

  it('不正な番号を除き、重複は後ろを残し、上限を超えたら古いものから落とす', () => {
    const end = (ids: unknown[]) => host(playing({ match: ['M-09'] }), { type: 'endGame' }, withSeen(() => ids as string[])).seen!.match;
    expect(end(['a', 'b', 1, 'a', 'c'])).toEqual(['b', 'a', 'c']);
    const many = Array.from({ length: SEEN_PER_GAME + 3 }, (_, i) => `n${i}`);
    expect(end(many)).toEqual(many.slice(3));
  });

  it('遊んだゲームを末尾に置き直し、5 ゲームを超えたら古いゲームから落とす', () => {
    const five = Object.fromEntries(['match', 'g1', 'g2', 'g3', 'g4'].map((id) => [id, ['x']]));
    expect(Object.keys(lobby(playing(five)).seen!)).toEqual(['g1', 'g2', 'g3', 'g4', 'match']);
    const full = Object.fromEntries(['g1', 'g2', 'g3', 'g4', 'g5'].map((id) => [id, ['x']]));
    const after = Object.keys(lobby(playing(full)).seen!);
    expect(after).toHaveLength(SEEN_GAMES);
    expect(after).toEqual(['g2', 'g3', 'g4', 'g5', 'match']);
  });

  it('記録を持たないゲームには prev を渡さず、記録はコピーして渡す', () => {
    const got: unknown[] = [];
    const spy = (id: string): GameDef => ({ ...GAMES[id], init: (...a) => (got.push(a[3]), GAMES[id].init(...a)) });
    const games = { ...GAMES, match: spy('match'), rush: spy('rush') };
    const r: RoomState = { ...newRoom(2), seen: { match: ['M-01'] } };
    host(r, { type: 'startGame', online: ['p0', 'p1'] }, games);
    host({ ...r, selectedGame: 'rush' }, { type: 'startGame', online: ['p0', 'p1'] }, games);
    expect(got).toEqual([{ seen: ['M-01'] }, undefined]);
    expect((got[0] as { seen: string[] }).seen).not.toBe(r.seen!.match);
  });
});

describe('受信した記録の検証（parseRoomState）', () => {
  it('正しい記録は残り、なければ項目ごとない', () => {
    const r = newRoom(2);
    expect('seen' in wire(r)).toBe(false);
    const seen = { match: ['M-01', 'M-02'] };
    expect(wire({ ...r, seen }).seen).toEqual(seen);
    const msg = { v: 2, t: 'state', from: 'p0', state: { ...r, seen }, sentAt: 0 };
    expect(parseWireMessage(msg, CODE)).toMatchObject({ state: { seen } });
  });

  it('形がおかしい・上限を超える記録は、その項目だけを捨てて状態は採用する', () => {
    const r = newRoom(2);
    const ids = (n: number) => Array.from({ length: n }, (_, i) => `n${i}`);
    const bad: unknown[] = [
      null, 1, 'x', [], [['M-01']], { match: 'M-01' }, { match: [1] }, { match: [''] }, { match: ['x'.repeat(17)] }, { match: ['あ'] },
      { match: ids(SEEN_PER_GAME + 1) }, { ok: ['M-01'], match: null }, Object.fromEntries(ids(SEEN_GAMES + 1).map((id) => [id, ['x']])),
      JSON.parse('{"__proto__": ["M-01"]}'), { constructor: ['M-01'] }, { 'a b': ['M-01'] },
    ];
    for (const seen of bad) {
      const parsed = parseRoomState({ ...r, seen }, CODE);
      expect(parsed, JSON.stringify(seen)).toEqual(r);
      expect('seen' in parsed!).toBe(false);
    }
  });
});

it('いちばん重い部屋（10 人が 12 文字の別々の答えを 6 問・チャット 60 件 × 200 文字・記録 30 件）でも 64KB に収まる', () => {
  // ID は本物と同じ長さ（lib/identity.ts：p_ + 8 文字）
  const ten = Array.from({ length: 10 }, (_, i) => ({ id: `p_abcdefg${i}`, name: 'あ'.repeat(10) }));
  const seen = Array.from({ length: 30 }, (_, i) => `M-${String(i + 1).padStart(2, '0')}`);
  let s = init(ten, 1.8e12, {}, { seen });
  for (let t = schedule(s); t; t = schedule(s)) {
    if (s.phase === 'write') for (const [i, p] of ten.entries()) s = reduce(s, { type: 'write', round: s.round, text: String.fromCharCode(0x4e00 + i).repeat(12) }, p.id, t.at - 1);
    s = reduce(s, { type: 'advance' }, 'system', schedule(s)!.at);
  }
  expect(s.log).toHaveLength(6);
  const room: RoomState = {
    ...createRoom(CODE, ten[0], 'match'),
    players: ten,
    game: { id: 'match', players: ten, state: s, startedAt: 1.8e12 },
    chat: Array.from({ length: 60 }, (_, i) => ({ id: `p_abcdefg0_${1.8e12 + i}_0`, by: 'p_abcdefg0', name: 'あ'.repeat(10), text: 'あ'.repeat(200), at: 1.8e12 + i })),
    acks: Object.fromEntries(ten.map((p) => [p.id, 1000])),
    seen: { match: seen },
  };
  const bytes = (x: unknown) => new TextEncoder().encode(JSON.stringify(x)).length;
  expect(bytes(s)).toBeLessThan(18 * 1024);
  expect(bytes(room)).toBeLessThan(MAX_STATE_BYTES);
});
