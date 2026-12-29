// 朝9時から「60秒ぴったり」に挑み続けたら、日が暮れるまでの 3D の場面（Issue #71）。
// 回数・時計・窓の空・お茶の湯気は、すべて count（何回目か）から計算する。ばらばらに動かすと、時刻と回数が食い違うため。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const INK = '#1c1a17', NAVY = '#0b1b4d', YELLOW = '#ffc21a';
const N60 = 470, N3 = 44; // 半数の人が出る回数の目安（../../research/2026-12-60sec-day.md）

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (t, a, b) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
/** [[秒, 値], …] をつなぐ。値は数でも配列でもよい。smooth を外すと等速 */
const track = (keys, t, smooth = true) => {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) {
    const [a, u] = keys[i - 1], [b, v] = keys[i], k = smooth ? ease(t, a, b) : (t - a) / (b - a);
    return Array.isArray(u) ? u.map((x, j) => lerp(x, v[j], k)) : lerp(u, v, k);
  }
  return keys.at(-1)[1];
};
const noise = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };

// ---- 進み方（ここの秒は scene の秒。動画の秒とは script.mjs の sceneTime で合わせる）
const REWIND = [20.7, 21.9];
const COUNT60 = [[0, 0], [3.4, 1], [6.0, 3], [8.0, 100], [10.4, 100], [11.8, 180], [13.3, 180], [16.6, N60]];
const COUNT3 = [[21.9, 0], [23.8, N3]];
/** 押す動きの回数。早回しの間は速く押す */
const PRESS = [[0.6, 0], [6.0, 4], [8.0, 12], [10.4, 17], [11.8, 24], [13.3, 27], [16.6, 40], [18.0, 41], [21.9, 41], [23.8, 50], [26.0, 52]];

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(window.devicePixelRatio); // 見本は 1 より小さくして速く描く
renderer.setSize(1080, 1920);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NoToneMapping; // ブランドの色を変えないため
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#ffe9b8');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const cam = new THREE.PerspectiveCamera(32, 1080 / 1920, 0.05, 40);
const sun = new THREE.DirectionalLight('#fff', 1.7);
sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); sun.shadow.radius = 6; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.012;
Object.assign(sun.shadow.camera, { left: -2.2, right: 2.2, top: 2.2, bottom: -2.2, near: 0.1, far: 16 });
sun.target.position.set(0, 0.7, -0.6);
const lampLight = new THREE.PointLight('#ffb45e', 0, 6, 1.4); lampLight.position.set(0.55, 1.25, 0.25);
scene.add(sun, sun.target, lampLight);

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o });
const add = (geo, mat, x = 0, y = 0, z = 0, parent = scene) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
const rbox = (w, h, d, r = 0.01) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
const ball = (r, mat, x, y, z, parent, sx = 1, sy = 1, sz = 1) => { const m = add(new THREE.SphereGeometry(r, 32, 24), mat, x, y, z, parent); m.scale.set(sx, sy, sz); return m; };
const label = (g, s, x, y, size, color) => { g.font = `${size}px Dela`; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = color; g.fillText(s, x, y); };
function canvasTex(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { g: c.getContext('2d'), tex, w, h };
}
await document.fonts.load('80px Dela', 'あ回時分3秒ぴったり');

// ---- 部屋
const WALL = -1.5;
const tatami = canvasTex(1024, 1024); { const { g } = tatami; g.fillStyle = '#cdbf7c'; g.fillRect(0, 0, 1024, 1024); g.fillStyle = '#c3b46f'; for (let y = 0; y < 1024; y += 16) g.fillRect(0, y, 1024, 7); g.fillStyle = '#5d7a52'; g.fillRect(0, 0, 40, 1024); g.fillRect(984, 0, 40, 1024); }
tatami.tex.wrapS = tatami.tex.wrapT = THREE.RepeatWrapping; tatami.tex.repeat.set(5, 5);
add(new THREE.PlaneGeometry(9, 9), std('#fff', { map: tatami.tex, roughness: 0.9 }), 0, 0, 2).rotation.x = -Math.PI / 2;
const wall = add(new THREE.PlaneGeometry(9, 5), std('#ffe2a6', { roughness: 0.95 }), 0, 2.5, WALL);
const wood = std('#a9683a', { roughness: 0.6 });
add(rbox(9, 0.11, 0.05), wood, 0, 0.055, WALL + 0.025);
add(rbox(9, 0.09, 0.05), wood, 0, 2.2, WALL + 0.025);

