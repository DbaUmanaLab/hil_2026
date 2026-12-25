"""Maglia e guanti modellati dei giocatori di movimento (da Sketchfab).

Sorgenti (zip glTF nella cartella models/ del progetto), entrambi CC BY 4.0
(http://creativecommons.org/licenses/by/4.0/: uso libero, anche commerciale, citando l'autore, come fanno
i crediti del gioco):
  models/hockey_mammoth_jersey.zip
      "Hockey Mammoth Jersey" di hobbesinaboxinsta (https://sketchfab.com/hobbesinaboxinsta)
      https://sketchfab.com/3d-models/hockey-mammoth-jersey-67cc075be98c4d969f12bb58aa341065
  models/kari_kinnunens_ice_hockey_glove.zip
      "Kari Kinnunen's Ice Hockey Glove" di urheilumuseo (https://sketchfab.com/urheilumuseo)
      https://sketchfab.com/3d-models/kari-kinnunens-ice-hockey-glove-3cd9c8ec6d914268a8ebb87a135af44a

Lavorazione:
  - maglia: solo la forma (niente texture: la grafica è quella dei PNG delle divise, proiettata nel gioco);
    girata con il davanti verso -Z, vertici saldati e ridotti nei due livelli di dettaglio (da 388.000
    triangoli; è un solido chiuso con lo spessore del tessuto, parete esterna e interna).
    Solo le posizioni: normali, UV, taglio delle maniche e pelle sui perni li calcola src/game/PlayerKit.js;
  - guanto: guanto destro scansionato. La foto del cuoio d'epoca diventa, sui vertici e prima della riduzione,
    una maschera per i colori della squadra (r: cuoio chiaro ed etichetta -> principale, scuro -> secondario)
    e un dettaglio fine (g: pieghe e cuciture); poi vertici saldati per posizione e ridotti (niente UV né
    texture nel gioco). Assi del modello (dopo la rotazione del nodo): polsino verso -X, dita verso +X,
    dorso +Z, pollice +Y.

Uscita: src/game/PlayerModels.js (window.HIL_PLAYER_MODEL_DATA), posizioni nelle unità del modello.
Uso (dalla cartella del progetto): python tools/generate_player_models.py .
Richiede numpy e Pillow.
"""
import sys, os, io, json, zipfile, collections
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from generate_helmets import load_gltf_zip, weld, split_creases, pack, b64  # noqa: E402
from generate_heads import decimate  # noqa: E402

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
OUT_JS = os.path.join(ROOT, 'src', 'game', 'PlayerModels.js')
JERSEY_ZIP = os.path.join(ROOT, 'models', 'hockey_mammoth_jersey.zip')
GLOVE_ZIP = os.path.join(ROOT, 'models', 'kari_kinnunens_ice_hockey_glove.zip')
JERSEY_LOD = {'hi': 14000, 'lo': 5000}
GLOVE_LOD = {'hi': 4000, 'lo': 1400}


def jersey():
    raw = load_gltf_zip(JERSEY_ZIP)
    chunks = [(np.c_[-pw[:, 0], pw[:, 1], -pw[:, 2]], idx) for v in raw.values() for pw, idx in v]
    V, F = weld(chunks, 5e-5)
    print('maglia:', len(F), 'triangoli')
    # solido chiuso con spessore (parete esterna e interna): niente griglia, che fonderebbe le due pareti
    lo, hi = V.min(0), V.max(0)
    out = {'range': [list(map(float, lo)), list(map(float, hi))], 'lods': {}}
    tris = [(list(map(int, f)), list(map(int, f))) for f in F]
    res = decimate(tris, [V], set(), sorted(JERSEY_LOD.values(), reverse=True))
    for lod, t in JERSEY_LOD.items():
        Fr = np.array([a for a, _ in res[t]], dtype=np.int64)
        used = np.unique(Fr)
        remap = -np.ones(len(V), dtype=np.int64); remap[used] = np.arange(len(used))
        P, Fo = V[used], remap[Fr]
        assert len(P) < 65536
        q = np.round((P - lo) / (hi - lo) * 65535 - 32768).clip(-32768, 32767).astype(np.int16)
        out['lods'][lod] = {'pos': b64(q), 'index': b64(Fo.astype(np.uint16)), 'count': int(len(Fo))}
        print(f'  {lod}: {len(Fo)} triangoli, {len(P)} vertici')
    return out


def srgb_lin(c):
    c = np.asarray(c, dtype=np.float64) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def sample(img, uv):
    """Campionamento bilineare (uv glTF: v dall'alto) di un'immagine float HxWx3."""
    H, W = img.shape[:2]
    x = np.clip(uv[:, 0] % 1.0 * W - 0.5, 0, W - 1.001); y = np.clip(uv[:, 1] % 1.0 * H - 0.5, 0, H - 1.001)
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int); fx, fy = (x - x0)[:, None], (y - y0)[:, None]
    return (img[y0, x0] * (1 - fx) * (1 - fy) + img[y0, x0 + 1] * fx * (1 - fy)
            + img[y0 + 1, x0] * (1 - fx) * fy + img[y0 + 1, x0 + 1] * fx * fy)


