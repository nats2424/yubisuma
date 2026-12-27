import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { SunriseArt, TimeBar } from './art';
import { LATE, quickScore, usePlay, type LabProps } from './hooks';
import { WIPE_BRUSH, WIPE_COLS, WIPE_ROWS, wipedCells, wipeNeed } from './logic';
import { StationArt } from './story-art';
import { labSpeed } from './tuning';

// こすれ：くもりをこすって下の絵を出す。見た目は canvas で滑らかに消し、割合の判定はマス目で数える
// （canvas の画素を毎回読むと、遅い端末でこする動きが引っかかるため）
export function Wipe({ duration, onDone, story }: LabProps) {
  const speed = labSpeed('wipe', duration);
  const need = wipeNeed(speed);
  const canvas = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const cells = useRef(new Set<number>());
  const [ratio, setRatio] = useState(0);
  const { elapsed, ended, finish } = usePlay(duration, onDone, () => LATE);

  useEffect(() => {
    const c = canvas.current;
    const g = c?.getContext('2d');
    if (!c || !g) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = c.clientWidth * dpr;
    c.height = c.clientHeight * dpr;
    g.scale(dpr, dpr);
    g.fillStyle = '#9fb4c4';
    g.fillRect(0, 0, c.clientWidth, c.clientHeight);
    // 水滴の模様（くもったガラスに見せる）
    g.fillStyle = '#c3d3de';
    for (let y = 12; y < c.clientHeight; y += 26) {
      for (let x = (y / 26) % 2 < 1 ? 10 : 24; x < c.clientWidth; x += 28) {
        g.beginPath();
        g.arc(x, y, 4, 0, Math.PI * 2);
        g.fill();
      }
    }
  }, []);

  const rub = (e: PointerEvent<HTMLCanvasElement>, start: boolean) => {
    const c = canvas.current;
    const g = c?.getContext('2d');
    if (!c || !g || ended || (!start && last.current === null)) return;
    const rect = c.getBoundingClientRect();
    const to = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    const from = start || !last.current ? to : last.current;
    last.current = to;
    g.globalCompositeOperation = 'destination-out';
    g.lineCap = 'round';
    g.lineWidth = c.clientWidth * WIPE_BRUSH * 2;
    g.beginPath();
    g.moveTo(from.x, from.y);
    // 同じ点への線は何も描かれない環境があるので、わずかにずらす
    g.lineTo(to.x + 0.01, to.y);
    g.stroke();
    for (const i of wipedCells(from, to, c.clientWidth, c.clientHeight)) cells.current.add(i);
    const r = cells.current.size / (WIPE_COLS * WIPE_ROWS);
    setRatio(r);
    if (r >= need) finish({ score: quickScore(duration, elapsed), success: true });
  };
  const lift = () => {
    last.current = null;
  };
  const cleared = ratio >= need;
  return (
    <div className={`micro-stage lab-wipe${cleared ? ' cleared' : ''}`}>
      <TimeBar elapsed={elapsed} duration={duration} />
      {story ? <StationArt /> : <SunriseArt />}
      <canvas
        ref={canvas}
        onPointerDown={(e) => rub(e, true)}
        onPointerMove={(e) => rub(e, false)}
        onPointerUp={lift}
        onPointerCancel={lift}
        onPointerLeave={lift}
      />
      <span className="lab-percent">{Math.min(100, Math.round((ratio / need) * 100))}%</span>
    </div>
  );
}
