"""Il marcatore sotto i tifosi, da videos/on goal crowd player interactions.mp4, e gli arbitri prima della partita, da videos/referee pre match.mp4 e videos/referee line up.mp4,
e la stretta di mano fra le squadre, da videos/line up handshake.mp4 -> src/game/FanMovesData.js
(nel gioco: src/game/FanMeet.js, che mette in scena anche il bimbo e chi lo accompagna).

Stesso metodo di tools/generate_contact_moves.py: pose chiave lette sui fotogrammi (30 al secondo), il resto con la cinematica inversa.
Uso (dalla cartella del progetto):  python tools/generate_fan_moves.py .
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from generate_video_moves import build
from generate_contact_moves import world, C
from generate_play_moves import REF

SRC = 'on goal crowd player interactions.mp4'
B = dict(C, stick='R', g=.12, toe=[0, .3, -1], hip=[0, .81, 0], fL=[.18, 0, 0], fR=[-.18, 0, 0], aL=[-.17, 0, .02], aR=[.17, 0, .03], HR=[.32, -.46, -.12], dir=[.34, -.88, -.32], eL=[-.8, -.7, .2])
# i saluti fra le squadre: (secondi rispetto a quando i due sono affiancati, posa). Tutti cominciano e finiscono come 'stretta', quindi si alternano
HAND = dict(C, stick='L', g=.14, toe=[0, .3, -1], hip=[0, .82, 0], pel=[0, .04, 0], tor=[-.10, .10, 0], aL=[-.13, 0, .03], aR=[.13, 0, -.03], HL=[-.27, -.44, -.20], dir=[-.10, -.76, -.64], eL=[-.8, -.5, .4], eR=[.8, -.7, .2], head=[-.18, .06])
def shake(name, via, *mid):
    ends = dict(WR=[.36, 1.08, -.34], tor=[-.10, .10, 0], head=[-.18, .06], hip=[0, .82, 0])
    return dict(name=name, src='line up handshake.mp4', v=.58, via=via, base=HAND, keys=[[via+30*t, o] for t, o in [(-.7, ends), *mid, (.52, ends), (.6, ends)]])
M = {
 # di fronte al vetro, il bimbo un po' a sinistra: allunga il pugno, due tocchi, poi un cenno
 'pugno': dict(name='Battipugno col bimbo', base=B, keys=[
   [1008, dict(tor=[-.28, .10, 0], HL=[-.30, -.46, -.12], head=[-.1, .05])], [1030, dict(tor=[-.05, .13, 0], head=[.25, .08])], [1048, dict(tor=[.02, .16, 0], HL=[-.28, -.40, -.20], head=[.40, .12])],
   [1062, dict(tor=[-.05, .20, -.03], WL=[-.36, 1.14, -.40], hip=[-.02, .80, 0])], [1071, dict(tor=[-.14, .24, -.05], WL=[-.40, 1.38, -.73], hip=[-.03, .80, -.02], head=[.50, .12])], [1077, dict(WL=[-.39, 1.34, -.54])], [1083, dict(WL=[-.40, 1.38, -.73])],
   [1096, dict(head=[.50, .15])], [1108, dict(tor=[0, .18, 0], WL=[-.36, 1.16, -.40], hip=[0, .81, 0])], [1122, dict(HL=[-.28, -.42, -.18], tor=[.02, .14, 0], head=[.42, .22])], [1132, dict(head=[.42, .02])], [1142, dict(head=[.40, .18])], [1156, dict(head=[.35, .06])]]),
 # di fianco al vetro (a sinistra): si china verso il bimbo e gli parla, il guanto accompagna le parole
 'chiacchiera': dict(name='Si china e gli parla', base=dict(B, g=.22, HR=[.28, -.44, -.22], dir=[.22, -.90, -.36]), keys=[
   [192, dict(tor=[.10, .22, -.04], HL=[-.24, -.40, -.26], head=[.35, .10])], [214, dict(tor=[.24, .44, -.14], hip=[-.03, .79, 0], aR=[.20, 0, .10], head=[.55, .10])], [232, dict(HL=[-.16, -.16, -.40])], [244, dict(HL=[-.26, -.08, -.42], tor=[.26, .40, -.12])],
   [256, dict(HL=[-.16, -.18, -.40], head=[.58, .22])], [268, dict(HL=[-.27, -.09, -.42], tor=[.24, .46, -.15], head=[.55, .06])], [282, dict(HL=[-.22, -.26, -.34])], [296, dict(tor=[.20, .34, -.10], HL=[-.24, -.36, -.26], head=[.60, -.06], hip=[-.02, .80, 0])],
   [310, dict(head=[.60, .10], tor=[.24, .42, -.13])], [324, dict(head=[.55, -.02], tor=[.20, .32, -.08])], [336, dict(tor=[.16, .28, -.06])]]),
 # di spalle al vetro: sbircia dietro, fa finta di niente, bussa col guanto e si volta ridendo
 'scherza': dict(name='Fa finta di niente e bussa', base=dict(B, eL=[-.9, -.3, -.3]), keys=[
   [3705, dict(tor=[0, .14, 0], HL=[-.30, -.44, -.16], head=[0, .02])], [3726, dict(tor=[.45, .10, 0], head=[.85, .05])], [3744, dict(tor=[.48, .10, 0], head=[.90, .12])], [3760, dict(tor=[.02, .10, 0], head=[-.10, -.08])], [3780, dict(tor=[-.06, .08, .02], head=[-.25, -.18])],
   [3794, dict(tor=[.20, .08, 0], WL=[-.58, 1.20, .12], head=[-.15, -.08])], [3802, dict(tor=[.42, .06, 0], WL=[-.56, 1.36, .36], head=[-.10, 0])], [3807, dict(WL=[-.58, 1.34, .22])], [3812, dict(WL=[-.56, 1.36, .36])], [3817, dict(WL=[-.58, 1.34, .22])], [3822, dict(WL=[-.56, 1.36, .36], head=[.20, .05])],
   [3836, dict(tor=[.52, .08, 0], WL=[-.56, 1.24, .20], head=[.90, .12])], [3850, dict(tor=[.50, .16, .03], HL=[-.32, -.40, -.16], head=[.90, .20])], [3862, dict(tor=[.46, .06, 0], head=[.90, .02])], [3874, dict(tor=[.44, .12, 0], head=[.85, .14])]]),
 # alza la stecca, la fa passare sopra il vetro e la lascia andare, poi applaude chi l'ha presa
 'stecca': dict(name='Regala la stecca', via=6390, base=dict(B, g=.40, toe=[-1, .2, -.2], eR=[.7, -.6, .3]), keys=[
   [6312, dict(tor=[.05, .16, 0], HL=[-.28, -.44, -.18], HR=[.30, -.36, -.24], dir=[.55, -.30, -.78], head=[.20, .05])], [6330, dict(HR=[.26, -.12, -.36], dir=[.45, .62, -.64], tor=[.05, .10, 0], head=[.15, -.05])],
   [6348, dict(HR=[.24, .14, -.34], dir=[.16, .96, -.22], tor=[0, .04, 0], head=[.10, -.15])], [6366, dict(HR=[.24, .30, -.26], dir=[.10, .98, -.10], hip=[0, .79, 0])], [6378, dict(HR=[.24, .24, -.24], hip=[0, .75, 0], tor=[.02, .10, 0])],
   [6390, dict(HR=[.20, .52, -.30], dir=[.04, .98, -.20], hip=[0, .845, -.02], tor=[-.08, -.04, 0], head=[.10, -.30])], [6402, dict(HR=[.24, .42, -.36], head=[.25, -.10])], [6418, dict(HR=[.24, .0, -.38], HL=[-.24, -.06, -.36], hip=[0, .81, 0], tor=[0, .08, 0], head=[.30, .05])],
   [6426, dict(HR=[.09, -.10, -.40], HL=[-.07, -.10, -.40])], [6432, dict(HR=[.22, -.08, -.38], HL=[-.20, -.08, -.38])], [6438, dict(HR=[.09, -.10, -.40], HL=[-.07, -.10, -.40])], [6444, dict(HR=[.22, -.08, -.38], HL=[-.20, -.08, -.38])], [6450, dict(HR=[.09, -.10, -.40], HL=[-.07, -.10, -.40])],
   [6456, dict(HR=[.22, -.08, -.38], HL=[-.20, -.08, -.38])], [6462, dict(HR=[.09, -.10, -.40], HL=[-.07, -.10, -.40])], [6474, dict(HR=[.26, -.26, -.30], HL=[-.24, -.26, -.30])]]),
 # l'arbitro alla balaustra: il bimbo dietro il vetro si è addormentato, lui chiede piano agli spalti
 'arbitro': dict(name='Il piccolo tifoso si è addormentato', src='referee pre match.mp4', base=dict(REF, hip=[.03, .82, 0], aL=[-.20, 0, .03], aR=[.16, 0, 0], HL=[-.28, -.47, -.12], eL=[-.8, -.2, .5], eR=[.7, -.6, .4]), keys=[
   [262, dict(WR=[.60, 1.21, 0], tor=[0, .06, .05], head=[.25, 0])], [280, dict(head=[.10, .02])], [296, dict(tor=[-.22, .08, .06], head=[-.75, .14])], [318, dict(tor=[-.28, .09, .06], head=[-.85, .18])], [330, dict(tor=[-.12, .07, .04], head=[-.25, .06], WR=[.60, 1.21, 0])],
   [338, dict(tor=[0, .05, .02], HR=[.32, -.26, -.34], HL=[-.30, -.36, -.28], head=[.20, 0])], [346, dict(HR=[.16, -.12, -.44], HL=[-.14, -.14, -.42], tor=[-.05, .05, 0])], [354, dict(HR=[.14, .04, -.42], HL=[-.10, .02, -.42], head=[.10, -.02])],
   [362, dict(HR=[.34, .24, -.34], HL=[-.22, .18, -.36], tor=[-.18, .03, 0])], [371, dict(HR=[.36, .25, -.32], HL=[-.24, .17, -.35], head=[-.35, -.04])], [382, dict(HR=[.28, .02, -.44], HL=[-.18, -.04, -.44], tor=[-.22, .06, 0], head=[-.50, 0])],
   [392, dict(HR=[.26, -.10, -.46], HL=[-.16, -.18, -.44])], [402, dict(HR=[.38, -.04, -.42], HL=[-.18, -.16, -.44], tor=[-.28, .08, .02])], [411, dict(HR=[.42, -.22, -.36], HL=[-.22, -.34, -.32], head=[-.65, .08])], [421, dict(WR=[.60, 1.21, 0], HL=[-.28, -.46, -.14], tor=[-.24, .08, .05], head=[-.80, .15])], [445, dict(head=[-.70, .12])]]),
 # il primo arbitro a centro pista: fischietto alla bocca, accende il microfono alla cintura e annuncia con la mano aperta
 'annuncio': dict(name='Accende il microfono e annuncia', src='referee line up.mp4', base=dict(REF, aL=[-.20, 0, 0], aR=[.20, 0, 0], tor=[0, .10, 0], HL=[-.08, -.47, -.25], HR=[.08, -.48, -.25], eL=[-1, -.4, .2], eR=[1, -.4, .2]), keys=[
   [1394, dict(head=[0, .38])], [1408, dict(HR=[.05, -.46, -.26])], [1414, dict(HR=[.12, -.34, -.30])], [1424, dict(HR=[.06, .08, -.23], head=[0, .24], eR=[.6, -1, .1])], [1434, dict(HR=[.08, .06, -.24])],
   [1444, dict(HR=[.07, -.49, -.25], HL=[-.07, -.49, -.25], head=[0, .26], eR=[1, -.4, .2])], [1456, dict(HR=[.13, -.50, -.23], HL=[-.05, -.42, -.27], head=[0, .12])], [1465, dict(tor=[0, .08, 0])],
   [1474, dict(HR=[.35, -.50, -.18], HL=[-.08, -.41, -.27], head=[.05, -.04], tor=[0, .04, 0])], [1484, dict(HR=[.31, -.55, -.20], head=[0, .06])], [1494, dict(HR=[.33, -.53, -.22], head=[-.04, .12], tor=[0, .08, 0])], [1504, dict(HR=[.34, -.55, -.18], HL=[-.10, -.39, -.27])],
   [1514, dict(HR=[.38, -.49, -.20], head=[.03, 0], tor=[.03, .05, 0])], [1524, dict(HR=[.36, -.53, -.18], HL=[-.08, -.41, -.27], head=[.06, .06])], [1534, dict(HR=[.38, -.49, -.22], head=[0, .02])], [1544, dict(HR=[.35, -.42, -.32], HL=[-.05, -.34, -.31], head=[-.03, .08], tor=[0, .08, 0])], [1556, dict(HR=[.36, -.46, -.28])]]),
 # le due file si sfilano accanto destra contro destra, stecca nella sinistra: la mano va avanti, stringe, lascia. Al fotogramma 'via' i due sono affiancati;
 # comincia e finisce nella stessa posa, così un incontro si attacca all'altro
 'stretta': dict(name='Stretta di mano fra le squadre', src='line up handshake.mp4', v=.58, via=17019, base=dict(C, stick='L', g=.14, toe=[0, .3, -1], hip=[0, .82, 0], pel=[0, .04, 0], tor=[-.10, .10, 0], aL=[-.13, 0, .03], aR=[.13, 0, -.03], HL=[-.27, -.44, -.20], dir=[-.10, -.76, -.64], eL=[-.8, -.5, .4], eR=[.8, -.7, .2], head=[-.18, .06]), keys=[
   [16998, dict(WR=[.36, 1.08, -.34])], [17001, dict(WR=[.39, 1.05, -.30], tor=[-.06, .13, .02])], [17006, dict(WR=[.39, 1.02, -.20], head=[-.30, .14], hip=[.015, .81, 0])], [17010, dict(WR=[.39, 1.07, -.124], head=[-.38, .08])],
   [17015, dict(WR=[.39, 1.02, -.03], tor=[-.14, .11, .02], head=[-.44, .14])], [17019, dict(WR=[.39, 1.04, .04], tor=[-.20, .10, 0], head=[-.40, .08], hip=[0, .82, 0])], [17022, dict(WR=[.38, 1.04, .07])],
   [17025, dict(WR=[.36, 1.0, 0], tor=[-.16, .10, 0], head=[-.28, .06])], [17029, dict(WR=[.36, 1.0, -.16], hip=[-.015, .81, 0], head=[-.20, .04])], [17034, dict(WR=[.36, 1.06, -.30], tor=[-.10, .10, 0], head=[-.18, .06])], [17037, dict(WR=[.36, 1.08, -.34], hip=[0, .82, 0])]]),
 # pugno contro pugno: carica, tocco secco, il braccio torna indietro col rimbalzo
 'pugno_mano': shake('Pugno contro pugno', 17258, (-.60, dict(WR=[.33, 1.14, -.12], eR=[.2, -.8, 1], tor=[-.04, .12, 0], head=[-.26, .08])), (-.49, dict(WR=[.40, 1.22, -.185], tor=[.06, .12, .02], head=[-.32, .04], hip=[.01, .815, 0])), (-.43, dict(WR=[.40, 1.22, -.15])),
   (-.28, dict(WR=[.35, 1.12, -.08], tor=[-.10, .10, 0], head=[-.40, -.04])), (-.05, dict(WR=[.32, 1.00, -.12], eR=[.6, -.8, .5], head=[-.42, .10])), (.15, dict(WR=[.31, .98, -.16], eR=[.8, -.7, .2], head=[-.30, .04], hip=[-.01, .82, 0])), (.36, dict(WR=[.33, 1.02, -.26], head=[-.20, .06]))),
 # stretta e pacca: lascia la mano e dà due colpi sulla spalla di chi passa. L'altro intanto fa 'cenno'
 'pacca': shake('Stretta e pacca sulla spalla', 13353, (-.6, dict(WR=[.39, 1.05, -.30], tor=[-.06, .13, .02])), (-.43, dict(WR=[.39, 1.02, -.20], head=[-.32, .10])), (-.30, dict(WR=[.39, 1.07, -.124], head=[-.40, .06])), (-.14, dict(WR=[.39, 1.03, -.03], tor=[-.16, .11, .02], head=[-.46, .08])),
   (-.02, dict(WR=[.42, 1.24, .00], tor=[-.28, .10, .02])), (.10, dict(WR=[.50, 1.41, .10], tor=[-.38, .10, .04], head=[-.55, .04])), (.17, dict(WR=[.46, 1.46, .13])), (.24, dict(WR=[.50, 1.40, .17], tor=[-.42, .10, .04])), (.34, dict(WR=[.46, 1.32, .06], tor=[-.34, .10, .03])), (.43, dict(WR=[.40, 1.19, -.14], tor=[-.20, .10, .01], head=[-.32, .05]))),
 # stretta con cenno: si china un po', due scosse decise e un cenno col capo
 'cenno': shake('Stretta con cenno del capo', 214, (-.6, dict(WR=[.39, 1.05, -.30], tor=[-.08, .16, .02])), (-.45, dict(WR=[.39, .99, -.21], tor=[-.10, .24, .03], head=[-.30, .22], hip=[.01, .80, 0])), (-.32, dict(WR=[.39, 1.09, -.135], head=[-.38, .30])), (-.18, dict(WR=[.39, 1.00, -.055], tor=[-.14, .26, .03], head=[-.44, .12])),
   (-.06, dict(WR=[.38, 1.04, .00], head=[-.46, .26])), (.10, dict(WR=[.34, 1.00, -.06], tor=[-.14, .20, .02], head=[-.36, .16])), (.30, dict(WR=[.33, 1.00, -.20], tor=[-.10, .13, 0], head=[-.24, .06], hip=[0, .82, 0]))),
 # in fila, lontano dal prossimo avversario: scivola con la destra lungo il fianco
 'fila': dict(name='In fila', src='line up handshake.mp4', v=.58, loop=16850, close=.5, base=dict(C, stick='L', g=.14, toe=[0, .3, -1], hip=[0, .82, 0], pel=[0, .04, 0], tor=[0, .10, 0], aL=[-.13, 0, .03], aR=[.13, 0, -.03], HL=[-.27, -.44, -.20], HR=[.29, -.46, -.14], dir=[-.10, -.76, -.64], eL=[-.8, -.5, .4], eR=[.8, -.4, .4], head=[-.12, .04]), keys=[
   [16850, dict()], [16875, dict(hip=[.015, .81, 0], head=[-.22, .08], HR=[.29, -.45, -.18])], [16900, dict(hip=[-.01, .82, 0], head=[-.05, .02], tor=[-.05, .11, 0])], [16925, dict(hip=[0, .815, 0], head=[-.16, .06], HR=[.29, -.46, -.14])]]),
}
# da che parte sta il gomito: con la mano sulla sua stessa linea il braccio girerebbe su sé stesso di un giro intero
GOMITI = dict(stecca=dict(eR=[.9, -.6, .2]), arbitro=dict(eL=[-.9, -1, .2], eR=[.4, .2, .2]), pacca=dict(eR=[.4, .2, 1.1]))
for k, e in GOMITI.items(): M[k]['base'] = dict(M[k]['base'], **e)
if __name__ == '__main__':
    root = sys.argv[1]; out = {}
    for k, m in M.items():
        c, miss = build(world(m['keys'], m['base']), base=m['base'], loop=m.get('loop'), close=m.get('close', .4), src=30); c.update(name=m['name'], src=m.get('src', SRC), v=m.get('v', 0), rate=1, sfps=30)
        if 'via' in m: c['via'] = round((m['via']-m['keys'][0][0])/30, 4)
        out[k] = c; print(k, round((c['n']-1)/c['fps'], 2), 's', miss)
    f = os.path.join(root, 'src/game/FanMovesData.js'); s = json.dumps(out, separators=(',', ':'), ensure_ascii=False)
    open(f, 'w', encoding='utf-8', newline='\n').write('// Generato da tools/generate_fan_moves.py: il marcatore sotto i tifosi, dal video. Non modificare a mano.\nwindow.HIL_FAN_MOVES=' + s + ';\n'); print(os.path.getsize(f)//1024, 'KB')
