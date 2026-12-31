// おためし部屋（J-37）の TrialRoom の通し・早い終わり方・AC-T9（通信しない）のテスト（設計 docs/dev/02-architecture.md §15.7 ③⑤）。
// 時計は SimClock（を包んだテスト用の時計）、乱数は setRandomSource(rng(seed))。実時間・Date.now・vi.useFakeTimers は使わない
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { trialStopped, withTrialStop } from '../games/cpu/rush';
import { CPU_TIERS, CPU_TUNING, type CpuTuning } from '../games/cpu/tuning';
import { rng, setRandomSource } from '../games/random';
import type { ReactionState } from '../games/reaction/logic';
import { GAMES } from '../games/registry';
import { TUNING } from '../games/micro/tuning';
import * as rush from '../games/rush/logic';
import type { GameDef } from '../games/types';
import type { Clock } from '../lib/clock';
import type { RoomAction } from '../room/logic';
import { assignCpuIds, isTrialGame, TrialRoom, trialHandle, trialRank, trialRegistry, type TrialGameId } from '../room/trialRoom';
import { SimClock } from './sim/network';
import { attachHuman, HUMANS, runTrialGame } from './sim/trialHuman';

// 残っている予約の数を数え、dropping の間は期限が来たタイマーを黙って捨てる時計（裏のタブでタイマーが動かなかった状態を作る）
class TestClock implements Clock {
  readonly sim = new SimClock();
  live = 0;
  dropping = false;
  now() {
    return this.sim.now();
  }
  setTimeout(fn: () => void, ms: number) {
    this.live++;
    let done = false;
    const cancel = this.sim.setTimeout(() => {
      if (done) return;
      done = true;
      this.live--;
      if (!this.dropping) fn();
    }, ms);
    return () => {
      if (!done) {
        done = true;
        this.live--;
      }
      cancel();
    };
  }
  advance(ms: number) {
    this.sim.advance(ms);
  }
}

const ME = 'p_me';
const make = (gameId: TrialGameId, clock: Clock, extra: { name?: string; me?: string; tuning?: CpuTuning } = {}) =>
  new TrialRoom({ gameId, me: extra.me ?? ME, name: extra.name ?? '', clock, tuning: extra.tuning });

const gameOf = (room: TrialRoom) => room.getSnapshot().state.game;

beforeEach(() => setRandomSource(rng(37)));
afterEach(() => setRandomSource(null));

