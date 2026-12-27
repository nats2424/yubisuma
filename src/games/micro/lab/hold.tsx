import { useEffect, useMemo, useRef, useState } from 'react';
import { CRITTER_COLOR, CritterArt, DarumaArt, GrowArt, PressArt, TimeBar } from './art';
import { failBy, LATE, quickScore, useHold, usePlay, type LabProps } from './hooks';
import {
  DARUMA_START,
  darumaCue,
  darumaProgress,
  darumaSpanAt,
  darumaSpans,
  growOk,
  growQuestion,
  growScale,
  growWhy,
  pourLevel,
  pourOk,
  pourTarget,
  pourWhy,
  stepDaruma,
} from './logic';
import { BossArt, ExitArt, NoodleArt } from './story-art';
import { LAB_TUNING, labSpeed } from './tuning';

// 長押しで Android・iOS のメニューが出ると操作が途切れるので止める
const noMenu = (e: { preventDefault: () => void }) => e.preventDefault();

// 線まで注げ：長押しで飲み物を注ぎ、線で離す。満タンを超えるとあふれて失敗
export function Pour({ seed, duration, onDone, story }: LabProps) {
  const speed = labSpeed('pour', duration);
  const target = useMemo(() => pourTarget(seed), [seed]);
  const levelRef = useRef(0);
  const judge = (level: number) =>
    pourOk(level, target) ? { score: Math.round(1000 - Math.abs(level - target) * 20), success: true } : failBy(pourWhy(level, target));
  const { elapsed, ended, finish } = usePlay(duration, onDone, () => judge(levelRef.current));
  const { held, holding, press } = useHold(elapsed, !ended, (ms) => {
    if (ms >= LAB_TUNING.pour.params.ignoreMs) finish(judge(pourLevel(ms, speed)));
  });
  const level = pourLevel(held, speed);
  levelRef.current = level;
  const over = level > 100;
  useEffect(() => {
    if (over) finish(failBy('spill'));
  }, [over, finish]);
  const shown = Math.min(100, level);
  const pouring = holding && !ended;
  return (
    <div className="micro-stage lab-pour" onPointerDown={press} onContextMenu={noMenu}>
      <TimeBar elapsed={elapsed} duration={duration} />
      {pouring && <span className="lab-stream" />}
      <div className="lab-glass">
        {story && <NoodleArt />}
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
export function Grow({ seed, duration, onDone, story }: LabProps) {
  const speed = labSpeed('grow', duration);
  const q = useMemo(() => growQuestion(seed), [seed]);
  const scaleRef = useRef(0);
  const judge = (scale: number) =>
    growOk(scale, q.target) ? { score: Math.round(1000 - Math.abs(scale - q.target) * 2000), success: true } : failBy(growWhy(scale, q.target));
  const { elapsed, ended, finish } = usePlay(duration, onDone, () => judge(scaleRef.current));
  const { held, press } = useHold(elapsed, !ended, (ms) => {
    if (ms >= LAB_TUNING.grow.params.ignoreMs) finish(judge(growScale(ms, speed)));
  });
  const scale = growScale(held, speed);
  scaleRef.current = scale;
  const over = scale >= LAB_TUNING.grow.params.endScale;
  useEffect(() => {
    if (over) finish(failBy('over'));
  }, [over, finish]);
  return (
    <div className={`micro-stage lab-grow${ended ? (growOk(scale, q.target) ? ' ok' : ' ng') : ''}`} onPointerDown={press} onContextMenu={noMenu}>
      <TimeBar elapsed={elapsed} duration={duration} />
      {/* 証明写真の場面では、いつも主役の猫の顔を写す */}
      <GrowArt shape={story ? 'cat' : q.shape} scale={scale} target={q.target} fill={story ? CRITTER_COLOR : undefined} />
    </div>
  );
}

const DARUMA_CALLS = { away: 'だるまさん…', warn: 'が……', watch: 'ころんだ！', caught: '離すのがおそい！' };
const BOSS_CALLS = { away: 'カタカタ…', warn: 'ん？', watch: 'じーっ', caught: '見つかった！' };

// 見られたら止まれ：長押しで進み、だるまが振り向いている間は離して待つ
export function Daruma({ seed, duration, onDone, story }: LabProps) {
  const speed = labSpeed('daruma', duration);
  const spans = useMemo(() => darumaSpans(seed, duration, speed), [seed, duration, speed]);
  const [run, setRun] = useState(DARUMA_START);
  const { elapsed, ended, finish } = usePlay(duration, onDone, () => LATE);
  const { holding, press } = useHold(elapsed, !ended, () => {});
  const progress = darumaProgress(run, speed);
  // 進み具合は押しているかどうかの履歴で決まるので、毎フレーム前回からの差分を足す
  useEffect(() => {
    if (!ended) setRun((r) => stepDaruma(r, holding, elapsed, spans));
  }, [elapsed, holding, ended, spans]);
  useEffect(() => {
    if (run.caught) finish(failBy('seen'));
    else if (progress >= 1) finish({ score: quickScore(duration, run.at), success: true });
  }, [run, progress, duration, finish]);
  const phase = darumaSpanAt(spans, elapsed).phase;
  // 失敗したときは、次にどうすればよいかが分かるように理由を出す
  const calls = story ? BOSS_CALLS : DARUMA_CALLS;
  const call = calls[run.caught ? 'caught' : phase];
  const down = holding && !ended;
  const walking = down && phase !== 'watch';
  // 歩く道。左下から線まで。足あとの線と走る人を同じ式で置き、ずれないようにする
  // 場面版では、上司の前を横切って右の出口まで歩く
  const goal = story ? { x: 80, y: 27 } : { x: 50, y: 42 };
  const x = 14 + progress * (goal.x - 14);
  const y = 23 + progress * (goal.y - 23);
  return (
    <div className={`micro-stage lab-daruma ${phase}${run.caught ? ' caught' : ''}`} onPointerDown={press} onContextMenu={noMenu}>
      <TimeBar elapsed={elapsed} duration={duration} />
      <p className="lab-call">{call}</p>
      <span className="lab-daruma-art">
        {story ? <BossArt facing={phase === 'watch'} /> : <DarumaArt facing={phase === 'watch'} />}
      </span>
      <span className="lab-goal">{story && <ExitArt />}</span>
      <svg className="lab-road" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden focusable="false">
        <line x1="14" y1="77" x2={goal.x} y2={100 - goal.y} />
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
