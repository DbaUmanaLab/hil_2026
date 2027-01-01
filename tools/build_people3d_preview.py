"""Anteprime delle persone 3D, tre file HTML apribili con un doppio clic:
preview/staff3d.html (allenatori, attrezzista, addetto alla panca puniti e mascotte), preview/crowd3d.html (pubblico con i gadget e cronometristi), preview/warmup3d.html

Usano gli stessi moduli del gioco con i dati di tools/generate_people3d.py; modelli e immagini sono dentro il file.
Uso (dalla cartella del progetto):  python tools/build_people3d_preview.py . [staff|crowd|warmup ...]
"""
import base64, io, json, os, re, sys
from PIL import Image

root = sys.argv[1]; R = lambda *a: os.path.join(root, *a)
text = lambda f: open(R(f), encoding='utf-8').read()
data = lambda f, name: json.loads(re.split(r'window\.' + name + r'\s*=\s*', text(f), maxsplit=1)[1].rstrip().rstrip(';'))
def uri(f): return 'data:image/%s;base64,' % ('png' if f.endswith('png') else 'jpeg') + base64.b64encode(open(f, 'rb').read()).decode()
def logo(f):
    im = Image.open(f).convert('RGBA'); im = im.crop(im.getbbox()); s = max(im.size); q = Image.new('RGBA', (s, s)); q.paste(im, ((s - im.width) // 2, (s - im.height) // 2)); q.thumbnail((320, 320), Image.LANCZOS)
    b = io.BytesIO(); q.save(b, 'PNG', optimize=True); return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()
J = lambda x: json.dumps(x, separators=(',', ':'), ensure_ascii=False).replace('</', '<\\/')

T = json.loads(text('src/data/teams.json'))['teams']; T = {t['id']: t for t in (T.values() if isinstance(T, dict) else T)}; cit = T['cittadella']; img = {}
def team(i):
    t = T[i]; f = 'assets/logos/' + t['logo']; img[f] = logo(R(f)); c = t['colors']; return dict(id=i, name=t['shortName'].title(), staff=c.get('staffJacket', '#09090b'), coach=c.get('coachJacket', '#dc2626'), logo=f)
PAGES = [('staff', 'Allenatori, staff e mascotte 3D', ['coach_5', 'mascot_1', 'coach_1', 'coach_2', 'coach_3', 'coach_4', 'coach_6', 'coach_7', 'coach_woman_1', 'attrezzista', 'panca_puniti', 'red_cross_man', 'red_cross_woman', 'cleaner']), ('crowd', 'Pubblico e cronometristi 3D', ['uomo_1', 'uomo_2', 'uomo_3', 'uomo_anziano_1', 'donna_1', 'bimbo_1']), ('warmup', 'Riscaldamento 3D', ['warmup'])]
for page, title, models in PAGES:
    if sys.argv[2:] and page not in sys.argv[2:]: continue
    img.clear(); P = dict(page=page, models=models); extra = ['window.HIL_HELMET_DATA={};']
    for m in models:
        for f in (m + '.jpg', m + '_lo.jpg', m + '_mask.png'): img['assets/people3d/' + f] = uri(R('assets/people3d', f))
    if page == 'staff': P['teams'] = [team(i) for i in ('cittadella', 'vicenza', 'milano', 'asiago', 'roma', 'padova') if i in T and T[i].get('logo')]
    if page == 'crowd':                                           # bandiera e mano di gommapiuma
        for f in ('flag.jpg', 'flag_mask.png', 'hand.jpg'): img['assets/gadgets3d/' + f] = uri(R('assets/gadgets3d', f))
        P['clubs'] = {k: dict(primary=a, secondary=b, logo=team(i)['logo']) for k, i, a, b in (('fans', 'cittadella', '#c8102e', '#ffffff'), ('fans2', 'asiago', '#1d4ed8', '#facc15'))}
    if page == 'warmup':
        roster = [q for q in cit['players'] if q['pos'] != 'G']; seen, pick = set(), []
        for q in roster:
            if q['face'] not in seen and len(pick) < 6: seen.add(q['face']); pick.append(q)
        P['roster'] = [dict({k: q.get(k) for k in ('face', 'facialHair', 'hairColor')}, label=q['first'] + ' ' + q['name'].title()) for q in pick]; P['kits'] = [dict(v, id=k) for k, v in cit['kits'].items()]; P['crest'] = team('cittadella')['logo']
        P['tones'] = data('src/game/Referee3DModel.js', 'HIL_REFEREE3D_DATA')['tones']
        hd = data('src/game/HeadModels.js', 'HIL_HEAD_DATA'); slim = {'variants': [{k: v[k] for k in ('id', 'sex', 'age', 'eth', 'tex')} for v in hd['variants'] if v['id'] in seen], 'masks': hd['masks']}
        H = data('src/game/Player3DHeads.js', 'HIL_PLAYER3D_HEADS'); H['variants'] = [v for v in H['variants'] if v['id'] in seen]
        for f in ['assets/player3d/gear.jpg', 'assets/player3d/gear_mask.png'] + hd['masks']: img[f] = uri(R(f))
        for v in slim['variants']: big = R('tools/.cache/player3d/heads', v['id'] + '.jpg'); img[v['tex']] = uri(big if os.path.exists(big) else R(v['tex']))
        extra = ['window.HIL_HEAD_DATA=' + J(slim) + ';window.HIL_PLAYER3D_HEADS=' + J(H) + ';window.HIL_HELMET_DATA=' + J({'stick': data('src/game/HelmetModels.js', 'HIL_HELMET_DATA')['stick']}) + ';'] + [text('src/game/' + f + '.js') for f in ('Player3DModel', 'Heads', 'Helmets', 'Player3D')]
    js = [text('src/vendor/three.min.js'), 'window.PREVIEW=' + J(P) + ';window.PREVIEW_IMG=' + J(img) + ''';
(function () {   // immagini dal file stesso; foto e stemmi sono sRGB, le maschere dati
    const load = THREE.TextureLoader.prototype.load;
    THREE.TextureLoader.prototype.load = function (u, ...a) {
        const t = load.call(this, window.PREVIEW_IMG[u] || u, ...a);
        if (/\\.jpg$|logos/.test(u)) t.colorSpace = THREE.SRGBColorSpace;
        return t;
    };
})();'''] + extra + [text(f'src/game/people3d/{m}.js') for m in models] + [text('src/game/People3D.js')] + ([text('src/game/Gadgets3DModel.js'), text('src/game/Gadgets3D.js')] if page == 'crowd' else [])
    html = text('tools/people3d_preview.template.html').replace('/*TITLE*/', 'HIL 2026 · ' + title).replace('/*H1*/', title).replace('/*SCRIPTS*/', '\n'.join('<script>' + s.replace('</script', '<\\/script') + '</script>' for s in js))
    out = R('preview', page + '3d.html'); open(out, 'w', encoding='utf-8', newline='\n').write(html); print(out, round(os.path.getsize(out) / 1e6, 1), 'MB')