// ---- 窓。空は時刻で塗り直す
const WX = -0.52, WY = 1.62, WW = 0.86, WH = 0.88;
const sky = canvasTex(512, 524);
const win = add(new THREE.PlaneGeometry(WW, WH), new THREE.MeshBasicMaterial({ map: sky.tex }), WX, WY, WALL + 0.012); win.castShadow = win.receiveShadow = false;
for (const [w, h, x, y] of [[WW + 0.12, 0.07, 0, WH / 2], [WW + 0.16, 0.08, 0, -WH / 2], [0.07, WH, -WW / 2, 0], [0.07, WH, WW / 2, 0], [0.035, WH, 0, 0], [WW, 0.03, 0, 0.02]]) add(rbox(w, h, 0.07, 0.012), wood, WX + x, WY + y, WALL + 0.035);
const mix = (keys, h) => { // 時刻ごとの色をつなぐ
  if (h <= keys[0][0]) return new THREE.Color(keys[0][1]);
  for (let i = 1; i < keys.length; i++) if (h < keys[i][0]) return new THREE.Color(keys[i - 1][1]).lerp(new THREE.Color(keys[i][1]), (h - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]));
  return new THREE.Color(keys.at(-1)[1]);
};
const TOP = [[9, '#8fd0ff'], [12, '#4fb0ff'], [14.5, '#7cc0f5'], [15.8, '#8f9fe0'], [16.5, '#4a4a9c'], [16.83, '#1d2557']];
const LOW = [[9, '#e6f6ff'], [12, '#c9ebff'], [14.5, '#ffe9bd'], [15.8, '#ffb35c'], [16.5, '#ff7a45'], [16.83, '#c9527a']];
function paintSky(h) {
  const { g, w, h: H } = sky, gr = g.createLinearGradient(0, 0, 0, H * 0.8);
  gr.addColorStop(0, `#${mix(TOP, h).getHexString()}`); gr.addColorStop(1, `#${mix(LOW, h).getHexString()}`);
  g.fillStyle = gr; g.fillRect(0, 0, w, H);
  // 太陽は左から昇って右の山へ沈む（日の入りは 16:36 ごろ）
  const k = (h - 9) / 7.6, sx = lerp(90, 440, k), sy = 110 + 330 * Math.abs(k - 0.36) ** 2 / 0.41;
  g.fillStyle = `#${mix([[9, '#fff6c9'], [14.5, '#fff0a8'], [16, '#ff8a3a'], [16.6, '#ff5a36']], h).getHexString()}`;
  g.beginPath(); g.arc(sx, sy, 44, 0, 7); g.fill();
  g.fillStyle = '#ffffffb0'; const cx = ((h - 9) * 190) % 800 - 140; // 雲は時刻で流す
  if (h < 16.3) for (const [dx, dy, r] of [[0, 0, 30], [36, -14, 38], [76, 0, 30]]) { g.beginPath(); g.arc(cx + dx, 190 + dy, r, 0, 7); g.fill(); }
  if (h > 16.7) { g.fillStyle = '#fff'; g.beginPath(); g.arc(120, 90, 6, 0, 7); g.fill(); } // 一番星
  const night = ease(h, 15, 16.8), hill = (c1, c2, y, a, f) => { g.fillStyle = `#${new THREE.Color(c1).lerp(new THREE.Color(c2), night).getHexString()}`; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= w; x += 8) g.lineTo(x, y - a * Math.sin(x * f + 0.8)); g.lineTo(w, H); g.fill(); };
  hill('#7fbf9a', '#2c2f5e', 420, 46, 0.012); hill('#4f9e6b', '#191c40', 474, 22, 0.02);
  sky.tex.needsUpdate = true;
}

// ---- 壁の時計と、回数の札
const CX = 0.55, CY = 1.75, CR = 0.29;
const clock = new THREE.Group(); clock.position.set(CX, CY, WALL + 0.03); scene.add(clock);
const cyl = (r, h, mat, z) => { const m = add(new THREE.CylinderGeometry(r, r, h, 64), mat, 0, 0, z, clock); m.rotation.x = Math.PI / 2; return m; };
cyl(CR, 0.06, std('#e8543e', { roughness: 0.4 }), 0.02);
const face = canvasTex(640, 640); { const { g } = face; g.fillStyle = '#fffdf5'; g.fillRect(0, 0, 640, 640); for (let i = 1; i <= 12; i++) { const a = i * Math.PI / 6; label(g, String(i), 320 + Math.sin(a) * 238, 326 - Math.cos(a) * 238, 82, NAVY); } }
const faceMesh = add(new THREE.CircleGeometry(CR * 0.88, 64), std('#fff', { map: face.tex, roughness: 0.9 }), 0, 0, 0.052, clock); faceMesh.castShadow = false;
const hand = (w, l, color, z) => { const p = new THREE.Group(); clock.add(p); p.position.z = z; add(rbox(w, l, 0.012, 0.006), std(color), 0, l / 2 - 0.02, 0, p); return p; };
const hourHand = hand(0.03, 0.15, NAVY, 0.066), minHand = hand(0.02, 0.225, '#e8543e', 0.082);
ball(0.022, std(NAVY), 0, 0, 0.09, clock);
const sign = canvasTex(640, 330);
const signMesh = add(new THREE.PlaneGeometry(0.56, 0.289), new THREE.MeshBasicMaterial({ map: sign.tex, transparent: true }), CX, 1.265, WALL + 0.06); signMesh.castShadow = signMesh.receiveShadow = false;
function paintSign(main, sub, edge) {
  const { g, w, h } = sign; g.clearRect(0, 0, w, h);
  g.beginPath(); g.roundRect(12, 12, w - 24, h - 24, 56); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 18; g.strokeStyle = edge; g.stroke();
  label(g, main, w / 2, h * 0.4, 150, NAVY); label(g, sub, w / 2, h * 0.79, 66, NAVY); sign.tex.needsUpdate = true;
}

