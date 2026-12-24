// 第 4 版の画像を撮る。問題は PNG、答えは図が動く GIF。使い方：NODE_PATH=<入れた場所>/node_modules node design/quiz/render-v4.mjs [X-01 ...]
// playwright-core・gifenc・pngjs が要る（アプリでは使わないので package.json には入れない）。CHROME_PATH で Chrome を指定できる
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import './figures-v4-illusion.js';
import './figures-v4-world.js';
import './questions-v4.js';

const need = createRequire(import.meta.url);
const { chromium } = need('playwright-core');
const { GIFEncoder, quantize, applyPalette } = need('gifenc');
const { PNG } = need('pngjs');

const only = process.argv.slice(2);
const list = QUIZ_V4.filter((x) => !only.length || only.includes(x.id));
const dir = path.dirname(fileURLToPath(import.meta.url));
const out = (name) => path.join(dir, 'screenshots', name);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome' });
const context = await browser.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2 });
const page = await context.newPage();
await page.goto(`file://${path.join(dir, 'quiz.html')}?set=v4`, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
if (!(await page.evaluate(() => document.fonts.check("700 20px 'Noto Sans JP'", 'あ')))) throw new Error('フォントが読めていません');
const over = await page.evaluate(() => [...document.querySelectorAll('.card, .fig, .opt, .q')].filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.closest('.card').id));
if (over.length) throw new Error('はみ出し：' + over.join(', '));

// 問題文が勝手に折り返すと読みにくいので、決めた行数（<br> の数＋1）に収まっているかも見る
const wrapped = await page.evaluate(() => QUIZ_V4.filter((x) => { const e = document.querySelector(`[id="${x.id}"] .q`), s = getComputedStyle(e); return Math.round((e.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom)) / parseFloat(s.lineHeight)) !== x.q.split('<br>').length; }).map((x) => x.id));
if (wrapped.length) throw new Error('問題文が折り返している：' + wrapped.join(', '));

const FRAMES = 22, DELAY = 120;
for (const { id } of list) {
  const card = page.locator(`[id="${id}"]`);
  await card.screenshot({ path: out(`${id}.png`) });
  const fig = card.locator('.fig'), gif = GIFEncoder();
  for (let i = 0; i <= FRAMES; i++) {
    // 0 コマ目は問題の絵のまま少し止め、最後は答えを長めに見せてからくり返す
    await page.evaluate(([key, t]) => { document.querySelector(`[id="${key}"] .fig`).innerHTML = QUIZ_V4.find((x) => x.id === key).fig(t); }, [id, i / FRAMES]);
    const { data, width, height } = PNG.sync.read(await fig.screenshot());
    const palette = quantize(data, 64);
    gif.writeFrame(applyPalette(data, palette), width, height, { palette, delay: i === 0 ? 1000 : i === FRAMES ? 3500 : DELAY });
  }
  gif.finish();
  writeFileSync(out(`${id}-answer.gif`), gif.bytes());
}
await browser.close();
