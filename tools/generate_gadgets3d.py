"""Gadget: i modelli di Tripo di bandiera (foto "model images/flag.jpeg"), mano di gommapiuma ("hand.jpeg") e borraccia del portiere ("borraccia.jpeg").

Sorgenti:  models/flag_tripo_textured.glb, models/hand_tripo_textured.glb, models/bottle_tripo_textured.glb
Come per le persone (tools/generate_people3d.py): la mesh di Tripo si alleggerisce (tre livelli), le normali restano quelle
della superficie fitta e la texture di Tripo, dove c'è il blu, diventa neutra: il colore della squadra lo mette
src/game/Gadgets3D.js con la maschera. Pieghe e solchi delle dita sono scuriti nella texture, così si leggono anche da lontano.
Uscite: src/game/Gadgets3DModel.js, assets/gadgets3d/NOME.jpg, NOME_mask.png, models/NOME.blend (con l'originale, spento)
Uso:  python tools/generate_gadgets3d.py . [--only flag|hand|bottle] [--blender PERCORSO]      (numpy, scipy, Pillow e Blender 5)
"""
import os, sys, json, base64
import numpy as np

TRIS = {'flag': dict(hi=9000, lo=3000, crowd=1100), 'hand': dict(hi=7000, lo=2200, crowd=700), 'bottle': dict(hi=6000, lo=1500, crowd=400)}
HEIGHT, GRIP = {'flag': .78, 'hand': .46, 'bottle': .29}, {'flag': .13, 'hand': .045, 'bottle': .145}       # metri; impugnatura dal fondo, quanto la mano copre il polso
TEX = 1024


def place(name, v, M):
    """da Tripo (davanti +X, sinistra +Y, alto +Z) al gioco. Bandiera: asta +Y dall'impugnatura, telo verso +Z. Mano destra: polso all'origine, dito -Y, palmo -X, pollice -Z. Borraccia: beccuccio verso +Y dal pugno"""
    q = (v - M['c']) * M['s']
    if name == 'bottle': return np.stack([-q[:, 0], q[:, 2] - GRIP['bottle'], q[:, 1]], 1)
    return np.stack([-q[:, 0], q[:, 2] - GRIP['flag'], q[:, 1]], 1) if name == 'flag' else np.stack([-q[:, 0] * 1.2, GRIP['hand'] - q[:, 2], -q[:, 1]], 1)


