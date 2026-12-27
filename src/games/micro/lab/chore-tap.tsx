import { useEffect, useMemo, useState } from 'react';
import { CritterArt, TimeBar } from './art';
import { CoinArt, DishArt, DoorMark, GhostArt, PancakeArt, PancakePlateArt, PanArt } from './chore-art';
import {
  bakedGrade,
  bakedRatio,
  changeQuestion,
  elevatorOk,
  elevatorSettleMs,
  elevatorVisitors,
  FLIP_SIDES,
  flipAirMs,
  flipCookMs,
  paidSum,
  plateX,
  STACK_BASE_X,
  stackFallMs,
  stackNeed,
  stackOk,
} from './chore-logic';
import { Sparkles } from './chore-swipe';
import { failBy, LATE, quickScore, usePlay, type LabProps } from './hooks';
import { labSpeed } from './tuning';

const fail = () => LATE;

// 重ねろ：左右に動く皿をタップで落とし、下の皿に重ねる。ずれると崩れる
export function Stack({ seed, duration, onDone }: LabProps) {
  const speed = labSpeed('stack', duration);
  const need = stackNeed(speed);
  const fall = stackFallMs(speed);
  const [drops, setDrops] = useState<{ x: number; at: number }[]>([]);
  const { elapsed, ended, finish } = usePlay(duration, onDone, fail);
  const last = drops[drops.length - 1];
  const from = last ? last.at + fall : 0;
  const below = (i: number) => (i === 0 ? STACK_BASE_X : drops[i - 1].x);
  const broken = drops.length > 0 && !stackOk(last.x, below(drops.length - 1));
  const landed = last !== undefined && elapsed >= last.at + fall;
  const full = drops.length >= need;
  // 皿が落ちきるのを見せてから判定を出す
  useEffect(() => {
    if (!landed) return;
    if (broken) finish(failBy('broken'));
    else if (full) finish({ score: quickScore(duration, elapsed), success: true });
    // elapsed は毎フレーム変わる。finish は 1 回しか効かないので、落ちきった最初の時点の値が使われる
  }, [landed, broken, full, duration, finish]);
  const drop = () => {
    if (ended || broken || full || elapsed < from) return;
    setDrops([...drops, { x: plateX(seed, drops.length, elapsed - from, speed), at: elapsed }]);
  };
  const row = (i: number) => 11 + i * 7;
  return (
    <div className={`micro-stage chore lab-stack${broken && landed ? ' broken' : ''}`} onPointerDown={drop}>
      <TimeBar elapsed={elapsed} duration={duration} />
      <span className="micro-corner">
        {drops.length - (broken ? 1 : 0)}/{need}
      </span>
      <span className="lab-table" />
      <span className="lab-dish" style={{ left: `${STACK_BASE_X}%`, bottom: `${row(0)}%` }}>
        <DishArt index={0} />
      </span>
      {drops.map((d, i) => (
        <span
          key={i}
          className={`lab-dish fall${broken && landed && i >= drops.length - 2 ? ' crash' : ''}`}
          style={{ left: `${d.x}%`, bottom: `${row(i + 1)}%`, animationDuration: broken && landed ? undefined : `${fall}ms`, zIndex: i + 1 }}
        >
          <DishArt index={i + 1} />
        </span>
      ))}
      {!full && !broken && elapsed >= from && (
        <span className="lab-dish moving" style={{ left: `${plateX(seed, drops.length, elapsed - from, speed)}%` }}>
          <DishArt index={drops.length + 1} />
        </span>
      )}
      {broken && landed && <b className="lab-crash">ガシャーン！</b>}
      {full && landed && !broken && <Sparkles />}
    </div>
  );
}

// 開？閉？：扉の向こうから来るのが友だちなら開け、おばけなら閉める
export function Elevator({ seed, duration, onDone }: LabProps) {
  const speed = labSpeed('elevator', duration);
  const visitors = useMemo(() => elevatorVisitors(seed, speed), [seed, speed]);
  const settle = elevatorSettleMs(speed);
  const [pushed, setPushed] = useState<{ button: 'open' | 'close'; at: number }[]>([]);
  const { elapsed, ended, finish } = usePlay(duration, onDone, fail);
  const last = pushed[pushed.length - 1];
  const moving = last !== undefined && (ended || elapsed < last.at + settle);
  // 扉が動いている間は、いま押した相手をそのまま見せる
  const index = moving ? pushed.length - 1 : Math.min(pushed.length, visitors.length - 1);
  const v = visitors[index];
  const door = moving ? last.button : 'half';
  const bad = moving && !elevatorOk(v, last.button);
  const since = elapsed - (last && !moving ? last.at + settle : 0);
  const push = (button: 'open' | 'close') => {
    if (ended || moving) return;
    setPushed([...pushed, { button, at: elapsed }]);
    if (!elevatorOk(v, button)) finish(failBy(button === 'open' ? 'ghost' : 'shut'));
    else if (pushed.length + 1 === visitors.length) finish({ score: quickScore(duration, elapsed), success: true });
  };
  const buttons = v.openLeft ? (['open', 'close'] as const) : (['close', 'open'] as const);
  return (
    <div className={`micro-stage chore lab-elevator ${v.who} ${door}${bad ? ' bad' : ''}`}>
      <span className="lab-hall">
        {/* こちらへ近づいてくるほど大きくなる */}
        <span key={index} className="lab-visitor" style={{ transform: `translateX(-50%) scale(${moving && last.button === 'open' ? 1.35 : 0.72 + Math.min(0.28, since / 2600)})` }}>
          {v.who === 'ghost' ? <GhostArt /> : <CritterArt c={{ ears: (['cat', 'rabbit', 'bear'] as const)[index % 3], tail: 'left', arm: 'left', hat: index % 2 === 1 }} />}
        </span>
        <span className="lab-shutter l" />
        <span className="lab-shutter r" />
      </span>
      <TimeBar elapsed={elapsed} duration={duration} />
      <span className="lab-floor">
        {Math.min(pushed.length, visitors.length) - (bad ? 1 : 0)}/{visitors.length}
      </span>
      <div className="lab-buttons">
        {buttons.map((b) => (
          <button key={b} className={`${b}${moving && last.button === b ? ' on' : ''}`} onPointerDown={() => push(b)}>
            <DoorMark open={b === 'open'} />
            <b>{b === 'open' ? '開' : '閉'}</b>
          </button>
        ))}
      </div>
    </div>
  );
}

