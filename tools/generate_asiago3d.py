"""Finestre verdi del palazzetto di Asiago, modellate in Blender in due livelli di dettaglio (hi, lo):
  as_lato      vetrata verso l'esterno, lato panchine, 5,2 x 2,6 m: quattro campate, fascia bassa apribile a vasistas, davanzale (origine a parete, in basso al centro)
  as_bar       vetrata verso il cielo dietro la porta, sopra la galleria, 6,2 x 1,85 m: quattro campate con il sopraluce, davanzale (stessa origine)
La palestra oltre le vetrate del lato panchine, dalla foto (18,4 m di larghezza, gronda a 5,5 e colmo a 8,6; origine a terra al centro, X di traverso, Y lungo la sala):
  pa_campata   5,5 m di copertura: trave lamellare ricurva, tavolato, arcarecci, tiranti, due lampade a campana
  pa_finestra  finestrone in legno ad arco con le tende bianche, sulla parete lunga (origine a parete, a terra)
  pa_finestrina  finestra piccola a vasistas, socchiusa
  pa_testata   grande vetrata in legno della testata, due file per cinque, che segue le falde
  pa_tribuna   5,5 m di gradinata in legno a tre gradoni con la ringhiera nera
  pa_canestro  canestro appeso alla parete: tabellone, ferro, retina, tralicci
  pa_spalliera spalliera svedese doppia
  pa_porte     due porte in legno e i materassi blu
  pa_campo     righe del campo di pallacanestro
Assi: X lungo l'elemento, -Y verso la pista, Z in alto. Nel gioco li mette src/arenas/asiago.js con HIL_FITTINGS.place.
Uscite: src/graphics/Asiago3DModel.js, models/asiago.blend.
Gruppi: k verde dei telai (colore dato dal palazzetto), m colori fissi, l luce, v vetro, t tende.
Uso:  blender -b --factory-startup -P tools/generate_asiago3d.py -- .
"""
import sys,os
_t=os.path.join(os.path.abspath(sys.argv[sys.argv.index('--')+1]),'tools'); _src=open(_t+'/generate_fittings3d.py',encoding='utf8').read(); _st=open(_t+'/generate_structures3d.py',encoding='utf8').read()
exec(_src[:_src.index('# ---------- laptop')]); exec(_src[_src.index('LUX=None'):_src.index('OUT={}')]); exec(_st[_st.index('def pipe('):_st.index('# ---------- finestra')])
SC=2000
def M_(n,c,g='m',r=.5): return mat(n,c,r,g=g)
K=M_('verde',(1,1,1),'k'); K2=M_('verde in ombra',(.66,.68,.66),'k'); GOM=M_('guarnizione',(.015,.016,.017)); INX=M_('inox',(.62,.63,.65)); PIE=M_('davanzale',(.56,.54,.50)); IMB=M_('imbotte',(.70,.69,.66))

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
_pd=open(_t+'/generate_padova3d.py',encoding='utf8').read(); exec(_pd[_pd.index('def lama('):_pd.index('def reticolo(')])
LAM=M_('lamellare',(.36,.17,.055)); TAV=M_('tavolato',(.42,.22,.085)); ARC=M_('arcareccio',(.30,.145,.05)); FIN=M_('serramento',(.44,.23,.075)); RIN=M_('ringhiera',(.018,.018,.02)); BLU=M_('materasso',(.02,.09,.24)); POR=M_('porta',(.27,.115,.04)); BCO=M_('bianco',(.74,.74,.72)); ARA=M_('ferro del canestro',(.60,.12,.03)); GRD=M_('gradone',(.44,.25,.11)); LIN=M_('riga bianca',(.75,.74,.70)); NER=M_('nero',(.02,.02,.022))
LUC=M_('luce',(1,1,1),'l'); VTR=M_('vetro',(1,1,1),'v'); TEN=M_('tenda',(1,1,1),'t')
GW,GE,GR,GL=9.2,5.5,8.6,5.5          # mezza larghezza, gronda, colmo, passo delle travi
def tetto(x): return GR-(GR-GE)*abs(x)/GW
def campata():
    k=14 if HI else 6; giu=[(GW*math.cos(t),4.15+(7.55-4.15)*math.sin(t)**.8) for t in(math.pi*i/(2*k) for i in range(k+1))]
    P=[(-x,z) for x,z in giu]+[(x,z) for x,z in giu[::-1]][1:]+[(GW,GE-.12),(0,GR-.12),(-GW,GE-.12)]
    lama('trave',P,-GL/2-.11,-GL/2+.11,LAM,40)
    if HI:
        for h in(.35,.7): pipe('giunto',[(-x*.985,-GL/2-.113,z+(tetto(x)-.12-z)*h) for x,z in giu]+[(x*.985,-GL/2-.113,z+(tetto(x)-.12-z)*h) for x,z in giu[::-1]][1:],.006,ARC,4)
    a=math.atan2(GR-GE,GW); l=math.hypot(GW,GR-GE)
    for s in(-1,1):
        R_=Matrix.Rotation(s*a,3,'Y'); box('tavolato',(s*GW/2,0,(GR+GE)/2+.10),(l+.1,GL,.05),TAV,0,rot=R_)
        for i in range(5): x=s*GW*(i+.5)/5; box('arcareccio',(x,0,tetto(x)-.02),(.12,GL-.2,.20),ARC,0,rot=R_)
        x=s*4.3; pipe('filo',[(x,0,tetto(x)),(x,0,5.95)],.012,NER,5)
        lathe('campana',(x,0,5.35),[(.06,.60),(.10,.58),(.12,.42),(.30,.16),(.36,0),(.34,0),(.28,.15),(.09,.40)],INX,24 if HI else 10); cyl('lampada',(x,0,5.52),.13,.10,LUC,seg=12)
    for y in(-1.4,1.4): pipe('tirante',[(-GW,y,5.3),(GW,y,5.3)],.02,INX,6)