def in_blender(cache, root, name):
    import bpy, bmesh
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; ex = bpy.data.collections.new('Originale Tripo'); sc.collection.children.link(ex)
    bpy.ops.import_scene.gltf(filepath=os.path.join(root, 'models', name + '_tripo_textured.glb')); src = [o for o in bpy.data.objects if o.type == 'MESH'][0]
    g = lambda c, k, w, ty: (lambda a: (c.foreach_get(k, a), a)[1])(np.zeros(len(c) * w, ty)).reshape(-1, w)
    im = [n.image for n in src.data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE'][0]; W, H = im.size; pix = np.array(im.pixels[:], np.float32).reshape(H, W, -1)[::-1, :, :3]
    me = src.data.copy(); me.transform(src.matrix_world); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    V, E = g(me.vertices, 'co', 3, np.float32).astype(float), g(me.edges, 'vertices', 2, np.int32); me.calc_loop_triangles(); T, L = g(me.loop_triangles, 'vertices', 3, np.int32), g(me.loop_triangles, 'loops', 3, np.int32); UV = g(me.uv_layers[0].data, 'uv', 2, np.float32); n = len(V)
    lo, hi = V.min(0), V.max(0); s = HEIGHT[name] / (hi[2] - lo[2]); q = V[V[:, 2] < lo[2] + .15]; M = dict(c=np.array([*(q.min(0) + q.max(0))[:2] / 2, lo[2]]), s=s)
    unit = lambda a: a / (np.linalg.norm(a, axis=1)[:, None] + 1e-12); add = lambda i, w: np.stack([np.bincount(i, w[:, j], n) for j in range(w.shape[1])], 1)
    def normals(P, T, m):
        f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); return unit(sum(np.stack([np.bincount(T[:, j], f[:, k], m) for k in range(3)], 1) for j in range(3)))
    G = place(name, V, M); N = normals(G, T, n); deg = np.bincount(E.ravel(), minlength=n)[:, None] + 1; mean = lambda a: (a + add(E[:, 0], a[E[:, 1]]) + add(E[:, 1], a[E[:, 0]])) / deg
    # cavità: quanto un punto sta sotto la superficie lisciata attorno a lui (fine e larga)
    P, cav = V.copy(), np.zeros(n); NV = normals(V, T, n)
    for i in range(160):
        P = mean(P)
        if i in (11, 159): cav = np.maximum(cav, np.clip(((P - V) * NV).sum(1) * (260 if i == 11 else 60), 0, 1))
    for _ in range(3): N = unit(mean(N))
    np.savez(os.path.join(cache, name + '_dense.npz'), uv=UV[L.ravel()], cav=cav[T.ravel()], pix=pix)
    from mathutils.kdtree import KDTree
    pick = np.arange(0, n, max(1, n // 60000)); tree = KDTree(len(pick))
    for i, j in enumerate(pick): tree.insert(G[j], i)
    tree.balance(); DN = N[pick]; b64 = lambda a: base64.b64encode(a.tobytes()).decode('ascii'); R = round(float(np.abs(G).max()) * 1.02, 5); out = {'range': R, 'min': G.min(0).round(4).tolist(), 'max': G.max(0).round(4).tolist(), 'lods': {}}
    col = bpy.data.collections.new(name + ' finito'); sc.collection.children.link(col)
    for lod, tris in TRIS[name].items():
        o = bpy.data.objects.new('t', me); sc.collection.objects.link(o); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / len(T); m.use_collapse_triangulate = True
        r = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); r.calc_loop_triangles()
        co, vi, uv, t = g(r.vertices, 'co', 3, np.float32).astype(float), g(r.loops, 'vertex_index', 1, np.int32)[:, 0], g(r.uv_layers[0].data, 'uv', 2, np.float32), g(r.loop_triangles, 'loops', 3, np.int32); own = normals(place(name, co, M), g(r.loop_triangles, 'vertices', 3, np.int32), len(co))
        _, first, inv = np.unique(np.c_[vi, np.round(uv * 8192).astype(np.int64)], axis=0, return_index=True, return_inverse=True); p = place(name, co[vi[first]], M); nv = own[vi[first]]
        for i in range(len(p)):                                   # normale della superficie fitta, dalla parte giusta del telo
            for _, j, _ in tree.find_n(p[i], 8):
                if DN[j] @ nv[i] > .3: nv[i] = DN[j]; break
        ix = inv.reshape(-1)[t]; out['lods'][lod] = {'pos': b64(np.round(p / R * 32767).astype(np.int16)), 'nrm': b64(np.round(nv * 127).astype(np.int8)), 'uv': b64(np.round(np.clip(uv[first], 0, 1) * 65535).astype(np.uint16)), 'index': b64(ix.astype(np.uint16))}
        print('GADGET', name, lod, len(ix), 'triangoli', len(p), 'vertici')
        if lod == 'hi': r.name = name; r.shade_smooth(); f = bpy.data.objects.new(name, r); col.objects.link(f)
    print('GADGET', name, 'misure', out['min'], out['max']); json.dump(out, open(os.path.join(cache, name + '.json'), 'w'))
    # file Blender: il modello leggero acceso, l'originale spento
    for c in list(src.users_collection): c.objects.unlink(src)
    ex.objects.link(src); ex.hide_render = True; bpy.context.view_layer.layer_collection.children[ex.name].hide_viewport = True
    for o in [o for o in bpy.data.objects if o.type != 'MESH']: bpy.data.objects.remove(o)
    bpy.data.meshes.remove(me); bpy.ops.file.pack_all(); bpy.context.preferences.filepaths.save_version = 0; bpy.ops.wm.save_as_mainfile(filepath=os.path.join(root, 'models', name + '.blend'), compress=True)


def texture(cache, out, name):
    """dove c'è il blu della foto resta luminanza / mediana / 1,6 (come tools/generate_people3d.py), altrove i colori di Tripo"""
    from PIL import Image
    from scipy import ndimage as nd
    d = np.load(os.path.join(cache, name + '_dense.npz')); im = np.asarray(Image.fromarray((np.clip(d['pix'], 0, 1) * 255).astype(np.uint8)).resize((TEX, TEX), Image.LANCZOS)) / 255.; uv = d['uv']
    ij = ((1 - uv[:, 1]) * TEX).astype(int).clip(0, TEX - 1), (uv[:, 0] * TEX).astype(int).clip(0, TEX - 1); num, den = np.zeros((TEX, TEX)), np.zeros((TEX, TEX)); np.add.at(num, ij, d['cav']); np.add.at(den, ij, 1)
    on = den > 0; j = nd.distance_transform_edt(~on, return_distances=False, return_indices=True); cav = nd.gaussian_filter((num / np.maximum(den, 1))[j[0], j[1]], .7); near = nd.binary_dilation(on, iterations=4)
    ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); mask = ss(.02, .10, im[..., 2] - im[..., 0]) if name != 'hand' else np.ones((TEX, TEX)); mask = nd.median_filter(mask, 5)
    lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055)
    l = lin(im) @ np.array([.2126, .7152, .0722]); neutral = np.clip(l / np.median(l[near & (mask > .8)]), .35, 1.6) * (1 - .72 * cav) / 1.6; r = im * (1 - mask[..., None]) + srgb(neutral)[..., None] * mask[..., None]
    Image.fromarray((np.clip(r, 0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(out, name + '.jpg'), quality=86, optimize=True)
    if name != 'hand': Image.fromarray((mask * 255).astype(np.uint8)).resize((512, 512), Image.BOX).save(os.path.join(out, name + '_mask.png'), optimize=True)


def outside():
    import argparse, subprocess
    from concurrent.futures import ThreadPoolExecutor
    p = argparse.ArgumentParser(); p.add_argument('root'); p.add_argument('--only', choices=list(TRIS)); p.add_argument('--blender', default=r'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe'); A = p.parse_args()
    root = os.path.abspath(A.root); cache = os.path.join(root, 'tools', '.cache', 'gadgets3d'); out = os.path.join(root, 'assets', 'gadgets3d'); os.makedirs(cache, exist_ok=True); os.makedirs(out, exist_ok=True)
    def one(name):
        r = subprocess.run([A.blender, '-b', '--factory-startup', '--python-exit-code', '3', '--python', os.path.abspath(__file__), '--', name, cache, root], capture_output=True, text=True, encoding='utf-8', errors='replace')
        if r.returncode: raise RuntimeError(r.stdout[-2500:] + r.stderr[-2500:])
        texture(cache, out, name); return '\n'.join(l for l in r.stdout.splitlines() if l.startswith('GADGET'))
    with ThreadPoolExecutor(2) as x: print('\n'.join(x.map(one, [A.only] if A.only else TRIS)))
    js = {n: json.load(open(os.path.join(cache, n + '.json'))) for n in TRIS}
    open(os.path.join(root, 'src', 'game', 'Gadgets3DModel.js'), 'w', encoding='utf-8', newline='\n').write('// GENERATO da tools/generate_gadgets3d.py: non modificare a mano. Uso: src/game/Gadgets3D.js\nwindow.HIL_GADGETS3D_DATA = ' + json.dumps(js, separators=(',', ':')) + ';\n')


if __name__ == '__main__':
    if '--' in sys.argv: a = sys.argv[sys.argv.index('--') + 1:]; in_blender(a[1], a[2], a[0])
    else: outside()
