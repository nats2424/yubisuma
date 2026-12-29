// 「3秒ぴったり！」の実際のゲーム画面を、狙った誤差で 1 本ずつ録画する（ひとり用の練習・録画モード）。
// 使い方: node record-timing.mjs <出力フォルダ> [誤差の秒 …]   例: node record-timing.mjs materials/grandma-timing +0.31 -0.12 0.00
//   VIEW=432x880x2.5 で画面の幅・高さ・倍率を、STYLE=ファイル.css で録画のときだけ足す見た目を変えられる（数字・文言は変えない。使ったら概要欄に書く）
//   dev サーバーが http://localhost:5173 で動いていること（BASE で変更可）。道具の場所は record-s21.mjs と同じ
// 出力: game-p031.mp4（+0.31）・game-m012.mp4（−0.12）・game-000.mp4（0.00）と、タップした秒（popAt）を書いた game.json
//
// 画面の数字は書き換えない。ゲーム自身が出した判定が狙いどおりになった回だけを残す（描画の間隔が約 17ms あり、
// 0.00（±5ms 未満）は 1 回では当たらないことがあるので、当たるまで撮り直す）。
// 自動操作の再現なので、「何回目で出た」という実測の記録としては使わない。
import { chromium } from '/tmp/tools/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { startCast, finishCast } from './screencast.mjs';

const out = path.resolve(process.argv[2] ?? '/tmp/timing');
const targets = (process.argv.length > 3 ? process.argv.slice(3) : ['+0.31', '-0.12', '+0.08', '-0.03', '0.00']).map(Number);
const BASE = process.env.BASE ?? 'http://localhost:5173/';
const MAX_TRY = 40;
const [VW, VH, DPR] = (process.env.VIEW ?? '360x640x3').split('x').map(Number);
fs.mkdirSync(out, { recursive: true });
const tmp = fs.mkdtempSync('/tmp/timing-rec-');

const b = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium', args: ['--no-sandbox'] });
const ctx = await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: DPR, locale: 'ja-JP' });
const result = {};
for (const sec of targets) {
  const name = `game-${sec === 0 ? '' : sec > 0 ? 'p' : 'm'}${String(Math.round(Math.abs(sec) * 100)).padStart(3, '0')}`;
  let done = false;
  for (let k = 1; k <= MAX_TRY && !done; k++) {
    const p = await ctx.newPage();
    await p.goto(`${BASE}?rec=1&seed=7#/practice`);
    if (process.env.STYLE) await p.addStyleTag({ path: process.env.STYLE });
    await p.getByRole('button', { name: /3秒ぴったり/ }).click();
    const cast = await startCast(p, tmp, 0);
    // 見えている 1 秒の間の表示から開始時刻を逆算し、狙いの時刻に一番近い描画のあとでタップする
    const tap = await p.evaluate((target) => new Promise((resolve, reject) => {
      const begin = performance.now();
      const est = [];
      const loop = () => {
        const t = performance.now();
        if (t - begin > 15000) return reject(new Error('ゲーム画面が出ない'));
        const el = document.querySelector('.micro-stage .micro-big.mono');
        const v = el ? Number(el.textContent) : NaN;
        if (Number.isFinite(v) && v > 0.05) est.push(t - v * 1000);
        if (el && est.length > 3 && !Number.isFinite(v)) {
          const start = est.reduce((a, x) => a + x, 0) / est.length;
          if (t - start >= target) {
            document.querySelector('.micro-stage').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
            return resolve(Date.now());
          }
        }
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }), 3000 + sec * 1000 - [4, 12, 8, 0, 16][(k - 1) % 5]); // 表示の遅れは環境で変わるので、少しずつずらして試す
    await p.waitForTimeout(2200);
    const texts = await p.locator('.micro-stage p').allTextContents();
    const got = Number((texts[1] ?? '').replace('−', '-').replace('秒', ''));
    const file = await finishCast(cast);
    await p.close();
    if (Math.abs(got - sec) < 0.001) {
      fs.copyFileSync(file, path.join(out, `${name}.mp4`));
      result[`${name}.mp4`] = { shown: texts.slice(0, 3), popAt: Number(((tap - cast.startedAt) / 1000).toFixed(2)), fps: Number((cast.frames.length / ((cast.frames.at(-1).t - cast.startedAt) / 1000)).toFixed(1)) };
      console.log(name, `${k} 回目の撮影`, JSON.stringify(result[`${name}.mp4`]));
      done = true;
    } else console.log(name, `撮り直し（表示 ${texts.slice(0, 3).join(' / ')}）`);
  }
  if (!done) { console.error(`${name}: ${MAX_TRY} 回で狙いの表示にならなかった`); process.exitCode = 1; }
}
await b.close();
fs.rmSync(tmp, { recursive: true, force: true });
fs.writeFileSync(path.join(out, 'game.json'), `${JSON.stringify(result, null, 2)}\n`);
