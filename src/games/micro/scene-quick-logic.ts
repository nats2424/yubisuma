// 「遅刻寸前、エレベーター」「収集車、もう来てる」「寝る直前、蚊が1匹」の出題と判定（純粋関数。Issue #67）。
// 決まりは scene-logic.ts と同じ：時刻は開始からの経過ミリ秒、乱数は seed から作る。
// 〜FinishMs は、1 手に paceMs かける人が終わる時刻。CPU の点数に使う（cpu/rush.ts）
import { rng, shuffleWith } from './core';
import { between, bySpeed } from './scene-logic';
import { TUNING } from './tuning';

const ELEVATOR = TUNING.micro.elevator.params;
const SORT = TUNING.micro.sort.params;
const SHOOT = TUNING.micro.shoot.params;

// ---------- 遅刻寸前、エレベーター ----------

export type Visitor = { who: 'friend' | 'ghost'; openLeft: boolean };
export const elevatorVisitors = (seed: number, speed: number): Visitor[] => {
  const r = rng(seed);
  const count = Math.round(bySpeed(ELEVATOR.visitorsMin, ELEVATOR.visitorsMax, speed));
  // 友だちとおばけを必ず両方出す（片方のボタンの連打で通らないように）
  const whos: Visitor['who'][] = ['friend', 'ghost'];
  while (whos.length < count) whos.push(r() < 0.5 ? 'friend' : 'ghost');
  return shuffleWith(r, whos).map((who) => {
    const swap = r() < 0.5;
    return { who, openLeft: speed >= ELEVATOR.swapFromSpeed ? !swap : true };
  });
};
export const elevatorOk = (v: Visitor, button: 'open' | 'close'): boolean => (v.who === 'friend') === (button === 'open');
export const elevatorSettleMs = (speed: number): number => ELEVATOR.settleMs / speed;
export const elevatorFinishMs = (seed: number, speed: number, paceMs: number): number => {
  const n = elevatorVisitors(seed, speed).length;
  return n * paceMs + (n - 1) * elevatorSettleMs(speed);
};

// ---------- 収集車、もう来てる ----------

export type Bin = 'burn' | 'can';
export const TRASH = { banana: 'burn', bone: 'burn', tissue: 'burn', soda: 'can', tin: 'can' } as const satisfies Record<string, Bin>;
export type Trash = keyof typeof TRASH;
export const sortQuestion = (seed: number, speed: number): { left: Bin; items: Trash[] } => {
  const r = rng(seed);
  const count = Math.round(bySpeed(SORT.itemsMin, SORT.itemsMax, speed));
  const left: Bin = r() < 0.5 ? 'burn' : 'can';
  // 両方のゴミ箱を必ず 1 回は使う（同じ向きにはらい続けるだけで通らないように）
  const of = (bin: Bin) => shuffleWith(r, (Object.keys(TRASH) as Trash[]).filter((k) => TRASH[k] === bin));
  const burn = of('burn');
  const can = of('can');
  const rest = shuffleWith(r, [...burn.slice(1), ...can.slice(1)]);
  return { left, items: shuffleWith(r, [burn[0], can[0], ...rest.slice(0, count - 2)]) };
};
export const sortOk = (left: Bin, item: Trash, dir: 'left' | 'right'): boolean => (TRASH[item] === left) === (dir === 'left');
// はらった向き。短いうちは null（指を置いただけで決まらないように）。
// 縦の動きは見ない：ゴミ箱は左下・右下にあるので、箱をねらってはらうと縦のほうが長くなる
export const sortDir = (fromX: number, toX: number): 'left' | 'right' | null =>
  Math.abs(toX - fromX) < SORT.swipePct ? null : toX > fromX ? 'right' : 'left';
export const sortFinishMs = (seed: number, speed: number, paceMs: number): number => sortQuestion(seed, speed).items.length * paceMs;

// ---------- 寝る直前、蚊が1匹 ----------

const SHOOT_EDGE = 12;
// スプレーが通る横位置（%）
export const SHOOT_X = 50;
export const SHOOT_AMMO = SHOOT.ammo;
export const SHOOT_FLIGHT_MS = SHOOT.flightMs;
const shootSweep = (speed: number) => SHOOT.sweepMs / speed;
const shootStart = (seed: number) => {
  const r = rng(seed);
  // 画面の外から入ってくる。始まってすぐ見ないで撃った弾が、まぐれで当たるのを防ぐ
  return { fromRight: r() < 0.5, wait: between(r, 0.2, 0.35) };
};
// 蚊の横位置（%）。端から端を往復する。スプレーは中央からまっすぐ上に飛ぶ
export const mosquitoX = (seed: number, t: number, speed: number): number => {
  const { fromRight, wait } = shootStart(seed);
  const lap = (t / shootSweep(speed) - wait) % 2;
  const p = lap < 1 ? lap : 2 - lap;
  return SHOOT_EDGE + (100 - SHOOT_EDGE * 2) * (fromRight ? 1 - p : p);
};
export const shotHits = (seed: number, shotAt: number, speed: number): boolean =>
  Math.abs(mosquitoX(seed, shotAt + SHOOT_FLIGHT_MS, speed) - SHOOT_X) <= SHOOT.radius;
// ねらいの目安：いま撃ったら、スプレーが届くときに蚊がいる横位置（%）。どれだけ先かは速さで変わり（最高速では倍）、
// 見た目だけでは読めないので画面に出す。ok は「いま撃てば当たる」
export const shootAim = (seed: number, t: number, speed: number): { x: number; ok: boolean } => ({
  x: mosquitoX(seed, t + SHOOT_FLIGHT_MS, speed),
  ok: shotHits(seed, t, speed),
});
// 蚊の向き。進む先が分かるように、絵の頭を進むほうへ向ける
export const mosquitoGoesRight = (seed: number, t: number, speed: number): boolean => mosquitoX(seed, t + 1, speed) > mosquitoX(seed, t, speed);
// paceMs のあいだねらってから、次に蚊の真ん中へ当たる瞬間に撃つ人が、当たる弾を撃つ時刻
export const shootFinishMs = (seed: number, speed: number, paceMs: number): number => {
  const sweep = shootSweep(speed);
  const first = (shootStart(seed).wait + 0.5) * sweep - SHOOT_FLIGHT_MS;
  const half = (SHOOT.radius / (100 - SHOOT_EDGE * 2)) * sweep;
  const lap = Math.max(0, Math.ceil((paceMs - half - first) / sweep));
  return Math.max(paceMs, first + lap * sweep);
};
