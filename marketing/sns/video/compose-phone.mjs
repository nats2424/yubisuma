// おばあちゃん動画の仕上げ：人物の映像（AI 生成）のスマホ画面に、本物のゲーム画面録画をはめ込む。
// 使い方: node compose-phone.mjs <台本 json> <出力 mp4>
//
// 画面の作り（粗くならないための要点）
//  1. 画面録画は 720×1280（2 倍）で撮る（record-solo.mjs）。はめ込む前に、スマホ画面の大きさ（四隅の平均）へ lanczos で縮める。
//     先に縮めておくと、透視変換（線形補間）は等倍に近い写像になり、文字がギザギザにならない
//  2. 四隅の座標（quad）は、人物映像のスマホ画面の四隅（左上・右上・右下・左下）。手で測って台本に書く。
//     手の動きに合わせるときは quadKeys に時刻つきで複数書く（間は直線で補う）
//  3. 角丸のマスク・画面の明るさ・ほんの少しのぼかし・薄い反射を付けて、映像に馴染ませる
//  4. mode: "overlay" は人物映像の上に画面を重ねる。"key" は人物映像のスマホ画面を緑一色にして撮らせ、緑を抜いた人物を上に重ねる（指が画面にかぶる時に自然）
//  5. 割れる瞬間（events.json の popAt）が、人物が反応し始める時刻（reactAt）の popLead 秒前に来るよう、画面側の開始位置を自動で決める
//  6. 「※映像は合成です」の表示を常時入れる。効果音は自前で合成した「パン」（外の音源は使わない）
//
// 台本 json: compose-phone.example.json を参照
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
const [cfgPath, out] = process.argv.slice(2);
if (!cfgPath || !out) { console.error('使い方: node compose-phone.mjs <台本 json> <出力 mp4>'); process.exit(2); }
const cfg = JSON.parse(fs.readFileSync(cfgPath));
const FFMPEG = process.env.FFMPEG ?? '/tmp/tools/node_modules/ffmpeg-static/ffmpeg';
const FONTS = process.env.FONTS ?? '/usr/share/fonts/opentype/noto';
const W = 1080, H = 1920, FPS = 25;
const DUR = cfg.dur ?? 15;
const work = cfg.work ?? '/tmp/compose-phone';
fs.mkdirSync(work, { recursive: true });
const ev = JSON.parse(fs.readFileSync(`${cfg.screenDir}/events.json`));
if (typeof ev.popAt !== 'number') throw new Error('events.json に popAt（割れた時刻）が無い。録画をやり直す');

// ---- 時刻合わせ：画面の popAt を、出力の (reactAt - popLead) 秒に置く
const popOut = cfg.reactAt - (cfg.popLead ?? 0.3);
const screenStart = ev.popAt - popOut;           // 画面録画のどこから使うか（負なら最初のコマを止めて待つ）
const padHead = Math.max(0, -screenStart);

// ---- 四隅（quad）：[[x,y]×4]（左上・右上・右下・左下）。quadKeys があれば時刻つきの列
const keys = (cfg.quadKeys ?? [{ t: 0, quad: cfg.quad }]).slice().sort((a, b) => a.t - b.t);
if (!keys[0].quad || keys.some((k) => k.quad.length !== 4)) throw new Error('quad は 4 点（左上・右上・右下・左下）');
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const q0 = keys[0].quad;
// 画面の縮め先の大きさ（四隅の平均）。偶数に丸める
const sw = Math.max(2, Math.round((dist(q0[0], q0[1]) + dist(q0[3], q0[2])) / 4) * 2);
const sh = Math.max(2, Math.round((dist(q0[0], q0[3]) + dist(q0[1], q0[2])) / 4) * 2);

