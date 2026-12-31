import { shuffle, type GameOptions, type GamePlayer, type Scheduled } from '../types';
import { recordingScript } from '../random';
import { topicOf, TOPICS, type Topic } from './topics';

// 仕様と契約の正本：docs/strategy/match-game/00-brief.md
export const ROUNDS = 6;
export const BOSS_HP = 130; // 人数によって変えない（01 §3.7）
export const WRITE_MS = 30_000;
export const GATHER_MS = 4_000; // カードがそろうのを見せる時間。この間はまとめる・攻撃を受け付けない
export const MERGE_MS = 10_000;
export const HIT_MS = 6_000;
export const ANSWER_MAX = 12;
export const MAX_PLAYERS = 10;
// 続けてこの回数書かなかった人は、書くまで人数に数えない（抜けた人がいると、ほぼ倒せなくなるため）
const MISS_LIMIT = 2;
// 散りやすいお題（△）は 1 回にこの数まで
const LOW_CAP = 1;

export type Part = { ids: string[]; label: string }; // 自動の判定でそろった組。label は代表の答え
export type Group = Part & { parts: Part[]; hidden: boolean }; // parts が 2 つ以上なら、人がまとめた組。hidden なら label は ''
export type RoundLog = {
  topic: { id: string; q: string };
  answers: Record<string, string>;
  groups: Group[];
  counted: number; // ダメージの計算に数えた人数（N）
  damage: number;
  hp: number; // 攻撃の後の HP
};
export type MatchState = {
  order: string[];
  topics: { id: string; q: string }[]; // 今回の 6 問（topics[round - 1] が今のお題）
  round: number;
  phase: 'write' | 'gather' | 'hit' | 'over';
  until: number;
  hp: number; // hit に入った時点で、もう減った後の値
  maxHp: number;
  answers: Record<string, string>; // 今の問の答え（書いたまま。ふせた答えは ''）
  groups: Group[]; // 今の問の組。小さい組 → 大きい組の順。write の間は []
  misses: Record<string, number>; // 続けて書かなかった回数。2 以上なら人数に数えない
  log: RoundLog[]; // 攻撃まで終わった問（hit に入ったときに足す）
  seen: string[]; // この部屋で実際に画面に出したお題（古い順）
};
export type MatchAction =
  | { type: 'write'; round: number; text: string }
  | { type: 'merge'; round: number; a: string; b: string } // a・b は、それぞれの組にいる誰か 1 人の ID
  | { type: 'split'; round: number; id: string } // まとめた組を元に戻す
  | { type: 'hide'; round: number; id: string } // その組の言葉をふせる（戻せない。ダメージは変わらない）
  | { type: 'attack'; round: number }
  | { type: 'advance' }; // タイマー（system）だけ

// ── 答えのそろえ方 ──

// 送れる答えか。前後の空白・制御文字を除いて 1〜12 文字なら、その文字列を返す。View の送信ボタンの判定にも使う。
// 見えない文字（文字の向きを変えるもの、空白に見える U+3164・U+2800 など）も除く。残すと、空のカードや、
// 見た目が同じなのに別の組になる答えができる（SEC-13）。絵文字の形を決める ZWJ（U+200D）と U+FE0F だけは残す
export const cleanAnswer = (text: unknown): string | null => {
  if (typeof text !== 'string') return null;
  const t = text.replace(/(?![\u200d\ufe0f])[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}\u2800]/gu, '').trim();
  const length = [...t].length;
  return length > ANSWER_MAX || !/[^\p{Z}\p{Cf}\p{M}]/u.test(t) ? null : t;
};

// 比べるための形：全角・半角と大文字・小文字をそろえ、カタカナをひらがなにし、空白・記号・絵文字を除く。
// 長音「ー」は文字の扱い（\p{L}）なので残る。消すと「ビール」と「ビル」が同じになる
export const normalize = (text: string): string => {
  const t = text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ァ-ヶヽヾ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
  // 記号や絵文字だけの答えは、空にせず書いたまま比べる
  return t.replace(/[^\p{L}\p{N}\p{M}]|[\ufe00-\ufe0f\u20e3]/gu, '') || t;
};

