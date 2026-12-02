"""Genera le texture dello Zimní stadion Beroun (IHC Berounští Medvědi, Repubblica Ceca) in assets/textures/beroun/.
Uso (dalla cartella del progetto): python tools/generate_beroun_textures.py .
Richiede numpy e Pillow; usa i font di Windows (C:/Windows/Fonts).
Riferimento: assets/arenas/beroun.jpg e le foto dell'impianto: ex stadio del ghiaccio con la copertura ad arco sulle
grandi travi reticolari color ocra e il sottotetto blu scuro pieno di plafoniere LED; pavimento a piastrelle modulari
grigio chiaro a scacchi con la zona centrale azzurra bordata di bianco, cerchi e righe rosse e l'area del portiere rossa
piena; balaustre bianche col piede giallo; tribune ai due lati lunghi con le panche di legno (settori marroni e verdi);
finestre a nastro in alto sui lati lunghi; sulle testate il blocco degli uffici chiaro con le finestre e l'orologio
rosso. Nei cartelloni solo club, città e lega: niente marchi commerciali.
"""
import sys, os, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from texture_common import fft_noise, normal_from_height, to_img, text_layer, paste_fit, banner_finish

ROOT = sys.argv[1]
OUT = os.path.join(ROOT, 'assets', 'textures', 'beroun')
os.makedirs(OUT, exist_ok=True)
random.seed(42020)
LOGO = Image.open(os.path.join(ROOT, 'assets', 'logos', 'beroun.png')).convert('RGBA')
LOGO = LOGO.crop(LOGO.getbbox()).resize((640, 640), Image.LANCZOS)
RED, NAVY, WHITE, YELLOW, BLUE = (214, 38, 46), (28, 42, 94), (255, 255, 255), (238, 196, 36), (52, 128, 214)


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


# ================================================================== 1. PISTA: piastrelle grigie a scacchi, zona centrale azzurra
print('pista')
RW, RL = 36.0, 72.0
W, H = 2048, 4096
S = W / RW
n1 = resized_noise(512, 256, 2.0, H, W)
TILE = 0.30
xs, zs = np.arange(W) / S, np.arange(H) / S
tx, tz = (xs / TILE).astype(int), (zs / TILE).astype(int)
checker = ((tx[None, :] + tz[:, None]) % 2).astype(np.float32)
blue = (np.abs(zs - RL / 2) < 13.0)[:, None] & np.ones((1, W), bool)         # zona centrale azzurra (26 m)
grey = np.array([196, 199, 202], np.float32)
col = np.zeros((H, W, 3), np.float32) + grey
col += (checker * 9)[..., None]                                            # piastrelle chiare e scure alternate
col[blue] = np.array([70, 140, 222], np.float32) + (checker[blue] * 8)[..., None]
col += ((n1 - 0.5) * 10)[..., None]
# ogni piastrella ha la sua sfumatura; fughe sottili fra le piastrelle e piccole bugne in rilievo
tone = np.random.default_rng(7).normal(0, 3.5, (tz.max() + 2, tx.max() + 2))
col += tone[tz[:, None], tx[None, :]][..., None]
fx = ((xs % TILE) < (1.3 / S))
fz = ((zs % TILE) < (1.3 / S))
groove = fz[:, None] | fx[None, :]
col[groove] *= 0.84
bump = (np.sin((xs % TILE) / TILE * np.pi * 6)[None, :] * np.sin((zs % TILE) / TILE * np.pi * 6)[:, None])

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


# bordo bianco della zona azzurra, cerchio centrale bianco, punto rosso e riga centrale sottile
for s in (-1, 1):
    rect('white', -RW / 2, s * 13 - 0.05, RW / 2, s * 13 + 0.05)
