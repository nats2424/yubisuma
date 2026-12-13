// おためし部屋（J-37）の TrialRoom を作って購読する薄いフック（useRoom と同じ作り。設計 docs/dev/02-architecture.md §15.3）。
// 通信の部品（lib/transport・room/engine・room/useRoom）と計測を import しない（AC-T9・AC-T10）
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { realClock } from '../lib/clock';
import { TrialRoom, trialHandle, type TrialGameId, type TrialHandle } from './trialRoom';

export type { TrialGameId, TrialHandle } from './trialRoom';

export function useTrial(gameId: TrialGameId, me: string, name: string): TrialHandle {
  // 部屋は描画中に作る（作るだけではタイマーを張らない）。state を最初の描画から返せるようにするため。
  // ゲーム・人の ID が変わったら作り直す。名前の変更では作り直さない（useRoom と同じく入室時の名前だけを使う）
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const room = useMemo(() => new TrialRoom({ gameId, me, name, clock: realClock }), [gameId, me]);

  useEffect(() => {
    room.start();
    const onVisible = () => {
      if (document.visibilityState === 'visible') room.resume();
    };
    const onPageShow = () => room.resume();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pageshow', onPageShow);
      // アンマウント（トップに戻る・本物の部屋を作る）でタイマーを残さない
      room.dispose();
    };
  }, [room]);

  const snap = useSyncExternalStore(room.subscribe, room.getSnapshot);
  return useMemo(() => trialHandle(room, snap, me), [room, snap, me]);
}
