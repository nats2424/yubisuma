// 動画の芯：「どういう人の、どういう興味を、どう刺激するのか」が投稿パックに書けているかを確かめる（PO、2026-12-26）。
// 使い方: node core.mjs <設定.json>
//
// voice.mjs と edit.mjs も最初にこれを呼び、書けていなければ止まる。文書に「必須」と書くだけだと、急ぐときに飛ばしてしまうため。
// 芯は投稿パックだけに書く。設定には場所だけを持たせる（2 か所に書くと食い違うため）。
//   "pack": "../../../packs/2026-12-26-grandma-timing.md"
//   "pack": "../../../packs/week-03.md#S-3-1"   1 つのパックに動画が何本もあるとき。見出しに「動画の芯」と「S-3-1」の両方が入った節を読む
// 「もちのレビュー」が OK でないときも止まる。ゲームによってターゲットが変わるので、芯が合っているかを人が確かめてから作るため（PO、2026-12-26）。
// ここで分かるのは、書いてあるかどうかと OK の記入だけ。中身の良し悪しと、台本が芯に沿っているかは、人が読んで確かめる（README「動画の芯」）。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const CORE_ITEMS = ['ゲームと遊ぶ場面', '人', '興味', '刺激の仕方', '狙う行動', '一つのメッセージ'];

const REVIEW = 'もちのレビュー';

/** 芯を { 項目: 中身 } で返す。足りないか、レビューが済んでいなければ理由を書いて投げる */
export function readCore(cfgPath) {
  const { pack } = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  const how = 'README「動画の芯」の表を投稿パックに書いてから、制作に入る';
  if (typeof pack !== 'string' || !pack) throw new Error(`設定に pack（芯を書いた投稿パックの場所）がない。${how}`);
  const [file, id = ''] = pack.split('#');
  const full = path.resolve(path.dirname(cfgPath), file);
  if (!fs.existsSync(full)) throw new Error(`投稿パックがない: ${full}。${how}`);
  const lines = fs.readFileSync(full, 'utf8').split('\n');
  const from = lines.findIndex((l) => /^#+ /.test(l) && l.includes('動画の芯') && l.includes(id));
  if (from < 0) throw new Error(`「動画の芯${id && ` ${id}`}」の見出しがない: ${full}。${how}`);
  const len = lines.slice(from + 1).findIndex((l) => /^#+ /.test(l));
  const rows = new Map(lines.slice(from + 1, len < 0 ? undefined : from + 1 + len)
    .filter((l) => l.startsWith('|'))
    .map((l) => l.split('|').slice(1, 3).map((x) => x.replace(/\*\*/g, '').trim())));
  // 「（例：…）」や「未定」は、ひな形のまま・決めていない印なので、書けていない扱いにする
  const missing = CORE_ITEMS.filter((k) => !rows.get(k) || /^(（|未定|TBD|…|-+$)/.test(rows.get(k)));
  if (missing.length) throw new Error(`芯の「${missing.join('」「')}」が書けていない: ${full}。${how}`);
  if (!/^OK/.test(rows.get(REVIEW) ?? '')) throw new Error(`芯の「${REVIEW}」が OK になっていない: ${full}。もちのレビューを受けてから、制作に入る（core-review.md）`);
  return Object.fromEntries(CORE_ITEMS.map((k) => [k, rows.get(k)]));
}

/** 芯がないか、レビューが済んでいなければ、ここで終わる */
export function requireCore(cfgPath) {
  try { return readCore(cfgPath); } catch (e) { console.error(`エラー: ${e.message}`); process.exit(1); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) { console.error('使い方: node core.mjs <設定.json>'); process.exit(2); }
  for (const [k, v] of Object.entries(requireCore(process.argv[2]))) console.log(`${k}：${v}`);
}
