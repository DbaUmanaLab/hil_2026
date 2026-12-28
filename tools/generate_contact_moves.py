"""Contrasti, cadute e feste di panchina e compagni dai video della cartella videos -> src/game/ContactMovesData.js
(nel gioco: src/game/ContactAnimator.js per cariche e cadute, src/game/PartyAnimator.js per la festa).

Stesso metodo di tools/generate_play_moves.py: pose chiave lette sui fotogrammi (60 al secondo), il resto con la cinematica inversa.
WL, WR: mano sinistra e destra in un punto del mondo (la sponda, le spalle del compagno) invece che rispetto al busto.
Uso (dalla cartella del progetto):  python tools/generate_contact_moves.py .
"""
import json, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from generate_video_moves import build, nz, q4, gf, FPS, R3, PchipInterpolator

def world(keys, base):
    """traduce WL/WR nei campi HL/HR (rispetto al busto) con bacino e busto di quel fotogramma"""
    cur, out = {**dict(hip=[0, .8, 0], pel=[0, .1, 0], tor=[0, .15, 0]), **base}, []
    e = lambda v: R3.from_euler('YXZ', [v[0], -v[1], -v[2]])
    for f, o in keys:
        cur = {**cur, **o}; k = {a: v for a, v in o.items() if a not in ('WL', 'WR')}
        for s in 'LR':
            if 'H'+s in o: cur.pop('W'+s, None)
            if 'W'+s in cur:
                bp = np.array(cur['hip'])+e(cur['pel']).apply([0, .10, 0]); k['H'+s] = (e(cur['tor']).inv().apply(np.array(cur['W'+s])-bp)-[0, .58, 0]).round(4).tolist()
        out.append([f, k])
    return out

FALL, FEST = 'player constrast and falling.mp4', 'bench and team mates celebration.mp4'
C = dict(hip=[0, .76, 0], eL=[-.8, -.3, .4], eR=[.8, -.3, .4], kL=[-.15, .3, -1], kR=[.15, .3, -1], fL=[.1, 0, 0], fR=[-.1, 0, 0])
# --- chi carica: maglia rossa, arriva da destra e spinge con spalla e braccio sinistro; la stecca resta nella destra
SPINTA = [
   [212, dict(pel=[.05, .30, 0], tor=[.10, .72, 0], aL=[-.10, 0, -.12], aR=[.24, .05, .36], fR=[-.4, -.6, 0], HL=[-.22, -.30, -.34], HR=[.36, -.36, -.04], dir=[.80, -.50, .10])],
   [220, dict(tor=[.12, .62, .02], aL=[-.14, 0, .02], aR=[.16, .10, .30], hip=[0, .75, 0], HL=[-.26, -.22, -.38], HR=[.38, -.32, .02], dir=[.93, -.25, .18])],
   [228, dict(tor=[.18, .52, -.10], hip=[-.02, .74, 0], aL=[-.18, 0, -.16], aR=[.22, 0, .30], fR=[-.4, -.3, 0], HL=[-.28, -.12, -.36], HR=[.40, -.28, .04], dir=[.98, -.06, .16])],
   [235, dict(tor=[.26, .50, -.18], hip=[-.05, .76, -.04], aL=[-.22, 0, -.14], aR=[.26, 0, .42], fR=[-.5, -.3, 0], HL=[-.26, -.05, -.46], head=[.35, .25])],
   [244, dict(tor=[.20, .40, -.16], hip=[-.06, .80, -.06], aL=[-.20, 0, .02], aR=[.22, .02, .46], HL=[-.24, -.06, -.52], HR=[.40, -.30, .02], dir=[.95, -.28, .10])],
   [252, dict(tor=[.14, .34, -.14], hip=[-.05, .82, -.05], aL=[-.18, 0, .12], aR=[.18, 0, .34], HL=[-.22, -.10, -.52], dir=[.98, -.10, .12])]]
