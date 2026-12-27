"""Porta da hockey dal modello di Tripo (models/porta_tripo_textured.glb, foto "model images/porta.jpg").

Tiene la struttura (telaio rosso imbottito, base fasciata, ripiano, montante) e rifà solo la rete:
  1. voxel da 2 mm: tutto ciò che è più sottile dei tubi (i cordini) si toglie con un'apertura morfologica;
  2. superficie della struttura, alleggerita in Blender (collasso degli spigoli) e con UV nuove;
  3. misure del gioco: scala unica, e allungati solo i tratti dritti (traversa, ripiano, base): pali e angoli restano quelli;
  4. colori riportati dalla texture di Tripo, al posto delle scritte della foto, sulla traversa c'è "HIL";
  5. rete: superficie semplice che segue il drappeggio di quella di Tripo; le maglie le disegna src/game/Goal3D.js.
Uscite: src/game/Goal3DModel.js, assets/goal3d/goal.jpg, models/porta.blend.
Uso:  python tools/generate_goal3d.py . [--blender PERCORSO]      (numpy, scipy, scikit-image, Pillow e Blender 5)
"""
import os, sys
import numpy as np

LOGO = 'HIL'
W, H, D, TRIS, TEX = 3.7, 1.35, 1.19, 9000, 2048                    # assi di pali e traversa, ingombro dietro (metri)
VOX, THIN = .002, .008                                              # unità di Tripo: lato del voxel, mezzo spessore minimo dei tubi
DEAD, STRETCH = .03, .26                                            # tratto centrale (montante) e fine del tratto allungato


def game(p, M):
    """dalle coordinate di Tripo (x avanti, y larghezza, z su) a quelle del gioco (x larghezza, y su, z avanti)"""
    s = M['s']; a = np.abs(p[:, 1]); f = np.clip((a - DEAD) / (STRETCH - DEAD), 0, 1); dx = p[:, 0] - M['xp']
    back = np.clip((-dx - .04) / (M['xp'] - M['xb'] - .04), 0, 1)
    return np.stack([np.sign(p[:, 1]) * (s * a + (W / 2 - s * M['yp']) * f), s * (p[:, 2] - M['z0']), s * dx - (D - s * (M['xp'] - M['xb'])) * back], 1)


