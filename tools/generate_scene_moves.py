"""Gesti delle scene di pausa della finale Asiago-Milano (videos/game.mp4) -> src/game/SceneMovesData.js, usati da src/game/MatchMoments.js

  gktraversa    il portiere appoggia il braccio sulla traversa e parla coi compagni (80:48)
  sotto         il marcatore steso di schiena sotto il mucchio, ride e agita le braccia (64:38)
  sopra         in ginocchio, buttato addosso con le braccia (64:39)
  addosso_giu   in piedi, piegato a dare pacche a chi è sotto (80:13)
  tuffo_stecca  difensore a porta vuota: si getta lungo con la stecca distesa davanti sul pavimento (92:42, 93:06); src/game/LaneBlock.js
  risposta      intervistato: ascolta con le mani sulla stecca, poi annuisce e parla (107:50)
Stesso metodo di tools/generate_final_moves.py. Davanti -Z, destra +X. Uso:  python tools/generate_scene_moves.py .
"""
import json, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from generate_video_moves import build, nz, q4
from generate_contact_moves import world, C
from generate_final_moves import IN
from generate_goal_moves import track, E, GUP
from generate_foul_alt_moves import SUB

S = lambda t: round(t*30, 2)
# la traversa (1,35 m, tubo compreso 1,40) gli passa dietro la spalla sinistra, 24 cm dietro
TRAV = dict({**GUP, **E}, tor=[.10, .02, -.12], pel=[0, .02, 0], hip=[-.05, .90, .03], WL=[-.74, 1.45, .20], eL=[-1, -.4, .5], HR=[.36, -.44, -.18], dir=[-.10, -.95, -.28], toe=[-1, 0, -.2], head=[-.25, .05])
STESO = dict(C, stick='R', g=.14, toe=[-1, 0, -.3], hip=[0, .17, 0], pel=[0, -1.45, .05], tor=[0, -1.38, 0], kL=[-.3, 1, -.3], kR=[.4, 1, -.2], aL=[-.20, 0, -.46], aR=[.24, .02, -.58], fL=[.2, .1, 0], fR=[-.3, .2, 0], eL=[-.9, .3, .2], eR=[.9, .2, .2])
CHINO = dict(C, stick='R', g=.16, toe=[-1, 0, -.3], hip=[0, .46, .10], pel=[0, .55, 0], aL=[-.20, 0, .42], aR=[.20, 0, .42], fL=[.1, -1.9, 0], fR=[-.1, -1.9, 0], kL=[-.15, -1, -.3], kR=[.15, -1, -.3], eL=[-.9, -.2, .2], eR=[.9, -.2, .2])
M = {
 'gktraversa': dict(name='Appoggiato alla traversa', gk=1, loop=S(.8), close=.9, base=TRAV, keys=[
   [S(0), dict()], [S(.8), dict(head=[-.40, .08])], [S(1.7), dict(head=[-.30, .20], tor=[.08, .05, -.13])], [S(2.6), dict(head=[.30, .02], tor=[.14, .02, -.10], HR=[.40, -.38, -.24])], [S(3.5), dict(head=[.38, .14])],
   [S(4.4), dict(head=[.05, -.12], tor=[.10, .00, -.13], HR=[.36, -.44, -.18])], [S(5.4), dict(head=[-.35, -.02])]]),
 'sotto': dict(name='Sotto il mucchio', loop=S(.6), close=.5, base=STESO, keys=[
   [S(0), dict(WL=[-.34, .62, .42], WR=[.44, .34, .30], dir=[.90, -.20, .30], head=[.1, -1.1])], [S(.6), dict(WL=[-.24, .72, .34], WR=[.50, .46, .34], head=[.3, -1.0])], [S(1.1), dict(WL=[-.40, .58, .44], aL=[-.24, 0, -.52], head=[-.2, -1.15])], [S(1.7), dict(WL=[-.20, .74, .36], WR=[.46, .56, .36], aL=[-.20, 0, -.44], head=[.2, -.95])],
   [S(2.3), dict(WL=[-.36, .60, .30], WR=[.50, .40, .36], head=[-.1, -1.1])]]),
 'sopra': dict(name='In ginocchio, addosso al compagno', loop=S(.6), close=.5, base=CHINO, keys=[
   [S(0), dict(tor=[0, .95, 0], WL=[-.26, .48, -.66], WR=[.28, .44, -.62], dir=[.92, -.12, -.20], head=[.1, .60])], [S(.6), dict(tor=[.08, 1.08, .05], hip=[0, .44, .06], WL=[-.24, .40, -.70], head=[.3, .50])], [S(1.2), dict(tor=[-.10, .98, -.05], WL=[-.30, .56, -.60], head=[-.2, .65])],
   [S(1.55), dict(WL=[-.22, .38, -.68], tor=[0, 1.06, 0])], [S(1.9), dict(WL=[-.30, .56, -.60], head=[.1, .55])], [S(2.4), dict(WL=[-.24, .42, -.68], tor=[.05, 1.02, .04])]]),
 'addosso_giu': dict(name='Pacche a chi è sotto', loop=S(.4), close=.4, base=dict(IN, hip=[0, .72, .06], pel=[0, .50, 0], tor=[0, .95, 0], aL=[-.18, 0, -.10], aR=[.20, 0, .16], kL=[-.15, .3, -1], kR=[.15, .3, -1], eL=[-.8, -.3, .3], HR=[.40, -.22, -.24], dir=[.75, -.50, -.20]), keys=[
   [S(0), dict(WL=[-.14, .72, -.58], head=[0, .7])], [S(.4), dict(WL=[-.10, .56, -.64], head=[.15, .8])], [S(.7), dict(WL=[-.16, .78, -.54])], [S(1.0), dict(WL=[-.10, .55, -.64], tor=[.05, 1.0, 0])], [S(1.35), dict(WL=[-.16, .80, -.52], head=[-.15, .7])], [S(1.7), dict(WL=[-.10, .57, -.64])], [S(2.2), dict(WL=[-.18, .74, -.52], tor=[0, .92, 0], head=[.1, .6])]]),
 'risposta': dict(name='Intervistato', loop=S(.6), close=.8, base=dict(IN, eL=[-.8, -.7, .2], tor=[.05, .06, 0]), keys=[
   [S(0), dict(head=[.35, .05])], [S(.6), dict(head=[.50, .10])], [S(1.1), dict(head=[.48, .20])], [S(1.5), dict(head=[.50, .06])], [S(2.2), dict(head=[.10, .02], tor=[0, .05, 0])], [S(3.0), dict(head=[-.15, .08], HL=[-.36, -.28, -.34])],
   [S(3.6), dict(head=[.20, .0], HL=[-.40, -.22, -.32])], [S(4.2), dict(head=[.45, .04], HL=[-.32, -.34, -.30])], [S(5.0), dict(head=[.05, .10], HL=[-.29, -.48, -.12])], [S(5.8), dict(head=[.40, .03], tor=[.05, .08, 0])]]),
}
# lo stesso tuffo di chi e' spinto da dietro, ma voluto: parte dal busto basso, braccio destro e stecca lunghi sul disco
AVANTI = {15: dict(HR=[.30, -.22, -.34], dir=[.05, -.55, -.85], head=[0, -.20]), 20: dict(WR=[.24, .62, -1.00], dir=[0, -.40, -.92], head=[0, -.35]), 25: dict(WR=[.20, .26, -1.18], dir=[-.02, -.17, -.98], head=[0, .15]),
          30: dict(WR=[.18, .12, -1.16], dir=[-.03, -.07, -1], head=[0, .75]), 37: dict(WR=[.16, .10, -1.14], dir=[.10, -.06, -1], head=[.1, .9]), 58: dict(WR=[.20, .10, -1.08], dir=[.25, -.05, -.97])}
