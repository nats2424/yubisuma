// ミニゲームの調整値を 1 か所に集めたもの（設計 docs/dev/02-architecture.md §7.1）。
// ラッシュ・ひとり用・各ミニゲームの本体（core.ts / action.tsx / brain.tsx / scene-logic.ts / MicroStage.tsx / rush/logic.ts / registry.ts）は
// ここから読むので、数値を変えるだけで反映される。値を変えたら `npm test`（validateTuning の妥当性テスト）で範囲を確かめる。
// 「大きくすると易しい / 難しい」を各値の横に書いている。難易度に関係しない見た目の係数（大きさ・配置など）は各ファイルに残している。

export type MicroTuning = {
  enabled: boolean; // false ならラッシュとひとり用チャレンジの出題から外す（ADR-11）
  baseMs: number; // 基本の制限時間。大きくすると易しい
  scales: boolean; // ステージが進むと速くなるか
  params: Record<string, number>; // ゲームごとの難易度値（下の TUNING.micro のコメント参照）
};

export type Tuning = {
  rush: {
    introMs: number;
    resultMs: number;
    verdictMs: number;
    graceMs: number;
    healEvery: number;
    duelFirst: number;
    duelEvery: number;
  };
  solo: { introMs: number };
  stage: { verdictMs: number; minPlayMs: number };
  scene: { beatMs: number; endingMs: number };
  speed: { everyStages: number; step: number; max: number };
  lives: { default: number; choices: readonly number[] };
  micro: Record<string, MicroTuning>;
};