import { homography, apply } from './phone-geom.mjs';
// perspective（sense=source）は「出力の四隅に来る入力側の座標」を取る。＝ 逆写像で出力の四隅を戻した点
const srcRect = [[0, 0], [sw, 0], [sw, sh], [0, sh]];
const cornersOf = (quad) => {
  const hInv = homography(quad, srcRect);                      // dst → src
  return [[0, 0], [W, 0], [0, H], [W, H]].flatMap((p) => apply(hInv, p)); // x0,y0,x1,y1,x2,y2(左下),x3,y3(右下)
};
const table = keys.map((k) => ({ t: k.t, c: cornersOf(k.quad) }));
// 時刻の区分線形を、フレーム数 in（t = in/FPS）の式にする。コンマは単引用符で守る
const lerpExpr = (idx) => {
  if (table.length === 1) return table[0].c[idx].toFixed(3);
  let e = table.at(-1).c[idx].toFixed(3);
  for (let i = table.length - 2; i >= 0; i--) {
    const a = table[i], b = table[i + 1];
    const f = `(in/${FPS}-${a.t})/${(b.t - a.t) || 1}`;
    e = `if(lt(in/${FPS},${b.t}),${a.c[idx].toFixed(3)}+(${b.c[idx].toFixed(3)}-${a.c[idx].toFixed(3)})*${f},${e})`;
  }
  return `if(lt(in/${FPS},${table[0].t}),${table[0].c[idx].toFixed(3)},${e})`;
};

// ---- 画面側のフィルタ
const R = Math.round(Math.min(sw, sh) * (cfg.cornerRadius ?? 0.085)); // 角丸の半径
const bright = cfg.screenBrightness ?? 0, sat = cfg.screenSaturation ?? 1, blur = cfg.screenBlur ?? 0.5, glare = cfg.glare ?? 0.06;
// 角丸：四隅の円の外側だけ透明。縁は 1px ほど柔らかく（ギザギザ対策）
const cx = `abs(X+0.5-${sw / 2})-(${sw / 2}-${R})`, cy = `abs(Y+0.5-${sh / 2})-(${sh / 2}-${R})`;
const maskExpr = `255*clip(${R}+0.5-hypot(max(${cx}\\,0)\\,max(${cy}\\,0)),0,1)`;
const glareExpr = `255*clip((1-(X/${sw}+Y/${sh}*0.55))*1.4-0.55\\,0\\,1)`; // 左上から斜めに薄く光る
const scr = `${cfg.screenDir}/cfr0.mp4`;
const personIn = cfg.person;
const useKey = cfg.mode === 'key';
let f = '';
// 人物：1080×1920 に cover（はみ出しは中央で切る）、25fps、長さ DUR
f += `[0:v]fps=${FPS},scale=${W}:${H}:force_original_aspect_ratio=increase:flags=lanczos,crop=${W}:${H},setsar=1,format=rgba,trim=duration=${DUR},setpts=PTS-STARTPTS[person];`;
// 画面：開始位置、最初の止め待ち、最後の止め、縮小、色合わせ
f += `[1:v]fps=${FPS},trim=start=${Math.max(0, screenStart).toFixed(3)},setpts=PTS-STARTPTS`;
if (padHead > 0) f += `,tpad=start_mode=clone:start_duration=${padHead.toFixed(3)}`;
f += `,tpad=stop_mode=clone:stop_duration=${DUR},trim=duration=${DUR},setpts=PTS-STARTPTS,scale=${sw}:${sh}:flags=lanczos,eq=brightness=${bright}:saturation=${sat}`;
if (blur > 0) f += `,gblur=sigma=${blur}`;
f += `,format=gbrp[sc0];`;
// 反射（薄い斜めの光）を加算ぎみに重ねる
f += `color=c=black:s=${sw}x${sh}:r=${FPS},format=gray,geq=lum='${glareExpr}',format=gbrp[gl];`;
f += `[sc0][gl]blend=all_mode=screen:all_opacity=${glare}[sg];`;
// 角丸の透明度をつけ、W×H の透明キャンバスの左上に置く
f += `color=c=white:s=${sw}x${sh}:r=${FPS},format=gray,geq=lum='${maskExpr}'[mk];`;
f += `[sg]format=rgba[sgr];[sgr][mk]alphamerge,pad=${W}:${H}:0:0:color=black@0,format=rgba,`;
f += `perspective=x0='${lerpExpr(0)}':y0='${lerpExpr(1)}':x1='${lerpExpr(2)}':y1='${lerpExpr(3)}':x2='${lerpExpr(4)}':y2='${lerpExpr(5)}':x3='${lerpExpr(6)}':y3='${lerpExpr(7)}':sense=source:eval=frame:interpolation=linear,format=rgba[warp];`;
// 重ね方
if (useKey) {
  // 緑を抜いた人物が上。画面は下
  const kc = cfg.keyColor ?? '0x00ff00';
  f += `[person]colorkey=${kc}:${cfg.keySimilarity ?? 0.32}:${cfg.keyBlend ?? 0.08}[pk];color=c=black:s=${W}x${H}:r=${FPS}:d=${DUR},format=rgba[blk];`;
  // 背景も人物映像から作る（緑を抜いた穴の下に画面を置き、その下に元の人物映像を置いて、画面の外側の縁の緑残りを隠す）
  f += `[blk][warp]overlay=format=auto[bw];[bw][pk]overlay=format=auto[comp];`;
} else {
  f += `[person][warp]overlay=format=auto[comp];`;
}
// 字幕・注記（ASS）
const ts = (s) => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = (s % 60).toFixed(2).padStart(5, '0'); return `${h}:${String(m).padStart(2, '0')}:${x}`; };
const WHT = '&H00FFFFFF&', YEL = '&H003FD2FF&', INK = '&H00171A1C&';
const FONT = 'Noto Sans CJK JP';
const CX = 480; // 右端 160px・下 約 330px は投稿アプリの UI に被るので空ける
const style = (n, size, col, ow, bold = 1) => `Style: ${n},${FONT},${size},${col},${col},${INK},&H80000000&,${bold},0,0,0,100,100,0,0,1,${ow},0,5,0,0,0,1`;
let ass = `[Script Info]\nScriptType: v4.00+\nPlayResX: ${W}\nPlayResY: ${H}\nWrapStyle: 2\n\n[V4+ Styles]\nFormat: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding\n` +
  [style('Sub', 64, WHT, 10), style('Note', 32, WHT, 6), style('Tag', 34, WHT, 6)].join('\n') +
  `\n\n[Events]\nFormat: Layer,Start,End,Name,Style,MarginL,MarginR,MarginV,Effect,Text\n`;
