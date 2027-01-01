// 「来客まで、あと5分」「昼休み、あと3分」「アイス、溶けそう」「お風呂待ち、皿洗い」の出題と判定（純粋関数。Issue #67）。
// 決まりは scene-logic.ts と同じ：時刻は開始からの経過ミリ秒、乱数は seed から作る。
// 位置は遊ぶ面に対する %（x は横幅、y は高さ）。距離と角度は ratio（高さ ÷ 横幅）で縦横の単位をそろえてから測る：
// 画面の縦横比が端末ごとに違っても、指の動きの長さの判定が変わらないように。
// 〜FinishMs は、1 手に paceMs かける人が終わる時刻。CPU の点数に使う（cpu/rush.ts）
import { rng, shuffleWith } from './core';
import { between, bySpeed, type Pt } from './scene-logic';
import { TUNING } from './tuning';

const VACUUM = TUNING.micro.vacuum.params;
const BRUSH = TUNING.micro.brush.params;
const KEY = TUNING.micro.key.params;
const STACK = TUNING.micro.stack.params;

// 点 p と線分 ab の距離（横幅に対する %）。指が速いと点が飛ぶので、通り道で当たりを見る
export const segmentDist = (p: Pt, a: Pt, b: Pt, ratio: number): number => {
  const dx = b.x - a.x;
  const dy = (b.y - a.y) * ratio;
  const len2 = dx * dx + dy * dy;
  const k = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * ratio * dy) / len2));
  return Math.hypot(p.x - a.x - dx * k, (p.y - a.y) * ratio - dy * k);
};

// ---------- 来客まで、あと5分 ----------

export type VacuumRoom = { dust: Pt[]; socks: Pt[] };
// 4×4 のマスに 1 つずつ置く。靴下のとなりのほこりも、靴下に触れずに吸える間隔になる
export const vacuumRoom = (seed: number, speed: number): VacuumRoom => {
  const r = rng(seed);
  const dust = Math.round(bySpeed(VACUUM.dustMin, VACUUM.dustMax, speed));
  const socks = Math.round(bySpeed(VACUUM.socksMin, VACUUM.socksMax, speed));
  const spots = shuffleWith(r, Array.from({ length: 16 }, (_, i) => i)).map((c) => ({
    x: 14 + (c % 4) * 24 + between(r, -2, 2),
    y: 24 + Math.floor(c / 4) * 21 + between(r, -2, 2),
  }));
  return { dust: spots.slice(0, dust), socks: spots.slice(dust, dust + socks) };
};
// 背の低い面（PC・横向きのスマホ）では縦の間隔が詰まるので、吸う距離もその分縮める。絵の大きさも同じ比で縮む（styles.css の 14cqw・20cqh）
export const VACUUM_FULL_RATIO = 0.7;
export type VacuumRun = { got: number[]; sock: number | null };
export const VACUUM_START: VacuumRun = { got: [], sock: null };
export const stepVacuum = (run: VacuumRun, a: Pt, b: Pt, room: VacuumRoom, ratio: number): VacuumRun => {
  if (run.sock !== null || run.got.length >= room.dust.length) return run;
  const k = Math.min(1, ratio / VACUUM_FULL_RATIO);
  const sock = room.socks.findIndex((s) => segmentDist(s, a, b, ratio) <= VACUUM.sockPct * k);
  if (sock >= 0) return { ...run, sock };
  const more = room.dust.flatMap((d, i) => (!run.got.includes(i) && segmentDist(d, a, b, ratio) <= VACUUM.suckPct * k ? [i] : []));
  return more.length > 0 ? { ...run, got: [...run.got, ...more] } : run;
};
export const vacuumFinishMs = (seed: number, speed: number, paceMs: number): number => vacuumRoom(seed, speed).dust.length * paceMs;

// ---------- 昼休み、あと3分 ----------

