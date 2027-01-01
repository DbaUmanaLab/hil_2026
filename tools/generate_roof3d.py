"""Coperture e impianti dei palazzetti ed esterni di San Benedetto, modellati in Blender in due livelli di dettaglio (hi, lo):
  Profilati lunghi 1 m, sezione 1 x 1 da scalare (l'asta va lungo X):
  ca_angolari     due angolari accoppiati con l'aria in mezzo      ca_angolare   un angolare
  ca_scatolare    tubo quadro a spigoli tondi                      ca_tubo       tubo tondo
  ca_fazzoletto   piastra di nodo 0,42 x 0,30 m, spessa 12 mm, con i bulloni e il cordone di saldatura (piano X-Z)
  ca_flangia      giunto a flangia fra due tratti di tubo, diametro 1 da scalare, coi bulloni
  Condotti dell'aria:
  co_rett         1,5 m di condotto 0,9 x 0,9 m: lamiera con la piega a croce, flange con angolari e bulloni
  co_angolo       cubo d'angolo dello stesso condotto              co_bocchetta  griglia di mandata 0,8 x 0,3 m
  co_tondo        1,5 m di condotto spiralato, raggio 1            co_diffusore  diffusore tondo a coni, origine sotto il condotto
  co_tessuto      2,5 m di manica in tessuto, raggio 1: cuciture, forellini, grinze      co_tappo  fondo della manica
  co_pendino      collare e tirante alto 1 m (raggio 1; il tirante si allunga a parte: co_tirante)
  Impianti:
  im_canalina     2 m di canalina coi cavi e la mensola            im_antincendio  3 m di tubo rosso con giunto, collare ed erogatore
  San Benedetto:
  sb_torre        torre faro a traliccio di 18 m con la scala a gabbia e il ballatoio      sb_proiettore  proiettore con visiera e staffa
  sb_lampione     lampione del parco (l: globo)                    sb_gazebo     gazebo a pagoda 4 x 4 m
  sb_palo         palo della recinzione alto 2 m coi tiranti
Assi: X lungo l'elemento, -Y verso la sala, Z in alto.   Uscite: src/graphics/Roof3DModel.js, models/coperture.blend.
Gruppi: k superficie (colore dal palazzetto), m colori fissi, t telo, l luce.
Uso:  blender -b --factory-startup -P tools/generate_roof3d.py -- .
"""
import sys,os,random
_t=os.path.join(os.path.abspath(sys.argv[sys.argv.index('--')+1]),'tools'); _src=open(_t+'/generate_fittings3d.py',encoding='utf8').read()
exec(_src[:_src.index('# ---------- laptop')]); exec(_src[_src.index('LUX=None'):_src.index('OUT={}')])
SC=1500
def M_(n,c,g='m',r=.5): return mat(n,c,r,g=g)
K=M_('superficie',(1,1,1),'k'); K2=M_('superficie in ombra',(.42,.42,.42),'k'); K3=M_('superficie chiara',(.75,.75,.75),'k'); BUL=M_('bullone',(.40,.41,.42)); NER=M_('nero',(.018,.018,.02)); ZNC=M_('zincato chiaro',(.55,.57,.59)); ZN2=M_('zincato scuro',(.30,.31,.33))
ROS=M_('rosso antincendio',(.50,.018,.012)); OTT=M_('ottone',(.55,.36,.10)); CAV=[M_('cavo %d'%i,c) for i,c in enumerate([(.02,.02,.022),(.03,.05,.16),(.30,.30,.30),(.22,.10,.02)])]
TEL=M_('telo bianco',(.86,.86,.84),'t'); TE2=M_('telo in ombra',(.62,.62,.60),'t'); GLB=M_('globo',(1,.95,.86),'l'); SCU=M_('ghisa',(.03,.05,.045))

def mesh(n,V_,F,m,liscio=0):
    me=bpy.data.meshes.new(n); me.from_pydata([tuple(v) for v in V_],[],F); me.materials.append(m)
    if liscio:
        for p in me.polygons: p.use_smooth=True
    me.update(); o=bpy.data.objects.new(n,me); COL.objects.link(o); return o
def prof(n,P,x0,x1,m,liscio=0,tappi=0):           # sezione chiusa [(y, z)] antioraria vista da +X, tirata lungo X
    N=len(P); Vv=[(x0,y,z) for y,z in P]+[(x1,y,z) for y,z in P]; F=[(i,(i+1)%N,(i+1)%N+N,i+N) for i in range(N)]
    if tappi: F+=[tuple(range(N))[::-1],tuple(range(N,2*N))]
    return mesh(n,Vv,F,m,liscio)
