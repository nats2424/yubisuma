// 編集：素材 mp4 と設定（json）から、投稿用の縦動画 mp4 を 1 本作る（ffmpeg）。
// 使い方: node edit.mjs <設定.json> [出力.mp4]      （出力を省くと設定の output）
// 例:     node edit.mjs edit.example.json
//
// 設定 json（パスは json のあるフォルダからの相対）
//  pack       投稿パックの場所（必須）。「動画の芯」が書けていなければ書き出さない（core.mjs）
//  output     出力 mp4（既定 final/<json の名前>.mp4）
//  size       [720,1280]（既定）または [1080,1920]。レイアウトは 1080×1920 を基準に比率で決める
//  fps        既定 30
//  aiBadge    右上の「AI生成」表示（既定 true）。false にしてよいのは、概要欄の表記と各 SNS の AI ラベルで必ず示すときだけ
//  endcard    最後に公式エンドカードを付けるか（既定 true）。長さは endcardSec（既定 1.5 秒）。
//             endcardImage で絵を選ぶ（省くと「プロフィールのリンクから遊べます」の版。YouTube 用は video-endcard-channel-1080x1920.png）
//  clips      つなぐ順の配列。2 種類
//    通常   { src, start?, dur? }                        素材を 9:16 に切り出して使う（音があれば残す）
//    ゲーム { kind:"game", src, popAt, before?, after?, crop?, scale? }
//             ゲーム画面の録画（おばあちゃん視点の 1 タブ分）を画面の真ん中に置く。popAt（録画の中の秒）＝風船が割れる瞬間。
//             popAt の before 秒前（既定 1.6）から after 秒後（既定 0.5）までだけ見せて、次のクリップ（リアクション）へ切る。
//             割れる瞬間を見せてから切るので、次の clip が「割れた → 反応」の因果になるよう並べる。
//             crop: "w:h:x:y"（録画の余白を落とす）、scale: 画面幅に対する枠の幅の割合（既定 0.74）。shadow: false で影なし（録画の余白が地の色と同じとき）。無音（音は付けない）
//  captions   [{ text, at, dur }]  at は本編（エンドカード前）の秒。\n で 2 行まで。背景色なし。読みやすさの基準は README「テロップの読みやすさの基準」
//             tone  "light"（既定。白文字＋濃紺の縁＝暗い・濃い背景用）／"dark"（濃紺の文字＋白い縁＝明るい背景用）
//             size  文字の実寸 px（1080 幅基準）。省くと幅に収まる最大（上限 88）。64 未満はエラーにする（スマホで読めないため）
//             pos:"top"（上に置く。既定は下）、*…*（強調：下線を引く。emScale を書くと、その倍率で大きくもする）、
//             motion:"pop"（出た瞬間に弾む＝呼びかけ・強調）／"shake"（小さく揺れる＝ミス・否定）。どちらも 0.25 秒以内で止まる
//             | と reveal（| より後ろを reveal 秒後に出す。場所は先に取るので、出た瞬間に文字が動かない）
//  voice      { speaker, credit, speed, dir, lines:[{ id, at, text, kana }] }  ナレーション。wav は voice.mjs で作って dir に置く。テロップと同じことだけを読ませる
//  sfx        [{ type:"tap"|"success"|"cut"|"clear"|"miss"|"speed"|"rewind", at, gain? }]  効果音（この中で波形を合成する。外の音源は使わない）
//  通常クリップの need  素材がまだ無いときの説明文。src が無ければ「素材待ち」の仮画面で尺だけ埋め、
//             出力名に -DO-NOT-POST を付け、画面にも「仮・公開不可」を出す（仮の動画を誤って投稿しないため）。src が届けば自動で本番の書き出しになる
//  endcardCenter  true でエンドカードの中身を画面の真ん中へ寄せる（公式の画像は左上寄り。画像は変えず、動画の中でだけずらす）
//  captionY   テロップの下端の位置（下からの px、1920 基準。既定 380＝投稿アプリの UI を避ける）
//
// 道具：ffmpeg（libass 付き）。FFMPEG 環境変数 → npm の ffmpeg-static → PATH の ffmpeg の順に探す。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { requireCore } from './core.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../../..');
const cfgPath = process.argv[2];
if (!cfgPath) { console.error('使い方: node edit.mjs <設定.json> [出力.mp4]'); process.exit(2); }
requireCore(cfgPath);
const cfgDir = path.dirname(path.resolve(cfgPath));
const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
const fail = (m) => { console.error(`エラー: ${m}`); process.exit(1); };

