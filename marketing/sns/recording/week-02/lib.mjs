import { createRequire } from 'node:module';
export const { chromium } = createRequire(import.meta.url)('/opt/node22/lib/node_modules/playwright');
export const ORIGIN = 'https://sukima-ee3.pages.dev';
const LOCAL = 'http://localhost:4796';
export const NAMES = ['ユウキ', 'ミサキ', 'ケンジ', 'ハルカ'];
// 本番の origin で開き、中身はローカルのビルド（デモモード）を返す。QR・招待 URL が本番の形になるように
export async function newCtx(browser, opts = {}) {
  const ctx = await browser.newContext({ viewport: opts.viewport ?? { width: 390, height: 844 }, deviceScaleFactor: opts.dsf ?? 2, locale: 'ja-JP', ...(opts.video ? { recordVideo: opts.video } : {}) });
  await ctx.route(ORIGIN + '/**', async (route) => {
    const u = route.request().url().replace(ORIGIN, LOCAL);
    const r = await route.fetch({ url: u });
    await route.fulfill({ response: r });
  });
  await ctx.addInitScript(() => { try { localStorage.setItem('sukima:metrics:off', '1'); } catch {} });
  return ctx;
}
export const q = (name, extra) => `?rec=1&${extra}&name=${encodeURIComponent(name)}`;
export async function makeRoom(ctx, extra, n = 4) {
  const host = await ctx.newPage();
  await host.goto(ORIGIN + '/' + q(NAMES[0], extra) + '#/');
  await host.locator('input').first().fill(NAMES[0]);
  await host.getByRole('button', { name: '部屋を作る' }).click();
  await host.waitForURL(/#\/r\//);
  await host.waitForTimeout(1200);
  const code = host.url().split('#/r/')[1];
  const pages = [host];
  for (const nm of NAMES.slice(1, n)) {
    const p = await ctx.newPage();
    await p.goto(ORIGIN + '/' + q(nm, extra) + '#/r/' + code);
    await p.waitForTimeout(700);
    const b = p.locator('form button[type=submit]');
    if (await b.count()) await b.click();
    pages.push(p);
  }
  await host.waitForTimeout(2000);
  return { host, pages, code };
}