// ---- 行灯（日が暮れたらつく）
const paper = std('#fff3d6', { emissive: '#ffb347', emissiveIntensity: 0 });
add(rbox(0.2, 0.34, 0.2, 0.03), paper, 0.78, 0.62, -1.15); add(rbox(0.24, 0.03, 0.24), wood, 0.78, 0.44, -1.15); add(rbox(0.24, 0.03, 0.24), wood, 0.78, 0.8, -1.15); add(rbox(0.3, 0.44, 0.3, 0.02), wood, 0.78, 0.21, -1.15);

// ---- こたつ
const quiltTex = canvasTex(512, 512); { const { g } = quiltTex; g.fillStyle = '#e8543e'; g.fillRect(0, 0, 512, 512); g.fillStyle = '#f27a5c'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) g.fillRect(i * 128, j * 128, 128, 128); g.fillStyle = '#ffd98a'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.beginPath(); g.arc(i * 128 + 64, j * 128 + 64, 20, 0, 7); g.fill(); } }
quiltTex.tex.wrapS = quiltTex.tex.wrapT = THREE.RepeatWrapping; quiltTex.tex.repeat.set(2, 1);
const TY = 0.47;
{ const q = new THREE.BoxGeometry(1.2, 0.42, 0.86, 60, 14, 44), p = q.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = 1 - (y + 0.21) / 0.42, a = Math.atan2(z, x); const k = 1 + 0.3 * d ** 1.4 + 0.035 * d * Math.sin(a * 18); p.setX(i, x * k); p.setZ(i, z * k); }
  q.computeVertexNormals(); add(q, std('#fff', { map: quiltTex.tex, roughness: 0.95 }), 0, 0.215, 0); }
add(rbox(1.24, 0.05, 0.9, 0.02), std('#c98a4e', { roughness: 0.45 }), 0, TY - 0.025, 0);

// ---- 卓の上：お茶・みかん
const tea = new THREE.Group(); tea.position.set(-0.36, TY, 0.2); scene.add(tea);
{ const cup = new THREE.LatheGeometry([[0, 0], [0.05, 0], [0.056, 0.012], [0.07, 0.06], [0.074, 0.13], [0.067, 0.13], [0.062, 0.05], [0, 0.03]].map(([x, y]) => new THREE.Vector2(x, y)), 48);
  add(cup, std('#3f8f8a', { roughness: 0.35, side: THREE.DoubleSide }), 0, 0, 0, tea);
  const s = add(new THREE.CircleGeometry(0.066, 40), std('#9fb63c', { roughness: 0.15 }), 0, 0.108, 0, tea); s.rotation.x = -Math.PI / 2; }
const puff = canvasTex(128, 128); { const { g } = puff, r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, '#ffffffd0'); r.addColorStop(1, '#ffffff00'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }
const steam = Array.from({ length: 12 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff.tex, transparent: true, depthWrite: false })); tea.add(s); return s; });
const BASKET = [0.36, 0.2];
add(new THREE.LatheGeometry([[0, 0], [0.1, 0], [0.155, 0.06], [0.145, 0.06], [0.095, 0.012], [0, 0.012]].map(([x, y]) => new THREE.Vector2(x, y)), 40), std('#b5793f', { side: THREE.DoubleSide }), BASKET[0], TY, BASKET[1]);
const orange = std('#ff9420', { roughness: 0.5 });
const mikan = [[-0.055, 0.055, 0.03], [0.055, 0.055, 0.03], [0, 0.055, -0.06], [0, 0.055, 0.075], [0.0, 0.125, 0.01]].map(([x, y, z]) => { const m = ball(0.052, orange, BASKET[0] + x, TY + y, BASKET[1] + z, scene, 1, 0.82, 1); add(new THREE.SphereGeometry(0.009, 8, 6), std('#4c8a3a'), 0, 0.052, 0, m); return m; });
const peels = [[0.12, 0.3], [0.2, 0.36], [0.06, 0.37], [-0.08, 0.33], [-0.17, 0.37]].map(([x, z], i) => {
  const g = new THREE.Group(); g.position.set(x, TY + 0.004, z); g.rotation.y = i * 1.7; scene.add(g);
  for (let k = 0; k < 5; k++) { const a = k * Math.PI * 0.4; const m = ball(0.024, orange, Math.cos(a) * 0.026, 0.004, Math.sin(a) * 0.026, g, 1.1, 0.25, 0.7); m.rotation.y = -a; } return g; });

