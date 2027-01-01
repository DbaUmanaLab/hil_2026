"""Palasport Pikelc di Trieste, modellato in Blender dalle foto e dal video in due livelli di dettaglio (hi, lo).
Sala di 7 campate da 11,286 m, larga 52,5 m, gronda a 7 m e colmo a 14,2 m.
  pk_pilastro     colonna in acciaio grigio alta 7 m (origine a terra, sul filo del muro)
  pk_capriata     mezza capriata a fuso, dalla colonna al colmo    pk_arcarecci  arcarecci e croci di tondo di mezza campata
  pk_reticolare   trave reticolare lungo la sala, una campata      pk_controvento  saetta in tubo di una campata
  pk_nastro       finestre a nastro di una campata (origine al davanzale, 8 luci)      pk_vetrata  vetrata dietro la tribuna
  pk_galleria     galleria del tavolo: impalcato, parapetto bianco, tramezza con la porta, due scale con la ringhiera
  pk_regia        ballatoio bianco col bordo in legno e il parapetto in vetro, sopra il passaggio della tribuna
  pk_loggia       soppalco d'angolo con il pianerottolo bianco e la scala in ferro
  pk_panca        gradone chiaro della tribuna, 2,4 m              pk_scalini    corsia di scalini in grigliato
  pk_ringhiera    ringhiera arancione con il fermapiede in legno   pk_fianco     ringhiera arancione che scende coi gradoni
  (pk_controvento_s e pk_mensola_s sono gli stessi pezzi specchiati)
  pk_mensola      mensola d'angolo con le due casse nere           pk_traliccio  traliccio appeso sotto i manifesti
  pk_maxischermo  schermo nero appeso davanti alla galleria        pk_tabellone  cassa del tabellone (schermata 3,2 x 2 m)
  pk_televisore   schermo spento della testata                     pk_porta      porta doppia grigia col telaio verde
  pk_anta         porta aperta con l'anta bianca                   pk_cabina     vetrata bassa della testata
  pk_cartellone   pannello blu ripiegato contro il muro            pk_canala     canala forata che scende dal tetto
Assi: X lungo la parete, -Y verso la pista, Z in alto. Nel gioco li mette src/arenas/edera_trieste.js con HIL_FITTINGS.place.
Uscite: src/graphics/Pikelc3DModel.js, models/pikelc.blend.
Uso:  blender -b --factory-startup -P tools/generate_pikelc3d.py -- .
"""
import sys,os
_t=os.path.join(os.path.abspath(sys.argv[sys.argv.index('--')+1]),'tools'); _src=open(_t+'/generate_fittings3d.py',encoding='utf8').read(); _st=open(_t+'/generate_structures3d.py',encoding='utf8').read()
exec(_src[:_src.index('# ---------- laptop')]); exec(_src[_src.index('LUX=None'):_src.index('OUT={}')]); exec(_st[_st.index('def pipe('):_st.index('# ---------- finestra')])
SC=1200; OUTDIR=os.environ.get('HIL_OUT') or R
def M_(n,c,g='m',r=.5): return mat(n,c,r,g=g)
ZIN=M_('acciaio grigio',(.33,.36,.375)); ZI2=M_('acciaio in ombra',(.22,.24,.255)); CHI=M_('tubo chiaro',(.50,.53,.55)); VER=M_('serramento verde',(.010,.052,.032)); VE2=M_('verde porta',(.014,.085,.050)); ANT=M_('anta grigia',(.50,.50,.47)); BIA=M_('bianco',(.66,.67,.67),'g'); BI2=M_('bianco in ombra',(.47,.49,.51),'g')
ARA=M_('arancione',(.72,.155,.018)); LEG=M_('legno',(.30,.135,.045),'g'); LE2=M_('legno scuro',(.15,.07,.028),'g'); PAN=M_('gradone',(.54,.54,.52),'g'); PA2=M_('gradone di fronte',(.42,.42,.41),'g'); FOR=M_('foro',(.03,.03,.03)); GRI=M_('grigliato',(.20,.21,.22)); NER=M_('nero',(.012,.012,.014)); NE2=M_('griglia casse',(.030,.030,.034)); SCH=M_('schermo spento',(.016,.018,.022))
LUC=M_('neon',(1,.97,.90),'e'); CAR=M_('carta da parati blu',(.022,.050,.23)); BL2=M_('blu chiaro',(.05,.11,.38)); ROS=M_('rosso',(.45,.02,.018)); UCC=M_('sagoma',(.008,.008,.008)); VET=M_('vetro',(.7,.8,.85),'a'); BUI=M_('vetro buio',(.055,.075,.085)); AZZ=M_('intonaco azzurro',(.36,.50,.66),'g'); ALL=M_('alluminio',(.50,.52,.54))
B,HW=79/7,26.25; EAVE,RIDGE=7.0,14.2; K=(RIDGE-EAVE)/HW
RY=lambda d:EAVE+K*d                       # sotto dei pannelli di copertura, a d metri dal muro
def poly(n,F,m,sm=0):
    bm=bmesh.new(); D={}
    for f in F:
        vs=[]
        for p in f:
            k=tuple(round(q,5) for q in p)
            if k not in D: D[k]=bm.verts.new(p)
            vs.append(D[k])
        try: bm.faces.new(vs)
        except ValueError: pass
    me=bpy.data.meshes.new(n); bm.normal_update(); bm.to_mesh(me); bm.free(); me.materials.append(m); o=bpy.data.objects.new(n,me); COL.objects.link(o)
    if sm: me.shade_smooth()
    return o
