"""Oggetti delle scene di pausa e del dopo partita, modellati in Blender in due livelli di dettaglio (hi, lo), dalla finale vera:
  scopa       testa dello spazzolone per pulire la pista: origine a terra al centro, larga lungo Y
  scopa_manico  il suo manico, dallo snodo (origine) lungo +Z, 1,38 m
  microfono   da intervista: origine dove lo impugna la mano, capsula verso +Z
Nel gioco li usa src/game/MatchMoments.js. Uscite: src/graphics/SceneProps3DModel.js, models/oggetti_scene.blend.
Uso:  blender -b --factory-startup -P tools/generate_sceneprops3d.py -- .
"""
import sys,os
_t=os.path.join(os.path.abspath(sys.argv[sys.argv.index('--')+1]),'tools'); _src=open(_t+'/generate_fittings3d.py',encoding='utf8').read(); _st=open(_t+'/generate_structures3d.py',encoding='utf8').read()
exec(_src[:_src.index('# ---------- laptop')]); exec(_src[_src.index('LUX=None'):_src.index('OUT={}')]); exec(_st[_st.index('from mathutils import noise'):_st.index('# ---------- finestra')])
LEG=g_('manico di legno',(.62,.42,.22),'m',.5); FRA=g_('frangia',(.80,.80,.76),'m',.95); TEL=g_('telaio',(.10,.16,.34),'m',.5); SPU=g_('spugna',(.035,.036,.04),'m',.95); RET=g_('retina',(.42,.43,.45),'m',.35,.6)
def scopa():
    piece('scopa'); W=.92
    prism('telaio',rr(.11,W,.02),.018,TEL,(0,0,.045),.004,2)
    prism('frangia',rr(.17,W+.06,.07),.038,FRA,(0,0,.006),.012,2)
    n=46 if HI else 0
    for i in range(n):            # ciuffi della frangia sui due lati lunghi
        y=-W/2+W*(i+.5)/n
        for s in(-1,1): d=.085+.014*math.sin(i*2.4+s); box('ciuffo',(s*d,y,.014),(.046,W/n*.82,.020),FRA,.005,1)
    box('snodo',(0,0,.072),(.05,.07,.04),NERO,.008,2); cyl('perno',(0,0,.085),.012,.10,INOX,'Y',12); count('scopa')
def scopa_manico():
    piece('scopa_manico'); cyl('collare',(0,0,.065),.021,.13,TEL,seg=14); cyl('manico',(0,0,.71),.0145,1.30,LEG,seg=14 if HI else 8); cyl('tappo',(0,0,1.365),.017,.03,NERO,seg=14); count('scopa_manico')
def microfono():
    piece('microfono')
    lathe('corpo',(0,0,0),[(.0001,-.085),(.0115,-.085),(.012,-.08),(.0125,-.02),(.0155,.055),(.019,.075),(.019,.082)],NERO,20 if HI else 10)
    lathe('anello',(0,0,.082),[(.0205,0),(.0235,.003),(.0235,.010),(.0205,.013)],RET,20 if HI else 10)
    lathe('capsula',(0,0,.093),[(.0215,0),(.0265,.014),(.0270,.030),(.0225,.046),(.012,.056),(.0001,.058)],SPU,20 if HI else 10)
    box('interruttore',(.0135,0,.01),(.004,.006,.018),RET,.001); count('microfono')
OUT={}
for HI in(True,False):
    for n,f in dict(scopa=scopa,scopa_manico=scopa_manico,microfono=microfono).items(): f(); OUT.setdefault(n,{})['hi' if HI else 'lo']=export(n+('_hi' if HI else '_lo'))
js='// --- src/graphics/SceneProps3DModel.js ---\n// Generato da tools/generate_sceneprops3d.py: non modificare a mano.\nwindow.HIL_SCENEPROPS_MODEL = '+json.dumps({'scale':1/SC,'srgb':1,'palette':PAL,'pieces':OUT},separators=(',',':'))+';\n'
open(R+'/src/graphics/SceneProps3DModel.js','w',encoding='utf8',newline='\n').write(js); print('TRIANGOLI scritto',len(js)//1024,'KB')
x=0
for c in list(S.collection.children):
    for o in c.objects: o.location.x+=x
    x+=.6
bpy.context.preferences.filepaths.save_version=0; bpy.ops.wm.save_as_mainfile(filepath=R+'/models/oggetti_scene.blend',compress=True)
