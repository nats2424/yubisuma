# ブラフゲーム：問題 30 問の試作

- 作成：2026-12-26（Issue #61）
- 状態：**30 問すべて採用（平沢さん、2026-12-28、Issue #61）。** 実装は `src/games/bluff/questions.ts`。ゲームに出る文はそちらが正
- 2026-12-28 に解説を出典の本文で確かめ直し、BF-07・BF-21 の解説と BF-30 の出典を直した（問題文と答えは変えていない）
- 遊び方・得点・人数などの設計案は `02-design.md`

## 1. 読み方と返し方

本番では、友だちが書いた嘘と本当の答えが混ざって並ぶ。ここでは代わりに、嘘の例 3 つと本当の答えを混ぜてある。

1. 問題を読んで、**自分ならどんな嘘を書くか**を少し考える
2. 4 つから本当だと思うものを選び、「答え」を開く
3. **騙された問題**と、**つまらない・嘘が思いつかない・知っていた問題**の番号を Issue に返す。例：`騙された：BF-03、BF-11。×：BF-25。あとは OK`

30 問で約 10 分の見込み【仮定】。

## 2. 問題

### BF-01

**1926年、アメリカの大統領は、料理用に届いた【　】を食べずにペットにした**

① 七面鳥　② ロブスター　③ アライグマ　④ 子ブタ

<details><summary>答え</summary>

**③ アライグマ**：感謝祭のごちそう用だった。クーリッジ大統領はレベッカと名づけて飼った

