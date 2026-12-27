// 家事・日常アクション系の試作の出題と判定（純粋関数）。
// 位置は遊ぶ面に対する %（x は横幅、y は高さ）。距離と角度は ratio（高さ ÷ 横幅）で縦横の単位をそろえてから測る：
// 画面の縦横比が端末ごとに違っても、指の動きの長さの判定が変わらないように
import { randInt, rng } from '../core';
import { CHORE_TUNING } from './chore-tuning';
import { between, shuffleWith, type LabMeta } from './logic';
import { bySpeed } from './tuning';

const P = {
  fold: CHORE_TUNING.fold.params,
  stack: CHORE_TUNING.stack.params,
  sort: CHORE_TUNING.sort.params,
  vacuum: CHORE_TUNING.vacuum.params,
  brush: CHORE_TUNING.brush.params,
  key: CHORE_TUNING.key.params,
  elevator: CHORE_TUNING.elevator.params,
  change: CHORE_TUNING.change.params,
  fridge: CHORE_TUNING.fridge.params,
  flip: CHORE_TUNING.flip.params,
};

export const CHORE_META: LabMeta[] = [
  { id: 'fold', title: 'たため！', hint: '矢印の向きにはらって、服をたたむ' },
  { id: 'stack', title: '重ねろ！', hint: '皿が真上に来たらタップで落とす' },
  { id: 'sort', title: '分別しろ！', hint: 'ゴミを、合うゴミ箱のほうへはらう' },
  { id: 'vacuum', title: '吸いとれ！', hint: '指でなぞってほこりを吸う。靴下は吸わない' },
  { id: 'brush', title: '歯をみがけ！', hint: '上の歯と下の歯を、左右にゴシゴシ' },
  { id: 'key', title: '鍵を開けろ！', hint: '矢印の向きに、指でぐるっと回す' },
  { id: 'elevator', title: '開？閉？', hint: '友だちなら「開」、おばけなら「閉」' },
  { id: 'change', title: 'お釣りは？', hint: '硬貨をタップして、ぴったりの金額に' },
  { id: 'fridge', title: '詰めこめ！', hint: '食材を、同じ形のすき間へ運ぶ' },
  { id: 'flip', title: 'ひっくり返せ！', hint: 'きつね色になったらタップ。両面焼く' },
];

export type Pt = { x: number; y: number };
const dist = (a: Pt, b: Pt, ratio: number) => Math.hypot(a.x - b.x, (a.y - b.y) * ratio);
// 点 p と線分 ab の距離。指が速いと点が飛ぶので、通り道で当たりを見る
export const segmentDist = (p: Pt, a: Pt, b: Pt, ratio: number): number => {
  const dx = b.x - a.x;
  const dy = (b.y - a.y) * ratio;
  const len2 = dx * dx + dy * dy;
  const k = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * ratio * dy) / len2));
  return Math.hypot(p.x - a.x - dx * k, (p.y - a.y) * ratio - dy * k);
};

export type Dir = 'left' | 'right' | 'up' | 'down';
// 触り始めからの動きがどの向きか。短いうちは null（指を置いただけで決まらないように）
export const swipeDir = (from: Pt, to: Pt, ratio: number, minPct: number): Dir | null => {
  const dx = to.x - from.x;
  const dy = (to.y - from.y) * ratio;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < minPct) return null;
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
};

// ---------- 1. たため ----------

export const FOLD_SWIPE = P.fold.swipePct;
// 両そで → 上下半分 →（速いとき）左右半分。右へはらうと左のそでがたたまれる
export const foldSteps = (seed: number, speed: number): Dir[] => {
  const r = rng(seed);
  const side = (): Dir => (r() < 0.5 ? 'right' : 'left');
  const first = side();
  const steps: Dir[] = [first, first === 'right' ? 'left' : 'right', r() < 0.5 ? 'up' : 'down', side()];
  return steps.slice(0, Math.round(bySpeed(P.fold.stepsMin, P.fold.stepsMax, speed)));
};

// ---------- 2. 重ねろ ----------

