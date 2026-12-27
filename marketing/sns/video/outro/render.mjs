// 全動画の締め（outro.mp4）を作り直す。アプリのトップ・部屋の画面の見た目が変わったら回す。
// 使い方: node outro/render.mjs                       … materials/outro/outro.mp4 を書き出す
//         node outro/render.mjs --still <フォルダ> 秒 …  … 1 コマだけ png で見る
// 先に: リポジトリの直下で npm ci。道具は /tmp/tools（npm i playwright-core ffmpeg-static jsqr）
//
// アプリは今のソースをデモモードでビルドし、ブラウザの中だけで公開 URL の中身として見せる。
// 本番のサイトには 1 度もつながない（部屋を作らない・利用統計を汚さない）。画面の URL と QR は本物と同じ見た目になる。
import { chromium } from '/tmp/tools/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), repo = path.resolve(here, '../../../..'), mat = path.resolve(here, '../materials/outro');
const FFMPEG = process.env.FFMPEG ?? '/tmp/tools/node_modules/ffmpeg-static/ffmpeg';
const jsQR = createRequire('/tmp/tools/x.js')('jsqr');
const SITE = 'https://sukima-ee3.pages.dev/';
const FPS = 30, VIEW_H = 740;
const cfg = JSON.parse(fs.readFileSync(path.join(mat, 'outro.json'), 'utf8'));
const args = process.argv.slice(2), still = args[0] === '--still' ? path.resolve(args[1]) : null;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sukima-outro-')), dist = path.join(tmp, 'dist');

// Supabase・計測の設定を空にする（手元に .env.local があっても、本番につながらないデモモードにする）
const env = { ...process.env, VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '', VITE_UMAMI_WEBSITE_ID: '' };
const built = spawnSync('npx', ['vite', 'build', '--outDir', dist, '--logLevel', 'error'], { cwd: repo, env, stdio: 'inherit' });
if (built.status !== 0) throw new Error('アプリのビルドに失敗（先に npm ci）');

const b = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium', args: ['--no-sandbox', '--allow-file-access-from-files'] });
const ctx = await b.newContext({ viewport: { width: 360, height: VIEW_H }, deviceScaleFactor: 4, locale: 'ja-JP' });
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };
await ctx.route('**/*', (r) => {
  const u = new URL(r.request().url());
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return r.continue(); // 画面の文字の形（アプリと同じ Web フォント）
  if (`${u.origin}/` !== SITE) return r.abort();
  const file = path.join(dist, u.pathname === '/' ? 'index.html' : u.pathname);
  return fs.existsSync(file) ? r.fulfill({ body: fs.readFileSync(file), contentType: TYPE[path.extname(file)] ?? 'application/octet-stream' }) : r.fulfill({ status: 404, body: '' });
});
const p = await ctx.newPage();
const shot = async (name, loc = p) => { const f = path.join(tmp, `${name}.png`); await loc.screenshot({ path: f }); return pathToFileURL(f).href; };
await p.goto(`${SITE}?rec=1&seed=3&name=${encodeURIComponent('ユウ')}#/`);
const create = p.getByRole('button', { name: '部屋を作る' });
await create.waitFor();
await p.evaluate(() => document.fonts.ready);
const SHOTS = { avatar: pathToFileURL(path.join(repo, 'design/brand/patto/profile-1080.png')).href, home: await shot('home') };
const box = await create.boundingBox();
await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
await p.mouse.down();
await p.waitForTimeout(250);
SHOTS.pressed = await shot('pressed');
await p.mouse.up();
await p.locator('.invite-qr .qr').waitFor();
await p.evaluate(() => document.fonts.ready);
await p.waitForTimeout(800);
SHOTS.lobby = await shot('lobby');
SHOTS.qr = await shot('qr', p.locator('.invite-qr .qr'));
await ctx.close();

const s = await b.newPage({ viewport: { width: 1080, height: 1920 } });
let pageError;
s.on('pageerror', (e) => { pageError = e; });
await s.goto(pathToFileURL(path.join(here, 'scene.html')).href);
await s.evaluate((v) => Object.assign(window, v), { SHOTS, VIEW_H, BUTTON_Y: box.y + box.height / 2, CUT: cfg.cut });
const draw = async (t) => { await s.evaluate((x) => window.draw(x), t); if (pageError) throw pageError; };

if (still) {
  fs.mkdirSync(still, { recursive: true });
  for (const t of args.slice(2)) { await draw(Number(t)); await s.screenshot({ path: path.join(still, `outro-${t}.png`) }); }
} else {
  const out = path.join(mat, cfg.src);
  const enc = spawn(FFMPEG, ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-an',
    '-vf', 'scale=in_range=pc:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-movflags', '+faststart', '-map_metadata', '-1', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((r) => enc.on('close', r));
  for (let i = 0; i < Math.round(cfg.dur * FPS); i++) {
    await draw(i / FPS);
    const jpg = await s.screenshot({ type: 'jpeg', quality: 95 });
    if (!enc.stdin.write(jpg)) await new Promise((r) => enc.stdin.once('drain', r));
  }
  enc.stdin.end();
  if (await done !== 0) throw new Error('ffmpeg 失敗');
  // 見た人が QR を読み取って、誰もいない部屋に入らないようにする。書き出した mp4 の全コマで確かめる
  const raw = spawnSync(FFMPEG, ['-loglevel', 'error', '-ss', String(cfg.cut.room), '-i', out, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 2 ** 31 - 1 }).stdout;
  const size = 1080 * 1920 * 4, n = raw.length / size;
  if (!(n >= 1) || !Number.isInteger(n)) throw new Error('書き出した動画のコマを読めない');
  for (let i = 0; i < n; i++) if (jsQR(new Uint8ClampedArray(raw.subarray(i * size, (i + 1) * size)), 1080, 1920)) throw new Error(`QR が読み取れてしまう（${(cfg.cut.room + i / FPS).toFixed(2)} 秒）。scene.html の friend で隠し直す`);
  // 検査そのものが効いているか：隠していない QR は読み取れるはず
  const c = spawnSync(FFMPEG, ['-loglevel', 'error', '-i', fileURLToPath(SHOTS.lobby), '-vf', 'scale=720:1480', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 2 ** 28 }).stdout;
  if (!jsQR(new Uint8ClampedArray(c), 720, 1480)) throw new Error('隠していない QR も読み取れない。検査が働いていない');
  console.log(`できた: ${out}（${cfg.dur} 秒・QR は ${n} コマとも読み取れない）`);
}
await b.close();
fs.rmSync(tmp, { recursive: true, force: true });
