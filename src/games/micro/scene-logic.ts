// 場面つきのミニゲーム（Issue #67）の出題・判定と、言葉の見せ方（純粋関数）。
// 時刻は「開始からの経過ミリ秒」を引数で受け取り、乱数は seed から作る（全員が同じ問題になる）
import { rng, type PlayResult, type Scene, type Why } from './core';
import { TUNING } from './tuning';

const MASH = TUNING.micro.mash.params;
const STOP = TUNING.micro.stop.params;
const WHACK = TUNING.micro.whack.params;
const BALLOON = TUNING.micro.balloon.params;
const COLOR = TUNING.micro.color.params;
const MATH = TUNING.micro.math.params;
const TIMING = TUNING.micro.timing.params;
const DARUMA = TUNING.micro.daruma.params;
const POUR = TUNING.micro.pour.params;
const FLIP = TUNING.micro.flip.params;
const GROW = TUNING.micro.grow.params;
const WIPE = TUNING.micro.wipe.params;

export const between = (r: () => number, min: number, max: number) => min + r() * (max - min);
// 倍率 1 のとき from、最高速度のとき to
export const bySpeed = (from: number, to: number, speed: number) => from + ((to - from) * (speed - 1)) / Math.max(0.01, TUNING.speed.max - 1);

// ---------- 結果 ----------

export const failBy = (why: Why): PlayResult => ({ score: 0, success: false, why });
export const LATE = failBy('late');

// スコアの付け方は、本番の既存のミニゲームと同じ 2 通りだけにする（勝負ステージの 1 位争いが同じ感覚になるように）。
// ① 速さ：残り時間（かぞえろ・仲間はずれと同じ）
export const quickScore = (duration: number, elapsed: number) => Math.max(1, Math.round(duration - elapsed));
// ② 正確さ：ぴったりで 1000、許容ぎりぎりで 880（止めろと同じ）
export const NEAR_SCORE_MIN = 880;
export const nearScore = (diff: number, tolerance: number) => Math.round(1000 - (1000 - NEAR_SCORE_MIN) * Math.min(1, Math.abs(diff) / tolerance));

// ---------- はじめからある 10 種（連打・止めろ・タッチ・よけろ・ふくらませろ・かぞえろ・文字の色・計算・仲間はずれ・3秒ぴったり） ----------
// 成否とスコアは場面を付ける前と同じ。足したのは、結末を言い分けるための理由（why）だけ

const judged = (score: number, success: boolean, why: Why = 'late'): PlayResult => (success ? { score, success } : { score, success, why });

export const mashTarget = (duration: number) => Math.round((duration / 1000) * MASH.tapsPerSec);
export const judgeMash = (count: number, duration: number) => judged(count, count >= mashTarget(duration));

// 針もゾーンも、面の左端からの %。zone はゾーンの左端。左が水、右が熱湯
export const judgeStop = (pos: number, zone: number): PlayResult => {
  const diff = pos - (zone + STOP.zoneWidthPct / 2);
  const dist = Math.abs(diff);
  return judged(Math.max(0, Math.round(1000 - dist * 20)), dist <= STOP.zoneWidthPct / 2, diff < 0 ? 'under' : 'over');
};

export const whackNeed = (targets: number) => Math.ceil(targets * WHACK.needRatio);
export const judgeWhack = (hits: number, targets: number) => judged(hits, hits >= whackNeed(targets));

export const judgeDodge = (hitAt: number | null, duration: number) => judged(Math.round(hitAt ?? duration), hitAt === null);

// byStop：自分で止めた（時間切れではない）
export const judgeBalloon = (taps: number, limit: number, byStop: boolean): PlayResult =>
  taps > limit ? failBy('over') : judged(taps * 10, taps >= BALLOON.minTaps, byStop ? 'under' : 'late');

export const judgeCount = (answer: number, n: number, duration: number, elapsed: number): PlayResult =>
  answer === n ? judged(quickScore(duration, elapsed), true) : failBy(answer < n ? 'under' : 'over');

export const judgeOdd = (ok: boolean, duration: number, elapsed: number): PlayResult => (ok ? judged(quickScore(duration, elapsed), true) : failBy('wrong'));

export const judgeColor = (correct: number, miss: number) =>
  judged(Math.max(0, correct - miss), correct >= COLOR.needCorrect && miss <= COLOR.maxMiss, miss > 0 ? 'wrong' : 'late');

