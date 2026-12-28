// 「3秒・5秒・60秒ぴったり」で 0.00 秒が出るまでの回数の比較（Issue #71）
// 実行: node marketing/sns/research/timing-length-sim.mjs
//
// 前回（grandma-timing-sim.mjs）との違いは、ばらつきを「秒」ではなく「狙う長さに対する割合（CV）」で置くこと。
// 長さが変わるとばらつきの秒数も変わるので、割合で置かないと比べられない。割合の出どころは 2026-12-grandpa-60sec.md §2。
// 判定はゲームと同じ：|誤差| < 5ms で「0.00」。60 秒・5 秒はゲームにないので、同じ判定だと仮定した計算。

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20261228);
const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());

// 誤差の幅（±5ms）がばらつきよりずっと小さいので、正規分布の山の高さ × 幅 10ms で十分正確（モンテカルロで確かめる）
const pHit = (sigmaMs) => 10 / (sigmaMs * Math.sqrt(2 * Math.PI));
const median = (p) => Math.ceil(Math.log(0.5) / Math.log(1 - p));
const within = (p, n) => 1 - (1 - p) ** n;

function monteCarlo(sigmaMs, people = 20000) {
  const a = Array.from({ length: people }, () => {
    let n = 1;
    while (Math.abs(sigmaMs * gauss()) >= 5) n++;
    return n;
  }).sort((x, y) => x - y);
  return a[people / 2];
}

const CASES = [
  ['3秒　前回の値（0.25秒）', 3, 0.25 / 3],
  ['3秒　数えながら（図の2秒と4秒の間）', 3, 0.076],
  ['5秒　数えながら（図の4秒と8秒の間）', 5, 0.061],
  ['60秒 数えながら（図の8〜32秒と同じ割合）★採用', 60, 0.045],
  ['60秒 1秒ごとのずれが打ち消し合うだけの場合（下の端）', 60, 0.14 / Math.sqrt(60)],
  ['60秒 数えない・ばらつき小', 60, 0.1],
  ['60秒 数えない・ばらつき大（上の端）', 60, 0.16],
  ['60秒 3秒と同じ割合のまま', 60, 0.25 / 3],
];
console.log('条件 | ばらつき(秒) | 1回の成功率 | 半数が出る回数 | 乱数で確認 | 押している時間の合計');
for (const [name, sec, cv] of CASES) {
  const sigma = sec * 1000 * cv, p = pHit(sigma), m = median(p);
  const total = (m * sec) / 60;
  console.log([name, (sigma / 1000).toFixed(2), `${(p * 100).toFixed(2)}%`, m, monteCarlo(sigma), total < 60 ? `${total.toFixed(1)}分` : `${(total / 60).toFixed(1)}時間`].join(' | '));
}
const p60 = pHit(60000 * 0.045);
console.log(`\n60秒（採用）で、n 回目までに出る人の割合：${[1, 44, 100, 200, 300, 470].map((n) => `${n}回 ${(within(p60, n) * 100).toFixed(1)}%`).join('・')}`);
console.log(`60秒 ÷ 3秒 の倍率：${(median(p60) / median(pHit(250))).toFixed(1)} 倍（1回の成功率 ${(p60 * 100).toFixed(2)}% と ${(pHit(250) * 100).toFixed(2)}%）`);
