"""Loghi delle nazionali: sempre tondi e solo con la bandiera dello stato (assets/logos/<logo della squadra>).

Legge src/data/teams.json e, per ogni squadra della lega "NAZIONALI", disegna la bandiera della sua nazione
(campo "country", codice ISO a due lettere) dentro un cerchio, con un bordo sottile perché si stacchi anche
sugli sfondi chiari. Il file è quello del campo "logo" della squadra (es. italia.png).

Uso (dalla cartella del progetto):  python tools/generate_national_logos.py
Per una nazione nuova senza bandiera qui sotto: aggiungerla a FLAGS (disegno nel riquadro 3:2).
"""
import json
import math
import os

from PIL import Image, ImageDraw

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
SIZE, SS = 512, 4                       # lato finale e sovracampionamento (bordo tondo morbido)
N = SIZE * SS
FW, FH = int(N * 1.5), N                # la bandiera si disegna in 3:2 e si ritaglia al centro nel cerchio


# bandiere a strisce: disegnate direttamente nel quadrato del cerchio, così le strisce restano uguali (un ritaglio
# della 3:2 stringerebbe quelle esterne); le altre (cantone, triangolo, croce) si ritagliano dal centro della 3:2
def vstripes(*cols):
    def fn(d, w=FW, h=FH):
        s = w / len(cols)
        for i, c in enumerate(cols):
            d.rectangle([i * s, 0, (i + 1) * s + 1, h], fill=c)
    fn.square = True
    return fn


def hstripes(*cols):
    def fn(d, w=FW, h=FH):
        s = h / len(cols)
        for i, c in enumerate(cols):
            d.rectangle([0, i * s, w, (i + 1) * s + 1], fill=c)
    fn.square = True
    return fn


def nordic(bg, cross, border=None):
    def fn(d):
        d.rectangle([0, 0, FW, FH], fill=bg)
        cx, t = FW * 0.42, FH * 0.11
        if border:
            d.rectangle([cx - t * 1.6, 0, cx + t * 1.6, FH], fill=border); d.rectangle([0, FH / 2 - t * 1.6, FW, FH / 2 + t * 1.6], fill=border)
        d.rectangle([cx - t, 0, cx + t, FH], fill=cross); d.rectangle([0, FH / 2 - t, FW, FH / 2 + t], fill=cross)
    return fn


def star(d, x, y, r, col):
    pts = []
    for j in range(10):
        a = math.pi / 2 + j * math.pi / 5
        rr = r if j % 2 == 0 else r * 0.382
        pts.append((x + math.cos(a) * rr, y - math.sin(a) * rr))
    d.polygon(pts, fill=col)


def usa(d):
    red, white, blue = (178, 34, 52), (255, 255, 255), (60, 59, 110)
    h = FH / 13
    for i in range(13):
        d.rectangle([0, i * h, FW, (i + 1) * h + 1], fill=red if i % 2 == 0 else white)
    cw, ch = FW * 0.4, h * 7
    d.rectangle([0, 0, cw, ch], fill=blue)
    for r in range(9):                                    # 50 stelle: file da 6 e da 5 alternate
        n = 6 if r % 2 == 0 else 5
        for k in range(n):
            x = cw / 12 * (2 * k + 1 + (0 if r % 2 == 0 else 1))
            y = ch / 10 * (r + 1)
            star(d, x, y, ch * 0.055, white)


def swiss(d):
    d.rectangle([0, 0, FW, FH], fill=(218, 41, 28))
    cx, cy, a, b = FW / 2, FH / 2, FH * 0.1, FH * 0.31
    d.rectangle([cx - a, cy - b, cx + a, cy + b], fill=(255, 255, 255)); d.rectangle([cx - b, cy - a, cx + b, cy + a], fill=(255, 255, 255))


def czech(d):
    d.rectangle([0, 0, FW, FH / 2], fill=(255, 255, 255)); d.rectangle([0, FH / 2, FW, FH], fill=(215, 20, 26))
    d.polygon([(0, 0), (FW * 0.5, FH / 2), (0, FH)], fill=(17, 69, 126))


# foglia d'acero (11 punte) in coordinate 0..1, y verso il basso; metà destra, la sinistra è speculare
LEAF_R = [(0.50, 0.00), (0.57, 0.13), (0.645, 0.10), (0.615, 0.36), (0.70, 0.27), (0.73, 0.33), (0.86, 0.30), (0.82, 0.43),
          (0.885, 0.47), (0.70, 0.615), (0.735, 0.69), (0.535, 0.66), (0.54, 0.92)]


