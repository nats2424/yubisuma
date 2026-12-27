// 試作ミニゲームの出題と判定（純粋関数）。時刻は「開始からの経過ミリ秒」を引数で受け取る。
// 乱数は seed から作るので、全員が同じ問題になる（本番の瞬間ミニゲームと同じ決まり）
import { randInt, rng } from '../core';
import { bySpeed, LAB_TUNING, type LabId } from './tuning';

const P = {
  pour: LAB_TUNING.pour.params,
  grow: LAB_TUNING.grow.params,
  daruma: LAB_TUNING.daruma.params,
  order: LAB_TUNING.order.params,
  memory: LAB_TUNING.memory.params,
  ring: LAB_TUNING.ring.params,
  bigger: LAB_TUNING.bigger.params,
  shadow: LAB_TUNING.shadow.params,
  shoot: LAB_TUNING.shoot.params,
  wipe: LAB_TUNING.wipe.params,
};

export const between = (r: () => number, min: number, max: number) => min + r() * (max - min);

export const shuffleWith = <T,>(r: () => number, arr: readonly T[]): T[] => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// 失敗の理由。「スキマ時間あるある」の結末を、画で起きたことに合わせて言い分けるために使う
// （生焼けなのに「焦げた」と出ると、画と言葉が食い違って笑えないため）
export type Why = 'late' | 'wrong' | 'over' | 'under' | 'spill' | 'raw' | 'burnt' | 'shut' | 'ghost' | 'seen' | 'sock' | 'broken';

// 指示の文言
export type LabMeta = { id: LabId; title: string; hint: string };
export const LAB_META: LabMeta[] = [
  { id: 'pour', title: '線まで注げ！', hint: '長押しで注ぐ。線のところで離す' },
  { id: 'grow', title: '点線に合わせろ！', hint: '長押しで大きくなる。点線と重なったら離す' },
  { id: 'daruma', title: '見られたら止まれ！', hint: '長押しで進む・離すと止まる' },
  { id: 'order', title: '小さい順！', hint: '数字を小さい順にタップ' },
  { id: 'memory', title: '光った順！', hint: '光った順番をおぼえて、同じ順にタップ' },
  { id: 'ring', title: '重なったら押せ！', hint: '輪が丸に重なった瞬間にタップ' },
  { id: 'bigger', title: 'どっちの数？', hint: '字の大きさにだまされず、お題の数をタップ' },
  { id: 'shadow', title: '影はどれ？', hint: '上の絵と同じ形の影をタップ' },
  { id: 'shoot', title: '撃ち落とせ！', hint: 'タップで発射。動く的の少し先をねらう' },
  { id: 'wipe', title: 'こすれ！', hint: 'くもりを指でこすって、絵を出す' },
];

// ---------- 1. 線まで注げ ----------

export const pourTarget = (seed: number): number => between(rng(seed), P.pour.targetMin, P.pour.targetMax);
// 押した時間の合計 → 水位（%）。100 を超えたらあふれる
export const pourLevel = (heldMs: number, speed: number): number => (heldMs / (P.pour.fillMs / speed)) * 100;
export const pourOk = (level: number, target: number): boolean => level <= 100 && Math.abs(level - target) <= P.pour.tolerance;
// 外したときの理由。一度も注いでいなければ「時間切れ」
export const pourWhy = (level: number, target: number): Why => (level <= 0 ? 'late' : level > 100 ? 'spill' : level > target ? 'over' : 'under');

// ---------- 2. 点線に合わせろ ----------

export const GROW_SHAPES = ['cat', 'onigiri', 'star'] as const;
export type GrowShape = (typeof GROW_SHAPES)[number];
// 拡大の中心にする点（各形の重心。絵の座標は 0〜100）。
// 絵の枠の真ん中（50, 50）で拡大すると、下が広い形では小さいうちの絵が点線の中心より上に寄って見えるため
export const GROW_CENTER: Record<GrowShape, { x: number; y: number }> = {
  cat: { x: 50, y: 51.3 },
  onigiri: { x: 50, y: 55.3 },
  star: { x: 50, y: 53.2 },
};
export const growQuestion = (seed: number): { shape: GrowShape; target: number } => {
  const r = rng(seed);
  return { shape: GROW_SHAPES[randInt(r, 0, GROW_SHAPES.length - 1)], target: between(r, P.grow.targetMin, P.grow.targetMax) };
};
export const growScale = (heldMs: number, speed: number): number => {
  const t = Math.max(0, Math.min(1, heldMs / (P.grow.growMs / speed)));
  return P.grow.startScale + (P.grow.endScale - P.grow.startScale) * t ** P.grow.curve;
};
export const growOk = (scale: number, target: number): boolean => Math.abs(scale - target) <= P.grow.tolerance;
export const growWhy = (scale: number, target: number): Why => (scale <= P.grow.startScale ? 'late' : scale > target ? 'over' : 'under');

// ---------- 3. 見られたら止まれ（だるまさんがころんだ） ----------

