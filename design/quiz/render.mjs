// 問題の画像を撮る。使い方：NODE_PATH=$(npm root -g) node design/quiz/render.mjs [v2]
// 何も付けなければ第 3 版、v2 を付けると第 2 版を撮る
// Playwright と Chromium が入っている前提（playwright install はしない）。CHROME_PATH で実行ファイルを指定できる
// 問題は全部、答えの画像は図で示さないと納得しにくいもの（figAnswer がある問題）だけ撮る
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import './questions.js';
import './questions-v3.js';

// ESM の import は NODE_PATH を見ないので、グローバルの playwright を require で読む
const { chromium } = createRequire(import.meta.url)('playwright');

const v2 = process.argv[2] === 'v2';
const questions = v2 ? QUIZ : QUIZ_V3;
const dir = path.dirname(fileURLToPath(import.meta.url));
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2 });
for (const [query, suffix, list] of [
  ['?', '', questions],
  ['?answer&', '-answer', questions.filter((x) => x.figAnswer)],
]) {
  await page.goto('file://' + path.join(dir, 'quiz.html') + query + (v2 ? 'set=v2' : ''), { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  // 代替フォントで撮ると似た字の見え方が変わるので、読めていなければ止める
  if (!(await page.evaluate(() => document.fonts.check("700 20px 'Noto Sans JP'", 'あ')))) throw new Error('フォントが読めていません');
  // 横にはみ出した問題がないか、撮る前に確かめる
  const over = await page.evaluate(() => [...document.querySelectorAll('.card, .fig, .opt')].filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.closest('.card').id));
  if (over.length) throw new Error('はみ出し：' + over.join(', '));
  for (const { id } of list) await page.locator(`[id="${id}"]`).screenshot({ path: path.join(dir, 'screenshots', `${id}${suffix}.png`) });
}
await browser.close();
