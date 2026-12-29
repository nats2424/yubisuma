import { useMemo, useRef, useState, type PointerEvent } from 'react';
import { randInt, rng } from './core';
import { usePlay, type MicroProps } from './hooks';
import { BalloonArt, BuntingArt, DropArt, LeakArt, NoticeArt, PopArt, RainCatArt, ShowerArt, SlideArt, SparkleArt, TicketArt } from './scene-art';
import { judgeBalloon, judgeDodge, judgeMash, judgeStop, judgeWhack, LATE, mashTarget, whackNeed } from './scene-logic';
import { TUNING } from './tuning';

// 難易度の値は調整値（tuning.ts）から、成否とスコアは scene-logic.ts から読む。ここは見た目と操作だけ
const STOP = TUNING.micro.stop.params;
const WHACK = TUNING.micro.whack.params;
const DODGE = TUNING.micro.dodge.params;
const BALLOON = TUNING.micro.balloon.params;

function TimeBar({ elapsed, duration }: { elapsed: number; duration: number }) {
  return (
    <div className="micro-timebar">
      <span style={{ width: `${Math.max(0, 100 - (elapsed / duration) * 100)}%` }} />
    </div>
  );
}

// 先着チケット、10時発売（連打）：制限時間内のタップ数
export function Mash({ duration, onDone }: MicroProps) {
  const [count, setCount] = useState(0);
  const target = mashTarget(duration);
  const enough = count >= target;
  const { elapsed, ended } = usePlay(duration, onDone, () => judgeMash(count, duration));
  const status = ended ? (enough ? '購入が完了しました' : '販売は終了しました') : enough ? 'お席を確保しています…' : 'アクセスが集中しています';
  return (
    <div className="micro-stage center-col sc-ticket">
      <TimeBar elapsed={elapsed} duration={duration} />
      <p className="sc-status">{status}</p>
      <div className="sc-tally">
        <p className="micro-big">{count}</p>
        <p className="muted">目標 {target}回</p>
      </div>
      {/* 終わったらボタンを消す。押し続けた指で、送ったあとの数字まで増えないように */}
      {ended ? (
        <span className="sc-seat">
          <TicketArt ok={enough} />
        </span>
      ) : (
        <button className="mash-button" onPointerDown={() => setCount((c) => c + 1)}>
          更新
        </button>
      )}
    </div>
  );
}

// シャワー、適温はどこ？（止めろ）：往復する針をゾーン内で止める。左が水、右が熱湯
export function Stop({ seed, duration, onDone }: MicroProps) {
  const { zone, period } = useMemo(() => {
    const r = rng(seed);
    return { zone: 15 + r() * 60, period: STOP.periodMinMs + r() * (STOP.periodMaxMs - STOP.periodMinMs) };
  }, [seed]);
  const [stoppedAt, setStoppedAt] = useState<number | null>(null);
  const { elapsed, ended, finish } = usePlay(duration, onDone, () => LATE);
  const phase = (elapsed % (period * 2)) / period;
  const pos = (phase < 1 ? phase : 2 - phase) * 100;

  const tap = () => {
    if (ended) return;
    setStoppedAt(pos);
    finish(judgeStop(pos, zone));
  };
  const result = stoppedAt === null ? null : judgeStop(stoppedAt, zone);
  const water = result === null ? 'run' : result.success ? 'ok' : result.why === 'under' ? 'cold' : 'hot';
  return (
    <div className={`micro-stage center-col sc-shower ${water}`} onPointerDown={tap}>
      <TimeBar elapsed={elapsed} duration={duration} />
      <span className="sc-spray">
        <ShowerArt water={water} />
      </span>
      <div className="stop-bar">
        <span className="stop-zone" style={{ left: `${zone}%`, width: `${STOP.zoneWidthPct}%` }} />
        <span className="stop-needle" style={{ left: `${stoppedAt ?? pos}%` }} />
      </div>
      <p className="sc-scale">
        <span>水</span>
        <span>画面のどこでもタップで止まる</span>
        <span>熱湯</span>
      </p>
    </div>
  );
}

