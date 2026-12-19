// 「ふくらませろ！」を 1 台ぶんだけ高解像度（720×1280）で録画する。おばあちゃん動画の「スマホの中身」用。
// 使い方: node record-solo.mjs <出力フォルダ> [seed] [名前]  （dev サーバーが http://localhost:5173 で動いていること）
// 出力: cfr0.mp4（25fps）と events.json。events.json の popAt が「風船が割れた瞬間」（録画の秒）。
// 合成側（compose-phone.mjs）がこの popAt と人物の反応の時刻を合わせる。
import { chromium } from '/tmp/tools/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
import { startCast, finishCast } from './screencast.mjs';
const out = process.argv[2] ?? '/tmp/solo';
const seed = process.argv[3] ?? '7';
const name = process.argv[4] ?? 'おばあちゃん';
fs.mkdirSync(out, { recursive: true });
const BASE = process.env.BASE ?? 'http://localhost:5173/';
const b = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium', args: ['--no-sandbox'] });
const ctx = await b.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2 });
const q = (n) => `?rec=1&seed=${seed}&micro=balloon&name=${encodeURIComponent(n)}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const host = await ctx.newPage();
await host.goto(BASE + q(name) + '#/');
const cast = await startCast(host, out, 0);
await host.getByRole('button', { name: '部屋を作る' }).click();
await host.waitForURL(/#\/r\//);
const code = host.url().split('/r/')[1];
// スタートには 2 人以上いる想定。録画しない相手役を 1 人入れる（画面には出ない）
const mate = await ctx.newPage();
await mate.goto(BASE + q('ミサキ') + '#/r/' + code);
await mate.waitForTimeout(600);
const joinBtn = mate.locator('button[type=submit]');
if (await joinBtn.count()) await joinBtn.first().click().catch(() => {});
await host.waitForTimeout(1500);
await host.getByRole('button', { name: /スタート/ }).click();
const startAt = Date.now();
await host.locator('button.balloon').waitFor({ timeout: 15000 });
const playAt = Date.now();
// 割れる瞬間（💥 が出る）を 10ms 刻みで見張る
const popWatch = host.waitForFunction(() => document.querySelector('button.balloon')?.textContent?.includes('💥'), null, { polling: 10, timeout: 20000 }).then(() => Date.now()).catch(() => null);
// ゆっくり、ふくらませる（見ていて分かるテンポ。慎重に 1 回ずつ→最後は勢いで）
const gaps = [...Array(6).fill(380), ...Array(8).fill(220), ...Array(60).fill(110)];
for (const g of gaps) {
  if (await host.evaluate(() => !!document.querySelector('button.balloon')?.textContent?.includes('💥'))) break;
  await host.locator('button.balloon').dispatchEvent('pointerdown').catch(() => {});
  await sleep(g);
}
const popMs = await popWatch;
await sleep(3000);
const ev = { born: cast.startedAt, startAt: startAt - cast.startedAt, playAt: playAt - cast.startedAt, popAt: popMs ? (popMs - cast.startedAt) / 1000 : null };
await host.screenshot({ path: `${out}/end0.png` });
const p = await finishCast(cast);
fs.writeFileSync(`${out}/events.json`, JSON.stringify(ev, null, 1));
await ctx.close(); await b.close();
console.log(JSON.stringify(ev), p);
