// 第 4 版の図（その 1：目の錯覚）。
// どの図も fig(t)。t=0 が問題の画面、t=1 が答え。途中を動かすと「本当にそうだ」と目で確かめられる。
// 「どうせ同じでしょ」で当てられないよう、錯覚と逆の差を本当に付けた図もある（バウムクーヘン）。差は SIZES にまとめ、check-v4.mjs で確かめる。
const V4 = (globalThis.V4 = {});
(() => {
  const INK = '#1c1a17', RED = '#ff3b1f', BLUE = '#2f62f0', W = 322;
  const svg = (h, body, bg = '#fff') => `<svg viewBox="0 0 ${W} ${h}" width="${W}" height="${h}" xmlns="http://www.w3.org/2000/svg"><rect width="${W}" height="${h}" fill="${bg}"/>${body}</svg>`;
  const range = (n) => Array.from({ length: n }, (_, i) => i);
  const text = (x, y, t, size = 18, extra = '') => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" ${extra}>${t}</text>`;
  const lerp = (a, b, t) => a + (b - a) * t;
  // t の一部分（a〜b）だけを 0〜1 に引きのばし、動きはじめと終わりをなめらかにする
  const seg = (t, a, b) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
  const pts = (list) => list.map((p) => p.map((n) => n.toFixed(2)).join(',')).join(' ');
  const badge = (x, y, t, fill = '#fff') => `<circle cx="${x}" cy="${y}" r="16" fill="${fill}" stroke="${INK}" stroke-width="2.5"/>${text(x, y + 7, t, 20)}`;
  const rad = (d) => (d * Math.PI) / 180;
  Object.assign(V4, { INK, RED, BLUE, W, svg, range, text, lerp, seg, pts, badge, rad });

  // 逆の差は 6% におさえる。大きすぎると錯覚に勝って見えてしまい、ひっかからない
  const SIZES = (V4.SIZES = {
    ball: '#f5c295',                       // ボールは全部この 1 色
    tileDark: 122, tileLight: 196, shadow: 0.54, // 影の中の白マス★は 196×0.54＝106
    swatch: [106, 140, 174],               // 見本 A・B・C。A が★とまったく同じ色
    table: { long: 130, short: 67, angle: 58 },  // 2 つの天板は同じ平行四辺形
    cake: { top: 1.06, bottom: 1 },
    cats: [74, 74],                        // 手前・奥。画面の上ではまったく同じ
    contrail: { gap: 98, slope: 1.05, step: 16 },
  });

  // --- ボールの色（ムンカー錯視） ---
  V4.munker = (t) => {
    const H = 234, s = 3, colors = ['#e8202a', '#12a84b', '#2c3fe0'], fade = 1 - seg(t, 0.1, 0.8);
    const balls = [[56, 60, 0], [161, 50, 1], [266, 62, 2], [106, 124, 2], [216, 120, 0], [54, 184, 1], [161, 190, 0], [268, 182, 2]];
    const rows = range(Math.ceil(H / s)), stripe = (c, clip) => `<g opacity="${fade}" ${clip ?? ''}>${rows.filter((i) => i % 3 === c).map((i) => `<rect x="0" y="${i * s}" width="${W}" height="${s}" fill="${colors[c]}"/>`).join('')}</g>`;
    // 後ろに 3 色のしま → ボール → ボールの上には「自分の番の色以外」の 2 色だけを重ねる
    return svg(H, `<g opacity="${fade}">${[0, 1, 2].map((c) => stripe(c)).join('')}</g>${balls.map(([x, y, k], n) => `<clipPath id="mb${n}"><circle cx="${x}" cy="${y}" r="36"/></clipPath><circle cx="${x}" cy="${y}" r="36" fill="${SIZES.ball}"/>${[0, 1, 2].filter((c) => c !== k).map((c) => stripe(c, `clip-path="url(#mb${n})"`)).join('')}`).join('')}`);
  };

  // --- 影の中のマス（チェッカーシャドウ錯視） ---
  V4.checker = (t) => {
    const H = 344, n = 5, g = (v) => `rgb(${v},${v},${v})`, B = Math.round(SIZES.tileLight * SIZES.shadow);
    // 盤を斜め上から見た形。i が右奥、j が左奥
    const P = (i, j) => [153 + i * 32 - j * 29, 232 - i * 17 - j * 21];
    const quad = (i, j) => pts([P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]);
    const mid = (i, j) => P(i + 0.5, j + 0.5);
    const cells = range(n).flatMap((i) => range(n).map((j) => `<polygon points="${quad(i, j)}" fill="${g((i + j) % 2 ? SIZES.tileLight : SIZES.tileDark)}" stroke="${g((i + j) % 2 ? SIZES.tileLight : SIZES.tileDark)}" stroke-width=".6"/>`)).join('');
    const star = [2, 1], out = seg(t, 0.05, 0.45), move = seg(t, 0.45, 0.95), sx = (i) => 74 + i * 87;
    // ★のマスを切りぬいて、同じ色の見本 A の上へ運ぶ
    const [mx, my] = mid(...star), chip = `<g transform="translate(${lerp(0, sx(0) - mx, move)} ${lerp(0, 279 - my, move)})"><polygon points="${quad(...star)}" fill="${g(B)}"/>${text(mx, my + 8, '★', 20, `style="fill:#fff"`)}</g>`;
    const swatches = SIZES.swatch.map((v, i) => `<rect x="${sx(i) - 38}" y="258" width="76" height="42" rx="6" fill="${g(v)}"/>${badge(sx(i), 320, 'ABC'[i], '#ffd23f')}`).join('');
    const edge = `<polygon points="${pts([P(0, 0), P(n, 0), [P(n, 0)[0], P(n, 0)[1] + 14], [P(0, 0)[0], P(0, 0)[1] + 14]])}" fill="#3d6b52"/><polygon points="${pts([P(0, 0), P(0, n), [P(0, n)[0], P(0, n)[1] + 14], [P(0, 0)[0], P(0, 0)[1] + 14]])}" fill="#5a9474"/>`;
    // 円柱は右奥に立て、影は手前の左へのばす。影の芯は B のマス全体をおおう
    const [cx, cy] = P(4.1, 2.1), blur = 'filter="url(#soft)"';
    const shade = `<g style="isolation:isolate"><clipPath id="board"><polygon points="${pts([P(0, 0), P(n, 0), P(n, n), P(0, n)])}"/></clipPath><g clip-path="url(#board)"><polygon ${blur} points="${pts([[cx - 24, cy - 24], [cx + 26, cy + 16], P(2.6, -0.8), P(-0.8, 0.4), P(-0.6, 2.35), P(2.2, 2.75)])}" fill="#000" fill-opacity="${1 - SIZES.shadow}"/></g></g>`;
    const cyl = `<path d="M${cx - 30} ${cy - 92} V${cy} A30 13 0 0 0 ${cx + 30} ${cy} V${cy - 92} Z" fill="url(#green)"/><ellipse cx="${cx}" cy="${cy - 92}" rx="30" ry="13" fill="#a9e3bd"/>`;
    return svg(H, `<defs><filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3.2"/></filter><linearGradient id="green"><stop offset="0" stop-color="#2d7a4c"/><stop offset=".55" stop-color="#55b87b"/><stop offset="1" stop-color="#8ad8a6"/></linearGradient></defs>
      <g opacity="${1 - out}">${cells}${shade}${edge}${cyl}</g>${swatches}${chip}<g opacity="${seg(t, 0.8, 1)}">${text(161, 150, 'まわりを消して重ねると、', 19)}${text(161, 178, 'Aとまったく同じ色', 19)}</g>`, '#f3efe6');
  };

  // --- 2 つのテーブル（シェパードのテーブル） ---
  V4.tables = (t) => {
    const H = 226, { long: a, short: b, angle } = SIZES.table, dir = (d, r) => [r * Math.cos(rad(d)), -r * Math.sin(rad(d))];
    const add = (p, q) => [p[0] + q[0], p[1] + q[1]];
    // 同じ平行四辺形を、左は長い辺を奥へ、右は長い辺を横へ向けて置く（右は左を angle 度まわしただけ）
    const top = (o, d) => { const u = dir(d, b), v = dir(d + angle, a); return [o, add(o, u), add(add(o, u), v), add(o, v)]; };
    const center = (q) => [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2];
    const L = top([10, 158], 0), R0 = top([0, 0], -angle), rc = center(R0), at = [235, 104], R = R0.map((p) => [p[0] - rc[0] + at[0], p[1] - rc[1] + at[1]]);
    const leg = ([x, y], h) => `<rect x="${x - 5}" y="${y}" width="10" height="${h}" fill="#7a4a22" stroke="${INK}" stroke-width="2"/>`;
    const apron = (p, q) => `<polygon points="${pts([p, q, [q[0], q[1] + 13], [p[0], p[1] + 13]])}" fill="#8f5a2c" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`;
    const slab = (q, fill, op = 1) => `<polygon points="${pts(q)}" fill="${fill}" fill-opacity="${op}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`;
    const [cx, cy] = center(L), m = seg(t, 0.1, 0.9), gx = lerp(0, at[0] - cx, m), gy = lerp(0, at[1] - cy, m) - 26 * Math.sin(Math.PI * m);
    const byX = [...R].sort((p, q) => q[1] - p[1]).slice(0, 2).sort((p, q) => p[0] - q[0]), back = [...R].sort((p, q) => p[1] - q[1]).slice(0, 2);
    return svg(H, `<rect y="150" width="${W}" height="76" fill="#e9dcc3"/>
      ${leg(add(L[3], [6, 0]), 100)}${leg(add(L[2], [-6, 0]), 100)}${leg(add(L[0], [7, 0]), 56)}${leg(add(L[1], [-7, 0]), 56)}${apron(L[0], L[1])}${apron(L[1], L[2])}${slab(L, '#e2a45c')}
      ${back.map((p) => leg(add(p, [p[0] < at[0] ? 8 : -8, 0]), 84)).join('')}${byX.map((p, i) => leg(add(p, [i ? -7 : 7, 0]), 72)).join('')}${apron(byX[0], byX[1])}${apron(back.sort((p, q) => p[0] - q[0])[0], byX[0])}${slab(R, '#7fb6e8')}
      ${t > 0 ? `<g transform="translate(${gx} ${gy}) rotate(${angle * m} ${cx} ${cy})">${slab(L, '#ff8a5c', 0.82)}</g>` : ''}`, '#f6f1e4');
  };

  // --- バウムクーヘン（ジャストロー錯視） ---
  V4.cake = (t) => {
    const H = 240, half = 33, piece = (k, op = 1) => {
      const arc = (r) => { const x = r * k * Math.sin(rad(half)), y = -r * k * Math.cos(rad(half)); return [x, y]; };
      const wedge = (r0, r1, fill, st = '') => { const [a, b] = arc(r1), [c, d] = arc(r0); return `<path d="M${-a} ${b} A${r1 * k} ${r1 * k} 0 0 1 ${a} ${b} L${c} ${d} A${r0 * k} ${r0 * k} 0 0 0 ${-c} ${d} Z" fill="${fill}" ${st}/>`; };
      return `<g opacity="${op}">${range(9).map((i) => wedge(130 + i * 7.1, 130 + (i + 1) * 7.1, i % 2 ? '#c98238' : '#f7d791')).join('')}${wedge(188, 194, '#8a4b20')}${wedge(130, 194, 'none', `stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"`)}</g>`;
    };
    const m = seg(t, 0.1, 0.85), low = 300, high = 214;
    // 上のほうが 5% 大きい。答えでは上を下に重ね、はみ出しを見せる
    return svg(H, `<g transform="translate(161 ${lerp(high, low + 4, m)})">${t > 0 ? '' : piece(SIZES.cake.top)}</g><g transform="translate(161 ${low})">${piece(SIZES.cake.bottom)}</g>
      ${t > 0 ? `<g transform="translate(161 ${lerp(high, low + 5, m)})">${piece(SIZES.cake.top, lerp(1, 0.72, m))}</g><g transform="translate(161 ${low})" opacity="${m}"><path d="${(() => { const r = 194, q = 130, x = (n) => n * Math.sin(rad(half)), y = (n) => -n * Math.cos(rad(half)); return `M${-x(r)} ${y(r)} A${r} ${r} 0 0 1 ${x(r)} ${y(r)} L${x(q)} ${y(q)} A${q} ${q} 0 0 0 ${-x(q)} ${y(q)} Z`; })()}" fill="none" stroke="${BLUE}" stroke-width="3.5"/></g>` : ''}
      ${badge(24, 30, '上', '#ffd23f')}${badge(24, 158, '下', '#ffd23f')}`, '#e8f1f5');
  };

  // --- ビルのうしろの飛行機雲（ポッゲンドルフ錯視） ---
  V4.contrail = (t) => {
    const H = 262, { gap, slope, step } = SIZES.contrail, x0 = 100, x1 = x0 + gap, yIn = 209, yOut = yIn - gap * slope, clear = 1 - seg(t, 0.1, 0.55), grow = seg(t, 0.45, 0.95);
    const cloud = (xa, ya, xb, yb, c = '#fff', w = 7) => `<path d="M${xa} ${ya} L${xb} ${yb}" stroke="${c}" stroke-width="${w}" stroke-linecap="butt"/>`;
    const outs = [-1, 0, 1].map((k) => yOut + k * step), len = 46;
    const win = range(7).flatMap((r) => range(4).map((c) => `<rect x="${x0 + 7 + c * 23}" y="${34 + r * 36}" width="16" height="22" fill="${(r * 3 + c) % 4 ? '#bfe0f5' : '#ffe27a'}" stroke="${INK}" stroke-width="1.5"/>`)).join('');
    return svg(H, `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f7fd6"/><stop offset="1" stop-color="#8cc7f2"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#sky)"/>
      ${cloud(x0 - 78, yIn + 78 * slope, x0, yIn)}${outs.map((y, i) => `<g opacity="${i === 1 ? 1 : lerp(1, 0.35, grow)}">${cloud(x1, y, x1 + len, y - len * slope)}</g>`).join('')}
      ${t > 0 ? cloud(x0, yIn, lerp(x0, x1, grow), lerp(yIn, yOut, grow), RED, 5) : ''}
      <g opacity="${lerp(0.14, 1, clear)}"><rect x="${x0}" y="14" width="${gap}" height="260" fill="#c9b79c" stroke="${INK}" stroke-width="2.5"/>${win}</g>
      ${outs.map((y, i) => { const bx = x1 + len + 40, by = yOut - len * slope + (i - 1) * 35; return `<path d="M${x1 + len + 4} ${y - len * slope - 3} L${bx - 16} ${by}" stroke="#ffd23f" stroke-width="2.5"/>${badge(bx, by, 'ABC'[i], '#ffd23f')}`; }).join('')}`);
  };

  // --- うずまき（フレーザー錯視） ---
  V4.spiral = (t) => {
    const H = 300, cx = 161, cy = 150, n = 36, step = (2 * Math.PI) / n, ratio = 0.8, rings = range(8).map((k) => 136 * ratio ** k);
    const at = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)], line = (p, q, c, w) => `<path d="M${p.map((v) => v.toFixed(1)).join(' ')} L${q.map((v) => v.toFixed(1)).join(' ')}" stroke="${c}" stroke-width="${w.toFixed(2)}"/>`;
    // 円の上に、ななめのひもを白黒交互に並べる。ひもの中心はどれも同じ円の上にあり、円は 1 本もずれていない
    const cord = rings.map((r) => ['#fff', '#111'].map((c, odd) => range(n / 2).map((i) => { const a = (i * 2 + odd) * step, s = step * 0.78, d = r * 0.042; return line(at(r - d, a - s), at(r + d, a + s), c, r * 0.05); }).join('')).join('')).join('');
    // 地のもようも、輪ごとに少しずつまわして、うずの流れに見せる
    const back = range(9).map((k) => { const r1 = Math.min(150, 136 * ratio ** (k - 1)), r0 = 136 * ratio ** k; return range(n / 2).map((i) => { const a = (i * 2 + k * 1.15) * step, d = step * 0.95; return `<polygon points="${pts([at(r1, a + d), at(r1, a + d + step / 2), at(r1, a + d + step), at(r0, a + step), at(r0, a + step / 2), at(r0, a)])}" fill="#6f9bd8"/>`; }).join(''); }).join('');
    const go = t <= 0 ? 0 : seg(t, 0.05, 0.95) * 359.9, R = rings[1], [px, py] = at(R, rad(-90 + go)), [sx, sy] = at(R, rad(-90));
    return svg(H, `<circle cx="${cx}" cy="${cy}" r="150" fill="#c9d8ea"/>${back}${cord}<circle cx="${cx}" cy="${cy}" r="9" fill="#111"/>
      ${t > 0 ? `<path d="M${sx} ${sy} A${R} ${R} 0 ${go > 180 ? 1 : 0} 1 ${px} ${py}" fill="none" stroke="${RED}" stroke-width="7"/>` : ''}<circle cx="${px}" cy="${py}" r="9" fill="${RED}" stroke="#fff" stroke-width="3"/>`, '#fff');
  };

  // --- ろうかのネコ（ポンゾ錯視） ---
  V4.cats = (t) => {
    const H = 262, vx = 196, vy = 66, hide = 1 - seg(t, 0.05, 0.45), m = seg(t, 0.45, 0.92);
    // 足もとを (x,y) に置いて、高さ h ちょうどに描く
    const cat = (x, y, h, fill) => { const k = h / 100; return `<g transform="translate(${x} ${y}) scale(${k})"><path d="M20 -14 Q46 -8 40 -40 Q38 -52 46 -58" fill="none" stroke="${INK}" stroke-width="13" stroke-linecap="round"/><path d="M20 -14 Q46 -8 40 -40 Q38 -52 46 -58" fill="none" stroke="${fill}" stroke-width="7" stroke-linecap="round"/><path d="M-26 -2 Q-32 -46 -12 -56 H12 Q32 -46 26 -2 Z" fill="${fill}" stroke="${INK}" stroke-width="3.5"/><path d="M-27 -92 L-25 -98 L-8 -88 H8 L25 -98 L27 -70 Q26 -46 0 -46 Q-26 -46 -27 -70 Z" fill="${fill}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><circle cx="-11" cy="-70" r="3.8" fill="${INK}"/><circle cx="11" cy="-70" r="3.8" fill="${INK}"/><path d="M-6 -60 Q-3 -56 0 -60 Q3 -56 6 -60" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/><path d="M-9 -2 V-20 M9 -2 V-20" stroke="${INK}" stroke-width="3" stroke-linecap="round"/></g>`; };
    const to = (x, y, k) => [lerp(x, vx, k), lerp(y, vy, k)];
    const depth = range(9).map((i) => 1 - 1 / (1 + i * 0.42)), box = [[-60, 300], [W + 60, 300], [W + 60, -70], [-60, -70]], end = 0.8;
    const face = (i, j, fill) => `<polygon points="${pts([box[i], box[j], to(...box[j], end), to(...box[i], end)])}" fill="${fill}"/>`;
    const ringLine = depth.map((k) => `<polyline points="${pts([to(...box[3], k), to(...box[0], k), to(...box[1], k), to(...box[2], k)])}" fill="none" stroke="#6b5a45" stroke-width="${2.4 * (1 - k) + 0.5}"/>`).join('');
    const boards = range(9).map((i) => { const x = -60 + ((W + 120) / 8) * i; return `<path d="M${x} 300 L${to(x, 300, end).join(' ')}" stroke="#6b5a45" stroke-width="1.3"/>`; }).join('');
    const door = (k0, k1, side) => { const f = (k, y) => to(side, y, k); return `<polygon points="${pts([f(k0, 300), f(k0, -10), f(k1, -10), f(k1, 300)])}" fill="#b8713a" stroke="${INK}" stroke-width="1.5"/>`; };
    const [a, c] = SIZES.cats, base = 190;
    const spots = [[92, 246, 100, a, '#ff9a5c'], [204, 134, 222, c, '#ff9cc2']];
    return svg(H, `<g opacity="${hide}">${face(0, 1, '#c99f6b')}${face(3, 0, '#efe2c4')}${face(1, 2, '#dfcfab')}${face(2, 3, '#f8f1de')}${boards}${ringLine}${door(0.3, 0.45, -60)}${door(0.55, 0.62, -60)}${door(0.3, 0.45, W + 60)}${door(0.55, 0.62, W + 60)}<polygon points="${pts(box.map((p) => to(...p, end)))}" fill="#9fd6ff" stroke="${INK}" stroke-width="1.5"/></g>
      ${spots.map(([x, y, tx, h, f]) => cat(lerp(x, tx, m), lerp(y, base, m), h, f)).join('')}
      ${spots.map(([x, y, tx, h], i) => badge(lerp(i ? x + 56 : x - 52, tx, m), lerp(y - 26, base + 34, m), 'AB'[i], '#ffd23f')).join('')}
      <g opacity="${m}"><path d="M20 ${base - a} H302 M20 ${base} H302" stroke="${RED}" stroke-width="2" stroke-dasharray="6 4"/></g>`, '#f6f1e4');
  };

  // --- ない三角形（カニッツァの三角形） ---
  V4.kanizsa = (t) => {
    const H = 262, c = [161, 146], R = 100, m = seg(t, 0.1, 0.9), P = (d, r = R) => [c[0] + r * Math.cos(rad(d)), c[1] + r * Math.sin(rad(d))];
    const ang = [-90, 30, 150];
    // 切れこみの入った丸 3 つと、V 字 3 本だけ。三角形はどこにもかいていない
    const pac = ang.map((d, i) => { const [x, y] = P(d), turn = m * [70, 130, -120][i], r = 40, a0 = rad(d + 180 - 30), a1 = rad(d + 180 + 30); return `<g transform="rotate(${turn} ${x} ${y})"><path d="M${x} ${y} L${x + r * Math.cos(a1)} ${y + r * Math.sin(a1)} A${r} ${r} 0 1 1 ${x + r * Math.cos(a0)} ${y + r * Math.sin(a0)} Z" fill="${INK}"/></g>`; }).join('');
    const vee = ang.map((d, i) => { const [x, y] = P(d + 180, 97), L = 52, a = (s) => rad(d + s * 30); return `<g transform="translate(${m * 26 * Math.cos(rad(d + 180))} ${m * 20 * Math.sin(rad(d + 180)) + (i === 0 ? -m * 14 : 0)}) rotate(${m * [0, 28, -28][i]} ${x} ${y})"><path d="M${x + L * Math.cos(a(1))} ${y + L * Math.sin(a(1))} L${x} ${y} L${x + L * Math.cos(a(-1))} ${y + L * Math.sin(a(-1))}" fill="none" stroke="${INK}" stroke-width="4"/></g>`; }).join('');
    return svg(H, vee + pac, '#ffd23f');
  };
})();
