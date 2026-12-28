"""Anteprima della pattinata ricavata dal video: preview/skating3d.html, da aprire con un doppio clic.

"Oggi" usa le funzioni vere del gioco (index.html, src/game/SkateAnimator.js); "Dal video" il ciclo di tools/skate_motion.json
(articolazioni riconosciute in videos/skating.mp4, media di più falcate, portate sullo scheletro del gioco).
Il video non viene copiato: la pagina lo legge da videos/. Uso (dalla cartella del progetto):  python tools/build_skating3d_preview.py .
"""
import base64, json, os, re, sys

root = sys.argv[1]
R = lambda *a: os.path.join(root, *a)
text = lambda f: open(R(f), encoding='utf-8').read()
data = lambda f, name: json.loads(re.split(r'window\.' + name + r'\s*=\s*', text(f), maxsplit=1)[1].rstrip().rstrip(';'))
def uri(f): return 'data:image/%s;base64,' % ('png' if f.endswith('png') else 'jpeg') + base64.b64encode(open(f, 'rb').read()).decode()
J = lambda x: json.dumps(x, separators=(',', ':'), ensure_ascii=False).replace('</', '<\\/')
game = text('index.html').replace('\r\n', '\n')
def function(name):
    i = game.index('        function ' + name + '('); return game[i:game.index('\n        }\n', i) + 10]

T = json.loads(text('src/data/teams.json'))['teams']; team = next(t for t in (T.values() if isinstance(T, dict) else T) if t['id'] == 'cittadella')
q = [p for p in team['players'] if p['pos'] != 'G'][0]
hd = data('src/game/HeadModels.js', 'HIL_HEAD_DATA'); H3 = data('src/game/Player3DHeads.js', 'HIL_PLAYER3D_HEADS')
slim = {'variants': [{k: v[k] for k in ('id', 'sex', 'age', 'eth', 'tex')} for v in hd['variants'] if v['id'] == q['face']], 'masks': hd['masks']}
heads = dict(H3, variants=[v for v in H3['variants'] if v['id'] == q['face']])
img = {f: uri(R(f)) for f in ['assets/player3d/gear.jpg', 'assets/player3d/gear_mask.png', 'assets/player3d/kits/cittadella_1_body.jpg', 'assets/player3d/kits/cittadella_1_sleeve.jpg'] + hd['masks'] + [v['tex'] for v in slim['variants']]}
js = [text('src/vendor/three.min.js'),
      'window.HIL_HEAD_DATA=' + J(slim) + ';window.HIL_PLAYER3D_HEADS=' + J(heads) + ';window.HIL_HELMET_DATA=' + J({'stick': data('src/game/HelmetModels.js', 'HIL_HELMET_DATA')['stick']}) +
      ';window.PREVIEW=' + J({'player': {k: q.get(k) for k in ('num', 'name', 'face', 'facialHair', 'hairColor')}, 'kits': team['kits']}) + ';window.MOTION=' + J(json.loads(text('tools/skate_motion.json'))) + ';',
      'window.PREVIEW_IMG=' + J(img) + ''';
(function () {   // immagini dal file stesso; le foto sono sRGB, le maschere (png) dati
    const load = THREE.TextureLoader.prototype.load;
    THREE.TextureLoader.prototype.load = function (u, ...a) {
        const t = load.call(this, window.PREVIEW_IMG[u] || u, ...a);
        if (/\\.jpg$/.test(u)) t.colorSpace = THREE.SRGBColorSpace;
        return t;
    };
})();''',
      text('src/game/Player3DModel.js'), text('src/game/Heads.js'), text('src/game/Helmets.js'), text('src/game/Player3D.js'), text('src/game/Bodies3D.js'),
      # le pose di oggi: codice del gioco, senza modifiche
      "var gameState = 'playing', puck = null, clock = { t: 0, getElapsed() { return this.t; } };\n" + next(l for l in game.split('\n') if 'const LEG_UPPER' in l) + next(l for l in game.split('\n') if 'const STICK_DOWN_STATES' in l) + '\n' + '\n' +
      '\n'.join(function(f) for f in ('setSkaterHockeyReadyPose', 'skatingLegs', 'updateSkaterStickPose', 'applySkaterBodyDynamics')),
      text('src/game/SkateAnimator.js')]
html = text('tools/skating3d_preview.template.html').replace('/*SCRIPTS*/', '\n'.join('<script>' + s.replace('</script', '<\\/script') + '</script>' for s in js))
out = R('preview', 'skating3d.html'); open(out, 'w', encoding='utf-8', newline='\n').write(html)
print(out, round(os.path.getsize(out) / 1e6, 1), 'MB')