- 嘘の例：七面鳥／ロブスター／子ブタ
- なぜ騙せるか：「料理用」と聞くと、食べ物になる動物しか浮かばない
- 出典：[History](https://www.history.com/articles/the-thanksgiving-raccoon-that-became-a-presidential-pet)

</details>

### BF-02

**デンマークでは、25歳の誕生日に独身だと、友だちに【　】をかけられる**

① シナモン　② ビール　③ 塩　④ チョコソース

<details><summary>答え</summary>

**① シナモン**：頭から足まで粉だらけにされる

- 嘘の例：塩／チョコソース／ビール
- なぜ騙せるか：かける物は何でもありえるので、罰ゲームらしい嘘がどれも通る
- 出典：[デンマーク政府観光局](https://www.visitdenmark.com/denmark/things-do/traditions-lifestyle/danish-traditions)
- 気になる点：独身いじりに聞こえないか

</details>

### BF-03

**1987年、アメリカ西海岸のシャチのあいだで、頭に【　】をのせるのが流行した**

① カモメの羽　② ヒトデ　③ クラゲ　④ 死んだサケ

<details><summary>答え</summary>

**④ 死んだサケ**：1頭のメスが始め、3つの群れに広まった

- 嘘の例：クラゲ／ヒトデ／カモメの羽
- なぜ騙せるか：「頭にのせる」から、帽子や飾りに見える物を想像する
- 出典：[National Geographic](https://www.nationalgeographic.com/animals/article/orcas-puget-sound-salmon-hats-killer-whales)

</details>

### BF-04

**YouTubeは、最初は【　】のサイトになるはずだった**

① 中古車販売　② 料理教室　③ 出会い　④ ペット自慢

<details><summary>答え</summary>

**③ 出会い**：共同創業者が2016年に語った話。相手探しの自己紹介動画をのせる計画だった

- 嘘の例：料理教室／ペット自慢／中古車販売
- なぜ騙せるか：動画に向いていそうな題材なら、何でも本当に聞こえる
- 出典：[Tubefilter](https://www.tubefilter.com/2016/03/15/youtube-dating-site-steve-chen/amp/)

</details>

### BF-05

**ダーウィンは結婚するか迷い、いい点を書き出した。その1つが「【　】よりはいい」**

① 借金　② 犬　③ 船酔い　④ 母の小言

<details><summary>答え</summary>

**② 犬**：1838年ごろのメモ。このあと、ちゃんと結婚した

- 嘘の例：船酔い／借金／母の小言
- なぜ騙せるか：何を入れても笑えるので、いちばん笑える嘘に票が入る
- 出典：[ダーウィン書簡プロジェクト](https://darwinproject.ac.uk/tags/about-darwin/family-life/darwin-marriage)
- 気になる点：「妻を犬と比べた」と不快に感じる人がいないか

</details>

### BF-06

**1965年、宇宙飛行士がこっそり宇宙に持ちこんで、議会で問題になったのは【　】**

① ウイスキー　② サンドイッチ　③ 恋人の写真　④ ハムスター

<details><summary>答え</summary>

**② サンドイッチ**：コンビーフのサンドイッチ。パンくずが船内にただよった

- 嘘の例：ウイスキー／ハムスター／恋人の写真
- なぜ騙せるか：「議会で問題」と聞くと、もっと危ない物を想像する
- 出典：[スミソニアン航空宇宙博物館](https://airandspace.si.edu/stories/editorial/how-astronaut-smuggled-sandwich-space)

</details>

### BF-07

**スコットランドの言葉には、【　】を表す単語が421個ある**

① 雨　② 二日酔い　③ 羊　④ 雪

<details><summary>答え</summary>

**④ 雪**：グラスゴー大学の調査。昔から今までの言葉を集めて数えた

- 嘘の例：雨／羊／二日酔い
- なぜ騙せるか：スコットランドといえば雨・羊・お酒、という印象が先に立つ
- 出典：[グラスゴー大学](https://www.gla.ac.uk/news/archiveofnews/2015/september/headline_424233_en.html)

</details>

### BF-08

**イスラエルの大学は、6匹の金魚に【　】を教えることに成功した**

① 飼い主の見分け方　② かくれんぼ　③ 車の運転　④ じゃんけん

<details><summary>答え</summary>

**③ 車の運転**：車輪つきの水そうで、部屋の中の的まで走れた

- 嘘の例：かくれんぼ／じゃんけん／飼い主の見分け方
- なぜ騙せるか：金魚は水から出られない、と思いこんでいる
- 出典：[NBC News](https://www.nbcnews.com/news/world/israeli-scientists-teach-goldfish-drive-robotic-car-land-rcna11734)

</details>

### BF-09

**アイスランドには、いい感じになった相手が【　】でないかを調べるアプリがある**

① 借金もち　② 友だちの元カレ　③ 親せき　④ 既婚者

<details><summary>答え</summary>

**③ 親せき**：人口が少ないため。スマホどうしを当てると、祖父母が同じなら警告が出る（2013年の報道）

- 嘘の例：既婚者／借金もち／友だちの元カレ
- なぜ騙せるか：恋愛の心配ごとといえば浮気やお金、と自分の国の感覚で考える
- 出典：[NBC News](https://www.nbcnews.com/tech/gadgets/anti-incest-app-built-iceland-college-students-flna1C9392483)
- 気になる点：いまも配信中かは未確認

</details>

### BF-10

**1876年、アメリカのケンタッキー州で、空から【　】がふってきた**

① 肉　② トウモロコシ　③ 魚　④ ミルク

<details><summary>答え</summary>

**① 肉**：牛肉のような肉片。ハゲワシが吐いたという説が有力

- 嘘の例：魚／ミルク／トウモロコシ
- なぜ騙せるか：「ケンタッキーで肉」は、できすぎていて逆に嘘に見える
- 出典：[Scientific American](https://www.scientificamerican.com/blog/running-ponies/the-great-kentucky-meat-shower-mystery-unwound-by-projectile-vulture-vomit/)
- 気になる点：食事中だと解説が少し気持ち悪い

</details>

### BF-11

**アマゾンができたばかりのころ、社員の机は【　】に脚をつけたものだった**

① ドア　② 売れ残りの本　③ 段ボール箱　④ ビールケース

<details><summary>答え</summary>

**① ドア**：机を買うより、ドアを買うほうが安かった

- 嘘の例：段ボール箱／売れ残りの本／ビールケース
- なぜ騙せるか：アマゾンといえば本と段ボール、という連想がじゃまをする
- 出典：[Amazon](https://www.aboutamazon.com/working-at-amazon/how-a-door-became-a-desk-and-a-symbol-of-amazon)

</details>

### BF-12

**マクドナルドは昔、子どものために【　】味のブロッコリーを試作した**

① 風船ガム　② フライドポテト　③ コーラ　④ チョコ

<details><summary>答え</summary>

**① 風船ガム**：当時の社長が2014年に明かした。子どもは味に戸惑ったという

- 嘘の例：チョコ／コーラ／フライドポテト
- なぜ騙せるか：もっとおいしそうな味や、マクドナルドらしい味を選びたくなる
- 出典：[CBS News](https://www.cbsnews.com/news/why-mcdonalds-created-bubble-gum-flavored-broccoli)
- 気になる点：社長の発言が根拠で、会社の正式発表はない

</details>

### BF-13

**詩人のバイロンは、大学で犬を飼えないので、代わりに【　】を飼った**

① ブタ　② クマ　③ ヤギ　④ フクロウ

<details><summary>答え</summary>

**② クマ**：ケンブリッジ大学の決まりは「犬は禁止」だった

- 嘘の例：ヤギ／ブタ／フクロウ
- なぜ騙せるか：犬の代わりなら同じくらいの大きさだろう、と考える
- 出典：[トリニティ・カレッジ](https://www.trin.cam.ac.uk/news/the-byrothon-a-24-hour-reading-of-alumnus-lord-byrons-works/)

</details>

### BF-14

**フィンランド語には、「家でひとり、【　】で酒を飲む」という意味の単語がある**

① ふとんの中　② 真っ暗な部屋　③ 下着姿　④ サウナ

<details><summary>答え</summary>

**③ 下着姿**：カルサリキャンニ。国の広報サイトでも紹介されている

- 嘘の例：サウナ／真っ暗な部屋／ふとんの中
- なぜ騙せるか：フィンランドといえばサウナ、が強すぎる
- 出典：[NBC News](https://www.nbcnews.com/better/pop-culture/embracing-p-ntsdrunk-finnish-way-drinking-alone-your-underwear-ncna896516)、[thisisFINLAND](https://finland.fi/?p=43985)
- 気になる点：下ネタに寄った嘘が出やすい

</details>

### BF-15

**カナダとデンマークは無人島を取り合い、上陸すると旗と【　】を置いて帰った**

① 自分の国のお菓子　② お酒　③ チーズ　④ 国王の写真

<details><summary>答え</summary>

**② お酒**：なぜ酒なのかは、はっきりしない。2022年に島を分けて解決した

- 嘘の例：チーズ／国王の写真／自分の国のお菓子
- なぜ騙せるか：領土の争いと聞くと、まじめな物を置いたと思う
- 出典：[米国議会図書館](https://blogs.loc.gov/law/2022/06/the-hans-island-peace-agreement-between-canada-denmark-and-greenland/)

</details>

### BF-16

**世界初のウェブカメラが映していたのは【　】**

① 研究室の金魚　② 駐車場　③ コーヒーポット　④ トイレの行列

<details><summary>答え</summary>

**③ コーヒーポット**：コーヒーが残っているかを席から見るため。カメラは1991年、ネット公開は1993年

- 嘘の例：駐車場／研究室の金魚／トイレの行列
- なぜ騙せるか：「世界初」なので、もっと立派な目的があると思う
- 出典：[ケンブリッジ大学](https://www.cl.cam.ac.uk/coffee/qsf/timeline.html)

</details>

### BF-17

**コロンビアには、年が明けるとすぐ【　】を持って近所を走る風習がある**

① 枕　② 生きたニワトリ　③ フライパン　④ スーツケース

<details><summary>答え</summary>

**④ スーツケース**：旅行にたくさん行ける1年になるように、という願かけ

- 嘘の例：フライパン／枕／生きたニワトリ
- なぜ騙せるか：新年の縁起物だと思い、音の出る物や生き物を考える
- 出典：[Western Union](https://www.westernunion.com/blog/en/colombia-new-year-traditions/)、[Euronews](https://www.euronews.com/2020/12/31/here-s-how-colombians-celebrate-new-year-s-eve)

</details>

### BF-18

**魚と組んで狩りをするタコは、ときどき仲間の魚を【　】**

① すみで隠す　② 岩に閉じこめる　③ おとりにする　④ なぐる

<details><summary>答え</summary>

**④ なぐる**：水中の撮影で8回確認された。理由ははっきりしない

- 嘘の例：おとりにする／岩に閉じこめる／すみで隠す
- なぜ騙せるか：「仲間」とあるので、作戦らしい行動を考える
- 出典：[Smithsonian Magazine](https://www.smithsonianmag.com/smart-news/video-octopuses-sucker-punching-fish-180976629/)
- 気になる点：動詞で答える唯一の問題。書きにくくないか

</details>

### BF-19

**ネットオークションのeBayで最初に売れたのは、こわれた【　】**

① トースター　② ラジカセ　③ ギター　④ レーザーポインター

<details><summary>答え</summary>

**④ レーザーポインター**：1995年に14.83ドルで落札。買った人は20年後もまだ持っていた

- 嘘の例：ギター／トースター／ラジカセ
- なぜ騙せるか：こわれていても直して使えそうな物を選んでしまう
- 出典：[eBay](https://www.ebayinc.com/stories/news/meet-the-buyer-of-the-broken-laser-pointer/)
- 気になる点：答えだけ長くて目立つ

</details>

### BF-20

**1518年、いまのフランスの町で、数百人が【　】をやめられなくなった**

① 歌うこと　② 笑うこと　③ しゃっくり　④ おどること

<details><summary>答え</summary>

**④ おどること**：ストラスブールで1か月以上続いた。原因はいまも分かっていない

- 嘘の例：笑うこと／しゃっくり／歌うこと
- なぜ騙せるか：止まらないものといえば、笑いやしゃっくりが先に浮かぶ
- 出典：[The Public Domain Review](https://publicdomainreview.org/essay/the-dancing-plague-of-1518/)
- 気になる点：死者が出たという記録もあるので、解説は軽くしすぎない

</details>

### BF-21

**第二次世界大戦中、アメリカは動物の【　】にミサイルを操縦させる研究をしていた**

① カラス　② イルカ　③ ハト　④ サル

<details><summary>答え</summary>

**③ ハト**：3羽が的をつついて向きを変える仕組み。軍が最後まで疑い、計画は打ち切られた

- 嘘の例：イルカ／サル／カラス
- なぜ騙せるか：賢そうな動物から順に疑う
- 出典：[Smithsonian Magazine](https://www.smithsonianmag.com/smithsonian-institution/bf-skinners-pigeon-guided-rocket-53443995/)

</details>

### BF-22

**スウェーデンでは、クリスマスイブの午後3時に、おおぜいがテレビで【　】を見る**

① ドナルドダック　② 手品の特番　③ ホーム・アローン　④ トナカイの競走

<details><summary>答え</summary>

**① ドナルドダック**：1959年から続く番組で、毎年の視聴数は国内で3位以内の常連（2017年の報道）

- 嘘の例：ホーム・アローン／トナカイの競走／手品の特番
- なぜ騙せるか：北欧らしいものか、日本でもおなじみの映画を選んでしまう
- 出典：[The Local](https://www.thelocal.se/20171222/donald-duck-so-popular-swedes-put-down-their-mobiles-at-christmas)

</details>

### BF-23

**1913年、アメリカの夫婦が小包郵便でおばあちゃんの家に送ったのは【　】**

① 入れ歯　② 飼っていた猫　③ 生後8か月の息子　④ 焼きたてのケーキ

<details><summary>答え</summary>

**③ 生後8か月の息子**：送料は15セント。荷物の重さの上限ぎりぎりだった

- 嘘の例：焼きたてのケーキ／飼っていた猫／入れ歯
- なぜ騙せるか：「小包」と聞くと、箱に入る物しか考えない
- 出典：[Smithsonian Magazine](https://www.smithsonianmag.com/smart-news/brief-history-children-sent-through-mail-180959372/)

</details>

### BF-24

**プチプチ（気泡シート）は、もともと【　】として作られた**

① 座ぶとん　② 壁紙　③ 救命胴衣　④ 子どものおもちゃ

<details><summary>答え</summary>

**② 壁紙**：1957年に作ろうとしたのは、でこぼこの壁紙だった

- 嘘の例：救命胴衣／座ぶとん／子どものおもちゃ
- なぜ騙せるか：空気の粒から、浮く・やわらかい用途を考える
- 出典：[Smithsonian Magazine](https://www.smithsonianmag.com/innovation/accidental-invention-bubble-wrap-180971325/)

</details>

### BF-25

**冬になると、トナカイの【　】は金色から青に変わる**

① 目　② 角　③ ひづめ　④ 鼻

<details><summary>答え</summary>

**① 目**：目の奥の光をはね返す層の色が変わり、暗い冬でも見やすくなる

- 嘘の例：角／鼻／ひづめ
- なぜ騙せるか：トナカイといえば赤い鼻と角、に引っぱられる
- 出典：[英国王立協会](https://royalsociety.org/news/2013/arctic-reindeer-eyesight-adaption)
- 気になる点：体の部分しか答えがなく、嘘の幅がせまい

</details>

### BF-26

**ベネズエラの首都には、クリスマス前の朝、道路を止めて【　】で教会に行く習慣がある**

① はだし　② パジャマ　③ ローラースケート　④ ロバ

<details><summary>答え</summary>

**③ ローラースケート**：12月16日からイブまで、朝のミサにすべって行く

- 嘘の例：パジャマ／はだし／ロバ
- なぜ騙せるか：教会に行くと聞くと、つつましい格好や昔ながらの乗り物を想像する
- 出典：[NBC News](https://www.nbcnews.com/news/latino/parrandas-posadas-burning-devil-fun-latino-holiday-traditions-n690146)
- 気になる点：いまも盛んかは未確認

</details>

### BF-27

**ひとりぼっちのペットのオウムのために、研究者がオウムに教えたのは【　】**

① ビデオ通話　② 鏡の使い方　③ ひとりしりとり　④ 子守歌

<details><summary>答え</summary>

**① ビデオ通話**：ベルを鳴らすと、画面でほかのオウムを選んで話せる

- 嘘の例：子守歌／ひとりしりとり／鏡の使い方
- なぜ騙せるか：オウムといえばおしゃべり、で声の遊びを考える
- 出典：[グラスゴー大学](https://www.gla.ac.uk/news/headline_1069444_en.html)

</details>

### BF-28

**フィンランドの「奥さま運び」の世界大会、賞品は奥さんの体重と同じ重さの【　】**

① ビール　② サーモン　③ チーズ　④ じゃがいも

<details><summary>答え</summary>

**① ビール**：メダルも賞金もなく、もらえるのはビールだけ

- 嘘の例：じゃがいも／チーズ／サーモン
- なぜ騙せるか：重さで量る賞品なので、食べ物だと思いこむ
- 出典：[Euronews](https://www.euronews.com/culture/2025/07/04/everything-you-need-to-know-about-the-wife-carrying-world-championship-in-finland)
- 気になる点：勘で当たりやすい。体重の話が嫌な人もいる

</details>

### BF-29

**月の石を持ち帰ったアポロ11号の3人は、【　】にサインした**

① 秘密を守る契約書　② 忘れ物の届け出　③ 税関の申告書　④ 月の土地の権利書

<details><summary>答え</summary>

**③ 税関の申告書**：出発地は「月」、荷物は「月の石と月のちり」と書いてある

- 嘘の例：秘密を守る契約書／忘れ物の届け出／月の土地の権利書
- なぜ騙せるか：人類初の偉業なので、おおげさな書類を想像する
- 出典：[英国国立宇宙センター](https://www.spacecentre.co.uk/collections/categories/apollo/us-customs-declaration-signed-by-the-returning-apollo-11-crew/)、[Flexport](https://www.flexport.com/blog/apollo-11-astronauts-cleared-moon-customs/)
- 気になる点：「報告書」など、ほかの本当の答えを書かれるおそれ

</details>

### BF-30

**ヘリコプターでサイを運ぶときは、横に寝かせるより【　】ほうが、息が楽になる**

① 水にうかべる　② 網で丸める　③ 逆さにつるす　④ 立たせておく

<details><summary>答え</summary>

**③ 逆さにつるす**：12頭をクレーンでつるして確かめ、2021年にイグ・ノーベル賞をとった

- 嘘の例：立たせておく／網で丸める／水にうかべる
- なぜ騙せるか：いちばん体に悪そうな運び方なので、まっさきに外してしまう
- 出典：[コーネル大学](https://news.cornell.edu/stories/2021/02/upside-down-can-be-right-way-rhino-transport)（息が楽になる・12頭・クレーン）、[CBS News](https://www.cbsnews.com/news/improbably-research-ig-nobel-rhinos-upside-down)（イグ・ノーベル賞）

</details>

## 3. 選び方

候補を 40 問あまり集め、次の順にしぼった。

1. **出典の本文を開いて確かめる。** 30 問とも、出典にのせたページの本文で答えを確認した（2026-12-26）。解説の細かい部分（BF-04・07・12・21・30 の補足）は検索結果の要約によるものがあったため、採用後の 2026-12-28 に本文で確かめ直した
2. **答えを伏せて別の AI に解かせる**（39 問、1 回）。勘ですぐ当たる問題と、「嘘のつもりで書いた答えが本当になる」問題を外すか直した
3. テストのあとに文面を直した 11 問（BF-11・12・13・14・15・17・21・23・26・29・30）は、もう一度は解かせていない

### 外した問題（作り直すときの参考）

| 題材（答え） | 外した理由 |
| --- | --- |
| スウェーデンが輸入しているもの（ゴミ） | 石油や食べ物と書いても本当になる |
| 中国の城壁をくっつけたもの（もち米） | 石灰や泥と書いても本当になる |
| Google が草刈りにやとったもの（ヤギ） | ヤギか羊の二択になる |
| タイヤの製造数でギネスにのった会社（レゴ） | 有名。嘘が実在の会社名だけになる |
| コアラにある、人間とそっくりなもの（指紋） | 有名で、知らなくても思いつく |
| 自由の女神の昔の役目（灯台） | 形と場所で分かる |
| QR コードのヒント（囲碁） | 見た目で分かる。日本では開発の話が有名 |
| 寝ている人を起こす火災警報器（わさび） | 日本のイグ・ノーベル賞として有名 |
| 牛のおしりに描くとライオンよけになるもの（目） | BF-25 と答えが同じ |
| 大統領の葬式で暴言をはいたオウム、便所と間違えられた黒いポスト、東京タワーの鉄は戦車 | 確かな出典が見つからない、または 1 人の証言しかない |
| 柿の種の形、マリオの名前、わたあめと歯医者、ゴジラの声 | 雑学として有名（作る側の判断） |

## 4. 分かっていないこと

- **人が本当に騙されるかは、まだ確かめていない。** 「なぜ騙せるか」は作る側の見込み
- **検索すれば、どの問題も答えは出る。** 出典で確かめられる事実だけを使うため、これは避けられない。商品名の由来のような、名前だけで検索できる問題を減らし、書く時間を 45 秒に切ることで対応する
- 知っている人がいるかもしれない問題（別の AI の推定で「中くらい」）：BF-04・06・10・11・15・16・20・21・23・24
- 海外の話題が中心で、日本の話題は 0 問。日本の候補は有名なものが多く、残らなかった。足したければ次の版で探す
- Fibbage などの既存ゲームに同じ題材があるかは調べていない。問題文は写さず、出典から自分たちで書いた

## 5. 同じ回に続けて出さない組

| 組 | 問題 |
| --- | --- |
| クリスマス・年越し | BF-17・22・26 |
| 北欧 | BF-02・09・14・22・28 |
| お酒 | BF-14・15・28 |
| 動物に何かを教える・させる | BF-08・21・27 |
| 変わったペット | BF-01・13 |
| 宇宙 | BF-06・29 |
| ネットの会社 | BF-04・11・19 |