def asta(n,a,b,w,h,m,bev=0):                # profilo rettangolare fra due punti: w di traverso, h in piedi
    a=V(a); b=V(b); d=b-a; l=d.length; x=d.normalized(); up=V((0,0,1)) if abs(x.z)<.95 else V((0,1,0)); y=up.cross(x).normalized(); z=x.cross(y); r=Matrix((x,y,z)).transposed()
    return box(n,(a+b)/2,(l,w,h),m,bev,1,r)
def trave(n,a,b,w,h,m,t=.02):               # doppio T fra due punti
    a=V(a); b=V(b); x=(b-a).normalized(); up=V((0,0,1)); y=up.cross(x).normalized(); z=x.cross(y)
    if not HI: return asta(n,a,b,w,h,m)
    for s in(-1,1): asta(n,a+z*s*(h/2-t/2),b+z*s*(h/2-t/2),w,t,m)
    asta(n,a,b,t*.8,h-2*t,ZI2)
def lastra(n,c,w,h,t,m,ax='X'):             # fazzoletto verticale, di piatto su ax
    return box(n,c,(t,w,h) if ax=='X' else (w,t,h),m,0)
def pilastro(H=EAVE):
    for y in(-.04,-.40): box('ala',(0,y,H/2),(.34,.026,H),ZIN,0)
    box('anima',(0,-.22,H/2),(.022,.34,H),ZI2,0); box('piastra',(0,-.22,.015),(.5,.6,.03),ZIN,0)
    if HI:
        for z in(1.3,4.45,6.45,H-.06): box('costola',(0,-.22,z),(.31,.33,.02),ZIN,0)
        for sx in(-1,1):
            for y in(-.02,-.46): bolt((sx*.2,y,.03),.016)
# ---------------------------------------------------------------- copertura
D0=.25; DF=6.0; LOW=lambda d:8.16+(d-DF)*(11.75-8.16)/(HW-DF); TOP=lambda d:RY(d)-.42
def capriata():
    trave('puntone',(0,-D0,TOP(D0)),(0,-HW,TOP(HW)),.24,.34,ZIN)                     # dal pilastro al colmo
    box('mensola',(0,-.45,EAVE-.42),(.30,.55,.5),ZIN,0)
    pipe('saetta',[(0,-.45,EAVE-.95),(0,-2.1,TOP(2.1)-.12)],.065,ZIN,8)
    asta('catena',(0,-DF+.9,TOP(DF-.9)-.12),(0,-HW,LOW(HW)),.18,.18,ZIN)
    n=9; X=[DF+(HW-DF)*i/n for i in range(n+1)]
    for i in range(n):
        a,b=X[i],X[i+1]; m=(a+b)/2
        if i: pipe('diagonale',[(0,-a,LOW(a)),(0,-m,TOP(m)-.1)],.055,ZIN,8)
        pipe('diagonale',[(0,-m,TOP(m)-.1),(0,-b,LOW(b))],.055,ZIN,8)
        if HI:
            lastra('fazzoletto',(0,-m,TOP(m)-.24),.44,.24,.016,ZI2); lastra('fazzoletto',(0,-b,LOW(b)+.15),.44,.22,.016,ZI2)
    pipe('montante',[(0,-HW,LOW(HW)),(0,-HW,TOP(HW))],.055,ZIN,8)
    lastra('coprigiunto',(0,-HW+.3,RIDGE-.55),.6,.5,.03,ZI2)
