// 合成 v2（Issue #19）：4 タブの録画から「注目する 1 人を大きく、ほかは小さく」切り替える縦動画を作る。
// 使い方: node compose2.mjs <録画フォルダ> <出力 mp4> <台本 json>
// 台本 json:
//   t0Key        events.json の基準時刻のキー（秒の基準。既定 "startAt"）
//   segs         [{ at: 基準からの秒, dur: 秒, focus: 0-3 }] 時間は連続して流れる。切り替えは「誰を大きく見せるか」だけ
//   caps         [[開始, 終了, "字幕", サイズ?]] 出力動画の秒。強調したい語は「[」「]」で囲む（色が変わる）。1 場面 1 行
//   dim          [[開始, 終了, "仮表示"]]（S-2-2 の仮表示。小さめ・灰色）
//   end          { dur, line, brand }  終わりの札。最後の 0.6 秒で札を消し、冒頭と同じ絵・同じ字幕に戻してループさせる
//   names, note
// 字幕は ASS（libass）。ffmpeg-static に drawtext がないため。太い縁取り・中央寄り・下部と右端の UI を避ける
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
const [dir, out, cfgPath] = process.argv.slice(2);
const cfg = JSON.parse(fs.readFileSync(cfgPath));
const FFMPEG = process.env.FFMPEG ?? '/tmp/tools/node_modules/ffmpeg-static/ffmpeg';
const ev = JSON.parse(fs.readFileSync(`${dir}/events.json`));
const vids = JSON.parse(fs.readFileSync(`${dir}/videos.json`));
const T0 = ev[cfg.t0Key ?? 'startAt'] / 1000;
const W = 1080, H = 1920;
// 画面の割り付け：大きい 1 人（620×992）と、右に小さい 3 人（240×300）。右端 160px・下 300px 前後はショートの UI が重なるので空ける
const BIG = { x: 40, y: 400, w: 620, h: 992 }, SM = { x: 684, y: 400, w: 240, h: 300, gap: 46 };
const run = (args) => { const r = spawnSync(FFMPEG, ['-loglevel', 'error', '-y', ...args], { stdio: 'inherit' }); if (r.status !== 0) process.exit(r.status ?? 1); };
const ts = (s) => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = (s % 60).toFixed(2).padStart(5, '0'); return `${h}:${String(m).padStart(2, '0')}:${x}`; };

// 1) 録画（可変フレームレートの webm）を 25fps の mp4 にそろえる。そろえないと -ss の位置がずれる
const cfr = vids.map((v, i) => { const o = `${dir}/cfr${i}.mp4`; if (!fs.existsSync(o)) run(['-i', v, '-vf', 'fps=25', '-c:v', 'libx264', '-crf', '14', '-pix_fmt', 'yuv420p', o]); return o; });

