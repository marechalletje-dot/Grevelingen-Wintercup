# Bouwt de Wintercup-app uit src/ en assets/:
#   dist/github/   -> GitHub Pages (kleine index.html + gehashte app/data/luchtfoto, jsPDF los)
#   dist/artifact.html -> één zelfstandig bestand voor de Claude-artifact
# Gebruik: python3 build.py   (draait eerst de unit tests; stopt als die falen)
import json, hashlib, math, os, re, shutil, subprocess, sys
R = os.path.dirname(os.path.abspath(__file__)) + '/'
def run(cmd): r = subprocess.run(cmd, shell=True, cwd=R); r.returncode and sys.exit('mislukt: ' + cmd)
if '--skip-tests' not in sys.argv: run('node --test tests/*.test.js')
ESB = os.path.join(subprocess.check_output('npm root -g', shell=True, text=True).strip(), 'esbuild/bin/esbuild')
run(f'{ESB} src/app.js --bundle --format=iife --target=es2019 --minify --legal-comments=none --log-level=warning --outfile=dist/app.bundle.js')
bundle = open(R + 'dist/app.bundle.js', encoding='utf-8').read()
page = open(R + 'src/page.html', encoding='utf-8').read()
WCV = open(R + 'VERSION', encoding='utf-8').read().strip() if os.path.exists(R + 'VERSION') else 'dev'
page = page.replace('__WC_VERSION__', WCV)
import datetime as _dt
_n = _dt.date.today(); _MND = ['jan','feb','mrt','apr','mei','jun','jul','aug','sep','okt','nov','dec']
page = page.replace('__WC_VERSION_NUM__', WCV.lstrip('vV')).replace('__WC_DATE__', f'{_n.day} {_MND[_n.month-1]} {_n.year}')
# Apple-stijl als laatste laag in de eerste <style>
page = page.replace('</style>', open(R + 'src/apple.css', encoding='utf-8').read() + '</style>', 1)
H = lambda b: hashlib.md5(b).hexdigest()[:8]
LAT0, LON0 = 51.74, 3.95; KX = math.cos(math.radians(LAT0)) * 60
img = dict(x=round((3.80 - LON0) * KX, 4), y=round(-(51.815 - LAT0) * KY, 4) if (KY := 60) else 0, width=round(0.38 * KX, 4), height=round(0.16 * KY, 4))
data_raw = json.dumps(json.load(open(R + 'assets/mapdata.json', encoding='utf-8')), separators=(',', ':'))
aerial = open(R + 'assets/aerial.jpg', 'rb').read()
te = page.index('</title>') + 8; title = page[:te]; rest = page[te:]; si = rest.index('</style>') + 8
head_css, html = rest[:si], rest[si:]
esc = lambda s: s.replace('</script', '<\\/script')

# ---------- artifact: alles in één bestand ----------
import base64
img_a = dict(img, href='data:image/jpeg;base64,' + base64.b64encode(aerial).decode())
art = title + head_css + html + '<script>window.__D=' + data_raw + ';window.__IMG=' + json.dumps(img_a) + ';window.__BOEKJE=null;</script>\n<script>' + esc(bundle) + '</script>\n'
open(R + 'dist/artifact.html', 'w', encoding='utf-8').write(art)

# ---------- GitHub Pages ----------
out = R + 'dist/github/'; os.makedirs(out, exist_ok=True)
shutil.rmtree(out); os.makedirs(out)
def put(name, ext, b): fn = f'{name}.{H(b)}.{ext}'; open(out + fn, 'wb').write(b); return fn
aer = put('aerial', 'jpg', aerial)
data = put('data', 'json', data_raw.encode())
# banenboekje (v54): pagina's als afbeelding + originele PDF, met hash in de naam (cache per versie)
BK = json.load(open(R + 'assets/boekje/index.json', encoding='utf-8')); os.makedirs(out + 'boekje')
# vaste bestandsnaam uit index.json ('file'/'pdfFile'): de bestanden veranderen dan niet per versie
# (bij overzetten naar de pc kunnen er metadata in de JPG's komen; dat mag geen nieuwe naam opleveren)
def putb(fn, fixed=None):
    b = open(R + 'assets/boekje/' + fn, 'rb').read(); stem, ext = fn.rsplit('.', 1); n = 'boekje/' + (fixed or f'{stem}.{H(b)}.{ext}')
    open(out + n, 'wb').write(b); return n
