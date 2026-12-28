"""Esultanze e portiere ricavati dai video (videos/celebrations.mp4, videos/goalie skills.mp4) -> src/game/MotionClipsData.js

Le pose chiave sono lette a mano sui fotogrammi (il numero di fotogramma è il primo valore di ogni riga); le ossa del
modello le raggiungono con la cinematica inversa. Il ritorno al punto di partenza, che chiude il ciclo, non è nel video.
Sistema del giocatore: destra +X, alto +Y, avanti -Z, origine a terra. Mani: dal centro delle spalle, nel sistema del busto.
Il portiere del video ha il guantone a destra, il nostro a sinistra: il movimento è specchiato.
Uso (dalla cartella del progetto):  python tools/generate_video_moves.py .
"""
import json, os, sys
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter1d as gf
from scipy.spatial.transform import Rotation as R3, Slerp

FPS = 30
LOOP = None                                                    # (primo fotogramma del ciclo, fotogrammi del ritorno)
nz = lambda v: v/np.maximum(1e-9, np.linalg.norm(v, axis=-1, keepdims=True))
def basis(y, front, spare=(0, .05, -1)):                       # Y lungo -osso, davanti = -Z
    z = -(front-np.sum(front*y, 1)[:, None]*y); bad = np.linalg.norm(z, axis=1) < 1e-3; z[bad] = np.array(spare); z = nz(z-np.sum(z*y, 1)[:, None]*y)
    return np.stack([np.cross(y, z), y, z], -1)
def turn(y, front, sigma=3):                                   # come basis, ma quando l'osso si allinea a front la torsione non scatta di mezzo giro
    B = basis(y, front); w = np.linalg.norm(front-np.sum(front*y, 1)[:, None]*y, axis=1)/np.linalg.norm(front, axis=1); w = w*w+1e-3
    Z = B[:, :, 2].copy(); a = np.zeros(len(y))
    for i in range(1, len(y)):
        Z[i] = nz(Z[i-1]-Z[i-1]@y[i]*y[i]); a[i] = np.arctan2(np.cross(Z[i], B[i, :, 2])@y[i], Z[i]@B[i, :, 2])
    a = np.unwrap(a); a = gf(a*w, sigma, mode='nearest')/gf(w, sigma, mode='nearest')
    if LOOP:                                                   # l'ultimo fotogramma riparte dal primo del ciclo: stessa torsione
        i, k = LOOP; z = Z*np.cos(a)[:, None]+np.cross(y, Z)*np.sin(a)[:, None]
        e = np.arctan2(np.cross(z[-1], z[i])@y[-1], z[-1]@z[i]); x = np.clip((np.arange(len(y))-(len(y)-1-k))/k, 0, 1); a = a+e*x*x*(3-2*x)
    z = Z*np.cos(a)[:, None]+np.cross(y, Z)*np.sin(a)[:, None]; return np.stack([np.cross(y, z), y, z], -1)
def q4(M):
    q = R3.from_matrix(M).as_quat(); f = np.cumsum(np.r_[0, np.sum(q[1:]*q[:-1], 1) < 0]) % 2
    return np.where(f[:, None] == 1, -q, q)
def ik(S, T, pole, U, L):
    v = T-S; l = np.linalg.norm(v, axis=1); d = np.clip(l, abs(U-L)+.02, (U+L)*.995); n = nz(v)
    e = nz(pole-np.sum(pole*n, 1)[:, None]*n); c = np.clip((U*U+d*d-L*L)/(2*U*d), -1, 1)
    u = n*c[:, None]+e*np.sqrt(1-c*c)[:, None]; return u, nz(n*d[:, None]-u*U), l-d
T_ = lambda M: np.transpose(M, (0, 2, 1))
mv = lambda M, v: np.einsum('nij,nj->ni', M, v)

