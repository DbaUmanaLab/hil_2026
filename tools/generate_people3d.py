"""Persone modellate: pubblico, cronometristi, allenatori, attrezzista, giocatore in riscaldamento.

Sorgenti:  models/NOME_tripo_textured.glb, generati con Tripo dalle foto
Uscite, per ogni NOME (uomo_1, uomo_2, uomo_3, uomo_anziano_1, donna_1, bimbo_1, coach_1..7, coach_woman_1, mascot_1, todd, isabella, red_cross_man, red_cross_woman, cleaner, panca_puniti, attrezzista, warmup):
  src/game/people3d/NOME.js            geometria con pelle sui perni, tre livelli di dettaglio (hi, lo, crowd)
  assets/people3d/NOME.jpg, NOME_mask.png        colori (2048) e zone ricolorabili; NOME_lo.jpg (1024) per lo e crowd
  models/NOME.glb, models/NOME.blend   modello completo, posa a T; nel .blend c'è anche l'originale di Tripo, spento
Uso (dalla cartella del progetto):
  python tools/generate_people3d.py . [--only NOME ...] [--no-blend] [--blender PERCORSO] [--jobs 3]
Richiede numpy, Pillow e Blender 5. Il primo passo (tools/people3d_prep.py) si fa una volta sola per modello.
"""
import sys, os, json, math, base64

IN_BLENDER = 'bpy' in sys.modules or os.path.basename(sys.executable).lower().startswith('blender')
CACHE_REL = os.path.join('tools', '.cache', 'people3d')
b64 = lambda a: base64.b64encode(a.tobytes()).decode('ascii')

# Sistema dei modelli: davanti +X, sinistra +Y, alto +Z, da -.49 a +.49. Nel gioco: davanti -Z, sinistra -X, alto +Y, metri.
#   tall     altezza in metri, scarpe o pattini compresi
#   parts    parti di Tripo per tipo: top busto e maniche, trim secondo colore (maglia sotto la giacca, calze), pants, head,
#            cap berretto, hand mani, skin braccia e gambe nude, shoe, gear oggetti; mix: da dividere in base al colore;
#            leg: pantalone e scarpa in un pezzo solo, divisi alla quota hem
#   navy     tuta blu: i profili chiari sono 'trim' e il nero (cordino, fischietto) resta nero
#   fixed    colori e scritte restano quelli delle foto, nel gioco non si ricolora niente
#   keep     tipi che tengono il colore della foto anche se il resto si ricolora (jeans)
#   bake     ricolorabile, ma con UV nuove e colori e zone riportati dalla superficie fitta come i 'fixed' (NOME_mask_lo.png per lo e crowd)
#   spot     riquadro di una parte che non si ricolora (cartellino stampato nella felpa)
#   plain    parti in tinta unita, col loro colore scuro (nastro del cartellino);  warm: correzione del tono della pelle e dei capelli
#   more     triangoli in più, per chi si vede da vicino;  fit: misure diverse da FIT
#   crest    stemma: |y| e z del centro, lato in metri;  badge: cartellino al collo
SHOES, SKATES = dict(knee=-.245, ankle=-.425), dict(knee=-.225, ankle=-.385)
CFG = {
    'uomo_1': dict(tall=1.80, parts=dict(top=(0, 7, 9, 10, 11), pants=(2, 3, 4, 8), head=(1,), hand=(12, 13), shoe=(5, 6)), badge=dict(neck=.336), **SHOES),
    'uomo_2': dict(tall=1.80, parts=dict(top=(0, 6, 9), mix=(4, 5), pants=(1, 2, 10, 11), head=(3,), shoe=(7, 8)), badge=dict(neck=.336, hood=True), **SHOES),
    'donna_1': dict(tall=1.68, parts=dict(top=(0, 4, 5), pants=(2, 3), head=(1, 10), hand=(8, 9), shoe=(6, 7)), badge=dict(neck=.336), **SHOES),
    'bimbo_1': dict(tall=1.32, parts=dict(top=(0, 3, 4), trim=(9,), pants=(1, 2), head=(10,), hand=(7, 8), shoe=(5, 6)), **SHOES),
    'coach_1': dict(tall=1.98, parts=dict(mix=(0,), top=(5, 6), pants=(3, 4), hand=(7, 8), shoe=(1, 2, 9)), navy=True, **SKATES),
    'coach_2': dict(tall=1.98, parts=dict(top=(0, 4, 5, 6, 8), pants=(1, 7, 10), head=(9,), cap=(11,), hand=(12, 13), shoe=(2, 3)), navy=True, **SKATES),
    'attrezzista': dict(tall=1.96, parts=dict(top=(0, 6, 7, 9, 10), pants=(1,), head=(4,), hand=(8, 11), gear=(5, 12), shoe=(2, 3)), navy=True, **SKATES),
    'coach_3': dict(tall=1.80, parts=dict(top=(0, 5, 6, 7, 8), pants=(4, 9, 12), leg=(2, 3), head=(1,), hand=(10, 11)), navy=True, hem=-.434, **SHOES),
    'coach_4': dict(tall=1.80, parts=dict(mix=(0,), top=(3, 4), pants=(1, 2), hand=(7, 8), shoe=(5, 6)), navy=True, **SHOES),
    'panca_puniti': dict(tall=1.80, parts=dict(top=(0, 3, 4), trim=(5, 12), pants=(1, 2), head=(6, 7), hand=(9, 10), shoe=(8, 11)), badge=dict(neck=.336, hood=True), **SHOES),
    'uomo_3': dict(tall=1.84, parts=dict(top=(0,), trim=(8, 9, 10), pants=(1, 2), head=(3,), skin=(5, 6), shoe=(4, 7)), **SHOES),
    'uomo_anziano_1': dict(tall=1.76, parts=dict(top=(0, 4, 5), pants=(1, 2), head=(3,), hand=(7, 9), shoe=(6, 8)), **SHOES),
    'warmup': dict(tall=2.01, parts=dict(top=(0,), pants=(3,), skin=(4, 5, 8, 9), trim=(6, 11), neck=(10,), shoe=(1, 2)), fist=True, helmet=7, **SKATES),
    'coach_5': dict(tall=1.80, parts=dict(top=(0, 3, 4, 5, 7), gear=(6,), pants=(1, 2), head=(11,), cap=(10,), hand=(12, 13), shoe=(8, 9)), fixed=True, more=1.4, **SHOES),
    'coach_6': dict(tall=1.80, parts=dict(top=(0, 3, 5), trim=(4, 12), gear=(11, 13, 14), pants=(1, 2), head=(6,), hand=(9, 10), shoe=(7, 8)), crest=(.090, .232, .070), plain=(13, 14), keep=('head', 'hand'), bake=True, cloth=1.4, more=1.4, **SHOES),
    'coach_7': dict(tall=1.80, warm=(1.05, 1.0, .92), parts=dict(top=(0, 4, 5, 10, 12), pants=(2, 3, 6, 7), head=(1,), hand=(11, 13), shoe=(8, 9)), navy=True, keep=('pants', 'head', 'hand'), bake=True, more=1.4, **SHOES),
    'coach_woman_1': dict(tall=1.67, parts=dict(top=(0, 5, 6, 7, 10), pants=(2, 3, 4, 13), head=(1,), hand=(11, 12), shoe=(8, 9)), keep=('pants', 'head', 'hand'), spot=dict(part=0, x=.085, y=(-.0185, .0235), z=(.1135, .1775)), bake=True, more=1.4, **SHOES),
    'todd': dict(tall=1.80, parts=dict(top=(0, 4, 5, 7, 8), trim=(6,), gear=(13, 14, 15), pants=(1, 2), head=(3,), hand=(10, 11), shoe=(9, 12)), fixed=True, more=1.6, **SHOES),
    'isabella': dict(tall=1.66, parts=dict(top=(0, 4, 5, 7, 8), gear=(10, 13, 14), pants=(1, 2), head=(3,), hand=(11, 12), shoe=(6, 9)), fixed=True, more=1.6, **SHOES),
    'red_cross_man': dict(tall=1.81, parts=dict(top=(0, 6, 8, 9, 11), pants=(2, 3, 4, 5), head=(1,), hand=(12, 13), shoe=(7, 10)), fixed=True, more=1.4, **SHOES),
    'red_cross_woman': dict(tall=1.69, parts=dict(top=(0, 5, 6, 7, 11, 13, 15, 16, 17), pants=(1, 3, 4), head=(2, 10), hand=(9, 14), shoe=(8, 12)), fixed=True, more=1.4, **SHOES),
    'cleaner': dict(tall=1.79, parts=dict(top=(0, 3, 4, 5), gear=(11, 12, 13), pants=(1, 2), head=(6,), hand=(9, 10), shoe=(7, 8)), fist=True, fixed=True, more=1.6, **SHOES),
    'mascot_1': dict(tall=2.10, parts=dict(top=(0, 5, 6), pants=(3, 4), head=(1, 7, 11, 13, 14, 15, 16, 17), cap=(2,), hand=(10, 12), shoe=(8, 9)), fixed=True, more=1.8, cloth=1.4, knee=-.268, ankle=-.398,
                     fit=dict(sh=.112, el=.215, wr=.316, hip=-.135, neck=.232, armz=.07, y=(.085, .165), z=(.075, .16), out=(.138, .16), rigid=True)),
}
# dove cadono spalla, gomito, polso, bacino e collo; armz, y, z, out: dove finisce il busto e comincia la manica; rigid: testa di un costume, tutta d'un pezzo
FIT = dict(sh=.108, el=.254, wr=.379, hip=-.055, neck=.335, armz=.19, y=(.070, .178), z=(.185, .265), out=(.136, .165), rigid=False)
CREST = (.060, .222, .095)
KINDS = ['gear', 'top', 'trim', 'pants', 'head', 'cap', 'hand', 'skin', 'shoe']
ZONE = dict(gear=0, shoe=0, top=1, trim=1, pants=2, head=3, cap=4, hand=5, skin=5)
GROUP = dict(gear='cloth', top='cloth', trim='cloth', pants='cloth', head='head', cap='head', hand='hand', skin='skin', shoe='shoe')
BUDGET = {'hi': dict(cloth=13000, head=8000, hand=3200, skin=5000, shoe=3400), 'lo': dict(cloth=3200, head=2400, hand=560, skin=1500, shoe=800),
          'crowd': dict(cloth=1500, head=1300, hand=130, skin=900, shoe=210)}


