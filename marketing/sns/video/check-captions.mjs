// テロップの読みやすさを、書き出した mp4 の画面から測る（基準は README「テロップの読みやすさの基準」）。
// 使い方: node check-captions.mjs <設定.json> [結果.json]   （先に edit.mjs で書き出しておく）
//
// 同じ設定をテロップなしで書き出し、完成品と 1 コマずつ比べて「文字の画素」と「その下にあった背景の画素」を取り出す。
// 設定の色ではなく画面の実際の色で WCAG のコントラスト比を出すので、柄・光・圧縮の影響も入る。
// 1 つでも基準に届かなければ終了コード 1。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const [cfgPath, report] = process.argv.slice(2);
if (!cfgPath) { console.error('使い方: node check-captions.mjs <設定.json> [結果.json]'); process.exit(2); }
const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
const movie = path.resolve(path.dirname(cfgPath), cfg.output);
const [W, H] = cfg.size ?? [720, 1280];
let FFMPEG = process.env.FFMPEG;
for (const base of [here, '/tmp/tools']) { if (!FFMPEG) try { FFMPEG = createRequire(path.join(base, 'x.js'))('ffmpeg-static'); } catch { /* 次へ */ } }
FFMPEG ??= 'ffmpeg';
const MIN_RATIO = 4.5, MIN_PX = 64;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sukima-check-'));
const plain = path.join(tmp, 'plain.mp4');
const r = spawnSync(process.execPath, [path.join(here, 'edit.mjs'), cfgPath, plain], { env: { ...process.env, NOCAP: '1', CAPTIONS_OUT: path.join(tmp, 'captions.json') }, encoding: 'utf8' });
if (r.status !== 0) { console.error(r.stderr); process.exit(1); }
const captions = JSON.parse(fs.readFileSync(path.join(tmp, 'captions.json'), 'utf8')); // 設定のテロップ＋締めのテロップ

const grab = (file, t) => {
  const x = spawnSync(FFMPEG, ['-loglevel', 'error', '-ss', t.toFixed(3), '-i', file, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: W * H * 4 });
  if (x.stdout.length !== W * H * 3) throw new Error(`${file} の ${t} 秒のコマを取り出せない`);
  return x.stdout;
};
// WCAG 2.x の相対輝度とコントラスト比
const lin = Array.from({ length: 256 }, (_, v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
const lum = (b, i) => 0.2126 * lin[b[i]] + 0.7152 * lin[b[i + 1]] + 0.0722 * lin[b[i + 2]];
const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const pick = (sorted, p) => sorted[Math.floor(p * (sorted.length - 1))];
const near = (b, i, c) => Math.max(Math.abs(b[i] - c[0]), Math.abs(b[i + 1] - c[1]), Math.abs(b[i + 2] - c[2])) < 48;
const WHITE = [255, 255, 255], NAVY = [11, 27, 77];

const rows = [];
let ng = 0;
for (const c of captions) {
  const [fill, edge] = c.tone === 'dark' ? [NAVY, WHITE] : [WHITE, NAVY];
  // 出始め・途中・終わりを見る（場面が切り替わったり、背景が動いたりするため）
  const from = c.at + (c.reveal ?? 0) + 0.08, to = c.at + c.dur - 0.08;
  const res = { text: c.text.replace(/[*|]/g, ''), tone: c.tone ?? 'light', bg: Infinity, bgMedian: Infinity, edge: Infinity, px: 0, left: W, right: 0 };
  for (let k = 0; k < 5; k++) {
    const t = from + ((to - from) * k) / 4, a = grab(movie, t), b = grab(plain, t);
    const fills = [], edges = [], under = [], cols = new Uint16Array(W);
    // 上下に 2 つのテロップが同時に出ることがあるので、自分の段だけを見る
    const [y0, y1] = c.pos === 'top' ? [0, Math.round(H * 0.32)] : [Math.round(H * 0.62), H];
    for (let y = y0; y < y1; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 3;
      if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) < 90) continue; // 90 未満は圧縮のにじみ
      under.push(lum(b, i));
      if (near(a, i, fill)) { fills.push(lum(a, i)); cols[x]++; } else if (near(a, i, edge)) edges.push(lum(a, i));
    }
    if (fills.length < 500) throw new Error(`テロップが見つからない: ${res.text}（${t.toFixed(2)} 秒）`);
    // 文字の左右の端（にじみの点を拾わないよう、縦に 8 画素以上ある列だけ）
    cols.forEach((n, x) => { if (n >= 8) { res.left = Math.min(res.left, x); res.right = Math.max(res.right, x); } });
    for (const s of [fills, edges, under]) s.sort((p, q) => p - q);
    const f = pick(fills, 0.5), vs = under.map((u) => ratio(f, u)).sort((p, q) => p - q);
    // 最悪値は下から 1%。0% だと圧縮で出た 1 画素のにじみに引っぱられる
    res.bg = Math.min(res.bg, pick(vs, 0.01)); res.bgMedian = Math.min(res.bgMedian, pick(vs, 0.5));
    // 白い縁が明るい背景と同じ色のときは差分に出ないので、縁の画素が少なければ背景との比だけで判定する
    if (edges.length > 500) res.edge = Math.min(res.edge, ratio(f, pick(edges, 0.5)));
  }
  res.px = captionPx(c);
  const ok = res.bg >= MIN_RATIO && res.edge >= MIN_RATIO && res.px >= MIN_PX;
  if (!ok) ng++;
  rows.push({ at: c.at, ...res, edge: res.edge === Infinity ? null : res.edge, ok });
  console.log(`${ok ? '○' : '×'} ${c.at.toFixed(2)}秒 ${res.px}px（390幅で${(res.px * 390 / 1080).toFixed(1)}） 背景との比 最悪${res.bg.toFixed(1)}・中央${res.bgMedian.toFixed(1)}／縁との比 ${res.edge === Infinity ? '—（縁が背景に溶けている）' : res.edge.toFixed(1)}  x=${res.left}〜${res.right}  ${res.text.replace('\n', '／')}`);
}
/** edit.mjs が決めた文字の実寸。edit.mjs の出力（NOCAP でも計算はする）から受け取る */
function captionPx(c) {
  const line = r.stdout.split('\n').find((l) => l.startsWith(`テロップ ${captions.indexOf(c)}:`));
  return Number(/ (\d+)px/.exec(line)[1]);
}
fs.rmSync(tmp, { recursive: true, force: true });
if (report) fs.writeFileSync(report, `${JSON.stringify(rows, null, 2)}\n`);
console.log(ng ? `基準に届かないテロップ：${ng} 枚` : `全 ${rows.length} 枚が基準を満たした（${MIN_RATIO}:1 以上・${MIN_PX}px 以上）`);
process.exit(ng ? 1 : 0);
