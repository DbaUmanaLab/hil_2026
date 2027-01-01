"""Curva del Quanta Club di Milano, dietro la porta nord, modellata in Blender dalla foto in due livelli di dettaglio (hi, lo):
  mi_container   box da cantiere rosso e blu, 6,06 x 2,44 x 2,7 m, con la tettoia, la porta e l'armadio blu; regge il tabellone
  mi_tabellone   cassa del tabellone: modulo grande a sinistra, modulo delle penalità a destra, staffe (origine: centro dello schermo)
  mi_cassa       cassa acustica nera da appoggiare sul tetto (origine in basso al centro)
  mi_gradinata   2,4 m di gradinata in tubi e assi di metallo, sei file, con la ringhiera alta in cima (origine a terra, prima fila)
  mi_cavalletto  il telaio che chiude l'ultima campata
  mi_fianco      ringhiera laterale a transenne che sale con le file
  mi_palo        palo doppio della rete all'angolo
  mi_rete        la rete raccolta a pieghe attorno al palo
Assi: X lungo l'elemento, -Y verso la pista, Z in alto. Nel gioco li mette src/arenas/milano.js con HIL_FITTINGS.place.
Uscite: src/graphics/Milano3DModel.js, models/milano_curva.blend.
Uso:  blender -b --factory-startup -P tools/generate_milano3d.py -- .
"""
import sys,os
_t=os.path.join(os.path.abspath(sys.argv[sys.argv.index('--')+1]),'tools'); _src=open(_t+'/generate_fittings3d.py',encoding='utf8').read(); _st=open(_t+'/generate_structures3d.py',encoding='utf8').read()
exec(_src[:_src.index('# ---------- laptop')]); exec(_src[_src.index('LUX=None'):_src.index('OUT={}')]); exec(_st[_st.index('def pipe('):_st.index('# ---------- finestra')])
SC=3000
def M_(n,c,g='m',r=.5): return mat(n,c,r,g=g)
ROS=M_('rosso',(.42,.022,.035)); ROD=M_('rosso in ombra',(.27,.014,.024)); BLU=M_('blu',(.022,.032,.115)); SCU=M_('porta scura',(.016,.020,.040)); FAS=M_('fascia',(.035,.036,.042)); TET=M_('lamiera tetto',(.20,.21,.23)); AZZ=M_('azzurro',(.045,.17,.40)); AZ2=M_('azzurro chiaro',(.07,.25,.52)); BIA=M_('bianco',(.62,.62,.60)); MAR=M_('marrone',(.13,.055,.045)); VET=M_('vetro scuro',(.05,.065,.075)); NER=M_('nero',(.012,.012,.014)); GRI=M_('griglia',(.035,.035,.038)); ZIN=M_('zincato',(.40,.42,.44)); ZI2=M_('zincato in ombra',(.25,.265,.28)); ASS=M_('assi di alluminio',(.47,.49,.51)); AS2=M_('assi opache',(.36,.375,.39)); RET=M_('rete',(.62,.56,.44),'t')
W,D,H=6.06,2.44,2.62
def container():
    y0=-D/2                         # faccia verso la pista
    box('corpo',(0,0,H/2),(W-.10,D-.10,H-.06),ROS,0)
    for sx in(-1,1):
        for sy in(-1,1): box('montante',(sx*(W/2-.08),sy*(D/2-.08),H/2),(.16,.16,H),BLU,.012)
    for z,h in((.08,.16),(H-.09,.18)):
        for s in(-1,1): box('longherone',(0,s*(D/2-.06),z),(W-.32,.12,h),BLU,.01); box('traversa',(s*(W/2-.06),0,z),(.12,D-.32,h),BLU,.01)
    for sx in(-1,1):
        for sy in(-1,1):
            for z in(.06,H-.06): box('blocco',(sx*(W/2-.085),sy*(D/2-.085),z),(.19,.19,.13),BLU,.01)
    n=26 if HI else 0               # lamiera grecata dei fianchi e del retro
    for i in range(n): x=-W/2+.25+(W-.5)*(i+.5)/n; box('greca',(x,D/2-.045,H/2),(.10,.035,H-.4),ROD if i%2 else ROS,.008)
    for s in(-1,1):
        for i in range(10 if HI else 0): box('greca',(s*(W/2-.045),-D/2+.28+(D-.56)*(i+.5)/10,H/2),(.035,.10,H-.4),ROD if i%2 else ROS,.008)
    X=lambda k: -W/2+W*k; zt=H-.2
    # metà sinistra: pannello rosso, porta scura con la scritta verticale, montante blu
    for i in range(4 if HI else 0): box('giunto',(X(.03)+.33*(i+1)*.95,y0+.052,H/2),(.012,.012,H-.4),ROD,0)
    a,b=X(.25),X(.42); c=(a+b)/2; w=b-a
    box('stipite',(c,y0+.035,1.13),(w+.12,.07,2.06),BLU,.008); box('porta',(c,y0+.005,1.10),(w-.06,.05,1.94),SCU,.01)
    cyl('maniglia',(b-.14,y0-.055,1.08),.011,.16,ZIN,'Z',10); box('piastra',(b-.14,y0-.026,1.08),(.045,.012,.22),ZIN,.003); box('soglia',(c,y0-.03,.10),(w+.1,.16,.05),ZI2,.006)
    for z in(.45,1.75): cyl('cardine',(a+.02,y0-.03,z),.016,.12,ZIN,'Z',10)
    if HI:
        for i,t in enumerate('HCM'):
            cu=bpy.data.curves.new('lettera','FONT'); cu.body=t; cu.size=.26; cu.extrude=.003; cu.align_x='CENTER'; cu.resolution_u=3; o=bpy.data.objects.new('lettera',cu); COL.objects.link(o); cu.materials.append(BIA); o.rotation_euler=(math.pi/2,0,0); o.location=(c-.03,y0-.027,1.52-i*.27)
    else: box('lettere',(c-.03,y0-.027,1.33),(.16,.006,.72),BIA,0)
    box('montante',(X(.47),y0+.03,H/2),(W*.085,.10,H-.1),BLU,.01); pipe('pluviale',[(X(.52),y0-.03,.1),(X(.52),y0-.03,H-.05)],.022,BIA,8)
    # metà destra: fascia rossa, vetro, frigo bianco e armadio a due ante azzurre
    a,b=X(.60),X(.93); box('telaio vetro',((a+b)/2,y0+.03,1.80),(b-a+.1,.07,.52),FAS,.008); box('vetro',((a+b)/2,y0-.008,1.80),(b-a,.01,.42),VET,0)
    for i in(1,2): box('traversino',(a+(b-a)*i/3,y0-.012,1.80),(.035,.02,.42),FAS,0)
    box('frigo',(X(.575),y0-.27,.72),(.50,.52,1.44),BIA,.03,3); box('maniglia',(X(.575)+.19,y0-.545,.85),(.025,.03,.5),ZI2,.006)
    for i in range(2):
        x=X(.625)+.52+i*1.02; box('armadio',(x,y0-.25,.71),(1.00,.48,1.42),AZZ,.012); box('anta',(x,y0-.50,.71),(.94,.025,1.34),AZ2 if i else AZZ,.01); box('maniglia',(x+(.36 if not i else -.36),y0-.525,.8),(.025,.03,.18),ZIN,.005)
        if HI:
            for k in range(5): box('feritoia',(x,y0-.514,1.14+k*.035),(.34,.008,.012),BLU,0)
    box('cassone',(W/2+.42,y0+.25,.86),(.74,.60,1.72),MAR,.012); box('coperchio',(W/2+.42,y0+.25,1.74),(.80,.66,.05),FAS,.008)
    # tetto: lamiera, fascia scura sporgente e tettoia inclinata sulla metà destra
    box('tetto',(0,-.06,H+.035),(W+.34,D+.44,.07),TET,.01); box('fascia',(-W*.24,-D/2-.28,H-.03),(W*.54+.1,.05,.24),FAS,.008)
    P=[(-D/2+.02,H+.02),(-D/2-.62,H-.34),(-D/2-.62,H-.40),(-D/2+.02,H-.06)]
    bm=bmesh.new(); A_=[bm.verts.new((X(.515),y,z)) for y,z in P]; B_=[bm.verts.new((W/2+.17,y,z)) for y,z in P]; bm.faces.new(A_); bm.faces.new(B_[::-1])
    for i in range(4): bm.faces.new((A_[i],B_[i],B_[(i+1)%4],A_[(i+1)%4]))
    obj('tettoia',bm,FAS,0)
    for x in(X(.53),X(.76),W/2+.12): pipe('saetta',[(x,-D/2,H-.72),(x,-D/2-.56,H-.38)],.014,ZI2,6)
    pipe('bordo lucido',[(-W/2-.17,-D/2-.285,H+.075),(W/2+.17,-D/2-.285,H+.075)],.018,ZIN,6)