// ---- おばあちゃん（原点は座っている腰の下。z- 側に座り、カメラを向く）
const granny = new THREE.Group(); granny.position.set(0, 0.3, -0.68); scene.add(granny);
const skin = std('#ffd3ae', { roughness: 0.65 }), hairM = std('#dcdce6', { roughness: 0.85 }), knit = std('#8a63c7', { roughness: 0.95 }), white = std('#fffaf0', { roughness: 0.9 }), dark = std(INK, { roughness: 0.25 });
const torso = new THREE.Group(); granny.add(torso);
add(new THREE.LatheGeometry([[0, 0], [0.31, 0], [0.315, 0.12], [0.285, 0.28], [0.21, 0.42], [0.1, 0.48], [0, 0.49]].map(([x, y]) => new THREE.Vector2(x, y)), 48), knit, 0, 0, 0, torso).scale.z = 0.82;
{ const c = add(new THREE.TorusGeometry(0.105, 0.034, 16, 40), white, 0, 0.475, 0.01, torso); c.rotation.x = Math.PI / 2 - 0.2; }
for (const y of [0.16, 0.27, 0.37]) ball(0.017, std('#ffd98a'), 0, y, [0.253, 0.234, 0.19][[0.16, 0.27, 0.37].indexOf(y)], torso, 1, 1, 0.5);
const head = new THREE.Group(); torso.add(head); head.position.set(0, 0.72, 0.03);
ball(0.25, skin, 0, 0, 0, head, 1.06, 0.98, 0.96);
for (const s of [-1, 1]) ball(0.05, skin, s * 0.262, -0.02, 0, head, 0.6, 1, 0.8);
{ const cap = add(new THREE.SphereGeometry(0.268, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.5), hairM, 0, 0.012, -0.012, head); cap.scale.set(1.05, 1, 1); cap.rotation.x = -0.62; cap.material.side = THREE.DoubleSide;
  for (const s of [-1, 0, 1]) ball(0.1, hairM, s * 0.115, 0.205 - Math.abs(s) * 0.028, 0.115, head, 1.15, 0.55, 0.75).rotation.z = -s * 0.5; } // 前髪のふくらみ
ball(0.115, hairM, 0, 0.31, -0.06, head, 1.1, 0.9, 1);
{ const pin = add(new THREE.CapsuleGeometry(0.011, 0.3, 6, 12), std('#e8543e', { roughness: 0.3 }), 0, 0.32, -0.04, head); pin.rotation.z = -1.25; ball(0.026, std(YELLOW, { roughness: 0.3 }), 0.165, 0.373, -0.04, head); }
const eyes = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 0.09, 0.0, 0.226); head.add(g); const e = ball(0.027, dark, 0, 0, 0, g, 0.9, 1.25, 0.5); const gl = ball(0.008, new THREE.MeshBasicMaterial({ color: '#fff' }), -0.007, 0.013, 0.014, g); gl.castShadow = false; return { g, e, gl }; });
const arc = (r, t, a) => new THREE.TorusGeometry(r, t, 10, 32, a);
const joyEyes = [-1, 1].map((s) => { const m = add(arc(0.03, 0.008, Math.PI), dark, s * 0.09, -0.01, 0.234, head); m.castShadow = false; return m; });
for (const s of [-1, 1]) { const gls = add(new THREE.TorusGeometry(0.068, 0.0085, 12, 48), std('#c2452f', { roughness: 0.3 }), s * 0.09, -0.002, 0.247, head); gls.rotation.y = s * 0.16; ball(0.042, std('#ff9f93'), s * 0.158, -0.085, 0.178, head, 1, 0.7, 0.35).rotation.y = s * 0.7; }
{ const b = add(new THREE.CapsuleGeometry(0.0075, 0.03, 6, 10), std('#c2452f'), 0, 0.008, 0.256, head); b.rotation.z = Math.PI / 2; }
ball(0.026, std('#ffc199'), 0, -0.052, 0.246, head, 1.1, 0.85, 0.8);
const brows = [-1, 1].map((s) => { const m = add(new THREE.CapsuleGeometry(0.0095, 0.05, 6, 10), hairM, s * 0.092, 0.098, 0.224, head); m.castShadow = false; return m; });
const mouth = add(arc(0.042, 0.0075, Math.PI), std('#a8433a'), 0, -0.112, 0.226, head); mouth.castShadow = false;
const joyMouth = add(new THREE.CircleGeometry(0.052, 32, Math.PI, Math.PI), new THREE.MeshBasicMaterial({ color: '#a83a36', side: THREE.DoubleSide }), 0, -0.095, 0.243, head); joyMouth.rotation.x = 0.15; joyMouth.castShadow = false;

