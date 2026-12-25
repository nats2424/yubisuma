// YouTube への投稿（GitHub Actions 用。依存パッケージなし）。
//   node upload.mjs check <名前>...   内容の検証と一覧表示だけ（鍵は使わない）
//   node upload.mjs upload <名前>...  投稿する（鍵は環境変数から読む）
// 投稿の中身は posts/<名前>.json。書き方は README.md
import { appendFileSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const SNS_DIR = resolve(HERE, '..');
const KEYS = ['video', 'title', 'description', 'privacy', 'publishAt', 'syntheticMedia', 'tags'];
const NAME = /^[a-z0-9][a-z0-9-]{0,60}$/;

/** 投稿の内容を検証して、問題の一覧を返す（空なら問題なし）。時刻は now を渡す */
export function validatePost(post, now) {
  if (typeof post !== 'object' || post === null || Array.isArray(post)) return ['JSON のオブジェクトではない'];
  const errors = [];
  for (const k of Object.keys(post)) if (!KEYS.includes(k)) errors.push(`知らない項目：${k}`);
  const { video, title, description, privacy, publishAt, syntheticMedia, tags } = post;
  // 仮の動画（ファイル名に DO-NOT-POST）を誤って出さないようにする
  if (typeof video !== 'string' || !video.endsWith('.mp4')) errors.push('video は .mp4 のパス');
  else if (/do-not-post/i.test(video)) errors.push('video は公開しない印（DO-NOT-POST）の付いた動画');
  if (typeof title !== 'string' || !title.trim() || [...title].length > 100 || /[<>]/.test(title)) {
    errors.push('title は 1〜100 文字で、< > を使わない');
  }
  if (typeof description !== 'string' || Buffer.byteLength(description) > 5000 || /[<>]/.test(description)) {
    errors.push('description は 5000 バイトまでで、< > を使わない');
  }
  if (!['private', 'unlisted', 'public'].includes(privacy)) errors.push('privacy は private / unlisted / public');
  if (typeof syntheticMedia !== 'boolean') errors.push('syntheticMedia は true / false（合成音声や AI の絵を使ったら true）');
  if (tags !== undefined && !(Array.isArray(tags) && tags.every((t) => typeof t === 'string'))) errors.push('tags は文字列の配列');
  if (publishAt !== undefined) {
    // 時差の書き忘れで 9 時間ずれるのを防ぐため、+09:00 などを必須にする
    const ok = typeof publishAt === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?(Z|[+-]\d\d:\d\d)$/.test(publishAt);
    const at = ok ? Date.parse(publishAt) : NaN;
    if (Number.isNaN(at)) errors.push('publishAt は 2026-12-29T18:30:00+09:00 の形');
    else if (at <= now) errors.push('publishAt がもう過ぎている');
    if (privacy !== 'public') errors.push('publishAt を使うときは privacy を public にする');
  }
  return errors;
}

/** YouTube に送る形にする。予約のときは「非公開＋公開日時」で送る決まり */
export function toResource(post) {
  const status = {
    privacyStatus: post.publishAt ? 'private' : post.privacy,
    selfDeclaredMadeForKids: false,
    containsSyntheticMedia: post.syntheticMedia,
  };
  if (post.publishAt) status.publishAt = new Date(post.publishAt).toISOString();
  return {
    snippet: {
      title: post.title,
      description: post.description,
      categoryId: '20', // ゲーム
      defaultLanguage: 'ja',
      ...(post.tags ? { tags: post.tags } : {}),
    },
    status,
  };
}

export function loadPost(name, now, snsDir = SNS_DIR) {
  if (!NAME.test(name)) throw new Error(`投稿の名前が正しくない（英小文字・数字・ハイフンだけ）：${JSON.stringify(name)}`);
  const post = JSON.parse(readFileSync(join(snsDir, 'youtube', 'posts', `${name}.json`), 'utf8'));
  const errors = validatePost(post, now);
  if (errors.length) throw new Error(`${name}：${errors.join('／')}`);
  // リンクをたどった先も含めて marketing/sns の外のファイルを送らない
  const root = realpathSync(snsDir);
  const file = realpathSync(resolve(root, post.video));
  if (!file.startsWith(root + sep)) throw new Error(`${name}：video が marketing/sns の外にある`);
  return { name, post, file, bytes: statSync(file).size };
}

const jst = (iso) => new Date(iso).toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo', dateStyle: 'medium', timeStyle: 'short' });
const when = (post) => (post.publishAt ? `${jst(post.publishAt)}（日本時間）に公開` : `すぐ投稿（${post.privacy}）`);

function report(text) {
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
}

/** 失敗の理由だけを取り出す。応答をそのまま出すと、公開のログに余計なものが残るおそれがある */
async function reason(res) {
  const body = await res.json().catch(() => ({}));
  const e = body.error;
  return typeof e === 'string' ? e : (e?.errors?.[0]?.reason ?? e?.status ?? '理由不明');
}

export async function getAccessToken(env, fetchFn = fetch) {
  const need = ['YT_CLIENT_ID', 'YT_CLIENT_SECRET', 'YT_REFRESH_TOKEN'];
  const missing = need.filter((k) => !env[k]?.trim());
  if (missing.length) throw new Error(`Environment「youtube」の Secrets に無い：${missing.join('・')}`);
  const res = await fetchFn('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: env.YT_CLIENT_ID.trim(),
      client_secret: env.YT_CLIENT_SECRET.trim(),
      refresh_token: env.YT_REFRESH_TOKEN.trim(),
    }),
  });
  if (!res.ok) throw new Error(`Google の認証に失敗（${await reason(res)}）。invalid_grant ならリフレッシュトークンを取り直す`);
  return (await res.json()).access_token;
}

