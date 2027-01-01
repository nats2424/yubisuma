// 「遅刻寸前、エレベーター」「収集車、もう来てる」「寝る直前、蚊が1匹」（Issue #67）：いつでも解けること・でたらめな操作では通らないこと・
// 勝負ステージで人と CPU の点が比べられること
import { afterEach, describe, expect, it } from 'vitest';
import { decideCpu } from '../games/cpu';
import { CPU_TUNING } from '../games/cpu/tuning';
import { microMeta, startMicroRound, type PlayResult } from '../games/micro/core';
import { quickScore } from '../games/micro/scene-logic';
import * as Q from '../games/micro/scene-quick-logic';
import { TUNING } from '../games/micro/tuning';
import { rng, setRandomSource } from '../games/random';
import * as rush from '../games/rush/logic';

const IDS = ['elevator', 'sort', 'shoot'] as const;
type Id = (typeof IDS)[number];
const FINISH = { elevator: Q.elevatorFinishMs, sort: Q.sortFinishMs, shoot: Q.shootFinishMs };
const SPEEDS = [1, 1.15, 1.45, 1.75, TUNING.speed.max];
const SEEDS = Array.from({ length: 200 }, (_, i) => i * 7919 + 1);
const durationOf = (id: Id, speed: number) => Math.round(TUNING.micro[id].baseMs / speed);
const each = (fn: (seed: number, speed: number) => void) => {
  for (const speed of SPEEDS) for (const seed of SEEDS) fn(seed, speed);
};

it('出る失敗の理由には、それぞれ専用の結末がある', () => {
  expect(Object.keys(microMeta('elevator').scene!.ng).sort()).toEqual(['ghost', 'late', 'shut']);
  for (const id of ['sort', 'shoot']) expect(Object.keys(microMeta(id).scene!.ng).sort(), id).toEqual(['late', 'wrong']);
});

it('遅刻寸前、エレベーター：友だちとおばけが必ず両方来る。ボタンの位置が入れ替わるのは速くなってから', () => {
  const places = new Set<boolean>();
  each((seed, speed) => {
    const visitors = Q.elevatorVisitors(seed, speed);
    expect(visitors).toEqual(Q.elevatorVisitors(seed, speed));
    expect(new Set(visitors.map((v) => v.who)).size).toBe(2);
    for (const v of visitors) {
      expect(Q.elevatorOk(v, v.who === 'friend' ? 'open' : 'close')).toBe(true);
      expect(Q.elevatorOk(v, v.who === 'friend' ? 'close' : 'open')).toBe(false);
      if (speed < TUNING.micro.elevator.params.swapFromSpeed) expect(v.openLeft).toBe(true);
      places.add(v.openLeft);
    }
    // 1 人に 0.35 秒かけて押しても間に合う
    expect(Q.elevatorFinishMs(seed, speed, 350)).toBeLessThan(durationOf('elevator', speed));
  });
  expect(places.size).toBe(2);
});

describe('収集車、もう来てる', () => {
  it('両方のゴミ箱を必ず使い、同じゴミは出ない。片側へはらい続けても通らない', () => {
    each((seed, speed) => {
      const { left, items } = Q.sortQuestion(seed, speed);
      expect(new Set(items).size).toBe(items.length);
      for (const dir of ['left', 'right'] as const) expect(items.every((k) => Q.sortOk(left, k, dir))).toBe(false);
      for (const k of items) expect(Q.sortOk(left, k, 'left')).not.toBe(Q.sortOk(left, k, 'right'));
    });
    expect(Q.sortQuestion(1, 1).items).toHaveLength(3);
    expect(Q.sortQuestion(1, TUNING.speed.max).items).toHaveLength(4);
  });

  it('指を置いただけ・少しのふるえでは決まらず、横に動いた向きで決まる', () => {
    expect(Q.sortDir(50, 50)).toBeNull();
    expect(Q.sortDir(50, 60)).toBeNull();
    expect(Q.sortDir(50, 63)).toBe('right');
    expect(Q.sortDir(50, 37)).toBe('left');
  });
});

