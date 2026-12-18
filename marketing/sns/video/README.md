# 動画の作り方（型 A：デモモードの自動録画＋字幕）

Issue #17（2026-12-18）で S-2-1・S-2-2 を作ったときの手順。AI（Claude）が GitHub Actions の中で実行した。

| ファイル | 中身 |
| --- | --- |
| `S-2-1-fukuramasero.mp4` | S-2-1「ふくらませろ！」18 秒・字幕のみ・音なし。**PO の確認待ち** |
| `S-2-2-draft-no-voice-DO-NOT-POST.mp4` | S-2-2 の声の直前までの版。**作り手の一言と声は未確定のため入れていない。公開しない**（D-84） |
| `record-s21.mjs` / `record-s22.mjs` | Playwright で 4 タブを操作して録画（`?rec=1` の録画モード。dev サーバーが `http://localhost:5173` にあること） |
| `compose.mjs` + `s21.json` / `s22.json` | 4 本を 2×2 に並べ、字幕（ASS）・名前・「※プレイは自動操作による再現です」を重ねる |

## 手順

```
npm run dev -- --port 5173 &
node record-s21.mjs /tmp/s21 7
node compose.mjs /tmp/s21 S-2-1-fukuramasero.mp4 s21.json
node record-s22.mjs /tmp/s22 7
node compose.mjs /tmp/s22 out.mp4 s22.json
```

- 道具：`playwright-core`、`ffmpeg-static`（`/tmp/tools` に npm で入れた）、システムの `chromium`、日本語フォント `fonts-noto-cjk`。スクリプトの先頭の import パスと `FFMPEG` 環境変数で場所を変える。Playwright の動画録画には専用の ffmpeg が要るので、`ffmpeg-static` を `~/.cache/ms-playwright/ffmpeg-1013/ffmpeg-linux` にコピーした
- 字幕は `ffmpeg-static` に drawtext がないため ASS（libass）で入れている
- 録画の画面は 360×640。解像度は低いので、画質を上げるなら `deviceScaleFactor` と動画のサイズを見直す
- 注意：webm は画面が変わらない間コマがない。`compose.mjs` は先に 25fps の mp4 に直してから切り出す（直さないと開始位置がずれる）
- 動画の場面は、実際のゲームの進み方に合わせて字幕の秒数を決める（`s21.json`・`s22.json`）。結果が台本と変わったら字幕を直す
- シード（`seed=7`）と操作の時刻は固定しているが、画面の時計は実時間なので、撮り直すと秒数が少しずれる。**秒数は撮った動画を見て合わせる**
