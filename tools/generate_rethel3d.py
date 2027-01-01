"""Gymnase André Chausson di Rethel, modellato in Blender dalle foto e dal video di una partita, in due livelli di dettaglio (hi, lo).
Assi: X lungo l'elemento, -Y verso la pista, Z in alto. Nel gioco li mette src/arenas/rethel.js con HIL_FITTINGS.place.
  rt_trave      trave diritta in lamellare da parete a parete (origine al centro della sala, a terra; X = larghezza)
  rt_campata    un passo di tetto: lamiera grecata grigio azzurra e arcarecci in legno (stessa origine, Y = lunghezza)
  rt_finestra   finestrone alto e stretto, 1,95 x 6,6 m, otto lastre una sull'altra        rt_colonna  colonna tonda in acciaio grigio
  rt_nastro     un passo di finestra a nastro bassa, dietro i cartelloni                  rt_fari     tre fari sotto il tetto
  rt_radiante   striscia radiante appesa, 11 m          rt_canestro  canestro ripiegato sotto il tetto, telaio rosso, imbottitura blu
  rt_puntone    puntone dietro le balaustre della tribuna, 2 m        rt_ringhiera  parapetto della tribuna, 2,5 m, montante rastremato e rete
  rt_gabbia     riparo trasparente davanti al tavolo      rt_regia  postazione della diretta nel corridoio
  rt_vetrata    porte vetrate in acciaio, 5,6 x 3,4 m     rt_porta  porta grigia      rt_grata  griglia di ventilazione
  rt_appigli    corde e appigli di 3 m di parete          rt_pallamano  porta da pallamano     rt_palo  palo da pallavolo
  rt_orologio   orologio quadrato                         rt_tenda  tenda raccolta nell'angolo     rt_materasso  tappeto blu in piedi
Gruppi: m colori fissi, y lamellare, a vetro chiaro, e luce. Uscite: src/graphics/Rethel3DModel.js, models/rethel.blend.
Uso:  blender -b --factory-startup -P tools/generate_rethel3d.py -- .
"""
import sys,os
_t=os.path.join(os.path.abspath(sys.argv[sys.argv.index('--')+1]),'tools'); _rd=lambda f:open(_t+'/generate_'+f+'.py',encoding='utf8').read(); _src,_st,_as,_vl=_rd('fittings3d'),_rd('structures3d'),_rd('asiago3d'),_rd('villeneuve3d')
exec(_src[:_src.index('# ---------- laptop')]); exec(_src[_src.index('LUX=None'):_src.index('OUT={}')]); exec(_st[_st.index('def pipe('):_st.index('# ---------- finestra')])
OUTDIR=os.environ.get('HIL_OUT') or R
exec(_as[_as.index('def legno('):_as.index('PER=legno(')].replace('/assets/textures/asiago/legno_','/assets/textures/rethel/')); ALT={'y':.9}
import random
RN=random.Random(47); exec(_as[_as.index('def tav('):_as.index("BIA=M_('bianco'")].replace('/2.4','/3.0').replace('.3 if','.9 if')); exec(_vl[_vl.index('def strisce('):_vl.index('def trave()')])
def M_(n,c,g='m',r=.5): return mat(n,c,r,g=g)
LAM=legno('lamellare','lamellare','y')
GRI=M_('acciaio grigio',(.30,.32,.34)); ZIN=M_('zincato',(.47,.49,.50)); ANT=M_('antracite',(.035,.039,.045)); LAM1=M_('lamiera',(.33,.385,.43)); LAM2=M_('lamiera in ombra',(.20,.24,.275)); BIA=M_('bianco',(.74,.75,.74)); BI2=M_('bianco in ombra',(.44,.46,.47)); NER=M_('nero',(.016,.017,.02)); ROS=M_('rosso',(.62,.035,.03)); BLU=M_('blu',(.015,.055,.27)); ARA=M_('ferro arancione',(.72,.13,.02)); CRE=M_('crema',(.74,.70,.60)); VCH=M_('vetro chiaro',(1,1,1),'a'); LUC=M_('luce',(1,.97,.88),'e'); LEG=M_('piano in legno',(.42,.21,.075)); VER=M_('rete verde',(.05,.24,.13)); DER=M_('scarpa blu',(.02,.07,.20)); INX=M_('inox',(.60,.61,.63))
XW,XE,BAY=-28.4,21.6,9.3; LX=XE-XW; SOT,HB=10.5,1.95       # SOT intradosso delle travi, HB altezza
def trave():
    n=8; w=.13; H=LX/2; q=[]; uv=[]; X=[-H+LX*i/n for i in range(n+1)]; k=3.3; v=HB/.9
    for a,b in zip(X,X[1:]):
        u0,u1=a/k,b/k
        q.append([(a,-w,SOT),(b,-w,SOT),(b,-w,SOT+HB),(a,-w,SOT+HB)]); uv.append([(u0,0),(u1,0),(u1,v),(u0,v)])
        q.append([(b,w,SOT),(a,w,SOT),(a,w,SOT+HB),(b,w,SOT+HB)]); uv.append([(u1+.3,.03),(u0+.3,.03),(u0+.3,v+.03),(u1+.3,v+.03)])
        q.append([(a,w,SOT),(b,w,SOT),(b,-w,SOT),(a,-w,SOT)]); uv.append([(u0,.036),(u1,.036),(u1,.014),(u0,.014)])
    strisce('trave',q,LAM,uv)
    for s in(-1,1):
        box('scarpa',(s*(H-.35),0,SOT-.02),(.6,.34,.04),GRI,.004)
        for y in(-1,1): box('piastra',(s*(H-.35),y*(w+.008),SOT+.40),(.46,.014,.8),GRI,.003)
        if HI:
            for i in range(3): bolt((s*(H-.35),-w-.02,SOT+.14+i*.26),.02,'Y')
