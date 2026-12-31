# Builds the draft copy of the site for the artifact: the same files, with a stand-in for the server.
import base64, json, re, shutil, os, glob, sys
# Usage: python3 tools/draft.py [folder]. TINKREEL_DATA can point to another set of projects.
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); P = R + '/public'; O = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else R + '/.draft'; assert O != R and not R.startswith(O + '/'); shutil.rmtree(O, ignore_errors=True)
for d in ('js', 'fonts', 'pics', 'vendor'): os.makedirs(f'{O}/{d}')
def put(p, s): open(f'{O}/{p}', 'w').write(s)
for f in glob.glob(P + '/js/*.js'):
    s = open(f).read().replace("'/vendor/", "'vendor/").replace('src="/robot.webp"', 'src="robot.webp"').replace("'/scroll'", "'story'"); s = re.sub(r"\n  if \('serviceWorker' in navigator\).*", '', s); put('js/' + os.path.basename(f), s)
shutil.copy(P + '/viewer.css', O); s = open(P + '/style.css').read().replace('url(/fonts/', 'url(fonts/'); put('style.css', s); shutil.copy(R + '/draft/draft.js', O)
h = open(P + '/index.html').read(); h = re.sub(r'<link rel="(manifest|apple-touch-icon|icon)"[^>]*>\n', '', h); h = re.sub(r'<meta name="(robots|apple-mobile-web-app-title|description)"[^>]*>\n', '', h)
h = h.replace('<title>Tinkreel</title>', '<title>Tinkreel draft</title>\n<meta name="claude:search" content="A draft copy of Tinkreel, a website that turns a saved hardware reel into a build plan with parts, wiring, code, steps, 3D print files and a circuit board. Front page, sign-up, login, and an app with home, projects, a community for finding teammates, profiles, roadmap, shopping, built, kit and settings pages. Soft colours, a small white robot, light and dark. Changes made here stay in this browser.">')
h = h.replace('<script src="/js/draw.js"', ''.join(f'<script src="/js/{n}.js" defer></script>' for n in ('check', 'viewer', 'share3d', 'tinker', 'made', 'proof')) + '<script src="/js/draw.js"', 1)
h = h.replace('href="/', 'href="').replace('src="/js', 'src="js').replace('<script src="js/theme.js"></script>', '<script src="js/crew-rules.js"></script><script src="draft.js"></script><script src="js/theme.js"></script>')
put('index.html', h)
for f in glob.glob(P + '/fonts/*.woff2'): shutil.copy(f, O + '/fonts')
[shutil.copy(f, O + '/vendor') for f in glob.glob(P + '/vendor/*')]; [shutil.copy(f'{P}/{n}.webp', O) for n in ('robot', 'joint')]
def story(t, d):
    F = sorted(glob.glob(d + '/*[02468].webp')); assert len(F) == 61; shutil.copy(F[0], f'{O}/story-{t}.webp'); put(f'story-{t}.json', '[\n' + ',\n'.join(json.dumps(base64.b64encode(open(f, 'rb').read()).decode()) for f in F) + '\n]')
story('sea', P + '/scroll')
for f in glob.glob(R + '/draft/pics/*'): shutil.copy(f, O + '/pics')
d = json.load(open(os.environ.get('TINKREEL_DATA') or R + '/test/sample.json')); docs = {}
for k, v in d['docs'].items():
    v = {a: b for a, b in v.items() if a not in ('src', 'cover', 'work', 'fresh', 'by')}
    if k in ('ideas/imy1un0slaecfm', 'ideas/imy1urlnxr35mi', 'ideas/imy1uumkgeu0et', 'ideas/imy1vbrya7hadc', 'projects/nitelite', 'projects/rust-in-peace') and os.listdir(O + '/pics'): v['thumb'] = 1
    docs[k] = v
shutil.copy(R + '/test/past.txt', O + '/past.txt'); shutil.copy(R + '/test/answer.txt', O + '/sample.txt') # a made-up answer from another AI, so the round trip can be tried inside the draft
def plain(f, n, top=''): # the rules the server uses, the very same file, as a plain script
    r = open(R + '/netlify/lib/' + f).read(); names = [x.strip() for m in re.findall(r'^export (?:(?:const|function|async function) (\w+)|const \{([^}]*)\})', r, re.M) for x in (m[0] or m[1]).split(',')]
    return f'window.{n} = (() => {{\n{top}' + re.sub(r'^export ', '', re.sub(r'^import .*\n', '', r, flags=re.M), flags=re.M) + '\nreturn { ' + ', '.join(names) + ' }; })();\n'
put('js/crew-rules.js', open(P + '/js/levels.js').read() + plain('crew.mjs', 'CrewRules') + plain('profile.mjs', 'ProfRules', 'const { clean, open, pid } = CrewRules;\n')); shutil.copy(R + '/draft/people.json', O)
put('data.json', json.dumps([{'docs': docs, 'packOf': 'imy1urlnxr35mi', 'pack': d['pack'], 'example': json.load(open(R + '/draft/example.json'))}], ensure_ascii=False))
n = [p for p in glob.glob(O + '/**', recursive=True) if os.path.isfile(p)]; print(len(n), 'files', sum(map(os.path.getsize, n)) // 1024, 'KB')
