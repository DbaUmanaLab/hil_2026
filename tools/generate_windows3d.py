"""Finestre, vetrate e lucernari dei palazzetti, modellati in Blender in due livelli di dettaglio (hi, lo):
  ve_trieste   campata della vetrata sul bosco, 4,389 x 8 m: montante, traversi, fermavetri, zoccolo (origine a terra, al centro)
  ve_nastro    due ante della finestra a nastro di Trieste, 2,394 x 1,8 m (origine in basso al centro)
  ve_forli     finestrone di Forli', 2,4 x 3,6 m, tre per quattro riquadri, con l'anta apribile e il davanzale
  ve_tenda     tenda alla veneziana per lo stesso finestrone, con le stecche, i cordini e il cassonetto
  ve_treviso   vetrata fra due pilastri del fianco di Treviso, 5,3 x 3,7 m, con le ante basse a vasistas
  ve_praga     3 m del lucernario di Praga: falde e piano, costole, profili, scossalina e gronde (origine a terra sotto il colmo)
  ve_riccione  3 m di una falda del lucernario di Riccione: cassa in legno, costole in alluminio, scossalina (origine sul colmo)
Assi: X lungo l'elemento, -Y verso la sala, Z in alto; praga e riccione: X di traverso, Y lungo la sala.
Uscite: src/graphics/Windows3DModel.js, models/finestre.blend.   Gruppi: k telaio (colore dal palazzetto), m colori fissi.
Uso:  blender -b --factory-startup -P tools/generate_windows3d.py -- .
"""
import sys,os,random
_t=os.path.join(os.path.abspath(sys.argv[sys.argv.index('--')+1]),'tools'); _src=open(_t+'/generate_fittings3d.py',encoding='utf8').read(); _st=open(_t+'/generate_structures3d.py',encoding='utf8').read()
exec(_src[:_src.index('# ---------- laptop')]); exec(_src[_src.index('LUX=None'):_src.index('OUT={}')]); exec(_st[_st.index('def pipe('):_st.index('# ---------- finestra')])
SC=1000
def M_(n,c,g='m',r=.5): return mat(n,c,r,g=g)
K=M_('telaio',(1,1,1),'k'); K2=M_('telaio in ombra',(.62,.64,.62),'k'); GOM=M_('guarnizione',(.015,.016,.017)); INX=M_('inox',(.60,.61,.63)); PIE=M_('davanzale',(.54,.52,.48)); STE=M_('stecca',(.70,.60,.40)); STE2=M_('stecca in ombra',(.52,.43,.27)); COR=M_('cordino',(.66,.62,.52))
LEG=M_('legno',(.40,.20,.075)); ALL=M_('alluminio',(.58,.60,.62))

def riquadri(X,Z,Y,m,g=.022):        # guarnizioni attorno a ogni vetro: X e Z sono i bordi [(da, a)]
    if not HI: return
    for a,b in X:
        for c,d in Z:
            x,z,w,h=(a+b)/2,(c+d)/2,b-a,d-c
            for s in(-1,1): box('fermavetro',(x+s*(w/2-g/2),Y,z),(g,.022,h),m,0); box('fermavetro',(x,Y,z+s*(h/2-g/2)),(w-2*g,.022,g),m,0)
def anta(x,z,w,h,y,lato=1):          # anta apribile con maniglia e cerniere
    b=.05
    for s in(-1,1): box('anta',(x+s*(w/2-b/2),y,z),(b,.05,h),K2,.005); box('anta',(x,y,z+s*(h/2-b/2)),(w-2*b,.05,b),K2,.005)
    if HI:
        box('piastrina',(x,y-.03,z+lato*(h/2-.03)),(.10,.012,.032),INX,.003); box('leva',(x+.035,y-.05,z+lato*(h/2-.03)),(.12,.014,.02),INX,.004)
        for s in(-1,1): cyl('cerniera',(x+s*w*.32,y-.03,z-lato*(h/2-.01)),.012,.08,INX,'X',10)
