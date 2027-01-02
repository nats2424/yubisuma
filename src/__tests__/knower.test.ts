// 知らんぷり（仮。1 人だけ答えを知っている人がまざる質問ゲーム。Issue #65）：お題・質問の判定・役の決め方・進行・勝ち負け
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import doc from '../../docs/strategy/insider-game/01-topics-30.md?raw';
import {
  ASK_MINUTES,
  AWAY_MS,
  init,
  isUsedUp,
  MAX_PLAYERS,
  pickTopic,
  presence,
  QUESTIONS_MAX,
  reduce,
  ROLE_MS,
  RULES_MS,
  schedule,
  seenOf,
  suspects,
  TALK_MS,
  votersOf,
  type KnowerAction,
  type KnowerState,
} from '../games/knower/logic';
import { cleanQuestion, QUESTION_MAX, questionProblem, sameQuestion } from '../games/knower/text';
import { KINDS, TOPICS } from '../games/knower/topics';
import { rng, setRandomSource, setRecordingScript } from '../games/random';
import type { Presence } from '../games/types';
import { WORD_PAIRS } from '../games/wordwolf/words';

beforeEach(() => setRandomSource(rng(11)));
afterEach(() => {
  setRandomSource(null);
  setRecordingScript(null);
});

const people = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `人${i}` }));
const NOW = 1_000;
const act = (s: KnowerState, by: string, a: KnowerAction) => reduce(s, a, by, NOW);
const tick = (s: KnowerState) => {
  const t = schedule(s)!;
  return reduce(s, t.action, 'system', t.at);
};
// ルール説明を終えて、役を見る段階
const roles = (n: number, options = {}) => tick(init(people(n), 0, options));
// 質問の段階まで進めた状態と、役ごとの人
const asking = (n = 5) => {
  const s = tick(roles(n));
  const others = s.order.filter((id) => id !== s.giver && id !== s.knower);
  return { s, giver: s.giver, knower: s.knower, others };
};
const voting = (n = 5) => {
  const { s, ...who } = asking(n);
  return { s: tick(act(s, who.giver, { type: 'hit' })), ...who };
};

describe('お題', () => {
  it('番号・言葉は重ならず、資料（01-topics-30.md）の一覧と種類まで同じ', () => {
    expect(new Set(TOPICS.map((t) => t.id)).size).toBe(TOPICS.length);
    expect(new Set(TOPICS.map((t) => t.word)).size).toBe(TOPICS.length);
    for (const t of TOPICS) expect(doc, t.id).toContain(`| ${t.id} | ${t.word} | ${KINDS[t.kind].label} |`);
  });

  it('ワードウルフのお題と重ならない', () => {
    const wolf = new Set(WORD_PAIRS.flat());
    expect(TOPICS.filter((t) => wolf.has(t.word))).toEqual([]);
  });

  it('定番の質問は、どれもそのまま送れて、同じ種類の中で重ならず、お題の言葉を含まない', () => {
    for (const [kind, { quick }] of Object.entries(KINDS)) {
      for (const q of quick) {
        expect(cleanQuestion(q), q).toBe(q);
        expect(questionProblem(q), q).toBeNull();
        expect(quick.filter((x) => sameQuestion(x, q)), q).toHaveLength(1);
        expect(TOPICS.filter((t) => t.kind === kind && q.includes(t.word)), q).toEqual([]);
      }
    }
  });
});