// お題ごとの辞書（比べるための形 → 代表の答え）。答えには __proto__ なども書けるので、オブジェクトではなく Map で引く
const DICTS: ReadonlyMap<string, ReadonlyMap<string, string>> = new Map(
  TOPICS.map((t) => [t.id, new Map(t.answers.flatMap((a) => [a.label, ...a.alias].map((w) => [normalize(w), a.label] as const)))]),
);
// 辞書か分布にある答えなら、その代表の表記。版の違うホストが知らないお題を出していても落ちない
export const canonical = (topicId: string, text: string): string | undefined => DICTS.get(topicId)?.get(normalize(text));

// いちばん多いもの（同数なら先に出たもの）
const mostCommon = (words: readonly string[]): string | undefined => {
  const count = (w: string) => words.filter((x) => x === w).length;
  const top = Math.max(0, ...words.map(count));
  return words.find((w) => count(w) === top);
};

const labelOf = (topicId: string, answers: Record<string, string>, ids: readonly string[]): string => {
  const words = ids.map((id) => answers[id]);
  return mostCommon(words.map((w) => canonical(topicId, w)).filter((w) => w !== undefined)) ?? mostCommon(words) ?? '';
};

// 小さい組 → 大きい組。同じ大きさなら参加順（いちばん大きい組が最後にそろうのが笑いどころなので）
const sortGroups = (order: readonly string[], groups: readonly Group[]): Group[] => {
  const first = (g: Group) => Math.min(...g.ids.map((id) => order.indexOf(id)));
  return [...groups].sort((a, b) => a.ids.length - b.ids.length || first(a) - first(b));
};

export const groupAnswers = (topicId: string, order: readonly string[], answers: Record<string, string>): Group[] => {
  const byKey = new Map<string, string[]>();
  for (const id of order) {
    if (!Object.hasOwn(answers, id)) continue;
    const key = normalize(canonical(topicId, answers[id]) ?? answers[id]);
    byKey.set(key, [...(byKey.get(key) ?? []), id]);
  }
  const groups = [...byKey.values()].map((ids): Group => {
    const label = labelOf(topicId, answers, ids);
    return { ids, label, parts: [{ ids, label }], hidden: false };
  });
  return sortGroups(order, groups);
};

// 全員がそろったとき（N 人が 1 組）を 100 とした、そろった人どうしの組み合わせの割合
export const damageOf = (sizes: readonly number[], counted: number): number =>
  counted < 2 ? 0 : Math.round((sizes.reduce((sum, n) => sum + n * (n - 1), 0) / (counted * (counted - 1))) * 100);

// ── 出題 ──

// 優先順は ①この部屋でまだ出していない ＞ ②配分 ＞ ③ランダム（00-brief §3）。
// 1 問目は ★。2 問目以降は、2 人なら ◎ → ○ → △、3 人以上なら △ を 1 問入れて残りを ◎・○ から。
// seen は古い順。script（録画の台本）にお題の番号か文があれば、その順で先頭に出す
export const pickTopics = (players: number, seen: readonly string[] = [], script: readonly string[] = []): Topic[] => {
  const old = [...new Set(seen)].map(topicOf).filter((t) => t !== undefined);
  const fresh = shuffle(TOPICS.filter((t) => !old.includes(t)));
  const plain = fresh.filter((t) => !t.star);
  const of = (...fits: Topic['fit'][]) => plain.filter((t) => fits.includes(t.fit));
  // 2 人は 1 回そろわないだけで 0 ダメージなので、そろいやすいお題から使う
  const rest = players <= 2 ? [...of('high'), ...of('mid'), ...of('low')] : [...of('low').slice(0, LOW_CAP), ...of('high', 'mid'), ...of('low')];

  const fixed = [...new Set(script)].map((x) => TOPICS.find((t) => t.id === x || t.q === x)).filter((t) => t !== undefined);
  const out = [...new Set(fixed)].slice(0, ROUNDS);
  if (out.length === 0) {
    const star = fresh.find((t) => t.star);
    out.push(star ?? [...of('high', 'mid'), ...of('low')][0] ?? old.find((t) => t.star) ?? TOPICS[0]);
  }
  const head = out.length;
  const add = (pool: readonly Topic[], ok: (t: Topic) => boolean) => {
    for (const t of pool) if (out.length < ROUNDS && !out.includes(t) && ok(t)) out.push(t);
  };
  const underCap = (t: Topic) => t.fit !== 'low' || out.filter((x) => x.fit === 'low').length < LOW_CAP;
  // 配分を守って新しいお題 → 配分をあきらめて新しいお題 → 出題済み（古い順）。配分のために出題済みを使うことはしない。
  // ★ は次の回の 1 問目のために取っておき、ほかの新しいお題が足りないときだけ使う
  add(rest, underCap);
  add([...rest, ...fresh], () => true);
  add(old, (t) => !t.star && underCap(t));
  add(old, () => true);
  return [...out.slice(0, head), ...shuffle(out.slice(head))];
};

