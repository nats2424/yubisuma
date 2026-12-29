// 場面つきのミニゲーム（Issue #67）：いつでも解けること・まぐれで通らないこと・結末が起きたことと合うこと・
// 勝負ステージで人と CPU の点が比べられること
import { afterEach, describe, expect, it } from 'vitest';
import { decideCpu } from '../games/cpu';
import { CPU_TUNING } from '../games/cpu/tuning';
import { MICRO_META, microMeta, roundSpeed, soloVerdictMs, startMicroRound, type PlayResult, type Why } from '../games/micro/core';
import { MICRO_COMPONENTS } from '../games/micro/registry';
import { FACE_CENTER, FACE_PATH, hasPanel } from '../games/micro/scene-art';
import * as L from '../games/micro/scene-logic';
import { TUNING } from '../games/micro/tuning';
import { rng, setRandomSource } from '../games/random';
import * as rush from '../games/rush/logic';

// 2026-12-29 に足した 5 種（#91）。はじめからある 10 種は、下の「はじめからある 10 種」で確かめる
const SCENE_IDS = ['daruma', 'pour', 'flip', 'grow', 'wipe'] as const;
type SceneId = (typeof SCENE_IDS)[number];
const SPEEDS = [1, 1.15, 1.45, 1.75, TUNING.speed.max];
const SEEDS = Array.from({ length: 200 }, (_, i) => i * 7919 + 1);
const durationOf = (id: SceneId, speed: number) => Math.round(TUNING.micro[id].baseMs / speed);
const each = (fn: (seed: number, speed: number) => void) => {
  for (const speed of SPEEDS) for (const seed of SEEDS) fn(seed, speed);
};
const metas = MICRO_META.filter((m) => m.scene);
const endings = metas.flatMap((m) => [m.scene!.ok, ...Object.values(m.scene!.ng)]);

afterEach(() => setRandomSource(null));

describe('場面の言葉', () => {
  it('15 種すべてが場面つきで、部品とコマの絵がある（命令形と混ざらない。D-108）', () => {
    expect(metas).toHaveLength(15);
    expect(metas).toEqual(MICRO_META);
    for (const m of metas) {
      expect(MICRO_COMPONENTS[m.id], m.id).toBeDefined();
      expect(hasPanel(m.id), m.id).toBe(true);
    }
  });

  it('一言・遊び方・結末に、命令形と「ミス」「クリア」を使わない', () => {
    for (const text of [...metas.flatMap((m) => [m.title, m.hint]), ...endings]) expect(text).not.toMatch(/[ろれせけめげえ]！|ミス|クリア/);
  });

  it('時刻と場所は 15 種で重ならない（1 日の流れになる）', () => {
    for (const m of metas) expect(m.scene!.clock, m.id).toMatch(/^\d{1,2}:\d{2}$/);
    expect(new Set(metas.map((m) => m.scene!.clock)).size).toBe(15);
    expect(new Set(metas.map((m) => m.scene!.place)).size).toBe(15);
  });

  it('遊び方の字幕は、360px の 1 行に収まる長さ（19 文字）', () => {
    for (const m of metas) expect(m.hint.length, m.hint).toBeLessThanOrEqual(19);
  });

  it('一言と結末は 2 拍。360px の 1 行（結末 14 文字）・縦書きの 1 列（1 列目 7 文字、字下げする 2 列目 6 文字）に収まる長さ', () => {
    for (const text of [...metas.map((m) => m.title), ...endings]) {
      expect(text.split('、'), text).toHaveLength(2);
      expect(L.beats(text).join('')).toBe(text);
      for (const b of L.beats(text)) expect(b.length, text).toBeGreaterThan(0);
    }
    for (const m of metas) {
      const [first, second] = L.beats(m.title);
      expect(first.length, m.title).toBeLessThanOrEqual(7);
      expect(second.length, m.title).toBeLessThanOrEqual(6);
    }
    for (const e of endings) expect(e.length, e).toBeLessThanOrEqual(14);
    expect(new Set(endings).size).toBe(endings.length);
  });

  it('縦書きでは半角の数字を全角にする', () => {
    expect(L.tategaki('料理待ち、3分')).toBe('料理待ち、３分');
  });

  it('失敗は理由ごとに言い分け、書いていない理由なら時間切れの結末にする', () => {
    const flip = microMeta('flip').scene!;
    const ng = (why?: Why): PlayResult => ({ score: 0, success: false, why });
    expect(L.endingOf(flip, { score: 1, success: true })).toBe('料理、お店の味');
    expect(L.endingOf(flip, ng('burnt'))).toBe('料理、焦げた');
    expect(L.endingOf(flip, ng('raw'))).toBe('料理、中が生');
    expect(L.endingOf(flip, ng('seen'))).toBe(flip.ng.late);
    expect(L.endingOf(flip, ng())).toBe(flip.ng.late);
  });

  it('ひとり用では、結末を読む分だけ次へ進むのを待つ', () => {
    for (const m of metas) expect(soloVerdictMs(m.id)).toBe(TUNING.scene.endingMs);
    // 後半（「焦げた」）が出てから読む時間が、どちらの画面でも 1 秒以上ある
    expect(TUNING.scene.endingMs - TUNING.scene.beatMs).toBeGreaterThanOrEqual(1000);
    expect(TUNING.rush.verdictMs - TUNING.scene.beatMs).toBeGreaterThanOrEqual(1000);
  });
});

