// ひとり用ラッシュの動画（12/31・Issue #66）：通しプレイ 1 回分の録画から、短いカットを並べて main.mp4 と edit.json を作る。
// 使い方: node rush-solo/build.mjs plan      … カット表から edit.json（テロップ・声・効果音の秒）を書く
//         node rush-solo/build.mjs render    … main.mp4（絵だけ。1080×1920・30fps）を書き出す
//         node rush-solo/build.mjs still <フォルダ> 秒 …   … 1 コマだけ png で見る
// 続けて voice.mjs → edit.mjs → check-captions.mjs（README の手順）。
//
// 守っていること：
// - 出てくるステージ・成否・ライフ・記録は、全部 materials/solo-rush/play.mp4（1 回の通しプレイ）のもの。順番も入れ替えない（冒頭の先出しと巻き戻しを除く）
// - ゲームの再生速度は変えない（等速）。速く見えるのは、ゲーム自身の SPEED UP と、カットを短くしていくため。巻き戻しの場面は、各ステージの静止画をめくる
import { chromium } from '/tmp/tools/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const mat = path.resolve(here, '../materials/solo-rush');
const FFMPEG = process.env.FFMPEG ?? '/tmp/tools/node_modules/ffmpeg-static/ffmpeg';
const FPS = 30;
const P = JSON.parse(fs.readFileSync(path.join(mat, 'play.json'), 'utf8'));
const stage = (n) => P.stages[n - 1];
const p = (n, x) => stage(n).playAt + x; // 遊び始めから x 秒
const e = (n, x) => stage(n).endAt + x; // 判定が出た時から x 秒