// この部屋で出したお題。状態は他の端末から届いたものかもしれないので、形を確かめ、いまあるお題の番号だけを残す
export const seenOf = (state: unknown): string[] => {
  const seen = typeof state === 'object' && state !== null ? (state as { seen?: unknown }).seen : undefined;
  return Array.isArray(seen) ? [...new Set(seen)].filter((x): x is string => typeof x === 'string' && topicOf(x) !== undefined) : [];
};

// ── 進行 ──

// 出題済みに数えるのは画面に出したときだけ（途中で倒して出なかったお題は、次の回にまだ使える）
const ask = (s: MatchState, round: number, now: number): MatchState => {
  const { id } = s.topics[round - 1];
  return { ...s, round, phase: 'write', until: now + WRITE_MS, answers: {}, groups: [], seen: [...s.seen.filter((x) => x !== id), id] };
};

export const init = (players: GamePlayer[], now: number, _options: GameOptions = {}, prev?: unknown): MatchState => {
  const seen = seenOf(prev);
  const order = players.map((p) => p.id);
  const base: MatchState = {
    order,
    topics: pickTopics(order.length, seen, recordingScript().topics).map(({ id, q }) => ({ id, q })),
    round: 1,
    phase: 'write',
    until: now,
    hp: BOSS_HP,
    maxHp: BOSS_HP,
    answers: {},
    groups: [],
    misses: Object.fromEntries(order.map((id) => [id, 0])),
    log: [],
    seen,
  };
  return ask(base, 1, now);
};

const wrote = (s: MatchState, id: string) => Object.hasOwn(s.answers, id);
const missesOf = (s: MatchState, id: string) => (Object.hasOwn(s.misses, id) ? s.misses[id] : 0);
// 人数に数える人（続けて書いていない人は、書くまで数えない・待たない）
export const countedIds = (s: MatchState): string[] => s.order.filter((id) => missesOf(s, id) < MISS_LIMIT);

const hit = (s: MatchState, now: number): MatchState => {
  const counted = countedIds(s).length;
  const damage = damageOf(s.groups.map((g) => g.ids.length), counted);
  const hp = Math.max(0, s.hp - damage);
  const entry: RoundLog = { topic: s.topics[s.round - 1], answers: s.answers, groups: s.groups, counted, damage, hp };
  return { ...s, phase: 'hit', until: now + HIT_MS, hp, log: [...s.log, entry] };
};

const closeWrite = (s: MatchState, now: number): MatchState => {
  const misses = Object.fromEntries(s.order.map((id) => [id, wrote(s, id) ? 0 : missesOf(s, id) + 1]));
  const groups = groupAnswers(s.topics[s.round - 1].id, s.order, s.answers);
  const closed = { ...s, misses, groups };
  // 誰も書かなかった問は、そろえるカードがないのですぐ次へ
  return groups.length === 0 ? hit(closed, now) : { ...closed, phase: 'gather', until: now + GATHER_MS + MERGE_MS };
};

const write = (s: MatchState, by: string, raw: unknown, now: number): MatchState => {
  const text = cleanAnswer(raw);
  if (s.phase !== 'write' || text === null || (wrote(s, by) && s.answers[by] === text)) return s;
  const next = { ...s, answers: { ...s.answers, [by]: text }, misses: { ...s.misses, [by]: 0 } };
  return countedIds(next).every((id) => wrote(next, id)) ? closeWrite(next, now) : next;
};

const groupWith = (s: MatchState, id: unknown) => s.groups.find((g) => g.ids.some((x) => x === id));
const swap = (s: MatchState, remove: readonly Group[], add: readonly Group[]): MatchState => ({
  ...s,
  groups: sortGroups(s.order, [...s.groups.filter((g) => !remove.includes(g)), ...add]),
});

