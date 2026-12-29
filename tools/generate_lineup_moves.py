"""Formazioni schierate a centro pista prima della partita, da videos/line up.mp4 -> src/game/LineupMovesData.js
(nel gioco: updateIntro in index.html). Cinque giocatori del video, ognuno col suo modo di aspettare; il gesto si ripete.

Stesso metodo di tools/generate_video_moves.py: pose chiave lette sui fotogrammi (40,8 al secondo), il resto con la cinematica inversa.
Uso (dalla cartella del progetto):  python tools/generate_lineup_moves.py .
"""
import json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from generate_video_moves import build
from generate_contact_moves import world, C

SRC, FPS = 'line up.mp4', 40.8
S = dict(C, stick='R', hip=[0, .825, 0], tor=[0, .06, 0], fL=[.14, 0, 0], fR=[-.14, 0, 0], aL=[-.14, 0, 0], aR=[.14, 0, 0], HL=[-.31, -.60, -.05], HR=[.31, -.55, -.12], eL=[-.6, -.1, .8], eR=[.8, -.2, .5], toe=[0, 0, -1], head=[0, 0])
def asta(H, d, sep, **k):                                     # stecca di traverso: destra in H, sinistra sull'asta a sep metri
    n = sum(x*x for x in d)**.5; return dict(WR=H, dir=d, WL=[round(a+b/n*sep, 3) for a, b in zip(H, d)], **k)
def davanti(giro, y, sale=.05, via=.29, lato=.225, sep=.45, **k):   # asta parallela alle spalle, a via metri dal petto girato di giro: non entra nel corpo
    c, s = math.cos(giro), math.sin(giro); return asta([round(-s*via+c*lato, 3), y, round(-c*via-s*lato, 3)], [-c, sale, s], sep, **k)