describe('質問の整形と判定（ブラフゲームと同じ基準）', () => {
  it('「？」を付けても付けなくても同じ形になり、もう一度通しても変わらない', () => {
    for (const raw of ['家にある', '家にある？', '家にある?', ' 家にある ？？ ', '「家にある？」', '家に​ある？']) expect(cleanQuestion(raw), raw).toBe('家にある');
    for (const raw of ['食べ物？甘い？', 'え！？', '(家)?']) expect(cleanQuestion(cleanQuestion(raw)), raw).toBe(cleanQuestion(raw));
  });

  it('空・長すぎ・記号だけ・URL・禁止語は送れない', () => {
    expect(questionProblem(cleanQuestion('？？'))).toBe('empty');
    expect(questionProblem(cleanQuestion('あ'.repeat(QUESTION_MAX) + '？'))).toBeNull();
    expect(questionProblem(cleanQuestion('あ'.repeat(QUESTION_MAX + 1)))).toBe('long');
    expect(questionProblem(cleanQuestion('🍙'))).toBe('format');
    expect(questionProblem(cleanQuestion('http://a.co'))).toBe('format');
    expect(questionProblem(cleanQuestion('レイプ'))).toBe('ng');
    for (const raw of [undefined, null, 1, {}, 'あ'.repeat(5000)]) expect(cleanQuestion(raw)).toBe('');
  });
});

describe('役とお題の決め方', () => {
  it('出題者と知ってる人は別の人で、どちらも参加者', () => {
    for (let seed = 0; seed < 200; seed++) {
      setRandomSource(rng(seed));
      const s = init(people(4 + (seed % 5)), 0);
      expect(s.order).toContain(s.giver);
      expect(s.order).toContain(s.knower);
      expect(s.giver).not.toBe(s.knower);
      expect(suspects(s)).not.toContain(s.giver);
    }
  });

  it('「もう一度」を続けても、お題は 30 回重ならず、出題者は全員に回ってから次の周に入り、続けて同じ人にならない', () => {
    for (let seed = 0; seed < 50; seed++) {
      setRandomSource(rng(seed));
      let s = init(people(5), 0);
      const topics = [s.topic.id];
      const givers = [s.giver];
      for (let i = 1; i < 90; i++) {
        s = init(people(5), 0, {}, s);
        expect(s.topic.id).not.toBe(topics.at(-1));
        expect(s.giver).not.toBe(givers.at(-1));
        topics.push(s.topic.id);
        givers.push(s.giver);
      }
      expect(new Set(topics.slice(0, TOPICS.length)).size).toBe(TOPICS.length);
      for (let i = 0; i < 90; i += 5) expect(new Set(givers.slice(i, i + 5)).size).toBe(5);
      expect(s.seen.length).toBeLessThanOrEqual(TOPICS.length);
      expect(s.givers.length).toBeLessThanOrEqual(5);
    }
  });

  it('人が入れ替わっても、前の出題者が続けて選ばれない', () => {
    for (let seed = 0; seed < 100; seed++) {
      setRandomSource(rng(seed));
      const a = init(people(6), 0);
      const rest = people(6).filter((p) => p.id === a.giver || p.id === a.knower || p.id < 'p3');
      if (rest.length >= 4) expect(init(rest, 0, {}, a).giver).not.toBe(a.giver);
    }
  });

  it('前回の状態が壊れていても例外にせず、知らないお題の番号は引き継がない', () => {
    for (const prev of [null, 1, 'x', [], { seen: 1, givers: {} }, { seen: [1, '__proto__', 'IN-99'], givers: [null, 'p9'] }]) {
      const s = init(people(4), 0, {}, prev);
      expect(s.seen).toEqual([s.topic.id]);
      expect(s.givers).toEqual([s.giver]);
      expect(seenOf(prev)).toEqual([]);
    }
  });

  it('録画の台本は、番号でも言葉でもお題を指定できる', () => {
    setRecordingScript({ topics: ['IN-29'], micro: [] });
    expect(init(people(4), 0).topic.word).toBe('蚊');
    expect(pickTopic([], ['二度寝']).id).toBe('IN-22');
    expect(pickTopic(TOPICS.map((t) => t.id), []).id).not.toBe(TOPICS.at(-1)!.id);
  });
});

