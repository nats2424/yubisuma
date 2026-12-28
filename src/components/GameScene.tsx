import { useId, type ReactNode } from 'react';
import type { GameDef } from '../games/types';
import GameIcon from './GameIcon';

// 案 2（Issue #70。?home=b のときだけ）のカードに付ける「遊んでいる場面」の絵。PO が選んだあと、選ばれなかった方を消す。
// 作法は HomeComic と同じ：紙に印刷されたものという見立てで、墨の太線・両テーマ共通の固定色・控えめな網点。
// 置く枠の縦横比が画面の幅で変わり、はみ出た分は切れる。大事なものは中央（x 24〜136・y 14〜106）に置き、端は切れてもよいものだけにする
const INK = '#1c1a17';
const RED = '#ff5b3a';
const YELLOW = '#ffd23f';
const BLUE = '#4a74f5';
const PURPLE = '#9b7bf0';
const PINK = '#ff9cc2';
const TEAL = '#2bb3a3';
const ln = { stroke: INK, strokeWidth: 2.5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

type Mood = 'smile' | 'laugh' | 'shock' | 'sly';

const MOUTH: Record<Mood, ReactNode> = {
  smile: <path d="M-4 4Q0 8 4 4" fill="none" />,
  laugh: <path d="M-5 3H5Q4 9 0 9Q-4 9 -5 3Z" fill={INK} />,
  shock: <ellipse cx="0" cy="6" rx="2.6" ry="3.4" fill={INK} />,
  sly: <path d="M-5 5Q1 9 6 3" fill="none" />,
};

// 顔だけの人。body を渡すと肩も描く（下は絵の外まで伸ばし、切り口を見せない）
function Person({ x, y, body, mood = 'smile' }: { x: number; y: number; body?: string; mood?: Mood }) {
  return (
    <g transform={`translate(${x} ${y})`} {...ln}>
      {body && <path d="M-17 60V34C-17 8 17 8 17 34V60Z" fill={body} />}
      <circle r="13" fill="#fff" />
      <path d={mood === 'sly' ? 'M-7 -4L-3 -2M7 -4L3 -2' : 'M-5 -3V-1M5 -3V-1'} fill="none" />
      {MOUTH[mood]}
    </g>
  );
}

// ワードウルフの吹き出しに入れる「お題」。形も色も違うものにして、小さくても違いが分かるようにする
const Apple = () => (
  <g {...ln}>
    <path d="M0 -6C-5 -11 -13 -8 -12 0C-11 8 -5 12 0 9C5 12 11 8 12 0C13 -8 5 -11 0 -6Z" fill={RED} />
    <path d="M0 -6Q0 -11 4 -13" fill="none" />
  </g>
);
const Banana = () => (
  <path {...ln} d="M-12 -7C-11 7 3 13 13 4L11 0C4 4 -4 1 -7 -9Z" fill={YELLOW} />
);

const SCENES: Record<string, { bg: string; art: ReactNode }> = {
  // 緑に光った画面を、指で叩いた瞬間
  reaction: {
    bg: YELLOW,
    art: (
      <>
        <g {...ln}>
          <path d="M34 30L22 23M31 52H17M34 74L22 81M122 30L134 23M125 50H139" fill="none" />
          <rect x="44" y="14" width="68" height="124" rx="10" fill="#fff" />
          <rect x="51" y="23" width="54" height="106" rx="4" fill="#3fcf7f" />
        </g>
        <text x="78" y="45" fontSize="15" className="scene-word">
          いまだ
        </text>
        <g {...ln}>
          <path d="M66 73L58 68M71 65L68 57M82 64L84 56" fill="none" />
          <path
            d="M66 100C62 92 71 88 75 95L82 108C91 104 101 108 104 118L112 160H80L68 128C62 120 70 115 75 120L77 122Z"
            transform="translate(8 -15)"
            fill="#fff"
          />
        </g>
      </>
    ),
  },
  // A に 3 人、B に 1 人。人が集まった方が勝ち
  majority: {
    bg: TEAL,
    art: (
      <>
        <g {...ln}>
          <rect x="29" y="14" width="56" height="38" rx="7" fill={YELLOW} />
          <rect x="97" y="14" width="38" height="38" rx="7" fill="#fff" />
        </g>
        <text x="57" y="42" fontSize="25" className="scene-word">
          A
        </text>
        <text x="116" y="42" fontSize="25" className="scene-word">
          B
        </text>
        <Person x={38} y={82} body={BLUE} />
        <Person x={76} y={82} body={PURPLE} />
        <Person x={57} y={91} body={RED} mood="laugh" />
        <Person x={116} y={88} body={PINK} mood="shock" />
      </>
    ),
  },
  // 指示の違う小さな画面が、次々に流れてくる
  rush: {
    bg: RED,
    art: (
      <>
        <g transform="translate(118 18) rotate(7)">
          <rect {...ln} width="54" height="84" rx="7" fill="#fff" />
          <text x="24" y="21" fontSize="12" className="scene-word">
            止めろ！
          </text>
          <g {...ln}>
            <rect x="8" y="50" width="38" height="14" rx="3" fill={PINK} />
            <rect x="17" y="50" width="12" height="14" fill="#3fcf7f" />
            <path d="M23 42V72" fill="none" strokeWidth="4" />
          </g>
        </g>
        <g transform="translate(6 23) rotate(-6)">
          <rect {...ln} width="54" height="84" rx="7" fill="#fff" />
          <text x="27" y="21" fontSize="14" className="scene-word">
            連打！
          </text>
          <g {...ln}>
            <path d="M11 68V73C11 81 43 81 43 73V68" fill="#fff" />
            <ellipse cx="27" cy="66" rx="16" ry="8" fill={YELLOW} />
            <path d="M23 52L21 41M13 55L7 46M35 52L39 42" fill="none" />
          </g>
          {/* HomeComic と同じ手。縮めた分だけ線を太くして、ほかの線とそろえる */}
          <path
            {...ln}
            strokeWidth="5.2"
            d="M66 100C62 92 71 88 75 95L82 108C91 104 101 108 104 118L112 150H80L68 128C62 120 70 115 75 120L77 122Z"
            transform="translate(-5 21) scale(0.45)"
            fill="#fff"
          />
        </g>
        <g transform="translate(63 15) rotate(3)">
          <rect {...ln} width="54" height="84" rx="7" fill="#fff" />
          <text x="27" y="21" fontSize="12" className="scene-word">
            よけろ！
          </text>
          <g {...ln}>
            <path d="M31 28L33 34L40 33L37 39L41 45L34 45L31 51L27 45L20 46L23 39L20 33L27 34Z" fill={BLUE} />
            <path d="M8 58H12M6 66H11" fill="none" />
            <circle cx="24" cy="67" r="9" fill={YELLOW} />
            <path d="M21 64V65.5M27 64V65.5" fill="none" />
            <circle cx="24" cy="70" r="1" fill={INK} />
          </g>
        </g>
      </>
    ),
  },
  // 3 択のうち、2 人は正解。1 人だけ落とし穴に引っかかる
  quiz: {
    bg: PINK,
    art: (
      <>
        <g {...ln}>
          <rect x="22" y="14" width="34" height="28" rx="6" fill={YELLOW} />
          <rect x="63" y="14" width="34" height="28" rx="6" fill="#fff" />
          <rect x="104" y="14" width="34" height="28" rx="6" fill="#fff" />
        </g>
        {['A', 'B', 'C'].map((c, i) => (
          <text key={c} x={39 + i * 41} y="35" fontSize="19" className="scene-word">
            {c}
          </text>
        ))}
        <Person x={28} y={74} body={BLUE} mood="laugh" />
        <Person x={60} y={74} body={TEAL} />
        <path {...ln} d="M-4 104H164V124H-4Z" fill="#fff" />
        <ellipse cx="118" cy="104" rx="29" ry="9" fill={INK} />
        <g {...ln}>
          <path d="M107 92L98 76M129 92L138 76" fill="none" strokeWidth="8" />
          <path d="M107 92L98 76M129 92L138 76" fill="none" stroke={PURPLE} strokeWidth="3.5" />
          <path d="M107 58L104 51M118 56V48M129 58L132 51" fill="none" />
        </g>
        <Person x={118} y={84} mood="shock" />
        <path d="M100 104C104 111 132 111 136 104Z" fill={INK} />
      </>
    ),
  },
  // 3 人がお題の話をしているが、1 人だけ違うものを思い浮かべている（その人が狼）
  wordwolf: {
    bg: PURPLE,
    art: (
      <>
        {[31, 80, 129].map((x, i) => (
          <g key={x} transform={`translate(${x} 34)`}>
            <path
              {...ln}
              d="M-13 -21H13Q21 -21 21 -13V12Q21 20 13 20H6L0 28L-6 20H-13Q-21 20 -21 12V-13Q-21 -21 -13 -21Z"
              fill="#fff"
            />
            {i === 2 ? <Banana /> : <Apple />}
          </g>
        ))}
        <Person x={31} y={84} body={BLUE} />
        <Person x={80} y={84} body={TEAL} mood="laugh" />
        <Person x={129} y={84} body={RED} mood="sly" />
        <path {...ln} d="M116 81L115 64L125 71M142 81L143 64L133 71" fill="#8a7f70" />
      </>
    ),
  },
  // 場の K・A の上に、いちばん強い 2 を叩きつける
  daifugo: {
    bg: BLUE,
    art: (
      <g transform="translate(12 11) scale(0.85)">
        <path
          {...ln}
          d="M80 4L92 22L112 10L112 30L138 28L124 46L144 58L124 70L136 92L112 88L108 112L88 98L74 116L64 96L40 106L46 84L20 82L36 64L18 48L42 42L34 20L58 26Z"
          fill={YELLOW}
        />
        <g transform="translate(34 40) rotate(-20)">
          <rect {...ln} width="38" height="54" rx="5" fill="#fff" />
          <text x="11" y="19" fontSize="15" className="scene-word">
            K
          </text>
        </g>
        <g transform="translate(94 26) rotate(18)">
          <rect {...ln} width="38" height="54" rx="5" fill="#fff" />
          <text x="27" y="19" fontSize="15" className="scene-word">
            A
          </text>
        </g>
        <g transform="translate(57 24) rotate(-4)">
          <rect {...ln} width="46" height="66" rx="6" fill="#fff" />
          <text x="23" y="34" fontSize="30" className="scene-word">
            2
          </text>
          <path d="M23 38C18 45 12 47 13 53C14 58 20 58 22 55L20 61H26L24 55C26 58 32 58 33 53C34 47 28 45 23 38Z" fill={INK} />
        </g>
        <path {...ln} d="M62 21L59 5L70 12L77 1L85 11L95 3L94 19Z" fill={RED} />
      </g>
    ),
  },
};

export default function GameScene({ game: g }: { game: GameDef }) {
  // 同じ画面の漫画と網点の id がぶつからないように。url(#…) で使えない記号は除く
  const dot = `scene${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const scene = Object.hasOwn(SCENES, g.id) ? SCENES[g.id] : undefined;
  // 絵がまだないゲームでも、一覧から抜けたり空白になったりしないよう、アイコンで代える
  if (!scene) return <GameIcon id={g.id} emoji={g.emoji} size={48} />;
  return (
    <svg viewBox="0 0 160 120" preserveAspectRatio="xMidYMid slice" aria-hidden focusable="false">
      <defs>
        <pattern id={dot} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <circle cx="2" cy="2" r="1.3" fill={INK} opacity="0.13" />
        </pattern>
      </defs>
      <rect width="160" height="120" fill={scene.bg} />
      <rect width="160" height="120" fill={`url(#${dot})`} />
      {scene.art}
    </svg>
  );
}
