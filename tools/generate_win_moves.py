"""Festa di fine partita da videos/game win.mp4 e seconda stretta di mano da videos/handshake 2.mp4 -> src/game/WinMovesData.js
(chi sta dove e quando: src/game/WinParty.js).

Stesso metodo di tools/generate_contact_moves.py: pose chiave lette sui fotogrammi, il resto con la cinematica inversa.
Uso (dalla cartella del progetto):  python tools/generate_win_moves.py .
"""
import json, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from generate_video_moves import build, nz, q4
from generate_contact_moves import world, C

WIN, HS = 'game win.mp4', 'handshake 2.mp4'
UP = dict(C, hip=[0, .82, 0], pel=[0, .08, 0], g=.34, toe=[0, .3, -1])

def pattina(f, amp=1, **b):
    """passo largo e busto alto, come il marcatore del video: spinta destra, raccolta, spinta sinistra, raccolta (66 fotogrammi)"""
    p = b.get('p', .14)
    return [
     [f,    dict(pel=[-.10*amp, .14, -.04], tor=[.08*amp, p, .03], hip=[-.045*amp, .795, 0], aL=[-.09, 0, -.10], fL=[.08, 0, 0], aR=[.27*amp, .03, .32*amp], fR=[-.40, -.50*amp, 0])],
     [f+9,  dict(hip=[-.05*amp, .805, 0], aR=[.24*amp, .10*amp, .36*amp], fR=[-.35, -.65*amp, 0])],
     [f+19, dict(pel=[0, .12, 0], tor=[0, p, 0], hip=[-.025*amp, .825, 0], aL=[-.10, 0, .06], aR=[.15, .09*amp, .06], fR=[-.10, -.10, 0])],
     [f+33, dict(pel=[.10*amp, .14, .04], tor=[-.08*amp, p, -.03], hip=[.045*amp, .795, 0], aR=[.09, 0, -.10], fR=[-.08, 0, 0], aL=[-.27*amp, .03, .32*amp], fL=[.40, -.50*amp, 0])],
     [f+42, dict(hip=[.05*amp, .805, 0], aL=[-.24*amp, .10*amp, .36*amp], fL=[.35, -.65*amp, 0])],
     [f+52, dict(pel=[0, .12, 0], tor=[0, p, 0], hip=[.025*amp, .825, 0], aR=[.10, 0, .06], aL=[-.15, .09*amp, .06], fL=[.10, -.10, 0])]]
def con(keys, *extra):
    """aggiunge campi a ogni posa della pattinata"""
    return [[f, {**o, **(extra[i % len(extra)] if extra else {})}] for i, (f, o) in enumerate(keys)]
def saltella(f, s, **b):
    """nel mucchio: si molleggia sulle ginocchia e si spostano i piedi, uno per volta (ciclo di 78 fotogrammi, sfasato con s)"""
    h, p = b.get('h', .80), b.get('p', .34); x = .03*s
    return [
     [f,    dict(hip=[0, h, 0], tor=[.03*s, p, 0], aL=[-.17, 0, 0], aR=[.17, 0, .06], fL=[.12, 0, 0], fR=[-.12, 0, 0])],
     [f+13, dict(hip=[x, h-.045, 0], tor=[0, p+.07, .05*s])],
     [f+24, dict(hip=[x, h+.025, 0], tor=[-.03*s, p-.05, .03*s], aL=[-.19, .07, .04], fL=[.12, -.25, 0])],
     [f+36, dict(hip=[0, h-.04, 0], tor=[-.05*s, p+.06, -.02*s], aL=[-.20, 0, .02], fL=[.12, 0, 0])],
     [f+50, dict(hip=[-x, h+.025, 0], tor=[0, p-.04, -.05*s], aR=[.20, .07, .02], fR=[-.12, -.25, 0])],
     [f+63, dict(hip=[-x, h-.04, 0], tor=[.05*s, p+.05, -.03*s], aR=[.18, 0, .05], fR=[-.12, 0, 0])]]