RIALZO = [
   [332, dict(pel=[.1, .95, .15], hip=[0, .42, .10], tor=[.15, 1.38, -.10], aL=[-.18, 0, .46], fL=[.1, -2.1, 0], kL=[-.1, -1, -.3], aR=[.24, 0, .30], fR=[-.2, -2.0, 0], kR=[.15, -1, -.3], WL=[-.30, .07, -.52], WR=[.26, .09, -.42], dir=[.88, -.10, -.42], head=[.1, .75])],
   [341, dict(pel=[.05, .75, .05], hip=[0, .44, .06], tor=[.08, 1.15, -.05], aR=[.34, 0, .34], fR=[-.4, -1.2, 0], kR=[.4, -.6, -.6], WL=[-.28, .07, -.55], WR=[.28, .16, -.42], head=[.05, .6])],
   [350, dict(pel=[0, .50, 0], hip=[-.02, .46, .04], tor=[-.05, .82, .05], aL=[-.16, 0, .28], aR=[.46, 0, .18], fR=[-.7, -.2, 0], kR=[.6, .4, -.7], WL=[-.20, .40, -.40], WR=[.34, .38, -.30], dir=[.90, -.20, -.30], head=[0, .4])],
   [359, dict(pel=[0, .45, 0], hip=[-.02, .52, .02], tor=[-.08, .72, .06], aL=[-.18, 0, .02], fL=[.15, -.4, 0], kL=[-.25, .5, -1], aR=[.46, 0, .16], WL=[-.20, .54, -.36], WR=[.36, .50, -.24])],
   [368, dict(pel=[0, .45, 0], hip=[0, .60, .02], tor=[-.05, .80, .05], fL=[.15, 0, 0], aL=[-.18, 0, -.04], aR=[.42, 0, .10], WL=[-.24, .56, -.40], WR=[.36, .55, -.28], dir=[.86, -.45, -.20])],
   [377, dict(pel=[0, .30, 0], hip=[.02, .72, 0], tor=[0, .52, .02], aL=[-.17, 0, 0], aR=[.26, 0, .06], fR=[-.3, 0, 0], kR=[.2, .3, -1], HL=[-.26, -.44, -.20], HR=[.30, -.46, -.14], dir=[.70, -.68, -.20], head=[0, .2])],
   [388, dict(pel=[0, .15, 0], hip=[0, .82, 0], tor=[.02, .20, 0], aL=[-.16, 0, 0], aR=[.18, 0, .02], HL=[-.26, -.50, -.18], HR=[.28, -.48, -.20], dir=[.45, -.80, -.40], head=[0, .05])],
   [404, dict(tor=[0, .26, 0], hip=[0, .81, 0], dir=[.38, -.80, -.46])]]