// カット表。parts は [録画の秒, 長さ]。say は [声の id, テロップ兼せりふ, カットの頭からの秒, 声の設定]
const c = (n, parts, say, o = {}) => ({ kind: 'play', n, parts, say, ...o });
const up = (n, dur, id, speed) => ({ kind: 'intro', n, parts: [[stage(n).introAt + 0.03, dur]], say: [[id, 'スピードアップ！', 0, { speed, kana: "_スピ'イド/ア'ップ" }]], sfx: 'speed' });
const CUTS = [
  // ① 一番速い場面の失敗 → 巻き戻し
  c(22, [[e(22, -1.13), 1.73]], [['last', '最後の*ライフ*が…', 0, { speed: 1.2 }]], { tight: true }),
  { kind: 'rewind', parts: [[0, 2.2]], say: [['ask', '*ライフ4つ*で、\nどこまで行ける？', 0, { speed: 1.25, kana: "ライフヨ'ッツデ、ド'コマデ/イケル'？" }]], sfx: 'rewind' },
  // ② 種類が変わる
  c(1, [[p(1, 0.5), 0.45], [e(1, -0.15), 0.5]], [['s1', 'かぞえろ！', 0]]),
  c(2, [[p(2, 3.0), 0.6], [e(2, -0.05), 0.4]], [['s2', '文字の色は？', 0]]),
  c(3, [[e(3, -1.5), 0.5], [e(3, -0.05), 0.4]], [['s3', 'ふくらませろ！', 0]]),
  c(4, [[e(4, -0.45), 0.85]], [['s4', '止めろ！', 0, { kana: "トメ'ロ" }]]),
  c(5, [[p(5, 0.4), 0.3], [e(5, -0.1), 0.35]], [['s5', 'かぞえろ！', 0]]),
  // ③ 加速 ④ ミスでライフが減る
  up(6, 0.8, 'up1', 1.35),
  c(6, [[p(6, 1.2), 0.35], [e(6, -0.02), 0.3]], [['s6', '計算！', 0]]),
  c(7, [[e(7, -0.6), 1.8]], [['s7', '止めろ！', 0, { kana: "トメ'ロ" }], ['left3', 'ライフ、*あと3つ*', 0.62, { speed: 1.4, kana: "ラ'イフ、ア'ト/ミッツ'", miss: true }]]),
  c(8, [[p(8, 1.4), 0.5]], [['s8', '計算！', 0]]),
  c(9, [[e(9, -1.0), 0.5]], [['s9', '連打！', 0]]),
  // ⑤ 10 ステージ目は、6 個のうち 5 個まで当てたところで切る（クリアしたかは見せない）
  c(10, [[70.95, 2.2]], [['ten', '*10ステージ目*、\nいけるか？', 0, { speed: 1.2, kana: "ジュッステエジメ'/イケル'カ？" }]], { tight: true }),
  up(11, 0.65, 'up2', 1.5),
  c(11, [[e(11, -0.9), 0.5]], [['s11', 'ふくらませろ！', 0, { speed: 1.85 }]]),
  c(12, [[e(12, -0.2), 0.4]], [['s12', '止めろ！', 0, { speed: 1.6, kana: "トメ'ロ" }]]),
  c(13, [[e(13, -0.8), 0.4]], [['s13', '連打！', 0, { speed: 1.6 }]]),
  c(14, [[e(14, -0.25), 0.5]], [['s14', 'ふくらませろ！', 0, { speed: 1.85 }]]),
  c(15, [[p(15, 1.6), 0.4]], [['s15', 'タッチ！', 0, { speed: 1.6 }]]),
  up(16, 0.6, 'up3', 1.65),
  c(16, [[e(16, -0.8), 0.4]], [['s16', '連打！', 0, { speed: 1.7 }]]),
  c(17, [[p(17, 0.3), 0.4]], [['s17', 'かぞえろ！', 0, { speed: 1.7 }]]),
  c(18, [[e(18, -0.62), 1.55]], [['s18', '文字の色は？', 0, { speed: 1.75 }], ['left2', 'あと*2つ！*', 0.64, { speed: 1.3, kana: "ア'ト/フタツ'", miss: true }]]),
  c(19, [[p(19, 2.2), 0.45]], [['s19', 'よけろ！', 0, { speed: 1.6 }]]),
  c(20, [[e(20, -0.15), 0.4]], [['s20', 'かぞえろ！', 0, { speed: 1.7 }]]),
  up(21, 0.6, 'up4', 1.7),
  c(21, [[e(21, -0.42), 1.35]], [['s21', '計算！', 0, { speed: 1.6 }], ['left1', 'あと*1つ！*', 0.44, { speed: 1.3, kana: "ア'ト/ヒト'ツ", miss: true }]]),
  c(22, [[e(22, -0.75), 1.3]], [['s22', '止めろ！', 0, { kana: "トメ'ロ" }]], { tight: true }),
  // ⑥ 記録で止める（数字はゲームが出したもの）
  { kind: 'page', h: 310, parts: [[P.over.at + 0.12, 1.95]], say: [['record', `記録、\n*${P.over.cleared}ステージ* クリア！`, 0.05, { speed: 1.25, kana: "キロク'、ジュウハチステエジ'/クリ'ア" }]], sfx: 'success', cut: true },
  // ⑦ 自分の番にする。ゲームの入口の画面と、スタートを押す指
  { kind: 'page', h: 337, parts: [[0.1, 1.55]], say: [['you', 'あなたは\n*何ステージまで？*', 0.03, { speed: 1.2 }]] },
  { kind: 'page', h: 337, hold: 1.0, tapAt: 1.1, parts: [[0.9, 2.45]], say: [['url', '*プロフィールのURL*\nから挑戦してね', 0, { speed: 1.2 }]] },
];
let at = 0;
for (const k of CUTS) {
  k.parts = k.parts.map(([t, d]) => [t, Math.round(d * FPS)]); // コマの数にそろえて、テロップと絵がずれないようにする
  k.frames = k.parts.reduce((a, [, n]) => a + n, 0); k.at = at / FPS; k.dur = k.frames / FPS; at += k.frames;
  k.tier = k.n ? Math.floor((k.n - 1) / 5) : k.kind === 'page' ? 0 : 0;
}
const TOTAL = at / FPS;
/** カットの中の i コマ目が、録画の何秒か */
const src = (k, i) => { for (const [t, n] of k.parts) { if (i < n) return t + i / FPS; i -= n; } return k.parts.at(-1)[0]; };
/** 録画の秒 t が、カットの中で見える秒（見えなければ null） */
const seen = (k, t) => { let a = 0; for (const [t0, n] of k.parts) { if (t >= t0 && t < t0 + n / FPS) return a + t - t0; a += n / FPS; } return null; };