def campata():
    H=LX/2; L=BAY/2; z=SOT+HB; n=36 if HI else 9; p=BAY/n; q=[]; uv=[]; q2=[]
    for i in range(n):
        y=-L+i*p; h=.055; A_=[(y,z),(y+p*.34,z),(y+p*.5,z+h),(y+p*.84,z+h),(y+p,z)]
        for j,((a,c),(b,d)) in enumerate(zip(A_,A_[1:])): (q if j in(0,) else q2).append([(-H,b,d),(H,b,d),(H,a,c),(-H,a,c)])
    Z=[[(0,0)]*4]; strisce('lamiera',q,LAM1,Z*len(q)); strisce('lamiera',q2,LAM2,Z*len(q2))
    m=17
    for i in range(m):
        x=-H+(i+.5)*LX/m; tav((x,0,z-.18),(.13,BAY-.27,.35),LAM,1,False,.004)
        if HI:
            for s in(-1,1): box('scarpetta',(x,s*(L-.18),z-.22),(.155,.10,.28),GRI,.002)
    pipe('cavo',[(7.2,L,z-.44),(7.2,-L,z-.44)],.016,BI2,6)
def finestra():
    W,H,f,p=1.95,6.6,.07,.12; n=8; rz=(H-f)/n
    for s in(-1,1): box('telaio',(s*(W/2-f/2),-p/2+.03,H/2),(f,p,H),ANT,.005)
    for j in range(n+1): box('traverso',(0,-p/2+.035,f/2+j*rz),(W-2*f,p-.02,f if j in(0,n) else .085),ANT,.005)
    box('vetro',(0,.02,H/2),(W-2*f,.01,H-2*f),VCH,0)
    if HI:
        for j in range(n):
            for s in(-1,1): box('guarnizione',(0,-.006,f/2+(j+.5)*rz+s*(rz/2-.05)),(W-2*f,.02,.012),NER,0)
        for j in(1,5): box('leva',(0,-.10,f/2+j*rz+.09),(.16,.025,.02),INX,.004)
