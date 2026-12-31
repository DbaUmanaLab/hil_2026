"""Mosse per portare e proteggere il disco -> src/game/CarryMovesData.js (nel gioco: src/game/PlayAnimator.js, conduzione).

Situazioni e tempi dallo studio di videos/nhl.mp4 (corpo fra avversario e disco, una mano in corsa, cambio di lato davanti al
difensore); i giocatori lì sono piccoli, quindi le pose non sono ricalcate: sono costruite a mano con lo stesso metodo di
tools/generate_play_moves.py. 'foe' dice da che parte sta l'avversario (S sinistra, D destra).
Uso (dalla cartella del progetto):  python tools/generate_carry_moves.py .
"""
import json, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from generate_video_moves import build

SH = dict(stick='L', two=1, floor=1, toe='fuori', g=.04, g2=.46, eL=[-.8, -.4, .5], eR=[.7, -.5, .4], fL=[.15, 0, 0], fR=[-.15, 0, 0], kL=[-.2, .3, -1], kR=[.2, .3, -1])
M = {
 # avversario a sinistra: spalla sinistra in mezzo, disco lontano sul dritto
 'scudo': dict(name='Scudo di dritto', foe='S', loop=0, close=.4, base=dict(SH, hip=[.03, .66, 0], pel=[-.20, .25, 0], g2=.42), keys=[
   [0, dict(tor=[-.52, .66, .10], aL=[-.34, 0, -.10], aR=[.24, 0, .12], HL=[.08, -.40, -.32], dir=[.86, -.5, -.30], head=[.55, .02])],
   [10, dict(tor=[-.60, .68, .13], hip=[.05, .64, 0], dir=[.92, -.5, -.10], HL=[.11, -.39, -.31])],
   [20, dict(tor=[-.56, .66, .10], hip=[.03, .65, 0], dir=[.90, -.5, -.28], aR=[.30, 0, -.02], head=[.70, .02])],
   [30, dict(tor=[-.44, .64, .07], dir=[.78, -.5, -.48], HL=[.05, -.41, -.33], aL=[-.38, .03, .14], fL=[.4, -.3, 0], hip=[.0, .66, 0])],
   [40, dict(tor=[-.50, .66, .09], dir=[.84, -.5, -.36], aL=[-.35, 0, .02], fL=[.2, 0, 0], head=[.50, .02])]]),
 # avversario a destra: spalla destra in mezzo, disco lontano sul rovescio
 'rovescio': dict(name='Scudo di rovescio', foe='D', loop=0, close=.4, base=dict(SH, hip=[-.03, .66, 0], pel=[.20, .25, 0], g2=.40, eL=[-.9, .1, .5]), keys=[
   [0, dict(tor=[.50, .62, -.10], aL=[-.24, 0, .06], aR=[.34, 0, -.08], HL=[-.16, -.16, -.42], dir=[-.78, -.5, -.40], head=[-.60, .02])],
   [10, dict(tor=[.58, .64, -.13], hip=[-.05, .64, 0], dir=[-.86, -.5, -.24], HL=[-.18, -.15, -.41])],
   [20, dict(tor=[.52, .62, -.10], dir=[-.80, -.5, -.42], aL=[-.30, 0, -.04], head=[-.75, .02])],
   [30, dict(tor=[.42, .60, -.07], dir=[-.66, -.5, -.58], HL=[-.14, -.18, -.42], aR=[.38, .03, .14], fR=[-.4, -.3, 0], hip=[0, .66, 0])],
   [40, dict(tor=[.48, .62, -.09], dir=[-.74, -.5, -.46], aR=[.35, 0, 0], fR=[-.2, 0, 0], head=[-.55, .02])]]),
 # lanciato, avversario a destra o alle spalle: disco spinto avanti con una mano, l'altro braccio tiene lontano
 'unamano': dict(name='Una mano, braccio che tiene lontano', foe='D', loop=0, close=.3, base={**{k: v for k, v in SH.items() if k != 'two'}, 'hip': [0, .70, 0], 'pel': [.05, .3, 0], 'eL': [-.9, -.2, .4], 'eR': [.6, -.7, .4]}, keys=[
   [0, dict(tor=[.30, .70, -.08], aL=[-.12, 0, -.14], aR=[.24, .02, .34], fR=[-.4, -.4, 0], HL=[-.20, -.20, -.42], HR=[.46, -.22, -.22], dir=[-.34, -.5, -.80], head=[-.35, .05])],
   [9, dict(tor=[.36, .72, -.10], aL=[-.14, 0, -.04], aR=[.30, .12, .46], fR=[-.4, -.8, 0], HL=[-.22, -.16, -.46], HR=[.50, -.16, -.16], dir=[-.24, -.5, -.90])],
   [18, dict(tor=[.30, .70, -.06], aL=[-.18, 0, .10], aR=[.18, .08, .10], fR=[-.2, -.3, 0], hip=[-.02, .68, 0], HL=[-.18, -.22, -.42], dir=[-.10, -.5, -.92], head=[-.60, .05])],
   [27, dict(tor=[.24, .70, -.04], aL=[-.28, .06, .36], fL=[.4, -.6, 0], aR=[.12, 0, -.12], fR=[-.05, 0, 0], HR=[.44, -.26, -.24], dir=[-.22, -.5, -.86])],
   [36, dict(tor=[.28, .70, -.06], aL=[-.20, .08, .12], fL=[.2, -.3, 0], aR=[.16, 0, 0], HL=[-.20, -.20, -.42], dir=[-.34, -.5, -.80], head=[-.35, .05])]]),
 # difensore davanti: disco largo sul dritto, spostamento del peso, e via dall'altra parte
 'cambio': dict(name='Cambio di lato davanti al difensore', base=dict(SH, hip=[0, .67, 0], g2=.42, pel=[0, .25, 0], kL=[-.35, .3, -1], kR=[.35, .3, -1]), keys=[
   [0, dict(tor=[-.08, .62, .02], aL=[-.24, 0, -.04], aR=[.24, 0, .08], HL=[-.10, -.38, -.33], dir=[.45, -.6, -.60], head=[.05, .05])],
   [5, dict(tor=[-.36, .66, .16], hip=[.07, .64, 0], dir=[.86, -.5, -.30], HL=[.04, -.38, -.33], aL=[-.38, 0, 0], aR=[.34, 0, .04], pel=[-.15, .25, .05])],
   [9, dict(tor=[-.34, .66, .14], dir=[.84, -.5, -.36])],
   [13, dict(tor=[.02, .60, 0], hip=[0, .66, 0], dir=[.12, -.7, -.80], HL=[-.24, -.22, -.38], pel=[0, .25, 0])],
   [17, dict(tor=[.40, .60, -.12], hip=[-.07, .65, 0], dir=[-.72, -.5, -.50], HL=[-.14, -.17, -.43], aR=[.42, .04, .18], fR=[-.4, -.4, 0], aL=[-.20, 0, -.04], pel=[.15, .25, -.05])],
   [23, dict(tor=[.46, .60, -.10], dir=[-.66, -.5, -.60], aR=[.30, .06, .16], fR=[-.3, -.3, 0])],
   [30, dict(tor=[.16, .54, -.02], hip=[0, .69, 0], dir=[-.10, -.6, -.80], HL=[-.18, -.28, -.38], aR=[.20, 0, .02], fR=[-.15, 0, 0], pel=[0, .2, 0])]]),
 # lo stesso dall'altra parte: disco largo sul rovescio e via sul dritto (difensore spostato a sinistra)
 'cambiodx': dict(name='Cambio di lato, via sul dritto', base=dict(SH, hip=[0, .67, 0], g2=.42, pel=[0, .25, 0], kL=[-.35, .3, -1], kR=[.35, .3, -1]), keys=[
   [0, dict(tor=[.02, .60, 0], aL=[-.24, 0, -.04], aR=[.24, 0, .08], HL=[-.16, -.32, -.36], dir=[.15, -.6, -.75], head=[-.05, .05])],
   [6, dict(tor=[.40, .62, -.14], hip=[-.07, .64, 0], dir=[-.74, -.5, -.48], HL=[-.14, -.17, -.43], aR=[.38, 0, 0], aL=[-.32, 0, .04], pel=[.15, .25, -.05])],
   [10, dict(tor=[.38, .62, -.12], dir=[-.70, -.5, -.54])],
   [14, dict(tor=[.02, .60, 0], hip=[0, .66, 0], dir=[.10, -.7, -.80], HL=[-.14, -.34, -.36], pel=[0, .25, 0])],
   [18, dict(tor=[-.38, .64, .12], hip=[.07, .65, 0], dir=[.86, -.5, -.36], HL=[.04, -.38, -.33], aL=[-.42, .04, .18], fL=[.4, -.4, 0], aR=[.20, 0, .04], pel=[-.15, .25, .05])],
   [24, dict(tor=[-.42, .62, .10], dir=[.80, -.5, -.42], aL=[-.30, .06, .16], fL=[.3, -.3, 0])],
   [31, dict(tor=[-.14, .54, .03], hip=[0, .69, 0], dir=[.46, -.6, -.66], HL=[-.08, -.39, -.33], aL=[-.20, 0, .02], fL=[.15, 0, 0], pel=[0, .2, 0])]]),
 # fermo o lento, nessuno addosso: disco da una parte all'altra della pala, testa alta
 'palleggio': dict(name='Palleggio, testa alta', loop=0, close=.23, base=dict(SH, hip=[0, .75, 0], g2=.46, pel=[0, .15, 0]), keys=[
   [0, dict(tor=[-.12, .38, .03], aL=[-.20, 0, -.03], aR=[.20, 0, .05], HL=[-.10, -.40, -.31], dir=[.58, -.7, -.46], head=[.10, -.06])],
   [4, dict(dir=[.60, -.7, -.44])],
   [11, dict(tor=[.05, .39, -.01], dir=[-.02, -.7, -.76], HL=[-.18, -.36, -.35])],
   [15, dict(tor=[.06, .39, -.01], dir=[-.06, -.7, -.76])],
   [22, dict(tor=[-.12, .38, .03], dir=[.56, -.7, -.48], HL=[-.10, -.40, -.31], head=[-.15, -.06], hip=[.01, .745, 0])],
   [26, dict(dir=[.60, -.7, -.44])],
   [33, dict(tor=[.08, .39, -.02], dir=[-.14, -.7, -.74], HL=[-.19, -.35, -.36], hip=[-.01, .75, 0])]]),
}
if __name__ == '__main__':
    root = sys.argv[1]; out = {}
    for k, m in M.items():
        c, miss = build(m['keys'], base=m['base'], loop=m.get('loop'), close=m.get('close', .4), src=30)
        c.update({a: m[a] for a in ('name', 'foe') if a in m}, src='', rate=1, sfps=30); out[k] = c
        b = np.array(c['blade']); print(k, c['n'], 'pala x', b[:, 0].min().round(2), b[:, 0].max().round(2), 'z', b[:, 2].min().round(2), b[:, 2].max().round(2), 'y', b[:, 1].min().round(3), b[:, 1].max().round(3), miss)
    f = os.path.join(root, 'src/game/CarryMovesData.js'); s = json.dumps(out, separators=(',', ':'), ensure_ascii=False)
    open(f, 'w', encoding='utf-8', newline='\n').write('// Generato da tools/generate_carry_moves.py: mosse per portare e proteggere il disco. Non modificare a mano.\nwindow.HIL_CARRY_MOVES=' + s + ';\n'); print(os.path.getsize(f)//1024, 'KB')
