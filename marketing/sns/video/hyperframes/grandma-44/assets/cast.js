// 人物の絵の部品。Issue #46 の illust-grandma/scene.html（ブランチ claude/issue-46-20261226-0025）から、
// この試作に要る「05-peek」の分だけを写した。絵を直すときは、向こうと食い違わないように両方を直す。
// 実時間も乱数も使わず、秒 t だけで絵が決まる（HyperFrames が 1 コマずつ時刻を指定して撮るため）。
const INK = '#1c1a17', SKIN = '#ffd9b8';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const lerp2 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
/** a 秒から b 秒にかけて 0→1（なめらかに） */
const ease = (t, a, b) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
/** 行き過ぎて戻る 0→1（跳ねる・乗り出す動き） */
const back = (t, a, b) => { const k = clamp((t - a) / (b - a)) - 1; return 1 + 2.7 * k ** 3 + 1.7 * k ** 2; };
const wave = (t, hz, ph = 0) => Math.sin(2 * Math.PI * (t * hz + ph));
const st = (w) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;

// ---- 登場人物（全員、頭の中心が原点・頭の半径 100） ----
const CAST = {
  grandma: { top: '#e0352b', hair: '#d5d6e0', sw: 135 },
  son: { top: '#4a74f5', hair: '#2f2925', sw: 165 },
  mother: { top: '#1f9e6e', hair: '#8a5230', sw: 135 },
  kid: { top: '#ffd23f', hair: '#2f2925', sw: 112 },
};

function hairBack(who, c) {
  if (who === 'grandma') return `<circle cx="0" cy="-128" r="50" fill="${c}" ${st(9)}/><path d="M-26 -140 q26 -26 52 0" fill="none" ${st(5)}/><circle cx="0" cy="-12" r="112" fill="${c}" ${st(9)}/>`;
  if (who === 'mother') return `<path d="M-116 100 C-140 -20 -120 -126 0 -126 C120 -126 140 -20 116 100 Q60 130 0 118 Q-60 130 -116 100Z" fill="${c}" ${st(9)}/>`;
  return '';
}
function hairFront(who, c) {
  if (who === 'grandma') return `<path d="M-101 -4 C-108 -88 -50 -114 0 -110 C50 -114 108 -88 101 -4 C92 -44 52 -62 6 -84 C-40 -62 -90 -48 -101 -4Z" fill="${c}" ${st(8)}/>`;
  if (who === 'mother') return `<path d="M-100 6 C-112 -84 -54 -116 0 -114 C56 -116 112 -84 100 6 C84 -34 66 -58 44 -72 C10 -40 -60 -34 -100 6Z" fill="${c}" ${st(8)}/>`;
  if (who === 'son') return `<path d="M-103 0 C-118 -72 -92 -124 -28 -122 L-8 -138 L10 -122 C80 -128 120 -76 103 0 L90 -34 L62 -60 L30 -44 L-4 -62 L-40 -44 L-70 -58 L-90 -32Z" fill="${c}" ${st(8)}/>`;
  return `<path d="M-104 14 C-120 -90 -52 -122 0 -118 C52 -122 120 -90 104 14 L88 -22 Q0 -48 -88 -22Z" fill="${c}" ${st(8)}/><path d="M-6 -118 q4 -28 28 -30" fill="none" ${st(9)}/>`;
}

function eye(x, kind, look) {
  const e = (d, w = 9) => `<path d="${d}" fill="none" ${st(w)}/>`;
  if (kind === 'closed') return e(`M${x - 17} 4 q17 13 34 0`);
  if (kind === 'happy') return e(`M${x - 18} 12 q18 -26 36 0`);
  if (kind === 'tight') { const s = x < 0 ? 1 : -1; return e(`M${x - 15 * s} -10 L${x + 13 * s} 4 L${x - 15 * s} 18`); }
  if (kind === 'wide') return `<circle cx="${x}" cy="2" r="23" fill="#fff" ${st(7)}/><circle cx="${x + look[0] * 7}" cy="${2 + look[1] * 8}" r="9" fill="${INK}"/>`;
  return `<ellipse cx="${x + look[0] * 5}" cy="${3 + look[1] * 6}" rx="10" ry="14" fill="${INK}"/><circle cx="${x + look[0] * 5 + 4}" cy="${-2 + look[1] * 6}" r="4" fill="#fff"/>`;
}
const MOUTH = {
  smile: `<path d="M-22 46 q22 20 44 0" fill="none" ${st(8)}/>`,
  firm: `<path d="M-18 52 q18 7 36 0" fill="none" ${st(8)}/>`,
  hmm: `<path d="M-20 54 q12 -12 22 0 t20 -2" fill="none" ${st(8)}/>`,
  open: `<path d="M-34 38 H34 Q32 86 0 86 Q-32 86 -34 38Z" fill="#8c1f1a" ${st(8)}/><path d="M-20 72 q20 -16 40 0 q-20 18 -40 0Z" fill="#ff8d7a"/>`,
  oh: `<ellipse cx="0" cy="58" rx="19" ry="24" fill="#8c1f1a" ${st(8)}/>`,
  teeth: `<rect x="-30" y="42" width="60" height="28" rx="12" fill="#fff" ${st(7)}/><path d="M-10 42 V70 M10 42 V70 M-30 56 H30" fill="none" ${st(4)}/>`,
};
const BROW = { calm: [0, 0], up: [-12, 0], worry: [-4, -10], strong: [6, 10] };