M = {
 'carica': dict(name='Carica con la spalla', src=FALL, v=.6, base=dict(C, stick='R', g=.10, toe=[0, .3, -1], eR=[.3, -.8, .6], eL=[-.6, -.8, .2]), keys=SPINTA+[       # resta in piedi: il rientro non è nel video
   [262, dict(tor=[.05, .40, -.05], hip=[-.02, .79, 0], aL=[-.17, 0, .02], aR=[.18, 0, .10], fR=[-.2, 0, 0], HL=[-.24, -.32, -.40], dir=[.80, -.50, -.20], head=[.1, .10])],
   [276, dict(tor=[0, .42, 0], hip=[0, .77, 0], aL=[-.16, 0, -.02], aR=[.17, 0, .04], HL=[-.24, -.42, -.28], HR=[.26, -.44, -.24], dir=[.42, -.78, -.46], pel=[0, .2, 0], head=[0, .08])]]),
 'caricacade': dict(name='Carica, cade e si rialza', src=FALL, v=.6, base=dict(C, stick='R', g=.10, toe=[0, .3, -1], eR=[.3, -.8, .6], eL=[-.6, -.8, .2]), keys=SPINTA+[
   [260, dict(pel=[.05, .35, -.10], tor=[.10, .52, -.20], hip=[-.06, .72, -.06], aL=[-.16, 0, .22], aR=[.26, .06, .42], fR=[-.4, -.7, 0], HL=[-.24, -.14, -.50], HR=[.38, -.22, -.12], dir=[.90, .28, .20])],
   [267, dict(pel=[.05, .55, -.25], tor=[.10, .72, -.30], hip=[-.08, .54, -.06], aL=[-.10, .02, .40], fL=[.2, -1.0, 0], aR=[.36, .16, .48], fR=[-.6, -.6, 0], HL=[-.28, -.16, -.46], HR=[.34, -.06, -.22], dir=[.74, .60, .20], head=[.2, .4])],
   [274, dict(pel=[0, .75, -.45], tor=[.10, .88, -.42], hip=[-.10, .36, -.02], aL=[-.04, 0, .56], fL=[.3, -1.6, 0], kL=[-.5, -.4, -.4], aR=[.34, .24, .58], fR=[-.6, -.5, 0], kR=[.5, .5, -.4], WL=[-.40, .10, -.55], HR=[.36, -.04, -.26], dir=[.78, .56, .16])],
   [284, dict(pel=[0, .85, -.70], tor=[.12, 1.05, -.55], hip=[-.10, .22, .02], aL=[.02, 0, .66], aR=[.32, .20, .66], WL=[-.42, .07, -.50], HR=[.32, -.20, -.30], dir=[.92, .16, .20], head=[.2, .7])],
   [296, dict(pel=[0, .90, -.75], tor=[.14, 1.15, -.55], hip=[-.10, .20, .04], aR=[.30, .12, .68], fR=[-.6, -.9, 0], dir=[.95, .10, .10])], [314, dict(aR=[.32, .08, .66])],
   [323, dict(pel=[.05, .95, -.35], tor=[.15, 1.30, -.35], hip=[-.05, .30, .08], aL=[-.10, 0, .56], aR=[.28, .02, .50], fL=[.1, -2.0, 0], fR=[-.3, -1.6, 0], kL=[-.2, -1, -.3], kR=[.3, -.6, -.5], WL=[-.34, .07, -.52], WR=[.28, .12, -.44], dir=[.90, -.06, -.20])]]+RIALZO),
 # --- chi la subisce: maglia nera. Colpito da destra, vola in avanti, cade su un ginocchio e resta raccolto
 'caduta': dict(name='Colpito, cade', src=FALL, v=.5, base=dict(C, stick='L', g=.08, toe=[0, .3, -1]), keys=[
   [218, dict(pel=[0, .30, 0], tor=[.05, .66, 0], hip=[0, .74, 0], aL=[-.18, 0, -.06], aR=[.18, 0, .18], fR=[-.2, -.2, 0], HL=[-.18, -.40, -.32], HR=[.20, -.36, -.30], dir=[-.10, -.62, -.78], head=[0, .10])],
   [230, dict(tor=[.05, .70, 0], hip=[0, .73, 0])],
   [237, dict(pel=[0, .45, -.08], tor=[-.10, .86, -.16], hip=[-.05, .74, -.05], aL=[-.18, 0, .10], aR=[.12, .02, .32], fR=[-.2, -.4, 0], HL=[-.24, -.36, -.36], HR=[.28, -.24, -.34], dir=[-.20, -.66, -.72], head=[0, .2])],
   [247, dict(pel=[0, .70, -.12], tor=[-.10, 1.10, -.18], hip=[-.06, .74, -.08], aL=[-.16, .02, .34], aR=[.10, .03, .50], fL=[.1, -.4, 0], fR=[-.2, -.6, 0], HL=[-.24, -.32, -.42], HR=[.26, -.22, -.44], head=[0, .4])],
   [255, dict(pel=[0, .95, -.12], tor=[-.05, 1.32, -.14], hip=[-.04, .64, -.08], aL=[-.14, .05, .50], aR=[.10, .10, .60], fL=[.1, -.9, 0], fR=[-.2, -1.2, 0], kL=[-.1, -.4, -.7], kR=[.1, -.4, -.7], WL=[-.28, .46, -.86], WR=[.24, .52, -.84], dir=[-.25, -.35, -.90])],
   [262, dict(pel=[0, 1.10, -.10], tor=[0, 1.45, -.10], hip=[0, .46, 0], aL=[-.14, 0, .48], aR=[.13, .10, .50], fL=[.1, -2.2, 0], fR=[-.1, -2.0, 0], kL=[-.1, -1, -.2], kR=[.1, -1, -.2], WL=[-.32, .08, -.84], WR=[.28, .16, -.86], dir=[-.55, -.06, -.80], head=[0, .7])],
   [269, dict(pel=[.05, 1.20, -.06], tor=[.10, 1.56, .04], hip=[0, .36, .06], aL=[-.18, 0, .56], aR=[.18, 0, .60], WL=[-.34, .06, -.72], WR=[.28, .07, -.74], head=[.15, .95])],
   [280, dict(pel=[.05, 1.05, 0], tor=[.10, 1.48, .06], hip=[0, .33, .12], aL=[-.18, 0, .52], aR=[.18, 0, .54], WL=[-.30, .06, -.54], WR=[.22, .07, -.52], head=[.1, 1.1])],
   [300, dict(pel=[0, .85, 0], tor=[.05, 1.34, .04], hip=[0, .34, .14], WL=[-.24, .06, -.38], WR=[.14, .10, -.34], head=[.05, 1.25])],
   [340, dict(tor=[0, 1.30, .02], hip=[0, .345, .14], head=[-.05, 1.30])], [386, dict(tor=[.04, 1.35, 0], hip=[0, .34, .14])]]),
 'rialzata': dict(name='Si rialza da terra', src=FALL, v=.05, base=dict(C, stick='R', g=.10, toe=[0, .3, -1]), keys=RIALZO),
 'corpo': dict(name='Spalla contro spalla', src=FALL, v=.35, loop=48, close=.35, base=dict(C, stick='R', g=.12, toe=[0, .3, -1], aL=[-.34, 0, -.04], aR=[.34, 0, .16], fL=[.25, 0, 0], fR=[-.35, 0, 0]), keys=[
   [30, dict(pel=[0, .25, 0], tor=[0, .42, 0], hip=[0, .77, 0], HL=[-.26, -.40, -.28], HR=[.28, -.44, -.26], dir=[.40, -.76, -.50])],
   [42, dict(tor=[.05, .46, -.20], hip=[-.05, .74, 0], HL=[-.30, -.26, -.26], HR=[.34, -.42, -.24], dir=[.66, -.60, -.46])],
   [48, dict(tor=[.10, .48, -.28], hip=[-.09, .73, 0], HL=[-.28, -.20, -.32], HR=[.38, -.36, -.28], dir=[.82, -.36, -.44], head=[.1, .15])],
   [56, dict(tor=[.14, .54, -.30], hip=[-.10, .71, 0])], [64, dict(tor=[.06, .50, -.24], hip=[-.07, .73, 0], HL=[-.30, -.18, -.38], dir=[.90, -.14, -.42])],
   [72, dict(tor=[.12, .50, -.30], hip=[-.10, .72, 0], dir=[.92, -.10, -.38])], [80, dict(tor=[.06, .46, -.24], hip=[-.08, .73, 0], HL=[-.28, -.22, -.34], dir=[.86, -.30, -.42])]]),
}
# --- panchina: in piedi contro la sponda (davanti, a 45 cm, alta poco più di un metro)
B = dict(C, sponda=1, fL=[.2, 0, 0], fR=[-.2, 0, 0], aL=[-.17, 0, .02], aR=[.17, 0, .04], hip=[0, .82, 0])
M.update({
 'batte': dict(name='Batte sulla sponda e urla', src=FEST, loop=280, close=.1, base=dict(B, stick='L', g=.55, HL=[-.3, -.3, -.3], toe=[-1, 0, -.3], dir=[.10, -.98, .12]), keys=[
   [280, dict(pel=[0, .25, 0], tor=[0, .66, 0], hip=[0, .80, .06], WL=[-.33, 1.12, -.36], WR=[.24, 1.10, -.44], head=[-.15, .02])],
   [286, dict(WR=[.24, 1.30, -.42], tor=[.03, .60, 0])], [291, dict(WR=[.24, 1.10, -.44], tor=[-.02, .70, 0], hip=[0, .79, .06])],
   [297, dict(WR=[.24, 1.34, -.40], tor=[.03, .58, .02], hip=[0, .81, .06])], [302, dict(WR=[.24, 1.10, -.44], tor=[-.02, .70, 0], hip=[0, .79, .06], head=[-.25, -.05])],
   [310, dict(tor=[0, .64, 0], WR=[.24, 1.11, -.44])], [318, dict(tor=[.02, .68, 0], hip=[0, .80, .06], head=[-.3, -.05])], [324, dict(WR=[.24, 1.32, -.42], tor=[.03, .60, 0])], [329, dict(WR=[.24, 1.10, -.44], tor=[-.02, .70, 0], hip=[0, .79, .06], head=[-.15, .02])]]),
 'pugnosu': dict(name='Pugno al cielo dalla panchina', src=FEST, loop=334, close=.15, base=dict(B, stick='L', g=.45, toe=[-1, 0, -.3], HL=[-.30, -.22, -.30], dir=[-.12, -.99, .05]), keys=[
   [280, dict(tor=[-.10, .16, 0], HR=[.26, -.46, -.18], head=[-.25, .05])], [287, dict(HR=[.12, -.34, -.34])], [293, dict(HR=[.00, -.18, -.36], tor=[-.05, .14, 0])], [299, dict(HR=[.10, .00, -.38])],
   [305, dict(HR=[.24, .18, -.28], tor=[-.14, .08, -.02])], [312, dict(HR=[.30, .32, -.20], tor=[-.18, .02, -.05], hip=[0, .84, 0])], [322, dict(HR=[.31, .46, -.16], tor=[-.20, .0, -.07], head=[-.35, -.08])],
   [334, dict(HR=[.30, .46, -.18])], [343, dict(HR=[.30, .38, -.22], hip=[0, .82, 0])], [352, dict(HR=[.30, .48, -.16], hip=[0, .845, 0], tor=[-.18, -.02, -.06])], [361, dict(HR=[.30, .39, -.22], hip=[0, .82, 0], tor=[-.22, .02, -.07])], [370, dict(HR=[.31, .47, -.17], hip=[0, .84, 0])]]),
 'steccasu': dict(name='Stecca in alto e urlo', src=FEST, loop=334, close=.15, base=dict(B, stick='R', g=.52, eR=[.6, -.9, .2], eL=[-.6, -.9, .2], toe=[1, 0, -.4], dir=[.08, -.99, -.02]), keys=[
   [280, dict(pel=[0, .3, 0], tor=[-.05, .80, .04], hip=[0, .78, .10], WL=[-.24, 1.12, -.42], WR=[.10, 1.14, -.40], head=[-.35, .10])], [294, dict(tor=[-.05, .74, .04])],
   [304, dict(pel=[0, .15, 0], tor=[-.10, .42, 0], hip=[0, .82, .02], WL=[-.24, 1.16, -.40], WR=[.12, 1.24, -.40])],
   [314, dict(pel=[0, .05, 0], tor=[-.14, .16, 0], hip=[0, .84, 0], HL=[-.22, -.18, -.38], HR=[.14, -.04, -.40], head=[-.35, 0])], [324, dict(HR=[.16, .10, -.38], HL=[-.24, -.14, -.36], tor=[-.16, .06, 0])],
   [334, dict(HR=[.18, .22, -.36], tor=[-.16, .02, 0], hip=[0, .85, 0], head=[-.35, -.06])], [344, dict(HR=[.18, .10, -.38], hip=[0, .825, 0], tor=[-.14, .06, 0])], [354, dict(HR=[.18, .24, -.35], hip=[0, .85, 0], tor=[-.18, .0, 0])],
   [364, dict(HR=[.18, .11, -.38], hip=[0, .825, 0], tor=[-.14, .06, .02])], [374, dict(HR=[.18, .22, -.36], hip=[0, .85, 0], tor=[-.16, .02, 0])]]),
# --- compagni in pista
 'abbraccio': dict(name='Abbraccio al marcatore', src=FEST, v=.12, loop=200, close=.25, base=dict(C, stick='R', g=.30, toe=[0, 1, .1], aL=[-.18, 0, -.02], aR=[.18, 0, .06], eL=[-.8, -.8, .2], eR=[.8, -.8, .2]), keys=[
   [186, dict(tor=[0, .30, 0], hip=[0, .80, 0], HL=[-.46, .00, -.34], HR=[.46, .02, -.34], dir=[.50, -.30, -.80])],
   [194, dict(tor=[.05, .22, -.06], hip=[0, .80, -.02], WL=[-.32, 1.22, -.50], WR=[.33, 1.34, -.46], dir=[-.55, .15, -.82], head=[.35, .10])],
   [200, dict(tor=[.08, .20, -.10], hip=[0, .81, -.04], WL=[-.23, 1.18, -.58], WR=[.24, 1.34, -.56], dir=[-.80, .10, -.60], head=[.40, .15])],
   [207, dict(tor=[.10, .22, -.05], hip=[-.02, .79, -.04])], [214, dict(tor=[.04, .20, -.12], hip=[.02, .82, -.04], WR=[.23, 1.30, -.57])], [221, dict(tor=[.08, .22, -.07], hip=[0, .79, -.04])]]),
 'abbracciato': dict(name='Il marcatore, abbracciato', src=FEST, v=.12, loop=200, close=.25, base=dict(C, stick='L', g=.30, toe=[0, 1, .1], aL=[-.18, 0, .04], aR=[.18, 0, -.02], eL=[-.8, -.8, .2], eR=[.8, -.8, .2]), keys=[
   [186, dict(tor=[0, .16, 0], hip=[0, .81, 0], HL=[-.44, -.10, -.30], HR=[.44, -.10, -.30], dir=[-.6, -.2, -.75])],
   [194, dict(tor=[-.05, .14, .06], WL=[-.35, 1.02, -.42], WR=[.35, 1.04, -.44], dir=[.45, .10, -.88], head=[-.35, 0])],
   [200, dict(tor=[-.08, .14, .10], WL=[-.27, 1.00, -.56], WR=[.26, 1.04, -.57], dir=[.86, .22, -.46], head=[-.40, -.05])],
   [207, dict(tor=[-.10, .16, .05], hip=[.02, .79, 0])], [214, dict(tor=[-.04, .12, .12], hip=[-.02, .82, 0])], [221, dict(tor=[-.08, .15, .07], hip=[0, .79, 0])]]),
 'braccetto': dict(name='A braccetto, urlando', src=FEST, v=.25, loop=238, close=.2, base=dict(C, stick='L', g=.16, toe=[-.3, .3, -1], eL=[-.8, -.4, .4], eR=[.5, -.5, .9], aL=[-.18, 0, -.02], aR=[.15, 0, .04]), keys=[      # il compagno è alla sua destra
   [226, dict(tor=[-.15, .24, .08], hip=[0, .80, 0], HL=[-.12, -.36, -.38], WR=[.44, 1.40, .08], dir=[.75, .10, -.62], head=[-.4, .02])],
   [232, dict(tor=[-.05, .18, .10], hip=[.02, .81, 0], HL=[-.16, -.40, -.36], WR=[.54, 1.43, .20], dir=[.50, -.10, -.82])],
   [238, dict(tor=[0, .14, .10], hip=[.03, .82, 0], HL=[-.22, -.42, -.30], WR=[.56, 1.44, .22], dir=[.20, -.50, -.80], head=[-.35, -.04])],
   [247, dict(tor=[.03, .22, .08], hip=[.02, .79, 0])], [256, dict(tor=[-.02, .10, .12], hip=[.04, .83, 0], head=[-.15, -.10])], [262, dict(tor=[0, .18, .09], hip=[.03, .80, 0], head=[-.3, 0])]]),
 'mucchio': dict(name='Si butta nel mucchio', src=FEST, v=.2, loop=274, close=.3, base=dict(C, stick='R', g=.34, toe=[0, .3, -1], eL=[-.5, -.9, .3], eR=[.5, -.9, .3], aL=[-.18, 0, -.06], aR=[.18, 0, .16]), keys=[
   [250, dict(pel=[0, .3, 0], tor=[0, .52, 0], hip=[0, .74, 0], HL=[-.42, -.12, -.26], HR=[.42, -.10, -.26], dir=[.70, -.30, -.62], head=[0, .05])],
   [258, dict(tor=[0, .50, 0], HL=[-.50, .04, -.30], HR=[.50, .06, -.30], dir=[.70, .10, -.70], aR=[.20, .06, .32], fR=[-.2, -.5, 0])],
   [266, dict(tor=[.04, .40, 0], hip=[0, .78, -.02], WL=[-.46, 1.32, -.44], WR=[.46, 1.36, -.42], dir=[.30, .72, -.62], aR=[.17, 0, .10], fR=[-.2, 0, 0])],
   [274, dict(tor=[.02, .36, 0], hip=[0, .80, -.02], WL=[-.42, 1.32, -.50], WR=[.42, 1.36, -.48], dir=[.16, .90, -.40], head=[.1, .15])],
   [282, dict(tor=[.05, .42, .04], hip=[0, .77, -.02])], [290, dict(tor=[-.02, .34, -.03], hip=[0, .81, -.02], head=[-.1, .10])]]),
})
# --- il portiere di riserva: stecca alta nella destra, guantone che pompa
G = {'gioia': dict(name='Il più felice di tutti', src=FEST, loop=420, close=.35, base=dict(hip=[0, .85, 0], aL=[-.24, .2135, 0], aR=[.24, .2135, 0], fL=[.25, 0, 0], fR=[-.25, 0, 0], eL=[-.4, -.9, .4], eR=[.6, -.8, .2], kL=[-.15, .3, -1], kR=[.15, .3, -1], dir=[.05, -.99, -.08], toe=[-.5, 0, -1]), keys=[
   [370, dict(tor=[0, .16, 0], HR=[.36, -.10, -.26], HL=[-.34, -.20, -.30])], [382, dict(HR=[.38, .18, -.22], HL=[-.46, -.02, -.28], tor=[.05, .08, 0])], [396, dict(HR=[.40, .36, -.12], HL=[-.54, .0, -.20], tor=[.08, .02, 0], hip=[0, .87, 0], head=[.1, 0])],
   [408, dict(HL=[-.42, -.26, -.28], tor=[.04, .08, 0], hip=[0, .84, 0])], [420, dict(HL=[-.34, -.32, -.30], tor=[0, .10, 0], hip=[0, .86, 0], head=[0, .05])],
   [432, dict(HL=[-.42, -.08, -.36], tor=[0, .26, 0], hip=[0, .81, 0], head=[0, .25])], [444, dict(HL=[-.52, .06, -.28], tor=[.04, .12, 0], hip=[0, .85, 0], head=[.05, .08])], [456, dict(HL=[-.60, .08, -.14], tor=[.06, .02, 0], hip=[0, .88, 0], HR=[.42, .38, -.10])],
   [480, dict(HL=[-.58, -.02, -.18], tor=[.08, .04, .03], hip=[0, .86, 0], head=[.2, 0])], [492, dict(HL=[-.50, .02, -.26], tor=[.04, .10, 0], hip=[0, .84, 0])], [504, dict(HL=[-.40, .10, -.34], tor=[0, .24, 0], hip=[0, .81, 0], head=[0, .2])],
   [516, dict(HL=[-.24, .16, -.38], tor=[-.04, .20, 0], hip=[0, .84, 0], head=[.1, .1])], [528, dict(HL=[-.36, -.16, -.34], tor=[0, .10, 0], hip=[0, .86, 0], head=[0, .05])]])}
