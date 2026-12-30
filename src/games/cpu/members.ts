// CPU の参加枠（ID・名前・強さ）の決め方。おためし部屋と、オンラインの部屋の「CPU を入れて始める」で同じ関数を使う。
// どちらも純粋関数（DOM・ストレージ・通信・時刻・乱数を使わない）。room/logic.ts からも import するので、通信の部品には依存しない
import { CPU_TIERS, CPU_TUNING, type CpuTier, type CpuTuning } from './tuning';

// CPU の判断（cpuKey / decideCpu）があるゲーム。ここにないゲームでは CPU を入れて始められない
const CPU_GAMES: readonly string[] = ['reaction', 'rush', 'quiz', 'bluff', 'majority', 'match'];
export const supportsCpu = (gameId: string): boolean => CPU_GAMES.includes(gameId);

// 一度に入れられる CPU の最大数（強さの段の数）
export const MAX_CPU_SEATS = CPU_TIERS.length;

// CPU の ID：cpu-1・cpu-2…。人間の ID と重ならない番号を選ぶ。ID の形に意味は持たせない（CPU かどうかは状態の cpus だけで決める）
export const assignCpuIdsAvoiding = (taken: ReadonlySet<string>, count: number): string[] => {
  const ids: string[] = [];
  for (let n = 1; ids.length < count; n++) {
    const id = `cpu-${n}`;
    if (!taken.has(id)) ids.push(id);
  }
  return ids;
};

// CPU の名前：段ごとの一覧の先頭。人間の名前やほかの CPU と同じなら予備に替える
export const assignCpuNames = (tiers: readonly CpuTier[], humanNames: string | readonly string[], t: CpuTuning = CPU_TUNING): string[] => {
  const used = new Set(typeof humanNames === 'string' ? [humanNames] : humanNames);
  return tiers.map((tier) => {
    const list = t.names[tier];
    const name = list.find((n) => !used.has(n)) ?? `${list[0]}${used.size}`.slice(0, 10);
    used.add(name);
    return name;
  });
};
