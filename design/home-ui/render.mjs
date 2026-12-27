// 3 案の確認と撮影：node design/home-ui/build.mjs のあとに
//   NODE_PATH=<playwright-core を入れた一時フォルダ>/node_modules node design/home-ui/render.mjs
// playwright-core はリポジトリに入れない（撮影のためだけに package.json を太らせない）。Chrome の場所は CHROME_PATH で変えられる
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright-core');
const dir = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(dir, 'screenshots');
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome' });
const url = (k) => pathToFileURL(path.join(dir, `${k}.html`)).href;
let ng = 0;
const check = (ok, label, detail = '') => {
  if (!ok) ng++;
  console.log(`${ok ? 'OK' : 'NG'}  ${label}${detail ? `  ${detail}` : ''}`);
};

async function open(key, width, height, { scale = 1, dark = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light', reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && page.errors.push(m.text()));
  await page.goto(url(key), { waitUntil: 'networkidle' });
  // 端末に日本語フォントが無いので、Web フォントが実際に読めてから測る・撮る（代わりの字形だと幅が変わる）
  const font = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].some((f) => f.family.includes('Dela') && f.status === 'loaded') && [...document.fonts].some((f) => f.family.includes('Noto Sans JP') && f.status === 'loaded');
  });
  if (!font) throw new Error('Web フォントを読み込めませんでした');
  return page;
}

// 横スクロール・はみ出し・切れた文字・小さい押しどころ・薄い文字を、いま見えている画面から探す
const audit = () => {
  const vw = document.documentElement.clientWidth;
  const root = document.querySelector('dialog[open]') ?? document.body;
  const shown = [...root.querySelectorAll('*')].filter((e) => !e.closest('svg') && e.checkVisibility() && e.getBoundingClientRect().width > 0);
  const name = (e) => `${e.tagName.toLowerCase()}.${e.className}「${e.textContent.trim().slice(0, 12)}」`;
  const over = shown.filter((e) => { const r = e.getBoundingClientRect(); return r.right > vw + 0.5 || r.left < -0.5; }).map(name);
  const cut = shown.filter((e) => e.matches('button, .btn, .chip, .tile, .tile-n, .tile-n .nb, .tile-m span, .sticker, .strip-cap li, h1, h2, h3') && getComputedStyle(e).display !== 'inline' && e.scrollWidth > e.clientWidth + 1).map(name);
  // 札やボタンの枠から文字が出ていないか（選択中のチェック印のような、わざとはみ出す飾りは数えない）
  for (const e of shown) {
    const box = e.closest('button, .btn, .who-b, .sticker')?.getBoundingClientRect();
    if (!box) continue;
    for (const n of e.childNodes) {
      if (n.nodeType !== 3 || !n.data.trim()) continue;
      const g = document.createRange();
      g.selectNodeContents(n);
      const r = g.getBoundingClientRect();
      if (r.left < box.left || r.right > box.right || r.top < box.top || r.bottom > box.bottom) cut.push(`文字 ${name(e)}`);
    }
  }
  const small = shown.filter((e) => e.matches('button, a, input, .who label')).filter((e) => { const r = e.getBoundingClientRect(); return r.height < 43.9 || r.width < 43.9; }).map(name);
  const rgb = (s) => s.match(/[\d.]+/g).map(Number);
  const lum = (c) => c.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
  const thin = [];
  for (const e of shown) {
    if (e.closest('.logo') || ![...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) continue;
    let b = e;
    while (b && (rgb(getComputedStyle(b).backgroundColor)[3] ?? 1) < 1) b = b.parentElement;
    const x = lum(rgb(getComputedStyle(e).color));
    const y = lum(rgb(getComputedStyle(b ?? document.documentElement).backgroundColor));
    const r = (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
    if (r < 4.5) thin.push(`${name(e)} ${r.toFixed(2)}`);
  }
  return { scroll: document.documentElement.scrollWidth - vw, over, cut, small, thin };
};
async function auditPage(page, label) {
  const a = await page.evaluate(audit);
  const bad = Object.entries(a).filter(([, v]) => (Array.isArray(v) ? v.length : v > 0));
  check(!bad.length, label, bad.length ? JSON.stringify(Object.fromEntries(bad)) : '');
}

const KEYS = ['a', 'b', 'c'];
// 比較ページは撮った画像を読み込むので、先に撮ってから確認する
console.log('--- 撮影');
// 試作バーは本番に入らないので、撮るときは消す（全体画像の途中に写り込むのも防ぐ）
const NO_BAR = '.proto-bar{display:none!important}body{padding-bottom:0!important}';
const shot = async (key, file, w, h, opt, full) => {
  const p = await open(key, w, h, opt);
  await p.addStyleTag({ content: NO_BAR });
  await p.screenshot({ path: path.join(out, file), fullPage: full });
  await p.context().close();
};
for (const k of KEYS) {
  await shot(k, `${k}-360.png`, 360, 640, { scale: 2 }, true);
  await shot(k, `${k}-360-first.png`, 360, 640, { scale: 2 }, false);
  await shot(k, `${k}-360-dark.png`, 360, 640, { scale: 2, dark: true }, true);
  await shot(k, `${k}-1280.png`, 1280, 800, {}, true);
}
const TITLES = { a: '案A 3つの大きな入口', b: '案B 3コマで流れを見せる', c: '案C いま何人？' };
async function compare(file, suffix, imgW, scale) {
  const ctx = await browser.newContext({ viewport: { width: imgW * 3 + 96, height: 400 }, deviceScaleFactor: scale });
  const p = await ctx.newPage();
  const cols = KEYS.map((k) => `<figure><figcaption>${TITLES[k]}</figcaption><img src="data:image/png;base64,${fs.readFileSync(path.join(out, `${k}-${suffix}.png`), 'base64')}"></figure>`).join('');
  await p.setContent(`<link href="https://fonts.googleapis.com/css2?family=Dela+Gothic+One&display=swap" rel="stylesheet"><style>body{margin:0;padding:24px;display:flex;gap:24px;align-items:flex-start;background:#d9d4ca;color:#1c1a17}figure{margin:0;width:${imgW}px}figcaption{font:22px 'Dela Gothic One';margin:0 0 12px}img{display:block;width:100%;outline:2px solid #1c1a17}</style>${cols}`, { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: path.join(out, file), fullPage: true });
  await ctx.close();
}
await compare('compare-360-first.png', '360-first', 360, 1.5);
await compare('compare-1280.png', '1280', 640, 1.5);
console.log('--- 幅ごと：横スクロール・はみ出し・切れ・44px・コントラスト（明暗）');
for (const k of [...KEYS, 'index'])
  for (const w of [320, 360, 390, 768, 1280])
    for (const dark of [false, true]) {
      const p = await open(k, w, w < 700 ? 640 : 800, { dark });
      await auditPage(p, `${k} ${w}px ${dark ? '暗' : '明'}`);
      if (p.errors.length) check(false, `${k} ${w}px JS エラー`, p.errors.join(' / '));
      await p.context().close();
    }

console.log('--- 360×640 の最初の画面に 3 つの行き先が収まるか');
for (const k of KEYS) {
  const p = await open(k, 360, 640);
  for (const who of k === 'c' ? ['3', '2', '1'] : ['']) {
    if (who) await p.check(`input[value="${who}"]`);
    const r = await p.evaluate(() => {
      const bar = document.querySelector('.proto-bar').getBoundingClientRect().height;
      return {
        bar,
        // 見えているだけでなく、中心を押したときに本当にそのボタンに届くかも見る
        d: ['create', 'join', 'solo'].map((n) => {
          const e = document.querySelector(`main [data-dest="${n}"]`);
          const b = e.getBoundingClientRect();
          return [n, Math.round(b.bottom), e.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2))];
        }),
        promise: Math.round(Math.max(...[...document.querySelectorAll('.stickers li, h1')].map((e) => e.getBoundingClientRect().bottom))),
      };
    });
    const low = Math.max(r.promise, ...r.d.map((x) => x[1]));
    check(low <= 640 - r.bar && r.d.every((x) => x[2]), `${k}${who && ` 人数=${who}`} 一番下=${low}px`, `（バーなし 640 / バーあり ${640 - r.bar}）${r.d.map((x) => `${x[0]}:${x[1]}`).join(' ')}`);
  }
  await p.context().close();
}

