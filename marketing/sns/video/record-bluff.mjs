// ブラフゲーム「プチプチは、もともと何として作られた？」を 4 人の部屋で、実際のゲームで録画する（12/31 の素材。Issue #95）。
// 使い方: node record-bluff.mjs [出力フォルダ]
//   dev サーバーが http://localhost:5173 で動いていること（BASE で変更可）。道具の場所は record-majority.mjs と同じ
// 出力: lobby.mp4（ユウ＝部屋を作った人の画面）・watch.mp4（あとから部屋に入って見ている人の画面）と、
//       嘘・投票・だまされた人数・各場面の秒を書いた game.json（秒は各 mp4 の頭から）
//
// 大きく見せるのは「見ている人」の画面にする。遊んでいる 4 人の画面だと、投票のときに自分の嘘へ「あなたの嘘」の札が付き、
// 動画を見る人には 1 つが嘘だと先に分かってしまうため（動画を見る人を 5 人目の回答者にする、という芯に合わせた）。
// 遊ぶのは 4 人だけなので、「4人中◯人」は 4 人の投票の結果そのもの。
// 画面は書き換えない。だれが何を書き、どれを選ぶかは台本で決めた自動操作（概要欄に再現と書く）。嘘はゲームが受け付けたものだけを使う。
import { chromium } from '/tmp/tools/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startCast, finishCast } from './screencast.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(process.argv[2] ?? path.join(here, 'materials/bluff-puchipuchi'));
const BASE = process.env.BASE ?? 'http://localhost:5173/';
const SEED = process.env.SEED ?? '7'; // 答えの並び順が決まる
const TOPIC = 'BF-24';
const NAMES = ['ユウ', 'ミキ', 'ケン', 'ハル'];
const LIES = ['卵のパック', '寝袋の中身', 'ストレス解消グッズ', 'お風呂マット'];
const VOTES = ['お風呂マット', '卵のパック', '卵のパック', '壁紙']; // 自分の嘘は選べない
const LIE_AT = [1300, 1900, 2500, 3300]; // 録画を始めてから嘘を出すまで（ms）。最後の 1 人で投票画面になる
const VOTE_AT = [4600, 5700, 6800, 8800]; // 投票画面になってから選ぶまで（ms）。最後の 1 人で答え合わせになる

fs.mkdirSync(out, { recursive: true });
const tmp = fs.mkdtempSync('/tmp/bluff-rec-');
const b = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium', args: ['--no-sandbox'] });
// 答え合わせは縦に長いので、スクロールせずに全部入る高さにする
const ctx = await b.newContext({ viewport: { width: 360, height: 1240 }, deviceScaleFactor: 3, locale: 'ja-JP' });
const url = (n) => `${BASE}?rec=1&seed=${SEED}&topic=${TOPIC}&name=${encodeURIComponent(n)}`;
const open = async (n, code) => { const p = await ctx.newPage(); await p.goto(`${url(n)}#/r/${code}`); return p; };

const host = await ctx.newPage();
await host.goto(`${url(NAMES[0])}#/`);
await host.getByRole('button', { name: '部屋を作る' }).click();
await host.waitForURL(/#\/r\//);
const code = host.url().split('/r/')[1];
const pages = [host];
const join = async (n) => { pages.push(await open(n, code)); await host.getByText(n).first().waitFor(); return Date.now(); };
// 1 人目が入ると招待の QR が畳まれて画面が動くので、そこまで済ませてから撮る。撮るのは、残りの 2 人が入って人数が増えるところ
await join(NAMES[1]);
await host.locator('button.game-option', { hasText: 'ブラフ' }).click();
await host.evaluate(() => window.scrollTo(0, 0));
await host.waitForTimeout(1200);
const lobby = await startCast(host, tmp, 'lobby');
await host.waitForTimeout(500);
const joinedAt = [await join(NAMES[2])];
await host.waitForTimeout(400);
joinedAt.push(await join(NAMES[3]));
await host.waitForTimeout(2600);
const lobbyFile = await finishCast(lobby);
await host.getByRole('button', { name: /スタート/ }).click();
await host.waitForTimeout(500);
const watch = await open('ナオ', code); // ゲームが始まってから入るので、遊ぶ 4 人には入らない
await Promise.all(pages.map((p) => p.locator('#bluff-lie').waitFor({ timeout: 15000 })));
await watch.locator('.bluff-q').waitFor();
await watch.evaluate(() => window.scrollTo(0, 0));
await watch.waitForTimeout(300);

const cast = await startCast(watch, tmp, 'watch');
const until = async (p, t) => p.waitForTimeout(Math.max(0, t - Date.now()));
await Promise.all(pages.map(async (p, i) => {
  await p.locator('#bluff-lie').fill(LIES[i]);
  await until(p, cast.startedAt + LIE_AT[i]);
  await p.getByRole('button', { name: 'この嘘でだます' }).click();
}));
await watch.locator('.bluff-option').first().waitFor();
const voteAt = Date.now();
const options = await watch.locator('.bluff-option').allInnerTexts();
await Promise.all(pages.map(async (p, i) => {
  await until(p, voteAt + VOTE_AT[i]);
  await p.locator('.bluff-option', { hasText: VOTES[i] }).click();
}));
await watch.locator('.bluff-truth').waitFor();
const revealAt = Date.now();
await watch.waitForTimeout(8000);
const shot = async (sel) => (await watch.locator(sel).allInnerTexts()).map((x) => x.replace(/\s+/g, ' ').trim());
const result = {
  question: TOPIC, seed: Number(SEED), players: NAMES.map((name, i) => ({ name, lie: LIES[i], vote: VOTES[i] })), options,
  headline: (await shot('.bluff-headline'))[0], fooling: await shot('.bluff-lies > li'), after: (await shot('.bluff-after'))[0], score: await shot('.score-chart li'),
};
await watch.screenshot({ path: '/tmp/bluff-reveal.png' });
const sec = (c, ms) => Number(((ms - c.startedAt) / 1000).toFixed(2));
const fps = cast.frames.length / ((Date.now() - cast.startedAt) / 1000);
result.sec = { voteAt: sec(cast, voteAt), revealAt: sec(cast, revealAt), lobbyJoined: joinedAt.map((x) => sec(lobby, x)), fps: Number(fps.toFixed(1)) };
fs.copyFileSync(await finishCast(cast), path.join(out, 'watch.mp4'));
fs.copyFileSync(lobbyFile, path.join(out, 'lobby.mp4'));
await b.close();
fs.rmSync(tmp, { recursive: true, force: true });
fs.writeFileSync(path.join(out, 'game.json'), `${JSON.stringify(result, null, 2)}\n`);
console.log(JSON.stringify(result, null, 1));
