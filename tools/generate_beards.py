"""Barbe e baffi folti in 3D, modellati in Blender sulla testa dei giocatori (src/game/Player3DHeads.js).

Per ogni taglio: un volume pieno che segue la mascella e, sopra, ciocche pettinate (strisce curve con la trama dei peli).
Tutti i volti hanno la stessa rete di punti: ogni vertice della barba è legato ai punti vicini della testa e si adatta da solo
a ciascun volto. Testa: volto +X, alto +Y, lati Z; unità = raggio della calotta (circa 10,7 cm).

Uso (dalla cartella del progetto):  blender -b --factory-startup -P tools/generate_beards.py -- . src/game/Beards3DModel.js models/beards.blend
"""
import bpy, sys, json, base64, math, os
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT, OUT, *REST = sys.argv[sys.argv.index('--') + 1:]
REF = 'm_cau_y2'
K = 4                                    # punti della testa a cui è legato ogni vertice

def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def dec(s, t): return np.frombuffer(base64.b64decode(s), t)
def b64(a): return base64.b64encode(a.tobytes()).decode()

d = open(os.path.join(ROOT, 'src/game/Player3DHeads.js'), encoding='utf-8').read()
d = json.loads(d.split('window.HIL_PLAYER3D_HEADS = ', 1)[1].strip().rstrip(';'))
IDX = dec(d['index'], np.uint16).reshape(-1, 3).astype(int)
UV = dec(d['uv'], np.uint16).reshape(-1, 2) / 65535
v = next(x for x in d['variants'] if x['id'] == REF)
P = dec(v['pos'], np.int16).reshape(-1, 3) * (d['posRange'] / 32767)
N = dec(v['nrm'], np.int8).reshape(-1, 3) / 127.0
N = N / np.maximum(1e-6, np.linalg.norm(N, axis=1))[:, None]

def mask(f, ch):
    im = bpy.data.images.load(os.path.abspath(os.path.join(ROOT, f))); im.colorspace_settings.name = 'Non-Color'
    w, h = im.size; a = np.array(im.pixels[:], np.float32).reshape(h, w, -1)[..., ch]        # righe dal basso, come le UV
    for ax in (0, 1):                                                                        # via la grana: resta la zona
        a = sum(np.roll(a, k, ax) for k in range(-5, 6)) / 11
    return a[np.clip((UV[:, 1] * h).astype(int), 0, h - 1), np.clip((UV[:, 0] * w).astype(int), 0, w - 1)]
# niente bulbi oculari, denti e interno della bocca: solo dove la maschera è dipinta sulla pelle
BEARD, MUST = mask('assets/heads/masks_a.png', 2), mask('assets/heads/masks_b.png', 0)
jaw = lambda x: -.92 - .40 * smooth(-.15, .75, x)
JAW = jaw(P[:, 0])                 # bordo della mascella: dall'angolo sotto l'orecchio al mento
BEARD = smooth(.10, .85, BEARD) * smooth(JAW - .20, JAW + .02, P[:, 1])      # niente peli sul collo
tree = BVHTree.FromPolygons([Vector(p) for p in P], [tuple(t) for t in IDX])
MOUTH = P[MUST > .5]; MY = MOUTH[:, 1].min(); CHIN = P[(BEARD > .4) & (np.abs(P[:, 2]) < .12)]; CHINX = CHIN[:, 0].max()
LIP = P[(MUST > .5) & (np.abs(P[:, 2]) < .12)][:, 1].min()
print('labbro', LIP, MY, 'mento y', P[(P[:, 0] > CHINX - .25) & (np.abs(P[:, 2]) < .1) & (N[:, 1] < -.6)][:, 1].min(), 'mento x', CHINX, 'baffi', MOUTH.min(0), MOUTH.max(0), 'barba', P[BEARD > .4].min(0), P[BEARD > .4].max(0))

def chinness(p):                         # 1 sul mento, 0 sulle guance
    return float(smooth(.42, .12, abs(p[2])) * smooth(CHINX - .5, CHINX - .12, p[0]))