# tabellone: modulo grande 3,30 x 1,45 e penalità 3,04 x 1,10, allineati in basso; schermo a filo y=-.02
TW,TH,GW,GH=6.40,1.45,3.30,1.10
def tabellone():
    for x0,x1,h in((-TW/2,-TW/2+GW,TH),(-TW/2+GW+.06,TW/2,GH)):
        x=(x0+x1)/2; w=x1-x0; z=-TH/2+h/2
        box('cassa',(x,.10,z),(w+.05,.19,h+.05),NER,.01)
        for s in(-1,1): box('cornice',(x,-.012,z+s*(h/2+.012)),(w+.07,.06,.035),GRI,.006); box('cornice',(x+s*(w/2+.012),-.012,z),(.035,.06,h+.05),GRI,.006)
        for k in(-1,1):
            X=x+k*w*.32; box('montante',(X,.24,z-.06),(.06,.06,h+.10),ZIN,.005); pipe('puntone',[(X,.26,z+h*.3),(X,1.05,-TH/2-.10)],.022,ZIN,8); box('piede',(X,.62,-TH/2-.10),(.08,.95,.05),ZIN,.005)
    pipe('cavo',[(x_+.12*t,.1+4.4*t,GH-TH/2+.02-.35*math.sin(math.pi*t)*(1-t)+1.58*t*t) for x_ in(TW/2-.1,) for t in(i/14 for i in range(15))],.014,NER,6)
