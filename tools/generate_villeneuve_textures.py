"""Genera le texture del Gymnase Fernand Schwartz (Villeneuve-la-Garenne) in assets/textures/villeneuve/.
Uso (dalla cartella del progetto): python tools/generate_villeneuve_textures.py .
Richiede numpy e Pillow; usa i font di Windows (C:/Windows/Fonts).
Dalle foto: pista azzurra con le linee di tutti gli sport, balaustre bianche con lo zoccolo giallo, fascia
pubblicitaria, teli, bandiere e la vista dai finestroni. Legno, isolante e pareti: generate_villeneuve_materials.py.
"""
import sys, os, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from texture_common import fft_noise, normal_from_height, to_img, text_layer, paste_fit, banner_finish

ROOT = sys.argv[1]
OUT = os.path.join(os.environ.get('HIL_OUT') or ROOT, 'assets', 'textures', 'villeneuve')
os.makedirs(OUT, exist_ok=True)
random.seed(1984)
rs = np.random.default_rng(1984)
LOGO = Image.open(os.path.join(ROOT, 'assets', 'logos', 'villeneuve.png')).convert('RGBA')
LOGO = LOGO.crop(LOGO.getbbox())
NAVY, SKY, YELLOW = (24, 42, 80), (56, 182, 232), (236, 190, 30)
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


# ================================================================== 1. PISTA: pavimento sportivo azzurro
print('pista')
RW, RL = 36.0, 72.0
W, H = 2048, 4096
S = W / RW
X = (np.arange(W)[None, :] + 0.5) / S - RW / 2
Z = (np.arange(H)[:, None] + 0.5) / S - RL / 2
n1 = resized_noise(512, 256, 2.2, H, W)
n2 = resized_noise(1024, 512, 1.4, H, W)
col = np.zeros((H, W, 3), np.float32) + np.array([98, 166, 204], np.float32)
col += ((n1 - 0.5) * 16)[..., None]
col += ((n2 - 0.5) * 8)[..., None]
# teli di resina posati in strisce da 1,5 m lungo la pista: leggere differenze di tono
strip = np.floor((X + RW / 2) / 1.5).astype(np.int64)
col += (rs.uniform(-1, 1, 64).astype(np.float32)[strip % 64] * 3)[..., None]
CR = 7.5
cx_, cz_ = RW / 2 - CR, RL / 2 - CR
outside = (np.abs(X) > cx_) & (np.abs(Z) > cz_) & (((np.abs(X) - cx_) ** 2 + (np.abs(Z) - cz_) ** 2) > CR ** 2)
col[outside] *= 0.85

SS = 2
masks = {k: Image.new('L', (W * SS, H * SS), 0) for k in ('red', 'white', 'navy', 'green')}
draws = {k: ImageDraw.Draw(m) for k, m in masks.items()}
P = lambda x, z: ((x + RW / 2) * S * SS, (z + RL / 2) * S * SS)


def rect(k, x0, z0, x1, z1):
    a, b = P(x0, z0), P(x1, z1)
    draws[k].rectangle([min(a[0], b[0]), min(a[1], b[1]), max(a[0], b[0]), max(a[1], b[1])], fill=255)


def ring(k, x, z, r, wdt):
    c = P(x, z); R = r * S * SS
    draws[k].ellipse([c[0] - R, c[1] - R, c[0] + R, c[1] + R], outline=255, width=max(1, int(wdt * S * SS)))


def arc(k, x, z, r, a0, a1, wdt):
    c = P(x, z); R = r * S * SS
    draws[k].arc([c[0] - R, c[1] - R, c[0] + R, c[1] + R], a0, a1, fill=255, width=max(1, int(wdt * S * SS)))


def outline(k, x0, z0, x1, z1, t):
    rect(k, x0, z0, x1, z0 + t); rect(k, x0, z1 - t, x1, z1)
    rect(k, x0, z0, x0 + t, z1); rect(k, x1 - t, z0, x1, z1)


# hockey (rosso): linea centrale, cerchio, linee di porta, aree, ingaggi
rect('red', -RW / 2, -0.11, RW / 2, 0.11)
ring('red', 0, 0, 4.5, 0.06)
for sgn in (-1, 1):
    rect('red', -1.8, sgn * 31, 1.8, sgn * 29.5)                      # area di porta piena
    rect('red', -RW / 2 + 1.6, sgn * 31 - 0.04, RW / 2 - 1.6, sgn * 31 + 0.04)
    for x in (-8.5, 8.5):
        ring('red', x, sgn * 21, 4.5, 0.05)
        rect('red', x - 0.15, sgn * 21 - 0.15, x + 0.15, sgn * 21 + 0.15)
        rect('red', x - 0.12, sgn * 9.5 - 0.12, x + 0.12, sgn * 9.5 + 0.12)