/** 2 点の間に渡す腕。肩・ひじ・手の位置を毎コマ決めるだけで済む */
const limb = (r) => { const m = add(new THREE.CapsuleGeometry(r, 1, 8, 20), knit, 0, 0, 0, torso); const up = new THREE.Vector3(0, 1, 0); return (a, b) => { const d = b.clone().sub(a), l = d.length(); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(up, d.divideScalar(l)); m.scale.set(1, l / (1 + 2 * r), 1); }; };
const arms = [-1, 1].map((s) => ({ s, up: limb(0.068), low: limb(0.058), elbow: ball(0.066, knit, 0, 0, 0, torso), hand: ball(0.055, skin, 0, 0, 0, torso, 1, 0.95, 1), finger: add(new THREE.CapsuleGeometry(0.016, 0.055, 6, 12), skin, 0, 0, 0, torso) }));
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function pose(arm, to) {
  const sh = V(arm.s * 0.225, 0.375, 0.03), el = V(arm.s * 0.34, lerp(0.2, to.y, 0.35), 0.17);
  arm.up(sh, el); arm.low(el, to); arm.elbow.position.copy(el); arm.hand.position.copy(to);
}

// ---- ストップウォッチ（60秒の場面）とスマホ（3秒の場面）。60秒のゲームはないので、スマホは持たせない
const TILT = 0.6; // 押すボタンを右手の側へ傾ける（手が口もとを隠さないため）
const watch = new THREE.Group(); torso.add(watch);
{ const r = add(new THREE.CylinderGeometry(0.105, 0.105, 0.04, 48), std(YELLOW, { roughness: 0.3 }), 0, 0, 0, watch); r.rotation.x = Math.PI / 2;
  const f = canvasTex(256, 256); f.g.fillStyle = '#fff'; f.g.fillRect(0, 0, 256, 256); label(f.g, '60', 128, 122, 118, NAVY); label(f.g, '秒', 128, 202, 48, NAVY);
  add(new THREE.CircleGeometry(0.086, 48), std('#fff', { map: f.tex }), 0, 0, 0.021, watch).rotation.z = TILT; // 本体を傾けても、文字はまっすぐ読める
  add(new THREE.CylinderGeometry(0.018, 0.018, 0.04, 20), std('#8b8f9c', { metalness: 0.6, roughness: 0.3 }), 0, 0.118, 0, watch); }
const button = add(new THREE.CylinderGeometry(0.03, 0.03, 0.026, 24), std('#e8543e', { roughness: 0.3 }), 0, 0.148, 0, watch);

const W = 0.0715, L = 0.1496, H = 0.00795;
const makePhone = (parent) => {
  const g = new THREE.Group(); parent.add(g);
  add(new RoundedBoxGeometry(W, L, H, 5, H * 0.45), std(YELLOW, { roughness: 0.35 }), 0, 0, 0, g);
  return g;
};
const hero = makePhone(scene);
const scr = canvasTex(1080, Math.round(1080 * (L * 0.965) / (W * 0.93))), sg = scr.g;
const shape = new THREE.Shape(); { const w = W * 0.93 / 2, h = L * 0.965 / 2, r = 0.008; shape.moveTo(-w + r, -h); shape.lineTo(w - r, -h); shape.absarc(w - r, -h + r, r, -Math.PI / 2, 0); shape.lineTo(w, h - r); shape.absarc(w - r, h - r, r, 0, Math.PI / 2); shape.lineTo(-w + r, h); shape.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI); shape.lineTo(-w, -h + r); shape.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5); }
const scrGeo = new THREE.ShapeGeometry(shape, 12); { const p = scrGeo.attributes.position, uv = scrGeo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (W * 0.93) + 0.5, p.getY(i) / (L * 0.965) + 0.5); }
const scrMesh = new THREE.Mesh(scrGeo, new THREE.MeshBasicMaterial({ map: scr.tex })); scrMesh.position.z = H * 0.51; hero.add(scrMesh);

