"""Genera le texture del Cavendish Farms Wellness Centre (Montague, Isola del Principe Edoardo), casa della nazionale
del Canada, in assets/textures/montague/.
Uso (dalla cartella del progetto): python tools/generate_montague_textures.py .
Richiede numpy e Pillow; usa i font di Windows (C:/Windows/Fonts).
Riferimento: le foto del palazzetto (capannone in acciaio a due falde con le travi grigio chiaro e le lampade lineari,
tribuna di seggiolini blu dietro la rete, parete lunga piena di cartelloni pubblicitari con le targhe ovali nere,
balaustre bianche con lo zoccolo giallo). Il ghiaccio è sostituito da una pavimentazione azzurra a piastrelle come quello di Cittadella,
con le linee del centro pista della foto (linea rossa a scaletta, cerchio blu, "WELCOME TO MONTAGUE").
Pubblicità, targhe e striscioni sono generici, senza marchi reali.
"""
import sys, os, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from texture_common import fft_noise, normal_from_height, to_img, text_layer, paste_fit, banner_finish, font

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
OUT = os.path.join(ROOT, 'assets', 'textures', 'montague')
os.makedirs(OUT, exist_ok=True)
random.seed(1873)
WHITE, BLACK = (255, 255, 255), (20, 20, 22)
RED, BLUE, GREEN, YELLOW, MAROON = (200, 32, 40), (40, 64, 168), (40, 120, 60), (246, 200, 30), (110, 28, 40)


