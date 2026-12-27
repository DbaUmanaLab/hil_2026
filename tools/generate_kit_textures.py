"""Texture delle divise per il giocatore modellato (src/game/Player3D.js, models/player_cage.glb e player_visor.glb), dai PNG di assets/jerseys/.

Per ogni divisa scrive due immagini, nelle UV del modello:
  <divisa>_body.png    2048x1024, mesh Jersey_Body: metà sinistra davanti, metà destra dietro (vista da dietro);
                       in verticale dal colletto (alto) all'orlo (basso)
  <divisa>_sleeve.png  512x1024, mesh Sleeve_L e Sleeve_R: in orizzontale attorno al braccio (sinistra = lato
                       esterno, destra = lato interno, uguale davanti e dietro), in verticale dalla spalla al polso

I PNG delle divise sono foto con le braccia lungo i fianchi: busto e maniche si toccano, quindi i loro bordi sono
indicati a mano in KITS (pixel del PNG) per quelle più curate; per le altre li trova auto(). Voci di KITS:
  top, hem   righe del colletto e dell'orlo davanti
  L, R       bordo sinistro e destro del busto: [(y, x), ...]
  I          bordo interno della manica a sinistra nella foto: [(y, x), ...] (quello esterno è la sagoma)
  v          righe di inizio e fine della manica
  sh         colore delle spalle, usato sopra la sagoma e per lo sprone dietro
  mask       zone della manica da coprire (numeri, scritte tagliate): (y0, y1, u0, u1, colore)
  yoke       fin dove (0-1 in verticale) il retro ha il colore delle spalle (0: niente sprone)
  base       facoltativo: colore del busto fuori dalla foto (altrimenti il più frequente)
  inset      facoltativo: pixel della foto scartati ai bordi del busto
  sleeve     come si stende la manica: kind 'bands' (bande lette dalla foto, un colore per riga, con una figura
             ripetuta facoltativa), 'panels' (colori pieni disegnati) o 'photo' (la foto, con le coperture di mask);
             tilt: pendenza delle bande nella foto
  bands      da dove (0-1 in verticale) il retro riprende le bande dell'orlo dal davanti
  panel      facoltativo: (y, larghezza dietro in metri, colore) pannelli sui fianchi, da quella riga in giù
  cover      facoltativo: numeri stampati davanti, coperti sfumando fra sopra e sotto: (u0, u1, v0, v1), 0-1
  clean      facoltativo: (y0, y1, larghezza 0-1) grafica tagliata sui fianchi, coperta con il colore del busto

Uso (dalla cartella del progetto):
  python tools/generate_kit_textures.py . assets/player3d/kits --all --format jpg      # tutte, per il gioco
  python tools/generate_kit_textures.py . CARTELLA_USCITA [--kit cittadella_1 ...] [--player ROSSI 21] [--format jpg]
--player disegna nome e numero sul retro, solo per le anteprime.
Richiede numpy e Pillow.
"""
import argparse, json, os
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image, ImageDraw, ImageFont

