// 「1 回 = スマホ 1 台」で積み上げて、3 秒と 60 秒の回数を高さで比べる 3D の場面（Issue #71）。
// 長さの単位はメートル。スマホ・ドア・バスケのゴールを実寸で置くので、画面の比率はそのまま本当の比率になる。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const W = 0.0715, L = 0.1496, H = 0.00795; // iPhone 17 の公式の寸法（apple.com/jp/iphone-17/specs）
const N3 = 44, N60 = 470;                  // 半数の人が出る回数の目安（../../research/2026-12-60sec-tower.md）
const X3 = -0.32, WALL = -1.0;             // 3 秒の塔の x／壁の z。60 秒の塔は原点
const INK = '#1c1a17', NAVY = '#0b1b4d', YELLOW = '#ffc21a', BLUE = '#4a74f5';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t, a, b) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
/** [[秒, 値], …] をなめらかにつなぐ。値は数でも配列でもよい */
const track = (keys, t) => {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) {
    const [a, u] = keys[i - 1], [b, v] = keys[i], k = ease(t, a, b);
    return Array.isArray(u) ? u.map((x, j) => x + (v[j] - x) * k) : u + (v - u) * k;
  }
  return keys.at(-1)[1];
};
const noise = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };

// ---- 進み方（秒は台本の見込み。声ができたら合わせ直す）
export const COUNT3 = [[0.3, 1], [1.2, 3], [3.4, 12], [6.2, N3]];
export const COUNT60 = [[9.0, 0], [11.2, 100], [12.6, 112], [14.6, 262], [16.4, 395], [18.4, N60]];
/** 台数を線でつなぐ（途中で止まって見えないように、なめらかにしない） */
const linear = (keys, t) => {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) { const [a, u] = keys[i - 1], [b, v] = keys[i]; return u + (v - u) * (t - a) / (b - a); }
  return keys.at(-1)[1];
};

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(1080, 1920);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NoToneMapping; // ブランドの色を変えないため
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#ffe9b8');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.38;
const cam = new THREE.PerspectiveCamera(32, 1080 / 1920, 0.02, 60);
const sun = new THREE.DirectionalLight('#fff6e8', 1.75);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.radius = 5;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.004;
scene.add(sun, sun.target);

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
const add = (geo, mat, x, y, z, parent = scene) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
const box = (w, h, d, mat, x, y, z, r = 0.01) => add(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), mat, x, y, z);
/** 文字や絵を貼る板。draw で描き直せる */
function board(w, h, px, draw, transparent = true) {
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w);
  const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent, toneMapped: false }));
  m.redraw = (...a) => { g.clearRect(0, 0, c.width, c.height); draw(g, c.width, c.height, ...a); tex.needsUpdate = true; };
  scene.add(m);
  return m;
}
const label = (g, s, x, y, size, color, edge) => { g.font = `${size}px Dela`; g.textBaseline = 'middle'; g.lineJoin = 'round'; if (edge) { g.lineWidth = size * 0.24; g.strokeStyle = edge; g.strokeText(s, x, y); } g.fillStyle = color; g.fillText(s, x, y); };

await document.fonts.load('80px Dela', 'あ台');

