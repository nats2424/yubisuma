# 4 本の録画をそろえる：イントロ（黄色の札）が終わってプレイが始まった最初のフレームを探す
import json,subprocess,sys
import numpy as np
kind=sys.argv[1]
L=json.load(open(f'vid/{kind}/log.json'))
out=[]
for k,v in enumerate(L['videos']):
    y=600+(44 if k==0 else 0)
    raw=subprocess.run(['ffmpeg','-v','error','-i',v,'-vf',f'crop=8:8:190:{y},scale=1:1','-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout
    a=np.frombuffer(raw,np.uint8).reshape(-1,3).astype(int)
    yel=[(c[0]>235 and 190<c[1]<220 and c[2]<80) for c in a]
    # 長さ 50 フレーム以上の黄色の連続の終わり（最後のもの以外の最初の。録画の終わりに次のステージの札がある）
    runs=[];s=None
    for i,f in enumerate(yel+[False]):
        if f and s is None: s=i
        if not f and s is not None:
            if i-s>=50: runs.append((s,i))
            s=None
    print(k,runs,len(a))
    out.append(runs[0][1]/25 if runs else None)
print(out)
json.dump(out,open(f'vid/{kind}/sync.json','w'))
