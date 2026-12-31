"""Bordo pista di tutti i palazzetti, modellato in Blender in due livelli di dettaglio (hi, lo):
  tavolo               tavolo dei cronometristi completo: piano in tre pezzi, gambe, sedie, consolle, oggetti
  puniti, puniti_vetri panca dei puniti; telaio in alluminio attorno ai vetri del box
  borracce             mensola con le borracce, dietro la balaustra
  porta_a, porta_b     ferramenta che si muove con la porta (cerniere, chiavistello, maniglia); b = cerniera dall'altro lato
  telaio_a, telaio_b   ferramenta ferma (alette, riscontro, soglia)
  attrezzi_a/_b        rastrelliera con le stecche, secchio dei dischi, borsa, cestello, asciugamani

Assi: X+ si allontana dalla pista, Y lungo la balaustra, Z in alto; x = 0 sull'asse della balaustra (nel tavolo: centro del piano).
Nel gioco li mette src/graphics/Rinkside3D.js. Uscite: src/graphics/Rinkside3DModel.js, models/bordo_pista.blend.
Gruppi: m e g come gli altri modelli, w legno e p pannelli (coordinate in metri), q consolle, r referto, k colore della squadra, a bottiglie.
Uso:  blender -b --factory-startup -P tools/generate_rinkside3d.py -- .
"""
import sys,os,random
_t=os.path.join(os.path.abspath(sys.argv[sys.argv.index('--')+1]),'tools'); _src=open(_t+'/generate_fittings3d.py',encoding='utf8').read(); _st=open(_t+'/generate_structures3d.py',encoding='utf8').read()
exec(_src[:_src.index('# ---------- laptop')]); exec(_src[_src.index('LUX=None') if 'LUX=None' in _src else _src.index('def export('):_src.index('OUT={}')]); exec(_st[_st.index('def pipe('):_st.index('# ---------- finestra')])
SC=5000; R3=lambda a,ax='X': Matrix.Rotation(a,4,ax)
def M_(n,c,g='m',r=.45): return mat(n,c,r,g=g)
TAV=tex('piano tavolo','desk_wood',1.0); TAV['g']='w'; PAR['g']='p'
ZNG=M_('zinco',(.50,.52,.54)); ALG=M_('alluminio telaio',(.56,.58,.60)); IXG=M_('inox chiaro',(.62,.63,.65)); INOX=IXG
ABS=M_('bordo abs',(.10,.065,.045)); PAN=M_('pannello frontale',(.03,.045,.075),'g'); RED=M_('rosso',(.55,.02,.03)); BLU=M_('blu',(.02,.07,.32)); SCH=M_('scocca consolle',(.02,.02,.023)); NAS=M_('nastro',(.018,.018,.02),'g')
BIC=M_('plastica bianca',(.78,.79,.8)); SPO=M_('spugna',(.013,.013,.015),'g'); CAR=M_('carbonio',(.03,.032,.036)); PET=M_('pet',(1,1,1),'a'); ETI=M_('etichetta',(.05,.25,.62)); LAT=M_('borraccia',(.72,.76,.78)); PUC=M_('disco',(.45,.03,.025)); PRS=M_('presa',(.55,.56,.57)); LCD=M_('lcd',(.55,.60,.52)); PRE=M_('legno pressato',(.20,.11,.055),'g')
CON=M_('pannello consolle',(1,1,1),'q'); REF=M_('referto',(1,1,1),'r'); KOL=M_('colore squadra',(1,1,1),'k'); TEL=M_('telo bianco',(.80,.82,.84),'t'); GRS=M_('secchio',(.60,.61,.62))
_tube=tube
def tube(n,P,r,m,res=1):         # da lontano i tubi grossi restano, a quattro lati; fili e laccetti spariscono
    if HI: return _tube(n,P,r,m,res)
    if n in('filo','laccio','cavo') or r<.0045: return
    return pipe(n,P,r,m)
