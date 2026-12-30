// ブラフゲームの全カットを、イラスト（scenes.js）＋実際のゲームの録画から mp4 にする。無音・1080×1920・30fps。
// 使い方: node render.mjs [場面名 …]          … materials/bluff-puchipuchi/<場面>.mp4 を書き出す（省くと全部）
//         node render.mjs --still <フォルダ> 場面@秒 …   … 1 コマだけ png で見る（絵の確認用）
// 先に ../record-bluff.mjs で録画を撮っておく。長さは edit-yt.json / edit-ig.json の dur に合わせてある
import { chromium } from '/tmp/tools/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const FFMPEG = process.env.FFMPEG ?? '/tmp/tools/node_modules/ffmpeg-static/ffmpeg';
const FPS = 30;
const mat = path.resolve(here, '../materials/bluff-puchipuchi');
// 台本の長さより少しだけ長く書き出す（余りは使われない）。録画の名前（watch・lobby）と同じ場面名にしない（録画を上書きする）
const LEN = { q: 3.2, vote: 7.6, answer: 2.5, fooled: 4.5, score: 2.7, name: 1.9, together: 3.2 };
let args = process.argv.slice(2);
const still = args[0] === '--still' ? path.resolve(args[1]) : null;
if (still) args = args.slice(2);

// 録画をコマに分ける（ブラウザに貼るため）
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bluff-rec-'));
const frames = {};
for (const name of ['watch', 'lobby']) {
  const dir = path.join(tmp, name);
  fs.mkdirSync(dir);
  const r = spawnSync(FFMPEG, ['-loglevel', 'error', '-i', path.join(mat, `${name}.mp4`), '-q:v', '2', path.join(dir, '%05d.jpg')], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`録画を読めない: ${name}`);
  frames[name] = fs.readdirSync(dir).length;
}
const b = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium', args: ['--no-sandbox', '--allow-file-access-from-files'] });
const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
let pageError;
p.on('pageerror', (e) => { pageError = e; });
await p.goto(pathToFileURL(path.resolve(here, '../illust-majority/scene.html')).href);
await p.evaluate(([rec, n]) => { window.REC = rec; window.FRAMES = n; }, [pathToFileURL(tmp).href, frames]);
await p.addScriptTag({ path: path.join(here, 'scenes.js') });
if (pageError) throw pageError;
const draw = async (name, t) => { await p.evaluate(([n, s]) => window.draw(n, s), [name, t]); if (pageError) throw pageError; };

if (still) {
  fs.mkdirSync(still, { recursive: true });
  for (const a of args) { const [name, t] = a.split('@'); await draw(name, Number(t)); await p.screenshot({ path: path.join(still, `${name}-${t}.png`) }); }
} else {
  for (const name of args.length ? args : Object.keys(LEN)) {
    if (!LEN[name]) throw new Error(`場面がない: ${name}`);
    const file = path.join(mat, `${name}.mp4`);
    const enc = spawn(FFMPEG, ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-an',
      '-vf', 'scale=in_range=pc:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-movflags', '+faststart', '-map_metadata', '-1', file], { stdio: ['pipe', 'inherit', 'inherit'] });
    const done = new Promise((r) => enc.on('close', r));
    for (let i = 0; i < Math.round(LEN[name] * FPS); i++) {
      await draw(name, i / FPS);
      const jpg = await p.screenshot({ type: 'jpeg', quality: 95 });
      if (!enc.stdin.write(jpg)) await new Promise((r) => enc.stdin.once('drain', r));
    }
    enc.stdin.end();
    if (await done !== 0) throw new Error(`ffmpeg 失敗: ${name}`);
    console.log(`できた: ${name}.mp4（${LEN[name]} 秒・${(fs.statSync(file).size / 1048576).toFixed(1)}MB）`);
  }
}
await b.close();
fs.rmSync(tmp, { recursive: true, force: true });
