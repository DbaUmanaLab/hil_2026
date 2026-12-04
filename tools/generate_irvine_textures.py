"""Genera le texture di The Rinks - Irvine Inline (Irvine, California), casa della nazionale USA, in assets/textures/irvine/.
Uso (dalla cartella del progetto): python tools/generate_irvine_textures.py .
Richiede numpy e Pillow; usa i font di Windows (C:/Windows/Fonts).
Riferimento: assets/arenas/irvine*.jpg (padiglione aperto sui lati coi portali in acciaio nero, tetto con l'intradosso
bianco e le lampade lineari, reti nere attorno alla pista, pavimento di piastrelle chiare con le linee rosse,
balaustre bianche, vetro sul lato del pubblico e gradinate in alluminio).
Gli striscioni dei giocatori e le pubblicità sono generici, senza marchi o persone reali.
"""
import sys, os, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from texture_common import fft_noise, normal_from_height, to_img, text_layer, paste_fit, banner_finish

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
OUT = os.path.join(ROOT, 'assets', 'textures', 'irvine')
os.makedirs(OUT, exist_ok=True)
random.seed(1984)
LOGO = Image.open(os.path.join(ROOT, 'assets', 'logos', 'usa.png')).convert('RGBA')
LOGO = LOGO.crop(LOGO.getbbox())
NAVY, RED, WHITE, MAROON, GOLD = (28, 37, 84), (200, 16, 46), (255, 255, 255), (112, 28, 44), (232, 172, 40)


