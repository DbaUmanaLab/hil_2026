"""Fondo della copertina d'inizio partita: piastrelle modulari delle piste da hockey in-line
(assets/backgrounds/inline_tiles.jpg). Una piastrella quadrata con le nervature a triangoli in rilievo, i forellini
di drenaggio e la fuga sui bordi; ripetuta in CSS forma il pavimento. Colore azzurro chiaro e rilievo leggero,
perché sopra ci stanno gli stemmi e il logo.

Uso: python tools/generate_inline_tiles.py
"""
import math
import os

import numpy as np
from PIL import Image

T = 384                       # lato della piastrella in pixel (si ripete senza giunte: i bordi sono la fuga)
SS = 2                        # sovracampionamento per bordi morbidi
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'backgrounds', 'inline_tiles.jpg')
rng = np.random.default_rng(2026)

N = T * SS
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32) / SS
S = T / 11.0                  # lato dei triangoli
H = S * math.sqrt(3) / 2      # altezza dei triangoli

# nervature in rilievo: le tre famiglie di rette del reticolo triangolare
height = np.zeros_like(xx)
for a in (0.0, math.pi / 3, 2 * math.pi / 3):
    nx, ny = -math.sin(a), math.cos(a)
    f = (xx * nx + yy * ny) / H
    d = np.abs(f - np.round(f)) * H
    height += np.exp(-(d / 1.15) ** 2)
height = np.minimum(height, 1.4)

# forellini: al centro di un triangolo "in su" ogni due, sfalsati riga per riga
holes = np.zeros_like(xx)
for j in range(-1, int(T / H) + 2):
    if j % 2:
        continue
    for i in range(-2, int(T / S) + 3):
        if i % 2:
            continue
        px = i * S + (j / 2 % 2) * S + S / 2
        py = j * H + H * 2 / 3
        r2 = (xx - px) ** 2 + (yy - py) ** 2
        holes = np.maximum(holes, np.clip(1.0 - (np.sqrt(r2) - 1.6) / 0.9, 0, 1))

# fuga tra le piastrelle: solco sui quattro bordi (metà da una parte e metà dall'altra della ripetizione)
edge = np.minimum(np.minimum(xx, T - xx), np.minimum(yy, T - yy))
groove = np.clip(1.0 - (edge - 0.6) / 1.6, 0, 1)
height = height * (1 - groove) - groove * 1.2
# bordo appena rialzato della piastrella, lungo la fuga
height += np.exp(-((edge - 4.0) / 2.2) ** 2) * 0.35 * (1 - groove)

# luce radente dall'alto a sinistra sul rilievo
hb = height.copy()
for _ in range(2):            # sfocatura leggera (media dei vicini, ripetizione toroidale come la piastrella)
    hb = (hb + np.roll(hb, 1, 0) + np.roll(hb, -1, 0) + np.roll(hb, 1, 1) + np.roll(hb, -1, 1)) / 5
gy, gx = np.gradient(hb)
shade = 1.0 + (-gx * 0.7 - gy * 0.7) * 0.3 * SS
shade = np.clip(shade, 0.9, 1.1)

base = np.array([200, 221, 242], dtype=np.float32)        # azzurro chiaro
img = base[None, None, :] * shade[..., None]
img *= (1 - 0.35 * holes)[..., None]                       # fori scuri
img *= (1 - 0.18 * groove)[..., None]                      # fuga appena più scura
img += rng.normal(0, 1.6, (N, N, 1)).astype(np.float32)    # grana della plastica

out = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).resize((T, T), Image.LANCZOS)
out.save(OUT, quality=86, optimize=True, progressive=True)
print('scritto', os.path.abspath(OUT), os.path.getsize(OUT) // 1024, 'KB')