const merge = (s: MatchState, a: unknown, b: unknown): MatchState => {
  const x = groupWith(s, a);
  const y = groupWith(s, b);
  // ふせた組は言葉が残っていないので、同じ意味かどうかを確かめられない
  if (!x || !y || x === y || x.hidden || y.hidden) return s;
  const ids = s.order.filter((id) => x.ids.includes(id) || y.ids.includes(id));
  const label = labelOf(s.topics[s.round - 1].id, s.answers, ids);
  return swap(s, [x, y], [{ ids, label, parts: [...x.parts, ...y.parts], hidden: false }]);
};

const split = (s: MatchState, id: unknown): MatchState => {
  const g = groupWith(s, id);
  if (!g || g.parts.length < 2) return s;
  return swap(s, [g], g.parts.map((p) => ({ ...p, parts: [p], hidden: g.hidden })));
};

// 画面で隠すだけだと、あとから入った人や共有の表示に言葉が残るので、状態から消す
const hide = (s: MatchState, id: unknown): MatchState => {
  const g = groupWith(s, id);
  if (!g || g.hidden) return s;
  const answers = Object.fromEntries(Object.entries(s.answers).map(([k, v]) => [k, g.ids.includes(k) ? '' : v]));
  return swap({ ...s, answers }, [g], [{ ids: g.ids, label: '', parts: g.parts.map((p) => ({ ids: p.ids, label: '' })), hidden: true }]);
};

export const reduce = (s: MatchState, act: MatchAction, by: string, now: number): MatchState => {
  if (typeof act !== 'object' || act === null) return s;
  // 組分けは人数の 2 乗の時間がかかる。参加者を何万人にも水増しした偽の状態を採用させられても、
  // ホストのタブが固まらないように何もしない（SEC-12。ホストは「ロビーに戻す」で抜けられる）
  if (s.order.length > MAX_PLAYERS) return s;
  if (act.type === 'advance') {
    if (by !== 'system') return s;
    if (s.phase === 'write') return closeWrite(s, now);
    if (s.phase === 'gather') return hit(s, now);
    if (s.phase !== 'hit') return s;
    return s.hp <= 0 || s.round >= s.topics.length ? { ...s, phase: 'over' } : ask(s, s.round + 1, now);
  }
  // round を合わせるのは、遅れて届いた操作を次の問の操作として数えないため
  if (!s.order.includes(by) || act.round !== s.round) return s;
  if (act.type === 'write') return write(s, by, act.text, now);
  if (s.phase !== 'gather' || now < s.until - MERGE_MS) return s;
  switch (act.type) {
    case 'merge':
      return merge(s, act.a, act.b);
    case 'split':
      return split(s, act.id);
    case 'hide':
      return hide(s, act.id);
    case 'attack':
      return hit(s, now);
    default:
      return s;
  }
};

export const schedule = (s: MatchState): Scheduled<MatchAction> => (s.phase === 'over' ? null : { at: s.until, action: { type: 'advance' } });

// 終了判定（結果画面・共有の表示に使う）
export const isOver = (s: MatchState): boolean => s.phase === 'over';

// ── 集計（表示用の純粋関数。View から呼ぶ） ──

export const isWin = (s: MatchState): boolean => s.phase === 'over' && s.hp <= 0;

// とどめの言葉：最後の問でいちばん大きい組（2 人以上・ふせていない）の答え。同じ大きさなら全部
export const finishers = (s: MatchState): string[] => {
  const groups = (s.log.at(-1)?.groups ?? []).filter((g) => g.ids.length >= 2 && !g.hidden);
  const top = Math.max(0, ...groups.map((g) => g.ids.length));
  return groups.filter((g) => g.ids.length === top).map((g) => g.label);
};

// いちばん息が合った人：のべ何人とそろったかが最大の人（同点なら全員）
export const bestPartners = (s: MatchState): { ids: string[]; count: number } | null => {
  const count = (id: string) => s.log.reduce((sum, r) => sum + (r.groups.find((g) => g.ids.includes(id))?.ids.length ?? 1) - 1, 0);
  const top = Math.max(0, ...s.order.map(count));
  return top === 0 ? null : { ids: s.order.filter((id) => count(id) === top), count: top };
};

// いちばん大きいダメージが出た問（同じなら先の問）
export const bestHit = (s: MatchState): { round: number; damage: number } | null => {
  const damage = Math.max(0, ...s.log.map((r) => r.damage));
  return damage === 0 ? null : { round: s.log.findIndex((r) => r.damage === damage) + 1, damage };
};