export async function uploadPost({ post, file, bytes }, token, fetchFn = fetch) {
  const init = await fetchFn('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Type': 'video/mp4',
      'X-Upload-Content-Length': String(bytes),
    },
    body: JSON.stringify(toResource(post)),
  });
  if (!init.ok) throw new Error(`投稿の開始に失敗（${init.status} ${await reason(init)}）`);
  const url = init.headers.get('location');
  if (!url) throw new Error('投稿先の URL が返ってこなかった');
  // 自動でやり直さない：応答だけが失われた場合に、同じ動画が 2 本出るのを避ける
  const put = await fetchFn(url, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'video/mp4' },
    body: readFileSync(file),
  });
  if (!put.ok) throw new Error(`動画の送信に失敗（${put.status} ${await reason(put)}）。やり直す前に YouTube Studio で届いていないか確かめる`);
  return put.json();
}

async function main([mode, ...names]) {
  if (!['check', 'upload'].includes(mode) || !names.length) throw new Error('使い方：upload.mjs check|upload <名前>...');
  const posts = names.map((n) => loadPost(n, Date.now()));
  if (mode === 'check') {
    for (const { name, post, bytes } of posts) {
      report(
        `## ${name}\n\n- 公開：${when(post)}\n- 動画：\`${post.video}\`（${(bytes / 1e6).toFixed(1)} MB）\n- AI・合成の表示：${post.syntheticMedia ? 'あり' : 'なし'}\n\n` +
          `タイトルと説明：\n\n~~~text\n${post.title}\n\n${post.description}\n~~~\n`,
      );
    }
    return;
  }
  const token = await getAccessToken(process.env);
  for (const p of posts) {
    const video = await uploadPost(p, token);
    const got = video.status?.privacyStatus;
    const want = toResource(p.post).status.privacyStatus;
    report(`## ${p.name} を投稿した\n\n- https://youtu.be/${video.id}\n- ${when(p.post)}\n- YouTube 側の状態：${got}\n`);
    if (got !== want) throw new Error(`公開範囲が指定（${want}）と違う（${got}）。YouTube Studio で確かめる`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((e) => {
    console.error(`::error::${e.message}`);
    process.exit(1);
  });
}
