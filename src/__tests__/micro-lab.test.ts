// 試作ミニゲーム（Issue #67）：出題がいつでも解けること・まぐれや連打で通らないこと・本番に混ざらないこと
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { UserConfig } from 'vite';
import viteConfig from '../../vite.config';
import { MICRO_IDS } from '../games/micro/core';
import { GROW_PATH } from '../games/micro/lab/art';
import { CHORE_META } from '../games/micro/lab/chore-logic';
import * as L from '../games/micro/lab/logic';
import { LAB_COMPONENTS } from '../games/micro/lab/registry';
import { bySpeed, LAB_TUNING, labSpeed, type LabId } from '../games/micro/lab/tuning';
import { MICRO_COMPONENTS } from '../games/micro/registry';
import { TUNING, validateTuning } from '../games/micro/tuning';

const SPEEDS = [1, 1.15, 1.45, 1.75, TUNING.speed.max];
const SEEDS = Array.from({ length: 200 }, (_, i) => i * 7919 + 1);
const durationOf = (id: LabId, speed: number) => Math.round(LAB_TUNING[id].baseMs / speed);
const each = (fn: (seed: number, speed: number) => void) => {
  for (const speed of SPEEDS) for (const seed of SEEDS) fn(seed, speed);
};

// SVG の道（M・L・Q・Z だけ）を細かい多角形にして、面積の重心を求める
const centroid = (d: string) => {
  const pts: { x: number; y: number }[] = [];
  for (const [, cmd, body] of d.matchAll(/([MLQZ])([^MLQZ]*)/g)) {
    const n = (body.match(/-?[\d.]+/g) ?? []).map(Number);
    if (cmd === 'Q') {
      for (let i = 0; i < n.length; i += 4) {
        const p = pts[pts.length - 1];
        for (let k = 1; k <= 20; k++) {
          const t = k / 20;
          const q = (a: number, b: number, c: number) => a * (1 - t) ** 2 + 2 * b * t * (1 - t) + c * t ** 2;
          pts.push({ x: q(p.x, n[i], n[i + 2]), y: q(p.y, n[i + 1], n[i + 3]) });
        }
      }
    } else for (let i = 0; i < n.length; i += 2) pts.push({ x: n[i], y: n[i + 1] });
  }
  let area = 0;
  let x = 0;
  let y = 0;
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length];
    const cross = p.x * q.y - q.x * p.y;
    area += cross;
    x += (p.x + q.x) * cross;
    y += (p.y + q.y) * cross;
  });
  return { x: x / (3 * area), y: y / (3 * area) };
};

describe('試作の置き場所', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('20 種あり、本番の出題（ラッシュ・ひとり用）には 1 つも混ざっていない', () => {
    const ids = Object.keys(LAB_TUNING);
    expect(ids).toHaveLength(20);
    expect([...L.LAB_META, ...CHORE_META].map((m) => m.id).sort()).toEqual([...ids].sort());
    expect(Object.keys(LAB_COMPONENTS).sort()).toEqual([...ids].sort());
    for (const id of ids) {
      expect(MICRO_IDS).not.toContain(id);
      expect(Object.keys(MICRO_COMPONENTS)).not.toContain(id);
    }
  });

  it('アプリの側から試作を読み込んでいない', () => {
    const sources = import.meta.glob<string>(['../**/*.{ts,tsx}', '!./**', '!../games/micro/lab/**'], { query: '?raw', import: 'default', eager: true });
    expect(Object.keys(sources).length).toBeGreaterThan(20);
    const hits = Object.entries(sources).filter(([, code]) => /['"][^'"]*\/lab(\/|['"])/.test(code));
    expect(hits.map(([p]) => p)).toEqual([]);
  });

  it('lab.html は main 以外の枝のプレビューだけに入る（枝の名前が分からなければ入れない）', () => {
    const inputFor = (branch: string) => {
      vi.stubEnv('CF_PAGES_BRANCH', branch);
      const make = viteConfig as unknown as (e: { mode: string; command: 'build' }) => UserConfig;
      return make({ mode: 'production', command: 'build' }).build?.rolldownOptions?.input;
    };
    expect(inputFor('main')).toEqual(['index.html']);
    expect(inputFor('')).toEqual(['index.html']);
    expect(inputFor('claude/issue-67')).toEqual(['index.html', 'lab.html']);
  });
});

