# What a phone does: Back closes what is open, the note inside other apps, and alerts. Run test/live.sh first.
import asyncio, sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from ui import *
CAM = 'imy1urlnxr35mi'; bad = []; n = [0]
def ok(name, v, more=''):
  n[0] += 1
  if not v: bad.append(name); print('FAIL', name, more)
async def login(g):
  await g.goto(B + '/#login'); await g.fill('#gMail', 'test@example.com'); await g.fill('#gPw', 'lamington1'); await g.click('#gate .dark'); await g.wait_for_selector('#app:not([hidden])'); await g.wait_for_timeout(700)
async def back(g, name, phone):
  W = g.wait_for_timeout; ev = g.evaluate; at = lambda h, w=700: asyncio.gather(ev(f"location.hash={h!r}"), W(w)); up = lambda: ev("[...document.querySelectorAll('dialog[open]')].map(d=>d.id).join()"); here = lambda: ev("location.hash"); size = lambda: ev("history.length"); held = lambda: ev("!!(history.state&&history.state.top)")
  async def bk(w=450): await ev("history.back()"); await W(w)
  await at('projects'); await at('idea-' + CAM, 1600); sheet = '#moreBtn' if not phone else '#edge [data-act=add]'
  if phone and not await g.query_selector(sheet): sheet = '#moreBtn'
  await ev("scrollTo(0,240)"); await W(200); await ev("openSheet()"); await W(300); y = await ev("scrollY"); ok(name + ' sheet opens', await up() == 'sheet'); await g.fill('#link2', 'https://www.instagram.com/reel/half'); await bk()
  ok(name + ' Back closes the sheet', await up() == '' and await here() == '#idea-' + CAM, await here()); ok(name + ' the page did not move', abs(await ev("scrollY") - y) < 3, f'{y} {await ev("scrollY")}')
  await g.click(sheet); await W(300); ok(name + ' half-typed link is kept', await g.input_value('#link2') == 'https://www.instagram.com/reel/half'); L = await size(); await g.click('#shX'); await W(450); ok(name + ' its own button leaves no step', not await held() and await here() == '#idea-' + CAM); await bk(700); ok(name + ' next Back goes to the page before', await here() == '#projects', await here())
  await ev("history.forward()"); await W(900); ok(name + ' Forward comes back', await here() == '#idea-' + CAM and await up() == ''); await ev("history.forward()"); await W(600); ok(name + ' Forward again does nothing odd', await here() == '#idea-' + CAM and not await held())
  # Escape is how a phone that closes sheets by itself behaves: it is closed, and no step is left behind
  await g.click(sheet); await W(300); await g.keyboard.press('Escape'); await W(450); ok(name + ' closed by the phone itself', await up() == '' and not await held()); await bk(700); ok(name + ' and no second Back is needed', await here() == '#projects'); await ev("history.forward()"); await W(900)
  # opened and closed quickly, many times
  for _ in range(6): await ev("openSheet()"); await ev("$('sheet').close()")
  await ev("openSheet()"); await W(500); ok(name + ' quick taps', await up() == 'sheet' and await held()); await bk(); ok(name + ' still one Back', await up() == '' and not await held() and await here() == '#idea-' + CAM)
  for what, js, want in (('picture', "picBox(openId)", 'picBox'), ('safety', "acts.safe?acts.safe():part('safety').then(()=>Safety.open(openId))", 'safeBox')):
    try: await ev("()=>{" + js + "}")
    except Exception as e: print(what, str(e)[:120])
    await W(900)
    if await up() != want: print('   not opened:', what, await up()); continue
    await bk(); ok(f'{name} Back closes: {what}', await up() == '' and await here() == '#idea-' + CAM and not await held(), await up())
  await ev("acts.tab({dataset:{tab:'model'}})"); await W(2500)
  if await g.query_selector('[data-v=full]'):
    await ev("document.querySelector('[data-v=full]').click()"); await W(400); ok(name + ' 3D fills the screen', await ev("!!document.querySelector('.full')")); await bk(); ok(name + ' Back leaves full screen', not await ev("!!document.querySelector('.full')") and await here() == '#idea-' + CAM and not await held())
    await ev("document.querySelector('[data-v=full]').click()"); await W(300); await ev("document.querySelector('[data-v=full]').click()"); await W(450); ok(name + ' closing it leaves no step', not await held())
  await at('dash'); await at('projects'); await ev("openBox($('more'))"); await W(350); ok(name + ' more opens', await up() == 'more'); await ev("document.querySelector('#moreNav a[href=\"#settings\"]').click()"); await W(700); ok(name + ' a page from the sheet', await here() == '#settings' and await up() == '' and not await held()); await bk(700); ok(name + ' Back from it skips the sheet', await here() == '#projects', await here()); await bk(700); ok(name + ' and then the one before', await here() == '#dash', await here())
  await ev("openBox($('more'))"); await W(350); await ev("(document.querySelector('#moreNav [data-act=add]')||{click(){$('more').close();openSheet()}}).click()"); await W(500); ok(name + ' one sheet after another', await up() == 'sheet' and await held()); await bk(); ok(name + ' one Back for it', await up() == '' and await here() == '#dash' and not await held())
  await g.click(sheet if await g.is_visible(sheet) else '#moreBtn'); await W(300); await g.reload(); await W(1500); ok(name + ' after a reload', await up() == '' and not await held() and await here() == '#dash'); await bk(700); ok(name + ' Back still works after it', await here() != '#dash' or phone, await here())
  await at('kit'); await ev("openSheet()"); await W(300); await ev("location.hash='roadmap'"); await W(600); ok(name + ' another page closes it', await up() == '' and await here() == '#roadmap'); await bk(800); ok(name + ' no stale step', await here() == '#kit' and not await held(), await here())
