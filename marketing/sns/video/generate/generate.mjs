// fal.ai で動画の素材を 1 本作る（GitHub Actions 用。依存パッケージなし）。
//   node generate.mjs check <名前>   設定の検証と見積もりだけ（鍵は使わない）
//   node generate.mjs run <名前>     生成する（鍵 FAL_KEY は環境変数から読む。無ければドライランで止まる）
// 設定は jobs/<名前>.json。書き方と費用の決まりは ../README.md の「ルート 3」
import { appendFileSync, existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const VIDEO_DIR = resolve(HERE, '..');
const QUEUE = 'https://queue.fal.run/';
const KEYS = ['model', 'prompt', 'image', 'seconds', 'output'];
const NAME = /^[a-z0-9][a-z0-9-]{0,60}$/;
const OUTPUT = /^materials\/[a-z0-9][a-z0-9-]*\/[a-z0-9][a-z0-9-]*\.mp4$/;

/** 1 回（＝動画 1 本）あたりの秒数の上限。打ち間違いで高い動画を作らないため、モデルの上限（Kling は 15 秒）より短くする */
export const MAX_SECONDS = 10;
/** 単価を公式ページで確かめた日。単価は自動では更新されない */
const PRICE_CHECKED = '2026-12-26';

/**
 * 使ってよいモデルの一覧。ここに無いモデルは動かない。
 * 単価は音声なしのときの 1 秒あたり US$（https://fal.ai/models/<endpoint>/llms.txt の Pricing）。
 * 音声ありは高くなるので、generate_audio は設定から変えられないようにしてある
 */
export const MODELS = {
  'veo3.1-lite': {
    label: 'Veo 3.1 Lite（下書き・720p・音声なし）',
    usdPerSecond: 0.03,
    seconds: [4, 6, 8],
    text: 'fal-ai/veo3.1/lite',
    image: 'fal-ai/veo3.1/lite/image-to-video',
    // auto_fix を切る：レビュー済みのプロンプトを、fal 側で勝手に書き換えさせない
    input: (job, image) => ({
      prompt: job.prompt,
      duration: `${job.seconds}s`,
      resolution: '720p',
      aspect_ratio: '9:16',
      generate_audio: false,
      auto_fix: false,
      ...(image ? { image_url: image } : {}),
    }),
  },
  'kling-v3-pro': {
    label: 'Kling 3.0 Pro（本番・音声なし）',
    usdPerSecond: 0.112,
    seconds: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    text: 'fal-ai/kling-video/v3/pro/text-to-video',
    image: 'fal-ai/kling-video/v3/pro/image-to-video',
    // 参照画像があるときは縦横比の指定がなく、画像の比率で出てくる
    input: (job, image) => ({
      prompt: job.prompt,
      duration: String(job.seconds),
      generate_audio: false,
      ...(image ? { start_image_url: image } : { aspect_ratio: '9:16' }),
    }),
  },
};

/** 設定を検証して、問題の一覧を返す（空なら問題なし） */
export function validateJob(job) {
  if (typeof job !== 'object' || job === null || Array.isArray(job)) return ['JSON のオブジェクトではない'];
  const errors = [];
  for (const k of Object.keys(job)) if (!KEYS.includes(k)) errors.push(`知らない項目：${k}`);
  const { model, prompt, image, seconds, output } = job;
  const spec = typeof model === 'string' && Object.hasOwn(MODELS, model) ? MODELS[model] : undefined;
  if (!spec) errors.push(`model は許可リストにあるものだけ（${Object.keys(MODELS).join(' / ')}）`);
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 2500) errors.push('prompt は 1〜2500 文字');
  if (!Number.isInteger(seconds) || seconds > MAX_SECONDS) errors.push(`seconds は ${MAX_SECONDS} 以下の整数（1 回あたりの上限）`);
  else if (spec && !spec.seconds.includes(seconds)) {
    errors.push(`${model} の seconds は ${spec.seconds.filter((s) => s <= MAX_SECONDS).join('・')} のどれか`);
  }
  if (image !== undefined && (typeof image !== 'string' || !/^[\w./-]+\.(png|jpe?g)$/i.test(image))) {
    errors.push('image は marketing/sns/video/ から見た .png / .jpg のパス（半角英数）');
  }
  if (typeof output !== 'string' || !OUTPUT.test(output)) errors.push('output は materials/<企画名>/<名前>.mp4（英小文字・数字・ハイフン）');
  return errors;
}