H, BW, SW = 1024, 1024, 256
# misure della stesura, in metri di gioco (tools/generate_player3d.py le usa per le UV): mezza larghezza di stoffa del
# davanti e del dietro, quote di orlo, colletto e cima (oltre il colletto la stoffa gira sulle spalle); manica: da |y| a |y|
GEO = dict(half=.42, bottom=.907, collar=1.734, top=1.86, arm0=.12, arm1=.365)
KITS = {
    'cittadella_1': dict(
        top=114, hem=363,
        L=[(114, 139), (157, 147), (230, 152), (290, 156), (309, 156), (347, 154), (370, 153)],
        R=[(114, 304), (157, 299), (230, 293), (290, 287), (328, 288), (370, 293)],
        I=[(125, 140), (157, 142), (230, 146), (270, 147), (290, 145), (309, 137), (328, 131), (347, 128)],
        v=(165, 347), sh=(226, 223, 222), mask=[(160, 279, 0, .62, (214, 211, 211))],
        yoke=0, bands=.765, base=(226, 223, 222), inset=1,
        sleeve=dict(kind='bands', tilt=.15, plain=(222, 220, 219), stamp=(222, 320, 240, 344, 4), ink=(232, 200, 160), paper=(178, 18, 28),
                    width=84, height=125, at=302, **{'from': 268}), cover=[(.06, .315, .11, .235), (.468, .548, .098, .148)], num=(200, 16, 46), edge=(20, 35, 90)),
    'cittadella_2': dict(
        top=109, hem=438,
        L=[(109, 128), (160, 131), (282, 134), (354, 134), (402, 130), (440, 128)],
        R=[(109, 304), (160, 301), (282, 297), (354, 298), (402, 302), (440, 305)],
        I=[(130, 116), (180, 122), (250, 128), (282, 128), (306, 121), (330, 116), (354, 110), (378, 103), (402, 96), (414, 94)],
        v=(152, 412), sh=(228, 225, 224), mask=[(126, 404, 0, .27, (158, 24, 28))],
        yoke=.1, bands=1, base=(168, 18, 24), panel=(255, .035, (24, 28, 62)), inset=1,
        sleeve=dict(kind='panels', outer=(178, 24, 30), inner=(226, 224, 224), oval_color=(24, 28, 62), oval=(1, .60, .30, .30),
                    split=[(-.1, 1.02), (.12, 1.02), (.34, .52), (.6, .44), (1.1, .42)],
                    cuff=[(.955, .97, (235, 235, 235)), (.97, 1.2, (24, 28, 62))]), num=(245, 245, 245), edge=(20, 35, 90)),
    'cittadella_3': dict(
        top=28, hem=490,
        L=[(28, 93), (250, 98), (429, 98), (490, 98)], R=[(28, 341), (396, 340), (490, 337)],
        I=[(85, 84), (250, 93), (370, 91), (396, 84), (429, 73), (452, 72)],
        v=(85, 450), sh=(20, 20, 22), mask=[(80, 163, 0, 1, (17, 17, 19)), (120, 180, 0, .35, (17, 17, 19))],
        yoke=.3, bands=1, inset=1,
        sleeve=dict(kind='bands', tilt=.05, plain=(20, 20, 22), **{'from': 350}), clean=(400, 470, .075), num=(245, 245, 245), edge=(18, 18, 20)),
    'metz': dict(
        top=38, hem=524,
        L=[(38, 95), (110, 95), (160, 99), (240, 106), (285, 107), (320, 108), (355, 106), (390, 104), (425, 101), (460, 98), (526, 93)],
        R=[(38, 337), (110, 337), (160, 333), (240, 326), (285, 325), (320, 324), (355, 326), (390, 328), (425, 331), (460, 334), (526, 339)],
        I=[(80, 85), (160, 87), (240, 98), (290, 95), (320, 91), (355, 89), (390, 80), (425, 73), (460, 64), (480, 61)],
        v=(88, 477), sh=(30, 130, 58),
        mask=[(140, 176, 0, .18, (28, 122, 52)), (232, 298, 0, .47, (18, 18, 18)), (327, 354, 0, .55, (18, 18, 18)), (422, 450, 0, .55, (18, 18, 18))],
        yoke=.1, bands=.79, sleeve=dict(kind='photo', tilt=.05), num=(28, 140, 62), edge=(255, 255, 255)),
}
# Divise ufficiali degli arbitri (assets/jerseys/referee_*.png). Le righe si disegnano dritte, con passo e colori della
# foto, e dalla foto arrivano solo i marchi. Misure in pixel della foto:
#   top, hem    colletto e orlo; mid: centro del petto
#   stripes     (centro di una riga nera, passo, larghezza); fade: righe che nascono sfumando fra due quote
#   yoke        spalle nere sopra la spezzata (distanza dal centro, quota); raglan: la stessa cosa fino alla manica
#   red         riga colorata: (x0, x1, colore), interrotta fra le quote di gap; patch: poligoni coperti
#   stamp       marchi copiati dalla foto (x0, y0, x1, y1); base: nero dell'orlo da quella quota
#   arm         maniche, 0 cucitura - 1 polso: (inizio, fine, colore); edge: filetti neri; side: riga lungo il braccio
BLACK, WHITE = (20, 20, 22), (240, 240, 243)
REFEREES = {
    'referee_italia': dict(top=88, hem=500, mid=217, stripes=(217, 45.5, 25), yoke=[(0, 96), (55, 96), (145, 138), (400, 170)],
                           patch=[([(158, 50), (272, 50), (232, 146), (204, 146)], BLACK)], collar=(26, 146), stamp=[(121, 181, 312, 223), (197, 224, 238, 255)],
                           arm=[(.27, .42, (228, 81, 30))], cuff=.955),
    'referee_spain': dict(top=70, hem=545, mid=217, stripes=(178.5, 70, 35), red=(299, 323, (226, 30, 32)), gap=(158, 228), collar=(26, 96),
                          patch=[([(196, 40), (236, 40), (236, 74), (222, 82), (210, 82), (196, 74)], BLACK)], yoke=None, stamp=[(108, 62, 236, 218), (291, 160, 341, 224)], arm=[], side=(226, 30, 32), cuff=.90),
    'referee_france': dict(top=72, hem=500, mid=215, stripes=(215 - 33, 66, 33), fade=(238, 282), raglan=[(0, 70), (40, 80), (86, 115), (110, 150), (121, 200), (124, 245), (125, 252)], yoke=None,
                           patch=[], stamp=[(262, 138, 314, 198)], base=470, arm=[(-.2, .11, BLACK), (.11, .40, (225, 37, 27))], cuff=.92),
    'referee_international': dict(top=80, hem=500, mid=217, stripes=(217, 45.5, 25), yoke=[(0, 98), (60, 98), (145, 140), (400, 172)],
                                  patch=[], collar=(40, 122), stamp=[(253, 155, 299, 217)], arm=[(.27, .42, (141, 198, 63))], cuff=.955),
}
KITS.update({k: dict(num=BLACK, edge=WHITE) for k in REFEREES})


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def sample(img, y, xs):
    x0 = np.floor(xs).astype(int).clip(0, img.shape[1] - 2)
    y0 = min(int(y), img.shape[0] - 2)
    f, g = (xs - x0)[:, None], y - y0
    row = lambda r: img[r, x0, :3] * (1 - f) + img[r, x0 + 1, :3] * f
    return row(y0) * (1 - g) + row(y0 + 1) * g


