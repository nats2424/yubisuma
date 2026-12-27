import type { MouseEvent } from 'react';
import { GAME_LIST } from '../games/registry';
import type { GameDef } from '../games/types';
import GameIcon from './GameIcon';

// 場面の札。「いつ遊ぶか」で選べるようにする表示だけの分類なので、GameDef の型は変えずに画面側で持つ（GameIcon と同じ考え方）。
// ここに書いた順に一覧へ並ぶ
const SCENES = [
  { key: 'wait', label: '待ち時間に', games: ['reaction', 'rush', 'quiz'] },
  { key: 'talk', label: 'おしゃべり', games: ['wordwolf', 'majority'] },
  { key: 'long', label: 'じっくり', games: ['daifugo'] },
] as const;
type Scene = (typeof SCENES)[number];
type Entry = { game: GameDef; scene?: Scene };

// 同じ場面が隣り合うように並べる。表に無いゲーム（あとから足したもの）は、札なしで最後に必ず出す（一覧から漏れないように）
const ENTRIES: Entry[] = (() => {
  const listed: Entry[] = SCENES.flatMap((scene) =>
    scene.games.flatMap((id) => {
      const game = GAME_LIST.find((g) => g.id === id);
      return game ? [{ game, scene }] : [];
    }),
  );
  const done = new Set(listed.map((e) => e.game.id));
  return [...listed, ...GAME_LIST.filter((g) => !done.has(g.id)).map((game) => ({ game }))];
})();

// 人数と時間。数字だけを見て選べるように、文字の代わりに人と時計の印を付ける（読み上げには言葉で伝える）
export function GameFacts({ game: g }: { game: GameDef }) {
  return (
    <span className="facts">
      <span className="fact">
        <svg viewBox="0 0 16 16" aria-hidden focusable="false">
          <circle cx="8" cy="4.6" r="3.4" fill="currentColor" />
          <path d="M1.4 15C1.4 6.9 14.6 6.9 14.6 15Z" fill="currentColor" />
        </svg>
        <span className="vh">人数</span>
        {g.minPlayers === g.maxPlayers ? g.minPlayers : `${g.minPlayers}〜${g.maxPlayers}`}人
      </span>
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

export default function HomeGames({ onPick }: { onPick: (game: GameDef, e: MouseEvent<HTMLButtonElement>) => void }) {
  return (
    <section className="home-games" aria-labelledby="home-games-title">
      <header>
        <h2 id="home-games-title">遊べるゲーム</h2>
        <p>押すとそのゲームで遊べます</p>
      </header>
      <ul>
        {ENTRIES.map(({ game: g, scene }) => (
          <li key={g.id}>
            <button className={`game-tile${scene ? ` scene-${scene.key}` : ''}`} aria-haspopup="dialog" onClick={(e) => onPick(g, e)}>
              <span className="tile-art">
                <GameIcon id={g.id} emoji={g.emoji} size={40} />
              </span>
              {scene && <span className="tile-scene">{scene.label}</span>}
              <span className="tile-name">{g.name}</span>
              <span className="tile-tagline">{g.tagline}</span>
              <GameFacts game={g} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
