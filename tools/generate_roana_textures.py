"""Genera le texture del PalaRobean di Roana (VI), casa della nazionale italiana, in assets/textures/roana/.
Uso (dalla cartella del progetto): python tools/generate_roana_textures.py .
Richiede numpy e Pillow; usa i font di Windows (C:/Windows/Fonts).
Riferimento: assets/arenas/roana.jpg (pista blu per l'in-line con la scritta ROANA '25 e la bandiera italiana),
roana_tribuna.jpg (gradinata con le panche di legno e i seggiolini gialli), roana_ghiaccio.jpg (la sala vista
dalla tribuna: copertura reticolare gialla, pareti color crema in basso e pannelli di legno con le bandiere in
alto, fascia di finestre sotto il tetto).
Le pubblicità sono di fantasia (territorio e nazionale), senza marchi reali.
"""
import sys, os, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from texture_common import fft_noise, normal_from_height, to_img, text_layer, paste_fit, banner_finish

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
OUT = os.path.join(ROOT, 'assets', 'textures', 'roana')
os.makedirs(OUT, exist_ok=True)
random.seed(2025)
LOGO = Image.open(os.path.join(ROOT, 'assets', 'logos', 'italia.png')).convert('RGBA')
LOGO = LOGO.crop(LOGO.getbbox())
BLUE, NAVY, WHITE, RED, GREEN = (31, 95, 209), (19, 48, 110), (255, 255, 255), (206, 43, 55), (0, 140, 69)
YEL = (246, 204, 22)


