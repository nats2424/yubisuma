import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { PlayerName, PlayerNames } from '../../components/cpu';
import { ConfirmButton, Countdown, Panel, Spectating, useStageTop } from '../../components/ui';
import type { GamePlayer, GameViewProps } from '../types';
import {
  bestLies,
  FOOL_POINTS,
  isMine,
  questionOf,
  ranking,
  roundOf,
  roundScores,
  TRUTH_POINTS,
  votersOf,
  type BluffAction,
  type BluffState,
  type Option,
} from './logic';
import { BLANK, LIE_MAX } from './questions';
import { cleanLie, lieLength, lieProblem, type LieProblem } from './text';

// 送った操作がこの時間たってもホストの状態に載らなければ、届かなかったとみなして押し直せるようにする
const RESEND_MS = 4_000;
// 時間切れのこれだけ前に、書きかけの嘘を自動で出す（送信がホストに届くまでの余裕）
const AUTO_SEND_MS = 1_500;

const PROBLEM_TEXT: Record<Exclude<LieProblem, 'empty'>, string> = {
  long: `${LIE_MAX}文字までにしてください`,
  format: '文字で書いてください（URLや絵文字だけは使えません）',
  ng: 'その言葉は使えません。別の言葉にしてください',
  truth: '本当の答えに近すぎます。別の嘘にして',
};

type Props = GameViewProps<BluffState, BluffAction>;

// 押した瞬間に画面を変え（ホストに届くのを待たない）、届かなかったら元に戻す
function usePending<T>(): [T | null, (v: T) => void] {
  const [pending, setPending] = useState<T | null>(null);
  useEffect(() => {
    if (pending === null) return;
    const id = setTimeout(() => setPending(null), RESEND_MS);
    return () => clearTimeout(id);
  }, [pending]);
  return [pending, setPending];
}

// 問題文。空欄には、書いている嘘や答えを入れて見せる
function Question({ q, fill, small }: { q: string; fill?: ReactNode; small?: boolean }) {
  const [before, after] = q.split(BLANK);
  // 空欄の直前の「 だけが行末に残らないように、空欄とひとかたまりにする
  const quoted = before.endsWith('「');
  return (
    <p className={`bluff-q${small ? ' small' : ''}`}>
      {quoted ? before.slice(0, -1) : before}
      <span className="bluff-slot">
        {quoted && '「'}
        <span className={`bluff-blank${fill ? ' filled' : ''}`}>{fill || '？'}</span>
      </span>
      {after}
    </p>
  );
}

// ① 嘘を書く。問題ごとに作り直す（key）ので、前の問題の書きかけは残らない
function Write({ state: s, me, send, now }: Props) {
  const q = questionOf(s);
  const [draft, setDraft] = useState('');
  const [sent, setSent] = usePending<'lie' | 'auto'>();
  // エラーは「出す」を押してから見せる（書いている途中の変換中の文字に反応しないように）。長さだけは数字で常に見せる
  const [tried, setTried] = useState(false);
  const playing = s.order.includes(me);
  const saved = Object.hasOwn(s.lies, me) ? s.lies[me] : undefined;
  const done = saved !== undefined || sent !== null;
  const text = cleanLie(draft);
  const problem = lieProblem(text, q);
  const count = lieLength(text);

  const submit = () => {
    if (!playing || done || problem !== null) return;
    setSent('lie');
    send({ type: 'lie', round: s.round, text });
  };
  // 時間切れで書きかけが消えると悔しいので、出せる形なら代わりに出す
  const latest = useRef(submit);
  latest.current = submit;
  useEffect(() => {
    const id = setTimeout(() => latest.current(), Math.max(0, s.until - now() - AUTO_SEND_MS));
    return () => clearTimeout(id);
  }, [s.until, now]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    submit();
  };

  const mine = saved?.text ?? (sent === 'lie' ? text : undefined);
  const left = s.order.length - Object.keys(s.lies).length;
  // 1 問目だけ、何を書けばいいかの見本を出す。問題に合った嘘を見本にすると、その嘘が使えなくなるので、関係のない言葉にする
  const placeholder = s.round === 1 ? '例：ゆでたまご' : '嘘を書く';

  return (
    <>
      <Question q={q.q} fill={mine ?? text} />
      {playing && !done && (
        <form className="bluff-form" onSubmit={onSubmit}>
          <label className="bluff-label" htmlFor="bluff-lie">
            空欄に入る、もっともらしい嘘
            <span className={`mono${count > LIE_MAX ? ' over' : ''}`}>
              {count}/{LIE_MAX}
            </span>
          </label>
          <input
            id="bluff-lie"
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setTried(false);
            }}
            // 上限より長めに受ける（変換の途中で切られると、かなが欠けるため）。長さは送る前に確かめる
            maxLength={40}
            placeholder={placeholder}
            autoComplete="off"
            enterKeyHint="send"
          />
          {((tried && problem) || problem === 'long') && problem && problem !== 'empty' && (
            <p className="bluff-error" role="alert">
              {PROBLEM_TEXT[problem]}
            </p>
          )}
          <button className="btn primary block" type="submit" disabled={problem === 'empty' || problem === 'long'}>
            この嘘でだます
          </button>
          <button
            className="btn block bluff-auto"
            type="button"
            onClick={() => {
              setSent('auto');
              send({ type: 'auto', round: s.round });
            }}
          >
            おまかせ<small>ゲームの嘘を借りる（だましても0点）</small>
          </button>
          <p className="hint">時間になったら、書きかけの言葉をそのまま出します。</p>
        </form>
      )}
      {(done || !playing) && (
        <p className="notice" role="status">
          {playing && (saved?.auto || sent === 'auto') && 'ゲームの嘘を借りました。'}
          {left > 0 ? `あと${left}人が書いています` : 'まもなく始まります'}
        </p>
      )}
    </>
  );
}