def serr(x,z,w,h,m=None): box('serramento',(x,-.05,z),(w,.12,h),m or FIN,.006)
def finestra(W=2.9,Z0=2.55,Z1=4.0,Z2=5.25):       # lo spazio fra due travi: due file di vetri, quella alta segue la trave
    f=.09; top=lambda x: Z2-.55*(abs(x)/(W/2))**2
    for x in(-W/2+f/2,0,W/2-f/2): serr(x,(Z0+top(x))/2,f,top(x)-Z0)
    for z in(Z0+f/2,Z1): serr(0,z,W,f)
    X=[-W/2+W*i/10 for i in range(11)]
    pipe('arco',[(x,-.05,top(x)-.03) for x in X],.06,FIN,8)
    lama('vetro',[(-W/2+.05,Z0+.05),(W/2-.05,Z0+.05)]+[(x,top(x)-.05) for x in X[::-1]],-.01,0,VTR,0)
    n=36 if HI else 8                 # tende: due teli a pieghe, scostati al centro
    for z0,z1 in((Z0+.08,Z1-.06),(Z1+.07,None)):
        for a,b in((-W/2+.10,-.09),(.09,W/2-.10)):
            bm=bmesh.new(); G=[]
            for i in range(n+1):
                x=a+(b-a)*i/n; y=-.075-.018*math.sin(i*1.75); G.append((bm.verts.new((x,y,z0)),bm.verts.new((x,y,(z1 or top(x)-.10)))))
            for u,v in zip(G,G[1:]): bm.faces.new((u[0],v[0],v[1],u[1]))
            obj('tenda',bm,TEN,60)
def finestrina(W=.72,H=.95,Z=2.75):
    for z in(Z,Z+H): serr(0,z,W+.08,.08)
    for s in(-1,1): serr(s*W/2,Z+H/2,.08,H)
    R_=Matrix.Rotation(math.radians(13),3,'X'); c=V((0,-.16,Z+H/2)); box('vetro',c,(W-.12,.012,H-.12),VTR,0,rot=R_)
    for s in(-1,1): box('anta',c+R_@V((s*(W/2-.06),0,0)),(.06,.05,H-.02),FIN,.004,rot=R_); box('anta',c+R_@V((0,0,s*(H/2-.04))),(W-.06,.05,.06),FIN,.004,rot=R_)
def testata(Z0=2.9,Z1=4.45):
    X=[-4.75,-2.95,-1.0,1.0,2.95,4.75]; top=lambda x: tetto(x)-1.05
    for a,b in zip(X,X[1:]):
        a+=.09; b-=.09; c=(a+b)/2; w=b-a
        for z0,z1 in((Z0,Z1-.09),):
            for z in(z0,(z0+z1)/2+.18,z1): serr(c,z,w,.08)
            for x in(a+.04,b-.04): serr(x,(z0+z1)/2,.08,z1-z0)
            box('vetro',(c,-.01,(z0+z1)/2),(w-.1,.01,z1-z0-.06),VTR,0)
        z0=Z1+.09; serr(c,z0,w,.08); serr(c,z0+.62,w,.06)
        for x in(a+.04,b-.04): serr(x,(z0+top(x))/2,.08,top(x)-z0)
        P=[(a,top(a)),(0,top(0)),(b,top(b))] if a<0<b else [(a,top(a)),(b,top(b))]
        pipe('falda',[(x,-.05,z) for x,z in P],.055,FIN,8); lama('vetro',[(a+.05,z0),(b-.05,z0)]+[(x,z-.03) for x,z in P[::-1]],-.015,-.005,VTR,0)
