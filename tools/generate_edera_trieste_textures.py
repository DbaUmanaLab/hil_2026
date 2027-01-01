"""Genera le texture del Palasport Pikelc (Trieste) in assets/textures/edera_trieste/.
Uso (dalla cartella del progetto): python tools/generate_edera_trieste_textures.py .
Richiede numpy e Pillow; usa i font di Windows (C:/Windows/Fonts).
Le bandiere italiana e slovena sono riusate da assets/textures/forli/flags/.
"""
import sys, os, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from texture_common import fft_noise, normal_from_height, to_img, text_layer, paste_fit, banner_finish

ROOT = sys.argv[1]
OUT = os.path.join(os.environ.get('HIL_OUT') or ROOT, 'assets', 'textures', 'edera_trieste')
os.makedirs(OUT, exist_ok=True)
random.seed(1904)
LOGO = Image.open(os.path.join(ROOT, 'assets', 'logos', 'edera_trieste.png')).convert('RGBA')
LOGO = LOGO.crop(LOGO.getbbox())
RED, GREEN, NAVY = (215, 38, 46), (29, 122, 58), (34, 52, 92)
FRAME_GREEN = (36, 84, 60)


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


# ================================================================== 1. PISTA: piastrelle azzurro chiaro, linee sottili scure
print('pista')
RW, RL = 36.0, 72.0
W, H = 2048, 4096
S = W / RW
base = resized_noise(1024, 512, 2.3, H, W)
fine = resized_noise(1024, 512, 1.2, H, W)
X = (np.arange(W)[None, :] + 0.5) / S - RW / 2
Z = (np.arange(H)[:, None] + 0.5) / S - RL / 2
col = np.zeros((H, W, 3), np.float32) + np.array([198, 213, 226], np.float32)
col += ((base - 0.5) * 16)[..., None] + ((fine - 0.5) * 6)[..., None]
TILE = 0.25
gx = (np.abs(((X / TILE) % 1) - 0.5) > 0.47)
gz = (np.abs(((Z / TILE) % 1) - 0.5) > 0.47)
col[np.broadcast_to(gx | gz, (H, W))] *= 0.965
CR = 7.5
cx_, cz_ = RW / 2 - CR, RL / 2 - CR
outside = (np.abs(X) > cx_) & (np.abs(Z) > cz_) & (((np.abs(X) - cx_) ** 2 + (np.abs(Z) - cz_) ** 2) > CR ** 2)
col[outside] *= 0.8

SS = 2
line_m = Image.new('L', (W * SS, H * SS), 0)
ld = ImageDraw.Draw(line_m)
P = lambda x, z: ((x + RW / 2) * S * SS, (z + RL / 2) * S * SS)


def rect(d, x0, z0, x1, z1):
    a, b = P(x0, z0), P(x1, z1)
    d.rectangle([min(a[0], b[0]), min(a[1], b[1]), max(a[0], b[0]), max(a[1], b[1])], fill=255)


def ring(d, x, z, r, wdt):
    c = P(x, z); R = r * S * SS
    d.ellipse([c[0] - R, c[1] - R, c[0] + R, c[1] + R], outline=255, width=max(1, int(wdt * S * SS)))


rect(ld, -RW / 2, -0.04, RW / 2, 0.04)                 # linea centrale sottile
ring(ld, 0, 0, 4.5, 0.05)
for sgn in (-1, 1):
    rect(ld, -RW / 2 + 1.6, sgn * 31 - 0.03, RW / 2 - 1.6, sgn * 31 + 0.03)
    # area di porta rettangolare, solo il contorno (come nelle foto)
    z0, z1 = sgn * 31, sgn * (31 - 1.4)
    for (a, b, c, d) in [(-1.6, z0, -1.56, z1), (1.56, z0, 1.6, z1), (-1.6, z1 - 0.02, 1.6, z1 + 0.02)]:
        rect(ld, a, min(b, d), c, max(b, d))
    for x in (-8.5, 8.5):
        ring(ld, x, sgn * 21, 4.5, 0.05)
        rect(ld, x - 0.12, sgn * 21 - 0.12, x + 0.12, sgn * 21 + 0.12)
        rect(ld, x - 0.1, sgn * 9.5 - 0.1, x + 0.1, sgn * 9.5 + 0.1)
