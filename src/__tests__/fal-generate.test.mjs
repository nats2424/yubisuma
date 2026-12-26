import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MAX_SECONDS, MODELS, describeJob, estimateUsd, generate, loadJob, validateJob } from '../../marketing/sns/video/generate/generate.mjs';

const draft = { model: 'veo3.1-lite', prompt: '湯気の立つ鍋', seconds: 4, output: 'materials/a/b.mp4' };
const final = { ...draft, model: 'kling-v3-pro', seconds: 5 };
const env = { FAL_KEY: 'himitsu', GITHUB_REPOSITORY: 'o/r', GITHUB_SHA: 'abc' };
const json = (body, init) => new Response(JSON.stringify(body), init);
const mp4 = () => new Response(Buffer.from('\0\0\0\x18ftypmp42'));

/** fal の代わり。送られてきた内容を控え、routes で応答を差し替える */
function fakeFal(routes = {}) {
  const calls = [];
  const base = 'https://queue.fal.run/fal-ai/x/requests/r1';
  const fetchFn = async (url, init = {}) => {
    const method = init.method ?? 'GET';
    calls.push({ method, url, init });
    if (method === 'HEAD') return (routes.head ?? (() => new Response(null)))();
    if (method === 'POST') {
      return (routes.submit ?? (() => json({ request_id: 'r1', status_url: `${base}/status`, response_url: base, cancel_url: `${base}/cancel` })))();
    }
    if (method === 'PUT') return json({ status: 'OK' });
    if (url.endsWith('/status')) return (routes.status ?? (() => json({ status: 'COMPLETED' })))();
    if (url === base) return (routes.result ?? (() => json({ video: { url: 'https://media.test/v.mp4' } })))();
    return (routes.file ?? mp4)();
  };
  return { calls, opts: { fetchFn, sleep: async () => {}, polls: 3, log: () => {} } };
}

describe('動画生成の設定の検証と費用ガード', () => {
  it('正しい設定は通る', () => {
    expect(validateJob(draft)).toEqual([]);
    expect(validateJob({ ...final, image: 'materials/a/ref.png' })).toEqual([]);
  });
  it.each([
    ['許可リストにないモデル', { model: 'fal-ai/veo3.1' }],
    ['オブジェクトの元からある名前', { model: 'constructor' }],
    ['モデルが対応しない秒数', { seconds: 5 }],
    ['文字の秒数', { seconds: '4' }],
    ['0 秒', { seconds: 0 }],
    ['空のプロンプト', { prompt: ' ' }],
    ['素材の置き場所の外への出力', { output: '../youtube/x.mp4' }],
    ['画像でない参照', { image: 'https://example.test/a.png' }],
    ['音声を付ける指定', { generate_audio: true }],
  ])('%s は止める', (_, patch) => {
    expect(validateJob({ ...draft, ...patch })).not.toEqual([]);
  });
  it('モデルが対応していても、1 回の上限を超える秒数は止める', () => {
    expect(MODELS['kling-v3-pro'].seconds).toContain(MAX_SECONDS + 1);
    expect(validateJob({ ...final, seconds: MAX_SECONDS })).toEqual([]);
    expect(validateJob({ ...final, seconds: MAX_SECONDS + 1 })).not.toEqual([]);
  });
  it('見積もりは秒数×単価で、表示にも出る', () => {
    expect(estimateUsd(draft)).toBe(0.12);
    expect(estimateUsd(final)).toBe(0.56);
    expect(describeJob('x', final)).toContain('US$0.560');
  });
  it('リポジトリの見本が読め、フォルダの外を指す名前は断る', () => {
    expect(loadJob('example-draft').model).toBe('veo3.1-lite');
    expect(() => loadJob('../example-draft')).toThrow();
  });
  it('出力がもうあるとき・参照画像が無いときは、払う前に止める', () => {
    const dir = mkdtempSync(join(tmpdir(), 'fal-'));
    const put = (path, text) => {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), text);
    };
    put('generate/jobs/ok.json', JSON.stringify(draft));
    put('generate/jobs/no-image.json', JSON.stringify({ ...draft, image: 'materials/a/ref.png' }));
    expect(loadJob('ok', dir)).toEqual(draft);
    expect(() => loadJob('no-image', dir)).toThrow('image が無い');
    put(draft.output, 'x');
    expect(() => loadJob('ok', dir)).toThrow('もうある');
  });
});

