// 問題の画像を撮る。使い方：NODE_PATH=<playwright-core を入れた node_modules> CHROME_PATH=/usr/bin/chromium node design/quiz/render.mjs
// 答えは文で分かる問題ばかりなので、撮るのは問題の画面だけ
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import './questions-v5.js';

// ESM の import は NODE_PATH を見ないので、require で読む
const { chromium } = createRequire(import.meta.url)('playwright-core');

// 設計書 §5.2 の長さの上限。超えるとスマホで読み切れない
const length = (s) => [...s.replace(/<br>/g, '')].length;
const long = QUIZ_V5.filter((x) => length(x.q) > 60 || length(x.why) > 40 || x.options.some((o) => length(o) > 15));
if (long.length) throw new Error('長すぎる：' + long.map((x) => x.id).join(', '));

const dir = path.dirname(fileURLToPath(import.meta.url));
const shots = path.join(dir, 'screenshots');
mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  const page = await browser.newPage({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2 });
  await page.goto('file://' + path.join(dir, 'quiz.html'), { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  // 代替フォントで撮ると行の長さが変わるので、読めていなければ止める
  if (!(await page.evaluate(() => [...document.fonts].some((f) => f.status === 'loaded')))) throw new Error('フォントが読めていません');
  // 横のはみ出しと、<br> 以外の場所での折り返しがないか、撮る前に確かめる
  const broken = await page.evaluate(() => [...document.querySelectorAll('.card')].filter((c) => {
    const q = c.querySelector('.q');
    const lines = Math.round((q.clientHeight - 24) / parseFloat(getComputedStyle(q).lineHeight));
    return lines !== q.querySelectorAll('br').length + 1 || [...c.querySelectorAll('.fig, .opt')].some((e) => e.scrollWidth > e.clientWidth);
  }).map((c) => c.id));
  if (broken.length) throw new Error('はみ出し・折り返し：' + broken.join(', '));
  for (const { id } of QUIZ_V5) await page.locator(`#${id}`).screenshot({ path: path.join(shots, `${id}.png`) });
} finally {
  await browser.close();
}
