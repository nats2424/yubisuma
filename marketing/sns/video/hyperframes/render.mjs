// コード描画：HyperFrames の場面（フォルダ）を mp4 にする。できた mp4 は edit.mjs の素材（clips の src）に使う。
// 使い方: node render.mjs <場面のフォルダ> <出力.mp4> [hyperframes render の追加の引数 …]
// 例:     node render.mjs grandma-44 /tmp/44.mp4
//         node render.mjs grandma-44 /tmp/44.mp4 --variables '{"note":""}'
//
// 直接 `npx hyperframes render` を使わず、これを通す理由：
//  - 利用状況の送信（既定でオン）と自動更新の確認を必ず切る
//  - ffmpeg・ffprobe は npm で固定した版を使う（Actions の実行環境には入っていない）
//  - フォントを ../fonts から写す（場面ごとに 2.5MB をコミットしない）
//  - 色の決まりを、つなぐ相手に合わせる。HyperFrames は BT.709、既存の素材（illust-grandma・ゲーム録画）は BT.601（印なし）なので、
//    そのまま edit.mjs でつなぐと、この場面だけ緑や赤の色味がずれる
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const [dirArg, outArg, ...extra] = process.argv.slice(2);
if (!dirArg || !outArg) { console.error('使い方: node render.mjs <場面のフォルダ> <出力.mp4> [追加の引数 …]'); process.exit(2); }
const dir = path.resolve(dirArg), out = path.resolve(outArg);
if (!fs.existsSync(path.join(dir, 'index.html'))) { console.error(`エラー: ${dir}/index.html がない`); process.exit(1); }

const bin = path.join(here, 'node_modules/hyperframes/bin/hyperframes.mjs');
if (!fs.existsSync(bin)) { console.error('エラー: 道具が入っていない。marketing/sns/video/hyperframes で npm ci を実行する'); process.exit(1); }
const require = createRequire(import.meta.url);
const env = {
  ...process.env,
  HYPERFRAMES_NO_TELEMETRY: '1', DO_NOT_TRACK: '1', HYPERFRAMES_NO_UPDATE_CHECK: '1',
  HYPERFRAMES_FFMPEG_PATH: process.env.FFMPEG ?? require('ffmpeg-static'),
  HYPERFRAMES_FFPROBE_PATH: process.env.FFPROBE ?? require('@ffprobe-installer/ffprobe').path,
};

const fonts = path.join(dir, 'assets/fonts');
fs.mkdirSync(fonts, { recursive: true });
for (const f of ['DelaGothicOne-Regular.ttf', 'OFL.txt']) fs.copyFileSync(path.join(here, '../fonts', f), path.join(fonts, f));
fs.mkdirSync(path.dirname(out), { recursive: true });

const run = (args) => spawnSync(process.execPath, [bin, ...args], { stdio: 'inherit', env }).status ?? 1;
// 場面の書き方の誤り（時刻に依存しない動き・フォントの指定漏れなど）は、撮る前に止める
if (run(['lint', dir]) !== 0) { console.error('エラー: lint で止めた。上の指摘を直す'); process.exit(1); }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sukima-hf-'));
const raw = path.join(tmp, 'raw.mp4');
// もう一度圧縮するので、ここでは画質をほとんど落とさない（crf 8）
let code = run(['render', dir, '-o', raw, '--crf', '8', '--no-best-effort', ...extra]);
if (code === 0) {
  code = spawnSync(env.HYPERFRAMES_FFMPEG_PATH, ['-loglevel', 'error', '-y', '-i', raw,
    '-vf', 'scale=in_color_matrix=bt709:out_color_matrix=bt601:in_range=tv:out_range=tv:flags=accurate_rnd+full_chroma_int,setparams=color_primaries=unknown:color_trc=unknown:colorspace=unknown,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-c:a', 'copy', '-movflags', '+faststart', '-map_metadata', '-1', out], { stdio: 'inherit' }).status ?? 1;
}
fs.rmSync(tmp, { recursive: true, force: true });
if (code === 0) console.log(`できた: ${out}`);
process.exit(code);
