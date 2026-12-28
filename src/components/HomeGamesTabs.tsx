import { useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { GAME_LIST } from '../games/registry';
import { groupByTime } from '../games/timeBand';
import type { GameDef } from '../games/types';
import GameIcon from './GameIcon';
import GameScene from './GameScene';
import { GameFacts } from './HomeGames';

// 案 2（Issue #70。?home=b のときだけ）：時間のタブ＋遊んでいる場面の絵つきカード。
// PO が選んだあと、選ばれなかった方を消す。案 1 に決まったら、このファイルと GameScene.tsx、styles.css の「案 2」のかたまり、Home.tsx の分岐を消す
const BANDS = groupByTime(GAME_LIST);

const tabId = (key: string) => `time-tab-${key}`;
const panelId = (key: string) => `time-panel-${key}`;

export default function HomeGamesTabs({ onPick }: { onPick: (game: GameDef, e: MouseEvent<HTMLButtonElement>) => void }) {
  const [current, setCurrent] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  // 矢印キーで動いたらそのまま開く（中身は手元にあり、待ち時間がないため）。端まで行ったら反対側へ回る
  const onKeyDown = (e: KeyboardEvent) => {
    const last = BANDS.length - 1;
    const next = {
      ArrowRight: current === last ? 0 : current + 1,
      ArrowLeft: current === 0 ? last : current - 1,
      Home: 0,
      End: last,
    }[e.key];
    // Alt+← はブラウザの「戻る」なので、修飾キー付きは取らない
    if (next === undefined || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    setCurrent(next);
    tabs.current[next]?.focus();
  };

  return (
    <section className="home-games" aria-labelledby="home-games-title">
      <h2 id="home-games-title">いま、何分ある？</h2>
      <div className="time-tabs" role="tablist" aria-labelledby="home-games-title" onKeyDown={onKeyDown}>
        {BANDS.map((band, i) => (
          <button
            key={band.key}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            id={tabId(band.key)}
            className={`time-tab time-${band.key}`}
            role="tab"
            aria-selected={i === current}
            aria-controls={panelId(band.key)}
            tabIndex={i === current ? 0 : -1}
            onClick={() => setCurrent(i)}
          >
            <span className="time-tab-label">{band.label}</span>
            {/* 開く前でも中身の見当がつくように、入っているゲームのアイコンを見せる（読み上げには本数で伝える） */}
            <span className="time-tab-icons" aria-hidden>
              {band.games.map((g) => (
                <GameIcon key={g.id} id={g.id} emoji={g.emoji} size={22} />
              ))}
            </span>
            <span className="vh">ゲーム{band.games.length}本</span>
          </button>
        ))}
      </div>
      <div className="time-panels">
        {BANDS.map((band, i) => (
          <div
            key={band.key}
            id={panelId(band.key)}
            className={i === current ? 'time-panel' : 'time-panel off'}
            role="tabpanel"
            aria-labelledby={tabId(band.key)}
          >
            {band.games.map((g) => (
              <button key={g.id} className="scene-card" aria-haspopup="dialog" onClick={(e) => onPick(g, e)}>
                <span className="scene">
                  <GameScene game={g} />
                </span>
                <span className="scene-text">
                  <span className="scene-name">{g.name}</span>
                  <span className="scene-summary">{g.summary}</span>
                  <GameFacts game={g} />
                </span>
              </button>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
