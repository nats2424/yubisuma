#!/usr/bin/env bash
# 声の聞き比べ（D-71）を、VOICEVOX のエンジン（http://127.0.0.1:50021）から書き出す補助スクリプト。
# VOICEVOX のアプリを起動しているパソコンで使う（アプリが起動している間はエンジンも動いている）。
# GUI で書き出せるなら、このスクリプトは使わなくてよい（README の手順 A）。
# 使い方：bash make-samples.sh   → このフォルダに c1-<声>.wav ができる
# 話者の番号は VOICEVOX のバージョンで変わりうるので、先に下の 1 行で名前と番号を確かめる：
#   curl -s http://127.0.0.1:50021/speakers | python3 -m json.tool | less
set -euo pipefail
cd "$(dirname "$0")"
ENGINE="${ENGINE:-http://127.0.0.1:50021}"
# 名前=話者の番号（ノーマルのスタイル）。番号は要確認（上の /speakers で確かめて直す）
VOICES=("meimei-himari=14" "kenzaki-mesuo=21" "kyushu-sora=16")
# 話す速さ（1.0 が標準）。落ち着いた語りにするため少しだけ遅くする
SPEED="${SPEED:-0.95}"

for pair in "${VOICES[@]}"; do
  name="${pair%%=*}"; id="${pair##*=}"
  parts=()
  i=0
  while IFS= read -r line || [ -n "$line" ]; do
    [ -z "$line" ] && continue
    i=$((i + 1))
    q=$(curl -sf -X POST "$ENGINE/audio_query?speaker=$id" --get --data-urlencode "text=$line")
    # 話速と、文のあいだの間（後ろの無音）を整える
    q=$(printf '%s' "$q" | python3 -c "import json,sys; d=json.load(sys.stdin); d['speedScale']=float(sys.argv[1]); d['postPhonemeLength']=0.35; print(json.dumps(d))" "$SPEED")
    f="tmp-$name-$i.wav"
    curl -sf -X POST "$ENGINE/synthesis?speaker=$id" -H 'Content-Type: application/json' -d "$q" -o "$f"
    parts+=("$f")
  done < script-c1.txt
  # ffmpeg があれば 1 本につなぐ。なければ文ごとのファイルのまま残す
  if command -v ffmpeg >/dev/null 2>&1; then
    : > "list-$name.txt"
    for f in "${parts[@]}"; do echo "file '$f'" >> "list-$name.txt"; done
    ffmpeg -loglevel error -y -f concat -safe 0 -i "list-$name.txt" "c1-$name.wav"
    rm -f "${parts[@]}" "list-$name.txt"
    echo "できた：c1-$name.wav"
  else
    echo "ffmpeg がないので文ごとのファイルのまま：${parts[*]}"
  fi
done
