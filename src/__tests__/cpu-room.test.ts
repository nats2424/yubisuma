import { describe, expect, it } from 'vitest';
import type { BluffState } from '../games/bluff/logic';
import { acceptAction, isCpuInGame, reduceRoom, createRoom, type RoomState } from '../room/logic';
import { parseRoomAction, parseRoomState, parseWireMessage } from '../room/protocol';
import { GAMES } from '../games/registry';
import { createSimRoom } from './sim/harness';

// 「CPU を入れて始める」（Issue #81-2）。CPU の印は state.game.cpus にあり、ホストが交代しても新しいホストが動かし続ける。

const bluffOf = (s: RoomState | null) => s?.game?.state as BluffState;

describe('CPU を入れて始める：reduceRoom', () => {
  const room = () => {
    let s = createRoom('ROOM', { id: 'p_a', name: 'A' }, 'bluff');
    s = reduceRoom(s, { type: 'join', name: 'B' }, 'p_b', 1000, GAMES);
    return s;
  };

  it('ブラフ：人間 2 人なら CPU 1 人で始まり、CPU は game.players と cpus に入る（メンバーには入らない）', () => {
    const s = reduceRoom(room(), { type: 'startGame', online: ['p_a', 'p_b'], cpu: 1 }, 'p_a', 2000, GAMES);
    expect(s.game?.players).toHaveLength(3);
    expect(s.game?.cpus).toEqual([{ id: 'cpu-1', tier: 'fast' }]);
    expect(s.players.map((p) => p.id)).toEqual(['p_a', 'p_b']);
    expect(isCpuInGame(s, 'cpu-1')).toBe(true);
  });

  it('足りない人数ちょうどでなければ始まらない（多い・少ない・0 未満）', () => {
    for (const cpu of [2, 3, -1, 1.5]) {
      expect(reduceRoom(room(), { type: 'startGame', online: ['p_a', 'p_b'], cpu }, 'p_a', 2000, GAMES).game).toBeNull();
    }
    // cpu なしでは今までどおり人数不足で始まらない
    expect(reduceRoom(room(), { type: 'startGame', online: ['p_a', 'p_b'] }, 'p_a', 2000, GAMES).game).toBeNull();
  });

  it('ホスト以外・人数が足りているとき・CPU の判断がないゲームでは CPU は入らない', () => {
    expect(reduceRoom(room(), { type: 'startGame', online: ['p_a', 'p_b'], cpu: 1 }, 'p_b', 2000, GAMES).game).toBeNull();
    let full = reduceRoom(room(), { type: 'join', name: 'C' }, 'p_c', 1000, GAMES);
    expect(reduceRoom(full, { type: 'startGame', online: ['p_a', 'p_b', 'p_c'], cpu: 1 }, 'p_a', 2000, GAMES).game).toBeNull();
    full = reduceRoom(room(), { type: 'selectGame', gameId: 'daifugo' }, 'p_a', 1000, GAMES);
    expect(reduceRoom(full, { type: 'startGame', online: ['p_a', 'p_b'], cpu: 1 }, 'p_a', 2000, GAMES).game).toBeNull();
  });

  it('人間の ID・名前と重ならない CPU の ID・名前になる', () => {
    let s = createRoom('ROOM', { id: 'cpu-1', name: 'きっちりロボ' }, 'quiz');
    const started = reduceRoom(s, { type: 'startGame', online: ['cpu-1'], cpu: 1 }, 'cpu-1', 2000, GAMES);
    const cpu = started.game!.players.find((p) => p.id !== 'cpu-1')!;
    expect(cpu.id).toBe('cpu-2');
    s = started;
    expect(started.game!.cpus).toHaveLength(1);
  });

  it('CPU の ID からの操作・入室はネットワークから受け付けない（なりすまし）', () => {
    const s = reduceRoom(room(), { type: 'startGame', online: ['p_a', 'p_b'], cpu: 1 }, 'p_a', 2000, GAMES);
    expect(reduceRoom(s, { type: 'join', name: 'にせ' }, 'cpu-1', 2100, GAMES)).toBe(s);
    expect(s.players.some((p) => p.id === 'cpu-1')).toBe(false);
    expect(acceptAction(s, 'cpu-1', 1, { type: 'game', action: { type: 'next', round: 1 } }, 2100, GAMES)).toBeNull();
    // 部屋のメンバーが CPU の ID を持っていても、進行中の CPU として扱い受け付けない
    const sneaky = { ...s, players: [...s.players, { id: 'cpu-1', name: 'x' }] };
    expect(acceptAction(sneaky, 'cpu-1', 1, { type: 'game', action: { type: 'next', round: 1 } }, 2100, GAMES)).toBeNull();
  });
});

