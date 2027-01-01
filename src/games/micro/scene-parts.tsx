import type { ReactNode } from 'react';

// 場面つきのミニゲームの絵で共通に使う部品（線の太さ・主役の猫・湯気・時計）
export const INK = '#1c1a17';
export const line = { stroke: INK, strokeWidth: 3, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

export function Svg({ box, children, slice }: { box: string; children: ReactNode; slice?: boolean }) {
  return (
    <svg viewBox={box} preserveAspectRatio={slice ? 'xMidYMid slice' : undefined} aria-hidden focusable="false">
      {children}
    </svg>
  );
}

// ---------- 主役の猫 ----------

export const CAT_COLOR = '#ffb454';

type CatLook = { color?: string; face?: 'smile' | 'shock'; ears?: 'cat' | 'rabbit' | 'bear'; hat?: boolean; headOnly?: boolean };
// color：ぬれた・のぼせたなど、体の色で様子を伝えるとき。face：shock は目と口が開く。
// ears・hat：猫の友だちを描くとき（体は同じで、耳と帽子だけ変える）。headOnly：ボタンなど、小さく顔だけを出すとき
export function CatShape({ color = CAT_COLOR, face = 'smile', ears = 'cat', hat = false, headOnly = false }: CatLook) {
  return (
    <>
      {!headOnly && (
        <>
          <path d="M84 108 Q112 112 108 84" fill="none" stroke={INK} strokeWidth="13" strokeLinecap="round" />
          <path d="M84 108 Q112 112 108 84" fill="none" stroke={color} strokeWidth="7" strokeLinecap="round" />
          <path d="M40 88 Q20 82 14 62" fill="none" stroke={INK} strokeWidth="13" strokeLinecap="round" />
          <path d="M40 88 Q20 82 14 62" fill="none" stroke={color} strokeWidth="7" strokeLinecap="round" />
          <ellipse cx="60" cy="100" rx="28" ry="26" fill={color} {...line} />
        </>
      )}
      {ears === 'cat' && <path d="M30 46 L30 20 L50 34 L70 34 L90 20 L90 46 Z" fill={color} {...line} />}
      {ears === 'rabbit' && <path d="M42 1 Q50 1 50 22 Q50 43 42 43 Q34 43 34 22 Q34 1 42 1 Z M78 1 Q86 1 86 22 Q86 43 78 43 Q70 43 70 22 Q70 1 78 1 Z" fill={color} {...line} />}
      {ears === 'bear' && <path d="M23 32 A11 11 0 0 1 45 32 A11 11 0 0 1 23 32 Z M75 32 A11 11 0 0 1 97 32 A11 11 0 0 1 75 32 Z" fill={color} {...line} />}
      <ellipse cx="60" cy="54" rx="33" ry="27" fill={color} {...line} />
      {hat && <path d="M46 30 L60 2 L74 30 Z" fill="#4a74f5" {...line} />}
      {!headOnly && <ellipse cx="60" cy="104" rx="15" ry="15" fill="#fff4e0" />}
      {face === 'smile' ? (
        <>
          <circle cx="48" cy="52" r="4" fill={INK} />
          <circle cx="72" cy="52" r="4" fill={INK} />
          <path d="M53 62 Q60 69 67 62" fill="none" {...line} />
        </>
      ) : (
        <>
          <circle cx="46" cy="50" r="8" fill="#fff" {...line} strokeWidth={2.5} />
          <circle cx="74" cy="50" r="8" fill="#fff" {...line} strokeWidth={2.5} />
          <circle cx="46" cy="50" r="2.5" fill={INK} />
          <circle cx="74" cy="50" r="2.5" fill={INK} />
          <ellipse cx="60" cy="67" rx="6" ry="7" fill={INK} />
        </>
      )}
    </>
  );
}

type PutProps = { x: number; y: number; s?: number; children: ReactNode };
export const Put = ({ x, y, s = 1, children }: PutProps) => <g transform={`translate(${x} ${y}) scale(${s})`}>{children}</g>;
export const Cat = (p: Omit<PutProps, 'children'>) => (
  <Put {...p}>
    <CatShape />
  </Put>
);
// 湯気・音・焦りの線
export const Steam = ({ x, y }: { x: number; y: number }) => (
  <path d={`M${x} ${y} q-8 -10 0 -20 t0 -20 M${x + 18} ${y} q-8 -10 0 -20 t0 -20`} fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
);
export const Clock = ({ x, y, r, children }: { x: number; y: number; r: number; children: ReactNode }) => (
  <g transform={`translate(${x} ${y})`}>
    <circle r={r} fill="#fff" {...line} strokeWidth={4} />
    {children}
  </g>
);