def build(keys, goalie=False, loop=None, base=None, close=.4, src=30):
    """keys: [fotogramma, {campi}] - un campo assente tiene il valore precedente. loop: fotogramma da cui il ciclo riparte."""
    d0 = dict(hip=[0, .8, 0], pel=[0, .1, 0], tor=[0, .15, 0], head=[0, .05], aL=[-.13, 0, 0], aR=[.13, 0, 0], fL=[.1, 0, 0], fR=[-.1, 0, 0], kL=[-.1, .2, -1], kR=[.1, .2, -1],
              pL=[-.15, 0, -1], pR=[.15, 0, -1], HL=[-.3, -.5, -.15], HR=[.3, -.5, -.15], eL=[-.7, -.5, .4], eR=[.7, -.5, .4], dir=[0, -1, -.3], toe=[0, 0, -1], g=.4, on=0, g2=.7, az=.4, x=0, hop=0, fl=1, yaw=0)
    if base: d0.update(base)
    rows, cur = [], dict(d0)
    for f, o in keys: cur = {**cur, **o}; rows.append((f, cur))
    t = np.array([(f-rows[0][0])/src for f, _ in rows]); ls = None
    if loop is not None:                                      # chiude il ciclo tornando alla posa di ripartenza
        i = [f for f, _ in rows].index(loop); ls = t[i]; t = np.r_[t, t[-1]+close]; rows.append((None, rows[i][1]))
    global LOOP
    n = int(round(t[-1]*FPS))+1; tt = np.arange(n)/FPS; D = {}; LOOP = None if ls is None else (int(round(ls*FPS)), int(close*FPS)+4)
    for k in [k for k in d0 if k not in ('stick', 'two', 'floor') and not isinstance(d0[k], str)]:
        v = np.array([np.atleast_1d(np.asarray(r[k], float)) for _, r in rows]); D[k] = gf(PchipInterpolator(t, v, axis=0)(np.minimum(tt, t[-1])), .7, axis=0, mode='nearest')
    one = np.ones(n); S_UP, S_FO, SH = (.26, .35, .31) if goalie else (.29, .35, .265); U, L = .35, .37 if goalie else .2825
    eul = lambda v: R3.from_euler('YXZ', np.stack([v[:, 0], -v[:, 1], -v[:, 2]], 1)).as_matrix()          # giro, piega avanti, inclinazione a destra
    Hip, Tor = eul(D['pel']), eul(D['tor']); hip = D['hip']; tr = {}
    bp = hip+mv(Hip, np.tile([0, .10, 0], (n, 1))); ch = lambda v: bp+mv(Tor, np.asarray(v, float)+[0, .58, 0])
    tr['hip'] = dict(q=q4(Hip), p=hip); tr['body'] = dict(q=q4(T_(Hip)@Tor))
    Hd = eul(np.stack([D['head'][:, 0], D['head'][:, 1], .6*D['tor'][:, 2]], 1)); tr['head'] = dict(q=q4(T_(Tor)@Hd))
    miss = {}
    for s, x in (('L', -.128), ('R', .128)):
        P0 = hip+mv(Hip, np.tile([x, 0, 0], (n, 1)))-[0, .03, 0]; F = D['f'+s]                              # piede: giro, punta in su (+), quanto segue la tibia
        flat = R3.from_euler('YXZ', np.stack([F[:, 0], F[:, 1], 0*one], 1)).as_matrix(); a = D['a'+s].copy()
        if not goalie: a[:, 1] += -np.min([(flat@np.array([0, y, z]))[:, 1] for y, z in ((-.2135, -.13), (-.2135, .13), (-.075, -.2325), (-.05, .13))], 0)   # altezza data dalla suola
        u, f, m = ik(P0, a, D['k'+s], U, L); miss['gamba'+s] = m.max()
        Th = turn(-u, D['k'+s]); Sn = turn(-f, D['p'+s] if goalie else D['k'+s]+.6*(u-np.sum(u*f, 1)[:, None]*f))
        c = np.clip(F[:, 2], 0, 1)[:, None]; A, B = R3.from_matrix(flat), R3.from_matrix(Sn); Sk = (A*R3.from_rotvec((A.inv()*B).as_rotvec()*c)).as_matrix()
        tr['leg'+s] = dict(q=q4(Th), p=P0); tr['knee'+s] = dict(q=q4(T_(Th)@Sn)); tr['skate'+s] = dict(q=q4(T_(Sn)@Sk))
    arms, W = {}, dict(L=ch(D['HL']), R=ch(D['HR'])); st = None
    if not goalie and 'stick' in base:                         # l'arbitro non ha la stecca
        hold, d = base['stick'], nz(D['dir']); g = D['g']
        if base.get('two'): other = 'R' if hold == 'L' else 'L'
        def reach(s, P):                                       # la mano non va oltre il braccio
            c = ch(np.tile([-SH if s == 'L' else SH, 0, 0], (n, 1))); v = P-c; l = np.linalg.norm(v, axis=1, keepdims=True); return c+v/l*np.minimum(l, .625)
        W[hold] = reach(hold, W[hold]); butt = W[hold]-d*g
        if base.get('floor'):                                  # pala a terra: la stecca si inclina finché la tocca
            dg = d; h = nz(d*[1, 0, 1]); y = np.clip(W[hold][:, 1]-.03, .05, .98*(1.30-g[:, 0])); r = (1.30-g[:, 0]); d = h*(np.sqrt(r*r-y*y)/r)[:, None]-np.array([0, 1, 0])*(y/r)[:, None]; d = nz(dg*(1-D['fl'])+d*D['fl']); butt = W[hold]-d*g
        if base.get('two'): W[other] = reach(other, butt+d*D['g2'])
        if base.get('toe') == 'fuori': D['toe'] = nz(d*[1, 0, 1])+[0, .4, 0]                              # punta della pala lontano dal corpo, come nel tiro vero
        ez = nz(D['toe']-np.sum(D['toe']*d, 1)[:, None]*d); Q = np.stack([np.cross(-d, -ez), -d, -ez], -1); st = dict(p=butt, q=q4(Q))
    for s in 'LR':
        b = np.array([-SH if s == 'L' else SH, .58, 0]); u, f, m = ik(np.tile(b, (n, 1)), mv(T_(Tor), W[s]-bp), D['e'+s], S_UP, S_FO); miss['braccio'+s] = m.max()
        Ar = turn(-u, -D['e'+s]); Fo = turn(-f, -D['e'+s]); arms['arm'+s] = q4(Ar); arms['elbow'+s] = q4(T_(Ar)@Fo)
    r = lambda v: np.asarray(v).round(4).tolist()
    out = dict(fps=FPS, n=n, f0=rows[0][0], f1=[f for f, _ in rows if f is not None][-1], loop=ls, tracks={k: {a: r(b) for a, b in v.items()} for k, v in tr.items()}, arms={k: r(v) for k, v in arms.items()})
    if st: out['hand'] = base['stick']; out['stick'] = {k: r(v) for k, v in st.items()}
    if goalie: out['az'] = r(D['az'][:, 0]); out['x'] = r(D['x'][:, 0])
    if np.any(D['yaw']): out['yaw'] = r(D['yaw'][:, 0])
    if st and base.get('toe') == 'fuori': out['blade'] = r(st['p']+d*1.27+nz(d*[1, 0, 1])*.08)
    if np.any(D['hop'] > 0): out['hop'] = r(D['hop'][:, 0])
    return out, {k: round(float(v), 3) for k, v in miss.items() if v > .03}

