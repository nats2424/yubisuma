# Supabase 一時停止の再発防止（keepalive と監視）

2026-12-27 朝、無料プロジェクトの一時停止で部屋が作れなくなった（平沢さんが復旧）。その再発防止の手順。

## 仕組み

| 部品 | 役割 |
| --- | --- |
| `supabase/keepalive.sql` | 1 行だけの `keepalive` テーブル（anon は読むだけ）。SQL Editor で 1 回実行する |
| `scripts/ops/keepalive.mjs` | REST（PostgREST）でその 1 行を読む。1 回の実行で 3 回、5 秒間隔。全部失敗したら失敗終了 |
| `scripts/ops/realtime-check.mjs` | 使い捨ての部屋に参加し、自分宛てに送って戻るかを見る（部屋接続の死活監視） |
| `docs/ops/workflows/supabase-keepalive.yml` | 上の 2 つを 1 日 3 回実行する GitHub Actions。失敗するとメールが届く |

単なるトップページへのアクセスや Edge Function だけでは DB の活動にならないため、テーブルを読む形にしている。使うのは anon キーだけ（service role は使わない）。キー・URL はスクリプトのログに出さない（状態コードだけ出す）。

## 有効にする手順（本番に関わるので、平沢さんの承認後）

1. Supabase の SQL Editor で `supabase/keepalive.sql` を実行する（本番 DB にテーブルが 1 つ増える）。
2. GitHub の Settings > Secrets and variables > Actions に `SUPABASE_URL` と `SUPABASE_ANON_KEY`（本番と同じ値）を登録する。
3. `docs/ops/workflows/supabase-keepalive.yml` を `.github/workflows/` にコピーして main に入れる。※自動エージェントは workflows を編集できないため、人が置く。
4. Actions タブから「Supabase keepalive」を手動実行し、緑になることを確認する。

## 失敗したとき

- keepalive が失敗：プロジェクトが停止中（Restore project を押す）か、手順 1 が未実施。HTTP コードがログに出る。
- 監視が失敗：Realtime の障害・上限超過・停止の疑い。`docs/dev/11-launch-guide.md` §1-5 と §5 を見る。
- GitHub は、60 日間リポジトリに動きがないと schedule を自動で止める。Actions の画面で「無効になっています」と出たら再度有効にする（週 1 回の確認 `11` §6 で見る）。

## 限界（保証ではない）

- 1 日数回の DB リクエストで通常は停止を避けられる、というのが Supabase 公式の説明であり、停止しないことの保証ではない。ポリシーは変わりうる。
- GitHub Actions の schedule は遅れたり、混雑時に飛んだりする。失敗メールも届かないことがある。
- 監視は 1 日 3 回なので、障害の検知は最大 8 時間ほど遅れる。即時の検知ではない。
- anon キーの廃止・ローテーション（旧キーは 2026 年末ごろ廃止予定と案内）の際は、Secrets も更新する。
- 週 1 回の人の確認（`11` §6）は引き続き必要。
