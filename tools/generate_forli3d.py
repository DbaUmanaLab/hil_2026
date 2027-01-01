"""Pattinodromo comunale di Forlì, modellato in Blender dalle foto in due livelli di dettaglio (hi, lo). Campata: 4,706 m.
  fo_pilastro     colonna in profilato verde, con la piastra e le mensole dei correnti (origine a terra, sul filo del muro)
  fo_correnti     i tre correnti orizzontali di una campata        fo_croce   controvento a X con il fazzoletto al centro
  fo_finestra     finestrone in ferro a 2 x 4 vetri (2,35 x 4,2 m, origine in basso)
  fo_tenda        lo stesso con la tenda a rullo crema tirata giù; fo_tenda_lato la lascia scoperta da una parte,
  fo_tenda_rotta  è quella strappata che pende dall'angolo
  fo_condotto     condotto dell'aria in lamiera a punte di diamante, una campata; fo_condotto_g ha la bocchetta
  fo_testa        chiusura del condotto                            fo_camino  salita verso la copertura, con il raccordo svasato
  fo_tabellone    i due tabelloni sovrapposti (origine: centro della schermata 3,1 x 3,75 m)
  fo_ingresso     porta grande sotto il tabellone, con l'anta verde aperta e le luci dietro
  fo_bassa        finestra bassa delle testate                     fo_ballatoio  ballatoio blu con la scala, scende verso +X
  fo_tromba       altoparlante a tromba                            fo_rete    rete raccolta nell'angolo
Assi: X lungo la parete, -Y verso la pista, Z in alto. Nel gioco li mette src/arenas/forli.js con HIL_FITTINGS.place.
Uscite: src/graphics/Forli3DModel.js, models/forli.blend.
Uso:  blender -b --factory-startup -P tools/generate_forli3d.py -- .
"""
import sys,os
_t=os.path.join(os.path.abspath(sys.argv[sys.argv.index('--')+1]),'tools'); _src=open(_t+'/generate_fittings3d.py',encoding='utf8').read(); _st=open(_t+'/generate_structures3d.py',encoding='utf8').read()
exec(_src[:_src.index('# ---------- laptop')]); exec(_src[_src.index('LUX=None'):_src.index('OUT={}')]); exec(_st[_st.index('def pipe('):_st.index('# ---------- finestra')])
SC=2200; OUTDIR=R
def M_(n,c,g='m',r=.5): return mat(n,c,r,g=g)
VER=M_('verde',(.012,.088,.050)); VE2=M_('verde in ombra',(.008,.055,.032)); VEC=M_('verde anta',(.010,.150,.075)); NER=M_('nero',(.012,.012,.014)); GRI=M_('griglia',(.04,.04,.045)); ZIN=M_('zincato',(.42,.44,.46)); BIA=M_('bianco',(.68,.68,.66)); ROS=M_('rosso',(.42,.035,.03)); GRG=M_('grigio',(.30,.31,.32))
BLU=M_('blu',(.014,.075,.34)); BL2=M_('blu in ombra',(.009,.045,.20)); PED=M_('gradini',(.045,.05,.065)); LUC=M_('luce',(1,.93,.78),'e'); LU2=M_('interno chiaro',(.86,.90,.90),'e'); COR=M_('corridoio',(.50,.52,.52)); VET=M_('vetro buio',(.10,.14,.16)); CAS=M_('cassa blu',(.02,.055,.17)); RET=M_('rete',(.66,.64,.58),'t')
L1=mat('lamiera',(.80,.80,.80),.4,g='k'); L2=mat('lamiera 2',(.71,.71,.72),.4,g='k'); L3=mat('lamiera 3',(.87,.87,.87),.4,g='k'); L4=mat('bordo lamiera',(.56,.56,.58),.4,g='k')
T1=mat('tenda',(.95,.95,.95),.9,g='k'); T2=mat('tenda in piega',(.84,.83,.81),.9,g='k')
B=80/17; G0,G1,G2=4.66,7.05,9.38            # correnti
def poly(n,F,m,sm=0):                        # facce da punti
    bm=bmesh.new(); D={}
    for f in F:
        vs=[D.setdefault(tuple(round(q,5) for q in p),None) or D.__setitem__(tuple(round(q,5) for q in p),bm.verts.new(p)) or D[tuple(round(q,5) for q in p)] for p in f]
        try: bm.faces.new(vs)
        except ValueError: pass
    me=bpy.data.meshes.new(n); bm.normal_update(); bm.to_mesh(me); bm.free(); me.materials.append(m); o=bpy.data.objects.new(n,me); COL.objects.link(o)
    if sm: me.shade_smooth()
    return o
