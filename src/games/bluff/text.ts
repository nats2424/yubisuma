// 自由に書いた嘘の整形と判定（純粋関数）。
// 画面（送る前の案内）とホスト（受け付けの最終判断）が同じ関数を使い、「押せたのに消えた」を起こさない
import { LIE_MAX, type BluffQuestion } from './questions';

// 極端に長い入力を正規化にかけないための足切り（12 文字の嘘には十分な長さ）
const RAW_MAX = 100;

// 画面に出す形にそろえる。全角・半角の違いや、かぎかっこ・句点が付いていると「人が書いた嘘」だとばれるため
export const cleanLie = (raw: unknown): string => {
  if (typeof raw !== 'string' || raw.length > RAW_MAX) return '';
  const text = raw
    .normalize('NFKC')
    // 改行・制御文字・見えない文字・文字の向きを変える文字（表示を崩せる）を取り除く
    .replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, ' ')
    // \p{M} は、合成されずに残った飾り記号と異体字セレクタ。重ねて枠をはみ出す・見た目が同じ「本当の答え」を作る、を防ぐ（SEC-07）。
    // 濁点・半濁点は上の NFKC で文字と 1 つになっているので影響しない
    .replace(/[\p{C}\p{M}]/gu, '')
    // 文字として数えられるのに何も見えないもの（ハングルの埋め草・点字の空白）。空欄の嘘が並ばないように
    .replace(/[\u115F\u1160\u2800]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/[\s。、]+$/, '')
    .trim();
  // かっこは、全体が 1 組で囲まれているときだけ外す（片方だけ消えて不自然な形にならないように）
  return text.replace(/^[「『【(]([^「」『』【】()]*)[」』】)]$/, '$1').trim();
};

// 見た目の長さ。String.length だと絵文字などが 2 文字に数えられる
export const lieLength = (text: string): number => Array.from(text).length;

const toHiragana = (text: string) => text.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const lettersOnly = (text: string) => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

// 同じ言葉かを比べるための形：カタカナ → ひらがな、大文字 → 小文字、空白・記号はなくす。
// かなの後ろの横線や漢字の「一」は、長音に見せかけた「本当の答え」（ビ一ル）を見つけるため「ー」にそろえる（SEC-11）
export const keyOf = (text: string): string =>
  lettersOnly(toHiragana(text.normalize('NFKC')).replace(/([ぁ-ゖ])[一―─━‐‑‒–—−-]/g, '$1ー'));

// 差別語と露骨な性的表現だけの短い一覧（D-102）。軽い下ネタは止めない。
// 当て字や言いかえは防げないので、残りは「ふせる」に任せる。ひらがな・小文字で書く
const NG_WORDS = [
  'せっくす', 'ちんこ', 'ちんぽ', 'まんこ', 'おまんこ', 'おめこ', 'ふぇらちお', 'くんにりんぐす', 'おなにー', 'ざーめん', 'れいぷ', '強姦', '輪姦', 'なかだし',
  '害児', 'がいじ', 'めくら', 'つんぼ', 'びっこ', 'かたわ', '土人', '支那人', 'ちょん公', 'ちゃんころ', '穢多', '非人', 'にがー', 'くろんぼ', '黒んぼ',
];
// 前に動詞や漢字が付くとふつうの言葉になるもの（聞きちがい・雰囲気違い・真ん中出し）。言葉の頭にあるときだけ止める
const NG_HEAD_ONLY = ['きちがい', '気違い', '基地外', '中出し'];
const NG_LATIN = ['nigger', 'nigga', 'faggot'];

const scriptOf = (c: string): string => (/[ぁ-ゖ]/.test(c) ? 'hira' : /[ァ-ヶー]/.test(c) ? 'kata' : /\p{Script=Han}/u.test(c) ? 'han' : 'other');

// 部分一致だけで見ると「キッチンコンロ」「アニメクラブ」のように、2 つの言葉のつなぎ目で当たってしまう（SEC-10）。
// 前後が同じ文字の種類で続いていれば、別の言葉の一部とみなして通す（前が「の・な・が」なら言葉の切れ目とみなす）
export const hasNgWord = (text: string): boolean => {
  const raw = Array.from(lettersOnly(text));
  const kana = raw.map(toHiragana);
  const hit = (word: string): boolean => {
    const w = Array.from(word);
    for (let i = 0; i + w.length <= raw.length; i++) {
      if (!w.every((c, k) => kana[i + k] === c)) continue;
      const before = raw[i - 1];
      const after = raw[i + w.length];
      const cut = before === undefined || /[のなが]/.test(before);
      const strict = NG_HEAD_ONLY.includes(word) && scriptOf(raw[i]) !== 'kata';
      const headOk = cut || (!strict && scriptOf(before) !== scriptOf(raw[i]));
      const tailOk = after === undefined || (after !== 'ー' && scriptOf(after) !== scriptOf(raw[i + w.length - 1])) || /[のなが]/.test(after);
      if (headOk && tailOk) return true;
    }
    return false;
  };
  return [...NG_WORDS, ...NG_HEAD_ONLY].some(hit) || NG_LATIN.some((w) => raw.join('').includes(w));
};

export type TextProblem = 'empty' | 'long' | 'format' | 'ng';
export type LieProblem = TextProblem | 'truth';

// どのゲームでも送れない文字か（送れるなら null）。自由に文字を書くほかのゲーム（src/games/knower/）でも同じ基準にする。
// text は cleanLie を通したもの
export const textProblem = (text: string, max: number): TextProblem | null => {
  if (text === '') return 'empty';
  if (lieLength(text) > max) return 'long';
  // 文字か数字が 1 つもない（絵文字・記号だけ）、URL
  if (!/[\p{L}\p{N}]/u.test(text) || /:\/\/|www\.|\.(com|net|org|jp|io|me)\b/i.test(text)) return 'format';
  return hasNgWord(text) ? 'ng' : null;
};

// 送れない理由（送れるなら null）。text は cleanLie を通したもの
export const lieProblem = (text: string, q: Pick<BluffQuestion, 'answer' | 'near' | 'same'>): LieProblem | null => {
  const problem = textProblem(text, LIE_MAX);
  if (problem !== null) return problem;
  const key = keyOf(text);
  if (key === keyOf(q.answer) || q.near.some((w) => key.includes(keyOf(w))) || q.same?.some((w) => key === keyOf(w))) return 'truth';
  return null;
};
