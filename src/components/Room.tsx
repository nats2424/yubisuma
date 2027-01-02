import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { goHome, goRoom } from '../App';
import { MAX_CPU_SEATS, supportsCpu } from '../games/cpu/members';
import { CATEGORIES, GAMES, gamesIn } from '../games/registry';
import { canPlayWith, playersShort, sortGamesForPlayers } from '../games/order';
import { CATEGORY_INFO, resolveOptions, type GameDef } from '../games/types';
import { getPlayerId, getSavedName, NAME_MAX, saveName } from '../lib/identity';
import { isRecordingMode, recordingConfig } from '../lib/recording';
import { isOnlineMode } from '../lib/transport';
import { chatBlockedUntil, MAX_ROOM_PLAYERS, type RoomState } from '../room/logic';
import { useRoom, type RoomHandle } from '../room/useRoom';
import { useRoomMetrics } from '../room/useRoomMetrics';
import { trackInviteShare, trackRulesOpen } from '../lib/analytics';
import Chat from './Chat';
import { CpuContext, cpuInfo, NO_CPU } from './cpu';
import QrCode from './QrCode';
import GameIcon, { ChatIcon } from './GameIcon';
import ErrorBoundary, { CrashScreen, reloadPage } from './ErrorBoundary';
import { Brand, DemoBanner } from './Layout';
import { FollowInvite } from './FollowInvite';
import { PrivacyLink } from './Privacy';
import { roomUrl, inviteText, shareOrCopy, copyText, canWebShare } from './share';
import { ConfirmButton, Panel, RuleList } from './ui';

type Props = { code: string; create: boolean; initialGame?: string; onCreated: () => void };

export default function Room({ code, create, initialGame, onCreated }: Props) {
  // 録画モードでは URL の name を優先する（同じブラウザのタブ同士でも別の名前で参加させるため）
  const [name, setName] = useState(() => recordingConfig()?.name ?? getSavedName());
  const [confirmed, setConfirmed] = useState(() => Boolean(getSavedName()));

  useEffect(() => {
    if (create) onCreated();
  }, [create, onCreated]);

  if (!confirmed) {
    const submit = (e: FormEvent) => {
      e.preventDefault();
      if (!name.trim()) return;
      saveName(name.trim());
      setConfirmed(true);
    };
    return (
      <div className="page">
        <header className="topbar">
          <Brand />
        </header>
        {/* 招待 URL から来た人が最初に見る画面。「友達からの招待」「登録不要」を添えて、名前を入れるだけだと伝える */}
        <main className="center join-wrap">
          <form className="panel entry join-card" onSubmit={submit}>
            <span className="invite">友達からの招待です</span>
            <h2 className="join-title">
              部屋<span className="code-chip">{code}</span>に参加
            </h2>
            <label className="field">
              <span className="label">ニックネーム</span>
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={NAME_MAX} autoFocus />
            </label>
            <button className="btn primary block" type="submit" disabled={!name.trim()}>
              参加する
            </button>
            <p className="note">登録・インストールは不要です</p>
          </form>
        </main>
      </div>
    );
  }

  return <RoomConnected code={code} create={create} initialGame={initialGame} name={name.trim()} />;
}