ring('white', 0, 0, 4.5, 0.07)
rect('red', -RW / 2, -0.06, RW / 2, 0.06)
ring('red', 0, 0, 0.3, 0.3)
for s in (-1, 1):
    rect('red', -RW / 2 + 1.4, s * 31 - 0.05, RW / 2 - 1.4, s * 31 + 0.05)            # linea di porta
    rect('red', -1.5, s * 29.5 if s > 0 else s * 31, 1.5, s * 31 if s > 0 else s * 29.5)   # area del portiere piena
    for x in (-8.5, 8.5):
        ring('red', x, s * 21, 4.5, 0.07)                                              # cerchi d'ingaggio
        rect('red', x - 0.3, s * 21 - 0.3, x + 0.3, s * 21 + 0.3)
        rect('red', x - 0.25, s * 9 - 0.2, x + 0.25, s * 9 + 0.2)                      # punti in zona neutra
cols = {'white': (244, 246, 248), 'red': (210, 44, 46)}
for k, a in (('white', 0.92), ('red', 0.92)):
    m = np.asarray(masks[k].filter(ImageFilter.GaussianBlur(1.0)).resize((W, H), Image.LANCZOS)).astype(np.float32)[..., None] / 255
    col = col * (1 - m * a) + np.array(cols[k], np.float32) * m * a
img = to_img(col).convert('RGBA')
sc = Image.new('RGBA', img.size, (0, 0, 0, 0))
sd = ImageDraw.Draw(sc)
for _ in range(1800):                                     # segni delle ruote
    cx, cy = random.uniform(0, W), random.uniform(0, H)
    ln = random.uniform(30, 200); a0 = random.uniform(0, 360)
    sd.arc([cx - ln, cy - ln, cx + ln, cy + ln], a0, a0 + random.uniform(10, 50), fill=(60, 62, 66, random.randint(8, 18)), width=random.randint(1, 3))
img.alpha_composite(sc.filter(ImageFilter.GaussianBlur(1.0)))
save(img.convert('RGB'), 'rink_color.jpg', quality=90)
save(normal_from_height(n1 * 0.12 + (~groove) * 0.25 + bump * 0.04, 1.0), 'rink_normal.jpg', quality=85)

# ================================================================== 2. BALAUSTRE bianche col piede giallo, cartelloni
print('balaustre')