describe('fal への依頼', () => {
  it.each([[draft], [final], [{ ...draft, image: 'a.png' }], [{ ...final, image: 'a.png' }]])('必ず音声なしで、1 回だけ送る（%j）', async (job) => {
    const { calls, opts } = fakeFal();
    expect((await generate(job, env, opts)).requestId).toBe('r1');
    const posts = calls.filter((c) => c.method === 'POST');
    expect(posts).toHaveLength(1);
    const spec = MODELS[job.model];
    expect(posts[0].url).toBe(`https://queue.fal.run/${job.image ? spec.image : spec.text}`);
    expect(JSON.parse(posts[0].init.body)).toMatchObject({ generate_audio: false, prompt: job.prompt });
    expect(posts[0].init.body.includes('https://raw.githubusercontent.com/o/r/abc/marketing/sns/video/a.png')).toBe(Boolean(job.image));
  });
  it('鍵は fal の待ち行列にだけ送る', async () => {
    const { calls, opts } = fakeFal();
    await generate({ ...final, image: 'a.png' }, env, opts);
    const withKey = calls.filter((c) => JSON.stringify(c.init).includes('himitsu'));
    expect(withKey.length).toBeGreaterThan(0);
    expect(withKey.every((c) => c.url.startsWith('https://queue.fal.run/'))).toBe(true);
  });
  it('応答に知らない URL があれば、鍵を送らずに止める', async () => {
    const { calls, opts } = fakeFal({ submit: () => json({ request_id: 'r1', status_url: 'https://evil.test/s' }) });
    await expect(generate(draft, env, opts)).rejects.toThrow('知らない URL');
    expect(calls).toHaveLength(1);
  });
  it('参照画像を外から読めないときは、依頼しない', async () => {
    const { calls, opts } = fakeFal({ head: () => new Response(null, { status: 404 }) });
    await expect(generate({ ...draft, image: 'a.png' }, env, opts)).rejects.toThrow('生成はしていない');
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
  });
  it('時間切れのときは取り消しを頼み、もう一度は送らない', async () => {
    const { calls, opts } = fakeFal({ status: () => json({ status: 'IN_PROGRESS' }) });
    await expect(generate(draft, env, opts)).rejects.toThrow('r1');
    expect(calls.map((c) => c.method)).toEqual(['POST', 'GET', 'GET', 'GET', 'PUT']);
  });
  it('状態の確認が一時的に失敗しても、続きを待つ', async () => {
    let n = 0;
    const { opts } = fakeFal({ status: () => (++n === 1 ? new Response('x', { status: 502 }) : json({ status: 'COMPLETED' })) });
    expect((await generate(draft, env, opts)).bytes.length).toBeGreaterThan(8);
  });
  it.each([
    ['依頼の失敗', { submit: () => json({ detail: [{ type: 'x', msg: 'bad\n::error::y' }] }, { status: 422 }) }],
    ['生成の失敗', { status: () => json({ status: 'COMPLETED', error: 'boom', error_type: 'internal' }) }],
    ['結果の失敗', { result: () => json({ detail: 'no' }, { status: 422 }) }],
    ['mp4 でないもの', { file: () => new Response('<html>') }],
  ])('%s は、鍵も改行も含まない文で伝える', async (_, routes) => {
    const err = await generate(draft, env, fakeFal(routes).opts).catch((e) => e);
    expect(err).toBeInstanceOf(Error);
    expect(err.message).not.toMatch(/himitsu|\n/);
  });
  it('改行の混ざった鍵は、値を出さずに、送る前に止める', async () => {
    const { calls, opts } = fakeFal();
    const err = await generate(draft, { ...env, FAL_KEY: 'himi\ntsu' }, opts).catch((e) => e);
    expect(err.message).toContain('FAL_KEY');
    expect(err.message).not.toContain('himi');
    expect(calls).toHaveLength(0);
  });
});
