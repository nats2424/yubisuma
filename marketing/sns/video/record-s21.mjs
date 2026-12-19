// S-2-1「ふくらませろ！」の自動録画（デモモードを 4 タブで操作）。
// 使い方: node record-s21.mjs <出力フォルダ> [seed]  （dev サーバーが http://localhost:5173 で動いていること）
// 各タブの動画（webm）と、各タブの「スタート」からの時刻（events.json）を出力する。合成は compose-s21.sh
import { chromium } from '/tmp/tools/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
import { startCapture } from './screencast.mjs';
const out = process.argv[2] ?? '/tmp/s21';
const seed = process.argv[3] ?? '7';
fs.mkdirSync(out, { recursive: true });
const BASE = process.env.BASE ?? 'http://localhost:5173/';
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
const ctx = await b.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2 });
const names = ['ユウキ', 'ミサキ', 'ケンジ', 'ハルカ'];
const q = (n) => `?rec=1&seed=${seed}&micro=balloon&name=${encodeURIComponent(n)}`;
const t0 = Date.now();
const pages = [];
const born = [];
const caps = [];
const host = await ctx.newPage(); caps.push(await startCapture(ctx, host, out, 0)); born.push(caps[0].t0);
pages.push(host);
await host.goto(BASE + q(names[0]) + '#/');
await host.getByRole('button', { name: '部屋を作る' }).click();
await host.waitForURL(/#\/r\//);
const code = host.url().split('/r/')[1];
for (let i = 1; i < 4; i++) {
  const p = await ctx.newPage(); caps.push(await startCapture(ctx, p, out, i)); born.push(caps[i].t0);
  pages.push(p);
  await p.goto(BASE + q(names[i]) + '#/r/' + code);
  await p.waitForTimeout(600);
  // 名前が入っていれば参加ボタンがある（入っていなければ入力）
  const joinBtn = p.locator('button[type=submit]');
  if (await joinBtn.count()) { await joinBtn.first().click().catch(() => {}); }
}
await host.waitForTimeout(1500);
for (const [i, p] of pages.entries()) await p.screenshot({ path: `${out}/lobby${i}.png` });
await host.getByRole('button', { name: /スタート/ }).click();
const startAt = Date.now();
// プレイ画面（風船）が出るまで待つ
await Promise.all(pages.map((p) => p.locator('button.balloon').waitFor({ timeout: 15000 })));
const playAt = Date.now();
const ev = { born: born.map((x) => x - t0), startAt: startAt - t0, playAt: playAt - t0, taps: {} };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pump = async (p, n, gap) => { for (let k = 0; k < n; k++) { await p.locator('button.balloon').dispatchEvent('pointerdown').catch(() => {}); await sleep(gap); } };
await Promise.all([
  (async () => { await sleep(600); await pump(pages[0], 32, 130); })(),                 // ユウキ：連打して割る
  (async () => { await sleep(1200); await pump(pages[1], 11, 220); await pages[1].getByRole('button', { name: 'ここでストップ' }).dispatchEvent('pointerdown'); })(), // ミサキ：止めてクリア
  (async () => { await sleep(1800); await pump(pages[2], 32, 120); })(),                // ケンジ：割る
  (async () => { await sleep(900); await pump(pages[3], 4, 700); })(),                  // ハルカ：慎重すぎて時間切れ
]);
await sleep(8000);
for (const [i, p] of pages.entries()) await p.screenshot({ path: `${out}/end${i}.png` });
ev.endAt = Date.now() - t0;
fs.writeFileSync(`${out}/events.json`, JSON.stringify(ev, null, 1));
const paths = await Promise.all(caps.map((c) => c.finish()));
await ctx.close();
fs.writeFileSync(`${out}/videos.json`, JSON.stringify(paths));
await b.close();
console.log(JSON.stringify(ev), paths);