def outside():
    import argparse, subprocess
    from concurrent.futures import ThreadPoolExecutor
    p = argparse.ArgumentParser()
    p.add_argument('root'); p.add_argument('--only', nargs='+', choices=sorted(CFG)); p.add_argument('--no-blend', action='store_true'); p.add_argument('--jobs', type=int, default=3)
    p.add_argument('--blender', default=r'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe')
    o = p.parse_args(); root = os.path.abspath(o.root); cache = os.path.join(root, CACHE_REL); os.makedirs(cache, exist_ok=True)
    for d in ('assets/people3d', 'src/game/people3d'): os.makedirs(os.path.join(root, d), exist_ok=True)
    def one(n):
        log = os.path.join(cache, n + '.log'); out = []
        def blender(script, *a):
            r = subprocess.run([o.blender, '--background', '--factory-startup', '--python-exit-code', '3', '--python', script, '--', root, n, *a], capture_output=True, text=True, encoding='utf-8', errors='replace')
            open(log, 'a', encoding='utf-8').write(r.stdout + r.stderr); out.extend(l for l in r.stdout.splitlines() if l.startswith('P3D'))
            if r.returncode: raise RuntimeError(n + '\n' + (r.stdout + r.stderr)[-2500:])
        open(log, 'w').close()
        src = os.path.join(root, 'models', n + '_tripo_textured.glb'); npz = os.path.join(cache, n + '.npz')
        if not os.path.exists(npz) or os.path.getmtime(npz) < os.path.getmtime(src): blender(os.path.join(root, 'tools', 'people3d_prep.py'))
        out.append(atlas(root, cache, n)); blender(os.path.abspath(__file__), '0' if o.no_blend else '1'); return '\n'.join(out)
    bad = False
    with ThreadPoolExecutor(o.jobs) as x:
        for f in [x.submit(one, n) for n in (o.only or CFG)]:
            try: print(f.result())
            except Exception as e: bad = True; print('ERRORE', e)
    if bad: sys.exit(1)