describe('部屋の組み立て', () => {
  it('人間 1 人＋CPU 3 人。CPU の ID は cpuIds にだけあり、名前は段ごとの既定。名前が空なら「あなた」', () => {
    const room = make('reaction', new SimClock());
    const s = room.getSnapshot();
    expect(s.status).toBe('ready');
    expect(s.connection).toBe('connected');
    expect(s.isHost).toBe(true);
    expect(s.state.players).toHaveLength(4);
    expect(s.state.hostId).toBe(ME);
    expect(s.state.selectedGame).toBe('reaction');
    expect(s.state.players[0]).toEqual({ id: ME, name: 'あなた' });
    expect([...room.cpuIds].sort()).toEqual(['cpu-1', 'cpu-2', 'cpu-3']);
    expect([...s.online].sort()).toEqual([ME, 'cpu-1', 'cpu-2', 'cpu-3'].sort());
    const names = s.state.players.filter((p) => room.cpuIds.has(p.id)).map((p) => p.name).sort();
    expect(names).toEqual([CPU_TUNING.names.fast[0], CPU_TUNING.names.normal[0], CPU_TUNING.names.slow[0]].sort());
    // CPU の印は RoomState に入らない（players は id と name だけ）
    for (const p of s.state.players) expect(Object.keys(p).sort()).toEqual(['id', 'name']);
  });

  it('人間の名前が CPU の名前と同じなら予備の名前に替える。ID が重なれば番号をずらす', () => {
    const room = make('rush', new SimClock(), { name: CPU_TUNING.names.fast[0], me: 'cpu-2' });
    const names = room.getSnapshot().state.players.map((p) => p.name);
    expect(new Set(names).size).toBe(4);
    expect(names.filter((n) => n === CPU_TUNING.names.fast[0])).toHaveLength(1);
    expect([...room.cpuIds]).toEqual(['cpu-1', 'cpu-3', 'cpu-4']);
    expect(assignCpuIds('p_x', 3)).toEqual(['cpu-1', 'cpu-2', 'cpu-3']);
  });

  it('メンバーの並び（参加順）は毎回同じとは限らない', () => {
    const orders = new Set<string>();
    for (let i = 0; i < 20; i++) orders.add(make('reaction', new SimClock()).getSnapshot().state.players.map((p) => p.name).join(','));
    expect(orders.size).toBeGreaterThan(1);
  });

  it('isTrialGame：反射神経・ラッシュ・クイズ・ブラフ・一致だけ（継承プロパティの名前も拾わない）', () => {
    expect(isTrialGame('reaction')).toBe(true);
    expect(isTrialGame('rush')).toBe(true);
    expect(isTrialGame('quiz')).toBe(true);
    expect(isTrialGame('bluff')).toBe(true);
    expect(isTrialGame('match')).toBe(true);
    for (const id of ['wordwolf', 'majority', 'daifugo', 'wolf', '__proto__', 'constructor', '']) expect(isTrialGame(id)).toBe(false);
  });

  it('登録：反射神経・クイズ・ブラフ・一致は本物と同じ定義、ラッシュは reduce だけを包んだもの（ルール文・View・schedule・init は同じ）', () => {
    const reg = trialRegistry(ME);
    expect(reg.reaction).toBe(GAMES.reaction);
    expect(reg.quiz).toBe(GAMES.quiz);
    expect(reg.bluff).toBe(GAMES.bluff);
    expect(reg.match).toBe(GAMES.match);
    expect(reg.rush).not.toBe(GAMES.rush);
    for (const k of ['id', 'name', 'rules', 'View', 'schedule', 'init', 'isOver', 'options', 'minPlayers', 'maxPlayers'] as const) {
      expect(reg.rush[k]).toBe(GAMES.rush[k]);
    }
    expect(reg.rush.reduce).not.toBe(GAMES.rush.reduce);
    expect(Object.keys(reg).sort()).toEqual(['bluff', 'match', 'quiz', 'reaction', 'rush']);
  });
});

describe('cpuTiers（CPU の ID → 強さ）', () => {
  it('キーは cpuIds と同じで、強さは cpus の段どおり。名前が予備に替わっても変わらない', () => {
    const room = make('reaction', new SimClock());
    expect([...room.cpuTiers.keys()].sort()).toEqual([...room.cpuIds].sort());
    for (const c of room.cpus) expect(room.cpuTiers.get(c.id)).toBe(c.tier);
    expect(new Set(room.cpuTiers.values())).toEqual(new Set(CPU_TIERS.slice(0, CPU_TUNING.count)));
    expect(room.cpuTiers.has(ME)).toBe(false);
    // 人間が CPU の既定名を名乗っても、強さは ID で引くので人間には付かない
    const clash = new TrialRoom({ gameId: 'reaction', me: ME, name: CPU_TUNING.names.fast[0], clock: new SimClock() });
    expect(clash.cpuTiers.has(ME)).toBe(false);
    for (const c of clash.cpus) expect(clash.cpuTiers.get(c.id)).toBe(c.tier);
  });

  it('同じ部屋なら handle を作り直しても同じ参照（画面の useMemo が再計算しない）', () => {
    const room = make('rush', new SimClock());
    expect(trialHandle(room, room.getSnapshot(), ME).cpuTiers).toBe(trialHandle(room, room.getSnapshot(), ME).cpuTiers);
  });
});

