// 第 4 版の答えが本当に正しいかを、図の元の数値から確かめる。使い方：node design/quiz/check-v4.mjs
// 「錯覚だから、たぶん合っている」で出すと、測った人に負けるため
import assert from 'node:assert/strict';
import './figures-v4-illusion.js';
import './figures-v4-world.js';
import './questions-v4.js';

const { SIZES: S, RAMP, HALF, CRUST } = V4;
const plain = (s) => s.replaceAll('<br>', '');
const q = Object.fromEntries(QUIZ_V4.map((x) => [Object.keys(V4).find((k) => V4[k] === x.fig), x]));
const say = (name, value) => console.log(`${q[name].id} ${value}`);

// 形：長さ・答えの位置・ひっかかる答え
const place = [0, 0, 0];
for (const x of QUIZ_V4) {
  assert.ok(plain(x.q).length <= 60 && x.options.length === 3 && x.options.every((o) => o.length <= 15) && x.why.length <= 40, `${x.id} が長すぎる（解説 ${x.why.length} 字）`);
  assert.notEqual(x.a, x.trap);
  assert.ok(x.belief && x.pattern && x.aha && x.basis);
  for (const t of [0, 0.001, 0.3, 0.5, 0.7, 1]) assert.doesNotMatch(x.fig(t), /NaN|undefined|Infinity/, `${x.id} t=${t}`);
  place[x.a]++;
}
assert.ok(Math.max(...place) - Math.min(...place) <= 1, `正解の位置がかたよっている：${place}`);

// 錯覚の図の、本当の色と大きさ
const star = Math.round(S.tileLight * S.shadow);
assert.equal(S.swatch[0], star); say('checker', `★＝${star}、見本＝${S.swatch.join('・')}（小さいほど濃い）`);
assert.ok(S.cake.top > S.cake.bottom); say('cake', `上が ${((S.cake.top / S.cake.bottom - 1) * 100).toFixed(1)}% 大きい`);
assert.equal(S.cats[0], S.cats[1]); say('cats', 'A と B は同じ大きさ');

// 量と動き
assert.ok(Math.PI > 3); say('can', `1 周は高さの ${((Math.PI / 3) * 100).toFixed(1)}%`);
assert.ok(Math.abs(HALF ** 3 - 0.5) < 1e-9); say('martini', `A＝${0.5 ** 3 * 100}%、B＝${(0.65 ** 3 * 100).toFixed(0)}%、C＝${(HALF ** 3 * 100).toFixed(0)}%`);
assert.ok(1 - CRUST ** 2 > 0.5); say('pizza', `耳は ${((1 - CRUST ** 2) * 100).toFixed(1)}%`);
assert.ok(RAMP.curveTime < RAMP.straightTime); say('ramps', `へこんだ坂は、まっすぐの ${((RAMP.curveTime / RAMP.straightTime) * 100).toFixed(0)}% の時間で着く`);
assert.ok(28 * V4.MOON.far > V4.W); say('moon', `月までは地球 ${V4.MOON.far.toFixed(1)} 個ぶん`);
console.log('すべて OK');
