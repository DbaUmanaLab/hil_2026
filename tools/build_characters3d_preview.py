"""Anteprime di portiere e arbitro 3D, un file HTML ciascuna, apribili con un doppio clic:
preview/goalie3d.html e preview/referee3d.html

Usano gli stessi moduli del gioco (src/game/Player3D.js, Goalie3D.js, Referee3D.js) con i dati di
tools/generate_characters3d.py; modelli e immagini sono dentro il file.
Uso (dalla cartella del progetto):  python tools/build_characters3d_preview.py .
"""
import base64, json, os, re, sys

root = sys.argv[1]
R = lambda *a: os.path.join(root, *a)
text = lambda f: open(R(f), encoding='utf-8').read()
data = lambda f, name: json.loads(re.split(r'window\.' + name + r'\s*=\s*', text(f), maxsplit=1)[1].rstrip().rstrip(';'))
def uri(f): return 'data:image/%s;base64,' % ('png' if f.endswith('png') else 'jpeg') + base64.b64encode(open(f, 'rb').read()).decode()
J = lambda x: json.dumps(x, separators=(',', ':'), ensure_ascii=False).replace('</', '<\\/')

T = json.loads(text('src/data/teams.json'))['teams']; team = next(t for t in (T.values() if isinstance(T, dict) else T) if t['id'] == 'cittadella')
goalies = [dict({k: q.get(k) for k in ('num', 'name', 'face', 'facialHair', 'hairColor')}, label=q['first'] + ' ' + q['name'].title()) for q in team['players'] if q['pos'] == 'G']
hd = data('src/game/HeadModels.js', 'HIL_HEAD_DATA'); H3 = data('src/game/Player3DHeads.js', 'HIL_PLAYER3D_HEADS')
adults = [v for v in hd['variants'] if v['age'] != 'young'][:6] or hd['variants'][:6]
faces = [dict(num='', name='', face=v['id'], facialHair=f, hairColor=None, label='Volto %d' % (i + 1)) for i, (v, f) in enumerate(zip(adults, ['none', 'stubble', 'none', 'beard', 'none', 'none']))]

for who, roster, kits, title in (('goalie', goalies, team['kits'], 'Portiere 3D, Cittadella'), ('referee', faces, None, 'Arbitro 3D')):
    used = {q['face'] for q in roster}
    slim = {'variants': [{k: v[k] for k in ('id', 'sex', 'age', 'eth', 'tex')} for v in hd['variants'] if v['id'] in used], 'masks': hd['masks']}
    heads = dict(H3, variants=[v for v in H3['variants'] if v['id'] in used]); d = f'assets/{who}3d/'
    img = {f: uri(R(f)) for f in [d + 'gear.jpg', d + 'gear_mask.png'] + [d + 'kits/' + f for f in sorted(os.listdir(R(d, 'kits')))] + hd['masks']}
    for v in slim['variants']:
        big = R('tools/.cache/player3d/heads', v['id'] + '.jpg'); img[v['tex']] = uri(big if who == 'goalie' and os.path.exists(big) else R(v['tex']))
    empty = "window.HIL_HELMET_DATA={};" if who == 'goalie' else ''
    js = [text('src/vendor/three.min.js'),
          'window.HIL_HEAD_DATA=' + J(slim) + ';window.HIL_PLAYER3D_HEADS=' + J(heads) + ';' + empty + 'window.PREVIEW=' + J({'who': who, 'roster': roster, 'kits': kits}) +
          ';window.TEAM_DATA={rosterThemes:{cittadella:' + J({k: team['colors'][k] for k in ('primary', 'secondary')}) + '}};',
          'window.PREVIEW_IMG=' + J(img) + ''';
(function () {   // immagini dal file stesso; le foto sono sRGB, le maschere (png) dati
    const load = THREE.TextureLoader.prototype.load;
    THREE.TextureLoader.prototype.load = function (u, ...a) {
        const t = load.call(this, window.PREVIEW_IMG[u] || u, ...a);
        if (/\\.jpg$/.test(u)) t.colorSpace = THREE.SRGBColorSpace;
        return t;
    };
})();''']
    # il motore definisce anche il giocatore: qui gli bastano dati vuoti
    js.append("window.HIL_PLAYER3D_DATA={joints:[],bind:[],kits:{},lods:{},range:[],head:{}};")
    files = ['src/game/Heads.js'] + (['src/game/GoalieStickModel.js', 'src/game/Helmets.js', 'src/game/GoalieMask.js', 'src/game/GoalieGloves.js'] if who == 'goalie' else [])
    js += [text(f) for f in files + ['src/game/Player3D.js', f'src/game/{who.capitalize()}3DModel.js', f'src/game/{who.capitalize()}3D.js']]
    html = text('tools/characters3d_preview.template.html').replace('/*TITLE*/', 'HIL 2026 · ' + title).replace('/*H1*/', title)
    html = html.replace('/*SCRIPTS*/', '\n'.join('<script>' + s.replace('</script', '<\\/script') + '</script>' for s in js))
    out = R('preview', who + '3d.html'); open(out, 'w', encoding='utf-8', newline='\n').write(html)
    print(out, round(os.path.getsize(out) / 1e6, 1), 'MB')
