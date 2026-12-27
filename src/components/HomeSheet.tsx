import { useEffect, useRef, useState, type FormEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { goRoom } from '../App';
import { CPU_TIERS } from '../games/cpu/tuning';
import { TUNING } from '../games/micro/tuning';
import { GAMES } from '../games/registry';
import { resolveOptions, type GameDef } from '../games/types';
import { markJoinByCode } from '../lib/analytics';
import { generateRoomCode, NAME_MAX, normalizeRoomCode, ROOM_CODE_LENGTH, saveName } from '../lib/identity';
import { isTrialGame, TRIAL_GAMES, type TrialGameId } from '../room/trialRoom';
import { CpuAvatar } from './cpu';
import GameIcon from './GameIcon';
import { GameFacts } from './HomeGames';

// トップで押したものごとの中身。名前は「押したあと」に聞く（最初の画面に入力欄があると、登録が要るように見えるため）
export type Sheet = { kind: 'create' } | { kind: 'game'; game: GameDef } | { kind: 'join' } | { kind: 'solo' };

const TITLE_ID = 'home-sheet-title';
const ERROR_ID = 'home-sheet-error';
const NAME_ERROR = 'ニックネームを入力してください';

// おためしへ移る。href には固定の文字列だけを書く決まり（security-static.test.ts）なので、リンクではなくボタンから移る（Trial.tsx と同じ）
const goTrial = (id: TrialGameId) => {
  location.hash = `#/trial/${id}`;
};

type NameProps = { name: string; onName: (name: string) => void };

export default function HomeSheet({ sheet, onClose, ...nameProps }: { sheet: Sheet; onClose: () => void } & NameProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    // StrictMode では effect が 2 回走る。開いている dialog に showModal すると例外になるので確かめる
    if (!d || d.open) return;
    d.showModal();
    // 最初に触るものへフォーカスを置く（dialog の既定だと、名前が入っていても入力欄に当たってスマホのキーボードが出る）
    d.querySelector<HTMLElement>('[data-first]')?.focus();
  }, []);

  // 余白（::backdrop）のタップは dialog 自身へのイベントとして届くので、内側の余白とは座標で見分ける。
  // 入力欄の文字をなぞって選んだ指が外で離れただけでも click は届くため、押し始めも外だったときだけ閉じる
  const downOutside = useRef(false);
  const isOutside = (e: MouseEvent | PointerEvent) => {
    if (e.target !== ref.current) return false;
    const r = ref.current.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  return (
    <dialog
      ref={ref}
      className="home-sheet"
      aria-labelledby={TITLE_ID}
      onClose={onClose}
      onPointerDown={(e) => {
        downOutside.current = isOutside(e);
      }}
      onClick={(e) => {
        if (downOutside.current && isOutside(e)) ref.current?.close();
      }}
    >
      {sheet.kind === 'create' && <CreateSheet {...nameProps} />}
      {sheet.kind === 'game' && <GameSheet game={sheet.game} {...nameProps} />}
      {sheet.kind === 'join' && <JoinSheet {...nameProps} />}
      {sheet.kind === 'solo' && <SoloSheet />}
      {/* DOM では最後に置く：読み上げと Tab の順で本文を先にする */}
      <button className="sheet-close" aria-label="閉じる" onClick={() => ref.current?.close()}>
        <span aria-hidden>×</span>
      </button>
    </dialog>
  );
}

function NameField({ name, onName, invalid, first = false }: NameProps & { invalid: boolean; first?: boolean }) {
  return (
    <label className="field">
      <span className="label">ニックネーム</span>
      <input
        name="nickname"
        value={name}
        onChange={(e) => onName(e.target.value)}
        maxLength={NAME_MAX}
        placeholder={`${NAME_MAX}文字まで`}
        autoComplete="nickname"
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? ERROR_ID : undefined}
        data-first={first || undefined}
      />
    </label>
  );
}

const ErrorText = ({ children }: { children: ReactNode }) => (
  <p className="error" id={ERROR_ID} role="alert">
    {children}
  </p>
);

// 部屋を作るフォーム。主ボタンから（ゲームは既定のまま）とゲームの札から（そのゲームを選んでおく）の両方で使う
function CreateForm({ name, onName, game, label, focusFirst = false }: NameProps & { game?: GameDef; label: string; focusFirst?: boolean }) {
  const [error, setError] = useState(false);
  // 名前が入っているなら、そのまま押せるボタンへ。開いたときの状態だけで決める（打っている間に変えない）
  const [hadName] = useState(() => name.trim() !== '');
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) {
      setError(true);
      e.currentTarget.querySelector('input')?.focus();
      return;
    }
    saveName(n);
    goRoom(generateRoomCode(), true, game?.id);
  };
  return (
    <form className="sheet-form" onSubmit={submit} noValidate>
      <NameField
        name={name}
        onName={(v) => {
          onName(v);
          setError(false);
        }}
        invalid={error}
        first={focusFirst && !hadName}
      />
      {error && <ErrorText>{NAME_ERROR}</ErrorText>}
      <button className="btn primary block" type="submit" data-first={(focusFirst && hadName) || undefined}>
        {label}
      </button>
    </form>
  );
}