describe('ルール説明 → 役を見る', () => {
  const press = (s: KnowerState, ids: string[], phase: 'rules' | 'role' | 'talk' = 'rules') => ids.reduce((x, id) => act(x, id, { type: 'ready', phase }), s);

  it('最初の回は説明から始まり、全員が「わかった」を押すか、時間になったら役を見る', () => {
    const s = init(people(4), 0);
    expect([s.phase, schedule(s)!.at]).toEqual(['rules', RULES_MS]);
    // 同じ人の連打・観戦者は数えない
    const three = press(s, ['p0', 'p1', 'p1', 'p2', 'p2', 'よその人']);
    expect([three.phase, three.ready]).toEqual(['rules', ['p0', 'p1', 'p2']]);
    const all = press(three, ['p3']);
    expect([all.phase, all.until, all.ready]).toEqual(['role', NOW + ROLE_MS, []]);
    const late = tick(three);
    expect([late.phase, late.until, late.ready]).toEqual(['role', RULES_MS + ROLE_MS, []]);
  });

  it('遅れて届いた押下・早すぎる押下は、別の段階の押下として数えない', () => {
    const s = init(people(4), 0);
    for (const phase of ['role', 'talk'] as const) expect(press(s, s.order, phase)).toBe(s);
    const role = tick(s);
    expect(press(role, s.order, 'rules')).toBe(role);
    const talk = act(tick(role), s.giver, { type: 'hit' });
    expect(press(talk, s.order, 'rules')).toBe(talk);
  });

  it('説明の間は、質問・正解・投票を受け付けない', () => {
    const s = init(people(4), 0);
    expect(act(s, s.knower, { type: 'ask', text: '甘い' })).toBe(s);
    expect(act(s, s.giver, { type: 'hit' })).toBe(s);
    expect(act(s, s.giver, { type: 'vote', target: s.knower })).toBe(s);
  });

  it('「もう一度」では飛ばす。初めての人が加わったら全員に出し、人が減っただけなら出さない', () => {
    const first = roles(5);
    const again = init(people(5), NOW, {}, first);
    expect([again.phase, again.until]).toEqual(['role', NOW + ROLE_MS]);
    // 飛ばした回の次も、飛ばしたまま
    expect(init(people(5), NOW, {}, again).phase).toBe('role');
    expect(init(people(4), NOW, {}, again).phase).toBe('role');
    const joined = init(people(6), NOW, {}, again);
    expect([joined.phase, joined.until]).toEqual(['rules', NOW + RULES_MS]);
    expect(init(people(6), NOW, {}, tick(joined)).phase).toBe('role');
  });

  it('説明の途中で始め直した・中止になったときは、次の回でもう一度出す', () => {
    const s = press(init(people(4), 0), ['p0', 'p1']);
    expect(init(people(4), NOW, {}, s).phase).toBe('rules');
    expect(init(people(4), NOW, {}, reduce(s, { type: 'abort' }, 'system', NOW)).phase).toBe('rules');
  });

  it('前回の記録が壊れていたら、飛ばさずに説明から始める', () => {
    for (const briefed of [undefined, null, 1, 'p0', { 0: 'p0' }, [null, 1], ['p0', 'p0', 'p1', 'p2']]) expect(init(people(4), 0, {}, { briefed }).phase, String(briefed)).toBe('rules');
  });
});

describe('役を見る → 質問', () => {
  it('全員が「覚えた」を押すか、時間になったら質問に進む。質問の時間は設定どおり', () => {
    let s = roles(4, { askMinutes: 3 });
    expect(schedule(s)!.at).toBe(RULES_MS + ROLE_MS);
    for (const id of ['p0', 'p1', 'p1', 'p2', 'よその人']) s = act(s, id, { type: 'ready', phase: 'role' });
    expect(s.phase).toBe('role');
    expect(act(s, 'p3', { type: 'ready', phase: 'talk' })).toBe(s);
    s = act(s, 'p3', { type: 'ready', phase: 'role' });
    expect([s.phase, s.until, s.ready]).toEqual(['ask', NOW + 180_000, []]);
    const d = tick(roles(4));
    expect([d.phase, d.until]).toEqual(['ask', RULES_MS + ROLE_MS + ASK_MINUTES * 60_000]);
  });
});

