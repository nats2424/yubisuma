# 動画の作り方（型 A：デモモードの自動録画＋字幕・第 2 版）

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

## 動画の芯（制作の前に必ず書く）

PO の指摘（2026-12-26「どういう人の、どういう興味を、どう刺激するのか。全体的にその芯が通っていない」）で決めた。**芯が書けていない動画は、制作に入らない**（台本・素材の生成・録画・ナレーション・編集のどれも始めない）。型や長さ、声のあるなしに関係なく、全部の動画に当てはまる。

**芯は動画ごとに書く。** 扱うミニゲームでターゲットが変わるので、前の動画の芯を写さない。**もちが芯をレビューし、OK を出してから制作に入る**（PO、2026-12-26。確かめることとゲームごとの手がかりは [core-review.md](core-review.md)）。

1. 投稿パック（`../packs/`）に、下の表を写して全部埋める。「もちのレビュー」は `未` のままにする。
2. もちにレビューを頼む。よければ、もちが `OK（日付）` にする。
3. 設定 json の `pack` に、そのパックの場所を書く。
4. `node core.mjs 設定.json` で確かめる。`voice.mjs` と `edit.mjs` も最初に同じ確認をし、書けていないか、もちの OK がなければエラーで止まる。

```
## この動画の芯

| 項目 | 中身 |
| --- | --- |
| ゲームと遊ぶ場面 | （どのゲームを、いつ・どこで・誰と・何人で遊ぶか） |
| 人 | （その場面にいる、どんな人か。年代だけで終わらせない。主役は 1 種類） |
| 興味 | （その人がもともと持っている好奇心・思い込み・あるある） |
| 刺激の仕方 | （どの場面で予想させ、裏切り、自分ごとにするか。流れを → でつなぐ） |
| 狙う行動 | （見終わった直後にしてほしいこと。主なものを 1 つ） |
| 一つのメッセージ | （見た人が、友達に一言で言える文） |
| もちのレビュー | 未 |
```

- `（` で始まる文・「未定」は、書けていない扱いになる。
- 1 つのパックに動画が何本もあるときは、見出しを `### 動画の芯 S-3-1` のように分け、`"pack": "../../../packs/week-03.md#S-3-1"` と書く。
- スクリプトが見るのは、書いてあるかどうかと、もちの OK の記入だけ。**台本ができたら、声とテロップを 1 文ずつ「刺激の仕方」のどこに当たるか書き出す**。どこにも当たらない文は、直すか消す。例は `../packs/2026-12-26-grandma-timing.md`。
- 芯のために事実を曲げない。出典・計算で言える範囲を超える文は使わない。

## 編集パイプライン（`edit.mjs`）：素材 mp4 ＋ 設定 → 投稿用 mp4

Issue #26（2026-12-20）。AI 動画の素材・台本・レビューは「もち」、編集の仕組みは Claude Code が担当する。**素材を渡して設定 json を書けば、`node edit.mjs 設定.json` で投稿用の mp4 が出る。**

### 出来上がりの仕様

| 項目 | 内容 |
| --- | --- |
| 大きさ | 縦 9:16。既定 720×1280、`"size": [1080, 1920]` で 1080×1920（配置は 1080 基準の比率なので、どちらでも同じ見た目） |
| テロップ | Dela Gothic One・縁取り・**背景色なし**・上か下（投稿アプリの UI を避ける）。`\n` で 2 行まで。大きさ・色は「テロップの読みやすさの基準」。実寸 64px を下回る長さの文は、書き出しがエラーで止まる |
| 「AI生成」 | 既定では右上に小さく常時表示。`aiBadge: false` で外せるのは、概要欄の表記と各 SNS の AI ラベル（YouTube の合成メディアの申告・Instagram の AI ラベル）で必ず示すときだけ（PO、2026-12-26） |
| エンドカード | 最後に公式の `design/brand/patto/video-endcard-1080x1920.png` を **1.5 秒**。元画像の「※プレイは自動操作による再現です」は編集時に自動で消す（元の画像は変えない） |
| 音 | 素材に音があれば残す。ナレーション（`voice`）と、自前で合成したタップ・成功の効果音（`sfx`）を重ねられる。エンドカードは無音 |
| 出力 | H.264 / AAC・メタデータなし・`+faststart` |

### 編集ルール（必ず守る）

