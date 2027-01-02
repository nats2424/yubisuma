// 自由に書いた質問の整形と判定（純粋関数）。
// ブラフゲームと同じく、画面（送る前の案内）とホスト（受け付けの最終判断）が同じ関数を使う。文字の基準もブラフゲームのものをそのまま使う
import { cleanLie, keyOf, lieLength, textProblem, type TextProblem } from '../bluff/text';

export const QUESTION_MAX = 20;

// 「？」は画面で必ず付けるので、ここでは外す（付けた人と付けない人で見た目と文字数が変わらないように）
export const cleanQuestion = (raw: unknown): string => cleanLie(cleanLie(raw).replace(/[\s?]+$/, '')).replace(/\?/g, '？').replace(/!/g, '！');

export const questionLength = lieLength;
export const questionProblem = (text: string): TextProblem | null => textProblem(text, QUESTION_MAX);

// かな・全角半角・記号の違いだけなら、同じ質問とみなす
export const sameQuestion = (a: string, b: string): boolean => keyOf(a) === keyOf(b);