# taglio: spessore e lunghezza su guance / mento, ciocche
STYLES = {
    'beard':    dict(beard=1, must=0, thick=(.055, .13), length=(.17, .30), locks=1500),
    'mustache': dict(beard=0, must=1, thick=(.085, .085), length=(.20, .20), locks=430),
    'full':     dict(beard=1, must=1, thick=(.06, .14), length=(.18, .32), locks=1900),
    'long':     dict(beard=1, must=1, thick=(.075, .20), length=(.24, .72), locks=2300),
    'goatee':   dict(beard=.0, goatee=1, must=1, thick=(.07, .13), length=(.18, .34), locks=850),
}
SMOOTHN = N.copy()

def weights(st):
    w = BEARD * st['beard']
    if st.get('goatee'):
        w = BEARD * smooth(.40, .28, np.abs(P[:, 2])) * smooth(CHINX - .45, CHINX - .25, P[:, 0])
    return w, MUST * st['must']

def flow(p, n, must):
    if must:
        s = 1 if p[2] >= 0 else -1; k = min(1, abs(p[2]) / .05); out = float(smooth(.0, .30, abs(p[2])))
        f = np.array([0, -.75 - .7 * out, s * k * (1.05 - .45 * out)])
    else:
        f = np.array([.16, -1, -.10 * p[2]]); u = max(0, min(1, -n[1] * 1.4 - .2))          # sotto il mento i peli cadono, non seguono la pelle
        g = f - n * f.dot(n); f = g * (1 - u) + f * u; return f / max(1e-6, np.linalg.norm(f))
    f = f - n * f.dot(n); return f / max(1e-6, np.linalg.norm(f))

def near(x):
    q, n, i, dist = tree.find_nearest(Vector(x))
    return np.array(q), np.array(n), i

def grow(p, n, length, height, must, rng, seg=5, stray=.12):
    """una ciocca: parte dalla pelle, si alza fino a height e scende pettinata senza mai entrare nel volto"""
    f = flow(p, n, must) + rng.normal(0, stray, 3); f /= np.linalg.norm(f)
    pts, x = [p - n * .012], p.copy(); step = length / (seg - 1); hang = np.array([.04, -1.0, 0]) if not must else flow(p, n, must)
    for k in range(1, seg):
        t = k / (seg - 1); h = height * min(1, t * 2.1) * (1 - .25 * max(0, t - .6)); o = x; x = x + f * step
        q, m, _ = near(x); gap = x - q; sd = gap.dot(m)
        if np.linalg.norm(gap) < .30 and sd < h: x = q + m * h                      # vicino alla pelle: ci resta sopra
        L = np.linalg.norm(x - o); x = o + (x - o) * min(1, step * 1.3 / max(L, 1e-6)); pts.append(x)
        g = hang + (0 if must else 1) * np.array([.35 * (CHINX - .12 - x[0]) * (length > .4), 0, -.45 * x[2] * (length > .4)])
        f = f * .62 + g * .38; f /= np.linalg.norm(f)
    return np.array(pts)