describe('寝る直前、蚊が1匹', () => {
  it('当たる機会が 2 回以上あり、始まってすぐの連射では当たらない', () => {
    each((seed, speed) => {
      const end = durationOf('shoot', speed) - Q.SHOOT_FLIGHT_MS;
      let windows = 0;
      let prev = false;
      for (let t = 0; t <= end; t += 5) {
        const hit = Q.shotHits(seed, t, speed);
        if (hit && !prev) windows++;
        prev = hit;
      }
      expect(windows).toBeGreaterThanOrEqual(2);
      expect(Q.shotHits(seed, 0, speed)).toBe(false);
    });
  });

  it('ねらいの目安：点が丸（当たりの幅）に入っている間に撃てば必ず当たり、外なら当たらない', () => {
    const { radius } = TUNING.micro.shoot.params;
    each((seed, speed) => {
      for (let t = 0; t <= durationOf('shoot', speed); t += 40) {
        const aim = Q.shootAim(seed, t, speed);
        expect(aim.ok).toBe(Q.shotHits(seed, t, speed));
        expect(Math.abs(aim.x - Q.SHOOT_X) <= radius).toBe(aim.ok);
        // 点は、スプレーが届く時刻の蚊の位置そのもの
        expect(aim.x).toBe(Q.mosquitoX(seed, t + Q.SHOOT_FLIGHT_MS, speed));
      }
    });
  });

  it('最初の速さなら、点が丸に入ったのを見てから 0.3 秒遅れて撃っても当たる。蚊そのものが真ん中に来てから撃つと外れる', () => {
    for (const seed of SEEDS) {
      let t = 0;
      while (!Q.shootAim(seed, t, 1).ok) t += 5;
      expect(Q.shotHits(seed, t + 300, 1), `seed ${seed}`).toBe(true);
      while (Math.abs(Q.mosquitoX(seed, t, 1) - Q.SHOOT_X) > 1) t += 5;
      expect(Q.shotHits(seed, t, 1), `seed ${seed}`).toBe(false);
    }
  });

  it('蚊の頭は進むほうを向く', () => {
    each((seed, speed) => {
      for (const t of [0, 300, 1100, 2000]) {
        const moved = Q.mosquitoX(seed, t + 1, speed) - Q.mosquitoX(seed, t, speed);
        expect(Q.mosquitoGoesRight(seed, t, speed)).toBe(moved > 0);
      }
    });
  });

  it('CPU の点に使う「撃つ時刻」は、ねらう時間のあとで、本当に当たる時刻', () => {
    each((seed, speed) => {
      for (const pace of [300, 500, 900]) {
        const t = Q.shootFinishMs(seed, speed, pace);
        expect(t).toBeGreaterThanOrEqual(pace);
        expect(Q.shotHits(seed, t, speed), `seed ${seed} ×${speed} ${pace}`).toBe(true);
      }
    });
  });
});

describe('勝負ステージの CPU の点', () => {
  afterEach(() => setRandomSource(null));
  const players = ['a', 'b', 'c'].map((id) => ({ id, name: id }));
  const cpu = { id: 'a', name: 'a', tier: 'normal' as const };
  // 決まった出題・倍率で、CPU がクリアしたときの点（失敗は 0 点）
  const cpuScores = (id: Id, seed: number, speed: number, n: number): number[] => {
    const s: rush.RushState = { ...rush.init(players, 0), stage: 4, kind: 'duel', round: { ...startMicroRound(id, 0, speed), seed } };
    const out: number[] = [];
    for (let i = 0; i < n; i++) {
      const plan = decideCpu('rush', s, cpu, { reactionMedianMs: null, rushClearRate: null }, 0);
      const r = (plan!.action as { result: PlayResult }).result;
      if (r.success) out.push(r.score);
      else expect(r.score).toBe(0);
    }
    return out;
  };

  it.each(IDS)('%s：人と同じ「残り時間」の点で、どの速さでも時間内に終わり、人なみの速さの上限を超えない', (id) => {
    setRandomSource(rng(5));
    const { success, paceMs } = CPU_TUNING.rush.score.byMicro[id];
    each((seed, speed) => {
      const duration = durationOf(id, speed);
      for (const score of cpuScores(id, seed, speed, 2)) {
        expect(Number.isInteger(score)).toBe(true);
        // +1：倍率は丸めた制限時間から戻すので、1 点だけずれることがある
        expect(score, `seed ${seed} ×${speed}`).toBeGreaterThan(1);
        expect(score, `seed ${seed} ×${speed}`).toBeLessThanOrEqual(quickScore(duration, FINISH[id](seed, speed, paceMs![0])) + 1);
        if (speed === 1) {
          expect(score, `seed ${seed}`).toBeGreaterThanOrEqual(success[0]);
          expect(score, `seed ${seed}`).toBeLessThanOrEqual(success[1]);
        }
      }
    });
  });

  it.each(IDS)('%s：まん中の速さの人は、CPU と 1 対 1 で勝ったり負けたりする', (id) => {
    setRandomSource(rng(7));
    const [fast, slow] = CPU_TUNING.rush.score.byMicro[id].paceMs!;
    let win = 0;
    let n = 0;
    each((seed, speed) => {
      const human = FINISH[id](seed, speed, (fast + slow) / 2);
      for (const score of cpuScores(id, seed, speed, 1)) {
        n++;
        if (quickScore(durationOf(id, speed), human) >= score) win++;
      }
    });
    expect(win / n).toBeGreaterThan(0.2);
    expect(win / n).toBeLessThan(0.9);
  });
});