def ang(n,a,b,w,t,m):                        # angolare fra due punti della parete (ali: una piatta, una in fuori)
    a=V(a); b=V(b); d=b-a; l=d.length; r=Matrix.Rotation(-math.atan2(d.z,d.x),3,'Y'); c=(a+b)/2
    for s,o in(((l,t,w),(0,0,0)),((l,w,t),(0,-w/2,-w/2+t/2))):
        bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,vec=s,verts=bm.verts); bmesh.ops.translate(bm,vec=o,verts=bm.verts); bmesh.ops.rotate(bm,matrix=r,verts=bm.verts); bmesh.ops.translate(bm,vec=c,verts=bm.verts); obj(n,bm,m)
        if not HI: break
def pilastro(H=13.7):
    for y in(-.05,-.37): box('ala',(0,y,H/2),(.30,.03,H),VER,0)
    box('anima',(0,-.21,H/2),(.022,.30,H),VE2,0); box('piastra',(0,-.21,.015),(.46,.52,.03),VER,.004)
    if HI:
        for z in(G0,G1,G2,11.55): box('costola',(0,-.21,z),(.28,.29,.02),VER,0)
        for z in(G0,G1,G2):
            for s in(-1,1): box('squadretta',(s*.20,-.11,z-.02),(.14,.10,.20),VE2,.004)
        for sx in(-1,1):
            for y in(-.02,-.42): bolt((sx*.19,y,.03),.014)
def correnti():
    L=B-.30
    for z in(G0,G1,G2):
        box('anima',(0,-.10,z),(L,.018,.18),VE2,0)
        for s in(-1,1): box('ala',(0,-.10,z+s*.09),(L,.13,.018),VER,0)
def croce():
    a,b=-B/2+.2,B/2-.2; y=-.14
    ang('diagonale',(a,y,G0+.15),(b,y,G2-.15),.11,.014,VER); ang('diagonale',(a,y-.03,G2-.15),(b,y-.03,G0+.15),.11,.014,VER)
    box('fazzoletto',(0,y-.045,(G0+G2)/2),(.46,.014,.42),VER,0)
    for x in(a,b):
        for z in(G0+.2,G2-.2): box('fazzoletto',(x,y-.02,z),(.30,.012,.34),VE2,0)
W,H=2.35,4.2
def telaio(y=-.10):
    for s in(-1,1): box('telaio',(s*(W/2-.04),y,H/2),(.08,.12,H),VER,.006)
    for z in(.04,H-.04): box('telaio',(0,y,z),(W,.12,.08),VER,.006)
    box('davanzale',(0,y-.05,-.03),(W+.18,.24,.05),VE2,.006); box('coprifilo',(0,y-.01,H+.03),(W+.14,.13,.05),VE2,.004)
def finestra():
    telaio(); box('montante',(0,-.10,H/2),(.055,.09,H-.1),VER,.005)
    for i in(1,2,3): box('traverso',(0,-.10,H*i/4),(W-.1,.08,.05),VER,.005)
    if HI:                                   # ribalta: le due luci in mezzo hanno il loro telaio e la maniglia
        for s in(-1,1):
            x=s*W/4
            for k in(-1,1): box('battente',(x+k*(W/4-.065),-.145,H*.625),(.035,.03,H/4-.06),VE2,.004); box('battente',(x,-.145,H*.625+k*(H/8-.045)),(W/2-.13,.03,.035),VE2,.004)
            box('maniglia',(x,-.175,H*.5+.07),(.12,.03,.025),ZIN,.004)
