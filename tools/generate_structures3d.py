"""Strutture dei palazzetti, modellate in Blender, in due livelli di dettaglio (hi, lo):
  finestra              campata di finestra a nastro del PalaFerrarin (5,3 x 2 m): telaio, ante a vasistas, davanzale
  piastra, scarpa       giunto bullonato degli archi in lamellare e scarpa d'acciaio degli arcarecci (Cittadella, Biwi)
  ringhiera, ringhiera_corta   ringhiere zincate della tribuna di Cittadella (2 m e 1 m)
  tettoia               copertura delle panche puniti di Cittadella
  impalcatura           ponteggio delle riprese televisive di Cittadella, coi teli bianchi
  telecamera            telecamera sul treppiede

Nel gioco le monta src/graphics/Fittings3D.js (HIL_FITTINGS.scatter, piece). Uscite: src/graphics/Structures3DModel.js,
models/strutture.blend. Strumenti ed esportazione sono quelli di tools/generate_fittings3d.py, letti da lì.
Assi: X di Blender = x del gioco, Z = y, Y = -z.
Uso:  blender -b --factory-startup -P tools/generate_structures3d.py -- .
"""
import sys,os
_src=open(os.path.join(os.path.abspath(sys.argv[sys.argv.index('--')+1]),'tools','generate_fittings3d.py'),encoding='utf8').read()
exec(_src[:_src.index('# ---------- laptop')]); exec(_src[_src.index('def export('):_src.index('OUT={}')])
from mathutils import noise
SC=4000
g_=lambda n,c,k,r=.7,m=0: mat(n,c,r,m,g=k)
TEL=g_('telaio finestra',(.085,.095,.11),'m'); SAS=g_('anta',(.115,.13,.15),'m'); PIE=g_('pietra',(.60,.58,.54),'g'); INT=g_('intonaco',(.66,.65,.61),'g'); VET=g_('vetro',(1,1,1),'v')
ZNP=g_('piastra zincata',(.34,.355,.37),'m'); COLLA=g_('fessura',(.03,.016,.01),'g'); ZIN=g_('tubo zincato',(.52,.54,.56),'m'); NERO=g_('tubo nero',(.014,.015,.017),'m'); FUME=g_('fume',(1,1,1),'v'); CHI=g_('lastra chiara',(1,1,1),'a')
TUB=g_('tubo ponteggio',(.36,.375,.39),'m'); GIU=g_('giunto',(.24,.245,.25),'m'); TAV=g_('tavola',(.42,.28,.14),'g'); STR=g_('striscione',(1,1,1),'b'); TELO=g_('telo',(.90,.89,.86),'t'); VER=g_('verde',(.02,.25,.075),'t'); ROS=g_('rosso',(.55,.02,.03),'t'); COR=g_('corda',(.55,.50,.40),'g'); GIA=g_('giallo',(.55,.36,.02),'m')

def pipe(n,P,r,m,seg=10,closed=0):      # tubo lungo una spezzata
    seg=seg if HI else 4; P=[V(p) for p in P]; N=len(P); bm=bmesh.new(); R=[]; up=None
    for i,p in enumerate(P):
        a=P[(i-1)%N] if closed or i else p; b=P[(i+1)%N] if closed or i<N-1 else p; t=(b-a).normalized()
        if up is None: up=(V((0,0,1)) if abs(t.z)<.9 else V((1,0,0)))
        u=(up-t*up.dot(t)).normalized(); w=t.cross(u); up=u
        R.append([bm.verts.new(p+(u*math.cos(2*math.pi*(k+.5)/seg)+w*math.sin(2*math.pi*(k+.5)/seg))*r) for k in range(seg)])
    for i in range(N if closed else N-1):
        A_,B_=R[i],R[(i+1)%N]
        for k in range(seg): bm.faces.new((A_[k],A_[(k+1)%seg],B_[(k+1)%seg],B_[k]))
    if not closed: bm.faces.new(R[0][::-1]); bm.faces.new(R[-1])
    return obj(n,bm,m,45)