# pallamano (bianco): campo 20 x 40, aree a 6 m e tratteggio a 9 m
outline('white', -10, -20, 10, 20, 0.05)
rect('white', -10, -0.025, 10, 0.025)
for sgn in (-1, 1):
    zg = sgn * 20
    arc('white', 0, zg, 6.0, 180 if sgn > 0 else 0, 360 if sgn > 0 else 180, 0.05)
    for a in range(0, 180, 12):
        a0 = (180 if sgn > 0 else 0) + a
        arc('white', 0, zg, 9.0, a0, a0 + 6, 0.05)
# basket (blu scuro): campo 15 x 28 trasversale, come nella foto
outline('navy', -14, -7.5, 14, 7.5, 0.05)
for sgn in (-1, 1):
    xb = sgn * 14
    outline('navy', min(xb, xb - sgn * 5.8), -2.45, max(xb, xb - sgn * 5.8), 2.45, 0.05)
    arc('navy', xb - sgn * 1.6, 0, 6.75, 90 if sgn > 0 else 270, 270 if sgn > 0 else 450, 0.05)
# badminton / pallavolo (verde)
for z0 in (-27, 17):
    outline('green', -3.05, z0, 3.05, z0 + 10, 0.04)
    rect('green', -3.05, z0 + 5 - 0.02, 3.05, z0 + 5 + 0.02)
outline('green', -9, -4.5, 9, 4.5, 0.04)
cols = {'red': (206, 52, 46), 'white': WHITE, 'navy': (30, 46, 96), 'green': (40, 140, 90)}
for k in ('green', 'navy', 'white', 'red'):
    m = np.asarray(masks[k].resize((W, H), Image.LANCZOS)).astype(np.float32)[..., None] / 255
    col = col * (1 - m * 0.9) + np.array(cols[k], np.float32) * m * 0.9

img = to_img(col).convert('RGBA')
sc = Image.new('RGBA', img.size, (0, 0, 0, 0))
sd = ImageDraw.Draw(sc)
for _ in range(1600):                                  # segni di ruote sulla resina
    px, py = random.uniform(0, W), random.uniform(0, H)
    ln = random.uniform(20, 180); a0 = random.uniform(0, 180)
    sd.arc([px - ln, py - ln, px + ln, py + ln], a0, a0 + random.uniform(15, 60), fill=(40, 50, 70, random.randint(6, 16)), width=random.randint(1, 3))
img.alpha_composite(sc.filter(ImageFilter.GaussianBlur(1.0)))
save(img.convert('RGB'), 'rink_color.jpg', quality=90)
save(normal_from_height(n2 * 0.6 + n1 * 0.4, 1.2), 'rink_normal.jpg', quality=85)

# ================================================================== 2. BALAUSTRE: bianche con zoccolo giallo e pannelli
print('balaustre')


