import { useRef, useState, type MouseEvent } from 'react';
import { goRoom } from '../App';
import { generateRoomCode, getSavedName, saveName } from '../lib/identity';
import { isRecordingMode, recordingConfig } from '../lib/recording';
import { isOnlineMode } from '../lib/transport';
import HomeComic from './HomeComic';
import HomeGames from './HomeGames';
import HomeGamesTabs from './HomeGamesTabs';
import HomeSheet, { type Sheet } from './HomeSheet';
import { Brand, DemoBanner } from './Layout';

// トップ（Issue #70）。「何のゲームがあるか」を最初に見せ、すぐ下に「部屋を作る」を置く。
// 名前やコードは押したあとにシートで聞き、最初の画面には入力欄を出さない
export default function Home() {
  // 見比べ用（Issue #70）：?home=b のときだけ、一覧を案 2（時間のタブ＋場面の絵）にする。PO が選んだあと、選ばれなかった方を消す
  const [Games] = useState(() => (new URLSearchParams(location.search).get('home') === 'b' ? HomeGamesTabs : HomeGames));
  // 録画モードでは URL の name を優先する（タブごとに別の名前で撮るため。保存した名前はタブ間で共有される）
  const recordingName = recordingConfig()?.name ?? null;
  const [name, setName] = useState(() => recordingName ?? getSavedName());
  const [sheet, setSheet] = useState<Sheet | null>(null);
  // Safari は押したボタンにフォーカスを付けないので、閉じたあとの戻り先を自分で覚えておく
  const opener = useRef<HTMLButtonElement | null>(null);

  const open = (next: Sheet, e: MouseEvent<HTMLButtonElement>) => {
    opener.current = e.currentTarget;
    setSheet(next);
  };
  const close = () => {
    setSheet(null);
    opener.current?.focus();
  };

  const create = (e: MouseEvent<HTMLButtonElement>) => {
    const n = name.trim();
    // 録画スクリプト（marketing/sns）は、URL で名前を渡して「部屋を作る」を 1 回押すだけで部屋に入る前提なので、シートを挟まない
    if (recordingName !== null && n) {
      saveName(n);
      goRoom(generateRoomCode(), true);
      return;
    }
    open({ kind: 'create' }, e);
  };

  return (
    <div className="page home">
      <header className="topbar">
        <Brand />
      </header>
      {!isOnlineMode && <DemoBanner />}

      <main className="home-main">
        <section className="hero">
          <h1>
            <span>部屋を作って、</span>
            <span className="mark">URLを送るだけ。</span>
          </h1>
          {/* 始める前の不安（お金・登録）を先に消す。飾ると一覧と取り合うので、ただの 1 行にする */}
          <p>友達と遊ぶミニゲーム集。無料・登録不要</p>
        </section>

        <Games onPick={(game, e) => open({ kind: 'game', game }, e)} />

        {/* スマホでは一覧が長く、ボタンが最初の画面からこぼれる。本来の位置に来るまで画面の下に貼り付ける（styles.css の .home-go）。
            貼り付く範囲は親の中だけなので、副ボタンと同じ箱に入れず main の直下に置く。
            読み上げ名に「部屋を作る」を含むボタンは、最初の画面ではこの 1 つだけにする（録画スクリプトが名前で探すため） */}
        <div className="home-go">
          <button className="btn primary home-create" onClick={create}>
            部屋を作る
            <span aria-hidden>→</span>
          </button>
        </div>
        <div className="home-sub">
          <button className="btn" aria-haspopup="dialog" onClick={(e) => open({ kind: 'join' }, e)}>
            コードで入る
          </button>
          <button className="btn" aria-haspopup="dialog" onClick={(e) => open({ kind: 'solo' }, e)}>
            ひとりで試す
          </button>
        </div>

        <HomeComic />
      </main>

      {/* 録画スクリプトの一部（marketing/sns/recording/week-02）は、押す前に最初の input へ名前を書き込む。
          入力欄をシートへ移したので、録画モードのときだけ、映らない受け口を残す（ないとスクリプトが待ち続けて止まる） */}
      {recordingName !== null && (
        <input className="recording-name" value={name} onChange={(e) => setName(e.target.value)} tabIndex={-1} aria-hidden />
      )}

      {/* 匿名の利用統計の説明（M-C7）。08 §2.2 の「トップの下部の一文」を兼ねる */}
      {/* 録画モードでは計測を送らないので、説明のリンクも出さない（動画に映さない） */}
      {!isRecordingMode() && (
        <footer className="site-foot">
          <a className="foot-link" href="#/privacy">
            匿名の利用統計について
          </a>
          <span className="foot-note">名前・チャット・部屋コードは送りません</span>
        </footer>
      )}

      {sheet && <HomeSheet sheet={sheet} name={name} onName={setName} onClose={close} />}
    </div>
  );
}