def save(img, name, quality=88):
    path = os.path.join(OUT, name)
    img.convert('RGB').save(path, quality=quality, optimize=True, progressive=True)
    print('  ', name, img.size, os.path.getsize(path) // 1024, 'KB')


def resized_noise(h, w, beta, H, W):
    n = fft_noise(h, w, beta=beta)
    return np.asarray(Image.fromarray((n * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)).astype(np.float32) / 255


# ================================================================== 1. PISTA: piastrelle chiare (grigio-azzurro), linee rosse
print('pista')
RW, RL = 36.0, 72.0
W, H = 2048, 4096
S = W / RW
n1 = resized_noise(512, 256, 2.0, H, W)
n2 = resized_noise(128, 64, 2.6, H, W)
col = np.zeros((H, W, 3), np.float32) + np.array([206, 216, 224], np.float32)
col += ((n1 - 0.5) * 9)[..., None]
col += ((n2 - 0.5) * 10)[..., None]
X = (np.arange(W)[None, :] + 0.5) / S - RW / 2
Z = (np.arange(H)[:, None] + 0.5) / S - RL / 2
TILE = 0.30                                               # piastrelle grandi, fughe ben visibili (come nelle foto)
grid = np.broadcast_to((((X + RW / 2) / TILE) % 1.0) < 0.045, (H, W)) | np.broadcast_to((((Z + RL / 2) / TILE) % 1.0) < 0.045, (H, W))
col[grid] *= 0.88
# ogni piastrella con una sfumatura sua (posate a mano)
ti = np.floor((X + RW / 2) / TILE).astype(int), np.floor((Z + RL / 2) / TILE).astype(int)
tone = (np.sin(ti[0] * 12.9898 + ti[1] * 78.233) * 43758.5453) % 1.0
col *= (0.97 + tone * 0.05)[..., None]

SS = 2
masks = {k: Image.new('L', (W * SS, H * SS), 0) for k in ('red', 'blue')}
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


rect('red', -RW / 2, -0.15, RW / 2, 0.15)
ring('red', 0, 0, 4.5, 0.07)
disc('red', 0, 0, 0.2)
for sgn in (-1, 1):
    rect('red', -RW / 2 + 1.5, sgn * 31 - 0.05, RW / 2 - 1.5, sgn * 31 + 0.05)
    c = P(0, sgn * 31); R = 1.8 * S * SS
    draws['red'].arc([c[0] - R, c[1] - R, c[0] + R, c[1] + R], 180 if sgn > 0 else 0, 360 if sgn > 0 else 180, fill=255, width=int(0.07 * S * SS))
    for x in (-8.5, 8.5):
        ring('red', x, sgn * 21, 4.5, 0.06)
        disc('red', x, sgn * 21, 0.3)
        for dz in (-0.9, 0.9):                            # trattini d'ingaggio
            rect('red', x - 4.5 - 0.6, sgn * 21 + dz - 0.04, x - 4.5, sgn * 21 + dz + 0.04)
            rect('red', x + 4.5, sgn * 21 + dz - 0.04, x + 4.5 + 0.6, sgn * 21 + dz + 0.04)
    # linea blu tratteggiata davanti alla zona (come nella foto della porta)
    for i in range(int(RW / 1.2)):
        x0 = -RW / 2 + 0.4 + i * 1.2
        rect('blue', x0, sgn * 24 - 0.06, x0 + 0.85, sgn * 24 + 0.06)
    for x in (-6, 6):
        disc('red', x, sgn * 6, 0.25)

cols = {'red': (196, 40, 44), 'blue': (34, 58, 130)}
for k, a in (('blue', 0.85), ('red', 0.9)):
    m = np.asarray(masks[k].filter(ImageFilter.GaussianBlur(0.8)).resize((W, H), Image.LANCZOS)).astype(np.float32)[..., None] / 255
    col = col * (1 - m * a) + np.array(cols[k], np.float32) * m * a
img = to_img(col).convert('RGBA')
sc = Image.new('RGBA', img.size, (0, 0, 0, 0))
sd = ImageDraw.Draw(sc)
for _ in range(1500):                                     # segni delle ruote
    px, py = random.uniform(0, W), random.uniform(0, H)
    ln = random.uniform(20, 160); a0 = random.uniform(0, 180)
    sd.arc([px - ln, py - ln, px + ln, py + ln], a0, a0 + random.uniform(10, 50), fill=(60, 70, 80, random.randint(6, 14)), width=random.randint(1, 3))
img.alpha_composite(sc.filter(ImageFilter.GaussianBlur(1.0)))
save(img.convert('RGB'), 'rink_color.jpg', quality=90)
save(normal_from_height(n1 * 0.25 + n2 * 0.15 - grid.astype(np.float32) * 0.45, 0.9), 'rink_normal.jpg', quality=85)

# ================================================================== 2. BALAUSTRE bianche con lo zoccolo bordeaux
print('balaustre')


def board_strip(w=4096, h=256, panels=()):
    n = resized_noise(64, 512, 1.8, h, w)
    arr = np.zeros((h, w, 3), np.float32) + np.array([240, 240, 238], np.float32)
    arr += ((n - 0.5) * 7)[..., None]
    img = to_img(arr).convert('RGBA')
    d = ImageDraw.Draw(img)
    pxm = w / 18.5
    for xm in np.arange(0, 18.5, 1.25):                   # pannelli stretti con le giunture (come nelle foto)
        x = int(xm * pxm)
        d.rectangle([x - 2, 0, x + 2, h], fill=(206, 206, 204, 255))
    d.rectangle([0, h - 34, w, h], fill=MAROON + (255,))     # zoccolo bordeaux
    for xm, wm, fn in panels:
        fn(img, int(xm * pxm), 24, int((xm + wm) * pxm), h - 48)
    sc = Image.new('RGBA', img.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(sc)
    for _ in range(260):
        x, y = random.uniform(0, w), random.uniform(h * 0.45, h - 34)
        r = random.uniform(3, 8)
        sd.ellipse([x - r, y - r * 0.6, x + r, y + r * 0.6], fill=(30, 30, 40, random.randint(14, 45)))
    img.alpha_composite(sc.filter(ImageFilter.GaussianBlur(0.8)))
    return img


def usa_panel(img, x0, y0, x1, y1):
    d = ImageDraw.Draw(img)
    d.rectangle([x0, y0, x1, y1], fill=NAVY + (255,))
    for i in range(5):
        d.rectangle([x1 - 120, y0 + i * (y1 - y0) / 5, x1, y0 + (i + 0.5) * (y1 - y0) / 5], fill=RED + (255,))
    h = y1 - y0
    paste_fit(img, LOGO, (x0 + 10, y0 + 8, x0 + 10 + h - 16, y1 - 8))
    paste_fit(img, text_layer('USA INLINE', 'ariblk.ttf', WHITE, spacing=6), (x0 + h + 6, y0 + 14, x1 - 140, y0 + h * 0.62), 'left')
    paste_fit(img, text_layer('NATIONAL TEAM', 'arialbd.ttf', (200, 210, 240), spacing=6), (x0 + h + 6, y0 + h * 0.66, x1 - 140, y1 - 10), 'left')


def irvine_panel(img, x0, y0, x1, y1):
    d = ImageDraw.Draw(img)
    d.rectangle([x0, y0, x1, y1], fill=WHITE + (255,), outline=MAROON + (255,), width=5)
    paste_fit(img, text_layer('IRVINE INLINE', 'ariblk.ttf', MAROON, spacing=6), (x0 + 24, y0 + 10, x1 - 24, y0 + (y1 - y0) * 0.62))
    paste_fit(img, text_layer('ORANGE COUNTY • CALIFORNIA', 'arialbd.ttf', (70, 70, 70), spacing=3), (x0 + 24, y0 + (y1 - y0) * 0.66, x1 - 24, y1 - 8))


def camp_panel(img, x0, y0, x1, y1):
    d = ImageDraw.Draw(img)
    d.rectangle([x0, y0, x1, y1], fill=(250, 196, 40, 255))
    paste_fit(img, text_layer('SUMMER CAMP', 'ariblk.ttf', (30, 30, 30), spacing=6), (x0 + 20, y0 + 10, x1 - 20, y0 + (y1 - y0) * 0.6))
    paste_fit(img, text_layer('INLINE HOCKEY • ALL AGES', 'arialbd.ttf', (60, 40, 10), spacing=3), (x0 + 20, y0 + (y1 - y0) * 0.64, x1 - 20, y1 - 8))


def puck_panel(img, x0, y0, x1, y1):
    d = ImageDraw.Draw(img)
    d.rectangle([x0, y0, x1, y1], fill=(24, 24, 28, 255))
    paste_fit(img, text_layer('WESTCOAST PUCKS', 'ariblk.ttf', (240, 120, 30), spacing=4), (x0 + 20, y0 + 10, x1 - 20, y0 + (y1 - y0) * 0.6))
    paste_fit(img, text_layer('THE OFFICIAL GAME PUCK', 'arialbd.ttf', WHITE, spacing=3), (x0 + 20, y0 + (y1 - y0) * 0.64, x1 - 20, y1 - 8))


save(board_strip(panels=[(2.5, 4.4, usa_panel), (11.0, 4.2, camp_panel)]), 'boards_a.jpg')
save(board_strip(panels=[(2.5, 4.2, irvine_panel), (11.0, 4.2, puck_panel)]), 'boards_b.jpg')
save(board_strip(panels=[(1.5, 4.4, usa_panel), (7.4, 4.2, irvine_panel), (13.2, 4.2, puck_panel)]), 'boards_center.jpg')
save(board_strip(1024, 256), 'boards_corner.jpg')

# ================================================================== 3. LAMIERA, INTRADOSSO DEL TETTO, ZOCCOLO
print('lamiere e tetto')
# lamiera grecata grigio chiaro (nervature verticali)
Wm, Hm = 512, 512
xx = np.arange(Wm)[None, :]
met = np.zeros((Hm, Wm, 3), np.float32) + np.array([198, 200, 200], np.float32)
met += (np.where((xx % 64) < 12, -26, 0) + np.where((xx % 64) == 12, 14, 0))[..., None]
met += ((fft_noise(Hm, Wm, beta=2.2) - 0.5) * 10)[..., None]
save(to_img(met), 'metal_wall.jpg')
# lamiera della testata opposta al bar: pannelli grigio chiaro a nervature orizzontali (tile di 3 m)
yy = np.arange(Hm)[:, None]
meth = np.zeros((Hm, Wm, 3), np.float32) + np.array([206, 208, 207], np.float32)
meth += (np.where((yy % 128) < 10, -30, 0) + np.where((yy % 128) == 10, 16, 0) + np.where((yy % 32) < 3, -7, 0))[..., None]
meth += ((fft_noise(Hm, Wm, beta=2.2) - 0.5) * 10)[..., None]
save(to_img(meth), 'metal_wall_h.jpg')
# intradosso del tetto: pannelli bianchi coibentati con le strisce scure dei giunti
roof = np.zeros((512, 512, 3), np.float32) + np.array([226, 230, 232], np.float32)
yy = np.arange(512)[:, None]
roof += np.where((yy % 128) < 6, -60, 0)[..., None]
roof += (np.sin(np.arange(512)[None, :] / 512 * np.pi * 2 * 16) * 5)[..., None]
roof += ((fft_noise(512, 512, beta=2.0) - 0.5) * 8)[..., None]
save(to_img(roof), 'roof_under.jpg')

# ================================================================== 4. STRISCIONI dei giocatori (sagome generiche)
print('striscioni')


def player_banner(name, bg_top, bg_bot, jersey, pose):
    w, h = 512, 1024
    b = Image.new('RGBA', (w, h))
    bd = ImageDraw.Draw(b)
    for y in range(h):
        u = y / h
        bd.line([(0, y), (w, y)], fill=tuple(int(bg_top[i] + (bg_bot[i] - bg_top[i]) * u) for i in range(3)) + (255,))
    # sagoma del giocatore in azione: casco, busto, braccia col bastone, gambe sui pattini
    cx, top = 256, 210
    sx = 1 if pose == 0 else -1
    dark = (18, 18, 22)
    bd.ellipse([cx - 52, top, cx + 52, top + 96], fill=dark)                                 # casco
    bd.polygon([(cx - 92, top + 110), (cx + 92, top + 110), (cx + 70, top + 380), (cx - 70, top + 380)], fill=jersey)   # maglia
    bd.rectangle([cx - 80, top + 300, cx + 80, top + 330], fill=WHITE)                       # fascia
    bd.line([(cx + sx * 70, top + 150), (cx + sx * 150, top + 330)], fill=jersey, width=46)   # braccia
    bd.line([(cx - sx * 70, top + 150), (cx + sx * 40, top + 320)], fill=jersey, width=46)
    bd.line([(cx + sx * 150, top + 330), (cx - sx * 120, top + 640)], fill=dark, width=16)   # bastone
    bd.line([(cx - sx * 120, top + 640), (cx - sx * 200, top + 650)], fill=dark, width=22)
    bd.polygon([(cx - 60, top + 380), (cx - 5, top + 380), (cx - 30, top + 600), (cx - 90, top + 600)], fill=dark)    # gambe
    bd.polygon([(cx + 5, top + 380), (cx + 60, top + 380), (cx + 100, top + 590), (cx + 40, top + 600)], fill=dark)
    for x0 in (cx - 110, cx + 30):                                                           # pattini in linea
        bd.rounded_rectangle([x0, top + 600, x0 + 90, top + 630], radius=8, fill=dark)
        for k in range(4):
            bd.ellipse([x0 + 4 + k * 22, top + 626, x0 + 22 + k * 22, top + 644], fill=(240, 200, 40))
    paste_fit(b, text_layer(name, 'ariblk.ttf', WHITE, spacing=6), (40, 900, 472, 990))
    return banner_finish(b)


save(player_banner('INLINE', (40, 44, 60), (10, 12, 18), RED, 0), 'banner_player_0.jpg', quality=86)
save(player_banner('HOCKEY', (60, 20, 30), (12, 8, 10), NAVY, 1), 'banner_player_1.jpg', quality=86)
save(player_banner('IRVINE', (20, 40, 70), (8, 12, 20), (230, 120, 30), 0), 'banner_player_2.jpg', quality=86)
u = Image.new('RGBA', (1024, 384), NAVY + (255,))
ud = ImageDraw.Draw(u)
for i in range(7):
    ud.rectangle([600, i * 384 / 7, 1024, (i + 0.5) * 384 / 7], fill=RED)
paste_fit(u, LOGO, (30, 30, 330, 354))
paste_fit(u, text_layer('USA INLINE', 'ariblk.ttf', WHITE, spacing=6), (360, 80, 980, 220), 'left')
paste_fit(u, text_layer('HOME OF THE NATIONAL TEAM', 'arialbd.ttf', (210, 220, 245), spacing=4), (360, 240, 980, 300), 'left')
save(banner_finish(u), 'banner_usa.jpg', quality=86)

# ================================================================== 5. DRAPPO dietro il bar (grigio antracite con l'emblema dorato)
# largo ~31 m (dalla nostra pista fino alla fine del negozio): l'emblema sta sopra l'edificio di servizio
print('drappo')
Wd, Hd = 4096, 1024
cloth = np.zeros((Hd, Wd, 3), np.float32) + np.array([44, 48, 52], np.float32)
xs = np.arange(Wd)[None, :]
cloth += (np.sin(xs / Wd * np.pi * 2 * 17) * 5 + np.sin(xs / Wd * np.pi * 2 * 43 + 1.3) * 2.5)[..., None]   # pieghe verticali
cloth += ((fft_noise(Hd, Wd, beta=2.4) - 0.5) * 7)[..., None]
dr = to_img(cloth).convert('RGBA')
dd = ImageDraw.Draw(dr)
cx, cy = int(Wd * 0.56), int(Hd * 0.42)
# emblema generico: disco dorato con il bordo bianco, ruote in linea e la scritta IRVINE INLINE
dd.ellipse([cx - 230, cy - 230, cx + 230, cy + 230], fill=(236, 236, 232, 255))
dd.ellipse([cx - 214, cy - 214, cx + 214, cy + 214], fill=(196, 146, 60, 255))
dd.ellipse([cx - 168, cy - 168, cx + 168, cy + 168], fill=(28, 30, 34, 255))
for k in range(4):
    x = cx - 105 + k * 70
    dd.ellipse([x - 26, cy + 40, x + 26, cy + 92], fill=(196, 146, 60, 255))
    dd.ellipse([x - 9, cy + 57, x + 9, cy + 75], fill=(28, 30, 34, 255))
dd.rounded_rectangle([cx - 140, cy + 12, cx + 140, cy + 34], radius=8, fill=(236, 236, 232, 255))
paste_fit(dr, text_layer('IRVINE', 'ariblk.ttf', (236, 236, 232), spacing=4), (cx - 118, cy - 112, cx + 118, cy - 18))
paste_fit(dr, text_layer('INLINE HOCKEY', 'arialbd.ttf', (196, 146, 60), spacing=6), (cx - 300, cy + 250, cx + 300, cy + 310))
save(dr, 'drape.jpg', quality=86)
print('fatto')
