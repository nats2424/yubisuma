import { useEffect, useMemo, useRef, useState } from 'react';
import { usePlay, useStroke, type MicroProps } from './hooks';
import { noMenu, Sparkles, TimeBar } from './scene';
import { failBy, LATE, quickScore } from './scene-logic';
import { BinArt, BurstArt, DoorMark, FriendArt, FriendFace, GhostArt, GhostFace, MosquitoArt, SprayArt, TrashArt } from './scene-quick-art';
import {
  elevatorOk,
  elevatorSettleMs,
  elevatorVisitors,
  mosquitoGoesRight,
  mosquitoX,
  SHOOT_AMMO,
  SHOOT_FLIGHT_MS,
  SHOOT_X,
  shootAim,
  shotHits,
  sortDir,
  sortOk,
  sortQuestion,
  type Bin,
} from './scene-quick-logic';
import { TUNING } from './tuning';

// 場面つきのミニゲーム（Issue #67）のうち、タップとはらう操作の 3 種の遊ぶ面。
// 決まりは scene.tsx と同じ：失敗には理由（why）を付けて返す

// 遅刻寸前、エレベーター：扉の向こうから来るのが友だちなら開け、おばけなら閉める
export function Elevator({ seed, duration, speed, onDone }: MicroProps) {
  const visitors = useMemo(() => elevatorVisitors(seed, speed), [seed, speed]);
  const settle = elevatorSettleMs(speed);
  const [pushed, setPushed] = useState<{ button: 'open' | 'close'; at: number }[]>([]);
  const { elapsed, ended, finish } = usePlay(duration, onDone, () => LATE);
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
  // こちらへ近づいてくるほど大きくなる
  const size = moving && last.button === 'open' ? 1.35 : 0.72 + Math.min(0.28, since / 2600);
  return (
    <div className={`micro-stage sc-fit sc-elevator ${v.who} ${door}${bad ? ' bad' : ''}`} onContextMenu={noMenu}>
      <span className="sc-hall">
        <span key={index} className="sc-visitor" style={{ transform: `translateX(-50%) scale(${size})` }}>
          {v.who === 'ghost' ? <GhostArt /> : <FriendArt index={index} />}
        </span>
        <span className="sc-shutter l" />
        <span className="sc-shutter r" />
      </span>
      <TimeBar elapsed={elapsed} duration={duration} />
      <span className="sc-floor">
        {pushed.length - (bad ? 1 : 0)}/{visitors.length}
      </span>
      <div className="sc-doors">
        {buttons.map((b) => (
          <button key={b} className={`${b}${moving && last.button === b ? ' on' : ''}`} onPointerDown={() => push(b)}>
            {/* だれに押すボタンかを顔でも見せる（字幕を読まなくても、初めてで分かるように） */}
            <span className="sc-who">{b === 'open' ? <FriendFace /> : <GhostFace />}</span>
            <DoorMark open={b === 'open'} />
            <b>{b === 'open' ? '開' : '閉'}</b>
          </button>
        ))}
      </div>
    </div>
  );
}

const BIN_LOOK: Record<Bin, { name: string; color: string }> = {
  burn: { name: 'もえる', color: '#ff5b3a' },
  can: { name: 'かん', color: '#4a74f5' },
};