lm = np.asarray(line_m.resize((W, H), Image.LANCZOS)).astype(np.float32)[..., None] / 255
col = col * (1 - lm * 0.7) + np.array(NAVY, np.float32) * lm * 0.7

img = to_img(col).convert('RGBA')
sc = Image.new('RGBA', img.size, (0, 0, 0, 0))
sd = ImageDraw.Draw(sc)
for _ in range(1800):                                  # segni di ruote
    px, py = random.uniform(0, W), random.uniform(0, H)
    ln = random.uniform(20, 160); a0 = random.uniform(0, 180)
    sd.arc([px - ln, py - ln, px + ln, py + ln], a0, a0 + random.uniform(15, 60), fill=(50, 70, 90, random.randint(8, 22)), width=random.randint(1, 3))
img.alpha_composite(sc.filter(ImageFilter.GaussianBlur(1.0)))
save(img.convert('RGB'), 'rink_color.jpg', quality=90)
hn = base * 0.5 + fine * 0.3 + (gx | gz).astype(np.float32) * -0.2
save(normal_from_height(np.broadcast_to(hn, (H, W)) * 2.5, 1.0), 'rink_normal.jpg', quality=85)

# ================================================================== 2. BALAUSTRE: pannelli crema senza sponsor, zoccolo azzurro; sulle testate qualche pannello cambiato
print('balaustre')