def trieste(W=79/18,H=8.0):
    zt=H*.82
    box('montante',(-W/2,-.02,H/2),(.09,.16,H),K,.010); box('costa',(-W/2,-.115,H/2),(.05,.04,H),K2,.006)
    Z=[(.16,2.7),(2.77,zt-.04),(zt+.04,H-.10)]
    box('zoccolo',(0,-.01,.08),(W-.09,.12,.16),K,.008); box('traverso',(0,-.01,2.735),(W-.09,.09,.07),K,.008); box('traverso',(0,-.01,zt),(W-.09,.12,.08),K,.008); box('testa',(0,-.01,H-.05),(W-.09,.12,.10),K,.008)
    box('mezzo',(0,-.01,(.16+zt)/2),(.055,.09,zt-.2),K,.006)
    e=W/2-.045; riquadri([(-e,-.028),(.028,e)],Z[:2],-.035,GOM); riquadri([(-e,e)],Z[2:],-.035,GOM)
    if HI:
        for z in(.5,2.735,5.2,zt,7.6): bolt_(-W/2,z)
def bolt_(x,z): cyl('vite',(x,-.139,z),.012,.010,INX,'Y',8)
def nastro(W=79/33,H=1.8):
    f=.07
    for z in(f/2,H-f/2): box('telaio',(0,-.02,z),(W,.12,f),K,.008)
    box('montante',(-W/2,-.02,H/2),(.08,.12,H-2*f),K,.008); box('montante',(0,-.015,H/2),(.055,.10,H-2*f),K,.006)
    w=W/2-.0675; anta(-W/4+.006,H/2,w,H-2*f,-.05); riquadri([(.03,W/2-.04)],[(f,H-f)],-.04,GOM)
    box('davanzale',(0,-.09,-.02),(W,.22,.04),PIE,.006)
def forli(W=2.4,H=3.6,vetri=True):
    f=.10
    for z in(f/2,H-f/2): box('telaio',(0,-.03,z),(W,.16,f),K,.010)
    for s in(-1,1): box('telaio',(s*(W/2-f/2),-.03,H/2),(f,.16,H-2*f),K,.010)
    box('davanzale',(0,-.12,-.03),(W+.2,.28,.05),PIE,.008)
    if not vetri: return
    w,h=(W-2*f)/3,(H-2*f)/4; b=.045
    for i in(1,2): box('montante',(-W/2+f+i*w,-.02,H/2),(b,.08,H-2*f),K,.005)
    for j in(1,2,3): box('traverso',(0,-.018,f+j*h),(W-2*f,.075,b),K,.005)
    X=[(-W/2+f+i*w+(b/2 if i else 0),-W/2+f+(i+1)*w-(b/2 if i<2 else 0)) for i in range(3)]; Z=[(f+j*h+(b/2 if j else 0),f+(j+1)*h-(b/2 if j<3 else 0)) for j in range(4)]
    riquadri(X,Z,-.045,GOM); anta(0,f+2.5*h,w-b,h-b,-.055)
def tenda(W=2.4,H=3.6):
    forli(W,H,False); zb=.62; zt=H-.30; box('cassonetto',(0,-.13,H-.19),(W-.24,.13,.16),STE2,.012); n=38 if HI else 9; p=(zt-zb)/n; r=random.Random(3)
    for i in range(n):
        z=zb+(i+.5)*p; a=math.radians(52+r.uniform(-5,5)+(16 if 11<i<15 else 0)); box('stecca',(0,-.12,z),(W-.28,.075 if HI else p*1.02,.004 if HI else .02),STE if i%2 or not HI else STE2,0,rot=Matrix.Rotation(a if HI else math.pi/2,3,'X')@Matrix.Rotation(r.uniform(-.006,.006),3,'Y'))
    box('fondello',(0,-.12,zb-.03),(W-.28,.06,.035),STE2,.006)
    for x in(-.75,0,.75): box('nastro',(x,-.166,(zb+zt)/2),(.028,.003,zt-zb+.04),COR,0)
    if HI: pipe('cordino',[(W/2-.22,-.20,zt),(W/2-.215,-.20,1.5),(W/2-.23,-.20,.9)],.006,COR,5); cyl('pomello',(W/2-.23,-.20,.87),.016,.06,STE2,seg=10)
def treviso(W=5.3,H=3.7):
    f=.10; n=4; w=(W-2*f)/n; zt=1.25
    for z in(f/2,H-f/2): box('telaio',(0,-.02,z),(W,.14,f),K,.010)
    for s in(-1,1): box('telaio',(s*(W/2-f/2),-.02,H/2),(f,.14,H-2*f),K,.010)
    box('traverso',(0,-.018,zt),(W-2*f,.12,.08),K,.008); box('traverso',(0,-.012,2.55),(W-2*f,.09,.05),K,.006)
    for i in range(1,n): box('montante',(-W/2+f+i*w,-.02,H/2),(.065,.12,H-2*f),K,.008)
    X=[(-W/2+f+i*w+(.0325 if i else 0),-W/2+f+(i+1)*w-(.0325 if i<n-1 else 0)) for i in range(n)]
    riquadri(X,[(zt+.04,2.525),(2.575,H-f)],-.045,GOM); riquadri(X[1::2],[(f,zt-.04)],-.045,GOM)
    for i in(0,2): a,b=X[i]; anta((a+b)/2,(f+zt-.04)/2,b-a,zt-.04-f,-.055)
    box('soglia',(0,-.10,.02),(W,.26,.05),PIE,.008)
