import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PlayerName } from '../../components/cpu';
import { Countdown, Panel, Spectating } from '../../components/ui';
import type { GamePlayer, GameViewProps } from '../types';
import Figure from './Figure';
import { ANSWER_MS, answersOf, highlights, ranking, roundSummary, type QuizAction, type QuizState } from './logic';
import type { Choice } from './questions';

const CHOICES: readonly Choice[] = [0, 1, 2];
// 問題が出てからこれより遅れて画面が開いたら、通信の遅れではなく再読み込み・再接続とみなす
const LATE_MS = 2_000;
// 押した答えがこの時間たってもホストの状態に載らなければ、届かなかったとみなして押し直せるようにする
const RESEND_MS = 4_000;

const oneLine = (q: string) => q.replace(/\n/g, '');

// 「A・B」の形で名前を並べる。PlayerName を使うのは、おためし部屋で CPU の札を付けるため（本物の部屋では文字だけになる）
function Names({ players, ids }: { players: GamePlayer[]; ids: readonly string[] }) {
  return (
    <span className="quiz-names">
      {ids.map((id, i) => (
        <Fragment key={id}>
          {i > 0 && <span className="quiz-names-sep">・</span>}
          <PlayerName players={players} id={id} bare />
        </Fragment>
      ))}
    </span>
  );
}

// 答え合わせの見出し。まちがえた人を名指しで責めず、「みんなでひっかかった」ことを大きく言う
const headline = (total: number, trapped: number, correct: number): string => {
  if (trapped === total) return '全員ひっかかった！';
  if (trapped > 0) return `${total}人中${trapped}人が\nひっかかった！`;
  if (correct === total) return '全員、見やぶった！';
  if (correct > 0) return `${total}人中${correct}人が\n見やぶった！`;
  return 'だれも正解\nできなかった！';
};

// 答え合わせ。「N 人がひっかかった」→ 少し間を置いて正解と理由、の順に出す（CSS の遅れ）。
// 先に人数だけを見せるのは、「え、自分のこと？」と思ってから答えを見るほうが「あー！」になるため
function Reveal({ s, me, players }: { s: QuizState; me: string; players: GamePlayer[] }) {
  const q = s.questions[s.round - 1];
  const { correct, trapped, missed } = roundSummary(s, s.round);
  const answers = answersOf(s);
  const mine = answers[me]?.choice;
  return (
    <div className="quiz-reveal" key={s.round} aria-live="polite">
      <p className={`quiz-headline${trapped.length > 0 ? ' trapped' : ''}`}>{headline(s.order.length, trapped.length, correct.length)}</p>
      <div className="quiz-answer">
        <span className="quiz-answer-badge">正解</span>
        <p className="quiz-answer-text">{q.options[q.answer]}</p>
        <p className="quiz-why">{q.why}</p>
      </div>
      <p className="quiz-hook">
        <b>なぜひっかかる？</b>
        {q.hook}
      </p>
      <ul className="quiz-picks">
        {CHOICES.map((c) => {
          const ids = s.order.filter((id) => answers[id]?.choice === c);
          return (
            <li key={c} className={[c === q.answer ? 'ok' : '', mine === c ? 'mine' : ''].filter(Boolean).join(' ')}>
              <span className="quiz-pick-label">
                {q.options[c]}
                {c === q.answer && <span className="tag good">正解</span>}
                {c === q.trap && <span className="tag bad">ひっかけ</span>}
              </span>
              <span className="quiz-pick-names">{ids.length > 0 ? <Names players={players} ids={ids} /> : '—'}</span>
            </li>
          );
        })}
      </ul>
      {missed.length > 0 && (
        <p className="hint">
          時間切れ：
          <Names players={players} ids={missed} />
        </p>
      )}
    </div>
  );
}

// 結果。勝ち負けのすぐ下に、ひっかかったことを笑える見どころを並べる
function Result({ s, me, players }: { s: QuizState; me: string; players: GamePlayer[] }) {
  const { hardest, honest, lone } = highlights(s);
  const hard = hardest && s.questions[hardest.round - 1];
  return (
    <div className="stack">
      <Panel title="最終結果">
        <ol className="ranking">
          {ranking(s).map((r) => {
            const first = r.rank === 1 && r.correct > 0;
            return (
              <li key={r.id} className={[first ? 'first' : '', r.id === me ? 'me' : ''].filter(Boolean).join(' ')}>
                <span className="quiz-rank-name">
                  {first && '🏆 '}
                  <PlayerName players={players} id={r.id} />
                </span>
                <span className="mono quiz-rank-score">
                  正解 {r.correct}問<span className="muted">ひっかかり {r.trapped}回</span>
                </span>
              </li>
            );
          })}
        </ol>
        <p className="hint">全{s.rounds}問。正解が同じ数なら、速く答えた人が上です。</p>
      </Panel>

      {hard && (
        <section className="quiz-award hardest">
          <p className="quiz-award-title">今日いちばんの意地悪</p>
          <p className="quiz-award-main">
            {hardest.trapped === s.order.length ? '全員ひっかかった！' : `${s.order.length}人中${hardest.trapped}人がひっかかった！`}
          </p>
          <p className="quiz-award-q">「{oneLine(hard.q)}」</p>
          <p className="quiz-award-note">
            つい「{hard.options[hard.trap]}」と答えたくなる。正解は「{hard.options[hard.answer]}」。
          </p>
        </section>
      )}
      {honest && (
        <section className="quiz-award honest">
          <p className="quiz-award-title">素直で賞</p>
          <p className="quiz-award-main">
            <Names players={players} ids={honest.ids} />
          </p>
          <p className="quiz-award-note">{honest.count}回ひっかかりました。問題を作った人が、いちばん喜ぶ人です。</p>
        </section>
      )}
      {lone && (
        <section className="quiz-award lone">
          <p className="quiz-award-title">ひとりだけ見やぶったで賞</p>
          <p className="quiz-award-main">
            <Names players={players} ids={lone.ids} />
          </p>
          <p className="quiz-award-note">ほかの全員がまちがえた問題を、{lone.count}問見やぶりました。</p>
        </section>
      )}
      {!hard && <p className="notice">だれも、ひっかけの答えを選びませんでした。手ごわい！</p>}
    </div>
  );
}

