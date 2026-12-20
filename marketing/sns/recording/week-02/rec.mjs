// 4 タブを動画で録る。各タブの録画開始時刻と、出来事の時刻を JSON に残す（ffmpeg でそろえるため）
import { chromium, ORIGIN, q, NAMES } from './lib.mjs';
import fs from 'node:fs';
const kind = process.argv[2];
const V = `/tmp/claude-0/s/615407569580/scratchpad/w2/vid/${kind}/`;
fs.rmSync(V, { recursive: true, force: true }); fs.mkdirSync(V, { recursive: true });
const LOCAL = 'http://localhost:4796';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 2, locale: 'ja-JP', recordVideo: { dir: V, size: { width: 390, height: 760 } } });
await ctx.route(ORIGIN + '/**', async (r) => r.fulfill({ response: await r.fetch({ url: r.request().url().replace(ORIGIN, LOCAL) }) }));
await ctx.addInitScript(() => { try { localStorage.setItem('sukima:metrics:off', '1'); } catch {} });
const extra = kind === 'balloon' ? 'seed=7&micro=balloon' : 'seed=11&topic=' + encodeURIComponent('年末年始は');
const log = { pages: [], ev: {} };
const T = () => Date.now();
const mark = (k) => { log.ev[k] = T(); };
const pages = [];
for (const nm of NAMES) { const p = await ctx.newPage(); log.pages.push({ start: T() }); pages.push(p); }
const host = pages[0];
await host.goto(ORIGIN + '/' + q(NAMES[0], extra) + '#/');
await host.locator('input').first().fill(NAMES[0]);
await host.getByRole('button', { name: '部屋を作る' }).click();
await host.waitForURL(/#\/r\//); await host.waitForTimeout(1200);
const code = host.url().split('#/r/')[1];
for (let i = 1; i < 4; i++) {
  const p = pages[i];
  await p.goto(ORIGIN + '/' + q(NAMES[i], extra) + '#/r/' + code); await p.waitForTimeout(700);
  const bt = p.locator('form button[type=submit]'); if (await bt.count()) await bt.click();
}
await host.waitForTimeout(2000);
const top = () => Promise.all(pages.map((p) => p.evaluate(() => window.scrollTo(0, 0))));
if (kind === 'balloon') {
  await host.getByRole('button', { name: /ミニゲームラッシュ/ }).first().click(); await host.waitForTimeout(400);
  await host.getByRole('button', { name: /スタート/ }).click();
  for (let i = 0; i < 200; i++) { if (await pages[1].locator('.micro-intro .micro-title').count()) break; await host.waitForTimeout(20); }
  await top(); mark('intro');
  for (let i = 0; i < 400; i++) { if (await pages[1].locator('.micro-play').count()) break; await host.waitForTimeout(10); }
  await top(); mark('play');
  const plan = [{ n: 40, gap: 80, wait: 300 }, { n: 11, gap: 200, stop: true, wait: 400 }, { n: 40, gap: 110, wait: 900 }, { n: 6, gap: 450, wait: 500 }];
  await Promise.all(pages.map(async (p, i) => {
    await p.waitForTimeout(plan[i].wait);
    for (let k = 0; k < plan[i].n; k++) {
      const bl = p.locator('button.balloon');
      if (!(await bl.count()) || (await bl.textContent()) === '💥') { mark('pop' + i); break; }
      await bl.dispatchEvent('pointerdown'); await p.waitForTimeout(plan[i].gap);
    }
    if (plan[i].stop) { await p.getByRole('button', { name: 'ここでストップ' }).dispatchEvent('pointerdown'); mark('stop' + i); }
  }));
  await host.waitForTimeout(7000); await top(); mark('end');
  await host.waitForTimeout(3000);
} else {
  await host.getByRole('button', { name: /多数派ゲーム/ }).first().click(); await host.waitForTimeout(400);
  await host.getByRole('button', { name: /スタート/ }).click();
  await host.waitForTimeout(600); await top(); mark('q');
  await host.waitForTimeout(3500);
  const seq = [[2, '帰らない', 1300], [3, '帰らない', 1000], [3, '実家に帰る', 1500], [2, '実家に帰る', 900], [2, '帰らない', 1200], [0, '実家に帰る', 1300], [1, '帰らない', 0]];
  // 最後の 1 人が答えた時点で結果が出る：ユウキ・ハルカ＝帰る、ミサキ・ケンジ＝帰らない
  const order = seq.slice(0, -1);
  for (const [i, c, w] of order) { await pages[i].getByRole('button', { name: c }).click(); await pages[i].waitForTimeout(w); }
  // 最後にミサキが答えて全員がそろう
  mark('lastpick'); await pages[1].getByRole('button', { name: '帰らない' }).click();
  await host.waitForTimeout(400); await top(); mark('reveal');
  await host.waitForTimeout(16000);
}
log.end = T();
await ctx.close();
log.videos = await Promise.all(pages.map((p) => p.video().path()));
fs.writeFileSync(V + 'log.json', JSON.stringify(log, null, 1));
await b.close();
console.log(JSON.stringify(log.ev), log.videos);
