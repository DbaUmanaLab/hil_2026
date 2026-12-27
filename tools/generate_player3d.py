"""Giocatore di movimento modellato, con testa dettagliata e casco a griglia o a visiera.

Sorgenti:
  models/player_tripo_textured.glb   modello generato con Tripo (maglia, pantaloni, guanti, pattini, calotta)
  MakeHuman (CC0)                    testa a piena densità e pelli a doppia risoluzione, da tools/generate_heads.py
Griglia, mentoniera, sottogola e visiera sono costruiti qui, sulle quote della griglia originale: la calotta è la
stessa per le due varianti.

Uscite:
  src/game/Player3DModel.js          geometrie per il gioco (due livelli di dettaglio, pelle sui perni)
  src/game/Player3DHeads.js          le 22 teste del gioco a piena densità (stesse UV di assets/heads)
  assets/player3d/gear.jpg, gear_mask.png   attrezzatura; la maschera dice dove va il colore della squadra
  assets/player3d/kits/*.jpg         divise (tools/generate_kit_textures.py)
  models/player_cage.glb, models/player_visor.glb   le due varianti complete, posa a T, per Blender
  models/player_head.glb, models/player_head_uv.png   testa da texturizzare e il suo schema UV
Uso (dalla cartella del progetto):
  python tools/generate_player3d.py . [--blender PERCORSO] [--skip-heads]
Richiede numpy, Pillow e Blender 5.
"""
import sys, os, json, math, base64

IN_BLENDER = 'bpy' in sys.modules or os.path.basename(sys.executable).lower().startswith('blender')
CACHE_REL = os.path.join('tools', '.cache', 'player3d')
b64 = lambda a: base64.b64encode(a.tobytes()).decode('ascii')


# =====================================================================================================
# fuori da Blender: teste, Blender, texture
# =====================================================================================================
def heads(root, cache):
    """le teste di generate_heads.py senza riduzione dei poligoni e con pelli 1024x2048"""
    sys.argv = ['generate_heads', root]
    sys.path.insert(0, os.path.join(root, 'tools'))
    import generate_heads as G
    G.HI_TRIS = G.LO_TRIS = 10 ** 7
    G.TEX_W, G.TEX_H, G.EYE_PX = 1024, 2048, 224
    G.OUT_IMG, G.OUT_JS = os.path.join(cache, 'heads'), os.path.join(cache, 'heads.js')
    G.main()


def add_neck(d):
    """la testa finisce sotto il mento: il collo prosegue fin dentro il colletto, con la pelle del bordo (stesse UV)"""
    import numpy as np
    raw = lambda s, t: np.frombuffer(base64.b64decode(s), t)
    H = d['lods']['hi']; T = raw(H['index'], np.uint16).reshape(-1, 3).astype(int); uv = raw(H['uv'], np.uint16).reshape(-1, 2)
    P0 = raw(d['variants'][0]['hi']['pos'], np.int16).reshape(-1, 3) / 32767 * d['posRange']
    ids, weld = {}, []
    for p in np.round(P0, 4): weld.append(ids.setdefault(tuple(p), len(ids)))
    E = [(a, b) for t in T for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0]))]; cnt = {}
    for a, b in E: k = frozenset((weld[a], weld[b])); cnt[k] = cnt.get(k, 0) + 1
    edge = [(a, b) for a, b in E if cnt[frozenset((weld[a], weld[b]))] == 1 and max(P0[a, 1], P0[b, 1]) < -.6]    # non le palpebre
    ring = sorted({i for e in edge for i in e}); pos = {v: i for i, v in enumerate(ring)}; n, R = len(P0), len(ring)
    RINGS = ((-1.66, .97, .42), (-2.05, 1.0, .56), (-2.30, 1.18, .62))         # altezza, larghezza, arretramento
    new = []
    for k in range(len(RINGS)):
        A = (lambda i: i) if k == 0 else (lambda i, k=k: n + (k - 1) * R + pos[i])
        B = lambda i, k=k: n + k * R + pos[i]
        for a, b in edge: new += [(A(b), A(a), B(a)), (A(b), B(a), B(b))]
    H['index'] = b64(np.r_[T, new].astype(np.uint16)); H['uv'] = b64(np.r_[uv, np.tile(uv[ring], (len(RINGS), 1))]); H['count'] = n + R * len(RINGS)
    old, d['posRange'] = d['posRange'], 2.5
    for v in d['variants']:
        P = raw(v['hi']['pos'], np.int16).reshape(-1, 3) / 32767 * old; N = raw(v['hi']['nrm'], np.int8).reshape(-1, 3)
        L = P[ring]; c = (L.min(0) + L.max(0)) / 2; rows, nr = [P], [N]
        for y, s, back in RINGS:
            q = L.copy(); q[:, [0, 2]] = (c + (L - c) * s)[:, [0, 2]]; q[:, 0] -= back; q[:, 1] = np.minimum(y, L[:, 1] - .02); rows.append(q)
            u = L - c; u[:, 1] = .25 * np.linalg.norm(u[:, [0, 2]], axis=1); nr.append(np.round(u / np.linalg.norm(u, axis=1)[:, None] * 127).astype(np.int8))
        v['hi']['pos'] = b64(np.round(np.concatenate(rows) / 2.5 * 32767).astype(np.int16)); v['hi']['nrm'] = b64(np.concatenate(nr))


def heads_js(root, d):
    add_neck(d)
    out = {'count': d['lods']['hi']['count'], 'index': d['lods']['hi']['index'], 'uv': d['lods']['hi']['uv'], 'posRange': d['posRange'],
           'variants': [{'id': v['id'], 'pos': v['hi']['pos'], 'nrm': v['hi']['nrm']} for v in d['variants']]}
    with open(os.path.join(root, 'src', 'game', 'Player3DHeads.js'), 'w', encoding='utf-8', newline='\n') as f:
        f.write('// GENERATO da tools/generate_player3d.py: non modificare a mano.\n// Teste da MakeHuman (CC0 1.0), piena densità.\n'
                'window.HIL_PLAYER3D_HEADS = ' + json.dumps(out, separators=(',', ':')) + ';\n')


