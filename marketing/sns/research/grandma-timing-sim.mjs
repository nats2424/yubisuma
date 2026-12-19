// 「3秒ぴったり！」で 0.00 秒を出すまでの挑戦回数シミュレーション（Issue #24）
// 実行: node marketing/sns/research/grandma-timing-sim.mjs
// 乱数は固定シードの mulberry32（再現できるように。src の random() は使わない＝ゲーム本体のコードではないため）
//
// ゲームの判定（src/games/micro/brain.tsx）に合わせる：
//  - 表示 = (|tapped - 3000| / 1000).toFixed(2)。"0.00" になるのは |誤差| < 5ms（四捨五入の境目）
//  - tapped は「直近の描画フレームの経過時間」(hooks.ts の requestAnimationFrame)。つまり 60Hz なら 16.7ms 刻み
function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20261219);
const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());

const TARGET = 3000;
const erf = (x) => { // Abramowitz-Stegun 7.1.26
  const s = Math.sign(x); x = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * x);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return s * y;
};
const cdf = (z) => 0.5 * (1 + erf(z / Math.SQRT2));
// 1 回の成功率 p（誤差 ~ N(mu, sigma)、|誤差| < 5ms）
const pHit = (sigmaMs, muMs = 0) => cdf((5 - muMs) / sigmaMs) - cdf((-5 - muMs) / sigmaMs);
// 幾何分布の分位点：成功する確率が q になる最小の回数
const quantile = (p, q) => Math.ceil(Math.log(1 - q) / Math.log(1 - p));

// 1 人が成功するまでの回数をモンテカルロで測る。
// hz: 画面のリフレッシュレート（0 なら連続）。frameStale: 直近フレームの値を使う（実装どおり）
function attempts({ sigma, mu = 0, hz = 0, learn = 1, floor = 0 }) {
  for (let n = 1; n <= 5000; n++) {
    const s = Math.max(floor, sigma * Math.pow(learn, n - 1)); // learn<1: 回を重ねるごとにばらつきが減る
    let t = TARGET + mu + s * gauss(); // 本人が「今だ」と押した本当の時刻
    if (hz) {
      const dt = 1000 / hz;
      const phase = rnd() * dt; // フレームの位相は毎回ばらばら
      t = Math.floor((t - phase) / dt) * dt + phase; // 直近のフレーム時刻（最大 1 フレーム古い値）
    }
    if (Math.abs(t - TARGET) < 5) return n;
  }
  return 5000;
}
const pct = (arr, q) => arr[Math.min(arr.length - 1, Math.floor(q * arr.length))];
function summarize(opts, N = 20000) {
  const a = Array.from({ length: N }, () => attempts(opts)).sort((x, y) => x - y);
  return { p25: pct(a, 0.25), med: pct(a, 0.5), p75: pct(a, 0.75), p90: pct(a, 0.9), mean: +(a.reduce((s, v) => s + v, 0) / N).toFixed(1), first: +(a.filter((v) => v === 1).length / N * 100).toFixed(1) };
}

const SIGMAS = [120, 180, 250, 350];
console.log('## 1. 理論値（誤差が平均 0 の正規分布、毎回独立）');
console.log('σ(秒) | 1回の成功率 | 中央値 | 平均(=1/p) | 4人に1人(25%) | 9割の人(90%) | 5回以内 | 10回以内');
for (const s of SIGMAS) {
  const p = pHit(s);
  console.log([s / 1000, (p * 100).toFixed(2) + '%', quantile(p, 0.5), (1 / p).toFixed(1), quantile(p, 0.25), quantile(p, 0.9), ((1 - (1 - p) ** 5) * 100).toFixed(1) + '%', ((1 - (1 - p) ** 10) * 100).toFixed(1) + '%'].join(' | '));
}

console.log('\n## 2. モンテカルロ（2 万人・固定シード）で理論値を確かめる（連続時間・平均 0）');
for (const s of SIGMAS) console.log('σ=' + s / 1000, JSON.stringify(summarize({ sigma: s })));

console.log('\n## 3. 実装の再現：60Hz の描画フレームに量子化（直近フレームの値を使う＝平均 約 8ms 古い）');
for (const s of SIGMAS) console.log('σ=' + s / 1000, JSON.stringify(summarize({ sigma: s, hz: 60 })));

console.log('\n## 4. 感度：平均のずれ（早押し/遅押しの癖）。σ=0.18 のとき');
for (const mu of [0, 50, 100, 200, 300]) console.log('mu=' + mu + 'ms', '成功率 ' + (pHit(180, mu) * 100).toFixed(2) + '%', '中央値', quantile(pHit(180, mu), 0.5));
console.log('（フレーム遅れ+入力遅延で +10〜50ms 程度の遅れは普通に出る。本人が結果の ± 表示を見て直せば 0 に近づく）');

console.log('\n## 5. 感度：学習（結果の「+0.12秒」を見て上達する）。σ0=0.25、1 回ごとに ×0.98、下限 σ=0.12');
console.log('learn=1.00（上達なし）', JSON.stringify(summarize({ sigma: 250 })));
console.log('learn=0.98', JSON.stringify(summarize({ sigma: 250, learn: 0.98, floor: 120 })));
console.log('learn=0.95', JSON.stringify(summarize({ sigma: 250, learn: 0.95, floor: 120 })));

console.log('\n## 6. 判定の幅の感度：σ=0.18 で「0.00 秒」を±5ms でなく ±10ms（"0.01" まで許す）にした場合');
for (const w of [5, 10, 25]) {
  const p = cdf(w / 180) - cdf(-w / 180);
  console.log('±' + w + 'ms', (p * 100).toFixed(2) + '%', '中央値', quantile(p, 0.5));
}
