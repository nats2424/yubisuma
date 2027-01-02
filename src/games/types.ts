import type { ComponentType } from 'react';
import { random } from './random';

export type GamePlayer = { id: string; name: string };

// ゲームが時間経過で進む場合に、ホストが指定時刻に実行するアクション
export type Scheduled<A> = { at: number; action: A } | null;

export type GameViewProps<S, A> = {
  state: S;
  me: string;
  // 参加者（ゲーム開始時のメンバー）。途中参加者は観戦扱い
  players: GamePlayer[];
  online: Set<string>;
  isHost: boolean;
  send: (action: A) => void;
  // ルーム共通時計（ホスト基準）の現在時刻
  now: () => number;
};

// 参加者の ID を在席で分けたもの。left：部屋を出た／online：声が聞こえている／offline：しばらく聞こえない。
// 接続直後などで、まだどちらとも言えない人は、どれにも入らない
export type Presence = { left: string[]; online: string[]; offline: string[] };

export type GameCategory = 'quick' | 'long';

export const CATEGORY_INFO: Record<GameCategory, { label: string; description: string }> = {
  quick: { label: 'サクッと', description: '1〜10分。待ち時間やちょっとした休憩に' },
  long: { label: 'じっくり', description: '20分〜。腰を据えて何戦も遊べる' },
};

// ホストがロビーで選べるゲーム設定（ラウンド数など）
export type GameOption = {
  key: string;
  label: string;
  choices: { value: number; label: string }[];
  default: number;
};
export type GameOptions = Record<string, number>;

export const resolveOptions = (def: GameDef, chosen: GameOptions | undefined): GameOptions =>
  Object.fromEntries(
    (def.options ?? []).map((o) => {
      const v = chosen?.[o.key];
      return [o.key, o.choices.some((c) => c.value === v) ? v! : o.default];
    }),
  );

// ゲーム定義。reduce/schedule はホストの端末上でのみ実行される純粋関数。
export interface GameDef<S = any, A = any> {
  id: string;
  name: string;
  emoji: string;
  tagline: string;
  // 初めて見た人に「どんなゲームか」を伝える短い説明。トップのゲーム一覧に出す（Issue #70）。
  // tagline は気を引くキャッチコピー、oneLiner は始める直前の「やること」で、どちらも何のゲームかの説明ではない。
  // 360px のスマホで 1 行に収めるため 20 文字以内にする
  summary: string;
  // ロビーで大きく見せる 1 行の「やること」（J-26）。rules（くわしいルール）は折りたたみ側に回す。
  // 文章を読まずに数秒で遊び始められるよう、操作か目的だけを短く書く
  oneLiner: string;
  rules: string[];
  minPlayers: number;
  maxPlayers: number;
  minutes: string;
  // 始める前に知っておくと慌てない数字（「10問・1問15秒」など）。トップ・ロビーに出す。設定で変わるので関数にする
  pace?: (options: GameOptions) => string;
  category: GameCategory;
  options?: GameOption[];
  // prev は「もう一度」のときの、同じゲームの直前の状態（なければ undefined）。同じ問題を続けて出さないなどに使う。
  // 他端末から届いた状態のこともあるので unknown で受け、形を確かめてから使う
  init: (players: GamePlayer[], now: number, options: GameOptions, prev?: unknown) => S;
  // by はプレイヤーID。タイマー由来のアクションは 'system'
  reduce: (state: S, action: A, by: string, now: number) => S;
  schedule?: (state: S) => Scheduled<A>;
  // 参加者の在席に応じて、ホストが 'system' として実行するアクション。することがなければ null。
  // 決まった 1 人がいないと進まないゲームだけが持つ（ADR-17）。純粋関数。約 0.5 秒ごとに呼ばれるので、同じ状態なら null を返すこと
  presence?: (state: S, who: Presence, now: number) => A | null;
  // ゲームが終わった（最終結果を出す）状態か。純粋関数。ラウンド途中の結果表示は false
  isOver?: (state: S) => boolean;
  // この部屋で画面に出したお題の番号（古い順。前の回までの分も含む）。ロビーに戻っても忘れないゲームだけが持つ（ADR-16）。
  // 部屋が覚えておき、次の init の prev に { seen: [...] } の形で渡す
  seenOf?: (state: S) => string[];
  View: ComponentType<GameViewProps<S, A>>;
}

export const shuffle = <T,>(arr: readonly T[]): T[] => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(random() * arr.length)];
