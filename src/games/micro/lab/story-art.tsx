import type { ReactNode } from 'react';
import { CritterShape } from './art';
import type { Critter } from './logic';
import type { LabId } from './tuning';

// 「スキマ時間あるある」の絵。前半は遊んでいる間の着せ替え、後半は場面のコマ
const INK = '#1c1a17';
const line = { stroke: INK, strokeWidth: 3, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

function Svg({ box, children, slice }: { box: string; children: ReactNode; slice?: boolean }) {
  return (
    <svg viewBox={box} preserveAspectRatio={slice ? 'xMidYMid slice' : undefined} aria-hidden focusable="false">
      {children}
    </svg>
  );
}

// ---------- 遊んでいる間の絵 ----------

// くもった窓の向こう：降りる駅のホーム
export function StationArt() {
  return (
    <Svg box="0 0 120 140" slice>
      <rect width="120" height="140" fill="#bfe9ff" />
      <path d="M-20 0 H140 V22 H-20 Z" fill="#7d8a99" {...line} />
      <path d="M22 22 V104 M98 22 V104" stroke={INK} strokeWidth="9" />
      <path d="M22 22 V104 M98 22 V104" stroke="#eef3f7" strokeWidth="4" />
      <rect x="-20" y="102" width="160" height="50" fill="#c9bfae" {...line} />
      <path d="M-20 114 H140" stroke="#ffd23f" strokeWidth="7" strokeDasharray="9 3" />
      <rect x="14" y="38" width="92" height="40" rx="3" fill="#fff" {...line} />
      <rect x="15.5" y="63" width="89" height="6" fill="#1f9d57" />
      <text x="60" y="57" textAnchor="middle" fontSize="15" fontWeight="900" fill={INK}>
        すきま駅
      </text>
    </Svg>
  );
}

// カップの中の麺。お湯がかぶさると色が変わって見えるよう、お湯の後ろに敷く
export function NoodleArt() {
  return (
    <svg className="story-noodle" viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden focusable="false">
      <rect width="100" height="60" y="6" fill="#ffe08a" />
      {[10, 22, 34, 46].map((y) => (
        <path key={y} d={`M0 ${y} Q8 ${y - 9} 16 ${y} T32 ${y} T48 ${y} T64 ${y} T80 ${y} T96 ${y} T112 ${y}`} fill="none" stroke="#c98d1f" strokeWidth="3" />
      ))}
      <circle cx="28" cy="12" r="8" fill="#ff9cc2" stroke={INK} strokeWidth="2" />
      <rect x="56" y="4" width="18" height="13" rx="3" fill="#a8552c" stroke={INK} strokeWidth="2" />
    </svg>
  );
}

function BossShape({ facing }: { facing: boolean }) {
  return (
    <>
      <circle cx="30" cy="24" r="13" fill="#a8744a" {...line} />
      <circle cx="90" cy="24" r="13" fill="#a8744a" {...line} />
      <path d="M22 116 V92 Q22 76 60 76 Q98 76 98 92 V116 Z" fill="#3d4a66" {...line} />
      <ellipse cx="60" cy="48" rx="41" ry="34" fill="#a8744a" {...line} />
      {facing ? (
        <>
          <path d="M50 80 L60 90 L70 80 Z" fill="#fff" {...line} />
          <path d="M56 88 H64 L67 108 L60 115 L53 108 Z" fill="#c42f2f" {...line} />
          <rect x="24" y="36" width="31" height="22" rx="6" fill="#fff" {...line} />
          <rect x="65" y="36" width="31" height="22" rx="6" fill="#fff" {...line} />
          <path d="M55 46 H65" {...line} />
          <circle cx="41" cy="48" r="5" fill={INK} />
          <circle cx="79" cy="48" r="5" fill={INK} />
          <path d="M26 28 L50 32 M94 28 L70 32" stroke={INK} strokeWidth="5" strokeLinecap="round" />
          <path d="M50 70 Q60 65 70 70" fill="none" {...line} />
        </>
      ) : (
        <path d="M34 60 Q60 74 86 60" fill="none" stroke="#7c5230" strokeWidth="4" strokeLinecap="round" />
      )}
    </>
  );
}

// 上司。ふだんは背中を向けて仕事をしている
export const BossArt = ({ facing }: { facing: boolean }) => (
  <Svg box="0 0 120 120">
    <BossShape facing={facing} />
  </Svg>
);

export function ExitArt() {
  return (
    <Svg box="0 0 60 90">
      <rect x="6" y="22" width="48" height="66" fill="#fff1a8" {...line} />
      <path d="M6 22 L22 30 V86 L6 88 Z" fill="#8a5a2b" {...line} />
      <rect x="2" y="2" width="56" height="18" rx="3" fill="#1f9d57" {...line} />
      <text x="30" y="16" textAnchor="middle" fontSize="13" fontWeight="900" fill="#fff">
        出口
      </text>
    </Svg>
  );
}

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
export const MosquitoArt = () => (
  <Svg box="0 0 100 84">
    <MosquitoShape />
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

// ---------- 場面のコマ ----------

const HERO: Critter = { ears: 'cat', tail: 'right', arm: 'left', hat: false };
type PutProps = { x: number; y: number; s?: number; children: ReactNode };
const Put = ({ x, y, s = 1, children }: PutProps) => <g transform={`translate(${x} ${y}) scale(${s})`}>{children}</g>;
const Cat = ({ c = HERO, ...p }: Omit<PutProps, 'children'> & { c?: Critter }) => (
  <Put {...p}>
    <CritterShape c={c} />
  </Put>
);
// 湯気・音・焦りの線
const Steam = ({ x, y }: { x: number; y: number }) => (
  <path d={`M${x} ${y} q-8 -10 0 -20 t0 -20 M${x + 18} ${y} q-8 -10 0 -20 t0 -20`} fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
);
const Clock = ({ x, y, r, children }: { x: number; y: number; r: number; children: ReactNode }) => (
  <g transform={`translate(${x} ${y})`}>
    <circle r={r} fill="#fff" {...line} strokeWidth={4} />
    {children}
  </g>
);

const PANELS: Partial<Record<LabId, ReactNode>> = {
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
  wipe: (
    <>
      <rect x="8" y="22" width="184" height="116" rx="20" fill="#7d8a99" {...line} />
      <rect x="20" y="34" width="160" height="92" rx="12" fill="#c3d3de" {...line} />
      <path d="M40 56 h26 M88 48 h40 M52 102 h30 M120 88 h38 M140 62 h20" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
      <path d="M34 0 V24 M166 0 V24" {...line} />
      <circle cx="34" cy="34" r="12" fill="none" stroke={INK} strokeWidth="9" />
      <circle cx="34" cy="34" r="12" fill="none" stroke="#fff" strokeWidth="4" />
      <circle cx="166" cy="34" r="12" fill="none" stroke={INK} strokeWidth="9" />
      <circle cx="166" cy="34" r="12" fill="none" stroke="#fff" strokeWidth="4" />
      <path d="M0 164 H200 V200 H0 Z" fill="#c42f2f" {...line} />
      <Cat x={26} y={76} s={0.92} />
      <text x="124" y="82" fontSize="38" fontWeight="900" fill={INK}>
        ？
      </text>
    </>
  ),
  elevator: (
    <>
      <rect x="66" y="18" width="126" height="164" fill="#7d8a99" {...line} />
      <rect x="80" y="44" width="98" height="138" fill="#fff1a8" {...line} />
      <path d="M80 44 H112 V182 H80 Z M146 44 H178 V182 H146 Z" fill="#dfe6ec" {...line} />
      <rect x="106" y="24" width="46" height="16" rx="3" fill={INK} />
      <path d="M129 27 L136 37 H122 Z" fill="#ffd23f" />
      <path d="M0 182 H200" {...line} />
      <Cat x={2} y={76} s={0.82} />
      <path d="M2 92 h14 M-2 112 h12 M2 132 h12" {...line} />
    </>
  ),
  pour: (
    <>
      <path d="M0 168 H200" {...line} />
      <path d="M46 70 H154 L140 168 H60 Z" fill="#fff" {...line} strokeWidth={4} />
      <path d="M50 96 H150 L145 134 H55 Z" fill="#ff5b3a" {...line} />
      <text x="100" y="124" textAnchor="middle" fontSize="24" fontWeight="900" fill="#fff">
        ラーメン
      </text>
      <ellipse cx="100" cy="70" rx="56" ry="13" fill="#ffe08a" {...line} strokeWidth={4} />
      <path d="M70 70 q8 -8 16 0 t16 0 t16 0 t16 0" fill="none" stroke="#c98d1f" strokeWidth="4" />
      <path d="M150 62 Q178 40 150 18 Q120 24 116 52" fill="#eef3f7" {...line} />
      <Steam x={66} y={50} />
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
  grow: (
    <>
      <rect x="24" y="14" width="152" height="172" rx="6" fill="#4a74f5" {...line} strokeWidth={4} />
      <text x="100" y="42" textAnchor="middle" fontSize="22" fontWeight="900" fill="#fff">
        証明写真
      </text>
      <rect x="38" y="54" width="124" height="126" fill="#fff4e0" {...line} />
      <Cat x={56} y={60} s={0.9} />
      <path d="M38 54 H110 Q100 100 108 132 H38 Z" fill="#c42f2f" {...line} />
      <path d="M56 54 Q52 96 58 132 M76 54 Q70 96 78 132 M94 54 Q88 96 94 132" fill="none" stroke={INK} strokeWidth="2.5" />
    </>
  ),
  daruma: (
    <>
      <Put x={66} y={10} s={1.02}>
        <BossShape facing={false} />
      </Put>
      <path d="M52 112 H196 V128 H52 Z" fill="#c9822f" {...line} />
      <path d="M64 128 V186 M184 128 V186" stroke={INK} strokeWidth="7" />
      <path d="M0 188 H200" {...line} />
      <Cat x={-4} y={104} s={0.66} />
      <path d="M78 168 h16 M82 180 h20" {...line} />
    </>
  ),
  change: (
    <>
      <path d="M0 176 H200" {...line} />
      <path d="M132 118 H200 V176 H132 Z" fill="#c9822f" {...line} />
      <path d="M146 78 H190 V118 H146 Z" fill="#4b5058" {...line} />
      <rect x="152" y="84" width="32" height="14" fill="#8dffb0" {...line} />
      <Cat x={-20} y={96} s={0.6} />
      <Cat x={22} y={92} s={0.64} c={{ ears: 'bear', tail: 'left', arm: 'right', hat: false }} />
      <Cat x={68} y={90} s={0.66} c={{ ears: 'rabbit', tail: 'left', arm: 'right', hat: false }} />
      <text x="34" y="72" fontSize="40" fontWeight="900" fill={INK}>
        ……
      </text>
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
  flip: (
    <>
      <path d="M130 118 L196 92" stroke={INK} strokeWidth="20" strokeLinecap="round" />
      <path d="M130 118 L194 93" stroke="#8a4b2a" strokeWidth="12" strokeLinecap="round" />
      <ellipse cx="80" cy="128" rx="74" ry="32" fill="#4b5058" {...line} strokeWidth={4} />
      <ellipse cx="80" cy="120" rx="48" ry="17" fill="#fbe3a6" {...line} />
      <Steam x={62} y={92} />
      <Clock x={152} y={46} r={32}>
        <path d="M0 0 V-20 M0 0 H14" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      </Clock>
      <path d="M46 178 q-10 -10 0 -22 q4 8 8 0 q10 12 0 22 Z M76 184 q-10 -10 0 -22 q4 8 8 0 q10 12 0 22 Z M106 178 q-10 -10 0 -22 q4 8 8 0 q10 12 0 22 Z" fill="#ff8a1f" {...line} />
    </>
  ),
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
  fold: (
    <>
      <path d="M0 180 H200" {...line} />
      <rect x="20" y="16" width="160" height="96" rx="8" fill={INK} />
      <rect x="29" y="25" width="142" height="78" rx="3" fill="#7fd6c9" />
      <text x="100" y="82" textAnchor="middle" fontSize="50" fontWeight="900" fill="#fff" stroke={INK} strokeWidth="7" style={{ paintOrder: 'stroke' }}>
        CM
      </text>
      <path d="M80 112 V122 H120 V112" fill={INK} />
      <path d="M84 180 Q78 150 108 146 Q122 124 146 138 Q178 138 180 180 Z" fill="#4a74f5" {...line} />
      <path d="M96 180 Q110 156 134 162 Q150 146 170 164 M118 146 Q130 154 146 138" fill="none" {...line} />
      <path d="M128 180 Q138 164 160 180 Z" fill="#ff5b3a" {...line} />
      <Cat x={2} y={106} s={0.6} />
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
export const hasPanel = (id: LabId) => PANELS[id] !== undefined;
export const PanelArt = ({ id }: { id: LabId }) => <Svg box="-4 -4 208 208">{PANELS[id]}</Svg>;
