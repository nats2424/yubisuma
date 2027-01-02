import { isRecordingMode } from '../lib/recording';

// 結果の画面の下に小さく置く「公式 SNS への誘い」。遊び終わって気分がいいところで、次の新作に気づいてもらう入口。
// - 誘い先は 1 つに決め打ちしない。どの SNS で伸ばしてもよい方針（2027-01-02 PO）なので、ふだん使っている SNS を選んでもらう
// - 「先に遊べる」などの約束はしない。新作のお知らせだけなら、どの SNS でも守れる
// - 遊びの主役はゲームなので、主ボタン（もう一度・友達と勝負）より目立たせない
// - リンク先は固定の文字列だけ（security-static のテスト）。新しいタブで開き、遊んでいた画面を残す
// - 録画モード（SNS 用の自動録画）では出さない：動画に宣伝が映り込まないように
export function FollowInvite() {
  if (isRecordingMode()) return null;
  return (
    <aside className="follow-invite" aria-label="SUKIMA の公式 SNS">
      <p className="follow-lead">新しいゲームが出たら、SNS でお知らせします</p>
      <div className="follow-links">
        <a className="btn small follow-btn" href="https://x.com/patto_works" target="_blank" rel="noopener">
          X
        </a>
        <a className="btn small follow-btn" href="https://www.youtube.com/@patto_works" target="_blank" rel="noopener">
          YouTube
        </a>
        <a className="btn small follow-btn" href="https://www.instagram.com/patto_works/" target="_blank" rel="noopener">
          Instagram
        </a>
      </div>
      <p className="follow-more">どれも @patto_works</p>
    </aside>
  );
}
