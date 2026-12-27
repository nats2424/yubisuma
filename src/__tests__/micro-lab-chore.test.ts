// 家事・日常アクション系の試作（Issue #67 の 2 回目）：いつでも解けること・でたらめな操作では通らないこと
import { describe, expect, it } from 'vitest';
import { MICRO_META } from '../games/micro/core';
import * as C from '../games/micro/lab/chore-logic';
import { CHORE_TUNING } from '../games/micro/lab/chore-tuning';
import { LAB_META } from '../games/micro/lab/logic';
import { TUNING } from '../games/micro/tuning';

const SPEEDS = [1, 1.15, 1.45, 1.75, TUNING.speed.max];
const SEEDS = Array.from({ length: 200 }, (_, i) => i * 7919 + 1);
const durationOf = (id: keyof typeof CHORE_TUNING, speed: number) => Math.round(CHORE_TUNING[id].baseMs / speed);
const each = (fn: (seed: number, speed: number) => void) => {
  for (const speed of SPEEDS) for (const seed of SEEDS) fn(seed, speed);
};
// 遊ぶ面の 高さ ÷ 横幅。背の低い端末・ふつうのスマホ・PC の幅
const RATIOS = [0.7, 1.1, 1.4];

it('10 種あり、題名は本番・前回の試作と重ならない。題名は 360px で 1 行に収まる 7 文字まで', () => {
  expect(C.CHORE_META.map((m) => m.id).sort()).toEqual(Object.keys(CHORE_TUNING).sort());
  expect(C.CHORE_META).toHaveLength(10);
  const titles = [...MICRO_META, ...LAB_META, ...C.CHORE_META].map((m) => m.title);
  expect(new Set(titles).size).toBe(titles.length);
  for (const m of C.CHORE_META) expect(m.title.length, m.title).toBeLessThanOrEqual(7);
});

it('同じ seed なら全員同じ問題になる', () => {
  each((seed, speed) => {
    for (const make of [C.foldSteps, C.sortQuestion, C.vacuumRoom, C.keyTurns, C.elevatorVisitors, C.changeQuestion, C.fridgeQuestion]) {
      expect(make(seed, speed)).toEqual(make(seed, speed));
    }
    expect(C.flipCookMs(seed)).toEqual(C.flipCookMs(seed));
  });
});

describe('はらう向き', () => {
  it('短い動きは向きなし。縦横の単位をそろえてから長いほうを採る', () => {
    const o = { x: 50, y: 50 };
    expect(C.swipeDir(o, { x: 55, y: 50 }, 1, 12)).toBeNull();
    expect(C.swipeDir(o, { x: 70, y: 55 }, 1, 12)).toBe('right');
    expect(C.swipeDir(o, { x: 30, y: 55 }, 1, 12)).toBe('left');
    expect(C.swipeDir(o, { x: 52, y: 30 }, 1, 12)).toBe('up');
    expect(C.swipeDir(o, { x: 52, y: 70 }, 1, 12)).toBe('down');
    // 縦長の面では、同じ % でも縦の動きのほうが実際には長い
    expect(C.swipeDir(o, { x: 65, y: 63 }, 1.4, 12)).toBe('down');
  });
});

it('たため：両そでを先に 1 回ずつ、そのあと上下にたたむ。速いと 1 回増える', () => {
  each((seed, speed) => {
    const steps = C.foldSteps(seed, speed);
    expect([...steps.slice(0, 2)].sort()).toEqual(['left', 'right']);
    expect(['up', 'down']).toContain(steps[2]);
  });
  expect(C.foldSteps(1, 1)).toHaveLength(3);
  expect(C.foldSteps(1, TUNING.speed.max)).toHaveLength(4);
});

it('重ねろ：ずれが 0.05 秒ある人でも時間内に積み終わる。出た瞬間に落とした 1 枚目は乗らない', () => {
  each((seed, speed) => {
    let t = 0;
    let below = C.STACK_BASE_X;
    for (let i = 0; i < C.stackNeed(speed); i++) {
      if (i === 0) expect(C.stackOk(C.plateX(seed, 0, 0, speed), below)).toBe(false);
      let since = 0;
      while (Math.abs(C.plateX(seed, i, since, speed) - below) > 2) since += 2;
      const x = C.plateX(seed, i, since + 50, speed);
      expect(C.stackOk(x, below), `seed ${seed} ×${speed}`).toBe(true);
      below = x;
      t += since + 50 + C.stackFallMs(speed);
    }
    expect(t).toBeLessThan(durationOf('stack', speed));
  });
});

it('分別しろ：両方のゴミ箱を必ず使い、同じゴミは出ない。片側へはらい続けても通らない', () => {
  each((seed, speed) => {
    const { left, items } = C.sortQuestion(seed, speed);
    expect(new Set(items).size).toBe(items.length);
    for (const dir of ['left', 'right'] as const) expect(items.every((k) => C.sortOk(left, k, dir))).toBe(false);
    for (const k of items) expect(C.sortOk(left, k, 'left')).not.toBe(C.sortOk(left, k, 'right'));
  });
  expect(C.sortQuestion(1, 1).items).toHaveLength(3);
  expect(C.sortQuestion(1, TUNING.speed.max).items).toHaveLength(4);
});

