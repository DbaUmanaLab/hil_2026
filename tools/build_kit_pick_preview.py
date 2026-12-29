"""Anteprima della nuova scelta delle maglie, con il giocatore 3D senza casco: preview/kit_pick.html, da aprire con un doppio clic.

Schermata, squadre, divise, volti e giocatore sono quelli del gioco (src/ui/KitPick.js, kitpick.css, HairShells.js, PlayerStage.js).
Uso (dalla cartella del progetto):  python tools/build_kit_pick_preview.py .
"""
import base64, json, os, re, sys

root = sys.argv[1]
R = lambda *a: os.path.join(root, *a)
text = lambda f: open(R(f), encoding='utf-8').read()
draft = lambda f: text('src/ui/' + f)
data = lambda f, name: json.loads(re.split(r'window\.' + name + r'\s*=\s*', text(f), maxsplit=1)[1].rstrip().rstrip(';'))
MIME = {'png': 'png', 'jpg': 'jpeg', 'svg': 'svg+xml', 'webp': 'webp'}
def uri(f): return 'data:image/%s;base64,' % MIME[f.rsplit('.', 1)[1]] + base64.b64encode(open(R(f), 'rb').read()).decode()
J = lambda x: json.dumps(x, separators=(',', ':'), ensure_ascii=False).replace('</', '<\\/')

# partite di prova: casa, ospiti
MATCHES = [['cittadella', 'milano'], ['vicenza', 'cittadella'], ['castellon', 'parma']]
T = json.loads(text('src/data/teams.json')); ids = {m[i] for m in MATCHES for i in (0, 1)}
T['teams'] = [t for t in T['teams'] if t['id'] in ids]
stars = [next(p for p in t['players'] if p['id'] == t['lineup']['lines'][0]['C']) for t in T['teams']]
faces = {p['face'] for p in stars}; two = any(str(p.get('model')) == '2' for p in stars)
hd = data('src/game/HeadModels.js', 'HIL_HEAD_DATA'); H3 = data('src/game/Player3DHeads.js', 'HIL_PLAYER3D_HEADS')
tex = [v['tex'] for v in hd['variants'] if v['id'] in faces]
H3 = dict(H3, variants=[v for v in H3['variants'] if v['id'] in faces]); hd = dict(hd, variants=[v for v in hd['variants'] if v['id'] in faces])
img = {f: uri(f) for f in ['assets/player3d/gear.jpg', 'assets/player3d/gear_mask.png'] + (['assets/player3d2/gear.jpg', 'assets/player3d2/gear_mask.png'] if two else []) + hd['masks'] + tex}
for t in T['teams']:
    for j in t['jerseys']:
        img[j] = uri(j)
        for part in ('body', 'sleeve', 'arm'):
            f = 'assets/player3d/kits/%s_%s.jpg' % (j.split('/')[-1][:-4], part); img[f] = uri(f)
for s in data('src/game/PantsStyles.js', 'HIL_PANTS_STYLES'): img['assets/player3d/pants/%s.png' % s] = uri('assets/player3d/pants/%s.png' % s)
logos = {t['id']: uri('assets/logos/' + t['logo']) for t in T['teams']}
game = text('index.html').replace('\r\n', '\n'); a = game.index('        const jerseyTrimCache = {};'); trim = game[a:game.index('        function getJerseyMiniSVG(', a)]
js = ['window.HIL_TEAMS_DATA=' + J(T) + ';window._t=(s,...a)=>String(s).replace(/\\{(\\d)\\}/g,(m,i)=>a[i]);', text('src/vendor/three.min.js'),
      'window.HIL_HEAD_DATA=' + J(hd) + ';window.HIL_PLAYER3D_HEADS=' + J(H3) + ';window.HIL_HELMET_DATA=' + J({'stick': data('src/game/HelmetModels.js', 'HIL_HELMET_DATA')['stick']}) + ';window.PREVIEW_IMG=' + J(img) + ';window.LOGOS=' + J(logos) + ';window.MATCHES=' + J(MATCHES) + ''';
(function () {   // immagini dal file stesso; le foto sono sRGB, le maschere (png) dati
    const load = THREE.TextureLoader.prototype.load;
    THREE.TextureLoader.prototype.load = function (u, ...a) { const t = load.call(this, window.PREVIEW_IMG[u] || u, ...a); if (/\\.jpg$/.test(u)) t.colorSpace = THREE.SRGBColorSpace; return t; };
})();''', text('src/data/player-stats.js'), text('src/data/teams-loader.js'),
      text('src/game/Heads.js'), text('src/game/Helmets.js'), text('src/game/People.js'), text('src/game/Player3DModel.js'), text('src/game/Kits3D.js'), text('src/game/Sleeves3D.js'), text('src/game/PantsStyles.js'), text('src/game/Player3D.js')]
if two: js += [text('src/game/Player3D2Model.js'), text('src/game/Player3D2.js')]
js += [text('src/game/Bodies3D.js'), text('src/game/PoseContact.js'), text('src/game/MotionClips.js'), text('src/game/LineupMovesData.js'),
       text('tools/match3d_preview.stub.js'),
       '''const JERSEY_FALLBACK = Object.keys(PREVIEW_IMG).find(k => k.startsWith('assets/jerseys/'));
function getJerseyImageSrc(id, i) { const l = TEAM_DATA.jerseys[id]; return PREVIEW_IMG[l && l[i] || JERSEY_FALLBACK]; }
''' + trim, text('src/ui/uikit.js'), draft('PlayerStage.js'), draft('HairShells.js'), draft('KitPick.js')]
css = [text(f) for f in ('src/ui/uikit.css', 'src/competition/competition.css', 'src/ui/matchintro.css', 'src/ui/tactics.css', 'src/ui/menutheme.css')] + [draft('matchscreen.css'), draft('kitpick.css')]
html = text('tools/kit_pick_preview.template.html').replace('/*STYLES*/', '\n'.join('<style>' + s + '</style>' for s in css)).replace('/*SCRIPTS*/', '\n'.join('<script>' + s.replace('</script', '<\\/script') + '</script>' for s in js))
out = R('preview', 'kit_pick.html'); open(out, 'w', encoding='utf-8', newline='\n').write(html)
print(out, round(os.path.getsize(out) / 1e6, 1), 'MB', 'maniche arrotolate' if two else '', sorted(faces))
