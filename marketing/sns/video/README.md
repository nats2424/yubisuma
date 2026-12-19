# 動画の作り方（型 A：デモモードの自動録画＋字幕）

Issue #17（2026-12-18）で作り、Issue #19（2026-12-19）のレビュー（PO・もち）を受けて作り直した（v2）。AI（Claude）が GitHub Actions の中で実行した。

| ファイル | 中身 |
| --- | --- |
| `S-2-1-fukuramasero.mp4` | S-2-1「ふくらませろ！」v2・15.4 秒・1080×1920・字幕のみ・音なし・ループ。**PO の確認待ち** |
| `S-2-2-draft-no-voice-DO-NOT-POST.mp4` | S-2-2 v2（16 秒）の声の直前までの版。**作り手の一言と声は未確定のため入れていない。公開しない**（D-84） |
| `record-s21.mjs` / `record-s22.mjs` + `screencast.mjs` | Playwright で 4 タブを操作し、画面を高解像度（deviceScaleFactor 2・720×1280）で録る（`?rec=1` の録画モード。dev サーバーが `http://localhost:5173` にあること） |
| `compose2.mjs` + `s21.json` / `s22.json` | 注目する 1 人を大きく・ほかの 3 人を小さく並べ、場面ごとに大きい人を切り替える。縁取り＋強調色の字幕・名前・「※プレイは自動操作による再現です」を重ね、終わりの札から冒頭の絵に戻してループさせる |

## 手順

```
npm run dev -- --port 5173 &
node record-s21.mjs /tmp/s21 7
node compose2.mjs /tmp/s21 S-2-1-fukuramasero.mp4 s21.json
node record-s22.mjs /tmp/s22 7
node compose2.mjs /tmp/s22 S-2-2-draft-no-voice-DO-NOT-POST.mp4 s22.json
```

- 道具：`playwright-core`、`ffmpeg-static`（`/tmp/tools` に npm で入れた）、システムの `chromium`、日本語フォント `fonts-noto-cjk`。スクリプトの先頭の import パスと `FFMPEG` 環境変数で場所を変える
- 録画は Playwright の `recordVideo` を使わない。`recordVideo` は画面を縮小しかしないため、`deviceScaleFactor` を上げても 360×640 のままになる。`screencast.mjs` が CDP の screencast（実際の画素数のコマ）を集めて 25fps の mp4 にする
- 字幕は `ffmpeg-static` に drawtext がないため ASS（libass）。強調する語は台本の字幕で `[ ]` で囲むと色が変わる。1 場面 1 行・中央寄り・下部と右端（ショートの UI）を空ける
- 構成（v2）：0 秒に「割れる」瞬間（S-2-2 は問いの画面）→ 冒頭 3 秒で場面と問い → 結果 → 最後にだけ「URLひとつ、登録なしで全員すぐ。SUKIMA」。最後の 0.6 秒で札を消し、冒頭と同じ絵・同じ字幕に戻る（ループ）
- 場面の秒数（`s21.json`・`s22.json` の `segs`・`caps`）は、実際のゲームの進み方に合わせてある。撮り直すと画面の時計が実時間なので秒数が少しずれる。**秒数は撮った動画を見て合わせる**（イベントの時刻は `startAt` からの秒）
- 音は入れていない（字幕だけで成立）。入れるなら効果音か、YouTube オーディオライブラリの曲だけ
