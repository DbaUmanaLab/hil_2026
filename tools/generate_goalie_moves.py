"""Il portiere che si sposta di lato in piedi, da videos/goalie side skating.mp4 -> src/game/GoalieMovesData.js
(nel gioco: src/game/GoalieSkate.js, che sceglie i passi).

Stesso metodo di tools/generate_video_moves.py: pose chiave lette sui fotogrammi (60 al secondo), il resto con la cinematica inversa.
  attesa    fermo sulle gambe larghe, fra uno spostamento e l'altro (fotogrammi 68-100)
  passoS/D  un passo a sinistra / a destra: spinge il piede dietro, fermo a terra, quello davanti scivola sotto il corpo, poi il
            piede dietro rientra (fotogrammi 8-42 e 104-138). x: spostamento del corpo in metri
  corto..   lo stesso passo più breve, per gli aggiustamenti
  lentoS/D  il passo basso dell'azione vicina, da videos/goalie skills.mp4 (fotogrammi 134-160): nel video è verso destra,
            a sinistra le gambe sono specchiate e le braccia restano le sue
Uso (dalla cartella del progetto):  python tools/generate_goalie_moves.py .
"""
import json, os, re, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from generate_video_moves import build, ST, G, R3

E = dict(eL=[-.8, -.5, .4], eR=[.8, -.5, .4])
ATT = dict(ST, **E, hip=[0, .695, .05], pel=[0, .22, 0], tor=[0, .52, 0], head=[0, .02], aL=[-.38, .205, 0], aR=[.38, .205, 0], fL=[.22, 0, .3], fR=[-.22, 0, .3],
           kL=[-.12, .35, -1], kR=[.12, .35, -1], HL=[-.42, -.36, -.28], HR=[.37, -.38, -.27], az=.42, x=0)
flip = lambda v: [-v[0], *v[1:]]
def specchia(o):
    """le gambe e l'inclinazione dall'altro lato; mani e stecca restano le sue"""
    s = {k: v for k, v in o.items() if k[0] not in 'akfp' or k in ('az', 'pel')}
    for k in ('a', 'k', 'p'):
        for a, b in ('LR', 'RL'):
            if k+a in o: s[k+b] = flip(o[k+a])
    for a, b in ('LR', 'RL'):
        if 'f'+a in o: s['f'+b] = flip(o['f'+a])
    for k in ('hip', 'x'):
        if k in o: s[k] = flip(o[k]) if k == 'hip' else -o[k]
    for k in ('pel', 'tor', 'head'):
        if k in o: s[k] = [-o[k][0], o[k][1], *[-c for c in o[k][2:]]]
    return s
# un passo a sinistra: x + aR resta fermo finché il piede destro spinge
PASSO = [
 [8, dict()],
 [12, dict(x=-.07, aR=[.45, .198, 0], aL=[-.36, .205, 0], hip=[-.01, .680, .05], tor=[0, .53, -.02])],
 [16, dict(x=-.17, aR=[.55, .175, .01], aL=[-.32, .205, 0], hip=[-.03, .655, .05], fR=[-.38, 0, .35], kR=[.06, .35, -1], kL=[-.20, .35, -1], tor=[0, .55, -.04], pel=[0, .24, .03])],
 [20, dict(x=-.27, aR=[.65, .150, .03], aL=[-.28, .205, 0], hip=[-.055, .615, .05], fR=[-.45, 0, .4], pel=[0, .24, .05])],
 [24, dict(x=-.36, aR=[.69, .143, .04], aL=[-.27, .205, 0], hip=[-.06, .605, .05])],
 [28, dict(x=-.45, aR=[.66, .160, .04], aL=[-.28, .205, 0], hip=[-.05, .625, .05], tor=[0, .54, -.03])],
 [32, dict(x=-.54, aR=[.56, .200, .03], aL=[-.30, .205, 0], hip=[-.02, .665, .05], fR=[-.32, 0, .3], kR=[.12, .35, -1], pel=[0, .23, .02])],
 [36, dict(x=-.63, aR=[.43, .222, .01], aL=[-.33, .205, 0], hip=[-.01, .685, .05], fR=[-.22, 0, .3], kL=[-.14, .35, -1], tor=[0, .52, -.01])],
 [42, dict({k: v for k, v in ATT.items() if k != 'x'}, x=-.75)]]
# la stecca segue il corpo in ritardo: verso il guantone resta davanti ai pattini, verso il bloccatore si raddrizza
def stecca(keys, az, HR, HL): return [[f, dict(o, az=a, HR=r, HL=l)] for (f, o), a, r, l in zip(keys, az, HR, HL)]
R0, L0 = ATT['HR'], ATT['HL']
SIN = stecca(PASSO, [.42, .45, .50, .55, .56, .54, .50, .45, .42], [R0, R0, [.36, -.38, -.28], [.34, -.385, -.29], [.34, -.385, -.29], [.34, -.385, -.29], [.35, -.38, -.28], R0, R0],
             [L0, L0, [-.43, -.35, -.27], [-.44, -.34, -.26], [-.44, -.34, -.26], [-.44, -.34, -.27], [-.43, -.35, -.28], L0, L0])
