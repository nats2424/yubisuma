// X-2-3（D-83 で差し替えたお題「お年玉をあげる側になって思うのは？」）の画像。
// topic は問題文と完全一致させる（一部だけでは選ばれない）
import { chromium, newCtx, makeRoom } from './lib.mjs';
const O = process.env.OUT ?? '/tmp/claude-0/s/615407569580/scratchpad/w2/out/';
const b = await chromium.launch();
const ctx = await newCtx(b);
const { host, pages } = await makeRoom(ctx, 'seed=11&topic=' + encodeURIComponent('お年玉をあげる側になって思うのは？'));
await host.getByRole('button', { name: /多数派ゲーム/ }).first().click();
await host.waitForTimeout(500);
await host.getByRole('button', { name: /スタート/ }).click();
await host.waitForTimeout(2500);
await pages[1].evaluate(() => document.fonts.ready);
await pages[1].screenshot({ path: O + 'x-2-3-majority-otoshidama.png' });
await b.close();