def uvbox(n,c,s,m,R_,bev=.0012):      # pezzo in rilievo della consolle: immagine del pannello vista dall'alto
    o=box(n,c,s,m,bev,2); uv=o.data.uv_layers.new(name='u')
    for l in o.data.loops: v=o.data.vertices[l.vertex_index].co; uv.data[l.index].uv=(v.x/R_[0]+.5,v.y/R_[1]+.5)
    return o
GROUND={'desk_wood':(1.0,'u'),'bench_wood':(2.4,'v'),'painted_wood':(1.3,'u')}
def metri(o,name,shift=0):       # coordinate in metri, venature lungo il lato lungo (come HIL_SURFACES.box)
    size,grain=GROUND[name]; me=o.data; uv=me.uv_layers.new(name='u'); P=[o.matrix_world@v.co for v in me.vertices]; D=[max(p[k] for p in P)-min(p[k] for p in P) for k in range(3)]; C=[min(p[k] for p in P) for k in range(3)]
    for f in me.polygons:
        k=max(range(3),key=lambda i:abs(f.normal[i])); a,b=[i for i in range(3) if i!=k]; lo,ac=(a,b) if D[a]>=D[b] else (b,a)
        for li in f.loop_indices: v=P[me.loops[li].vertex_index]; l,c=(v[lo]-C[lo])/size+shift*.37,(v[ac]-C[ac])/size+shift*.29; uv.data[li].uv=(l,c) if grain=='u' else (c,l)
    return o
def dentro(f,loc=(0,0,0),rz=0,*a):     # costruisce un oggetto e lo posa nel pezzo in corso
    old=set(COL.objects); f(*a); T_=Matrix.Translation(loc)@R3(rz,'Z')
    for o in set(COL.objects)-old: bpy.context.view_layer.update(); o.matrix_world=T_@o.matrix_world

# ---------- consolle: chi la usa sta a -Y; pannello 0,45 x 0,228 inclinato. Rettangoli dei tasti: drawTimekeeperConsolePanel (index.html)
def consolle():
    W,D=.45,.2285; k=W/1024; a=math.atan2(.092,.222); M=Matrix.Translation((0,-.117,.041))@R3(a)@Matrix.Translation((0,D/2+.004,0)); R_=(W,D)
    P=[(-.135,0),(.135,0),(.135,.118),(.105,.128),(-.117,.036),(-.135,.030)]
    bm=bmesh.new(); f=bm.faces.new([bm.verts.new((-.24,y,z)) for y,z in P]); r=bmesh.ops.extrude_face_region(bm,geom=[f]); bmesh.ops.translate(bm,vec=(.48,0,0),verts=[v for v in r['geom'] if isinstance(v,bmesh.types.BMVert)])
    if HI: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=.006,segments=2,affect='EDGES',profile=.6)
    obj('scocca',bm,SCH,35); old=set(COL.objects)
    P2=lambda x,y,w,h:(((x+w/2-512)*k,(260-y-h/2)*D/520),(w*k,h*D/520))
    uvbox('pannello',(0,0,.0005),(W,D,.002),CON,R_,0)
    if HI:
        B=[(x,y,60,40) for x in(112,642) for y in(72,128,184,240,296)]+[(x,370,58,42) for x in(234,312,390,468,546)]+[(x,y,54,46) for x in(800,864,928) for y in(48,106,164,222,300,360)]+[(104,372,92,46),(104,432,92,58)]
        for q in B: (x,y),(w,h)=P2(*q); uvbox('tasto',(x,y,.0035),(w,h,.007),CON,R_,.0014)
        for cx,cy in [(62,y) for y in(120,182,244,306)]+[(746,y) for y in(92,150,208,266,324)]:
            (x,y),_=P2(cx,cy,0,0); o=cyl('pomello',(x,y,.0045),.0095,.009,CON,seg=18,bev=.0022); uv=o.data.uv_layers.new(name='u')
            for l in o.data.loops: v=o.data.vertices[l.vertex_index].co; uv.data[l.index].uv=(v.x/W+.5,v.y/D+.5)
        (x,y),(w,h)=P2(214,32,408,316)
        for s in(-1,1): box('cornice',(x+s*w/2,y,.0035),(.006,h+.006,.006),BLK,.0015); box('cornice',(x,y+s*h/2,.0035),(w+.006,.006,.006),BLK,.0015)
    for o in set(COL.objects)-old: o.matrix_world=M@o.matrix_world
    if HI:
        for sx in(-1,1):
            for sy in(-1,1): cyl('piedino',(sx*.2,sy*.1,-.002),.012,.008,GOM,seg=12)
            for zz in(.03,.085): cyl('vite',(sx*.2405,.05 if zz<.05 else .09,zz),.004,.002,INOX,'X',10)
        cyl('connettore',(.12,.145,.05),.011,.03,BLK,'Y',14); tube('cavo',[(.12,.155,.05),(.13,.21,.03),(.20,.25,.006),(.32,.27,.006)],.0045,BLK)
