// S-2-2 台本 v2 の動画と、フレームシート（0.5 秒おき）・中央寄せの確認シート（各場面に中心線）を作る。
// 使い方: node render.mjs <録画フォルダ（record.mjs の出力）>     声なし版: NO_VOICE=1 node render.mjs <録画フォルダ>
// 声の差し替え：voice/ の wav を同じ名前で置き換えて（または config.json の voice[].file を直して）もう一度回すだけ。
//   wav がないものは無音のまま作る。枠（until）をはみ出したら注意を出すので、at・until・scenes を直す。
import { chromium } from '/tmp/tools/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const FFMPEG = process.env.FFMPEG ?? '/tmp/tools/node_modules/ffmpeg-static/ffmpeg';
const rec = path.resolve(process.argv[2] ?? '/tmp/s22v2');
const cfg = JSON.parse(fs.readFileSync(path.join(here, 'config.json'), 'utf8'));
const { fps, scenes } = cfg, TOTAL = scenes.total;
const NO_VOICE = process.env.NO_VOICE === '1';
const out = path.resolve(here, NO_VOICE ? cfg.output.replace('.mp4', '-no-voice-DO-NOT-POST.mp4') : cfg.output);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 's22v2-'));
fs.mkdirSync(path.dirname(out), { recursive: true });
const ff = (args) => { const r = spawnSync(FFMPEG, ['-loglevel', 'error', '-y', ...args], { stdio: 'inherit' }); if (r.status !== 0) throw new Error('ffmpeg 失敗'); };

// ---- ゲーム録画：結果が出る瞬間が revealAt に来るように切り出す ----
const { revealSec } = JSON.parse(fs.readFileSync(path.join(rec, 'events.json'), 'utf8'));
const n = Math.round((scenes.comment - scenes.result) * fps);
fs.mkdirSync(path.join(tmp, 'game'));
ff(['-ss', String(revealSec - (cfg.revealAt - scenes.result)), '-i', path.join(rec, 'cfr0.mp4'), '-frames:v', String(n), '-q:v', '2', path.join(tmp, 'game', '%04d.jpg')]);

// ---- 音：声＋自前合成の効果音（カウントの「コッ」・結果の「ポン」。外の音源は使わない） ----
const SR = 48000, buf = new Float32Array(Math.ceil(TOTAL * SR));
const tone = (at, freq, len, gain) => { for (let i = 0; i < len * SR; i++) { const t = i / SR; buf[Math.floor(at * SR) + i] += gain * Math.sin(2 * Math.PI * freq * t) * Math.exp(-t / (len / 5)) * Math.min(1, i / 60); } };
cfg.countdown.forEach((at) => tone(at, 880, 0.18, 0.16));
tone(cfg.revealAt, 1046.5, 0.5, 0.1); tone(cfg.revealAt + 0.07, 1568, 0.5, 0.1);
for (const v of cfg.voice) {
  const file = path.join(here, v.file);
  if (NO_VOICE || !fs.existsSync(file)) { console.warn(`注意: 声なし「${v.caption}」`); continue; }
  ff(['-i', file, '-ac', '1', '-ar', String(SR), '-f', 'f32le', path.join(tmp, 'v.raw')]);
  const raw = fs.readFileSync(path.join(tmp, 'v.raw')), len = raw.length / 4;
  if (v.at + len / SR > v.until) console.warn(`注意: ${v.file} が枠（${v.until} 秒）をはみ出す: ${(v.at + len / SR).toFixed(2)} 秒`);
  for (let i = 0, o = Math.round(v.at * SR); i < len && o + i < buf.length; i++) buf[o + i] += raw.readFloatLE(i * 4);
}
fs.writeFileSync(path.join(tmp, 'mix.raw'), Buffer.from(buf.buffer));

// ---- 絵：1 コマずつ撮って ffmpeg に流す ----
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox', '--allow-file-access-from-files'] });
const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
p.on('pageerror', (e) => { throw e; });
await p.goto(pathToFileURL(path.join(here, 'scene.html')).href);
await p.evaluate(([c, k]) => window.setup(c, k), [{ ...cfg, framesUrl: pathToFileURL(path.join(tmp, 'game')).href }, n]);
const enc = spawn(FFMPEG, ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
  '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', path.join(tmp, 'mix.raw'),
  '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
  '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', String(SR), '-ac', '2', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-c:a', 'aac', '-b:a', '160k',
  '-t', String(TOTAL), '-movflags', '+faststart', '-map_metadata', '-1', out], { stdio: ['pipe', 'inherit', 'inherit'] });
const done = new Promise((r) => enc.on('close', r));
for (let i = 0; i < Math.round(TOTAL * fps); i++) {
  await p.evaluate((t) => window.draw(t), i / fps);
  const jpg = await p.screenshot({ type: 'jpeg', quality: 95 });
  if (!enc.stdin.write(jpg)) await new Promise((r) => enc.stdin.once('drain', r));
}
enc.stdin.end();
if (await done !== 0) throw new Error('ffmpeg 失敗');
await b.close();

// ---- フレームシート：出来上がった mp4 から 0.5 秒おきに抜き、左上に秒を入れる ----
const COLS = 8, rows = Math.ceil(TOTAL * 2 / COLS);
const ts = (s) => `0:00:${s.toFixed(2).padStart(5, '0')}`;
const ass = '[Script Info]\nPlayResX: 1080\nPlayResY: 1920\n[V4+ Styles]\nFormat: Name,Fontname,Fontsize,PrimaryColour,OutlineColour,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding\nStyle: S,Dela Gothic One,70,&H00FFFFFF,&H00000000,1,8,0,1,30,30,30,1\n[Events]\nFormat: Layer,Start,End,Style,Text\n'
  + Array.from({ length: Math.ceil(TOTAL * 2) }, (_, i) => `Dialogue: 0,${ts(i / 2)},${ts(i / 2 + 0.5)},S,${(i / 2).toFixed(1)}秒\n`).join('');
fs.writeFileSync(path.join(tmp, 's.ass'), ass);
ff(['-i', out, '-vf', `fps=2:round=up:start_time=0,ass=${path.join(tmp, 's.ass')}:fontsdir=${path.resolve(here, '../fonts')},scale=270:-1:flags=lanczos,tile=${COLS}x${rows}:padding=8:color=white`, '-frames:v', '1', out.replace('.mp4', '-frames.png')]);
// ---- 中央寄せの確認シート：各場面の終わりぎわ（要素が出そろったコマ）に、画面の中心線（緑）を重ねる ----
const ends = [scenes.options, scenes.result, scenes.comment, scenes.close, scenes.invite, scenes.end, TOTAL].map((e) => Math.round((e - 0.2) * fps));
ff(['-i', out, '-vf', `select='${ends.map((f) => `eq(n,${f})`).join('+')}',drawbox=x=538:y=0:w=4:h=1920:color=lime:t=fill,drawbox=x=0:y=958:w=1080:h=4:color=lime:t=fill,scale=270:-1:flags=lanczos,tile=${ends.length}x1:padding=8:color=white`, '-fps_mode', 'vfr', '-frames:v', '1', out.replace('.mp4', '-center-check.png')]);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`できた: ${out}（${TOTAL} 秒・${(fs.statSync(out).size / 1048576).toFixed(1)}MB）`);
