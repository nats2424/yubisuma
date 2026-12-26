import type { QuizQuestion } from './questions';

// 条件を伝えるための図。紙に描いた絵とみなし、色は両テーマ共通にする（GameIcon と同じ考え方）
const INK = '#1c1a17';
const FONT = "'Noto Sans JP', 'Hiragino Sans', system-ui, sans-serif";

// 水入り 3 個・空 3 個。並びが条件そのものなので、文ではなく絵で見せる
function Cups() {
  return (
    <svg viewBox="0 0 300 84" role="img" aria-label="左から順に、水・水・水・空・空・空の6個のコップ">
      {[true, true, true, false, false, false].map((full, i) => {
        const x = 8 + i * 49;
        return (
          <g key={x}>
            {full && <path d={`M${x + 3} 32 H${x + 37} L${x + 32} 74 H${x + 8} Z`} fill="#6fc0ff" />}
            <path
              d={`M${x} 10 L${x + 7} 75 H${x + 33} L${x + 40} 10`}
              fill="none"
              stroke={INK}
              strokeWidth="3.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </g>
        );
      })}
    </svg>
  );
}

const CARDS = [
  { label: '犬', fill: '#fff', ink: INK },
  { label: '猫', fill: '#fff', ink: INK },
  { label: '赤', fill: '#d92c1e', ink: '#fff' },
  { label: '青', fill: '#2f5fe0', ink: '#fff' },
];

function Cards() {
  return (
    <svg viewBox="0 0 300 92" role="img" aria-label="4枚のカードが「犬」「猫」「赤」「青」の面を見せている">
      {CARDS.map(({ label, fill, ink }, i) => (
        <g key={label}>
          <rect x={6 + i * 75} y="4" width="62" height="84" rx="9" fill={fill} stroke={INK} strokeWidth="3" />
          <text x={37 + i * 75} y="57" fontSize="30" fontWeight="700" fontFamily={FONT} textAnchor="middle" fill={ink}>
            {label}
          </text>
        </g>
      ))}
    </svg>
  );
}

export default function Figure({ name }: { name: NonNullable<QuizQuestion['figure']> }) {
  return <div className="quiz-figure">{name === 'cups' ? <Cups /> : <Cards />}</div>;
}
