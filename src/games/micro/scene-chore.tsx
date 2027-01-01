import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { usePlay, useStroke, type MicroProps } from './hooks';
import { noMenu, Sparkles, TimeBar } from './scene';
import { DishArt, DustArt, HomeCatArt, IceArt, KeyArt, SockArt, ToothbrushArt, TurnArrowArt, VacuumArt } from './scene-chore-art';
import {
  BRUSH_START,
  brushDone,
  brushNeed,
  KEY_CENTER,
  KEY_START,
  keyTurns,
  plateX,
  STACK_BASE_X,
  stackFallMs,
  stackNeed,
  stackOk,
  startBrush,
  stepBrush,
  stepKey,
  stepVacuum,
  turnedDeg,
  VACUUM_START,
  vacuumRoom,
} from './scene-chore-logic';
import { failBy, LATE, quickScore, type Pt } from './scene-logic';

// 場面つきのミニゲーム（Issue #67）のうち、なぞる・こする・回す・重ねる 4 種の遊ぶ面。
// 決まりは scene.tsx と同じ：失敗には理由（why）を付けて返す

const at = (p: Pt) => ({ left: `${p.x}%`, top: `${p.y}%` });

// 指で隠れないように、吸い口とブラシを指よりこれだけ上（px）に出す。
// ブラシは下の歯まで届くよう、少なめにする
const VACUUM_LIFT = 44;
const BRUSH_LIFT = 28;
// 吸い口の下の限り（面の高さに対する %）。これより下では、吸い口が下の枠で切れて見えなくなる。
// 判定の位置も一緒に止める（見えている吸い口と、吸える場所をずらさない）。いちばん下のほこりには届く
const HEAD_MAX_Y = 87;
const headAt = (p: Pt): Pt => ({ x: p.x, y: Math.min(HEAD_MAX_Y, p.y) });

// 最新の経過時間を、終わったときの処理の中から読むための入れ物
function useLatest<T>(v: T) {
  const ref = useRef(v);
  ref.current = v;
  return ref;
}

// 来客まで、あと5分：吸い口を指で動かしてほこりを吸う。靴下を吸うとつまって失敗
export function Vacuum({ seed, duration, speed, onDone }: MicroProps) {
  const room = useMemo(() => vacuumRoom(seed, speed), [seed, speed]);
  const [run, setRun] = useState(VACUUM_START);
  const [head, setHead] = useState<Pt>({ x: 50, y: HEAD_MAX_Y });
  const { elapsed, ended, finish } = usePlay(duration, onDone, () => LATE);
  const now = useLatest(elapsed);
  const stroke = useStroke({
    lift: VACUUM_LIFT,
    // 指を置いた瞬間は靴下を吸わない（吸い口が指より上に出るので、たまたま靴下の上になることがあるため）
    onStart: (finger, ratio) => {
      if (ended) return;
      const p = headAt(finger);
      setHead(p);
      setRun((r) => stepVacuum(r, p, p, { ...room, socks: [] }, ratio));
    },
    onMove: (from, to, ratio) => {
      if (ended) return;
      setHead(headAt(to));
      setRun((r) => stepVacuum(r, headAt(from), headAt(to), room, ratio));
    },
  });
  const clean = run.got.length === room.dust.length;
  useEffect(() => {
    if (run.sock !== null) finish(failBy('sock'));
    else if (clean) finish({ score: quickScore(duration, now.current), success: true });
  }, [run, clean, duration, finish, now]);
  return (
    <div className={`micro-stage sc-fit sc-room${run.sock !== null ? ' stuck' : ''}`} {...stroke}>
      {/* 吸うほど床のよごれが薄くなる */}
      <span className="sc-grime" style={{ opacity: 1 - run.got.length / room.dust.length }} />
      <TimeBar elapsed={elapsed} duration={duration} />
      {room.dust.map((d, i) => (
        <span key={i} className={`sc-dust${run.got.includes(i) ? ' got' : ''}`} style={at(d)}>
          <DustArt />
        </span>
      ))}
      {room.socks.map((s, i) => (
        <span key={i} className={`sc-sock${run.sock === i ? ' got' : ''}`} style={at(run.sock === i ? head : s)}>
          <SockArt />
        </span>
      ))}
      <span className="sc-nozzle" style={at(head)}>
        <VacuumArt />
      </span>
      {clean && <Sparkles />}
    </div>
  );
}

const TEETH = [0, 1, 2, 3, 4];

// 昼休み、あと3分：上下の歯を左右にこする。みがくほど青のりが取れて白くなる
export function Brush({ duration, speed, onDone }: MicroProps) {
  const need = brushNeed(speed);
  const [run, setRun] = useState(BRUSH_START);
  const [tip, setTip] = useState<Pt>({ x: 72, y: 88 });
  const { elapsed, ended, finish } = usePlay(duration, onDone, () => LATE);
  const now = useLatest(elapsed);
  const stroke = useStroke({
    lift: BRUSH_LIFT,
    onStart: (p) => {
      if (ended) return;
      setTip(p);
      setRun((r) => startBrush(r, p));
    },
    onMove: (_, p) => {
      if (ended) return;
      setTip(p);
      setRun((r) => stepBrush(r, p, need));
    },
  });
  const done = brushDone(run, need);
  useEffect(() => {
    if (done) finish({ score: quickScore(duration, now.current), success: true });
  }, [done, duration, finish, now]);
  return (
    <div className={`micro-stage sc-fit sc-wash${done ? ' cleared' : ''}`} {...stroke}>
      <TimeBar elapsed={elapsed} duration={duration} />
      <span className="sc-mouth">
        {run.rows.map((n, row) => (
          <span key={row} className={`sc-teeth r${row}`}>
            {TEETH.map((i) => (
              <i key={i}>
                {/* 青のり。みがいた回数だけ薄くなる */}
                <em style={{ opacity: 1 - n / need }} />
              </i>
            ))}
            {n > 0 && n < need && <b className="sc-foam" />}
          </span>
        ))}
        <span className="sc-tongue" />
      </span>
      {!done && (
        <span className="sc-toothbrush" style={at(tip)}>
          <ToothbrushArt />
        </span>
      )}
      {done && <Sparkles />}
    </div>
  );
}

