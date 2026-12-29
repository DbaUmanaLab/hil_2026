"""Anteprima della scelta della modalità di gioco: preview/main_menu.html, da aprire con un doppio clic.

La schermata è quella del gioco (src/ui/MainMenu.js e mainmenu.css). Foto, logo e numeri sono quelli del gioco.
Uso (dalla cartella del progetto):  python tools/build_main_menu_preview.py .
"""
import base64, io, json, os, sys
from PIL import Image

root = sys.argv[1]
R = lambda *a: os.path.join(root, *a)
text = lambda f: open(R(f), encoding='utf-8').read()
J = lambda x: json.dumps(x, separators=(',', ':'), ensure_ascii=False).replace('</', '<\\/')
def uri(f):
    im = Image.open(R(f)); o = io.BytesIO()
    if 'logos' in f: im.save(o, 'PNG'); return 'data:image/png;base64,' + base64.b64encode(o.getvalue()).decode()
    im.convert('RGB').save(o, 'JPEG', quality=88); return 'data:image/jpeg;base64,' + base64.b64encode(o.getvalue()).decode()
IMG = {f: uri(f) for f in ('assets/tiles/tile_1.jpg', 'assets/tiles/tile_4.png', 'assets/tiles/tile_6.jpg', 'assets/backgrounds/roster_screen_2.jpg', 'assets/logos/game extended.png')}
T = json.loads(text('src/data/teams.json')); A = json.loads(text('src/data/arenas.json')); A = A.get('arenas', A)
js = ['window.TEAM_DATA=' + J({'ids': [t['id'] for t in T['teams']], 'leagues': T['leagues']}) + ';window.ARENA_CATALOG=' + J({k: 1 for k in A}) + ';window.IMG=' + J(IMG) + ';window.HIL_MENU_PHOTO=f=>IMG[f];',
      text('src/ui/uikit.js'), text('src/ui/PlayerStage.js'), text('src/ui/MainMenu.js')]
css = [text(f) for f in ('src/ui/uikit.css', 'src/competition/competition.css', 'src/ui/matchintro.css', 'src/ui/menutheme.css', 'src/ui/matchscreen.css', 'src/ui/arenapick.css', 'src/ui/mainmenu.css')]
html = text('tools/main_menu_preview.template.html').replace('/*STYLES*/', '\n'.join('<style>' + s + '</style>' for s in css)).replace('/*SCRIPTS*/', '\n'.join('<script>' + s.replace('</script', '<\\/script') + '</script>' for s in js))
out = R('preview', 'main_menu.html'); open(out, 'w', encoding='utf-8', newline='\n').write(html)
print(out, round(os.path.getsize(out) / 1e6, 1), 'MB')
