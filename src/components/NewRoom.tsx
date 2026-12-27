import { useState, type FormEvent } from 'react';
import { goHome, goRoom } from '../App';
import { GAMES } from '../games/registry';
import { generateRoomCode, getSavedName, NAME_MAX, saveName } from '../lib/identity';
import { recordingConfig } from '../lib/recording';
import { isOnlineMode } from '../lib/transport';
import { isTrialGame } from '../room/trialRoom';
import GameIcon from './GameIcon';
import { Brand, DemoBanner } from './Layout';
import { Panel } from './ui';

// #/new/<id>：動画などのリンクから来た人が、そのゲームを選んだ状態で部屋を作る画面。
// 開いただけでは部屋を作らない（リンクを開くたびに空の部屋ができ、名前も聞けないため）
export default function NewRoom({ gameId }: { gameId: string }) {
  // gameId は parseRoute が登録済みの ID に絞っている
  const def = GAMES[gameId];
  const [name, setName] = useState(() => recordingConfig()?.name ?? getSavedName());
  const [error, setError] = useState('');

  const create = (e: FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) {
      setError('ニックネームを入力してください');
      return;
    }
    saveName(n);
    goRoom(generateRoomCode(), true, gameId);
  };

  return (
    <div className="page">
      <header className="topbar">
        <Brand />
        <button className="btn small ghost" onClick={goHome}>
          トップへ
        </button>
      </header>
      {!isOnlineMode && <DemoBanner />}
      <main className="practice-main">
        <div className="stack">
          <Panel title="このゲームで遊ぶ">
            <div className="now-head">
              <GameIcon id={def.id} emoji={def.emoji} size={56} />
              <div>
                <h3>{def.name}</h3>
                <p className="lead-sm">
                  {def.minPlayers}〜{def.maxPlayers}人 · {def.minutes}
                </p>
              </div>
            </div>
            <p className="one-liner">{def.oneLiner}</p>
            <form className="stack" onSubmit={create}>
              <label className="field">
                <span className="label">ニックネーム</span>
                <input
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setError('');
                  }}
                  maxLength={NAME_MAX}
                  placeholder={`${NAME_MAX}文字まで`}
                  autoComplete="nickname"
                />
              </label>
              {/* 灰色で止めず、押したときに足りないものを伝える（トップの「部屋を作る」と同じ） */}
              <button className="btn primary block" type="submit">
                部屋を作る
              </button>
              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}
            </form>
            {/* 動画から来た人の多くはひとりで見ているので、人数が要ることを部屋を作る前に伝える */}
            <p className="hint">
              {def.minPlayers > 1 && `${def.minPlayers}人そろうと始められます。`}
              友達は、部屋のQRかURLから登録なしで入れます。
            </p>
          </Panel>
          <SoloLink gameId={gameId} />
        </div>
      </main>
    </div>
  );
}

// いまひとりの人の行き先。CPU と試せるゲームは同じゲームへ、試せないゲームはひとり用のミニゲームへ
function SoloLink({ gameId }: { gameId: string }) {
  const trial = isTrialGame(gameId);
  // href には固定の文字列しか入れない決まり（security-static.test.ts）なので、ボタンにしてハッシュだけを変える
  const go = () => {
    location.hash = trial ? `#/trial/${gameId}` : '#/practice';
  };
  return (
    <button className="practice-card" type="button" onClick={go}>
      <span>
        {trial ? 'いまひとりなら、CPU と遊ぶ' : 'いまひとりなら、ミニゲームに挑戦'}
        <small>{trial ? '同じゲームをすぐ試せます' : 'このゲームとは別の、数秒で終わる遊びです'}</small>
      </span>
      <span className="practice-arrow" aria-hidden>
        →
      </span>
    </button>
  );
}
