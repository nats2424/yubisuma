// 声を VOICEVOX のエンジンから書き出す。文・読み・話速は config.json の voice / voiceSettings。
// 使い方: VOICEVOX のアプリ（またはエンジン）を起動して  node make-voice.mjs [ファイル名の一部]
//   名前の一部（例: 7-invite）を渡すと、その文だけ作る（確認済みのほかの声を変えないため）
//   エンジンだけなら: docker run --rm -p 127.0.0.1:50021:50021 voicevox/voicevox_engine:cpu-latest
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const cfg = JSON.parse(fs.readFileSync(path.join(here, 'config.json'), 'utf8'));
const ENGINE = process.env.ENGINE ?? 'http://127.0.0.1:50021';
const { speaker, speed, pauseScale } = cfg.voiceSettings;
const post = async (p, body) => {
  const r = await fetch(ENGINE + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
  if (!r.ok) throw new Error(`${p}: ${r.status} ${await r.text()}`);
  return r;
};
for (const v of cfg.voice.filter((x) => x.file.includes(process.argv[2] ?? ''))) {
  const enc = encodeURIComponent;
  const q = await (await post(`/audio_query?speaker=${speaker}&text=${enc(v.caption)}`)).json();
  // 区切りとアクセントを kana で決める（自動の読みだと「あげる／側に」が切れて聞こえるため）
  q.accent_phrases = await (await post(`/accent_phrases?speaker=${speaker}&is_kana=true&text=${enc(v.kana)}`)).json();
  Object.assign(q, { speedScale: speed, pauseLengthScale: pauseScale, prePhonemeLength: 0.05, postPhonemeLength: 0.1 });
  const wav = Buffer.from(await (await post(`/synthesis?speaker=${speaker}`, JSON.stringify(q))).arrayBuffer());
  fs.writeFileSync(path.join(here, v.file), wav);
  // 語の始まりの秒も出す（字幕や結果の瞬間を、声に合わせるときに使う）
  let t = q.prePhonemeLength;
  const marks = q.accent_phrases.map((a) => {
    const s = `${a.moras.map((m) => m.text).join('')}@${(t / speed).toFixed(2)}`;
    t += a.moras.reduce((x, m) => x + (m.consonant_length ?? 0) + m.vowel_length, 0) + (a.pause_mora?.vowel_length ?? 0) * pauseScale;
    return s;
  });
  const sec = (wav.length - 44) / (q.outputSamplingRate * 2);
  console.log(`${v.file} ${sec.toFixed(2)}秒 → ${(v.at + sec).toFixed(2)}（枠は ${v.until} まで）${v.at + sec > v.until ? ' ★はみ出し' : ''}  ${marks.join(' ')}`);
}
