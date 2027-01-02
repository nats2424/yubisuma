import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ConfirmButton, Countdown, nameOf, Panel, Spectating, useStageTop } from '../../components/ui';
import type { GameViewProps } from '../types';
import { isAsked, isUsedUp, suspects, votersOf, waitingOf, type KnowerAction, type KnowerState, type Question, type Reply } from './logic';
import { cleanQuestion, QUESTION_MAX, questionLength, questionProblem, sameQuestion } from './text';
import { KINDS } from './topics';

// 送った操作がこの時間たってもホストの状態に載らなければ、届かなかったとみなして送り直せるようにする
const RESEND_MS = 4_000;
// 返事をした質問が消えると、次の質問が同じ場所に上がってくる。押そうとしていた指が次の質問に当たらないように、並びが替わってからこの間は受け付けない
const REPLY_LOCK_MS = 450;
// 「わかった」を押す指が、替わったばかりの画面の役のカードに当たって、人前で開いてしまわないように
const CARD_LOCK_MS = 450;

const PROBLEM_TEXT = {
  long: `${QUESTION_MAX}文字までにしてください`,
  format: '文字で書いてください（URLや絵文字だけは使えません）',
  ng: 'その言葉は使えません。別の言葉にしてください',
} as const;

// 色だけに頼らず、記号でも見分けられるようにする
const REPLIES: { value: Reply; mark: string; label: string }[] = [
  { value: 'yes', mark: '○', label: 'はい' },
  { value: 'no', mark: '×', label: 'いいえ' },
  { value: 'both', mark: '△', label: 'どちらとも' },
];

type Props = GameViewProps<KnowerState, KnowerAction>;
type Row = { q: Question; i: number };

const rowsOf = (s: KnowerState): Row[] => s.questions.map((q, i) => ({ q, i }));
// 版の違うタブが知らない種類を出していても落ちないように
const kindOf = (s: KnowerState) => KINDS[s.topic.kind] ?? { label: '？', quick: [] };

// 声で遊ぶ間はだれもスマホに触らない。画面が消えると通信が止まり、出題者が抜けた扱いになって回が終わってしまうので、遊んでいる間は消さない。
// 対応していないブラウザ・省電力で断られたときは、そのまま（AWAY_MS の猶予に任せる）
function useKeepAwake(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | undefined;
    let done = false;
    const request = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock.request('screen').then(
        (l) => {
          if (done) void l.release();
          else lock = l;
        },
        () => {},
      );
    };
    request();
    // 別のアプリを見て戻ると解除されているので、もう一度頼む
    document.addEventListener('visibilitychange', request);
    return () => {
      done = true;
      document.removeEventListener('visibilitychange', request);
      void lock?.release();
    };
  }, [active]);
}

// 自分の役。書いてあることは違っても、だれの画面でも同じ形にする（のぞかれたときに、形で役がばれないように）
const roleOf = (s: KnowerState, me: string) => {
  if (me === s.giver) return { name: '出題者', word: s.topic.word, todo: 'みんなの質問に答えよう' };
  if (me === s.knower) return { name: '知ってる人', word: s.topic.word, todo: 'ばれないように、みんなを助けよう' };
  return { name: '知らない人', word: '？？？', todo: '質問して、お題を当てよう' };
};

// 役を見直す帯。ふだんは閉じておく
function RoleStrip({ state: s, me }: Props) {
  const [open, setOpen] = useState(false);
  const role = roleOf(s, me);
  return (
    <button className="knower-strip" aria-expanded={open} onClick={() => setOpen(!open)}>
      {open ? (
        <>
          {role.name}｜お題：<b>{role.word}</b>
        </>
      ) : (
        'タップして自分の役を見る'
      )}
    </button>
  );
}

function Facts({ state: s, players }: Props) {
  return (
    <p className="knower-facts">
      <span>
        お題の種類<b>{kindOf(s).label}</b>
      </span>
      <span>
        出題者<b>{nameOf(players, s.giver)}</b>
      </span>
    </p>
  );
}

