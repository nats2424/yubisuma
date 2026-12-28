import type { MouseEvent } from 'react';
import { GAME_LIST } from '../games/registry';
import { groupByTime } from '../games/timeBand';
import type { GameDef } from '../games/types';
import GameIcon from './GameIcon';

const BANDS = groupByTime(GAME_LIST);

// 人数。数字だけを見て選べるように、文字の代わりに人の印を付ける（読み上げには言葉で伝える）
function PlayersFact({ game: g }: { game: GameDef }) {
  return (
    <span className="fact">
      <svg viewBox="0 0 16 16" aria-hidden focusable="false">
        <circle cx="8" cy="4.6" r="3.4" fill="currentColor" />
        <path d="M1.4 15C1.4 6.9 14.6 6.9 14.6 15Z" fill="currentColor" />
      </svg>
      <span className="vh">人数</span>
      {g.minPlayers === g.maxPlayers ? g.minPlayers : `${g.minPlayers}〜${g.maxPlayers}`}人
    </span>
  );
}

// 人数と、そのゲームの正確な時間（シートで使う。一覧では時間の帯があるので、行には人数だけを出す）
export function GameFacts({ game: g }: { game: GameDef }) {
  return (
    <span className="facts">
      <PlayersFact game={g} />
      <span className="fact">
        <svg viewBox="0 0 16 16" aria-hidden focusable="false">
          <circle cx="8" cy="8" r="6.6" fill="none" stroke="currentColor" strokeWidth="2.2" />
          <path d="M8 4.3V8.4L10.7 10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <span className="vh">時間</span>
        {g.minutes}
      </span>
    </span>
  );
}

// 時刻表のような一覧。隙間時間に選ぶ人が最初に決めるのは「何分あるか」なので、時間ごとに 1 枚のカードにまとめる。
// タブにしないのは、ほかの時間のゲームが隠れて「何があるか」が一目で分からなくなるため
export default function HomeGames({ onPick }: { onPick: (game: GameDef, e: MouseEvent<HTMLButtonElement>) => void }) {
  return (
    <section className="home-games" aria-labelledby="home-games-title">
      <h2 id="home-games-title">いま、何分ある？</h2>
      {BANDS.map((band) => (
        <section key={band.key} className={`time-card time-${band.key}`} aria-labelledby={`time-${band.key}`}>
          <h3 id={`time-${band.key}`}>{band.label}</h3>
          <ul>
            {band.games.map((g) => (
              <li key={g.id}>
                <button className="game-row" aria-haspopup="dialog" onClick={(e) => onPick(g, e)}>
                  <GameIcon id={g.id} emoji={g.emoji} size={32} />
                  <span className="row-text">
                    <span className="row-name">{g.name}</span>
                    <span className="row-tagline">{g.tagline}</span>
                  </span>
                  <PlayersFact game={g} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </section>
  );
}