// 収集車、もう来てる：ゴミを左右のゴミ箱へはらう
export function Sort({ seed, duration, speed, onDone }: MicroProps) {
  const q = useMemo(() => sortQuestion(seed, speed), [seed, speed]);
  const [thrown, setThrown] = useState<('left' | 'right')[]>([]);
  const { elapsed, ended, finish } = usePlay(duration, onDone, () => LATE);
  // 1 回のはらいで 1 つだけ投げる（指を置いたまま動かし続けても、次のゴミは飛ばない）
  const used = useRef(false);
  const stroke = useStroke({
    onStart: () => {
      used.current = false;
    },
    onMove: (_, to, _ratio, start) => {
      const dir = sortDir(start.x, to.x);
      if (ended || used.current || !dir) return;
      used.current = true;
      setThrown([...thrown, dir]);
      if (!sortOk(q.left, q.items[thrown.length], dir)) finish(failBy('wrong'));
      else if (thrown.length + 1 === q.items.length) finish({ score: quickScore(duration, elapsed), success: true });
    },
  });
  const sides = [q.left, q.left === 'burn' ? 'can' : 'burn'] as const;
  const missed = thrown.length > 0 && !sortOk(q.left, q.items[thrown.length - 1], thrown[thrown.length - 1]);
  return (
    <div className="micro-stage sc-fit sc-sort" {...stroke}>
      <TimeBar elapsed={elapsed} duration={duration} />
      <span className="micro-corner">
        {thrown.length - (missed ? 1 : 0)}/{q.items.length}
      </span>
      {sides.map((bin, i) => {
        const side = i === 0 ? 'left' : 'right';
        const count = thrown.filter((t) => t === side).length;
        const last = thrown[thrown.length - 1] === side;
        return (
          <span key={bin} className={`sc-bin b${i}${last && missed ? ' wrong' : ''}`}>
            {/* 入るたびに作り直して、箱がはねる動きを毎回出す */}
            <span key={count} className={count > 0 ? 'sc-bump' : ''}>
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
          <span key={i} className={`sc-trash${dir ? ` go-${dir}` : i > thrown.length ? ' next' : ''}`}>
            <TrashArt kind={kind} />
          </span>
        );
      })}
      {ended && !missed && thrown.length === q.items.length && <Sparkles />}
    </div>
  );
}

// 寝る直前、蚊が1匹：スプレーが届くまでの間に蚊が動くので、少し先をねらって撃つ。
// 蚊の先の点（届くときに蚊がいる場所）が、スプレーの通る丸に入ったら撃ちどき
export function Shoot({ seed, duration, speed, onDone }: MicroProps) {
  const [shots, setShots] = useState<number[]>([]);
  const { elapsed, ended, finish } = usePlay(duration, onDone, () => LATE);
  const hitShot = shots.find((s) => elapsed >= s + SHOOT_FLIGHT_MS && shotHits(seed, s, speed));
  const allLanded = shots.length >= SHOOT_AMMO && shots.every((s) => elapsed >= s + SHOOT_FLIGHT_MS);
  useEffect(() => {
    if (hitShot !== undefined) finish({ score: quickScore(duration, hitShot), success: true });
    else if (allLanded) finish(failBy('wrong'));
  }, [hitShot, allLanded, duration, finish]);
  const shoot = () => {
    if (!ended && shots.length < SHOOT_AMMO) setShots([...shots, elapsed]);
  };
  // 当たったら、当たった瞬間の位置で止めて煙を出す
  const x = mosquitoX(seed, hitShot === undefined ? elapsed : hitShot + SHOOT_FLIGHT_MS, speed);
  const right = mosquitoGoesRight(seed, elapsed, speed);
  const aim = shootAim(seed, elapsed, speed);
  const aiming = !ended && shots.length < SHOOT_AMMO;
  return (
    <div className="micro-stage sc-fit sc-bedroom" onPointerDown={shoot} onContextMenu={noMenu}>
      <TimeBar elapsed={elapsed} duration={duration} />
      {aiming && (
        <>
          <span className={`sc-sight${aim.ok ? ' ok' : ''}`} style={{ left: `${SHOOT_X}%`, width: `${TUNING.micro.shoot.params.radius * 2}%` }} />
          <span className="sc-lead" style={{ left: `${Math.min(x, aim.x)}%`, width: `${Math.abs(aim.x - x)}%` }} />
        </>
      )}
      <span className={`sc-mosquito${hitShot !== undefined ? ' hit' : ''}`} style={{ left: `${x}%` }}>
        {hitShot !== undefined ? <BurstArt /> : <MosquitoArt right={right} />}
      </span>
      {aiming && <span className="sc-aim" style={{ left: `${aim.x}%` }} />}
      {shots.map((s, i) => {
        const p = (elapsed - s) / SHOOT_FLIGHT_MS;
        // 外れたスプレーは画面の上へ抜ける
        return p > 1.4 || s === hitShot ? null : <span key={i} className="sc-puff" style={{ top: `${86 - p * 62}%` }} />;
      })}
      <span className="sc-can">
        <SprayArt />
      </span>
      <span className="sc-ammo" aria-label={`残り${SHOOT_AMMO - shots.length}回`}>
        {Array.from({ length: SHOOT_AMMO }, (_, i) => (
          <i key={i} className={i < SHOOT_AMMO - shots.length ? '' : 'used'} />
        ))}
      </span>
    </div>
  );
}