function CreateSheet(props: NameProps) {
  return (
    <>
      <h2 id={TITLE_ID}>部屋を作る</h2>
      <CreateForm {...props} label="この名前で部屋を作る" focusFirst />
      <p className="hint">部屋の中での呼び名です。登録はいりません。ゲームは部屋の中で選べます。</p>
    </>
  );
}

function GameSheet({ game: g, ...props }: { game: GameDef } & NameProps) {
  const { id } = g;
  const pace = g.pace?.(resolveOptions(g, undefined));
  return (
    <>
      <div className="sheet-game">
        <GameIcon id={g.id} emoji={g.emoji} size={56} />
        <div>
          {/* どのゲームかを先に読めるよう、入力欄ではなく見出しにフォーカスする（キーボードも出さない） */}
          <h2 id={TITLE_ID} tabIndex={-1} data-first>
            {g.name}
          </h2>
          <GameFacts game={g} />
        </div>
      </div>
      <p>{g.tagline}</p>
      {pace && <p className="hint">{pace}</p>}
      <CreateForm {...props} game={g} label="このゲームで部屋を作る" />
      {isTrialGame(id) && (
        <button className="btn block" onClick={() => goTrial(id)}>
          <CpuAvatar tier="normal" className="btn-cpu" />
          CPU と試す
        </button>
      )}
    </>
  );
}

// 全角で打った英数字も受け取る（日本語入力のままだと「ＡＢＣＤ」になり、整えるだけでは全部消えてしまう）
const toCode = (v: string) => normalizeRoomCode(v.normalize('NFKC'));

function JoinSheet({ name, onName }: NameProps) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<'code' | 'name' | null>(null);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const c = toCode(code);
    const n = name.trim();
    // 欄の並び（上から）と同じ順に確かめ、直すところへフォーカスを戻す
    const bad = c.length !== ROOM_CODE_LENGTH ? 'code' : !n ? 'name' : null;
    if (bad) {
      setError(bad);
      e.currentTarget.querySelector<HTMLInputElement>(bad === 'code' ? '[name=code]' : '[name=nickname]')?.focus();
      return;
    }
    saveName(n);
    // コードを入れて参加した印（room_join.via = 'code'。M-C4）
    markJoinByCode();
    goRoom(c);
  };
  return (
    <>
      <h2 id={TITLE_ID}>コードで入る</h2>
      <form className="sheet-form" onSubmit={submit} noValidate>
        <label className="field">
          <span className="label">ルームコード（{ROOM_CODE_LENGTH}文字）</span>
          <input
            name="code"
            className="code-input"
            value={code}
            onChange={(e) => {
              const v = e.target.value;
              // 日本語入力の変換中に値を書き換えると、文字が二重になる端末がある。変換が終わってから整える
              setCode((e.nativeEvent as InputEvent).isComposing ? v : toCode(v));
              setError(null);
            }}
            onCompositionEnd={(e) => setCode(toCode(e.currentTarget.value))}
            placeholder="ABCD"
            inputMode="text"
            autoCapitalize="characters"
            autoComplete="off"
            aria-invalid={error === 'code' || undefined}
            aria-describedby={error === 'code' ? ERROR_ID : undefined}
            data-first
          />
        </label>
        <NameField
          name={name}
          onName={(v) => {
            onName(v);
            setError(null);
          }}
          invalid={error === 'name'}
        />
        {error && <ErrorText>{error === 'code' ? `${ROOM_CODE_LENGTH}文字のルームコードを入力してください` : NAME_ERROR}</ErrorText>}
        <button className="btn primary block" type="submit">
          部屋に入る
        </button>
      </form>
      <p className="hint">URL をもらった人は、開くだけで入れます。</p>
    </>
  );
}

function SoloSheet() {
  return (
    <>
      <h2 id={TITLE_ID} tabIndex={-1} data-first>
        ひとりで試す
      </h2>
      <h3>
        CPU と遊ぶ
        <span className="sheet-bots" aria-hidden>
          {CPU_TIERS.map((t) => (
            <CpuAvatar key={t} tier={t} className="btn-cpu" />
          ))}
        </span>
      </h3>
      <ul className="sheet-picks">
        {TRIAL_GAMES.map((id) => {
          const g = GAMES[id];
          return (
            <li key={id}>
              <button className="sheet-pick" onClick={() => goTrial(id)}>
                <GameIcon id={id} emoji={g.emoji} size={36} />
                <span>
                  {g.name}
                  <small>{g.minutes}</small>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <h3>自分の記録に挑戦</h3>
      <a className="sheet-pick" href="#/practice">
        <GameIcon id="rush" size={36} />
        <span>
          ひとり用ミニゲーム
          <small>ライフ{TUNING.lives.default}つで、どこまで行ける？</small>
        </span>
      </a>
    </>
  );
}