export const TUNING = {
  rush: {
    introMs: 2400, // ラッシュの各ステージ前の「次は○○！」表示。大きくすると易しい
    resultMs: 2500, // ステージ結果の表示時間（難易度には影響しない）
    verdictMs: 1600, // 成否表示の時間（難易度には影響しない）
    graceMs: 2500, // 制限時間後に結果の到着を待つ猶予。大きくすると通信が遅くても失敗扱いになりにくい
    healEvery: 5, // ❤️ 回復ステージの間隔（5, 10, 15 …）。クリアでライフ+1。大きくすると回復が減って難しい
    duelFirst: 4, // ⚔️ 勝負ステージの最初のステージ（4, 9, 14 …の 4）
    duelEvery: 5, // ⚔️ 勝負ステージの間隔。大きくすると勝負が減る。回復と重なったら回復を優先する
  },
  solo: {
    introMs: 2000, // ひとり用チャレンジの開始前表示。大きくすると易しい
  },
  stage: {
    verdictMs: 1500, // MicroStage の成否表示時間（難易度には影響しない）
    minPlayMs: 800, // 遅れて始まっても最低限遊べる時間。大きくすると易しい
  },
  // 場面つきのミニゲーム（「スキマ時間あるある」。core.ts の scene）の間の取り方。難易度には影響しない
  scene: {
    beatMs: 420, // 結末の前半（「料理、」）から後半（「焦げた」）までの間
    endingMs: 2200, // ひとり用で結末を見せる時間。文を読むので、ふつうの判定表示（stage.verdictMs）より長くする
  },
  speed: {
    everyStages: 5, // 何ステージごとに速くなるか。大きくすると易しい
    step: 0.15, // 1 段階で上がる倍率。大きくすると難しい
    max: 2.0, // 倍率の上限。大きくすると難しい
  },
  lives: {
    default: 4, // ラッシュ・チャレンジの初期ライフ。大きくすると易しい
    choices: [3, 4, 5], // ホストが選べるライフ
  },
  // baseMs はどれも「大きくすると易しい」。scales が true のものはステージが進むと baseMs / 倍率 になる
  micro: {
    mash: {
      enabled: true,
      baseMs: 5000,
      scales: true,
      params: {
        tapsPerSec: 5, // 目標の 1 秒あたりタップ数（目標回数 = 制限時間 × これ）。大きくすると難しい
      },
    },
    stop: {
      enabled: true,
      baseMs: 5000,
      scales: true,
      params: {
        zoneWidthPct: 12, // 緑のゾーンの幅（%）。大きくすると易しい
        periodMinMs: 900, // 針の片道の時間の下限。小さくすると速くて難しい
        periodMaxMs: 1400, // 針の片道の時間の上限。小さくすると速くて難しい
      },
    },
    whack: {
      enabled: true,
      baseMs: 6000,
      scales: true,
      params: {
        needRatio: 0.6, // クリアに必要な命中率（0〜1）。大きくすると難しい
        targetLifeMinMs: 600, // 的が出ている時間の下限。大きくすると易しい
        lifeDivisor: 6, // 的が出ている時間 = 制限時間 ÷ これ（下限あり）。大きくすると的がすぐ消えて難しい
      },
    },
    dodge: {
      enabled: true,
      baseMs: 6000,
      scales: true,
      params: {
        gapMinMs: 260, // 落下物の間隔の下限。小さくすると密になって難しい
        gapBaseMs: 380, // 基本制限時間のときの落下物の間隔（速くなると比例して縮む）。小さくすると難しい
        fallMinMs: 1100, // 落ちきるまでの時間の下限。小さくすると速くて難しい
        fallMaxMs: 1700, // 落ちきるまでの時間の上限。小さくすると速くて難しい
      },
    },
    balloon: {
      enabled: true,
      baseMs: 6000,
      scales: true,
      params: {
        limitMin: 12, // 割れるまでの回数の下限（隠れている）。大きくすると易しい
        limitMax: 28, // 割れるまでの回数の上限。大きくすると易しい
        minTaps: 10, // クリアに必要な最低タップ数。大きくすると難しい（limitMin 以下にする）
      },
    },
    count: {
      enabled: true,
      baseMs: 6000,
      scales: true,
      params: {
        min: 5, // マークの数の下限。大きくすると難しい
        max: 12, // マークの数の上限。大きくすると難しい
        showMaxMs: 1600, // マークを見せる時間の上限。大きくすると易しい
        showRatio: 0.3, // マークを見せる時間 = 制限時間 × これ（上限あり）。大きくすると易しい
      },
    },
    color: {
      enabled: true,
      baseMs: 7000,
      scales: true,
      params: {
        needCorrect: 3, // クリアに必要な正解数。大きくすると難しい
        maxMiss: 0, // 許すミスの数。大きくすると易しい
      },
    },
    math: {
      enabled: true,
      baseMs: 7000,
      scales: true,
      params: {
        needCorrect: 3, // クリアに必要な正解数（かつ正解がミスより多いこと）。大きくすると難しい
      },
    },
    odd: {
      enabled: true,
      baseMs: 6000,
      scales: true,
      params: {
        gridSize: 25, // 並べる数（5×5）。大きくすると難しい。並びは CSS の 5 列なので 5 の倍数にする
      },
    },
    // 時間感覚のゲームなので速くしない
    timing: {
      enabled: true,
      baseMs: 6000,
      scales: false,
      params: {
        targetMs: 3000, // 狙う時間。指示文の「3秒」もここから作る
        toleranceMs: 250, // クリアになる許容誤差（±）。大きくすると易しい。表示の「クリア」の幅でもある
        closeMs: 150, // 「おしい！」と表示する誤差（±）。表示だけで、成否は toleranceMs で決まる
        perfectMs: 5, // 「ぴったり！」の誤差（±未満）。画面の誤差表示が 0.00秒 になる範囲（0.005秒未満）。厳密さが売りなので広げない
        visibleMs: 1000, // 経過時間が見えている時間。大きくすると易しい
      },
    },
    // 遅刻寸前、エレベーター：友だちなら「開」、おばけなら「閉」
    elevator: {
      enabled: true,
      baseMs: 4500,
      scales: true,
      params: {
        visitorsMin: 3, // 最初の来る人数
        visitorsMax: 4, // 最高速度での人数。大きくすると難しい
        swapFromSpeed: 1.3, // この倍率から、開と閉のボタンの位置が入れ替わることがある。小さくすると難しい
        settleMs: 260, // 扉が動いて次が来るまでの時間（速くなると縮む）
      },
    },
    // 収集車、もう来てる：ゴミを左右のゴミ箱へはらう
    sort: {
      enabled: true,
      baseMs: 4500,
      scales: true,
      params: {
        itemsMin: 3, // 最初のゴミの数
        itemsMax: 4, // 最高速度でのゴミの数。大きくすると難しい
        swipePct: 12, // はらったと見なす横の長さ（面の横幅に対する %）。大きくすると難しい
      },
    },
    // 寝る直前、蚊が1匹：動く蚊の少し先をねらってスプレーする
    shoot: {
      enabled: true,
      baseMs: 4500,
      scales: true,
      params: {
        ammo: 3, // 撃てる回数。大きくすると易しい
        sweepMs: 1500, // 蚊が端から端まで動く時間（速くなると縮む）。大きくすると易しい
        flightMs: 380, // スプレーが届くまでの時間。大きくすると先読みが要って難しい
        radius: 10, // 当たりの幅（±、面の横幅に対する %）。大きくすると易しい
      },
    },
    // ここから下は、場面つきで足したもの（Issue #67）。時間（xxxMs）のうち「速くなると縮む」ものは、時間 ÷ 倍率 で使う
    // 定時、そっと帰る：長押しで進み、上司が振り向く前に離す
    daruma: {
      enabled: true,
      baseMs: 5000,
      scales: true,
      params: {
        runMs: 1400, // 出口までに進む必要のある時間の合計（速くなると縮む）。大きくすると難しい
        safeMinMs: 600, // 後ろを向いている時間の下限（速くなると縮む）。大きくすると易しい
        safeMaxMs: 800, // 同じく上限
        watchMinMs: 500, // こちらを見ている時間の下限（速くなると縮む）。大きくすると難しい
        watchMaxMs: 650, // 同じく上限
        warnMs: 420, // 振り向く前ぶれの時間（速くなると縮む）。大きくすると易しい
        warnFloorMs: 280, // 前ぶれの時間の下限。人の反応より短くしないため
        graceMs: 120, // 見られてから指を離すまでの猶予。大きくすると易しい
      },
    },
    // お昼は、カップ麺：長押しでお湯を注ぎ、線で離す
    pour: {
      enabled: true,
      baseMs: 4500,
      scales: true,
      params: {
        fillMs: 2600, // 空から満タンまでの時間（速くなると縮む）。大きくすると易しい
        targetMin: 50, // 線の高さの下限（%）
        targetMax: 86, // 線の高さの上限（%）
        tolerance: 6, // 線からのずれの許容（±%）。大きくすると易しい
        ignoreMs: 150, // これより短い押しは「触っただけ」として判定しない
      },
    },
    // 料理待ち、3分：きつね色になったらタップ
    flip: {
      enabled: true,
      baseMs: 4800,
      scales: true,
      params: {
        sides: 2, // 焼く面の数
        cookMinMs: 1900, // 焼き始めてからこげるまでの時間の下限（速くなると縮む）。大きくすると易しい
        cookMaxMs: 2300, // 同じく上限。下限との差があるので、時間だけを覚えても当たらない
        goodFromRatio: 0.55, // きつね色になる焼け具合。小さくすると易しい
        goodToRatio: 0.88, // こげ始める焼け具合。大きくすると易しい
        flipMs: 340, // 宙に浮いている時間（速くなると縮む）
      },
    },
    // 証明写真、一発勝負：長押しで顔が大きくなり、点線と重なったら離す
    grow: {
      enabled: true,
      baseMs: 4500,
      scales: true,
      params: {
        growMs: 2400, // 最小から最大までの時間（速くなると縮む）。大きくすると易しい
        startScale: 0.22, // 押す前の大きさ（点線の最大を 1 とする目安）
        endScale: 1.2, // 押し続けたときの大きさの上限（ここまで行くと失敗）
        targetMin: 0.6, // 点線の大きさの下限
        targetMax: 1.0, // 点線の大きさの上限
        tolerance: 0.07, // 大きさのずれの許容（±）。大きくすると易しい
        curve: 1.4, // 1 より大きいと後半ほど速く育つ。大きくすると難しい
        ignoreMs: 150, // これより短い押しは「触っただけ」として判定しない
      },
    },
    // 電車、いまどこ？：窓のくもりをこする
    wipe: {
      enabled: true,
      baseMs: 4500,
      scales: true,
      params: {
        brushRatio: 0.14, // こする太さ（半径、画面の幅に対する割合）。大きくすると易しい
        needStartRatio: 0.65, // 最初にふき取る必要のある割合
        needEndRatio: 0.8, // 最高速度でふき取る必要のある割合。大きくすると難しい
      },
    },
    // ここから下の 4 種の「xxxPct」は、面の横幅に対する %（縦横で長さの単位をそろえるため）
    // 来客まで、あと5分：なぞってほこりを吸う。靴下は吸わない
    vacuum: {
      enabled: true,
      baseMs: 5000,
      scales: true,
      params: {
        dustMin: 6, // 最初のほこりの数
        dustMax: 7, // 最高速度でのほこりの数。大きくすると難しい
        socksMin: 1, // 最初の靴下の数（吸うと失敗）
        socksMax: 2, // 最高速度での靴下の数。大きくすると難しい
        suckPct: 11, // ほこりを吸える距離。大きくすると易しい
        sockPct: 7, // 靴下を吸ってしまう距離。大きくすると難しい
      },
    },
    // 昼休み、あと3分：上下の歯を左右にこする
    brush: {
      enabled: true,
      baseMs: 4500,
      scales: true,
      params: {
        strokesMin: 3, // 上下それぞれの、みがく回数（最初）
        strokesMax: 4, // 同じく最高速度のとき。大きくすると難しい
        strokePct: 20, // 1 回と数える横の長さ。大きくすると難しい
      },
    },
    // アイス、溶けそう：矢印の向きに鍵を回す
    key: {
      enabled: true,
      baseMs: 4500,
      scales: true,
      params: {
        turnDeg: 270, // 鍵を回す角度。大きくすると難しい
        doubleFromSpeed: 1.3, // この倍率から二重ロック（右に回したあと左、など）になる。小さくすると難しい
        doubleTurnDeg: 180, // 二重ロックのときの 1 つあたりの角度
        deadPct: 5, // 鍵穴からこの近さを通った動きは数えない
      },
    },
    // お風呂待ち、皿洗い：動く皿を、真上に来たらタップで重ねる
    stack: {
      enabled: true,
      baseMs: 4500,
      scales: true,
      params: {
        platesMin: 3, // 最初の重ねる枚数
        platesMax: 4, // 最高速度での枚数。大きくすると難しい
        sweepMs: 1200, // 皿が端から端まで動く時間（速くなると縮む）。大きくすると易しい
        fallMs: 200, // 皿が落ちて次が出るまでの時間（速くなると縮む）
        tolerancePct: 12, // 下の皿からのずれの許容（±）。大きくすると易しい
      },
    },
  },
} satisfies Tuning;

