import json, subprocess
from PIL import Image
O='out/'; C='c/'
def crop(src, dst, host=False, y0=280, y1=1450):
    d = 88 if host else 0
    Image.open(src).crop((0, y0+d, 780, y1+d)).save(dst)
# ふくらませろ：途中(f05)と結果(f11)
for k in ['f05','f11']:
    for i in range(4): crop(f'{O}bf/{k}-{i}.png', f'{C}b-{k}-{i}.png', host=(i==0))
for i in range(4): crop(f'{O}timing-res-{i}.png', f'{C}t-res-{i}.png', host=(i==0))
crop(f'{O}timing-intro.png', f'{C}t-intro.png')
crop(f'{O}timing-mid-1.png', f'{C}t-mid.png')
Image.open(f'{O}maj-q.png').crop((0,0,780,1060)).save(f'{C}maj-q.png')
Image.open(f'{O}qr-lobby.png').crop((0,0,780,1340)).save(f'{C}qr.png')
