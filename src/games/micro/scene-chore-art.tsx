import type { ReactNode } from 'react';
import { Cat, CatShape, Clock, INK, line, Put, Steam, Svg } from './scene-parts';

// 「来客まで、あと5分」「昼休み、あと3分」「アイス、溶けそう」「お風呂待ち、皿洗い」の絵（Issue #67）。色と描き方の決まりは scene-art.tsx と同じ

// ---------- 来客まで、あと5分 ----------

export function DustArt() {
  return (
    <Svg box="0 0 60 60">
      <path
        d="M30 6 Q38 2 41 12 Q54 10 50 22 Q60 30 49 37 Q54 50 40 48 Q34 59 26 49 Q12 55 13 41 Q0 36 10 27 Q4 13 19 14 Q22 2 30 6 Z"
        fill="#8d8a95"
        {...line}
      />
      <circle cx="23" cy="29" r="3.4" fill="#fff" />
      <circle cx="37" cy="29" r="3.4" fill="#fff" />
    </Svg>
  );
}

export function SockArt() {
  return (
    <Svg box="0 0 60 60">
      <path d="M20 5 H42 V30 Q42 36 50 40 Q60 46 52 54 Q46 58 36 55 Q20 50 20 38 Z" fill="#ff5b3a" {...line} />
      <path d="M20 13 H42 M20 21 H42" stroke="#fff" strokeWidth="4" />
    </Svg>
  );
}

// 掃除機の吸い口。柄は下へ長く伸ばし、画面の外につながって見えるようにする
export function VacuumArt() {
  return (
    <Svg box="0 0 100 560">
      <path d="M50 40 V560" stroke={INK} strokeWidth="24" />
      <path d="M50 40 V560" stroke="#c9d3dc" strokeWidth="17" />
      <path d="M8 8 H92 L84 44 H16 Z" fill="#4a74f5" {...line} strokeWidth={4} />
      <path d="M12 12 H88" stroke={INK} strokeWidth="8" />
    </Svg>
  );
}

// ---------- 昼休み、あと3分 ----------

export function ToothbrushArt() {
  return (
    <Svg box="0 0 200 60">
      <path d="M8 6 H64 V30 H8 Z" fill="#fff" {...line} />
      <path d="M19 6 V30 M30 6 V30 M41 6 V30 M52 6 V30" stroke="#4a74f5" strokeWidth="4" />
      <path d="M4 28 H82 Q92 28 100 34 H196 V52 H96 Q88 46 78 46 H4 Z" fill="#1f9d57" {...line} />
    </Svg>
  );
}

// ---------- アイス、溶けそう ----------

export function KeyArt() {
  return (
    <Svg box="0 0 100 100">
      <circle cx="50" cy="24" r="21" fill="#ffd23f" {...line} strokeWidth={4} />
      <circle cx="50" cy="19" r="7" fill="#8a4b2a" {...line} strokeWidth={4} />
      <path d="M43 44 H57 V60 H43 Z" fill="#ffd23f" {...line} strokeWidth={4} />
    </Svg>
  );
}

// 回す向きの矢印。右回りで描き、左回りは CSS で裏返す
export function TurnArrowArt() {
  const arc = 'M26 86 A44 44 0 1 1 90 70';
  return (
    <Svg box="0 0 110 110">
      <path d={arc} fill="none" stroke={INK} strokeWidth="16" strokeLinecap="round" />
      <path d="M72 66 L108 70 L86 98 Z" fill={INK} stroke={INK} strokeWidth="8" strokeLinejoin="round" />
      <path d={arc} fill="none" stroke="#ffd23f" strokeWidth="9" strokeLinecap="round" />
      <path d="M75 69 L104 72 L86 94 Z" fill="#ffd23f" />
    </Svg>
  );
}

// アイス。melt は 0（買ったとき）〜 1（溶けきり）
function IceShape({ melt }: { melt: number }) {
  const m = Math.max(0, Math.min(1, melt));
  return (
    <>
      <ellipse cx="40" cy="104" rx={6 + m * 32} ry={2 + m * 7} fill="#ff9cc2" {...line} />
      <path d="M22 52 L40 100 L58 52 Z" fill="#e0a458" {...line} />
      <path d="M30 56 L46 84 M50 56 L35 84" stroke={INK} strokeWidth="2" />
      <g transform={`translate(0 ${m * 38}) scale(1 ${1 - m * 0.72})`}>
        <path d="M14 52 Q10 14 40 12 Q70 14 66 52 Q62 60 56 52 Q50 62 42 53 Q34 64 28 53 Q20 60 14 52 Z" fill="#ff9cc2" {...line} />
      </g>
      {m > 0.3 && <path d={`M26 58 V${62 + m * 22} M54 58 V${60 + m * 14}`} stroke="#ff9cc2" strokeWidth="6" strokeLinecap="round" />}
    </>
  );
}
export const IceArt = ({ melt }: { melt: number }) => (
  <Svg box="0 0 80 114">
    <IceShape melt={melt} />
  </Svg>
);

