import { useEffect, useMemo, useRef, useState } from 'react';
import { CritterArt, TimeBar } from './art';
import {
  ArrowArt,
  BinArt,
  DustArt,
  FoldedArt,
  FoodArt,
  KeyArt,
  SHIRT_COLORS,
  ShirtArt,
  SockArt,
  SparkleArt,
  ToothbrushArt,
  TrashArt,
  TurnArrowArt,
  VacuumArt,
} from './chore-art';
import {
  BRUSH_START,
  brushDone,
  brushNeed,
  dragFood,
  FOLD_SWIPE,
  foldSteps,
  FRIDGE_START,
  fridgeFull,
  fridgeQuestion,
  grabFood,
  KEY_CENTER,
  KEY_START,
  keyTurns,
  SORT_SWIPE,
  sortOk,
  sortQuestion,
  startBrush,
  stepBrush,
  stepKey,
  stepVacuum,
  swipeDir,
  turnedDeg,
  VACUUM_START,
  vacuumRoom,
  type Bin,
  type Dir,
  type Pt,
} from './chore-logic';
import { failBy, LATE, quickScore, usePlay, type LabProps } from './hooks';
import { IceArt } from './story-art';
import { useStroke } from './stroke';
import { labSpeed } from './tuning';

const fail = () => LATE;
const at = (p: Pt) => ({ left: `${p.x}%`, top: `${p.y}%` });

export function Sparkles() {
  return (
    <>
      {[0, 1, 2].map((i) => (
        <span key={i} className={`lab-sparkle k${i}`}>
          <SparkleArt />
        </span>
      ))}
    </>
  );
}

// 最新の経過時間を、指の操作の中から読むための入れ物（1 回の描画の間に何度も動きが届くため）
function useLatest<T>(v: T) {
  const ref = useRef(v);
  ref.current = v;
  return ref;
}

// たため：矢印の向きにはらうたびに、そで → 身ごろの順にたたまれて小さくなる
export function Fold({ seed, duration, onDone }: LabProps) {
  const speed = labSpeed('fold', duration);
  const steps = useMemo(() => foldSteps(seed, speed), [seed, speed]);
  const [done, setDone] = useState(0);
  const [slips, setSlips] = useState(0);
  const { elapsed, ended, finish } = usePlay(duration, onDone, fail);
  // 1 回のはらいで 1 つだけたたむ（指を置いたまま動かし続けても進まない）
  const used = useRef(false);
  const stroke = useStroke({
    onStart: () => {
      used.current = false;
    },
    onMove: (_, to, ratio, start) => {
      if (ended || used.current) return;
      const dir = swipeDir(start, to, ratio, FOLD_SWIPE);
      if (!dir) return;
      used.current = true;
      if (dir !== steps[done]) {
        setSlips((n) => n + 1);
        return;
      }
      setDone(done + 1);
      if (done + 1 === steps.length) finish({ score: quickScore(duration, elapsed), success: true });
    },
  });
  const folded = (d: Dir) => steps.slice(0, Math.min(2, done)).includes(d);
  const color = SHIRT_COLORS[seed % SHIRT_COLORS.length];
  const next = steps[done];
  return (
    <div className={`micro-stage chore lab-fold${done === steps.length ? ' cleared' : ''}`} {...stroke}>
      <TimeBar elapsed={elapsed} duration={duration} />
      <span className="micro-corner">
        {done}/{steps.length}
      </span>
      <span key={slips} className={`lab-cloth n${Math.max(2, done)}${slips > 0 ? ' slip' : ''}`}>
        {done < 3 ? <ShirtArt color={color} leftIn={folded('right')} rightIn={folded('left')} /> : <FoldedArt color={color} />}
      </span>
      {next && !ended && (
        <span key={`a${done}`} className={`lab-fold-arrow ${next}`} aria-label={`${{ left: '左', right: '右', up: '上', down: '下' }[next]}へはらう`}>
          <ArrowArt />
        </span>
      )}
      {done === steps.length && <Sparkles />}
    </div>
  );
}

const BIN_LOOK: Record<Bin, { name: string; color: string }> = {
  burn: { name: 'もえる', color: '#ff5b3a' },
  can: { name: 'かん', color: '#4a74f5' },
};

