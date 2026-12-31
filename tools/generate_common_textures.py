"""Texture reali (foto e scansioni) per gli elementi comuni a tutti i palazzetti -> assets/textures/common/

Fonte: ambientCG (https://ambientcg.com), licenza CC0 1.0: uso libero, anche commerciale, senza obbligo di citazione.
Scarica gli originali 1K in tools/.cache/ambientcg e li riduce per il gioco: colore, normali e rugosità.
Uso (dalla cartella del progetto):  python tools/generate_common_textures.py .
"""
import io, os, sys, urllib.request, zipfile
import numpy as np
from PIL import Image

root = sys.argv[1]
cache, out = os.path.join(root, 'tools/.cache/ambientcg'), os.path.join(root, 'assets/textures/common')
os.makedirs(cache, exist_ok=True); os.makedirs(out, exist_ok=True)

def source(asset, part):
    f = os.path.join(cache, asset + '_1K-JPG.zip')
    if not os.path.exists(f):
        rq = urllib.request.Request(f'https://ambientcg.com/get?file={asset}_1K-JPG.zip', headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(rq, timeout=120) as r, open(f, 'wb') as w: w.write(r.read())
    with zipfile.ZipFile(f) as z: return Image.open(io.BytesIO(z.read(f'{asset}_1K-JPG_{part}.jpg')))

def save(im, name, q=84):
    f = os.path.join(out, name + '.jpg'); im.save(f, quality=q, optimize=True, progressive=True)
    print(name, im.size, os.path.getsize(f) // 1024, 'KB')

half = lambda im: im.resize((512, 512), Image.LANCZOS)
arr = lambda im: np.asarray(im.convert('RGB'), np.float32) / 255

def painted(im, level=0.86, keep=0.9):
    """Compensato da verniciare: solo chiaroscuri (graffi, venature), la tinta la mette il palazzetto."""
    g = arr(im).mean(2); g = level + (g - g.mean()) * keep
    return Image.fromarray((np.clip(g, 0, 1) * 255).astype(np.uint8))

for name, asset, color in (('rubber', 'Rubber001', None), ('bench_wood', 'WoodFloor040', None), ('painted_wood', 'Wood057', painted),
                           ('desk_wood', 'Wood060', None), ('metal', 'Metal009', None),
                           ('concrete', 'Concrete034', lambda im: painted(im, 0.8, 1.3)),
                           ('osb', 'Chipboard004', None), ('plaster', 'Plaster001', lambda im: painted(im, 0.9, 0.9))):
    c = source(asset, 'Color'); c = color(c) if color else c.convert('RGB')
    save(half(c) if name == 'metal' else c, name + '_color', 80)
    save(half(source(asset, 'NormalGL').convert('RGB')), name + '_normal', 86)
    save(half(source(asset, 'Roughness').convert('L')), name + '_rough', 82)

# graffi: dove la plastica è segnata riflette meno (rugosità, balaustre) e la lastra è meno trasparente (plexiglass)
s = np.asarray(source('Scratches003', 'Opacity').convert('L'), np.float32) / 255
s = np.clip(s * 1.6, 0, 1); grey = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
save(grey(0.42 + 0.5 * s), 'scratch_rough', 82)
save(grey(0.42 + 0.58 * s), 'scratch_glass', 82)
save(half(source('Scratches003', 'NormalGL').convert('RGB')), 'scratch_normal', 86)
