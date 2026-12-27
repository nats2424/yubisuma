import { useRef, type PointerEvent } from 'react';
import type { Pt } from './chore-logic';

type Handlers = {
  onStart?: (p: Pt, ratio: number) => void;
  onMove?: (from: Pt, to: Pt, ratio: number, start: Pt) => void;
  onEnd?: () => void;
};

// 指 1 本でなぞる・はらう・運ぶ操作。遊ぶ面の要素にそのまま付ける。
// - 位置は面に対する % にそろえる（ratio は 高さ ÷ 横幅）
// - 面の外へ出ても動きが途切れないよう、指を面に結び付ける（setPointerCapture）
// - 2 本目の指は無視する（持ち手の指が触れても、なぞる位置が飛ばないように）
export function useStroke({ onStart, onMove, onEnd }: Handlers) {
  const live = useRef<{ id: number; start: Pt; last: Pt } | null>(null);
  const read = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { p: { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 }, ratio: r.height / r.width };
  };
  const end = (e: PointerEvent<HTMLElement>) => {
    if (live.current?.id !== e.pointerId) return;
    live.current = null;
    onEnd?.();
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