// 2) 場面ごとに「大 1＋小 3」を組む
const segFiles = [];
let outT = 0;
const segStarts = [];
cfg.segs.forEach((s, k) => {
  const f = s.focus;
  const others = [0, 1, 2, 3].filter((i) => i !== f);
  const inputs = cfr.flatMap((v, i) => ['-ss', String(Math.max(0, T0 + s.at - ev.born[i] / 1000)), '-t', String(s.dur + 0.2), '-i', v]);
  const parts = [`[${f}:v]crop=720:1152:0:128,scale=${BIG.w}:${BIG.h}:flags=lanczos[b]`];
  others.forEach((i, n) => parts.push(`[${i}:v]crop=720:900:0:128,scale=${SM.w}:${SM.h}:flags=lanczos[s${n}]`));
  let chain = `color=c=0x14121a:s=${W}x${H}:r=25:d=${s.dur + 0.2}[bg];[bg][b]overlay=${BIG.x}:${BIG.y}[o]`;
  let last = 'o';
  others.forEach((_, n) => { chain += `;[${last}][s${n}]overlay=${SM.x}:${SM.y + n * (SM.h + SM.gap)}[o${n}]`; last = `o${n}`; });
  const file = `${dir}/seg${k}.mp4`;
  run([...inputs, '-filter_complex', `${parts.join(';')};${chain}`, '-map', `[${last}]`, '-ss', '0.04', '-t', String(s.dur), '-r', '25', '-c:v', 'libx264', '-crf', '14', '-pix_fmt', 'yuv420p', '-an', file]);
  segFiles.push(file);
  segStarts.push({ start: outT, end: outT + s.dur, focus: f, others });
  outT += s.dur;
});
// 3) 終わりの札：冒頭の 1 コマ目を止めて延ばす（ループで冒頭につながる絵）
const E = cfg.end;
run(['-i', segFiles[0], '-frames:v', '1', `${dir}/first.png`]);
run(['-loop', '1', '-framerate', '25', '-i', `${dir}/first.png`, '-t', String(E.dur), '-c:v', 'libx264', '-crf', '14', '-pix_fmt', 'yuv420p', `${dir}/endcard.mp4`]);
fs.writeFileSync(`${dir}/list.txt`, [...segFiles, `${dir}/endcard.mp4`].map((f) => `file '${f}'`).join('\n'));
run(['-f', 'concat', '-safe', '0', '-i', `${dir}/list.txt`, '-c', 'copy', `${dir}/joined.mp4`]);
const TOTAL = outT + E.dur;

// 4) 字幕（ASS）
const YEL = '&H0000DCFF&', WHITE = '&H00FFFFFF&';
const mark = (t) => t.replace(/\[/g, `{\\c${YEL}}`).replace(/\]/g, `{\\c${WHITE}}`);
const autosize = (t, max = 76) => Math.min(max, Math.floor(900 / Array.from(t.replace(/[\[\]]/g, '')).length));
let ass = `[Script Info]\nScriptType: v4.00+\nPlayResX: ${W}\nPlayResY: ${H}\nWrapStyle: 2\n\n[V4+ Styles]\nFormat: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding\n` +
  `Style: Cap,Noto Sans CJK JP,70,${WHITE},${WHITE},&H00000000&,&H80000000&,1,0,0,0,100,100,0,0,1,9,3,5,0,0,0,1\n` +
  `Style: Dim,Noto Sans CJK JP,50,&H00B0B0B0&,&H00B0B0B0&,&H00000000&,&H80000000&,1,0,0,0,100,100,0,0,1,6,2,5,0,0,0,1\n` +
  `Style: Name,Noto Sans CJK JP,34,${WHITE},${WHITE},&H00000000&,&H80000000&,1,0,0,0,100,100,0,0,1,5,0,5,0,0,0,1\n` +
  `Style: Brand,Noto Sans CJK JP,120,${YEL},${YEL},&H00000000&,&H80000000&,1,0,0,0,100,100,6,0,1,10,3,5,0,0,0,1\n` +
  `Style: Note,Noto Sans CJK JP,30,&H00E0E0E0&,&H00E0E0E0&,&H00000000&,&H80000000&,0,0,0,0,100,100,0,0,1,4,0,5,0,0,0,1\n` +
  `Style: Box,Noto Sans CJK JP,40,&H50000000&,&H50000000&,&H50000000&,&H00000000&,0,0,0,0,100,100,0,0,1,0,0,7,0,0,0,1\n\n` +
  `[Events]\nFormat: Layer,Start,End,Name,Style,MarginL,MarginR,MarginV,Effect,Text\n`;