def praga():
    P=[(-6,23),(-3,25),(3,25),(6,23)]; L=3.0
    for (x0,z0),(x1,z1) in zip(P,P[1:]):
        d=V((x1-x0,0,z1-z0)); l=d.length; a=-math.atan2(z1-z0,x1-x0); R_=Matrix.Rotation(a,3,'Y'); c=V(((x0+x1)/2,0,(z0+z1)/2)); nrm=R_@V((0,0,-1))
        for y in(-1.5,-.75,0,.75): box('costola',c+V((0,y,0))+nrm*.05,(l,.07 if y==-1.5 else .045,.13 if y==-1.5 else .08),K,.008,rot=R_)
        for t in((.5,) if l<4 else (.25,.5,.75)): box('traverso',V((x0,0,z0))+d*t+nrm*.035,(.05,L,.06),K,.006,rot=R_)
        if HI:
            for y in(-1.125,-.375,.375,1.125):
                for s in(-1,1): box('guarnizione',c+V((0,y+s*.345,0))+nrm*.012,(l-.1,.014,.02),GOM,0,rot=R_)
    for s in(-1,1):
        box('trave',(s*3,0,24.93),(.16,L,.18),K,.012); box('cordolo',(s*6.06,0,22.86),(.22,L,.42),K,.012); box('gronda',(s*5.86,0,22.70),(.24,L,.05),ALL,.006); box('gronda',(s*5.75,0,22.76),(.03,L,.12),ALL,.004)
        if HI:
            for y in(-1.5,0): box('staffa',(s*3,y,24.80),(.20,.10,.10),INX,.006)
def riccione(S0=.4,S1=3.2,PEND=3.4/24.5):
    L=3.0; a=math.atan(PEND); R_=Matrix.Rotation(a,3,'Y'); n=R_@V((0,0,-1)); P=lambda x:V((x,0,-x*PEND)); l=(S1-S0)/math.cos(a); c=P((S0+S1)/2)
    for x in(S0,S1): box('cassa',P(x)+n*.10,(.09,L,.26),LEG,.008,rot=R_)
    for y in(-1.5,-.75,0,.75): box('costola',c+V((0,y,0))+n*.03,(l,.075 if y==-1.5 else .05,.09 if y==-1.5 else .07),K,.006,rot=R_)
    box('traverso',c+n*.028,(.05,L,.06),K,.006,rot=R_)
    if HI:
        for x in(S0+.055,S1-.055): box('scossalina',P(x)+n*.012,(.05,L,.012),ALL,0,rot=R_)
        for y in(-1.125,-.375,.375,1.125):
            for s in(-1,1): box('guarnizione',c+V((0,y+s*.34,0))+n*.010,(l-.1,.014,.016),GOM,0,rot=R_)
OUT={}; PZ=dict(ve_trieste=trieste,ve_nastro=nastro,ve_forli=forli,ve_tenda=tenda,ve_treviso=treviso,ve_praga=praga,ve_riccione=riccione)
for HI in(True,False):
    for n,f in PZ.items(): piece(n); f(); count(n); bpy.context.view_layer.update(); OUT.setdefault(n,{})['hi' if HI else 'lo']=export(n+('_hi' if HI else '_lo'))
js='// --- src/graphics/Windows3DModel.js ---\n// Generato da tools/generate_windows3d.py: non modificare a mano.\nwindow.HIL_WINDOWS_MODEL = '+json.dumps({'scale':1/SC,'srgb':1,'palette':PAL,'pieces':OUT},separators=(',',':'))+';\n'
open(R+'/src/graphics/Windows3DModel.js','w',encoding='utf8',newline='\n').write(js); print('TRIANGOLI scritto',len(js)//1024,'KB',TRI)
x=0
for c in list(S.collection.children):
    for o in c.objects: o.location.x+=x
    x+=8
bpy.context.preferences.filepaths.save_version=0; bpy.ops.wm.save_as_mainfile(filepath=R+'/models/finestre.blend',compress=True)
