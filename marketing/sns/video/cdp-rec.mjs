// 高画質録画（Issue #19）：Playwright 標準の録画は dsf=2 でも 360×640 の絵しか出ないので、
// CDP の captureScreenshot を連続で呼んで 2 倍の画素（720×1280）のコマを集め、25fps の mp4 にする。
// 使い方: const rec = await startRec(page, outDir, i); …; const { path, bornMs } = await rec.stop();
//   bornMs は最初のコマの時刻（Date.now() と同じ時間軸）。コンテキストは deviceScaleFactor: 2・viewport 360×640 で作る
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
const FFMPEG = process.env.FFMPEG ?? '/tmp/tools/node_modules/ffmpeg-static/ffmpeg';
export const startRec = async (page, outDir, i) => {
  const dir = `${outDir}/frames${i}`;
  fs.mkdirSync(dir, { recursive: true });
  const frames = []; // [時刻(ms), ファイル名]
  let running = true;
  // screencast は CSS 画素（360×640）までしか出ないので、dsf=2 のスクリーンショットを連続で撮る
  const loop = (async () => {
    while (running) {
      const t = Date.now();
      const buf = await page.screenshot({ type: 'jpeg', quality: 90, animations: 'allow', caret: 'initial' }).catch(() => null);
      if (!buf) break;
      const name = `${String(frames.length).padStart(6, '0')}.jpg`;
      frames.push([t, name]);
      fs.writeFileSync(`${dir}/${name}`, buf);
    }
  })();
  return {
    async stop() {
      const endMs = Date.now();
      running = false; await loop;
      const lines = frames.map(([t, n], k) => `file '${n}'\nduration ${(((k + 1 < frames.length ? frames[k + 1][0] : endMs) - t) / 1000).toFixed(4)}`);
      if (frames.length) lines.push(`file '${frames.at(-1)[1]}'`); // concat は最後の duration が効かないので 1 行足す
      fs.writeFileSync(`${dir}/list.txt`, lines.join('\n'));
      const path = `${outDir}/rec${i}.mp4`;
      const r = spawnSync(FFMPEG, ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', `${dir}/list.txt`, '-vf', 'fps=25,scale=720:1280:flags=lanczos', '-c:v', 'libx264', '-crf', '14', '-pix_fmt', 'yuv420p', path], { stdio: 'inherit' });
      if (r.status !== 0) throw new Error('ffmpeg failed');
      return { path, bornMs: frames[0][0] };
    },
  };
};
