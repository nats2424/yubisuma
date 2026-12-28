// 台本（../../packs/2026-12-28-60sec-tower.md と同じ文）。声とテロップは同じ文。at は見込みの秒、still は絵コンテで使う秒。
export const SHOTS = [
  { at: 0.0, still: 2.0, core: '①', text: '3秒ぴったりに挑むたび、\n*スマホを1台*積みます' },
  { at: 3.3, still: 6.4, core: '①', text: 'シミュレーションでは、\n*44台*までに半数が成功' },
  { at: 7.0, still: 8.2, core: '①', text: '高さは、\n*約35センチ*' },
  { at: 8.8, still: 9.5, core: '②', text: 'じゃあ、\n*60秒*ぴったりなら？' },
  { at: 10.6, still: 11.6, core: '③', text: '100台でも、成功は\n*約7人に1人*' },
  { at: 13.2, still: 14.2, core: '③', text: '*ドア*を越えて' },
  { at: 14.9, still: 16.5, core: '③', text: '*バスケのゴール*も\n越えて' },
  { at: 17.1, still: 18.7, core: '③', text: '*470台*までで、\nやっと半数の目安' },
  { at: 20.0, still: 22.0, core: '④', text: '高さは約3.7メートル。\n3秒の、*約10倍*' },
  { at: 23.8, still: 25.7, core: '⑤', text: '3秒なら、\n*届きそう*' },
  { at: 26.0, still: 26.8, core: '⑤', text: '*3.00秒*、\nぴったり！' },
  { at: 28.0, still: 29.0, core: '⑤', text: 'あなたは、\n*何台目*で出る？' },
  { at: 30.2, still: 31.2, core: '締め', cta: true, text: '*チャンネル名*を押して、\nリンクからどうぞ' },
  { at: 32.4, still: 33.4, core: '締め', text: '登録なし、\n*無料*で遊べます' },
];
export const CTA = { youtube: SHOTS.find((s) => s.cta).text, instagram: '*プロフィール*の、\nリンクからどうぞ' };
/** 3D の見た目を確かめる動画に使う範囲 */
export const TEST = { from: 8.8, to: 23.0 };
