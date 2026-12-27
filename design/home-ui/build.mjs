// ホーム画面の試作 3 案を組み立てる：node design/home-ui/build.mjs
// src/ の部品 ＋ アプリの styles.css・ゲーム情報・アイコンを、単体で開ける HTML に埋め込む。
// ゲーム名・人数・時間・一言は registry.ts から読む（手で写すと、いつか本物と食い違うため）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(dir, '../..');
const app = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const src = (p) => fs.readFileSync(path.join(dir, 'src', p), 'utf8').trimEnd();
const need = (v, what) => {
  if (!v) throw new Error(`${what} を読み取れませんでした（アプリ側の書き方が変わった？）`);
  return v;
};

// ---- アプリから読む ----
const reg = app('src/games/registry.ts');
const cpuIds = [...need(app('src/room/trialRoom.ts').match(/TRIAL_GAMES = \[([^\]]+)\]/), 'TRIAL_GAMES')[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
const lives = need(app('src/games/micro/tuning.ts').match(/lives: \{\s*(?:\/\/.*\s*)*default: (\d+)/), 'ライフの初期値')[1];
const defaultGame = need(reg.match(/DEFAULT_GAME: string = '(\w+)'/), 'DEFAULT_GAME')[1];
// 場面のタグは Designer の提案（案）。アプリにはまだ無い。shelf は案B で並べる棚（1 ゲーム 1 か所）
const SCENES = {
  wordwolf: { scenes: ['talk'], shelf: 'talk' },
  majority: { scenes: ['talk', 'wait'], shelf: 'talk' },
  reaction: { scenes: ['wait', 'match'], shelf: 'wait' },
  rush: { scenes: ['wait', 'match'], shelf: 'wait' },
  quiz: { scenes: ['wait', 'talk', 'match'], shelf: 'wait' },
  daifugo: { scenes: ['talk', 'match'], shelf: 'long' },
};
const GAMES = {};
for (const block of reg.split(/\n  \{\n/).slice(1)) {
  const get = (k) => need(block.match(new RegExp(`\\n?    ${k}: (?:'([^']*)'|(\\d+))`)), k);
  const id = get('id')[1];
  GAMES[id] = {
    name: get('name')[1], tagline: get('tagline')[1], min: +get('minPlayers')[2], max: +get('maxPlayers')[2],
    minutes: get('minutes')[1], cat: get('category')[1], cpu: cpuIds.includes(id), ...need(SCENES[id], `${id} の場面タグ`),
  };
}
if (Object.keys(GAMES).length !== [...reg.matchAll(/\n    minPlayers:/g)].length) throw new Error('ゲームの数が registry.ts と合いません');

const attrs = (s) => s.replace(/stroke(Width|Linecap|Linejoin)=/g, (_, k) => `stroke-${k.toLowerCase()}=`);
const iconSrc = app('src/components/GameIcon.tsx');
const LN = 'stroke="#1c1a17" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"';
const icon = (id) => {
  const jsx = need(iconSrc.match(new RegExp(`\\n  ${id}: \\(\\s*<>([\\s\\S]*?)</>`)), `${id} のアイコン`)[1];
  const body = attrs(jsx.replace(/<Disc fill="([^"]+)" \/>/, `<circle ${LN} cx="24" cy="24" r="21" fill="$1" />`).replaceAll('{...ln}', LN).replaceAll('{INK}', '"#1c1a17"')).replace(/\s*\n\s*/g, '');
  if (/[{}]/.test(body)) throw new Error(`${id} のアイコンに変換できない書き方があります`);
  return `<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">${body}</svg>`;
};
const svgFile = (f) => fs.readFileSync(path.join(root, 'design/trial', f), 'utf8').replace(/<\?xml[^>]*>|<!--[\s\S]*?-->/g, '').replace(/\s*\n\s*/g, ' ').replace(/<svg [^>]*>/, '<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">').trim();

// ---- 部品 ----
const ids = Object.keys(GAMES);
const ico = (id) => `<span class="ico" data-icon="${id}">${icon(id)}</span>`;
// 狭い札で「ラッシ／ュ」と折れないよう、改行してよい位置を名前ごとに決める
const BREAKS = { reaction: ['反射神経', 'バトル'], rush: ['ミニゲーム', 'ラッシュ'] };
const nameHtml = (id) => {
  const parts = BREAKS[id] ?? [GAMES[id].name];
  if (parts.join('') !== GAMES[id].name) throw new Error(`${id} の改行位置が名前と合いません`);
  return parts.map((p) => `<span class="nb">${p}</span>`).join('');
};
const people = (g) => `${g.min}〜${g.max}人`;
const tile = (id) => {
  const g = GAMES[id];
  return `<li><button class="tile press" data-act="card" data-game="${id}">${ico(id)}<span class="tile-n"><span>${nameHtml(id)}</span></span><span class="tile-tag">${g.tagline}</span><span class="tile-m"><span>${people(g)}</span><span>${g.minutes}</span></span></button></li>`;
};
const cardA = (id) => {
  const g = GAMES[id];
  return `<li><button class="catalog-item press" data-act="card" data-game="${id}">${ico(id)}<span class="ci"><span class="ci-name">${g.name}</span><span class="ci-tag">${g.tagline}</span><span class="ci-meta">${people(g)} · ${g.minutes}${g.cpu ? '<span class="cpu-badge">CPU とも遊べる</span>' : ''}</span></span><span class="ci-go" aria-hidden="true">→</span></button></li>`;
};
const SHELVES = [
  ['wait', '待ち時間に', '数分でおわる'],
  ['talk', 'おしゃべりしながら', '集まったときや通話で。3人から'],
  ['long', 'じっくり', '20分〜。腰を据えて'],
];
const shelves = SHELVES.map(([k, label, sub]) => {
  const list = ids.filter((id) => GAMES[id].shelf === k);
  return `<div class="shelf" data-count="${list.length}"><h3 class="shelf-h">${label}<small>${sub}</small></h3><ul class="shelf-row">${list.map(tile).join('')}</ul></div>`;
}).join('\n');

const parts = {
  lives,
  stickers: '<ul class="stickers"><li class="sticker">無料</li><li class="sticker">登録不要</li><li class="sticker">URLを送るだけ</li></ul>',
  // 案B は見出しで「URLを送るだけ」と言い切っているので、3 枚目は別の安心材料にする
  stickersB: '<ul class="stickers"><li class="sticker">無料</li><li class="sticker">登録不要</li><li class="sticker">ダウンロード不要</li></ul>',
  human: svgFile('human.svg'),
  person: '<svg viewBox="0 0 24 26" focusable="false"><circle cx="12" cy="7.500" r="5.500" fill="#fff" stroke="#1c1a17" stroke-width="2"/><path d="M2 25C2 17 7 14.500 12 14.500S22 17 22 25Z" fill="#fff" stroke="#1c1a17" stroke-width="2" stroke-linejoin="round"/></svg>',
  comic: src('comic.svg'),
  cardsA: ids.map(cardA).join('\n'),
  tilesC: ids.map(tile).join('\n'),
  shelves,
  soloPicks: cpuIds.map((id) => `<button class="pick" data-act="cpu" data-game="${id}">${ico(id)}<span>${GAMES[id].name}<small>${GAMES[id].minutes}</small></span></button>`).join(''),
};
const fill = (html, extra = {}) =>
  html.replace(/\{\{([\w:]+)\}\}/g, (_, k) => {
    if (k in extra) return extra[k];
    if (k.startsWith('icon:')) return icon(k.slice(5));
    if (k.startsWith('cpu:')) return svgFile(`cpu-${k.slice(4)}.svg`);
    if (!(k in parts)) throw new Error(`{{${k}}} の中身がありません`);
    return parts[k];
  });

const TABS = [['a', '案A'], ['b', '案B'], ['c', '案C'], ['index', '比較']];
const appCss = app('src/styles.css');
for (const [key, title] of [['a', '案A 3つの大きな入口'], ['b', '案B 3コマで流れを見せる'], ['c', '案C いま何人？'], ['index', '3案の比較']]) {
  const isCmp = key === 'index';
  const body = isCmp ? src('index.html') : fill(src('frame.html'), { main: fill(src(`${key}.html`)), sheet: fill(src('sheet.html')) });
  const js = isCmp ? '' : `<script>\n(() => {\n${src('common.js').replace('__GAMES__', () => JSON.stringify(GAMES)).replace('__DEFAULT__', defaultGame).replace('__LIVES__', lives)}\n${src(`${key}.js`)}\n})();\n</script>`;
  const bar = TABS.map(([k, t]) => `<a href="${k}.html"${k === key ? ' aria-current="page"' : ''}>${t}</a>`).join('');
  const html = fill(src('page.html'), { title: `試作 ${title} — SUKIMA`, bodyClass: `v-${key}`, bar, body, script: js, css: `/* ==== アプリの src/styles.css（そのまま） ==== */\n${appCss}\n/* ==== ここから試作 ==== */\n${src('common.css')}\n${src(`${key}.css`)}` });
  fs.writeFileSync(path.join(dir, `${key}.html`), html);
}
console.log(ids.map((id) => `${GAMES[id].name} ${people(GAMES[id])} ${GAMES[id].minutes}${GAMES[id].cpu ? ' CPU' : ''}`).join('\n'), `\nライフ ${lives} / 最初のゲーム ${defaultGame}`);