export default function QuizView({ state: s, me, players, send, now }: GameViewProps<QuizState, QuizAction>) {
  const shownAt = useRef(0);
  // 押した瞬間に選んだ印を出す（ホストに届くのを待たない）。答えは 1 回だけなので、二度目のタップも止める
  const [picked, setPicked] = useState<{ round: number; choice: Choice } | null>(null);

  // 切断中に押した答えは届かないことがある。二重に届いてもホストは最初の 1 つしか数えないので、押し直させて困らない
  useEffect(() => {
    if (!picked) return;
    const id = setTimeout(() => setPicked(null), RESEND_MS);
    return () => clearTimeout(id);
  }, [picked]);

  // 問題が画面に出た瞬間を自分の端末の時計で記録する（通信の遅れで不利にならないように）。
  // 途中で開き直した場合だけは、読み直した分が短く数えられないよう、出題からの経過を足す
  useLayoutEffect(() => {
    if (s.phase !== 'answer') return;
    const late = now() - (s.until - ANSWER_MS);
    shownAt.current = performance.now() - (late > LATE_MS ? late : 0);
    // 問題が替わったときだけ測り直す（until と now は同じ問題の間は変わらない）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.phase, s.round]);

  // 問題や答え合わせが替わったとき、パネルが画面からはみ出していたら上端をそろえる。
  // 前の「次の問題へ」を押すために下へ動かした位置のままだと、15 秒しかない問題文の頭が隠れるため
  const top = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = top.current;
    if (!el) return;
    const { top: y, bottom } = el.getBoundingClientRect();
    if (y < parseFloat(getComputedStyle(el).scrollMarginTop) || bottom > window.innerHeight) el.scrollIntoView();
  }, [s.phase, s.round]);

  if (s.phase === 'over') {
    return (
      <div className="quiz-stage" ref={top}>
        <Result s={s} me={me} players={players} />
      </div>
    );
  }

  const playing = s.order.includes(me);

  if (s.phase === 'ready') {
    return (
      <Panel>
        <div className="quiz-ready">
          <p className="quiz-ready-main">思いこみに、ご用心。</p>
          <p className="lead-sm">
            全{s.rounds}問・1問{ANSWER_MS / 1000}秒。答えは1回だけ
          </p>
          <Countdown until={s.until} now={now} label="1問目まで" urgentAt={0} />
        </div>
      </Panel>
    );
  }

  const q = s.questions[s.round - 1];
  const answers = answersOf(s);
  const mine = answers[me]?.choice ?? (picked?.round === s.round ? picked.choice : undefined);
  const answering = s.phase === 'answer';
  const pressedNext = s.next.includes(me);

  const answer = (choice: Choice) => {
    if (!playing || !answering || mine !== undefined) return;
    setPicked({ round: s.round, choice });
    send({ type: 'answer', round: s.round, choice, ms: performance.now() - shownAt.current });
  };

  return (
    <div className="stack quiz-stage" ref={top}>
      <Panel
        className={answering ? undefined : 'quiz-revealed'}
        title={`第${s.round}問 / ${s.rounds}`}
        aside={<Countdown until={s.until} now={now} label={answering ? '残り' : s.round >= s.rounds ? '結果まで' : '次まで'} urgentAt={answering ? 5 : 0} />}
      >
        <p className="quiz-q">{q.q}</p>
        {q.figure && <Figure name={q.figure} />}
        {answering ? (
          <>
            <div className="quiz-options">
              {CHOICES.map((c) => (
                <button
                  key={c}
                  className={`quiz-option${mine === c ? ' selected' : ''}`}
                  disabled={!playing || mine !== undefined}
                  aria-pressed={mine === c}
                  onClick={() => answer(c)}
                >
                  {q.options[c]}
                </button>
              ))}
            </div>
            <p className="notice">
              {mine === undefined ? '答えは1回だけ' : 'みんなを待っています'}（{Object.keys(answers).length}/{s.order.length}人）
            </p>
          </>
        ) : (
          <>
            <Reveal s={s} me={me} players={players} />
            {playing && (
              <button className="btn primary block" disabled={pressedNext} onClick={() => send({ type: 'next', round: s.round })}>
                {pressedNext ? 'みんなを待っています' : s.round >= s.rounds ? '結果を見る' : '次の問題へ'}（{s.next.length}/{s.order.length}人）
              </button>
            )}
          </>
        )}
      </Panel>
      {!playing && <Spectating />}
    </div>
  );
}
