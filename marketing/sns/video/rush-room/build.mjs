// ミニゲームラッシュ（ひとり・部屋）の動画（Issue #66 の短縮版・約30秒）：通しプレイ 1 回分の録画から、短いカットを並べて main-yt.mp4・main-ig.mp4 と edit-yt.json・edit-ig.json を作る。
// 使い方: node rush-room/build.mjs plan      … カット表（cuts.mjs）から edit-*.json（テロップ・声・効果音の秒）を書く
//         node rush-room/build.mjs render    … main-*.mp4（絵だけ。1080×1920・30fps）を書き出す
//         node rush-room/build.mjs still <フォルダ> 秒 …   … 1 コマだけ png で見る（YouTube 版）
// 続けて voice.mjs → edit.mjs → check-captions.mjs（README の手順）。
//
// 守っていること：
// - 出てくるステージ・成否・ライフ・記録は、全部 materials/solo-rush-short/play.mp4（1 回の通しプレイ）のもの。順番も入れ替えない（冒頭の先出しと巻き戻しを除く）
// - ゲームの再生速度は変えない（等速）。速く見えるのは、ゲーム自身の SPEED UP と、カットを短くしていくため。巻き戻しの場面は、各ステージの静止画をめくる
// - YouTube 版と Instagram 版の違いは、最後の案内（声・テロップ・矢印・エンドカード）だけ（Issue #71 の出し分け）
import { chromium } from '/tmp/tools/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cutsFor } from './cuts.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const mat = path.resolve(here, '../materials/solo-rush-short');
const FFMPEG = process.env.FFMPEG ?? '/tmp/tools/node_modules/ffmpeg-static/ffmpeg';
const FPS = 30;
const P = JSON.parse(fs.readFileSync(path.join(mat, 'play.json'), 'utf8'));
const stageAt = (t) => P.stages.findLast((s) => t >= s.introAt - 0.02);

function layout(site) {
  const cuts = cutsFor(P, site);
  let at = 0;
  for (const k of cuts) {
    k.parts = k.parts.map(([t, d]) => [t, Math.round(d * FPS)]); // コマの数にそろえて、テロップと絵がずれないようにする
    k.frames = k.parts.reduce((a, [, n]) => a + n, 0); k.at = at / FPS; k.dur = k.frames / FPS; at += k.frames;
  }
  return { cuts, total: at / FPS };
}
/** カットの中の i コマ目が、録画の何秒か */
const src = (k, i) => { for (const [t, n] of k.parts) { if (i < n) return t + i / FPS; i -= n; } return k.parts.at(-1)[0]; };
/** 録画の秒 t が、カットの中で見える秒（見えなければ null） */
const seen = (k, t) => { let a = 0; for (const [t0, n] of k.parts) { if (t >= t0 && t < t0 + n / FPS) return a + t - t0; a += n / FPS; } return null; };

