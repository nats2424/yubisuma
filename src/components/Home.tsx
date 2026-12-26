import { useState, type FormEvent } from 'react';
import { goRoom } from '../App';
import { CATEGORIES, gamesIn } from '../games/registry';
import { CATEGORY_INFO, resolveOptions } from '../games/types';
import { generateRoomCode, getSavedName, NAME_MAX, normalizeRoomCode, ROOM_CODE_LENGTH, saveName } from '../lib/identity';
import { markJoinByCode } from '../lib/analytics';
import { recordingConfig, isRecordingMode } from '../lib/recording';
import { isOnlineMode } from '../lib/transport';
import { MAX_ROOM_PLAYERS } from '../room/logic';
import { TUNING } from '../games/micro/tuning';
import GameIcon from './GameIcon';
import { CpuAvatar } from './cpu';
import { CPU_TIERS } from '../games/cpu/tuning';
import { Brand, DemoBanner } from './Layout';

export default function Home() {
  const [name, setName] = useState(
    // 録画モードでは URL の name を優先する（タブごとに別の名前で撮るため。保存した名前はタブ間で共有される）
    () => recordingConfig()?.name ?? getSavedName(),
  );
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  const validName = () => {
    const n = name.trim();
    if (!n) {
      setError('ニックネームを入力してください');
      return null;
    }
    saveName(n);
    return n;
  };

  const create = () => {
    if (!validName()) return;
    goRoom(generateRoomCode(), true);
  };

  const join = (e: FormEvent) => {
    e.preventDefault();
    if (!validName()) return;
    const c = normalizeRoomCode(code);
    if (c.length !== ROOM_CODE_LENGTH) {
      setError(`${ROOM_CODE_LENGTH}文字のルームコードを入力してください`);
      return;
    }
    // コードを入れて参加した印（room_join.via = 'code'。M-C4）
    markJoinByCode();
    goRoom(c);
  };

  return (
    <div className="page home">
      <header className="topbar">
        <Brand />
      </header>
      {!isOnlineMode && <DemoBanner />}

      <main className="home-main">
        <section className="hero">
          <p className="eyebrow">隙間時間の、ちょっとした遊び場</p>
          <h1>
            URLを送るだけで、
            <br />
            <span className="mark">すぐにみんなで。</span>
          </h1>
          <p className="lead">登録不要・ダウンロード不要。スキマ時間にサクッと1〜5分、週末はじっくり何戦も。スマホでもPCでも。</p>
          {/* 説明を読まなくても「すぐ遊べる」と伝わるよう、要点だけをステッカーで貼る */}
          <ul className="stickers">
            <li className="sticker">登録不要</li>
            <li className="sticker">ダウンロード不要</li>
            <li className="sticker">1〜{MAX_ROOM_PLAYERS}人</li>
          </ul>
        </section>

        <section className="panel entry">
          <label className="field">
            <span className="label">ニックネーム</span>
            <input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              maxLength={NAME_MAX}
              placeholder={`${NAME_MAX}文字まで`}
              autoComplete="nickname"
            />
          </label>
          <button className="btn primary block" onClick={create}>
            部屋を作る
          </button>
          <div className="divider">
            <span>コードで参加</span>
          </div>
          <form className="join-row" onSubmit={join}>
            <input
              className="code-input"
              value={code}
              onChange={(e) => {
                setCode(normalizeRoomCode(e.target.value));
                setError('');
              }}
              placeholder="ABCD"
              inputMode="text"
              autoCapitalize="characters"
              autoComplete="off"
              aria-label="ルームコード"
            />
            <button className="btn" type="submit">
              参加
            </button>
          </form>
          {error && <p className="error">{error}</p>}
          {/* ひとりで遊ぶ入口（J-19・J-37）。記録に挑む「ひとり用」と、みんなで遊ぶ雰囲気を試す「おためし部屋」を並べる。
              「部屋を作る」より目立たせない */}
          <div className="divider">
            <span>ひとりで</span>
          </div>
          <div className="solo-group">
            <a className="practice-card" href="#/practice">
              <span>
                ひとりでミニゲームに挑戦
                <small>ライフ{TUNING.lives.default}つで、どこまで行ける？</small>
              </span>
              <span className="practice-arrow" aria-hidden>
                →
              </span>
            </a>
            <a className="practice-card trial-card" href="#/trial">
              <span className="bots" aria-hidden>
                {CPU_TIERS.map((t) => (
                  <CpuAvatar key={t} tier={t} className="" />
                ))}
              </span>
              <span>
                CPU と遊んでみる
                <small>友達がいなくても OK・登録不要</small>
              </span>
              <span className="practice-arrow" aria-hidden>
                →
              </span>
            </a>
          </div>
        </section>

        {CATEGORIES.map((cat) => (
          <section key={cat} className="game-catalog">
            <h2>
              {CATEGORY_INFO[cat].label}
              <span className="catalog-sub">{CATEGORY_INFO[cat].description}</span>
            </h2>
            <ul className="catalog-grid">
              {gamesIn(cat).map((g) => (
                <li key={g.id} className="catalog-item">
                  <GameIcon id={g.id} emoji={g.emoji} size={52} />
                  <div>
                    <h3>{g.name}</h3>
                    <p>{g.tagline}</p>
                    <p className="meta">
                      {g.minPlayers === g.maxPlayers ? g.minPlayers : `${g.minPlayers}〜${g.maxPlayers}`}人 · {g.minutes}
                    </p>
                    {g.pace && <p className="meta pace">{g.pace(resolveOptions(g, undefined))}</p>}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </main>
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
    </div>
  );
}