describe('TrialRoom の通し', () => {
  it('反射神経：人間が何もしなくても 5 ラウンド最後まで進み over。CPU の操作が reduceRoom を通って結果に入る', () => {
    const clock = new TestClock();
    const room = make('reaction', clock);
    room.start();
    room.dispatch({ type: 'startGame', online: [] });
    const g0 = gameOf(room)!;
    expect(g0.players.map((p) => p.id).sort()).toEqual([ME, 'cpu-1', 'cpu-2', 'cpu-3'].sort());
    for (let i = 0; i < 120 && trialRank(room.getSnapshot().state, ME) === null; i++) clock.advance(1000);
    const s = gameOf(room)!.state as ReactionState;
    expect(s.phase).toBe('over');
    expect(s.history).toHaveLength(5);
    // 人間は全部押し忘れ（1000ms × 5）
    expect(s.history.every((r) => r[ME] === 'miss')).toBe(true);
    // CPU は押している（数値のタイムが少なくとも 1 つある）
    const cpuTimes = s.history.flatMap((r) => [...room.cpuIds].map((id) => r[id])).filter((o) => typeof o === 'number');
    expect(cpuTimes.length).toBeGreaterThan(5);
    expect(trialRank(room.getSnapshot().state, ME)).not.toBeNull();
    room.dispose();
    expect(clock.live).toBe(0);
  });

  it('ラッシュ：人間が脱落したら、結果の表示（resultMs）の後に over（CPU が生きていても続けない）', () => {
    const clock = new TestClock();
    const room = make('rush', clock);
    let deadAt: number | null = null;
    let overAt: number | null = null;
    room.subscribe(() => {
      const s = gameOf(room)?.state as rush.RushState | undefined;
      if (!s) return;
      if (deadAt === null && s.phase === 'result' && s.lives[ME] === 0) deadAt = clock.now();
      if (overAt === null && s.phase === 'over') overAt = clock.now();
    });
    room.start();
    room.dispatch({ type: 'startGame', online: [] });
    for (let i = 0; i < 300 && overAt === null; i++) clock.advance(1000);
    const s = gameOf(room)!.state as rush.RushState;
    expect(s.phase).toBe('over');
    expect(s.stage).toBe(TUNING.lives.default); // 何も送らないので毎ステージ失敗
    expect(overAt! - deadAt!).toBe(TUNING.rush.resultMs);
    expect(rush.alive(s).length).toBeGreaterThan(0);
    // 生きている CPU は全員人間より上（脱落済みの CPU とはクリア数しだい）
    expect(trialRank(room.getSnapshot().state, ME)).toBeGreaterThan(rush.alive(s).length);
    room.dispose();
  });

  it('ラッシュ：CPU が全員脱落し、人間が順位でも 1 位なら「優勝」で over', () => {
    const weak: CpuTuning = JSON.parse(JSON.stringify(CPU_TUNING)) as CpuTuning;
    weak.rush.baseSuccess = { fast: 0, normal: 0, slow: 0 };
    weak.rush.minSuccess = weak.rush.maxSuccess = 0;
    weak.adapt.enabled = false;
    const clock = new SimClock();
    const room = make('rush', clock, { tuning: weak });
    attachHuman(room, clock, ME, 'rush', { ...HUMANS.normal, rush: { successAt: () => 1, submitRatio: 0.5 } });
    room.start();
    room.dispatch({ type: 'startGame', online: [] });
    for (let i = 0; i < 300 && trialRank(room.getSnapshot().state, ME) === null; i++) clock.advance(1000);
    const s = gameOf(room)!.state as rush.RushState;
    expect(s.phase).toBe('over');
    expect(s.stage).toBe(TUNING.lives.default);
    expect(rush.alive(s)).toEqual([ME]);
    expect(trialRank(room.getSnapshot().state, ME)).toBe(1);
  });

  it('runTrialGame（シミュレーションの駆動）でも全部のゲームが終わる', () => {
    expect(runTrialGame(new SimClock(), 'bluff', HUMANS.normal).rank).not.toBeNull();
    expect(runTrialGame(new SimClock(), 'quiz', HUMANS.normal).rank).not.toBeNull();
    expect(runTrialGame(new SimClock(), 'reaction', HUMANS.normal).rank).not.toBeNull();
    expect(runTrialGame(new SimClock(), 'rush', HUMANS.normal).rank).not.toBeNull();
  });
});