def curva(P,r,k=5):         # arrotonda gli spigoli interni di una spezzata
    k=k if HI else 2; P=[V(p) for p in P]; O=[P[0]]
    for a,p,b in zip(P,P[1:],P[2:]):
        u=(a-p).normalized(); w=(b-p).normalized(); q=min(r,(a-p).length*.49,(b-p).length*.49); s,e=p+u*q,p+w*q
        O+=[(1-t)**2*s+2*t*(1-t)*p+t*t*e for t in(i/k for i in range(k+1))]
    return O+[P[-1]]

# ---------- finestra: origine a metà campata, sul filo del muro, alla base; il palazzetto sta verso -Y (nel gioco +z)
def finestra(W=5.3,H=2.0):
    piece('finestra'); D=.24; n=6; g=D-.05; f=.06
    for s in(-1,1): box('spalla',(s*(W/2+.03),D/2,H/2),(.06,D,H),INT,0)
    box('architrave',(0,D/2,H+.03),(W+.12,D,.06),INT,0); box('davanzale',(0,.02,-.02),(W+.08,.46,.05),PIE,.010,2); box('gocciolatoio',(0,-.20,-.05),(W+.06,.014,.018),PIE,0)
    for z in(.005+f/2,H-f/2): box('telaio',(0,g,z),(W,.07,f),TEL,.005)
    p=W/n
    for k in range(n+1):
        x=-W/2+k*p; x+=f/2 if k==0 else -f/2 if k==n else 0; box('montante',(x,g-.004,H/2),(f if k in(0,n) else .052,.078,H-.08),TEL,.005)
    for k in range(n):
        x=-W/2+(k+.5)*p; w=p-.056-(.03 if k in(0,n-1) else 0); x+=.015 if k==0 else -.015 if k==n-1 else 0; zb,zt=.068,H-.062
        if k in(1,4):       # vasistas: cerniere in basso, maniglia in alto; la prima è socchiusa
            a=set(COL.objects); s=.05
            for z in(zb+s/2,zt-s/2): box('anta',(x,g-.035,z),(w+.018,.05,s),SAS,.006)
            for sx in(-1,1): box('anta',(x+sx*(w/2+.009-s/2),g-.035,(zb+zt)/2),(s,.05,zt-zb),SAS,.006)
            if HI:
                box('piastra',(x,g-.063,zt-s/2),(.03,.006,.09),BLK,.002); box('leva',(x+.045,g-.080,zt-s/2),(.13,.014,.02),BLK,.005); cyl('perno',(x,g-.072,zt-s/2),.010,.02,BLK,'Y',12)
                for sx in(-1,1): cyl('cerniera',(x+sx*w*.32,g-.062,zb+.02),.009,.07,BLK,'X',10)
            if k==1:
                box('vetro',(x,g-.04,(zb+zt)/2),(w-2*s+.004,.008,zt-zb-2*s+.004),VET,0)
                M=Matrix.Translation((0,g-.03,zb))@Matrix.Rotation(math.radians(9),4,'X')@Matrix.Translation((0,-(g-.03),-zb))
                for o in COL.objects:
                    if o not in a: o.matrix_world=M@o.matrix_world
                for sx in(-1,1): 
                    if HI: pipe('braccio',[(x+sx*(w/2-.02),g,zt-.30),(x+sx*(w/2-.02),g-.12,zt-.24),(x+sx*(w/2-.02),g-.24,zt-.20)],.006,INOX,6)
        elif HI:
            for z in(zb+.006,zt-.006): box('guarn',(x,g-.036,z),(w,.012,.014),GOM,0)
            for sx in(-1,1): box('guarn',(x+sx*(w/2-.005),g-.036,(zb+zt)/2),(.012,.012,zt-zb),GOM,0)
    count('finestra')

