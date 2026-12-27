import { useCallback, useEffect, useState } from 'react';
import { random } from '../../random';
import type { MicroResult } from '../core';
import { TUNING } from '../tuning';
import { CHORE_META } from './chore-logic';
import { LAB_META, type LabMeta } from './logic';
import { LAB_COMPONENTS } from './registry';
import { SCENES } from './story';
import { StoryDiary, StoryList, StoryStage, type DayLog } from './StoryStage';
import { LAB_TUNING } from './tuning';

// 試作を触るためだけの画面。本番のアプリ（App.tsx）からはどこからも読み込まない
const SPEEDS = [
  { value: 1, label: 'ふつう' },
  { value: 1.45, label: 'はやい' },
  { value: TUNING.speed.max, label: '最高速' },
];

// 新しい試作を上に置く（触ってほしいものから目に入るように）
const GROUPS = [
  { title: '家事・日常アクション', metas: CHORE_META },
  { title: '前回の試作', metas: LAB_META },
];

type Play = { group: number; index: number; medley: boolean; round: number; seed: number; cleared: number };
type Story = { index: number; day: boolean; round: number; seed: number; logs: DayLog[] };
type Mode =
  | { kind: 'list' }
  | { kind: 'story'; story: Story }
  | { kind: 'diary'; logs: DayLog[] }
  | { kind: 'play'; play: Play }
  | { kind: 'over'; cleared: number; of: number };

const newSeed = () => Math.floor(random() * 2 ** 31);

export default function Lab() {
  const [speed, setSpeed] = useState(1);
  const [mode, setMode] = useState<Mode>({ kind: 'list' });
  const start = (group: number, index: number, medley: boolean) =>
    setMode({ kind: 'play', play: { group, index, medley, round: 0, seed: newSeed(), cleared: 0 } });

  const startStory = (index: number, day: boolean) => setMode({ kind: 'story', story: { index, day, round: 0, seed: newSeed(), logs: [] } });

  if (mode.kind === 'story') {
    const { story } = mode;
    const next = (log: DayLog) => {
      const logs = [...story.logs, log];
      if (story.index + 1 >= SCENES.length) setMode({ kind: 'diary', logs });
      else setMode({ kind: 'story', story: { ...story, index: story.index + 1, round: story.round + 1, seed: newSeed(), logs } });
    };
    return (
      <main className="practice-main lab">
        <StoryStage
          key={story.round}
          scene={SCENES[story.index]}
          speed={speed}
          seed={story.seed}
          onNext={story.day ? next : undefined}
          onAgain={() => setMode({ kind: 'story', story: { ...story, round: story.round + 1, seed: newSeed() } })}
          onList={() => setMode({ kind: 'list' })}
        />
      </main>
    );
  }
  if (mode.kind === 'play') {
    const { play } = mode;
    const { metas } = GROUPS[play.group];
    const again = () => setMode({ kind: 'play', play: { ...play, round: play.round + 1, seed: newSeed() } });
    const next = (r: MicroResult) => {
      const cleared = play.cleared + (r.success ? 1 : 0);
      if (play.index + 1 >= metas.length) setMode({ kind: 'over', cleared, of: metas.length });
      else setMode({ kind: 'play', play: { ...play, index: play.index + 1, round: play.round + 1, seed: newSeed(), cleared } });
    };
    return (
      <main className="practice-main lab">
        <LabStage
          key={play.round}
          meta={metas[play.index]}
          speed={speed}
          seed={play.seed}
          label={`${play.index + 1}/${metas.length}`}
          onNext={play.medley ? next : undefined}
          onAgain={again}
          onList={() => setMode({ kind: 'list' })}
        />
      </main>
    );
  }
  return (
    <main className="practice-main lab">
      <div className="stack">
        {mode.kind === 'diary' && <StoryDiary logs={mode.logs} />}
        <section className="story-hero">
          <p>試作（本番には入っていません）</p>
          <h1>スキマ時間あるある</h1>
          <div className="lab-speeds" role="group" aria-label="速さ">
            {SPEEDS.map((s) => (
              <button key={s.value} className={`btn small${speed === s.value ? ' primary' : ''}`} aria-pressed={speed === s.value} onClick={() => setSpeed(s.value)}>
                {s.label} ×{s.value}
              </button>
            ))}
          </div>
          <button className="btn primary" onClick={() => startStory(0, true)}>
            朝から寝るまで、つづけて遊ぶ
          </button>
        </section>
        <StoryList onPick={(i) => startStory(i, false)} />
        {/* お題の出し方を見比べられるように、命令形のままの 20 種も残す */}
        <details className="story-old" open={mode.kind === 'over'}>
          <summary>くらべる用：命令形のままの{LAB_META.length + CHORE_META.length}種</summary>
          {mode.kind === 'over' && (
            <p>
              {mode.of}種のうち {mode.cleared}種クリア
            </p>
          )}
        {GROUPS.map((g, gi) => (
          <section key={g.title} className="stack lab-group">
            <h2>{g.title}</h2>
            <button className="btn primary" onClick={() => start(gi, 0, true)}>
              {g.metas.length}種つづけて遊ぶ
            </button>
            <div className="practice-grid">
              {g.metas.map((m, i) => (
                <button key={m.id} className="game-option" onClick={() => start(gi, i, false)}>
                  <span className="game-name">{m.title}</span>
                  <span className="game-meta">{m.hint}</span>
                </button>
              ))}
            </div>
          </section>
        ))}
        </details>
      </div>
    </main>
  );
}

type StageProps = {
  meta: LabMeta;
  speed: number;
  seed: number;
  label: string;
  // 続けて遊ぶときだけ渡す。判定を見せたあと自動で次へ進む
  onNext?: (r: MicroResult) => void;
  onAgain: () => void;
  onList: () => void;
};

// 1 本分：指示 → プレイ → 判定。本番の MicroStage は本番の一覧（MICRO_META）しか引けないので、見た目のクラスだけ借りる
function LabStage({ meta, speed, seed, label, onNext, onAgain, onList }: StageProps) {
  const [phase, setPhase] = useState<'intro' | 'play'>('intro');
  const [result, setResult] = useState<MicroResult | null>(null);
  const Game = LAB_COMPONENTS[meta.id];
  useEffect(() => {
    const id = setTimeout(() => setPhase('play'), TUNING.solo.introMs);
    return () => clearTimeout(id);
  }, []);
  // 親が描き直すたびに制限時間のタイマーが張り直されないよう、同じ関数を渡す
  const done = useCallback((r: MicroResult) => setResult(r), []);
  useEffect(() => {
    if (!result || !onNext) return;
    const id = setTimeout(() => onNext(result), TUNING.stage.verdictMs);
    return () => clearTimeout(id);
    // onNext は描画ごとに変わるが、この部品は 1 本ごとに作り直すので result が出た時点のものでよい
  }, [result]);

  if (phase === 'intro') {
    return (
      <div className="micro-intro">
        <p className="micro-label">{label}</p>
        <p className="micro-title">{meta.title}</p>
        <p className="micro-hint">{meta.hint}</p>
      </div>
    );
  }
  return (
    <div className="stack">
      <div className="micro-play">
        <p className="micro-title-sm">{meta.title}</p>
        <div className="micro-frozen">
          <Game seed={seed} duration={Math.round(LAB_TUNING[meta.id].baseMs / speed)} onDone={done} />
          {result && (
            <div className={`lab-verdict ${result.success ? 'ok' : 'ng'}`} role="status">
              {result.success ? '○ クリア！' : '× ミス！'}
            </div>
          )}
        </div>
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
