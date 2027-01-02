import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { useHold, usePlay, type MicroProps } from './hooks';
import { BossArt, ExitArt, FaceArt, NoodleArt, PancakeArt, PancakePlateArt, PanArt, PressArt, SparkleArt, StationArt, WalkingCatArt } from './scene-art';
import {
  bakedGrade,
  bakedRatio,
  DARUMA_START,
  darumaCue,
  darumaProgress,
  darumaSpanAt,
  darumaSpans,
  failBy,
  FLIP_SIDES,
  flipAirMs,
  flipCookMs,
  GROW_END,
  growScale,
  growTarget,
  judgeGrow,
  judgePour,
  LATE,
  pourLevel,
  pourTarget,
  quickScore,
  stepDaruma,
  WIPE_BRUSH,
  WIPE_COLS,
  WIPE_ROWS,
  wipedCells,
  wipeNeed,
} from './scene-logic';
import { TUNING } from './tuning';

// 場面つきのミニゲーム（Issue #67）の遊ぶ面。場面の一言と結末は SceneFrame.tsx が出す。
// 失敗には理由（why）を付けて返し、画で起きたことに合う結末を選べるようにする

export function TimeBar({ elapsed, duration }: { elapsed: number; duration: number }) {
  return (
    <div className="micro-timebar">
      <span style={{ width: `${Math.max(0, 100 - (elapsed / duration) * 100)}%` }} />
    </div>
  );
}

export function Sparkles() {
  return (
    <>
      {[0, 1, 2].map((i) => (
        <span key={i} className={`sc-sparkle k${i}`}>
          <SparkleArt />
        </span>
      ))}
    </>
  );
}

// 長押しで Android・iOS のメニューが出ると操作が途切れるので止める
export const noMenu = (e: { preventDefault: () => void }) => e.preventDefault();

const CALLS = { away: 'カタカタ…', warn: 'ん？', watch: 'じーっ', caught: '見つかった！' };
// 歩く道の始まりと終わり（%。y は下から）。上司の前を横切って右の出口まで歩く
const ROAD = { x0: 14, y0: 23, x1: 80, y1: 27 };

// 定時、そっと帰る：長押しで進み、上司が振り向いている間は離して待つ
export function Daruma({ seed, duration, speed, onDone }: MicroProps) {
  const spans = useMemo(() => darumaSpans(seed, speed), [seed, speed]);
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
  const down = holding && !ended;
  const walking = down && phase !== 'watch';
  // 足あとの線と歩く猫を同じ式で置き、ずれないようにする
  const x = ROAD.x0 + progress * (ROAD.x1 - ROAD.x0);
  const y = ROAD.y0 + progress * (ROAD.y1 - ROAD.y0);
  return (
    <div className={`micro-stage sc-office ${phase}${run.caught ? ' caught' : ''}`} onPointerDown={press} onContextMenu={noMenu}>
      <TimeBar elapsed={elapsed} duration={duration} />
      <p className="sc-call">{CALLS[run.caught ? 'caught' : phase]}</p>
      <span className="sc-boss">
        <BossArt facing={phase === 'watch'} />
      </span>
      <span className="sc-exit">
        <ExitArt />
      </span>
      <svg className="sc-road" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden focusable="false">
        <line x1={ROAD.x0} y1={100 - ROAD.y0} x2={ROAD.x1} y2={100 - ROAD.y1} />
        <line className="done" x1={ROAD.x0} y1={100 - ROAD.y0} x2={x} y2={100 - y} />
      </svg>
      <span className={`sc-walker${walking ? ' walk' : ''}`} style={{ bottom: `${y}%`, left: `${x}%` }}>
        <WalkingCatArt />
        {/* 下の案内は押している指で隠れるので、進む・止まるは猫の横にも出す */}
        {!ended && run.moved > 0 && <b className="sc-step">{walking ? 'てくてく' : 'ピタッ'}</b>}
      </span>
      {/* 押せる場所は画面全体のまま。ボタンの形は「ここを押す」と伝えるための絵 */}
      {!ended && (
        <span className={`sc-hold${down ? ' down' : ''}${down && phase !== 'away' ? ' danger' : ''}${!down && phase === 'away' ? ' call' : ''}`}>
          <PressArt down={down} />
          {darumaCue(phase, down)}
        </span>
      )}
    </div>
  );
}