if (process.argv[2] === 'plan') {
  const r2 = (x) => Number(x.toFixed(2));
  const captions = [], lines = [], sfx = [];
  for (const k of CUTS) {
    k.say.forEach(([id, text, off, v = {}], i) => {
      const { miss, ...voice } = v, end = i + 1 < k.say.length ? k.say[i + 1][2] : k.dur;
      const start = i === 0 ? 0 : off;
      const plain = text.replace(/[*\n]/g, ''), len = Math.max(...text.replace(/\*/g, '').split('\n').map((l) => l.length));
      captions.push({ text, at: r2(k.at + start), dur: r2(end - start), pos: 'top', tone: 'dark', size: text.includes('\n') ? Math.min(104, Math.floor(950 / len)) : Math.min(156, Math.floor(950 / len)), motion: miss ? 'shake' : 'pop' });
      lines.push({ id, at: r2(k.at + off + 0.02), text: plain, ...voice });
    });
    if (k.sfx) sfx.push({ type: k.sfx, at: r2(k.at), gain: { speed: 0.16, rewind: 0.12, success: 0.3 }[k.sfx] });
    if (k.kind !== 'rewind') sfx.push({ type: 'cut', at: r2(k.at), gain: 0.5 });
    if (k.kind === 'play') {
      const v = seen(k, stage(k.n).endAt);
      if (v !== null) sfx.push(stage(k.n).ok ? { type: 'clear', at: r2(k.at + v), gain: 0.16 } : { type: 'miss', at: r2(k.at + v), gain: 0.45 });
      for (const t of P.taps) { const w = t.drag ? null : seen(k, t.at); if (w !== null) sfx.push({ type: 'tap', at: r2(k.at + w), gain: 0.14 }); }
    }
    if (k.tapAt) sfx.push({ type: 'tap', at: r2(k.at + k.tapAt), gain: 0.4 });
  }
  sfx.sort((a, b) => a.at - b.at);
  const cfg = { pack: '../../../packs/2026-12-31-solo-rush.md', output: '../../final/S-solo-rush.mp4', size: [1080, 1920], aiBadge: false, endcard: true, endcardCenter: true, captionTopY: 170,
    clips: [{ src: 'main.mp4', start: 0, dur: r2(TOTAL) }], captions,
    voice: { speaker: 113, speakerName: 'あんこもん（ノーマル）', credit: 'VOICEVOX:あんこもん', gain: 2.3, speed: 1.4, pause: 0.6, dir: 'voice', lines }, sfx };
  fs.writeFileSync(path.join(mat, 'edit.json'), `${JSON.stringify(cfg, null, 2)}\n`);
  for (const k of CUTS) console.log(`${k.at.toFixed(2).padStart(6)} +${k.dur.toFixed(2)}  ${k.kind}${k.n ? ` ${k.n}` : ''}  ${k.say.map((s) => s[1].replace('\n', '／')).join(' → ')}`);
  console.log(`本編 ${TOTAL.toFixed(2)} 秒`);
  process.exit(0);
}