// ---- 道具の場所 ----
function findFfmpeg() {
  if (process.env.FFMPEG) return process.env.FFMPEG;
  for (const base of [here, process.cwd(), '/tmp/tools']) {
    try { return createRequire(path.join(base, 'x.js'))('ffmpeg-static'); } catch { /* 次へ */ }
  }
  return 'ffmpeg';
}
const FFMPEG = findFfmpeg();
const FONT_DIR = process.env.FONTS ?? path.join(here, 'fonts');
const FONT = 'Dela Gothic One';
const probe = spawnSync(FFMPEG, ['-hide_banner', '-filters'], { encoding: 'utf8' });
if (probe.error) fail(`ffmpeg が見つからない（${FFMPEG}）。README の「道具」を見る`);
if (!/\bass\b/.test(probe.stdout)) fail('この ffmpeg には字幕（libass）の機能がない。ffmpeg-static か、libass 付きの ffmpeg を使う');
if (!fs.existsSync(path.join(FONT_DIR, 'DelaGothicOne-Regular.ttf'))) fail(`フォントがない: ${FONT_DIR}/DelaGothicOne-Regular.ttf`);

// ---- 設定の読み取り ----
const [W, H] = cfg.size ?? [720, 1280];
if (Math.abs(W / H - 9 / 16) > 0.001) fail('size は 9:16（720×1280 か 1080×1920）');
const FPS = cfg.fps ?? 30;
const K = W / 1080; // 1080 基準の寸法を出力の大きさに直す
const AI = cfg.aiBadge ?? true;
const END = cfg.endcard ?? true;
const NOCAP = process.env.NOCAP === '1'; // テロップなしで書き出す（check-captions.mjs が背景の色を測るため）
const END_SEC = cfg.endcardSec ?? 1.5;
const BG = '0xfff4e0', INK = '0x1c1a17';
const rel = (p) => path.resolve(cfgDir, p);
let out = path.resolve(process.argv[3] ?? (cfg.output ? rel(cfg.output) : path.join(here, 'final', `${path.basename(cfgPath, '.json')}.mp4`)));
if (!Array.isArray(cfg.clips) || cfg.clips.length === 0) fail('clips が空');