// 出題者の接続が切れている間の知らせ
function AwayNotice({ state: s, now }: Props) {
  if (s.awayUntil === null) return null;
  return (
    <p className="notice" role="status">
      出題者の接続が切れました。戻らなければ、この回は終わります
      <Countdown until={s.awayUntil} now={now} label=" あと" />
    </p>
  );
}

// 質問の一覧。嫌な言葉は、だれでもふせられる。extra は行の右端に足すもの（出題者の「直す」）
function QuestionList({ rows, props, extra }: { rows: Row[]; props: Props; extra?: (row: Row) => ReactNode }) {
  const { state: s, me, players, send } = props;
  const [hiding, setHiding] = useState(false);
  const canHide = s.order.includes(me) && rows.some((r) => !r.q.hidden);
  return (
    <>
      <ol className="knower-list">
        {rows.map((row) => {
          const { q, i } = row;
          const reply = REPLIES.find((r) => r.value === q.reply);
          const hit = s.hit === i;
          return (
            <li key={i} className={hit ? 'hit' : ''}>
              <span className="knower-by">
                {nameOf(players, q.by)}
                {s.phase === 'over' && q.by === s.knower && <span className="tag bad">知ってる人</span>}
              </span>
              <span className={`knower-text${q.hidden ? ' muted' : ''}`}>{q.hidden ? 'ふせられた質問' : `${q.text}？`}</span>
              {hit ? (
                <b className="knower-reply">正解！</b>
              ) : reply ? (
                <b className={`knower-reply ${reply.value}`}>
                  <span aria-hidden>{reply.mark}</span> {reply.label}
                </b>
              ) : (
                <span className="knower-reply muted">{s.phase === 'ask' && !q.hidden ? '返事待ち' : '返事なし'}</span>
              )}
              {hiding && !q.hidden ? (
                <ConfirmButton className="btn small knower-side" label="ふせる" confirmLabel="本当に？" onConfirm={() => send({ type: 'hide', q: i })} />
              ) : (
                extra?.(row)
              )}
            </li>
          );
        })}
      </ol>
      {canHide && (
        <button className="link bluff-hide-toggle" aria-pressed={hiding} onClick={() => setHiding(!hiding)}>
          {hiding ? 'ふせるのをやめる' : '嫌な言葉をふせる'}
        </button>
      )}
    </>
  );
}

// 3 行の遊び方。始まる前の説明と、遊んでいる間の見返しで同じものを出す
function HowTo({ askMs }: { askMs: number }) {
  return (
    <ol className="knower-rules">
      <li>
        <b>出題者のほかに1人、答えを「知ってる人」がいる</b>
        だれなのかは、本人しか知りません
      </li>
      <li>
        <b>{askMs / 60_000}分以内に、お題を当てる</b>
        「はい・いいえ」で答えられる質問をしよう。時間切れは全員の負け
      </li>
      <li>
        <b>当たったら、「知ってる人」を投票で探す</b>
        見つけたらみんなの勝ち。外したら、知ってる人の勝ち
      </li>
    </ol>
  );
}

// ⓪ ルール説明。だれの画面でも同じもの（役はまだ出さない）。続けて遊ぶときは出ない
function RulesScene(props: Props) {
  const { state: s, me, send } = props;
  const ready = s.ready.includes(me);
  return (
    <>
      <HowTo askMs={s.askMs} />
      <AwayNotice {...props} />
      {s.order.includes(me) && (
        <button className="btn primary block" disabled={ready} onClick={() => send({ type: 'ready', phase: 'rules' })}>
          {ready ? 'みんなを待っています' : 'わかった'}（{s.ready.length}/{s.order.length}人）
        </button>
      )}
      <p className="hint">あとから「遊び方」で見返せます。</p>
    </>
  );
}

