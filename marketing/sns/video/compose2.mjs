// 合成 v2（Issue #19）：「注目する 1 人を大きく、他は小さく」で切り替える縦動画（1080×1920）。
// 使い方: node compose2.mjs <録画フォルダ> <出力 mp4> <台本 json>
// 台本 json:
//   names   : 4 人の名前（録画の順）
//   from    : events.json のキー（既定 playAt）。全員がこの時刻から同じゲームを見ている前提で、各タブの切り出し位置を合わせる
//   note    : 常時表示の注記（「※プレイは自動操作による再現です」）
//   segs    : [{ s: 録画の秒（from からの相対）, d: 長さ（秒）, focus: 大きく出す人の番号, freeze?: true（s の 1 コマを止めて d 秒）}]
//   subs    : [[開始秒, 終了秒, テロップ]]（動画の時間軸。1 画面 1 行。強調する語は [[語]] で囲む）
//   sfx     : [[秒, "pop"|"ding"]]（任意。ffmpeg で合成する効果音。権利の心配なし）
// 画面の割り付け：上に 1 行テロップ（中央寄り・太い縁取り）、中央に注目の 1 人、下に残りの 3 人。
// 下端（YouTube ショートの説明・ボタン）と右端には字幕を置かない。
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
const [dir, out, cfgPath] = process.argv.slice(2);
const cfg = JSON.parse(fs.readFileSync(cfgPath));
const FFMPEG = process.env.FFMPEG ?? '/tmp/tools/node_modules/ffmpeg-static/ffmpeg';
const FONTS = process.env.FONTS ?? '/usr/share/fonts/opentype/noto';
const ev = JSON.parse(fs.readFileSync(`${dir}/events.json`));
const vids = JSON.parse(fs.readFileSync(`${dir}/videos.json`));
const names = cfg.names;
const FPS = 25;
const W = 1080, H = 1920;
// 注目の 1 人（大）と残り（小）
const BIG = { w: 600, h: 960, x: 240, y: 300 };
const SMALL = { w: 224, h: 358, y: 1345, xs: [90, 428, 766] };
const FOCUS_COLOR = '0xFFD23F';
const YELLOW = '&H003FD2FF&'; // ASS は BGR。FFD23F の黄色
const key = cfg.from ?? 'playAt';
// 各タブの「from の時刻」が、そのタブの録画の何秒目か（タブごとに起動時刻が違う）
const base = (i) => (ev[key] - ev.born[i]) / 1000;

// 先に 25fps 固定の mp4 にする（webm は画面が変わらない間コマがなく、-ss がずれる）
const cfr = vids.map((v, i) => {
  const o = `${dir}/cfr${i}.mp4`;
  if (!fs.existsSync(o)) {
    const r = spawnSync(FFMPEG, ['-loglevel', 'error', '-y', '-i', v, '-vf', `fps=${FPS}`, '-c:v', 'libx264', '-crf', '14', '-pix_fmt', 'yuv420p', o], { stdio: 'inherit' });
    if (r.status !== 0) process.exit(r.status ?? 1);
  }
  return o;
});

const inputs = [];
let chain = '';
const segLabels = [];
const segPos = []; // ASS の名前ラベル用（動画の時間軸）
let t = 0;
cfg.segs.forEach((seg, n) => {
  const D = seg.d;
  const others = [0, 1, 2, 3].filter((i) => i !== seg.focus);
  const rect = (i) => (i === seg.focus ? BIG : { ...SMALL, x: SMALL.xs[others.indexOf(i)] });
  const frames = seg.freeze ? 0.08 : D + 0.2;
  [0, 1, 2, 3].forEach((i) => {
    const idx = n * 4 + i;
    inputs.push('-ss', String(Math.max(0, base(i) + seg.s)), '-t', String(frames), '-i', cfr[i]);
    const r = rect(i);
    // 上 64px（CSS）の余白を切り、2 倍の画素のまま縮小する（lanczos）
    const pad = seg.freeze ? `,tpad=stop_mode=clone:stop_duration=${D}` : '';
    chain += `[${idx}:v]setpts=PTS-STARTPTS,crop=720:1152:0:128,scale=${r.w}:${r.h}:flags=lanczos${pad},trim=duration=${D},setpts=PTS-STARTPTS[s${n}t${i}];`;
  });
  chain += `color=c=0x16161d:s=${W}x${H}:r=${FPS}:d=${D},drawbox=x=${BIG.x - 10}:y=${BIG.y - 10}:w=${BIG.w + 20}:h=${BIG.h + 20}:color=${FOCUS_COLOR}:t=fill[b${n}];`;
  let last = `b${n}`;
  [0, 1, 2, 3].forEach((i) => {
    const r = rect(i);
    chain += `[${last}][s${n}t${i}]overlay=${r.x}:${r.y}:shortest=0[o${n}_${i}];`;
    last = `o${n}_${i}`;
  });
  segLabels.push(`[${last}]`);
  segPos.push({ t0: t, t1: t + D, rect });
  t += D;
});
const TOTAL = t;
chain += `${segLabels.join('')}concat=n=${segLabels.length}:v=1:a=0[cat];`;

