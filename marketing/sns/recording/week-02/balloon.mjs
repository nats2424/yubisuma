import { chromium, newCtx, makeRoom } from './lib.mjs';
const O = '/tmp/claude-0/s/615407569580/scratchpad/w2/out/bf/';
const b = await chromium.launch();
const ctx = await newCtx(b);
const { host, pages } = await makeRoom(ctx, 'seed=7&micro=balloon');
await host.getByRole('button', { name: /ミニゲームラッシュ/ }).first().click();
await host.waitForTimeout(400);
await host.getByRole('button', { name: /スタート/ }).click();
for (let i = 0; i < 400; i++) { if (await pages[0].locator('.micro-play').count()) break; await host.waitForTimeout(20); }
for (const p of pages) await p.evaluate(() => window.scrollTo(0, 0));
const plan = [{ n: 40, gap: 110 }, { n: 11, gap: 260, stop: true }, { n: 40, gap: 160 }, { n: 6, gap: 600 }];
let done = false;
const sampler = (async () => { let k = 0; while (!done && k < 14) { await Promise.all(pages.map((p, i) => p.screenshot({ path: O + `f${String(k).padStart(2, '0')}-${i}.png` }))); k++; await host.waitForTimeout(250); } })();
await Promise.all(pages.map(async (p, i) => {
  for (let k = 0; k < plan[i].n; k++) {
    const bl = p.locator('button.balloon');
    if (!(await bl.count()) || (await bl.textContent()) === '💥') break;
    await bl.dispatchEvent('pointerdown');
    await p.waitForTimeout(plan[i].gap);
  }
  if (plan[i].stop) await p.getByRole('button', { name: 'ここでストップ' }).dispatchEvent('pointerdown');
}));
await host.waitForTimeout(1500); done = true; await sampler;
await b.close();