def in_blender(cache, root, step):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    def mesh(name, v, t):
        m = bpy.data.meshes.new(name); m.from_pydata(v.tolist(), [], t.tolist()); o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o); return o
    if step == 'dump':
        bpy.ops.import_scene.gltf(filepath=os.path.join(root, 'models', 'porta_tripo_textured.glb'))
        m = [o for o in bpy.data.objects if o.type == 'MESH'][0]; m.data.transform(m.matrix_world); m = m.data; m.calc_loop_triangles()
        g = lambda c, k, n, ty: (lambda a: (c.foreach_get(k, a), a)[1])(np.zeros(len(c) * n, ty))
        v, t, l, uv = g(m.vertices, 'co', 3, np.float32), g(m.loop_triangles, 'vertices', 3, np.int32), g(m.loop_triangles, 'loops', 3, np.int32), g(m.uv_layers[0].data, 'uv', 2, np.float32)
        im = [i for i in bpy.data.images if i.size[0]][0]; im.filepath_raw = os.path.join(cache, 'tripo.png'); im.file_format = 'PNG'; im.save()
        np.savez(os.path.join(cache, 'tripo.npz'), v=v.reshape(-1, 3), t=t.reshape(-1, 3), uv=uv.reshape(-1, 2)[l].reshape(-1, 3, 2))
    if step == 'light':
        d = np.load(os.path.join(cache, 'solid.npz')); o = mesh('porta', d['v'], d['t']); bpy.context.view_layer.objects.active = o; o.select_set(True)
        k = o.modifiers.new('d', 'DECIMATE'); k.ratio = TRIS / len(d['t']); k.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')
        m = o.data; v = np.zeros(len(m.vertices) * 3, np.float32); m.vertices.foreach_get('co', v); v = v.reshape(-1, 3)
        M = {k: float(d[k]) for k in ('s', 'xp', 'yp', 'z0', 'xb')}; m.vertices.foreach_set('co', game(v, M).astype(np.float32).ravel()); m.update()
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.003); bpy.ops.object.mode_set(mode='OBJECT')
        m.shade_smooth(); m.calc_loop_triangles(); T = np.array([t.vertices[:] for t in m.loop_triangles]); L = np.array([t.loops[:] for t in m.loop_triangles])
        uv = np.zeros(len(m.loops) * 2, np.float32); m.uv_layers[0].data.foreach_get('uv', uv); n = np.array([x.normal[:] for x in m.vertices])
        np.savez(os.path.join(cache, 'light.npz'), v0=v, v=game(v, M), n=n, t=T, uv=uv.reshape(-1, 2)[L])
    if step == 'blend':
        d = np.load(os.path.join(cache, 'final.npz')); z = lambda a: np.stack([a[:, 0], -a[:, 2], a[:, 1]], 1)
        for name, img in (('goal_frame', os.path.join(root, 'assets', 'goal3d', 'goal.jpg')), ('goal_net', None)):
            k = name[5:]; o = mesh(name, z(d[k + '_v']), d[k + '_t']); u = o.data.uv_layers.new(name='UVMap'); u.data.foreach_set('uv', d[k + '_uv'][d[k + '_t'].ravel()].astype(np.float32).ravel()); o.data.shade_smooth()
            mt = bpy.data.materials.new(name); mt.use_nodes = True; o.data.materials.append(mt); b = mt.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .42
            if img: n = mt.node_tree.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(img); n.image.pack(); mt.node_tree.links.new(n.outputs['Color'], b.inputs['Base Color'])
            else: w = o.modifiers.new('maglie', 'WIREFRAME'); w.thickness = .006
        bpy.context.preferences.filepaths.save_version = 0; bpy.ops.wm.save_as_mainfile(filepath=os.path.join(root, 'models', 'porta.blend'), compress=True)


def samples(v, t, step, extra=None):
    """punti fitti sulle superfici; extra: attributi per vertice di triangolo (n, 3, k)"""
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]; L = np.max([np.linalg.norm(p, axis=1) for p in (a - b, b - c, c - a)], 0); N = np.maximum(1, np.ceil(L / step)).astype(int); P, E = [], []
    for n in np.unique(N):
        m = N == n
        for i in range(n + 1):
            for j in range(n + 1 - i):
                w = (i / n, j / n, (n - i - j) / n); P.append((a[m] * w[0] + b[m] * w[1] + c[m] * w[2]).astype(np.float32))
                if extra is not None: E.append(sum(extra[m, q] * w[q] for q in range(3)).astype(np.float32))
    return np.concatenate(P), (np.concatenate(E) if E else None)


