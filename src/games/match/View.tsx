import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { PlayerName } from '../../components/cpu';
import { ConfirmButton, Countdown, Panel, Spectating } from '../../components/ui';
import type { GamePlayer, GameViewProps } from '../types';
import Boss, { type BossMood } from './Boss';
import {
  ANSWER_MAX,
  bestHit,
  bestPartners,
  cleanAnswer,
  finishers,
  GATHER_MS,
  HIT_MS,
  isWin,
  MERGE_MS,
  ROUNDS,
  type Group,
  type MatchAction,
  type MatchState,
  type RoundLog,
} from './logic';

// 押した操作がこの時間たってもホストの状態に載らなければ、届かなかったとみなして押し直せるようにする
const RESEND_MS = 4_000;
// 書きかけの文を自動で送る時刻（締め切りの何ミリ秒前か）。2 回目は、1 回目の後に書き足した分のため
const AUTO_SEND_MS = [1_000, 400];
// 攻撃の局面に入ってから、そろった組がボスに当たるまで（CSS の match-fly と合わせる）
const IMPACT_MS = 700;
// カードを開き始める・いちばん大きい組が開く時刻（gather に入ってから）
const OPEN_FROM_MS = 500;
const OPEN_LAST_MS = 3_300;

const HIDDEN = '（ふせた答え）';
const labelOf = (g: Group) => (g.hidden ? HIDDEN : g.label);
const wroteIn = (answers: Record<string, string>, id: string) => Object.hasOwn(answers, id);
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ルーム共通時計で at になったら true になる（途中から開いた人は最初から true）
function useReached(at: number, now: () => number): boolean {
  const [, redraw] = useState(0);
  const reached = now() >= at;
  useEffect(() => {
    if (reached) return;
    const id = setTimeout(() => redraw((n) => n + 1), Math.max(0, at - now()) + 20);
    return () => clearTimeout(id);
  });
  return reached;
}

// 押した印を少しの間だけ残す。切断中の操作は届かないことがあるので、必ず押せる状態に戻す
function usePressed(): [boolean, () => void] {
  const [pressed, setPressed] = useState(false);
  useEffect(() => {
    if (!pressed) return;
    const id = setTimeout(() => setPressed(false), RESEND_MS);
    return () => clearTimeout(id);
  }, [pressed]);
  return [pressed, () => setPressed(true)];
}

function Names({ players, ids }: { players: GamePlayer[]; ids: readonly string[] }) {
  return (
    <span className="match-names">
      {ids.map((id) => (
        <span key={id}>
          <PlayerName players={players} id={id} bare />
        </span>
      ))}
    </span>
  );
}

function HpBar({ hp, max }: { hp: number; max: number }) {
  return (
    <div className="match-hp">
      <span className="match-hp-label">HP</span>
      <span className="match-hp-track">
        <span className="match-hp-fill" style={{ width: `${Math.max(0, Math.min(1, hp / max)) * 100}%` }} />
      </span>
      <span className="mono match-hp-num">
        {hp}
        <small>/{max}</small>
      </span>
    </div>
  );
}

// ボスと吹き出し。お題は書く間もカードを見る間も同じ場所に置き、局面が替わっても目が迷わないようにする
function BossSays({ mood, hp, children }: { mood: BossMood; hp: number; children: ReactNode }) {
  return (
    <div className="match-says">
      <Boss mood={mood} hp={hp} />
      <div className="match-bubble">{children}</div>
    </div>
  );
}