const STACK_EDGE = 16;
export const STACK_BASE_X = 50;
export const stackNeed = (speed: number): number => Math.round(bySpeed(P.stack.platesMin, P.stack.platesMax, speed));
export const stackFallMs = (speed: number): number => P.stack.fallMs / speed;
// index 枚目の皿が出てから since ミリ秒後の横位置。左右どちらの端から来るかは 1 枚ごとに変わる
export const plateX = (seed: number, index: number, since: number, speed: number): number => {
  const fromRight = rng(seed + index * 101)() < 0.5;
  const lap = (Math.max(0, since) / (P.stack.sweepMs / speed)) % 2;
  const p = lap < 1 ? lap : 2 - lap;
  return STACK_EDGE + (100 - STACK_EDGE * 2) * (fromRight ? 1 - p : p);
};
export const stackOk = (x: number, below: number): boolean => Math.abs(x - below) <= P.stack.tolerancePct;

// ---------- 3. 分別しろ ----------

export type Bin = 'burn' | 'can';
export const TRASH = { banana: 'burn', bone: 'burn', tissue: 'burn', soda: 'can', tin: 'can' } as const satisfies Record<string, Bin>;
export type Trash = keyof typeof TRASH;
export const SORT_SWIPE = P.sort.swipePct;
export const sortQuestion = (seed: number, speed: number): { left: Bin; items: Trash[] } => {
  const r = rng(seed);
  const count = Math.round(bySpeed(P.sort.itemsMin, P.sort.itemsMax, speed));
  const left: Bin = r() < 0.5 ? 'burn' : 'can';
  // 両方のゴミ箱を必ず 1 回は使う（同じ向きにはらい続けるだけで通らないように）
  const of = (bin: Bin) => shuffleWith(r, (Object.keys(TRASH) as Trash[]).filter((k) => TRASH[k] === bin));
  const burn = of('burn');
  const can = of('can');
  const rest = shuffleWith(r, [...burn.slice(1), ...can.slice(1)]);
  return { left, items: shuffleWith(r, [burn[0], can[0], ...rest.slice(0, count - 2)]) };
};
export const sortOk = (left: Bin, item: Trash, dir: 'left' | 'right'): boolean => (TRASH[item] === left) === (dir === 'left');

// ---------- 4. 吸いとれ ----------

export type VacuumRoom = { dust: Pt[]; socks: Pt[] };
// 4×4 のマスに 1 つずつ置く。靴下のとなりのほこりも、靴下に触れずに吸える間隔になる
export const vacuumRoom = (seed: number, speed: number): VacuumRoom => {
  const r = rng(seed);
  const dust = Math.round(bySpeed(P.vacuum.dustMin, P.vacuum.dustMax, speed));
  const socks = Math.round(bySpeed(P.vacuum.socksMin, P.vacuum.socksMax, speed));
  const spots = shuffleWith(r, Array.from({ length: 16 }, (_, i) => i)).map((c) => ({
    x: 14 + (c % 4) * 24 + between(r, -2, 2),
    y: 24 + Math.floor(c / 4) * 21 + between(r, -2, 2),
  }));
  return { dust: spots.slice(0, dust), socks: spots.slice(dust, dust + socks) };
};
export type VacuumRun = { got: number[]; sock: number | null };
export const VACUUM_START: VacuumRun = { got: [], sock: null };
export const stepVacuum = (run: VacuumRun, a: Pt, b: Pt, room: VacuumRoom, ratio: number): VacuumRun => {
  if (run.sock !== null || run.got.length >= room.dust.length) return run;
  const sock = room.socks.findIndex((s) => segmentDist(s, a, b, ratio) <= P.vacuum.sockPct);
  if (sock >= 0) return { ...run, sock };
  const more = room.dust.flatMap((d, i) => (!run.got.includes(i) && segmentDist(d, a, b, ratio) <= P.vacuum.suckPct ? [i] : []));
  return more.length > 0 ? { ...run, got: [...run.got, ...more] } : run;
};

// ---------- 5. 歯をみがけ ----------

