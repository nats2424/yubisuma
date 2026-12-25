import { describe, expect, it } from 'vitest';
import { getAccessToken, loadPost, toResource, uploadPost, validatePost } from '../../marketing/sns/youtube/upload.mjs';

const now = Date.parse('2026-12-25T00:00:00Z');
const base = { video: 'video/a.mp4', title: '題', description: '説明', privacy: 'public', syntheticMedia: false };
const env = { YT_CLIENT_ID: 'id', YT_CLIENT_SECRET: 'himitsu', YT_REFRESH_TOKEN: 'rt' };
const json = (body, init) => new Response(JSON.stringify(body), init);

describe('YouTube 投稿の検証', () => {
  it('正しい内容は通る', () => {
    expect(validatePost(base, now)).toEqual([]);
    expect(validatePost({ ...base, publishAt: '2026-12-29T18:30:00+09:00' }, now)).toEqual([]);
  });
  it.each([
    ['公開しない印の動画', { video: 'video/x-DO-NOT-POST.mp4' }],
    ['長すぎるタイトル', { title: 'あ'.repeat(101) }],
    ['合成の表示の書き忘れ', { syntheticMedia: undefined }],
    ['時差のない日時', { publishAt: '2026-12-29T18:30:00' }],
    ['過ぎた日時', { publishAt: '2026-12-24T18:30:00+09:00' }],
    ['公開でないのに予約', { privacy: 'unlisted', publishAt: '2026-12-29T18:30:00+09:00' }],
    ['項目名の打ち間違い', { publishat: 'x' }],
  ])('%s は止める', (_, patch) => {
    expect(validatePost({ ...base, ...patch }, now)).not.toEqual([]);
  });
  it('予約は非公開＋日時で送る', () => {
    const { status } = toResource({ ...base, publishAt: '2026-12-29T18:30:00+09:00' });
    expect(status).toMatchObject({ privacyStatus: 'private', publishAt: '2026-12-29T09:30:00.000Z' });
  });
  it('リポジトリのテスト用の投稿が読め、フォルダの外を指す名前は断る', () => {
    expect(loadPost('test-unlisted', now).bytes).toBeGreaterThan(0);
    expect(() => loadPost('../test-unlisted', now)).toThrow();
  });
});

describe('YouTube への送信', () => {
  it('鍵が足りないときは、名前だけを伝える', async () => {
    await expect(getAccessToken({ ...env, YT_REFRESH_TOKEN: '' })).rejects.toThrow('YT_REFRESH_TOKEN');
  });
  it('認証の失敗の文に鍵を含めない', async () => {
    const err = await getAccessToken(env, async () => json({ error: 'invalid_grant' }, { status: 400 })).catch((e) => e);
    expect(err.message).toContain('invalid_grant');
    expect(err.message).not.toContain('himitsu');
  });
  it('開始して、返ってきた URL に動画を送る', async () => {
    const calls = [];
    const fake = async (url, init) => {
      calls.push([init.method, String(url), init.body]);
      return calls.length === 1
        ? new Response(null, { status: 200, headers: { location: 'https://example.test/up' } })
        : json({ id: 'v1', status: { privacyStatus: 'unlisted' } });
    };
    const p = loadPost('test-unlisted', now);
    expect((await uploadPost(p, 'tok', fake)).id).toBe('v1');
    expect(calls[1].slice(0, 2)).toEqual(['PUT', 'https://example.test/up']);
    expect(calls[1][2].length).toBe(p.bytes);
  });
  it('途中で失敗したら、自動でやり直さない', async () => {
    let n = 0;
    const fake = async () => (++n === 1 ? new Response(null, { headers: { location: 'https://example.test/up' } }) : json({}, { status: 503 }));
    await expect(uploadPost(loadPost('test-unlisted', now), 'tok', fake)).rejects.toThrow('YouTube Studio');
    expect(n).toBe(2);
  });
});
