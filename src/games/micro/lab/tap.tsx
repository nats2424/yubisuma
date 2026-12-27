import { useEffect, useMemo, useState } from 'react';
import { BurstArt, CritterArt, TimeBar, UfoArt } from './art';
import { FAIL, failBy, LATE, quickScore, usePlay, type LabProps } from './hooks';
import {
  BIGGER_NEED,
  biggerAnswer,
  biggerQuestions,
  isNextInOrder,
  judgeRing,
  memoryLitAt,
  memorySequence,
  memoryShowMs,
  orderTiles,
  RING_NEED,
  ringApproach,
  ringBeats,
  ringHits,
  shadowQuestion,
  SHOOT_AMMO,
  SHOOT_FLIGHT_MS,
  shotHits,
  targetX,
} from './logic';
import { MosquitoArt, SprayArt } from './story-art';
import { labSpeed } from './tuning';

const fail = () => LATE;

// 小さい順：押した数字が線でつながっていく
export function Order({ seed, duration, onDone }: LabProps) {
  const speed = labSpeed('order', duration);
  const tiles = useMemo(() => orderTiles(seed, speed), [seed, speed]);
  const [done, setDone] = useState<number[]>([]);
  const [wrong, setWrong] = useState<number | null>(null);
  const { elapsed, ended, finish } = usePlay(duration, onDone, fail);
  const tap = (n: number) => {
    if (ended || done.includes(n)) return;
    if (!isNextInOrder(tiles, done, n)) {
      setWrong(n);
      finish(FAIL);
      return;
    }
    const next = [...done, n];
    setDone(next);
    if (next.length === tiles.length) finish({ score: quickScore(duration, elapsed), success: true });
  };
  const points = done
    .map((n) => tiles.find((t) => t.n === n))
    .map((t) => (t ? `${t.x},${t.y}` : ''))
    .join(' ');
  return (
    <div className="micro-stage lab-order">
      <TimeBar elapsed={elapsed} duration={duration} />
      <svg className="lab-order-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden focusable="false">
        <polyline points={points} vectorEffect="non-scaling-stroke" />
      </svg>
      {tiles.map((t) => (
        <button
          key={t.n}
          className={`lab-tile s${t.size}${done.includes(t.n) ? ' done' : ''}${wrong === t.n ? ' wrong' : ''}`}
          style={{ left: `${t.x}%`, top: `${t.y}%` }}
          onPointerDown={() => tap(t.n)}
        >
          {t.n}
        </button>
      ))}
    </div>
  );
}

// 色だけに頼らず、形でも場所を覚えられるようにする
const PANEL_MARKS = ['●', '▲', '■', '★'];

// 光った順：画面いっぱいの 4 枚が順に光る。同じ順にタップする
export function Memory({ seed, duration, onDone }: LabProps) {
  const speed = labSpeed('memory', duration);
  const seq = useMemo(() => memorySequence(seed), [seed]);
  const [taps, setTaps] = useState<{ panel: number; at: number }[]>([]);
  const { elapsed, ended, finish } = usePlay(duration, onDone, fail);
  const showing = elapsed < memoryShowMs(speed);
  const last = taps[taps.length - 1];
  const lit = showing ? memoryLitAt(seq, elapsed, speed) : last && (ended || elapsed - last.at < 180) ? last.panel : null;
  const tap = (panel: number) => {
    if (ended || showing) return;
    const ok = seq[taps.length] === panel;
    setTaps([...taps, { panel, at: elapsed }]);
    if (!ok) finish(FAIL);
    else if (taps.length + 1 === seq.length) finish({ score: quickScore(duration, elapsed), success: true });
  };
  return (
    <div className={`micro-stage lab-memory${showing ? ' showing' : ''}`}>
      <TimeBar elapsed={elapsed} duration={duration} />
      {PANEL_MARKS.map((mark, i) => (
        <button key={mark} className={`lab-panel p${i}${lit === i ? ' lit' : ''}`} onPointerDown={() => tap(i)} aria-label={`${i + 1}番のパネル`}>
          {mark}
        </button>
      ))}
      <p className="lab-badge">{showing ? 'おぼえて…' : `同じ順に！ ${Math.min(taps.length, seq.length)}/${seq.length}`}</p>
    </div>
  );
}

// 重なったら押せ：縮む輪が丸に重なる瞬間にタップ（場所はどこでもよい）
export function Ring({ seed, duration, onDone }: LabProps) {
  const speed = labSpeed('ring', duration);
  const beats = useMemo(() => ringBeats(seed, speed), [seed, speed]);
  const [taps, setTaps] = useState<number[]>([]);
  const { elapsed, ended, finish } = usePlay(duration, onDone, fail);
  const marks = judgeRing(beats, taps, elapsed);
  const hits = ringHits(marks);
  const settled = marks.every((m) => m !== null);
  // 最後の拍まで見せてから判定する（3 つ成功した時点で切ると、リズムの途中で終わって気持ちが悪いため）
  useEffect(() => {
    if (settled) finish({ score: hits * 100, success: hits >= RING_NEED });
  }, [settled, hits, finish]);
  const approach = ringApproach(speed);
  return (
    <div className="micro-stage lab-ring" onPointerDown={() => !ended && setTaps((t) => [...t, elapsed])}>
      <TimeBar elapsed={elapsed} duration={duration} />
      <span className="micro-corner">
        {hits}/{RING_NEED}
      </span>
      {beats.map((b, i) => {
        const p = (b.at - elapsed) / approach;
        if (p > 1) return null;
        const mark = marks[i];
        return (
          <span key={i} className={`lab-dot${mark ? ` ${mark}` : ''}`} style={{ left: `${b.x}%`, top: `${b.y}%` }}>
            {mark === 'hit' ? '○' : mark === 'miss' ? '×' : ''}
            {mark === null && <i style={{ transform: `scale(${1 + Math.max(0, p) * 2.2})` }} />}
          </span>
        );
      })}
    </div>
  );
}

