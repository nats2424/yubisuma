# 動画の作り方（型 A：デモモードの自動録画＋字幕・第 2 版）

Issue #19（2026-12-19）で、Issue #17 の初版を作り直した。AI（Claude）が GitHub Actions の中で実行した。

| ファイル | 中身 |
| --- | --- |
| `S-2-1-fukuramasero.mp4` | S-2-1「ふくらませろ！」11.4 秒・1080×1920・音なし・ループ前提。**PO の確認待ち** |
| `S-2-2-draft-no-voice-DO-NOT-POST.mp4` | S-2-2 の声の直前までの版 15.9 秒。**作り手の一言と声は未確定のため仮表示。公開しない**（D-84）。画面上部に「仮・公開不可」の表示あり |
| `record-s21.mjs` / `record-s22.mjs` | Playwright で 4 タブを操作して録画（`?rec=1` の録画モード。dev サーバーが `http://localhost:5173` にあること） |
| `screencast.mjs` | 高解像度の録画（2 倍＝720×1280 でスクリーンショットを連続で撮り、25fps の mp4 にする） |
| `compose.mjs` + `s21.json` / `s22.json` | 台本どおりに「注目する 1 人を大きく・4 人を下に小さく」並べ、字幕・名前・注記を重ねる。最後の 0.5 秒で冒頭にクロスフェードしてループさせる |

## 台本の考え方（初版からの変更点）

- 0 秒から、風船がふくらむ・お題の画面など「見どころの絵」を出す。ロゴ・待ち画面・黒画面は出さない
- 先に場面と問い（「料理待ち、4人でチキンレース。誰が風船を割る？」「帰省先で、お年玉の話になった」）→ 結果 → **最後にだけ**「言い出しっぺは、URLを送るだけ／登録なしで全員すぐ。SUKIMA」
- 字幕は 1 画面 1 行・太い縁取り・強調語だけ黄色（ブランドの色）。煽り・釣りの言い回しは使わない。上寄りの中央に置き、下と右端の投稿アプリの UI に被せない
- 注目する人を切り替えて視線を誘導する（大きい絵＋下の小さい 4 人に枠）
- 音は入れない。字幕だけで成立する設計（音を入れる場合は権利の心配がないものだけ。PO の判断事項）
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
