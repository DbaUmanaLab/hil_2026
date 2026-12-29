"""Maniche delle divise, ridisegnate a giro intero dalle foto di assets/jerseys/ (src/game/Player3D.js).

Per ogni divisa di KITS scrive assets/player3d/kits/<divisa>_arm.jpg (1024x1024) e registra in src/game/Sleeves3D.js dove
va il numero del giocatore. Le foto mostrano solo mezza manica: qui ogni disegno è rifatto con forme nette, continua
dietro il braccio e non ha numeri né scritte tagliate; il numero vero di ogni giocatore lo aggiunge il gioco.

Coordinate: orizzontale in gradi attorno al braccio (0 = lato esterno, 90 = davanti, -90 = dietro, 180 = interno),
verticale t da 0 (cucitura della spalla) a 1 (orlo del polso). I disegni sono simmetrici fra davanti e dietro, tranne
stemmi e scritte, che il gioco non specchia mai: la stessa immagine vale per i due bracci.

Uso (dalla cartella del progetto):  python tools/generate_sleeve_textures.py . [--kit asiago_1 ...]
Richiede numpy e Pillow.
"""
import argparse, json, math, os, random
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFont

N, SS = 1024, 3
S = N * SS
ROW = lambda t: (.0327 + .943 * t)                     # t -> altezza nell'immagine, come GEO di generate_kit_textures.py
ASP = 300                                              # gradi di giro lunghi quanto t = 1, per non deformare stemmi e cerchi