PU=[1.0+2.1*i for i in range(13)]
def arcarecci():                            # x da -B/2 a B/2, origine in mezzo alla campata
    for d in PU:
        z=RY(d)-.12; box('arcareccio',(0,-d,z),(B-.1,.09,.20),ZIN,0) if not HI else trave('arcareccio',(-B/2,-d,z),(B/2,-d,z),.10,.20,ZIN,.014)
    x=B/2-.14
    for a,b in((PU[0],PU[4]),(PU[4],PU[8]),(PU[8],PU[12])):   # croci di tondo, con la piastra in mezzo
        za,zb=RY(a)-.3,RY(b)-.3; m=(a+b)/2; zm=(za+zb)/2
        pipe('tondo',[(-x,-a,za),(x,-b,zb)],.034,ZIN,6); pipe('tondo',[(x,-a,za),(-x,-b,zb)],.034,ZIN,6)
        box('piastra',(0,-m,zm-.02),(.46,.46,.02),ZIN,0,1,Matrix.Rotation(-math.atan(K),3,'X')@Matrix.Rotation(math.pi/4,3,'Z'))
def reticolare(h=1.25):                     # origine sul corrente alto
    trave('corrente',(-B/2,0,0),(B/2,0,0),.16,.16,ZIN,.016); asta('corrente',(-B/2,0,-h),(B/2,0,-h),.13,.13,ZIN)
    n=8; w=B/n
    for i in range(n):
        a=-B/2+i*w; pipe('diagonale',[(a,0,-.05 if i%2 else -h),(a+w,0,-h if i%2 else -.05)],.042,ZIN,8)
        if HI and i: lastra('fazzoletto',(a,0,(-.13 if i%2 else -h+.12)),.34,.18,.014,ZI2,'Y')
def controvento(f=1):                       # da in alto a sinistra a in basso a destra (f=-1: il contrario)
    a=(f*(-B/2+.3),-.30,6.5); b=(f*(B/2-.4),-.30,.55)
    pipe('saetta',[a,b],.085,ZIN,12)
    for p in(a,b): box('piastra',(p[0]+f*(.05 if p is a else -.05),-.30,p[2]),(.5,.03,.5),ZI2,0)
# ---------------------------------------------------------------- serramenti
def uccello(x,y,z,s,f=1):                   # sagoma adesiva del falco contro gli urti degli uccelli
    P=[(-.5,.18),(-.22,.10),(-.06,.05),(0,.16),(.05,.06),(.24,.16),(.5,.10),(.27,.02),(.09,-.05),(.07,-.20),(.13,-.34),(0,-.27),(-.10,-.33),(-.05,-.17),(-.09,-.04),(-.28,-.01)]
    poly('uccello',[[(x+f*px*s,y,z+pz*s) for px,pz in P]],UCC)
NL,NH=8,1.9
def nastro():
    w=(B-.44)/NL; x0=-(B-.44)/2
    for z in(.04,NH-.04): box('telaio',(0,-.06,z),(B-.4,.12,.09),VER,.005)
    box('davanzale',(0,-.09,-.03),(B-.4,.22,.05),BI2,0)
    box('trave di gronda',(0,-.14,NH+.16),(B-.36,.16,.24),ZIN,0)
    for i in range(NL+1): box('montante',(x0+i*w,-.06,NH/2),(.085 if i%2 else .12,.11,NH-.1),VER,.005)
    if HI:
        for i in range(NL):                 # i battenti: un telaio dentro l'altro, maniglia sulle luci pari
            c=x0+(i+.5)*w
            for s in(-1,1): box('battente',(c+s*(w/2-.085),-.085,NH/2),(.045,.05,NH-.2),VER,0); box('battente',(c,-.085,NH/2+s*(NH/2-.11)),(w-.16,.05,.045),VER,0)
            if i%2==0: box('maniglia',(c+w/2-.085,-.125,NH*.45),(.025,.035,.14),ALL,0)
    for i,s in((1,1),(4,-1),(6,1)): uccello(x0+(i+.5)*w,-.045,NH*.55+.1*s,.34,s)
VH,VN=4.25,6
def vetrata():                              # luci grandi; il traverso sta in basso, dietro la ringhiera
    w=(B-.44)/VN; x0=-(B-.44)/2
    for z in(.05,VH-.05): box('telaio',(0,-.07,z),(B-.4,.14,.11),VER,.006)
    for i in range(VN+1): box('montante',(x0+i*w,-.07,VH/2),(.16 if i%3==0 else .09,.13,VH-.1),VER,.006)
    box('traverso',(0,-.06,.95),(B-.44,.07,.06),VER,0); box('trave di gronda',(0,-.14,VH+.15),(B-.36,.16,.24),ZIN,0)
    if HI:
        for i in range(VN):
            c=x0+(i+.5)*w
            for s in(-1,1): box('battente',(c+s*(w/2-.09),-.10,VH/2+.45),(.05,.05,VH-1.15),VER,0)
        for i in(1,4): box('serratura',(x0+i*w+.10,-.16,2.0),(.09,.05,.34),ALL,.006)
    for i,s in((0,1),(2,-1),(5,1)): uccello(x0+(i+.5)*w,-.05,2.9+.25*s,.42,s)
