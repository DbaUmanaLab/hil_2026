"""Usura delle balaustre: assets/textures/common/board_wear.png, ripetibile in orizzontale.
Un tratto di 9,2 m (2048 px) per 1,15 m di altezza (512 px), riga 0 = bordo superiore. Tre maschere:
  R  segni scuri: impatti del disco, strisciate di gomma, ruote sullo zoccolo
  G  graffi sottili
  B  sporco e ingiallimento diffusi, piu' forti in basso e nelle giunture
La usa src/graphics/RinkBoards.js sopra le grafiche degli sponsor.
Uso: python tools/generate_board_wear.py"""
import math
import os
import random

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H, S = 2048, 512, 2                      # S: supersampling
PX, PY = W / 9.2, H / 1.15                  # pixel per metro
random.seed(26)
rng = np.random.default_rng(26)
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'textures', 'common')


def noise(cx, cy, octaves=4):
    """rumore morbido 0..1 periodico in x"""
    acc, tot, amp = np.zeros((H, W)), 0, 1.0
    for o in range(octaves):
        gx, gy = cx * 2 ** o, cy * 2 ** o
        g = rng.random((gy + 1, gx))
        x = np.arange(W) * gx / W
        y = np.arange(H) * gy / H
        x0, y0 = x.astype(int), y.astype(int)
        fx, fy = x - x0, (y - y0)[:, None]
        fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
        a = g[y0][:, x0 % gx] * (1 - fx) + g[y0][:, (x0 + 1) % gx] * fx
        b = g[y0 + 1][:, x0 % gx] * (1 - fx) + g[y0 + 1][:, (x0 + 1) % gx] * fx
        acc += amp * (a * (1 - fy) + b * fy)
        tot += amp
        amp *= 0.5
    return acc / tot


class Layer:
    """disegna in metri (y dal pavimento) con il giro in orizzontale; ogni segno tiene il massimo"""
    def __init__(self):
        self.a = np.zeros((H, W), np.float32)

    def stroke(self, pts, width, strength, blur):
        xs = [p[0] for p in pts]
        pad = width + blur * 4 / PX + 0.02
        x0, x1 = min(xs) - pad, max(xs) + pad
        w, h = max(4, int((x1 - x0) * PX)), H
        im = Image.new('L', (w * S, h * S), 0)
        d = ImageDraw.Draw(im)
        q = [((x - x0) * PX * S, (1.15 - y) * PY * S) for x, y in pts]
        n = len(q)
        for i in range(n - 1):                # piu' sottile alle estremita'
            t = (i + 0.5) / (n - 1)
            wd = max(1, width * PY * S * (0.35 + 0.65 * math.sin(math.pi * t)))
            d.line([q[i], q[i + 1]], fill=255, width=int(round(wd)))
        im = im.resize((w, h), Image.LANCZOS).filter(ImageFilter.GaussianBlur(blur))
        self.put(np.asarray(im, np.float32) / 255 * strength, int(x0 * PX))

    def blob(self, x, y, rx, ry, ang, strength, blur):
        r = max(rx, ry) + blur * 4 / PX + 0.02
        w = int(2 * r * PX)
        yy, xx = np.mgrid[0:H, 0:w]
        dx, dy = (xx / PX - r), (1.15 - yy / PY - y)
        u, v = dx * math.cos(ang) + dy * math.sin(ang), -dx * math.sin(ang) + dy * math.cos(ang)
        m = np.clip((1 - np.sqrt((u / rx) ** 2 + (v / ry) ** 2)) * 3.0, 0, 1)
        self.put((m * strength).astype(np.float32), int((x - r) * PX))

    def put(self, m, x0):
        cols = (np.arange(m.shape[1]) + x0) % W
        self.a[:, cols] = np.maximum(self.a[:, cols], m)


def low(p):                                  # altezza: molti segni in basso, pochi in alto
    return 0.03 + 1.05 * random.random() ** p


dark, scr = Layer(), Layer()
for _ in range(150):                         # impatti del disco: il bordo di gomma lascia un baffo corto e scuro
    x, y = random.random() * 9.2, low(2.1)
    a = random.gauss(0, 0.35)
    dark.blob(x, y, random.uniform(0.018, 0.045), random.uniform(0.006, 0.016), a, random.uniform(0.35, 0.95), 0.6)
for _ in range(16):                          # impronta intera del disco: un alone tondo
    dark.blob(random.random() * 9.2, low(1.7), 0.038, 0.036, 0, random.uniform(0.18, 0.35), 1)
for _ in range(120):                         # strisciate: bastoni, guanti, ruote
    x, y, L = random.random() * 9.2, low(1.8), random.uniform(0.08, 0.6)
    sl, cv = random.gauss(0, 0.09), random.gauss(0, 0.022)
    pts = [(x + L * t, y + L * (sl * t + cv * t * (1 - t) * 4)) for t in np.linspace(0, 1, 12)]
    dark.stroke(pts, random.uniform(0.003, 0.012), random.uniform(0.2, 0.75), random.uniform(0.5, 1.6))
for _ in range(210):                         # ruote e bastoni sullo zoccolo
    x, y, L = random.random() * 9.2, random.uniform(0.005, 0.21), random.uniform(0.04, 0.38)
    sl = random.gauss(0, 0.05)
    pts = [(x + L * t, y + L * sl * t) for t in np.linspace(0, 1, 7)]
    dark.stroke(pts, random.uniform(0.003, 0.013), random.uniform(0.25, 0.85), random.uniform(0.5, 1.4))
for _ in range(420):                         # graffi
    x, y, L = random.random() * 9.2, low(1.35), random.uniform(0.04, 0.8)
    sl = random.gauss(0, 0.16)
    pts = [(x + L * t, y + L * sl * t) for t in np.linspace(0, 1, 6)]
    scr.stroke(pts, random.uniform(0.001, 0.0028), random.uniform(0.3, 1.0), 0.45)

# la gomma si consuma: i segni sono interrotti e granulosi
R = dark.a * np.clip(0.25 + 1.3 * noise(150, 40, 3), 0, 1)
yv = 1.15 - (np.arange(H)[:, None] + 0.5) / PY
base = np.exp(-yv / 0.16)                    # sporco che sale dal pavimento
B = np.clip((noise(14, 3, 5) - 0.38) * 1.5, 0, 1) * 0.55 + base * (0.35 + 0.75 * noise(40, 4, 4))
B += np.exp(-(1.15 - yv) / 0.05) * 0.35 * noise(60, 3, 3)
streak = np.clip((noise(230, 1, 2) - 0.6) * 4, 0, 1) * np.clip((yv - 0.1) / 1.0, 0, 1)   # colature sotto il bordo
B += streak * 0.35
out = np.stack([R, scr.a, np.clip(B, 0, 1)], -1)
os.makedirs(OUT, exist_ok=True)
Image.fromarray((np.clip(out, 0, 1) * 31).round().astype(np.uint8) * 8).save(os.path.join(OUT, 'board_wear.png'), optimize=True)
print('ok', os.path.getsize(os.path.join(OUT, 'board_wear.png')) // 1024, 'KB')
