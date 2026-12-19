// 合成（型 A・第 2 版）：4 タブの録画（record-*.mjs の出力）から縦動画を組み立てる。
// 使い方: node compose.mjs <録画フォルダ> <出力 mp4> <台本 json>
//
// 画面の作り：注目する 1 人を大きく（pieces の focus）、4 人は下に小さく並べ、注目中の人に枠を付ける。
// 字幕は 1 画面 1 行・太い縁取り・強調語（**…**）だけ黄色。上寄りの中央に置き、下と右端の投稿アプリの UI に被せない。
// 最後の 0.5 秒で冒頭の絵にクロスフェードするので、ループ再生しても切れ目が目立たない。
//
// 台本 json:
//  dur       全体の長さ（秒）
//  from      events.json のキー（既定 startAt）。pieces の s はこの時刻からの秒（負も可）
//  names     4 人の名前（録画の tab 0〜3 の順）
//  tag       上の小さな固定表示（シリーズ名）
//  badge     （任意）赤い注意書き。仮の動画（公開不可）に付ける
//  note      下の注記（「※プレイは自動操作による再現です」）
//  pieces    [{ d: 出力の秒数, s: 録画の開始秒, speed?: 再生速度（既定 1）, focus: 大きく映す tab, cropY?: 切り出す上端（css px、既定 175）, hold?: true なら s の 1 コマを止めて見せる }]
//  subs      [[開始秒, 終了秒, "字幕（**強調**）", "dim"?]]  dim は仮表示（薄い色）
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
const [dir, out, cfgPath] = process.argv.slice(2);
const cfg = JSON.parse(fs.readFileSync(cfgPath));
const FFMPEG = process.env.FFMPEG ?? '/tmp/tools/node_modules/ffmpeg-static/ffmpeg';
const FONTS = process.env.FONTS ?? '/usr/share/fonts/opentype/noto';
const ev = JSON.parse(fs.readFileSync(`${dir}/events.json`));
const DUR = cfg.dur;
const LOOP = 0.5;
const base = ev[cfg.from ?? 'startAt'];
const abs = (tab, s) => (base - ev.born[tab]) / 1000 + s;

// 寸法（1080×1920。字幕は上寄り、小さい 4 人は下）
const W = 1080, H = 1920;
const BIG = { x: 150, y: 330, w: 780, h: 996 };
const SM = { w: 220, h: 282, gap: 24, y: 1420 };
const smX = (i) => Math.round((W - (4 * SM.w + 3 * SM.gap)) / 2) + i * (SM.w + SM.gap);
const INK = '0x1c1a17', RING = '0xff5b3a', BG = '0xfff4e0';

// 切り出し（録画は 2 倍の 720×1280。css の 360×460 を取る）
const cropOf = (y) => `crop=720:920:0:${Math.round((y ?? 175) * 2)}`;

// 出力時刻の割り付け
let o = 0;
const pieces = cfg.pieces.map((p) => { const q = { ...p, o0: o, o1: o + p.d }; o += p.d; return q; });
if (Math.abs(o - DUR) > 0.01) { console.error(`pieces の合計 ${o} 秒が dur ${DUR} 秒と違う`); process.exit(1); }

// 入力を必要な数に分ける
const need = [0, 1, 2, 3].map(() => 0);
pieces.forEach((p) => { need.forEach((_, t) => { need[t]++; }); need[p.focus]++; });
const used = [0, 1, 2, 3].map(() => 0);
let f = '';
[0, 1, 2, 3].forEach((t) => { f += `[${t}:v]split=${need[t]}${Array.from({ length: need[t] }, (_, k) => `[in${t}_${k}]`).join('')};`; });
const piece = (t, p, size) => {
  const src = `[in${t}_${used[t]++}]`;
  const s = abs(t, p.s);
  // 止め絵（hold）は、ごく遅い再生にして同じ道を通す。trim で 1 コマだけ取る書き方は、途中の区間だと後ろの絵がずれた
  const sp = p.hold ? 0.05 : (p.speed ?? 1);
  const cut = `trim=start=${s}:end=${s + p.d * sp},setpts=(PTS-STARTPTS)/${sp},tpad=stop_mode=clone:stop_duration=${p.d}`;
  return `${src}${cut},trim=duration=${p.d},setpts=PTS-STARTPTS,${cropOf(p.cropY)},scale=${size},setsar=1,fps=25`;
};
const P = pieces.length;
const bigOuts = [];
[0, 1, 2, 3].forEach((t) => {
  pieces.forEach((p, k) => { f += `${piece(t, p, `${SM.w}:${SM.h}:flags=lanczos`)}[s${t}_${k}];`; });
  f += `${pieces.map((_, k) => `[s${t}_${k}]`).join('')}concat=n=${P}:v=1:a=0[small${t}];`;
});
pieces.forEach((p, k) => { f += `${piece(p.focus, p, `${BIG.w}:${BIG.h}:flags=lanczos`)}[b${k}];`; bigOuts.push(`[b${k}]`); });
f += `${bigOuts.join('')}concat=n=${P}:v=1:a=0[big];`;

