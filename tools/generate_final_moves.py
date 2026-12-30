"""Gesti dalla finale di Coppa Italia Milano-Vicenza (videos/game.mp4) -> src/game/FinalMovesData.js

Pause (presa del portiere, falli, time-out): src/game/PauseLife.js e PauseShots.js. In gioco: scivola, ginocchio e intercetta
(src/game/LaneBlock.js), secco e spazza (PlayAnimator.js). Esultanze: steccaalta1, bracciaaperte (index.html).
Stesso metodo di tools/generate_goal_moves.py: pose chiave lette sui fotogrammi (secondi del video), il resto con la cinematica inversa.
WL, WR: mani in un punto del mondo. Uso (dalla cartella del progetto):  python tools/generate_final_moves.py .
"""
import json, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from generate_video_moves import build, nz, q4, gf, FPS, R3
from generate_contact_moves import world, C
from generate_goal_moves import track, E, KN2, FL, GUP

SRC = 'game.mp4'
T = lambda m, s: round((m*60+s)*30, 2)                         # istante del video -> fotogramma a 30 al secondo
IN = dict(C, stick='R', hip=[0, .82, 0], tor=[0, .10, 0], g=.10, toe=[-.6, .3, -1], aL=[-.16, 0, -.02], aR=[.16, 0, .04], fL=[.15, 0, 0], fR=[-.15, 0, 0], HL=[-.29, -.48, -.12], HR=[.30, -.46, -.16], dir=[.10, -.84, -.50], head=[0, .05])
TERRA = dict(IN, floor=1, fl=1, g=.05, toe='fuori')
DUE = dict(C, stick='L', two=1, floor=1, toe='fuori', g=.04, g2=.50, eL=[-.8, -.4, .5], eR=[.7, -.5, .4], fL=[.1, 0, 0], fR=[-.15, 0, 0])
M = {
 # ------------------------------------------------------------------ in pausa, da soli
 'pala': dict(name='Controlla la pala della stecca', loop=T(28, 46.2), close=.6, base=dict(IN, g=.62, eL=[-.7, -.7, .2], toe=[.3, .2, -1]), keys=[
   [T(28, 45.0), dict(HR=[.10, -.38, -.34], dir=[-.02, .99, -.06], HL=[-.05, -.20, -.40], head=[.05, .10])], [T(28, 45.4), dict(HR=[.12, -.38, -.34], dir=[-.14, .98, -.10], HL=[-.08, -.12, -.42], head=[.05, -.02])],
   [T(28, 45.8), dict(dir=[-.26, .95, -.14], HL=[-.14, -.04, -.40], head=[.08, -.06])], [T(28, 46.2), dict(dir=[-.06, .99, -.12], HL=[-.12, -.08, -.42], head=[.02, -.10])], [T(28, 46.6), dict(dir=[.10, .99, -.10], HL=[-.05, -.14, -.42], tor=[.05, .12, 0], head=[-.05, -.08])],
   [T(28, 47.0), dict(dir=[.22, .96, -.14], head=[-.12, -.06])], [T(28, 47.6), dict(dir=[-.10, .98, -.16], HL=[-.08, -.08, -.40], head=[.03, -.02], tor=[0, .10, 0])]]),
 'visiera': dict(name='Si sistema visiera e casco', base=dict(IN, eL=[-.9, -.8, .1]), keys=[
   [T(30, 13.2), dict(head=[.10, .10])], [T(30, 13.6), dict(HL=[-.22, -.10, -.36], head=[.08, .14])], [T(30, 14.0), dict(HL=[-.10, .15, -.27], head=[.02, .16])], [T(30, 14.3), dict(HL=[-.06, .17, -.25], head=[-.04, .12])], [T(30, 14.6), dict(HL=[-.10, .15, -.27], head=[.06, .20])],
   [T(30, 14.9), dict(HL=[-.07, .18, -.25], head=[0, .10])], [T(30, 15.3), dict(HL=[-.18, .02, -.36], head=[.15, .05])], [T(30, 15.8), dict(HL=[-.29, -.46, -.12], head=[.25, .04])], [T(30, 16.4), dict(head=[.10, .06])]]),
 'alza_naso': dict(name='Guarda il tabellone, stecca di traverso', loop=T(28, 55.4), close=.7, base=dict(IN, g=.42, toe=[.2, .9, -.3], HR=[.24, -.40, -.26], dir=[.94, .06, -.22]), keys=[
   [T(28, 54.6), dict(tor=[-.15, .08, 0], head=[-.25, .05])], [T(28, 55.0), dict(head=[-.40, -.12], hip=[.015, .82, 0])], [T(28, 55.4), dict(head=[-.35, -.22], HL=[-.27, -.44, -.18])], [T(28, 56.0), dict(head=[-.10, -.24], tor=[-.05, .06, 0], hip=[-.01, .82, 0])], [T(28, 56.8), dict(head=[.20, -.10], tor=[.05, .08, 0])], [T(28, 57.4), dict(head=[-.15, -.16])]]),
 'discute': dict(name='Parla con la mano aperta', loop=T(28, 53.4), close=.6, base=dict(IN, eL=[-.9, -.6, .2]), keys=[
   [T(28, 52.6), dict(tor=[.05, .12, 0], head=[.15, .05])], [T(28, 53.0), dict(HL=[-.42, -.20, -.34], head=[.20, .02])], [T(28, 53.4), dict(HL=[-.52, -.10, -.28], tor=[.10, .10, 0], head=[.25, -.02])], [T(28, 53.75), dict(HL=[-.44, -.24, -.34], head=[.15, .08])],
   [T(28, 54.1), dict(HL=[-.54, -.06, -.26], tor=[.12, .08, .02], hip=[-.015, .82, 0])], [T(28, 54.6), dict(HL=[-.36, -.26, -.36], head=[.28, .02])], [T(28, 55.2), dict(HL=[-.48, -.12, -.32], tor=[.04, .12, 0], hip=[0, .82, 0], head=[.10, .04])]]),
 'protesta': dict(name='Braccio teso: indica dov’è successo', loop=T(71, 2.4), close=.8, base=dict(IN, eL=[-.8, -.7, .2], eR=[.8, -.5, .4]), keys=[
   [T(71, 0), dict(tor=[0, .14, 0], head=[0, .08])], [T(71, .8), dict(HL=[-.62, .02, -.16], tor=[.18, .10, .04], head=[.55, 0])], [T(71, 1.6), dict(HL=[-.64, .06, -.10], head=[.10, .06])], [T(71, 2.4), dict(HL=[-.60, .0, -.20], head=[-.05, .12], tor=[.10, .14, 0])],
   [T(71, 3.2), dict(HL=[-.40, -.16, -.40], head=[0, .06])], [T(71, 3.8), dict(HL=[-.62, .04, -.16], tor=[.16, .10, .03], head=[.45, 0])], [T(71, 4.6), dict(HL=[-.34, -.22, -.38], tor=[0, .16, 0], head=[-.05, .10])]]),
 'mani_giu': dict(name='Braccia larghe: «e io che ho fatto?»', base=dict(IN, eL=[-.7, -.8, .2], eR=[.7, -.8, .2]), keys=[
   [T(71, 17), dict(tor=[0, .10, 0])], [T(71, 17.5), dict(HL=[-.50, -.30, -.26], HR=[.50, -.32, -.24], dir=[.55, -.60, -.58], head=[.10, -.04])], [T(71, 17.9), dict(HL=[-.54, -.22, -.24], HR=[.54, -.24, -.22], dir=[.68, -.40, -.60], tor=[0, .02, .02], hip=[0, .83, 0], head=[-.08, -.10])], [T(71, 18.6), dict(HL=[-.52, -.26, -.24], head=[.15, .02])],
   [T(71, 19.2), dict(HL=[-.29, -.48, -.12], HR=[.30, -.46, -.16], dir=[.10, -.84, -.50], tor=[0, .16, 0], hip=[0, .82, 0], head=[.10, .30])], [T(71, 20.0), dict(head=[-.15, .24])]]),
 'panca_alta': dict(name='Se ne va con la stecca tenuta a metà', v=.25, loop=T(62, 58.0), close=.4, base=dict(IN, g=.62, toe=[0, .8, -.4], HR=[.31, -.50, -.06], dir=[.05, .16, -.98]), keys=[
   [T(62, 57.0), dict(tor=[0, .16, 0], head=[.35, .02])], [T(62, 58.0), dict(aL=[-.11, 0, -.08], aR=[.20, .02, .18], fR=[-.25, -.2, 0], hip=[-.025, .81, 0], HL=[-.28, -.44, -.22], head=[.15, .08])], [T(62, 58.45), dict(aR=[.14, .03, .04], fR=[-.1, 0, 0], hip=[0, .82, 0], HL=[-.29, -.48, -.10])],
   [T(62, 58.9), dict(aR=[.11, 0, -.08], aL=[-.20, .02, .18], fL=[.25, -.2, 0], hip=[.025, .81, 0], HL=[-.30, -.46, .02], head=[-.05, .12])], [T(62, 59.35), dict(aL=[-.14, .03, .04], fL=[.1, 0, 0], hip=[0, .82, 0], HL=[-.29, -.48, -.10], head=[-.25, .02])]]),
 # ------------------------------------------------------------------ in pausa, con un altro
 'petto': dict(name='Petto contro petto davanti alla porta', loop=T(30, 11.9), close=.5, base=dict(IN, eL=[-.9, -.2, .4], eR=[.9, -.2, .4], g=.30, toe=[-1, .3, -.3]), keys=[
   [T(30, 11.2), dict(tor=[.05, .24, 0], hip=[0, .79, 0], HL=[-.22, -.20, -.36], HR=[.24, -.22, -.34], dir=[-.90, -.10, -.36], aR=[.19, 0, .22])], [T(30, 11.6), dict(tor=[.04, .16, 0], hip=[0, .81, -.05], HL=[-.22, -.10, -.44], HR=[.22, -.12, -.44], dir=[-.96, .02, -.20], head=[0, -.02])],
   [T(30, 11.9), dict(tor=[-.05, .18, .03], hip=[.01, .81, -.04], HL=[-.22, -.12, -.42], HR=[.22, -.14, -.42], head=[.06, .02])], [T(30, 12.3), dict(tor=[.08, .14, -.03], hip=[-.015, .82, -.06], HL=[-.22, -.08, -.47], HR=[.22, -.10, -.47], head=[-.05, -.04])], [T(30, 12.8), dict(tor=[0, .20, .02], hip=[.01, .81, -.04], head=[.05, .0])]]),
 'fatto_spinto': dict(name='Spinto, arretra a mani larghe', base=dict(IN, eL=[-.8, -.5, .3], eR=[.8, -.5, .3]), keys=[
   [T(30, 11.2), dict(tor=[0, .16, 0])], [T(30, 11.6), dict(tor=[0, -.10, 0], hip=[0, .80, .07], HL=[-.42, -.18, -.34], HR=[.42, -.22, -.32], dir=[.62, -.50, -.60], aL=[-.16, 0, .12], aR=[.18, 0, .20], fR=[-.25, 0, 0], head=[0, .06])], [T(30, 12.1), dict(tor=[.05, .06, 0], hip=[0, .82, .03], HL=[-.46, -.28, -.26], HR=[.46, -.30, -.24], head=[.08, -.06])],
   [T(30, 12.8), dict(tor=[0, .10, 0], hip=[0, .82, 0], aL=[-.16, 0, 0], aR=[.16, 0, .06], HL=[-.36, -.42, -.18], HR=[.34, -.44, -.18], dir=[.25, -.80, -.52], head=[-.18, .06])], [T(30, 13.4), dict(HL=[-.29, -.48, -.12], head=[-.40, .02])]]),
 'seduto': dict(name='A terra seduto, si appoggia sulla mano', loop=T(85, 16.6), close=.8, base=dict(C, stick='R', g=.50, toe=[-1, 0, -.3], hip=[0, .17, .10], pel=[0, -.30, 0], tor=[.05, -.14, 0], kL=[-.3, 1, -.3], kR=[.4, 1, -.3], aL=[-.22, 0, -.60], aR=[.26, 0, -.36], fL=[.2, .35, 0], fR=[-.3, .15, 0], eL=[-.6, -.2, .9], WL=[-.36, .06, .34], HR=[.24, -.30, -.36], dir=[.18, -.10, -.98], head=[0, .10]), keys=[
   [T(85, 15.8), dict(tor=[.05, -.02, 0], head=[0, .35])], [T(85, 16.6), dict(tor=[.08, -.14, 0], head=[.30, .05])], [T(85, 17.2), dict(head=[.45, -.12], tor=[.12, -.10, .02])], [T(85, 17.8), dict(head=[.10, .20], tor=[.02, -.04, 0])], [T(85, 18.4), dict(head=[.30, -.05])]]),
 'tirato_su': dict(name='Si alza dal pavimento tirato per la mano', base=dict(C, stick='R', g=.40, toe=[-1, 0, -.3], hip=[0, .17, .10], pel=[0, -.30, 0], tor=[.05, -.10, 0], kL=[-.3, 1, -.3], kR=[.4, 1, -.3], aL=[-.22, 0, -.60], aR=[.26, 0, -.36], fL=[.2, .35, 0], fR=[-.3, .15, 0], eL=[-.8, -.5, .1], WL=[-.36, .06, .34], HR=[.26, -.30, -.34], dir=[.18, -.10, -.98], head=[0, -.10]), keys=[
   [T(85, 17.4), dict()], [T(85, 17.9), dict(WL=[-.10, .72, -.52], tor=[0, .24, 0], pel=[0, 0, 0], head=[0, -.25])], [T(85, 18.3), dict(hip=[0, .24, -.02], tor=[0, .58, 0], pel=[0, .30, 0], aL=[-.18, 0, -.30], fL=[.1, .1, 0], aR=[.22, 0, -.06], fR=[-.2, 0, 0], WL=[-.08, .84, -.62], head=[0, -.05])],
   [T(85, 18.7), dict(hip=[0, .42, .0], tor=[0, .74, 0], pel=[0, .50, 0], kL=[-.3, .5, -1], kR=[.3, .5, -1], aL=[-.17, 0, -.12], fL=[.1, 0, 0], aR=[.20, 0, .04], WL=[-.08, .94, -.66], dir=[.30, -.40, -.86], head=[0, .15])], [T(85, 19.1), dict(hip=[0, .62, .02], tor=[0, .56, 0], pel=[0, .35, 0], aL=[-.17, 0, -.02], WL=[-.08, 1.04, -.60], dir=[.30, -.66, -.68], head=[0, .12])],
   [T(85, 19.6), dict(hip=[0, .79, 0], tor=[0, .28, 0], pel=[0, .15, 0], aR=[.17, 0, .02], WL=[-.10, 1.06, -.54], dir=[.20, -.80, -.56], head=[0, .06])], [T(85, 20.2), dict(hip=[0, .82, 0], tor=[.10, .14, 0], pel=[0, .1, 0], HL=[-.30, -.34, -.26], dir=[.10, -.84, -.50], head=[.25, .08])], [T(85, 20.8), dict(HL=[-.29, -.48, -.12], head=[.10, .02])]]),
 'tira_su': dict(name='Aiuta a rialzarsi chi è a terra', base=dict(IN, eL=[-.7, -.8, .1]), keys=[
   [T(85, 17.4), dict(tor=[0, .50, 0], hip=[0, .78, .02], WL=[-.10, .80, -.62], aL=[-.17, 0, -.18], aR=[.20, 0, .20], fR=[-.3, 0, 0], head=[0, .35])], [T(85, 17.9), dict(tor=[-.04, .74, 0], hip=[0, .72, .06], pel=[0, .30, 0], WL=[-.02, .70, -.76], head=[0, .42])], [T(85, 18.3), dict(tor=[-.02, .66, 0], hip=[0, .70, .12], WL=[-.02, .82, -.66], head=[0, .34])],
   [T(85, 18.7), dict(tor=[0, .44, 0], hip=[0, .74, .14], WL=[-.02, .94, -.60], head=[0, .22])], [T(85, 19.1), dict(tor=[0, .20, 0], hip=[0, .79, .10], pel=[0, .15, 0], WL=[-.04, 1.04, -.54], head=[0, .12])], [T(85, 19.6), dict(tor=[0, .12, 0], hip=[0, .82, .02], WL=[-.06, 1.06, -.52], head=[0, .06])],
   [T(85, 20.0), dict(WL=[-.12, 1.22, -.56], tor=[-.05, .16, 0])], [T(85, 20.25), dict(WL=[-.12, 1.12, -.60])], [T(85, 20.5), dict(WL=[-.12, 1.22, -.55])], [T(85, 21.0), dict(HL=[-.29, -.48, -.12], tor=[0, .10, 0], pel=[0, .1, 0], hip=[0, .82, 0], head=[.20, .04])]]),
 'carponi': dict(name='Colpito, carponi senza casco fra le mani', loop=T(45, 34), close=.9, base=dict(C, stick='R', g=.14, toe=[-1, 0, -.3], pel=[0, 1.05, 0], hip=[0, .40, .12], tor=[0, 1.42, 0], kL=[-.1, -1, -.3], kR=[.1, -1, -.3], aL=[-.16, .02, .50], aR=[.16, .02, .50], fL=[.1, -2.1, 0], fR=[-.1, -2.1, 0], eL=[-.7, .3, .7], eR=[.7, .3, .7], WL=[-.20, .07, -.60], WR=[.24, .07, -.52], dir=[.30, -.04, -.95], head=[0, 1.45]), keys=[
   [T(45, 33), dict()], [T(45, 34), dict(tor=[.03, 1.48, .02], WL=[-.14, .07, -.56], head=[.10, 1.60])], [T(45, 35.2), dict(tor=[-.03, 1.40, -.02], head=[-.10, 1.50])], [T(45, 36.4), dict(tor=[0, 1.50, 0], hip=[0, .39, .14], head=[0, 1.70])], [T(45, 37.6), dict(tor=[.02, 1.42, 0], hip=[0, .40, .12], head=[.08, 1.52])]]),
 # ------------------------------------------------------------------ esultanze
 'steccaalta1': dict(name='Stecca al cielo con un braccio solo', v=.5, loop=T(47, 7.6), close=.5, base=dict(IN, g=.34, eR=[.8, -.4, .3], eL=[-.8, -.3, .4], toe=[-.6, 0, -1]), keys=[
   [T(47, 6.6), dict(tor=[0, .24, 0], hip=[0, .79, 0], HR=[.34, -.20, -.30], dir=[.30, -.20, -.93])], [T(47, 7.0), dict(HR=[.32, .40, -.18], dir=[.05, -.98, .10], tor=[.05, .06, .05], hip=[.01, .82, 0], head=[.10, -.06])], [T(47, 7.6), dict(HR=[.30, .54, -.06], tor=[.08, .02, .10], aL=[-.15, 0, -.06], aR=[.15, .02, .08], head=[.15, -.10], dir=[.02, -.99, .06])],
   [T(47, 8.1), dict(HR=[.32, .50, -.10], tor=[.02, .04, .08], hip=[-.01, .81, 0], head=[.30, -.06])], [T(47, 8.6), dict(HR=[.31, .55, -.04], hip=[.01, .83, 0], tor=[.08, .0, .11], head=[.40, -.04])], [T(47, 9.2), dict(HR=[.36, .44, -.14], head=[.20, -.02], hip=[0, .815, 0])]]),
 'bracciaaperte': dict(name='Braccia aperte, aspetta i compagni', v=.45, loop=T(62, 53.4), close=.5, base=dict(IN, g=.56, toe=[0, .8, -.4], eL=[-.6, -.9, .2], eR=[.6, -.9, .2]), keys=[
   [T(62, 52.0), dict(tor=[0, .14, 0], HR=[.36, -.30, -.26], dir=[.30, -.60, -.74])], [T(62, 52.6), dict(HL=[-.50, -.16, -.24], HR=[.50, -.14, -.24], dir=[.10, -.95, -.28], head=[.05, .0])], [T(62, 53.0), dict(HL=[-.60, .02, -.14], HR=[.58, .02, -.14], dir=[-.08, -.98, -.10], tor=[.05, .02, 0], hip=[0, .83, 0])],
   [T(62, 53.4), dict(HL=[-.62, .06, -.08], HR=[.60, .06, -.08], tor=[.08, -.04, 0], head=[.12, -.08])], [T(62, 53.8), dict(HL=[-.60, -.02, -.16], HR=[.60, .10, -.10], tor=[-.02, .02, .03], hip=[.015, .81, 0], head=[-.10, -.04])], [T(62, 54.3), dict(HL=[-.62, .10, -.10], HR=[.58, .0, -.14], tor=[.06, -.02, -.03], hip=[-.01, .83, 0])]]),
 # ------------------------------------------------------------------ in gioco
 # si butta sulla linea del passaggio o del tiro e scivola di pancia, stecca distesa davanti
 'scivola': dict(name='Si butta e scivola a bloccare', v=.9, base=dict(C, stick='R', floor=1, fl=1, g=.05, toe=[-1, .1, 0], eL=[-.9, .2, .3], eR=[.9, .2, .3], kL=[-.2, -.6, -.9], kR=[.2, -.6, -.9]), keys=[
   [T(40, 3.92), dict(pel=[0, .35, 0], hip=[0, .66, 0], tor=[.05, .80, 0], aL=[-.20, 0, -.10], aR=[.22, 0, .22], fR=[-.3, -.2, 0], kL=[-.2, .3, -1], kR=[.2, .2, -1], HL=[-.28, -.30, -.30], HR=[.26, -.16, -.44], dir=[.10, -.50, -.86], head=[0, .10])],
   [T(40, 4.08), dict(pel=[0, .70, -.04], hip=[0, .44, -.06], tor=[.05, 1.12, 0], aL=[-.18, .02, .30], fL=[.1, -.9, 0], aR=[.22, .06, .46], fR=[-.3, -1.2, 0], kL=[-.2, -.5, -.9], kR=[.2, -.6, -.8], WL=[-.32, .22, -.72], WR=[.24, .26, -1.04], dir=[.06, -.22, -.97], head=[0, .10])],
   [T(40, 4.24), dict(pel=[0, 1.25, -.04], hip=[0, .20, -.06], tor=[.04, 1.45, 0], aL=[-.18, .04, .62], fL=[.1, -1.7, 0], aR=[.20, .08, .66], fR=[-.2, -1.8, 0], kL=[-.1, -1, -.2], kR=[.1, -1, -.2], WL=[-.34, .07, -.92], WR=[.22, .08, -1.24], head=[0, .55])],
   [T(40, 4.42), dict(pel=[0, 1.48, 0], hip=[0, .145, -.06], tor=[.04, 1.50, 0], aL=[-.20, .05, .72], aR=[.22, .05, .74], WL=[-.32, .06, -1.02], WR=[.22, .06, -1.30], head=[0, .75])],
   [T(40, 4.8), dict(aL=[-.24, .10, .70], head=[.10, .80])], [T(40, 5.2), dict(aL=[-.20, .05, .72], head=[.20, .85])]]),
 # un ginocchio a terra e stecca distesa a chiudere la corsia
 'ginocchio': dict(name='Ginocchio a terra, stecca distesa sulla corsia', v=.5, base=dict(C, stick='R', floor=1, fl=1, g=.05, toe=[-1, .1, 0], eL=[-.8, .1, .5], eR=[.9, .1, .3], kL=[-.2, -.7, -.8], kR=[.35, .6, -.9]), keys=[
   [T(82, 7.30), dict(hip=[0, .70, 0], pel=[0, .30, 0], tor=[0, .66, 0], aL=[-.20, 0, .02], aR=[.22, 0, .02], kL=[-.2, .2, -1], HL=[-.28, -.36, -.28], HR=[.28, -.20, -.40], dir=[.05, -.50, -.86], head=[0, .06])],
   [T(82, 7.46), dict(hip=[-.02, .46, 0], pel=[0, .42, 0], tor=[.05, .86, .06], aL=[-.24, .02, .38], fL=[.2, -1.3, 0], kL=[-.2, -.9, -.5], aR=[.24, 0, -.20], fR=[-.2, 0, 0], WR=[.30, .34, -.86], dir=[-.10, -.26, -.96], head=[0, .10])],
   [T(82, 7.62), dict(hip=[-.02, .37, 0], tor=[.05, 1.00, .08], aL=[-.26, .03, .50], fL=[.2, -1.7, 0], WL=[-.38, .10, -.42], WR=[.32, .18, -.96], dir=[-.24, -.14, -.96])], [T(82, 7.86), dict(dir=[.20, -.14, -.97], WR=[.40, .17, -.92], tor=[-.08, .98, .02])], [T(82, 8.10), dict(dir=[-.10, -.14, -.98], WR=[.32, .18, -.95])],
   [T(82, 8.34), dict(hip=[0, .52, .02], pel=[0, .45, 0], tor=[0, .84, 0], aL=[-.22, 0, .22], fL=[.15, -.7, 0], kL=[-.25, .1, -1], WL=[-.22, .54, -.40], WR=[.32, .44, -.70], dir=[.10, -.44, -.89])], [T(82, 8.60), dict(hip=[0, .72, 0], pel=[0, .25, 0], tor=[0, .50, 0], aL=[-.18, 0, 0], fL=[.1, 0, 0], kL=[-.2, .3, -1], aR=[.20, 0, .06], HL=[-.28, -.42, -.24], HR=[.28, -.34, -.30], dir=[.10, -.70, -.70], head=[0, .05])]]),
 # tiro secco dal punto, pala già a terra dietro al disco: nessun caricamento (gol in superiorità, 43:15)
 'secco': dict(name='Tiro secco di prima dal punto', rate=1, hit=T(43, 15.66), aim=.10, speed=29, up=2.0, v=.2, base=dict(DUE, hip=[0, .76, 0], g2=.50), keys=[
   [T(43, 15.36), dict(pel=[-.15, .2, 0], tor=[-.30, .40, .06], aL=[-.22, 0, -.06], aR=[.24, 0, .06], fL=[.15, 0, 0], fR=[-.4, 0, 0], HL=[-.08, -.42, -.30], dir=[.56, -.74, -.38], head=[.05, .06])], [T(43, 15.50), dict(tor=[-.42, .42, .10], dir=[.72, -.64, -.20], hip=[.03, .75, .03])], [T(43, 15.58), dict(tor=[-.34, .46, .08], dir=[.62, -.72, -.32])],
   [T(43, 15.66), dict(tor=[-.02, .54, .02], dir=[.30, -.72, -.62], hip=[-.02, .75, -.03], aR=[.24, .02, .14], fR=[-.4, -.2, 0])], [T(43, 15.74), dict(tor=[.28, .50, -.02], dir=[-.06, -.34, -.94], fl=0, HL=[-.22, -.32, -.26], fR=[-.4, -.5, 0], aR=[.24, .06, .20])], [T(43, 15.84), dict(tor=[.46, .40, 0], dir=[-.24, -.02, -.97], HL=[-.28, -.26, -.20])],
   [T(43, 15.98), dict(tor=[.40, .28, 0], dir=[-.14, -.10, -.98], HL=[-.24, -.26, -.26])], [T(43, 16.16), dict(tor=[.14, .32, 0], dir=[.16, -.66, -.73], fl=.6, HL=[-.14, -.38, -.28], fR=[-.2, 0, 0], aR=[.18, 0, .06], hip=[0, .78, 0])], [T(43, 16.36), dict(tor=[0, .34, 0], dir=[.32, -.76, -.56], fl=1)]]),
 # trascina largo il disco da un lato all'altro davanti alla porta e lo appoggia di rovescio (gol 47:02-47:05)
 'largo': dict(name='Trascina largo il disco e chiude di rovescio', rate=1, hit=T(47, 5.26), aim=.35, speed=14, up=2.4, v=.6, base=dict(DUE, hip=[0, .68, 0], g2=.44, fL=[.25, 0, 0], fR=[-.25, 0, 0], kL=[-.35, .3, -1], kR=[.35, .3, -1]), keys=[
   [T(47, 4.60), dict(pel=[-.1, .25, 0], tor=[-.20, .74, .06], aL=[-.28, 0, -.04], aR=[.34, 0, .10], HL=[-.14, -.38, -.32], dir=[.70, -.58, -.38])], [T(47, 4.78), dict(tor=[-.30, .78, .12], dir=[.86, -.48, -.14], aR=[.40, 0, .04], hip=[.05, .65, 0])], [T(47, 4.92), dict(tor=[-.02, .66, .02], dir=[.40, -.70, -.58], hip=[0, .67, 0], HL=[-.24, -.26, -.36])],
   [T(47, 5.06), dict(tor=[.34, .56, -.08], dir=[-.30, -.70, -.64], hip=[-.05, .68, 0], HL=[-.18, -.10, -.42], aL=[-.34, 0, 0])], [T(47, 5.16), dict(tor=[.54, .52, -.12], dir=[-.62, -.50, -.60], HL=[-.12, -.14, -.46])], [T(47, 5.26), dict(tor=[.52, .48, -.10], dir=[-.52, -.40, -.75], HL=[-.14, -.14, -.46], fl=.8)], [T(47, 5.36), dict(tor=[.42, .40, -.06], dir=[-.32, -.02, -.94], fl=0, HL=[-.16, -.08, -.44], hip=[-.04, .73, 0])],
   [T(47, 5.56), dict(tor=[.24, .32, 0], dir=[-.12, -.26, -.96], HL=[-.18, -.24, -.36], hip=[0, .76, 0], aL=[-.22, 0, -.02], aR=[.24, 0, .08])], [T(47, 5.80), dict(tor=[.05, .32, 0], dir=[.24, -.74, -.62], fl=1, HL=[-.14, -.38, -.30], hip=[0, .78, 0], aL=[-.17, 0, -.04], aR=[.18, 0, .08])]]),
}
R_ = dict(aL=[-.18, 0, 0], aR=[.18, 0, 0], fL=[.2, 0, 0], fR=[-.2, 0, 0], eL=[-.9, -.4, .3], eR=[.9, -.4, .3], HL=[-.28, -.46, -.12], HR=[.28, -.46, -.12], hip=[0, .83, 0], tor=[0, .08, 0], kL=[-.15, .3, -1], kR=[.15, .3, -1], head=[0, .05])
M.update({
 # ------------------------------------------------------------------ arbitri
 'aprende': dict(name='Arbitro: prende il disco dal portiere', base=R_, keys=[
   [T(33, 34.0), dict(HR=[.20, -.30, -.30])], [T(33, 34.6), dict(HR=[.16, -.16, -.48], tor=[0, .16, 0], head=[0, .18])], [T(33, 35.2), dict(HR=[.10, -.14, -.54], tor=[-.05, .28, 0], hip=[0, .82, 0], head=[-.02, .25])], [T(33, 35.8), dict(HR=[.08, -.16, -.55], tor=[-.05, .34, 0], head=[0, .30])], [T(33, 36.3), dict(HR=[.12, -.24, -.40], tor=[0, .26, 0], head=[.05, .40])],
   [T(33, 36.9), dict(HR=[.10, -.36, -.26], HL=[-.10, -.36, -.27], tor=[0, .24, 0], head=[0, .48])], [T(33, 37.6), dict(HR=[.08, -.38, -.24], HL=[-.08, -.37, -.25], head=[0, .42])], [T(33, 38.4), dict(HR=[.26, -.44, -.14], HL=[-.24, -.42, -.18], tor=[0, .10, 0], head=[.10, .08])]]),
 'atavolo': dict(name='Arbitro: appoggiato alla balaustra del tavolo', loop=T(71, 27), close=1.0, base=dict(R_, hip=[0, .78, .16], pel=[0, .30, 0], aL=[-.24, 0, .08], aR=[.24, 0, .10], eL=[-1, .2, .3], eR=[1, .2, .3]), keys=[
   [T(71, 26), dict(tor=[0, .80, 0], WL=[-.26, 1.10, -.46], WR=[.22, 1.10, -.50], head=[0, .35])], [T(71, 27), dict(tor=[.03, .86, 0], head=[.15, .45])], [T(71, 28.4), dict(tor=[0, .90, 0], WR=[.16, 1.10, -.54], head=[-.10, .62])], [T(71, 30), dict(tor=[-.03, .84, .02], WR=[.24, 1.10, -.48], head=[-.35, .30])], [T(71, 31.6), dict(tor=[.02, .88, 0], WR=[.18, 1.10, -.53], head=[0, .60])]]),
 'afianchi': dict(name='Arbitro: mani sui fianchi, ascolta', loop=T(45, 35), close=.9, base=dict(R_, aL=[-.20, 0, .02], aR=[.20, 0, 0], eL=[-1, 0, .5], eR=[1, 0, .5], HL=[-.22, -.44, -.06], HR=[.22, -.44, -.06]), keys=[
   [T(45, 34), dict(head=[.10, .20])], [T(45, 35), dict(head=[.35, .10], hip=[.012, .83, 0])], [T(45, 36.4), dict(head=[.25, .30], tor=[.05, .10, 0])], [T(45, 37.6), dict(head=[-.15, .16], hip=[-.01, .83, 0])], [T(45, 38.8), dict(head=[-.05, .28], tor=[0, .06, 0])]]),
})
G = {
 # ------------------------------------------------------------------ portiere
 'gkconsegna': dict(name='Si rialza e dà il disco all’arbitro', disco=T(33, 35.6), base=dict(KN2, **E, tor=[0, .40, 0], HL=[-.20, -.30, -.40], HR=[.36, -.44, -.22], dir=[-.12, -.93, -.34], toe=[-1, 0, -.2]), keys=[
   [T(33, 30.2), dict(head=[0, .35])], [T(33, 31.0), dict(FL, hip=[.02, .54, 0], tor=[.05, .34, .04], HL=[-.24, -.34, -.36], head=[.10, .20])], [T(33, 31.6), dict(FL, aR=[.34, .12, .14], kR=[.3, -.2, -1], fR=[-.3, -.6, 0], hip=[0, .74, 0], tor=[0, .28, 0])], [T(33, 32.2), dict(GUP, tor=[.10, .12, 0], hip=[0, .91, 0], HL=[-.36, -.40, -.22], HR=[.40, -.44, -.14], head=[.35, .10])],
   [T(33, 33.2), dict(tor=[.20, .10, 0], head=[.60, .08])], [T(33, 34.2), dict(tor=[.30, .14, 0], HL=[-.42, -.26, -.34], head=[.55, .20])], [T(33, 34.9), dict(tor=[.38, .18, .02], HL=[-.46, -.14, -.42], head=[.50, .26])], [T(33, 35.6), dict(HL=[-.46, -.12, -.44], head=[.45, .30])], [T(33, 36.2), dict(tor=[.25, .14, 0], HL=[-.42, -.34, -.26], head=[.30, .20])], [T(33, 37.2), dict(tor=[0, .08, 0], HL=[-.36, -.46, -.16], head=[-.10, .05])], [T(33, 38.2), dict(head=[-.45, .02])]]),
 'gksistema': dict(name='In piedi al palo, si sistema il guantone', loop=T(24, 20.6), close=.8, base=dict(GUP, **E, tor=[0, .12, 0], hip=[0, .91, 0], HL=[-.36, -.44, -.16], HR=[.38, -.44, -.16], dir=[-.16, -.95, -.26], toe=[-1, 0, -.2]), keys=[
   [T(24, 20.0), dict(head=[.35, .05])], [T(24, 20.6), dict(HL=[-.16, -.30, -.34], HR=[.20, -.30, -.34], tor=[.05, .22, 0], head=[.10, .42], dir=[-.30, -.90, -.30])], [T(24, 21.2), dict(HL=[-.18, -.26, -.34], HR=[.16, -.26, -.36], head=[.05, .50])], [T(24, 21.8), dict(HL=[-.14, -.32, -.34], HR=[.20, -.32, -.34], tor=[-.04, .20, 0], head=[-.05, .44])], [T(24, 22.6), dict(HL=[-.18, -.27, -.35], tor=[.04, .16, 0], head=[.25, .20])], [T(24, 23.4), dict(head=[.60, .05])]]),
 # gioca il disco: passaggio di stecca a un compagno quando nessuno lo attacca
 'gkgioca': dict(name='Il portiere gioca il disco con la stecca', hit=T(84, 7.0), base=dict(GUP, **E, hip=[0, .84, 0], tor=[0, .30, 0], HL=[-.22, -.44, -.30], HR=[.30, -.42, -.28], dir=[.10, -.90, -.42], toe=[-1, 0, -.2], head=[0, .20]), keys=[
   [T(84, 6.4), dict()], [T(84, 6.75), dict(tor=[-.40, .34, .05], HR=[.36, -.40, -.18], HL=[-.06, -.36, -.40], dir=[.42, -.88, -.22], hip=[.03, .82, 0], head=[.05, .22])], [T(84, 7.0), dict(tor=[.05, .38, 0], HR=[.26, -.40, -.34], dir=[.05, -.90, -.44], hip=[0, .81, -.02])], [T(84, 7.2), dict(tor=[.42, .30, -.03], HR=[.12, -.30, -.42], HL=[-.26, -.30, -.32], dir=[-.36, -.72, -.60], head=[.25, .05])], [T(84, 7.5), dict(tor=[.36, .20, 0], HR=[.14, -.32, -.40], dir=[-.30, -.80, -.52], hip=[0, .87, 0])], [T(84, 8.0), dict(tor=[0, .20, 0], HR=[.36, -.42, -.20], HL=[-.36, -.42, -.20], dir=[-.12, -.93, -.34], hip=[0, .90, 0], head=[.10, .02])]]),
}
if __name__ == '__main__':
    root = sys.argv[1]; out = {}; lf = os.path.join(root, 'tools/final_lift.json'); lift = json.load(open(lf)) if os.path.exists(lf) else {}
    for k, m in {**M, **G}.items():
        gk, base = k in G, m['base']; keys = world(m['keys'], base)
        c, miss = build(keys, goalie=gk, base=base, loop=m.get('loop'), close=m.get('close', .4), src=30); c.pop('blade', 0)
        sec = lambda a: round((a-m['keys'][0][0])/30, 4)
        c.update(name=m['name'], src=SRC, v=m.get('v', 0), rate=m.get('rate', 1), sfps=30)
        for a in ('hit', 'disco'):
            if a in m: c[a] = sec(m[a])
        for a in ('aim', 'speed', 'up'):
            if a in m: c[a] = m[a]
        if gk:
            c['goalie'] = 1; d = nz(track(m, 'dir', 30)); z = nz(track(m, 'toe', 30)); z = nz(z-np.sum(z*d, 1)[:, None]*d)
            c['gstick'] = q4(np.stack([np.cross(-d, -z), -d, -z], -1)).round(4).tolist(); c.pop('az', 0); c.pop('x', 0)
            if k in lift: v = lift[k]; c['lift'] = gf(np.interp(np.arange(c['n']), np.arange(len(v))*2, v), 1.0, mode='nearest').round(4).tolist()
        out[k] = c; print(k, c['n'], round((c['n']-1)/c['fps']/c['rate'], 2), 's', miss)
    fn = os.path.join(root, 'src/game/FinalMovesData.js')
    open(fn, 'w', encoding='utf-8', newline='\n').write('// Generato da tools/generate_final_moves.py: pause, esultanze, blocchi e tiri dalla finale di Coppa Italia. Non modificare a mano.\nwindow.HIL_FINAL_MOVES=' + json.dumps(out, separators=(',', ':'), ensure_ascii=False) + ';\n'); print(os.path.getsize(fn)//1024, 'KB')