function Write({ s, me, playing, send, now, onFocus }: Pick<GameViewProps<MatchState, MatchAction>, 'me' | 'send' | 'now'> & { s: MatchState; playing: boolean; onFocus: () => void }) {
  const saved = wroteIn(s.answers, me) ? s.answers[me] : null;
  // 再読み込みで開き直しても、書いた答えから直せるようにする
  const [draft, setDraft] = useState(saved ?? '');
  const [pending, setPending] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (pending === null) return;
    const id = setTimeout(() => setPending(null), RESEND_MS);
    return () => clearTimeout(id);
  }, [pending]);

  // PC ではすぐ打ち始められるようにする。スマホは勝手にキーボードを出さない。チャットを書いている途中なら奪わない
  useEffect(() => {
    if (!playing || !window.matchMedia('(pointer: fine)').matches) return;
    if (document.activeElement instanceof HTMLInputElement) return;
    input.current?.focus({ preventScroll: true });
  }, [playing]);

  // 自分で送った人には自動で送らない。書き直しの途中（変換中のひらがななど）で、送った答えを上書きしないため。
  // saved の有無で見ると、1 回目の自動送信が届いた後に書き足した分を送れなくなるので、自分で送ったかを別に覚える
  const committed = useRef(saved !== null);

  // 締め切りの直前に、書きかけの文を送る。押し忘れただけで答えが消えると悔しいため。
  // 長すぎるときは入る分だけ送る（何も残らないよりよい）
  const latest = useRef({ draft, saved, send });
  latest.current = { draft, saved, send };
  useEffect(() => {
    if (!playing) return;
    const ids = AUTO_SEND_MS.map((before) =>
      setTimeout(
        () => {
          if (committed.current) return;
          const { draft: d, saved: done, send: post } = latest.current;
          const text = cleanAnswer(d) ?? cleanAnswer([...d.trim()].slice(0, ANSWER_MAX).join(''));
          if (text !== null && text !== done) post({ type: 'write', round: s.round, text });
        },
        Math.max(0, s.until - now() - before),
      ),
    );
    return () => ids.forEach(clearTimeout);
    // until と round は同じ問の間は変わらない
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, s.round, s.until]);

  const text = cleanAnswer(draft);
  const over = [...draft.trim()].length - ANSWER_MAX;
  const waitFor = s.order.filter((id) => wroteIn(s.answers, id) || (s.misses[id] ?? 0) < 2);
  const wrote = waitFor.filter((id) => wroteIn(s.answers, id)).length;
  const count = (
    <span className="match-count">
      <b className="mono">
        {wrote}/{waitFor.length}
      </b>
      人が書いた
    </span>
  );
  if (!playing) return <p className="match-status">{count}</p>;

  const submit = () => {
    // 最後に送った答えと同じなら送らない（Enter の押しっぱなしで連投しないため）。
    // 届くのを待っている答えがあれば、それと比べる。すぐ前の答えに戻す操作まで止めないため
    if (text === null || text === (pending ?? saved)) return;
    committed.current = true;
    setPending(text);
    send({ type: 'write', round: s.round, text });
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // 変換を確定する Enter では送らない。Safari は確定の後に keydown が来て isComposing が false になるので、keyCode 229 も見る
    if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.keyCode === 229) return;
    e.preventDefault();
    submit();
  };
  const written = pending !== null && pending !== saved ? null : saved;

  return (
    <>
      <div className="match-form">
        {/* maxLength は付けない。変換前のひらがなの途中で切られてしまうため、長さは送るときに見る */}
        <input
          ref={input}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          onFocus={onFocus}
          placeholder={`${ANSWER_MAX}文字まで`}
          aria-label="答え"
          aria-invalid={over > 0}
          autoComplete="off"
          enterKeyHint="send"
        />
        <button className="btn primary" disabled={text === null} onClick={submit}>
          {saved === null ? '送る' : '書き直す'}
        </button>
      </div>
      <p className="match-status" aria-live="polite">
        {over > 0 ? (
          <span className="error">あと{over}文字、短くしてください</span>
        ) : written !== null ? (
          <span className="match-written">
            書けた：<b>{written}</b>
            <small>（締め切りまで書き直せる）</small>
          </span>
        ) : (
          <span>{pending !== null ? '送っています…' : 'みんなが書きそうな答えを。相談はなし！'}</span>
        )}
        {count}
      </p>
    </>
  );
}

// 開いたカードの中身：代表の答え・人数・名前と、別の書き方をした人の元の言葉
function CardFace({ g, answers, players }: { g: Group; answers: Record<string, string>; players: GamePlayer[] }) {
  const alone = g.ids.length === 1;
  return (
    <>
      <span className="match-card-top">
        <span className="match-card-label">{labelOf(g)}</span>
        <span className="match-card-count">{alone ? 'ひとりだけ！' : `${g.ids.length}人`}</span>
      </span>
      <span className="match-names">
        {g.ids.map((id) => {
          const raw = g.hidden ? '' : (answers[id] ?? '');
          return (
            <span key={id}>
              <PlayerName players={players} id={id} bare />
              {raw !== '' && raw !== g.label && <span className="match-raw">「{raw}」</span>}
            </span>
          );
        })}
      </span>
    </>
  );
}