describe('質問と返事', () => {
  it('返事が来るまで次は聞けず、同じ質問・送れない質問・出題者や観戦者の質問は入らない', () => {
    const { s: s0, giver, others } = asking();
    const [a, b] = others;
    let s = act(s0, a, { type: 'ask', text: '家にある?' });
    expect(s.questions).toEqual([{ by: a, text: '家にある', reply: null }]);
    expect(act(s, a, { type: 'ask', text: '甘い' })).toBe(s);
    expect(act(s, b, { type: 'ask', text: 'いえにある' })).not.toBe(s); // 漢字とかなの違いまでは見ない
    for (const text of ['家にある', '', '？', 'あ'.repeat(21), '土人', 3, null]) expect(act(s, b, { type: 'ask', text } as KnowerAction), String(text)).toBe(s);
    for (const by of [giver, 'よその人', '__proto__']) expect(act(s, by, { type: 'ask', text: '甘い' })).toBe(s);
    s = act(s, giver, { type: 'reply', q: 0, reply: 'yes' });
    expect(act(s, a, { type: 'ask', text: '甘い' }).questions).toHaveLength(2);
  });

  it('返事ができるのは出題者だけ。押しまちがいは直せる。形のおかしい操作は無視する', () => {
    const { s: s0, giver, knower, others } = asking();
    const s = act(s0, knower, { type: 'ask', text: '甘い' });
    for (const by of [knower, others[0], 'よその人']) expect(act(s, by, { type: 'reply', q: 0, reply: 'yes' })).toBe(s);
    for (const a of [{ q: 1, reply: 'yes' }, { q: -1, reply: 'yes' }, { q: '0', reply: 'yes' }, { q: 0.5, reply: 'no' }, { q: 0, reply: 'hit' }, { q: 0 }, { q: 'length', reply: 'no' }]) {
      expect(act(s, giver, { type: 'reply', ...a } as KnowerAction), JSON.stringify(a)).toBe(s);
    }
    const no = act(s, giver, { type: 'reply', q: 0, reply: 'no' });
    expect(act(no, giver, { type: 'reply', q: 0, reply: 'no' })).toBe(no);
    expect(act(no, giver, { type: 'reply', q: 0, reply: 'both' }).questions[0].reply).toBe('both');
    for (const a of [null, 1, 'x', {}, { type: '__proto__' }]) expect(act(s, giver, a as unknown as KnowerAction)).toBe(s);
  });

  it('ふせると言葉が状態から消え、聞いた人と返事は残る。返事待ちをふせたら、その人は次を聞ける', () => {
    const { s: s0, giver, others } = asking();
    const [a, b] = others;
    let s = act(s0, a, { type: 'ask', text: 'いやな言葉' });
    expect(act(s, 'よその人', { type: 'hide', q: 0 })).toBe(s);
    s = act(s, b, { type: 'hide', q: 0 });
    expect(JSON.stringify(s)).not.toContain('いやな言葉');
    expect(s.questions[0]).toEqual({ by: a, text: '', reply: null, hidden: true });
    expect(act(s, giver, { type: 'reply', q: 0, reply: 'yes' })).toBe(s);
    expect(act(s, giver, { type: 'hit', q: 0 })).toBe(s);
    s = act(s, a, { type: 'ask', text: '甘い' });
    expect(s.questions).toHaveLength(2);
    // 結果の画面でもふせられる
    const over = act({ ...s, phase: 'over' }, b, { type: 'hide', q: 1 });
    expect(over.questions[1].text).toBe('');
  });

  it('1 人が聞いてふせるのをくり返しても、ほかの人の分は減らない', () => {
    for (const n of [4, 8]) {
      const { s: s0, others } = asking(n);
      let s = s0;
      for (let i = 0; i < QUESTIONS_MAX; i++) {
        s = act(s, others[0], { type: 'ask', text: '家にある' });
        s = act(s, others[0], { type: 'hide', q: s.questions.length - 1 });
      }
      expect(s.questions).toHaveLength(Math.floor(QUESTIONS_MAX / (n - 1)));
      expect(isUsedUp(s, others[0])).toBe(true);
      expect(isUsedUp(s, others[1])).toBe(false);
      expect(act(s, others[1], { type: 'ask', text: '家にある' })).not.toBe(s);
    }
  });
});

