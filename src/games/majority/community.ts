// 「みんなの傾向」（SUKIMA で遊んだ人の匿名集計）の純粋関数。通信は src/lib/communityStats.ts が行う。
// 世間一般の調査ではなく、SUKIMA の部屋で遊んだ人の集計なので、画面では「世間」とは書かない。
import type { MajorityState } from './logic';

// 表示の基準。薄い数字を出さないための値（理由：docs/dev/12-majority-community-stats.md）
// - 100 票：95% 信頼区間でおよそ ±10 ポイント。「だいたいどっち寄りか」を言える最小ライン
// - 20 部屋：同じ友達グループの回答はそろいやすいので、少数の部屋に偏った数字を出さない
// サーバーの majority_stats（supabase/majority_tally.sql）にも同じ値がある
export const MIN_ANSWERS = 100;
export const MIN_REPORTS = 20;
// 1 部屋がこの人数に満たないと報告しない（ひとり・ふたりの部屋は多数派が決まらず、自作自演もしやすい）
export const MIN_REPORT_PLAYERS = 3;

export type TopicStat = { a: number; b: number; reports: number };
export type Report = { topic: string; a: number; b: number };

const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;

export const isReady = (t: TopicStat): boolean => t.a + t.b >= MIN_ANSWERS && t.reports >= MIN_REPORTS;

// 整数 % で返す（A + B = 100）。基準に届かなければ null。細かい小数で精度を装わない
export const sharePercent = (t: TopicStat): { a: number; b: number } | null => {
  if (!isReady(t)) return null;
  const a = Math.round((t.a / (t.a + t.b)) * 100);
  return { a, b: 100 - a };
};

// 結果発表（reveal）のときの、このラウンドの報告。報告しない条件なら null
export const reportFor = (s: MajorityState): Report | null => {
  if (s.phase !== 'reveal' || s.order.length < MIN_REPORT_PLAYERS) return null;
  const q = s.questions[s.round - 1];
  if (!q) return null;
  const votes = s.order.map((id) => s.answers[id]);
  const a = votes.filter((v) => v === 'a').length;
  const b = votes.filter((v) => v === 'b').length;
  // 無回答が混じる部屋は、同数や少数の票が偏りやすいので送らない（全員が答えたラウンドだけ）
  if (a + b !== s.order.length) return null;
  return { topic: q.q, a, b };
};

// サーバーの返事は信用しない。形が違うものは捨てる
export const parseStats = (data: unknown): Record<string, TopicStat> => {
  const out: Record<string, TopicStat> = {};
  if (!Array.isArray(data)) return out;
  for (const row of data) {
    if (typeof row !== 'object' || row === null) continue;
    const r = row as Record<string, unknown>;
    if (typeof r.topic !== 'string' || !isCount(r.a) || !isCount(r.b) || !isCount(r.reports)) continue;
    out[r.topic] = { a: r.a, b: r.b, reports: r.reports };
  }
  return out;
};
