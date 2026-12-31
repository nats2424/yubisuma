// ミニゲームラッシュを、部屋に 1 人だけ入った状態で自動プレイヤーが最初からゲームオーバーまで通しで遊び、画面をそのまま録画する（Issue #66 の撮り直し）。
// 使い方: DISPLAY_NO=:77 node record-rush.mjs <出力フォルダ> <回の番号 …>     例: node record-rush.mjs /tmp/rush 1 2
//   dev サーバー（http://localhost:5173）と仮想画面が動いていること：Xvfb :77 -screen 0 1700x2400x24
//   ffmpeg は x11grab 付き（apt の ffmpeg）。日本語と絵文字のフォント fonts-noto-cjk・fonts-noto-color-emoji も要る
// 出力: run-<番号>.mp4（900×1900・30fps・実時間）と run-<番号>.json（ステージごとの秒・種類・成否・ライフ・指の場所、最後の記録）
//
// なぜ「ひとりでチャレンジ」（#/practice）ではなく部屋か：回復ステージ（5・10・15…）は部屋のラッシュにだけある。
//   部屋は 1 人でも「スタート（1人）」で始められ、そのとき勝負ステージは出ない（rush/logic.ts の stageKind）。
// 記録（何ステージ クリア）は、ゲーム自身が出した結果だけを使う。画面も判定も書き換えない。ふだんは出題の順も指定しない（?micro= を使わない）。
//   ただし MICRO=daruma,pour,… を渡すと、出題の順だけを録画モードの台本（?micro=。長さを超えたら先頭に戻る）で固定する。
//   決まるのは「何が出るか」だけで、成否・ライフ・記録はそのまま。使ったら概要欄と投稿パックに「出題の順は録画用に決めた」と書く
// 自動プレイヤーは答えを知っていても、下の HUMAN の「気づくまでの時間・指の速さ・ぶれ」を通してしか操作しない。
// 失敗はその結果として起きる（失敗する場所は決めていない）。人が遊んだ記録ではないので、概要欄に自動操作と書く。
import { chromium } from '/tmp/tools/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const out = path.resolve(process.argv[2] ?? '/tmp/rush');
const runs = process.argv.slice(3).map(Number);
if (!runs.length) { console.error('使い方: node record-rush.mjs <出力フォルダ> <回の番号 …>'); process.exit(2); }
const BASE = process.env.BASE ?? 'http://localhost:5173/';
const MICRO = process.env.MICRO ?? ''; // 出題の順（空ならゲームの乱数のまま）
const DISPLAY = process.env.DISPLAY_NO ?? ':77';
const W = 360, H = 760, DPR = 2.5; // スマホの大きさ。ゲームの面が 1 画面に収まる高さ
fs.mkdirSync(out, { recursive: true });

// 自動プレイヤーの腕前（ms。[中心, ぶれ]）。録画の前に決め、結果を見て回ごとに変えない。初稿（12/27）の値に、長押しの 2 つを足した
const HUMAN = {
  react: [380, 70], // 的・合図が見えてから指が動くまで
  tapGap: [135, 20], // 連打の間隔
  color: [720, 160], // 文字の色を見て選ぶまで（1 問）
  colorSlip: 0.05, // つい字を読む割合
  math: [1450, 380], // 暗算 1 問
  mathSlip: 0.08,
  odd: [2300, 800], // 25 個から違う 1 つを見つけるまで
  count: [900, 200], // 数えた数を選ぶまで
  countSlip: 0.06, // 9 個以上のときに 1 つ数え間違える割合は、これの 4 倍
  stop: [0, 45], // 狙った瞬間からのずれ
  release: [0, 70], // 長押しで、狙った瞬間に離すときのずれ
  timing: [0, 170], // 3 秒の感覚のずれ
  eye: 170, // 雨よけ：見てから指が動くまで
  finger: 0.13, // 雨よけ：指の速さ（% / ms）
  rub: 0.9, // 窓をこする指の速さ（css px / ms）
};