M = {
 # --- verso il mucchio
 'corsa': dict(name='Il marcatore corre a braccio alzato', v=.75, loop=500, close=.233, base=dict(UP, stick='L', eR=[.8, -.4, .4], eL=[-.8, -.5, .3]), keys=con(pattina(500, .9),
   dict(HL=[-.28, -.22, -.36], dir=[.22, .72, -.62], HR=[.32, .30, -.24], head=[-.25, -.05]), dict(HR=[.33, .36, -.20]), dict(HL=[-.29, -.17, -.36], HR=[.32, .40, -.16], head=[-.35, -.05]), dict(HR=[.33, .32, -.22]), dict(HL=[-.28, -.24, -.36], head=[-.20, 0]), dict(HR=[.32, .38, -.18]))),
 'insegue': dict(name='Il compagno lo insegue, braccio teso', v=.9, loop=600, close=.233, base=dict(UP, stick='R', g=.20, toe=[0, .3, -1], eR=[.7, -.4, .6], eL=[-.7, -.8, .1], head=[.05, -.02]), keys=con(pattina(600, 1.15, p=.26),
   dict(HL=[-.16, .02, -.52], HR=[.36, -.38, .04], dir=[.42, -.36, .82]), dict(HL=[-.15, .07, -.54]), dict(HR=[.35, -.44, -.10], dir=[.48, -.44, .74]), dict(HL=[-.16, .10, -.52]), dict(HL=[-.18, .05, -.52]), dict(HR=[.36, -.40, .02]))),
 'arriva': dict(name='Arrivano a braccia alzate', v=.85, loop=700, close=.233, base=dict(UP, stick='R', g=.42, toe=[0, .3, -1], eR=[.9, -.5, .1], eL=[-.9, -.5, .1], head=[0, -.10]), keys=con(pattina(700, 1.05, p=.12),
   dict(HL=[-.42, .24, -.24], HR=[.40, .30, -.22], dir=[.12, .97, -.18]), dict(HL=[-.45, .30, -.18]), dict(HR=[.42, .36, -.16], dir=[.20, .97, -.05]), dict(HL=[-.42, .22, -.26]), dict(HL=[-.44, .29, -.18], HR=[.40, .29, -.22]), dict(dir=[.10, .98, -.15]))),
 'aperte': dict(name='Apre le braccia ai compagni', v=.12, loop=744, close=.3, base=dict(UP, stick='L', g=.34, toe=[0, .3, -1], eL=[-.6, -.8, .2], eR=[.6, -.8, .2]), keys=[
   [708, dict(tor=[0, .14, 0], HL=[-.30, -.20, -.36], HR=[.36, .16, -.28], dir=[.05, .80, -.60], head=[0, 0])], [722, dict(tor=[-.05, .02, 0], HL=[-.46, .00, -.28], HR=[.50, .10, -.20], dir=[-.30, .90, -.32], aL=[-.16, 0, -.04], aR=[.17, 0, .10])],
   [734, dict(tor=[-.08, -.05, 0], hip=[0, .84, 0], HL=[-.56, .08, -.16], HR=[.57, .10, -.14], dir=[-.42, .90, -.10], head=[-.05, -.14])], [744, dict(tor=[-.04, .0, .02], hip=[0, .815, 0], HL=[-.57, .02, -.18])],
   [756, dict(tor=[.03, -.05, 0], hip=[.01, .84, 0], HL=[-.55, .10, -.18], HR=[.55, .14, -.18], head=[.05, -.16])], [768, dict(tor=[.02, .01, -.02], hip=[0, .815, 0], HR=[.57, .04, -.18])]]),
 # --- nel mucchio
 'centro': dict(name='Al centro del mucchio', loop=790, close=.217, base=dict(UP, stick='L', g=.42, toe=[0, .3, -1], eL=[-.8, -.6, .2], eR=[.8, -.6, .2]), keys=con(saltella(790, 1, h=.825, p=.10),
   dict(WL=[-.50, 1.46, -.26], WR=[.52, 1.44, -.24], dir=[-.10, .98, .15], head=[.10, .10]), dict(head=[.20, .30]), dict(head=[.05, -.08], WR=[.50, 1.50, -.28]), dict(head=[-.20, .20]), dict(head=[-.30, .05], WL=[-.50, 1.50, -.28]), dict(head=[-.10, .28]))),
 'stretto': dict(name='Stretti, braccia sulle spalle', loop=840, close=.217, base=dict(UP, stick='R', g=.24, toe=[1, .1, -.3], eL=[-.8, -.7, .3], eR=[.8, -.7, .3]), keys=con(saltella(840, 1, p=.34),
   dict(WL=[-.58, 1.40, -.30], WR=[.56, 1.40, -.28], dir=[.16, -.97, .20], head=[0, .22]), dict(head=[.08, .34]), dict(head=[.05, .10], WL=[-.58, 1.44, -.28]), dict(head=[-.06, .28]), dict(head=[-.12, .10], WR=[.56, 1.44, -.26]), dict(head=[-.05, .30]))),
 'steccaalta': dict(name='Stretti, con la stecca al cielo', loop=940, close=.217, base=dict(UP, stick='R', g=.62, toe=[-.4, .1, -1], eL=[-.8, -.7, .3], eR=[.8, -.7, .1]), keys=con(saltella(940, -1, p=.20),
   dict(WL=[-.58, 1.40, -.30], HR=[.28, .34, -.20], dir=[-.06, .99, -.10], head=[.05, .02]), dict(HR=[.29, .20, -.24]), dict(HR=[.28, .42, -.16], head=[-.05, -.14]), dict(HR=[.29, .22, -.24]), dict(HR=[.27, .42, -.18], dir=[.02, .99, -.12], head=[.12, -.10]), dict(HR=[.29, .24, -.22]))),
 'pacchecasco': dict(name='Pacche sul casco del marcatore', loop=860, close=.217, base=dict(UP, stick='L', g=.24, toe=[-1, .1, -.3], eL=[-.8, -.7, .3], eR=[.9, -.2, .1]), keys=con(saltella(860, -1, p=.26),
   dict(WL=[-.58, 1.40, -.30], dir=[-.16, -.97, .20], WR=[.10, 1.80, -.50], head=[-.02, .02]), dict(WR=[.10, 1.70, -.54]), dict(WR=[.12, 1.90, -.46], head=[.05, -.05]), dict(WR=[.10, 1.70, -.54]), dict(WR=[.12, 1.90, -.44]), dict(WR=[.10, 1.71, -.53], head=[-.08, .05]))),
 'addosso': dict(name='Si stringe da fuori', loop=900, close=.217, base=dict(UP, stick='R', g=.24, toe=[1, .1, -.3], eL=[-.8, -.7, .2], eR=[.8, -.7, .2]), keys=con(saltella(900, 1, h=.81, p=.24),
   dict(WL=[-.30, 1.44, -.52], WR=[.34, 1.42, -.50], dir=[.45, -.88, .10], head=[.10, .10]), dict(WL=[-.29, 1.38, -.54]), dict(WR=[.33, 1.48, -.50], head=[.20, -.04]), dict(WL=[-.30, 1.46, -.50]), dict(WR=[.34, 1.40, -.52], head=[-.10, .05]), dict(head=[-.15, .12]))),
 # --- il mucchio si scioglie
 'dueschiena': dict(name='Abbraccio e pacche sulla schiena', loop=1200, close=.25, base=dict(UP, stick='R', g=.34, toe=[0, 1, .1], aL=[-.17, 0, -.02], aR=[.17, 0, .06], eL=[-.8, -.7, .2], eR=[.8, -.8, .2]), keys=[
   [1200, dict(tor=[.05, .18, -.07], hip=[0, .81, -.03], WL=[-.25, 1.22, -.60], WR=[.26, 1.36, -.55], dir=[-.70, -.35, -.62], head=[.40, .12])], [1211, dict(WL=[-.27, 1.24, -.50])], [1220, dict(WL=[-.24, 1.20, -.61], hip=[.01, .80, -.03])], [1230, dict(WL=[-.27, 1.25, -.50], tor=[.08, .20, -.05])],
   [1239, dict(WL=[-.24, 1.20, -.61], head=[.36, .18])], [1262, dict(hip=[-.01, .815, -.03], tor=[.04, .17, -.08])], [1285, dict(WR=[.26, 1.32, -.55], head=[.42, .10])]]),
 'riposo': dict(name='Riprende fiato e parla', loop=1300, close=.6, base=dict(UP, stick='R', g=.12, toe=[-.6, .1, -1], HR=[.30, -.44, -.18], dir=[.30, -.84, -.45], eL=[-.8, -.4, .4], eR=[.7, -.4, .5]), keys=[
   [1300, dict(tor=[0, .10, 0], hip=[-.03, .83, 0], pel=[0, .05, -.03], HL=[-.28, -.46, -.10], head=[.10, .05])], [1332, dict(HL=[-.27, -.26, -.30], head=[.35, .02], tor=[.05, .08, 0])], [1350, dict(HL=[-.33, -.20, -.34])], [1366, dict(HL=[-.26, -.24, -.32], head=[.38, .12])],
   [1400, dict(HL=[-.28, -.45, -.12], hip=[.035, .83, 0], pel=[0, .05, .03], tor=[-.04, .12, 0], head=[.05, .02])], [1440, dict(head=[-.40, .04], tor=[-.10, .10, 0])], [1475, dict(head=[-.36, .14])], [1505, dict(head=[-.05, .05], tor=[-.02, .10, 0])]]),
 'sconfitto': dict(name='Gli sconfitti, testa bassa', v=.28, loop=1390, close=.5, base=dict(UP, stick='L', g=.10, toe=[0, .3, -1], HL=[-.28, -.46, -.20], HR=[.27, -.47, -.12], dir=[-.12, -.74, -.66], eL=[-.8, -.4, .4], eR=[.8, -.4, .4]), keys=[
   [1390, dict(pel=[-.05, .14, -.02], hip=[-.03, .80, 0], tor=[.04, .34, .02], aL=[-.10, 0, -.06], aR=[.20, .02, .22], fR=[-.3, -.2, 0], head=[0, .42])], [1420, dict(aR=[.14, .03, .06], fR=[-.1, 0, 0], hip=[-.01, .81, 0])],
   [1455, dict(pel=[.05, .14, .02], hip=[.03, .80, 0], tor=[-.04, .37, -.02], aR=[.10, 0, -.06], aL=[-.20, .02, .22], fL=[.3, -.2, 0], head=[.10, .50])], [1487, dict(aL=[-.14, .03, .06], fL=[.1, 0, 0], hip=[.01, .81, 0], head=[-.05, .44])]]),
}
GB = dict(hip=[0, .86, 0], aL=[-.24, .2135, 0], aR=[.24, .2135, 0], fL=[.25, 0, 0], fR=[-.25, 0, 0], eL=[-.6, -.8, .3], eR=[.7, -.8, .2], kL=[-.15, .3, -1], kR=[.15, .3, -1], dir=[.10, -.99, .06], toe=[-.5, 0, -1])
G = {
 'gkarriva': dict(name='Il portiere arriva a braccia larghe', v=.5, loop=880, close=.3, base=GB, keys=[
   [880, dict(tor=[0, .12, 0], hip=[-.04, .85, 0], HL=[-.56, .08, -.22], HR=[.46, .26, -.20], aR=[.30, .2135, .14], head=[0, -.05])], [898, dict(hip=[0, .87, 0], HL=[-.58, .16, -.16], aR=[.24, .2135, 0])], [916, dict(hip=[.04, .85, 0], aL=[-.30, .2135, .14], HR=[.48, .32, -.14])], [934, dict(hip=[0, .87, 0], aL=[-.24, .2135, 0], HL=[-.56, .10, -.22])]]),
 'gkstretto': dict(name='Il portiere nel mucchio', loop=960, close=.3, base=GB, keys=[
   [960, dict(tor=[0, .20, 0], HL=[-.36, -.02, -.44], HR=[.38, .30, -.20], head=[0, .05])], [978, dict(hip=[0, .82, 0], tor=[.05, .24, .03], HR=[.38, .18, -.26])], [996, dict(hip=[0, .87, 0], HL=[-.36, .06, -.42], HR=[.38, .36, -.16], head=[.10, -.06])],
   [1014, dict(hip=[0, .82, 0], tor=[-.05, .24, -.03], HR=[.38, .20, -.26], HL=[-.36, -.04, -.44])], [1032, dict(hip=[0, .87, 0], HR=[.38, .36, -.16], head=[-.10, -.04])]]),
}
# --- seconda stretta di mano: una squadra ferma in riga (stecca nella sinistra), l'altra le passa davanti a mani libere. 30 fotogrammi al secondo
RIGA = dict(C, stick='L', g=.14, toe=[0, .3, -1], hip=[0, .83, 0], pel=[0, .04, 0], tor=[0, .06, 0], aL=[-.15, 0, 0], aR=[.15, 0, .02], HL=[-.29, -.42, -.22], HR=[.28, -.47, -.10], dir=[-.16, -.74, -.65], eL=[-.8, -.5, .4], eR=[.8, -.6, .3], head=[0, .04])
def saluto(name, via, base, *mid, **k):
    """t = 0: le mani si toccano. Comincia e finisce nella posa di base"""
    B = {a: base[a] for a in ('tor', 'head', 'hip', 'HL', 'HR')}
    return dict(name=name, src=HS, fps=30, via=round(via*30), base=base, keys=[[via*30+30*t, o] for t, o in [(-.55, B), *mid, (.80, B)]], **k)
