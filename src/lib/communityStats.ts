// 多数派ゲームの匿名集計の送受信（Supabase の関数を REST で呼ぶ。設計 docs/dev/12-majority-community-stats.md）。
// - 遊びを止めないため、すべて「失敗しても黙って捨てる」。待たせない・再送しない・例外を外に出さない
// - 送るのは お題の文面と A/B の票数だけ。部屋コード・名前・ID は渡さない
// - VITE_COMMUNITY_STATS=on のときだけ動く（本番は PO の承認後に on にする）。テスト・録画モードでは動かない
import { parseStats, type Report, type TopicStat } from '../games/majority/community';
import { isRecordingMode } from './recording';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const flag = import.meta.env.VITE_COMMUNITY_STATS as string | undefined;

export type StatsDeps = {
  fetch: typeof fetch;
  base: string;
  key: string;
  timeoutMs: number;
};

const call = async (d: StatsDeps, fn: string, body: unknown): Promise<unknown> => {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), d.timeoutMs);
  try {
    const res = await d.fetch(`${d.base.replace(/\/$/, '')}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { apikey: d.key, Authorization: `Bearer ${d.key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctl.signal,
      // Cookie などの資格情報は送らない
      credentials: 'omit',
    });
    if (!res.ok) return null;
    return await res.json().catch(() => null);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
};

export const sendReport = async (d: StatsDeps, r: Report): Promise<void> => {
  await call(d, 'majority_record', { p_topic: r.topic, p_a: r.a, p_b: r.b });
};

export const loadStats = async (d: StatsDeps, topics: string[]): Promise<Record<string, TopicStat>> =>
  parseStats(await call(d, 'majority_stats', { p_topics: topics.slice(0, 20) }));

const browserDeps = (): StatsDeps | null =>
  flag === 'on' && url && key && import.meta.env.MODE !== 'test' && !isRecordingMode()
    ? { fetch: (...a) => fetch(...a), base: url, key, timeoutMs: 5000 }
    : null;

export const communityStatsEnabled = (): boolean => browserDeps() !== null;

// 同じお題の取得は 1 回だけ（部屋の中で何度も画面が描き直されても通信しない）
const cache = new Map<string, Promise<Record<string, TopicStat>>>();

export const reportMajority = (r: Report): void => {
  const d = browserDeps();
  if (d) void sendReport(d, r);
};

export const getMajorityStats = (topics: string[]): Promise<Record<string, TopicStat>> => {
  const d = browserDeps();
  if (!d) return Promise.resolve({});
  const id = topics.join('\n');
  let p = cache.get(id);
  if (!p) {
    p = loadStats(d, topics);
    cache.set(id, p);
  }
  return p;
};
