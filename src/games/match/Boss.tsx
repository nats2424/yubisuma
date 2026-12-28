import type { ReactNode } from 'react';

// 一致ゲームのボス。角とネクタイの「鬼上司」。
// 目と口を付けてよいのは、design/README.md の「キャラ化は禁止」の例外（docs/strategy/match-game/00-brief.md §1）。
// 子ども向けのマスコットに寄らないよう、半目・太い眉・金歯のふてぶてしい顔にしている。
// 色は両テーマ共通の固定値。ダークの暗い面でも輪郭が消えないよう、ステッカーの白フチを敷く
export type BossMood =
  | 'ask' // お題を出す（ニヤリ）
  | 'watch' // 待っている・カードを見ている
  | 'hurt' // 小さいダメージ
  | 'ouch' // 大きいダメージ
  | 'laugh' // 0 ダメージで大笑い
  | 'down' // 倒された
  | 'flee'; // 逃げる

const INK = '#1c1a17';
const SKIN = '#ff5b3a';
const PAPER = '#fff';
const HORN = '#ffd23f';
const ln = { stroke: INK, strokeWidth: 5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

const BODY = 'M28 150 C20 104 28 56 62 45 Q100 33 138 45 C172 56 180 104 172 150 Q169 168 150 168 H50 Q31 168 28 150 Z';
const HORN_L = 'M52 52 Q32 38 38 10 Q56 20 82 40 Z';
const HORN_R = 'M148 52 Q168 38 162 10 Q144 20 118 40 Z';
// 弱ると右の角が欠ける
const HORN_R_BROKEN = 'M148 52 Q161 43 163 30 L152 33 L149 23 Q136 28 118 40 Z';

// 半目。白目・黒目を描いた上に、肌の色のまぶたをかぶせる
function Eye({ cx, dx, dy, lid }: { cx: number; dx: number; dy: number; lid: number }) {
  const y = 88 - lid;
  const half = 20 * Math.sqrt(1 - ((88 - y) / 17) ** 2);
  return (
    <>
      <ellipse {...ln} cx={cx} cy="88" rx="20" ry="17" fill={PAPER} />
      <circle cx={cx + dx} cy={88 + dy} r="7" fill={INK} />
      <path {...ln} d={`M${cx - half} ${y} A20 17 0 0 1 ${cx + half} ${y} Z`} fill={SKIN} />
    </>
  );
}

const TOOTH = { ...ln, strokeWidth: 3 } as const;

const FACES: Record<BossMood, ReactNode> = {
  ask: (
    <>
      <Eye cx={70} dx={7} dy={3} lid={3} />
      <Eye cx={130} dx={7} dy={2} lid={8} />
      <path {...ln} strokeWidth="9" d="M46 68 L90 74 M112 66 Q130 50 152 58" fill="none" />
      <path {...ln} d="M66 122 Q108 136 142 108 Q138 142 104 142 Q78 142 66 122 Z" fill={INK} />
      <path {...TOOTH} d="M112 129 L127 121 L124 134 Z" fill={HORN} />
      <path {...ln} d="M139 102 Q148 105 149 113" fill="none" />
    </>
  ),
  watch: (
    <>
      <Eye cx={70} dx={1} dy={9} lid={1} />
      <Eye cx={130} dx={-1} dy={9} lid={1} />
      <path {...ln} strokeWidth="9" d="M46 66 L90 70 M110 70 L154 66" fill="none" />
      <path {...ln} d="M76 130 Q100 116 126 130" fill="none" />
      <path {...TOOTH} d="M86 124 L90 113 L97 121 Z" fill={HORN} />
    </>
  ),
  hurt: (
    <>
      <path {...ln} strokeWidth="6" d="M54 78 L82 89 L54 100" fill="none" />
      <Eye cx={130} dx={0} dy={0} lid={-2} />
      <path {...ln} strokeWidth="9" d="M46 62 L88 74 M112 70 L152 56" fill="none" />
      <path {...ln} d="M70 118 H130 V138 H70 Z" fill={PAPER} />
      <path {...TOOTH} d="M70 128 H130 M85 118 V138 M100 118 V138 M115 118 V138" fill="none" />
    </>
  ),
  ouch: (
    <>
      <path {...ln} strokeWidth="7" d="M50 72 L84 87 L50 102 M150 72 L116 87 L150 102" fill="none" />
      <path {...ln} strokeWidth="9" d="M44 60 L82 66 M156 60 L118 66" fill="none" />
      <path {...ln} d="M66 144 Q62 108 100 108 Q138 108 134 144 Q100 154 66 144 Z" fill={INK} />
      <path d="M78 143 Q82 128 100 128 Q118 128 122 143 Q100 149 78 143 Z" fill="#ff9cc2" />
      <path {...TOOTH} d="M84 111 L90 122 L97 109 Z" fill={HORN} />
      <path {...TOOTH} d="M22 96 q-9 13 0 17 q9 -4 0 -17 Z M181 84 q-9 13 0 17 q9 -4 0 -17 Z" fill="#8fd0ff" />
    </>
  ),
  laugh: (
    <>
      <path {...ln} strokeWidth="7" d="M50 94 Q68 70 88 94 M112 94 Q132 70 150 94" fill="none" />
      <path {...ln} strokeWidth="9" d="M46 68 Q66 54 88 64 M112 64 Q134 54 154 68" fill="none" />
      <path {...ln} d="M54 106 H146 Q144 152 100 152 Q56 152 54 106 Z" fill={INK} />
      <path d="M72 140 Q84 126 102 130 Q122 126 130 139 Q116 149.5 100 149.5 Q84 149.5 72 140 Z" fill="#ff9cc2" />
      <path {...TOOTH} d="M62 107 H138 V116 H62 Z" fill={PAPER} />
      <path {...TOOTH} d="M84 107 H100 V116 H84 Z" fill={HORN} />
      <path {...TOOTH} d="M40 92 q-9 13 0 17 q9 -4 0 -17 Z M162 92 q-9 13 0 17 q9 -4 0 -17 Z" fill="#8fd0ff" />
    </>
  ),
  down: (
    <>
      <path {...ln} strokeWidth="7" d="M56 74 L84 100 M84 74 L56 100 M116 74 L144 100 M144 74 L116 100" fill="none" />
      <path {...ln} d="M68 124 Q84 112 100 124 T132 124" fill="none" />
      <path {...ln} d="M100 124 Q98 146 110 146 Q122 146 118 120" fill="#ff9cc2" />
    </>
  ),
  flee: (
    <>
      <Eye cx={70} dx={-10} dy={0} lid={2} />
      <Eye cx={130} dx={-10} dy={0} lid={2} />
      <path {...ln} strokeWidth="9" d="M46 58 Q66 52 88 64 M112 64 Q134 52 154 58" fill="none" />
      <path {...ln} d="M66 118 Q100 134 134 114 Q132 134 112 137 Q80 138 66 118 Z" fill={INK} />
      <path {...ln} d="M82 130 Q80 154 93 154 Q105 154 103 132" fill="#ff9cc2" />
    </>
  ),
};

const Plaster = ({ x, y, r }: { x: number; y: number; r: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${r})`}>
    <rect {...ln} strokeWidth="3" x="-18" y="-7" width="36" height="14" rx="6" fill="#ffecc9" />
    <path d="M-6 -6 V6 M6 -6 V6" stroke={INK} strokeWidth="2" />
  </g>
);

// hp は残りの割合（0〜1）。減るほど、ばんそうこう・汗・欠けた角・曲がったネクタイで弱って見える
export default function Boss({ mood, hp = 1, className = '' }: { mood: BossMood; hp?: number; className?: string }) {
  const worn = hp <= 0.75;
  const weak = hp <= 0.4 || mood === 'down';
  const hornR = weak ? HORN_R_BROKEN : HORN_R;
  const tilt = mood === 'down' ? 'rotate(-13 100 168)' : mood === 'flee' ? 'rotate(9 100 168)' : undefined;
  return (
    <svg className={`match-boss ${mood} ${className}`} viewBox="-8 -4 216 190" aria-hidden focusable="false">
      {mood === 'flee' && (
        <g {...ln} fill={PAPER}>
          <path d="M8 176 q-14 -2 -10 -14 q4 -10 16 -6 q8 -10 17 -1 q10 2 6 13 q-3 9 -29 8 Z" />
          <path d="M-2 126 H16 M-4 108 H12" stroke="#fff" strokeWidth="9" />
          <path d="M-2 126 H16 M-4 108 H12" />
        </g>
      )}
      <g transform={tilt}>
        <g transform="translate(6 6)" fill={INK} stroke={INK} strokeWidth="12" strokeLinejoin="round">
          <path d={BODY} />
          <path d={HORN_L} />
          <path d={hornR} />
        </g>
        <g fill={PAPER} stroke={PAPER} strokeWidth="14" strokeLinejoin="round">
          <path d={BODY} />
          <path d={HORN_L} />
          <path d={hornR} />
        </g>
        <path {...ln} d={HORN_L} fill={HORN} />
        <path {...ln} d={hornR} fill={HORN} />
        <path {...ln} d={BODY} fill={SKIN} />
        <g transform={weak ? 'rotate(24 100 146)' : undefined}>
          <path {...ln} strokeWidth="4" d="M91 146 H109 L106 156 L112 172 L100 182 L88 172 L94 156 Z" fill="#4a74f5" />
        </g>
        {FACES[mood]}
        {worn && <Plaster x={148} y={124} r={-32} />}
        {weak && <Plaster x={62} y={54} r={24} />}
        {weak && mood !== 'laugh' && mood !== 'ouch' && (
          <path {...TOOTH} d="M36 74 q-9 14 0 18 q9 -4 0 -18 Z M46 108 q-7 11 0 14 q7 -3 0 -14 Z" fill="#8fd0ff" />
        )}
        {mood === 'flee' && (
          // 定時なのでカバンを持って帰る
          <g {...ln} strokeWidth="4">
            <path d="M160 138 V131 Q160 127 164 127 H178 Q182 127 182 131 V138" fill="none" />
            <rect x="146" y="138" width="50" height="33" rx="5" fill="#9b7bf0" />
            <path d="M146 152 H196 M171 148 V157" fill="none" />
          </g>
        )}
      </g>
      {mood === 'down' && (
        <g {...ln}>
          <path d="M176 178 V104" strokeWidth="12" stroke={PAPER} />
          <path d="M176 178 V104" />
          <path d="M176 106 Q188 98 204 106 V136 Q190 128 176 136 Z" fill={PAPER} strokeWidth="4" />
        </g>
      )}
    </svg>
  );
}