function Gather({ s, playing, players, send, now }: Pick<GameViewProps<MatchState, MatchAction>, 'players' | 'send' | 'now'> & { s: MatchState; playing: boolean }) {
  const start = s.until - MERGE_MS - GATHER_MS;
  const open = useReached(s.until - MERGE_MS, now);
  // 開き直した人の演出が最初から始まらないよう、過ぎた分だけ早送りする
  const [elapsed] = useState(() => Math.max(0, now() - start));
  const [picked, setPicked] = useState<string | null>(null);
  const [attacked, press] = usePressed();

  const n = s.groups.length;
  const target = picked === null ? undefined : s.groups.find((g) => !g.hidden && g.ids.includes(picked));
  const silent = s.order.filter((id) => !wroteIn(s.answers, id));

  const tap = (g: Group) => {
    if (!target) return setPicked(g.ids[0]);
    setPicked(null);
    if (target !== g) send({ type: 'merge', round: s.round, a: target.ids[0], b: g.ids[0] });
  };

  // 開くのは小さい組から。ただし並びは大きい組を上にする。10 人分のカードが 1 画面に入らないスマホでも、
  // 最後の「ドン」とこうげきボタンが同時に見えるようにするため
  const cards = s.groups.map((g, i) => ({ g, big: i === n - 1 && g.ids.length > 1, at: n > 1 ? OPEN_FROM_MS + ((OPEN_LAST_MS - OPEN_FROM_MS) * i) / (n - 1) : OPEN_LAST_MS })).reverse();

  return (
    <>
      <p className="match-guide" aria-live="polite">
        {!open
          ? 'そろうかな…？'
          : n === 0
            ? 'だれも書かなかった…'
            : n === 1 && s.groups[0].ids.length > 1
              ? silent.length === 0
                ? '全員そろった！'
                : '書いた人は全員そろった！'
              : !playing || n === 1
                ? 'こうげきを待っています'
                : target
                  ? `「${labelOf(target)}」と同じ意味のカードは？`
                  : '同じ意味なら、2枚押すとまとまる'}
      </p>
      <ul className={`match-cards${open ? '' : ' opening'}`}>
        {cards.map(({ g, big, at }) => {
          const on = target === g;
          const face = <CardFace g={g} answers={s.answers} players={players} />;
          const can = playing && open;
          // ふせた組は言葉が残っていないので、同じ意味かを確かめられない（ホストも受け付けない）
          const mergeable = can && !g.hidden;
          return (
            <li
              key={g.ids.join()}
              className={['match-card', big ? 'big' : '', g.ids.length > 1 ? 'pair' : '', on ? 'on' : ''].filter(Boolean).join(' ')}
              style={{ '--at': `${at - elapsed}ms` } as CSSProperties}
            >
              {mergeable ? (
                <button className="match-card-main" aria-pressed={on} onClick={() => tap(g)}>
                  {face}
                  {on && <span className="match-card-on">選択中</span>}
                </button>
              ) : (
                <div className="match-card-main" aria-hidden={!open}>
                  {face}
                </div>
              )}
              {can && (g.parts.length > 1 || !g.hidden) && (
                <div className="match-card-tools">
                  {g.parts.length > 1 && (
                    <button className="match-tool" onClick={() => send({ type: 'split', round: s.round, id: g.ids[0] })}>
                      もどす
                    </button>
                  )}
                  {!g.hidden && (
                    <ConfirmButton
                      className="match-tool"
                      label="ふせる"
                      confirmLabel="本当に？"
                      onConfirm={() => send({ type: 'hide', round: s.round, id: g.ids[0] })}
                    />
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {open && silent.length > 0 && (
        <p className="hint match-silent">
          書けなかった人：
          <Names players={players} ids={silent} />
        </p>
      )}
      {playing && (
        <div className="match-attack">
          <button
            className="btn primary block"
            disabled={!open || attacked}
            onClick={() => {
              press();
              send({ type: 'attack', round: s.round });
            }}
          >
            こうげき！
          </button>
        </div>
      )}
    </>
  );
}

const cry = (log: RoundLog): string => {
  if (log.hp <= 0) return 'む、無念…！';
  if (log.damage === 0) return log.groups.length > 0 ? 'バラバラじゃないか！' : 'だんまりか？';
  if (log.damage >= 100) return 'ぜ、全員だと…！？';
  if (log.damage >= 34) return 'ぐはっ…！';
  return 'ちょっと効いた…';
};

const moodOf = (log: RoundLog): BossMood => (log.hp <= 0 ? 'down' : log.damage === 0 ? 'laugh' : log.damage >= 34 ? 'ouch' : 'hurt');

function Hit({ log, landed, maxHp, before }: { log: RoundLog; landed: boolean; maxHp: number; before: number }) {
  const groups = [...log.groups].reverse();
  const matched = groups.filter((g) => g.ids.length > 1);
  const single = groups.filter((g) => g.ids.length === 1);
  const mood = landed ? moodOf(log) : 'watch';
  // 大きいダメージほど、数字も揺れも大きくする
  const power = Math.min(1, log.damage / 100);
  return (
    <div className={`match-hit${landed ? ` landed ${mood}` : ''}`} style={{ '--power': power } as CSSProperties}>
      <div className="match-arena" aria-live="polite">
        <Boss mood={mood} hp={(landed ? log.hp : before) / maxHp} />
        {landed && (
          <>
            <p className="match-cry">{cry(log)}</p>
            <p className="match-damage">
              {log.damage}
              <small>ダメージ</small>
            </p>
          </>
        )}
      </div>
      {matched.length > 0 && (
        <ul className="match-shots">
          {matched.map((g, i) => (
            <li key={g.ids.join()} style={{ '--i': i } as CSSProperties}>
              {labelOf(g)}
              <b>×{g.ids.length}</b>
            </li>
          ))}
        </ul>
      )}
      {single.length > 0 && <p className="match-singles">{single.map(labelOf).join('／')}</p>}
    </div>
  );
}

// 結果。スクリーンショット 1 枚で「何の言葉で倒したか」が伝わるよう、上のポスターに全部まとめる
function Result({ s, players }: { s: MatchState; players: GamePlayer[] }) {
  const win = isWin(s);
  const words = finishers(s);
  const last = s.log[s.log.length - 1];
  const best = bestHit(s);
  const bestLog = best && s.log[best.round - 1];
  const bestWords = bestLog ? bestLog.groups.filter((g) => g.ids.length > 1 && !g.hidden).map((g) => g.label) : [];
  const partners = bestPartners(s);
  return (
    <div className="stack">
      <section className={`match-poster ${win ? 'win' : 'fled'}`}>
        <Boss mood={win ? 'down' : 'flee'} hp={s.hp / s.maxHp} />
        {win ? (
          <>
            <h2 className="match-poster-main">
              {words.length > 0 ? (
                <>
                  {words.map((w) => (
                    // 12 文字の答えでも 1 行に収まるよう、長いほど小さくする（かっこの 2 文字分を足す）
                    <span key={w} className="match-word" style={{ '--len': [...w].length + 2 } as CSSProperties}>
                      『{w}』
                    </span>
                  ))}
                  <span>で</span>
                </>
              ) : (
                <span>みんなの力で</span>
              )}
              <span className="match-poster-line">ボスを倒した！</span>
            </h2>
            {last && (
              <p className="match-poster-sub">
                {s.log.length}問目『{last.topic.q}』で{last.damage}ダメージ
              </p>
            )}
          </>
        ) : (
          <>
            <h2 className="match-poster-main">
              <span className="match-poster-line">逃げられた！</span>
              <span className="match-left">
                残りHP <b>{s.hp}</b>
              </span>
            </h2>
            {best && best.damage > 0 && bestLog ? (
              <p className="match-poster-sub">
                いちばんの一撃：{bestWords.length > 0 && <b>{bestWords.map((w) => `『${w}』`).join('')}で</b>}
                {best.damage}ダメージ
              </p>
            ) : (
              <p className="match-poster-sub">一度もそろわなかった。逆にすごい！</p>
            )}
          </>
        )}
        {partners && partners.count > 0 && (
          <p className="match-partner">
            <span>いちばん息が合った人</span>
            <b>
              <Names players={players} ids={partners.ids} />
            </b>
            <small>のべ{partners.count}人とそろった</small>
          </p>
        )}
      </section>
      <Panel title="みんなの答え">
        <ol className="match-log">
          {s.log.map((r, i) => (
            <li key={i}>
              <p className="match-log-q">
                <span className="mono">{i + 1}</span>
                {r.topic.q}
              </p>
              <p className="match-log-a">
                {[...r.groups].reverse().map((g) => (
                  <span key={g.ids.join()} className={g.ids.length > 1 ? 'pair' : undefined}>
                    {labelOf(g)}
                    {g.ids.length > 1 && <b>×{g.ids.length}</b>}
                  </span>
                ))}
                {r.groups.length === 0 && <span>だれも書かなかった</span>}
              </p>
              <span className="mono match-log-d">
                {r.damage}
                <small>ダメージ</small>
              </span>
            </li>
          ))}
        </ol>
      </Panel>
    </div>
  );
}

export default function MatchView({ state: s, me, players, send, now }: GameViewProps<MatchState, MatchAction>) {
  const hitStart = s.until - HIT_MS;
  const reached = useReached(s.phase === 'hit' ? hitStart + IMPACT_MS : 0, now);
  const landed = reached || calm();

  // 局面が替わったとき、前にスクロールした位置のままだとボスやお題が隠れるので、上端をそろえる
  const top = useRef<HTMLDivElement>(null);
  const align = () => {
    const el = top.current;
    if (!el) return;
    const { top: y, bottom } = el.getBoundingClientRect();
    if (y < parseFloat(getComputedStyle(el).scrollMarginTop) || bottom > window.innerHeight) el.scrollIntoView();
  };
  useLayoutEffect(align, [s.phase, s.round]);

  if (s.phase === 'over') {
    return (
      <div className="match-stage" ref={top}>
        <Result s={s} players={players} />
      </div>
    );
  }

  const playing = s.order.includes(me);
  const log = s.phase === 'hit' ? s.log[s.log.length - 1] : undefined;
  // hit に入った時点で hp は減った後の値なので、当たるまでは前の問の値を見せる
  const before = log ? (s.log.length > 1 ? s.log[s.log.length - 2].hp : s.maxHp) : s.hp;
  const hp = landed ? s.hp : before;
  const topic = s.topics[s.round - 1];

  return (
    <div className={`stack match-stage${s.phase === 'write' ? ' writing' : ''}`} ref={top}>
      <Panel
        className="match-panel"
        title={`第${s.round}問 / ${ROUNDS}`}
        aside={
          <Countdown
            until={s.until}
            now={now}
            label={s.phase === 'write' ? '残り' : s.phase === 'gather' ? 'こうげきまで' : s.hp <= 0 || s.round >= ROUNDS ? '結果まで' : '次まで'}
            urgentAt={s.phase === 'write' ? 5 : s.phase === 'gather' ? 3 : 0}
          />
        }
      >
        <HpBar hp={hp} max={s.maxHp} />
        {log ? (
          <Hit key={s.round} log={log} landed={landed} maxHp={s.maxHp} before={before} />
        ) : (
          <>
            <BossSays mood={s.phase === 'write' && !wroteIn(s.answers, me) ? 'ask' : 'watch'} hp={s.hp / s.maxHp}>
              <p className="match-q">{topic?.q}</p>
            </BossSays>
            {s.phase === 'write' ? (
              // キーボードが出ると見える高さが半分になるので、入力欄に触れたら上端をそろえてお題ごと見せる
              <Write key={s.round} s={s} me={me} playing={playing} send={send} now={now} onFocus={() => top.current?.scrollIntoView()} />
            ) : (
              <Gather key={s.round} s={s} playing={playing} players={players} send={send} now={now} />
            )}
          </>
        )}
      </Panel>
      {!playing && <Spectating />}
    </div>
  );
}