PASSA = dict(RIGA, HL=[-.28, -.47, -.10], dir=[-.10, -.80, -.55], aL=[-.13, 0, -.04], aR=[.13, 0, .06], eR=[.7, -.7, .2])
SCOSSE = [(-.30, dict(WR=[.14, .98, -.28], tor=[.10, .12, 0], head=[0, .08])), (-.06, dict(WR=[.03, 1.05, -.405], tor=[.16, .15, 0], head=[0, .10])), (.02, dict(WR=[.02, 1.06, -.41])), (.12, dict(WR=[.02, .99, -.41], head=[0, .18])), (.22, dict(WR=[.02, 1.07, -.41])), (.32, dict(WR=[.02, 1.01, -.41], head=[0, .06])), (.44, dict(WR=[.05, 1.03, -.38], tor=[.10, .11, 0])), (.60, dict(WR=[.20, .94, -.22], tor=[.03, .08, 0], head=[-.10, .04]))]
def piu(d):  # la stessa stretta con qualcosa in più in certi istanti
    return [(t, {**o, **d.get(t, {})}) for t, o in SCOSSE]
H = {
 'attesa': dict(name='In riga, aspetta il prossimo', src=HS, fps=30, loop=435, close=.6, base=RIGA, keys=[[435, dict(head=[.10, .04])], [460, dict(hip=[.02, .825, 0], head=[.30, .06])], [490, dict(hip=[0, .83, 0], head=[.12, .02], tor=[.03, .07, 0])], [520, dict(hip=[-.02, .825, 0], head=[-.10, .08], tor=[-.03, .06, 0])]]),
 'passa': dict(name='Passa al prossimo', src=HS, fps=30, v=.2, loop=480, close=.5, base=PASSA, keys=[[480, dict(hip=[-.02, .82, 0], head=[.05, .04])], [495, dict(aR=[.17, .02, .16], fR=[-.25, -.2, 0], hip=[-.03, .815, 0], HR=[.28, -.46, -.14])], [510, dict(aR=[.13, 0, 0], fR=[-.1, 0, 0], hip=[0, .825, 0])], [525, dict(aL=[-.17, .02, .14], fL=[.25, -.2, 0], hip=[.03, .815, 0], head=[-.05, .06])], [540, dict(aL=[-.13, 0, -.04], fL=[.1, 0, 0])]]),
 'da': saluto('Stretta frontale', 16.6, RIGA, *SCOSSE),
 'daparla': saluto('Stretta e due parole', 18.8, RIGA, *piu({-.06: dict(head=[.05, -.02]), .12: dict(head=[.10, .20]), .22: dict(head=[.12, .0]), .32: dict(head=[.10, .16]), .44: dict(head=[.20, .02]), .60: dict(head=[.35, .05])})),
 'stringe': saluto('Stretta passando', 15.4, PASSA, *SCOSSE),
 'stringebraccio': saluto('Stretta e mano sul braccio', 39.4, PASSA, *piu({-.30: dict(HL=[-.26, -.30, -.30]), -.06: dict(WL=[-.24, 1.18, -.56], tor=[.04, .20, 0]), .02: dict(WL=[-.24, 1.22, -.62]), .12: dict(WL=[-.24, 1.22, -.63], head=[.05, .20]), .22: dict(WL=[-.25, 1.26, -.57]), .32: dict(WL=[-.24, 1.21, -.63]), .44: dict(WL=[-.26, 1.18, -.50]), .60: dict(HL=[-.27, -.34, -.28])})),
 # si tirano a sé: mani strette fra i due petti, la sinistra dietro la schiena dell'altro
 'mezzoabbraccio': saluto('Stretta e mezzo abbraccio', 4.2, PASSA, *piu({-.30: dict(HL=[-.34, -.20, -.30]), -.06: dict(WR=[.05, 1.08, -.31], WL=[-.36, 1.26, -.46], tor=[-.05, .18, -.04], head=[.25, .08]), .02: dict(WR=[.05, 1.10, -.28], WL=[-.30, 1.28, -.58], tor=[-.10, .20, -.08], head=[.40, .10]), .12: dict(WR=[.05, 1.10, -.28], WL=[-.30, 1.33, -.52], head=[.42, .14]), .22: dict(WR=[.05, 1.10, -.28], WL=[-.30, 1.26, -.59], head=[.42, .10]), .32: dict(WR=[.05, 1.08, -.31], WL=[-.34, 1.28, -.50], head=[.25, .06]), .44: dict(HL=[-.36, -.16, -.34]), .60: dict(HL=[-.29, -.38, -.22])})),
 'riceveabbraccio': saluto('Riceve il mezzo abbraccio', 4.2, RIGA, *piu({-.06: dict(WR=[.05, 1.08, -.31], tor=[-.05, .16, -.04], head=[.25, .08]), .02: dict(WR=[.05, 1.10, -.28], tor=[-.10, .19, -.08], head=[.40, .10]), .12: dict(WR=[.05, 1.10, -.28], head=[.42, .16]), .22: dict(WR=[.05, 1.10, -.28], head=[.42, .10]), .32: dict(WR=[.05, 1.08, -.31], head=[.25, .06])})),
}
if __name__ == '__main__':
    root = sys.argv[1]; out = {}
    for k, m in {**M, **G, **H}.items():
        gk, fps = k in G, m.get('fps', 60); base = m['base']; keys = world(m['keys'], base)
        c, miss = build(keys, goalie=gk, base=base, loop=m.get('loop'), close=m.get('close', .4), src=fps)
        c.update(name=m['name'], src=m.get('src', WIN), v=m.get('v', 0), rate=1, sfps=fps)
        if 'via' in m: c['via'] = .55
        if gk: c['goalie'] = 1; d = nz(np.tile(base['dir'], (c['n'], 1)).astype(float)); z = np.tile(base['toe'], (c['n'], 1)); z = nz(z-np.sum(z*d, 1)[:, None]*d); c['gstick'] = q4(np.stack([np.cross(-d, -z), -d, -z], -1)).round(4).tolist(); c.pop('az', 0); c.pop('x', 0)
        out[k] = c; print(k, c['n'], round((c['n']-1)/c['fps'], 2), 's', miss)
    f = os.path.join(root, 'src/game/WinMovesData.js')
    open(f, 'w', encoding='utf-8', newline='\n').write('// Generato da tools/generate_win_moves.py: festa di fine partita e seconda stretta di mano, dai video. Non modificare a mano.\nwindow.HIL_WIN_MOVES=' + json.dumps(out, separators=(',', ':'), ensure_ascii=False) + ';\n'); print(os.path.getsize(f)//1024, 'KB')
