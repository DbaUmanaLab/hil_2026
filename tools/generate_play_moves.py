"""Frenate, tiri, passaggi e finte dai video della cartella videos -> src/game/PlayMotionsData.js (nel gioco: src/game/PlayAnimator.js).

Stesso metodo e stesse unità di tools/generate_video_moves.py: pose chiave lette sui fotogrammi, il resto con la cinematica
inversa. Il nostro giocatore tira da destra: chi nel video tira da sinistra è specchiato (mirror). Il disco sta sulla pala
fino al rilascio (tiro schiaffo: fermo nel punto del colpo). rate: velocità di lettura (il tiro schiaffo è ripreso al rallentatore).
Uso (dalla cartella del progetto):  python tools/generate_play_moves.py .
"""
import json, math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from generate_video_moves import build, R3

SH = dict(stick='L', two=1, floor=1, toe='fuori', g=.04, g2=.52, eL=[-.8, -.4, .5], eR=[.7, -.5, .4], fL=[.1, 0, 0], fR=[-.15, 0, 0], kL=[-.15, .3, -1], kR=[.15, .3, -1])
M = {
 'schiaffo': dict(name='Tiro schiaffo', src='shots and dribblings.mp4', fps=30, rate=2.2, hit=29, aim=0, speed=30, up=2.2, v=.45, base=dict(SH, hip=[.02, .74, 0], fl=0, eR=[.3, -.9, .5]), keys=[
   [-34, dict(pel=[-.1, .2, 0], tor=[-.10, .46, .05], aL=[-.13, 0, -.10], aR=[.16, 0, .10], fR=[-.3, 0, 0], HL=[-.10, -.42, -.30], dir=[.50, -.74, -.46], fl=1)],      # il caricamento non è nel video
   [-24, dict(tor=[-.35, .44, .07], dir=[.74, -.62, .10], fl=.7, pel=[-.25, .2, 0])],
   [-13, dict(tor=[-.72, .43, .09], dir=[.92, .10, .40], fl=0, pel=[-.4, .2, 0])],
   [0, dict(pel=[-.5, .2, 0], tor=[-.95, .42, .10], aL=[-.13, 0, -.16], aR=[.16, 0, .10], fL=[-.15, 0, 0], fR=[-.7, 0, 0], HL=[-.05, -.40, -.32], dir=[.42, .85, .32])],
   [4, dict(dir=[.50, .82, .28])],
   [8, dict(dir=[.92, .25, .28], tor=[-.75, .50, .10])],
   [11, dict(dir=[.88, -.45, .12], tor=[-.55, .56, .10])],
   [15, dict(dir=[.55, -.78, -.28], tor=[-.35, .64, .12], fl=.8, hip=[0, .72, -.03])],
   [19, dict(dir=[.48, -.76, -.44], tor=[-.20, .74, .14], fl=1, aR=[.17, 0, .24])],
   [24, dict(dir=[.42, -.74, -.54], tor=[0, .82, .14], aR=[.17, .01, .38], fR=[-.6, -.2, 0])],
   [29, dict(dir=[.32, -.70, -.66], tor=[.18, .86, .12], pel=[-.1, .3, 0], aR=[.17, .02, .48], fR=[-.5, -.4, 0], hip=[-.02, .73, -.08])],
   [33, dict(dir=[.10, -.55, -.83], fl=.2, tor=[.34, .84, .08])],
   [37, dict(dir=[-.10, -.12, -.99], fl=0, tor=[.52, .80, .05], HL=[-.24, -.30, -.24], aR=[.17, .05, .56])],
   [42, dict(dir=[-.28, .28, -.92], tor=[.66, .76, .02], HL=[-.33, -.20, -.12], pel=[.15, .35, 0])],
   [50, dict(dir=[-.32, .50, -.80], tor=[.72, .74, 0], aR=[.17, .06, .60])],
   [60, dict(dir=[-.28, .42, -.86], tor=[.70, .72, 0])],
   [70, dict(dir=[-.10, .02, -.99], tor=[.55, .66, 0], HL=[-.28, -.26, -.18], aR=[.17, .03, .50])],
   [79, dict(dir=[.15, -.45, -.88], tor=[.30, .56, 0], HL=[-.18, -.36, -.28], aR=[.16, 0, .34], fR=[-.3, -.1, 0], pel=[0, .2, 0])]]),
 'polso': dict(name='Tiro di polso', src='wirst shot.mp4', fps=24, rate=1, mirror=1, hit=1197, aim=0, speed=24, up=2, v=.4, base=dict(SH, hip=[0, .79, 0], g2=.46, eL=[-.8, -.2, .5]), keys=[
   [1184, dict(pel=[-.2, .15, 0], tor=[-.25, .42, .06], aL=[-.13, 0, -.10], aR=[.14, 0, .12], fR=[-.35, 0, 0], HL=[-.06, -.44, -.30], dir=[.52, -.78, -.42])],
   [1190, dict(tor=[-.38, .46, .10], dir=[.62, -.76, -.18], hip=[.03, .77, .03])],
   [1194, dict(tor=[-.34, .46, .10], dir=[.60, -.76, -.24])],
   [1196, dict(tor=[-.12, .52, .06], dir=[.42, -.76, -.50], aR=[.15, .02, .28], fR=[-.3, -.4, 0], hip=[0, .77, -.03])],
   [1198, dict(tor=[.14, .60, .02], dir=[.12, -.40, -.90], fl=0, aR=[.16, .07, .46], fR=[-.3, -.8, 0], hip=[-.02, .77, -.08], HL=[-.18, -.36, -.28])],
   [1200, dict(tor=[.32, .64, 0], dir=[-.06, .16, -.98], aR=[.17, .12, .58], fR=[-.3, -1.0, 0], HL=[-.24, -.28, -.24], pel=[.1, .3, 0])],
   [1203, dict(tor=[.34, .60, 0], dir=[-.04, -.06, -.99], aR=[.17, .13, .58])],
   [1206, dict(tor=[.20, .52, 0], dir=[.10, -.42, -.90], aR=[.16, .10, .48], HL=[-.16, -.36, -.28])],
   [1210, dict(tor=[0, .44, .02], dir=[.34, -.70, -.62], fl=.6, aR=[.15, .03, .30], fR=[-.25, -.3, 0], hip=[0, .79, -.03], pel=[0, .15, 0])],
   [1216, dict(tor=[-.15, .40, .04], dir=[.48, -.76, -.44], fl=1, aR=[.14, 0, .10], fR=[-.2, 0, 0], hip=[0, .79, 0], HL=[-.06, -.44, -.30])]]),
 'trascinato': dict(name='Tiro trascinato in corsa', src='shots and dribblings.mp4', fps=30, rate=1, hit=241, aim=0, speed=27, up=2.4, v=.7, base=dict(SH, hip=[0, .70, 0], g2=.50), keys=[
   [217, dict(pel=[-.1, .25, 0], tor=[-.15, .88, .05], aL=[-.13, 0, -.10], aR=[.22, .06, .42], fR=[-.4, -.5, 0], HL=[-.06, -.42, -.30], dir=[.55, -.62, -.56])],
   [222, dict(aL=[-.28, .10, .38], fL=[.4, -.6, 0], aR=[.10, 0, -.12], fR=[-.1, 0, 0], tor=[-.18, .90, .08], dir=[.60, -.60, -.52])],
   [229, dict(aL=[-.32, .01, .24], fL=[.3, 0, 0], aR=[.20, 0, -.08], tor=[-.30, .86, .14], dir=[.72, -.58, -.38], hip=[.04, .68, 0])],
   [235, dict(aL=[-.40, 0, .12], aR=[.36, 0, -.02], fR=[-.3, 0, 0], tor=[-.45, .82, .18], dir=[.84, -.52, -.16], HL=[0, -.42, -.32], hip=[.05, .65, 0])],
   [238, dict(tor=[-.30, .64, .10], dir=[.70, -.64, -.30], hip=[0, .67, 0])],
   [241, dict(tor=[.02, .56, 0], dir=[.36, -.66, -.66], hip=[-.06, .70, 0], aL=[-.36, 0, .06], aR=[.34, 0, .08])],
   [244, dict(tor=[.30, .42, -.05], dir=[.02, -.22, -.97], fl=0, HL=[-.18, -.28, -.32], hip=[-.09, .74, 0], fR=[0, -.2, 0])],
   [248, dict(tor=[.55, .24, -.03], dir=[-.20, .24, -.95], HL=[-.28, -.08, -.26], aL=[-.22, 0, -.04], aR=[.26, .01, .22], hip=[-.05, .80, 0], pel=[.25, .1, 0])],
   [252, dict(tor=[.66, .14, 0], dir=[-.24, .14, -.96], HL=[-.24, -.06, -.36], hip=[-.02, .83, 0], aR=[.22, 0, .18])],
   [256, dict(tor=[.62, .12, 0], dir=[-.20, .04, -.98], HL=[-.20, -.10, -.42], aL=[-.18, 0, -.04])]]),
 'prima': dict(name='Passaggio di prima', src='passing.mp4', fps=30, rate=1, come=[268, 274, -.35], hit=276.5, aim=.45, speed=13, up=0, v=0, base=dict(SH, hip=[0, .74, 0], g2=.46), keys=[
   [264, dict(tor=[-.05, .30, .02], aL=[-.24, 0, 0], aR=[.24, 0, .02], fL=[.3, 0, 0], fR=[-.3, 0, 0], HL=[-.30, -.28, -.30], dir=[.62, -.72, -.32])],
   [270, dict(tor=[-.12, .36, .06], HL=[-.36, -.22, -.30], dir=[.68, -.68, -.28], hip=[.03, .73, 0])],
   [274, dict(tor=[-.12, .46, .08], HL=[-.42, -.12, -.30], dir=[.66, -.72, -.22], hip=[.04, .68, 0], aL=[-.20, 0, 0])],
   [277, dict(tor=[.06, .50, .02], HL=[-.42, -.10, -.32], dir=[.34, -.84, -.42], hip=[0, .65, 0])],
   [280, dict(tor=[.22, .46, -.02], HL=[-.40, -.12, -.32], dir=[.05, -.80, -.60], fl=.7, hip=[-.02, .65, 0])],
   [284, dict(tor=[.16, .42, 0], HL=[-.26, -.26, -.32], dir=[.12, -.86, -.50], fl=1, hip=[0, .66, 0], aL=[-.17, 0, -.02], aR=[.17, 0, .06])],
   [290, dict(tor=[.05, .42, 0], HL=[-.18, -.34, -.32], dir=[.30, -.80, -.52], hip=[0, .69, 0])]]),
 'incorsa': dict(name='Passaggio in corsa', src='passing.mp4', fps=30, rate=1, come=[300, 309, .45], hit=312.5, aim=.15, speed=14, up=0, v=.5, side=3, base=dict(SH, hip=[0, .74, 0], g2=.46), keys=[
   [292, dict(tor=[0, .46, .10], aL=[-.10, 0, .02], aR=[.24, .04, .10], fR=[-.3, 0, 0], HL=[-.16, -.36, -.32], dir=[.24, -.82, -.52])],
   [297, dict(tor=[-.05, .42, .16], aL=[-.26, .02, .12], fL=[.3, -.2, 0], aR=[.12, 0, -.06], hip=[.05, .72, 0], dir=[.36, -.80, -.46])],
   [302, dict(tor=[-.12, .36, .20], aL=[-.38, .05, .16], fL=[.3, -.3, 0], aR=[.06, 0, -.04], hip=[.06, .75, 0], HL=[-.24, -.28, -.32], dir=[.50, -.74, -.42])],
   [309, dict(tor=[-.20, .34, .20], aL=[-.34, .06, .14], HL=[-.32, -.24, -.30], dir=[.66, -.68, -.28])],
   [313, dict(tor=[0, .40, .14], HL=[-.32, -.24, -.32], dir=[.36, -.78, -.50], aL=[-.24, .06, .10])],
   [316, dict(tor=[.14, .44, .08], dir=[.10, -.66, -.74], fl=.4, aL=[-.10, .03, -.02], aR=[.16, 0, .10])],
   [322, dict(tor=[.08, .42, .08], dir=[.20, -.78, -.58], fl=1, HL=[-.18, -.34, -.32], aL=[-.08, 0, -.04], aR=[.28, .04, .20], fR=[-.3, -.3, 0])]]),
 'finta': dict(name='Finta e tiro di rovescio', src='shots and dribblings.mp4', fps=30, rate=1, mirror=1, hit=187, aim=.12, speed=15, up=2.2, v=.55, base=dict(SH, hip=[0, .66, 0], g2=.42, fL=[.25, 0, 0], fR=[-.25, 0, 0], kL=[-.35, .3, -1], kR=[.35, .3, -1]), keys=[
   [165, dict(pel=[0, .25, 0], tor=[0, .84, 0], aL=[-.30, 0, -.05], aR=[.30, 0, .10], HL=[-.16, -.38, -.32], dir=[.30, -.70, -.62])],
   [168, dict(tor=[-.12, .84, .06], dir=[.58, -.66, -.46], HL=[-.18, -.36, -.32])],
   [171, dict(tor=[-.18, .82, .10], dir=[.70, -.66, -.26], HL=[-.22, -.32, -.32], aL=[-.34, 0, 0], aR=[.34, 0, .02])],
   [174, dict(tor=[-.05, .52, .04], dir=[.52, -.74, -.42], HL=[-.40, -.10, -.32], hip=[0, .68, 0])],
   [177, dict(tor=[.12, .44, -.02], dir=[.10, -.84, -.54], HL=[-.34, .06, -.36], hip=[-.02, .70, 0])],
   [180, dict(tor=[.30, .46, -.06], dir=[-.36, -.72, -.60], HL=[-.22, -.02, -.42], hip=[-.04, .69, 0])],
   [184, dict(tor=[.46, .52, -.10], dir=[-.66, -.50, -.56], HL=[-.10, -.18, -.44], hip=[-.06, .67, 0])],
   [187, dict(tor=[.50, .50, -.10], dir=[-.62, -.46, -.64], HL=[-.12, -.16, -.46], fl=.9)],
   [190, dict(tor=[.42, .44, -.06], dir=[-.42, -.18, -.89], fl=0, HL=[-.14, -.12, -.46], hip=[-.04, .70, 0])],
   [195, dict(tor=[.20, .34, 0], dir=[-.16, -.24, -.96], HL=[-.16, -.24, -.38], hip=[0, .75, 0], aL=[-.24, 0, -.04], aR=[.24, 0, .06])],
   [201, dict(tor=[0, .32, 0], dir=[.24, -.74, -.62], fl=1, HL=[-.14, -.38, -.32], hip=[0, .78, 0], aL=[-.16, 0, -.04], aR=[.17, 0, .08], pel=[0, .15, 0])]]),
 'conduzione': dict(name='Conduzione bassa', src='shots and dribblings.mp4', fps=30, rate=1, mirror=1, loop=108, close=.4, v=.75, base=dict(SH, hip=[0, .64, 0], g2=.44), keys=[
   [108, dict(pel=[0, .25, 0], tor=[-.05, .56, .02], aL=[-.18, 0, -.06], aR=[.26, .03, .24], fR=[-.4, -.2, 0], HL=[-.16, -.36, -.34], dir=[.34, -.66, -.66])],
   [114, dict(tor=[-.14, .58, .06], dir=[.62, -.58, -.52], aR=[.18, 0, .06], fR=[-.2, 0, 0], hip=[.03, .62, 0])],
   [120, dict(tor=[-.20, .58, .08], dir=[.72, -.52, -.46], aL=[-.24, .03, .16], fL=[.35, -.2, 0], aR=[.15, 0, -.08])],
   [126, dict(tor=[-.10, .58, .04], dir=[.52, -.60, -.60], HL=[-.18, -.36, -.34])],
   [131, dict(tor=[.08, .58, -.02], dir=[.12, -.64, -.75], aL=[-.18, 0, 0], fL=[.1, 0, 0], hip=[0, .62, 0], HL=[-.20, -.32, -.38])],
   [136, dict(tor=[.12, .57, -.03], dir=[-.02, -.66, -.75], aL=[-.16, 0, -.08], aR=[.20, .01, .14])]]),
 'riparti': dict(name='Frenata e ripartenza', src='stops.mp4', fps=24, rate=1, mirror=1, stop=1, base=dict(stick='L', floor=1, toe='fuori', g=.05, hip=[0, .74, 0], eL=[-.9, -.2, .4], eR=[.5, -.6, .8], kL=[-.1, .3, -1], kR=[.1, .3, -1]), keys=[
   [666, dict(tor=[0, .58, 0], aL=[-.10, 0, -.12], aR=[.16, .12, .46], fR=[-.3, -.9, 0], HL=[-.22, -.50, -.24], HR=[.24, -.38, -.34], dir=[-.30, -.80, -.30], yaw=0)],
   [670, dict(tor=[0, .52, 0], aR=[.14, .04, .22], fR=[-.2, -.3, 0], HL=[-.30, -.50, -.14], dir=[-.60, -.76, 0], hip=[0, .77, 0], yaw=.08)],
   [674, dict(tor=[-.05, .42, 0], aL=[-.10, 0, -.04], aR=[.12, 0, .02], fR=[0, 0, 0], HL=[-.38, -.44, -.08], dir=[-.76, -.64, .10], hip=[0, .78, 0], yaw=.38)],
   [677, dict(tor=[-.10, .42, .06], aL=[-.09, 0, -.02], aR=[.18, 0, -.06], hip=[-.02, .73, 0], yaw=.95)],
   [681, dict(tor=[-.12, .46, .14], aL=[-.08, 0, 0], aR=[.34, 0, -.08], HL=[-.44, -.34, -.10], HR=[.20, -.38, -.32], dir=[-.86, -.50, .02], hip=[-.04, .60, 0], yaw=1.42)],
   [686, dict(tor=[-.12, .50, .20], aL=[-.08, 0, .02], aR=[.50, 0, -.08], HL=[-.46, -.30, -.08], HR=[.28, -.32, -.32], hip=[-.05, .52, 0], yaw=1.52)],
   [690, dict(tor=[-.08, .44, .20], aR=[.56, 0, -.06], HR=[.36, -.28, -.28], hip=[-.07, .62, 0], yaw=1.55)],
   [694, dict(tor=[.02, .34, .06], aR=[.56, .01, .02], HL=[-.48, -.22, -.10], HR=[.48, -.12, -.16], hip=[-.14, .71, 0], yaw=1.72)],
   [698, dict(tor=[.10, .40, -.12], aL=[-.26, .07, -.14], fL=[.2, .2, 0], aR=[.42, .02, .18], fR=[-.3, -.4, 0], HR=[.48, -.16, -.06], hip=[-.10, .74, -.04], yaw=2.15)],
   [702, dict(tor=[.05, .48, -.06], aL=[-.14, 0, -.12], fL=[.1, 0, 0], aR=[.22, .14, .48], fR=[-.3, -1.0, 0], HL=[-.36, -.40, -.18], HR=[.38, -.40, .02], dir=[-.60, -.72, -.10], hip=[0, .73, 0], yaw=2.68)],
   [706, dict(tor=[0, .50, 0], aL=[-.12, 0, .02], aR=[.14, .05, .08], fR=[-.1, -.2, 0], HR=[.16, -.40, -.34], hip=[0, .73, 0], yaw=3.0)],
   [712, dict(tor=[0, .34, 0], aL=[-.13, 0, .12], fL=[.2, -.1, 0], aR=[.13, 0, -.10], fR=[0, 0, 0], HL=[-.28, -.46, -.22], HR=[.18, -.32, -.36], dir=[-.30, -.80, -.36], hip=[0, .79, 0], yaw=math.pi)]]),
}
# ingaggio: schiena quasi orizzontale verso l'avversario, petto ruotato di lato. b(piega, rotazione attorno alla schiena, mano alta
# nel mondo rispetto al centro spalle, ...) la traduce nei campi di build
def b(lean, roll, H=None, **k):
    Q = R3.from_euler('X', -lean)*R3.from_euler('Y', roll); y, x, z = Q.as_euler('YXZ'); k['tor'] = [round(float(v), 4) for v in (y, -x, -z)]
    if H: k['HL'] = [round(float(v), 4) for v in Q.inv().apply(H)]
    return k