/** 腕：肩から手まで。bend は肘の張り出し（外向き）、drop は肘の下がり。手は世界座標 */
function arm(p, side, hand, bend = 60, drop = 50) {
  const c = CAST[p.who], sx = side * (c.sw - 34), sy = 178;
  const hx = (hand[0] - p.x) / p.s, hy = (hand[1] - p.y) / p.s;
  const d = `M${sx} ${sy} Q${(sx + hx) / 2 + side * bend} ${(sy + hy) / 2 + drop} ${hx} ${hy}`;
  return `<path d="${d}" fill="none" stroke="${INK}" stroke-width="78" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${c.top}" stroke-width="60" stroke-linecap="round"/>`
    + `<circle cx="${hx}" cy="${hy}" r="33" fill="${SKIN}" ${st(9)}/>`;
}

/** 人物 1 人。L・R は画面の左・右の手（世界座標。なければ描かない）。front: false の手は体の後ろに描く */
function person(o) {
  const p = { s: 1, tilt: 0, look: [0, 0], eyes: 'open', mouth: 'smile', brow: 'calm', blush: 0.55, ...o };
  const c = CAST[p.who], [lx, ly] = p.look;
  const arms = [['L', -1], ['R', 1]].filter(([k]) => p[k]).map(([k, side]) => arm(p, side, p[k], p.bend, p.drop)).join('');
  const w = c.sw, body = `<path d="M${-w} 900 V215 Q${-w} 128 ${-w + 78} 122 Q0 104 ${w - 78} 122 Q${w} 128 ${w} 215 V900Z" fill="${c.top}" ${st(10)}/>`;
  const wear = p.who === 'grandma'
    // 白いブラウスの上に赤いカーディガン（前開き・黄色いボタン）
    ? `<path d="M-52 114 L0 250 L52 114 Q0 100 -52 114Z" fill="#fff" ${st(8)}/><path d="M0 250 V900" ${st(8)}/>${[300, 380, 460].map((y) => `<circle cx="20" cy="${y}" r="11" fill="#ffd23f" ${st(5)}/>`).join('')}`
    : p.who === 'son' ? `<path d="M-46 116 Q0 160 46 116" fill="none" ${st(9)}/>`
    : p.who === 'mother' ? `<path d="M-50 114 Q0 100 50 114 L44 142 Q0 128 -44 142Z" fill="#fff4e0" ${st(8)}/>`
    : `<path d="M-46 116 Q0 152 46 116" fill="none" ${st(9)}/><path d="M${-w + 5} 262 H${w - 5} M${-w + 5} 312 H${w - 5}" stroke="#ff5b3a" stroke-width="20"/>`;
  const [bDy, bSl] = BROW[p.brow];
  const brows = `<path d="M-60 ${-42 + bDy - bSl} L-26 ${-42 + bDy + bSl} M60 ${-42 + bDy - bSl} L26 ${-42 + bDy + bSl}" fill="none" ${st(p.who === 'grandma' ? 7 : 9)}/>`;
  const glasses = p.who !== 'grandma' ? '' : `<g fill="#ffffff66" ${st(8)}><circle cx="-43" cy="4" r="35"/><circle cx="43" cy="4" r="35"/><path d="M-9 0 q9 -8 18 0" fill="none"/></g>`
    + (p.glint ? `<g opacity="${p.glint}"><path d="M-60 24 L-30 -22 L-16 -16 L-46 32Z M26 24 L56 -22 L70 -16 L40 32Z" fill="#fff"/></g>` : '');
  const wrinkle = p.who !== 'grandma' ? '' : `<path d="M-62 48 q-6 14 2 24 M62 48 q6 14 -2 24" fill="none" stroke="#c98f68" stroke-width="5" stroke-linecap="round"/>`;
  const head = `<g transform="translate(${p.hx ?? 0} ${p.hy ?? 0}) rotate(${p.tilt} 0 90)">${hairBack(p.who, c.hair)}`
    + `<circle cx="-98" cy="10" r="20" fill="${SKIN}" ${st(8)}/><circle cx="98" cy="10" r="20" fill="${SKIN}" ${st(8)}/><circle r="100" fill="${SKIN}" ${st(10)}/>`
    + `<g clip-path="url(#face)"><g transform="translate(${lx * 16} ${ly * 14 + 8})"><g fill="#ff8d7a" opacity="${p.blush}"><ellipse cx="-66" cy="38" rx="20" ry="13"/><ellipse cx="66" cy="38" rx="20" ry="13"/></g>${wrinkle}</g></g><g transform="translate(${lx * 16} ${ly * 14 + 8})">`
    + `${brows}${eye(-43, p.eyes, p.look)}${eye(43, p.eyes, p.look)}${glasses}${MOUTH[p.mouth]}</g>${hairFront(p.who, c.hair)}</g>`;
  const neck = `<path d="M-28 80 V126 H28 V80Z" fill="${SKIN}" ${st(8)}/>`;
  return `<g transform="translate(${p.x} ${p.y}) scale(${p.s})">${neck}${body}${wear}${p.armsBehindHead ? arms + head : head + arms}</g>`;
}