export type DarumaPhase = 'away' | 'warn' | 'watch';
export type DarumaSpan = { phase: DarumaPhase; from: number; to: number };

// 「後ろ向き → 前ぶれ → 見ている」を制限時間いっぱいまで並べる
export const darumaSpans = (seed: number, duration: number, speed: number): DarumaSpan[] => {
  const r = rng(seed);
  const warn = Math.max(P.daruma.warnFloorMs, P.daruma.warnMs / speed);
  const spans: DarumaSpan[] = [];
  let t = 0;
  const push = (phase: DarumaPhase, ms: number) => {
    spans.push({ phase, from: t, to: t + ms });
    t += ms;
  };
  while (t < duration) {
    push('away', between(r, P.daruma.safeMinMs, P.daruma.safeMaxMs) / speed);
    push('warn', warn);
    push('watch', between(r, P.daruma.watchMinMs, P.daruma.watchMaxMs) / speed);
  }
  return spans;
};

export const darumaSpanAt = (spans: DarumaSpan[], t: number): DarumaSpan =>
  spans.find((s) => t >= s.from && t < s.to) ?? spans[spans.length - 1];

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
    else if (to >= s.from + P.daruma.graceMs) caught = true;
  }
  return { at: t, moved, caught };
};
// 0〜1（1 でゴール）
export const darumaProgress = (run: DarumaRun, speed: number): number => Math.min(1, run.moved / (P.daruma.runMs / speed));

// 押す場所に出す案内。「いま指をどうすればよいか」だけを書く（長押しで進むことが伝わらなかったため）
export const darumaCue = (phase: DarumaPhase, holding: boolean): string => {
  if (phase !== 'away') return holding ? '離して！' : 'まだ押さない';
  return holding ? '離すと止まる' : '長押しで進む';
};

// ---------- 4. 小さい順 ----------

export type OrderTile = { n: number; x: number; y: number; size: number };

// 3×3 のマスに 1 つずつ置いて重なりを防ぐ。字の大きさは数と関係なくばらす（大きい字＝大きい数、と思い込ませないため）
export const orderTiles = (seed: number, speed: number): OrderTile[] => {
  const r = rng(seed);
  const count = Math.round(bySpeed(P.order.countMin, P.order.countMax, speed));
  const cells = shuffleWith(r, Array.from({ length: 9 }, (_, i) => i)).slice(0, count);
  const used = new Set<number>();
  return cells.map((c) => {
    let n = randInt(r, 1, P.order.numberMax);
    while (used.has(n)) n = (n % P.order.numberMax) + 1;
    used.add(n);
    return { n, x: 20 + (c % 3) * 30 + between(r, -3, 3), y: 28 + Math.floor(c / 3) * 27 + between(r, -3, 3), size: randInt(r, 0, 2) };
  });
};
// 次に押すべき数か。done は押し終えた数
export const isNextInOrder = (tiles: OrderTile[], done: number[], n: number): boolean => {
  const rest = tiles.map((t) => t.n).filter((v) => !done.includes(v));
  return rest.length > 0 && n === Math.min(...rest);
};

// ---------- 5. 光った順 ----------

export const MEMORY_PANELS = 4;
// 同じ場所は続けて光らせない（1 回か 2 回か見分けがつかないため）
export const memorySequence = (seed: number): number[] => {
  const r = rng(seed);
  const seq: number[] = [];
  while (seq.length < P.memory.length) {
    const prev = seq[seq.length - 1];
    seq.push(prev === undefined ? randInt(r, 0, MEMORY_PANELS - 1) : (prev + randInt(r, 1, MEMORY_PANELS - 1)) % MEMORY_PANELS);
  }
  return seq;
};
export const memoryShowMs = (speed: number): number => (P.memory.leadMs + P.memory.lightMs * P.memory.length) / speed;
// いま光っている場所（なければ null）。1 つごとの終わりに短い消灯を挟み、切り替わりを見せる
export const memoryLitAt = (seq: number[], t: number, speed: number): number | null => {
  const u = t * speed - P.memory.leadMs;
  if (u < 0) return null;
  const i = Math.floor(u / P.memory.lightMs);
  if (i >= seq.length) return null;
  return u - i * P.memory.lightMs < P.memory.lightMs * 0.8 ? seq[i] : null;
};

// ---------- 6. 重なったら押せ（音なしリズム） ----------

