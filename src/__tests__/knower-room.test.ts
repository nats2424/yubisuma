// 知らんぷり（仮）を部屋の中で遊ぶ：始められる人数・CPU なし・出題者が抜けたとき（ADR-17）・状態の大きさ（Issue #65）
import { describe, expect, it } from 'vitest';
import { cpuKey } from '../games/cpu';
import { supportsCpu } from '../games/cpu/members';
import { AWAY_MS, init, MAX_PLAYERS, QUESTIONS_MAX, reduce, ROLE_MS, RULES_MS, type KnowerAction, type KnowerState } from '../games/knower/logic';
import { playersShort } from '../games/order';
import { GAME_LIST, GAMES } from '../games/registry';
import { createRoom, reduceRoom, START_GUARD_MS, type RoomState } from '../room/logic';
import { MAX_STATE_BYTES } from '../room/protocol';
import { isTrialGame, TRIAL_GAMES } from '../room/trialRoom';
import { createSimRoom } from './sim/harness';

const ids = (n: number) => ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'].slice(0, n);
const roomOf = (n: number): RoomState =>
  ids(n).slice(1).reduce((r, id) => reduceRoom(r, { type: 'join', name: id }, id, 0, GAMES), createRoom('ABCD', { id: 'a', name: 'a' }, 'knower'));
const start = (r: RoomState, cpu?: number, now = 10_000) => reduceRoom(r, { type: 'startGame', online: r.players.map((p) => p.id), ...(cpu ? { cpu } : {}) }, 'a', now, GAMES);

describe('始められる人数', () => {
  it('4〜8 人だけ。足りない人数はロビーの「あと n 人」に出る', () => {
    for (let n = 1; n <= 9; n++) expect(start(roomOf(n)).game !== null, `${n}人`).toBe(n >= 4 && n <= 8);
    expect([1, 3, 4].map((n) => playersShort(GAMES.knower, n))).toEqual([3, 1, 0]);
  });

  it('CPU は入れられない。「CPU と遊ぶ」にも出ない', () => {
    expect(supportsCpu('knower')).toBe(false);
    expect(start(roomOf(3), 1).game).toBeNull();
    expect(TRIAL_GAMES as readonly string[]).not.toContain('knower');
    expect(isTrialGame('knower')).toBe(false);
    expect(cpuKey('knower', init(ids(4).map((id) => ({ id, name: id })), 0), { id: 'a', tier: 'fast' })).toBeNull();
    expect(GAME_LIST.some((g) => g.id === 'knower')).toBe(true);
  });

  it('名前・説明に、市販のゲームの名前を使わない', () => {
    const { name, tagline, summary, oneLiner, rules } = GAMES.knower;
    expect([name, tagline, summary, oneLiner, ...rules].join()).not.toMatch(/インサイダー|insider/i);
  });

  it('ロビーに戻って選び直しても、出したお題を覚えている', () => {
    let r = start(roomOf(4));
    const first = (r.game!.state as KnowerState).topic.id;
    r = reduceRoom(r, { type: 'endGame' }, 'a', 20_000, GAMES);
    expect(r.seen).toEqual({ knower: [first] });
    r = start(r, undefined, 20_000 + START_GUARD_MS);
    expect((r.game!.state as KnowerState).seen[0]).toBe(first);
    expect((r.game!.state as KnowerState).topic.id).not.toBe(first);
  });
});