const vis = (t) => [...t.replace(/\*\*/g, '')].reduce((a, c) => a + (c.charCodeAt(0) < 256 ? 0.55 : 1), 0);
const mark = (t) => t.split('**').map((seg, i) => (i % 2 ? `{\\c${YEL}}${seg}{\\c${WHT}}` : seg)).join('');
for (const [a, b, t] of cfg.subs ?? []) {
  const size = Math.min(70, Math.floor(840 / vis(t)));
  ass += `Dialogue: 1,${ts(a)},${ts(b)},,Sub,0,0,0,,{\\an5\\pos(${CX},${cfg.subY ?? 250})\\fs${size}\\fad(110,70)}${mark(t)}\n`;
}
// 合成の表示は最初から最後まで常に出す（外せない）
for (const [i, line] of (cfg.notes ?? ['※映像は合成です', 'AI生成の映像に、実際のゲーム画面の録画をはめ込んでいます']).entries()) {
  ass += `Dialogue: 2,${ts(0)},${ts(DUR)},,Note,0,0,0,,{\\an5\\pos(${CX},${(cfg.noteY ?? 140) + i * 46})}${line}\n`;
}
if (cfg.tag) ass += `Dialogue: 2,${ts(0)},${ts(DUR)},,Tag,0,0,0,,{\\an5\\pos(${CX},${cfg.tagY ?? 92})}${cfg.tag}\n`;
fs.writeFileSync(`${work}/phone.ass`, ass);
f += `[comp]ass=${work}/phone.ass:fontsdir=${FONTS},format=yuv420p[v]`;
fs.writeFileSync(`${work}/filter.txt`, f);

