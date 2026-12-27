import type { ReactNode } from 'react';
import type { Food, Trash } from './chore-logic';

// 家事・日常アクション系の絵。art.tsx と同じ理由（端末ごとに形が変わらないように）で SVG で描く
const INK = '#1c1a17';
const line = { stroke: INK, strokeWidth: 3, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

function Svg({ box, children }: { box: string; children: ReactNode }) {
  return (
    <svg viewBox={box} aria-hidden focusable="false">
      {children}
    </svg>
  );
}

// ---------- たため ----------

export const SHIRT_COLORS = ['#ff5b3a', '#4a74f5', '#1f9d57', '#9b7bf0'];

// 広げたシャツ。そでは左右別々に、折り目を軸に裏返る（動きは CSS）
export function ShirtArt({ color, leftIn, rightIn }: { color: string; leftIn: boolean; rightIn: boolean }) {
  const sleeve = (
    <>
      <path d="M50 14 L36 20 L6 48 L22 66 L36 54 L36 116 L50 116 Z" fill={color} {...line} />
      <path d="M11 43 L27 61" fill="none" stroke="#fff" strokeWidth="4" />
    </>
  );
  return (
    <Svg box="0 0 160 124">
      <path d="M50 14 H64 Q80 30 96 14 H110 V116 H50 Z" fill={color} {...line} />
      <path d="M64 14 Q80 34 96 14" fill="none" stroke="#fff" strokeWidth="5" />
      <g className={`lab-sleeve l${leftIn ? ' in' : ''}`}>{sleeve}</g>
      <g transform="translate(160 0) scale(-1 1)">
        <g className={`lab-sleeve l${rightIn ? ' in' : ''}`}>{sleeve}</g>
      </g>
    </Svg>
  );
}

// たたみ終わりに近い、四角くなった服
export function FoldedArt({ color }: { color: string }) {
  return (
    <Svg box="0 0 80 64">
      <rect x="4" y="6" width="72" height="54" rx="7" fill={color} {...line} />
      <path d="M22 6 Q40 30 58 6 Z" fill="#fff" {...line} />
      <path d="M4 48 H76" fill="none" stroke={INK} strokeWidth="3" />
    </Svg>
  );
}

export function ArrowArt() {
  return (
    <Svg box="0 0 100 60">
      <path d="M6 20 H56 V4 L94 30 L56 56 V40 H6 Z" fill="#ffd23f" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
    </Svg>
  );
}

// ---------- 重ねろ ----------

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

// ---------- 分別しろ ----------

const TRASH_ART: Record<Trash, ReactNode> = {
  banana: (
    <>
      <path d="M46 22 Q18 40 12 78 Q32 74 44 50 Q42 80 54 92 Q66 78 58 50 Q70 72 90 74 Q82 38 56 22 Z" fill="#ffd23f" {...line} />
      <path d="M44 24 L47 8 H56 L58 24 Z" fill="#8a5a2b" {...line} />
    </>
  ),
  bone: (
    <>
      <path d="M22 50 H74 M36 34 V66 M49 30 V70 M62 34 V66" fill="none" stroke={INK} strokeWidth="11" strokeLinecap="round" />
      <path d="M22 50 H74 M36 34 V66 M49 30 V70 M62 34 V66" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <path d="M26 50 L6 32 V68 Z" fill="#fff" {...line} />
      <path d="M70 30 Q96 36 96 50 Q96 64 70 70 Z" fill="#fff" {...line} />
      <circle cx="80" cy="46" r="4" fill={INK} />
    </>
  ),
  tissue: (
    <>
      <path d="M20 38 L34 16 L52 24 L70 12 L82 34 L94 54 L78 70 L72 88 L48 82 L28 90 L22 68 L8 56 Z" fill="#fff" {...line} />
      <path d="M34 42 L52 48 L46 64 M66 36 L60 50 L76 58" fill="none" {...line} />
    </>
  ),
  soda: (
    <>
      <path d="M28 16 L34 8 H66 L72 16 V84 L66 92 H34 L28 84 Z" fill="#4a74f5" {...line} />
      <path d="M28 18 H72 M28 82 H72" {...line} />
      <path d="M28 58 Q50 34 72 48 V64 Q50 52 28 74 Z" fill="#fff" />
      <path d="M43 13 H57" stroke="#fff" strokeWidth="4" />
    </>
  ),
  tin: (
    <>
      <path d="M14 38 V80 Q50 98 86 80 V38" fill="#c9d3dc" {...line} />
      <path d="M14 48 Q50 66 86 48 V70 Q50 88 14 70 Z" fill="#ff5b3a" {...line} />
      <ellipse cx="50" cy="38" rx="36" ry="12" fill="#eef3f7" {...line} />
      <path d="M22 32 Q30 6 62 8 Q84 12 80 30" fill="#eef3f7" {...line} />
    </>
  ),
};
export const TrashArt = ({ kind }: { kind: Trash }) => <Svg box="0 0 100 100">{TRASH_ART[kind]}</Svg>;

export function BinArt({ color }: { color: string }) {
  return (
    <Svg box="0 0 100 96">
      <path d="M10 22 H90 L82 92 H18 Z" fill={color} {...line} />
      <ellipse cx="50" cy="20" rx="44" ry="13" fill={INK} />
      <ellipse cx="50" cy="20" rx="44" ry="13" fill="none" stroke={color} strokeWidth="5" />
    </Svg>
  );
}

// ---------- 吸いとれ ----------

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

// ---------- 歯をみがけ ----------

export function ToothbrushArt() {
  return (
    <Svg box="0 0 200 60">
      <path d="M8 6 H64 V30 H8 Z" fill="#fff" {...line} />
      <path d="M19 6 V30 M30 6 V30 M41 6 V30 M52 6 V30" stroke="#4a74f5" strokeWidth="4" />
      <path d="M4 28 H82 Q92 28 100 34 H196 V52 H96 Q88 46 78 46 H4 Z" fill="#1f9d57" {...line} />
    </Svg>
  );
}

// ---------- 鍵を開けろ ----------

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

// ---------- 開？閉？ ----------

export function GhostArt() {
  return (
    <Svg box="0 0 120 130">
      <path d="M16 122 V56 Q16 8 60 8 Q104 8 104 56 V122 L90 108 L75 122 L60 108 L45 122 L30 108 Z" fill="#fff" {...line} strokeWidth={4} />
      <ellipse cx="44" cy="52" rx="8" ry="11" fill={INK} />
      <ellipse cx="76" cy="52" rx="8" ry="11" fill={INK} />
      <path d="M42 76 Q60 70 78 76 Q76 98 60 98 Q44 98 42 76 Z" fill="#c42f2f" {...line} />
      <path d="M8 74 Q0 60 10 50 M112 74 Q120 60 110 50" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" />
    </Svg>
  );
}

// エレベーターのボタンの記号
export function DoorMark({ open }: { open: boolean }) {
  return (
    <Svg box="0 0 70 40">
      <path d="M35 4 V36" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      <path d={open ? 'M26 6 V34 L6 20 Z M44 6 V34 L64 20 Z' : 'M6 6 V34 L26 20 Z M64 6 V34 L44 20 Z'} fill={INK} />
    </Svg>
  );
}

// ---------- お釣りは？ ----------

const COIN: Record<number, { fill: string; hole: boolean }> = {
  500: { fill: '#f2c94c', hole: false },
  100: { fill: '#dfe6ec', hole: false },
  50: { fill: '#dfe6ec', hole: true },
  10: { fill: '#d98a4e', hole: false },
  5: { fill: '#f2c94c', hole: true },
};
export function CoinArt({ yen }: { yen: number }) {
  const { fill, hole } = COIN[yen];
  return (
    <Svg box="0 0 80 80">
      <circle cx="40" cy="40" r="36" fill={fill} {...line} strokeWidth={4} />
      <circle cx="40" cy="40" r="29" fill="none" stroke={INK} strokeWidth="1.5" strokeDasharray="3 3" />
      {hole && <circle cx="40" cy="25" r="7" fill="#7a4a2a" {...line} />}
      <text x="40" y={hole ? 59 : 51} textAnchor="middle" fontSize={yen >= 100 ? 27 : 30} fontWeight="900" fill={INK}>
        {yen}
      </text>
    </Svg>
  );
}

// ---------- 詰めこめ ----------

type FoodShape = { path: string; fill: string; detail: ReactNode };
const FOOD_ART: Record<Food | 'shoe', FoodShape> = {
  milk: {
    path: 'M30 28 L38 6 H62 L70 28 V95 H30 Z',
    fill: '#fff',
    detail: (
      <>
        <path d="M30 28 H70" {...line} />
        <rect x="30" y="50" width="40" height="24" fill="#4a74f5" {...line} />
      </>
    ),
  },
  fish: {
    path: 'M5 52 Q32 22 68 46 L94 28 V78 L68 60 Q32 82 5 52 Z',
    fill: '#7fb7e8',
    detail: (
      <>
        <circle cx="22" cy="48" r="4" fill={INK} />
        <path d="M36 40 Q44 52 36 64" fill="none" {...line} />
      </>
    ),
  },
  melon: {
    path: 'M4 34 H96 Q92 84 50 84 Q8 84 4 34 Z',
    fill: '#ff5b3a',
    detail: (
      <>
        <path d="M4 34 H96 Q92 84 50 84 Q8 84 4 34 Z" fill="none" stroke="#1f9d57" strokeWidth="9" />
        <path d="M4 34 H96 Q92 84 50 84 Q8 84 4 34 Z" fill="none" {...line} />
        <path d="M32 48 V54 M50 52 V58 M68 48 V54 M42 66 V70 M58 66 V70" {...line} strokeWidth={5} />
      </>
    ),
  },
  cheese: {
    path: 'M6 84 V58 L82 14 Q96 32 94 58 V84 Z',
    fill: '#ffd23f',
    detail: (
      <>
        <path d="M6 58 H94" {...line} />
        <circle cx="30" cy="72" r="6" fill="#e39a3b" {...line} />
        <circle cx="66" cy="70" r="8" fill="#e39a3b" {...line} />
        <circle cx="74" cy="40" r="6" fill="#e39a3b" {...line} />
      </>
    ),
  },
  pudding: {
    path: 'M28 18 H72 L90 82 H10 Z',
    fill: '#ffdf8a',
    detail: <path d="M28 18 H72 L78 40 Q68 50 60 40 Q50 52 40 40 Q32 50 22 40 Z" fill="#8a4b2a" {...line} />,
  },
  shoe: {
    path: 'M8 30 Q24 40 38 26 Q52 50 78 54 Q96 58 94 80 H8 Z',
    fill: '#9b7bf0',
    detail: (
      <>
        <path d="M8 72 H94" {...line} />
        <path d="M44 42 L52 32 M54 48 L62 38" {...line} stroke="#fff" />
      </>
    ),
  },
};
export function FoodArt({ food, outline = false }: { food: Food | 'shoe'; outline?: boolean }) {
  const { path, fill, detail } = FOOD_ART[food];
  return (
    <Svg box="0 0 100 100">
      {outline ? (
        <path d={path} fill="#ffffff70" stroke={INK} strokeWidth="4" strokeDasharray="7 6" strokeLinejoin="round" />
      ) : (
        <>
          <path d={path} fill={fill} {...line} strokeWidth={4} />
          {detail}
        </>
      )}
    </Svg>
  );
}

// ---------- ひっくり返せ ----------

// 焼け具合（0〜1）→ 色。きつね色の手前と奥で色の変わり方を急にして、押しどきを目で分かるようにする
const BAKE: [number, [number, number, number]][] = [
  [0, [255, 243, 205]],
  [0.45, [250, 222, 150]],
  [0.58, [232, 160, 64]],
  [0.84, [205, 116, 36]],
  [0.92, [92, 56, 36]],
  [1, [38, 30, 28]],
];
export const bakeColor = (t: number): string => {
  const i = Math.max(1, BAKE.findIndex(([at]) => at >= t));
  const [a, from] = BAKE[i - 1];
  const [b, to] = BAKE[i];
  const k = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return `rgb(${from.map((v, n) => Math.round(v + (to[n] - v) * k)).join(' ')})`;
};

export function PanArt() {
  return (
    <Svg box="0 0 200 150">
      <path d="M100 96 V150" stroke={INK} strokeWidth="30" />
      <path d="M100 100 V150" stroke="#8a4b2a" strokeWidth="20" />
      <ellipse cx="100" cy="60" rx="96" ry="54" fill="#4b5058" stroke={INK} strokeWidth="5" />
      <ellipse cx="100" cy="56" rx="80" ry="42" fill="#2c3036" />
    </Svg>
  );
}

export function PancakeArt({ baked, bubbles }: { baked: number; bubbles: boolean }) {
  const color = bakeColor(baked);
  return (
    <Svg box="0 0 140 90">
      <path d="M6 42 V52 Q12 84 70 84 Q128 84 134 52 V42 Z" fill="#fbe3a6" {...line} strokeWidth={4} />
      <ellipse cx="70" cy="42" rx="64" ry="36" fill={color} {...line} strokeWidth={4} />
      <ellipse cx="70" cy="42" rx="52" ry="27" fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="4" />
      {bubbles && (
        <g fill="none" stroke={INK} strokeWidth="2.5">
          <circle cx="44" cy="34" r="5" />
          <circle cx="66" cy="52" r="6" />
          <circle cx="92" cy="32" r="5" />
          <circle cx="102" cy="48" r="4" />
          <circle cx="68" cy="26" r="4" />
        </g>
      )}
    </Svg>
  );
}

// 焼き上がり：皿・バター・はちみつ
export function PancakePlateArt() {
  return (
    <Svg box="0 0 200 150">
      <ellipse cx="100" cy="112" rx="94" ry="32" fill="#fff" {...line} strokeWidth={5} />
      <path d="M30 78 V94 Q38 122 100 122 Q162 122 170 94 V78 Z" fill="#fbe3a6" {...line} strokeWidth={4} />
      <ellipse cx="100" cy="78" rx="70" ry="28" fill="#cd7424" {...line} strokeWidth={4} />
      <path d="M58 72 Q100 50 142 72 Q150 84 140 88 V106 Q134 114 128 106 V92 Q104 98 78 92 V112 Q71 120 65 112 V86 Q52 82 58 72 Z" fill="#ffb21f" {...line} />
      <path d="M82 60 L104 52 L124 62 V74 L102 82 L82 72 Z" fill="#fff1a8" {...line} />
      <path d="M82 60 L102 69 L124 62 M102 69 V82" fill="none" {...line} />
    </Svg>
  );
}

// 片付いた・きれいになったしるし
export function SparkleArt() {
  return (
    <Svg box="0 0 100 100">
      <path d="M50 4 Q56 44 96 50 Q56 56 50 96 Q44 56 4 50 Q44 44 50 4 Z" fill="#fff" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
    </Svg>
  );
}
