// おためし部屋（J-37。CPU と遊ぶ）の画面（要件 docs/dev/07-user-journey.md §5、設計 02 §15.6、見た目 design/trial/README.md）。
// 端末の中だけのホスト（useTrial）を使い、本物の部屋と同じ View を同じ props で呼ぶ。
// 通信・計測の部品（useRoom・useRoomMetrics・transport・analytics）は import しない（AC-T9・AC-T10。trial.test.ts の静的テストが見ている）
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { goHome, goRoom } from '../App';
import { CPU_TIERS, CPU_TUNING, type CpuTier } from '../games/cpu/tuning';
import { GAMES } from '../games/registry';
import { isWin, type MatchState } from '../games/match/logic';
import { resolveOptions, type GameDef } from '../games/types';
import { generateRoomCode, getPlayerId, getSavedName } from '../lib/identity';
import { IS_PLICY } from '../lib/platform';
import type { RoomState } from '../room/logic';
import { TRIAL_DEFAULT_NAME, TRIAL_GAMES, trialRank, type TrialGameId } from '../room/trialRoom';
import { useTrial, type TrialHandle } from '../room/useTrial';
import { CpuAvatar, CpuContext, cpuInfo, CpuTag, HumanAvatar, PlayerName } from './cpu';
import ErrorBoundary, { reloadPage } from './ErrorBoundary';
import { FollowInvite } from './FollowInvite';
import GameIcon from './GameIcon';
import { Brand } from './Layout';
import { Panel, RuleList } from './ui';

// 文言（案。PdM と詰める）
const NOTE_REAL_ROOM = '本物の部屋なら、URL を送るだけで友達が入れます';
// 腕前に合わせていることは隠さない（D-67 の正直。D-77 は推奨の「採る・小さく書く」で仮置き）
const NOTE_ADAPT = 'CPU はあなたの腕前に合わせて強さが変わります';
// クイズだけは腕前に合わせない。CPU の答えはくじ引きなので、「3人がひっかかった」を問題の難しさと受け取られないように書く
const NOTE_QUIZ = 'CPU の答えは、決めた割合のくじ引きです。問題の難しさの目安にはなりません';
// ブラフゲームも同じ理由。CPU がだまされたことを「嘘がうまかった」と受け取られないように書く
const NOTE_BLUFF = 'CPU はゲームが用意した嘘を書き、答えはくじ引きで選びます。あなたの嘘の出来は読んでいません';
// 一致ゲームも同じ理由。CPU とそろったことを「みんなもそう答える」と受け取られないように書く
const NOTE_MATCH = 'CPU の答えは、見積もった割合のくじ引きです。実際のアンケート結果ではありません';
const NOTES: Partial<Record<TrialGameId, string>> = { quiz: NOTE_QUIZ, bluff: NOTE_BLUFF, match: NOTE_MATCH };
const cpuNote = (id: TrialGameId) => NOTES[id] ?? NOTE_ADAPT;
const TRAIT: Record<CpuTier, { short: string; long: string }> = {
  fast: { short: '速い', long: '速い・あわてがち' },
  normal: { short: 'ふつう', long: 'ふつう・正確' },
  slow: { short: 'ゆっくり', long: 'ゆっくり・気まま' },
};

// #/trial やトップのシートでゲームを選んだときは、着いた先ですぐ始める（AC-T1：入口 → ゲームを選ぶ の 2 タップで始まる）。
// #/trial/<id> を直接開いたとき（SNS のリンク）は「はじめる」の 1 タップを残す
let autoStart: TrialGameId | null = null;
export const goTrial = (id?: TrialGameId, start = false) => {
  autoStart = start && id ? id : null;
  location.hash = id ? `#/trial/${id}` : '#/trial';
};

const defOf = (id: TrialGameId): GameDef => GAMES[id];

export default function Trial({ gameId }: { gameId?: TrialGameId }) {
  return (
    <div className="page trial">
      {gameId ? <TrialRoomScreen key={gameId} gameId={gameId} /> : <TrialPick />}
    </div>
  );
}