// ---- 部屋：床・壁・高さの目盛り
const floor = add(new THREE.PlaneGeometry(30, 30), std('#e8a860', { roughness: 0.75 }), 0, 0, 0);
floor.rotation.x = -Math.PI / 2; floor.castShadow = false;
const wall = add(new THREE.PlaneGeometry(30, 14), std('#ffe3a3', { roughness: 0.95 }), 0, 7, WALL);
wall.castShadow = false;
box(30, 0.1, 0.03, std('#fff7e6'), 0, 0.05, WALL + 0.015);
for (let m = 1; m <= 4; m++) { // 4m は線だけ（数字は 470 台の札と重なるため）
  const line = add(new THREE.PlaneGeometry(30, 0.012), new THREE.MeshBasicMaterial({ color: '#d99a3c' }), 0, m, WALL + 0.004);
  line.castShadow = line.receiveShadow = false;
  if (m === 4) continue;
  const b = board(0.42, 0.2, 420, (g, w, h) => { g.textAlign = 'center'; label(g, `${m}m`, w / 2, h / 2, 140, '#a8620f'); });
  b.position.set(-0.32, m + 0.11, WALL + 0.006); b.redraw();
}
// ---- ドア（高さ 2.0m）
const DX = -1.02;
box(0.92, 2.06, 0.06, std('#fff7e6'), DX, 1.03, WALL + 0.03);
box(0.8, 2.0, 0.07, std('#2f9e7a'), DX, 1.0, WALL + 0.04);
for (const y of [0.55, 1.45]) box(0.56, 0.66, 0.02, std('#3bb58d'), DX, y, WALL + 0.08, 0.008);
add(new THREE.SphereGeometry(0.035, 24, 16), std('#ffd23f', { metalness: 0.6, roughness: 0.25 }), DX + 0.31, 1.0, WALL + 0.12);
// ---- バスケのゴール（リングの高さ 3.05m、板 1.8×1.05m、リングの内径 0.45m）
const BX = 1.0, RZ = WALL + 0.08 + 0.15 + 0.225;
box(1.8, 1.05, 0.05, std('#ffffff', { roughness: 0.35 }), BX, 2.9 + 0.525, WALL + 0.06, 0.02);
const red = std('#e8432e', { roughness: 0.4 });
for (const [w, h, x, y] of [[1.8, 0.05, 0, 2.925], [1.8, 0.05, 0, 3.925], [0.05, 1.05, -0.875, 3.425], [0.05, 1.05, 0.875, 3.425], [0.59, 0.05, 0, 3.075], [0.59, 0.05, 0, 3.475], [0.05, 0.45, -0.27, 3.275], [0.05, 0.45, 0.27, 3.275]]) box(w, h, 0.012, red, BX + x, y, WALL + 0.09, 0.004);
const ring = add(new THREE.TorusGeometry(0.235, 0.012, 16, 64), red, BX, 3.05, RZ); ring.rotation.x = Math.PI / 2;
box(0.12, 0.05, 0.16, red, BX, 3.04, WALL + 0.15);
const netPts = [];
for (let i = 0; i < 12; i++) for (const s of [1, -1]) for (let k = 0; k < 6; k++) for (const j of [k, k + 1]) { const a = (i + s * j / 2) / 12 * 2 * Math.PI, r = 0.225 - 0.085 * (j / 6) ** 0.7; netPts.push(BX + Math.cos(a) * r, 3.04 - 0.42 * j / 6, RZ + Math.sin(a) * r); }
const netCurve = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 6), std('#ffffff'), netPts.length / 6);
{ const a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4();
  for (let i = 0; i < netPts.length / 6; i++) { a.fromArray(netPts, i * 6); b.fromArray(netPts, i * 6 + 3); const d = b.clone().sub(a); q.setFromUnitVectors(up, d.clone().normalize()); netCurve.setMatrixAt(i, M.compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, d.length(), 1))); } }
netCurve.castShadow = true; scene.add(netCurve);

// ---- スマホの塔。1 台ずつ少しずらして、手で積んだように見せる
const bodyGeo = new RoundedBoxGeometry(W, H * 0.98, L, 4, H * 0.45);
const glassGeo = new RoundedBoxGeometry(W * 0.93, H * 0.1, L * 0.965, 2, H * 0.04);
function tower(n, x, colors, seed) {
  const body = new THREE.InstancedMesh(bodyGeo, std('#fff', { roughness: 0.38, metalness: 0.15 }), n);
  const glass = new THREE.InstancedMesh(glassGeo, std('#15171f', { roughness: 0.12 }), n);
  for (const m of [body, glass]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }
  for (let i = 0; i < n; i++) body.setColorAt(i, new THREE.Color(colors[i % colors.length]));
  const o = new THREE.Object3D();
  /** count 台目まで積み終わった形にする。その先の数台は、落ちてくる途中 */
  return (count, hideTop = 0) => {
    for (let i = 0; i < n; i++) {
      const lag = clamp(count / 12, 1, 9), drop = clamp(1 - (i + 1 - count) / lag); // 速く積むときほど、同時に何台も落ちてくる
      const on = drop > 0 && count > 0 && i < n - hideTop;
      o.position.set(x + noise(i + seed) * 0.0035, H * (i + 0.5) + 0.3 * (1 - drop) ** 2, noise(i * 3 + seed) * 0.0035);
      o.rotation.set(0, 0.5 + noise(i * 7 + seed) * 0.07 + (1 - drop) * 0.8, 0);
      o.scale.setScalar(on ? 1 : 0); o.updateMatrix(); body.setMatrixAt(i, o.matrix);
      o.position.y += H * 0.47; o.updateMatrix(); glass.setMatrixAt(i, o.matrix);
    }
    body.instanceMatrix.needsUpdate = glass.instanceMatrix.needsUpdate = true;
  };
}
const set3 = tower(N3, X3, ['#ffc21a', '#ffd76a', '#ff9f2e'], 5);
const set60 = tower(N60, 0, ['#4a74f5', '#6f92ff', '#2f55d4'], 900);