// 有効なミニゲームの ID（TUNING.micro の並び順）。ラッシュとひとり用チャレンジはここから出題する
export const enabledMicroIds = (t: Tuning = TUNING): string[] =>
  Object.entries(t.micro)
    .filter(([, m]) => m.enabled)
    .map(([id]) => id);

// 遊べる下限の制限時間（最高速度時）
export const MIN_PLAYABLE_MS = 2000;

// 調整値の妥当性。違反の説明（日本語）の配列を返し、空なら妥当（AC-43）。
// 数値を変えたときに「速すぎて遊べない」「出題できない」などの壊れ方をテストで機械的に見つけるため
export function validateTuning(t: Tuning): string[] {
  const errors: string[] = [];
  const positive = (path: string, v: number) => {
    if (!(Number.isFinite(v) && v > 0)) errors.push(`${path} は正の数にしてください（今は ${v}）`);
  };
  for (const [group, values] of [
    ['rush', t.rush],
    ['solo', t.solo],
    ['stage', t.stage],
    ['scene', t.scene],
  ] as const) {
    for (const [k, v] of Object.entries(values)) positive(`${group}.${k}`, v);
  }

  for (const k of ['healEvery', 'duelFirst', 'duelEvery'] as const) {
    if (!(Number.isInteger(t.rush[k]) && t.rush[k] >= 1)) errors.push(`rush.${k} は 1 以上の整数にしてください（今は ${t.rush[k]}）`);
  }

  if (!(Number.isInteger(t.speed.everyStages) && t.speed.everyStages >= 1)) errors.push(`speed.everyStages は 1 以上の整数にしてください（今は ${t.speed.everyStages}）`);
  if (!(t.speed.step > 0)) errors.push(`speed.step は正の数にしてください（今は ${t.speed.step}）`);
  if (!(t.speed.max >= 1)) errors.push(`speed.max は 1 以上にしてください（今は ${t.speed.max}）`);

  if (!t.lives.choices.every((c) => Number.isInteger(c) && c >= 1)) errors.push('lives.choices は 1 以上の整数だけにしてください');
  if (!t.lives.choices.includes(t.lives.default)) errors.push(`lives.default（${t.lives.default}）が lives.choices に含まれていません`);

  const ids = Object.keys(t.micro);
  if (enabledMicroIds(t).length < 2) errors.push('有効なミニゲーム（enabled: true）は 2 種類以上にしてください（同じゲームが続かないようにするため）');
  for (const id of ids) {
    const m = t.micro[id];
    positive(`micro.${id}.baseMs`, m.baseMs);
    // 最高速度時の制限時間（startMicroRound と同じ丸め）
    const fastest = Math.round(m.scales ? m.baseMs / t.speed.max : m.baseMs);
    if (fastest < MIN_PLAYABLE_MS) {
      errors.push(`micro.${id}: 最高速度（×${t.speed.max}）の制限時間が ${fastest}ms で、${MIN_PLAYABLE_MS}ms 未満です`);
    }
    for (const [k, v] of Object.entries(m.params)) {
      if (!Number.isFinite(v)) errors.push(`micro.${id}.params.${k} が数値ではありません`);
      else if (k.endsWith('Ms')) positive(`micro.${id}.params.${k}`, v);
      if (k.endsWith('Ratio') && !(v > 0 && v <= 1)) errors.push(`micro.${id}.params.${k} は 0 より大きく 1 以下にしてください（今は ${v}）`);
      // xxxMin / xxxMinMs / min と、対になる Max の大小
      const maxKey = k === 'min' ? 'max' : k.includes('Min') ? k.replace('Min', 'Max') : null;
      if (maxKey && maxKey in m.params && v > m.params[maxKey]) {
        errors.push(`micro.${id}.params: ${k}（${v}）が ${maxKey}（${m.params[maxKey]}）より大きくなっています`);
      }
    }
  }
  return errors;
}

// 何ステージ目か → スピード倍率。everyStages ごとに step ずつ速くなり、max で頭打ち。
// 式は core.ts の旧実装と同じ順で計算し、浮動小数の結果まで一致させる
export const speedForStage = (stage: number, t: Tuning = TUNING): number =>
  Math.min(t.speed.max, 1 + Math.floor((stage - 1) / t.speed.everyStages) * t.speed.step);

// ルール説明の文言。数値を変えたときに説明だけ古いまま残らないよう、調整値から作る
export const speedUpRuleText = (t: Tuning = TUNING): string => `${t.speed.everyStages}ステージごとにスピードアップ`;