def board_strip(w=4096, h=256, panels=()):
    n = resized_noise(64, 512, 1.8, h, w)
    arr = np.zeros((h, w, 3), np.float32) + np.array([236, 233, 213], np.float32)
    arr += ((n - 0.5) * 12)[..., None]
    img = to_img(arr).convert('RGBA')
    d = ImageDraw.Draw(img)
    pxm = w / 18.5
    for xm in np.arange(0, 18.5, 2.0):
        x = int(xm * pxm)
        d.line([(x, 0), (x, h)], fill=(196, 194, 178, 255), width=3)
    d.rectangle([0, h - 42, w, h], fill=(78, 138, 206, 255))     # zoccolo azzurro
    d.rectangle([0, h - 44, w, h - 42], fill=(50, 96, 158, 255))
    d.rectangle([0, 0, w, 5], fill=(222, 220, 204, 255))
    for xm, wm, fn in panels:
        fn(img, int(xm * pxm), 18, int((xm + wm) * pxm), h - 40)
    sc = Image.new('RGBA', img.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(sc)
    for _ in range(260):                                # segni dei dischi
        x, y = random.uniform(0, w), random.uniform(h * 0.4, h - 34)
        r = random.uniform(3, 9)
        sd.ellipse([x - r, y - r * 0.6, x + r, y + r * 0.6], fill=(40, 44, 50, random.randint(25, 70)))
    img.alpha_composite(sc.filter(ImageFilter.GaussianBlur(0.8)))
    return img


def spare(c):                                          # pannello sostituito: bianco o lilla, un po' diverso dagli altri
    def f(img, x0, y0, x1, y1):
        ImageDraw.Draw(img, 'RGBA').rectangle([x0 + 3, 5, x1 - 3, 211], fill=c)
    return f


save(board_strip(), 'boards_a.jpg')
save(board_strip(), 'boards_b.jpg')
save(board_strip(), 'boards_center.jpg')
save(board_strip(panels=[(2, 2, spare((214, 216, 224, 235))), (4, 2, spare((222, 224, 218, 235))), (12, 2, spare((206, 206, 220, 235)))]), 'boards_end.jpg')
save(board_strip(1024, 256), 'boards_corner.jpg')

# ================================================================== 3. PARETI E VETRATE
print('pareti')
# intonaco azzurro chiaro (tileable, 4 m x 4 m)
W = H = 512
n = fft_noise(H, W, beta=2.2)
wall = np.zeros((H, W, 3), np.float32) + np.array([196, 218, 236], np.float32)
wall += ((n - 0.5) * 14)[..., None]
save(to_img(wall), 'wall_blue.jpg')

# vetrata a tutta altezza: cella 3 m x 3 m con montanti verdi, cielo e alberi fuori
W = H = 512
cell = Image.new('RGB', (W, H))
cd = ImageDraw.Draw(cell)
for y in range(H):
    t = y / H
    cd.line([(0, y), (W, y)], fill=(int(206 + 30 * t), int(226 + 20 * t), int(240 + 10 * t)))
tr = Image.new('RGBA', (W, H), (0, 0, 0, 0))
td = ImageDraw.Draw(tr)
for _ in range(70):                                     # chiome degli alberi
    x, y = random.uniform(-40, W + 40), random.uniform(H * 0.25, H * 0.9)
    r = random.uniform(30, 80)
    g = random.randint(70, 120)
    td.ellipse([x - r, y - r, x + r, y + r], fill=(int(g * 0.55), g, int(g * 0.5), 210))
for _ in range(12):                                     # tronchi
    x = random.uniform(0, W)
    td.line([(x, H * 0.55), (x + random.uniform(-10, 10), H)], fill=(70, 60, 50, 200), width=random.randint(4, 8))
cell.paste(tr.filter(ImageFilter.GaussianBlur(2.5)), (0, 0), tr.filter(ImageFilter.GaussianBlur(2.5)))
ca = np.asarray(cell).astype(np.float32)
ca = ca * 0.82 + np.array([230, 240, 248], np.float32) * 0.18   # riflesso del vetro
cell = to_img(ca)
cd = ImageDraw.Draw(cell)
cd.rectangle([0, 0, W, 14], fill=FRAME_GREEN); cd.rectangle([0, H - 14, W, H], fill=FRAME_GREEN)
cd.rectangle([0, 0, 14, H], fill=FRAME_GREEN); cd.rectangle([W - 14, 0, W, H], fill=FRAME_GREEN)
cd.rectangle([0, H // 2 - 5, W, H // 2 + 5], fill=FRAME_GREEN)
save(cell, 'facade_glass.jpg')

# finestre a nastro in alto (cella 2,4 m x 1,6 m)
W, H = 480, 320
win = Image.new('RGB', (W, H), (224, 238, 246))
wd = ImageDraw.Draw(win)
for y in range(H):
    wd.line([(0, y), (W, y)], fill=(int(214 + 26 * y / H), int(232 + 14 * y / H), 246))
for _ in range(10):
    x, y, r = random.uniform(0, W), random.uniform(H * 0.5, H), random.uniform(20, 50)
    wd.ellipse([x - r, y - r, x + r, y + r], fill=(110, 140, 100))
win = win.filter(ImageFilter.GaussianBlur(2))
wd = ImageDraw.Draw(win)
wd.rectangle([0, 0, W, 16], fill=FRAME_GREEN); wd.rectangle([0, H - 16, W, H], fill=FRAME_GREEN)
wd.rectangle([0, 0, 16, H], fill=FRAME_GREEN); wd.rectangle([W - 16, 0, W, H], fill=FRAME_GREEN)
save(win, 'ribbon_window.jpg')

# ================================================================== 4. STRISCIONI
print('striscioni')


def brush(text, color, size=300):                       # scritta a mano, a pennello
    return text_layer(text, 'segoescb.ttf', color, size=size)


def polet(w, h, small):                                 # telo blu del Polet, la societa' di casa, con l'anno in azzurro
    img = Image.new('RGBA', (w, h), (30, 52, 142, 255))
    sw = Image.new('RGBA', img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(sw)
    for i in range(5):
        r = w * (0.25 + 0.12 * i); d.arc([w * 0.75 - r, h * 0.55 - r, w * 0.75 + r, h * 0.55 + r], 150, 330, fill=(58, 86, 186, 110), width=int(w * 0.018))
    img.alpha_composite(sw.filter(ImageFilter.GaussianBlur(2)))
    y = h * (0.34 if small else 0.10)
    paste_fit(img, brush('1967', (112, 134, 208)), (int(w * 0.47), int(y - h * 0.03), int(w * 0.97), int(y + h * 0.48)))
    paste_fit(img, brush('Polet', (238, 242, 250)), (int(w * 0.07), int(y + h * 0.06), int(w * 0.62), int(y + h * (0.56 if small else 0.74))))
    if small:
        paste_fit(img, text_layer('zsšdi', 'arialbd.ttf', (225, 232, 246)), (int(w * 0.06), int(h * 0.08), int(w * 0.24), int(h * 0.27)))
        paste_fit(img, text_layer('ZKB', 'ariblk.ttf', (238, 242, 250)), (int(w * 0.70), int(h * 0.09), int(w * 0.93), int(h * 0.25)))
    return banner_finish(img)


save(polet(1024, 600, True), 'telo_polet_a.jpg', quality=86)
save(polet(1024, 460, False), 'telo_polet_b.jpg', quality=86)

# parapetto della galleria: bianco, lungo 10,7 m, con ZKB, FVG e ZSŠDI
W, H = 2048, 212
g = Image.new('RGBA', (W, H), (232, 233, 232, 255)); d = ImageDraw.Draw(g)
for x in (0, 512, 1024, 1536):
    d.line([(x, 0), (x, H)], fill=(206, 208, 208), width=3)
d.rectangle([470, 46, 584, 166], fill=(52, 88, 104)); d.rectangle([528, 46, 584, 104], fill=(232, 168, 44))
paste_fit(g, text_layer('ZKB', 'ariblk.ttf', (44, 78, 96)), (604, 48, 850, 164))
d.rectangle([1010, 36, 1150, 176], fill=(32, 48, 112))
for i, t in enumerate(('FRIULI', 'VENEZIA', 'GIULIA')):
    paste_fit(g, text_layer(t, 'arialbd.ttf', (236, 240, 248)), (1022, 50 + i * 38, 1138, 80 + i * 38), 'left')
d.ellipse([1340, 30, 1436, 126], fill=(28, 120, 176)); d.pieslice([1340, 30, 1436, 126], 300, 120, fill=(110, 176, 60)); d.ellipse([1374, 56, 1410, 92], fill=(240, 244, 244))
paste_fit(g, text_layer('zsšdi', 'arialbd.ttf', (28, 84, 150)), (1310, 124, 1470, 196))
save(g, 'galleria.jpg', quality=90)

# telo crema della testata con il monogramma SB
W, H = 1024, 720
n = resized_noise(90, 128, 2.4, H, W); f = np.sin(np.arange(W)[None, :] / W * 2 * np.pi * 9 + 3 * n) * 5
g = to_img(np.array([212, 204, 188], np.float32) + (f + (n - .5) * 22)[..., None]).convert('RGBA'); d = ImageDraw.Draw(g)
for y in (238, 478):
    d.line([(0, y), (W, y)], fill=(176, 168, 152, 255), width=3)
paste_fit(g, text_layer('S', 'arialbd.ttf', (214, 108, 54)), (400, 92, 512, 240)); paste_fit(g, text_layer('B', 'arialbd.ttf', (150, 138, 126)), (492, 92, 610, 240))
paste_fit(g, text_layer('INTERNATIONAL CUP', 'arialbd.ttf', (120, 110, 100), spacing=3), (400, 252, 612, 276))
save(g, 'telo_sb.jpg', quality=88)

# tredici manifesti di pattinaggio artistico: figure disegnate (nessuna persona vera)
PW, PH = 300, 620
POSES = {                                               # bacino, spalle, testa, mani, piedi (0..1), ginocchia
    'su': dict(hip=(.50, .52), neck=(.50, .30), head=(.50, .225), hands=[((.36, .25), (.30, .10)), ((.66, .36), (.76, .46))], legs=[((.49, .70), (.47, .88)), ((.55, .69), (.60, .86))]),
    'angelo': dict(hip=(.50, .50), neck=(.34, .36), head=(.27, .30), hands=[((.22, .42), (.10, .44)), ((.46, .24), (.56, .12))], legs=[((.50, .69), (.49, .88)), ((.70, .42), (.88, .32))]),
    'giro': dict(hip=(.50, .50), neck=(.50, .29), head=(.51, .215), hands=[((.34, .33), (.20, .24)), ((.67, .33), (.82, .25))], legs=[((.49, .69), (.48, .88)), ((.62, .62), (.52, .72))]),
    'fiero': dict(hip=(.50, .51), neck=(.48, .29), head=(.47, .215), hands=[((.35, .40), (.44, .50)), ((.64, .28), (.74, .14))], legs=[((.46, .70), (.44, .88)), ((.57, .70), (.62, .88))]),
    'salto': dict(hip=(.50, .48), neck=(.53, .27), head=(.55, .195), hands=[((.40, .34), (.52, .38)), ((.66, .33), (.56, .40))], legs=[((.48, .66), (.50, .84)), ((.40, .60), (.24, .70))]),
}
SUITS = [((52, 96, 176), 1), ((36, 120, 190), 0), ((206, 92, 34), 1), ((40, 150, 140), 1), ((64, 72, 120), 0), ((178, 196, 214), 0), ((196, 34, 40), 1), ((236, 236, 232), 0), ((226, 84, 62), 1), ((220, 158, 176), 1), ((28, 30, 36), 1), ((74, 60, 130), 0), ((178, 34, 90), 1)]
ORDER = ['fiero', 'angelo', 'su', 'giro', 'salto', 'fiero', 'giro', 'angelo', 'su', 'salto', 'giro', 'fiero', 'su']
sheet = Image.new('RGB', (PW * 13, PH))
for i, (suit, dress) in enumerate(SUITS):
    k = 2; w, h = PW * k, PH * k
    n = resized_noise(60, 30, 2.2, h, w); bg = np.zeros((h, w, 3), np.float32)
    yy = np.arange(h)[:, None] / h
    bg[:] = np.array([196, 206, 216], np.float32); bg *= (0.86 + 0.2 * yy + (n - .5) * .16)[..., None]
    bg[int(h * .56):int(h * .66)] = (232, 230, 222); bg[int(h * .66):int(h * .685)] = (74, 128, 190); bg[int(h * .685):] = (206, 216, 224)
    im = to_img(bg).filter(ImageFilter.GaussianBlur(5)).convert('RGBA'); d = ImageDraw.Draw(im); P = POSES[ORDER[i]]; fl = -1 if i % 3 == 1 else 1
    q = lambda p: (w * (.5 + fl * (p[0] - .5)), h * p[1]); skin = [(226, 184, 158), (208, 160, 132), (196, 146, 118)][i % 3]; hair = [(54, 36, 26), (92, 60, 34), (30, 24, 22)][(i // 2) % 3]
    dark = tuple(int(c * .72) for c in suit); leg = tuple(int(c * .88) for c in skin) if dress else (30, 32, 40)

    def limb(a, b, r0, r1, c):
        a, b = q(a), q(b); dx, dy = b[0] - a[0], b[1] - a[1]
        for t in np.linspace(0, 1, 60):
            r = (r0 + (r1 - r0) * t) * w; x, y = a[0] + dx * t, a[1] + dy * t; d.ellipse([x - r, y - r, x + r, y + r], fill=c)
    sh = Image.new('RGBA', im.size, (0, 0, 0, 0)); fx, fy = q((.5, .915)); ImageDraw.Draw(sh).ellipse([fx - w * .26, fy - 10, fx + w * .26, fy + 16], fill=(60, 80, 100, 120)); im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(9))); d = ImageDraw.Draw(im)
    for j, (kn, ft) in enumerate(P['legs'][::-1]):
        c = tuple(int(v * (.86 if j == 0 else 1)) for v in leg); limb(P['hip'], kn, .060, .042, c); limb(kn, ft, .042, .026, c)
        b = (244, 242, 236) if dress else (26, 26, 30); limb(ft, (ft[0], ft[1] + .008), .036, .040, b); x, y = q(ft)
        for s_ in (-.045, .045):
            d.ellipse([x + w * s_ - 11, y + 22, x + w * s_ + 11, y + 44], fill=(190, 60, 50) if i % 2 else (70, 74, 84))
    el, hd = P['hands'][1]; limb(P['neck'], el, .036, .027, dark); limb(el, hd, .026, .017, skin)
    limb(P['neck'], P['hip'], .066, .054, suit); limb((P['neck'][0], P['neck'][1] + .01), (P['neck'][0], P['neck'][1] + .05), .080, .066, suit)
    if dress:
        hx, hy = q(P['hip']); d.polygon([(hx - w * .06, hy - h * .035), (hx + w * .06, hy - h * .035), (hx + w * .15, hy + h * .055), (hx + w * .05, hy + h * .075), (hx - w * .06, hy + h * .065), (hx - w * .14, hy + h * .05)], fill=dark)
    el, hd = P['hands'][0]; limb(P['neck'], el, .036, .027, suit); limb(el, hd, .026, .017, skin)
    limb(P['neck'], P['head'], .026, .026, skin); x, y = q(P['head']); d.ellipse([x - w * .058, y - h * .038, x + w * .058, y + h * .038], fill=skin); d.pieslice([x - w * .064, y - h * .045, x + w * .064, y + h * .036], 180, 360, fill=hair)
    if dress:
        d.ellipse([x - fl * w * .05 - w * .035, y - h * .05, x - fl * w * .05 + w * .035, y - h * .017], fill=hair)
    for _ in range(26):
        t = random.random(); a, b = q(P['neck']), q(P['hip']); x, y = a[0] + (b[0] - a[0]) * t + random.uniform(-.05, .05) * w, a[1] + (b[1] - a[1]) * t; d.ellipse([x - 3, y - 3, x + 3, y + 3], fill=(250, 246, 236, 255))
    im = im.resize((PW, PH), Image.LANCZOS)
    vt = text_layer('PATTINAGGIO ARTISTICO', 'arial.ttf', (206, 96, 52), spacing=10).rotate(90, expand=True); paste_fit(im, vt, (PW - 34, 40, PW - 10, PH - 60))
    d = ImageDraw.Draw(im); d.rectangle([0, 0, PW - 1, PH - 1], outline=(150, 152, 150), width=2); [d.ellipse([x - 4, y - 4, x + 4, y + 4], fill=(120, 122, 124)) for x in (10, PW - 11) for y in (10, PH - 11)]
    sheet.paste(im.convert('RGB'), (i * PW, 0))
save(sheet, 'manifesti.jpg', quality=88)

# cartello bianco della testata: disegno del campo
g = Image.new('RGB', (384, 288), (232, 232, 224)); d = ImageDraw.Draw(g); d.rectangle([3, 3, 380, 284], outline=(150, 150, 146), width=5)
d.rounded_rectangle([120, 54, 264, 196], 26, outline=(60, 84, 140), width=4); d.line([(120, 125), (264, 125)], fill=(60, 84, 140), width=3); d.ellipse([172, 105, 212, 145], outline=(60, 84, 140), width=3)
for y in (222, 242, 260):
    d.line([(110, y), (274, y)], fill=(120, 122, 126), width=4)
save(g, 'cartello.jpg')

# cartello di uscita di emergenza
ex = Image.new('RGB', (256, 128), (20, 140, 70))
ed = ImageDraw.Draw(ex)
ed.rectangle([150, 20, 236, 108], outline=(255, 255, 255), width=6)
ed.polygon([(40, 64), (100, 30), (100, 50), (140, 50), (140, 78), (100, 78), (100, 98)], fill=(255, 255, 255))
save(ex, 'exit_sign.jpg')
print('fatto')
