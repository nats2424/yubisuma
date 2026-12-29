// テロップごとのコマ一覧（スマホ幅 390px）を png にする。PO が「スマホで読めるか」を見るためのもの。
// 使い方: node sheet.mjs <設定.json> [列の数（既定 7）]   … 完成品と同じ場所に <名前>-frames-390px.png を書く
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const [cfgPath, cols = '7'] = process.argv.slice(2);
if (!cfgPath) { console.error('使い方: node sheet.mjs <設定.json> [列の数]'); process.exit(2); }
const FFMPEG = process.env.FFMPEG ?? '/tmp/tools/node_modules/ffmpeg-static/ffmpeg';
const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')), movie = path.resolve(path.dirname(cfgPath), cfg.output);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sheet-'));
const run = (a) => { const r = spawnSync(FFMPEG, ['-loglevel', 'error', '-y', ...a], { stdio: 'inherit' }); if (r.status !== 0) throw new Error('ffmpeg 失敗'); };
cfg.captions.forEach((c, i) => run(['-ss', (c.at + c.dur * 0.7).toFixed(3), '-i', movie, '-frames:v', '1', '-vf', 'scale=390:-1:flags=lanczos', path.join(tmp, `${String(i).padStart(3, '0')}.png`)]));
const out = movie.replace(/\.mp4$/, '-frames-390px.png');
run(['-i', path.join(tmp, '%03d.png'), '-vf', `tile=${cols}x${Math.ceil(cfg.captions.length / cols)}:padding=10:color=white`, '-frames:v', '1', out]);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`できた: ${out}`);