def board_strip(w=4096, h=256, panels=()):
    n = resized_noise(64, 512, 1.8, h, w)
    arr = np.zeros((h, w, 3), np.float32) + np.array([242, 242, 238], np.float32)
    arr += ((n - 0.5) * 8)[..., None]
    img = to_img(arr).convert('RGBA')
    d = ImageDraw.Draw(img)
    pxm = w / 18.5
    for xm in np.arange(0, 18.5, 2.0):
        x = int(xm * pxm)
        d.line([(x, 0), (x, h)], fill=(212, 212, 206, 255), width=3)
    d.rectangle([0, h - 34, w, h], fill=YELLOW + (255,))
    d.rectangle([0, h - 36, w, h - 34], fill=(170, 130, 10, 255))
    d.rectangle([0, 0, w, 5], fill=(226, 226, 220, 255))
    for xm, wm, fn in panels:
        fn(img, int(xm * pxm), 16, int((xm + wm) * pxm), h - 46)
    sc = Image.new('RGBA', img.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(sc)
    for _ in range(260):                               # segni dei dischi
        x, y = random.uniform(0, w), random.uniform(h * 0.4, h - 38)
        r = random.uniform(3, 9)
        sd.ellipse([x - r, y - r * 0.6, x + r, y + r * 0.6], fill=(40, 40, 44, random.randint(20, 60)))
    img.alpha_composite(sc.filter(ImageFilter.GaussianBlur(0.8)))
    return img


def jester_panel(img, x0, y0, x1, y1):
    h = y1 - y0
    paste_fit(img, LOGO, (x0 + (x1 - x0 - h) // 2, y0 + 4, x0 + (x1 - x0 + h) // 2, y1 - 4))


def fdb_panel(img, x0, y0, x1, y1):
    d = ImageDraw.Draw(img)
    d.rectangle([x0, y0, x1, y1], fill=NAVY + (255,))
    d.rectangle([x0, y1 - 10, x1, y1], fill=SKY + (255,))
    h = y1 - y0
    paste_fit(img, LOGO, (x0 + 10, y0 + 4, x0 + 10 + h, y1 - 12))
    paste_fit(img, text_layer('LES FOUS DU BITUME', 'ariblk.ttf', (255, 255, 255)), (x0 + h + 26, y0 + 20, x1 - 20, y0 + h // 2 + 6), 'left')
    paste_fit(img, text_layer('ROLLER HOCKEY VILLENEUVE-LA-GARENNE', 'arialbd.ttf', SKY, spacing=4), (x0 + h + 26, y0 + h // 2 + 16, x1 - 20, y1 - 22), 'left')


def mission_panel(img, x0, y0, x1, y1):
    paste_fit(img, text_layer('TEAM MISSION', 'impact.ttf', (20, 20, 24), spacing=6), (x0 + 30, y0 + 24, x1 - 30, y1 - 24))


def city_panel(img, x0, y0, x1, y1):
    d = ImageDraw.Draw(img)
    d.rectangle([x0, y0, x1, y1], fill=(255, 255, 255, 255), outline=NAVY + (255,), width=6)
    paste_fit(img, text_layer('VILLENEUVE-LA-GARENNE', 'arialbd.ttf', NAVY, spacing=4), (x0 + 30, y0 + 20, x1 - 30, y0 + (y1 - y0) * 2 // 3))
    paste_fit(img, text_layer('HAUTS-DE-SEINE', 'arial.ttf', (60, 120, 190), spacing=8), (x0 + 80, y0 + (y1 - y0) * 2 // 3, x1 - 80, y1 - 14))


save(board_strip(panels=[(1.5, 1.4, jester_panel), (8.0, 1.4, jester_panel), (14.5, 3.4, mission_panel)]), 'boards_a.jpg')
save(board_strip(panels=[(2.3, 1.4, jester_panel), (8.6, 1.4, jester_panel), (12.5, 4.2, city_panel)]), 'boards_b.jpg')
save(board_strip(panels=[(1.0, 1.4, jester_panel), (7.4, 4.4, fdb_panel), (13.6, 4.4, city_panel)]), 'boards_center.jpg')
save(board_strip(1024, 256, panels=[(7.0, 4.0, jester_panel)]), 'boards_corner.jpg')

# ================================================================== 3. EDIFICIO
print('edificio')
# fascia pubblicitaria scura lungo le pareti
W, H = 4096, 256
ads = Image.new('RGBA', (W, H), (34, 38, 48, 255))
ad = ImageDraw.Draw(ads)
items = [
    ('elior', 'arialbd.ttf', (255, 255, 255)), ('AVG', 'ariblk.ttf', (255, 255, 255)),
    ('FOUS DU BITUME', 'impact.ttf', SKY), ('VILLENEUVE-LA-GARENNE', 'arialbd.ttf', (255, 255, 255)),
    ('elior', 'arialbd.ttf', (255, 255, 255)), ('HAUTS-DE-SEINE', 'arialbd.ttf', (130, 190, 240)),
    ('AVG', 'ariblk.ttf', (255, 255, 255)), ('FOUS DU BITUME', 'impact.ttf', SKY),
]
seg = W // len(items)
for i, (t, f, c) in enumerate(items):
    x0 = i * seg
    ad.line([(x0, 10), (x0, H - 10)], fill=(70, 76, 90), width=4)
    if t == 'FOUS DU BITUME':
        paste_fit(ads, LOGO, (x0 + 20, 20, x0 + 236, H - 20))
        paste_fit(ads, text_layer(t, f, c, spacing=4), (x0 + 250, 50, x0 + seg - 30, H - 50))
    else:
        paste_fit(ads, text_layer(t, f, c, spacing=6), (x0 + 50, 60, x0 + seg - 50, H - 60))
save(ads, 'ads_strip.jpg')

# ================================================================== 4. STRISCIONI, BANDIERE, BAR
print('striscioni')
b = Image.new('RGBA', (512, 1024), NAVY + (255,))
bd = ImageDraw.Draw(b)
bd.rectangle([0, 960, 512, 1024], fill=SKY)
paste_fit(b, LOGO, (40, 120, 472, 552))
paste_fit(b, text_layer('LES FOUS', 'ariblk.ttf', (255, 255, 255)), (40, 600, 472, 720))
paste_fit(b, text_layer('DU BITUME', 'ariblk.ttf', (255, 255, 255)), (40, 740, 472, 860))
save(banner_finish(b), 'banner_club.jpg', quality=86)
wb = Image.new('RGBA', (512, 1024), (250, 250, 248, 255))
paste_fit(wb, LOGO, (96, 140, 416, 460))
paste_fit(wb, text_layer('CHAMPIONS', 'ariblk.ttf', NAVY), (60, 540, 452, 640))
paste_fit(wb, text_layer('LIGUE ÉLITE', 'arialbd.ttf', SKY, spacing=6), (80, 660, 432, 740))
save(banner_finish(wb), 'banner_white.jpg', quality=86)

# bandiere appese in verticale
fr = Image.new('RGB', (384, 912))
fd = ImageDraw.Draw(fr)
for i, c in enumerate([(0, 62, 140), (244, 244, 242), (222, 44, 40)]):
    fd.rectangle([i * 128, 0, i * 128 + 128, 912], fill=c)
save(banner_finish(fr.convert('RGBA')), 'flag_france.jpg')
cz = Image.new('RGB', (384, 912), (244, 244, 242))
czd = ImageDraw.Draw(cz)
czd.rectangle([192, 0, 384, 912], fill=(206, 24, 30))
czd.polygon([(0, 0), (384, 0), (192, 420)], fill=(17, 69, 126))
save(banner_finish(cz.convert('RGBA')), 'flag_czech.jpg')
ca = Image.new('RGB', (432, 912), (244, 244, 242))
cad = ImageDraw.Draw(ca)
cad.rectangle([0, 0, 432, 228], fill=(212, 30, 34)); cad.rectangle([0, 684, 432, 912], fill=(212, 30, 34))
half = [(0, -100), (18, -62), (42, -74), (34, -18), (62, -46), (70, -30), (98, -34), (88, -4), (102, 6), (56, 44), (62, 62), (6, 54), (6, 100)]
leaf = [(x, y) for x, y in half] + [(-x, y) for x, y in half[::-1]]
cad.polygon([(216 - y * 1.55, 456 + x * 1.55) for x, y in leaf], fill=(212, 30, 34))
save(banner_finish(ca.convert('RGBA')), 'flag_canada.jpg')

# grande telo blu notte col giullare
W, H = 1504, 832
t = Image.new('RGBA', (W, H), (17, 24, 46, 255))
g = resized_noise(64, 128, 2.4, H, W)[..., None]
t = to_img(np.zeros((H, W, 3), np.float32) + np.array([14, 20, 40], np.float32) + g * np.array([22, 32, 58], np.float32)).convert('RGBA')
paste_fit(t, LOGO, (W // 2 - 250, 50, W // 2 + 250, 550))
paste_fit(t, text_layer('LES FOUS DU BITUME', 'ariblk.ttf', (244, 246, 250)), (240, 580, W - 240, 690))
paste_fit(t, text_layer('ROLLER HOCKEY  VILLENEUVE-LA-GARENNE', 'arialbd.ttf', SKY, spacing=6), (300, 712, W - 300, 760))
save(banner_finish(t), 'telo_fdb.jpg', quality=88)

# telo azzurro sopra il pubblico
t = Image.new('RGBA', (1408, 166), (240, 243, 246, 255))
td = ImageDraw.Draw(t)
for x in (0, 1078):
    td.polygon([(x, 0), (x + 250, 0), (x + 330, 166), (x + 80, 166)] if x else [(0, 0), (250, 0), (330, 166), (0, 166)], fill=(58, 140, 200))
td.rectangle([0, 150, 1408, 166], fill=NAVY)
paste_fit(t, LOGO, (380, 10, 520, 146))
paste_fit(t, text_layer('ALLEZ LES FOUS', 'ariblk.ttf', NAVY), (540, 36, 1050, 122))
save(banner_finish(t), 'telo_tribuna.jpg', quality=88)

# dai finestroni: cielo chiaro velato, tetti e alberi sfocati
W, H = 768, 448
yy = np.linspace(0, 1, H)[:, None, None]
sky = np.array([196, 216, 236], np.float32) * (1 - yy) + np.array([236, 240, 242], np.float32) * yy + np.zeros((H, W, 3), np.float32)
sky += ((resized_noise(32, 64, 2.4, H, W) - 0.5) * 34)[..., None]
o = to_img(sky).convert('RGBA'); od = ImageDraw.Draw(o)
for x, w, h, c in [(0, 190, 120, (176, 168, 156)), (190, 110, 170, (150, 158, 168)), (420, 220, 96, (186, 176, 160)), (650, 118, 150, (160, 164, 170))]:
    od.rectangle([x, H - h, x + w, H], fill=c)
    for i in range(x + 14, x + w - 16, 30):
        for j in range(H - h + 14, H - 14, 30): od.rectangle([i, j, i + 13, j + 16], fill=(104, 116, 130))
for _ in range(70):
    x, r0 = random.uniform(300, 430), random.uniform(10, 26); y = H - random.uniform(0, 110)
    od.ellipse([x - r0, y - r0, x + r0, y + r0], fill=(random.randint(84, 116), random.randint(112, 140), random.randint(76, 96)))
save(o.filter(ImageFilter.GaussianBlur(5)), 'fuori.jpg', quality=86)
print('fatto')
