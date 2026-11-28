"""Genera le texture del palazzetto Bellavista di Bari (Ortosan Hockey Bari / A.S.D. Rollin' Skate Bari) in
assets/textures/bari/.
Uso (dalla cartella del progetto): python tools/generate_bari_textures.py .
Richiede numpy e Pillow; usa i font di Windows (C:/Windows/Fonts).
Riferimento: assets/arenas/bari.jpg e le foto del palazzetto: pavimento a piastrelle quadrate chiare, vecchie e macchiate,
con la riga centrale viola e il quadrato al centro; balaustre basse bianche con alcuni pannelli in compensato; pareti in
pannelli verticali color crema sopra una fascia bassa rosso mattone con le porte blu; volte laterali in policarbonato
nervato e soffitto centrale piano bianco; grande striscione blu "1... 2... 3... VIA!" in fondo; striscione nero del club
col gallo. Nei cartelloni solo club e città: niente marchi commerciali.
"""
import sys, os, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from texture_common import fft_noise, normal_from_height, to_img, text_layer, paste_fit, banner_finish

ROOT = sys.argv[1]
OUT = os.path.join(ROOT, 'assets', 'textures', 'bari')
os.makedirs(OUT, exist_ok=True)
random.seed(70100)
LOGO = Image.open(os.path.join(ROOT, 'assets', 'logos', 'bari.png')).convert('RGBA')
_a = np.asarray(LOGO).astype(np.float32)                    # eventuale sfondo bianco -> trasparente
_a[..., 3] *= 1 - np.clip((_a[..., :3].min(axis=2) - 238) / 14, 0, 1)
LOGO = Image.fromarray(_a.astype(np.uint8))
LOGO = LOGO.crop(LOGO.getbbox())
RED, BLACK, WHITE, PURPLE = (214, 36, 44), (20, 20, 22), (255, 255, 255), (118, 86, 168)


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


# ================================================================== 1. PISTA: piastrelle chiare consumate, righe viola
print('pista')
RW, RL = 36.0, 72.0
W, H = 2048, 4096
S = W / RW
n1 = resized_noise(512, 256, 2.0, H, W)
n2 = resized_noise(128, 64, 2.2, H, W)
col = np.zeros((H, W, 3), np.float32) + np.array([222, 214, 194], np.float32)
col += ((n1 - 0.5) * 10)[..., None]
TILE = 0.33
tx = (np.arange(W) / S / TILE).astype(int)
tz = (np.arange(H) / S / TILE).astype(int)
tone = np.random.default_rng(11).normal(0, 5.5, (tz.max() + 2, tx.max() + 2))
col += tone[tz[:, None], tx[None, :]][..., None] * np.array([1.0, 0.98, 0.9])
# macchie gialle e grigie (sporco, ruote, umidità) come nelle foto
stain = np.clip((n2 - 0.46) * 2.2, 0, 1)
col -= (stain * 30)[..., None] * np.array([0.55, 0.75, 1.4])
gx = ((np.arange(W) / S) % TILE) < (1.4 / S)
gz = ((np.arange(H) / S) % TILE) < (1.4 / S)
groove = gz[:, None] | gx[None, :]
col[groove] *= 0.86

SS = 2
masks = {k: Image.new('L', (W * SS, H * SS), 0) for k in ('purple', 'grey', 'dark')}
draws = {k: ImageDraw.Draw(m) for k, m in masks.items()}
P = lambda x, z: ((x + RW / 2) * S * SS, (z + RL / 2) * S * SS)
px = lambda m: max(1, int(m * S * SS))


def rect(k, x0, z0, x1, z1):
    a, b = P(x0, z0), P(x1, z1)
    draws[k].rectangle([min(a[0], b[0]), min(a[1], b[1]), max(a[0], b[0]), max(a[1], b[1])], fill=255)


def ring(k, x, z, r, wdt, a0=0, a1=360):
    c = P(x, z); R = r * S * SS
    draws[k].arc([c[0] - R, c[1] - R, c[0] + R, c[1] + R], a0, a1, fill=255, width=px(wdt))


rect('purple', -RW / 2, -0.17, RW / 2, 0.17)              # riga centrale viola larga
rect('purple', -1.0, -1.0, 1.0, 1.0)                       # quadrato al centro
rect('dark', -0.7, -0.7, 0.7, 0.7)
for s in (-1, 1):
    rect('purple', -RW / 2 + 1.4, s * 31 - 0.06, RW / 2 - 1.4, s * 31 + 0.06)
    ring('purple', 0, s * 31, 1.8, 0.06, 180 if s > 0 else 0, 360 if s > 0 else 180)
    ring('grey', 0, s * 10, 7.5, 0.06, 200 if s < 0 else 20, 340 if s < 0 else 160)   # archi sbiaditi di altri sport
    for x in (-8.5, 8.5):
        ring('grey', x, s * 21, 4.5, 0.06)
        rect('purple', x - 0.22, s * 21 - 0.22, x + 0.22, s * 21 + 0.22)
