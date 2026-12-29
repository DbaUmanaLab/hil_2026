"""Il dopo gol: la squadra che l'ha subìto, gli arbitri e la panchina; il gol alla Michigan e la difesa davanti alla porta.
Da videos/gols.mp4 e videos/gol cinematic.mp4 -> src/game/GoalMovesData.js (scene e telecamere: src/game/GoalScenes.js).

Stesso metodo di tools/generate_match_moves.py: pose chiave lette sui fotogrammi (30 al secondo), il resto con la cinematica inversa.
Le mosse con rate vengono da un rallentatore: in gioco vanno più veloci del video.
Uso (dalla cartella del progetto):  python tools/generate_goal_moves.py .
"""
import json, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from generate_video_moves import build, nz, q4, gf, FPS, R3, PchipInterpolator, ST
from generate_contact_moves import world, C
from generate_match_moves import AR
from generate_save_moves import BF, FL, FR, E, UP as GUP
from generate_win_moves import UP

GOLS, CINE = 'gols.mp4', 'gol cinematic.mp4'
FERMO = dict(UP, hip=[0, .83, 0], pel=[0, .04, 0], tor=[0, .10, 0], aL=[-.17, 0, 0], aR=[.17, 0, .03], fL=[.2, 0, 0], fR=[-.2, 0, 0], eL=[-.8, -.5, .4], eR=[.8, -.5, .4])
DUE = dict(stick='L', two=1, eL=[-.8, -.4, .5], eR=[.7, -.5, .4])
f = lambda t: round(t*30)
M = {
 # --- chi ha subìto il gol
 'incredulo': dict(name='Si raddrizza e guarda la porta', loop=f(185.1), close=.7, base=dict(FERMO, stick='L', g=.16, toe=[0, .2, -1], HR=[.27, -.46, -.12], aL=[-.22, 0, -.02], aR=[.22, 0, .04]), keys=[
   [f(184.0), dict(hip=[0, .77, 0], tor=[.10, .40, 0], HL=[-.36, -.40, -.26], dir=[-.74, -.46, -.50], head=[.10, .10])], [f(184.6), dict(hip=[0, .82, 0], tor=[.08, .14, 0], HL=[-.40, -.44, -.18], dir=[-.88, -.36, -.30], head=[.25, .05])],
   [f(185.1), dict(hip=[.02, .84, 0], tor=[.04, .06, 0], head=[.30, .12])], [f(185.7), dict(hip=[.03, .835, 0], HL=[-.41, -.45, -.14], head=[.12, .22])], [f(186.2), dict(dir=[-.90, -.30, -.30], tor=[-.03, .05, 0], head=[-.20, .02])],
   [f(186.8), dict(hip=[-.02, .84, 0], dir=[-.92, -.24, -.30], head=[-.28, -.06])], [f(187.5), dict(hip=[-.03, .835, 0], tor=[0, .10, 0], head=[.05, .24])]]),
 'traverso': dict(name='Stecca di traverso, resta a guardare', loop=f(410.3), close=.6, base=dict({**FERMO, **DUE}, g=.10, g2=.62, toe=[0, .3, -1]), keys=[
   [f(409.4), dict(hip=[0, .79, 0], tor=[.10, .34, 0], HL=[-.24, -.40, -.26], dir=[.76, -.52, -.38], head=[.10, .10])], [f(409.9), dict(hip=[0, .83, 0], tor=[.06, .14, 0], HL=[-.26, -.44, -.20], dir=[.92, -.18, -.34], head=[-.35, .0])],
   [f(410.3), dict(hip=[.02, .84, 0], tor=[-.05, .06, 0], dir=[.95, -.12, -.28], head=[-.60, .02])], [f(410.8), dict(head=[-.70, .06])], [f(411.3), dict(hip=[-.01, .835, 0], tor=[0, .08, 0], head=[-.25, .22])], [f(411.9), dict(hip=[-.02, .84, 0], head=[.10, .30], dir=[.96, -.05, -.28])], [f(412.6), dict(head=[-.10, .20])]]),
 'mano': dict(name='Mano in cima alla stecca, scuote la testa', loop=f(240.9), close=.6, base=dict(FERMO, stick='R', g=.03, toe=[-1, 0, -.4], eR=[.9, .5, -.1], HL=[-.28, -.45, -.12]), keys=[
   [f(239.8), dict(tor=[0, .26, 0], hip=[0, .80, 0], HR=[.30, -.36, -.28], dir=[-.10, -.90, -.36], eR=[.8, -.4, .3], head=[0, .15])], [f(240.3), dict(HR=[.14, -.08, -.30], dir=[.05, -.98, -.22], eR=[.95, .2, 0], tor=[0, .08, 0], hip=[0, .84, 0], head=[-.45, .0])],
   [f(240.9), dict(HR=[.10, -.06, -.29], eR=[.9, .5, -.1], head=[-.55, .02])], [f(241.4), dict(head=[-.20, .14])], [f(241.8), dict(head=[-.50, .18], hip=[.02, .84, 0])], [f(242.2), dict(head=[-.15, .20])], [f(242.9), dict(head=[-.35, .06], hip=[-.02, .84, 0])]]),
 'gambali': dict(name='Tocca i gambali del portiere con la stecca', base=dict({**FERMO, **DUE}, g=.06, g2=.50, toe='fuori'), keys=[
   [f(350.6), dict(hip=[0, .76, 0], tor=[.10, .50, 0], HL=[-.10, -.40, -.28], dir=[.30, -.55, -.78], aL=[-.18, 0, -.14], aR=[.18, 0, .16], head=[0, .05])], [f(351.2), dict(HL=[-.06, -.36, -.30], dir=[.14, -.42, -.90], tor=[.06, .56, 0], head=[0, .10])],
   [f(351.5), dict(dir=[.16, -.52, -.84])], [f(351.8), dict(dir=[.12, -.40, -.91], HL=[-.05, -.34, -.32])], [f(352.1), dict(dir=[.16, -.53, -.83])], [f(352.4), dict(dir=[.12, -.41, -.90], hip=[.02, .77, 0])], [f(352.7), dict(dir=[.16, -.52, -.84])],
   [f(353.4), dict(HL=[-.12, -.42, -.24], dir=[.30, -.60, -.74], tor=[.04, .36, 0], hip=[0, .80, 0], head=[.05, .22])], [f(354.4), dict(tor=[.02, .22, 0], hip=[0, .82, 0], head=[.10, .34])], [f(355.4), dict(tor=[-.10, .16, 0], head=[-.40, .15])]]),
 'consola': dict(name='Si china dal portiere, mano sulla spalla', base=dict(FERMO, stick='R', g=.14, toe=[.6, .1, -1], eL=[-.8, -.7, .2], HR=[.32, -.42, -.12], dir=[.66, -.66, -.34]), keys=[
   [f(318.2), dict(hip=[0, .78, 0], tor=[.05, .42, 0], HL=[-.28, -.34, -.30], head=[0, .10])], [f(318.7), dict(hip=[0, .74, 0], tor=[-.10, .66, 0], aL=[-.17, 0, -.20], aR=[.20, 0, .24], WL=[-.02, 1.16, -.74], head=[.05, .30])],
   [f(319.0), dict(WL=[-.02, 1.08, -.78], hip=[0, .73, -.03])], [f(319.25), dict(WL=[-.02, 1.16, -.74], head=[.05, .20])], [f(319.5), dict(WL=[-.02, 1.08, -.78])], [f(319.9), dict(WL=[-.04, 1.09, -.77], head=[.05, .34])],
   [f(320.4), dict(HL=[-.28, -.24, -.38], hip=[0, .79, 0], tor=[.05, .30, 0], aL=[-.17, 0, -.05], aR=[.18, 0, .10], head=[.10, .20])], [f(321.1), dict(HL=[-.28, -.44, -.14], hip=[0, .83, 0], tor=[.05, .14, 0], head=[.35, .10])]]),
 'piegato': dict(name='Piegato, stecca sulle ginocchia', loop=f(189.0), close=.7, base=dict({**FERMO, **DUE}, g=.22, g2=.64, toe=[0, .3, -1], aL=[-.25, 0, -.03], aR=[.25, 0, .03], fL=[.3, 0, 0], fR=[-.3, 0, 0], kL=[-.35, .3, -1], kR=[.35, .3, -1], eL=[-.8, .1, .5], eR=[.8, .1, .5]), keys=[
   [f(188.2), dict(hip=[0, .78, 0], tor=[0, .40, 0], HL=[-.24, -.42, -.26], dir=[.88, -.32, -.34], head=[0, .10])], [f(189.0), dict(hip=[0, .70, .14], pel=[0, .22, 0], tor=[.03, 1.0, 0], WL=[-.26, .66, -.36], dir=[.99, -.06, -.08], head=[.15, .28])],
   [f(189.7), dict(tor=[.02, 1.05, 0], head=[.10, .62])], [f(190.4), dict(tor=[0, .98, 0], head=[-.05, .70])], [f(191.2), dict(tor=[-.02, 1.04, 0], head=[-.20, .30])], [f(192.0), dict(tor=[0, .98, 0], head=[-.15, .14])]]),
 'lento': dict(name='Se ne va piano, stecca a terra', v=.22, loop=f(454.6), close=.4, base=dict(FERMO, stick='R', floor=1, g=.04, toe='fuori', HR=[.30, -.42, -.24], dir=[.26, -.80, -.54], HL=[-.27, -.46, -.10]), keys=[
   [f(454.6), dict(hip=[-.03, .81, 0], pel=[-.05, .10, -.02], tor=[.04, .26, .02], aL=[-.10, 0, -.06], aR=[.20, .02, .20], fR=[-.3, -.2, 0], head=[.20, .36])], [f(455.0), dict(aR=[.14, .03, .05], fR=[-.1, 0, 0], hip=[-.01, .82, 0])],
   [f(455.5), dict(pel=[.05, .10, .02], hip=[.03, .81, 0], tor=[-.04, .28, -.02], aR=[.10, 0, -.06], aL=[-.20, .02, .20], fL=[.3, -.2, 0], head=[.0, .42])], [f(455.9), dict(aL=[-.14, .03, .05], fL=[.1, 0, 0], hip=[.01, .82, 0], head=[-.10, .30])]]),
 # --- difesa e attacco
 'copre': dict(name='Largo davanti alla porta, stecca stesa', loop=f(74.6), close=.6, base=dict(DUE, stick='R', floor=1, toe='fuori', g=.05, g2=.46, hip=[-.06, .66, 0], pel=[.10, .22, 0], tor=[.16, .60, -.04], aL=[-.30, 0, -.10], fL=[.35, 0, 0], aR=[.46, 0, .16], fR=[-.55, 0, 0], kL=[-.4, .3, -1], kR=[.4, .3, -1], HR=[.06, -.40, -.30], dir=[-.80, -.30, -.52], head=[.20, -.10]), keys=[
   [f(73.2), dict(hip=[0, .72, 0], aL=[-.22, 0, -.06], aR=[.28, 0, .10], dir=[-.50, -.45, -.74])], [f(73.9), dict(hip=[-.08, .64, 0], aL=[-.34, 0, -.12], aR=[.50, 0, .18], dir=[-.82, -.28, -.50])], [f(74.6), dict(hip=[-.06, .66, 0], head=[.35, -.08])],
   [f(75.3), dict(hip=[-.02, .67, 0], dir=[-.72, -.30, -.62], head=[-.10, -.08])], [f(76.1), dict(hip=[-.07, .65, 0], dir=[-.84, -.28, -.46], head=[.30, -.10])]]),
 'michigan': dict(name='Gol alla Michigan: disco sulla lama', rate=2.3, v=.42, hit=f(80.95), alza=f(79.62), base=dict(DUE, floor=1, g=.04, g2=.56, kL=[-.15, .3, -1], kR=[.15, .3, -1], fL=[.15, 0, 0], fR=[-.2, 0, 0], eL=[-1, .1, .5], eR=[.8, -.7, .2]), keys=[
   [f(78.6), dict(hip=[0, .73, 0], pel=[0, .20, 0], tor=[-.10, .66, 0], aL=[-.14, 0, -.16], aR=[.17, 0, .10], HL=[-.20, -.24, -.20], dir=[.36, -.66, -.66], toe=[.9, .15, -.2], fl=1, head=[-.10, .25])],
   [f(79.05), dict(hip=[0, .70, 0], tor=[-.16, .74, 0], HL=[-.28, -.10, -.14], dir=[.42, -.62, -.66], toe=[1, .0, .0], aR=[.18, 0, .22], head=[-.15, .34])], [f(79.35), dict(HL=[-.31, -.04, -.10], hip=[0, .69, 0], toe=[1, .05, .1])],
   [f(79.62), dict(HL=[-.33, .02, -.08], dir=[.46, -.60, -.66], toe=[1, .12, .2], tor=[-.18, .70, 0], aR=[.18, .06, .34], fR=[-.3, -.5, 0])],
   [f(79.93), dict(fl=0, hip=[0, .75, 0], HL=[-.33, .12, -.08], dir=[.52, -.34, -.78], toe=[1, .16, .45], tor=[-.16, .52, 0], aR=[.19, .08, .38], head=[-.20, .12])],
   [f(80.24), dict(hip=[0, .80, 0], HL=[-.26, .22, -.16], dir=[.52, -.06, -.85], toe=[1, .14, .6], tor=[-.18, .32, 0], aR=[.18, .03, .28], fR=[-.2, -.2, 0], head=[-.30, .02])],
   [f(80.55), dict(hip=[0, .82, 0], HL=[-.12, .22, -.30], dir=[.66, -.05, -.75], toe=[.8, .10, .75], tor=[-.30, .24, 0], aR=[.17, 0, .16], fR=[-.2, 0, 0], head=[-.50, .02])],
   [f(80.95), dict(HL=[.06, .10, -.36], dir=[.92, -.24, -.32], toe=[.35, .05, 1], tor=[-.48, .22, 0], head=[-.75, .02])], [f(81.3), dict(HL=[.10, .02, -.40], dir=[.88, -.45, .05], toe=[-.1, 0, 1], tor=[-.50, .24, 0])],
   [f(81.8), dict(HL=[-.06, -.26, -.34], dir=[.60, -.74, -.30], toe=[.7, 0, .5], tor=[-.25, .22, 0], hip=[0, .80, 0], head=[-.55, .05])], [f(82.3), dict(HL=[-.18, -.34, -.28], dir=[.40, -.76, -.50], toe=[.9, .1, -.1], tor=[-.08, .16, 0], head=[-.30, 0])]]),
 'tende': dict(name='Scivola su un piede, braccio teso ai tifosi', v=.6, loop=f(410.9), close=.5, base=dict(UP, stick='R', g=.40, toe=[-.6, .5, -1], eL=[-.9, -.3, .2], eR=[.8, -.4, .4]), keys=[
   [f(410.2), dict(hip=[0, .76, 0], tor=[0, .44, 0], HL=[-.42, -.10, -.36], HR=[.40, -.30, -.16], dir=[-.50, .10, -.80], aL=[-.08, 0, -.04], aR=[.16, .14, .36], fR=[-.2, -.6, 0], head=[.05, .0])], [f(410.55), dict(hip=[-.02, .78, 0], tor=[.05, .26, .10], HL=[-.56, .02, -.24], HR=[.46, -.16, -.16], dir=[.10, .45, -.88])],
   [f(410.9), dict(hip=[-.02, .80, 0], tor=[.08, .16, .16], HL=[-.60, .12, -.14], HR=[.44, -.22, -.16], dir=[.15, .10, -.98], aL=[-.06, 0, -.02], aR=[.18, .12, .30], head=[.10, .02])], [f(411.25), dict(hip=[-.01, .79, 0], tor=[.06, .20, .18], HL=[-.58, .18, -.16], HR=[.42, -.30, -.12], dir=[.20, -.45, -.88], head=[.25, .05])],
   [f(411.6), dict(hip=[-.02, .80, 0], HL=[-.59, .22, -.10], aR=[.19, .09, .24], dir=[.18, -.10, -.98], tor=[.05, .15, .14], head=[.0, .0])]]),
 # --- arbitri
 'rannuncia': dict(name='Mani sui fianchi, annuncia; poi microfono e orecchio', src=CINE, base=dict(AR, aL=[-.19, 0, 0], aR=[.19, 0, 0], eL=[-1, .1, .7], eR=[1, .1, .7]), keys=[
   [f(11.6), dict(HL=[-.21, -.43, -.06], HR=[.21, -.43, -.06], tor=[0, .06, 0], head=[0, .10])], [f(12.0), dict(head=[.03, .0])], [f(12.5), dict(head=[-.02, .12], hip=[.01, .83, 0])], [f(13.0), dict(head=[.04, .02])], [f(13.5), dict(head=[0, .14])], [f(14.0), dict(head=[-.04, .02], hip=[-.01, .83, 0])], [f(14.6), dict(head=[.02, .12])], [f(15.2), dict(head=[0, .02])], [f(15.6), dict(head=[.02, .12])],
   [f(16.0), dict(tor=[-.40, .14, 0], head=[-.75, .05], HR=[.30, -.40, -.18], eR=[.9, -.5, .3])], [f(16.5), dict(tor=[-.70, .06, 0], head=[-1.35, 0], HR=[.36, .0, -.44], HL=[-.24, -.46, -.08])], [f(16.9), dict(HR=[.34, .06, -.50])],
   [f(17.4), dict(tor=[-.30, .20, 0], head=[-.40, .30], HR=[.30, -.36, -.22], HL=[-.27, -.46, -.10], eL=[-.8, -.4, .4])], [f(18.0), dict(tor=[0, .20, 0], head=[.05, .40], HR=[.12, -.16, -.30], eR=[.9, -.8, .1])], [f(18.35), dict(HR=[-.02, -.10, -.225], head=[.10, .45])], [f(18.6), dict(HR=[-.01, -.07, -.225], tor=[0, .14, 0], head=[.05, .30])],
   [f(18.95), dict(HR=[.17, .12, -.12], eR=[1, -.5, -.1], tor=[0, .06, 0], head=[-.05, .10])], [f(19.35), dict(HR=[.145, .15, -.05], head=[0, .06])], [f(20.0), dict(head=[.10, .02])]]),
 'rginocchia': dict(name='Mani sulle ginocchia, in attesa', src=CINE, loop=f(23.9), close=.6, base=dict(AR, hip=[0, .69, .15], pel=[0, .22, 0], aL=[-.23, 0, 0], aR=[.23, 0, .02], fL=[.3, 0, 0], fR=[-.3, 0, 0], kL=[-.3, .3, -1], kR=[.3, .3, -1], eL=[-1, .1, .5], eR=[1, .1, .5], WL=[-.25, .60, -.29], WR=[.25, .60, -.27]), keys=[
   [f(23.4), dict(tor=[.04, .86, 0], head=[.35, -.05])], [f(23.9), dict(tor=[.05, .90, 0], head=[.70, .02])], [f(24.4), dict(tor=[0, .98, 0], head=[.30, .55])], [f(25.2), dict(tor=[0, 1.0, 0], head=[.10, .72])], [f(26.2), dict(tor=[.02, .97, 0], head=[.15, .60])], [f(26.9), dict(tor=[.02, .88, 0], head=[.40, .05])], [f(27.7), dict(tor=[.04, .87, 0], head=[.10, -.05])]]),
 # --- panchina del marcatore. Seduto: bacino a 62 cm, piedi avanti; la stecca in piedi fra le ginocchia
 'fesseduto': dict(name='Il marcatore seduto, riceve i complimenti', src=CINE, loop=f(20.0), close=.6, base=dict(C, stick='L', g=.10, toe=[-1, 0, -.2], hip=[0, .62, .06], pel=[0, -.02, 0], aL=[-.20, 0, -.46], aR=[.20, 0, -.44], fL=[.2, 0, 0], fR=[-.2, 0, 0], kL=[-.2, 1, -.5], kR=[.2, 1, -.5], eL=[-.8, -.5, .3], eR=[.8, -.5, .3], HL=[-.06, -.16, -.40], dir=[.02, -.99, -.10], HR=[.20, -.38, -.32], tor=[0, .10, 0]), keys=[
   [f(19.5), dict(head=[-.20, .02])], [f(20.0), dict(head=[-.35, -.04])], [f(20.35), dict(tor=[0, .20, 0], head=[-.20, .16])], [f(20.8), dict(tor=[.03, .16, 0], head=[-.15, .04])], [f(21.3), dict(head=[-.30, -.06], tor=[.04, .12, 0])], [f(21.8), dict(head=[.10, -.02])], [f(22.2), dict(tor=[0, .20, 0], head=[.20, .14])], [f(22.7), dict(tor=[.08, .24, 0], head=[.45, .16])], [f(23.1), dict(tor=[.03, .14, 0], head=[.10, .0])]]),
 'sfila': dict(name='Sfila davanti e gli dà la pacca sul casco', src=CINE, v=.10, base=dict(UP, stick='L', g=.14, toe=[0, .3, -1], HL=[-.30, -.42, -.18], dir=[-.30, -.80, -.50], eR=[.8, -.6, .2], eL=[-.8, -.5, .4]), keys=[
   [f(19.7), dict(tor=[0, .22, 0], HR=[.28, -.34, -.28], head=[0, .10])], [f(20.05), dict(tor=[.06, .34, 0], hip=[0, .79, 0], WR=[.30, 1.62, -.50], head=[0, .18])], [f(20.25), dict(WR=[.36, 1.45, -.70], tor=[.12, .40, 0])], [f(20.42), dict(WR=[.36, 1.57, -.62])], [f(20.58), dict(WR=[.36, 1.45, -.70], head=[.02, .24])],
   [f(20.75), dict(WR=[.36, 1.56, -.62])], [f(20.95), dict(HR=[.26, -.10, -.42], tor=[.04, .26, 0], hip=[0, .81, 0])], [f(21.4), dict(HR=[.28, -.42, -.18], tor=[0, .16, 0], head=[.10, .08])]]),
}
KN2 = dict(BF, hip=[0, .44, 0])
G = {
 # sul gomito della presa resta il guantone: il video lo mostra aperto verso il basso
 'gkpalo': dict(name='Chiude il palo, gambale a terra', loop=f(73.0), close=.5, base=dict(E, hip=[0, .47, 0], tor=[.30, .34, .06], pel=[.20, .08, 0], head=[.95, .08], aL=[-.44, .20, .02], kL=[-.5, 1, -.5], fL=[.5, 0, .1], pL=[-.3, 0, -1], aR=[.58, .02, .12], kR=[-.25, -1, -.8], fR=[-.3, 0, 1], pR=[0, .05, -1], HL=[-.36, -.30, -.28], HR=[.30, -.46, -.32], dir=[-.10, -.86, -.50], toe=[-1, 0, .2]), keys=[
   [f(72.2), dict(hip=[0, .56, 0], tor=[.20, .42, 0], aR=[.46, .10, .08])], [f(73.0), dict(hip=[0, .46, 0], head=[1.05, .08])], [f(73.6), dict(tor=[.34, .32, .08], head=[1.15, .04])], [f(74.3), dict(hip=[.01, .47, 0], head=[.80, .06], tor=[.24, .34, .04])]]),
 'gkbattuto': dict(name='In ginocchio, guarda il disco in rete e abbassa la testa', loop=f(240.4), close=.8, base=dict(KN2, **E, tor=[0, .12, 0], HL=[-.40, -.40, -.20], HR=[.44, -.24, -.24], dir=[.05, -.96, -.26], toe=[-1, 0, -.2]), keys=[
   [f(236.8), dict(tor=[0, .28, 0], HL=[-.36, -.30, -.32], HR=[.40, -.36, -.26], head=[.10, .15])], [f(237.4), dict(tor=[.35, .10, -.06], HL=[-.44, -.34, -.16], head=[.95, .15])], [f(238.0), dict(tor=[.55, .08, -.08], head=[1.45, .28])], [f(238.7), dict(head=[1.50, .34])],
   [f(239.3), dict(tor=[.15, .16, 0], HL=[-.36, -.46, -.18], HR=[.40, -.40, -.18], head=[.40, .30], hip=[0, .42, .02])], [f(239.8), dict(tor=[0, .30, 0], head=[.05, .62], hip=[0, .41, .03])], [f(240.4), dict(tor=[0, .36, 0], head=[0, .78], HL=[-.32, -.50, -.18], HR=[.36, -.46, -.18])],
   [f(241.2), dict(tor=[.02, .33, 0], head=[-.10, .72])], [f(242.0), dict(tor=[0, .37, 0], head=[.08, .80])]]),
 'gkrialza': dict(name='Si rialza e cerca il tabellone', base=dict(KN2, **E, tor=[0, .34, 0], HL=[-.32, -.48, -.20], HR=[.36, -.46, -.18], dir=[-.12, -.93, -.34], toe=[-1, 0, -.2]), keys=[
   [f(90.0), dict(head=[0, .75], hip=[0, .41, .03])], [f(90.5), dict(FL, hip=[.02, .54, 0], tor=[.05, .34, .04], head=[0, .40])], [f(91.0), dict(FL, aR=[.34, .12, .14], kR=[.3, -.2, -1], fR=[-.3, -.6, 0], hip=[0, .72, 0], tor=[0, .30, 0])], [f(91.4), dict(GUP, tor=[0, .12, 0], hip=[0, .91, 0], HL=[-.36, -.48, -.14], HR=[.40, -.44, -.14], head=[-.40, -.10])],
   [f(92.0), dict(tor=[-.10, .04, 0], head=[-.75, -.30])], [f(92.5), dict(head=[-.30, -.34])], [f(92.9), dict(tor=[.05, .05, 0], head=[.10, -.10])], [f(93.4), dict(tor=[.14, .08, 0], head=[.55, .05])], [f(94.0), dict(tor=[.16, .10, 0], head=[.75, .30])], [f(94.8), dict(tor=[.05, .10, 0], head=[.20, .45])], [f(95.5), dict(tor=[0, .12, 0], head=[0, .35])]]),
}
def track(m, k, sfps, width=.7):
    cur, v = m['base'].get(k), []
    for _, o in m['keys']: cur = o.get(k, cur); v.append(np.atleast_1d(np.asarray(cur, float)))
    t = np.array([(a-m['keys'][0][0])/sfps for a, _ in m['keys']])
    if m.get('loop') is not None: i = [a for a, _ in m['keys']].index(m['loop']); t = np.r_[t, t[-1]+m.get('close', .4)]; v.append(v[i])
    n = int(round(t[-1]*FPS))+1; return gf(PchipInterpolator(t, np.array(v), axis=0)(np.minimum(np.arange(n)/FPS, t[-1])), width, axis=0, mode='nearest')
