// ひとり用チャレンジ（#/practice）を、自動プレイヤーが最初からゲームオーバーまで通しで遊び、画面をそのまま録画する（12/31 の動画の素材。Issue #66）。
// 使い方: node record-solo.mjs <出力フォルダ> <回の番号 …>     例: node record-solo.mjs /tmp/solo 1 2 3 4 5
//   dev サーバー（http://localhost:5173）と仮想画面が動いていること：Xvfb :77 -screen 0 1700x2400x24
//   ffmpeg は x11grab 付き（apt の ffmpeg）。日本語フォント fonts-noto-cjk も要る
// 出力: run-<番号>.mp4（1080×1920・30fps・実時間）と run-<番号>.json（ステージごとの秒・種類・成否・残りライフ・タップした場所、最後の記録）
//
// 記録（何ステージ クリア）は、ゲーム自身が出した結果だけを使う。画面も判定も書き換えない。
// 自動プレイヤーは答えを知っていても、下の HUMAN の「気づくまでの時間・指の速さ・ぶれ」を通してしか操作しない。
// 失敗はその結果として起きる（失敗する場所は決めていない）。人が遊んだ記録ではないので、概要欄に自動操作と書く。
// 連続スクリーンショット（screencast.mjs）は速い動きがカクつくので、仮想画面を ffmpeg で直接撮る
import { chromium } from '/tmp/tools/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const out = path.resolve(process.argv[2] ?? '/tmp/solo');
const runs = process.argv.slice(3).map(Number);
if (!runs.length) { console.error('使い方: node record-solo.mjs <出力フォルダ> <回の番号 …>'); process.exit(2); }
const BASE = process.env.BASE ?? 'http://localhost:5173/';
const DISPLAY = process.env.DISPLAY_NO ?? ':77';
fs.mkdirSync(out, { recursive: true });

// 自動プレイヤーの腕前（ms。[中心, ぶれ]）。録画の前に決め、結果を見て回ごとに変えない
const HUMAN = {
  react: [380, 70], // 的が出てから押すまで
  tapGap: [135, 20], // 連打の間隔
  color: [720, 160], // 文字の色を見て選ぶまで（1 問）
  colorSlip: 0.05, // つい字を読む割合
  math: [1450, 380], // 暗算 1 問
  mathSlip: 0.08,
  odd: [2300, 800], // 25 個から違う 1 つを見つけるまで
  count: [900, 200], // 数えた数を選ぶまで
  countSlip: 0.06, // 9 個以上のときに 1 つ数え間違える割合は、これの 4 倍
  stop: [0, 45], // 狙った瞬間からのずれ
  timing: [0, 170], // 3 秒の感覚のずれ
  eye: 170, // よけろ：見てから指が動くまで
  finger: 0.13, // よけろ：指の速さ（% / ms）
};

