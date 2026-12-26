// 現行版と試作版を、同じ時刻のコマで上下に並べた 1 枚（png）と、左右に並べた動画（mp4）にする。レビュー用で、投稿には使わない。
// 使い方: node compare.mjs <現行.mp4> <現行の開始秒> <試作.mp4> <試作の開始秒> <長さ秒> <出力名（拡張子なし）> [見る秒,…]
// 例:     node compare.mjs /tmp/now.mp4 22 ../final/x.mp4 0 3 ../final/x-compare 0.1,0.4,0.7,1,2.5
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const [a, a0, b, b0, len, outArg, at] = process.argv.slice(2);
if (!outArg) { console.error('使い方: node compare.mjs <現行.mp4> <開始秒> <試作.mp4> <開始秒> <長さ秒> <出力名> [見る秒,…]'); process.exit(2); }
const FFMPEG = process.env.FFMPEG ?? createRequire(import.meta.url)('ffmpeg-static');
const D = +len, out = path.resolve(outArg);
const times = at ? at.split(',').map(Number) : Array.from({ length: 6 }, (_, i) => +(D * (i + 0.5) / 6).toFixed(2));
if (!(D > 0) || times.some((t) => !(t >= 0 && t < D))) { console.error(`エラー: 見る秒は 0 以上 ${len} 未満`); process.exit(1); }

const W = 360, H = 640, BAR = 44; // 1 コマの大きさと、上の見出しの高さ
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sukima-compare-'));
/** 見出しの字幕ファイル（ffmpeg-static に drawtext がないので ASS で書く） */
const ass = (name, w, h, items) => fs.writeFileSync(path.join(tmp, name), `[Script Info]\nScriptType: v4.00+\nPlayResX: ${w}\nPlayResY: ${h}\n\n[V4+ Styles]\nFormat: Name,Fontname,Fontsize,PrimaryColour,Bold,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding\nStyle: L,Dela Gothic One,26,&H00FFFFFF,0,1,0,0,5,0,0,0,1\n\n[Events]\nFormat: Layer,Start,End,Style,Text\n`
  + items.map(([x, y, text]) => `Dialogue: 0,0:00:00.00,1:00:00.00,L,{\\pos(${x},${y})}${text}\n`).join(''));
const run = (args) => {
  const r = spawnSync(FFMPEG, ['-loglevel', 'error', '-y', ...args], { cwd: tmp, stdio: 'inherit' });
  if (r.status !== 0) { console.error('エラー: ffmpeg が失敗した'); process.exit(1); }
};
const fonts = `fontsdir=${path.join(here, '../fonts').replace(/([\\:',])/g, '\\$1')}`;
fs.mkdirSync(path.dirname(out), { recursive: true });
const src = [[path.resolve(a), +a0], [path.resolve(b), +b0]];

// コマの表：上の段が現行、下の段が試作。列が同じ時刻
const n = times.length, SW = W * n, SH = (H + BAR) * 2;
ass('sheet.ass', SW, SH, times.flatMap((t, i) => ['現行', '試作'].map((s, r) => [W * (i + 0.5), r * (H + BAR) + BAR / 2, `${s} ${t.toFixed(2)}秒`])));
const cells = src.flatMap(([f, s]) => times.map((t) => ['-ss', (s + t).toFixed(3), '-i', f])).flat();
const row = (r) => `${times.map((_, i) => `[${r * n + i}:v]trim=end_frame=1,scale=${W}:${H}:flags=lanczos,setsar=1,pad=${W}:${H + BAR}:0:${BAR}:0x1c1a17[c${r}_${i}];`).join('')}${times.map((_, i) => `[c${r}_${i}]`).join('')}${n > 1 ? `hstack=${n}` : 'null'}[r${r}];`;
run([...cells, '-filter_complex', `${row(0)}${row(1)}[r0][r1]vstack,ass=sheet.ass:${fonts}`, '-frames:v', '1', `${out}.png`]);

// 動きの比較：左が現行、右が試作。同じ時刻から同時に再生する
const VW = 540, VH = 960;
ass('side.ass', VW * 2, VH + BAR, [[VW / 2, BAR / 2, '現行'], [VW * 1.5, BAR / 2, '試作（公開しない）']]);
const side = (i, s) => `[${i}:v]trim=start=${s}:duration=${D},setpts=PTS-STARTPTS,fps=30,scale=${VW}:${VH}:flags=lanczos,setsar=1,pad=${VW}:${VH + BAR}:0:${BAR}:0x1c1a17[v${i}];`;
run(['-i', src[0][0], '-i', src[1][0], '-filter_complex', `${side(0, src[0][1])}${side(1, src[1][1])}[v0][v1]hstack,ass=side.ass:${fonts},format=yuv420p`,
  '-an', '-t', String(D), '-c:v', 'libx264', '-crf', '20', '-movflags', '+faststart', '-map_metadata', '-1', `${out}.mp4`]);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`できた: ${out}.png・${out}.mp4`);