// 上の歯と下の歯の境目（%）。絵の口の真ん中と合わせる
export const MOUTH_MIDDLE = 56;
export type BrushRun = { from: number | null; dir: -1 | 0 | 1; rows: [number, number] };
export const BRUSH_START: BrushRun = { from: null, dir: 0, rows: [0, 0] };
export const brushNeed = (speed: number): number => Math.round(bySpeed(P.brush.strokesMin, P.brush.strokesMax, speed));
// 触り始め。回数は残し、動きの起点だけ置き直す
export const startBrush = (run: BrushRun, p: Pt): BrushRun => ({ ...run, from: p.x, dir: 0 });
// 向きを変えながら strokePct 以上動くたびに 1 回と数える（同じ向きに動かし続けても 1 回）
export const stepBrush = (run: BrushRun, p: Pt, need: number): BrushRun => {
  if (run.from === null) return startBrush(run, p);
  const d = p.x - run.from;
  // 数え終えた向きにまだ進んでいる間は、折り返しの起点を先へ送る
  if (run.dir !== 0 && Math.sign(d) === run.dir) return { ...run, from: p.x };
  if (Math.abs(d) < P.brush.strokePct) return run;
  const row = p.y < MOUTH_MIDDLE ? 0 : 1;
  const rows: [number, number] = [...run.rows];
  rows[row] = Math.min(need, rows[row] + 1);
  return { from: p.x, dir: d > 0 ? 1 : -1, rows };
};
export const brushDone = (run: BrushRun, need: number): boolean => run.rows.every((n) => n >= need);

// ---------- 6. 鍵を開けろ ----------

