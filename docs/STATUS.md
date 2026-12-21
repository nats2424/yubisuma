# いまの状況（引き継ぎ用）

新しいセッションで作業を再開するときは、このファイル → `docs/NORTH_STAR.md` → `docs/DECISIONS.md` → `CLAUDE.md` の順に読めば、会話の履歴なしで続きから始められる。
オーケストレーターは、区切りのよいところでこのファイルを更新する。

- 最終更新：2026-12-18（Issue #17：S-2-1 を制作、S-2-2 を声の直前まで制作、X-2-2 の★を確認、本ファイルの古い記述を修正）。同日の前の更新：GitHub Issue #10・#12 の PO 判断を反映（D-83〜D-87。@claude メンション用の GitHub Actions を追加）。それ以前：2026-12-13（名前 PATTO・ハンドル patto_works・一言の約束そのまま で決定）、2026-11-26（ブランド決定：WATTO〈確認待ち〉・一言の約束・性格。前からの判断待ちを決定。SNS 計画に型 C〈もしもストーリー〉と AI ボイス。Umami 登録・設定完了、本番からの送信を確認〈US リージョン〉）
- 依頼の窓口：「Agent roles directory structure」セッション（オーケストレーター）に一本化。作業ブランチは `claude/agent-roles-directory-x2dzcl`
- 旧セッション「マルチプレイミニゲームサイト」は使わない（中身は PR #1 で `main` に取り込み済み）

## 終わったこと
- SUKIMA（Vite + React の Web 版）のオンライン対戦の堅牢化、不具合・セキュリティ修正、デザイン案 B の適用 → PR #1 で `main` にマージ済み（テスト 222 件通過）
- 役割ごとのエージェント体制（`.claude/agents/`、`.claude/agent-roles/`、担当範囲チェック、提案のレビュー手順）
- ターゲット・ユーザージャーニー・PMF 戦略・マーケティング計画（`docs/dev/06`〜`10`）。飲み会は狙わず、最優先は「通話しながら」と「ひとり用」
- SNS 運用計画（`marketing/sns/plan.md`）と調査（`marketing/sns/research/`）
- 組織の方向（`docs/NORTH_STAR.md`、PO 確認済み）：SUKIMA は 1 作品目で、最優先は SNS のフォロワーを増やすこと

