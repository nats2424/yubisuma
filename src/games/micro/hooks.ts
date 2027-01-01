import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import type { MicroResult, PlayResult } from './core';
import type { Pt } from './scene-logic';

// マウントからの経過ミリ秒（毎フレーム更新）
export function useElapsed(running = true) {
  const start = useRef(performance.now());
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!running) return;
    let id = 0;
    const loop = () => {
      setElapsed(performance.now() - start.current);
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [running]);
  return elapsed;
}

// 制限時間になったら最新の結果で終了する
export function useTimeUp<R extends MicroResult>(duration: number, getResult: () => R, onDone: (r: R) => void) {
  const latest = useRef(getResult);
  latest.current = getResult;
  useEffect(() => {
    const id = setTimeout(() => onDone(latest.current()), duration);
    return () => clearTimeout(id);
  }, [duration, onDone]);
}

export type MicroProps = {
  seed: number;
  // 遊べる残り時間。遅れて画面を開くと短くなる
  duration: number;
  // ステージの倍率。難しさはこちらから決める（duration から逆算すると、遅れて開いた人だけ速くなるため）
  speed: number;
  onDone: (r: PlayResult) => void;
};

// 1 本分の共通の流れ：経過時間・終わったら画面を止める・結果は 1 回だけ返す。
// 長押し中に時間切れになっても絵が動き続けないよう、終わったら経過時間も止める
export function usePlay(duration: number, onDone: (r: PlayResult) => void, atTimeUp: () => PlayResult) {
  const [ended, setEnded] = useState(false);
  const sent = useRef(false);
  const elapsed = useElapsed(!ended);
  const finish = useCallback(
    (r: PlayResult) => {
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

type StrokeHandlers = {
  // 指で隠れる絵を動かすとき、絵を指よりこれだけ上（px）に出す。判定の位置も絵に合わせる
  lift?: number;
  onStart?: (p: Pt, ratio: number) => void;
  onMove?: (from: Pt, to: Pt, ratio: number, start: Pt) => void;
};

// 指 1 本でなぞる・はらう・回す操作。遊ぶ面の要素にそのまま付ける
// （.micro-stage は touch-action: none なので、なぞっても画面はスクロールしない）。
// - 位置は面に対する %。ratio は 高さ ÷ 横幅（縦横の長さの単位をそろえるのに使う）
// - 面の外へ出ても動きが途切れないよう、指を面に結び付ける（setPointerCapture）
// - 2 本目の指は無視する（持ち手の指が触れても、なぞる位置が飛ばないように）
export function useStroke({ lift = 0, onStart, onMove }: StrokeHandlers) {
  const live = useRef<{ id: number; start: Pt; last: Pt } | null>(null);
  const read = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    // マウスは絵を隠さないので、ずらさない
    const y = e.clientY - (e.pointerType === 'touch' ? lift : 0);
    return { p: { x: ((e.clientX - r.left) / r.width) * 100, y: ((y - r.top) / r.height) * 100 }, ratio: r.height / r.width };
  };
  const end = (e: PointerEvent<HTMLElement>) => {
    if (live.current?.id === e.pointerId) live.current = null;
  };
  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (live.current) return;
      const { p, ratio } = read(e);
      live.current = { id: e.pointerId, start: p, last: p };
      e.currentTarget.setPointerCapture(e.pointerId);
      onStart?.(p, ratio);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const l = live.current;
      if (l?.id !== e.pointerId) return;
      const { p, ratio } = read(e);
      const from = l.last;
      l.last = p;
      onMove?.(from, p, ratio, l.start);
    },
    onPointerUp: end,
    onPointerCancel: end,
    onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
  };
}