def bottiglia(liv=.12):
    lathe('corpo',(0,0,0),[(.0001,.003),(.030,.006),(.0315,.03),(.0300,.045),(.0315,.06),(.0315,.125),(.027,.155),(.014,.180),(.0125,.192)],PET,20); lathe('fascia',(0,0,0),[(.0322,.062),(.0322,.112)],ETI,20); cyl('tappo',(0,0,.198),.0145,.016,BIC,seg=16,bev=.002)
def borraccia(c):
    lathe('corpo',(0,0,0),[(.0001,0),(.034,0),(.037,.006),(.037,.115),(.031,.132),(.031,.142),(.037,.152),(.037,.175)],LAT,20); lathe('tappo',(0,0,0),[(.0385,.172),(.0385,.190),(.033,.202),(.013,.212),(.0085,.216),(.0075,.246),(.010,.250),(.010,.262),(.0001,.264)],c,20); lathe('scritta',(0,0,0),[(.0376,.04),(.0376,.10)],c,20)
def microfono():
    cyl('base',(0,0,.012),.062,.024,BLK,seg=24,bev=.006); cyl('tasto',(0,-.035,.026),.011,.006,RED,seg=14,bev=.002); tube('collo',[(0,.02,.02),(0,.03,.16),(0,-.02,.30),(0,-.09,.36)],.0052,STEEL)
    o=lathe('spugna',(0,0,0),[(.0001,-.03),(.012,-.026),(.018,-.008),(.018,.014),(.011,.028),(.0001,.031)],SPO,18); o.matrix_world=Matrix.Translation((0,-.105,.37))@R3(math.radians(-62)); tube('filo',[(0,.06,.01),(.03,.16,.005),(.1,.24,.005)],.003,BLK)
def cartellina():
    prism('tavoletta',rr(.235,.325,.008,3),.004,PRE)
    for i in range(3 if HI else 1):
        bm=bmesh.new(); uv=bm.loops.layers.uv.new('u'); z=.0046+(i if HI else 2)*.0005; f=bm.faces.new([bm.verts.new((x,y,z)) for x,y in((-.105,-.150),(.105,-.150),(.105,.147),(-.105,.147))])
        for l,q in zip(f.loops,((0,0),(1,0),(1,1),(0,1))): l[uv].uv=q
        o=obj('foglio',bm,REF); o.rotation_euler=(0,0,(2-i)*.012 if HI else 0)
    prism('molla',rr(.10,.03,.006,3),.009,INOX,(0,.147,.004),.002 if HI else 0); cyl('leva',(0,.158,.014),.004,.08,INOX,'X',10)