function play({ HUMAN: H, seed }) {
  let a = seed >>> 0;
  const rnd = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const g = ([m, s]) => m + s * Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
  const log = (window.__log = { stages: [], taps: [], holds: [], over: null });
  const $ = (q) => document.querySelector(q), $$ = (q) => [...document.querySelectorAll(q)];
  const fire = (el, type, x, y) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'touch' }));
  const spot = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width * (0.5 + (rnd() - 0.5) * 0.2), r.top + r.height * (0.5 + (rnd() - 0.5) * 0.2)]; };
  const tap = (el) => { const [x, y] = spot(el); log.taps.push({ at: Date.now(), x, y }); fire(el, 'pointerdown', x, y); fire(window, 'pointerup', x, y); };
  const down = (el, fx = 0.5, fy = 0.82) => { const r = el.getBoundingClientRect(), x = r.left + r.width * fx, y = r.top + r.height * fy; log.holds.push({ from: Date.now(), path: [[Date.now(), x, y]] }); fire(el, 'pointerdown', x, y); };
  const up = () => { const h = log.holds.at(-1); if (h && !h.to) { h.to = Date.now(); fire(window, 'pointerup', 0, 0); } };
  let cur = null, s = {};
  // 値が一定に近い速さで目標へ向かうとき、着く瞬間を読んで離す（注ぐ・近づく の共通）
  const holdUntil = (t, v, goal) => {
    if (s.done) return;
    if (!s.on) { if (t >= (s.at ??= g(H.react))) { s.on = true; down($('.micro-stage')); } return; }
    if (s.fire !== undefined) { if (t >= s.fire) { s.done = true; up(); } return; }
    const h = (s.h ??= []); h.push([t, v]); while (h.length > 6) h.shift();
    const sp = (h.at(-1)[1] - h[0][1]) / Math.max(1, h.at(-1)[0] - h[0][0]);
    const eta = sp > 0 ? (goal - v) / sp : 1e9;
    if (eta < 220) s.fire = t + eta + g(H.release);
  };
  const brains = {
    'sc-ticket': (t) => { if (t >= (s.next ??= g(H.react))) { tap($('.mash-button')); s.next = t + g(H.tapGap); } },
    'sc-shower': (t) => {
      if (s.done) return;
      const z = $('.stop-zone'), pos = parseFloat($('.stop-needle').style.left), mid = parseFloat(z.style.left) + parseFloat(z.style.width) / 2;
      const v = s.p === undefined ? 0 : (pos - s.p) / (t - s.t); s.p = pos; s.t = t;
      if (s.fire !== undefined) { if (t >= s.fire) { s.done = true; tap($('.micro-stage')); } return; }
      const eta = v ? (mid - pos) / v : -1;
      if (t > 900 && eta > 150 && eta < 260) s.fire = t + eta + g(H.stop);
    },
    'sc-share': (t) => {
      const seen = (s.seen ??= new Map());
      for (const el of $$('.whack-target')) if (!seen.has(el)) seen.set(el, t + g(H.react));
      for (const [el, at] of seen) if (at !== null && t >= at && t >= (s.free ?? 0)) { if (el.isConnected) { tap(el); s.free = t + 170; } seen.set(el, null); }
    },
    'sc-rain': (t) => {
      const st = $('.micro-stage'); if (st.classList.contains('wet')) return;
      const hist = (s.hist ??= []); hist.push({ t, r: $$('.rock').map((e) => ({ x: parseFloat(e.style.left), y: parseFloat(e.style.top) })) });
      while (hist.length > 1 && hist[1].t <= t - H.eye) hist.shift();
      const rocks = hist[0].r.filter((r) => r.y > 15 && r.y < 88); s.x ??= 50;
      const cost = (x) => rocks.reduce((c, r) => c + (Math.abs(r.x - x) < 11 ? r.y * r.y : 0), 0) + Math.abs(x - s.x) * 12 + Math.abs(x - 50) * 4;
      let best = s.x; for (let x = 6; x <= 94; x += 2) if (cost(x) < cost(best) - 1) best = x;
      const step = H.finger * (t - (s.t ?? t)); s.t = t;
      const nx = Math.abs(best - s.x) <= step ? best : s.x + Math.sign(best - s.x) * step;
      if (nx !== s.x || !s.sent) { s.x = nx; s.sent = true; const r = st.getBoundingClientRect(); fire(st, 'pointermove', r.left + (r.width * nx) / 100, r.top + r.height * 0.93); }
    },
    'sc-party': (t) => {
      s.goal ??= 10 + Math.floor(rnd() * 5); s.n ??= 0;
      if (s.done || t < (s.next ??= g(H.react))) return;
      if (s.n < s.goal) { tap($('.balloon')); s.n++; s.next = t + g(H.tapGap) + (s.n >= 9 ? 120 : 0); if (s.n === s.goal) s.next = t + g(H.react); }
      else { s.done = true; const b = $('.micro-stage .btn'); if (!b.disabled) tap(b); }
    },
    'sc-shop': (t) => {
      const dots = $$('.count-dot').length; if (dots) s.n = dots;
      const bs = $$('.micro-stage .choice'); if (!bs.length || s.done) return;
      if (t < (s.at ??= t + g(H.count))) return;
      s.done = true; const slip = rnd() < H.countSlip * (s.n >= 9 ? 4 : 1);
      tap(slip ? bs.find((b) => Math.abs(Number(b.textContent) - s.n) === 1) : bs.find((b) => Number(b.textContent) === s.n));
    },
    color: (t) => {
      if (t < (s.next ??= g([H.color[0] + 250, H.color[1]]))) return;
      const w = $('.color-word'), bs = $$('.color-buttons button'), names = ['あか', 'あお', 'みどり', 'きいろ'], css = ['rgb(224, 74, 63)', null, null, null];
      const want = names.findIndex((_, i) => (window.__colors ?? css)[i] === w.style.color);
      tap(rnd() < H.colorSlip ? bs[names.indexOf(w.textContent.trim())] : bs[want]); s.next = t + g(H.color);
    },
    'sc-ledger': (t) => {
      if (t < (s.next ??= g(H.math))) return;
      const [x, op, y] = $('.micro-stage .micro-big').textContent.split(' '), v = op === '+' ? +x + +y : op === '×' ? x * y : x - y;
      const bs = $$('.micro-stage .choice'), ok = bs.find((b) => Number(b.textContent) === v), ng = bs.filter((b) => b !== ok);
      tap(rnd() < H.mathSlip ? ng[Math.floor(rnd() * ng.length)] : ok); s.next = t + g(H.math);
    },
    'sc-magazine': (t) => {
      if (s.done || t < (s.next ??= Math.max(600, g(H.odd)))) return;
      s.done = true; const bs = $$('.odd-grid button'), c = {}; bs.forEach((b) => { c[b.textContent] = (c[b.textContent] ?? 0) + 1; });
      tap(bs.find((b) => c[b.textContent] === 1));
    },
    'sc-night': (t) => { if (!s.done && t >= (s.at ??= 3000 + g(H.timing))) { s.done = true; tap($('.micro-stage')); } },
    // 上司が後ろを向いたら押し、「ん？」に気づいたら離す
    'sc-office': (t) => {
      const st = $('.micro-stage'), safe = st.classList.contains('away');
      if (s.safe !== safe) { s.safe = safe; s.act = t + g(H.react); }
      if (s.act !== undefined && t >= s.act) { s.act = undefined; if (safe) down(st, 0.5, 0.9); else up(); }
    },
    'sc-pour': (t) => holdUntil(t, parseFloat($('.sc-soup').style.height), parseFloat($('.sc-mark').style.bottom)),
    'sc-photo': (t) => { const k = $$('.sc-face > g').map((e) => parseFloat(/scale\(([\d.]+)\)/.exec(e.getAttribute('transform'))[1])); holdUntil(t, k[0], k[1]); },
    // 泡が出たら（きつね色）返す
    'sc-kitchen': (t) => {
      const ready = $$('.sc-pancake circle').length > 0;
      if (!ready) { s.act = undefined; return; }
      if (t >= (s.act ??= t + g(H.react))) { s.act = undefined; tap($('.micro-stage')); }
    },
    // 上から下へ、左右に往復してこする
    'sc-window': (t) => {
      const c = $('.micro-stage canvas'), r = c.getBoundingClientRect(), rows = 5;
      if (!s.on) { if (t >= (s.at ??= g(H.react))) { s.on = true; s.d = 0; s.t = t; down(c, 0.08, 0.1); } return; }
      s.d += H.rub * (t - s.t); s.t = t;
      const len = r.width * 0.84, row = Math.floor(s.d / len), k = (s.d % len) / len, back = row % 2 === 1;
      const y = 0.1 + (0.8 * Math.min(rows - 1, row + (k > 0.85 ? (k - 0.85) / 0.15 : 0))) / (rows - 1);
      const x = r.left + r.width * (0.08 + 0.84 * (back ? 1 - k : k)), yy = r.top + r.height * y;
      log.holds.at(-1).path.push([Date.now(), x, yy]); fire(c, 'pointermove', x, yy);
    },
  };
  const hearts = () => $$('.rush-header .heart:not(.lost)').length;
  const loop = () => {
    requestAnimationFrame(loop);
    if (log.over) return;
    const rank = $('.ranking .mono');
    if (rank) { log.over = { at: Date.now(), text: rank.textContent, cleared: Number(/(\d+)ステージ/.exec(rank.textContent)[1]) }; return; }
    const no = $('.rush-header .stage-no'); if (!no) return;
    const n = Number(/STAGE (\d+)/.exec(no.textContent)[1]);
    if (cur?.n !== n) { cur = { n, title: $('.scene-line')?.getAttribute('aria-label'), kind: $('.rush-kind')?.className.replace('rush-kind ', '') ?? 'normal', band: $('.rush-kind')?.textContent, speedUp: !!$('.scene-speed'), introAt: Date.now(), lives: hearts() }; s = {}; log.stages.push(cur); }
    const res = $('.micro-intro');
    if (res) { if (!cur.resultAt) { cur.resultAt = Date.now(); cur.livesAfter = hearts(); cur.healed = !!$('.rush-event.heal'); } return; }
    const st = $('.micro-stage'); if (!st) return;
    cur.playAt ??= Date.now();
    const v = $('.scene-ending');
    if (v) { if (!cur.endAt) { up(); cur.endAt = Date.now(); cur.ok = v.classList.contains('ok'); cur.ending = [...v.querySelectorAll('span')].map((e) => e.textContent).join(''); } return; }
    cur.cls ??= $('.color-word') ? 'color' : Object.keys(brains).find((k) => st.classList.contains(k));
    brains[cur.cls](Date.now() - cur.playAt);
  };
  requestAnimationFrame(loop);
}

