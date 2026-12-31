# 13. 検索に出すための対策（SEO・インデックス）— Issue #79

## 現状と原因（2026-12-29 平沢さん指摘、推測を含む）
- 「SUKIMA」で検索しても `sukima-ee3.pages.dev` が出ず、URL が書かれた GitHub の Issue だけが出る。
- Google にまだ登録（インデックス）されていない可能性が高い。新しい無料サブドメインで、Search Console への登録もサイトマップもなかった。
- 画面は JS で描く SPA で、JS を動かさないロボットには本文が見えなかった。
- 「SUKIMA」「スキマ」は一般語に近く、登録されてもすぐ上位には出ない。まず「`site:sukima-ee3.pages.dev`」で出ることを目標にする。

## コードで入れたこと（PR、見た目は変えない）
- `index.html`
  - title を「SUKIMA（スキマ）｜友達と遊べる無料ミニゲーム集」に、description に「無料」「ブラウザミニゲーム」「登録・ダウンロード不要」を入れた。
  - canonical をトップ（`https://sukima-ee3.pages.dev/`）に固定。`?s=x` などの計測付き URL やプレビュー環境と評価が割れないようにする。
  - robots メタ（index, follow）。
  - 構造化データ（JSON-LD）：WebSite（名前 SUKIMA、別名 スキマ）と運営ブランド PATTO（公式 SNS @patto_works だけ。個人名・メールは書かない）。
  - `<noscript>` に、JS を動かさないロボット向けの本文とゲーム名の一覧。ゲームを増減したらここも直す。
- `public/robots.txt`：全ページ許可とサイトマップの場所。
- `public/sitemap.xml`：トップだけ。部屋やおためしの画面はハッシュ形式で別ページではないため載せない。
- プレビュー環境（`*.sukima-ee3.pages.dev`）は Cloudflare Pages が `X-Robots-Tag: noindex` を自動で付けるので、検索には出ない。

## Search Console の所有権確認（2026-12-31）
- スマホでメタタグをコピーできなかったため、確認方法は「HTML ファイル」にした。Search Console が出したファイルを `public/googleaeaac82eb9542696.html` にそのまま置いている（中身は 1 行）。
- **このファイルは消さない・名前も中身も変えない。** 消すと Search Console の所有権が外れる。

## 平沢さんの作業（本番反映のあと、合計 10〜15 分）
所有権の確認に使うタグは、本番に入れないと確認できないので、2 回に分かれる。
1. https://search.google.com/search-console を開き、「プロパティを追加」→ 右側の「URL プレフィックス」に `https://sukima-ee3.pages.dev/` を入れる（左の「ドメイン」は DNS を触る必要があり pages.dev では使えない）。
2. 所有権の確認方法で「HTML タグ」を選び、表示された `<meta name="google-site-verification" content="……">` の `content` の値をチャットで共有する。ページに公開される値なので、秘密情報ではない。
3. こちらでその 1 行を `index.html` に入れた PR を作る。承認後に本番反映したら、Search Console に戻って「確認」を押す。
4. 確認できたら、左の「サイトマップ」に `sitemap.xml` を送信し、「URL 検査」にトップ URL を入れて「インデックス登録をリクエスト」を押す。
5. （任意）Bing Webmaster Tools（https://www.bing.com/webmasters）で「Google Search Console からインポート」を選ぶと、Bing と DuckDuckGo 向けも同じ情報で済む。
- 反映まで数日〜数週間かかる。2 週間ほどで「`site:sukima-ee3.pages.dev`」に出るかを見る。

## 被リンク（登録を早め、評価を上げる）
- X・Instagram・YouTube のプロフィール欄のリンクは設定済み（2026-12 時点）。TikTok・Threads にも載せる。
- 紹介記事（note など）を書くときは PATTO 名義で。GitHub リポジトリの Website 欄は、GitHub のアカウントと PATTO が結びつくので使わない。

## 独自ドメイン（PO 判断事項、今は不要）
- 必須ではない。ただ `pages.dev` はブランド名での検索や信用で不利になりやすい。
- 費用の目安：`.com` 年 1,500〜2,500 円、`.jp` 年 3,000〜4,500 円程度（購入前に最新価格を確認）。Cloudflare Pages への接続は無料。登録者情報は Whois 代理公開で実名を出さない。
- 変えるときは `og:url`・canonical・JSON-LD・`sitemap.xml`・`robots.txt`・`VITE_UMAMI_HOST` を直し、旧 URL から 301 転送する。Search Console も新しく登録し直す。
- 提案：無料の施策を入れて 2〜4 週間で出なければ判断する。
