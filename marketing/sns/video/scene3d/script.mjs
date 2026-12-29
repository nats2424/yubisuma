// 台本（../../packs/2026-12-29-60sec-day.md と同じ文）。声とテロップは同じ文。at は見込みの秒、still は絵コンテで使う秒。
export const SHOTS = [
  { at: 0.0, still: 1.6, core: '①', text: '朝9時。おばあちゃんが、\n*60秒ぴったり*に挑戦' },
  { at: 3.4, still: 5.0, core: '①', text: '1回1分。\n*何時に*出ると思う？' },
  { at: 6.0, still: 8.6, core: '②', text: '100回で、10時40分。\n出るのは*約7人に1人*' },
  { at: 10.4, still: 12.2, core: '②', text: 'お昼になっても、\nまだ*約4人に1人*' },
  { at: 13.3, still: 15.8, core: '③', text: 'シミュレーションでは、\n*470回*までで半数の目安' },
  { at: 17.5, still: 19.4, core: '③', text: '*約8時間*。\nもう、日が暮れました' },
  { at: 20.7, still: 22.9, core: '④', text: '*3秒*ぴったりなら、\n44回までで半数' },
  { at: 24.0, still: 25.8, core: '④', text: 'たったの*約2分*。\nお茶も、まだ熱い' },
  { at: 27.2, still: 28.4, core: '⑤', text: '*3.00秒*、\nぴったり！' },
  { at: 29.2, still: 30.2, core: '⑤', text: 'あなたは、\n*何回*で出る？' },
  { at: 31.0, still: 32.2, core: '締め', cta: true, text: '*チャンネル名*を押して、\nリンクからどうぞ' },
  { at: 33.2, still: 34.2, core: '締め', text: '登録なし、\n*無料*で遊べます' },
];
export const CTA = { youtube: SHOTS.find((s) => s.cta).text, instagram: '*プロフィール*の、\nリンクからどうぞ' };
export const END = 35.2;
/** 見本の動画に使う範囲 */
export const TEST = { from: 0, to: END };
