import { useMemo, useState } from 'react';
import { gradeTiming, randInt, rng, type TimingGrade } from './core';
import { usePlay, type MicroProps } from './hooks';
import { CrayonArt, FaceMarkArt, GiftsArt, LedgerMarkArt, MicrowaveArt, ReceiptArt, RedPenArt } from './scene-art';
import { judgeColor, judgeCount, judgeMath, judgeOdd, judgeTiming, LATE } from './scene-logic';
import { TUNING } from './tuning';

// 難易度の値は調整値（tuning.ts）から、成否とスコアは scene-logic.ts から読む。ここは見た目と操作だけ
const COUNT = TUNING.micro.count.params;
const ODD = TUNING.micro.odd.params;
const TIMING = TUNING.micro.timing.params;

function TimeBar({ elapsed, duration }: { elapsed: number; duration: number }) {
  return (
    <div className="micro-timebar">
      <span style={{ width: `${Math.max(0, 100 - (elapsed / duration) * 100)}%` }} />
    </div>
  );
}

const shuffleWith = <T,>(r: () => number, arr: T[]) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// 出張みやげ、何人分？（かぞえろ）：一瞬表示される同僚の顔の数を答える
export function Count({ seed, duration, onDone }: MicroProps) {
  const q = useMemo(() => {
    const r = rng(seed);
    const n = randInt(r, COUNT.min, COUNT.max);
    // 顔の種類。1 問の中では同じ顔だけを出す（見分ける手間を足さないため）
    const face = randInt(r, 0, 4);
    const dots = Array.from({ length: n }, () => ({ x: 6 + r() * 82, y: 12 + r() * 70 }));
    const options = shuffleWith(r, [n, n + (r() < 0.5 ? 1 : -1), n + (r() < 0.5 ? 2 : -2)]);
    return { n, face, dots, options };
  }, [seed]);
  const showMs = Math.min(COUNT.showMaxMs, duration * COUNT.showRatio);
  const { elapsed, ended, finish } = usePlay(duration, onDone, () => LATE);
  return (
    <div className="micro-stage sc-shop">
      <TimeBar elapsed={elapsed} duration={duration} />
      {elapsed < showMs ? (
        q.dots.map((d, i) => (
          <span key={i} className="count-dot" style={{ left: `${d.x}%`, top: `${d.y}%` }}>
            <FaceMarkArt kind={q.face} />
          </span>
        ))
      ) : (
        <div className="micro-choices">
          <p className="sc-ask">
            <FaceMarkArt kind={q.face} />
            {ended ? `${q.n}人でした` : 'は何人いた？'}
          </p>
          <div className="row">
            {q.options.map((v) => (
              <button key={v} className="choice" onPointerDown={() => finish(judgeCount(v, q.n, duration, elapsed))}>
                {v}
              </button>
            ))}
          </div>
          <span className="sc-gifts">
            <GiftsArt />
          </span>
        </div>
      )}
    </div>
  );
}

const COLORS = [
  { name: 'あか', css: '#e04a3f' },
  { name: 'あお', css: '#2f6fe0' },
  { name: 'みどり', css: '#2f9e5b' },
  { name: 'きいろ', css: '#e0b11f' },
];

// お絵かき、これ何色？（文字の色は？）：ストループ課題。正解数を競う
export function ColorWord({ seed, duration, onDone }: MicroProps) {
  const questions = useMemo(() => {
    const r = rng(seed);
    return Array.from({ length: 30 }, () => {
      const word = randInt(r, 0, 3);
      let ink = randInt(r, 0, 3);
      if (ink === word) ink = (ink + 1 + randInt(r, 0, 2)) % 4;
      return { word, ink };
    });
  }, [seed]);
  const [idx, setIdx] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [miss, setMiss] = useState(0);
  const { elapsed, ended } = usePlay(duration, onDone, () => judgeColor(correct, miss));
  const q = questions[idx % questions.length];
  const pick = (i: number) => {
    if (ended) return;
    if (i === q.ink) setCorrect((c) => c + 1);
    else setMiss((m) => m + 1);
    setIdx((n) => n + 1);
  };
  return (
    <div className="micro-stage center-col sc-draw">
      <TimeBar elapsed={elapsed} duration={duration} />
      <p className="color-word" style={{ color: COLORS[q.ink].css }}>
        {COLORS[q.word].name}
      </p>
      <div className="color-buttons">
        {COLORS.map((c, i) => (
          <button key={c.name} onPointerDown={() => pick(i)} aria-label={c.name}>
            <CrayonArt color={c.css} />
          </button>
        ))}
      </div>
      <p className="muted">
        正解 {correct}　ミス {miss}
      </p>
      {ended && (
        <span className="sc-redpen">
          <RedPenArt ok={judgeColor(correct, miss).success} />
        </span>
      )}
    </div>
  );
}