def giro(r,n,a0=0): return [(r*math.cos(a0+2*math.pi*i/n),r*math.sin(a0+2*math.pi*i/n)) for i in range(n)]
def asta(p,q,w,m,n=4,liscio=0):
    p,q=V(p),V(q); d=(q-p).normalized(); u=d.cross(V((0,0,1)) if abs(d.z)<.9 else V((1,0,0))).normalized(); v=d.cross(u); S=[u*y+v*z for y,z in giro(w*(.7071 if n==4 else .5),n,math.pi/4 if n==4 else 0)]
    return mesh('asta',[p+s for s in S]+[q+s for s in S],[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],m,liscio)
def bull(x,y,z,ax='Y',r=.012,h=.012,m=None):
    if HI: cyl('bullone',(x,y,z),r,h,m or BUL,ax,6)
# ---------- capriate
def ell(s,y0,t=.14,h=1.0,b=.42):                   # angolare: ala in basso, costa verso il centro
    P=[(y0,-.5),(y0+s*b,-.5),(y0+s*b,-.5+t),(y0+s*t,-.5+t),(y0+s*t,-.5+h),(y0,-.5+h)]
    return P if s>0 else P[::-1]
def angolari():
    for s in(-1,1): prof('angolare',ell(s,s*.08),-.5,.5,K)
def angolare(): prof('angolare',[(y-.5,z) for y,z in ell(1,0,.16,1,1)],-.5,.5,K)
def scatolare():
    P=[]
    for cx,cz,a in((.38,.38,0),(-.38,.38,1),(-.38,-.38,2),(.38,-.38,3)): P+=[(cx+.12*math.cos((a+k/2)*math.pi/2),cz+.12*math.sin((a+k/2)*math.pi/2)) for k in((0,1,2) if HI else(1,))]
    prof('scatolare',P,-.5,.5,K)
def tubo(): prof('tubo',giro(.5,10 if HI else 6),-.5,.5,K,1)
def fazzoletto():
    P=[(-.21,-.15),(.21,-.15),(.21,-.02),(.10,.15),(-.10,.15),(-.21,-.02)]
    for s in(-1,1): mesh('piastra',[(x,s*.006,z) for x,z in P],[tuple(range(6)) if s<0 else tuple(range(6))[::-1]],K3)
    mesh('bordo',[(x,s*.006,z) for s in(-1,1) for x,z in P],[(i,i+6,(i+1)%6+6,(i+1)%6) for i in range(6)],K)
    if HI:
        for x,z in((-.15,-.09),(-.05,-.09),(.05,-.09),(.15,-.09),(-.07,.03),(-.05,.10),(.07,.03),(.05,.10)):
            for s in(-1,1): bull(x,s*.012,z,r=.013)
        box('cordone',(0,0,-.150),(.42,.030,.012),K2,0)
def flangia():
    for s in(-1,1): cyl('flangia',(s*.10,0,0),.82,.16,K3,'X',14 if HI else 6)
    if HI:
        for y,z in giro(.68,6): cyl('bullone',(0,y,z),.09,.62,BUL,'X',6)
# ---------- condotti
def rett(L=1.5,a=.45):
    for ax in range(4):                              # quattro facce, ognuna con la piega a croce verso l'esterno
        R_=Matrix.Rotation(ax*math.pi/2,3,'X'); c=[(-L/2,-a,-a),(L/2,-a,-a),(L/2,-a,a),(-L/2,-a,a),(0,-a-.022,0)]
        mesh('lamiera',[R_@V(p) for p in c],[(0,1,4),(1,2,4),(2,3,4),(3,0,4)],K)
        for s in(-1,1):
            q=[(s*L/2-s*.0,-a,-a),(s*L/2-s*.035,-a-.035,-a-.035),(s*L/2-s*.035,-a-.035,a+.035),(s*L/2,-a,a)]
            b=box('flangia',(s*(L/2-.018),0,0),(.036,.001,.001),K3,0) if 0 else None
            f=[(s*(L/2-.036),-a-.03,-a-.03),(s*L/2,-a-.03,-a-.03),(s*L/2,-a-.03,a+.03),(s*(L/2-.036),-a-.03,a+.03),(s*(L/2-.036),-a,-a),(s*(L/2-.036),-a,a)]
            mesh('flangia',[R_@V(p) for p in f],[(0,1,2,3) if s>0 else (3,2,1,0),(4,0,3,5) if s>0 else (5,3,0,4)],K3)
            if HI:
                for z in(-.42,0,.42): o=R_@V((s*(L/2-.045),-a-.018,z)); cyl('bullone',tuple(o),.010,.022,BUL,'X',6)
    if HI:
        for z in(-.2,.2): box('nervatura',(0,-a-.012,z*0),(.03,.02,.001),K2,0) if 0 else None