function RoomConnected({ code, create, initialGame, name }: { code: string; create: boolean; initialGame?: string; name: string }) {
  const [me] = useState(getPlayerId);
  const room = useRoom(code, me, name, create);
  // 部屋の計測（作成・参加・ゲーム開始・盛り上がり・エラー）。中身は Backend のフック（M-C2）
  useRoomMetrics(room, { create });
  const { status, state } = room;
  // 作成時に指定されたゲームを、部屋ができた直後に 1 回だけ選ぶ（J-06）。
  // useRoom の既定ゲームは固定なので、ホストの通常の「ゲームを選ぶ」操作で切り替える
  const pendingGame = useRef(create ? initialGame : undefined);
  useEffect(() => {
    const g = pendingGame.current;
    if (!g || status !== 'ready' || !state || !room.isHost) return;
    pendingGame.current = undefined;
    if (!state.game && state.selectedGame !== g && findGame(g)) room.dispatch({ type: 'selectGame', gameId: g });
  }, [status, state, room]);

  // RoomStatus の全値をここで出し分ける。値が増えたら default の never で型エラーになり、分岐の漏れに気づける
  switch (status) {
    case 'ready':
      // 契約上 ready なら state は非 null だが、念のため null なら接続中の表示に倒す
      // 部屋の画面のどこかで描画が例外を投げても、真っ白ではなく再読み込みを促す表示にする（SEC-04）
      return state ? (
        <ErrorBoundary fallback={() => <CrashScreen />}>
          <RoomScreen room={room} state={state} />
        </ErrorBoundary>
      ) : (
        <Connecting code={code} />
      );
    case 'connecting':
      return <Connecting code={code} />;
    case 'failed':
      return (
        <Message
          mark="!"
          title={
            <>
              接続<wbr />
              できませんでした
            </>
          }
        >
          <FailedHelp onRetry={room.retry} />
        </Message>
      );
    case 'notfound':
      return (
        <Message
          mark="?"
          title={
            <>
              部屋 <span className="mono">{code}</span> が<wbr />
              見つかりません
            </>
          }
        >
          <p className="muted">コードが正しいか、ホストがまだ部屋にいるか確認してください。</p>
          <div className="row message-actions">
            <button className="btn" onClick={room.retry}>
              再試行
            </button>
            <button className="btn primary" onClick={() => goRoom(code, true)}>
              このコードで部屋を作る
            </button>
          </div>
        </Message>
      );
    case 'full':
      return (
        <Message
          mark="満"
          title={
            <>
              この部屋は満員です<wbr />
              （最大{MAX_ROOM_PLAYERS}人）
            </>
          }
        >
          <p className="muted">空きが出るまで待つか、トップから別の部屋を作ってください。</p>
          <div className="row message-actions">
            <button className="btn primary" onClick={goHome}>
              トップへ
            </button>
          </div>
        </Message>
      );
    case 'kicked':
      // 「もう一度参加する」（MVP-13, Should）は今回入れない。自分で退出したと誤解されないよう文言だけ分ける
      return (
        <Message
          mark="!"
          title={
            <>
              ホストにより<wbr />
              部屋から外されました
            </>
          }
        >
          <p className="muted">続けて遊ぶには、トップから部屋に入り直してください。</p>
          <div className="row message-actions">
            <button className="btn primary" onClick={goHome}>
              トップへ
            </button>
          </div>
        </Message>
      );
    case 'left':
      return (
        <Message mark="→" title="部屋を退出しました">
          <div className="row message-actions">
            <button className="btn primary" onClick={goHome}>
              トップへ
            </button>
          </div>
        </Message>
      );
    default: {
      const unreachable: never = status;
      return unreachable;
    }
  }
}

// つながらないときの次の一手。端末の電波が原因のことも、中継サービス（Supabase）が止まっていることもある。
// 後者は利用者が何をしても直らないので、利用者のせいにせず、通信を使わずに遊べる道も用意する
function FailedHelp({ onRetry }: { onRetry: () => void }) {
  // onLine が false なら確実に圏外。true でもつながるとは限らない
  const offline = !navigator.onLine;
  return (
    <>
      {offline ? (
        <p className="muted">この端末がインターネットにつながっていません。電波か Wi-Fi を確認して「再試行」を押してください。</p>
      ) : (
        <ol className="failed-steps">
          <li>少し待って「再試行」を押す</li>
          <li>だめなら、Wi-Fi とモバイル通信を切りかえる</li>
          <li>それでもだめなら、SUKIMA 側の不具合かもしれません。時間をおいてお試しください</li>
        </ol>
      )}
      <div className="row message-actions">
        <button className="btn primary" onClick={onRetry}>
          再試行
        </button>
        <button className="btn" onClick={goHome}>
          トップへ
        </button>
      </div>
      <a className="practice-card failed-trial" href="#/trial">
        <span>
          待つ間に、CPU と遊ぶ
          <small>通信がつながらなくても遊べます</small>
        </span>
        <span className="practice-arrow" aria-hidden>
          →
        </span>
      </a>
    </>
  );
}

function Connecting({ code }: { code: string }) {
  return (
    <Message mark="…" title="接続中…">
      <p className="muted">
        部屋 <span className="mono">{code}</span> に入っています
      </p>
    </Message>
  );
}

// 一度つながった後に通信が切れている間、画面上部に出す細い帯。ゲーム画面は消さずに上へ重ねる
function ReconnectBanner() {
  return (
    <div className="conn-banner" role="status" aria-live="polite">
      <span className="conn-spinner" aria-hidden />
      <span>
        再接続中…<span className="conn-sub">自動でつなぎ直しています</span>
      </span>
    </div>
  );
}