describe('ラッシュの早い終わり方（withTrialStop）', () => {
  const base = (): rush.RushState => ({
    ...rush.init([{ id: ME, name: '人' }, { id: 'cpu-1', name: 'A' }, { id: 'cpu-2', name: 'B' }], 0),
    phase: 'result',
    stage: 10,
  });
  const next = { type: 'next' } as const;
  const wrapped = withTrialStop(GAMES.rush as GameDef<rush.RushState, rush.RushAction>, ME);

  it('① 人間のライフが 0 なら next で over', () => {
    const s = { ...base(), lives: { [ME]: 0, 'cpu-1': 2, 'cpu-2': 1 }, cleared: { [ME]: 6, 'cpu-1': 8, 'cpu-2': 7 } };
    expect(trialStopped(s, ME)).toBe(true);
    expect(wrapped.reduce(s, next, 'system', 100).phase).toBe('over');
    // 本物のラッシュなら続く
    expect(GAMES.rush.reduce(s, next, 'system', 100).phase).toBe('play');
  });

  it('② CPU が全員脱落し、人間が 1 位なら over（「優勝！」）', () => {
    const s = { ...base(), lives: { [ME]: 1, 'cpu-1': 0, 'cpu-2': 0 }, cleared: { [ME]: 7, 'cpu-1': 7, 'cpu-2': 6 } };
    // クリア数が同じでも、ライフが残っている人間が上
    expect(trialStopped(s, ME)).toBe(true);
    expect(wrapped.reduce(s, next, 'system', 100).phase).toBe('over');
    expect(trialRank({ ...stateWith(s), game: { ...stateWith(s).game!, state: { ...s, phase: 'over' } } }, ME)).toBe(1);
  });

  it('CPU が全員脱落しても人間が 2 位なら続け、1 位に並んだら over', () => {
    const behind = { ...base(), lives: { [ME]: 2, 'cpu-1': 0, 'cpu-2': 0 }, cleared: { [ME]: 5, 'cpu-1': 6, 'cpu-2': 3 } };
    expect(trialStopped(behind, ME)).toBe(false);
    const cont = wrapped.reduce(behind, next, 'system', 100);
    expect(cont.phase).toBe('play');
    expect(cont.stage).toBe(11);
    const tied = { ...behind, cleared: { ...behind.cleared, [ME]: 6 } };
    expect(trialStopped(tied, ME)).toBe(true);
    expect(wrapped.reduce(tied, next, 'system', 200).phase).toBe('over');
  });

  it('人間と最後の CPU が同時に脱落したら、本物どおり over。CPU が生きていて人間も生きていれば続く', () => {
    const both = { ...base(), lives: { [ME]: 0, 'cpu-1': 0, 'cpu-2': 0 } };
    expect(wrapped.reduce(both, next, 'system', 100).phase).toBe('over');
    const going = { ...base(), lives: { [ME]: 2, 'cpu-1': 1, 'cpu-2': 0 } };
    expect(trialStopped(going, ME)).toBe(false);
    expect(wrapped.reduce(going, next, 'system', 100).phase).toBe('play');
  });

  it('system 以外の next・play 中の next は本物の reduce に任せる（状態は変わらない）', () => {
    const s = { ...base(), lives: { [ME]: 0, 'cpu-1': 2, 'cpu-2': 1 } };
    expect(wrapped.reduce(s, next, 'cpu-1', 100)).toBe(s);
    const play = { ...s, phase: 'play' as const };
    expect(wrapped.reduce(play, next, 'system', 100)).toBe(play);
  });
});

// trialRank 用に RoomState の形へ包む
const stateWith = (s: rush.RushState) => {
  const room = make('rush', new SimClock());
  const st = room.getSnapshot().state;
  return { ...st, game: { id: 'rush', players: st.players, state: s, startedAt: 0 } };
};