# ---------- arco: x lungo l'arco, z verso l'esterno, origine sulla linea esterna; altezza 95, spessore 26, bordo esterno a -12 cm
def piastra():
    piece('piastra')
    for sy in(-1,1):
        box('piastra',(0,sy*.136,-.595),(.92,.010,.50),ZNP,.004)
        for i in range(4):
            for j in range(4): bolt(((-.38,-.17,.17,.38)[i],sy*.141,-.775+j*.12),.014,'Y',sy)
    if HI: box('fessura',(0,0,-.595),(.008,.2612,.951),COLLA,0)
    count('piastra')
def scarpa():               # origine sull'asse dell'arco; la trave parte verso +Y, alta 26 larga 17, centro a -56 cm
    piece('scarpa'); y0=.13; c=-.56
    box('fondo',(0,y0+.07,c-.135),(.184,.14,.008),ZNP,0)
    for sx in(-1,1):
        box('guancia',(sx*.0895,y0+.07,c-.04),(.007,.14,.20),ZNP,0); box('aletta',(sx*.125,y0+.004,c-.04),(.075,.007,.20),ZNP,0)
        for dz in(-.06,0,.06): bolt((sx*.093,y0+.09,c-.04+dz),.007,'X',sx)
        for dz in(-.065,.065): bolt((sx*.135,y0+.008,c-.04+dz),.009,'Y',1)
    count('scarpa')

# ---------- ringhiera: pannello nel piano XZ, origine a terra al centro
def ringhiera(name,W,n,H=1.10):
    piece(name); h=W/2-.045; r=.0235; lo=.215
    pipe('telaio',curva([(-h,0,.012),(-h,0,H-r),(h,0,H-r),(h,0,.012)],.15,6),r,ZIN,12)
    pipe('corrente',[(-h,0,lo),(h,0,lo)],.017,ZIN,10)
    pipe('staffa',curva([(-h+.07,0,lo),(-h+.07,0,.075),(h-.07,0,.075),(h-.07,0,lo)],.09,5),.0135,ZIN,8)
    for k in range(n): x=-h+2*h*(k+1)/(n+1); pipe('stecca',[(x,0,lo),(x,0,H-r)],.0095,ZIN,8)
    for s in(-1,1):
        box('piede',(s*h,0,.006),(.10,.12,.012),ZIN,.002)
        for a in(-1,1): bolt((s*h+.03*a,.042*a,.012),.007)
        if HI: cyl('collare',(s*h,0,.05),.031,.075,GIU,seg=12)
    count(name)

# ---------- tettoia della panca puniti: schiena in x=0, pista verso +X, lunga 2,6 lungo Y
def tettoia():
    piece('tettoia'); L=2.6; zb,zf,xf=2.12,2.62,1.62; r=.024
    for y in(-L/2,0,L/2):
        pipe('costola',curva([(0,y,.12),(0,y,zb),(xf,y,zf)],.24,6),r,NERO,10)
        if y: xm=1.12; pipe('montante',[(xm,y,.12),(xm,y,zb+(zf-zb)*xm/xf-.01)],.022,NERO,10); box('piede',(xm,y,.126),(.10,.10,.012),NERO,0)
        box('piede',(0,y,.126),(.10,.10,.012),NERO,0)
    s=(zf-zb)/xf
    for x,z in((.02,1.05),(.0,zb-.17),(xf*.5,zb+s*xf*.5+.0),(xf-.01,zf)): pipe('traverso',[(x,-L/2,z),(x,L/2,z)],.018,NERO,8)
    for y in(-1,1):         # lastre del tetto e dello schienale
        bm=bmesh.new(); a=.16; y0,y1=y*.03,y*(L/2-.03); z=lambda x: zb+s*x+.034
        q=[bm.verts.new(p) for p in((a,y0,z(a)),(xf-.02,y0,z(xf-.02)),(xf-.02,y1,z(xf-.02)),(a,y1,z(a)))]; bm.faces.new(q); obj('tetto',bm,FUME)
        bm=bmesh.new(); bm.faces.new([bm.verts.new(p) for p in((.03,y0,1.07),(.03,y1,1.07),(.03,y1,zb-.18),(.03,y0,zb-.18))]); obj('schiena',bm,CHI)
    count('tettoia')