// 状態ごとの記号ステッカー（「!」「?」「満」など）を見出しに添え、色だけに頼らず状況が分かるようにする
function Message({ title, mark, children }: { title: ReactNode; mark?: string; children?: ReactNode }) {
  return (
    <div className="page">
      <header className="topbar">
        <Brand />
      </header>
      <main className="center">
        <div className="panel entry message">
          {mark && (
            <span className="message-mark" aria-hidden>
              {mark}
            </span>
          )}
          <h2>{title}</h2>
          {children}
        </div>
      </main>
    </div>
  );
}

function ShareButton({ code, gameName, players }: { code: string; gameName: string | undefined; players: number }) {
  const [copied, setCopied] = useState(false);
  const [shown, setShown] = useState<string | null>(null);
  const url = roomUrl(code);
  const share = async () => {
    const r = await shareOrCopy({ title: 'SUKIMA', text: inviteText(code, gameName), url });
    // 成功したときだけ数える（キャンセル・失敗は送らない。M-C2）
    if (r === 'shared' || r === 'copied') trackInviteShare(r === 'shared' ? 'share' : 'copy', players);
    if (r === 'copied') {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } else if (r === 'failed') {
      // クリップボードが使えない環境では URL を表示する
      setShown(url);
    }
  };
  return (
    <>
      <button className="btn small" onClick={share}>
        {/* 狭い画面（QA-BUG-08）では文言を詰める／2 行にして、ヘッダーの 1 行に収める。
            1 つの span に包むのは、.btn が flex なので子要素の間に gap が入ってしまうため */}
        <span className="btn-label">
          {copied ? (
            <>
              コピー<span className="only-wide">しました</span>
              <span className="only-narrow">
                <br />
                済み
              </span>
            </>
          ) : (
            <>
              招待<span className="only-wide">する</span>
            </>
          )}
        </span>
      </button>
      {shown && (
        <div className="share-popover" role="dialog" aria-label="招待URL">
          <input id="share-url" readOnly value={shown} onFocus={(e) => e.currentTarget.select()} autoFocus />
          <button className="btn small ghost" onClick={() => setShown(null)}>
            閉じる
          </button>
        </div>
      )}
    </>
  );
}

