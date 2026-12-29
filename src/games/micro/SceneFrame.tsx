import type { CSSProperties, ReactNode } from 'react';
import type { MicroMeta, PlayResult, Scene } from './core';
import { PanelArt } from './scene-art';
import { beats, endingOf, tategaki, toneOf } from './scene-logic';
import { TUNING } from './tuning';

// 場面つきのミニゲームの枠：場面の一言 → ゲーム → 場面の結末（Issue #67、D-108）。
// 枠の大きさは変えず、同じコマの中で話が進むように見せる
type FrameProps = {
  scene: Scene;
  // 見出しの右に出すもの（スピードアップの印・開始までの秒数）
  aside?: ReactNode;
  // コマの下の字幕。遊び方 → 結末の順に入れ替わる
  caption: ReactNode;
  children: ReactNode;
};

export function SceneFrame({ scene, aside, caption, children }: FrameProps) {
  return (
    <div className={`scene scene-${toneOf(scene.clock)}`}>
      <p className="scene-cap">
        <b>{scene.clock}</b>
        <span>{scene.place}</span>
        {aside}
      </p>
      {children}
      {caption}
    </div>
  );
}

// 場面のコマ。一言は縦書きの 2 列で、川柳のように読ませる
export function ScenePanel({ meta }: { meta: MicroMeta }) {
  const [first, second] = beats(meta.title);
  return (
    <div className="scene-panel">
      <span className="scene-art">
        <PanelArt id={meta.id} />
      </span>
      <p className="scene-line" aria-label={meta.title}>
        <span>{tategaki(first)}</span>
        <span>{tategaki(second)}</span>
      </p>
    </div>
  );
}

// 結末。「料理、」のあとに間を置いてから「焦げた」と落とす。
// 札と言葉だけでなく、面の色（黄・墨）でも成否を区別する
export function SceneEnding({ scene, result, note }: { scene: Scene; result: PlayResult; note?: string }) {
  const text = endingOf(scene, result);
  const [first, second] = beats(text);
  return (
    // 文字数を渡して、いちばん長い結末でも 1 行に収まる大きさにする
    <p className={`scene-ending ${result.success ? 'ok' : 'ng'}`} role="status" style={{ '--len': text.length } as CSSProperties}>
      <i className="scene-tag">{result.success ? 'セーフ' : 'あるある'}</i>
      <span>{first}</span>
      <span className="scene-punch" style={{ animationDelay: `${TUNING.scene.beatMs}ms` }}>
        {second}
      </span>
      {note && <small className="scene-note">{note}</small>}
    </p>
  );
}