BK['pdf'] = putb('banenboekje-2026-2027.pdf', BK.pop('pdfFile', None))
for pg in BK['pages']: pg['src'] = putb('p%02d.jpg' % pg['n'], pg.pop('file', None))
BK_FILES = [BK['pdf']] + [pg['src'] for pg in BK['pages']]
app = put('app', 'js', ('window.__IMG=' + json.dumps(dict(img, href=aer)) + ';window.__BOEKJE=' + json.dumps(BK, ensure_ascii=False) + ';\n' + bundle).encode())
shutil.copy(R + 'assets/jspdf.umd.min.js', out + 'jspdf.umd.min.js')
for f in ['manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png']: shutil.copy(R + 'assets/' + f, out + f)
PWA = ('<link rel="manifest" href="manifest.webmanifest">\n<link rel="apple-touch-icon" href="apple-touch-icon.png?v=' + H(open(R + 'assets/apple-touch-icon.png', 'rb').read()) + '">\n'
 '<link rel="icon" type="image/png" sizes="192x192" href="icon-192.png">\n<meta name="apple-mobile-web-app-capable" content="yes">\n'
 '<meta name="mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-title" content="Wintercup">\n'
 '<meta name="apple-mobile-web-app-status-bar-style" content="default">\n<meta name="theme-color" content="#f2f2f7" media="(prefers-color-scheme: light)">\n<meta name="theme-color" content="#000000" media="(prefers-color-scheme: dark)">\n'
 f'<link rel="preload" href="{data}" as="fetch" crossorigin>\n<link rel="preload" href="{app}" as="script">\n')
FAIL = 'Laden mislukt. Controleer je verbinding en herlaad.'
BUILD = H((html + head_css + app + data + aer + open(R + 'assets/apple-touch-icon.png', 'rb').read().hex()[:64]).encode())
BOOT = ('<div id="bootMsg" style="position:fixed;inset:auto 0 0 0;padding:10px;text-align:center;font:600 14px sans-serif;background:#2f4060;color:#fff;z-index:99">Kaart laden…</div>\n'
 '<script>window.__STANDALONE__=true;window.__JSPDF__="jspdf.umd.min.js";\n'
 'if("serviceWorker" in navigator&&location.protocol==="https:"){addEventListener("load",function(){navigator.serviceWorker.register("sw.js").catch(function(){})})}\n'
 f'function bootFail(){{document.getElementById("bootMsg").textContent="{FAIL}"}}\n'
 '/* Scriptfout zichtbaar maken (handig op de iPhone, zonder ontwikkelaarstools). */\n'
 'addEventListener("error",function(e){if(!e||!e.message)return;var d=document.getElementById("errBar");if(!d){d=document.createElement("div");d.id="errBar";'
 'd.style.cssText="position:fixed;left:8px;right:8px;bottom:max(8px,env(safe-area-inset-bottom));z-index:2001;background:#8a1c22;color:#fff;border-radius:8px;padding:8px 34px 8px 10px;font:600 12.5px sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.3)";'
 'd.onclick=function(){d.remove()};document.body.appendChild(d)}d.textContent="Fout in de app (tik om te sluiten): "+e.message+" · "+String(e.filename||"").split("/").pop()+":"+(e.lineno||0)+":"+(e.colno||0)});\n'
 '/* Nieuwe versie? Controleer bij openen en bij terugkeren naar de app; toon dan een balk om bij te werken (nooit automatisch, i.v.m. lopende race). */\n'
 'var WC_BUILD=document.documentElement.getAttribute("data-build"),wcLast=0;\n'
 'function wcCheck(){if(location.protocol!=="https:")return;var n=Date.now();if(n-wcLast<60000)return;wcLast=n;'
 'fetch("index.html?u="+n,{cache:"no-store"}).then(function(r){return r.text()}).then(function(t){var m=t.match(/data-build="([0-9a-f]+)"/);if(m&&m[1]!==WC_BUILD)wcBar()}).catch(function(){});'
 'if(navigator.serviceWorker)navigator.serviceWorker.getRegistration().then(function(g){g&&g.update()}).catch(function(){})}\n'
 'function wcBar(){if(document.getElementById("updBar"))return;var d=document.createElement("div");d.id="updBar";'
 'd.style.cssText="position:fixed;left:8px;right:8px;top:max(8px,env(safe-area-inset-top));z-index:2000;background:#2f4060;color:#fff;border-radius:10px;padding:10px 12px;display:flex;gap:10px;align-items:center;font:600 15px sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.3)";'
 'd.innerHTML="<span style=\\"flex:1\\">Nieuwe versie beschikbaar</span><button id=\\"updGo\\" style=\\"border:0;border-radius:7px;padding:8px 14px;font:700 15px sans-serif;background:#fff;color:#2f4060\\">Bijwerken</button><button id=\\"updX\\" style=\\"border:0;background:none;color:#fff;font-size:20px\\">×</button>";'
 'document.body.appendChild(d);document.getElementById("updX").onclick=function(){d.remove()};'
 'document.getElementById("updGo").onclick=function(){d.textContent="Bijwerken…";var done=function(){location.replace(location.pathname+"?v="+Date.now())};'
 'if(!window.caches)return done();caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k!=="wintercup-tiles"&&k!=="wintercup-assets"}).map(function(k){return caches.delete(k)}))}).then(done,done)}}\n'
 'addEventListener("load",function(){setTimeout(wcCheck,2500)});document.addEventListener("visibilitychange",function(){if(document.visibilityState==="visible")wcCheck()});\n'

 f'fetch("{data}").then(function(r){{if(!r.ok)throw 0;return r.json()}}).then(function(j){{window.__D=j;var s=document.createElement("script");s.src="{app}";'
 's.onload=function(){var m=document.getElementById("bootMsg");m&&m.remove()};s.onerror=bootFail;document.body.appendChild(s)}).catch(bootFail);</script>\n')
