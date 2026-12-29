import type { GameDef } from './types';

export type TimeBandKey = 'short' | 'mid' | 'ten' | 'long';

export interface TimeBand {
  key: TimeBandKey;
  label: string;
  games: GameDef[];
}

// 並び順がそのまま区画の順になる。すきま時間に選びやすいよう、短いものを先に置く
const BANDS: readonly { key: TimeBandKey; label: string; max: number }[] = [
  { key: 'short', label: '〜3分', max: 3 },
  { key: 'mid', label: '〜5分', max: 5 },
  // ブラフゲーム（標準の 5 問で約 6 分半、7 問で約 9 分）のための区画。「〜5分」にも「20分〜」にも入れると嘘になる
  { key: 'ten', label: '〜10分', max: 10 },
  { key: 'long', label: '20分〜', max: Infinity },
];

// 「〜3分」と見て始めた人が時間切れにならないよう、長くかかった場合（一番大きい数字）で決める。
// 数字が読めないときは Infinity にして long に入れる（一覧から漏らすと遊べなくなるため）
const longestMinutes = (minutes: string): number => {
  const found = minutes.match(/\d+(?:\.\d+)?/g);
  return found ? Math.max(...found.map(Number)) : Infinity;
};

const bandKeyOf = (game: GameDef): TimeBandKey => {
  const longest = longestMinutes(game.minutes);
  return BANDS.find((b) => longest <= b.max)?.key ?? 'long';
};

// トップのゲーム一覧を時間ごとに分ける（Issue #70）。見出しだけが残らないよう、空の区画は返さない
export function groupByTime(games: readonly GameDef[]): TimeBand[] {
  return BANDS.map(({ key, label }) => ({
    key,
    label,
    // 少ない人数で遊べるものを先に。sort は安定なので、同じ人数なら渡された順のまま。
    // filter が新しい配列を返すので、引数は書き換わらない
    games: games.filter((g) => bandKeyOf(g) === key).sort((a, b) => a.minPlayers - b.minPlayers),
  })).filter((band) => band.games.length > 0);
}