UA = {'Instagram': 'Mozilla/5.0 (Linux; Android 15; Pixel 8 Build/AP4A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0 Mobile Safari/537.36 Instagram 400.0.0.40.60 Android', 'LinkedIn': 'Mozilla/5.0 (Linux; Android 14; SM-A546E; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0 Mobile Safari/537.36 [LinkedInApp]/4.1.1000', 'Facebook': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22G86 [FBAN/FBIOS;FBAV/530.0]', 'Snapchat': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22G86 Snapchat/13.50 (like Safari/8621)', 'another app': 'Mozilla/5.0 (Linux; Android 13; RMX3085; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/139.0 Mobile Safari/537.36',
  '': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36'}
async def inside(t, errs):
  for name, ua in UA.items():
    c = await t.ctx(320 if name == 'LinkedIn' else 390, 844, user_agent=ua, permissions=['clipboard-read', 'clipboard-write']); g = await c.new_page(); g.on('pageerror', lambda e: errs.append(str(e))); ev = g.evaluate; await g.goto(B + '/#signup'); await g.wait_for_timeout(900); vis = await g.is_visible('#inapp'); txt = await g.inner_text('#inapp') if vis else ''
    if not name: ok('no note in Chrome itself', not vis); continue
    ios = 'iPhone' in ua; ok('note in ' + name, vis and f'You are inside {name}.' in txt and ('Open in Safari' if ios else 'Open in Chrome') in txt, txt); ok('fits: ' + name, await ev('document.documentElement.scrollWidth<=innerWidth')); ok('login still works under it: ' + name, await g.is_visible('#gSignup .dark')); ok('says how only when needed: ' + name, ('three dots' in txt) == ios and ('Copy the link' in txt) == ios, txt)
    if name == 'Instagram':
      s = await c.new_cdp_session(g); await s.send('Page.enable'); asked = []; s.on('Page.frameRequestedNavigation', lambda e: asked.append(e['url'])); s.on('Page.frameScheduledNavigation', lambda e: asked.append(e['url'])); await g.goto(B + '/#post-pabc1234'); await g.wait_for_timeout(700); await g.click('#inapp [data-k=go]'); await g.wait_for_timeout(2300); ok('the button asks for Chrome', any(u.startswith('intent://localhost:8787/#post-pabc1234#Intent;scheme=https;package=com.android.chrome') for u in asked), asked); ok('blocked button explains itself', 'three dots' in await g.inner_text('#inapp') and 'Copy the link' in await g.inner_text('#inapp')); await ev("(navigator.clipboard.writeText=t=>{window.took=t;return Promise.resolve()},document.querySelector('#inapp [data-k=copy]').click())"); await g.wait_for_timeout(200); ok('copies the page they wanted', await ev('window.took') == B + '/#post-pabc1234', await ev('window.took'))
    if ios: await g.click('#inapp [data-k=copy]'); await g.wait_for_timeout(200); ok('iPhone copies the link: ' + name, (await ev('navigator.clipboard.readText()')).startswith(B))
    await g.screenshot(path=f'/tmp/t-in-{name.replace(" ", "")}.png'); await ev("document.querySelector('#inapp .x').click()"); ok('closes: ' + name, not await g.is_visible('#inapp')); await g.reload(); await g.wait_for_timeout(700); ok('stays closed: ' + name, not await g.is_visible('#inapp')); await c.close()
async def main():
  async with T() as t:
    errs = []
    async def person(w, h, **k):
      c = await t.ctx(w, h, **k); g = await c.new_page(); g.set_default_timeout(9000); g.on('pageerror', lambda e: errs.append((g.url[-40:] + ' ' + str(e) + ' ' + str(e.stack))[:700])); return g
    for name, w, h, phone in (('phone', 390, 844, True), ('laptop', 1366, 860, False)):
      g = await person(w, h, color_scheme='dark' if phone else 'light'); await login(g); await back(g, name, phone)
    await inside(t, errs); ok('no page errors', not errs, errs[:2]); print(f'{n[0] - len(bad)} of {n[0]} phone checks passed')
asyncio.run(main()); sys.exit(1 if bad else 0)
