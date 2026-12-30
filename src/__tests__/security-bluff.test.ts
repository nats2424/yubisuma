// Security：文字を自由に書くゲーム（ブラフゲーム、Issue #61）への攻撃の再現（05-security-report.md の SEC-07〜11）
import { describe, expect, it } from 'vitest';
import { bestLies, init, ranking, reduce, roundOf, type BluffAction, type BluffState } from '../games/bluff/logic';
import { BLUFF_QUESTIONS } from '../games/bluff/questions';
import { cleanLie, hasNgWord, lieProblem } from '../games/bluff/text';
import { parseWireMessage } from '../room/protocol';

const byId = (id: string) => BLUFF_QUESTIONS.find((q) => q.id === id)!;
const P = ['a', 'b', 'c'].map((id) => ({ id, name: id }));
const act = (s: BluffState, by: string, a: BluffAction) => reduce(s, a, by, s.until - 1);
const tick = (s: BluffState) => reduce(s, { type: 'advance' }, 'system', s.until);

describe('ブラフゲーム（自由入力）', () => {
  it('SEC-07: 見えない文字を挟んだ本当の答え・禁止語を受け付けない', () => {
    for (const q of BLUFF_QUESTIONS) {
      const [head, ...rest] = [...q.answer];
      for (const v of ['︀', '͏', '\u{E0100}']) expect(lieProblem(cleanLie(head + v + rest.join('')), q), q.id).toBe('truth');
    }
    for (const t of ['ち︀んこ', '土︀人', 'き︀ちがい']) expect(hasNgWord(cleanLie(t))).toBe(true);
  });

  it('SEC-08: 結果画面に出る嘘は、どの問題のものでも結果画面でふせられる', () => {
    let s = tick(init(P, 0, { rounds: 3 }));
    for (let round = 1; round <= 3; round++) {
      for (const p of P) s = act(s, p.id, { type: 'lie', round, text: `いやな言葉${p.id}${round}` });
      s = act(s, 'b', { type: 'vote', round, option: roundOf(s).options.findIndex((o) => o.by.includes('a')) });
      s = tick(tick(s));
    }
    expect(s.phase).toBe('over');
    expect(bestLies(s).map((l) => l.round)).toEqual([1, 2, 3]);
    const before = ranking(s);
    for (const l of bestLies(s)) s = act(s, 'c', { type: 'hide', round: l.round, option: l.option });
    expect(JSON.stringify(s)).not.toContain('いやな言葉a');
    expect(bestLies(s)).toEqual([]);
    // 結果が出たあとにふせても、順位は動かない
    expect(ranking(s)).toEqual(before);
    for (const round of [0, 4, 1.5, '__proto__', undefined]) expect(act(s, 'c', { type: 'hide', round, option: 0 } as BluffAction)).toBe(s);
    expect(act(s, 'c', { type: 'hide', round: 1, option: s.log[0].options.findIndex((o) => o.truth) })).toBe(s);
  });

  it('SEC-09: プレイヤー ID に system は使えない（タイマー専用の操作を出せてしまう）', () => {
    expect(parseWireMessage({ v: 2, t: 'join', from: 'system', name: 'x' }, 'ABCD')).toBeNull();
  });

  it('SEC-10: 禁止語をたまたま含む、ふつうの言葉は通す', () => {
    const words = ['キッチンコンロ', 'キッチンポット', 'ワクチンコーナー', 'レンチンコロッケ', 'ワンマンコンサート', 'アンパンマンコラボ', '肉まんコロッケ', 'ロマンコメディ', 'ジャーマンコーヒー',
      'アニメクラブ', 'グルメクラブ', 'カメクラゲ', 'あめくらい', 'スイカタワー', 'あそびっこ', 'とびっこ', 'プレイプール', 'おなかだし', 'おなかだして寝る', '背中出し', '真ん中出し',
      '被害児童', '障害児', '非人気', '非人工', '米軍基地外', '雰囲気違い', '電気違い', 'ゆきちがい', 'すきちがい', 'おばあちゃんころがし', 'レザーメンテ', '花がいじける'];
    expect(words.filter((w) => hasNgWord(cleanLie(w)))).toEqual([]);
    const ng = ['ちんこ', 'チンコ', '巨大ちんこ', 'ちんこ丸出し', 'ゾウのちんこ', 'おまんこ', 'レイプ', '土人', '土人の家', 'ガイジ', 'お前はキチガイ', 'nigger'];
    expect(ng.filter((w) => !hasNgWord(cleanLie(w)))).toEqual([]);
  });

  it('SEC-11: 長音を似た記号・漢字の「一」に替えた本当の答えを受け付けない', () => {
    for (const t of ['ビ一ル', 'ビ―ル', 'ビ-ル', 'ビ─ル', 'ビ－ル']) expect(lieProblem(cleanLie(t), byId('BF-28')), t).toBe('truth');
    expect(lieProblem(cleanLie('ロ一ラ一スケ一ト'), byId('BF-26'))).toBe('truth');
  });
});
