# 多数派：結果で出る「次の質問へ」（朱色）が最初に見えたフレームでそろえる
import json,subprocess
import numpy as np
L=json.load(open('vid/majority/log.json')); out=[]
for k,v in enumerate(L['videos']):
    y=475+(44 if k==0 else 0)
    raw=subprocess.run(['ffmpeg','-v','error','-i',v,'-vf',f'crop=8:8:100:{y},scale=1:1','-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout
    a=np.frombuffer(raw,np.uint8).reshape(-1,3).astype(int)
    idx=next((i for i,c in enumerate(a) if i>150 and c[0]>220 and c[1]<130 and c[2]<100),None)
    out.append(idx/25 if idx is not None else None)
print(out); json.dump(out,open('vid/majority/sync.json','w'))
