import { chromium, newCtx, makeRoom, ORIGIN, q, NAMES } from './lib.mjs';
const O = '/tmp/claude-0/s/615407569580/scratchpad/w2/out/';
const b = await chromium.launch();
// QR：ホスト 1 人のロビー
{
  const ctx = await newCtx(b);
  const host = await ctx.newPage();
  await host.goto(ORIGIN + '/' + q(NAMES[0], 'seed=3') + '#/');
  await host.locator('input').first().fill(NAMES[0]);
  await host.getByRole('button', { name: '部屋を作る' }).click();
  await host.waitForURL(/#\/r\//); await host.waitForTimeout(1500);
  await host.evaluate(() => document.fonts.ready);
  await host.screenshot({ path: O + 'qr-lobby.png' });
  console.log('qr url', await host.locator('input.invite-url').inputValue());
  await ctx.close();
}
// 3秒ぴったり
{
  const ctx = await newCtx(b);
  const { host, pages } = await makeRoom(ctx, 'seed=21&micro=timing');
  await host.getByRole('button', { name: /ミニゲームラッシュ/ }).first().click();
  await host.waitForTimeout(400);
  await host.getByRole('button', { name: /スタート/ }).click();
  // 指示の画面（カウントダウン中）
  for (let i = 0; i < 100; i++) { if (await pages[1].locator('.micro-intro .micro-title').count()) break; await host.waitForTimeout(50); }
  await pages[1].waitForTimeout(300);
  await pages[1].screenshot({ path: O + 'timing-intro.png' });
  for (let i = 0; i < 200; i++) { if (await pages[0].locator('.micro-play').count()) break; await host.waitForTimeout(20); }
  const t0 = Date.now();
  const taps = [2780, 3060, 3420, 2510]; // 各人のタップの時刻（ms）
  await Promise.all(pages.map(async (p, i) => {
    await p.waitForTimeout(taps[i] - (Date.now() - t0));
    await p.locator('.micro-stage').dispatchEvent('pointerdown');
    await p.waitForTimeout(250);
    await p.screenshot({ path: O + `timing-res-${i}.png` });
  }));
  await ctx.close();
}
await b.close();
