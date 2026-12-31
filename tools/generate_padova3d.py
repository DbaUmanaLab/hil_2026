"""Pezzi del PalaRaciti di Padova, modellati in Blender dalle foto, in due livelli di dettaglio (hi, lo):
  pd_reticolo      modulo del reticolo spaziale, 3 x 3 m, alto 2,4: origine nel nodo inferiore, mezze aste verso i nodi vicini
  pd_faro          riflettore industriale a disco, appeso sotto il nodo (origine nel nodo)
  pd_condotto      bocca dell'aria a T: discesa con la curva in basso, spalle curve e due rami con le griglie (origine a parete, in basso)
  pd_panca         panca della tribuna, 2,4 m: piano arrotondato e frontale giallo, mensole (origine sulla pedata, a filo del frontale)
  pd_ringhiera     pannello di ringhiera, 1,9 x 1,1 m, con gli angoli tondi
  pd_finestra      finestrella a due ante dal telaio rosso, 1,8 x 1 m (origine a parete, in basso)
  pd_tenda         telo verde scuro che chiude il cleristorio fra muro e tetto, 4,4 x 2,4 m (origine in basso)
  pd_velo          telo bianco steso dentro il reticolo, 6 x 0,9 m, appeso a z = 0

Assi: X lungo l'elemento, -Y verso la sala, Z in alto. Nel gioco li mette src/arenas/padova.js con HIL_FITTINGS.place.
Uscite: src/graphics/Padova3DModel.js, models/padova.blend.
Gruppi: m metallo e colori fissi, k colore dato dal palazzetto, l luce, v vetro, t stoffa.
Uso:  blender -b --factory-startup -P tools/generate_padova3d.py -- .
"""
import sys,os
_t=os.path.join(os.path.abspath(sys.argv[sys.argv.index('--')+1]),'tools'); _src=open(_t+'/generate_fittings3d.py',encoding='utf8').read(); _st=open(_t+'/generate_structures3d.py',encoding='utf8').read()
exec(_src[:_src.index('# ---------- laptop')]); exec(_src[_src.index('LUX=None'):_src.index('OUT={}')]); exec(_st[_st.index('def pipe('):_st.index('# ---------- finestra')])
SC=4000
def M_(n,c,g='m',r=.45): return mat(n,c,r,g=g)
KOL=M_('colore del palazzetto',(1,1,1),'k'); K2=M_('colore in ombra',(.62,.60,.60),'k'); ZNG=M_('zinco',(.50,.52,.54)); ALG=M_('alluminio',(.62,.63,.64)); INOX=M_('inox chiaro',(.62,.63,.65)); SCU=M_('antracite',(.05,.054,.06)); NER=M_('nero',(.012,.012,.014)); GRI=M_('griglia',(.10,.045,.045))
LUC=M_('luce',(1,1,1),'l'); VTR=M_('vetro',(1,1,1),'v'); VRD=M_('telo verde',(.018,.075,.040),'t'); BIA=M_('telo bianco',(.60,.59,.56),'t')

