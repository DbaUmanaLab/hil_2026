"""Anteprima di barbe e baffi 3D in un solo file: preview/beards3d.html. Dati: tools/generate_beards.py (Blender).
Uso (dalla cartella del progetto):  python tools/build_beards3d_preview.py ."""
import base64, json, os, re, sys
root = sys.argv[1]; R = lambda *a: os.path.join(root, *a); text = lambda f: open(R(f), encoding='utf-8').read()
def data(f, n): return json.loads(re.split(r'window\.' + n + r'\s*=\s*', text(f), maxsplit=1)[1].rstrip().rstrip(';'))
def uri(f): return 'data:image/%s;base64,' % ('png' if f.endswith('png') else 'jpeg') + base64.b64encode(open(R(f), 'rb').read()).decode()
faces = ['m_cau_y1', 'm_cau_y2', 'm_cau_y3', 'm_cau_y4', 'm_afr_y', 'm_asi_y']
hd = data('src/game/HeadModels.js', 'HIL_HEAD_DATA'); heads = data('src/game/Player3DHeads.js', 'HIL_PLAYER3D_HEADS')
slim = {'variants': [{k: v[k] for k in ('id', 'sex', 'age', 'eth', 'tex', 'hair')} for v in hd['variants'] if v['id'] in faces], 'masks': hd['masks'], 'posRange': hd['posRange'], 'hair': {'index': hd['hair']['index']}}
heads['variants'] = [v for v in heads['variants'] if v['id'] in faces]
img = {f: uri(f) for f in ['assets/player3d/gear.jpg', 'assets/player3d/gear_mask.png', *hd['masks'], 'assets/player3d/kits/cittadella_1_body.jpg', 'assets/player3d/kits/cittadella_1_sleeve.jpg']}
for v in slim['variants']:
    big = 'tools/.cache/player3d/heads/' + v['id'] + '.jpg'; img[v['tex']] = uri(big if os.path.exists(R(big)) else v['tex'])
J = lambda x: json.dumps(x, separators=(',', ':')).replace('</', '<\\/')
js = [text('src/vendor/three.min.js'), 'window.HIL_HEAD_DATA=' + J(slim) + ';window.HIL_PLAYER3D_HEADS=' + J(heads) + ';window.PREVIEW=' + J({'faces': faces}) + ';window.PREVIEW_IMG=' + J(img) + r''';
(function(){const l=THREE.TextureLoader.prototype.load;THREE.TextureLoader.prototype.load=function(u,...a){const t=l.call(this,window.PREVIEW_IMG[u]||u,...a);if(/\.jpg$/.test(u))t.colorSpace=THREE.SRGBColorSpace;return t}})();''',
      text('src/game/Player3DModel.js'), text('src/game/Heads.js'), text('src/game/Player3D.js'), text('src/ui/HairShells.js'), text('src/game/Beards3DModel.js'), text('src/game/Beards3D.js')]
html = text('tools/beards3d_preview.template.html').replace('/*SCRIPTS*/', '\n'.join('<script>' + s.replace('</script', '<\\/script') + '</script>' for s in js))
open(R('preview/beards3d.html'), 'w', encoding='utf-8', newline='\n').write(html); print('preview/beards3d.html', round(len(html) / 1e6, 1), 'MB')
