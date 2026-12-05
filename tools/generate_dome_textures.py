"""Genera le texture di The Dome (Swakopmund, Namibia), casa della nazionale namibiana, in assets/textures/dome/.
Uso (dalla cartella del progetto): python tools/generate_dome_textures.py .
Richiede numpy e Pillow; usa i font di Windows (C:/Windows/Fonts).
Riferimento: le foto del palazzetto (grande tendostruttura con gli archi reticolari in acciaio zincato e il telo bianco
traslucido, la trave scura lungo il colmo coi fari, pareti in telo bianco con la fascia rossa e blu e le finestrelle,
galleria in legno sul lato lungo, gradinate in alluminio e palazzina a più piani in fondo, serranda e striscioni sulla
testata). Pista a piastrelle grigio chiaro con le righe rosse; balaustre bianche col piede giallo e il corrimano blu.
Pubblicità, scritte e stemmi generici, senza marchi reali.
"""
import sys, os, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from texture_common import fft_noise, normal_from_height, to_img, text_layer, paste_fit, banner_finish

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
OUT = os.path.join(ROOT, 'assets', 'textures', 'dome')
os.makedirs(OUT, exist_ok=True)
random.seed(1990)
WHITE, BLACK = (255, 255, 255), (24, 24, 26)
NBLUE, NRED, NGREEN, GOLD = (0, 53, 128), (211, 17, 69), (0, 149, 67), (255, 206, 0)
CAP_BLUE, YEL = (34, 84, 168), (236, 196, 32)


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


# ================================================================== 1. PISTA: piastrelle grigio chiaro, righe rosse
print('pista')
RW, RL = 36.0, 72.0
W, H = 2048, 4096
S = W / RW
n1 = resized_noise(512, 256, 2.0, H, W)
n2 = resized_noise(1024, 512, 1.4, H, W)
col = np.zeros((H, W, 3), np.float32) + np.array([170, 174, 178], np.float32)
col += ((n1 - 0.5) * 8)[..., None]
col += ((n2 - 0.5) * 5)[..., None]
TILE = 0.3048
fx = (np.arange(W) / S) % TILE
fz = (np.arange(H) / S) % TILE
groove = (fz[:, None] < 1.5 / S) | (fx[None, :] < 1.5 / S)
col[groove] *= 0.86
# ogni piastrella ha un tono appena diverso (come nelle foto, a scacchiera irregolare)
ti = np.floor(np.arange(W) / S / TILE).astype(int)[None, :]
tj = np.floor(np.arange(H) / S / TILE).astype(int)[:, None]
th = (np.sin(ti * 12.9898 + tj * 78.233) * 43758.5453) % 1.0
col *= (0.975 + 0.05 * th)[..., None]
sub = ((fz[:, None] % (TILE / 4)) < 0.8 / S) | ((fx[None, :] % (TILE / 4)) < 0.8 / S)
col[sub & ~groove] *= 0.96

SS = 2
masks = {k: Image.new('L', (W * SS, H * SS), 0) for k in ('red', 'white')}
draws = {k: ImageDraw.Draw(m) for k, m in masks.items()}
P = lambda x, z: ((x + RW / 2) * S * SS, (z + RL / 2) * S * SS)
px = lambda m: max(1, int(m * S * SS))


def rect(k, x0, z0, x1, z1):
    a, b = P(x0, z0), P(x1, z1)
    draws[k].rectangle([min(a[0], b[0]), min(a[1], b[1]), max(a[0], b[0]), max(a[1], b[1])], fill=255)


def ring(k, x, z, r, wdt, a0=0, a1=360):
    c = P(x, z); R = r * S * SS
    draws[k].arc([c[0] - R, c[1] - R, c[0] + R, c[1] + R], a0, a1, fill=255, width=px(wdt))