if __name__ == '__main__':
    root = sys.argv[1]; out = {}; lf = os.path.join(root, 'tools/goal_lift.json'); lift = json.load(open(lf)) if os.path.exists(lf) else {}
    for k, m in {**M, **G}.items():
        gk, base = k in G, m['base']; keys = world(m['keys'], base)
        c, miss = build(keys, goalie=gk, base=base, loop=m.get('loop'), close=m.get('close', .4), src=30); c.pop('blade', 0)
        sec = lambda a: round((a-m['keys'][0][0])/30, 4)
        c.update(name=m['name'], src=m.get('src', GOLS), v=m.get('v', 0), rate=m.get('rate', 1), sfps=30)
        for a in ('hit', 'alza'):
            if a in m: c[a] = sec(m[a])
        if gk:
            c['goalie'] = 1; d = nz(track(m, 'dir', 30)); z = nz(track(m, 'toe', 30)); z = nz(z-np.sum(z*d, 1)[:, None]*d)
            c['gstick'] = q4(np.stack([np.cross(-d, -z), -d, -z], -1)).round(4).tolist(); c.pop('az', 0); c.pop('x', 0)
            if k in lift: v = lift[k]; c['lift'] = gf(np.interp(np.arange(c['n']), np.arange(len(v))*2, v), 1.0, mode='nearest').round(4).tolist()
        if k == 'michigan':                                    # il disco: sul pavimento davanti alla lama, poi appoggiato sopra
            q, p = R3.from_quat(np.array(c['stick']['q'])), np.array(c['stick']['p']); b = p+q.apply([0, -1.27, 0])+q.apply([0, 0, -.13])
            w = np.clip((np.arange(c['n'])/FPS-c['alza']+.10)/.16, 0, 1)[:, None]; w = w*w*(3-2*w); up = b+np.array([0, .035, 0]); giu = b.copy(); giu[:, 1] = .0127; c['puck'] = (giu*(1-w)+up*w).round(4).tolist()
        out[k] = c; print(k, c['n'], round((c['n']-1)/c['fps']/c['rate'], 2), 's', miss)
    fn = os.path.join(root, 'src/game/GoalMovesData.js')
    open(fn, 'w', encoding='utf-8', newline='\n').write('// Generato da tools/generate_goal_moves.py: il dopo gol e il gol alla Michigan, dai video. Non modificare a mano.\nwindow.HIL_GOAL_MOVES=' + json.dumps(out, separators=(',', ':'), ensure_ascii=False) + ';\n'); print(os.path.getsize(fn)//1024, 'KB')