1. **因果で繋ぐ**：「きっかけ → 結果 → 反応」の順に並べる。結果を見せずに反応だけ、反応の後に原因が来る並びにしない。
2. **ゲーム画面は、割れる瞬間を見せてからリアクションへ切る**。`kind: "game"` の `popAt`（割れる秒）の少し前から、割れた直後（`after` 秒）までを見せて、次のクリップ（人物の反応）へ切る。反応を先に出さない。
3. **テロップに背景色（箱・帯）を付けない**。文字の色と縁取りだけで読ませる（下の「テロップの読みやすさの基準」）。
4. **フォントは Dela Gothic One**（`fonts/`。OFL ライセンスなので同梱している）。
5. **エンドカードは 1.5 秒**（公式のカード。注記は消す）。
6. 煽らない・釣らない文言（`docs/NORTH_STAR.md` と同じ）。

### テロップの読みやすさの基準

PO の指摘（2026-12-26「小さすぎて見づらい」）で決めた。もとは WCAG 2.x のコントラスト比（通常の文字 4.5:1 以上・大きな文字 3:1 以上）。動画は一瞬で読むものなので、大きな文字でも **4.5:1 以上**にそろえる。

| 項目 | 基準 |
| --- | --- |
| 大きさ | 1080 幅で**実寸 64px 以上**（スマホ幅 390px で約 23px）。既定は幅に収まる最大（上限 88px） |
| 行数 | 1 枚 2 行まで。文が長いときは小さくせず、2 枚に分ける |
| 明るい背景（クリーム・黄・桃・ミントなど） | `"tone": "dark"`：濃紺 `#0b1b4d` の文字＋白い縁 |
| 濃い背景（青いこたつなど） | `"tone": "light"`：白い文字＋濃紺の縁 |
| コントラスト比 | 文字と背景、文字と縁の**両方で 4.5:1 以上**。背景は中央値ではなく、いちばん悪いところ（下から 1%）で見る |
| 強調 | 色だけに頼らず、**下線・大きさ**で示す（`*…*` と `emScale`） |
| 成功・失敗 | 赤と緑だけで区別しない。言葉・記号・形も付ける（ゲーム画面は「○ クリア！」「× ミス！」と形の違いがある） |
| 小さい注記 | 画面に入れない。出典・合成の断りは概要欄、数字の前提は声で伝える |
| 文字の裏 | 紙吹雪など動く絵を通さない（その瞬間だけ読めなくなる） |

**測り方**：`node check-captions.mjs 設定.json`。書き出した mp4 の画面の色から測り、1 枚でも届かなければ × を出して失敗で終わる。

以前の `size` は字幕の「行の高さ」で、68 と書いても実寸は 47px だった。今は**実寸 px** で書く。

### 制作チェックリスト

`../plan.md` §9 の 21・22 からも参照している。

**制作に入る前**（ここが済むまで、台本・素材・声・編集を始めない）

