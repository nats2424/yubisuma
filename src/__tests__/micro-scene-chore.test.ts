// 「来客まで、あと5分」「昼休み、あと3分」「アイス、溶けそう」「お風呂待ち、皿洗い」（Issue #67）：いつでも解けること・
// でたらめな操作では通らないこと・勝負ステージで人と CPU の点が比べられること
import { afterEach, describe, expect, it } from 'vitest';
import { decideCpu } from '../games/cpu';
import { CPU_TUNING } from '../games/cpu/tuning';
import { microMeta, startMicroRound, type PlayResult } from '../games/micro/core';
import * as C from '../games/micro/scene-chore-logic';
import { quickScore } from '../games/micro/scene-logic';
import { TUNING } from '../games/micro/tuning';
import { rng, setRandomSource } from '../games/random';
import * as rush from '../games/rush/logic';

const IDS = ['vacuum', 'brush', 'key', 'stack'] as const;
type Id = (typeof IDS)[number];
const FINISH = { vacuum: C.vacuumFinishMs, brush: C.brushFinishMs, key: C.keyFinishMs, stack: C.stackFinishMs };
const SPEEDS = [1, 1.15, 1.45, 1.75, TUNING.speed.max];
const SEEDS = Array.from({ length: 200 }, (_, i) => i * 7919 + 1);
const durationOf = (id: Id, speed: number) => Math.round(TUNING.micro[id].baseMs / speed);
const each = (fn: (seed: number, speed: number) => void) => {
  for (const speed of SPEEDS) for (const seed of SEEDS) fn(seed, speed);
};
// 遊ぶ面の 高さ ÷ 横幅。横向きのスマホ・PC・背の低い端末・ふつうのスマホ
const RATIOS = [0.33, 0.66, 0.7, 1.1, 1.4];

it('出る失敗の理由には、それぞれ専用の結末がある', () => {
  const ngOf = (id: Id) => Object.keys(microMeta(id).scene!.ng).sort();
  expect(IDS.map(ngOf)).toEqual([['late', 'sock'], ['late'], ['late'], ['broken', 'late']]);
});

describe('来客まで、あと5分', () => {
  it('どの画面の形でも、靴下に触れずに全部のほこりを吸える', () => {
    for (const ratio of RATIOS) {
      each((seed, speed) => {
        const room = C.vacuumRoom(seed, speed);
        let run = C.VACUUM_START;
        for (const d of room.dust) run = C.stepVacuum(run, d, d, room, ratio);
        expect(run.sock, `seed ${seed} ×${speed} 比 ${ratio}`).toBeNull();
        expect(run.got).toHaveLength(room.dust.length);
      });
    }
  });

  it('靴下の上を素早く通り過ぎても、吸ってつまる。つまったあとは進まない', () => {
    const room = C.vacuumRoom(1, 1);
    const s = room.socks[0];
    const run = C.stepVacuum(C.VACUUM_START, { x: 0, y: s.y }, { x: 100, y: s.y }, room, 1.1);
    expect(run.sock).toBe(0);
    expect(C.stepVacuum(run, room.dust[0], room.dust[0], room, 1.1)).toBe(run);
  });
});

describe('昼休み、あと3分', () => {
  const rub = (run: C.BrushRun, xs: number[], y: number, need: number) => xs.reduce((r, x) => C.stepBrush(r, { x, y }, need), run);

  it('往復するたびに数え、上下とも済んだら終わり', () => {
    const need = C.brushNeed(TUNING.speed.max);
    const zigzag = Array.from({ length: need + 1 }, (_, i) => (i % 2 ? 75 : 25));
    let run = rub(C.startBrush(C.BRUSH_START, { x: 25, y: 30 }), zigzag, 30, need);
    expect(run.rows).toEqual([need, 0]);
    expect(C.brushDone(run, need)).toBe(false);
    run = rub(C.startBrush(run, { x: 25, y: 80 }), zigzag, 80, need);
    expect(C.brushDone(run, need)).toBe(true);
  });

  it('同じ向きに動かし続けても 1 回。小さなふるえは数えない', () => {
    const start = C.startBrush(C.BRUSH_START, { x: 10, y: 30 });
    expect(rub(start, [30, 50, 70, 90], 30, 9).rows).toEqual([1, 0]);
    expect(rub(start, [15, 10, 16, 9, 15], 30, 9).rows).toEqual([0, 0]);
    // 端まで進んでから折り返せば、折り返した場所から数える
    expect(rub(start, [40, 90, 65], 30, 9).rows).toEqual([2, 0]);
  });
});