for (const run of runs) {
  const seed = 2300 + run; // 出題の並びの種。回の番号から機械的に決める
  const b = await chromium.launch({ headless: false, executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium', env: { ...process.env, DISPLAY }, ignoreDefaultArgs: ['--enable-automation'],
    args: ['--no-sandbox', '--window-position=0,0', '--window-size=560,900', `--force-device-scale-factor=${DPR}`, '--hide-scrollbars', '--test-type', '--disable-infobars'] });
  const p = await (await b.newContext({ viewport: null, locale: 'ja-JP' })).newPage();
  // ブラウザの窓は幅 500 より狭くできないので、ページだけをスマホの大きさにして、そこだけを撮る
  const top = Math.round(await p.evaluate(() => (outerHeight - innerHeight) * devicePixelRatio));
  await (await p.context().newCDPSession(p)).send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: DPR, mobile: false });
  await p.goto(`${BASE}?rec=1&seed=${seed}&name=${encodeURIComponent('プレイヤー')}${MICRO && `&micro=${MICRO}`}#/`);
  // 色の問題の答え合わせ用に、ボタンの並びの色をゲームの定義から読む（画面には触らない）
  await p.evaluate(async () => { const src = await (await fetch('/src/games/micro/brain.tsx')).text(); const hex = [...src.slice(src.indexOf('const COLORS')).matchAll(/css:\s*["'](#[0-9a-f]{6})["']/g)].slice(0, 4).map((m) => m[1]); window.__colors = hex.map((h) => `rgb(${[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(', ')})`); });
  await p.locator('.home-create').click();
  await p.getByRole('button', { name: /ミニゲームラッシュ/ }).first().click();
  const startBtn = p.getByRole('button', { name: /^スタート/ });
  await startBtn.waitFor();
  await p.evaluate(() => document.fonts.ready);
  await startBtn.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().bottom + scrollY - 560));
  await p.waitForTimeout(1200);
  const file = path.join(out, `run-${run}.mp4`);
  const ff = spawn(process.env.FFMPEG_X11 ?? '/usr/bin/ffmpeg', ['-hide_banner', '-y', '-f', 'x11grab', '-framerate', '30', '-video_size', `${W * DPR}x${H * DPR}`, '-draw_mouse', '0', '-i', `${DISPLAY}+0,${top}`,
    '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '12', '-pix_fmt', 'yuv420p', '-g', '15', file], { stdio: ['pipe', 'ignore', 'pipe'] });
  let err = ''; ff.stderr.on('data', (d) => { err += d; });
  const closed = new Promise((r) => ff.on('close', r));
  while (!/start: [\d.]+/.test(err)) await p.waitForTimeout(50);
  const t0 = Number(/start: ([\d.]+)/.exec(err)[1]) * 1000; // 録画の 0 秒（時計の時刻）
  await p.waitForTimeout(2000);
  const box = await startBtn.boundingBox();
  await p.evaluate(play, { HUMAN, seed: seed * 7919 });
  const startAt = Date.now();
  await startBtn.click();
  await p.locator('.rush-header').waitFor();
  // 毎ステージ同じ位置に映るよう、見出しの上端をそろえて止める
  await p.evaluate(() => { const y = document.querySelector('.rush-header').getBoundingClientRect().top + scrollY; window.scrollTo(0, y - 90); });
  await p.waitForFunction(() => window.__log.over, null, { timeout: 900000 });
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(3500);
  const log = await p.evaluate(() => window.__log);
  ff.stdin.write('q'); await closed;
  await p.screenshot({ path: path.join(out, `run-${run}-over.png`) }); await b.close();
  const sec = (ms) => (ms === undefined ? undefined : Number(((ms - t0) / 1000).toFixed(3))), r1 = (v) => Number(v.toFixed(1));
  const data = { run, seed, micro: MICRO ? MICRO.split(',') : null, player: '自動操作', cleared: log.over.cleared, over: { ...log.over, at: sec(log.over.at) }, layout: { w: W, h: H, dpr: DPR }, start: { at: sec(startAt), x: box.x + box.width / 2, y: box.y + box.height / 2 },
    stages: log.stages.map((x) => ({ ...x, introAt: sec(x.introAt), playAt: sec(x.playAt), endAt: sec(x.endAt), resultAt: sec(x.resultAt) })),
    taps: log.taps.map((x) => ({ at: sec(x.at), x: r1(x.x), y: r1(x.y) })),
    holds: log.holds.map((h) => ({ from: sec(h.from), to: sec(h.to), path: h.path.filter((_, i) => i % 3 === 0).map(([t, x, y]) => [sec(t), r1(x), r1(y)]) })) };
  fs.writeFileSync(path.join(out, `run-${run}.json`), `${JSON.stringify(data)}\n`);
  console.log(`${run} 回目: ${data.cleared} ステージ クリア（${data.stages.length} ステージ目で終了・${(data.over.at - data.start.at).toFixed(0)} 秒） ミス: ${data.stages.filter((x) => !x.ok).map((x) => `${x.n} ${x.title}`).join(' / ')}　回復: ${data.stages.filter((x) => x.healed).map((x) => x.n).join('・') || 'なし'}`);
}
