# Draws the app icons from the site's own robot. Needs the test server running.
import asyncio,sys; sys.path.insert(0,__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'../test'))
from ui import *
async def m():
  async with T() as t:
    c=await t.ctx(600,600,color_scheme='light'); g=await t.page(c)
    for f,s,k in (('192',192,.7),('512',512,.7),('mask',512,.54),('apple',180,.7)):
      await g.set_viewport_size({'width':s,'height':s})
      await g.evaluate(f'''()=>{{document.body.innerHTML='<div style="position:fixed;inset:0;display:grid;place-items:center;background:linear-gradient(150deg,#d3efe8,#7cc9bb)">'+bot('open')+'</div>';document.querySelector('.bot').style.width='{int(s*k)}px'}}'''); await g.wait_for_timeout(500); await g.screenshot(path=f'/home/claude/site/public/icons/{f}.png')
asyncio.run(m())