M['tuffo_stecca'] = dict(name='Tuffo a porta vuota', base=dict(SUB['tuffo']['base'], g=.06, toe=[-1, .2, 0]), keys=[[f, {**k, **AVANTI.get(f, {})}] for f, k in SUB['tuffo']['keys'] if f >= 12])
if __name__ == '__main__':
    root = sys.argv[1]; out = {}
    for k, m in M.items():
        gk, base = bool(m.get('gk')), m['base']
        c, miss = build(world(m['keys'], base), goalie=gk, base=base, loop=m.get('loop'), close=m.get('close', .4), src=30); c.pop('blade', 0); c.update(name=m['name'], src='game.mp4', v=0, rate=1, sfps=30)
        if gk:
            c['goalie'] = 1; d = nz(track(m, 'dir', 30)); z = nz(track(m, 'toe', 30)); z = nz(z-np.sum(z*d, 1)[:, None]*d)
            c['gstick'] = q4(np.stack([np.cross(-d, -z), -d, -z], -1)).round(4).tolist(); c.pop('az', 0); c.pop('x', 0)
        out[k] = c; print(k, round((c['n']-1)/c['fps'], 2), 's', miss)
    f = os.path.join(root, 'src/game/SceneMovesData.js'); s = json.dumps(out, separators=(',', ':'), ensure_ascii=False)
    open(f, 'w', encoding='utf-8', newline='\n').write('// Generato da tools/generate_scene_moves.py: scene di pausa dalla finale Asiago-Milano. Non modificare a mano.\nwindow.HIL_SCENE_MOVES=' + s + ';\n'); print(os.path.getsize(f)//1024, 'KB')
