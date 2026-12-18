// 合成：4 タブの録画（record-*.mjs の出力）を 2×2 に並べ、字幕・名前・「自動操作による再現」の表記を重ねる。
// 使い方: node compose.mjs <録画フォルダ> <出力 mp4> <台本 json>
// 台本 json: { dur, lead, src?（録画から切り出す秒数）, padStart?・padStop?（最初・最後の絵を止めて延ばす秒数）, subs: [[開始秒, 終了秒, 字幕, "dim"?]], names, note, from? }（from は events.json のキー。既定 startAt）
// 字幕は ASS（libass）。ffmpeg-static に drawtext がないため。時間は「スタートの 0.3 秒前」からの秒
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
const [dir, out, cfgPath] = process.argv.slice(2);
const cfg = JSON.parse(fs.readFileSync(cfgPath));
const FFMPEG = process.env.FFMPEG ?? '/tmp/tools/node_modules/ffmpeg-static/ffmpeg';
const ev = JSON.parse(fs.readFileSync(`${dir}/events.json`));
const vids = JSON.parse(fs.readFileSync(`${dir}/videos.json`));
const DUR = cfg.dur;
const w0 = ev[cfg.from ?? 'startAt'] - (cfg.lead ?? 300);
const names = cfg.names;
const subs = cfg.subs;
const ts = (s) => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = (s % 60).toFixed(2).padStart(5, '0'); return `${h}:${String(m).padStart(2, '0')}:${x}`; };
const W = 1080, H = 1920, TW = 480, TH = 768, NB = 48, TOP = 190, GAP = 20;
const cellX = (c) => 40 + c * (TW + 40 - 0) ;  // 40 | 480 | 40 | 480 | 40
const cellY = (r) => TOP + r * (NB + TH + GAP);
let ass = `[Script Info]\nScriptType: v4.00+\nPlayResX: ${W}\nPlayResY: ${H}\nWrapStyle: 2\n\n[V4+ Styles]\nFormat: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding\n` +
  `Style: Sub,Noto Sans CJK JP,68,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,0,0,5,0,0,0,1\n` +
  `Style: Dim,Noto Sans CJK JP,52,&H0066CCFF,&H0066CCFF,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,0,0,5,0,0,0,1\n` +
  `Style: Name,Noto Sans CJK JP,36,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,0,0,5,0,0,0,1\n` +
  `Style: Note,Noto Sans CJK JP,34,&H00D8D8D8,&H00D8D8D8,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,5,0,0,0,1\n\n[Events]\nFormat: Layer,Start,End,Name,Style,MarginL,MarginR,MarginV,Effect,Text\n`;
for (const [a, b, t, k] of subs) ass += `Dialogue: 0,${ts(a)},${ts(b)},,${k === 'dim' ? 'Dim' : 'Sub'},0,0,0,,{\\pos(${W / 2},${TOP / 2})}${t}\n`;
names.forEach((n, i) => { const c = i % 2, r = Math.floor(i / 2); ass += `Dialogue: 0,${ts(0)},${ts(DUR)},,Name,0,0,0,,{\\pos(${cellX(c) + TW / 2},${cellY(r) + NB / 2})}${n}\n`; });
ass += `Dialogue: 0,${ts(0)},${ts(DUR)},,Note,0,0,0,,{\\pos(${W / 2},${H - 50})}${cfg.note}\n`;
fs.writeFileSync(`${dir}/compose.ass`, ass);
// webm は画面が変わらない間はコマが無い（可変フレームレート）ので、そのまま -ss すると
// 「次に画面が変わったコマ」から始まってずれる。先に 25fps 固定の mp4 にしてから切り出す
const cfr = vids.map((v, i) => {
  const o = `${dir}/cfr${i}.mp4`;
  const r = spawnSync(FFMPEG, ['-loglevel', 'error', '-y', '-i', v, '-vf', 'fps=25', '-c:v', 'libx264', '-crf', '12', '-pix_fmt', 'yuv420p', o], { stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status ?? 1);
  return o;
});
const inputs = cfr.flatMap((v, i) => ['-ss', String(Math.max(0, (w0 - ev.born[i]) / 1000)), '-t', String(cfg.src ?? DUR), '-i', v]);
const tiles = [0, 1, 2, 3].map((i) => `[${i}:v]crop=360:576:0:64,scale=${TW}:${TH}:flags=lanczos${cfg.padStart || cfg.padStop ? `,tpad=start_mode=clone:start_duration=${cfg.padStart ?? 0}:stop_mode=clone:stop_duration=${cfg.padStop ?? 0}` : ''}[t${i}]`).join(';');
let chain = `color=c=0x1b1b1b:s=${W}x${H}:r=25:d=${DUR}[bg]`;
let last = 'bg';
[0, 1, 2, 3].forEach((i) => { const c = i % 2, r = Math.floor(i / 2); chain += `;[${last}][t${i}]overlay=${cellX(c)}:${cellY(r) + NB}:shortest=0[o${i}]`; last = `o${i}`; });
const fg = `${tiles};${chain};[${last}]ass=${dir}/compose.ass:fontsdir=/usr/share/fonts/opentype/noto[v]`;
const r = spawnSync(FFMPEG, ['-loglevel', 'error', '-y', ...inputs, '-filter_complex', fg, '-map', '[v]', '-t', String(DUR), '-r', '25', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-an', '-metadata', 'title=', '-map_metadata', '-1', out], { stdio: 'inherit' });
process.exit(r.status ?? 1);
