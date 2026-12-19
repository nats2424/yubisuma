// 画面の録画（高解像度版）。Playwright の recordVideo は画面を「縮小」しかしないため、deviceScaleFactor を上げても
// 解像度が上がらない。そこで CDP の screencast（実際の画素数のコマ）を自分で集めて mp4 にする。
// 使い方: const cap = await startCapture(ctx, page, dir, i); …; await cap.finish(); cap.t0 が開始時刻（Date.now）
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
const FFMPEG = process.env.FFMPEG ?? '/tmp/tools/node_modules/ffmpeg-static/ffmpeg';
export async function startCapture(ctx, page, dir, i) {
  const cdp = await ctx.newCDPSession(page);
  const frames = [];
  cdp.on('Page.screencastFrame', (f) => {
    frames.push({ ts: f.metadata.timestamp, data: f.data });
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  const t0 = Date.now();
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: 720, maxHeight: 1280, everyNthFrame: 1 });
  return {
    t0,
    async finish() {
      const end = Date.now() / 1000;
      await cdp.send('Page.stopScreencast').catch(() => {});
      const fd = `${dir}/frames${i}`;
      fs.mkdirSync(fd, { recursive: true });
      // 画面が変わらない間はコマが来ないので、コマごとの表示時間を時刻の差から決める（開始〜最初のコマは最初の絵で埋める）
      const lines = [];
      frames.forEach((f, k) => {
        fs.writeFileSync(`${fd}/${k}.jpg`, Buffer.from(f.data, 'base64'));
        const next = k + 1 < frames.length ? frames[k + 1].ts : end;
        const start = k === 0 ? t0 / 1000 : f.ts;
        lines.push(`file '${fd}/${k}.jpg'`, `duration ${Math.max(0.001, next - start).toFixed(4)}`);
      });
      lines.push(`file '${fd}/${frames.length - 1}.jpg'`);
      fs.writeFileSync(`${fd}/list.txt`, lines.join('\n'));
      const o = `${dir}/cfr${i}.mp4`;
      const r = spawnSync(FFMPEG, ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', `${fd}/list.txt`, '-vf', 'fps=25,scale=720:1280', '-c:v', 'libx264', '-crf', '14', '-pix_fmt', 'yuv420p', o], { stdio: 'inherit' });
      if (r.status !== 0) throw new Error('ffmpeg failed');
      fs.rmSync(fd, { recursive: true, force: true });
      return o;
    },
  };
}
