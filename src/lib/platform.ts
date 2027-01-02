// どこに置くビルドか。
// 'plicy' は、ゲーム投稿サイト PLiCy に置く「おためし部屋だけ」のビルド（npm run build:plicy。vite.config.ts の mode）。
// PLiCy 版はオンライン部屋も計測も持たないので、友達と遊びたくなった人は本家のサイトへ案内する
export const IS_PLICY = import.meta.env.MODE === 'plicy';

// 本家のサイト。PLiCy 版からの案内には ?s=plicy を付け、本家の計測（metrics.ts の parseSrc）で入口を数える
export const MAIN_SITE_URL = 'https://sukima-ee3.pages.dev/';
export const PLICY_TO_MAIN_URL = `${MAIN_SITE_URL}?s=plicy`;
