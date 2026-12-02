"""Genera le texture del Nikolajka stadion di Praga (IHC Prague Rats, Repubblica Ceca) in assets/textures/prague_rats/.
Uso (dalla cartella del progetto): python tools/generate_prague_rats_textures.py .
Richiede numpy e Pillow; usa i font di Windows (C:/Windows/Fonts).
Riferimento: assets/arenas/prague_rats.png e le foto dell'impianto: vecchio stadio del ghiaccio di Smíchov; pavimento
liscio grigio chiaro con le righe rosse, balaustre bianche col piede giallo e i vetri; soffitto in lastre di cemento
grigio a due falde col lucernario vetrato lungo il colmo, travi trasversali bianche a ventre curvo; una sola tribuna
(tubolare rosso sul lato lungo, seggiolini scuri nella curva dietro la porta) davanti alla parete col vetrocemento e ai
finestroni (in parte arancioni); sull'altro lato lungo la facciata a due piani degli spogliatoi con le porte verdi.
Logo del club ricavato dalla maglia.
Nei cartelloni solo club, città e lega: niente marchi commerciali.
"""
import sys, os, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from texture_common import fft_noise, normal_from_height, to_img, text_layer, paste_fit, banner_finish

ROOT = sys.argv[1]
OUT = os.path.join(ROOT, 'assets', 'textures', 'prague_rats')
os.makedirs(OUT, exist_ok=True)
random.seed(51500)
LOGO = Image.open(os.path.join(ROOT, 'assets', 'logos', 'prague_rats.png')).convert('RGBA')
LOGO = LOGO.crop(LOGO.getbbox())
BLACK, GREY, WHITE, YELLOW, RED = (26, 26, 30), (150, 152, 156), (255, 255, 255), (236, 192, 30), (200, 36, 40)