# ---------------------------------------------------------------- galleria del tavolo
GW,GD,GZ,GR=10.7,2.05,2.95,3.85              # larga, profonda, quota, lunghezza della scala
def ringh(P,m=CHI,hh=(.52,1.02),r=.028,step=1.25,base=0):        # corrimano e corrente in tubo, ritti
    for h in hh: pipe('corrente',[(a,b,c+h) for a,b,c in P],r if h>1 else r*.8,m,8)
    for a,b in zip(P,P[1:]):
        a=V(a); b=V(b); n=max(1,round((b-a).length/step))
        for i in range(n+1): q=a.lerp(b,i/n); box('ritto',(q.x,q.y,q.z+hh[-1]/2),(.045,.045,hh[-1]),m,0)
def galleria():
    y1=-GD
    box('impalcato',(0,-GD/2,GZ-.06),(GW,GD,.12),BI2,0); box('trave',(0,y1+.10,GZ-.20),(GW,.14,.22),ZIN,0)
    box('parapetto',(0,y1,GZ+.50),(GW,.07,1.16),BIA,.006); box('cimasa',(0,y1,GZ+1.10),(GW+.04,.12,.05),ZIN,0)
    for i in range(5): x=-GW/2+.08+(GW-.16)*i/4; box('ritto',(x,y1+.10,GZ/2-.12),(.13,.13,GZ-.26),ZIN,.006)
    box('tramezza',(0,-.75,GZ/2-.06),(GW-.1,.07,GZ-.13),BIA,0); box('zoccolino',(0,-.795,.06),(GW-.1,.02,.12),BI2,0)
    for i in range(1,8 if HI else 1): box('giunto',(-GW/2+GW*i/8,-.79,GZ/2),(.02,.008,GZ-.3),BI2,0)
    x=1.15; box('porta',(x,-.80,1.08),(1.06,.05,2.16),VER,0); box('vetro',(x,-.83,1.16),(.78,.02,1.72),BUI,0); box('maniglia',(x+.43,-.86,1.05),(.03,.05,.24),ALL,0)
    x=-1.9; box('finestra',(x,-.80,1.55),(1.9,.05,1.0),VER,0); box('vetro',(x,-.83,1.55),(1.74,.02,.84),BUI,0); box('montante',(x,-.845,1.55),(.06,.02,.84),VER,0)
    for x in(-3.9,-1.3,1.3,3.9): box('plafoniera',(x,y1+.24,GZ-.36),(1.5,.10,.07),BI2,0); box('neon',(x,y1+.24,GZ-.405),(1.4,.05,.025),LUC,0)
    # sopra: bancone scuro, sedie e qualche cassa contro le finestre
    box('bancone',(0,-.62,GZ+.72),(6.4,.5,.05),NER,0); [box('gamba',(q,-.62,GZ+.36),(.05,.44,.70),NER,0) for q in(-3.1,0,3.1)]
    for q in(-2.2,-.9,.6,2.0): box('monitor',(q,-.55,GZ+1.0),(.62,.05,.40),NER,.006); box('piede',(q,-.55,GZ+.77),(.2,.16,.06),NER,0)
    for s in(-1,1):                          # scale addossate al muro, che scendono verso l'esterno
        n=15; rn=GR/n; rs=GZ/n; xa=s*GW/2; ya,yb=-.12,-1.28
        for y in(ya,yb): asta('cosciale',(xa,y,GZ-.10),(xa+s*(GR+.05),y,-.02+.07),.05,.26,ZIN)
        for i in range(n): x=xa+s*rn*(i+.5); box('pedata',(x,(ya+yb)/2,GZ-rs*(i+1)),(rn+.03,1.12,.045),LE2,0)
        ringh([(xa,yb-.02,GZ),(xa+s*GR,yb-.02,.05)],CHI,(.40,.72,1.02),.026,1.0)
        poly('tamponamento',[[(xa,yb+.03,0),(xa+s*(GR-.30),yb+.03,0),(xa,yb+.03,GZ-.34)][::s]],BIA)
        ringh([(xa,yb,GZ),(xa,y1,GZ)],CHI,(.52,1.02),.026,2)
