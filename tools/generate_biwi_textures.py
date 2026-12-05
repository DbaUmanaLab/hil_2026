"""Genera le texture del Forum Biwi (Rossemaison, Giura), casa della nazionale svizzera, in assets/textures/biwi/.
Uso (dalla cartella del progetto): python tools/generate_biwi_textures.py .
Richiede numpy e Pillow; usa i font di Windows (C:/Windows/Fonts).
Riferimento: le foto del palazzetto (archi in legno lamellare chiaro con i travetti e il soffitto a doghe, pilastri e
controventi in legno, pannelli pubblicitari gialli in legno su tutte le pareti, finestre basse sul prato e fascia di
policarbonato in alto sul lato lungo, galleria con i gradoni in legno dietro il parapetto di vetro sopra la parete a
perline rossicce, cubi in legno appesi, bandiere, fari rettangolari a coppie). Pavimento in parquet con il campo blu.
Pubblicità, scritte e stemmi generici, senza marchi reali.
"""
import sys, os, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from texture_common import fft_noise, normal_from_height, to_img, text_layer, paste_fit, font

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
OUT = os.path.join(ROOT, 'assets', 'textures', 'biwi')
os.makedirs(OUT, exist_ok=True)
random.seed(1984)
WHITE, NAVY, BLACK, RED = (255, 255, 255), (28, 44, 120), (24, 22, 20), (213, 43, 30)
YWOOD = (232, 196, 116)


