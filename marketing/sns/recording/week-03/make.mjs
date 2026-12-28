// 3 週目の X 用の画像を作る（文字のカード 4 枚＋反射神経バトルとクイズ大会の本物の画面 3 枚。どれも 1600×900）
// 使い方：npm run build → npx vite preview --port 4796 → FONT_DIR=<フォルダ> node marketing/sns/recording/week-03/make.mjs
// FONT_DIR には dela.ttf（marketing/sns/video/fonts/ のもの）と noto-500/700/900.ttf（Google Fonts の Noto Sans JP）を置く
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium, newCtx, ORIGIN, q } from '../week-02/lib.mjs';

const root = fileURLToPath(new URL('../../../../', import.meta.url));
const out = root + 'marketing/sns/packs/images/week-03/';
const b64 = (f) => readFileSync(`${process.env.FONT_DIR}/${f}`).toString('base64');
const face = (fam, w, f) => `@font-face{font-family:'${fam}';font-weight:${w};src:url(data:font/ttf;base64,${b64(f)})}`;
const FONTS = [face('Dela Gothic One', 400, 'dela.ttf'), ...[500, 700, 900].map((w) => face('Noto Sans JP', w, `noto-${w}.ttf`))].join('');
const mark = readFileSync(root + 'design/brand/patto/patto-mark-small.svg', 'utf8').replace(/<\?xml[^>]*>/, '');

const page = (body, foot = true) => `<!doctype html><html lang="ja"><meta charset="utf-8"><style>${FONTS}
*{box-sizing:border-box;margin:0}
body{width:800px;height:450px;padding:28px 36px;color:#1c1a17;font-family:'Noto Sans JP';font-weight:900;background:#fff4e0 radial-gradient(circle,rgba(28,26,23,.08) 1.5px,transparent 2px) 0 0/16px 16px;position:relative;overflow:hidden}
.pop{font-family:'Dela Gothic One';font-weight:400}
h1{font-family:'Dela Gothic One';font-weight:400;font-size:34px;line-height:1.3}
.card{background:#fff;border:3px solid #1c1a17;border-radius:18px;box-shadow:5px 5px 0 #1c1a17}
.y{background:#ffd23f}
.row{display:flex;align-items:center;gap:18px}
.foot{position:absolute;right:30px;bottom:18px;display:flex;align-items:center;gap:8px;font-family:'Dela Gothic One';font-weight:400;font-size:22px}
.foot svg{width:34px;height:34px;display:block}
</style><body>${body}${foot ? `<div class="foot">${mark}PATTO</div>` : ''}</body></html>`;

const stat = (label, num, unit, cls, size) =>
  `<div class="card ${cls}" style="flex:1;padding:20px 12px;text-align:center"><div style="font-size:26px">${label}</div><div class="pop" style="font-size:${size}px;line-height:1.25">${num}<span style="font-size:38px"> ${unit}</span></div></div>`;
const arrow = '<div class="pop" style="font-size:44px">→</div>';
const line = (when, what, cls = '') =>
  `<div class="card ${cls}" style="display:flex;align-items:center;gap:22px;padding:14px 22px;margin-top:20px"><div class="pop" style="font-size:30px;width:170px;flex:none">${when}</div><div style="font-size:30px;line-height:1.35">${what}</div></div>`;
const step = (t, cls = '') => `<div class="card ${cls}" style="flex:1;height:150px;display:flex;align-items:center;justify-content:center;text-align:center;font-size:28px;line-height:1.35">${t}</div>`;

const cards = {
  'x-3-1-959-to-2': `<h1>動画を見た人が、サイトに来るまで</h1>
    <div class="row" style="margin-top:34px">${stat('動画の再生', '959', '回', '', 88)}${arrow}${stat('概要欄のリンクから', '2', '人ほど', 'y', 88)}</div>
    <p style="font-size:28px;margin-top:34px">ショートの概要欄のURLは、押しても開かない</p>`,
  'x-3-2-room-down': `<h1>部屋が作れなくなっていました</h1>
    ${line('12/26 夜', '部屋を作れないことに気づく')}${line('12/27 朝', '元に戻して、部屋を作れるのを確認', 'y')}
    <p style="font-size:28px;margin-top:30px">原因：無料枠の一時停止</p>`,
  'x-3-2b-approve-button': `<h1>YouTubeの投稿は、途中で必ず止まる</h1>
    <div class="row" style="margin-top:44px;gap:10px">${step('内容を<br>確認')}${arrow}${step('<span class="pop" style="font-size:34px">人が<br>ボタンを押す</span>', 'y').replace('flex:1', 'flex:1.5')}${arrow}${step('送って<br>公開を予約')}</div>
    <p style="font-size:28px;margin-top:38px">押すまで、1本も出ません</p>`,
  'x-3-4-first-numbers': `<h1>Xの最初の数字（12/21時点）</h1>
    <div class="row" style="margin-top:34px">${stat('フォロワー', '0', '人', 'y', 88)}${stat('投稿の表示', '9<span style="font-size:38px"> 回と </span>4', '回', '', 88).replace('flex:1', 'flex:1.6')}</div>
    <p style="font-size:28px;margin-top:34px">ここが出発点です</p>`,
};