describe('人間の操作と時計', () => {
  it('chat・kick・setOption・join・leave・壊れた操作は状態を変えない。start 前と dispose 後の操作も捨てる', () => {
    const clock = new TestClock();
    const room = make('rush', clock);
    const before = room.getSnapshot();
    room.dispatch({ type: 'startGame', online: [] });
    expect(room.getSnapshot()).toBe(before); // start 前
    room.start();
    const started = room.getSnapshot();
    const bad: unknown[] = [
      { type: 'chat', text: 'やあ' },
      { type: 'kick', target: 'cpu-1' },
      { type: 'setOption', key: 'lives', value: 3 },
      { type: 'join', name: 'x' },
      { type: 'leave' },
      { type: 'selectGame', gameId: 'wordwolf' },
      { type: 'selectGame', gameId: '__proto__' },
      null,
      'startGame',
      { type: 'gameSystem', action: { type: 'next' } },
    ];
    for (const a of bad) room.dispatch(a as RoomAction);
    expect(room.getSnapshot().state).toBe(started.state);
    room.dispose();
    room.dispatch({ type: 'selectGame', gameId: 'reaction' });
    expect(room.getSnapshot().state).toBe(started.state);
  });

  it('restart：同じ CPU で新しいゲーム。switchGame：ゲームを終えて別のゲームを選ぶ', () => {
    const clock = new SimClock();
    const room = make('reaction', clock);
    room.start();
    room.dispatch({ type: 'startGame', online: [] });
    const first = gameOf(room)!;
    for (let i = 0; i < 120 && trialRank(room.getSnapshot().state, ME) === null; i++) clock.advance(1000);
    room.restart();
    const second = gameOf(room)!;
    expect(second.startedAt).toBeGreaterThan(first.startedAt);
    expect(second.players).toEqual(first.players);
    expect((second.state as ReactionState).phase).toBe('ready');
    room.switchGame('rush');
    expect(gameOf(room)).toBeNull();
    expect(room.getSnapshot().state.selectedGame).toBe('rush');
    room.dispatch({ type: 'startGame', online: [] });
    expect(gameOf(room)!.id).toBe('rush');
    room.dispose();
  });

  it('resume()：裏のタブで動かなかったタイマーを張り直し、過ぎていれば遅れ 0 で実行する（AC-T12）', () => {
    const clock = new TestClock();
    const room = make('reaction', clock);
    room.start();
    room.dispatch({ type: 'startGame', online: [] });
    clock.dropping = true;
    clock.advance(20_000);
    const frozen = gameOf(room)!.state as ReactionState;
    expect(frozen.phase).toBe('ready'); // タイマーが捨てられたので進んでいない
    clock.dropping = false;
    room.resume();
    clock.advance(0);
    expect((gameOf(room)!.state as ReactionState).phase).not.toBe('ready');
    // 以後も止まらずに最後まで進む
    for (let i = 0; i < 120 && trialRank(room.getSnapshot().state, ME) === null; i++) clock.advance(1000);
    expect((gameOf(room)!.state as ReactionState).phase).toBe('over');
    room.dispose();
  });

  it('dispose() 後はタイマーが 1 つも残らない（ゲーム中に閉じても）', () => {
    for (const id of ['reaction', 'rush', 'quiz', 'bluff', 'match'] as const) {
      const clock = new TestClock();
      const room = make(id, clock);
      room.start();
      room.dispatch({ type: 'startGame', online: [] });
      clock.advance(7_000);
      expect(clock.live).toBeGreaterThan(0);
      const handle = trialHandle(room, room.getSnapshot(), ME);
      handle.leave();
      expect(clock.live).toBe(0);
      const s = room.getSnapshot().state;
      clock.advance(60_000);
      expect(room.getSnapshot().state).toBe(s);
    }
  });

  it('TrialHandle：RoomHandle と同じ形（status ready・connected・ホスト）に cpuIds・restart・switchGame を足したもの', () => {
    const room = make('rush', new SimClock());
    const h = trialHandle(room, room.getSnapshot(), ME);
    expect(h.status).toBe('ready');
    expect(h.connection).toBe('connected');
    expect(h.isHost).toBe(true);
    expect(h.me).toBe(ME);
    expect(h.state).toBe(room.getSnapshot().state);
    expect(h.cpuIds).toBe(room.cpuIds);
    expect(h.cpuTiers).toBe(room.cpuTiers);
    expect(() => h.retry()).not.toThrow();
    expect(h.now()).toBe(0);
  });
});

