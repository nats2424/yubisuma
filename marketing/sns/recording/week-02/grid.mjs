import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('/opt/node22/lib/node_modules/playwright');
const C = '/tmp/claude-0/s/615407569580/scratchpad/w2/c/';
const D = '/home/user/yubisuma/.claude/worktrees/agent-adfa730ec907b478f/marketing/sns/packs/images/week-02/';
const css = `body{margin:0;background:#fdf1de;font-family:'Noto Sans JP',sans-serif;color:#1d1a17}
.w{width:1600px;height:900px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;box-sizing:border-box}
.row{display:flex;gap:28px}.p{display:flex;flex-direction:column;align-items:center;gap:8px}
.n{font-family:'Dela Gothic One';font-size:30px;height:40px}
img{width:360px;border-radius:14px;box-shadow:0 6px 18px rgba(0,0,0,.18)}
.note{font-size:20px;color:#6b6258}`;
const page = (cells, note = '※プレイは自動操作による再現です') => `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Dela+Gothic+One&family=Noto+Sans+JP:wght@700&display=swap" rel="stylesheet"><style>${css}</style></head>
<body><div class="w"><div class="row">${cells.map(([n, f]) => `<div class="p"><div class="n">${n}</div><img src="${f}"></div>`).join('')}</div><div class="note">${note}</div></div></body></html>`;
const N = ['ユウキ', 'ミサキ', 'ケンジ', 'ハルカ'];
const jobs = [
  ['x-2-1-balloon-mid.png', page(N.map((n, i) => [n, `b-f05-${i}.png`]))],
  ['x-2-1-balloon-result.png', page(N.map((n, i) => [n, `b-f11-${i}.png`]))],
  ['x-2-2-timing-rule.png', page([['指示', 't-intro.png'], ['1秒後から', 't-mid.png']], 'ミニゲームラッシュ「3秒ぴったり！」の画面')],
  ['x-2-2-timing-result.png', page(N.map((n, i) => [n, `t-res-${i}.png`]))],
];
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
for (const [f, html] of jobs) {
  const fs = await import('node:fs'); fs.writeFileSync(C + 'tmp.html', html); await p.goto('file://' + C + 'tmp.html', { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: D + f });
}
await b.close();
