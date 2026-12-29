// CPU の操作を出す係（おためし部屋と、オンラインの部屋のホストで共通）。
// 状態が変わるたびに CPU ごとの局面を見て、新しい局面なら 1 回だけ判断してタイマーを張る。
// 局面が変わったら前の局面の予定は取り消す（遅れて届いた古い操作を次の局面に入れないため）。
// 通信・Supabase・React に依存しない。操作は apply で呼び元に返し、呼び元が reduceRoom に「CPU の ID の操作」として入れる
// （人間と同じ { type: 'game' } なので、参加者でない・局面違いは reduce が捨てる）
import { cpuKey, decideCpu, estimateSkill, type CpuPlan, type CpuProfile } from '../games/cpu';
import { CPU_TUNING, type CpuTuning } from '../games/cpu/tuning';
import type { Clock } from '../lib/clock';
import type { RoomState } from './logic';

type Entry = { key: string | null; plan: CpuPlan; cancel: (() => void) | null };

export type CpuDriverDeps = {
  clock: Clock; // タイマー用（ローカル時計）
  now: () => number; // ゲームの時刻（ルーム共通時計。おためしでは clock.now と同じ）
  apply: (cpuId: string, action: unknown) => void;
  tuning?: CpuTuning;
};

export class CpuDriver {
  private readonly entries = new Map<string, Entry>();
  private last: { game: NonNullable<RoomState['game']>; cpus: readonly CpuProfile[]; human: string } | null = null;

  constructor(private readonly d: CpuDriverDeps) {}

  // 今の局面に合わせる。cpus が空・game が null なら、予定をすべて取り消す。
  // human は腕前を見積もる人間の ID（本物の部屋ではホスト自身）
  update(game: RoomState['game'], cpus: readonly CpuProfile[], human: string): void {
    if (!game || cpus.length === 0) {
      this.reset();
      return;
    }
    this.last = { game, cpus, human };
    // 外れた CPU の予定は残さない
    for (const [id, e] of this.entries) {
      if (!cpus.some((c) => c.id === id)) {
        e.cancel?.();
        this.entries.delete(id);
      }
    }
    const now = this.d.now();
    const t = this.d.tuning ?? CPU_TUNING;
    for (const cpu of cpus) {
      const raw = cpuKey(game.id, game.state, cpu);
      // 「もう一度」で同じ局面名が続いても判断し直すよう、ゲームの開始時刻を含める
      const key = raw !== null ? `${game.startedAt}:${raw}` : null;
      const prev = this.entries.get(cpu.id);
      if (prev && prev.key === key) continue;
      prev?.cancel?.();
      const plan = key !== null ? decideCpu(game.id, game.state, cpu, estimateSkill(game.id, game.state, human), now, t) : null;
      const e: Entry = { key, plan, cancel: null };
      this.entries.set(cpu.id, e);
      this.arm(cpu.id, e);
    }
  }

  // タイマーを全部止める（判断は残す。rearm で続きから張り直せる）
  stop(): void {
    for (const e of this.entries.values()) {
      e.cancel?.();
      e.cancel = null;
    }
  }

  // 判断も捨てる。ホストでなくなったとき用（次にホストになったら、その時点の局面から判断し直す）
  reset(): void {
    this.stop();
    this.entries.clear();
    this.last = null;
  }

  // タブ復帰：タイマーを張り直す（予定時刻を過ぎていれば遅れ 0 で実行）。張り直しの前に進んでいた局面も拾う
  rearm(): void {
    for (const [id, e] of this.entries) {
      e.cancel?.();
      e.cancel = null;
      this.arm(id, e);
    }
    if (this.last) this.update(this.last.game, this.last.cpus, this.last.human);
  }

  private arm(id: string, e: Entry): void {
    const plan = e.plan;
    if (!plan) return;
    e.cancel = this.d.clock.setTimeout(
      () => {
        e.cancel = null;
        e.plan = null;
        if (this.entries.get(id) !== e) return;
        this.d.apply(id, plan.action);
      },
      Math.max(0, plan.at - this.d.now()),
    );
  }
}
