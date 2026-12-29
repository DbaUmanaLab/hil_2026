"""Anteprima della presentazione della partita, con il giocatore 3D: preview/match3d.html, da aprire con un doppio clic.

Usa il codice vero della schermata, in src/ui/ (MatchIntro.js, PlayerStage.js, matchscreen.css). Squadre, divise, volti, schemi e livelli sono quelli del gioco.
Uso (dalla cartella del progetto):  python tools/build_match3d_preview.py .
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

# partite di prova: casa, divisa, ospiti, divisa, palazzetto, di giorno
MATCHES = [['castellon', 'black', 'parma', 'yellow', 'beroun', 1], ['cittadella', 'red', 'milano', 'white', 'cittadella', 0], ['palermo', 'black', 'riccione', 'white', 'palermo', 0]]
T = json.loads(text('src/data/teams.json')); ids = {m[i] for m in MATCHES for i in (0, 2)}
T['teams'] = [t for t in T['teams'] if t['id'] in ids]
stars = [next(p for p in t['players'] if p['id'] == t['lineup']['lines'][0]['C']) for t in T['teams']]
faces = {p['face'] for p in stars}; two = any(str(p.get('model')) == '2' for p in stars)
hd = data('src/game/HeadModels.js', 'HIL_HEAD_DATA'); H3 = data('src/game/Player3DHeads.js', 'HIL_PLAYER3D_HEADS')
tex = [v['tex'] for v in hd['variants'] if v['id'] in faces]
H3 = dict(H3, variants=[v for v in H3['variants'] if v['id'] in faces]); hd = dict(hd, variants=[v for v in hd['variants'] if v['id'] in faces])
img = {f: uri(f) for f in ['assets/player3d/gear.jpg', 'assets/player3d/gear_mask.png'] + (['assets/player3d2/gear.jpg', 'assets/player3d2/gear_mask.png'] if two else []) + hd['masks'] + tex}
for h, hk, g, gk, *_ in MATCHES:
    for tid, k in ((h, hk), (g, gk)):
        t = next(t for t in T['teams'] if t['id'] == tid); j = t['jerseys'][min(list(t['kits']).index(k), len(t['jerseys']) - 1)]
        for part in ('body', 'sleeve', 'arm'):
            f = 'assets/player3d/kits/%s_%s.jpg' % (j.split('/')[-1][:-4], part); img[f] = uri(f)
for s in data('src/game/PantsStyles.js', 'HIL_PANTS_STYLES'): img['assets/player3d/pants/%s.png' % s] = uri('assets/player3d/pants/%s.png' % s)
logos = {t['id']: uri('assets/logos/' + t['logo']) for t in T['teams']}
game = text('index.html').replace('\r\n', '\n'); a = game.index('        const DIFFICULTY_LEVELS = {'); levels = game[a:game.index('\n        };\n', a) + 12]
A = json.loads(text('src/data/arenas.json')); A = A.get('arenas', A)

tactics = text('src/game/Tactics.js')
js = ['window.HIL_TEAMS_DATA=' + J(T) + ';window._t=(s,...a)=>String(s).replace(/\\{(\\d)\\}/g,(m,i)=>a[i]);', text('src/vendor/three.min.js'),
      'window.HIL_HEAD_DATA=' + J(hd) + ';window.HIL_PLAYER3D_HEADS=' + J(H3) + ';window.HIL_HELMET_DATA=' + J({'stick': data('src/game/HelmetModels.js', 'HIL_HELMET_DATA')['stick']}) + ';window.PREVIEW_IMG=' + J(img) + ';window.LOGOS=' + J(logos) + ';window.MATCHES=' + J(MATCHES) + ';window.ARENA_CATALOG=' + J({m[4]: {k: v for k, v in A[m[4]].items() if isinstance(v, str)} for m in MATCHES}) + ''';
(function () {   // immagini dal file stesso; le foto sono sRGB, le maschere (png) dati
    const load = THREE.TextureLoader.prototype.load;
    THREE.TextureLoader.prototype.load = function (u, ...a) { const t = load.call(this, window.PREVIEW_IMG[u] || u, ...a); if (/\\.jpg$/.test(u)) t.colorSpace = THREE.SRGBColorSpace; return t; };
})();''', text('src/data/player-stats.js'), text('src/data/teams-loader.js'),
      text('src/game/Heads.js'), text('src/game/Helmets.js'), text('src/game/People.js'), text('src/game/Player3DModel.js'), text('src/game/Kits3D.js'), text('src/game/Sleeves3D.js'), text('src/game/PantsStyles.js'), text('src/game/Player3D.js')]
if two: js += [text('src/game/Player3D2Model.js'), text('src/game/Player3D2.js')]
js += [text('src/game/Bodies3D.js'), text('src/game/PoseContact.js'), text('src/game/MotionClips.js'), text('src/game/LineupMovesData.js'),
       levels + "\nconst DIFFICULTY_IDS = ['easy', 'normal', 'hard'], normDifficulty = id => DIFFICULTY_LEVELS[id] ? id : 'normal';\n" + text('tools/match3d_preview.stub.js'),
       tactics, text('src/ui/uikit.js'), draft('PlayerStage.js'), draft('MatchIntro.js')]
css = [text(f) for f in ('src/ui/uikit.css', 'src/competition/competition.css', 'src/ui/matchintro.css', 'src/ui/tactics.css', 'src/ui/menutheme.css')] + [draft('matchscreen.css')]
html = text('tools/match3d_preview.template.html').replace('/*STYLES*/', '\n'.join('<style>' + s + '</style>' for s in css)).replace('/*SCRIPTS*/', '\n'.join('<script>' + s.replace('</script', '<\\/script') + '</script>' for s in js))
out = R('preview', 'match3d.html'); open(out, 'w', encoding='utf-8', newline='\n').write(html)
print(out, round(os.path.getsize(out) / 1e6, 1), 'MB', 'maniche arrotolate' if two else '', sorted(faces))
