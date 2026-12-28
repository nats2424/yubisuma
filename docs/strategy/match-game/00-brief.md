# 一致ゲーム（仮称）：実装の前提と決定（オーケストレーター）

- 作成：2026-12-28（Issue #64）。お題 30 個と設計の理由は `01-pdm-draft.md`。**食い違うときはこのファイルを優先する**
- 本番に出すのは平沢さん（PO）の承認後。それまではプレビューで見せる

## 1. 平沢さんの決定

| 日付 | 決定 |
| --- | --- |
| 2026-12-27 | ボスは**キャラで、目・口があってよい**（`design/README.md` の「キャラ化は禁止」の例外）。01 §3.7「ボスの見た目」の案アは使わない |
| 2026-12-28 | **お題 30 個は全部使う。実装に入る** |
| 2026-12-28 | PC でもタップ・長押しが成立すること。お題は**ランダム順で、2 回目・3 回目に繰り返さない**こと |

ほかの判断（D-104 の ②〜⑦）は個別の返事がないので、推奨どおりで作る。プレビューで見て変えられる。

## 2. 遊びの流れ（確定）

HP 130・最大 6 問。全人数（2〜10 人）で同じルール。個人の順位は出さない。

| 局面 | 時間 | 内容 |
| --- | --- | --- |
| `write` | 30 秒 | ボスがお題を出し、全員が 12 文字以内で書く。締め切りまで書き直せる。全員が書いたらすぐ次へ |
| `gather` | 4 秒＋10 秒 | 4 秒でカードが小さい組から順にそろう。残り 10 秒で同じ意味のカードをまとめる。誰かが「こうげき！」を押すか時間切れで次へ |
| `hit` | 6 秒 | ダメージが入り HP が減る。自動で次の問へ。HP 0 か 6 問目なら `over` |

ダメージ ＝ Σ n(n−1) ÷ N(N−1) × 100（四捨五入。n は組の人数、N は数える人数）。2 問続けて書かなかった人は、書くまで N から外し、「全員が書いた」の判定でも待たない。

## 3. お題の選び方（確定）

優先順は **①この部屋でまだ出していない ＞ ②配分 ＞ ③ランダム**。

- 1 問目は ★。△ は 1 回に 1 問まで（3 人以上は、まだあれば毎回 1 問入れて使い残しを防ぐ）。★ は 1 問目のために取っておき、2 問目以降には、ほかの新しいお題が足りないときだけ使う
- 2 人は 2 問目以降 ◎ を優先し、なくなったら新しい ○ → △。**配分を守るために出題済みを使うことはしない**
- 2 問目以降の並びは毎回混ぜる
- 出題済みに数えるのは**実際に画面に出したお題だけ**。30 個を使い切ったら古い順に出す
- 「もう一度」でも、ロビーに戻ってからでも忘れない（ADR-15）。新しい部屋では最初から

## 4. コードの契約（`src/games/match/logic.ts` が公開し、View はこれだけを頼る）

```ts
export const ROUNDS = 6, BOSS_HP = 130, WRITE_MS = 30_000, GATHER_MS = 4_000, MERGE_MS = 10_000, HIT_MS = 6_000, ANSWER_MAX = 12;
export type Part = { ids: string[]; label: string };          // 自動の判定でそろった組。label は代表の答え
export type Group = Part & { parts: Part[]; hidden: boolean }; // parts が 2 つ以上なら、人がまとめた組。hidden なら label は ''
export type RoundLog = { topic: { id: string; q: string }; answers: Record<string, string>; groups: Group[]; counted: number; damage: number; hp: number }; // counted は N、hp は攻撃の後
export type MatchState = {
  order: string[];
  topics: { id: string; q: string }[]; // 今回の 6 問（topics[round - 1] が今のお題）
  round: number;
  phase: 'write' | 'gather' | 'hit' | 'over';
  until: number;
  hp: number; maxHp: number;           // hit に入った時点で、もう減った後の値
  answers: Record<string, string>;     // 今の問の答え（書いたまま。ふせた答えは ''）
  groups: Group[];                     // 今の問の組。小さい組 → 大きい組の順。write の間は []
  misses: Record<string, number>;      // 続けて書かなかった回数。2 以上なら人数に数えない
  log: RoundLog[];                     // 攻撃まで終わった問（hit に入ったときに足す）
  seen: string[];                      // この部屋で出したお題（古い順）
};
export type MatchAction =
  | { type: 'write'; round: number; text: string }
  | { type: 'merge'; round: number; a: string; b: string } // a・b は、それぞれの組にいる誰か 1 人の ID
  | { type: 'split'; round: number; id: string }           // まとめた組を元に戻す
  | { type: 'hide'; round: number; id: string }            // その組の言葉をふせる（戻せない。ダメージは変わらない）
  | { type: 'attack'; round: number }
  | { type: 'advance' };                                   // タイマー（system）だけ
// merge / split / hide / attack が効くのは gather で now >= until - MERGE_MS のとき
export const isWin: (s: MatchState) => boolean;             // over のとき、HP が 0 か
export const finishers: (s: MatchState) => string[];        // 最後の問でいちばん大きい組（2 人以上・ふせていない）の答え
export const bestPartners: (s: MatchState) => { ids: string[]; count: number } | null; // のべ何人とそろったかが最大の人
export const bestHit: (s: MatchState) => { round: number; damage: number } | null;
export const cleanAnswer: (text: unknown) => string | null; // 送れる答えか（前後の空白・制御文字を除き、1〜12 文字）
```

ゲーム ID は `match`、名前は「一致ゲーム」（仮称）。

## 5. 今回やらないこと

- 多数派ゲームの重複・PC の表示崩れ（Issue #64 の 12/27 の報告の判断 1・3）：返事がまだなので触らない
- 不適切な言葉を自動で止める一覧（D-102 が判断待ち）。「ふせる」だけ入れる