// ---- 台数の札（塔のてっぺんについていく）
const tag = (color) => board(0.4, 0.2, 640, (g, w, h, main, sub) => {
  g.beginPath(); g.roundRect(14, 14, w - 28, h - 28, 60); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 18; g.strokeStyle = color; g.stroke();
  g.textAlign = 'center'; label(g, main, w / 2, h * 0.38, 128, NAVY); label(g, sub, w / 2, h * 0.76, 62, NAVY);
});
const tag3 = tag(YELLOW), tag60 = tag(BLUE);

// ---- 主役のスマホ。3 秒の塔のいちばん上の 1 台が、立ち上がって画面を見せる
const hero = new THREE.Group(); scene.add(hero);
add(new RoundedBoxGeometry(W, L, H, 5, H * 0.45), std(YELLOW, { roughness: 0.35 }), 0, 0, 0, hero);
const scr = document.createElement('canvas'); scr.width = 1080; scr.height = Math.round(1080 * (L * 0.965) / (W * 0.93));
const sg = scr.getContext('2d'), scrTex = new THREE.CanvasTexture(scr); scrTex.colorSpace = THREE.SRGBColorSpace; scrTex.anisotropy = 8;
const shape = new THREE.Shape(); { const w = W * 0.93 / 2, h = L * 0.965 / 2, r = 0.008; shape.moveTo(-w + r, -h); shape.lineTo(w - r, -h); shape.absarc(w - r, -h + r, r, -Math.PI / 2, 0); shape.lineTo(w, h - r); shape.absarc(w - r, h - r, r, 0, Math.PI / 2); shape.lineTo(-w + r, h); shape.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI); shape.lineTo(-w, -h + r); shape.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5); }
const scrGeo = new THREE.ShapeGeometry(shape, 12); { const p = scrGeo.attributes.position, uv = scrGeo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (W * 0.93) + 0.5, p.getY(i) / (L * 0.965) + 0.5); }
const scrMesh = new THREE.Mesh(scrGeo, new THREE.MeshBasicMaterial({ map: scrTex, toneMapped: false })); scrMesh.position.z = H * 0.51; hero.add(scrMesh);

const images = {};
/** ゲーム画面。実際の録画・実際のページのコマを、書き換えずに貼る（下の余りは録画と同じ地の色で埋める） */
const shot = (key) => () => { sg.fillStyle = '#fbf2dc'; sg.fillRect(0, 0, scr.width, scr.height); const m = images[key]; if (m) sg.drawImage(m, 0, 110, 1080, 1080 * m.height / m.width); };
/** 誘導の絵。特定の SNS の画面に似せず、押す場所だけを示す */
const guide = (sns) => () => {
  const w = scr.width, h = scr.height, bar = (x, y, l, c) => { sg.fillStyle = c; sg.beginPath(); sg.roundRect(x, y, l, 44, 22); sg.fill(); };
  if (sns === 'youtube') { // 再生画面の左下のチャンネル名
    sg.fillStyle = '#2b3a67'; sg.fillRect(0, 0, w, h);
    sg.fillStyle = '#ffffff55'; sg.beginPath(); sg.moveTo(440, 700); sg.lineTo(700, 850); sg.lineTo(440, 1000); sg.fill();
    sg.fillStyle = '#fff'; sg.beginPath(); sg.roundRect(60, h - 620, 860, 190, 95); sg.fill(); sg.lineWidth = 26; sg.strokeStyle = YELLOW; sg.stroke();
    sg.textAlign = 'left'; label(sg, '@patto_works', 130, h - 522, 84, INK);
    bar(80, h - 350, 700, '#ffffff66'); bar(80, h - 260, 480, '#ffffff66');
  } else { // プロフィールの画面のリンク
    sg.fillStyle = '#fff'; sg.fillRect(0, 0, w, h);
    sg.fillStyle = YELLOW; sg.beginPath(); sg.arc(w / 2, 420, 170, 0, 7); sg.fill(); sg.lineWidth = 14; sg.strokeStyle = INK; sg.stroke();
    sg.textAlign = 'center'; label(sg, 'P', w / 2, 425, 190, INK); label(sg, '@patto_works', w / 2, 700, 90, INK);
    bar(200, 820, 680, '#d9d2c5'); bar(280, 905, 520, '#d9d2c5');
    sg.fillStyle = '#fff'; sg.beginPath(); sg.roundRect(90, 1040, 900, 210, 105); sg.fill(); sg.lineWidth = 26; sg.strokeStyle = YELLOW; sg.stroke();
    label(sg, 'SUKIMA で遊ぶ', w / 2, 1148, 96, INK);
    for (let i = 0; i < 3; i++) { sg.fillStyle = ['#ffd9cf', '#cfe9e4', '#d8e0fb'][i]; sg.fillRect(30 + i * 345, 1400, 330, 520); }
  }
};

