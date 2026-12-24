// 第 4 版の図（その 2：身近なものの思い込み）。約束ごとは figures-v4-illusion.js と同じで、fig(0) が問題、fig(1) が答え。
// 動きや量はすべて式で計算して描く。「それらしく見える絵」を手で置くと、答えの証拠にならないため。
(() => {
  const V4 = globalThis.V4, { INK, RED, BLUE, W, svg, range, text, lerp, seg, pts, badge, rad } = V4;
  const line = (d, c = INK, w = 3, extra = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
  const head = (x, y, deg, c = INK, s = 11, w = 4) => line(`M${x + s * Math.cos(rad(deg + 145))} ${y + s * Math.sin(rad(deg + 145))} L${x} ${y} L${x + s * Math.cos(rad(deg - 145))} ${y + s * Math.sin(rad(deg - 145))}`, c, w);
  const poly = (list) => 'M' + list.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join(' L');
  Object.assign(V4, { line, head, poly });

  // --- テニスボール 3 個の缶。高さは直径 3 個分、1 周は直径の 3.14 倍 ---
  V4.can = (t) => {
    const H = 258, r = 33, x = 120, top = 28, h = r * 6, m = seg(t, 0.1, 0.9), circ = 2 * Math.PI * r, base = top + h;
    // ふちに巻いた赤いテープをほどいて、缶の横にまっすぐ立てる（長さは変えない）
    const tapeX = 214, left = circ * (1 - m), a = left / r;
    const wrap = m < 1 ? line(poly(range(41).map((i) => { const k = Math.PI / 2 - (a / 40) * i; return [x + (r + 5) * Math.cos(k), top + 9 * Math.sin(k)]; })), RED, 6) : '';
    return svg(H, `<defs><radialGradient id="tb" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="#f1ff7a"/><stop offset=".65" stop-color="#cde23c"/><stop offset="1" stop-color="#93a81e"/></radialGradient></defs>
      <ellipse cx="${x}" cy="${base + 3}" rx="${r + 14}" ry="9" fill="#00000022"/>
      ${[0, 1, 2].map((i) => { const y = top + r + i * 2 * r; return `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#tb)" stroke="${INK}" stroke-width="2"/>${line(`M${x - 27} ${y - 17} Q${x - 2} ${y} ${x - 27} ${y + 17} M${x + 27} ${y - 17} Q${x + 2} ${y} ${x + 27} ${y + 17}`, '#fff', 3)}`; }).join('')}
      <path d="M${x - r - 4} ${top} V${base} A${r + 4} 9 0 0 0 ${x + r + 4} ${base} V${top}" fill="#bfe3ff" fill-opacity=".28" stroke="${INK}" stroke-width="2.5"/><ellipse cx="${x}" cy="${top}" rx="${r + 4}" ry="9" fill="#fff" fill-opacity=".5" stroke="${INK}" stroke-width="2.5"/>
      ${wrap}${line(`M60 ${top} V${base}`, BLUE, 4)}${head(60, top, -90, BLUE)}${head(60, base, 90, BLUE)}${text(32, top + h / 2 + 6, '高さ', 18, `style="fill:${BLUE}"`)}
      ${m > 0 ? line(`M${tapeX} ${base} V${base - circ * m}`, RED, 6) + `<g opacity="${m}">${line(`M60 ${top} H${tapeX + 24}`, BLUE, 2, 'stroke-dasharray="6 5"')}</g>` : ''}${text(lerp(204, 262, m), lerp(top + 6, 130, m), 'ふちの1周', 18, `style="fill:${RED}"`)}`, '#eaf4ea');
  };

  // --- 逆三角のグラス。高さの 0.794 倍（3 乗して 0.5）まで入れて、やっと半分 ---
  V4.HALF = Math.cbrt(0.5);
  V4.martini = (t) => {
    const H = 236, m = seg(t, 0.15, 0.85), hw = 45, hh = 84;
    const glass = (x, y, k, label, op = 1) => `<g opacity="${op}"><path d="M${x - hw * k} ${y + hh * (1 - k)} H${x + hw * k} L${x} ${y + hh} Z" fill="#ff7fa8"/><ellipse cx="${x}" cy="${y + hh * (1 - k)}" rx="${hw * k}" ry="${6 * k}" fill="#ffb0c8"/>
      ${line(`M${x - hw} ${y} L${x} ${y + hh} L${x + hw} ${y} M${x} ${y + hh} V${y + hh + 58} M${x - 24} ${y + hh + 60} H${x + 24}`, INK, 3)}<ellipse cx="${x}" cy="${y}" rx="${hw}" ry="7" fill="none" stroke="${INK}" stroke-width="2.5"/>${label ? badge(x, y + hh + 92 - 6, label, '#ffd23f') : ''}</g>`;
    // 答え：満タンの 1 杯を同じグラス 2 つに分けると、どちらも C の高さになる
    const q = [glass(55, 32, 0.5, 'A'), glass(161, 32, 0.65, 'B'), glass(267, 32, V4.HALF, 'C')].join('');
    const pour = seg(m, 0.2, 1), one = Math.cbrt(1 - 0.5 * pour), two = Math.cbrt(0.5 * pour) || 0.001;
    const a = `${glass(92, 32, one)}${two > 0.01 ? glass(230, 32, two) : glass(230, 32, 0.001)}${text(161, 214, '満タンの1杯を、2つに分けると', 18)}<g opacity="${pour}">${line('M144 66 H176', RED, 4)}${head(178, 66, 0, RED)}</g>`;
    return svg(H, t <= 0 ? q : `<g opacity="${1 - seg(t, 0, 0.15)}">${q}</g><g opacity="${seg(t, 0.05, 0.2)}">${a}</g>`, '#e6f0fb');
  };

  // --- ピザの耳。半径 0.69 より外側だけで、面積は 1−0.69²＝52% ---
  V4.CRUST = 0.69;
  V4.pizza = (t) => {
    const H = 250, R = 112, k = V4.CRUST, area = 1 - k * k, m = seg(t, 0.35, 0.95), part = seg(t, 0.05, 0.4);
    const small = lerp(1, 0.68, part), cxI = lerp(161, 78, part), cxO = lerp(161, 232, part), cy = 122;
    // 穴を小さくしながら面積は変えずに、耳だけを丸いピザへ丸めなおす
    const hole = k * (1 - m), out = Math.sqrt(area + hole * hole);
    const tops = [[0, 0], [38, 20], [-34, 28], [10, -44], [-44, -22], [44, -28], [-4, 52]];
    const inner = `<g transform="translate(${cxI} ${cy}) scale(${small})"><circle r="${R * k}" fill="#ffd257" stroke="${INK}" stroke-width="2"/>${tops.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="12.5" fill="#d9432f" stroke="#9c2417" stroke-width="2"/>`).join('')}${tops.map(([x, y]) => `<path d="M${x + 14} ${y + 14} q8 -8 14 0 q-8 7 -14 0" fill="#3f8f3a"/>`).join('')}</g>`;
    const ring = `<g transform="translate(${cxO} ${cy}) scale(${small})"><path fill-rule="evenodd" d="M${-R * out} 0 a${R * out} ${R * out} 0 1 0 ${2 * R * out} 0 a${R * out} ${R * out} 0 1 0 ${-2 * R * out} 0 Z M${-R * hole} 0 a${R * hole} ${R * hole} 0 1 0 ${2 * R * hole} 0 a${R * hole} ${R * hole} 0 1 0 ${-2 * R * hole} 0 Z" fill="url(#cr)" stroke="${INK}" stroke-width="2.5"/></g>`;
    return svg(H, `<defs><radialGradient id="cr" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="${R}"><stop offset=".6" stop-color="#e9b266"/><stop offset=".85" stop-color="#d98f3c"/><stop offset="1" stop-color="#b86d22"/></radialGradient></defs>${ring}${inner}
      <g opacity="${part}">${text(78, 214, '具', 20)}${text(232, 214, m > 0.6 ? '耳を丸めると' : '耳', 20)}</g>
      ${m > 0 ? `<circle cx="232" cy="${cy}" r="${R * k * small}" fill="none" stroke="${BLUE}" stroke-width="3" stroke-dasharray="7 5" opacity="${m}"/>` : ''}`, '#dfeee6');
  };

  // --- コインのまわりをコインが転がる。中心が 1 周する間に、自分は 2 回転する ---
  V4.coin = (t) => {
    const H = 266, r = 42, cx = 161, cy = 133, go = t <= 0 ? 0 : Math.min(1, t / 0.95) * 360;
    const coin = (x, y, turn, c1, c2, arrow) => `<g transform="translate(${x} ${y}) rotate(${turn})"><circle r="${r}" fill="${c1}" stroke="${INK}" stroke-width="2.5"/>${range(36).map((i) => `<path d="M${(r - 4) * Math.cos(rad(i * 10))} ${(r - 4) * Math.sin(rad(i * 10))} L${(r - 1) * Math.cos(rad(i * 10))} ${(r - 1) * Math.sin(rad(i * 10))}" stroke="${INK}" stroke-width="1"/>`).join('')}<circle r="${r - 8}" fill="${c2}" stroke="${INK}" stroke-width="1.5"/>${arrow ? `<path d="M0 -26 L15 -5 H6 V22 H-6 V-5 H-15 Z" fill="${RED}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>` : `<path d="M0 -20 L5 -7 L19 -7 L8 2 L12 16 L0 8 L-12 16 L-8 2 L-19 -7 L-5 -7 Z" fill="#a9803a"/>`}</g>`;
    const a = rad(-90 + go), x = cx + 2 * r * Math.cos(a), y = cy + 2 * r * Math.sin(a);
    return svg(H, `<circle cx="${cx}" cy="${cy}" r="${2 * r}" fill="none" stroke="${INK}" stroke-width="2" stroke-dasharray="3 7"/>${coin(cx, cy, 0, '#d9b15c', '#ecd08c', false)}${coin(x, y, go * 2, '#c9ccd2', '#e9ebef', true)}
      ${t <= 0 ? line('M222 36 Q252 54 262 88', INK, 4) + head(262, 90, 72, INK, 13) : ''}
      ${t > 0 ? `${text(278, 226, `${Math.floor((go * 2) / 360 + 0.001)}回転`, 24, `style="fill:${RED}"`)}` : ''}`, '#dcebf7');
  };

  // --- じょうろ。口の先より上に水はたまらない ---
  V4.wateringCan = (t) => {
    const H = 244, m = seg(t, 0.05, 0.75), tip = 121, rim = 52, bottom = 212, level = lerp(bottom - 14, tip, m), over = t > 0.7;
    const body = 'M150 52 H268 V200 Q268 212 256 212 H162 Q150 212 150 200 Z', spout = 'M150 160 L66 110 L56 122 L150 192 Z';
    return svg(H, `<defs><clipPath id="wb"><path d="${body}"/><path d="${spout}"/></clipPath></defs>
      <path d="M268 78 Q312 84 304 130 Q298 168 268 172" fill="none" stroke="${INK}" stroke-width="13"/><path d="M268 78 Q312 84 304 130 Q298 168 268 172" fill="none" stroke="#6cc08b" stroke-width="7"/>
      <g fill="#d7f2e0" stroke="${INK}" stroke-width="5" stroke-linejoin="round"><path d="${body}"/><path d="${spout}"/></g><g fill="#d7f2e0"><path d="${body}"/><path d="${spout}"/></g>
      <rect x="0" y="${level}" width="${W}" height="200" fill="#4fa8ee" clip-path="url(#wb)"/>
      ${line(`M206 8 V${level}`, '#4fa8ee', 9)}
      ${[['A', rim + 4], ['B', tip], ['C', 176]].map(([l, y]) => line(`M150 ${y} H268`, INK, 2.5, 'stroke-dasharray="7 6"') + badge(246, y + (l === 'A' ? 20 : 0), l, '#ffd23f')).join('')}
      ${over ? `<g opacity="${seg(t, 0.7, 0.8)}">${line('M59 121 Q42 124 40 152 V236', '#4fa8ee', 8)}${line('M59 121 H268', RED, 3.5)}</g>` : ''}<path d="M0 214 H${W}" stroke="${INK}" stroke-width="3"/>`, '#fff6dc');
  };

  // --- 3 つがかみ合った歯車。となりどうしは逆に回るので、3 つでは必ずぶつかる ---
  V4.gears = (t) => {
    const H = 262, n = 12, pitch = 52, add = 6.5, shake = t > 0 && t < 0.7 ? 1.6 * Math.sin(t * 60) : 0, show = seg(t, 0.1, 0.45), stop = seg(t, 0.55, 0.85);
    // 中心は正三角形。歯の位置を 1/4 ピッチずらすと、3 つとも本当にかみ合う
    const s = pitch * 2, cx = 161, cy = 172, at = [[cx - s / 2, cy], [cx + s / 2, cy], [cx, cy - s * Math.sin(rad(60))]], fill = ['#ff8a5c', '#7fb6e8', '#ffd23f'];
    const gear = ([x, y], i) => { const p = 360 / n, list = range(n).flatMap((k) => [[-0.25, -1.35], [-0.12, 1], [0.12, 1], [0.25, -1.35]].map(([f, u]) => { const a = rad((k + 0.25 + f) * p), r = pitch + u * add; return [r * Math.cos(a), r * Math.sin(a)]; })); return `<g transform="translate(${x} ${y}) rotate(${shake * (i === 1 ? -1 : 1)})"><polygon points="${pts(list)}" fill="${fill[i]}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><circle r="9" fill="#fff" stroke="${INK}" stroke-width="2.5"/></g>`; };
    const turn = ([x, y], dir, c = INK, op = 1) => { const r = 26, a0 = dir > 0 ? 200 : -20, a1 = dir > 0 ? 335 : 205, p = (d) => [x + r * Math.cos(rad(d)), y + r * Math.sin(rad(d))], [ax, ay] = p(a0), [bx, by] = p(a1); return `<g opacity="${op}">${line(`M${ax} ${ay} A${r} ${r} 0 0 ${dir > 0 ? 1 : 0} ${bx} ${by}`, c, 5)}${head(bx, by, a1 + (dir > 0 ? 78 : -78), c, 13, 5)}</g>`; };
    return svg(H, `${at.map(gear).join('')}${turn(at[0], 1)}${t > 0 ? turn(at[1], -1, INK, show) + turn(at[2], -1, INK, show) : ''}
      ${stop > 0 ? `<g opacity="${stop}"><circle cx="${(at[1][0] + at[2][0]) / 2}" cy="${(at[1][1] + at[2][1]) / 2}" r="19" fill="#fff" stroke="${RED}" stroke-width="4"/>${line(`M${(at[1][0] + at[2][0]) / 2 - 8} ${(at[1][1] + at[2][1]) / 2 - 8} l16 16 m0 -16 l-16 16`, RED, 5)}${text(270, 52, 'ここで', 18, `style="fill:${RED}"`)}${text(270, 76, 'ぶつかる', 18, `style="fill:${RED}"`)}</g>` : ''}`, '#eef1e2');
  };

  // --- まっすぐな坂と、へこんだ坂（最速降下線）。どちらも摩擦なしの式で時刻ごとの位置を出す ---
  V4.RAMP = (() => {
    const L = 250, D = 62; // 横と落差（px）
    let lo = 0.1, hi = 2 * Math.PI - 0.01; // (θ−sinθ)/(1−cosθ)＝L/D を二分法で解く
    for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if ((m - Math.sin(m)) / (1 - Math.cos(m)) < L / D) lo = m; else hi = m; }
    const r = D / (1 - Math.cos(lo)), len = Math.hypot(L, D);
    return { L, D, r, end: lo, curveTime: lo * Math.sqrt(r), straightTime: Math.sqrt((2 * len * len) / D) }; // g＝1
  })();
  V4.ramps = (t) => {
    const H = 262, { L, D, r, end, curveTime, straightTime } = V4.RAMP, x0 = 34, yS = 38, yC = 142, now = straightTime * Math.min(1, t / 0.9);
    const cyc = (a) => [x0 + r * (a - Math.sin(a)), yC + r * (1 - Math.cos(a))], a = Math.min(end, now / Math.sqrt(r)), k = Math.min(1, (now / straightTime) ** 2);
    const curve = range(61).map((i) => cyc((end * i) / 60)), h = Math.hypot(L, D);
    // 玉は坂の線の上に乗せる（線の法線方向へ半径ぶんずらす）。出発のときは、どちらも同じ x に置く
    const u = Math.max(a, 0.02), dx = 1 - Math.cos(u), dy = Math.sin(u), hc = Math.hypot(dx, dy), ease = Math.min(1, a / 0.8);
    const nC = [lerp(0, dy / hc, ease), lerp(-1, -dx / hc, ease)], ball = ([x, y], [nx, ny], f) => `<circle cx="${x + nx * 12}" cy="${y + ny * 12}" r="9.5" fill="${f}" stroke="${INK}" stroke-width="2.5"/>`;
    const flag = (y) => line(`M${x0 + L + 12} ${y + 8} V${y - 46}`, INK, 4) + `<path d="M${x0 + L + 12} ${y - 46} l-32 10 l32 10 Z" fill="#ffd23f" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`;
    return svg(H, `<path d="M${x0} 14 V252 M${x0 + L} 14 V252" stroke="#9aa7b3" stroke-width="2" stroke-dasharray="5 6"/>
      ${line(`M${x0} ${yS} L${x0 + L} ${yS + D}`, RED, 6)}${flag(yS + D)}${line(poly(curve), BLUE, 6)}${flag(yC + D)}
      ${text(172, 40, 'まっすぐな坂', 18, `style="fill:${RED}"`)}${text(190, 172, 'へこんだ坂', 18, `style="fill:${BLUE}"`)}
      ${ball([x0 + L * k, yS + D * k], [lerp(0, D / h, Math.min(1, k * 8)), -L / h], '#ff8a5c')}${ball(t <= 0 ? [x0, yC] : cyc(a), t <= 0 ? [0, -1] : nC, '#7fb6e8')}
      ${now >= curveTime && t > 0 ? text(190, 200, 'こっちが先！', 20, `style="fill:${BLUE}"`) : ''}`, '#fff');
  };

  // --- まるいくだから出たボール。真上から見た絵。出たあとは、まっすぐ ---
  V4.tube = (t) => {
    const H = 262, cx = 118, cy = 132, r = 74, from = 150, to = 360, u = Math.min(1, t / 0.9), P = (d) => [cx + r * Math.cos(rad(d)), cy + r * Math.sin(rad(d))];
    // くだの出口は右はし（0 度）。時計まわりに進むので、出口での向き（接線）は絵の下向き
    const arc = poly(range(55).map((i) => P(from + ((to - from) * i) / 54))), [ex, ey] = P(0);
    const travel = u * (rad(to - from) * r + 100), inLen = rad(to - from) * r, pos = travel < inLen ? P(from + (travel / r) * (180 / Math.PI)) : [ex, ey + travel - inLen];
    const path = (l, d, end, deg) => line(d, INK, 3, 'stroke-dasharray="7 6"') + head(...end, deg, INK, 11, 3.5);
    const A = range(20).map((i) => P(i * 3)), aEnd = A[19], C = range(20).map((i) => [ex + 74 - 74 * Math.cos(rad(i * 3)), ey + 74 * Math.sin(rad(i * 3))]);
    return svg(H, `<path d="${arc}" fill="none" stroke="${INK}" stroke-width="35"/><path d="${arc}" fill="none" stroke="#b9c4cf" stroke-width="30"/><path d="${arc}" fill="none" stroke="#dfe7ee" stroke-width="12"/>
      ${path('A', poly(A.slice(7)), aEnd, 147)}${path('B', `M${ex} ${ey + 16} V${ey + 80}`, [ex, ey + 82], 90)}${path('C', poly(C.slice(7)), C[19], 33)}
      ${badge(aEnd[0] - 15, aEnd[1] + 19, 'A', '#ffd23f')}${badge(ex, ey + 104, 'B', '#ffd23f')}${badge(C[19][0] + 24, C[19][1] + 8, 'C', '#ffd23f')}
      ${line(poly(range(28).map((i) => P(172 + i * 6))), '#8a98a6', 3)}${head(...P(336), 66, '#8a98a6', 12, 3)}
      ${t > 0 && u < 1 && travel > inLen ? line(`M${ex} ${ey} V${pos[1]}`, RED, 5) : ''}${t > 0 && u >= 1 ? line(`M${ex} ${ey} V${ey + 80}`, RED, 5) : ''}
      <circle cx="${t <= 0 ? P(157)[0] : pos[0]}" cy="${t <= 0 ? P(157)[1] : pos[1]}" r="11" fill="${RED}" stroke="${INK}" stroke-width="2.5"/>`, '#f2ead8');
  };

  // --- 走りながらボールをはなす。ボールも走る速さで前へ進みつづける ---
  V4.drop = (t) => {
    const H = 250, ground = 206, u = Math.min(1, t / 0.85), run = 104, x0 = 104, hx = x0 + 26, hy = 104;
    const runner = (x, ph, op = 1) => { const s = Math.sin(ph), limb = (d, c, w = 11) => line(d, INK, w + 5) + line(d, c, w); return `<g opacity="${op}">${limb(`M${x} 138 L${x - 12 - 8 * s} 166 L${x - 34 - 6 * s} ${188 - 6 * s}`, '#2f4a9e')}${limb(`M${x} 138 L${x + 20 + 6 * s} 162 L${x + 16 + 12 * s} 198`, '#2f4a9e')}${line(`M${x - 40 - 6 * s} ${180 - 6 * s} L${x - 36 - 6 * s} ${194 - 6 * s}`, INK, 13)}${line(`M${x + 16 + 12 * s} 200 h12`, INK, 13)}${limb(`M${x - 2} 98 L${x - 24} 116 L${x - 34} ${106 + 5 * s}`, '#ffd9b0', 8)}${line(`M${x + 2} 94 L${x} 136`, INK, 29)}${line(`M${x + 2} 94 L${x} 136`, '#ff8a5c', 24)}${limb(`M${x + 4} 96 L${x + 14} 112 L${x + 26} 104`, '#ffd9b0', 8)}<circle cx="${x + 8}" cy="62" r="19" fill="#ffd9b0" stroke="${INK}" stroke-width="2.5"/><path d="M${x - 11} 60 Q${x - 10} 38 ${x + 12} 42 Q${x + 26} 46 ${x + 26} 56 Q${x + 8} 50 ${x - 2} 62 Z" fill="${INK}"/><circle cx="${x + 17}" cy="62" r="2.5" fill="${INK}"/>${line(`M${x + 14} 71 q5 3 8 0`, INK, 2)}</g>`; };
    const ball = (x, y, op = 1) => `<circle cx="${x}" cy="${y}" r="9" fill="${RED}" stroke="${INK}" stroke-width="2.5" opacity="${op}"/>`;
    const pos = (k) => [hx + run * k, hy + (ground - 9 - hy) * k * k], bx = [hx - 86, hx, hx + run];
    return svg(H, `<rect y="${ground}" width="${W}" height="60" fill="#8fcf9b"/><path d="M0 ${ground} H${W}" stroke="${INK}" stroke-width="3"/>
      ${t <= 0 ? [0, 1, 2].map((i) => line(`M${40 - i * 6} ${80 + i * 24} h22`, INK, 3)).join('') + line('M172 70 H222', INK, 5) + head(224, 70, 0, INK, 14, 5) : ''}
      ${line(`M${hx} ${hy + 14} V${ground - 6}`, INK, 2, 'stroke-dasharray="4 6"')}
      ${t > 0 ? runner(x0, 0, 0.25) + range(6).filter((i) => i / 5 <= u).map((i) => ball(...pos(i / 5), 0.35)).join('') : ''}${runner(x0 + run * (t > 0 ? u : 0), t > 0 ? u * 9 : 0)}${ball(...(t > 0 ? pos(u) : [hx, hy - 6]))}
      ${bx.map((x, i) => `<path d="M${x} ${ground + 4} l-6 9 h12 Z" fill="${INK}"/>${badge(x, ground + 27, 'ABC'[i], '#ffd23f')}`).join('')}`, '#d9efff');
  };

  // --- 洗面所の鏡。体のどこまで映るかは、鏡からの距離で変わらない ---
  V4.mirrorStep = (t) => {
    const H = 246, floor = 222, eye = 76, mirrorBottom = 104, seen = 2 * mirrorBottom - eye, mx = 40, dist = lerp(78, 206, seg(t, 0.35, 0.95)), ray = seg(t, 0.05, 0.3), x = mx + dist;
    // 横から見た人（左の鏡を見ている）。目の高さと、鏡の下のふちで折り返した先（seen）は、距離によらず同じ
    const body = `<path d="M${x + 4} 170 V${floor - 4} H${x - 12}" fill="none" stroke="${INK}" stroke-width="19" stroke-linecap="round" stroke-linejoin="round"/><path d="M${x + 4} 170 V${floor - 4} H${x - 12}" fill="none" stroke="#2f4a9e" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/><path d="M${x - 14} 176 V122 Q${x - 14} 102 ${x + 4} 102 Q${x + 24} 102 ${x + 24} 122 V176 Z" fill="#ff8a5c" stroke="${INK}" stroke-width="2.5"/>${line(`M${x + 8} 120 V162`, INK, 15)}${line(`M${x + 8} 120 V162`, '#ffb08c', 10)}<circle cx="${x + 5}" cy="78" r="23" fill="#ffd9b0" stroke="${INK}" stroke-width="2.5"/><path d="M${x - 14} 64 Q${x - 6} 50 ${x + 10} 52 Q${x + 32} 56 ${x + 29} 84 Q${x + 24} 94 ${x + 18} 92 Q${x + 18} 70 ${x - 14} 64 Z" fill="${INK}"/><circle cx="${x - 11}" cy="${eye}" r="3" fill="${INK}"/><path d="M${x - 17} 82 l-4 3 l5 2" fill="#ffd9b0" stroke="${INK}" stroke-width="2"/>`;
    const ex = x - 11, front = x - 14;
    // 目と体の前面では鏡までの距離が 3px ちがうので、反射の式で当たる高さを出す
    const hit = mirrorBottom + ((mirrorBottom - eye) * (front - mx)) / (ex - mx);
    return svg(H, `<rect y="${floor}" width="${W}" height="30" fill="#d8c39c"/><rect width="26" height="${floor}" fill="#cfd9de"/><path d="M0 ${floor} H${W}" stroke="${INK}" stroke-width="3"/>
      <rect x="26" y="34" width="${mx - 26}" height="${mirrorBottom - 34}" fill="#9fdcf5" stroke="${INK}" stroke-width="2.5"/>${text(58, 28, '鏡', 20)}
      <path d="M26 146 H64 Q62 168 26 170 Z" fill="#fff" stroke="${INK}" stroke-width="2.5"/>${body}
      ${t <= 0 ? line('M176 118 H262', INK, 5) + head(264, 118, 0, INK, 14, 5) + text(220, 100, '下がる', 20) : ''}
      <g opacity="${ray}">${line(`M${ex} ${eye} L${mx} ${mirrorBottom} L${front} ${hit}`, RED, 3.5)}${line(`M${front - 10} ${hit} H${W - 10}`, RED, 2.5, 'stroke-dasharray="6 5"')}${x > 150 && x < 222 ? '' : text(x > 170 ? 132 : 262, hit + (x > 170 ? 34 : 24), 'ここまで見える', 16, `style="fill:${RED}"`)}</g>`, '#eef4f0');
  };

  // --- くもった鏡に、映った顔をなぞる。鏡は目と「鏡の中の顔」のちょうど真ん中なので、線は半分の大きさ ---
  V4.mirrorFace = (t) => {
    const H = 262, m = seg(t, 0.05, 0.3), g = seg(t, 0.3, 0.9), face = 54;
    const head2 = (x, y, r, op = 1) => `<g transform="translate(${x} ${y}) scale(${r / 54})" opacity="${op}"><path d="M-54 -8 Q-54 -66 0 -66 Q54 -66 54 -8 Q54 60 0 66 Q-54 60 -54 -8 Z" fill="#ffd9b0" stroke="${INK}" stroke-width="3"/><path d="M-55 -4 Q-62 -78 0 -78 Q62 -78 55 -4 Q44 -38 14 -42 Q-26 -36 -55 -4 Z" fill="${INK}"/><circle cx="-19" cy="4" r="5" fill="${INK}"/><circle cx="19" cy="4" r="5" fill="${INK}"/><path d="M-15 32 Q0 44 15 32" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/></g>`;
    // 問題の絵：くもった鏡に、指でなぞった輪かくだけがある（大きさの手がかりになる実物の顔は描かない）
    const q = `<path d="M0 240 H${W}" stroke="#8a5a2c" stroke-width="6"/><rect x="34" y="14" width="254" height="212" rx="16" fill="url(#fog)" stroke="#8a5a2c" stroke-width="9"/>
      <g transform="translate(187 106) scale(.66) translate(-186 -100)" fill="none" stroke="#5f8da3" stroke-width="8" stroke-linecap="round"><path d="M137 52 Q183 52 183 100 Q183 158 137 166 Q91 158 91 100 Q91 52 137 52 Z" fill="#a9cbd9" fill-opacity=".55"/><path d="M118 100 v2 M156 100 v2 M121 130 Q137 142 153 130"/></g>
      ${line('M262 196 L306 276', INK, 48)}${line('M262 196 L306 276', '#ff8a5c', 42)}${line('M238 158 L254 184', INK, 37)}${line('M238 158 L254 184', '#ffd9b0', 32)}${line('M191 112 L226 146', INK, 19)}${line('M191 112 L226 146', '#ffd9b0', 14)}${line('M224 172 L212 158', INK, 18)}${line('M226 172 L213 158', '#ffd9b0', 13)}`;
    // 答えの絵：鏡をはさんだ位置の関係。目から「鏡の中の顔」の両はしへ引いた線が、鏡の上でちょうど半分の幅になる
    const ex = 40, mx = 158, vx = 272, cy = 116;
    const a = `<path d="M${mx} 14 V222" stroke="#4fa8ee" stroke-width="6"/>${text(mx, 246, '鏡', 20)}${head2(ex + 4, cy, 40)}<g opacity=".55">${head2(vx, cy, face - 14)}</g>${text(ex + 4, 206, '自分', 18)}${text(vx - 6, 206, '鏡の中の顔', 18)}
      ${line(`M${ex + 4} ${cy} L${lerp(ex + 4, vx, g)} ${lerp(cy, cy - 52, g)}`, RED, 3)}${line(`M${ex + 4} ${cy} L${lerp(ex + 4, vx, g)} ${lerp(cy, cy + 48, g)}`, RED, 3)}
      <g opacity="${seg(t, 0.75, 0.95)}">${line(`M${mx} ${cy - 26} V${cy + 24}`, RED, 9)}${text(mx + 26, 44, '半分', 22, `style="fill:${RED}"`)}</g>`;
    return svg(H, `<defs><linearGradient id="fog" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e4eef2"/><stop offset="1" stop-color="#c3d5dd"/></linearGradient></defs>${m < 1 ? `<g opacity="${1 - m}">${q}</g>` : ''}${m > 0 ? `<g opacity="${m}">${a}</g>` : ''}`, '#f7f1e3');
  };

  // --- 美容室の鏡に映った時計。本当は 10 時 10 分 ---
  V4.salon = (t) => {
    const H = 286, m = seg(t, 0.2, 0.9), hour = 10, min = 10, hd = (hour + min / 60) * 30, md = min * 6;
    const clock = (x, y, r, sx) => { const p = (d, k) => [r * k * Math.sin(rad(d)), -r * k * Math.cos(rad(d))]; return `<g transform="translate(${x} ${y}) scale(${sx} 1)"><circle r="${r}" fill="#fff" stroke="${INK}" stroke-width="4"/>${range(12).map((i) => line(`M${p(i * 30, 0.8).join(' ')} L${p(i * 30, 0.9).join(' ')}`, INK, i % 3 ? 2 : 4)).join('')}${line(`M0 0 L${p(hd, 0.44).join(' ')}`, INK, 6)}${line(`M0 0 L${p(md, 0.78).join(' ')}`, INK, 4)}<circle r="4" fill="${RED}"/></g>`; };
    // 鏡の中：はさみを持った美容師と、ケープを着た自分。「CUT」の看板も左右が逆に映る（気づくための大きな手がかり）
    const scene = `<rect x="18" y="12" width="286" height="210" fill="#ffe9d2"/><rect x="18" y="176" width="286" height="46" fill="#e7bd92"/>
      <g transform="translate(258 58) scale(-1 1)"><rect x="-38" y="-20" width="76" height="40" rx="6" fill="#2bb3a3" stroke="${INK}" stroke-width="2.5"/>${text(0, 11, 'CUT', 28, 'style="fill:#fff"')}</g>
      <path d="M205 222 V150 Q205 128 228 128 Q252 128 252 150 V222 Z" fill="#4b4760" stroke="${INK}" stroke-width="2.5"/><circle cx="228" cy="106" r="20" fill="#ffd9b0" stroke="${INK}" stroke-width="2.5"/><path d="M208 108 Q204 80 230 82 Q252 84 248 108 Q240 94 226 96 Q214 98 208 108 Z" fill="#a9572a"/><circle cx="221" cy="108" r="2.6"/><circle cx="235" cy="108" r="2.6"/>${line('M223 116 q5 4 10 0', INK, 2)}
      <path d="M76 222 Q84 172 138 170 Q192 172 200 222 Z" fill="#fff" stroke="${INK}" stroke-width="2.5"/><circle cx="138" cy="134" r="31" fill="#ffd9b0" stroke="${INK}" stroke-width="2.5"/><path d="M106 146 Q98 96 138 98 Q178 96 170 146 Q166 122 150 116 Q122 118 106 146 Z" fill="${INK}"/><circle cx="127" cy="138" r="3.2"/><circle cx="149" cy="138" r="3.2"/>${line('M129 150 q9 7 18 0', INK, 2.5)}
      ${clock(70, 62, 38, -1)}<path d="M30 200 L46 124 M44 208 L58 130" stroke="#fff" stroke-width="7" opacity=".4"/>`;
    const near = `<rect x="18" y="12" width="286" height="210" fill="none" stroke="#8a5a2c" stroke-width="9"/><rect x="0" y="236" width="${W}" height="50" fill="#b8804a" stroke="${INK}" stroke-width="2.5"/><path d="M26 246 v-26 h16 v26 Z M50 246 v-20 h14 v20 Z" fill="#9b7bf0" stroke="${INK}" stroke-width="2.5"/><path d="M96 288 Q92 228 138 228 Q184 228 180 288 Z" fill="${INK}"/><path d="M262 250 l26 -20 m-26 0 l26 20" stroke="${INK}" stroke-width="4"/><circle cx="258" cy="253" r="6" fill="#ff8a5c" stroke="${INK}" stroke-width="2.5"/><circle cx="258" cy="227" r="6" fill="#ff8a5c" stroke="${INK}" stroke-width="2.5"/>`;
    return svg(H, `${scene}${near}${t > 0 ? `<g opacity="${seg(t, 0, 0.2)}"><rect width="${W}" height="${H}" fill="#fff" opacity=".82"/>${clock(lerp(70, 161, seg(t, 0, 0.25)), lerp(62, 120, seg(t, 0, 0.25)), lerp(38, 84, seg(t, 0, 0.25)), Math.cos(Math.PI * (1 - m)))}${text(161, 246, m > 0.5 ? '本物の時計は 10時10分' : '鏡の中の時計', 21)}</g>` : ''}`, '#f2dfc6');
  };

  // --- 3 つの輪（ボロミアンの輪）。どの 2 つも、じつは直接つながっていない ---
  V4.rings = (t) => {
    const H = 262, R = 66, d = 42, cx = 161, cy = 136, cut = seg(t, 0.08, 0.35), away = seg(t, 0.4, 0.9);
    const at = [-90, 30, 150].map((a) => [cx + d * Math.cos(rad(a)), cy + d * Math.sin(rad(a))]), col = [RED, '#2f8fe8', '#ffc21f'];
    // 赤は青の上、青は黄の上、黄は赤の上。交わる 2 か所とも同じ順にすると、2 つずつでは結ばれない
    const stroke = ([x, y], c, arc = '', p2 = '') => { const p = arc || `M${x - R} ${y} a${R} ${R} 0 1 1 ${2 * R} 0 a${R} ${R} 0 1 1 ${-2 * R} 0`; return `<path d="${p}" fill="none" stroke="${INK}" stroke-width="21"/><path d="${p2 || p}" fill="none" stroke="${c}" stroke-width="15"/>`; };
    // 2 つの輪の交点の近くだけ、上に来る輪をもう一度描いて重なりの順を作る
    const cross = (i, j) => { const [a, b] = [at[i], at[j]], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, L = Math.hypot(b[0] - a[0], b[1] - a[1]), h = Math.sqrt(R * R - (L / 2) ** 2), nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L; return [1, -1].map((s) => { const p = Math.atan2(my + s * h * ny - a[1], mx + s * h * nx - a[0]), w = 0.3, q = (v) => `${a[0] + R * Math.cos(v)} ${a[1] + R * Math.sin(v)}`; const part = (k) => `M${q(p - k)} A${R} ${R} 0 0 1 ${q(p + k)}`; return stroke(a, col[i], part(w), part(w + 0.03)); }).join(''); };
    if (t <= 0) return svg(H, `${at.map((p, i) => stroke(p, col[i])).join('')}${cross(0, 1)}${cross(1, 2)}${cross(2, 0)}`, '#efe7f7');
    // 答え：赤が切れて抜け、青と黄は左右へ離れるだけ
    const [r0, b0, y0] = at, gap = 0.5 * cut, p0 = -Math.PI / 2 + gap, p1 = (3 * Math.PI) / 2 - gap, redArc = `M${r0[0] + R * Math.cos(p0)} ${r0[1] + R * Math.sin(p0)} A${R} ${R} 0 1 1 ${r0[0] + R * Math.cos(p1)} ${r0[1] + R * Math.sin(p1)}`;
    return svg(H, `<g transform="translate(${-41 * away} 0)">${stroke(y0, col[2])}</g><g transform="translate(${41 * away} 0)">${stroke(b0, col[1])}</g>
      <g opacity="${1 - away}" transform="translate(0 ${-70 * away})">${stroke(r0, col[0], redArc)}</g>${away <= 0 ? cross(1, 2) + cross(2, 0) : ''}`, '#efe7f7');
  };

  // --- 地球と月。月までの距離は、地球を約 30 個ならべた長さ ---
  V4.MOON = { far: 384400 / 12742, size: 3474 / 12742 }; // 地球の直径を 1 としたときの、月までの距離と月の直径
  V4.moon = (t) => {
    const H = 214, d = 28, z = lerp(1, 0.31, seg(t, 0.1, 0.9)), cx = 32, cy = 104, { far, size } = V4.MOON, D = d * z, hide = 1 - seg(t, 0, 0.2), show = seg(t, 0.6, 0.95);
    const stars = range(34).map((i) => `<circle cx="${(i * 97) % W}" cy="${(i * 61) % H}" r="${0.7 + (i % 3) * 0.5}" fill="#fff" opacity=".7"/>`).join('');
    const earth = (x, r) => `<g transform="translate(${x} ${cy}) scale(${r / 14})"><circle r="14" fill="#3f8ff0"/><path d="M-10 -8 Q-3 -13 1 -8 Q-1 -3 -5 -2 Q-6 3 -9 1 Z M3 -1 Q10 -4 11 2 Q9 9 5 10 Q1 5 3 -1 Z" fill="#5ec26a"/></g>`;
    const moon = (x) => `<circle cx="${x}" cy="${cy}" r="${(D * size) / 2}" fill="#fff3c4"/>`;
    const guess = [['A', 3], ['B', 7]].map(([l, k]) => moon(cx + D * k) + `<path d="M${cx + D * k} ${cy + 12} V${cy + 28}" stroke="#ffd23f" stroke-width="2.5"/>${badge(cx + D * k, cy + 46, l, '#ffd23f')}`).join('');
    // 答え：画面を引いていくと、地球 30 個ぶん先でやっと月が見える
    const row = range(30).map((i) => `<circle cx="${cx + D * (i + 0.5)}" cy="${cy + 26}" r="${D / 2 - 0.4}" fill="#3f8ff0" opacity=".85"/>`).join('');
    return svg(H, `${stars}<g opacity="${hide}">${guess}${line('M282 104 H306', '#ffd23f', 4)}${head(308, 104, 0, '#ffd23f', 12)}${badge(290, cy + 46, 'C', '#ffd23f')}${text(272, 78, '画面の外', 17, 'style="fill:#fff"')}</g>
      ${earth(cx, D / 2)}${text(32, 78, '地球', 17, `style="fill:#fff" opacity="${hide}"`)}${t > 0 ? moon(cx + D * far) : ''}
      <g opacity="${show}"><circle cx="${cx + D * far}" cy="${cy}" r="7" fill="none" stroke="#ffd23f" stroke-width="2"/>${row}${text(cx + D * far - 6, cy - 14, '月', 18, 'style="fill:#fff3c4"')}${text(161, cy + 66, '地球30個ぶん、はなれている', 19, 'style="fill:#fff"')}</g>`, '#141a3a');
  };
})();
