// PLiCy 版の道（ハッシュ）。おためし部屋だけなので、'#/trial/<id>' 以外はすべてゲームを選ぶ画面にする。
// 未対応の ID も選ぶ画面へ（App.tsx の TRIAL_RE と同じく、一覧との一致だけで見る）
import { isTrialGame, type TrialGameId } from '../room/trialRoom';

export const parsePlicyHash = (hash: string): TrialGameId | undefined => {
  const m = hash.match(/^#\/trial\/([^?#/]+)\/?(?:[?].*)?$/);
  return m && isTrialGame(m[1]) ? m[1] : undefined;
};