// 分別しろ：ゴミを左右のゴミ箱へはらう
export function Sort({ seed, duration, onDone }: LabProps) {
  const speed = labSpeed('sort', duration);
  const q = useMemo(() => sortQuestion(seed, speed), [seed, speed]);
  const [thrown, setThrown] = useState<('left' | 'right')[]>([]);
  const { elapsed, ended, finish } = usePlay(duration, onDone, fail);
  const used = useRef(false);
  const stroke = useStroke({
    onStart: () => {
      used.current = false;
    },
    onMove: (_, to, ratio, start) => {
      if (ended || used.current) return;
      const dir = swipeDir(start, to, ratio, SORT_SWIPE);
      if (dir !== 'left' && dir !== 'right') return;
      used.current = true;
      setThrown([...thrown, dir]);
      if (!sortOk(q.left, q.items[thrown.length], dir)) finish(failBy('wrong'));
      else if (thrown.length + 1 === q.items.length) finish({ score: quickScore(duration, elapsed), success: true });
    },
  });
  const sides = [q.left, q.left === 'burn' ? 'can' : 'burn'] as const;
  const missed = thrown.length > 0 && !sortOk(q.left, q.items[thrown.length - 1], thrown[thrown.length - 1]);
  return (
    <div className="micro-stage chore lab-sort" {...stroke}>
      <TimeBar elapsed={elapsed} duration={duration} />
      <span className="micro-corner">
        {thrown.length - (missed ? 1 : 0)}/{q.items.length}
      </span>
      {sides.map((bin, i) => {
        const side = i === 0 ? 'left' : 'right';
        const count = thrown.filter((t) => t === side).length;
        const last = thrown[thrown.length - 1] === side;
        return (
          <span key={bin} className={`lab-bin b${i}${last && missed ? ' wrong' : ''}`}>
            {/* 入るたびに作り直して、箱がはねる動きを毎回出す */}
            <span key={count} className={count > 0 ? 'lab-bump' : ''}>
              <BinArt color={BIN_LOOK[bin].color} />
            </span>
            <b>{BIN_LOOK[bin].name}</b>
          </span>
        );
      })}
      {q.items.map((kind, i) => {
        const dir = thrown[i];
        // 次のゴミは後ろに小さく見せて、先に考えられるようにする
        if (i > thrown.length + 1) return null;
        return (
          <span key={i} className={`lab-trash${dir ? ` go-${dir}` : i > thrown.length ? ' next' : ''}`}>
            <TrashArt kind={kind} />
          </span>
        );
      })}
      {ended && !missed && thrown.length === q.items.length && <Sparkles />}
    </div>
  );
}

// 吸いとれ：吸い口を指で動かしてほこりを吸う。靴下を吸うとつまって失敗
export function Vacuum({ seed, duration, onDone }: LabProps) {
  const speed = labSpeed('vacuum', duration);
  const room = useMemo(() => vacuumRoom(seed, speed), [seed, speed]);
  const [run, setRun] = useState(VACUUM_START);
  const [head, setHead] = useState<Pt>({ x: 50, y: 96 });
  const { elapsed, ended, finish } = usePlay(duration, onDone, fail);
  const now = useLatest(elapsed);
  const move = (from: Pt, to: Pt, ratio: number) => {
    if (ended) return;
    setHead(to);
    setRun((r) => stepVacuum(r, from, to, room, ratio));
  };
  const stroke = useStroke({ onStart: (p, ratio) => move(p, p, ratio), onMove: move });
  const clean = run.got.length === room.dust.length;
  useEffect(() => {
    if (run.sock !== null) finish(failBy('sock'));
    else if (clean) finish({ score: quickScore(duration, now.current), success: true });
  }, [run, clean, duration, finish, now]);
  return (
    <div className={`micro-stage chore lab-vacuum${clean ? ' cleared' : ''}${run.sock !== null ? ' stuck' : ''}`} {...stroke}>
      {/* 吸うほど床のよごれが薄くなる */}
      <span className="lab-grime" style={{ opacity: 1 - run.got.length / room.dust.length }} />
      <TimeBar elapsed={elapsed} duration={duration} />
      {room.dust.map((d, i) => (
        <span key={i} className={`lab-dust${run.got.includes(i) ? ' got' : ''}`} style={at(d)}>
          <DustArt />
        </span>
      ))}
      {room.socks.map((s, i) => (
        <span key={i} className={`lab-sock${run.sock === i ? ' got' : ''}`} style={at(run.sock === i ? head : s)}>
          <SockArt />
        </span>
      ))}
      <span className="lab-nozzle" style={at(head)}>
        <VacuumArt />
      </span>
      {clean && <Sparkles />}
    </div>
  );
}

const TEETH = [0, 1, 2, 3, 4];