def uv_template(root, cache, d):
    """schema UV della testa sopra una pelle schiarita: base per dipingere"""
    import numpy as np
    from PIL import Image, ImageDraw
    im = Image.open(os.path.join(cache, 'heads', 'm_cau_y1.jpg')).convert('RGB')
    im = Image.blend(im, Image.new('RGB', im.size, (255, 255, 255)), .45)
    uv = np.frombuffer(base64.b64decode(d['lods']['hi']['uv']), np.uint16).reshape(-1, 2) / 65535 * [im.width, im.height]
    uv[:, 1] = im.height - uv[:, 1]
    dr = ImageDraw.Draw(im)
    for t in np.frombuffer(base64.b64decode(d['lods']['hi']['index']), np.uint16).reshape(-1, 3):
        p = [tuple(uv[i]) for i in t]
        dr.line(p + [p[0]], fill=(40, 70, 120))
    im.save(os.path.join(root, 'models', 'player_head_uv.png'), optimize=True)


def outside():
    import argparse, subprocess
    p = argparse.ArgumentParser()
    p.add_argument('root'); p.add_argument('--skip-heads', action='store_true')
    p.add_argument('--blender', default=r'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe')
    o = p.parse_args()
    root = os.path.abspath(o.root); cache = os.path.join(root, CACHE_REL); out = os.path.join(root, 'assets', 'player3d')
    os.makedirs(cache, exist_ok=True); os.makedirs(out, exist_ok=True)
    if not o.skip_heads:
        heads(root, cache)
    d = json.loads(open(os.path.join(cache, 'heads.js'), encoding='utf-8').read().split('window.HIL_HEAD_DATA = ', 1)[1].rstrip().rstrip(';'))
    uv_template(root, cache, d)
    heads_js(root, d)
    sys.path.insert(0, os.path.join(root, 'tools'))
    from generate_kit_textures import KITS, GEO, REFEREES
    col = lambda c: '#%02x%02x%02x' % c
    with open(os.path.join(cache, 'kits.json'), 'w') as f:       # colori di nome e numero, disegnati dal gioco
        json.dump({'geo': GEO, 'kits': {k: {'num': col(v['num']), 'edge': col(v['edge'])} for k, v in KITS.items() if k not in REFEREES}}, f)
    r = subprocess.run([o.blender, '--background', '--factory-startup', '--python-exit-code', '3', '--python', os.path.abspath(__file__), '--', root])
    if r.returncode:
        sys.exit('Blender: errore ' + str(r.returncode))
    from PIL import Image
    Image.open(os.path.join(cache, 'gear.png')).convert('RGB').save(os.path.join(out, 'gear.jpg'), quality=88, optimize=True)
    Image.open(os.path.join(cache, 'gear_mask.png')).convert('L').resize((1024, 768), Image.BOX).save(os.path.join(out, 'gear_mask.png'), optimize=True)
    subprocess.run([sys.executable, os.path.join(root, 'tools', 'generate_kit_textures.py'), root, os.path.join(out, 'kits'), '--format', 'jpg'], check=True)