def save(img, name, quality=88):
    path = os.path.join(OUT, name)
    img.convert('RGB').save(path, quality=quality, optimize=True, progressive=True)
    print('  ', name, img.size, os.path.getsize(path) // 1024, 'KB')


def resized_noise(h, w, beta, H, W):
    n = fft_noise(h, w, beta=beta)
    return np.asarray(Image.fromarray((n * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)).astype(np.float32) / 255


# ================================================================== 1. PISTA: piastrelle azzurre (come Cittadella) con le linee della foto
print('pista')
RW, RL = 36.0, 72.0
W, H = 2048, 4096
S = W / RW
n1 = resized_noise(512, 256, 2.0, H, W)
n2 = resized_noise(128, 64, 2.6, H, W)
col = np.zeros((H, W, 3), np.float32) + np.array([134, 176, 220], np.float32)
col += ((n1 - 0.5) * 8)[..., None]
col += ((n2 - 0.5) * 8)[..., None]
X = (np.arange(W)[None, :] + 0.5) / S - RW / 2
Z = (np.arange(H)[:, None] + 0.5) / S - RL / 2
TILE = 0.25                                               # moduli delle piastrelle, giunture chiare appena visibili
grid = np.broadcast_to((((X + RW / 2) / TILE) % 1.0) < 0.04, (H, W)) | np.broadcast_to((((Z + RL / 2) / TILE) % 1.0) < 0.04, (H, W))
col[grid] = col[grid] * 0.9 + np.array([200, 222, 240], np.float32) * 0.1
ti = np.floor((X + RW / 2) / TILE).astype(int), np.floor((Z + RL / 2) / TILE).astype(int)
tone = (np.sin(ti[0] * 12.9898 + ti[1] * 78.233) * 43758.5453) % 1.0
col *= (0.985 + tone * 0.03)[..., None]

SS = 2
masks = {k: Image.new('L', (W * SS, H * SS), 0) for k in ('red', 'blue', 'white', 'green', 'dark')}
draws = {k: ImageDraw.Draw(m) for k, m in masks.items()}
P = lambda x, z: ((x + RW / 2) * S * SS, (z + RL / 2) * S * SS)


def rect(k, x0, z0, x1, z1):
    a, b = P(x0, z0), P(x1, z1)
    draws[k].rectangle([min(a[0], b[0]), min(a[1], b[1]), max(a[0], b[0]), max(a[1], b[1])], fill=255)


def ring(k, x, z, r, wdt):
    c = P(x, z); R = r * S * SS
    draws[k].ellipse([c[0] - R, c[1] - R, c[0] + R, c[1] + R], outline=255, width=max(1, int(wdt * S * SS)))


def disc(k, x, z, r, rz=None):
    c = P(x, z); R = r * S * SS; RZ = (rz or r) * S * SS
    draws[k].ellipse([c[0] - R, c[1] - RZ, c[0] + R, c[1] + RZ], fill=255)


# linea rossa centrale "a scaletta" (riquadri bianchi dentro, come nella foto)
rect('red', -RW / 2, -0.32, RW / 2, 0.32)
xq = -RW / 2 + 0.35
while xq < RW / 2 - 0.4:
    rect('white', xq, -0.2, xq + 0.36, 0.2)
    xq += 0.78
# cerchio blu del centro pista, punti blu, punto al centro
ring('blue', 0, 0, 4.5, 0.12)
disc('blue', 0, 0, 0.24)
for dz in (-2.6, 2.6):
    disc('blue', 0, dz, 0.24)
# linee blu (dalla foto: la pista nasce come pista del ghiaccio)
for sgn in (-1, 1):
    rect('blue', -RW / 2, sgn * 11 - 0.15, RW / 2, sgn * 11 + 0.15)
    for x in (-6.5, 6.5):                                  # punti d'ingaggio rossi ovali della zona neutra
        disc('red', x, sgn * 7.5, 0.42, 0.3)
    # zone d'attacco: linea di porta, area, cerchi d'ingaggio (come le altre piste in-line)
    rect('red', -RW / 2 + 1.5, sgn * 31 - 0.05, RW / 2 - 1.5, sgn * 31 + 0.05)
    c = P(0, sgn * 31); R = 1.8 * S * SS
    draws['red'].arc([c[0] - R, c[1] - R, c[0] + R, c[1] + R], 180 if sgn > 0 else 0, 360 if sgn > 0 else 180, fill=255, width=int(0.07 * S * SS))
    for x in (-8.5, 8.5):
        ring('red', x, sgn * 21, 4.5, 0.07)
        disc('red', x, sgn * 21, 0.32)
        for dz in (-0.9, 0.9):
            rect('red', x - 4.5 - 0.6, sgn * 21 + dz - 0.04, x - 4.5, sgn * 21 + dz + 0.04)
            rect('red', x + 4.5, sgn * 21 + dz - 0.04, x + 4.5 + 0.6, sgn * 21 + dz + 0.04)

cols = {'blue': (34, 52, 150), 'red': (200, 34, 40), 'white': (246, 248, 250), 'green': (34, 110, 52), 'dark': (40, 44, 60)}
for k, a in (('blue', 0.9), ('red', 0.92), ('white', 0.95)):
    m = np.asarray(masks[k].filter(ImageFilter.GaussianBlur(0.8)).resize((W, H), Image.LANCZOS)).astype(np.float32)[..., None] / 255
    col = col * (1 - m * a) + np.array(cols[k], np.float32) * m * a
img = to_img(col).convert('RGBA')


def floor_text(text, x_up, radius, fontfile, size_m, color):
    """Scritta ad arco attorno al centro pista, leggibile da chi guarda da -x verso +x (il lato della tribuna)."""
    lay = Image.new('RGBA', img.size, (0, 0, 0, 0))
    f = font(fontfile, int(size_m * S))
    d0 = ImageDraw.Draw(lay)
    widths = [d0.textlength(ch, font=f) + size_m * S * 0.08 for ch in text]
    tot = sum(widths)
    ang = -tot / (radius * S) / 2                        # angolo di partenza (radianti lungo l'arco)
    for ch, cw in zip(text, widths):
        a = ang + cw / 2 / (radius * S)
        # punto sull'arco: centro (0,0), "su" = +x; la scritta corre lungo +z
        px, pz = math.cos(a) * radius * x_up, math.sin(a) * radius
        g = Image.new('RGBA', (int(size_m * S * 1.6), int(size_m * S * 1.6)), (0, 0, 0, 0))
        gd = ImageDraw.Draw(g)
        bb = gd.textbbox((0, 0), ch, font=f)
        gd.text(((g.width - (bb[2] - bb[0])) / 2 - bb[0], (g.height - (bb[3] - bb[1])) / 2 - bb[1]), ch, font=f, fill=color)
        # in pixel: colonne = x, righe = z. Il carattere ha il "su" verso +x (colonne crescenti) e scorre verso +z
        g = g.rotate(-90, expand=True)                   # su della lettera verso +x, testo che scorre verso +z
        g = g.rotate(-math.degrees(a), expand=True, resample=Image.BICUBIC)
        cx, cz = (px + RW / 2) * S, (pz + RL / 2) * S
        lay.alpha_composite(g, (int(cx - g.width / 2), int(cz - g.height / 2)))
        ang += cw / (radius * S)
    return lay


img.alpha_composite(floor_text('WELCOME TO MONTAGUE', 1, 6.1, 'ariblk.ttf', 0.95, (52, 56, 70, 235)))
# pannello verde col nome del palazzetto, a cavallo della linea rossa sul lato della tribuna (generico, senza marchi)
pan = Image.new('RGBA', (int(5.2 * S), int(2.0 * S)), (0, 0, 0, 0))
pd = ImageDraw.Draw(pan)
pd.rounded_rectangle([0, 0, pan.width - 1, pan.height - 1], radius=int(0.18 * S), fill=(36, 110, 54, 240), outline=(250, 250, 250, 255), width=int(0.06 * S))
pd.polygon([(pan.width * 0.38, pan.height * 0.18), (pan.width * 0.5, 0), (pan.width * 0.62, pan.height * 0.18)], fill=(232, 196, 40, 255))
paste_fit(pan, text_layer('CAVENDISH', 'ariblk.ttf', (250, 250, 250), spacing=4), (int(0.25 * S), int(0.32 * S), pan.width - int(0.25 * S), int(1.45 * S)))
paste_fit(pan, text_layer('WELLNESS CENTRE', 'arialbd.ttf', (230, 240, 230), spacing=6), (int(0.8 * S), int(1.45 * S), pan.width - int(0.8 * S), int(1.85 * S)))
pan = pan.rotate(-90, expand=True)
img.alpha_composite(pan, (int((-3.6 + RW / 2) * S - pan.width / 2), int((RL / 2) * S - pan.height / 2)))


def leaf_layer(size_px, color):
    from generate_national_logos import LEAF_R
    L = Image.new('RGBA', (size_px, size_px), (0, 0, 0, 0))
    pts = LEAF_R + [(1 - x, y) for x, y in reversed(LEAF_R)]
    ImageDraw.Draw(L).polygon([(x * size_px, y * size_px) for x, y in pts], fill=color)
    return L


# ai lati del cerchio: la foglia d'acero e lo stemma generico dei Marauders (scudo con la M)
lf = leaf_layer(int(2.4 * S), (204, 30, 38, 235)).rotate(-90, expand=True)
img.alpha_composite(lf, (int((0.6 + RW / 2) * S - lf.width / 2), int((-7.6 + RL / 2) * S - lf.height / 2)))
em = Image.new('RGBA', (int(2.2 * S), int(2.2 * S)), (0, 0, 0, 0))
ed = ImageDraw.Draw(em)
ed.polygon([(em.width * 0.5, em.height), (0, em.height * 0.35), (em.width * 0.1, 0), (em.width * 0.9, 0), (em.width, em.height * 0.35)], fill=(110, 28, 40, 235))
paste_fit(em, text_layer('M', 'ariblk.ttf', (240, 200, 60)), (int(em.width * 0.2), int(em.height * 0.08), int(em.width * 0.8), int(em.height * 0.7)))
em = em.rotate(-90, expand=True)
img.alpha_composite(em, (int((0.6 + RW / 2) * S - em.width / 2), int((7.6 + RL / 2) * S - em.height / 2)))

sc = Image.new('RGBA', img.size, (0, 0, 0, 0))
sd = ImageDraw.Draw(sc)
for _ in range(1300):                                     # segni delle ruote
    px, py = random.uniform(0, W), random.uniform(0, H)
    ln = random.uniform(20, 160); a0 = random.uniform(0, 180)
    sd.arc([px - ln, py - ln, px + ln, py + ln], a0, a0 + random.uniform(10, 50), fill=(40, 60, 90, random.randint(6, 12)), width=random.randint(1, 3))
img.alpha_composite(sc.filter(ImageFilter.GaussianBlur(1.0)))
save(img.convert('RGB'), 'rink_color.jpg', quality=90)
save(normal_from_height(n1 * 0.25 + n2 * 0.15 - grid.astype(np.float32) * 0.3, 0.8), 'rink_normal.jpg', quality=85)

# ================================================================== 2. BALAUSTRE bianche con lo zoccolo giallo e le pubblicità locali
print('balaustre')


def board_strip(w=4096, h=256, panels=()):
    n = resized_noise(64, 512, 1.8, h, w)
    arr = np.zeros((h, w, 3), np.float32) + np.array([242, 242, 240], np.float32)
    arr += ((n - 0.5) * 6)[..., None]
    img = to_img(arr).convert('RGBA')
    d = ImageDraw.Draw(img)
    pxm = w / 18.5
    for xm in np.arange(0, 18.5, 2.44):
        x = int(xm * pxm)
        d.rectangle([x - 2, 0, x + 2, h], fill=(210, 210, 208, 255))
    d.rectangle([0, h - 30, w, h], fill=YELLOW + (255,))   # zoccolo giallo
    for xm, wm, fn in panels:
        fn(img, int(xm * pxm), 22, int((xm + wm) * pxm), h - 44)
    sc = Image.new('RGBA', img.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(sc)
    for _ in range(240):
        x, y = random.uniform(0, w), random.uniform(h * 0.45, h - 30)
        r = random.uniform(3, 8)
        sd.ellipse([x - r, y - r * 0.6, x + r, y + r * 0.6], fill=(30, 30, 40, random.randint(14, 40)))
    img.alpha_composite(sc.filter(ImageFilter.GaussianBlur(0.8)))
    return img


def ad(title, sub, bg, fg, sub_fg=None, fnt='ariblk.ttf', border=None):
    def fn(img, x0, y0, x1, y1):
        d = ImageDraw.Draw(img)
        d.rectangle([x0, y0, x1, y1], fill=bg + (255,), outline=(border or bg) + (255,), width=6)
        hh = y1 - y0
        paste_fit(img, text_layer(title, fnt, fg, spacing=4), (x0 + 18, y0 + 8, x1 - 18, y0 + hh * 0.64))
        if sub:
            paste_fit(img, text_layer(sub, 'arialbd.ttf', sub_fg or fg, spacing=3), (x0 + 18, y0 + hh * 0.68, x1 - 18, y1 - 6))
    return fn


ADS = [
    ad('ISLAND AUTO REPAIR', 'BRUDENELL • P.E.I.', WHITE, (190, 30, 40), (60, 60, 60), border=(190, 30, 40)),
    ad('KINGS COUNTY', 'FARMS & PRODUCE', (36, 110, 54), WHITE),
    ad("MEL'S", 'CONVENIENCE • GAS', WHITE, (200, 30, 40), (40, 40, 40), border=(40, 60, 150)),
    ad('HARBOURSIDE', 'REAL ESTATE', (28, 48, 110), WHITE),
    ad('RED SANDS', 'EXCAVATING LTD.', (170, 40, 30), WHITE),
    ad('IT\'S JUST A GAME!', 'MONTAGUE MINOR HOCKEY', WHITE, (30, 30, 30), (110, 28, 40), border=(30, 30, 30)),
]
save(board_strip(panels=[(1.2, 4.0, ADS[0]), (7.3, 3.6, ADS[1]), (13.2, 3.8, ADS[2])]), 'boards_a.jpg')
save(board_strip(panels=[(1.6, 3.8, ADS[3]), (7.4, 3.6, ADS[1]), (13.0, 4.0, ADS[4])]), 'boards_b.jpg')
save(board_strip(panels=[(1.0, 3.6, ADS[1]), (5.6, 3.6, ADS[5]), (10.4, 3.6, ADS[1]), (14.6, 3.6, ADS[3])]), 'boards_center.jpg')
save(board_strip(1024, 256), 'boards_corner.jpg')

# ================================================================== 3. PARETE DEI CARTELLONI (lato panchine): sponsor locali generici
print('cartelloni')
NAMES = [('GOOD SPORTS', 'AUTO GLASS'), ('THINGS TO RENT', 'TOOLS • TRAILERS'), ('BAYVIEW', 'ELECTRIC'), ('COVE', 'INSURANCE'),
         ('SEASIDE PIZZA', 'DELIVERY'), ('NORTHSHORE', 'HEATING'), ('VALLEY', 'TREE CARE'), ('TOWN SQUARE', 'PHARMACY'),
         ('LOBSTER POT', 'RESTAURANT'), ('ISLAND', 'GRAPHICS'), ('CARDIGAN', 'EXCAVATORS'), ('TINA\'S', 'CUT ABOVE'),
         ('POTATO ROW', 'PRODUCERS'), ('MARITIME', 'TRUCKING'), ('SUPER SAVE', 'GROCERY'), ('SPEEDY', 'WINDSHIELDS'),
         ('ROYAL', 'DAIRY'), ('MAIN STREET', 'PUB'), ('FAIR ISLE', 'MOTORS'), ('HILLSIDE', 'LANDSCAPING'),
         ('A TOUCH OF GOLD', 'JEWELLERY'), ('PURE SPRING', 'WATER'), ('ATLANTIC', 'FUELS'), ('RIVERSIDE', 'CHILDCARE')]
PAL = [(WHITE, (190, 30, 40)), ((28, 48, 110), WHITE), (WHITE, (36, 110, 54)), ((246, 200, 30), (30, 30, 30)), ((20, 20, 22), WHITE),
       (WHITE, (28, 48, 110)), ((190, 30, 40), WHITE), ((36, 110, 54), WHITE), ((230, 120, 30), WHITE), (WHITE, (20, 20, 22))]


def ad_wall(seed, w=2048, h=1024):
    """Pannello di 12 x 6 m: tre file di cartelloni di misure diverse, appesi fitti sul muro bianco."""
    rnd = random.Random(seed)
    img = Image.new('RGBA', (w, h), (236, 236, 232, 255))
    d = ImageDraw.Draw(img)
    pxm = w / 12.0
    rows = [(0.15, 1.75), (2.05, 1.65), (3.95, 1.55)]
    for y0, hh in rows:
        x = 0.15
        while x < 11.7:
            ww = rnd.choice([1.6, 1.9, 2.2, 2.6])
            if x + ww > 11.85:
                ww = 11.85 - x
            if ww < 1.0:
                break
            bg, fg = rnd.choice(PAL)
            t, s = rnd.choice(NAMES)
            X0, Y0, X1, Y1 = int(x * pxm), int(y0 * pxm), int((x + ww - 0.08) * pxm), int((y0 + hh) * pxm)
            d.rectangle([X0, Y0, X1, Y1], fill=bg + (255,), outline=(120, 120, 120, 255), width=3)
            if rnd.random() < 0.35:                         # banda colorata
                d.rectangle([X0, Y0, X1, Y0 + (Y1 - Y0) * 0.22], fill=rnd.choice(PAL)[1] + (255,))
                paste_fit(img, text_layer(t, 'ariblk.ttf', fg if fg != bg else BLACK, spacing=3), (X0 + 14, Y0 + (Y1 - Y0) * 0.28, X1 - 14, Y0 + (Y1 - Y0) * 0.7))
            else:
                paste_fit(img, text_layer(t, rnd.choice(['ariblk.ttf', 'arialbd.ttf', 'georgiab.ttf']), fg, spacing=3), (X0 + 14, Y0 + 10, X1 - 14, Y0 + (Y1 - Y0) * 0.6))
            paste_fit(img, text_layer(s, 'arial.ttf', fg if rnd.random() < 0.7 else (90, 90, 90), spacing=2), (X0 + 20, Y0 + (Y1 - Y0) * 0.72, X1 - 20, Y1 - 10))
            x += ww
    sc = np.asarray(img).astype(np.float32)
    sc[..., :3] += ((fft_noise(h, w, beta=2.2)[..., None] - 0.5) * 8)
    return to_img(sc[..., :3])


for k in range(3):
    save(ad_wall(40 + k), f'ads_wall_{k}.jpg', quality=86)

# targhe ovali nere degli sponsor (sotto i cartelloni)
for k, (t, s) in enumerate([('GRAND HARBOUR', 'ACCOUNTANTS'), ("MACLEAN'S", 'READY MIX'), ('KINGS', 'CHRYSLER'), ('COX & PALMER', 'LAW')]):
    p = Image.new('RGBA', (512, 256), (0, 0, 0, 0))
    pd = ImageDraw.Draw(p)
    pd.ellipse([4, 4, 507, 251], fill=(24, 24, 26, 255), outline=(200, 200, 200, 255), width=6)
    paste_fit(p, text_layer(t, 'georgiab.ttf', (220, 220, 220), spacing=2), (90, 70, 422, 140))
    paste_fit(p, text_layer(s, 'arial.ttf', (190, 190, 190), spacing=2), (130, 150, 382, 190))
    bg = Image.new('RGBA', p.size, (236, 236, 232, 255)); bg.alpha_composite(p)
    save(bg, f'plaque_{k}.jpg', quality=86)

# ================================================================== 4. PARETI E TETTO
print('pareti e tetto')
# blocchi di cemento bianchi (40 x 20 cm), tile di 4 x 4 m
Wb = 1024
blk = np.zeros((Wb, Wb, 3), np.float32) + np.array([232, 234, 232], np.float32)
yy, xx = np.mgrid[0:Wb, 0:Wb]
ppm = Wb / 4.0
row = (yy / (0.2 * ppm)).astype(int)
mort = ((yy % (0.2 * ppm)) < 3) | (((xx + (row % 2) * 0.2 * ppm) % (0.4 * ppm)) < 3)
blk[mort] -= 26
blk += ((fft_noise(Wb, Wb, beta=2.4) - 0.5) * 10)[..., None]
save(to_img(blk), 'block_wall.jpg')
save(normal_from_height(mort.astype(np.float32) * -0.6 + fft_noise(Wb, Wb, beta=2.4) * 0.2, 0.8), 'block_wall_n.jpg', quality=85)
# lamiera grigio chiaro delle pareti alte (nervature verticali)
Wm = 512
x2 = np.arange(Wm)[None, :]
met = np.zeros((Wm, Wm, 3), np.float32) + np.array([206, 208, 208], np.float32)
met += (np.where((x2 % 64) < 10, -22, 0) + np.where((x2 % 64) == 10, 12, 0))[..., None]
met += ((fft_noise(Wm, Wm, beta=2.2) - 0.5) * 8)[..., None]
save(to_img(met), 'metal_wall.jpg')
# intradosso: pannelli coibentati grigio-azzurri con le reggette argentate e gli arcarecci (tile 4 x 4 m)
roof = np.zeros((512, 512, 3), np.float32) + np.array([118, 128, 140], np.float32)
y3 = np.arange(512)[:, None]
x3 = np.arange(512)[None, :]
roof += np.where((y3 % 128) < 4, 70, 0)[..., None]                   # reggette chiare
roof += np.where((x3 % 256) < 10, -30, 0)[..., None]                 # arcarecci scuri
roof += ((fft_noise(512, 512, beta=2.0) - 0.5) * 12)[..., None]
save(to_img(roof), 'roof_under.jpg')

# ================================================================== 5. STRISCIONI, STENDARDI, BANDIERE
print('striscioni')
b = Image.new('RGBA', (2048, 256), MAROON + (255,))
paste_fit(b, text_layer('HOME OF THE MONTAGUE MARAUDERS', 'ariblk.ttf', (245, 235, 225), spacing=8), (60, 40, 1988, 216))
save(banner_finish(b), 'banner_home.jpg', quality=86)
b = Image.new('RGBA', (2048, 256), (240, 240, 236, 255))
ImageDraw.Draw(b).rectangle([0, 0, 2048, 40], fill=(28, 48, 110, 255)); ImageDraw.Draw(b).rectangle([0, 216, 2048, 256], fill=(28, 48, 110, 255))
paste_fit(b, text_layer('WELCOME TO MONTAGUE • INLINE HOCKEY', 'ariblk.ttf', (28, 48, 110), spacing=8), (60, 56, 1988, 200))
save(banner_finish(b), 'banner_welcome.jpg', quality=86)
# stendardi dei titoli appesi sopra la tribuna
for k, (bg, t, y) in enumerate([(MAROON, 'CHAMPIONS', '2019'), ((60, 40, 110), 'P.E.I. CUP', '2022'), (WHITE, 'MARITIME', '2017'), ((28, 48, 110), 'ATLANTIC', '2024')]):
    w, h = 256, 512
    p = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    pd = ImageDraw.Draw(p)
    pd.polygon([(0, 0), (w, 0), (w, h * 0.8), (w / 2, h), (0, h * 0.8)], fill=bg + (255,), outline=(230, 200, 80, 255))
    fg = (30, 30, 30) if bg == WHITE else (245, 240, 230)
    paste_fit(p, text_layer(t, 'ariblk.ttf', fg, spacing=2), (20, 120, w - 20, 200))
    paste_fit(p, text_layer(y, 'ariblk.ttf', (230, 190, 60), spacing=2), (40, 230, w - 40, 330))
    pd.ellipse([w / 2 - 34, 30, w / 2 + 34, 98], fill=(230, 190, 60, 255))
    out = Image.new('RGBA', (w, h), (232, 232, 228, 255)); out.alpha_composite(p)
    save(out, f'pennant_{k}.jpg', quality=86)
# bandiere sopra la sala della testata: Canada, Stati Uniti, Isola del Principe Edoardo (semplificata), Nuova Scozia (semplificata)
import generate_national_logos as NL
fw, fh = 600, 300
f = Image.new('RGB', (fw, fh), WHITE); NL.canada(ImageDraw.Draw(f), fw, fh)
d = ImageDraw.Draw(f); d.rectangle([0, 0, fw * 0.25, fh], fill=(213, 43, 30)); d.rectangle([fw * 0.75, 0, fw, fh], fill=(213, 43, 30))
d.rectangle([fw * 0.25, 0, fw * 0.75, fh], fill=WHITE)
sz = fh * 0.8; x0, y0 = fw / 2 - sz / 2, fh / 2 - sz * 0.47
pts = NL.LEAF_R + [(1 - x, y) for x, y in reversed(NL.LEAF_R)]
d.polygon([(x0 + x * sz, y0 + y * sz) for x, y in pts], fill=(213, 43, 30))
save(f, 'flag_canada.jpg', quality=88)
f = Image.new('RGB', (int(fh * 1.9), fh), WHITE)
d = ImageDraw.Draw(f)
for i in range(13):
    d.rectangle([0, i * fh / 13, f.width, (i + 1) * fh / 13], fill=(178, 34, 52) if i % 2 == 0 else WHITE)
d.rectangle([0, 0, f.width * 0.4, fh * 7 / 13], fill=(60, 59, 110))
for r in range(9):
    for k in range(6 if r % 2 == 0 else 5):
        NL.star(d, f.width * 0.4 / 12 * (2 * k + 1 + (r % 2)), fh * 7 / 13 / 10 * (r + 1), fh * 0.022, WHITE)
save(f, 'flag_usa.jpg', quality=88)
f = Image.new('RGB', (fw, fh), WHITE)
d = ImageDraw.Draw(f)
d.rectangle([0, 0, fw, fh * 0.32], fill=(206, 32, 41))
d.polygon([(fw * 0.4, fh * 0.06), (fw * 0.6, fh * 0.06), (fw * 0.56, fh * 0.26), (fw * 0.44, fh * 0.26)], fill=(232, 186, 40))
for i, x in enumerate((0.25, 0.42, 0.58, 0.75)):
    s_ = 1.0 if i == 0 else 0.7
    d.polygon([(fw * x, fh * (0.42 if i == 0 else 0.5)), (fw * x - fh * 0.12 * s_, fh * 0.78), (fw * x + fh * 0.12 * s_, fh * 0.78)], fill=(40, 120, 50))
d.rectangle([0, fh * 0.82, fw, fh * 0.86], fill=(40, 120, 50))
for k in range(16):
    d.rectangle([k * fw / 16, fh * 0.92, (k + 0.5) * fw / 16, fh], fill=(206, 32, 41))
save(f, 'flag_pei.jpg', quality=88)
f = Image.new('RGB', (fw, fh), WHITE)
d = ImageDraw.Draw(f)
t = fh * 0.12
d.polygon([(0, 0), (t, 0), (fw, fh - t), (fw, fh), (fw - t, fh), (0, t)], fill=(0, 82, 160))
d.polygon([(fw, 0), (fw - t, 0), (0, fh - t), (0, fh), (t, fh), (fw, t)], fill=(0, 82, 160))
d.rectangle([fw / 2 - fh * 0.22, fh / 2 - fh * 0.22, fw / 2 + fh * 0.22, fh / 2 + fh * 0.22], fill=(232, 186, 40), outline=(206, 32, 41), width=8)
save(f, 'flag_ns.jpg', quality=88)
print('fatto')
