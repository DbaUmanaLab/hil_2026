"""Anteprima di maniche e pantaloni in un solo file HTML, apribile con un doppio clic: preview/uniforms.html

Usa il motore del gioco (src/game/Player3D.js) con le maniche di tools/generate_sleeve_textures.py e gli stili di
tools/generate_pants_textures.py. Uso (dalla cartella del progetto):  python tools/build_uniforms_preview.py . [--out FILE]
"""
import argparse, base64, io, json, os, re
from PIL import Image

p = argparse.ArgumentParser(); p.add_argument('root'); p.add_argument('--out'); o = p.parse_args()
R = lambda *a: os.path.join(o.root, *a)
text = lambda f: open(R(f), encoding='utf-8').read()
data = lambda f, name: json.loads(re.split(r'window\.' + name + r'\s*=\s*', text(f), maxsplit=1)[1].rstrip().rstrip(';'))
uri = lambda f: 'data:image/%s;base64,' % ('png' if f.endswith('png') else 'jpeg') + base64.b64encode(open(R(f), 'rb').read()).decode()

# le maglie con uno stile di pantaloni scelto (src/data/teams.json) per prime, poi tutte le altre per squadra
FIRST = ['cittadella_1', 'asiago_1', 'milano_1', 'vicenza_1', 'padova_1', 'roma_1', 'torre_pellice_1', 'ferrara', 'cus_verona_1', 'monleale_1']
sleeves = data('src/game/Sleeves3D.js', 'HIL_SLEEVES3D'); teams = json.loads(text('src/data/teams.json'))['teams']; rows, img, used = [], {}, set()
name = lambda j: os.path.splitext(os.path.basename(j))[0]
ALL = {}
for t in teams:
    for j, k in zip(t['jerseys'], t['kits'].values()): ALL.setdefault(name(j), (t, k)) if name(j) in sleeves else None
def small(path, size, fmt, **a):                          # immagine ridotta, dentro il file
    im = Image.open(R(path)); im = im.convert('RGB' if fmt == 'JPEG' else 'RGBA')
    if fmt != 'JPEG': im = im.crop(im.getchannel('A').getbbox())
    im.thumbnail(size, Image.LANCZOS); b = io.BytesIO(); im.save(b, fmt, **a); return 'data:image/%s;base64,' % fmt.lower() + base64.b64encode(b.getvalue()).decode()
for kit in FIRST + [k for k in ALL if k not in FIRST]:
    t, k = ALL[kit]; top = kit in FIRST; q = next(q for q in t['players'] if q['pos'] != 'G' and len(q['num']) == 2 and q.get('gender') != 'F' and (len(used) < 12 or q['face'] in used)) if top else \
        next((q for q in t['players'] if q['pos'] != 'G' and q['face'] in used), dict(next(q for q in t['players'] if q['pos'] != 'G'), face=sorted(used)[0]))
    used.add(q['face']); logo = 'assets/logos/' + t['logo']; photo = f'assets/jerseys/{kit}.png'
    if logo not in img: img[logo] = small(logo, (160, 160), 'PNG')
    img[photo] = small(photo, (340, 420), 'WEBP', quality=86)
    for part in ('body', 'sleeve', 'arm'): f = f'assets/player3d/kits/{kit}_{part}.jpg'; img[f] = uri(f) if top else small(f, (1024, 1024), 'JPEG', quality=84)
    c = [k.get('socks') or k['primary'], '#f2f2f2', k['primary']]; c = k.get('pantsColors') or [x if x != k['pants'] else '#9ca3af' for x in c]
    rows.append({'kit': kit, 'name': t['name'], 'label': k['label'], 'logo': logo, 'photo': photo, 'colors': {'pants': k['pants'], 'glove': k['glove'], 'helmet': k['helmet'], 'sock': k.get('socks') or k['primary']},
                 'player': {'num': q['num'], 'name': q['name'], 'face': q['face'], 'hair': q['hairColor']}, 'look': {'style': k.get('pantsStyle', 'tinta'), 'base': k['pants'], 'colors': (c + ['#f2f2f2'] * 3)[:3]}})
hd = data('src/game/HeadModels.js', 'HIL_HEAD_DATA'); slim = {'variants': [{k: v[k] for k in ('id', 'sex', 'age', 'eth', 'tex')} for v in hd['variants'] if v['id'] in used], 'masks': hd['masks']}
heads = data('src/game/Player3DHeads.js', 'HIL_PLAYER3D_HEADS'); heads['variants'] = [v for v in heads['variants'] if v['id'] in used]
styles = data('src/game/PantsStyles.js', 'HIL_PANTS_STYLES')
for f in ['assets/player3d/gear.jpg', 'assets/player3d/gear_mask.png', 'assets/player3d2/gear.jpg', 'assets/player3d2/gear_mask.png'] + hd['masks'] + [v['tex'] for v in slim['variants']] + [f'assets/player3d/pants/{s}.png' for s in styles]: img[f] = uri(f)
stick = {'stick': data('src/game/HelmetModels.js', 'HIL_HELMET_DATA')['stick']}
J = lambda x: json.dumps(x, separators=(',', ':'), ensure_ascii=False).replace('</', '<\\/')
js = [text('src/vendor/three.min.js'), 'window.HIL_HEAD_DATA=' + J(slim) + ';window.HIL_PLAYER3D_HEADS=' + J(heads) + ';window.HIL_HELMET_DATA=' + J(stick) + ';window.PREVIEW=' + J({'teams': rows}) + ';',
      'window.PREVIEW_IMG=' + J(img) + ''';
(function () {   // immagini dal file stesso; le foto sono sRGB, le maschere (png) dati
    const load = THREE.TextureLoader.prototype.load;
    THREE.TextureLoader.prototype.load = function (u, ...a) { const t = load.call(this, window.PREVIEW_IMG[u] || u, ...a); if (/\\.jpg$/.test(u)) t.colorSpace = THREE.SRGBColorSpace; return t; };
})();'''] + [text('src/game/' + f + '.js') for f in ('Player3DModel', 'Heads', 'Helmets', 'Kits3D', 'Sleeves3D', 'PantsStyles', 'Player3D', 'Player3D2Model', 'Player3D2')]
html = text('tools/uniforms_preview.template.html').replace('/*SCRIPTS*/', '\n'.join('<script>' + s.replace('</script', '<\\/script') + '</script>' for s in js))
out = o.out or R('preview', 'uniforms.html'); open(out, 'w', encoding='utf-8', newline='\n').write(html); print(out, round(os.path.getsize(out) / 1e6, 1), 'MB', len(rows), 'maglie')