def canada(d, w=FW, h=FH):
    red = (213, 43, 30)
    d.rectangle([0, 0, w, h], fill=W)
    b = w * 0.19                                          # bande rosse laterali (nel quadrato del cerchio)
    d.rectangle([0, 0, b, h], fill=red); d.rectangle([w - b, 0, w, h], fill=red)
    sz = h * 0.56
    x0, y0 = w / 2 - sz / 2, h / 2 - sz * 0.47
    pts = LEAF_R + [(1 - x, y) for x, y in reversed(LEAF_R)]
    d.polygon([(x0 + x * sz, y0 + y * sz) for x, y in pts], fill=red)


canada.square = True


def slovakia_shield(d, cx, top, H, white=(255, 255, 255)):
    """Stemma slovacco (scudo bianco bordato, campo rosso, doppia croce bianca, tre colli blu) in d, centrato su cx."""
    img = d._image
    Wd = H * 0.8

    def shield_pts(cx, top, w, h):
        pts = [(cx - w / 2, top), (cx + w / 2, top), (cx + w / 2, top + h * 0.55)]
        for i in range(1, 21):                            # fianco destro che curva fino alla punta
            u = i / 20
            pts.append((cx + w / 2 * math.cos(u * math.pi / 2), top + h * 0.55 + h * 0.45 * math.sin(u * math.pi / 2) ** 1.1))
        for i in range(19, -1, -1):
            u = i / 20
            pts.append((cx - w / 2 * math.cos(u * math.pi / 2), top + h * 0.55 + h * 0.45 * math.sin(u * math.pi / 2) ** 1.1))
        return pts
    d.polygon(shield_pts(cx, top, Wd, H), fill=white)
    b = H * 0.045
    inner = shield_pts(cx, top + b, Wd - 2 * b, H - 2.2 * b)
    d.polygon(inner, fill=(238, 28, 37))
    # tre colli blu, ritagliati dentro lo scudo
    hills = Image.new('L', img.size, 0)
    hd = ImageDraw.Draw(hills)
    base = top + H * 0.80
    for hx, r in ((cx, H * 0.2), (cx - Wd * 0.34, H * 0.17), (cx + Wd * 0.34, H * 0.17)):
        hd.ellipse([hx - r, base - r * (1.0 if hx == cx else 0.7), hx + r, base + r * 2], fill=255)
    hd.rectangle([0, base + H * 0.05, img.size[0], img.size[1]], fill=255)
    clip = Image.new('L', img.size, 0)
    ImageDraw.Draw(clip).polygon(inner, fill=255)
    from PIL import ImageChops
    img.paste((11, 78, 162), (0, 0), ImageChops.multiply(hills, clip))
    # doppia croce bianca sul colle centrale
    t = H * 0.075
    yb = top + H * 0.78
    yt = top + H * 0.14
    d.rectangle([cx - t / 2, yt, cx + t / 2, yb], fill=white)
    for yy, hw in ((top + H * 0.30, H * 0.20), (top + H * 0.50, H * 0.27)):
        d.rectangle([cx - hw, yy - t / 2, cx + hw, yy + t / 2], fill=white)


def slovakia(d, w=FW, h=FH):
    s = h / 3
    for i, c in enumerate(((255, 255, 255), (11, 78, 162), (238, 28, 37))):
        d.rectangle([0, i * s, w, (i + 1) * s + 1], fill=c)
    slovakia_shield(d, w / 2, h * 0.19, h * 0.62)         # nel tondo lo stemma sta al centro


slovakia.square = True


def japan(d):
    d.rectangle([0, 0, FW, FH], fill=(255, 255, 255))
    r = FH * 0.3
    d.ellipse([FW / 2 - r, FH / 2 - r, FW / 2 + r, FH / 2 + r], fill=(188, 0, 45))


