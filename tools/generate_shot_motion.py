"""Tiro di forza ricavato dal video videos/shot.mp4 -> tools/shot_motion.json (lo usa tools/build_shot3d_preview.py).

Nel video la testa esce presto dal quadro e il riconoscimento automatico delle articolazioni non funziona: le pose chiave
(KEYS) sono rilevate a mano sui fotogrammi, in pixel. Da lì:
1. fit: posizioni 3D che ricadono su quei punti con lunghezze umane degli arti, pattino d'appoggio e pala a terra, stecca rigida
2. FOLLOW: dopo il rilascio la telecamera segue il disco: la fine del gesto (accompagnamento e ritorno) è ricostruita, non dal video
3. scheletro: le direzioni di busto, gambe e braccia portate sui perni del gioco (come tools/generate_skate_motion.py)
Uso (dalla cartella del progetto):  python tools/generate_shot_motion.py .
"""
import json, os, sys
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter1d as gf
from scipy.optimize import least_squares
from scipy.sparse import lil_matrix
from scipy.spatial.transform import Rotation

R = lambda f: os.path.join(sys.argv[1], f)
J = ['HD', 'RS', 'LS', 'RE', 'LE', 'RW', 'LW', 'RH', 'LH', 'RK', 'LK', 'RA', 'LA', 'RT', 'LT', 'B']
I = {k: i for i, k in enumerate(J)}
# fotogramma: testa, spalle, gomito destro, mani (destra bassa, sinistra alta), anche, ginocchia, caviglie, punte, tallone della pala
_ = None
KEYS = {
 190: [(490,215),(400,380),(575,300),(330,570),_,(400,745),(490,500),(310,520),(470,530),(330,690),(600,640),(260,880),(610,870),(290,960),(690,940),(245,1060)],
 265: [(500,180),(400,350),(590,265),(310,560),_,(365,690),(485,450),(280,480),(470,480),(300,650),(580,600),(190,880),(655,860),(225,950),(730,920),(160,1030)],
 335: [(470,100),(350,270),(560,180),(250,490),_,(335,620),(490,385),(270,440),(450,420),(255,610),(540,560),(85,840),(640,800),(120,915),(720,870),(110,965)],
 385: [(430,70),(300,240),(530,120),(255,440),_,(355,560),(490,340),(240,400),(420,390),(270,640),(500,560),(25,780),(625,770),(10,870),(710,840),(125,925)],
 430: [(400,40),(255,200),(540,70),(290,400),_,(400,540),(585,270),(215,380),(400,380),(230,680),(480,570),(-40,720),(620,750),_,(710,820),(145,935)],
 480: [(370,20),(240,170),(545,50),(330,400),_,(460,540),(620,250),(190,370),(360,380),(210,690),(460,570),(-60,700),(600,730),_,(700,810),(150,905)],
 530: [(360,10),(270,160),(480,20),(390,350),_,(520,480),(640,170),(170,360),(330,370),(180,690),(450,560),(-90,690),(590,740),_,(690,800),(190,885)],
 585: [(350,10),(300,160),(450,0),(440,330),_,(595,440),(610,130),(150,370),(310,370),(170,690),(430,540),(-110,690),(570,720),_,(680,790),(310,880)],
 635: [(340,0),(325,160),(420,10),(460,320),_,(640,400),(580,120),(130,370),(290,380),(120,690),(430,540),(-150,690),(560,720),_,(660,790),(510,860)],
 648: [(300,0),(325,165),(390,20),(450,320),_,(630,390),(540,130),(90,390),(250,390),(50,680),(380,540),(-200,680),(510,720),_,(630,790),(650,870)],
 660: [(110,0),(150,165),(220,20),(280,320),_,(455,390),(330,150),(-80,390),(80,400),(-120,680),(200,540),(-370,680),(330,720),_,(430,790),(700,870)],
}
BONES = [('RS','LS',.38),('RH','LH',.24),('RS','RE',.30),('RE','RW',.31),('LS','LE',.30),('LE','LW',.31),('RH','RK',.44),('LH','LK',.44),('RK','RA',.44),('LK','LA',.44),('RA','RT',.19),('LA','LT',.19),('LW','B',1.42)]
PITCH = .14                                                  # la telecamera guarda un po' dall'alto
cp, sp = np.cos(PITCH), np.sin(PITCH)
F = sorted(KEYS); K = len(F)
# profondità di partenza (m, verso la telecamera): la destra del giocatore è il lato vicino
Z0 = dict(HD=.05,RS=.15,LS=-.15,RE=.25,LE=-.25,RW=.35,LW=.1,RH=.1,LH=-.1,RK=.2,LK=.0,RA=.05,LA=-.05,RT=.1,LT=.0,B=.6)
def fit():
    x0 = []
    for f in F:
        P = KEYS[f]; s = 540.; u0 = (P[I['RH']][0]+P[I['LH']][0])/2; v0 = P[I['LA']][1]+.15*s
        q = np.zeros((16, 3))
        for j, n in enumerate(J):
            z = Z0[n]
            if P[j] is None:
                if n == 'LE': a, b = P[I['LS']], P[I['LW']]; p = ((a[0]+b[0])/2+40, (a[1]+b[1])/2)
                else: a = P[I['RA']]; p = (a[0]-40, a[1]+60)
            else: p = P[j]
            q[j] = ((p[0]-u0)/s, ((v0-p[1])/s+z*sp)/cp, z)
        x0.append(np.concatenate([[np.log(s)], [0], q.ravel()]))
    x0 = np.array(x0)
    def res(x):
        x = x.reshape(K, -1); r = []
        for i, f in enumerate(F):
            P = KEYS[f]; s = np.exp(x[i, 0]); q = x[i, 2:].reshape(16, 3); u0 = (P[I['RH']][0]+P[I['LH']][0])/2; v0 = P[I['LA']][1]+.15*540+x[i, 1]*540
            for j, n in enumerate(J):
                if P[j] is None: continue
                w = 1/(.03 if n in ('RW','LW','B','LA','RA','RK','LK') else .05)
                r += [w*(s*q[j, 0]+u0-P[j][0])/s, w*(v0-s*(q[j, 1]*cp-q[j, 2]*sp)-P[j][1])/s]
            for a, b, l in BONES: r.append((np.linalg.norm(q[I[a]]-q[I[b]])-l)/.012)
            r.append((x[i, 0]-np.log(np.interp(f, [190, 335, 430], [530, 560, 590])))/.015)      # scala: dalla tibia davanti, vista quasi di piatto
            S = (q[I['RS']]+q[I['LS']])/2; H = (q[I['RH']]+q[I['LH']])/2
            r += [(np.linalg.norm(S-H)-.54)/.03, (np.linalg.norm(q[I['HD']]-S)-.25)/.03]
            r += [(q[I['LA'], 1]-.15)/.01, (q[I['B'], 1]-.05)/.015, H[2]/.05]
            if f <= 265: r.append((q[I['RA'], 1]-.15)/.02)
            r += list(np.cross(q[I['RW']]-q[I['LW']], (q[I['B']]-q[I['LW']])/1.42)/.02)              # la mano bassa sta sull'asta
            r += list((q[:, 2]-np.array([Z0[n] for n in J]))/.6)
            fw = np.array([np.cos(AZ), 0, np.sin(AZ)])                                              # ginocchia e punte in avanti
            for a, b, c in (('RH','RK','RA'), ('LH','LK','LA')): r.append(min(0, (q[I[b]]-(q[I[a]]+q[I[c]])/2)@fw-.03)/.05)
            r.append((q[I['RT'], 1]-q[I['RA'], 1]+.06)/.1 if P[I['RT']] is None else 0)
        # continuità: niente salti di profondità e di scala
        d = np.diff(x.reshape(K, -1), axis=0); r += list((d[:, 0]/.05)); r += list((d[:, 2:].reshape(K-1, 16, 3)[:, :, 2]/.15).ravel())
        return np.array(r)
    # ogni posa dipende solo da sé e dalle vicine: derivate calcolate a gruppi, molto più in fretta
    rng = np.random.default_rng(1); xa = x0.ravel()+rng.normal(0, .02, x0.size); ra = res(xa); M = lil_matrix((ra.size, xa.size), dtype=int)
    for j in range(xa.size):
        y = xa.copy(); y[j] += .3; M[np.nonzero(res(y) != ra)[0], j] = 1
        y[j] -= .6; M[np.nonzero(res(y) != ra)[0], j] = 1
    o = least_squares(res, x0.ravel(), loss='soft_l1', jac_sparsity=M, max_nfev=80, x_scale=1.)
    x = o.x.reshape(K, -1); print('costo', round(o.cost, 1), 'px/m', np.exp(x[:, 0]).round().astype(int).tolist())
    return x[:, 2:].reshape(K, 16, 3), res(o.x)
