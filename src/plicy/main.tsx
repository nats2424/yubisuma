// PLiCy 版の入口（plicy/index.html から読む）。おためし部屋（CPU と遊ぶ）の画面だけを出す。
// 通信（Supabase）・計測（Umami）・録画モードの部品は import しない（plicy.test.ts の静的テストが見ている）
import { useEffect, useLayoutEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import ErrorBoundary, { CrashScreen } from '../components/ErrorBoundary';
import Trial from '../components/Trial';
import { parsePlicyHash } from './route';
import '../styles.css';

function PlicyApp() {
  const [game, setGame] = useState(() => parsePlicyHash(location.hash));
  const [navigated, setNavigated] = useState(false);
  useEffect(() => {
    const onRoute = () => {
      setNavigated(true);
      setGame(parsePlicyHash(location.hash));
    };
    window.addEventListener('hashchange', onRoute);
    return () => window.removeEventListener('hashchange', onRoute);
  }, []);
  // App.tsx と同じ理由：画面を差し替えたら先頭に戻す（前の画面のスクロール位置が残らないように）
  useLayoutEffect(() => {
    if (navigated) window.scrollTo(0, 0);
  }, [game, navigated]);
  return <Trial gameId={game} />;
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary fallback={() => <CrashScreen />}>
    <PlicyApp />
  </ErrorBoundary>,
);