// ② 本当だと思う答えを選ぶ
function Vote({ state: s, me, send }: Props) {
  const r = roundOf(s);
  const [picked, setPicked] = usePending<number>();
  const [hiding, setHiding] = useState(false);
  const playing = s.order.includes(me);
  const mine = Object.hasOwn(r.votes, me) ? r.votes[me] : (picked ?? undefined);
  const voted = Object.keys(r.votes).length;
  return (
    <>
      <Question q={questionOf(s).q} />
      <p className="bluff-lead">{hiding ? 'ふせたい言葉はどれ？' : '本当の答えはどれ？'}</p>
      <ul className="bluff-options">
        {r.options.map((o, i) => {
          const own = isMine(o, me);
          return (
            <li key={i}>
              <button
                className={`bluff-option${mine === i ? ' selected' : ''}${o.hidden ? ' hidden-lie' : ''}`}
                disabled={!playing || own || mine !== undefined || hiding}
                aria-pressed={mine === i}
                onClick={() => {
                  setPicked(i);
                  send({ type: 'vote', round: s.round, option: i });
                }}
              >
                {o.hidden ? 'ふせられた答え' : o.text}
                {own && <span className="tag">あなたの嘘</span>}
              </button>
              {hiding && !o.hidden && <HideButton onHide={() => send({ type: 'hide', round: s.round, option: i })} />}
            </li>
          );
        })}
      </ul>
      <p className="notice" role="status">
        {!playing || mine !== undefined ? 'みんなを待っています' : '選べるのは1回だけ'}（{voted}/{s.order.length}人）
      </p>
      {playing && <HideToggle on={hiding} onToggle={() => setHiding(!hiding)} />}
    </>
  );
}

// 嫌な言葉をふせる操作。ふだんは小さな文字だけにして、選ぶ操作のじゃまをしない
function HideToggle({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button className="link bluff-hide-toggle" aria-pressed={on} onClick={onToggle}>
      {on ? 'ふせるのをやめる' : '嫌な言葉をふせる'}
    </button>
  );
}
const HideButton = ({ onHide }: { onHide: () => void }) => (
  <ConfirmButton className="btn small bluff-hide" label="ふせる" confirmLabel="本当に？" onConfirm={onHide} />
);

const headline = (total: number, fooled: number, spotted: number): string => {
  if (fooled === total) return '全員だまされた！';
  if (fooled > 0) return `${total}人中${fooled}人が\nだまされた！`;
  if (spotted === total) return '全員、見ぬいた！';
  if (spotted > 0) return `${spotted}人が見ぬいた！`;
  return 'だれも\n選べなかった！';
};

// 嘘を書いた人の見せ方。用意した嘘・おまかせは、人の名前を「書いた人」として出さない
function Author({ o, players }: { o: Option; players: GamePlayer[] }) {
  if (o.by.length > 0) {
    return (
      <>
        書いたのは <PlayerNames players={players} ids={o.by} />
      </>
    );
  }
  if (o.auto.length === 0) return <>ゲームの嘘</>;
  return (
    <>
      ゲームの嘘（
      <PlayerNames players={players} ids={o.auto} />
      がおまかせ）
    </>
  );
}

