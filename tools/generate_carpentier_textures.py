"""Genera le texture della Halle Georges Carpentier (Parigi, 13e), casa della nazionale francese,
in assets/textures/carpentier/.
Uso (dalla cartella del progetto): python tools/generate_carpentier_textures.py .
Richiede numpy e Pillow; usa i font di Windows (C:/Windows/Fonts).
Riferimento: le foto del palazzetto (copertura piana con le grandi travi reticolari nere e l'intradosso grigio a
greche coi lucernari, file di fari, condotte d'aria argentate coi diffusori quadrati, la parete lunga in pannelli
traslucidi bianchi con le sagome nere degli atleti, tribune telescopiche rosse e blu, la grande americana sospesa
con gli striscioni, le bandiere). Pista: le stesse piastrelle azzurre di Cittadella. Fuori dalla vetrata, tre grattacieli.
Pubblicità e striscioni generici, senza marchi reali.
"""
import sys, os, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from texture_common import fft_noise, normal_from_height, to_img, text_layer, paste_fit, banner_finish

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
OUT = os.path.join(ROOT, 'assets', 'textures', 'carpentier')
os.makedirs(OUT, exist_ok=True)
random.seed(1960)
WHITE, BLACK = (255, 255, 255), (18, 18, 20)
FBLUE, FRED, NAVY, MAGENTA, PURPLE = (0, 85, 164), (239, 65, 53), (20, 32, 80), (196, 30, 120), (92, 40, 150)