# =====================================================================================================
# dentro Blender. Sistema del modello: davanti +X, sinistra +Y, alto +Z, altezza circa 1
# =====================================================================================================
def inside(root):
    import bpy, bmesh
    import numpy as np
    from mathutils.kdtree import KDTree
    cache = os.path.join(root, CACHE_REL)
    ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    bpy.ops.import_scene.gltf(filepath=os.path.join(root, 'models', 'player_tripo_textured.glb'))
    src = {int(o.name.split('_')[2].split('.')[0]): o for o in bpy.context.scene.objects if o.type == 'MESH'}

    # ------------------------------------------------------------------ texture dell'attrezzatura (atlante 2048x1536)
    AW, AH = 2048, 1536
    SLOT = {0: (0, 0, 1024), 5: (1024, 0, 512), 7: (1536, 0, 512), 6: (1024, 512, 512), 8: (1536, 512, 512), 2: (0, 1024, 512),
            9: (512, 1024, 256), 11: (768, 1024, 256), 14: (512, 1280, 128), 18: (640, 1280, 128), 17: (768, 1280, 128), 15: (896, 1280, 128)}
    atlas = np.full((AH, AW, 3), .1, np.float32); amask = np.zeros((AH, AW), np.float32)

    def image(k):
        im = next(n.image for n in src[k].data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE')
        return np.array(im.pixels[:], np.float32).reshape(im.size[1], im.size[0], 4)[::-1, :, :3].copy()      # righe dall'alto

    lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
    srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055)

    def neutral(img, mask):
        """dove va il colore della squadra resta solo il dettaglio: luminanza / mediana, diviso 1,6"""
        l = lin(img) @ np.array([.2126, .7152, .0722]); med = np.median(l[mask > .5])
        d = srgb(np.clip(l / max(med, 1e-4), 0, 1.6) / 1.6)
        return img * (1 - mask[..., None]) + d[..., None] * mask[..., None]

    def put(k, img, mask=None):
        x, y, s = SLOT[k]
        iy = (np.arange(s) + .5) * img.shape[0] / s; ix = (np.arange(s) + .5) * img.shape[1] / s
        iy, ix = iy.astype(int), ix.astype(int)
        atlas[y:y + s, x:x + s] = img[np.ix_(iy, ix)]
        if mask is not None:
            amask[y:y + s, x:x + s] = mask[np.ix_(iy, ix)]

    # ------------------------------------------------------------------ utilità sulle mesh
    def weld(k):
        bm = bmesh.new(); bm.from_mesh(src[k].data); bm.transform(src[k].matrix_world)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
        return bm

    def to_mesh(bm, name):
        me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
        return me

    def reduce(me, tris):
        o = bpy.data.objects.new('tmp', me); bpy.context.scene.collection.objects.link(o)
        n = sum(len(p.vertices) - 2 for p in me.polygons)
        if n > tris:
            m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / n; m.use_collapse_triangulate = True
        dg = bpy.context.evaluated_depsgraph_get(); dg.update()
        r = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o)
        return r

    def slot_uv(me, k):
        x, y, s = SLOT[k]; u = me.uv_layers[0].data
        a = np.empty(len(u) * 2, np.float32); u.foreach_get('uv', a); a = np.clip(a.reshape(-1, 2), .002, .998)
        a = np.c_[(x + a[:, 0] * s) / AW, 1 - (y + (1 - a[:, 1]) * s) / AH]
        u.foreach_set('uv', a.ravel().astype(np.float32))

    # ------------------------------------------------------------------ casco: calotta comune alle due varianti
    BRIM = lambda x: .4145 + (np.asarray(x) - .055) * .235
    CUT = ((-.03, .372), (-.012, .386), (0, .388), (.034, .386), (.043, .391), (.046, .396), (.055, .396))
    himg = image(2); hh, hw = himg.shape[:2]
    bm = weld(2); uvl = bm.loops.layers.uv.active
    def paint(face, col):
        p = np.array([l[uvl].uv[:] for l in face.loops]) * [hw, hh]; p[:, 1] = hh - p[:, 1]
        a, b = np.floor(p.min(0) - .5).astype(int).clip(0), np.ceil(p.max(0) + .5).astype(int)
        himg[a[1]:b[1], a[0]:b[0]] = col
    white = np.median(himg.reshape(-1, 3)[himg.reshape(-1, 3).min(1) > .75], 0)
    dead = []
    for f in bm.faces:
        c = f.calc_center_median(); x, y, z = c
        if (x > .055 and z < BRIM(x)) or (-.03 < x <= .055 and z < np.interp(x, *zip(*CUT))):
            dead.append(f)
        # scritte deformate della foto: davanti e sui fianchi
        elif (.433 < z < .447 and abs(y) < .024 and x > .07) or (.4365 < z < .4465 and -.006 < x < .041 and abs(y) > .03):
            paint(f, white)
    bmesh.ops.delete(bm, geom=dead, context='FACES')
    seen = set()
    for f in list(bm.faces):                                    # frammenti rimasti staccati dal taglio
        if f in seen: continue
        st, comp = [f], [f]; seen.add(f)
        while st:
            for e in st.pop().edges:
                for g in e.link_faces:
                    if g not in seen: seen.add(g); st.append(g); comp.append(g)
        if len(comp) < 3000:
            for g in comp: g.tag = True
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.tag], context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    # la pelle finita nella texture (bordo interno, paraorecchie) diventa imbottitura scura
    mx, mn = himg.max(2), himg.min(2)
    skin = ss(.10, .2, mx - mn)
    himg = himg * (1 - skin[..., None]) + np.array([.09, .09, .10]) * skin[..., None]
    hmask = ss(.22, .42, himg.min(2)).astype(np.float32)
    put(2, neutral(himg, hmask), hmask)
    shell = to_mesh(bm, 'shell')

    pimg = image(0); one = np.ones(pimg.shape[:2], np.float32); put(0, neutral(pimg, one), one)
    for k in (5, 7):
        g = image(k); m = ss(.06, .16, g[..., 2] - g[..., 0]).astype(np.float32); put(k, neutral(g, m), m)
    for k in (6, 8, 9, 11, 14, 15, 17, 18):
        put(k, image(k))

    # ------------------------------------------------------------------ parti costruite: tubi, nastri, visiera
    class Builder:
        def __init__(s): s.v, s.f, s.uv = [], [], []
        def grid(s, P, closed=False, uv=None):
            P = np.asarray(P, float); n, m = P.shape[:2]; b = len(s.v)
            s.v += P.reshape(-1, 3).tolist()
            s.uv += (uv if uv is not None else np.stack(np.meshgrid(np.linspace(0, 1, m), np.linspace(0, 1, n)), -1)).reshape(-1, 2).tolist()
            for i in range(n - 1):
                for j in range(m if closed else m - 1):
                    j2 = (j + 1) % m
                    s.f.append((b + i * m + j, b + i * m + j2, b + (i + 1) * m + j2, b + (i + 1) * m + j))
        def tube(s, path, r, sides=6, flat=None):
            """r: raggio (o due semiassi, il secondo lungo flat); estremità chiuse a punta"""
            path = np.asarray(path, float); t = np.gradient(path, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]
            r = np.broadcast_to(np.asarray(r, float), (len(path), 2)) if np.ndim(r) else np.full((len(path), 2), r)
            ref = np.asarray(flat if flat is not None else (0, 0, 1.), float); rows = []
            for p, d, q in zip(path, t, r):
                u = ref - d * (ref @ d)
                if np.linalg.norm(u) < .2: u = np.array([1., 0, 0]) - d * d[0]
                u /= np.linalg.norm(u); w = np.cross(d, u)
                a = np.arange(sides) / sides * 2 * math.pi
                rows.append(p + np.outer(np.cos(a), w) * q[0] + np.outer(np.sin(a), u) * q[1])
            rows = [np.repeat(path[:1], sides, 0)] + rows + [np.repeat(path[-1:], sides, 0)]
            s.grid(rows, True)
        def mesh(s, name):
            me = bpy.data.meshes.new(name); me.from_pydata(s.v, [], s.f); u = me.uv_layers.new(name='UVMap').data
            for l in me.loops: u[l.index].uv = s.uv[l.vertex_index]
            bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7)
            bmesh.ops.triangulate(bm, faces=bm.faces); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
            return me

    Zs, Xf, Wd = (.340, .346, .352, .367, .383, .399, .417, .425), (.088, .093, .099, .1065, .108, .107, .101, .097), (.036, .040, .045, .053, .058, .0595, .0595, .0595)
    def cage(phi, z):
        return np.array([.030 + (np.interp(z, Zs, Xf) - .030) * math.cos(phi), np.interp(z, Zs, Wd) * math.sin(phi), z])
    D = math.radians
    def cage_top(phi): return float(min(.4185, BRIM(cage(phi, .417)[0]) - .0035))
    def cage_low(phi): return .345 + .030 * (abs(phi) / D(86)) ** 2.2

    def build_cage(lod):
        bars, seg, sd = Builder(), (22 if lod == 'hi' else 10), (6 if lod == 'hi' else 4)
        R = .00095
        ph = np.linspace(D(-86), D(86), seg)
        bars.tube([cage(p, cage_top(p)) for p in ph], R * 1.25, sd)
        bars.tube([cage(p, cage_low(p)) for p in ph], R * 1.25, sd)
        for z in (.399, .383, .367):
            lim = max(p for p in np.linspace(0, D(86), 200) if cage_low(p) <= z)
            bars.tube([cage(p, z) for p in np.linspace(-lim, lim, seg)], R, sd)
        for a in (8, 25, 44, 65, 86):
            for g in (-1, 1):
                p = D(a * g); bars.tube([cage(p, z) for z in np.linspace(cage_low(p), cage_top(p), max(4, seg // 3))], R * (1.25 if a == 86 else 1), sd)
        cup = Builder(); n = 17 if lod == 'hi' else 7
        t = np.linspace(-1, 1, n)
        cup.tube([[.030 + .0585 * math.cos(D(56) * u), .0385 * math.sin(D(56) * u), .3445 + .006 * u * u] for u in t],
                 np.c_[.0055 * (1 - np.abs(t) ** 4 * .5), .0125 * (1 - np.abs(t) ** 4 * .45)], 12 if lod == 'hi' else 6)
        for g in (-1, 1):                                       # cinturini laterali verso il paraorecchie
            cup.tube([[.036, g * .0575, .3745], [.018, g * .0575, .382], [.002, g * .057, .390]], (.0008, .0028), 4)
        return bars.mesh('cage'), cup.mesh('cup')

    def build_visor(lod):
        n, m = (40, 9) if lod == 'hi' else (14, 4)
        P = []
        for i, p in enumerate(np.linspace(D(-80), D(80), n)):
            u = abs(p) / D(80); x0, y0 = .030 + .0685 * math.cos(p), .0605 * math.sin(p)
            top = float(BRIM(x0)) + .0045 - .002 * u; low = .3775 + .0155 * float(ss(.45, 1, u)) + .002 * u
            col = []
            for v in np.linspace(0, 1, m):
                k = .003 * math.sin(v * math.pi * .8)           # leggera bombatura
                col.append([x0 + k * math.cos(p), y0 + k * math.sin(p), top + (low - top) * v])
            P.append(col)
        b = Builder(); b.grid(P); P = np.array(P)
        e = Builder()                                           # bordo lucido e viti
        e.tube(np.concatenate([P[:1, 1:, :].reshape(-1, 3), P[1:-1, -1], P[-1:, :0:-1].reshape(-1, 3)]), .00045, 4)
        for g in (-1, 1):
            for a in (17, 62):
                p = D(a * g); c = np.array([.030 + .0685 * math.cos(p), .0605 * math.sin(p), 0]); c[2] = BRIM(c[0]) + .0015
                d = np.array([math.cos(p), math.sin(p), 0]); e.tube([c - d * .003, c + d * .0006, c + d * .0014], [(.0022, .0022), (.0022, .0022), (.0012, .0012)], 8)
        return b.mesh('visor'), e.mesh('visor_edge')

    def build_socks(lod):
        """calze: chiudono la caviglia fra orlo e pattino quando il ginocchio si piega"""
        out = []
        for y, x in ((.084, -.010), (-.084, -.029)):
            b = Builder(); b.tube([[x, y, z] for z in (-.382, -.35, -.31, -.262)], (.0235, .032), 14 if lod == 'hi' else 8, flat=(1, 0, 0))
            b.uv = [(.75, .1)] * len(b.uv)                  # zona scura e vuota dell'atlante
            out.append(b.mesh('sock'))
        return out

    def build_strap(lod):
        b = Builder(); n = 21 if lod == 'hi' else 9
        t = np.linspace(0, math.pi, n)
        b.tube([[.034 + .020 * math.sin(u) ** 2, .0495 * math.cos(u), .392 - .0585 * math.sin(u) ** .75] for u in t], (.0007, .0038), 4, flat=(1, 0, .3))
        return b.mesh('strap')

    # ------------------------------------------------------------------ maglia: UV come tools/generate_kit_textures.py
    # Busto e maniche si riducono insieme, poi si separano: i bordi alle spalle restano identici, senza fessure
    def jersey_mesh(tris):
        bm = bmesh.new()
        for i, k in enumerate((1, 3, 4)):
            n = len(bm.faces); t = weld(k); bm.from_mesh(to_mesh(t, 'j')); bm.faces.ensure_lookup_table()
            for f in bm.faces[n:]: f.material_index = i
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5)
        me = to_mesh(bm, 'jersey')
        for _ in range(3): me.materials.append(None)
        me = reduce(me, tris); bm = bmesh.new(); bm.from_mesh(me)
        # etichetta in rilievo sulla schiena: spianata
        vs = [v for v in bm.verts if not v.is_boundary and v.co.x < -.02 and abs(v.co.y) < .06 and -.01 < v.co.z < .115]
        for _ in range(60): bmesh.ops.smooth_vert(bm, verts=vs, factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        # la riduzione rende irregolare la cucitura delle maniche: si ritaglia dritta, dov'era in origine (|y| .131)
        high = lambda f: f.calc_center_median().z > .15
        for g in (1, -1):
            fs = [f for f in bm.faces if high(f)]
            bmesh.ops.bisect_plane(bm, geom=fs + list({e for f in fs for e in f.edges}) + list({v for f in fs for v in f.verts}), dist=1e-5, plane_co=(0, g * .131, 0), plane_no=(0, 1, 0))
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
        for f in bm.faces:
            y = f.calc_center_median().y; f.material_index = 0 if abs(y) < .131 or not high(f) else 1 if y > 0 else 2
        return to_mesh(bm, 'jersey')

    def piece(me, i):
        bm = bmesh.new(); bm.from_mesh(me)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index != i], context='FACES')
        return bm

    # Stesura della stoffa: in orizzontale la lunghezza lungo il giro del busto, in verticale la quota e, sopra le
    # spalle, la lunghezza lungo la curva. La sezione è mediata: le pieghe non deformano la grafica.
    GEO, surf, stretch = json.load(open(os.path.join(cache, 'kits.json')))['geo'], {}, []
    def cloth(bm, side):
        P = np.array([v.co[:] for v in bm.verts]); X, Y, Z = (P[:, 0] + .012) * side * 2.05, np.abs(P[:, 1]) * 2.12, P[:, 2]
        k = X >= -.004; X, Y, Z = X[k], Y[k], Z[k]; H = np.interp(Z, KZ, KY)
        def table(A, B, r, na, nb, da, db):
            T = np.full((len(na), len(nb)), np.nan)
            for i, p in enumerate(na):
                for j, q in enumerate(nb):
                    m = (np.abs(A - p) < da) & (np.abs(B - q) < db)
                    if m.sum() > 2: T[i, j] = np.median(r[m])
            for ax in (T.T, T):                                     # dove manca la stoffa (giro manica, collo) vale la più vicina
                for row in ax:
                    ok = ~np.isnan(row)
                    if ok.any(): row[~ok] = np.interp(np.where(~ok)[0], np.where(ok)[0], row[ok])
            for _ in range(4):
                E = np.pad(T, 1, mode='edge'); T = (E[1:-1, 1:-1] * 2 + E[:-2, 1:-1] + E[2:, 1:-1] + E[1:-1, :-2] + E[1:-1, 2:]) / 6
            return T
        run = lambda T, na: np.c_[np.zeros(len(T)), np.cumsum((lambda d: (d[:, 1:] + d[:, :-1]) / 2)(np.sqrt(T ** 2 + np.gradient(T, na, axis=1) ** 2)) * np.diff(na), axis=1)]
        def look(T, na, nb, p, q):
            i = np.clip((p - na[0]) / (na[1] - na[0]), 0, len(na) - 1.001); j = np.clip((q - nb[0]) / (nb[1] - nb[0]), 0, len(nb) - 1.001)
            a, b = int(i), int(j); f, g = i - a, j - b
            return (T[a, b] * (1 - g) + T[a, b + 1] * g) * (1 - f) + (T[a + 1, b] * (1 - g) + T[a + 1, b + 1] * g) * f
        zs, ph = np.linspace(-.05, .35, 41), np.linspace(0, math.pi / 2, 25)
        G = run(table(Z, np.arctan2(Y, X), np.hypot(X, Y), zs, ph, .016, .09), ph)
        zc = .24; hc = float(np.interp(zc, KZ, KY)); up = Z > zc - .02
        ys, ch = np.linspace(0, .30, 13), np.linspace(0, math.pi / 2, 19)
        C = run(table(Y[up], np.arctan2(H[up] - hc, X[up]), np.hypot(H[up] - hc, X[up]), ys, ch, .03, .14), ch)
        def at(co):
            x, y, z = max(0, (co[0] + .012) * side * 2.05), abs(co[1]) * 2.12, co[2]; h = float(np.interp(z, KZ, KY))
            w = float(ss(.17, .27, z)); s = look(G, zs, ph, z, math.atan2(y, x)) * (1 - w) + y * w
            if z > zc: h += max(0, hc + look(C, ys, ch, y, math.atan2(h - hc, x)) - h) * float(ss(.10, .19, y))
            return math.copysign(s, co[1]), h
        return at

    def body_mesh(jersey):
        bm = piece(jersey, 0)
        if not surf: surf.update(front=cloth(bm, 1), back=cloth(bm, -1))
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5, plane_co=(-.012, 0, 0), plane_no=(1, 0, 0))
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
        uv = bm.loops.layers.uv.active
        for f in bm.faces:
            front = f.calc_center_median().x > -.012
            for l in f.loops:
                s, t = surf['front' if front else 'back'](l.vert.co); v = (t - GEO['bottom']) / (GEO['top'] - GEO['bottom'])
                stretch.append((abs(s) / GEO['half'], v))
                l[uv].uv = (.25 + .2485 * s / GEO['half'] if front else .75 - .2485 * s / GEO['half'], min(1, max(0, v)))
        return to_mesh(bm, 'body')

    def sleeve_mesh(jersey, i):
        me = to_mesh(piece(jersey, i), 's'); P = np.array([v.co[:] for v in me.vertices]); a = np.abs(P[:, 1]); bins = np.linspace(a.min(), a.max(), 16)
        mid = lambda i: np.array([(lambda q: (q.min() + q.max()) / 2)(P[np.abs(a - b) < .016, i]) for b in bins])
        cx, cz = mid(0), mid(2); u = me.uv_layers[0].data
        for l in me.loops:
            i = l.vertex_index; th = abs(math.atan2(P[i, 0] - np.interp(a[i], bins, cx), P[i, 2] - np.interp(a[i], bins, cz))) / math.pi
            u[l.index].uv = (.02 + .96 * th, 1 - min(1, max(0, (a[i] - GEO['arm0']) / (GEO['arm1'] - GEO['arm0']))))
        return me

    # ------------------------------------------------------------------ pelle: pesi in funzione della posizione
    JOINTS = ['hip', 'body', 'head', 'armL', 'elbowL', 'armR', 'elbowR', 'legL', 'kneeL', 'skateL', 'legR', 'kneeR', 'skateR']
    SHY, SHZ, ELY, ELZ, HNY, HNZ = .120, .262, .257, .246, .425, .240       # spalla, gomito, mano
    HIPZ, KNZ, ANZ, LEGY = -.075, -.240, -.390, .0605

    def weights(kind, P):
        y, z = P[:, 1], P[:, 2]; a = np.abs(y); W = np.zeros((len(P), len(JOINTS))); J = JOINTS.index
        L = y > 0
        if kind == 'head': W[:, J('head')] = 1
        elif kind in ('body', 'sleeve'):
            arm = ss(.08, .165, a) * np.maximum(ss(.13, .20, z), ss(.138, .165, a)); f = ss(ELY - .030, ELY + .030, a)
            hip = ss(.09, -.03, z) * (1 - arm)
            for s, g in (('L', L), ('R', ~L)):
                W[:, J('arm' + s)] = arm * (1 - f) * g; W[:, J('elbow' + s)] = arm * f * g
            W[:, J('hip')] = hip; W[:, J('body')] = 1 - arm - hip
        elif kind == 'glove':
            W[:, J('elbowL')] = L; W[:, J('elbowR')] = ~L
        elif kind == 'skate':
            W[:, J('skateL')] = L; W[:, J('skateR')] = ~L
        elif kind == 'sock':
            f = ss(-.345, -.382, z) * .6
            for s, g in (('L', L), ('R', ~L)): W[:, J('knee' + s)] = (1 - f) * g; W[:, J('skate' + s)] = f * g
        elif kind == 'pants':
            l = ss(-.018, .018, y); th = ss(-.03, -.12, z); k = ss(KNZ + .032, KNZ - .032, z)
            for s, q in (('L', l), ('R', 1 - l)):
                W[:, J('leg' + s)] = q * th * (1 - k); W[:, J('knee' + s)] = q * th * k
            W[:, J('hip')] = 1 - th
        return W

    # ------------------------------------------------------------------ dal modello al gioco: davanti -Z, alto +Y, metri.
    # Altezze a tratti sui perni di createSkater (index.html): caviglia, ginocchio, anca, spalla; larghezze x 2,12
    KZ, KY = (-.4895, ANZ, KNZ, HIPZ, SHZ, .5), (.004, .2175, .50, .85, 1.56, 1.56 + (.5 - SHZ) * 2.05)
    def game(P):
        P = np.asarray(P, float).reshape(-1, 3); w = np.where(P[:, 2] > .33, 2.05, 2.12)
        w = np.interp(P[:, 2], (.33, .36), (2.12, 2.05))
        return np.c_[-P[:, 1] * w, np.interp(P[:, 2], KZ, KY), -(P[:, 0] + .012) * 2.05]

    def frame(p, q=None):
        """matrice di legame di un perno: con le braccia a T l'asse -Y del perno va lungo l'arto"""
        p = game(p)[0]; R = np.eye(3)
        if q is not None:
            y = p - game(q)[0]; y /= np.linalg.norm(y); z = np.array([0, 0, 1.]); z -= y * (z @ y); z /= np.linalg.norm(z)
            R = np.c_[np.cross(y, z), y, z]
        M = np.eye(4); M[:3, :3] = R; M[:3, 3] = p
        return M
    bind = {'hip': frame((-.012, 0, 0)), 'body': frame((-.012, 0, 0)), 'head': frame((-.012, 0, 0))}
    for n, h in (('hip', .88), ('body', .98), ('head', 1.70)): bind[n][:3, 3] = (0, h, 0)
    for s, g in (('L', 1), ('R', -1)):
        sh, el, hn = (-.014, g * SHY, SHZ), (-.012, g * ELY, ELZ), (-.006, g * HNY, HNZ)
        bind['arm' + s] = frame(sh, el); bind['elbow' + s] = frame(el, hn)
        for n, z in (('leg', HIPZ), ('knee', KNZ), ('skate', ANZ)): bind[n + s] = frame((-.012, g * LEGY, z))

    # ------------------------------------------------------------------ montaggio dei due livelli
    N = {'hi': dict(pants=6500, body=7500, sleeve=2600, shell=9500, glove=3000, skate=3000, frame=900, wheel=160),
         'lo': dict(pants=1700, body=1900, sleeve=700, shell=1700, glove=600, skate=700, frame=200, wheel=50)}
    parts, jerseys = {}, {}
    for lod, n in N.items():
        L = []
        def add(name, mat, kind, me): L.append((name, mat, kind, me))
        def gear(name, k, tris, mat, kind, me=None):
            me = reduce(me.copy() if me else to_mesh(weld(k), name), tris); slot_uv(me, k); add(name, mat, kind, me)
        jersey = jersey_mesh(n['body'] + 2 * n['sleeve']); jerseys[lod] = jersey
        add('Jersey_Body', 'body', 'body', body_mesh(jersey))
        for s, i in (('L', 1), ('R', 2)): add('Sleeve_' + s, 'sleeve', 'sleeve', sleeve_mesh(jersey, i))
        for s, b in zip('LR', build_socks(lod)): add('Sock_' + s, 'gear', 'sock', b)
        gear('Pants', 0, n['pants'], 'pants', 'pants')
        for s, k in (('L', 5), ('R', 7)): gear('Glove_' + s, k, n['glove'], 'glove', 'glove')
        for s, k in (('R', 6), ('L', 8)): gear('Skate_' + s, k, n['skate'], 'gear', 'skate')
        for s, k in (('R', 9), ('L', 11)): gear('Frame_' + s, k, n['frame'], 'gear', 'skate')
        for i, k in enumerate((14, 18, 17, 15)): gear(f'Wheel_L{i + 1}', k, n['wheel'], 'gear', 'skate')
        gear('Helmet', 2, n['shell'], 'helmet', 'head', shell)
        a, b = build_cage(lod); add('Cage', 'steel', 'head', a); add('Cage_Cup', 'pad', 'head', b)
        a, b = build_visor(lod); add('Visor', 'visor', 'head', a); add('Visor_Edge', 'steel', 'head', b)
        add('Strap', 'strap', 'head', build_strap(lod))
        parts[lod] = L

    # guanti: nel modello la mano è quasi aperta; le dita si chiudono attorno alla stecca. Sistema del perno del gomito
    # (mano verso -Y, pollice verso -Z): l'asta passa per GRIP, parallela a Z
    GRIP = {'L': (.070, -.325, -.055), 'R': (-.070, -.325, .010)}
    def warp(kind, P):
        G = game(P)
        if kind != 'glove': return G
        for s, k in (('L', P[:, 1] > 0), ('R', P[:, 1] <= 0)):
            if not k.any(): continue
            M = bind['elbow' + s]; q = (np.linalg.inv(M) @ np.c_[G[k], np.ones(k.sum())].T).T[:, :3]
            g = 1 if s == 'L' else -1; x, y = q[:, 0] * g, q[:, 1]; xc, y0 = GRIP[s][0] * g, GRIP[s][1]
            f = y < y0; ang = (y0 - y[f]) / .078; r = np.maximum(xc - x[f], .013)
            x[f], y[f] = xc - r * np.cos(ang), y0 - r * np.sin(ang)
            G[k] = (M @ np.c_[x * g, y, q[:, 2], np.ones(len(q))].T).T[:, :3]
        return G

    def dense_normals(k, kind, me, times):
        """normali della mesh originale, mediate fra vicini: la forma ridotta resta liscia sotto la luce"""
        P = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3); me.calc_loop_triangles()
        T = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', T); T = T.reshape(-1, 3)
        E = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', E); E = E.reshape(-1, 2)
        G = warp(kind, P); fn = np.cross(G[T[:, 1]] - G[T[:, 0]], G[T[:, 2]] - G[T[:, 0]]); n = len(P)
        add = lambda i, w: np.stack([np.bincount(i, w[:, j], n) for j in range(3)], 1)
        N_ = sum(add(T[:, j], fn) for j in range(3)); N_ /= np.linalg.norm(N_, axis=1)[:, None] + 1e-12
        for _ in range(times):
            N_ = N_ + add(E[:, 0], N_[E[:, 1]]) + add(E[:, 1], N_[E[:, 0]]); N_ /= np.linalg.norm(N_, axis=1)[:, None] + 1e-12
        step = max(1, n // 40000); keep = np.arange(0, n, step); t = KDTree(len(keep))
        for i, j in enumerate(keep): t.insert(G[j], i)
        t.balance()
        return t, N_[keep]

    def arrays(me, kind, dense=None):
        """vertici per (posizione, uv), normali lisce sulla mesh saldata"""
        nl = len(me.loops); vi = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', vi)
        uv = np.empty(nl * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
        P = np.array([v.co[:] for v in me.vertices]); me.calc_loop_triangles()
        T = np.array([t.loops[:] for t in me.loop_triangles])
        key, first, inv = np.unique(np.c_[vi, np.round(uv * 65535).astype(np.int64)], axis=0, return_index=True, return_inverse=True)
        inv = inv.reshape(-1); v = vi[first]; G = warp(kind, P); F = vi[T]
        fn = np.cross(G[F[:, 1]] - G[F[:, 0]], G[F[:, 2]] - G[F[:, 0]]); NV = np.zeros_like(G)
        for j in range(3): np.add.at(NV, F[:, j], fn)
        NV /= np.linalg.norm(NV, axis=1)[:, None] + 1e-12
        if dense:
            t, DN = dense
            for i in range(len(G)):
                for _, j, _ in t.find_n(G[i], 6):            # la prima che guarda dalla stessa parte (pareti sottili)
                    if DN[j] @ NV[i] > .5: NV[i] = DN[j]; break
        return P[v], G[v], NV[v], uv[first], inv[T]

    LO, HI = np.array([-1.1, 0., -.5]), np.array([1.1, 2.2, .5])
    # testa: unità MakeHuman (volto +X, raggio 1) -> modello
    HEAD = dict(scale=[.0575, .0575, .0575], origin=[.0275, 0, .4085])
    out = {'joints': JOINTS, 'bind': [[round(float(x), 5) for x in bind[j].T.ravel()] for j in JOINTS], 'range': [LO.tolist(), HI.tolist()], 'lods': {},
           'grip': GRIP, **json.load(open(os.path.join(cache, 'kits.json')))}
    ho = game(HEAD['origin'])[0]; out['head'] = {'scale': round(.0575 * 2.05, 5), 'pos': [round(float(x), 5) for x in ho]}
    DENSE = {'Pants': 0, 'Glove_L': 5, 'Glove_R': 7, 'Skate_R': 6, 'Skate_L': 8}
    dense = {n: dense_normals(k, {'P': 'pants', 'G': 'glove', 'S': 'skate'}[n[0]], to_mesh(weld(k), n), 4) for n, k in DENSE.items()}
    dense['Helmet'] = dense_normals(2, 'head', shell, 30)
    for lod, L in parts.items():
        j = dense_normals(1, 'body', jerseys[lod], 0)
        for n in ('Jersey_Body', 'Sleeve_L', 'Sleeve_R'): dense[n] = j
        out['lods'][lod] = {}; tot = 0
        for name, mat, kind, me in L:
            P, G, NN, uv, T = arrays(me, kind, dense.get(name)); W = weights(kind, P)
            idx = np.argsort(-W, axis=1)[:, :4]; w = np.take_along_axis(W, idx, 1); w /= w.sum(1)[:, None]
            q = np.round(w * 255).astype(int); q[:, 0] += 255 - q.sum(1)
            assert len(P) < 65536 and (G >= LO).all() and (G <= HI).all(), name
            out['lods'][lod][name] = {'mat': mat, 'n': len(P), 'pos': b64(np.round((G - LO) / (HI - LO) * 65535 - 32768).astype(np.int16)),
                                      'nrm': b64(np.round(NN * 127).astype(np.int8)), 'uv': b64(np.round(np.clip(uv, 0, 1) * 65535).astype(np.uint16)),
                                      'si': b64(idx.astype(np.uint8)), 'sw': b64(q.astype(np.uint8)), 'index': b64(T.astype(np.uint16))}
            tot += len(T)
        if lod == 'hi': print('PLAYER3D stoffa: larghezza usata', round(max(q[0] for q in stretch), 3), 'altezza', round(min(q[1] for q in stretch), 3), round(max(q[1] for q in stretch), 3))
        print('PLAYER3D', lod, tot, 'triangoli', {p[0]: len(p[3].loop_triangles) for p in L})
    js = ('// GENERATO da tools/generate_player3d.py: non modificare a mano.\n// Uso: src/game/Player3D.js\n'
          'window.HIL_PLAYER3D_DATA = ' + json.dumps(out, separators=(',', ':')) + ';\n')
    with open(os.path.join(root, 'src', 'game', 'Player3DModel.js'), 'w', encoding='utf-8', newline='\n') as f: f.write(js)

    def save(arr, name, color):
        a = arr if arr.ndim == 3 else np.repeat(arr[..., None], 3, 2)
        im = bpy.data.images.new(name, AW, AH, alpha=False); im.colorspace_settings.name = color
        im.pixels = np.concatenate([a, np.ones(a.shape[:2] + (1,))], 2)[::-1].astype(np.float32).ravel()
        im.filepath_raw = os.path.join(cache, name + '.png'); im.file_format = 'PNG'; im.save()
        return im
    save(atlas, 'gear', 'sRGB'); save(amask, 'gear_mask', 'Non-Color')

    # ------------------------------------------------------------------ GLB per Blender: colori di Tripo sull'attrezzatura
    view = atlas.copy()
    for k, tint in ((0, (.012, .02, .09)), (5, (.01, .03, .2)), (7, (.01, .03, .2)), (2, (.85, .85, .85))):
        x, y, s = SLOT[k]; c = view[y:y + s, x:x + s]; m = amask[y:y + s, x:x + s, None]
        view[y:y + s, x:x + s] = c * (1 - m) + srgb(np.clip(lin(c) * 1.6 * np.array(tint), 0, 1)) * m
    gimg = save(view, 'gear_view', 'sRGB')

    def material(name, col, rough=.6, metal=0., img=None, alpha=1.):
        m = bpy.data.materials.new(name); m.use_nodes = True; b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
        b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
        if img:
            t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img; m.node_tree.links.new(t.outputs[0], b.inputs['Base Color'])
        if alpha < 1: b.inputs['Alpha'].default_value = alpha; m.surface_render_method = 'BLENDED'
        return m
    g = material('Gear', (1, 1, 1), .6, 0, gimg)
    skin = material('Head_Skin', (1, 1, 1), .6, 0, bpy.data.images.load(os.path.join(cache, 'heads', 'm_cau_y1.jpg')))
    M = {'body': material('Jersey_Body', (.8,) * 3, .74), 'sleeve': material('Jersey_Sleeve', (.8,) * 3, .74), 'pants': g, 'glove': g, 'gear': g, 'helmet': g,
         'steel': material('Steel', (.03, .03, .035), .35, .6), 'pad': material('Pad', (.012,) * 3, .8), 'strap': material('Strap', (.8,) * 3, .8),
         'visor': material('Visor', (.9, .95, 1), .04, 0, None, .16)}
    objs = {}
    for name, mat, kind, me in parts['hi']:
        me = me.copy(); me.name = name; me.materials.clear(); me.materials.append(M[mat])
        for p in me.polygons: p.use_smooth = True; p.material_index = 0
        o = bpy.data.objects.new('P_' + name, me); bpy.context.scene.collection.objects.link(o); objs[name] = o
    hd = json.loads(open(os.path.join(root, 'src', 'game', 'Player3DHeads.js'), encoding='utf-8').read().split('window.HIL_PLAYER3D_HEADS = ', 1)[1].rstrip().rstrip(';'))
    raw = lambda s, t: np.frombuffer(base64.b64decode(s), t)
    H = raw(hd['variants'][0]['pos'], np.int16).reshape(-1, 3) / 32767 * hd['posRange']
    H = np.c_[H[:, 0], -H[:, 2], H[:, 1]] * HEAD['scale'] + HEAD['origin']
    F = raw(hd['index'], np.uint16).reshape(-1, 3); HU = raw(hd['uv'], np.uint16).reshape(-1, 2) / 65535
    me = bpy.data.meshes.new('Head'); me.from_pydata(H.tolist(), [], F.tolist()); u = me.uv_layers.new(name='UVMap').data
    for l in me.loops: u[l.index].uv = HU[l.vertex_index]
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    me.materials.append(skin); o = bpy.data.objects.new('P_Head', me); bpy.context.scene.collection.objects.link(o); objs['Head'] = o
    print('PLAYER3D testa: x', H[:, 0].min(), H[:, 0].max(), 'y', H[:, 1].max(), 'z', H[:, 2].min(), H[:, 2].max())
    for o in src.values(): bpy.data.objects.remove(o)
    for n, o in objs.items(): o.name = n
    only = {'cage': {'Visor', 'Visor_Edge'}, 'visor': {'Cage', 'Cage_Cup'}}
    for v in ('cage', 'visor', 'head'):
        for n, o in objs.items(): o.select_set(n == 'Head' if v == 'head' else n not in only[v])
        bpy.context.view_layer.objects.active = objs['Head']
        bpy.ops.export_scene.gltf(filepath=os.path.join(root, 'models', f'player_{v}.glb'), export_format='GLB', use_selection=True,
                                  export_image_format='JPEG', export_jpeg_quality=92, export_animations=False)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(cache, 'player3d.blend'))


if __name__ == '__main__':
    inside(sys.argv[sys.argv.index('--') + 1]) if '--' in sys.argv and IN_BLENDER else outside()