/** 見積もり（US$）。計算の誤差で端数が出ないように 0.001 ドル単位に丸める */
export const estimateUsd = (job) => Math.round(job.seconds * MODELS[job.model].usdPerSecond * 1000) / 1000;

export function loadJob(name, videoDir = VIDEO_DIR) {
  if (!NAME.test(name)) throw new Error(`設定の名前が正しくない（英小文字・数字・ハイフンだけ）：${JSON.stringify(name)}`);
  const job = JSON.parse(readFileSync(join(videoDir, 'generate', 'jobs', `${name}.json`), 'utf8'));
  const errors = validateJob(job);
  if (errors.length) throw new Error(`${name}：${errors.join('／')}`);
  // 同じ設定をもう一度動かして二重に払うのを防ぐ。作り直すときは output の名前を変える
  if (existsSync(join(videoDir, job.output))) throw new Error(`${name}：output がもうある（${job.output}）。作り直すなら名前を変える`);
  if (job.image) {
    const root = realpathSync(videoDir);
    const file = resolve(root, job.image);
    if (!existsSync(file)) throw new Error(`${name}：image が無い（${job.image}）`);
    if (!realpathSync(file).startsWith(root + sep)) throw new Error(`${name}：image が marketing/sns/video の外にある`);
  }
  return job;
}

/** 参照画像は、公開リポジトリのその時点のファイルを fal に読ませる（fal へのアップロードをしなくて済む） */
export function imageUrl(job, env) {
  if (!job.image) return null;
  if (!env.GITHUB_REPOSITORY || !env.GITHUB_SHA) throw new Error('参照画像を使う生成は GitHub Actions の中でだけ動く');
  return `https://raw.githubusercontent.com/${env.GITHUB_REPOSITORY}/${env.GITHUB_SHA}/marketing/sns/video/${job.image}`;
}

/** 失敗の理由だけを取り出す。応答をそのまま出すと、公開のログに余計なものが残るおそれがある */
function reason(body) {
  const d = Array.isArray(body?.detail) ? body.detail[0] : undefined;
  const text = [body?.error_type ?? d?.type, d?.msg ?? body?.error ?? (typeof body?.detail === 'string' ? body.detail : undefined)]
    .filter((v) => typeof v === 'string')
    .join('：');
  return text.replace(/\s+/g, ' ').slice(0, 200) || '理由不明';
}

const HISTORY = 'やり直す前に fal.ai の Dashboard の履歴を見る（動画ができていれば、もう一度払わずにそこから取れる）';

