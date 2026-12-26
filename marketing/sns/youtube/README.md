# YouTube の自動投稿

JSON を 1 つ main に入れると、GitHub Actions（`.github/workflows/youtube.yml`）が YouTube に投稿する。**PO が承認ボタンを押すまで投稿されない**。

## 投稿の出し方（もち・AI 向け）

1. 動画を `marketing/sns/` の下に置く（リポジトリは公開なので、入れた時点で誰でも見られる）
2. `marketing/sns/youtube/posts/<名前>.json` を**新しく**作る。名前は英小文字・数字・ハイフンだけ（例：`s-3-1`）

```json
{
  "video": "video/S-3-1-example.mp4",
  "title": "タイトル（100 文字まで）",
  "description": "説明\n#ミニゲーム",
  "privacy": "public",
  "publishAt": "2026-12-29T18:30:00+09:00",
  "syntheticMedia": false
}
```

- `video`：`marketing/sns/` から見たパス。名前に `DO-NOT-POST` が付いた動画は止まる
- `publishAt`：公開日時。`+09:00` を必ず付ける。承認がこの時刻より後になると失敗する。省くと承認後すぐに公開する
- `syntheticMedia`：合成音声や AI の絵・動画を使ったら `true`（plan.md §2.5・§7.3）。fal.ai の素材を使った動画は、先に `../video/README.md` の「ルート 3」の投稿前の確認を済ませる

3. main に入ると、GitHub Actions が内容を確かめ、PO の承認待ちで止まる

- 動くのは**新しく足した** JSON だけ。直した JSON を出し直すときは、Actions の「YouTube 投稿」→「Run workflow」に名前を入れる
- `test-` で始まるものは、手で実行したときだけ動く
- **失敗したときは、やり直す前に YouTube Studio で動画が届いていないかを確かめる**（同じ動画が 2 本出るのを防ぐため）
- 投稿したら `../posted-log.md` に書き足す

## 承認のしかた（PO）

GitHub の Actions → 「YouTube 投稿」→ 承認待ちの実行を開く → 「check」の結果でタイトル・説明・公開日時を読む → 「Review deployments」→ `youtube` にチェック →「Approve and deploy」。

## 最初の設定（PO、1 回だけ）

鍵の値はチャット・Issue・コードに**書かない**。

1. Google Cloud の「対象」で「アプリを公開」を押し、「本番環境」にする（「テスト中」だと 7 日で鍵が切れる）
2. OAuth クライアントを「ウェブ アプリケーション」で作る。リダイレクト URI は `https://developers.google.com/oauthplayground`
3. https://developers.google.com/oauthplayground の歯車 →「Use your own OAuth credentials」に ID とシークレットを入れる
4. 範囲に `https://www.googleapis.com/auth/youtube.upload` を入れて「Authorize APIs」→ SUKIMA のチャンネルを選ぶ →「Exchange authorization code for tokens」→ Refresh token をコピー
5. GitHub の Settings → Environments → New environment で `youtube` を作る
   - Required reviewers に自分を入れる（「Prevent self-review」はオフ。オンだと自分で承認できない）
   - Deployment branches は Selected branches で `main` だけ
6. 同じ画面の Environment secrets に `YT_CLIENT_ID`・`YT_CLIENT_SECRET`・`YT_REFRESH_TOKEN` を入れる（リポジトリ全体の Secrets には入れない。承認なしで使えてしまうため）
7. Actions →「YouTube 投稿」→「Run workflow」で `test-unlisted` を実行して承認し、限定公開で届くかを見る。届いたら YouTube Studio で消す

`invalid_grant` で失敗したら鍵が切れているので、3〜4 をやり直して `YT_REFRESH_TOKEN` を入れ替える。鍵が漏れたと思ったら、Google Cloud でそのクライアントのシークレットを作り直す。
