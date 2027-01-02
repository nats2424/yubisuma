import type { ReactNode } from 'react';

// 案B「ポップ・ステッカー」のゲームアイコン。
// 絵文字は端末ごとに絵柄が変わるため、全ゲーム同じ作法（色付きの円ステッカー＋白い図形＋墨線）で描いた SVG にそろえる。
// GameDef の型は変えず（契約変更を避ける）、UI 側でゲーム ID → 絵柄の対応表を持つ。
// 新しいゲームを足すときは「直径 42 の円・ゲーム色の平塗り・白い図形 1 つ・墨線 2.5」で 1 枚追加する。
// 墨線と白は両テーマ共通（ステッカーは紙に印刷されたもの、という見立て）なので色は固定値にしている
const INK = '#1c1a17';
const ln = { stroke: INK, strokeWidth: 2.5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

const Disc = ({ fill }: { fill: string }) => <circle {...ln} cx="24" cy="24" r="21" fill={fill} />;

const ICONS: Record<string, ReactNode> = {
  // ワードウルフ：猫に見えないよう、とがった鼻先と横に張った頬で狼の顔にした（Designer 指摘の描き直し）
  wordwolf: (
    <>
      <Disc fill="#9b7bf0" />
      <path {...ln} d="M11 30 L12 10 L20 17 H28 L36 10 L37 30 L29 34 L24 41 L19 34 Z" fill="#fff" />
      <path {...ln} d="M19 33 L24 28 L29 33" fill="none" />
      <path d="M21 37 L24 40 L27 37 Z" fill={INK} />
      <path d="M16 24 L21 26 M32 24 L27 26" stroke={INK} strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  majority: (
    <>
      <Disc fill="#2bb3a3" />
      <path {...ln} d="M24 11 V36 M14 15 H34 M18 38 H30" fill="none" />
      <path {...ln} d="M9 26 L14 15 L19 26 Z M29 26 L34 15 L39 26 Z" fill="#fff" />
    </>
  ),
  reaction: (
    <>
      <Disc fill="#ffd23f" />
      <path {...ln} d="M27 8 L14 27 H23 L20 40 L34 20 H25 Z" fill="#fff" />
    </>
  ),
  rush: (
    <>
      <Disc fill="#ff5b3a" />
      <path {...ln} d="M24 8 L28 18 L39 15 L31 24 L39 33 L28 30 L24 40 L20 30 L9 33 L17 24 L9 15 L20 18 Z" fill="#fff" />
    </>
  ),
  quiz: (
    <>
      <Disc fill="#ff9cc2" />
      <path {...ln} d="M12 11 H36 V33 H27 L21 40 V33 H12 Z" fill="#fff" />
      <path {...ln} d="M20 18.5 C20 14.5 28 14.5 28 18.5 C28 21.5 24 21.5 24 24.5" fill="none" />
      <circle cx="24" cy="29" r="1.9" fill={INK} />
    </>
  ),
  // ブラフゲーム：嘘をつくと鼻が伸びる顔
  bluff: (
    <>
      <Disc fill="#5cc47c" />
      <circle {...ln} cx="21" cy="25" r="13" fill="#fff" />
      <circle cx="15.5" cy="21" r="1.9" fill={INK} />
      <circle cx="24.5" cy="20" r="1.9" fill={INK} />
      <path {...ln} d="M15 31.5 Q20 35 25.5 32" fill="none" />
      <path {...ln} d="M20 24 L41.5 19.5 Q44 21.5 42 24 L21 28 Q18 26.5 20 24 Z" fill="#fff" />
    </>
  ),
  // 一致ゲーム：ボスの顔（角と半目）。中身は src/games/match/Boss.tsx と同じ「鬼」
  match: (
    <>
      <Disc fill="#3fbf6f" />
      <path {...ln} d="M13 20 Q8 15 11 8 Q15 12 20 14 M35 20 Q40 15 37 8 Q33 12 28 14" fill="#ffd23f" />
      <path {...ln} d="M12 34 C10 21 14 13 24 13 C34 13 38 21 36 34 Q36 38 31 38 H17 Q12 38 12 34 Z" fill="#fff" />
      <path {...ln} strokeWidth="3" d="M15.5 20 L22 23 M32.5 20 L26 23" fill="none" />
      <circle cx="19.5" cy="26" r="1.9" fill={INK} />
      <circle cx="28.5" cy="26" r="1.9" fill={INK} />
      <path {...ln} d="M18 32 Q25 35 30 30" fill="none" />
    </>
  ),
  // 知らんぷり（仮）：口の前に指を立てて、目をそらす顔
  knower: (
    <>
      <Disc fill="#ff9f43" />
      <circle {...ln} cx="24" cy="23" r="14" fill="#fff" />
      <path {...ln} d="M15.5 18.5 Q18 16.5 20.5 18.5 M27.5 18.5 Q30 16.5 32.5 18.5" fill="none" />
      <circle cx="20" cy="22.5" r="1.9" fill={INK} />
      <circle cx="32" cy="22.5" r="1.9" fill={INK} />
      <path {...ln} d="M20 30 H29" fill="none" />
      <path {...ln} d="M21.5 42 V28 Q21.5 25.5 24 25.5 Q26.5 25.5 26.5 28 V34 H30 Q32.5 34 32.5 37 V42 Z" fill="#fff" />
    </>
  ),
  daifugo: (
    <>
      <Disc fill="#4a74f5" />
      <rect {...ln} x="15" y="10" width="18" height="28" rx="3" fill="#fff" />
      <path {...ln} d="M18 22 L19 15 L22 19 L24 14 L26 19 L29 15 L30 22 Z" fill="#ffd23f" />
      <path d="M24 26 L28 31 H20 Z" fill={INK} />
    </>
  ),
};

// 対応表にないゲーム（版ずれで届いた未知の ID など）は、登録の絵文字をそのまま出す
export default function GameIcon({ id, emoji, size = 44 }: { id: string; emoji?: string; size?: number }) {
  const art = Object.hasOwn(ICONS, id) ? ICONS[id] : undefined;
  if (!art) {
    return (
      <span className="game-icon-fallback" style={{ fontSize: Math.round(size * 0.6), width: size, height: size }} aria-hidden>
        {emoji}
      </span>
    );
  }
  return (
    <svg className="game-icon" width={size} height={size} viewBox="0 0 48 48" aria-hidden focusable="false">
      {art}
    </svg>
  );
}

// チャットを開くボタンの吹き出し（絵文字 💬 の代わり）。線の色は文字色に追従させる
export function ChatIcon() {
  return (
    <svg width="22" height="20" viewBox="0 0 20 18" aria-hidden focusable="false">
      <path
        d="M3 2 H17 Q18 2 18 3 V11 Q18 12 17 12 H8 L4 16 V12 H3 Q2 12 2 11 V3 Q2 2 3 2Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}
