"""Anteprima delle formazioni con il caricamento della partita: preview/lineup.html, da aprire con un doppio clic.

La schermata è quella del gioco (src/ui/LineupShow.js e lineupshow.css); il caricamento è simulato. Squadre, foto e stemmi sono quelli del gioco.
Uso (dalla cartella del progetto):  python tools/build_lineup_preview.py .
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
SHOW = [('torre_pellice', 'zlin'), ('cittadella', 'milano'), ('imola', 'prague_rats'), ('rubi', 'vicenza')]      # partite di prova
USED = {i for p in SHOW for i in p}
def pic(f):
    im = Image.open(R('assets/rosters_backgrounds/strip', f)).convert('RGB'); o = io.BytesIO(); im.save(o, 'JPEG', quality=82); return 'data:image/jpeg;base64,' + b64(o.getvalue())
def logo(f):
    if f.endswith('.svg'): return 'data:image/svg+xml;base64,' + b64(open(R('assets/logos', f), 'rb').read())
    im = Image.open(R('assets/logos', f)).convert('RGBA'); im.thumbnail((320, 320)); o = io.BytesIO(); im.save(o, 'WEBP', quality=88); return 'data:image/webp;base64,' + b64(o.getvalue())
logos = {t['id']: logo(t['logo']) for t in T['teams'] if t['id'] in USED}
photos = {t['rosterScreen']['photo']: pic(t['rosterScreen']['photo']) for t in T['teams'] if t['id'] in USED}

js = ['window.HIL_TEAMS_DATA=' + J(T) + ';window._t=(s,...a)=>String(s).replace(/\\{(\\d)\\}/g,(m,i)=>a[i]);window.LOGOS=' + J(logos) + ';window.ARENA_CATALOG=' + J({k: {'name': v['name']} for k, v in A.items()}) + ';window.SHOW=' + J(SHOW) + ';window.PHOTOS=' + J(photos) + ';window.HIL_LINEUP_PHOTO=f=>PHOTOS[f];',
      text('src/data/player-stats.js'), text('src/data/teams-loader.js'), text('src/ui/Flags.js'), text('src/ui/uikit.js'), text('src/ui/PlayerStage.js'),
      '''var CLUB_ROSTERS = TEAM_DATA.rosters, CLUB_RATINGS = TEAM_DATA.ratings, ROSTER_THEMES = TEAM_DATA.rosterThemes, HOME_CLUB_ARENAS = TEAM_DATA.homeArenas;
var matchConfig = { homeClub: 'cittadella', guestClub: 'milano', homeLeagueFilter: 'SERIE A', guestLeagueFilter: 'SERIE A', userTeam: 'home' };
function getUserTeam() { return matchConfig.userTeam; }
function getClubLogoSVG(id, cls) { return `<img src="${LOGOS[id]}" class="${cls}" alt="" draggable="false">`; }''', text('src/ui/LineupShow.js')]
css = [text(f) for f in ('src/ui/uikit.css', 'src/competition/competition.css', 'src/ui/matchintro.css', 'src/ui/menutheme.css', 'src/ui/matchscreen.css', 'src/ui/arenapick.css', 'src/ui/lineupshow.css')]
html = text('tools/lineup_preview.template.html').replace('/*STYLES*/', '\n'.join('<style>' + s + '</style>' for s in css)).replace('/*SCRIPTS*/', '\n'.join('<script>' + s.replace('</script', '<\\/script') + '</script>' for s in js))
out = R('preview', 'lineup.html'); open(out, 'w', encoding='utf-8', newline='\n').write(html)
print(out, round(os.path.getsize(out) / 1e6, 1), 'MB')
