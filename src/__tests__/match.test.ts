// 一致ゲーム（ボス協力型）：お題データ・答えのそろえ方・出題・進行・集計
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  ANSWER_MAX,
  bestHit,
  bestPartners,
  BOSS_HP,
  canonical,
  cleanAnswer,
  countedIds,
  damageOf,
  finishers,
  GATHER_MS,
  groupAnswers,
  HIT_MS,
  init,
  isOver,
  isWin,
  MERGE_MS,
  normalize,
  pickTopics,
  reduce,
  ROUNDS,
  schedule,
  seenOf,
  WRITE_MS,
  type MatchAction,
  type MatchState,
} from '../games/match/logic';
import { topicOf, TOPICS } from '../games/match/topics';
import { random, rng, setRandomSource, setRecordingScript } from '../games/random';

const people = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}` }));

beforeEach(() => setRandomSource(rng(1)));
afterEach(() => {
  setRandomSource(null);
  setRecordingScript(null);
});

// タイマーを 1 回進める
const tick = (s: MatchState): MatchState => {
  const t = schedule(s)!;
  return reduce(s, t.action, 'system', t.at);
};
const act = (s: MatchState, by: string, a: MatchAction, now = s.until - 1) => reduce(s, a, by, now);
const write = (s: MatchState, by: string, text: string) => act(s, by, { type: 'write', round: s.round, text });
// 参加順に答えを入れて、そろえる局面（誰も書かなければ hit）まで進める。null は書かない
const fill = (s: MatchState, texts: (string | null)[]): MatchState => {
  const t = texts.reduce((x, text, i) => (text === null ? x : write(x, x.order[i], text)), s);
  return t.phase === 'write' ? tick(t) : t;
};
// お題を決めて始める
const startWith = (topic: string, n = 4) => {
  setRecordingScript({ topics: [topic], micro: [] });
  return init(people(n), 0);
};
const shape = (s: MatchState) => s.groups.map((g) => [g.label, g.ids.length]);

describe('お題データ', () => {
  it('30 個が M-01〜M-30 で並び、割合の合計は 100、一致の区分は割合から計算した値と合う', () => {
    expect(TOPICS.map((t) => t.id)).toEqual(Array.from({ length: 30 }, (_, i) => `M-${String(i + 1).padStart(2, '0')}`));
    for (const t of TOPICS) {
      expect(t.other + t.answers.reduce((sum, a) => sum + a.pct, 0), t.id).toBe(100);
      const same = t.answers.reduce((sum, a) => sum + (a.pct / 100) ** 2, 0);
      expect(t.fit, t.id).toBe(same >= 0.27 ? 'high' : same >= 0.195 ? 'mid' : 'low');
    }
    expect(TOPICS.filter((t) => t.star).map((t) => t.id)).toEqual(['M-01', 'M-11', 'M-18', 'M-26', 'M-29']);
    const count = (fit: string) => TOPICS.filter((t) => t.fit === fit).length;
    expect([count('high'), count('mid'), count('low')]).toEqual([10, 15, 5]);
  });

  it('代表の答えは送れる長さで、1 つの言い方が 2 つの答えに当たらない', () => {
    for (const t of TOPICS) {
      const owner = new Map<string, string>();
      for (const a of t.answers) {
        expect(cleanAnswer(a.label)).toBe(a.label);
        for (const w of [a.label, ...a.alias]) {
          expect(owner.get(normalize(w)) ?? a.label, `${t.id} ${w}`).toBe(a.label);
          owner.set(normalize(w), a.label);
          expect(canonical(t.id, w)).toBe(a.label);
        }
      }
    }
  });
});

describe('答えのそろえ方', () => {
  it('全角・半角、大文字・小文字、カタカナ・ひらがな、空白・記号・絵文字の違いをそろえる', () => {
    for (const w of ['ＬＩＮＥ', 'line', 'L I N E', 'LINE！', 'LINE😀', 'Line❤️']) expect(normalize(w)).toBe('line');
    expect(normalize('ﾘﾝｺﾞ')).toBe(normalize('りんご'));
    expect(normalize('リンゴ')).toBe('りんご');
  });

  it('長音は残し、記号や絵文字だけの答えは書いたまま比べる', () => {
    expect(normalize('ビール')).not.toBe(normalize('ビル'));
    expect(normalize('ﾋﾞｰﾙ')).toBe(normalize('ビール'));
    expect(normalize('😀')).toBe('😀');
    expect(normalize('😀')).not.toBe(normalize('😂'));
    expect(normalize('？')).not.toBe('');
  });

  it('代表の答えは、辞書か分布にあればその表記、なければ組でいちばん多い書き方', () => {
    const by = (topic: string, words: string[]) => {
      const ids = words.map((_, i) => `p${i}`);
      return groupAnswers(topic, ids, Object.fromEntries(words.map((w, i) => [`p${i}`, w])));
    };
    expect(by('M-05', ['唐揚げ', 'カラアゲ', 'から揚げ'])).toMatchObject([{ label: 'からあげ', ids: ['p0', 'p1', 'p2'], hidden: false }]);
    expect(by('M-10', ['インスタ', 'ツイッター', 'エックス', 'x'])).toMatchObject([{ label: 'Instagram' }, { label: 'X' }]);
    // 載っていない答え
    expect(by('M-05', ['ミートボール', 'みーとぼーる', 'みーとぼーる'])).toMatchObject([{ label: 'みーとぼーる' }]);
    // 知らないお題（版の違うホスト）でも、自動の変換だけでそろう
    expect(by('M-99', ['リンゴ', 'りんご'])).toHaveLength(1);
  });

  it('__proto__ などの答えでも集計が壊れない', () => {
    const s = fill(startWith('M-05'), ['__proto__', '__proto__', 'constructor', 'toString']);
    expect(shape(s)).toEqual([['constructor', 1], ['toString', 1], ['__proto__', 2]]);
    expect(tick(s).log[0].damage).toBe(17);
  });

  it('cleanAnswer：前後の空白・制御文字を除き、1〜12 文字だけを通す', () => {
    expect(cleanAnswer('  から\u0000あげ\n ')).toBe('からあげ');
    expect(cleanAnswer('‮からあげ')).toBe('からあげ');
    expect(cleanAnswer('あ'.repeat(ANSWER_MAX))).toHaveLength(ANSWER_MAX);
    expect(cleanAnswer('👨‍👩‍👧')).toBe('👨‍👩‍👧');
    // 絵文字の合成と、濁点の結合文字は残す
    for (const ok of ['\u2764\ufe0f\u200d\u{1f525}', 'か\u3099き']) expect(cleanAnswer(ok)).toBe(ok);
    for (const bad of ['', '   ', '​', '‍', '　', 'あ'.repeat(ANSWER_MAX + 1), null, undefined, 1, {}, ['あ']]) expect(cleanAnswer(bad)).toBeNull();
  });
});

describe('出題', () => {
  // 同じ部屋で続けて遊ぶ。shown は 1 回ごとに画面に出す問数（途中で倒したつもり）
  const play = (n: number, games: number, shown = () => ROUNDS) => {
    const all: string[][] = [];
    let seen: string[] = [];
    for (let g = 0; g < games; g++) {
      let s = init(people(n), 0, {}, g === 0 ? undefined : { seen });
      const k = shown();
      while (s.round < k) s = tick(s);
      all.push(s.topics.slice(0, k).map((t) => t.id));
      seen = seenOf(s);
    }
    return all;
  };
  const lows = (ids: string[]) => ids.filter((id) => topicOf(id)!.fit === 'low').length;

  it('同じ部屋で 5 回続けても、お題が 1 つも重ならない（2〜10 人・多数のシード）', () => {
    for (let seed = 0; seed < 300; seed++) {
      setRandomSource(rng(seed));
      for (const n of [2, 3, 4, 10]) {
        const ids = play(n, 5).flat();
        expect(new Set(ids).size, `seed ${seed}・${n} 人`).toBe(30);
      }
    }
  });

  it('途中で倒す回が混ざっても、5 回までは重ならず、1 問目は ★、△ は 1 問まで（3 人以上は毎回 1 問入る）', () => {
    for (let seed = 0; seed < 300; seed++) {
      setRandomSource(rng(seed));
      const games = play(4, 5, () => 2 + Math.floor(random() * 5));
      expect(new Set(games.flat()).size).toBe(games.flat().length);
      for (const g of games) {
        expect(topicOf(g[0])!.star).toBe(true);
        expect(g.slice(1).some((id) => topicOf(id)!.star)).toBe(false);
        expect(lows(g)).toBeLessThanOrEqual(1);
      }
      for (const g of play(4, 5)) expect(lows(g)).toBe(1);
    }
  });

  it('2 人は 2 問目以降 ◎ を先に使い、なくなったら新しい ○ → △', () => {
    for (let seed = 0; seed < 100; seed++) {
      setRandomSource(rng(seed));
      const fits = play(2, 5).map((g) => g.slice(1).map((id) => topicOf(id)!.fit).sort());
      expect(fits).toEqual([
        Array(5).fill('high'),
        ['high', 'high', 'mid', 'mid', 'mid'],
        Array(5).fill('mid'),
        Array(5).fill('mid'),
        Array(5).fill('low'),
      ]);
    }
  });

  it('30 個を使い切ったら古い順に出し、直前の回とは重ならない', () => {
    for (let seed = 0; seed < 100; seed++) {
      setRandomSource(rng(seed));
      const games = play(4, 10);
      expect([...games[5]].sort()).toEqual([...games[0]].sort());
      for (let i = 1; i < games.length; i++) {
        expect(games[i].filter((id) => games[i - 1].includes(id))).toEqual([]);
        expect(new Set(games[i]).size).toBe(ROUNDS);
        expect(topicOf(games[i][0])!.star).toBe(true);
      }
    }
  });

  it('並びは毎回変わる（△ の位置が決まっていない）', () => {
    const orders = new Set<string>();
    const lowAt = new Set<number>();
    for (let i = 0; i < 200; i++) {
      const t = pickTopics(4);
      orders.add(t.map((x) => x.id).join());
      lowAt.add(t.findIndex((x) => x.fit === 'low'));
    }
    expect(orders.size).toBeGreaterThan(195);
    expect([...lowAt].sort()).toEqual([1, 2, 3, 4, 5]);
  });

  it('途中で倒して出なかったお題は、出題済みにならない', () => {
    let s = init(people(2), 0);
    while (s.phase !== 'over') s = s.phase === 'write' ? fill(s, ['同じ', '同じ']) : tick(s);
    expect(s.round).toBe(2);
    expect(s.seen).toEqual(s.topics.slice(0, 2).map((t) => t.id));
  });

  it('前回の状態からは seen だけを、形を確かめて引き継ぐ', () => {
    for (const bad of [undefined, null, 1, 'x', {}, { seen: 'M-01' }, { seen: { 0: 'M-01' } }]) expect(seenOf(bad)).toEqual([]);
    expect(seenOf({ seen: ['M-02', 1, null, 'M-99', '__proto__', 'M-02', 'M-01'] })).toEqual(['M-02', 'M-01']);
    const s = init(people(3), 1000, {}, { seen: ['M-02'], hp: 1, log: [1], misses: { p0: 9 } });
    expect(s).toMatchObject({ hp: BOSS_HP, maxHp: BOSS_HP, log: [], misses: { p0: 0 }, round: 1, phase: 'write', until: 1000 + WRITE_MS });
    expect(s.seen).toEqual(['M-02', s.topics[0].id]);
  });

  it('録画の台本は、番号でも文でもその順で先頭に出す', () => {
    setRecordingScript({ topics: ['M-05', topicOf('M-30')!.q, 'ないお題', 'M-05'], micro: [] });
    const s = init(people(4), 0, {}, { seen: ['M-05'] });
    expect(s.topics.slice(0, 2)).toEqual([{ id: 'M-05', q: topicOf('M-05')!.q }, { id: 'M-30', q: topicOf('M-30')!.q }]);
    expect(new Set(s.topics.map((t) => t.id)).size).toBe(ROUNDS);
  });
});

describe('進行', () => {
  it('全員が書いたらすぐそろえる。締め切りまでは書き直せる', () => {
    let s = startWith('M-05', 3);
    s = write(s, 'p0', '卵焼き');
    s = write(s, 'p0', '唐揚げ');
    expect(write(s, 'p0', '唐揚げ')).toBe(s);
    s = write(write(s, 'p1', 'ハンバーグ'), 'p2', 'カラアゲ');
    expect(s).toMatchObject({ phase: 'gather', until: WRITE_MS - 1 + GATHER_MS + MERGE_MS, answers: { p0: '唐揚げ' } });
    // 小さい組 → 大きい組
    expect(shape(s)).toEqual([['ハンバーグ', 1], ['からあげ', 2]]);
    expect(write(s, 'p1', 'からあげ')).toBe(s);
    s = tick(s);
    expect(s).toMatchObject({ phase: 'hit', hp: 97, log: [{ damage: 33, counted: 3, hp: 97, topic: { id: 'M-05' } }] });
    const at = s.until;
    s = tick(s);
    expect(s).toMatchObject({ phase: 'write', round: 2, until: at + WRITE_MS, answers: {}, groups: [] });
  });

  it('ダメージの表（01 §3.7）', () => {
    const table: [number[], number, number][] = [
      [[2], 2, 100], [[2, 1], 3, 33], [[2, 1, 1], 4, 17], [[2, 1, 1, 1], 5, 10], [[2, 1, 1, 1, 1], 6, 7],
      [[2, 2], 4, 33], [[2, 2, 1], 5, 20], [[2, 2, 1, 1], 6, 13],
      [[3], 3, 100], [[3, 1], 4, 50], [[3, 1, 1], 5, 30], [[3, 1, 1, 1], 6, 20],
      [[4], 4, 100], [[4, 1], 5, 60], [[4, 1, 1], 6, 40],
      [[5], 5, 100], [[5, 1], 6, 67], [[1, 1, 1], 3, 0], [[10], 10, 100],
    ];
    for (const [sizes, n, damage] of table) expect(damageOf(sizes, n), `${sizes} / ${n}`).toBe(damage);
    expect(damageOf([1], 1)).toBe(0);
    expect(damageOf([], 0)).toBe(0);
  });

  it('誰も書かなかった問は、そろえる局面を飛ばして 0 ダメージ', () => {
    const s = tick(startWith('M-05'));
    expect(s).toMatchObject({ phase: 'hit', until: WRITE_MS + HIT_MS, hp: BOSS_HP, groups: [], log: [{ damage: 0, counted: 4 }] });
  });

  it('2 問続けて書かなかった人は、書くまで人数に数えず、待たない', () => {
    let s = tick(tick(fill(startWith('M-05'), ['a', 'a', 'a', null])));
    expect(s.log[0]).toMatchObject({ counted: 4, damage: 50 });
    s = fill(s, ['a', 'b', 'b', null]);
    expect(s.misses.p3).toBe(2);
    s = tick(tick(s));
    expect(s.log[1]).toMatchObject({ counted: 3, damage: 33 });
    // 3 人が書いたら、4 人目を待たずに進む
    expect(fill(s, ['a', 'b', 'c']).phase).toBe('gather');
    // 書けば戻る
    const back = write(s, 'p3', 'a');
    expect(countedIds(back)).toHaveLength(4);
    expect(tick(fill(back, ['a', 'b', 'c'])).log[2]).toMatchObject({ counted: 4, damage: 17 });
  });

  it('こうげき！は、カードがそろってから効き、2 つ届いても 1 回だけ', () => {
    const s = fill(startWith('M-05', 2), ['a', 'a']);
    const open = s.until - MERGE_MS;
    const attack: MatchAction = { type: 'attack', round: 1 };
    expect(reduce(s, attack, 'p0', open - 1)).toBe(s);
    const h = reduce(s, attack, 'p0', open);
    expect(h).toMatchObject({ phase: 'hit', hp: 30, until: open + HIT_MS });
    expect(reduce(h, attack, 'p1', open)).toBe(h);
    const r2 = fill(tick(h), ['a', 'b']);
    expect(act(r2, 'p1', attack)).toBe(r2);
  });

  it('HP が 0 になったら、その問で終わる。6 問で倒せなければ逃げられる', () => {
    let s = startWith('M-05', 2);
    s = tick(tick(fill(s, ['からあげ', '唐揚げ'])));
    s = tick(fill(s, ['同じ', '同じ']));
    expect(s).toMatchObject({ phase: 'hit', hp: 0 });
    expect(isWin(s)).toBe(false);
    s = tick(s);
    expect([s.phase, isWin(s), isOver(s), finishers(s), schedule(s)]).toEqual(['over', true, true, ['同じ'], null]);
    expect(reduce(s, { type: 'advance' }, 'system', s.until)).toBe(s);

    let lose = startWith('M-05', 2);
    while (!isOver(lose)) lose = tick(lose);
    expect([lose.round, lose.log.length, isWin(lose), bestHit(lose), bestPartners(lose), finishers(lose)]).toEqual([6, 6, false, null, null, []]);
  });

  it('まとめる・元に戻す。3 つまとめても、戻すと自動の組に分かれる', () => {
    const s = fill(startWith('M-21', 5), ['マリオカート', 'マリオ', 'スーパーマリオ', 'マリカー', 'ポケモン']);
    const m1 = act(s, 'p4', { type: 'merge', round: 1, a: 'p0', b: 'p2' });
    expect(shape(m1)).toEqual([['マリカー', 1], ['ポケモン', 1], ['マリオ', 3]]);
    const m2 = act(m1, 'p0', { type: 'merge', round: 1, a: 'p3', b: 'p1' });
    expect(m2.groups[1]).toMatchObject({ ids: ['p0', 'p1', 'p2', 'p3'], label: 'マリオ' });
    expect(m2.groups[1].parts).toHaveLength(3);
    // 同じ操作がもう一度届いても変わらない
    expect(act(m2, 'p0', { type: 'merge', round: 1, a: 'p3', b: 'p1' })).toBe(m2);
    expect(act(m2, 'p0', { type: 'split', round: 1, id: 'p2' }).groups).toEqual(s.groups);
    expect(act(s, 'p0', { type: 'split', round: 1, id: 'p1' })).toBe(s);
    expect(act(m2, 'p0', { type: 'attack', round: 1 }).log[0].damage).toBe(60);
  });

  it('ふせると、その組の言葉が状態のどこにも残らず、ダメージは変わらない', () => {
    const s = fill(startWith('M-05'), ['ひみつ', 'ヒミツ', 'ナイショ', 'からあげ']);
    const m = act(s, 'p3', { type: 'merge', round: 1, a: 'p0', b: 'p2' });
    const h = act(m, 'p3', { type: 'hide', round: 1, id: 'p1' });
    expect(JSON.stringify(h)).not.toMatch(/ひみつ|ヒミツ|ナイショ/);
    expect(h.answers).toEqual({ p0: '', p1: '', p2: '', p3: 'からあげ' });
    expect(act(h, 'p3', { type: 'hide', round: 1, id: 'p1' })).toBe(h);
    expect(act(h, 'p0', { type: 'merge', round: 1, a: 'p0', b: 'p3' })).toBe(h);
    // 元に戻しても、ふせたまま
    expect(act(h, 'p0', { type: 'split', round: 1, id: 'p0' }).groups.filter((g) => g.hidden && g.label === '')).toHaveLength(2);
    const done = tick(h);
    expect(done.log[0]).toMatchObject({ damage: 50, counted: 4 });
    expect(finishers(done)).toEqual([]);
  });

  it('不正な形・局面違い・round 違い・参加者でない人の操作は、同じ状態を返す', () => {
    const w = startWith('M-05');
    const g = fill(w, ['a', 'a', 'b', 'c']);
    const bad: unknown[] = [
      null, undefined, 1, 'attack', [], {}, { type: 'write' }, { type: 'write', round: 1 }, { type: 'write', round: 1, text: {} },
      { type: 'write', round: 1, text: 'あ'.repeat(13) }, { type: 'write', round: 2, text: 'a' }, { type: 'write', round: '1', text: 'a' },
      { type: 'merge', round: 1, a: 'p0' }, { type: 'merge', round: 1, a: 'p0', b: 'p1' }, { type: 'merge', round: 1, a: ['p0'], b: 'p2' },
      { type: 'merge', round: 1, a: 'p0', b: '__proto__' }, { type: 'merge', round: 2, a: 'p0', b: 'p2' },
      { type: 'split', round: 1, id: 'p0' }, { type: 'split', round: 1, id: null }, { type: 'hide', round: 1, id: 'いない' }, { type: 'hide', round: 0, id: 'p0' },
      { type: 'attack' }, { type: 'attack', round: 2 }, { type: 'advance' }, { type: '__proto__', round: 1 },
    ];
    for (const s of [w, g, tick(g)]) for (const a of bad) expect(act(s, 'p0', a as MatchAction), JSON.stringify(a)).toBe(s);
    for (const a of [{ type: 'attack', round: 1 }, { type: 'merge', round: 1, a: 'p0', b: 'p2' }, { type: 'hide', round: 1, id: 'p0' }] as MatchAction[]) {
      expect(act(w, 'p0', a)).toBe(w);
      expect(act(g, '観戦者', a)).toBe(g);
      expect(act(g, 'system', a)).toBe(g);
    }
    expect(write(w, '観戦者', 'a')).toBe(w);
  });
});

describe('集計', () => {
  it('いちばん息が合った人・大きいダメージ・とどめの言葉（同じ大きさなら全部）', () => {
    let s = startWith('M-05');
    s = tick(tick(fill(s, ['a', 'a', 'b', 'c'])));
    s = tick(fill(s, ['a', 'a', 'b', 'b']));
    expect(finishers(s)).toEqual(['a', 'b']);
    expect(bestPartners(s)).toEqual({ ids: ['p0', 'p1'], count: 2 });
    expect(bestHit(s)).toEqual({ round: 2, damage: 33 });
  });
});

describe('倒せる割合（分布からくじを引くシミュレーション）', () => {
  // 「その他」は誰ともそろわない答えとして扱う（01 §2 と同じ仮定）
  const draw = (topicId: string, who: number) => {
    let r = random() * 100;
    for (const a of topicOf(topicId)!.answers) if ((r -= a.pct) < 0) return a.label;
    return `その他${who}`;
  };
  // 同じ部屋で games 回続けて遊ぶのを trials 部屋ぶん。何回目かごとの倒せた割合
  const winRates = (n: number, games: number, trials: number) => {
    const wins = Array<number>(games).fill(0);
    for (let t = 0; t < trials; t++) {
      let prev: MatchState | undefined;
      for (let g = 0; g < games; g++) {
        let s = init(people(n), 0, {}, prev);
        while (!isOver(s)) s = s.phase === 'write' ? fill(s, s.order.map((_, i) => draw(s.topics[s.round - 1].id, i))) : tick(s);
        if (isWin(s)) wins[g]++;
        prev = s;
      }
    }
    return wins.map((w) => w / trials);
  };

  // 01 §3.7 の表は 4 人 70%・2 人 60%。出題の決まり（★ は 1 問目だけ、3 人以上は △ を毎回 1 問）が後から決まったぶん、
  // 実際は少し低い（2 万部屋で 4 人 66%・2 人 57%）。お題や HP を変えて大きくずれたら気づけるように見張る
  it('1 回目は 4 人で約 66%、2 人で約 57%。2 人は ◎ が足りなくなり、続けるほど下がる', () => {
    const [four] = winRates(4, 1, 2000);
    const two = winRates(2, 3, 2000);
    expect(Math.abs(four - 0.66)).toBeLessThan(0.04);
    expect(Math.abs(two[0] - 0.57)).toBeLessThan(0.04);
    expect(two[2]).toBeLessThan(two[0]);
    expect(two[2]).toBeGreaterThan(0.4);
  });
});
