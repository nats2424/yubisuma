// S-2-2 台本 v2（Issue #40）用の録画：多数派ゲーム「お年玉」で、4 人目が答えて 3 対 1 の結果が出る瞬間。
// 使い方: node record.mjs <出力フォルダ> [seed]
//   → <出力フォルダ>/cfr0.mp4（1 台分・1080×1920・30fps）と events.json（revealSec＝録画の中で結果が出る秒）
// 動画に出すのは 1 台の画面だけなので、撮るのもホストの 1 タブだけ（その分、3 倍の細かさで撮れる）。
// 名前を「例1」〜「例4」にするのは、人の名前だと実在の 4 人の回答（実話）に見えてしまうため。
import { chromium } from '/tmp/tools/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
import { startCast, finishCast } from '../screencast.mjs';
const out = process.argv[2] ?? '/tmp/s22v2';
const seed = process.argv[3] ?? '7';
fs.mkdirSync(out, { recursive: true });
const BASE = process.env.BASE ?? 'http://localhost:5173/';
const TOPIC = 'お年玉をあげる側になって思うのは？'; // 問題文と完全一致（全角の「？」まで）
const A = '大人になった', B = '財布が痛い';
const names = ['例1', '例2', '例3', '例4'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
const ctx = await b.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3, colorScheme: 'light' });
const url = (n) => `${BASE}?rec=1&seed=${seed}&topic=${encodeURIComponent(TOPIC)}&name=${encodeURIComponent(n)}`;
const pages = [];
for (const [i, n] of names.entries()) {
  const p = await ctx.newPage();
  pages.push(p);
  if (i === 0) {
    await p.goto(url(n) + '#/');
    await p.getByRole('button', { name: '部屋を作る' }).click();
    await p.waitForURL(/#\/r\//);
  } else {
    await p.goto(url(n) + '#/r/' + pages[0].url().split('/r/')[1]);
    await sleep(600);
  }
}
const [host] = pages;
await sleep(1000);
await host.locator('button.game-option', { hasText: '多数派' }).click();
await host.getByRole('button', { name: /スタート/ }).click();
await Promise.all(pages.map((p) => p.locator('.ab-option').first().waitFor({ timeout: 15000 })));
await host.evaluate(() => window.scrollTo(0, 0));
const pick = (p, label) => p.locator('.ab-option', { hasText: label }).click();
// 3 人まで先に答えておき、録画を始めてから最後の 1 人が答える（全員そろった瞬間に、ゲームが結果を出す）
await pick(pages[0], A);
await pick(pages[1], A);
await pick(pages[2], B);
await host.getByText('回答 3/4').waitFor({ timeout: 5000 });
await host.mouse.move(0, 0);
const cast = await startCast(host, out, 0);
await sleep(2500);
await pick(pages[3], A);
await host.locator('.ab-option.majority').waitFor({ timeout: 5000 });
const revealSec = (Date.now() - cast.startedAt) / 1000;
await sleep(4500);
await finishCast(cast, 30);
// 台本どおり 3 対 1 で「大人になった」が多数派か、ゲームの表示から確かめる
const counts = await host.locator('.ab-option').allInnerTexts();
if (!/大人になった\s*3人/.test(counts[0]) || !/財布が痛い\s*1人/.test(counts[1])) throw new Error(`3 対 1 になっていない: ${counts}`);
fs.writeFileSync(`${out}/events.json`, JSON.stringify({ revealSec, frames: cast.frames.length }, null, 1));
await b.close();
console.log(JSON.stringify({ revealSec, frames: cast.frames.length, counts }));
