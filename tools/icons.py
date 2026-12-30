# Draws the app icons from the site's own robot. Needs the test server running.
import asyncio,os,sys; sys.path.insert(0,__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'../test'))
from ui import *
async def m():
  async with T() as t:
    c=await t.ctx(600,600,color_scheme='light'); g=await t.page(c)
    for f,s,k in (('192',192,.7),('512',512,.7),('mask',512,.54),('apple',180,.7)):
      await g.set_viewport_size({'width':s,'height':s})
      await g.evaluate(f'''()=>{{document.body.innerHTML='<div style="position:fixed;inset:0;display:grid;place-items:center;background:linear-gradient(150deg,#d3efe8,#7cc9bb)">'+bot('open')+'</div>';document.querySelector('.bot').style.width='{int(s*k)}px'}}'''); await g.wait_for_timeout(500); await g.screenshot(path=f'/home/claude/site/public/icons/{f}.png')
# The small mark in a phone's status bar. Phones only use its outline, so it is one colour on nothing.
async def b():
  async with T() as t:
    c=await t.ctx(96,96); g=await c.new_page()
    await g.set_content('<style>*{margin:0;background:transparent}</style><svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 64 64" style="display:block"><path fill="#fff" fill-rule="evenodd" d="M44.4 12.2V9.6a4.6 4.6 0 1 0-3 0v2.6H22A15 15 0 0 0 7 27.200V43a15 15 0 0 0 15 15h20a15 15 0 0 0 15-15V27.200a15 15 0 0 0-12.600-15zM24 28a4 4 0 0 1 4 4v7a4 4 0 0 1-8 0v-7a4 4 0 0 1 4-4zm16 0a4 4 0 0 1 4 4v7a4 4 0 0 1-8 0v-7a4 4 0 0 1 4-4z"/><rect x="1" y="29" width="4" height="13" rx="2" fill="#fff"/><rect x="59" y="29" width="4" height="13" rx="2" fill="#fff"/></svg>'); await g.screenshot(path=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../public/icons/badge.png'),omit_background=True)
if 'badge' not in sys.argv: asyncio.run(m())
asyncio.run(b())