// 歯をみがけ：上下の歯を左右にこする。みがくほど黄色い歯が白くなる
export function Brush({ duration, onDone }: LabProps) {
  const speed = labSpeed('brush', duration);
  const need = brushNeed(speed);
  const [run, setRun] = useState(BRUSH_START);
  const [tip, setTip] = useState<Pt>({ x: 72, y: 90 });
  const { elapsed, ended, finish } = usePlay(duration, onDone, fail);
  const now = useLatest(elapsed);
  const stroke = useStroke({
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
    <div className={`micro-stage chore lab-brush${done ? ' cleared' : ''}`} {...stroke}>
      <TimeBar elapsed={elapsed} duration={duration} />
      <span className="lab-mouth">
        {run.rows.map((n, row) => (
          <span key={row} className={`lab-teeth r${row}${n >= need ? ' white' : ''}`}>
            {TEETH.map((i) => (
              <i key={i}>
                {/* 黄ばみ。みがいた回数だけ薄くなる */}
                <em style={{ opacity: 1 - n / need }} />
              </i>
            ))}
            {n > 0 && n < need && <b className="lab-foamy" />}
          </span>
        ))}
        <span className="lab-tongue" />
      </span>
      {!done && (
        <span className="lab-toothbrush" style={at(tip)}>
          <ToothbrushArt />
        </span>
      )}
      {done && <Sparkles />}
    </div>
  );
}

// 鍵を開けろ：鍵穴の周りを指で回す。開くと扉が大きく開いて、中で待っている
export function Key({ seed, duration, onDone, story }: LabProps) {
  const speed = labSpeed('key', duration);
  const turns = useMemo(() => keyTurns(seed, speed), [seed, speed]);
  const [run, setRun] = useState(KEY_START);
  const { elapsed, ended, finish } = usePlay(duration, onDone, fail);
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
  return (
    <div className={`micro-stage chore lab-key${open ? ' open' : ''}`} {...stroke}>
      <span className="lab-home">
        <b>おかえり！</b>
        <CritterArt c={{ ears: 'cat', tail: 'right', arm: 'left', hat: false }} />
      </span>
      <span className="lab-door">
        <span className="lab-lock" style={{ top: `${KEY_CENTER.y}%` }} />
        {!open && (
          <span key={run.stage} className={`lab-turn${turn.dir === 1 ? '' : ' back'}`} style={{ top: `${KEY_CENTER.y}%` }}>
            <TurnArrowArt />
          </span>
        )}
        <span className="lab-keyart" style={{ top: `${KEY_CENTER.y}%`, transform: `translate(-50%, -50%) rotate(${open ? 0 : run.deg * turn.dir}deg)` }}>
          <KeyArt />
        </span>
        {turns.length > 1 && (
          <span className="lab-locks" aria-label={`ロック ${run.stage}/${turns.length}`}>
            {turns.map((_, i) => (
              <i key={i} className={i < run.stage ? 'off' : ''} />
            ))}
          </span>
        )}
      </span>
      {/* 帰りを急ぐ理由。残り時間といっしょに溶けていく */}
      {story && (
        <span className="story-ice">
          <IceArt melt={elapsed / duration} />
        </span>
      )}
      <TimeBar elapsed={elapsed} duration={duration} />
    </div>
  );
}

// 詰めこめ：食材を同じ形のすき間へ運ぶ
export function Fridge({ seed, duration, onDone }: LabProps) {
  const speed = labSpeed('fridge', duration);
  const q = useMemo(() => fridgeQuestion(seed, speed), [seed, speed]);
  const [run, setRun] = useState(FRIDGE_START);
  const { elapsed, ended, finish } = usePlay(duration, onDone, fail);
  const now = useLatest(elapsed);
  const stroke = useStroke({
    onStart: (p, ratio) => {
      if (!ended) setRun((r) => grabFood(r, p, q.items, ratio));
    },
    onMove: (_, to, ratio) => {
      if (!ended) setRun((r) => dragFood(r, to, q.items, ratio));
    },
    onEnd: () => setRun((r) => ({ ...r, drag: null })),
  });
  const full = fridgeFull(run, q.items);
  useEffect(() => {
    if (full) finish({ score: quickScore(duration, now.current), success: true });
  }, [full, duration, finish, now]);
  return (
    <div className={`micro-stage chore lab-fridge${full ? ' cleared' : ''}`} {...stroke}>
      <span className="lab-fridge-box">
        <i />
      </span>
      <TimeBar elapsed={elapsed} duration={duration} />
      <span className="lab-food" style={at(q.filled.slot)}>
        <FoodArt food={q.filled.food} />
      </span>
      {q.items.map((it, i) =>
        it.slot && !run.placed.includes(i) && it.food !== 'shoe' ? (
          <span key={`s${it.food}`} className="lab-food slot" style={at(it.slot)}>
            <FoodArt food={it.food} outline />
          </span>
        ) : null,
      )}
      {q.items.map((it, i) => {
        const placed = run.placed.includes(i);
        const held = run.drag === i;
        return (
          <span key={it.food} className={`lab-food${placed ? ' placed' : ''}${held ? ' held' : ''}`} style={at(placed && it.slot ? it.slot : held ? run.at : it.home)}>
            <FoodArt food={it.food} />
          </span>
        );
      })}
      {full && <Sparkles />}
    </div>
  );
}