// ASS（libass）。ffmpeg-static に drawtext がないため
const ts = (s) => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = (s % 60).toFixed(2).padStart(5, '0'); return `${h}:${String(m).padStart(2, '0')}:${x}`; };
const hl = (s) => s.replace(/\[\[(.+?)\]\]/g, `{\\1c${YELLOW}}$1{\\1c&H00FFFFFF&}`);
let ass = `[Script Info]\nScriptType: v4.00+\nPlayResX: ${W}\nPlayResY: ${H}\nWrapStyle: 2\n\n[V4+ Styles]\nFormat: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding\n` +
  // テロップ：太字・黒の太い縁取り（ゲーム画面の文字と競合しないよう、画面の上に置く）
  `Style: Telop,Noto Sans CJK JP,70,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,9,2,5,0,0,0,1\n` +
  `Style: Big,Noto Sans CJK JP,120,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,1,0,0,0,100,100,2,0,1,11,3,5,0,0,0,1\n` +
  `Style: NameBig,Noto Sans CJK JP,40,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,6,0,5,0,0,0,1\n` +
  `Style: NameSmall,Noto Sans CJK JP,30,&H00DDDDDD,&H00DDDDDD,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,5,0,5,0,0,0,1\n` +
  `Style: Note,Noto Sans CJK JP,32,&H00E8E8E8,&H00E8E8E8,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,4,0,5,0,0,0,1\n\n[Events]\nFormat: Layer,Start,End,Name,Style,MarginL,MarginR,MarginV,Effect,Text\n`;
for (const [a, b, txt, big] of cfg.subs) ass += `Dialogue: 1,${ts(a)},${ts(b)},,${big === 'big' ? 'Big' : 'Telop'},0,0,0,,{\\pos(${W / 2},${big === 'big' ? 1000 : 190})}${hl(txt)}\n`;
for (const p of segPos) {
  [0, 1, 2, 3].forEach((i) => {
    const r = p.rect(i);
    const isBig = r === BIG;
    ass += `Dialogue: 0,${ts(p.t0)},${ts(p.t1)},,${isBig ? 'NameBig' : 'NameSmall'},0,0,0,,{\\pos(${r.x + r.w / 2},${isBig ? r.y - 38 : r.y - 28})}${names[i]}\n`;
  });
}
ass += `Dialogue: 0,${ts(0)},${ts(TOTAL)},,Note,0,0,0,,{\\pos(${W / 2 - 40},1760)}${cfg.note}\n`;
fs.writeFileSync(`${dir}/compose2.ass`, ass);
chain += `[cat]ass=${dir}/compose2.ass:fontsdir=${FONTS}[v]`;

// 効果音（任意）：ノイズを短く鳴らして「パン！」にする。外部の音源は使わない
const sfx = cfg.sfx ?? [];
const aIn = sfx.map(() => ['-f', 'lavfi', '-t', '0.4', '-i', 'anoisesrc=r=44100:c=white:a=0.9']).flat();
let af = '';
sfx.forEach(([at], k) => {
  const idx = cfg.segs.length * 4 + k;
  const ms = Math.round(at * 1000);
  af += `;[${idx}:a]afade=t=out:st=0.02:d=0.3,lowpass=f=2200,highpass=f=120,volume=0.8,adelay=${ms}|${ms}[a${k}]`;
});
const amix = sfx.length ? `${af};${sfx.map((_, k) => `[a${k}]`).join('')}amix=inputs=${sfx.length}:normalize=0,apad,atrim=duration=${TOTAL},aformat=sample_rates=44100:channel_layouts=stereo[a]` : '';
const args = ['-loglevel', 'error', '-y', ...inputs, ...aIn, '-filter_complex', chain + amix, '-map', '[v]'];
if (sfx.length) args.push('-map', '[a]', '-c:a', 'aac', '-b:a', '128k'); else args.push('-an');
args.push('-t', String(TOTAL), '-r', String(FPS), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '17', '-preset', 'slow', '-movflags', '+faststart', '-metadata', 'title=', '-map_metadata', '-1', out);
const r = spawnSync(FFMPEG, args, { stdio: 'inherit' });
console.log('total', TOTAL);
process.exit(r.status ?? 1);