const b = await chromium.launch();
const shot = async (name, html) => {
  const p = await b.newPage({ viewport: { width: 800, height: 450 }, deviceScaleFactor: 2 });
  await p.setContent(html);
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: `${out}${name}.png` });
  await p.close();
};
await Promise.all(Object.entries(cards).map(([n, h]) => shot(n, page(h))));

// 反射神経バトル：おためし部屋（CPU 相手）で、1 回目にわざと赤で押す。結果はゲームの本物の判定
const ctx = await newCtx(b, { viewport: { width: 390, height: 700 } });
await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ contentType: 'text/css', body: FONTS }));
const g = await ctx.newPage();
await g.goto(`${ORIGIN}/${q('ユウキ', 'seed=5')}#/trial/reaction`);
await g.getByRole('button', { name: 'はじめる' }).click();
const snap = async () => (await g.screenshot()).toString('base64');
await g.locator('.reaction-pad.wait').waitFor();
await g.waitForTimeout(250);
const red = await snap();
await g.locator('.reaction-pad.wait').dispatchEvent('pointerdown');
await g.waitForTimeout(250);
const foul = await snap();
await g.locator('.reaction-result').waitFor();
await g.waitForTimeout(500);
const res = await snap();
const phone = (img, cap) => `<div style="width:226px"><div style="font-size:25px;text-align:center;margin-bottom:8px;white-space:nowrap">${cap}</div><div class="card" style="overflow:hidden;height:340px"><img src="data:image/png;base64,${img}" style="width:100%;display:block"></div></div>`;
await shot('x-3-3-reaction', page(`<div style="display:flex;justify-content:space-between;margin-top:-12px">${phone(red, '赤は、待つ')}${phone(foul, '押しちゃった')}${phone(res, 'その結果')}</div><p style="font-size:18px;font-weight:700;margin-top:12px">※プレイは自動操作による再現です</p>`, false));

// クイズ大会：おためし部屋（CPU 相手）に、台本の topic=問題番号で特定の 1 問を先頭に出す（src/lib/recording.ts）。
// 答え合わせの前（answer 段階）で撮る。こちらは押さないので、正解は画面に出ない
const quizShot = async (name, topic, title, sub) => {
  const qc = await newCtx(b, { viewport: { width: 390, height: 700 } });
  await qc.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ contentType: 'text/css', body: FONTS }));
  const qp = await qc.newPage();
  await qp.goto(`${ORIGIN}/${q('ユウキ', `seed=5&topic=${topic}`)}#/trial/quiz`);
  await qp.getByRole('button', { name: 'はじめる' }).click();
  await qp.locator('.quiz-option').first().waitFor({ timeout: 20000 });
  await qp.waitForTimeout(600);
  if ((await qp.locator('.quiz-answer, .quiz-reveal').count()) > 0) throw new Error('答えが出ている');
  const img = (await qp.screenshot()).toString('base64');
  await qc.close();
  await shot(name, page(`<div style="display:flex;align-items:center;gap:40px;margin-top:-4px">
    <div style="flex:1"><h1 style="font-size:40px">${title}</h1><p style="font-size:28px;margin-top:22px;line-height:1.5">${sub}</p></div>
    <div style="width:226px"><div class="card" style="overflow:hidden;height:370px"><img src="data:image/png;base64,${img}" style="width:100%;display:block"></div></div></div>
    <p style="font-size:18px;font-weight:700;position:absolute;left:36px;bottom:20px">※プレイは自動操作による再現です</p>`, false));
};
await quizShot('x-3-2-quiz-omisoka', 'Y-18', '大みそかと元日、<br>先に来るのは？', 'SUKIMAの「クイズ大会」の1問<br>答えはリプ欄に');
await quizShot('x-3-4-quiz-gacha', 'Y-24', '1%のガチャを<br>100回まわすと？', 'SUKIMAの「クイズ大会」の1問<br>答えはリプ欄に');
await b.close();