describe('調整値', () => {
  it('本番と同じ妥当性の決まり（最高速度でも 2 秒以上など）を満たす', () => {
    expect(validateTuning({ ...TUNING, micro: LAB_TUNING })).toEqual([]);
  });

  it('制限時間から倍率を逆算できる（範囲の外は 1〜上限に丸める）', () => {
    expect(labSpeed('pour', LAB_TUNING.pour.baseMs)).toBe(1);
    expect(labSpeed('pour', LAB_TUNING.pour.baseMs / 1.5)).toBeCloseTo(1.5);
    expect(labSpeed('pour', 1)).toBe(TUNING.speed.max);
    expect(labSpeed('pour', 0)).toBe(TUNING.speed.max);
    expect(labSpeed('pour', 99999)).toBe(1);
    expect(bySpeed(3, 5, 1)).toBe(3);
    expect(bySpeed(3, 5, TUNING.speed.max)).toBe(5);
  });
});

describe('長押しの 3 種', () => {
  it('線まで注げ：線に届くまでの時間は制限時間に余裕を持って収まり、あふれたら失敗', () => {
    each((seed, speed) => {
      const target = L.pourTarget(seed);
      const ms = (target / 100) * (LAB_TUNING.pour.params.fillMs / speed);
      expect(L.pourOk(L.pourLevel(ms, speed), target)).toBe(true);
      expect(ms).toBeLessThan(durationOf('pour', speed) * 0.6);
      expect(L.pourOk(0, target)).toBe(false);
    });
    expect(L.pourOk(100.1, 97)).toBe(false);
  });

  it('点線に合わせろ：点線の大きさを必ず通り、押さない・押しっぱなしでは失敗', () => {
    each((seed, speed) => {
      const { target } = L.growQuestion(seed);
      const limit = durationOf('grow', speed) * 0.6;
      let okMs = 0;
      for (let ms = 0; ms <= limit; ms += 5) if (L.growOk(L.growScale(ms, speed), target)) okMs += 5;
      // 指を離せる幅（狙える時間）。人の細かい操作で狙える長さが残っていること
      expect(okMs).toBeGreaterThanOrEqual(100);
      expect(L.growOk(L.growScale(0, speed), target)).toBe(false);
      expect(L.growOk(L.growScale(99999, speed), target)).toBe(false);
    });
  });

  it('点線に合わせろ：拡大の中心は、どの形でも重心にある（絵が点線の中心から片寄って育たない）', () => {
    for (const shape of L.GROW_SHAPES) {
      const c = centroid(GROW_PATH[shape]);
      expect(Math.abs(c.x - L.GROW_CENTER[shape].x), shape).toBeLessThan(0.5);
      expect(Math.abs(c.y - L.GROW_CENTER[shape].y), shape).toBeLessThan(0.5);
    }
  });

  it('見られたら止まれ：案内は、押していなければ「長押しで進む」、押していれば「離すと止まる」。危ないときは離す側だけを出す', () => {
    expect(L.darumaCue('away', false)).toBe('長押しで進む');
    expect(L.darumaCue('away', true)).toBe('離すと止まる');
    for (const phase of ['warn', 'watch'] as const) {
      expect(L.darumaCue(phase, true)).toBe('離して！');
      expect(L.darumaCue(phase, false)).toBe('まだ押さない');
    }
    const hint = L.LAB_META.find((m) => m.id === 'daruma')?.hint;
    expect(hint).toContain('長押しで進む');
    expect(hint).toContain('離すと止まる');
  });

  // 反応の遅れ（ミリ秒）を持つ人のまねで最後まで遊ぶ
  const playDaruma = (seed: number, speed: number, holdAt: (spans: L.DarumaSpan[], t: number) => boolean) => {
    const duration = durationOf('daruma', speed);
    const spans = L.darumaSpans(seed, duration, speed);
    let run = L.DARUMA_START;
    for (let t = 16; t <= duration; t += 16) {
      run = L.stepDaruma(run, holdAt(spans, t), t, spans);
      if (run.caught) return 'caught';
      if (L.darumaProgress(run, speed) >= 1) return 'goal';
    }
    return 'timeup';
  };

  it('見られたら止まれ：反応が 0.2 秒遅れる人でも、どの速さでもゴールできる', () => {
    each((seed, speed) => {
      expect(playDaruma(seed, speed, (spans, t) => t > 200 && L.darumaSpanAt(spans, t - 200).phase === 'away'), `seed ${seed} ×${speed}`).toBe('goal');
    });
  });

  it('見られたら止まれ：押しっぱなしは必ず捕まり、押さなければ進まない', () => {
    each((seed, speed) => {
      expect(playDaruma(seed, speed, () => true)).toBe('caught');
      expect(playDaruma(seed, speed, () => false)).toBe('timeup');
    });
  });

  it('見られたら止まれ：コマ落ちで見ている時間をまたいでも、押していれば捕まる', () => {
    const spans = L.darumaSpans(1, 5000, 1);
    expect(L.stepDaruma(L.DARUMA_START, true, spans[2].to + 10, spans).caught).toBe(true);
    // 時間が戻っても状態は変わらない
    const run = { at: 500, moved: 100, caught: false };
    expect(L.stepDaruma(run, true, 400, spans)).toBe(run);
  });
});

