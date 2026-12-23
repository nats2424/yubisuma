import { useEffect, useRef, useState } from 'react';
import { Countdown, Panel, Spectating, nameOf } from '../../components/ui';
import type { GameViewProps } from '../types';
import { communityStatsEnabled, getMajorityStats, reportMajority } from '../../lib/communityStats';
import { reportFor, sharePercent, type TopicStat } from './community';
import { type Choice, type MajorityAction, type MajorityState } from './logic';

export default function MajorityView({ state: s, me, players, send, now, isHost, shareStats }: GameViewProps<MajorityState, MajorityAction>) {
  const q = s.questions[s.round - 1];
  const playing = s.order.includes(me);
  const mine = s.answers[me];
  // みんなの傾向（匿名集計）。失敗・未設定・基準未満のときは何も出さず、遊びには影響しない
  const [stats, setStats] = useState<Record<string, TopicStat>>({});
  useEffect(() => {
    if (!communityStatsEnabled()) return;
    let alive = true;
    void getMajorityStats(s.questions.map((x) => x.q)).then((r) => alive && setStats(r));
    return () => {
      alive = false;
    };
  }, [s.questions]);
  // 報告はホスト端末だけが、ラウンドごとに 1 回（再描画・ホスト交代で二重に送らない）
  const reported = useRef(new Set<number>());
  useEffect(() => {
    if (!shareStats || !isHost || s.phase !== 'reveal' || reported.current.has(s.round)) return;
    reported.current.add(s.round);
    const r = reportFor(s);
    if (r) reportMajority(r);
  }, [shareStats, isHost, s]);
  const share = s.phase === 'reveal' ? sharePercent(stats[q.q] ?? { a: 0, b: 0, reports: 0 }) : null;
  const ranking = [...s.order].sort((a, b) => s.scores[b] - s.scores[a]);

  if (s.phase === 'over') {
    const top = s.scores[ranking[0]];
    return (
      <Panel title="最終結果">
        <ol className="ranking">
          {ranking.map((id) => (
            <li key={id} className={s.scores[id] === top ? 'first' : ''}>
              <span>
                {s.scores[id] === top && '🏆 '}
                {nameOf(players, id)}
              </span>
              <span className="mono">{s.scores[id]}pt</span>
            </li>
          ))}
        </ol>
        <p className="hint">多数派を当てるほど「世間の感覚」に近い人です。</p>
      </Panel>
    );
  }

  const names = (c: Choice) =>
    s.order.filter((id) => s.answers[id] === c).map((id) => nameOf(players, id));

  return (
    <div className="stack">
      <Panel
        title={`Q${s.round}/${s.rounds}`}
        aside={
          s.phase === 'answer' ? (
            <Countdown until={s.until} now={now} label="残り" />
          ) : (
            <span className="pill">{s.majority ? '多数派に+1pt' : '同数のためポイントなし'}</span>
          )
        }
      >
        <p className="question">{q.q}</p>
        <p className="hint">みんなが選びそうな方を選ぼう。多数派になれば得点。</p>
        <div className="ab">
          {(['a', 'b'] as const).map((c) => {
            const label = c === 'a' ? q.a : q.b;
            const isMajority = s.phase === 'reveal' && s.majority === c;
            return (
              <button
                key={c}
                className={`ab-option${mine === c ? ' selected' : ''}${isMajority ? ' majority' : ''}`}
                disabled={!playing || s.phase !== 'answer'}
                onClick={() => send({ type: 'answer', choice: c })}
              >
                <span className="ab-label">{label}</span>
                {s.phase === 'reveal' && (
                  <span className="ab-count">
                    {names(c).length}人<small>{names(c).join('、')}</small>
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {share && (
          <p className="hint">
            SUKIMA で遊んだ人の傾向：{q.a} {share.a}% ／ {q.b} {share.b}%
          </p>
        )}
        {s.phase === 'answer' && (
          <p className="notice">
            回答 {Object.keys(s.answers).length}/{s.order.length}
            {mine && '（変更できます）'}
          </p>
        )}
        {s.phase === 'reveal' && playing && (
          <button className="btn primary" onClick={() => send({ type: 'next' })}>
            {s.round >= s.rounds ? '結果を見る' : '次の質問へ'}
          </button>
        )}
      </Panel>
      {!playing && <Spectating />}
      <Panel title="スコア">
        <ul className="tally">
          {ranking.map((id) => (
            <li key={id}>
              <span>{nameOf(players, id)}</span>
              <span className="mono">{s.scores[id]}pt</span>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