def angolo(a=.45):
    box('cubo',(0,0,0),(2*a,2*a,2*a),K,.006)
    for s in(-1,1): box('piega',(s*0,0,s*(a+.004)),(2*a-.1,2*a-.1,.010),K3,.004)
def bocchetta(W=.8,Hh=.3):
    for s in(-1,1): box('cornice',(0,-.012,s*(Hh/2-.015)),(W,.024,.03),K3,.004); box('cornice',(s*(W/2-.015),-.012,0),(.03,.024,Hh-.06),K3,.004)
    box('fondo',(0,.002,0),(W-.04,.004,Hh-.04),NER,0)
    for i in range(7 if HI else 3):
        n=7 if HI else 3; box('aletta',(0,-.010,-Hh/2+.045+i*(Hh-.09)/(n-1)),(W-.06,.022,.004 if HI else .03),K,0,rot=Matrix.Rotation(.6,3,'X') if HI else None)
def tondo(L=1.5):
    n=24 if HI else 12
    if not HI: prof('tubo',giro(1,n),-L/2,L/2,K,1); return
    # spirale: un risalto ogni 15 cm, un poco avanzato a ogni lato del giro
    X=[]; p=.15; k=int(L/p); Vv=[]; F=[]
    for j in range(k*3+1):
        q,r=divmod(j,3); X.append((q*p+(0,.055,.085)[r],(1,1,1.022)[r]))
    X[-1]=(L,1)
    for x,r in X:
        for i in range(n+1):
            a=2*math.pi*i/n; xx=x+(p*i/n if 0<x<L-.001 else 0); xx=min(xx,L); Vv.append((xx-L/2,r*math.cos(a),r*math.sin(a)))
    for j in range(len(X)-1):
        for i in range(n): a=j*(n+1)+i; F.append((a,a+1,a+n+2,a+n+1))
    mesh('spirale',Vv,F,K,1)
    for d in(0,.05): prof('giunto',giro(1.035,n),-L/2+d,-L/2+d+.018,K3,1)
def diffusore():
    cyl('collo',(0,0,-.10),.16,.22,K,'Z',18)
    for i in range(3 if HI else 1): lathe('cono',(0,0,-.20-.03*i),[(.17-.04*i,.03),(.30-.055*i,-.03),(.305-.055*i,-.036),(.16-.04*i,.024)],K3,20)
    cyl('fondo',(0,0,-.205),.15,.004,NER,'Z',14)
def tessuto(L=2.5):
    n=22 if HI else 10; m=14 if HI else 1; r=random.Random(5); Vv=[]; F=[]; fa=[r.uniform(0,6.28) for _ in range(6)]
    for j in range(m+1):
        t=j/m; x=t*L-L/2; e=math.sin(math.pi*t)
        for i in range(n):
            a=2*math.pi*i/n; g=1-.035*(1-e)-(.022*(math.sin(5*a+fa[0])*math.sin(9*t+fa[1])+math.sin(9*a+fa[2]))*(1-e*.7) if HI else 0); s=.05*e if math.sin(a)<0 else 0
            Vv.append((x,g*math.cos(a),g*math.sin(a)*(1+s)))
    for j in range(m):
        for i in range(n): a=j*n+i; b=j*n+(i+1)%n; F.append((a,b,b+n,a+n))
    mesh('manica',Vv,F,K,1)
    prof('cucitura',giro(.985,n),-L/2-.012,-L/2+.030,K2,1)
    if HI:
        for a in(-2.2,-.95):
            for i in range(20): x=-L/2+.12+i*.12; box('foro',(x,1.0*math.cos(a),1.0*math.sin(a)*1.02),(.03,.03,.03),NER,0)
