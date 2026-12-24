# クイズ大会：問題 30 問の試作（第 2 版・見た目でひっかける問題）

- 作成：2026-12-24（Issue #42。第 1 版 `02-quiz-prototype-30.md` への平沢さんのレビューを受けて）
- 状態：**平沢さんのレビューで作り直し（2026-12-24）**。新しい版は `05-quiz-prototype-v3.md`。この版は記録として残す
- 中身：見た目でひっかける問題 30 問（新しく作った 26 問と、第 1 版から残した 4 問）。なぞなぞは 0 問

## 1. 読み方と返し方

1. 画像を見て、**10 秒以内に** 1 つ選んでから「答え」を開く（本番も時間に追われて答えるため）
2. 自分がひっかかった問題と、つまらない・納得できない問題の番号をメモする
3. Issue に返す。例：`ひっかかった：V-01、V-09。×：V-06。あとは OK`

30 問で約 10 分の見込み【仮定】。スマホで見ると、本番の見え方に近い。

**次に進む目安**：「これは使える」が 15 問以上なら実装へ（第 1 版と同じ目安。15 問は【仮定】）。

## 2. 第 1 版から変えたこと

| 平沢さんの指摘 | 対応 |
| --- | --- |
| I-01〜I-04・I-07・I-11・I-13 は不採用 | 外した |
| 口頭ならひっかかるものも、文字で出すとひっかからない | 読み返せば分かる言葉のひっかけをやめた。同じ理由で、番号の挙がっていない I-05・I-06・I-08〜I-10・I-12・I-14 も外した。残したのは、見た目でひっかける I-15〜I-18 だけ |
| なぞなぞは、選択肢があるとすぐ分かる | 0 問にした。初版から外すかは D-96 で決めてほしい |

## 3. 問題

### V-01

<img src="../../../design/quiz/screenshots/V-01.png" width="300" alt="V-01 の問題画面">

<details><summary>答え</summary>

**木曜日**：曜日の「水」と「木」が、入れかわっています

</details>

### V-02

<img src="../../../design/quiz/screenshots/V-02.png" width="300" alt="V-02 の問題画面">

<details><summary>答え</summary>

**いちばん下（「赤」と書いてあるボタン）**：聞いたのは色。字は読まなくてよかったんです

</details>

### V-03

<img src="../../../design/quiz/screenshots/V-03.png" width="300" alt="V-03 の問題画面">

<details><summary>答え</summary>

**900円**：0円なのは「見るだけ」。小さい字に書いてあります

</details>

### V-04

<img src="../../../design/quiz/screenshots/V-04.png" width="300" alt="V-04 の問題画面">

<details><summary>答え</summary>

**猿も木から落ちる**：「大」も歩けば、「右」の上にも。1字ちがいます

</details>

### V-05

<img src="../../../design/quiz/screenshots/V-05.png" width="300" alt="V-05 の問題画面">

<details><summary>答え</summary>

**同じ**：つなげてみると、同じ色。まわりの色のせいです

<img src="../../../design/quiz/screenshots/V-05-answer.png" width="300" alt="V-05 の答えの画面">

</details>

### V-06

<img src="../../../design/quiz/screenshots/V-06.png" width="300" alt="V-06 の問題画面">

<details><summary>答え</summary>

**8**：7を押そうにも、7のボタンがありません。6の次は8です

</details>

### I-17

<img src="../../../design/quiz/screenshots/I-17.png" width="300" alt="I-17 の問題画面">

<details><summary>答え</summary>

**アリ**：聞いたのは「字」の大きさ。動物ではありません

</details>

### V-07

<img src="../../../design/quiz/screenshots/V-07.png" width="300" alt="V-07 の問題画面">

<details><summary>答え</summary>

**1つある**：「と」が2回。行の終わりと、次の行の頭です

</details>

### V-08

<img src="../../../design/quiz/screenshots/V-08.png" width="300" alt="V-08 の問題画面">

<details><summary>答え</summary>

**7センチ**：左のはしは「2」。9から2を引いて、7センチ

</details>

### V-09

<img src="../../../design/quiz/screenshots/V-09.png" width="300" alt="V-09 の問題画面">

<details><summary>答え</summary>

**6＋2＝9**：「ではない」が、小さくかくれていました

