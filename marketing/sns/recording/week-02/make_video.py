# 4 本の録画を 2×2 に並べ、土台（名前・注記）と字幕を重ねて 1080x1920 の mp4 にする
import json,subprocess,sys
kind,specf,out=sys.argv[1:4]
spec=json.load(open(specf)); L=json.load(open(f'vid/{kind}/log.json')); sync=json.load(open(f'vid/{kind}/sync.json'))
import os; ov=os.path.abspath(f'vid/{kind}/ov')
subprocess.run(['node','overlays.mjs',ov,specf],check=True)
pre=spec['pre']; clip=spec['clip']; hold=spec['hold']; total=clip+hold
args=['ffmpeg','-v','error','-y','-f','lavfi','-i',f'color=c=0xfdf1de:s=1080x1920:r=30:d={total}']
for k,v in enumerate(L['videos']): args+=['-ss',f'{sync[k]+spec.get("shift",0)-pre:.3f}','-t',f'{clip}','-i',v]
args+=['-i',f'{ov}/base.png']
for i,_ in enumerate(spec['subs']): args+=['-i',f'{ov}/sub{i}.png']
fc=[]
pos=[(45,300),(555,300),(45,1090),(555,1090)]
for k in range(4):
    y0=spec.get('y0',[180,136,136,136])[k]
    fc.append(f'[{k+1}:v]crop=390:580:0:{y0},scale=480:714:flags=lanczos,fps=30,tpad=stop_mode=clone:stop_duration={hold},setpts=PTS-STARTPTS[v{k}]')
last='0:v'
for k in range(4):
    fc.append(f'[{last}][v{k}]overlay={pos[k][0]}:{pos[k][1]}:eof_action=repeat[o{k}]'); last=f'o{k}'
fc.append(f'[{last}][5:v]overlay=0:0[b]'); last='b'
for i,s in enumerate(spec['subs']):
    fc.append(f"[{last}][{6+i}:v]overlay=0:0:enable='between(t,{s['a']},{s['b']})'[s{i}]"); last=f's{i}'
args+=['-filter_complex',';'.join(fc),'-map',f'[{last}]','-t',f'{total}','-c:v','libx264','-pix_fmt','yuv420p','-crf','18','-preset','medium','-movflags','+faststart','-an',out]
subprocess.run(args,check=True)
print('ok',out)
