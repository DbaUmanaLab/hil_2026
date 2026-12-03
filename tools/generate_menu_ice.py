"""Sfondo dei menu: ghiaccio grigio chiaro graffiato dai pattini (assets/backgrounds/menu_ice.jpg).

Uso: python tools/generate_menu_ice.py
"""
import math
import os
import random

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H = 1920, 1080
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'backgrounds', 'menu_ice.jpg')
rng = random.Random(2027)
np.random.seed(2027)

# base: grigio ghiaccio, più chiaro al centro, più scuro ai bordi
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
d = np.sqrt(((xx - W * 0.52) / (W * 0.62)) ** 2 + ((yy - H * 0.42) / (H * 0.72)) ** 2)
base = 238 - 46 * np.clip(d, 0, 1.4) ** 1.8
base += (np.random.rand(H, W).astype(np.float32) - 0.5) * 5          # grana fine
img = np.stack([base - 3, base - 1, base + 2], axis=-1)               # appena azzurrino

# graffi: due livelli, scuri (solchi) e chiari (neve raschiata)
scr = Image.new('L', (W, H), 128)
dr = ImageDraw.Draw(scr)


def stroke(x0, y0, ang, length, curv, col, width):
    pts = []
    x, y = x0, y0
    steps = max(4, int(length / 14))
    for _ in range(steps):
        pts.append((x, y))
        x += math.cos(ang) * length / steps
        y += math.sin(ang) * length / steps
        ang += curv
    dr.line(pts, fill=col, width=width, joint='curve')


# solchi lunghi dei pattini, quasi tutti nella stessa direzione (come le curve di una pista)
for _ in range(600):
    a = rng.gauss(-0.32, 0.5)
    stroke(rng.uniform(-200, W), rng.uniform(-100, H + 100), a, rng.uniform(120, 900),
           rng.gauss(0, 0.012), rng.randint(96, 118), rng.choice((1, 1, 1, 2)))
for _ in range(420):
    a = rng.gauss(-0.32, 0.6)
    stroke(rng.uniform(-200, W), rng.uniform(-100, H + 100), a, rng.uniform(80, 600),
           rng.gauss(0, 0.015), rng.randint(140, 165), rng.choice((1, 2, 2, 3)))
# graffi corti e fitti
for _ in range(2600):
    a = rng.uniform(0, math.pi)
    stroke(rng.uniform(0, W), rng.uniform(0, H), a, rng.uniform(10, 70), 0,
           rng.choice((108, 112, 146, 150)), 1)
scr = scr.filter(ImageFilter.GaussianBlur(0.6))
s = (np.asarray(scr, dtype=np.float32) - 128) * 0.45
img += s[..., None]

# chiazze di neve più chiare
blot = Image.new('L', (W // 8, H // 8), 0)
bd = ImageDraw.Draw(blot)
for _ in range(60):
    cx, cy, r = rng.uniform(0, W / 8), rng.uniform(0, H / 8), rng.uniform(6, 30)
    bd.ellipse((cx - r, cy - r * 0.6, cx + r, cy + r * 0.6), fill=rng.randint(10, 40))
blot = blot.filter(ImageFilter.GaussianBlur(8)).resize((W, H), Image.BILINEAR)
img += np.asarray(blot, dtype=np.float32)[..., None] * 0.35

Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(OUT, quality=80, optimize=True, progressive=True)
print('scritto', os.path.abspath(OUT), os.path.getsize(OUT) // 1024, 'KB')
