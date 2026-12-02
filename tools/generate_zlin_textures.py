"""Genera le texture della PSG Arena di Zlín (IHC Devils Zlín, Repubblica Ceca) in assets/textures/zlin/.
Uso (dalla cartella del progetto): python tools/generate_zlin_textures.py .
Richiede numpy e Pillow; usa i font di Windows (C:/Windows/Fonts).
Riferimento: assets/arenas/zlin.jpg e le foto dell'impianto: palazzetto del ghiaccio con la copertura ad arco ribassato
su grandi travi curve in legno lamellare e il soffitto in perline di legno; sotto, due passerelle reticolari scure per le
luci (fari tondi a LED) e i condotti dell'aria argentati lungo la sala. Pavimento a piastrelle azzurre con la riga
centrale rossa larga e i cerchi rossi; balaustre bianche col piede giallo e i vetri. Sul lato delle panchine la parete
gialla degli spogliatoi (porte DOMÁCÍ / HOSTÉ) con sopra la galleria dei seggiolini gialli e blu; sull'altro lato la
corridoio rialzato; su una testata la grande vetrata a punta sugli alberi (fondale outside.jpg) davanti alla curva gialla
e blu; pareti bianche con le finestre in alto. Nei cartelloni solo club, città e lega: niente marchi commerciali.
"""
import sys, os, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from texture_common import fft_noise, normal_from_height, to_img, text_layer, paste_fit, banner_finish

ROOT = sys.argv[1]
OUT = os.path.join(ROOT, 'assets', 'textures', 'zlin')
os.makedirs(OUT, exist_ok=True)
random.seed(76001)
LOGO = Image.open(os.path.join(ROOT, 'assets', 'logos', 'zlin.png')).convert('RGBA')
LOGO = LOGO.crop(LOGO.getbbox())
NAVY, YELLOW, WHITE, RED = (29, 47, 122), (242, 194, 27), (255, 255, 255), (206, 40, 44)


