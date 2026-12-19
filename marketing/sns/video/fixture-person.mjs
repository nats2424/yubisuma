// 試作用の「人物映像」を作る（本物の AI 生成映像の代わり）。仕上げ（compose-phone.mjs）の見た目と時刻合わせを確かめるために使う。
// 傾いたスマホ（画面は緑一色）を持つ人の代わりの絵が、reactAt 秒に「びっくり→にっこり」に変わる。
// 使い方: node fixture-person.mjs <出力 mp4> [reactAt=8.0] [dur=15]   → 隣に <出力>.quad.json（画面の四隅）も出す
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { homography, apply } from './phone-geom.mjs';
const [out, ra = '8.0', du = '15'] = process.argv.slice(2);
const FFMPEG = process.env.FFMPEG ?? '/tmp/tools/node_modules/ffmpeg-static/ffmpeg';
const W = 1080, H = 1920, react = Number(ra), dur = Number(du);
// 机の上のスマホを、少し傾けて斜め上から。端末（本体）の四隅と、画面の四隅（本体の内側）
const body = [[250, 640], [760, 600], [800, 1430], [230, 1470]];
const sx = W / 510, sy = H / 830;                                                  // 本体の平面（510×830）を画面全体に引き伸ばして描く
const hb = homography([[0, 0], [W, 0], [W, H], [0, H]], body);                       // 本体の平面 → 画面
const screenLocal = [[26, 70], [484, 70], [484, 760], [26, 760]];                   // 本体の平面での画面（ベゼル 26px・上 70px・下 70px）
const quad = screenLocal.map(([x, y]) => apply(hb, [x * sx, y * sy]).map((v) => Math.round(v * 10) / 10));
fs.writeFileSync(`${out}.quad.json`, JSON.stringify({ quad }, null, 1));
// 本体の平面の絵（510×830）：黒い本体＋緑の画面
const bodyImg = `color=c=0x15171a:s=${W}x${H},format=rgba,drawbox=x=${26 * sx}:y=${70 * sy}:w=${458 * sx}:h=${690 * sy}:color=0x00ff00:t=fill,drawbox=x=0:y=0:w=${W}:h=${H}:color=black:t=8`; // 外周は純黒（透視変換の外側は縁の色で埋まるので、あとで黒を抜く）
// 本体を台形に（sense=destination：入力の四隅を、出力のこの点へ）
const [b0, b1, b2, b3] = [body[0], body[1], body[3], body[2]].map((p) => p);
const f = [
  `color=c=0xe9d9bd:s=${W}x${H}:r=25:d=${dur},format=rgba,drawbox=y=1150:w=${W}:h=800:color=0xb98f5e:t=fill[bg]`,
  `${bodyImg},perspective=x0=${b0[0]}:y0=${b0[1]}:x1=${b1[0]}:y1=${b1[1]}:x2=${b2[0]}:y2=${b2[1]}:x3=${b3[0]}:y3=${b3[1]}:sense=destination:interpolation=linear,format=rgba,colorkey=black:0.02:0,loop=-1:size=1,fps=25[ph]`,
  `[bg][ph]overlay=format=auto,drawbox=x=170:y=150:w=420:h=420:color=0xf2c9a0:t=fill[a]`,
  // 顔の代わり：びっくり（四角）→ にっこり（反応の時刻で切り替え）
  `[a]drawbox=x=250:y=300:w=40:h=40:color=black:t=fill:enable='lt(t,${react})',drawbox=x=470:y=300:w=40:h=40:color=black:t=fill:enable='lt(t,${react})',drawbox=x=330:y=440:w=100:h=70:color=0x7a2020:t=fill:enable='lt(t,${react})',drawbox=x=250:y=320:w=40:h=8:color=black:t=fill:enable='gte(t,${react})',drawbox=x=470:y=320:w=40:h=8:color=black:t=fill:enable='gte(t,${react})',drawbox=x=300:y=470:w=160:h=14:color=0x7a2020:t=fill:enable='gte(t,${react})',format=yuv420p[v]`,
].join(';');
const r = spawnSync(FFMPEG, ['-loglevel', 'error', '-y', '-filter_complex', f, '-map', '[v]', '-t', String(dur), '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', out], { stdio: 'inherit' });
process.exit(r.status ?? 1);
