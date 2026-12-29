"""Il portiere dopo la presa, da videos/goalie_2.mp4 -> src/game/SaveMovesData.js
(nel gioco: updateGoalieFreeze in index.html, che ne sceglie una a caso).

Stesso metodo di tools/generate_contact_moves.py: pose chiave lette sui fotogrammi (23,976 al secondo), il resto con la cinematica inversa.
Il disco resta nel guantone. In più:
  pal   verso cui guarda la tasca del guantone (nel sistema del portiere: x destra, y su, -z davanti)
  gw    0 la lama sta a terra, 1 la stecca è sollevata e segue sdir (dalla mano alla lama) e stoe (il piatto)
L'appoggio a terra è misurato sul modello vero: tools/save_lift.json.
Uso (dalla cartella del progetto):  python tools/generate_save_moves.py .
"""
import json, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from generate_video_moves import build, nz, q4, gf, FPS, R3, PchipInterpolator, ST
from generate_contact_moves import world

SRC, SFPS = 'goalie_2.mp4', 24000/1001
UP = dict(hip=[0, .93, 0], aL=[-.20, .2135, 0], aR=[.20, .2135, 0], fL=[.2, 0, 0], fR=[-.2, 0, 0], kL=[-.15, .3, -1], kR=[.15, .3, -1], pL=[-.15, 0, -1], pR=[.15, 0, -1])
BF = dict(hip=[0, .43, 0], aL=[-.60, .03, .12], aR=[.58, .03, .12], fL=[.3, 0, 1], fR=[-.3, 0, 1], kL=[.05, -1, -.75], kR=[-.05, -1, -.75], pL=[0, .05, -1], pR=[0, .05, -1])
FR = dict(aR=[.44, .20, -.10], kR=[.5, 1, -.5], fR=[-.4, 0, .1], pR=[.3, 0, -1])         # piede destro piantato davanti, ginocchio sinistro a terra
FL = dict(aL=[-.46, .20, -.10], kL=[-.5, 1, -.5], fL=[.4, 0, .1], pL=[-.3, 0, -1])
KN = dict(aL=[-.40, .03, .20], kL=[.10, -1, -.8])
E = dict(eL=[-.8, -.5, .3], eR=[.8, -.5, .4], pel=[0, .05, 0])
FWD, IN, DOWN = [0, .1, -1], [.5, .6, .5], [0, -1, -.1]
M = {
 'volo': dict(name='Presa al volo e si rialza', base=dict({**BF, **E, 'eL': [-.3, -1, .5]}, tor=[0, .10, 0], HL=[-.40, -.22, -.34], HR=[.42, -.42, -.18], az=.35, pal=FWD), keys=[
   [24424, dict()], [24430, dict(HL=[-.40, .20, -.34], tor=[-.05, .04, .04], head=[.25, 0])], [24434, dict(HL=[-.43, .22, -.28], head=[.35, -.02])], [24442, dict(HL=[-.47, .15, -.30], tor=[0, .02, 0], head=[.25, .02])],
   [24448, dict(pal=[0, .5, -.8], HL=[-.52, -.02, -.30], tor=[.08, .04, -.03], hip=[0, .48, 0], head=[.1, .05])], [24454, dict(pal=[.1, .8, -.4], HL=[-.54, -.20, -.26], hip=[-.02, .52, 0], aR=[.55, .12, .02], tor=[.10, .08, -.05])],
   [24459, dict(FR, HL=[-.40, -.28, -.34], hip=[0, .52, 0], tor=[.05, .12, 0], pal=[.3, .9, .1])], [24464, dict(KN, HL=[-.16, -.24, -.42], hip=[.02, .50, 0], tor=[-.05, .20, .04], head=[0, .28], pal=IN)],
   [24474, dict(HL=[-.14, -.28, -.40], tor=[-.04, .22, .04], head=[0, .32])], [24479, dict(hip=[.03, .54, 0], tor=[0, .26, .02])], [24483, dict(FL, hip=[.02, .66, 0], tor=[0, .22, 0])],
   [24488, dict(UP, hip=[0, .88, 0], HL=[-.12, -.12, -.44], tor=[0, .10, 0], head=[0, .25], HR=[.40, -.44, -.14])], [24493, dict(HL=[-.10, -.06, -.44], hip=[0, .93, 0], head=[.05, .22])], [24499, dict(HL=[-.30, -.40, -.30], head=[.55, .10], pal=[0, .5, -.7])], [24506, dict(HL=[-.34, -.44, -.24], tor=[.15, .06, 0], head=[.65, .05])], [24512, dict(tor=[.20, .06, 0])]]),
 'cielo': dict(name='Guantone in alto dalla farfalla', rate=.75, base=dict(ST, **E, hip=[0, .62, 0], aL=[-.36, .21, 0], aR=[.36, .21, 0], tor=[0, .48, 0], HL=[-.38, -.26, -.36], HR=[.35, -.40, -.26], az=.3, pal=FWD), keys=[
   [8001, dict()], [8005, dict(BF, tor=[.04, .34, 0], HL=[-.34, .06, -.42], head=[.15, -.08])], [8007, dict(tor=[.08, .20, -.02], HL=[-.44, .34, -.32], head=[.22, -.20])], [8009, dict(tor=[.10, .14, -.03], HL=[-.46, .42, -.22], hip=[0, .46, 0], head=[.25, -.22])],
   [8011, dict(tor=[.08, .08, 0], HL=[-.44, .16, -.36], head=[.18, 0], hip=[0, .49, 0])], [8013, dict(HL=[-.34, .02, -.44], head=[.10, .06], aL=[-.54, .08, .04])], [8016, dict(FL, HL=[-.38, -.04, -.44], hip=[0, .50, 0], tor=[.05, .16, 0])],
   [8019, dict(HL=[-.42, -.06, -.42], hip=[0, .52, 0])], [8021, dict(hip=[0, .56, 0], aR=[.52, .13, .12], tor=[.02, .26, 0])], [8024, dict(ST, aL=[-.52, .20, 0], aR=[.50, .20, .02], hip=[0, .62, 0], tor=[0, .36, 0], HL=[-.44, -.06, -.40])],
   [8029, dict(HL=[-.42, -.14, -.40], aL=[-.46, .20, 0], aR=[.44, .20, 0], hip=[0, .64, 0], tor=[0, .42, 0], head=[0, .06])], [8035, dict(HL=[-.42, -.16, -.40])]]),
 'copre': dict(name='Copre il disco e poi lo mostra', base=dict({**BF, 'kL': [0, -.5, -1], 'kR': [0, -.5, -1]}, **E, hip=[0, .37, 0], tor=[0, .75, 0], HL=[-.16, -.34, -.42], HR=[.30, -.42, -.36], az=.15, pal=DOWN, head=[0, .15]), keys=[
   [15480, dict()], [15490, dict(hip=[0, .35, -.04], tor=[.02, 1.12, 0], WL=[-.20, .05, -.68], head=[0, .10])], [15500, dict(tor=[.02, 1.22, 0], WL=[-.24, .05, -.74])], [15510, dict(tor=[-.10, 1.24, -.04], WL=[-.32, .05, -.82], HR=[.38, -.30, -.20], az=.5)], [15516, dict(HR=[.40, -.24, -.16], head=[.08, .05])],
   [15525, dict(tor=[-.04, 1.22, 0], WL=[-.22, .05, -.78], HR=[.32, -.42, -.34], az=.2)], [15535, dict(tor=[-.08, 1.24, -.02], WL=[-.32, .05, -.82])], [15544, dict(tor=[0, 1.14, 0], WL=[-.16, .05, -.70], head=[0, .15])],
   [15550, dict(tor=[.02, .66, 0], HL=[-.20, -.32, -.44], pal=[.2, .6, -.5], hip=[0, .41, .03])], [15555, dict(tor=[.06, .30, 0], HL=[-.26, -.20, -.44], hip=[0, .44, 0], head=[.20, .10], pal=[.1, .4, -.9])], [15560, dict(tor=[.10, .08, 0], HL=[-.34, -.06, -.42], hip=[0, .47, 0], head=[.35, 0], HR=[.38, -.42, -.22], pal=FWD)],
   [15566, dict(tor=[.12, .02, -.02], HL=[-.46, .18, -.30], head=[.30, -.05])], [15572, dict()]]),
 'stringe': dict(name='Stringe al petto, si alza e respira', base=dict(ST, **E, hip=[0, .60, 0], aL=[-.38, .21, 0], aR=[.38, .21, 0], tor=[0, .48, 0], HL=[-.38, -.20, -.38], HR=[.35, -.40, -.26], az=.3, pal=FWD, gw=0, sdir=[-.35, -.90, -.25], stoe=[-.5, .3, -1]), keys=[
   [20024, dict()], [20030, dict(BF, tor=[.02, .42, 0], HL=[-.10, -.22, -.36], HR=[.24, -.36, -.36], head=[.10, .25], pal=[.2, .3, 1])], [20035, dict(tor=[.02, .30, 0], HL=[-.12, -.20, -.36], hip=[0, .45, 0], head=[.05, .18])], [20040, dict(tor=[.05, .12, 0], HL=[-.38, -.12, -.38], HR=[.40, -.34, -.22], head=[0, .02], pal=[.1, .2, -1])],
   [20046, dict(FL, hip=[0, .49, 0], tor=[.02, .18, 0])], [20056, dict(hip=[.02, .52, 0], tor=[-.05, .20, .04], HL=[-.34, -.24, -.38], aR=[.48, .06, .12])], [20062, dict(FR, hip=[.02, .60, 0], tor=[-.04, .28, .03])], [20070, dict(UP, hip=[.01, .75, 0], aL=[-.32, .2135, .04], aR=[.26, .2135, -.04], tor=[0, .22, 0], HL=[-.30, -.34, -.34])],
   [20078, dict(UP, tor=[0, .08, 0], HL=[-.34, -.42, -.24], HR=[.40, -.42, -.16], head=[.05, .08], pal=[.2, .4, -.8])], [20086, dict(gw=.15, HR=[.38, -.36, -.22])], [20093, dict(gw=1, sdir=[-.62, -.70, -.34], HR=[.26, -.08, -.36])],
   [20100, dict(sdir=[-.72, -.56, -.40], HR=[.14, .0, -.38], head=[.02, .12])], [20108, dict(HR=[.09, .04, -.37], tor=[0, .04, 0], head=[0, .16])], [20116, dict(HR=[.07, .06, -.36], tor=[0, .10, 0])], [20124, dict(HR=[.09, .04, -.37], tor=[.08, .05, 0], head=[.35, .06])], [20132, dict(tor=[.16, .06, 0], head=[.60, .02])], [20140, dict()]]),
}
def track(m, k, width):
    """un campo in più, portato ai fotogrammi come fa build()"""
    cur, v = m['base'].get(k), []
    for _, o in m['keys']: cur = o.get(k, cur); v.append(np.atleast_1d(np.asarray(cur, float)))
    t = np.array([(f-m['keys'][0][0])/SFPS for f, _ in m['keys']]); n = int(round(t[-1]*FPS))+1
    return gf(PchipInterpolator(t, np.array(v), axis=0)(np.minimum(np.arange(n)/FPS, t[-1])), width, axis=0, mode='nearest')
