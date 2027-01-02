"""Portiere, arbitro e seconda versione del giocatore: stesso procedimento del giocatore (tools/generate_player3d.py).

Sorgenti:
  models/goalie_tripo_textured.glb, models/referee_tripo_textured.glb   generati con Tripo dalle foto
  models/player_2_tripo_textured.glb   secondo giocatore: maniche tirate su, avambracci nudi, calze fasciate col nastro
  models/referee_w_tripo_textured.glb  arbitra: coda di cavallo, maglia fuori dai pantaloni; visiera, cinturino e coda sono quelli di Tripo
  models/player_w_tripo_textured.glb   giocatrice: griglia, coda di cavallo, pantaloni lunghi fasciati col nastro sugli stinchi
  models/player_tripo_textured.glb     i pattini in linea del giocatore, al posto di quelli da ghiaccio del portiere; la griglia
                                       del casco, ritagliata dalla mesh, per il secondo giocatore
  src/game/Player3DModel.js            la visiera (nelle foto non c'è): la stessa del primo giocatore
  src/game/Player3DHeads.js            le teste (tools/generate_player3d.py)
Uscite, per ciascuno (NOME = goalie | referee; per player_2: src/game/Player3D2Model.js, assets/player3d2/; per player_w:
src/game/Player3DWModel.js, assets/player3dw/; per referee_w: src/game/Referee3DWModel.js, assets/referee3dw/; divise di assets/player3d/kits):
  src/game/Goalie3DModel.js, src/game/Referee3DModel.js    geometrie, due livelli di dettaglio, pelle sui perni
  assets/NOME3d/gear.jpg, gear_mask.png, kits/*.jpg        attrezzatura e divise
  models/NOME.glb                      modello completo, posa a T
  models/NOME.blend                    file Blender con le immagini dentro
Uso (dalla cartella del progetto):
  python tools/generate_characters3d.py . [--only goalie|referee|referee_w|player_2|player_w] [--blender PERCORSO] [--no-blend]
Richiede numpy, Pillow e Blender 5. Prima va lanciato tools/generate_player3d.py (teste e pelli).
"""
import sys, os, json, math, base64

IN_BLENDER = 'bpy' in sys.modules or os.path.basename(sys.executable).lower().startswith('blender')
CACHE_REL = os.path.join('tools', '.cache', 'characters3d')
b64 = lambda a: base64.b64encode(a.tobytes()).decode('ascii')

# Sistema dei modelli: davanti +X, sinistra +Y, alto +Z. Per ogni personaggio:
#   turn, mid     rotazione (gradi) e y del centro da correggere nel modello di Tripo
#   xc            x dell'asse del corpo (z = 0 nel gioco)
#   KZ, KY        quote del modello -> quote del gioco (perni di createSkater, index.html)
#   sh, el, hn    spalla, gomito, mano: (x, |y|, z); hip, knee, ankle: (|y|, z)
#   rest          perni del gioco a riposo: hip, body, head (quota), anca (x, y), ginocchio, pattino (quote)
#   cut           giro manica: |y| e quota da cui parte;  arm: dove il peso passa al braccio
#   geo           stesura della stoffa (vedi tools/generate_kit_textures.py)
CFG = {
    'goalie': dict(
        turn=5, mid=.017, xc=-.025, KZ=(-.487, -.225, -.065, .255, .5), KY=(.004, .50, .85, 1.56, 2.062),
        sh=(-.038, .146, .262), el=(-.035, .269, .248), hn=(-.033, .360, .243), hip=(.068, -.065), knee=(.0985, -.225), ankle=(.134, -.4204),
        rest=dict(hip=.88, body=.98, head=1.70, leg=(.128, .85), knee=.50, skate=.13), cut=(.141, .165), arm=(.10, .185, .158),
        geo=dict(half=.43, bottom=.90, collar=1.75, top=1.90, arm0=.13, arm1=.352, wide=1.16), jersey=(2, 6), label=(.065, .115, .045),
        kits=('cittadella_1', 'cittadella_2', 'cittadella_3'), nose=(.056, .386)),
    'referee': dict(
        turn=0, mid=0, xc=-.008, KZ=(-.490, -.398, -.22, -.06, .27, .5), KY=(.004, .2175, .55, .85, 1.56, 2.0315),
        sh=(-.010, .125, .272), el=(-.004, .2736, .266), hn=(.022, .400, .280), hip=(.0605, -.06), knee=(.0835, -.22), ankle=(.094, -.398),
        rest=dict(hip=.88, body=.98, head=1.66, leg=(.128, .85), knee=.55, skate=.2175), cut=(.1335, .21), arm=(.085, .165, .138),
        geo=dict(half=.36, bottom=1.065, collar=1.725, top=1.84, arm0=.125, arm1=.366, wide=1.15), jersey=(1, 6, 10), label=None,
        kits=('referee_italia', 'referee_spain', 'referee_france', 'referee_international'), nose=(.0745, .3775)),
    'referee_w': dict(
        turn=0, mid=0, xc=.003, KZ=(-.500, -.405, -.215, -.055, .270, .5), KY=(.004, .2175, .55, .85, 1.56, 2.0315),
        sh=(-.004, .116, .270), el=(.027, .240, .258), hn=(.078, .356, .268), hip=(.0605, -.055), knee=(.074, -.215), ankle=(.083, -.405),
        rest=dict(hip=.88, body=.98, head=1.66, leg=(.128, .85), knee=.55, skate=.2175), cut=(.122, .195), arm=(.076, .156, .130),
        geo=dict(half=.36, bottom=.905, collar=1.725, top=1.84, arm0=.116, arm1=.352, wide=1.15), jersey=(0, 4, 5), label=None,
        kits=('referee_italia', 'referee_spain', 'referee_france', 'referee_international'), nose=(.0766, .3914)),
    'player_2': dict(
        turn=0, mid=0, xc=-.018, KZ=(-.490, -.395, -.205, -.065, .270, .5), KY=(.004, .2175, .50, .85, 1.56, 2.0315),
        sh=(-.024, .12, .268), el=(-.008, .241, .243), hn=(.058, .365, .230), hip=(.0605, -.065), knee=(.066, -.205), ankle=(.065, -.395),
        rest=dict(hip=.88, body=.98, head=1.70, leg=(.128, .85), knee=.50, skate=.2175), cut=(.128, .19), arm=(.078, .160, .136),
        geo=dict(half=.40, bottom=.935, collar=1.72, top=1.85, arm0=.110, arm1=.290, wide=1.0), jersey=(1, 5, 8), label=None,
        kits=('cittadella_1',), nose=None),
    'player_w': dict(
        turn=0, mid=0, xc=.006, KZ=(-.500, -.405, -.200, -.055, .270, .5), KY=(.004, .2175, .50, .85, 1.56, 2.0315),
        sh=(-.002, .12, .268), el=(.007, .241, .262), hn=(.046, .368, .284), hip=(.0605, -.055), knee=(.074, -.200), ankle=(.0965, -.405),
        rest=dict(hip=.88, body=.98, head=1.70, leg=(.128, .85), knee=.50, skate=.2175), cut=(.128, .19), arm=(.078, .160, .136),
        geo=dict(half=.40, bottom=.865, collar=1.72, top=1.85, arm0=.110, arm1=.330, wide=1.0), jersey=(0, 3, 4), label=None,
        kits=('cittadella_1',), nose=None),
}
JSNAME = {'goalie': 'Goalie3D', 'referee': 'Referee3D', 'player_2': 'Player3D2', 'player_w': 'Player3DW', 'referee_w': 'Referee3DW'}
ASSETS = {'goalie': 'goalie3d', 'referee': 'referee3d', 'player_2': 'player3d2', 'player_w': 'player3dw', 'referee_w': 'referee3dw'}
# arte del portiere: riquadri (x, y, larghezza, altezza) in un'immagine 2048x1024 disegnata dal gioco (src/game/Goalie3D.js)
ART = dict(size=(2048, 1024), mask=(0, 0, 1024, 512), cuff=(0, 512, 298, 512), blocker=(298, 512, 298, 512), padL=(1024, 0, 400, 1000), padR=(1424, 0, 400, 1000),
           pants=(1856, 0, 128, 128), white=(1856, 128, 128, 128), chrome=(1856, 256, 128, 128), glove=(1856, 384, 128, 128), dark=(1856, 512, 128, 128), trim=(1856, 640, 128, 128))