def telo(f,x0,x1,z0,z1,nx=10,nz=22,m=T1):    # telo che ondeggia: f(u,v) sposta il punto
    nx,nz=(nx,nz) if HI else(3,6); Q=[[f(i/nx,j/nz,x0+(x1-x0)*i/nx,z0+(z1-z0)*j/nz) for i in range(nx+1)] for j in range(nz+1)]
    return poly('telo',[(Q[j][i],Q[j][i+1],Q[j+1][i+1],Q[j+1][i]) for j in range(nz) for i in range(nx)],m,1)
def rullo(x0,x1): cyl('rullo',((x0+x1)/2,-.24,H-.02),.055,x1-x0,T2,'X',14); [box('staffa',(x,-.21,H-.02),(.02,.12,.14),VE2,0) for x in(x0,x1)]
def tenda(x0=-W/2+.02,x1=W/2+.10,z0=-.06):
    telaio(); rullo(x0,x1)
    telo(lambda u,v,x,z:(x,-.245-.012*math.sin(v*23)-.010*math.sin(u*5+v*3)-.03*(1-v)**3,z),x0,x1,z0,H)
    for k in range(1,5 if HI else 1): z=z0+(H-z0)*k/5; box('piega',((x0+x1)/2,-.265,z),(x1-x0-.01,.006,.022),T2,0)      # le stecche che si vedono nelle foto
    cyl('asta',((x0+x1)/2,-.275,z0),.022,x1-x0,T2,'X',10); pipe('catenella',[(x1+.03,-.25,H),(x1+.03,-.25,1.2)],.006,BIA,5)
def tenda_lato():
    finestra(); x0,x1=-W/2-.04,W*.17; rullo(-W/2,W/2); telo(lambda u,v,x,z:(x,-.25-.012*math.sin(v*21)-.01*math.sin(u*4+v*3),z),x0,x1,-.05,H)
    for k in range(1,5 if HI else 1): z=H*k/5; box('piega',((x0+x1)/2,-.27,z),(x1-x0-.01,.006,.022),T2,0)
    cyl('asta',((x0+x1)/2,-.28,-.05),.022,x1-x0,T2,'X',10)
def tenda_rotta():                           # il telo si è staccato: resta un lembo appeso in alto, più lungo a destra
    finestra(); x0,x1=-W/2,W/2+.06; rullo(x0,x1)
    telo(lambda u,v,x,z:(x,-.25-.05*math.sin(u*7)*(1-v)-.06*(1-v),H-(1-v)*(.25+1.05*max(0,1-abs(u-.62)*1.75)+.10*math.sin(u*9))),x0,x1,0,H,16,10)
DH,DD=1.16,.82
def condotto(bocca=0):
    n=4; w=B/n; y0=-.06; y1=y0-DD
    for i in range(n):
        a=-B/2+i*w; b=a+w; c=(a+b)/2; p=.032; m=(L1,L3,L2,L1)[i]
        if bocca and i==1:
            poly('fronte',[((a,y1,0),(b,y1,0),(b,y1,DH),(a,y1,DH))],L1)
            box('cornice',(c,y1-.012,DH*.52),(.74,.03,.46),L2,.004); box('bocca',(c,y1-.03,DH*.52),(.64,.012,.36),NER,0)
            for k in range(9 if HI else 0): box('lamella',(c,y1-.04,DH*.52-.155+k*.039),(.63,.02,.010),GRG,0,rot=Matrix.Rotation(.5,3,'X'))
        else:                                # piega a X: il centro sporge, le quattro facce prendono luci diverse
            q=(c,y1-p,DH/2); P=[(a,y1,0),(b,y1,0),(b,y1,DH),(a,y1,DH)]
            for k in range(4): poly('fronte',[(P[k],P[(k+1)%4],q)],(L2,L1,L3,L1)[k] if m is not L2 else (L4,L2,L1,L2)[k])
        q=(c,(y0+y1)/2,-.03); P=[(a,y0,0),(b,y0,0),(b,y1,0),(a,y1,0)]
        for k in range(4): poly('fondo',[(P[k],P[(k+1)%4],q)][0:1],L4)
        poly('cielo',[((a,y1,DH),(b,y1,DH),(b,y0,DH),(a,y0,DH))],L1)
        box('flangia',(a,y1+.0,DH/2),(.045,.05,DH+.07),L4,0); box('flangia',(a,(y0+y1)/2,-.01),(.045,DD,.05),L4,0); box('flangia',(a,(y0+y1)/2,DH+.01),(.045,DD,.05),L4,0)
    for s in(0,DH): box('angolare',(0,y1-.006,s),(B,.03,.045),L4,0)
    if HI:
        for x in(-B/2+.02,0): pipe('mensola',[(x,y0+.05,-.05),(x,y1+.02,-.05)],.022,GRG,6); pipe('saetta',[(x,y0+.05,-.45),(x,y1+.25,-.06)],.016,GRG,6)
