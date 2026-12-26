// 多数派ゲーム「大掃除、始めるのは？」を 4 人分、実際のゲームで録画する（12/29 の A 案・B 案の素材。Issue #59）。
// 使い方: node record-majority.mjs [出力フォルダ] [together|oneby …]
//   dev サーバーが http://localhost:5173 で動いていること（BASE で変更可）。道具の場所は record-s21.mjs と同じ
//   together  4 人がほぼ同時に選ぶ（A 案）／ oneby  1 人ずつ選び「回答 1/4 → 3/4」と増えて、最後の 1 人で結果が開く（B 案）
// 出力: <回>-<0〜3>.mp4（ユウ・ミキ・ケン・ハルの画面）と、選んだ秒・結果が出た秒を書いた game.json（秒は各 mp4 の頭から）
//
// 画面は書き換えない。人数・「多数派に+1pt」・スコアは、ゲーム自身が出したものをそのまま撮る。
// 誰がどちらを選ぶかは台本で決めた自動操作なので、「本当に 4 人に聞いた結果」としては使わない（概要欄に再現と書く）。
import { chromium } from '/tmp/tools/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startCast, finishCast } from './screencast.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(process.argv[2] ?? path.join(here, 'materials/majority-osoji'));
const takes = process.argv.length > 3 ? process.argv.slice(3) : ['together', 'oneby'];
const BASE = process.env.BASE ?? 'http://localhost:5173/';
const TOPIC = '大掃除、始めるのは？'; // src/games/majority/questions.ts の問題文と完全一致
const PLAN = '計画を立ててから', SPOT = '気になった所から';
const NAMES = ['ユウ', 'ミキ', 'ケン', 'ハル']; // 2 文字なら、結果の名前が 1 行に収まる
const CHOICE = [SPOT, PLAN, SPOT, SPOT];
// 選ぶ時刻（ms、録画を始めてから）。結果は全員がそろった瞬間に出るので、oneby の最後（ハル）が開く合図になる
const TAP = { together: [2150, 2000, 2300, 2450], oneby: [2800, 2000, 3600, 4700] };

fs.mkdirSync(out, { recursive: true });
const jsonFile = path.join(out, 'game.json');
const result = fs.existsSync(jsonFile) ? JSON.parse(fs.readFileSync(jsonFile, 'utf8')) : {};
const b = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium', args: ['--no-sandbox'] });
for (const take of takes) {
  if (!TAP[take]) throw new Error(`回の名前は ${Object.keys(TAP).join(' / ')}`);
  const tmp = fs.mkdtempSync('/tmp/majority-rec-');
  const ctx = await b.newContext({ viewport: { width: 360, height: 860 }, deviceScaleFactor: 3, locale: 'ja-JP' });
  const url = (n) => `${BASE}?rec=1&seed=7&topic=${encodeURIComponent(TOPIC)}&name=${encodeURIComponent(n)}`;
  const host = await ctx.newPage();
  await host.goto(`${url(NAMES[0])}#/`);
  await host.getByRole('button', { name: '部屋を作る' }).click();
  await host.waitForURL(/#\/r\//);
  const code = host.url().split('/r/')[1];
  const pages = [host];
  for (const n of NAMES.slice(1)) { const p = await ctx.newPage(); await p.goto(`${url(n)}#/r/${code}`); pages.push(p); await p.waitForTimeout(700); }
  await host.locator('button.game-option', { hasText: '多数派' }).click();
  await host.waitForTimeout(600);
  await host.getByRole('button', { name: /スタート/ }).click();
  await Promise.all(pages.map((p) => p.locator('.ab-option').first().waitFor({ timeout: 15000 })));
  await Promise.all(pages.map((p) => p.evaluate(() => window.scrollTo(0, 0))));
  const casts = [];
  for (const [i, p] of pages.entries()) casts.push(await startCast(p, tmp, i));
  const t0 = casts[0].startedAt, tapAt = [];
  await Promise.all(pages.map(async (p, i) => {
    await p.waitForTimeout(Math.max(0, t0 + TAP[take][i] - Date.now()));
    await p.locator('.ab-option', { hasText: CHOICE[i] }).click();
    tapAt[i] = Date.now();
  }));
  await Promise.all(pages.map((p) => p.locator('.ab-option.majority').first().waitFor({ timeout: 15000 })));
  const revealAt = Date.now();
  await host.waitForTimeout(5000);
  const shown = await host.locator('.ab-option').allInnerTexts();
  const pill = await host.locator('.pill').allInnerTexts();
  const score = await host.locator('.tally li').allInnerTexts();
  result[take] = { shown, pill, score, players: [] };
  for (const [i, c] of casts.entries()) {
    const fps = c.frames.length / ((Date.now() - c.startedAt) / 1000);
    fs.copyFileSync(await finishCast(c), path.join(out, `${take}-${i}.mp4`));
    const sec = (ms) => Number(((ms - c.startedAt) / 1000).toFixed(2));
    result[take].players.push({ name: NAMES[i], choice: CHOICE[i], tapAt: sec(tapAt[i]), revealAt: sec(revealAt), fps: Number(fps.toFixed(1)) });
  }
  await ctx.close();
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(take, JSON.stringify(result[take]));
}
await b.close();
fs.writeFileSync(jsonFile, `${JSON.stringify(result, null, 2)}\n`);