describe('タップの 6 種', () => {
  it('小さい順：数字は重ならず、位置もぶつからない。順番どおりだけが正解', () => {
    each((seed, speed) => {
      const tiles = L.orderTiles(seed, speed);
      expect(new Set(tiles.map((t) => t.n)).size).toBe(tiles.length);
      for (const a of tiles) {
        expect(a.x).toBeGreaterThan(12);
        expect(a.x).toBeLessThan(88);
        expect(a.y).toBeGreaterThan(20);
        expect(a.y).toBeLessThan(88);
        for (const b of tiles) if (a !== b) expect(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))).toBeGreaterThanOrEqual(21);
      }
      const sorted = tiles.map((t) => t.n).sort((a, b) => a - b);
      sorted.forEach((n, i) => {
        expect(L.isNextInOrder(tiles, sorted.slice(0, i), n)).toBe(true);
        if (i + 1 < sorted.length) expect(L.isNextInOrder(tiles, sorted.slice(0, i), sorted[i + 1])).toBe(false);
      });
    });
    expect(L.orderTiles(1, 1)).toHaveLength(LAB_TUNING.order.params.countMin);
    expect(L.orderTiles(1, TUNING.speed.max)).toHaveLength(LAB_TUNING.order.params.countMax);
  });

  it('光った順：同じ場所は続かず、出した順に光り、答える時間が残る', () => {
    each((seed, speed) => {
      const seq = L.memorySequence(seed);
      seq.forEach((p, i) => expect(p).not.toBe(seq[i - 1]));
      const seen: number[] = [];
      let prev: number | null = null;
      for (let t = 0; t < L.memoryShowMs(speed); t += 4) {
        const lit = L.memoryLitAt(seq, t, speed);
        if (lit !== null && lit !== prev) seen.push(lit);
        prev = lit;
      }
      expect(seen).toEqual(seq);
      expect(L.memoryLitAt(seq, L.memoryShowMs(speed) + 1, speed)).toBeNull();
      // 1 回のタップに 0.4 秒かかっても間に合う
      expect(durationOf('memory', speed) - L.memoryShowMs(speed)).toBeGreaterThan(seq.length * 400);
    });
  });

  it('重なったら押せ：拍どおりなら全部成功、連打や無操作では通らない。最後の拍まで制限時間に収まる', () => {
    each((seed, speed) => {
      const beats = L.ringBeats(seed, speed);
      const end = durationOf('ring', speed);
      expect(beats[beats.length - 1].at + LAB_TUNING.ring.params.toleranceMs).toBeLessThan(end);
      expect(L.ringHits(L.judgeRing(beats, beats.map((b) => b.at + 60), end))).toBe(beats.length);
      const spam = Array.from({ length: Math.floor(end / 100) }, (_, i) => i * 100);
      expect(L.ringHits(L.judgeRing(beats, spam, end))).toBeLessThan(L.RING_NEED);
      expect(L.judgeRing(beats, [], end).every((m) => m === 'miss')).toBe(true);
      expect(L.judgeRing(beats, [], 0).every((m) => m === null)).toBe(true);
    });
  });

  it('どっちの数：同じ数は出ず、答えはお題どおり。「小さいほう」は速くなってから', () => {
    const asks = new Set<string>();
    each((seed, speed) => {
      for (const q of L.biggerQuestions(seed, speed)) {
        const [a, b] = q.nums;
        expect(a).not.toBe(b);
        for (const n of q.nums) expect(n >= 10 && n <= 99).toBe(true);
        expect(q.nums[L.biggerAnswer(q)]).toBe(q.ask === 'big' ? Math.max(a, b) : Math.min(a, b));
        if (speed < LAB_TUNING.bigger.params.flipFromSpeed) expect(q.ask).toBe('big');
        asks.add(q.ask);
      }
    });
    expect([...asks].sort()).toEqual(['big', 'small']);
  });

  it('影はどれ：正解は 1 つだけ。速くなると違いが 1 か所になる', () => {
    each((seed, speed) => {
      const q = L.shadowQuestion(seed, speed);
      const diffs = q.options.map((o) => L.critterDiff(o, q.base));
      expect(diffs.filter((d) => d === 0)).toHaveLength(1);
      expect(diffs[q.answer]).toBe(0);
      expect(new Set(q.options.map((o) => JSON.stringify(o))).size).toBe(q.options.length);
      const wrong = diffs.filter((_, i) => i !== q.answer);
      if (speed >= LAB_TUNING.shadow.params.nearFromSpeed) expect(wrong.every((d) => d === 1)).toBe(true);
      else expect(wrong.every((d) => d >= 2)).toBe(true);
    });
    expect(L.shadowQuestion(1, 1).options).toHaveLength(3);
    expect(L.shadowQuestion(1, TUNING.speed.max).options).toHaveLength(4);
  });

  it('撃ち落とせ：当たる機会が 2 回以上あり、始まってすぐの連射では当たらない', () => {
    each((seed, speed) => {
      const end = durationOf('shoot', speed) - L.SHOOT_FLIGHT_MS;
      let windows = 0;
      let prev = false;
      for (let t = 0; t <= end; t += 5) {
        const hit = L.shotHits(seed, t, speed);
        if (hit && !prev) windows++;
        prev = hit;
      }
      expect(windows).toBeGreaterThanOrEqual(2);
      expect(L.shotHits(seed, 0, speed)).toBe(false);
    });
  });
});

