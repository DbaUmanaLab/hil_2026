"""Il labrador della tribuna di Cittadella: il modello di Tripo delle foto "model images/dog_*.jpeg".

Sorgente:  models/dog_tripo_textured.glb
La mesh di Tripo si alleggerisce in due livelli (hi, lo); colori e normali restano quelli della superficie fitta. Collo, testa e
coda hanno un perno: nel gioco segue il disco con la testa e scodinzola (src/arenas/cittadella.js).
Uscite: src/game/people3d/labrador.js, assets/people3d/labrador.jpg, _lo.jpg, _mask.png (stesso formato di src/game/People3D.js),
        models/dog.blend (con l'originale, spento)
Uso:  python tools/generate_dog3d.py . [--blender PERCORSO]      (Blender 5)
"""
import os, sys, json, base64

NAME, TALL = 'labrador', .82                                      # altezza da seduto, metri
TRIS, SIZE = dict(hi=16000, lo=4500), dict(hi=2048, lo=1024)
# sistema di Tripo: davanti +X, sinistra +Y, alto +Z. Perni: (x, z)
JOINTS = [('body', None, (0, -.42)), ('neck', 'body', (.17, .20)), ('head', 'neck', (.22, .30)), ('tail', 'body', (-.27, -.33))]


def in_blender(root):
    import bpy, bmesh, math
    import numpy as np
    from mathutils.kdtree import KDTree
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=os.path.join(root, 'models', 'dog_tripo_textured.glb')); bpy.context.view_layer.update(); src = next(o for o in bpy.data.objects if o.type == 'MESH')
    g = lambda c, k, w, ty: (lambda a: (c.foreach_get(k, a), a)[1])(np.zeros(len(c) * w, ty)).reshape(-1, w)
    unit = lambda a: a / (np.linalg.norm(a, axis=1)[:, None] + 1e-12); ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
    me = src.data.copy(); me.transform(src.matrix_world); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    V = g(me.vertices, 'co', 3, np.float32).astype(float); me.calc_loop_triangles(); T = g(me.loop_triangles, 'vertices', 3, np.int32); lo, hi = V.min(0), V.max(0); S = TALL / (hi[2] - lo[2])
    game = lambda v: np.stack([-v[:, 1], v[:, 2] - lo[2], -v[:, 0]], 1) * S      # nel gioco: davanti -Z, sinistra -X, alto +Y
    N = np.zeros_like(V); f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); [np.add.at(N, T[:, j], f) for j in range(3)]; N = unit(N)
    pick = np.arange(0, len(V), max(1, len(V) // 90000)); tree = KDTree(len(pick)); [tree.insert(V[j], i) for i, j in enumerate(pick)]; tree.balance(); DN = N[pick]
    # l'originale, coi colori come luce propria, è la sorgente della cottura
    nt = src.data.materials[0].node_tree; t = next(n for n in nt.nodes if n.type == 'TEX_IMAGE' and any(l.to_socket.name == 'Base Color' for l in n.outputs[0].links)); e = nt.nodes.new('ShaderNodeEmission'); om = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'); shader = om.inputs[0].links[0].from_socket
    nt.links.new(t.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], om.inputs[0]); print('DOG', len(T), 'triangoli, immagine', t.image.size[:])
    names = [j[0] for j in JOINTS]; pos = {n: game(np.array([[p[0], 0, p[1]]]))[0] for n, _, p in JOINTS}; pos['body'] = np.zeros(3); r5 = lambda a: [round(float(x), 5) for x in np.ravel(a)]
    def bind(n): m = np.eye(4); m[:3, 3] = pos[n]; return m.T
    def weights(v):
        s = .41 * v[:, 0] + .91 * v[:, 2] + np.maximum(0, v[:, 0] - .33) * (v[:, 2] > .15)      # quota lungo il collo: il fazzoletto resta fermo col busto
        a, b = ss(.27, .34, s), ss(.32, .42, s); q = ss(.265, .37, -v[:, 0]) * (v[:, 2] < -.2)
        return np.stack([(1 - a) * (1 - q), a * (1 - b), a * b, q * (1 - a)], 1)
    G = game(V); LO, HI = G.min(0) - .02, G.max(0) + .02; b64 = lambda x: base64.b64encode(x.tobytes()).decode('ascii')
    out = {'joints': names, 'parent': [-1 if u is None else names.index(u) for _, u, _ in JOINTS], 'rest': [r5(pos[n] - (pos[u] if u else 0)) for n, u, _ in JOINTS], 'bind': [r5(bind(n)) for n in names], 'range': [r5(LO), r5(HI)], 'height': TALL, 'tones': {}, 'crest': [0, 0, 1], 'lods': {}}
    d = os.path.join(root, 'assets', 'people3d'); keep = []
    for lod, n in TRIS.items():
        o = bpy.data.objects.new('t', me); sc.collection.objects.link(o); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = n / len(T); m.use_collapse_triangulate = True
        r = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); print('DOG', lod, 'ridotto a', len(r.polygons))
        while r.uv_layers: r.uv_layers.remove(r.uv_layers[0])
        r.uv_layers.new(name='UVMap'); r.name = 'Labrador_' + lod; low = bpy.data.objects.new(r.name, r); sc.collection.objects.link(low)
        im = bpy.data.images.new(NAME + '_' + lod, SIZE[lod], SIZE[lod]); mt = bpy.data.materials.new(NAME + '_' + lod); mt.use_nodes = True; ti = mt.node_tree.nodes.new('ShaderNodeTexImage'); ti.image = im; mt.node_tree.nodes.active = ti; r.materials.clear(); r.materials.append(mt)
        bpy.ops.object.select_all(action='DESELECT'); low.select_set(True); bpy.context.view_layer.objects.active = low; bpy.context.view_layer.update()
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.003); bpy.ops.object.mode_set(mode='OBJECT')
        src.select_set(True); sc.render.engine = 'CYCLES'; sc.cycles.samples = 8; sc.cycles.use_denoising = False; k = 1 if lod == 'hi' else 2.5
        bpy.ops.object.bake(type='EMIT', use_selected_to_active=True, cage_extrusion=.006 * k, max_ray_distance=.02 * k, margin=8)
        im.filepath_raw = os.path.join(d, NAME + ('.jpg' if lod == 'hi' else '_lo.jpg')); im.file_format = 'JPEG'; im.save(quality=90)
        mt.node_tree.links.new(ti.outputs[0], next(x for x in mt.node_tree.nodes if x.type == 'BSDF_PRINCIPLED').inputs['Base Color']); keep.append(low)
        # vertici del gioco: uno per ogni coppia posizione + uv
        r.calc_loop_triangles(); v = g(r.vertices, 'co', 3, np.float32).astype(float); tv, tl = g(r.loop_triangles, 'vertices', 3, np.int32), g(r.loop_triangles, 'loops', 3, np.int32); uv = g(r.uv_layers[0].data, 'uv', 2, np.float32)
        key = np.c_[tv.ravel(), np.round(uv[tl.ravel()] * 65535).astype(np.int64)]; _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); idx = tv.ravel()[first]; u = uv[tl.ravel()][first]; ix = inv.reshape(-1, 3)
        nn = np.zeros_like(v); f = np.cross(v[tv[:, 1]] - v[tv[:, 0]], v[tv[:, 2]] - v[tv[:, 0]]); [np.add.at(nn, tv[:, j], f) for j in range(3)]; nn = unit(nn)
        for i in range(len(v)):
            for _, j, _ in tree.find_n(v[i], 6):
                if DN[j] @ nn[i] > .5: nn[i] = DN[j]; break
        p, q = v[idx], nn[idx]; q = np.stack([-q[:, 1], q[:, 2], -q[:, 0]], 1); w = np.round(weights(p) * 255).astype(int); w[np.arange(len(w)), w.argmax(1)] += 255 - w.sum(1); si = np.tile(np.arange(4), (len(p), 1)); assert len(p) < 65536
        out['lods'][lod] = {'body': {'n': len(p), 'pos': b64(np.round((game(p) - LO) / (HI - LO) * 65535 - 32768).astype(np.int16)), 'nrm': b64(np.round(q * 127).astype(np.int8)), 'uv': b64(np.round(np.clip(u, 0, 1) * 65535).astype(np.uint16)),
                            'zone': b64(np.zeros(len(p), np.uint8)), 'si': b64(si.astype(np.uint8)), 'sw': b64(w.astype(np.uint8)), 'index': b64(ix.astype(np.uint16))}}
        print('DOG', lod, len(ix), 'triangoli', len(p), 'vertici')
    out['lods']['crowd'] = out['lods']['lo']
    bl = bpy.data.images.new('m', 4, 4); bl.pixels = [0, 0, 0, 1] * 16; bl.filepath_raw = os.path.join(d, NAME + '_mask.png'); bl.file_format = 'PNG'; bl.save(); bpy.data.images.remove(bl)      # niente zone ricolorabili
    print('DOG misure', LO.round(3).tolist(), HI.round(3).tolist(), 'perni', {n: r5(pos[n]) for n in names})
    open(os.path.join(root, 'src', 'game', 'people3d', NAME + '.js'), 'w', encoding='utf-8', newline='\n').write('// GENERATO da tools/generate_dog3d.py: non modificare a mano. Uso: src/game/People3D.js, src/arenas/cittadella.js\n(window.HIL_PEOPLE3D_DATA = window.HIL_PEOPLE3D_DATA || {}).%s = ' % NAME + json.dumps(out, separators=(',', ':')) + ';\n')
    nt.links.new(shader, om.inputs[0])
    for n, objs in (('Labrador finito', keep), ('Originale Tripo', [src])):
        c = bpy.data.collections.new(n); sc.collection.children.link(c)
        for o in objs:
            for x in list(o.users_collection): x.objects.unlink(o)
            c.objects.link(o)
    keep[1].location.y = 1; c.hide_render = True; bpy.context.view_layer.layer_collection.children[c.name].hide_viewport = True
    for o in [o for o in bpy.data.objects if o.type != 'MESH']: bpy.data.objects.remove(o)
    bpy.data.meshes.remove(me); bpy.ops.file.pack_all(); bpy.context.preferences.filepaths.save_version = 0; bpy.ops.wm.save_as_mainfile(filepath=os.path.join(root, 'models', 'dog.blend'), compress=True)


if __name__ == '__main__':
    if '--' in sys.argv: in_blender(sys.argv[sys.argv.index('--') + 1])
    else:
        import argparse, subprocess
        p = argparse.ArgumentParser(); p.add_argument('root'); p.add_argument('--blender', default=r'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe'); A = p.parse_args(); root = os.path.abspath(A.root)
        r = subprocess.run([A.blender, '-b', '--factory-startup', '--python-exit-code', '3', '--python', os.path.abspath(__file__), '--', root], capture_output=True, text=True, encoding='utf-8', errors='replace')
        print('\n'.join(l for l in r.stdout.splitlines() if l.startswith('DOG')))
        if r.returncode: sys.exit(r.stdout[-2500:] + r.stderr[-2500:])
