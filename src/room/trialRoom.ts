// おためし部屋（J-37。CPU と遊ぶ）の端末の中だけのホスト（設計 docs/dev/02-architecture.md §15.1・§15.4）。
// 本物の部屋と同じ純粋関数 reduceRoom・各ゲームの reduce/schedule を回し、画面には RoomHandle と同じ形の値を渡すので、
// 本物と同じ View がそのまま動く。
// 通信の部品（lib/transport・room/engine・room/useRoom・@supabase/*）と計測を import しない。
// こうしておけば Supabase には構造上つながらない（AC-T9。src/__tests__/trial.test.ts の静的テストで import を禁じている）。
// BroadcastChannel のデモモードも使わない（同じブラウザの別タブのおためし同士が混ざらないように）
import { ranking as bluffRanking, type BluffState } from '../games/bluff/logic';
import { cpuKey, decideCpu, estimateSkill, type CpuPlan, type CpuProfile } from '../games/cpu';
import { rushAhead, withTrialStop } from '../games/cpu/rush';
import { CPU_TIERS, CPU_TUNING, type CpuTier, type CpuTuning } from '../games/cpu/tuning';
import { ranking as quizRanking, type QuizState } from '../games/quiz/logic';
import { totals, type ReactionState } from '../games/reaction/logic';
import { GAMES } from '../games/registry';
import type { RushAction, RushState } from '../games/rush/logic';
import { shuffle, type GameDef } from '../games/types';
import type { Clock } from '../lib/clock';
import { createRoom, reduceRoom, type GameRegistry, type RoomAction, type RoomState } from './logic';
import type { RoomHandle } from './types';

export const TRIAL_GAMES = ['reaction', 'rush', 'quiz', 'bluff'] as const;
export type TrialGameId = (typeof TRIAL_GAMES)[number];
// '#/trial/<id>' の判定。'__proto__' などの継承プロパティを拾わないよう、一覧との一致だけで見る
export const isTrialGame = (id: string): id is TrialGameId => (TRIAL_GAMES as readonly string[]).includes(id);

// 部屋コードは固定（画面には出さない・通信にも出ない）
export const TRIAL_CODE = 'TRIAL';
// 名前が保存されていないときの表示（07 §5.4：名前は聞かない）
export const TRIAL_DEFAULT_NAME = 'あなた';

export type TrialDeps = {
  gameId: TrialGameId;
  me: string; // 人間の ID（identity の p_…。通信には出ない）
  name: string; // 保存済みの名前。空なら「あなた」
  clock: Clock; // 本番は realClock、テストは SimClock
  games?: GameRegistry; // テストで差し替える用。省略時は trialRegistry(me)
  tuning?: CpuTuning; // テストで差し替える用。省略時は CPU_TUNING
};

export type TrialSnapshot = {
  status: 'ready';
  connection: 'connected';
  state: RoomState;
  isHost: true;
  online: Set<string>;
};

// RoomHandle と同じ形に、おためし専用の値を足したもの（types.ts の RoomHandle は変えない。CTO 確定）
export type TrialHandle = RoomHandle & {
  cpuIds: ReadonlySet<string>; // CPU の札を出す ID。CPU の印はここにしかない（RoomState には入れない）
  // CPU の ID → 強さ（アバターの絵を選ぶ）。キーは cpuIds と同じ。名前を予備に替えても絵がずれないよう、名前からは引かない
  cpuTiers: ReadonlyMap<string, CpuTier>;
  restart(): void; // 「もう一度（CPU と）」：同じ CPU で startGame
  switchGame(id: TrialGameId): void; // 「別のゲームを試す」：endGame → selectGame（「はじめる」は Client）
};

// おためしの登録：反射神経・クイズ・ブラフは本物のまま、ラッシュは早い終わり方だけを外から包む（rush/logic.ts は変えない）
export const trialRegistry = (human: string): GameRegistry => ({
  reaction: GAMES.reaction,
  rush: withTrialStop(GAMES.rush as GameDef<RushState, RushAction>, human),
  quiz: GAMES.quiz,
  bluff: GAMES.bluff,
});

// 結果の順位（1 始まり。同点は同順位＝「自分より厳密に上の人数 + 1」）。終わっていなければ null。
// 基準は View の順位と同じ：reaction は合計の少ない順（totalRanking）、rush はクリア数 → 残りライフ（ranking）、
// quiz は正解数 → 速さ（ranking）、bluff は得点（ranking）
export const trialRank = (state: RoomState, me: string): number | null => {
  const g = state.game;
  if (!g || !g.state || typeof g.state !== 'object') return null;
  if (g.id === 'reaction') {
    const s = g.state as ReactionState;
    if (s.phase !== 'over' || !Array.isArray(s.order) || !s.order.includes(me)) return null;
    const tot = totals(s);
    return 1 + s.order.filter((id) => id !== me && tot[id] < tot[me]).length;
  }
  if (g.id === 'rush') {
    const s = g.state as RushState;
    if (s.phase !== 'over' || !Array.isArray(s.order) || !s.order.includes(me)) return null;
    return 1 + rushAhead(s, me);
  }
  if (g.id === 'quiz') {
    const s = g.state as QuizState;
    if (s.phase !== 'over' || !Array.isArray(s.order)) return null;
    return quizRanking(s).find((r) => r.id === me)?.rank ?? null;
  }
  if (g.id === 'bluff') {
    const s = g.state as BluffState;
    if (s.phase !== 'over' || !Array.isArray(s.order)) return null;
    return bluffRanking(s).find((r) => r.id === me)?.rank ?? null;
  }
  return null;
};