// お釣りは？：硬貨をタップして皿に移し、ぴったりの金額にする。超えたら失敗
export function Change({ seed, duration, onDone, story }: LabProps) {
  const speed = labSpeed('change', duration);
  const q = useMemo(() => changeQuestion(seed, speed), [seed, speed]);
  const [paid, setPaid] = useState<number[]>([]);
  const { elapsed, ended, finish } = usePlay(duration, onDone, fail);
  const sum = paidSum(q, paid);
  const tap = (i: number) => {
    if (ended || paid.includes(i)) return;
    const next = [...paid, i];
    const total = paidSum(q, next);
    setPaid(next);
    if (total > q.target) finish(failBy('over'));
    else if (total === q.target) finish({ score: quickScore(duration, elapsed), success: true });
  };
  return (
    <div className={`micro-stage chore lab-change${sum === q.target ? ' exact' : sum > q.target ? ' over' : ''}`}>
      <TimeBar elapsed={elapsed} duration={duration} />
      <p className="lab-register">
        <span>{story ? 'お会計' : 'お釣り'}</span>
        <b>{q.target}円</b>
      </p>
      <span className="lab-tray">
        <b>{sum}円</b>
      </span>
      {q.coins.map((yen, i) => {
        const order = paid.indexOf(i);
        const pos = order >= 0 ? { left: `${21 + order * 10.5}%`, top: '43%' } : { left: `${22 + (i % 3) * 28}%`, top: `${67 + Math.floor(i / 3) * 20}%` };
        return (
          <button key={i} className={`lab-coin y${yen}${order >= 0 ? ' paid' : ''}`} style={pos} onPointerDown={() => tap(i)} aria-label={`${yen}円`}>
            <CoinArt yen={yen} />
          </button>
        );
      })}
    </div>
  );
}

// ひっくり返せ：きつね色になったところでタップ。早いと生、遅いとこげる
export function Flip({ seed, duration, onDone }: LabProps) {
  const speed = labSpeed('flip', duration);
  const cook = useMemo(() => flipCookMs(seed), [seed]);
  const air = flipAirMs(speed);
  const [flips, setFlips] = useState<number[]>([]);
  const [bad, setBad] = useState<'raw' | 'burnt' | null>(null);
  const { elapsed, ended, finish } = usePlay(duration, onDone, fail);
  const last = flips[flips.length - 1];
  const flying = last !== undefined && elapsed < last + air;
  const side = Math.min(flips.length, FLIP_SIDES - 1);
  const served = flips.length >= FLIP_SIDES;
  const baked = served || flying ? 0 : bakedRatio(elapsed - (last === undefined ? 0 : last + air), cook[side], speed);
  const black = baked >= 1;
  useEffect(() => {
    if (!black) return;
    setBad('burnt');
    finish(failBy('burnt'));
  }, [black, finish]);
  const tap = () => {
    if (ended || flying || served) return;
    const grade = bakedGrade(baked);
    if (grade !== 'good') {
      setBad(grade);
      finish(failBy(grade));
      return;
    }
    setFlips([...flips, elapsed]);
    if (flips.length + 1 === FLIP_SIDES) finish({ score: quickScore(duration, elapsed), success: true });
  };
  const p = flying ? (elapsed - last) / air : 0;
  return (
    <div className={`micro-stage chore lab-flip${served ? ' served' : ''}${bad ? ` ${bad}` : ''}`} onPointerDown={tap}>
      <TimeBar elapsed={elapsed} duration={duration} />
      <span className="micro-corner">
        {flips.length}/{FLIP_SIDES}面
      </span>
      {served ? (
        <span className="lab-plate">
          <PancakePlateArt />
        </span>
      ) : (
        <>
          <span className="lab-pan">
            <PanArt />
          </span>
          {/* 宙に浮いている間は、高く上がりながら 1 回転する */}
          <span className="lab-pancake" style={{ transform: `translate(-50%, ${-50 - Math.sin(p * Math.PI) * 170}%) rotate(${p * 360}deg)` }}>
            <PancakeArt baked={baked} bubbles={!flying && bakedGrade(baked) === 'good'} />
          </span>
        </>
      )}
      {bad && <b className="lab-smoke">{bad === 'raw' ? 'まだ生！' : 'こげた！'}</b>}
      {served && <Sparkles />}
    </div>
  );
}