// ── AC-T9：おためしは通信しない ──

// おためしのソース（Trial.tsx は Client が作るまでは空のまま。できたら自動で対象に入る）
const trialSources = Object.entries(
  import.meta.glob<string>(['../room/trialRoom.ts', '../room/useTrial.ts', '../games/cpu/**/*.ts', '../components/Trial.tsx'], {
    query: '?raw',
    import: 'default',
    eager: true,
  }),
);

// import / export from / 動的 import の読み込み先をすべて取り出す
const specifiers = (code: string): string[] =>
  [...code.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)['"]([^'"]+)['"]/g)].map((m) => m[1]);

// 通信の部品・計測の読み込み先（相対パスの書き方によらず末尾で見る）
const FORBIDDEN = /(?:^|\/)(?:transport|engine|useRoom|useRoomMetrics|roomMetrics|metrics|metricsStore|analytics)(?:\.tsx?)?$|^@supabase\//;

describe('AC-T9：通信しない（静的）', () => {
  it('おためしのソースを読み込めている', () => {
    const paths = trialSources.map(([p]) => p);
    for (const p of ['../room/trialRoom.ts', '../room/useTrial.ts', '../games/cpu/index.ts', '../games/cpu/reaction.ts', '../games/cpu/rush.ts', '../games/cpu/quiz.ts', '../games/cpu/bluff.ts', '../games/cpu/match.ts', '../games/cpu/tuning.ts']) {
      expect(paths).toContain(p);
    }
  });

  it('lib/transport・room/engine・useRoom・useRoomMetrics・@supabase・計測を import しない', () => {
    const bad = trialSources.flatMap(([p, code]) => specifiers(code).filter((s) => FORBIDDEN.test(s)).map((s) => `${p} → ${s}`));
    expect(bad).toEqual([]);
    // 判定そのものが働いていることの確認
    expect(specifiers("import { createTransport } from '../lib/transport';").some((s) => FORBIDDEN.test(s))).toBe(true);
    expect(specifiers("import('./engine')").some((s) => FORBIDDEN.test(s))).toBe(true);
    expect(specifiers("import { createClient } from '@supabase/supabase-js';").some((s) => FORBIDDEN.test(s))).toBe(true);
  });

  it('CPU の判断と TrialRoom に Math.random・Date.now の直書きがない（乱数は random.ts、時刻は引数か Clock）', () => {
    const files = trialSources.filter(([p]) => p.includes('/games/cpu/') || p.endsWith('trialRoom.ts'));
    const strip = (code: string) => code.replace(/\/\/.*$/gm, '');
    expect(files.filter(([, code]) => /Math\.random|Date\.now/.test(strip(code))).map(([p]) => p)).toEqual([]);
  });
});

describe('AC-T9：通信しない（実行）', () => {
  const g = globalThis as Record<string, unknown>;
  const saved: Record<string, unknown> = {};
  let calls = 0;

  beforeEach(() => {
    calls = 0;
    // 時計の偽装ではなく、通信の入口を「呼ばれた回数を数えるだけ」のものに差し替える
    class CountingSocket {
      constructor() {
        calls++;
      }
    }
    for (const k of ['WebSocket', 'BroadcastChannel', 'EventSource', 'fetch']) saved[k] = g[k];
    g.WebSocket = CountingSocket;
    g.BroadcastChannel = CountingSocket;
    g.EventSource = CountingSocket;
    g.fetch = () => {
      calls++;
      return Promise.reject(new Error('no network'));
    };
  });
  afterEach(() => {
    for (const k of Object.keys(saved)) g[k] = saved[k];
  });

  it('TrialRoom で反射神経・ラッシュ・ブラフを 1 回ずつ最後まで遊んでも、WebSocket・BroadcastChannel・fetch を 1 回も使わない', () => {
    for (const id of ['reaction', 'rush', 'bluff'] as const) {
      const r = runTrialGame(new SimClock(), id, HUMANS.normal);
      expect(r.rank).not.toBeNull();
    }
    expect(calls).toBe(0);
  });
});