def build(name, st):
    rng = np.random.default_rng(11); wb, wm = weights(st); w = np.maximum(wb, wm)
    V, NO, T, C, F = [], [], [], [], []
    # ---- volume pieno: la zona della barba, gonfiata
    tri = IDX[(w[IDX].max(1) > .10) & (P[IDX][:, :, 1] > (JAW - .24)[IDX]).all(1)]
    me = bpy.data.meshes.new('v'); used = np.unique(tri); re = {a: i for i, a in enumerate(used)}
    me.from_pydata([tuple(P[a]) for a in used], [], [[re[a] for a in t] for t in tri])
    at = me.attributes.new('w', 'FLOAT', 'POINT'); at.data.foreach_set('value', w[used].astype(np.float32))
    am = me.attributes.new('m', 'FLOAT', 'POINT'); am.data.foreach_set('value', (wm[used] > wb[used]).astype(np.float32))
    ob = bpy.data.objects.new('v', me); bpy.context.collection.objects.link(ob)
    mw = ob.modifiers.new('w', 'WELD'); mw.merge_threshold = .0005
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); ev.calc_loop_triangles()
    vp = np.array([x.co[:] for x in ev.vertices]); vn = np.array([x.normal[:] for x in ev.vertices])
    vw = np.array([x.value for x in ev.attributes['w'].data]); vm = np.array([x.value for x in ev.attributes['m'].data])
    ft = np.array([t.vertices[:] for t in ev.loop_triangles]); bpy.data.objects.remove(ob)
    out = np.zeros_like(vp)
    for i, p in enumerate(vp):
        c = chinness(p); th = st['thick'][0] + (st['thick'][1] - st['thick'][0]) * c; ln = st['length'][0] + (st['length'][1] - st['length'][0]) * c
        if vm[i] > .5: th, ln = .075, .12
        a = float(smooth(.38, .88, vw[i])); f = flow(p, vn[i], vm[i] > .5)
        low = float(smooth(LIP - .20, LIP - .54, p[1]))
        if st['length'][1] > .4 and c > .05 and a > .05 and vm[i] < .5 and low > 0:                           # barba lunga: anche il volume scende
            path = grow(p, vn[i], st['length'][1] * .78 * c * low, th * .45, False, np.random.default_rng(1), 6, 0); out[i] = path[-1] if a > .5 else p + (path[-1] - p) * a; continue
        wav = .5 + .5 * math.sin(p[2] * 61 + 3 * math.sin(p[1] * 17)) * math.sin(p[0] * 47 + 1.3)
        if vm[i] < .5 and abs(p[2]) < .34 and p[1] > LIP - .30: th *= .6          # sotto il labbro resta più basso delle ciocche
        out[i] = p + vn[i] * (th * a * (.55 + .2 * wav) - .012) + f * ln * .34 * a * (c if vm[i] < .5 else .25)
    me = bpy.data.meshes.new('n'); me.from_pydata([tuple(x) for x in out], [], [tuple(int(a) for a in t) for t in ft]); me.update()
    on = np.array([x.normal[:] for x in me.vertices]); base = len(out)
    V += list(out); NO += list(on); T += [(.5, -1.0)] * base; C += [.52] * base; F += [tuple(t) for t in ft]
    # ---- ciocche: radici sparse in modo uniforme, dal basso verso l'alto come le tegole
    A = P[IDX]; area = np.linalg.norm(np.cross(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0]), axis=1) * np.clip(w[IDX].mean(1) - .08, 0, 1)
    pick = rng.choice(len(IDX), st['locks'] * 9, p=area / area.sum()); R = []; cell = {}
    r0 = math.sqrt(area.sum() / st['locks']) * .78
    for t in pick:
        a, b = rng.random(2); a, b = (1 - a, 1 - b) if a + b > 1 else (a, b); B = np.array([1 - a - b, a, b]); p = B @ P[IDX[t]]
        key = tuple((p / r0).astype(int)); ok = True
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for dz in (-1, 0, 1):
                    for q in cell.get((key[0] + dx, key[1] + dy, key[2] + dz), ()):
                        if np.linalg.norm(q - p) < r0: ok = False
        if p[1] < jaw(p[0]) - .06: continue
        if not ok or rng.random() > float(smooth(.04, .55, B @ w[IDX[t]])): continue             # verso il bordo si dirada
        cell.setdefault(key, []).append(p); n = B @ N[IDX[t]]; R.append((p, n / np.linalg.norm(n), float(B @ w[IDX[t]]), float(B @ wm[IDX[t]]) > float(B @ wb[IDX[t]])))
        if len(R) >= st['locks']: break
    for p, n, ww, must in R:
        c = chinness(p) if not must else 0; e = .38 + .62 * float(smooth(.15, .7, ww)); layer = .35 + .65 * rng.random() ** .7
        th = (st['thick'][0] + (st['thick'][1] - st['thick'][0]) * c) * e; ln = (st['length'][0] + (st['length'][1] - st['length'][0]) * c) * e * (.75 + .5 * rng.random())
        if must: th, ln = .085 * e, (.15 + .10 * float(smooth(.05, .3, abs(p[2])))) * (.8 + .4 * rng.random())
        if must and abs(p[2]) < .24: ln = min(ln, max(.05, p[1] - LIP + .045))        # la bocca resta libera
        pts = grow(p, n, ln, th * layer, must, rng, 6 if ln > .4 else 5)
        end = pts[-1]
        if must and (p[1] > -.585 or abs(end[2]) < .22 and end[1] < LIP - .035 or pts[1:, 1].max() > p[1] + .02): continue      # fuori da naso e bocca
        if not must and (end[0] < .40 and end[1] < jaw(end[0]) - .20 or abs(p[2]) < .30 and p[1] > LIP - .115): continue          # niente ciuffi sul collo e sul labbro
        m = len(pts); wd = (.026 + .012 * rng.random() + .010 * c) * (.45 + .55 * e); col = rng.integers(0, 4); s = len(V)
        tw = rng.normal(0, .35); tone = .78 + .44 * rng.random()
        for k in range(m):
            tan = pts[min(m - 1, k + 1)] - pts[max(0, k - 1)]; tan /= np.linalg.norm(tan) + 1e-9
            q, qn, _ = near(pts[k]); up = qn * .6 + n * .4 if np.linalg.norm(pts[k] - q) < .25 else n
            side = np.cross(tan, up); side /= np.linalg.norm(side) + 1e-9; nn = np.cross(side, tan)
            side = side * math.cos(tw) + nn * math.sin(tw); hw = wd * (1 - .30 * (k / (m - 1)) ** 2)
            for sg in (-1, 1):
                V.append(pts[k] + side * hw * sg); x = up + side * sg * .45 + tan * .12; NO.append(x / np.linalg.norm(x))
                T.append(((col + .5 + .5 * sg * .98) / 4, k / (m - 1))); C.append((.56 + .44 * (k / (m - 1)) ** .7 * (.55 + .45 * layer)) * tone)
        for k in range(m - 1):
            a = s + k * 2; F += [(a, a + 1, a + 2), (a + 1, a + 3, a + 2)]
    V, NO, T, C, F = np.array(V), np.array(NO), np.array(T), np.array(C), np.array(F)
    # ---- legame con la testa: punti vicini nella zona della barba (uno solo per posizione)
    cand = np.where((w > .02) | ((P[:, 0] > -.2) & (P[:, 1] < -.2)))[0]; _, u = np.unique(P[cand].round(4), axis=0, return_index=True); cand = cand[u]
    bi, bw = np.zeros((len(V), K), int), np.zeros((len(V), K))
    for i, p in enumerate(V):
        q = np.linalg.norm(P[cand] - p, axis=1); o = np.argpartition(q, K)[:K]; g = 1 / (q[o] + .02) ** 2; bi[i], bw[i] = cand[o], g / g.sum()
    me = bpy.data.meshes.new('barba_' + name); me.from_pydata([(p[0], -p[2], p[1]) for p in V], [], [tuple(int(a) for a in t) for t in F]); me.update()
    uvl = me.uv_layers.new(name='peli'); li = np.array([l.vertex_index for l in me.loops]); uvl.data.foreach_set('uv', T[li].ravel().astype(np.float32))
    ob = bpy.data.objects.new('barba_' + name, me); ob.location.x = 0; ob.location.y = 3 * list(STYLES).index(name); bpy.context.collection.objects.link(ob)
    print(name, 'più basso', round(float(V[:, 1].min()), 2), 'vertici', len(V), 'triangoli', len(F), 'volume', len(ft), 'ciocche', len(R))
    return dict(count=len(V), baseIndex=len(ft) * 3, pos=b64((V / 2.5 * 32767).round().astype(np.int16)), nrm=b64((NO / np.maximum(1, np.abs(NO).max(1))[:, None] * 127).round().astype(np.int8)),
                uv=b64((T * 8192).round().astype(np.int16)), ao=b64((np.clip(C, 0, 1.25) / 1.25 * 255).round().astype(np.uint8)), index=b64(F.astype(np.uint16)),
                bi=b64(bi.astype(np.uint16)), bw=b64((bw * 255).round().astype(np.uint8)))

for o in list(bpy.data.objects): bpy.data.objects.remove(o)
out = dict(ref=REF, posRange=2.5, k=K, styles={n: build(n, s) for n, s in STYLES.items()})
with open(OUT, 'w', encoding='utf-8', newline='\n') as f:
    f.write('// GENERATO da tools/generate_beards.py (Blender): non modificare a mano.\n// Uso: src/game/Beards3D.js\nwindow.HIL_BEARD_DATA = ' + json.dumps(out, separators=(',', ':')) + ';\n')
print('scritto', OUT, os.path.getsize(OUT) // 1024, 'KB')
if REST:
    me = bpy.data.meshes.new('testa'); me.from_pydata([(p[0], -p[2], p[1]) for p in P], [], [tuple(int(a) for a in t) for t in IDX]); me.shade_smooth()
    for i in range(len(STYLES)):
        o = bpy.data.objects.new('testa_%d' % i, me); o.location.y = 3 * i; bpy.context.collection.objects.link(o)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(REST[0]))
