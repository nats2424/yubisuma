import { useEffect, useMemo, useRef, useState } from 'react';
import type { MicroProps } from '../hooks';
import { CritterArt, DarumaArt, GrowArt, PressArt, TimeBar } from './art';
import { FAIL, quickScore, useHold, usePlay } from './hooks';
import {
  DARUMA_START,
  darumaCue,
  darumaProgress,
  darumaSpanAt,
  darumaSpans,
  growOk,
  growQuestion,
  growScale,
  pourLevel,
  pourOk,
  pourTarget,
  stepDaruma,
} from './logic';
import { LAB_TUNING, labSpeed } from './tuning';

// 長押しで Android・iOS のメニューが出ると操作が途切れるので止める
const noMenu = (e: { preventDefault: () => void }) => e.preventDefault();

// 線まで注げ：長押しで飲み物を注ぎ、線で離す。満タンを超えるとあふれて失敗
export function Pour({ seed, duration, onDone }: MicroProps) {
  const speed = labSpeed('pour', duration);
  const target = useMemo(() => pourTarget(seed), [seed]);
  const levelRef = useRef(0);
  const judge = (level: number) => ({
    score: pourOk(level, target) ? Math.round(1000 - Math.abs(level - target) * 20) : 0,
    success: pourOk(level, target),
  });
  const { elapsed, ended, finish } = usePlay(duration, onDone, () => judge(levelRef.current));
  const { held, holding, press } = useHold(elapsed, !ended, (ms) => {
    if (ms >= LAB_TUNING.pour.params.ignoreMs) finish(judge(pourLevel(ms, speed)));
  });
  const level = pourLevel(held, speed);
  levelRef.current = level;
  const over = level > 100;
  useEffect(() => {
    if (over) finish(FAIL);
  }, [over, finish]);
  const shown = Math.min(100, level);
  const pouring = holding && !ended;
  return (
    <div className="micro-stage lab-pour" onPointerDown={press} onContextMenu={noMenu}>
      <TimeBar elapsed={elapsed} duration={duration} />
      {pouring && <span className="lab-stream" />}
      <div className="lab-glass">
        <span className="lab-drink" style={{ height: `${shown}%` }}>
          <i className="lab-foam" />
        </span>
        <span className="lab-line" style={{ bottom: `${target}%` }}>
          <b>ココ</b>
        </span>
      </div>
      {over && <span className="lab-spill" />}
    </div>
  );
}

// 点線に合わせろ：長押しで絵が大きくなり、後ろの点線と重なったところで離す
export function Grow({ seed, duration, onDone }: MicroProps) {
  const speed = labSpeed('grow', duration);
  const q = useMemo(() => growQuestion(seed), [seed]);
  const scaleRef = useRef(0);
  const judge = (scale: number) => ({
    score: growOk(scale, q.target) ? Math.round(1000 - Math.abs(scale - q.target) * 2000) : 0,
    success: growOk(scale, q.target),
  });
  const { elapsed, ended, finish } = usePlay(duration, onDone, () => judge(scaleRef.current));
  const { held, press } = useHold(elapsed, !ended, (ms) => {
    if (ms >= LAB_TUNING.grow.params.ignoreMs) finish(judge(growScale(ms, speed)));
  });
  const scale = growScale(held, speed);
  scaleRef.current = scale;
  const over = scale >= LAB_TUNING.grow.params.endScale;
  useEffect(() => {
    if (over) finish(FAIL);
  }, [over, finish]);
  return (
    <div className={`micro-stage lab-grow${ended ? (growOk(scale, q.target) ? ' ok' : ' ng') : ''}`} onPointerDown={press} onContextMenu={noMenu}>
      <TimeBar elapsed={elapsed} duration={duration} />
      <GrowArt shape={q.shape} scale={scale} target={q.target} />
    </div>
  );
}

// 見られたら止まれ：長押しで進み、だるまが振り向いている間は離して待つ
export function Daruma({ seed, duration, onDone }: MicroProps) {
  const speed = labSpeed('daruma', duration);
  const spans = useMemo(() => darumaSpans(seed, duration, speed), [seed, duration, speed]);
  const [run, setRun] = useState(DARUMA_START);
  const { elapsed, ended, finish } = usePlay(duration, onDone, () => FAIL);
  const { holding, press } = useHold(elapsed, !ended, () => {});
  const progress = darumaProgress(run, speed);
  // 進み具合は押しているかどうかの履歴で決まるので、毎フレーム前回からの差分を足す
  useEffect(() => {
    if (!ended) setRun((r) => stepDaruma(r, holding, elapsed, spans));
  }, [elapsed, holding, ended, spans]);
  useEffect(() => {
    if (run.caught) finish(FAIL);
    else if (progress >= 1) finish({ score: quickScore(duration, run.at), success: true });
  }, [run, progress, duration, finish]);
  const phase = darumaSpanAt(spans, elapsed).phase;
  // 失敗したときは、次にどうすればよいかが分かるように理由を出す
  const call = run.caught ? '離すのがおそい！' : phase === 'watch' ? 'ころんだ！' : phase === 'warn' ? 'が……' : 'だるまさん…';
  const down = holding && !ended;
  const walking = down && phase !== 'watch';
  // 歩く道。左下から線まで。足あとの線と走る人を同じ式で置き、ずれないようにする
  const x = 14 + progress * 36;
  const y = 23 + progress * 19;
  return (
    <div className={`micro-stage lab-daruma ${phase}${run.caught ? ' caught' : ''}`} onPointerDown={press} onContextMenu={noMenu}>
      <TimeBar elapsed={elapsed} duration={duration} />
      <p className="lab-call">{call}</p>
      <span className="lab-daruma-art">
        <DarumaArt facing={phase === 'watch'} />
      </span>
      <span className="lab-goal" />
      <svg className="lab-road" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden focusable="false">
        <line x1="14" y1="77" x2="50" y2="58" />
        <line className="done" x1="14" y1="77" x2={x} y2={100 - y} />
      </svg>
      <span className={`lab-runner${walking ? ' walk' : ''}`} style={{ bottom: `${y}%`, left: `${x}%` }}>
        <CritterArt c={{ ears: 'cat', tail: 'left', arm: 'right', hat: false }} />
        {/* 下の案内は押している指で隠れるので、進む・止まるは走る人の横にも出す */}
        {!ended && run.moved > 0 && <b className="lab-step">{walking ? 'てくてく' : 'ピタッ'}</b>}
      </span>
      {/* 押せる場所は画面全体のまま。ボタンの形は「ここを押す」と伝えるための絵 */}
      {!ended && (
        <span className={`lab-hold${down ? ' down' : ''}${down && phase !== 'away' ? ' danger' : ''}${!down && phase === 'away' ? ' call' : ''}`}>
          <PressArt down={down} />
          {darumaCue(phase, down)}
        </span>
      )}
    </div>
  );
}
