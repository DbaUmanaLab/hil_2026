"""Gesti del cambio portiere (videos/goalie swap.mp4) -> src/game/GoalieSwapData.js (scene e regole: src/game/GoalieSwap.js)

Stesso metodo di tools/generate_final_moves.py: pose chiave lette sui fotogrammi (secondi del video), il resto con la cinematica
inversa. Uso (dalla cartella del progetto):  python tools/generate_goalie_swap_moves.py .
"""
import json, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from generate_video_moves import build, nz, q4
from generate_contact_moves import world
from generate_goal_moves import track, E, GUP

T = lambda s: round(s*30, 2)
SK = dict({**GUP, **E}, hip=[0, .83, 0], pel=[0, .22, 0], tor=[.04, .56, 0], head=[0, .06], HR=[.24, -.34, -.34], dir=[.02, -.66, -.75], toe=[-1, 0, -.2], HL=[-.36, -.40, -.06])
RL = dict(aL=[-.15, .2135, -.12], fL=[.1, 0, 0], aR=[.30, .27, .40], fR=[-.45, -.55, .2], hip=[-.04, .81, 0], tor=[.10, .58, .03])      # spinge col destro
LL = dict(aR=[.15, .2135, -.12], fR=[-.1, 0, 0], aL=[-.30, .27, .40], fL=[.45, -.55, .2], hip=[.04, .81, 0], tor=[-.04, .58, -.03])     # spinge col sinistro
G0 = dict(aL=[-.17, .2135, -.02], aR=[.17, .2135, .02], fL=[.15, 0, 0], fR=[-.15, 0, 0], hip=[0, .84, 0], tor=[.03, .54, 0])
ST = dict({**GUP, **E}, hip=[0, .92, 0], tor=[0, .10, 0], HL=[-.36, -.46, -.16], HR=[.38, -.46, -.16], dir=[-.10, -.95, -.28], toe=[-1, 0, -.2])
BAR = dict(hip=[0, .90, .02], pel=[0, .12, 0], tor=[0, .24, 0], WR=[.50, 1.43, -.42], WL=[-.50, 1.42, -.42], dir=[0, -1, -.02], head=[-.10, .02], eL=[-.9, .1, .3], eR=[.9, .1, .3])
G = {
 'gkpattina': dict(name='Portiere: pattinata d’ingresso, busto avanti', loop=T(8.40), close=.30, base=SK, keys=[
   [T(8.40), dict(RL)], [T(8.68), dict(G0)], [T(8.95), dict(LL)], [T(9.22), dict(G0)]]),
 'gktocca': dict(name='Portiere: entra e tocca il guantone di chi esce', base=SK, keys=[
   [T(7.72), dict(LL, head=[.25, .02])], [T(7.98), dict(G0, head=[.45, -.08], HL=[-.44, -.22, -.26])], [T(8.20), dict(RL, head=[.50, -.10], HL=[-.56, -.06, -.22], tor=[.16, .50, .02])], [T(8.36), dict(HL=[-.57, -.10, -.08], head=[.40, -.04])], [T(8.62), dict(G0, HL=[-.44, -.34, .0], head=[.10, .04])], [T(8.95), dict(LL, HL=[-.36, -.40, -.06], head=[0, .06])]]),
 'gktoccaR': dict(name='Come gktocca, col bloccatore: la balaustra è alla sua destra', base=SK, keys=[
   [T(7.72), dict(RL, head=[-.25, .02])], [T(7.98), dict(G0, head=[-.45, -.08], HR=[.38, -.24, -.30], dir=[-.14, -.76, -.63])], [T(8.20), dict(LL, head=[-.50, -.10], HR=[.54, -.10, -.24], dir=[-.30, -.84, -.45], tor=[-.16, .50, -.02])], [T(8.36), dict(HR=[.55, -.14, -.12], head=[-.40, -.04])], [T(8.62), dict(G0, HR=[.34, -.32, -.26], dir=[-.06, -.72, -.69], head=[-.10, .04])], [T(8.95), dict(RL, HR=[.24, -.34, -.34], dir=[.02, -.66, -.75], head=[0, .06])]]),
 'gkcede': dict(name='Portiere che esce: guantone aperto, poi lo segue con lo sguardo', base=ST, keys=[
   [T(7.40), dict(HL=[-.40, -.40, -.20], head=[-.50, .05])], [T(7.72), dict(HL=[-.48, -.26, -.30], HR=[.42, -.42, -.18], head=[-.45, .10])], [T(8.06), dict(HL=[-.42, -.10, -.42], head=[-.20, .12], tor=[-.05, .14, 0])], [T(8.23), dict(HL=[-.40, -.08, -.44], head=[.05, .12])],
   [T(8.40), dict(HL=[-.42, -.18, -.40], head=[.30, .10])], [T(8.74), dict(HL=[-.42, -.38, -.22], head=[.60, .06], tor=[.10, .10, 0])], [T(9.30), dict(HL=[-.36, -.46, -.16], head=[.62, .14])], [T(9.90), dict(head=[.35, .34], tor=[.05, .18, 0])], [T(10.6), dict(head=[.10, .42], tor=[0, .22, 0])]]),
 'gkconcentra': dict(name='Portiere: guarda in alto, poi abbassa la testa e si concentra', base=ST, keys=[
   [T(10.35), dict(head=[-.35, -.02], tor=[-.06, .08, 0])], [T(10.8), dict(head=[-.28, -.14], hip=[-.02, .92, 0], HL=[-.38, -.42, -.22])], [T(11.4), dict(head=[.02, -.18], hip=[.01, .92, 0], tor=[0, .06, 0])], [T(11.75), dict(head=[.05, -.06])],
   [T(12.05), dict(head=[0, .70], tor=[.02, .34, 0], hip=[0, .88, .02], HL=[-.30, -.44, -.26], HR=[.32, -.44, -.26])], [T(12.35), dict(head=[-.02, .82], tor=[0, .42, 0], hip=[0, .85, .03])], [T(12.65), dict(tor=[.02, .30, 0], hip=[0, .88, .02], head=[0, .66])], [T(12.95), dict(tor=[0, .42, 0], hip=[0, .84, .03], head=[0, .78])],
   [T(13.45), dict(tor=[0, .40, 0], hip=[0, .82, .03], head=[0, .14], aL=[-.27, .2135, 0], aR=[.27, .2135, 0], HL=[-.36, -.38, -.28], HR=[.34, -.40, -.26], dir=[-.10, -.90, -.42])]]),
 # il giro su sé stesso (di spalle -> verso la pista) lo fa la scena: giro = [da, a] in secondi del gesto
 'gktraversa': dict(name='Portiere: appoggiato alla traversa, si gira e prende la stecca a due mani', giro=[1.25, 2.65], suolo=[1.35, 2.5], base=dict(ST, **BAR), keys=[
   [T(21.10), dict(head=[.20, .0])], [T(21.60), dict(head=[.0, .04])], [T(22.20), dict(head=[.02, .10], hip=[.01, .90, .02])], [T(22.55), dict(head=[.45, .02])], [T(22.90), dict(WL=[-.42, 1.30, -.34], tor=[.20, .16, 0], head=[.60, .0])],
   [T(23.30), dict(HL=[-.38, -.34, -.24], WR=[.40, 1.36, -.36], pel=[0, .06, 0], hip=[0, .92, 0], tor=[.10, .10, 0], head=[.40, .04])], [T(23.75), dict(HL=[-.30, -.20, -.36], HR=[.30, -.26, -.32], dir=[.20, -.95, -.22], eL=[-.8, -.5, .3], eR=[.8, -.5, .4], tor=[0, .08, 0], head=[.10, .05])],
   [T(24.10), dict(HR=[.17, -.34, -.38], dir=[.68, -.66, -.30], HL=[-.24, .06, -.34], head=[-.10, .02])], [T(24.40), dict(HR=[.18, -.33, -.38], dir=[.78, -.54, -.30], HL=[-.26, .02, -.34], head=[-.25, .0])], [T(24.75), dict(HR=[.20, -.30, -.36], dir=[.62, -.72, -.30], HL=[-.34, -.18, -.34], head=[-.15, .02])],
   [T(25.00), dict(HL=[-.06, -.22, -.42], HR=[.16, -.30, -.36], head=[.0, .10])], [T(25.30), dict(HL=[.02, -.26, -.40], head=[.05, .08])], [T(25.60), dict(HL=[-.10, -.02, -.40], head=[.05, -.02])], [T(26.20), dict(HL=[-.34, -.42, -.24], HR=[.36, -.44, -.20], dir=[-.05, -.94, -.32], head=[0, .05])]]),
}
if __name__ == '__main__':
    root = sys.argv[1]; out = {}
    for k, m in G.items():
        c, miss = build(world(m['keys'], m['base']), goalie=True, base=m['base'], loop=m.get('loop'), close=m.get('close', .4), src=30); c.pop('blade', 0)
        c.update(name=m['name'], src='goalie swap.mp4', v=0, rate=1, sfps=30, goalie=1)
        for a in ('giro', 'suolo'):
            if a in m: c[a] = m[a]
        d = nz(track(m, 'dir', 30, 2)); z = nz(track(m, 'toe', 30)); z = nz(z-np.sum(z*d, 1)[:, None]*d)
        c['gstick'] = q4(np.stack([np.cross(-d, -z), -d, -z], -1)).round(4).tolist(); c.pop('az', 0); c.pop('x', 0)
        out[k] = c; print(k, c['n'], round((c['n']-1)/c['fps'], 2), 's', miss)
    fn = os.path.join(root, 'src/game/GoalieSwapData.js')
    open(fn, 'w', encoding='utf-8', newline='\n').write('// --- src/game/GoalieSwapData.js ---\n// Generato da tools/generate_goalie_swap_moves.py: gesti del cambio portiere. Non modificare a mano.\nwindow.HIL_SWAP_MOVES=' + json.dumps(out, separators=(',', ':'), ensure_ascii=False) + ';\n'); print(os.path.getsize(fn)//1024, 'KB')
