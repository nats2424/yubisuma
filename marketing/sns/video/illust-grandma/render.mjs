// 検証動画（おばあちゃん・3秒ぴったり）の人物カット 6 本を、イラスト（scene.html）から mp4 にする。無音・1080×1920・30fps。
// 使い方: node render.mjs [出力フォルダ] [場面名 …]   例: node render.mjs ../materials/grandma-timing 03-retry
// 本物らしい AI 映像が届いたら、同じ名前の mp4 を置き換えるだけで差し替わる（edit.json は直さなくてよい）。
import { chromium } from '/tmp/tools/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const FFMPEG = process.env.FFMPEG ?? '/tmp/tools/node_modules/ffmpeg-static/ffmpeg';
const FPS = 30;
// 長さは materials/grandma-timing/edit.json の dur 以上にする（余りは使われない）
const LEN = { '01-intro': 3, '02-close': 1.7, '03-retry': 11.6, '04-joy': 3.8, '05-peek': 9.5, '06-handover': 5 };
const out = path.resolve(process.argv[2] ?? path.join(here, '../materials/grandma-timing'));
const names = process.argv.length > 3 ? process.argv.slice(3) : Object.keys(LEN);
fs.mkdirSync(out, { recursive: true });

const b = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
let pageError;
p.on('pageerror', (e) => { pageError = e; });
await p.goto(pathToFileURL(path.join(here, 'scene.html')).href);
for (const name of names) {
  if (!LEN[name]) throw new Error(`場面がない: ${name}`);
  const file = path.join(out, `${name}.mp4`);
  const enc = spawn(FFMPEG, ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-an',
    '-vf', 'scale=in_range=pc:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-movflags', '+faststart', '-map_metadata', '-1', file], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((r) => enc.on('close', r));
  for (let i = 0; i < Math.round(LEN[name] * FPS); i++) {
    await p.evaluate(([n, t]) => window.draw(n, t), [name, i / FPS]);
    if (pageError) throw pageError;
    const jpg = await p.screenshot({ type: 'jpeg', quality: 95 });
    if (!enc.stdin.write(jpg)) await new Promise((r) => enc.stdin.once('drain', r));
  }
  enc.stdin.end();
  if (await done !== 0) throw new Error(`ffmpeg 失敗: ${name}`);
  console.log(`できた: ${file}（${LEN[name]} 秒・${(fs.statSync(file).size / 1048576).toFixed(1)}MB）`);
}
await b.close();