def colonna():
    H=SOT; cyl('colonna',(0,0,H/2),.235,H,GRI,'Z',24); box('piede',(0,0,.02),(.62,.62,.04),GRI,.006)
    for z in(3.05,7.4): cyl('fascetta',(0,0,z),.245,.05,ZIN,'Z',24)
    box('testa',(0,0,H-.03),(.56,.42,.06),GRI,.006); cyl('pluviale',(.36,.10,H/2),.05,H,ZIN,'Z',12)
def nastro():
    W,H=BAY-.5,1.35
    for z in(.03,H-.03): box('telaio',(0,-.02,z),(W,.10,.06),ANT,.004)
    for i in range(9): box('montante',(-W/2+i*W/8,-.02,H/2),(.05,.10,H-.1),ANT,.004)
    box('vetro',(0,.02,H/2),(W,.01,H-.1),VCH,0)
def fari():
    box('barra',(0,0,.0),(3.0,.06,.06),GRI,.004)
    for s in(-1,1): pipe('pendino',[(s*1.2,0,0),(s*1.2,0,.9)],.014,GRI,6)
    for i in(-1,0,1):
        M=Matrix.Rotation(math.radians(-58),3,'X'); o=V((i*1.05,-.06,-.22))
        def b(n,c,s,m,bv=.006): box(n,o+M@V(c),s,m,bv,1,M)
        b('corpo',(0,0,0),(.46,.16,.38),ANT,.03); b('cornice',(0,-.09,0),(.50,.03,.42),GRI,.008); b('lente',(0,-.108,0),(.41,.008,.33),LUC,0)
        if HI:
            for s in(-1,1): pipe('forcella',[o+M@V((s*.255,0,0)),V((i*1.05+s*.24,0,0))],.012,GRI,6)
def radiante(L=11.0):                                   # X lungo la striscia
    box('pannello',(0,0,.06),(L,.52,.03),LAM2,.004)
    for s in(-1,1): box('bordo',(0,s*.28,.02),(L,.05,.16),BIA,.006); box('testata',(s*(L/2+.12),0,.02),(.30,.62,.22),BIA,.01)
    for y in(-.13,.13): cyl('tubo',(0,y,.01),.035,L-.1,NER,'X',10)
    if HI:
        for i in range(5):
            x=-L/2+.6+i*(L-1.2)/4; box('traversa',(x,0,.10),(.05,.6,.03),ZIN,.003)
            for s in(-1,1): pipe('pendino',[(x,s*.25,.1),(x,s*.25,1.1)],.007,GRI,5)
def canestro():                                         # origine all'attacco del braccio, sotto il tetto; il tabellone pende a 3,4 m, ripiegato
    o=V((0,-3.3,-1.05)); M=Matrix.Rotation(math.radians(52),3,'X')
    def b(n,c,s,m,bv=.004): box(n,o+M@V(c),s,m,bv,1,M)
    b('lastra',(0,0,0),(1.72,.014,.98),VCH,0)
    for s in(-1,1): b('telaio',(s*.88,0,0),(.07,.06,1.07),ROS); b('telaio',(0,0,s*.50),(1.8,.06,.07),ROS); b('segno',(s*.27,-.012,-.12),(.05,.004,.45),ROS,0); b('segno',(0,-.012,-.12+s*.2),(.59,.004,.05),ROS,0); b('controtelaio',(s*.42,.09,0),(.06,.05,1.0),BIA); b('imbottitura',(s*.90,-.005,-.38),(.09,.11,.36),BLU,.02)
    b('imbottitura',(0,-.005,-.545),(1.89,.11,.09),BLU,.02); b('controtelaio',(0,.09,.22),(.9,.05,.06),BIA); b('controtelaio',(0,.09,-.22),(.9,.05,.06),BIA)
    c=V((0,-.38,-.40)); n=20 if HI else 10; pipe('ferro',[o+M@(c+V((.225*math.cos(2*math.pi*i/n),.225*math.sin(2*math.pi*i/n),0))) for i in range(n)],.010,ARA,8,1); b('attacco',(0,-.09,-.43),(.16,.14,.07),ARA)
    for i in range(10 if HI else 5):
        t=2*math.pi*i/(10 if HI else 5); pipe('rete',[o+M@(c+V((.22*math.cos(t),.22*math.sin(t),0))),o+M@(c+V((.13*math.cos(t+.3),.13*math.sin(t+.3),-.38)))],.005,BIA,4)
    pipe('braccio',[(0,0,0),tuple(o+M@V((0,.14,.0)))],.075,BIA,12); pipe('saetta',[(0,-1.2,-.30),tuple(o+M@V((0,.12,.4)))],.03,BIA,8)
    for s in(-1,1): pipe('asta',[(s*.0,-2.0,-.62),tuple(o+M@V((s*.42,.12,.22)))],.025,BIA,8); pipe('fune',[tuple(o+M@V((s*.42,.12,.45))),(s*.12,-2.6,.42)],.006,NER,5)
    lathe('argano',(0,-2.6,.28),[(0,0),(.09,.03),(.12,.11),(.09,.20),(0,.23)],ROS,14); pipe('fune',[(0,-2.6,.5),(0,-2.6,1.3)],.006,NER,5); box('staffa',(0,0,.06),(.30,.30,.14),GRI,.008)
