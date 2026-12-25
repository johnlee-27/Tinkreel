# Builds the pictures in the README from the app's own screens. First run screens.py, then: python3 tools/readme/make.py [folder with the screens]
import asyncio, base64, io, os, sys
from PIL import Image
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(HERE, '../..'); S = sys.argv[1] if len(sys.argv) > 1 else '/tmp/rd'; O = R + '/docs'; os.makedirs(O, exist_ok=True)
uri = lambda p: f"data:{'font/woff2' if p.endswith('woff2') else 'image/' + p.rsplit('.')[-1]};base64," + base64.b64encode(open(p, 'rb').read()).decode()
TONE = {'light': dict(mat='#e8f4f1', ink='#16302e', sub='#54706c', tick='rgba(34,117,106,.26)', edge='#16302e', pop='0 26px 60px -22px rgba(16,70,62,.42)'), 'dark': dict(mat='#1b2f2d', ink='#eef8f6', sub='#a1bcb7', tick='rgba(170,226,215,.22)', edge='#0a1413', pop='0 26px 60px -18px rgba(0,0,0,.75)')}
FONT = f"@font-face{{font-family:Head;src:url({uri(R + '/public/fonts/head.woff2')});font-weight:400 800}}@font-face{{font-family:Figtree;src:url({uri(R + '/public/fonts/figtree.woff2')});font-weight:400 700}}"
def page(t, h, body, css=''):
    c = TONE[t]; return f"""<style>{FONT}*{{box-sizing:border-box;margin:0}}html,body{{background:none}}#p{{position:relative;width:1000px;height:{h}px;overflow:hidden;border-radius:30px;--mat:{c['mat']};--bg:{c['mat']};background:{c['mat']};color:{c['ink']};font:500 20px/1.4 Figtree}}
#p::before{{content:"";position:absolute;left:36px;right:36px;top:0;height:12px;background:repeating-linear-gradient(90deg,{c['tick']} 0 1.5px,transparent 1.5px 12px) 0 0/100% 6px no-repeat,repeating-linear-gradient(90deg,{c['tick']} 0 1.5px,transparent 1.5px 60px) 0 0/100% 12px no-repeat}}
img,svg{{position:absolute;display:block}}.win{{border-radius:18px;box-shadow:{c['pop']}}}.ph{{border-radius:44px;border:9px solid {c['edge']};box-shadow:{c['pop']}}}{css}</style><div id="p">{body}</div>"""
im = lambda n, style, cls='': f'<img class="{cls}" src="{uri(f"{S}/{n}.png")}" style="{style}">'
def panels(t):
    board = open(S + '/board.svg').read()
    yield 'project', 610, im(f'project-{t}', 'left:62px;top:52px;width:876px', 'win'), ''
    yield 'board', 500, f'<div class="b">{board}</div>' + im('m-board', 'left:352px;top:6px;width:700px'), '.b text{font:600 1px Figtree;letter-spacing:.01em}.b .thru{fill:var(--mat)}.b svg{left:84px;top:56px;height:392px;width:auto;filter:drop-shadow(0 18px 26px rgba(10,60,52,.28))}'
    yield 'kicad', 560, im('kicad', 'left:62px;top:52px;width:876px', 'win'), ''
    yield 'print', 500, im('m-open', 'left:-92px;top:26px;width:690px') + im('m-case', 'left:412px;top:44px;width:640px'), ''
    yield 'phone', 520, im('phome-light', 'left:92px;top:96px;width:252px', 'ph') + im('pproj-dark', 'left:374px;top:52px;width:252px', 'ph') + im('ppcb-light', 'left:656px;top:96px;width:252px', 'ph'), ''
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox']); g = await b.new_page(viewport={'width': 1000, 'height': 700}, device_scale_factor=1.8)
        async def shot(html): await g.set_content(html); await g.evaluate('document.fonts.ready'); await g.wait_for_timeout(350); return Image.open(io.BytesIO(await (await g.query_selector('#p')).screenshot(omit_background=True))).convert('RGBA')
        for t in TONE:
            for n, h, body, css in panels(t): (await shot(page(t, h, body, css))).save(f'{O}/{n}-{t}.webp', quality=84, method=6)
            c = TONE[t]; text = f'<div class="t"><div class="l"><img src="{uri(R + "/public/robot.webp")}">Tinkreel</div><h1>Saved it?<br>Build it.</h1><p>Paste a hardware reel. Get a project you can really build.</p></div>'
            css = f'.t{{position:absolute;left:64px;top:52px;width:470px}}.l{{display:flex;align-items:center;gap:12px;font:600 27px Head}}.l img{{position:static;height:44px}}h1{{font:700 92px/1 Head;letter-spacing:-.025em;margin:38px 0 20px}}p{{font-size:24px;color:{c["sub"]};max-width:390px}}'
            base = await shot(page(t, 440, text, css)); mask = base.getchannel('A'); w = round(440 * 1.8); x = base.width - w
            film = lambda k: Image.open(f'{R}/public/scroll/{k:03d}.webp').convert('RGBA').resize((w, w), Image.LANCZOS)
            def frame(k, l=None, a=0):
                f = film(k); f = Image.blend(f, film(l), a) if l is not None else f; o = base.copy(); o.alpha_composite(f, (x, 0)); o.putalpha(mask); return o
            size = (1520, round(base.height * 1520 / base.width)); F, D = [], []
            for k in range(0, 121, 2): F.append(frame(k)); D.append({0: 1500, 40: 700, 84: 2200, 120: 1700}.get(k, 80))
            for n in range(1, 8): F.append(frame(120, 0, n / 8)); D.append(70)
            F = [f.resize(size, Image.LANCZOS) for f in F]; F[0].save(f'{O}/banner-{t}.webp', save_all=True, append_images=F[1:], duration=D, loop=0, quality=80, method=5)
        # the picture people see when they share the link: upload it under Settings, Social preview
        c = TONE['light']; card = await shot(page('light', 500, text.replace('class="t"', 'class="t" style="top:84px"'), css.replace(TONE['dark']['sub'], c['sub'])).replace('border-radius:30px', 'border-radius:0')); f = film(120).resize((round(500 * 1.8),) * 2, Image.LANCZOS); card.alpha_composite(f, (card.width - f.width, 0)); card.convert('RGB').resize((1280, 640), Image.LANCZOS).save(f'{O}/preview.png', optimize=True)
        await g.set_viewport_size({'width': 400, 'height': 200}); btn = await shot(f'<style>{FONT}html,body{{background:none;margin:0}}#p{{display:inline-block;padding:13px 28px 14px;border-radius:17px;background:#22756a;color:#fff;font:600 20px/1.3 Figtree}}</style><div id="p">Open Tinkreel</div>'); btn.save(f'{O}/open.webp', quality=95, method=6); await b.close()
asyncio.run(main())
