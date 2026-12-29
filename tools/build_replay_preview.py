"""Anteprima dei comandi del replay: preview/replay.html, da aprire con un doppio clic.

I comandi sono quelli del gioco (pagina index.html, stile src/ui/replay.css). La riproduzione è finta, stemma e marcatore sono veri.
Uso (dalla cartella del progetto):  python tools/build_replay_preview.py .
"""
import base64, io, json, os, re, sys
from PIL import Image

root = sys.argv[1]
R = lambda *a: os.path.join(root, *a)
text = lambda f: open(R(f), encoding='utf-8').read()
team = next(t for t in json.loads(text('src/data/teams.json'))['teams'] if t['id'] == 'cittadella')
f = R('assets/logos', team['logo'])
if f.endswith('.svg'): mime, data = 'image/svg+xml', open(f, 'rb').read()
else:
    im = Image.open(f).convert('RGBA'); im.thumbnail((320, 320)); o = io.BytesIO(); im.save(o, 'WEBP', quality=88); mime, data = 'image/webp', o.getvalue()
p = next(x for x in team['players'] if x['pos'] == 'C')
html = text('tools/replay_preview.template.html')
markup = re.search(r'\n    <div id="replay-ui".*?\n    </div>\n', text('index.html'), re.S)
assert markup, 'comandi del replay non trovati in index.html'
for k, v in {'/*STYLES*/': text('src/ui/replay.css'), '/*MARKUP*/': markup.group(0), '/*LOGO*/': json.dumps('data:%s;base64,%s' % (mime, base64.b64encode(data).decode())), '/*NUM*/': str(p['num']), '/*NOME*/': p['name']}.items():
    assert k in html, k; html = html.replace(k, v)
open(R('preview', 'replay.html'), 'w', encoding='utf-8', newline='\n').write(html); print('preview/replay.html', len(html) // 1024, 'KB')