def edge(points, y):
    return np.interp(y, *zip(*points))


def body(a, alpha, k, player):
    # sopra e sotto la sagoma la foto è vuota: colore delle spalle, poi l'ultimo colore dell'orlo
    b = a[..., :3].copy()
    for x in range(a.shape[1]):
        r = np.where(alpha[:, x])[0]
        if len(r):
            t = min(r[0] + 3, a.shape[0] - 1)
            b[:t, x] = b[t, x] if r[0] < k['top'] + 4 else k['sh']
            b[r[-1] - 2:, x] = b[r[-1] - 3, x]
    size = k['hem'] - k['top']
    ppm = size / (GEO['collar'] - GEO['bottom'])                                   # pixel della foto per metro di stoffa
    L, R = (lambda y: edge(k['L'], y)), (lambda y: edge(k['R'], y))
    for u0, u1, v0, v1 in k.get('cover', ()):
        r0, r1 = (int(k['top'] + v * size) for v in (v0, v1)); c0, c1 = (int(L(r0) + u * (R(r0) - L(r0))) for u in (u0, u1))
        up, dn = (np.median(b[r - 1:r + 2, c0:c1], axis=(0, 1)) for r in (r0, r1))
        t = np.linspace(0, 1, r1 - r0)[:, None, None]
        soft = lambda n: smooth(-1, 4, np.minimum(np.arange(n), np.arange(n)[::-1]).astype(float))
        w = np.minimum(soft(r1 - r0)[:, None], soft(c1 - c0)[None])[..., None] if c1 - c0 > 16 else 1
        b[r0:r1, c0:c1] = b[r0:r1, c0:c1] * (1 - w) + (up * (1 - t) + dn * t) * w
    # la foto sta al centro in scala vera, senza stirarsi; oltre i suoi bordi proseguono i colori riga per riga
    ys = k['top'] + (GEO['collar'] - np.linspace(GEO['top'], GEO['bottom'], H)) * ppm
    v = (ys - k['top']) / size
    mid = np.median([(L(y) + R(y)) / 2 for y in ys])
    m = (np.arange(BW) + .5 - BW / 2) / (BW * .497) * GEO['half']                     # metri dal centro del petto
    xs = mid + m * ppm / GEO.get('wide', 1)                                        # wide: maglia del portiere, più larga
    front = np.array([sample(b, min(max(y, 0), k['hem']), xs.clip(0, a.shape[1] - 1.01)) for y in ys])
    lo, hi = np.array([L(y) for y in ys])[:, None], np.array([R(y) for y in ys])[:, None]
    inside = np.minimum(xs[None] - lo, hi - xs[None])                              # pixel della foto dal bordo del busto
    core = front[(v > .25) & (v < .75)][:, np.abs(m) < .15].reshape(-1, 3)
    q = (core // 24).astype(int) @ [256, 16, 1]
    u, c = np.unique(q, return_counts=True)
    base = np.array(k.get('base', core[q == u[c.argmax()]].mean(0)), float)          # colore più frequente del busto
    rows = np.tile(base, (H, 1))
    rows[v < k['yoke']] = k['sh']
    if k['bands'] < 1:                                                              # bande dell'orlo, prese dal davanti
        on = v >= k['bands']
        rows[on] = np.array([np.median(front[i][(inside[i] > 4)], axis=0) for i in np.where(on)[0]])
    for i, col in k.get('rows', {}).items(): rows[np.abs(v - i / 100) <= .0055] = col
    if 'rows' in k: rows[v < 0] = rows[np.where(v >= 0)[0][-1] if v[0] > v[-1] else np.where(v >= 0)[0][0]]
    if 'clean' in k:
        y0, y1, w = k['clean']; on = (ys >= y0) & (ys <= y1)
        inside = np.where(on[:, None], inside - w * (hi - lo), inside)
    side = np.repeat(rows[:, None], BW, axis=1); back = side.copy()
    if 'panel' in k:                                                                # pannelli sui fianchi, stessa larghezza davanti e dietro
        y0, back_w, col = k['panel']
        side[ys > y0] = col
        back[np.ix_(ys > y0, np.abs(m) > GEO['half'] - back_w)] = col
    w = smooth(k.get('inset', 3), k.get('inset', 3) + 4, inside)[..., None]
    front = side * (1 - w) + front * w
    out = Image.fromarray(np.concatenate([front, back], axis=1).clip(0, 255).astype('uint8'))
    if player:
        d = ImageDraw.Draw(out); f = (GEO['collar'] - GEO['bottom']) / (GEO['top'] - GEO['bottom'])
        for text, cy, size, sw in ((player[0].upper(), .23, 85, 6), (player[1], .515, 370, 11)):
            d.text((BW * 1.5, H * (1 - f + f * cy)), text, font=ImageFont.truetype('ariblk.ttf', size), fill=k['num'], anchor='mm', stroke_width=sw, stroke_fill=k['edge'])
    return out


def sleeve(a, alpha, k):
    """orizzontale: attorno al braccio, 0 lato esterno, 1 lato interno; verticale: dalla spalla al polso"""
    arm = np.linspace(GEO['arm0'], GEO['arm1'], H); t = (arm - .128) / (.359 - .128)     # 0 cucitura, 1 orlo del polso
    ys = k['v'][0] + t.clip(0, 1) * (k['v'][1] - k['v'][0])
    u = (np.linspace(0, 1, SW * 2) - .02) / .96
    S = k['sleeve']
    if S['kind'] == 'panels':                                                       # colori pieni con bordi disegnati
        img = np.tile(np.array(S['outer'], float), (H, SW * 2, 1))
        def put(mask, col): img[:] = img * (1 - mask[..., None]) + np.array(col, float) * mask[..., None]
        T, U = np.meshgrid(t, u, indexing='ij')
        put(smooth(-.006, .006, U - np.interp(t, *zip(*S['split']))[:, None]), S['inner'])
        cu, ct, ru, rt = S['oval']
        put(smooth(1.015, .985, np.hypot((U - cu) / ru, (T - ct) / rt)), S['oval_color'])
        for t0, t1, col in S['cuff']: put(smooth(t0 - .002, t0 + .002, T) * smooth(t1 + .002, t1 - .002, T), col)
        return Image.fromarray(img.clip(0, 255).astype('uint8'))
    out = np.empty((H, SW * 2, 3))
    for i, y in enumerate(ys):
        x0 = np.where(alpha[int(round(y))])[0][0] + 3; xs = np.linspace(x0, edge(k['I'], y) - 2, SW * 2)
        # nella foto la manica pende: si legge lungo le bande, non in orizzontale
        r = np.array([sample(a, min(max(y + S['tilt'] * (x - x0), 0), k['v'][1]), np.array([x]))[0] for x in xs[::8]])
        if S['kind'] == 'bands': out[i] = np.median(r, axis=0)                      # solo bande: un colore per riga
        else: out[i] = np.stack([np.interp(np.arange(SW * 2), np.arange(0, SW * 2, 8), r[:, c]) for c in range(3)], 1)
    if S['kind'] == 'bands':
        out[ys < S['from']] = S['plain']
        if 'stamp' in S:                                                            # figura ripetuta attorno al polso
            x0, y0, x1, y1, n = S['stamp']; ink, paper = (np.array(S[q], float) for q in ('ink', 'paper'))
            box = np.array(Image.fromarray(a[y0:y1, x0:x1, :3].astype('uint8')).resize((S['width'], S['height']), Image.LANCZOS)).astype(float)
            m = smooth(.3, .6, ((box - paper) @ (ink - paper)) / ((ink - paper) @ (ink - paper)))[..., None]
            r0 = int(np.interp(S['at'], ys, np.arange(H))) - S['height'] // 2
            for c in range(n):
                c0 = int((.02 + .96 * (c + .5) / n) * SW * 2) - S['width'] // 2
                z = out[r0:r0 + S['height'], c0:c0 + S['width']]; z[:] = z * (1 - m) + ink * m
    elif S['kind'] == 'zones':                                                      # due mezzi bracci, ciascuno con il colore più comune delle righe vicine
        n = 9; half = [np.median(out[:, a0:a1].reshape(H, -1, 8, 3).mean(2), axis=1) for a0, a1 in ((16, 256), (256, 496))]
        half = [np.stack([np.median(np.pad(z, ((n, n), (0, 0)), 'edge')[i:i + 2 * n + 1], axis=0) for i in range(H)]) for z in half]
        w = smooth(.44, .56, np.linspace(0, 1, SW * 2))[None, :, None]; out = half[0][:, None] * (1 - w) + half[1][:, None] * w
    else:
        for y0, y1, u0, u1, col in k['mask']:
            on = (ys >= y0) & (ys <= y1); x = np.arange(SW * 2) / 2
            w = (x >= u0 * SW) * (np.clip((u1 * SW - x) / 14, 0, 1) if u1 < 1 else 1.0)
            out[on] += (np.array(col, float) - out[on]) * w[None, :, None]
    return Image.fromarray(out.clip(0, 255).astype('uint8'))


def auto(a, alpha):
    """misure ricavate dalla foto, per le divise senza una voce in KITS: la foto è sempre una maglia vista davanti con le
    braccia lungo i fianchi. Stesse chiavi di KITS; manica 'zones': fasce lette dalla foto senza numeri e scritte"""
    rows = np.where(alpha.any(1))[0]; cols = np.where(alpha.any(0))[0]; y0, y1, x0, x1 = rows[0], rows[-1], cols[0], cols[-1]; h, w = y1 - y0, x1 - x0; cx = (x0 + x1) // 2
    # busto: dove in basso si stacca dalle maniche, il tratto pieno che contiene il centro
    ls, rs = [], []
    for y in range(int(y0 + .5 * h), int(y0 + .97 * h)):
        gap = np.where(~alpha[y])[0]; l = gap[gap < cx]; q = gap[gap > cx]
        if alpha[y, cx] and len(l) and len(q):
            l, q = l[-1] + 1, q[0] - 1
            if .38 * w < q - l < .80 * w: ls.append(l); rs.append(q)
    L, R = (float(np.median(ls)), float(np.median(rs))) if len(ls) > 8 else (x0 + .2 * w, x1 - .2 * w)
    arm = [y for y in range(int(y0 + .12 * h), y1) if alpha[y, x0:int(L) - 3].any()]; v = (int(y0 + .13 * h), int(arm[-1] - .012 * h) if arm else int(y0 + .85 * h))
    # bordo interno della manica: la verticale del busto, o prima se c'è il vuoto in mezzo
    I = []
    for y in range(v[0], v[1] + 1, 6):
        on = np.where(alpha[y, x0:int(L) - 2])[0]
        if len(on) > 8:
            gap = np.where(np.diff(on) > 3)[0]; I.append((y, float(x0 + (on[gap[0]] if len(gap) else on[-1]))))
    rgb = a[..., :3]; med = lambda y, u0, u1: np.median(rgb[y, int(L + u0 * (R - L)):int(L + u1 * (R - L))], axis=0)
    size = h * .975; ys = [min(y1 - 4, int(y0 + t * size)) for t in np.linspace(0, 1, 101)]
    core = rgb[int(y0 + .42 * h):int(y0 + .74 * h), int(L + .05 * (R - L)):int(R - .05 * (R - L))]; both = np.concatenate([core[:, :int(.14 * core.shape[1])], core[:, -int(.14 * core.shape[1]):]], 1).reshape(-1, 3)
    q = (both // 24).astype(int) @ [256, 16, 1]; u, c = np.unique(q, return_counts=True); base = both[q == u[c.argmax()]].mean(0)
    # il retro ripete le fasce orizzontali del davanti: una riga vale se i due fianchi hanno lo stesso colore
    side = [(med(y, .03, .12), med(y, .88, .97)) for y in ys]; ok = [np.abs(p - z).max() < 45 for p, z in side]; far = lambda p: np.abs(p - base).max() > 40
    band = {i: (side[i][0] + side[i][1]) / 2 for i in range(101) if ok[i] and far((side[i][0] + side[i][1]) / 2) and (i < 24 or i > 70)}
    sh = med(int(y0 + .13 * h), -.02, .10)
    # sopra la linea delle spalle i fianchi della foto sono vuoti: vale il colore della spalla
    full = lambda y: alpha[max(0, y - 6), [int(L + q * (R - L)) for q in (.03, .12, .88, .97)]].all()
    skip = next((i for i in range(4, 24) if full(ys[i])), 24) + 1; sh = sum(side[skip + 1]) / 2 if skip < 24 and ok[skip + 1] else sh; band = {i: c for i, c in band.items() if i > skip}; band.update({i: sh for i in range(skip + 1) if far(sh)})
    # colori di numero e nome: l'accento più presente, ben distinto dal fondo
    lum = lambda p: p @ np.array([.299, .587, .114]); px = rgb[int(y0 + .1 * h):int(y0 + .95 * h), int(L):int(R)].reshape(-1, 3); px = px[np.abs(px - base).max(1) > 90]; q = (px // 32).astype(int) @ [256, 16, 1]; u, c = np.unique(q, return_counts=True)
    top = [px[q == k].mean(0) for k in u[np.argsort(-c)][:8]]; top = [p for p in top if abs(lum(p) - lum(base)) > 70]; num = top[0] if top else np.array([18, 22, 34] if lum(base) > 140 else [245] * 3, float)
    edge_ = np.array([245] * 3 if lum(num) < 128 else [18, 22, 34], float)
    return dict(top=int(y0 + .004 * h), hem=int(y0 + size), L=[(0, L), (a.shape[0], L)], R=[(0, R), (a.shape[0], R)], I=I, v=v, sh=tuple(sh), mask=[], yoke=0, bands=1, inset=2, base=tuple(base), rows=band,
                sleeve=dict(kind='zones', tilt=.08), num=tuple(int(x) for x in num), edge=tuple(int(x) for x in edge_),
                # cognome: se il carré ha il colore dei numeri si scambiano scritta e contorno
                swap=np.mean([np.abs(band.get(i, base) - num).max() < 95 for i in range(18, 29)]) > .3)


def referee_body(a, k):
    ppm = (k['hem'] - k['top']) / (GEO['collar'] - GEO['bottom'])
    ys = (k['top'] + (GEO['collar'] - np.linspace(GEO['top'], GEO['bottom'], H)) * ppm)[:, None]
    m = ((np.arange(BW) + .5 - BW / 2) / (BW * .497) * GEO['half'])[None]; xs = k['mid'] + m * ppm / GEO.get('wide', 1); d = np.abs(xs - k['mid'])
    Y, X = np.broadcast_to(ys, (H, BW)), np.broadcast_to(xs, (H, BW)); D = np.abs(X - k['mid'])
    b, w = np.array(BLACK, float), np.array(WHITE, float)
    def put(img, mask, col): img[:] = img * (1 - mask[..., None]) + np.array(col, float) * mask[..., None]
    c, per, wide = k['stripes']; line = smooth(wide / 2 + .5, wide / 2 - .5, np.abs((X - c + per / 2) % per - per / 2))
    if 'fade' in k: line = line * smooth(*k['fade'], Y)
    out = []
    for back in (False, True):
        img = np.tile(w, (H, BW, 1)); put(img, line, b)
        if 'red' in k: x0, x1, col = k['red']; q = X if not back else 2 * k['mid'] - X; put(img, smooth(x0 - per * .28, x0 - per * .28 + 1, q) * smooth(x1 + per * .28, x1 + per * .28 - 1, q), w); put(img, smooth(x0 - .5, x0 + .5, q) * smooth(x1 + .5, x1 - .5, q), col)
        if not back:
            p = Image.fromarray(a[..., :3].astype('uint8')); dr = ImageDraw.Draw(p)
            for poly, col in k['patch']: dr.polygon(poly, fill=tuple(col))
            src = np.array(p).astype(float)
            def photo(x0, y0, x1, y1, soft):
                on = (ys[:, 0] >= y0) & (ys[:, 0] <= y1); cols = (xs[0] >= x0) & (xs[0] <= x1)
                r = np.array([sample(src, y, xs[0][cols]) for y in ys[on, 0]]); f = np.minimum(smooth(0, soft, xs[0][cols] - x0) * smooth(0, soft, x1 - xs[0][cols]), 1)[None] * (smooth(0, soft, ys[on] - y0) * smooth(0, soft, y1 - ys[on]))
                img[np.ix_(on, cols)] = img[np.ix_(on, cols)] * (1 - f[..., None]) + r * f[..., None]
            if 'gap' in k: y0, y1 = k['gap']; x0, x1, _ = k['red']; put(img, smooth(x0 - 3, x0 - 1, X) * smooth(x1 + 3, x1 + 1, X) * smooth(.8, -.8, y0 - 14 * (1 - np.abs(2 * (X - x0) / (x1 - x0) - 1)) - Y) * smooth(.8, -.8, Y - y1 + 14 * (1 - np.abs(2 * (X - x0) / (x1 - x0) - 1))), w)
            if 'collar' in k: r, y1 = k['collar']; put(img, smooth(.7, -.7, np.abs(X - k['mid']) - np.interp(Y, (k['top'], y1), (r * 2.1, r * .45))) * smooth(y1 + 1, y1 - 1, Y), b)
        for q in ('yoke', 'raglan'):
            if k.get(q): put(img, smooth(.8, -.8, Y - np.interp(D, *zip(*k[q]))), b)
        if not back:
            for r in k['stamp']: photo(*r, 1.5)
        if 'base' in k: put(img, smooth(k['base'] - .7, k['base'] + .7, Y), b)
        out.append(img)
    return Image.fromarray(np.concatenate(out, 1).clip(0, 255).astype('uint8'))


def referee_sleeve(k):
    t = ((np.linspace(GEO['arm0'], GEO['arm1'], H) - GEO['arm0'] - .009) / (GEO['arm1'] - GEO['arm0'] - .016))[:, None]; u = ((np.linspace(0, 1, SW * 2) - .02) / .96)[None]
    T, U = np.broadcast_to(t, (H, SW * 2)), np.broadcast_to(u, (H, SW * 2)); img = np.tile(np.array(WHITE, float), (H, SW * 2, 1))
    def put(mask, col): img[:] = img * (1 - mask[..., None]) + np.array(col, float) * mask[..., None]
    per = .4; put(smooth(per / 4 + .006, per / 4 - .006, np.abs((U - .2 + per / 2) % per - per / 2)), BLACK)
    if 'side' in k: put(smooth(.156, .144, U), WHITE); put(smooth(.126, .114, U), k['side'])
    for t0, t1, col in k['arm']:
        put(smooth(t0 - .014, t0 - .010, T) * smooth(t1 + .014, t1 + .010, T), BLACK); put(smooth(t0 - .002, t0 + .002, T) * smooth(t1 + .002, t1 - .002, T), col)
    put(smooth(k['cuff'] - .003, k['cuff'] + .003, T), BLACK)
    return Image.fromarray(img.clip(0, 255).astype('uint8'))


def write(root, out, name, fmt, player=None):
    a = np.array(Image.open(os.path.join(root, 'assets', 'jerseys', name + '.png')).convert('RGBA')).astype(float)
    alpha = a[..., 3] > 230
    if name in REFEREES:
        referee_body(a, REFEREES[name]).save(os.path.join(out, name + '_body.' + fmt), quality=90)
        referee_sleeve(REFEREES[name]).save(os.path.join(out, name + '_sleeve.' + fmt), quality=90)
        print('scritto', name); return
    if name not in KITS: KITS[name] = auto(a, alpha)
    body(a, alpha, KITS[name], player).save(os.path.join(out, name + '_body.' + fmt), quality=90)
    sleeve(a, alpha, KITS[name]).save(os.path.join(out, name + '_sleeve.' + fmt), quality=90)
    print('scritto', name)


def job(t):
    write(*t[:4], t[4]); k = KITS[t[2]]; h = lambda c: '#%02x%02x%02x' % tuple(int(x) for x in c)
    return t[2], dict({'num': h(k['num']), 'edge': h(k['edge'])}, **({'swap': 1} if k.get('swap') else {}))


def main():
    p = argparse.ArgumentParser(description='Texture delle divise per il giocatore 3D')
    p.add_argument('root'); p.add_argument('out')
    p.add_argument('--kit', nargs='+', metavar='DIVISA', help='nomi dei PNG di assets/jerseys; senza, solo quelle di KITS')
    p.add_argument('--all', action='store_true', help='tutte le divise, più il registro dei colori dei numeri src/game/Kits3D.js')
    p.add_argument('--player', nargs=2, metavar=('NOME', 'NUMERO'))
    p.add_argument('--format', choices=('png', 'jpg'), default='png')
    o = p.parse_args()
    os.makedirs(o.out, exist_ok=True)
    names = o.kit or sorted(set(KITS) - set(REFEREES))
    if o.all: names = sorted(f[:-4] for f in os.listdir(os.path.join(o.root, 'assets', 'jerseys')) if f.endswith('.png') and not f.startswith('referee'))
    with ProcessPoolExecutor(min(8, os.cpu_count() or 1)) as x: colors = dict(x.map(job, [(o.root, o.out, n, o.format, o.player) for n in names]))
    if o.all:
        with open(os.path.join(o.root, 'src', 'game', 'Kits3D.js'), 'w', encoding='utf-8', newline='\n') as f:
            f.write('// GENERATO da tools/generate_kit_textures.py --all: divise con la texture in assets/player3d/kits/, colori di numero e nome.\nwindow.HIL_KITS3D = ' + json.dumps(colors, separators=(',', ':')).replace('},', '},\n') + ';\n')


if __name__ == '__main__':
    main()
