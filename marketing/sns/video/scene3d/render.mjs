// 3D の場面を png / mp4 にする（three.js を、画面のない Chromium の CPU 描画で動かす）。
// 使い方:
//   node render.mjs still <秒> <出力.png> [youtube|instagram]   1 コマだけ
//   node render.mjs board <出力.png>                            絵コンテ
//   node render.mjs test  <出力.mp4>                            動く見本（声なし・公開不可）。SCALE=0.6667 FPS=24 WORKERS=2 で速さを変えられる。
//   node render.mjs parts <出力フォルダ>                        本番の素材（テロップなしの main・cta-yt・cta-ig・end.mp4）。声・テロップ・エンドカードは edit.mjs で重ねる
//                                                               FRAMES=コマのフォルダ を付けると、ないコマだけを描く（途中からの再開・一部の描き直し）
// 道具は /tmp/tools に入れる: npm i playwright-core ffmpeg-static three@0.188
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SHOTS, CTA, TEST, PARTS, sceneTime } from './script.mjs';

const TOOLS = process.env.TOOLS ?? '/tmp/tools/node_modules';
const { chromium } = await import(path.join(TOOLS, 'playwright-core/index.mjs'));
const FFMPEG = process.env.FFMPEG ?? path.join(TOOLS, 'ffmpeg-static/ffmpeg');
const here = path.dirname(fileURLToPath(import.meta.url));
const [mode, ...args] = process.argv.slice(2);
// 見本は小さく・少ないコマで描く。GitHub Actions では約 1 時間で push の権限が切れるため
const FPS = Number(process.env.FPS ?? 24), SCALE = mode === 'test' ? Number(process.env.SCALE ?? 2 / 3) : 1, WORKERS = Number(process.env.WORKERS ?? 2);