export type Beat = { at: number; x: number; y: number };
export const ringApproach = (speed: number): number => P.ring.approachMs / speed;
export const ringBeats = (seed: number, speed: number): Beat[] => {
  const r = rng(seed);
  // 横の位置は端から順に近い並びにし、縦だけ散らす。次にどこを見ればよいか迷わせないため
  const flip = r() < 0.5;
  let at = ringApproach(speed);
  return Array.from({ length: P.ring.beats }, (_, i) => {
    if (i > 0) at += between(r, P.ring.gapMinMs, P.ring.gapMaxMs) / speed;
    const x = 20 + (60 * i) / Math.max(1, P.ring.beats - 1);
    return { at, x: flip ? 100 - x : x, y: i % 2 === 0 ? between(r, 32, 44) : between(r, 64, 76) };
  });
};
export type RingMark = 'hit' | 'miss' | null;
// タップの時刻の列 → 各拍の成否。1 回のタップは「まだ終わっていない最初の拍」だけに効く（連打では通らないように）
export const judgeRing = (beats: Beat[], taps: number[], t: number): RingMark[] => {
  const marks: RingMark[] = beats.map(() => null);
  const tol = P.ring.toleranceMs;
  for (const tap of taps) {
    const i = beats.findIndex((b, k) => marks[k] === null && tap <= b.at + tol);
    if (i >= 0) marks[i] = tap >= beats[i].at - tol ? 'hit' : 'miss';
  }
  return marks.map((m, i) => m ?? (t > beats[i].at + tol ? 'miss' : null));
};
export const RING_NEED = P.ring.needHits;
export const ringHits = (marks: RingMark[]): number => marks.filter((m) => m === 'hit').length;

// ---------- 7. どっちが大きい ----------

export type BiggerQuestion = { ask: 'big' | 'small'; nums: [number, number]; bigFont: 0 | 1 };
export const BIGGER_NEED = P.bigger.needCorrect;
export const biggerQuestions = (seed: number, speed: number): BiggerQuestion[] => {
  const r = rng(seed);
  return Array.from({ length: BIGGER_NEED }, () => {
    const diff = randInt(r, P.bigger.diffMin, P.bigger.diffMax);
    const low = randInt(r, 10, 99 - diff);
    const nums: [number, number] = r() < 0.5 ? [low, low + diff] : [low + diff, low];
    const smaller = nums[0] < nums[1] ? 0 : 1;
    const bigFont = (r() < P.bigger.trickRatio ? smaller : 1 - smaller) as 0 | 1;
    const flip = r() < 0.5;
    return { ask: speed >= P.bigger.flipFromSpeed && flip ? 'small' : 'big', nums, bigFont };
  });
};
export const biggerAnswer = (q: BiggerQuestion): 0 | 1 => ((q.ask === 'big') === q.nums[0] > q.nums[1] ? 0 : 1);

// ---------- 8. 影はどれ ----------

export const EARS = ['cat', 'rabbit', 'bear'] as const;
export type Critter = { ears: (typeof EARS)[number]; tail: 'left' | 'right'; arm: 'left' | 'right'; hat: boolean };
const allCritters: Critter[] = EARS.flatMap((ears) =>
  (['left', 'right'] as const).flatMap((tail) =>
    (['left', 'right'] as const).flatMap((arm) => [true, false].map((hat) => ({ ears, tail, arm, hat }))),
  ),
);
export const critterDiff = (a: Critter, b: Critter): number =>
  Number(a.ears !== b.ears) + Number(a.tail !== b.tail) + Number(a.arm !== b.arm) + Number(a.hat !== b.hat);

export const shadowQuestion = (seed: number, speed: number): { base: Critter; options: Critter[]; answer: number } => {
  const r = rng(seed);
  const base = allCritters[randInt(r, 0, allCritters.length - 1)];
  const count = Math.round(bySpeed(P.shadow.optionsMin, P.shadow.optionsMax, speed));
  const near = speed >= P.shadow.nearFromSpeed;
  const wrong = shuffleWith(
    r,
    allCritters.filter((c) => (near ? critterDiff(c, base) === 1 : critterDiff(c, base) >= 2)),
  ).slice(0, count - 1);
  const options = shuffleWith(r, [base, ...wrong]);
  return { base, options, answer: options.indexOf(base) };
};

// ---------- 9. 撃ち落とせ ----------

const SHOOT_EDGE = 12;
export const SHOOT_AMMO = P.shoot.ammo;
export const SHOOT_FLIGHT_MS = P.shoot.flightMs;
// 的の横位置（%）。端から端を往復する。弾は中央からまっすぐ上に飛ぶ
export const targetX = (seed: number, t: number, speed: number): number => {
  const sweep = P.shoot.sweepMs / speed;
  // 画面の外から入ってくる。始まってすぐ見ないで撃った弾が、まぐれで当たるのを防ぐ
  const r = rng(seed);
  const fromRight = r() < 0.5;
  const u = t / sweep - between(r, 0.2, 0.35);
  const lap = u % 2;
  const p = lap < 1 ? lap : 2 - lap;
  return SHOOT_EDGE + (100 - SHOOT_EDGE * 2) * (fromRight ? 1 - p : p);
};
export const shotHits = (seed: number, shotAt: number, speed: number): boolean =>
  Math.abs(targetX(seed, shotAt + P.shoot.flightMs, speed) - 50) <= P.shoot.radius;

// ---------- 10. こすれ ----------

export const WIPE_COLS = 12;
export const WIPE_ROWS = 14;
export const wipeNeed = (speed: number): number => bySpeed(P.wipe.needStartRatio, P.wipe.needEndRatio, speed);
export const WIPE_BRUSH = P.wipe.brushRatio;

type Pt = { x: number; y: number };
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
