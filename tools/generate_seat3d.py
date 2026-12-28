"""Seggiolino da tribuna: il modello di Tripo della foto "model images/seat.png".

Sorgente:  models/seat_tripo_textured.glb
La mesh di Tripo si alleggerisce in tre livelli (vicino, medio, lontano); le normali restano quelle della superficie fitta.
Il guscio diventa neutro, così il colore lo mette il palazzetto; la targhetta bianca resta bianca, senza il numero 10 della foto
(sarebbe lo stesso su tutti i posti). Per vertice c'è solo un valore: 1 = targhetta, 0 = guscio.
Gioco: davanti +X, alto +Y, larghezza su Z, origine sotto al centro del guscio; metri.
Uscite: src/graphics/Seats3DModel.js, models/seat.blend (con l'originale, spento)
Uso:  python tools/generate_seat3d.py . [--blender PERCORSO]      (Blender 5)
"""
import os, sys, json, base64

TRIS = dict(hi=1800, mid=520, far=130)
WIDTH = .45


def in_blender(root):
    import bpy, bmesh
    import numpy as np
    from mathutils.kdtree import KDTree
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; ex = bpy.data.collections.new('Originale Tripo'); sc.collection.children.link(ex)
    bpy.ops.import_scene.gltf(filepath=os.path.join(root, 'models', 'seat_tripo_textured.glb')); src = next(o for o in bpy.data.objects if o.type == 'MESH')
    g = lambda c, k, w, ty: (lambda a: (c.foreach_get(k, a), a)[1])(np.zeros(len(c) * w, ty)).reshape(-1, w)
    im = next(n.image for n in src.data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE'); W, H = im.size; pix = np.array(im.pixels[:], np.float32).reshape(H, W, -1)[:, :, :3]
    me = src.data.copy(); me.transform(src.matrix_world); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    V = g(me.vertices, 'co', 3, np.float32).astype(float); me.calc_loop_triangles(); T, L = g(me.loop_triangles, 'vertices', 3, np.int32), g(me.loop_triangles, 'loops', 3, np.int32); UV = g(me.uv_layers[0].data, 'uv', 2, np.float32)
    lo, hi = V.min(0), V.max(0); s = WIDTH / (hi[1] - lo[1]); c = np.array([*(lo + hi)[:2] / 2, lo[2]])
    game = lambda v: (lambda q: np.stack([q[:, 0], q[:, 2], -q[:, 1]], 1))((v - c) * s)
    unit = lambda a: a / (np.linalg.norm(a, axis=1)[:, None] + 1e-12)
    def normals(P, T):
        f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); N = np.zeros_like(P)
        for j in range(3): np.add.at(N, T[:, j], f)
        return unit(N)
    G = game(V); N = normals(G, T)
    # targhetta: la zona chiara sul bordo davanti; il 10 è scuro ma sta dentro il suo rettangolo
    uv = UV[L].mean(1); rgb = pix[(uv[:, 1] * H).astype(int).clip(0, H - 1), (uv[:, 0] * W).astype(int).clip(0, W - 1)]; C = G[T].mean(1)
    white = (rgb.min(1) > .55) & (rgb.max(1) - rgb.min(1) < .15); print('SEAT chiare', int(white.sum()), C[white].min(0).round(3), C[white].max(0).round(3), 'percentili', np.percentile(C[white], (3, 97), 0).round(3).tolist())
    pick = np.arange(0, len(V), max(1, len(V) // 60000)); tree = KDTree(len(pick)); [tree.insert(G[j], i) for i, j in enumerate(pick)]; tree.balance(); DN = N[pick]
    a, b = np.percentile(C[white], (2, 98), 0); a -= .004; b += .004
    b64 = lambda x: base64.b64encode(x.tobytes()).decode('ascii'); R = round(float(np.abs(G).max()) * 1.02, 5); out = {'range': R, 'min': G.min(0).round(4).tolist(), 'max': G.max(0).round(4).tolist(), 'plate': [a.round(4).tolist(), b.round(4).tolist()], 'lods': {}}
    col = bpy.data.collections.new('Seggiolino finito'); sc.collection.children.link(col)
    for lod, n in TRIS.items():
        o = bpy.data.objects.new('t', me); sc.collection.objects.link(o); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = n / len(T); m.use_collapse_triangulate = True
        r = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); r.calc_loop_triangles()
        P = game(g(r.vertices, 'co', 3, np.float32).astype(float)); t = g(r.loop_triangles, 'vertices', 3, np.int32); nv = normals(P, t)
        for i in range(len(P)):
            for _, j, _ in tree.find_n(P[i], 8):
                if DN[j] @ nv[i] > .4: nv[i] = DN[j]; break
        # targhetta: i suoi triangoli hanno vertici propri, in coda
        cc = P[t].mean(1); on = ((cc > a - .003) & (cc < b + .003)).all(1) & (np.abs(cc[:, 0] - (a[0] + b[0]) / 2) < .012) if lod == 'hi' else np.zeros(len(t), bool); first = len(P)
        ids = np.unique(t[on]); mp = np.arange(len(P)); mp[ids] = first + np.arange(len(ids)); P, nv = np.r_[P, P[ids]], np.r_[nv, nv[ids]]; t = t.copy(); t[on] = mp[t[on]]; print('SEAT', lod, 'targhetta', int(on.sum()))
        out['lods'][lod] = {'plate': first, 'pos': b64(np.round(P / R * 32767).astype(np.int16)), 'nrm': b64(np.round(nv * 127).astype(np.int8)), 'index': b64(t.astype(np.uint16))}
        print('SEAT', lod, len(t), 'triangoli', len(P), 'vertici')
        r.name = 'Seggiolino_' + lod; r.shade_smooth(); f = bpy.data.objects.new(r.name, r); col.objects.link(f); f.location.y = {'hi': 0, 'mid': 1.3, 'far': 2.6}[lod]
    k = (np.abs(V[:, 1] - c[1]) * s < .12) & (G[:, 0] > .02) & (G[:, 0] < .13) & (N[:, 1] > .8); out['pan'] = round(float(np.median(G[k, 1])), 4)      # piano della seduta
    print('SEAT piano', out['pan']); print('SEAT misure', out['min'], out['max'], 'targhetta', out['plate'])
    open(os.path.join(root, 'src', 'graphics', 'Seats3DModel.js'), 'w', encoding='utf-8', newline='\n').write('// GENERATO da tools/generate_seat3d.py: non modificare a mano. Uso: src/graphics/Seats3D.js\nwindow.HIL_SEATS3D_DATA = ' + json.dumps(out, separators=(',', ':')) + ';\n')
    for q in list(src.users_collection): q.objects.unlink(src)
    ex.objects.link(src); ex.hide_render = True; bpy.context.view_layer.layer_collection.children[ex.name].hide_viewport = True
    for o in [o for o in bpy.data.objects if o.type != 'MESH']: bpy.data.objects.remove(o)
    bpy.data.meshes.remove(me); bpy.ops.file.pack_all(); bpy.context.preferences.filepaths.save_version = 0; bpy.ops.wm.save_as_mainfile(filepath=os.path.join(root, 'models', 'seat.blend'), compress=True)
    # immagine di controllo
    if os.environ.get('SEAT_SHOT'):
        import math
        from mathutils import Vector
        s = sc; s.render.engine = 'BLENDER_WORKBENCH'; s.display.shading.light = 'STUDIO'; s.render.resolution_x, s.render.resolution_y = 1500, 620; cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(cam); s.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = 4.2
        d = Vector((1, .35, .6)).normalized(); cam.location = Vector((0, 1.3, 0)) + d * 9; cam.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); s.render.filepath = os.environ['SEAT_SHOT']; bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    if '--' in sys.argv: in_blender(sys.argv[sys.argv.index('--') + 1])
    else:
        import argparse, subprocess
        p = argparse.ArgumentParser(); p.add_argument('root'); p.add_argument('--blender', default=r'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe'); A = p.parse_args(); root = os.path.abspath(A.root)
        r = subprocess.run([A.blender, '-b', '--factory-startup', '--python-exit-code', '3', '--python', os.path.abspath(__file__), '--', root], capture_output=True, text=True, encoding='utf-8', errors='replace')
        print('\n'.join(l for l in r.stdout.splitlines() if l.startswith('SEAT')))
        if r.returncode: sys.exit(r.stdout[-2500:] + r.stderr[-2500:])