const ADV = { 1: 0.59, 2: 0.84, '、': 0.41, ' ': 0.2 };
const width = (l) => [...l.replace(/\*/g, '')].reduce((a, c) => a + (ADV[c] ?? (c.charCodeAt(0) < 256 ? 0.92 : 1)), 0);
function plan(site) {
  const { cuts, total } = layout(site), r2 = (x) => Number(x.toFixed(2)), captions = [], lines = [], sfx = [];
  for (const k of cuts) {
    k.say.forEach(([id, text, off, v = {}], i) => {
      const { miss, read, ...voice } = v, next = k.say[i + 1], start = i === 0 ? 0 : off, end = next ? next[2] : k.dur;
      const rows = text.split('\n');
      captions.push({ text, at: r2(k.at + start), dur: r2(end - start), pos: 'top', tone: 'dark', size: Math.min(rows.length > 1 ? 106 : 156, Math.floor(950 / Math.max(...rows.map(width)))), motion: miss ? 'shake' : 'pop' });
      lines.push({ id, at: r2(k.at + off + 0.02), text: read ?? text.replace(/[*\n]/g, ''), ...voice });
    });
    if (k.sfx) sfx.push({ type: k.sfx, at: r2(k.at), gain: { speed: 0.16, rewind: 0.12, success: 0.3 }[k.sfx] });
    if (k.kind !== 'rewind') sfx.push({ type: 'cut', at: r2(k.at), gain: 0.5 });
    if (k.kind === 'play') {
      for (const s of P.stages) {
        const v = seen(k, s.endAt + 0.04); if (v !== null) sfx.push(s.ok ? { type: 'clear', at: r2(k.at + v), gain: 0.16 } : { type: 'miss', at: r2(k.at + v), gain: 0.45 });
        const h = s.healed ? seen(k, s.resultAt + 0.04) : null; if (h !== null) sfx.push({ type: 'success', at: r2(k.at + h), gain: 0.3 });
      }
      for (const t of P.taps) { const w = seen(k, t.at); if (w !== null) sfx.push({ type: 'tap', at: r2(k.at + w), gain: 0.14 }); }
    }
    if (k.tapAt) sfx.push({ type: 'tap', at: r2(k.at + k.tapAt), gain: 0.4 });
  }
  sfx.sort((a, b) => a.at - b.at);
  const cfg = { pack: '../../../packs/2027-01-solo-rush.md', output: `../../final/S-solo-rush-short-${site}.mp4`, size: [1080, 1920], aiBadge: false, endcard: true, endcardCenter: true,
    ...(site === 'yt' ? { endcardSrc: '../../../../../design/brand/patto/video-endcard-channel-1080x1920.png' } : {}), captionTopY: 142,
    clips: [{ src: `main-${site}.mp4`, start: 0, dur: r2(total) }], captions,
    voice: { speaker: 113, speakerName: 'あんこもん（ノーマル）', credit: 'VOICEVOX:あんこもん', gain: 2.3, speed: 1.4, pause: 0.6, dir: 'voice', lines }, sfx };
  fs.writeFileSync(path.join(mat, `edit-${site}.json`), `${JSON.stringify(cfg, null, 2)}\n`);
  if (site === 'yt') for (const k of cuts) console.log(`${k.at.toFixed(2).padStart(6)} +${k.dur.toFixed(2)}  ${k.kind}${k.n ? ` ${k.n}` : ''}  ${k.say.map((s) => s[1].replace('\n', '／')).join(' → ')}`);
  console.log(`${site}: 本編 ${total.toFixed(2)} 秒`);
}
if (process.argv[2] === 'plan') { plan('yt'); plan('ig'); process.exit(0); }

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
// 縞の流れる量（px / コマ）。段が上がるほど速い
const FLOW = [3, 5, 8, 12, 17];
const tierOf = (n) => Math.min(4, Math.floor((n - 1) / 5));
/** 録画の s 秒に映っている面の種類 */
const viewOf = (st, s) => (st.resultAt && s >= st.resultAt - 0.01 ? 'result' : st.kind === 'heal' ? 'heal' : 'play');
function fingers(s) {
  const a = P.taps.filter((q) => s >= q.at && s < q.at + 0.24).map((q) => ({ x: q.x, y: q.y, k: (s - q.at) / 0.24 }));
  const h = P.holds.find((q) => s >= q.from && s < q.to);
  if (h) { const p = h.path.findLast((q) => q[0] <= s) ?? h.path[0]; a.push({ x: p[1], y: p[2], hold: true }); }
  return a;
}
function framesOf(site) {
  const { cuts } = layout(site), list = [], N = P.stages.length;
  let phase = 0;
  cuts.forEach((k, ci) => {
    for (let i = 0; i < k.frames; i++) {
      const t = i / FPS;
      if (k.kind === 'rewind') {
        // 最後のステージから 1 まで、同じ場所で面をめくって戻す。面を横に流すと明滅が増えて光過敏の目安（1 秒 3 回）を超えるので、面は動かさない。
        // 色の違う面が続くので、めくるのは 1 秒に 3 枚まで（数字は飛び飛びに戻る）
        const steps = Math.max(2, Math.floor((k.frames / FPS) * 3)), q = Math.min(steps - 1, Math.floor((i / k.frames) * steps));
        const n = Math.max(1, Math.round(N - (N - 1) * smooth(q / (steps - 1)))), st = P.stages[n - 1];
        const s = st.playAt + (st.endAt - st.playAt) * 0.45, url = urlOf(grab(s, 1), 0);
        phase -= 14; list.push({ tier: 0, from: tierOf(N), mix: smooth(i / k.frames), phase, cards: [{ url, view: viewOf(st, s) }], strip: { url }, back: t });
        continue;
      }
      const url = frameUrl(k, k.hold ? 0 : i), s = src(k, i);
      if (k.kind === 'page') {
        phase += 2;
        const taps = k.tapAt && t >= k.tapAt && t < k.tapAt + 0.45 ? [{ x: P.start.x, y: P.start.y, k: (t - k.tapAt) / 0.45 }] : [];
        const press = k.tapAt ? 1 - 0.02 * Math.exp(-(((t - k.tapAt) / 0.08) ** 2)) : 1;
        list.push({ tier: k.tier ?? 2, phase, cards: [{ url, taps, ...k.page, zoom: (k.pop ? 1.12 - 0.12 * easeOut(t / 0.2) : 1) * press }], ...(k.arrow ? { arrow: t } : {}) });
        continue;
      }
      const st = stageAt(s), tier = tierOf(st.n), inn = easeOut(t / 0.13), missT = st.ok ? -1 : s - st.endAt, upT = st.healed ? s - st.resultAt : -1;
      phase += FLOW[tier];
      // 入り方は左右交互。ミスの瞬間は横に揺らす（画面全体は点滅させない）
      const shake = missT >= 0 && missT < 0.35 ? Math.sin(missT * 75) * 26 * (1 - missT / 0.35) : 0;
      // ライフの数が変わるのは結果の面から。そこでハートを囲む
      const lost = !st.ok && st.resultAt && s >= st.resultAt ? s - st.resultAt : -1, beatT = upT >= 0 ? upT : lost;
      list.push({ tier, phase, cards: [{ url, view: viewOf(st, s), dx: (1 - inn) * (ci % 2 ? 150 : -150) + shake, zoom: 1.08 - 0.08 * inn, rot: (1 - inn) * (ci % 2 ? 0.05 : -0.05), taps: viewOf(st, s) === 'result' || s >= st.endAt ? [] : fingers(s) }],
        strip: { url, up: upT >= 0, beat: beatT >= 0 ? Math.max(0, 1 - beatT / 1.6) : 0 } });
    }
  });
  return list;
}

