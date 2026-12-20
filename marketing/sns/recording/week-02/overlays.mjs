// 縦動画の重ね絵（名前・注記の土台と、字幕 1 枚ずつ）を透明 PNG で作る
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('/opt/node22/lib/node_modules/playwright');
const [, , outDir, specFile] = process.argv;
const spec = JSON.parse(fs.readFileSync(specFile, 'utf8'));
fs.mkdirSync(outDir, { recursive: true });
const head = `<!doctype html><html><head><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Dela+Gothic+One&family=Noto+Sans+JP:wght@700;900&display=swap" rel="stylesheet"><style>
html,body{margin:0;background:transparent;width:1080px;height:1920px;position:relative;font-family:'Noto Sans JP',sans-serif;color:#1d1a17}
.n{position:absolute;width:480px;text-align:center;font-family:'Dela Gothic One';font-size:34px;line-height:44px}
.note{position:absolute;left:0;right:0;top:1836px;text-align:center;font-size:30px;color:#4a433c}
.sub{position:absolute;left:40px;right:40px;top:40px;height:200px;display:flex;align-items:center;justify-content:center;text-align:center}
.sub span{font-family:'Dela Gothic One';font-size:64px;line-height:1.25;background:#fff;border:5px solid #1d1a17;border-radius:24px;padding:14px 30px;box-shadow:8px 8px 0 #1d1a17}
.sub span.sm{font-size:52px}
</style></head><body>`;
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
const shot = async (html, f) => {
  fs.writeFileSync(outDir + '/tmp.html', head + html + '</body></html>');
  await p.goto('file://' + outDir + '/tmp.html', { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: outDir + '/' + f, omitBackground: true });
};
const N = spec.names;
const pos = [[45, 252], [555, 252], [45, 1042], [555, 1042]];
await shot(N.map((n, i) => `<div class="n" style="left:${pos[i][0]}px;top:${pos[i][1]}px">${n}</div>`).join('') + `<div class="note">${spec.note.join('<br>')}</div>`, 'base.png');
for (const [i, s] of spec.subs.entries()) await shot(`<div class="sub"><span class="${s.text.length > 14 ? 'sm' : ''}">${s.text.replace(/\n/g, '<br>')}</span></div>`, `sub${i}.png`);
await b.close();
