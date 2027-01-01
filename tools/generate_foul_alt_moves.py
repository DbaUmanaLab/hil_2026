"""Falli in ogni direzione, dalla partita videos/game.mp4 (finale Asiago-Milano) -> src/game/FoulAltMovesData.js

Gesti di chi commette il fallo ('FA') e reazioni di chi lo subisce ('SUB') sono separati: il gioco (src/game/FoulAnimator.js) li combina
secondo il lato da cui arriva il colpo, cosi' chi subisce resta voltato com'e'. Riferimenti nel filmato: 74:57 spinto alle spalle, si tuffa in
avanti; 77:44 cade steso in avanti; 39:56 aggancio alla vita; 40:01 schiacciato da dietro contro la balaustra; 85:09 a terra lungo le tavole.
Stesso metodo di tools/generate_foul_moves.py: pose chiave (30 al secondo), il resto con la cinematica inversa. Davanti -Z, destra +X.
  via   istante del contatto        p   dove si trova l'altro al contatto [x, z], nel sistema di chi commette il fallo
  to    verso della spinta rispetto al corpo di chi la subisce: 0 in avanti, 1.57 verso la sua sinistra, 3.14 all'indietro
  slide metri percorsi dopo il colpo        kind   che cosa gli fa: urto, testa, gambe, tieni, aggancio, muro
Uso (dalla cartella del progetto):  python tools/generate_foul_alt_moves.py .
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from generate_video_moves import build
from generate_contact_moves import world, C
from generate_foul_moves import SU, SEDUTO, FINE

R = dict(C, stick='R', g=.12, toe=[0, .3, -1])
DUE = dict(C, stick='R', two=1, g=.06, g2=.52, toe=[0, .3, -1])
CORSA = dict(pel=[0, .2, 0], tor=[0, .42, 0], hip=[0, .76, 0], aL=[-.16, 0, .10], aR=[.17, 0, -.10], HL=[-.28, -.40, -.24], HR=[.28, -.42, -.24], dir=[.30, -.78, -.52])
ORA = dict(tor=[0, .40, 0], aL=[-.16, 0, -.06], aR=[.17, 0, .10], head=[0, .05])
GINOCCHIO = dict(hip=[.02, .47, .04], pel=[0, .25, 0], aL=[-.20, 0, -.34], fL=[.1, 0, 0], kL=[-.2, .5, -1], aR=[.18, 0, .32], fR=[-.1, -2.0, 0], kR=[.1, -1, -.25])
SCIVOLA = dict(pel=[0, 1.52, 0], tor=[0, 1.50, 0], hip=[0, .17, 0], aL=[-.19, .05, .62], fL=[.1, -1.8, 0], kL=[-.1, -1, -.1], aR=[.18, .12, .58], fR=[-.1, -2.0, 0], kR=[.1, -1, -.1])

FA = {
 # due mani sulla schiena: arriva in spinta, carica le braccia e le stende
 'spinta': dict(name='Spinta a due mani', kind='urto', via=14, p=[.02, -.74], v=.9, push=1, base=dict(R, eL=[-.9, -.4, .2], eR=[.9, -.4, .2]), keys=[
   [0, dict(pel=[.08, .40, 0], tor=[.15, .62, 0], hip=[0, .73, 0], aL=[-.16, 0, -.18], aR=[.28, .03, .36], fR=[-.6, -.5, 0], HL=[-.28, -.34, -.18], HR=[.28, -.34, -.24], dir=[.45, -.72, -.45], head=[0, -.20])],
   [8, dict(tor=[0, .40, 0], hip=[0, .72, .03], aL=[-.18, 0, .04], aR=[.18, 0, -.16], fR=[-.1, 0, 0], HL=[-.17, -.14, -.30], HR=[.19, -.18, -.30], dir=[.90, -.20, -.25], head=[0, -.10])],
   [14, dict(pel=[0, .25, 0], tor=[0, .36, 0], hip=[0, .79, -.08], aL=[-.18, 0, -.22], aR=[.22, 0, .36], fR=[-.4, -.5, 0], WL=[-.17, 1.24, -.60], WR=[.18, 1.20, -.60], dir=[.96, .02, -.20])],
   [19, dict(tor=[0, .46, 0], hip=[0, .79, -.12], WL=[-.19, 1.24, -.74], WR=[.19, 1.20, -.74], dir=[.96, .12, -.15], head=[0, -.15])],
   [29, dict(pel=[0, .25, 0], tor=[.05, .40, 0], hip=[0, .77, -.03], aL=[-.18, 0, .02], aR=[.20, 0, .12], fR=[-.2, 0, 0], HL=[-.28, -.22, -.36], HR=[.30, -.30, -.28], dir=[.80, -.45, -.30], head=[0, .10])],
   [44, dict(FINE, tor=[0, .36, 0], dir=[.42, -.76, -.48], HL=[-.27, -.40, -.26], HR=[.28, -.42, -.24], head=[0, .2])], [56, dict(FINE, dir=[.42, -.76, -.48], head=[.15, .05])]]),
 # stecca orizzontale stretta nei due pugni, distesa sulla schiena o sul fianco
 'traverso': dict(name='Carica con la stecca', kind='urto', via=14, p=[.02, -.72], v=.75, push=.9, base=dict(DUE, g=.12, g2=.58, eL=[-.9, -.5, .2], eR=[.9, -.5, .2], toe=[0, -1, -.2]), keys=[
   [0, dict(pel=[0, .30, 0], tor=[.05, .52, 0], hip=[0, .74, 0], aL=[-.16, 0, .14], aR=[.17, 0, -.14], HR=[.26, -.34, -.24], dir=[-.80, -.35, -.45], head=[0, -.12])],
   [8, dict(tor=[0, .32, 0], hip=[0, .73, .03], aL=[-.18, 0, -.10], aR=[.18, 0, .20], HR=[.29, -.16, -.24], dir=[-1, .02, -.06])],
   [14, dict(tor=[0, .36, 0], hip=[0, .79, -.07], aL=[-.18, 0, -.20], aR=[.22, 0, .36], fR=[-.4, -.4, 0], WR=[.30, 1.26, -.56], dir=[-1, .04, -.02], head=[0, -.05])],
   [18, dict(tor=[0, .44, 0], hip=[0, .79, -.11], WR=[.30, 1.25, -.68])], [27, dict(tor=[0, .32, 0], hip=[0, .77, -.02], aL=[-.18, 0, .04], aR=[.18, 0, .10], fR=[-.1, 0, 0], HR=[.30, -.22, -.26], head=[0, .12])],
   [40, dict(HR=[.26, -.34, -.24], dir=[-.80, -.40, -.45], g=.06, g2=.52, toe=[0, .3, -1], head=[.1, .1])], [54, dict(FINE, HR=[.24, -.38, -.24], dir=[-.35, -.7, -.62])]]),
 # aggancio: la stecca con una mano sola, la pala intorno alla vita; poi tira a se'
 'aggancia': dict(name='Aggancio', kind='aggancio', via=16, p=[-.10, -1.28], v=.75, push=.35, base=dict(R, g=.10, toe=[-1, .1, 0], eL=[-.9, -.3, .4], eR=[.8, -.5, .5]), keys=[
   [0, dict(pel=[0, .35, 0], tor=[0, .60, 0], hip=[0, .73, 0], aL=[-.16, 0, -.18], aR=[.26, 0, .32], fR=[-.5, -.4, 0], HL=[-.34, -.30, -.10], HR=[.28, -.34, -.28], dir=[.10, -.60, -.80], head=[0, -.15])],
   [9, dict(tor=[.30, .58, 0], aL=[-.18, 0, .16], aR=[.18, 0, -.16], fR=[-.1, 0, 0], HL=[-.44, -.16, -.06], WR=[.26, 1.06, -.56], dir=[.10, -.22, -.95])],
   [16, dict(tor=[.22, .56, 0], hip=[0, .74, -.03], WR=[.24, 1.00, -.46], dir=[-.10, -.14, -.97], head=[-.1, -.1])],
   [24, dict(pel=[-.1, .05, 0], tor=[-.30, .16, .05], hip=[0, .72, .08], aL=[-.20, 0, -.24], aR=[.22, 0, .10], HL=[-.46, -.10, -.14], WR=[.32, .98, -.14], dir=[-.20, -.06, -.97], head=[.20, 0])],
   [36, dict(tor=[-.38, .10, .07], hip=[0, .70, .10], WR=[.34, .96, -.10], aL=[-.20, 0, -.18])], [46, dict(tor=[-.20, .22, .03], hip=[0, .73, .05], aL=[-.18, 0, .10], aR=[.18, 0, -.08], WR=[.32, .98, -.20], dir=[-.05, -.25, -.95])],
   [56, dict(tor=[0, .34, 0], HL=[-.30, -.36, -.22], HR=[.30, -.36, -.22], dir=[.30, -.60, -.70], toe=[-.4, .3, -1], head=[0, .05])], [70, dict(FINE, toe=[0, .3, -1], dir=[.35, -.78, -.50])]]),
 # la pala fra i pattini di chi gli scappa davanti
 'falcia_dietro': dict(name='Sgambetto da dietro', kind='gambe', via=16, p=[-.14, -1.22], v=.8, push=.9, base=dict(DUE, floor=1, eL=[-.7, -.6, -.2], eR=[.7, -.5, .3]), keys=[
   [0, dict(pel=[0, .35, 0], tor=[.05, .60, 0], hip=[0, .73, 0], aL=[-.16, 0, -.16], aR=[.26, 0, .30], fR=[-.5, -.4, 0], WR=[.20, .90, -.30], dir=[-.25, -.7, -.8], head=[0, -.05])],
   [10, dict(tor=[.15, .80, 0], hip=[0, .67, 0], aL=[-.20, 0, -.26], aR=[.24, 0, .38], WR=[.16, .74, -.48], dir=[.05, -.5, -.95], head=[0, .1])],
   [16, dict(tor=[.22, .86, -.04], hip=[0, .64, -.02], WR=[.10, .70, -.50], dir=[-.22, -.45, -.95], head=[0, .15])],
   [22, dict(tor=[.35, .78, -.04], hip=[0, .65, .02], WR=[.06, .74, -.38], dir=[-.55, -.45, -.80], fl=.7)], [34, dict(tor=[.15, .48, 0], hip=[0, .74, 0], aL=[-.18, 0, .04], aR=[.18, 0, .06], fR=[-.1, 0, 0], WR=[.22, .94, -.20], dir=[-.55, -.55, -.65], fl=.8)],
   [50, dict(FINE, WR=[.25, .95, -.22], dir=[-.45, -.6, -.75], fl=1, head=[0, .1])], [62, dict(FINE, WR=[.24, .92, -.24], dir=[-.35, -.7, -.8])]]),
 # di fronte: si abbassa e spazza con la stecca davanti ai pattini di chi gli viene incontro
 'falcia_fronte': dict(name='Sgambetto di fronte', kind='gambe', via=16, p=[-.86, -.92], v=.25, push=1, base=dict(DUE, floor=1, eL=[-.7, -.6, -.2], eR=[.7, -.5, .3]), keys=[
   [0, dict(pel=[0, .2, 0], tor=[-.1, .46, 0], hip=[0, .75, 0], WR=[.24, .92, -.24], dir=[.25, -.7, -.8], head=[.1, 0])],
   [9, dict(tor=[-.25, .74, .04], hip=[.03, .66, 0], aL=[-.24, 0, -.10], aR=[.24, 0, .14], WR=[.22, .76, -.34], dir=[.45, -.5, -.85], head=[.2, .2])],
   [16, dict(tor=[.30, .80, -.06], hip=[-.02, .62, 0], WR=[.06, .72, -.36], dir=[-.84, -.45, -.58], head=[.5, .2])], [22, dict(tor=[.52, .72, -.08], WR=[-.02, .76, -.24], dir=[-.90, -.4, -.35], head=[.7, .2])],
   [34, dict(tor=[.25, .42, 0], hip=[0, .74, 0], aL=[-.18, 0, 0], aR=[.18, 0, .08], WR=[.20, .94, -.16], dir=[-.80, -.5, -.50], fl=.8, head=[.9, .2])], [50, dict(FINE, WR=[.25, .95, -.22], dir=[-.50, -.6, -.72], fl=1, head=[.9, .2])], [62, dict(FINE, WR=[.24, .92, -.24], dir=[-.35, -.7, -.8], head=[.4, .1])]]),
 # avambraccio alzato alla nuca, arrivando da dietro
 'gomito_nuca': dict(name='Gomito alla testa', kind='testa', via=14, p=[.02, -.66], v=.8, push=.7, base=dict(R, eL=[-1, .4, .2], eR=[.8, -.3, .4]), keys=[
   [0, dict(pel=[0, .30, 0], tor=[-.10, .52, 0], hip=[0, .74, 0], aL=[-.16, 0, .12], aR=[.18, 0, -.12], HL=[-.26, -.36, -.26], HR=[.28, -.40, -.20], dir=[.42, -.76, -.48], head=[0, -.10])],
   [8, dict(tor=[-.45, .26, .04], hip=[0, .75, .03], aL=[-.18, 0, -.12], aR=[.20, 0, .18], HL=[-.06, .00, -.34], HR=[.34, -.36, -.04], dir=[.62, -.70, -.15])],
   [14, dict(tor=[.30, .20, -.04], hip=[-.02, .81, -.08], aR=[.22, 0, .36], fR=[-.4, -.5, 0], WL=[.10, 1.52, -.50], HR=[.34, -.32, -.06])], [19, dict(tor=[.60, .26, -.06], hip=[-.03, .80, -.10], WL=[.22, 1.48, -.52], head=[-.1, .05])],
   [30, dict(tor=[.20, .28, 0], hip=[0, .78, -.02], aL=[-.18, 0, .04], aR=[.18, 0, .08], fR=[-.1, 0, 0], HL=[-.22, -.20, -.34], eL=[-.9, -.3, .2], head=[0, .15])], [46, dict(FINE, HL=[-.27, -.42, -.24], HR=[.28, -.42, -.24], dir=[.42, -.76, -.48], head=[.1, .1])], [56, dict(head=[0, .05])]]),
 # stecca alzata: cala fra collo e spalle
 'bastone_spalle': dict(name='Bastone alto da dietro', kind='testa', via=15, p=[-.10, -1.10], v=.6, push=.5, base=dict(DUE, eL=[-.9, -.3, .1], eR=[.9, -.3, .2], toe=[0, -1, -.3]), keys=[
   [0, dict(pel=[0, .2, 0], tor=[0, .42, 0], hip=[0, .76, 0], HR=[.24, -.36, -.26], dir=[-.45, -.60, -.60], head=[0, -.05])],
   [8, dict(tor=[-.25, .06, .03], hip=[0, .80, .03], aL=[-.18, 0, -.16], aR=[.20, 0, .16], WR=[.26, 1.46, -.12], dir=[-.20, .88, -.25])],
   [15, dict(tor=[.12, .30, 0], hip=[0, .79, -.05], aR=[.20, 0, .30], fR=[-.3, -.3, 0], WR=[.12, 1.34, -.46], dir=[-.14, .16, -.96])], [20, dict(tor=[.20, .44, 0], WR=[.10, 1.12, -.46], dir=[-.30, -.22, -.92], head=[0, .05])],
   [32, dict(tor=[.05, .30, 0], hip=[0, .78, 0], aL=[-.17, 0, .04], aR=[.18, 0, .08], fR=[-.1, 0, 0], WR=[.24, 1.00, -.24], dir=[-.55, -.50, -.60], toe=[0, .3, -1])], [48, dict(FINE, HR=[.24, -.38, -.24], dir=[-.35, -.7, -.62], head=[0, .15])], [58, dict(head=[0, .05])]]),
 # una mano alla maglia di chi gli sta a sinistra: lo tira indietro e non molla
 'tira_maglia': dict(name='Trattenuta per la maglia', kind='tieni', via=14, p=[-.72, -.34], v=.6, push=.3, base=dict(R, eL=[-.9, -.5, .3], eR=[.8, -.4, .4]), keys=[
   [0, dict(pel=[0, .25, 0], tor=[0, .46, 0], hip=[0, .75, 0], aL=[-.16, 0, .12], aR=[.18, 0, -.12], HL=[-.28, -.36, -.26], HR=[.28, -.40, -.22], dir=[.40, -.76, -.50], head=[.3, 0])],
   [8, dict(tor=[.20, .40, 0], WL=[-.42, 1.16, -.34], head=[.6, .05])], [14, dict(tor=[.35, .34, -.05], hip=[0, .75, 0], aL=[-.18, 0, -.18], aR=[.24, 0, .20], fR=[-.4, 0, 0], WL=[-.50, 1.16, -.36], HR=[.36, -.34, -.08], dir=[.60, -.72, -.10])],
   [24, dict(tor=[.60, .10, .06], hip=[.02, .72, .06], WL=[-.50, 1.14, -.20], head=[.7, .05])], [34, dict(tor=[.45, .22, 0], hip=[0, .74, .02], WL=[-.52, 1.16, -.28])], [44, dict(tor=[.62, .08, .07], hip=[.03, .71, .08], WL=[-.48, 1.13, -.16])],
   [54, dict(tor=[.30, .22, 0], hip=[0, .76, 0], aL=[-.18, 0, .04], aR=[.18, 0, .06], fR=[-.1, 0, 0], HL=[-.40, -.14, -.28], head=[.5, 0])], [68, dict(FINE, HL=[-.27, -.42, -.24], HR=[.28, -.42, -.24], dir=[.42, -.76, -.48], head=[.2, .05])]]),
 # lo schiaccia contro la balaustra con petto e avambracci, spingendo con le gambe
 'placca': dict(name='Lo schiaccia alla balaustra', kind='muro', via=14, p=[.04, -.62], v=.85, push=.2, base=dict(R, eL=[-1, -.3, .1], eR=[1, -.3, .1]), keys=[
   [0, dict(pel=[.05, .38, 0], tor=[.10, .62, 0], hip=[0, .73, 0], aL=[-.16, 0, -.16], aR=[.28, 0, .34], fR=[-.5, -.4, 0], HL=[-.28, -.32, -.20], HR=[.28, -.34, -.24], dir=[.50, -.70, -.45], head=[0, -.15])],
   [8, dict(tor=[0, .36, 0], HL=[-.24, -.10, -.28], HR=[.26, -.14, -.28], dir=[.92, -.10, -.25])], [14, dict(pel=[0, .22, 0], tor=[.05, .30, 0], hip=[0, .79, -.10], aL=[-.20, 0, .06], aR=[.24, 0, .34], fR=[-.4, -.4, 0], WL=[-.25, 1.26, -.46], WR=[.27, 1.14, -.46], dir=[.94, .10, -.15], head=[.35, .05])],
   [26, dict(tor=[.10, .40, .04], hip=[.02, .74, -.14], aL=[-.22, 0, .30], fL=[.4, -.4, 0], aR=[.24, 0, .12], fR=[-.2, 0, 0], WL=[-.24, 1.18, -.48], WR=[.28, 1.06, -.48])], [38, dict(tor=[0, .34, -.04], hip=[-.02, .77, -.12], aL=[-.20, 0, .10], fL=[.2, 0, 0], aR=[.24, 0, .34], fR=[-.4, -.4, 0], WL=[-.25, 1.22, -.48], WR=[.27, 1.10, -.48], head=[-.25, .1])],
   [48, dict(tor=[0, .24, 0], hip=[0, .77, .04], aL=[-.18, 0, -.06], aR=[.18, 0, .12], fR=[-.1, 0, 0], HL=[-.36, -.14, -.24], HR=[.38, -.18, -.22], dir=[.86, -.40, -.10], head=[0, .10])],
   [58, dict(tor=[0, .08, 0], hip=[0, .80, .05], HL=[-.46, .00, -.20], HR=[.48, -.06, -.18], dir=[.60, -.78, .05], head=[.3, 0])], [72, dict(tor=[.05, .10, 0], HL=[-.44, -.06, -.20], head=[-.3, 0])], [88, dict(FINE, HL=[-.27, -.42, -.24], HR=[.28, -.42, -.24], dir=[.42, -.76, -.48], head=[0, .2])]]),
}
SUB = {
 # spinto alle spalle: il petto scappa in avanti, si tuffa sull'avambraccio sinistro con la stecca in aria e scivola (74:57)
 'tuffo': dict(name='Spinto da dietro, si tuffa', kind='urto gambe', to=0, slide=1.7, down=.62, base=dict(R, eL=[-.9, -.8, .6], eR=[.9, -.2, .7]), keys=[
   [0, CORSA], [12, ORA],
   [15, dict(pel=[0, .05, .03], tor=[0, .14, .04], hip=[0, .78, -.10], HL=[-.40, -.14, -.26], HR=[.44, -.10, -.18], dir=[.70, -.50, -.10], aR=[.16, .03, .32], fR=[-.1, -.5, 0], head=[0, -.50])],
   [20, dict(pel=[-.05, .60, .06], tor=[-.05, .72, .08], hip=[0, .72, -.06], aL=[-.18, .05, .34], fL=[.1, -.7, 0], aR=[.14, .22, .50], fR=[-.1, -1.2, 0], WL=[-.40, .98, -.78], WR=[.52, 1.20, -.50], dir=[.60, .55, -.25], head=[0, -.30])],
   [25, dict(pel=[0, 1.08, .05], tor=[0, 1.20, .06], hip=[0, .48, 0], aL=[-.18, .10, .54], fL=[.1, -1.3, 0], kL=[-.1, -.7, -.5], aR=[.16, .32, .58], fR=[-.1, -1.7, 0], kR=[.1, -.8, -.4], WL=[-.34, .22, -.92], WR=[.52, .78, -.66], dir=[.45, .85, -.15], head=[0, .30])],
   [30, dict(SCIVOLA, WL=[-.30, .07, -.94], WR=[.56, .34, -.78], dir=[.75, .55, -.20], tor=[.06, 1.42, -.06], head=[.1, .80])], [37, dict(aL=[-.20, .18, .58], aR=[.19, .05, .62], WR=[.56, .08, -.78], dir=[.92, -.05, -.38], head=[.15, 1.05])],
   [58, dict(tor=[0, 1.46, 0], aL=[-.20, .04, .61], aR=[.19, .03, .61], head=[-.10, .95])],
   [68, dict(pel=[.05, 1.20, .05], hip=[0, .30, .06], tor=[.05, 1.38, 0], aL=[-.18, 0, .52], fL=[.1, -2.1, 0], aR=[.20, 0, .46], fR=[-.2, -2.0, 0], WL=[-.36, .07, -.70], WR=[.34, .08, -.64], dir=[.90, -.06, -.42], head=[.1, .85])]]+SU(332, 78)),
 # spinto alle spalle, piu' piano: giu' su ginocchia e mani, e subito in piedi
 'ginocchia': dict(name='Spinto da dietro, in ginocchio', kind='urto testa gambe', to=0, slide=1.1, down=.45, base=dict(R, g=.10), keys=[
   [0, CORSA], [12, ORA],
   [15, dict(pel=[0, .10, 0], tor=[.04, .18, -.03], hip=[0, .77, -.08], HL=[-.36, -.22, -.28], HR=[.38, -.24, -.22], dir=[.60, -.64, -.25], head=[0, -.45])],
   [20, dict(pel=[0, .60, 0], tor=[.05, .90, 0], hip=[0, .62, -.04], aL=[-.18, .03, .28], fL=[.1, -.9, 0], kL=[-.1, -.4, -.7], aR=[.18, .05, .40], fR=[-.2, -1.2, 0], kR=[.1, -.5, -.6], WL=[-.32, .58, -.72], WR=[.32, .56, -.66], dir=[.80, -.30, -.50], head=[0, .2])],
   [26, dict(pel=[.05, .80, .05], tor=[.08, 1.18, -.05], hip=[0, .43, .04], aL=[-.18, 0, .46], fL=[.1, -2.1, 0], kL=[-.1, -1, -.3], aR=[.22, 0, .42], fR=[-.2, -2.0, 0], kR=[.15, -1, -.3], WL=[-.30, .07, -.58], WR=[.28, .09, -.50], dir=[.88, -.10, -.42], head=[.1, .75])],
   [40, dict(tor=[.02, 1.12, .03], head=[-.15, .55])]]+SU(341, 48)),
 # colpito dal suo fianco sinistro: perde i pattini e cade sul fianco destro
 'cade_lato': dict(name='Colpito di fianco, cade di lato', kind='urto testa gambe', to=-1.57, slide=1.35, down=.6, base=dict(R, eL=[-.9, -.2, .5], eR=[.9, -.5, .5]), keys=[
   [0, CORSA], [12, ORA],
   [15, dict(pel=[0, .15, .12], tor=[-.10, .30, .34], hip=[.07, .77, 0], HL=[-.44, -.12, -.20], HR=[.42, -.34, -.12], dir=[.72, -.64, -.10], aL=[-.12, .06, .02], head=[.15, .05])],
   [20, dict(pel=[0, .20, .50], tor=[-.15, .34, .80], hip=[.16, .60, 0], aL=[-.20, .20, -.05], fL=[.2, .2, .5], aR=[.02, .02, .05], fR=[-.1, 0, .6], HL=[-.50, .06, -.16], WR=[.66, .62, -.20], dir=[.86, .15, -.30], head=[.20, .10])],
   [25, dict(pel=[0, .25, 1.05], tor=[-.10, .35, 1.20], hip=[.24, .32, 0], aL=[-.36, .32, -.10], fL=[.2, .2, 1], kL=[.1, .3, -1], aR=[-.26, .06, .02], fR=[0, 0, 1], kR=[.1, .1, -1], HL=[-.46, .02, -.24], WR=[.84, .09, -.26], dir=[.90, .20, -.25], head=[.15, .15])],
   [30, dict(pel=[0, .25, 1.36], tor=[-.05, .38, 1.34], hip=[.26, .175, 0], aL=[-.42, .26, -.18], aR=[-.40, .05, .05], WR=[.92, .07, -.34], dir=[.92, -.03, -.30], HL=[-.30, -.10, -.38], head=[.05, .15])],
   [44, dict(pel=[.10, .10, 1.10], tor=[.10, .20, .95], hip=[.20, .17, .06], aL=[-.34, .10, -.28], aR=[-.22, .05, -.22], WR=[.74, .07, -.10], HL=[-.24, -.16, -.34], head=[.2, .2])],
   [56, dict(pel=[.10, -.40, .40], tor=[.15, -.15, .35], hip=[.08, .15, .10], aL=[-.24, 0, -.46], fL=[.2, .3, 0], kL=[-.35, 1, -.3], aR=[.10, 0, -.42], fR=[-.1, .2, 0], kR=[.3, 1, -.3], WL=[-.34, .30, -.10], WR=[.46, .08, .10], dir=[.85, -.10, -.35], head=[0, .2])]]+SEDUTO(66)),
 # resta in piedi: due passi lunghi in avanti con le braccia che cercano l'equilibrio
 'barcolla_avanti': dict(name='Spinto da dietro, barcolla', kind='lieve testa', to=0, slide=1.3, base=dict(R, g=.14), keys=[
   [0, CORSA], [12, ORA], [15, dict(pel=[0, .08, 0], tor=[.05, .16, .04], hip=[0, .78, -.07], HL=[-.42, -.14, -.22], HR=[.44, -.18, -.14], dir=[.70, -.60, -.10], head=[0, -.40])],
   [21, dict(pel=[.10, .45, 0], tor=[.20, .82, -.05], hip=[0, .70, 0], aL=[-.18, 0, -.40], fL=[.1, .2, 0], aR=[.18, .05, .40], fR=[-.2, -.7, 0], HL=[-.46, -.06, -.34], HR=[.42, -.16, -.02], dir=[.72, -.55, .10], head=[0, .05])],
   [28, dict(pel=[-.10, .45, 0], tor=[-.18, .88, .06], hip=[0, .69, 0], aL=[-.18, .03, .34], fL=[.1, -.6, 0], aR=[.19, 0, -.38], fR=[-.1, .1, 0], HL=[-.40, -.20, -.10], HR=[.44, -.14, -.34], head=[0, .2])],
   [37, dict(pel=[0, .30, 0], tor=[.05, .62, 0], hip=[0, .74, 0], aL=[-.18, 0, -.06], fL=[.1, 0, 0], aR=[.18, 0, .12], HL=[-.30, -.34, -.26], HR=[.32, -.36, -.20], dir=[.45, -.74, -.45], head=[.35, .1])], [50, dict(FINE, dir=[.35, -.78, -.50], HL=[-.27, -.42, -.24], HR=[.28, -.42, -.24], head=[.5, .05])], [60, dict(head=[.1, .05])]]),
 # colpito dal fianco sinistro, in piedi: incrocia il passo verso destra
 'barcolla_lato': dict(name='Colpito di fianco, barcolla', kind='lieve testa', to=-1.57, slide=1.05, base=dict(R, g=.14), keys=[
   [0, CORSA], [12, ORA], [15, dict(pel=[0, .15, .10], tor=[-.10, .30, .32], hip=[.06, .77, 0], HL=[-.46, -.10, -.16], HR=[.42, -.28, -.16], dir=[.74, -.62, -.10], head=[.15, .05])],
   [21, dict(pel=[-.15, .25, .14], tor=[-.25, .48, .36], hip=[.08, .72, 0], aL=[.10, 0, -.16], fL=[-.2, 0, 0], kL=[.1, .3, -1], aR=[.16, 0, .10], HL=[-.50, .00, -.20], HR=[.46, -.20, -.14], dir=[.80, -.50, .05], head=[.25, .1])],
   [28, dict(pel=[-.05, .25, .02], tor=[-.10, .52, .05], hip=[.02, .71, 0], aL=[-.10, 0, .04], fL=[.1, 0, 0], kL=[-.15, .3, -1], aR=[.44, 0, .02], fR=[-.3, 0, 0], HL=[-.42, -.16, -.22], HR=[.42, -.26, -.20], dir=[.66, -.66, -.25], head=[.3, .1])],
   [38, dict(tor=[0, .42, 0], hip=[0, .75, 0], aL=[-.18, 0, .04], aR=[.22, 0, .02], HL=[-.28, -.36, -.26], HR=[.30, -.40, -.22], dir=[.40, -.76, -.48], head=[.6, .05])], [50, dict(FINE, dir=[.35, -.78, -.50], HL=[-.27, -.42, -.24], HR=[.28, -.42, -.24], head=[.5, .05])], [60, dict(head=[.1, .05])]]),
 # la pala lo prende alla vita: le gambe vanno, il busto resta; allarga il braccio verso l'arbitro
 'agganciato': dict(name='Agganciato alla vita', kind='aggancio', to=3.14, slide=.9, base=dict(R, g=.14), keys=[
   [0, CORSA], [12, ORA], [18, dict(pel=[0, .05, 0], tor=[-.12, .60, .05], hip=[0, .75, .07], aL=[-.18, 0, -.24], aR=[.20, 0, -.06], HL=[-.36, -.24, -.30], HR=[.34, -.34, -.22], dir=[.45, -.74, -.40], head=[0, .05])],
   [26, dict(pel=[0, -.05, 0], tor=[-.30, .02, .10], hip=[0, .74, .10], aL=[-.20, 0, -.34], fL=[.1, .2, 0], aR=[.20, 0, -.14], HL=[-.46, -.02, -.22], HR=[.42, -.26, -.14], dir=[.66, -.70, -.15], head=[-.1, -.20])],
   [36, dict(pel=[.05, .30, 0], tor=[.15, .64, -.05], hip=[0, .71, .04], aL=[-.18, 0, .10], fL=[.1, 0, 0], aR=[.20, 0, -.30], HL=[-.40, -.20, -.30], HR=[.36, -.34, -.18], head=[0, 0])],
   [46, dict(pel=[0, .05, 0], tor=[-.25, .00, .08], hip=[0, .74, .09], aL=[-.20, 0, -.28], aR=[.20, 0, -.04], HL=[-.50, .06, -.16], head=[-.35, -.15])],
   [58, dict(pel=[0, .10, 0], tor=[.10, .10, 0], hip=[0, .79, 0], aL=[-.17, 0, .02], aR=[.18, 0, .06], HL=[-.58, .04, -.14], HR=[.32, -.40, -.14], dir=[.35, -.85, -.25], head=[.5, -.05])], [72, dict(tor=[.15, .08, 0], HL=[-.56, -.06, -.16], head=[.6, 0])], [86, dict(FINE, HL=[-.27, -.42, -.24], HR=[.28, -.42, -.24], dir=[.35, -.78, -.50], head=[.1, .05])]]),
 # una mano lo tira per la maglia, dal suo fianco destro: il busto si torce, strattona e si libera
 'strattonato': dict(name='Trattenuto per la maglia', kind='tieni', to=-1.57, slide=.8, base=dict(R, g=.14), keys=[
   [0, CORSA], [12, ORA], [17, dict(pel=[-.05, .10, .04], tor=[-.35, .22, .14], hip=[.02, .76, .03], aL=[-.18, 0, -.16], aR=[.20, 0, .06], HL=[-.42, -.14, -.28], HR=[.38, -.30, -.12], dir=[.60, -.72, -.15], head=[-.1, 0])],
   [26, dict(pel=[.10, .35, 0], tor=[.25, .66, -.08], hip=[0, .71, 0], aL=[-.20, 0, .26], fL=[.4, 0, 0], aR=[.20, 0, -.16], HL=[-.40, -.22, -.32], HR=[.34, -.28, -.28], dir=[.50, -.72, -.40], head=[0, 0])],
   [36, dict(pel=[-.05, .10, .05], tor=[-.45, .16, .18], hip=[.03, .74, .05], aL=[-.18, 0, -.22], fL=[.1, 0, 0], aR=[.22, 0, .08], HL=[-.48, -.04, -.22], HR=[.40, -.26, -.06], head=[-.6, 0])],
   [46, dict(pel=[.10, .35, 0], tor=[.30, .64, -.06], hip=[0, .71, -.02], aL=[-.18, 0, -.30], aR=[.22, 0, .30], fR=[-.4, -.2, 0], HL=[-.40, -.20, -.26], HR=[.30, -.30, -.30], head=[0, .05])], [60, dict(pel=[0, .20, 0], tor=[0, .46, 0], hip=[0, .75, 0], aL=[-.18, 0, .08], aR=[.18, 0, -.06], fR=[-.1, 0, 0], HL=[-.30, -.36, -.26], head=[-.5, 0])], [74, dict(FINE, HL=[-.27, -.42, -.24], HR=[.28, -.42, -.24], dir=[.35, -.78, -.50], head=[-.1, .05])]]),
 # faccia alla balaustra: le mani salgono sulle tavole, le ginocchia cedono, si riprende (40:01)
 'al_muro': dict(name='Schiacciato contro la balaustra', kind='muro', to=0, slide=.5, base=dict(R, g=.16, eL=[-1, -.5, .2], eR=[1, -.5, .2]), keys=[
   [0, CORSA], [12, ORA], [15, dict(pel=[0, .05, 0], tor=[.05, .08, 0], hip=[0, .79, -.06], aL=[-.18, 0, .08], aR=[.18, 0, .16], WL=[-.30, 1.28, -.36], WR=[.32, 1.20, -.34], dir=[.50, -.80, -.05], head=[.55, -.05])],
   [24, dict(pel=[0, .12, 0], tor=[.08, .16, -.06], hip=[0, .70, .02], aL=[-.22, 0, .18], aR=[.20, 0, .24], WL=[-.32, 1.24, -.38], WR=[.32, 1.10, -.38], head=[.70, .10])],
   [36, dict(tor=[-.06, .12, .06], hip=[0, .73, 0], WL=[-.30, 1.30, -.38], head=[.55, .05])], [48, dict(GINOCCHIO, tor=[0, .30, -.04], WL=[-.30, 1.02, -.40], WR=[.34, .86, -.36], dir=[.40, -.84, -.10], head=[.30, .30])],
   [64, dict(tor=[0, .40, 0], head=[-.10, .45])], [76, dict(hip=[0, .62, .03], pel=[0, .30, 0], tor=[0, .46, 0], aL=[-.18, 0, -.16], aR=[.18, 0, .18], fR=[-.1, -.5, 0], kR=[.15, .2, -1], WL=[-.28, 1.06, -.40], head=[0, .25])], [92, dict(FINE, kL=[-.15, .3, -1], kR=[.15, .3, -1], HL=[-.27, -.42, -.24], HR=[.28, -.42, -.24], dir=[.35, -.78, -.50], head=[.2, .15])]]),
 # fianco destro contro la balaustra, l'altro addosso da sinistra
 'al_muro_lato': dict(name='Stretto di fianco alla balaustra', kind='muro', to=-1.57, slide=.45, base=dict(R, g=.16), keys=[
   [0, CORSA], [12, ORA], [15, dict(pel=[0, .10, .04], tor=[-.10, .24, .12], hip=[.04, .77, 0], aL=[-.12, 0, .06], aR=[.18, 0, .04], HL=[-.36, -.16, -.30], HR=[.22, -.18, -.34], dir=[.10, -.70, -.70], head=[.35, .10])],
   [25, dict(pel=[0, .25, .02], tor=[-.05, .48, .08], hip=[.02, .69, 0], aL=[-.20, 0, -.14], aR=[.16, 0, .22], HL=[-.28, -.20, -.36], HR=[.20, -.20, -.36], head=[.10, .20])],
   [38, dict(pel=[0, .15, .04], tor=[-.16, .30, .12], hip=[.03, .73, 0], aL=[-.16, 0, .14], aR=[.16, 0, -.08], HL=[-.42, -.04, -.26], head=[.45, .05])], [52, dict(pel=[0, .30, 0], tor=[.10, .62, 0], hip=[0, .71, 0], aL=[-.18, 0, -.24], aR=[.18, 0, .20], HL=[-.28, -.32, -.30], HR=[.24, -.36, -.28], dir=[.20, -.76, -.60], head=[0, .15])],
   [68, dict(FINE, HL=[-.27, -.42, -.24], HR=[.28, -.42, -.24], dir=[.35, -.78, -.50], head=[.5, .05])], [80, dict(head=[.1, .05])]]),
 # colpo alla nuca: la testa scatta in avanti, un ginocchio a terra e la mano sul casco
 'nuca': dict(name='Colpito alla nuca', kind='testa', to=0, slide=.9, base=dict(R, g=.14, eL=[-1, .2, .2]), keys=[
   [0, CORSA], [12, ORA], [14, dict(tor=[0, .46, 0], head=[0, .55])], [18, dict(pel=[0, .35, 0], tor=[.05, .78, -.03], hip=[0, .72, -.04], HL=[-.36, -.24, -.22], HR=[.36, -.34, -.14], head=[0, .85])],
   [26, dict(pel=[0, .35, 0], tor=[.05, .80, 0], hip=[0, .62, 0], aL=[-.19, 0, -.24], aR=[.18, 0, .30], fR=[-.1, -1.1, 0], kR=[.1, -.4, -.7], HL=[-.20, .10, -.14], HR=[.34, -.40, -.16], dir=[.40, -.60, -.55], head=[.10, .65])],
   [36, dict(GINOCCHIO, tor=[.05, .62, 0], HL=[-.10, .30, .02], WR=[.36, .52, -.34], dir=[.85, -.35, -.35], head=[.05, .70])], [52, dict(tor=[-.05, .56, 0], head=[-.20, .62])], [64, dict(tor=[.05, .58, 0], head=[.20, .58])],
   [76, dict(hip=[0, .62, .03], pel=[0, .30, 0], tor=[0, .52, 0], HL=[-.16, .18, -.14], aL=[-.18, 0, -.18], aR=[.18, 0, .20], fR=[-.1, -.5, 0], kR=[.15, .2, -1], HR=[.30, -.40, -.20], head=[0, .45])], [92, dict(FINE, kL=[-.15, .3, -1], kR=[.15, .3, -1], eL=[-.8, -.3, .4], HL=[-.27, -.42, -.24], HR=[.28, -.42, -.24], dir=[.35, -.78, -.50], head=[0, .25])]]),
}
if __name__ == '__main__':
    root = sys.argv[1]; out = {}
    for who, M in (('fa', FA), ('sub', SUB)):
        for k, m in M.items():
            c, miss = build(world(m['keys'], m['base']), base=m['base'], src=30); c.update(name=m['name'], src='game.mp4', who=who, kind=m['kind'], rate=1, sfps=30)
            if who == 'fa': c.update(via=round(m['via']/30, 4), p=m['p'], v=m['v'], push=m['push'])
            else: c.update(via=.4, to=m['to'], slide=m['slide'], down=m.get('down', 0))
            out[k] = c; print(k, round((c['n']-1)/c['fps'], 2), 's', miss)
    f = os.path.join(root, 'src/game/FoulAltMovesData.js'); s = json.dumps(out, separators=(',', ':'), ensure_ascii=False)
    open(f, 'w', encoding='utf-8', newline='\n').write('// Generato da tools/generate_foul_alt_moves.py: falli in ogni direzione, gesti e reazioni, dalla finale Asiago-Milano. Non modificare a mano.\nwindow.HIL_FOUL_ALT=' + s + ';\n'); print(os.path.getsize(f)//1024, 'KB')
