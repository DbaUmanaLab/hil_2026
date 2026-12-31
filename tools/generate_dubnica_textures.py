"""Genera le texture dello Zimný štadión di Dubnica nad Váhom (Slovacchia), casa della nazionale slovacca,
in assets/textures/dubnica/.
Uso (dalla cartella del progetto): python tools/generate_dubnica_textures.py .
Richiede numpy e Pillow; usa i font di Windows (C:/Windows/Fonts).
Riferimento: le foto del palazzetto (vecchio impianto anni '70: copertura in lamiera grecata scura sulle travi reticolari,
lanterna di luce lungo il colmo, enorme vetrata a griglia irregolare su una testata, gradinate in cemento con le panche
blu e le scale gialle a strisce nere, ringhiere blu col corrimano giallo, reti nere tutt'attorno, balaustre bianche).
Il ghiaccio è sostituito da una pavimentazione azzurra a piastrelle come quello di Cittadella; pubblicità, stendardi e striscioni generici.
"""
import sys, os, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from texture_common import fft_noise, normal_from_height, to_img, text_layer, paste_fit, banner_finish

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
OUT = os.path.join(ROOT, 'assets', 'textures', 'dubnica')
os.makedirs(OUT, exist_ok=True)
random.seed(1942)
WHITE, BLACK = (255, 255, 255), (20, 20, 22)
SKBLUE, SKRED, NAVY, YELLOW, PURPLE = (11, 78, 162), (238, 28, 37), (24, 40, 96), (246, 200, 30), (92, 58, 120)