M = {
 # 25: stecca in mano al fianco, segue le tribune con lo sguardo, abbassa la testa e sposta il peso
 'fianco': dict(name='Stecca al fianco', loop=75, close=.9, base=dict(S, floor=1, fl=1, g=.30, dir=[-.10, -.9, -.32]), keys=[
   [75, dict(head=[.08, -.10])], [92, dict(head=[.14, -.08], hip=[.015, .825, 0])], [106, dict(head=[.06, .06], tor=[.02, .08, 0])], [116, dict(head=[0, .22], tor=[0, .10, 0])], [126, dict(head=[-.02, .10])],
   [138, dict(head=[.05, -.06], tor=[-.03, .05, 0], hip=[0, .825, 0])], [148, dict(aR=[.15, .05, .01], hip=[-.03, .82, 0], tor=[-.02, .05, .03])], [157, dict(aR=[.24, 0, .02], fR=[-.45, 0, 0], head=[.22, -.06])], [168, dict(hip=[-.02, .815, 0], HR=[.33, -.54, -.12])], [178, dict(head=[.26, -.02])]]),
 # 11: appoggiato alla stecca, puntata in avanti di traverso; dondola piano
 'appoggio': dict(name='Appoggiato alla stecca', loop=100, close=.9, base=dict(S, floor=1, fl=1, g=.06, HR=[.29, -.53, -.15], dir=[-.62, -.72, -.42], toe=[-1, 0, -.4]), keys=[
   [100, dict(head=[0, .04])], [116, dict(hip=[.025, .82, 0], tor=[.03, .07, -.02])], [134, dict(hip=[.03, .82, 0], head=[.05, .10])], [148, dict(hip=[0, .825, 0], tor=[0, .05, 0], head=[-.03, 0])],
   [160, dict(aR=[.15, .05, 0], hip=[-.025, .82, 0])], [170, dict(aR=[.21, 0, .03], fR=[-.40, 0, 0], head=[.30, -.04], HR=[.30, -.52, -.15])], [184, dict(head=[.42, -.06], tor=[.08, .05, .02])], [200, dict(head=[.38, -.02])], [212, dict(head=[.10, .02], tor=[.02, .06, 0])], [225, dict(hip=[-.01, .825, 0])]]),
 # 29: alza la stecca davanti al petto, la controlla, poi la abbassa di traverso fra le due mani e guarda lontano
 'gira': dict(name='Controlla la stecca', loop=150, close=1.1, base=dict(S, g=.14, eL=[-.8, -.4, .4]), keys=[
   [150, dict(HR=[.31, -.54, -.12], dir=[-.10, -.85, -.42], head=[.12, 0])], [158, dict(HR=[.30, -.40, -.22], dir=[-.30, -.50, -.80], head=[0, .10])],
   [166, dict(asta([.16, 1.06, -.40], [-.60, .30, -.74], .34, toe=[-.3, .9, .3]), head=[.08, .22])], [174, dict(asta([.13, 1.02, -.42], [-.42, .86, -.28], .36, toe=[-1, .2, -.2]), head=[.25, .05])], [186, dict(asta([.12, 1.0, -.42], [-.46, .86, -.20], .40), head=[.30, 0])],
   [198, dict(asta([.15, .98, -.40], [-.62, .76, -.18], .44), head=[.35, -.02])], [208, dict(asta([.21, .97, -.32], [-.92, .36, -.16], .52), tor=[.05, .06, 0])], [218, dict(asta([.27, .97, -.24], [-.98, .06, -.16], .52, toe=[-.1, .5, -1]), tor=[.08, .06, 0], head=[.45, .02], hip=[-.02, .82, 0])],
   [238, dict(asta([.27, .96, -.24], [-.98, .0, -.16], .52), head=[.55, -.04])], [256, dict(head=[.60, .02], hip=[.015, .82, 0])], [275, dict(head=[.50, .04])]]),
 # 5: scioglie la gamba, cambia appoggio, la stecca gli dondola davanti
 'scioglie': dict(name='Scioglie la gamba', loop=200, close=.9, base=dict(S, floor=1, fl=1, g=.32, dir=[-.16, -.9, -.30]), keys=[
   [200, dict(head=[0, .05])], [218, dict(dir=[.04, -.9, -.26], hip=[-.02, .825, 0], head=[-.05, .02])], [226, dict(hip=[-.045, .82, 0], aR=[.17, .06, -.02])], [233, dict(aR=[.20, .20, -.08], fR=[-.1, -.45, 0], tor=[-.04, .12, .05], head=[-.10, .22])], [237, dict(aR=[.24, .15, -.03])], [241, dict(aR=[.18, .19, -.10])], [246, dict(aR=[.18, .06, -.02], fR=[-.14, 0, 0], tor=[0, .07, .02], head=[-.10, .05])],
   [254, dict(aR=[.17, 0, .02], hip=[0, .825, 0])], [264, dict(aL=[-.15, .05, 0], hip=[.03, .82, 0], head=[-.32, -.04], dir=[-.10, -.9, -.30])], [274, dict(aL=[-.24, 0, .02], fL=[.5, 0, 0], dir=[-.24, -.9, -.30], tor=[0, .06, -.04])],
   [296, dict(head=[-.12, .02], dir=[-.28, -.9, -.30])], [316, dict(head=[-.05, -.06])], [330, dict(aL=[-.18, .04, .01], hip=[-.01, .82, 0])], [340, dict(aL=[-.14, 0, 0], fL=[.14, 0, 0], hip=[0, .825, 0], tor=[0, .05, 0], dir=[.04, -.9, -.26], head=[.08, -.14])], [352, dict(head=[.10, -.10])]]),
 # 81: di tre quarti con la stecca fra le mani, poi si volta in avanti e si sistema sui pattini
 'traverso': dict(name='Stecca di traverso', loop=0, close=1.2, base=dict(S, g=.14, toe=[-.1, .5, -1], fL=[.45, 0, 0], fR=[.25, 0, 0], pel=[.35, .04, 0]), keys=[
   [0, dict(davanti(.55, 1.02, .08), tor=[.55, .06, 0], head=[.95, -.02])], [24, dict(davanti(.55, 1.01, .11), head=[1.02, -.05], hip=[.015, .82, 0])], [44, dict(davanti(.55, 1.03, .06))], [62, dict(head=[.85, .02], hip=[-.02, .82, 0])],
   [76, dict(davanti(.32, 1.0, .03), aL=[-.15, .05, 0], pel=[.22, .04, 0], tor=[.32, .07, 0], head=[.50, .06])], [88, dict(asta([.25, .95, -.27], [-.98, .0, -.20], .50), aL=[-.20, 0, .01], fL=[.18, 0, 0], tor=[.12, .07, 0], pel=[.06, .04, 0], head=[.18, .18], hip=[-.03, .82, 0])], [98, dict(aR=[.17, .05, 0], head=[.05, .24])],
   [108, dict(aR=[.21, 0, .02], fR=[-.22, 0, 0], asta=0, tor=[.02, .08, 0], pel=[0, .04, 0], hip=[0, .815, 0], head=[0, .16])], [118, dict(head=[.12, .04])], [128, dict(head=[.10, .02])]]),
}
for m in M.values():
    for _, o in m['keys']: o.pop('asta', None)
if __name__ == '__main__':
    root = sys.argv[1]; out = {}
    for k, m in M.items():
        c, miss = build(world(m['keys'], m['base']), base=m['base'], loop=m['loop'], close=m['close'], src=FPS); c.update(name=m['name'], src=SRC, v=0, rate=1, sfps=FPS)
        out[k] = c; print(k, round((c['n']-1)/c['fps'], 2), 's', miss)
    f = os.path.join(root, 'src/game/LineupMovesData.js'); s = json.dumps(out, separators=(',', ':'), ensure_ascii=False)
    open(f, 'w', encoding='utf-8', newline='\n').write('// Generato da tools/generate_lineup_moves.py: le formazioni schierate, dal video. Non modificare a mano.\nwindow.HIL_LINEUP_MOVES=' + s + ';\n'); print(os.path.getsize(f)//1024, 'KB')