// 家計簿、1円合わない（計算）：3択の暗算を時間内にできるだけ多く
export function MathQuiz({ seed, duration, onDone }: MicroProps) {
  const questions = useMemo(() => {
    const r = rng(seed);
    return Array.from({ length: 30 }, () => {
      const op = randInt(r, 0, 2);
      const a = op === 1 ? randInt(r, 2, 9) : randInt(r, 11, 59);
      const b = op === 1 ? randInt(r, 2, 9) : randInt(r, 3, 39);
      const ans = op === 0 ? a + b : op === 1 ? a * b : a - b;
      const text = `${a} ${['+', '×', '−'][op]} ${b}`;
      const options = shuffleWith(r, [ans, ans + (op === 1 ? a : 10) * (r() < 0.5 ? 1 : -1), ans + (r() < 0.5 ? 1 : -1) * randInt(r, 1, 3)]);
      return { text, ans, options };
    });
  }, [seed]);
  const [idx, setIdx] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [miss, setMiss] = useState(0);
  const { elapsed, ended } = usePlay(duration, onDone, () => judgeMath(correct, miss));
  const q = questions[idx % questions.length];
  const pick = (v: number) => {
    if (ended) return;
    if (v === q.ans) setCorrect((c) => c + 1);
    else setMiss((m) => m + 1);
    setIdx((n) => n + 1);
  };
  return (
    <div className="micro-stage center-col sc-ledger">
      <TimeBar elapsed={elapsed} duration={duration} />
      <span className="sc-receipt">
        <ReceiptArt />
      </span>
      <p className="micro-big small">{q.text}</p>
      <div className="row">
        {q.options.map((v, i) => (
          <button key={`${idx}-${i}`} className="choice wide" onPointerDown={() => pick(v)}>
            {v}
          </button>
        ))}
      </div>
      <p className="muted">
        正解 {correct}　ミス {miss}
      </p>
      {ended && (
        <span className="sc-ledgermark">
          <LedgerMarkArt ok={judgeMath(correct, miss).success} />
        </span>
      )}
    </div>
  );
}

const ODD_PAIRS: [string, string][] = [
  ['😀', '😃'],
  ['🍺', '🍻'],
  ['🌕', '🌝'],
  ['🐶', '🐕'],
  ['🍎', '🍅'],
  ['⏰', '⏱️'],
  ['🌲', '🌳'],
  ['🚗', '🚙'],
];

// 待合室の雑誌、まちがい探し（仲間はずれ）：1つだけ違う絵文字を探す
export function Odd({ seed, duration, onDone }: MicroProps) {
  const q = useMemo(() => {
    const r = rng(seed);
    const [base, odd] = ODD_PAIRS[randInt(r, 0, ODD_PAIRS.length - 1)];
    const size = ODD.gridSize;
    return { base, odd, size, oddAt: randInt(r, 0, size - 1) };
  }, [seed]);
  const { elapsed, ended, finish } = usePlay(duration, onDone, () => LATE);
  return (
    <div className="micro-stage center-col sc-magazine">
      <TimeBar elapsed={elapsed} duration={duration} />
      <div className="odd-grid">
        {Array.from({ length: q.size }, (_, i) => (
          <button key={i} onPointerDown={() => finish(judgeOdd(i === q.oddAt, duration, elapsed))} className={ended && i === q.oddAt ? 'found' : ''}>
            {i === q.oddAt ? q.odd : q.base}
          </button>
        ))}
      </div>
    </div>
  );
}

// 成否は場面の結末が伝えるので、数字だけでは分からない「どれだけ近かったか」だけを出す
const GRADE_LABEL: Partial<Record<TimingGrade, string>> = { perfect: 'ぴったり！', close: 'おしい！' };

// 夜食のレンジ、あと3秒（3秒ぴったり）：途中から時間が見えなくなる。
// 数字・誤差の出し方は検証動画（Issue #46・#71）に映っている画面なので変えない。レンジの絵は下の空いた所に置く
export function Timing({ duration, onDone }: MicroProps) {
  const TARGET = TIMING.targetMs;
  const [tapped, setTapped] = useState<number | null>(null);
  const { elapsed, ended, finish } = usePlay(duration, onDone, () => LATE);
  const tap = () => {
    if (ended) return;
    setTapped(elapsed);
    finish(judgeTiming(elapsed));
  };
  const label = tapped === null ? undefined : GRADE_LABEL[gradeTiming(tapped - TARGET)];
  const result = !ended ? null : tapped === null ? LATE : judgeTiming(tapped);
  const oven = result === null ? 'run' : result.success ? 'ok' : result.why === 'under' ? 'cold' : 'ding';
  return (
    <div className={`micro-stage center-col timing sc-night ${oven}`} onPointerDown={tap}>
      <p className="micro-big mono">{tapped !== null || elapsed < TIMING.visibleMs ? ((tapped ?? elapsed) / 1000).toFixed(2) : '?.??'}</p>
      <div className="sc-tally">
        {tapped !== null && <p>{tapped > TARGET ? '+' : '−'}{(Math.abs(tapped - TARGET) / 1000).toFixed(2)}秒</p>}
        {label && <p className="micro-big small">{label}</p>}
        {!ended && <p className="muted">画面のどこでもタップ</p>}
      </div>
      <span className="sc-oven">
        <MicrowaveArt state={oven} />
      </span>
    </div>
  );
}