// ---- 音：人物映像の音（あれば）＋自前合成の「パン」（割れる瞬間）
const SR = 44100;
const probe = spawnSync(FFMPEG, ['-hide_banner', '-i', personIn], { encoding: 'utf8' });
const personHasAudio = /Stream #\d+:\d+.*Audio:/.test(probe.stderr ?? '');
const withSfx = cfg.sfx !== false;
if (withSfx) {
  const buf = new Float32Array(Math.ceil(DUR * SR));
  let seed = 12345; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
  const n = Math.floor(0.45 * SR); let ph = 0, prev = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const noise = rnd(); const hp = noise - prev; prev = noise;
    const crack = hp * Math.exp(-t / 0.014), body = noise * 0.5 * Math.exp(-t / 0.045);
    ph += 2 * Math.PI * (70 + 170 * Math.exp(-t / 0.035)) / SR;
    const thump = Math.sin(ph) * Math.exp(-t / 0.09);
    const k = Math.floor(popOut * SR) + i;
    if (k < buf.length) buf[k] += (cfg.sfxGain ?? 0.55) * (0.55 * crack + 0.3 * body + 0.9 * thump) * Math.min(1, i / 30);
  }
  const pcm = Buffer.alloc(buf.length * 2); buf.forEach((v, i) => pcm.writeInt16LE(Math.round(Math.tanh(v) * 32767), i * 2));
  const hdr = Buffer.alloc(44); hdr.write('RIFF', 0); hdr.writeUInt32LE(36 + pcm.length, 4); hdr.write('WAVEfmt ', 8); hdr.writeUInt32LE(16, 16); hdr.writeUInt16LE(1, 20); hdr.writeUInt16LE(1, 22); hdr.writeUInt32LE(SR, 24); hdr.writeUInt32LE(SR * 2, 28); hdr.writeUInt16LE(2, 32); hdr.writeUInt16LE(16, 34); hdr.write('data', 36); hdr.writeUInt32LE(pcm.length, 40);
  fs.writeFileSync(`${work}/sfx.wav`, Buffer.concat([hdr, pcm]));
}
const args = ['-loglevel', process.env.LL ?? 'error', '-y', '-i', personIn, '-i', scr];
const maps = ['-map', '[v]'];
let fcFile = `${work}/filter.txt`;
if (withSfx) {
  args.push('-i', `${work}/sfx.wav`);
  const a = personHasAudio ? `;[0:a]apad,atrim=duration=${DUR},aresample=${SR},aformat=channel_layouts=mono[pa];[pa][2:a]amix=inputs=2:duration=first:normalize=0[a]` : `;[2:a]anull[a]`;
  fs.writeFileSync(fcFile, f + a);
  maps.push('-map', '[a]', '-c:a', 'aac', '-b:a', '160k', '-ac', '2');
} else if (personHasAudio) {
  fs.writeFileSync(fcFile, f + `;[0:a]apad,atrim=duration=${DUR}[a]`);
  maps.push('-map', '[a]', '-c:a', 'aac', '-b:a', '160k');
} else maps.push('-an');
args.push('-filter_complex_script', fcFile, ...maps, '-t', String(DUR), '-r', String(FPS), '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-metadata', 'title=', '-map_metadata', '-1', out);
const r = spawnSync(FFMPEG, args, { stdio: 'inherit' });
console.log(`画面 ${sw}×${sh} / 画面録画の ${screenStart.toFixed(2)} 秒から（待ち ${padHead.toFixed(2)} 秒）/ 割れる瞬間＝出力 ${popOut.toFixed(2)} 秒 / 人物の反応＝${cfg.reactAt} 秒`);
process.exit(r.status ?? 1);