// PLiCy 版の「トップ」はゲームを選ぶ画面（src/plicy/nav.ts の goHome）。選ぶ画面そのものでは戻る先がないので出さない
function TopBar({ label = IS_PLICY ? 'ゲーム一覧' : 'トップへ', home = true }: { label?: string; home?: boolean }) {
  return (
    <header className="topbar">
      <Brand />
      {home && (
        <button className="btn small ghost" onClick={goHome}>
          {label}
        </button>
      )}
    </header>
  );
}

// PLiCy 版だけ：友達と遊ぶ本家のサイトへの案内。PLiCy の中（iframe）から出るので新しいタブで開く。
// href は固定の文字列で書く（security-static.test.ts）。src/lib/platform.ts の PLICY_TO_MAIN_URL と同じ値（plicy.test.ts が確かめる）
function MainSiteLink({ sub }: { sub: string }) {
  return (
    <a className="btn primary block" href="https://sukima-ee3.pages.dev/?s=plicy" target="_blank" rel="noopener">
      SUKIMA のサイトで友達と遊ぶ
      <small className="btn-sub">{sub}</small>
    </a>
  );
}

function MainSiteGuide() {
  return (
    <Panel className="plicy-guide" title="友達と遊ぶなら">
      <p className="lead-sm">
        SUKIMA のサイトなら、部屋を作って URL を送るだけで、友達と同じゲームで勝負できます。無料・登録なし・ダウンロードなしです。
      </p>
      <p className="hint">ワードウルフ・多数派ゲーム・大富豪など、ここにないゲームもあります。</p>
      <MainSiteLink sub="新しいタブで開きます" />
    </Panel>
  );
}

// #/trial：ゲームを選ぶ。名前は聞かない（07 §5.4）
function TrialPick() {
  const tiers = CPU_TIERS.slice(0, CPU_TUNING.count);
  return (
    <>
      <TopBar home={!IS_PLICY} />
      <main className="practice-main">
        <div className="stack">
          <section className="trial-hero">
            <p className="micro-label">おためし部屋</p>
            <h1>
              CPU {tiers.length}人と
              <br />
              遊んでみる
            </h1>
            <p className="muted">
              友達がいなくても OK・登録不要。
              <br />
              本物の部屋と同じルールです。
            </p>
            <ul className="cpu-intro">
              {tiers.map((t) => (
                <li key={t}>
                  <CpuAvatar tier={t} />
                  {CPU_TUNING.names[t][0]}
                  <CpuTag />
                  <small>{TRAIT[t].long}</small>
                </li>
              ))}
            </ul>
          </section>
          <div className="trial-games">
            {TRIAL_GAMES.map((id) => {
              const g = defOf(id);
              return (
                <button key={id} className="game-option" onClick={() => goTrial(id, true)}>
                  <GameIcon id={g.id} emoji={g.emoji} size={44} />
                  <span className="game-name">{g.name}</span>
                  <span className="game-meta">{g.minutes}</span>
                </button>
              );
            })}
          </div>
          <p className="hint trial-adapt">反射神経とラッシュでは、{NOTE_ADAPT}</p>
          <p className="trial-note">{NOTE_REAL_ROOM}</p>
          {IS_PLICY && <MainSiteGuide />}
        </div>
      </main>
    </>
  );
}