def tappo(): lathe_x()
def lathe_x():
    n=18 if HI else 10; R_=[(0,1),(.18,.93),(.32,.70),(.40,.38),(.42,.02)]; Vv=[(x,r*math.cos(2*math.pi*i/n),r*math.sin(2*math.pi*i/n)) for x,r in R_ for i in range(n)]
    mesh('fondo',Vv,[(j*n+i,j*n+(i+1)%n,j*n+(i+1)%n+n,j*n+i+n) for j in range(4) for i in range(n)],K,1)
def pendino():
    prof('collare',giro(1.03,20 if HI else 10),-.025,.025,ZN2,1); box('orecchia',(0,0,1.08),(.05,.03,.14),ZN2,0)
def tirante(): asta((0,0,0),(0,0,1),.012,ZN2,4)
# ---------- impianti
def canalina(L=2.0,W=.30):
    box('fondo',(0,0,0),(L,W,.004),ZNC,0)
    for s in(-1,1): box('sponda',(0,s*W/2,.03),(L,.004,.06),ZNC,0); box('orlo',(0,s*(W/2-.006),.06),(L,.014,.004),ZNC,0)
    if HI:
        for i in range(10): box('asola',(-.9+i*.2,0,-.003),(.05,.12,.003),ZN2,0)
        r=random.Random(2)
        for i in range(8):
            y=-.115+i*.033; z=.014+r.uniform(0,.016); asta((-L/2,y,z),(L/2,y+r.uniform(-.004,.004),z),.026,CAV[i%4],6,1)
    else: box('cavi',(0,0,.012),(L,.25,.02),CAV[0],0)
    box('mensola',(0,0,-.022),(.041,W+.10,.041),ZN2,0)
    for s in(-1,1): asta((0,s*(W/2+.03),-.03),(0,s*(W/2+.03),.55),.012,ZN2); bull(0,s*(W/2+.03),-.05,'Z',.011,.014)
def antincendio(L=3.0,r=.045):
    prof('tubo',giro(r,12 if HI else 6),-L/2,L/2,ROS,1)
    cyl('giunto',(-L/2+.05,0,0),r*1.35,.09,ROS,'X',12); box('orecchia',(-L/2+.05,0,0),(.05,r*3.4,.03),ROS,.004); 
    for s in(-1,1): bull(-L/2+.05,s*r*1.5,0,'Z',.009,.05)
    prof('collare',giro(r*1.1,12 if HI else 6),.46,.50,ZN2,1); asta((.48,0,r),(.48,0,.42),.012,ZN2)
    if HI: cyl('tee',(0,0,-r-.01),.022,.05,ROS,'Z',10); cyl('erogatore',(0,0,-r-.05),.012,.05,OTT,'Z',8); cyl('piattello',(0,0,-r-.085),.028,.004,OTT,'Z',12); 
