import { chromium, newCtx, makeRoom } from './lib.mjs';
const O = '/tmp/claude-0/s/615407569580/scratchpad/w2/out/';
const b = await chromium.launch();
const startRush = async (host) => {
  await host.getByRole('button', { name: /ミニゲームラッシュ/ }).first().click();
  await host.waitForTimeout(400);
  await host.getByRole('button', { name: /スタート/ }).click();
};
const waitPlay = async (p) => { for (let i = 0; i < 400; i++) { if (await p.locator('.micro-play').count()) return; await p.waitForTimeout(20); } };
// 3秒ぴったり：結果の瞬間（判定の印が出始める前のフレーム）を撮るため、アニメーションを止めてからタップする
{
  const ctx = await newCtx(b);
  const { host, pages } = await makeRoom(ctx, 'seed=21&micro=timing');
  for (const p of pages) await p.evaluate(() => window.scrollTo(0, 0));
  await startRush(host);
  for (let i = 0; i < 100; i++) { if (await pages[1].locator('.micro-intro .micro-title').count()) break; await host.waitForTimeout(50); }
  await pages[1].waitForTimeout(300);
  await pages[1].screenshot({ path: O + 'timing-intro.png' });
  await waitPlay(pages[0]);
  for (const p of pages) await p.evaluate(() => window.scrollTo(0, 0));
  const t0 = Date.now();
  const taps = [2780, 3060, 3420, 2510];
  await Promise.all(pages.map(async (p, i) => {
    const cdp = await ctx.newCDPSession(p);
    await cdp.send('Animation.enable');
    await p.waitForTimeout(Math.max(0, taps[i] - 400 - (Date.now() - t0)));
    await p.screenshot({ path: O + `timing-mid-${i}.png` });
    await p.waitForTimeout(Math.max(0, taps[i] - (Date.now() - t0)));
    await cdp.send('Animation.setPlaybackRate', { playbackRate: 0 });
    await p.locator('.micro-stage').dispatchEvent('pointerdown');
    await p.waitForTimeout(150);
    await p.screenshot({ path: O + `timing-res-${i}.png` });
    await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 });
  }));
  await ctx.close();
}
await b.close();