DES = stecca([[f+96, specchia(o)] for f, o in PASSO], [.42, .36, .26, .16, .12, .14, .22, .34, .42], [R0, R0, [.38, -.37, -.26], [.40, -.36, -.25], [.40, -.36, -.24], [.40, -.36, -.25], [.39, -.37, -.26], R0, R0],
             [L0, L0, [-.42, -.36, -.29], [-.41, -.37, -.30], [-.41, -.37, -.30], [-.41, -.37, -.30], [-.42, -.36, -.29], L0, L0])
def corto(keys, k=.55):
    """lo stesso passo, meno ampio: ogni posa a metà strada con l'attesa"""
    cur, out = dict(ATT), []
    for f, o in keys:
        cur = {**cur, **o}; out.append([f, {n: (np.asarray(ATT[n], float)*(1-k)+np.asarray(v, float)*k).tolist() if n != 'x' else v*k for n, v in cur.items() if n in ATT}])
    return out
def taglia(a, b):
    """pose chiave del portiere del primo video fra due fotogrammi, con i valori già in corso"""
    cur, out = {}, []
    for f, o in G:
        cur = {**cur, **o}
        if a <= f <= b: out.append([f, dict(cur)])
    x0 = out[0][1]['x']; return [[f, dict(o, x=round(o['x']-x0, 3))] for f, o in out]
BASSO = taglia(134, 160); BASSO[-1] = [160, dict(BASSO[0][1], x=BASSO[-1][1]['x'])]                    # finisce com'è partito: i passi si mettono in fila
def sinistra(o):
    s = specchia(o); return dict(s, HL=o['HL'], HR=o['HR'], az=o['az'])
M = dict(
 attesa=dict(name='Attesa sulle gambe larghe', src='goalie side skating.mp4', fps=60, loop=68, close=.6, keys=[
   [68, dict()], [84, dict(hip=[.012, .690, .05], head=[.10, .02])], [100, dict(hip=[0, .700, .05], tor=[.02, .50, 0], head=[.02, 0])], [120, dict(hip=[-.012, .692, .05], tor=[0, .53, 0], head=[-.10, .02])]]),
 passoS=dict(name='Passo a sinistra', src='goalie side skating.mp4', fps=60, keys=SIN),
 passoD=dict(name='Passo a destra', src='goalie side skating.mp4', fps=60, keys=DES),
 cortoS=dict(name='Passo corto a sinistra', src='goalie side skating.mp4', fps=60, keys=corto(SIN)),
 cortoD=dict(name='Passo corto a destra', src='goalie side skating.mp4', fps=60, keys=corto(DES)),
 lentoD=dict(name='Passo basso a destra', src='goalie skills.mp4', fps=30, keys=BASSO),
 lentoS=dict(name='Passo basso a sinistra', src='goalie skills.mp4', fps=30, keys=[[f, sinistra(o)] for f, o in BASSO]))
def appoggio(c, spots):
    """quanto alzare il corpo a ogni fotogramma perché il punto più basso di pattini e gambali tocchi terra"""
    T, low = c['tracks'], np.full(c['n'], 9.)
    for s, S in (('left', 'L'), ('right', 'R')):
        A = R3.from_quat(T['leg'+S]['q']); B = A*R3.from_quat(T['knee'+S]['q']); K = np.array(T['leg'+S]['p'])+A.apply([0, -.35, 0]); F = K+B.apply([0, -.37, 0]); D = B*R3.from_quat(T['skate'+S]['q'])
        for n, *P in spots:
            if n.startswith(s):
                for p in P: low = np.minimum(low, ((F+D.apply(p)) if 'Skate' in n else (K+B.apply(p)))[:, 1])
    return (-low).round(4).tolist()
if __name__ == '__main__':
    root = sys.argv[1]; out = {}
    spots = json.loads(re.search(r'SPOTS = (.*);', open(os.path.join(root, 'src/game/GoalieSkate.js'), encoding='utf-8').read())[1].replace("'", '"'))
    for k, m in M.items():
        c, miss = build(m['keys'], goalie=True, base=ATT, loop=m.get('loop'), close=m.get('close', .4), src=m['fps'])
        c.update(name=m['name'], src=m['src'], v=0, rate=1, sfps=m['fps'], goalie=1)
        if k == 'attesa': c.pop('x', 0)
        c['lift'] = appoggio(c, spots)
        out[k] = c; print('alza', min(c['lift']), max(c['lift']), k, c['n'], round((c['n']-1)/c['fps'], 2), 's', 'x', c.get('x', [0])[-1], miss)
    f = os.path.join(root, 'src/game/GoalieMovesData.js')
    open(f, 'w', encoding='utf-8', newline='\n').write('// Generato da tools/generate_goalie_moves.py: il portiere che si sposta di lato, dal video. Non modificare a mano.\nwindow.HIL_GOALIE_MOVES=' + json.dumps(out, separators=(',', ':'), ensure_ascii=False) + ';\n'); print(os.path.getsize(f)//1024, 'KB')
