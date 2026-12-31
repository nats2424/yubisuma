// PLiCy 版で、Trial.tsx が App.tsx から読む goHome・goRoom の差し替え先（vite.config.ts の mode 'plicy' の alias）。
// App.tsx を読み込むと部屋（Supabase の通信）と計測まで束ねられてしまうので、PLiCy 版では App を一切含めない。
// PLiCy 版の「トップ」はゲームを選ぶ画面。部屋は作れないので、goRoom は本家のサイトを新しいタブで開く
import { PLICY_TO_MAIN_URL } from '../lib/platform';

export const goHome = () => {
  location.hash = '#/trial';
};

export const openMainSite = () => {
  // PLiCy の中（iframe）で開くと小さな枠の中に本家が出るので、新しいタブで開く。止められたらこの枠の中で開く
  const w = window.open(PLICY_TO_MAIN_URL, '_blank');
  if (w) w.opener = null;
  else location.href = PLICY_TO_MAIN_URL;
};

// 形は App.tsx の goRoom に合わせる（引数は使わない）
export const goRoom = (_code: string, _create?: boolean, _initialGame?: string) => {
  openMainSite();
};
