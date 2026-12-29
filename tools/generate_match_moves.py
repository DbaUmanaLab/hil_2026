"""Presentazione degli arbitri da videos/referee presentation.mp4; pattinata ed esultanze da videos/game actions.mp4; riscaldamento del portiere da videos/goalie_warm up.mp4
-> src/game/MatchMovesData.js (anche in preview/animations3d.html).

Stesso metodo di tools/generate_win_moves.py: pose chiave lette sui fotogrammi, il resto con la cinematica inversa.
Uso (dalla cartella del progetto):  python tools/generate_match_moves.py .
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from generate_video_moves import build
from generate_contact_moves import world, C
from generate_play_moves import REF
from generate_win_moves import UP, pattina, con, saltella

RP, GA = 'referee presentation.mp4', 'game actions.mp4'
AR = dict(REF, aL=[-.15, 0, 0], aR=[.15, 0, 0], HL=[-.27, -.47, -.10], HR=[.27, -.47, -.10], eL=[-.8, -.4, .4], eR=[.8, -.4, .4], fL=[.15, 0, 0], fR=[-.15, 0, 0])
def giri(f, n, passo, *extra, **k):
    """n falcate di fila, con campi in più a certi fotogrammi"""
    out = []
    for i in range(n): out += pattina(f+66*i, passo, **k)
    for g, o in extra:
        j = min(range(len(out)), key=lambda a: abs(out[a][0]-g)); out[j] = [out[j][0], {**out[j][1], **o}]
    return out
M = {
 # --- arbitri. f0 e sfps danno il punto del video accanto
 'aparla': dict(name='I due si parlano a centro pista', src=RP, fps=30, loop=2, close=.4, base=AR, keys=[
   [2, dict(tor=[0, .14, 0], head=[.05, .08], HL=[-.24, -.32, -.28])], [12, dict(HL=[-.22, -.20, -.38], head=[.02, .20])], [20, dict(HL=[-.27, -.24, -.34], head=[-.05, .06])], [28, dict(HL=[-.20, -.18, -.40], tor=[.05, .16, 0], head=[0, .18])],
   [40, dict(HL=[-.26, -.38, -.22], hip=[.02, .825, 0], head=[.08, .02])], [52, dict(HR=[.22, -.26, -.34], head=[.04, .16])], [62, dict(HR=[.26, -.30, -.30], tor=[-.05, .13, 0], head=[-.04, .04])], [74, dict(HR=[.27, -.46, -.12], HL=[-.27, -.45, -.12], hip=[-.01, .83, 0])]]),
 'apatto': dict(name='Una mano sul braccio e via', src=RP, fps=30, v=0, base=AR, keys=[
   [94, dict(tor=[0, .12, 0], head=[0, .08])], [102, dict(HL=[-.20, -.18, -.42], tor=[.05, .16, 0])], [108, dict(WL=[-.24, 1.26, -.62], tor=[-.05, .22, 0], head=[0, .12])], [113, dict(WL=[-.24, 1.30, -.56])], [118, dict(WL=[-.24, 1.25, -.62], head=[0, .22])],
   [126, dict(HL=[-.30, -.24, -.30], tor=[-.10, .18, 0], head=[-.20, .05])], [138, dict(HL=[-.28, -.44, -.12], tor=[-.05, .20, 0], hip=[0, .80, 0], head=[-.30, 0])]]),
 'apattina': dict(name='Parte e fischia in corsa', src=RP, fps=60, v=.62, loop=276+66*2, close=.233, base=dict(AR, HL=[-.30, -.36, -.22], HR=[.30, -.36, -.22], eL=[-.8, -.6, 0], eR=[.8, -.6, 0]), keys=giri(276, 3, 1.05,
   (276, dict(HL=[-.30, -.24, -.36], HR=[.34, -.42, .08])), (309, dict(HL=[-.34, -.42, .08], HR=[.28, -.10, -.36], head=[.10, 0])), (328, dict(HR=[.07, .09, -.27], head=[0, .04])), (342, dict(HL=[-.32, -.28, -.30], HR=[.065, .10, -.26])), (356, dict(HR=[.07, .10, -.26], head=[.10, 0])),
   (375, dict(HR=[.24, -.14, -.34], HL=[-.34, -.42, .08])), (394, dict(HR=[.32, -.36, -.16])), (408, dict(HL=[-.30, -.24, -.36], HR=[.34, -.42, .08], head=[.30, 0])), (441, dict(HL=[-.34, -.42, .08], HR=[.30, -.24, -.36], head=[.05, 0])), p=.30)),
 'aferma': dict(name='Alza la mano davanti a sé', src=RP, fps=30, v=.25, loop=690, close=.4, base=AR, keys=[
   [660, dict(tor=[0, .10, 0], aL=[-.13, 0, -.05], aR=[.15, 0, .08])], [668, dict(HR=[.30, -.10, -.36])], [675, dict(WR=[.30, 1.66, -.56], tor=[.05, .06, 0], hip=[-.02, .82, 0])], [682, dict(WR=[.27, 1.72, -.56])], [690, dict(WR=[.30, 1.68, -.57], hip=[0, .825, 0])], [700, dict(WR=[.26, 1.73, -.55], hip=[.02, .82, 0])], [708, dict(WR=[.29, 1.69, -.56])]]),
 'aarriva': dict(name='Si avvicina scivolando', src=RP, fps=60, v=.3, loop=2220, close=.233, base=AR, keys=con(pattina(2220, .5, p=.08),
   dict(HL=[-.28, -.44, -.18], HR=[.28, -.46, -.02], head=[0, .02]), dict(), dict(HL=[-.28, -.46, -.10]), dict(HL=[-.28, -.46, -.02], HR=[.28, -.44, -.18], head=[.05, .06]), dict(), dict(HR=[.28, -.46, -.10]))),
 'aintesa': dict(name='Primo piano: due parole, indica e pollice su', src=RP, fps=30, base=AR, keys=[
   [1155, dict(tor=[0, .12, 0], head=[0, .06])], [1163, dict(HL=[-.30, -.16, -.40], tor=[.10, .20, 0], head=[-.05, .02])], [1171, dict(HL=[-.42, .02, -.44], tor=[.14, .22, 0], head=[.20, .04])], [1178, dict(HL=[-.44, .05, -.42], head=[.24, .10])],
   [1187, dict(HL=[-.28, -.34, -.24], tor=[0, .36, 0], hip=[0, .80, -.03], head=[0, .02])], [1196, dict(head=[0, .16])], [1203, dict(head=[0, .0])], [1212, dict(HL=[-.27, -.46, -.12], tor=[-.05, .16, 0], hip=[0, .83, 0], head=[-.15, .05])],
   [1222, dict(HR=[.22, -.18, -.38], head=[-.25, .02])], [1230, dict(HR=[.24, -.02, -.42], tor=[-.05, .08, 0], head=[-.05, .14])], [1240, dict(HR=[.24, -.05, -.42], head=[0, .0])], [1252, dict(HR=[.25, -.02, -.41], head=[.02, .10])], [1262, dict(HR=[.27, -.38, -.22], head=[.10, .04])]]),
 # --- esultanze delle partite vere
 'trio': dict(name='Testa contro testa, in tre o quattro', src=GA, fps=60, loop=9780, close=.217, base=dict(UP, stick='R', g=.22, toe=[1, .1, -.3], eL=[-.8, -.8, .2], eR=[.8, -.8, .2]), keys=con(saltella(9780, 1, h=.81, p=.30),
   dict(WL=[-.46, 1.46, -.42], WR=[.46, 1.46, -.40], dir=[.12, -.98, .16], head=[0, .26]), dict(head=[.10, .34]), dict(WL=[-.46, 1.50, -.40], head=[.04, .16]), dict(head=[-.10, .32]), dict(WR=[.46, 1.50, -.38], head=[-.05, .16]), dict(head=[.05, .34]))),
 'cascocontro': dict(name='Mano dietro il casco, fronte contro fronte', src=GA, fps=60, loop=5560, close=.35, base=dict(UP, stick='L', g=.16, toe=[0, .3, -1], HL=[-.36, -.36, -.16], dir=[-.30, -.86, -.35], eL=[-.8, -.5, .3], eR=[.8, -.7, .2]), keys=[
   [5510, dict(tor=[0, .14, 0], HR=[.36, .10, -.34], head=[0, 0])], [5530, dict(WR=[.20, 1.70, -.62], tor=[.06, .20, 0], head=[0, .10])], [5545, dict(WR=[.17, 1.68, -.64], tor=[.08, .27, 0], hip=[0, .81, -.02], head=[0, .22])],
   [5560, dict(WR=[.17, 1.70, -.63], head=[.04, .16])], [5585, dict(tor=[.05, .30, .03], hip=[.02, .80, -.02], head=[-.04, .28])], [5610, dict(WR=[.17, 1.66, -.63], tor=[.09, .26, -.03], hip=[-.02, .81, -.02], head=[.05, .14])], [5635, dict(head=[0, .28], tor=[.06, .29, 0])]]),
 'saltello': dict(name='Salta su una gamba e carica il pugno', src=GA, fps=60, v=.35, base=dict(UP, stick='L', g=.50, toe=[-.4, .1, -1], eL=[-.8, -.6, .2], eR=[.8, -.6, .3]), keys=[
   [11760, dict(tor=[0, .20, 0], hip=[0, .78, 0], HL=[-.36, -.05, -.32], dir=[-.10, .95, -.30], HR=[.32, -.20, -.30])], [11774, dict(tor=[.05, .06, 0], hip=[-.02, .85, 0], HL=[-.38, .26, -.20], HR=[.36, .22, -.24], aR=[.16, .20, -.12], fR=[-.1, -.2, 0], head=[0, -.10])],
   [11786, dict(tor=[.10, .02, -.04], hip=[-.03, .86, 0], HR=[.30, -.10, -.36], aR=[.15, .38, -.20], fR=[-.1, -.35, 0], hop=.10)], [11798, dict(HR=[.34, .30, -.20], aR=[.16, .30, -.16], hop=.12)], [11810, dict(HR=[.26, -.18, -.36], hop=0, hip=[-.02, .80, 0], tor=[.05, .18, 0], aR=[.17, .10, -.05])],
   [11824, dict(aR=[.17, 0, .06], fR=[-.12, 0, 0], HR=[.36, .32, -.20], tor=[0, .04, 0], hip=[0, .84, 0])], [11840, dict(HR=[.30, -.06, -.36], tor=[0, .14, 0], hip=[0, .80, 0], HL=[-.38, .18, -.24])], [11856, dict(HR=[.38, .34, -.16], HL=[-.40, .30, -.16], tor=[0, 0, 0], hip=[0, .84, 0], head=[0, -.12])], [11890, dict(HR=[.39, .30, -.18], hip=[0, .81, 0], tor=[0, .08, 0])]]),
 'indica': dict(name='Indica chi gli ha dato il disco', src=GA, fps=60, v=.55, loop=5484, close=.233, base=dict(UP, stick='L', g=.40, toe=[0, .3, -1], eR=[.8, -.4, .2], eL=[-.8, -.5, .3]), keys=con(pattina(5484, .8, p=.12),
   dict(HL=[-.36, .16, -.28], dir=[-.12, .96, -.22], HR=[.24, .04, -.54], head=[-.10, -.05]), dict(HR=[.24, .0, -.55]), dict(HR=[.25, .07, -.53], HL=[-.37, .24, -.22]), dict(HR=[.24, .01, -.55]), dict(HR=[.25, .07, -.53]), dict(HL=[-.36, .18, -.26]))),
}
# --- pattinata delle partite vere. Fotogrammi per il ritmo (60 al secondo), v: quota della velocità di corsa
DUE = dict(stick='L', two=1, floor=1, toe='fuori', g=.04, g2=.50, HL=[-.08, -.42, -.30], dir=[.42, -.70, -.58], eL=[-.8, -.4, .5], eR=[.7, -.5, .4], kL=[-.15, .3, -1], kR=[.15, .3, -1], fL=[.1, 0, 0], fR=[-.1, 0, 0], hip=[0, .75, 0])
UNA = dict(stick='R', floor=1, toe='fuori', g=.05, eL=[-.8, -.5, .5], eR=[.7, -.5, .5], kL=[-.15, .3, -1], kR=[.15, .3, -1], fL=[.1, 0, 0], fR=[-.1, 0, 0], hip=[0, .75, 0])
def scatto(f):   # busto quasi orizzontale, spinta lunga di lato e all'indietro, il piede si stacca e rientra sotto il corpo
    a = [[0, dict(pel=[-.14, .42, -.06], tor=[.08, .92, .05], hip=[-.05, .70, 0], aL=[-.08, 0, -.12], fL=[.08, 0, 0], aR=[.30, .02, .40], fR=[-.50, -.45, 0])], [7, dict(hip=[-.06, .71, 0], aR=[.29, .10, .52], fR=[-.45, -.80, 0])], [14, dict(hip=[-.04, .74, 0], tor=[.03, .88, .02], pel=[-.05, .40, 0], aR=[.17, .15, .26], fR=[-.2, -.55, 0])], [21, dict(aR=[.10, .06, -.08], fR=[-.05, 0, 0], hip=[-.01, .73, 0], aL=[-.10, 0, .10])]]
    out = [[f+t, o] for t, o in a]; S = lambda v: [-v[0], v[1], v[2]]
    for t, o in a:
        m = {}
        for k, v in o.items():
            if k in ('pel', 'tor'): m[k] = [-v[0], v[1], -v[2]]
            elif k == 'hip': m[k] = S(v)
            elif k[0] == 'a': m['a'+('R' if k[1] == 'L' else 'L')] = S(v)
            else: m['f'+('R' if k[1] == 'L' else 'L')] = [-v[0], v[1], 0]
        out.append([f+27+t, m])
    return out
Z = {
 'scatto': dict(name='Scatto: busto basso, spinta lunga', v=1, loop=858, close=.1, base=dict(DUE, head=[0, -.25]), keys=scatto(858)),
 'planata': dict(name='Si lascia andare, piedi sfalsati', v=.92, loop=912, close=.5, base=DUE, keys=[
   [912, dict(pel=[0, .30, 0], tor=[.02, .66, 0], hip=[0, .73, 0], aL=[-.09, 0, -.17], aR=[.11, 0, .13], head=[0, -.10])], [936, dict(hip=[.015, .755, 0], tor=[-.02, .60, .02], aL=[-.08, 0, -.15])], [960, dict(hip=[0, .74, 0], tor=[.03, .64, -.02], aR=[.10, 0, .16], head=[.12, -.08])]]),
 'incrocio': dict(name='Curva a sinistra, passo incrociato', v=.9, turn=1.5, loop=11580, close=.12, base=dict(DUE, dir=[.30, -.70, -.62]), keys=[
   [11580, dict(pel=[.10, .30, -.16], tor=[.16, .62, -.12], hip=[-.17, .72, 0], aL=[-.06, 0, -.06], fL=[.12, 0, .35], aR=[.26, 0, .12], fR=[.0, -.05, .35], head=[.30, -.05])], [11589, dict(aR=[.27, .07, .20], fR=[0, -.35, .3], hip=[-.18, .74, 0])],
   [11597, dict(aR=[.12, .13, -.16], fR=[.1, -.1, .3])], [11606, dict(aR=[-.12, .02, -.24], fR=[.2, 0, .35], hip=[-.17, .73, 0], aL=[.02, 0, .08])], [11615, dict(aR=[-.10, 0, -.12], aL=[.16, .0, .26], fL=[.2, -.30, .35], hip=[-.18, .71, 0])],
   [11624, dict(aL=[.08, .11, .30], fL=[.15, -.6, .3], aR=[.02, 0, .0])], [11633, dict(aL=[-.10, .09, .04], fL=[.12, -.1, .3], aR=[.12, 0, .06], hip=[-.17, .74, 0])], [11641, dict(aL=[-.09, 0, -.10], fL=[.12, 0, .35], aR=[.20, 0, .10], fR=[0, 0, .35], hip=[-.17, .73, 0])]]),
 'largo': dict(name='Difensore: basso, largo, stecca avanti', v=.7, loop=10110, close=.2, base=dict(UNA, HL=[-.34, -.30, -.26], HR=[.24, -.26, -.46], dir=[.14, -.42, -.90], head=[0, -.20]), keys=[
   [10110, dict(pel=[-.08, .36, 0], tor=[-.10, .72, .03], hip=[.03, .68, 0], aL=[-.34, 0, .30], fL=[.40, -.35, 0], aR=[.15, 0, -.12])], [10122, dict(aL=[-.32, .06, .38], fL=[.35, -.6, 0], hip=[.05, .69, 0])], [10136, dict(aL=[-.20, .05, .04], fL=[.15, 0, 0], hip=[.02, .71, 0])],
   [10146, dict(aL=[-.17, 0, -.12], hip=[-.02, .69, 0], pel=[.08, .36, 0], tor=[.02, .72, -.03], aR=[.32, 0, .28], fR=[-.40, -.35, 0], HL=[-.36, -.36, -.12])], [10158, dict(aR=[.30, .06, .36], fR=[-.35, -.6, 0], hip=[-.04, .70, 0])], [10172, dict(aR=[.18, .05, .02], fR=[-.15, 0, 0], hip=[0, .71, 0], HL=[-.34, -.30, -.26])]]),
 'attesaalta': dict(name='Lontano dal disco: dritto, stecca appoggiata', v=0, loop=960, close=.6, base=dict(UNA, HL=[-.27, -.45, -.12], HR=[.26, -.40, -.26], dir=[.40, -.70, -.55]), keys=[
   [960, dict(pel=[0, .08, -.03], tor=[0, .16, 0], hip=[-.03, .82, 0], aL=[-.13, 0, -.02], aR=[.16, 0, .05], head=[.10, 0])], [1000, dict(head=[.45, .02], tor=[.06, .15, 0])], [1045, dict(hip=[.03, .82, 0], pel=[0, .08, .03], head=[.30, .05])], [1090, dict(head=[-.25, .02], tor=[-.06, .17, 0])], [1130, dict(hip=[0, .81, 0], head=[-.10, .05])]]),
}
# --- il portiere si scalda (videos/goalie_warm up.mp4, 30 al secondo): affondo a sinistra, a destra, poi divaricate a molla sempre più basse
LATO = dict(aL=[-.40, .205, .02], aR=[.40, .205, .02], fL=[.45, 0, .35], fR=[-.45, 0, .35], kL=[-.55, .5, -.8], kR=[.55, .5, -.8])
CENTRO = dict(LATO, hip=[0, .60, .06], pel=[0, .40, 0], tor=[0, .62, 0], head=[0, -.25], HL=[-.36, -.36, -.30], HR=[.38, -.40, -.22])
SINISTRA = dict(aL=[-.46, .205, .16], aR=[.50, .205, -.16], fL=[.75, 0, .2], fR=[.15, 0, .5], kL=[-.8, .6, -.6], kR=[.5, .3, -.9], hip=[-.20, .53, .05], pel=[.55, .40, .05], tor=[.80, .60, 0], head=[.20, -.20], HL=[-.24, -.22, -.42], HR=[.30, -.40, -.26])
DESTRA = dict(aL=[-.46, .205, -.04], aR=[.62, .205, .20], fL=[.35, 0, .35], fR=[-.60, 0, .4], kL=[-.6, .5, -.8], kR=[.7, .5, -.6], hip=[.05, .57, .08], pel=[-.15, .38, 0], tor=[-.14, .58, .05], head=[-.10, -.22], HL=[-.36, -.38, -.28], HR=[.46, -.32, -.18])
BASSO = dict(LATO, aL=[-.42, .205, .06], aR=[.42, .205, .06], hip=[0, .49, .10], pel=[0, .45, 0], tor=[0, .74, 0], head=[0, -.35], HL=[-.22, -.36, -.40], HR=[.26, -.38, -.36])
ALTO = dict(BASSO, aL=[-.62, .195, .06], aR=[.62, .195, .06], fL=[.6, 0, .4], fR=[-.6, 0, .4], hip=[0, .67, .10], pel=[0, .60, 0], tor=[0, .84, 0], head=[0, -.45])
SPACCATA = dict(BASSO, aL=[-.70, .19, .04], aR=[.70, .19, .04], fL=[.6, 0, .45], fR=[-.6, 0, .45], hip=[0, .43, .10], tor=[0, .70, 0], head=[0, -.32])
f30 = lambda t, *o: [round(t*30)+2, {a: b for d in o for a, b in d.items()}]
G = {
 'gkscalda': dict(name='Il portiere si scalda', src='goalie_warm up.mp4', fps=30, loop=2, close=.5, base=dict(CENTRO, eL=[-.8, -.4, .4], eR=[.8, -.4, .4], pL=[-.15, 0, -1], pR=[.15, 0, -1], az=.3), keys=[
   f30(0, CENTRO), f30(.55, SINISTRA, dict(hip=[-.12, .60, .05])), f30(1.0, SINISTRA), f30(1.5, SINISTRA, dict(hip=[-.22, .50, .05], head=[.35, -.15])), f30(2.0, SINISTRA, dict(hip=[-.18, .55, .05])), f30(2.4, SINISTRA, dict(hip=[-.12, .58, .06], tor=[.45, .60, 0], pel=[.30, .40, 0])),
   f30(2.85, CENTRO), f30(3.3, DESTRA, dict(hip=[.04, .53, .08])), f30(3.65, DESTRA, dict(hip=[.12, .52, .08])), f30(4.0, DESTRA, dict(hip=[-.04, .64, .05], aR=[.60, .205, .24])), f30(4.5, CENTRO), f30(5.0, SINISTRA, dict(hip=[-.12, .57, .05], tor=[.45, .60, 0])), f30(5.5, SINISTRA),
   f30(6.15, BASSO), f30(6.8, ALTO), f30(7.4, BASSO), f30(8.0, ALTO), f30(8.5, BASSO), f30(9.1, SPACCATA), f30(9.5, SPACCATA, dict(hip=[0, .45, .10])), f30(9.9, SPACCATA, dict(hip=[0, .41, .10], head=[.10, -.30])), f30(10.3, SPACCATA, dict(hip=[0, .44, .10]))]),
}
if __name__ == '__main__':
    root = sys.argv[1]; out = {}
    for k, m in {**M, **Z, **G}.items():
        fps, base = m.get('fps', 60), m['base']; keys = world(m['keys'], base)
        c, miss = build(keys, goalie=k in G, base=base, loop=m.get('loop'), close=m.get('close', .4), src=fps)
        c.update(name=m['name'], src=m.get('src', GA), v=m.get('v', 0), rate=1, sfps=fps)
        if 'turn' in m: c['turn'] = m['turn']
        c.pop('blade', 0)
        if k in G: c['goalie'] = 1; c.pop('x', 0)
        out[k] = c; print(k, c['n'], round((c['n']-1)/c['fps'], 2), 's', miss)
    f = os.path.join(root, 'src/game/MatchMovesData.js')
    open(f, 'w', encoding='utf-8', newline='\n').write('// Generato da tools/generate_match_moves.py: arbitri, esultanze e pattinata dai video. Non modificare a mano.\nwindow.HIL_MATCH_MOVES=' + json.dumps(out, separators=(',', ':'), ensure_ascii=False) + ';\n'); print(os.path.getsize(f)//1024, 'KB')