function RoomScreen({ room, state }: { room: RoomHandle; state: RoomState }) {
  const { me, isHost, online, dispatch } = room;
  const [chatOpen, setChatOpen] = useState(false);
  const [seenChat, setSeenChat] = useState(state.chat.length);
  const wide = useMediaQuery('(min-width: 960px)');
  const chatVisible = wide || chatOpen;
  useEffect(() => {
    if (chatVisible) setSeenChat(state.chat.length);
  }, [chatVisible, state.chat.length]);
  const unread = state.chat.slice(seenChat).filter((m) => m.by !== null && m.by !== me).length;

  // 連投制限はホストの reduceRoom が最終判断する。ここでは同じ規則でボタンを先に止め、送っても消える操作をさせない（AC-20）
  const chat = (
    <Chat
      messages={state.chat}
      me={me}
      onSend={(text) => dispatch({ type: 'chat', text })}
      blockedUntil={chatBlockedUntil(state, me, room.now())}
      now={room.now}
    />
  );

  return (
    <div className="page room">
      <div className="room-top">
        <header className="topbar">
          <Brand />
          <div className="room-meta">
            <span className="room-code" title="ルームコード">
              <span className="muted room-label">ROOM</span> <span className="mono">{state.code}</span>
            </span>
            <ShareButton
              code={state.code}
              gameName={findGame(state.game?.id ?? state.selectedGame)?.name}
              players={state.players.length}
            />
            {!wide && (
              <button className="btn small chat-toggle" onClick={() => setChatOpen(true)} aria-label="チャットを開く">
                <ChatIcon />
                {unread > 0 && <span className="badge">{unread}</span>}
              </button>
            )}
            <ConfirmButton
              className="btn small ghost exit-btn"
              label="退出"
              confirmLabel={
                <span className="btn-label">
                  本当に
                  <span className="only-narrow">
                    <br />
                  </span>
                  退出
                </span>
              }
              onConfirm={room.leave}
            />
          </div>
        </header>
        {room.connection !== 'connected' && <ReconnectBanner />}
      </div>
      {!isOnlineMode && <DemoBanner />}

      <div className="room-layout">
        <main className="room-main">
          {state.game ? <GameArea room={room} state={state} /> : <Lobby room={room} state={state} />}
          <Members state={state} me={me} isHost={isHost} online={online} onKick={(id) => dispatch({ type: 'kick', target: id })} />
          {/* 匿名の利用統計の説明（M-C7）。部屋を抜けないようモーダルで開く */}
          {!isRecordingMode() && (
            <footer className="site-foot room-foot">
              <PrivacyLink />
            </footer>
          )}
        </main>
        {wide ? (
          <aside className="room-side">
            <Panel title="チャット">{chat}</Panel>
          </aside>
        ) : (
          <>
            {chatOpen && (
              <div className="sheet-backdrop" onClick={() => setChatOpen(false)}>
                <div className="sheet" onClick={(e) => e.stopPropagation()}>
                  <header className="panel-head">
                    <h2>チャット</h2>
                    <button className="btn small ghost" onClick={() => setChatOpen(false)}>
                      閉じる
                    </button>
                  </header>
                  {chat}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const mq = matchMedia(query);
    const onChange = () => setMatches(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

function Members({
  state,
  me,
  isHost,
  online,
  onKick,
}: {
  state: RoomState;
  me: string;
  isHost: boolean;
  online: Set<string>;
  onKick: (id: string) => void;
}) {
  return (
    <Panel className="members-panel" title={`メンバー ${state.players.length}人`} aside={<QrButton code={state.code} players={state.players.length} />}>
      <ul className="members">
        {state.players.map((p) => (
          <li key={p.id} className={online.has(p.id) ? '' : 'offline'}>
            <span className={`dot${online.has(p.id) ? ' on' : ''}`} aria-label={online.has(p.id) ? 'オンライン' : 'オフライン'} />
            <span className="member-name">
              {p.name}
              {p.id === me && <span className="muted">（あなた）</span>}
              {/* 点の塗り／点線だけでなく文言でもオフラインを示す */}
              {!online.has(p.id) && <span className="muted">（オフライン）</span>}
            </span>
            {p.id === state.hostId && <span className="tag">ホスト</span>}
            {isHost && p.id !== me && !online.has(p.id) && (
              <ConfirmButton className="link" label="外す" confirmLabel="外す？（もう一度タップ）" onConfirm={() => onKick(p.id)} />
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

// 受信した状態のゲーム ID は他端末の自己申告なので、登録表の自前のキーだけを引く。
// GAMES['constructor'] や GAMES['__proto__'] のような Object.prototype 由来の値を拾わないため（SEC-04）
function findGame(id: unknown): GameDef | undefined {
  return typeof id === 'string' && Object.hasOwn(GAMES, id) ? GAMES[id] : undefined;
}

// 登録にないゲーム。悪意のほか、デプロイ直後の版ずれ（新しい版のタブが新ゲームを選んだ）でも起こる
function UnknownGame({ onLobby }: { onLobby?: () => void }) {
  return (
    <Panel title="未対応のゲームです">
      <p className="lead-sm">このゲームは新しいバージョンで追加されました。ページを再読み込みしてください。</p>
      <div className="row">
        <button className="btn primary" onClick={reloadPage}>
          再読み込み
        </button>
        {onLobby && (
          <button className="btn" onClick={onLobby}>
            ロビーへ
          </button>
        )}
      </div>
    </Panel>
  );
}

// ゲームの View が例外を投げたときの表示。メンバー・チャットは残したまま、このゲーム枠だけを差し替える
function GameCrashed({ onRetry, onLobby }: { onRetry: () => void; onLobby?: () => void }) {
  return (
    <Panel title="ゲーム画面を表示できませんでした">
      <p className="lead-sm">ページを再読み込みしてください。</p>
      <div className="row">
        <button className="btn primary" onClick={reloadPage}>
          再読み込み
        </button>
        <button className="btn" onClick={onRetry}>
          もう一度表示
        </button>
        {onLobby && (
          <button className="btn" onClick={onLobby}>
            ロビーへ
          </button>
        )}
      </div>
    </Panel>
  );
}

// 2 人以上になって招待カードが消えたあとも、目の前の人を追加で呼べるように QR を出す（D-25）。
// ヘッダーは 320px で既に 1 行ぎりぎり（QA-BUG-08）なので、メンバー欄の見出しに置く
function QrButton({ code, players }: { code: string; players: number }) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  // 閉じたらフォーカスを開いたボタンへ戻す（キーボード・読み上げで操作している人が迷子にならないように）。
  // useCallback にして、モーダル側の Esc のリスナーが再描画のたびに付け直されないようにする
  const close = useCallback(() => {
    setOpen(false);
    buttonRef.current?.focus();
  }, []);
  return (
    <>
      <button
        ref={buttonRef}
        className="btn small ghost qr-btn"
        onClick={() => {
          setOpen(true);
          trackInviteShare('qr', players);
        }}
        aria-haspopup="dialog"
      >
        <QrGlyph />
        QRを表示
      </button>
      {open && <QrDialog url={roomUrl(code, { via: 'qr' })} code={code} onClose={close} />}
    </>
  );
}

function QrDialog({ url, code, onClose }: { url: string; code: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  // 表示中は背景をスクロールさせない（スマホで QR を見せている間に下のロビーが動かないように）。閉じたら元に戻す
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);
  return (
    <div className="qr-backdrop" onClick={onClose}>
      <div className="qr-dialog" role="dialog" aria-modal="true" aria-label="招待のQRコード" onClick={(e) => e.stopPropagation()}>
        <QrCode text={url} label="招待URLのQRコード" />
        <p className="qr-caption">カメラで読み取って参加</p>
        <p className="muted qr-code-line">
          ROOM <span className="mono">{code}</span>
        </p>
        <button className="btn" onClick={onClose} autoFocus>
          閉じる
        </button>
      </div>
    </div>
  );
}

// ボタン用の小さな QR の印（中身は飾り。読み取り用ではない）
function QrGlyph() {
  return (
    <svg className="qr-glyph" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
      <path d="M1 1h6v6H1zm2 2v2h2V3zM9 1h6v6H9zm2 2v2h2V3zM1 9h6v6H1zm2 2v2h2v-2zM9 9h2v2H9zm2 2h2v2h-2zm2-2h2v2h-2zm0 4h2v2h-2zm-4 0h2v2H9z" />
    </svg>
  );
}

// ホスト 1 人のロビーで最初に見せる招待カード（J-02）。URL を見せ、コピーと共有を大きいボタンで並べる
function InviteCard({ room, code, selected, count, players }: { room: RoomHandle; code: string; selected: GameDef | undefined; count: number; players: number }) {
  const gameName = selected?.name;
  // コピー・共有する URL には ?via= を付けない。QR だけ ?via=qr（M-C3・R-10）
  const url = roomUrl(code);
  const qrUrl = roomUrl(code, { via: 'qr' });
  const [note, setNote] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  // 成功の文だけ自動で消す。失敗の文は「長押しでコピー」という次の手順なので、読み終わるまで残す。
  // 押すたびに前のタイマーを止め、新しい文が古いタイマーで消されないようにする
  const flash = (text: string, autoHide: boolean) => {
    clearTimeout(timer.current);
    setNote(text);
    if (autoHide) timer.current = setTimeout(() => setNote(''), 1800);
  };
  const failed = () => flash('コピーできませんでした。URLを長押ししてコピーしてください', false);
  const copyUrl = async () => {
    if (await copyText(url)) {
      flash('URLをコピーしました', true);
      trackInviteShare('copy', players);
    } else failed();
  };
  const share = async () => {
    const r = await shareOrCopy({ title: 'SUKIMA', text: inviteText(code, gameName), url });
    if (r === 'shared' || r === 'copied') trackInviteShare(r === 'shared' ? 'share' : 'copy', players);
    if (r === 'copied') flash('招待文をコピーしました。LINEなどに貼り付けてください', true);
    else if (r === 'failed') failed();
  };
  return (
    <Panel className="invite-panel" title="友達を招待しよう">
      <div className="invite-body">
        {/* 対面で集まっているとき（D-25）は、URL を送るより目の前で読んでもらう方が早い */}
        <figure className="invite-qr">
          <QrCode text={qrUrl} label="招待URLのQRコード" />
          <figcaption>カメラで読み取って参加</figcaption>
        </figure>
        <div className="invite-text">
          <p className="lead-sm">近くの人はQRを読み取るだけ。離れた人にはURLを送ると、タップで参加できます（登録不要）。</p>
          <input
            className="invite-url mono"
            readOnly
            value={url}
            aria-label="招待URL"
            onFocus={(e) => e.currentTarget.select()}
          />
          <div className="invite-actions">
            <button className="btn primary" onClick={share}>
              {canWebShare() ? '招待を送る' : '招待文をコピー'}
            </button>
            <button className="btn" onClick={copyUrl}>
              URLをコピー
            </button>
          </div>
          <p className="invite-note" role="status" aria-live="polite">
            {note}
          </p>
          {/* 最初の画面で CPU の入口が見えるように、選んでいるゲームが人数不足で CPU 対応のときだけ出す */}
          {selected && <CpuStartButton room={room} def={selected} count={count} label="友だちを待たずに、CPUを入れて始める" />}
        </div>
      </div>
    </Panel>
  );
}

function Lobby({ room, state }: { room: RoomHandle; state: RoomState }) {
  const { isHost, online, dispatch } = room;
  const selected = findGame(state.selectedGame);
  // ホストしかいない間は、次にやることが「招待」だけなので大きく出す（J-02）。
  // 2 人以上になったら消し、招待はヘッダーの小さい「招待する」に任せる
  const count = onlineCount(state, online);
  const alone = isHost && count <= 1;

  return (
    // スマホでは「次に遊ぶゲーム → メンバー → ゲームを選ぶ」の順に並べる（CSS の order）。
    // ゲストが最初に「これから何が始まるか」を見られるようにするため（design/README.md）
    <div className="lobby">
      {alone && <InviteCard room={room} code={state.code} selected={selected} count={count} players={state.players.length} />}
      <Panel className="picker-panel" title="ゲームを選ぶ" aside={!isHost && <span className="pill">ホストが選びます</span>}>
        {CATEGORIES.map((cat) => (
          <div key={cat} className="picker-group">
            <p className="picker-label">
              {CATEGORY_INFO[cat].label}
              <span className="muted"> {CATEGORY_INFO[cat].description}</span>
            </p>
            <div className="game-picker">
              {/* 今の人数で遊べるゲームを先に並べる（J-07）。遊べないものも選べる（人が来るのを待ってから始められる） */}
              {sortGamesForPlayers(gamesIn(cat), count).map((g) => {
                const playable = canPlayWith(g, count);
                const short = playersShort(g, count);
                const cpuOk = !playable && short > 0 && cpuFillNeed(isHost, g, count) > 0;
                return (
                  <button
                    key={g.id}
                    className={`game-option${g.id === state.selectedGame ? ' selected' : ''}${playable ? '' : ' unplayable'}`}
                    disabled={!isHost}
                    onClick={() => dispatch({ type: 'selectGame', gameId: g.id })}
                  >
                    <GameIcon id={g.id} emoji={g.emoji} size={34} />
                    <span className="game-name">{g.name}</span>
                    <span className="game-meta">
                      {g.minPlayers}〜{g.maxPlayers}人 · {g.minutes}
                    </span>
                    {/* 遊べない理由は色ではなく文言で示す（足りない／多すぎる） */}
                    {!playable && <span className="game-need">{short > 0 ? `あと${short}人` : `${g.maxPlayers}人まで`}</span>}
                    {/* CPU で埋めれば今すぐ遊べるゲームには、文言で印を付ける（ホストだけ） */}
                    {cpuOk && <span className="game-need game-cpu">CPUで遊べる</span>}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </Panel>

      {/* 選択中のゲームが登録にないときも、ゲームの選択欄は残す（ホストが手元にあるゲームを選び直せる） */}
      {selected ? <SelectedGame room={room} state={state} selected={selected} /> : <UnknownGame />}
    </div>
  );
}

function SelectedGame({ room, state, selected }: { room: RoomHandle; state: RoomState; selected: GameDef }) {
  const { isHost, online, dispatch } = room;
  const options = resolveOptions(selected, state.gameOptions?.[selected.id]);
  const count = onlineCount(state, online);
  const tooFew = count < selected.minPlayers;
  const tooMany = count > selected.maxPlayers;
  // ホスト 1 人のときは上に招待カードが出ているので、そちらへ案内する
  const alone = isHost && count <= 1;
  const cpuNeed = tooFew ? cpuFillNeed(isHost, selected, count) : 0;

  return (
    <Panel className="selected-panel" title="次に遊ぶゲーム" aside={!isHost && <span className="pill">ホストが選びます</span>}>
      <div className="now-head">
        <GameIcon id={selected.id} emoji={selected.emoji} size={56} />
        <div>
          <h3>{selected.name}</h3>
          <p className="lead-sm">{selected.tagline}</p>
        </div>
      </div>
      {/* 待っている前で長い説明を読ませないよう、ひと言だけを大きく出し、くわしいルールは折りたたむ（J-26）。
          ゲームを選び直したら閉じた状態に戻す（key） */}
      <p className="one-liner">{selected.oneLiner}</p>
      {selected.pace && <p className="pace-chip">{selected.pace(options)}</p>}
      <details
        key={selected.id}
        className="rules-more"
        onToggle={(e) => {
          if (e.currentTarget.open) trackRulesOpen(selected.id);
        }}
      >
        <summary>くわしいルール</summary>
        <RuleList rules={selected.rules} />
      </details>
      {selected.options?.map((opt) => (
        <div key={opt.key} className="option-row">
          <span className="label">{opt.label}</span>
          <div className="segmented">
            {opt.choices.map((c) => (
              <button
                key={c.value}
                className={options[opt.key] === c.value ? 'selected' : ''}
                disabled={!isHost}
                onClick={() => dispatch({ type: 'setOption', key: opt.key, value: c.value })}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
      ))}
      {isHost ? (
        <>
          {cpuNeed > 0 ? (
            <CpuStartButton room={room} def={selected} count={count} primary />
          ) : (
            <button
              className="btn primary block"
              disabled={tooFew || tooMany}
              onClick={() => dispatch({ type: 'startGame', online: [...online] })}
            >
              スタート（{count}人）
            </button>
          )}
          {tooFew && (
            <p className="hint">
              あと{selected.minPlayers - count}人必要です（{selected.minPlayers}人から）。{alone ? '上のカードからURLを送りましょう。' : '「招待する」からURLを送りましょう。'}
            </p>
          )}
          {tooMany && <p className="hint">このゲームは{selected.maxPlayers}人までです。</p>}
        </>
      ) : (
        <p className="notice waiting">
          <span className="dots" aria-hidden>
            <i />
            <i />
            <i />
          </span>
          {/* 人数が足りない間は、ホストを待っても始まらない。ゲストにもそれが分かるようにする */}
          {tooFew ? `${selected.minPlayers}人から遊べます。あと${selected.minPlayers - count}人` : 'ホストがゲームを開始するのを待っています…'}
        </p>
      )}
    </Panel>
  );
}

function GameArea({ room, state }: { room: RoomHandle; state: RoomState }) {
  const { me, isHost, online, dispatch, now } = room;
  const game = state.game!;
  const def = findGame(game.id);
  const [showRules, setShowRules] = useState(false);
  // CPU の札は、ホストが CPU を入れた回だけ出す。どれが CPU かは状態の cpus だけで決める（名前の文字列では決めない）
  const cpus = game.cpus;
  const cpuCtx = useMemo(() => (cpus && cpus.length > 0 ? cpuInfo(new Map(cpus.map((c) => [c.id, c.tier]))) : null), [cpus]);
  // CPU は常にオンライン扱い（View が「オフライン」と見なして外さないように）
  const gameOnline = useMemo(() => (cpus && cpus.length > 0 ? new Set([...online, ...cpus.map((c) => c.id)]) : online), [online, cpus]);
  // ホストだけはロビーへ戻して、手元にあるゲームを選び直せる
  const toLobby = isHost ? () => dispatch({ type: 'endGame' }) : undefined;

  if (!def) return <UnknownGame onLobby={toLobby} />;
  const View = def.View;
  // 終了判定は各ゲームの GameDef.isOver に任せる。状態が壊れていても例外にしないよう、object であることを先に確かめる
  const over = typeof game.state === 'object' && game.state !== null ? (def.isOver?.(game.state) ?? false) : false;

  return (
    <div className="stack">
      <div className="game-header">
        <h1>
          <GameIcon id={def.id} emoji={def.emoji} size={36} />
          {def.name}
        </h1>
        <div className="row">
          <button
            className="btn small ghost"
            onClick={() => {
              if (!showRules) trackRulesOpen(def.id);
              setShowRules(!showRules);
            }}
            aria-expanded={showRules}
          >
            ルール
          </button>
          {/* 終わった後は結果の直下に大きいボタンを出すので、見出し横の小さいボタンはゲーム中だけにする */}
          {isHost && !over && (
            <>
              <button className="btn small ghost" onClick={() => dispatch({ type: 'startGame', online: [...online] })}>
                もう一度
              </button>
              <button className="btn small ghost" onClick={() => dispatch({ type: 'endGame' })}>
                ロビーへ
              </button>
            </>
          )}
        </div>
      </div>
      {showRules && (
        // ゲーム中もまずひと言（何をすればいいか）を見せ、その下にくわしいルールを続ける（J-26）
        <Panel className="rules-panel">
          <p className="one-liner">{def.oneLiner}</p>
          <p className="rules-heading">くわしいルール</p>
          <RuleList rules={def.rules} />
        </Panel>
      )}
      {/* 新しいゲームが始まったら（startedAt が変わったら）境界も作り直し、前回の失敗表示を持ち越さない */}
      <ErrorBoundary key={game.startedAt} fallback={(reset) => <GameCrashed onRetry={reset} onLobby={toLobby} />}>
        <CpuContext.Provider value={cpuCtx ?? NO_CPU}>
        <View
          state={game.state}
          me={me}
          players={game.players}
          online={gameOnline}
          isHost={isHost}
          now={now}
          send={(action: unknown) => dispatch({ type: 'game', action })}
        />
        </CpuContext.Provider>
      </ErrorBoundary>
      {over && <NextActions room={room} state={state} def={def} />}
      {/* ホストもゲストも、結果が出たあとにだけ小さく出す（遊んでいる最中は出さない） */}
      {over && <FollowInvite />}
    </div>
  );
}

// 人数が足りないとき、ホストにだけ出す「CPU を入れて始める」。自動では足さない（押したときだけ。J-37 の CPU と同じ札が付く）。
// 足すのは最低人数に届くまでの人数。CPU の判断があるゲームだけが対象（最低人数が 1 人のゲームは足りなくならない）
function cpuFillNeed(isHost: boolean, def: GameDef | undefined, count: number): number {
  if (!def || !isHost || count < 1) return 0;
  const need = def.minPlayers - count;
  return need >= 1 && need <= MAX_CPU_SEATS && supportsCpu(def.id) ? need : 0;
}

function CpuStartButton({ room, def, count, primary, label }: { room: RoomHandle; def: GameDef; count: number; primary?: boolean; label?: string }) {
  const need = cpuFillNeed(room.isHost, def, count);
  if (need < 1) return null;
  return (
    <button
      className={`btn block${primary ? ' primary' : ''}`}
      onClick={() => room.dispatch({ type: 'startGame', online: [...room.online], cpu: need })}
    >
      {label ?? `CPUを入れて始める（CPU ${need}人）`}
    </button>
  );
}

// 参加者のうち、いまつながっている人数（スタート可否・招待カードの表示で同じ数え方を使う）
function onlineCount(state: RoomState, online: Set<string>): number {
  return state.players.filter((p) => online.has(p.id)).length;
}

// 結果の直下に出す「次の行動」（J-04）。ホストは大きいボタンで次へ、ゲストには待っていることを示して固まって見えないようにする
function NextActions({ room, state, def }: { room: RoomHandle; state: RoomState; def: GameDef }) {
  const { isHost, online, dispatch } = room;
  if (!isHost) {
    return (
      <p className="notice waiting next-wait">
        <span className="dots" aria-hidden>
          <i />
          <i />
          <i />
        </span>
        ホストが次を選んでいます…
      </p>
    );
  }
  const count = onlineCount(state, online);
  const tooFew = count < def.minPlayers;
  const tooMany = count > def.maxPlayers;
  return (
    <div className="next-actions">
      <button
        className="btn primary block"
        disabled={tooFew || tooMany}
        onClick={() => dispatch({ type: 'startGame', online: [...online] })}
      >
        もう一度
      </button>
      <button className="btn block" onClick={() => dispatch({ type: 'endGame' })}>
        別のゲームを選ぶ
      </button>
      {tooFew && <p className="hint">「{def.name}」はあと{def.minPlayers - count}人必要です。</p>}
      {tooFew && <CpuStartButton room={room} def={def} count={count} />}
      {tooMany && <p className="hint">「{def.name}」は{def.maxPlayers}人までです。</p>}
    </div>
  );
}
