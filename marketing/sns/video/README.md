# 動画の作り方（型 A：デモモードの自動録画＋字幕・第 2 版）

> **AI 生成の実写風の素材を使うとき**は、下の「[ルート 3](#ルート-3falai-で実写風の素材を作るgenerate)」で素材を作り、「編集パイプライン」で仕上げる。生成の前（費用）と投稿の前（商用利用・AI 表示）に、それぞれ確認の表がある。

Issue #19（2026-12-19）で、Issue #17 の初版を作り直した。AI（Claude）が GitHub Actions の中で実行した。

| ファイル | 中身 |
| --- | --- |
| `S-2-1-fukuramasero.mp4` | S-2-1「ふくらませろ！」9.8 秒・1080×1920・自前合成の「パン」音のみ・ループ前提。**PO の確認待ち** |
| `S-2-2-draft-no-voice-DO-NOT-POST.mp4` | S-2-2 の声の直前までの版 14.4 秒。**作り手の一言と声は未確定のため仮表示。公開しない**（D-84）。画面上部に「仮・公開不可」の表示あり |
| `record-s21.mjs` / `record-s22.mjs` | Playwright で 4 タブを操作して録画（`?rec=1` の録画モード。dev サーバーが `http://localhost:5173` にあること） |
| `screencast.mjs` | 高解像度の録画（2 倍＝720×1280 でスクリーンショットを連続で撮り、25fps の mp4 にする） |
| `compose.mjs` + `s21.json` / `s22.json` | 台本どおりに「注目する 1 人を大きく・4 人を下に小さく」並べ、字幕・名前・注記を重ねる。最後の 0.5 秒で冒頭にクロスフェードしてループさせる |

## 台本の考え方（初版からの変更点）

- 0 秒から、風船がふくらむ・お題の画面など「見どころの絵」を出す。ロゴ・待ち画面・黒画面は出さない
- 先に場面と問い（「料理待ち、4人でチキンレース。誰が風船を割る？」「帰省先で出がちな、お年玉の話（実話を装わない言い方）」）→ 結果 → **最後にだけ**「言い出しっぺは、URLを送るだけ／登録なしで全員すぐ。SUKIMA」
- 字幕は 1 画面 1 行・太い縁取り・強調語だけ黄色（ブランドの色）。煽り・釣りの言い回しは使わない。上寄りの中央に置き、下と右端の投稿アプリの UI に被せない
- 注目する人を切り替えて視線を誘導する（大きい絵＋下の小さい 4 人に枠）
- 音は S-2-1 の割れる瞬間の「パン」だけ（`compose.mjs` が自前で波形合成。外の音源は使わない）。S-2-2 は無音。どちらも字幕だけで成立する設計
- 「※プレイは自動操作による再現です」は常時表示

## 手順

```
npm run dev -- --port 5173 &
node record-s21.mjs /tmp/s21 7
node compose.mjs /tmp/s21 S-2-1-fukuramasero.mp4 s21.json
node record-s22.mjs /tmp/s22 7
node compose.mjs /tmp/s22 S-2-2-draft-no-voice-DO-NOT-POST.mp4 s22.json
```

- 道具：`playwright-core`、`ffmpeg-static`（`/tmp/tools` に npm で入れた）、システムの `chromium`、日本語フォント `fonts-noto-cjk`。スクリプトの先頭の import パスと `FFMPEG`・`FONTS` 環境変数で場所を変える
- 字幕は `ffmpeg-static` に drawtext がないため ASS（libass）で入れている
- Playwright の `recordVideo` と CDP の screencast は、`deviceScaleFactor` を上げても 360×640 の絵しか出ない。そのため `screencast.mjs` が `page.screenshot` を連続で撮る（4 タブ同時で 1 タブあたり 17〜25fps）。撮る前にページを開いておくこと（開く前だと止まる）
- 台本の秒数（`s21.json`・`s22.json` の `pieces` の `s`、`subs`）は、撮った動画を見て合わせる。シードと操作の時刻は固定だが、画面の時計は実時間なので、撮り直すと数百ミリ秒ずれる（割れる瞬間などを字幕に合わせるときは、見直す）
- 止め絵（`hold`）は、ごく遅い再生で作っている（trim で 1 コマだけ取る書き方は、途中の区間だと後ろの絵がずれた）

## 第 3 版（もちレビュー反映）

- 注目画面を 820×1048、小さい 4 人を 196×250 にして下（y 1350〜1600）へ寄せ、余白を埋めた。右端 160px・下 約 330px は空けたまま（中心は x=480）
- S-2-1 の締めのロビーを 2.4 秒に短縮し、ゆっくり寄せて動かした
- S-2-2 は結果画面の静止をやめ、一言の枠（3.4 秒）の間も人と寄りを切り替える（`pieces` の `zoom` / `zx` / `zy`）
- 効果音は `s21.json` の `sfx`（[出力の秒, 音量, 高さ]）。撮り直したら割れる時刻に合わせ直す

## 編集パイプライン（`edit.mjs`）：素材 mp4 ＋ 設定 → 投稿用 mp4

Issue #26（2026-12-20）。AI 動画の素材・台本・レビューは「もち」、編集の仕組みは Claude Code が担当する。**素材を渡して設定 json を書けば、`node edit.mjs 設定.json` で投稿用の mp4 が出る。**

### 出来上がりの仕様

| 項目 | 内容 |
| --- | --- |
| 大きさ | 縦 9:16。既定 720×1280、`"size": [1080, 1920]` で 1080×1920（配置は 1080 基準の比率なので、どちらでも同じ見た目） |
| テロップ | Dela Gothic One・白文字・黒縁取り・**背景色なし**・中央下（下から 380px 上。投稿アプリの UI を避ける）。1 画面 1 行（`\n` で 2 行まで）。長い文は自動で縮めて幅に収める |
| 「AI生成」 | 右上に小さく常時表示（AI 生成素材を使う動画は必須。既定で付く）。エンドカードには付けない |
| エンドカード | 最後に公式の `design/brand/patto/video-endcard-1080x1920.png` を **1.5 秒**。元画像の「※プレイは自動操作による再現です」は編集時に自動で消す（元の画像は変えない） |
| 音 | 素材に音があれば残す。ゲーム画面のクリップは無音。エンドカードは無音 |
| 出力 | H.264 / AAC・メタデータなし・`+faststart` |

### 編集ルール（必ず守る）

1. **因果で繋ぐ**：「きっかけ → 結果 → 反応」の順に並べる。結果を見せずに反応だけ、反応の後に原因が来る並びにしない。
2. **ゲーム画面は、割れる瞬間を見せてからリアクションへ切る**。`kind: "game"` の `popAt`（割れる秒）の少し前から、割れた直後（`after` 秒）までを見せて、次のクリップ（人物の反応）へ切る。反応を先に出さない。
3. **テロップに背景色（箱・帯）を付けない**。白文字＋黒縁取りだけ。
4. **フォントは Dela Gothic One**（`fonts/`。OFL ライセンスなので同梱している）。
5. **エンドカードは 1.5 秒**（公式のカード。注記は消す）。
6. 煽らない・釣らない文言（`docs/NORTH_STAR.md` と同じ）。

### ゲーム画面の合成（おばあちゃん視点のみ・真ん中）

- `kind: "game"` のクリップは、ゲーム画面の録画を**画面の真ん中**に置く（クリーム色の地・墨の影。幅は画面の 74% が既定。`scale` で変える。テロップと重ならないよう高さは 54% まで）。
- 映すのは**おばあちゃん視点の 1 画面だけ**。`record-s21.mjs` などで 4 タブを録画したときは、おばあちゃんの tab の `cfr<番号>.mp4` を `src` にする（4 人並べない）。録画の余白は `crop`（`"幅:高さ:x:y"`）で落とす。
- `popAt` は録画の中で風船が割れる秒（`events.json` か、録画を見て決める）。`before`（既定 1.6 秒）前から `after`（既定 0.5 秒）後までを使う。
- Issue #23 の「スマホ枠へ透視変換」は取り込んでいない（別ブランチ `claude/issue-23-20261219-0822`）。必要になったら `kind` を足して統合できる。まずは真ん中に置くだけの形にした。
- 合成であることは「AI生成」の表示で示す。ゲーム画面を実プレイの録画として出すかデモの再現かは、投稿の文面で正直に書く。

### 設定 json

`edit.example.json` が見本。主な項目は `edit.mjs` の先頭のコメントにもある。

```
{ "output": "final/名前.mp4", "size": [720,1280], "aiBadge": true, "endcard": true,
  "clips": [ { "src": "素材", "start": 0, "dur": 4 },
             { "kind": "game", "src": "ゲーム録画", "popAt": 6.0 } ],
  "captions": [ { "text": "…", "at": 0.4, "dur": 3.2 } ] }
```

- `captions` の `at`・`dur` は本編（エンドカードの前）の秒。クリップの長さの合計を超えると注意が出る
- パスは json のあるフォルダからの相対。`output` を省くと `final/<json の名前>.mp4`

### 素材の受け渡し

- **置き場所**：`marketing/sns/video/materials/<企画名>/` に素材 mp4 を置く（例：`materials/granny-01/intro.mp4`）。設定 json は `materials/<企画名>/edit.json` に置いてよい（パスは json 基準）。ファイル名は半角英数とハイフン。
- **素材の作り方**：AI で作るなら下の「ルート 3」（出力先が自動でこのフォルダになる）。縦 9:16 が望ましい（横長でも中央を切り出して使う）。720p 以上、30fps 前後、1 クリップ 3〜10 秒。
- **容量の目安**：1 クリップ 10MB 以下、1 企画で 50MB 以下、リポジトリ全体で 200MB を超えない。大きい元素材は置かず、使う長さだけ書き出して置く。超えるときは Issue で相談する。
- **完成品**：`marketing/sns/video/final/` に出す。公開の前に PO が確認する（`posted-log.md` に記録）。仮の動画は名前に `DO-NOT-POST` を付ける。
- **もちが手元で回す**：

```
git pull && cd marketing/sns/video
npm i --no-save ffmpeg-static      # 初回だけ。ffmpeg が入っていれば不要（字幕の libass 付きであること）
node edit.mjs materials/granny-01/edit.json
```

  - Node 18 以上。ffmpeg の場所は `FFMPEG=/path/to/ffmpeg` でも指せる。フォントは同梱なので入れなくてよい
  - 秒数だけ直して回し直せる（毎回 数十秒）。うまくいかないときは `LL=info node edit.mjs …` で ffmpeg の出力を見る
  - 素材 mp4 は Claude Code に渡すときも、このフォルダに push してもらえば Issue から編集を頼める

### 確認したこと・していないこと

- 合成の素材（テスト映像）で、通常クリップ→ゲーム→通常クリップ→エンドカード、テロップ・「AI生成」・注記消しを 720×1280 で確認した。
- 1080×1920 の出力も、テスト映像で動くことを確認した。
- 本物の AI 素材・本物のゲーム録画では未確認（テロップの位置・ゲーム枠の大きさは、実素材を見て調整する）。

## ルート 3：fal.ai で実写風の素材を作る（`generate/`）

Issue #56（2026-12-26、PO 決定。D-93）。設定 JSON を 1 つ書くと、GitHub Actions が fal.ai で mp4 を 1 本作り、**ブランチと PR で報告する。投稿はしない**。できた素材は `edit.mjs` で編集してから使う。

**いまの状態（2026-12-26）**：鍵がまだ無いので、本物の fal.ai では一度も動かしていない（偽の応答を使ったテストだけ）。使い始めるには下の「最初の設定」が要る。

| 担当 | やること |
| --- | --- |
| もち | 台本・プロンプト・できた素材のレビュー |
| Claude | 設定 JSON・編集・仕組みの直し（鍵には触れない。生成の実行もできない） |
| PO | チャージ・生成の承認・公開の承認 |

### 手順

1. `generate/jobs/<名前>.json` を作り、main に入れる（名前は英小文字・数字・ハイフン。見本は `generate/jobs/example-draft.json`）

```json
{
  "model": "veo3.1-lite",
  "prompt": "英語のプロンプト（2500 文字まで）",
  "image": "materials/granny-01/ref.png",
  "seconds": 6,
  "output": "materials/granny-01/intro-draft.mp4"
}
```

   - `image`（参照画像）は省ける。パスは `marketing/sns/video/` から。先に main に入れておく。Kling は画像の比率のまま出てくるので、**縦 9:16・720p 以上**の画像を使う
   - リポジトリは公開なので、参照画像・プロンプト・できた動画は誰でも見られる。実在の人の写真は使わない。描いてはいけないものは `../plan.md` §2.2
   - `output` がもうあると止まる（二重に払わないため）。作り直すときは `-v2` のように名前を変える
2. 手元かドライランで見積もりを見る：`node marketing/sns/video/generate/generate.mjs check <名前>`（鍵は要らない。0 円）
3. GitHub の Actions →「動画素材の生成（fal.ai）」→「Run workflow」。名前を入れ、`generate` を選ぶ（`dry-run` なら見積もりだけ）。main からだけ生成できる
4. PO が「check」の見積もりを読み、「Review deployments」→ `fal` →「Approve and deploy」
5. 素材の PR ができる。もちがレビューし、よければ main に入れて `edit.mjs` で編集する。`<名前>.gen.json` は生成の記録（モデル・秒数・見積もり）なので一緒に残す

まず `veo3.1-lite` で構図と動きを決め、決まったものだけ `kling-v3-pro` で作る。

### 費用の決まり（月 US$20 まで）

| `model` | 用途 | 単価（音声なし） | 選べる秒数 | 1 本の例 |
| --- | --- | --- | --- | --- |
| `veo3.1-lite` | 下書き（720p） | US$0.03/秒 | 4・6・8 | 6 秒で US$0.18 |
| `kling-v3-pro` | 本番 | US$0.112/秒 | 3〜10 | 5 秒で US$0.56、10 秒で US$1.12 |

単価は 2026-12-26 に公式ページで確認した（[Veo 3.1 Lite](https://fal.ai/models/fal-ai/veo3.1/lite/llms.txt)・[Kling 3.0 Pro](https://fal.ai/models/fal-ai/kling-video/v3/pro/image-to-video/llms.txt)）。

**仕組みで止めていること**：上の 2 モデル以外・1 回 10 秒を超える指定・音声ありは動かない。1 回の実行で作るのは 1 本だけ。見積もりは必ず生成の前にログに出る。失敗しても自動ではやり直さない。

**人が守ること**（月の合計は、仕組みでは止まらない）：

- [ ] **月のチャージの合計を US$20 までにする**。先払いなので、これが一番確実な上限になる。最初は US$5。自動でチャージする設定があれば切る
- [ ] 生成の前に [fal.ai の Usage & Billing](https://fal.ai/dashboard/usage-billing) で今月の合計を見る。見積もりを足して US$20 を超えるなら、その月は作らない
- [ ] 月の初めに公式ページの単価を見る。変わっていたら `generate/generate.mjs` の `MODELS` と上の表を直す（自動では更新されない）
- [ ] 失敗したら、やり直す前に fal.ai の Dashboard の履歴を見る。動画ができていれば、もう一度払わずにそこから取れる。「report」だけ失敗したときは「Re-run failed jobs」でよい（生成はやり直されない）

- チャージした分の期限は 365 日で、返金されない（[fal.ai の規約](https://fal.ai/terms)）

### 投稿前の確認（商用利用・AI 表示）

fal.ai の素材を使った動画は、**全部に印が付くまで投稿しない**。結果と確認日を投稿パックに書く。

- [ ] **Kling を使った場合：fal.ai 経由の素材を商用利用してよいか【未確認】**。2026-12-26 に読んだ範囲では、文書によって書き方が違う
  - fal.ai の[モデルのページ](https://fal.ai/models/fal-ai/kling-video/v3/pro/image-to-video)には「Commercial use」の印がある
  - Kling の [API 有料サービスの規約](https://kling.ai/document-api/guides/protocols/paid-service.md) 6.4 は、商用利用を制限しないと書いている
  - Kling の[一般の利用規約](https://kling.ai/docs/user-policy) 4.6 は、書面の許可なしの商用利用を禁じている
  - fal.ai の規約は、他社のモデルに追加の条件が付くことがあると書いている。**fal.ai 経由だとどれが当てはまるかは、読んだだけでは分からなかった**。fal.ai のサポート（support@fal.ai）に聞き、回答をここに残す
- [ ] Veo を使った場合：[モデルのページ](https://fal.ai/models/fal-ai/veo3.1/lite/image-to-video)に「Commercial use」の印が今もあるか（2026-12-26 はあった）
- [ ] 規約が変わっていないか（使ったモデルと fal.ai。月に 1 回見れば足りる）
- [ ] 実在の人物・ロゴ・店・作品に似たものや、崩れた手・文字が映っていないか（`../plan.md` §2.2）
- [ ] 「AI生成」の表示が入っているか（`edit.mjs` の `aiBadge` は `true` のまま）
- [ ] 各 SNS の AI ラベルを付けるか。YouTube の自動投稿なら `"syntheticMedia": true`
- [ ] PO が公開を承認したか

### 最初の設定（PO、1 回だけ）

鍵の値はチャット・Issue・コードに**書かない**。

1. `generate/fal-video.workflow.yml` の中身を、[`.github/workflows/fal-video.yml` を作る画面](https://github.com/nats2424/yubisuma/new/main?filename=.github/workflows/fal-video.yml)に全部貼って main に入れる（Claude はこの場所を変更できない）。以後はこちらが本物で、ひな形は消してよい
2. Actions →「動画素材の生成（fal.ai）」→「Run workflow」を `dry-run` のまま実行し、見積もり（US$0.120）が出るのを確かめる
3. fal.ai のアカウントを作り、US$5 をチャージする
4. [fal.ai の Keys](https://fal.ai/dashboard/keys) で鍵を作る。権限は `API`（モデルを呼ぶだけの権限）
5. GitHub の Settings → Environments → New environment で `fal` を作る
   - Required reviewers に自分を入れる（「Prevent self-review」はオフ）
   - Deployment branches は Selected branches で `main` だけ
6. 同じ画面の Environment secrets に `FAL_KEY` を入れる。**リポジトリ全体の Secrets には入れない**（承認なしで、ほかのワークフローからも読めるようになるため）
7. PR を自動で作らせるなら、Settings → Actions → General の「Allow GitHub Actions to create and approve pull requests」をオン（オフでもブランチは残り、PR を作るリンクが出る）
8. 「Run workflow」で `example-draft` を `generate` で実行する（約 US$0.12）。PR に mp4 が届けば完了

鍵が漏れたと思ったら、fal.ai の Keys でその鍵を消して作り直す。
