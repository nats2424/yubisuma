import { useState } from 'react';
import { PlayerName } from '../../components/cpu';
import { Panel } from '../../components/ui';
import Hearts from '../micro/Hearts';
import MicroStage from '../micro/MicroStage';
import { SceneEnding } from '../micro/SceneFrame';
import StageTrack from '../micro/StageTrack';
import { microMeta, speedForStage, type PlayResult } from '../micro/core';
import type { GameViewProps } from '../types';
import { alive, ranking, stageKind, type RushAction, type RushState } from './logic';

const KIND_NOTE = {
  heal: '❤️ 回復チャンス：クリアでライフ+1',
  duel: '⚔️ 勝負：1位以外のライフ-1',
} as const;

export default function RushView({ state: s, me, players, send, now }: GameViewProps<RushState, RushAction>) {
  // 自分の画面で起きた結果。失敗の理由はホストに送らないので、ステージ結果でも同じ結末を出すためにここで覚えておく
  const [played, setPlayed] = useState<{ seed: number; result: PlayResult } | null>(null);
  const startLives = s.startLives;
  const meAlive = s.lives[me] > 0;
  const rank = ranking(s);

  if (s.phase === 'over') {
    const top = s.cleared[rank[0]];
    return (
      <Panel title="ゲームオーバー">
        <ol className="ranking">
          {rank.map((id) => (
            <li key={id} className={[s.cleared[id] === top ? 'first' : '', id === me ? 'me' : ''].filter(Boolean).join(' ')}>
              <span>
                {s.cleared[id] === top && top > 0 && '🏆 '}
                <PlayerName players={players} id={id} />
              </span>
              {/* おためし（.trial）では 360px に 4 人を収めるため「クリア」を省き、下の注記で補う。本物の部屋の見た目は変えない */}
              <span className="mono">
                {s.cleared[id]}ステージ<span className="rush-clear-word"> クリア</span>
              </span>
            </li>
          ))}
        </ol>
        <p className="hint trial-only">クリアしたステージ数の順。</p>
      </Panel>
    );
  }

  const nextKind = stageKind(s.stage + 1, alive(s).length);
  const failed = s.lastFailed.includes(me);
  const scene = microMeta(s.round.microId).scene;
  // ホストに届いた成否と食い違うとき（締め切りに間に合わなかったなど）は、ふつうの「ミス！」に戻す
  const ending = scene && meAlive && played?.seed === s.round.seed && played.result.success === !failed ? { scene, result: played.result } : null;
  const speedUp = s.stage > 1 && speedForStage(s.stage) > speedForStage(s.stage - 1);
  return (
    <div className="stack">
      <div className="rush-header">
        <span className="stage-wrap">
          <span className="stage-no">STAGE {s.stage}</span>
          <StageTrack stage={s.stage} />
        </span>
        {s.order.includes(me) && <Hearts lives={s.lives[me] ?? 0} max={startLives} />}
      </div>

      {s.phase === 'play' && s.kind !== 'normal' && <p className={`rush-kind ${s.kind}`}>{KIND_NOTE[s.kind]}</p>}

      {s.phase === 'play' ? (
        <MicroStage
          round={s.round}
          playing={meAlive}
          now={now}
          existing={s.round.results[me]}
          label={speedUp ? 'SPEED UP!' : `STAGE ${s.stage}`}
          waitingMessage={alive(s).length > 1 ? 'みんなを待っています' : ''}
          missNote="ライフが1つ減った"
          onSubmit={(result) => {
            setPlayed({ seed: s.round.seed, result });
            send({ type: 'submit', result: { score: result.score, success: result.success } });
          }}
        />
      ) : (
        <div className={`micro-intro ${failed ? 'ng' : meAlive ? 'ok' : ''}`}>
          {ending ? (
            <SceneEnding {...ending} />
          ) : (
            <p className="micro-title">{failed ? (meAlive ? 'ミス！' : 'ゲームオーバー') : meAlive ? 'クリア！' : '観戦中'}</p>
          )}
          {s.lastHealed.includes(me) && <p className="rush-event heal">❤️ ライフ+1</p>}
          {s.lastHit.includes(me) && <p className="rush-event hit">⚔️ ライフ-1（1位に削られた）</p>}
          {s.lastWinners.length > 0 && (
            <p className="rush-event duel">
              ⚔️ 1位：
              {s.lastWinners.map((id, i) => (
                <span key={id}>
                  {i > 0 && '・'}
                  <PlayerName players={players} id={id} />
                </span>
              ))}
              {s.lastHit.length > 0 ? ' がみんなのライフを1削った' : '（削られた人はいない）'}
            </p>
          )}
          <p className="micro-hint">残り {alive(s).length}人</p>
          {/* 押して進める画面だと誤解されないよう、待てば次へ進むことを書く（次のステージの前に 3・2・1 が出る） */}
          {alive(s).length > 0 && (
            <p className="micro-hint rush-next">
              まもなく STAGE {s.stage + 1}
              {nextKind !== 'normal' && `（${nextKind === 'heal' ? '❤️ 回復' : '⚔️ 勝負'}）`}（自動で進みます）
            </p>
          )}
        </div>
      )}

      <Panel title={`残り ${alive(s).length}人`}>
        <ul className="tally">
          {rank.map((id) => (
            <li key={id} className={[s.lives[id] > 0 ? '' : 'out', id === me ? 'me' : ''].filter(Boolean).join(' ')}>
              <span>
                <PlayerName players={players} id={id} />
                {s.phase === 'result' && s.lastFailed.includes(id) && <span className="tag bad">ミス</span>}
                {s.phase === 'result' && s.lastHit.includes(id) && <span className="tag bad">-1</span>}
                {s.phase === 'result' && s.lastHealed.includes(id) && <span className="tag good">+1</span>}
                {s.phase === 'play' && s.lives[id] > 0 && id in s.round.results && <span className="tag good">済</span>}
              </span>
              <Hearts lives={s.lives[id]} max={startLives} />
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