const images = { play: [] };
/** ゲーム画面。実際の録画・実際のページのコマを、書き換えずに貼る（下の余りは録画と同じ地の色で埋める） */
const shot = (m) => { sg.fillStyle = '#fbf2dc'; sg.fillRect(0, 0, scr.w, scr.h); if (m) sg.drawImage(m, 0, 110, 1080, 1080 * m.height / m.width); };
/** 誘導の絵。特定の SNS の画面に似せず、押す場所だけを示す */
const guide = (sns) => {
  const w = scr.w, h = scr.h, bar = (x, y, l, c) => { sg.fillStyle = c; sg.beginPath(); sg.roundRect(x, y, l, 44, 22); sg.fill(); };
  if (sns === 'youtube') {
    sg.fillStyle = '#2b3a67'; sg.fillRect(0, 0, w, h);
    sg.fillStyle = '#ffffff55'; sg.beginPath(); sg.moveTo(440, 700); sg.lineTo(700, 850); sg.lineTo(440, 1000); sg.fill();
    sg.fillStyle = '#fff'; sg.beginPath(); sg.roundRect(60, h - 640, 900, 210, 105); sg.fill(); sg.lineWidth = 26; sg.strokeStyle = YELLOW; sg.stroke();
    label(sg, '@patto_works', 510, h - 532, 100, INK);
    bar(80, h - 350, 700, '#ffffff66'); bar(80, h - 260, 480, '#ffffff66');
  } else {
    sg.fillStyle = '#fff'; sg.fillRect(0, 0, w, h);
    sg.fillStyle = YELLOW; sg.beginPath(); sg.arc(w / 2, 420, 170, 0, 7); sg.fill(); sg.lineWidth = 14; sg.strokeStyle = INK; sg.stroke();
    label(sg, 'P', w / 2, 425, 190, INK); label(sg, '@patto_works', w / 2, 700, 90, INK);
    bar(200, 820, 680, '#d9d2c5'); bar(280, 905, 520, '#d9d2c5');
    sg.fillStyle = '#fff'; sg.beginPath(); sg.roundRect(90, 1040, 900, 210, 105); sg.fill(); sg.lineWidth = 26; sg.strokeStyle = YELLOW; sg.stroke();
    label(sg, 'SUKIMA で遊ぶ', w / 2, 1148, 96, INK);
    for (let i = 0; i < 3; i++) { sg.fillStyle = ['#ffd9cf', '#cfe9e4', '#d8e0fb'][i]; sg.fillRect(30 + i * 345, 1400, 330, 520); }
  }
};

// ---- ねこ。時間がたつと場所と姿勢が変わる（時間の経過を、文字なしで伝えるため）
const cat = new THREE.Group(); scene.add(cat);
const fur = std('#f0a04b', { roughness: 0.95 }), catBody = ball(0.13, fur, 0, 0.09, 0, cat, 1.35, 0.8, 0.9);
const catHead = new THREE.Group(); cat.add(catHead);
ball(0.085, fur, 0, 0, 0, catHead, 1.1, 0.95, 0.95); ball(0.036, white, 0, -0.026, 0.066, catHead, 1.3, 0.8, 0.7); ball(0.009, std('#d9605a'), 0, -0.01, 0.092, catHead);
for (const s of [-1, 1]) { const e = add(new THREE.ConeGeometry(0.034, 0.06, 4), fur, s * 0.055, 0.082, 0, catHead); e.rotation.z = -s * 0.25; }
const catEyes = [-1, 1].map((s) => ball(0.0115, dark, s * 0.036, 0.014, 0.076, catHead));
const tail = add(new THREE.TorusGeometry(0.085, 0.022, 10, 32, 3.6), fur, -0.17, 0.06, 0.02, cat); tail.rotation.x = 1.35;

// ---- カメラ：[回り込みの角度, 距離, 高さ, 見る x, 見る y]。上の 1/4 はテロップなので、主役は中ほどより下に置く。6 つめは見る奥行き
const CAM = [
  [0, [0.03, 4.8, 0.4, 0.03, 1.36, -0.6]], [3.2, [0.02, 5.1, 0.45, 0, 1.4, -0.6]], [4.4, [0.0, 3.5, 0.2, 0.3, 1.66, -0.6]], [5.6, [0.0, 3.4, 0.2, 0.3, 1.66, -0.6]],
  [7.0, [0.0, 5.3, 0.45, 0, 1.4, -0.6]], [13.3, [-0.05, 5.1, 0.45, 0, 1.4, -0.6]], [16.4, [0.03, 4.4, 0.3, 0.05, 1.35, -0.6]], [17.6, [0.03, 4.4, 0.3, 0.05, 1.35, -0.6]],
  [19.0, [0.0, 5.3, 0.45, 0, 1.4, -0.6]], [22.6, [0.0, 5.3, 0.45, 0, 1.4, -0.6]], [23.9, [0.0, 4.9, 0.45, 0, 1.38, -0.6]], [25.2, [0.12, 2.5, 0.42, -0.2, 0.93, 0.1]], [26.1, [0.12, 2.4, 0.42, -0.2, 0.93, 0.1]], [27.1, [0, 4.3, 0.35, -0.3, 1.22, -0.6]],
];

