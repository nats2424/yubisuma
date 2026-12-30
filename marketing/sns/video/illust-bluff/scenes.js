// ブラフゲーム「プチプチは、もともと何として作られた？」の全カットの絵（Issue #95）。
// ../illust-majority/scene.html の人物・こたつ・動きの部品をそのまま使い、場面だけを足す（render.mjs が、あちらのページを開いたあとに読み込む）。
// 主役は実際のゲーム画面（record-bluff.mjs の録画）。切り出し・拡大だけにして、画面の中には何も描き足さない。
// 4 人のイラストは画面の下に小さく置く（名前が結果画面の名前と結びつくように）。テロップは上（y 190〜490）
const ROW_X = [135, 377, 619, 861];
/** 録画（360×1240 の座標）の top から下を、枠いっぱいに見せる。左右はアプリの余白 10 を落とす */
function game(rec, at, { top, h, y = 545, x = 70, w = 850 }) {
  const n = Math.max(1, Math.min(window.FRAMES[rec], Math.floor(at * 25) + 1)), k = w / 340, r = 40, id = `scr${clipNo++}`;
  return `<rect x="${x + 2}" y="${y + 4}" width="${w + 28}" height="${h + 28}" rx="${r + 14}" fill="${INK}"/><rect x="${x - 14}" y="${y - 14}" width="${w + 28}" height="${h + 28}" rx="${r + 14}" fill="${INK}"/>`
    + `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/></clipPath><g clip-path="url(#${id})"><image href="${window.REC}/${rec}/${String(n).padStart(5, '0')}.jpg" x="${x - 10 * k}" y="${y - top * k}" width="${360 * k}" height="${1240 * k}"/></g>`;
}
/** 画面の下に並ぶ 4 人。each(who, i) で顔つきと高さを変える */
const four = (y, each) => WHO.map((w, i) => { const { dy = 0, hold = false, ...o } = each(w, i); return (hold ? holder(w, ROW_X[i], y + dy, 0.74, o) : person({ who: w, x: ROW_X[i], y: y + dy, s: 0.74, ...o })); }).join('')
  + kotatsu(1490) + WHO.map((w, i) => tag(w, ROW_X[i], 1622, 48)).join('');
const check = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${Math.max(0.01, k)})"><circle r="36" fill="#1f9e6e" ${st(8)}/><path d="M-15 1 L-4 13 L17 -12" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></g>`;

// 録画の中で、画面が実際に変わった秒（25fps のコマを見て測った。撮り直したら測り直す）
const VOTE = 3.8, REVEAL = 13.0; // 投票画面・答え合わせが出た
const WROTE = [1.52, 2.64, 3.52, Infinity]; // 「あと◯人が書いています」が減った（最後の 1 人で投票画面に変わる）
Object.assign(SCENES, {
  // ①：問題の空欄。4 人が嘘を書き終わるたびに「あと◯人」が減る
  'q': (t) => {
    const rec = VOTE - 3.16 + t;
    return plain('#ffe3a3') + four(1230, (w, i) => {
      const d = rec - WROTE[i], done = d > 0;
      return { hold: true, dy: done ? -16 * Math.exp(-d * 5) : 0, eyes: blink(t, 0.5 + i * 0.4), look: done ? [0, -0.6] : [0, 0.9], mouth: done ? 'smile' : 'hmm', brow: done ? 'up' : 'calm' };
    }) + WHO.map((w, i) => (rec > WROTE[i] ? check(ROW_X[i] + 78, 1150, back(rec, WROTE[i], WROTE[i] + 0.25)) : '')).join('') + game('watch', Math.min(rec, VOTE - 0.12), { top: 143, h: 525 });
  },
  // ②③：5 つの答え。「どれだと思う？」のあとは、残り 3 秒を帯で見せる（投票の数「◯/4人」は実際の表示）
  'vote': (t) => {
    const p = ease(t, 3.0, 3.6), left = 1 - clamp((t - 4.4) / 3);
    return plain('#fff4e0') + game('watch', VOTE + 0.02 + t, { top: lerp(206, 268, p), h: 1035 })
      + (t > 4.2 && left > 0 ? `<rect x="215" y="396" width="560" height="50" rx="25" fill="#fff" ${st(9)}/><rect x="224" y="405" width="${Math.max(0, 542 * left)}" height="32" rx="16" fill="#ff5c39"/>` : '');
  },
  // ④：本当の答え。だまされた 3 人は驚き、見ぬいたハルだけ笑う（録画の投票の結果のまま）
  'answer': (t) => {
    const k = back(t, 0.15, 0.5);
    return rays('#8fdcc0', '#a3e6cd', t) + four(1255, (w) => (w === 'haru'
      ? { eyes: 'happy', mouth: 'open', brow: 'up', dy: -Math.abs(wave(t, 1.6)) * 22 * k }
      : { eyes: 'wide', mouth: 'oh', brow: 'worry', look: [0, -0.8], dy: -20 * k })) + game('watch', REVEAL + 0.05 + t, { top: 200, h: 575 });
  },
  // ⑤：「4人中3人がだまされた！」→ 誰の嘘に誰がだまされたか → 見ぬいた人・だれもだまされなかった嘘（出る順はゲームのまま）。
  // 枠の下端は、いつも内容の切れ目（543・760・891）に置く。固定の高さだと、まだ何も出ていない白い所や、途中で切れた文字が写るため（もちのレビュー）
  'fooled': (t) => {
    const list = ease(t, 0.6, 0.95), after = ease(t, 2.2, 2.7); // after は「だましたのは、ユウとハル」に変わるところ
    const top = lerp(lerp(262, 432, list), 539, after), bottom = lerp(lerp(543, 760, list), 891, after);
    // 人数が出そろってから嘘の一覧が出るまでの、何も変わらない間（約 0.4 秒）だけ録画を飛ばす
    return plain('#ffd3e4') + game('watch', REVEAL + 0.75 + t + (t < 0.63 ? 0 : 0.4), { top, h: (bottom - top) * 2.5 });
  },
  // ⑥：得点の柱（黄＝見ぬいた、桃＝だました）
  'score': (t) => plain('#fff4e0') + four(1235, (w, i) => (w === 'haru' || w === 'yu'
    ? { eyes: 'happy', mouth: 'open', brow: 'up', dy: -Math.abs(wave(t, 1.2, i * 0.2)) * 18 }
    : { eyes: blink(t, 0.9), mouth: 'hmm', brow: 'worry', look: [i === 1 ? -0.8 : 0.8, 0] })) + game('watch', REVEAL + 3.5 + t, { top: 893, h: 512 }),
  // ⑥の名前：同じ画面の頭（「ブラフゲーム」の見出し）
  'name': (t) => plain('#fff4e0') + game('watch', REVEAL + 5.9 + t, { top: lerp(150, 78, ease(t, 0, 0.45)), h: 1000 }),
  // ⑦：部屋に友達が入ってくる（スタート（3人）→（4人））
  'together': (t) => plain('#ffe08a') + game('lobby', 1.2 + Math.max(0, t - 0.95), { top: lerp(80, 446, ease(t, 0.55, 1.1)), h: 960 }),
});
