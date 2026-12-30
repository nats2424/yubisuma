// Security（Issue #64）：一致ゲーム（初めての自由入力のゲーム）を、悪意のある参加者 1 人が攻める。
// 形の検証・round 違い・`__proto__` の答え・seen の形は match.test.ts / match-room.test.ts にあるので、ここでは繰り返さない。
// 要修正は票 ID 付きの it.skip（SEC-12・SEC-13 は対応済みで it に戻した）。許容リスクは「今の挙動の記録」としてテストに残す（docs/dev/05-security-report.md §9）。
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  ANSWER_MAX,
  BOSS_HP,
  cleanAnswer,
  GATHER_MS,
  init,
  isWin,
  normalize,
  reduce,
  schedule,
  type MatchAction,
  type MatchState,
} from '../games/match/logic';
import { TOPICS } from '../games/match/topics';
import { rng, setRandomSource } from '../games/random';
import type { Link } from '../lib/transport';
import { ROOM_TIMINGS } from '../room/engine';
import { CHAT_MAX_LEN, createRoom, type RoomState } from '../room/logic';
import { MAX_ID_LEN, MAX_STATE_BYTES, parseRoomState } from '../room/protocol';
import { createSimRoom, ROOM_CODE, type SimPeer } from './sim/harness';

const people = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}` }));
const bytes = (x: unknown) => new TextEncoder().encode(JSON.stringify(x)).length;
const tick = (s: MatchState) => reduce(s, { type: 'advance' }, 'system', schedule(s)!.at);
// 全員が書いて gather に入り、カードがそろった（操作を受け付ける）時点まで進める
const gathered = (s0: MatchState, texts: string[]) => {
  const at = s0.until - 10_000;
  const s = s0.order.reduce((cur, id, i) => reduce(cur, { type: 'write', round: cur.round, text: texts[i] }, id, at), s0);
  expect(s.phase).toBe('gather');
  return { s, now: at + GATHER_MS };
};

beforeEach(() => setRandomSource(rng(1)));
afterEach(() => setRandomSource(null));

describe('答えの文字列', () => {
  it('200 万文字の答えは捨てる。見えない文字を大量に足しても、残るのは 12 文字まで', () => {
    expect(cleanAnswer('あ'.repeat(2_000_000))).toBeNull();
    expect(cleanAnswer('́'.repeat(2_000_000))).toBeNull();
    expect(cleanAnswer('‮​'.repeat(1_000_000) + '大根')).toBe('大根');
  });

  it('積み重ねる記号は 12 文字の内に数え、互換文字は比べる形だけが伸びて状態には入らない', () => {
    expect(cleanAnswer('e' + '́'.repeat(ANSWER_MAX - 1))).toHaveLength(ANSWER_MAX);
    expect(cleanAnswer('e' + '́'.repeat(ANSWER_MAX))).toBeNull();
    // U+FDFA は NFKC で 18 文字に開く
    const wide = 'ﷺ'.repeat(ANSWER_MAX);
    expect(normalize(wide).length).toBeGreaterThan(100);
    const { s } = gathered(init(people(2), 0), [wide, wide]);
    expect(s.groups.map((g) => g.label)).toEqual([wide]);
  });

  // 対応：\p{Default_Ignorable_Code_Point}（U+200D・U+FE0F を除く）と U+2800 を cleanAnswer で除く
  it('SEC-13：空に見える答え・見た目が同じで別扱いになる答えを通さない', () => {
    for (const c of ['ㅤ', 'ﾠ', 'ᅟ', 'ᅠ', '⠀']) expect(cleanAnswer(c)).toBeNull();
    for (const c of ['ㅤ', '͏', '\u{E0100}']) expect(cleanAnswer('大根' + c)).toBe('大根');
  });
});

describe('荒らし（許容するリスクの記録を含む）', () => {
  it('まとめる・戻すを 1000 回くり返しても、状態は大きくならず元の組に戻る', () => {
    const { s, now } = gathered(init(people(4), 0), ['い', 'ろ', 'は', 'に']);
    let cur = s;
    for (let i = 0; i < 1000; i++) {
      cur = reduce(cur, { type: 'merge', round: 1, a: 'p0', b: `p${1 + (i % 3)}` }, 'p3', now);
      cur = reduce(cur, { type: 'split', round: 1, id: 'p0' }, 'p3', now);
    }
    expect(cur.groups).toEqual(s.groups);
  });

  it('全部ふせられてもゲームは進み、ふせた後の操作では言葉も状態も変わらない', () => {
    const { s, now } = gathered(init(people(3), 0), ['い', 'い', 'ろ']);
    let cur = s;
    for (const id of cur.order) cur = reduce(cur, { type: 'hide', round: 1, id }, 'p2', now);
    expect(cur.groups.every((g) => g.hidden && g.label === '')).toBe(true);
    const later: MatchAction[] = [
      { type: 'hide', round: 1, id: 'p0' },
      { type: 'split', round: 1, id: 'p0' },
      { type: 'merge', round: 1, a: 'p0', b: 'p2' },
    ];
    for (const act of later) expect(reduce(cur, act, 'p2', now)).toBe(cur);
    // ダメージは、ふせなかったときと同じ
    expect(tick(cur).hp).toBe(tick(s).hp);
    expect(tick(tick(cur))).toMatchObject({ phase: 'write', round: 2 });
  });

  it('（許容）1 人で、違う答えを全部まとめて 2 問で勝てる。そろった直後の攻撃で、ほかの人のまとめる時間もなくせる', () => {
    let s = init(people(4), 0);
    for (const round of [1, 2]) {
      const g = gathered(s, ['い', 'ろ', 'は', 'に']);
      expect(reduce(g.s, { type: 'attack', round }, 'p3', g.now)).toMatchObject({ phase: 'hit', hp: s.hp });
      const merged = ['p1', 'p2', 'p3'].reduce((cur, b) => reduce(cur, { type: 'merge', round, a: 'p0', b }, 'p3', g.now), g.s);
      s = tick(reduce(merged, { type: 'attack', round }, 'p3', g.now));
    }
    expect(isWin(s)).toBe(true);
  });

  it('1 問おきに書かずに待たせても、1 問は書く時間いっぱいまでで必ず進み、6 問で終わる', () => {
    let s = init(people(3), 0);
    for (let steps = 0; s.phase !== 'over'; steps++) {
      expect(steps).toBeLessThan(20);
      const now = s.until - 1;
      if (s.phase === 'write') {
        s = reduce(s, { type: 'write', round: s.round, text: 'い' }, 'p0', now);
        s = reduce(s, { type: 'write', round: s.round, text: 'ろ' }, 'p1', now);
        if (s.round % 2 === 0) s = reduce(s, { type: 'write', round: s.round, text: 'は' }, 'p2', now);
      }
      s = tick(s);
    }
    expect(s).toMatchObject({ round: 6, hp: BOSS_HP });
  });
});

it('いちばん大きくなる ID（40 文字）・4 バイト文字・エスケープの要る文字でも、ゲームの状態は 64KB の半分に収まる', () => {
  const ten = Array.from({ length: 10 }, (_, i) => ({ id: `${i}`.padStart(MAX_ID_LEN, 'x'), name: '𠮷'.repeat(5) }));
  for (const fill of ['𠮷', '"', '\\']) {
    let s = init(ten, 1.8e12, {}, { seen: TOPICS.map((t) => t.id) });
    while (s.phase !== 'over') {
      if (s.phase === 'write') for (const [i, p] of ten.entries()) s = reduce(s, { type: 'write', round: s.round, text: String.fromCodePoint(0x20000 + i) + fill.repeat(ANSWER_MAX - 1) }, p.id, s.until - 1);
      s = tick(s);
    }
    expect(s.log).toHaveLength(6);
    expect(bytes(s)).toBeLessThan(MAX_STATE_BYTES / 2);
  }
  expect(CHAT_MAX_LEN).toBe(200); // チャット側の上限が変わったら、部屋全体の大きさ（match-room.test.ts）も見直す
});

describe('部屋（疑似ネットワークに攻撃者を入れる）', () => {
  const stateOf = (p: SimPeer) => p.engine.getSnapshot().state as RoomState;
  const gameOf = (p: SimPeer) => stateOf(p).game!.state as MatchState;

  const attacked = () => {
    const room = createSimRoom({ ids: ['a', 'b', 'c'] });
    room.settle(ROOM_TIMINGS.OFFLINE_AFTER_MS + 1000);
    const link: Link = room.sim.node('evil').linkFactory(ROOM_CODE, { onOpen: () => {}, onDown: () => {}, onMessage: () => {} });
    room.settle(100);
    const host = room.peers.a.engine;
    const start = () => {
      host.dispatch({ type: 'selectGame', gameId: 'match' });
      host.dispatch({ type: 'startGame', online: ['a', 'b', 'c'] });
      room.settle(500);
    };
    // ホストは a のまま、世代を 1 つ上げた偽の状態を 1 通送る（R-02 の攻撃）
    const forge = (patch: (s: RoomState) => RoomState) => {
      const cur = stateOf(room.peers.a);
      link.send({ v: 2, t: 'state', from: 'evil', sentAt: 0, state: { ...patch(cur), epoch: cur.epoch + 1 } });
      room.settle(500);
    };
    const forgeGame = (state: unknown) => forge((s) => ({ ...s, game: { ...s.game!, state } }));
    return { room, link, host, start, forge, forgeGame };
  };

  it('（許容 R-01）他人の ID で答えを書き換えられるが、本人が書き直せば戻る', () => {
    const { room, link, start } = attacked();
    start();
    room.peers.b.engine.dispatch({ type: 'game', action: { type: 'write', round: 1, text: '本物' } });
    room.settle(500);
    link.send({ v: 2, t: 'action', from: 'b', seq: 500, action: { type: 'game', action: { type: 'write', round: 1, text: '偽物' } } });
    room.settle(500);
    expect(gameOf(room.peers.a).answers.b).toBe('偽物');
    room.peers.b.engine.dispatch({ type: 'game', action: { type: 'write', round: 1, text: '本物' } });
    room.settle(500);
    expect(gameOf(room.peers.a).answers.b).toBe('本物');
  });

  it('壊れたゲームの状態を採用させられても、部屋は止まらず、ホストがロビーに戻して遊び直せる', () => {
    const { room, host, start, forgeGame } = attacked();
    start();
    const good = gameOf(room.peers.a);
    // until を数にしておくのは、仮想時計が NaN のタイマーを扱えないため（本番の setTimeout は NaN を即時として扱う）
    for (const broken of [null, { until: 0 }, { ...good, topics: [] }, { ...good, round: 99, until: 0 }, { ...good, phase: 'constructor', until: 0 }, { ...good, seen: { length: 1e9 } }]) {
      forgeGame(broken);
      expect(stateOf(room.peers.a).game!.state).not.toEqual(good);
      room.settle(2000);
      host.dispatch({ type: 'endGame' });
      room.settle(500);
      expect(stateOf(room.peers.c).game).toBeNull();
      start();
      expect(gameOf(room.peers.c)).toMatchObject({ round: 1, phase: 'write', hp: BOSS_HP });
    }
  });

  it('全問を「出題済み」と偽られても、重ならない 6 問が出る', () => {
    const { room, start, forge } = attacked();
    forge((s) => ({ ...s, seen: { match: [...TOPICS.map((t) => t.id), '__proto__', 'nope'] } }));
    start();
    const { topics } = gameOf(room.peers.c);
    expect(new Set(topics.map((t) => t.id)).size).toBe(6);
    expect(topics.every((t) => TOPICS.some((x) => x.id === t.id && x.q === t.q))).toBe(true);
  });

  // 対応：match の reduce の先頭で order が 10 人を超える状態を無視する
  it('SEC-12：参加者の並びを水増しした偽の状態 1 通で、ホストに重い計算をさせられない', () => {
    const { room, start, forgeGame } = attacked();
    start();
    forgeGame({ ...gameOf(room.peers.a), order: Array.from({ length: 50 }, () => 'a'), answers: { a: 'い' }, until: 0 });
    room.settle(2000);
    const ids = gameOf(room.peers.a).groups.flatMap((g) => g.ids);
    expect(ids.length).toBeLessThanOrEqual(10);
  });
});

it('チャットを制御文字で埋めると部屋の状態は 64KB を超えるが、受信側は採用でき、部屋は止まらない（一致ゲーム以前からの性質）', () => {
  const room: RoomState = {
    ...createRoom(ROOM_CODE, { id: 'a', name: 'A' }, 'match'),
    chat: Array.from({ length: 60 }, (_, i) => ({ id: `a_${i}_0`, by: 'a', name: 'A', text: '\u0001'.repeat(CHAT_MAX_LEN), at: i })),
  };
  expect(bytes(room)).toBeGreaterThan(MAX_STATE_BYTES);
  expect(parseRoomState(JSON.parse(JSON.stringify(room)), ROOM_CODE)).toEqual(room);
});