it('倍率はラウンドの制限時間から出す（遅れて開いた人だけ速くならない）。速くならないゲームは 1', () => {
  for (const speed of SPEEDS) expect(roundSpeed(startMicroRound('daruma', 0, speed))).toBeCloseTo(speed, 2);
  expect(roundSpeed(startMicroRound('timing', 0, 2))).toBe(1);
  expect(roundSpeed({ ...startMicroRound('daruma', 0), duration: 0 })).toBe(TUNING.speed.max);
});

// 場面を付ける前（#91 まで）の式をそのまま書き写したもの。成否とスコアが 1 点も変わっていないことを確かめる
describe('はじめからある 10 種：成否とスコアは場面を付ける前と同じ', () => {
  const same = (r: PlayResult, score: number, success: boolean) => {
    expect({ score: r.score, success: r.success }).toEqual({ score, success });
    // 失敗には必ず理由が付き、成功には付かない
    expect(r.why !== undefined).toBe(!success);
  };
  const upTo = (n: number, step = 1) => Array.from({ length: Math.floor(n / step) + 1 }, (_, i) => i * step);

  it('連打・タッチ・よけろ', () => {
    for (const speed of SPEEDS) {
      const d = Math.round(5000 / speed);
      for (const n of upTo(40)) same(L.judgeMash(n, d), n, n >= Math.round((d / 1000) * 5));
    }
    for (const n of upTo(12)) for (const hits of upTo(n)) same(L.judgeWhack(hits, n), hits, hits >= Math.ceil(n * 0.6));
    same(L.judgeDodge(null, 6000), 6000, true);
    same(L.judgeDodge(1234.5, 6000), 1235, false);
  });

  it('止めろ：水のほうで止めたか、熱湯のほうで止めたかを言い分ける', () => {
    for (const zone of [15, 40, 75]) {
      for (const pos of upTo(100, 0.5)) {
        const dist = Math.abs(pos - (zone + 6));
        const r = L.judgeStop(pos, zone);
        same(r, Math.max(0, Math.round(1000 - dist * 20)), dist <= 6);
        if (!r.success) expect(r.why).toBe(pos < zone ? 'under' : 'over');
      }
    }
  });

  it('ふくらませろ：割れた・足りないまま止めた・時間切れを言い分ける', () => {
    for (const limit of [12, 20, 28]) {
      for (const taps of upTo(limit + 1)) {
        for (const byStop of [true, false]) same(L.judgeBalloon(taps, limit, byStop), taps > limit ? 0 : taps * 10, taps <= limit && taps >= 10);
      }
    }
    expect([L.judgeBalloon(13, 12, true), L.judgeBalloon(9, 12, true), L.judgeBalloon(9, 12, false)].map((r) => r.why)).toEqual(['over', 'under', 'late']);
  });

  it('かぞえろ・仲間はずれ：残り時間が点。多い・少ないを言い分ける', () => {
    for (const elapsed of [1600, 3000.4, 5999.9]) {
      same(L.judgeCount(7, 7, 6000, elapsed), Math.max(1, Math.round(6000 - elapsed)), true);
      same(L.judgeOdd(true, 6000, elapsed), Math.max(1, Math.round(6000 - elapsed)), true);
    }
    same(L.judgeCount(6, 7, 6000, 2000), 0, false);
    same(L.judgeOdd(false, 6000, 2000), 0, false);
    expect([L.judgeCount(6, 7, 6000, 0).why, L.judgeCount(9, 7, 6000, 0).why, L.judgeOdd(false, 6000, 0).why]).toEqual(['under', 'over', 'wrong']);
  });

  it('文字の色・計算：まちがえたか、時間が足りなかったかを言い分ける', () => {
    for (const correct of upTo(8)) {
      for (const miss of upTo(8)) {
        same(L.judgeColor(correct, miss), Math.max(0, correct - miss), correct >= 3 && miss <= 0);
        same(L.judgeMath(correct, miss), Math.max(0, correct - miss), correct >= 3 && correct > miss);
      }
    }
    for (const judge of [L.judgeColor, L.judgeMath]) expect([judge(2, 0).why, judge(2, 3).why]).toEqual(['late', 'wrong']);
  });

  it('3秒ぴったり：早ければ「冷たい」、遅ければ時間切れと同じ「チーン」', () => {
    for (const ms of upTo(6000, 10)) {
      const diff = Math.abs(ms - 3000);
      const r = L.judgeTiming(ms);
      same(r, Math.max(0, Math.round(3000 - diff)), diff <= 250);
      if (!r.success) expect(r.why).toBe(ms < 3000 ? 'under' : 'late');
    }
  });

  it('出る理由には、それぞれ専用の結末がある（時間切れの文で代用しない）', () => {
    const reasons: Record<string, Why[]> = {
      mash: ['late'],
      stop: ['late', 'under', 'over'],
      whack: ['late'],
      dodge: ['late'],
      balloon: ['late', 'under', 'over'],
      count: ['late', 'under', 'over'],
      color: ['late', 'wrong'],
      math: ['late', 'wrong'],
      odd: ['late', 'wrong'],
      timing: ['late', 'under'],
    };
    for (const [id, whys] of Object.entries(reasons)) expect(Object.keys(microMeta(id).scene!.ng).sort(), id).toEqual([...whys].sort());
  });
});