def glove():
    from PIL import Image
    raw = load_gltf_zip(GLOVE_ZIP, with_uv=True)
    ch = [c for v in raw.values() for c in v]
    P = np.vstack([c[0] for c in ch]); U = np.vstack([c[2] for c in ch])
    F, off = [], 0
    for pw, idx, _ in ch:
        F.append(idx + off); off += len(pw)
    F = np.vstack(F)
    # maschera dei colori dalla foto del cuoio, campionata sui vertici prima della riduzione (come nel gioco
    # farebbe lo shader): r = cuoio chiaro/etichetta (colore principale) o scuro (secondario), g = dettaglio fine
    z = zipfile.ZipFile(GLOVE_ZIP)
    name = [n for n in z.namelist() if n.lower().endswith(('.jpg', '.jpeg', '.png'))][0]
    src = Image.open(io.BytesIO(z.read(name))).convert('RGB')
    sharp = srgb_lin(np.asarray(src.resize((1024, 1024), Image.LANCZOS)))
    blur = srgb_lin(np.asarray(src.resize((40, 40), Image.BOX).resize((256, 256), Image.BILINEAR)))
    tS, tB = sample(sharp, U), sample(blur, U)
    lum = np.array([0.299, 0.587, 0.114])
    lumS, lumB = tS @ lum, tB @ lum
    satB = tB.max(1) - tB.min(1)
    warm = np.maximum(smoothstep(0.035, 0.09, tB[:, 0] - tB[:, 2]),
                      smoothstep(0.25, 0.4, lumB) * (1 - smoothstep(0.05, 0.15, satB)))
    ratio = lumS / np.maximum(lumB, 0.02)
    detail = np.clip(ratio / np.median(ratio), 0.6, 1.35)       # in media 1: solo pieghe e cuciture
    C = np.c_[warm, detail / 1.5, np.zeros_like(warm)]
    # saldatura per posizione (le cuciture della texture non servono più: niente UV)
    span = float(np.ptp(P, axis=0).max())
    _, first, inv = np.unique(np.round(P / (span * 2e-5)).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    inv = inv.reshape(-1)
    V = P[first]
    Cv = np.zeros((len(V), 3)); cnt = np.zeros(len(V))
    np.add.at(Cv, inv, C); np.add.at(cnt, inv, 1); Cv /= cnt[:, None]
    F = inv[F]
    F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
    _, keep = np.unique(np.sort(F, axis=1), axis=0, return_index=True)
    F = F[np.sort(keep)]
    print('guanto:', len(F), 'triangoli,', len(V), 'vertici')
    ec = collections.Counter()
    for f in F:
        for i in range(3):
            a, b = int(f[i]), int(f[(i + 1) % 3]); ec[(min(a, b), max(a, b))] += 1
    locked = {v for (a, b), c in ec.items() if c != 2 for v in (a, b)}
    print('  vertici bloccati (bordi)', len(locked))
    tris = [(list(map(int, f)), list(map(int, f))) for f in F]
    res = decimate(tris, [V], locked, sorted(GLOVE_LOD.values(), reverse=True))
    lo, hi = V.min(0), V.max(0)
    out = {'range': [list(map(float, lo)), list(map(float, hi))], 'lods': {}}
    for lod, t in GLOVE_LOD.items():
        Fr = np.array([a for a, _ in res[t]], dtype=np.int64)
        Pp, N, _, Fo, COL = split_creases(V, Fr, None, Cv)
        assert len(Pp) < 65536
        out['lods'][lod] = pack(Pp, N, None, Fo, lo, hi, COL)
        print(f'  {lod}: {len(Fo)} triangoli, {len(Pp)} vertici')
    return out


def main():
    data = {'jersey': jersey(), 'glove': glove(), 'credits': [
        {'title': 'Hockey Mammoth Jersey', 'author': 'hobbesinaboxinsta',
         'url': 'https://sketchfab.com/3d-models/hockey-mammoth-jersey-67cc075be98c4d969f12bb58aa341065', 'license': 'CC BY 4.0'},
        {'title': "Kari Kinnunen's Ice Hockey Glove", 'author': 'urheilumuseo',
         'url': 'https://sketchfab.com/3d-models/kari-kinnunens-ice-hockey-glove-3cd9c8ec6d914268a8ebb87a135af44a', 'license': 'CC BY 4.0'}]}
    js = ('// GENERATO da tools/generate_player_models.py: non modificare a mano.\n'
          '// Modelli da Sketchfab, CC BY 4.0: "Hockey Mammoth Jersey" di hobbesinaboxinsta (solo la forma) e\n'
          '// "Kari Kinnunen\'s Ice Hockey Glove" di urheilumuseo (forma e maschera dei colori sui vertici).\n'
          'window.HIL_PLAYER_MODEL_DATA = ' + json.dumps(data, separators=(',', ':')) + ';\n')
    io.open(OUT_JS, 'w', encoding='utf-8').write(js)
    print(f'scritto {OUT_JS} ({len(js) // 1024} KB)')


if __name__ == '__main__':
    main()