export const judgeMath = (correct: number, miss: number) =>
  judged(Math.max(0, correct - miss), correct >= MATH.needCorrect && correct > miss, miss > 0 ? 'wrong' : 'late');

export const judgeTiming = (tappedMs: number): PlayResult => {
  const diff = Math.abs(tappedMs - TIMING.targetMs);
  return judged(Math.max(0, Math.round(TIMING.targetMs - diff)), diff <= TIMING.toleranceMs, tappedMs < TIMING.targetMs ? 'under' : 'late');
};

// ---------- 定時、そっと帰る（だるまさんがころんだ） ----------

export type DarumaPhase = 'away' | 'warn' | 'watch';
export type DarumaSpan = { phase: DarumaPhase; from: number; to: number };

// 「後ろ向き → 前ぶれ → 見ている」を制限時間いっぱいまで並べる
export const darumaSpans = (seed: number, speed: number): DarumaSpan[] => {
  const r = rng(seed);
  const duration = TUNING.micro.daruma.baseMs / speed;
  const warn = Math.max(DARUMA.warnFloorMs, DARUMA.warnMs / speed);
  const spans: DarumaSpan[] = [];
  let t = 0;
  const push = (phase: DarumaPhase, ms: number) => {
    spans.push({ phase, from: t, to: t + ms });
    t += ms;
  };
  do {
    push('away', between(r, DARUMA.safeMinMs, DARUMA.safeMaxMs) / speed);
    push('warn', warn);
    push('watch', between(r, DARUMA.watchMinMs, DARUMA.watchMaxMs) / speed);
  } while (t < duration);
  return spans;
};

export const darumaSpanAt = (spans: DarumaSpan[], t: number): DarumaSpan => spans.find((s) => t >= s.from && t < s.to) ?? spans[spans.length - 1];

export type DarumaRun = { at: number; moved: number; caught: boolean };
export const DARUMA_START: DarumaRun = { at: 0, moved: 0, caught: false };

// 前回から t までの進み具合を足す。見られている間は進まず、猶予を過ぎても押していたら捕まる
export const stepDaruma = (run: DarumaRun, holding: boolean, t: number, spans: DarumaSpan[]): DarumaRun => {
  if (run.caught || t <= run.at) return run;
  if (!holding) return { ...run, at: t };
  let moved = run.moved;
  let caught = false;
  for (const s of spans) {
    const from = Math.max(run.at, s.from);
    const to = Math.min(t, s.to);
    if (to <= from) continue;
    if (s.phase !== 'watch') moved += to - from;
    else if (to >= s.from + DARUMA.graceMs) caught = true;
  }
  return { at: t, moved, caught };
};
// 0〜1（1 で出口）
export const darumaProgress = (run: DarumaRun, speed: number): number => Math.min(1, run.moved / (DARUMA.runMs / speed));

// 前ぶれと後ろ向きへの反応が reactMs 遅れる人が、出口に着く時刻。着けなければ null。
// CPU の点数に使う：出せる点は上司が振り向く間隔（seed）で 2 倍ほど変わるので、決まった幅のくじ引きだと人には出せない点を CPU だけが取る
export const darumaFinishMs = (seed: number, speed: number, reactMs: number): number | null => {
  const spans = darumaSpans(seed, speed);
  const need = DARUMA.runMs / speed;
  let moved = 0;
  for (let i = 0; i + 1 < spans.length; i += 3) {
    const from = spans[i].from + reactMs;
    // 見られている間は進まないので、前ぶれの終わりまで
    const to = Math.min(spans[i].to + reactMs, spans[i + 1].to);
    if (moved + to - from >= need) return from + need - moved;
    moved += Math.max(0, to - from);
  }
  return null;
};

// 押す場所に出す案内。「いま指をどうすればよいか」だけを書く（試遊で、長押しで進むことが伝わらなかったため）
export const darumaCue = (phase: DarumaPhase, holding: boolean): string => {
  if (phase !== 'away') return holding ? '離して！' : 'まだ押さない';
  return holding ? '離すと止まる' : '長押しで進む';
};

// ---------- お昼は、カップ麺 ----------

export const pourTarget = (seed: number): number => between(rng(seed), POUR.targetMin, POUR.targetMax);
// 押した時間の合計 → 湯の高さ（%）。100 を超えたらあふれる
export const pourLevel = (heldMs: number, speed: number): number => (heldMs / (POUR.fillMs / speed)) * 100;
export const judgePour = (level: number, target: number): PlayResult => {
  // 一度も注いでいなければ「時間切れ」
  if (level <= 0) return LATE;
  if (level > 100) return failBy('spill');
  const diff = level - target;
  if (Math.abs(diff) > POUR.tolerance) return failBy(diff > 0 ? 'over' : 'under');
  return { score: nearScore(diff, POUR.tolerance), success: true };
};

