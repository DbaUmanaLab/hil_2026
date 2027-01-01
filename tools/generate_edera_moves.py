"""Gesti dalla partita Edera Trieste-Asiago (videos/edera.mp4) -> src/game/EderaMovesData.js, usati da src/game/EderaScenes.js e EderaPlays.js

  cerchio       la squadra attorno alla porta: mano al centro, poi il grido con la stecca in alto (28:40)
  pancia        il marcatore finito a terra sulla pancia esulta da li' (54:43)
  fiato         di schiena contro la balaustra, braccia sul bordo e stecca diritta, riprende fiato (84:19)
  gambe_su      saltato dalla finta, cade di schiena coi pattini per aria e si rialza (92:50)
Stesso metodo di tools/generate_final_moves.py. Davanti -Z, destra +X. Uso:  python tools/generate_edera_moves.py .
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from generate_video_moves import build
from generate_contact_moves import world, C
from generate_final_moves import IN
from generate_foul_alt_moves import SU, SCIVOLA

S = lambda t: round(t*30, 2)
CHINO = dict(IN, hip=[0, .76, .08], pel=[0, .40, 0], tor=[0, .72, 0], aL=[-.18, 0, -.06], aR=[.20, 0, .14], kL=[-.15, .3, -1], kR=[.15, .3, -1], eL=[-.8, -.3, .3], HR=[.34, -.34, -.22], dir=[.55, -.70, -.30])
PRONO = dict(C, stick='R', g=.14, toe=[-1, .2, 0], hip=[0, .17, 0], pel=[0, 1.45, 0], tor=[0, 1.30, 0], kL=[-.1, -1, -.2], kR=[.1, -1, -.2], aL=[-.20, .04, .60], aR=[.20, .03, .62], fL=[.1, -1.5, 0], fR=[-.1, -1.5, 0], eL=[-.9, .2, .2], eR=[.9, .1, .2])
M = {
 'cerchio': dict(name='Mano al centro e grido', loop=S(4.3), close=.5, base=CHINO, keys=[
   [S(0), dict(WL=[-.10, .82, -.62], head=[0, .45])], [S(.7), dict(WL=[-.08, .78, -.68], head=[.25, .35])], [S(1.5), dict(WL=[-.10, .80, -.66], head=[-.25, .38], tor=[.04, .70, 0])], [S(2.2), dict(WL=[-.08, .78, -.68], head=[.05, .45], tor=[0, .74, 0])],
   [S(2.55), dict(WL=[-.08, .94, -.66], tor=[0, .66, 0])], [S(2.8), dict(WL=[-.08, .72, -.68], tor=[0, .78, 0])], [S(3.05), dict(WL=[-.08, .96, -.66], tor=[0, .64, 0])], [S(3.3), dict(WL=[-.08, .70, -.68], tor=[0, .80, 0])],
   [S(3.75), dict(hip=[0, .82, 0], pel=[0, .05, 0], tor=[0, .02, 0], WL=[-.34, 1.62, -.34], HR=[.32, .36, -.18], dir=[.05, -.98, .10], head=[0, -.20])],
   [S(4.3), dict(hip=[0, .83, 0], WL=[-.38, 1.78, -.16], HR=[.32, .50, -.08], tor=[.05, -.03, .04], head=[.10, -.25])], [S(4.75), dict(hip=[.01, .81, 0], WL=[-.38, 1.66, -.22], HR=[.34, .40, -.12], tor=[-.03, .02, 0], head=[-.10, -.15])]]),
 'pancia': dict(name='Esulta a terra sulla pancia', loop=S(.9), close=.5, base=PRONO, keys=[
   [S(0), dict(WL=[-.34, .10, -.86], WR=[.30, .14, -1.00], dir=[.30, -.10, -.95], head=[0, .55])], [S(.5), dict(tor=[0, 1.16, .05], WR=[.34, .46, -.94], dir=[.18, .55, -.80], head=[.05, .15])],
   [S(.9), dict(tor=[.05, 1.08, .08], WR=[.38, .78, -.78], dir=[.12, .95, -.28], head=[.15, -.05])], [S(1.3), dict(WR=[.36, .64, -.86], dir=[.16, .85, -.50], head=[.05, .05])], [S(1.7), dict(WR=[.40, .82, -.74], dir=[.08, .98, -.18], aL=[-.20, .18, .56], head=[-.15, -.05])],
   [S(2.1), dict(WR=[.36, .62, -.86], dir=[.16, .85, -.50], aL=[-.20, .04, .60], WL=[-.36, .22, -.84])], [S(2.4), dict(WL=[-.34, .09, -.86], head=[.05, .05])]]),
 'fiato': dict(name='Riprende fiato alla balaustra', loop=S(.9), close=.9, base=dict(IN, hip=[0, .80, 0], tor=[0, -.02, 0], pel=[0, -.06, 0], aL=[-.20, 0, -.20], aR=[.18, 0, -.28], fL=[.25, 0, 0], fR=[-.25, 0, 0], eL=[-.7, -.5, .6], eR=[.7, -.5, .6], g=.46, toe=[-1, 0, -.2]), keys=[
   [S(0), dict(WL=[-.50, 1.24, .36], WR=[.50, 1.25, .34], dir=[.10, .98, -.06], head=[0, .25])], [S(.9), dict(tor=[0, .06, 0], head=[.05, .38])], [S(1.6), dict(tor=[0, -.03, 0], head=[-.05, .20])], [S(2.3), dict(tor=[0, .05, 0], head=[-.35, .02])],
   [S(3.0), dict(tor=[.03, -.03, 0], head=[-.45, -.10])], [S(3.7), dict(tor=[0, .05, 0], head=[-.10, .15])]]),
 'gambe_su': dict(name='Gambe all’aria', close=.4, base=dict(C, stick='R', g=.10, toe=[0, .3, -1]), keys=[
   [S(0), dict(pel=[0, .20, 0], tor=[0, .36, 0], hip=[0, .77, 0], aL=[-.20, 0, .02], aR=[.20, 0, -.04], HL=[-.28, -.40, -.26], HR=[.28, -.42, -.24], dir=[.30, -.78, -.52], head=[.1, .05])],
   [S(.18), dict(pel=[.05, -.10, -.04], tor=[.15, -.22, -.06], hip=[0, .76, .08], aL=[-.18, .04, -.26], aR=[.22, 0, -.10], HL=[-.46, -.06, -.16], HR=[.46, -.14, 0], dir=[.75, -.60, .05], head=[.2, -.3])],
   [S(.40), dict(pel=[.03, -.62, -.02], tor=[.10, -.80, -.04], hip=[0, .48, .14], aL=[-.20, .34, -.50], fL=[.2, 1.0, 0], kL=[-.2, 1, -.4], aR=[.20, .22, -.44], fR=[-.2, .9, 0], kR=[.2, 1, -.4], HL=[-.48, .06, .02], HR=[.50, 0, .10], head=[.15, -.35])],
   [S(.60), dict(pel=[0, -1.45, 0], tor=[.05, -1.44, 0], hip=[0, .15, .12], aL=[-.22, .86, -.28], fL=[.1, 1.5, 0], kL=[-.2, 1, -.6], aR=[.24, .74, -.38], fR=[-.1, 1.4, 0], kR=[.2, 1, -.6], WL=[-.56, .15, .46], WR=[.56, .17, .46], dir=[.90, -.06, .20], head=[.05, -.95])],
   [S(.85), dict(hip=[0, .15, .14], aL=[-.24, .92, -.16], aR=[.22, .86, -.26], head=[-.1, -1.05])], [S(1.15), dict(aL=[-.20, .58, -.50], fL=[.1, 1.2, 0], aR=[.20, .36, -.58], fR=[-.1, 1.0, 0], hip=[0, .15, .12], head=[.1, -1.0])],
   [S(1.45), dict(pel=[.05, -.85, .05], tor=[.10, -.60, .10], hip=[0, .16, .08], aL=[-.20, .05, -.46], fL=[.2, .5, 0], aR=[.22, .04, -.34], fR=[-.2, .3, 0], WL=[-.44, .08, .26], WR=[.42, .20, .06], dir=[.85, -.15, -.25], head=[.1, -.35])],
   [S(1.85), dict(pel=[.10, .10, .10], tor=[.12, .40, .05], hip=[0, .34, .04], aL=[-.18, 0, .18], fL=[.1, -1.0, 0], kL=[-.4, 0, -1], aR=[.26, 0, -.16], fR=[-.2, 0, 0], kR=[.2, .8, -.8], WL=[-.38, .10, -.20], WR=[.34, .30, -.30], dir=[.85, -.22, -.35], head=[.05, .1])]]+SU(332, S(2.2)-0)),
}
if __name__ == '__main__':
    root = sys.argv[1]; out = {}
    for k, m in M.items():
        c, miss = build(world(m['keys'], m['base']), base=m['base'], loop=m.get('loop'), close=m.get('close', .4), src=30); c.pop('blade', 0)
        c.update(name=m['name'], src='edera.mp4', v=0, rate=1, sfps=30); out[k] = c; print(k, round((c['n']-1)/c['fps'], 2), 's', {a: round(float(b), 3) for a, b in miss.items()})
    f = os.path.join(root, 'src/game/EderaMovesData.js'); s = json.dumps(out, separators=(',', ':'), ensure_ascii=False)
    open(f, 'w', encoding='utf-8', newline='\n').write('// Generato da tools/generate_edera_moves.py: scene e cadute dalla partita Edera Trieste-Asiago. Non modificare a mano.\nwindow.HIL_EDERA_MOVES=' + s + ';\n'); print(os.path.getsize(f)//1024, 'KB')