export const KEY_CENTER: Pt = { x: 50, y: 54 };
export type Turn = { dir: 1 | -1; deg: number };
// dir は 1 が右回り。二重ロックは逆向きにもう 1 回
export const keyTurns = (seed: number, speed: number): Turn[] => {
  const dir = rng(seed)() < 0.5 ? 1 : -1;
  if (speed < P.key.doubleFromSpeed) return [{ dir, deg: P.key.turnDeg }];
  return [
    { dir, deg: P.key.doubleTurnDeg },
    { dir: dir === 1 ? -1 : 1, deg: P.key.doubleTurnDeg },
  ];
};
// 鍵穴を中心に、指が a から b へ何度回ったか（右回りが正）。中心のすぐ近くは少しの動きで大きく回ってしまうので数えない
export const turnedDeg = (a: Pt, b: Pt, ratio: number): number => {
  const v = (p: Pt) => ({ x: p.x - KEY_CENTER.x, y: (p.y - KEY_CENTER.y) * ratio });
  const p = v(a);
  const q = v(b);
  if (Math.hypot(p.x, p.y) < 5 || Math.hypot(q.x, q.y) < 5) return 0;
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

// ---------- 7. 開？閉？ ----------

export type Visitor = { who: 'friend' | 'ghost'; openLeft: boolean };
export const elevatorVisitors = (seed: number, speed: number): Visitor[] => {
  const r = rng(seed);
  const count = Math.round(bySpeed(P.elevator.visitorsMin, P.elevator.visitorsMax, speed));
  // 友だちとおばけを必ず両方出す（片方のボタンの連打で通らないように）
  const whos: Visitor['who'][] = ['friend', 'ghost'];
  while (whos.length < count) whos.push(r() < 0.5 ? 'friend' : 'ghost');
  return shuffleWith(r, whos).map((who) => {
    const swap = r() < 0.5;
    return { who, openLeft: speed >= P.elevator.swapFromSpeed ? !swap : true };
  });
};
export const elevatorOk = (v: Visitor, button: 'open' | 'close'): boolean => (v.who === 'friend') === (button === 'open');
export const elevatorSettleMs = (speed: number): number => P.elevator.settleMs / speed;

// ---------- 8. お釣りは？ ----------

export type ChangeQuestion = { target: number; coins: number[] };
// 5・10・50・100・500 は小さいほうが必ず大きいほうを割り切るので、大きい順に取れば必ず答えにたどり着く
export const changeQuestion = (seed: number, speed: number): ChangeQuestion => {
  const r = rng(seed);
  const kinds = speed >= P.change.wideFromSpeed ? [500, 100, 50, 10, 5] : [100, 50, 10];
  const any = () => kinds[randInt(r, 0, kinds.length - 1)];
  // 答えは 2 種類以上の硬貨にする（同じ硬貨を並べるだけの問題を避ける）
  const answer = shuffleWith(r, kinds).slice(0, 2);
  while (answer.length < P.change.need) answer.push(any());
  const extra = Array.from({ length: P.change.extra }, any);
  return { target: answer.reduce((a, b) => a + b, 0), coins: shuffleWith(r, [...answer, ...extra]) };
};
export const paidSum = (q: ChangeQuestion, paid: number[]): number => paid.reduce((sum, i) => sum + q.coins[i], 0);

// ---------- 9. 詰めこめ ----------

export const FOODS = ['milk', 'fish', 'melon', 'cheese', 'pudding'] as const;
export type Food = (typeof FOODS)[number];
export type FridgeItem = { food: Food | 'shoe'; home: Pt; slot: Pt | null };
export const FRIDGE_SLOTS: Pt[] = [
  { x: 33, y: 24 },
  { x: 67, y: 24 },
  { x: 33, y: 49 },
  { x: 67, y: 49 },
];
// 4 つの棚のうち 1 つは最初から埋まっている。残り 3 つに合う食材を下から運ぶ
export const fridgeQuestion = (seed: number, speed: number): { filled: { food: Food; slot: Pt }; items: FridgeItem[] } => {
  const r = rng(seed);
  const foods = shuffleWith(r, FOODS);
  const slots = shuffleWith(r, FRIDGE_SLOTS);
  const list: Omit<FridgeItem, 'home'>[] = [0, 1, 2].map((i) => ({ food: foods[i], slot: slots[i] }));
  if (speed >= P.fridge.decoyFromSpeed) list.push({ food: 'shoe', slot: null });
  const gap = list.length > 3 ? 23 : 30;
  return {
    filled: { food: foods[3], slot: slots[3] },
    items: shuffleWith(r, list).map((it, i) => ({ ...it, home: { x: 50 + (i - (list.length - 1) / 2) * gap, y: 84 } })),
  };
};
export type FridgeRun = { placed: number[]; drag: number | null; at: Pt };
export const FRIDGE_START: FridgeRun = { placed: [], drag: null, at: { x: 0, y: 0 } };
export const grabFood = (run: FridgeRun, p: Pt, items: FridgeItem[], ratio: number): FridgeRun => {
  let best: number | null = null;
  items.forEach((it, i) => {
    const d = dist(p, it.home, ratio);
    if (!run.placed.includes(i) && d <= P.fridge.grabPct && (best === null || d < dist(p, items[best].home, ratio))) best = i;
  });
  return { ...run, drag: best, at: p };
};
// 合うすき間に近づいたら、指を離すのを待たずに入れる（速いときに置く操作の細かさで失敗させないため）
export const dragFood = (run: FridgeRun, p: Pt, items: FridgeItem[], ratio: number): FridgeRun => {
  if (run.drag === null) return run;
  const { slot } = items[run.drag];
  if (slot && dist(p, slot, ratio) <= P.fridge.snapPct) return { placed: [...run.placed, run.drag], drag: null, at: p };
  return { ...run, at: p };
};
export const fridgeFull = (run: FridgeRun, items: FridgeItem[]): boolean => items.every((it, i) => it.slot === null || run.placed.includes(i));

// ---------- 10. ひっくり返せ ----------

export const FLIP_SIDES = P.flip.sides;
export const flipCookMs = (seed: number): number[] => {
  const r = rng(seed);
  return Array.from({ length: FLIP_SIDES }, () => between(r, P.flip.cookMinMs, P.flip.cookMaxMs));
};
export const flipAirMs = (speed: number): number => P.flip.flipMs / speed;
// 焼け具合。0 が生、1 でまっ黒
export const bakedRatio = (ms: number, cookMs: number, speed: number): number => Math.max(0, Math.min(1, (ms * speed) / cookMs));
export type Baked = 'raw' | 'good' | 'burnt';
export const bakedGrade = (baked: number): Baked => (baked < P.flip.goodFromRatio ? 'raw' : baked <= P.flip.goodToRatio ? 'good' : 'burnt');
