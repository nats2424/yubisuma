// 多数派ゲーム（大掃除）A 案・B 案の全カットを、イラスト（scene.html）＋実際のゲームの録画から mp4 にする。無音・1080×1920・30fps。
// 使い方: node render.mjs [場面名 …]          … materials/majority-osoji/<場面>.mp4 を書き出す（省くと全部）
//         node render.mjs --still <フォルダ> 場面@秒 …   … 1 コマだけ png で見る（絵の確認用）
// 先に ../record-majority.mjs で録画を撮っておく。長さは edit-a.json / edit-b.json の dur に合わせてある
import { chromium } from '/tmp/tools/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const FFMPEG = process.env.FFMPEG ?? '/tmp/tools/node_modules/ffmpeg-static/ffmpeg';
const FPS = 30;
const mat = path.resolve(here, '../materials/majority-osoji');
// 台本の長さより少しだけ長く書き出す（余りは使われない）
const LEN = { 'a1-room': 2, 'question-a': 2.9, 'a3-pick': 2.6, 'result-a': 1.7, 'a5-huh': 1.8, rule: 1.7, name: 1.8, end: 2.8, 'b1-lineup': 2.4, 'question-b': 4.7, 'b3-wait': 3.7, 'result-b': 2.4, 'b5-hit': 1.4 };
let args = process.argv.slice(2);
const still = args[0] === '--still' ? path.resolve(args[1]) : null;
if (still) args = args.slice(2);

// 録画をコマに分ける（ブラウザに貼るため）
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'majority-rec-'));
const frames = {};
for (const f of fs.readdirSync(mat).filter((x) => /^(together|oneby)-\d\.mp4$/.test(x))) {
  const name = f.replace('.mp4', ''), dir = path.join(tmp, name);
  fs.mkdirSync(dir);
  const r = spawnSync(FFMPEG, ['-loglevel', 'error', '-i', path.join(mat, f), '-q:v', '2', path.join(dir, '%05d.jpg')], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`録画を読めない: ${f}`);
  frames[name] = fs.readdirSync(dir).length;
}
const b = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium', args: ['--no-sandbox', '--allow-file-access-from-files'] });
const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
let pageError;
p.on('pageerror', (e) => { pageError = e; });
await p.goto(pathToFileURL(path.join(here, 'scene.html')).href);
await p.evaluate(([rec, n]) => { window.REC = rec; window.FRAMES = n; }, [pathToFileURL(tmp).href, frames]);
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
