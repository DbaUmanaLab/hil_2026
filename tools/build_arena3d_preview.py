"""Anteprime delle texture reali: preview/arena3d.html (elementi comuni a tutti i palazzetti) e preview/stands3d.html (spalti di
Cittadella, CUS Verona e Vicenza), preview/steps3d.html (gradoni dei 13 palazzetti coi seggiolini), preview/walls3d.html (tribune e muri degli altri), da aprire con un doppio clic.

Misure, materiali "di oggi" e balaustre vengono dal gioco (index.html, src/graphics/RinkBoards.js, ArenaMaterials.js), le texture
da src/graphics/CommonSurfaces.js e assets/textures/common. Uso (dalla cartella del progetto):  python tools/build_arena3d_preview.py .
"""
import base64, io, json, os, re, sys
from PIL import Image

root = sys.argv[1]
R = lambda *a: os.path.join(root, *a)
text = lambda f: open(R(f), encoding='utf-8').read()
def uri(f, size=None):
    if size:
        b = io.BytesIO(); Image.open(R(f)).convert('RGB').resize(size, Image.LANCZOS).save(b, 'JPEG', quality=84); raw, png = b.getvalue(), False
    else: raw, png = open(R(f), 'rb').read(), f.endswith('.png')
    return 'data:image/%s;base64,' % ('png' if png else 'jpeg') + base64.b64encode(raw).decode()

game = text('index.html')
def function(name):
    i = game.index('        function ' + name + '('); return game[i:game.index('\n        }\n', i) + 10]
colours = dict(re.findall(r"arenaId === '(\w+)' \? (0x[0-9a-f]{6})", next(l for l in game.split('\n') if "benchWallColor = arenaId === 'dome' ?" in l)))
colours.update(cittadella='0x3b0d0c', vicenza='0x18181b', milano='0x0f2557')
names = json.loads(text('src/data/arenas.json')); names = names.get('arenas', names)
names = names if isinstance(names, dict) else {a['id']: a for a in names}

common = 'assets/textures/common/'
stands = [dict(id='cittadella', step=0x334155, plank=0x92400e, tint=0xb8703c), dict(id='cus_verona', step=0x334155, plank=0x92400e, tint=0xb8703c), dict(id='vicenza', step=0xa19e96, plank=0xd29a52, tint=0xffe2b8)]
pages = {'arena3d': [dict(id=a, back=int(colours[a], 16)) for a in ('cittadella', 'vicenza', 'milano', 'roana', 'padova', 'dubnica')], 'stands3d': stands, 'steps3d': json.loads(text('tools/steps3d_preview.json')), 'walls3d': json.loads(text('tools/walls3d_preview.json'))}
for page, arenas in pages.items():
    img = {common + f: uri(common + f) for f in sorted(os.listdir(R(common))) if f.endswith(('.jpg', '.png'))}
    for a in arenas:
        a['name'] = names[a['id']].get('name', a['id']); d = f"assets/textures/{a['id']}/"
        img[d + 'rink_color.jpg'] = uri(d + 'rink_color.jpg', (1024, 2048) if page not in ('steps3d', 'walls3d') else (512, 1024))
        for b in ('boards_a.jpg', 'boards_b.jpg', 'boards_center.jpg'):
            if page not in ('steps3d', 'walls3d') and os.path.exists(R(d + b)): img[d + b] = uri(d + b)
    js = [text('src/vendor/three.min.js'),
          'window.PREVIEW=' + json.dumps(arenas, ensure_ascii=False).replace('</', '<\\/') + ';window.PREVIEW_IMG=' + json.dumps(img) + '''
;window.HIL_LINEAR = true; window.getActiveQualityPreset = () => ({ id: 'high', anisotropy: 8, usePhysicalMat: true, shadows: true });
(function () {
    const load = THREE.TextureLoader.prototype.load;
    THREE.TextureLoader.prototype.load = function (u, ...a) { return load.call(this, window.PREVIEW_IMG[u] || u, ...a); };
})();''',
          function('createNormalMapFromHeightCanvas') + '\n' + function('getPhotorealisticPBRMaps')]
    js += [text('src/graphics/' + f) for f in ('ArenaMaterials.js', 'CommonSurfaces.js', 'RinkBoards.js') + (('Seats3DModel.js', 'Seats3D.js') if page != 'arena3d' else ())]
    html = text(f'tools/{page}_preview.template.html').replace('/*SCRIPTS*/', '\n'.join('<script>' + s.replace('</script', '<\\/script') + '</script>' for s in js))
    out = R(f'preview/{page}.html'); open(out, 'w', encoding='utf-8', newline='\n').write(html)
    print(out, round(os.path.getsize(out) / 1e6, 1), 'MB')