ring('grey', 0, 0, 4.5, 0.06)
cols = {'purple': PURPLE, 'grey': (170, 150, 120), 'dark': (96, 76, 136)}
wear = (0.75 + 0.25 * n1)[..., None]
for k, a in (('grey', 0.45), ('purple', 0.85), ('dark', 0.7)):
    m = np.asarray(masks[k].filter(ImageFilter.GaussianBlur(1.0)).resize((W, H), Image.LANCZOS)).astype(np.float32)[..., None] / 255
    col = col * (1 - m * a * wear) + np.array(cols[k], np.float32) * m * a * wear
img = to_img(col).convert('RGBA')
sc = Image.new('RGBA', img.size, (0, 0, 0, 0))
sd = ImageDraw.Draw(sc)
for _ in range(2400):
    cx, cy = random.uniform(0, W), random.uniform(0, H)
    ln = random.uniform(30, 200); a0 = random.uniform(0, 360)
    sd.arc([cx - ln, cy - ln, cx + ln, cy + ln], a0, a0 + random.uniform(10, 50), fill=(80, 70, 56, random.randint(8, 20)), width=random.randint(1, 3))
img.alpha_composite(sc.filter(ImageFilter.GaussianBlur(1.0)))
save(img.convert('RGB'), 'rink_color.jpg', quality=90)
save(normal_from_height(n1 * 0.15 + (~groove) * 0.25, 1.0), 'rink_normal.jpg', quality=85)

# ================================================================== 2. BALAUSTRE bianche, cartelloni del club, compensato
print('balaustre')