def puntone():
    for z in(.10,.62): box('corrente',(0,.10,z),(2.0,.05,.05),ANT,.004)
    pipe('puntone',[(0,.10,.92),(0,.62,.04)],.022,ANT,8); box('base',(0,.36,.03),(.07,.62,.04),ANT,.004)
    if HI: box('zavorra',(0,.60,.06),(.24,.16,.05),DER,.006)
def ringhiera(W=2.5):
    bm=bmesh.new(); P=[(-.10,0),(.10,0),(.028,1.12),(-.028,1.12)]                     # montante rastremato in lamiera
    a=[bm.verts.new((-W/2-.012,x,z)) for x,z in P]; b=[bm.verts.new((-W/2+.012,x,z)) for x,z in P]; bm.faces.new(a); bm.faces.new(b[::-1])
    for i in range(4): j=(i+1)%4; bm.faces.new((a[j],a[i],b[i],b[j]))
    obj('montante',bm,ZIN); box('piastra',(-W/2,0,.01),(.16,.26,.02),ZIN,.003)
    pipe('corrimano',[(-W/2,-.03,1.10),(W/2,-.03,1.10)],.030,ZIN,12)
    for z in(.98,.84,.70): pipe('filo',[(-W/2,-.045,z),(W/2,-.045,z)],.009,ZIN,6)
    for z in(.56,.10): pipe('bordo',[(-W/2,-.055,z),(W/2,-.055,z)],.011,ZIN,6)
    if HI:
        for i in range(1,16): cyl('rete',(-W/2+i*W/16,-.055,.33),.004,.46,GRI,'Z',5)
        for z in(.22,.33,.445): cyl('rete',(0,-.055,z),.004,W,GRI,'X',5)
        for s in(-1,1): bolt((-W/2+.05,s*.09,.02),.010,'Z')
def gabbia(W=5.6,D=1.0,H=1.35):                          # sopra la balaustra: fronte e due risvolti
    for x in(-W/2,0,W/2): box('montante',(x,0,H/2),(.05,.05,H),ANT,.004)
    for z in(.03,H): box('corrente',(0,0,z),(W,.05,.05),ANT,.004)
    for s in(-1,1):
        box('montante',(s*W/2,D,H/2),(.05,.05,H),ANT,.004)
        for z in(.03,H): box('corrente',(s*W/2,D/2,z),(.05,D,.05),ANT,.004)
        box('lastra',(s*W/2,D/2,H/2),(.01,D-.06,H-.06),VCH,0); box('lastra',(s*W/4,0,H/2),(W/2-.06,.01,H-.06),VCH,0)
