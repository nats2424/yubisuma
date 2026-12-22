// 高解像度の画面録画。Playwright の recordVideo も CDP の screencast も、deviceScaleFactor を上げても
// 360×640 の絵しか出ない（細かくならない）。captureScreenshot は 2 倍（720×1280）で撮れ、4 タブ同時でも
// 約 30fps 出るので、これを連続で撮って 25fps 固定の mp4（cfr<i>.mp4）にする。
// 撮れた時刻から各コマの長さを決める（画面が変わらなくても撮り続けるのでずれにくい）
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
const FFMPEG = process.env.FFMPEG ?? '/tmp/tools/node_modules/ffmpeg-static/ffmpeg';

// ページに対して録画を始める。戻り値の startedAt（ms）が、その動画の 0 秒
export async function startCast(page, dir, i) {
  const fdir = `${dir}/frames${i}`;
  fs.rmSync(fdir, { recursive: true, force: true });
  fs.mkdirSync(fdir, { recursive: true });
  const c = { frames: [], startedAt: Date.now(), dir, i, fdir, running: true, loop: null };
  c.loop = (async () => {
    while (c.running) {
      try {
        const buf = await page.screenshot({ type: 'jpeg', quality: 88, scale: 'device', animations: 'allow', caret: 'initial' });
        const name = `${fdir}/${String(c.frames.length).padStart(6, '0')}.jpg`;
        fs.writeFileSync(name, buf);
        c.frames.push({ t: Date.now(), name });
      } catch (e) { c.err = String(e).slice(0, 200); await new Promise((r) => setTimeout(r, 20)); }
    }
  })();
  return c;
}

// fps は出力のコマ数（既定 25）。30fps の動画に入れるときは 30 を渡す（コマの重複でカクつかせないため）
export async function finishCast(c, fps = 25) {
  const endAt = Date.now();
  c.running = false;
  await c.loop;
  if (!c.frames.length) throw new Error(`frames${c.i}: コマが 1 枚も来なかった`);
  let list = 'ffconcat version 1.0\n';
  c.frames.forEach((f, k) => {
    // 最初のコマは録画開始から表示する（開始〜最初のコマの間も同じ絵）
    const to = k + 1 < c.frames.length ? c.frames[k + 1].t : endAt;
    list += `file '${f.name}'\nduration ${Math.max(0.001, (to - (k === 0 ? c.startedAt : f.t)) / 1000).toFixed(3)}\n`;
  });
  list += `file '${c.frames.at(-1).name}'\n`;
  fs.writeFileSync(`${c.dir}/list${c.i}.txt`, list);
  const out = `${c.dir}/cfr${c.i}.mp4`;
  const r = spawnSync(FFMPEG, ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', `${c.dir}/list${c.i}.txt`, '-vf', `fps=${fps}`, '-c:v', 'libx264', '-crf', '14', '-pix_fmt', 'yuv420p', out], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('ffmpeg 失敗');
  fs.rmSync(c.fdir, { recursive: true, force: true });
  return out;
}