// どっちの数：画面を左右に割り、数の大小で選ぶ（字の大きさはわざと逆にする）
export function Bigger({ seed, duration, onDone }: LabProps) {
  const speed = labSpeed('bigger', duration);
  const questions = useMemo(() => biggerQuestions(seed, speed), [seed, speed]);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const { elapsed, ended, finish } = usePlay(duration, onDone, fail);
  const q = questions[Math.min(idx, questions.length - 1)];
  const tap = (side: number) => {
    if (ended) return;
    if (side !== biggerAnswer(q)) {
      setPicked(side);
      finish(FAIL);
    } else if (idx + 1 >= BIGGER_NEED) {
      setPicked(side);
      finish({ score: quickScore(duration, elapsed), success: true });
    } else setIdx(idx + 1);
  };
  return (
    <div className={`micro-stage lab-bigger turn${idx % 2}`}>
      <TimeBar elapsed={elapsed} duration={duration} />
      {q.nums.map((n, side) => (
        <button key={`${idx}-${side}`} className={`lab-half h${side}${picked === side ? ' picked' : ''}`} onPointerDown={() => tap(side)}>
          <span className={q.bigFont === side ? 'huge' : 'tiny'}>{n}</span>
        </button>
      ))}
      <p key={idx} className={`lab-ask ${q.ask}`}>
        {q.ask === 'big' ? '大きいほう' : '小さいほう'}
      </p>
      <span className="lab-count">
        {idx + 1}/{BIGGER_NEED}
      </span>
    </div>
  );
}

// 影はどれ：耳・しっぽ・手・帽子のどれかが違う影が混ざる
export function Shadow({ seed, duration, onDone }: LabProps) {
  const speed = labSpeed('shadow', duration);
  const q = useMemo(() => shadowQuestion(seed, speed), [seed, speed]);
  const [picked, setPicked] = useState<number | null>(null);
  const { elapsed, ended, finish } = usePlay(duration, onDone, fail);
  const tap = (i: number) => {
    if (ended) return;
    setPicked(i);
    finish(i === q.answer ? { score: quickScore(duration, elapsed), success: true } : FAIL);
  };
  return (
    <div className="micro-stage lab-shadow">
      <TimeBar elapsed={elapsed} duration={duration} />
      <span className="lab-model">
        <CritterArt c={q.base} />
      </span>
      <div className="lab-shadows">
        {q.options.map((o, i) => (
          <button
            key={i}
            className={ended ? (i === q.answer ? 'answer' : i === picked ? 'wrong' : 'rest') : ''}
            onPointerDown={() => tap(i)}
            aria-label={`影 ${i + 1}`}
          >
            {/* 終わったら正解の影に色を付け、なぜ正解だったかを見せる */}
            <CritterArt c={o} silhouette={!(ended && i === q.answer)} />
          </button>
        ))}
      </div>
    </div>
  );
}

// 撃ち落とせ：弾が届くまでの間に的が動くので、少し先をねらって撃つ
export function Shoot({ seed, duration, onDone, story }: LabProps) {
  const speed = labSpeed('shoot', duration);
  const [shots, setShots] = useState<number[]>([]);
  const { elapsed, ended, finish } = usePlay(duration, onDone, fail);
  const hitShot = shots.find((s) => elapsed >= s + SHOOT_FLIGHT_MS && shotHits(seed, s, speed));
  const allLanded = shots.length >= SHOOT_AMMO && shots.every((s) => elapsed >= s + SHOOT_FLIGHT_MS);
  useEffect(() => {
    if (hitShot !== undefined) finish({ score: quickScore(duration, hitShot), success: true });
    else if (allLanded) finish(failBy('wrong'));
  }, [hitShot, allLanded, duration, finish]);
  const shoot = () => {
    if (!ended && shots.length < SHOOT_AMMO) setShots([...shots, elapsed]);
  };
  // 当たったら、当たった瞬間の位置で止めて爆発させる
  const x = targetX(seed, hitShot === undefined ? elapsed : hitShot + SHOOT_FLIGHT_MS, speed);
  return (
    <div className="micro-stage lab-shoot" onPointerDown={shoot}>
      <TimeBar elapsed={elapsed} duration={duration} />
      <span className={`lab-ufo${hitShot !== undefined ? ' hit' : ''}`} style={{ left: `${x}%` }}>
        {hitShot !== undefined ? <BurstArt /> : story ? <MosquitoArt /> : <UfoArt />}
      </span>
      {shots.map((s, i) => {
        const p = (elapsed - s) / SHOOT_FLIGHT_MS;
        // 外れた弾は画面の上へ抜ける
        return p > 1.4 || s === hitShot ? null : <span key={i} className="lab-bullet" style={{ top: `${86 - p * 62}%` }} />;
      })}
      <span className="lab-cannon">{story && <SprayArt />}</span>
      <span className="lab-ammo" aria-label={`残り${SHOOT_AMMO - shots.length}発`}>
        {Array.from({ length: SHOOT_AMMO }, (_, i) => (
          <i key={i} className={i < SHOOT_AMMO - shots.length ? '' : 'used'} />
        ))}
      </span>
    </div>
  );
}