AZ = np.radians(25)                                          # direzione di corsa e di tiro: a destra e un po' verso la telecamera
nz = lambda v: v/np.linalg.norm(v, axis=-1, keepdims=True)
mat = lambda X, Y, Z: np.stack([X, Y, Z], -1)
ss = lambda a, b, v: (lambda u: u*u*(3-2*u))(np.clip((v-a)/(b-a), 0, 1))
def q4(M):
    q = Rotation.from_matrix(M).as_quat(); f = np.cumsum(np.r_[0, np.sum(q[1:]*q[:-1], 1) < 0]) % 2
    return np.where(f[:, None] == 1, -q, q)
def ik(S, T, pole, U, L):                                    # due ossa: direzioni di braccio (coscia) e avambraccio (tibia), quanto manca
    v = T-S; l = np.linalg.norm(v, axis=1); d = np.minimum(l, (U+L)*.992); n = v/l[:, None]
    e = nz(pole-np.sum(pole*n, 1)[:, None]*n); ca = (U*U+d*d-L*L)/(2*U*d); sa = np.sqrt(np.maximum(0, 1-ca**2))
    u = n*ca[:, None]+e*sa[:, None]; return u, (n*d[:, None]-u*U)/L, l-d
# secondi veri di ogni posa: nel video il gesto è al rallentatore
TIME = {190: 0, 265: .16, 335: .30, 385: .40, 430: .48, 480: .53, 530: .575, 585: .62, 635: .655, 648: .665, 660: .68}
RELEASE, END, FPS = .665, 1.45, 60

