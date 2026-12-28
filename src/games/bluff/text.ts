// 自由に書いた嘘の整形と判定（純粋関数）。
// 画面（送る前の案内）とホスト（受け付けの最終判断）が同じ関数を使い、「押せたのに消えた」を起こさない
import { LIE_MAX, type BluffQuestion } from './questions';

// 極端に長い入力を正規化にかけないための足切り（12 文字の嘘には十分な長さ）
const RAW_MAX = 100;

// 画面に出す形にそろえる。全角・半角の違いや、かぎかっこ・句点が付いていると「人が書いた嘘」だとばれるため
export const cleanLie = (raw: unknown): string => {
  if (typeof raw !== 'string' || raw.length > RAW_MAX) return '';
  return raw
    .normalize('NFKC')
    // 改行・制御文字・見えない文字・文字の向きを変える文字（表示を崩せる）を取り除く
    .replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, ' ')
    .replace(/\p{C}/gu, '')
    // 文字として数えられるのに何も見えないもの（ハングルの埋め草・点字の空白）。空欄の嘘が並ばないように
    .replace(/[\u115F\u1160\u2800]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s「『【(]+|[\s」』】)。、]+$/g, '');
};

// 見た目の長さ。String.length だと絵文字などが 2 文字に数えられる
export const lieLength = (text: string): number => Array.from(text).length;

// 同じ言葉かを比べるための形：カタカナ → ひらがな、大文字 → 小文字、空白・記号はなくす
export const keyOf = (text: string): string =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
    .replace(/[^\p{L}\p{N}\p{M}]/gu, '');

// 差別語と露骨な性的表現だけの短い一覧（D-102）。軽い下ネタは止めない。
// 当て字や言いかえは防げないので、残りは「ふせる」に任せる。keyOf の形（ひらがな・小文字）で書く
const NG_WORDS = [
  'せっくす', 'ちんこ', 'ちんぽ', 'まんこ', 'おめこ', 'ふぇらちお', 'くんにりんぐす', 'おなにー', 'ざーめん', 'れいぷ', '強姦', '輪姦', '中出し', 'なかだし',
  '気違い', '基地外', '害児', 'めくら', 'つんぼ', 'びっこ', 'かたわ', '土人', '支那人', 'ちょん公', 'ちゃんころ', '穢多', '非人', 'くろんぼ', '黒んぼ',
  'nigger', 'nigga', 'faggot',
];
// 上の言葉をたまたま含む、ふつうの言葉。先に取り除いてから調べる
const SAFE_WORDS = [
  'ぱちんこ', 'おめこぼし', 'くれいぷ', 'どれいぷ',
  'めくらまし', 'めくらべ', 'ちびっこ', 'かたわら', 'かたわれ', '土人形', '非人道', '非人間', '非人情',
];
// 短くて、ふつうの言葉（害獣・苦いなど）にも入りやすいもの。全体がこれだけのときに止める
const NG_WHOLE = ['がいじ', 'にがー'];
// 「聞きちがい」「行きちがい」のように、前に動詞が付くものは通す（後読み (?<!) は古い iOS で動かないので使わない）
const NG_KICHIGAI = /(^|[^\p{Script=Han}いきかおは])きちがい/u;

export const hasNgWord = (text: string): boolean => {
  const whole = keyOf(text);
  if (NG_WHOLE.includes(whole) || NG_KICHIGAI.test(whole)) return true;
  const key = SAFE_WORDS.reduce((k, w) => k.split(w).join(' '), whole);
  return NG_WORDS.some((w) => key.includes(w));
};

export type LieProblem = 'empty' | 'long' | 'format' | 'ng' | 'truth';

// 送れない理由（送れるなら null）。text は cleanLie を通したもの
export const lieProblem = (text: string, q: Pick<BluffQuestion, 'answer' | 'near' | 'same'>): LieProblem | null => {
  if (text === '') return 'empty';
  if (lieLength(text) > LIE_MAX) return 'long';
  // 文字か数字が 1 つもない（絵文字・記号だけ）、URL、飾りの記号を重ねて枠をはみ出す文字
  if (!/[\p{L}\p{N}]/u.test(text) || /:\/\/|www\.|\.(com|net|org|jp|io|me)\b/i.test(text) || /\p{M}{2}/u.test(text)) return 'format';
  if (hasNgWord(text)) return 'ng';
  const key = keyOf(text);
  if (key === keyOf(q.answer) || q.near.some((w) => key.includes(keyOf(w))) || q.same?.some((w) => key === keyOf(w))) return 'truth';
  return null;
};