function TrialRoomScreen({ gameId }: { gameId: TrialGameId }) {
  const [me] = useState(getPlayerId);
  // 保存済みの名前を使う。なければ TrialRoom が「あなた」にする（名前は聞かない）
  const [name] = useState(getSavedName);
  const handle = useTrial(gameId, me, name);
  const { state } = handle;
  const info = useMemo(() => cpuInfo(handle.cpuTiers), [handle.cpuTiers]);

  // ゲームを選んで来たときだけ、すぐ始める。useTrial の start() より後に走る（同じコンポーネントの effect は書いた順）
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (autoStart === gameId) handle.dispatch({ type: 'startGame', online: [] });
    autoStart = null;
  }, [gameId, handle]);

  // TrialRoom は最初から state を持つ（02 §13.4）。型の上では RoomHandle に合わせて null がありうるので、念のため倒す
  if (!state) return <TrialBroken />;
  const playing = Boolean(state.game) && !isGameOver(state);
  return (
    <CpuContext.Provider value={info}>
      <TopBar label={playing ? 'やめる' : undefined} />
      <main className="room-layout">
        <div className="room-main">
          {state.game ? <TrialGame handle={handle} state={state} gameId={gameId} /> : <TrialLobby handle={handle} state={state} gameId={gameId} />}
          {/* 結果の画面では主ボタンの直下に出すので、最下部には出さない（同じ文が 2 回並ばないように） */}
          {!(state.game && !playing) && <p className="trial-note">{NOTE_REAL_ROOM}</p>}
        </div>
      </main>
    </CpuContext.Provider>
  );
}

function TrialLobby({ handle, state, gameId }: { handle: TrialHandle; state: RoomState; gameId: TrialGameId }) {
  const def = defOf(gameId);
  const info = useContext(CpuContext);
  return (
    <>
      <Panel className="selected-panel" title="次に遊ぶゲーム" aside={<span className="pill">おためし</span>}>
        <div className="now-head">
          <GameIcon id={def.id} emoji={def.emoji} size={56} />
          <div>
            <h3>{def.name}</h3>
            <p className="lead-sm">{def.tagline}</p>
          </div>
        </div>
        <p className="one-liner">{def.oneLiner}</p>
        {def.pace && <p className="pace-chip">{def.pace(resolveOptions(def, undefined))}</p>}
        {/* ルールの文章は本物と同じもの（AC-T3）。おためしでは rules_open を送らない（02 §15.6-4） */}
        <details className="rules-more">
          <summary>くわしいルール</summary>
          <RuleList rules={def.rules} />
        </details>
        <button className="btn primary block" onClick={() => handle.dispatch({ type: 'startGame', online: [] })}>
          はじめる
        </button>
      </Panel>
      <Panel className="members-panel" title={`メンバー ${state.players.length}人`}>
        <ul className="members">
          {state.players.map((p) => {
            const tier = info.ids.has(p.id) ? info.tierOf(p.id) : null;
            return (
              <li key={p.id}>
                <span className="member-name">
                  {p.id === handle.me ? (
                    <span className="pn">
                      <HumanAvatar />
                      <span className="pn-name">
                        {p.name}
                        {/* 名前が未保存のときは名前自体が「あなた」なので重ねない */}
                        {p.name !== TRIAL_DEFAULT_NAME && <span className="muted">（あなた）</span>}
                      </span>
                    </span>
                  ) : (
                    <PlayerName players={state.players} id={p.id} />
                  )}
                </span>
                {tier && <span className="cpu-trait">{TRAIT[tier].short}</span>}
              </li>
            );
          })}
        </ul>
        <p className="hint">{cpuNote(gameId)}</p>
      </Panel>
    </>
  );
}

// 終わったか（結果の画面か）。終了判定は各ゲームの GameDef.isOver に任せる（本物の部屋の GameArea と同じ）
function isGameOver(state: RoomState): boolean {
  const g = state.game;
  if (!g || !Object.hasOwn(GAMES, g.id) || typeof g.state !== 'object' || g.state === null) return false;
  return GAMES[g.id].isOver?.(g.state) ?? false;
}