def namibia(d, w=FW, h=FH):
    # disegnata nel quadrato: la fascia rossa bordata di bianco va dall'angolo in basso a sinistra a quello in alto
    # a destra, sopra il triangolo blu col sole d'oro a 12 raggi, sotto il triangolo verde
    d.rectangle([0, 0, w, h], fill=(0, 149, 67))
    d.polygon([(0, 0), (w, 0), (0, h)], fill=(0, 53, 128))
    def band(half, col):
        o = half / math.sqrt(2)                     # spostamento perpendicolare alla diagonale
        p1, p2 = (-w, 2 * h), (2 * w, -h)
        d.polygon([(p1[0] - o, p1[1] - o), (p2[0] - o, p2[1] - o), (p2[0] + o, p2[1] + o), (p1[0] + o, p1[1] + o)], fill=col)
    band(w * 0.15, (255, 255, 255))
    band(w * 0.105, (211, 17, 69))
    cx, cy, R, r0 = w * 0.27, h * 0.27, w * 0.17, w * 0.1
    pts = []
    for j in range(24):
        a = j * math.pi / 12
        rr = R if j % 2 == 0 else r0
        pts.append((cx + math.cos(a) * rr, cy - math.sin(a) * rr))
    d.polygon(pts, fill=(255, 206, 0))
    d.ellipse([cx - r0 * 0.92, cy - r0 * 0.92, cx + r0 * 0.92, cy + r0 * 0.92], fill=(0, 53, 128))
    d.ellipse([cx - r0 * 0.78, cy - r0 * 0.78, cx + r0 * 0.78, cy + r0 * 0.78], fill=(255, 206, 0))


namibia.square = True


W = (255, 255, 255)
FLAGS = {
    'IT': vstripes((0, 140, 69), W, (205, 33, 42)),
    'FR': vstripes((0, 35, 149), W, (237, 41, 57)),
    'BE': vstripes((20, 20, 20), (253, 218, 36), (239, 51, 64)),
    'IE': vstripes((22, 155, 98), W, (255, 136, 62)),
    'DE': hstripes((20, 20, 20), (221, 0, 0), (255, 206, 0)),
    'AT': hstripes((200, 16, 46), W, (200, 16, 46)),
    'HU': hstripes((206, 41, 57), W, (71, 112, 80)),
    'NL': hstripes((174, 28, 40), W, (33, 70, 139)),
    'PL': hstripes(W, (220, 20, 60)),
    'ES': hstripes((170, 21, 27), (241, 191, 0), (241, 191, 0), (170, 21, 27)),
    'SE': nordic((0, 106, 167), (254, 204, 0)),
    'FI': nordic(W, (0, 47, 108)),
    'DK': nordic((198, 12, 48), W),
    'NO': nordic((186, 12, 47), (0, 32, 91), W),
    'CH': swiss, 'CZ': czech, 'US': usa, 'JP': japan, 'CA': canada, 'SK': slovakia, 'NA': namibia,
}


def badge(code):
    fn = FLAGS[code]
    if getattr(fn, 'square', False):
        flag = Image.new('RGB', (N, N), W)
        fn(ImageDraw.Draw(flag), N, N)
    else:
        flag = Image.new('RGB', (FW, FH), W)
        fn(ImageDraw.Draw(flag))
        flag = flag.crop(((FW - N) // 2, 0, (FW - N) // 2 + N, N))  # quadrato centrale della bandiera
    out = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    m = Image.new('L', (N, N), 0)
    edge = N * 0.012
    ImageDraw.Draw(m).ellipse([edge, edge, N - edge, N - edge], fill=255)
    rim = Image.new('L', (N, N), 0)
    ImageDraw.Draw(rim).ellipse([0, 0, N - 1, N - 1], fill=255)
    out.paste((40, 44, 52, 255), (0, 0), rim)                       # bordo sottile scuro
    out.paste(flag, (0, 0), m)
    return out.resize((SIZE, SIZE), Image.LANCZOS)


def main():
    data = json.load(open(os.path.join(ROOT, 'src', 'data', 'teams.json'), encoding='utf-8'))
    for t in data['teams']:
        if t.get('league') != 'NAZIONALI':
            continue
        code = str(t.get('country', '')).upper()
        if code not in FLAGS:
            print(f'  {t["id"]}: bandiera "{code}" da aggiungere a FLAGS')
            continue
        dst = os.path.join(ROOT, 'assets', 'logos', t.get('logo') or (t['id'] + '.png'))
        badge(code).save(dst, optimize=True)
        print('  scritto', os.path.relpath(dst, ROOT), os.path.getsize(dst) // 1024, 'KB')


if __name__ == '__main__':
    main()
