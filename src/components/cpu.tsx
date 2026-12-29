// おためし部屋（J-37）の CPU の札とロボットのアバター（設計 docs/dev/02-architecture.md §15.6、見た目 design/trial/README.md）。
// CPU かどうかは CpuContext の ID の集合だけで決める。名前の文字列（「CPU」「ロボ」）や ID の形（cpu-1）では判定しない。
// 本物の部屋の通信で「CPU」を名乗られても札が出ないようにするため（AC-T14。本物の部屋は Provider を置かない）
import { createContext, Fragment, useContext } from 'react';
import type { CpuTier } from '../games/cpu/tuning';
import type { GamePlayer } from '../games/types';

export type CpuInfo = {
  ids: ReadonlySet<string>;
  // 強さ（アバターの絵を選ぶ）。分からない ID は null（ふつうの絵を出す）
  tierOf: (id: string) => CpuTier | null;
};

const EMPTY: CpuInfo = { ids: new Set(), tierOf: () => null };
// CPU のいない回で Provider に渡す値（PlayerName は EMPTY との同一性で「本物の部屋」を見分ける）
export const NO_CPU: CpuInfo = EMPTY;

// 既定は空。Provider がない画面（本物の部屋）では誰も CPU にならず、PlayerName は名前の文字列だけを返す
export const CpuContext = createContext<CpuInfo>(EMPTY);

// CPU の ID → 強さ。TrialHandle.cpuTiers（TrialRoom.cpus から作る）をそのまま使い、名前は見ない。
// CPU かどうかもこの表のキー（＝cpuIds）だけで決める
export function cpuInfo(tiers: ReadonlyMap<string, CpuTier>): CpuInfo {
  return { ids: new Set(tiers.keys()), tierOf: (id) => tiers.get(id) ?? null };
}

// ロボットの絵（design/trial/cpu-*.svg と同じ。色は両テーマ共通の固定値）
export function CpuAvatar({ tier, className = 'pn-avatar' }: { tier: CpuTier | null; className?: string }) {
  const common = { className, viewBox: '0 0 48 48', 'aria-hidden': true, focusable: false } as const;
  if (tier === 'fast') {
    return (
      <svg {...common}>
        <path d="M3 25 H7 M2 31 H6 M3 37 H7" stroke="#1c1a17" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        <path d="M26 14 L23 9 L28 7 L25 2" stroke="#1c1a17" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" fill="none" />
        <rect x="9" y="14" width="32" height="29" rx="7" fill="#ffd23f" stroke="#1c1a17" strokeWidth="2.5" />
        <rect x="13" y="19" width="24" height="19" rx="5" fill="#fff" stroke="#1c1a17" strokeWidth="2.5" />
        <path d="M16 23 L21.5 25 M34 23 L28.5 25" stroke="#1c1a17" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="20" cy="28.5" r="2.6" fill="#1c1a17" />
        <circle cx="30" cy="28.5" r="2.6" fill="#1c1a17" />
        <path d="M21 32.5 H29 Q28 36 25 36 Q22 36 21 32.5 Z" fill="#1c1a17" />
      </svg>
    );
  }
  if (tier === 'slow') {
    return (
      <svg {...common}>
        <path d="M24 14 Q24 5 33 6" stroke="#1c1a17" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        <circle cx="35" cy="9" r="3" fill="#fff" stroke="#1c1a17" strokeWidth="2.5" />
        <path
          d="M8 28 C8 19 15 14 24 14 C33 14 40 19 40 28 V39 Q40 43 36 43 H12 Q8 43 8 39 Z"
          fill="#2bb3a3"
          stroke="#1c1a17"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <rect x="12.5" y="21" width="23" height="17" rx="8.5" fill="#fff" stroke="#1c1a17" strokeWidth="2.5" />
        <path d="M16.5 27 Q19.5 30.5 22.5 27 M25.5 27 Q28.5 30.5 31.5 27" stroke="#1c1a17" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        <path d="M21.5 33 Q24 35 26.5 33" stroke="#1c1a17" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      </svg>
    );
  }
  // ふつう（強さが分からないときもこの絵。ロボットであることは変わらない）
  return (
    <svg {...common}>
      <path d="M24 14 V8" stroke="#1c1a17" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="24" cy="5.5" r="3" fill="#fff" stroke="#1c1a17" strokeWidth="2.5" />
      <rect x="4.5" y="23" width="6" height="11" rx="1.5" fill="#fff" stroke="#1c1a17" strokeWidth="2.5" />
      <rect x="37.5" y="23" width="6" height="11" rx="1.5" fill="#fff" stroke="#1c1a17" strokeWidth="2.5" />
      <rect x="10" y="14" width="28" height="29" rx="4" fill="#4a74f5" stroke="#1c1a17" strokeWidth="2.5" />
      <rect x="14" y="19" width="20" height="19" rx="2.5" fill="#fff" stroke="#1c1a17" strokeWidth="2.5" />
      <rect x="17.5" y="23.5" width="5" height="5" fill="#1c1a17" />
      <rect x="25.5" y="23.5" width="5" height="5" fill="#1c1a17" />
      <path d="M19.5 33 H28.5" stroke="#1c1a17" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

// 人間（おためしの中だけ、行の頭をそろえるために出す）
export function HumanAvatar() {
  return (
    <svg className="pn-avatar" viewBox="0 0 48 48" aria-hidden focusable="false">
      <circle cx="24" cy="24" r="21" fill="#fff" stroke="#1c1a17" strokeWidth="2.5" />
      <circle cx="24" cy="19" r="7" fill="#1c1a17" />
      <path d="M10.1 38 C11.5 32 17 29 24 29 C31 29 36.5 32 37.9 38 A19.75 19.75 0 0 1 10.1 38 Z" fill="#1c1a17" />
    </svg>
  );
}

export function CpuTag() {
  return <span className="cpu-tag">CPU</span>;
}

// 名前の表示。おためしの中（Provider があるとき）だけ、アバター・札つきの形で包む。
// Provider がないとき（本物の部屋）は今までどおり名前の文字列だけを返し、見た目を一切変えない。
// bare：文の中（「フライング：A・B」など）に置くときは、アバターを出さずに札だけを付ける
export function PlayerName({ players, id, bare = false }: { players: readonly GamePlayer[]; id: string; bare?: boolean }) {
  const info = useContext(CpuContext);
  const name = players.find((p) => p.id === id)?.name ?? '???';
  if (info === EMPTY) return <>{name}</>;
  const cpu = info.ids.has(id);
  return (
    <span className={cpu ? 'pn is-cpu' : 'pn'}>
      {!bare && (cpu ? <CpuAvatar tier={info.tierOf(id)} /> : <HumanAvatar />)}
      <span className="pn-name">{name}</span>
      {cpu && <CpuTag />}
    </span>
  );
}

// 「A・B」の形で名前を並べる（文の中に置く用）。おためしの中では、間の「・」の代わりに CPU の札で区切る（styles.css の .quiz-names）
export function PlayerNames({ players, ids }: { players: readonly GamePlayer[]; ids: readonly string[] }) {
  return (
    <span className="quiz-names">
      {ids.map((id, i) => (
        <Fragment key={id}>
          {i > 0 && <span className="quiz-names-sep">・</span>}
          <PlayerName players={players} id={id} bare />
        </Fragment>
      ))}
    </span>
  );
}