describe('アイス、溶けそう', () => {
  const around = (deg: number, ratio: number) => ({
    x: C.KEY_CENTER.x + 25 * Math.cos((deg * Math.PI) / 180),
    y: C.KEY_CENTER.y + (25 * Math.sin((deg * Math.PI) / 180)) / ratio,
  });

  it('指が回った角度を、画面の縦横比に関係なく測る（右回りが正）', () => {
    for (const ratio of RATIOS) {
      expect(C.turnedDeg(around(170, ratio), around(190, ratio), ratio)).toBeCloseTo(20);
      expect(C.turnedDeg(around(10, ratio), around(-10, ratio), ratio)).toBeCloseTo(-20);
    }
  });

  it('鍵穴の上をまっすぐ往復しても回ったことにならない', () => {
    expect(C.turnedDeg({ x: 20, y: 55 }, { x: 80, y: 55 }, 1)).toBe(0);
    expect(C.turnedDeg({ x: 80, y: 53 }, { x: 20, y: 53 }, 1)).toBe(0);
    expect(C.turnedDeg(C.KEY_CENTER, around(90, 1), 1)).toBe(0);
  });

  it('矢印の向きに回せば開き、逆向きでは進まない。速いと逆向きの 2 つ目が付く', () => {
    each((seed, speed) => {
      const turns = C.keyTurns(seed, speed);
      let run = C.KEY_START;
      for (const t of turns) for (let d = 0; d < t.deg; d += 10) run = C.stepKey(run, 10 * t.dir, turns);
      expect(run.stage).toBe(turns.length);
      expect(C.stepKey(run, 10, turns)).toBe(run);
      expect(C.stepKey(C.KEY_START, -90 * turns[0].dir, turns)).toEqual(C.KEY_START);
    });
    expect(C.keyTurns(1, 1)).toHaveLength(1);
    const [a, b] = C.keyTurns(1, TUNING.speed.max);
    expect(a.dir).toBe(-b.dir);
  });
});

describe('お風呂待ち、皿洗い', () => {
  // 皿が真ん中に来てから lag ミリ秒遅れてタップし続けたとき、積み終わる時刻。崩れたら null
  const play = (seed: number, speed: number, lag: number): number | null => {
    let t = 0;
    let below = C.STACK_BASE_X;
    for (let i = 0; i < C.stackNeed(speed); i++) {
      let since = 0;
      while (Math.abs(C.plateX(seed, i, since, speed) - below) > 2) since += 2;
      const x = C.plateX(seed, i, since + lag, speed);
      if (!C.stackOk(x, below)) return null;
      below = x;
      t += since + lag + C.stackFallMs(speed);
    }
    return t;
  };

  it('タップが 0.08 秒遅れて届いても、どの速さでも崩れずに時間内に積み終わる', () => {
    each((seed, speed) => {
      for (const lag of [0, 50, 80]) {
        const t = play(seed, speed, lag);
        expect(t, `seed ${seed} ×${speed} 遅れ ${lag}`).not.toBeNull();
        expect(t!).toBeLessThan(durationOf('stack', speed));
      }
    });
  });

  it('出た瞬間に落とした 1 枚目は乗らない', () => {
    each((seed, speed) => expect(C.stackOk(C.plateX(seed, 0, 0, speed), C.STACK_BASE_X)).toBe(false));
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
