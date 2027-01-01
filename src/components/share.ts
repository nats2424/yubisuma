// 共有の小さな道具。部屋の招待（J-02・J-03）と、ひとり用の記録共有（J-05）で同じ動きにする

export type ShareResult = 'shared' | 'copied' | 'aborted' | 'failed';

// 公開しているページの基準 URL（ルート公開でもサブパス公開でも、今のページの場所から作る）
const baseUrl = () => `${location.origin}${location.pathname}`;
// QR だけは ?via=qr を付け、QR から入った参加を数えられるようにする（M-C3）。
// コピー・共有する URL には付けない（貼られた先で印が広がり、数えが狂うため。R-10）
export const roomUrl = (code: string, opts?: { via: 'qr' }) => `${baseUrl()}${opts?.via === 'qr' ? '?via=qr' : ''}#/r/${code}`;
export const practiceUrl = () => `${baseUrl()}#/practice`;

// 招待文（J-03）。受け取った人が「何をするのか・登録不要・タップで入れる」をひと目で分かるようにする
export const inviteText = (code: string, gameName: string | undefined) =>
  ['SUKIMA で遊ぼう！タップするだけで参加（登録不要）', gameName ? `ゲーム：${gameName}` : null, `部屋コード：${code}`]
    .filter((l): l is string => l !== null)
    .join('\n');

// 記録の共有文（J-05）。受け取った人に「自慢」ではなく「面白いゲームを教えてくれた」と見えるよう、
// 主役はゲーム（何ができるか・登録なしですぐ遊べる）にして、記録は最後に添えるだけにする（2027-01-01 PO の方針）。
// 記録は数値スコアではなく「n ステージ」で見せる（06・07）。0 ステージは添えても得がないので出さない
export const recordText = (cleared: number) =>
  [
    'SUKIMA の「ひとりでチャレンジ」、数秒のミニゲームが次々に出てくる。登録なしですぐ遊べるよ',
    cleared > 0 ? `いまの記録は ${cleared} ステージ` : null,
  ]
    .filter((l): l is string => l !== null)
    .join('\n');

// Web Share はタッチ端末だけで使う（PC の共有シートは使いにくく、コピーの方が貼り付けやすい）
export const canWebShare = () => typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches;

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

// 共有シートを開き、使えなければ「本文＋URL」をコピーする。貼り付け先（LINE・Slack）でも文と URL がそろうように
export async function shareOrCopy({ title, text, url }: { title: string; text: string; url: string }): Promise<ShareResult> {
  if (canWebShare()) {
    try {
      await navigator.share({ title, text, url });
      return 'shared';
    } catch (e) {
      // キャンセルはそのまま終える。共有が使えない場合はコピーへ
      if ((e as Error).name === 'AbortError') return 'aborted';
    }
  }
  return (await copyText(`${text}\n${url}`)) ? 'copied' : 'failed';
}
