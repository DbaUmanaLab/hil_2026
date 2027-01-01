"""Scritte del lato panchine di Asiago (dalle foto): insegna Vipers Point, porte degli spogliatoi, striscione dei titoli.
Uso: python tools/generate_asiago_signs.py .      Uscite: assets/textures/asiago/banners/{vipers_point,porta_1,porta_3,titoli}.png|jpg
"""
import sys, os
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from texture_common import text_layer, paste_fit, banner_finish
ROOT = sys.argv[1]; OUT = os.path.join(os.environ.get('HIL_OUT') or ROOT, 'assets', 'textures', 'asiago', 'banners'); os.makedirs(OUT, exist_ok=True)
LOGO = Image.open(os.path.join(ROOT, 'assets', 'logos', 'asiago.png')).convert('RGBA')
a = np.asarray(LOGO).astype(np.int16).copy()
if a[..., 3].min() == 255:
    a[..., 3] = np.where((a[..., :3] > 236).all(-1), 0, 255)
LOGO = Image.fromarray(a.astype(np.uint8), 'RGBA'); LOGO = LOGO.crop(LOGO.getbbox())
F = 'ariblk.ttf'; ORANGE, BLACK, WHITE, RED, GREEN = (232, 84, 22), (20, 20, 22), (244, 244, 240), (206, 32, 38), (20, 130, 70)
# insegna: VIPERS in nero su arancio, sotto POINT in bianco su nero, sfalsato, con lo stemma alle due estremità
im = Image.new('RGBA', (1024, 512), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
d.rectangle((150, 60, 1010, 262), fill=ORANGE + (255,), outline=WHITE, width=8); d.rectangle((14, 262, 874, 460), fill=BLACK + (255,), outline=WHITE, width=8)
paste_fit(im, text_layer('VIPERS', F, BLACK + (255,), shear=.18, stroke=5, stroke_fill=WHITE + (255,)), (300, 82, 980, 244)); paste_fit(im, text_layer('POINT', F, WHITE + (255,), shear=.18), (60, 290, 660, 436))
d.rectangle((26, 60, 290, 262), fill=WHITE + (255,)); paste_fit(im, LOGO, (36, 66, 280, 256)); d.rectangle((690, 268, 866, 454), fill=WHITE + (255,)); paste_fit(im, LOGO, (696, 274, 860, 448)); im.save(OUT + '/vipers_point.png', optimize=True)
for n, t in ((1, None), (3, 'OSPITI')):          # porte grigie con il numero in alto a destra
    im = Image.new('RGBA', (460, 1024), (0, 0, 0, 0)); paste_fit(im, text_layer(str(n), 'arialbd.ttf', BLACK + (255,)), (380, 60, 440, 130))
    if t: paste_fit(im, text_layer(t, F, ORANGE + (255,), stroke=6, stroke_fill=(150, 40, 10, 255)), (70, 350, 390, 430))
    else: paste_fit(im, LOGO, (90, 300, 370, 560))
    im.save(OUT + f'/porta_{n}.png', optimize=True)
im = Image.new('RGBA', (1536, 512), BLACK + (255,)); d = ImageDraw.Draw(im)
for k in range(9): d.line((900 + k * 70, 512, 1250 + k * 70, 0), fill=(150, 22, 26, 255), width=12)
d.rectangle((0, 226, 1536, 300), fill=(196, 198, 200, 255)); paste_fit(im, LOGO, (30, 150, 250, 380))
paste_fit(im, text_layer('7 SCUDETTI', 'bahnschrift.ttf', WHITE + (255,)), (300, 50, 1010, 190)); paste_fit(im, text_layer('SUPERCOPPA ITALIA', 'bahnschrift.ttf', WHITE + (255,)), (300, 336, 1180, 470))
for i, c in enumerate((GREEN, WHITE, RED)): d.rectangle((1050 + i * 30, 66, 1080 + i * 30, 170), fill=c + (255,)); 
d.ellipse((1210, 346, 1320, 456), fill=RED + (255,)); d.ellipse((1228, 364, 1302, 438), fill=WHITE + (255,)); d.ellipse((1246, 382, 1284, 420), fill=GREEN + (255,))
im = banner_finish(im) or im; im.convert('RGB').save(OUT + '/titoli.jpg', quality=88, optimize=True)
print('ok')