# riga centrale rossa sottile, cerchio centrale bianco col punto rosso, cerchi d'ingaggio rossi, punti a quadretto
rect('red', -RW / 2, -0.08, RW / 2, 0.08)
ring('white', 0, 0, 4.5, 0.08)
rect('red', -0.3, -0.3, 0.3, 0.3)
for s in (-1, 1):
    rect('red', -RW / 2 + 1.6, s * 31 - 0.05, RW / 2 - 1.6, s * 31 + 0.05)          # linea di porta
    ring('red', 0, s * 31, 1.8, 0.06, 180 if s > 0 else 0, 360 if s > 0 else 180)   # area del portiere
    for x in (-8.5, 8.5):
        ring('red', x, s * 21, 4.5, 0.06)
        rect('red', x - 0.3, s * 21 - 0.3, x + 0.3, s * 21 + 0.3)
        rect('red', x - 0.25, s * 8 - 0.25, x + 0.25, s * 8 + 0.25)
        # trattini d'ingaggio ai lati dei cerchi
        for dz in (-0.9, 0.9):
            rect('red', x - 0.6, s * 21 + dz - 0.03, x + 0.6, s * 21 + dz + 0.03)
for k, c, a in (('red', (210, 50, 52), 0.85), ('white', (244, 244, 240), 0.9)):
    m = np.asarray(masks[k].filter(ImageFilter.GaussianBlur(1.0)).resize((W, H), Image.LANCZOS)).astype(np.float32)[..., None] / 255
    col = col * (1 - m * a) + np.array(c, np.float32) * m * a
img = to_img(col).convert('RGBA')
sc = Image.new('RGBA', img.size, (0, 0, 0, 0))
sd = ImageDraw.Draw(sc)
for _ in range(1600):                                      # segni delle ruote
    cx, cy = random.uniform(0, W), random.uniform(0, H)
    ln = random.uniform(30, 220); a0 = random.uniform(0, 360)
    sd.arc([cx - ln, cy - ln, cx + ln, cy + ln], a0, a0 + random.uniform(10, 50), fill=(40, 42, 46, random.randint(8, 18)), width=random.randint(1, 3))
img.alpha_composite(sc.filter(ImageFilter.GaussianBlur(1.0)))
save(img, 'rink_color.jpg', quality=90)
save(normal_from_height(n1 * 0.15 + (~groove) * 0.3 + (~sub) * 0.08, 1.0), 'rink_normal.jpg', quality=85)

# ================================================================== 2. BALAUSTRE: bianche, piede giallo, corrimano blu
print('balaustre')
ADS = [('Kuiseb Plumbing', 'Swakopmund', 0), ('Desert Sun Motors', 'Walvis Bay', 1), ('Atlantic Catch', 'Fresh Fish', 2),
       ('Dune Café', 'Strand Street', 3), ('Erongo Electrical', '', 4), ('Namib Print & Signs', 'Swakopmund', 5),
       ('Mole Hardware', 'Building • Tools', 6), ('Skeleton Coast Tours', '', 7), ('Swakop Bakery', 'since 1965', 8),
       ('Coastal Containers', 'Storage Solutions', 9), ('Tamariskia Spares', '', 10), ('Welwitschia Pharmacy', '', 11),
       ('Moon Valley Lodge', 'Swakopmund', 12), ('Pelican Point Diving', '', 13), ('Vogelstrand Butchery', '', 14),
       ('Rössing Road Tyres', 'Swakopmund', 15), ('Etosha Insurance', '', 16), ('Kalahari Signs', 'Windhoek', 17),
       ('Lagoon Seafood Grill', 'Walvis Bay', 18), ('Swakop River Gym', '', 19), ('Dorob Builders', '', 20),
       ('Oryx Security', '', 21), ('Sandwich Harbour Cruises', '', 22), ('Brandberg Paints', '', 23)]
PAL = [((255, 255, 255), (30, 60, 140)), ((200, 30, 40), WHITE), ((20, 20, 24), (250, 200, 30)), ((24, 110, 190), WHITE),
       ((255, 255, 255), (200, 30, 40)), ((40, 140, 70), WHITE), ((250, 196, 30), (20, 20, 24)), ((16, 40, 96), WHITE)]
FONTS = ['ariblk.ttf', 'impact.ttf', 'GILSANUB.TTF', 'trebucbd.ttf', 'ROCKEB.TTF', 'arialbd.ttf', 'COOPBL.TTF', 'segoeuib.ttf']


