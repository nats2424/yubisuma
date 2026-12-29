// 台本（../../packs/2026-12-29-60sec-day.md と同じ文）。声とテロップは同じ文。at は動画の秒（声の長さ＋約0.3秒の間）。
// 24コマ/秒の切れ目にそろえるため、at は「コマ数 / 24」で書く。
// scene は、scene.mjs の動きの中での秒。声を作り直して長さが変わったら at だけを直せばよい（動きの速さは sceneTime が合わせる）。still は絵コンテで使う scene の秒。
export const SHOTS = [
  { at: 0, scene: 0.0, still: 1.6, core: '①', text: '朝9時。おばあちゃんが、\n*60秒ぴったり*に挑戦' },
  { at: 94 / 24, scene: 3.4, still: 5.0, core: '①', text: '1回1分。\n*何時に*出ると思う？' },
  { at: 157 / 24, scene: 6.0, still: 8.6, core: '②', text: '100回で、10時40分。\n出るのは*約7人に1人*' },
  { at: 250 / 24, scene: 10.4, still: 12.2, core: '②', text: 'お昼になっても、\nまだ*約4人に1人*' },
  { at: 313 / 24, scene: 13.3, still: 15.8, core: '③', text: 'シミュレーションでは、\n*470回*までで半数の目安' },
  { at: 406 / 24, scene: 17.5, still: 19.4, core: '③', text: '*約8時間*。\nもう、日が暮れました' },
  { at: 472 / 24, scene: 20.7, still: 22.9, core: '④', text: '*3秒*ぴったりなら、\n44回までで半数' },
  { at: 550 / 24, scene: 24.0, still: 25.8, core: '④', text: 'たったの*約2分*。\nお茶も、まだ熱い' },
  { at: 622 / 24, scene: 27.2, still: 28.4, core: '⑤', text: '*3.00秒*、\nぴったり！' },
  { at: 676 / 24, scene: 29.2, still: 30.2, core: '⑤', text: 'あなたは、\n*何回*で出る？' },
  { at: 724 / 24, scene: 31.0, still: 32.2, core: '締め', cta: true, text: '*チャンネル名*を押して、\nリンクからどうぞ' },
  { at: 787 / 24, scene: 33.2, still: 34.2, core: '締め', text: '登録なし、\n*無料*で遊べます' },
];
export const CTA = { youtube: SHOTS.find((s) => s.cta).text, instagram: '*プロフィール*の、\nリンクからどうぞ' };
export const END = 844 / 24;
const SCENE_END = 35.2;
/** 動画の秒 → 場面の秒。文と文の間を等速でつなぐ */
export function sceneTime(t) {
  const i = SHOTS.findLastIndex((s) => s.at <= t), a = SHOTS[i], b = SHOTS[i + 1] ?? { at: END, scene: SCENE_END };
  return a.scene + (b.scene - a.scene) * (t - a.at) / (b.at - a.at);
}
/** 本番の素材の切れ目。締めの案内（cta）だけが YouTube と Instagram で違うので、そこだけ 2 通り描く */
export const PARTS = [
  { name: 'main', from: 0, to: SHOTS[10].at, sns: 'youtube' },
  { name: 'cta-yt', from: SHOTS[10].at, to: SHOTS[11].at, sns: 'youtube' },
  { name: 'cta-ig', from: SHOTS[10].at, to: SHOTS[11].at, sns: 'instagram' },
  { name: 'end', from: SHOTS[11].at, to: END, sns: 'youtube' },
];
/** 見本の動画に使う範囲 */
export const TEST = { from: 0, to: END };
