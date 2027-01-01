import type { ReactNode } from 'react';
import { Cat, CatShape, INK, line, Put, Svg } from './scene-parts';
import type { Trash } from './scene-quick-logic';

// 「遅刻寸前、エレベーター」「収集車、もう来てる」「寝る直前、蚊が1匹」の絵（Issue #67）。色と描き方の決まりは scene-art.tsx と同じ

// ---------- 遅刻寸前、エレベーター ----------

const EARS = ['cat', 'rabbit', 'bear'] as const;
// 乗ってくる友だち。1 人ごとに耳と帽子を変えて、次の人が来たと分かるようにする
export const FriendArt = ({ index }: { index: number }) => (
  <Svg box="0 0 120 130">
    <CatShape ears={EARS[index % EARS.length]} hat={index % 2 === 1} />
  </Svg>
);

function GhostShape() {
  return (
    <>
      <path d="M16 122 V56 Q16 8 60 8 Q104 8 104 56 V122 L90 108 L75 122 L60 108 L45 122 L30 108 Z" fill="#fff" {...line} strokeWidth={4} />
      <ellipse cx="44" cy="52" rx="8" ry="11" fill={INK} />
      <ellipse cx="76" cy="52" rx="8" ry="11" fill={INK} />
      <path d="M42 76 Q60 70 78 76 Q76 98 60 98 Q44 98 42 76 Z" fill="#c42f2f" {...line} />
      <path d="M8 74 Q0 60 10 50 M112 74 Q120 60 110 50" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" />
    </>
  );
}
export const GhostArt = () => (
  <Svg box="0 0 120 130">
    <GhostShape />
  </Svg>
);

// ボタンに付ける顔。小さく出すので、猫は顔だけを大きく見せる
export const FriendFace = () => (
  <svg viewBox="24 17 72 67" aria-hidden focusable="false">
    <CatShape headOnly />
  </svg>
);
export const GhostFace = () => (
  <svg viewBox="12 4 96 122" aria-hidden focusable="false">
    <GhostShape />
  </svg>
);

// ボタンの地の色（styles.css の .sc-doors .open / .close と同じ）
const OPEN_COLOR = '#ffe9a8';
const CLOSE_COLOR = '#d3c4ff';

// エレベーターのボタンの記号
export function DoorMark({ open }: { open: boolean }) {
  return (
    <Svg box="0 0 70 40">
      <path d="M35 4 V36" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      <path d={open ? 'M26 6 V34 L6 20 Z M44 6 V34 L64 20 Z' : 'M6 6 V34 L26 20 Z M64 6 V34 L44 20 Z'} fill={INK} />
    </Svg>
  );
}

// ---------- 収集車、もう来てる ----------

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

// ---------- 寝る直前、蚊が1匹 ----------

function MosquitoShape() {
  return (
    <>
      <path d="M48 34 Q20 -6 10 14 Q8 32 48 40 Z M58 34 Q80 -8 94 10 Q98 30 58 40 Z" fill="#dff1ff" {...line} />
      <path d="M40 54 L26 74 M52 58 L48 80 M64 56 L76 76" fill="none" {...line} />
      <ellipse cx="60" cy="46" rx="30" ry="12" fill="#6b6276" {...line} />
      <path d="M62 35 V57 M73 37 V55" stroke="#fff" strokeWidth="4" />
      <circle cx="28" cy="44" r="12" fill="#6b6276" {...line} />
      <circle cx="24" cy="42" r="4" fill="#fff" />
      <path d="M18 50 L2 66" fill="none" {...line} />
    </>
  );
}
// 元の絵は左向き
export const MosquitoArt = ({ right }: { right: boolean }) => (
  <Svg box="0 0 100 84">
    <g transform={right ? 'translate(100 0) scale(-1 1)' : undefined}>
      <MosquitoShape />
    </g>
  </Svg>
);