// お昼は、カップ麺：長押しでお湯を注ぎ、線で離す。満タンを超えるとあふれて失敗
export function Pour({ seed, duration, speed, onDone }: MicroProps) {
  const target = useMemo(() => pourTarget(seed), [seed]);
  const levelRef = useRef(0);
  const { elapsed, ended, finish } = usePlay(duration, onDone, () => judgePour(levelRef.current, target));
  const { held, holding, press } = useHold(elapsed, !ended, (ms) => {
    if (ms >= TUNING.micro.pour.params.ignoreMs) finish(judgePour(pourLevel(ms, speed), target));
  });
  const level = pourLevel(held, speed);
  levelRef.current = level;
  const over = level > 100;
  useEffect(() => {
    if (over) finish(failBy('spill'));
  }, [over, finish]);
  return (
    <div className="micro-stage sc-pour" onPointerDown={press} onContextMenu={noMenu}>
      <TimeBar elapsed={elapsed} duration={duration} />
      {holding && !ended && <span className="sc-stream" />}
      <div className="sc-cup">
        <NoodleArt />
        <span className="sc-soup" style={{ height: `${Math.min(100, level)}%` }}>
          <i />
        </span>
        <span className="sc-mark" style={{ bottom: `${target}%` }}>
          <b>ココ</b>
        </span>
      </div>
      {over && <span className="sc-spill" />}
    </div>
  );
}

// 料理待ち、3分：きつね色になったところでタップ。早いと生、遅いとこげる
export function Flip({ seed, duration, speed, onDone }: MicroProps) {
  const cook = useMemo(() => flipCookMs(seed), [seed]);
  const air = flipAirMs(speed);
  const [flips, setFlips] = useState<number[]>([]);
  const { elapsed, ended, finish } = usePlay(duration, onDone, () => LATE);
  const last = flips[flips.length - 1];
  const flying = last !== undefined && elapsed < last + air;
  const served = flips.length >= FLIP_SIDES;
  const side = Math.min(flips.length, FLIP_SIDES - 1);
  const baked = served || flying ? 0 : bakedRatio(elapsed - (last === undefined ? 0 : last + air), cook[side], speed);
  const black = baked >= 1;
  useEffect(() => {
    if (black) finish(failBy('burnt'));
  }, [black, finish]);
  const tap = () => {
    if (ended || flying || served) return;
    const grade = bakedGrade(baked);
    if (grade !== 'good') {
      finish(failBy(grade));
      return;
    }
    setFlips([...flips, elapsed]);
    if (flips.length + 1 === FLIP_SIDES) finish({ score: quickScore(duration, elapsed), success: true });
  };
  const p = flying ? (elapsed - last) / air : 0;
  const burnt = ended && !served && bakedGrade(baked) === 'burnt';
  return (
    <div className={`micro-stage sc-kitchen${served ? ' served' : ''}${burnt ? ' burnt' : ''}`} onPointerDown={tap} onContextMenu={noMenu}>
      <TimeBar elapsed={elapsed} duration={duration} />
      <span className="micro-corner">
        {flips.length}/{FLIP_SIDES}面
      </span>
      {served ? (
        <>
          <span className="sc-plate">
            <PancakePlateArt />
          </span>
          <Sparkles />
        </>
      ) : (
        <>
          {/* パンケーキはフライパンの箱の中に置き、位置と大きさをフライパンに合わせる。
              面の高さ基準で置くと、フライパンが最大幅で止まる PC 表示でずれるため */}
          <span className="sc-pan">
            <PanArt />
            {/* 宙に浮いている間は、高く上がりながら 1 回転する */}
            <span className="sc-pancake" style={{ transform: `translate(-50%, ${-50 - Math.sin(p * Math.PI) * 170}%) rotate(${p * 360}deg)` }}>
              <PancakeArt baked={baked} bubbles={!flying && bakedGrade(baked) === 'good'} />
            </span>
          </span>
        </>
      )}
    </div>
  );
}