const CX = 500; // 字幕の中心（大きい画面と小さい画面の真ん中あたり。右端の UI を避ける）
const capLine = (a, b, t, size, style = 'Cap') => `Dialogue: 2,${ts(a)},${ts(b)},,${style},0,0,0,,{\\pos(${CX},270)\\fs${size ?? autosize(t)}}${mark(t)}\n`;
for (const [a, b, t, size] of cfg.caps) ass += capLine(a, b, t, size);
for (const [a, b, t] of cfg.dim ?? []) ass += `Dialogue: 2,${ts(a)},${ts(b)},,Dim,0,0,0,,{\\pos(${CX},270)\\fs${autosize(t, 50)}}${t}\n`;
// 名前：大きい画面は上、小さい画面は下（場面ごとに位置が変わる）
for (const s of segStarts) {
  ass += `Dialogue: 2,${ts(s.start)},${ts(s.end)},,Name,0,0,0,,{\\an4\\pos(${BIG.x + 14},${BIG.y - 24})\\fs44\\c${YEL}}${cfg.names[s.focus]}\n`;
  s.others.forEach((i, n) => { ass += `Dialogue: 2,${ts(s.start)},${ts(s.end)},,Name,0,0,0,,{\\pos(${SM.x + SM.w / 2},${SM.y + n * (SM.h + SM.gap) - 22})}${cfg.names[i]}\n`; });
}
// 終わりの札：暗い板＋「答え＋使いどころ」。最後の 0.6 秒で消えて、冒頭と同じ絵・同じ字幕に戻る
const e0 = outT, e1 = TOTAL, fadeAt = e1 - 0.6;
ass += `Dialogue: 1,${ts(e0)},${ts(fadeAt)},,Box,0,0,0,,{\\pos(0,0)\\fad(150,0)\\p1}m 0 0 l ${W} 0 ${W} ${H} 0 ${H}{\\p0}\n`;
ass += `Dialogue: 1,${ts(fadeAt)},${ts(e1)},,Box,0,0,0,,{\\pos(0,0)\\fad(0,600)\\p1}m 0 0 l ${W} 0 ${W} ${H} 0 ${H}{\\p0}\n`;
ass += `Dialogue: 3,${ts(e0)},${ts(fadeAt)},,Cap,0,0,0,,{\\pos(${CX},800)\\fs${autosize(E.line)}\\fad(150,0)}${mark(E.line)}\n`;
ass += `Dialogue: 3,${ts(e0)},${ts(fadeAt)},,Brand,0,0,0,,{\\pos(${CX},990)\\fad(150,0)}${E.brand}\n`;
ass += `Dialogue: 2,${ts(fadeAt)},${ts(e1)},,Cap,0,0,0,,{\\pos(${CX},270)\\fs${cfg.loopCapSize ?? autosize(cfg.caps[0][2])}}${mark(cfg.caps[0][2])}\n`;
// 名前（終わりの札の間は消す。ループの最後の 0.6 秒は冒頭と同じ名前を出す）
{
  const s = segStarts[0];
  ass += `Dialogue: 2,${ts(fadeAt)},${ts(e1)},,Name,0,0,0,,{\\an4\\pos(${BIG.x + 14},${BIG.y - 24})\\fs44\\c${YEL}}${cfg.names[s.focus]}\n`;
  s.others.forEach((i, n) => { ass += `Dialogue: 2,${ts(fadeAt)},${ts(e1)},,Name,0,0,0,,{\\pos(${SM.x + SM.w / 2},${SM.y + n * (SM.h + SM.gap) - 22})}${cfg.names[i]}\n`; });
}
ass += `Dialogue: 4,${ts(0)},${ts(TOTAL)},,Note,0,0,0,,{\\pos(${CX},${H - 330})}${cfg.note}\n`;
fs.writeFileSync(`${dir}/v2.ass`, ass);
run(['-i', `${dir}/joined.mp4`, '-vf', `ass=${dir}/v2.ass:fontsdir=/usr/share/fonts/opentype/noto`, '-c:v', 'libx264', '-crf', '18', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-an', '-metadata', 'title=', '-map_metadata', '-1', '-movflags', '+faststart', out]);
console.log('done', out, TOTAL.toFixed(1) + 's');
