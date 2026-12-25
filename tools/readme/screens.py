# Takes the pictures of the app that the README uses, in light and dark. Start the test server first: bash test/live.sh
import asyncio, os, sys; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE + '/../../test')
from ui import *
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/rd'; os.makedirs(OUT, exist_ok=True); CAM = 'idea-imy1urlnxr35mi'
async def main():
  async with T() as t:
    first = True
    for th in ('light', 'dark'):
      c = await t.ctx(1240, 820, color_scheme=th, device_scale_factor=2); g = await t.page(c, '#login'); await login(g); W = g.wait_for_timeout
      snap = lambda n, **k: g.screenshot(path=f'{OUT}/{n}-{th}.png', **k)
      async def part(sel, n): await (await g.query_selector(sel)).screenshot(path=f'{OUT}/{n}-{th}.png')
      await g.evaluate(f"location.hash='{CAM}'"); await W(1500)
      if first: # use the motion camera, the version that came back through Tinker
        await g.click('[data-tab=tinker]'); await g.fill('#tkPaste', open(HERE + '/../../test/answer.txt').read()); await g.click('[data-act=tkRead]'); await W(500); await snap('changes', full_page=True); await g.click('[data-act=tkYes]'); await W(1500); first = False
      await g.click('[data-tab=overview]'); await W(600); await g.click('[data-act=flip]'); await W(5000); await g.evaluate('scrollTo(0,0)'); await W(300); await snap('project')
      await g.click('[data-tab=wiring]'); await W(900); await part('#dg', 'wiring')
      await g.click('[data-tab=pcb]'); await g.wait_for_selector('.pcbv svg', timeout=60000); await W(3000); await g.evaluate("document.querySelector('.pcbv').style.background='none'"); open(f'{OUT}/board.svg', 'w').write(await g.evaluate("document.querySelector('.pcbv svg').outerHTML"))
      if th == 'light': # the 3D models alone, on nothing
        await g.click('[data-tab=model]'); await g.wait_for_selector('[data-act=mkPrints]', timeout=60000); await W(1500)
        await g.evaluate('''()=>{const s=document.createElement('style');s.textContent='html,body{background:none!important}body>*:not(#shot){display:none!important}#shot{position:fixed;inset:0}#shot output,#shot .v3b,#shot .v3o,#shot .v3n{display:none!important}';document.head.append(s)}''')
        for n, m, k, o in (('m-design', 'S.pack.model', '{}', 0), ('m-open', 'S.pack.model', '{}', 1), ('m-pieces', 'Made.of(openId).pscene', '{th:.55}', .75), ('m-board', 'Made.of(openId).scene', '{z:1.02,ph:.95,th:.5}', 0), ('m-case', 'Made.of(openId).boxed', '{z:1.12}', .7)):
          await g.evaluate(f"(()=>{{window.shotApi&&shotApi.stop();document.getElementById('shot')?.remove();const d=document.createElement('div');d.id='shot';d.className='v3';document.body.append(d);window.shotApi=Solid.view(d,{m},{k});shotApi.open({o})}})()"); await W(1800); await g.screenshot(path=f'{OUT}/{n}.png', omit_background=True)
        await c.close(); c = await t.ctx(1240, 820, color_scheme=th, device_scale_factor=2); g = await t.page(c, '#login'); await login(g); W = g.wait_for_timeout; await g.evaluate(f"location.hash='{CAM}'"); await W(1200)
      await g.click('[data-tab=tinker]'); await W(500); await part('main, .main', 'tinker'); await c.close()
      c = await t.ctx(390, 844, color_scheme=th, device_scale_factor=3, is_mobile=True, has_touch=True); g = await t.page(c, '#login'); await login(g)
      for n, h in (('phome', 'dash'),): await g.evaluate(f"location.hash='{h}'"); await g.wait_for_timeout(1500); await g.screenshot(path=f'{OUT}/{n}-{th}.png')
      await g.evaluate(f"location.hash='{CAM}'"); await g.wait_for_timeout(1000); await g.click('[data-act=flip]'); await g.wait_for_timeout(4500); await g.screenshot(path=f'{OUT}/pproj-{th}.png'); await g.click('[data-tab=pcb]'); await g.wait_for_selector('.pcbv svg', timeout=60000); await g.wait_for_timeout(2500); await g.evaluate("document.querySelector('.tabs').scrollIntoView({block:'start'});scrollBy(0,-14)"); await g.wait_for_timeout(400); await g.screenshot(path=f'{OUT}/ppcb-{th}.png'); await c.close()
asyncio.run(main())
