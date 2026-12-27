import { useCallback, useEffect, useState } from 'react';
import type { LabResult } from './hooks';
import { LAB_COMPONENTS } from './registry';
import { beats, endingOf, SCENES, tategaki, toneOf, type Scene } from './story';
import { PanelArt } from './story-art';
import { LAB_TUNING, STORY_TUNING } from './tuning';

// 場面 1 つの記録。1 日の終わりに日記として並べる
export type DayLog = { clock: string; ending: string; success: boolean };

type StageProps = {
  scene: Scene;
  speed: number;
  seed: number;
  // つづけて遊ぶときだけ渡す。結末を見せたあと自動で次の場面へ進む
  onNext?: (log: DayLog) => void;
  onAgain: () => void;
  onList: () => void;
};

// 1 場面：場面の一言 → ゲーム → 場面の結末。枠の大きさは変えず、同じコマの中で話が進むように見せる
export function StoryStage({ scene, speed, seed, onNext, onAgain, onList }: StageProps) {
  const [playing, setPlaying] = useState(false);
  const [result, setResult] = useState<LabResult | null>(null);
  const Game = LAB_COMPONENTS[scene.id];
  useEffect(() => {
    const id = setTimeout(() => setPlaying(true), STORY_TUNING.introMs);
    return () => clearTimeout(id);
  }, []);
  // 親が描き直すたびに制限時間のタイマーが張り直されないよう、同じ関数を渡す
  const done = useCallback((r: LabResult) => setResult(r), []);
  useEffect(() => {
    if (!result || !onNext) return;
    const id = setTimeout(() => onNext({ clock: scene.clock, ending: endingOf(scene, result), success: result.success }), STORY_TUNING.endingMs);
    return () => clearTimeout(id);
    // onNext は描画ごとに変わるが、この部品は 1 場面ごとに作り直すので result が出た時点のものでよい
  }, [result]);
  const [first, second] = beats(scene.line);

  return (
    <div className="stack">
      <div className={`story story-${toneOf(scene.clock)}`}>
        <p className="story-cap">
          <b>{scene.clock}</b>
          {scene.place}
        </p>
        {playing ? (
          <Game seed={seed} duration={Math.round(LAB_TUNING[scene.id].baseMs / speed)} onDone={done} story />
        ) : (
          <div className="story-panel">
            <span className="story-art">
              <PanelArt id={scene.id} />
            </span>
            <p className="story-line" aria-label={scene.line}>
              <span>{tategaki(first)}</span>
              <span>{tategaki(second)}</span>
            </p>
          </div>
        )}
        {/* コマの下の字幕。遊び方 → 結末の順に入れ替わる */}
        {result ? <Ending scene={scene} result={result} /> : <p className="story-how">{scene.how}</p>}
      </div>
      {result && !onNext && (
        <div className="row practice-actions">
          <button className="btn primary" onClick={onAgain}>
            もう一度
          </button>
          <button className="btn" onClick={onList}>
            一覧へ
          </button>
        </div>
      )}
    </div>
  );
}

const Tag = ({ success }: { success: boolean }) => <i className={`story-tag ${success ? 'ok' : 'ng'}`}>{success ? 'セーフ' : 'あるある'}</i>;

function Ending({ scene, result }: { scene: Scene; result: LabResult }) {
  const [first, second] = beats(endingOf(scene, result));
  return (
    <p className={`story-ending ${result.success ? 'ok' : 'ng'}`} role="status">
      <Tag success={result.success} />
      <span>{first}</span>
      {/* 「電車、」のあとに間を置いてから落とす */}
      <span className="story-punch" style={{ animationDelay: `${STORY_TUNING.beatMs}ms` }}>
        {second}
      </span>
    </p>
  );
}

// つづけて遊び終えたあと。クリア数の代わりに、その日の出来事を日記として見せる
export function StoryDiary({ logs }: { logs: DayLog[] }) {
  return (
    <section className="story-diary">
      <h2>きょうのスキマ時間</h2>
      <p>あるある {logs.filter((l) => !l.success).length}回</p>
      <ol>
        {logs.map((l) => (
          <li key={l.clock}>
            <b>{l.clock}</b>
            <span>
              {beats(l.ending).map((b) => (
                <i key={b}>{b}</i>
              ))}
            </span>
            <Tag success={l.success} />
          </li>
        ))}
      </ol>
    </section>
  );
}

export function StoryList({ onPick }: { onPick: (index: number) => void }) {
  return (
    <ul className="story-list">
      {SCENES.map((s, i) => (
        <li key={s.id}>
          <button onClick={() => onPick(i)}>
            <span className={`story-thumb story-${toneOf(s.clock)}`}>
              <PanelArt id={s.id} />
            </span>
            <span>
              <small>
                {s.clock}　{s.place}
              </small>
              <b>{s.line}</b>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