describe('定時、そっと帰る', () => {
  // 反応の遅れを持つ人のまねで最後まで遊ぶ
  const play = (seed: number, speed: number, holdAt: (spans: L.DarumaSpan[], t: number) => boolean) => {
    const spans = L.darumaSpans(seed, speed);
    let run = L.DARUMA_START;
    for (let t = 4; t <= durationOf('daruma', speed); t += 4) {
      run = L.stepDaruma(run, holdAt(spans, t), t, spans);
      if (run.caught) return 'caught';
      if (L.darumaProgress(run, speed) >= 1) return t;
    }
    return 'timeup';
  };
  const reacting = (ms: number) => (spans: L.DarumaSpan[], t: number) => t > ms && L.darumaSpanAt(spans, t - ms).phase === 'away';

  it('反応が 0.2 秒遅れる人でも、どの速さでも帰れる。その時刻は CPU の点数の計算と同じ', () => {
    let same = 0;
    each((seed, speed) => {
      const at = play(seed, speed, reacting(200));
      expect(typeof at, `seed ${seed} ×${speed}`).toBe('number');
      if (Math.abs((at as number) - L.darumaFinishMs(seed, speed, 200)!) < 20) same++;
    });
    // コマ（4ms）の刻みで出口にわずかに届かず、次の機会まで待つ出題がまれにある
    expect(same / (SEEDS.length * SPEEDS.length)).toBeGreaterThan(0.98);
  });

  it('押しっぱなしは必ず見つかり、押さなければ進まない', () => {
    each((seed, speed) => {
      expect(play(seed, speed, () => true)).toBe('caught');
      expect(play(seed, speed, () => false)).toBe('timeup');
    });
  });

  it('コマ落ちで見ている時間をまたいでも、押していれば見つかる', () => {
    const spans = L.darumaSpans(1, 1);
    expect(L.stepDaruma(L.DARUMA_START, true, spans[2].to + 10, spans).caught).toBe(true);
    const run = { at: 500, moved: 100, caught: false };
    expect(L.stepDaruma(run, true, 400, spans)).toBe(run);
  });

  it('案内は、進める・離すのどちらをすればよいかを出す', () => {
    expect(L.darumaCue('away', false)).toBe('長押しで進む');
    expect(L.darumaCue('away', true)).toBe('離すと止まる');
    for (const phase of ['warn', 'watch'] as const) {
      expect(L.darumaCue(phase, true)).toBe('離して！');
      expect(L.darumaCue(phase, false)).toBe('まだ押さない');
    }
  });
});