describe('CPU を入れて始める：通信の検証', () => {
  it('startGame の cpu と game.cpus は検証され、形が悪ければ捨てる', () => {
    expect(parseRoomAction({ type: 'startGame', online: ['p_a'], cpu: 1 })).toEqual({ type: 'startGame', online: ['p_a'], cpu: 1 });
    expect(parseRoomAction({ type: 'startGame', online: ['p_a'] })).toEqual({ type: 'startGame', online: ['p_a'] });
    for (const cpu of [0, -1, 1.5, 'a', 99, null]) expect(parseRoomAction({ type: 'startGame', online: ['p_a'], cpu })).toBeNull();

    let s = createRoom('ROOM', { id: 'p_a', name: 'A' }, 'quiz');
    s = reduceRoom(s, { type: 'startGame', online: ['p_a'], cpu: 1 }, 'p_a', 2000, GAMES);
    const wire = JSON.parse(JSON.stringify(s));
    expect(parseRoomState(wire, 'ROOM')?.game?.cpus).toEqual([{ id: 'cpu-1', tier: 'fast' }]);
    const bad = (cpus: unknown) => parseRoomState({ ...wire, game: { ...wire.game, cpus } }, 'ROOM');
    expect(bad([{ id: 'cpu-1', tier: 'ultra' }])).toBeNull();
    expect(bad([{ id: 'p_zzz', tier: 'fast' }])).toBeNull(); // 参加者にいない ID
    expect(bad('x')).toBeNull();
    // 古い版の状態（cpus なし）はそのまま読める
    const old = { ...wire, game: { ...wire.game } };
    delete old.game.cpus;
    expect(parseRoomState(old, 'ROOM')?.game?.cpus).toBeUndefined();
    expect(parseWireMessage({ v: 2, t: 'state', from: 'p_a', state: wire, sentAt: 1 }, 'ROOM')).not.toBeNull();
  });
});

describe('CPU 入りの部屋が、ホスト交代をまたいで最後まで進む（疑似ネットワーク）', () => {
  it('ブラフ：人間 2 人 + CPU 1 人。ホストが落ちても新しいホストが CPU を動かし続け、全問が終わる', () => {
    const r = createSimRoom({ ids: ['p_a', 'p_b'], seed: 7 });
    r.settle(3000);
    expect(r.converged()).toBe(true);
    r.peers.p_a.engine.dispatch({ type: 'selectGame', gameId: 'bluff' });
    r.settle(500);
    const online = [...r.peers.p_a.engine.getSnapshot().online];
    r.peers.p_a.engine.dispatch({ type: 'startGame', online, cpu: 1 });
    r.settle(500);

    // 参加者側にも CPU の印が届く
    const seen = r.peers.p_b.engine.getSnapshot().state;
    expect(seen?.game?.cpus?.map((c) => c.id)).toEqual(['cpu-1']);
    expect(r.peers.p_b.engine.getSnapshot().isHost).toBe(false);

    // 最初の問題の「嘘を書く」で CPU が書いたことを確かめてから、ホストを落とす
    for (let i = 0; i < 40 && !bluffOf(r.peers.p_a.engine.getSnapshot().state).lies['cpu-1'] && bluffOf(r.peers.p_a.engine.getSnapshot().state).phase === 'write'; i++) r.settle(500);
    expect(bluffOf(r.peers.p_a.engine.getSnapshot().state).round).toBe(1);
    r.peers.p_a.engine.dispose();

    // 交代後は p_b だけが CPU を動かす。人間は何もしなくても、タイマーと CPU だけで最後の問題まで進む
    let over = false;
    for (let i = 0; i < 400 && !over; i++) {
      r.settle(1000);
      over = bluffOf(r.peers.p_b.engine.getSnapshot().state)?.phase === 'over';
    }
    const after = r.peers.p_b.engine.getSnapshot();
    expect(after.isHost).toBe(true);
    expect(after.state?.hostId).toBe('p_b');
    expect(after.state?.epoch).toBeGreaterThan(1);
    expect(over).toBe(true);
    // 交代のあとの問題でも CPU が投票している（交代後に CPU が止まっていない）
    const s = bluffOf(after.state);
    expect(s.rounds).toBeGreaterThan(1);
    const last = s.log[s.log.length - 1];
    expect(Object.hasOwn(last.votes, 'cpu-1')).toBe(true);
    expect(after.state?.game?.cpus?.[0].id).toBe('cpu-1');
  });

  it('参加者の端末は CPU を動かさない（ホストでない間は何も出さない）', () => {
    const r = createSimRoom({ ids: ['p_a', 'p_b'], seed: 3 });
    r.settle(3000);
    r.peers.p_a.engine.dispatch({ type: 'selectGame', gameId: 'quiz' });
    r.settle(300);
    r.peers.p_a.engine.dispatch({ type: 'startGame', online: ['p_a', 'p_b'] });
    r.settle(300);
    // 人数が足りている回は CPU なし
    expect(r.peers.p_b.engine.getSnapshot().state?.game?.cpus).toBeUndefined();
    // 参加者から startGame（CPU 付き）を送ってもホストに捨てられる
    r.peers.p_a.engine.dispatch({ type: 'endGame' });
    r.settle(300);
    r.peers.p_b.engine.dispatch({ type: 'startGame', online: ['p_a', 'p_b'], cpu: 1 });
    r.settle(1500);
    expect(r.peers.p_a.engine.getSnapshot().state?.game).toBeNull();
  });
});