</details>

### V-10

<img src="../../../design/quiz/screenshots/V-10.png" width="300" alt="V-10 の問題画面">

<details><summary>答え</summary>

**10本**：「本」が2つ、まざっています

<img src="../../../design/quiz/screenshots/V-10-answer.png" width="300" alt="V-10 の答えの画面">

</details>

### V-11

<img src="../../../design/quiz/screenshots/V-11.png" width="300" alt="V-11 の問題画面">

<details><summary>答え</summary>

**その日の夜**：7:02と19:05。12時間たっています

</details>

### V-12

<img src="../../../design/quiz/screenshots/V-12.png" width="300" alt="V-12 の問題画面">

<details><summary>答え</summary>

**下**：「目の錯覚で、本当は同じ」と思いましたね？　本当に下が長いです

<img src="../../../design/quiz/screenshots/V-12-answer.png" width="300" alt="V-12 の答えの画面">

</details>

### V-13

<img src="../../../design/quiz/screenshots/V-13.png" width="300" alt="V-13 の問題画面">

<details><summary>答え</summary>

**5**：押せないとは、だれも言っていません

</details>

### V-14

<img src="../../../design/quiz/screenshots/V-14.png" width="300" alt="V-14 の問題画面">

<details><summary>答え</summary>

**89番**：札がさかさま。まわりの字も、ひっくり返っています

</details>

### I-15

<img src="../../../design/quiz/screenshots/I-15.png" width="300" alt="I-15 の問題画面">

<details><summary>答え</summary>

**わたしは、いちばん上**：見るのは場所。名札にだまされました

</details>

### V-15

<img src="../../../design/quiz/screenshots/V-15.png" width="300" alt="V-15 の問題画面">

<details><summary>答え</summary>

**びよういん**：「よ」が大きいほう。「びょういん」は、お医者さん

</details>

### V-16

<img src="../../../design/quiz/screenshots/V-16.png" width="300" alt="V-16 の問題画面">

<details><summary>答え</summary>

**だんご**：数字を見ると120個。棒の長さがデタラメです

</details>

### V-17

<img src="../../../design/quiz/screenshots/V-17.png" width="300" alt="V-17 の問題画面">

<details><summary>答え</summary>

**まん中のボタン**：行の頭をたてに読むと「まんなか」

</details>

### V-18

<img src="../../../design/quiz/screenshots/V-18.png" width="300" alt="V-18 の問題画面">

<details><summary>答え</summary>

**犬**：点は右上。「犬」が集まっていました

</details>

### V-19

<img src="../../../design/quiz/screenshots/V-19.png" width="300" alt="V-19 の問題画面">

<details><summary>答え</summary>

**パン屋**：右上の矢印を見ると、北は右。上とはかぎりません

</details>

### I-16

<img src="../../../design/quiz/screenshots/I-16.png" width="300" alt="I-16 の問題画面">

<details><summary>答え</summary>

**おやすみなさいませ**：よく見ると「ごさいます」と「ごいざます」

</details>

### V-20

<img src="../../../design/quiz/screenshots/V-20.png" width="300" alt="V-20 の問題画面">

<details><summary>答え</summary>

**45**：「の1つ下」が、小さく書いてあります。98の下は45

</details>

### V-21

<img src="../../../design/quiz/screenshots/V-21.png" width="300" alt="V-21 の問題画面">

<details><summary>答え</summary>

**0円**：赤くて大きい字になっただけです

</details>

### V-22

<img src="../../../design/quiz/screenshots/V-22.png" width="300" alt="V-22 の問題画面">

<details><summary>答え</summary>

**14票**：まん中は「止」。ここだけ4画です

</details>

### V-23

<img src="../../../design/quiz/screenshots/V-23.png" width="300" alt="V-23 の問題画面">

<details><summary>答え</summary>

**0個**：丸は全部、白。黒いのは目の錯覚です

</details>

### I-18

<img src="../../../design/quiz/screenshots/I-18.png" width="300" alt="I-18 の問題画面">

<details><summary>答え</summary>

**5つ**：「この」の「の」も、「」の中の「の」も数えます

</details>

### V-24

<img src="../../../design/quiz/screenshots/V-24.png" width="300" alt="V-24 の問題画面">