def testa():                                 # due facce: serve a destra o a sinistra
    poly('testa',[((0,-.06,0),(0,-.06-DD,0),(0,-.06-DD,DH),(0,-.06,DH))],L2); poly('testa',[((-.004,-.06,0),(-.004,-.06,DH),(-.004,-.06-DD,DH),(-.004,-.06-DD,0))],L2)
def camino(H=9.1):                           # dal condotto al tetto: svasatura, poi canna a conci
    a,b=1.15,.72; y0=-.04; y1=-.84; s=1.5
    F=lambda w0,w1,z0,z1,d0,d1,m: [poly('fianco',[((-w0,y0-d0,z0),(w0,y0-d0,z0),(w1,y0-d1,z1),(-w1,y0-d1,z1))],m),poly('fianco',[((w0,y0-d0,z0),(w0,y0,z0),(w1,y0,z1),(w1,y0-d1,z1))],L2),poly('fianco',[((-w0,y0,z0),(-w0,y0-d0,z0),(-w1,y0-d1,z1),(-w1,y0,z1))],L2)]
    F(a,b,0,s,.84,.74,L1); z=s; i=0
    while z<H-.1:
        t=min(H,z+1.25); p=.028; c=(0,y0-.74-p,(z+t)/2); P=[(-b,y0-.74,z),(b,y0-.74,z),(b,y0-.74,t),(-b,y0-.74,t)]
        for k in range(4): poly('concio',[(P[k],P[(k+1)%4],c)],(L2,L1,L3,L1)[k])
        for q in(-1,1): poly('fianco',[((q*b,y0-.74,z),(q*b,y0,z),(q*b,y0,t),(q*b,y0-.74,t))] if q>0 else [((-b,y0,z),(-b,y0-.74,z),(-b,y0-.74,t),(-b,y0,t))],L2)
        box('flangia',(0,y0-.37,z),(2*b+.08,.82,.045),L4,0); z=t; i+=1
def tabellone():                             # schermata a filo y=-.02: sopra il LED blu, sotto quello nero
    for w,z0,z1,m in((3.0,.25,1.875,CAS),(3.1,-1.875,.05,NER)):
        box('cassa',(0,.10,(z0+z1)/2),(w+.06,.20,z1-z0+.06),m,.012)
        for s in(-1,1): box('cornice',(s*(w/2+.015),-.015,(z0+z1)/2),(.045,.07,z1-z0+.07),GRI if m is NER else ZIN,.006); box('cornice',(0,-.015,(z0+z1)/2+s*((z1-z0)/2+.015)),(w+.075,.07,.045),GRI if m is NER else ZIN,.006)
    for s in(-1,1): box('montante',(s*1.05,.28,-.05),(.09,.09,4.3),VER,.006); box('staffa',(s*1.05,.235,.15),(.14,.03,.22),VER,0)
    pipe('cavo',[(.5+.3*t+.1*math.sin(t*7),.16,-1.9-.9*t) for t in(i/8 for i in range(9))],.016,NER,6)