// CPU の ID：cpu-1・cpu-2…（人間の ID と重なったら番号をずらす）。ID の形に意味は持たせない（札は cpuIds だけで決める）
export const assignCpuIds = (me: string, count: number): string[] => {
  const ids: string[] = [];
  for (let n = 1; ids.length < count; n++) {
    const id = `cpu-${n}`;
    if (id !== me) ids.push(id);
  }
  return ids;
};

// CPU の名前：段ごとの一覧の先頭。人間の名前やほかの CPU と同じなら予備に替える
export const assignCpuNames = (tiers: readonly CpuProfile['tier'][], humanName: string, t: CpuTuning = CPU_TUNING): string[] => {
  const used = new Set([humanName]);
  return tiers.map((tier) => {
    const list = t.names[tier];
    const name = list.find((n) => !used.has(n)) ?? `${list[0]}${used.size}`.slice(0, 10);
    used.add(name);
    return name;
  });
};

const hasOwn = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

// 人間が送ってよい操作。chat・kick・join・leave・setOption は捨てる（おためしでは使わない）
const ALLOWED: ReadonlySet<string> = new Set(['game', 'startGame', 'endGame', 'selectGame']);

type CpuEntry = { key: string | null; plan: CpuPlan; cancel: (() => void) | null };

export class TrialRoom {
  readonly cpuIds: ReadonlySet<string>;
  readonly cpus: readonly CpuProfile[];
  readonly cpuTiers: ReadonlyMap<string, CpuTier>;
  private readonly me: string;
  private readonly clock: Clock;
  private readonly games: GameRegistry;
  private readonly t: CpuTuning;
  private readonly everyone: Set<string>;
  private state: RoomState;
  private snap: TrialSnapshot;
  private readonly listeners = new Set<() => void>();
  private active = false;
  private cancelGame: (() => void) | null = null;
  private readonly entries = new Map<string, CpuEntry>();

  // 状態は作った時点で組み立てる（getSnapshot が最初の描画から state を返せるように）。タイマーは start() まで張らない
  constructor(deps: TrialDeps) {
    this.me = deps.me;
    this.clock = deps.clock;
    this.games = deps.games ?? trialRegistry(deps.me);
    this.t = deps.tuning ?? CPU_TUNING;
    const human = deps.name.trim().slice(0, 10) || TRIAL_DEFAULT_NAME;
    const tiers = CPU_TIERS.slice(0, this.t.count);
    const ids = assignCpuIds(deps.me, tiers.length);
    const names = assignCpuNames(tiers, human, this.t);
    this.cpus = tiers.map((tier, i) => ({ id: ids[i], tier }));
    this.cpuIds = new Set(ids);
    // 作った時点で 1 回だけ組み立てる（画面の useMemo が同じ参照で済むように）
    this.cpuTiers = new Map(this.cpus.map((c) => [c.id, c.tier]));
    const now = this.clock.now();
    let s = createRoom(TRIAL_CODE, { id: deps.me, name: human }, deps.gameId);
    // 参加順（メンバー一覧の並び）は毎回混ぜる（毎回同じ順に見えないように）
    for (const i of shuffle(tiers.map((_, k) => k))) {
      s = reduceRoom(s, { type: 'join', name: names[i] }, ids[i], now, this.games);
    }
    this.state = s;
    this.everyone = new Set(s.players.map((p) => p.id));
    this.snap = this.makeSnap();
  }

  // タイマーを動かし始める。dispose() の後にもう一度呼べば続きから動く（React の StrictMode の付け外しに耐えるため）
  start(): void {
    if (this.active) return;
    this.active = true;
    this.rearm();
    this.emit();
  }

  // タイマーを全部止める。以後の操作は捨てる
  dispose(): void {
    this.active = false;
    this.cancelGame?.();
    this.cancelGame = null;
    for (const e of this.entries.values()) {
      e.cancel?.();
      e.cancel = null;
    }
  }

  getSnapshot = (): TrialSnapshot => this.snap;

  subscribe = (l: () => void): (() => void) => {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  };

  now = (): number => this.clock.now();