def save(img, name, quality=88):
    path = os.path.join(OUT, name)
    img.convert('RGB').save(path, quality=quality, optimize=True, progressive=True)
    print('  ', name, img.size, os.path.getsize(path) // 1024, 'KB')


def resized_noise(h, w, beta, H, W):
    n = fft_noise(h, w, beta=beta)
    return np.asarray(Image.fromarray((n * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)).astype(np.float32) / 255


def wood(w, h, base, along='x', streak=10, seed=0, var=10):
    """Legno chiaro con le venature (lungo x o lungo y)."""
    rnd = np.random.default_rng(seed)
    if along == 'x':
        g = resized_noise(max(4, h // 8), max(4, w // 64), 1.4, h, w)
        lines = np.sin(np.arange(h)[:, None] * (0.6 + 0.2 * g) + g * 14) * 0.5 + 0.5
    else:
        g = resized_noise(max(4, h // 64), max(4, w // 8), 1.4, h, w)
        lines = np.sin(np.arange(w)[None, :] * (0.6 + 0.2 * g) + g * 14) * 0.5 + 0.5
    arr = np.zeros((h, w, 3), np.float32) + np.array(base, np.float32)
    arr -= (lines * streak)[..., None]
    arr += ((resized_noise(64, 64, 2.0, h, w) - 0.5) * var)[..., None]
    return arr


# ================================================================== 1. PAVIMENTO: parquet col campo blu
print('pavimento')
RW, RL = 36.0, 72.0
W, H = 2048, 4096
S = W / RW
X = (np.arange(W)[None, :] + 0.5) / S - RW / 2
Z = (np.arange(H)[:, None] + 0.5) / S - RL / 2
# listelli larghi 7 cm lungo la pista, di lunghezze diverse, ciascuno col suo tono
SW = 0.07
col_idx = np.floor((X + RW / 2) / SW).astype(int)
rng = np.random.default_rng(7)
offs = rng.uniform(0, 1.2, col_idx.max() + 2)
row_idx = np.floor((Z + RL / 2 + offs[col_idx]) / 0.9).astype(int)
h = (np.sin(col_idx * 12.9898 + row_idx * 78.233) * 43758.5453) % 1.0
base = np.array([190, 120, 70], np.float32)
col = np.zeros((H, W, 3), np.float32) + base
col *= (0.86 + 0.24 * h)[..., None]
grain = resized_noise(1024, 128, 1.2, H, W)
col *= (0.94 + 0.12 * grain)[..., None]
joint = (((X + RW / 2) / SW) % 1.0 < 0.06) | (((Z + RL / 2 + offs[col_idx]) / 0.9) % 1.0 < 0.012)
col[joint] *= 0.72
# campo blu
BX, BZ = 15.0, 25.0
blue = (np.abs(X) < BX) & (np.abs(Z) < BZ)
bn = resized_noise(512, 256, 2.2, H, W)
bcol = np.array([96, 168, 224], np.float32)[None, None, :] * (0.97 + 0.06 * bn)[..., None]
col = np.where(blue[..., None], bcol, col)

SS = 2
masks = {k: Image.new('L', (W * SS, H * SS), 0) for k in ('white', 'yellow')}
dr = {k: ImageDraw.Draw(m) for k, m in masks.items()}
P = lambda x, z: ((x + RW / 2) * S * SS, (z + RL / 2) * S * SS)


def rect(k, x0, z0, x1, z1):
    a, b = P(x0, z0), P(x1, z1)
    dr[k].rectangle([min(a[0], b[0]), min(a[1], b[1]), max(a[0], b[0]), max(a[1], b[1])], fill=255)


def ring(k, x, z, r, w, a0=0, a1=360):
    c = P(x, z); R = r * S * SS
    dr[k].arc([c[0] - R, c[1] - R, c[0] + R, c[1] + R], a0, a1, fill=255, width=max(1, int(w * S * SS)))


def disc(k, x, z, r):
    c = P(x, z); R = r * S * SS
    dr[k].ellipse([c[0] - R, c[1] - R, c[0] + R, c[1] + R], fill=255)


L = 0.06
# bordo del campo blu, linea centrale, cerchio centrale, punti di ingaggio
for s in (-1, 1):
    rect('white', -BX, s * BZ - L / 2, BX, s * BZ + L / 2)
    rect('white', s * BX - L / 2, -BZ, s * BX + L / 2, BZ)
rect('white', -RW / 2, -0.05, RW / 2, 0.05)
ring('white', 0, 0, 3.0, L)
disc('white', 0, 0, 0.2)
for s in (-1, 1):
    for x in (-8, 8):
        ring('white', x, s * 20, 3.5, L)
        disc('white', x, s * 20, 0.22)
        disc('white', x, s * 9, 0.18)
    # linea di porta e area del portiere
    rect('white', -RW / 2 + 2.5, s * 31 - L / 2, RW / 2 - 2.5, s * 31 + L / 2)
    ring('white', 0, s * 31, 1.8, L, 180 if s > 0 else 0, 360 if s > 0 else 180)
    # archi gialli (pallacanestro) e arco bianco tratteggiato, come nelle foto
    ring('yellow', 0, s * 31, 9.0, 0.06, 180 if s > 0 else 0, 360 if s > 0 else 180)
    for k in range(0, 180, 6):
        a0 = (180 if s > 0 else 0) + k
        ring('white', 0, s * 31, 12.0, 0.05, a0, a0 + 3)
    for x in (-6, 6):
        rect('yellow', x - 0.03, s * 33.5, x + 0.03, s * 36)
# tratteggio bianco lungo i bordi lunghi del parquet
for s in (-1, 1):
    for z in np.arange(-34, 34, 1.0):
        rect('white', s * 16.6 - 0.03, z, s * 16.6 + 0.03, z + 0.45)
for k, c, a in (('white', (246, 246, 240), 0.95), ('yellow', (242, 196, 30), 0.95)):
    m = np.asarray(masks[k].filter(ImageFilter.GaussianBlur(0.8)).resize((W, H), Image.LANCZOS)).astype(np.float32)[..., None] / 255
    col = col * (1 - m * a) + np.array(c, np.float32) * m * a
img = to_img(col).convert('RGBA')


def floor_layer(layer, x, z, alpha=1.0):
    layer = layer.rotate(-90, expand=True)                 # leggibile da -x (dalla galleria)
    if alpha < 1:
        layer.putalpha(layer.getchannel('A').point(lambda v: int(v * alpha)))
    img.alpha_composite(layer, (int((x + RW / 2) * S - layer.width / 2), int((z + RL / 2) * S - layer.height / 2)))


# striscione dipinto sul parquet davanti alla galleria: fascia gialla con la scritta (generica)
fb = Image.new('RGBA', (int(8 * S), int(1.4 * S)), YWOOD + (235,))
fd = ImageDraw.Draw(fb)
fd.rectangle([6, 6, fb.width - 7, fb.height - 7], outline=NAVY + (255,), width=6)
paste_fit(fb, text_layer('FORUM', 'GILSANUB.TTF', NAVY + (255,), spacing=10), (40, 14, fb.width // 2 - 20, fb.height - 14))
paste_fit(fb, text_layer('ROSSEMAISON', 'arialbd.ttf', NAVY + (255,), spacing=6), (fb.width // 2 + 10, 26, fb.width - 40, fb.height - 26))
floor_layer(fb, -16.9, -12, 0.92)
floor_layer(fb, -16.9, 12, 0.92)
save(img.convert('RGB'), 'rink_color.jpg', quality=90)
hgt = grain * 0.3 - joint.astype(np.float32) * 0.5 + h * 0.15
save(normal_from_height(hgt, 1.0), 'rink_normal.jpg', quality=85)

# ================================================================== 2. BALAUSTRE: pannelli gialli in legno con le pubblicità
print('balaustre')


def ad_panel(w, h, name, sub, style):
    """Pannello pubblicitario generico su legno giallo (come quelli delle foto)."""
    p = Image.fromarray(np.clip(wood(w, h, YWOOD, 'x', 8, var=8), 0, 255).astype(np.uint8)).convert('RGBA')
    d = ImageDraw.Draw(p)
    ink = [NAVY, BLACK, (30, 80, 160), (150, 30, 30)][style % 4]
    fnt = ['GILSANUB.TTF', 'COOPBL.TTF', 'segoesc.ttf', 'ROCKEB.TTF', 'BRUSHSCI.TTF', 'impact.ttf', 'timesbd.ttf', 'trebucbd.ttf'][style % 8]
    if style % 3 == 0:                                       # stemma tondo a sinistra
        r = h * 0.3
        d.ellipse([h * 0.15, h / 2 - r, h * 0.15 + 2 * r, h / 2 + r], outline=ink + (255,), width=max(2, h // 40))
        paste_fit(p, text_layer(name[0], 'ariblk.ttf', ink + (255,)), (int(h * 0.15 + r * 0.45), int(h / 2 - r * 0.6), int(h * 0.15 + r * 1.55), int(h / 2 + r * 0.6)))
        x0 = int(h * 0.15 + 2 * r + h * 0.1)
    else:
        x0 = int(w * 0.06)
    paste_fit(p, text_layer(name, fnt, ink + (255,), spacing=3), (x0, int(h * 0.12), int(w * 0.94), int(h * (0.62 if sub else 0.86))))
    if sub:
        m = int((w * 0.94 - x0) * 0.22)                       # località più piccola del nome
        paste_fit(p, text_layer(sub, 'arialbd.ttf', ink + (230,), spacing=2), (x0 + m, int(h * 0.68), int(w * 0.94) - m, int(h * 0.86)))
    d.rectangle([0, 0, w - 1, h - 1], outline=(176, 140, 76, 255), width=max(2, h // 60))
    return p


ADS = [('Charpente Voisard', 'Develier'), ('Garage des Rangiers', 'Glovelier'), ('Peinture Comte', 'Delémont'),
       ('Sanitaires Ajoie', 'Porrentruy'), ('Boucherie du Clos', ''), ('Pizzeria La Tour', 'Rossemaison'),
       ('Imprimerie Vadaise', 'Bassecourt'), ('Électricité Fleury', ''), ('Carrosserie Monnin', 'Courtételle'),
       ('Fiduciaire Jobin', 'Delémont'), ('Paysagiste Crevoisier', ''), ('Toitures Bourquin', 'Courroux'),
       ('Vins du Doubs', 'St-Ursanne'), ('Cycles Choffat', 'Porrentruy'), ('Fromagerie du Jura', 'Saignelégier'),
       ('Transports Ajoie', ''), ('Menuiserie Rérat', 'Develier'), ('Horlogerie Jurassienne', 'Le Noirmont'),
       ('Boulangerie Ajoulote', ''), ('Café du Forum', 'Rossemaison'), ('Chauffage Willemin', 'Vicques'),
       ('Assurances Jura Sud', ''), ('Optique Girardin', 'Delémont'), ('Maçonnerie Steullet', 'Soyhières')]


def board_strip(w, h, length_m, items, seed):
    rnd = random.Random(seed)
    strip = Image.new('RGBA', (w, h), (240, 240, 236, 255))
    pxm = w / length_m
    x = 0.0
    k = 0
    while x < length_m - 0.5:
        pw = min(rnd.choice([2.4, 3.0, 3.6]), length_m - x)
        if length_m - x - pw < 1.8:                          # niente pannellino stretto in fondo
            pw = length_m - x
        name, sub = items[k % len(items)]
        p = ad_panel(int(pw * pxm) - 4, h - 26, name, sub, seed + k)
        strip.alpha_composite(p, (int(x * pxm) + 2, 4))
        x += pw; k += 1
    d = ImageDraw.Draw(strip)
    d.rectangle([0, h - 22, w, h], fill=(214, 210, 200, 255))          # zoccolo
    sc = Image.new('RGBA', strip.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(sc)
    for _ in range(160):
        x0, y0 = random.uniform(0, w), random.uniform(h * 0.6, h - 22)
        r = random.uniform(3, 7)
        sd.ellipse([x0 - r, y0 - r * 0.6, x0 + r, y0 + r * 0.6], fill=(30, 30, 40, random.randint(12, 30)))
    strip.alpha_composite(sc.filter(ImageFilter.GaussianBlur(0.8)))
    return strip


save(board_strip(4096, 256, 18.5, ADS[0:8], 1), 'boards_a.jpg')
save(board_strip(4096, 256, 18.5, ADS[8:16], 11), 'boards_b.jpg')
save(board_strip(4096, 256, 20.0, ADS[16:24], 21), 'boards_center.jpg')
# curve: balaustre bianche lisce coi giunti dei pannelli (come dietro le porte)
cw = np.zeros((256, 1024, 3), np.float32) + np.array([238, 238, 234], np.float32)
cw += ((resized_noise(32, 128, 1.8, 256, 1024) - 0.5) * 6)[..., None]
cimg = to_img(cw)
cd = ImageDraw.Draw(cimg)
for xx in range(0, 1024, 170):
    cd.rectangle([xx, 0, xx + 3, 256], fill=(196, 196, 192))
cd.rectangle([0, 234, 1024, 256], fill=(200, 198, 190))
save(cimg, 'boards_corner.jpg')

# ================================================================== 3. LEGNO: lamellare, soffitto a doghe, perline
print('legno')
gl = wood(512, 512, (226, 186, 132), 'x', 6, seed=2)
yy = np.arange(512)[:, None]
gl -= (np.where((yy % 32) < 2, 18, 0))[..., None]                       # lamelle incollate
save(to_img(gl), 'glulam.jpg')
ce = wood(512, 512, (222, 182, 128), 'y', 6, seed=3)
xx = np.arange(512)[None, :]
ce -= (np.where((xx % 32) < 2, 26, 0))[..., None]                       # doghe del soffitto (12,5 cm)
save(to_img(ce), 'ceiling.jpg')
sl = wood(512, 512, (150, 86, 56), 'x', 10, seed=4, var=14)
sl -= (np.where((yy % 26) < 3, 40, 0))[..., None]                       # perline orizzontali (10 cm)
save(to_img(sl), 'slats.jpg')
bench = wood(512, 128, (214, 176, 120), 'x', 6, seed=5)
save(to_img(bench), 'bench_wood.jpg')

# ================================================================== 4. PARETI: pannelli pubblicitari, finestre, policarbonato
print('pareti')


def ad_grid(w, h, cols, rows, items, seed, gap=10):
    img = Image.new('RGBA', (w, h), (232, 232, 228, 255))
    cw_, ch_ = w / cols, h / rows
    k = 0
    for r in range(rows):
        for c in range(cols):
            name, sub = items[(seed + k) % len(items)]
            p = ad_panel(int(cw_) - gap, int(ch_) - gap, name, sub, seed + k)
            img.alpha_composite(p, (int(c * cw_ + gap / 2), int(r * ch_ + gap / 2)))
            k += 1
    return img


save(ad_grid(4096, 1024, 5, 2, ADS, 3), 'ad_side.jpg')                 # 12 x 3 m (lato lungo)
save(ad_grid(2048, 2048, 2, 4, ADS, 9), 'ad_end_a.jpg')                # 5 x 5 m (testate)
save(ad_grid(2048, 2048, 2, 4, ADS, 17), 'ad_end_b.jpg')

# finestre basse: telai bianchi, fuori il prato e gli alberi (tile 6 x 1,6 m)
fw, fh = 1024, 272
yy = np.linspace(0, 1, fh)[:, None, None]
sky = np.array([200, 222, 240]) * (1 - yy) + np.array([226, 236, 244]) * yy
win = np.broadcast_to(sky, (fh, fw, 3)).astype(np.float32).copy()
tree = resized_noise(16, 64, 1.6, fh, fw)
horizon = (0.42 + 0.18 * resized_noise(4, 32, 1.4, 1, fw))[0]
for xg in range(fw):
    hz = int(horizon[xg] * fh)
    win[hz:, xg] = np.array([70, 120, 60]) * (0.8 + 0.4 * tree[hz:, xg, None])
grass = int(fh * 0.66)
win[grass:] = np.array([110, 170, 80]) * (0.9 + 0.2 * tree[grass:, :, None])
wimg = to_img(win)
wd = ImageDraw.Draw(wimg)
for xg in range(0, fw + 1, fw // 4):
    wd.rectangle([xg - 9, 0, xg + 9, fh], fill=(244, 244, 242))
wd.rectangle([0, 0, fw, 12], fill=(244, 244, 242)); wd.rectangle([0, fh - 12, fw, fh], fill=(244, 244, 242))
save(wimg, 'window_low.jpg')

# fascia di policarbonato bianco traslucido (tile 6 x 3 m), nervature verticali e telaio in legno
pw_, ph_ = 1024, 512
pc = np.zeros((ph_, pw_, 3), np.float32) + np.array([236, 240, 244], np.float32)
xx = np.arange(pw_)[None, :]
pc -= (np.where((xx % 14) < 2, 10, 0))[..., None]
pc -= (np.linspace(0, 1, ph_)[:, None] * 14)[..., None]
pimg = to_img(pc)
pd = ImageDraw.Draw(pimg)
for xg in range(0, pw_ + 1, pw_ // 2):
    pd.rectangle([xg - 10, 0, xg + 10, ph_], fill=(214, 176, 120))
pd.rectangle([0, ph_ // 2 - 6, pw_, ph_ // 2 + 6], fill=(200, 200, 204))
save(pimg, 'polycarb.jpg')

# vetrate del piano di sopra (ristorante) viste dalla pista: vetro scuro con tavoli e sedie, telai in legno
uw, uh = 2048, 512
up = np.zeros((uh, uw, 3), np.float32) + np.array([120, 134, 146], np.float32)
up += (np.linspace(0, 1, uh)[:, None] * 30)[..., None]
uimg = to_img(up)
ud = ImageDraw.Draw(uimg)
rr = random.Random(5)
for k in range(28):
    x0 = rr.uniform(20, uw - 80)
    ud.rectangle([x0, uh * 0.62, x0 + 60, uh * 0.66], fill=(70, 60, 50))
    ud.rectangle([x0 + 26, uh * 0.66, x0 + 34, uh * 0.86], fill=(70, 60, 50))
    for dx in (-22, 72):
        ud.rectangle([x0 + dx, uh * 0.6, x0 + dx + 10, uh * 0.86], fill=(50, 46, 44))
for xg in range(0, uw + 1, uw // 8):
    ud.rectangle([xg - 8, 0, xg + 8, uh], fill=(214, 176, 120))
ud.rectangle([0, 0, uw, 14], fill=(214, 176, 120)); ud.rectangle([0, uh - 14, uw, uh], fill=(214, 176, 120))
save(uimg.filter(ImageFilter.GaussianBlur(0.7)), 'upper_windows.jpg')

# ================================================================== 5. CUBI APPESI, BANDIERE, TABELLONE DI TESTATA, CARTELLI
print('cubi e bandiere')
cube = Image.fromarray(np.clip(wood(512, 512, (226, 190, 136), 'x', 6, seed=8), 0, 255).astype(np.uint8)).convert('RGBA')
cdr = ImageDraw.Draw(cube)
cdr.rectangle([4, 4, 507, 507], outline=(190, 150, 96, 255), width=6)
paste_fit(cube, text_layer('FORUM', 'segoesc.ttf', NAVY + (255,), spacing=4), (150, 70, 360, 140))
cdr.rounded_rectangle([60, 190, 452, 330], radius=18, outline=NAVY + (255,), width=10)
paste_fit(cube, text_layer('HOCKEY', 'GILSANUB.TTF', NAVY + (255,), spacing=10), (90, 210, 422, 310))
paste_fit(cube, text_layer('ROSSEMAISON • JURA', 'arialbd.ttf', NAVY + (230,), spacing=4), (110, 370, 402, 410))
save(cube, 'cube_face.jpg')


def vflag(code, w=200, h=300):
    f = Image.new('RGB', (w, h), WHITE)
    d = ImageDraw.Draw(f)
    if code == 'CH':
        d.rectangle([0, 0, w, h], fill=RED)
        d.rectangle([w * 0.4, h * 0.3, w * 0.6, h * 0.62], fill=WHITE)
        d.rectangle([w * 0.24, h * 0.39, w * 0.76, h * 0.53], fill=WHITE)
    elif code == 'AT':
        for k, c in enumerate([(200, 16, 46), WHITE, (200, 16, 46)]): d.rectangle([w * k / 3, 0, w * (k + 1) / 3, h], fill=c)
    elif code == 'NL':
        for k, c in enumerate([(174, 28, 40), WHITE, (33, 70, 139)]): d.rectangle([w * k / 3, 0, w * (k + 1) / 3, h], fill=c)
    elif code == 'DE':
        for k, c in enumerate([BLACK, (221, 0, 0), (255, 206, 0)]): d.rectangle([w * k / 3, 0, w * (k + 1) / 3, h], fill=c)
    elif code == 'DK':
        d.rectangle([0, 0, w, h], fill=(198, 12, 48))
        d.rectangle([w * 0.42, 0, w * 0.58, h], fill=WHITE)
        d.rectangle([0, h * 0.3, w, h * 0.41], fill=WHITE)
    elif code == 'FR':
        for k, c in enumerate([(0, 85, 164), WHITE, (239, 65, 53)]): d.rectangle([0, h * k / 3, w, h * (k + 1) / 3], fill=c)
    elif code == 'IT':
        for k, c in enumerate([(0, 146, 70), WHITE, (206, 43, 55)]): d.rectangle([0, h * k / 3, w, h * (k + 1) / 3], fill=c)
    elif code == 'CZ':
        d.rectangle([0, 0, w / 2, h], fill=WHITE); d.rectangle([w / 2, 0, w, h], fill=(215, 20, 26))
        d.polygon([(0, 0), (w, 0), (w / 2, h / 2)], fill=(17, 69, 126))
    return f


FL = ['CH', 'AT', 'NL', 'DE', 'DK', 'FR', 'IT', 'CZ']
atlas = Image.new('RGB', (200 * len(FL), 300))
for k, c in enumerate(FL):
    atlas.paste(vflag(c), (200 * k, 0))
save(atlas, 'flags_vert.jpg')

# tabellone di testata (spento): cornice gialla con la scritta, display nero con le cifre appena visibili
sb = Image.new('RGBA', (768, 640), YWOOD + (255,))
sd = ImageDraw.Draw(sb)
sd.rectangle([0, 0, 767, 639], outline=(176, 140, 76, 255), width=8)
for y0 in (18, 560):
    paste_fit(sb, text_layer('FORUM', 'GILSANUB.TTF', NAVY + (255,), spacing=12), (230, y0, 538, y0 + 62))
sd.rectangle([70, 100, 698, 540], fill=(14, 14, 16, 255))
f = font('arialbd.ttf', 120)
sd.text((384, 230), '18:42', fill=(70, 34, 18, 255), font=f, anchor='mm')
f2 = font('arialbd.ttf', 90)
for x in (200, 568):
    sd.text((x, 420), '0', fill=(60, 26, 20, 255), font=f2, anchor='mm')
f3 = font('arialbd.ttf', 34)
sd.text((200, 340), 'HOME', fill=(120, 120, 120, 255), font=f3, anchor='mm')
sd.text((568, 340), 'GUEST', fill=(120, 120, 120, 255), font=f3, anchor='mm')
save(sb, 'scoreboard_end.jpg')

ex = Image.new('RGBA', (512, 160), (20, 130, 70, 255))
paste_fit(ex, text_layer('SORTIE  ·  AUSGANG', 'arialbd.ttf', WHITE), (24, 40, 488, 120))
save(ex, 'sign_exit.jpg')
gr = np.zeros((512, 512, 3), np.float32) + np.array([150, 148, 142], np.float32)
gr += ((fft_noise(512, 512, beta=2.0) - 0.5) * 16)[..., None]
save(to_img(gr), 'floor_grey.jpg')
print('fatto')
