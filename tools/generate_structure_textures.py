"""Texture delle strutture dei palazzetti:
  common/glulam_beam.jpg, glulam_beam_n.jpg     lamellare: 7,2 m di trave; sopra i tre quarti con 24 lamelle da 4 cm (fianchi), sotto il
                                                quarto con la lamella singola (intradosso, arcarecci), v da 0 a 0,25
  vicenza/wall_block.jpg, wall_block_n.jpg      4 x 2 m di blocchi da 40 x 20 cm: spigoli morbidi, grana porosa, qualche sbeccatura
  vicenza/windows.jpg, windows_day.jpg          vetri di una campata da 5,3 x 2 m (sei lastre), di sera e di giorno
  cittadella/banners/impalcatura.jpg            telo davanti all'impalcatura delle riprese, 4,6 x 4,84 m
Uso:  python tools/generate_structure_textures.py .
"""
import os, sys, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from texture_common import fft_noise, normal_from_height
ROOT = os.path.abspath(sys.argv[1]); TX = os.path.join(ROOT, 'assets', 'textures')
R = random.Random(20); np.random.seed(20)
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 1e-6, None) ** (1 / 2.4) - .055)
def save(a, name, q=88):
    im = a if isinstance(a, Image.Image) else Image.fromarray(np.clip(a * 255 + .5, 0, 255).astype(np.uint8))
    p = os.path.join(TX, name); im.convert('RGB').save(p, quality=q, optimize=True, progressive=True); print(name, im.size, os.path.getsize(p) // 1024, 'KB')

# ---------------------------------------------------------------- lamellare
W, H, LAM, PX = 3072, 1280, 40, 3072 / 7.2
src = lin(np.asarray(Image.open(os.path.join(TX, 'common', 'bench_wood_color.jpg')).convert('RGB'), np.float32) / 255)      # 2,4 m, venatura in verticale
# la texture ha 16 doghe da 15 cm con le loro giunte: ogni lamella prende un pezzo solo, avanti e indietro (niente giunte in mezzo)
DOGHE = []
for k in range(16):
    d = src[:, k * 64 + 4:k * 64 + 60]; r = d.mean((1, 2)); dip = np.minimum(np.roll(r, 3), np.roll(r, -3)) - r; j = int(dip.argmax()); cut = [(j + q) % 1024 for q in (0, 512)]
    for c in cut:
        q = np.roll(d, -c - 8, 0)[:496]; q = q / q.mean((0, 1)); DOGHE.append(np.concatenate([q, q[::-1]]).transpose(1, 0, 2))      # 56 x 992, media 1
col = np.zeros((H, W, 3), np.float32); hm = np.zeros((H, W), np.float32); X = np.arange(W)
def tinta():
    k, w = R.uniform(.80, 1.17), R.uniform(-.045, .05); return np.array([.535 * k, (.212 + w * .6) * k, (.060 + w * .35) * k], np.float32)
def asse(y0, h, cuts, px_m):
    """una lamella alta h pixel, con i giunti a dita nei punti cuts"""
    v = np.arange(h); zig = 9 * (2 * np.abs((v / 7.0) % 1 - .5) - .5); segs = [(tinta(), R.choice(DOGHE), R.randrange(992), R.random()) for _ in cuts]
    edge = np.stack([c + zig for c in cuts], 1); idx = (X[None, :, None] >= edge[:, None, :]).sum(2) - 1; idx[idx < 0] = len(cuts) - 1      # la texture si ripete: prima del primo giunto c'è l'ultimo pezzo
    large = min(56, h / px_m * 1024 / 2.4) if h < 100 else 56
    for i, (t, d, ox, oy) in enumerate(segs):
        yy_ = np.clip(oy * (56 - large) + v / h * large, 0, 54.99); y0_ = yy_.astype(int); fy_ = (yy_ - y0_)[:, None, None]; xx_ = (ox + X * 1024 / 2.4 / PX).astype(int) % 992
        g = d[y0_][:, xx_] * (1 - fy_) + d[y0_ + 1][:, xx_] * fy_; m = idx == i; col[y0:y0 + h][m] = (g ** 1.15 * t)[m]
    d = np.abs(X[None, :, None] - edge[:, None, :]).min(2); q = np.clip(1.6 - d, 0, 1)[..., None]; col[y0:y0 + h] *= 1 - .45 * q; hm[y0:y0 + h] -= q[..., 0] * .5
for l in range(24):
    n = R.choice((1, 2, 2)); c0 = R.uniform(0, W); cuts = sorted((c0 + k * W / n + R.uniform(-150, 150)) % W for k in range(n)); asse(l * LAM, LAM, cuts, 1000)
    y = l * LAM; col[y:y + 2] *= .42; col[y + 2:y + 3] *= .8; hm[y:y + 2] -= 1; hm[y + 2] -= .5; hm[y - 1] -= .4
asse(960, 320, sorted((W * .2, W * .74)), 1000)
grain = srgb(col.mean(2)); grain = grain - np.asarray(Image.fromarray((grain * 255).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(6)), np.float32) / 255; hm += np.clip(grain * 4, -.5, .5)
save(srgb(col), 'common/glulam_beam.jpg', 86); save(normal_from_height(hm, 1.1), 'common/glulam_beam_n.jpg', 86)

# ---------------------------------------------------------------- blocchi: 512 pixel al metro
W, H = 2048, 1024; bw, bh = 204.8, 102.4; J = 2.6; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
row = np.floor(yy / bh); u = (xx + (row % 2) * bw / 2) % W; cx = np.floor(u / bw); fx = u - cx * bw; fy = yy - row * bh
e = np.minimum(np.minimum(fx, bw - fx), np.minimum(fy, bh - fy)); bid = (row * 10 + cx).astype(int)
fine, mid, big = fft_noise(H, W, beta=.7), fft_noise(H, W, beta=1.5), fft_noise(H, W, beta=2.3); fine, mid, big = [(a - a.mean()) / a.std() for a in (fine, mid, big)]
face = np.clip((e - J + mid * .25) / 5.5, 0, 1); face = np.sin(face * math.pi / 2)
tb = np.array([[1 + R.uniform(-.035, .03), R.uniform(-.5, .5), R.uniform(-1, 1), R.uniform(-1, 1)] for _ in range(100)], np.float32)[bid]
pori = np.clip(fine - 1.55, 0, 1.4)                       # forellini del calcestruzzo sotto la vernice
h = face * 5.2 + tb[..., 1] + tb[..., 2] * (fx / bw - .5) * .8 + tb[..., 3] * (fy / bh - .5) * .6 + (mid * .22 + fine * .20 - pori * .9) * (.4 + .6 * face)
nudo = np.zeros((H, W), np.float32)
for _ in range(4):                                       # sbeccature sugli spigoli
    b = R.randrange(100); r, c = divmod(b, 10); px = (c * bw - (r % 2) * bw / 2 + R.choice((4, bw - 4)) + R.uniform(-3, 3)) % W; py = (r * bh + R.choice((5, bh - 5))) % H; rad = R.uniform(9, 16)
    dx = (xx - px + W / 2) % W - W / 2; dy = (yy - py + H / 2) % H - H / 2; d = rad * (1 + .28 * mid + .10 * fine) - np.hypot(dx * .7, dy); m = np.clip(d / 3, 0, 1) * (e > J) * (bid == b); h -= m * (2.6 + .8 * fine); nudo = np.maximum(nudo, m)
base = np.array([.835, .815, .755], np.float32); c = base * (tb[..., :1] * (1 + big * .016 + mid * .010 + fine * .008 - pori * .10)[..., None])
fuga = 1 - np.clip((e - J + 1) / 3, 0, 1); c *= 1 - fuga[..., None] * np.array([.16, .17, .19]); c *= 1 - np.clip(big - 1.1, 0, 1)[..., None] * np.array([.05, .06, .08])
c = c * (1 - nudo[..., None]) + np.array([.42, .39, .35]) * (1 + .12 * fine + .1 * mid)[..., None] * nudo[..., None]
save(srgb(c), 'vicenza/wall_block.jpg', 86); save(normal_from_height(h, .55), 'vicenza/wall_block_n.jpg', 86)

# ---------------------------------------------------------------- vetri di sera: scuri, con le file di fari riflesse un po' diverse da lastra a lastra
W, H = 1536, 580; p = W / 6; im = np.zeros((H, W, 3), np.float32); y = np.linspace(0, 1, H)[:, None]
for k in range(6):
    a, b = int(k * p), int((k + 1) * p); x = np.linspace(0, 1, b - a)[None]; tx, ty, g = R.uniform(-.1, .1), R.uniform(-.06, .06), R.uniform(.85, 1.15)
    v = (.030 + .035 * (1 - y) ** 2 + .012 * (x * .6 + tx)) * g; f = np.repeat(v[..., None], 3, 2) * np.array([.82, .95, 1.25])
    for j in range(3):                                   # fari: macchie sfocate, una o due per fila, più deboli verso il basso
        for i in range(R.choice((1, 1, 2))):
            cxk, cyk, s = R.uniform(.12, .88), .16 + j * .17 + ty, .050 - j * .008; q = ((x - cxk) / s) ** 2 + ((y - cyk) / (s * .30)) ** 2
            f += (np.exp(-q) * (.20 - .05 * j) + np.exp(-q / 16) * .030)[..., None] * np.array([1, .95, .84])
    im[:, a:b] = f
dust = fft_noise(H, W, beta=1.6); im += ((dust - dust.min()) / np.ptp(dust) * .012 * (.4 + y))[..., None]
save(srgb(im), 'vicenza/windows.jpg', 88)
# di giorno: cielo velato, più chiaro in basso, con la polvere sui vetri
nubi = fft_noise(H, W, beta=2.8, sx=1.0, sy=.45); nubi = np.clip((nubi - nubi.mean()) / nubi.std() * .5 + .35, 0, 1)[..., None]; y3 = y[..., None]
sky = np.array([.50, .68, .92]) * (1 - y3) + np.array([.80, .88, .95]) * y3; sky = sky * (1 - nubi * .7) + np.array([.95, .96, .97]) * nubi * .7; sky *= (.97 - .10 * (dust - dust.min()) / np.ptp(dust) * (.3 + y))[..., None]
for k in range(6): sky[:, int(k * p):int((k + 1) * p)] *= R.uniform(.95, 1.0)
save(srgb(sky), 'vicenza/windows_day.jpg', 88)

# ---------------------------------------------------------------- telo dell'impalcatura
W, H = 1216, 1280; im = Image.new('RGBA', (W, H), (232, 230, 224, 255)); logo = Image.open(os.path.join(ROOT, 'assets', 'logos', 'cittadella.png')).convert('RGBA'); logo = logo.crop(logo.getbbox()); a = np.asarray(logo, np.float32)
rosso = (a[..., 0] > 150) & (a[..., 1] < 120); r_ = np.clip((a[..., 0] - a[..., 1]) / 195, 0, 1)[..., None]; blu = np.clip((110 - a[..., 0]) / 85, 0, 1)[..., None]      # sul telo lo stemma è granata e nero
n = 232 * (1 - r_ - blu).clip(0, 1) + np.array([78, 20, 32]) * r_ + np.array([30, 24, 27]) * blu; logo = Image.fromarray(np.dstack([n.clip(0, 255), a[..., 3]]).astype(np.uint8), 'RGBA')
k = 800 / logo.width; logo = logo.resize((800, int(logo.height * k)), Image.LANCZOS); im.alpha_composite(logo, ((W - 800) // 2, 150)); y1 = 150 + logo.height + 50
f = ImageFont.truetype(r'C:\Windows\Fonts\ariblk.ttf', 96); t = Image.new('RGBA', (1500, 160), (0, 0, 0, 0)); ImageDraw.Draw(t).text((40, 10), 'CITTADELLA HOCKEY', font=f, fill=(30, 24, 27, 255)); t = t.transform(t.size, Image.AFFINE, (1, .22, -20, 0, 1, 0), Image.BICUBIC); t = t.crop(t.getbbox()); t = t.resize((1030, 92), Image.LANCZOS)
d = ImageDraw.Draw(t); [d.rectangle([0, yy_, 1030, yy_ + 3], fill=(0, 0, 0, 0)) for yy_ in (44,)]      # caratteri tagliati a metà, come sul telo vero
im.alpha_composite(t, ((W - 1030) // 2, y1)); d = ImageDraw.Draw(im)
for x, y, w, h_ in ((800, 1010, 62, 88), (872, 1016, 62, 88), (806, 1112, 88, 62)):      # fogli fissati col nastro
    d.rectangle([x, y, x + w, y + h_], fill=(248, 248, 245, 255), outline=(190, 188, 182, 255)); [d.line([x + 8, q, x + w - R.randint(8, 24), q], fill=(120, 120, 125, 255), width=2) for q in range(y + 14, y + h_ - 8, 9)]
b = np.asarray(im.convert('RGB'), np.float32) / 255; s = fft_noise(H, W, beta=2.2); s = (s - s.mean()) / s.std(); st = fft_noise(H, W, beta=2, sx=1, sy=.12); st = (st - st.mean()) / st.std(); yv = np.linspace(0, 1, H)[:, None]
b *= (1 + s * .016 + st * .012 - .05 * np.clip(yv - .8, 0, 1) * 5 * .6)[..., None]; [b.__setitem__((slice(None), slice(int(W * q), int(W * q) + 2)), b[:, int(W * q):int(W * q) + 2] * .90) for q in (1 / 3, 2 / 3)]      # cuciture
save(b, 'cittadella/banners/impalcatura.jpg', 88)