def cassa():
    box('cassa',(0,0,.31),(.46,.40,.62),NER,.02,2); box('griglia',(0,-.205,.31),(.40,.02,.55),GRI,.006)
    if HI: cyl('woofer',(0,-.218,.22),.15,.012,NER,'Y',20); cyl('tweeter',(0,-.218,.47),.06,.012,NER,'Y',16)
# gradinata: alzata .34, pedata .86; assi del piano, sedile in assi, telai in tubo
L,N,RI,PE=2.4,6,.34,.86; ZF=lambda i: RI*(i+1)
def telaio(x):
    b=N*PE; r=.024
    pipe('corrente',[(x,.04,.06),(x,b,.06)],r,ZI2,8); pipe('inclinato',[(x,.02,ZF(0)-.07),(x,b-PE+.06,ZF(N-1)-.07)],r,ZI2,8)
    for i in range(N):
        y=i*PE+.03; pipe('montante',[(x,y,.02),(x,y,ZF(i)-.03)],r,ZIN,8); pipe('trave',[(x,y,ZF(i)-.05),(x,y+PE,ZF(i)-.05)],r,ZIN,8); pipe('sedile',[(x,y+.70,ZF(i)-.05),(x,y+.70,ZF(i)+.37)],r,ZIN,8)
        if HI: box('piedino',(x,y,.01),(.13,.13,.02),ZI2,0)
    pipe('montante',[(x,b,.02),(x,b,ZF(N-1)+1.32)],r*1.15,ZIN,8)
    for i in range(0,N-1,2): pipe('diagonale',[(x,i*PE+.03,.08),(x,(i+2)*PE+.03 if i+2<=N else b,ZF(min(i+1,N-1))-.08)],.018,ZI2,6)
def gradinata():
    telaio(-L/2); q=.012
    for i in range(N):
        y=i*PE; z=ZF(i)
        for k in range(3): box('asse',(0,y+.13+k*.235,z-.02),(L-q,.222,.04),ASS if (k+i)%2 else AS2,.006)
        for k in range(2): box('sedile',(0,y+.60+k*.165,z+.39),(L-q,.155,.04),ASS,.008)
        box('bordo',(0,y+.014,z-.035),(L-q,.02,.075),ZIN,.003); pipe('traverso',[(-L/2,y+.03,z-.09),(L/2,y+.03,z-.09)],.02,ZI2,8)
        if HI: pipe('traverso',[(-L/2,y+.70,z+.345),(L/2,y+.70,z+.345)],.018,ZI2,6)
    for s in(-1,1): pipe('croce',[(-s*L/2,.10,.10),(s*L/2,.10,ZF(0)-.1)],.016,ZI2,6); pipe('croce',[(-s*L/2,N*PE-.02,.15),(s*L/2,N*PE-.02,ZF(N-1)-.15)],.02,ZI2,6)
    y=N*PE; z=ZF(N-1)
    for h in(.10,1.30): pipe('corrimano',[(-L/2,y,z+h),(L/2,y,z+h)],.024,ZIN,8)
    n=19 if HI else 10
    for i in range(n): box('tondino',(-L/2+(i+.5)*L/n,y,z+.70),(.014 if HI else .022,.014,1.2),ZIN,0)