def tribuna():                       # a ridosso della parete, sale verso il muro: -Y verso il campo
    for i in range(3):
        y=-2.35+i*.78; h=.42*(i+1); box('gradone',(0,y+.39,h/2),(GL,.78,h),GRD,0); box('seduta',(0,y+.22,h+.025),(GL,.46,.05),GRD,.008)
    for z in(.12,1.05): pipe('corrente',[(-GL/2,-2.75,z),(GL/2,-2.75,z)],.022,RIN,8)
    n=44 if HI else 14
    for i in range(n): x=-GL/2+(i+.5)*GL/n; box('tondino',(x,-2.75,.585),(.014 if HI else .02,.014,.93),RIN,0)
    for x in(-GL/2,0): box('piantone',(x,-2.75,.54),(.05,.05,1.08),RIN,0)
def canestro():
    for s in(-1,1): pipe('braccio',[(s*.5,0,3.9),(s*.35,-1.15,3.55)],.03,BLU,8); pipe('braccio',[(s*.5,0,2.9),(s*.35,-1.15,3.05)],.03,BLU,8)
    box('tabellone',(0,-1.2,3.42),(1.8,.03,1.05),BCO,.004)
    for z in(2.92,3.92): box('bordo',(0,-1.222,z),(1.8,.012,.05),RIN,0)
    for s in(-1,1): box('bordo',(s*.875,-1.222,3.42),(.05,.012,1.05),RIN,0); box('mira',(s*.28,-1.222,3.28),(.045,.012,.45),ARA,0)
    for z in(3.06,3.5): box('mira',(0,-1.222,z),(.6,.012,.045),ARA,0)
    C=[(.225*math.cos(t),-1.60+.225*math.sin(t),3.05) for t in(2*math.pi*i/20 for i in range(20))]; pipe('ferro',C,.011,ARA,6,1); box('attacco',(0,-1.29,3.05),(.12,.18,.05),ARA,0)
    if HI:
        for i in range(12):
            t=2*math.pi*i/12
            for q in(-1,1): pipe('retina',[(.225*math.cos(t),-1.6+.225*math.sin(t),3.04),(.15*math.cos(t+q*.5),-1.6+.15*math.sin(t+q*.5),2.82),(.12*math.cos(t+q*.9),-1.6+.12*math.sin(t+q*.9),2.62)],.005,BCO,4)
def spalliera():
    for x in(-1,0,1): box('montante',(x,-.10,1.3),(.05,.16,2.6),FIN,.006)
    n=14 if HI else 7
    for i in range(n): z=.25+i*2.25/(n-1); pipe('piolo',[(-1,-.15,z),(1,-.15,z)],.02 if HI else .03,FIN,8)
def porte():
    for x in(-1.1,.1):
        box('porta',(x,-.03,1.05),(.9,.05,2.1),POR,.006); box('stipite',(x,-.02,2.13),(1.02,.09,.07),FIN,.004); box('maniglia',(x+.36,-.08,1.03),(.12,.03,.02),INX,0)
        for s in(-1,1): box('stipite',(x+s*.48,-.02,1.05),(.06,.09,2.1),FIN,.004)
    for i in range(4): box('materasso',(1.6+i*.92,-.12,1.0),(.9,.22,2.0),BLU,.03)
def campo(L=26,W=14):
    z=.004; t=.05
    def R4(x0,y0,x1,y1,m=LIN): box('riga',((x0+x1)/2,(y0+y1)/2,z),(max(abs(x1-x0),t),max(abs(y1-y0),t),.002),m,0)
    def arco_(cx,cy,r,a0,a1,k=28):
        k=k if HI else k//2; bm=bmesh.new(); G=[[bm.verts.new((cx+q*math.cos(a),cy+q*math.sin(a),z+.001)) for q in(r-t/2,r+t/2)] for a in(math.radians(a0+(a1-a0)*i/k) for i in range(k+1))]
        for u,v in zip(G,G[1:]): bm.faces.new((u[0],u[1],v[1],v[0]))
        o=obj('arco',bm,LIN,0)
        if o.data.polygons and o.data.polygons[0].normal.z<0: o.data.flip_normals()
    for s in(-1,1):
        R4(-W/2,s*L/2,W/2,s*L/2); R4(s*W/2,-L/2,s*W/2,L/2); R4(-2.45,s*(L/2-5.8),2.45,s*(L/2-5.8))
        for q in(-1,1): R4(q*2.45,s*L/2,q*2.45,s*(L/2-5.8))
        arco_(0,s*(L/2-5.8),1.8,0 if s<0 else 180,180 if s<0 else 360); arco_(0,s*(L/2-1.2),6.25,0 if s<0 else 180,180 if s<0 else 360,40)
    R4(-W/2,0,W/2,0); arco_(0,0,1.8,0,360,40)
import random
OUT={}; PZ=dict(as_lato=lato,as_bar=bar,pa_campata=campata,pa_finestra=finestra,pa_finestrina=finestrina,pa_testata=testata,pa_tribuna=tribuna,pa_canestro=canestro,pa_spalliera=spalliera,pa_porte=porte,pa_campo=campo)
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