# ---------- San Benedetto
def torre(H=18.0):
    k=lambda z:.42-.175*z/H
    C=((-1,-1),(1,-1),(1,1),(-1,1)); n=12; h=H/n
    for x,y in C: asta((x*k(0),y*k(0),0),(x*k(H),y*k(H),H),.075,ZNC,8 if HI else 4,1); box('piastra',(x*k(0),y*k(0),.02),(.26,.26,.04),ZN2,.004); 
    if HI:
        for x,y in C:
            for a in(-1,1):
                for b in(-1,1): bull(x*k(0)+a*.09,y*k(0)+b*.09,.055,'Z',.014,.05)
    box('plinto',(0,0,-.05),(1.6,1.6,.16),M_CEM,.02)
    for j in range(n):
        z0,z1=j*h,(j+1)*h
        for i in range(4):
            a,b=C[i],C[(i+1)%4]; a,b=(a,b) if j%2 else (b,a)
            asta((a[0]*k(z0),a[1]*k(z0),z0),(b[0]*k(z1),b[1]*k(z1),z1),.034,ZNC,6 if HI else 4,HI); asta((a[0]*k(z1),a[1]*k(z1),z1),(b[0]*k(z1),b[1]*k(z1),z1),.034,ZNC)
            if HI: q=Matrix.Rotation(i*math.pi/2,3,'Z')@V((-k(z1),-k(z1)-.03,z1)); box('nodo',tuple(q),(.13 if i%2==0 else .010,.010 if i%2==0 else .13,.16),ZN2,0)
    # scala a gabbia sul lato +X
    X=.62
    for s in(-1,1): asta((X,s*.21,.4),(X,s*.21,H+1.0),.035,ZN2)
    for i in range(int((H-.4)/.30) if HI else 12): z=.6+i*(.30 if HI else 1.45); asta((X,-.21,z),(X,.21,z),.022,ZN2)
    A=[-1.25+i*.625 for i in range(5)]; G=[(X+.16+.36*math.cos(a),.36*math.sin(a)) for a in A]; G=[(X,-.21)]+[(X+.16+.40*math.cos(a),.40*math.sin(a)) for a in A]+[(X,.21)]
    for i in range(12 if HI else 5):
        z=2.6+i*(1.35 if HI else 3.4)
        for a,b in zip(G,G[1:]): asta((a[0],a[1],z),(b[0],b[1],z),.03,ZN2)
        if i%2==0 or not HI: asta((k(z),-.21*.8,z),(X,-.21,z),.03,ZN2); asta((k(z),.21*.8,z),(X,.21,z),.03,ZN2)
    for g in G[1:-1]: asta((g[0],g[1],2.6),(g[0],g[1],17.5),.022,ZN2)
    # ballatoio
    b=1.35; box('grigliato',(0,0,H),(2*b,2*b,.05),ZN2,0)
    for s in(-1,1):
        asta((-b,s*b,H+.0),(b,s*b,H+.0),.08,ZNC); asta((s*b,-b,H),(s*b,b,H),.08,ZNC)
        for z in(.55,1.1): asta((-b,s*b,H+z),(b,s*b,H+z),.040,ZNC); asta((-b if s<0 else b,-b,H+z),(-b if s<0 else b,b,H+z),.040,ZNC) if s<0 or z else None
        for x in(-b,0,b): asta((x,s*b,H),(x,s*b,H+1.1),.040,ZNC); asta((s*b,x,H),(s*b,x,H+1.1),.040,ZNC)
        asta((s*k(H),s*k(H),H-1.0),(s*b,s*b,H),.05,ZNC); asta((s*k(H),-s*k(H),H-1.0),(s*b,-s*b,H),.05,ZNC)
def proiettore():                                   # il vetro acceso (0,54 x 0,42 m) resta quello del palazzetto, a 13 cm davanti all'origine, verso -Y
    lathe_box=[(-.31,-.25),(.31,-.25),(.31,.25),(-.31,.25)]; F0=[(x,-.125,z) for x,z in lathe_box]; B0=[(x*.62,.17,z*.62) for x,z in lathe_box]
    mesh('scocca',F0+B0,[(1,0,4,5),(2,1,5,6),(3,2,6,7),(0,3,7,4),(5,4,7,6)],NER)
    for s in(-1,1): box('cornice',(0,-.13,s*.235),(.64,.03,.03),ZN2,.004); box('cornice',(s*.305,-.13,0),(.03,.03,.50),ZN2,.004)
    mesh('visiera',[(-.32,-.13,.25),(.32,-.13,.25),(.32,-.36,.20),(-.32,-.36,.20),(-.32,-.13,.258),(.32,-.13,.258),(.32,-.36,.208),(-.32,-.36,.208)],[(0,1,2,3),(7,6,5,4),(3,2,6,7)],NER)
    if HI:
        for i in range(6): box('aletta',(-.15+i*.06,.20,0),(.010,.10,.26),NER,0)
    for s in(-1,1): box('staffa',(s*.345,.0,-.12),(.012,.05,.36),ZN2,0); bull(s*.355,0,0,'X',.022,.02)
    box('staffa',(0,0,-.30),(.70,.05,.012),ZN2,0); cyl('perno',(0,0,-.38),.03,.16,ZN2,'Z',10)
def lampione(H=5.0):
    lathe('fusto',(0,0,0),[(.16,0),(.16,.05),(.11,.10),(.095,.55),(.115,.60),(.115,.66),(.070,.72),(.052,3.2),(.062,3.24),(.062,3.30),(.048,3.34),(.042,H-.28),(.085,H-.24),(.11,H-.18),(.11,H-.15),(0,H-.15)],SCU,14)
    lathe('globo',(0,0,H+.06),[(.10,-.215),(.18,-.165),(.235,-.08),(.25,.0),(.235,.085),(.18,.17),(.09,.232),(.0,.25)],GLB,18)
    lathe('cappello',(0,0,H+.31),[(.10,-.02),(.06,.015),(.02,.03),(.012,.09),(0,.10)],SCU,12)
    if HI:
        for a in range(4): q=Matrix.Rotation(a*math.pi/2,3,'Z')@V((.13,0,.06)); bull(q.x,q.y,q.z,'Z',.014,.03)
