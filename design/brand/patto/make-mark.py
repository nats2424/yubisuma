# PATTO のマークの SVG を書き出す。使い方：python3 design/brand/patto/make-mark.py
# 形は「4 本の長い光＋4 本の短い光」の弾ける光。ラフ（8 本そろった星）は 16px で歯車・金平糖に見えたので、
# 長短を交互にして「キラッ」と読めるようにし、光の先を縁から離して（黄の隙間を残して）羅針盤・手裏剣に寄らないようにした。
# 全体を -6° 回して、止まった記号ではなく「弾けた瞬間」に見せる（円そのものは傾けない）。
import math, os

INK, YELLOW, WHITE, BLUE, PINK = '#1c1a17', '#ffd23f', '#ffffff', '#4a74f5', '#ff9cc2'
here = os.path.dirname(os.path.abspath(__file__))

def burst(cx, cy, n, long_r, short_r, inner_r, rot):
    """長い光と短い光を交互に n 組並べた多角形の頂点（谷は inner_r）"""
    pts = []
    for k in range(2 * n):
        for ang, rad in ((rot + 180 * k / n, long_r if k % 2 == 0 else short_r),
                         (rot + 180 * (k + 0.5) / n, inner_r)):
            t = math.radians(ang)
            pts.append(f'{cx + rad * math.cos(t):.1f},{cy + rad * math.sin(t):.1f}')
    return ' '.join(pts)

def mark(small):
    # 大きい用（49px 以上）：粒 2 つ付き。小さい用（48px 以下）：粒を外し、線を太らせて白い面を広げる
    if small:
        ring, sw = 12, 13
        pts = burst(100, 100, 4, 72, 50, 36, -96)
        extra = ''
    else:
        ring, sw = 10, 11
        pts = burst(100, 100, 4, 68, 46, 32, -96)
        extra = (f'<g stroke="{INK}" stroke-width="7">'
                 f'<circle cx="150" cy="58" r="10" fill="{BLUE}"/>'
                 f'<circle cx="54" cy="148" r="8" fill="{PINK}"/></g>')
    body = (f'<circle cx="100" cy="100" r="{96 - ring / 2}" fill="{YELLOW}" stroke="{INK}" stroke-width="{ring}"/>'
            f'<polygon points="{pts}" fill="{WHITE}" stroke="{INK}" stroke-width="{sw}" stroke-linejoin="round"/>{extra}')
    return body

def write(name, body, viewbox='4 4 192 192'):
    with open(os.path.join(here, name), 'w') as f:
        f.write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{viewbox}" width="1024" height="1024">'
                f'<title>PATTO</title>{body}</svg>\n')

write('patto-mark.svg', mark(False))
write('patto-mark-small.svg', mark(True))
# プロフィール画像：正方形の地を黄で塗り、円で切り抜かれても縁が欠けないよう、墨の輪を直径 92% の内側に置く
prof = f'<rect x="4" y="4" width="192" height="192" fill="{YELLOW}"/><g transform="translate(100 100) scale(0.92) translate(-100 -100)">{mark(False)}</g>'
write('patto-profile.svg', prof)