def penna(): cyl('fusto',(0,0,.0045),.0042,.125,BLU,'X',10); cyl('punta',(.067,0,.0045),.0008,.012,INOX,'X',8,r2=.0038); cyl('tappino',(-.066,0,.0045),.0045,.010,BIC,'X',10); box('clip',(-.045,0,.0095),(.035,.003,.0015),INOX,0)
def dischi():
    for i in range(4):
        x,y=random.uniform(-.004,.004),random.uniform(-.004,.004); cyl('disco',(x,y,.0125+i*.0252),.038,.025,PUC,seg=24,bev=.003)
        for h in range(3 if HI else 0): an=h*2.094+i; cyl('pattino',(x+.022*math.cos(an),y+.022*math.sin(an),.0125+i*.0252),.005,.0268,BIC,seg=8)
def ciabatta():
    prism('corpo',rr(.052,.34,.012,3),.036,BIC,(0,0,0),.004 if HI else 0)
    for i in range(5):
        y=-.12+i*.055; cyl('presa',(0,y,.0362),.019,.001,PRS,seg=18)
        if i in(1,2,4): cyl('spina',(0,y,.052),.018,.032,BLK,seg=16,bev=.004); tube('filo',[(0,y,.066),(.0,y+.01,.10),(.06,y+.04,.07),(.12,y+.05,.004)],.0032,BLK)
    box('interruttore',(0,.145,.038),(.016,.022,.006),RED,.002)
def cronometro():
    cyl('cassa',(0,0,.008),.03,.014,BLK,seg=24,bev=.004); cyl('quadrante',(0,0,.0155),.023,.001,LCD,seg=20)
    for a in(0,.7,-.7): cyl('tasto',(.03*math.sin(a),.03*math.cos(a),.008),.004,.012,RED if a==0 else BIC,'Y' if a==0 else 'X',8)
    tube('laccio',[(0,.034,.006),(-.05,.08,.003),(-.12,.03,.003),(-.10,-.05,.003),(-.03,-.06,.003)],.0025,RED)
def sedia():
    b=.015 if HI else 0; prism('seduta',rr(.44,.45,.06,4),.045,NAS,(0,0,.55),b); o=prism('schienale',rr(.42,.40,.06,4),.035,NAS,(0,0,0),b and .012); o.matrix_world=Matrix.Translation((.235,0,.86))@R3(math.radians(90),'Z')@R3(math.radians(82))
    for sx in(-1,1):
        for sy in(-1,1): tube('gamba',[(sx*.17,sy*.18,.55),(sx*.20,sy*.20,.35),(sx*.225,sy*.22,.145)],.011,STEEL)
        tube('montante',[(.19,sx*.17,.55),(.235,sx*.17,.62),(.262,sx*.17,.95)],.011,STEEL)