// ① 役を見る
function RoleScene(props: Props) {
  const { state: s, me, send } = props;
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(false);
  const [shownAt] = useState(() => performance.now());
  const playing = s.order.includes(me);
  const ready = s.ready.includes(me);
  const role = roleOf(s, me);
  return (
    <>
      <Facts {...props} />
      <AwayNotice {...props} />
      {playing && (
        <>
          <button
            className={`word-card knower-card${open ? ' open' : ''}`}
            aria-expanded={open}
            onClick={() => {
              if (performance.now() - shownAt < CARD_LOCK_MS) return;
              setOpen(!open);
              setSeen(true);
            }}
          >
            {open ? (
              <>
                <small>あなたは「{role.name}」</small>
                <span>{role.word}</span>
                <small>{role.todo}</small>
              </>
            ) : (
              'タップして、こっそり見る'
            )}
          </button>
          <button className="btn primary block" disabled={!seen || ready} onClick={() => send({ type: 'ready', phase: 'role' })}>
            {ready ? 'みんなを待っています' : '覚えた'}（{s.ready.length}/{s.order.length}人）
          </button>
        </>
      )}
      <p className="hint">この中に1人だけ、知ってる人がいます。</p>
    </>
  );
}

// ②-1 質問する人。入力欄を一覧より上に置く：新しい質問が増えても欄が動かず、キーボードが出ても隠れない
function Asker(props: Props & { onFocus: () => void }) {
  const { state: s, me, send, onFocus } = props;
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const text = cleanQuestion(draft);
  const problem = questionProblem(text);
  const waiting = waitingOf(s, me);
  const full = isUsedUp(s, me);
  const busy = waiting !== undefined || pending !== null || full;

  // 同じ質問を 2 人がほぼ同時に送ると、先に届いたほうだけが載る。待たせずに、そう伝える
  const landed = pending === null ? undefined : s.questions.find((q) => !q.hidden && sameQuestion(q.text, pending));
  const arrived = landed && (landed.by === me ? 'mine' : 'taken');
  useEffect(() => {
    if (pending === null) return;
    if (arrived) {
      setPending(null);
      if (arrived === 'taken') setError('ほかの人が先に聞きました');
      return;
    }
    const id = setTimeout(() => {
      setPending(null);
      // 書いた言葉を失わせない
      setDraft((d) => d || pending);
      setError('届きませんでした。もう一度押してください');
    }, RESEND_MS);
    return () => clearTimeout(id);
  }, [pending, arrived]);

  const post = (t: string) => {
    setError(null);
    setPending(t);
    send({ type: 'ask', text: t });
  };
  const submit = () => {
    if (busy || problem === 'empty') return;
    if (problem !== null) setError(PROBLEM_TEXT[problem]);
    else if (isAsked(s, text)) setError('もう出ている質問です');
    else {
      setDraft('');
      post(text);
    }
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // 変換を確定する Enter では送らない。Safari は確定の後に keydown が来て isComposing が false になるので、keyCode 229 も見る
    if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.keyCode === 229) return;
    e.preventDefault();
    submit();
  };

  const count = questionLength(text);
  return (
    <>
      <div className="knower-form">
        {/* maxLength は付けない。変換前のひらがなの途中で切られてしまうため、長さは送るときに見る */}
        <input
          id="knower-ask"
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            setError(null);
          }}
          onKeyDown={onKeyDown}
          onFocus={onFocus}
          placeholder="例：家にある？"
          aria-label="質問（はい・いいえで答えられること）"
          aria-invalid={count > QUESTION_MAX}
          autoComplete="off"
          enterKeyHint="send"
        />
        {/* 返事を待つ間も欄は使える（欄を止めるとキーボードが閉じてしまうため）。止めるのはボタンだけ */}
        <button className="btn primary" disabled={busy || problem === 'empty'} onClick={submit}>
          聞く
        </button>
      </div>
      <p className="knower-status" aria-live="polite">
        {error !== null ? (
          <span className="error">{error}</span>
        ) : full ? (
          '質問欄に書けるのはここまで。口で聞こう'
        ) : waiting ? (
          `「${waiting.text}？」の返事を待っています`
        ) : pending !== null ? (
          '送っています…'
        ) : (
          'お題が分かったら、そのまま書こう。口で聞いてもOK'
        )}
        <span className={`mono${count > QUESTION_MAX ? ' error' : ''}`}>
          {count}/{QUESTION_MAX}
        </span>
      </p>
      {/* 出た質問も消さずに、押せなくするだけにする（並びが詰まると、押そうとした指の下で別の質問に替わってしまう） */}
      <div className="knower-quick" role="group" aria-label="定番の質問">
        {kindOf(s).quick.map((t) => (
          <button key={t} className={isAsked(s, t) ? 'asked' : ''} disabled={busy || isAsked(s, t)} onClick={() => post(t)}>
            {t}？
          </button>
        ))}
      </div>
    </>
  );
}