def regia():
    box('tavolo',(0,0,.74),(2.4,.8,.04),LEG,.006)
    for x in(-1.1,1.1):
        for y in(-.33,.33): cyl('gamba',(x,y,.36),.02,.72,ANT,'Z',8)
    for x in(-1.3,1.3):
        for y in(-.62,.62): box('montante',(x,y,.75),(.06,.06,1.5),ZIN,.006)
        box('corrente',(x,0,1.48),(.06,1.24,.06),ZIN,.006)
    for z in(.9,1.48): box('corrente',(0,-.62,z),(2.6,.06,.06),ZIN,.006)
    for x,r in((-.6,.15),(.45,-.2)):
        M=Matrix.Rotation(r,3,'Z'); box('portatile',V((x,.02,.77)),(.36,.25,.018),NER,.004,1,M); box('schermo',V((x,-.13,.89)),(.36,.015,.23),NER,.004,1,M@Matrix.Rotation(.2,3,'X'))
    box('mixer',(-.05,.1,.80),(.40,.28,.07),ANT,.01); box('borsa',(.95,-.1,.86),(.34,.26,.20),NER,.05,2); box('fogli',(.1,.28,.766),(.21,.30,.006),BIA,0); cyl('bicchiere',(-.95,.2,.82),.035,.11,BIA,'Z',12)
    for x in(-.5,.55): box('seduta',(x,.75,.45),(.42,.42,.04),NER,.012); box('schienale',(x,.96,.76),(.42,.03,.34),NER,.012); [pipe('gamba',[(x+s*.18,.75+t*.18,.43),(x+s*.20,.75+t*.22,0)],.011,INX,6) for s in(-1,1) for t in(-1,1)]
def vetrata(W=5.6,H=3.4):
    for i in range(6): box('montante',(-W/2+i*W/5,-.03,H/2),(.08,.10,H),ANT,.006)
    for z in(.06,2.25,H-.04): box('traversa',(0,-.03,z),(W,.10,.08),ANT,.006)
    box('vetro',(0,.0,H/2),(W,.01,H),VCH,0)
    for i in(1,3): 
        for s in(-1,1): cyl('maniglia',(-W/2+(i+1)*W/5-s*.0+(s*.09 if s<0 else .09),-.12,1.05),.014,.5,INX,'Z',10)
def porta():
    box('telaio',(0,-.01,1.07),(1.94,.08,2.14),GRI,.006)
    for s in(-1,1): box('anta',(s*.455,-.055,1.04),(.90,.03,2.06),ANT,.005); cyl('maniglia',(s*.10,-.10,1.02),.012,.18,INX,'Z',8)
def grata():
    box('cornice',(0,-.02,.55),(3.2,.06,1.1),GRI,.006); box('fondo',(0,-.052,.55),(3.06,.004,.98),NER,0)
    for i in range(14 if HI else 7): box('lamella',(0,-.06,.10+i*(.90/(13 if HI else 6))),(3.06,.03,.022),ANT,0)
def appigli():                                          # 3 m di parete alta 6: corda con l'ancoraggio a Y e appigli
    r=random.Random(9); pipe('corda',[(0,-.05,0),(0,-.05,5.5)],.013,ANT,6)
    for s in(-1,1): pipe('ancoraggio',[(0,-.05,5.45),(s*.16,-.06,5.72)],.018,ANT,6)
    for i in range(7): box('rinvio',(0,-.06,.5+i*.75),(.05,.05,.07),INX,.006)
    C=(ANT,NER,ANT,BI2,DER,NER)
    for i in range(34):
        x,z=r.uniform(-1.4,1.4),r.uniform(.15,5.3); k=r.uniform(.05,.11); bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=2 if HI else 1,radius=k)
        for v in bm.verts: v.co*=r.uniform(.82,1.14); v.co.y*=.62; v.co.x*=1.15
        bmesh.ops.translate(bm,vec=(x,-.02-k*.35,z),verts=bm.verts); obj('appiglio',bm,C[i%6],60)
    for x,z,a in((-.7,2.4,.1),(.8,3.6,1.2)): box('lista',(x,-.05,z),(.36,.06,.05),CRE,.01,1,Matrix.Rotation(a,3,'Y'))