// ---- カメラ。[回り込みの角度, 距離, 見る高さ, 見る x]。塔のてっぺんは画面の中ほどより下（上はテロップ）
const CAM = [
  [0, [0.42, 0.75, 0.10, X3]], [6.4, [0.3, 1.35, 0.30, X3 + 0.03]], [8.9, [0.2, 1.75, 0.42, -0.14]],
  [11.2, [0.62, 2.5, 0, 0]], [13.6, [0.66, 3.0, 0, -0.1]], [16.6, [-0.52, 3.4, 0, 0.02]], [18.6, [-0.3, 3.4, 0, 0.0]],
  [20.6, [0.0, 11.2, 2.55, 0.0]], [23.4, [0.06, 10.9, 2.55, 0.0]], [25.0, [0, 0.62, 0.51, X3]], [40, [0, 0.62, 0.51, X3]],
];
const FOLLOW = [[9.2, 0], [11.0, 1], [18.8, 1], [20.4, 0]]; // 1 の間は、塔のてっぺんを追う

export function draw(t, sns = 'youtube') {
  const n3 = linear(COUNT3, t), n60 = linear(COUNT60, t), top60 = Math.floor(n60) * H;
  const up = ease(t, 23.9, 25.0);
  set3(n3, up > 0 ? 1 : 0); set60(n60);

  let [ang, dist, y, x] = track(CAM, t);
  const f = track(FOLLOW, t);
  y = y * (1 - f) + (top60 + 0.16) * f;
  cam.position.set(x + Math.sin(ang) * dist, y + dist * 0.2 * (1 - 0.65 * ease(t, 19, 20.6)) * (1 - ease(t, 23.6, 25)), Math.cos(ang) * dist);
  cam.lookAt(x, y, 0);
  // 影は見ている範囲だけを細かく描く（全体に広げると、近くの影がぼけて粗くなる）
  const span = clamp(dist * 0.55, 0.6, 5);
  Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 0.1, far: 30 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.target.position.set(x, y, -0.3); sun.position.set(x - 3.2, y + 6, 5.2);

  const place = (b, n, tx, side, show, k) => {
    b.visible = show && n >= 1; if (!b.visible) return;
    const c = Math.floor(n); b.redraw(`${c}台`, `${(c * H).toFixed(2)}m`);
    const s = k * dist; b.scale.setScalar(s); // 遠くても同じ大きさで読めるようにする
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
    b.position.set(tx, c * H + 0.02 * dist, 0.12).addScaledVector(right, side * (0.2 * s + 0.07 + 0.01 * dist));
    b.quaternion.copy(cam.quaternion);
  };
  cam.updateMatrixWorld();
  const far = ease(t, 18.8, 20.6);
  place(tag3, n3, X3, t < 9.4 ? 1 : -1, t < 9.4 || (t > 19.8 && t < 23.8), 0.27 - 0.03 * far);
  // 札は、ドアを見せる間は右、ゴールが右に出たら左へ移す（見せたいものを隠さないため）。引いていく間は、テロップの裏を通るので消す
  place(tag60, n60, 0, 1 - 2 * ease(t, 14.7, 15.3), t > 10.3 && (t < 18.9 || t > 20.4) && t < 23.8, 0.3 - 0.04 * far);

  hero.visible = up > 0;
  if (hero.visible) {
    const base = H * (N3 - 0.5);
    hero.position.set(X3, base + (0.475 - base) * up, 0.2 * up);
    hero.rotation.set(-Math.PI / 2 * (1 - up), 0.5 * (1 - up) + 0.1 * Math.sin((t - 25) * 0.9) * up, 0);
    (t < 26 ? shot('play') : t < 30.2 ? shot('zero') : t < 32.4 ? guide(sns) : shot('practice'))();
    scrTex.needsUpdate = true;
  }
  renderer.render(scene, cam);
}

window.setImages = async (srcs) => { for (const [k, src] of Object.entries(srcs)) { const i = new Image(); i.src = src; await i.decode(); images[k] = i; } };
window.caption = (html, test) => { document.getElementById('cap').innerHTML = html; document.getElementById('test').hidden = !test; };
window.draw = draw;
window.ready = true;