## 進行中
- **GitHub Actions（2026-12-18）**：Issue・PR で `@claude` とメンションすると Claude Code が動く `.github/workflows/claude.yml` を PR #13 で main に追加。認証は PO の Claude Pro の長期トークン（secret `CLAUDE_CODE_OAUTH_TOKEN`。従量課金の API キーは使わない）。起動できるのはリポジトリの持ち主・メンバー・共同編集者だけ。もち（Muse）から Issue 経由で指示を出すための入口。**Claude GitHub App のインストールと secret の登録は完了済みで、@claude のテストも 2026-12-18 に成功している**（PO 待ちはなし）
- **2 週目パックの変更（2026-12-17、Issue #10）**：多数派のお題を「お年玉をあげる側になって思うのは？ 大人になった／財布が痛い」に（D-83、X-2-3 も同じ）。S-2-2 は声付き（D-84）で、声（D-71）は PO が PC の VOICEVOX で聞き比べて決める。作り手の一言は案「PATTOです。お年玉を渡す側になって、やっと大人になった気がしました。」で、**未確定（PO の文言の最終確認待ち。確定扱いにしない）**。声が決まるまで S-2-2 は字幕だけで確定・予約しない。**2026-12-18（Issue #17）**：S-2-1 は制作済み（`marketing/sns/video/S-2-1-fukuramasero.mp4`、PO の確認待ち）。S-2-2 は声を入れる直前まで制作済み（`S-2-2-draft-no-voice-DO-NOT-POST.mp4`。作り手の一言と声は入れていない・公開しない）。作り方は `marketing/sns/video/README.md`。**次**：PO が動画を確認・承認（Actions で進められる範囲と、PO の PC〈VOICEVOX〉が要る範囲の切り分けは Issue #10 に報告）。X-2-2 の★「4人でやると毎回ばらけます」は、**録画では確かめられない**（Issue #17：タップが台本の自動操作なので人のばらつきは出ない）。代案は `packs/week-02.md` の X-2-2
- **SNS アカウント（2026-12-17）**：Instagram・Threads の `@patto_works` を作成済み（プロフィール・画像・リンク設定済み。Instagram はクリエイターアカウント・二段階認証あり。個人アカウントとはアカウントセンターを分離）。両方もち（Muse）と連携済みで、予約・公開・反応確認はもちが担当（投稿は PO の承認後）。フォローは意図的にしていない（必要になったら候補を PO に出して承認後）。残り：YouTube のリンク欄（PO が PC で）、TikTok は 3 週目ごろ
- **X の方針（2026-12-17、Issue #12）**：信頼型 7 割（判断の記録・AI 運用の実況・数字の公開）（D-85）、施策は成果まで追い「仮説→やったこと→結果→次」で書く（D-86）、口調は少しくだける（D-87）。3 週目のパックから適用。PO は投稿前の事実確認と週末の X の数字の共有
- **投稿の記録**：実際に出した投稿は `marketing/sns/posted-log.md`（もち〈外部の進捗管理役〉が読む前提で、main にも反映する）。2026-12-17 に X-1-2（画像 4 枚＋返信にリンク）を投稿済み
- **X のフォロー（2026-12-17）**：候補 `marketing/sns/follow-list.md`（27）。PO が約 15 件フォローしたところで X の制限（新しいアカウントのフォロー上限）でエラー。残りは日を空けて 1 日 10 件ずつ
- **X の運用（2026-12-14）**：固定投稿への返信（SUKIMA の紹介・ひとり用リンク）を PO が投稿済み。**通知の予定**：12/17（木）19:30 に X-1-2、12/19（土）11:30 に X-1-3 の本文とやることを PO に通知（このセッションへの一回きりの予定）。毎週日曜 19:41（日本時間）に次週の投稿予定と毎週の作業を通知する定例（このセッション宛て）。日曜の定例で、その週の各投稿の 30 分前通知を作る
- **おためし部屋（J-37）を PR #8 で main に反映（2026-12-13）**：`#/trial`・`#/trial/reaction`・`#/trial/rush`、トップの「CPU と遊んでみる」。CPU 3 人・腕前に合わせる（D-76・D-77 は推奨で仮置き、名前は A 案で仮置き）。**次**：おためしの計測 T-B6（Security の設計レビュー後。D-79 待ち）、レビュー推奨（09-review 末尾）
- **X で発信開始（2026-12-13）**：最初の投稿＝固定「はじめまして、PATTOです。このアカウントは、AIが9割・人間が1割で運営しています…」（A 案）。1 週目パック（`marketing/sns/packs/week-01.md`）は、この固定投稿の返信に自己紹介をつなげる形に直す必要あり。★箇所は PO の確認待ち
- **2026-12-13**：PR #7 で録画モードと計測の印（yt-bio・yt-long・ig・note）を main に反映。SNS 素材 `design/brand/patto/`、手順書 `marketing/sns/setup-guide.md`、投稿パック `marketing/sns/packs/week-01・02.md`、声の候補 `marketing/sns/voice/`（★冥鳴ひまり。音声は PO のパソコンで作る）。**PO 待ち**：~~LIXIL 第 9 類の確認~~（ゲームなし、PATTO 確定）→ アカウント作成（2026-12-13：SNS 専用 Gmail・X・YouTube 作成済み。YouTube のチャンネル名は「SUKIMA」で決定（D-75）。YouTube のリンク欄はパソコンで設定待ち。TikTok は 3 週目ごろ。Instagram・Threads は 2026-12-17 に作成済み〈下の「SNS アカウント」〉） → 声の選択 → 1 週目パックの承認。YouTube 上級者向け機能の確認方法（身分証／待つ）も PO 判断。残りの小さな作業：02-architecture の Src 一覧の更新（CTO）、security-metrics の正規表現（Security）、README の録画の注意（Client）
- **ブランド**（`docs/strategy/brand/05`）：D-67〜D-69 決定。名前は **PATTO**（WATTO は商標で不可）。LIXIL の第 9 類の指定商品の確認待ち。**ハンドル `patto_works` で決定**（4 SNS で空き）。表示名は当面「SUKIMA｜PATTO」。一言の約束は掛け言葉としてそのまま
- **SNS**：plan.md に型 C（もしもストーリー→SUKIMA）、AI ボイス（VOICEVOX 1 声固定の案）、note 月 1 本。PO 判断 D-70〜D-74。**次の実装**：計測の `?s=` に `note`（と Instagram を始めるなら `ig`）を追加
- PO の手作業の順：~~Umami 登録~~（済）→ ~~QR の読み取り確認~~（済、2026-11-26） → WATTO の確認（50〜65 分）→ 翌週に SNS アカウント作成（2.5〜3.5 時間）→ 試遊 4 組
- D-39：専門家への相談は PO が自分で行う（AI は勝手に依頼しない）。D-40：有料に切り替える前に毎回 PO の承認
- **最小計測（J-23）**：PR #5 で main に反映（`VITE_UMAMI_WEBSITE_ID` 未設定なので送信なし）。PO が Umami に登録し Production に ID を入れたら開始（手順は 02 §14.7 の PO の手順）。送り先 gateway.umami.is・運営 Umami Software, Inc.（米国）は検索で確認済み。User-Agent の要件はブラウザ既定で足りるか、登録後の Realtime で確かめる
- **ジャンルの需要**（`docs/strategy/genre-demand/` 05 完成）：PO 判断 D-58〜D-62。Gemini の調査結果（需要・YouTube 運用の 2 本のプロンプトを PO に渡し済み）待ち。届いたら 05 に追補、YouTube の方は marketing/sns/plan.md に反映
- **YouTube ショートの運用**：Gemini の調査を反映して plan.md §7 を新設（導線はプロフィールの 1 つ目のリンク＋関連動画の横長まとめ動画、量産型対策、PO の手間は SNS 全体で週 2 時間まで）。PO 判断 D-64〜D-66。**次の実装**：録画モード（ショート制作の前提）、計測の `?s=` 許可一覧に `yt-bio`・`yt-long`（今は stream・x・tiktok・guide のみ）
- **需要の最終案に Gemini の追補**（競合 Qdan のワードウルフ公式ブラウザ版・BoardGameJoin）。D-63：見せ方の先頭をラッシュ・反射神経・多数派へ
- **SNS**：参考アカウント調査 `marketing/sns/research/2026-11-reference-accounts.md`、plan.md を対面向けに改訂。D-53 作り手の名義の名前が未定
- 環境：公開サイト・公式情報を開ける作業環境「yubisuma」を作成済み（次のセッションで選ぶと使える）
- **D-25（2026-11-15）最優先は対面のスキマ時間**（通話しながらは将来、凝ったゲームを作るときに再検討）。PdM が 06・07・08 を改訂済み。新しい改善候補は 07 §4.2（J-26〜J-36）。PO 判断待ち D-45〜D-50
- `main` に反映済み：PR #3（QR コード J-27、OGP 対面版、反射神経のラウンド結果）、PR #4（指スマ削除 D-50、ひと言ルール J-26、人数で並べる J-07）。次の推奨は 09-review.md 末尾（README の所要時間、並びの入れ替わり抑制、UnknownGame の文言、反射神経のペナルティ行など）
- 残る作業：J-23 最小計測（D-41、CTO・Security レビュー要）、07 の Should（J-28 見せる用の全画面表示など）、PdM の観察シート、marketing・sns-marketer の対面への合わせ直し
- 他ロールへの依頼（PdM より）：marketing（10 の訴求を対面へ）、sns-marketer（動画形式②を対面の手元に）、designer（06 §5.10）、qa（J-15 対面の観点・J-36）、PdM（観察シート）
- **公開**：手順書 `docs/dev/11-launch-guide.md` 完成。公開アドレス https://sukima-ee3.pages.dev/ 。PO が Supabase（無料・東京、Legacy の anon キー使用、Allow public access オン）を作成し、Cloudflare Pages で公開してトップが開けた（最初に誤って Workers で作り、Pages で作り直した）。**次は PO の実機確認（11 §3、AC-M1〜M4）**
- **公開前の改善**：J-01（OGP 画像 `public/ogp.png`・タグ）・J-02〜J-06・README の Cloudflare 化を実装し、Reviewer が Approve（`docs/dev/09-review.md`）。推奨 1〜4・6 も対応済み（`GameDef.isOver` など）。**PR #2 で `main` にマージ済み（2026-11-14、Cloudflare が自動で再公開）**。残り：J-23 最小計測（D-41 の計測と合わせて、CTO・Security レビュー要）、推奨 5（独自ドメイン移行時の確認項目を 11 に追加）
- 申し送り（CTO の報告より）：①新形式の publishable キー対応（Backend、旧 anon キーは 2026 年末ごろ廃止予定）②Supabase 無料の 7 日停止がデータベース未使用でも起きるか要確認 ③README を Cloudflare Pages の手順に更新（Client）④手順書に Workers と Pages の見分け方を目立たせる（CTO）⑤`.nvmrc` 追加は任意
- 収益目標の検討（`docs/strategy/revenue-target/`）：01 たたき台 → 02 CTO・PdM レビュー → 03 批評 → PO の回答 Q1〜Q8 → 04 Marketing の改訂 → **05 最終案（完成、PO の判断待ち：D-36〜D-40）**

