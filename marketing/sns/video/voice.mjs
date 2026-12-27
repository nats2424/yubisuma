// ナレーション：設定 json の voice.lines を VOICEVOX に読ませて wav を作る。テロップの文言・秒を変えたら回し直す。
// 使い方: node voice.mjs <設定.json> [id …]
//
// VOICEVOX は GitHub Actions でも動く（2026-12-26 に確認。公式イメージ・約 2GB・鍵なし）。先に起動しておく：
//   docker run -d --rm --name voicevox -p 127.0.0.1:50021:50021 voicevox/voicevox_engine:cpu-0.26.2
// PC では VOICEVOX のアプリを起動しておくだけでよい。
//
// text は人が読む文、kana は実際の読み（VOICEVOX の AquesTalk 風の記法。' がアクセント、/ が区切り、、がポーズ、_ が無声化）。
// 「0.00秒」「44回目」の読みとアクセントは自動だと崩れるので、kana で固定する。
import fs from 'node:fs';
import path from 'node:path';
import { requireCore } from './core.mjs';
import { STANDARD_OUTRO } from './outro.mjs';

const HOST = process.env.VOICEVOX ?? 'http://127.0.0.1:50021';
const [cfgPath, ...only] = process.argv.slice(2);
if (!cfgPath) { console.error('使い方: node voice.mjs <設定.json> [id …]'); process.exit(2); }
// 芯が決まる前に台本を読ませない。全動画で共通の締めだけは、動画ごとの芯がないので確かめない
if (path.resolve(cfgPath) !== STANDARD_OUTRO) requireCore(cfgPath);
const { voice } = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
const dir = path.resolve(path.dirname(cfgPath), voice.dir ?? 'voice');
fs.mkdirSync(dir, { recursive: true });

async function post(url, body) {
  const r = await fetch(HOST + url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  if (!r.ok) throw new Error(`VOICEVOX ${r.status}: ${await r.text()}`);
  return r;
}
// 番号は版で変わりうるので、名前が合っているかを必ず確かめる（別のキャラクターの声で作ってしまわないように）
const style = (await (await fetch(`${HOST}/speakers`)).json()).flatMap((s) => s.styles.map((x) => ({ id: x.id, name: `${s.name}（${x.name}）` }))).find((x) => x.id === voice.speaker);
if (style?.name !== voice.speakerName) throw new Error(`話者 ${voice.speaker} は「${style?.name}」。設定は「${voice.speakerName}」`);

for (const l of voice.lines) {
  if (only.length && !only.includes(l.id)) continue;
  const q = await (await post(`/audio_query?speaker=${voice.speaker}&text=${encodeURIComponent(l.text)}`)).json();
  if (l.kana) q.accent_phrases = await (await post(`/accent_phrases?speaker=${voice.speaker}&is_kana=true&text=${encodeURIComponent(l.kana)}`)).json();
  Object.assign(q, { speedScale: l.speed ?? voice.speed ?? 1, pauseLengthScale: voice.pause ?? 1, prePhonemeLength: 0.02, postPhonemeLength: 0.06, outputSamplingRate: 24000, outputStereo: false });
  const wav = Buffer.from(await (await post(`/synthesis?speaker=${voice.speaker}`, q)).arrayBuffer());
  fs.writeFileSync(path.join(dir, `${l.id}.wav`), wav);
  const sec = (wav.length - 44) / 48000;
  console.log(`${l.id}  ${l.at.toFixed(2)}〜${(l.at + sec).toFixed(2)} 秒（${sec.toFixed(2)}）  ${l.text}`);
}