function play({ HUMAN: H, seed }) {
  let a = seed >>> 0;
  const rnd = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const g = ([m, s]) => m + s * Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
  const log = (window.__log = { stages: [], taps: [], over: null });
  const $ = (q) => document.querySelector(q);
  const tap = (el, x, y) => {
    const r = el.getBoundingClientRect();
    const cx = x ?? r.left + r.width * (0.5 + (rnd() - 0.5) * 0.2), cy = y ?? r.top + r.height * (0.5 + (rnd() - 0.5) * 0.2);
    log.taps.push({ at: Date.now(), x: cx, y: cy });
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: cx, clientY: cy, pointerType: 'touch' }));
  };
  let cur = null, s = {};
  const brains = {
    '連打！': (t) => { if (t >= (s.next ??= g(H.react))) { tap($('.mash-button')); s.next = t + g(H.tapGap); } },
    '止めろ！': (t) => {
      if (s.done) return;
      const z = $('.stop-zone'), pos = parseFloat($('.stop-needle').style.left), mid = parseFloat(z.style.left) + parseFloat(z.style.width) / 2;
      // 針の速さを見て、ゾーンの真ん中に来る瞬間を読む。1 往復は眺めてから狙う
      const v = s.p === undefined ? 0 : (pos - s.p) / (t - s.t); s.p = pos; s.t = t;
      if (s.fire !== undefined) { if (t >= s.fire) { s.done = true; tap($('.micro-stage')); } return; }
      const eta = v ? (mid - pos) / v : -1;
      if (t > 900 && eta > 150 && eta < 260) s.fire = t + eta + g(H.stop);
    },
    'タッチ！': (t) => {
      const seen = (s.seen ??= new Map());
      for (const el of document.querySelectorAll('.whack-target')) if (!seen.has(el)) seen.set(el, t + g(H.react));
      for (const [el, at] of seen) if (at !== null && t >= at && t >= (s.free ?? 0)) { if (el.isConnected) { tap(el); s.free = t + 170; } seen.set(el, null); }
    },
    'よけろ！': (t) => {
      const st = $('.micro-stage'); if ($('.dodger').classList.contains('hit')) return;
      // 少し前に見えていた岩だけを頼りに動く
      const hist = (s.hist ??= []); hist.push({ t, r: [...document.querySelectorAll('.rock')].map((e) => ({ x: parseFloat(e.style.left), y: parseFloat(e.style.top) })) });
      while (hist.length > 1 && hist[1].t <= t - H.eye) hist.shift();
      const rocks = hist[0].r.filter((r) => r.y > 15 && r.y < 88); s.x ??= 50;
      const cost = (x) => rocks.reduce((c, r) => c + (Math.abs(r.x - x) < 11 ? r.y * r.y : 0), 0) + Math.abs(x - s.x) * 12 + Math.abs(x - 50) * 4;
      let best = s.x; for (let x = 6; x <= 94; x += 2) if (cost(x) < cost(best) - 1) best = x;
      const step = H.finger * (t - (s.t ?? t)); s.t = t;
      const nx = Math.abs(best - s.x) <= step ? best : s.x + Math.sign(best - s.x) * step;
      if (nx !== s.x || !s.sent) {
        s.x = nx; s.sent = true; const r = st.getBoundingClientRect(), cx = r.left + (r.width * nx) / 100, cy = r.top + r.height * 0.93;
        log.taps.push({ at: Date.now(), x: cx, y: cy, drag: true });
        st.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: cx, clientY: cy, pointerType: 'touch' }));
      }
    },
    'ふくらませろ！': (t) => {
      s.goal ??= 10 + Math.floor(rnd() * 5); s.n ??= 0;
      if (s.done || t < (s.next ??= g(H.react))) return;
      if (s.n < s.goal) { tap($('.balloon')); s.n++; s.next = t + g(H.tapGap) + (s.n >= 9 ? 120 : 0); if (s.n === s.goal) s.next = t + g(H.react); }
      else { s.done = true; const b = [...document.querySelectorAll('.micro-stage .btn')][0]; if (!b.disabled) tap(b); }
    },
    'かぞえろ！': (t) => {
      const dots = document.querySelectorAll('.count-dot').length; if (dots) s.n = dots;
      const bs = [...document.querySelectorAll('.micro-stage .choice')]; if (!bs.length || s.done) return;
      if (t < (s.at ??= t + g(H.count))) return;
      s.done = true; const slip = rnd() < H.countSlip * (s.n >= 9 ? 4 : 1);
      tap(slip ? bs.find((b) => Math.abs(Number(b.textContent) - s.n) === 1) : bs.find((b) => Number(b.textContent) === s.n));
    },
    '文字の色は？': (t) => {
      if (t < (s.next ??= g([H.color[0] + 250, H.color[1]]))) return;
      const w = $('.color-word'), bs = [...document.querySelectorAll('.color-buttons button')], names = ['あか', 'あお', 'みどり', 'きいろ'];
      tap(rnd() < H.colorSlip ? bs[names.indexOf(w.textContent)] : bs.find((b) => b.style.backgroundColor === w.style.color)); s.next = t + g(H.color);
    },
    '計算！': (t) => {
      if (t < (s.next ??= g(H.math))) return;
      const [x, op, y] = $('.micro-stage .micro-big').textContent.split(' '), v = op === '+' ? +x + +y : op === '×' ? x * y : x - y;
      const bs = [...document.querySelectorAll('.micro-stage .choice')], ok = bs.find((b) => Number(b.textContent) === v), ng = bs.filter((b) => b !== ok);
      tap(rnd() < H.mathSlip ? ng[Math.floor(rnd() * ng.length)] : ok); s.next = t + g(H.math);
    },
    '仲間はずれ！': (t) => {
      if (s.done || t < (s.next ??= Math.max(600, g(H.odd)))) return;
      s.done = true; const bs = [...document.querySelectorAll('.odd-grid button')], c = {}; bs.forEach((b) => { c[b.textContent] = (c[b.textContent] ?? 0) + 1; });
      tap(bs.find((b) => c[b.textContent] === 1));
    },
    '3秒ぴったり！': (t) => { if (!s.done && t >= (s.at ??= 3000 + g(H.timing))) { s.done = true; tap($('.micro-stage')); } },
  };
  const lives = () => document.querySelectorAll('.heart:not(.lost)').length;
  const loop = () => {
    requestAnimationFrame(loop);
    if (log.over) return;
    const rec = $('.challenge-record');
    if (rec) { log.over = { at: Date.now(), cleared: Number(rec.firstChild.textContent), text: $('.challenge-over').innerText.split('\n').slice(0, 4) }; return; }
    const no = $('.stage-no'); if (!no) return;
    const n = Number(/STAGE (\d+)/.exec(no.textContent)[1]);
    if (cur?.n !== n) { cur = { n, title: $('.micro-title').textContent, label: $('.micro-label').textContent, introAt: Date.now(), lives: lives() }; s = {}; log.stages.push(cur); }
    if (!$('.micro-stage')) return;
    cur.playAt ??= Date.now();
    const v = $('.micro-verdict');
    if (v) { if (!cur.endAt) { cur.endAt = Date.now(); cur.ok = v.classList.contains('ok'); cur.livesAfter = lives(); } return; }
    brains[cur.title](Date.now() - cur.playAt);
  };
  requestAnimationFrame(loop);
}