/** スマホの背面（画面は決して見せない） */
const phone = (x, y, rot = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><rect x="-62" y="-112" width="124" height="224" rx="24" fill="#39415f" ${st(10)}/>`
  + `<rect x="-46" y="-96" width="46" height="58" rx="14" fill="#5a6488" ${st(6)}/><circle cx="-23" cy="-80" r="8" fill="${INK}"/><circle cx="-23" cy="-55" r="8" fill="${INK}"/></g>`;
const thumb = (x, y) => `<circle cx="${x}" cy="${y}" r="27" fill="${SKIN}" ${st(8)}/>`;

// ---- 部屋 ----
const DOTS = `<pattern id="dots" width="56" height="56" patternUnits="userSpaceOnUse"><circle cx="28" cy="28" r="5" fill="${INK}" opacity=".08"/></pattern>`;
const wall = (c, win = true) => `<rect x="-200" y="-200" width="1480" height="2320" fill="${c}"/><rect x="-200" y="-200" width="1480" height="2320" fill="url(#dots)"/>`
  + (win ? `<g ${st(10)}><rect x="330" y="455" width="420" height="330" rx="22" fill="#bfe3ff"/><path d="M330 700 q90 -60 190 -8 t230 -20 V763 a22 22 0 0 1 -22 22 H352 a22 22 0 0 1 -22 -22Z" fill="#fff"/><path d="M540 455 V785 M330 610 H750" fill="none"/></g>` : '');
/** こたつ。テロップが載る下半分は柄を薄くして、字を読みやすくする */
const kotatsu = (y = 1185) => `<path d="M-60 ${y + 40} H1140 V2100 H-60Z" fill="#3a5fd0" ${st(10)}/><g stroke="#4f74e6" stroke-width="16" fill="none">${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<path d="M${-60 + i * 170} ${y + 60} V2100"/>`).join('')}${[1, 2, 3, 4].map((i) => `<path d="M-60 ${y + 60 + i * 165} H1140"/>`).join('')}</g>`
  + `<rect x="-40" y="${y}" width="1160" height="58" rx="20" fill="#c98148" ${st(10)}/><path d="M10 ${y + 24} H400 M520 ${y + 32} H1040" stroke="#a8632f" stroke-width="6" stroke-linecap="round"/>`;
/** ゆっくり寄る（止め絵に見せない） */
const cam = (z, inner, cx = 540, cy = 860) => `<g transform="translate(${cx} ${cy}) scale(${z}) translate(${-cx} ${-cy})">${inner}</g>`;
const blink = (t, ...at) => (at.some((a) => t >= a && t < a + 0.13) ? 'closed' : 'open');

/** 家族が顔を寄せて、スマホを覗き込む（t 秒の絵を SVG の文字列で返す） */
const peek = (t) => {
  const k = back(t, 0, 0.5), nod = Math.max(0, wave(t, 0.9, -0.1)) * 16;
  return cam(1 + t * 0.015, wall('#bfe8d6', false)
    + person({ who: 'son', x: lerp(150, 268, k), y: 660 + nod, s: 1.06, tilt: 9 * k, look: [0.7, 1], eyes: blink(t, 1.2, 2.4), mouth: 'firm' })
    + person({ who: 'mother', x: lerp(950, 812, k), y: 655, s: 1.02, tilt: lerp(-4, -13, ease(t, 0.7, 1.2)), look: [-0.7, 1], eyes: blink(t, 0.9, 2.1), mouth: 'hmm', brow: 'worry' })
    + person({ who: 'kid', x: lerp(930, 800, k), y: 930, s: 0.94, tilt: -10 * k, look: [-0.9, 0.8], eyes: 'wide', mouth: 'oh', brow: 'up' })
    + person({ who: 'grandma', x: 480, y: 850, s: 1.16, tilt: -2, look: [0.1, 0.9], eyes: blink(t, 1.6), L: [412, 1146], R: [558, 1146], bend: 46, drop: 40 })
    + phone(485, 1104) + thumb(419, 1138) + thumb(551, 1138) + kotatsu(1205));
};