def ad_panel(w, h, name, sub, style):
    bg, ink = PAL[style % len(PAL)]
    p = Image.new('RGBA', (w, h), bg + (255,))
    d = ImageDraw.Draw(p)
    fnt = FONTS[style % len(FONTS)]
    x0 = int(w * 0.05)
    if style % 3 == 0 and w > h * 2.2:                       # simbolo tondo a sinistra (solo sui pannelli bassi e larghi)
        r = h * 0.32
        d.ellipse([h * 0.12, h / 2 - r, h * 0.12 + 2 * r, h / 2 + r], fill=ink + (255,))
        paste_fit(p, text_layer(name[0], 'ariblk.ttf', bg + (255,)), (int(h * 0.12 + r * 0.45), int(h / 2 - r * 0.6), int(h * 0.12 + r * 1.55), int(h / 2 + r * 0.6)))
        x0 = int(h * 0.12 + 2 * r + h * 0.12)
    elif style % 3 == 1:                                     # fascia colorata sotto
        d.rectangle([0, int(h * 0.8), w, h], fill=ink + (255,))
    paste_fit(p, text_layer(name, fnt, ink + (255,), spacing=2), (x0, int(h * 0.12), int(w * 0.95), int(h * (0.6 if sub else 0.78))))
    if sub:
        m = int((w * 0.95 - x0) * 0.2)
        paste_fit(p, text_layer(sub, 'arialbd.ttf', ink + (230,), spacing=2), (x0 + m, int(h * 0.62), int(w * 0.95) - m, int(h * 0.78)))
    return p


