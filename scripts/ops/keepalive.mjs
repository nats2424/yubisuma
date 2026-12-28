// Supabase 無料プロジェクトの一時停止対策：データベースに実際に届く軽い読み取りを数回行う。
// anon キーだけを使う（service role は使わない）。キーと URL はログに出さない。
// 環境変数：SUPABASE_URL, SUPABASE_ANON_KEY（必須）/ KEEPALIVE_TABLE（既定 keepalive）/ KEEPALIVE_TRIES（既定 3）
const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
const key = process.env.SUPABASE_ANON_KEY;
const table = process.env.KEEPALIVE_TABLE || 'keepalive';
const tries = Number(process.env.KEEPALIVE_TRIES || 3);
if (!url || !key) {
  console.error('::error::SUPABASE_URL / SUPABASE_ANON_KEY が設定されていません');
  process.exit(1);
}
if (!/^[a-z_][a-z0-9_]*$/.test(table)) {
  console.error('::error::KEEPALIVE_TABLE の形が不正です');
  process.exit(1);
}

let okCount = 0;
for (let i = 1; i <= tries; i++) {
  try {
    // PostgREST 経由で 1 行読む。行を読むのでデータベースへの問い合わせになる
    const res = await fetch(`${url}/rest/v1/${table}?select=id&limit=1`, {
      // 旧形式の anon キー（eyJ…）は JWT なので Authorization にも入れる。新形式（sb_publishable_…）は JWT ではないので apikey だけ
      headers: key.startsWith('eyJ') ? { apikey: key, Authorization: `Bearer ${key}` } : { apikey: key },
      signal: AbortSignal.timeout(15000),
    });
    const rows = res.ok ? await res.json().catch(() => null) : null;
    if (res.ok && Array.isArray(rows) && rows.length > 0) {
      okCount++;
      console.log(`keepalive ${i}/${tries}: OK`);
    } else {
      // 本文には URL などが含まれうるので、状態コードだけを出す
      console.error(`keepalive ${i}/${tries}: 失敗 (HTTP ${res.status}${res.ok ? '、行なし' : ''})`);
    }
  } catch (e) {
    console.error(`keepalive ${i}/${tries}: 失敗 (${e?.name ?? 'error'})`);
  }
  // 1 回ずつ間を空ける（同じ瞬間に 3 回は「数回」の意味が薄い）
  if (i < tries) await new Promise((r) => setTimeout(r, 5000));
}
if (okCount === 0) {
  console.error('::error::keepalive が全部失敗しました。プロジェクトが停止中か、テーブル未作成（supabase/keepalive.sql）かもしれません');
  process.exit(1);
}
console.log(`keepalive: ${okCount}/${tries} 成功`);
