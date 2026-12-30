import { useEffect, useLayoutEffect, useState } from 'react';
import Home from './components/Home';
import Practice from './components/Practice';
import { PrivacyPage } from './components/Privacy';
import Room from './components/Room';
import Trial from './components/Trial';
import { normalizeRoomCode, ROOM_CODE_LENGTH } from './lib/identity';
import { isTrialGame, type TrialGameId } from './room/trialRoom';

// ハッシュルーティング: #/ ＝ トップ、#/practice ＝ ひとりで練習、#/r/ABCD ＝ ルーム、#/privacy ＝ 匿名の利用統計の説明、
// #/trial ＝ おためし部屋（CPU と遊ぶ。J-37）のゲームを選ぶ、#/trial/<id> ＝ そのゲームのおためし
type Route =
  | { page: 'home' }
  | { page: 'practice' }
  | { page: 'privacy' }
  | { page: 'room'; code: string }
  // fix：未対応のゲーム ID だったので、アドレス欄を #/trial に置き換える（AC-T13）
  | { page: 'trial'; game?: TrialGameId; fix?: boolean };

// '#/trial'・'#/trial/'・'#/trial/<id>'（後ろのクエリは無視）。'#/trialx' のような別の道は拾わない
const TRIAL_RE = /^#\/trial(?:\/([^?#/]*))?\/?(?:[?].*)?$/;

const parse = (): Route => {
  if (location.hash.startsWith('#/privacy')) return { page: 'privacy' };
  const t = location.hash.match(TRIAL_RE);
  if (t) {
    const id = t[1] ?? '';
    if (!id) return { page: 'trial' };
    // 一覧との一致だけで見る（'__proto__' などの継承プロパティを拾わない）。多数派などの未対応のゲームも #/trial へ
    return isTrialGame(id) ? { page: 'trial', game: id } : { page: 'trial', fix: true };
  }
  if (location.hash.startsWith('#/practice')) return { page: 'practice' };
  const m = location.hash.match(/^#\/r\/([A-Za-z0-9]+)/);
  if (m) {
    const code = normalizeRoomCode(m[1]);
    if (code.length === ROOM_CODE_LENGTH) return { page: 'room', code };
  }
  return { page: 'home' };
};

// 「部屋を作る」から来たルームコード（このタブで作成した場合のみホストとして初期化する）
let createdCode: string | null = null;
// 作成時にホストが最初に選んでおくゲーム（ひとり用の「友達と勝負する」→ ラッシュ。J-06）。未指定なら既定のゲーム
let createdGame: string | undefined;
// 作成要求ごとに増やす番号。Room の key に含め、同じハッシュのままでも Room を作り直す（AC-32）
let createNonce = 0;
// ハッシュが変わらない遷移（「部屋が見つかりません」→「このコードで部屋を作る」）は hashchange が起きないので、App へ直接知らせる
const routeListeners = new Set<() => void>();

export const goRoom = (code: string, create = false, initialGame?: string) => {
  if (create) {
    createdCode = code;
    createdGame = initialGame;
    createNonce += 1;
  }
  const hash = `#/r/${code}`;
  if (location.hash === hash) routeListeners.forEach((f) => f());
  else location.hash = hash;
};
export const goHome = () => {
  location.hash = '#/';
};

const onCreated = () => {
  createdCode = null;
  createdGame = undefined;
};

export default function App() {
  const [route, setRoute] = useState<Route>(parse);
  const [nonce, setNonce] = useState(createNonce);
  // 説明の画面の「戻る」で、アプリの中から来たなら履歴で戻る（直接開いたときに履歴で外のサイトへ出ないように）
  const [navigated, setNavigated] = useState(false);
  useEffect(() => {
    const onRoute = () => {
      setNavigated(true);
      setRoute(parse());
      setNonce(createNonce);
    };
    window.addEventListener('hashchange', onRoute);
    routeListeners.add(onRoute);
    return () => {
      window.removeEventListener('hashchange', onRoute);
      routeListeners.delete(onRoute);
    };
  }, []);

  // 未対応のゲーム ID の #/trial/... は、履歴を増やさずに #/trial へ置き換える（例外は出さない。AC-T13）。
  // replaceState では hashchange が起きないので、道もここで #/trial に直す
  useEffect(() => {
    if (route.page !== 'trial' || !route.fix) return;
    history.replaceState(history.state, '', `${location.pathname}${location.search}#/trial`);
    setRoute({ page: 'trial' });
  }, [route]);

  // ハッシュルーティングは同じページの中で画面を差し替えるだけなので、前の画面のスクロール位置が残る。
  // 残ると、自動で始まるおためしの勝負でステージの上側がヘッダーに隠れるため、アプリ内の移動では先頭に戻す。
  // ずれた位置が一瞬見えないように描画前に行う。初回表示（navigated が false）はブラウザに任せて動かさない
  useLayoutEffect(() => {
    if (navigated) window.scrollTo(0, 0);
  }, [route, navigated]);

  if (route.page === 'trial') return <Trial gameId={route.game} />;
  if (route.page === 'room') {
    const create = createdCode === route.code;
    return (
      <Room
        key={`${route.code}:${nonce}`}
        code={route.code}
        create={create}
        initialGame={create ? createdGame : undefined}
        onCreated={onCreated}
      />
    );
  }
  if (route.page === 'practice') return <Practice />;
  if (route.page === 'privacy') return <PrivacyPage cameFromApp={navigated} />;
  return <Home />;
}