# da che parte sta il gomito: con la mano sulla sua stessa linea il braccio girerebbe su sé stesso di un giro intero
GOMITI = dict(stringe=dict(eR=[.9, -1, .7]))
for k, e in GOMITI.items(): M[k]['base'] = dict(M[k]['base'], **e)
if __name__ == '__main__':
    root = sys.argv[1]; out = {}; lf = os.path.join(root, 'tools/save_lift.json'); lift = json.load(open(lf)) if os.path.exists(lf) else {}
    own = ('pal', 'gw', 'sdir', 'stoe')
    for k, m in M.items():
        base = {a: v for a, v in m['base'].items() if a not in own}; keys = [[f, {a: v for a, v in o.items() if a not in own}] for f, o in m['keys']]
        c, miss = build(world(keys, base), goalie=True, base=base, src=SFPS)
        c.update(name=m['name'], src=SRC, v=0, rate=m.get('rate', 1), sfps=SFPS, goalie=1); c.pop('x', 0)
        # la mano sinistra gira attorno all'avambraccio finché la tasca (+X del polso) guarda verso pal
        rot = lambda a: R3.from_quat(np.array(a)); A = rot(c['tracks']['hip']['q'])*rot(c['tracks']['body']['q'])*rot(c['arms']['armL'])*rot(c['arms']['elbowL'])
        p = A.inv().apply(nz(track(m, 'pal', 1.2))); tw = gf(np.unwrap(np.arctan2(-p[:, 2], p[:, 0])), 1.2, mode='nearest')
        c['arms']['elbowL'] = (rot(c['arms']['elbowL'])*R3.from_euler('y', tw)).as_quat().round(4).tolist()
        if 'gw' in m['base']:
            d = nz(track(m, 'sdir', .7)); z = nz(track(m, 'stoe', .7)); z = nz(z-np.sum(z*d, 1)[:, None]*d)
            c['gstick'] = q4(np.stack([np.cross(-d, -z), -d, -z], -1)).round(4).tolist(); c['gw'] = np.clip(track(m, 'gw', 1.0)[:, 0], 0, 1).round(3).tolist()
        if k in lift: v = lift[k]; c['lift'] = gf(np.interp(np.arange(c['n']), np.arange(len(v))*2, v), 1.0, mode='nearest').round(4).tolist()
        out[k] = c; print(k, c['n'], round((c['n']-1)/c['fps']/c['rate'], 2), 's', miss, 'lift' in c)
    f = os.path.join(root, 'src/game/SaveMovesData.js'); s = json.dumps(out, separators=(',', ':'), ensure_ascii=False)
    open(f, 'w', encoding='utf-8', newline='\n').write('// Generato da tools/generate_save_moves.py: il portiere dopo la presa, dal video. Non modificare a mano.\nwindow.HIL_SAVE_MOVES=' + s + ';\n'); print(os.path.getsize(f)//1024, 'KB')
