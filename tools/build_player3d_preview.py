"""Anteprima del giocatore 3D in un solo file HTML, apribile con un doppio clic: preview/player3d.html

Usa lo stesso modulo del gioco (src/game/Player3D.js) con i dati di tools/generate_player3d.py e, per il secondo
giocatore (src/game/Player3D2.js), di tools/generate_characters3d.py; modelli e immagini
sono dentro il file. Uso (dalla cartella del progetto):  python tools/build_player3d_preview.py . [--out FILE]
"""
import argparse, base64, json, os, re

p = argparse.ArgumentParser(); p.add_argument('root'); p.add_argument('--out')
o = p.parse_args()
R = lambda *a: os.path.join(o.root, *a)
text = lambda f: open(R(f), encoding='utf-8').read()
def data(f, name):
    return json.loads(re.split(r'window\.' + name + r'\s*=\s*', text(f), maxsplit=1)[1].rstrip().rstrip(';'))
def uri(f):
    return 'data:image/%s;base64,' % ('png' if f.endswith('png') else 'jpeg') + base64.b64encode(open(f, 'rb').read()).decode()

teams = json.loads(text('src/data/teams.json'))
teams = teams['teams'] if isinstance(teams, dict) else teams
team = next(t for t in (teams.values() if isinstance(teams, dict) else teams) if t['id'] == 'cittadella')
roster = [{k: q.get(k) for k in ('id', 'num', 'first', 'name', 'face', 'facialHair', 'hairColor', 'helmet')} for q in team['players'] if q['pos'] != 'G']
used = {q['face'] for q in roster}

# teste: solo quelle della rosa; pelli a 1024x2048 se ci sono (cache di generate_player3d.py), altrimenti quelle del gioco
hd = data('src/game/HeadModels.js', 'HIL_HEAD_DATA')
slim = {'variants': [{k: v[k] for k in ('id', 'sex', 'age', 'eth', 'tex')} for v in hd['variants'] if v['id'] in used], 'masks': hd['masks']}
heads = data('src/game/Player3DHeads.js', 'HIL_PLAYER3D_HEADS')
heads['variants'] = [v for v in heads['variants'] if v['id'] in used]
img = {f: uri(R(f)) for f in ['assets/player3d/gear.jpg', 'assets/player3d/gear_mask.png', 'assets/player3d2/gear.jpg', 'assets/player3d2/gear_mask.png'] + hd['masks']}
for i in (1, 2, 3):
    for part in ('body', 'sleeve'):
        f = f'assets/player3d/kits/cittadella_{i}_{part}.jpg'; img[f] = uri(R(f))
for v in slim['variants']:
    big = R('tools/.cache/player3d/heads', v['id'] + '.jpg')
    img[v['tex']] = uri(big if os.path.exists(big) else R(v['tex']))
stick = {'stick': data('src/game/HelmetModels.js', 'HIL_HELMET_DATA')['stick']}

J = lambda x: json.dumps(x, separators=(',', ':'), ensure_ascii=False).replace('</', '<\\/')
js = [text('src/vendor/three.min.js'),
      'window.HIL_HEAD_DATA=' + J(slim) + ';window.HIL_PLAYER3D_HEADS=' + J(heads) + ';window.HIL_HELMET_DATA=' + J(stick) + ';window.PREVIEW=' + J({'roster': roster, 'kits': team['kits']}) + ';',
      'window.PREVIEW_IMG=' + J(img) + ''';
(function () {   // immagini dal file stesso; le foto sono sRGB, le maschere (png) dati
    const load = THREE.TextureLoader.prototype.load;
    THREE.TextureLoader.prototype.load = function (u, ...a) {
        const t = load.call(this, window.PREVIEW_IMG[u] || u, ...a);
        if (/\\.jpg$/.test(u)) t.colorSpace = THREE.SRGBColorSpace;
        return t;
    };
})();''',
      text('src/game/Player3DModel.js'), text('src/game/Heads.js'), text('src/game/Helmets.js'), text('src/game/Player3D.js'),
      text('src/game/Player3D2Model.js'), text('src/game/Player3D2.js')]
html = text('tools/player3d_preview.template.html').replace('/*SCRIPTS*/', '\n'.join('<script>' + s.replace('</script', '<\\/script') + '</script>' for s in js))
out = o.out or R('preview', 'player3d.html')
os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
open(out, 'w', encoding='utf-8', newline='\n').write(html)
print(out, round(os.path.getsize(out) / 1e6, 1), 'MB', len(roster), 'giocatori', sorted(used))
