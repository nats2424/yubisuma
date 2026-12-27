import { GAME_ID_SET } from '../games/ids';
import { MICRO_IDS } from '../games/micro/core';
import { isTrialGame, type TrialGameId } from '../room/trialRoom';
import { normalizeRoomCode, ROOM_CODE_LENGTH } from './identity';

// ハッシュルーティング。URL の形は SNS のプロフィールや概要欄に貼られて残るので、一度公開した道は変えない
// #/                  トップ
// #/practice          ひとり用、#/practice/<id> はそのミニゲーム 1 種（直行リンク）
// #/trial             おためし部屋（CPU と遊ぶ。J-37）、#/trial/<id> はそのゲーム（直行リンク）
// #/new/<id>          そのゲームを選んだ状態で部屋を作る（直行リンク）
// #/r/ABCD            ルーム
// #/privacy           匿名の利用統計の説明
//
// fix：知らない ID だったので、アドレス欄を置き換える先（綴りを間違えたリンクでも、行き止まりにせず近い画面へ着ける。AC-T13）
export type Route =
  | { page: 'home'; fix?: string }
  | { page: 'practice'; micro?: string; fix?: string }
  | { page: 'privacy' }
  | { page: 'new'; game: string }
  | { page: 'room'; code: string }
  | { page: 'trial'; game?: TrialGameId; fix?: string };

// '#/<道>'・'#/<道>/'・'#/<道>/<id>'（後ろのクエリは無視）。'#/trialx' のような別の道は拾わない
const TRIAL_RE = /^#\/trial(?:\/([^?#/]*))?\/?(?:[?].*)?$/;
const PRACTICE_RE = /^#\/practice\/([^?#/]+)\/?(?:[?].*)?$/;
const NEW_RE = /^#\/new(?:\/([^?#/]*))?\/?(?:[?].*)?$/;

// ID は必ず一覧との一致だけで見る（'__proto__' などの継承プロパティを拾わない）
export const parseRoute = (hash: string): Route => {
  if (hash.startsWith('#/privacy')) return { page: 'privacy' };
  const t = hash.match(TRIAL_RE);
  if (t) {
    const id = t[1] ?? '';
    if (!id) return { page: 'trial' };
    // 多数派などの、おためしに未対応のゲームも #/trial へ
    return isTrialGame(id) ? { page: 'trial', game: id } : { page: 'trial', fix: '#/trial' };
  }
  const p = hash.match(PRACTICE_RE);
  if (p) return MICRO_IDS.includes(p[1]) ? { page: 'practice', micro: p[1] } : { page: 'practice', fix: '#/practice' };
  if (hash.startsWith('#/practice')) return { page: 'practice' };
  const n = hash.match(NEW_RE);
  if (n) return GAME_ID_SET.has(n[1] ?? '') ? { page: 'new', game: n[1] } : { page: 'home', fix: '#/' };
  const m = hash.match(/^#\/r\/([A-Za-z0-9]+)/);
  if (m) {
    const code = normalizeRoomCode(m[1]);
    if (code.length === ROOM_CODE_LENGTH) return { page: 'room', code };
  }
  return { page: 'home' };
};
