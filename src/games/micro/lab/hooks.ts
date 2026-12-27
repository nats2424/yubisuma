import { useCallback, useEffect, useRef, useState } from 'react';
import type { MicroResult } from '../core';
import { useElapsed, useTimeUp } from '../hooks';

// 1 本分の共通の流れ：経過時間・終わったら画面を止める・結果は 1 回だけ返す。
// 長押し中に時間切れになっても絵が動き続けないよう、終わったら経過時間も止める
export function usePlay(duration: number, onDone: (r: MicroResult) => void, atTimeUp: () => MicroResult) {
  const [ended, setEnded] = useState(false);
  const sent = useRef(false);
  const elapsed = useElapsed(!ended);
  const finish = useCallback(
    (r: MicroResult) => {
      if (sent.current) return;
      sent.current = true;
      setEnded(true);
      onDone(r);
    },
    [onDone],
  );
  useTimeUp(duration, atTimeUp, finish);
  return { elapsed, ended, finish };
}

// 長押し。離す操作は画面の外でも起きるので window で受ける（押しっぱなし扱いのまま残らないように）。
// held は押していた時間の合計。離したときに、その時点の合計で onRelease を呼ぶ
export function useHold(elapsed: number, enabled: boolean, onRelease: (heldMs: number) => void) {
  const [from, setFrom] = useState<number | null>(null);
  const [kept, setKept] = useState(0);
  const held = kept + (from === null ? 0 : elapsed - from);
  const latest = useRef({ from, held, enabled, onRelease });
  latest.current = { from, held, enabled, onRelease };
  useEffect(() => {
    const up = () => {
      const l = latest.current;
      if (l.from === null) return;
      setKept(l.held);
      setFrom(null);
      if (l.enabled) l.onRelease(l.held);
    };
    const names = ['pointerup', 'pointercancel', 'blur'] as const;
    for (const n of names) window.addEventListener(n, up);
    return () => {
      for (const n of names) window.removeEventListener(n, up);
    };
  }, []);
  const press = () => {
    if (enabled && from === null) setFrom(elapsed);
  };
  return { held, holding: from !== null, press };
}

// 速く正解するほど高い点（本番の「かぞえろ」「仲間はずれ」と同じ付け方）
export const quickScore = (duration: number, elapsed: number) => Math.max(1, Math.round(duration - elapsed));
export const FAIL: MicroResult = { score: 0, success: false };