def board_strip(panels, w=4096, h=256):
    n = resized_noise(64, 512, 1.8, h, w)
    arr = np.zeros((h, w, 3), np.float32) + np.array([238, 238, 234], np.float32)
    arr += ((n - 0.5) * 9)[..., None]
    img = to_img(arr).convert('RGBA')
    d = ImageDraw.Draw(img)
    pxm = w / 18.5
    for xm in np.arange(0, 18.5, 2.0):
        x = int(xm * pxm)
        d.rectangle([x - 2, 0, x + 2, h], fill=(206, 206, 202, 255))
    d.rectangle([0, h - 18, w, h], fill=(150, 150, 146, 255))
    for xm, wm, fn in panels:
        fn(img, int(xm * pxm), 14, int((xm + wm) * pxm), h - 26)
    sc = Image.new('RGBA', img.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(sc)
    for _ in range(320):
        x, y = random.uniform(0, w), random.uniform(h * 0.4, h - 20)
        r = random.uniform(3, 9)
        sd.ellipse([x - r, y - r * 0.6, x + r, y + r * 0.6], fill=(40, 40, 44, random.randint(20, 60)))
    img.alpha_composite(sc.filter(ImageFilter.GaussianBlur(0.8)))
    return img


def osb(img, x0, y0, x1, y1):
    """pannello di compensato (OSB) che sostituisce un tratto di balaustra, come nelle foto"""
    d = ImageDraw.Draw(img)
    d.rectangle([x0, 0, x1, img.height], fill=(214, 182, 112, 255))
    rr = random.Random(x0)
    for _ in range(int((x1 - x0) * img.height / 180)):
        cx, cy = rr.uniform(x0, x1), rr.uniform(0, img.height)
        d.ellipse([cx - rr.uniform(4, 14), cy - rr.uniform(2, 6), cx + rr.uniform(4, 14), cy + rr.uniform(2, 6)],
                  fill=rr.choice([(196, 160, 92, 255), (228, 200, 136, 255), (176, 140, 80, 255)]))


def logo_panel(img, x0, y0, x1, y1):
    paste_fit(img, LOGO, (x0 + 6, y0 + 4, x1 - 6, y1 - 4))


def club_panel(img, x0, y0, x1, y1):
    d = ImageDraw.Draw(img)
    d.rectangle([x0, y0, x1, y1], fill=BLACK + (255,))
    d.rectangle([x0, y1 - 14, x1, y1], fill=RED + (255,))
    h = y1 - y0
    d.ellipse([x0 + 8, y0 + 4, x0 + 8 + int(h * 0.95), y1 - 12], fill=WHITE + (255,))
    paste_fit(img, LOGO, (x0 + 14, y0 + 10, x0 + 2 + int(h * 0.95), y1 - 18))
    paste_fit(img, text_layer('HOCKEY BARI', 'ariblk.ttf', WHITE, spacing=4), (x0 + int(h * 1.05) + 16, y0 + 14, x1 - 20, y0 + h * 0.6), 'left')
    paste_fit(img, text_layer("ROLLIN' SKATE", 'arialbd.ttf', RED, spacing=4), (x0 + int(h * 1.05) + 16, y0 + h * 0.64, x1 - 20, y1 - 20), 'left')


def text_panel(txt, fontfile, fg, bg, sub=None, subcol=None):
    def fn(img, x0, y0, x1, y1):
        d = ImageDraw.Draw(img)
        d.rectangle([x0, y0, x1, y1], fill=bg + (255,))
        h = y1 - y0
        paste_fit(img, text_layer(txt, fontfile, fg, spacing=4), (x0 + 24, y0 + 10, x1 - 24, y0 + h * (0.6 if sub else 0.9)))
        if sub:
            paste_fit(img, text_layer(sub, 'arialbd.ttf', subcol or fg, spacing=4), (x0 + 40, y0 + h * 0.66, x1 - 40, y1 - 10))
    return fn


BARI = text_panel('BARI', 'georgiab.ttf', RED, WHITE, 'CITTÀ METROPOLITANA', (90, 92, 96))
INLINE = text_panel('HOCKEY IN LINE', 'ariblk.ttf', WHITE, RED, 'SERIE B • FISR', WHITE)
PUGLIA = text_panel('PUGLIA', 'georgiab.ttf', (30, 80, 160), WHITE, 'TERRA DI SPORT', (120, 120, 124))
GALLO = text_panel('FORZA GALLETTI', 'ariblk.ttf', RED, WHITE)
save(board_strip([(0.4, 3.2, club_panel), (4.2, 2.6, BARI), (7.4, 3.0, osb), (11.0, 3.0, INLINE), (14.6, 2.4, logo_panel)]), 'boards_a.jpg')
save(board_strip([(0.5, 3.4, PUGLIA), (4.4, 3.2, club_panel), (8.2, 2.8, GALLO), (11.6, 3.4, osb), (15.4, 2.4, logo_panel)]), 'boards_b.jpg')
save(board_strip([(0.4, 3.0, INLINE), (4.0, 2.4, logo_panel), (7.0, 3.6, club_panel), (11.2, 3.0, osb), (14.8, 3.0, BARI)]), 'boards_center.jpg')
save(board_strip([], 1024, 256), 'boards_corner.jpg')

# ================================================================== 3. EDIFICIO
print('edificio')
# pannelli verticali color crema (texture 4 x 4 m): doghe da 50 cm con le nervature
W = H = 512
u = np.arange(W)[None, :] / W
pw = np.zeros((H, W, 3), np.float32) + np.array([226, 220, 204], np.float32)
pw += ((fft_noise(H, W, beta=2.4) - 0.5) * 8)[..., None]
rib = ((u * 8) % 1.0)
pw *= (1 - 0.07 * (rib < 0.04) - 0.03 * ((rib > 0.48) & (rib < 0.52)))[..., None]
ys = np.linspace(0, 1, H)[:, None, None]
pw *= 1 - 0.06 * ys
save(to_img(pw).filter(ImageFilter.GaussianBlur(0.6)), 'wall_panels.jpg')
# fascia bassa in blocchi intonacati rosso mattone (texture 4 x 2 m)
W, H = 512, 256
rb = np.zeros((H, W, 3), np.float32) + np.array([150, 62, 46], np.float32)
rb += ((fft_noise(H, W, beta=1.8) - 0.5) * 14)[..., None]
img = to_img(rb)
d = ImageDraw.Draw(img)
for r in range(0, H, 26):
    d.line([(0, r), (W, r)], fill=(122, 50, 38), width=2)
    off = 0 if (r // 26) % 2 == 0 else 52
    for c in range(off, W + 104, 104):
        d.line([(c, r), (c, r + 26)], fill=(122, 50, 38), width=2)
save(img.filter(ImageFilter.GaussianBlur(0.5)), 'wall_red.jpg')
# porta blu con il maniglione
W, H = 256, 320
dr = Image.new('RGB', (W, H), (40, 104, 176))
dd = ImageDraw.Draw(dr)
dd.rectangle([0, 0, W - 1, H - 1], outline=(30, 74, 130), width=10)
dd.line([(W // 2, 0), (W // 2, H)], fill=(30, 74, 130), width=6)
dd.rectangle([30, 150, W // 2 - 20, 162], fill=(200, 204, 208))
dd.rectangle([W // 2 + 20, 150, W - 30, 162], fill=(200, 204, 208))
dd.rectangle([W // 2 - 50, 14, W // 2 + 50, 40], fill=(30, 160, 80))
save(dr, 'door_blue.jpg')
# volte laterali in policarbonato nervato traslucido (texture 4 x 4 m), con i profili
W = H = 512
vt = np.zeros((H, W, 3), np.float32) + np.array([224, 228, 230], np.float32)
vt += ((fft_noise(H, W, beta=2.0) - 0.5) * 10)[..., None]
vt *= (1 - 0.08 * (((np.arange(W) / W * 24) % 1.0) < 0.12))[None, :, None]
img = to_img(vt)
d = ImageDraw.Draw(img)
for x in (0, W // 2):
    d.rectangle([x, 0, x + 10, H], fill=(150, 154, 158))
save(img, 'vault.jpg')
# soffitto centrale: pannelli bianchi con i profili
W = H = 512
ce = Image.new('RGB', (W, H), (232, 232, 230))
cd = ImageDraw.Draw(ce)
for k in range(0, W, 128):
    cd.line([(k, 0), (k, H)], fill=(196, 198, 200), width=4)
    cd.line([(0, k), (W, k)], fill=(206, 208, 210), width=2)
save(ce.filter(ImageFilter.GaussianBlur(0.6)), 'ceiling.jpg')
# finestre alte delle testate (fila di vetri coi telai scuri)
W, H = 1600, 200
fw = Image.new('RGB', (W, H), (70, 74, 78))
fd = ImageDraw.Draw(fw)
for i in range(10):
    x0, x1 = i * W // 10 + 10, (i + 1) * W // 10 - 10
    for y in range(12, H - 12):
        t = y / H
        fd.line([(x0, y), (x1, y)], fill=(int(200 + 30 * t), int(214 + 20 * t), int(222 + 12 * t)))
    fd.line([(x0, H // 2), (x1, H // 2)], fill=(70, 74, 78), width=6)
save(fw.filter(ImageFilter.GaussianBlur(0.6)), 'windows.jpg')
# telone di plastica bianca (texture 4 x 4 m): pieghe e trasparenze
W = H = 256
tp = np.zeros((H, W), np.float32) + 236
tp += (np.sin(np.arange(W) / W * np.pi * 10)[None, :] * 10)
tp += (fft_noise(H, W, beta=1.6) - 0.5) * 18
save(to_img(np.stack([tp, tp, tp + 4], axis=-1)).filter(ImageFilter.GaussianBlur(1.2)), 'tarp.jpg')
# condotto dell'aria in lamiera spiralata (texture 2 m x giro)
W, H = 512, 128
du = np.zeros((H, W, 3), np.float32) + np.array([176, 180, 184], np.float32)
du += ((fft_noise(H, W, beta=1.4) - 0.5) * 18)[..., None]
img = to_img(du)
d = ImageDraw.Draw(img)
for x in range(-H, W, 64):
    d.line([(x, H), (x + H, 0)], fill=(126, 130, 134), width=4)
save(img, 'duct.jpg')

# ================================================================== 4. STRISCIONI
print('striscioni')
# striscione blu "1... 2... 3... VIA!" in fondo al palazzetto
b = Image.new('RGBA', (1400, 960), (24, 52, 140, 255))
bd = ImageDraw.Draw(b)
bd.ellipse([520, 40, 880, 190], fill=(250, 250, 248, 255), outline=(200, 30, 40, 255), width=10)
paste_fit(b, text_layer('BELLAVISTA', 'georgiab.ttf', (30, 110, 60)), (560, 80, 840, 150))
x = 140
for t, c in (('1...', (40, 160, 220)), ('2...', (60, 170, 70)), ('3...', (40, 160, 220))):
    paste_fit(b, text_layer(t, 'ariblk.ttf', c, stroke=6, stroke_fill=(250, 250, 250)), (x, 240, x + 340, 420))
    x += 380
paste_fit(b, text_layer('VIA!', 'ariblk.ttf', (250, 214, 40), stroke=8, stroke_fill=(20, 30, 80)), (330, 430, 1070, 720))
paste_fit(b, text_layer('Star bene è un gioco da ragazzi.', 'arialbd.ttf', WHITE), (300, 760, 1100, 830))
save(b, 'banner_via.jpg')
# striscione nero del club col gallo
b = Image.new('RGBA', (1500, 860), (22, 22, 24, 255))
bd = ImageDraw.Draw(b)
for i in range(0, 860, 40):                                   # bordo rosso e nero sfrangiato a sinistra
    bd.polygon([(0, i), (110 + random.randint(-20, 20), i + 20), (0, i + 40)], fill=RED + (255,))
paste_fit(b, text_layer("A.S.D. ROLLIN' SKATE BARI", 'ariblk.ttf', WHITE, spacing=6), (200, 40, 1460, 170))
paste_fit(b, LOGO, (420, 200, 1280, 820))
save(banner_finish(b), 'banner_club.jpg', quality=86)
# bandiera bianca col gallo appesa in alto sulla testata
b = Image.new('RGBA', (800, 640), (246, 246, 244, 255))
paste_fit(b, LOGO, (60, 40, 740, 600))
save(banner_finish(b), 'flag_club.jpg', quality=86)
print('fatto')
