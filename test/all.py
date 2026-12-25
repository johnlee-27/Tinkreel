# Goes through every function of the app against the local copy of the server. Run test/live.sh first.
import asyncio, sys, re; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from ui import *
CAM = 'imy1urlnxr35mi'; HOV = 'imy1un0slaecfm'; bad = []; n = [0]
def ok(name, v, more=''):
  n[0] += 1
  if not v: bad.append(name); print('FAIL', name, more)
async def main():
  async with T() as t:
    c = await t.ctx(1360, 860, color_scheme='light', accept_downloads=True, permissions=['clipboard-read', 'clipboard-write']); errs = []
    g = await c.new_page(); g.on('pageerror', lambda e: errs.append(str(e))); g.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'Failed to load' not in m.text and 'Service Worker' not in m.text else None); g.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    W = g.wait_for_timeout; ev = g.evaluate; txt = lambda s: ev(f"(document.querySelector({s!r})||{{}}).textContent||''")
    async def at(h, w=450): await ev(f"location.hash={h!r}"); await W(w)
    async def say(): return await txt('#toast')
    # front page
    await g.goto(B + '/'); await W(900); ok('front title', await g.title() == 'Tinkreel'); ok('front brand', 'Reel to bench' not in await txt('#home'))
    ok('robot story drawn', await ev("(()=>{const c=document.getElementById('film');return c.getContext('2d').getImageData(380,380,1,1).data[3]>0})()"))
    for k in ('parts', 'wiring', 'code', 'steps', 'verdict'): await g.click(f'[data-demo={k}]'); await W(120); ok('front demo ' + k, len(await txt('#out')) > 40)
    await g.click('.nav [data-look]'); ok('front dark', await ev("document.documentElement.dataset.theme") == 'dark'); await g.click('.nav [data-look]')
    await g.click('summary >> nth=1'); ok('faq opens', await ev("document.querySelectorAll('details')[1].open"))
    # logging in
    await g.click('#navIn'); await W(400); await g.fill('#gMail', 'test@example.com'); await g.fill('#gPw', 'wrongpass'); await g.click('#gate .dark'); await W(900); ok('wrong password refused', len(await txt('#lerr')) > 5 and await ev("document.getElementById('app').hidden"))
    await g.fill('#gPw', 'lamington1'); await g.click('#gate .dark'); await g.wait_for_selector('#app:not([hidden])'); await W(700); ok('logged in', 'Swarit' in await txt('.hello h1'))
    # home and the semester chip
    for k in range(1, 9):
      await g.click(f'.pin[data-n="{k}"]'); await W(120); ok(f'semester {k}', (await txt('#view .big')) == str(k) and (k == 2 or f'Semester {k}' in await txt('#view .hi')))
    await g.click('.hi .line'); await W(150); ok('back to today', 'Good' in await txt('.hello h1')); await g.focus('.pin[data-n="5"]'); await g.keyboard.press('Enter'); await W(150); ok('chip by keyboard', await txt('#view .big') == '5'); await g.click('.pin[data-n="2"]')
    ok('one soldered', await ev("document.querySelectorAll('#view .pin image').length") == 1 and await ev("(async()=>{const i=new Image();i.src=document.querySelector('#view .pin image').getAttribute('href');await i.decode();return i.naturalWidth})()") > 100)
    # every link in the menu, light and dark
    for p, h in (('projects', 'Projects'), ('roadmap', 'Roadmap'), ('shopping', 'Shopping list'), ('built', 'Built'), ('kit', 'My kit'), ('settings', 'Settings')): await g.click(f'#menu a[href="#{p}"]'); await W(350); ok('page ' + p, await txt('#view h1') == h, await txt('#view h1'))
    # projects: pictures, filter, moving
    await at('projects'); ok('4 projects', await ev("document.querySelectorAll('.pj').length") == 4); ok('pictures load', all(w > 100 for w in await ev("Promise.all([...document.querySelectorAll('.pj img.cov')].map(async i=>{i.loading='eager';await i.decode().catch(()=>0);return i.naturalWidth}))")))
    await g.click('[data-act=only][data-k="1"]'); await W(200); ok('filter', await ev("[...document.querySelectorAll('.lane:not(.none)')].filter(l=>getComputedStyle(l).display!=='none').length") == 1); await g.click('[data-act=only][data-k=""]'); await W(150)
    await g.select_option(f'select[data-tier={CAM}]', '0'); await W(400); ok('moved by menu', await ev(f"verdict(S.ideas.get('{CAM}'),'{CAM}').tier") == 0 and 'Moved' in await say()); await g.select_option(f'select[data-tier={CAM}]', ''); await W(300); ok('back to auto', await ev(f"verdict(S.ideas.get('{CAM}'),'{CAM}').moved") is False)
    b = await (await g.query_selector(f'.pj[data-id={HOV}]')).bounding_box(); await g.mouse.move(b['x'] + 80, b['y'] + 60); await g.mouse.down(); await g.mouse.move(b['x'] + 90, b['y'] + 40, steps=4); await g.mouse.move(700, 600, steps=5); await W(300); r = await ev("(()=>{const r=document.querySelectorAll('.bins b')[3].getBoundingClientRect();return [r.x+40,r.y+30]})()"); await g.mouse.move(*r, steps=6); await W(100); await g.mouse.up(); await W(500); ok('dragged', await ev(f"verdict(S.ideas.get('{HOV}'),'{HOV}').tier") == 3, [b, r, await say()]); await ev(f"saveIdea('{HOV}',{{tier:null}})"); await W(700)
    # one project
    await at('idea-' + CAM, 900); ok('project opens', 'ESP32-CAM' in await txt('#view h1'))
    await g.click('[data-act=tier][data-k="2"]'); await W(250); ok('group picker', 'You moved it here' in await txt('#view')); await g.click('.lead [data-act=tier][data-k=""]'); await W(250)
    await g.click('[data-act=flip]'); await W(2500); ok('3D shows', await ev("document.querySelectorAll('.v3 canvas').length") == 1); await g.evaluate("(()=>{const e=document.querySelector('.v3o input');e.value=70;e.dispatchEvent(new Event('input',{bubbles:true}))})()"); await W(900); ok('model opens up', await ev("document.querySelector('.v3o input').value") == '70'); await g.click('[data-v=in]'); await g.click('[data-v=out]'); await g.click('[data-v=full]'); await W(500); ok('3D full screen', await ev("(()=>{const b=document.querySelector('.v3').getBoundingClientRect();return b.width==innerWidth&&b.height==innerHeight&&document.elementFromPoint(100,innerHeight/2).tagName=='CANVAS'})()")); await g.keyboard.press('Escape'); await W(300); ok('3D back to its frame', await ev("document.querySelector('.v3').getBoundingClientRect().width<innerWidth/2")); await g.click('[data-act=flip]'); await W(300)
    k = 0
    while await g.query_selector('[data-act=learnt]') and k < 6: await g.click('[data-act=learnt]'); await W(300); k += 1
    ok('learning moves it to Build now', await ev(f"verdict(S.ideas.get('{CAM}'),'{CAM}').tier") == 0)
    await g.click('[data-act=start]'); await W(500); ok('on the bench', 'On your bench' in await say())
    await g.click('[data-tab=parts]'); await W(300); await g.click('[data-own="0"]'); await W(300); ok('part ticked', await ev(f"progress(S.ideas.get('{CAM}')).parts[0]") == 1); await g.click('[data-act=copyParts]'); await W(200); ok('parts copied', '₹' in await ev("navigator.clipboard.readText()"))
    await g.click('[data-act=shop]'); await W(1800); ok('prices checked again', not await ev("busy.has('shop')"))
    await g.click('[data-tab=wiring]'); await W(400); ok('diagram', await ev("document.querySelectorAll('#dg svg').length") == 1); await g.click('#wire0'); await W(200)
    async with g.expect_download(timeout=5000) as d: await g.click('[data-act=svg]')
    ok('diagram download', (await d.value).suggested_filename.endswith('.svg'))
    await g.click('[data-tab=code]'); await W(250); await g.click('[data-act=copyCode]'); await W(200); ok('code copied', 'void setup' in await ev("navigator.clipboard.readText()"))
    await g.click('[data-tab=steps]'); await W(250); await g.click('#st0'); await g.click('#st1'); await W(1200); ok('steps ticked', await ev(f"progress(S.ideas.get('{CAM}')).steps[0]") == 2)
    await g.click('[data-tab=model]'); await W(2200); await g.click('[data-act=pick]'); await W(300)
    import zipfile
    async def down(sel):
      async with g.expect_download(timeout=20000) as d: await g.click(sel)
      v = await d.value; return v.suggested_filename, await v.path()
    await g.wait_for_selector('[data-act=mkPrints]', timeout=60000)
    fn, p = await down('[data-act=mkPiece] >> nth=0'); ok('3D print file', fn.endswith('.stl') and open(p, 'rb').read(84)[80:84] != b'\0\0\0\0')
    fn, p = await down('[data-act=mkStep]'); ok('STEP file', fn.endswith('.step') and 'MANIFOLD_SOLID_BREP' in open(p).read())
    fn, p = await down('[data-act=mkScad]'); ok('OpenSCAD file', fn.endswith('.scad') and 'module case_body' in open(p).read())
    fn, p = await down('[data-act=mkPrints]'); z = zipfile.ZipFile(p); ok('all print files in one zip', z.testzip() is None and {'prompt.txt', 'read-me-first.txt'} <= set(z.namelist()) and sum(x.endswith('.stl') for x in z.namelist()) >= 2)
    await g.click('[data-act=copyCad]'); await W(150); ok('print prompt copied', 'WHAT HAS TO FIT INSIDE' in await ev("navigator.clipboard.readText()"))
    await g.click('.io [data-act=view3]'); await W(1500); ok('print pieces show in 3D', await ev("v3 && v3.api && v3.model !== S.pack.model && v3.api.parts > 3")); await g.click('.io [data-act=view3]'); await W(800); ok('and the design comes back', await ev("v3 && v3.model === S.pack.model"))
    await g.click('[data-tab=pcb]'); await g.wait_for_selector('.pcbv svg', timeout=60000); await W(2500); ok('board shows in 3D', await ev("v3 && v3.api && v3.model === Made.of(openId).scene && v3.api.parts > 4"))
    fn, p = await down('[data-act=mkKicad]'); z = zipfile.ZipFile(p); N = z.namelist(); base = fn.replace('-kicad-project.zip', ''); ok('KiCad project', fn.endswith('-kicad-project.zip') and z.testzip() is None and {base + '.kicad_pro', base + '.kicad_sch', base + '.kicad_pcb', 'fp-lib-table', 'sym-lib-table', 'prompt.txt', 'read-me-first.txt'} <= set(N) and all(any(x.endswith(e) for x in N) for e in ('.kicad_sym', '.kicad_mod', '.wrl')))
    import shutil; shutil.copy(p, '/tmp/fresh-kicad.zip'); await W(300); h = await g.inner_text('#kiHelp'); ok('how to open it shows after the download', await ev("$('kiHelp').open") and fn in h and base + '.kicad_pro' in h and '*' not in h and '*' not in z.read('read-me-first.txt').decode()); await g.click('#kiHelp button'); ok('and closes', not await ev("$('kiHelp').open"))
    fn, p = await down('[data-act=mkPaper]'); ok('paper test', fn.endswith('.pdf') and open(p, 'rb').read(4) == b'%PDF')
    fn, p = await down('[data-act=mkCase]'); ok('case for the board', zipfile.ZipFile(p).testzip() is None)
    await g.click('[data-act=copyPcb]'); await W(150); ok('board prompt copied', 'CONNECTIONS' in await ev("navigator.clipboard.readText()"))
    await g.click('[data-act=mkSide][data-k=back]'); await W(200); ok('back of the board', 'Back' in await g.get_attribute('.pcbv svg', 'aria-label')); w0 = await ev("document.querySelector('.pcbv svg').getBoundingClientRect().width"); await g.click('[data-act=mkZoom][data-k=in]'); await W(200); ok('picture zooms', await ev("document.querySelector('.pcbv svg').getBoundingClientRect().width") > w0 * 1.3); await g.click('[data-act=mkFull]'); await W(200); ok('picture fills the screen', await ev("document.querySelector('.pcb').getBoundingClientRect().height") >= await ev('innerHeight') - 2); await g.click('[data-act=mkFull]'); await g.click('[data-act=boxed]'); await W(1800); ok('board in its case', await ev("v3 && v3.model === Made.of(openId).boxed")); await g.click('[data-act=boxed]'); await W(500); await g.click('[data-tab=model]'); await W(1800)
    async with g.expect_download(timeout=8000) as d: await g.click('[data-act=page3d]')
    v = await d.value; await v.save_as('/tmp/saved.html'); w = await (await t.ctx(1200, 800)).new_page(); w.on('pageerror', lambda e: errs.append('saved page ' + str(e))); w.on('request', lambda r: errs.append('saved page asks for ' + r.url) if r.url.startswith('http') else None); await w.goto('file:///tmp/saved.html'); await w.wait_for_timeout(2500); await w.click('#list button >> nth=11'); await w.wait_for_timeout(500); ok('saved web page works alone', 'ESP32-CAM PCB' in await w.inner_text('#v output') and await w.evaluate("api.parts") == 24); await w.close()
    P = []
    for k in ('web', 'mesh'): await g.click(f'[data-act=kind3][data-k={k}]'); await W(150); await g.click('[data-act=copy3]'); await W(150); P.append(await ev("navigator.clipboard.readText()"))
    ok('both 3D prompts', 'three.min.js' in P[0] and 'ESP32-CAM' in P[0] and 300 < len(P[1]) < 900, [len(x) for x in P])
    await g.set_input_files('#page3', '/tmp/saved.html'); await W(4000); F = [x for x in g.frames if '/api/page' in x.url]; ok('own page shows', F and await F[0].evaluate("document.querySelectorAll('canvas').length") == 1); await g.click('[data-act=mine3]'); await W(1200); ok('back to the app model', await ev("document.querySelectorAll('.v3 canvas').length") == 1); await g.click('[data-act=drop3]'); await W(700); ok('own page removed', not await ev(f"S.ideas.get('{CAM}').page"))
    # taking it to another AI and back
    await g.click('[data-act=tinker]'); await W(500)
    async with g.expect_download(timeout=8000) as d: await g.click('[data-act=tkGet]')
    v = await d.value; await v.save_as('/tmp/tk.txt'); x = open('/tmp/tk.txt').read(); ok('project file', v.suggested_filename.endswith('-tinkreel-v1.txt') and all('[[tinkreel:' + k + ']]\n' in x for k in ('project', 'wiring', 'code', 'steps', 'model')) and 'EXPORT' in x and 'What was guessed' in x)
    await g.set_input_files('#tkFile', '/tmp/tk.txt'); await W(400); ok('unchanged file is recognised', 'same as what you have' in await txt('.rev')); await g.click('[data-act=tkNo]')
    await g.fill('#tkPaste', 'hello'); await g.click('[data-act=tkRead]'); await W(150); ok('chat without a project is refused', 'no project' in await txt('.io .note'))
    await g.fill('#tkPaste', open(sys.path[0] + '/answer.txt').read()); await g.click('[data-act=tkRead]'); await W(400); ok('changes are shown first', '5 new' in await txt('.dfs') and await ev(f"S.ideas.get('{CAM}').a.title") == 'ESP32-CAM Security Camera')
    await g.click('[data-act=tkYes]'); await W(2500); ok('new version in use', await ev(f"[S.ideas.get('{CAM}').ver, S.ideas.get('{CAM}').a.title].join()") == '2,ESP32-CAM Motion Camera' and 'SD_MMC' in await ev('S.pack.code')); await g.click('.vers [data-act=tkBack]'); await W(1200); ok('back to the first version', await ev(f"[S.ideas.get('{CAM}').ver, S.ideas.get('{CAM}').a.title].join()") == '1,ESP32-CAM Security Camera' and 'SD_MMC' not in await ev('S.pack.code'))
    await g.click('[data-tab=ask]'); await W(250); await g.fill('#ask', 'Can I use a normal ESP32?'); await g.click('#askForm button'); await W(1500); ok('ask answers', await ev("document.querySelectorAll('.chat p').length") >= 2); await g.fill('#notes', 'Test note'); await g.fill('#spent', '2'); await g.click('[data-tab=overview], .tabs button >> nth=0'); await W(500); ok('notes kept', await ev(f"S.ideas.get('{CAM}').notes") == 'Test note' and await ev(f"S.ideas.get('{CAM}').spent") == 2)
    await g.fill('#deadline', '2027-02-10'); await W(400); ok('deadline', '10' in await ev(f"S.ideas.get('{CAM}').deadline"))
    nI = await ev("S.ideas.size"); await g.click('[data-act=addUp]'); await W(3500); ok('warm-up added', await ev("S.ideas.size") == nI + 1)
    # home with something on the bench
    await at('dash'); ok('bench on home', 'On your bench' in await txt('#view') and await ev("document.querySelectorAll('.job').length") == 1)
    # a project with no plan yet
    await at('idea-' + HOV, 700); await g.click('[data-tab=wiring]'); await W(300)
    if await g.query_selector('[data-act=pack]'): await g.click('[data-act=pack]'); await W(7000); ok('full plan made', await ev("document.querySelectorAll('#dg svg').length") == 1, (await txt('#tabBody'))[:120])
    # shopping
    await at('shopping'); r0 = await ev("shopList(shopIds()).total"); await g.click('.filt [data-act=shopFor][aria-pressed=false] >> nth=0'); await W(300); ok('shopping list changes', await ev("shopList(shopIds()).total") != r0); await g.click('[data-act=copyShop]'); await W(200); ok('list copied', 'Total' in await ev("navigator.clipboard.readText()")); await g.click('.pt input >> nth=0'); await W(300); ok('bought goes to kit', 'in your kit' in await say())
    # adding: own idea, link, repeat link, bad text
    nI = await ev("S.ideas.size"); await g.click('#moreBtn'); await W(300); await g.fill('#cap', 'A plant watering robot with a soil sensor and a small pump'); await g.click('#slot .dark'); await W(5000); ok('own idea added', await ev("S.ideas.size") == nI + 1 and await ev("[...S.ideas.values()].every(i=>!i.work||Date.now()-i.work.at<9e5)"))
    await g.fill('#link', 'https://www.instagram.com/reel/DhOgYbxu4FX/'); await g.click('#go'); await W(1500); ok('repeat link spotted', await ev("S.ideas.size") == nI + 1, await say())
    # built
    await at('built'); nB = await ev("S.built.size"); await g.fill('#bTitle', 'Line follower'); await g.fill('#bNotes', 'Arduino and L298N, two motors and IR sensors'); await g.fill('#bHours', '9'); await g.click('#addBuilt button'); await W(1800); ok('past project added', await ev("S.built.size") == nB + 1); await g.click('[data-act=delBuilt] >> nth=0'); await W(200); await g.click('[data-act=delBuilt] >> nth=0'); await W(400); ok('past project removed', await ev("S.built.size") == nB)
    # kit
    await at('kit'); await g.fill('[data-me=budget]', '2500'); await g.keyboard.press('Tab'); await W(300); ok('budget', await ev("S.me.budget") == 2500); await g.click('[data-act=know] >> nth=6'); await W(200); await g.click('[data-act=box] >> nth=1'); await W(200); await g.click('[data-act=tool] >> nth=4'); await W(200); await g.select_option('.sk select >> nth=5', '3'); await W(200); await g.fill('#partName', 'Buck converter'); await g.click('#addPart button'); await W(300); ok('own part', 'Buck converter' in await txt('#view')); await g.select_option('[data-me=semester]', '3'); await W(400); await at('dash', 1800); ok('new semester solders the last', await ev("document.querySelectorAll('#view .pin image').length") == 2); await at('kit'); await g.select_option('[data-me=semester]', '2'); await W(300)
    await g.click('#bell'); await W(250); ok('updates panel', not await ev("document.getElementById('pop').hidden")); await g.keyboard.press('Escape'); await W(150); ok('panel closes', await ev("document.getElementById('pop').hidden"))
    # settings
    await at('settings', 900); await g.click('[data-act=look][data-k=dark]'); await W(200); ok('dark from settings', await ev("Look.dark")); await g.click('[data-act=look][data-k=auto]'); await W(200); ok('used AI shown', '%' in await txt('#view') and 'NaN' not in await txt('#view'))
    x = await ev("fetch('/api/export').then(async r=>[r.status,r.headers.get('content-disposition'),(await r.json()).app])"); ok('download my data', x[0] == 200 and x[2] == 'Tinkreel', x)
    await g.fill('#pwOld', 'nope12345'); await g.fill('#pwNew', 'lamington2'); await g.click('#pwForm button'); await W(900); ok('wrong old password refused', 'Changed' not in await say(), await say()); await g.fill('#pwOld', 'lamington1'); await g.fill('#pwNew', 'lamington2'); await g.click('#pwForm button'); await W(1200); s1 = await say()
    # saved on the server: a second device sees the same
    await W(1200); mine = await ev("JSON.stringify([S.me.budget,S.built.size,S.ideas.size,progress(S.ideas.get('%s')).steps])" % CAM); c2 = await t.ctx(390, 844, color_scheme='dark', is_mobile=True, has_touch=True); h = await c2.new_page(); h.on('pageerror', lambda e: errs.append('phone ' + str(e))); await h.goto(B + '/#login'); await h.wait_for_timeout(500); await login(h, pw='lamington2'); await h.wait_for_timeout(800)
    ok('new password works, second device in step', await h.evaluate("JSON.stringify([S.me.budget,S.built.size,S.ideas.size,progress(S.ideas.get('%s')).steps])" % CAM) == mine, s1)
    await h.tap('#edge .plus'); await h.wait_for_timeout(300); ok('phone add sheet', await h.evaluate("document.getElementById('sheet').open")); await h.tap('#shX'); await h.wait_for_timeout(200); await h.tap('#edge [data-act=more]'); await h.wait_for_timeout(300); ok('phone more sheet', await h.evaluate("document.getElementById('more').open")); await h.tap('#moreNav a[href="#roadmap"]'); await h.wait_for_timeout(400); ok('phone roadmap', await h.evaluate("document.querySelector('#view h1').textContent") == 'Roadmap')
    # finishing and deleting
    await at('idea-' + CAM, 600); await g.click('[data-act=pause]'); await W(300); await g.click('[data-act=start]'); await W(300); await g.click('[data-act=finish]'); await W(300); await g.fill('#fHours', '6'); await g.click('#finishForm .dark'); await W(1500); ok('marked as built', await ev(f"S.ideas.get('{CAM}').status") == 'done' and await ev("S.built.size") == nB + 1)
    i = await ev("[...S.ideas].find(([,x])=>/plant/i.test(x.typed||(x.a&&x.a.title)||''))?.[0] || [...S.ideas.keys()].pop()"); nI = await ev("S.ideas.size"); await at('idea-' + i, 600); await g.click('[data-act=delIdea]'); await W(200); await g.click('[data-act=delIdea]'); await W(500); ok('project deleted', await ev("S.ideas.size") == nI - 1)
    await g.click('#menu [data-act=logout]'); await W(900); ok('logged out', await ev("document.getElementById('app').hidden")); await at('dash', 500); ok('locked when logged out', await ev("document.getElementById('app').hidden")); errs = [e for e in errs if 'serviceWorker' not in e]; ok('no script errors', not errs, errs[:5])
  print(f'{n[0] - len(bad)} of {n[0]} passed', bad)
asyncio.run(main())
