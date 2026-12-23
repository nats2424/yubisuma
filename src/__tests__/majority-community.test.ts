// 多数派ゲームの匿名集計（Issue #41）：基準・報告の条件・送受信の失敗が遊びに影響しないこと
import { describe, expect, it, vi } from 'vitest';
import { MIN_ANSWERS, MIN_REPORTS, isReady, parseStats, reportFor, sharePercent } from '../games/majority/community';
import { init, reduce, type MajorityState } from '../games/majority/logic';
import { loadStats, sendReport, type StatsDeps } from '../lib/communityStats';

const ids = ['a', 'b', 'c', 'd'];
const players = ids.map((id) => ({ id, name: id }));
const revealed = (answers: Record<string, 'a' | 'b'>, order = ids): MajorityState => {
  let s = init(order.map((id) => ({ id, name: id })), 0);
  for (const [id, choice] of Object.entries(answers)) s = reduce(s, { type: 'answer', choice }, id, 1);
  // 全員が答えると自動で結果発表になる。誰か欠けていれば時間切れ（system の next）で発表にする
  return s.phase === 'reveal' ? s : reduce(s, { type: 'next' }, 'system', 2);
};

describe('表示の基準', () => {
  it('回答数か部屋数が足りなければ出さない（薄い数字を出さない）', () => {
    expect(sharePercent({ a: 60, b: MIN_ANSWERS - 61, reports: 99 })).toBeNull();
    expect(sharePercent({ a: 80, b: 80, reports: MIN_REPORTS - 1 })).toBeNull();
    expect(isReady({ a: 0, b: 0, reports: 0 })).toBe(false);
  });
  it('基準に届けば整数 % で A + B = 100', () => {
    expect(sharePercent({ a: 62, b: 38, reports: MIN_REPORTS })).toEqual({ a: 62, b: 38 });
    const r = sharePercent({ a: 33, b: 67 + 1, reports: 30 })!;
    expect(r.a + r.b).toBe(100);
  });
});

describe('報告の条件', () => {
  it('全員が答えた結果発表だけ、票数とお題だけを報告する', () => {
    const s = revealed({ a: 'a', b: 'a', c: 'b', d: 'a' });
    const r = reportFor(s)!;
    expect(r).toEqual({ topic: s.questions[0].q, a: 3, b: 1 });
    // 個人を特定する値が入っていない
    expect(Object.keys(r).sort()).toEqual(['a', 'b', 'topic']);
  });
  it('人数が足りない・無回答がある・結果発表でないときは報告しない', () => {
    expect(reportFor(revealed({ a: 'a', b: 'b' }, ['a', 'b']))).toBeNull();
    expect(reportFor(revealed({ a: 'a', b: 'a', c: 'b' }))).toBeNull();
    expect(reportFor(init(players, 0))).toBeNull();
  });
});

describe('サーバーの返事の検証', () => {
  it('形の違う行は捨てる', () => {
    const out = parseStats([
      { topic: 'x', a: 60, b: 40, reports: 25 },
      { topic: 'y', a: -1, b: 40, reports: 25 },
      { topic: 3, a: 1, b: 1, reports: 1 },
      null,
      { topic: 'z', a: 1.5, b: 1, reports: 1 },
    ]);
    expect(Object.keys(out)).toEqual(['x']);
    expect(parseStats('nope')).toEqual({});
  });
});

describe('通信の失敗は遊びに影響しない', () => {
  const deps = (f: typeof fetch): StatsDeps => ({ fetch: f, base: 'https://x.supabase.co/', key: 'k', timeoutMs: 50 });
  it('送信：ネットワーク失敗・HTTP エラーでも例外を出さない', async () => {
    await expect(sendReport(deps(vi.fn().mockRejectedValue(new Error('down'))), { topic: 't', a: 2, b: 1 })).resolves.toBeUndefined();
    await expect(sendReport(deps(vi.fn().mockResolvedValue({ ok: false })), { topic: 't', a: 2, b: 1 })).resolves.toBeUndefined();
  });
  it('送信：URL・本文は票数とお題だけ、資格情報は送らない', async () => {
    const f = vi.fn().mockResolvedValue({ ok: true, json: async () => null });
    await sendReport(deps(f), { topic: 't', a: 2, b: 1 });
    const [u, init] = f.mock.calls[0];
    expect(u).toBe('https://x.supabase.co/rest/v1/rpc/majority_record');
    expect(JSON.parse(init.body)).toEqual({ p_topic: 't', p_a: 2, p_b: 1 });
    expect(init.credentials).toBe('omit');
  });
  it('取得：失敗しても空、返事が壊れていても空', async () => {
    expect(await loadStats(deps(vi.fn().mockRejectedValue(new Error('x'))), ['t'])).toEqual({});
    expect(await loadStats(deps(vi.fn().mockResolvedValue({ ok: true, json: async () => 'bad' })), ['t'])).toEqual({});
  });
  it('取得：返事が来ないときは時間切れで諦める', async () => {
    const hang = vi.fn((_u: string, o: RequestInit) => new Promise((_r, rej) => o.signal!.addEventListener('abort', () => rej(new Error('abort')))));
    expect(await loadStats(deps(hang as unknown as typeof fetch), ['t'])).toEqual({});
  });
});
