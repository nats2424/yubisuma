# 13. 検索に出すための対策（SEO・インデックス）— Issue #79

## 現状の原因（推測を含む）
- `sukima-ee3.pages.dev` は新しい無料サブドメインで、Google にまだ登録（インデックス）されていない可能性が高い。登録の依頼（Search Console）も、サイトマップもなかった。
- 画面は JS で描画する SPA で、ロボットが読める本文がなかった。
- 「SUKIMA」は一般語に近く、競合が多い。登録されても 1 位にはすぐ出ない。

## 実施済み（コード、PR で反映）
- `index.html`：title・description を「SUKIMA（スキマ）」「無料ブラウザミニゲーム」入りに、canonical、robots メタ、JSON-LD（WebSite）、`<noscript>` の本文を追加。OGP は既存。
- `public/robots.txt`（全許可＋サイトマップの場所）、`public/sitemap.xml`（トップのみ。部屋の URL はハッシュ形式で個別ページではないため入れない）。

## 平沢さんの作業（最小・約 10 分）
1. https://search.google.com/search-console を開き、「プロパティを追加」→「URL プレフィックス」に `https://sukima-ee3.pages.dev/`。
2. 所有権の確認：「HTML タグ」を選び、表示された `<meta name="google-site-verification" ...>` をチャットで共有（こちらで `index.html` に入れて反映）。
3. 確認後、左の「サイトマップ」に `sitemap.xml` を送信。「URL 検査」にトップ URL を入れて「インデックス登録をリクエスト」。
4. Bing も同様：https://www.bing.com/webmasters で「Search Console からインポート」が最短。
- 反映まで数日〜数週間かかる。まず「`site:sukima-ee3.pages.dev`」で出るかを確認する。

## 被リンク（登録を早め、評価を上げる）
- X・Instagram・YouTube などのプロフィール欄に `https://sukima-ee3.pages.dev/` を載せる（`?s=` 付きは計測用なので、プロフィールは `?s=` 付きでもよいが canonical はトップに統一済み）。
- GitHub リポジトリの About（Website 欄）に URL を設定。note・Zenn・はてなブログ等で紹介記事を 1 本書く。

## 独自ドメインの要否と費用
- 必須ではない。ただし `pages.dev` は信用・ブランド検索で不利になりやすく、「SUKIMA」で探されたときに独自ドメインのほうが拾われやすい。
- 費用の目安：`.com` 年 1,500〜2,500 円程度、`.jp` 年 3,000〜4,500 円程度（レジストラ・時期で変動。購入前に最新価格を確認）。Cloudflare Registrar なら卸値で更新料も上がらない。Cloudflare Pages への接続は無料。
- 注意：ドメインを変えると `og:url`・canonical・sitemap・`VITE_UMAMI_HOST`（README 参照）の更新が必要。旧 URL は Cloudflare で 301 転送する。
- 提案：まず上の無料施策を実施し、2〜4 週間で出ない場合に判断（PO 判断事項）。

## 本番反映
承認後にマージ・デプロイ。