// 素材の長さと音の有無（ffprobe が無いので ffmpeg -i の出力を読む）
function info(file) {
  if (!fs.existsSync(file)) fail(`素材がない: ${file}`);
  const r = spawnSync(FFMPEG, ['-hide_banner', '-i', file], { encoding: 'utf8' }).stderr;
  const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(r);
  if (!m) fail(`長さを読めない: ${file}`);
  return { dur: +m[1] * 3600 + +m[2] * 60 + +m[3], audio: /Stream #.*Audio:/.test(r) };
}

// ---- クリップを切り出し範囲に直す ----
const clips = cfg.clips.map((c, i) => {
  const file = rel(c.src ?? fail(`clips[${i}] に src がない`));
  if (c.need && !fs.existsSync(file)) {
    if (!(c.dur > 0)) fail(`clips[${i}] は素材待ちなので dur が要る`);
    console.warn(`素材待ち: ${c.src}（${c.dur} 秒）… ${c.need}`);
    return { ...c, missing: true, file, start: 0, dur: c.dur, audio: false };
  }
  const meta = info(file);
  let start, dur;
  if (c.kind === 'game') {
    if (typeof c.popAt !== 'number') fail(`clips[${i}]（game）に popAt（割れる瞬間の秒）がない`);
    start = Math.max(0, c.popAt - (c.before ?? 1.6));
    dur = Math.min(meta.dur, c.popAt + (c.after ?? 0.5)) - start;
  } else {
    start = c.start ?? 0;
    dur = Math.min(meta.dur - start, c.dur ?? Infinity);
  }
  if (!(dur > 0.05)) fail(`clips[${i}] の長さが 0 以下（start/dur/popAt が素材 ${meta.dur.toFixed(2)} 秒の外）`);
  // 素材が台本の尺より短いと、後ろのテロップが全部ずれるので知らせる
  if (c.kind !== 'game' && c.dur && dur < c.dur - 0.05) console.warn(`注意: ${c.src} が ${(c.dur - dur).toFixed(2)} 秒足りない。以降のテロップがずれる`);
  return { ...c, file, start, dur, audio: meta.audio && c.kind !== 'game' };
});
const MAIN = clips.reduce((a, c) => a + c.dur, 0);
const DRAFT = clips.some((c) => c.missing);
if (DRAFT && !/DO-NOT-POST/.test(path.basename(out))) out = out.replace(/(\.mp4)?$/i, '-DO-NOT-POST.mp4');

// ---- フィルタ ----
const args = [];
let f = '';
clips.forEach((c, i) => {
  if (c.missing) args.push('-f', 'lavfi', '-t', c.dur.toFixed(3), '-i', `color=c=0x6b6b6b:s=${W}x${H}:r=${FPS}`);
  else args.push('-i', c.file);
  const E = c.start + c.dur;
  const trim = `trim=start=${c.start.toFixed(3)}:end=${E.toFixed(3)},setpts=PTS-STARTPTS`;
  if (c.kind === 'game') {
    // おばあちゃん視点の 1 画面を真ん中に。枠は画面の 74% 幅（既定）、高さは 54% まで（下のテロップと重ねない）に収める。録画は縮めて見やすくする
    const crop = c.crop ? `crop=${c.crop},` : '';
    const boxW = Math.round(W * (c.scale ?? 0.74)), boxH = Math.round(H * 0.54);
    f += `[${i}:v]${trim},${crop}scale=${boxW}:${boxH}:force_original_aspect_ratio=decrease:flags=lanczos,fps=${FPS},setsar=1,format=yuv420p[g${i}];`;
    f += `color=c=${BG}:s=${W}x${H}:r=${FPS}:d=${c.dur.toFixed(3)},format=yuv420p[bg${i}];`;
    // 影（墨の四角）→ 枠 → 録画。影は録画と同じ大きさの墨の四角を少しずらして置く
    f += `[g${i}]split[ga${i}][gb${i}];`;
    f += `[gb${i}]drawbox=x=0:y=0:w=iw:h=ih:color=${INK}:t=fill[sh${i}];`;
    if (c.shadow === false) f += `[sh${i}]nullsink;[bg${i}]null[bs${i}];`;
    else f += `[bg${i}][sh${i}]overlay=x=(W-w)/2+${Math.round(14 * K)}:y=(H-h)/2+${Math.round(14 * K)}:shortest=1[bs${i}];`;
    f += `[bs${i}][ga${i}]overlay=x=(W-w)/2:y=(H-h)/2:shortest=1,fps=${FPS}[v${i}];`;
  } else {
    f += `[${i}:v]${trim},scale=${W}:${H}:force_original_aspect_ratio=increase:flags=lanczos,crop=${W}:${H},fps=${FPS},setsar=1,format=yuv420p[v${i}];`;
  }
  f += c.audio
    ? `[${i}:a]atrim=start=${c.start.toFixed(3)}:end=${E.toFixed(3)},asetpts=PTS-STARTPTS,aresample=44100,aformat=channel_layouts=stereo[a${i}];`
    : `anullsrc=r=44100:cl=stereo,atrim=duration=${c.dur.toFixed(3)},asetpts=PTS-STARTPTS[a${i}];`;
});
const n = clips.length;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sukima-edit-'));

// ---- ナレーションと効果音 ----
const RATE = 44100;
// 効果音は波形を自分で合成する（権利の心配がない）。tap＝軽い「コッ」、success＝上がっていく 4 音のベル
const SFX = {
  tap: { sec: 0.12, wave: (t) => Math.sin(2 * Math.PI * (900 + 900 * Math.exp(-t / 0.008)) * t) * Math.exp(-t / 0.022) },
  success: { sec: 1.3, wave: (t) => [523.25, 659.25, 783.99, 1046.5].reduce((a, hz, k) => {
    const u = t - k * 0.09;
    return u < 0 ? a : a + 0.4 * Math.min(1, u / 0.004) * Math.exp(-u / 0.28) * (Math.sin(2 * Math.PI * hz * u) + 0.3 * Math.sin(4 * Math.PI * hz * u));
  }, 0) },
  // 速いカットの連続用（12/31 のラッシュ）。声とぶつからないよう、どれも短くする
  // cut＝切り替わりの低い「トッ」、clear＝短い 2 音、miss＝下がる「ブッ」、speed＝駆け上がり、rewind＝巻き戻しの「キュルキュル」
  cut: { sec: 0.16, wave: (t) => Math.sin(2 * Math.PI * (70 * t - 4.5 * Math.exp(-t / 0.03))) * Math.exp(-t / 0.05) },
  clear: { sec: 0.3, wave: (t) => [783.99, 1174.7].reduce((a, hz, k) => { const u = t - k * 0.06; return u < 0 ? a : a + 0.5 * Math.min(1, u / 0.003) * Math.exp(-u / 0.07) * Math.sin(2 * Math.PI * hz * u); }, 0) },
  miss: { sec: 0.45, wave: (t) => { const p = 2 * Math.PI * (150 * t + 9 * (1 - Math.exp(-t / 0.15))); return Math.min(1, t / 0.004) * Math.exp(-t / 0.16) * (Math.sin(p) + 0.45 * Math.sin(3 * p) + 0.25 * Math.sin(5 * p)) * 0.6; } },
  speed: { sec: 0.5, wave: (t) => Math.min(1, t / 0.01) * Math.min(1, (0.5 - t) / 0.12) * 0.6 * Math.sin(2 * Math.PI * (330 * t + 900 * t * t)) },
  rewind: { sec: 2, wave: (t) => Math.min(1, t / 0.05) * Math.min(1, (2 - t) / 0.2) * 0.45 * Math.sin(2 * Math.PI * (900 * t - 130 * t * t) + 9 * Math.sin(2 * Math.PI * 13 * t)) },
};
function writeWav(file, { sec, wave }) {
  const len = Math.round(sec * RATE), b = Buffer.alloc(44 + len * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + len * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(len * 2, 40);
  // 終わりの 10ms で 0 に落として、プツッという音を防ぐ
  for (let i = 0; i < len; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, wave(i / RATE) * Math.min(1, (len - i) / (0.01 * RATE)))) * 32767), 44 + i * 2);
  fs.writeFileSync(file, b);
}
const sounds = [];
let talkEnd = 0;
for (const l of cfg.voice?.lines ?? []) {
  const file = rel(path.join(cfg.voice.dir ?? 'voice', `${l.id}.wav`));
  const { dur } = info(file);
  if (l.at < talkEnd - 0.01) console.warn(`注意: ナレーション ${l.id} が前の文と ${(talkEnd - l.at).toFixed(2)} 秒重なる`);
  talkEnd = l.at + dur;
  if (talkEnd > MAIN + 0.01) console.warn(`注意: ナレーション ${l.id} が本編より ${(talkEnd - MAIN).toFixed(2)} 秒長い`);
  sounds.push({ file, at: l.at, gain: cfg.voice.gain ?? 1 });
}
for (const [i, x] of (cfg.sfx ?? []).entries()) {
  if (!SFX[x.type]) fail(`sfx[${i}] の type は ${Object.keys(SFX).join(' / ')}`);
  const file = path.join(tmp, `sfx-${x.type}.wav`);
  writeWav(file, SFX[x.type]);
  sounds.push({ file, at: x.at, gain: x.gain ?? 0.5 });
}
f += `${clips.map((_, i) => `[v${i}][a${i}]`).join('')}concat=n=${n}:v=1:a=1[mv][${sounds.length ? 'mraw' : 'ma'}];`;
if (sounds.length) {
  sounds.forEach((x, k) => {
    args.push('-i', x.file);
    f += `[${n + k}:a]aresample=${RATE},aformat=channel_layouts=stereo,volume=${x.gain},adelay=${Math.round(x.at * 1000)}:all=1[s${k}];`;
  });
  f += `[mraw]${sounds.map((_, k) => `[s${k}]`).join('')}amix=inputs=${sounds.length + 1}:duration=first:normalize=0,alimiter=limit=0.84:level=false[ma];`;
}