# ---------- impalcatura: fronte in x=0 verso la pista (+X), larga 4,6 lungo Y, profonda 2,4; piano a 5 m
def panno(n,fn,nu,nv,m):    # telo: superficie fn(u,v), a due facce nel gioco
    if not HI: nu,nv=max(3,nu//5),max(3,nv//5)
    bm=bmesh.new(); Q=[[bm.verts.new(fn(i/nu,j/nv)) for j in range(nv+1)] for i in range(nu+1)]
    for i in range(nu):
        for j in range(nv): bm.faces.new((Q[i][j],Q[i+1][j],Q[i+1][j+1],Q[i][j+1]))
    me=bpy.data.meshes.new(n); bm.normal_update(); bm.to_mesh(me); bm.free(); me.materials.append(m); o=bpy.data.objects.new(n,me); COL.objects.link(o); me.shade_smooth(); return o
fr=lambda p,s,o=0: noise.fractal(V(p)*s+V((o,o*1.7,o*.6)),1.0,2.0,4)
def impalcatura():
    piece('impalcatura'); W,D,ZP=4.6,2.4,5.0; hy=W/2-.05; Y=[-hy,-hy/3,hy/3,hy]; X=[-.05,-1.2,-D]; r=.0242
    top=lambda x,y: 6.62 if (y>0 and x<-1) else 6.02
    for x in X:
        for y in Y:
            if x==-1.2 and abs(y)<1: continue
            pipe('montante',[(x,y,.02),(x,y,top(x,y))],r,TUB,10); box('basetta',(x,y,.008),(.15,.15,.012),GIU,0)
            if HI: cyl('vite',(x,y,.06),.018,.10,INOX,seg=8); cyl('dado',(x,y,.10),.034,.03,GIU,seg=6); cyl('innesto',(x,y,3.02),.029,.12,GIU,seg=12)
    def giunto(p):
        if HI: box('giunto',p,(.075,.075,.06),GIU,.012)
    Z=[.35,1.3,2.25,3.2,4.15,4.92]
    for z in Z:
        for x in(X[0],X[2]): pipe('corrente',[(x+.05*(1 if x<-1 else -1),-hy-.12,z),(x+.05*(1 if x<-1 else -1),hy+.12,z)],r,TUB,8); [giunto((x+.025*(1 if x<-1 else -1),y,z)) for y in Y]
        for y in Y: pipe('traverso',[(X[0]+.02,y+.05*(-1 if y>0 else 1),z+.05),(X[2]-.12,y+.05*(-1 if y>0 else 1),z+.05)],r,TUB,8)
    for i,(a,b) in enumerate(zip(Z,Z[2:])):      # diagonali dietro e sui fianchi
        if i%2==0: s=1 if i%4 else -1; pipe('diag',[(-D-.05,-hy*s,a),(-D-.05,hy*s/3,b)],.021,TUB,8)
        for y in(-1,1): pipe('diag',[(X[0],y*(hy+.045),a) if i%2 else (X[2],y*(hy+.045),a),(X[2],y*(hy+.045),b) if i%2 else (X[0],y*(hy+.045),b)],.021,TUB,8)
    for k in range(8): box('tavola',(-.05-.15-k*.293,0,ZP+.022+.004*(k%2)),(.285,W-.02,.042),TAV,.004)
    for h in(.5,1.0):
        for x in(X[0],X[2]): pipe('parapetto',[(x,-hy-.08,ZP+h),(x,hy+.08,ZP+h)],r,TUB,8)
        for y in(-hy,hy): pipe('parapetto',[(X[0],y,ZP+h),(X[2]-.08,y,ZP+h)],r,TUB,8)
    # a destra dietro i tubi continuano sopra il parapetto, coi pioli della scala
    for z in(6.25,6.52): pipe('corrente',[(X[1]+.1,hy,z),(X[2]-.1,hy,z)],.021,TUB,8)
    for z in [.3+.3*k for k in range(19)] : pipe('piolo',[(X[1]-.34,hy+.10,z),(X[1]-.74,hy+.10,z)],.013,TUB,6)
    for dx in(-.34,-.74): pipe('scala',[(X[1]+dx,hy+.10,.1),(X[1]+dx,hy+.10,6.1)],.018,TUB,8)
    # teli: davanti con lo stemma, ai fianchi più lenti (dietro restano scoperti), e la fascia del parapetto
    def davanti(u,v):
        y=(u-.5)*W; z=.12+v*(ZP-.16); tie=min(abs(v-k/5) for k in range(6))*5; e=min(u,1-u)
        w=.020*fr((y*.9,z*.55,0),1.1)+.010*math.sin(y*5.2+fr((y,z,3),.8)*2.6)*(.35+tie)+.012*(1-min(1,e*9))*math.sin(z*7+y)
        return (.055+w,y+.02*(1-min(1,e*7))*math.sin(z*4.1),z+.012*math.sin(y*6.8)*(1 if v>.98 or v<.02 else 0))
    panno('telo davanti',davanti,60,56,STR)
    for s in(-1,1):
        def fianco(u,v,s=s):
            x=.05-u*(1.72+.16*math.sin(v*5.1+s)); z=.10+v*(ZP-.13); q=u*u
            return (x,s*(W/2+.045+.035*q+(.016+.05*q)*fr((x,z*.45,s*5),1.5)+.016*math.sin(x*9+z*.7)*(.4+q)),z-.10*q*(1-v))
        panno('telo fianco',fianco,32,52,TELO)
    z0,z1=ZP-.10,6.07
    def fascia(n,a,b,m,off,nv):      # davanti e ai due fianchi, in un pezzo solo
        L=2.35; T=W+2*L; w0=W/2+.075
        def f(u,v):
            t=u*T; z=a+(b-a)*v
            if t<L: x,y=-(L-t),-w0; nx,ny=0,-1
            elif t<L+W: x,y=.0,(t-L)/W*2*w0-w0; nx,ny=1,0
            else: x,y=-(t-L-W),w0; nx,ny=0,1
            k=.018*fr((x*1.1+y,z*.8,9),1.4)+.007*math.sin((x+y)*8)
            return (x+.105*nx+k*nx+off*nx+(.105 if nx==0 and x>-.01 else 0),y+k*ny+off*ny,z+.010*math.sin(t*2.6)*(1 if v>.5 else .4))
        panno(n,f,96,nv,m)
    fascia('fascia',z0,z1,TELO,0,8)
    for a,m in((z1-.055,VER),(z1-.115,ROS),(z0+.075,VER),(z0+.015,ROS)): fascia('riga',a,a+.034,m,.004,1)
    if HI:                    # legature di corda agli occhielli
        for z in(.15,1.1,2.05,3.0,3.95,4.9):
            for s in(-1,1): pipe('corda',curva([(.07,s*(W/2-.02),z),(.03,s*(W/2+.07),z+.02),(-.06,s*(W/2+.03),z)],.03,3),.004,COR,5)
    count('impalcatura')

# ---------- telecamera sul treppiede: origine a terra, guarda verso +X
def telecamera():
    piece('telecamera'); H=1.36
    for k in range(3):
        a=2*math.pi*k/3+.5; c,s=math.cos(a),math.sin(a); d=V((c,s,0)); q=V((-s,c,0))
        for t in(-1,1): pipe('gamba',[d*.05+q*.028*t+V((0,0,H-.09)),d*.34+q*.028*t+V((0,0,.62))],.0105,BLK,8)
        pipe('gamba',[d*.28+V((0,0,.76)),d*.52+V((0,0,.025))],.0105,GREY if 'GREY' in globals() else GIU,8); box('blocco',tuple(d*.34+V((0,0,.62))),(.06,.06,.05),BLK,.008); cyl('piede',tuple(d*.52+V((0,0,.018))),.028,.03,GOM,seg=10)
        pipe('stella',[d*.36+V((0,0,.33)),V((0,0,.30))],.008,BLK,6)
    cyl('coppa',(0,0,H-.05),.062,.07,GIU,seg=20,bev=.006); lathe('testa fluida',(0,0,H),[(.001,.10),(.052,.10),(.062,.085),(.062,.02),(.05,0),(.001,0)],BLK,20)
    box('slitta',(.02,0,H+.115),(.24,.07,.03),BLK,.006); pipe('barra',[(-.06,.05,H+.05),(-.46,.09,H-.10)],.009,BLK,8); pipe('manopola',[(-.36,.0775,H-.0625),(-.47,.0912,H-.104)],.0165,GOM,10)
    b=H+.235; box('corpo',(0,0,b),(.34,.125,.20),BLK,.014,2); box('fianco',(-.01,.066,b+.01),(.22,.012,.13),GIU,.005); box('batteria',(-.215,0,b-.005),(.075,.105,.16),GIU,.010,2); box('maniglia',(.0,0,b+.165),(.24,.032,.026),BLK,.010,2)
    for x in(-.10,.10): box('attacco',(x,0,b+.125),(.03,.03,.06),BLK,.005)
    cyl('ottica',(.28,0,b),.052,.22,BLK,'X',24); cyl('ghiera',(.30,0,b),.058,.05,GOM,'X',24); cyl('ghiera',(.235,0,b),.056,.03,GIU,'X',24)
    bm=bmesh.new(); A_=[(.39,.062,.050),(.39,-.062,.050),(.39,-.062,-.050),(.39,.062,-.050)]; B_=[(.50,.098,.066),(.50,-.098,.066),(.50,-.098,-.066),(.50,.098,-.066)]
    va=[bm.verts.new((x,y,z+b)) for x,y,z in A_]; vb=[bm.verts.new((x,y,z+b)) for x,y,z in B_]
    for k in range(4): bm.faces.new((va[k],va[(k+1)%4],vb[(k+1)%4],vb[k]))
    bm.faces.new(va); obj('paraluce',bm,BLK); cyl('lente',(.40,0,b),.046,.004,KEY,'X',20)
    pipe('microfono',[(.02,-.10,b+.13),(.27,-.10,b+.13)],.012,GOM,10); box('pinza',(.08,-.075,b+.13),(.03,.05,.02),BLK,0)
    box('mirino',(-.02,.115,b+.10),(.15,.07,.07),BLK,.010); cyl('oculare',(-.12,.115,b+.10),.034,.06,GOM,'X',16); box('spia',(.12,0,b+.19),(.02,.02,.016),ROS,0)
    count('telecamera')

OUT={}; PZ=dict(finestra=finestra,piastra=piastra,scarpa=scarpa,ringhiera=lambda:ringhiera('ringhiera',2.0,8),ringhiera_corta=lambda:ringhiera('ringhiera_corta',1.0,4),tettoia=tettoia,impalcatura=impalcatura,telecamera=telecamera)
for HI in(True,False):
    for n,f in PZ.items(): f(); OUT.setdefault(n,{})['hi' if HI else 'lo']=export(n+('_hi' if HI else '_lo'))
js='// --- src/graphics/Structures3DModel.js ---\n// Generato da tools/generate_structures3d.py: non modificare a mano.\nwindow.HIL_STRUCTURES_MODEL = '+json.dumps({'scale':1/SC,'palette':PAL,'pieces':OUT},separators=(',',':'))+';\n'
open(R+'/src/graphics/Structures3DModel.js','w',encoding='utf8',newline='\n').write(js); print('TRIANGOLI scritto',len(js)//1024,'KB')
x=0
for c in list(S.collection.children):
    for o in c.objects: o.location.x+=x
    x+=7
bpy.context.preferences.filepaths.save_version=0; bpy.ops.wm.save_as_mainfile(filepath=R+'/models/strutture.blend',compress=True)