# ---------- tavolo: lungo 5,4 (Y), profondo 0,88, piano a 0,98; pista verso -X, pedana a 0,14
def tavolo(L=5.4):
    piece('tavolo'); random.seed(4); n=3; l=L/n; h=math.pi/2; Z=.98
    for i in range(n):
        y=-L/2+(i+.5)*l; metri(box('piano',(0,y,.962),(.872,l-.003,.034),TAV,.002),'desk_wood',i)
        for sx in(-1,1): box('bordo',(sx*.4385,y,.962),(.006,l-.003,.036),ABS,.0025)
    for sy in(-1,1): box('bordo',(0,sy*(L/2),.962),(.88,.006,.036),ABS,.0025)
    for y in(-L/2+.10,-l/2,l/2,L/2-.10):
        for x in(-.36,.34): box('gamba',(x,y,.545),(.04,.04,.75),ZNG,.005); cyl('piedino',(x,y,.158),.022,.032,BLK,seg=12)
        for zz in(.925,.30): box('traverso',(-.01,y,zz),(.70,.035,.035),ZNG,.004)
        for x in(-.25,.22): tondo((x,y,.979),.007)
    for x in(-.36,.34): box('corrente',(x,0,.925),(.035,L-.2,.035),ZNG,.004)
    for i in range(n):      # schermo frontale verso la pista: tre lastre avvitate, senza scritte
        y=-L/2+(i+.5)*l; box('schermo',(-.392,y,.555),(.016,l-.012,.70),PAN,.003)
        for sy in(-1,1):
            for zz in(.27,.84): cyl('vite',(-.4015,y+sy*(l/2-.06),zz),.007,.004,INOX,'X',10)
    box('canalina',(-.27,0,.905),(.10,L-.5,.004),ZNG,0); [box('sponda',(-.27+s*.05,0,.925),(.003,L-.5,.04),ZNG,0) for s in(-1,1)]
    for y in(-1.35,.35,1.95): cyl('passacavi',(-.33,y,.9805),.034,.004,BLK,seg=20); cyl('foro',(-.33,y,.9828),.02,.001,SPO,seg=16)
    for y in(-1.7,0,1.7): dentro(sedia,(.65,y,0))
    dentro(consolle,(-.02,-.72,Z),h); dentro(microfono,(-.18,.62,Z),h); dentro(cartellina,(.16,.62,Z),h+.10); dentro(penna,(.27,.84,Z),1.2); dentro(cartellina,(.10,-2.25,Z),h-.12); dentro(penna,(.29,-2.10,Z),.4)
    for x,y in((-.22,.36),(-.10,-1.28),(-.2,2.12)): dentro(bottiglia,(x,y,Z))
    dentro(dischi,(-.24,-1.12,Z)); dentro(cronometro,(.24,-.42,Z),h); dentro(ciabatta,(-.30,1.10,Z)); count('tavolo')
# ---------- panca dei puniti: assi su tre cavalletti e schienale; il telaio va solo dove il box ha i vetri
def puniti():
    piece('puniti'); z=.57; w=.147
    for i in range(4): metri(box('asse',(1.90+w/2+i*(w+.0207),0,z-.0225),(w,2.26,.045),ASSE,.009,3),'bench_wood',i)
    for y in(-.85,0,.85):
        box('traverso',(2.22,y,z-.065),(.60,.04,.04),STEEL,.005)
        for x in(1.97,2.47): box('gamba',(x,y,.305),(.04,.04,.36),STEEL,.005); box('piastra',(x,y,.124),(.12,.10,.008),STEEL,.002); bolt((x+.04,y+.03,.128)); bolt((x-.04,y+.03,.128))
        box('catena',(2.22,y,.24),(.46,.03,.03),STEEL,.004)
        for i in range(4):
            for d in(-.04,.04): tondo((1.90+w/2+i*(w+.0207)+d,y,z))
    for i in range(2): metri(box('schienale',(2.575,-.65+i*1.3,.60),(.03,1.262,.98),PAR,.003),'painted_wood',i)
    box('angolare',(.165,0,.121),(.03,2.6,.006),ALG,.001); count('puniti')
def puniti_vetri():
    piece('puniti_vetri'); X0,X1=.12,2.56
    def post(x,y,h=2.17):
        box('montante',(x,y,h/2),(.05,.05,h),ALG,.006,2); box('tappo',(x,y,h+.004),(.054,.054,.010),BLK,.003); box('piede',(x,y,.125),(.12,.12,.008),ALG,.002); [bolt((x+a,y+b,.129),.007) for a in(-.045,.045) for b in(-.045,.045)]
    for y in(-1.3,1.3):
        for x in(X0+.03,1.34,X1): post(x,y)
        for zz in(.16,1.15,2.145): box('traversa',((X0+X1)/2+.015,y,zz),(X1-X0-.02,.04,.045),ALG,.005)
        for xa,xb in((X0+.055,1.315),(1.365,X1-.025)):
            for xx in(xa+.004,xb-.004): box('guarn',(xx,y,1.15),(.010,.022,1.95),GOM,0)
    post(X1+.015,0)
    for zz in(1.11,2.145): box('traversa',(X1+.015,0,zz),(.045,2.6,.045),ALG,.005)
    count('puniti_vetri')