def lama(n,P,y0,y1,m,sm=35):              # sagoma nel piano XZ, spessa da y0 a y1
    bm=bmesh.new(); A_=[bm.verts.new((x,y0,z)) for x,z in P]; B_=[bm.verts.new((x,y1,z)) for x,z in P]; N=len(P)
    bm.faces.new(A_); bm.faces.new(B_[::-1])
    for i in range(N): bm.faces.new((A_[i],B_[i],B_[(i+1)%N],A_[(i+1)%N]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); return obj(n,bm,m,sm)
def profilo(n,P,x0,x1,m,sm=35):           # sagoma nel piano YZ, lunga da x0 a x1
    bm=bmesh.new(); A_=[bm.verts.new((x0,y,z)) for y,z in P]; B_=[bm.verts.new((x1,y,z)) for y,z in P]; N=len(P)
    bm.faces.new(A_); bm.faces.new(B_[::-1])
    for i in range(N): bm.faces.new((A_[i],B_[i],B_[(i+1)%N],A_[(i+1)%N]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); return obj(n,bm,m,sm)
def arco(cx,cz,r,a0,a1,k): return [(cx+r*math.cos(math.radians(a0+(a1-a0)*i/k)),cz+r*math.sin(math.radians(a0+(a1-a0)*i/k))) for i in range(k+1)]

def reticolo(M=3.0,H=2.4):
    h=M/2; s=12 if HI else 6; d=10 if HI else 4
    for a in((1,0),(0,1)): pipe('corrente',[(-h*a[0],-h*a[1],0),(h*a[0],h*a[1],0)],.056,KOL,s)
    pipe('superiore',[(-h,-h,H),(h,-h,H)],.05,KOL,d); pipe('superiore',[(-h,-h,H),(-h,h,H)],.05,KOL,d)
    for x in(-h,h):
        for y in(-h,h):
            pipe('diagonale',[(0,0,0),(x,y,H)],.037,KOL,d)
            if HI: q=V((x,y,H)); pipe('innesto',[q*.055,q*.10],.047,K2,10); pipe('innesto',[q*.90,q*.945],.047,K2,10)
    if HI:
        lathe('nodo',(0,0,0),[(.0001,.105),(.05,.095),(.086,.062),(.105,0),(.086,-.062),(.05,-.095),(.0001,-.105)],K2,20)
        for a in(0,90,180,270):
            c=V((math.cos(math.radians(a)),math.sin(math.radians(a)),0)); pipe('manicotto',[c*.10,c*.24],.066,K2,12)
        lathe('nodo_su',(-h,-h,H),[(.0001,.095),(.075,.055),(.095,0),(.075,-.055),(.0001,-.095)],K2,14); cyl('spina',(0,0,-.115),.022,.03,INOX,seg=8)
    else: box('nodo',(0,0,0),(.17,.17,.17),K2,0)
def faro():
    pipe('tige',[(0,0,-.08),(0,0,-.42)],.012,ZNG,8); cyl('attacco',(0,0,-.10),.05,.05,ZNG,seg=14)
    cyl('cassetta',(0,0,-.52),.135,.24,SCU,seg=24,bev=.015)
    for k in range(5): lathe('aletta',(0,0,-.44-k*.036),[(.133,.006),(.156,.004),(.156,-.004),(.133,-.006)],SCU,24)
    cyl('collare',(0,0,-.655),.095,.05,ZNG,seg=20)
    lathe('riflettore',(0,0,0),[(.095,-.67),(.13,-.69),(.22,-.75),(.285,-.835),(.30,-.90),(.312,-.905),(.312,-.922),(.292,-.922),(.275,-.84),(.21,-.765),(.12,-.705)],ALG,48,60)
    lathe('vetro',(0,0,-.885),[(.293,0),(.20,-.018),(.10,-.027),(.0001,-.03)],LUC,40)
    for k in range(3): a=2*math.pi*k/3; box('molla',(.303*math.cos(a),.303*math.sin(a),-.912),(.03,.03,.035),INOX,0)

def condotto():
    D=1.0; Y0,Y1=-.04,-.04-D; W=.80; R=D; z1=4.35; RI,RO=.40,1.20; XC=W+RI; k=12 if HI else 5
    # discesa, con la curva che rientra nel muro
    pr=[(Y0,z1),(Y0,0)]+[(Y0-R*math.sin(t),R-R*math.cos(t)) for t in(math.pi/2*i/k for i in range(1,k+1))]+[(Y1,z1)]
    profilo('discesa',pr,-W,W,KOL,30)
    for s in(-1,1):         # spalle: quarto di curva dalla discesa al ramo; in mezzo resta la gola a V
        P=[(s*(XC+x),z1+z) for x,z in arco(0,0,RO,180,90,k)]+[(s*(XC+x),z1+z) for x,z in arco(0,0,RI,90,180,k)]
        lama('spalla',P,Y0,Y1,KOL,30)
        X1,X2,X3=XC,XC+1.15,XC+2.30; zt=z1+RO; h1,h2=RO-RI,.62; D2=.82
        box('ramo',(s*(X1+X2)/2,Y0-D/2,zt-h1/2),(X2-X1,D,h1),KOL,0); box('ramo',(s*(X2+X3)/2,Y0-D2/2,zt-h2/2-.02),(X3-X2,D2,h2),KOL,0)
        for x,h,d,c in((X1,h1,D,zt-h1/2),(X2,h1,D,zt-h1/2),(X3,h2,D2,zt-h2/2-.02)): box('flangia',(s*x,Y0-d/2-.012,c),(.035,d+.075,h+.075),K2,0)
        for xa,xb,h,d,c in((X1,X2,.46,D,zt-h1/2),(X2,X3,.36,D2,zt-h2/2-.02)):
            x=s*(xa+xb)/2; w=xb-xa-.26; yf=Y0-d
            box('bocca',(x,yf-.002,c),(w,.006,h),NER,0); 
            for q in(-1,1): box('cornice',(x,yf-.014,c+q*(h/2+.018)),(w+.075,.03,.038),K2,.003); box('cornice',(x+q*(w/2+.018),yf-.014,c),(.038,.03,h),K2,.003)
            n=9 if HI else 4
            for i in range(n): box('lamella',(x,yf-.012,c-h/2+h*(i+.5)/n),(w,.030,.008 if HI else .03),GRI,0,rot=Matrix.Rotation(math.radians(-32),3,"X")) 
        pipe('tirante',[(s*(X2-.1),Y0-D/2,zt),(s*(X2-.1),Y0-D/2,zt+.55)],.008,ZNG,6); box('mensola',(s*(X3-.25),Y0-.40,zt-h2-.06),(.05,.80,.05),SCU,0)
    for z in(R,R+1.12,R+2.24,z1): box('flangia',(0,Y0-D/2-.012,z),(2*W+.075,D+.075,.035),K2,0)
    if HI:                  # nervature sul frontale e sui fianchi, bulloni sulle flange
        for a,b in((R,R+1.12),(R+1.12,R+2.24),(R+2.24,z1)):
            for i in range(1,5): z=a+(b-a)*i/5; box('nervatura',(0,Y1-.004,z),(2*W-.10,.010,.014),KOL,.003); [box('nervatura',(s*(W+.004),Y0-D/2,z),(.010,D-.12,.014),KOL,.003) for s in(-1,1)]
        for z in(R,R+1.12,R+2.24,z1):
            for i in range(6): bolt((-.7+i*.28,Y1-.048,z),.007,'Y',-1)
        for t in(.35,.75,1.15): y,z=Y0-R*math.sin(t),R-R*math.cos(t); box('costola',(0,y-.004*math.sin(t),z),(2*W+.03,.02,.02),K2,0)
def panca(L=2.4,B=.42,T=.42,F=.27):       # frontale a y=0, piano verso +Y (il pubblico guarda verso -Y)
    r=.055; n=6 if HI else 2; s=.035
    est=[(B,T),(r,T)]+[(r-r*math.sin(a),T-r+r*math.cos(a)) for a in(math.pi/2*i/n for i in range(1,n+1))]+[(0,T-F)]
    inn=[(s,T-F)]+[(s+(r-s)*(1-math.sin(a)),T-s-(r-s)*(1-math.cos(a))) for a in(math.pi/2*(n-i)/n for i in range(n+1))]+[(B,T-s)]
    profilo('panca',est+inn,-L/2+.012,L/2-.012,KOL,40)
    for x in((-L/2+.28,0,L/2-.28) if HI else (-L/2+.28,L/2-.28)):
        box('gamba',(x,.24,(T-s)/2),(.05,.05,T-s),SCU,0); box('traversa',(x,.215,T-s-.025),(.045,.36,.045),SCU,0); box('piede',(x,.24,.005),(.12,.14,.010),SCU,0)
        if HI:
            for y in(.10,.32): lathe('vite',(x,y,T),[(.011,0),(.0095,.003),(.0001,.0045)],INOX,10)
            for q in(-1,1): bolt((x+q*.04,.24,.010),.006)
    if HI: box('scanalatura',(0,-.0008,T-F*.62),(L-.03,.002,.006),K2,0)
def ringhiera(W=1.9,H=1.10):
    h=W/2; r=.028
    pipe('telaio',curva([(-h,0,0),(-h,0,H),(h,0,H),(h,0,0)],.13,6),r,KOL,12 if HI else 6); pipe('basso',[(-h,0,.13),(h,0,.13)],.017,KOL,8 if HI else 4); pipe('alto',[(-h,0,H-.13),(h,0,H-.13)],.017,KOL,8 if HI else 4)
    n=15 if HI else 8
    for i in range(1,n+1): x=-h+W*i/(n+1); pipe('tondino',[(x,0,.13),(x,0,H-.13)],.0075 if HI else .009,SCU,6 if HI else 3)
    for s in(-1,1):
        box('piastra',(s*h,0,.006),(.12,.12,.012),K2,0)
        for q in(-1,1): bolt((s*h+q*.042,q*.042,.012),.007)
def finestra(W=1.8,H=1.0):
    f=.07
    for z in(f/2,H-f/2): box('telaio',(0,-.05,z),(W,.10,f),KOL,.008)
    for x in(-W/2+f/2,0,W/2-f/2): box('telaio',(x,-.05,H/2),(f,.10,H),KOL,.008)
    for s in(-1,1):
        x=s*W/4; w=W/2-f*1.5; box('vetro',(x,-.045,H/2),(w+.02,.008,H-2*f+.02),VTR,0)
        if HI: box('maniglia',(s*.075,-.115,H/2),(.018,.03,.13),INOX,.004); pipe('guarnizione',[(x+a,-.052,H/2+b) for a,b in((-w/2,-H/2+f),(w/2,-H/2+f),(w/2,H/2-f),(-w/2,H/2-f))],.007,NER,6,1)
def tenda(W=4.4,H=2.4):                   # pieghe fitte, bordo alto che cede fra un gancio e l'altro
    def fn(u,v):
        x=(u-.5)*W; g=abs(math.sin(math.pi*u*4)); z=v*(H-.10*g*v); a=.035+.045*v
        return (x,-.10-a*math.sin(x*9.5+1.7*math.sin(x*1.3))-.05*fr((x,0,z),.8,3),z)
    panno('tenda',fn,70,8,VRD)
    if HI: pipe('fune',[(-W/2,-.10,H-.01),(W/2,-.10,H-.01)],.008,ZNG,6)
def velo(L=6.0,H=.9):
    def fn(u,v):
        x=(u-.5)*L; b=math.sin(math.pi*v); return (x,.10*b*(.7+.3*math.sin(x*1.1))+.02*fr((x,0,v),1.2,5),-v*(H+.03*math.sin(x*2.1)))
    panno('velo',fn,40,8,BIA); pipe('asta',[(-L/2,0,0),(L/2,0,0)],.018,ZNG,6); pipe('asta',[(-L/2,0,-H),(L/2,0,-H)],.014,ZNG,6)
from mathutils import noise
exec(_st[_st.index('def panno('):_st.index('def impalcatura(')])

OUT={}; PZ=dict(pd_reticolo=reticolo,pd_faro=faro,pd_condotto=condotto,pd_panca=panca,pd_ringhiera=ringhiera,pd_finestra=finestra,pd_tenda=tenda,pd_velo=velo)
for HI in(True,False):
    for n,f in PZ.items(): piece(n); f(); count(n); bpy.context.view_layer.update(); OUT.setdefault(n,{})['hi' if HI else 'lo']=export(n+('_hi' if HI else '_lo'))
js='// --- src/graphics/Padova3DModel.js ---\n// Generato da tools/generate_padova3d.py: non modificare a mano.\nwindow.HIL_PADOVA_MODEL = '+json.dumps({'scale':1/SC,'srgb':1,'palette':PAL,'pieces':OUT},separators=(',',':'))+';\n'
open(R+'/src/graphics/Padova3DModel.js','w',encoding='utf8',newline='\n').write(js); print('TRIANGOLI scritto',len(js)//1024,'KB',TRI)
x=0
for c in list(S.collection.children):
    for o in c.objects: o.location.x+=x
    x+=8
bpy.context.preferences.filepaths.save_version=0; bpy.ops.wm.save_as_mainfile(filepath=R+'/models/padova.blend',compress=True)