console.log('--- 操作');
for (const k of KEYS) {
  const p = await open(k, 360, 640);
  const isOpen = () => p.locator('#sheet').evaluate((d) => d.open);
  const focusIn = () => p.evaluate(() => document.querySelector('#sheet').contains(document.activeElement));
  const focusOn = (d) => p.evaluate((x) => document.activeElement?.dataset.dest === x, d);
  const big = () => p.locator('#done-big').textContent();
  const evil = '<b>みさ</b>';

  await p.click('[data-dest="create"]');
  check((await isOpen()) && (await focusIn()), `${k} 主ボタン → 名前のシートが開きフォーカスが入る`);
  await auditPage(p, `${k} 名前のシートの見た目`);
  await p.click('#form-create [type=submit]');
  check((await p.textContent('#err-create')) !== '', `${k} 名前が空ならエラー`);
  await p.fill('#create-name', evil);
  await p.press('#create-name', 'Enter');
  const lines = await p.locator('#done-lines').evaluate((e) => [e.textContent, e.querySelector('b') === null]);
  check((await big()).includes('URL を送る画面') && lines[0].includes(evil.slice(0, 10)) && lines[1], `${k} 名前 → 完了（タグは文字のまま）`);
  await auditPage(p, `${k} 完了の見た目`);
  await p.keyboard.press('Escape');
  check(!(await isOpen()) && (await focusOn('create')), `${k} Esc で閉じてフォーカスが戻る`);

  await p.click('[data-dest="join"]');
  await p.click('#form-join [type=submit]');
  check((await p.textContent('#err-join')).includes('4文字'), `${k} コードが空ならエラー`);
  await p.fill('#join-code', 'k7-mqx');
  await p.fill('#join-name', 'みさき');
  await auditPage(p, `${k} 参加のシートの見た目`);
  await p.click('#form-join [type=submit]');
  check((await big()).includes('「K7MQ」'), `${k} コード参加 → 完了`);
  await p.click('.sheet-close');
  check(!(await isOpen()) && (await focusOn('join')), `${k} × で閉じてフォーカスが戻る`);

  await p.click('[data-dest="solo"]');
  await auditPage(p, `${k} ひとりのシートの見た目`);
  check((await p.locator('#sheet [data-act="cpu"]:visible').count()) === 3, `${k} ひとり → CPU の 3 ゲーム`);
  await p.click('#sheet [data-game="quiz"]');
  check((await big()).includes('クイズ大会'), `${k} CPU とクイズ → 完了`);
  await p.mouse.click(180, 630);
  check(!(await isOpen()), `${k} 背景タップで閉じる`);
  await p.click('.foot-link');
  check((await big()).includes('利用統計'), `${k} フッターのリンク`);
  await p.click('#sheet .btn[data-act="close"]');

  const names = (s) => p.locator(`${s}:visible`).evaluateAll((l) => l.map((e) => e.dataset.game).join(','));
  if (k === 'a') {
    const chip = (f, v) => p.click(`[data-f="${f}"][data-v="${v}"]`);
    const all = 'wordwolf,majority,reaction,rush,quiz,daifugo';
    for (const [v, want] of [['1', 'reaction,rush,quiz'], ['2', 'reaction,rush,quiz'], ['3-6', all], ['7-10', all.replace(',daifugo', '')]]) {
      await chip('n', v);
      const got = await names('.catalog-item');
      check(got === want, `a 人数 ${v}`, got);
    }
    await chip('n', '2');
    await chip('cat', 'long');
    check((await names('.catalog-item')) === '' && (await p.isVisible('#a-empty')), 'a 2人×じっくり → 0 件の案内');
    await auditPage(p, 'a 0 件の見た目');
    await p.click('#a-reset2');
    check((await names('.catalog-item')) === all && !(await p.isVisible('#a-empty')), 'a 条件をはずすと 6 つに戻る');
    await chip('scene', 'talk');
    check((await names('.catalog-item')) === 'wordwolf,majority,quiz,daifugo', 'a 場面 おしゃべり');
    await p.click('[data-act="card"][data-game="wordwolf"]');
    check((await p.textContent('#create-game .nm')) === 'ワードウルフ', 'a カード → そのゲームで部屋を作る');
  }
  if (k === 'b') {
    await p.click('[data-act="card"][data-game="daifugo"]');
    check((await p.textContent('#create-game .nm')) === '大富豪', 'b カード → そのゲームで部屋を作る');
  }
  if (k === 'c') {
    for (const [v, want, first] of [['1', 'reaction,rush,quiz', 'solo'], ['2', 'reaction,rush,quiz', 'create'], ['3', 'wordwolf,majority,reaction,rush,quiz,daifugo', 'create']]) {
      await p.check(`input[value="${v}"]`);
      const got = await names('.tile');
      const top = await p.locator('#c-act .btn').first().getAttribute('data-dest');
      check(got === want && top === first, `c 人数 ${v}`, `${got} / 主ボタン ${top}`);
      await auditPage(p, `c 人数 ${v} の見た目`);
    }
    await p.click('[data-act="card"][data-game="wordwolf"]');
    check(!(await p.isVisible('#game-cpu')), 'c ワードウルフには CPU のボタンが出ない');
    await p.keyboard.press('Escape');
    await p.click('[data-act="card"][data-game="rush"]');
    check(await p.isVisible('#game-cpu'), 'c ラッシュは部屋と CPU の 2 択');
    await auditPage(p, 'c ゲームのシートの見た目');
    await p.click('#game-create');
    check((await p.textContent('#create-game .nm')) === 'ミニゲームラッシュ', 'c ゲーム → 部屋を作る');
  }
  await p.keyboard.press('Escape');
  for (const t of [...KEYS, 'index'].filter((x) => x !== k)) {
    await p.click(`.proto-bar a[href="${t}.html"]`);
    await p.waitForLoadState();
    check(p.url().endsWith(`/${t}.html`), `${k} → ${t} の切り替え`);
    await p.goto(url(k));
  }
  check(!p.errors.length, `${k} 操作中の JS エラーなし`, p.errors.join(' / '));
  await p.context().close();
}

await browser.close();
console.log(ng ? `NG が ${ng} 件` : 'すべて OK');
process.exitCode = ng ? 1 : 0;