class Art:
    def __init__(s, root, base):
        s.root = root; s.im = Image.new('RGB', (S, S), base); s.d = ImageDraw.Draw(s.im)

    def pt(s, p): return ((.5 + p[0] / 360) * S, ROW(p[1]) * S)

    def poly(s, pts, col, both=True):
        s.d.polygon([s.pt(p) for p in pts], fill=col)
        if both: s.d.polygon([s.pt((-p[0], p[1])) for p in pts], fill=col)

    def band(s, t0, t1, col): s.d.rectangle([0, round(ROW(t0) * S), S, round(ROW(t1) * S)], fill=col)

    def above(s, line, col):                           # tutto quello che sta sopra una linea da 0 a 180 gradi
        s.poly([(0, -.1)] + line + [(180, -.1)], col)

    def line(s, pts, w, col, both=True):               # w: spessore in t
        for g in ((1, -1) if both else (1,)):
            q = [s.pt((g * a, b)) for a, b in pts]; r = w * .943 * S / 2
            s.d.line(q, fill=col, width=max(1, round(2 * r)), joint='curve')
            for x, y in q: s.d.ellipse([x - r, y - r, x + r, y + r], fill=col)

    def image(s, im, deg, t, h):                       # h: altezza in t; proporzioni vere sul braccio
        b = im.getchannel('A').getbbox(); im = im.crop(b); hp = round(h * .943 * S); wp = round(h * ASP / 360 * S * im.width / im.height)
        im = im.resize((wp, hp), Image.LANCZOS); x, y = s.pt((deg, t)); s.im.paste(im, (round(x - wp / 2), round(y - hp / 2)), im)

    def logo(s, name, deg, t, h, tint=None):           # tint: stemma a un colore solo, per i fondi dove non si leggerebbe
        im = Image.open(os.path.join(s.root, 'assets/logos', name + '.png')).convert('RGBA')
        if tint: k = Image.new('RGBA', im.size, tint + (0,)); k.putalpha(im.getchannel('A')); im = k
        s.image(im, deg, t, h)

    def text(s, txt, deg, t, h, col, font='ariblk.ttf', slant=0, stretch=1):
        f = ImageFont.truetype(font, 400); x0, y0, x1, y1 = f.getbbox(txt); im = Image.new('L', (x1 - x0 + 200, y1 - y0 + 8), 0)
        ImageDraw.Draw(im).text((100 - x0, 4 - y0), txt, font=f, fill=255)
        im = im.transform(im.size, Image.AFFINE, (1, slant, -slant * im.height / 2, 0, 1, 0), Image.BICUBIC)
        im = im.resize((round(im.width * stretch), im.height)); out = Image.new('RGBA', im.size, col + (0,)); out.putalpha(im); s.image(out, deg, t, h)

    def vtext(s, txt, deg, t, w, col, up=True):        # scritta lungo il braccio, dal polso alla spalla; w: larghezza in gradi
        f = ImageFont.truetype('ariblk.ttf', 300); x0, y0, x1, y1 = f.getbbox(txt); im = Image.new('L', (x1 - x0, y1 - y0), 0); ImageDraw.Draw(im).text((-x0, -y0), txt, font=f, fill=255)
        wp = round(w / 360 * S); im = im.rotate(90 if up else -90, expand=True); hp = round(wp * im.height / im.width * .92 * (N / 360) / (N * .943 / ASP)); im = im.resize((wp, round(hp)), Image.LANCZOS)
        x, y = s.pt((deg, t)); s.im.paste(Image.new('RGB', im.size, col), (round(x - wp / 2), round(y - im.height / 2)), im)

    def bands(s, *l):
        for t0, t1, c in l: s.band(t0, t1, c)

    def wave(s, top, bottom, col): s.poly(curve(top) + curve(bottom)[::-1], col)      # fascia fra due linee morbide

    def yoke(s, pts, col, *edges):                     # spalla fino a una linea; edges: (spessore, colore) dei bordi, dall'interno
        l = curve(pts); o = 0
        for w, c in edges: s.line([(x, t + o + w / 2) for x, t in l], w * 1.15, c); o += w
        s.above(l, col)

    def stars(s, pts, r, col, both=True):
        for x, t in pts:
            P = [(ASP * r * (1 if i % 2 == 0 else .4) * math.sin(i * math.pi / 5), -r * (1 if i % 2 == 0 else .4) * math.cos(i * math.pi / 5)) for i in range(10)]
            for g in ((1, -1) if both and x else (1,)): s.poly([(g * x + a, t + b) for a, b in P], col, False)

    def dots(s, t0, t1, d0, d1, col, size, n=60, fade=None):
        """retino a esagoni; size(deg, t) -> 0..1, raggio del punto"""
        st = 360 / n; dt = st / ASP * .87; j = 0; t = t0
        while t < t1:
            for i in range(-n // 2, n // 2):
                x = (i + (j % 2) * .5) * st
                if d0 <= abs(x) <= d1:
                    k = size(abs(x), t)
                    if k > .08:
                        px, py = s.pt((x, t)); q = k * st / 360 * S * .5; s.d.ellipse([px - q, py - q, px + q, py + q], fill=col)
            t += dt; j += 1

    def camo(s, t0, t1, cols, seed, n=150, clip=None):
        R = random.Random(seed); im = s.im.copy(); d = ImageDraw.Draw(im); d.rectangle([0, ROW(t0) * S, S, ROW(t1) * S], fill=cols[0])
        for k in range(n):
            x, t, c = R.uniform(-180, 180), R.uniform(t0 - .03, t1 + .03), R.choice(cols[1:]); L = [(R.uniform(-12, 12), R.uniform(-.022, .022), R.uniform(5, 11)) for _ in range(5)]
            for o in (-360, 0, 360):
                for a, b, q in L: px, py = s.pt((x + a + o, t + b)); rx = q / 360 * S; d.ellipse([px - rx, py - rx * .62, px + rx, py + rx * .62], fill=c)
        m = Image.new('L', (S, S), 0); ImageDraw.Draw(m).rectangle([0, ROW(t0) * S, S, ROW(t1) * S], fill=255); s.im.paste(im, (0, 0), m)

    def brush(s, pts, col, seed, n=26, w=.02, l=60):   # pennellate a denti lungo una linea: (gradi, t) da dove parte la punta
        R = random.Random(seed); c = curve(pts)
        for g in (1, -1):
            for i in range(n):
                x, t = c[int((i + R.random()) / n * (len(c) - 1))]; q = l * R.uniform(.4, 1); a = w * R.uniform(.5, 1.2); sl = R.uniform(-.0006, .0012)
                s.poly([(g * x, t - a), (g * (x + q * .5), t - a * .6 + sl * q), (g * (x + q), t + sl * q * 2), (g * (x + q * .5), t + a * .7 + sl * q), (g * x, t + a)], col, False)

    def sparks(s, t0, t1, seed, n=26, cols=((255, 150, 60), (255, 206, 130), (214, 92, 30))):
        R = random.Random(seed)
        for _ in range(n):
            x, t, q = R.uniform(-180, 180), R.uniform(t0, t1), R.uniform(.004, .014); s.line([(x, t), (x + q * 300, t - q * 1.2)], R.uniform(.002, .0045), R.choice(cols), False)

    def oval(s, deg, t, rt, rdeg, col, w=None):
        x, y = s.pt((deg, t)); a, b = rdeg / 360 * S, rt * .943 * S
        s.d.ellipse([x - a, y - b, x + a, y + b], fill=None if w else col, outline=col if w else None, width=round((w or 0) * S))

    def shade(s, t0, t1, c0, c1, mask=None):           # sfumatura verticale
        r0, r1 = round(ROW(t0) * S), min(S, round(ROW(t1) * S)); k = np.linspace(0, 1, r1 - r0)[:, None]
        g = Image.fromarray(np.repeat((np.array(c0) * (1 - k) + np.array(c1) * k)[:, None], 1, 1).astype('uint8').reshape(r1 - r0, 1, 3)).resize((S, r1 - r0))
        s.im.paste(g, (0, r0), mask.crop((0, r0, S, r1)) if mask else None)

    def mosaic(s, cols, nx, ny, t0, t1, seed, jit=.42, clip=None, weights=None):
        """triangoli irregolari, continui nel giro; clip: linea (gradi, t) sopra cui restano"""
        R = random.Random(seed); G = [[((i + (j % 2) * .5 + R.uniform(-jit, jit)) / nx, (j + R.uniform(-jit, jit)) / ny) for i in range(nx)] for j in range(-1, ny + 2)]
        im = Image.new('RGB', (S, S), cols[0]); d = ImageDraw.Draw(im)
        P = lambda j, i: ((G[j][i % nx][0] + i // nx) * S, ROW(t0 + G[j][i % nx][1] * (t1 - t0)) * S)
        for j in range(ny + 2):
            for i in range(-1, nx + 1):
                o = (j - 1) % 2                        # riga sfalsata
                a, b, c, e = P(j, i), P(j, i + 1), P(j + 1, i + o), P(j + 1, i + 1 + o)
                T = ((a, b, c), (b, e, c)) if o else ((a, b, e), (a, e, c))
                for t in T:
                    col = R.choices(cols, weights)[0]
                    for k in (-S, 0, S): d.polygon([(x + k, y) for x, y in t], fill=col)
        m = Image.new('L', (S, S), 0); md = ImageDraw.Draw(m)
        if clip:
            for g in (1, -1): md.polygon([s.pt((g * a, b)) for a, b in [(0, -.1)] + clip + [(180, -.1)]], fill=255)
        else: md.rectangle([0, ROW(t0) * S, S, ROW(t1) * S], fill=255)
        s.im.paste(im, (0, 0), m)

    def save(s, path):
        im = s.im.resize((N, N), Image.LANCZOS); d = ImageDraw.Draw(im, 'RGBA')
        for t in (.955, .967): y = ROW(t) * N; d.line([0, y, N, y], fill=(0, 0, 0, 46), width=1)     # doppia cucitura dell'orlo
        im.save(path, quality=93, subsampling=0)


def curve(pts, n=14):
    """linea morbida per i punti dati"""
    P = [pts[0]] + list(pts) + [pts[-1]]; out = []
    for i in range(1, len(P) - 2):
        a, b, c, e = map(np.array, P[i - 1:i + 3])
        for u in np.linspace(0, 1, n, endpoint=False): out.append(tuple(.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - e) * u * u + (3 * b - a - 3 * c + e) * u ** 3)))
    return out + [tuple(pts[-1])]


def flame(x, base, top, w, lean, hook):
    """lingua di fuoco: base larga, fianchi a S e punta piegata"""
    h = base - top; Y = lambda k: base - h * k
    L = curve([(x - w, base + .05), (x - w * 1.05, Y(.18)), (x - w * .55 + lean * .3, Y(.42)), (x - w * .55 + lean * .9, Y(.68)), (x + lean + hook, Y(1))])
    R = curve([(x + lean + hook, Y(1)), (x + w * .28 + lean, Y(.72)), (x + w * .75 + lean * .4, Y(.45)), (x + w * .8, Y(.2)), (x + w, base + .05)])
    return L + R


# ---------------------------------------------------------------- divise. Numero: num (t del centro, altezza t, colore, contorno)
def cittadella_1(r):
    white, navy, red, cream = (226, 223, 222), (27, 28, 66), (178, 20, 32), (232, 203, 165); a = Art(r, white)
    a.band(.603, .648, navy); a.band(.663, .802, red); a.band(.818, 1.1, navy)
    x = [(-1, 1), (-1, .72), (-.78, .72), (-.78, .1), (-1, -.12), (-1, -1), (-.62, -1), (-.62, -.62), (-.22, -.62), (-.22, -1), (.22, -1), (.22, -.62), (.62, -.62), (.62, -1), (1, -1), (1, -.12), (.78, .1), (.78, .72), (1, .72), (1, 1), (.26, 1), (.26, .5), (.14, .36), (-.14, .36), (-.26, .5), (-.26, 1)]
    for c in range(-150, 181, 60): a.poly([(c + p * 12.5, .7325 + q * .043) for p, q in x], cream, False)
    a.oval(0, .165, .078, .078 * ASP, (22, 22, 26)); a.oval(0, .165, .071, .071 * ASP, (178, 20, 32), .0022); a.logo('cittadella', 0, .165, .085)
    return a, dict(t=.50, h=.13, num='#b01420', edge='#e2dfde')


def asiago_1(r):
    black, white, red = (20, 18, 18), (238, 232, 226), (198, 26, 24); a = Art(r, (236, 104, 24))
    a.mosaic([(238, 108, 26), (246, 128, 36), (226, 84, 22), (206, 60, 18), (240, 116, 30)], 7, 6, -.05, .52, 11, .46, weights=[4, 3, 3, 1.6, 3])
    a.poly([(0, -.1), (50, -.1), (44, .2), (0, .2)], black); a.poly([(0, -.1), (27, -.1), (24, .2), (0, .2)], red)
    for i in range(5): t = -.02 + i * .048; a.poly([(0, t), (26, t + .02), (26, t + .034), (0, t + .014)], (228, 92, 30))
    a.band(.505, 1.1, black); a.band(.598, .627, white); a.band(.627, .657, red)
    fire = Image.new('L', (S, S), 0); fd = ImageDraw.Draw(fire); hot = Image.new('L', (S, S), 0); hd = ImageDraw.Draw(hot)
    def tongue(d, *k):
        for g in (1, -1):
            for o in (-360, 0, 360): d.polygon([a.pt((g * x + o, y)) for x, y in flame(*k)], fill=255)
    for k in ((18, .97, .735, 15, 5, -10), (52, .97, .79, 13, -6, 10), (84, .97, .705, 16, 6, -13), (116, .97, .80, 12, -4, 9), (146, .97, .715, 16, 6, -12), (176, .97, .81, 14, 0, 6)): tongue(fd, *k)
    for k in ((22, 1.0, .85, 6.5, 3, -5), (56, 1.0, .885, 6, -3, 5), (88, 1.0, .83, 7, 3, -6), (119, 1.0, .895, 6, -2, 4), (150, 1.0, .84, 7, 3, -5), (177, 1.0, .90, 5, 0, 3)): tongue(hd, *k)
    fd.rectangle([0, ROW(.955) * S, S, S], fill=255)
    a.shade(.68, 1.06, (186, 16, 20), (240, 96, 40), fire); a.shade(.80, 1.04, (238, 70, 40), (250, 226, 206), hot)
    a.logo('asiago', 0, .60, .165)
    return a, dict(t=.355, h=.15, num='#141212', edge='#f0ece6')


def milano_1(r):
    white, navy, red = (225, 223, 222), (26, 33, 72), (178, 22, 34); a = Art(r, white)
    a.above(curve([(0, .088), (30, .097), (52, .115), (62, .062), (80, .028), (120, .008), (180, 0)]), red)
    a.text('HOAX', 0, .045, .042, (236, 234, 232))
    a.poly([(0, .472), (62, .456), (30, .490), (180, .476), (180, .528), (0, .548), (0, .532), (36, .515), (0, .520)], red)
    a.poly([(0, .570), (172, .548), (130, .578), (180, .572), (180, .624), (102, .632), (122, .604), (0, .622)], navy)
    a.band(.915, .945, navy); a.band(.945, 1.1, red)
    a.logo('milano', 0, .205, .135)
    return a, dict(t=.365, h=.125, num='#17171b', edge='#c9c7c6')


def vicenza_1(r):
    black, white, red = (22, 22, 24), (232, 232, 235), (200, 18, 24); a = Art(r, white)
    g = [(228, 228, 232), (206, 207, 214), (184, 186, 195), (164, 166, 177), (240, 240, 243)]
    a.mosaic(g, 5, 8, -.05, .56, 5, .5, weights=[4, 3, 2.4, 1.4, 3]); a.mosaic(g, 5, 4, .75, 1.05, 8, .5, weights=[4, 3, 2.4, 1.4, 3])
    R = random.Random(4)                               # lame chiare che tagliano il mosaico
    for i in range(16):
        x, t, w, l, k = R.uniform(-180, 180), R.uniform(0, .5) if i < 11 else R.uniform(.80, .98), R.uniform(12, 24), R.uniform(.05, .11), R.uniform(-60, 60)
        for o in (-360, 0, 360): a.poly([(x + o, t - l), (x + o + w + k * .5, t), (x + o + k, t + l), (x + o - w * .3 + k * .5, t)], R.choice(((246, 246, 249), (152, 154, 166))), False)
    a.band(.560, .764, white); a.band(.572, .600, black); a.band(.615, .713, red); a.band(.730, .757, black)
    a.logo('vicenza', 0, .19, .15)
    return a, dict(t=.41, h=.15, num='#c81218', edge='#16161a')


def padova_1(r):
    black, white, red, dark = (24, 24, 25), (232, 230, 230), (192, 24, 28), (92, 22, 26); a = Art(r, black)
    a.poly(curve([(60, .10), (92, -.08), (180, -.08)]) + curve([(180, .02), (140, .06), (128, .20), (142, .35)]) + curve([(142, .35), (112, .21), (80, .13), (60, .10)]), red)
    a.line(curve([(142, .35), (128, .20), (140, .06), (180, .02)]), .009, (150, 150, 154))
    y = curve([(0, .222), (34, .216), (50, .175), (56, .10), (68, .045), (98, -.04)])
    a.line([(x, t + .021) for x, t in y], .024, red); a.line(y, .021, white)
    for t0, t1, c in ((.492, .553, red), (.553, .574, white), (.574, .647, dark), (.647, .668, white), (.668, .728, red), (.728, .782, white), (.782, .858, black), (.858, .886, red), (.886, .955, dark), (.955, 1.1, red)): a.band(t0, t1, c)
    a.logo('padova', 0, .10, .15)
    return a, dict(t=.365, h=.15, num='#c0181c', edge='#d8d6d6')


def roma_1(r):
    gold, wine, sky, white = (226, 153, 28), (92, 26, 36), (92, 170, 212), (236, 238, 240); a = Art(r, wine)
    a.above(curve([(0, .345), (45, .348), (75, .34)]) + curve([(100, .318), (96, .25), (88, .135)]) + curve([(88, .135), (120, .085), (180, .065)]), gold)
    for t0, t1 in ((.548, .597), (.624, .673), (.697, .746)): a.band(t0, t1, gold)
    for c in (-120, 0, 120):                           # zanne del mammut
        for g in (1, -1):
            f = lambda pts: [(c + g * x, t) for x, t in pts]
            a.poly(f(curve([(5, .73), (10, .69), (24, .668), (40, .672)]) + curve([(40, .672), (27, .70), (24, .735), (30, .775)]) + curve([(30, .775), (16, .765), (5, .73)])), sky, False)
            a.poly(f(curve([(12, .755), (20, .772), (34, .785), (57, .782)]) + curve([(57, .782), (40, .808), (20, .806), (12, .755)])), white, False)
            a.poly(f(curve([(12, .755), (20, .745), (30, .752), (50, .778)]) + curve([(50, .778), (32, .785), (20, .775), (12, .755)])), (170, 208, 230), False)
    return a, dict(t=.445, h=.155, num='#e2991c', edge='#5c1a24', ring='#e2991c')


def torre_pellice_1(r):
    black, white, yellow = (24, 23, 22), (232, 230, 226), (222, 180, 26); a = Art(r, yellow); mortar = (74, 58, 16)
    a.shade(.70, .88, yellow, (226, 120, 30))
    R = random.Random(2); h = .071; n = 7
    for j in range(-1, 11):
        t = .055 + j * h
        if t > .72: break
        a.band(t - .0022, t + .0022, mortar)
        for i in range(n):
            x = -180 + (i + (j % 2) * .5 + R.uniform(-.06, .06)) * 360 / n; a.line([(x, t), (x, t + h)], .0044, mortar, False)
    a.band(-.1, .062, black); a.band(.010, .030, white)
    w = curve([(0, .845), (40, .862), (75, .885), (120, .878), (180, .862)]); a.poly(w + [(180, 1.1), (0, 1.1)], black); a.line([(x, t + .018) for x, t in w], .008, white)
    a.text('BAUER', 0, .938, .042, white, slant=.25, stretch=1.25)
    a.logo('torre_pellice', 0, .22, .16)
    return a, dict(t=.50, h=.165, num='#181716', edge='#e8e6e2')


def ferrara(r):
    blue, navy, orange, grey, white = (34, 62, 160), (26, 32, 72), (226, 102, 32), (166, 174, 184), (230, 230, 232); a = Art(r, blue); k = 1 / .93
    P = lambda pts, c: a.poly([(x, t * k) for x, t in pts], c)
    P([(58, -.1), (72, .10), (112, .56), (180, .64), (180, -.1)], navy)
    P([(68, .08), (94, .215), (78, .34), (70, .20)], white); P([(94, .205), (111, .30), (117, .57), (101, .43), (92, .30)], orange)
    P([(0, .53), (30, .52), (180, .60), (180, 1.05), (0, 1.05)], grey)
    P([(34, .52), (112, .56), (180, .62), (180, .735), (142, .71), (106, .655)], white); P([(104, .655), (142, .71), (180, .735), (180, .765), (142, .748), (102, .69)], orange)
    P([(34, .52), (107, .652), (99, .87), (90, .665)], blue)
    P([(0, .562), (25, .552), (82, .67), (86, .85), (28, .645), (0, .65)], navy); P([(0, .65), (28, .642), (87, .845), (89, 1.05), (0, 1.05)], orange)
    for i, x in enumerate((124, 146, 168)): P([(x, .80 - i * .006), (x + 9, .80 - i * .006), (x + 2, 1.05), (x - 7, 1.05)], (142, 152, 166))
    a.band(.972, 1.1, navy)
    a.text('BAUER', 0, .49, .042, white, slant=.25, stretch=1.25)
    return a, dict(t=.29, h=.16, num='#223ea0', edge='#ece9e6', ring='#d2552a')


def cus_verona_1(r):
    white, navy, yellow = (226, 226, 230), (28, 32, 84), (232, 208, 24); a = Art(r, white)
    a.poly(curve([(90, .25), (112, .36), (140, .445), (180, .485)]) + [(180, -.1), (80, -.1)], navy)
    y = curve([(0, .292), (40, .283), (74, .258)]) + curve([(74, .258), (97, .21), (90, .12), (84, .055)]) + [(100, -.1)]
    a.mosaic([(232, 208, 24), (240, 220, 60), (244, 230, 120), (216, 188, 14)], 15, 9, -.06, .32, 3, .4, clip=y, weights=[5, 3, 1.6, 2]); a.line(y, .012, navy)
    a.band(.684, .698, navy); a.band(.698, .802, yellow); a.band(.802, 1.1, navy)
    a.oval(0, .41, .098, 39, navy, .006)
    a.logo('cus_verona', 0, .595, .13)
    return a, dict(t=.41, h=.105, num='#1c2054', edge='#e2e2e6')


def monleale_1(r):
    white, navy, orange, black = (228, 228, 228), (32, 38, 104), (232, 82, 24), (24, 22, 24); a = Art(r, white)
    a.above(curve([(0, .256), (30, .252), (52, .225), (59, .205)]) + curve([(59, .205), (61, .15), (62, .09)]) + curve([(62, .09), (82, .05), (125, 0), (180, -.04)]), orange)
    star = lambda x, t, q, c: a.poly([(x + ASP * q * (1 if i % 2 == 0 else .42) * math.sin(i * math.pi / 5), t - q * (1 if i % 2 == 0 else .42) * math.cos(i * math.pi / 5)) for i in range(10)], c, False)
    star(-13, .515, .026, (190, 26, 36)); star(13, .515, .026, navy)
    a.poly([(91, .512), (180, .512), (180, .532), (86, .532)], black); a.poly([(86, .532), (180, .532), (180, .59), (72, .59)], orange)
    a.band(.585, .632, black); a.band(.632, .682, orange); a.band(.682, .710, navy)
    return a, dict(t=.37, h=.165, num='#202668', edge='#e85218')


# le altre divise stanno in sleeve_designs.py
KITS = {f.__name__: f for f in (cittadella_1, asiago_1, milano_1, vicenza_1, padova_1, roma_1, torre_pellice_1, ferrara, cus_verona_1, monleale_1)}


def job(t):
    root, out, k = t; a, num = all_kits()[k](root); a.save(os.path.join(out, k + '_arm.jpg')); return k, num


def all_kits():
    import sleeve_designs; return dict(KITS, **sleeve_designs.KITS)


def main():
    p = argparse.ArgumentParser(); p.add_argument('root'); p.add_argument('--kit', nargs='+'); p.add_argument('--out'); p.add_argument('--js'); o = p.parse_args()
    out = o.out or os.path.join(o.root, 'assets/player3d/kits'); os.makedirs(out, exist_ok=True)
    names = o.kit or sorted(all_kits())
    with ProcessPoolExecutor(3) as x: reg = dict(x.map(job, [(o.root, out, k) for k in names]))
    print('scritte', len(reg))
    if not o.kit:
        with open(o.js or os.path.join(o.root, 'src/game/Sleeves3D.js'), 'w', encoding='utf-8', newline='\n') as f:
            f.write('// GENERATO da tools/generate_sleeve_textures.py: maniche a giro intero (assets/player3d/kits/<divisa>_arm.jpg) e posto del\n// numero: t = altezza sul braccio (0 spalla, 1 polso), h = altezza della cifra, ring = filetto attorno al contorno.\nwindow.HIL_SLEEVES3D = ' + json.dumps(reg, separators=(',', ':')).replace('},', '},\n') + ';\n')


if __name__ == '__main__': main()
