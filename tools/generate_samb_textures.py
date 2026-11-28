"""Genera le texture del Pattinodromo "Flavio Panfili" di San Benedetto del Tronto (Pattinatori Sambenedettesi) in
assets/textures/samb/.
Uso (dalla cartella del progetto): python tools/generate_samb_textures.py .
Richiede numpy e Pillow; usa i font di Windows (C:/Windows/Fonts).
Riferimento: assets/arenas/samb.jpg e le foto dell'impianto (all'aperto): campo in resina azzurro acqua con le righe rosse
sottili, anello della pista di velocità in resina rosa-mattone con le corsie bianche, autobloccanti con l'erba nelle
fughe, prefabbricato basso color crema coi finestroni e le lampade sotto la gronda, striscioni sulle balaustre di fondo.
Nei cartelloni solo club e città: niente marchi commerciali.
"""
import sys, os, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from texture_common import fft_noise, normal_from_height, to_img, text_layer, paste_fit, banner_finish

ROOT = sys.argv[1]
OUT = os.path.join(ROOT, 'assets', 'textures', 'samb')
os.makedirs(OUT, exist_ok=True)
random.seed(63074)
LOGO = Image.open(os.path.join(ROOT, 'assets', 'logos', 'samb.png')).convert('RGBA')
_a = np.asarray(LOGO).astype(np.float32)
_a[..., 3] *= 1 - np.clip((_a[..., :3].min(axis=2) - 238) / 14, 0, 1)
LOGO = Image.fromarray(_a.astype(np.uint8))
LOGO = LOGO.crop(LOGO.getbbox())
RED, NAVY, WHITE, BLUE = (210, 38, 48), (27, 42, 92), (255, 255, 255), (36, 96, 190)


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


# ================================================================== 1. PISTA: resina azzurro acqua, righe rosse sottili
print('pista')
RW, RL = 36.0, 72.0
W, H = 2048, 4096
S = W / RW
n1 = resized_noise(512, 256, 2.0, H, W)
n2 = resized_noise(128, 64, 2.4, H, W)
col = np.zeros((H, W, 3), np.float32) + np.array([136, 206, 204], np.float32)
col += ((n1 - 0.5) * 8)[..., None]
col += ((n2 - 0.5) * 10)[..., None] * np.array([0.8, 1.0, 1.0])
SS = 2
masks = {k: Image.new('L', (W * SS, H * SS), 0) for k in ('red', 'blue')}
draws = {k: ImageDraw.Draw(m) for k, m in masks.items()}
P = lambda x, z: ((x + RW / 2) * S * SS, (z + RL / 2) * S * SS)
px = lambda m: max(1, int(m * S * SS))


def rect(k, x0, z0, x1, z1):
    a, b = P(x0, z0), P(x1, z1)
    draws[k].rectangle([min(a[0], b[0]), min(a[1], b[1]), max(a[0], b[0]), max(a[1], b[1])], fill=255)


def ring(k, x, z, r, wdt, a0=0, a1=360):
    c = P(x, z); R = r * S * SS
    draws[k].arc([c[0] - R, c[1] - R, c[0] + R, c[1] + R], a0, a1, fill=255, width=px(wdt))


rect('red', -RW / 2, -0.05, RW / 2, 0.05)
ring('red', 0, 0, 4.5, 0.06)
rect('red', -0.2, -0.2, 0.2, 0.2)
for s in (-1, 1):
    rect('red', -RW / 2 + 1.4, s * 31 - 0.04, RW / 2 - 1.4, s * 31 + 0.04)
    ring('red', 0, s * 31, 1.8, 0.06, 180 if s > 0 else 0, 360 if s > 0 else 180)
    for x in (-8.5, 8.5):
        ring('red', x, s * 21, 4.5, 0.06)
        rect('red', x - 0.22, s * 21 - 0.22, x + 0.22, s * 21 + 0.22)
        rect('red', x - 0.18, s * 8 - 0.18, x + 0.18, s * 8 + 0.18)
cols = {'red': (206, 70, 68)}
wear = (0.7 + 0.3 * n1)[..., None]
m = np.asarray(masks['red'].filter(ImageFilter.GaussianBlur(1.0)).resize((W, H), Image.LANCZOS)).astype(np.float32)[..., None] / 255
col = col * (1 - m * 0.85 * wear) + np.array(cols['red'], np.float32) * m * 0.85 * wear
img = to_img(col).convert('RGBA')
sc = Image.new('RGBA', img.size, (0, 0, 0, 0))
sd = ImageDraw.Draw(sc)
for _ in range(2600):                                       # segni delle ruote (tanti: è una pista pubblica)
    cx, cy = random.uniform(0, W), random.uniform(0, H)
    ln = random.uniform(30, 220); a0 = random.uniform(0, 360)
    sd.arc([cx - ln, cy - ln, cx + ln, cy + ln], a0, a0 + random.uniform(10, 60), fill=(60, 90, 96, random.randint(8, 20)), width=random.randint(1, 3))
img.alpha_composite(sc.filter(ImageFilter.GaussianBlur(1.0)))
save(img.convert('RGB'), 'rink_color.jpg', quality=88)
save(normal_from_height(n1 * 0.2 + n2 * 0.15, 0.7), 'rink_normal.jpg', quality=85)

# ================================================================== 2. SUPERFICI ATTORNO
print('superfici')
# resina della pista di velocità (rosa mattone) e dei catini azzurri, texture 4 x 4 m
for name, base in (('track.jpg', (196, 104, 98)), ('field_blue.jpg', (120, 190, 214))):
    W = H = 512
    t = np.zeros((H, W, 3), np.float32) + np.array(base, np.float32)
    t += ((fft_noise(H, W, beta=1.8) - 0.5) * 14)[..., None]
    t += ((fft_noise(H, W, beta=0.8) - 0.5) * 8)[..., None]
    save(to_img(t), name)
