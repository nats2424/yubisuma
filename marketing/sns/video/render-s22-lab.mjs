// S-2-2「もしもラボ風」デザイン動画：HTML を 1 コマずつ撮って mp4 にする（AI 動画生成は使わない）。
// 使い方: node render-s22-lab.mjs <出力.mp4> [声フォルダ]
//   声フォルダに 1.wav（選択肢の読み上げ・3.2 秒〜）, 2.wav（一言・8.2 秒〜）, 3.wav（締め・10.5 秒〜）があれば重ねる（どれか欠けていてもよい）。
//   声を付けたときだけ「音声：VOICEVOX:あんこもん（合成音声です）」を画面に出す。声が無い版には出さない（嘘の表示になるため）。
// 環境変数: FFMPEG（既定 /tmp/tools/node_modules/ffmpeg-static/ffmpeg）, PW（playwright-core の場所）, CHROME（既定 /usr/bin/chromium）
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawnSync } from 'node:child_process'; import { pathToFileURL, fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const [out, voiceDir] = process.argv.slice(2);
if (!out) { console.error('使い方: node render-s22-lab.mjs <出力.mp4> [声フォルダ]'); process.exit(1); }
const FFMPEG = process.env.FFMPEG ?? '/tmp/tools/node_modules/ffmpeg-static/ffmpeg';
const { chromium } = await import(process.env.PW ?? '/tmp/tools/node_modules/playwright-core/index.mjs');
const FPS = 30, MAIN = 11.5, END = 1.5;
const cues = [['1.wav', 3.2], ['2.wav', 8.2], ['3.wav', 10.5]];
const voices = voiceDir ? cues.filter(([f]) => fs.existsSync(path.join(voiceDir, f))) : [];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 's22lab-'));
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
await page.addInitScript((c) => { window.__credit = c; }, voices.length > 0);
await page.goto(pathToFileURL(path.join(here, 's22-lab.html')).href);
await page.evaluate(() => document.fonts.ready);
const N = Math.round(MAIN * FPS);
for (let i = 0; i < N; i++) {
  await page.evaluate((t) => window.setT(t), i / FPS);
  await page.screenshot({ path: path.join(tmp, `f${String(i).padStart(4, '0')}.png`) });
}
await browser.close();
// 公式エンドカード（注記「※プレイは自動操作による再現です」はプレイ画面が無いので消す。edit.mjs と同じ点柄の貼り替え）
const card = path.resolve(here, '../../../design/brand/patto/video-endcard-1080x1920.png');
const clean = path.join(tmp, 'end.png');
spawnSync(FFMPEG, ['-loglevel', 'error', '-y', '-i', card, '-filter_complex', '[0:v]split[a][b];[b]crop=480:76:48:1596[p];[a][p]overlay=48:1428', '-frames:v', '1', clean], { stdio: 'inherit' });
const inputs = ['-framerate', String(FPS), '-i', path.join(tmp, 'f%04d.png'), '-loop', '1', '-framerate', String(FPS), '-t', String(END), '-i', clean];
let fc = `[0:v]format=yuv420p,setsar=1[m];[1:v]format=yuv420p,setsar=1[e];[m][e]concat=n=2:v=1:a=0[v];`;
const total = MAIN + END;
// 音声トラックは声が無くても必ず付ける（後から差し替えやすく、投稿アプリで無音扱いにならないよう長さを合わせる）
const aIn = [];
voices.forEach(([f, at], k) => { inputs.push('-i', path.join(voiceDir, f)); aIn.push(`[${k + 2}:a]adelay=${Math.round(at * 1000)}|${Math.round(at * 1000)},apad[a${k}]`); });
if (voices.length) fc += aIn.join(';') + `;${voices.map((_, k) => `[a${k}]`).join('')}amix=inputs=${voices.length}:normalize=0,atrim=duration=${total}[a]`;
else fc += `anullsrc=r=44100:cl=stereo,atrim=duration=${total}[a]`;
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
const r = spawnSync(FFMPEG, ['-loglevel', 'error', '-y', ...inputs, '-filter_complex', fc, '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-map_metadata', '-1', out], { stdio: 'inherit' });
fs.rmSync(tmp, { recursive: true, force: true });
process.exit(r.status ?? 1);
