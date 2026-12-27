import type { ReactNode } from 'react';
import { GROW_CENTER, type Critter, type GrowShape } from './logic';

// 試作の絵。絵文字は端末ごとに形が変わり、影や輪郭の問題が成り立たないので、SVG で描く
const INK = '#1c1a17';

export function TimeBar({ elapsed, duration }: { elapsed: number; duration: number }) {
  return (
    <div className="micro-timebar">
      <span style={{ width: `${Math.max(0, 100 - (elapsed / duration) * 100)}%` }} />
    </div>
  );
}

export const GROW_PATH: Record<GrowShape, string> = {
  cat: 'M14 8 L36 22 Q50 18 64 22 L86 8 L88 46 Q92 88 50 92 Q8 88 12 46 Z',
  onigiri: 'M50 9 Q68 9 76 25 L92 62 Q98 90 72 91 L28 91 Q2 90 8 62 L24 25 Q32 9 50 9 Z',
  star: 'M50 5 L63 35 L96 38 L71 60 L79 93 L50 75 L21 93 L29 60 L4 38 L37 35 Z',
};
const GROW_FILL: Record<GrowShape, string> = { cat: '#ff9cc2', onigiri: '#ffffff', star: '#ffd23f' };

// 絵と点線を 1 枚の SVG に描き、どちらも同じ点（形の重心）を中心に拡大する。
// 別々の要素を CSS で重ねると、拡大の途中で中心がずれて見えることがあるため。
// 100 が点線の最大（scale 1）の大きさ。押しすぎた絵（endScale）まで入るよう、周りに余白を取る
export function GrowArt({ shape, scale, target, fill = GROW_FILL[shape] }: { shape: GrowShape; scale: number; target: number; fill?: string }) {
  const c = GROW_CENTER[shape];
  const around = (k: number) => `scale(${k}) translate(${-c.x} ${-c.y})`;
  return (
    <svg className="lab-grow-art" viewBox="-70 -70 140 140" aria-hidden focusable="false">
      <g transform={around(scale)}>
        <path d={GROW_PATH[shape]} fill={fill} stroke={INK} strokeWidth="3" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        {shape === 'onigiri' && <path d="M34 66 H66 V91 H34 Z" fill={INK} />}
        <circle cx="38" cy="50" r="4" fill={INK} />
        <circle cx="62" cy="50" r="4" fill={INK} />
        <path d="M44 58 Q50 64 56 58" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      </g>
      <g transform={around(target)}>
        <path d={GROW_PATH[shape]} fill="none" stroke={INK} strokeWidth="4" strokeDasharray="7 5" vectorEffect="non-scaling-stroke" />
      </g>
    </svg>
  );
}