describe('正解 → 話し合い → 投票', () => {
  it('正解は出題者だけが押せる。口で当てたときは質問の番号なし', () => {
    const { s: s0, giver, others } = asking();
    const s = act(s0, others[0], { type: 'ask', text: s0.topic.word });
    for (const by of [...others, s.knower]) expect(act(s, by, { type: 'hit', q: 0 })).toBe(s);
    expect(act(s, giver, { type: 'hit', q: 5 })).toBe(s);
    const t = act(s, giver, { type: 'hit', q: 0 });
    expect([t.phase, t.hit, t.until]).toEqual(['talk', 0, NOW + TALK_MS]);
    expect(act(s, giver, { type: 'hit' }).hit).toBeNull();
    // 話し合いに入ったら、質問も返事もできない
    expect(act(t, others[1], { type: 'ask', text: '甘い' })).toBe(t);
    expect(act(t, giver, { type: 'reply', q: 0, reply: 'no' })).toBe(t);
  });

  it('話し合いは、過半数が押すか、時間になったら投票へ', () => {
    const { s: s0, giver } = asking(6);
    let s = act(s0, giver, { type: 'hit' });
    expect(tick(s).phase).toBe('vote');
    for (const id of ['p0', 'p1', 'p2']) s = act(s, id, { type: 'ready', phase: 'talk' });
    expect(act(s, 'p2', { type: 'ready', phase: 'talk' })).toBe(s);
    expect(s.phase).toBe('talk');
    expect(act(s, 'p3', { type: 'ready', phase: 'talk' }).phase).toBe('vote');
  });

  it('自分・出題者・参加していない人には投票できない。全員がそろうまで変えられる', () => {
    const { s, giver, knower, others } = voting();
    const [a, b] = others;
    for (const target of [a, giver, 'よその人', '__proto__', undefined]) expect(act(s, a, { type: 'vote', target } as KnowerAction), String(target)).toBe(s);
    expect(act(s, 'よその人', { type: 'vote', target: a })).toBe(s);
    let v = act(s, a, { type: 'vote', target: b });
    v = act(v, a, { type: 'vote', target: knower });
    expect(votersOf(v, b)).toEqual([]);
    expect(votersOf(v, knower)).toEqual([a]);
    // 出題者も投票する
    expect(votersOf(act(v, giver, { type: 'vote', target: knower }), knower)).toHaveLength(2);
  });

  it('知ってる人が単独で最多なら見つかった、同数・別の人・だれも投票しないなら逃げ切り', () => {
    const { s, giver, knower, others } = voting(5);
    const [a, b, c] = others;
    const play = (votes: [string, string][]) => tick(votes.reduce((x, [by, target]) => act(x, by, { type: 'vote', target }), s)).outcome;
    expect(play([[a, knower]])).toBe('found');
    expect(play([[a, knower], [b, knower], [c, a], [giver, b]])).toBe('found');
    expect(play([[a, knower], [b, a]])).toBe('escaped');
    expect(play([[a, b], [knower, b]])).toBe('escaped');
    expect(play([])).toBe('escaped');
    // 全員が投票したら、時間を待たずに終わる
    const all = ([[a, knower], [b, knower], [c, knower], [giver, knower], [knower, a]] as const).reduce((x, [by, target]) => act(x, by, { type: 'vote', target }), s);
    expect([all.phase, all.outcome]).toEqual(['over', 'found']);
    expect(schedule(all)).toBeNull();
  });
});