doc = (f'<!doctype html>\n<html lang="nl" data-build="{BUILD}">'+'\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n'
 + PWA + title + head_css + '\n</head>\n<body>\n' + html + BOOT + '</body>\n</html>\n')
open(out + 'index.html', 'w', encoding='utf-8').write(doc)
ver = H((doc + app + data + aer).encode())
sw = open(R + 'src/sw_tpl.js', encoding='utf-8').read().replace('__VER__', ver).replace('__ASSETS__', json.dumps([app, data, aer, 'jspdf.umd.min.js'] + BK_FILES))
open(out + 'sw.js', 'w', encoding='utf-8').write(sw)
# ---------- Signal K-webapp voor de Raspberry Pi (v70) ----------
# Op GitHub Pages komen alleen een pakketbeschrijving, een bestandslijst en het installatiescript te staan (map signalk/);
# install.sh haalt de app-bestanden zelf van GitHub Pages, zodat er geen groot pakket in de repo hoeft.
# De Signal K-server serveert public/ op /wintercup-banenkaart/; de app herkent dat aan het pad (servedBySk).
SKN = 'wintercup-banenkaart'; PAGES = 'https://marechalletje-dot.github.io/Grevelingen-Wintercup'
files = sorted(os.path.relpath(os.path.join(d, f), out).replace(os.sep, '/') for d, _, fs in os.walk(out) for f in fs)
files = [f for f in files if f != 'index.html'] + ['index.html']   # index.html als laatste
os.makedirs(out + 'signalk')
_vn = re.match(r'v?(\d+)', WCV); skver = f'{_vn.group(1)}.0.0' if _vn else '0.0.0'
skpkg = {'name': SKN, 'version': skver, 'description': 'Banenkaart Grevelingen Wintercup 2026-2027 (banen, rakken, starttimer, live instrumenten) als Signal K-webapp',
         'keywords': ['signalk-webapp', 'signalk-category-chart-plotters'], 'homepage': PAGES + '/', 'license': 'UNLICENSED', 'private': True,
         'signalk': {'displayName': 'Wintercup banenkaart', 'appIcon': './icon-192.png'}}
open(out + 'signalk/package.json', 'w', encoding='utf-8').write(json.dumps(skpkg, indent=2, ensure_ascii=False) + '\n')
open(out + 'signalk/files.txt', 'w', encoding='utf-8', newline='\n').write('\n'.join(files) + '\n')
open(out + 'signalk/install.sh', 'w', encoding='utf-8', newline='\n').write(open(R + 'signalk/install.sh', encoding='utf-8').read().replace('__BASE__', PAGES))
print('artifact', os.path.getsize(R + 'dist/artifact.html'))
for f in sorted(os.listdir(out)): print(' ', f, os.path.getsize(out + f) if os.path.isfile(out + f) else '(map)')
