import asyncio, base64, io, functools, threading, http.server, os, shutil
os.chdir(os.path.dirname(os.path.abspath(__file__))); shutil.copy('../../public/vendor/three.min.js', '.')
from playwright.async_api import async_playwright
from PIL import Image
h = functools.partial(http.server.SimpleHTTPRequestHandler, directory='.'); http.server.SimpleHTTPRequestHandler.log_message = lambda *a: None; v = http.server.ThreadingHTTPServer(('127.0.0.1', 8795), h); threading.Thread(target=v.serve_forever, daemon=True).start()
async def m():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist']); g = await b.new_page(); g.on('pageerror', lambda e: print('ERR', e)); await g.goto('http://127.0.0.1:8795/solder.html')
    for k in ('done', 'now', 'ahead'):
      i = Image.open(io.BytesIO(base64.b64decode((await g.evaluate(f"shot('{k}')")).split(',')[1]))); i.resize((240, 240), Image.LANCZOS).save(f'/tmp/j_{k}.png')
    await b.close()
asyncio.run(m())
s = Image.new('RGB', (1500, 520), (232, 244, 241))
for n, k in enumerate(('done', 'now', 'ahead')):
  i = Image.open(f'/tmp/j_{k}.png'); s.paste(i, (20 + n * 260, 10), i); j = i.resize((48, 48), Image.LANCZOS); s.paste(j, (120 + n * 260, 270), j)
d = Image.new('RGB', (700, 520), (27, 46, 44))
for n, k in enumerate(('done', 'now', 'ahead')): i = Image.open(f'/tmp/j_{k}.png').resize((200, 200), Image.LANCZOS); d.paste(i, (20 + n * 220, 20), i); j = i.resize((48, 48), Image.LANCZOS); d.paste(j, (100 + n * 220, 270), j)
s.paste(d, (800, 0)); s.save('/tmp/j.png')
