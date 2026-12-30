import { useId } from 'react';

// トップの 3 コマ漫画（ポチッ・シュッ・ワイワイ）。「作る → 送る → 遊ぶ」を、文を読まなくても絵で分かるようにする。
// 絵は飾りなので読み上げず、流れは下の説明（ol）で伝える。
// GameIcon と同じく「紙に印刷されたもの」という見立てで、色は両テーマ共通の固定値にしている
const INK = '#1c1a17';
const ln = { stroke: INK, strokeWidth: 2.5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

// コマの形（斜めの仕切り）。切り抜きと枠線の両方で使う
const PANELS = [
  { d: 'M2 2H122L108 148H2Z', fill: '#ffd23f', noX: 15 },
  { d: 'M132 2H242L228 148H118Z', fill: '#ff9cc2', noX: 146 },
  { d: 'M252 2H358V148H238Z', fill: '#2bb3a3', noX: 266 },
];

export default function HomeComic() {
  // 同じ画面に別の SVG が増えても定義の id がぶつからないように。url(#…) で使えない記号は除く
  const uid = `comic${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const art = [
    // 1. スマホのボタンを押す
    <g key="tap">
      <g {...ln}>
        <rect x="29" y="40" width="58" height="122" rx="9" fill="#fff" />
        <path d="M52 48H64" fill="none" />
        <path d="M38 62H78M38 70H64" fill="none" opacity="0.35" />
        <rect x="35" y="84" width="46" height="21" rx="10.5" fill="#ff5b3a" />
        <path d="M52 94.5H64M58 88.5V100.5" fill="none" />
        <path d="M66 100C62 92 71 88 75 95L82 108C91 104 101 108 104 118L112 150H80L68 128C62 120 70 115 75 120L77 122Z" fill="#fff" />
        <path d="M88 88L95 82M91 97L100 95M80 81L83 73" fill="none" />
      </g>
      <text x="64" y="30" className="comic-sfx" transform="rotate(-7 64 30)">
        ポチッ
      </text>
    </g>,
    // 2. URL を送る
    <g key="send">
      <g {...ln}>
        <path d="M122 60H138M119 76H132M118 92H130" fill="none" />
        <path d="M150 50H214Q222 50 222 58V94Q222 102 214 102H176L160 118V102H150Q142 102 142 94V58Q142 50 150 50Z" fill="#fff" />
        <path d="M200 120L228 106L218 136L211 126Z" fill="#ffd23f" />
        <path d="M211 126L228 106" fill="none" />
        <path d="M152 88H212" fill="none" stroke="#4a74f5" />
      </g>
      <text x="182" y="82" className="comic-url">
        URL
      </text>
      <text x="186" y="32" className="comic-sfx" transform="rotate(-7 186 32)">
        シュッ
      </text>
    </g>,
    // 3. みんなで笑う
    <g key="play">
      <g {...ln}>
        <path
          d="M302 36L312 56L334 44L332 68L358 74L338 90L352 112L326 112L302 134L280 112L254 112L266 90L246 74L272 68L270 44L292 56Z"
          fill="#ffd23f"
        />
        <path d="M256 152C256 128 292 128 292 152Z" fill="#4a74f5" />
        <circle cx="274" cy="118" r="13" fill="#fff" />
        <path d="M314 152C314 128 350 128 350 152Z" fill="#9b7bf0" />
        <circle cx="332" cy="118" r="13" fill="#fff" />
        <path d="M282 154C282 118 324 118 324 154Z" fill="#ff5b3a" />
        <circle cx="303" cy="99" r="15" fill="#fff" />
        <path
          d="M269 116V118M279 116V118M270 123Q274 127 278 123M327 116V118M337 116V118M328 123Q332 127 336 123M297 96V98.5M309 96V98.5"
          fill="none"
        />
        <path d="M297 103H309Q308 110 303 110Q298 110 297 103Z" fill={INK} />
      </g>
      <text x="317" y="32" className="comic-sfx" transform="rotate(-6 317 32)">
        ワイワイ
      </text>
    </g>,
  ];

  return (
    <section className="home-comic" aria-label="遊び方">
      <svg viewBox="0 0 360 150" aria-hidden focusable="false">
        <defs>
          <pattern id={`${uid}-dot`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <circle cx="2" cy="2" r="1.3" fill={INK} opacity="0.13" />
          </pattern>
          {PANELS.map((p, i) => (
            <clipPath key={i} id={`${uid}-p${i}`}>
              <path d={p.d} />
            </clipPath>
          ))}
        </defs>
        {PANELS.map((p, i) => (
          <g key={i}>
            <g clipPath={`url(#${uid}-p${i})`}>
              <path d={p.d} fill={p.fill} />
              <path d={p.d} fill={`url(#${uid}-dot)`} />
              {art[i]}
            </g>
            <path d={p.d} fill="none" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
            <circle cx={p.noX} cy="16" r="10" fill={INK} />
            <text x={p.noX} y="20.5" className="comic-no">
              {i + 1}
            </text>
          </g>
        ))}
      </svg>
      <ol>
        <li>部屋を作る</li>
        <li>URL を送る</li>
        <li>みんなで遊ぶ</li>
      </ol>
    </section>
  );
}
