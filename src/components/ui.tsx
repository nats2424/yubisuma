import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { GamePlayer } from '../games/types';

// 場面（問題・答え合わせなど）が替わったとき、パネルが画面からはみ出していたら上端をそろえる。
// 前の「次の問題へ」を押すために下へ動かした位置のままだと、時間の限られた問題文の頭が隠れるため。
// 上に貼り付くヘッダーの分は、付ける要素の scroll-margin-top（.quiz-stage）で空ける
export function useStageTop(scene: string) {
  const top = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = top.current;
    if (!el) return;
    const { top: y, bottom } = el.getBoundingClientRect();
    if (y < parseFloat(getComputedStyle(el).scrollMarginTop) || bottom > window.innerHeight) el.scrollIntoView();
  }, [scene]);
  return top;
}

// 一定間隔で再描画する（カウントダウン表示用）
export function useTicker(intervalMs = 250) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
}

// urgentAt 秒以下になったら残りわずかの見た目にする
export function Countdown({ until, now, label, urgentAt = 10 }: { until: number; now: () => number; label?: string; urgentAt?: number }) {
  useTicker(250);
  const remain = Math.max(0, Math.ceil((until - now()) / 1000));
  const m = Math.floor(remain / 60);
  const s = remain % 60;
  return (
    <span className={`countdown${remain <= urgentAt ? ' urgent' : ''}`}>
      {label && <span className="countdown-label">{label}</span>}
      {m > 0 ? `${m}:${String(s).padStart(2, '0')}` : `${s}秒`}
    </span>
  );
}

export const nameOf = (players: GamePlayer[], id: string) => players.find((p) => p.id === id)?.name ?? '???';

export function Panel({ title, aside, className, children }: { title?: ReactNode; aside?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={className ? `panel ${className}` : 'panel'}>
      {(title || aside) && (
        <header className="panel-head">
          {title && <h2>{title}</h2>}
          {aside}
        </header>
      )}
      {children}
    </section>
  );
}

// くわしいルール（トップのシート・部屋・おためし部屋で同じ見た目にする）
export function RuleList({ rules }: { rules: string[] }) {
  return (
    <ol className="rules">
      {rules.map((r) => (
        <li key={r}>{r}</li>
      ))}
    </ol>
  );
}

export function Spectating() {
  return <p className="notice">観戦中です。次のゲームから参加できます。</p>;
}

// confirm() が使えない環境（埋め込み表示など）でも動く2段階確認ボタン
export function ConfirmButton({
  className,
  label,
  confirmLabel,
  onConfirm,
}: {
  className: string;
  label: ReactNode;
  confirmLabel: ReactNode;
  onConfirm: () => void;
}) {
  const [armed, setArmed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const click = () => {
    if (armed) {
      setArmed(false);
      onConfirm();
      return;
    }
    setArmed(true);
    timer.current = setTimeout(() => setArmed(false), 3000);
  };
  return (
    <button className={`${className}${armed ? ' armed' : ''}`} onClick={click}>
      {armed ? confirmLabel : label}
    </button>
  );
}