- 市場と稼ぎ方の見直し（`docs/strategy/market-review/`）：**05 最終案（完成、PO の判断待ち：D-41〜D-44）**

## 決まったこと（2026-11-14）
- 方向の 6 件を承認：D-36 SNS は作り手の名義／D-37 1 年目はフォロワー 3,000・週 10 部屋（お金の目標なし）／D-38 営業なし・応援メンバーが本命候補・PMF 前は課金しない／D-41 2 作品目の前に SUKIMA で需要を測る／D-42 URL で入る人は誰も払わない／D-44 広告は最後の手段
- D-22 公開先は Cloudflare Pages
- D-02 当面は無料の `○○.pages.dev`。需要が見えてから独自ドメインを検討

## PO の判断待ち（詳細は `docs/DECISIONS.md`）
- D-02 ドメイン、D-17 PMF 前は収益化しない、D-18〜D-20 集客・SNS 体制・収益化の原則、D-22 ホスティング、D-25〜D-28 攻める場面・宅飲みの試遊・落ち着いた配色・広告、D-29〜D-35 SNS の立ち上げ
- 収益目標の最終案：D-36〜D-40（`docs/DECISIONS.md` の E）

## まだ手を付けていないこと
- 実機での確認（D-03：PO が手元の端末で行う）と、その後の公開（D-04）
- Supabase のプロジェクト作成（D-01：無料プランで開始）
- Cloudflare・Supabase の公式情報の確認（`docs/research/cloudflare-checklist.md`）
- ジャーニーの Must 8 件の実装（D-14 で承認済み）、録画モード、`?s=` の計測、SNS 用の画像
- 次フェーズに回した不具合：QA-BUG-03・05、状態の古い候補が引き継ぐケース

