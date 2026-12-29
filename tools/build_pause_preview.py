"""Anteprima del menu di pausa e della schermata delle opzioni: preview/pause.html, da aprire con un doppio clic.

Le schermate sono quelle del gioco (src/ui/PauseMenu.js, OptionsScreen.js, pausemenu.css). Punteggio e impostazioni sono di prova, squadre, giocatori e schemi sono quelli veri.
Uso (dalla cartella del progetto):  python tools/build_pause_preview.py .
"""
import base64, io, json, os, re, sys
from PIL import Image

root = sys.argv[1]
R = lambda *a: os.path.join(root, *a)
text = lambda f: open(R(f), encoding='utf-8').read()
b64 = lambda b: base64.b64encode(b).decode()
J = lambda x: json.dumps(x, separators=(',', ':'), ensure_ascii=False).replace('</', '<\\/')

T = json.loads(text('src/data/teams.json')); USED = {'cittadella', 'milano'}
def logo(f):
    if f.endswith('.svg'): return 'data:image/svg+xml;base64,' + b64(open(R('assets/logos', f), 'rb').read())
    im = Image.open(R('assets/logos', f)).convert('RGBA'); im.thumbnail((320, 320)); o = io.BytesIO(); im.save(o, 'WEBP', quality=88); return 'data:image/webp;base64,' + b64(o.getvalue())
logos = {t['id']: logo(t['logo']) for t in T['teams'] if t['id'] in USED}
# disegni delle telecamere: la stessa funzione del gioco
index = text('index.html'); m = re.search(r'\n        function cameraDiagramSVG\(id\) \{.*?\n        \}\n', index, re.S)
assert m, 'cameraDiagramSVG non trovata in index.html'

js = ['window.HIL_TEAMS_DATA=' + J(T) + ';window._t=(s,...a)=>String(s).replace(/\\{(\\d)\\}/g,(m,i)=>a[i]);window.LOGOS=' + J(logos) + ';',
      text('src/data/player-stats.js'), text('src/data/teams-loader.js'), text('src/ui/Flags.js'), text('src/ui/uikit.js'), text('src/ui/PlayerStage.js'),
      'var CLUB_ROSTERS = TEAM_DATA.rosters;\nfunction getClubLogoSVG(id, cls) { return `<img src="${LOGOS[id]}" class="${cls}" alt="" draggable="false">`; }\n' + m.group(0),
      text('src/game/Tactics.js'), text('src/ui/PauseMenu.js'), text('src/ui/OptionsScreen.js')]
css = [text(f) for f in ('src/ui/uikit.css', 'src/competition/competition.css', 'src/ui/matchintro.css', 'src/ui/tactics.css', 'src/ui/menutheme.css', 'src/ui/matchscreen.css', 'src/ui/pausemenu.css')]
html = text('tools/pause_preview.template.html').replace('/*STYLES*/', '\n'.join('<style>' + s + '</style>' for s in css)).replace('/*SCRIPTS*/', '\n'.join('<script>' + s.replace('</script', '<\\/script') + '</script>' for s in js))
out = R('preview', 'pause.html'); open(out, 'w', encoding='utf-8', newline='\n').write(html)
print(out, round(os.path.getsize(out) / 1e6, 1), 'MB')