describe('こすれ', () => {
  const W = 300;
  const H = 333;
  it('4 往復ぶんこすれば最高速度でも足り、1 回なぞるだけでは足りない', () => {
    const rows = [0.14, 0.38, 0.62, 0.86].map((k) => k * H);
    const all = new Set(rows.flatMap((y) => L.wipedCells({ x: 0, y }, { x: W, y }, W, H)));
    const total = L.WIPE_COLS * L.WIPE_ROWS;
    expect(all.size / total).toBeGreaterThanOrEqual(L.wipeNeed(TUNING.speed.max));
    expect(L.wipedCells({ x: 0, y: H / 2 }, { x: W, y: H / 2 }, W, H).length / total).toBeLessThan(L.wipeNeed(1));
  });

  it('動かさずに触っただけでも、その周りだけが拭ける', () => {
    const cells = L.wipedCells({ x: W / 2, y: H / 2 }, { x: W / 2, y: H / 2 }, W, H);
    expect(cells.length).toBeGreaterThan(0);
    expect(cells.length).toBeLessThan((L.WIPE_COLS * L.WIPE_ROWS) / 4);
  });
});

it('同じ seed なら全員同じ問題になる', () => {
  each((seed, speed) => {
    expect(L.orderTiles(seed, speed)).toEqual(L.orderTiles(seed, speed));
    expect(L.ringBeats(seed, speed)).toEqual(L.ringBeats(seed, speed));
    expect(L.shadowQuestion(seed, speed)).toEqual(L.shadowQuestion(seed, speed));
    expect(L.biggerQuestions(seed, speed)).toEqual(L.biggerQuestions(seed, speed));
  });
});
