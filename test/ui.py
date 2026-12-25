import asyncio, sys, os
from playwright.async_api import async_playwright
B='http://localhost:8787'
class T:
  async def __aenter__(s):
    s.p=await async_playwright().start(); s.b=await s.p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist']); return s
  async def __aexit__(s,*a): await s.b.close(); await s.p.stop()
  async def ctx(s,w,h,**k):
    c=await s.b.new_context(viewport={'width':w,'height':h},reduced_motion=k.pop('rm','reduce'),service_workers=k.pop('sw','block'),**k); return c
  async def page(s,c,hash=''):
    g=await c.new_page(); g.on('pageerror',lambda e:print('ERR',str(e)[:500])); g.on('console',lambda m:print('CON',m.text[:300]) if m.type in('error','warning') else None)
    await g.goto(B+'/'+hash); await g.wait_for_timeout(500); return g
async def login(g,mail='test@example.com',pw='lamington1'):
  await g.fill('#gMail',mail); await g.fill('#gPw',pw); await g.click('#gate .dark'); await g.wait_for_selector('#app:not([hidden])'); await g.wait_for_timeout(500)
async def over(g,tag=''):
  r=await g.evaluate('''()=>{const W=document.documentElement.clientWidth,o=[];if(document.documentElement.scrollWidth>W+1)o.push('PAGE '+document.documentElement.scrollWidth);for(const e of document.querySelectorAll('body *')){const b=e.getBoundingClientRect();if(!b.width||e.closest('svg,.tabs,.picks,.seg4,.paper,pre,#edge,dialog'))continue;const s=getComputedStyle(e);if(b.right>W+1.5||b.left<-1.5)o.push(e.tagName+'.'+e.className+' '+Math.round(b.left)+'-'+Math.round(b.right));if(e.scrollWidth>e.clientWidth+2&&s.overflow!=='visible'&&s.overflow!=='auto'&&s.display!=='inline'&&!/^(INPUT|SELECT)$/.test(e.tagName))o.push('CLIP '+e.tagName+'.'+e.className)}return o.slice(0,8)}''')
  if r: print('OVER',tag,r)
