"""Primo passo di tools/generate_people3d.py, dentro Blender: legge models/NOME_tripo_textured.glb, unisce le parti in
una superficie sola di circa 300.000 triangoli e la mette in tools/.cache/people3d/NOME.npz (vertici, triangoli, UV per
angolo, parte di origine) con le immagini delle parti in NOME_<parte>.png. Il modello di Tripo non cambia: basta una volta.
"""
import bpy, bmesh, sys, os
import numpy as np
root, who = sys.argv[sys.argv.index('--') + 1:][:2]
cache = os.path.join(root, 'tools', '.cache', 'people3d')
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
bpy.ops.import_scene.gltf(filepath=os.path.join(root, 'models', who + '_tripo_textured.glb')); bpy.context.view_layer.update()
V, T, U, K, n = [], [], [], [], 0
for o in [o for o in bpy.data.objects if o.type == 'MESH']:
    k = int(o.name.split('_')[2].split('.')[0]); me = o.data; me.calc_loop_triangles()
    P = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3); M = np.array(o.matrix_world); P = P @ M[:3, :3].T + M[:3, 3]
    t = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', t); l = np.empty(len(t), np.int32); me.loop_triangles.foreach_get('loops', l)
    u = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', u)
    V.append(P); T.append(t.reshape(-1, 3) + n); U.append(u.reshape(-1, 2)[l]); K.append(np.full(len(t) // 3, k, np.int32)); n += len(P)
    im = next(x.image for x in me.materials[0].node_tree.nodes if x.type == 'TEX_IMAGE'); im.filepath_raw = os.path.join(cache, f'{who}_{k}.png'); im.file_format = 'PNG'; im.save()
V, T, U, K = map(np.concatenate, (V, T, U, K))
# vertici doppi: stessa posizione arrotondata
_, first, inv = np.unique(np.round(V * 50000).astype(np.int64) @ np.array([1, 1 << 20, 1 << 40]), return_index=True, return_inverse=True)
V = V[first]; T = inv.reshape(-1)[T]; ok = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2]); T, K = T[ok], K[ok]; U = U.reshape(-1, 3, 2)[ok].reshape(-1, 2)
me = bpy.data.meshes.new('m'); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.astype(np.float32).ravel()); me.loops.add(len(T) * 3); me.loops.foreach_set('vertex_index', T.ravel().astype(np.int32))
me.polygons.add(len(T)); me.polygons.foreach_set('loop_start', np.arange(0, len(T) * 3, 3, dtype=np.int32)); me.polygons.foreach_set('material_index', K)
for _ in range(K.max() + 1): me.materials.append(None)
me.polygons.foreach_set('material_index', K); me.uv_layers.new(name='UVMap').data.foreach_set('uv', U.ravel()); me.update(calc_edges=True)
o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o)
m = o.modifiers.new('d', 'DECIMATE'); m.ratio = 300000 / len(T); m.use_collapse_triangulate = True
q = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); q.calc_loop_triangles()
g = lambda c, a, s, t: (lambda b: (c.foreach_get(a, b), b)[1])(np.empty(len(c) * s, t))
P = g(q.vertices, 'co', 3, np.float32).reshape(-1, 3); T2 = g(q.loop_triangles, 'vertices', 3, np.int32).reshape(-1, 3); L = g(q.loop_triangles, 'loops', 3, np.int32)
np.savez(os.path.join(cache, who + '.npz'), P=P, T=T2, U=g(q.uv_layers[0].data, 'uv', 2, np.float32).reshape(-1, 2)[L].reshape(-1, 3, 2), K=g(q.loop_triangles, 'material_index', 1, np.int32))
print('P3D prep', who, len(T), '->', len(T2), 'triangoli; parti', sorted(set(K.tolist())))