# autobloccanti grigi con l'erba nelle fughe (texture 2 x 2 m)
W = H = 512
pv = np.zeros((H, W, 3), np.float32) + np.array([150, 150, 146], np.float32)
pv += ((fft_noise(H, W, beta=1.6) - 0.5) * 16)[..., None]
img = to_img(pv)
d = ImageDraw.Draw(img)
rr = random.Random(4)
cell = 64
for y in range(0, H, cell):
    for x in range(0, W, cell * 2):
        off = cell if (y // cell) % 2 else 0
        sh = rr.randint(-10, 10)
        d.rectangle([x + off + 3, y + 3, x + off + cell * 2 - 3, y + cell - 3], fill=(150 + sh, 150 + sh, 146 + sh))
for y in range(0, H, cell):                                   # fughe con l'erba
    d.line([(0, y), (W, y)], fill=(78, 104, 58), width=5)
for y in range(0, H, cell):
    off = cell if (y // cell) % 2 else 0
    for x in range(off, W + cell * 2, cell * 2):
        d.line([(x, y), (x, y + cell)], fill=(78, 104, 58), width=5)
save(img.filter(ImageFilter.GaussianBlur(0.6)), 'pavers.jpg')
# prato
W = H = 256
gr = np.zeros((H, W, 3), np.float32) + np.array([84, 110, 60], np.float32)
gr += ((fft_noise(H, W, beta=1.0) - 0.5) * 40)[..., None] * np.array([0.8, 1.0, 0.6])
save(to_img(gr), 'grass.jpg')

# ================================================================== 3. PREFABBRICATO color crema coi finestroni (facciata e luci di sera)
print('edificio')
W, H = 2048, 256                                            # 40 m x 4 m
fac = np.zeros((H, W, 3), np.float32) + np.array([226, 214, 184], np.float32)
fac += ((fft_noise(H, W, beta=2.2) - 0.5) * 10)[..., None]
img = to_img(fac)
d = ImageDraw.Draw(img)
lit = Image.new('RGB', (W, H), (0, 0, 0))
ld = ImageDraw.Draw(lit)
rr = random.Random(9)
x = 30
pxm = W / 40.0
while x < W - 60:
    kind = rr.choice(['win', 'win', 'win', 'door', 'board'])
    w = {'win': int(2.2 * pxm), 'door': int(1.1 * pxm), 'board': int(1.0 * pxm)}[kind]
    if kind == 'win':
        d.rectangle([x, 70, x + w, 170], fill=(70, 82, 92), outline=(240, 240, 236), width=6)
        d.line([(x + w // 2, 70), (x + w // 2, 170)], fill=(240, 240, 236), width=4)
        if rr.random() < 0.7:
            ld.rectangle([x + 6, 76, x + w - 6, 164], fill=(255, 214, 150))
            ld.line([(x + w // 2, 70), (x + w // 2, 170)], fill=(0, 0, 0), width=4)
    elif kind == 'door':
        d.rectangle([x, 60, x + w, H], fill=(236, 236, 232), outline=(160, 160, 156), width=4)
        d.rectangle([x + 12, 80, x + w - 12, 150], fill=(70, 82, 92))
        if rr.random() < 0.6: ld.rectangle([x + 14, 82, x + w - 14, 148], fill=(255, 220, 160))
    else:
        d.rectangle([x, 80, x + w, 150], fill=(250, 250, 248), outline=(60, 60, 64), width=4)   # bacheca
        ld.rectangle([x + 4, 84, x + w - 4, 146], fill=(120, 110, 90))
    x += w + rr.randint(40, 120)
save(img, 'building.jpg')
save(lit.filter(ImageFilter.GaussianBlur(0.8)), 'building_lights.jpg')

# ================================================================== 4. STRISCIONI sulle balaustre di fondo
print('striscioni')


def banner(fn, w=1600, h=200):
    b = Image.new('RGBA', (w, h), (248, 248, 246, 255))
    fn(b)
    return banner_finish(b)


def club(b):
    d = ImageDraw.Draw(b)
    d.rectangle([0, 0, b.width, 14], fill=RED); d.rectangle([0, b.height - 14, b.width, b.height], fill=NAVY)
    paste_fit(b, LOGO, (20, 18, 220, b.height - 18))
    paste_fit(b, text_layer('PATTINATORI SAMBENEDETTESI', 'ariblk.ttf', NAVY, spacing=4), (250, 30, b.width - 30, b.height - 30), 'left')


def city(b):
    d = ImageDraw.Draw(b)
    d.rectangle([0, 0, b.width, b.height], fill=BLUE + (255,))
    paste_fit(b, text_layer('SAN BENEDETTO DEL TRONTO', 'arialbd.ttf', WHITE, spacing=6), (40, 34, b.width - 40, b.height - 34))


def palme(b):
    paste_fit(b, text_layer('RIVIERA DELLE PALME', 'georgiab.ttf', (30, 120, 90), spacing=6), (60, 30, b.width - 60, b.height - 30))


def hockey(b):
    d = ImageDraw.Draw(b)
    d.rectangle([0, 0, b.width, b.height], fill=RED + (255,))
    paste_fit(b, text_layer('HOCKEY IN LINE • SERIE B', 'ariblk.ttf', WHITE, spacing=6), (40, 34, b.width - 40, b.height - 34))


save(banner(club), 'banner_club.jpg', quality=86)
save(banner(city), 'banner_city.jpg', quality=86)
save(banner(palme), 'banner_palme.jpg', quality=86)
save(banner(hockey), 'banner_hockey.jpg', quality=86)
print('fatto')
