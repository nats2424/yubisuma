// PATTO の SNS 素材を撮る。使い方：python3 design/brand/patto/make-mark.py && NODE_PATH=$(npm root -g) node design/brand/patto/render.mjs
// Playwright と Chromium が入っている前提（playwright install はしない）。CHROME_PATH で実行ファイルを指定できる
// - マーク：patto-mark.svg（49px 以上）・patto-mark-small.svg（48px 以下）を透明の地で 1024・512・256・48・16 に
// - プロフィール画像：patto-profile.svg を各 SNS の推奨サイズに（円で切り抜かれる前提の正方形）
// - assets.html：ヘッダー・縦動画の型（線なし＝投稿用、*-guide.png＝安全領域の図）
// - sheet-visual.html：ブランドシートの見本（幅 1080）
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { readFileSync } from 'node:fs';

const { chromium } = createRequire(import.meta.url)('playwright');
const dir = path.dirname(fileURLToPath(import.meta.url));
const out = (name) => path.join(dir, name);
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});

// SVG を指定の大きさで 1 枚撮る（ブラウザに縮小させるので、小さいサイズも SVG から直接描く）
async function svgPng(svg, size, name, transparent) {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  // about:blank からは file:// の画像を読めないので、SVG を直に埋め込んで大きさだけ指定する
  const src = readFileSync(out(svg), 'utf8').replace(/width="\d+" height="\d+"/, `width="${size}" height="${size}"`);
  await page.setContent(`<html><head><style>svg{display:block}</style></head><body style="margin:0;background:transparent">${src}</body></html>`);
  await page.screenshot({ path: out(name), omitBackground: transparent, clip: { x: 0, y: 0, width: size, height: size } });
  await page.close();
}
for (const s of [1024, 512, 256]) await svgPng('patto-mark.svg', s, `patto-mark-${s}.png`, true);
for (const s of [48, 16]) await svgPng('patto-mark-small.svg', s, `patto-mark-${s}.png`, true);
// プロフィール画像（推奨サイズ【要確認：各 SNS の最新の値】）：X 400・YouTube 800・Instagram 320・TikTok 200。元として 1080 も出す
for (const [s, n] of [[1080, 'profile-1080'], [400, 'profile-x-400'], [800, 'profile-youtube-800'], [320, 'profile-instagram-320'], [200, 'profile-tiktok-200']]) {
  await svgPng('patto-profile.svg', s, `${n}.png`, false);
}

const page = await browser.newPage({ viewport: { width: 2700, height: 1600 }, deviceScaleFactor: 1 });
await page.goto('file://' + out('assets.html'), { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
const boards = [['x-header', 'header-x-1500x500'], ['yt-header', 'header-youtube-2560x1440'], ['v-play', 'video-play-1080x1920'], ['v-end', 'video-endcard-1080x1920']];
for (const [id, name] of boards) await page.locator('#' + id).screenshot({ path: out(name + '.png') });
// 帯の文字だけが違う版。安全領域は v-end と同じなので、線つきの図は作らない
await page.locator('#v-end-channel').screenshot({ path: out('video-endcard-channel-1080x1920.png') });
await page.evaluate(() => document.body.classList.add('show-guide'));
for (const [id, name] of boards) await page.locator('#' + id).screenshot({ path: out(name + '-guide.png') });

const sheet = await browser.newPage({ viewport: { width: 1200, height: 1200 }, deviceScaleFactor: 2 });
await sheet.goto('file://' + out('sheet-visual.html'), { waitUntil: 'networkidle' });
await sheet.evaluate(() => document.fonts.ready);
await sheet.locator('#sheet').screenshot({ path: out('sheet-visual.png') });
await sheet.locator('#sizes').screenshot({ path: out('sizes-check.png') });
await browser.close();