def save(img, name, quality=88):
    path = os.path.join(OUT, name)
    img.convert('RGB').save(path, quality=quality, optimize=True, progressive=True)
    print('  ', name, img.size, os.path.getsize(path) // 1024, 'KB')


def resized_noise(h, w, beta, H, W):
    n = fft_noise(h, w, beta=beta)
    return np.asarray(Image.fromarray((n * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)).astype(np.float32) / 255


def devil_badge(size, ring=NAVY, fill=YELLOW):
    """logo del club (testa del diavolo scura) dentro un disco giallo bordato di blu"""
    b = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(b).ellipse([0, 0, size - 1, size - 1], fill=fill + (255,), outline=ring + (255,), width=max(4, size // 28))
    paste_fit(b, LOGO, (size * 0.16, size * 0.14, size * 0.84, size * 0.86))
    return b


# ================================================================== 1. PISTA: piastrelle azzurre, riga centrale rossa larga
print('pista')
RW, RL = 36.0, 72.0
W, H = 2048, 4096
S = W / RW
n1 = resized_noise(512, 256, 2.0, H, W)
TILE = 0.30
xs, zs = np.arange(W) / S, np.arange(H) / S
tx, tz = (xs / TILE).astype(int), (zs / TILE).astype(int)
checker = ((tx[None, :] + tz[:, None]) % 2).astype(np.float32)
col = np.zeros((H, W, 3), np.float32) + np.array([138, 190, 222], np.float32)
col += (checker * 7)[..., None] + ((n1 - 0.5) * 10)[..., None]
tone = np.random.default_rng(3).normal(0, 3.0, (tz.max() + 2, tx.max() + 2))
col += tone[tz[:, None], tx[None, :]][..., None]
groove = ((zs % TILE) < (1.4 / S))[:, None] | ((xs % TILE) < (1.4 / S))[None, :]
col[groove] = col[groove] * 0.8 + np.array([236, 244, 248], np.float32) * 0.2       # fughe chiare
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


rect(-RW / 2, -0.3, RW / 2, 0.3)                          # riga centrale rossa larga (come nelle foto)
ring(0, 0, 4.5, 0.06)
for s in (-1, 1):
    rect(-RW / 2 + 1.4, s * 31 - 0.05, RW / 2 - 1.4, s * 31 + 0.05)
    a, b = P(-1.5, s * 31), P(1.5, s * 29.6)
    dr.rectangle([min(a[0], b[0]), min(a[1], b[1]), max(a[0], b[0]), max(a[1], b[1])], outline=255, width=px(0.06))
    for x in (-8.5, 8.5):
        ring(x, s * 21, 4.5, 0.06)
        rect(x - 0.3, s * 21 - 0.15, x + 0.3, s * 21 + 0.15)
        rect(x - 0.25, s * 8 - 0.12, x + 0.25, s * 8 + 0.12)
m = np.asarray(mask.filter(ImageFilter.GaussianBlur(1.0)).resize((W, H), Image.LANCZOS)).astype(np.float32)[..., None] / 255
col = col * (1 - m * 0.92) + np.array([222, 60, 50], np.float32) * m * 0.92
img = to_img(col).convert('RGBA')
sc = Image.new('RGBA', img.size, (0, 0, 0, 0))
sd = ImageDraw.Draw(sc)
for _ in range(1600):
    cx, cy = random.uniform(0, W), random.uniform(0, H)
    ln = random.uniform(30, 200); a0 = random.uniform(0, 360)
    sd.arc([cx - ln, cy - ln, cx + ln, cy + ln], a0, a0 + random.uniform(10, 50), fill=(60, 80, 96, random.randint(8, 16)), width=random.randint(1, 3))
img.alpha_composite(sc.filter(ImageFilter.GaussianBlur(1.0)))
save(img, 'rink_color.jpg', quality=90)
save(normal_from_height(n1 * 0.12 + (~groove) * 0.25, 1.0), 'rink_normal.jpg', quality=85)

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
    for _ in range(280):
        x, y = random.uniform(0, w), random.uniform(h * 0.4, h - 30)
        r = random.uniform(3, 9)
        sd.ellipse([x - r, y - r * 0.6, x + r, y + r * 0.6], fill=(40, 40, 44, random.randint(20, 55)))
    img.alpha_composite(sc.filter(ImageFilter.GaussianBlur(0.8)))
    return img


def club_panel(img, x0, y0, x1, y1):
    d = ImageDraw.Draw(img)
    d.rectangle([x0, y0, x1, y1], fill=NAVY + (255,))
    d.rectangle([x0, y1 - 12, x1, y1], fill=YELLOW + (255,))
    h = y1 - y0
    img.alpha_composite(devil_badge(int(h * 0.9)), (x0 + 8, y0 + int(h * 0.03)))
    paste_fit(img, text_layer('DEVILS ZLÍN', 'ariblk.ttf', WHITE, spacing=4), (x0 + int(h * 1.0) + 16, y0 + 14, x1 - 20, y0 + h * 0.6), 'left')
    paste_fit(img, text_layer('IHC • INLINE HOKEJ', 'arialbd.ttf', YELLOW, spacing=4), (x0 + int(h * 1.0) + 16, y0 + h * 0.64, x1 - 20, y1 - 20), 'left')


def badge_panel(img, x0, y0, x1, y1):
    h = y1 - y0
    b = devil_badge(int(h * 0.96))
    img.alpha_composite(b, ((x0 + x1 - b.width) // 2, y0 + 2))


def text_panel(txt, fontfile, fg, bg, sub=None, subcol=None):
    def fn(img, x0, y0, x1, y1):
        d = ImageDraw.Draw(img)
        d.rectangle([x0, y0, x1, y1], fill=bg + (255,))
        h = y1 - y0
        paste_fit(img, text_layer(txt, fontfile, fg, spacing=4), (x0 + 24, y0 + 10, x1 - 24, y0 + h * (0.6 if sub else 0.9)))
        if sub:
            paste_fit(img, text_layer(sub, 'arialbd.ttf', subcol or fg, spacing=4), (x0 + 40, y0 + h * 0.66, x1 - 40, y1 - 10))
    return fn


CITY = text_panel('zlín.', 'ariblk.ttf', (30, 30, 34), WHITE, 'MĚSTO ZLÍN', (110, 112, 118))
KRAJ = text_panel('ZLÍNSKÝ KRAJ', 'ariblk.ttf', NAVY, WHITE, 'KRAJ BEZ HRANIC', (110, 112, 118))
LEAGUE = text_panel('EXTRALIGA', 'ariblk.ttf', WHITE, RED, 'INLINE HOKEJ • ČESKÁ REPUBLIKA', WHITE)
ARENA = text_panel('PSG ARÉNA', 'ariblk.ttf', NAVY, YELLOW, 'ZIMNÍ STADION ZLÍN', NAVY)
save(board_strip([(0.4, 3.6, club_panel), (4.4, 2.6, CITY), (7.6, 3.2, LEAGUE), (11.4, 3.2, KRAJ), (15.2, 2.4, badge_panel)]), 'boards_a.jpg')
save(board_strip([(0.5, 3.2, ARENA), (4.2, 3.6, club_panel), (8.4, 2.4, badge_panel), (11.4, 3.0, CITY), (15.0, 3.0, LEAGUE)]), 'boards_b.jpg')
save(board_strip([(0.4, 3.0, LEAGUE), (4.0, 2.4, badge_panel), (7.0, 3.8, club_panel), (11.4, 3.2, KRAJ), (15.2, 3.0, ARENA)]), 'boards_center.jpg')
save(board_strip([], 1024, 256), 'boards_corner.jpg')

# ================================================================== 3. EDIFICIO
print('edificio')
# legno lamellare delle travi curve (texture 4 x 1 m): lamelle sottili arancio-miele
W, H = 512, 128
gl = np.zeros((H, W, 3), np.float32) + np.array([196, 124, 58], np.float32)
gl += ((fft_noise(H, W, beta=1.6, sx=6.0) - 0.5) * 30)[..., None]
lam = (np.arange(H) % 12 < 1)[:, None, None]
gl = np.where(lam, gl * 0.82, gl)
save(to_img(gl).filter(ImageFilter.GaussianBlur(0.5)), 'glulam.jpg')
# soffitto in perline di legno (texture 4 x 4 m): doghe da 12 cm lungo la sala, toni caldi
W = H = 512
pl = np.zeros((H, W, 3), np.float32) + np.array([206, 136, 70], np.float32)
pl += ((fft_noise(H, W, beta=1.5, sx=8.0) - 0.5) * 34)[..., None]
rr = np.random.default_rng(5)
board = (np.arange(W) // 16)
pl += (rr.normal(0, 10, board.max() + 1)[board])[None, :, None]
pl *= (1 - 0.25 * ((np.arange(W) % 16) < 1))[None, :, None]
save(to_img(pl).filter(ImageFilter.GaussianBlur(0.4)), 'planks.jpg')
# parete bianca con la fila di finestre sugli alberi (texture 8 x 3 m)
W, H = 1024, 384
wi = Image.new('RGB', (W, H), (232, 232, 228))
wd = ImageDraw.Draw(wi)
for i in range(4):
    x0 = i * 256 + 30
    for y in range(60, 330):
        t = (y - 60) / 270
        wd.line([(x0, y), (x0 + 196, y)], fill=(int(96 + 40 * t), int(134 + 30 * t), int(82 + 20 * t)))   # alberi fuori
    for k in range(40):                                                    # chiome più chiare
        cx, cy = x0 + random.uniform(0, 196), random.uniform(60, 300)
        r = random.uniform(8, 22)
        wd.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(random.randint(110, 160), random.randint(150, 190), random.randint(90, 120)))
    wd.rectangle([x0, 60, x0 + 196, 330], outline=(240, 240, 238), width=8)
    wd.line([(x0 + 98, 60), (x0 + 98, 330)], fill=(240, 240, 238), width=6)
save(wi.filter(ImageFilter.GaussianBlur(0.6)), 'windows.jpg')
# fondale fuori dalla vetrata della testata (texture 200 x 45 m): cielo chiaro, collina e bosco fitto come nelle foto
W, H = 2048, 512
yy = np.linspace(0, 1, H)[:, None, None]
sky = np.array([196, 218, 236], np.float32) * (1 - yy) + np.array([226, 234, 238], np.float32) * yy
img = to_img(sky + np.zeros((H, W, 3), np.float32))
d = ImageDraw.Draw(img)
rr = random.Random(12)
# collina boscosa sullo sfondo, più chiara (foschia), poi gli alberi vicini più scuri
for layer, (y0, col0, n, rmin, rmax) in enumerate(((200, (118, 146, 120), 260, 18, 40), (260, (64, 98, 62), 320, 22, 54), (330, (40, 70, 42), 260, 26, 70))):
    d.rectangle([0, y0 + 40, W, H], fill=col0)
    for _ in range(n):
        cx, cy = rr.uniform(-40, W + 40), rr.uniform(y0, y0 + 90)
        r = rr.uniform(rmin, rmax)
        k = rr.uniform(0.82, 1.18)                                          # solo più chiaro o più scuro: stessa tinta
        c = tuple(max(0, min(255, int(v * k))) for v in col0)
        d.ellipse([cx - r, cy - r * 1.25, cx + r, cy + r * 1.1], fill=c)
save(img.filter(ImageFilter.GaussianBlur(1.2)), 'outside.jpg')
# parete gialla degli spogliatoi (texture 8 x 4 m): intonaco giallo e zoccolo grigio
W, H = 1024, 512
yw = np.zeros((H, W, 3), np.float32) + np.array([236, 196, 40], np.float32)
yw += ((fft_noise(H, W, beta=2.2) - 0.5) * 14)[..., None]
yw[-40:] = np.array([120, 120, 118], np.float32)
save(to_img(yw), 'wall_yellow.jpg')
# porte degli spogliatoi con le scritte
for name, label, sub in (('door_home.jpg', 'DOMÁCÍ', 'HOME'), ('door_away.jpg', 'HOSTÉ', 'GUEST')):
    dimg = Image.new('RGBA', (300, 360), (196, 198, 200, 255))
    dd = ImageDraw.Draw(dimg)
    dd.rectangle([0, 0, 299, 359], outline=(120, 122, 126, 255), width=10)
    dd.line([(150, 10), (150, 350)], fill=(130, 132, 136, 255), width=5)
    sign = Image.new('RGBA', (170, 70), (250, 250, 248, 255))
    paste_fit(sign, text_layer(label, 'arialbd.ttf', (30, 30, 34)), (8, 4, 162, 40))
    paste_fit(sign, text_layer(sub, 'arial.ttf', (90, 90, 96)), (30, 42, 140, 66))
    dimg.alpha_composite(sign, (65, 40))
    save(dimg, name)
# condotto dell'aria argentato spiralato (texture 2 m x giro)
W, H = 512, 128
du = np.zeros((H, W, 3), np.float32) + np.array([196, 200, 204], np.float32)
du += ((fft_noise(H, W, beta=1.4) - 0.5) * 18)[..., None]
img = to_img(du)
d = ImageDraw.Draw(img)
for x in range(-H, W, 48):
    d.line([(x, H), (x + H, 0)], fill=(146, 150, 154), width=4)
save(img, 'duct.jpg')

# ================================================================== 4. STRISCIONE del club
print('striscioni')
b = Image.new('RGBA', (1400, 800), NAVY + (255,))
bd = ImageDraw.Draw(b)
bd.rectangle([0, 690, 1400, 800], fill=YELLOW + (255,))
b.alpha_composite(devil_badge(600), (60, 50))
paste_fit(b, text_layer('DEVILS', 'ariblk.ttf', YELLOW, spacing=6), (720, 170, 1340, 360), 'left')
paste_fit(b, text_layer('ZLÍN', 'ariblk.ttf', WHITE, spacing=6), (720, 390, 1340, 590), 'left')
paste_fit(b, text_layer('IHC DEVILS ZLÍN • INLINE HOKEJ', 'arialbd.ttf', NAVY, spacing=6), (240, 710, 1160, 780))
save(banner_finish(b), 'banner_club.jpg', quality=86)
print('fatto')