def save(img, name, quality=88):
    path = os.path.join(OUT, name)
    img.convert('RGB').save(path, quality=quality, optimize=True, progressive=True)
    print('  ', name, img.size, os.path.getsize(path) // 1024, 'KB')


def resized_noise(h, w, beta, H, W):
    n = fft_noise(h, w, beta=beta)
    return np.asarray(Image.fromarray((n * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)).astype(np.float32) / 255


# ================================================================== 1. PISTA: piastrelle azzurre per l'in-line
print('pista')
RW, RL = 36.0, 72.0
W, H = 2048, 4096
S = W / RW
n1 = resized_noise(512, 256, 2.0, H, W)
n2 = resized_noise(128, 64, 2.6, H, W)
col = np.zeros((H, W, 3), np.float32) + np.array([86, 168, 222], np.float32)
col += ((n1 - 0.5) * 10)[..., None]
col += ((n2 - 0.5) * 12)[..., None]
X = (np.arange(W)[None, :] + 0.5) / S - RW / 2
Z = (np.arange(H)[:, None] + 0.5) / S - RL / 2
grid = np.broadcast_to((((X + RW / 2) / 0.25) % 1.0) < 0.05, (H, W)) | np.broadcast_to((((Z + RL / 2) / 0.25) % 1.0) < 0.05, (H, W))
col[grid] *= 0.93

SS = 2
masks = {k: Image.new('L', (W * SS, H * SS), 0) for k in ('red', 'white', 'green', 'crease')}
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


# linee dell'hockey in-line: linea centrale larga, cerchio sottile, linee di porta, aree e punti d'ingaggio
rect('red', -RW / 2, -0.15, RW / 2, 0.15)
ring('red', 0, 0, 4.5, 0.06)
disc('red', 0, 0, 0.18)
for sgn in (-1, 1):
    rect('red', -RW / 2 + 1.6, sgn * 31 - 0.05, RW / 2 - 1.6, sgn * 31 + 0.05)
    c = P(0, sgn * 31); R = 1.8 * S * SS
    draws['crease'].pieslice([c[0] - R, c[1] - R, c[0] + R, c[1] + R], 180 if sgn > 0 else 0, 360 if sgn > 0 else 180, fill=255)
    draws['red'].arc([c[0] - R, c[1] - R, c[0] + R, c[1] + R], 180 if sgn > 0 else 0, 360 if sgn > 0 else 180, fill=255, width=int(0.06 * S * SS))
    for x in (-8.5, 8.5):
        ring('red', x, sgn * 21, 4.5, 0.05)
        disc('red', x, sgn * 21, 0.3)
# bandiera italiana in fondo alla linea centrale, verso la balaustra del lato panchine (+x): verde verso -z
for i, k in enumerate(('green', 'white', 'red')):
    rect(k, 13.4, -1.8 + i * 1.2, 15.6, -0.6 + i * 1.2)

# scritta ROANA '25 a "pixel" grandi quanto le piastrelle (come nella foto): ogni pixel è una piastrella da 25 cm,
# leggibile dalla tribuna (lato -x): righe lungo z, la parte alta delle lettere verso +x
def pixel_text(txt, rows):
    f = ImageFont.truetype('C:/Windows/Fonts/ariblk.ttf', rows * 4)
    probe = Image.new('L', (rows * 4 * len(txt), rows * 6), 0)
    ImageDraw.Draw(probe).text((0, 0), txt, font=f, fill=255)
    probe = probe.crop(probe.getbbox())
    small = probe.resize((max(1, round(probe.width * rows / probe.height)), rows), Image.BOX)
    return small.point(lambda v: 255 if v > 110 else 0)


def place_pixels(img, x_top, z_center):
    """img: righe = altezza delle lettere (8 piastrelle), colonne = lunghezza del testo; ruotato per la tribuna"""
    w, h = img.size
    for j in range(h):
        for i in range(w):
            if img.getpixel((i, j)):
                x = x_top - j * 0.25                      # dall'alto delle lettere (verso +x) in giù
                z = z_center - w * 0.125 + i * 0.25
                rect('red', x - 0.25 + 0.015, z + 0.015, x - 0.015, z + 0.25 - 0.015)


place_pixels(pixel_text('ROANA', 8), -5.4, 0.0)
place_pixels(pixel_text("'25", 8), -8.2, 0.0)

cols = {'red': (214, 48, 52), 'white': (244, 246, 246), 'green': (0, 140, 69), 'crease': (60, 120, 200)}
for k, a in (('crease', 0.55), ('green', 0.95), ('white', 0.9), ('red', 0.92)):
    m = np.asarray(masks[k].filter(ImageFilter.GaussianBlur(0.8)).resize((W, H), Image.LANCZOS)).astype(np.float32)[..., None] / 255
    col = col * (1 - m * a) + np.array(cols[k], np.float32) * m * a

img = to_img(col).convert('RGBA')
sc = Image.new('RGBA', img.size, (0, 0, 0, 0))
sd = ImageDraw.Draw(sc)
for _ in range(1200):                                     # segni delle ruote e riflessi
    px, py = random.uniform(0, W), random.uniform(0, H)
    ln = random.uniform(20, 150); a0 = random.uniform(0, 180)
    sd.arc([px - ln, py - ln, px + ln, py + ln], a0, a0 + random.uniform(10, 50), fill=(30, 60, 90, random.randint(5, 12)), width=random.randint(1, 3))
img.alpha_composite(sc.filter(ImageFilter.GaussianBlur(1.0)))
save(img.convert('RGB'), 'rink_color.jpg', quality=90)
save(normal_from_height(n1 * 0.3 + n2 * 0.2 - grid.astype(np.float32) * 0.3, 0.8), 'rink_normal.jpg', quality=85)

# ================================================================== 2. BALAUSTRE bianche con le pubblicità
print('balaustre')


def board_strip(w=4096, h=256, panels=()):
    n = resized_noise(64, 512, 1.8, h, w)
    arr = np.zeros((h, w, 3), np.float32) + np.array([244, 244, 242], np.float32)
    arr += ((n - 0.5) * 7)[..., None]
    img = to_img(arr).convert('RGBA')
    d = ImageDraw.Draw(img)
    pxm = w / 18.5
    for xm in np.arange(0, 18.5, 2.0):
        x = int(xm * pxm)
        d.rectangle([x - 2, 0, x + 2, h], fill=(214, 214, 212, 255))
    d.rectangle([0, h - 40, w, h], fill=(206, 208, 210, 255))          # zoccolo grigio chiaro
    for xm, wm, fn in panels:
        fn(img, int(xm * pxm), 22, int((xm + wm) * pxm), h - 56)
    sc = Image.new('RGBA', img.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(sc)
    for _ in range(220):                                  # segni dei dischi
        x, y = random.uniform(0, w), random.uniform(h * 0.45, h - 40)
        r = random.uniform(3, 8)
        sd.ellipse([x - r, y - r * 0.6, x + r, y + r * 0.6], fill=(30, 40, 60, random.randint(14, 45)))
    img.alpha_composite(sc.filter(ImageFilter.GaussianBlur(0.8)))
    return img


def italia_panel(img, x0, y0, x1, y1):
    d = ImageDraw.Draw(img)
    d.rectangle([x0, y0, x1, y1], fill=BLUE + (255,))
    t = (y1 - y0) // 3
    for i, c in enumerate((GREEN, WHITE, RED)):
        d.rectangle([x1 - 3 * 26 + i * 26, y0, x1 - 2 * 26 + i * 26, y1], fill=c + (255,))
    h = y1 - y0
    paste_fit(img, LOGO, (x0 + 8, y0 + 6, x0 + 8 + h * 0.8, y1 - 6))
    paste_fit(img, text_layer('ITALIA', 'ariblk.ttf', WHITE, spacing=8), (x0 + h * 0.9, y0 + 14, x1 - 100, y0 + h * 0.62), 'left')
    paste_fit(img, text_layer('NAZIONALE HOCKEY IN LINE', 'arialbd.ttf', (210, 225, 255), spacing=3), (x0 + h * 0.9, y0 + h * 0.66, x1 - 100, y1 - 10), 'left')


def roana_panel(img, x0, y0, x1, y1):
    d = ImageDraw.Draw(img)
    d.rectangle([x0, y0, x1, y1], fill=WHITE + (255,), outline=(180, 30, 40, 255), width=5)
    paste_fit(img, text_layer('ROANA', 'ariblk.ttf', (180, 30, 40), spacing=10), (x0 + 24, y0 + 10, x1 - 24, y0 + (y1 - y0) * 0.62))
    paste_fit(img, text_layer('ROBEAN • ALTOPIANO DEI 7 COMUNI', 'arialbd.ttf', (60, 60, 60), spacing=2), (x0 + 24, y0 + (y1 - y0) * 0.66, x1 - 24, y1 - 8))


def skates_panel(img, x0, y0, x1, y1):
    d = ImageDraw.Draw(img)
    d.rectangle([x0, y0, x1, y1], fill=(24, 26, 30, 255))
    paste_fit(img, text_layer('INLINE PRO', 'ariblk.ttf', YEL, spacing=6), (x0 + 20, y0 + 10, x1 - 20, y0 + (y1 - y0) * 0.62))
    paste_fit(img, text_layer('PATTINI • RUOTE • BASTONI', 'arialbd.ttf', WHITE, spacing=3), (x0 + 20, y0 + (y1 - y0) * 0.66, x1 - 20, y1 - 8))


def asiago_panel(img, x0, y0, x1, y1):
    d = ImageDraw.Draw(img)
    d.rectangle([x0, y0, x1, y1], fill=(20, 92, 60, 255))
    paste_fit(img, text_layer('ALTOPIANO', 'ariblk.ttf', WHITE, spacing=6), (x0 + 20, y0 + 10, x1 - 20, y0 + (y1 - y0) * 0.6))
    paste_fit(img, text_layer('SPORT • NEVE • MONTAGNA', 'arialbd.ttf', (200, 235, 215), spacing=3), (x0 + 20, y0 + (y1 - y0) * 0.64, x1 - 20, y1 - 8))


save(board_strip(panels=[(2.5, 4.4, italia_panel), (11.0, 4.0, skates_panel)]), 'boards_a.jpg')
save(board_strip(panels=[(2.5, 4.0, roana_panel), (11.0, 4.4, asiago_panel)]), 'boards_b.jpg')
save(board_strip(panels=[(1.5, 4.4, italia_panel), (7.4, 4.0, roana_panel), (13.0, 4.0, skates_panel)]), 'boards_center.jpg')
save(board_strip(1024, 256), 'boards_corner.jpg')

# ================================================================== 3. PARETI: crema in basso, legno in alto, finestre
print('pareti')
# fascia bassa color crema (intonaco), con lo zoccolo appena più scuro
Wp, Hp = 512, 512
wall = np.zeros((Hp, Wp, 3), np.float32) + np.array([236, 228, 186], np.float32)
wall += ((fft_noise(Hp, Wp, beta=2.2) - 0.5) * 10)[..., None]
wl = to_img(wall)
ImageDraw.Draw(wl).rectangle([0, Hp - 40, Wp, Hp], fill=(214, 204, 160))
save(wl, 'wall_low.jpg')
# pannelli di legno chiaro (doghe orizzontali) della parte alta
Wd, Hd = 1024, 512
wood = np.zeros((Hd, Wd, 3), np.float32) + np.array([206, 160, 104], np.float32)
yy = np.arange(Hd)[:, None]
grain = resized_noise(32, 256, 1.6, Hd, Wd)
wood += ((grain - 0.5) * 34)[..., None]
wood += (np.sin(yy / Hd * np.pi * 2 * 22 + grain * 6) * 6)[..., None]
board_h = Hd / 4
joints = (yy % board_h) < 3
wood[np.broadcast_to(joints, (Hd, Wd))] *= 0.62
for x in range(0, Wd, 256):                               # giunti verticali dei pannelli
    wood[:, x:x + 3] *= 0.7
save(to_img(wood), 'wall_wood.jpg')
# fascia di finestre sotto il tetto: vetri chiari a riquadri, con il tricolore dipinto su una testata
Wf, Hf = 1024, 256
win = Image.new('RGB', (Wf, Hf), (236, 242, 246))
wd = ImageDraw.Draw(win)
for x in range(0, Wf, 128):
    wd.rectangle([x, 0, x + 8, Hf], fill=(120, 120, 118))
wd.rectangle([0, 0, Wf, 10], fill=(120, 120, 118)); wd.rectangle([0, Hf - 10, Wf, Hf], fill=(120, 120, 118))
save(win, 'windows.jpg')
tri = Image.new('RGB', (Wf, Hf), (236, 242, 246))
td = ImageDraw.Draw(tri)
for i in range(0, Wf, 96):                                # strisce tricolori oblique sul vetro (come nella foto)
    for j, c in enumerate((GREEN, WHITE, RED)):
        td.polygon([(i + j * 28, Hf * 0.18), (i + j * 28 + 26, Hf * 0.18), (i + j * 28 + 20, Hf * 0.62), (i + j * 28 - 6, Hf * 0.62)], fill=c)
for x in range(0, Wf, 128):
    td.rectangle([x, 0, x + 8, Hf], fill=(120, 120, 118))
td.rectangle([0, 0, Wf, 10], fill=(120, 120, 118)); td.rectangle([0, Hf - 10, Wf, Hf], fill=(120, 120, 118))
save(tri, 'windows_tricolore.jpg')
# controsoffitto chiaro sopra le travi reticolari
roof = np.zeros((256, 256, 3), np.float32) + np.array([226, 228, 226], np.float32)
xx = np.arange(256)[None, :]
roof += (np.sin(xx / 256 * np.pi * 2 * 6) * 8)[..., None]
roof += ((fft_noise(256, 256, beta=2.0) - 0.5) * 8)[..., None]
save(to_img(roof), 'roof.jpg')

# ================================================================== 4. BANDIERE delle nazioni (sui pannelli di legno)
print('bandiere')
FW, FH = 384, 256


def flag(name, draw):
    f = Image.new('RGB', (FW, FH), WHITE)
    draw(ImageDraw.Draw(f))
    f = f.filter(ImageFilter.GaussianBlur(0.6))
    # pieghe leggere del tessuto
    a = np.asarray(f).astype(np.float32)
    xs = np.arange(FW)[None, :]
    a *= (1 + np.sin(xs / FW * np.pi * 3.2) * 0.06)[..., None]
    save(to_img(a), f'flag_{name}.jpg', quality=86)


def vstripes(cols):
    def fn(d):
        w = FW / len(cols)
        for i, c in enumerate(cols):
            d.rectangle([i * w, 0, (i + 1) * w, FH], fill=c)
    return fn


def hstripes(cols):
    def fn(d):
        h = FH / len(cols)
        for i, c in enumerate(cols):
            d.rectangle([0, i * h, FW, (i + 1) * h], fill=c)
    return fn


def nordic(bg, cross, border=None):
    def fn(d):
        d.rectangle([0, 0, FW, FH], fill=bg)
        cx = FW * 0.36
        if border:
            d.rectangle([cx - 34, 0, cx + 34, FH], fill=border); d.rectangle([0, FH / 2 - 34, FW, FH / 2 + 34], fill=border)
        d.rectangle([cx - 20, 0, cx + 20, FH], fill=cross); d.rectangle([0, FH / 2 - 20, FW, FH / 2 + 20], fill=cross)
    return fn


def swiss(d):
    d.rectangle([0, 0, FW, FH], fill=(218, 41, 28))
    c, a, b = (FW / 2, FH / 2), 22, 70
    d.rectangle([c[0] - a, c[1] - b, c[0] + a, c[1] + b], fill=WHITE); d.rectangle([c[0] - b, c[1] - a, c[0] + b, c[1] + a], fill=WHITE)


def europe(d):
    import math
    d.rectangle([0, 0, FW, FH], fill=(0, 51, 153))
    for k in range(12):
        a = k / 12 * math.tau
        x, y = FW / 2 + math.cos(a) * 80, FH / 2 + math.sin(a) * 80
        pts = [(x + math.cos(math.pi / 2 + j * math.tau / 10) * (12 if j % 2 == 0 else 5), y - math.sin(math.pi / 2 + j * math.tau / 10) * (12 if j % 2 == 0 else 5)) for j in range(10)]
        d.polygon(pts, fill=(255, 204, 0))


def czech(d):
    d.rectangle([0, 0, FW, FH / 2], fill=WHITE); d.rectangle([0, FH / 2, FW, FH], fill=(215, 20, 26))
    d.polygon([(0, 0), (FW * 0.5, FH / 2), (0, FH)], fill=(17, 69, 126))


def japan(d):
    d.rectangle([0, 0, FW, FH], fill=WHITE); d.ellipse([FW / 2 - 70, FH / 2 - 70, FW / 2 + 70, FH / 2 + 70], fill=(188, 0, 45))


FLAGS = {
    'italia': vstripes([GREEN, WHITE, RED]), 'francia': vstripes([(0, 35, 149), WHITE, (237, 41, 57)]),
    'germania': hstripes([(20, 20, 20), (221, 0, 0), (255, 206, 0)]), 'austria': hstripes([(200, 16, 46), WHITE, (200, 16, 46)]),
    'svizzera': swiss, 'europa': europe, 'cechia': czech, 'ungheria': hstripes([(206, 41, 57), WHITE, (71, 112, 80)]),
    'olanda': hstripes([(174, 28, 40), WHITE, (33, 70, 139)]), 'belgio': vstripes([(20, 20, 20), (253, 218, 36), (239, 51, 64)]),
    'irlanda': vstripes([(22, 155, 98), WHITE, (255, 136, 62)]), 'svezia': nordic((0, 106, 167), (254, 204, 0)),
    'finlandia': nordic(WHITE, (0, 47, 108)), 'danimarca': nordic((198, 12, 48), WHITE), 'norvegia': nordic((186, 12, 47), (0, 32, 91), WHITE),
    'polonia': hstripes([WHITE, (220, 20, 60)]), 'giappone': japan, 'spagna': hstripes([(170, 21, 27), (241, 191, 0), (241, 191, 0), (170, 21, 27)])
}
for n, fn in FLAGS.items():
    flag(n, fn)

# ================================================================== 5. STRISCIONI
print('striscioni')
b = Image.new('RGBA', (1024, 384), BLUE + (255,))
bd = ImageDraw.Draw(b)
for i, c in enumerate((GREEN, WHITE, RED)):
    bd.rectangle([0, 330 + i * 18, 1024, 348 + i * 18], fill=c)
paste_fit(b, LOGO, (24, 20, 270, 320))
paste_fit(b, text_layer('FORZA ITALIA', 'ariblk.ttf', WHITE, spacing=6), (300, 60, 1000, 190), 'left')
paste_fit(b, text_layer('NAZIONALE HOCKEY IN LINE', 'arialbd.ttf', (210, 225, 255), spacing=4), (300, 210, 1000, 280), 'left')
save(banner_finish(b), 'banner_nazionale.jpg', quality=86)
r = Image.new('RGBA', (1024, 320), WHITE + (255,))
rd = ImageDraw.Draw(r)
rd.rectangle([0, 0, 1024, 320], outline=(180, 30, 40), width=10)
paste_fit(r, text_layer('PALAROBEAN', 'ariblk.ttf', (180, 30, 40), spacing=8), (40, 40, 984, 190))
paste_fit(r, text_layer('ROANA • VICENZA', 'arialbd.ttf', (60, 60, 60), spacing=6), (200, 210, 824, 280))
save(banner_finish(r), 'banner_robean.jpg', quality=86)
print('fatto')
