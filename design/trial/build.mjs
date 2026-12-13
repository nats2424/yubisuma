// おためし部屋（J-37）のモックを組み立てて撮る。
// 使い方：NODE_PATH=$(npm root -g) node design/trial/build.mjs
// 1) src/styles.css を trial.html の APP_CSS_START〜END の間に差し込む（モックの見た目をアプリと同じにするため。HTML は自己完結のまま）
// 2) 各画面を幅 360px（deviceScaleFactor 2）で撮り、screenshots/ に保存する。横スクロールが出ていないかも確かめる
// Playwright と Chromium が入っている前提（playwright install はしない）。CHROME_PATH で実行ファイルを指定できる
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const dir = path.dirname(fileURLToPath(import.meta.url));
const htmlPath = path.join(dir, 'trial.html');
const appCss = fs.readFileSync(path.join(dir, '../../src/styles.css'), 'utf8');
const html = fs.readFileSync(htmlPath, 'utf8');
const next = html.replace(/\/\* APP_CSS_START \*\/[\s\S]*?\/\* APP_CSS_END \*\//, () => `/* APP_CSS_START */\n${appCss}\n/* APP_CSS_END */`);
fs.writeFileSync(htmlPath, next);

const { chromium } = createRequire(import.meta.url)('playwright');
const out = path.join(dir, 'screenshots');
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2 });
await page.goto('file://' + htmlPath, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);

const frames = ['home', 'pick', 'lobby', 'reaction', 'rush', 'result', 'win', 'spec'];
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
// 枠の中で右にはみ出した要素（文字が切れていないかの機械的な確認。目視と併用）
const clipped = await page.evaluate(() =>
  [...document.querySelectorAll('.frame *')]
    .filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.right > 360.5;
    })
    .map((el) => el.className || el.tagName),
);
console.log('scrollWidth - innerWidth =', overflow, '/ 360px を越える要素:', clipped.length ? clipped : 'なし');

for (const f of frames) {
  await page.locator('#f-' + f).screenshot({ path: path.join(out, `${f}-360-light.png`), animations: 'disabled' });
}
await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
for (const f of ['lobby', 'reaction', 'result']) {
  await page.locator('#f-' + f).screenshot({ path: path.join(out, `${f}-360-dark.png`), animations: 'disabled' });
}
await browser.close();