// テロップと「AI生成」（ASS）。PlayRes を 1080×1920 にして、出力が 720 でも同じ比率で描く
const ts = (s) => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = (s % 60).toFixed(2).padStart(5, '0'); return `${h}:${String(m).padStart(2, '0')}:${x}`; };
// Dela Gothic One の文字の幅（全角＝1）。英数字が太く、半角扱いにすると画面からはみ出すので、フォントの実際の値を使う
const ADV = { 1: 0.59, 2: 0.84, 7: 0.78, '.': 0.27, '+': 0.57, '−': 0.57, '-': 0.49, ' ': 0.2, '!': 0.31, '…': 0.82, '、': 0.41, '・': 0.35, I: 0.66, M: 1.09 };
const vis = (t) => [...t].reduce((a, c) => a + (ADV[c] ?? (c.charCodeAt(0) < 256 ? 0.92 : 1)), 0);
const capY = cfg.captionY ?? 380;
// ASS の文字サイズは「行の高さ」で、実際の文字の大きさではない（Dela Gothic One は 1000 に対して 1448）。
// 設定は実寸 px で書けるようにして、ここで直す。以前は 68 と書いて実寸 47px になり、スマホで読めなかった
const FS = 1.448, MIN_PX = 64, MAX_PX = 88;
// 下の段は、右側に投稿アプリのボタンが重なるので幅を狭くする
const MAX_W = { top: 960, bottom: 860 };
// 縁取りのみ・影なし・背景色なし（BorderStyle 1。3 にすると背景の箱が付くので使わない）。色は ASS の並び（青緑赤）
const WHITE = '&H00FFFFFF', NAVY = '&H004D1B0B';
const sty = (name, size, outline, align, mv, mr, fill = WHITE, edge = '&H00000000') => `Style: ${name},${FONT},${size},${fill},${fill},${edge},&H00000000,0,0,0,0,100,100,0,0,1,${outline},0,${align},60,${mr},${mv},1`;
const capSty = (name, align, mv) => `${sty(`${name}light`, 100, 10, align, mv, 60, WHITE, NAVY)}\n${sty(`${name}dark`, 100, 10, align, mv, 60, NAVY, WHITE)}\n`;
let ass = '[Script Info]\nScriptType: v4.00+\nPlayResX: 1080\nPlayResY: 1920\nWrapStyle: 2\nScaledBorderAndShadow: yes\n\n[V4+ Styles]\n' +
  'Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding\n' +
  `${capSty('Cap', 2, capY)}${capSty('Top', 8, cfg.captionTopY ?? 230)}${sty('AI', 34, 5, 9, 230, 170)}\n${sty('Wait', 44, 5, 5, 0, 60)}\n\n[Events]\nFormat: Layer,Start,End,Name,Style,MarginL,MarginR,MarginV,Effect,Text\n`;