describe('吸いとれ', () => {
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

describe('歯をみがけ', () => {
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

describe('鍵を開けろ', () => {
  const around = (deg: number, ratio: number) => ({
    x: C.KEY_CENTER.x + 25 * Math.cos((deg * Math.PI) / 180),
    y: C.KEY_CENTER.y + (25 * Math.sin((deg * Math.PI) / 180)) / ratio,
  });

  it('指が回った角度を、画面の縦横比に関係なく測る（右回りが正）', () => {
    for (const ratio of RATIOS) {
      expect(C.turnedDeg(around(170, ratio), around(190, ratio), ratio)).toBeCloseTo(20);
      expect(C.turnedDeg(around(10, ratio), around(-10, ratio), ratio)).toBeCloseTo(-20);
    }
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

it('開？閉？：友だちとおばけが必ず両方来る。ボタンの位置が入れ替わるのは速くなってから', () => {
  const places = new Set<boolean>();
  each((seed, speed) => {
    const visitors = C.elevatorVisitors(seed, speed);
    expect(new Set(visitors.map((v) => v.who)).size).toBe(2);
    for (const v of visitors) {
      expect(C.elevatorOk(v, v.who === 'friend' ? 'open' : 'close')).toBe(true);
      expect(C.elevatorOk(v, v.who === 'friend' ? 'close' : 'open')).toBe(false);
      if (speed < CHORE_TUNING.elevator.params.swapFromSpeed) expect(v.openLeft).toBe(true);
      places.add(v.openLeft);
    }
    // 1 人に 0.35 秒かけて押しても間に合う
    expect(visitors.length * (350 + C.elevatorSettleMs(speed))).toBeLessThan(durationOf('elevator', speed));
  });
  expect(places.size).toBe(2);
});

it('お釣りは？：大きい硬貨から順に取れば必ずぴったりになる。500 円と 5 円は速くなってから', () => {
  const seen = new Set<number>();
  each((seed, speed) => {
    const q = C.changeQuestion(seed, speed);
    let left = q.target;
    const paid: number[] = [];
    q.coins
      .map((yen, i) => ({ yen, i }))
      .sort((a, b) => b.yen - a.yen)
      .forEach(({ yen, i }) => {
        if (yen > left) return;
        left -= yen;
        paid.push(i);
      });
    expect(left, `seed ${seed} ×${speed}`).toBe(0);
    expect(C.paidSum(q, paid)).toBe(q.target);
    expect(paid.length).toBeGreaterThanOrEqual(2);
    if (speed < CHORE_TUNING.change.params.wideFromSpeed) for (const yen of q.coins) expect([10, 50, 100]).toContain(yen);
    for (const yen of q.coins) seen.add(yen);
  });
  expect([...seen].sort((a, b) => a - b)).toEqual([5, 10, 50, 100, 500]);
});

describe('詰めこめ', () => {
  it('合うすき間へ運べば全部入る。すき間も食材も重ならない', () => {
    for (const ratio of RATIOS) {
      each((seed, speed) => {
        const { filled, items } = C.fridgeQuestion(seed, speed);
        const slots = [filled.slot, ...items.flatMap((it) => (it.slot ? [it.slot] : []))];
        expect(new Set(slots).size).toBe(4);
        expect(new Set([filled.food, ...items.map((it) => it.food)]).size).toBe(items.length + 1);
        let run = C.FRIDGE_START;
        items.forEach((it, i) => {
          run = C.grabFood(run, it.home, items, ratio);
          expect(run.drag).toBe(i);
          if (it.slot) run = C.dragFood(run, it.slot, items, ratio);
        });
        expect(C.fridgeFull(run, items)).toBe(true);
      });
    }
  });

  it('違うすき間・冷蔵庫に入れない物は入らない。何もない所ではつかめない', () => {
    const { items } = C.fridgeQuestion(1, TUNING.speed.max);
    const shoe = items.findIndex((it) => it.food === 'shoe');
    expect(shoe).toBeGreaterThanOrEqual(0);
    const foods = items.filter((it) => it.slot);
    for (const slot of C.FRIDGE_SLOTS) {
      expect(C.dragFood(C.grabFood(C.FRIDGE_START, items[shoe].home, items, 1.1), slot, items, 1.1).placed).toEqual([]);
    }
    expect(C.dragFood(C.grabFood(C.FRIDGE_START, foods[0].home, items, 1.1), foods[1].slot!, items, 1.1).placed).toEqual([]);
    expect(C.grabFood(C.FRIDGE_START, { x: 50, y: 5 }, items, 1.1).drag).toBeNull();
    expect(C.fridgeQuestion(1, 1).items.some((it) => it.food === 'shoe')).toBe(false);
  });
});

it('ひっくり返せ：きつね色に気づいて 0.25 秒後に押しても両面焼ける。早押し・放置は失敗', () => {
  each((seed, speed) => {
    let t = 0;
    for (const cook of C.flipCookMs(seed)) {
      expect(C.bakedGrade(C.bakedRatio(0, cook, speed))).toBe('raw');
      expect(C.bakedGrade(C.bakedRatio(cook, cook, speed))).toBe('burnt');
      let ms = 0;
      while (C.bakedGrade(C.bakedRatio(ms, cook, speed)) === 'raw') ms += 2;
      expect(C.bakedGrade(C.bakedRatio(ms + 250, cook, speed)), `seed ${seed} ×${speed}`).toBe('good');
      t += ms + 250 + C.flipAirMs(speed);
    }
    expect(t).toBeLessThan(durationOf('flip', speed));
  });
});