def borracce():
    piece('borracce'); box('mensola',(.115,0,.80),(.13,.46,.008),STEEL,.002); tube('ringhierina',[(.06,-.22,.86),(.175,-.22,.86),(.175,.22,.86),(.06,.22,.86)],.005,INOX)
    for y in(-.22,.22): box('squadretta',(.06,y,.76),(.02,.03,.08),STEEL,.003)
    for i in range(3): dentro(borraccia,(.115,-.13+i*.13,.804),0,RED if i%2 else BLU)
    count('borracce')
# ---------- porta da 1,5 m vista da dietro. s=1: cerniera a -Y e chiavistello a +Y. Parte mobile: origine sulla cerniera
def porta(n,s):
    piece('porta_'+n)
    for zz in(.25,.60,.95): box('aletta',(-.008,s*.064,zz),(.007,.105,.10),STEEL,.002); [bolt((-.004,s*(.045+j*.04),zz+dz),.0065,'X') for j in(0,1) for dz in(-.028,.028)]
    z=.86; y=lambda v:s*(1.5+v); box('base',(-.006,y(-.13),z),(.010,.20,.09),STEEL,.003)
    for v in(-.20,-.06): box('guida',(.010,y(v),z),(.030,.022,.05),STEEL,.004); [bolt((-.001,y(v),z+dz),.005,'X') for dz in(-.036,.036)]
    cyl('catenaccio',(.012,y(-.10),z),.011,.24,INOX,'Y',14); cyl('leva',(.045,y(-.15),z),.007,.07,INOX,'X',10); cyl('pomolo',(.085,y(-.15),z),.016,.026,BLK,'X',18,bev=.006)
    tube('maniglia',[(-.01,y(-.10),.62),(.04,y(-.10),.62),(.04,y(-.10),.46),(-.01,y(-.10),.46)],.010,STEEL); box('battuta',(-.005,y(-.008),.56),(.010,.012,1.0),GOM,.003); count('porta_'+n)
def telaio(n,s):
    piece('telaio_'+n); z=.86
    for zz in(.25,.60,.95): cyl('perno',(.004,0,zz),.013,.13,INOX,seg=14,bev=.002); box('aletta',(-.008,-s*.060,zz),(.007,.105,.10),STEEL,.002); [bolt((-.004,-s*(.045+j*.04),zz+dz),.0065,'X') for j in(0,1) for dz in(-.028,.028)]
    box('riscontro',(-.006,s*1.565,z),(.010,.09,.09),STEEL,.003); box('guida',(.010,s*1.555,z),(.030,.022,.05),STEEL,.004)
    box('soglia',(.012,s*.75,.006),(.20,1.52,.012),ZNG,.004); [cyl('vite',(.08,s*(.10+i*.26),.0125),.007,.002,INOX,seg=10) for i in range(6)]; count('telaio_'+n)
# ---------- attrezzi in panchina: y = 0 a metà panchina, s = verso del fondo (dove siede il portiere di riserva)
def bastone(c):
    H=1.46; box('asta',(0,0,H/2),(.030,.021,H),c,.005); box('nastro',(0,0,.085),(.033,.024,.17),NAS,.005); cyl('pomolo',(0,0,.012),.021,.024,NAS,seg=12); box('collo',(0,0,H-.03),(.0305,.0205,.16),BLK,.005)
    N=10 if HI else 4; V0=[]; bm=bmesh.new()
    for i in range(N+1):
        t=i/N; x=.01+t*.30; zc=H+.02+.10*t-.02*t*t; h=.056+.022*math.sin(math.pi*min(1,t*1.1))*(1 if t<.93 else .75); yb=.045*t**2.0; th=.0052-.0018*t
        if t==0: h=.04
        V0.append([bm.verts.new((x-.018*(q-.5),yb+s*th,zc+(q-.5)*h)) for q,s in((0,-1),(1,-1),(1,1),(0,1))])
    for a,b in zip(V0,V0[1:]):
        for i in range(4): bm.faces.new((a[i],a[(i+1)%4],b[(i+1)%4],b[i]))
    bm.faces.new(V0[0]); bm.faces.new(V0[-1])
    for f in bm.faces: f.material_index=1 if .09<f.calc_center_median().x<.27 else 0
    obj('paletta',bm,[CAR,NAS],50)