// 得点の積み上げ柱（縦）。柱の高さは max（いちばん高い得点）を 100% とする。0点は柱なし
// 下から「見ぬいた点」、その上に「だました点」。名前は柱の下に省略せず出す（長ければ折り返す）
type Bar = { id: string; spottedPts: number; foolPts: number; points: number; sub?: string; rank?: string };
function ScoreChart({ bars, max, players, me, label, plus }: { bars: Bar[]; max: number; players: GamePlayer[]; me: string; label: string; plus?: boolean }) {
  return (
    <div className="score-chart">
      <p className="score-legend" aria-hidden="true">
        <span>
          <i className="sw spotted" />
          見ぬいた
        </span>
        <span>
          <i className="sw fooled" />
          だました
        </span>
      </p>
      {/* 人数ぶんの列を等分する。8人でも 360px に収まる */}
      <ol aria-label={label} style={{ gridTemplateColumns: `repeat(${Math.max(1, bars.length)}, minmax(0, 1fr))` }}>
        {bars.map((b) => (
          <li key={b.id} className={b.id === me ? 'me' : ''}>
            <span className="score-top">
              {b.rank && <small className="muted">{b.rank}</small>}
              <b className="mono score-pt">
                {plus ? '+' : ''}
                {b.points}点
              </b>
            </span>
            <span className="score-bar" role="img" aria-label={`見ぬいた${b.spottedPts}点、だました${b.foolPts}点`}>
              {max > 0 && b.foolPts > 0 && (
                <span className="seg fooled" style={{ height: `${(b.foolPts / max) * 100}%` }}>
                  {b.foolPts}
                </span>
              )}
              {max > 0 && b.spottedPts > 0 && (
                <span className="seg spotted" style={{ height: `${(b.spottedPts / max) * 100}%` }}>
                  {b.spottedPts}
                </span>
              )}
            </span>
            <span className="score-name">
              <span className="score-who">
                <PlayerName players={players} id={b.id} />
              </span>
              {b.sub && <small className="muted">{b.sub}</small>}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

// ③ 答え合わせ。本当の答え → 見出し → 騙した嘘 → 残り → 得点の柱、の順に少しずつ出す（CSS の遅れ）。
// 答えを先に見せるのは、何が正解だったかを最初に知ってもらうため
function Reveal({ state: s, me, players, send }: Props) {
  const r = roundOf(s);
  const q = questionOf(s);
  const [hiding, setHiding] = useState(false);
  const playing = s.order.includes(me);
  const rows = r.options.map((o, i) => ({ o, i, voters: votersOf(s, r, i) }));
  const lies = rows.filter((x) => !x.o.truth).sort((a, b) => b.voters.length - a.voters.length);
  const fooling = lies.filter((x) => x.voters.length > 0);
  const missed = lies.filter((x) => x.voters.length === 0);
  const truth = rows.find((x) => x.o.truth);
  const spotted = truth?.voters ?? [];
  const fooledCount = fooling.reduce((n, x) => n + x.voters.length, 0);
  // 「計」はこの問題までの合計（reveal 中は log の最後がこの問題）
  const scores = roundScores(s, r, s.round);
  const pressed = s.next.includes(me);
  const last = s.round >= s.rounds;

  const lieText = (o: Option) => (o.hidden ? 'ふせられた嘘' : `「${o.text}」`);
  const hide = (o: Option, i: number) => hiding && !o.hidden && <HideButton onHide={() => send({ type: 'hide', round: s.round, option: i })} />;

  return (
    <>
      <div className="quiz-reveal" aria-live="polite">
        <Question q={q.q} small />
        <div className="quiz-answer bluff-truth">
          <span className="quiz-answer-badge">本当の答え</span>
          <p className="quiz-answer-text">{q.answer}</p>
          <p className="quiz-why">{q.note}</p>
          <p className="bluff-source">出典：{q.source}</p>
        </div>
        <p className={`quiz-headline bluff-headline${fooledCount > 0 ? ' trapped' : ''}`}>{headline(s.order.length, fooledCount, spotted.length)}</p>
        {fooling.length > 0 && (
          <ul className="bluff-lies">
            {fooling.map(({ o, i, voters }) => (
              <li key={i}>
                <p className="bluff-lie-text">
                  {lieText(o)}
                  {hide(o, i)}
                </p>
                <p className="bluff-lie-by">
                  <Author o={o} players={players} />
                </p>
                <p className="bluff-lie-voters">
                  だまされた人：
                  <PlayerNames players={players} ids={voters} />
                </p>
              </li>
            ))}
          </ul>
        )}
        <div className="bluff-after">
          <p>
            <b>見ぬいた人</b>
            {spotted.length > 0 ? <PlayerNames players={players} ids={spotted} /> : 'なし'}
          </p>
          {missed.length > 0 && (
            <div>
              <b>だれもだまされなかった嘘</b>
              <ul>
                {missed.map(({ o, i }) => (
                  <li key={i}>
                    <span>
                      {lieText(o)}
                      <span className="muted">{o.by.length > 0 ? <PlayerNames players={players} ids={o.by} /> : 'ゲームの嘘'}</span>
                    </span>
                    {hide(o, i)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
      {/* 柱の「見ぬいた」で当てた人がわかるので、見ぬいた人の行が出たあとに出す */}
      <div className="score-reveal">
        <ScoreChart
          bars={scores.map((x) => ({ ...x, sub: `計${x.total}点` }))}
          max={scores[0]?.points ?? 0}
          players={players}
          me={me}
          label="この問題の得点"
          plus
        />
      </div>
      {playing && (
        <>
          <button className="btn primary block" disabled={pressed} onClick={() => send({ type: 'next', round: s.round })}>
            {pressed ? 'みんなを待っています' : last ? '結果を見る' : '次の問題へ'}（{s.next.length}/{s.order.length}人）
          </button>
          {lies.some((x) => !x.o.hidden) && <HideToggle on={hiding} onToggle={() => setHiding(!hiding)} />}
        </>
      )}
    </>
  );
}

// 結果。点数より、何回だましたか・見ぬいたかを大きく出す（D-16・D-101）
function Result({ state: s, me, players, send }: Props) {
  const [hiding, setHiding] = useState(false);
  // 同じ人数を騙した嘘が並んでも、画面が長くならないように 3 つまで
  const best = bestLies(s).slice(0, 3);
  const ranked = ranking(s);
  return (
    <div className="stack">
      {best.length > 0 && (
        <section className="quiz-award hardest">
          <p className="quiz-award-title">今日いちばんの嘘</p>
          {best.map((l) => (
            <div key={`${l.round}:${l.option}`} className="bluff-best">
              <p className="quiz-award-main">「{l.text}」</p>
              <p className="quiz-award-note">
                <PlayerNames players={players} ids={l.by} />
                の嘘に、{l.count}人だまされた！
              </p>
              <Question q={questionOf(s, l.round).q} fill={l.text} small />
              <p className="quiz-award-note">本当は「{questionOf(s, l.round).answer}」</p>
              {hiding && <HideButton onHide={() => send({ type: 'hide', round: l.round, option: l.option })} />}
            </div>
          ))}
          {s.order.includes(me) && <HideToggle on={hiding} onToggle={() => setHiding(!hiding)} />}
        </section>
      )}
      <Panel title="最終結果">
        <ScoreChart
          bars={ranked.map((r) => ({
            id: r.id,
            spottedPts: r.spotted * TRUTH_POINTS,
            foolPts: r.fooled * FOOL_POINTS,
            points: r.points,
            rank: r.rank === 1 && r.points > 0 ? '🏆1位' : `${r.rank}位`,
          }))}
          max={ranked[0]?.points ?? 0}
          players={players}
          me={me}
          label="最終結果"
        />
        <p className="hint">
          本当の答えを見ぬいたら{TRUTH_POINTS}点、だました人1人につき{FOOL_POINTS}点。
        </p>
      </Panel>
    </div>
  );
}

const SCENES = {
  write: { View: Write, label: '残り', urgentAt: 10 },
  vote: { View: Vote, label: '残り', urgentAt: 5 },
  reveal: { View: Reveal, label: '次まで', urgentAt: 0 },
} as const;

export default function BluffView(props: Props) {
  const { state: s, me, now } = props;
  const top = useStageTop(`${s.phase}${s.round}`);

  if (s.phase === 'over') {
    return (
      <div className="quiz-stage" ref={top}>
        <Result {...props} />
      </div>
    );
  }

  if (s.phase === 'ready') {
    return (
      <Panel>
        <div className="quiz-ready">
          <p className="quiz-ready-main">
            うそで、
            <br />
            友だちをだまそう。
          </p>
          <p className="lead-sm">変だけど本当の話の空欄に、もっともらしい嘘を書こう</p>
          <Countdown until={s.until} now={now} label="1問目まで" urgentAt={0} />
        </div>
      </Panel>
    );
  }

  const { View, label, urgentAt } = SCENES[s.phase];
  return (
    <div className="stack quiz-stage" ref={top}>
      <Panel title={`第${s.round}問 / ${s.rounds}`} aside={<Countdown until={s.until} now={now} label={s.phase === 'reveal' && s.round >= s.rounds ? '結果まで' : label} urgentAt={urgentAt} />}>
        <View key={`${s.phase}${s.round}`} {...props} />
      </Panel>
      {!s.order.includes(me) && <Spectating />}
    </div>
  );
}