// 上の歯と下の歯の境目（%）。絵の口の真ん中と合わせる
export const MOUTH_MIDDLE = 56;
export type BrushRun = { from: number | null; dir: -1 | 0 | 1; rows: [number, number] };
export const BRUSH_START: BrushRun = { from: null, dir: 0, rows: [0, 0] };
export const brushNeed = (speed: number): number => Math.round(bySpeed(BRUSH.strokesMin, BRUSH.strokesMax, speed));
// 触り始め。回数は残し、動きの起点だけ置き直す
export const startBrush = (run: BrushRun, p: Pt): BrushRun => ({ ...run, from: p.x, dir: 0 });
// 向きを変えながら strokePct 以上動くたびに 1 回と数える（同じ向きに動かし続けても 1 回）
export const stepBrush = (run: BrushRun, p: Pt, need: number): BrushRun => {
  if (run.from === null) return startBrush(run, p);
  const d = p.x - run.from;
  // 数え終えた向きにまだ進んでいる間は、折り返しの起点を先へ送る
  if (run.dir !== 0 && Math.sign(d) === run.dir) return { ...run, from: p.x };
  if (Math.abs(d) < BRUSH.strokePct) return run;
  const row = p.y < MOUTH_MIDDLE ? 0 : 1;
  const rows: [number, number] = [...run.rows];
  rows[row] = Math.min(need, rows[row] + 1);
  return { from: p.x, dir: d > 0 ? 1 : -1, rows };
};
export const brushDone = (run: BrushRun, need: number): boolean => run.rows.every((n) => n >= need);
// 上下の歯を need 回ずつ。初めに指を置く分を 1 手と数える
export const brushFinishMs = (_seed: number, speed: number, paceMs: number): number => (brushNeed(speed) * 2 + 1) * paceMs;

// ---------- アイス、溶けそう ----------

export const KEY_CENTER: Pt = { x: 50, y: 54 };
export type Turn = { dir: 1 | -1; deg: number };
// dir は 1 が右回り。二重ロックは逆向きにもう 1 回
export const keyTurns = (seed: number, speed: number): Turn[] => {
  const dir = rng(seed)() < 0.5 ? 1 : -1;
  if (speed < KEY.doubleFromSpeed) return [{ dir, deg: KEY.turnDeg }];
  return [
    { dir, deg: KEY.doubleTurnDeg },
    { dir: dir === 1 ? -1 : 1, deg: KEY.doubleTurnDeg },
  ];
};
// 鍵穴を中心に、指が a から b へ何度回ったか（右回りが正）。
// 中心のすぐ近くを通った動きは数えない：少しの動きで大きく回ったことになり、まっすぐ往復するだけで開いてしまうため
export const turnedDeg = (a: Pt, b: Pt, ratio: number): number => {
  if (segmentDist(KEY_CENTER, a, b, ratio) < KEY.deadPct) return 0;
  const v = (p: Pt) => ({ x: p.x - KEY_CENTER.x, y: (p.y - KEY_CENTER.y) * ratio });
  const p = v(a);
  const q = v(b);
  return (Math.atan2(p.x * q.y - p.y * q.x, p.x * q.x + p.y * q.y) * 180) / Math.PI;
};
export type KeyRun = { stage: number; deg: number };
export const KEY_START: KeyRun = { stage: 0, deg: 0 };
export const stepKey = (run: KeyRun, delta: number, turns: Turn[]): KeyRun => {
  const turn = turns[run.stage];
  if (!turn) return run;
  const deg = Math.max(0, run.deg + delta * turn.dir);
  return deg >= turn.deg ? { stage: run.stage + 1, deg: 0 } : { ...run, deg };
};
// 90 度で 1 手。初めに向きを見て指を置く分を 1 手と数える
export const keyFinishMs = (seed: number, speed: number, paceMs: number): number =>
  (keyTurns(seed, speed).reduce((sum, t) => sum + t.deg, 0) / 90 + 1) * paceMs;

// ---------- お風呂待ち、皿洗い ----------

const STACK_EDGE = 16;
export const STACK_BASE_X = 50;
export const stackNeed = (speed: number): number => Math.round(bySpeed(STACK.platesMin, STACK.platesMax, speed));
export const stackFallMs = (speed: number): number => STACK.fallMs / speed;
// index 枚目の皿が出てから since ミリ秒後の横位置。左右どちらの端から来るかは 1 枚ごとに変わる
export const plateX = (seed: number, index: number, since: number, speed: number): number => {
  const fromRight = rng(seed + index * 101)() < 0.5;
  const lap = (Math.max(0, since) / (STACK.sweepMs / speed)) % 2;
  const p = lap < 1 ? lap : 2 - lap;
  return STACK_EDGE + (100 - STACK_EDGE * 2) * (fromRight ? 1 - p : p);
};
export const stackOk = (x: number, below: number): boolean => Math.abs(x - below) <= STACK.tolerancePct;
// 皿が真ん中に来るたびに、paceMs だけ遅れてタップする人
export const stackFinishMs = (_seed: number, speed: number, paceMs: number): number =>
  stackNeed(speed) * (STACK.sweepMs / speed / 2 + paceMs + stackFallMs(speed));