// 長押しの印。押している間は指が下がり、波紋が出る
export function PressArt({ down }: { down: boolean }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden focusable="false">
      <ellipse cx="24" cy="38" rx={down ? 21 : 13} ry={down ? 8 : 5} fill="none" stroke={INK} strokeWidth="3" />
      <path
        d="M17 38 V12 Q17 5 24 5 Q31 5 31 12 V38 Q24 43 17 38 Z"
        transform={down ? undefined : 'translate(0 -5)'}
        fill="#ffd9b8"
        stroke={INK}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M20.5 33 Q24 30 27.5 33" transform={down ? undefined : 'translate(0 -5)'} fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export const CRITTER_COLOR = '#ffb454';

// 耳・しっぽ・手・帽子の組み合わせで作る動物。silhouette なら同じ形を墨 1 色で描く
export const CritterArt = (p: { c: Critter; silhouette?: boolean }) => (
  <svg viewBox="0 0 120 130" aria-hidden focusable="false">
    <CritterShape {...p} />
  </svg>
);

// 中身だけ。ほかの絵（場面のコマ）の中にも同じ動物を置けるように分けておく
export function CritterShape({ c, silhouette = false }: { c: Critter; silhouette?: boolean }) {
  const f = (color: string) => (silhouette ? INK : color);
  const line = { stroke: INK, strokeWidth: 3, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
  const body = f(CRITTER_COLOR);
  const ears: Record<Critter['ears'], ReactNode> = {
    cat: <path d="M30 46 L30 20 L50 34 L70 34 L90 20 L90 46 Z" fill={body} {...line} />,
    rabbit: (
      <>
        <ellipse cx="42" cy="22" rx="8" ry="21" fill={body} {...line} />
        <ellipse cx="78" cy="22" rx="8" ry="21" fill={body} {...line} />
      </>
    ),
    bear: (
      <>
        <circle cx="34" cy="32" r="11" fill={body} {...line} />
        <circle cx="86" cy="32" r="11" fill={body} {...line} />
      </>
    ),
  };
  return (
    <>
      <g transform={c.tail === 'left' ? 'translate(120 0) scale(-1 1)' : undefined}>
        <path d="M84 108 Q112 112 108 84" fill="none" stroke={INK} strokeWidth="13" strokeLinecap="round" />
        <path d="M84 108 Q112 112 108 84" fill="none" stroke={body} strokeWidth="7" strokeLinecap="round" />
      </g>
      <g transform={c.arm === 'right' ? 'translate(120 0) scale(-1 1)' : undefined}>
        <path d="M40 88 Q20 82 14 62" fill="none" stroke={INK} strokeWidth="13" strokeLinecap="round" />
        <path d="M40 88 Q20 82 14 62" fill="none" stroke={body} strokeWidth="7" strokeLinecap="round" />
      </g>
      <ellipse cx="60" cy="100" rx="28" ry="26" fill={body} {...line} />
      {ears[c.ears]}
      <ellipse cx="60" cy="54" rx="33" ry="27" fill={body} {...line} />
      {c.hat && <path d="M46 30 L60 2 L74 30 Z" fill={f('#4a74f5')} {...line} />}
      {!silhouette && (
        <>
          <ellipse cx="60" cy="104" rx="15" ry="15" fill="#fff4e0" />
          <circle cx="48" cy="52" r="4" fill={INK} />
          <circle cx="72" cy="52" r="4" fill={INK} />
          <path d="M53 62 Q60 69 67 62" fill="none" {...line} />
        </>
      )}
    </>
  );
}

// だるま。facing ならこちらを見ている（目が開いて、まゆが上がる）
export function DarumaArt({ facing }: { facing: boolean }) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden focusable="false">
      <path d="M60 6 Q112 8 112 66 Q112 114 60 114 Q8 114 8 66 Q8 8 60 6 Z" fill="#d93a2b" stroke={INK} strokeWidth="4" />
      {facing ? (
        <>
          <ellipse cx="60" cy="52" rx="42" ry="32" fill="#fff4e0" stroke={INK} strokeWidth="4" />
          <circle cx="42" cy="52" r="14" fill="#fff" stroke={INK} strokeWidth="4" />
          <circle cx="78" cy="52" r="14" fill="#fff" stroke={INK} strokeWidth="4" />
          <circle cx="42" cy="54" r="6" fill={INK} />
          <circle cx="78" cy="54" r="6" fill={INK} />
          <path d="M24 30 L52 38 M96 30 L68 38" stroke={INK} strokeWidth="6" strokeLinecap="round" />
          <path d="M48 74 Q60 68 72 74" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
        </>
      ) : (
        <path d="M28 30 Q60 48 92 30 M22 62 Q60 82 98 62" fill="none" stroke="#ffd23f" strokeWidth="5" strokeLinecap="round" />
      )}
    </svg>
  );
}

export function UfoArt() {
  return (
    <svg viewBox="0 0 120 80" aria-hidden focusable="false">
      <path d="M36 38 Q36 8 60 8 Q84 8 84 38 Z" fill="#bfe9ff" stroke={INK} strokeWidth="4" />
      <ellipse cx="60" cy="48" rx="54" ry="20" fill="#9b7bf0" stroke={INK} strokeWidth="4" />
      <circle cx="28" cy="48" r="5" fill="#ffd23f" stroke={INK} strokeWidth="2" />
      <circle cx="60" cy="54" r="5" fill="#ffd23f" stroke={INK} strokeWidth="2" />
      <circle cx="92" cy="48" r="5" fill="#ffd23f" stroke={INK} strokeWidth="2" />
    </svg>
  );
}

export function BurstArt() {
  return (
    <svg viewBox="0 0 100 100" aria-hidden focusable="false">
      <path
        d="M50 2 L60 28 L84 12 L76 38 L98 46 L78 58 L90 84 L62 74 L52 98 L40 74 L12 86 L22 58 L2 48 L26 38 L16 12 L40 28 Z"
        fill="#ffd23f"
        stroke={INK}
        strokeWidth="4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// こすると出てくる景色（富士山と日の出）
export function SunriseArt() {
  return (
    <svg viewBox="0 0 120 140" preserveAspectRatio="xMidYMid slice" aria-hidden focusable="false">
      <rect width="120" height="140" fill="#ff9cc2" />
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d="M60 52 L54 -90 L66 -90 Z" fill="#ffd23f" transform={`rotate(${i * 30} 60 52)`} />
      ))}
      <circle cx="60" cy="52" r="25" fill="#ff5b3a" stroke={INK} strokeWidth="3" />
      <path d="M-10 122 L42 56 Q60 48 78 56 L130 122 Z" fill="#4a74f5" stroke={INK} strokeWidth="3" />
      <path d="M31 70 L42 56 Q60 48 78 56 L89 70 L78 66 L70 78 L60 67 L50 78 L42 66 Z" fill="#fff" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <rect x="-5" y="116" width="130" height="30" fill="#1f9d57" stroke={INK} strokeWidth="3" />
    </svg>
  );
}