CE = dict(SH, pel=[.10, .35, 0], hip=[0, .68, .06], aL=[-.22, 0, -.12], fL=[.15, 0, 0], aR=[.30, 0, .18], fR=[-.5, 0, 0], kL=[-.3, .3, -1], kR=[.4, .3, -1], eL=[-.8, .5, .5], eR=[.6, -.3, .6], head=[0, .55])
PRONTO = b(1.08, .75, [-.30, -.12, .10], g=.18, g2=.80, dir=[.35, -.8, -.42], fl=1)
M.update({
 'centro': dict(name="Si mette all'ingaggio", src='face off.mp4', fps=30, rate=1, mirror=1, v=0, nodisco=1, base=dict(CE, eL=[-.8, -.5, .4]), keys=[
   [0, b(.62, .0, [-.24, -.50, -.02], g=.06, g2=.46, dir=[.90, -.38, -.20], fl=0, hip=[0, .77, .03], head=[0, .30], aL=[-.18, 0, -.06], aR=[.22, 0, .14])],
   [10, b(.80, .05, [-.24, -.50, .02], hip=[0, .74, .05])],
   [18, b(.98, .25, [-.26, -.32, .12], dir=[.55, -.62, -.55], fl=.5, g=.08, g2=.60, hip=[0, .71, .06], head=[0, .5], aL=[-.22, 0, -.12], aR=[.30, 0, .18])],
   [22, dict()], [24, b(1.04, .35, [-.27, -.24, .14], eL=[-.8, -.3, .45], dir=[.40, -.7, -.60], fl=1, g=.12, g2=.68)],
   [30, b(1.06, .65, [-.28, -.12, .02], dir=[.35, -.8, -.42], g=.16, g2=.78, hip=[0, .69, .06])],
   [36, b(1.06, .75, [-.28, -.10, -.06], eL=[-.8, .5, .5], dir=[.34, -.9, -.10], g=.18, g2=.82)],
   [44, b(1.04, .50, [-.26, -.24, .18], dir=[.25, -.7, -.60], g=.10, g2=.62)],
   [52, b(1.04, .45, [-.26, -.26, .18], dir=[.20, -.7, -.65], g=.08, g2=.56)],
   [58, b(1.05, .60, [-.28, -.18, .14], g=.14, g2=.70, dir=[.30, -.8, -.50])],
   [64, PRONTO]]),
 'ingaggio': dict(name='Ingaggio, giocato in avanti', src='face off.mp4', fps=30, rate=1, mirror=1, cade=1, hit=89.5, aim=.35, speed=9, up=0, v=0, base=CE, keys=[
   [62, PRONTO], [72, dict(hip=[0, .67, .06])],
   [76, b(1.09, .75, [-.29, -.14, .06], dir=[.32, -.8, -.46], g2=.76)],
   [80, b(1.10, .90, [-.27, -.02, -.10], g=.22, g2=.86, dir=[.34, -.95, -.04])],
   [83, b(1.12, .92, [-.27, -.04, -.12], dir=[.32, -.95, .10])],
   [86, b(1.12, .85, [-.28, -.10, .06], g=.16, g2=.78, dir=[.34, -.85, -.22])],
   [90, b(1.12, .70, [-.27, -.18, .08], g=.12, g2=.66, dir=[.18, -.7, -.62], hip=[0, .67, .02])],
   [94, b(1.10, .72, [-.28, -.15, .02], dir=[.22, -.8, -.52])],
   [100, {**PRONTO, 'hip': [0, .68, .06]}]]),
 'ingaggiodietro': dict(name="Ingaggio, vinto all'indietro", src='face off.mp4', fps=30, rate=1, mirror=1, cade=1, hit=265, aim=2.9, speed=10, up=0, v=0, base=dict(CE, hip=[0, .72, .06], aL=[-.22, 0, -.16], aR=[.32, 0, .22], kL=[-.2, .3, -1]), keys=[
   [246, b(1.20, .80, [-.30, -.02, .16], g=.26, g2=.94, dir=[.36, -.8, -.40], fl=1)], [257, dict(hip=[0, .71, .06])],
   [261, b(1.20, .75, [-.28, -.08, .06], g=.18, g2=.84, dir=[.26, -.8, -.56], hip=[0, .70, .02])],
   [264, b(1.18, .78, [-.27, -.09, .0], dir=[.28, -.85, -.42])],
   [267, b(1.18, .82, [-.27, -.05, .02], g=.20, g2=.86, dir=[.32, -.95, -.02], hip=[0, .70, .05])],
   [270, b(1.16, .80, [-.27, -.04, .10], g=.20, dir=[.34, -.95, .12], hip=[0, .70, .07])],
   [274, b(1.10, .72, [-.27, -.10, .22], g=.16, g2=.78, dir=[.30, -.85, -.22])],
   [279, b(.95, .50, [-.25, -.28, .16], eL=[-.8, 0, .5], g=.10, g2=.60, dir=[.14, -.7, -.62], head=[0, .35])],
   [284, b(.68, .15, [-.22, -.42, .02], eL=[-.8, -.5, .4], g=.06, g2=.50, dir=[.05, -.7, -.66], hip=[-.02, .75, .02], head=[0, .10], aR=[.32, .02, .30], fR=[-.5, -.2, 0], pel=[.05, .25, 0])],
   [290, b(.34, -.05, [-.18, -.48, -.14], hip=[-.05, .82, -.02], aL=[-.13, 0, -.06], aR=[.24, .12, .42], fR=[-.3, -.7, 0], pel=[0, .15, 0], head=[0, 0])],
   [295, b(.30, -.05, [-.17, -.48, -.16], aR=[.18, .06, .20], fR=[-.2, -.3, 0], hip=[-.03, .81, 0])]]),
})
REF = dict(hip=[0, .83, 0], fL=[.25, 0, 0], fR=[-.25, 0, 0], aL=[-.18, 0, 0], aR=[.18, 0, 0], eL=[-1, -.2, .4], eR=[1, -.2, .4])
SU, FIANCO = [.36, .50, -.04], [-.27, -.47, -.10]             # mano destra in alto, mano sinistra sul fianco
R = {                                                         # referee.mp4, 60 fotogrammi al secondo
 'chinato': dict(name='Chinato, poi braccio alzato', v=.12, base=REF, keys=[
   [48, dict(tor=[0, .40, 0], HL=[-.26, -.46, -.20], HR=[.26, -.42, -.24], hip=[0, .78, 0])],
   [64, dict(tor=[.05, .72, .05], HL=[-.26, -.44, -.36], HR=[.26, -.44, -.36], hip=[0, .72, .06], aL=[-.24, 0, 0], aR=[.24, 0, 0])],
   [80, dict(tor=[0, .82, 0], hip=[0, .70, .08], aL=[-.27, 0, 0], aR=[.27, 0, 0], head=[0, .05])], [98, dict()],
   [106, dict(tor=[0, .40, 0], HR=[.46, .06, -.30], HL=[-.27, -.46, -.20], hip=[0, .77, .03])], [114, dict(tor=[-.05, .08, 0], HR=SU, HL=FIANCO, hip=[0, .81, 0], aL=[-.26, 0, 0], aR=[.26, 0, 0])],
   [150, dict(tor=[-.08, .04, .03])], [190, dict(tor=[-.05, .05, 0])]]),
 'indica': dict(name='Indica di lato', v=0, base=REF, keys=[
   [200, dict(tor=[-.05, .05, 0], HR=SU, HL=FIANCO)], [212, dict(HR=[.56, .30, -.20], tor=[-.15, .06, 0], head=[-.4, .05])],
   [224, dict(HR=[.82, .06, -.14], tor=[-.22, .06, .04], head=[-.8, .05])], [240, dict(HR=[.84, .01, -.16])], [250, dict(HR=[.70, -.06, -.22])], [258, dict(HR=[.84, .03, -.16])], [272, dict(head=[-.5, .05])]]),
 'nullo': dict(name='Niente di fatto', v=0, base=REF, keys=[
   [344, dict(tor=[0, .06, 0], HR=[.34, -.08, -.36], HL=[-.28, -.30, -.28])], [356, dict(HR=[.16, -.10, -.42], HL=[-.16, -.12, -.42])], [366, dict(HR=[.12, -.08, -.44], HL=[-.12, -.08, -.44], tor=[0, .10, 0])],
   [380, dict(HR=[.52, -.02, -.36], HL=[-.52, -.02, -.36])], [392, dict(HR=[.80, .02, -.18], HL=[-.80, .02, -.18], tor=[0, .03, 0])], [404, dict(HR=[.76, .0, -.24], HL=[-.76, 0, -.24])], [416, dict(HR=[.80, .03, -.18], HL=[-.80, .03, -.18])]]),
 'penalita': dict(name='Mani sui fianchi, chiama la penalità', v=0, base=dict(REF, eR=[.5, -.6, .8]), keys=[
   [424, dict(tor=[0, .06, 0], HR=[.27, -.47, -.10], HL=FIANCO, aL=[-.20, 0, -.06], aR=[.24, 0, .04])], [438, dict(tor=[.12, .10, -.04], HR=[.36, -.40, -.18])], [450, dict(HR=[.62, -.04, -.22], tor=[.06, .06, -.04])],
   [462, dict(HR=[.34, .50, -.06], tor=[.10, .03, -.08], hip=[-.03, .82, 0])], [476, dict(tor=[.14, 0, -.10])], [490, dict(tor=[.10, .03, -.08])]]),
 'due': dict(name='Due minuti', v=0, base=REF, keys=[
   [496, dict(tor=[.06, .04, -.04], HR=[.36, .49, -.04], HL=[-.26, -.40, -.18])], [512, dict(HL=[-.40, -.12, -.36], tor=[0, .04, 0])], [524, dict(HL=[-.52, .12, -.24], eL=[-.6, -1, .1])], [536, dict(HL=[-.54, .10, -.26])], [548, dict(HL=[-.52, .14, -.24])], [560, dict()]]),
 'bastone': dict(name='Colpo di bastone', v=0, base=dict(REF, head=[.15, .25]), keys=[
   [580, dict(tor=[0, .10, 0], HR=[.30, -.20, -.34], HL=[-.16, -.16, -.36])], [596, dict(tor=[.05, .18, -.05], HR=[.20, -.44, -.30], HL=[-.36, .36, -.24], eL=[-1, .1, .2])], [610, dict(tor=[.12, .26, -.05], HL=[-.14, .06, -.44])],
   [620, dict(HL=[.10, -.30, -.40], tor=[.10, .32, -.04])], [630, dict(HL=[-.04, -.14, -.46])], [640, dict(HL=[.12, -.31, -.38])], [648, dict(HL=[-.02, -.16, -.45])], [656, dict(HL=[.12, -.31, -.38])]]),
 'ingaggio': dict(name='Ingaggio, lascia il disco', v=0, base=dict(REF, head=[0, .35]), keys=[
   [660, dict(tor=[0, .45, 0], aL=[-.26, 0, .02], aR=[.28, 0, 0], hip=[0, .76, .05], HR=[.16, -.46, -.34], HL=[-.26, -.40, -.24])], [672, dict(tor=[-.05, .80, .04], hip=[0, .71, .08], HR=[.10, -.44, -.40], HL=[-.26, -.40, -.30], aL=[-.32, 0, .02], aR=[.32, 0, 0])],
   [690, dict(HL=[-.08, -.36, -.30], tor=[-.05, .84, .05])], [706, dict(HR=[.10, -.48, -.38], tor=[-.05, .92, .04], hip=[0, .69, .10], HL=[.0, -.30, -.30])],
   [712, dict(HR=[.18, -.38, -.40])], [724, dict(tor=[0, .50, 0], hip=[0, .77, .04], HR=[.26, -.44, -.22], HL=[-.14, -.24, -.32], head=[0, .15])]]),
 'fischio': dict(name='Fischia e indica', v=0, base=dict(REF, eL=[-.7, -1, .1], eR=[.5, -.6, .8]), keys=[
   [724, dict(tor=[0, .36, 0], hip=[0, .80, .02], HR=[.28, -.48, -.16], HL=[-.14, -.20, -.34], aL=[-.26, 0, 0], aR=[.26, 0, 0])], [736, dict(tor=[0, .14, 0], HL=[-.05, .07, -.27], hip=[0, .82, 0])], [762, dict(tor=[-.05, .08, 0])],
   [770, dict(HL=[-.10, -.06, -.36], HR=[.52, -.20, -.22])], [780, dict(HR=[.78, .26, -.14], HL=[-.16, -.28, -.32], tor=[-.10, .04, 0], head=[-.6, .02])], [792, dict(HR=[.76, .32, -.12], HL=[-.28, -.52, -.10], eL=[-1, -.2, .4], head=[-.8, .02])], [806, dict(HR=[.78, .28, -.14])]]),
}
# segnali dei falli che nel video non ci sono, dal regolamento World Skate (allegato B, Penalty Signals). Il fischietto sta nella destra
SEGNALI = {
 'ostruzione': dict(name='Ostruzione', v=0, base=dict(REF, eL=[-.9, -.4, .1], eR=[.9, -.4, .1]), keys=[          # braccia incrociate davanti, pugni chiusi
   [0, dict(tor=[0, .06, 0], HR=[.34, -.34, -.24], HL=[-.34, -.34, -.24])], [14, dict(HR=[.10, -.10, -.42], HL=[-.10, -.12, -.36])], [26, dict(HR=[-.13, -.02, -.38], HL=[.13, -.04, -.30], tor=[0, .10, 0])], [34, dict(HR=[-.12, -.03, -.37], HL=[.12, -.05, -.29])], [84, dict(tor=[.04, .06, 0])]]),
 'carica': dict(name='Carica col corpo', v=0, base=REF, keys=[                                                  # mano libera sulla spalla, poi aperta di lato
   [0, dict(tor=[0, .06, 0], HR=[.27, -.47, -.10], HL=[-.30, -.34, -.24])], [20, dict(HL=[-.24, .02, -.24], eL=[-.8, -.6, -.1])], [30, dict(HL=[-.22, .04, -.18])], [42, dict(HL=[-.22, .04, -.18])], [58, dict(HL=[-.62, .06, -.26], eL=[-.7, -.7, .2], tor=[.06, .04, 0])], [66, dict(HL=[-.84, .03, -.12])], [96, dict(HL=[-.84, .02, -.12])]]),
 'trattenuta': dict(name='Trattenuta', v=0, base=dict(REF, eL=[-.9, -.5, .1], eR=[.9, -.5, .1]), keys=[            # una mano afferra il polso dell'altra, davanti al corpo
   [0, dict(tor=[0, .06, 0], HR=[.32, -.36, -.26], HL=[-.30, -.38, -.22])], [16, dict(HR=[.12, -.10, -.46], HL=[-.14, -.18, -.44])], [26, dict(HR=[-.02, -.06, -.50], HL=[.05, -.12, -.455], tor=[0, .10, 0])], [40, dict(HR=[-.02, -.10, -.47], HL=[.05, -.16, -.425])], [52, dict(HR=[-.02, -.06, -.50], HL=[.05, -.12, -.455])], [84, dict()]]),
}
def specchia(d):                                              # la stessa posa con destra e sinistra scambiate
    o = {}
    for k, v in d.items():
        if k in ('pel', 'tor'): o[k] = [-v[0], v[1], -v[2]]
        elif k == 'hip': o[k] = [-v[0], *v[1:]]
        else: o[k[:-1]+('R' if k[-1] == 'L' else 'L')] = [-v[0], v[1], -v[2]] if k[0] == 'f' else [-v[0], *v[1:]]
    return o