// 扉の中で待っている猫
export const HomeCatArt = () => (
  <Svg box="0 0 120 130">
    <CatShape />
  </Svg>
);

// ---------- お風呂待ち、皿洗い ----------

const DISH_COLORS = ['#ffffff', '#ff9cc2', '#7fd6c9', '#ffd23f', '#9b7bf0'];
export function DishArt({ index }: { index: number }) {
  const color = DISH_COLORS[index % DISH_COLORS.length];
  return (
    <Svg box="0 0 120 34">
      <path d="M4 5 H116 Q104 30 76 30 H44 Q16 30 4 5 Z" fill={color} {...line} />
      <path d="M22 16 H98" stroke={INK} strokeWidth="3" strokeDasharray="8 7" />
    </Svg>
  );
}

// ---------- 場面のコマ ----------

export const CHORE_PANELS: Record<string, ReactNode> = {
  vacuum: (
    <>
      <path d="M0 178 H200" {...line} />
      <rect x="110" y="26" width="80" height="152" fill="#8a4b2a" {...line} />
      <circle cx="122" cy="106" r="5" fill="#ffd23f" {...line} />
      <text x="150" y="80" textAnchor="middle" fontSize="19" fontWeight="900" fill="#fff">
        ピンポン
      </text>
      <Cat x={0} y={62} s={0.88} />
      <path d="M84 178 q-10 -16 6 -18 q6 -12 16 -2 q14 2 6 20 Z" fill="#a8a29a" {...line} />
      <path d="M60 30 l-6 -14 M42 34 l-14 -10 M76 36 l8 -14" {...line} />
    </>
  ),
  brush: (
    <>
      <Clock x={150} y={52} r={38}>
        <path d="M0 0 V-24 M0 0 L-12 -26" stroke={INK} strokeWidth="5" strokeLinecap="round" />
        <circle r="4" fill="#ff5b3a" />
      </Clock>
      <Cat x={6} y={48} s={1.1} />
      {/* 口のまわりの青のり */}
      <path d="M62 116 l5 -3 M72 121 l6 1 M80 114 l5 3 M68 110 l4 -2" stroke="#1f7a3a" strokeWidth="5" strokeLinecap="round" />
      <path d="M126 176 Q160 196 194 176 Z" fill="#fff" {...line} />
      <path d="M130 174 Q140 150 160 152 Q182 150 190 174 Z" fill="#b5713a" {...line} />
      <path d="M146 162 q8 -6 14 0 M166 166 q6 -6 12 0" fill="none" stroke="#ffe08a" strokeWidth="4" />
    </>
  ),
  key: (
    <>
      <path d="M0 186 H200" {...line} />
      <rect x="104" y="22" width="88" height="164" fill="#8a4b2a" {...line} />
      <rect x="120" y="38" width="56" height="34" fill="#fff1a8" {...line} />
      <circle cx="116" cy="112" r="6" fill="#ffd23f" {...line} />
      <Put x={-8} y={20} s={1.45}>
        <IceShape melt={0.35} />
      </Put>
      <Cat x={100} y={92} s={0.74} />
    </>
  ),
  stack: (
    <>
      <path d="M0 178 H200" {...line} />
      <path d="M8 110 H112 Q110 168 92 170 H28 Q10 168 8 110 Z" fill="#fff" {...line} strokeWidth={4} />
      <path d="M12 118 H108 Q106 134 104 140 H16 Q13 132 12 118 Z" fill="#8fd6ff" />
      <Steam x={34} y={96} />
      <Steam x={66} y={88} />
      {['#ffffff', '#ff9cc2', '#7fd6c9', '#ffd23f', '#9b7bf0'].map((c, i) => (
        <path key={c} d="M122 0 H194 Q186 16 170 16 H146 Q130 16 122 0 Z" transform={`translate(${i % 2 ? 4 : -2} ${160 - i * 17})`} fill={c} {...line} />
      ))}
    </>
  ),
};