- [ ] 投稿パックに [動画の芯](#動画の芯制作の前に必ず書く)（ゲームと遊ぶ場面・人・興味・刺激の仕方・狙う行動・一つのメッセージ）が、**この動画のために**書けている（前の動画の写しではない）
- [ ] もちが[芯のレビュー](core-review.md)で OK を出し、`node core.mjs 設定.json` が通る
- [ ] [学びの台帳](../learnings.md)の「1. いま分かっていること」を読み、投稿パックに「## この動画の実験」（前の動画から変えること 1〜2 手・測る数字と日〔24 時間・48 時間・7 日〕・判定基準）を書いた。最後の場面が見た人の次の行動（入り方・行き先）を映す（`learnings.md` §4）

**台本ができたら**（声を作る前）

- [ ] 声とテロップの全部の文が、芯の「刺激の仕方」のどこかに当たる。当たらない文は直すか消す
- [ ] 最後の文が「狙う行動」につながっている

**書き出したら**（PO に見せる前に、上から確かめる）

- [ ] `node check-captions.mjs 設定.json` が全部 ○（[テロップの読みやすさの基準](#テロップの読みやすさの基準)）
- [ ] スマホ幅 390px に縮めたコマで、全部のテロップが読める
- [ ] 声とテロップが同じことを言っている。1 度に伝えるのは 1 つ
- [ ] 声なしで見ても意味が通る。計算上の数字は、実測に見えない言葉（「計算」「目安」）が画面にもある
- [ ] 声が場面ごとに、前の結果を受けて次へつながっている。0.6 秒以上の無音がない（エンドカードを除く。`ffmpeg -i 動画 -af silencedetect=noise=-38dB:d=0.6 -f null -`）
- [ ] タップ・成功の音が、画面の数字が出る瞬間と合っている
- [ ] 概要欄に、数字の前提・出典・合成の断り・声のクレジット（`VOICEVOX:名前`）がある
- [ ] 「AI生成」を画面から外したなら、YouTube の合成メディアの申告（`syntheticMedia: true`）と Instagram の AI ラベルを入れる
- [ ] 編集ルール（上の 1〜6）と `../plan.md` §9 の口調のチェック表

**公開したら**（PO の承認後。数字が出てから）

- [ ] 公開日時・題材・型・URL を `../posted-log.md` に書いた（YouTube・Instagram・Threads も。X だけにしない）
- [ ] 公開から 24 時間・48 時間・7 日の数字を、同じ時刻に `../posted-log.md` の数字の記録へ足した（もちの `[毎日]`・`[週の数字]` と Umami の流入）
- [ ] 判定基準に当てた結果を `../learnings.md` の「3. 結果の記録」に書き、次の動画の手に反映した

### ナレーション

`voice.mjs` が、設定の `voice.lines` を VOICEVOX に読ませて wav を作る。**VOICEVOX は GitHub Actions の中でも動く**（2026-12-26 に確認。公式の Docker イメージ、鍵なし）。

```
docker run -d --rm --name voicevox -p 127.0.0.1:50021:50021 voicevox/voicevox_engine:cpu-0.26.2
node voice.mjs materials/grandma-timing/edit.json
node edit.mjs materials/grandma-timing/edit.json
node check-captions.mjs materials/grandma-timing/edit.json
```

- wav は `materials/<企画名>/voice/` に置いてコミットする。文を変えないなら VOICEVOX は要らない
- 「0.00秒」「44回目」などの読みとアクセントは `kana` で固定する
- 話者の番号と名前が合わないと止まる（別のキャラクターの声で作らないため）

### ゲーム画面の合成（おばあちゃん視点のみ・真ん中）

- `kind: "game"` のクリップは、ゲーム画面の録画を**画面の真ん中**に置く（クリーム色の地・墨の影。幅は画面の 74% が既定。`scale` で変える。テロップと重ならないよう高さは 54% まで）。
- 映すのは**おばあちゃん視点の 1 画面だけ**。`record-s21.mjs` などで 4 タブを録画したときは、おばあちゃんの tab の `cfr<番号>.mp4` を `src` にする（4 人並べない）。録画の余白は `crop`（`"幅:高さ:x:y"`）で落とす。
- `popAt` は録画の中で風船が割れる秒（`events.json` か、録画を見て決める）。`before`（既定 1.6 秒）前から `after`（既定 0.5 秒）後までを使う。
- Issue #23 の「スマホ枠へ透視変換」は取り込んでいない（別ブランチ `claude/issue-23-20261219-0822`）。必要になったら `kind` を足して統合できる。まずは真ん中に置くだけの形にした。
- 合成であることは「AI生成」の表示か、概要欄の断りで示す。ゲーム画面を実プレイの録画として出すかデモの再現かは、投稿の文面で正直に書く。

### 設定 json

`edit.example.json` が見本。主な項目は `edit.mjs` の先頭のコメントにもある。

```
{ "pack": "../packs/名前.md", "output": "final/名前.mp4", "size": [720,1280], "aiBadge": true, "endcard": true,
  "clips": [ { "src": "素材", "start": 0, "dur": 4 },
             { "kind": "game", "src": "ゲーム録画", "popAt": 6.0 } ],
  "captions": [ { "text": "…", "at": 0.4, "dur": 3.2 } ] }
```

- `captions` の `at`・`dur` は本編（エンドカードの前）の秒。クリップの長さの合計を超えると注意が出る
- `pack` は必須。芯を書いた投稿パックの場所（[動画の芯](#動画の芯制作の前に必ず書く)）
- パスは json のあるフォルダからの相対。`output` を省くと `final/<json の名前>.mp4`

### 素材の受け渡し

- **置き場所**：`marketing/sns/video/materials/<企画名>/` に素材 mp4 を置く（例：`materials/granny-01/intro.mp4`）。設定 json は `materials/<企画名>/edit.json` に置いてよい（パスは json 基準）。ファイル名は半角英数とハイフン。
- **素材の作り方**：縦 9:16 が望ましい（横長でも中央を切り出して使う）。720p 以上、30fps 前後、1 クリップ 3〜10 秒。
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

## 検証動画「おばあちゃんが3秒ぴったりを出すには何回？」（Issue #46・12/26 投稿予定）

台本と確定テロップは `../research/2026-12-grandma-timing.md`（§4・§8）。設定は `materials/grandma-timing/edit.json`。

- **完成品**：`final/S-grandma-timing.mp4`（42.5 秒・ナレーションと効果音つき）、1 秒おきのフレームシート、スマホ幅のシート（テロップごと）。**PO の確認待ち・未投稿**。
- **動画の芯・概要欄の文案**：`../packs/2026-12-26-grandma-timing.md`（芯と台本の点検表、出典・AI の断り・声のクレジットはここ）。
- **声**：VOICEVOX:あんこもん（ノーマル）。S-2-2 と同じ声。
- **人物の 6 本はイラスト**：AI 動画の生成が週の上限に達し、既存の動画にも人物の映像がなかったため、`illust-grandma/scene.html`（SVG）をコードで描いて作った（2026-12-25）。`node illust-grandma/render.mjs` で 6 本を作り直せる。写真のような AI 映像ではない。
- **AI 映像への差し替え**：下の名前で `materials/grandma-timing/` に上書きして `node edit.mjs materials/grandma-timing/edit.json` を回す。設定は直さなくてよい。ファイルがないと「素材待ち」の仮画面になり、出力名に `DO-NOT-POST` が付く。

| ファイル | 使う長さ | 場面 |
| --- | --- | --- |
| `01-intro.mp4` | 2.9 秒 | スマホを持つおばあちゃんを、孫・息子夫婦が囲む |
| `02-close.mp4` | 1.5 秒 | 家族が「おしい！」と惜しがる |
| `03-retry.mp4` | 11.3 秒 | 座り直すおばあちゃん。母が背中をさする（下にテロップ①） |
| `04-joy.mp4` | 2.3 秒 | 家族が総立ちで拍手。おばあちゃんは照れ笑い、孫が抱きつく |
| `05-peek.mp4` | 8.3 秒 | 家族でスマホを覗き込む（下にテロップ②） |
| `06-handover.mp4` | 3.7 秒 | おばあちゃんが孫にスマホを渡す |

- 素材が短いと以降のテロップがずれるので、`edit.mjs` が注意を出す。使い始めの秒は `clips` の `start` で変える。
- ゲーム画面は `record-timing.mjs` で撮り直せる（`npm run dev -- --port 5173` を動かしてから）。アプリの画面は書き換えず、狙った誤差が出た回だけを残す。自動操作の再現なので、「何回目で出た」の実測ではない。
- 人物を AI 映像に差し替えると背景の色が変わるので、`tone` を選び直して `check-captions.mjs` で測り直す。
- `edit.mjs` に足した設定：`need`（素材待ち）・`captions` の `pos`・`tone`・`emScale`・`reveal`・`size`・`voice`・`sfx`・ゲーム画面の `shadow`・`endcardCenter`（エンドカードの中央寄せ）。説明は `edit.mjs` の先頭。

## 多数派ゲーム「大掃除、始めるのは？」A 案・B 案（Issue #59・12/29 投稿予定）

- **完成品**：`final/S-majority-osoji-a.mp4`（4 人実演型・17.6 秒）、`final/S-majority-osoji-b.mp4`（予想型・21.1 秒）と、スマホ幅のコマ一覧（`-frames-390px.png`）。**承認待ち・未投稿**。
- **芯・台本の点検・概要欄の文案**：`../packs/2026-12-29-majority-osoji.md`。設定は `materials/majority-osoji/edit-a.json`・`edit-b.json`。
- **作り直す順**（`npm run dev -- --port 5173` と VOICEVOX を動かし、日本語フォント `fonts-noto-cjk` を入れてから）：

```
node record-majority.mjs                                  # 実際のゲームを 4 人分録画（together＝A 案、oneby＝B 案）
node illust-majority/render.mjs                           # 人物のイラスト＋録画 → 各カットの mp4
node voice.mjs materials/majority-osoji/edit-a.json       # b も同じ
node edit.mjs materials/majority-osoji/edit-a.json
node check-captions.mjs materials/majority-osoji/edit-a.json
```

- ゲーム画面は切り出しと拡大だけで、中には何も描き足していない。撮り直したら、`illust-majority/scene.html` の `SELECT`（選んだ印が画面に出た秒）と `edit-*.json` の `sfx` を合わせ直す。
- お題は先に `src/games/majority/questions.ts` に入れる。`topic` が問題文と完全に一致しないと、別のお題が出る。
- 声の「これが、多数派ゲーム」は、間を空けると「ラスハ」と聞こえやすい（音声認識で確認）。`kana` で「コレガ'/タスウハゲ'エム」とつなげて読ませる。
- 2 行のテロップの下端は y 490 前後（`captionTopY: 190`）。スマホの枠は y 550 より下に置く。

## ブラフゲーム「プチプチは、もともと何として作られた？」（Issue #95・12/31 投稿候補）

- **完成品**：`final/S-bluff-puchipuchi-yt.mp4`・`final/S-bluff-puchipuchi-ig.mp4`（26.2 秒。違うのはエンドカードだけ）と、スマホ幅のコマ一覧。**確認待ち・未投稿**。
- **芯・台本の点検・概要欄の文案**：`../packs/2026-12-31-bluff.md`。設定は `materials/bluff-puchipuchi/edit-yt.json`・`edit-ig.json`（直すときは両方）。
- **作り直す順**（準備は多数派と同じ）：

```
node record-bluff.mjs                                       # 4 人の部屋を録画（watch.mp4・lobby.mp4・game.json）
node illust-bluff/render.mjs                                # 録画＋イラスト → 各カットの mp4
node voice.mjs materials/bluff-puchipuchi/edit-yt.json      # 声は 2 本で共通
node edit.mjs materials/bluff-puchipuchi/edit-yt.json       # ig も同じ
node check-captions.mjs materials/bluff-puchipuchi/edit-yt.json
```

- 大きく見せるのは、ゲームが始まってから部屋に入った「見ている人」の画面。遊ぶ人の画面だと、投票のとき自分の嘘に「あなたの嘘」の札が付く。
- 人物の部品は `illust-majority/scene.html` をそのまま使う。あちらを直すと、こちらの絵も変わる。
- 録画を撮り直したら、`illust-bluff/scenes.js` の頭の秒（投票画面・答え合わせ・「あと◯人」が変わった秒）と、`fooled` で録画を飛ばす所（人数が出そろってから、嘘の一覧が出始めるまで）を測り直す。
- ゲーム画面の枠の下端は、内容の切れ目に置く。文字の途中で切ったり、まだ何も出ていない白い所を広く写したりしない（もちのレビュー、2026-12-30）。
- エンドカードは `endcardSrc` で選ぶ。YouTube 用（チャンネル名の案内）の画像と、この設定は、#71 のブランチと同じもの。

## ひとりのミニゲームラッシュ「ライフ4つで、どこまで行ける？」（Issue #66・2027 年 1 月、日付未定）

- **完成品**：`final/S-solo-rush-short-yt.mp4`（YouTube 用）・`final/S-solo-rush-short-ig.mp4`（Instagram 用）。どちらも 31.1 秒と、スマホ幅のコマ一覧（`-frames-390px.png`）。**承認待ち・未投稿**。
- **芯・台本の点検・事実の照合・概要欄の文案**：`../packs/2027-01-solo-rush.md`。設定は `materials/solo-rush-short/edit-yt.json`・`edit-ig.json`（`build.mjs plan` が書くので、手で直さない）。
- **作り直す順**（`npm run dev -- --port 5173`・VOICEVOX・`Xvfb :77 -screen 0 1700x2400x24` を動かし、apt で `ffmpeg fonts-noto-cjk fonts-noto-color-emoji` を入れてから）：

```
MICRO=daruma,pour,flip,color,grow,wipe,dodge,stop node record-rush.mjs /tmp/rush 1 2   # 部屋に 1 人で入り、自動操作で通しプレイを録画。使う回を materials/solo-rush-short/play.mp4・play.json に置く
node rush-room/build.mjs plan                           # カット表（rush-room/cuts.mjs）→ edit-yt.json・edit-ig.json
node voice.mjs materials/solo-rush-short/edit-yt.json
node voice.mjs materials/solo-rush-short/edit-ig.json url-ig
node rush-room/build.mjs render                         # 絵だけの main-yt.mp4・main-ig.mp4
node edit.mjs materials/solo-rush-short/edit-yt.json    # ig も同じ
node check-captions.mjs materials/solo-rush-short/edit-yt.json
node sheet.mjs materials/solo-rush-short/edit-yt.json
```

- **`MICRO` は出題の順だけを決める**（ゲームの録画モード `?micro=`）。使ったら、概要欄と投稿パックに「出題の順は録画用に決めた」と書く。成功・ミス・記録は実際の結果だけを使い、`HUMAN`（自動操作の腕前）は回ごとに変えない。
- **回復ステージは部屋のラッシュにだけ出る**。「ひとりでチャレンジ」（`#/practice`）では撮れない。
- 録画を撮り直したら、`cuts.mjs` のステージ番号・秒・失敗の言葉・記録の読み（`kana`）を合わせ直す。「何色」は、そのままだと「ナンショク」と読まれるので `kana` で固定している。
- 通しの録画は長いので、`-crf 23 -g 300` で小さくしてから置く（390 秒で 14MB）。声は VOICEVOX 0.27.0 で作った。
- 誘導の出し分け（Issue #71）は `cutsFor(P, 'yt' | 'ig')` の最後のカットと、`edit.mjs` の `endcardSrc` で行う。