const b = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium', args: ['--no-sandbox', '--allow-file-access-from-files'] });
const open = async () => { const page = await b.newPage({ viewport: { width: 1080, height: 1920 } }); page.on('pageerror', (x) => { page.bad = x; }); await page.goto(pathToFileURL(path.join(here, 'scene.html')).href); return page; };
const draw = async (page, f) => {
  const urls = [f.strip?.url, ...f.cards.map((q) => q.url)].filter(Boolean);
  await page.evaluate(async ([g, u]) => { await Promise.all(u.map(window.load)); window.draw(g); }, [f, urls]);
  if (page.bad) throw page.bad;
};
if (process.argv[2] === 'still') {
  const dir = path.resolve(process.argv[3]), page = await open(), list = framesOf(process.env.SITE ?? 'yt'); fs.mkdirSync(dir, { recursive: true });
  for (const s of process.argv.slice(4)) { await draw(page, list[Math.min(list.length - 1, Math.round(Number(s) * FPS))]); await page.screenshot({ path: path.join(dir, `${s}.png`) }); }
} else {
  const lists = { yt: framesOf('yt'), ig: framesOf('ig') }; // 切り出しは先に済ませる
  await Promise.all(['yt', 'ig'].map(async (site) => {
    const page = await open(), out = path.join(mat, `main-${site}.mp4`);
    const enc = spawn(FFMPEG, ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-an', '-vf', 'scale=in_range=pc:out_range=tv,format=yuv420p',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-movflags', '+faststart', '-map_metadata', '-1', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    const done = new Promise((r) => enc.on('close', r));
    for (const [i, f] of lists[site].entries()) {
      await draw(page, f);
      if (!enc.stdin.write(await page.screenshot({ type: 'jpeg', quality: 95 }))) await new Promise((r) => enc.stdin.once('drain', r));
      if (i % 60 === 59) await page.evaluate(() => window.drop());
    }
    enc.stdin.end();
    if (await done !== 0) throw new Error('ffmpeg 失敗');
    console.log(`できた: main-${site}.mp4（${(lists[site].length / FPS).toFixed(2)} 秒・${(fs.statSync(out).size / 1048576).toFixed(1)}MB）`);
  }));
}
await b.close();
fs.rmSync(tmp, { recursive: true, force: true });
