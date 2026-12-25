# renders the scroll film: 121 square frames with transparency, plus where the price tags point
import subprocess,sys,json,glob,os
from PIL import Image
ts=[round(i*.05,3) for i in range(121)]; ts[-1]=5.999; out='/tmp/story/f'
os.makedirs('/tmp/story',exist_ok=True); subprocess.run([sys.executable,'shoot.py',out,','.join(map(str,ts))],check=True)
dst="../../public/story"; os.makedirs(dst,exist_ok=True); tot=0
for i in range(121):
    im=Image.open(f'{out}{i:03d}.png').convert('RGBA').resize((760,760),Image.LANCZOS); p=f'{dst}/{i:03d}.webp'; im.save(p,quality=76,alpha_quality=80,method=6); tot+=os.path.getsize(p)
tags=json.load(open(out+'tags.json')); json.dump([[round(a,4) for a in p] for p in tags[60]],open(f'{dst}/tags.json','w')); print('film',tot//1024,'KB',tags[60])
