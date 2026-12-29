"""Stili dei pantaloni, colorabili, ridisegnati dalle foto "model images/pants 1-9" senza numeri, stemmi e marchi.

Scrive assets/player3d/pants/<stile>.png (2048x1024) e il registro src/game/PantsStyles.js. Metà sinistra: rosso, verde e
blu dicono dove vanno il secondo, il terzo e il quarto colore; dove è nero resta il primo. Metà destra: cuciture (grigio
medio = nessun effetto). Coordinate: in orizzontale mezzo giro della gamba (0 = fianco, 90 = davanti e dietro, 180 =
interno), in verticale t da 0 (vita) a 1 (orlo); cavallo a .39, ginocchio a .60 (LEG_T in src/game/Player3D.js).

Uso (dalla cartella del progetto):  python tools/generate_pants_textures.py .
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from generate_sleeve_textures import curve

N, SS = 1024, 2
S = N * SS
A, B, C = (255, 0, 0), (0, 255, 0), (0, 0, 255); BASE = (0, 0, 0)
YOKE = curve([(0, .255), (40, .272), (75, .30), (110, .335), (132, .365), (150, .40)])          # cucitura obliqua sotto le tasche
KNEE0 = curve([(0, .478), (25, .482), (90, .498), (155, .512), (180, .515)])                    # sopra e sotto il ginocchio
KNEE1 = curve([(0, .690), (25, .693), (60, .715), (85, .724), (115, .717), (150, .695), (180, .690)])


class Pants:
    def __init__(s):
        s.im = Image.new('RGB', (S, S)); s.d = ImageDraw.Draw(s.im); s.se = Image.new('L', (S, S), 128); s.sd = ImageDraw.Draw(s.se)
    def pt(s, p): return (p[0] / 180 * S, p[1] * S)
    def poly(s, pts, c): s.d.polygon([s.pt(p) for p in pts], fill=c)
    def under(s, line, c, to=None): s.poly(line + (to[::-1] if to else [(180, 1.05), (0, 1.05)]), c)        # sotto una linea, fino a un'altra
    def line(s, pts, w, c): s.d.line([s.pt(p) for p in pts], fill=c, width=round(w * S), joint='curve')
    def seam(s, pts, off=(0, 1)):
        """cucitura: solco scuro, bordo chiaro e impuntura accanto"""
        P = [s.pt(p) for p in pts]; s.sd.line(P, fill=62, width=5, joint='curve'); q = lambda k: [(x + off[0] * k, y + off[1] * k) for x, y in P]
        s.sd.line(q(6), fill=158, width=4, joint='curve')
        Q = q(20); L = [Q[0]]
        for (x0, y0), (x1, y1) in zip(Q, Q[1:]):
            n = max(1, round(np.hypot(x1 - x0, y1 - y0) / 3)); L += [(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n) for i in range(1, n + 1)]
        for i in range(0, len(L) - 4, 6): s.sd.line([L[i], L[i + 3]], fill=88, width=3)
    def tailor(s, side=22, inner=156, knee=True):
        s.seam(YOKE); s.seam([(0, .945), (180, .945)])
        if knee: s.seam(KNEE0); s.seam(KNEE1); s.seam(curve([(26, .578), (45, .588), (60, .598)])); s.seam(curve([(104, .598), (130, .590), (155, .586)]))
        if side: s.seam([(side, 0), (side, 1)], (1, 0))
        if inner: s.seam([(inner, .42), (inner, 1)], (-1, 0))
    def save(s, path):
        m = s.im.resize((N, N), Image.LANCZOS); g = s.se.filter(ImageFilter.GaussianBlur(1.2)).resize((N, N), Image.LANCZOS)
        out = Image.new('RGB', (2 * N, N)); out.paste(m); out.paste(Image.merge('RGB', (g, g, g)), (N, 0)); out.save(path, optimize=True)


def tinta():
    p = Pants(); p.tailor(); return p
def tricolore():
    p = Pants(); p.poly([(0, 0), (70, 0), (70, 1.05), (0, 1.05)], B); p.poly([(0, 0), (22, 0), (22, 1.05), (0, 1.05)], A); p.poly([(38, 0), (64, 0), (64, 1.05), (38, 1.05)], C)
    p.tailor(side=70); return p
def blocchi():
    p = Pants(); p.under([(0, .537), (180, .537)], A); p.poly([(0, .511), (180, .511), (180, .522), (0, .522)], B)
    p.poly([(0, 0), (24, 0), (18, .30), (0, .50)], C); p.poly([(7, 0), (15, 0), (11, .30), (0, .43), (0, .36)], B)          # fascia sul fianco che si stringe
    for i in range(5): t = .27 + i * .034; p.poly([(8, t), (34 - i * 3, t + .022), (34 - i * 3, t + .034), (6, t + .018)], C)
    p.poly([(0, .755), (180, .755), (180, .888), (0, .888)], C)                                                             # fulmine sotto il ginocchio
    p.poly([(0, .786), (52, .782), (84, .768), (72, .79), (180, .782), (180, .815), (60, .826), (24, .832), (46, .812), (0, .818)], BASE)
    p.poly([(0, .846), (28, .846), (22, .838), (58, .845), (180, .830), (180, .868), (60, .882), (30, .878), (36, .870), (0, .874)], B)
    p.poly([(126, .44), (148, .40), (150, .55), (142, .72), (140, 1.05), (104, 1.05), (108, .80), (112, .60)], B)
    p.tailor(side=0, inner=0, knee=False); p.seam([(0, .537), (118, .537)]); p.seam([(0, .75), (108, .752)]); p.seam([(126, .44), (112, .60), (108, .80), (104, 1)], (1, 0)); return p
def racing():
    p = Pants(); p.poly([(23, .05), (48, .05), (60, .215), (70, .252), (22, .205)], A); p.poly([(20, .224), (70, .262), (100, .315), (104, .352), (60, .318), (20, .272)], A)
    k = curve([(0, .372), (22, .382), (60, .415), (100, .452), (160, .478), (180, .482)]); e = curve([(0, .655), (25, .668), (60, .700), (100, .722), (160, .722), (180, .72)]); p.under(k, A, e)
    for a, b in ((.792, .803), (.819, .866), (.888, 1.1)): p.under(curve([(0, a - .006), (90, a + .014), (180, a - .006)]), A, curve([(0, b - .006), (90, b + .014), (180, b - .006)]))
    p.poly([(0, 0), (22, 0), (22, 1.05), (0, 1.05)], BASE); p.poly([(18, 0), (24, 0), (24, 1.05), (18, 1.05)], A); p.poly([(16, .05), (19, .05), (19, .27), (16, .27)], B); p.poly([(18, .87), (21, .87), (22, 1.05), (19, 1.05)], B)
    p.tailor(side=24, knee=False); p.seam(k); p.seam(e); p.seam(curve([(24, .545), (90, .535), (156, .552)])); return p
def pannelli():
    p = Pants(); p.poly([(0, .05), (22, .06), (22, .30), (0, .245)], A)
    p.poly([(21, .06), (29, .06), (28, .25), (42, .272), (84, .325), (103, .512), (96, .512), (76, .35), (22, .29)], B); p.poly([(20, .284), (76, .345), (97, .512), (24, .512)], A)
    e = curve([(0, .505), (25, .505), (100, .513), (180, .525)]); q = curve([(0, .697), (25, .70), (90, .724), (155, .702), (180, .70)]); p.under(e, A, q)
    u = curve([(0, .792), (25, .797), (90, .820), (155, .797), (180, .792)]); p.under(u, A); p.under([(0, .94), (180, .94)], BASE)
    p.tailor(knee=False); p.seam(e); p.seam(q); p.seam(u); p.seam([(78, .352), (103, .512)], (1, 0)); p.seam([(24, .59), (90, .605), (156, .59)]); return p
def ginocchio():
    p = Pants(); p.under(KNEE0, A, KNEE1); p.poly([(156, .44), (180, .44), (180, .8), (156, .8)], BASE); p.line(curve([(44, .06), (38, .13), (30, .18), (0, .245)]), .008, A); p.line([(15, .245), (15, .478)], .007, A); p.line([(15, .69), (15, 1.05)], .007, A); p.tailor(side=0); return p
def banda():
    p = Pants(); p.poly([(0, 0), (24, 0), (24, 1.05), (0, 1.05)], A); p.tailor(side=24); return p
def bicolore():
    p = Pants(); p.under(KNEE0, A); p.tailor(); return p
def toppa():
    p = Pants(); p.under(KNEE0, A, KNEE1); p.poly([(0, .4), (22, .4), (22, .8), (0, .8)], BASE); p.poly([(156, .4), (180, .4), (180, .8), (156, .8)], BASE); p.tailor(); return p


# id: (nome, colori da scegliere, disegno). Il primo colore è quello dei pantaloni della divisa
STYLES = {
    'tinta': ('Tinta unita', [], tinta), 'banda': ('Banda laterale', ['Banda'], banda), 'tricolore': ('Tre strisce', ['Striscia sul fianco', 'Filetti', 'Striscia larga'], tricolore),
    'bicolore': ('Bicolore', ['Sotto il ginocchio'], bicolore), 'toppa': ('Toppa sul ginocchio', ['Toppa'], toppa), 'ginocchio': ('Ginocchio e filetti', ['Ginocchio e filetti'], ginocchio),
    'pannelli': ('Pannelli', ['Pannelli', 'Filetti'], pannelli), 'racing': ('Racing', ['Fasce', 'Filetti'], racing), 'blocchi': ('Fulmine', ['Gamba', 'Filetti', 'Fondo del fulmine'], blocchi)}


def main():
    root = sys.argv[1]; out = os.path.join(root, 'assets/player3d/pants'); os.makedirs(out, exist_ok=True)
    for k, (_, _, f) in STYLES.items(): f().save(os.path.join(out, k + '.png'))
    with open(os.path.join(root, 'src/game/PantsStyles.js'), 'w', encoding='utf-8', newline='\n') as f:
        f.write('// GENERATO da tools/generate_pants_textures.py: stili dei pantaloni (assets/player3d/pants/<stile>.png) e nomi dei colori\n// oltre al primo, che è "pants" della divisa. Si usano con colors.pantsStyle e colors.pantsColors in src/game/Player3D.js.\nwindow.HIL_PANTS_STYLES = ' + json.dumps({k: {'label': l, 'colors': c} for k, (l, c, _) in STYLES.items()}, ensure_ascii=False, separators=(',', ':')).replace('},', '},\n') + ';\n')
    print('scritti', len(STYLES), 'stili')


if __name__ == '__main__': main()
