import type { ReactNode } from 'react';

// 場面つきのミニゲーム（Issue #67）の絵。前半は遊んでいる間の絵、後半は場面のコマ。
// 絵文字は端末ごとに形が変わり、輪郭を合わせる遊びが成り立たないので SVG で描く。
// 色は夜の画面でも変えない（紙のコマに描いた絵として見せるため）
const INK = '#1c1a17';
const line = { stroke: INK, strokeWidth: 3, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

function Svg({ box, children, slice }: { box: string; children: ReactNode; slice?: boolean }) {
  return (
    <svg viewBox={box} preserveAspectRatio={slice ? 'xMidYMid slice' : undefined} aria-hidden focusable="false">
      {children}
    </svg>
  );
}

// ---------- 主役の猫 ----------

const CAT_COLOR = '#ffb454';

function CatShape() {
  return (
    <>
      <path d="M84 108 Q112 112 108 84" fill="none" stroke={INK} strokeWidth="13" strokeLinecap="round" />
      <path d="M84 108 Q112 112 108 84" fill="none" stroke={CAT_COLOR} strokeWidth="7" strokeLinecap="round" />
      <path d="M40 88 Q20 82 14 62" fill="none" stroke={INK} strokeWidth="13" strokeLinecap="round" />
      <path d="M40 88 Q20 82 14 62" fill="none" stroke={CAT_COLOR} strokeWidth="7" strokeLinecap="round" />
      <ellipse cx="60" cy="100" rx="28" ry="26" fill={CAT_COLOR} {...line} />
      <path d="M30 46 L30 20 L50 34 L70 34 L90 20 L90 46 Z" fill={CAT_COLOR} {...line} />
      <ellipse cx="60" cy="54" rx="33" ry="27" fill={CAT_COLOR} {...line} />
      <ellipse cx="60" cy="104" rx="15" ry="15" fill="#fff4e0" />
      <circle cx="48" cy="52" r="4" fill={INK} />
      <circle cx="72" cy="52" r="4" fill={INK} />
      <path d="M53 62 Q60 69 67 62" fill="none" {...line} />
    </>
  );
}
// 右へ歩く向き（しっぽが左、手が右）
export const WalkingCatArt = () => (
  <Svg box="0 0 120 130">
    <g transform="translate(120 0) scale(-1 1)">
      <CatShape />
    </g>
  </Svg>
);

// ---------- 定時、そっと帰る ----------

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

// ---------- お昼は、カップ麺 ----------

// カップの中の麺。お湯がかぶさると色が変わって見えるよう、お湯の後ろに敷く
export function NoodleArt() {
  return (
    <svg className="sc-noodle" viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden focusable="false">
      <rect width="100" height="60" y="6" fill="#ffe08a" />
      {[10, 22, 34, 46].map((y) => (
        <path key={y} d={`M0 ${y} Q8 ${y - 9} 16 ${y} T32 ${y} T48 ${y} T64 ${y} T80 ${y} T96 ${y} T112 ${y}`} fill="none" stroke="#c98d1f" strokeWidth="3" />
      ))}
      <circle cx="28" cy="12" r="8" fill="#ff9cc2" stroke={INK} strokeWidth="2" />
      <rect x="56" y="4" width="18" height="13" rx="3" fill="#a8552c" stroke={INK} strokeWidth="2" />
    </svg>
  );
}

// ---------- 料理待ち、3分 ----------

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

// うまくいったしるし
export function SparkleArt() {
  return (
    <Svg box="0 0 100 100">
      <path d="M50 4 Q56 44 96 50 Q56 56 50 96 Q44 56 4 50 Q44 44 50 4 Z" fill="#fff" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
    </Svg>
  );
}

// ---------- 証明写真、一発勝負 ----------

export const FACE_PATH = 'M14 8 L36 22 Q50 18 64 22 L86 8 L88 46 Q92 88 50 92 Q8 88 12 46 Z';
// 拡大の中心（顔の形の重心。絵の座標は 0〜100）。枠の真ん中（50, 50）で拡大すると、
// 小さいうちの顔が点線の中心より上に寄って見えるため（試遊で「点線とずれて大きくなる」と指摘された）
export const FACE_CENTER = { x: 50, y: 51.3 };

// 顔と点線を 1 枚の SVG に描き、どちらも同じ点を中心に拡大する。
// 別々の要素を CSS で重ねると、拡大の途中で中心がずれて見えることがあるため。
// 100 が点線の最大（scale 1）の大きさ。押しすぎた顔（endScale）まで入るよう、周りに余白を取る
export function FaceArt({ scale, target }: { scale: number; target: number }) {
  const around = (k: number) => `scale(${k}) translate(${-FACE_CENTER.x} ${-FACE_CENTER.y})`;
  return (
    <svg className="sc-face" viewBox="-70 -70 140 140" aria-hidden focusable="false">
      <g transform={around(scale)}>
        <path d={FACE_PATH} fill={CAT_COLOR} stroke={INK} strokeWidth="3" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        <circle cx="38" cy="50" r="4" fill={INK} />
        <circle cx="62" cy="50" r="4" fill={INK} />
        <path d="M44 58 Q50 64 56 58" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      </g>
      <g transform={around(target)}>
        <path d={FACE_PATH} fill="none" stroke={INK} strokeWidth="4" strokeDasharray="7 5" vectorEffect="non-scaling-stroke" />
      </g>
    </svg>
  );
}

// ---------- 電車、いまどこ？ ----------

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

// ---------- 場面のコマ ----------

type PutProps = { x: number; y: number; s?: number; children: ReactNode };
const Put = ({ x, y, s = 1, children }: PutProps) => <g transform={`translate(${x} ${y}) scale(${s})`}>{children}</g>;
const Cat = (p: Omit<PutProps, 'children'>) => (
  <Put {...p}>
    <CatShape />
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


const PANELS: Record<string, ReactNode> = {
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
};
export const hasPanel = (id: string) => Object.prototype.hasOwnProperty.call(PANELS, id);
export const PanelArt = ({ id }: { id: string }) => <Svg box="-4 -4 208 208">{PANELS[id]}</Svg>;