describe('時間切れ', () => {
  it('お題が当たらなければ、話し合いと投票をせずに全員の負け', () => {
    const { s } = asking();
    const o = tick(s);
    expect([o.phase, o.outcome]).toEqual(['over', 'timeout']);
  });

  it('時計の操作はホスト（system）だけ', () => {
    const { s } = asking();
    for (const type of ['advance', 'away', 'back', 'abort'] as const) for (const by of [...s.order, 'よその人']) expect(act(s, by, { type })).toBe(s);
  });
});

describe('出題者が抜けたとき', () => {
  const who = (x: Partial<Presence>): Presence => ({ left: [], online: [], offline: [], ...x });

  it('退出したらすぐ、接続が切れただけなら猶予のあとに、その回を終わらせる', () => {
    const { s, giver } = asking();
    const off = who({ offline: [giver] });
    expect(presence(s, who({ online: s.order }), NOW)).toBeNull();
    expect(presence(s, who({ left: [giver] }), NOW)).toEqual({ type: 'abort' });
    const away = reduce(s, presence(s, off, NOW)!, 'system', NOW);
    expect(away.awayUntil).toBe(NOW + AWAY_MS);
    expect(presence(away, off, NOW + AWAY_MS - 1)).toBeNull();
    expect(presence(away, off, NOW + AWAY_MS)).toEqual({ type: 'abort' });
    expect(reduce(away, { type: 'abort' }, 'system', NOW).outcome).toBe('aborted');
    // 猶予を過ぎていても、いないと確かめられるまでは終わらせない。時刻だけで終わる予定も入れない
    expect(presence(away, who({}), NOW + AWAY_MS + 1)).toBeNull();
    expect(schedule(away)).toEqual({ at: s.until, action: { type: 'advance' } });
    const back = reduce(away, presence(away, who({ online: [giver] }), NOW + AWAY_MS + 1)!, 'system', NOW);
    expect(back).toEqual(s);
  });

  it('ルール説明の間も同じ。退出したらすぐ終わり、切れただけなら猶予を次の段階へ引き継ぐ', () => {
    const s = init(people(5), 0);
    expect(presence(s, who({ left: [s.giver] }), NOW)).toEqual({ type: 'abort' });
    expect(reduce(s, { type: 'abort' }, 'system', NOW).outcome).toBe('aborted');
    const away = reduce(s, presence(s, who({ offline: [s.giver] }), NOW)!, 'system', NOW);
    const role = tick(away);
    expect([role.phase, role.awayUntil]).toEqual(['role', NOW + AWAY_MS]);
    expect(presence(role, who({ online: s.order }), NOW)).toEqual({ type: 'back' });
  });

  it('残り時間のほうが短ければ、ふつうに時間切れになる', () => {
    const { s } = asking();
    const away = reduce(s, { type: 'away' }, 'system', s.until - 1000);
    expect(tick(away).outcome).toBe('timeout');
  });

  it('ほかの人が抜けても、お題が当たったあとに出題者が抜けても、続く', () => {
    const { s, giver, knower, others } = asking();
    expect(presence(s, who({ left: [knower], offline: others, online: [giver] }), NOW)).toBeNull();
    const t = act(reduce(s, { type: 'away' }, 'system', NOW), giver, { type: 'hit' });
    expect(t.awayUntil).toBeNull();
    for (const x of [t, tick(t), tick(tick(t))]) {
      expect(presence(x, who({ left: [giver] }), NOW)).toBeNull();
      expect(reduce(x, { type: 'abort' }, 'system', NOW)).toBe(x);
    }
  });
});

it('参加者を水増しした偽の状態では、何もしない（SEC-12 と同じ）', () => {
  const s = { ...asking().s, order: people(MAX_PLAYERS + 1).map((p) => p.id) };
  expect(act(s, 'p0', { type: 'ask', text: '甘い' })).toBe(s);
});