describe('出題者が抜けたとき（複数の端末）', () => {
  // 出題者が want（ホスト／ホスト以外）になるまで始め直す（ルール説明の段階）
  const starting = (want: 'host' | 'guest') => {
    const room = createSimRoom({ ids: ids(5) });
    room.settle(12_000);
    const state = (id: string) => room.peers[id].engine.getSnapshot().state!;
    const game = (id: string) => state(id).game!.state as KnowerState;
    room.peers.a.engine.dispatch({ type: 'selectGame', gameId: 'knower' });
    do {
      room.peers.a.engine.dispatch({ type: 'startGame', online: ids(5) });
      room.settle(2_000);
    } while ((game('a').giver === 'a') !== (want === 'host'));
    const giver = game('a').giver;
    const rest = ids(5).filter((id) => id !== giver);
    return { room, state, game, giver, rest };
  };
  // 質問の段階まで進める
  const playing = (want: 'host' | 'guest') => {
    const p = starting(want);
    p.room.settle(RULES_MS + ROLE_MS + 1_000);
    expect(p.game('b').phase).toBe('ask');
    return p;
  };

  it('全員の画面にルール説明が出て、全員が「わかった」を押すとすぐに役を見る。「もう一度」では説明を飛ばす', () => {
    const { room, game } = starting('guest');
    for (const id of ids(5)) expect(game(id).phase, id).toBe('rules');
    for (const id of ids(5)) room.peers[id].engine.dispatch({ type: 'game', action: { type: 'ready', phase: 'rules' } });
    room.settle(2_000);
    for (const id of ids(5)) expect([game(id).phase, game(id).ready], id).toEqual(['role', []]);
    room.peers.a.engine.dispatch({ type: 'startGame', online: ids(5) });
    room.settle(2_000);
    for (const id of ids(5)) expect(game(id).phase, id).toBe('role');
  });

  it('ルール説明の間に出題者が退出したら、読み終わりを待たずに終わる', () => {
    const { room, game, giver, rest } = starting('guest');
    room.peers[giver].engine.leave();
    room.settle(3_000);
    for (const id of rest) expect([game(id).phase, game(id).outcome], id).toEqual(['over', 'aborted']);
  });

  for (const want of ['guest', 'host'] as const) {
    it(`${want === 'host' ? 'ホストを兼ねる' : ''}出題者が退出したら、残った全員の画面でその回が終わる`, () => {
      const { room, game, giver, rest } = playing(want);
      room.peers[giver].engine.leave();
      room.settle(want === 'host' ? 12_000 : 3_000);
      for (const id of rest) expect([game(id).phase, game(id).outcome], id).toEqual(['over', 'aborted']);
    });

    it(`${want === 'host' ? 'ホストを兼ねる' : ''}出題者の接続が切れたままなら、猶予のあとに終わる`, () => {
      const { room, game, giver, rest } = playing(want);
      room.peers[giver].node.freeze();
      room.settle(20_000);
      for (const id of rest) expect([game(id).phase, game(id).awayUntil !== null], id).toEqual(['ask', true]);
      room.settle(AWAY_MS + 5_000);
      for (const id of rest) expect(game(id).outcome, id).toBe('aborted');
    });
  }

  it('出題者がページを開き直しても、スマホを少し閉じても、続きから遊べる', () => {
    const { room, game, giver } = playing('guest');
    room.peers[giver].reload();
    room.settle(5_000);
    expect([game('a').phase, game('a').awayUntil]).toEqual(['ask', null]);
    room.peers[giver].node.freeze();
    room.settle(20_000);
    expect(game('a').awayUntil).not.toBeNull();
    room.peers[giver].node.thaw();
    room.settle(6_000);
    for (const id of ids(5)) expect([game(id).phase, game(id).awayUntil], id).toEqual(['ask', null]);
  });

  it('猶予が切れる間際にホストが別のアプリから戻っても、出題者が戻っていれば続く', () => {
    const { room, game, giver } = playing('guest');
    room.peers[giver].node.freeze();
    room.settle(30_000);
    expect(game('a').awayUntil).not.toBeNull();
    room.peers.a.engine.resume();
    room.settle(500);
    room.peers[giver].node.thaw();
    room.settle(40_000);
    for (const id of ids(5)) expect([game(id).phase, game(id).awayUntil], id).toEqual(['ask', null]);
  });

  it('出題者がいない間にホストが交代しても、出題者が戻っていれば続く', () => {
    const { room, game, giver } = playing('guest');
    room.peers[giver].node.freeze();
    room.settle(33_000);
    room.peers.a.node.freeze();
    room.settle(3_000);
    room.peers[giver].node.thaw();
    room.settle(40_000);
    for (const id of ids(5).slice(1)) expect([game(id).phase, game(id).awayUntil], id).toEqual(['ask', null]);
  });

  for (const sec of [20, 35, 60]) {
    it(`全員の回線が ${sec} 秒止まって戻っても、続きから遊べる`, () => {
      const { room, game } = playing('guest');
      for (const p of Object.values(room.peers)) p.node.set({ lossRate: 1 });
      room.settle(sec * 1000);
      for (const p of Object.values(room.peers)) p.node.set({ lossRate: 0 });
      room.settle(40_000);
      for (const id of ids(5)) expect([game(id).phase, game(id).awayUntil], id).toEqual(['ask', null]);
    });
  }

  it('ほかの人が退出しても、その回は続く', () => {
    const { room, game, giver, rest } = playing('guest');
    room.peers[rest.at(-1)!].engine.leave();
    room.settle(40_000);
    expect(game(giver).phase).toBe('ask');
  });
});

it('いちばん重い部屋（8 人が 20 文字の質問を上限まで・チャット 60 件 × 200 文字）でも 64KB に収まる', () => {
  const eight = Array.from({ length: MAX_PLAYERS }, (_, i) => ({ id: `p_abcdefg${i}`, name: 'あ'.repeat(10) }));
  const act = (s: KnowerState, by: string, a: KnowerAction) => reduce(s, a, by, 1.8e12);
  let s = act(act(init(eight, 1.8e12), 'system', { type: 'advance' }), 'system', { type: 'advance' });
  const askers = eight.map((p) => p.id).filter((id) => id !== s.giver);
  for (let i = 0; i < QUESTIONS_MAX; i++) {
    s = act(s, askers[i % askers.length], { type: 'ask', text: String.fromCharCode(0x4e00 + i).repeat(20) });
    s = act(s, s.giver, { type: 'reply', q: i, reply: 'both' });
  }
  expect(s.questions).toHaveLength(QUESTIONS_MAX);
  const room: RoomState = {
    ...createRoom('ABCD', eight[0], 'knower'),
    players: [...eight, { id: 'p_abcdefg8', name: 'あ'.repeat(10) }, { id: 'p_abcdefg9', name: 'あ'.repeat(10) }],
    game: { id: 'knower', players: eight, state: s, startedAt: 1.8e12 },
    chat: Array.from({ length: 60 }, (_, i) => ({ id: `p_abcdefg0_${1.8e12 + i}_0`, by: 'p_abcdefg0', name: 'あ'.repeat(10), text: 'あ'.repeat(200), at: 1.8e12 + i })),
    seen: { match: Array.from({ length: 30 }, (_, i) => `M-${i + 10}`), knower: Array.from({ length: 30 }, (_, i) => `IN-${i + 10}`) },
  };
  expect(new TextEncoder().encode(JSON.stringify(room)).length).toBeLessThan(MAX_STATE_BYTES);
});
