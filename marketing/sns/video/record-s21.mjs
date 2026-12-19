// S-2-1「ふくらませろ！」の自動録画（デモモードを 4 タブで操作）。
// 使い方: node record-s21.mjs <出力フォルダ> [seed]  （dev サーバーが http://localhost:5173 で動いていること）
// 各タブの動画（25fps の mp4）と、各タブの録画開始時刻・スタート時刻（events.json）を出力する。合成は compose2.mjs
import { chromium } from '/tmp/tools/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
import { startRec } from './cdp-rec.mjs';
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
const host = await ctx.newPage(); born.push(Date.now());
pages.push(host);
await host.goto(BASE + q(names[0]) + '#/');
await host.getByRole('button', { name: '部屋を作る' }).click();
await host.waitForURL(/#\/r\//);
const code = host.url().split('/r/')[1];
for (let i = 1; i < 4; i++) {
  const p = await ctx.newPage(); born.push(Date.now());
  pages.push(p);
  await p.goto(BASE + q(names[i]) + '#/r/' + code);
  await p.waitForTimeout(600);
  // 名前が入っていれば参加ボタンがある（入っていなければ入力）
  const joinBtn = p.locator('button[type=submit]');
  if (await joinBtn.count()) { await joinBtn.first().click().catch(() => {}); }
}
await host.waitForTimeout(1500);
for (const [i, p] of pages.entries()) await p.screenshot({ path: `${out}/lobby${i}.png` });
// 録画はスタートの直前から（ロビーの待ち時間を動画に入れない。撮影中のコマ数も稼げる）
const recs = await Promise.all(pages.map((p, i) => startRec(p, out, i)));
await host.getByRole('button', { name: /スタート/ }).click();
const startAt = Date.now();
// プレイ画面（風船）が出るまで待つ
await Promise.all(pages.map((p) => p.locator('button.balloon').waitFor({ timeout: 15000 })));
const playAt = Date.now();
const ev = { born: [], startAt: startAt - t0, playAt: playAt - t0, taps: {} };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pump = async (p, n, gap) => { for (let k = 0; k < n; k++) { await p.locator('button.balloon').dispatchEvent('pointerdown').catch(() => {}); await sleep(gap); } };
await Promise.all([
  (async () => { await sleep(600); await pump(pages[0], 32, 130); })(),                 // ユウキ：連打して割る
  (async () => { await sleep(1200); await pump(pages[1], 11, 220); await pages[1].getByRole('button', { name: 'ここでストップ' }).dispatchEvent('pointerdown'); })(), // ミサキ：止めてクリア
  (async () => { await sleep(1800); await pump(pages[2], 32, 120); })(),                // ケンジ：割る
  (async () => { await sleep(900); await pump(pages[3], 4, 700); })(),                  // ハルカ：慎重すぎて時間切れ
]);
await sleep(3500);
ev.endAt = Date.now() - t0;
fs.writeFileSync(`${out}/events.json`, JSON.stringify(ev, null, 1));
const res = await Promise.all(recs.map((r) => r.stop()));
ev.born = res.map((r) => r.bornMs - t0);
fs.writeFileSync(`${out}/events.json`, JSON.stringify(ev, null, 1));
const paths = res.map((r) => r.path);
await ctx.close();
fs.writeFileSync(`${out}/videos.json`, JSON.stringify(paths));
await b.close();
console.log(JSON.stringify(ev), paths);
