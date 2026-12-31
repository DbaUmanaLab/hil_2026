"""Finestre verdi del palazzetto di Asiago, modellate in Blender in due livelli di dettaglio (hi, lo):
  as_lato      vetrata verso l'esterno, lato panchine, 5,2 x 2,6 m: quattro campate, fascia bassa apribile a vasistas, davanzale (origine a parete, in basso al centro)
  as_bar       vetrata interna del bar sopra la galleria, 6,2 x 1,85 m: quattro campate con il sopraluce, davanzale (stessa origine)
  as_stanza    il bar dietro la vetrata, 6,7 m, profondo 2,75: pavimento, perlinato, banco, scaffale con bottiglie e bicchieri, lampade (origine sul pavimento, a filo del muro)
Assi: X lungo l'elemento, -Y verso la pista, Z in alto. Nel gioco li mette src/arenas/asiago.js con HIL_FITTINGS.place.
Uscite: src/graphics/Asiago3DModel.js, models/asiago.blend.
Gruppi: k verde dei telai (colore dato dal palazzetto), m colori fissi, l luce.
Uso:  blender -b --factory-startup -P tools/generate_asiago3d.py -- .
"""
import sys,os
_t=os.path.join(os.path.abspath(sys.argv[sys.argv.index('--')+1]),'tools'); _src=open(_t+'/generate_fittings3d.py',encoding='utf8').read(); _st=open(_t+'/generate_structures3d.py',encoding='utf8').read()
exec(_src[:_src.index('# ---------- laptop')]); exec(_src[_src.index('LUX=None'):_src.index('OUT={}')]); exec(_st[_st.index('def pipe('):_st.index('# ---------- finestra')])
SC=4000
def M_(n,c,g='m',r=.5): return mat(n,c,r,g=g)
K=M_('verde',(1,1,1),'k'); K2=M_('verde in ombra',(.66,.68,.66),'k'); GOM=M_('guarnizione',(.015,.016,.017)); INX=M_('inox',(.62,.63,.65)); PIE=M_('davanzale',(.56,.54,.50)); IMB=M_('imbotte',(.70,.69,.66))
LEG=M_('perlinato',(.42,.23,.095)); LEG2=M_('perlinato scuro',(.27,.135,.05)); BAN=M_('banco',(.18,.085,.035)); PIA=M_('piano',(.50,.46,.40)); PAV=M_('pavimento',(.26,.16,.10)); SOF=M_('soffitto',(.72,.66,.54)); NER=M_('nero',(.02,.02,.022))
BOT=[M_('bottiglia %d'%i,c) for i,c in enumerate([(.03,.16,.05),(.36,.14,.02),(.55,.06,.04),(.60,.50,.18),(.10,.20,.34)])]; VET=M_('bicchiere',(.62,.70,.74)); LUC=M_('luce',(1,1,1),'l')

def telaio(W,H,TZ,apri):          # TZ quota della traversa; apri: ante basse a vasistas
    f=.085; n=4; p=.12
    for z in(f/2,H-f/2): box('telaio',(0,-p/2+.03,z),(W,p,f),K,.008)
    for s in(-1,1): box('telaio',(s*(W/2-f/2),-p/2+.03,H/2),(f,p,H-2*f),K,.008)
    c=(W-2*f)/n
    for i in range(1,n): box('montante',(-W/2+f+i*c,-p/2+.03,H/2),(.075,p-.01,H-2*f),K,.008)
    box('traversa',(0,-p/2+.034,TZ),(W-2*f,p-.02,.07),K,.006)
    for i in range(n):
        x=-W/2+f+(i+.5)*c; w=c-.075
        for z0,z1,a in((f,TZ-.035,apri),(TZ+.035,H-f,not apri)):
            h=z1-z0; zc=(z0+z1)/2; b=.045 if a else .018; m=K2 if a else GOM; y=-.042 if a else -.02
            for s in(-1,1):
                box('anta',(x+s*(w/2-b/2),y,zc),(b,.05 if a else .03,h),m,.004 if a else 0); box('anta',(x,y,zc+s*(h/2-b/2)),(w-2*b,.05 if a else .03,b),m,.004 if a else 0)
            if HI and a:
                for s in(-1,1):
                    box('gomma',(x+s*(w/2-b-.005),-.03,zc),(.01,.03,h-2*b),GOM,0); box('gomma',(x,-.03,zc+s*(h/2-b-.005)),(w-2*b,.03,.01),GOM,0)
                zm=z1-.03 if apri else z0+.03
                box('piastrina',(x,-.072,zm),(.09,.012,.03),INX,.003); box('leva',(x+.03,-.088,zm),(.11,.014,.018),INX,.004)
                for s in(-1,1): cyl('cerniera',(x+s*w*.33,-.075,z0+.01 if apri else z1-.01),.011,.07,INX,'X',10)
    box('davanzale',(0,-.09,-.03),(W+.16,.24,.05),PIE,.008)