for (const [i, c] of (cfg.captions ?? []).entries()) {
  if (typeof c.text !== 'string' || typeof c.at !== 'number' || typeof c.dur !== 'number') fail(`captions[${i}] は { text, at, dur } が要る`);
  if (c.at + c.dur > MAIN + 0.01) console.warn(`注意: captions[${i}] が本編 ${MAIN.toFixed(2)} 秒より後ろまで続く`);
  const lines = c.text.split('\n');
  if (lines.length > 2) fail(`captions[${i}] は 2 行まで`);
  const em = c.emScale ?? 1;
  // 強調で大きくした分も幅に数える
  const width = (l) => l.replace('|', '').split('*').reduce((a, t, k) => a + vis(t) * (k % 2 ? em : 1), 0);
  const px = c.size ?? Math.min(MAX_PX, Math.floor(MAX_W[c.pos === 'top' ? 'top' : 'bottom'] / Math.max(...lines.map(width))));
  if (px < MIN_PX) fail(`captions[${i}] の文字が ${px}px になる（下限 ${MIN_PX}px）。文を短くするか、2 枚に分ける: ${c.text}`);
  const tone = c.tone ?? 'light';
  if (tone !== 'light' && tone !== 'dark') fail(`captions[${i}] の tone は light か dark`);
  console.log(`テロップ ${i}: ${px}px ${c.text.replace(/\n/g, '／')}`);
  if (NOCAP) continue;
  const MOTION = { pop: '{\\fscx112\\fscy112\\t(0,110,\\fscx100\\fscy100)}', shake: '{\\frz4\\t(0,60,\\frz-4)\\t(60,120,\\frz3)\\t(120,180,\\frz-2)\\t(180,240,\\frz0)}' };
  if (c.motion && !MOTION[c.motion]) fail(`captions[${i}] の motion は ${Object.keys(MOTION).join(' / ')}`);
  const ms = Math.round((c.reveal ?? 0) * 1000);
  let on = false;
  const body = c.text.replace(/\n/g, '\\N')
    .replace(/\*/g, () => { on = !on; return on ? `{\\u1\\fs${Math.round(px * em * FS)}}` : `{\\u0\\fs${Math.round(px * FS)}}`; })
    .replace('|', `{\\alpha&HFF&\\t(${ms},${ms + 1},\\alpha&H00&)}`);
  ass += `Dialogue: 1,${ts(c.at)},${ts(c.at + c.dur)},,${c.pos === 'top' ? 'Top' : 'Cap'}${tone},0,0,0,,${MOTION[c.motion] ?? ''}{\\fs${Math.round(px * FS)}}${body}\n`;
}
let at = 0;
for (const c of clips) {
  if (c.missing) ass += `Dialogue: 0,${ts(at)},${ts(at + c.dur)},,Wait,0,0,0,,素材待ち：${path.basename(c.src)}（${c.dur}秒）\\N{\\fs34}${c.need.replace(/\n/g, '\\N')}\n`;
  at += c.dur;
}
if (DRAFT) ass += `Dialogue: 2,${ts(0)},${ts(MAIN)},,AI,0,0,0,,{\\an7\\pos(60,230)}仮・公開不可\n`;
if (AI) ass += `Dialogue: 2,${ts(0)},${ts(MAIN)},,AI,0,0,0,,AI生成\n`;
fs.writeFileSync(path.join(tmp, 'sub.ass'), ass);
// ass フィルタのパスは : や ' をエスケープする必要があるので、tmp 内の相対名にして cwd を tmp にする
f += `[mv]ass=sub.ass:fontsdir=${FONT_DIR.replace(/([\\:',])/g, '\\$1')}[tv];`;

