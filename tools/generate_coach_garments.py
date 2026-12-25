"""Giacche modellate dell'allenatore in panchina (da Sketchfab).

Sorgenti (zip glTF nella cartella models/ del progetto), entrambe CC BY 4.0
(http://creativecommons.org/licenses/by/4.0/: uso libero, anche commerciale, citando l'autore, come fanno
i crediti del gioco):
  models/suit_jacket.zip
      "Suit Jacket" di ExposedLeaf (https://sketchfab.com/ExposedLeaf)
      https://sketchfab.com/3d-models/suit-jacket-8aa66be29de94480bb28e42330dd6d80
  models/adidas_jacket.zip
      "Adidas Jacket" di Won Woo Lee (https://sketchfab.com/lorf151)
      https://sketchfab.com/3d-models/adidas-jacket-237d3ea13cba4b059e513557aae3cf74

Lavorazione:
  - forma: vertici saldati per posizione e UV (le cuciture della texture restano), posizioni e UV quantizzate
    a 16 bit; il capo resta nella sua posa ad A, davanti verso +Z: adattamento al busto, maniche e pelle sulle
    braccia li calcola src/game/CoachGarments.js;
  - texture: solo la luminanza (il colore lo mette il gioco: completo nel colore scelto, tuta nei colori della
    squadra), ridotta a 1024; dalla giacca della tuta è tolto il marchio sul petto (al suo posto il gioco
    disegna lo stemma della squadra). Le mappe normali restano com'erano, ridotte.

Uscita: src/game/CoachGarmentModels.js (window.HIL_COACH_GARMENT_DATA) e assets/textures/coach/*.jpg.
Uso (dalla cartella del progetto): python tools/generate_coach_garments.py .
Richiede numpy e Pillow.
"""
import sys, os, io, json, zipfile
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from generate_helmets import load_gltf_zip, weld_uv, b64  # noqa: E402

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
OUT_JS = os.path.join(ROOT, 'src', 'game', 'CoachGarmentModels.js')
OUT_TEX = os.path.join(ROOT, 'assets', 'textures', 'coach')
TEX = 1024
SRC = {
    'suit': ('suit_jacket.zip', 'Jacket_Material_baseColor', 'Jacket_Material_normal'),
    'track': ('adidas_jacket.zip', 'Jacket_lvl2_Jacket_baseColor', 'Jacket_lvl2_Jacket_normal'),
}
# marchio sul petto della giacca della tuta (UV, origine in alto a sinistra): coperto col tessuto attorno
TRACK_LOGO = (0.655, 0.32, 0.745, 0.42)


def zip_image(zpath, stem):
    with zipfile.ZipFile(zpath) as z:
        name = next(n for n in z.namelist() if os.path.basename(n).rsplit('.', 1)[0] == stem)
        return Image.open(io.BytesIO(z.read(name))).convert('RGB')


def garment(key):
    zname, base, normal = SRC[key]
    zpath = os.path.join(ROOT, 'models', zname)
    raw = load_gltf_zip(zpath, with_uv=True)
    P, U, F = weld_uv([c for v in raw.values() for c in v], 1e-5)
    lo, hi = P.min(0), P.max(0)
    assert len(P) < 65536
    q = np.round((P - lo) / (hi - lo) * 65535 - 32768).clip(-32768, 32767).astype(np.int16)
    uv = np.round(np.clip(U, 0, 1) * 65535).astype(np.uint16)
    print(f'{key}: {len(F)} triangoli, {len(P)} vertici')
    # texture: luminanza (marchio coperto) e mappa normale
    img = zip_image(zpath, base)
    L = np.asarray(img.convert('L')).astype(np.float32)
    if key == 'track':
        h, w = L.shape
        u0, v0, u1, v1 = TRACK_LOGO
        x0, y0, x1, y1 = int(u0 * w), int(v0 * h), int(u1 * w), int(v1 * h)
        ring = np.concatenate([L[y0 - 8:y0, x0:x1].ravel(), L[y1:y1 + 8, x0:x1].ravel()])
        L[y0:y1, x0:x1] = np.median(ring)
    os.makedirs(OUT_TEX, exist_ok=True)
    Image.fromarray(L.clip(0, 255).astype(np.uint8)).resize((TEX, TEX), Image.LANCZOS).save(
        os.path.join(OUT_TEX, f'{key}_base.jpg'), quality=88)
    zip_image(zpath, normal).resize((TEX, TEX), Image.LANCZOS).save(os.path.join(OUT_TEX, f'{key}_normal.jpg'), quality=90)
    return {'range': [list(map(float, lo)), list(map(float, hi))], 'pos': b64(q), 'uv': b64(uv),
            'index': b64(F.astype(np.uint16)), 'count': int(F.size)}


def main():
    data = {k: garment(k) for k in SRC}
    data['credits'] = [
        {'title': 'Suit Jacket', 'author': 'ExposedLeaf',
         'url': 'https://sketchfab.com/3d-models/suit-jacket-8aa66be29de94480bb28e42330dd6d80', 'license': 'CC BY 4.0'},
        {'title': 'Adidas Jacket', 'author': 'Won Woo Lee',
         'url': 'https://sketchfab.com/3d-models/adidas-jacket-237d3ea13cba4b059e513557aae3cf74', 'license': 'CC BY 4.0'}]
    js = ('// GENERATO da tools/generate_coach_garments.py: non modificare a mano.\n'
          '// Modelli da Sketchfab, CC BY 4.0: "Suit Jacket" di ExposedLeaf e "Adidas Jacket" di Won Woo Lee\n'
          '// (forma e luminanza della texture; marchio originale tolto). Texture in assets/textures/coach/.\n'
          'window.HIL_COACH_GARMENT_DATA = ' + json.dumps(data, separators=(',', ':')) + ';\n')
    io.open(OUT_JS, 'w', encoding='utf-8').write(js)
    print(f'scritto {OUT_JS} ({len(js) // 1024} KB)')


if __name__ == '__main__':
    main()
