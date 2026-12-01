"""Bastone del portiere modellato: models/ccm_premier_goaliestick.blend -> src/game/GoalieStickModel.js.

Il file .blend (Blender 3.0) si legge senza Blender (tools/blend_reader.py). Oggetti usati:
  Cube      bastone (materiale 'stick': asta, paletta e lama) e pomello ('rubber')
  Cube.002  nastro sulla lama ('blade_tape')
Cube.001 (copia a bassa risoluzione) e i piani 'black' (sfondi di riferimento) sono ignorati.
Solo le forme: marchi e grafiche li mette il gioco (asta con la linea di stecche, paletta con goaliePaddleTexture).

Sistema del gioco (stickGroup, come il bastone disegnato in index.html): asta lungo -Y con il pomello in alto
(y 0,195), lama in fondo verso -Z. Il modello ha l'angolo vero fra asta e lama (~126 gradi): con l'asta
verticale la lama scende in avanti; nel gioco updateSkaterStickPose la appoggia piatta a terra
usando 'meta' (tallone, punta e direzione della lama, punto di presa).

Uso (dalla cartella del progetto): python tools/generate_goalie_stick.py .
Richiede numpy.
"""
import sys, os, io, json, math
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blend_reader import mesh_objects  # noqa: E402
import generate_helmets as GH  # noqa: E402

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
SRC = os.path.join(ROOT, 'models', 'ccm_premier_goaliestick.blend')
OUT_JS = os.path.join(ROOT, 'src', 'game', 'GoalieStickModel.js')
SCALE = 0.72                 # unità del modello -> metri (asta+paletta+lama ~1,49 m, come il bastone disegnato)
TOP_Y = 0.195                # sommità del pomello nel sistema della stecca
PADDLE_TOP = 0.15            # quota (modello, z) dove finisce la paletta e inizia l'asta
BLADE_TOP = -0.47            # sotto: lama
LOD = {'shaft': 260, 'paddle': 700, 'blade': 700, 'knob': 260, 'tape': 500}
# crediti del modello (schermata Crediti del gioco): da compilare con autore, pagina e licenza della fonte;
# finché 'author' è vuoto la voce non compare
CREDIT = {'title': 'CCM Premier goalie stick', 'author': '', 'url': '', 'license': ''}


def rot_between(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b)
    v = np.cross(a, b); c = float(np.dot(a, b))
    if np.linalg.norm(v) < 1e-9: return np.eye(3)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + K + K @ K * (1 / (1 + c))