def lato(): telaio(5.2,2.6,.92,True)
def bar():
    telaio(6.2,1.85,1.27,False)
    for s in(-1,1): box('imbotte',(s*3.11,.10,.925),(.02,.18,1.85),IMB,0)
    box('imbotte',(0,.10,1.86),(6.24,.18,.02),IMB,0); box('imbotte',(0,.10,-.01),(6.24,.18,.02),IMB,0)
def stanza(W=6.7,D=2.72,H=1.98):
    box('pavimento',(0,D/2+.02,-.02),(W,D,.04),PAV,0); box('soffitto',(0,D/2+.02,H+.02),(W,D,.04),SOF,0)
    n=34 if HI else 1; w=W/n
    for i in range(n): box('doga',(-W/2+(i+.5)*w,D-.01-(i%2)*.006,H/2),(w-(.012 if HI else 0),.03,H),LEG if i%3 else LEG2,0)
    if HI: box('fondo',(0,D+.012,H/2),(W,.01,H),LEG2,0)
    for s in(-1,1): box('spalla',(s*(W/2-.02),D/2,H/2),(.04,D,H),LEG,0)
    # banco lungo il fondo, scaffali con le bottiglie
    x0=.55; L=4.6; yb=D-.95
    box('banco',(x0,yb,.52),(L,.10,1.04),BAN,.004); box('piano',(x0,yb+.02,1.065),(L+.12,.46,.05),PIA,.012); box('zoccolo',(x0,yb-.056,.06),(L,.02,.12),NER,0)
    if HI:
        for i in range(7): box('specchiatura',(x0-L/2+(i+.5)*L/7,yb-.056,.58),(L/7-.10,.014,.72),LEG2,.004)
        pipe('poggiapiedi',[(x0-L/2,yb-.17,.2),(x0+L/2,yb-.17,.2)],.016,INX,8)
        box('macchina',(x0-1.4,yb+.12,1.27),(.62,.36,.36),INX,.03); box('gruppo',(x0-1.4,yb-.075,1.25),(.44,.05,.10),NER,.006)
        for k in range(2): cyl('spina',(x0+.6+k*.14,yb+.05,1.22),.02,.26,INX,seg=10)
    r=random.Random(7)
    for z in(1.24,1.58):
        box('mensola',(x0,D-.14,z),(L-.3,.22,.03),BAN,0)
        x=x0-L/2+.3
        while x<x0+L/2-.3:
            h=r.uniform(.22,.29)
            if r.random()<.78:
                b=r.choice(BOT)
                if HI: lathe('bottiglia',(x,D-.14,z+.015),[(.0001,0),(.036,0),(.036,h*.58),(.013,h*.76),(.013,h),(.0001,h)],b,10)
                else: box('bottiglia',(x,D-.14,z+.015+h*.4),(.06,.06,h*.8),b,0)
            elif HI: cyl('bicchiere',(x,D-.14,z+.07),.032,.11,VET,seg=10)
            x+=r.uniform(.10,.17)*(1 if HI else 2)
    for x in(-2.1,0,2.1):
        pipe('filo',[(x,1.15,H),(x,1.15,H-.22)],.005,NER,5)
        lathe('paralume',(x,1.15,H-.40),[(.03,.18),(.05,.17),(.17,.02),(.175,0),(.165,0),(.045,.155)],NER,20 if HI else 8); cyl('lampadina',(x,1.15,H-.38),.075,.05,LUC,seg=12)
import random
OUT={}; PZ=dict(as_lato=lato,as_bar=bar,as_stanza=stanza)
import random
for HI in(True,False):
    for n,f in PZ.items(): piece(n); f(); count(n); bpy.context.view_layer.update(); OUT.setdefault(n,{})['hi' if HI else 'lo']=export(n+('_hi' if HI else '_lo'))
js='// --- src/graphics/Asiago3DModel.js ---\n// Generato da tools/generate_asiago3d.py: non modificare a mano.\nwindow.HIL_ASIAGO_MODEL = '+json.dumps({'scale':1/SC,'srgb':1,'palette':PAL,'pieces':OUT},separators=(',',':'))+';\n'
open(R+'/src/graphics/Asiago3DModel.js','w',encoding='utf8',newline='\n').write(js); print('TRIANGOLI scritto',len(js)//1024,'KB',TRI)
x=0
for c in list(S.collection.children):
    for o in c.objects: o.location.x+=x
    x+=8
bpy.context.preferences.filepaths.save_version=0; bpy.ops.wm.save_as_mainfile(filepath=R+'/models/asiago.blend',compress=True)