def ingresso(w=3.3,h=2.75):                   # vano con il corridoio dietro, anta verde aperta contro il muro a destra
    d=1.5
    poly('fondo',[((-w/2,d,0),(w/2,d,0),(w/2,d,h),(-w/2,d,h))],LU2); poly('fianco',[((-w/2,0,0),(-w/2,d,0),(-w/2,d,h),(-w/2,0,h))],BIA); poly('fianco',[((w/2,d,0),(w/2,0,0),(w/2,0,h),(w/2,d,h))],BIA); poly('cielo',[((-w/2,0,h),(-w/2,d,h),(w/2,d,h),(w/2,0,h))],BIA); poly('pavimento',[((-w/2,0,.01),(w/2,0,.01),(w/2,d,.01),(-w/2,d,.01))],COR)
    box('bussola',(.25,d-.05,1.15),(1.0,.05,2.3),COR,0); box('vetro',(.25,d-.09,1.25),(.74,.02,1.7),VET,0); box('stipite',(-.95,d-.06,1.2),(.08,.06,2.4),ROS,0)
    for s in(-1,1): box('telaio',(s*(w/2+.06),-.05,h/2),(.13,.18,h),VEC,.008)
    box('architrave',(0,-.05,h+.06),(w+.25,.18,.13),VEC,.008)
    x=w/2+.13; box('anta',(x+.62,-.12,h/2),(1.18,.06,h-.06),VEC,.008)
    for i in range(9 if HI else 0): box('dogaggio',(x+.10+i*.13,-.155,h/2),(.02,.015,h-.12),VER,0)
    box('uscita',(0,-.07,h+.42),(.62,.07,.20),VEC,.006); box('uscita luce',(0,-.11,h+.42),(.54,.01,.13),BIA,0)
    box('quadro',(x+1.75,-.07,1.75),(.42,.12,.55),GRG,.01); box('idrante',(x+2.25,-.09,1.5),(.5,.16,.62),ROS,.012)
def bassa(w=1.75,h=1.15):                    # finestra bassa con il vetro dietro
    for s in(-1,1): box('telaio',(s*w/2,-.05,h/2),(.07,.10,h),GRG,.004); box('telaio',(0,-.05,h/2+s*h/2),(w+.07,.10,.07),GRG,.004)
    box('montante',(0,-.05,h/2),(.045,.07,h),GRG,0)
def tromba():
    box('staffa',(0,-.06,.0),(.05,.14,.16),GRG,0); cyl('motore',(0,-.20,0),.075,.16,GRG,'Y',14)
    lathe_=[(.03,-.0),(.05,.07),(.10,.14),(.19,.20),(.205,.215)]
    bm=bmesh.new(); k=20 if HI else 8; Q=[[bm.verts.new((r*math.cos(2*math.pi*i/k),-.26-z,r*math.sin(2*math.pi*i/k))) for i in range(k)] for r,z in lathe_]
    for a,b in zip(Q,Q[1:]):
        for i in range(k): bm.faces.new((a[i],a[(i+1)%k],b[(i+1)%k],b[i]))
    bm.faces.new(Q[0]); obj('campana',bm,GRG,50)