def board_strip(w, h, length_m, items, seed, fill=0.6):
    """Balaustra bianca coi giunti ogni 2 m, piede giallo, bordo blu in cima e pubblicità a tratti."""
    rnd = random.Random(seed)
    n = resized_noise(64, 512, 1.8, h, w)
    arr = np.zeros((h, w, 3), np.float32) + np.array([244, 244, 241], np.float32)
    arr += ((n - 0.5) * 7)[..., None]
    img = to_img(arr).convert('RGBA')
    d = ImageDraw.Draw(img)
    pxm = w / length_m
    for xm in np.arange(0, length_m, 2.0):
        xx = int(xm * pxm)
        d.rectangle([xx - 2, 14, xx + 2, h - 40], fill=(206, 208, 206, 255))
    x = 0.4
    k = 0
    while x < length_m - 2.0:
        pw = rnd.choice([2.0, 3.0, 4.0])
        if x + pw > length_m - 0.3:
            break
        if rnd.random() < fill:
            name, sub, st = items[k % len(items)]
            img.alpha_composite(ad_panel(int(pw * pxm) - 8, h - 70, name, sub, st), (int(x * pxm) + 4, 22))
            k += 1
        x += pw + rnd.choice([0.0, 0.0, 1.0])
    d.rectangle([0, h - 40, w, h], fill=YEL + (255,))
    d.rectangle([0, 0, w, 14], fill=CAP_BLUE + (255,))
    sc = Image.new('RGBA', img.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(sc)
    for _ in range(240):
        x0, y0 = random.uniform(0, w), random.uniform(h * 0.4, h - 42)
        r = random.uniform(3, 8)
        sd.ellipse([x0 - r, y0 - r * 0.6, x0 + r, y0 + r * 0.6], fill=(36, 36, 40, random.randint(18, 50)))
    img.alpha_composite(sc.filter(ImageFilter.GaussianBlur(0.8)))
    return img


save(board_strip(4096, 256, 18.5, ADS[0:8], 1), 'boards_a.jpg')
save(board_strip(4096, 256, 18.5, ADS[8:16], 11), 'boards_b.jpg')
save(board_strip(4096, 256, 20.0, ADS[16:24], 21, 0.75), 'boards_center.jpg')
save(board_strip(1024, 256, 4.6, [], 31, 0.0), 'boards_corner.jpg')

# ================================================================== 3. TELO DELLA COPERTURA e PARETI in telo
print('telo')
# telo bianco traslucido visto da sotto (tile 5 x 5 m): teli cuciti, leggere ombre delle pieghe
mw = 512
mem = np.zeros((mw, mw, 3), np.float32) + np.array([246, 246, 242], np.float32)
mem -= (resized_noise(16, 16, 2.2, mw, mw) * 14)[..., None]
xx = np.arange(mw)[None, :]
yy = np.arange(mw)[:, None]
mem -= (np.where((xx % (mw // 2)) < 3, 26, 0))[..., None]                 # cuciture ogni 2,5 m
mem -= (np.where(yy % mw < 4, 18, 0))[..., None]
save(to_img(mem).filter(ImageFilter.GaussianBlur(0.8)), 'membrane.jpg')

# parete laterale in telo (tile 5 m x 8 m): fascia rossa e blu a 5,4 m, finestrelle a 2,4 m, cuciture orizzontali
ww, wh = 640, 1024
pm = wh / 8.0
wall = np.zeros((wh, ww, 3), np.float32) + np.array([238, 238, 234], np.float32)
wall -= (resized_noise(16, 16, 2.2, wh, ww) * 10)[..., None]
wimg = to_img(wall)
wd = ImageDraw.Draw(wimg)
Y = lambda m: int(wh - m * pm)
for m in (1.2, 3.6, 6.8):
    wd.rectangle([0, Y(m) - 2, ww, Y(m) + 2], fill=(214, 214, 210))
wd.rectangle([0, Y(5.75), ww, Y(5.45)], fill=(226, 118, 92))           # fascia salmone-rossa
wd.rectangle([0, Y(5.35), ww, Y(5.0)], fill=(96, 120, 186))            # fascia blu
for x0 in (0.6, 2.2, 3.4):                                             # finestrelle (luce dall'esterno)
    wd.rectangle([int(x0 * ww / 5), Y(2.7), int((x0 + 0.55) * ww / 5), Y(2.35)], fill=(250, 252, 255), outline=(180, 184, 190), width=3)
save(wimg.filter(ImageFilter.GaussianBlur(0.6)), 'wall_fabric.jpg')

# ================================================================== 4. LATO PANCHINE: lamiera a lamelle, serranda, TV
print('lamelle e serranda')
lw, lh = 512, 512
lv = np.zeros((lh, lw, 3), np.float32) + np.array([96, 100, 104], np.float32)
lv -= (((np.arange(lh) % 24) / 24.0) * 40)[:, None, None]
lv += ((resized_noise(32, 32, 2.0, lh, lw) - 0.5) * 10)[..., None]
limg = to_img(lv)
ld = ImageDraw.Draw(limg)
ld.rectangle([0, 0, lw - 1, lh - 1], outline=(150, 154, 158), width=8)
save(limg, 'louvre.jpg')
sh = np.zeros((lh, lw, 3), np.float32) + np.array([78, 80, 84], np.float32)
sh += ((np.sin(np.arange(lh) / 6.0) * 0.5 + 0.5) * 22)[:, None, None]
sh += ((resized_noise(32, 32, 2.0, lh, lw) - 0.5) * 8)[..., None]
simg = to_img(sh)
sdd = ImageDraw.Draw(simg)
sdd.rectangle([0, lh - 26, lw, lh], fill=(52, 52, 56))
save(simg, 'shutter.jpg')
# schermo TV con l'inquadratura di una partita (generica)
tv = Image.new('RGBA', (512, 288), (170, 186, 204, 255))
td = ImageDraw.Draw(tv)
td.polygon([(0, 150), (512, 120), (512, 288), (0, 288)], fill=(180, 186, 192))
td.rectangle([0, 112, 512, 138], fill=(240, 240, 236))
td.rectangle([0, 132, 512, 138], fill=YEL)
for x in (90, 180, 300, 400):
    td.ellipse([x, 160, x + 14, 174], fill=(30, 40, 90)); td.rectangle([x + 2, 172, x + 12, 200], fill=(30, 40, 90))
td.rectangle([20, 14, 150, 40], fill=(16, 22, 40))
paste_fit(tv, text_layer('NAM 2 : 1 RSA', 'arialbd.ttf', WHITE + (255,)), (26, 18, 144, 36))
save(tv, 'tv_screen.jpg')

# ================================================================== 5. GALLERIA IN LEGNO e vetrate al piano terra
print('galleria')
gw, gh = 1024, 256
gl = np.zeros((gh, gw, 3), np.float32) + np.array([132, 84, 52], np.float32)
gl += ((resized_noise(8, 128, 1.4, gh, gw) - 0.5) * 30)[..., None]
yy = np.arange(gh)[:, None]
gl -= (np.where((yy % 32) < 6, 46, 0))[..., None]                       # doghe orizzontali coi giunti scuri
gimg = to_img(gl)
gd = ImageDraw.Draw(gimg)
for x in range(0, gw + 1, gw // 4):
    gd.rectangle([x - 8, 0, x + 8, gh], fill=(92, 58, 36))                # montanti
save(gimg, 'balcony_slats.jpg')
# vetrate del piano terra sotto la galleria (tile 8 x 3 m): vetro scuro con riflessi, telai bianchi, sedie e tavoli
sw_, sh_ = 1024, 384
sf = np.zeros((sh_, sw_, 3), np.float32) + np.array([96, 112, 122], np.float32)
sf += (np.linspace(0, 1, sh_)[:, None] * 34)[..., None]
sf += ((resized_noise(8, 32, 1.6, sh_, sw_) - 0.5) * 24)[..., None]
sfi = to_img(sf)
sfd = ImageDraw.Draw(sfi)
rr = random.Random(4)
for k in range(14):
    x0 = rr.uniform(10, sw_ - 60)
    sfd.rectangle([x0, sh_ * 0.62, x0 + 50, sh_ * 0.66], fill=(60, 56, 52))
    sfd.rectangle([x0 + 22, sh_ * 0.66, x0 + 28, sh_ * 0.9], fill=(60, 56, 52))
for x in range(0, sw_ + 1, sw_ // 6):
    sfd.rectangle([x - 6, 0, x + 6, sh_], fill=(230, 232, 232))
sfd.rectangle([0, 0, sw_, 10], fill=(230, 232, 232)); sfd.rectangle([0, sh_ * 0.4, sw_, sh_ * 0.4 + 6], fill=(230, 232, 232))
sfd.rectangle([0, sh_ - 18, sw_, sh_], fill=(200, 200, 198))
save(sfi.filter(ImageFilter.GaussianBlur(0.6)), 'shopfront.jpg')

# ================================================================== 6. PALAZZINA in fondo (dentro la tenda): 4 piani
print('palazzina')
bw, bh = 2048, 1024                                                       # 40 x 14 m
bm = bw / 40.0
bld = Image.new('RGB', (bw, bh), (236, 236, 232))
bd = ImageDraw.Draw(bld)
BY = lambda m: int(bh - m * bm)
rr = random.Random(8)
floors = [(0.0, 3.2, 'shop'), (3.6, 6.6, 'band'), (7.0, 9.8, 'win'), (10.2, 12.8, 'win')]
for y0, y1, kind in floors:
    if kind == 'band':                                                    # finestre a nastro (la sala del ristorante)
        bd.rectangle([int(1.0 * bm), BY(y1 - 0.3), int(39 * bm), BY(y0 + 0.4)], fill=(58, 70, 82))
        for x in np.arange(1.0, 39.01, 1.6):
            bd.rectangle([int(x * bm) - 3, BY(y1 - 0.3), int(x * bm) + 3, BY(y0 + 0.4)], fill=(220, 222, 222))
    elif kind == 'win':
        for x in np.arange(1.2, 38.5, 2.4):
            bd.rectangle([int(x * bm), BY(y1 - 0.4), int((x + 1.5) * bm), BY(y0 + 0.5)], fill=(70, 82, 94))
            bd.rectangle([int((x + 0.73) * bm), BY(y1 - 0.4), int((x + 0.77) * bm), BY(y0 + 0.5)], fill=(220, 222, 222))
    else:                                                                 # piano terra: porte e vetrine
        for x in np.arange(1.0, 39, 3.0):
            c = (60, 70, 80) if rr.random() < 0.7 else (140, 60, 50)
            bd.rectangle([int(x * bm), BY(2.6), int((x + 2.0) * bm), BY(0.0)], fill=c)
    bd.rectangle([0, BY(y1 + 0.2), bw, BY(y1)], fill=(210, 210, 206))
arr = np.asarray(bld).astype(np.float32) - (resized_noise(16, 32, 2.0, bh, bw) * 10)[..., None]
save(to_img(arr).filter(ImageFilter.GaussianBlur(0.7)), 'building.jpg')

# ================================================================== 7. STRISCIONI, CARTELLONI, BANDIERE A VELA, TARGHE
print('striscioni')


def slogan_banner(text, w, h, bg, ink, emblem=True):
    b = Image.new('RGBA', (w, h), bg + (255,))
    d = ImageDraw.Draw(b)
    d.rectangle([4, 4, w - 5, h - 5], outline=ink + (255,), width=max(3, h // 30))
    x0, x1 = int(h * 0.3), int(w - h * 0.3)
    if emblem:                                                            # stemmini tondi generici ai lati
        for cx in (h * 0.65, w - h * 0.65):
            r = h * 0.34
            d.ellipse([cx - r, h / 2 - r, cx + r, h / 2 + r], fill=ink + (255,))
            d.ellipse([cx - r * 0.7, h / 2 - r * 0.7, cx + r * 0.7, h / 2 + r * 0.7], fill=bg + (255,))
            paste_fit(b, text_layer('★', 'seguisym.ttf', ink + (255,)), (int(cx - r * 0.5), int(h / 2 - r * 0.5), int(cx + r * 0.5), int(h / 2 + r * 0.5)))
        x0, x1 = int(h * 1.2), int(w - h * 1.2)
    paste_fit(b, text_layer(text, 'impact.ttf', ink + (255,), spacing=6), (x0, int(h * 0.18), x1, int(h * 0.82)))
    return banner_finish(b)


save(slogan_banner('SUPPORTING SPORT AND YOUTH DEVELOPMENT', 2048, 128, (34, 66, 150), (250, 196, 40)), 'banner_slogan.jpg')
save(slogan_banner('SWAKOPMUND  •  INLINE HOCKEY  •  NAMIBIA', 2048, 160, (24, 60, 140), WHITE), 'banner_top.jpg')
# striscione di benvenuto (sopra la galleria): sfondo scuro, scritte gialle, sole namibiano stilizzato
wb = Image.new('RGBA', (1024, 512), (26, 30, 40, 255))
wdr = ImageDraw.Draw(wb)
cx, cy = 780, 256
for j in range(24):
    a = j * math.pi / 12
    rr_ = 200 if j % 2 == 0 else 120
    pts = [(cx + math.cos(a) * rr_, cy - math.sin(a) * rr_), (cx + math.cos(a + math.pi / 12) * (120 if j % 2 == 0 else 200), cy - math.sin(a + math.pi / 12) * (120 if j % 2 == 0 else 200)), (cx, cy)]
    wdr.polygon(pts, fill=GOLD + (255,))
wdr.ellipse([cx - 110, cy - 110, cx + 110, cy + 110], fill=(26, 30, 40, 255))
wdr.ellipse([cx - 90, cy - 90, cx + 90, cy + 90], fill=GOLD + (255,))
paste_fit(wb, text_layer('WELCOME', 'impact.ttf', GOLD + (255,), shear=0.18), (40, 50, 580, 200))
paste_fit(wb, text_layer('TO THE DOME', 'impact.ttf', WHITE + (255,), shear=0.18), (40, 220, 580, 330))
paste_fit(wb, text_layer('SWAKOPMUND', 'arialbd.ttf', GOLD + (255,), spacing=8), (60, 370, 560, 450))
save(banner_finish(wb), 'banner_welcome.jpg')
# telo verticale blu sopra la serranda (testata): solo il nome del palazzetto
vb = Image.new('RGBA', (512, 768), (30, 140, 200, 255))
vd = ImageDraw.Draw(vb)
vd.rounded_rectangle([150, 170, 362, 330], radius=26, outline=WHITE + (255,), width=10)
paste_fit(vb, text_layer('HOCKEY', 'segoeuib.ttf', WHITE + (255,)), (172, 214, 340, 286))
vd.rectangle([110, 440, 402, 446], fill=WHITE + (255,))
paste_fit(vb, text_layer('THE DOME', 'arialbd.ttf', WHITE + (255,), spacing=10), (110, 470, 402, 540))
vd.rectangle([110, 566, 402, 572], fill=WHITE + (255,))
save(banner_finish(vb), 'banner_dome.jpg')


# cartelloni grandi appesi sopra la galleria e sulle pareti (5 x 3,5 m), pubblicità generiche
def billboard(name, sub, style, w=640, h=448):
    b = ad_panel(w, h, name, sub, style)
    d = ImageDraw.Draw(b)
    d.rectangle([0, 0, w - 1, h - 1], outline=(200, 200, 200, 255), width=8)
    return banner_finish(b)


BB = [('Namib Print & Signs', 'Design • Printing • Signage', 5), ('Coastal Containers', 'Storage Solutions', 9),
      ('Swakop River Gym', 'Train with us', 19), ('Desert Sun Motors', 'Walvis Bay', 1), ('Moon Valley Lodge', 'Stay • Dine • Relax', 12),
      ('Atlantic Catch', 'Fresh Fish Daily', 2)]
atlas = Image.new('RGB', (640 * 3, 448 * 2), WHITE)
for i, (n_, s_, st) in enumerate(BB):
    atlas.paste(billboard(n_, s_, st).convert('RGB'), ((i % 3) * 640, (i // 3) * 448))
save(atlas, 'billboards.jpg')

# bandiere a vela (atlas 4: blu, rosso, blu chiaro, giallo), tela verticale stretta
fl = Image.new('RGBA', (4 * 160, 640), (0, 0, 0, 0))
cols = [((30, 110, 200), WHITE, 'HOCKEY'), ((210, 40, 46), WHITE, 'NAMIBIA'), ((60, 160, 220), WHITE, 'SWAKOP'), ((250, 196, 30), (20, 40, 100), 'INLINE')]
for i, (bg, ink, txt) in enumerate(cols):
    t = Image.new('RGBA', (160, 640), (0, 0, 0, 0))
    td = ImageDraw.Draw(t)
    td.polygon([(8, 640), (8, 60), (40, 10), (150, 0), (150, 560), (110, 640)], fill=bg + (255,))
    td.rectangle([8, 0, 22, 640], fill=(230, 230, 230, 255))
    lay = text_layer(txt, 'impact.ttf', ink + (255,), spacing=8).rotate(90, expand=True)
    paste_fit(t, lay, (40, 120, 140, 540))
    fl.alpha_composite(t, (i * 160, 0))
save(fl, 'feather_flags.png')

# targhe a scudo dei tornei (appese sopra le panchine), generiche
pl = Image.new('RGBA', (6 * 128, 160), (0, 0, 0, 0))
for i in range(6):
    t = Image.new('RGBA', (128, 160), (0, 0, 0, 0))
    td = ImageDraw.Draw(t)
    td.polygon([(6, 6), (122, 6), (122, 96), (64, 154), (6, 96)], fill=(250, 250, 248, 255), outline=(120, 120, 124, 255))
    td.ellipse([34, 52, 94, 112], fill=[NBLUE, NRED, NGREEN, GOLD, NBLUE, NRED][i] + (255,))
    paste_fit(t, text_layer('CHAMPION', 'arialbd.ttf', (40, 40, 44, 255)), (18, 18, 110, 34))
    paste_fit(t, text_layer(f'U{[10, 12, 14, 12, 16, 10][i]} • {2014 + i}', 'arialbd.ttf', (40, 40, 44, 255)), (24, 36, 104, 50))
    pl.alpha_composite(t, (i * 128, 0))
save(pl, 'plaques.png')

# ================================================================== 8. PAVIMENTI: cemento attorno, campo blu oltre la pista
print('pavimenti')
cw = 512
cc = np.zeros((cw, cw, 3), np.float32) + np.array([168, 166, 160], np.float32)
cc += ((resized_noise(64, 64, 2.2, cw, cw) - 0.5) * 22)[..., None]
cc += ((resized_noise(256, 256, 1.2, cw, cw) - 0.5) * 8)[..., None]
save(to_img(cc), 'floor_concrete.jpg')
bc = np.zeros((cw, cw, 3), np.float32) + np.array([58, 86, 196], np.float32)
bc += ((resized_noise(64, 64, 2.2, cw, cw) - 0.5) * 12)[..., None]
bci = to_img(bc)
bd2 = ImageDraw.Draw(bci)
for k in range(0, cw, cw // 8):
    bd2.line([(k, 0), (k, cw)], fill=(52, 78, 184), width=2)
    bd2.line([(0, k), (cw, k)], fill=(52, 78, 184), width=2)
save(bci, 'court_blue.jpg')