def rastrelliera(n=6,L=.86):
    for sy in(-1,1):
        y=sy*L/2
        for x in(-.17,.17): box('montante',(x,y,.47),(.03,.03,.94),STEEL,.004); cyl('piedino',(x,y,.008),.02,.016,GOM,seg=12)
        for zz in(.08,.50,.925): box('lato',(0,y,zz),(.34,.03,.03),STEEL,.004)
    for x in(-.17,.17):
        for zz in(.08,.925): box('corrente',(x,0,zz),(.03,L,.03),STEEL,.004)
    box('fondo',(0,0,.10),(.33,L,.012),GOM,0); st=(L-.1)/n
    for i in range(n+1): y=-L/2+.05+i*st; tube('divisorio',[(-.16,y,.93),(-.16,y,.965),(.16,y,.965),(.16,y,.93)],.0045,INOX)
    for i in range(n):
        old=set(COL.objects); bastone((CAR,RED,CAR,BLU)[i%4]); T_=Matrix.Translation(((-.05 if i%2 else .05),-L/2+.05+(i+.5)*st,.11))@Matrix.Rotation(math.pi+random.uniform(-.25,.25),4,'Z')@R3(random.uniform(-.05,.05),'Y')@R3(random.uniform(-.02,.02))
        for o in set(COL.objects)-old: bpy.context.view_layer.update(); o.matrix_world=T_@o.matrix_world
def cestello():
    L,W=.36,.19
    for zz in(.02,.09,.16): pipe('filo_c',[(-W/2,-L/2,zz),(W/2,-L/2,zz),(W/2,L/2,zz),(-W/2,L/2,zz)],.0035,INOX,6,1)
    for i in range(5): y=-L/2+i*L/4; [cyl('v',(s*W/2,y,.09),.003,.14,INOX,seg=6) for s in(-1,1)]; cyl('f',(0,y,.02),.003,W,INOX,'X',6)
    tube('manico',[(0,-L/2,.16),(0,-L/2+.01,.30),(0,0,.345),(0,L/2-.01,.30),(0,L/2,.16)],.005,INOX)
    for i in range(3):
        for j in range(2): dentro(borraccia,(-.047+j*.094,-.115+i*.115,.025),0,KOL if (i+j)%2 else BLK)
def asciugamano(m,ph=0,w=.62,h=.66):
    bm=bmesh.new(); nx,nz=(32,20) if HI else (12,6); G=[]
    for j in range(nz+1):
        t=j/nz; row=[]
        for i in range(nx+1):
            u=i/nx-.5; k=.22+.78*min(1,(t*1.9))**.6; y=u*w*k*.62; x=.045*math.sin(u*19+ph)*(.35+.65*t)+.02*math.sin(u*41+ph*2+t*3); z=-t*h*(1-.10*abs(u)*2)-.05*abs(u)*(1-t); row.append(bm.verts.new((x,y,z)))
        G.append(row)
    for j in range(nz):
        for i in range(nx): bm.faces.new((G[j][i],G[j][i+1],G[j+1][i+1],G[j+1][i])).material_index=1 if j/nz>.8 and j/nz<.9 else 0
    o=obj('telo',bm,[m,KOL if m==TEL else TEL],80); md=o.modifiers.new('s','SOLIDIFY'); md.thickness=.006
