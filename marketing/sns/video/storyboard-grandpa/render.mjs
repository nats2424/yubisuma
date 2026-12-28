// 比較検証動画（おじいちゃん・60秒ぴったり）の絵コンテを 1 枚の png にする（Issue #71）。動画は作らない。
// 芯に「もちのレビュー OK」が付く前に、画面とテロップの並びを見て判断してもらうためのもの。
// 使い方: node render.mjs [出力.png]    ゲーム画面は、録画（materials/grandma-timing/game-000.mp4）と実際のひとり用ページのコマで、書き換えていない
import { chromium } from '/tmp/tools/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(process.argv[2] ?? path.join(here, 'storyboard.png'));
const img = (f) => `data:image/png;base64,${fs.readFileSync(path.join(here, f)).toString('base64')}`;
const font = fs.readFileSync(path.join(here, '../fonts/DelaGothicOne-Regular.ttf')).toString('base64');

const b = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1560, height: 2200 } });
await p.goto(pathToFileURL(path.join(here, '../illust-grandma/scene.html')).href); // 人物・部屋の絵は前回のものを使う
await p.evaluate(({ zero, play, practice, font }) => {
  // おじいちゃん：緑の服・白い髪と眉とひげ。前回のおばあちゃんと同じ描き方
  CAST.grandpa = { top: '#1f7a63', hair: '#eceef4', sw: 155 };
  const front0 = hairFront;
  hairFront = (who, c) => who !== 'grandpa' ? front0(who, c)
    : `<path d="M-100 20 C-134 0 -128 -62 -88 -66 C-84 -36 -90 -8 -100 20Z M100 20 C134 0 128 -62 88 -66 C84 -36 90 -8 100 20Z" fill="${c}" ${st(8)}/><path d="M-66 -38 q22 -20 44 -4 M66 -38 q-22 -20 -44 -4" fill="none" stroke="${INK}" stroke-width="24" stroke-linecap="round"/><path d="M-66 -38 q22 -20 44 -4 M66 -38 q-22 -20 -44 -4" fill="none" stroke="${c}" stroke-width="13" stroke-linecap="round"/><path d="M0 36 C-18 26 -50 34 -56 54 C-34 60 -12 58 0 48 C12 58 34 60 56 54 C50 34 18 26 0 36Z" fill="${c}" ${st(6)}/>`;
  const svg = (s) => `<svg width="1080" height="1920" viewBox="0 0 1080 1920" style="position:absolute;inset:0"><defs>${DOTS}<clipPath id="face"><circle r="96"/></clipPath></defs>${s}</svg>`;
  const room = (o, extra = '') => svg(wall('#ffe3a3') + person({ who: 'grandpa', x: 540, y: 800, s: 1.3, L: [430, 1130], R: [650, 1130], ...o }) + extra + kotatsu() + mikan(170, 1190));
  const cup = `<g transform="translate(540 1110)"><path d="M-62 -60 H62 L48 62 H-48Z" fill="#fff" ${st(10)}/><path d="M-50 -20 H50" stroke="#1f9e6e" stroke-width="12"/><path d="M-20 -90 q-16 -24 0 -46 M20 -90 q-16 -24 0 -46" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round"/></g>`;
  // 2 本のレーン。バーは「その回数までに出る人の割合」で、まん中の線が半数
  const lane = (y, sec, n, pct, color, stop) => `<div class="lane" style="top:${y}px;border-color:${INK}"><div class="sec" style="background:${color}">${sec}</div><div class="n">${n}<small>回</small></div>`
    + `<div class="bar"><i style="width:${pct ?? 0}%;background:${color}"></i><b></b></div><div class="lab"><span>出た人 ${pct === null ? '？' : `${pct}%`}</span><span>半数</span></div>${stop ? '<div class="stop">半数に到達</div>' : ''}</div>`;
  const race = (n, pct, stop) => `<div class="bg"></div>${lane(480, '3秒', 44, 50, '#ff9f2e', true)}${lane(930, '60秒', n, pct, '#4a74f5', stop)}`;
  const game = (src, up = 130) => `<div class="bg"></div><div class="game"><img src="${src}" style="margin-top:-${up}px"></div>`;
  const P = [
    ['0.0', '①', room({ eyes: 'closed', mouth: 'firm', brow: 'strong' }, '<rect x="470" y="1120" width="140" height="42" fill="#1f7a63"/>'), 'もしもおじいちゃんが、|<u>60秒ぴったり</u>に挑んだら？'],
    ['3.3', '①', race(44, 6, false), '3秒なら、半数の人が|<u>44回目</u>までに出る計算'],
    ['6.9', '②', race('？', null, false), '60秒は、|<u>何回</u>だと思う？'],
    ['8.6', '③', race(100, 14, false), '100回やっても、|出るのは約<u>7人に1人</u>'],
    ['11.4', '③', race(470, 50, true), 'シミュレーションの目安は|<u>470回目</u>までで、やっと半数'],
    ['15.6', '③', race(470, 50, true) + '<div class="x10">約10倍</div>', '3秒の、|<u>約10倍</u>です'],
    ['17.3', '④', room({ eyes: 'happy', mouth: 'smile' }, cup), '60秒を470回。|足すと、<u>約8時間</u>'],
    ['20.8', '④', game(play), '3秒なら、44回でも|<u>約2分</u>'],
    ['23.3', '⑤', game(zero), 'ぴったり、|<u>0.00秒</u>！'],
    ['25.2', '⑤', room({ look: [0, 0.2], mouth: 'smile', brow: 'up' }, phone(540, 1090) + thumb(474, 1124) + thumb(606, 1124)), 'あなたは、|<u>何回</u>で出る？'],
    ['26.8', '締め', '<div class="bg"></div><div class="ch"><div>▶</div><p>@patto_works</p></div>', '<u>チャンネル名</u>を押して、|リンクからどうぞ'],
    ['29.0', '締め', game(practice, 330), '登録なし、|<u>無料</u>で遊べます'],
  ];
  document.head.insertAdjacentHTML('beforeend', `<style>
    @font-face{font-family:Dela;src:url(data:font/ttf;base64,${font})}
    body{width:1560px!important;height:auto!important;overflow:visible!important;background:#fff!important;font-family:Dela,sans-serif;color:${INK}}
    #sheet{display:grid;grid-template-columns:repeat(4,360px);gap:14px 20px;padding:20px}
    .cell h3{margin:0 0 6px;font:700 20px 'Noto Sans CJK JP',sans-serif}
    .frame{width:360px;height:640px;overflow:hidden;position:relative;border-radius:10px;outline:2px solid ${INK}}
    .full{width:1080px;height:1920px;position:absolute;transform:scale(.33333);transform-origin:0 0}
    .bg{position:absolute;inset:0;background:#fff4e0}
    .cap{position:absolute;top:215px;left:0;right:0;text-align:center;font-size:74px;line-height:1.35;color:#0b1b4d;-webkit-text-stroke:16px #fff;paint-order:stroke fill}
    .cap u{text-decoration:none;border-bottom:8px solid #0b1b4d}
    .lane{position:absolute;left:80px;right:80px;height:370px;background:#fff;border:9px solid;border-radius:36px}
    .sec{position:absolute;left:34px;top:34px;padding:6px 34px;border:7px solid ${INK};border-radius:22px;font-size:70px}
    .n{position:absolute;right:44px;top:4px;font-size:140px}.n small{font-size:60px}
    .bar{position:absolute;left:40px;right:40px;top:212px;height:54px;border:7px solid ${INK};border-radius:30px;overflow:hidden;background:#eee}
    .bar i{display:block;height:100%}.bar b{position:absolute;left:50%;top:0;bottom:0;width:7px;background:${INK}}
    .lab{position:absolute;left:44px;right:0;top:282px;font-size:42px}.lab span+span{position:absolute;left:calc(50% - 66px)}
    .stop{position:absolute;right:36px;top:280px;font-size:42px;color:#b3261e}
    .x10{position:absolute;left:290px;top:1330px;width:500px;text-align:center;font-size:110px;background:#ffd23f;border:9px solid ${INK};border-radius:30px;transform:rotate(-4deg)}
    .game{position:absolute;left:140px;top:480px;width:800px;height:1090px;overflow:hidden;border:9px solid ${INK};border-radius:36px}.game img{width:100%}
    .ch{position:absolute;left:190px;top:480px;width:700px;height:960px;background:#263a6e;border:9px solid ${INK};border-radius:36px;color:#fff;font-size:150px;text-align:center;padding-top:260px;box-sizing:border-box}
    .ch p{position:absolute;left:36px;bottom:40px;margin:0;font-size:50px;color:${INK};background:#fff;border:12px solid #ffd23f;border-radius:50px;padding:8px 30px}
  </style>`);
  document.getElementById('root').innerHTML = `<div id="sheet">${P.map(([t, k, body, cap], i) => `<div class="cell"><h3>${i + 1}. ${t}秒〜　芯 ${k}</h3><div class="frame"><div class="full">${body}<div class="cap">${cap.replace('|', '<br>')}</div></div></div></div>`).join('')}</div>`;
}, { zero: img('game-zero.png'), play: img('game-play.png'), practice: img('practice.png'), font });
await p.evaluate(() => document.fonts.load('74px Dela', 'あ').then(() => document.fonts.ready));
await p.locator('#sheet').screenshot({ path: out });
await b.close();
console.log(`できた: ${out}`);