def outside():
    import argparse, base64, json, subprocess
    from PIL import Image, ImageDraw, ImageFont
    from scipy import ndimage as nd
    from scipy.spatial import cKDTree
    from skimage.measure import marching_cubes
    p = argparse.ArgumentParser(); p.add_argument('root'); p.add_argument('--blender', default=r'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe'); A = p.parse_args()
    root = os.path.abspath(A.root); cache = os.path.join(root, 'tools', '.cache', 'goal3d'); os.makedirs(cache, exist_ok=True); os.makedirs(os.path.join(root, 'assets', 'goal3d'), exist_ok=True)
    C = lambda n: os.path.join(cache, n)
    def blender(step):
        r = subprocess.run([A.blender, '-b', '--factory-startup', '--python-exit-code', '3', '--python', os.path.abspath(__file__), '--', step, cache, root], capture_output=True, text=True, encoding='utf-8', errors='replace')
        if r.returncode: sys.exit(r.stdout[-3000:] + r.stderr[-3000:])
    if not os.path.exists(C('tripo.npz')): blender('dump')
    d = np.load(C('tripo.npz')); v, t, uv = d['v'], d['t'], d['uv']

    # 1. struttura senza cordini
    if not os.path.exists(C('solid.npz')):
        lo = v.min(0) - VOX * 8; dim = np.ceil((v.max(0) - lo) / VOX).astype(int) + 8; occ = np.zeros(dim, bool)
        q = ((samples(v, t, VOX * .7)[0] - lo) / VOX).astype(int); occ[q[:, 0], q[:, 1], q[:, 2]] = True
        lab, _ = nd.label(~occ); sol = lab != lab[0, 0, 0]; del lab
        core = nd.distance_transform_edt(sol).astype(np.float32) * VOX > THIN; lab, n = nd.label(core); core = lab == 1 + np.argmax(np.bincount(lab.ravel())[1:]); del lab
        keep = (nd.distance_transform_edt(~core).astype(np.float32) * VOX <= THIN + VOX) & sol
        far = nd.distance_transform_edt(~keep).astype(np.float32) * VOX
        V, F, _, _ = marching_cubes(nd.gaussian_filter(keep.astype(np.float32), .9), .5); V = (V + .5) * VOX + lo
        P = np.argwhere(keep) * VOX + lo; z0 = P[:, 2].min(); post = P[(np.abs(P[:, 2]) < .08) & (np.abs(P[:, 1]) > .36)]; bar = P[(np.abs(P[:, 1]) < .2) & (P[:, 0] > .15) & (P[:, 2] > .2)]
        mid = lambda a: (np.percentile(a, 2) + np.percentile(a, 98)) / 2
        np.savez(C('solid.npz'), v=V, t=F[:, ::-1], far=far, lo=lo, xp=mid(post[:, 0]), yp=mid(np.abs(post[:, 1])), z0=z0, zc=mid(bar[:, 2]), xb=P[:, 0].min(), s=H / (mid(bar[:, 2]) - z0))
    S = np.load(C('solid.npz')); M = {k: float(S[k]) for k in ('s', 'xp', 'yp', 'z0', 'xb', 'zc')}; print({k: round(x, 4) for k, x in M.items()}, len(S['t']), 'triangoli della struttura piena')
    far, lo = S['far'], S['lo']; away = lambda q: far[tuple(np.clip(((q - lo) / VOX).astype(int), 0, np.array(far.shape) - 1).T)]

    # 2-3. leggera, a misura
    blender('light'); L = np.load(C('light.npz'))

    # 4. colori: ogni texel prende quello del punto più vicino sulla struttura di Tripo
    im = np.asarray(Image.open(C('tripo.png')).convert('RGB')).astype(np.float32); near = away(v[t].mean(1)) < .012
    P, U = samples(v, t[near], .0016, uv[near]); ok = away(P) < .003; P, U = P[ok], U[ok]
    col = np.stack([nd.map_coordinates(im[..., c], [(1 - U[:, 1]) * im.shape[0] - .5, U[:, 0] * im.shape[1] - .5], order=1, mode='nearest') for c in range(3)], 1)
    onbar = (P[:, 2] > M['zc'] - .045) & (P[:, 0] > M['xp'] - .005) & (np.abs(P[:, 1]) < .27); white = onbar & (P[:, 0] > M['xp'] + .012) & (col.min(1) > 150)
    y = np.sort(P[white, 1]); logos = [(np.percentile(y[y < 0], 1) - .008, np.percentile(y[y < 0], 99) + .008), (np.percentile(y[y > 0], 1) - .008, np.percentile(y[y > 0], 99) + .008)]; print('scritte', np.round(logos, 3))
    tree = cKDTree(P); img = np.zeros((TEX, TEX, 3), np.float32); hit = np.zeros((TEX, TEX), bool); X0, X1, UV = L['v0'], L['v'], L['uv'] * TEX; px, py, pp, pg = [], [], [], []
    for k, tri in enumerate(L['t']):
        a, b, c = UV[k]; x0, y0 = np.floor(UV[k].min(0) - 1).astype(int); x1, y1 = np.ceil(UV[k].max(0) + 1).astype(int); gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); gx, gy = gx.ravel(), gy.ravel()
        det = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(det) < 1e-9: continue
        qx, qy = gx + .5 - a[0], gy + .5 - a[1]; wb = (qx * (c[1] - a[1]) - qy * (c[0] - a[0])) / det; wc = (qy * (b[0] - a[0]) - qx * (b[1] - a[1])) / det; e = 1.2 / np.sqrt(abs(det))
        m = (wb > -e) & (wc > -e) & (wb + wc < 1 + e) & (gx >= 0) & (gy >= 0) & (gx < TEX) & (gy < TEX); wb, wc = wb[m, None], wc[m, None]
        px.append(gx[m]); py.append(gy[m]); pp.append(X0[tri[0]] * (1 - wb - wc) + X0[tri[1]] * wb + X0[tri[2]] * wc); pg.append(X1[tri[0]] * (1 - wb - wc) + X1[tri[1]] * wb + X1[tri[2]] * wc)
    px, py, pp, pg = map(np.concatenate, (px, py, pp, pg))
    # traversa: dove Tripo ha le scritte della foto si riporta il rosso di un tratto senza scritte
    q = pp.copy(); bar = (pp[:, 2] > M['zc'] - .045) & (pp[:, 0] > M['xp'] - .045) & (np.abs(pp[:, 1]) < STRETCH + .06); clean = logos[1][1] + .004
    for (a, b), side in zip(logos, (-1, 1)):
        m = bar & (np.sign(pg[:, 0]) == side) & (np.abs(q[:, 1]) < clean) & (np.abs(q[:, 1]) > min(abs(a), abs(b)) - .002); q[m, 1] = side * (clean + (np.abs(pp[m, 1]) * 7 % .02))
    _, i = tree.query(q, k=3, workers=4); c = np.median(col[i], 1)
    # la nostra scritta, al centro di ogni metà: stessa altezza e stessa fascia davanti della traversa di quelle originali
    G = game(P[white], M); turn = lambda a: np.arctan2(a[:, 1] - H, a[:, 2]); lo_a, hi_a = np.percentile(turn(G), [2, 98]); rad = np.median(np.hypot(G[:, 1] - H, G[:, 2])); tall = rad * (hi_a - lo_a); print('fascia della scritta', np.round([lo_a, hi_a, rad, tall], 3))
    font = ImageFont.truetype('ariblk.ttf', 300); bx = font.getbbox(LOGO); pad = 80; word = Image.new('L', (bx[2] - bx[0] + 2 * pad, bx[3] - bx[1])); ImageDraw.Draw(word).text((pad - bx[0], -bx[1]), LOGO, font=font, fill=255)
    word = word.transform(word.size, Image.AFFINE, (1, .22, -.11 * word.height, 0, 1, 0), Image.BICUBIC); ink = np.asarray(word).astype(np.float32) / 255; px_m = tall / ink.shape[0]
    for side in (-1, 1):
        m = bar & (pg[:, 2] > 0); row = (hi_a - turn(pg[m])) * rad / px_m - .5; clm = (pg[m, 0] - side * W * .24) / px_m + ink.shape[1] / 2 - .5
        k = nd.map_coordinates(ink, [row, clm], order=1, cval=0)[:, None]; c[m] = c[m] * (1 - k) + np.array([236, 236, 234]) * k
    # sporco sulla fasciatura bianca: pieno dove tocca terra, a chiazze e strisciate più in alto (coordinate in metri: niente giunte)
    rng = np.random.default_rng(3); cloud = lambda f: (lambda g: nd.map_coordinates(g, ((pg + 3) * np.array(f)).T % 47, order=1))(rng.random((48, 48, 48)))
    big, small, streak = cloud((5, 9, 5)), cloud((23, 31, 23)), cloud((7, 95, 7)); y = pg[:, 1]; ss = lambda e0, e1, q: (lambda t: t * t * (3 - 2 * t))(np.clip((q - e0) / (e1 - e0), 0, 1))
    pale = 1 - ss(25, 60, c[:, 0] - c[:, 1]); low = 1 - ss(.06, .30, y); dirt = np.clip(.40 * (1 - ss(.01, .10, y)) + low * (.34 + .44 * ss(.34, .70, .55 * big + .45 * small)) + .30 * low * ss(.5, .85, streak), 0, .85)
    dirt = np.maximum(dirt, .16 + .16 * ss(.45, .7, big)) * pale; k = dirt[:, None]; c = c * (1 - k) + c * np.array([.46, .41, .34]) * k
    img[TEX - 1 - py, px] = c; hit[TEX - 1 - py, px] = True
    j = nd.distance_transform_edt(~hit, return_distances=False, return_indices=True); img = img[j[0], j[1]]
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(os.path.join(root, 'assets', 'goal3d', 'goal.jpg'), quality=88, optimize=True)

    # 5. rete: distanza dal centro della linea di porta per angolo e altezza, letta dai cordini di Tripo
    N, K = 72, 16; Q = v[away(v) > .01]; top = M['zc'] - .02; Q = Q[Q[:, 2] < top]; bottom = M['z0'] + .07; skel = np.argwhere(far <= 0) * VOX + lo
    ang = lambda a: np.arctan2(-(a[:, 0] - M['xp']), a[:, 1]); rad = lambda a: np.hypot(a[:, 0] - M['xp'], a[:, 1]); th = np.linspace(0, np.pi, N + 1); zs = np.linspace(bottom, M['zc'], K + 1); R = np.full((N + 1, K + 1), np.nan)
    a, r = ang(Q), rad(Q)
    for i in range(N + 1):
        for k in range(1, K):
            m = (np.abs(a - th[i]) < .045) & (np.abs(Q[:, 2] - zs[k]) < .022)
            if m.sum() > 12: R[i, k] = np.percentile(r[m], 60)
    base = skel[skel[:, 2] < M['z0'] + .05]; shelf = skel[(skel[:, 2] > M['zc'] - .03) & (skel[:, 0] < M['xp'] - .035)]
    for B, k in ((base, 0), (shelf, K)):
        ab, rb = ang(B), rad(B)
        for i in range(N + 1):
            m = np.abs(ab - th[i]) < .035
            if m.sum() > 5: R[i, k] = (np.percentile(rb[m], 3) + np.percentile(rb[m], 97)) / 2
    front = skel[skel[:, 0] > M['xp'] - .03]
    for k in range(K + 1):                                          # bordi davanti: lungo i pali, angoli compresi
        b = np.abs(front[np.abs(front[:, 2] - min(zs[k], M['zc'] - .012)) < .004, 1]); w = b[b > b.max() - .06]; R[0, k] = R[N, k] = (w.min() + w.max()) / 2
    ok = np.isfinite(R); w = nd.gaussian_filter(ok.astype(float), 2.5); f = nd.gaussian_filter(np.where(ok, R, 0), 2.5) / np.maximum(w, 1e-6); Z = np.where(ok, R, f); Z2 = nd.gaussian_filter(Z, (1.1, .8), mode='nearest')
    fix = np.zeros_like(ok); fix[[0, N]] = True; fix[:, [0, K]] = ok[:, [0, K]]; Z = np.where(fix, Z, Z2)
    net = np.stack([M['xp'] - np.sin(th)[:, None] * Z, np.cos(th)[:, None] * Z, np.broadcast_to(zs, Z.shape)], -1); g = game(net.reshape(-1, 3), M).reshape(N + 1, K + 1, 3)
    # l'allungamento dei tratti dritti sposta i punti: si ridistribuiscono a passi uguali lungo la porta
    out = np.zeros_like(g)
    for k in range(K + 1):
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(g[:, k], axis=0), axis=1))]; out[:, k] = np.stack([np.interp(np.linspace(0, s[-1], N + 1), s, g[:, k, c]) for c in range(3)], 1)
    cell = lambda a, ax: np.concatenate([np.zeros_like(a.take([0], ax)[..., 0]), np.cumsum(np.linalg.norm(np.diff(a, axis=ax), axis=-1), ax)], ax)
    u, h = np.broadcast_to(cell(out, 0)[:, 3:6].mean(1)[:, None], Z.shape), np.broadcast_to(cell(out, 1).mean(0)[None], Z.shape)
    quad = lambda n, k, o=0: np.array([[o + i * (k + 1) + j, o + (i + 1) * (k + 1) + j, o + i * (k + 1) + j + 1, o + (i + 1) * (k + 1) + j, o + (i + 1) * (k + 1) + j + 1, o + i * (k + 1) + j + 1] for i in range(n) for j in range(k)]).reshape(-1, 3)
    rim = out[:, K]; NX, NZ = 40, 5; xs = np.linspace(rim[1:-1, 0].min(), rim[1:-1, 0].max(), NX + 1); o = np.argsort(rim[:, 0]); mid = rim[np.abs(rim[:, 0]) < W * .3, 2].min()
    deep = np.array([min([rim[i, 2] + (rim[i + 1, 2] - rim[i, 2]) * (x - rim[i, 0]) / (rim[i + 1, 0] - rim[i, 0]) for i in range(N) if (rim[i, 0] - x) * (rim[i + 1, 0] - x) <= 0 and rim[i, 0] != rim[i + 1, 0]] or [0.]) for x in xs * .999])
    roof = np.array([[x, H + .02 - .025 * np.sin(j / NZ * np.pi), z * j / NZ] for x, z in zip(xs, deep) for j in range(NZ + 1)])
    nv = np.concatenate([out.reshape(-1, 3), roof]); nuv = np.concatenate([np.stack([u, h], -1).reshape(-1, 2), roof[:, [0, 2]]]); nt = np.concatenate([quad(N, K), quad(NX, NZ, out.shape[0] * out.shape[1])])

    # vertici unici per la struttura (posizione, UV), poi il file del gioco
    key = np.concatenate([L['t'].reshape(-1, 1), np.round(L['uv'].reshape(-1, 2) * 65535)], 1).astype(np.int64); uq, inv = np.unique(key, axis=0, return_inverse=True); fv, fn, fuv, ft = L['v'][uq[:, 0]], L['n'][uq[:, 0]], uq[:, 1:] / 65535, inv.reshape(-1, 3)
    np.savez(C('final.npz'), frame_v=fv, frame_t=ft, frame_uv=fuv, net_v=nv, net_t=nt, net_uv=nuv)
    enc = lambda a: base64.b64encode(a.tobytes()).decode(); lo2, hi2 = [min(fv.min(), nv.min())] * 3, [max(fv.max(), nv.max())] * 3; qz = lambda a: enc((np.round((a - lo2[0]) / (hi2[0] - lo2[0]) * 65535) - 32768).astype('<i2'))
    data = dict(size=dict(w=W, h=H, d=D), range=[float(lo2[0]), float(hi2[0])], frame=dict(pos=qz(fv), nrm=enc(np.round(fn * 127).astype(np.int8)), uv=enc(np.round(fuv * 65535).astype('<u2')), index=enc(ft.astype('<u2'))),
                net=dict(pos=qz(nv), uv=enc(nuv.astype('<f4')), index=enc(nt.astype('<u2'))))
    out = os.path.join(root, 'src', 'game', 'Goal3DModel.js'); open(out, 'w', encoding='utf-8', newline='\n').write('// GENERATO da tools/generate_goal3d.py: non modificare a mano. Uso: src/game/Goal3D.js\nwindow.HIL_GOAL3D_DATA = ' + json.dumps(data, separators=(',', ':')) + ';\n')
    blender('blend'); print(len(ft), 'triangoli struttura', len(nt), 'rete', round(os.path.getsize(out) / 1e3), 'kB', 'ingombro', fv.min(0).round(3), fv.max(0).round(3))


if '--' in sys.argv and 'bpy' in sys.modules: a = sys.argv[sys.argv.index('--') + 1:]; in_blender(a[1], a[2], a[0])
else: outside()