// アイス、溶けそう：鍵穴の周りを指で回す。開くと扉が大きく開いて、中で待っている
export function Key({ seed, duration, speed, onDone }: MicroProps) {
  const turns = useMemo(() => keyTurns(seed, speed), [seed, speed]);
  const [run, setRun] = useState(KEY_START);
  const { elapsed, ended, finish } = usePlay(duration, onDone, () => LATE);
  const now = useLatest(elapsed);
  const stroke = useStroke({
    onMove: (from, to, ratio) => {
      if (!ended) setRun((r) => stepKey(r, turnedDeg(from, to, ratio), turns));
    },
  });
  const open = run.stage >= turns.length;
  useEffect(() => {
    if (open) finish({ score: quickScore(duration, now.current), success: true });
  }, [open, duration, finish, now]);
  const turn = turns[Math.min(run.stage, turns.length - 1)];
  const center = { top: `${KEY_CENTER.y}%` };
  return (
    <div className={`micro-stage sc-fit sc-entrance${open ? ' open' : ''}`} {...stroke}>
      <span className="sc-home">
        <b>おかえり！</b>
        <HomeCatArt />
      </span>
      <span className="sc-door">
        <span className="sc-lock" style={center} />
        {!open && (
          <span key={run.stage} className={`sc-turn${turn.dir === 1 ? '' : ' back'}`} style={center}>
            <TurnArrowArt />
          </span>
        )}
        <span className="sc-key" style={{ ...center, transform: `translate(-50%, -50%) rotate(${open ? 0 : run.deg * turn.dir}deg)` }}>
          <KeyArt />
        </span>
        {turns.length > 1 && (
          <span className="sc-locks" aria-label={`ロック ${run.stage}/${turns.length}`}>
            {turns.map((_, i) => (
              <i key={i} className={i < run.stage ? 'off' : ''} />
            ))}
          </span>
        )}
      </span>
      {/* 帰りを急ぐ理由。残り時間といっしょに溶けていく */}
      <span className="sc-ice">
        <IceArt melt={elapsed / duration} />
      </span>
      <TimeBar elapsed={elapsed} duration={duration} />
    </div>
  );
}

// お風呂待ち、皿洗い：左右に動く皿をタップで落とし、下の皿に重ねる。ずれると崩れる
export function Stack({ seed, duration, speed, onDone }: MicroProps) {
  const need = stackNeed(speed);
  const fall = stackFallMs(speed);
  const [drops, setDrops] = useState<{ x: number; at: number }[]>([]);
  const { elapsed, ended, finish } = usePlay(duration, onDone, () => LATE);
  const now = useLatest(elapsed);
  const last = drops[drops.length - 1];
  const from = last ? last.at + fall : 0;
  const below = drops.length > 1 ? drops[drops.length - 2].x : STACK_BASE_X;
  const broken = last !== undefined && !stackOk(last.x, below);
  const landed = last !== undefined && elapsed >= last.at + fall;
  const full = drops.length >= need;
  // 皿が落ちきるのを見せてから判定を出す
  useEffect(() => {
    if (!landed) return;
    if (broken) finish(failBy('broken'));
    else if (full) finish({ score: quickScore(duration, now.current), success: true });
  }, [landed, broken, full, duration, finish, now]);
  // elapsed は画面に出ている皿を描いたときの時刻なので、皿は見えていた場所からそのまま落ちる
  const drop = () => {
    if (ended || broken || full || elapsed < from) return;
    setDrops([...drops, { x: plateX(seed, drops.length, elapsed - from, speed), at: elapsed }]);
  };
  const crashed = broken && landed;
  return (
    <div className={`micro-stage sc-fit sc-sink${crashed ? ' broken' : ''}`} onPointerDown={drop} onContextMenu={noMenu}>
      <TimeBar elapsed={elapsed} duration={duration} />
      <span className="micro-corner">
        {drops.length - (broken ? 1 : 0)}/{need}
      </span>
      <span className="sc-shelf" />
      <span className="sc-dish" style={{ left: `${STACK_BASE_X}%` }}>
        <DishArt index={0} />
      </span>
      {drops.map((d, i) => (
        <span
          key={i}
          className={`sc-dish fall${crashed && i >= drops.length - 2 ? ` crash${i % 2 ? ' r' : ''}` : ''}`}
          style={{ left: `${d.x}%`, '--n': i + 1, zIndex: i + 1, animationDuration: crashed ? undefined : `${fall}ms` } as CSSProperties}
        >
          <DishArt index={i + 1} />
        </span>
      ))}
      {!full && !broken && elapsed >= from && (
        <span className="sc-dish moving" style={{ left: `${plateX(seed, drops.length, elapsed - from, speed)}%` }}>
          <DishArt index={drops.length + 1} />
        </span>
      )}
      {crashed && <b className="sc-crash">ガシャーン！</b>}
      {full && landed && !broken && <Sparkles />}
    </div>
  );
}