function TrialGame({ handle, state, gameId }: { handle: TrialHandle; state: RoomState; gameId: TrialGameId }) {
  const { me, isHost, online, dispatch, now } = handle;
  const game = state.game!;
  const def = Object.hasOwn(GAMES, game.id) ? GAMES[game.id] : undefined;
  const [showRules, setShowRules] = useState(false);
  if (!def) return <TrialBroken />;
  const View = def.View;
  const over = typeof game.state === 'object' && game.state !== null ? (def.isOver?.(game.state) ?? false) : false;

  return (
    <div className="stack">
      <div className="game-header">
        <h1>
          <GameIcon id={def.id} emoji={def.emoji} size={36} />
          {def.name}
        </h1>
        {!over && (
          <div className="row">
            <button className="btn small ghost" onClick={() => setShowRules(!showRules)} aria-expanded={showRules}>
              ルール
            </button>
          </div>
        )}
      </div>
      {showRules && !over && (
        <Panel className="rules-panel">
          <p className="one-liner">{def.oneLiner}</p>
          <p className="rules-heading">くわしいルール</p>
          <RuleList rules={def.rules} />
          <p className="hint">{cpuNote(gameId)}</p>
        </Panel>
      )}
      {/* 本物の部屋（Room.tsx の GameArea）と同じ View・同じ props・同じエラー境界（02 §15.6-2） */}
      <ErrorBoundary key={game.startedAt} fallback={() => <TrialBroken />}>
        <View
          state={game.state}
          me={me}
          players={game.players}
          online={online}
          isHost={isHost}
          now={now}
          send={(action: unknown) => dispatch({ type: 'game', action })}
        />
      </ErrorBoundary>
      {over && <TrialOver handle={handle} state={state} gameId={gameId} def={def} />}
    </div>
  );
}

// 結果の下：大きな一言 → 主ボタン「友達と本物の勝負をする」→ AC-T11 の 1 行 → もう一度・別のゲーム（07 §5.3）
function TrialOver({ handle, state, gameId, def }: { handle: TrialHandle; state: RoomState; gameId: TrialGameId; def: GameDef }) {
  const rank = trialRank(state, handle.me);
  // 一致ゲームは全員で勝つので順位がない（trialRank は null）。倒せたかどうかで一言を変える
  const beaten = gameId === 'match' && state.game ? isWin(state.game.state as MatchState) : null;
  // 遊んでいたゲームを選んだ状態で本物の部屋を作る（J-06 と同じ道。名前が未保存なら部屋の画面が名前だけ聞く）。
  // 画面が変わると TrialRoom はアンマウントで dispose される（タイマーを残さない）
  const createRoom = () => goRoom(generateRoomCode(), true, gameId);
  return (
    <div className="trial-over">
      {rank !== null && (
        <p className="trial-verdict" aria-live="polite">
          <span className="rank">{rank === 1 ? '優勝！' : `${rank}位！`}</span>
          {rank === 1 ? 'CPU には勝てた。友達には勝てる？' : 'CPU に負けた…友達となら？'}
        </p>
      )}
      {beaten !== null && (
        <p className="trial-verdict" aria-live="polite">
          <span className="rank">{beaten ? '倒した！' : '逃げられた…'}</span>
          {beaten ? '友達となら、もっと盛り上がる' : '友達となら、息が合うかも？'}
        </p>
      )}
      {/* PLiCy 版は部屋を作れないので、本家のサイトへ案内する（src/lib/platform.ts） */}
      {IS_PLICY ? (
        <MainSiteLink sub={`${def.name}の部屋は、SUKIMA のサイトで作れます`} />
      ) : (
        <button className="btn primary block" onClick={createRoom}>
          友達と本物の勝負をする
          <small className="btn-sub">{def.name}の部屋を作る</small>
        </button>
      )}
      <p className="trial-note">{NOTE_REAL_ROOM}</p>
      <div className="sub-actions">
        <button className="btn" onClick={handle.restart}>
          もう一度（CPU と）
        </button>
        {/* 選ぶ画面に戻る。ゲームを押せばすぐ始まるので、もう一方のロビーへ直接行くのとタップ数は変わらない */}
        <button className="btn" onClick={() => goTrial()}>
          別のゲームを試す
        </button>
      </div>
      <FollowInvite />
    </div>
  );
}

function TrialBroken() {
  return (
    <Panel title="ゲーム画面を表示できませんでした">
      <p className="lead-sm">ページを再読み込みすると、最初から遊べます。</p>
      <div className="row">
        <button className="btn primary" onClick={reloadPage}>
          再読み込み
        </button>
        <button className="btn" onClick={goHome}>
          トップへ
        </button>
      </div>
    </Panel>
  );
}