def cavalletto(): telaio(0)
def fianco():
    for i in range(N):
        y0,y1=i*PE+.06,(i+1)*PE-.03; z=ZF(i); R_=.021
        pipe('transenna',curva([(0,y0,z),(0,y0,z+1.12),(0,y1,z+1.12),(0,y1,z)],.10,4),R_,ZIN,8); pipe('corrente',[(0,y0,z+.14),(0,y1,z+.14)],.016,ZIN,6)
        n=6 if HI else 3
        for k in range(n): box('tondino',(0,y0+(y1-y0)*(k+1)/(n+1),z+.63),(.013 if HI else .02,.013,.98),ZIN,0)
def palo():
    for s in(-1,1): pipe('tubo',[(s*.13,0,0),(s*.13,0,4.95)],.026,ZIN,10)
    for i in range(12): z=.25+i*.41; pipe('traversa',[(-.13,0,z),(.13,0,z)],.013,ZIN,6)
    if HI:
        for i in range(11): z=.25+i*.41; pipe('diagonale',[(-.13 if i%2 else .13,0,z),(.13 if i%2 else -.13,0,z+.41)],.010,ZI2,6)
    box('base',(0,0,.02),(.55,.55,.04),ZI2,.005); cyl('carrucola',(0,-.05,4.93),.06,.05,NER,'X',14)
    for s in(-1,1): pipe('puntone',[(s*.13,.03,1.9),(s*.13,1.15,.04)],.02,ZI2,8)
def rete():                       # telo raccolto: pieghe verticali, strozzato in alto e allargato in basso
    k,m=(64,22) if HI else (18,8); bm=bmesh.new(); G=[]
    for j in range(m+1):
        t=j/m; z=1.02+3.5*t; r=.20-.10*t+.035*math.sin(t*9)+.05*(1-t)**4; G.append([bm.verts.new((r*(1+.30*math.sin(a*9+t*2.2)+.14*math.sin(a*17-t*3))*math.cos(a),r*.8*(1+.30*math.sin(a*9+t*2.2)+.14*math.sin(a*17-t*3))*math.sin(a),z+.05*math.sin(a*3)*(1 if j in(0,m) else 0))) for a in(2*math.pi*i/k for i in range(k))])
    for u,v in zip(G,G[1:]):
        for i in range(k): bm.faces.new((u[i],u[(i+1)%k],v[(i+1)%k],v[i]))
    obj('rete',bm,RET,60)
OUT={}; PZ=dict(mi_container=container,mi_tabellone=tabellone,mi_cassa=cassa,mi_gradinata=gradinata,mi_cavalletto=cavalletto,mi_fianco=fianco,mi_palo=palo,mi_rete=rete)
for HI in(True,False):
    for n,f in PZ.items(): piece(n); f(); count(n); bpy.context.view_layer.update(); OUT.setdefault(n,{})['hi' if HI else 'lo']=export(n+('_hi' if HI else '_lo'))
js='// --- src/graphics/Milano3DModel.js ---\n// Generato da tools/generate_milano3d.py: non modificare a mano.\nwindow.HIL_MILANO_MODEL = '+json.dumps({'scale':1/SC,'srgb':1,'palette':PAL,'pieces':OUT},separators=(',',':'))+';\n'
open(R+'/src/graphics/Milano3DModel.js','w',encoding='utf8',newline='\n').write(js); print('TRIANGOLI scritto',len(js)//1024,'KB',TRI)
x=0
for c in list(S.collection.children):
    for o in c.objects: o.location.x+=x
    x+=8
bpy.context.preferences.filepaths.save_version=0; bpy.ops.wm.save_as_mainfile(filepath=R+'/models/milano_curva.blend',compress=True)
