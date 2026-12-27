import { useCallback, useEffect, useRef, useState } from 'react';
import type { MicroResult } from '../core';
import { useElapsed, useTimeUp, type MicroProps } from '../hooks';
import type { Why } from './logic';

export type LabResult = MicroResult & { why?: Why };
// 本番の MicroProps に任意の項目を足しただけなので、部品は本番の一覧へもそのまま移せる。
// story：同じ遊びのまま、絵と文字を場面に合わせる
export type LabProps = Omit<MicroProps, 'onDone'> & { onDone: (r: LabResult) => void; story?: boolean };

// 1 本分の共通の流れ：経過時間・終わったら画面を止める・結果は 1 回だけ返す。
// 長押し中に時間切れになっても絵が動き続けないよう、終わったら経過時間も止める
export function usePlay(duration: number, onDone: (r: LabResult) => void, atTimeUp: () => LabResult) {
  const [ended, setEnded] = useState(false);
  const sent = useRef(false);
  const elapsed = useElapsed(!ended);
  const finish = useCallback(
    (r: LabResult) => {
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
export const FAIL: LabResult = { score: 0, success: false };
export const failBy = (why: Why): LabResult => ({ ...FAIL, why });
export const LATE = failBy('late');
