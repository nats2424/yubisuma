// S-2-2「多数派ゲーム：お年玉をあげる側になって思うのは？」の自動録画。3 対 1（ユウキ・ミサキ・ハルカ＝大人になった、ケンジ＝財布が痛い）
// 使い方: node record-s22.mjs <出力フォルダ> [seed]
import { chromium } from '/tmp/tools/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
import { startCapture } from './screencast.mjs';
const out = process.argv[2] ?? '/tmp/s22';
const seed = process.argv[3] ?? '7';
fs.mkdirSync(out, { recursive: true });
const BASE = process.env.BASE ?? 'http://localhost:5173/';
const TOPIC = 'お年玉をあげる側になって思うのは？'; // 問題文と完全一致（全角の「？」まで）
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
const ctx = await b.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2 });
const names = ['ユウキ', 'ミサキ', 'ケンジ', 'ハルカ'];
const q = (n) => `?rec=1&seed=${seed}&topic=${encodeURIComponent(TOPIC)}&name=${encodeURIComponent(n)}`;
const t0 = Date.now(); const pages = []; const born = []; const caps = [];
const host = await ctx.newPage(); caps.push(await startCapture(ctx, host, out, 0)); born.push(caps[0].t0 - t0); pages.push(host);
await host.goto(BASE + q(names[0]) + '#/');
await host.getByRole('button', { name: '部屋を作る' }).click();
await host.waitForURL(/#\/r\//);
const code = host.url().split('/r/')[1];
for (let i = 1; i < 4; i++) { const p = await ctx.newPage(); caps.push(await startCapture(ctx, p, out, i)); born.push(caps[i].t0 - t0); pages.push(p); await p.goto(BASE + q(names[i]) + '#/r/' + code); await p.waitForTimeout(600); }
await host.waitForTimeout(1200);
await host.locator('button.game-option', { hasText: '多数派' }).click();
await host.waitForTimeout(500);
await host.getByRole('button', { name: /スタート/ }).click();
await Promise.all(pages.map((p) => p.locator('.ab-option').first().waitFor({ timeout: 15000 })));
// ホストのロビーのスクロール位置が残ると、最初の絵が途中から始まるので先頭に戻す
await Promise.all(pages.map((p) => p.evaluate(() => window.scrollTo(0, 0))));
await sleep(300);
const startAt = Date.now() - t0;
const A = '大人になった', B = '財布が痛い';
const pick = (p, label) => p.locator('.ab-option', { hasText: label }).click();
// 迷って行ったり来たりしてから決める（最後の選択が回答）。全員そろうと結果が出る
// 全員の回答がそろった瞬間に結果が出て、ボタンは押せなくなる。迷う動きは先に済ませ、最後の 1 人は 1 回だけ選ぶ
await Promise.all([
  (async () => { await sleep(3000); await pick(pages[0], B); await sleep(1800); await pick(pages[0], A); })(),
  (async () => { await sleep(4800); await pick(pages[1], A); })(),
  (async () => { await sleep(3500); await pick(pages[2], A); await sleep(2800); await pick(pages[2], B); })(),
  (async () => { await sleep(7500); await pick(pages[3], A); })(),
]);
await Promise.all(pages.map((p) => p.locator('.ab-option.majority').first().waitFor({ timeout: 15000 }))).catch(async (e) => { for (const [i, p] of pages.entries()) await p.screenshot({ path: `${out}/fail${i}.png` }); throw e; });
const revealAt = Date.now() - t0;
await sleep(14000);
for (const [i, p] of pages.entries()) await p.screenshot({ path: `${out}/end${i}.png` });
fs.writeFileSync(`${out}/events.json`, JSON.stringify({ born, startAt, revealAt }, null, 1));
const paths = await Promise.all(caps.map((c) => c.finish()));
await ctx.close();
fs.writeFileSync(`${out}/videos.json`, JSON.stringify(paths));
await b.close();
console.log(JSON.stringify({ born, startAt, revealAt }));