def save(img, name, quality=88):
    path = os.path.join(OUT, name)
    img.convert('RGB').save(path, quality=quality, optimize=True, progressive=True)
    print('  ', name, img.size, os.path.getsize(path) // 1024, 'KB')


def resized_noise(h, w, beta, H, W):
    n = fft_noise(h, w, beta=beta)
    return np.asarray(Image.fromarray((n * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)).astype(np.float32) / 255


# ================================================================== 1. PISTA: le stesse piastrelle azzurre di Cittadella
print('pista')
RW, RL = 36.0, 72.0
CIT = os.path.join(ROOT, 'assets', 'textures', 'cittadella')
img = Image.open(os.path.join(CIT, 'rink_color.jpg')).convert('RGB')
W, H = img.size
S = W / RW
arr = np.asarray(img).copy()
cx, cz = W // 2, H // 2
R = int(4.35 * S)                                          # dentro il cerchio centrale (r 4.5 m): via lo stemma del club
yy, xx = np.mgrid[-R:R, -R:R]
inside = (xx ** 2 + yy ** 2) < R ** 2
patch = arr[cz - R + int(9 * S): cz + R + int(9 * S), cx - R: cx + R].copy()   # pavimento pulito 9 m più in là
win = arr[cz - R: cz + R, cx - R: cx + R]
win[inside] = patch[inside]
band = arr[cz - 12:cz + 12, int(2 * S): int(2 * S) + 2 * R].copy()   # linea rossa centrale presa dove non c'è niente sopra
arr[cz - 12:cz + 12, cx - R: cx + R] = band
img = Image.fromarray(arr).convert('RGBA')


def floor_layer(layer, x, z, alpha=1.0):
    layer = layer.rotate(-90, expand=True)                 # leggibile da -x
    if alpha < 1:
        layer.putalpha(layer.getchannel('A').point(lambda v: int(v * alpha)))
    img.alpha_composite(layer, (int((x + RW / 2) * S - layer.width / 2), int((z + RL / 2) * S - layer.height / 2)))


# cerchio centrale: tricolore stilizzato e scritta (generico, al posto dello stemma del club)
em = Image.new('RGBA', (int(7.6 * S), int(7.6 * S)), (0, 0, 0, 0))
ed = ImageDraw.Draw(em)
c = em.width / 2
r = 3.6 * S
ed.ellipse([c - r, c - r, c + r, c + r], fill=(255, 255, 255, 110))
ed.pieslice([c - r, c - r, c + r, c + r], 90, 270, fill=FBLUE + (120,))
ed.pieslice([c - r, c - r, c + r, c + r], 270, 450, fill=FRED + (120,))
ed.rectangle([c - r * 0.33, c - r, c + r * 0.33, c + r], fill=(255, 255, 255, 0))
ed.ellipse([c - r * 0.62, c - r * 0.62, c + r * 0.62, c + r * 0.62], fill=(240, 244, 250, 170))
paste_fit(em, text_layer('FRANCE', 'ariblk.ttf', NAVY + (220,), spacing=4), (int(c - r * 0.55), int(c - r * 0.22), int(c + r * 0.55), int(c + r * 0.22)))
floor_layer(em, 0, 0)
L = Image.new('RGBA', (int(14 * S), int(2.0 * S)), (0, 0, 0, 0))
paste_fit(L, text_layer('PARIS 13e', 'ariblk.ttf', NAVY + (255,), spacing=8), (0, 0, L.width, L.height))
for sgn in (-1, 1):
    floor_layer(L, 0, sgn * 15.5, 0.22)
save(img.convert('RGB'), 'rink_color.jpg', quality=90)
import shutil
shutil.copyfile(os.path.join(CIT, 'rink_normal.jpg'), os.path.join(OUT, 'rink_normal.jpg'))
print('   rink_normal.jpg (copiata da cittadella)')

# ================================================================== 2. BALAUSTRE bianche con le fasce pubblicitarie viola-magenta
print('balaustre')


def gradient_panel(w, h, c0, c1):
    t = np.linspace(0, 1, w)[None, :, None]
    a = np.array(c0, np.float32)[None, None, :] * (1 - t) + np.array(c1, np.float32)[None, None, :] * t
    return Image.fromarray(np.broadcast_to(a, (h, w, 3)).astype(np.uint8)).convert('RGBA')


def board_strip(w=4096, h=256, texts=()):
    n = resized_noise(64, 512, 1.8, h, w)
    arr = np.zeros((h, w, 3), np.float32) + np.array([242, 242, 244], np.float32)
    arr += ((n - 0.5) * 5)[..., None]
    img = to_img(arr).convert('RGBA')
    d = ImageDraw.Draw(img)
    pxm = w / 18.5
    d.rectangle([0, h - 22, w, h], fill=(246, 200, 30, 255))      # filetto giallo in basso
    x = 0.0
    for i, (t, c0, c1) in enumerate(texts):
        wm = 18.5 / len(texts)
        X0, X1 = int(x * pxm) + 6, int((x + wm) * pxm) - 6
        img.alpha_composite(gradient_panel(X1 - X0, h - 70, c0, c1), (X0, 24))
        paste_fit(img, text_layer(t, 'ariblk.ttf', WHITE, spacing=5), (X0 + 30, 40, X1 - 30, h - 62))
        x += wm
    for xm in np.arange(0, 18.5, 2.44):
        d.rectangle([int(xm * pxm) - 2, 0, int(xm * pxm) + 2, h], fill=(214, 214, 218, 255))
    sc = Image.new('RGBA', img.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(sc)
    for _ in range(200):
        x0, y0 = random.uniform(0, w), random.uniform(h * 0.5, h - 22)
        r = random.uniform(3, 8)
        sd.ellipse([x0 - r, y0 - r * 0.6, x0 + r, y0 + r * 0.6], fill=(30, 30, 40, random.randint(12, 34)))
    img.alpha_composite(sc.filter(ImageFilter.GaussianBlur(0.8)))
    return img


MG = [(MAGENTA, PURPLE), (PURPLE, MAGENTA), ((220, 40, 90), (110, 40, 160)), ((40, 60, 170), MAGENTA)]
save(board_strip(texts=[('ROLLER FRANCE', *MG[0]), ('PARIS 13e', *MG[1]), ('ÉQUIPE DE FRANCE', *MG[2])]), 'boards_a.jpg')
save(board_strip(texts=[('SEINE SPORTS', *MG[3]), ('ALLEZ LES BLEUS', *MG[0]), ('MÉTRO LIGNE 7', *MG[1])]), 'boards_b.jpg')
save(board_strip(texts=[('ROLLER HOCKEY', *MG[1]), ('HALLE CARPENTIER', *MG[2]), ('PARIS 13e', *MG[0]), ('BLEUS 2026', *MG[3])]), 'boards_center.jpg')
save(board_strip(1024, 256), 'boards_corner.jpg')

# ================================================================== 3. VETRATA con le sagome degli atleti; grattacieli e cielo fuori
print('vetrata')


def silhouette(d, cx, by, s, kind):
    """Sagome stilizzate (testa + arti spessi) alte s pixel con i piedi a by."""
    k = s / 100.0
    lw = int(9 * k)
    P = lambda x, y: (cx + x * k, by - y * k)
    figs = {
        'run':   [((0, 62), (8, 35)), ((8, 35), (-10, 18)), ((-10, 18), (-22, 4)), ((8, 35), (22, 16)), ((22, 16), (14, 0)), ((2, 58), (-16, 44)), ((2, 58), (20, 48))],
        'kick':  [((0, 62), (0, 34)), ((0, 34), (-6, 0)), ((0, 34), (30, 44)), ((0, 58), (-20, 70)), ((0, 58), (18, 66))],
        'fence': [((0, 62), (0, 36)), ((0, 36), (-20, 0)), ((0, 36), (18, 0)), ((0, 56), (34, 58)), ((34, 58), (62, 60)), ((0, 56), (-16, 70))],
        'jump':  [((0, 70), (0, 44)), ((0, 44), (-14, 22)), ((-14, 22), (-4, 6)), ((0, 44), (16, 28)), ((16, 28), (26, 12)), ((0, 66), (-12, 92)), ((0, 66), (12, 92))],
        'dive':  [((-30, 30), (10, 40)), ((10, 40), (40, 30)), ((-30, 30), (-52, 26)), ((10, 40), (24, 56)), ((-30, 30), (-40, 14))],
        'skate': [((0, 60), (10, 36)), ((10, 36), (-14, 22)), ((-14, 22), (-30, 4)), ((10, 36), (26, 6)), ((4, 56), (34, 40)), ((34, 40), (52, 6))],
    }
    head = {'run': (2, 74), 'kick': (0, 74), 'fence': (0, 74), 'jump': (0, 82), 'dive': (-44, 40), 'skate': (-2, 72)}[kind]
    for a, b in figs[kind]:
        d.line([P(*a), P(*b)], fill=(16, 16, 20, 255), width=lw)
        for q in (a, b):
            x, y = P(*q); d.ellipse([x - lw / 2, y - lw / 2, x + lw / 2, y + lw / 2], fill=(16, 16, 20, 255))
    x, y = P(*head)
    rr = 9 * k
    d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=(16, 16, 20, 255))


def glass_wall(w=4096, h=512):
    """Tile RGBA di 48 x 6 m: vetrata con i montanti grigi ogni 2,4 m e il traverso a metà, vetro trasparente
    (alpha basso, fuori si vedono i grattacieli) e le sagome nere degli atleti adesive, come nelle foto."""
    arr = np.zeros((h, w, 4), np.float32)
    arr[..., :3] = np.array([200, 214, 226], np.float32)
    yy = np.linspace(0, 1, h)[:, None]
    arr[..., 3] = 46 + yy * 30 + (fft_noise(h, w, beta=1.6) - 0.5) * 16    # riflessi leggeri
    img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGBA')
    d = ImageDraw.Draw(img)
    pxm = w / 48.0
    for xm in np.arange(0, 48.01, 2.4):
        d.rectangle([int(xm * pxm) - 6, 0, int(xm * pxm) + 6, h], fill=(120, 124, 132, 255))
    for yf in (0.0, 0.48, 1.0):
        d.rectangle([0, int(h * yf) - 5, w, int(h * yf) + 5], fill=(130, 134, 142, 255))
    kinds = ['run', 'kick', 'fence', 'jump', 'dive', 'skate']
    rnd = random.Random(7)
    for xm in np.arange(2.0, 47, 4.6):
        silhouette(d, (xm + rnd.uniform(-0.6, 0.6)) * pxm, h * rnd.uniform(0.62, 0.78), h * rnd.uniform(0.2, 0.26), rnd.choice(kinds))
    return img


gw = glass_wall()
gw.save(os.path.join(OUT, 'glass_wall.png'), optimize=True)
print('   glass_wall.png', gw.size)


def tower_facade(night=False, w=512, h=2048, seed=0):
    """Facciata di grattacielo residenziale anni '70 (come le torri del 13e): fasce chiare dei solai, finestre
    a nastro scure. Versione notte: finestre accese a caso."""
    rnd = random.Random(seed)
    floors, cols = 36, 14
    fh, cw = h / floors, w / cols
    base = (34, 38, 46) if night else (214, 212, 204)
    img = Image.new('RGB', (w, h), base)
    d = ImageDraw.Draw(img)
    for f in range(floors):
        y0 = f * fh
        for c in range(cols):
            x0 = c * cw
            if night:
                lit = rnd.random() < 0.38
                col = rnd.choice([(255, 214, 140), (250, 236, 200), (200, 220, 255)]) if lit else (22, 26, 34)
            else:
                v = rnd.randint(70, 105)
                col = (v - 8, v, v + 14)
            d.rectangle([x0 + cw * 0.12, y0 + fh * 0.22, x0 + cw * 0.88, y0 + fh * 0.86], fill=col)
    return img.filter(ImageFilter.GaussianBlur(0.6))


save(tower_facade(False, seed=1), 'tower_day.jpg', quality=84)
save(tower_facade(True, seed=1), 'tower_night.jpg', quality=84)


def sky_backdrop(night=False, w=2048, h=512):
    """Cielo di Parigi con la città bassa lontana (silhouette di palazzi di 6-8 piani)."""
    yy = np.linspace(0, 1, h)[:, None, None]
    top, bot = (np.array([18, 24, 48]), np.array([60, 56, 72])) if night else (np.array([150, 186, 226]), np.array([214, 226, 238]))
    arr = np.broadcast_to(top * (1 - yy) + bot * yy, (h, w, 3)).astype(np.float32).copy()
    img = to_img(arr)
    d = ImageDraw.Draw(img)
    rnd = random.Random(3)
    x = 0
    while x < w:
        bw = rnd.randint(30, 110); bh = rnd.randint(int(h * 0.12), int(h * 0.3))
        v = rnd.randint(30, 50) if night else rnd.randint(150, 180)
        d.rectangle([x, h - bh, x + bw, h], fill=(v, v, v + 8))
        if night:
            for _ in range(bw * bh // 400):
                px, py = rnd.randint(x + 2, x + bw - 4), rnd.randint(h - bh + 4, h - 4)
                d.rectangle([px, py, px + 2, py + 2], fill=(240, 200, 130))
        x += bw
    return img


save(sky_backdrop(False), 'sky_day.jpg', quality=84)
save(sky_backdrop(True), 'sky_night.jpg', quality=84)

# ================================================================== 4. INTRADOSSO, PARETI SCURE, CEMENTO
print('tetto e pareti')
x2 = np.arange(512)[None, :]
roof = np.zeros((512, 512, 3), np.float32) + np.array([150, 152, 154], np.float32)
roof += (np.where((x2 % 64) < 20, -26, 0) + np.where((x2 % 64) == 20, 20, 0))[..., None]   # greche lungo z
roof += ((fft_noise(512, 512, beta=2.0) - 0.5) * 14)[..., None]
save(to_img(roof), 'roof_under.jpg')
dark = np.zeros((512, 512, 3), np.float32) + np.array([44, 46, 52], np.float32)
dark += (np.where((x2 % 128) < 3, 16, 0))[..., None]
dark += ((fft_noise(512, 512, beta=2.2) - 0.5) * 10)[..., None]
save(to_img(dark), 'dark_wall.jpg')
conc = np.zeros((512, 512, 3), np.float32) + np.array([120, 122, 128], np.float32)
conc += ((fft_noise(512, 512, beta=2.0) - 0.5) * 18)[..., None]
save(to_img(conc), 'floor_grey.jpg')

# ================================================================== 5. STRISCIONI DELL'AMERICANA, CARTELLI, BANDIERE
print('striscioni')


def truss_banner(main, sub, w=2048, h=360, bg=(26, 28, 34)):
    b = Image.new('RGBA', (w, h), bg + (255,))
    bd = ImageDraw.Draw(b)
    bd.rectangle([0, h - 26, w * 0.34, h - 14], fill=FBLUE + (255,)); bd.rectangle([w * 0.34, h - 26, w * 0.66, h - 14], fill=WHITE + (255,))
    bd.rectangle([w * 0.66, h - 26, w, h - 14], fill=FRED + (255,))
    for cx in (170, w - 170):
        bd.ellipse([cx - 120, h / 2 - 135, cx + 120, h / 2 + 105], outline=(220, 220, 226, 255), width=10)
        paste_fit(b, text_layer('HGC', 'ariblk.ttf', (220, 220, 226)), (cx - 80, int(h / 2 - 70), cx + 80, int(h / 2 + 40)))
    paste_fit(b, text_layer(main, 'ariblk.ttf', (236, 236, 240), spacing=10), (340, 50, w - 340, 250))
    paste_fit(b, text_layer(sub, 'arialbd.ttf', (170, 172, 180), spacing=8), (500, 260, w - 500, 310))
    return banner_finish(b)


save(truss_banner('ALLEZ LES BLEUS', 'ÉQUIPE DE FRANCE DE ROLLER HOCKEY'), 'banner_bleus.jpg', quality=86)
save(truss_banner('HALLE GEORGES CARPENTIER', 'PARIS 13e • DEPUIS 1960'), 'banner_halle.jpg', quality=86)
save(truss_banner('PARIS ROLLER', 'TOUT CONTINUE ICI'), 'banner_paris.jpg', quality=86)
b = Image.new('RGBA', (512, 160), (20, 120, 60, 255))
paste_fit(b, text_layer('SORTIE DE SECOURS', 'arialbd.ttf', WHITE, spacing=2), (20, 30, 492, 130))
save(b, 'sign_exit.jpg', quality=86)
b = Image.new('RGBA', (1024, 256), (28, 30, 36, 255))
paste_fit(b, text_layer('ENTRÉE EN JEUX', 'ariblk.ttf', WHITE, spacing=6), (60, 40, 964, 216))
save(b, 'sign_entry.jpg', quality=86)
# fila di bandiere (atlante 12 x 1): dalle bandiere dei loghi delle nazionali
import generate_national_logos as NL
codes = ['FR', 'IT', 'DE', 'ES', 'CH', 'SE', 'US', 'CA', 'CZ', 'SK', 'BE', 'NL']
fw, fh = 300, 200
atlas = Image.new('RGB', (fw * len(codes), fh), WHITE)
for i, code in enumerate(codes):
    fn = NL.FLAGS[code]
    if getattr(fn, 'square', False):
        fl = Image.new('RGB', (fw * 4, fh * 4), WHITE); fn(ImageDraw.Draw(fl), fw * 4, fh * 4)
    else:
        fl = Image.new('RGB', (NL.FW, NL.FH), WHITE); fn(ImageDraw.Draw(fl))
    atlas.paste(fl.resize((fw - 8, fh), Image.LANCZOS), (i * fw + 4, 0))
save(atlas, 'flags_atlas.jpg', quality=88)
print('fatto')