def board_strip(panels, w=4096, h=256):
    n = resized_noise(64, 512, 1.8, h, w)
    arr = np.zeros((h, w, 3), np.float32) + np.array([240, 240, 236], np.float32)
    arr += ((n - 0.5) * 8)[..., None]
    img = to_img(arr).convert('RGBA')
    d = ImageDraw.Draw(img)
    pxm = w / 18.5
    for xm in np.arange(0, 18.5, 2.0):
        x = int(xm * pxm)
        d.rectangle([x - 2, 0, x + 2, h], fill=(210, 210, 206, 255))
    d.rectangle([0, h - 30, w, h], fill=YELLOW + (255,))                 # piede giallo, come nelle foto
    for xm, wm, fn in panels:
        fn(img, int(xm * pxm), 14, int((xm + wm) * pxm), h - 40)
    sc = Image.new('RGBA', img.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(sc)
    for _ in range(260):                                                 # segni dei dischi
        x, y = random.uniform(0, w), random.uniform(h * 0.4, h - 30)
        r = random.uniform(3, 9)
        sd.ellipse([x - r, y - r * 0.6, x + r, y + r * 0.6], fill=(40, 40, 44, random.randint(20, 55)))
    img.alpha_composite(sc.filter(ImageFilter.GaussianBlur(0.8)))
    return img


def logo_panel(img, x0, y0, x1, y1):
    paste_fit(img, LOGO, (x0 + 6, y0 + 4, x1 - 6, y1 - 4))


def club_panel(img, x0, y0, x1, y1):
    d = ImageDraw.Draw(img)
    d.rectangle([x0, y0, x1, y1], fill=NAVY + (255,))
    d.rectangle([x0, y1 - 12, x1, y1], fill=RED + (255,))
    h = y1 - y0
    paste_fit(img, LOGO, (x0 + 10, y0 + 6, x0 + int(h * 0.95), y1 - 16))
    paste_fit(img, text_layer('BEROUNŠTÍ MEDVĚDI', 'ariblk.ttf', WHITE, spacing=4), (x0 + int(h * 1.0) + 16, y0 + 14, x1 - 20, y0 + h * 0.6), 'left')
    paste_fit(img, text_layer('IHC BEROUN • INLINE HOKEJ', 'arialbd.ttf', (250, 210, 214), spacing=4), (x0 + int(h * 1.0) + 16, y0 + h * 0.64, x1 - 20, y1 - 20), 'left')


def text_panel(txt, fontfile, fg, bg, sub=None, subcol=None):
    def fn(img, x0, y0, x1, y1):
        d = ImageDraw.Draw(img)
        d.rectangle([x0, y0, x1, y1], fill=bg + (255,))
        h = y1 - y0
        paste_fit(img, text_layer(txt, fontfile, fg, spacing=4), (x0 + 24, y0 + 10, x1 - 24, y0 + h * (0.6 if sub else 0.9)))
        if sub:
            paste_fit(img, text_layer(sub, 'arialbd.ttf', subcol or fg, spacing=4), (x0 + 40, y0 + h * 0.66, x1 - 40, y1 - 10))
    return fn


CITY = text_panel('BEROUN', 'georgiab.ttf', NAVY, WHITE, 'KRÁLOVSKÉ MĚSTO', (120, 120, 126))
LEAGUE = text_panel('EXTRALIGA', 'ariblk.ttf', WHITE, RED, 'INLINE HOKEJ • ČESKÁ REPUBLIKA', WHITE)
STADIUM = text_panel('ZIMNÍ STADION', 'ariblk.ttf', NAVY, WHITE, 'BEROUN', RED)
GO = text_panel('DO TOHO MEDVĚDI!', 'ariblk.ttf', RED, WHITE)
save(board_strip([(0.4, 3.4, club_panel), (4.2, 2.6, CITY), (7.4, 3.2, LEAGUE), (11.2, 3.0, STADIUM), (14.8, 2.4, logo_panel)]), 'boards_a.jpg')
save(board_strip([(0.5, 3.4, GO), (4.4, 3.4, club_panel), (8.4, 2.4, logo_panel), (11.4, 3.0, CITY), (15.0, 3.0, LEAGUE)]), 'boards_b.jpg')
save(board_strip([(0.4, 3.0, LEAGUE), (4.0, 2.4, logo_panel), (7.0, 3.8, club_panel), (11.4, 3.0, STADIUM), (15.0, 3.0, GO)]), 'boards_center.jpg')
save(board_strip([], 1024, 256), 'boards_corner.jpg')

# ================================================================== 3. EDIFICIO
print('edificio')
# sottotetto in lamiera grecata blu scuro (texture 4 x 4 m)
W = H = 512
rf = np.zeros((H, W, 3), np.float32) + np.array([30, 40, 62], np.float32)
rf += ((fft_noise(H, W, beta=2.2) - 0.5) * 10)[..., None]
u = np.arange(W) / W
rib = ((u * 16) % 1.0)
rf *= (1 + 0.22 * (rib < 0.35) - 0.12 * ((rib > 0.5) & (rib < 0.6)))[None, :, None]
img = to_img(rf)
d = ImageDraw.Draw(img)
for y in (0, H // 2):
    d.line([(0, y), (W, y)], fill=(18, 24, 38), width=4)
save(img.filter(ImageFilter.GaussianBlur(0.5)), 'roof.jpg')
# parete alta dietro le tribune: pannelli scuri (texture 4 x 4 m)
W = H = 512
pw = np.zeros((H, W, 3), np.float32) + np.array([52, 54, 58], np.float32)
pw += ((fft_noise(H, W, beta=2.4) - 0.5) * 8)[..., None]
pw *= (1 - 0.15 * (((np.arange(W) / W * 4) % 1.0) < 0.02))[None, :, None]
save(to_img(pw), 'wall_dark.jpg')
# finestre a nastro in alto sui lati lunghi (texture 8 m x 2 m): vetri chiari coi montanti
W, H = 1024, 256
fw = Image.new('RGB', (W, H), (60, 62, 66))
fd = ImageDraw.Draw(fw)
for i in range(8):
    x0, x1 = i * W // 8 + 6, (i + 1) * W // 8 - 6
    for y in range(14, H - 14):
        t = y / H
        fd.line([(x0, y), (x1, y)], fill=(int(214 + 24 * t), int(224 + 18 * t), int(232 + 10 * t)))
    fd.line([(x0, H // 2), (x1, H // 2)], fill=(70, 72, 76), width=5)
save(fw.filter(ImageFilter.GaussianBlur(0.6)), 'windows.jpg')
# testata: blocco degli uffici chiaro con due piani di finestre (texture 24 x 8 m)
W, H = 1536, 512
of = np.zeros((H, W, 3), np.float32) + np.array([214, 210, 200], np.float32)
of += ((fft_noise(H, W, beta=2.4) - 0.5) * 10)[..., None]
img = to_img(of)
d = ImageDraw.Draw(img)
pxm = W / 24
for fl, y0 in ((0, 0.9), (1, 4.6)):
    for k in range(10):
        x = 1.0 + k * 2.3
        if fl == 0 and 9.5 < x < 14.5:
            continue                                                     # ingresso al piano terra
        xa, ya = int(x * pxm), int((8 - y0 - 1.8) * pxm)
        d.rectangle([xa, ya, xa + int(1.6 * pxm), ya + int(1.8 * pxm)], fill=(70, 86, 104))
        d.rectangle([xa, ya, xa + int(1.6 * pxm), ya + int(1.8 * pxm)], outline=(236, 236, 232), width=6)
        d.line([(xa + int(0.8 * pxm), ya), (xa + int(0.8 * pxm), ya + int(1.8 * pxm))], fill=(236, 236, 232), width=4)
d.rectangle([int(10.4 * pxm), int(5.2 * pxm), int(13.6 * pxm), H], fill=(90, 96, 104))   # portone
d.line([(0, int(4.2 * pxm)), (W, int(4.2 * pxm))], fill=(176, 172, 162), width=8)
save(img.filter(ImageFilter.GaussianBlur(0.5)), 'office.jpg')
# insegna a LED rossa sulla testata (come l'orologio della foto): scritta del club
b = Image.new('RGBA', (512, 128), (16, 12, 12, 255))
paste_fit(b, text_layer('MEDVĚDI', 'ariblk.ttf', (255, 52, 40), spacing=8), (16, 14, 496, 114))
save(b.filter(ImageFilter.GaussianBlur(0.8)), 'led_sign.jpg')
# fronte delle tribune: muretto grigio con il corrimano (texture 4 x 1 m)
W, H = 512, 128
fr = np.zeros((H, W, 3), np.float32) + np.array([150, 152, 154], np.float32)
fr += ((fft_noise(H, W, beta=2.0) - 0.5) * 12)[..., None]
save(to_img(fr), 'stand_front.jpg')

# ================================================================== 4. STRISCIONI
print('striscioni')
b = Image.new('RGBA', (1400, 800), NAVY + (255,))
bd = ImageDraw.Draw(b)
bd.rectangle([0, 680, 1400, 800], fill=RED + (255,))
paste_fit(b, LOGO, (60, 60, 660, 660))
paste_fit(b, text_layer('BEROUNŠTÍ', 'ariblk.ttf', WHITE, spacing=6), (700, 150, 1340, 330), 'left')
paste_fit(b, text_layer('MEDVĚDI', 'ariblk.ttf', (250, 70, 76), spacing=6), (700, 360, 1340, 560), 'left')
paste_fit(b, text_layer('IHC BEROUN', 'arialbd.ttf', WHITE, spacing=8), (300, 700, 1100, 780))
save(banner_finish(b), 'banner_club.jpg', quality=86)
# striscione verde della lega appeso sotto il tetto (come quello verde nella foto, senza sponsor)
b = Image.new('RGBA', (1000, 700), (32, 132, 70, 255))
bd = ImageDraw.Draw(b)
bd.rectangle([30, 30, 970, 670], outline=WHITE + (255,), width=10)
paste_fit(b, text_layer('EXTRALIGA', 'ariblk.ttf', WHITE, spacing=6), (90, 160, 910, 360))
paste_fit(b, text_layer('INLINE HOKEJE', 'arialbd.ttf', (226, 244, 230), spacing=6), (150, 400, 850, 520))
save(banner_finish(b), 'banner_league.jpg', quality=86)
print('fatto')
