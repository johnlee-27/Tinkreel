import asyncio,http.server,threading,sys,json,os,shutil
HERE=os.path.dirname(os.path.abspath(__file__)); shutil.copy(HERE+'/../../public/vendor/three.min.js',HERE)
from playwright.async_api import async_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory=HERE,**k)
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Q); PORT=srv.server_address[1]; threading.Thread(target=srv.serve_forever,daemon=True).start()
async def main(ts,out,opts='{}'):
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    pg=await b.new_page(viewport={'width':900,'height':900},reduced_motion='reduce'); pg.on('pageerror',lambda e:print('ERR',str(e)[:300]))
    await pg.goto(f'http://127.0.0.1:{PORT}/film.html'); await pg.wait_for_function('window.H',timeout=60000); await pg.evaluate(f"(o)=>{{Object.assign(O,o)}}",json.loads(opts)); meta=[]
    for i,t in enumerate(ts):
      await pg.evaluate(f'H.jump({t})'); d=await pg.evaluate("(()=>{H.jump(%s);return document.querySelector('.gl').toDataURL('image/png')})()"%t)
      import base64; open(f'{out}{i:03d}.png','wb').write(base64.b64decode(d.split(',')[1])); meta.append(await pg.evaluate('O.tags'))
    json.dump(meta,open(out+'tags.json','w')); await b.close()
if __name__=='__main__':
  a=sys.argv; import os; os.makedirs(os.path.dirname(a[1]) or '.',exist_ok=True); asyncio.run(main([float(x) for x in a[2].split(',')],a[1],a[3] if len(a)>3 else '{}'))
