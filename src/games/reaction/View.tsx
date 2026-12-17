import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PlayerName } from '../../components/cpu';
import { Panel, Spectating } from '../../components/ui';
import type { GamePlayer, GameViewProps } from '../types';
import {
  PENALTY_MS,
  ROUNDS,
  roundRanking,
  totalRanking,
  totals,
  type Outcome,
  type ReactionAction,
  type ReactionState,
} from './logic';

const fmt = (o: Outcome | undefined) =>
  o === undefined ? '—' : o === 'foul' ? 'フライング' : o === 'miss' ? '押し忘れ' : `${o}ms`;

// 名前を「・」でつないで並べる（おためしでは CPU の札も付く。本物の部屋では今までどおりの文字列）
function NameList({ players, ids }: { players: GamePlayer[]; ids: string[] }) {
  return (
    <>
      {ids.map((id, i) => (
        <Fragment key={id}>
          {i > 0 && '・'}
          <PlayerName players={players} id={id} bare />
        </Fragment>
      ))}
    </>
  );
}

// 今どのラウンドかを点で見せる（終わったラウンドは塗り、今のラウンドは大きく）
function RoundDots({ round }: { round: number }) {
  return (
    <span className="reaction-dots" aria-hidden="true">
      {Array.from({ length: ROUNDS }, (_, i) => (
        <span key={i} className={i < round - 1 ? 'done' : i === round - 1 ? 'now' : ''} />
      ))}
    </span>
  );
}

// 次へ進むまでの残り秒（切り上げ）。遅延で 0 以下になっても「1」で止める（0 は「もう押せる」と誤解されるため）
const secondsLeft = (until: number, t: number) => Math.max(1, Math.ceil((until - t) / 1000));

// ready・result の間だけ細かく再描画してカウントダウンを進める（go の計測中に余計な描画をしない）
function useCountdownTick(active: boolean) {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setTick((t) => t + 1), 100);
    return () => clearInterval(id);
  }, [active]);
}

// 大きな「3・2・1」。数字が変わるたびに key で付け直して、弾むアニメーションをやり直す
function BigCount({ sec, className = '' }: { sec: number; className?: string }) {
  return (
    <span className={`reaction-count ${className}`} key={sec} aria-label={`あと${sec}秒`}>
      {sec}
    </span>
  );
}

// ラウンドごとの結果。対面で画面を見せ合って盛り上がれるよう、1 位を大きく真ん中に出す
function RoundResult({
  s,
  me,
  players,
  playing,
  total,
  t,
}: {
  s: ReactionState;
  me: string;
  players: GamePlayer[];
  playing: boolean;
  total: Record<string, number>;
  t: number;
}) {
  // 順位付け（同タイムは同順位・フライングと押し忘れは順位なし）は logic.ts の純粋関数に任せる
  const rows = roundRanking(s);
  const winners = rows.filter((r) => r.rank === 1).map((r) => r.id);
  const best = winners.length > 0 ? s.current[winners[0]] : undefined;
  const mine = s.current[me];
  const myRank = rows.find((r) => r.id === me)?.rank ?? null;
  const fouls = rows.filter((r) => r.outcome === 'foul').map((r) => r.id);
  const misses = rows.filter((r) => r.outcome === 'miss').map((r) => r.id);
  const last = s.round >= ROUNDS;

  return (
    <section className="reaction-result" aria-live="polite">
      <p className="reaction-result-label">
        ROUND {s.round} の結果
        <span className="reaction-result-of"> / 全{ROUNDS}</span>
      </p>

      {winners.length > 0 ? (
        <div className="reaction-winner">
          <span className="reaction-winner-badge">🏆 1位</span>
          <span className="reaction-winner-name">
            <NameList players={players} ids={winners} />
          </span>
          <span className="reaction-winner-time">{fmt(best)}</span>
        </div>
      ) : (
        <div className="reaction-winner none">
          <span className="reaction-winner-name">全員ノーカウント</span>
        </div>
      )}

      {playing && (
        <p className={`reaction-mine${typeof mine === 'number' ? '' : ' bad'}`}>
          <span>あなた</span>
          <b className="mono">{fmt(mine)}</b>
          {myRank !== null && <b className="reaction-mine-rank">{myRank}位</b>}
        </p>
      )}

      <ol className="reaction-round-list">
        {rows.map(({ id, rank: r, outcome: o }) => {
          const cls = [r === 1 ? 'first' : '', typeof o === 'number' ? '' : 'out', id === me ? 'me' : '']
            .filter(Boolean)
            .join(' ');
          return (
            <li key={id} className={cls}>
              <span className="reaction-rank">{r ?? '×'}</span>
              <span className="reaction-name">
                <PlayerName players={players} id={id} />
              </span>
              <span className="reaction-time mono">
                {fmt(o)}
                <span className="reaction-total">計{total[id]}ms</span>
              </span>
            </li>
          );
        })}
      </ol>

      {(fouls.length > 0 || misses.length > 0) && (
        <p className="hint reaction-penalty">
          {fouls.length > 0 && <span>フライング：<NameList players={players} ids={fouls} /></span>}
          {misses.length > 0 && <span>押し忘れ：<NameList players={players} ids={misses} /></span>}
          <span>（{PENALTY_MS}ms 扱い）</span>
        </p>
      )}
      {/* 次へ進むまでの残り秒。「押して進める画面」ではなく、待てば自動で進むことを伝える */}
      <p className="reaction-next">
        <span>{last ? '最終結果まで' : `ROUND ${s.round + 1} まで`}</span>
        <BigCount sec={secondsLeft(s.until, t)} className="small" />
      </p>
    </section>
  );
}

