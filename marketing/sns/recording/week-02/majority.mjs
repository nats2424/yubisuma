import { chromium, newCtx, makeRoom } from './lib.mjs';
const O = '/tmp/claude-0/s/615407569580/scratchpad/w2/out/';
const b = await chromium.launch();
const ctx = await newCtx(b);
const { host, pages } = await makeRoom(ctx, 'seed=11&topic=' + encodeURIComponent('年末年始は'));
await host.getByRole('button', { name: /多数派ゲーム/ }).first().click();
await host.waitForTimeout(500);
await host.getByRole('button', { name: /スタート/ }).click();
await host.waitForTimeout(2500);
await pages[1].evaluate(() => document.fonts.ready);
await pages[1].screenshot({ path: O + 'maj-q.png' });
const pick = ['実家に帰る', '帰らない', '帰らない', '実家に帰る'];
for (let i = 0; i < 4; i++) { await pages[i].getByRole('button', { name: pick[i] }).click(); await pages[i].waitForTimeout(400); }
await host.waitForTimeout(2000);
await pages[1].screenshot({ path: O + 'maj-r.png' });
await b.close();