for (const run of runs) {
  const seed = 1231 + run; // 出題の並びの種。回の番号から機械的に決める
  const b = await chromium.launch({ headless: false, executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium', env: { ...process.env, DISPLAY }, ignoreDefaultArgs: ['--enable-automation'],
    args: ['--no-sandbox', '--window-position=0,0', '--window-size=560,790', '--force-device-scale-factor=3', '--hide-scrollbars', '--test-type', '--disable-infobars'] });
  const p = await (await b.newContext({ viewport: null, locale: 'ja-JP' })).newPage();
  // ブラウザの窓は幅 500 より狭くできないので、ページだけをスマホの大きさ（360×640 の 3 倍）にして、そこだけを撮る
  const top = await p.evaluate(() => (outerHeight - innerHeight) * devicePixelRatio);
  await (await p.context().newCDPSession(p)).send('Emulation.setDeviceMetricsOverride', { width: 360, height: 640, deviceScaleFactor: 3, mobile: false });
  await p.goto(`${BASE}?rec=1&seed=${seed}#/practice`);
  await p.locator('.challenge-start').waitFor();
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(1200);
  const file = path.join(out, `run-${run}.mp4`);
  const ff = spawn(process.env.FFMPEG_X11 ?? 'ffmpeg', ['-hide_banner', '-y', '-f', 'x11grab', '-framerate', '30', '-video_size', '1080x1920', '-draw_mouse', '0', '-i', `${DISPLAY}+0,${top}`,
    '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '12', '-pix_fmt', 'yuv420p', '-g', '15', file], { stdio: ['pipe', 'ignore', 'pipe'] });
  let err = ''; ff.stderr.on('data', (d) => { err += d; });
  const closed = new Promise((r) => ff.on('close', r));
  while (!/start: [\d.]+/.test(err)) await p.waitForTimeout(50);
  const t0 = Number(/start: ([\d.]+)/.exec(err)[1]) * 1000; // 録画の 0 秒（時計の時刻）
  await p.waitForTimeout(1500);
  const box = await p.locator('.challenge-start').boundingBox();
  await p.evaluate(play, { HUMAN, seed: seed * 7919 });
  const startAt = Date.now();
  await p.locator('.challenge-start').click();
  await p.waitForFunction(() => window.__log.over, null, { timeout: 900000 });
  await p.waitForTimeout(3500);
  const log = await p.evaluate(() => window.__log);
  const layout = await p.evaluate(() => ({ w: innerWidth, h: innerHeight, dpr: devicePixelRatio }));
  ff.stdin.write('q'); await closed; await b.close();
  const sec = (ms) => (ms === undefined ? undefined : Number(((ms - t0) / 1000).toFixed(3)));
  const data = { run, seed, player: '自動操作', cleared: log.over.cleared, over: { ...log.over, at: sec(log.over.at) }, layout, start: { at: sec(startAt), x: box.x + box.width / 2, y: box.y + box.height / 2 },
    stages: log.stages.map((x) => ({ ...x, introAt: sec(x.introAt), playAt: sec(x.playAt), endAt: sec(x.endAt) })),
    taps: log.taps.map((x) => ({ ...x, at: sec(x.at), x: Number(x.x.toFixed(1)), y: Number(x.y.toFixed(1)) })) };
  fs.writeFileSync(path.join(out, `run-${run}.json`), `${JSON.stringify(data)}\n`);
  console.log(`${run} 回目: ${data.cleared} ステージ クリア（${data.stages.length} ステージ目で終了・${(data.over.at - data.start.at).toFixed(0)} 秒） ミス: ${data.stages.filter((x) => !x.ok).map((x) => `${x.n} ${x.title}`).join(' / ')}`);
}