export default function ReactionView({ state: s, me, players, send, now }: GameViewProps<ReactionState, ReactionAction>) {
  const goSeenAt = useRef<number | null>(null);
  useCountdownTick(s.phase === 'ready' || s.phase === 'result');
  const t = now();
  const playing = s.order.includes(me);
  const mine = s.current[me];

  // 「押せ！」が画面に出た瞬間を自分の端末の時計で記録する（通信遅延の影響を受けない）
  useLayoutEffect(() => {
    goSeenAt.current = s.phase === 'go' ? performance.now() : null;
  }, [s.phase, s.round]);

  const onTap = () => {
    if (!playing || mine !== undefined) return;
    if (s.phase === 'go' && goSeenAt.current !== null) {
      send({ type: 'tap', ms: performance.now() - goSeenAt.current });
    } else if (s.phase === 'wait') {
      // ready（カウントダウン中）のタップは送らない。押して進める画面だと思って触っただけでフライングにしないため
      send({ type: 'early' });
    }
  };

  const total = totals(s);
  const ranking = totalRanking(s);

  if (s.phase === 'over') {
    return (
      <Panel title="最終結果">
        <ol className="ranking">
          {ranking.map((id, i) => (
            <li key={id} className={[i === 0 ? 'first' : '', id === me ? 'me' : ''].filter(Boolean).join(' ')}>
              <span>
                {i === 0 && '🏆 '}
                <PlayerName players={players} id={id} />
              </span>
              <span className="mono">{total[id]}ms</span>
            </li>
          ))}
        </ol>
        <p className="hint">{ROUNDS}回の反応時間の合計。フライング・押し忘れは{PENALTY_MS}ms扱い。</p>
      </Panel>
    );
  }

  // ラウンドの結果は押すパッドを出さず、画面の真ん中に大きく出す（誤タップもしない）
  if (s.phase === 'result') {
    return <RoundResult s={s} me={me} players={players} playing={playing} total={total} t={t} />;
  }

  const padState = s.phase === 'go' ? 'go' : s.phase === 'wait' ? 'wait' : 'ready';
  const padText =
    mine === 'foul'
      ? 'フライング！'
      : typeof mine === 'number'
        ? `${mine}ms`
        : s.phase === 'wait'
          ? '待って…'
          : '押せ！';
  // 'ready' は次のラウンドの区切り。押す場所ではなく「3・2・1」のカウントダウンだけを見せる
  const showReady = s.phase === 'ready' && mine === undefined;
  const readySec = secondsLeft(s.until, t);

  return (
    <div className="stack">
      {playing ? (
        <button
          className={`reaction-pad ${padState}${mine !== undefined ? ' done' : ''}`}
          onPointerDown={onTap}
          aria-disabled={s.phase === 'ready' || mine !== undefined}
        >
          <span className="reaction-round">
            {s.round}/{ROUNDS}
          </span>
          {showReady ? (
            <>
              <span className="reaction-sub">
                {s.round === 1 ? 'まもなくスタート' : `ROUND ${s.round}`}
                <span className="reaction-sub-of"> / 全{ROUNDS}ラウンド</span>
              </span>
              <BigCount sec={readySec} />
              <RoundDots round={s.round} />
              <span className="reaction-hold">まだ押さないで</span>
              <span className="reaction-sub small">赤の画面が緑になったらタップ</span>
            </>
          ) : (
            <span className="reaction-text">{padText}</span>
          )}
          {s.phase === 'wait' && mine === undefined && <span className="reaction-cue">緑になったらタップ！</span>}
        </button>
      ) : (
        <>
          {s.phase === 'ready' && (
            <p className="reaction-result-label">
              ROUND {s.round}
              <span className="reaction-result-of"> / 全{ROUNDS}</span>
              <BigCount sec={readySec} className="small" />
            </p>
          )}
          <Spectating />
        </>
      )}

      <Panel title="途中経過">
        <ul className="tally">
          {ranking.map((id) => (
            <li key={id} className={id === me ? 'me' : ''}>
              <span>
                <PlayerName players={players} id={id} />
              </span>
              <span className="mono">
                {id in s.current ? fmt(s.current[id]) : ''}
                <span className="muted"> 計{total[id]}ms</span>
              </span>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
