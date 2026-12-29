"""Anteprima del nuovo Hockey Manager: preview/manager.html, da aprire con un doppio clic.

Interfaccia, motore, squadre, sponsor, foto e palazzetti sono quelli del gioco. Si può fare una carriera intera, con le partite simulate e
salvataggi separati da quelli del gioco.
Uso (dalla cartella del progetto):  python tools/build_manager_preview.py .
"""
import base64, io, json, os, re, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

root = sys.argv[1]
R = lambda *a: os.path.join(root, *a)
text = lambda f: open(R(f), encoding='utf-8').read()
b64 = lambda b: base64.b64encode(b).decode()
J = lambda x: json.dumps(x, separators=(',', ':'), ensure_ascii=False).replace('</', '<\\/')

T = json.loads(text('src/data/teams.json'))
A = json.loads(text('src/data/arenas.json')); A = A.get('arenas', A)
def pic(f, size, q=78):
    im = Image.open(R(f)).convert('RGB'); im.thumbnail(size); o = io.BytesIO(); im.save(o, 'JPEG', quality=q); return 'data:image/jpeg;base64,' + b64(o.getvalue())
def logo(f, n=320):
    if f.endswith('.svg'): return 'data:image/svg+xml;base64,' + b64(open(R('assets/logos', f), 'rb').read())
    im = Image.open(R('assets/logos', f)).convert('RGBA'); im.thumbnail((n, n)); o = io.BytesIO(); im.save(o, 'WEBP', quality=88); return 'data:image/webp;base64,' + b64(o.getvalue())
P = ThreadPoolExecutor(6)
def many(d): return dict(zip(d, P.map(lambda f: f(), d.values())))
LEAGUES = {'SERIE A', 'SERIE B'}
logos = many({t['id']: (lambda f=t['logo']: logo(f)) for t in T['teams']})
arenas = many({k: (lambda k=k: pic(f'assets/arenas/screen/{k}.jpg', (640, 420), 70)) for k in A})
photos = many({f: (lambda f=f: pic('assets/rosters_backgrounds/strip/' + f, (1150, 900), 72)) for f in {t['rosterScreen']['photo'] for t in T['teams'] if t['league'] in LEAGUES}})
assets = {'assets/logos/' + f: (lambda f=f: logo(f, 420)) for f in ('serie_a.png', 'serie_b.png', 'coppa_italia.png', 'wse_logo.png')}
sponsors = text('src/data/sponsors.js'); assets.update({f: (lambda f=f: logo('../../' + f, 300)) for f in set(re.findall(r'"logo": *"([^"]+)', sponsors))})
assets = many(assets)

def prova(s):                                                     # comandi della pagina di prova, non nel file del gioco
    a = '    window.Manager = {\n'; assert s.count(a) == 1
    return s.replace(a, a + "        _prova: { make(t) { MC().restoreWorld(); career = MC().newCareer(t, 2026); career.name = autoName(t); tab = 'office'; ui.sel = {}; return career; }, career: () => career, hub: () => hub(), end: seasonEnd, over, saves, save: () => save(true), saved: () => readSaves().length, tab: (t, v) => setTab(t, v), report, offer, ui },\n")
js = ['window.HIL_TEAMS_DATA=' + J(T) + ';window._t=(s,...a)=>String(s).replace(/\\{(\\d)\\}/g,(m,i)=>a[i]);window.I18N={lang:"it",locale:"it-IT",ord:n=>n+"°",has:()=>false};window.LOGOS=' + J(logos) + ';window.ARENA_CATALOG=' + J(A) + ';window.ARENE=' + J(arenas) + ';window.FOTO=' + J(photos) + ';window.ASSET=' + J(assets)
      + ';window.HIL_ARENA_PHOTO=i=>ARENE[i];window.HIL_LINEUP_PHOTO=f=>FOTO[f];window.HIL_COMP_ASSET=f=>ASSET[f];',
      text('src/data/player-stats.js'), text('src/data/teams-loader.js'), text('src/ui/Flags.js'), text('src/ui/uikit.js'), text('src/ui/PlayerStage.js'),
      '''var CLUB_ROSTERS = TEAM_DATA.rosters, CLUB_RATINGS = TEAM_DATA.ratings, ROSTER_THEMES = TEAM_DATA.rosterThemes, HOME_CLUB_ARENAS = TEAM_DATA.homeArenas, CLUB_IDS = TEAM_DATA.ids, matchConfig = {};
function logoSrcOf(id) { return LOGOS[id]; }
function getClubLogoSVG(id, cls) { return `<img src="${LOGOS[id]}" class="${cls}" alt="" draggable="false">`; }''',
      sponsors + ';window.SPONSORS.forEach(s=>{s.logo=ASSET[s.logo]||s.logo});', *(text(f) for f in ('src/competition/competition.js', 'src/competition/wse.js', 'src/competition/cup.js', 'src/ui/CompScreens.js', 'src/manager/manager-core.js')), prova(text('src/manager/manager.js'))]
css = [text(f) for f in ('src/ui/uikit.css', 'src/competition/competition.css', 'src/ui/matchintro.css', 'src/ui/menutheme.css', 'src/ui/matchscreen.css', 'src/ui/arenapick.css', 'src/ui/kitpick.css', 'src/ui/teampick.css', 'src/ui/compscreens.css')]
css.append(text('src/manager/manager.css'))
html = text('tools/manager_preview.template.html').replace('/*STYLES*/', '\n'.join('<style>' + s + '</style>' for s in css)).replace('/*SCRIPTS*/', '\n'.join('<script>' + s.replace('</script', '<\\/script') + '</script>' for s in js))
out = R('preview', 'manager.html'); open(out, 'w', encoding='utf-8', newline='\n').write(html)
print(out, round(os.path.getsize(out) / 1e6, 1), 'MB')