if (END) {
  // 公式エンドカード。元画像の「※プレイは自動操作による再現です」は、この動画では不要なので消す。
  // 注記の行（y 1428〜1504）を、同じ x の空き（y 1596〜）の点柄で上書きする。点柄は 28px 周期なので 168px（=28×6）ずらすとつながる
  const card = cfg.endcardImage ? rel(cfg.endcardImage) : path.join(repo, 'design/brand/patto/video-endcard-1080x1920.png');
  if (!fs.existsSync(card)) fail(`エンドカードがない: ${card}`);
  const clean = path.join(tmp, 'endcard-clean.png');
  const r = spawnSync(FFMPEG, ['-loglevel', 'error', '-y', '-i', card, '-filter_complex',
    '[0:v]split[a][b];[b]crop=480:76:48:1596[p];[a][p]overlay=48:1428', '-frames:v', '1', clean], { stdio: 'inherit' });
  if (r.status !== 0) fail('エンドカードの加工に失敗');
  let endImg = clean;
  if (cfg.endcardCenter) {
    // 中身の中心（約 x=495・y=848）を真ん中へ、右に 45・下に 112 ずらす。空いた左と上は同じ画像の余白で埋める。
    // 点柄が 28px 周期なので、周期の倍数（1064・1904）だけ離れた余白を持ってくるとつながる
    endImg = path.join(tmp, 'endcard-center.png');
    const c = spawnSync(FFMPEG, ['-loglevel', 'error', '-y', '-i', clean, '-filter_complex',
      '[0:v]split=5[o][a][b][c][d];[o][a]overlay=-1019:-1792[w];[w][b]overlay=-1019:112[x];[x][c]overlay=45:-1792[y];[y][d]overlay=45:112', '-frames:v', '1', endImg], { stdio: 'inherit' });
    if (c.status !== 0) fail('エンドカードの中央寄せに失敗');
  }
  args.push('-loop', '1', '-framerate', String(FPS), '-t', String(END_SEC), '-i', endImg);
  f += `[${n + sounds.length}:v]scale=${W}:${H}:flags=lanczos,fps=${FPS},setsar=1,format=yuv420p[ev];`;
  f += `anullsrc=r=44100:cl=stereo,atrim=duration=${END_SEC},asetpts=PTS-STARTPTS[ea];`;
  f += `[tv][ma][ev][ea]concat=n=2:v=1:a=1[v][a]`;
} else {
  f += `[tv]null[v];[ma]anull[a]`;
}
fs.writeFileSync(path.join(tmp, 'filter.txt'), f);
fs.mkdirSync(path.dirname(out), { recursive: true });
const run = spawnSync(FFMPEG, ['-loglevel', process.env.LL ?? 'error', '-y', ...args.map((a) => a), '-filter_complex_script', path.join(tmp, 'filter.txt'),
  '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-pix_fmt', 'yuv420p', '-r', String(FPS),
  '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-map_metadata', '-1', '-metadata', 'title=', out], { cwd: tmp, stdio: 'inherit' });
if (run.status !== 0) fail('ffmpeg が失敗した（LL=info で詳しく見る）');
fs.rmSync(tmp, { recursive: true, force: true });
const mb = (fs.statSync(out).size / 1048576).toFixed(1);
console.log(`できた: ${out}（${W}×${H}・${(MAIN + (END ? END_SEC : 0)).toFixed(1)} 秒・${mb}MB）`);