## 次にやること（2026-12-18 時点。新しいセッションへの引き継ぎ）
1. **PO の確認待ち**：S-2-2 の作り手の一言の文言、X-2-3 の「大人になった」派の 1 文、2 週目パックの承認
2. **動画 2 本（S-2-1・S-2-2）**：S-2-1 は制作済み（PO の確認・承認待ち）。**声は決定：VOICEVOX あんこもん（D-71、2026-12-21）**。S-2-2 は声の直前まで制作済みで、音声の書き出し（台本 `marketing/sns/voice/s22-lines.txt`）と動画への重ね、作り手の一言の最終確認が残る（D-84。それまで出さない。12/24 に間に合わなければ枠は休み）。概要欄に「音声：VOICEVOX:あんこもん」を書く。お題「お年玉」は main にあるが、本番（公開サイト）への反映は未確認なので、公開前に確かめる
3. **3 週目のパック**：信頼型 7 割・成果まで追う・少しくだけた口調（D-85〜D-87、plan.md §10）で下書き
4. **PO の手作業**：YouTube のリンク欄、X のフォロー（1 日 10 件ずつ）（Claude GitHub App と secret の登録は完了済み）
5. **旧い段階（2026-11-14）の公開・実機確認・改善 8 件・最小計測などは完了済み**（上の「終わったこと」「進行中」を参照）。PO に聞く残りの判断は `docs/DECISIONS.md` の ⏳ を見る