/** 生成して mp4 の中身と request_id を返す。課金される送信は 1 回だけで、自動ではやり直さない */
export async function generate(job, env, { fetchFn = fetch, sleep = wait, polls = 150, log = console.log } = {}) {
  const key = env.FAL_KEY.trim();
  // 改行などの混ざった鍵を fetch に渡すと、エラーの文に鍵の値が出てしまうので先に止める
  if (!/^[\x21-\x7e]+$/.test(key)) throw new Error('FAL_KEY の形が正しくない（空白や改行が混ざっていないか確かめて登録し直す）');
  const auth = { Authorization: `Key ${key}` };
  const spec = MODELS[job.model];
  const image = imageUrl(job, env);
  if (image) {
    const head = await fetchFn(image, { method: 'HEAD' });
    if (!head.ok) throw new Error(`参照画像を外から読めない（${head.status}）。生成はしていない`);
  }

  const submit = await fetchFn(QUEUE + (image ? spec.image : spec.text), {
    method: 'POST',
    // 待つのをやめた後で動き出して課金されないように、開始の期限を付ける
    headers: { ...auth, 'Content-Type': 'application/json', 'X-Fal-Request-Start-Timeout': '900' },
    body: JSON.stringify(spec.input(job, image)),
  });
  const queued = await submit.json().catch(() => ({}));
  if (!submit.ok) throw new Error(`生成の依頼に失敗（${submit.status} ${reason(queued)}）`);
  const { request_id: requestId, status_url: statusUrl, response_url: responseUrl, cancel_url: cancelUrl } = queued;
  // 鍵を付けて開く URL なので、fal の待ち行列の場所であることを確かめる
  for (const u of [statusUrl, responseUrl, cancelUrl]) {
    if (typeof u !== 'string' || !u.startsWith(QUEUE)) throw new Error(`fal の応答に知らない URL がある。${HISTORY}`);
  }
  log(`依頼した（request_id：${requestId}）。できるまで待つ`);

  let done = false;
  for (let i = 0; i < polls && !done; i++) {
    await sleep(10_000);
    // 状態の確認は課金されないので、一時的な失敗なら次の回でもう一度見る
    const res = await fetchFn(statusUrl, { headers: auth }).catch(() => null);
    const status = res?.ok ? await res.json().catch(() => ({})) : {};
    if (status.error || status.error_type) throw new Error(`生成に失敗（${reason(status)}）。request_id：${requestId}。${HISTORY}`);
    done = status.status === 'COMPLETED';
  }
  if (!done) {
    await fetchFn(cancelUrl, { method: 'PUT', headers: auth }).catch(() => null);
    throw new Error(`時間内に終わらなかったので取り消しを頼んだ。request_id：${requestId}。${HISTORY}`);
  }

  const res = await fetchFn(responseUrl, { headers: auth });
  const result = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`生成に失敗（${res.status} ${reason(result)}）。request_id：${requestId}。${HISTORY}`);
  const url = result.video?.url;
  if (typeof url !== 'string' || !url.startsWith('https://')) throw new Error(`動画の URL が返ってこなかった。request_id：${requestId}。${HISTORY}`);
  const file = await fetchFn(url); // 動画の置き場所には鍵を送らない
  const bytes = file.ok ? Buffer.from(await file.arrayBuffer()) : Buffer.alloc(0);
  if (bytes.toString('latin1', 4, 8) !== 'ftyp') throw new Error(`mp4 を受け取れなかった（${file.status}）。request_id：${requestId}。${HISTORY}`);
  return { bytes, requestId };
}

function report(text) {
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
}

export function describeJob(name, job) {
  const spec = MODELS[job.model];
  return (
    `## ${name} の見積もり：US$${estimateUsd(job).toFixed(3)}\n\n` +
    `- モデル：${spec.label}\n- 使う API：\`${job.image ? spec.image : spec.text}\`\n` +
    `- 長さ：${job.seconds} 秒 × US$${spec.usdPerSecond}/秒（単価は ${PRICE_CHECKED} に確認）\n` +
    `- 参照画像：${job.image ? `\`${job.image}\`` : 'なし'}\n- 出力先：\`marketing/sns/video/${job.output}\`\n` +
    `- 月の上限は US$20。生成の前に、fal.ai の Usage で今月の合計を確かめる\n\nプロンプト：\n\n~~~text\n${job.prompt}\n~~~\n`
  );
}

async function main([mode, name, ...rest]) {
  if (!['check', 'run'].includes(mode) || !name || rest.length) throw new Error('使い方：generate.mjs check|run <名前>');
  const job = loadJob(name);
  report(describeJob(name, job)); // 必ず、お金がかかる前に出す
  if (mode === 'check') return;
  if (!process.env.FAL_KEY?.trim()) {
    report('**FAL_KEY が無いので、ドライランで止めた（生成も課金もしていない）。**');
    return;
  }
  const { bytes, requestId } = await generate(job, process.env);
  // 鍵を持つジョブにはリポジトリへの書き込み権限を渡さないので、別の場所に出して次のジョブへ渡す
  const out = join(resolve(process.env.OUT_DIR || VIDEO_DIR), job.output);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, bytes);
  const record = {
    job: name,
    endpoint: MODELS[job.model][job.image ? 'image' : 'text'],
    seconds: job.seconds,
    estimatedUsd: estimateUsd(job),
    requestId,
    generatedAt: new Date().toISOString(),
  };
  writeFileSync(out.replace(/\.mp4$/, '.gen.json'), `${JSON.stringify(record, null, 2)}\n`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'generated=true\n');
  report(`**生成した**：\`${job.output}\`（${(bytes.length / 1e6).toFixed(1)} MB）。投稿はしていない`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((e) => {
    console.error(`::error::${e.message}`);
    process.exit(1);
  });
}