def pallamano():
    W,H,D=3.0,2.0,1.0; n=10
    def striscia(a,b,k):
        a,b=V(a),V(b)
        for i in range(k): p=a+(b-a)*(i+.5)/k; d=(b-a)/k; box('palo',p,tuple(max(.08,abs(c)) for c in d),ROS if i%2 else BIA,.004)
    for s in(-1,1): striscia((s*W/2,0,0),(s*W/2,0,H),8); pipe('staffa',[(s*W/2,0,H-.05),(s*W/2,.5,H-.1),(s*W/2,D,.03),(s*W/2,0,.03)],.02,ZIN,8)
    striscia((-W/2,0,H),(W/2,0,H),12); pipe('base',[(-W/2,D,.03),(W/2,D,.03)],.02,ZIN,8)
    for i in range(22 if HI else 8): x=-W/2+(i+.5)*W/(22 if HI else 8); pipe('rete',[(x,.02,H),(x,.5,H-.12),(x,D,.05)],.004,VER,4)
    for i in range(12 if HI else 4):
        t=(i+.5)/(12 if HI else 4); y=.5+(D-.5)*t; z=(H-.12)*(1-t)+.05*t; pipe('rete',[(-W/2,0 if t<.0 else y*.0+.02,z),(-W/2,y,z),(W/2,y,z),(W/2,.02,z)],.004,VER,4)
def palo(): cyl('palo',(0,0,1.45),.045,2.9,BIA,'Z',14); cyl('testa',(0,0,2.92),.05,.05,NER,'Z',14); cyl('base',(0,0,.03),.14,.06,ZIN,'Z',18)
def orologio():
    box('cassa',(0,-.04,0),(.62,.08,.62),NER,.02,2); box('quadrante',(0,-.082,0),(.52,.004,.52),BIA,0)
    for i in range(12): t=i*math.pi/6; box('tacca',(.21*math.sin(t),-.086,.21*math.cos(t)),(.018,.003,.018),NER,0)
    pipe('lancetta',[(0,-.09,0),(-.09,-.09,.07)],.009,NER,5); pipe('lancetta',[(0,-.09,0),(.15,-.09,.10)],.006,NER,5)
def tenda(W=2.6,H=8.6):
    n=52 if HI else 20; q=[]; y=lambda i,z:-.16*math.sin(i*2*math.pi*9/n)*(1-.25*z/H)+.05*math.sin(i*1.7)
    for i in range(n):
        for k in range(3):
            z0,z1=H*k/3,H*(k+1)/3; x0,x1=-W/2+i*W/n,-W/2+(i+1)*W/n; q.append([(x0,y(i,z0),z0),(x1,y(i+1,z0),z0),(x1,y(i+1,z1),z1),(x0,y(i,z1),z1)])
    strisce('tenda',q,CRE,[[(0,0)]*4]*len(q)); pipe('binario',[(-W/2,0,H+.05),(W/2,0,H+.05)],.03,ZIN,8)
def materasso():
    M=Matrix.Rotation(-.14,3,'X')
    for i in range(3): box('tappeto',V((i*.22-.2,.1-i*.02,1.02)),(2.0,.22,2.0),BLU,.03,2,M)
OUT={}; GR=dict(rt_trave=650,rt_campata=650)
PZ=dict(rt_trave=trave,rt_campata=campata,rt_finestra=finestra,rt_colonna=colonna,rt_nastro=nastro,rt_fari=fari,rt_radiante=radiante,rt_canestro=canestro,rt_puntone=puntone,rt_ringhiera=ringhiera,rt_gabbia=gabbia,rt_regia=regia,rt_vetrata=vetrata,rt_porta=porta,rt_grata=grata,rt_appigli=appigli,rt_pallamano=pallamano,rt_palo=palo,rt_orologio=orologio,rt_tenda=tenda,rt_materasso=materasso)
_f=_vl[_vl.index("for HI in(True,False):"):]
exec(_f.replace('Villeneuve3DModel','Rethel3DModel').replace('generate_villeneuve3d','generate_rethel3d').replace('HIL_VILLENEUVE_MODEL','HIL_RETHEL_MODEL').replace('villeneuve.blend','rethel.blend').replace('x+=46','x+=52'))