describe('お昼は、カップ麺', () => {
  it('線に届くまでの時間は制限時間に余裕を持って収まる', () => {
    each((seed, speed) => {
      const target = L.pourTarget(seed);
      const ms = (target / 100) * (TUNING.micro.pour.params.fillMs / speed);
      expect(L.judgePour(L.pourLevel(ms, speed), target)).toEqual({ score: 1000, success: true });
      expect(ms).toBeLessThan(durationOf('pour', speed) * 0.6);
    });
  });

  it('触っていない・足りない・多い・あふれたを区別する', () => {
    expect([0, 40, 80, 101].map((level) => L.judgePour(level, 60).why)).toEqual(['late', 'under', 'over', 'spill']);
  });
});

describe('料理待ち、3分', () => {
  it('きつね色になってから 0.25 秒遅れても、どの速さでも両面焼ける', () => {
    each((seed, speed) => {
      for (const cook of L.flipCookMs(seed)) {
        expect(L.bakedGrade(L.bakedRatio(0, cook, speed))).toBe('raw');
        expect(L.bakedGrade(L.bakedRatio(cook, cook, speed))).toBe('burnt');
        let ms = 0;
        while (L.bakedGrade(L.bakedRatio(ms, cook, speed)) === 'raw') ms += 2;
        expect(L.bakedGrade(L.bakedRatio(ms + 250, cook, speed)), `seed ${seed} ×${speed}`).toBe('good');
      }
      expect(L.flipFinishMs(seed, speed, 250)).toBeLessThan(durationOf('flip', speed));
    });
  });
});

describe('証明写真、一発勝負', () => {
  it('点線の大きさを必ず通り、押さない・押しっぱなしでは失敗', () => {
    each((seed, speed) => {
      const target = L.growTarget(seed);
      let okMs = 0;
      for (let ms = 0; ms <= durationOf('grow', speed) * 0.6; ms += 5) if (L.judgeGrow(L.growScale(ms, speed), target).success) okMs += 5;
      // 指を離せる幅。人の細かい操作で狙える長さが残っていること
      expect(okMs).toBeGreaterThanOrEqual(100);
      expect(L.judgeGrow(L.growScale(0, speed), target).why).toBe('late');
      expect(L.judgeGrow(L.growScale(99999, speed), target).why).toBe('over');
    });
    expect(L.judgeGrow(0.5, 0.8).why).toBe('under');
  });

  it('拡大の中心は顔の重心にある（顔が点線の中心から片寄って大きくならない）', () => {
    const c = centroid(FACE_PATH);
    expect(Math.abs(c.x - FACE_CENTER.x)).toBeLessThan(0.5);
    expect(Math.abs(c.y - FACE_CENTER.y)).toBeLessThan(0.5);
  });
});

describe('電車、いまどこ？', () => {
  const W = 300;
  const H = 333;
  const total = L.WIPE_COLS * L.WIPE_ROWS;
  it('4 往復ぶんこすれば最高速度でも足り、1 回なぞるだけでは足りない', () => {
    const rows = [0.14, 0.38, 0.62, 0.86].map((k) => k * H);
    const all = new Set(rows.flatMap((y) => L.wipedCells({ x: 0, y }, { x: W, y }, W, H)));
    expect(all.size / total).toBeGreaterThanOrEqual(L.wipeNeed(TUNING.speed.max));
    expect(L.wipedCells({ x: 0, y: H / 2 }, { x: W, y: H / 2 }, W, H).length / total).toBeLessThan(L.wipeNeed(1));
  });

  it('必要な割合は、倍率 1 で needStartRatio、最高速度で needEndRatio', () => {
    expect(L.wipeNeed(1)).toBe(TUNING.micro.wipe.params.needStartRatio);
    expect(L.wipeNeed(TUNING.speed.max)).toBeCloseTo(TUNING.micro.wipe.params.needEndRatio);
  });
});