def main():
    objs = {o['name']: o for o in mesh_objects(SRC)}
    stick, tape = objs['Cube'], objs['Cube.002']
    to_game = lambda V: np.c_[V[:, 0], V[:, 2], -V[:, 1]]        # (x, y, z) Blender -> (x, z, -y): alto +Y, lama verso -Z

    Vs, Vt = to_game(stick['V']), to_game(tape['V'])
    zc = stick['V'][stick['F']].mean(1)[:, 2]                    # quota (modello) del centro di ogni triangolo
    is_rubber = stick['mat'] == stick['material_names'].index('rubber')

    # asse dell'asta (solo il tratto dritto sopra la paletta): retta ai minimi quadrati
    sv = stick['V']
    sel = (sv[:, 2] > 0.25) & (sv[:, 2] < 0.95)
    P = Vs[sel]; c = P.mean(0)
    u = np.linalg.svd(P - c)[2][0]
    if u[1] < 0: u = -u
    R = rot_between(u, np.array([0.0, 1.0, 0.0]))                # asta verticale
    T = lambda V: ((V - c) @ R.T) * SCALE
    Vs2, Vt2 = T(Vs), T(Vt)
    off = np.array([0.0, TOP_Y - Vs2[:, 1].max(), 0.0])          # asse in x = z = 0, pomello in cima a TOP_Y
    Vs2 += off; Vt2 += off

    # tallone e punta del bordo inferiore della lama: il tallone è il punto più basso più vicino all'asta,
    # la punta il punto più basso dell'ultimo tratto (la lama ha un leggero rocker, la punta sale di ~4 cm)
    low = sv[:, 2] < sv[:, 2].min() + 0.006
    hi_ = np.where(low)[0][np.argmin(sv[low, 1])]
    tip = sv[:, 1] > sv[:, 1].max() - 0.03
    ti_ = np.where(tip)[0][np.argmin(sv[tip, 2])]
    heel, toe = Vs2[hi_], Vs2[ti_]
    blade_dir = (toe - heel) / np.linalg.norm(toe - heel)
    lie = math.degrees(math.acos(float(np.dot(blade_dir, [0, 1, 0]))))
    print('angolo asta-lama', round(lie, 1), 'gradi; tallone', np.round(heel, 3), 'punta', np.round(toe, 3))

    Fs = stick['F']
    roles = {
        'knob': Fs[is_rubber],
        'blade': Fs[~is_rubber & (zc < BLADE_TOP)],
        'paddle': Fs[~is_rubber & (zc >= BLADE_TOP) & (zc < PADDLE_TOP)],
        'shaft': Fs[~is_rubber & (zc >= PADDLE_TOP)],
    }
    parts = {}
    for r, F in roles.items():
        used = np.unique(F); remap = -np.ones(len(Vs2), dtype=np.int64); remap[used] = np.arange(len(used))
        parts[r] = GH.weld([(Vs2[used], remap[F])], 1e-5)
    parts['tape'] = GH.weld([(Vt2, tape['F'])], 1e-5)

    # UV: asta come lo stick dei giocatori (u attorno all'asse, v lungo l'asta dal basso), paletta piatta di fianco
    sV, sF = parts['shaft']; ylo, yhi = sV[:, 1].min(), sV[:, 1].max()

    def shaft_uv(Vv, Ff):
        Pp = Vv[Ff]
        out = np.zeros((len(Ff), 3, 2))
        a = np.arctan2(Pp[..., 2], Pp[..., 0])
        out[..., 0] = 0.5 + a / (2 * math.pi)
        for fi in range(len(Ff)):
            uu = out[fi, :, 0]
            if uu.max() - uu.min() > 0.5: out[fi, :, 0] = np.where(uu < 0.5, uu + 1, uu)
        out[..., 1] = (Pp[..., 1] - ylo) / (yhi - ylo)
        return out
    pV, _ = parts['paddle']
    plo, phi = pV.min(0), pV.max(0)

    def paddle_uv(Vv, Ff):
        Pp = Vv[Ff]
        out = np.zeros((len(Ff), 3, 2))
        out[..., 0] = (Pp[..., 2] - plo[2]) / (phi[2] - plo[2])
        out[..., 1] = (Pp[..., 1] - plo[1]) / (phi[1] - plo[1])
        return out

    print('bastone del portiere')
    order = ['shaft', 'paddle', 'blade', 'knob', 'tape']
    model = GH.build({r: parts[r] for r in order}, {'hi': dict(LOD)}, {'shaft': shaft_uv, 'paddle': paddle_uv}, order)
    model['lods']['lo'] = model['lods']['hi']
    model['meta'] = {
        'heel': [round(float(x), 4) for x in heel], 'toe': [round(float(x), 4) for x in toe],
        'bladeDir': [round(float(x), 4) for x in blade_dir], 'top': TOP_Y,
        'paddle': [round(float(plo[1]), 4), round(float(phi[1]), 4)]
    }
    push = ('    (D.credits = D.credits || []).push(' + json.dumps(CREDIT, ensure_ascii=False) + ');\n') if CREDIT['author'] else ''
    js = ('// GENERATO da tools/generate_goalie_stick.py da models/ccm_premier_goaliestick.blend: non modificare a mano.\n'
          '// Solo le forme del bastone del portiere: marchi e grafiche li aggiunge il gioco.\n'
          '(function () {\n'
          '    const D = window.HIL_HELMET_DATA = window.HIL_HELMET_DATA || {};\n'
          '    D.goalieStick = ' + json.dumps(model, separators=(',', ':')) + ';\n'
          + push +
          '})();\n')
    io.open(OUT_JS, 'w', encoding='utf-8').write(js)
    print(f'scritto {OUT_JS} ({len(js) // 1024} KB)')


if __name__ == '__main__':
    main()