# il video mostra una sola spinta (fotogrammi 0-36): l'altra gamba fa la stessa, specchiata, 48 fotogrammi dopo
PASSO = [
   [0, dict(hip=[.02, .73, 0], tor=[.05, .86, .04], aL=[-.10, 0, -.12], fL=[.05, 0, 0], aR=[.34, 0, .42], fR=[-.4, -.5, 0], HL=[-.12, -.44, -.30], HR=[.10, -.30, -.42])],
   [12, dict(hip=[-.02, .74, 0], tor=[-.08, .82, .05], aL=[-.10, 0, -.08], fL=[.05, 0, 0], aR=[.31, .13, .46], fR=[-.3, -.8, 0], HL=[-.16, -.52, -.20], HR=[.24, -.46, -.04])],
   [24, dict(hip=[-.04, .77, 0], tor=[-.20, .68, .04], aL=[-.10, 0, 0], fL=[.05, 0, 0], aR=[.20, .12, .24], fR=[-.1, -.4, 0], HL=[-.16, -.30, -.34], HR=[.36, -.40, .22])],
   [36, dict(hip=[-.02, .77, 0], tor=[-.16, .66, .02], aL=[-.13, 0, .12], fL=[.15, 0, 0], aR=[.13, .05, -.04], fR=[0, 0, 0], HL=[-.18, -.32, -.32], HR=[.32, -.46, .12])]]