describe('スコア', () => {
  it('正確さの 2 種は「止めろ！」と同じく、ぴったりで 1000、許容ぎりぎりで 880', () => {
    const { tolerance: p } = TUNING.micro.pour.params;
    const { tolerance: g } = TUNING.micro.grow.params;
    expect([0, p / 2, p].map((d) => L.judgePour(60 + d, 60).score)).toEqual([1000, 940, 880]);
    expect(L.judgeGrow(0.8, 0.8).score).toBe(1000);
    expect(L.judgeGrow(0.8 - g * 0.999, 0.8).score).toBe(880);
    for (const id of ['pour', 'grow'] as const) expect(CPU_TUNING.rush.score.byMicro[id].success).toEqual(CPU_TUNING.rush.score.byMicro.stop.success);
  });

  const cpu = { id: 'a', name: 'a', tier: 'normal' as const };
  const players = ['a', 'b', 'c'].map((id) => ({ id, name: id }));
  // 決まった出題・倍率で、CPU が成功したときの点を集める
  const cpuScores = (id: SceneId, seed: number, speed: number, n: number): number[] => {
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

  it('5 種とも CPU の点の目安があり、倍率 1 の点はその幅に入る', () => {
    setRandomSource(rng(5));
    for (const id of SCENE_IDS) {
      const range = CPU_TUNING.rush.score.byMicro[id];
      expect(range, id).toBeDefined();
      for (const seed of SEEDS) {
        for (const score of cpuScores(id, seed, 1, 3)) {
          expect(Number.isInteger(score)).toBe(true);
          expect(score, `${id} seed ${seed}`).toBeGreaterThanOrEqual(range.success[0]);
          expect(score, `${id} seed ${seed}`).toBeLessThanOrEqual(range.success[1]);
        }
      }
    }
  });

  it('CPU は人には出せない点を取らない（どの速さ・どの出題でも、反応の遅れがない人の点を超えない）', () => {
    setRandomSource(rng(6));
    const best = {
      daruma: (seed: number, speed: number) => L.darumaFinishMs(seed, speed, 0)!,
      flip: (seed: number, speed: number) => L.flipFinishMs(seed, speed, 0),
    };
    for (const id of ['daruma', 'flip'] as const) {
      each((seed, speed) => {
        const duration = durationOf(id, speed);
        for (const score of cpuScores(id, seed, speed, 2)) {
          expect(score, `${id} seed ${seed} ×${speed}`).toBeLessThan(L.quickScore(duration, best[id](seed, speed)));
          expect(score, `${id} seed ${seed} ×${speed}`).toBeGreaterThan(1);
        }
      });
    }
    // 拭く速さは人なみなので、制限時間に比例して縮める
    for (const speed of SPEEDS) for (const score of cpuScores('wipe', 1, speed, 200)) expect(score).toBeLessThanOrEqual(Math.round(3200 / speed) + 1);
  });

  it('反応が 0.2 秒の人は、CPU と 1 対 1 の勝負で勝ったり負けたりする（daruma・flip）', () => {
    setRandomSource(rng(7));
    for (const id of ['daruma', 'flip'] as const) {
      const finish = id === 'daruma' ? L.darumaFinishMs : L.flipFinishMs;
      let win = 0;
      let n = 0;
      each((seed, speed) => {
        for (const score of cpuScores(id, seed, speed, 1)) {
          n++;
          if (L.quickScore(durationOf(id, speed), finish(seed, speed, 200)!) >= score) win++;
        }
      });
      expect(win / n, id).toBeGreaterThan(0.4);
      expect(win / n, id).toBeLessThan(0.9);
    }
  });
});

// SVG の道（M・L・Q・Z だけ）を細かい多角形にして、面積の重心を求める
function centroid(d: string) {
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
}