def save(img, name, quality=88):
    path = os.path.join(OUT, name)
    img.convert('RGB').save(path, quality=quality, optimize=True, progressive=True)
    print('  ', name, img.size, os.path.getsize(path) // 1024, 'KB')


def resized_noise(h, w, beta, H, W):
    n = fft_noise(h, w, beta=beta)
    return np.asarray(Image.fromarray((n * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)).astype(np.float32) / 255


# ================================================================== 1. PISTA: piastrelle azzurre con le linee e i loghi sbiaditi della foto
print('pista')
RW, RL = 36.0, 72.0
W, H = 2048, 4096
S = W / RW
n1 = resized_noise(512, 256, 2.0, H, W)
n2 = resized_noise(128, 64, 2.6, H, W)
col = np.zeros((H, W, 3), np.float32) + np.array([132, 174, 219], np.float32)
col += ((n1 - 0.5) * 8)[..., None] + ((n2 - 0.5) * 8)[..., None]
X = (np.arange(W)[None, :] + 0.5) / S - RW / 2
Z = (np.arange(H)[:, None] + 0.5) / S - RL / 2
TILE = 0.25
grid = np.broadcast_to((((X + RW / 2) / TILE) % 1.0) < 0.04, (H, W)) | np.broadcast_to((((Z + RL / 2) / TILE) % 1.0) < 0.04, (H, W))
col[grid] = col[grid] * 0.9 + np.array([200, 222, 240], np.float32) * 0.1
ti = np.floor((X + RW / 2) / TILE).astype(int), np.floor((Z + RL / 2) / TILE).astype(int)
col *= (0.985 + ((np.sin(ti[0] * 12.9898 + ti[1] * 78.233) * 43758.5453) % 1.0) * 0.03)[..., None]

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


rect('red', -RW / 2, -0.15, RW / 2, 0.15)                 # linea rossa centrale
ring('blue', 0, 0, 4.5, 0.1)
disc('blue', 0, 0, 0.25)
for sgn in (-1, 1):
    rect('blue', -RW / 2, sgn * 11 - 0.15, RW / 2, sgn * 11 + 0.15)
    for x in (-6.5, 6.5):
        disc('red', x, sgn * 7.5, 0.35)
    rect('red', -RW / 2 + 1.5, sgn * 31 - 0.05, RW / 2 - 1.5, sgn * 31 + 0.05)
    c = P(0, sgn * 31); R = 1.8 * S * SS
    draws['red'].arc([c[0] - R, c[1] - R, c[0] + R, c[1] + R], 180 if sgn > 0 else 0, 360 if sgn > 0 else 180, fill=255, width=int(0.07 * S * SS))
    for x in (-8.5, 8.5):
        ring('red', x, sgn * 21, 4.5, 0.07)
        disc('red', x, sgn * 21, 0.32)
        for dz in (-0.9, 0.9):
            rect('red', x - 5.1, sgn * 21 + dz - 0.04, x - 4.5, sgn * 21 + dz + 0.04)
            rect('red', x + 4.5, sgn * 21 + dz - 0.04, x + 5.1, sgn * 21 + dz + 0.04)
for k, c, a in (('blue', (40, 58, 150), 0.88), ('red', (200, 38, 44), 0.9)):
    m = np.asarray(masks[k].filter(ImageFilter.GaussianBlur(0.8)).resize((W, H), Image.LANCZOS)).astype(np.float32)[..., None] / 255
    col = col * (1 - m * a) + np.array(c, np.float32) * m * a
img = to_img(col).convert('RGBA')


def floor_layer(layer, x, z, alpha=1.0):
    """Incolla un disegno sul pavimento, leggibile da chi guarda da -x verso +x (alto della scritta verso +x)."""
    layer = layer.rotate(-90, expand=True)
    if alpha < 1:
        a = layer.getchannel('A').point(lambda v: int(v * alpha)); layer.putalpha(a)
    img.alpha_composite(layer, (int((x + RW / 2) * S - layer.width / 2), int((z + RL / 2) * S - layer.height / 2)))


def text_box(text, w_m, h_m, color, fnt='ariblk.ttf', spacing=6):
    L = Image.new('RGBA', (int(w_m * S), int(h_m * S)), (0, 0, 0, 0))
    paste_fit(L, text_layer(text, fnt, color, spacing=spacing), (0, 0, L.width, L.height))
    return L


# stemma generico al centro (doppio anello blu con la scritta della città, come nelle foto ma senza marchi del club)
em = Image.new('RGBA', (int(8.4 * S), int(8.4 * S)), (0, 0, 0, 0))
ed = ImageDraw.Draw(em)
c = em.width / 2
for r, wdt in ((3.9, 0.22), (2.6, 0.14)):
    ed.ellipse([c - r * S, c - r * S, c + r * S, c + r * S], outline=(46, 66, 150, 150), width=int(wdt * S))
ring_txt = 'DUBNICA NAD VÁHOM • HOKEJ • '
from texture_common import font
f = font('ariblk.ttf', int(0.72 * S))
for i, ch in enumerate(ring_txt):
    a = -math.pi / 2 + i * 2 * math.pi / len(ring_txt)
    g = Image.new('RGBA', (int(1.2 * S), int(1.2 * S)), (0, 0, 0, 0))
    gd = ImageDraw.Draw(g)
    bb = gd.textbbox((0, 0), ch, font=f)
    gd.text(((g.width - (bb[2] - bb[0])) / 2 - bb[0], (g.height - (bb[3] - bb[1])) / 2 - bb[1]), ch, font=f, fill=(46, 66, 150, 150))
    g = g.rotate(-math.degrees(a) - 90, expand=True, resample=Image.BICUBIC)
    rr = 3.25 * S
    em.alpha_composite(g, (int(c + math.cos(a) * rr - g.width / 2), int(c + math.sin(a) * rr - g.height / 2)))
paste_fit(em, text_layer('D', 'ariblk.ttf', (46, 66, 150, 150)), (int(c - 1.7 * S), int(c - 1.9 * S), int(c + 1.7 * S), int(c + 1.9 * S)))
floor_layer(em, 0, 0)
# scritte grandi sbiadite (sponsor generici) come quelle sotto il ghiaccio nelle foto
floor_layer(text_box('MESTO ŠPORTU', 12, 1.8, (46, 66, 150, 255)), -12.0, 0, 0.32)
floor_layer(text_box('POVAŽIE', 8, 1.8, (200, 40, 44, 255)), 12.0, -4.5, 0.3)
floor_layer(text_box('VÁH-TRANS', 8, 1.8, (36, 130, 60, 255)), 12.0, 4.5, 0.3)
for sgn in (-1, 1):
    floor_layer(text_box('DUBNICA', 10, 2.0, (46, 66, 150, 255)), 0, sgn * 16, 0.28)
    floor_layer(text_box('KOVOVÝROBA', 9, 1.4, (200, 40, 44, 255)), 0, sgn * 26.2, 0.26)
sc = Image.new('RGBA', img.size, (0, 0, 0, 0))
sd = ImageDraw.Draw(sc)
for _ in range(1300):
    px, py = random.uniform(0, W), random.uniform(0, H)
    ln = random.uniform(20, 160); a0 = random.uniform(0, 180)
    sd.arc([px - ln, py - ln, px + ln, py + ln], a0, a0 + random.uniform(10, 50), fill=(40, 60, 90, random.randint(6, 12)), width=random.randint(1, 3))
img.alpha_composite(sc.filter(ImageFilter.GaussianBlur(1.0)))
save(img.convert('RGB'), 'rink_color.jpg', quality=90)
save(normal_from_height(n1 * 0.25 + n2 * 0.15 - grid.astype(np.float32) * 0.3, 0.8), 'rink_normal.jpg', quality=85)

# ================================================================== 2. BALAUSTRE bianche con lo zoccolo giallo e le pubblicità
print('balaustre')


def board_strip(w=4096, h=256, panels=()):
    n = resized_noise(64, 512, 1.8, h, w)
    arr = np.zeros((h, w, 3), np.float32) + np.array([240, 240, 238], np.float32)
    arr += ((n - 0.5) * 6)[..., None]
    img = to_img(arr).convert('RGBA')
    d = ImageDraw.Draw(img)
    pxm = w / 18.5
    for xm in np.arange(0, 18.5, 2.44):
        d.rectangle([int(xm * pxm) - 2, 0, int(xm * pxm) + 2, h], fill=(212, 212, 210, 255))
    d.rectangle([0, 0, w, 10], fill=SKBLUE + (255,))             # bordino blu in cima
    d.rectangle([0, h - 26, w, h], fill=YELLOW + (255,))         # zoccolo giallo
    for xm, wm, fn in panels:
        fn(img, int(xm * pxm), 26, int((xm + wm) * pxm), h - 40)
    sc = Image.new('RGBA', img.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(sc)
    for _ in range(260):
        x, y = random.uniform(0, w), random.uniform(h * 0.45, h - 26)
        r = random.uniform(3, 8)
        sd.ellipse([x - r, y - r * 0.6, x + r, y + r * 0.6], fill=(30, 30, 40, random.randint(14, 40)))
    img.alpha_composite(sc.filter(ImageFilter.GaussianBlur(0.8)))
    return img


def ad(title, sub, bg, fg, sub_fg=None, fnt='ariblk.ttf', border=None):
    def fn(img, x0, y0, x1, y1):
        d = ImageDraw.Draw(img)
        d.rectangle([x0, y0, x1, y1], fill=bg + (255,), outline=(border or bg) + (255,), width=6)
        hh = y1 - y0
        paste_fit(img, text_layer(title, fnt, fg, spacing=4), (x0 + 18, y0 + 8, x1 - 18, y0 + hh * (0.64 if sub else 0.92)))
        if sub:
            paste_fit(img, text_layer(sub, 'arialbd.ttf', sub_fg or fg, spacing=3), (x0 + 18, y0 + hh * 0.68, x1 - 18, y1 - 6))
    return fn


ADS = [
    ad('VÁH-TRANS', 'PREPRAVA • LOGISTIKA', WHITE, (200, 30, 40), (60, 60, 60), border=(200, 30, 40)),
    ad('MESTO ŠPORTU', 'DUBNICA NAD VÁHOM', NAVY, WHITE),
    ad('BISTRO POD ŠTADIÓNOM', 'PIZZA • OBEDY', WHITE, (30, 120, 60), (60, 60, 60), border=(30, 120, 60)),
    ad('KOVOVÝROBA', 'TRENČIANSKY KRAJ', (200, 32, 40), WHITE),
    ad('POVAŽIE STAV', 'STAVEBNINY', (246, 200, 30), (30, 30, 30)),
    ad('SPOLU SME TÍM', None, SKBLUE, WHITE),
    ad('MEDIA PLUS', 'REKLAMA • TLAČ', WHITE, NAVY, (90, 90, 90), border=NAVY),
]
save(board_strip(panels=[(0.8, 4.2, ADS[0]), (6.6, 4.4, ADS[1]), (12.8, 4.6, ADS[2])]), 'boards_a.jpg')
save(board_strip(panels=[(1.0, 4.0, ADS[3]), (6.8, 4.2, ADS[4]), (12.8, 4.4, ADS[6])]), 'boards_b.jpg')
save(board_strip(panels=[(0.6, 3.8, ADS[1]), (5.0, 4.0, ADS[5]), (9.8, 4.0, ADS[0]), (14.4, 3.8, ADS[2])]), 'boards_center.jpg')
save(board_strip(1024, 256), 'boards_corner.jpg')

# ================================================================== 3. LA GRANDE VETRATA della testata: griglia irregolare di telai beige
print('vetrata')


def window_wall(w=2048, h=1024, seed=3):
    """12 campate fra pilastri in cemento; dentro, telai beige a righe di altezze diverse sfalsate (come nella foto),
    vetri chiari col cielo e qualche riflesso. Tile di ~36 x 9 m."""
    rnd = random.Random(seed)
    sky = np.zeros((h, w, 3), np.float32)
    yy = np.linspace(0, 1, h)[:, None]
    sky += (np.array([226, 232, 238]) * (1 - yy[..., None] * 0.25)).astype(np.float32)
    sky += ((resized_noise(64, 128, 2.2, h, w) - 0.5) * 18)[..., None]
    # in basso alberi e caseggiati lontani, appena visibili
    hor = (h * 0.84 + (resized_noise(1, 64, 1.6, 1, w)[0] - 0.5) * h * 0.08).astype(int)
    for x in range(w):
        sky[hor[x]:, x] = sky[hor[x]:, x] * 0.55 + np.array([96, 106, 100]) * 0.45
    img = to_img(sky).convert('RGBA')
    d = ImageDraw.Draw(img)
    frame = (160, 142, 108, 255)
    bays = 12
    bw = w / bays
    for b in range(bays):
        x0 = b * bw
        # righe di altezze diverse; i montanti cambiano posizione da una riga all'altra
        y = 0
        rowsH = [rnd.choice([0.09, 0.12, 0.15, 0.19]) for _ in range(12)]
        for rh in rowsH:
            y1 = min(h, y + rh * h)
            n = rnd.choice([2, 3, 3, 4])
            cuts = sorted(rnd.uniform(0.15, 0.85) for _ in range(n - 1))
            xs = [x0] + [x0 + c * bw for c in cuts] + [x0 + bw]
            for xa in xs:
                d.rectangle([xa - 8, y, xa + 8, y1], fill=frame)
            d.rectangle([x0, y1 - 8, x0 + bw, y1 + 8], fill=frame)
            # qualche vetro opaco o più scuro
            for i in range(len(xs) - 1):
                if rnd.random() < 0.18 and xs[i + 1] - xs[i] > 20 and y1 - y > 20:
                    d.rectangle([xs[i] + 6, y + 7, xs[i + 1] - 6, y1 - 7], fill=(206, 204, 196, 255))
            y = y1
            if y >= h:
                break
        d.rectangle([x0 - 14, 0, x0 + 14, h], fill=(150, 146, 136, 255))     # pilastro in cemento
    return img


save(window_wall(), 'window_wall.jpg', quality=86)

# ================================================================== 4. PARETI, TETTO, GRADINI
print('pareti e tetto')
# lamiera grecata grigia delle pareti alte (nervature verticali, tile 4 x 4 m)
Wm = 512
x2 = np.arange(Wm)[None, :]
met = np.zeros((Wm, Wm, 3), np.float32) + np.array([150, 154, 156], np.float32)
met += (np.where((x2 % 32) < 8, -26, 0) + np.where((x2 % 32) == 8, 16, 0))[..., None]
met += ((fft_noise(Wm, Wm, beta=2.2) - 0.5) * 16)[..., None]
streak = resized_noise(8, 128, 1.4, Wm, Wm)
met *= (0.9 + streak * 0.15)[..., None]
save(to_img(met), 'metal_wall.jpg')
# intradosso in lamiera grecata scura (greche lungo la falda), tile 4 x 4 m
roof = np.zeros((512, 512, 3), np.float32) + np.array([92, 94, 96], np.float32)
roof += (np.where((x2 % 42) < 14, -22, 0) + np.where((x2 % 42) == 14, 18, 0))[..., None]
roof += ((fft_noise(512, 512, beta=2.0) - 0.5) * 22)[..., None]
roof *= (0.85 + resized_noise(4, 64, 1.5, 512, 512) * 0.3)[..., None]
save(to_img(roof), 'roof_under.jpg')
# cemento delle gradinate e del corridoio
conc = np.zeros((512, 512, 3), np.float32) + np.array([168, 168, 164], np.float32)
conc += ((fft_noise(512, 512, beta=2.0) - 0.5) * 26)[..., None]
save(to_img(conc), 'concrete.jpg')
# scalini gialli con le strisce nere oblique sul bordo
st = Image.new('RGB', (256, 128), YELLOW)
sd = ImageDraw.Draw(st)
for x in range(-128, 256, 32):
    sd.polygon([(x, 128), (x + 16, 128), (x + 16 + 26, 98), (x + 26, 98)], fill=(24, 24, 24))
save(st, 'stair_yellow.jpg')

# ================================================================== 5. STRISCIONI, STENDARDI, BANDIERE
print('striscioni')
# maglie ritirate (stendardi viola), nomi inventati
for k, (name, num) in enumerate([('HORVÁTH', '1'), ('KOVÁČ', '20'), ('BALÁŽ', '9')]):
    w, h = 256, 512
    p = Image.new('RGBA', (w, h), PURPLE + (255,))
    pd = ImageDraw.Draw(p)
    pd.rectangle([0, 0, w, 36], fill=(232, 232, 236, 255)); pd.rectangle([0, h - 70, w, h - 40], fill=(232, 232, 236, 255))
    pd.rectangle([0, h - 40, w, h], fill=(190, 40, 50, 255))
    paste_fit(p, text_layer(name, 'ariblk.ttf', (240, 240, 245), spacing=2), (20, 70, w - 20, 140))
    paste_fit(p, text_layer(num, 'ariblk.ttf', (240, 240, 245)), (40, 170, w - 40, 400))
    save(p, f'retired_{k}.jpg', quality=86)
b = Image.new('RGBA', (2048, 640), SKBLUE + (255,))
bd = ImageDraw.Draw(b)
for i in range(0, 2048, 6):
    bd.line([(i, 0), (i, 640)], fill=(20, 90, 175, 255))
paste_fit(b, text_layer('SPOLU SME', 'ariblk.ttf', WHITE, spacing=6), (90, 90, 1200, 300))
paste_fit(b, text_layer('JEDEN TÍM', 'ariblk.ttf', WHITE, spacing=6), (90, 340, 1200, 550))
bd.ellipse([1360, 60, 1880, 580], fill=WHITE, outline=NAVY, width=18)
paste_fit(b, text_layer('D', 'ariblk.ttf', SKBLUE), (1480, 150, 1760, 490))
save(banner_finish(b), 'banner_team.jpg', quality=86)
b = Image.new('RGBA', (2048, 256), WHITE + (255,))
ImageDraw.Draw(b).rectangle([0, 0, 2048, 22], fill=SKBLUE + (255,)); ImageDraw.Draw(b).rectangle([0, 234, 2048, 256], fill=SKBLUE + (255,))
paste_fit(b, text_layer('DUBNICA - PERLA POVAŽIA', 'arialbd.ttf', (20, 20, 24), spacing=4), (160, 40, 1888, 216))
save(banner_finish(b), 'banner_fans.jpg', quality=86)
b = Image.new('RGBA', (1024, 160), NAVY + (255,))
paste_fit(b, text_layer('VIP ZÓNA', 'ariblk.ttf', WHITE, spacing=8), (40, 30, 984, 130))
save(b, 'sign_vip.jpg', quality=86)
b = Image.new('RGBA', (1024, 256), NAVY + (255,))
paste_fit(b, text_layer('BUFET - OBČERSTVENIE', 'ariblk.ttf', WHITE, spacing=4), (40, 30, 984, 140))
paste_fit(b, text_layer('káva • čaj • párky • hranolky', 'arial.ttf', (220, 226, 240), spacing=2), (120, 160, 904, 226))
save(b, 'sign_bufet.jpg', quality=86)
b = Image.new('RGBA', (1024, 512), (238, 240, 244, 255))
paste_fit(b, text_layer('80', 'ariblk.ttf', NAVY), (330, 40, 700, 420))
paste_fit(b, text_layer('1942', 'ariblk.ttf', NAVY), (60, 300, 300, 400))
paste_fit(b, text_layer('2022', 'ariblk.ttf', NAVY), (724, 300, 964, 400))
paste_fit(b, text_layer('ROKOV HOKEJA V DUBNICI', 'arialbd.ttf', SKBLUE, spacing=4), (200, 430, 824, 490))
save(banner_finish(b), 'banner_80.jpg', quality=86)
# bandiere: Slovacchia (con lo stemma) e Unione Europea
import generate_national_logos as NL
f = Image.new('RGB', (900, 600), WHITE)
fd = ImageDraw.Draw(f)
for i, c in enumerate((WHITE, SKBLUE, SKRED)):
    fd.rectangle([0, i * 200, 900, (i + 1) * 200], fill=c)
NL.slovakia_shield(fd, 900 * 0.34, 600 * 0.2, 600 * 0.6)
save(f, 'flag_sk.jpg', quality=88)
f = Image.new('RGB', (900, 600), (0, 51, 153))
fd = ImageDraw.Draw(f)
for i in range(12):
    a = i * math.pi / 6
    NL.star(fd, 450 + math.cos(a) * 200, 300 + math.sin(a) * 200, 34, (255, 204, 0))
save(f, 'flag_eu.jpg', quality=88)
print('fatto')
