"""Genera le texture del Gymnase André Chausson (Rethel, Ardenne) in assets/textures/rethel/.
Uso (dalla cartella del progetto): python tools/generate_rethel_textures.py .
Richiede numpy e Pillow; usa i font di Windows (C:/Windows/Fonts).
Dalle foto e dal video di una partita: pista azzurra con la riga rossa a dente, cerchi sottili arancio e aree di porta rosse,
balaustre bianche con lo zoccolo blu, pannelli crema nel telaio scuro lato tribuna, cartelloni sul legno. Legni e parete
d'arrampicata: generate_rethel_materials.py.
Nei cartelloni solo club, città e territorio: niente marchi commerciali.
"""
import sys, os, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from texture_common import fft_noise, normal_from_height, to_img, text_layer, paste_fit, banner_finish

ROOT = sys.argv[1]
OUT = os.path.join(os.environ.get('HIL_OUT') or ROOT, 'assets', 'textures', 'rethel')
os.makedirs(OUT, exist_ok=True)
random.seed(2008)
rs = np.random.default_rng(2008)
LOGO = Image.open(os.path.join(ROOT, 'assets', 'logos', 'rethel.png')).convert('RGBA')
LOGO = LOGO.crop(LOGO.getbbox())
RED, BLACK, ORANGE = (200, 16, 46), (17, 17, 20), (232, 112, 40)
WHITE = (246, 246, 242)