// ---- 絵 ----
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'solo-rush-'));
/** 録画の t 秒から n コマを jpg に切り出す。使うカットの分だけ */
const cache = new Map();
function grab(t, n) {
  const key = `${t.toFixed(3)}-${n}`;
  if (!cache.has(key)) {
    const dir = path.join(tmp, String(cache.size)); fs.mkdirSync(dir);
    const r = spawnSync(FFMPEG, ['-loglevel', 'error', '-ss', t.toFixed(3), '-i', path.join(mat, 'play.mp4'), '-frames:v', String(n), '-q:v', '2', path.join(dir, '%04d.jpg')], { stdio: 'inherit' });
    if (r.status !== 0 || !fs.readdirSync(dir).length) throw new Error(`録画の ${t} 秒を読めない`);
    cache.set(key, { dir, n: fs.readdirSync(dir).length });
  }
  return cache.get(key);
}
const urlOf = (g, i) => pathToFileURL(path.join(g.dir, `${String(Math.min(i, g.n - 1) + 1).padStart(4, '0')}.jpg`)).href;
const frameUrl = (k, i) => { for (const [t, n] of k.parts) { if (i < n) return urlOf(grab(t, n), i); i -= n; } };
const easeOut = (x) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;
const smooth = (x) => { const v = Math.min(1, Math.max(0, x)); return v * v * (3 - 2 * v); };
const LAST = P.stages.length;
// 縞の流れる量（px / コマ）。段が上がるほど速い
const FLOW = [3, 5, 8, 12, 17];
let phase = 0;
const list = [];
CUTS.forEach((k, ci) => {
  for (let i = 0; i < k.frames; i++) {
    const t = i / FPS;
    if (k.kind === 'rewind') {
      // 最後のステージから 1 まで、同じ場所で面をめくって戻す。数字も 22 → 1 と減る。
      // 面を横に流すと、縁と隙間が 1 秒に 10 回以上も明滅して光過敏の目安（1 秒 3 回）を超えたので、面は動かさない
      const n = LAST - Math.round(smooth(i / (k.frames - 6)) * (LAST - 1));
      const url = urlOf(grab(p(n, (stage(n).endAt - stage(n).playAt) * 0.45), 1), 0);
      phase -= 14; list.push({ tier: 0, from: 4, mix: smooth(i / k.frames), phase, cards: [{ url, view: 'play', n }], strip: { url, n }, back: i / FPS });
      continue;
    }
    phase += k.kind === 'page' ? 2 : FLOW[k.tier];
    const url = frameUrl(k, k.hold ? 0 : i), s = src(k, i);
    if (k.kind === 'page') {
      const taps = k.tapAt && t >= k.tapAt && t < k.tapAt + 0.45 ? [{ x: P.start.x, y: P.start.y, k: (t - k.tapAt) / 0.45 }] : [];
      const press = k.tapAt ? 1 - 0.02 * Math.exp(-(((t - k.tapAt) / 0.08) ** 2)) : 1;
      list.push({ tier: k.cut ? 4 : 2, phase, page: { url, h: k.h, cut: k.cut, taps, zoom: (k.cut || ci === CUTS.length - 2 ? 1.12 - 0.12 * easeOut(t / 0.2) : 1) * press } });
      continue;
    }
    const st = stage(k.n), inn = easeOut(t / 0.13), missT = !st.ok && k.kind === 'play' ? s - st.endAt : -1;
    // 入り方は左右交互。ミスの瞬間は横に揺らす（画面全体は点滅させない）
    const shake = missT >= 0 && missT < 0.35 ? Math.sin(missT * 75) * 26 * (1 - missT / 0.35) : 0;
    const taps = k.kind === 'play' ? P.taps.filter((q) => !q.drag && s >= q.at && s < q.at + 0.24).map((q) => ({ x: q.x, y: q.y, k: (s - q.at) / 0.24 })) : [];
    list.push({ tier: k.tier, phase, cards: [{ url, view: k.kind, n: k.n, dx: (1 - inn) * (ci % 2 ? 150 : -150) + shake, zoom: 1.08 - 0.08 * inn, rot: (1 - inn) * (ci % 2 ? 0.05 : -0.05), taps }],
      strip: { url, n: k.n, beat: missT >= 0 ? Math.max(0, 1 - missT / 1.1) : 0 } });
  }
});

const b = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium', args: ['--no-sandbox', '--allow-file-access-from-files'] });
const page = await b.newPage({ viewport: { width: 1080, height: 1920 } });
let bad; page.on('pageerror', (x) => { bad = x; });
await page.goto(pathToFileURL(path.join(here, 'scene.html')).href);
const draw = async (f) => {
  const urls = [f.page?.url, f.strip?.url, ...(f.cards ?? []).map((q) => q.url)].filter(Boolean);
  await page.evaluate(async ([g, u]) => { await Promise.all(u.map(window.load)); window.draw(g); }, [f, urls]);
  if (bad) throw bad;
};
if (process.argv[2] === 'still') {
  const dir = path.resolve(process.argv[3]); fs.mkdirSync(dir, { recursive: true });
  for (const s of process.argv.slice(4)) { await draw(list[Math.round(Number(s) * FPS)]); await page.screenshot({ path: path.join(dir, `${s}.png`) }); }
} else {
  const out = path.join(mat, 'main.mp4');
  const enc = spawn(FFMPEG, ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-an', '-vf', 'scale=in_range=pc:out_range=tv,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-movflags', '+faststart', '-map_metadata', '-1', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((r) => enc.on('close', r));
  for (const [i, f] of list.entries()) {
    await draw(f);
    if (!enc.stdin.write(await page.screenshot({ type: 'jpeg', quality: 95 }))) await new Promise((r) => enc.stdin.once('drain', r));
    if (i % 60 === 59) await page.evaluate(() => window.drop());
  }
  enc.stdin.end();
  if (await done !== 0) throw new Error('ffmpeg 失敗');
  console.log(`できた: main.mp4（${TOTAL.toFixed(2)} 秒・${(fs.statSync(out).size / 1048576).toFixed(1)}MB）`);
}
await b.close();
fs.rmSync(tmp, { recursive: true, force: true });