def save(img, name, quality=88):
    path = os.path.join(OUT, name)
    img.convert('RGB').save(path, quality=quality, optimize=True, progressive=True)
    print('  ', name, img.size, os.path.getsize(path) // 1024, 'KB')


def resized_noise(h, w, beta, H, W):
    n = fft_noise(h, w, beta=beta)
    return np.asarray(Image.fromarray((n * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)).astype(np.float32) / 255


# ================================================================== 1. PISTA: grigio chiaro liscio, righe rosse
print('pista')
RW, RL = 36.0, 72.0
W, H = 2048, 4096
S = W / RW
n1 = resized_noise(512, 256, 2.0, H, W)
n2 = resized_noise(128, 64, 2.3, H, W)
col = np.zeros((H, W, 3), np.float32) + np.array([200, 204, 206], np.float32)
col += ((n1 - 0.5) * 12)[..., None]
col -= (np.clip((n2 - 0.55) * 2.0, 0, 1) * 14)[..., None]                    # zone più consumate
SS = 2
mask = Image.new('L', (W * SS, H * SS), 0)
dr = ImageDraw.Draw(mask)
P = lambda x, z: ((x + RW / 2) * S * SS, (z + RL / 2) * S * SS)
px = lambda m: max(1, int(m * S * SS))


def rect(x0, z0, x1, z1):
    a, b = P(x0, z0), P(x1, z1)
    dr.rectangle([min(a[0], b[0]), min(a[1], b[1]), max(a[0], b[0]), max(a[1], b[1])], fill=255)


def ring(x, z, r, wdt):
    c = P(x, z); R = r * S * SS
    dr.arc([c[0] - R, c[1] - R, c[0] + R, c[1] + R], 0, 360, fill=255, width=px(wdt))


rect(-RW / 2, -0.15, RW / 2, 0.15)                     # riga centrale larga
ring(0, 0, 4.5, 0.06)
rect(-0.3, -0.3, 0.3, 0.3)
for s in (-1, 1):
    rect(-RW / 2 + 1.4, s * 31 - 0.05, RW / 2 - 1.4, s * 31 + 0.05)
    a, b = P(-1.5, s * 31), P(1.5, s * 29.6)                                   # area del portiere (contorno)
    dr.rectangle([min(a[0], b[0]), min(a[1], b[1]), max(a[0], b[0]), max(a[1], b[1])], outline=255, width=px(0.06))
    for x in (-8.5, 8.5):
        ring(x, s * 21, 4.5, 0.06)
        rect(x - 0.3, s * 21 - 0.15, x + 0.3, s * 21 + 0.15)
        # trattini ai lati del cerchio, come nella foto
        for dx in (-0.9, 0.9):
            for dz in (-0.6, 0.6):
                rect(x + dx - (0.45 if dx < 0 else 0), s * 21 + dz - 0.04, x + dx + (0.45 if dx > 0 else 0), s * 21 + dz + 0.04)
        rect(x - 0.25, s * 8 - 0.12, x + 0.25, s * 8 + 0.12)
m = np.asarray(mask.filter(ImageFilter.GaussianBlur(1.0)).resize((W, H), Image.LANCZOS)).astype(np.float32)[..., None] / 255
wear = (0.8 + 0.2 * n1)[..., None]
col = col * (1 - m * 0.9 * wear) + np.array([214, 58, 44], np.float32) * m * 0.9 * wear
img = to_img(col).convert('RGBA')
sc = Image.new('RGBA', img.size, (0, 0, 0, 0))
sd = ImageDraw.Draw(sc)
for _ in range(2200):                                     # segni delle ruote
    cx, cy = random.uniform(0, W), random.uniform(0, H)
    ln = random.uniform(30, 200); a0 = random.uniform(0, 360)
    sd.arc([cx - ln, cy - ln, cx + ln, cy + ln], a0, a0 + random.uniform(10, 50), fill=(70, 72, 76, random.randint(8, 18)), width=random.randint(1, 3))
img.alpha_composite(sc.filter(ImageFilter.GaussianBlur(1.0)))
save(img, 'rink_color.jpg', quality=90)
save(normal_from_height(n1 * 0.2 + n2 * 0.05, 1.0), 'rink_normal.jpg', quality=85)

# ================================================================== 2. BALAUSTRE bianche col piede giallo
print('balaustre')


def board_strip(panels, w=4096, h=256):
    n = resized_noise(64, 512, 1.8, h, w)
    arr = np.zeros((h, w, 3), np.float32) + np.array([242, 242, 238], np.float32)
    arr += ((n - 0.5) * 8)[..., None]
    img = to_img(arr).convert('RGBA')
    d = ImageDraw.Draw(img)
    pxm = w / 18.5
    for xm in np.arange(0, 18.5, 2.0):
        x = int(xm * pxm)
        d.rectangle([x - 2, 0, x + 2, h], fill=(212, 212, 208, 255))
    d.rectangle([0, h - 30, w, h], fill=YELLOW + (255,))
    for xm, wm, fn in panels:
        fn(img, int(xm * pxm), 14, int((xm + wm) * pxm), h - 40)
    sc = Image.new('RGBA', img.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(sc)
    for _ in range(300):
        x, y = random.uniform(0, w), random.uniform(h * 0.4, h - 30)
        r = random.uniform(3, 9)
        sd.ellipse([x - r, y - r * 0.6, x + r, y + r * 0.6], fill=(40, 40, 44, random.randint(20, 55)))
    img.alpha_composite(sc.filter(ImageFilter.GaussianBlur(0.8)))
    return img


def logo_panel(img, x0, y0, x1, y1):
    paste_fit(img, LOGO, (x0 + 6, y0 + 2, x1 - 6, y1 - 2))


def club_panel(img, x0, y0, x1, y1):
    d = ImageDraw.Draw(img)
    d.rectangle([x0, y0, x1, y1], fill=BLACK + (255,))
    d.rectangle([x0, y1 - 12, x1, y1], fill=GREY + (255,))
    h = y1 - y0
    paste_fit(img, LOGO, (x0 + 8, y0 + 4, x0 + int(h * 1.0), y1 - 14))
    paste_fit(img, text_layer('PRAGUE RATS', 'ariblk.ttf', WHITE, spacing=4), (x0 + int(h * 1.05) + 16, y0 + 14, x1 - 20, y0 + h * 0.6), 'left')
    paste_fit(img, text_layer('IHC PRAHA • INLINE HOKEJ', 'arialbd.ttf', (200, 202, 206), spacing=4), (x0 + int(h * 1.05) + 16, y0 + h * 0.64, x1 - 20, y1 - 20), 'left')


def text_panel(txt, fontfile, fg, bg, sub=None, subcol=None):
    def fn(img, x0, y0, x1, y1):
        d = ImageDraw.Draw(img)
        d.rectangle([x0, y0, x1, y1], fill=bg + (255,))
        h = y1 - y0
        paste_fit(img, text_layer(txt, fontfile, fg, spacing=4), (x0 + 24, y0 + 10, x1 - 24, y0 + h * (0.6 if sub else 0.9)))
        if sub:
            paste_fit(img, text_layer(sub, 'arialbd.ttf', subcol or fg, spacing=4), (x0 + 40, y0 + h * 0.66, x1 - 40, y1 - 10))
    return fn


CITY = text_panel('PRAHA', 'georgiab.ttf', BLACK, WHITE, 'PRAHA 5 • SMÍCHOV', (120, 120, 126))
LEAGUE = text_panel('EXTRALIGA', 'ariblk.ttf', WHITE, RED, 'INLINE HOKEJ • ČESKÁ REPUBLIKA', WHITE)
STADIUM = text_panel('NIKOLAJKA', 'ariblk.ttf', BLACK, WHITE, 'ZIMNÍ STADION', (110, 112, 118))
GO = text_panel('DO TOHO KRYSY!', 'ariblk.ttf', BLACK, (214, 216, 220))
save(board_strip([(0.4, 3.6, club_panel), (4.4, 2.6, CITY), (7.6, 3.2, LEAGUE), (11.4, 3.0, STADIUM), (15.0, 2.4, logo_panel)]), 'boards_a.jpg')
save(board_strip([(0.5, 3.4, GO), (4.4, 3.6, club_panel), (8.6, 2.4, logo_panel), (11.6, 3.0, CITY), (15.2, 3.0, LEAGUE)]), 'boards_b.jpg')
save(board_strip([(0.4, 3.0, LEAGUE), (4.0, 2.4, logo_panel), (7.0, 3.8, club_panel), (11.4, 3.0, STADIUM), (15.0, 3.0, GO)]), 'boards_center.jpg')
save(board_strip([], 1024, 256), 'boards_corner.jpg')

# ================================================================== 3. EDIFICIO
print('edificio')
# soffitto in lastre di cemento grigio (texture 6 x 6 m): lastre da 3 x 1,5 m sfalsate, ognuna col suo tono
W = H = 768
ce = np.zeros((H, W, 3), np.float32) + np.array([150, 154, 158], np.float32)
ce += ((fft_noise(H, W, beta=2.0) - 0.5) * 22)[..., None]
img = to_img(ce)
d = ImageDraw.Draw(img)
rr = random.Random(9)
pw, ph = W // 2, H // 4
for j in range(4):
    off = 0 if j % 2 == 0 else pw // 2
    for i in range(-1, 3):
        x0, y0 = i * pw + off, j * ph
        c = rr.randint(-14, 14)
        ov = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(ov).rectangle([x0, y0, x0 + pw, y0 + ph], fill=(128 + c, 132 + c, 136 + c, 70))
        img = Image.alpha_composite(img.convert('RGBA'), ov).convert('RGB')
        d = ImageDraw.Draw(img)
        d.rectangle([x0, y0, x0 + pw, y0 + ph], outline=(96, 100, 104), width=4)
save(img.filter(ImageFilter.GaussianBlur(0.6)), 'ceiling.jpg')
# lucernario lungo il colmo (texture 6 x 3 m): vetri chiari col cielo e i montanti bianchi
W, H = 768, 384
sk = Image.new('RGB', (W, H), (236, 240, 242))
sd = ImageDraw.Draw(sk)
for i in range(8):
    x0, x1 = i * W // 8 + 7, (i + 1) * W // 8 - 7
    for y in range(8, H - 8):
        t = y / H
        sd.line([(x0, y), (x1, y)], fill=(int(186 + 30 * t), int(214 + 18 * t), int(238 + 8 * t)))
sd.line([(0, H // 2), (W, H // 2)], fill=(236, 240, 242), width=8)
save(sk.filter(ImageFilter.GaussianBlur(0.6)), 'skylight.jpg')
# facciata del lato lungo (texture 40 x 8 m): due piani; al piano terra porte verdi, croce rossa e insegna del club,
# al primo piano la fila di finestrelle
W, H = 2048, 410
pxm = W / 40
fa = np.zeros((H, W, 3), np.float32) + np.array([226, 224, 216], np.float32)
fa += ((fft_noise(H, W, beta=2.2) - 0.5) * 14)[..., None]
fa -= (np.linspace(0, 1, H)[:, None, None] ** 4) * 22
img = to_img(fa)
d = ImageDraw.Draw(img)
Y = lambda m: int(H - m * pxm)
d.line([(0, Y(4.2)), (W, Y(4.2))], fill=(180, 178, 170), width=6)
for k in range(15):                                               # finestrelle del primo piano
    x = int((1.5 + k * 2.6) * pxm)
    d.rectangle([x, Y(7.0), x + int(1.3 * pxm), Y(5.6)], fill=(62, 70, 80), outline=(200, 200, 196), width=4)
for xm, wm in ((6, 3.0), (10, 3.0), (25, 2.4)):                    # portoni verdi
    d.rectangle([int(xm * pxm), Y(2.6), int((xm + wm) * pxm), Y(0)], fill=(34, 140, 70), outline=(26, 96, 50), width=6)
    d.line([(int((xm + wm / 2) * pxm), Y(2.6)), (int((xm + wm / 2) * pxm), Y(0))], fill=(26, 96, 50), width=5)
for xm in (2.0, 14.5, 17.5, 21.0, 29.5, 33.0, 36.5):              # porte e finestre del piano terra
    d.rectangle([int(xm * pxm), Y(2.4), int((xm + 1.6) * pxm), Y(0.2)], fill=(84, 90, 96), outline=(200, 200, 196), width=4)
cx, cy = int(13.4 * pxm), Y(3.2)                                  # croce rossa del pronto soccorso
d.rectangle([cx - 22, cy - 22, cx + 22, cy + 22], fill=WHITE)
d.rectangle([cx - 16, cy - 5, cx + 16, cy + 5], fill=(214, 30, 36)); d.rectangle([cx - 5, cy - 16, cx + 5, cy + 16], fill=(214, 30, 36))
img = img.convert('RGBA')
sign = Image.new('RGBA', (int(5 * pxm), int(0.9 * pxm)), (30, 30, 32, 255))
paste_fit(sign, text_layer('KLUBOVNA', 'ariblk.ttf', (240, 200, 60), spacing=6), (10, 6, sign.width - 10, sign.height - 6))
img.alpha_composite(sign, (int(17.0 * pxm), Y(3.6)))
save(img.filter(ImageFilter.GaussianBlur(0.5)), 'facade.jpg')
# striscione "Pojď hrát hokej" (campagna della federazione per i ragazzi) sulla facciata
b = Image.new('RGBA', (1200, 500), (250, 250, 248, 255))
bd = ImageDraw.Draw(b)
bd.rectangle([0, 0, 1200, 500], outline=(30, 40, 90, 255), width=12)
paste_fit(b, text_layer('Pojď hrát', 'arialbd.ttf', (40, 44, 60)), (60, 50, 640, 170), 'left')
paste_fit(b, text_layer('HOKEJ', 'ariblk.ttf', (24, 36, 96), spacing=6), (60, 180, 700, 420), 'left')
paste_fit(b, LOGO, (760, 40, 1150, 460))
save(b, 'banner_hokej.jpg', quality=86)
# parete intonacata bianca un po' sporca (texture 4 x 4 m)
W = H = 512
wl = np.zeros((H, W, 3), np.float32) + np.array([226, 226, 220], np.float32)
wl += ((fft_noise(H, W, beta=2.0) - 0.5) * 14)[..., None]
wl -= (np.linspace(0, 1, H)[:, None, None] ** 3) * 18                       # sporco in basso
save(to_img(wl), 'wall_white.jpg')
# vetrocemento (texture 6 x 4,6 m, un riquadro): mattoni di vetro grigio-verdi da 20 cm, divisi dai telai
# metallici scuri in quattro campi verticali e una traversa, come nelle foto
W, H = 600, 460
gb = Image.new('RGB', (W, H), (92, 96, 90))
gd = ImageDraw.Draw(gb)
rr = random.Random(4)
cell = 20
for x in range(0, W, cell):
    for y in range(0, H, cell):
        c = rr.randint(150, 176)
        gd.rectangle([x + 2, y + 2, x + cell - 2, y + cell - 2], fill=(c - 6, c, c - 12))
        gd.line([(x + 5, y + cell // 2), (x + cell - 5, y + cell // 2)], fill=(c - 30, c - 24, c - 34), width=1)
img = gb.filter(ImageFilter.GaussianBlur(0.6))
gd = ImageDraw.Draw(img)
glow = np.asarray(img).astype(np.float32)
glow *= (0.9 + 0.2 * np.linspace(0, 1, H))[:, None, None]                    # più luce in basso
img = to_img(glow)
gd = ImageDraw.Draw(img)
for k in range(5):                                                         # montanti e telaio
    x = int(k * (W - 1) / 4)
    gd.rectangle([x - 6, 0, x + 6, H], fill=(58, 60, 58))
gd.rectangle([0, 0, W, 10], fill=(58, 60, 58)); gd.rectangle([0, H - 10, W, H], fill=(58, 60, 58))
gd.rectangle([0, int(H * 0.52) - 5, W, int(H * 0.52) + 5], fill=(58, 60, 58))
save(img, 'glassblock.jpg')
# finestroni del lato lungo (texture 12 x 3 m): telai scuri; i primi coperti dalla pellicola arancione
W, H = 1536, 384
fw = Image.new('RGB', (W, H), (98, 66, 40))                               # telai in legno
fd = ImageDraw.Draw(fw)
for i in range(12):
    x0, x1 = i * W // 12 + 8, (i + 1) * W // 12 - 8
    orange = i < 4
    for y in range(12, H - 12):
        t = y / H
        c = (int(236 + 14 * t), int(150 + 40 * t), int(40 + 20 * t)) if orange else (int(218 + 22 * t), int(226 + 18 * t), int(232 + 12 * t))
        fd.line([(x0, y), (x1, y)], fill=c)
    fd.line([(x0, H // 2), (x1, H // 2)], fill=(98, 66, 40), width=8)
    if not orange:
        for y in range(30, H - 30, 22):                                       # tende a veneziana chiare
            fd.line([(x0 + 4, y), (x1 - 4, y)], fill=(236, 232, 214), width=4)
save(fw.filter(ImageFilter.GaussianBlur(0.6)), 'windows.jpg')

# fronte della costruzione fra le panchine (texture 28 x 4,4 m): in basso la fascia dei cartelloni, in alto la fila
# di finestre scure della galleria, in mezzo il cordolo di cemento
W, H = 2800, 440
pxm = W / 28
gal = Image.new('RGBA', (W, H), (198, 196, 188, 255))
gd = ImageDraw.Draw(gal)
gd.rectangle([0, 0, W, int(1.7 * pxm)], fill=(40, 42, 46, 255))                  # finestre della galleria
for k in range(14):
    x0 = int(k * 2 * pxm) + 8
    gd.rectangle([x0, 10, x0 + int(2 * pxm) - 16, int(1.7 * pxm) - 10], fill=(66, 74, 82, 255), outline=(150, 120, 84, 255), width=6)
gd.rectangle([0, int(1.7 * pxm), W, int(2.2 * pxm)], fill=(176, 174, 166, 255))  # cordolo
y0, y1 = int(2.35 * pxm), int(4.3 * pxm)
panels = [(0.2, 4.2, 'hokej'), (4.6, 4.6, 'club'), (9.4, 3.6, 'praha'), (13.2, 4.6, 'league'), (18.0, 3.4, 'logo'), (21.6, 6.2, 'club')]
for xm, wm, kind in panels:
    x0, x1 = int(xm * pxm), int((xm + wm) * pxm)
    if kind == 'hokej':
        gd.rectangle([x0, y0, x1, y1], fill=(250, 250, 248, 255), outline=(30, 40, 90, 255), width=6)
        paste_fit(gal, text_layer('Pojď hrát', 'arialbd.ttf', (40, 44, 60)), (x0 + 16, y0 + 8, x1 - 120, y0 + 50), 'left')
        paste_fit(gal, text_layer('HOKEJ', 'ariblk.ttf', (24, 36, 96), spacing=6), (x0 + 16, y0 + 56, x1 - 120, y1 - 10), 'left')
        paste_fit(gal, LOGO, (x1 - 120, y0 + 8, x1 - 10, y1 - 8))
    elif kind == 'club':
        gd.rectangle([x0, y0, x1, y1], fill=BLACK + (255,))
        paste_fit(gal, LOGO, (x0 + 8, y0 + 6, x0 + (y1 - y0), y1 - 6))
        paste_fit(gal, text_layer('PRAGUE RATS', 'ariblk.ttf', WHITE, spacing=4), (x0 + (y1 - y0) + 12, y0 + 30, x1 - 14, y1 - 30), 'left')
    elif kind == 'praha':
        gd.rectangle([x0, y0, x1, y1], fill=(250, 250, 248, 255))
        paste_fit(gal, text_layer('PRAHA 5', 'georgiab.ttf', BLACK), (x0 + 20, y0 + 20, x1 - 20, y1 - 20))
    elif kind == 'league':
        gd.rectangle([x0, y0, x1, y1], fill=RED + (255,))
        paste_fit(gal, text_layer('EXTRALIGA', 'ariblk.ttf', WHITE, spacing=4), (x0 + 20, y0 + 20, x1 - 20, y1 - 20))
    else:
        gd.rectangle([x0, y0, x1, y1], fill=(236, 238, 240, 255))
        paste_fit(gal, LOGO, (x0 + 10, y0 + 6, x1 - 10, y1 - 6))
save(gal, 'gallery_front.jpg')
# display rosso della temperatura accanto al tabellone
b = Image.new('RGBA', (256, 96), (14, 10, 10, 255))
paste_fit(b, text_layer('5 °C', 'ariblk.ttf', (255, 54, 40), spacing=6), (14, 10, 242, 86))
save(b.filter(ImageFilter.GaussianBlur(0.7)), 'temp_led.jpg')

# ================================================================== 4. STRISCIONE del club
print('striscioni')
b = Image.new('RGBA', (1400, 800), BLACK + (255,))
bd = ImageDraw.Draw(b)
bd.rectangle([0, 690, 1400, 800], fill=GREY + (255,))
paste_fit(b, LOGO, (60, 50, 700, 680))
paste_fit(b, text_layer('PRAGUE', 'ariblk.ttf', WHITE, spacing=6), (740, 160, 1340, 330), 'left')
paste_fit(b, text_layer('RATS', 'ariblk.ttf', (190, 192, 198), spacing=6), (740, 360, 1340, 580), 'left')
paste_fit(b, text_layer('IHC PRAGUE RATS • PRAHA', 'arialbd.ttf', WHITE, spacing=8), (260, 708, 1140, 782))
save(banner_finish(b), 'banner_club.jpg', quality=86)
print('fatto')