def borsa():
    L,W,H=.92,.36,.30; bm=bmesh.new(); n,s=(18,24) if HI else (8,10); R_=[]
    for i in range(n+1):
        t=i/n*2-1; e=max(.02,(1-abs(t)**5)**.35 if abs(t)<1 else 0); ring=[]
        for j in range(s):
            a=2*math.pi*j/s; ca,sa=math.cos(a),math.sin(a); r=(abs(ca)**3.2+abs(sa)**3.2)**(-1/3.2); w=.006*math.sin(t*23+a*3)+.005*math.sin(a*7+t*9)
            ring.append(bm.verts.new(((W/2+w)*r*ca*(.72+.28*e),t*L/2,max(.004,H/2+(H/2+w)*r*sa*(.55+.45*e)*(1-.10*math.cos(t*3)*(sa>0))))))
        R_.append(ring)
    for a,b in zip(R_,R_[1:]):
        for j in range(s): bm.faces.new((a[j],a[(j+1)%s],b[(j+1)%s],b[j]))
    bm.faces.new(R_[0]); bm.faces.new(R_[-1]); obj('sacco',bm,KOL,70); box('cerniera',(0,0,H*.945),(.022,L*.80,.012),BLK,.003)
    for y in(-.2,.2): tube('cinghia',[(.19*math.cos(a)*1.02,y,.15+.153*math.sin(a)) for a in[math.radians(q) for q in range(-60,241,30)]],.007,NAS)
def secchio():
    lathe('secchio',(0,0,0),[(.0001,.004),(.125,0),(.150,.27),(.158,.27),(.158,.285),(.146,.285),(.122,.012),(.0001,.012)],GRS,24)
    for i in range(16): a=random.uniform(0,6.28); r=random.uniform(.02,.095); o=cyl('d',(0,0,0),.038,.025,PUC,seg=20); o.matrix_world=Matrix.Translation((r*math.cos(a),r*math.sin(a),.20+random.uniform(0,.06)))@R3(random.uniform(0,1.2))@R3(random.uniform(0,3),'Z')
    tube('manico',[(0,-.155,.265),(.08,-.12,.17),(.105,0,.13),(.08,.12,.17),(0,.155,.265)],.005,INOX)
def attrezzi(n,s):
    piece('attrezzi_'+n); random.seed(9); F=.12
    dentro(rastrelliera,(.34,s*5.44,F)); dentro(secchio,(.33,-s*5.76,F)); dentro(borsa,(2.13,.83,F),.05); dentro(cestello,(2.08,1.65,.57),.12)
    for y,m,ph in((-2.22,KOL,0),(-1.02,TEL,1.3),(.18,KOL,2.1),(2.22,TEL,.7)): dentro(asciugamano,(2.565,y,1.80),0,m,ph)
    count('attrezzi_'+n)

OUT={}; PZ=dict(tavolo=tavolo,puniti=puniti,puniti_vetri=puniti_vetri,borracce=borracce,porta_a=lambda:porta('a',1),porta_b=lambda:porta('b',-1),telaio_a=lambda:telaio('a',1),telaio_b=lambda:telaio('b',-1),attrezzi_a=lambda:attrezzi('a',1),attrezzi_b=lambda:attrezzi('b',-1))
for HI in(True,False):
    for n,f in PZ.items(): f(); bpy.context.view_layer.update(); OUT.setdefault(n,{})['hi' if HI else 'lo']=export(n+('_hi' if HI else '_lo'))
js='// --- src/graphics/Rinkside3DModel.js ---\n// Generato da tools/generate_rinkside3d.py: non modificare a mano.\nwindow.HIL_RINKSIDE_MODEL = '+json.dumps({'scale':1/SC,'srgb':1,'palette':PAL,'pieces':OUT},separators=(',',':'))+';\n'
open(R+'/src/graphics/Rinkside3DModel.js','w',encoding='utf8',newline='\n').write(js); print('TRIANGOLI scritto',len(js)//1024,'KB',{n:list(OUT[n]['hi']) for n in OUT})
x=0
for c in list(S.collection.children):
    for o in c.objects: o.location.x+=x
    x+=4
bpy.context.preferences.filepaths.save_version=0; bpy.ops.wm.save_as_mainfile(filepath=R+'/models/bordo_pista.blend',compress=True)