const launch = () => chromium.launch({ executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const b = await launch();
async function open(viewport, scale = 1, from = b) {
  const p = await from.newPage({ viewport, deviceScaleFactor: scale });
  let err; p.on('pageerror', (e) => { err ??= e; }); p.on('console', (m) => { if (m.type() === 'error') console.error(m.text()); });
  // ES モジュールは file:// から読めないので、手元のファイルを http の形で返す（サーバーは立てない。外への通信もしない）
  await p.route('**/*', (r) => {
    const u = new URL(r.request().url()).pathname;
    const f = u.startsWith('/three/') ? path.join(TOOLS, u) : u.startsWith('/fonts/') ? path.join(here, '..', u) : path.join(here, u);
    if (u === '/blank.html') return r.fulfill({ body: '<!doctype html>', contentType: 'text/html' });
    if (!fs.existsSync(f)) return r.fulfill({ status: 404 });
    return r.fulfill({ body: fs.readFileSync(f), contentType: { '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript', '.ttf': 'font/ttf' }[path.extname(f)] ?? 'application/octet-stream' });
  });
  p.check = () => { if (err) throw err; };
  return p;
}
// ゲーム画面は、実際のゲームの録画（record-timing.mjs で撮った 0.00 秒の回）から取り出す
const rec = path.join(here, '../materials/60sec-day/game-000.mp4'), REC = { from: 3.6, fps: 12, frames: 31 };
const url = (buf, type = 'png') => `data:image/${type};base64,${buf.toString('base64')}`;
const recDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rec-'));
execFileSync(FFMPEG, ['-loglevel', 'error', '-ss', String(REC.from), '-i', rec, '-vf', `fps=${REC.fps}`, '-frames:v', String(REC.frames), path.join(recDir, '%03d.png')]);
const images = { play: fs.readdirSync(recDir).sort().map((f) => url(fs.readFileSync(path.join(recDir, f)))), practice: url(fs.readFileSync(path.join(here, 'practice.png'))), from: REC.from, fps: REC.fps };
async function stage(from = b) {
  const p = await open({ width: 1080, height: 1920 }, SCALE, from);
  await p.goto('http://scene.local/scene.html');
  await p.waitForFunction(() => window.ready, null, { timeout: 60000 }).catch((e) => { p.check(); throw e; });
  await p.evaluate((s) => window.setImages(s), images);
  p.draw = async (t, sns, cap, test = false) => { await p.evaluate(([t, sns, cap, test]) => { window.draw(t, sns); window.caption(cap, test); }, [t, sns, cap, test]); p.check(); };
  return p;
}
const html = (s) => s.replace(/\*(.+?)\*/g, '<u>$1</u>');
const capAt = (t) => html(SHOTS.findLast((s) => s.at <= t)?.text ?? '');

if (mode === 'still') {
  const p = await stage();
  await p.draw(sceneTime(Number(args[0])), args[2] ?? 'youtube', capAt(Number(args[0])));
  await p.screenshot({ path: path.resolve(args[1]) });
} else if (mode === 'board') {
  const cells = [], p = await stage();
  for (const [i, s] of SHOTS.entries()) for (const sns of s.cta ? ['youtube', 'instagram'] : ['youtube']) {
    await p.draw(s.still, sns, html(s.cta ? CTA[sns] : s.text));
    cells.push({ title: `${i + 1}. ${s.at.toFixed(1)}秒　芯 ${s.core}${s.cta ? (sns === 'youtube' ? '・YouTube' : '・Instagram') : ''}`, img: `data:image/jpeg;base64,${(await p.screenshot({ type: 'jpeg', quality: 90 })).toString('base64')}` });
  }
  const q = await open({ width: 1500, height: 2000 });
  await q.goto('http://scene.local/blank.html');
  await q.setContent(`<style>@font-face{font-family:Dela;src:url(/fonts/DelaGothicOne-Regular.ttf)}body{margin:0;background:#fff;font-family:Dela;color:#1c1a17}#s{display:grid;grid-template-columns:repeat(5,280px);gap:18px;padding:20px;width:max-content}h3{margin:0 0 6px;font-size:16px;font-weight:400}img{width:280px;border-radius:10px;outline:2px solid #1c1a17;display:block}</style><div id="s">${cells.map((c) => `<div><h3>${c.title}</h3><img src="${c.img}"></div>`).join('')}</div>`);
  await q.evaluate(() => document.fonts.load('16px Dela', 'あ'));
  await q.locator('#s').screenshot({ path: path.resolve(args[0]) });
} else if (mode === 'test') {
  // 先に全コマを jpg にし、あとで 1 本にする。ブラウザを分けて並べて描く（t だけで絵が決まるので、順番は問わない）
  const out = path.resolve(args[0]), t0 = Date.now(), dir = process.env.FRAMES ?? fs.mkdtempSync(path.join(os.tmpdir(), 'frames-'));
  const frames = Math.round((TEST.to - TEST.from) * FPS);
  let next = 0;
  await Promise.all(Array.from({ length: WORKERS }, async () => {
    const w = await launch(), p = await stage(w);
    for (let i = next++; i < frames; i = next++) {
      const t = TEST.from + i / FPS, file = path.join(dir, `${String(i).padStart(5, '0')}.jpg`);
      if (fs.existsSync(file)) continue;
      await p.draw(sceneTime(t), 'youtube', capAt(t), true);
      await p.screenshot({ path: file, type: 'jpeg', quality: 95 });
      if (i % 100 === 0) console.log(`${i}/${frames} コマ・${((Date.now() - t0) / 1000).toFixed(0)} 秒`);
    }
    await w.close();
  }));
  execFileSync(FFMPEG, ['-loglevel', 'error', '-y', '-framerate', String(FPS), '-i', path.join(dir, '%05d.jpg'), '-an', '-vf', 'scale=in_range=pc:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-movflags', '+faststart', '-map_metadata', '-1', out]);
  console.log(`${frames} コマ・${((Date.now() - t0) / 1000).toFixed(0)} 秒（1 コマ ${((Date.now() - t0) / 1000 / frames).toFixed(2)} 秒）`);
} else if (mode === 'parts') {
  const out = path.resolve(args[0]), t0 = Date.now(), dir = process.env.FRAMES ?? fs.mkdtempSync(path.join(os.tmpdir(), 'frames-'));
  const jobs = PARTS.flatMap((q) => { fs.mkdirSync(path.join(dir, q.name), { recursive: true }); return Array.from({ length: Math.round((q.to - q.from) * FPS) }, (_, i) => ({ t: q.from + i / FPS, sns: q.sns, file: path.join(dir, q.name, `${String(i).padStart(5, '0')}.jpg`) })); }).filter((j) => !fs.existsSync(j.file));
  let next = 0;
  await Promise.all(Array.from({ length: WORKERS }, async () => {
    const w = await launch(), p = await stage(w);
    for (let i = next++; i < jobs.length; i = next++) {
      await p.draw(sceneTime(jobs[i].t), jobs[i].sns, '');
      // 途中で止まっても欠けたコマが残らないよう、書き終えてから名前を付ける
      await p.screenshot({ path: `${jobs[i].file}.part`, type: 'jpeg', quality: 95 }); fs.renameSync(`${jobs[i].file}.part`, jobs[i].file);
      if (i % 100 === 0) console.log(`${i}/${jobs.length} コマ・${((Date.now() - t0) / 1000).toFixed(0)} 秒`);
    }
    await w.close();
  }));
  for (const q of PARTS) execFileSync(FFMPEG, ['-loglevel', 'error', '-y', '-framerate', String(FPS), '-i', path.join(dir, q.name, '%05d.jpg'), '-an', '-vf', 'scale=in_range=pc:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-movflags', '+faststart', '-map_metadata', '-1', path.join(out, `${q.name}.mp4`)]);
  console.log(`できた: ${jobs.length} コマ・${((Date.now() - t0) / 1000).toFixed(0)} 秒`);
} else throw new Error('still / board / test / parts のどれかを指定する');
await b.close();