# ===================================================================================================== atlante e zone
def atlas(root, cache, who):
    import numpy as np
    from PIL import Image, ImageFilter
    C = CFG[who]; Z = np.load(os.path.join(cache, who + '.npz')); P, T, U, K = Z['P'], Z['T'], Z['U'], Z['K']
    ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
    kind = {k: n for n, ks in C['parts'].items() for k in ks}; keep = np.isin(K, list(kind)); T, U, K = T[keep], U[keep], K[keep]
    IMG = {k: np.array(Image.open(os.path.join(cache, f'{who}_{k}.png')).convert('RGB')) for k in kind}
    lum = lambda c: c @ np.array([.2126, .7152, .0722]); sat = lambda c: c.max(-1) - c.min(-1)
    # tipo di ogni triangolo; le parti 'mix' si dividono in base a colore e posizione
    c = P[T].mean(1)
    if 'neck' in C['parts']:                                      # del collo di Tripo resta solo il fondo, dentro il girocollo
        m = ~np.isin(K, C['parts']['neck']) | (c[:, 2] < .352); T, U, K, c = T[m], U[m], K[m], c[m]; kind.update({k: 'skin' for k in C['parts']['neck']})
    legs = [k for k in kind if kind[k] == 'leg']; kind.update({k: 'pants' for k in legs})
    F = np.array([KINDS.index(kind[k]) if kind[k] != 'mix' else 1 for k in K])
    for k in legs:                                                # la scarpa ha una copia sua dell'immagine: le suole bianche confinano coi pantaloni e sbaverebbero
        m = (K == k) & (c[:, 2] < C['hem']); F[m] = KINDS.index('shoe'); K = np.where(m, k + 50, K); kind[k + 50] = 'shoe'; IMG[k + 50] = IMG[k]
    if who == 'mascot_1': F[(K == 0) & (c[:, 2] > .2228) & (c[:, 1] > .06)] = KINDS.index('head')      # un pezzo di nuca che Tripo ha messo nella maglia
    if 'spot' in C: q = C['spot']; F[(K == q['part']) & (c[:, 0] > q['x']) & (c[:, 1] > q['y'][0]) & (c[:, 1] < q['y'][1]) & (c[:, 2] > q['z'][0]) & (c[:, 2] < q['z'][1])] = KINDS.index('gear')
    for k in [k for k in kind if kind[k] == 'mix']:
        m = np.where(K == k)[0]; im = IMG[k] / 255.; h, w = im.shape[:2]; uv = U[m].mean(1)
        col = im[((1 - uv[:, 1]) * h).astype(int).clip(0, h - 1), (uv[:, 0] * w).astype(int).clip(0, w - 1)]; q = c[m]
        skin = (col[:, 0] - col[:, 2] > .09) & (lum(col) > .16)
        if who == 'coach_4':                                      # calvo, felpa grigia sotto la giacca blu: testa, felpa (trim) e giacca nella stessa parte
            r = np.hypot(q[:, 0], q[:, 1]); up = (q[:, 2] > .412) | (skin & (q[:, 2] > .33) & (r < .085)) | ((q[:, 2] > .378) & (q[:, 0] > .035) & (r < .10))
            F[m[(lum(col) > .27) & (col[:, 2] - col[:, 0] < .16)]] = KINDS.index('trim'); F[m[up]] = KINDS.index('head')
        elif who == 'uomo_2': hand = np.abs(q[:, 1]) > .3795; F[m[hand]] = KINDS.index('hand')
        else:                                                     # allenatore in tuta: collo, volto, capelli e berretto nella parte del busto
            blue = col[:, 2] - col[:, 0] > .045; up = (q[:, 2] > .338) & (~blue | (q[:, 2] > .385)); r = np.hypot(q[:, 0], q[:, 1]); up |= skin & (q[:, 2] > .31) & (r < .07)
            brow = skin & (q[:, 2] < .442) & (q[:, 0] < .078); cap = up & ~brow & (((q[:, 2] > .432) | ((q[:, 0] > .078) & (q[:, 2] > .418))) | ((lum(col) < .16) & (sat(col) < .07) & (q[:, 2] > .408)))
            F[m[up]] = KINDS.index('head'); F[m[cap]] = KINDS.index('cap')
        # niente triangoli isolati: vince la maggioranza dei vicini
        for _ in range(12 if who == 'coach_4' else 4):
            n = np.zeros((len(P), len(KINDS))); np.add.at(n, T.ravel(), np.eye(len(KINDS))[np.repeat(F, 3)]); F[m] = n[T[m]].sum(1).argmax(1)
        if who == 'coach_4':                                      # isole di felpa sul pizzetto o sui profili della giacca: prendono il tipo che le circonda
            for kd in ('trim', 'head', 'top', 'trim'):
                t = np.where(F[m] == KINDS.index(kd))[0]; lab = np.arange(len(P)); tri = T[m[t]]
                while True:
                    low = lab[tri].min(1); new = lab.copy(); np.minimum.at(new, tri.ravel(), np.repeat(low, 3)); new = new[new]
                    if (new == lab).all(): break
                    lab = new
                g = lab[tri[:, 0]]; cnt = np.bincount(g, minlength=len(P)); big = cnt[g] >= .08 * cnt.max(); bad = m[t[~big]]
                vote = np.zeros((len(P), len(KINDS))); ok = np.setdiff1d(m, bad); np.add.at(vote, T[ok].ravel(), np.eye(len(KINDS))[np.repeat(F[ok], 3)]); left = bad
                while len(left):                                  # dal bordo verso l'interno
                    v = vote[T[left]].sum(1); hit = v.sum(1) > 0
                    if not hit.any(): break
                    F[left[hit]] = v[hit].argmax(1); np.add.at(vote, T[left[hit]].ravel(), np.eye(len(KINDS))[np.repeat(F[left[hit]], 3)]); left = left[~hit]
    # riquadri: potenze di due in ordine di grandezza; se non ci stanno si dimezzano prima i pantaloni
    size = {k: min(1024, IMG[k].shape[0]) for k in kind}
    for t in ('pants', 'pants', 'shoe', 'gear', 'top', 'skin', 'shoe'):
        if sum(s * s for s in size.values()) <= 2048 * 2048: break
        for k in sorted([k for k in kind if kind[k] == t], key=lambda k: -size[k]):
            if sum(s * s for s in size.values()) > 2048 * 2048 and size[k] > 256: size[k] //= 2
    assert sum(s * s for s in size.values()) <= 2048 * 2048, size
    slot, at = {}, 0
    for k in sorted(kind, key=lambda k: -size[k]):                # ordine a Z: i quadrati grandi per primi non lasciano buchi
        q, x, y, b = at // 1024, 0, 0, 0
        while q: x |= (q & 1) << b; y |= ((q >> 1) & 1) << b; q >>= 2; b += 1
        slot[k] = (x * 32, y * 32, size[k]); at += size[k] * size[k]
    photo = np.full((2048, 2048, 3), 40, np.uint8); tint = photo.copy(); mask = np.zeros((2048, 2048, 3), np.uint8); tones = {}
    lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055)
    def used(k):                                                  # texel davvero coperti: per i toni medi
        m = Image.new('L', (size[k],) * 2)
        from PIL import ImageDraw
        d = ImageDraw.Draw(m); s = size[k]
        for t in U[K == k]: d.polygon([(a * s, (1 - b) * s) for a, b in t], fill=255)
        return np.array(m) > 0
    def area(k, *names):                                          # zona della texture occupata dai triangoli di quei tipi
        from PIL import ImageDraw, ImageFilter
        g = Image.new('L', (size[k],) * 2); d = ImageDraw.Draw(g)
        for q in U[np.isin(F, [KINDS.index(n) for n in names]) & (K == k)]: d.polygon([(x * size[k], (1 - y) * size[k]) for x, y in q], fill=255)
        return np.asarray(g.filter(ImageFilter.MaxFilter(3))) / 255.
    def fill(im, on):                                             # spazi vuoti fra i pezzi: prendono il colore vicino, così nei livelli ridotti non affiora il nero
        im = im if im.ndim == 3 else im[..., None]; lv = [(im * on[..., None], on.astype(float)[..., None])]; half = lambda a: (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4
        while len(lv[-1][0]) > 1: lv.append((half(lv[-1][0]), half(lv[-1][1])))
        out = lv[-1][0] / np.maximum(lv[-1][1], 1e-9)
        for c, w in lv[-2::-1]: up = out.repeat(2, 0).repeat(2, 1); out = np.where(w > 0, c / np.maximum(w, 1e-9), up)
        return np.squeeze(out)
    blur = lambda a, r: np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))) / 255.
    small = {k: np.asarray(Image.fromarray(IMG[k]).resize((size[k],) * 2, Image.LANCZOS)) / 255. for k in kind}; A, B, on = {}, {}, {}
    for k, t in kind.items():
        if k in C.get('plain', ()): q = small[k][used(k)]; small[k] = np.broadcast_to(np.median(q[lum(q) < np.quantile(lum(q), .3)], 0), small[k].shape).copy()
        if 'warm' in C and t in ('head', 'hand'): small[k] = np.clip(small[k] * np.array(C['warm']), 0, 1)
        im = small[k]; l, s = lum(im), sat(im); one = np.ones(l.shape); zero = one * 0; on[k] = used(k); r = size[k] / 512
        skin = ss(.07, .12, im[..., 0] - im[..., 2]) * ss(.14, .24, l)
        if t in ('top', 'pants', 'mix'):
            a, b = one, zero
            if C.get('navy'):
                b = ss(.34, .5, l) * (1 - ss(.16, .24, s)) * (1 - ss(.015, .045, blur(im[..., 0] - im[..., 2], 1.5 * r))); a = 1 - ss(.24, .36, l) * (1 - ss(.16, .24, s))
                if t != 'pants': a = a * (ss(.018, .05, blur(im[..., 2] - im[..., 0], 1.5 * r)) if who != 'attrezzista' else 1)
            if t != 'pants': a, b = a * (1 - skin), b * (1 - skin)
            if legs and t == 'pants':                             # niente profili: i texel chiari sul bordo sono sbavature di Tripo
                on[k] = np.asarray(Image.fromarray((on[k] * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(5))) > 0
                a, b = one, zero; small[k] = im * np.minimum(1, 1.35 * np.median(l[on[k]]) / np.maximum(l, 1e-4))[..., None]
            if t == 'mix' and who == 'coach_4':
                f = area(k, 'head'); g = area(k, 'trim') * (1 - f); a = (1 - f) * (1 - g); b = g * ss(.10, .2, blur(l, 1.2 * r)) + f * skin; IMG['f'] = f
            if t == 'mix' and who == 'coach_1':                   # testa nella stessa immagine: pelle nel verde, capelli e berretto nel rosso
                f = np.zeros(l.shape); g = Image.new('L', (size[k],) * 2); from PIL import ImageDraw; d = ImageDraw.Draw(g)
                h = np.isin(F, [KINDS.index('head'), KINDS.index('cap')]) & (K == k)
                for q in U[h]: d.polygon([(x * size[k], (1 - y) * size[k]) for x, y in q], fill=255)
                f = np.asarray(g.filter(ImageFilter.MaxFilter(3))) / 255.; dark = 1 - ss(.16, .30, l); hair = dark * ss(.35, .7, blur(dark, 5 * r))
                a, b = a * (1 - f) + hair * f, b * (1 - f) + skin * f; IMG['f'] = f
            if t == 'mix' and who == 'uomo_2': b = np.maximum(b, skin)
        elif t == 'trim': a, b = zero, one
        elif t == 'cap': a, b = one, zero
        elif t in ('hand', 'skin'): a, b = zero, ss(.10, .2, l)
        elif t == 'head':
            dark = 1 - ss(.24, .40, l); a = dark * ss(.4, .75, blur(dark, 6 * r)); b = (1 - a) * ss(.2, .34, l) * (1 - ss(.55, .75, l) * (1 - ss(.08, .16, s)))
        else: a, b = zero, zero
        if 'spot' in C and k == C['spot']['part']: g = area(k, 'gear'); a, b = a * (1 - g), b * (1 - g)
        if t in C.get('keep', ()): a, b = zero, zero                 # jeans e simili: colore della foto
        if C.get('fixed'): a, b = zero, zero                      # colori di Tripo così come sono: niente zone ricolorabili
        A[k], B[k] = a, b
    # tono di ogni zona: mediana dei texel che le appartengono, su tutte le parti insieme
    def tone(name, picks):
        v = [small[k][on[k] & (m > .8)] for k, m in picks]; v = np.concatenate(v) if v else np.zeros((0, 3))
        if len(v): tones[name] = '#%02x%02x%02x' % tuple(int(x * 255 + .5) for x in np.median(v, 0))
        return np.median(lin(v) @ np.array([.2126, .7152, .0722])) if len(v) else .2
    of = lambda *t: [k for k in kind if kind[k] in t]; f = IMG.pop('f', None); hd = lambda m, k, inv: m if f is None or kind[k] != 'mix' else m * (1 - f) if inv else m * f
    MED = {'top': tone('top', [(k, hd(A[k], k, True)) for k in of('top', 'mix')]), 'pants': tone('pants', [(k, A[k]) for k in of('pants')]),
           'trim': tone('trim', [(k, B[k]) for k in of('trim')] or [(k, hd(B[k], k, True)) for k in of('top', 'pants', 'mix')] if C.get('navy') or of('trim') else [])}
    tone('skin', [(k, B[k]) for k in of('hand', 'skin')] if who in ('warmup',) else [(k, hd(B[k], k, False)) for k in of('head')] or [(k, B[k] * f) for k in of('mix')])
    if f is None: MED['hair'] = tone('hair', [(k, A[k]) for k in of('head')]); MED['cap'] = tone('cap', [(k, A[k]) for k in of('cap')])
    else:
        ci, ce = [np.isin(F, [KINDS.index(n)]) & (K == 0) for n in ('cap', 'head')]; from PIL import ImageDraw; g = Image.new('L', (size[0],) * 2); d = ImageDraw.Draw(g)
        for q in U[ci]: d.polygon([(x * size[0], (1 - y) * size[0]) for x, y in q], fill=255)
        capm = np.asarray(g.filter(ImageFilter.MaxFilter(3))) / 255.; A[0] = np.maximum(A[0] * (1 - capm), capm); B[0] = B[0] * (1 - capm)
        MED['cap'] = tone('cap', [(0, capm)]); MED['hair'] = tone('hair', [(0, A[0] * f * (1 - capm))])
    def neutral(im, med): return srgb(np.clip(lin(im) @ np.array([.2126, .7152, .0722]) / max(med, 1e-4), 0, 1.6) / 1.6)[..., None]
    for k, t in kind.items():
        im, a, b = small[k], A[k][..., None], B[k][..., None]; first = {'top': 'top', 'mix': 'top', 'pants': 'pants', 'cap': 'cap', 'head': 'hair'}.get(t, 'top'); out = im
        na = neutral(im, MED[first])
        if t == 'mix' and f is not None: na = na * (1 - f[..., None]) + neutral(im, MED['hair']) * f[..., None]; na = na * (1 - capm[..., None]) + neutral(im, MED['cap']) * capm[..., None]
        isskin = t in ('head', 'hand', 'skin') or (t == 'mix' and who == 'uomo_2')
        if not isskin: q = b * (1 - f[..., None]) if t == 'mix' and f is not None else b; out = out * (1 - q) + neutral(im, MED['trim']) * q
        out = out * (1 - a) + na * a; x, y, s = slot[k]; e = lambda v: (np.clip(v, 0, 1) * 255 + .5).astype(np.uint8)
        photo[y:y + s, x:x + s] = e(fill(im, on[k])); tint[y:y + s, x:x + s] = e(fill(out, on[k])); mask[y:y + s, x:x + s, 0] = e(fill(A[k], on[k])); mask[y:y + s, x:x + s, 1] = e(fill(B[k], on[k]))
    d = os.path.join(root, 'assets', 'people3d'); t = Image.fromarray(tint); t.save(os.path.join(d, who + '.jpg'), quality=86, optimize=True); t.resize((1024, 1024), Image.LANCZOS).save(os.path.join(d, who + '_lo.jpg'), quality=84, optimize=True)
    Image.fromarray(mask).resize((1024, 1024), Image.BOX).save(os.path.join(d, who + '_mask.png'), optimize=True); Image.fromarray(photo).save(os.path.join(cache, who + ('_photo.png' if C.get('fixed') else '_photo.jpg')), quality=92)
    if C.get('bake'):
        for n, a in (('tint', tint), ('maschera', mask), ('photo', photo)): Image.fromarray(a).save(os.path.join(cache, f'{who}_{n}_piena.png'))
    if C.get('badge'): card(os.path.join(cache, 'cartellino.png'))
    S = np.array([slot[k] for k in K], float); u = np.clip(U, .002, .998); uv = np.stack([(S[:, None, 0] + u[..., 0] * S[:, None, 2]) / 2048, 1 - (S[:, None, 1] + (1 - u[..., 1]) * S[:, None, 2]) / 2048], -1)
    np.savez(os.path.join(cache, who + '_in.npz'), P=P, T=T, U=uv.astype(np.float32), F=F, H=P[np.unique(Z['T'][Z['K'] == C['helmet']])] if 'helmet' in C else np.zeros((0, 3)))
    json.dump(tones, open(os.path.join(cache, who + '_tones.json'), 'w')); return f'P3D {who} toni {tones} riquadri {sorted(size.values())[::-1]}'


def card(path):
    """tessera per Blender: nel gioco la disegna src/game/People3D.js con le stesse misure"""
    from PIL import Image, ImageDraw, ImageFont
    if os.path.exists(path): return
    im = Image.new('RGB', (256, 512), '#f8fafc'); d = ImageDraw.Draw(im); F = lambda s: ImageFont.truetype('arialbd.ttf', s); red = '#c8102e'
    d.rectangle((0, 0, 256, 96), red); d.rectangle((0, 372, 256, 384), red); d.text((128, 54), 'HIL 2026', '#fff', F(44), 'mm'); d.rectangle((78, 112, 178, 228), '#cbd5e1')
    d.ellipse((104, 132, 152, 180), '#64748b'); d.pieslice((86, 188, 170, 268), 180, 360, '#64748b'); d.text((128, 262), 'CRONOMETRISTA', '#0f172a', F(27), 'mm')
    for i in range(34):
        if i * 7 % 5 < 3: d.rectangle((40 + i * 5.2, 320, 41.5 + i * 5.2 + i % 3, 354), '#0f172a')
    d.rectangle((0, 385, 256, 448), red); d.rectangle((0, 449, 256, 512), '#9aa3ad'); im.save(path)


# ===================================================================================================== dentro Blender
def inside(root, who, blend):
    import bpy, bmesh
    import numpy as np
    from mathutils import Matrix, Vector
    from mathutils.kdtree import KDTree
    from mathutils.bvhtree import BVHTree
    C = CFG[who]; Q = {**FIT, **C.get('fit', {})}; cache = os.path.join(root, CACHE_REL); Z = np.load(os.path.join(cache, who + '_in.npz')); P, T, U, F = Z['P'].astype(float), Z['T'], Z['U'], Z['F']
    ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)); kidx = {n: i for i, n in enumerate(KINDS)}
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)

    # ------------------------------------------------------------------ misure: i perni al centro degli arti, dalle sezioni del modello
    V = P[np.unique(T)]; z0 = V[:, 2].min(); top = max(V[:, 2].max(), Z['H'][:, 2].max() if len(Z['H']) else -9); S = C['tall'] / (top - z0); mid = lambda q: (q.min(0) + q.max(0)) / 2
    trunk = V[(np.abs(V[:, 1]) < .06) & (np.abs(V[:, 2] - .12) < .05)]; XC = float(mid(trunk)[0]) - .004
    arm = lambda y, g: (lambda q: np.array([mid(q)[0], g * y, mid(q)[2]]))(V[(np.abs(V[:, 1] * g - y) < .006) & (V[:, 2] > Q['armz'])])
    leg = lambda z, g: (lambda q: np.array([mid(q)[0], mid(q)[1], z]))(V[(np.abs(V[:, 2] - z) < .006) & (V[:, 1] * g > .004) & (np.abs(V[:, 1]) < .14)])
    game = lambda q: np.c_[-np.asarray(q, float).reshape(-1, 3)[:, 1] * S, (np.asarray(q, float).reshape(-1, 3)[:, 2] - z0) * S, -(np.asarray(q, float).reshape(-1, 3)[:, 0] - XC) * S]
    JOINTS = ['hip', 'body', 'head', 'armL', 'elbowL', 'armR', 'elbowR', 'legL', 'kneeL', 'skateL', 'legR', 'kneeR', 'skateR', 'handL', 'handR']; J = JOINTS.index
    def frame(p, q=None):
        """matrice di legame: l'asse -Y del perno va lungo l'arto"""
        p = game(p)[0]; R = np.eye(3)
        if q is not None:
            y = p - game(q)[0]; y /= np.linalg.norm(y); z = np.array([0, 0, 1.]); z -= y * (z @ y); z /= np.linalg.norm(z); R = np.c_[np.cross(y, z), y, z]
        M = np.eye(4); M[:3, :3] = R; M[:3, 3] = p; return M
    HIP, SHY, ELY, WRY = Q['hip'], Q['sh'], Q['el'], Q['wr']; bind, rest, par = {}, {}, {}
    for n, z in (('hip', HIP + .025), ('body', HIP + .085), ('head', Q['neck'])): bind[n] = frame([XC, 0, z])
    bind['head'][2, 3] = -.012 * S * 1.0                          # il collo sta un po' avanti all'asse del busto
    for s, g in (('L', 1), ('R', -1)):
        a, b, c = arm(.148, g), arm(ELY, g), arm(WRY, g); a = a + (a - b) * (.148 - SHY) / (ELY - .148); a[2] += .008      # perno verso l'interno: spalla non gonfia a braccio abbassato
        bind['arm' + s], bind['elbow' + s], bind['hand' + s] = frame(a, b), frame(b, c), frame(c, c + (c - b)); k, e = leg(C['knee'], g), leg(C['ankle'], g); h = np.array([(XC + k[0]) / 2, g * .058, HIP])
        bind['leg' + s], bind['knee' + s], bind['skate' + s] = frame(h, k), frame(k, e), frame(e)
        # a riposo: braccia lungo i fianchi, gambe dritte; ogni perno alla distanza vera dal precedente
        d = lambda i, j: float(np.linalg.norm(bind[i][:3, 3] - bind[j][:3, 3]))
        rest['arm' + s] = bind['arm' + s][:3, 3] - bind['body'][:3, 3]; rest['elbow' + s] = [0, -d('arm' + s, 'elbow' + s), 0]; rest['hand' + s] = [0, -d('elbow' + s, 'hand' + s), 0]
        rest['leg' + s] = bind['leg' + s][:3, 3]; rest['knee' + s] = [0, -d('leg' + s, 'knee' + s), 0]; rest['skate' + s] = [0, -d('knee' + s, 'skate' + s), 0]
        par.update({'arm' + s: 'body', 'elbow' + s: 'arm' + s, 'hand' + s: 'elbow' + s, 'leg' + s: None, 'knee' + s: 'leg' + s, 'skate' + s: 'knee' + s})
    rest['hip'] = bind['hip'][:3, 3]; rest['body'] = bind['body'][:3, 3] - rest['hip']; rest['head'] = bind['head'][:3, 3] - bind['body'][:3, 3]; par.update(hip=None, body='hip', head='body')

    # ------------------------------------------------------------------ pesi: una funzione sola della posizione, così gli strati non si attraversano
    KN, AN = C['knee'], C['ankle']
    def weights(P, F):
        x, y, z = P.T; a = np.abs(y); W = np.zeros((len(P), len(JOINTS))); at = lambda *n: np.isin(F, [kidx[i] for i in n]); sides = (('L', y > 0), ('R', y <= 0))
        up = ss(*Q['y'], a) * np.maximum(ss(*Q['z'], z), ss(*Q['out'], a)); up *= ~at('head', 'cap', 'gear', 'shoe'); f = ss(ELY - .03, ELY + .03, a); w = np.where(at('hand'), 1., ss(WRY - .012, WRY + .008, a) * at('skin'))
        low = ss(HIP + .055, HIP - .045, z) * (1 - up); low[at('gear')] = 0; hip = ss(HIP + .145, HIP + .035, z) * (1 - up) - low; hip = np.clip(hip, 0, 1)
        k = ss(KN + .034, KN - .034, z); e = np.where(at('shoe'), 1., ss(AN + .02, AN - .03, z) * .8); l = ss(-.016, .016, y)
        for s, g in sides:
            W[:, J('arm' + s)] = up * (1 - f) * g; W[:, J('elbow' + s)] = up * f * (1 - w) * g; W[:, J('hand' + s)] = up * f * w * g; q = low * (l if s == 'L' else 1 - l)
            W[:, J('leg' + s)] = q * (1 - k); W[:, J('knee' + s)] = q * k * (1 - e); W[:, J('skate' + s)] = q * k * e
        W[:, J('hip')] = hip; W[:, J('body')] = 1 - up - low - hip
        for i in np.where(at('head', 'cap'))[0]:                  # collo: passa al busto; capelli lunghi e coda seguono la testa
            h = 1. if Q['rigid'] or F[i] == kidx['cap'] or x[i] < XC - .040 or z[i] > .36 else float(ss(.315, .352, z[i])); W[i] = 0; W[i, J('head')] = h; W[i, J('body')] = 1 - h
        m = at('shoe')
        for s, g in sides: W[m & g] = np.eye(len(JOINTS))[J('skate' + s)]
        return W
    # mani: dita un po' piegate; chi si riscalda le ha chiuse sul bastone, l'addetto alla pista sul manico dello spazzolone
    grip = {}
    def warp(P, F):
        G = game(P); h = np.isin(F, [kidx['hand']]) | (np.isin(F, [kidx['skin']]) & (np.abs(P[:, 1]) > WRY - .03) & (P[:, 2] > 0)); y0, R = (-.072, .023) if C.get('fist') else (-.005 * S / 2.05, .16 * S / 2.05)
        for s, g in (('L', 1), ('R', -1)):
            m = np.where(h & (P[:, 1] * g > 0))[0]
            if not len(m): continue
            M = bind['hand' + s]; q = (np.linalg.inv(M) @ np.c_[G[m], np.ones(len(m))].T).T[:, :3]; x, y = q[:, 0] * g, q[:, 1].copy(); pal = (y < -.05) & (y > -.09); md = np.median(x[pal]) if pal.any() else np.median(x)
            f = y < y0; ang = np.minimum((y0 - y[f]) / R, 4.4); rr = np.maximum(R - x[f] + md, .004); x[f], y[f] = md + R - rr * np.cos(ang), y0 - rr * np.sin(ang); G[m] = (M @ np.c_[x * g, y, q[:, 2], np.ones(len(q))].T).T[:, :3]
            if C.get('fist'): grip[s] = [round(float(v), 4) for v in ((md + R) * g, y0, np.median(q[pal, 2]))]
        return G

    # ------------------------------------------------------------------ normali dalla superficie fitta, lisciate
    vk = np.zeros(len(P), int); vk[T.ravel()] = np.repeat(F, 3); G = warp(P, vk); n = len(P)
    fn = np.cross(G[T[:, 1]] - G[T[:, 0]], G[T[:, 2]] - G[T[:, 0]]); add = lambda i, w: np.stack([np.bincount(i, w[:, j], n) for j in range(3)], 1); N = sum(add(T[:, j], fn) for j in range(3)); unit = lambda a: a / (np.linalg.norm(a, axis=1)[:, None] + 1e-12); N = unit(N)
    E = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]])
    for _ in range(2): N = unit(N * 2 + add(E[:, 0], N[E[:, 1]]) + add(E[:, 1], N[E[:, 0]]))
    use = np.unique(T); tree = KDTree(len(use))
    for i, j in enumerate(use): tree.insert(G[j], i)
    tree.balance(); DN = N[use]

    # ------------------------------------------------------------------ riduzione, per gruppi
    def mesh_of(sel):
        v, inv = np.unique(T[sel], return_inverse=True); t = inv.reshape(-1, 3); me = bpy.data.meshes.new('m'); me.from_pydata(P[v].tolist(), [], t.tolist())
        for _ in KINDS: me.materials.append(None)
        me.polygons.foreach_set('material_index', F[sel].astype(np.int32)); me.uv_layers.new(name='UVMap').data.foreach_set('uv', U[sel].astype(np.float32).ravel()); return me
    groups = {g: mesh_of(np.isin(F, [kidx[k] for k in KINDS if GROUP[k] == g])) for g in ('cloth', 'head', 'hand', 'skin', 'shoe') if np.isin(F, [kidx[k] for k in KINDS if GROUP[k] == g]).any()}
    skates = C['ankle'] == SKATES['ankle'] or who == 'mascot_1'
    def reduce(me, tris, face=0):
        o = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(o); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / len(me.polygons)); m.use_collapse_triangulate = True
        if face:                                                  # il viso conta più dei capelli: tiene più triangoli
            q = np.array([v.co[:] for v in me.vertices]); nx = np.array([v.normal.x for v in me.vertices]); z = q[:, 2]; hit = (z > .345) & (z < .425) & (np.abs(q[:, 1]) < .036) & (nx > -.1); hit &= q[:, 0] > q[hit, 0].max() - .05
            a, b = o.vertex_groups.new(name='viso'), np.where(hit)[0].tolist(); a.add(np.where(~hit)[0].tolist(), 1., 'REPLACE'); a.add(b, .0, 'REPLACE'); m.vertex_group = 'viso'; m.vertex_group_factor = face
        dg = bpy.context.evaluated_depsgraph_get(); dg.update(); q = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o); return q
    def sealed(me):
        """bordi chiusi prima di ridurre molto: altrimenti orli e tagli si prendono quasi tutti i triangoli e i vestiti si strappano"""
        bm = bmesh.new(); bm.from_mesh(me); uv = bm.loops.layers.uv.active; near = {v: (v.link_loops[0][uv].uv.copy(), v.link_faces[0].material_index) for v in bm.verts if v.is_boundary and v.link_loops}
        new = bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)['faces']; new = bmesh.ops.triangulate(bm, faces=new)['faces'] if new else []
        for f in new:
            t = [near[l.vert] for l in f.loops if l.vert in near]
            if t: f.material_index = t[0][1]
            for l in f.loops: l[uv].uv = near[l.vert][0] if l.vert in near else t[0][0] if t else (0, 0)
        bm.to_mesh(me); bm.free(); return me
    def arrays(me):
        me.calc_loop_triangles(); L = np.array([t.loops[:] for t in me.loop_triangles]); K = np.array([t.material_index for t in me.loop_triangles]); vi = np.array([l.vertex_index for l in me.loops]); uv = np.array([l.uv[:] for l in me.uv_layers[0].data]); co = np.array([v.co[:] for v in me.vertices])
        lk = np.zeros(len(vi), int); lk[L.ravel()] = np.repeat(K, 3); _, first, inv = np.unique(np.c_[vi, np.round(uv * 16384).astype(np.int64), lk], axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); T = inv[L]
        p, k = co[vi[first]], lk[first]; g = warp(p, k); f = np.cross(g[T[:, 1]] - g[T[:, 0]], g[T[:, 2]] - g[T[:, 0]]); acc = np.zeros((len(co), 3))
        for j in range(3): np.add.at(acc, vi[first][T[:, j]], f)
        nv = unit(acc)[vi[first]]
        for i in range(len(g)):
            for _, j, _ in tree.find_n(g[i], 6):
                if DN[j] @ nv[i] > .4: nv[i] = DN[j]; break
        return p, g, nv, uv[first], k, T

    dense = []
    def rebaked(parts, lod):
        """modelli 'fixed': riduzione unita in una mesh sola, UV nuove e colori riportati dalla superficie fitta: scritte e numeri non si deformano"""
        bm = bmesh.new()
        for q in parts: bm.from_mesh(q)
        me = bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free(); size = 2048 if lod == 'hi' else 1024
        for l in list(me.uv_layers): me.uv_layers.remove(l)
        me.uv_layers.new(name='UVMap'); sc = bpy.context.scene; low = bpy.data.objects.new('low', me); sc.collection.objects.link(low)
        if not dense and C.get('bake'):                           # superficie fitta con l'atlante: una mesh sola
            q = bpy.data.materials.new('fitta'); q.use_nodes = True; nt = q.node_tree
            t = nt.nodes.new('ShaderNodeTexImage'); t.name = 'colore'; e = nt.nodes.new('ShaderNodeEmission'); nt.links.new(t.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL').inputs[0])
            for k in np.unique(F):                                # un oggetto per tipo: la pelle non finisce sul cappuccio e la felpa non finisce sulla giacca
                dm = bpy.data.meshes.new('fitta'); dm.from_pydata(P.tolist(), [], T[F == k].tolist()); dm.uv_layers.new(name='UVMap').data.foreach_set('uv', U[F == k].astype(np.float32).ravel())
                dm.materials.append(q); o = bpy.data.objects.new('fitta', dm); o['tipo'] = int(k); sc.collection.objects.link(o); dense.append(o)
        elif not dense:                                           # colori dall'originale di Tripo, non dalla versione già alleggerita
            old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(root, 'models', who + '_tripo_textured.glb')); bpy.context.view_layer.update()
            for o in [o for o in bpy.data.objects if o not in old]:
                if o.type != 'MESH' or int(o.name.split('_')[2].split('.')[0]) not in sum(C['parts'].values(), ()): continue
                nt = o.data.materials[0].node_tree; t = next(n for n in nt.nodes if n.type == 'TEX_IMAGE' and any(l.to_socket.name == 'Base Color' for l in n.outputs[0].links)); e = nt.nodes.new('ShaderNodeEmission')
                nt.links.new(t.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL').inputs[0]); dense.append(o)
        def flat(o, image):                                       # l'indice di tipo resta sulle facce
            m = bpy.data.materials.new('x'); m.use_nodes = True; nt = m.node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = image; nt.nodes.active = t
            while len(o.data.materials) < len(KINDS): o.data.materials.append(None)
            for i in range(len(KINDS)): o.data.materials[i] = m
            return m
        out_ = bpy.data.images.new('cotta_' + lod, size, size); flat(low, out_)
        bpy.ops.object.select_all(action='DESELECT'); low.select_set(True); bpy.context.view_layer.objects.active = low; bpy.context.view_layer.update()
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.0025 if lod == 'hi' else .004); bpy.ops.object.mode_set(mode='OBJECT')
        for o in dense: o.select_set(True)
        sc.render.engine = 'CYCLES'; sc.cycles.samples = 8; sc.cycles.use_denoising = False
        if C.get('bake'):
            A_ = os.path.join(root, 'assets', 'people3d', who); hi = lod == 'hi'
            for src, dest, px, fmt in [('tint', A_ + ('.jpg' if hi else '_lo.jpg'), size, 'JPEG'), ('maschera', A_ + ('_mask.png' if hi else '_mask_lo.png'), 1024 if hi else 512, 'PNG')] + ([('photo', os.path.join(cache, who + '_photo.jpg'), size, 'JPEG')] if hi else []):
                im = bpy.data.images.load(os.path.join(cache, f'{who}_{src}_piena.png')); to = bpy.data.images.new(src + lod, px, px, is_data=src == 'maschera')
                if src == 'maschera': im.colorspace_settings.name = 'Non-Color'
                dense[0].data.materials[0].node_tree.nodes['colore'].image = im; flat(low, to)
                on = low.data.materials[0]; ray = dict(type='EMIT', use_selected_to_active=True, cage_extrusion=.0018 if hi else .006, max_ray_distance=.012 if hi else .024)
                for o in dense: o.select_set(True)
                bpy.ops.object.bake(margin=8, **ray); off = flat(low, bpy.data.images.new('scarto', 64, 64))
                for o in dense:
                    for d in dense: d.select_set(d == o)
                    for i in range(len(KINDS)): low.data.materials[i] = on if i == o['tipo'] else off
                    if o['tipo'] in {p.material_index for p in low.data.polygons}: bpy.ops.object.bake(margin=2, use_clear=False, **ray)
                to.filepath_raw = dest; to.file_format = fmt; to.save(quality=90) if fmt == 'JPEG' else to.save()
            a = arrays(me); bpy.data.objects.remove(low); return a
        bpy.ops.object.bake(type='EMIT', use_selected_to_active=True, cage_extrusion=.0018 if lod == 'hi' else .006, max_ray_distance=.012 if lod == 'hi' else .024, margin=8)
        caps = [o for o in dense if int(o.name.split('_')[2].split('.')[0]) in C['parts'].get('cap', ())]
        if caps and Q['rigid']:                                   # casco e orecchie si toccano: la testa si ripassa senza il casco
            flat(low, bpy.data.images.new('scarto', 64, 64)); m = flat(bpy.data.objects.new('x', bpy.data.meshes.new('x')), out_); low.data.materials[kidx['head']] = m
            for o in caps: o.select_set(False)
            bpy.ops.object.bake(type='EMIT', use_selected_to_active=True, cage_extrusion=.0018 if lod == 'hi' else .006, max_ray_distance=.012 if lod == 'hi' else .024, margin=4, use_clear=False)
        f = os.path.join(root, 'assets', 'people3d', who + ('.jpg' if lod == 'hi' else '_lo.jpg')); out_.filepath_raw = f; sc.render.image_settings.file_format = 'JPEG'; out_.file_format = 'JPEG'; out_.save(quality=90)
        a = arrays(me); bpy.data.objects.remove(low); return a

    # ------------------------------------------------------------------ cartellino: nastro appoggiato alla stoffa e tessera
    def badge():
        bvh = BVHTree.FromPolygons(P.tolist(), T[np.isin(F, [kidx['top'], kidx['trim']])].tolist()); zv, hood = .185, C['badge'].get('hood'); q = V[(np.abs(V[:, 1]) < .05) & (np.abs(V[:, 2] - .352) < .004)]; q = q[q[:, 0] > q[:, 0].max() - .10]; NX = float(mid(q)[0])
        def front(y, z):
            h = bvh.ray_cast(Vector((.5, y, z)), Vector((-1, 0, 0))); return h[0].x if h[0] else XC
        def around(t):                                            # giro del collo: sul girocollo, dall'alto
            for r in (.047, .050, .053, .056, .060, .064):
                h = bvh.ray_cast(Vector((NX + r * math.cos(t), r * math.sin(t), .40)), Vector((0, 0, -1)))
                if h[0] and h[0].z > .30: return [h[0].x, h[0].y, h[0].z + .0025]
            return [NX + .06 * math.cos(t), .06 * math.sin(t), .325]
        def line(g):
            pts = [] if hood else [around(g * t) for t in np.linspace(math.pi, 1.0, 16)]
            y1, z1 = (g * .036, .316) if hood else (pts[-1][1], pts[-1][2] - .004); s = np.linspace(0, 1, 16)[0 if hood else 1:]; Y = y1 * (1 - s) + g * .004 * s; Z_ = z1 * (1 - s) + zv * s; X = np.array([front(y, z) for y, z in zip(Y, Z_)]) + .0028
            for _ in range(3):                                    # teso: non entra nelle pieghe
                for i in range(len(X)):
                    for a in range(i):
                        for b in range(i + 1, len(X)): X[i] = max(X[i], X[a] + (X[b] - X[a]) * (s[i] - s[a]) / (s[b] - s[a]))
                break
            q = np.array(pts + np.c_[X, Y, Z_].tolist()); m = len(pts)
            for _ in range(3): q[1:m + 2] = (q[:m + 1] + 2 * q[1:m + 2] + q[2:m + 3]) / 4 if m else q[1:2]
            if m: q[0, 1] = 0
            return q, m
        v, f, uv, nn = [], [], [], []
        def strip(path, w, v0, v1, normal):
            b = len(v); d = np.gradient(path, axis=0); d = unit(d); side = unit(np.cross(d, normal)); m = len(path)
            for i in range(m):
                for g in (-1, 1): v.append(path[i] + side[i] * g * w / 2); uv.append(((g + 1) / 2, v0 + (v1 - v0) * i / (m - 1))); nn.append(normal[i])
            f.extend((b + 2 * i, b + 2 * i + 1, b + 2 * i + 3) for i in range(m - 1)); f.extend((b + 2 * i, b + 2 * i + 3, b + 2 * i + 2) for i in range(m - 1))
        for g in (1, -1):
            q, m = line(g); xs0 = q[-1, 0]
            if m:                                                 # passo regolare, liscio, mai dentro la stoffa
                for _ in range(6):
                    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; t = np.linspace(0, d[-1], 34); q = np.stack([np.interp(t, d, q[:, j]) for j in range(3)], 1); q[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
                    for i in range(1, len(q) - 1):
                        h = bvh.find_nearest(Vector(q[i])); nn_ = np.array(h[1]); k = (q[i] - np.array(h[0])) @ nn_
                        if k < .0026 and h[3] < .02: q[i] += nn_ * (.0026 - k)
            nr = np.array([bvh.find_nearest(Vector(p))[1][:] for p in q]); nr[-6:] = [1, 0, .1]
            for _ in range(8): nr = unit(np.r_[nr[:1], (nr[:-2] + 2 * nr[1:-1] + nr[2:]) / 4, nr[-1:]])
            d = unit(np.gradient(q, axis=0)); nr = unit(nr - d * (nr * d).sum(1)[:, None]); strip(q, .0088, .13, .24, nr)
        w, h = .044, .061; ct = zv - .012; xs = max(front(y, z) for y in np.linspace(-w / 2, w / 2, 5) for z in np.linspace(ct - h, ct, 7)) + .0035
        strip(np.array([[max(xs, xs0) + .0012, 0, zv + .008], [xs + .0025, 0, ct - .005]]), .007, .02, .10, np.array([[1., 0, 0]] * 2))
        for x, nx in ((xs + .001, 1), (xs - .001, -1)):           # tessera: davanti e dietro uguali
            b = len(v)
            for y, z, a, c in ((-1, 1, 0, 1), (1, 1, 1, 1), (1, 0, 1, .25), (-1, 0, 0, .25)): v.append(np.array([x, y * w / 2, ct - h * (1 - z)])); uv.append((a if nx > 0 else 1 - a, c)); nn.append(np.array([nx, 0, 0.]))
            f.extend([(b, b + 2, b + 1), (b, b + 3, b + 2)])
        v, nn = np.array(v), np.array(nn); q = (nn[:, 1], nn[:, 2], nn[:, 0]); return v, game(v), unit(np.c_[-q[0], q[1], -q[2]]), np.array(uv), np.zeros(len(v), int), np.array(f)

    tones = json.load(open(os.path.join(cache, who + '_tones.json'))); LO, HI = np.array([-1.25, -.05, -.6]) * S / 2.05, np.array([1.25, 2.2, .6]) * S / 2.05; r5 = lambda a: [round(float(x), 5) for x in np.ravel(a)]
    out = {'joints': JOINTS, 'parent': [-1 if par[j] is None else J(par[j]) for j in JOINTS], 'rest': [r5(rest[j]) for j in JOINTS], 'bind': [r5(bind[j].T) for j in JOINTS], 'range': [r5(LO), r5(HI)], 'height': C['tall'], 'tones': tones, **({'loMask': True} if C.get('bake') else {}),
           'crest': (lambda c: r5([-c[0] * S, (c[1] - z0) * S, c[2] * S / 1.85]))(C.get('crest', CREST)), 'lods': {}}
    def pack(p, g, nv, uv, k, t, badge=False):
        W = np.tile(np.eye(len(JOINTS))[J('body')], (len(p), 1)) if badge else weights(p, k); idx = np.argsort(-W, axis=1)[:, :4]; w = np.take_along_axis(W, idx, 1); w /= w.sum(1)[:, None]; q = np.round(w * 255).astype(int); q[:, 0] += 255 - q.sum(1)
        assert len(p) < 65536 and (g >= LO).all() and (g <= HI).all(), (g.min(0), g.max(0))
        return {'n': len(p), 'pos': b64(np.round((g - LO) / (HI - LO) * 65535 - 32768).astype(np.int16)), 'nrm': b64(np.round(nv * 127).astype(np.int8)), 'uv': b64(np.round(np.clip(uv, 0, 1) * 65535).astype(np.uint16)),
                'zone': b64(np.array([0 if C.get('fixed') else ZONE[KINDS[i]] for i in k], np.uint8)), 'si': b64(idx.astype(np.uint8)), 'sw': b64(q.astype(np.uint8)), 'index': b64(t.astype(np.uint16))}
    show, closed = {}, {}; tag = badge() if C.get('badge') else None
    for lod, bud in BUDGET.items():
        A = []; o = 0; cnt = {}; low = []
        if lod == 'crowd' and (C.get('fixed') or C.get('bake')): out['lods'][lod] = out['lods']['lo']; continue      # sono personaggi unici: niente versione da tribuna
        for g, me in groups.items():
            if lod != 'hi' and g != 'hand':
                if g not in closed: closed[g] = sealed(reduce(me, BUDGET['hi'][g] * 1.2 * C.get('more', 1)))
                me = closed[g]
            want = bud[g] * (1.7 if g == 'shoe' and skates else 1) * (C.get('more', 1) if g == 'head' else C.get('cloth', 1) if g == 'cloth' else 1)
            if g == 'head' and lod != 'hi':                       # al viso fino a metà dei triangoli, il resto a nuca e capelli
                for w in (1., .5, .25, .12, .06, .03, .015, .007, .003, 0):
                    q = reduce(me, want, w); c = np.array([p.center[:] for p in q.polygons]); n = int(((c[:, 2] > .345) & (c[:, 2] < .425) & (np.abs(c[:, 1]) < .036) & (c[:, 0] > c[:, 0].max() - .05)).sum())
                    if n <= want * .5 and len(c) < want * 1.05: break
                print('P3D', who, lod, 'viso', n, 'peso', w)
            else: q = reduce(me, want)
            if C.get('fixed') or C.get('bake'): low.append(q); cnt[g] = len(q.polygons); continue
            a = arrays(q); A.append(a[:5] + (a[5] + o,)); o += len(a[0]); cnt[g] = len(a[5])
            if lod == 'hi': show[g] = a
        if low: A = [rebaked(low, lod)]
        if low and lod == 'hi': show['tutto'] = A[0]
        out['lods'][lod] = {'body': pack(*(np.concatenate([a[i] for a in A]) for i in range(6)))}
        if tag: out['lods'][lod]['badge'] = pack(*tag, badge=True)
        print('P3D', who, lod, sum(cnt.values()), 'triangoli', cnt)
    if grip: out['grip'] = grip
    if 'helmet' in C:                                             # testa e casco del giocatore: appoggiati dove Tripo ha messo il casco
        d = json.loads(open(os.path.join(root, 'src', 'game', 'Player3DModel.js'), encoding='utf-8').read().split('_DATA = ', 1)[1].rstrip().rstrip(';')); h = d['lods']['hi']['Helmet']; lo, hi = np.array(d['range'][0]), np.array(d['range'][1])
        q = lo + (np.frombuffer(base64.b64decode(h['pos']), np.int16).reshape(-1, 3) + 32768.) / 65535 * (hi - lo); m = game(Z['H']); m = m[m[:, 1] > (.405 - z0) * S]; k = float(np.ptp(m[:, 0]) / np.ptp(q[:, 0]))
        print('P3D casco: rapporto', round(k, 3), 'misure', q.min(0).round(3), q.max(0).round(3), m.min(0).round(3), m.max(0).round(3)); k = 1.0
        out['headFit'] = {'scale': k, 'pos': r5([0, m[:, 1].max() - q[:, 1].max() * k, m[:, 2].max() - q[:, 2].max() * k])}; print('P3D testa', out['headFit'])
    print('P3D', who, 'scala', round(S, 3), 'braccio %.3f %.3f gamba %.3f %.3f' % (-rest['elbowL'][1], -rest['handL'][1], -rest['kneeL'][1], -rest['skateL'][1]))
    open(os.path.join(root, 'src', 'game', 'people3d', who + '.js'), 'w', encoding='utf-8', newline='\n').write('// GENERATO da tools/generate_people3d.py: non modificare a mano. Uso: src/game/People3D.js\n(window.HIL_PEOPLE3D_DATA = window.HIL_PEOPLE3D_DATA || {}).%s = ' % who + json.dumps(out, separators=(',', ':')) + ';\n')

    # ------------------------------------------------------------------ GLB e file Blender, posa a T, colori delle foto
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    sc = bpy.context.scene; sc.name = who; col = bpy.data.collections.new(who + ' finito'); sc.collection.children.link(col)
    def material(name, f):
        q = bpy.data.materials.new(name); q.use_nodes = True; b = next(x for x in q.node_tree.nodes if x.type == 'BSDF_PRINCIPLED'); b.inputs['Roughness'].default_value = .72; t = q.node_tree.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f); q.node_tree.links.new(t.outputs[0], b.inputs['Base Color']); return q
    skin = material(who, os.path.join(root, 'assets', 'people3d', who + '.jpg') if C.get('fixed') else os.path.join(cache, who + '_photo.jpg'))
    def obj(name, p, uv, t, mat):
        me = bpy.data.meshes.new(name); me.from_pydata(p.tolist(), [], t.tolist()); u = me.uv_layers.new(name='UVMap').data
        for l in me.loops: u[l.index].uv = uv[l.vertex_index]
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7); bm.to_mesh(me); bm.free()
        for f in me.polygons: f.use_smooth = True
        me.materials.append(mat); o = bpy.data.objects.new(name, me); col.objects.link(o); return o
    IT = dict(tutto='Persona', cloth='Vestiti', head='Testa', hand='Mani', skin='Pelle', shoe='Scarpe' if not skates else 'Pattini')
    for g, (p, _, _, uv, k, t) in show.items(): obj(IT[g], p, uv, t, skin)
    if tag: obj('Cartellino', tag[0], tag[3], tag[5], material('Cartellino', os.path.join(cache, 'cartellino.png')))
    if 'headFit' in out:                                          # testa, casco e visiera del giocatore, da models/player_visor.glb
        old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(root, 'models', 'player_visor.glb')); bpy.context.view_layer.update(); gz = lambda z: np.interp(z, (.27, .5), (1.56, 2.0615))
        for o in [o for o in bpy.data.objects if o not in old]:
            if o.type == 'MESH' and o.name.split('.')[0] in ('Head', 'Helmet', 'Visor', 'Visor_Edge', 'Strap'):
                w = np.array([(o.matrix_world @ v.co)[:] for v in o.data.vertices]); k = 2.05 / S; b = out['headFit']['pos']; w = np.c_[w[:, 0] * k - b[2] / S + XC, w[:, 1] * k, (w[:, 2] * 2.05) / S]
                o.parent = None; o.matrix_world = Matrix.Identity(4); o.data.vertices.foreach_set('co', w.astype(np.float32).ravel())
                for c in list(o.users_collection): c.objects.unlink(o)
                col.objects.link(o)
            else: bpy.data.objects.remove(o)
        hz = [max(v.co.z for v in o.data.vertices) for o in col.objects if o.name.startswith('Helmet')][0]; up = Z['H'][:, 2].max() - hz
        for o in col.objects:
            if o.name.split('.')[0] in ('Head', 'Helmet', 'Visor', 'Visor_Edge', 'Strap'):
                for v in o.data.vertices: v.co.z += up
    bpy.ops.object.select_all(action='DESELECT')
    for o in col.objects: o.select_set(True)
    bpy.context.view_layer.objects.active = col.objects[0]
    bpy.ops.export_scene.gltf(filepath=os.path.join(root, 'models', who + '.glb'), export_format='GLB', use_selection=True, export_image_format='JPEG', export_jpeg_quality=90, export_animations=False)
    if blend:
        ex = bpy.data.collections.new('Originale Tripo'); sc.collection.children.link(ex); old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(root, 'models', who + '_tripo_textured.glb'))
        for o in [o for o in bpy.data.objects if o not in old]:
            for q in list(o.users_collection): q.objects.unlink(o)
            ex.objects.link(o)
        ex.hide_render = True; bpy.context.view_layer.layer_collection.children[ex.name].hide_viewport = True
        for d in (bpy.data.meshes, bpy.data.materials, bpy.data.images):
            for x in [x for x in d if not x.users]: d.remove(x)
        for scr in bpy.data.screens:
            for ar in scr.areas:
                for sp in ar.spaces:
                    if sp.type == 'VIEW_3D': sp.shading.type = 'MATERIAL'
        bpy.ops.file.pack_all(); bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(root, 'models', who + '.blend'), compress=True)


if __name__ == '__main__':
    if '--' in sys.argv and IN_BLENDER: a = sys.argv[sys.argv.index('--') + 1:]; inside(a[0], a[1], a[2] == '1')
    else: outside()