// ---------- 料理待ち、3分 ----------

export const FLIP_SIDES = FLIP.sides;
export const flipCookMs = (seed: number): number[] => {
  const r = rng(seed);
  return Array.from({ length: FLIP_SIDES }, () => between(r, FLIP.cookMinMs, FLIP.cookMaxMs));
};
export const flipAirMs = (speed: number): number => FLIP.flipMs / speed;
// 焼け具合。0 が生、1 でまっ黒
export const bakedRatio = (ms: number, cookMs: number, speed: number): number => Math.max(0, Math.min(1, (ms * speed) / cookMs));
export type Baked = 'raw' | 'good' | 'burnt';
export const bakedGrade = (baked: number): Baked => (baked < FLIP.goodFromRatio ? 'raw' : baked <= FLIP.goodToRatio ? 'good' : 'burnt');

// きつね色になってから reactMs 遅れてタップする人が、焼き終わる時刻（CPU の点数に使う）
export const flipFinishMs = (seed: number, speed: number, reactMs: number): number =>
  flipCookMs(seed).reduce((t, cook) => t + (cook * FLIP.goodFromRatio) / speed + reactMs, 0) + flipAirMs(speed) * (FLIP_SIDES - 1);

// ---------- 証明写真、一発勝負 ----------

export const growTarget = (seed: number): number => between(rng(seed), GROW.targetMin, GROW.targetMax);
export const GROW_END = GROW.endScale;
export const growScale = (heldMs: number, speed: number): number => {
  const t = Math.max(0, Math.min(1, heldMs / (GROW.growMs / speed)));
  return GROW.startScale + (GROW.endScale - GROW.startScale) * t ** GROW.curve;
};
export const judgeGrow = (scale: number, target: number): PlayResult => {
  if (scale <= GROW.startScale) return LATE;
  const diff = scale - target;
  if (Math.abs(diff) > GROW.tolerance) return failBy(diff > 0 ? 'over' : 'under');
  return { score: nearScore(diff, GROW.tolerance), success: true };
};

// ---------- 電車、いまどこ？ ----------

export const WIPE_COLS = 12;
export const WIPE_ROWS = 14;
export const WIPE_BRUSH = WIPE.brushRatio;
export const wipeNeed = (speed: number): number => bySpeed(WIPE.needStartRatio, WIPE.needEndRatio, speed);

export type Pt = { x: number; y: number };
// a から b へこすったときに拭けるマスの番号。指が速いと点が飛ぶので、線分との距離で見る（単位はピクセル）
export const wipedCells = (a: Pt, b: Pt, w: number, h: number): number[] => {
  const radius = w * WIPE_BRUSH;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const cells: number[] = [];
  for (let i = 0; i < WIPE_COLS * WIPE_ROWS; i++) {
    const cx = (((i % WIPE_COLS) + 0.5) / WIPE_COLS) * w;
    const cy = ((Math.floor(i / WIPE_COLS) + 0.5) / WIPE_ROWS) * h;
    const k = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((cx - a.x) * dx + (cy - a.y) * dy) / len2));
    if (Math.hypot(cx - (a.x + dx * k), cy - (a.y + dy * k)) <= radius) cells.push(i);
  }
  return cells;
};

// ---------- 場面の言葉 ----------

export const endingOf = (scene: Scene, r: PlayResult): string => (r.success ? scene.ok : (scene.ng[r.why ?? 'late'] ?? scene.ng.late));

// 「前半、」と「後半」に分ける
export const beats = (text: string): [string, string] => {
  const i = text.indexOf('、') + 1;
  return [text.slice(0, i), text.slice(i)];
};

// 縦書き用。半角の数字・英字は横に寝るか、iPhone の Safari で前後の字と重なるので、全角にそろえる
export const tategaki = (text: string): string => text.replace(/[!-~]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0xfee0));

// コマの色。場面の時刻から決める
export type Tone = 'morning' | 'noon' | 'evening';
export const toneOf = (clock: string): Tone => {
  const h = Number(clock.split(':')[0]);
  return h < 11 ? 'morning' : h < 17 ? 'noon' : 'evening';
};