PW,PD,PZ,SW=6.2,1.55,4.15,1.15               # ballatoio: largo, fondo, quota; scala larga
def ballatoio():
    x0,x1=-PW/2,PW/2; y1=-.10-PD
    box('piano',(0,-.10-PD/2,PZ-.03),(PW,PD,.06),PED,0)
    for y in(-.16,y1+.04): box('trave',(0,y,PZ-.19),(PW,.09,.28),BLU,.006)
    for i in range(7 if HI else 3): x=x0+.05+(PW-.1)*i/(6 if HI else 2); box('traversa',(x,-.10-PD/2,PZ-.17),(.07,PD-.1,.18),BL2,0)
    for x in(x0+.12,x1-.12): box('montante',(x,y1+.10,PZ/2-.1),(.16,.16,PZ-.25),ROS,.008); ang('saetta',(x+(.1 if x<0 else -.1),y1+.10,PZ-1.0),(x+(.85 if x<0 else -.85),y1+.10,PZ-.3),.07,.012,BL2)
    def ring(P,steps,skip=0):
        for h in(.55,1.05): pipe('corrente',[(a,b,c+h) for a,b,c in P],.022 if h<1 else .03,BLU,8)
        for a,b in zip(P,P[1:]):
            a=V(a); b=V(b); l=(b-a).length; n=max(1,round(l/(1.2 if HI else 2.2)))
            for i in range(n+1): q=a.lerp(b,i/n); box('ritto',(q.x,q.y,q.z+.52),(.05,.05,1.04),BLU,0)
            m=int(l/.13)
            for i in range(1,m if HI else 1): q=a.lerp(b,i/m); box('tondino',(q.x,q.y,q.z+.5),(.014,.014,.98),BL2,0)
    ring([(x0+.03,-.12,PZ),(x0+.03,y1+.03,PZ),(x1-.02,y1+.03,PZ)],0)
    box('fermapiede',(0,y1+.0,PZ+.07),(PW,.02,.16),BLU,0)
    n=22; rs=PZ/n; rn=.262; L=rn*n; ya=-.12; yb=ya-SW      # scala: cosciali pieni, pedate scure
    A=math.atan2(PZ,L)
    for y in(ya,yb):
        poly('cosciale',[((x1,y,PZ+.06),(x1,y,PZ-.34),(x1+L-.14,y,0),(x1+L+.10,y,0),(x1+L+.10,y,.14))],BLU); poly('cosciale',[((x1,y-.012,PZ+.06),(x1+L+.10,y-.012,.14),(x1+L+.10,y-.012,0),(x1+L-.14,y-.012,0),(x1,y-.012,PZ-.34))],BLU)
        o=.0; ring([(x1+.02,y,PZ+o),(x1+L,y,.16)],0)
    for i in range(n): x=x1+rn*(i+.5); z=PZ-rs*(i+1); box('pedata',(x,(ya+yb)/2,z),(rn+.02,SW-.03,.035),PED,0); (box('alzata',(x-rn/2,(ya+yb)/2,z+rs/2),(.012,SW-.03,rs),BL2,0) if HI else None)
def rete():                                  # telo raccolto nell'angolo, appeso in alto e allargato in basso
    k,m=(56,20) if HI else(16,7); bm=bmesh.new(); Q=[]
    for j in range(m+1):
        t=j/m; z=1.15+4.9*t; r=.24*(1-t)**1.8+.07; Q.append([bm.verts.new((r*(1+.28*math.sin(a*9+t*2.2)+.14*math.sin(a*17-t*3))*math.cos(a),.55*r*(1+.28*math.sin(a*9+t*2.2))*math.sin(a),z)) for a in(2*math.pi*i/k for i in range(k))])
    for u,v in zip(Q,Q[1:]):
        for i in range(k): bm.faces.new((u[i],u[(i+1)%k],v[(i+1)%k],v[i]))
    obj('rete',bm,RET,60); pipe('fune',[(0,0,6.0),(0,0,11.4)],.014,ZIN,5)
OUT={}; PZ_=dict(fo_pilastro=pilastro,fo_correnti=correnti,fo_croce=croce,fo_finestra=finestra,fo_tenda=tenda,fo_tenda_lato=tenda_lato,fo_tenda_rotta=tenda_rotta,fo_condotto=condotto,fo_condotto_g=lambda:condotto(1),fo_testa=testa,fo_camino=camino,fo_tabellone=tabellone,fo_ingresso=ingresso,fo_bassa=bassa,fo_tromba=tromba,fo_ballatoio=ballatoio,fo_rete=rete)
for HI in(True,False):
    for n,f in PZ_.items(): piece(n); f(); count(n); bpy.context.view_layer.update(); OUT.setdefault(n,{})['hi' if HI else 'lo']=export(n+('_hi' if HI else '_lo'))
js='// --- src/graphics/Forli3DModel.js ---\n// Generato da tools/generate_forli3d.py: non modificare a mano.\nwindow.HIL_FORLI_MODEL = '+json.dumps({'scale':1/SC,'srgb':1,'palette':PAL,'pieces':OUT},separators=(',',':'))+';\n'
open(OUTDIR+'/src/graphics/Forli3DModel.js','w',encoding='utf8',newline='\n').write(js); print('TRIANGOLI scritto',len(js)//1024,'KB')
x=0
for c in list(S.collection.children):
    for o in c.objects: o.location.x+=x
    x+=8
bpy.context.preferences.filepaths.save_version=0; bpy.ops.wm.save_as_mainfile(filepath=OUTDIR+'/models/forli.blend',compress=True)