KNEEL = dict(hip=[.02, .48, 0], pel=[0, .05, 0], aL=[-.26, 0, -.36], fL=[.1, 0, 0], kL=[-.15, .5, -1], aR=[.17, 0, .28], fR=[0, -2.2, 0], kR=[.05, -1, -.25])
CEL = {
 'pugno_ginocchio': ('Pugno in ginocchio', dict(KNEEL, stick='L', HL=[-.34, .22, -.28], dir=[.32, .93, -.1], toe=[.6, -.2, -.6], g=.62, eL=[-.8, -.4, .3], eR=[.7, -.6, .4]), 2, [
   [2, dict(tor=[0, .10, .04], HR=[.33, .06, -.20])], [10, dict(HR=[.29, .20, -.34], tor=[.1, .16, .02])], [14, dict(HR=[.10, .24, -.40], tor=[.18, .20, 0])], [18, dict(HR=[.12, .20, -.40])],
   [22, dict(HR=[.22, .08, -.36], tor=[.05, .16, .08])], [28, dict(HR=[.30, -.18, -.24], tor=[-.05, .10, .22], HL=[-.38, .24, -.26], dir=[.2, .97, -.1])],
   [35, dict(HR=[.31, -.34, -.06], tor=[-.1, .06, .38])], [42, dict(HR=[.31, -.34, -.04], tor=[-.1, .06, .42], HL=[-.46, .20, -.20], dir=[.12, .99, -.05])]]),
 'lazo': ('Braccio a lazo', dict(stick='L', hip=[0, .80, 0], HL=[-.10, -.42, -.30], dir=[-.25, .95, -.05], toe=[-1, 0, -.3], g=.72, eL=[-.8, -.5, .4], eR=[.9, .1, .2]), 50, [
   [44, dict(HR=[.34, -.06, -.28], aL=[-.17, .08, .05])], [50, dict(HR=[.18, .16, -.36], aL=[-.16, 0, 0], aR=[.14, .02, -.05], tor=[.05, .12, 0])], [56, dict(HR=[.28, .40, -.18], aL=[-.18, 0, -.1], aR=[.15, .10, .12], fR=[-.1, -.4, 0], hip=[-.03, .79, 0])],
   [62, dict(HR=[.36, .40, -.10], HL=[-.05, -.42, -.32], dir=[-.12, .98, -.05], aR=[.15, .02, .05], fR=[-.1, 0, 0], hip=[0, .80, 0])], [68, dict(HR=[.32, .20, -.26], aL=[-.13, .10, .12], fL=[.1, -.4, 0], aR=[.14, 0, -.08], hip=[.03, .79, 0], tor=[-.05, .14, .04])],
   [76, dict(HR=[.24, .42, -.14], aL=[-.14, .14, .10], tor=[-.08, .12, .05])], [84, dict(HR=[.30, .50, -.10], aL=[-.13, 0, -.08], fL=[.1, 0, 0], aR=[.14, .16, .2], fR=[-.1, -.6, 0], hip=[-.03, .79, 0], HL=[-.12, -.42, -.30], dir=[-.25, .95, -.05])]]),
 'strappo': ('Strappo della maglia', dict(stick='R', hip=[.05, .84, 0], pel=[0, 0, -.05], aR=[.12, 0, 0], g=.62, toe=[-1, .2, 0], eL=[-1, .15, .15], eR=[1, .15, .15], aL=[-.18, .28, -.25], kL=[-.25, .6, -1], fL=[.1, .1, 0]), 87, [
   [87, dict(HR=[.09, -.24, -.30], HL=[-.09, -.24, -.30], dir=[-.55, .82, -.12], tor=[0, .16, 0])], [91, dict(HR=[.10, -.24, -.30], HL=[-.10, -.23, -.30], aL=[-.18, .32, -.28])], [96, dict(HR=[.24, -.22, -.28], HL=[-.26, -.19, -.28], dir=[-.5, .85, -.1], aL=[-.19, .36, -.30], tor=[0, .06, 0])],
   [104, dict(HR=[.38, -.18, -.24], HL=[-.40, -.15, -.24], dir=[-.4, .9, .05], tor=[0, -.04, .02], aL=[-.18, .34, -.30])], [115, dict(HR=[.40, -.17, -.22], HL=[-.42, -.14, -.22], dir=[-.33, .93, .1])], [126, dict(HR=[.39, -.20, -.24], HL=[-.41, -.17, -.24], aL=[-.17, .26, -.26], tor=[0, .0, .02])]]),
 'chitarra': ('Chitarra', dict(stick='L', hip=[0, .82, 0], g=.52, HL=[.04, -.26, -.32], dir=[-.52, -.83, -.18], toe=[-.5, .6, -.6], eL=[-.9, -.3, .3], eR=[.9, -.2, .3], head=[.05, .35], kR=[.3, .4, -1]), 137, [
   [129, dict(HR=[.18, -.02, -.32], aL=[-.10, 0, .05], aR=[.06, .08, .10], tor=[.05, .16, .05])], [133, dict(HR=[.12, -.16, -.32], hip=[0, .80, 0])], [137, dict(HR=[.18, -.02, -.32], aR=[.18, .06, -.15], hip=[0, .82, 0])], [141, dict(HR=[.12, -.16, -.32], aR=[.24, .10, -.24], hip=[-.02, .80, 0], tor=[.0, .10, .08])],
   [145, dict(HR=[.18, -.02, -.32], aR=[.27, .12, -.28], hip=[-.02, .82, 0])], [148, dict(HR=[.12, -.17, -.32], hip=[-.02, .80, 0])], [151, dict(HR=[.18, -.02, -.32], hip=[-.02, .82, 0])], [154, dict(HR=[.12, -.16, -.32], aR=[.26, .10, -.24], hip=[-.02, .80, 0], tor=[.05, .12, .06])]]),
 'bacio': ('Bacio in ginocchio', dict(KNEEL, stick='L', g=.34, HL=[-.42, .26, -.14], dir=[-.06, 1, 0], toe=[.4, 0, -1], eL=[-.8, -.4, .3], eR=[.55, -.9, -.1], head=[-.1, .05]), 166, [
   [157, dict(HR=[.17, -.08, -.32], tor=[0, .14, .22])], [161, dict(HR=[.11, .07, -.29], tor=[0, .16, .28])], [166, dict(HR=[.09, .10, -.27], tor=[0, .14, .34])], [180, dict(HR=[.10, .10, -.27], tor=[-.05, .12, .38], HL=[-.44, .28, -.12])], [190, dict(HR=[.12, .09, -.28], tor=[-.05, .10, .42])], [196, dict(HR=[.15, .04, -.32], tor=[-.05, .10, .40])]]),
 'saluto': ('Saluto militare', dict(stick='L', floor=1, hip=[-.03, .84, 0], g=.36, HL=[-.36, -.48, -.14], dir=[-.06, -.9, -.25], toe=[.8, 0, -.6], eL=[-.8, -.2, .5], eR=[1, .1, .05], aL=[-.13, 0, 0]), 198, [
   [198, dict(HR=[.40, -.10, -.16], aR=[.14, .10, .16], fR=[-.1, -.5, 0], tor=[.1, .16, .05])], [206, dict(HR=[.28, .08, -.28], aR=[.15, .18, -.02], fR=[-.1, -.4, 0], kR=[.2, .4, -1])], [214, dict(HR=[.155, .16, -.17], aR=[.30, .26, -.20], fR=[-.4, 0, 0], kR=[.7, .7, -.7], tor=[-.05, .04, -.05])],
   [222, dict(HR=[.15, .165, -.17], aR=[.60, .30, -.20], fR=[-.7, .2, 0], kR=[.4, .8, -.5], tor=[-.05, .0, -.12], hip=[-.05, .84, 0])], [226, dict(HR=[.16, .17, -.18], aR=[.62, .28, -.18])], [230, dict(HR=[.34, .42, -.14], aR=[.60, .24, -.14], tor=[-.1, .04, -.10], dir=[-.25, -.9, -.2])],
   [236, dict(HR=[.02, .02, -.50], aR=[.46, .16, -.08], fR=[-.4, 0, 0], tor=[.25, .16, -.04])]]),
 'pompa': ('Fucile a pompa', dict(KNEEL, stick='R', two=1, g=.24, g2=.76, toe=[-.2, .9, -.4], eL=[-.8, -.6, .3], eR=[.8, -.3, .6], tor=[-.05, .08, 0], head=[0, 0]), 239, [
   [239, dict(HR=[.17, -.38, -.30], dir=[-.66, .74, -.14])], [243, dict(HR=[.19, -.42, -.28])], [247, dict(HR=[.20, -.46, -.26], tor=[-.02, .10, .03])], [252, dict(HR=[.28, -.52, -.20], g2=.66, dir=[-.64, .76, -.12], tor=[-.10, .06, .07])], [257, dict(HR=[.28, -.51, -.20])], [262, dict(HR=[.18, -.42, -.28], g2=.76, tor=[-.02, .08, .02])], [266, dict(HR=[.16, -.38, -.30], dir=[-.6, .79, -.14])]]),
 'tribuna': ('Bacio alla tribuna', dict(stick='R', floor=1, hip=[0, .80, 0], g=.16, HR=[.13, -.46, -.32], dir=[-.12, -.9, -.4], toe=[.7, 0, -.7], eL=[-.65, -.9, 0], eR=[.8, -.3, .4]), 274, [
   [268, dict(HL=[-.06, -.10, -.34], aR=[.26, 0, -.05], aL=[-.12, .02, .05], tor=[-.05, .2, .03])], [274, dict(HL=[-.05, .07, -.30], aR=[.32, 0, 0], fR=[-.5, 0, 0], tor=[-.05, .18, .04])], [284, dict(HL=[-.08, .10, -.27], aR=[.24, 0, -.08], tor=[0, .10, .04], hip=[0, .83, 0])], [294, dict(HL=[-.12, .12, -.27], aR=[.10, 0, 0], fR=[-.1, 0, 0], tor=[.05, .04, .03])],
   [300, dict(HL=[-.16, .06, -.36])], [306, dict(HL=[-.24, -.06, -.52], tor=[.12, .08, 0])]]),
 'nome': ('Il nome sulla schiena', dict(stick='R', hip=[0, .83, 0], g=.50, HR=[.37, -.46, -.08], dir=[-.06, -.98, -.12], toe=[0, 0, -1], HL=[-.36, -.46, -.10], head=[0, .4], eL=[-.8, -.1, .5], eR=[.8, -.1, .5]), 308, [
   [308, dict(aL=[-.10, 0, .02], aR=[.12, .04, .10], fR=[-.1, -.3, 0], tor=[.04, .24, .03])], [318, dict(aR=[.10, .02, .06], hip=[-.02, .83, 0])], [328, dict(aL=[-.10, .05, .10], fL=[.1, -.3, 0], aR=[.10, 0, 0], fR=[-.1, 0, 0], hip=[.03, .83, 0], tor=[-.04, .22, -.03])], [340, dict(aL=[-.12, .01, .03], fL=[.1, 0, 0], HR=[.39, -.45, -.06], dir=[-.12, -.98, -.10])], [346, dict(aL=[-.12, 0, 0], hip=[0, .83, 0], HL=[-.40, -.42, -.08])]]),
 'cuore': ('Pugno sul cuore', dict(stick='L', floor=1, hip=[-.04, .80, 0], g=.12, HL=[-.36, -.50, .0], dir=[-.75, -.6, .1], toe=[-.5, 0, -.8], eL=[-.8, -.1, .6], eR=[1, -.2, .1], aR=[.36, 0, -.12], fR=[-.5, 0, 0], aL=[-.08, 0, .06], head=[.05, .02]), 349, [
   [349, dict(HR=[.16, -.05, -.30], tor=[0, .06, -.12])], [354, dict(HR=[.12, -.10, -.255])], [360, dict(HR=[.18, -.04, -.32], tor=[.0, .04, -.10])], [366, dict(HR=[.09, -.11, -.255], tor=[.04, .06, -.08])], [371, dict(HR=[.02, -.13, -.265], tor=[.08, .08, -.04])]]),
}
ST = dict(fL=[.35, 0, .35], fR=[-.35, 0, .35], kL=[-.25, .35, -1], kR=[.25, .35, -1], pL=[-.12, 0, -1], pR=[.12, 0, -1])
G = [
 [2, dict(ST, x=-.95, hip=[0, .62, 0], pel=[0, .15, 0], tor=[0, .42, 0], head=[0, .10], aL=[-.42, .21, 0], aR=[.36, .21, 0], HL=[-.33, -.36, -.30], HR=[.35, -.38, -.26], eL=[-.8, -.5, .3], eR=[.8, -.5, .4], az=.35)],
 [10, dict(x=-.60, aL=[-.55, .20, .05], aR=[.45, .21, 0], hip=[0, .60, 0])],
 [18, dict(x=-.18, hip=[0, .56, 0], tor=[0, .46, 0], aL=[-.56, .20, .05], aR=[.54, .20, .05], az=.55)],
 [22, dict(x=.02, hip=[0, .51, 0], aL=[-.60, .19, .05], az=.55)],
 [25, dict(x=.15, hip=[0, .42, 0], aL=[-.62, .03, .12], aR=[.56, .03, .12], kL=[.05, -1, -.75], kR=[-.05, -1, -.75], fL=[.3, 0, 1], fR=[-.3, 0, 1], pL=[0, .05, -1], pR=[0, .05, -1], HL=[-.30, -.44, -.30], az=.1, tor=[-.15, .40, 0])],
 [28, dict(x=.30, hip=[0, .41, 0], HL=[-.20, -.46, -.36], tor=[-.35, .42, .02], head=[-.45, .12])],
 [34, dict(x=.55, tor=[-.75, .40, .02], pel=[-.35, .1, 0], head=[-1.1, .1], HL=[-.14, -.46, -.36], az=-.5)],
 [40, dict(x=.72, tor=[-1.0, .38, 0], pel=[-.6, .1, 0], HL=[-.16, -.42, -.38], head=[-1.3, .1], az=-.9)],
 [44, dict(x=.82, hip=[0, .44, 0], aR=[.40, .19, -.10], kR=[.6, .4, -.6], fR=[-.8, 0, .4], pR=[.6, 0, -.8], aL=[-.45, .12, .25], HL=[-.18, -.44, -.36])],
 [48, dict(x=.86, hip=[0, .47, 0], aR=[.48, .2135, -.12], kR=[.7, .8, -.5], fR=[-1.2, 0, 0], pR=[1, 0, -.4], aL=[-.30, .12, .28], pL=[.5, 0, -1], pel=[-.8, .15, 0], tor=[-1.05, .50, 0])],
 [52, dict(aR=[.44, .2135, -.12])],
 [58, dict(x=.74, hip=[-.02, .48, 0], aL=[-.34, .20, .10], kL=[.2, .5, -.8], fL=[0, 0, .3], pL=[-.1, 0, -1], aR=[.22, .13, .22], kR=[.5, -1, -.4], pR=[.8, 0, -.6], fR=[-.6, 0, 1], tor=[-1.0, .62, 0], HL=[-.10, -.42, -.40], az=-1.0)],
 [64, dict(hip=[-.02, .44, 0], aL=[-.55, .19, .08], tor=[-.95, .72, 0], head=[-1.35, .1])],
 [70, dict(x=.68, hip=[-.02, .41, 0], aL=[-.64, .18, .05])],
 [76, dict(x=.66)],
 [82, dict(x=.62, hip=[-.04, .50, 0], aL=[-.48, .20, .06], tor=[-.95, .70, 0])],
 [88, dict(x=.58, hip=[-.02, .62, 0], aL=[-.36, .2135, .06], fL=[-.4, 0, 0], aR=[.20, .24, .12], kR=[.5, .2, -.8], fR=[-.8, 0, .3], pel=[-.7, .2, 0], tor=[-.95, .66, 0])],
 [94, dict(x=.52, hip=[0, .66, 0], aL=[-.32, .2135, .06], aR=[.18, .2135, 0], fR=[-.8, 0, 0])],
 [100, dict(x=.42, hip=[0, .66, 0], tor=[-.85, .64, 0], pel=[-.6, .2, 0], head=[-1.1, .1])],
 [106, dict(x=.22, hip=[0, .66, 0], tor=[-.45, .48, 0], pel=[-.25, .15, 0], head=[-.55, .08], aL=[-.30, .2135, 0], aR=[.24, .2135, .08], kL=[-.2, .3, -1], kR=[.3, .3, -1], pR=[.35, 0, -1], fL=[.1, 0, .1], fR=[-.5, 0, .1], HL=[-.14, -.38, -.40], HR=[.36, -.40, -.26], az=-.1)],
 [110, dict(x=.02, hip=[0, .63, 0], tor=[-.2, .44, 0], pel=[-.1, .15, 0], head=[-.3, .08], aL=[-.32, .21, 0], aR=[.42, .20, .02], pR=[.15, 0, -1])],
 [114, dict(ST, x=-.08, hip=[0, .58, 0], tor=[-.1, .42, 0], pel=[0, .15, 0], aL=[-.54, .20, .10], aR=[.46, .20, 0], HL=[-.20, -.40, -.38], az=.15)],
 [118, dict(x=-.14, hip=[.02, .52, 0], aL=[-.70, .18, .12], aR=[.52, .19, 0], tor=[-.05, .40, .04], HL=[-.33, -.44, -.28], head=[-.35, .15])],
 [122, dict(x=-.10, hip=[.02, .42, 0], aL=[-.62, .04, .14], kL=[.05, -1, -.75], fL=[.3, 0, 1], pL=[0, .05, -1], aR=[.70, .16, -.02], fR=[-.5, 0, .7], kR=[.1, .5, -1], pR=[.1, .1, -1], tor=[-.1, .38, .08], HL=[-.38, -.46, -.24], HR=[.42, -.44, -.28], az=.3)],
 [126, dict(x=-.04, hip=[.03, .39, 0], aR=[.78, .13, -.04], tor=[-.15, .40, .12], head=[-.55, .22], HR=[.44, -.44, -.28], az=.05)],
 [130, dict(x=.0, hip=[.03, .40, 0], tor=[-.1, .38, .10], az=-.1)],
 [134, dict(ST, x=.02, hip=[.02, .43, 0], aL=[-.70, .17, .08], aR=[.72, .16, 0], HL=[-.36, -.42, -.28])],
 [138, dict(x=.03, hip=[0, .47, 0], aL=[-.70, .18, .06], aR=[.66, .18, 0], tor=[-.05, .50, .02], HL=[-.27, -.40, -.36], az=-.05)],
 [142, dict(x=.10, hip=[0, .50, 0], aL=[-.70, .18, .06], aR=[.52, .19, 0], HL=[-.14, -.38, -.40], tor=[-.2, .5, .02], head=[-.45, .12])],
 [146, dict(x=.16, hip=[0, .52, 0], aL=[-.68, .19, .06], aR=[.28, .21, -.04], HL=[-.06, -.36, -.42], tor=[-.3, .5, .02])],
 [152, dict(x=.22, hip=[0, .50, 0], aL=[-.60, .19, .05], aR=[.56, .19, .03], HL=[-.16, -.40, -.40], tor=[-.15, .52, 0], head=[-.25, .10], az=.2)],
 [160, dict(x=.22, hip=[0, .47, 0], aL=[-.62, .19, .05], aR=[.60, .19, .05], tor=[-.05, .56, 0], HL=[-.20, -.42, -.40], HR=[.36, -.40, -.30], az=.35, head=[-.1, .10])],
 [172, dict(x=.18, hip=[0, .465, 0])],
 [186, dict(x=-.28, hip=[0, .45, 0], tor=[0, .60, 0], head=[0, .08], HR=[.34, -.42, -.34], az=.7)],
 [192, dict(x=-.42, hip=[0, .43, 0], HR=[.26, -.46, -.40], az=1.05)],
 [196, dict(x=-.55, hip=[0, .37, 0], tor=[.1, .58, .08], HR=[.24, -.52, -.34], az=1.25, aL=[-.52, .20, .02], kL=[-.5, 1, -.5], fL=[.5, 0, .1], pL=[-.3, 0, -1], aR=[.55, .02, .12], kR=[-.25, -1, -.8], fR=[-.3, 0, 1], pR=[0, .05, -1], HL=[-.34, -.24, -.38])],
 [200, dict(x=-.55, hip=[.04, .37, 0], aL=[-.50, .09, .02], tor=[.25, .50, .18], head=[.35, .10], HR=[.26, -.55, -.22], az=1.42, HL=[-.44, -.10, -.34])],
 [206, dict(x=-.52, hip=[.05, .37, 0], tor=[.35, .46, .24], head=[.75, .08], HL=[-.54, .02, -.22])],
 [216, dict(x=-.50, tor=[.35, .46, .24], az=1.45, HL=[-.56, -.02, -.20])],
 [220, dict(hip=[.04, .38, 0], HR=[.26, -.50, -.28], az=1.3, tor=[.3, .46, .18], HL=[-.52, -.10, -.22])],
 [224, dict(HR=[.16, -.40, -.42], az=.95, tor=[.25, .46, .10], head=[.35, .22])],
 [228, dict(x=-.58, HR=[.16, -.38, -.42], az=.85, HL=[-.46, -.20, -.24])],
 [232, dict(x=-.64, hip=[.02, .41, 0], HR=[.28, -.44, -.32], az=.75, tor=[.15, .38, .04], head=[.1, .15])],
 [236, dict(x=-.62, hip=[0, .45, 0], tor=[.05, .26, 0], HR=[.36, -.42, -.24], az=.6, HL=[-.38, -.34, -.22])],
 [240, dict(ST, x=-.52, hip=[0, .58, 0], tor=[0, .30, .02], aL=[-.50, .20, .04], aR=[.56, .19, .04], az=.5)],
 [244, dict(x=-.40, hip=[0, .68, 0], tor=[0, .30, 0], aL=[-.46, .20, .02], aR=[.44, .20, .02], HL=[-.36, -.38, -.22], az=.4)],
 [252, dict(x=-.42, hip=[0, .74, 0], tor=[0, .24, 0], aL=[-.38, .21, 0], aR=[.38, .21, 0], fL=[.25, 0, .15], fR=[-.25, 0, .15], az=.3)],
 [262, dict(x=-.50, hip=[0, .81, 0], tor=[0, .10, 0], aL=[-.28, .2135, 0], aR=[.28, .2135, 0], HL=[-.38, -.50, -.10], HR=[.40, -.46, -.12], az=0, head=[0, .05])],
 [274, dict(x=-.55, hip=[0, .85, 0], tor=[0, .04, 0], aL=[-.20, .2135, 0], aR=[.20, .2135, 0], fL=[.2, 0, 0], fR=[-.2, 0, 0], HL=[-.36, -.55, -.04], HR=[.38, -.50, -.06], az=-.2)],
 [284, dict(x=-.55)],
]
if __name__ == '__main__':
    root = sys.argv[1]; out = dict(cel={}, goalie=None)
    for k, (name, base, loop, keys) in CEL.items():
        c, m = build(keys, base=base, loop=loop, close=.35); c['name'] = name; out['cel'][k] = c; print(k, c['n'], m)
    out['goalie'], m = build(G, goalie=True); print('portiere', out['goalie']['n'], m)
    # quanto alzare il portiere perché gambali e pattini poggino a terra: misurato sul modello vero (vertice più basso) ogni 3 fotogrammi
    lf = os.path.join(root, 'tools/goalie_lift.json')
    if os.path.exists(lf): v = json.load(open(lf)); n = out['goalie']['n']; out['goalie']['lift'] = gf(np.interp(np.arange(n), np.arange(len(v))*3, v), 1.2, mode='nearest').round(4).tolist()
    f = os.path.join(root, 'src/game/MotionClipsData.js'); s = json.dumps(out, separators=(',', ':'), ensure_ascii=False)
    open(f, 'w', encoding='utf-8', newline='\n').write('// Generato da tools/generate_video_moves.py: esultanze (cel) e mosse del portiere (goalie) dai video. Non modificare a mano.\nwindow.HIL_VIDEO_MOVES=' + s + ';\n'); print(os.path.getsize(f)//1024, 'KB')