// 土台：クリーム色＋墨の影（アプリの見た目に合わせる）→ 動画 → 注目の枠
f += `color=c=${BG}:s=${W}x${H}:r=25:d=${DUR}[bg0];`;
let last = 'bg0';
const step = (filter, name) => { f += `[${last}]${filter}[${name}];`; last = name; };
step(`drawbox=x=${BIG.x + 14}:y=${BIG.y + 14}:w=${BIG.w}:h=${BIG.h}:color=${INK}:t=fill`, 'sh');
[0, 1, 2, 3].forEach((t) => step(`drawbox=x=${smX(t) + 7}:y=${SM.y + 7}:w=${SM.w}:h=${SM.h}:color=${INK}:t=fill`, `sh${t}`));
f += `[${last}][big]overlay=${BIG.x}:${BIG.y}[ob];`; last = 'ob';
[0, 1, 2, 3].forEach((t) => { f += `[${last}][small${t}]overlay=${smX(t)}:${SM.y}[os${t}];`; last = `os${t}`; });
pieces.forEach((p, k) => step(`drawbox=x=${smX(p.focus) - 10}:y=${SM.y - 10}:w=${SM.w + 20}:h=${SM.h + 20}:color=${RING}:t=10:enable='between(t,${p.o0},${p.o1 - 0.001})'`, `ring${k}`));

// 字幕（ASS）
const ts = (s) => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = (s % 60).toFixed(2).padStart(5, '0'); return `${h}:${String(m).padStart(2, '0')}:${x}`; };
const YEL = '&H003FD2FF&', WHT = '&H00FFFFFF&', DIM = '&H0099B0C8&';
const FONT = 'Noto Sans CJK JP';
const style = (n, size, prim, outline, ow, bold = 1, bs = 1, back = '&H00171A1C') => `Style: ${n},${FONT},${size},${prim},${prim},&H00171A1C,${back},${bold},0,0,0,100,100,0,0,${bs},${ow},0,5,0,0,0,1`;
let ass = `[Script Info]\nScriptType: v4.00+\nPlayResX: ${W}\nPlayResY: ${H}\nWrapStyle: 2\n\n[V4+ Styles]\nFormat: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding\n` +
  [style('Sub', 66, WHT, '', 11), style('Dim', 54, DIM, '', 9), style('Name', 40, WHT, '', 14, 1, 3), style('Small', 34, '&H00171A1C&', '', 0), style('Note', 30, '&H00171A1C&', '', 0, 0), style('Tag', 34, '&H00171A1C&', '', 0), style('Badge', 36, WHT, '', 14, 1, 3, '&H003A5BFF')].join('\n') +
  `\n\n[Events]\nFormat: Layer,Start,End,Name,Style,MarginL,MarginR,MarginV,Effect,Text\n`;
const vis = (t) => [...t.replace(/\*\*/g, '')].reduce((a, c) => a + (c.charCodeAt(0) < 256 ? 0.55 : 1), 0);
const mark = (t, base) => t.split('**').map((seg, i) => (i % 2 ? `{\\c${YEL}}${seg}{\\c${base}}` : seg)).join('');
for (const [a, b, t, k] of cfg.subs) {
  const dim = k === 'dim';
  const size = Math.min(dim ? 54 : 70, Math.floor(960 / vis(t)));
  ass += `Dialogue: 1,${ts(a)},${ts(b)},,${dim ? 'Dim' : 'Sub'},0,0,0,,{\\an5\\pos(${W / 2},215)\\fs${size}\\fad(110,70)\\fscx90\\fscy90\\t(0,170,\\fscx100\\fscy100)}${mark(t, dim ? DIM : WHT)}\n`;
}
pieces.forEach((p) => { ass += `Dialogue: 0,${ts(p.o0)},${ts(p.o1)},,Name,0,0,0,,{\\an1\\pos(${BIG.x + 6},${BIG.y - 12})} ${cfg.names[p.focus]} \n`; });
cfg.names.forEach((n, i) => { ass += `Dialogue: 0,${ts(0)},${ts(DUR)},,Small,0,0,0,,{\\an8\\pos(${smX(i) + SM.w / 2},${SM.y + SM.h + 22})}${n}\n`; });
ass += `Dialogue: 0,${ts(0)},${ts(DUR)},,Note,0,0,0,,{\\an5\\pos(${W / 2},${BIG.y + BIG.h + 40})}${cfg.note}\n`;
ass += `Dialogue: 0,${ts(0)},${ts(DUR)},,Tag,0,0,0,,{\\an5\\pos(${W / 2},112)}${cfg.tag}\n`;
if (cfg.badge) ass += `Dialogue: 2,${ts(0)},${ts(DUR)},,Badge,0,0,0,,{\\an5\\pos(${W / 2},48)} ${cfg.badge} \n`;
fs.writeFileSync(`${dir}/compose.ass`, ass);
f += `[${last}]ass=${dir}/compose.ass:fontsdir=${FONTS}[txt];`;
// ループ：最後の LOOP 秒で冒頭の 1 コマにクロスフェード
f += `[txt]split[m][h];[h]trim=end_frame=1,setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=${LOOP},format=rgba,fade=t=in:st=0:d=${LOOP}:alpha=1,setpts=PTS-STARTPTS+${DUR - LOOP}/TB[head];[m][head]overlay=enable='gte(t,${DUR - LOOP})':eof_action=pass,format=yuv420p[v]`;
fs.writeFileSync(`${dir}/filter.txt`, f);

const r = spawnSync(FFMPEG, ['-loglevel', process.env.LL ?? 'error', '-y', ...[0, 1, 2, 3].flatMap((t) => ['-i', `${dir}/cfr${t}.mp4`]), '-filter_complex_script', `${dir}/filter.txt`, '-map', '[v]', '-t', String(DUR), '-r', '25', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', '-metadata', 'title=', '-map_metadata', '-1', out], { stdio: 'inherit' });
process.exit(r.status ?? 1);
