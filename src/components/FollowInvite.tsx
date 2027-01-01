import { isRecordingMode } from '../lib/recording';

// 結果の画面の下に小さく置く「公式 SNS への誘い」。遊び終わって気分がいいところで、次の新作に気づいてもらう入口。
// - 誘い先は 1 つ（X）に絞る。新作の先行公開の URL を投稿に貼って、そのままタップで遊んでもらえるのが X だから
//   （Instagram の投稿や YouTube のショートの説明欄は、リンクを押して開けない）
// - X を使わない人のために、YouTube と Instagram は小さな文字のリンクだけ添える（ボタンを並べると迷わせる）
// - 遊びの主役はゲームなので、主ボタン（もう一度・友達と勝負）より目立たせない
// - リンク先は固定の文字列だけ（security-static のテスト）。新しいタブで開き、遊んでいた画面を残す
// - 録画モード（SNS 用の自動録画）では出さない：動画に宣伝が映り込まないように
export function FollowInvite() {
  if (isRecordingMode()) return null;
  return (
    <aside className="follow-invite" aria-label="SUKIMA の公式 SNS">
      <p className="follow-lead">新しいゲームは、X で先に遊べます</p>
      <a className="btn small follow-btn" href="https://x.com/patto_works" target="_blank" rel="noopener">
        X で @patto_works を見る
      </a>
      <p className="follow-more">
        遊んでいる動画は
        <a href="https://www.youtube.com/@patto_works" target="_blank" rel="noopener">
          YouTube
        </a>
        ・
        <a href="https://www.instagram.com/patto_works/" target="_blank" rel="noopener">
          Instagram
        </a>
        にも
      </p>
    </aside>
  );
}
