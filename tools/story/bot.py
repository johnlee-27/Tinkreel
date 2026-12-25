import asyncio,json,base64,io
exec(open('shoot.py').read().split('async def main')[0])
from PIL import Image
async def go():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    pg=await b.new_page(viewport={'width':900,'height':900},reduced_motion='reduce')
    await pg.goto(f'http://127.0.0.1:{PORT}/film.html'); await pg.wait_for_function('window.H',timeout=60000)
    r=await pg.evaluate("(()=>{const s=document.getElementById('s');s.querySelectorAll('canvas').forEach(c=>c.remove());window.O2={pose:'measure',eyes:'off',dpr:3,film:1};const h=Bench.start(s,O2);h.jump(2);h.jump(2);return [s.querySelector('.gl').toDataURL('image/png'),O2.lens]})()")
    im=Image.open(io.BytesIO(base64.b64decode(r[0].split(',')[1]))); bb=im.getbbox(); c=im.crop(bb); w,h=c.size; L=r[1]; k=3; x0=(L[0][0]*k-bb[0])/w; y0=(L[0][1]*k-bb[1])/h; x1=(L[2][0]*k-bb[0])/w; y1=(L[2][1]*k-bb[1])/h
    H=520; c=c.resize((round(w*H/h),H),Image.LANCZOS); c.save('../../public/bot.webp',quality=88,method=6); print(c.size,'lens',[round(v,4) for v in (x0,y0,x1,y1)]); bg=Image.new('RGB',c.size,(13,64,48)); bg.paste(c,(0,0),c); bg.save('/home/claude/t/bot_v.png'); await b.close()
asyncio.run(go())