def save(img, name, quality=88):
    path = os.path.join(OUT, name)
    if name.endswith('.png'):
        img.save(path, optimize=True)
    else:
        img.convert('RGB').save(path, quality=quality, optimize=True, progressive=True)
    print('  ', name, img.size, os.path.getsize(path) // 1024, 'KB')


def resized_noise(h, w, beta, H, W):
    n = fft_noise(h, w, beta=beta)
    return np.asarray(Image.fromarray((n * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)).astype(np.float32) / 255


# ================================================================== 1. PISTA: piastrelle azzurro chiaro
print('pista')
RW, RL = 36.0, 72.0
W, H = 2048, 4096
S = W / RW
X = (np.arange(W)[None, :] + 0.5) / S - RW / 2
Z = (np.arange(H)[:, None] + 0.5) / S - RL / 2
n1 = resized_noise(512, 256, 2.2, H, W)
n2 = resized_noise(1024, 512, 1.4, H, W)
col = np.zeros((H, W, 3), np.float32) + np.array([92, 172, 222], np.float32)
col += ((n1 - 0.5) * 14)[..., None]
col += ((n2 - 0.5) * 6)[..., None]
# piastrelle da 30 cm: fughe appena più scure e leggere differenze di tono fra una piastrella e l'altra
T = 0.3048
tx, tz = np.floor((X + RW / 2) / T).astype(np.int64), np.floor((Z + RL / 2) / T).astype(np.int64)
col += (rs.uniform(-1, 1, 4096).astype(np.float32)[(tx * 31 + tz * 17) % 4096] * 1.6)[..., None]
fx = np.abs(((X + RW / 2) / T) % 1 - 0.5) > 0.47
fz = np.abs(((Z + RL / 2) / T) % 1 - 0.5) > 0.47
col[np.broadcast_to(fx | fz, col.shape[:2])] *= 0.965
CR = 7.5
cx_, cz_ = RW / 2 - CR, RL / 2 - CR
outside = (np.abs(X) > cx_) & (np.abs(Z) > cz_) & (((np.abs(X) - cx_) ** 2 + (np.abs(Z) - cz_) ** 2) > CR ** 2)
col[outside] *= 0.85

SS = 2
masks = {k: Image.new('L', (W * SS, H * SS), 0) for k in ('red', 'orange', 'crease')}
draws = {k: ImageDraw.Draw(m) for k, m in masks.items()}
P = lambda x, z: ((x + RW / 2) * S * SS, (z + RL / 2) * S * SS)


def rect(k, x0, z0, x1, z1):
    a, b = P(x0, z0), P(x1, z1)
    draws[k].rectangle([min(a[0], b[0]), min(a[1], b[1]), max(a[0], b[0]), max(a[1], b[1])], fill=255)


def ring(k, x, z, r, wdt):
    c = P(x, z); R = r * S * SS
    draws[k].ellipse([c[0] - R, c[1] - R, c[0] + R, c[1] + R], outline=255, width=max(1, int(wdt * S * SS)))


def disc(k, x, z, r):
    c = P(x, z); R = r * S * SS
    draws[k].ellipse([c[0] - R, c[1] - R, c[0] + R, c[1] + R], fill=255)


def pie(k, x, z, r, a0, a1):
    c = P(x, z); R = r * S * SS
    draws[k].pieslice([c[0] - R, c[1] - R, c[0] + R, c[1] + R], a0, a1, fill=255)


# linea centrale rossa col dente a metà, come nel video; cerchi e linee di porta sottili in arancio, aree rosse piene
rect('red', -RW / 2, -0.11, -0.55, 0.11); rect('red', 0.55, -0.11, RW / 2, 0.11)
draws['red'].polygon([P(*q) for q in ((-0.56, -0.11), (0.28, -0.11), (0.05, 0.10), (0.56, -0.02), (0.56, 0.11), (-0.28, 0.11), (-0.05, -0.02), (-0.56, 0.11))], fill=255)
ring('orange', 0, 0, 4.5, 0.075)
for sgn in (-1, 1):
    rect('orange', -RW / 2 + 1.6, sgn * 31 - 0.05, RW / 2 - 1.6, sgn * 31 + 0.05)
    rect('crease', -1.8, sgn * 31, 1.8, sgn * 29.3)
    for x in (-8.5, 8.5):
        ring('orange', x, sgn * 21, 4.5, 0.075)
        rect('red', x - 0.28, sgn * 21 - 0.07, x + 0.28, sgn * 21 + 0.07); rect('red', x - 0.07, sgn * 21 - 0.22, x + 0.07, sgn * 21 + 0.22)
        rect('red', x - 0.16, sgn * 9.5 - 0.1, x + 0.16, sgn * 9.5 + 0.1)
cols = {'orange': ORANGE, 'red': (214, 50, 40), 'crease': (214, 62, 50)}
for k, a in (('crease', 0.85), ('orange', 0.9), ('red', 0.92)):
    m = np.asarray(masks[k].resize((W, H), Image.LANCZOS)).astype(np.float32)[..., None] / 255
    col = col * (1 - m * a) + np.array(cols[k], np.float32) * m * a

img = to_img(col).convert('RGBA')
sc = Image.new('RGBA', img.size, (0, 0, 0, 0))
sd = ImageDraw.Draw(sc)
for _ in range(1400):                                  # segni di ruote
    px, py = random.uniform(0, W), random.uniform(0, H)
    ln = random.uniform(20, 180); a0 = random.uniform(0, 180)
    sd.arc([px - ln, py - ln, px + ln, py + ln], a0, a0 + random.uniform(15, 60), fill=(40, 60, 80, random.randint(6, 14)), width=random.randint(1, 3))
img.alpha_composite(sc.filter(ImageFilter.GaussianBlur(1.0)))
save(img.convert('RGB'), 'rink_color.jpg', quality=90)
save(normal_from_height(n2 * 0.6 + n1 * 0.4, 1.0), 'rink_normal.jpg', quality=85)

# ================================================================== 2. BALAUSTRE: bianche, zoccolo blu
print('balaustre')
BLUE, NAVY, CITY = (28, 62, 140), (24, 30, 58), (20, 60, 130)


def star(d, cx, cy, r, fill):
    d.polygon([(cx + r * (1 if k % 2 == 0 else 0.42) * math.sin(k * math.pi / 5), cy - r * (1 if k % 2 == 0 else 0.42) * math.cos(k * math.pi / 5)) for k in range(10)], fill=fill)


# un cartellone: fondo, righe di testo (testo, carattere, colore, altezza relativa), stemma a sinistra
def sign(img, box, bg, lines, logo=False, edge=None):
    x0, y0, x1, y1 = [int(v) for v in box]; h = y1 - y0; d = ImageDraw.Draw(img)
    d.rectangle([x0, y0, x1, y1], fill=tuple(bg) + (255,), outline=tuple(edge or [int(c * 0.82) for c in bg]) + (255,), width=3)
    if logo:
        paste_fit(img, LOGO, (x0 + 8, y0 + 8, x0 + h - 8, y1 - 8)); x0 += h - 10
    tot = sum(l[3] for l in lines); y = y0 + h * 0.13
    for t, f, c, k in lines:
        hh = h * 0.74 * k / tot
        paste_fit(img, text_layer(t, f, c, spacing=3), (x0 + int(h * 0.14), int(y + hh * 0.07), x1 - int(h * 0.14), int(y + hh * 0.93))); y += hh


INK, GREYT, W_ = (26, 28, 34), (110, 112, 116), (250, 250, 247)
AD = {
    'rethel': ((250, 250, 247), [('VILLE DE RETHEL', 'arialbd.ttf', CITY, 2), ('ARDENNES', 'arial.ttf', (60, 120, 190), 1)], False),
    'grandest': ((0, 102, 178), [('GRAND EST', 'ariblk.ttf', W_, 1)], False),
    'elite': ((36, 38, 44), [('LIGUE ÉLITE', 'impact.ttf', W_, 2), ('ROLLER HOCKEY', 'arialbd.ttf', (240, 90, 100), 1)], False),
    'club': ((17, 17, 20), [('DIABLES', 'ariblk.ttf', W_, 1), ('RETHELOIS', 'ariblk.ttf', RED, 1)], True),
    'pays': ((120, 196, 226), [('PAYS RETHÉLOIS', 'arialbd.ttf', W_, 1)], False),
    'depart': ((250, 250, 247), [('LE DÉPARTEMENT', 'arialbd.ttf', GREYT, 1), ('ARDENNES', 'arialbd.ttf', INK, 2)], False),
    'rouge': ((206, 40, 58), [('ALLEZ', 'ariblk.ttf', W_, 1), ('LES DIABLES', 'ariblk.ttf', W_, 1)], False),
    'ecole': ((246, 214, 60), [('ÉCOLE DE ROLLER', 'ariblk.ttf', INK, 1), ('RETHEL', 'ariblk.ttf', RED, 1)], False),
    'gymnase': ((232, 168, 104), [('GYMNASE', 'arialbd.ttf', INK, 1), ('ANDRÉ CHAUSSON', 'arialbd.ttf', INK, 2)], False),
    'aisne': ((58, 72, 66), [('VALLÉE DE L’AISNE', 'georgiai.ttf', W_, 2), ('ARDENNES', 'arial.ttf', (200, 210, 204), 1)], False),
    'partenaire': ((250, 250, 247), [('PARTENAIRE', 'arial.ttf', GREYT, 1), ('OFFICIEL', 'arialbd.ttf', GREYT, 1)], True),
    'sud': ((244, 236, 222), [('SUD ARDENNES', 'arialbd.ttf', (176, 84, 52), 2), ('TERRE D’ÉLEVAGE', 'arial.ttf', INK, 1)], False),
    'navy': (NAVY, [('RETHEL', 'ariblk.ttf', W_, 2), ('ROLLER HOCKEY', 'arialbd.ttf', (226, 70, 80), 1)], True),
    'bleu': ((246, 248, 250), [('CHAMPAGNE', 'arialbd.ttf', CITY, 1), ('ARDENNE', 'ariblk.ttf', CITY, 2)], False),
    'benev': ((178, 224, 208), [('MERCI À NOS', 'arialbd.ttf', INK, 1), ('BÉNÉVOLES', 'ariblk.ttf', INK, 2)], False),
    'hockey': ((250, 250, 247), [('ROLLER HOCKEY', 'ariblk.ttf', RED, 2), ('RETHEL • ARDENNES', 'arialbd.ttf', INK, 1)], False),
}


def board_strip(w=4096, h=256, panels=(), base=(243, 243, 239), frame=None, stars=(), crests=()):
    n = resized_noise(64, 512, 1.8, h, w)
    arr = np.zeros((h, w, 3), np.float32) + np.array(base, np.float32)
    arr += ((n - 0.5) * (16 if frame else 8))[..., None]
    if frame:                                          # lastra che lascia passare la luce: più chiara al centro di ogni pannello
        u = (np.arange(w)[None, :] / (w / 18.5) % 2) / 2
        arr *= (0.93 + 0.09 * np.sin(np.pi * u))[..., None]
    img = to_img(arr).convert('RGBA')
    d = ImageDraw.Draw(img)
    pxm = w / 18.5
    for a, b, k in panels:
        sign(img, (a * pxm, 20, b * pxm, h - 42), *AD[k])
    for xm in stars:
        star(d, xm * pxm, 112, 104, (52, 52, 58, 255)); star(d, xm * pxm, 113, 38, (224, 224, 222, 255))
    for xm in crests:
        paste_fit(img, LOGO, (int(xm * pxm) - 92, 24, int(xm * pxm) + 92, h - 46))
    for xm in np.arange(0, 18.6, 2.0):
        x = int(xm * pxm); k = 6 if frame else 2
        d.rectangle([x - k, 0, x + k, h], fill=(frame or (150, 150, 148)) + (255,))
    d.rectangle([0, h - 30, w, h], fill=BLUE + (255,))
    d.rectangle([0, 0, w, 5], fill=(frame or (226, 226, 220)) + (255,))
    sc = Image.new('RGBA', img.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(sc)
    for _ in range(260):                               # segni dei dischi
        x, y = random.uniform(0, w), random.uniform(h * 0.4, h - 34)
        r = random.uniform(3, 9)
        sd.ellipse([x - r, y - r * 0.6, x + r, y + r * 0.6], fill=(40, 40, 44, random.randint(20, 60)))
    img.alpha_composite(sc.filter(ImageFilter.GaussianBlur(0.8)))
    return img


# lato panchine, tutto cartelloni (le porte, a 4,2-5,8 m in A e 6,2-7,8 m in B, restano bianche)
save(board_strip(panels=[(0.3, 3.6, 'partenaire'), (6.1, 9.1, 'elite'), (9.45, 12.0, 'pays'), (12.25, 15.0, 'ecole'), (15.3, 18.2, 'rethel')]), 'boards_a.jpg')
save(board_strip(panels=[(0.3, 3.6, 'sud'), (3.9, 6.1, 'gymnase'), (8.0, 9.1, 'hockey'), (9.45, 12.0, 'aisne'), (12.25, 15.0, 'bleu'), (15.3, 18.2, 'hockey')]), 'boards_b.jpg')
save(board_strip(panels=[(6.4, 9.3, 'rouge'), (9.9, 12.8, 'grandest')]), 'boards_center.jpg')
save(board_strip(stars=(17.3,), crests=(4.9,)), 'boards_end.jpg')
save(board_strip(1024, 256), 'boards_corner.jpg')
save(board_strip(base=(246, 240, 220), frame=(44, 47, 52)), 'boards_tribuna.jpg')

# ================================================================== 3. CARTELLONI SUL LEGNO: 4 x 4 caselle, nell'ordine di AD (src/arenas/rethel.js)
print('cartelloni')
at = Image.new('RGBA', (2048, 1024), (250, 250, 247, 255))
for i, k in enumerate(AD):
    x, y = i % 4 * 512, i // 4 * 256
    at.paste(tuple(AD[k][0]) + (255,), (x, y, x + 512, y + 256)); sign(at, (x + 4, y + 4, x + 507, y + 251), *AD[k])
save(at, 'cartelloni.jpg')
# grande telo del dipartimento, nella campata centrale
t = Image.new('RGBA', (1536, 480), (238, 240, 240, 255)); d = ImageDraw.Draw(t)
for x in (210, 1326):                                  # profilo di colline
    d.line([(x - 120, 130), (x - 50, 70), (x + 10, 112), (x + 70, 52), (x + 130, 130)], fill=(96, 104, 112, 255), width=9, joint='curve')
    paste_fit(t, text_layer('ARDENNES', 'arial.ttf', (60, 66, 74), spacing=4), (x - 170, 150, x + 170, 210))
paste_fit(t, text_layer('LE DÉPARTEMENT', 'arial.ttf', (104, 110, 116), spacing=6), (380, 250, 1156, 318))
paste_fit(t, text_layer('PAYS DE RETHEL, TERRE DE ROLLER', 'arial.ttf', (104, 110, 116), spacing=4), (300, 346, 1236, 404))
save(banner_finish(t), 'telo_ardennes.jpg', quality=88)
print('fatto')
