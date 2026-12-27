// 全動画の締め：最後に「チャンネル名を押す → リンクを押す → 部屋を作る → QR を友達に見せる」を見せ、「チャンネル名を押して、リンクからどうぞ。登録なし、30秒で遊べます」と言う（PO、2026-12-27・28）。
// edit.mjs が、設定に何も書かなくても本編の最後に足す。「入れること」と書くだけだと、急ぐときに抜けるため。
//   設定の "outro" を省く            … 標準の締め（materials/outro/outro.json）
//   "outro": "../名前/outro.json"    … 別の締め（同じ形の json。場所は設定 json からの相対）。言葉を変えるとき
//   "outro": { "skip": "理由" }      … 入れない。理由が要る
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const STANDARD_OUTRO = path.join(here, 'materials/outro/outro.json');
/** 締めだけの見本（投稿しない）の設定。動画ごとの芯はないので、edit.mjs は芯を確かめない */
export const OUTRO_SAMPLE = path.join(here, 'materials/outro/sample.json');

/** 締めの json の場所。入れないときは null。書き方が違えば理由を書いて投げる */
export function outroPath(cfg, cfgDir) {
  const o = cfg.outro;
  if (o === undefined) return STANDARD_OUTRO;
  if (typeof o === 'string' && o) return path.resolve(cfgDir, o);
  if (typeof o?.skip === 'string' && o.skip.trim()) return null;
  throw new Error('outro は省く（標準の締め）か、締めの json の場所か、{ "skip": "理由" }。README「締め」を見る');
}

/** 締めを、本編が at 秒で終わる動画に続けて置ける形にして返す（秒は動画の頭から、パスは絶対）。入れないときは null */
export function loadOutro(cfg, cfgDir, at) {
  const file = outroPath(cfg, cfgDir);
  if (!file) return null;
  const o = JSON.parse(fs.readFileSync(file, 'utf8')), dir = path.dirname(file);
  const shift = (x) => ({ ...x, at: Number((x.at + at).toFixed(3)) });
  // 声のない動画に締めだけ声を付けると浮くので、そのときはテロップだけにする
  const talks = (cfg.voice?.lines ?? []).length > 0;
  return {
    clip: { src: path.join(dir, o.src), start: 0, dur: o.dur },
    captions: o.captions.map(shift),
    lines: talks ? o.voice.lines.map((l) => ({ ...shift(l), file: path.join(dir, o.voice.dir ?? 'voice', `${l.id}.wav`), gain: o.voice.gain ?? 1 })) : [],
    sfx: (o.sfx ?? []).map(shift),
    speakerName: o.voice.speakerName,
    // 締めのすぐ後に出るエンドカード。案内の言葉（チャンネル名を押す）を締めとそろえるため、締めごとに持つ
    endcard: o.endcard ? path.resolve(dir, o.endcard) : undefined,
  };
}
