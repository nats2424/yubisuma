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

// color：ぬれた・のぼせたなど、体の色で様子を伝えるとき。face：shock は目と口が開く
function CatShape({ color = CAT_COLOR, face = 'smile' }: { color?: string; face?: 'smile' | 'shock' }) {
  return (
    <>
      <path d="M84 108 Q112 112 108 84" fill="none" stroke={INK} strokeWidth="13" strokeLinecap="round" />
      <path d="M84 108 Q112 112 108 84" fill="none" stroke={color} strokeWidth="7" strokeLinecap="round" />
      <path d="M40 88 Q20 82 14 62" fill="none" stroke={INK} strokeWidth="13" strokeLinecap="round" />
      <path d="M40 88 Q20 82 14 62" fill="none" stroke={color} strokeWidth="7" strokeLinecap="round" />
      <ellipse cx="60" cy="100" rx="28" ry="26" fill={color} {...line} />
      <path d="M30 46 L30 20 L50 34 L70 34 L90 20 L90 46 Z" fill={color} {...line} />
      <ellipse cx="60" cy="54" rx="33" ry="27" fill={color} {...line} />
      <ellipse cx="60" cy="104" rx="15" ry="15" fill="#fff4e0" />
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

// ---------- 先着チケット、10時発売 ----------

// 取れたら「最前列」の券、取れなければ「完売」の判
export function TicketArt({ ok }: { ok: boolean }) {
  return (
    <Svg box="0 0 200 110">
      <path d="M8 14 H192 V42 A13 13 0 0 0 192 68 V96 H8 V68 A13 13 0 0 0 8 42 Z" fill={ok ? '#ffd23f' : '#d9d5cc'} {...line} strokeWidth={5} />
      <path d="M146 18 V92" stroke={INK} strokeWidth="3" strokeDasharray="6 6" />
      <text x="78" y={ok ? 52 : 64} textAnchor="middle" fontSize={ok ? 32 : 26} fontWeight="900" fill={ok ? INK : '#8b867b'}>
        {ok ? '最前列' : 'チケット'}
      </text>
      {ok && (
        <text x="78" y="80" textAnchor="middle" fontSize="19" fontWeight="900" fill={INK}>
          A-1番
        </text>
      )}
      <path d="M169 38 l5 11 12 1 -9 8 3 12 -11 -6 -11 6 3 -12 -9 -8 12 -1 Z" fill="#fff" {...line} strokeWidth={2.5} />
      {!ok && (
        <g transform="rotate(-12 100 55)">
          <rect x="44" y="26" width="112" height="58" rx="8" fill="#fff" stroke="#c42f2f" strokeWidth="7" />
          <text x="100" y="69" textAnchor="middle" fontSize="40" fontWeight="900" fill="#c42f2f">
            完売
          </text>
        </g>
      )}
    </Svg>
  );
}

// ---------- シャワー、適温はどこ？ ----------

const WATER = { run: '#8ec5ff', ok: '#8fdcff', cold: '#4a74f5', hot: '#ff5b3a' };
const SHOWER_CAT = { run: undefined, ok: undefined, cold: '#9db7e8', hot: '#ff7d5c' };
// 湯をかぶる猫。止めた温度で、湯と猫の色・顔が変わる
export function ShowerArt({ water }: { water: 'run' | 'ok' | 'cold' | 'hot' }) {
  return (
    <Svg box="0 0 200 120">
      <path d="M190 4 H112 Q100 4 100 14" fill="none" stroke={INK} strokeWidth="11" />
      <path d="M190 4 H112 Q100 4 100 14" fill="none" stroke="#dfe5ea" strokeWidth="5" />
      <path d="M72 24 Q76 12 100 12 Q124 12 128 24 Z" fill="#dfe5ea" {...line} />
      <path d="M78 30 L64 112 M90 30 L84 112 M110 30 L116 112 M122 30 L136 112" stroke={WATER[water]} strokeWidth="6" strokeLinecap="round" strokeDasharray="14 9" />
      <Put x={58} y={34} s={0.7}>
        <CatShape color={SHOWER_CAT[water]} face={water === 'cold' || water === 'hot' ? 'shock' : 'smile'} />
      </Put>
      {water !== 'cold' && water !== 'hot' && (
        <g fill="#fff" {...line} strokeWidth={2.5}>
          <circle cx="88" cy="50" r="8" />
          <circle cx="112" cy="50" r="8" />
          <circle cx="100" cy="45" r="10" />
        </g>
      )}
      {water === 'cold' && <path d="M36 50 l-8 8 8 8 -8 8 8 8 M164 50 l8 8 -8 8 8 8 -8 8" fill="none" {...line} strokeWidth={4} />}
      {water === 'hot' && (
        <>
          <Steam x={26} y={90} />
          <Steam x={152} y={90} />
        </>
      )}
      {water === 'ok' && (
        <g fill="#fff" {...line} strokeWidth={2.5}>
          <path d="M34 44 q3 14 16 16 q-13 2 -16 16 q-3 -14 -16 -16 q13 -2 16 -16 Z" />
          <path d="M166 58 q3 12 14 14 q-11 2 -14 14 q-3 -12 -14 -14 q11 -2 14 -14 Z" />
        </g>
      )}
    </Svg>
  );
}

// ---------- 画面共有中、通知が来た ----------

// 共有している資料。通知が見つけやすいよう、薄い色だけで描く
export function SlideArt() {
  return (
    <Svg box="0 0 160 160" slice>
      <rect x="-60" y="-60" width="280" height="280" fill="#f7f5ef" />
      <g stroke="#c4beb1" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M22 42 H92 M22 52 H70" strokeWidth="5" />
        <path d="M24 66 V132 H138" />
        <path d="M36 132 V112 H50 V132 M60 132 V100 H74 V132 M84 132 V86 H98 V132 M108 132 V72 H122 V132" fill="#e4dfd3" />
      </g>
    </Svg>
  );
}

const NOTICES = [
  { fill: '#1f9d57', d: 'M20 30 H44 M20 40 H36' },
  { fill: '#ff5b3a', d: 'M32 47 Q16 36 18 27 Q24 19 32 28 Q40 19 46 27 Q48 36 32 47 Z' },
  { fill: '#4a74f5', d: 'M32 22 V38 M32 47 V47.5' },
];
// 通知の吹き出し。大きさは元の的と同じ
export function NoticeArt({ kind }: { kind: number }) {
  const n = NOTICES[kind % NOTICES.length];
  return (
    <Svg box="0 0 64 64">
      <path d="M12 4 H52 Q60 4 60 12 V44 Q60 52 52 52 H28 L16 62 V52 H12 Q4 52 4 44 V12 Q4 4 12 4 Z" transform="translate(0 1)" fill={n.fill} {...line} />
      <path d={n.d} transform="translate(0 -4)" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

// 消しそこねて、会議の全員に見えている通知
export function LeakArt() {
  return (
    <Svg box="0 0 260 90">
      <rect x="8" y="10" width="248" height="78" rx="14" fill={INK} />
      <rect x="4" y="4" width="248" height="78" rx="14" fill="#fff" {...line} strokeWidth={4} />
      <circle cx="44" cy="43" r="24" fill="#ff5b3a" {...line} />
      <path d="M44 57 Q28 46 30 37 Q36 29 44 38 Q52 29 58 37 Q60 46 44 57 Z" transform="translate(0 -1)" fill="#fff" />
      <text x="80" y="54" fontSize="31" fontWeight="900" fill={INK}>
        今夜ひま？
      </text>
    </Svg>
  );
}

// ---------- 急な雨、傘がない ----------

export function DropArt() {
  return (
    <Svg box="0 0 24 32">
      <path d="M12 2 Q22 16 22 21 A10 9.5 0 0 1 2 21 Q2 16 12 2 Z" fill="#4a74f5" {...line} strokeWidth={2.5} />
      <path d="M7 21 Q8 26 12 26" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
    </Svg>
  );
}

// ぬれたら、色が沈んで足もとに水たまりができる
export function RainCatArt({ wet }: { wet: boolean }) {
  return (
    <Svg box="0 0 120 130">
      {wet && <ellipse cx="60" cy="122" rx="58" ry="10" fill="#8ec5ff" {...line} />}
      <CatShape color={wet ? '#9aa7c4' : undefined} face={wet ? 'shock' : 'smile'} />
      {wet && (
        <path
          d="M24 6 q8 11 0 17 q-8 -6 0 -17 Z M60 -6 q8 11 0 17 q-8 -6 0 -17 Z M96 6 q8 11 0 17 q-8 -6 0 -17 Z"
          fill="#4a74f5"
          {...line}
        />
      )}
    </Svg>
  );
}

// ---------- サプライズ、風船係 ----------

export function BalloonArt() {
  return (
    <Svg box="0 0 100 100">
      <path d="M50 88 Q42 94 50 100" fill="none" {...line} />
      <path d="M50 80 L42 91 H58 Z" fill="#ff5b3a" {...line} strokeWidth={2.5} />
      <ellipse cx="50" cy="43" rx="37" ry="41" fill="#ff5b3a" {...line} strokeWidth={2.5} />
      <path d="M28 40 Q28 22 42 16" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
    </Svg>
  );
}

export function PopArt() {
  return (
    <Svg box="0 0 100 100">
      <path d="M50 2 L60 28 L86 10 L76 38 L99 48 L76 60 L88 88 L60 74 L50 99 L40 74 L12 88 L24 60 L1 48 L24 38 L14 10 L40 28 Z" fill="#ffd23f" {...line} strokeWidth={2.5} />
      <path d="M36 44 Q46 34 50 46 Q58 36 64 48 Q56 62 48 58 Q36 60 36 44 Z" fill="#ff5b3a" {...line} strokeWidth={2} />
    </Svg>
  );
}

const FLAGS = ['#4a74f5', '#ffd23f', '#1f9d57', '#ff9cc2', '#ff5b3a', '#8ec5ff', '#ffd23f'];
export function BuntingArt() {
  return (
    <Svg box="0 0 280 44">
      {FLAGS.map((c, i) => {
        const x = 8 + i * 38;
        const y = 4 + 14 * Math.sin(((i + 0.5) / FLAGS.length) * Math.PI);
        return <path key={i} d={`M${x} ${y} h30 l-15 24 Z`} fill={c} {...line} strokeWidth={2.5} />;
      })}
      <path d="M-4 2 Q140 32 284 2" fill="none" {...line} />
    </Svg>
  );
}

// ---------- 出張みやげ、何人分？ ----------

const FACES = ['#ffb454', '#ff9cc2', '#8fd9a8', '#ffd23f', '#a9c8ff'];
// 同僚の顔。重なっても数えられるよう、輪郭を太くする
export function FaceMarkArt({ kind }: { kind: number }) {
  return (
    <svg className="sc-facemark" viewBox="0 0 40 40" aria-hidden focusable="false">
      <circle cx="20" cy="20" r="17" fill={FACES[kind % FACES.length]} {...line} />
      <path d="M4 17 Q6 3 20 3 Q34 3 36 17 Q28 9 20 12 Q12 9 4 17 Z" fill={INK} />
      <circle cx="14" cy="21" r="2.4" fill={INK} />
      <circle cx="26" cy="21" r="2.4" fill={INK} />
      <path d="M14 27 Q20 32 26 27" fill="none" {...line} strokeWidth={2.5} />
    </svg>
  );
}

function GiftShape({ x, y, w, color }: { x: number; y: number; w: number; color: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width={w} height="26" fill={color} {...line} />
      <rect x={w / 2 - 9} width="18" height="26" fill="#fff" {...line} strokeWidth={2} />
      <path d={`M${w / 2} 6 V20`} stroke="#c42f2f" strokeWidth="4" strokeLinecap="round" />
    </g>
  );
}
// 売店に積まれたみやげの箱
export function GiftsArt() {
  return (
    <Svg box="0 0 300 60">
      <GiftShape x={6} y={32} w={62} color="#ff5b3a" />
      <GiftShape x={76} y={32} w={62} color="#8fd9a8" />
      <GiftShape x={40} y={4} w={62} color="#ffd23f" />
      <GiftShape x={164} y={32} w={62} color="#ff9cc2" />
      <GiftShape x={234} y={32} w={62} color="#4a74f5" />
      <GiftShape x={198} y={4} w={62} color="#ffb454" />
    </Svg>
  );
}

// ---------- お絵かき、これ何色？ ----------

function CrayonShape({ color }: { color: string }) {
  return (
    <>
      <path d="M20 22 L25 5 Q30 1 35 5 L40 22 Z" fill={color} {...line} />
      <rect x="4" y="22" width="52" height="56" rx="5" fill={color} {...line} />
      <path d="M4 34 H56 M4 68 H56" {...line} strokeWidth={2.5} />
    </>
  );
}
export const CrayonArt = ({ color }: { color: string }) => (
  <Svg box="0 0 60 80">
    <CrayonShape color={color} />
  </Svg>
);

// 先生の赤ペン。花丸か、×
export function RedPenArt({ ok }: { ok: boolean }) {
  return (
    <Svg box="0 0 100 100">
      <g fill="none" stroke="#e04a3f" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
        {ok ? (
          <>
            <path d="M50 50 Q56 44 58 52 Q56 62 46 60 Q36 54 42 42 Q54 32 66 44 Q74 62 56 72 Q34 74 28 54 Q28 32 50 26" />
            <path d="M50 26 Q56 4 70 12 Q82 20 74 32 Q98 32 96 48 Q94 62 78 60 Q92 80 78 88 Q64 94 58 76 Q48 98 34 92 Q22 84 32 70 Q8 72 6 56 Q6 42 24 44 Q10 26 24 16 Q40 8 50 26 Z" strokeWidth="5" />
          </>
        ) : (
          <path d="M18 20 L82 82 M80 16 L20 84" strokeWidth="10" />
        )}
      </g>
    </Svg>
  );
}

// ---------- 家計簿、1円合わない ----------

// 締めの判。合えば「済」、合わなければ「？」の付せん
export function LedgerMarkArt({ ok }: { ok: boolean }) {
  return (
    <Svg box="0 0 100 100">
      {ok ? (
        <circle cx="50" cy="50" r="43" fill="#fffdf6" stroke="#c42f2f" strokeWidth="7" />
      ) : (
        <path d="M8 8 H92 V70 L70 92 H8 Z M92 70 H70 V92" fill="#ffd23f" {...line} strokeWidth={4} />
      )}
      <text x="50" y="70" textAnchor="middle" fontSize="54" fontWeight="900" fill={ok ? '#c42f2f' : INK}>
        {ok ? '済' : '？'}
      </text>
    </Svg>
  );
}

function ReceiptShape() {
  return (
    <>
      <path d="M8 4 H72 V104 l-8 -7 -8 7 -8 -7 -8 7 -8 -7 -8 7 -8 -7 -8 7 Z" fill="#fff" {...line} />
      <path d="M20 34 H40 M20 48 H40 M20 62 H40 M52 34 H60 M52 48 H60 M52 62 H60" stroke="#8b867b" strokeWidth="4" strokeLinecap="round" />
      <path d="M18 76 H62" {...line} />
      <text x="40" y="24" textAnchor="middle" fontSize="13" fontWeight="900" fill={INK}>
        レシート
      </text>
      <text x="40" y="93" textAnchor="middle" fontSize="15" fontWeight="900" fill="#c42f2f">
        ¥？？
      </text>
    </>
  );
}
export const ReceiptArt = () => (
  <Svg box="0 0 80 110">
    <ReceiptShape />
  </Svg>
);

// ---------- 夜食のレンジ、あと3秒 ----------

function MicrowaveShape({ state }: { state: 'run' | 'ok' | 'cold' | 'ding' }) {
  const open = state === 'ok' || state === 'cold';
  return (
    <>
      <rect x="10" y="20" width="180" height="96" rx="8" fill="#e6e9ec" {...line} strokeWidth={4} />
      <rect x="22" y="32" width="120" height="72" rx="4" fill={open ? '#fff4e0' : state === 'run' ? '#ffd98a' : '#5d5a63'} {...line} />
      {/* 肉まん。温まっていれば湯気、早すぎれば凍ったまま */}
      <ellipse cx="82" cy="94" rx="42" ry="6" fill="#fff" {...line} />
      <path d="M54 92 Q52 64 82 60 Q112 64 110 92 Z" fill={state === 'cold' ? '#cfe4ff' : '#fff'} {...line} />
      <path d="M82 60 q-6 8 -14 9 M82 60 v11 M82 60 q6 8 14 9" fill="none" {...line} strokeWidth={2.5} />
      {state === 'cold' && <path d="M64 82 h12 M70 76 v12 M90 82 h12 M96 76 v12" stroke="#4a74f5" strokeWidth="3.5" strokeLinecap="round" />}
      {state === 'ok' && <path d="M68 52 q-6 -7 0 -14 M82 52 q-6 -7 0 -14 M96 52 q-6 -7 0 -14" fill="none" {...line} />}
      {open && <path d="M22 32 L-8 22 V114 L22 104 Z" fill="#c9d0d6" {...line} />}
      <circle cx="166" cy="56" r="11" fill="#fff" {...line} />
      <path d="M166 56 V48" {...line} />
      <rect x="154" y="80" width="24" height="14" rx="3" fill={state === 'ding' ? '#ff5b3a' : '#c9d0d6'} {...line} />
      <path d="M30 116 V122 M170 116 V122" {...line} strokeWidth={7} />
    </>
  );
}
export function MicrowaveArt({ state }: { state: 'run' | 'ok' | 'cold' | 'ding' }) {
  return (
    <Svg box="-14 -8 228 134">
      <MicrowaveShape state={state} />
      {state === 'ding' && (
        <g transform="rotate(-6 100 30)">
          <path d="M100 -6 L116 6 L142 -2 L142 16 L172 20 L152 32 L166 50 L138 48 L128 64 L108 52 L88 66 L78 50 L46 54 L56 36 L28 26 L56 18 L56 0 L82 6 Z" fill="#ffd23f" {...line} />
          <text x="100" y="38" textAnchor="middle" fontSize="24" fontWeight="900" fill={INK}>
            チーン
          </text>
        </g>
      )}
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
  mash: (
    <>
      <path d="M44 6 H156 Q168 6 168 18 V182 Q168 194 156 194 H44 Q32 194 32 182 V18 Q32 6 44 6 Z" fill={INK} />
      <rect x="42" y="20" width="116" height="160" fill="#fff" />
      <path d="M42 20 H158 V44 H42 Z" fill="#9b7bf0" />
      <text x="100" y="38" textAnchor="middle" fontSize="15" fontWeight="900" fill="#fff">
        先着販売
      </text>
      <text x="100" y="80" textAnchor="middle" fontSize="33" fontWeight="900" fill={INK}>
        10:00
      </text>
      <rect x="56" y="96" width="88" height="34" rx="17" fill="#ff5b3a" {...line} />
      <text x="100" y="120" textAnchor="middle" fontSize="19" fontWeight="900" fill="#fff">
        更新
      </text>
      <path d="M46 96 l-12 -8 M44 112 h-14 M154 96 l12 -8 M156 112 h14" {...line} strokeWidth={4} />
      <path d="M104 200 V142 Q104 128 118 128 Q132 128 132 142 V156 Q158 158 158 180 V200 Z" fill={CAT_COLOR} {...line} strokeWidth={4} />
    </>
  ),
  stop: (
    <>
      <path d="M0 8 H200 M0 54 H200 M0 100 H200 M0 146 H200 M46 8 V188 M100 8 V188 M154 8 V188" stroke="#fff" strokeWidth="4" />
      <path d="M176 188 V30 Q176 14 158 14 H110 Q96 14 96 28" fill="none" stroke={INK} strokeWidth="15" />
      <path d="M176 188 V30 Q176 14 158 14 H110 Q96 14 96 28" fill="none" stroke="#dfe5ea" strokeWidth="8" />
      <path d="M58 46 Q62 28 94 28 Q126 28 130 46 Z" fill="#dfe5ea" {...line} strokeWidth={4} />
      <path d="M68 56 L48 176 M86 56 L78 176 M104 56 L110 176 M122 56 L142 176" stroke="#4a74f5" strokeWidth="6" strokeLinecap="round" strokeDasharray="16 10" />
      <Cat x={36} y={72} s={0.95} />
      <g fill="#fff" {...line}>
        <circle cx="78" cy="92" r="11" />
        <circle cx="110" cy="92" r="11" />
        <circle cx="94" cy="84" r="14" />
      </g>
      <circle cx="176" cy="122" r="17" fill="#fff" {...line} strokeWidth={4} />
      <path d="M176 122 L186 112" stroke="#c42f2f" strokeWidth="6" strokeLinecap="round" />
      <path d="M0 190 H200" {...line} />
    </>
  ),
  whack: (
    <>
      <rect x="22" y="40" width="156" height="104" rx="8" fill="#4b5058" {...line} strokeWidth={4} />
      <rect x="32" y="50" width="136" height="84" fill="#fff" {...line} />
      <path d="M44 122 V104 H58 V122 Z M66 122 V94 H80 V122 Z M88 122 V80 H102 V122 Z" fill="#8ec5ff" {...line} strokeWidth={2.5} />
      <path d="M44 64 H92 M44 74 H76" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      <path d="M4 164 L22 144 H178 L196 164 Z" fill="#c9d0d6" {...line} strokeWidth={4} />
      <path d="M0 176 H200" {...line} />
      <path d="M112 14 H186 Q196 14 196 24 V58 Q196 68 186 68 H140 L124 84 V68 H112 Q102 68 102 58 V24 Q102 14 112 14 Z" fill="#ff5b3a" {...line} strokeWidth={4} />
      <text x="149" y="47" textAnchor="middle" fontSize="17" fontWeight="900" fill="#fff">
        今夜ひま？
      </text>
    </>
  ),
  dodge: (
    <>
      <path d="M44 74 Q14 74 14 50 Q14 28 40 28 Q50 4 84 8 Q112 2 128 26 Q168 16 178 46 Q184 74 152 74 Z" fill="#8b95a5" {...line} strokeWidth={4} />
      <g fill="#4a74f5" {...line} strokeWidth={2.5}>
        <path d="M30 90 q9 14 0 21 q-9 -7 0 -21 Z M168 88 q9 14 0 21 q-9 -7 0 -21 Z M22 134 q9 14 0 21 q-9 -7 0 -21 Z M182 134 q9 14 0 21 q-9 -7 0 -21 Z M70 82 q8 12 0 19 q-8 -7 0 -19 Z M130 82 q8 12 0 19 q-8 -7 0 -19 Z" />
      </g>
      <Put x={44} y={86} s={0.92}>
        <CatShape face="shock" />
      </Put>
      <path d="M0 194 H200" {...line} />
      <path d="M12 184 h22 M160 184 h28" {...line} strokeWidth={4} />
    </>
  ),
  balloon: (
    <>
      <Put x={-4} y={0} s={0.74}>
        {FLAGS.map((c, i) => (
          <path key={i} d={`M${8 + i * 38} ${4 + 14 * Math.sin(((i + 0.5) / FLAGS.length) * Math.PI)} h30 l-15 24 Z`} fill={c} {...line} />
        ))}
      </Put>
      <path d="M132 142 Q124 160 100 156" fill="none" {...line} strokeWidth={4} />
      <path d="M134 128 L125 143 H143 Z" fill="#ff5b3a" {...line} />
      <ellipse cx="134" cy="84" rx="42" ry="47" fill="#ff5b3a" {...line} strokeWidth={4} />
      <path d="M108 82 Q108 58 124 50" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" />
      <Cat x={4} y={74} s={0.9} />
      <path d="M0 192 H200" {...line} />
    </>
  ),
  count: (
    <>
      <path d="M8 30 H192 V52 H8 Z" fill="#c42f2f" {...line} />
      <text x="100" y="48" textAnchor="middle" fontSize="18" fontWeight="900" fill="#fff">
        おみやげ
      </text>
      <path d="M16 52 V186 M184 52 V186" stroke={INK} strokeWidth="6" />
      <path d="M8 152 H192 V186 H8 Z" fill="#c9822f" {...line} />
      <g transform="translate(94 68)">
        <GiftShape x={14} y={0} w={56} color="#ffd23f" />
        <GiftShape x={6} y={28} w={72} color="#ff5b3a" />
        <GiftShape x={0} y={56} w={84} color="#8fd9a8" />
      </g>
      <Cat x={2} y={86} s={0.8} />
      <text x="58" y="88" fontSize="34" fontWeight="900" fill={INK}>
        ？
      </text>
    </>
  ),
  color: (
    <>
      <path d="M14 20 L158 8 L168 130 L24 142 Z" fill="#fff" {...line} strokeWidth={4} />
      <text x="92" y="98" textAnchor="middle" fontSize="60" fontWeight="900" fill="#2f6fe0" transform="rotate(-5 92 76)">
        あか
      </text>
      <Put x={14} y={122} s={0.9}>
        <CrayonShape color="#e04a3f" />
      </Put>
      <Put x={74} y={118} s={0.9}>
        <CrayonShape color="#2f6fe0" />
      </Put>
      <Put x={134} y={122} s={0.9}>
        <CrayonShape color="#e0b11f" />
      </Put>
    </>
  ),
  math: (
    <>
      <path d="M10 44 L112 34 L120 176 L18 186 Z" fill="#fff" {...line} strokeWidth={4} />
      <path d="M26 74 L104 66 M27 94 L105 86 M28 114 L106 106 M29 134 L107 126" stroke="#8ec5ff" strokeWidth="4" />
      <text x="66" y="62" textAnchor="middle" fontSize="20" fontWeight="900" fill={INK} transform="rotate(-5 66 56)">
        家計簿
      </text>
      <path d="M38 166 L106 158" stroke="#c42f2f" strokeWidth="5" strokeLinecap="round" />
      <Put x={122} y={6} s={0.86}>
        <ReceiptShape />
      </Put>
      <Cat x={96} y={92} s={0.82} />
      <path d="M100 176 L128 142 L137 149 L109 183 L98 187 Z" fill="#ffd23f" {...line} />
    </>
  ),
  odd: (
    <>
      <Cat x={44} y={6} s={0.94} />
      <path d="M100 100 Q58 78 12 92 V180 Q58 166 100 186 Q142 166 188 180 V92 Q142 78 100 100 Z" fill="#fff" {...line} strokeWidth={4} />
      <path d="M100 100 V186" {...line} />
      <g fill="#ffd23f" {...line} strokeWidth={2.5}>
        <circle cx="36" cy="112" r="10" />
        <circle cx="66" cy="112" r="10" />
        <circle cx="36" cy="142" r="10" />
        <circle cx="66" cy="142" r="10" />
        <circle cx="134" cy="112" r="10" />
        <circle cx="164" cy="112" r="10" />
        <circle cx="134" cy="142" r="10" />
      </g>
      <path d="M164 131 L174 150 H154 Z" fill="#ff9cc2" {...line} strokeWidth={2.5} />
      <circle cx="164" cy="143" r="18" fill="none" stroke="#c42f2f" strokeWidth="5" />
    </>
  ),
  timing: (
    <>
      <path d="M152 8 A26 26 0 1 0 184 44 A24 24 0 0 1 152 8 Z" fill="#ffd23f" {...line} />
      <Put x={4} y={62} s={0.92}>
        <MicrowaveShape state="run" />
      </Put>
      <path d="M0 176 H200 V200 H0 Z" fill="#c9822f" {...line} />
      <path d="M22 20 l6 13 13 6 -13 6 -6 13 -6 -13 -13 -6 13 -6 Z" fill="#fff" {...line} strokeWidth={2.5} />
      <Cat x={118} y={104} s={0.74} />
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