// 画面共有中、通知が来た（タッチ）：次々に出る通知をタップ
export function Whack({ seed, duration, onDone }: MicroProps) {
  const targets = useMemo(() => {
    const r = rng(seed);
    const life = Math.max(WHACK.targetLifeMinMs, duration / WHACK.lifeDivisor);
    const list: { t: number; x: number; y: number; life: number }[] = [];
    for (let t = 200; t < duration - 400; t += life * 0.6) list.push({ t, x: 8 + r() * 76, y: 10 + r() * 72, life });
    return list;
  }, [seed, duration]);
  const [hit, setHit] = useState<Set<number>>(new Set());
  const { elapsed, ended } = usePlay(duration, onDone, () => judgeWhack(hit.size, targets.length));
  return (
    <div className="micro-stage sc-share">
      <TimeBar elapsed={elapsed} duration={duration} />
      <span className="sc-slide">
        <SlideArt />
      </span>
      <span className="micro-corner">
        {hit.size}/{whackNeed(targets.length)}
      </span>
      {targets.map((tg, i) =>
        !ended && elapsed >= tg.t && elapsed < tg.t + tg.life && !hit.has(i) ? (
          <button
            key={i}
            className="whack-target"
            style={{ left: `${tg.x}%`, top: `${tg.y}%` }}
            onPointerDown={() => setHit((h) => new Set(h).add(i))}
            aria-label="通知"
          >
            <NoticeArt kind={i} />
          </button>
        ) : null,
      )}
      {ended &&
        (judgeWhack(hit.size, targets.length).success ? (
          [0, 1, 2].map((i) => (
            <span key={i} className={`sc-sparkle k${i}`}>
              <SparkleArt />
            </span>
          ))
        ) : (
          <span className="sc-leak">
            <LeakArt />
          </span>
        ))}
    </div>
  );
}

// 急な雨、傘がない（よけろ）：落ちてくる雨つぶを左右移動でよける
export function Dodge({ seed, duration, onDone }: MicroProps) {
  const rocks = useMemo(() => {
    const r = rng(seed);
    const list: { t: number; x: number; fall: number }[] = [];
    const gap = Math.max(DODGE.gapMinMs, (DODGE.gapBaseMs * duration) / TUNING.micro.dodge.baseMs);
    for (let t = 300; t < duration - 600; t += gap * (0.6 + r() * 0.8)) list.push({ t, x: 4 + r() * 92, fall: DODGE.fallMinMs + r() * (DODGE.fallMaxMs - DODGE.fallMinMs) });
    return list;
  }, [seed, duration]);
  const [x, setX] = useState(50);
  const [hitAt, setHitAt] = useState<number | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const done = useRef(false);
  const play = usePlay(duration, onDone, () => judgeDodge(hitAt, duration));
  // 当たった瞬間の画で止める（結果を送るのは制限時間が終わってから）
  const elapsed = hitAt ?? play.elapsed;
  const over = hitAt !== null || play.ended;

  const move = (e: PointerEvent) => {
    if (over || !stage.current) return;
    const rect = stage.current.getBoundingClientRect();
    setX(Math.max(4, Math.min(96, ((e.clientX - rect.left) / rect.width) * 100)));
  };

  const PLAYER_Y = 86;
  const visible = rocks
    .map((rk) => ({ ...rk, y: ((elapsed - rk.t) / rk.fall) * 100 }))
    .filter((rk) => rk.y >= -5 && rk.y <= 105);
  if (!over && !done.current && visible.some((rk) => Math.abs(rk.y - PLAYER_Y) < 6 && Math.abs(rk.x - x) < 7)) {
    done.current = true;
    // 描画中に state を変えないよう次のタイミングで反映
    queueMicrotask(() => setHitAt(elapsed));
  }
  return (
    <div className={`micro-stage dodge sc-rain${hitAt !== null ? ' wet' : ''}`} ref={stage} onPointerMove={move} onPointerDown={move}>
      <TimeBar elapsed={elapsed} duration={duration} />
      {visible.map((rk) => (
        <span key={rk.t} className="rock" style={{ left: `${rk.x}%`, top: `${rk.y}%` }}>
          <DropArt />
        </span>
      ))}
      <span className="dodger" style={{ left: `${x}%`, top: `${PLAYER_Y}%` }}>
        <RainCatArt wet={hitAt !== null} />
      </span>
    </div>
  );
}

// サプライズ、風船係（ふくらませろ）：割れる手前で止める（割れる回数は隠れている）
export function Balloon({ seed, duration, onDone }: MicroProps) {
  const limit = useMemo(() => randInt(rng(seed), BALLOON.limitMin, BALLOON.limitMax), [seed]);
  const [taps, setTaps] = useState(0);
  const popped = taps > limit;
  const { elapsed, ended, finish } = usePlay(duration, onDone, () => judgeBalloon(taps, limit, false));

  const pump = () => {
    if (ended) return;
    const next = taps + 1;
    setTaps(next);
    if (next > limit) finish(judgeBalloon(next, limit, true));
  };
  const won = ended && judgeBalloon(taps, limit, true).success;
  return (
    <div className={`micro-stage center-col sc-party${popped ? ' popped' : won ? ' won' : ''}`}>
      <TimeBar elapsed={elapsed} duration={duration} />
      <span className="sc-bunting">
        <BuntingArt />
      </span>
      <button className="balloon" aria-label="風船" onPointerDown={pump} style={{ transform: `scale(${0.5 + Math.min(taps, 30) * 0.05})` }}>
        {popped ? <PopArt /> : <BalloonArt />}
      </button>
      <div className="sc-tally">
        <p className="micro-big small">{taps}</p>
        <button className="btn" onPointerDown={() => finish(judgeBalloon(taps, limit, true))} disabled={ended}>
          ここでストップ
        </button>
      </div>
    </div>
  );
}