<details><summary>答え</summary>

**3時**：数字ごと、かたむいています。短い針は3、長い針は12

</details>

### V-25

<img src="../../../design/quiz/screenshots/V-25.png" width="300" alt="V-25 の問題画面">

<details><summary>答え</summary>

**公園**：公園だけ「メートル」。ほかは「キロ」です

</details>

### V-26

<img src="../../../design/quiz/screenshots/V-26.png" width="300" alt="V-26 の問題画面">

<details><summary>答え</summary>

**そんな数字はない**：4も7も、答えのボタンに書いてあります

</details>

## 4. ひっかけ方の内訳（答えを見たあとに）

| ひっかけ方 | なぜ文字で見てもひっかかるか | 問題 |
| --- | --- | --- |
| 思いこみ | いつもの並び・形だと決めつける（カレンダー、時計、グラフ） | V-01、V-06、V-08、V-11、V-14、V-16、V-19、V-21、V-24（9 問） |
| 似た字 | 1 画・1 点だけ違う字を、知っている言葉として読む | V-04、V-10、V-15、V-18、V-22（5 問） |
| 読みとばし | 行の変わり目や、見慣れた文の中の間違いを飛ばす | V-07、V-17、I-16、I-18（4 問） |
| 小さい字 | 大きい字だけ読んで答える | V-03、V-09、V-20、V-25（4 問） |
| 字と見た目のずれ | 書いてある言葉と、色・大きさ・場所が食い違う | V-02、I-17、I-15（3 問） |
| 目の錯覚 | 実際と違って見える | V-05、V-12、V-23（3 問） |
| 画面のお約束 | ボタンの色や役割を、いつものアプリと同じだと思う | V-13、V-26（2 問） |

## 5. どう作ったか

| 手順 | やったこと |
| --- | --- |
| 画像 | 幅 360px の画面として撮影。はみ出しがないことを機械で確認した。元は `design/quiz/` |
| 機械で確認 | 問題 60 字・選択肢 15 字・解説 40 字まで、選択肢 3 つ、番号の重複なし。正解の位置は上 10・中 12・下 8 |
| 答えを伏せて解く | 別の AI に画像だけを見せた。指摘を受けて V-02・V-06・V-26 を言い直し、V-25 を差し替えて、もう一度解かせた |
| 既出の確認 | V-01・V-04・V-06・V-08・V-10・V-12・V-14・V-15・V-22・V-24 だけ、1〜2 回ずつ Web 検索した |

**割り引いて見てほしいこと**

- **人が本当にひっかかるかは、まだ分からない。** AI が画像を解いた結果は、人のひっかかりやすさの証拠にならない
- **V-06 は納得されないおそれがある。** 言い直したあとも、別の AI は「7」と答えた。V-02 も、読み方が分かれるという指摘が残っている
- **V-12 と I-16 は、別の AI が正解できなかった。** V-12 の線は本当に下が約 1 割長く、I-16 の誤字も画像にある。答えは決まるが、難しすぎないかを見てほしい
- 検索では同じ問題は見つからなかったが、本やアプリの中身は調べていない。似た形はある（漢字の中から違う字を探すクイズ、鏡に映った時計を読むクイズ）。残りの問題は、公開する前に検索する
- V-05・V-12・V-23 は昔からある有名な目の錯覚を使い、図は自分たちで描いた。V-12 は「有名な図だから同じ長さ」と思う人をひっかけるため、わざと長さを変えてある

## 6. 実装に進むときに要ること

- **1 問の時間を短くする（D-97）**：設計書の最長 20 秒だと、ゆっくり見直せてしまう。10 秒を勧める【仮定】
- **問題を増やす手間が増える**：30 問のうち 20 問は、1 問ずつ図が要る。設計書 §5.1 の「初版 100 問」と §6.1 の時間の目安は、文字だけの問題が前提なので見直す
- **選択肢の順番を固定する**：I-15・V-20 は、並びが変わると答えが変わるか、成り立たなくなる
- **見え方をそろえる**：似た字の問題は端末の文字の形に左右される。色の問題（V-02・V-05）はダークモードでも同じ色で出す。V-02 は色の見え方が違う人にも解けるか確かめる
- **似たひっかけ方を続けて出さない**：§4 の分類を使って散らす