// 証明写真、一発勝負：長押しで顔が大きくなり、点線と重なったところで離す
export function Grow({ seed, duration, speed, onDone }: MicroProps) {
  const target = useMemo(() => growTarget(seed), [seed]);
  const scaleRef = useRef(0);
  const { elapsed, ended, finish } = usePlay(duration, onDone, () => judgeGrow(scaleRef.current, target));
  const { held, press } = useHold(elapsed, !ended, (ms) => {
    if (ms >= TUNING.micro.grow.params.ignoreMs) finish(judgeGrow(growScale(ms, speed), target));
  });
  const scale = growScale(held, speed);
  scaleRef.current = scale;
  const over = scale >= GROW_END;
  useEffect(() => {
    if (over) finish(failBy('over'));
  }, [over, finish]);
  return (
    <div className={`micro-stage sc-photo${ended ? (judgeGrow(scale, target).success ? ' ok' : ' ng') : ''}`} onPointerDown={press} onContextMenu={noMenu}>
      <TimeBar elapsed={elapsed} duration={duration} />
      <FaceArt scale={scale} target={target} />
    </div>
  );
}

// 電車、いまどこ？：窓のくもりをこすって駅名を出す。見た目は canvas で滑らかに消し、割合の判定はマス目で数える
// （canvas の画素を毎回読むと、遅い端末でこする動きが引っかかるため）
export function Wipe({ duration, speed, onDone }: MicroProps) {
  const need = wipeNeed(speed);
  const canvas = useRef<HTMLCanvasElement>(null);
  // こすっている指。2 本目の指は無視する（指と指の間を一気に拭いたことになってしまうため）
  const last = useRef<{ id: number; x: number; y: number } | null>(null);
  const cells = useRef(new Set<number>());
  const [ratio, setRatio] = useState(0);
  const { elapsed, ended, finish } = usePlay(duration, onDone, () => LATE);

  useEffect(() => {
    const c = canvas.current;
    const g = c?.getContext('2d');
    if (!c || !g) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = c.clientWidth * dpr;
    c.height = c.clientHeight * dpr;
    g.scale(dpr, dpr);
    g.fillStyle = '#9fb4c4';
    g.fillRect(0, 0, c.clientWidth, c.clientHeight);
    // 水滴の模様（くもったガラスに見せる）
    g.fillStyle = '#c3d3de';
    for (let y = 12; y < c.clientHeight; y += 26) {
      for (let x = (y / 26) % 2 < 1 ? 10 : 24; x < c.clientWidth; x += 28) {
        g.beginPath();
        g.arc(x, y, 4, 0, Math.PI * 2);
        g.fill();
      }
    }
  }, []);

  const rub = (e: PointerEvent<HTMLCanvasElement>, start: boolean) => {
    const c = canvas.current;
    const g = c?.getContext('2d');
    const prev = last.current;
    if (!c || !g || ended || (prev ? prev.id !== e.pointerId : !start)) return;
    const rect = c.getBoundingClientRect();
    const to = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    const from = prev ?? to;
    last.current = { id: e.pointerId, ...to };
    g.globalCompositeOperation = 'destination-out';
    g.lineCap = 'round';
    g.lineWidth = c.clientWidth * WIPE_BRUSH * 2;
    g.beginPath();
    g.moveTo(from.x, from.y);
    // 同じ点への線は何も描かれない環境があるので、わずかにずらす
    g.lineTo(to.x + 0.01, to.y);
    g.stroke();
    for (const i of wipedCells(from, to, c.clientWidth, c.clientHeight)) cells.current.add(i);
    const r = cells.current.size / (WIPE_COLS * WIPE_ROWS);
    setRatio(r);
    if (r >= need) finish({ score: quickScore(duration, elapsed), success: true });
  };
  const lift = (e: PointerEvent<HTMLCanvasElement>) => {
    if (last.current?.id === e.pointerId) last.current = null;
  };
  return (
    <div className={`micro-stage sc-window${ratio >= need ? ' cleared' : ''}`} onContextMenu={noMenu}>
      <TimeBar elapsed={elapsed} duration={duration} />
      <StationArt />
      <canvas
        ref={canvas}
        onPointerDown={(e) => rub(e, true)}
        onPointerMove={(e) => rub(e, false)}
        onPointerUp={lift}
        onPointerCancel={lift}
        onPointerLeave={lift}
      />
      <span className="sc-percent">{Math.min(100, Math.round((ratio / need) * 100))}%</span>
    </div>
  );
}