export function SprayArt() {
  return (
    <Svg box="0 0 60 90">
      <rect x="8" y="30" width="44" height="66" rx="8" fill="#1f9d57" {...line} />
      <rect x="8" y="50" width="44" height="22" fill="#fff" {...line} />
      <text x="30" y="67" textAnchor="middle" fontSize="15" fontWeight="900" fill={INK}>
        蚊
      </text>
      <path d="M20 30 V20 H40 V30 Z" fill="#eef3f7" {...line} />
      <rect x="24" y="8" width="12" height="13" rx="3" fill="#ff5b3a" {...line} />
    </Svg>
  );
}

// 当たったところの煙
export function BurstArt() {
  return (
    <Svg box="0 0 100 100">
      <path
        d="M50 2 L60 28 L84 12 L76 38 L98 46 L78 58 L90 84 L62 74 L52 98 L40 74 L12 86 L22 58 L2 48 L26 38 L16 12 L40 28 Z"
        fill="#ffd23f"
        stroke={INK}
        strokeWidth="4"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

// ---------- 場面のコマ ----------

export const QUICK_PANELS: Record<string, ReactNode> = {
  // 始まる前に「猫は開、おばけは閉」を絵で覚えてもらう（遊ぶ画面のボタンと同じ顔・色・字）
  elevator: (
    <>
      <rect x="3" y="30" width="194" height="118" fill="#7d8a99" {...line} />
      <rect x="10" y="40" width="84" height="108" fill="#fff1a8" {...line} />
      <Cat x={17} y={64} s={0.58} />
      <path d="M10 40 H20 V148 H10 Z M84 40 H94 V148 H84 Z" fill="#dfe6ec" {...line} />
      <rect x="106" y="40" width="84" height="108" fill="#3a2a63" {...line} />
      <Put x={115} y={66} s={0.55}>
        <GhostShape />
      </Put>
      <path d="M106 40 H126 V148 H106 Z M170 40 H190 V148 H170 Z" fill="#dfe6ec" {...line} />
      <rect x="26" y="156" width="52" height="38" rx="9" fill={OPEN_COLOR} {...line} />
      <rect x="122" y="156" width="52" height="38" rx="9" fill={CLOSE_COLOR} {...line} />
      <g fontSize="27" fontWeight="900" textAnchor="middle" fill={INK}>
        <text x="52" y="185">
          開
        </text>
        <text x="148" y="185">
          閉
        </text>
      </g>
    </>
  ),
  sort: (
    <>
      <path d="M0 176 H200" {...line} />
      <path d="M58 62 H132 V150 H58 Z" fill="#1f9d57" {...line} />
      <path d="M132 86 H172 L190 116 V150 H132 Z" fill="#fff" {...line} />
      <path d="M144 96 H168 L180 116 H144 Z" fill="#bfe9ff" {...line} />
      <path d="M58 62 L40 78 V150 H58 Z" fill="#17653a" {...line} />
      <circle cx="78" cy="156" r="18" fill="#4b5058" {...line} />
      <circle cx="160" cy="156" r="18" fill="#4b5058" {...line} />
      <path d="M96 40 q-8 -8 0 -16 M110 44 q-6 -14 4 -24" fill="none" {...line} />
      <Cat x={-6} y={92} s={0.66} />
      <path d="M58 142 Q50 132 58 128 L54 120 H70 L66 128 Q84 140 78 160 Q64 168 50 160 Q48 150 58 142 Z" fill="#fff" {...line} />
    </>
  ),
  shoot: (
    <>
      <path d="M164 14 A28 28 0 1 0 190 52 A24 24 0 0 1 164 14 Z" fill="#ffd23f" {...line} />
      <path d="M4 118 V186 M196 140 V186" stroke={INK} strokeWidth="8" strokeLinecap="round" />
      <Cat x={8} y={70} s={0.8} />
      <path d="M60 132 Q120 112 196 134 V176 H4 V146 Q30 150 60 132 Z" fill="#9b7bf0" {...line} strokeWidth={4} />
      <path d="M92 124 V176 M136 122 V176" stroke="#fff" strokeWidth="5" />
      <Put x={92} y={52} s={0.66}>
        <MosquitoShape />
      </Put>
      <path d="M160 100 q8 -10 14 0 t14 0" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
};