def gazebo(b=2.0,h0=2.35,h1=4.7):
    n=8 if HI else 3; m=8 if HI else 2                # falde incurvate, tese fra i quattro angoli e la punta
    for s in range(4):
        R_=Matrix.Rotation(s*math.pi/2,3,'Z'); Vv=[]; F=[]
        for j in range(n+1):
            t=j/n; w=b*(1-t)**1.55; w=max(w,.03); z=h0+.35+(h1-h0-.35)*t**1.0
            for i in range(m+1): u=-1+2*i/m; Vv.append(tuple(R_@V((u*w,-w+(1-u*u)*.10*math.sin(math.pi*t)*(1-t),z))))
        for j in range(n):
            for i in range(m): a=j*(m+1)+i; F.append((a,a+1,a+m+2,a+m+1))
        mesh('falda',Vv,F,TEL,1)
        # mantovana a onde
        q=12 if HI else 4; Vv=[]; F=[]
        for i in range(q+1):
            x=-b+2*b*i/q; Vv+=[tuple(R_@V((x,-b-.004,h0+.35))),tuple(R_@V((x,-b-.012,h0+(.05 if HI and i%2 else 0))))]
        mesh('mantovana',Vv,[(2*i+1,2*i+3,2*i+2,2*i) for i in range(q)],TE2)
        c=R_@V((-b+.05,-b+.05,0)); box('palo',(c.x,c.y,1.33),(.08,.08,2.66),ZNC,.010); box('piede',(c.x,c.y,.015),(.26,.26,.03),ZN2,.004)
        d=R_@V((b-.05,-b+.05,0)); asta((c.x,c.y,h0+.28),(d.x,d.y,h0+.28),.05,ZNC); asta((c.x,c.y,2.62),(0,0,h0+.9),.04,ZNC)
        if HI: e=R_@V((-b-.55,-b-.55,0)); asta((c.x,c.y,2.45),(e.x,e.y,.0),.012,NER); 
    asta((0,0,h0+.9),(0,0,h1+.28),.05,ZNC,8,1); lathe('puntale',(0,0,h1+.28),[(.03,0),(.045,.03),(.03,.07),(0,.09)],ZNC,10)
def palo(H=2.0):
    cyl('palo',(0,0,H/2),.024,H,ZNC,'Z',10); lathe('cappuccio',(0,0,H),[(.028,-.03),(.028,.0),(.015,.018),(0,.02)],NER,10)
    if HI:
        for z in(.08,1.0,H-.08): box('fascetta',(0,-.026,z),(.06,.010,.022),ZN2,0)
M_CEM=M_('cemento',(.42,.41,.39))
OUT={}; PZ=dict(ca_angolari=angolari,ca_angolare=angolare,ca_scatolare=scatolare,ca_tubo=tubo,ca_fazzoletto=fazzoletto,ca_flangia=flangia,co_rett=rett,co_angolo=angolo,co_bocchetta=bocchetta,co_tondo=tondo,co_diffusore=diffusore,co_tessuto=tessuto,co_tappo=tappo,co_pendino=pendino,co_tirante=tirante,im_canalina=canalina,im_antincendio=antincendio,sb_torre=torre,sb_proiettore=proiettore,sb_lampione=lampione,sb_gazebo=gazebo,sb_palo=palo)
for HI in(True,False):
    for n,f in PZ.items(): piece(n); f(); count(n); bpy.context.view_layer.update(); OUT.setdefault(n,{})['hi' if HI else 'lo']=export(n+('_hi' if HI else '_lo'))
js='// --- src/graphics/Roof3DModel.js ---\n// Generato da tools/generate_roof3d.py: non modificare a mano.\nwindow.HIL_ROOF_MODEL = '+json.dumps({'scale':1/SC,'srgb':1,'palette':PAL,'pieces':OUT},separators=(',',':'))+';\n'
open(R+'/src/graphics/Roof3DModel.js','w',encoding='utf8',newline='\n').write(js); print('TRIANGOLI scritto',len(js)//1024,'KB',TRI)
x=0
for c in list(S.collection.children):
    for o in c.objects: o.location.x+=x
    x+=5
bpy.context.preferences.filepaths.save_version=0; bpy.ops.wm.save_as_mainfile(filepath=R+'/models/coperture.blend',compress=True)
