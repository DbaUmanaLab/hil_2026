"""Anteprima della nuova scelta del palazzetto: preview/arena_pick.html, da aprire con un doppio clic.

Usa il codice vero della schermata: src/ui/ArenaPick.js e arenapick.css. Dati, stemmi, colori e foto sono quelli del gioco.
Sullo sfondo la foto del palazzetto.
Uso (dalla cartella del progetto):  python tools/build_arena_pick_preview.py .
"""
import base64, io, json, os, sys
from PIL import Image

root = sys.argv[1]
R = lambda *a: os.path.join(root, *a)
text = lambda f: open(R(f), encoding='utf-8').read()
b64 = lambda b: base64.b64encode(b).decode()
J = lambda x: json.dumps(x, separators=(',', ':'), ensure_ascii=False).replace('</', '<\\/')

T = json.loads(text('src/data/teams.json'))
A = json.loads(text('src/data/arenas.json')); A = A.get('arenas', A)
def logo(f):
    if f.endswith('.svg'): return 'data:image/svg+xml;base64,' + b64(open(R('assets/logos', f), 'rb').read())
    im = Image.open(R('assets/logos', f)).convert('RGBA'); im.thumbnail((320, 320)); o = io.BytesIO(); im.save(o, 'WEBP', quality=88); return 'data:image/webp;base64,' + b64(o.getvalue())
logos = {t['id']: logo(t['logo']) for t in T['teams']}
photos = {i: 'data:image/jpeg;base64,' + b64(open(R('assets/arenas/screen', i + '.jpg'), 'rb').read()) for i in A}

js = ['window.HIL_TEAMS_DATA=' + J(T) + ';window._t=(s,...a)=>String(s).replace(/\\{(\\d)\\}/g,(m,i)=>a[i]);window.LOGOS=' + J(logos) + ';window.PHOTOS=' + J(photos) + ';window.ARENA_CATALOG=' + J(A) + ';',
      text('src/data/player-stats.js'), text('src/data/teams-loader.js'), text('src/ui/uikit.js'), text('src/ui/PlayerStage.js'),
      '''var CLUB_ROSTERS = TEAM_DATA.rosters, ROSTER_THEMES = TEAM_DATA.rosterThemes, HOME_CLUB_ARENAS = TEAM_DATA.homeArenas, SELECTABLE_ARENA_IDS = Object.keys(ARENA_CATALOG);
var matchConfig = { homeClub: 'cittadella', guestClub: 'milano', arena: 'cittadella', timeOfDay: 'night' };
function getClubLogoSVG(id, cls) { return `<img src="${LOGOS[id]}" class="${cls}" alt="" draggable="false">`; }
function getArenaHomeClubs(a) { return TEAM_DATA.ids.filter(id => (HOME_CLUB_ARENAS[id] || id) === a); }
window.HIL_ARENA_PHOTO = id => PHOTOS[id];''', text('src/ui/ArenaPick.js')]
css = [text(f) for f in ('src/ui/uikit.css', 'src/competition/competition.css', 'src/ui/matchintro.css', 'src/ui/menutheme.css', 'src/ui/matchscreen.css', 'src/ui/arenapick.css')]
html = text('tools/arena_pick_preview.template.html').replace('/*STYLES*/', '\n'.join('<style>' + s + '</style>' for s in css)).replace('/*SCRIPTS*/', '\n'.join('<script>' + s.replace('</script', '<\\/script') + '</script>' for s in js))
out = R('preview', 'arena_pick.html'); open(out, 'w', encoding='utf-8', newline='\n').write(html)
print(out, round(os.path.getsize(out) / 1e6, 1), 'MB')