  // 人間の操作。ホストとして reduceRoom に入れる
  dispatch = (action: RoomAction): void => {
    if (!this.active || !action || typeof action !== 'object' || !ALLOWED.has(action.type)) return;
    if (action.type === 'selectGame' && !(typeof action.gameId === 'string' && isTrialGame(action.gameId))) return;
    // CPU が「オンラインでない」として外されないよう、開始時のメンバーは常に全員
    const a: RoomAction = action.type === 'startGame' ? { type: 'startGame', online: [...this.everyone] } : action;
    this.apply(a, this.me);
  };

  restart = (): void => this.dispatch({ type: 'startGame', online: [] });

  switchGame = (id: TrialGameId): void => {
    if (!this.active || !isTrialGame(id)) return;
    this.apply({ type: 'endGame' }, this.me);
    this.apply({ type: 'selectGame', gameId: id }, this.me);
  };

  // タブ復帰：ゲームと CPU のタイマーを張り直す（予定時刻を過ぎていれば遅れ 0 で実行。engine の reschedule と同じ考え）
  resume = (): void => {
    if (this.active) this.rearm();
  };

  private makeSnap(): TrialSnapshot {
    return { status: 'ready', connection: 'connected', state: this.state, isHost: true, online: this.everyone };
  }

  private emit() {
    for (const l of [...this.listeners]) l();
  }

  private apply(action: RoomAction, by: string) {
    if (!this.active) return;
    const next = reduceRoom(this.state, action, by, this.clock.now(), this.games);
    if (next === this.state) return;
    // 版は本物と同じく +1（View が見ることはないが形をそろえる）
    this.state = { ...next, version: this.state.version + 1 };
    this.snap = this.makeSnap();
    this.scheduleGame();
    this.updateCpus();
    this.emit();
  }

  private rearm() {
    this.scheduleGame();
    for (const [id, e] of this.entries) {
      e.cancel?.();
      e.cancel = null;
      this.armCpu(id, e);
    }
    // 張り直しの前に局面が進んでいた分（判断していない CPU）も拾う
    this.updateCpus();
  }

  // ゲームのタイマー（def.schedule）。実行はホスト自身の gameSystem として reduceRoom に入れる
  private scheduleGame() {
    this.cancelGame?.();
    this.cancelGame = null;
    const g = this.state.game;
    if (!this.active || !g || !hasOwn(this.games, g.id)) return;
    const def = this.games[g.id];
    if (!def.schedule) return;
    let sc: ReturnType<NonNullable<typeof def.schedule>>;
    try {
      sc = def.schedule(g.state);
    } catch {
      // ゲーム側の不具合ではタイマーを張らない（画面は止めない）
      return;
    }
    if (!sc) return;
    const action: unknown = sc.action;
    this.cancelGame = this.clock.setTimeout(
      () => {
        this.cancelGame = null;
        this.apply({ type: 'gameSystem', action }, this.me);
      },
      Math.max(0, sc.at - this.clock.now()),
    );
  }

  // 状態が変わるたびに CPU ごとの局面を見て、新しい局面なら 1 回だけ判断してタイマーを張る。
  // 局面が変わったら前の局面の予定は取り消す（遅れて届いた古い操作を次の局面に入れないため）
  private updateCpus() {
    const g = this.state.game;
    const now = this.clock.now();
    for (const cpu of this.cpus) {
      const raw = g ? cpuKey(g.id, g.state, cpu) : null;
      // 「もう一度」で同じ局面名が続いても判断し直すよう、ゲームの開始時刻を含める
      const key = g && raw !== null ? `${g.startedAt}:${raw}` : null;
      const prev = this.entries.get(cpu.id);
      if (prev && prev.key === key) continue;
      prev?.cancel?.();
      const plan = g && key !== null ? decideCpu(g.id, g.state, cpu, estimateSkill(g.id, g.state, this.me), now, this.t) : null;
      const e: CpuEntry = { key, plan, cancel: null };
      this.entries.set(cpu.id, e);
      this.armCpu(cpu.id, e);
    }
  }

  private armCpu(id: string, e: CpuEntry) {
    const plan = e.plan;
    if (!this.active || !plan) return;
    e.cancel = this.clock.setTimeout(
      () => {
        e.cancel = null;
        e.plan = null;
        if (this.entries.get(id) !== e) return;
        // 人間と同じ { type: 'game' } として入れる（ルールは変えない。参加者でない・局面違いは reduce が捨てる）
        this.apply({ type: 'game', action: plan.action }, id);
      },
      Math.max(0, plan.at - this.clock.now()),
    );
  }
}

// 画面に渡す値（RoomHandle と同じ形）。status は常に 'ready'、connection は 'connected'、retry は何もしない、leave は dispose
export const trialHandle = (room: TrialRoom, snap: TrialSnapshot, me: string): TrialHandle => ({
  status: snap.status,
  connection: snap.connection,
  state: snap.state,
  me,
  isHost: snap.isHost,
  online: snap.online,
  dispatch: room.dispatch,
  now: room.now,
  leave: () => room.dispose(),
  retry: () => {},
  cpuIds: room.cpuIds,
  cpuTiers: room.cpuTiers,
  restart: room.restart,
  switchGame: room.switchGame,
});