R = {'pattinata': dict(name='Pattinata dal video', v=.6, loop=0, close=.2, half=48, base=REF, keys=PASSO+[[f+48, specchia(d)] for f, d in PASSO]), **R}
if __name__ == '__main__':
    root = sys.argv[1]; out = {}
    for m in R.values(): m.update(src='referee.mp4', fps=60, rate=1, ref=1)
    for m in SEGNALI.values(): m.update(src='', fps=60, rate=1, ref=1)
    R.update(SEGNALI)
    for k, m in {**M, **{'r_'+k: m for k, m in R.items()}}.items():
        keys = m['keys']; c, miss = build(keys, base=m['base'], loop=m.get('loop'), close=m.get('close', .4), src=m['fps'])
        sec = lambda f: round((f-keys[0][0])/m['fps'], 4)
        c.update({a: m[a] for a in ('name', 'src', 'rate', 'aim', 'speed', 'up', 'v', 'side', 'mirror', 'stop', 'ref', 'half', 'cade', 'nodisco') if a in m}); c['sfps'] = m['fps']
        if 'hit' in m: c['quick'] = 1
        if 'hit' in m: c['hit'] = sec(m['hit'])
        if 'come' in m: c['come'] = [sec(m['come'][0]), sec(m['come'][1]), m['come'][2]]
        out[k] = c; print(k, c['n'], miss)
    f = os.path.join(root, 'src/game/PlayMotionsData.js'); s = json.dumps(out, separators=(',', ':'), ensure_ascii=False)
    open(f, 'w', encoding='utf-8', newline='\n').write('// Generato da tools/generate_play_moves.py: tiri, passaggi, ingaggio e arbitro dai video. Non modificare a mano.\nwindow.HIL_PLAY_MOVES=' + s + ';\n'); print(os.path.getsize(f)//1024, 'KB')
