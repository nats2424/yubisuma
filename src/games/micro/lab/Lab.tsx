import { useCallback, useEffect, useState } from 'react';
import { random } from '../../random';
import type { MicroResult } from '../core';
import { TUNING } from '../tuning';
import { LAB_META, type LabMeta } from './logic';
import { LAB_COMPONENTS } from './registry';
import { LAB_TUNING } from './tuning';

// 試作を触るためだけの画面。本番のアプリ（App.tsx）からはどこからも読み込まない
const SPEEDS = [
  { value: 1, label: 'ふつう' },
  { value: 1.45, label: 'はやい' },
  { value: TUNING.speed.max, label: '最高速' },
];

type Play = { index: number; medley: boolean; round: number; seed: number; cleared: number };
type Mode = { kind: 'list' } | { kind: 'play'; play: Play } | { kind: 'over'; cleared: number };

const newSeed = () => Math.floor(random() * 2 ** 31);

export default function Lab() {
  const [speed, setSpeed] = useState(1);
  const [mode, setMode] = useState<Mode>({ kind: 'list' });
  const start = (index: number, medley: boolean) => setMode({ kind: 'play', play: { index, medley, round: 0, seed: newSeed(), cleared: 0 } });

  if (mode.kind === 'play') {
    const { play } = mode;
    const again = () => setMode({ kind: 'play', play: { ...play, round: play.round + 1, seed: newSeed() } });
    const next = (r: MicroResult) => {
      const cleared = play.cleared + (r.success ? 1 : 0);
      if (play.index + 1 >= LAB_META.length) setMode({ kind: 'over', cleared });
      else setMode({ kind: 'play', play: { ...play, index: play.index + 1, round: play.round + 1, seed: newSeed(), cleared } });
    };
    return (
      <main className="practice-main lab">
        <LabStage
          key={play.round}
          meta={LAB_META[play.index]}
          speed={speed}
          seed={play.seed}
          label={`${play.index + 1}/${LAB_META.length}`}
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
        <section className="challenge-hero">
          <p className="micro-label">試作</p>
          <h1>ミニゲーム10種</h1>
          {mode.kind === 'over' ? (
            <p>
              {LAB_META.length}種のうち {mode.cleared}種クリア
            </p>
          ) : (
            <p className="muted">本番のラッシュにはまだ入っていません。</p>
          )}
          <div className="lab-speeds" role="group" aria-label="速さ">
            {SPEEDS.map((s) => (
              <button key={s.value} className={`btn small${speed === s.value ? ' primary' : ''}`} aria-pressed={speed === s.value} onClick={() => setSpeed(s.value)}>
                {s.label} ×{s.value}
              </button>
            ))}
          </div>
          <button className="btn primary" onClick={() => start(0, true)}>
            10種つづけて遊ぶ
          </button>
        </section>
        <div className="practice-grid">
          {LAB_META.map((m, i) => (
            <button key={m.id} className="game-option" onClick={() => start(i, false)}>
              <span className="game-name">{m.title}</span>
              <span className="game-meta">{m.hint}</span>
            </button>
          ))}
        </div>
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