# ---------------------------------------------------------------- lato tribuna (origine sul muro, y = -distanza)
def regia(w=7.2,d=3.9,z=3.75):
    box('solaio',(0,-d/2,z-.19),(w,d,.34),BIA,.008); box('bordo',(0,-d-.03,z+.05),(w+.08,.07,.30),LEG,.01); [box('bordo',(s*(w/2+.02),-d/2,z+.05),(.07,d,.30),LEG,.01) for s in(-1,1)]
    for s in(-1,1): box('montante',(s*(w/2-.22),-d+.28,(z-.36)/2),(.20,.20,z-.36),BIA,.01)
    for a,b in(((-w/2+.06,-d+.02),(w/2-.06,-d+.02)),((-w/2+.06,-.3),(-w/2+.06,-d+.02)),((w/2-.06,-.3),(w/2-.06,-d+.02))):
        a=V((*a,z+.2)); b=V((*b,z+.2)); l=(b-a).length; n=max(1,round(l/1.75))
        for i in range(n+1): q=a.lerp(b,i/n); box('ritto',(q.x,q.y,q.z+.50),(.05,.05,1.0),ALL,0)
        asta('corrimano',a+V((0,0,1.02)),b+V((0,0,1.02)),.06,.045,ALL); asta('guida',a+V((0,0,.06)),b+V((0,0,.06)),.04,.04,ALL)
        poly('lastra',[[a+V((0,0,.08)),b+V((0,0,.08)),b+V((0,0,1.0)),a+V((0,0,1.0))]],VET)
    # banco della regia con la telecamera sul treppiede
    box('banco',(.4,-d+.62,z+.78),(4.2,.62,.05),NER,0); [box('gamba',(q,-d+.62,z+.38),(.05,.5,.78),NER,0) for q in(-1.6,.4,2.4)]
    for q,r in((-.9,.62),(.1,.62),(1.3,.9)): box('monitor',(q,-d+.55,z+1.06),(r,.05,r*.6),NER,.006)
    if HI:
        for i in range(10): box('tasti',(1.9+.045*(i%5),-d+.50-.07*(i//5),z+.82),(.03,.045,.02),ROS if i==3 else CHI,0)
    c=(-2.5,-d+.75,z+1.42)
    for a in(0,2.1,4.2): pipe('treppiede',[c,(c[0]+.42*math.cos(a+.5),c[1]+.42*math.sin(a+.5),z+.0)],.018,NER,6)
    box('telecamera',(c[0],c[1]-.05,c[2]+.14),(.16,.36,.18),NER,.02); cyl('obiettivo',(c[0],c[1]-.31,c[2]+.15),.055,.18,NE2,'Y',16)
    # porte a vetri del passaggio
    for s in(-1,1): box('telaio',(s*1.72,-.12,1.25),(.10,.14,2.5),VER,0)
    box('telaio',(0,-.12,2.5),(3.54,.14,.12),VER,0); box('traverso',(0,-.11,2.12),(3.4,.10,.07),VER,0)
    for x in(-.84,.84):
        for s in(-1,1): box('battente',(x+s*.76,-.15,1.05),(.10,.07,2.08),VE2,0)
        for zz in(.10,1.0,2.06): box('battente',(x,-.15,zz),(1.6,.07,.11 if zz!=.10 else .2),VE2,0)
        box('maniglione',(x,-.22,1.0),(1.1,.05,.06),ROS,0)
    box('uscita',(0,-.16,2.78),(.62,.07,.22),VE2,0); box('uscita luce',(0,-.20,2.78),(.52,.012,.13),LUC,0)
    box('idrante',(3.0,-.16,1.35),(.62,.20,.72),ROS,.01); box('quadro',(-3.0,-.13,1.6),(.5,.16,.8),BI2,.01)
T0,TD,TR,TN=8.025,1.25,.45,5                 # primo gradone a 8,025 m dal muro; profondo, alto, quanti
def panca(L=2.4):                            # cassone chiaro: seduta, fronte coi due fori, testate
    box('seduta',(0,0,.43),(L-.02,.56,.045),PAN,.008); box('fronte',(0,-.235,.205),(L-.05,.035,.41),PA2,0); box('dorso',(0,.235,.205),(L-.05,.035,.41),PA2,0)
    for s in(-1,1): box('testata',(s*(L/2-.04),0,.205),(.035,.47,.41),PA2,0)
    if HI:
        for s in(-.28,.28): cyl('foro',(s,-.254,.23),.045,.006,FOR,'Y',14)
        for x in(-L/2+.12,0,L/2-.12):
            for y in(-.16,.16): bolt((x,y,.4525),.006)
def scalini(w=1.2):                          # due alzate per gradone, pedate in grigliato
    for i in range(TN):
        y=-(T0-i*TD); z=i*TR
        for j,(yy,zz) in enumerate(((y+.15,z+.225),(y+.15+.42,z+.45))):
            box('pedata',(0,yy,zz-.02),(w,.34,.035),GRI,0)
            if HI: [box('nervatura',(0,yy-.14+.047*k,zz+.002),(w-.04,.012,.014),ZIN,0) for k in range(7)]
            for s in(-1,1): box('squadra',(s*(w/2-.02),yy,zz-.12),(.035,.30,.18),ZI2,0)
def ringhiera(L=2.4):                        # dietro l'ultima fila: origine a terra del camminamento
    for z in(.14,1.02): pipe('corrente',[(-L/2+.05,0,z),(L/2-.05,0,z)],.026,ARA,8)
    for s in(-1,1): pipe('ritto',[(s*(L/2-.05),0,0),(s*(L/2-.05),0,1.02)],.026,ARA,8)
    for i in range(1,18 if HI else 7): x=-L/2+.05+(L-.1)*i/(18 if HI else 7); box('tondino',(x,0,.58),(.014,.014,.88) if HI else(.03,.014,.88),ARA,0)
    box('fermapiede',(0,-.05,.02),(L,.035,.26),LEG,.004)
def fianco():                                # scende coi gradoni, dal camminamento al primo
    P=[(0,-(T0-TD*TN+.0),TN*TR)]+[(0,-(T0-i*TD)-.02,(i+.0)*TR) for i in(0,)]
    a=V((0,-(T0-TN*TD),TN*TR)); b=V((0,-T0,TR*.55)); 
    for h in(.35,1.0): pipe('corrente',[a+V((0,0,h)),b+V((0,0,h)),b+V((0,-.02,-TR*.5))] if h==1 else[a+V((0,0,h)),b+V((0,0,h))],.026,ARA,8)
    for i in range(5): q=a.lerp(b,i/4); pipe('ritto',[q-V((0,0,.1)),q+V((0,0,1))],.024,ARA,8)
    for i in range(1,30 if HI else 9): q=a.lerp(b,i/(30 if HI else 9)); box('tondino',(0,q.y,q.z+.68),(.013,.013 if HI else .03,.66),ARA,0)
LZ=3.4
def loggia():                                # x da -8 (testata) a 8 (tribuna)
    box('soletta',(-1.5,-1.35,LZ-.15),(13,2.7,.30),BIA,.006); box('pianerottolo',(6.4,-2.3,LZ-.35),(3.0,4.6,.70),BIA,.008)
    box('muro',(-1.5,-2.55,(LZ-.3)/2),(13,.14,LZ-.3),BI2,0); box('muro',(6.4,-4.42,(LZ-.7)/2),(2.9,.14,LZ-.7),BI2,0); box('muro',(7.8,-2.3,(LZ-.7)/2),(.12,4.3,LZ-.7),BI2,0)
    n=17; L=5.2; xa=4.9
    for y in(-2.75,-4.3): asta('cosciale',(xa,y,LZ-.12),(xa-L,y,.10),.05,.24,NE2)
    for i in range(n): box('pedata',(xa-L*(i+.5)/n,-3.53,LZ-LZ/n*(i+1)),(L/n+.04,1.5,.045),NE2,0)
    for y in(-2.72,-4.33): ringh([(xa,y,LZ),(xa-L,y,.05)],CHI,(.52,1.02),.026,1.3)
    ringh([(-7.9,-2.62,LZ),(xa,-2.62,LZ)],CHI,(.35,.68,1.05),.026,1.6); ringh([(xa+.05,-4.52,LZ),(7.82,-4.52,LZ),(7.82,-.2,LZ)],CHI,(.35,.68,1.05),.026,1.5)
    # sotto: saracinesca e manifesto; sopra: sedute arancioni e casse accatastate
    box('telaio',(-5.0,-2.66,1.35),(2.7,.08,2.7),VER,0)
    for i in range(18 if HI else 1): box('doga',(-5.0,-2.72,.12+.145*i) if HI else(-5.0,-2.71,1.33),(2.5,.03,.125 if HI else 2.55),ZI2,0)
    box('porta',(-1.4,-2.66,1.08),(1.1,.08,2.16),VE2,0)
    for x in(-6.6,-4.4,-2.2): box('sedute',(x,-1.1,LZ+.45),(1.9,.5,.08),ARA,.01); box('sedute',(x,-.85,LZ+.75),(1.9,.06,.42),ARA,.01); [box('gamba',(x+s*.8,-1.1,LZ+.21),(.05,.42,.42),NE2,0) for s in(-1,1)]
    for x,z,w in((1.0,.3,1.2),(2.3,.3,1.1),(1.5,.85,1.3)): box('cassa',(x,-1.0,LZ+z),(w,.8,.55),CAR,.02)
# ---------------------------------------------------------------- testate e pezzi appesi
def mensola(f=1):                            # ripiano lungo il muro della testata, casse accostate all'angolo (x<0; f=-1: x>0)
    box('ripiano',(0,-.42,2.72),(3.0,.80,.06),ZIN,.004)
    for x in(-1.1,1.1): asta('saetta',(x,-.05,2.15),(x,-.72,2.68),.04,.05,ZI2); box('staffa',(x,-.03,2.4),(.05,.05,.62),ZI2,0)
    for x in(-1.0*f,-.18*f):
        box('cassa',(x,-.42,3.40),(.78,.62,1.28),NER,.02); box('griglia',(x,-.735,3.40),(.70,.02,1.20),NE2,0)
        if HI: cyl('cono',(x,-.75,3.13),.27,.02,NER,'Y',24); cyl('tromba',(x,-.75,3.72),.13,.02,NER,'Y',18)
def traliccio(L=6.6):                        # scala di tubi appesa in orizzontale
    for z in(0,.52):
        for y in(-.25,-.62): pipe('corrente',[(-L/2,y,z),(L/2,y,z)],.028,CHI,8)
    n=12
    for i in range(n+1):
        x=-L/2+L*i/n; [pipe('ritto',[(x,y,0),(x,y,.52)],.018,CHI,6) for y in(-.25,-.62)]; pipe('ritto',[(x,-.25,0),(x,-.62,0)],.018,CHI,6)
        if i<n: pipe('diagonale',[(x,-.62,0 if i%2 else .52),(x+L/n,-.62,.52 if i%2 else 0)],.015,CHI,6)
    for x in(-L*.33,L*.33): box('staffa',(x,-.33,-.06),(.08,.66,.07),ZI2,0); box('piastra',(x,-.02,-.02),(.2,.03,.4),ZI2,0)
def maxischermo(w=3.5,h=2.2):                # origine al centro dello schermo
    box('cassa',(0,.08,0),(w,.16,h),NER,.012); box('schermo',(0,-.01,0),(w-.10,.02,h-.10),SCH,0)
    for i in range(1,7 if HI else 1): box('giunto',(-w/2+w*i/7,-.022,0),(.008,.006,h-.1),NER,0)
    for j in range(1,4 if HI else 1): box('giunto',(0,-.022,-h/2+h*j/4),(w-.1,.006,.008),NER,0)
    for s in(-1,1): pipe('tirante',[(s*w*.36,.1,h/2),(s*w*.36,.1,h/2+1.0)],.02,ZIN,6)
    box('traversa',(0,.1,h/2+.05),(w*.9,.10,.10),ZIN,0)
    box('scatola',(0,.05,-h/2-.33),(.95,.34,.42),NE2,.01); box('griglia',(0,-.13,-h/2-.33),(.85,.01,.32),NER,0); [pipe('catena',[(s*.36,.05,-h/2-.12),(s*.36,.05,-h/2)],.012,ZIN,5) for s in(-1,1)]
def tabellone(w=3.2,h=2.0):                  # la schermata sta a y=-.085
    box('cassa',(0,.10,0),(w+.14,.30,h+.14),NER,.012)
    for s in(-1,1): box('cornice',(s*(w/2+.035),-.07,0),(.07,.07,h+.14),NE2,.006); box('cornice',(0,-.07,s*(h/2+.035)),(w+.14,.07,.07),NE2,.006)
    for s in(-1,1): box('staffa',(s*.9,.30,0),(.10,.14,1.2),ZIN,0)
def televisore(w=2.9,h=1.65):
    box('cassa',(0,-.16,0),(w,.10,h),NER,.012); box('schermo',(0,-.215,0),(w-.10,.01,h-.10),SCH,0); box('staffa',(0,-.06,0),(.7,.12,.6),ZI2,0)
def porta(w=2.3,h=2.35):
    for s in(-1,1): box('telaio',(s*(w/2+.07),-.06,h/2),(.15,.16,h+.02),VE2,.006)
    box('telaio',(0,-.06,h+.07),(w+.29,.16,.16),VE2,.006)
    for s in(-1,1):
        box('anta',(s*w/4,-.05,h/2),(w/2-.03,.06,h-.03),ANT,0); box('piatto',(s*w/4,-.085,.12),(w/2-.08,.012,.2),ALL,0); box('maniglione',(s*w/4,-.13,1.02),(w/2-.22,.05,.07),NER,.006)
    box('uscita',(0,-.09,h+.52),(.62,.08,.22),VE2,.006); box('uscita luce',(0,-.135,h+.52),(.54,.012,.14),LUC,0); box('plafoniera',(0,-.10,h+.78),(.46,.12,.14),BIA,.01)
def anta():                                  # vano buio col telaio verde; anta bianca aperta con l'oblo' allungato
    box('vano',(0,-.02,1.1),(1.2,.03,2.2),FOR,0)
    for s in(-1,1): box('telaio',(s*.64,-.07,1.12),(.12,.16,2.24),VE2,0)
    box('telaio',(0,-.07,2.26),(1.4,.16,.12),VE2,0)
    box('anta',(1.28,-.14,1.1),(1.14,.06,2.16),BIA,.006); cornice=rr(.62,.34,.15)
    bm=bmesh.new(); bm.faces.new([bm.verts.new((1.28+x,-.176,1.62+y)) for x,y in cornice]); obj('cornice',bm,VER); bm=bmesh.new(); bm.faces.new([bm.verts.new((1.28+x*.82,-.180,1.62+y*.74)) for x,y in cornice]); obj('vetro',bm,BUI)
    box('maniglia',(1.78,-.20,1.05),(.12,.04,.03),NER,0); box('idrante',(2.45,-.10,1.35),(.5,.18,.62),ROS,.01); box('cartello',(2.45,-.02,2.15),(.3,.015,.3),ROS,0)
def cabina(w=5.2):                           # vetrata bassa coi serramenti verdi e il manifesto accanto
    z0,z1=1.15,3.0
    box('vetro',(0,-.03,(z0+z1)/2),(w,.03,z1-z0),BUI,0)
    for z in(z0,z1): box('telaio',(0,-.08,z),(w+.14,.15,.13),VER,0)
    for i in range(4): box('montante',(-w/2+w*i/3,-.08,(z0+z1)/2),(.12,.15,z1-z0),VER,0)
def cartellone():                            # struttura pieghevole appoggiata, con i piedi
    box('telo',(0,-.20,1.15),(2.5,.06,2.1),CAR,0,1,Matrix.Rotation(-.07,3,'X'))
    if HI:
        for i in range(4):
            for j in range(3): box('riquadro',(-.86+.57*i,-.24-.05*(1-j),.62+.5*j),(.34,.008,.14),BL2,0,1,Matrix.Rotation(-.07,3,'X'))
    for s in(-1,1): box('piede',(s*1.1,-.28,.04),(.06,.55,.05),NER,0)
def canala(H=4.2):                           # canala forata dei cavi, dal tetto alla galleria (origine in basso)
    box('canala',(0,-.50,H/2),(.34,.10,H),ALL,0); asta('canala',(0,-.50,H),(0,-1.9,H+.55),.34,.10,ALL)
    if HI:
        for k in range(26):
            for s in(-1,0,1): box('foro',(s*.10,-.553,.15+k*.155),(.045,.006,.07),FOR,0)
OUT={}; PZ_={k[1]:k[0] for k in((pilastro,'pk_pilastro'),(capriata,'pk_capriata'),(arcarecci,'pk_arcarecci'),(reticolare,'pk_reticolare'),(controvento,'pk_controvento'),(lambda:controvento(-1),'pk_controvento_s'),(nastro,'pk_nastro'),(vetrata,'pk_vetrata'),(galleria,'pk_galleria'),(regia,'pk_regia'),(loggia,'pk_loggia'),(panca,'pk_panca'),(scalini,'pk_scalini'),(ringhiera,'pk_ringhiera'),(fianco,'pk_fianco'),(mensola,'pk_mensola'),(lambda:mensola(-1),'pk_mensola_s'),(traliccio,'pk_traliccio'),(maxischermo,'pk_maxischermo'),(tabellone,'pk_tabellone'),(televisore,'pk_televisore'),(porta,'pk_porta'),(anta,'pk_anta'),(cabina,'pk_cabina'),(cartellone,'pk_cartellone'),(canala,'pk_canala'))}
for HI in(True,False):
    for n,f in PZ_.items(): piece(n); f(); count(n); bpy.context.view_layer.update(); OUT.setdefault(n,{})['hi' if HI else 'lo']=export(n+('_hi' if HI else '_lo'))
js='// --- src/graphics/Pikelc3DModel.js ---\n// Generato da tools/generate_pikelc3d.py: non modificare a mano.\nwindow.HIL_PIKELC_MODEL = '+json.dumps({'scale':1/SC,'srgb':1,'palette':PAL,'pieces':OUT},separators=(',',':'))+';\n'
open(OUTDIR+'/src/graphics/Pikelc3DModel.js','w',encoding='utf8',newline='\n').write(js); print('TRIANGOLI scritto',len(js)//1024,'KB')
x=0
for c in list(S.collection.children):
    for o in c.objects: o.location.x+=x
    x+=14
bpy.context.preferences.filepaths.save_version=0; bpy.ops.wm.save_as_mainfile(filepath=OUTDIR+'/models/pikelc.blend',compress=True)