// ②-2 出題者。古い質問から順に並べ、1 問ごとに答えを付ける
function Giver({ state: s, players, send }: Props) {
  const queue = rowsOf(s).filter(({ q }) => q.reply === null && !q.hidden);
  const head = queue[0]?.i;
  const movedAt = useRef(Number.NEGATIVE_INFINITY);
  const lastHead = useRef(head);
  useEffect(() => {
    // 空だったところに最初の質問が来ただけなら、押しまちがいようがないので止めない
    if (lastHead.current !== undefined) movedAt.current = performance.now();
    lastHead.current = head;
  }, [head]);
  // 返事がホストに届くまで、その質問のボタンを止めて「送っている」と分かるようにする。届かなければ押し直せる
  const [sent, setSent] = useState<{ q: number; reply: Reply } | null>(null);
  useEffect(() => {
    if (sent === null) return;
    const id = setTimeout(() => setSent(null), RESEND_MS);
    return () => clearTimeout(id);
  }, [sent]);
  return (
    <>
      <ConfirmButton className="btn block" label="口で当たったら、正解！" confirmLabel="もう一度押すと、正解" onConfirm={() => send({ type: 'hit' })} />
      {queue.length === 0 && <p className="notice">質問を待っています。口で聞かれたら、口で答えよう</p>}
      <ul className="knower-queue" aria-label="返事を待っている質問">
        {queue.map(({ q, i }) => (
          <li key={i}>
            <p>
              <small>{nameOf(players, q.by)}</small>
              {q.text}？
            </p>
            <div className="knower-answers">
              {REPLIES.map((r) => (
                <button
                  key={r.value}
                  className={`btn small${sent?.q === i && sent.reply === r.value ? ' picked' : ''}`}
                  disabled={sent?.q === i}
                  onClick={() => {
                    if (performance.now() - movedAt.current < REPLY_LOCK_MS) return;
                    setSent({ q: i, reply: r.value });
                    send({ type: 'reply', q: i, reply: r.value });
                  }}
                >
                  {r.label}
                </button>
              ))}
              {/* 押すとすぐ話し合いに進み、戻せないので 2 段階にする */}
              <ConfirmButton className="btn small primary" label="正解！" confirmLabel="本当に？" onConfirm={() => send({ type: 'hit', q: i })} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

// 押しまちがえた返事を直す
function FixReply({ row: { q, i }, send }: { row: Row; send: Props['send'] }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button className="link knower-side" onClick={() => setOpen(true)}>
        直す
      </button>
    );
  }
  return (
    <span className="knower-fix">
      {REPLIES.map((r) => (
        <button
          key={r.value}
          className="btn small"
          disabled={r.value === q.reply}
          onClick={() => {
            send({ type: 'reply', q: i, reply: r.value });
            setOpen(false);
          }}
        >
          {r.label}
        </button>
      ))}
    </span>
  );
}

function AskScene(props: Props & { onFocus: () => void }) {
  const { state: s, me, send } = props;
  const giver = me === s.giver;
  const playing = s.order.includes(me);
  // 出題者の未回答は上のボタンつきの並びに出ているので、一覧からは除く。新しいものほど上に出す
  const rows = rowsOf(s)
    .filter(({ q }) => !giver || q.reply !== null || q.hidden)
    .reverse();
  return (
    <>
      <Facts {...props} />
      <AwayNotice {...props} />
      {giver && <Giver {...props} />}
      {playing && !giver && <Asker {...props} />}
      {playing && <RoleStrip {...props} />}
      {rows.length > 0 && <QuestionList rows={rows} props={props} extra={giver ? (row) => row.q.reply !== null && <FixReply row={row} send={send} /> : undefined} />}
    </>
  );
}

// ③ 話し合い。お題は当たったので、全員に見せる
function TalkScene(props: Props) {
  const { state: s, me, players, send } = props;
  const ready = s.ready.includes(me);
  const need = Math.floor(s.order.length / 2) + 1;
  return (
    <>
      <div className="quiz-award honest">
        <p className="quiz-award-title">{s.hit === null ? '正解！ お題は' : `${nameOf(players, s.questions[s.hit].by)}さんが当てた！ お題は`}</p>
        <p className="quiz-award-main">{s.topic.word}</p>
      </div>
      <p className="knower-lead">
        答えを知っていた人が、1人います。
        <br />
        あの質問、怪しくない？
      </p>
      {s.order.includes(me) && (
        <>
          <button className="btn primary block" disabled={ready} onClick={() => send({ type: 'ready', phase: 'talk' })}>
            {ready ? 'みんなを待っています' : '投票へ進む'}（{s.ready.length}/{need}人）
          </button>
          <p className="hint">{need}人が押すか、時間になったら投票です。</p>
        </>
      )}
      <Review {...props} />
    </>
  );
}

// 質問のふり返り（話し合い・投票・結果で同じものを出す）。聞いた順
function Review(props: Props) {
  const rows = rowsOf(props.state);
  return (
    <section className="knower-review">
      <h3>出た質問</h3>
      {rows.length > 0 ? <QuestionList rows={rows} props={props} /> : <p className="hint">質問欄は使われませんでした。口で出た質問を思い出そう。</p>}
    </section>
  );
}

// ④ 投票
function VoteScene(props: Props) {
  const { state: s, me, players, send } = props;
  const playing = s.order.includes(me);
  const [picked, setPicked] = useState<string | null>(null);
  const saved = Object.hasOwn(s.votes, me) ? s.votes[me] : null;
  // 押した瞬間に印を付け、届かなかったら元に戻す
  useEffect(() => {
    if (picked === null || picked === saved) return;
    const id = setTimeout(() => setPicked(null), RESEND_MS);
    return () => clearTimeout(id);
  }, [picked, saved]);
  const mine = picked ?? saved;
  return (
    <>
      <p className="knower-lead">「{s.topic.word}」を最初から知っていたのは、だれ？</p>
      <div className="vote-list knower-vote">
        {suspects(s).map((id) => (
          <button
            key={id}
            className={`vote-item${mine === id ? ' selected' : ''}`}
            aria-pressed={mine === id}
            disabled={!playing || id === me}
            onClick={() => {
              setPicked(id);
              send({ type: 'vote', target: id });
            }}
          >
            <span>{nameOf(players, id)}</span>
            {id === me && <span className="tag">あなた</span>}
            {mine === id && <span className="tag">投票した</span>}
          </button>
        ))}
      </div>
      <p className="notice" role="status">
        {Object.keys(s.votes).length}/{s.order.length}人が投票（まだ変えられます）
      </p>
      <Review {...props} />
    </>
  );
}

// ⑤ 結果
function ResultScene(props: Props) {
  const { state: s, players } = props;
  const knower = nameOf(players, s.knower);
  const who = `答えを知っていたのは、${knower}さん`;
  const banner = {
    timeout: { tone: '', title: '時間切れ', main: '全員の負け！', note: 'お題が当たらなかったので、知ってる人も負けです' },
    found: { tone: 'honest', title: '出題者と知らない人の勝ち', main: '見つけた！', note: who },
    escaped: { tone: 'hardest', title: '知ってる人の勝ち', main: '逃げ切った！', note: who },
    aborted: { tone: '', title: '勝ち負けなし', main: 'この回はここまで', note: '出題者が抜けたので、終わりにしました' },
  }[s.outcome ?? 'aborted'];
  return (
    <div className="stack">
      <section className={`quiz-award ${banner.tone}`}>
        <p className="quiz-award-title">{banner.title}</p>
        <p className="quiz-award-main">{banner.main}</p>
        <p className="quiz-award-note">{banner.note}</p>
      </section>
      <Panel title="結果">
        <dl className="word-reveal">
          <div>
            <dt>お題</dt>
            <dd>{s.topic.word}</dd>
          </div>
          <div>
            <dt>知ってる人</dt>
            <dd>{knower}</dd>
          </div>
        </dl>
        {(s.outcome === 'found' || s.outcome === 'escaped') && (
          <ul className="tally knower-tally">
            {suspects(s).map((id) => {
              const voters = votersOf(s, id);
              return (
                <li key={id}>
                  <span>
                    {nameOf(players, id)}
                    {id === s.knower && <span className="tag bad">知ってる人</span>}
                  </span>
                  <span className="muted">
                    {voters.length}票 ← {voters.map((v) => nameOf(players, v)).join('、') || '—'}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        <Review {...props} />
      </Panel>
    </div>
  );
}

const SCENES = {
  rules: { View: RulesScene, title: '遊び方', label: '残り', urgentAt: 5 },
  role: { View: RoleScene, title: '役を見る', label: '残り', urgentAt: 5 },
  ask: { View: AskScene, title: '質問タイム', label: '残り', urgentAt: 30 },
  talk: { View: TalkScene, title: '話し合い', label: '投票まで', urgentAt: 10 },
  vote: { View: VoteScene, title: '投票', label: '残り', urgentAt: 10 },
} as const;

export default function KnowerView(props: Props) {
  const { state: s, me, now } = props;
  const top = useStageTop(s.phase);
  const [howTo, setHowTo] = useState(false);
  const playing = s.order.includes(me);
  useKeepAwake(playing && s.phase !== 'over');

  if (s.phase === 'over') {
    return (
      <div className="quiz-stage" ref={top}>
        <ResultScene {...props} />
      </div>
    );
  }
  const { View, title, label, urgentAt } = SCENES[s.phase];
  // 質問からあとは画面の上端がパネルにそろい、ゲーム名の横の「ルール」が隠れる。パネルの中からも見返せるようにする
  const canReview = s.phase === 'ask' || s.phase === 'talk' || s.phase === 'vote';
  return (
    <div className={`stack quiz-stage${s.phase === 'ask' ? ' knower-asking' : ''}`} ref={top}>
      <Panel
        className="knower-panel"
        title={title}
        aside={
          <span className="knower-aside">
            {canReview && (
              <button className="link" aria-expanded={howTo} onClick={() => setHowTo(!howTo)}>
                遊び方
              </button>
            )}
            <Countdown until={s.until} now={now} label={label} urgentAt={urgentAt} />
          </span>
        }
      >
        {canReview && howTo && <HowTo askMs={s.askMs} />}
        {/* キーボードが出ると見える高さが半分になるので、入力欄に触れたら上端をそろえる */}
        <View key={s.phase} {...props} onFocus={() => top.current?.scrollIntoView()} />
      </Panel>
      {!playing && <Spectating />}
    </div>
  );
}