export function draw(t, sns = 'youtube') {
  const back = ease(t, ...REWIND), three = t >= REWIND[1] - 0.6;
  const n60 = track(COUNT60, t, false) * (1 - back), n3 = track(COUNT3, t, false);
  const hour = 9 + n60 / 60 + (three ? n3 * 3 / 3600 : 0);
  const press = track(PRESS, t, false), hit = Math.exp(-(((press % 1) - 0.5) ** 2) / 0.02); // 1 で押した瞬間
  const tired = ease(hour, 11.5, 16.4), joy = ease(t, 27.25, 27.5), fast = t > 6 && t < 17;

  // 光と空
  paintSky(hour);
  const day = 1 - ease(hour, 15.4, 16.8), k = (hour - 9) / 7.8;
  sun.color.copy(mix([[9, '#fff1d6'], [12, '#ffffff'], [14.5, '#ffeccb'], [16, '#ff9a4d'], [16.83, '#6b74d6']], hour));
  sun.intensity = lerp(0.55, 1.75, day) + 0.5 * Math.exp(-((hour - 15.9) ** 2) / 0.25);
  sun.position.set(lerp(-3.6, 3.8, k), lerp(4.2, 2.6, Math.abs(k - 0.36) * 1.5), 3.8);
  scene.environmentIntensity = lerp(0.17, 0.42, day);
  const lamp = ease(hour, 16.45, 16.75); paper.emissiveIntensity = lamp * 0.95; lampLight.intensity = lamp * 3.2;

  // 時計と札
  hourHand.rotation.z = -hour / 12 * 2 * Math.PI; minHand.rotation.z = -(hour % 1) * 2 * Math.PI;
  const mins = Math.floor(hour * 60 + 1e-6), hm = `${Math.floor(mins / 60)}時${mins % 60 ? `${mins % 60}分` : ''}`;
  if (t >= REWIND[1]) paintSign(`${Math.floor(n3 + 1e-6)}回`, `3秒・${hm}`, YELLOW); else paintSign(`${Math.floor(n60 + 1e-6)}回`, hm, '#4a74f5');

  // お茶：60 秒の側は、始めて 30 分ほどで湯気が消える
  const hot = clamp(1 - (hour - 9) / 0.6);
  steam.forEach((s, i) => { const q = (t * 0.42 + i / steam.length) % 1; s.position.set(Math.sin(q * 6 + i * 2.1) * 0.028 * (0.4 + q), 0.13 + q * 0.34, Math.cos(i * 1.7) * 0.02); s.scale.setScalar(0.07 + q * 0.13); s.material.opacity = hot * 0.75 * Math.sin(Math.PI * q) ; });
  const eaten = Math.floor(clamp((hour - 9.6) / 1.3, 0, 5));
  mikan.forEach((m, i) => { m.visible = i < 5 - eaten; }); peels.forEach((p, i) => { p.visible = i < eaten; });

  // ねこ
  const nap = hour > 13.2, place = hour < 10.7 ? [0.62, 0.36, -0.62, -0.35] : nap ? [0.6, 0.36, -0.55, -0.15] : [-0.6, 0.36, -0.6, 0.35];
  cat.position.set(place[0], place[1], place[2]); cat.rotation.y = place[3]; cat.visible = t < 24.2 || t > 26.6;
  catBody.scale.y = 0.8 + 0.035 * Math.sin(t * 2.4); catHead.position.set(0.12, nap ? 0.08 : 0.2, 0.07); catHead.rotation.z = nap ? -0.35 : 0.08 * Math.sin(t * 1.7);
  catEyes.forEach((e) => { e.scale.y = nap || (t * 0.4) % 1 < 0.05 ? 0.2 : 1.3; }); tail.rotation.z = 0.15 * Math.sin(t * 2.2);
  
  // おばあちゃん。早回しの間は、押すたびに少し姿勢が変わる
  const j = Math.floor(press), jit = fast ? 1 : 0.25, bounce = joy * Math.abs(Math.sin((t - 27.25) * 6)) * Math.exp(-(t - 27.25) * 0.5) * 0.07;
  granny.position.y = 0.3 - 0.045 * tired + bounce;
  torso.rotation.set(0.11 * tired, 0.05 * noise(j) * jit, 0.035 * noise(j + 50) * jit + 0.05 * tired);
  head.rotation.set(0.1 + 0.17 * tired - 0.05 * hit - 0.18 * joy, 0.1 * noise(j + 9) * jit, 0.06 * noise(j + 20) * jit - 0.1 * tired);
  const blink = t > 1 && (t * 0.37) % 1 < 0.035 ? 0.1 : 1, open = blink * (1 - 0.68 * tired);
  eyes.forEach(({ g, e, gl }) => { g.visible = joy < 0.5; e.scale.y = 1.25 * open; gl.visible = open > 0.45; });
  joyEyes.forEach((e) => { e.visible = joy >= 0.5; });
  brows.forEach((b, i) => { const s = i ? 1 : -1; b.rotation.z = Math.PI / 2 + s * (0.22 - 0.55 * (tired > 0.3 ? tired : 0)) * (1 - joy) ; b.position.y = 0.098 + 0.022 * joy - 0.008 * hit; });
  const smile = lerp(1, -0.75, tired); mouth.visible = joy < 0.5; mouth.rotation.z = smile > 0 ? Math.PI : 0; mouth.scale.y = Math.max(0.12, Math.abs(smile)) * 0.7; joyMouth.visible = joy >= 0.5;

  // 手：左手で持ち、右手の人さし指で押す。疲れて体が沈む分は手を上げる（ストップウォッチが卓にめり込むため）
  const lift = 0.1 * tired, held = V(-0.06, 0.29 + lift, 0.42), up = 0.035 * (1 - hit);
  watch.visible = !three; watch.position.copy(held); watch.rotation.set(-0.12, 0, -TILT); button.position.y = 0.148 - 0.012 * hit;
  const cheer = V(0, 0.62, 0.12), L0 = V(-0.165, 0.265 + lift, 0.4), R0 = three ? V(0.075, 0.29 + up, 0.43) : V(0.088 + up * 0.7, 0.452 + lift + up * 0.7, 0.43);
  const wave = 0.03 * Math.sin((t - 27) * 9) * joy;
  pose(arms[0], L0.lerp(cheer.clone().setX(-0.4).add(V(0, wave, 0)), joy)); pose(arms[1], R0.lerp(cheer.clone().setX(0.4).add(V(0, -wave, 0)), joy));
  arms.forEach((a, i) => { a.finger.visible = i === 1 && joy < 0.5; a.finger.position.copy(a.hand.position).add(three ? V(-0.05, 0, 0.01) : V(-0.043, -0.034, 0.005)); a.finger.rotation.z = three ? 1.4 : -0.9; });

  signMesh.scale.setScalar(Math.max(0.001, 1 - ease(t, 24.2, 24.5))); // このあとは画面の端で切れるので、寄るときにしまう
  // カメラ
  const [ang, dist, hgt, lx, ly, lz] = track(CAM, t);
  cam.position.set(lx + Math.sin(ang) * dist, ly + hgt, lz + Math.cos(ang) * dist); cam.lookAt(lx, ly, lz); cam.updateMatrixWorld();

  // スマホ：手もとから、カメラの前へ出てくる
  hero.visible = three;
  if (three) {
    const f = ease(t, 26.2, 27.1), from = torso.localToWorld(held.clone()), to = V(-0.0207, -0.0201, -0.374).applyMatrix4(cam.matrixWorld);
    hero.position.copy(from).lerp(to, f); hero.scale.setScalar(lerp(1.75, 1, f));
    const qa = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5, Math.PI, 0)), qb = cam.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.09 * Math.sin((t - 27) * 0.9), 0)));
    hero.quaternion.copy(qa).slerp(qb, f);
    // 録画の 5.01 秒（結果が出る瞬間）を、台本の「3.00秒」に合わせる
    if (t < 31) shot(images.play[clamp(Math.round((5.01 + t - 27.25 - images.from) * images.fps), 0, images.play.length - 1)]); else if (t < 33.2) guide(sns); else shot(images.practice);
    scr.tex.needsUpdate = true;
  }
  renderer.render(scene, cam);
}

const load = async (src) => { const i = new Image(); i.src = src; await i.decode(); return i; };
window.setImages = async ({ play, practice, from, fps }) => { images.play = await Promise.all(play.map(load)); images.practice = await load(practice); images.from = from; images.fps = fps; };
window.caption = (html, test) => { document.getElementById('cap').innerHTML = html; document.getElementById('test').hidden = !test; };
window.draw = draw;
window.ready = true;