if __name__ == '__main__':
    root = sys.argv[1]; out = {}
    for k, m in {**M, **G}.items():
        gk = k in G; base = {a: v for a, v in m['base'].items() if a != 'sponda'}; keys = world(m['keys'], base)
        c, miss = build(keys, goalie=gk, base=base, loop=m.get('loop'), close=m.get('close', .4), src=60)
        c.update(name=m['name'], src=m['src'], v=m.get('v', 0), rate=1, sfps=60, fest=k)
        if gk: c['goalie'] = 1; d = nz(np.tile(base['dir'], (c['n'], 1)).astype(float)); z = np.tile(base['toe'], (c['n'], 1)); z = nz(z-np.sum(z*d, 1)[:, None]*d); c['gstick'] = q4(np.stack([np.cross(-d, -z), -d, -z], -1)).round(4).tolist(); c.pop('az', 0); c.pop('x', 0)
        if 'sponda' in m['base']: c['sponda'] = 1
        out[k] = c; print(k, c['n'], round((c['n']-1)/c['fps'], 2), 's', miss)
    f = os.path.join(root, 'src/game/ContactMovesData.js'); s = json.dumps(out, separators=(',', ':'), ensure_ascii=False)
    open(f, 'w', encoding='utf-8', newline='\n').write('// Generato da tools/generate_contact_moves.py: cariche, cadute, panchina e compagni dai video. Non modificare a mano.\nwindow.HIL_CONTACT_MOVES=' + s + ';\n'); print(os.path.getsize(f)//1024, 'KB')