if __name__ == '__main__':
    q, _r = fit()
    rt = np.array([-np.sin(AZ), 0, np.cos(AZ)]); fw = np.array([np.cos(AZ), 0, np.sin(AZ)])
    G = np.stack([q@rt, q[..., 1], -(q@fw)], -1)                 # sistema del gioco: destra +X, avanti -Z
    g = lambda n: G[:, I[n]]
    S, H = (g('RS')+g('LS'))/2, (g('RH')+g('LH'))/2
    yaw = lambda a, b: np.degrees(np.unwrap(np.arctan2(g(a)[:, 2]-g(b)[:, 2], g(a)[:, 0]-g(b)[:, 0])))
    sh, hy = yaw('RS', 'LS'), yaw('RH', 'LH'); hy = np.minimum(hy, 48)
    # al rilascio si vede la schiena (il numero): le spalle, coperte dal braccio, sono più girate di quanto dicano i punti
    sh = np.minimum(sh, np.interp(F, [530, 585, 635, 648, 660], [90, 12, -16, -24, -28]))
    low = g('LA')[:, 1]                                          # il pattino sinistro resta a terra: altezze riferite a lui
    k = dict(t=[TIME[f] for f in F], sh=sh, hy=hy, trunk=nz(S-H), hip=H[:, 1]-low, LA=g('LA')-H, RA=g('RA')-H, RK=g('RK')-(g('RH')+g('RA'))/2, ray=g('RA')[:, 1]-low,
             LW=g('LW')-S, B=g('B')-g('LW'), RE=g('RE')-(g('RS')+g('RW'))/2, air=np.zeros(K), toe=np.tile([1., 0, .1], (K, 1)))
    k['RA'][:, 1] = 0
    # accompagnamento e ritorno (ricostruiti): stecca puntata al bersaglio, peso avanti, la gamba dietro rientra
    def key(t, **o):
        for n in k:
            v = np.asarray(t if n == 't' else o.get(n, k[n][-1]), float); k[n] = np.concatenate([np.asarray(k[n], float), v[None]])
    key(.75, sh=-36, hy=24, trunk=nz(np.array([-.05, .44, -.24])), RA=[.20, 0, .44], ray=.17, LW=[.02, -.20, -.30], B=[.02, -.42, -1.22], air=1, toe=[.6, .3, -.7])
    key(.86, sh=-42, hy=14, trunk=nz(np.array([-.04, .46, -.20])), RA=[.20, 0, .34], ray=.13, LW=[.05, -.24, -.27], B=[-.18, -.06, -1.28], air=1, toe=[-.2, .6, -.7], hip=.50)
    key(1.0, sh=-38, hy=10, trunk=nz(np.array([-.03, .47, -.18])), RA=[.20, 0, .20], ray=.06, LW=[.04, -.25, -.26], B=[-.16, -.12, -1.27], air=1, toe=[-.2, .5, -.8], hip=.54)
    key(1.25, sh=-6, hy=4, trunk=nz(np.array([0, .47, -.20])), LA=[-.17, -.60, -.10], RA=[.17, 0, .10], ray=0, RK=[.02, .05, -.2], LW=[-.02, -.33, -.27], B=[.35, -.85, -.95], air=0, toe=[.3, 0, -1], hip=.60)
    key(END, sh=0, hy=0, trunk=nz(np.array([0, .47, -.20])), LA=[-.15, -.62, -.02], RA=[.15, 0, .02], ray=0, RK=[.02, .05, -.2], LW=[-.02, -.35, -.26], B=[.33, -.85, -.95], air=0, toe=[.3, 0, -1], hip=.62)
    t = np.arange(0, END+1e-6, 1/FPS); N = len(t)
    D = {n: PchipInterpolator(k['t'], v, axis=0)(t) for n, v in k.items() if n != 't'}
    D = {n: gf(v, .9, axis=0, mode='nearest') for n, v in D.items()}
    UP = np.array([0, 1., 0]); one = np.ones(N); tr = {}
    # ---- bacino e gambe: distanze in scala con le gambe del modello
    UPL, LOW, SK, KS = .35, .2825, .2135, (.35+.2825)/.88
    hipP = np.stack([0*one, SK+KS*D['hip'], 0*one], 1)+[0, .03, 0]
    ry = lambda a: Rotation.from_euler('y', -np.asarray(a), degrees=True).as_matrix()
    Hip = ry(D['hy'])@Rotation.from_euler('x', np.full(N, -8), degrees=True).as_matrix(); HT = np.transpose(Hip, (0, 2, 1))
    # la gamba davanti deve arrivare a terra
    P0 = Hip@np.array([-.128, -.03, 0]); reach = np.sqrt(.622**2-np.sum((D['LA'][:, [0, 2]]*KS)**2, 1)); hipP[:, 1] = gf(np.minimum(hipP[:, 1], SK+reach-P0[:, 1]), 1.5)
    air = ss(.36, .46, t)*(1-ss(1.0, 1.2, t))                      # la gamba dietro è staccata da terra
    for s, x in (('L', -.128), ('R', .128)):
        P0 = hipP+Hip@np.array([x, -.03, 0]); a = D[s+'A']*KS; A = P0*[1, 0, 1]+a*[1, 0, 1]-np.array([x, 0, 0])*0
        if s == 'L': A[:, 1] = SK; pole = np.tile([-.15, .25, -1.], (N, 1))
        else: A[:, 1] = SK+KS*np.maximum(0, D['ray'])+.05*air; pole = D['RK']+[.05, 0, -.12]
        u, f, m = ik(P0, A, pole, UPL, LOW); y = -u; kn = np.arccos(np.clip(np.sum(u*f, 1), -1, 1))
        zl = nz(f-np.sum(f*u, 1)[:, None]*u); X = np.cross(y, zl)                                   # tibia piegata all'indietro (+Z)
        Lg = mat(X, y, zl); Kn = Rotation.from_euler('x', -kn).as_matrix(); Sh = Lg@Kn
        tr['leg'+s] = dict(q=q4(Lg), p=P0); tr['knee'+s] = dict(q=q4(Kn))
        flat = Rotation.from_euler('y', np.full(N, 8.) if s == 'L' else -24*(1-ss(.9, 1.2, t))-4, degrees=True).as_matrix()
        sw = Sh@Rotation.from_euler('x', np.full(N, -.35)).as_matrix(); c = 0*one if s == 'L' else air
        qa, qb = Rotation.from_matrix(flat), Rotation.from_matrix(sw)
        Ms = (qa*Rotation.from_rotvec((qa.inv()*qb).as_rotvec()*c[:, None])).as_matrix()
        # ruote mai sotto il pavimento
        an = P0+u*UPL+f*LOW; w = np.min([(an+Ms@np.array([0, -SK, z]))[:, 1] for z in (-.13, .13)], 0)
        tr['skate'+s] = dict(q=q4(np.transpose(Sh, (0, 2, 1))@Ms)); print('gamba', s, 'manca', m.max().round(3), 'ruote y', w.min().round(3), w.max().round(3), 'ginocchio°', np.degrees(kn).min().round(), np.degrees(kn).max().round(), 'ginocchio y', (P0+u*UPL)[:, 1].min().round(2))
    # ---- busto e testa
    ty = nz(D['trunk']); a = np.radians(D['sh']); sx = np.stack([np.cos(a), 0*a, np.sin(a)], 1); sx = nz(sx-np.sum(sx*ty, 1)[:, None]*ty)
    Bw = mat(sx, ty, np.cross(sx, ty)); BT = np.transpose(Bw, (0, 2, 1))
    tr['hip'] = dict(q=q4(Hip), p=hipP); tr['body'] = dict(q=q4(HT@Bw))
    tr['head'] = dict(q=q4(BT@Rotation.from_euler('YXZ', np.stack([0*t, -.12+0*t, 0*t], 1)).as_matrix()))      # lo sguardo resta sul bersaglio
    bp = hipP+Hip@np.array([0, .10, 0]); W = lambda v: bp+np.einsum('nij,j->ni', Bw, np.array(v, float))
    # ---- stecca: mano alta vicino a quella vera, pala a terra finché il disco non parte
    top = W([0, .58, 0])+D['LW']*1.05-UP*.14*(1-D['air'][:, None]);           # il busto del modello è più lungo
    top[:, 1] = np.minimum(top[:, 1], .98+.3*D['air']); REACH = 1.142+.09
    b = nz(D['B']); h = nz(b*[1, 0, 1])
    def ground(top, dy):
        y = np.clip(top[:, 1]-.035+dy, .05, REACH*.985); return h*(np.sqrt(REACH**2-y*y)/REACH)[:, None]-UP*(y/REACH)[:, None]
    # la mano alta non può stare più lontana del braccio
    shl, shr = W([-.265, .58, 0]), W([.265, .58, 0]); v = top-shl; l = np.linalg.norm(v, axis=1, keepdims=True); top = shl+v/l*np.minimum(l, .60)
    c = D['air'][:, None]; e0 = D['toe']; dy = 0*one
    def blade(d):                                                # -Y lungo l'asta, punta della lama (-Z) verso toe; punto più basso della lama
        ez = nz(e0-np.sum(e0*d, 1)[:, None]*d); Z = -ez; Y = -d; Q = mat(np.cross(Y, Z), Y, Z); sp_ = top-d*.12
        return Q, sp_, np.min([(sp_+np.einsum('nij,j->ni', Q, np.array(v)))[:, 1] for v in ((0, -1.26, 0), (-.03, -1.38, -.14), (-.03, -1.36, -.18))], 0)
    gaps = np.linspace(.26, .52, 27)
    for _i in range(16):
        d = nz(ground(top, dy)*(1-c)+b*c); Q, sp_, lo = blade(d); dy += np.where(c[:, 0] < .02, lo-.004, 0)
        # se il braccio destro non arriva all'asta, tutta la stecca si avvicina
        v = shr-(top+d*.36); l = np.linalg.norm(v, axis=1); v[:, 1] *= .15; top = top+v/l[:, None]*gf(np.maximum(0, l-.63), 1.5)[:, None]*.8
        v = top-shl; l = np.linalg.norm(v, axis=1, keepdims=True); top = shl+v/l*np.minimum(l, .62)
        # e la mano alta resta davanti al petto, non dentro
        v = np.einsum('nij,nj->ni', BT, top-bp); v[:, 2] = gf(np.minimum(v[:, 2], -.31), 1.2); top = bp+np.einsum('nij,nj->ni', Bw, v)
    d = nz(ground(top, dy)*(1-c)+b*c); Q, sp_, lo = blade(d)
    # la mano bassa scorre sull'asta dove il braccio arriva meglio
    far = np.stack([np.linalg.norm(top+d*x-shr, axis=1) for x in gaps], 1)
    cost = np.maximum(0, far-.62)*40+np.abs(gaps-.50)[None]; gap = gf(gaps[np.argmin(cost, 1)], 3); bot = top+d*gap[:, None]
    A = {}
    def arm(s, T, pole):
        base = np.array([-.265 if s == 'L' else .265, .58, 0]); u, f, m = ik(np.tile(base, (N, 1)), np.einsum('nij,nj->ni', BT, T-bp), np.einsum('nij,nj->ni', BT, pole), .29, .35)
        zl = -nz(f-np.sum(f*u, 1)[:, None]*u); y = -u; kn = np.arccos(np.clip(np.sum(u*f, 1), -1, 1))
        A['arm'+s] = q4(mat(np.cross(y, zl), y, zl)); A['elbow'+s] = q4(Rotation.from_euler('x', kn).as_matrix()); print('braccio', s, 'manca', m.max().round(3), 'a', t[m.argmax()].round(2))
    arm('L', top, np.tile([-.8, -.1, .35], (N, 1))); arm('R', bot, D['RE']+[.10, -.03, .06])
    print('braccio basso, distanza', far[::8].min(1).round(2)); print('pala y', lo[t < RELEASE].min().round(3), lo[t < RELEASE].max().round(3), 'dopo', lo[t >= RELEASE].max().round(2), 'mano alta y', top[:, 1].min().round(2), top[:, 1].max().round(2), 'apertura mani', gap.min().round(2), gap.max().round(2))
    mid = sp_+np.einsum('nij,j->ni', Q, np.array([-.02, -1.31, -.09])); puck = mid*[1, 0, 1]+[0, .0127, -.05]
    r = lambda v: np.asarray(v).round(4).tolist()
    vid = np.interp(t, [TIME[f] for f in F], F)
    json.dump(dict(fps=FPS, n=N, release=RELEASE, video=r(np.where(t <= .68, vid, 664)), vfps=57, tracks={a: {b: r(c) for a_, (b, c) in enumerate(v.items())} for a, v in tr.items()}, arms={a: r(v) for a, v in A.items()}, stick=dict(p=r(sp_), q=r(q4(Q))), puck=r(puck)),
              open(R('tools/shot_motion.json'), 'w'), separators=(',', ':'))
    # dati per il gioco: come sopra, senza l'aggancio al video
    d = json.load(open(R('tools/shot_motion.json')))
    open(R('src/game/ShotMotion.js'), 'w', encoding='utf-8', newline='\n').write('// Tiro di forza ricavato da un video: file generato da tools/generate_shot_motion.py, non modificare a mano.\nwindow.HIL_SHOT_MOTION = ' + json.dumps({k: d[k] for k in ('fps', 'n', 'release', 'tracks', 'arms', 'stick')}, separators=(',', ':')) + ';\n')
    print('fotogrammi', N)