def outside():
    import argparse, subprocess
    p = argparse.ArgumentParser()
    p.add_argument('root'); p.add_argument('--only', choices=sorted(CFG)); p.add_argument('--no-blend', action='store_true')
    p.add_argument('--blender', default=r'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe')
    o = p.parse_args()
    root = os.path.abspath(o.root); cache = os.path.join(root, CACHE_REL); os.makedirs(cache, exist_ok=True)
    sys.path.insert(0, os.path.join(root, 'tools')); sys.dont_write_bytecode = True
    import numpy as np
    from PIL import Image
    import generate_kit_textures as K
    names = [o.only] if o.only else sorted(CFG)
    col = lambda c: '#%02x%02x%02x' % tuple(int(x) for x in c)
    heads = json.loads(open(os.path.join(root, 'src', 'game', 'Player3DHeads.js'), encoding='utf-8').read().split('window.HIL_PLAYER3D_HEADS = ', 1)[1].rstrip().rstrip(';'))
    tone = {}                                                     # colore medio delle guance di ogni testa: serve alle mani dell'arbitro
    for v in heads['variants']:
        f = os.path.join(root, 'tools', '.cache', 'player3d', 'heads', v['id'] + '.jpg')
        if not os.path.exists(f): sys.exit('Manca ' + f + ': lanciare prima tools/generate_player3d.py')
        raw = lambda s, t: np.frombuffer(base64.b64decode(s), t)
        P = raw(v['pos'], np.int16).reshape(-1, 3) / 32767 * heads['posRange']; uv = raw(heads['uv'], np.uint16).reshape(-1, 2) / 65535
        k = (P[:, 0] > .45) & (np.abs(np.abs(P[:, 2]) - .42) < .14) & (P[:, 1] > -.62) & (P[:, 1] < -.2)
        im = np.array(Image.open(f).convert('RGB')); h, w = im.shape[:2]
        tone[v['id']] = col(np.median(im[((1 - uv[k, 1]) * (h - 1)).astype(int), (uv[k, 0] * (w - 1)).astype(int)], 0))
    json.dump(tone, open(os.path.join(cache, 'tones.json'), 'w'))
    run, plain = [], dict(K.GEO)
    for n in names:
        out = os.path.join(root, 'assets', ASSETS[n]); os.makedirs(out, exist_ok=True)
        if n in ('player_2', 'player_w'): out = os.path.join(cache, n)           # nel gioco usa le divise del giocatore: questa serve solo al file Blender
        os.makedirs(os.path.join(out, 'kits'), exist_ok=True)
        K.GEO.clear(); K.GEO.update(plain); K.GEO.update(CFG[n]['geo'] if n not in ('player_2', 'player_w') else {k: v for k, v in CFG[n]['geo'].items() if k[:3] != 'arm'})
        for k in CFG[n]['kits']: K.write(root, os.path.join(out, 'kits'), k, 'jpg')
        json.dump({k: {'num': col(K.KITS[k]['num']), 'edge': col(K.KITS[k]['edge'])} for k in CFG[n]['kits']}, open(os.path.join(cache, n + '_kits.json'), 'w'))
        log = open(os.path.join(cache, n + '.log'), 'w', encoding='utf-8')
        run.append((n, log, subprocess.Popen([o.blender, '--background', '--factory-startup', '--python-exit-code', '3', '--python', os.path.abspath(__file__), '--', root, n, '0' if o.no_blend else '1'], stdout=log, stderr=log)))
    bad = False
    for n, log, r in run:
        r.wait(); log.close(); t = open(log.name, encoding='utf-8', errors='replace').read()
        print('\n'.join(l for l in t.splitlines() if l.startswith('C3D')))
        if r.returncode: bad = True; print(t[-3000:]); continue
        out = os.path.join(root, 'assets', ASSETS[n])
        im = Image.open(os.path.join(cache, n + '_gear.png')).convert('RGB'); im.save(os.path.join(out, 'gear.jpg'), quality=88, optimize=True)
        Image.open(os.path.join(cache, n + '_gear_mask.png')).convert('L').resize((im.width // 2, im.height // 2), Image.BOX).save(os.path.join(out, 'gear_mask.png'), optimize=True)
    if bad: sys.exit('Blender: errore')


# =====================================================================================================
def inside(root, who, blend):
    import bpy, bmesh
    import numpy as np
    from mathutils import Matrix
    from mathutils.kdtree import KDTree
    C = CFG[who]; cache = os.path.join(root, CACHE_REL); XC = C['xc']; GEO = C['geo']; GOALIE = who == 'goalie'; WOMAN = who == 'player_w'; SKATER = who == 'player_2' or WOMAN; REFW = who == 'referee_w'
    ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)

    def load(f):
        old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(root, 'models', f))
        return {int(o.name.split('_')[2].split('.')[0]): o for o in bpy.data.objects if o not in old and o.type == 'MESH'}
    src = load(who + '_tripo_textured.glb')
    fix = Matrix.Rotation(math.radians(C['turn']), 4, 'Z') @ Matrix.Translation((0, -C['mid'], 0))
    for o in src.values(): o.matrix_world = fix @ o.matrix_world
    if GOALIE:
        for k, o in load('player_tripo_textured.glb').items(): src[100 + k] = o     # 100+: parti del giocatore
    if SKATER and not WOMAN: src[102] = load('player_tripo_textured.glb')[2]       # casco del primo giocatore: serve la griglia
    bpy.context.view_layer.update()

    # ------------------------------------------------------------------ quote e perni
    KZ, KY = C['KZ'], C['KY']
    def game(P):
        P = np.asarray(P, float).reshape(-1, 3)
        x = P[:, 1] * np.interp(P[:, 2], (.33, .36), (2.12, 2.05))
        if SKATER: x = x + np.sign(P[:, 1]) * np.interp(np.abs(P[:, 1]), (.12, .297), (0, .054)) * (P[:, 2] > .1)     # braccia lunghe come quelle del primo giocatore
        if REFW: x = x + np.sign(P[:, 1]) * np.interp(np.abs(P[:, 1]), (.116, .240), (0, .048)) * (P[:, 2] > .15)     # braccia lunghe come quelle dell'arbitro
        return np.c_[-x, np.interp(P[:, 2], KZ, KY), -(P[:, 0] - XC) * 2.05]
    def ungame(G):
        G = np.asarray(G, float); z = np.interp(G[:, 1], KY, KZ)
        z = np.where(G[:, 1] < KY[0], KZ[0] + (G[:, 1] - KY[0]) * (KZ[1] - KZ[0]) / (KY[1] - KY[0]), z)
        return np.c_[-G[:, 2] / 2.05 + XC, -G[:, 0] / np.interp(z, (.33, .36), (2.12, 2.05)), z]
    def frame(p, q=None):
        """matrice di legame: l'asse -Y del perno va lungo l'arto (braccia a T, gambe divaricate)"""
        p = game(p)[0]; R = np.eye(3)
        if q is not None:
            y = p - game(q)[0]; y /= np.linalg.norm(y); z = np.array([0, 0, 1.]); z -= y * (z @ y); z /= np.linalg.norm(z)
            R = np.c_[np.cross(y, z), y, z]
        M = np.eye(4); M[:3, :3] = R; M[:3, 3] = p
        return M
    JOINTS = ['hip', 'body', 'head', 'armL', 'elbowL', 'armR', 'elbowR', 'legL', 'kneeL', 'skateL', 'legR', 'kneeR', 'skateR', 'handL', 'handR'][:13 if SKATER else 15]
    J = JOINTS.index; bind = {}; r = C['rest']
    for n in ('hip', 'body', 'head'): bind[n] = np.eye(4); bind[n][1, 3] = r[n]
    for s, g in (('L', 1), ('R', -1)):
        a, b, c = (np.array([q[0], g * q[1], q[2]]) for q in (C['sh'], C['el'], C['hn']))
        bind['arm' + s], bind['elbow' + s], bind['hand' + s] = frame(a, b), frame(b, c), frame(c, c + (c - b))
        a, b, c = (np.array([XC, g * q[0], q[1]]) for q in (C['hip'], C['knee'], C['ankle']))
        bind['leg' + s], bind['knee' + s], bind['skate' + s] = frame(a, b), frame(b, c), frame(c, c + (c - b))
    dist = lambda a, b: float(np.linalg.norm(bind[a][:3, 3] - bind[b][:3, 3]))
    print('C3D', who, 'arti: braccio %.3f avambraccio %.3f coscia %.3f stinco %.3f' % (dist('armL', 'elbowL'), dist('elbowL', 'handL'), dist('legL', 'kneeL'), dist('kneeL', 'skateL')))
    if GOALIE:                                                    # pattini del giocatore, dritti sotto la gamba raddrizzata
        PZ, PK = (-.4895, -.39, -.24), (.004, .2175, .50)
        for s, g, ids, mx in (('L', 1, (8, 11, 14, 15, 17, 18), -.010), ('R', -1, (6, 9), -.029)):
            M = bind['skate' + s]; rest = np.array([-g * r['leg'][0], r['skate'], 0])
            for k in ids:
                o = src[100 + k]; P = np.array([(o.matrix_world @ v.co)[:] for v in o.data.vertices])
                G = np.c_[-(P[:, 1] - g * .084) * 2.12 - g * r['leg'][0], np.interp(P[:, 2], PZ, PK) * .93, -(P[:, 0] - mx) * 2.05 * .93 + (.042 if g > 0 else .085)]
                Q = ungame((M[:3, :3] @ (G - rest).T).T + M[:3, 3]); o.matrix_world = Matrix.Identity(4)
                o.data.vertices.foreach_set('co', Q.ravel()); o.data.update()

    # ------------------------------------------------------------------ immagini e atlante
    AW = 2048
    if GOALIE:
        AH, SLOT = 2048, {0: (0, 0, 1024), 1: (1024, 0, 1024), 4: (0, 1024, 512), 3: (512, 1024, 512), 8: (1024, 1024, 512), 5: (1536, 1024, 512), 106: (0, 1536, 512), 108: (512, 1536, 512),
                          109: (1024, 1536, 256), 111: (1280, 1536, 256), 114: (1024, 1792, 128), 118: (1152, 1792, 128), 117: (1280, 1792, 128), 115: (1408, 1792, 128)}
        FLAT = (1600, 1900)                                       # tinta piatta che prende il colore della squadra
        FREE = (1700, 1700)                                       # zona scura e vuota
    elif WOMAN:
        AH, SLOT = 1536, {k: (i % 4 * 512, i // 4 * 512, 512) for i, k in enumerate((1, 2, 14, 15, 5, 6, 7, 8, 10, 9))}; SLOT.update({13: (1024, 1024, 256), 16: (1280, 1024, 256)})
        FREE = (1800, 1420)
    elif SKATER:
        AH, SLOT = 1536, {0: (0, 0, 1024), 2: (1024, 0, 512), 3: (1536, 0, 512), 4: (1024, 512, 512), 9: (1536, 512, 512), 6: (0, 1024, 512), 5: (512, 1024, 512), 8: (1024, 1024, 512), 10: (1536, 1024, 256), 11: (1792, 1024, 256)}
        FREE = (1800, 1420)
    elif REFW:
        AH, SLOT = 1536, {1: (0, 0, 1024), 2: (1024, 0, 1024), 3: (0, 1024, 512), 6: (512, 1024, 512), 7: (1024, 1024, 512), 9: (1536, 1024, 256), 10: (1792, 1024, 256), 8: (1536, 1280, 256)}
        FREE = (1900, 1420)
    else:
        AH, SLOT = 1536, {0: (0, 0, 1024), 2: (1024, 0, 1024), 3: (0, 1024, 512), 5: (512, 1024, 512), 4: (1024, 1024, 512), 8: (1536, 1024, 256), 9: (1792, 1024, 256)}
        FREE = (1800, 1420)
    atlas = np.full((AH, AW, 3), .1, np.float32); amask = np.zeros((AH, AW), np.float32); IMG = {}
    def image(k):
        if k not in IMG:
            im = next(n.image for n in src[k].data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE')
            IMG[k] = np.array(im.pixels[:], np.float32).reshape(im.size[1], im.size[0], 4)[::-1, :, :3].copy()
        return IMG[k]
    lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
    srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055)
    def neutral(img, mask, soft=1):                               # soft < 1: stoffa nera, dove i riflessi conterebbero troppo
        l = lin(img) @ np.array([.2126, .7152, .0722]); med = np.median(l[mask > .5]); d = srgb(np.clip((l / max(med, 1e-4)) ** soft, 0, 1.6) / 1.6)
        return img * (1 - mask[..., None]) + d[..., None] * mask[..., None]
    def put(k, img, mask=None):
        x, y, s = SLOT[k]; iy = ((np.arange(s) + .5) * img.shape[0] / s).astype(int); ix = ((np.arange(s) + .5) * img.shape[1] / s).astype(int)
        atlas[y:y + s, x:x + s] = img[np.ix_(iy, ix)]
        if mask is not None: amask[y:y + s, x:x + s] = mask[np.ix_(iy, ix)]

    # ------------------------------------------------------------------ mesh
    def weld(k, keep=None, cuts=(), even=0):
        """keep(P, rgb, N): quali facce restano, da centro, colore medio e normale"""
        bm = bmesh.new(); bm.from_mesh(src[k].data); bm.transform(src[k].matrix_world); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
        for co, no, zone in cuts:                                 # bordi netti: prima si taglia con un piano, poi si scelgono le facce
            fs = [f for f in bm.faces if zone(f.calc_center_median())]
            bmesh.ops.bisect_plane(bm, geom=fs + list({e for f in fs for e in f.edges}) + list({v for f in fs for v in f.verts}), dist=1e-6, plane_co=co, plane_no=no)
        if keep:
            im = image(k); h, w = im.shape[:2]; uvl = bm.loops.layers.uv.active; bm.normal_update(); F = list(bm.faces)
            uv = np.array([np.mean([l[uvl].uv[:] for l in f.loops], 0) for f in F]); P = np.array([f.calc_center_median()[:] for f in F]); N = np.array([f.normal[:] for f in F])
            rgb = im[((1 - uv[:, 1]) * h).astype(int).clip(0, h - 1), (uv[:, 0] * w).astype(int).clip(0, w - 1)]
            ok = keep(P, rgb, N)
            if even:                                              # ritaglio a bordi lisci: più volte la maggioranza delle facce vicine
                bm.verts.index_update(); T = np.array([[v.index for v in f.verts] for f in F]); q = ok.astype(float); cnt = np.maximum(np.bincount(T.ravel(), minlength=len(bm.verts)), 1)
                for _ in range(even): q = (np.bincount(T.ravel(), np.repeat(q, 3), len(bm.verts)) / cnt)[T].mean(1)
                ok = q > .5
            bmesh.ops.delete(bm, geom=[f for f, t in zip(F, ok) if not t], context='FACES')
        return bm
    def crumbs(bm, least):
        """toglie i frammenti staccati con meno di least facce"""
        seen = set(); dead = []
        for f in bm.faces:
            if f in seen: continue
            st, comp = [f], [f]; seen.add(f)
            while st:
                for e in st.pop().edges:
                    for g in e.link_faces:
                        if g not in seen: seen.add(g); st.append(g); comp.append(g)
            if len(comp) < least: dead += comp
        bmesh.ops.delete(bm, geom=dead, context='FACES'); return bm
    def to_mesh(bm, name):
        me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return me
    def reduce(me, tris):
        o = bpy.data.objects.new('tmp', me); bpy.context.scene.collection.objects.link(o); n = sum(len(p.vertices) - 2 for p in me.polygons)
        if n > tris: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / n; m.use_collapse_triangulate = True
        dg = bpy.context.evaluated_depsgraph_get(); dg.update(); q = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o); return q
    def slot_uv(me, k):
        u = me.uv_layers[0].data; a = np.empty(len(u) * 2, np.float32); u.foreach_get('uv', a); a = np.clip(a.reshape(-1, 2), .002, .998)
        if k == 'flat': a = np.tile([FLAT[0] / AW, 1 - FLAT[1] / AH], (len(a), 1))
        elif k is None: a = np.tile([FREE[0] / AW, 1 - FREE[1] / AH], (len(a), 1))
        else: x, y, s = SLOT[k]; a = np.c_[(x + a[:, 0] * s) / AW, 1 - (y + (1 - a[:, 1]) * s) / AH]
        u.foreach_set('uv', a.ravel().astype(np.float32))
    def mirror(me):
        bm = bmesh.new(); bm.from_mesh(me)
        for v in bm.verts: v.co.y *= -1
        bmesh.ops.reverse_faces(bm, faces=bm.faces); return to_mesh(bm, me.name)

    class Builder:
        def __init__(s): s.v, s.f, s.uv = [], [], []
        def grid(s, P, closed=False):
            P = np.asarray(P, float); n, m = P.shape[:2]; b = len(s.v); s.v += P.reshape(-1, 3).tolist()
            s.uv += np.stack(np.meshgrid(np.linspace(0, 1, m), np.linspace(0, 1, n)), -1).reshape(-1, 2).tolist()
            s.f += [(b + i * m + j, b + i * m + (j + 1) % m, b + (i + 1) * m + (j + 1) % m, b + (i + 1) * m + j) for i in range(n - 1) for j in range(m if closed else m - 1)]
        def tube(s, path, r, sides=6, flat=None):
            path = np.asarray(path, float); t = np.gradient(path, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]
            r = np.broadcast_to(np.asarray(r, float), (len(path), 2)) if np.ndim(r) else np.full((len(path), 2), r); ref = np.asarray(flat if flat is not None else (0, 0, 1.), float); rows = []
            for p, d, q in zip(path, t, r):
                u = ref - d * (ref @ d)
                if np.linalg.norm(u) < .2: u = np.array([1., 0, 0]) - d * d[0]
                u /= np.linalg.norm(u); w = np.cross(d, u); a = np.arange(sides) / sides * 2 * math.pi
                rows.append(p + np.outer(np.cos(a), w) * q[0] + np.outer(np.sin(a), u) * q[1])
            s.grid([np.repeat(path[:1], sides, 0)] + rows + [np.repeat(path[-1:], sides, 0)], True)
        def mesh(s, name):
            me = bpy.data.meshes.new(name); me.from_pydata(s.v, [], s.f); u = me.uv_layers.new(name='UVMap').data
            for l in me.loops: u[l.index].uv = s.uv[l.vertex_index]
            bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7); bmesh.ops.triangulate(bm, faces=bm.faces)
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); return me

    # ------------------------------------------------------------------ maglia (come nel giocatore)
    CY, CZ = C['cut']
    HEM = .040 if not GOALIE and not REFW else -1                              # arbitro: sotto c'è la cintura dei pantaloni
    HCUT = [((0, 0, HEM), (0, 0, 1), lambda c: abs(c.z - HEM) < .01)]
    jd = bmesh.new()
    fabric = lambda P, c, N: (c @ np.array([.2126, .7152, .0722]) > .42) & (c.max(-1) - c.min(-1) < .16)      # secondo giocatore: la stoffa bianca della manica, non il paragomito
    if WOMAN or REFW:
        for k in C['jersey']: jd.from_mesh(to_mesh(crumbs(weld(k), 400), 'j'))
        # sotto la coda di cavallo la maglia di Tripo e' aperta: un telo teso fra i bordi, appena sotto la stoffa intorno
        back = weld(0, lambda P, c, N: (P[:, 0] < -.02) & (N[:, 0] < -.2)); Q = np.array([v.co[:] for v in back.verts]); back.free()
        ys, zs = np.linspace(-.066, .066, 34), np.linspace(.165, .352, 48); T = np.full((48, 34), np.nan)
        for i, z in enumerate(zs):
            for j, y in enumerate(ys):
                m = (np.abs(Q[:, 1] - y) < .003) & (np.abs(Q[:, 2] - z) < .003)
                if m.any(): T[i, j] = np.median(Q[m, 0])
        hole = np.isnan(T); T[hole] = np.nanmedian(T)
        for _ in range(3000): E = np.pad(T, 1, mode='edge'); T = np.where(hole, (E[:-2, 1:-1] + E[2:, 1:-1] + E[1:-1, :-2] + E[1:-1, 2:]) / 4, T)
        if REFW: hole = hole & (np.abs(ys) < .046) & (zs[:, None] < .332)      # oltre il colletto non c'e' maglia
        patch = Builder(); Y, Z = np.meshgrid(ys, zs); patch.grid(np.stack([T + .0022, Y, Z], -1)[:, ::-1]); pm = patch.mesh('patch')
        bm = bmesh.new(); bm.from_mesh(pm); bm.normal_update()
        if np.mean([f.normal.x for f in bm.faces]) > 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not hole[max(0, np.searchsorted(zs, v.co.z - 1e-5) - 2):np.searchsorted(zs, v.co.z - 1e-5) + 3, max(0, np.searchsorted(ys, v.co.y - 1e-5) - 2):np.searchsorted(ys, v.co.y - 1e-5) + 3].any()], context='VERTS')
        print('C3D telo', int(hole.sum()), 'caselle vuote', len(bm.faces), 'facce'); jd.from_mesh(to_mesh(bm, 'patch'))
    elif SKATER:
        for k in C['jersey']: jd.from_mesh(to_mesh(crumbs(weld(k, fabric if k != 1 else None), 1500), 'j'))
    else:
     for k in C['jersey']: jd.from_mesh(to_mesh(weld(k, (lambda P, c, N: P[:, 2] > HEM) if k == 1 and who == 'referee' else None, HCUT if k == 1 and who == 'referee' else ()), 'j'))
    bmesh.ops.remove_doubles(jd, verts=jd.verts, dist=2e-5); 
    if REFW:                                                      # il bordo del collo e' frastagliato dal taglio di Tripo: si liscia lungo l'orlo
        near = lambda v: v.is_boundary and v.co.z > .27 and abs(v.co.y) < .075
        for _ in range(40):
            new = {v: v.co.lerp(sum((e.other_vert(v).co for e in es), es[0].verts[0].co * 0) / 2, .5) for v in jd.verts if near(v) for es in [[e for e in v.link_edges if e.is_boundary]] if len(es) == 2}
            for v, q in new.items(): v.co = q
    jersey_hi = to_mesh(jd, 'jersey_hi')
    for _ in range(3): jersey_hi.materials.append(None)
    def jersey_mesh(tris):
        bm = bmesh.new(); bm.from_mesh(reduce(jersey_hi, tris))
        if C['label']:
            z0, z1, w = C['label']; vs = [v for v in bm.verts if not v.is_boundary and v.co.x < XC - .02 and abs(v.co.y) < w and z0 < v.co.z < z1]
            for _ in range(60): bmesh.ops.smooth_vert(bm, verts=vs, factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        high = lambda f: f.calc_center_median().z > CZ
        for g in (1, -1):
            fs = [f for f in bm.faces if high(f)]
            bmesh.ops.bisect_plane(bm, geom=fs + list({e for f in fs for e in f.edges}) + list({v for f in fs for v in f.verts}), dist=1e-5, plane_co=(0, g * CY, 0), plane_no=(0, 1, 0))
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
        for f in bm.faces: y = f.calc_center_median().y; f.material_index = 0 if abs(y) < CY or not high(f) else 1 if y > 0 else 2
        return to_mesh(bm, 'jersey')
    def piece(me, i):
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index != i], context='FACES'); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); return bm
    surf, stretch = {}, []
    def cloth(bm, side):
        P = np.array([v.co[:] for v in bm.verts]); X, Y, Z = (P[:, 0] - XC) * side * 2.05, np.abs(P[:, 1]) * 2.12, P[:, 2]
        k = X >= -.004; X, Y, Z = X[k], Y[k], Z[k]; H = np.interp(Z, KZ, KY)
        def table(A, B, r, na, nb, da, db):
            T = np.full((len(na), len(nb)), np.nan)
            for i, p in enumerate(na):
                for j, q in enumerate(nb):
                    m = (np.abs(A - p) < da) & (np.abs(B - q) < db)
                    if m.sum() > 2: T[i, j] = np.median(r[m])
            for ax in (T.T, T):
                for row in ax:
                    ok = ~np.isnan(row)
                    if ok.any(): row[~ok] = np.interp(np.where(~ok)[0], np.where(ok)[0], row[ok])
            for _ in range(4): E = np.pad(T, 1, mode='edge'); T = (E[1:-1, 1:-1] * 2 + E[:-2, 1:-1] + E[2:, 1:-1] + E[1:-1, :-2] + E[1:-1, 2:]) / 6
            return T
        run = lambda T, na: np.c_[np.zeros(len(T)), np.cumsum((lambda d: (d[:, 1:] + d[:, :-1]) / 2)(np.sqrt(T ** 2 + np.gradient(T, na, axis=1) ** 2)) * np.diff(na), axis=1)]
        def look(T, na, nb, p, q):
            i = np.clip((p - na[0]) / (na[1] - na[0]), 0, len(na) - 1.001); j = np.clip((q - nb[0]) / (nb[1] - nb[0]), 0, len(nb) - 1.001)
            a, b = int(i), int(j); f, g = i - a, j - b
            return (T[a, b] * (1 - g) + T[a, b + 1] * g) * (1 - f) + (T[a + 1, b] * (1 - g) + T[a + 1, b + 1] * g) * f
        zs, ph = np.linspace(P[:, 2].min(), .35, 41), np.linspace(0, math.pi / 2, 25); G = run(table(Z, np.arctan2(Y, X), np.hypot(X, Y), zs, ph, .016, .09), ph)
        zc = C['sh'][2] - .022; hc = float(np.interp(zc, KZ, KY)); up = Z > zc - .02
        ys, ch = np.linspace(0, .30, 13), np.linspace(0, math.pi / 2, 19); T2 = run(table(Y[up], np.arctan2(H[up] - hc, X[up]), np.hypot(H[up] - hc, X[up]), ys, ch, .03, .14), ch)
        def at(co):
            x, y, z = max(0, (co[0] - XC) * side * 2.05), abs(co[1]) * 2.12, co[2]; h = float(np.interp(z, KZ, KY))
            w = float(ss(zc - .07, zc + .03, z)); s = look(G, zs, ph, z, math.atan2(y, x)) * (1 - w) + y * w
            if z > zc: h += max(0, hc + look(T2, ys, ch, y, math.atan2(h - hc, x)) - h) * float(ss(.10, .19, y))
            return math.copysign(s, co[1]), h
        return at
    def body_mesh(jersey):
        bm = piece(jersey, 0)
        if not surf: surf.update(front=cloth(bm, 1), back=cloth(bm, -1))
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5, plane_co=(XC, 0, 0), plane_no=(1, 0, 0)); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
        uv = bm.loops.layers.uv.active
        for f in bm.faces:
            front = f.calc_center_median().x > XC
            for l in f.loops:
                s, t = surf['front' if front else 'back'](l.vert.co); v = (t - GEO['bottom']) / (GEO['top'] - GEO['bottom']); stretch.append((abs(s) / GEO['half'], v)); s = max(-GEO['half'], min(GEO['half'], s))
                l[uv].uv = (.25 + .2485 * s / GEO['half'] if front else .75 - .2485 * s / GEO['half'], min(1, max(0, v)))
        return to_mesh(bm, 'body')
    def sleeve_mesh(jersey, i):
        me = to_mesh(piece(jersey, i), 's'); P = np.array([v.co[:] for v in me.vertices]); a = np.abs(P[:, 1]); bins = np.linspace(a.min(), a.max(), 16)
        mid = lambda i: np.array([(lambda q: (q.min() + q.max()) / 2)(P[np.abs(a - b) < .016, i]) for b in bins]); cx, cz = mid(0), mid(2); u = me.uv_layers[0].data
        for l in me.loops:
            i = l.vertex_index; th = abs(math.atan2(P[i, 0] - np.interp(a[i], bins, cx), P[i, 2] - np.interp(a[i], bins, cz))) / math.pi
            u[l.index].uv = (.02 + .96 * th, 1 - min(1, max(0, (a[i] - GEO['arm0']) / (GEO['arm1'] - GEO['arm0']))))
        return me

    # ------------------------------------------------------------------ pesi
    A0, A1, A2 = C['arm']; ELY = C['el'][1]
    def weights(kind, P):
        y, z = P[:, 1], P[:, 2]; a = np.abs(y); W = np.zeros((len(P), len(JOINTS))); L = y > 0; sides = (('L', L), ('R', ~L))
        if kind == 'head': W[:, J('head')] = 1
        elif kind == 'guard': f = ss(.31, .34, z); W[:, J('head')] = f; W[:, J('body')] = 1 - f
        elif kind in ('body', 'sleeve'):
            z0 = CZ - .02; arm = ss(A0, A1, a) * np.maximum(ss(z0, z0 + .07, z), ss(A2, A1, a)); f = ss(ELY - .030, ELY + .030, a); hip = ss(KZ[-3] + .15, KZ[-3] + .035, z) * (1 - arm)
            for s, g in sides: W[:, J('arm' + s)] = arm * (1 - f) * g; W[:, J('elbow' + s)] = arm * f * g
            W[:, J('hip')] = hip; W[:, J('body')] = 1 - arm - hip
        elif kind == 'glove':
            for s, g in sides: W[:, J('elbow' + s)] = g
        elif kind == 'boot':                                      # calza e scarpone in un pezzo solo: la calza segue lo stinco
            f = ss(-.335, -.375, z)
            for s, g in sides: W[:, J('knee' + s)] = (1 - f) * g; W[:, J('skate' + s)] = f * g
        elif kind == 'tail': f = ss(.315, .385, z); W[:, J('head')] = f; W[:, J('body')] = 1 - f      # coda: in alto segue la testa, in basso posa sulla schiena
        elif kind == 'belt': W[:, J('hip')] = 1
        elif kind in ('hand', 'knee', 'skate'):
            for s, g in sides: W[:, J(kind + s)] = g
        elif kind == 'pants':
            l = ss(-.018, .018, y); hz, kz = C['hip'][1], C['knee'][1]; th = ss(hz + .045, hz - .045, z); k = ss(kz + .032, kz - .032, z) * (0 if GOALIE else 1); e = ss(-.36, -.40, z) * .5
            for s, q in (('L', l), ('R', 1 - l)):
                W[:, J('leg' + s)] = q * th * (1 - k); W[:, J('knee' + s)] = q * th * k * (1 - e); W[:, J('skate' + s)] = q * th * k * e
            W[:, J('hip')] = 1 - th
        return W

    # ------------------------------------------------------------------ parti: (nome, materiale, pesi, mesh fitta, casella, triangoli hi, lo, arte)
    PARTS, lum = [], (lambda c: c @ np.array([.2126, .7152, .0722]))
    sat = lambda c: c.max(-1) - c.min(-1)
    slot = lambda n: (lambda x, y, w, h: ((x + w / 2) / ART['size'][0], 1 - (y + h / 2) / ART['size'][1]))(*ART[n])
    def in_art(n, u, v):                                          # u, v 0-1 (v dall'alto) -> UV dell'arte
        x, y, w, h = ART[n]; return np.c_[(x + 1 + np.clip(u, 0, 1) * (w - 2)) / ART['size'][0], 1 - (y + 1 + np.clip(v, 0, 1) * (h - 2)) / ART['size'][1]]
    if GOALIE:
        # maschera: via il volto e il collo di Tripo (color pelle), la testa vera sta dentro
        skin = lambda c: (c[:, 0] - c[:, 2] > .10) & (c[:, 0] > c[:, 1] + .045)
        blue = lambda c: c[:, 2] - c[:, 0] > .05
        m5 = crumbs(weld(5, lambda P, c, N: ~skin(c) & ~blue(c)), 1500)
        guard = crumbs(weld(5, lambda P, c, N: blue(c) & (P[:, 2] < .37)), 1500)
        g = image(5); w = (ss(.30, .48, lum(g)) * (1 - ss(.10, .2, sat(g)))).astype(np.float32); s = ss(.10, .2, sat(g))[..., None]; put(5, neutral(g * (1 - s) + .1 * s, w), w)
        CM, RM = np.array([.004, 0, .392]), np.array([.078, .060, .092])
        def art_mask(P, N):
            q = (P - CM) / RM; d = np.arctan2(q[:, 1], q[:, 0]); th = np.arccos(np.clip(q[:, 2] / np.linalg.norm(q, axis=1), -1, 1)); a = in_art('mask', .5 + d / 4.1, th / math.pi)
            a[np.abs(d) > 2.05] = slot('trim')
            return a
        def split_cage(bm):
            """separa dalla maschera i tondini della gabbia: un punto è di un tondino se, tornando indietro di un raggio
            lungo la normale, i punti vicini cadono tutti su una linea (l'asse). Resto e gabbia, due mesh."""
            bm.normal_update(); bm.verts.index_update(); P = np.array([v.co[:] for v in bm.verts]); N = np.array([v.normal[:] for v in bm.verts])
            tree = lambda Q: (lambda t: ([t.insert(q, i) for i, q in enumerate(Q)], t.balance(), t)[2])(KDTree(len(Q)))
            zone = np.where((P[:, 0] > .018) & (P[:, 2] < .43) & (P[:, 2] > .305) & (np.abs(P[:, 1]) < .066))[0]; p, n = P[zone], N[zone]
            sub = np.arange(0, len(p), max(1, len(p) // 13000)); best = np.full(len(sub), 9.); rad = np.zeros(len(sub)); ps, ns = p[sub], n[sub]
            for r in (.0021, .0025, .0029, .0033, .0037):
                q = ps - r * ns; t = tree(q)
                for i in range(len(q)):
                    l = [h[1] for h in t.find_range(q[i], .0045)]
                    if len(l) < 10: continue
                    c = q[l] - q[l].mean(0); w, v = np.linalg.eigh(c.T @ c / len(l)); e = math.sqrt(max(w[1], 0)); al = ns[l] @ v[:, 2]
                    if w[2] > .0014 ** 2 and e < best[i] and np.abs(al).mean() < .35 and np.linalg.norm((ns[l] - np.outer(al, v[:, 2])).mean(0)) < .62: best[i], rad[i] = e, r
            on = best < .00065; t = tree(ps); on &= np.array([np.mean([on[h[1]] for h in t.find_range(q, .004)]) > .45 for q in ps]); ax, R = (ps - rad[:, None] * ns)[on], rad[on]
            # agli incroci la prova non riesce: ogni asse prosegue diritto per poco, purché intorno ci sia davvero un tondino
            t, t0, more, mr = tree(ax), tree(ps), [], []
            for i, a in enumerate(ax[::3]):
                l = [h[1] for h in t.find_range(a, .005)]; c = ax[l] - ax[l].mean(0); d = np.linalg.eigh(c.T @ c)[1][:, 2]; r = R[::3][i]
                for k in np.arange(-.0095, .0096, .0012):
                    q = a + k * d; l = [h[1] for h in t0.find_range(q, 1.35 * r)]
                    if len(l) > 4 and np.linalg.norm(ns[l].mean(0)) < .62: more.append(q); mr.append(r)
            ax, R = np.r_[ax, more], np.r_[R, mr]; t = tree(ax); ok = np.zeros(len(p), bool)
            for i in range(len(p)):
                for _, j, d in t.find_n(p[i], 8):
                    if d < 1.3 * R[j] and (p[i] - ax[j]) @ n[i] > .6 * d: ok[i] = True; break
            y = np.abs(p[:, 1]); ok &= ~((p[:, 2] < .345) & (y > .0045))            # sul mento solo la barra centrale
            b = np.round((p[:, 2] - .3) / .002).astype(int); c = y < .0075; front = np.array([p[c & (b == k), 0].max() if (c & (b == k)).any() else 9 for k in range(b.max() + 1)])
            ok |= c & (p[:, 0] > front[b] - np.where(p[:, 2] > .348, .014, .0065)) & (y < np.where(p[:, 2] > .348, .0075, .006)) & (p[:, 2] < .417) & (p[:, 2] > .322); ok &= p[:, 2] > .318
            full = np.zeros(len(P)); full[zone] = ok; T = np.array([[v.index for v in f.verts] for f in bm.faces]); cnt = np.maximum(np.bincount(T.ravel(), minlength=len(P)), 1)
            for _ in range(8): full = np.bincount(T.ravel(), np.repeat(full[T].mean(1), 3), len(P)) / cnt
            on = full[T].mean(1) > .5; other = bm.copy(); print('C3D gabbia', int(on.sum()), 'facce, assi', len(ax))
            for m, k in ((bm, on), (other, ~on)): F = list(m.faces); bmesh.ops.delete(m, geom=[f for f, x in zip(F, k) if x], context='FACES')
            return crumbs(bm, 300), crumbs(other, 900)
        swatch = lambda n: lambda P, N: np.tile(slot(n), (len(P), 1))
        m5, bars = split_cage(m5)
        PARTS += [('Mask', 'gear', 'head', to_mesh(m5, 'mask'), 5, 11000, 2200, art_mask), ('Mask_Cage', 'gear', 'head', to_mesh(bars, 'cage'), 'flat', 8000, 2000, swatch('chrome')), ('Neck_Guard', 'gear', 'guard', to_mesh(guard, 'guard'), None, 900, 200, swatch('dark'))]
        # gambali: via il pattino da ghiaccio (nero, in basso); la fronte riceve la grafica
        for s, g, k in (('L', 1, 0), ('R', -1, 1)):
            a, b = (np.array([g * q[0], q[1]]) for q in (C['knee'], C['ankle'])); ax = (b - a) / np.linalg.norm(b - a); lat = np.array([-ax[1], ax[0]])     # verso il basso; verso +Y
            im = image(k); m = (ss(.20, .36, lum(im)) * (1 - ss(.12, .22, sat(im)))).astype(np.float32); put(k, neutral(im, m), m)
            low = lambda P, a=a, ax=ax: (P[:, 1:] - a) @ ax
            keep = lambda P, c, N, low=low: ~((low(P) > .150) & (lum(c) < .25)) & ~((low(P) > .222) & (P[:, 0] < .035)) & (low(P) < .245)
            pm = to_mesh(crumbs(weld(k, keep), 1500), 'pad'); Q = np.array([v.co[:] for v in pm.vertices]); t = low(Q); l = (Q[:, 1:] - a) @ lat; f = Q[:, 0] > .03
            t0, t1, l0, l1 = t[f].min(), t[f].max(), *np.percentile(l[f], (.5, 99.5)); print('C3D gambale', s, 'lungo', round(float(t0), 3), round(float(t1), 3), 'largo', round(float(l0), 3), round(float(l1), 3))
            def art_pad(P, N, a=a, ax=ax, lat=lat, b=(t0, t1, l0, l1), n='pad' + s):
                u = in_art(n, ((P[:, 1:] - a) @ lat - b[2]) / (b[3] - b[2]), ((P[:, 1:] - a) @ ax - b[0]) / (b[1] - b[0])); u[(N[:, 0] < .25) | (P[:, 0] < .0)] = slot('white'); return u
            PARTS.append(('Pad_' + s, 'gear', 'knee', pm, k, 8000, 1800, art_pad))
        im = image(4); one = np.ones(im.shape[:2], np.float32); put(4, neutral(im, one), one)
        PARTS.append(('Pants', 'gear', 'pants', to_mesh(weld(4), 'pants'), 4, 5000, 1300, swatch('pants')))
        # dietro i gambali i pantaloni di Tripo sono aperti: le cosce li chiudono
        fx, fy = FLAT; atlas[fy - 32:fy + 32, fx - 32:fx + 32] = float(srgb(np.array(1 / 1.6))); amask[fy - 32:fy + 32, fx - 32:fx + 32] = 1
        for s, g in (('L', 1), ('R', -1)):
            b = Builder(); b.tube([[x, g * y, z] for x, y, z in ((-.030, .066, -.022), (-.026, .070, -.05), (-.022, .078, -.09), (-.018, .086, -.13), (-.016, .093, -.168), (-.016, .098, -.196))], [(.050, .060), (.056, .0655), (.058, .0615), (.055, .0565), (.051, .0525), (.048, .049)], 28, flat=(1, 0, 0))
            PARTS.append(('Thigh_' + s, 'gear', 'pants', b.mesh('thigh'), 'flat', 700, 200, swatch('pants')))
        for k in (3, 8): im = image(k); m = (ss(.18, .34, lum(im)) * (1 - ss(.12, .22, sat(im)))).astype(np.float32); put(k, neutral(im, m), m)
        # guantone: la grafica dello stile va sulla paletta del polso; bloccatore: sulla tavola
        def plate(me, pick, name, turn=0, grow=False):
            P = np.array([p.center[:] for p in me.polygons]); N = np.array([p.normal[:] for p in me.polygons]); k = pick(P, N); n = N[k].mean(0); n /= np.linalg.norm(n)
            for _ in range(3):                                    # la tavola è un po' curva: si allarga la scelta alle facce vicine al piano
                if not grow: break
                o = P[k].mean(0); k = (N @ n > .5) & (np.abs((P - o) @ n) < .022) & pick(P, N, False); n = N[k].mean(0); n /= np.linalg.norm(n)
            q = P[k]; o = q.mean(0); e = np.array([0, 1., 0]); e -= n * (e @ n); e /= np.linalg.norm(e); f = np.cross(n, e); u, v = (q - o) @ e, (q - o) @ f; d = (q - o) @ n
            U, V = np.percentile(u, (.5, 99.5)), np.percentile(v, (.5, 99.5)); print('C3D', name, 'normale', n.round(2), 'misure', np.round([U[1] - U[0], V[1] - V[0]], 3))
            def art(P, N):
                a = np.tile(slot('glove'), (len(P), 1)); w = P - o; h = w @ n; uu, vv = ((w @ e) - U[0]) / (U[1] - U[0]), ((w @ f) - V[0]) / (V[1] - V[0])
                on = (N @ n > .35) & (h > np.percentile(d, 1) - .012) & (uu > -.08) & (uu < 1.08) & (vv > -.08) & (vv < 1.08) & pick(P, N, False)
                a[on] = in_art(name, *turn_uv(uu[on], vv[on], turn)); return a
            return art, n
        turn_uv = lambda u, v, t: (1 - v, 1 - u) if t == 3 else (v, 1 - u) if t == 1 else (1 - v, u) if t == 2 else (u, v)
        cloth_bits = lambda P, c, N: ~((c[:, 2] - c[:, 0] > .06) & (np.abs(P[:, 1]) < .37))      # resti della manica blu attaccati ai guanti
        trap, block = to_mesh(crumbs(weld(3, cloth_bits), 1500), 'trap'), to_mesh(crumbs(weld(8, cloth_bits), 1500), 'block')
        cuff_art, _ = plate(trap, lambda P, N, s=True: (P[:, 1] < .345) & (P[:, 2] < .285) & (P[:, 0] > .0) & ((N[:, 0] > .75) if s else True), 'cuff', 2)
        board_art, bn = plate(block, lambda P, N, s=True: (((N[:, 2] > .25) & (N[:, 0] < -.3) & (P[:, 0] < -.06)) if s else (P[:, 2] > .19)), 'blocker', 3, True)
        PARTS += [('Trapper', 'gear', 'hand', trap, 3, 7000, 1600, cuff_art), ('Blocker', 'gear', 'hand', block, 8, 6500, 1400, board_art)]
        white = swatch('white')
        for n, k, hi, lo in [('Skate_R', 106, 2600, 600), ('Skate_L', 108, 2600, 600), ('Frame_R', 109, 900, 200), ('Frame_L', 111, 900, 200)] + [(f'Wheel_L{i + 1}', k, 160, 50) for i, k in enumerate((114, 118, 117, 115))]:
            put(k, image(k)); PARTS.append((n, 'gear', 'skate', to_mesh(weld(k), n), k, hi, lo, white))
    elif WOMAN:
        one = lambda k: np.ones(image(k).shape[:2], np.float32); warm = lambda c: c[..., 0] - c[..., 2]
        for s, k in (('R', 1), ('L', 2)): put(k, neutral(image(k), one(k), .4), one(k)); PARTS.append(('Pants_' + s, 'pants', 'pants', to_mesh(weld(k), 'p'), k, 3400, 850, None))
        for s, k in (('R', 14), ('L', 15)):                       # stinchi: il nastro trasparente schiarisce il colore dei pantaloni, non lo copre
            im = image(k); tape = ss(.20, .34, lum(im)); d = srgb(np.clip((lum(lin(im)) / np.median(lum(lin(im))[tape < .1])) ** .4, 0, 1.6) / 1.6)
            d = d * (1 - tape) + tape * (.62 + .5 * (lum(im) - .34)); put(k, np.repeat(d[..., None], 3, 2), (1 - .5 * tape).astype(np.float32)); PARTS.append(('Shin_' + s, 'pants', 'pants', to_mesh(weld(k), 'p'), k, 2600, 600, None))
        for s, k in (('R', 5), ('L', 6)): put(k, image(k)); PARTS.append(('Skate_' + s, 'gear', 'skate', to_mesh(weld(k), 'skate'), k, 5200, 1100, None))
        put(16, image(16)); PARTS.append(('Tendon_L', 'gear', 'skate', to_mesh(weld(16), 'tendon'), 16, 300, 80, None))
        for s, k in (('L', 7), ('R', 8)): im = image(k); m = (1 - ss(.15, .26, lum(im)) * ss(.015, .05, warm(im))).astype(np.float32); put(k, neutral(im, m, .5), m); PARTS.append(('Glove_' + s, 'glove', 'glove', to_mesh(weld(k), 'g'), k, 4200, 800, None))
        # testa: casco e griglia di Tripo nell'ingombro del casco del primo giocatore, cosi' volti e visiera combaciano
        DX, DZ = XC + .012, C['sh'][2] + .002 - .262; HK = .95; HX, HZ = .0295 + XC - HK * .018, .4988 - HK * .5
        def fit(bm, w=lambda co: 1):
            for v in bm.verts: k = w(v.co); q = v.co.copy(); q.x = HX + HK * q.x; q.y *= HK; q.z = HZ + HK * q.z; v.co = v.co.lerp(q, k)
            return bm
        im = image(10); m = ss(.30, .48, lum(im)).astype(np.float32); put(10, neutral(im, m), m); PARTS.append(('Helmet', 'helmet', 'head', to_mesh(fit(weld(10)), 'helmet'), 10, 9500, 1800, None))
        im = image(13); m = ss(.30, .48, lum(im)).astype(np.float32); put(13, neutral(im, m), m); rear = lambda P: P[:, 0] < -.012
        PARTS.append(('Helmet_Rear', 'helmet', 'head', to_mesh(fit(crumbs(weld(13, lambda P, c, N: rear(P)), 60)), 'rear'), 13, 700, 160, None))
        st = bmesh.new()
        for k in (13, 17): st.from_mesh(to_mesh(crumbs(weld(k, (lambda P, c, N: ~rear(P)) if k == 13 else None), 60), 'st'))
        PARTS.append(('Strap', 'strap', 'head', to_mesh(fit(st), 'strap'), None, 1300, 320, None))
        def tuck(bm):                                             # l'attaccatura della coda va sotto il bordo posteriore del casco; il resto resta staccato dal colletto
            for v in bm.verts: k = float(ss(.325, .385, v.co.z)); v.co.x += .020 * k - .013 * (1 - k); v.co.z += .010 * k
            return bm
        PARTS.append(('Cage', 'chrome', 'head', to_mesh(fit(weld(11)), 'cage'), 11, 9500, 2400, None))      # tondini chiari, mentoniera e cinghie nere: i colori della foto, vertice per vertice
        put(9, neutral(image(9), one(9), .8), one(9)); brown = lambda P, c, N: ~((sat(c) < .06) & (lum(c) > .30))
        PARTS.append(('Ponytail', 'hair', 'tail', to_mesh(tuck(fit(crumbs(weld(9, brown, even=3), 900), lambda co: float(ss(.29, .36, co.z)))), 'tail'), 9, 5200, 1200, None))
    elif SKATER:
        dirt = lambda k: np.ones(image(k).shape[:2], np.float32)
        im = image(0); m = ss(.28, .46, lum(im)).astype(np.float32); put(0, neutral(im, m), m); PARTS.append(('Pants', 'pants', 'pants', to_mesh(weld(0), 'p'), 0, 6500, 1700, None))
        for s, k in (('L', 2), ('R', 3)):                         # calza del colore della divisa, sotto un nastro color panna che resta tale; lo scarpone resta com'è
            im = image(k); h, w = im.shape[:2]; bm = weld(k); uvl = bm.loops.layers.uv.active; num, den = np.zeros((h, w)), np.zeros((h, w))
            for f in bm.faces:
                c = f.calc_center_median().z
                for l in f.loops: a = min(h - 1, max(0, int((1 - l[uvl].uv.y) * h))), min(w - 1, max(0, int(l[uvl].uv.x * w))); num[a] += c; den[a] += 1
                q = sum((l[uvl].uv for l in f.loops[1:]), f.loops[0][uvl].uv.copy()) / 3; a = min(h - 1, max(0, int((1 - q.y) * h))), min(w - 1, max(0, int(q.x * w))); num[a] += c; den[a] += 1
            on = den > 0; zz = np.where(on, num / np.maximum(den, 1), 0)
            for _ in range(24):                                   # texel non toccati: quota dei vicini
                if on.all(): break
                p, q = np.pad(zz * on, 1), np.pad(on.astype(float), 1); a = p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:]; b = q[:-2, 1:-1] + q[2:, 1:-1] + q[1:-1, :-2] + q[1:-1, 2:]; new = ~on & (b > 0); zz[new] = a[new] / b[new]; on = on | new
            sock = ss(-.345, -.330, zz) * ss(.42, .58, lum(im)); tape = ss(-.2915, -.2885, zz) * ss(-.234, -.237, zz); m = (sock * (1 - tape)).astype(np.float32)
            ref = np.median(lum(lin(im))[sock > .9]); d = srgb(np.clip(lum(lin(im)) / ref, 0, 1.6) / 1.6)[..., None]; warm = im * np.array([1.0, .955, .84]); base = im * (1 - tape[..., None]) + warm * tape[..., None]
            put(k, base * (1 - m[..., None]) + d * m[..., None], m); PARTS.append(('Skate_' + s, 'sock', 'boot', to_mesh(bm, 'boot'), k, 9000, 1700, None))
        for s, k in (('L', 4), ('R', 9)):
            im = image(k); m = ((1 - ss(.17, .30, lum(im))) * (1 - ss(.12, .2, sat(im) - ss(0, .1, im[..., 2] - im[..., 0]) * .2))).astype(np.float32); put(k, neutral(im, m), m); PARTS.append(('Glove_' + s, 'glove', 'glove', to_mesh(weld(k), 'g'), k, 4200, 800, None))
        for s, k in (('L', 5), ('R', 8)): put(k, image(k)); PARTS.append(('Elbow_Pad_' + s, 'gear', 'sleeve', to_mesh(crumbs(weld(k, lambda P, c, N: ~fabric(P, c, N) & (np.abs(P[:, 1]) > .24)), 400), 'pad'), k, 700, 160, None))
        for s, k in (('L', 10), ('R', 11)): put(k, neutral(image(k), dirt(k)), dirt(k)); PARTS.append(('Forearm_' + s, 'skin', 'sleeve', to_mesh(weld(k), 'arm'), k, 500, 120, None))
        # testa: tutto nelle coordinate di gioco del primo giocatore, così volti, griglia e visiera combaciano
        DX, DZ = XC + .012, C['sh'][2] + .002 - .262
        def grown(bm):                                            # il casco di Tripo è più piccolo di quello del primo giocatore: stesso ingombro
            for v in bm.verts: v.co.x = -.061 + DX + 1.12 * (v.co.x + .074); v.co.y *= 1.12; v.co.z = .491 + DZ + 1.12 * (v.co.z - .49)
            return bm
        im = image(6); m = ss(.30, .48, lum(im)).astype(np.float32); put(6, neutral(im, m), m); PARTS.append(('Helmet', 'helmet', 'head', to_mesh(grown(weld(6)), 'helmet'), 6, 9500, 1800, None))
        cream = lambda P, c, N: (sat(c) < .15) & (lum(c) > .42) & (P[:, 2] > .325) & (P[:, 2] < .412) & (P[:, 0] > -.01) & ~((np.abs(P[:, 1]) < .026) & (P[:, 2] > .352))
        st = bmesh.new()
        for k in (7, 12): st.from_mesh(to_mesh(crumbs(weld(k, cream, even=14), 500), 'st'))
        st = grown(st); st.normal_update()
        for v in st.verts: v.co += v.normal * .0022
        PARTS.append(('Strap', 'strap', 'head', to_mesh(st, 'strap'), None, 1500, 350, None))
        def bars(P, c, N):                                        # griglia, mentoniera e cinghia laterale nera
            x, y, z = P.T; dark = (sat(c) < .13) & (lum(c) < .62); face = (x > .044) & (z < .4235 + (x - .098) * .235 + .0015); belt = (np.abs(z - (.418 - .56 * (x + .05))) < .0075) & (np.abs(y) > .044) & (lum(c) < .3)
            return (face & (dark | (x > .07))) | (belt & (x > -.05) & (x <= .046))
        cg = crumbs(weld(102, bars, even=4), 1200)
        for v in cg.verts: v.co.x += DX; v.co.z += DZ
        PARTS.append(('Cage', 'steel', 'head', to_mesh(cg, 'cage'), None, 7000, 2200, None))
    elif REFW:
        for s, k in (('L', 1), ('R', 2)): put(k, np.minimum(image(k), .30 + .3 * image(k))); PARTS.append(('Pants_' + s, 'gear', 'pants', to_mesh(weld(k), 'p'), k, 5600, 1300, None))
        for s, k in (('L', 6), ('R', 7)): put(k, image(k)); PARTS.append(('Skate_' + s, 'gear', 'skate', to_mesh(weld(k), 'skate'), k, 5000, 1100, None))
        for s, k in (('L', 9), ('R', 10)): im = image(k); one = np.ones(im.shape[:2], np.float32); put(k, neutral(im, one), one); PARTS.append(('Hand_' + s, 'gear', 'hand', to_mesh(weld(k), 'h'), k, 2600, 600, None))
        # casco, visiera, cinturino e coda sono un pezzo solo: si dividono con piani netti
        VX, VZ, TX, TZ = .0462, .4362, -.045, .3905
        glass = lambda P: (P[:, 0] > VX) & (P[:, 2] < VZ) & (P[:, 2] > .3865)
        tail = lambda P: (P[:, 0] < TX) & (P[:, 2] < TZ)
        chin = lambda P: ~glass(P) & ~tail(P) & (P[:, 2] < np.where(P[:, 0] > -.02, .3935, .3885))
        cuts = [((VX, 0, 0), (1, 0, 0), lambda c: c.z < .445), ((0, 0, VZ), (0, 0, 1), lambda c: c.x > .04), ((TX, 0, 0), (1, 0, 0), lambda c: c.z < .40), ((0, 0, TZ), (0, 0, 1), lambda c: c.x < -.04), ((0, 0, .3935), (0, 0, 1), lambda c: c.x > -.05)]
        out_ = lambda P, N: (N[:, 0] * (P[:, 0] - .03) + N[:, 1] * P[:, 1]) > 0
        pink = lambda c: (c[:, 0] - c[:, 2] > .07) & (lum(c) > .22)
        def texels(bm, h, w):                                     # quali punti dell'immagine usano queste facce
            M = np.zeros((h, w), bool); bm = bm.copy(); bmesh.ops.triangulate(bm, faces=bm.faces); uvl = bm.loops.layers.uv.active
            for f in bm.faces:
                q = np.array([[l[uvl].uv.x * w, (1 - l[uvl].uv.y) * h] for l in f.loops]); lo, hi = np.floor(q.min(0) - 1).astype(int).clip(0), np.ceil(q.max(0) + 1).astype(int); X, Y = np.meshgrid(np.arange(lo[0], min(w, hi[0])) + .5, np.arange(lo[1], min(h, hi[1])) + .5)
                a, b, c = q; d = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
                if abs(d) < 1e-9: continue
                u = ((X - a[0]) * (c[1] - a[1]) - (Y - a[1]) * (c[0] - a[0])) / d; v = ((b[0] - a[0]) * (Y - a[1]) - (b[1] - a[1]) * (X - a[0])) / d; e = .6 / math.sqrt(abs(d)); on = (u > -e) & (v > -e) & (u + v < 1 + e)
                M[lo[1]:lo[1] + on.shape[0], lo[0]:lo[0] + on.shape[1]] |= on
            bm.free(); return M
        im = image(3).copy(); h, w = im.shape[:2]; tb = weld(3, lambda P, c, N: tail(P), cuts); hb = weld(3, lambda P, c, N: ~tail(P), cuts); mine = texels(hb, h, w); hb.free(); br = (texels(tb, h, w) & ~mine).astype(np.float32)
        m = br > .5; l = lum(im); pale = m & (l > .42); im[pale] = im[m & ~pale].mean(0)
        for _ in range(4):                                        # margine attorno alle isole: niente righe chiare sulle giunture
            p = np.pad(im * m[..., None], ((1, 1), (1, 1), (0, 0))); q = np.pad(m.astype(float), 1); n = q[:-2, 1:-1] + q[2:, 1:-1] + q[1:-1, :-2] + q[1:-1, 2:]; new = ~m & ~mine & (n > 0)
            im[new] = ((p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:]) / np.maximum(n, 1)[..., None])[new]; m = m | new
        br = m.astype(np.float32); im[~m] = (im * .25 + lum(im)[..., None] * .75)[~m]
        put(3, neutral(im, br, .8), br)
        PARTS.append(('Helmet', 'gear', 'head', to_mesh(crumbs(weld(3, lambda P, c, N: ~glass(P) & ~((P[:, 0] < TX) & (P[:, 2] < TZ + .0035)) & ~chin(P), cuts), 200), 'helmet'), 3, 10500, 2000, None))
        for v in tb.verts: k = float(ss(.366, .390, v.co.z)); v.co.z += .007 * k; v.co.x += .003 * k      # l'attaccatura sale sotto il bordo del casco
        PARTS.append(('Ponytail', 'hair', 'tail', to_mesh(crumbs(tb, 300), 'tail'), 3, 5600, 1300, None))
        # capelli raccolti sulla nuca, sotto il casco: la pelle del gioco non li ha
        im = image(8); one = np.ones(im.shape[:2], np.float32); nb = crumbs(weld(8, lambda P, c, N: (P[:, 0] < .004) & (P[:, 2] > .366) & (lum(c) < .36), even=6), 60); nb.normal_update()
        for v in nb.verts: v.co += v.normal * .0022
        print('C3D nuca', len(nb.faces), 'facce'); put(8, neutral(np.minimum(im, .5), one, .5), one)
        if len(nb.faces): PARTS.append(('Nape', 'hair', 'head', to_mesh(nb, 'nape'), 8, 700, 180, None))
        st = bmesh.new(); st.from_mesh(to_mesh(crumbs(weld(3, lambda P, c, N: chin(P), cuts), 120), 'st')); st.from_mesh(to_mesh(weld(11), 'st'))
        PARTS.append(('Strap', 'pad', 'head', to_mesh(st, 'strap'), None, 1700, 420, None))
        vb = crumbs(weld(3, lambda P, c, N: glass(P) & out_(P, N) & (np.abs(N[:, 2]) < .75), cuts), 200); Q = np.array([v.co[:] for v in vb.verts]); an = np.arctan2(Q[:, 1], Q[:, 0] - .03); rim = []
        PARTS.append(('Visor', 'visor', 'head', to_mesh(vb, 'visor'), None, 900, 220, None))
        for t in np.linspace(np.percentile(an, .5), np.percentile(an, 99.5), 46):      # bordo inferiore: un filo lungo l'orlo della visiera di Tripo
            k = np.abs(an - t) < .05; q = Q[k]; rim.append(q[q[:, 2] <= np.percentile(q[:, 2], 6)].mean(0))
        rim = np.array(rim); rim[1:-1] = (rim[:-2] + rim[1:-1] * 2 + rim[2:]) / 4; e = Builder(); e.tube(rim, .0005, 4); PARTS.append(('Visor_Edge', 'steel', 'head', e.mesh('edge'), None, 400, 140, None))
    else:
        BRIM = lambda x: .4225 + (np.asarray(x) - .097) * .11
        front = lambda P: (P[:, 0] > .046) & (P[:, 2] < BRIM(P[:, 0]))
        tan = lambda c: (c[:, 0] - c[:, 2] > .07) & (lum(c) > .12)
        near = lambda c: c.x > .02 and c.z < .44
        cuts = [((.097, 0, .4225), (-.11, 0, 1), near), ((.046, 0, 0), (1, 0, 0), near), ((.036, 0, 0), (1, 0, 0), near), ((0, 0, .405), (0, 0, 1), near)]
        shell = crumbs(weld(4, lambda P, c, N: ~front(P) & ~((P[:, 0] > .036) & (P[:, 2] < .405)) & ~(tan(c) & (P[:, 2] < .42)), cuts), 900)
        im = image(4); s = ss(.05, .12, sat(im))[..., None]; im = im * (1 - s) + .07 * s; put(4, np.minimum(im, .16 + .35 * im))
        PARTS.append(('Helmet', 'gear', 'head', to_mesh(shell, 'helmet'), 4, 10000, 1900, None))
        bm = weld(1, lambda P, c, N: P[:, 2] < HEM + .004, [((0, 0, HEM + .004), (0, 0, 1), lambda c: abs(c.z - HEM) < .015)])
        for v in bm.verts: v.co.x = XC + (v.co.x - XC) * 1.02; v.co.y *= 1.02          # copre l'orlo della maglia
        belt = to_mesh(bm, 'belt')
        for k in (0, 2, 3, 5): put(k, np.minimum(image(k), .30 + .3 * image(k)) if k != 5 else image(k))
        PARTS += [('Pants_R', 'gear', 'pants', to_mesh(weld(0), 'p'), 0, 5200, 1200, None), ('Pants_L', 'gear', 'pants', to_mesh(weld(2), 'p'), 2, 4200, 1000, None),
                  ('Pants_Shin_L', 'gear', 'pants', to_mesh(weld(3, lambda P, c, N: P[:, 2] > -.404), 'p'), 3, 1400, 350, None),
                  ('Belt', 'gear', 'belt', belt, None, 900, 250, None)]
        sk = to_mesh(weld(5), 'skate'); PARTS += [('Skate_R', 'gear', 'skate', sk, 5, 5000, 1100, None), ('Skate_L', 'gear', 'skate', mirror(sk), 5, 5000, 1100, None)]
        for s, k in (('R', 8), ('L', 9)):
            im = image(k); one = np.ones(im.shape[:2], np.float32); put(k, neutral(im, one), one); PARTS.append(('Hand_' + s, 'gear', 'hand', to_mesh(weld(k), 'h'), k, 2600, 600, None))

    def visor(lod):                                               # arbitro: visiera e bordo come nel giocatore, sulle misure di questo casco
        D = math.radians; n, m = (40, 9) if lod == 'hi' else (14, 4); P = []; xy = lambda p, k=0: (.036 + (.0615 + k) * math.cos(p), (.0590 + k) * math.sin(p))
        for p in np.linspace(D(-78), D(78), n):
            u = abs(p) / D(78); x0, y0 = xy(p); top = float(BRIM(x0)) + .003; low = .3835 + .012 * float(ss(.45, 1, u))
            P.append([(*xy(p, .003 * math.sin(v * math.pi * .8)), top + (low - top) * v) for v in np.linspace(0, 1, m)])
        b = Builder(); b.grid(P); P = np.array(P); e = Builder(); e.tube(np.concatenate([P[:1, 1:, :].reshape(-1, 3), P[1:-1, -1], P[-1:, :0:-1].reshape(-1, 3)]), .00045, 4)
        for g in (-1, 1):
            for a in (17, 58): p = D(a * g); c = np.array([*xy(p), 0]); c[2] = BRIM(c[0]) + .0008; d = np.array([math.cos(p), math.sin(p), 0]); e.tube([c - d * .003, c + d * .0006, c + d * .0014], [(.0022, .0022), (.0022, .0022), (.0012, .0012)], 8)
        return b.mesh('visor'), e.mesh('visor_edge')
    def strap(lod):
        b = Builder(); t = np.linspace(0, math.pi, 21 if lod == 'hi' else 9); b.tube([[.034 + .022 * math.sin(u) ** 2, .0490 * math.cos(u), .394 - .0600 * math.sin(u) ** .75] for u in t], (.0007, .0034), 4, flat=(1, 0, .3)); return b.mesh('strap')

    # dita dell'arbitro appena piegate, come una mano a riposo
    HOLLOW, CURL, HANDX = ((.391, .278), 1.2, .048) if WOMAN else ((.365, .2125), .55, .060)                                         # secondo giocatore: centro dell'incavo del guanto (|y|, z) nel modello
    def warp(name, P):
        if name.startswith('Glove_') and SKATER:                  # le dita di Tripo sono già piegate: si chiudono ancora un po' attorno alla stecca
            P = np.array(P, float); g = np.where(P[:, 1] > 0, 1., -1.); a, b = P[:, 1] * g - HOLLOW[0], P[:, 2] - HOLLOW[1]; t = np.degrees(np.arctan2(a, b)); r_ = np.hypot(a, b); k = (t > 70) & (P[:, 1] * g > (.38 if WOMAN else .35))
            u = np.radians(np.where(k, t + CURL * (t - 70), t)); P[:, 1] = np.where(k, HOLLOW[0] + r_ * np.sin(u), P[:, 1] * g) * g; P[:, 2] = np.where(k, HOLLOW[1] + r_ * np.cos(u), P[:, 2])
        G = game(P)
        if not name.startswith('Hand_'): return G
        s = name[-1]; M = bind['hand' + s]; q = (np.linalg.inv(M) @ np.c_[G, np.ones(len(G))].T).T[:, :3]; g = 1 if s == 'L' else -1; x, y = q[:, 0] * g, q[:, 1]
        y0, R = -.005, .16; f = y < y0; ang = (y0 - y[f]) / R; rr = R - x[f] + np.median(x); x[f], y[f] = np.median(x) + R - rr * np.cos(ang), y0 - rr * np.sin(ang)
        return (M @ np.c_[x * g, y, q[:, 2], np.ones(len(q))].T).T[:, :3]

    def dense_normals(name, me, times):
        P = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3); me.calc_loop_triangles(); T = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', T); T = T.reshape(-1, 3)
        E = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', E); E = E.reshape(-1, 2); G = warp(name, P); fn = np.cross(G[T[:, 1]] - G[T[:, 0]], G[T[:, 2]] - G[T[:, 0]]); n = len(P)
        add = lambda i, w: np.stack([np.bincount(i, w[:, j], n) for j in range(3)], 1); N = sum(add(T[:, j], fn) for j in range(3)); N /= np.linalg.norm(N, axis=1)[:, None] + 1e-12
        for _ in range(times): N = N + add(E[:, 0], N[E[:, 1]]) + add(E[:, 1], N[E[:, 0]]); N /= np.linalg.norm(N, axis=1)[:, None] + 1e-12
        keep = np.arange(0, n, max(1, n // 40000)); t = KDTree(len(keep))
        for i, j in enumerate(keep): t.insert(G[j], i)
        t.balance(); return t, N[keep]
    def arrays(name, me, dense, art):
        nl = len(me.loops); vi = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', vi); uv = np.empty(nl * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
        P = np.array([v.co[:] for v in me.vertices]); me.calc_loop_triangles(); T = np.array([t.loops[:] for t in me.loop_triangles]); A = np.zeros((nl, 2))
        if art:                                                   # l'arte si decide per triangolo: niente sbavature fra una zona e l'altra
            V = P[vi]; c = V[T].mean(1); n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12
            z = art(c, n)
            for j in range(3):                                    # nelle zone piatte (campioni) resta il centro del campione
                a = art(V[T[:, j]], n); flat = np.zeros(len(z), bool)
                for q in ('white', 'chrome', 'glove', 'pants', 'dark', 'trim'): flat |= np.abs(z - slot(q)).max(1) < 1e-6; a_flat = np.abs(a - slot(q)).max(1) < 1e-6; a[a_flat] = z[a_flat]
                a[flat] = z[flat]; far = np.abs(a - z).max(1) > .2; a[far] = z[far]; A[T[:, j]] = a
        key, first, inv = np.unique(np.c_[vi, np.round(uv * 65535).astype(np.int64), np.round(A * 65535).astype(np.int64)], axis=0, return_index=True, return_inverse=True)
        inv = inv.reshape(-1); v = vi[first]; G = warp(name, P); F = vi[T]; fn = np.cross(G[F[:, 1]] - G[F[:, 0]], G[F[:, 2]] - G[F[:, 0]]); NV = np.zeros_like(G)
        for j in range(3): np.add.at(NV, F[:, j], fn)
        NV /= np.linalg.norm(NV, axis=1)[:, None] + 1e-12
        if dense:
            t, DN = dense
            for i in range(len(G)):
                for _, j, _ in t.find_n(G[i], 6):
                    if DN[j] @ NV[i] > .5: NV[i] = DN[j]; break
        return P[v], G[v], NV[v], uv[first], A[first], inv[T]

    dense = {n: dense_normals(n, me, 14 if n in ('Helmet',) else 4) for n, _, _, me, *_ in PARTS}; dj = dense_normals('Jersey', jersey_hi, 3 if not GOALIE else 4)
    # testa: la punta del naso va dove l'ha messa Tripo
    hd = json.loads(open(os.path.join(root, 'src', 'game', 'Player3DHeads.js'), encoding='utf-8').read().split('window.HIL_PLAYER3D_HEADS = ', 1)[1].rstrip().rstrip(';')); raw = lambda s, t: np.frombuffer(base64.b64decode(s), t)
    V0 = hd['variants'][next(i for i, v in enumerate(hd['variants']) if v['id'][0] == 'f') if REFW else 0]
    H = raw(V0['pos'], np.int16).reshape(-1, 3) / 32767 * hd['posRange']; H = np.c_[H[:, 0], -H[:, 2], H[:, 1]]; tip = H[(H[:, 2] > -.9) & (np.abs(H[:, 1]) < .1)]; tip = tip[tip[:, 0].argmax()]
    HS = .0575; HO = np.array([C['nose'][0] - tip[0] * HS, 0, C['nose'][1] - tip[2] * HS]) if not SKATER else np.array([.0275 + DX, 0, .4085 + DZ]); print('C3D naso', tip.round(3), 'origine della testa', HO.round(4))
    NECK = dict(fwd=.10, k=.92, skull=.75) if GOALIE else dict(fwd=.34, k=.84, skull=1)   # il collo resta dentro il colletto: avanti e più stretto, in unità della testa
    t = ss(-1.15, -1.75, H[:, 2]); H[:, 0] += t * NECK['fwd']; H[:, :2] *= (1 - t * (1 - NECK['k']))[:, None]
    H[:, 0] *= np.where(H[:, 0] < 0, 1 - (1 - NECK['skull']) * ss(-.75, -.35, H[:, 2]), 1)      # portiere: la nuca sta sotto la piastra della maschera
    def liner():                                                  # calottina scura sul cranio: niente pelle dalle prese d'aria
        F = raw(hd['index'], np.uint16).reshape(-1, 3); c = H[F].mean(1); on = (c[:, 2] > (.42 if GOALIE else .47)) | ((c[:, 0] < -.30) & (c[:, 2] > (-.42 if GOALIE else -.12)) & (c[:, 0] < -.30 - .3 * (.42 - c[:, 2])))
        q = H * [1.035, 1.035, 1.03]; me = bpy.data.meshes.new('liner'); me.from_pydata((q * HS + HO).tolist(), [], F[on].tolist()); me.uv_layers.new(name='UVMap')
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); return to_mesh(bm, 'liner')
    if not SKATER: PARTS.append(('Liner', 'gear', 'head', liner(), None, 1400, 300, swatch('dark') if GOALIE else None)); dense['Liner'] = None
    LO, HI = np.array([-1.25, -.05, -.6]), np.array([1.25, 2.2, .6])
    if SKATER:
        P1 = json.loads(open(os.path.join(root, 'src', 'game', 'Player3DModel.js'), encoding='utf-8').read().split('_DATA = ', 1)[1].rstrip().rstrip(';')); LO, HI = map(np.array, P1['range'])
    out = {'joints': JOINTS, 'bind': [[round(float(x), 5) for x in bind[j].T.ravel()] for j in JOINTS], 'range': [LO.tolist(), HI.tolist()], 'rest': r, 'geo': GEO, 'kits': json.load(open(os.path.join(cache, who + '_kits.json'))),
           'head': {'scale': round(HS * 2.05, 5), 'pos': [round(float(x), 5) for x in game(HO)[0]], 'neck': NECK}, 'lods': {}}
    if GOALIE: out['art'] = ART
    elif SKATER:
        out['kits'] = {}; out['geo'] = dict(GEO, arm0=P1['geo']['arm0'], arm1=P1['geo']['arm1'])       # manica tirata su: la grafica della divisa si raccoglie tutta fino all'orlo
        out['grip'] = {s: [round(float(x), 4) for x in (np.linalg.inv(bind['elbow' + s]) @ np.r_[game([[HANDX, g * HOLLOW[0], HOLLOW[1]]])[0], 1])[:3]] for s, g in (('L', 1), ('R', -1))}; print('C3D presa', out['grip'], P1['grip'])
        out['tones'] = json.load(open(os.path.join(cache, 'tones.json')))
    else: out['tones'] = json.load(open(os.path.join(cache, 'tones.json')))
    show = {}
    for lod, bt, st in (('hi', 8500, 2700), ('lo', 2000, 700)):
        jersey = jersey_mesh(bt + 2 * st); L = [('Jersey_Body', 'body', 'body', body_mesh(jersey), dj, None)] + [('Sleeve_' + s, 'sleeve', 'sleeve', sleeve_mesh(jersey, i), dj, None) for s, i in (('L', 1), ('R', 2))]
        for n, mat, kind, me, k, hi, lo, art in PARTS: q = reduce(me, hi if lod == 'hi' else lo); slot_uv(q, k) if mat != 'chrome' else None; L.append((n, mat, kind, q, dense[n], art))
        if who == 'referee': a, b = visor(lod); L += [('Visor', 'visor', 'head', a, None, None), ('Visor_Edge', 'steel', 'head', b, None, None), ('Strap', 'pad', 'head', strap(lod), None, None)]
        out['lods'][lod] = {n: P1['lods'][lod][n] for n in ('Visor', 'Visor_Edge')} if SKATER and not WOMAN else {}; tot = {}
        for name, mat, kind, me, dn, art in L:
            P, G, NN, uv, A, T = arrays(name, me, dn, art); W = weights(kind, P); idx = np.argsort(-W, axis=1)[:, :4]; w = np.take_along_axis(W, idx, 1); w /= w.sum(1)[:, None]; q = np.round(w * 255).astype(int); q[:, 0] += 255 - q.sum(1)
            assert len(P) < 65536 and (G >= LO).all() and (G <= HI).all(), (name, G.min(0), G.max(0))
            e = out['lods'][lod][name] = {'mat': mat, 'n': len(P), 'pos': b64(np.round((G - LO) / (HI - LO) * 65535 - 32768).astype(np.int16)), 'nrm': b64(np.round(NN * 127).astype(np.int8)), 'uv': b64(np.round(np.clip(uv, 0, 1) * 65535).astype(np.uint16)),
                                          'si': b64(idx.astype(np.uint8)), 'sw': b64(q.astype(np.uint8)), 'index': b64(T.astype(np.uint16))}
            if WOMAN and mat == 'chrome': im = image(11); h, w_ = im.shape[:2]; e['col'] = b64(np.round(im[((1 - uv[:, 1]) * h).astype(int).clip(0, h - 1), (uv[:, 0] * w_).astype(int).clip(0, w_ - 1)] * 255).astype(np.uint8))
            if art: e['art'] = b64(np.round(A * 65535).astype(np.uint16))
            tot[name] = len(T)
            if lod == 'hi': show[name] = (mat, P, uv, A if art else None, T)
        print('C3D', who, lod, sum(tot.values()), 'triangoli', tot)
        if lod == 'hi': print('C3D stoffa: larghezza', round(max(q[0] for q in stretch), 3), 'altezza', round(min(q[1] for q in stretch), 3), round(max(q[1] for q in stretch), 3))
    with open(os.path.join(root, 'src', 'game', JSNAME[who] + 'Model.js'), 'w', encoding='utf-8', newline='\n') as f:
        f.write('// GENERATO da tools/generate_characters3d.py: non modificare a mano.\n// Uso: src/game/%s.js\nwindow.HIL_%s_DATA = ' % (JSNAME[who], JSNAME[who].upper()) + json.dumps(out, separators=(',', ':')) + ';\n')

    def save(arr, name, color):
        a = arr if arr.ndim == 3 else np.repeat(arr[..., None], 3, 2); im = bpy.data.images.new(name, AW, AH, alpha=False); im.colorspace_settings.name = color
        im.pixels = np.concatenate([a, np.ones(a.shape[:2] + (1,))], 2)[::-1].astype(np.float32).ravel(); im.filepath_raw = os.path.join(cache, name + '.png'); im.file_format = 'PNG'; im.save(); return im
    save(atlas, who + '_gear', 'sRGB'); save(amask, who + '_gear_mask', 'Non-Color')

    # ------------------------------------------------------------------ file Blender e GLB, posa a T: colori delle foto
    view = atlas.copy(); m = amask[..., None]; base = srgb(np.clip(lin(atlas) * 1.6, 0, 1))
    tint = np.ones((AH, AW, 3)) * .82
    def zone(k, c): x, y, s = SLOT[k]; tint[y:y + s, x:x + s] = c
    if GOALIE: zone(4, (.09, .13, .30))
    elif WOMAN: [zone(k, (.03, .04, .09)) for k in (1, 2, 14, 15, 7, 8)]; zone(9, (.10, .055, .035))
    elif SKATER: zone(4, (.03, .04, .09)); zone(9, (.03, .04, .09)); [zone(k, (.62, .42, .33)) for k in (10, 11)]
    else:
        t = out['tones'][V0['id']]; c = np.array([int(t[i:i + 2], 16) / 255 for i in (1, 3, 5)]); [zone(k, c) for k in ((9, 10) if REFW else (8, 9))]
        if REFW: zone(8, (.10, .055, .035)); zone(3, (.10, .055, .035))
    view = view * (1 - m) + srgb(np.clip(lin(atlas) * 1.6 * lin(tint), 0, 1)) * m; gimg = save(view.astype(np.float32), who + '_gear_view', 'sRGB')
    pic = lambda f: bpy.data.images.load(f)
    def material(name, col, rough=.6, metal=0., img=None, alpha=1.):
        q = bpy.data.materials.new(name); q.use_nodes = True; b = next(x for x in q.node_tree.nodes if x.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
        if img: t = q.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img; q.node_tree.links.new(t.outputs[0], b.inputs['Base Color'])
        if alpha < 1: b.inputs['Alpha'].default_value = alpha; q.surface_render_method = 'BLENDED'
        return q
    kd = os.path.join(root, 'assets', ASSETS[who], 'kits') if not SKATER else os.path.join(cache, who, 'kits'); kits = {k: [material(f'Maglia {k} - {t}', (1, 1, 1), .75, 0, pic(os.path.join(kd, f'{k}_{f}.jpg'))) for t, f in (('busto', 'body'), ('maniche', 'sleeve'))] for k in C['kits']}
    for v in kits.values():
        for q in v: q.use_fake_user = True
    first = kits[C['kits'][0]]
    M = {'hair': None, 'body': first[0], 'sleeve': first[1], 'gear': material('Attrezzatura', (1, 1, 1), .55, 0, gimg), 'steel': material('Acciaio', (.03, .03, .035), .35, .6), 'pad': material('Cinturino', (.012,) * 3, .8), 'visor': material('Visiera', (.9, .95, 1), .04, 0, None, .16)}
    M['hair'] = M['gear']
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    sc = bpy.context.scene; sc.name = {'goalie': 'Portiere', 'referee': 'Arbitro', 'referee_w': 'Arbitra'}.get(who, 'Giocatrice' if WOMAN else 'Giocatore 2'); col = bpy.data.collections.new(sc.name + ' finito'); sc.collection.children.link(col)
    def obj(name, P, uv, T, mat):
        me = bpy.data.meshes.new(name); me.from_pydata(P.tolist(), [], T.tolist()); u = me.uv_layers.new(name='UVMap').data
        for l in me.loops: u[l.index].uv = uv[l.vertex_index]
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7); bm.to_mesh(me); bm.free()
        for p in me.polygons: p.use_smooth = True
        me.materials.append(mat); o = bpy.data.objects.new(name, me); col.objects.link(o); return o
    if SKATER:
        M.update({k: M['gear'] for k in ('pants', 'glove', 'helmet', 'sock', 'skin', 'hair')}, chrome=material('Griglia', (.55, .56, .58), .3, .7), strap=material('Cinturino chiaro', (.8, .77, .7), .8))
        for n in () if WOMAN else ('Visor', 'Visor_Edge'):
            e = P1['lods']['hi'][n]; q = LO + (raw(e['pos'], np.int16).reshape(-1, 3) + 32768.) / 65535 * (HI - LO); show[n] = (e['mat'], ungame(q), raw(e['uv'], np.uint16).reshape(-1, 2) / 65535, None, raw(e['index'], np.uint16).reshape(-1, 3))
    for name, (mat, P, uv, A, T) in show.items(): obj(name, P, uv, T, M[mat])
    skin = material('Pelle', (1, 1, 1), .6, 0, pic(os.path.join(root, 'tools', '.cache', 'player3d', 'heads', V0['id'] + '.jpg')))
    obj('Head', H * HS + HO, raw(hd['uv'], np.uint16).reshape(-1, 2) / 65535, raw(hd['index'], np.uint16).reshape(-1, 3), skin)
    for o in col.objects: o.select_set(True)
    bpy.context.view_layer.objects.active = col.objects['Head']
    bpy.ops.export_scene.gltf(filepath=os.path.join(root, 'models', who + '.glb'), export_format='GLB', use_selection=True, export_image_format='JPEG', export_jpeg_quality=92, export_animations=False)
    if blend:
        # accanto al modello finito, in una raccolta spenta, l'originale di Tripo
        ex = bpy.data.collections.new('Originale Tripo'); sc.collection.children.link(ex); old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(root, 'models', who + '_tripo_textured.glb'))
        for o in [o for o in bpy.data.objects if o not in old]:
            for q in list(o.users_collection): q.objects.unlink(o)
            ex.objects.link(o)
        ex.hide_render = True; bpy.context.view_layer.layer_collection.children[ex.name].hide_viewport = True
        for d in (bpy.data.meshes, bpy.data.materials, bpy.data.images):
            for x in [x for x in d if not x.users]: d.remove(x)
        for scr in bpy.data.screens:
            for ar in scr.areas:
                for sp in ar.spaces:
                    if sp.type == 'VIEW_3D': sp.shading.type = 'MATERIAL'
        bpy.ops.file.pack_all(); bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(root, 'models', who + '.blend'), compress=False)


if __name__ == '__main__':
    if '--' in sys.argv and IN_BLENDER: a = sys.argv[sys.argv.index('--') + 1:]; inside(a[0], a[1], a[2] == '1')
    else: outside()
