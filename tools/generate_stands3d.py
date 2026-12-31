"""Tribune e contorno dei palazzetti, modellati in Blender in due livelli di dettaglio (hi, lo):
  ring_palo, ring_nodo, ring_capo   montante con flangia; lo stesso con giunto e manicotto; estremità curva (il corrimano va verso +X)
  ring_tubo, ring_corr, ring_campata   corrimano e corrente lunghi 1 m; campata da 2 m con corrente basso e tondini, alta 1 m
  transenna                          transenna da strada, 2,3 m
  paraspigolo, giallo                bordo del gradone in alluminio, 2 m; bordo giallo delle scalette, 1 m
  asse, staffa                       due assi da 2,4 m (piano a quota 0); sostegno imbullonato, alto 1 sotto le assi
  telo_a/b/c, telo_largo, telo_lungo stoffa con le pieghe, 1 x 1, appesa a y = 0: strette (stendardi) e larghe (striscioni)
  asta, pomolo, gancio, fune, occhiello   ferramenta degli stendardi e degli striscioni
  tenditore                          attacco della fune delle reti
  portone_a, portone_b               portone sezionale 3,6 x 3,4 e industriale 9 x 6,5
  porta_ferr                         cornice, cerniere, maniglia e chiudiporta attorno a una porta 0,95 x 2,10

Assi: X lungo l'elemento, -Y verso la sala, Z in alto. Nel gioco li mette src/graphics/Stands3D.js.
Uscite: src/graphics/Stands3DModel.js, models/tribune.blend.
Gruppi: m metallo e colori fissi, k colore del palazzetto, w legno (coordinate in metri), c stoffa, a vetro.
Uso:  blender -b --factory-startup -P tools/generate_stands3d.py -- .
"""
import sys,os
_t=os.path.join(os.path.abspath(sys.argv[sys.argv.index('--')+1]),'tools'); _src=open(_t+'/generate_fittings3d.py',encoding='utf8').read(); _st=open(_t+'/generate_structures3d.py',encoding='utf8').read()
exec(_src[:_src.index('# ---------- laptop')]); exec(_src[_src.index('LUX=None') if 'LUX=None' in _src else _src.index('def export('):_src.index('OUT={}')]); exec(_st[_st.index('def pipe('):_st.index('# ---------- finestra')])
SC=4000
def M_(n,c,g='m',r=.45): return mat(n,c,r,g=g)
KOL=M_('colore del palazzetto',(1,1,1),'k'); ZNG=M_('zinco',(.50,.52,.54)); ALG=M_('alluminio',(.58,.60,.62)); INOX=M_('inox chiaro',(.62,.63,.65)); SCU=M_('antracite',(.06,.066,.075)); YEL=M_('giallo',(.62,.44,.02)); BIC=M_('bianco',(.78,.79,.80)); COR=M_('corda',(.42,.36,.26)); NER=M_('nero',(.015,.015,.017)); RED=M_('rosso',(.45,.02,.025)); VER=M_('verde',(.02,.35,.08)); STO=M_('stoffa',(1,1,1),'c'); LEG=M_('legno',(1,1,1),'w'); SMK=M_('finestrino',(1,1,1),'v')
_tube=tube
def tube(n,P,r,m,res=1):         # da lontano i fili spariscono, i tubi restano a quattro lati
    if HI: return _tube(n,P,r,m,res)
    if r>=.008: return pipe(n,P,r,m)
def cavo(n,P,r,m,seg=8): return pipe(n,P,r,m,seg)
SG=12       # lati dei tubi da vicino

# ---------- ringhiere: alte 1 m; nel gioco si allungano di pochi centimetri
def flangia(): cyl('flangia',(0,0,.005),.06,.010,KOL,seg=20,bev=.002); cyl('collare',(0,0,.03),.031,.04,KOL,seg=16); [bolt((.043*math.cos(a),.043*math.sin(a),.010),.007) for a in(.78,2.36,3.93,5.5)]
def ring_palo(): flangia(); pipe('montante',[(0,0,0),(0,0,1)],.0212,KOL,SG)
def ring_nodo():
    ring_palo()
    if HI: cyl('giunto',(0,0,.967),.028,.05,KOL,seg=16,bev=.004); cyl('grano',(0,-.030,.967),.005,.008,INOX,'Y',8)
    cyl('manicotto',(0,0,1),.0285,.09,KOL,'X',16,bev=.003)
def ring_capo(): flangia(); pipe('capo',curva([(0,0,0),(0,0,1),(.25,0,1)],.16,8),.0242,KOL,SG)
def ring_tubo(): pipe('tubo',[(-.5,0,0),(.5,0,0)],.0242,KOL,SG)
def ring_corr(): pipe('corrente',[(-.5,0,0),(.5,0,0)],.0135,KOL,8)
def ring_campata():
    for z in(.12,.86): pipe('corrente',[(-1,0,z),(1,0,z)],.0135,KOL,8)
    for i in range(1,16):
        if HI or i%2==0: pipe('tondino',[(-1+i*.125,0,.12),(-1+i*.125,0,.86)],.0065 if HI else .0085,KOL,6)
def transenna(L=2.3,h=1.10,n=17):
    pipe('telaio',curva([(-L/2,0,.17),(-L/2,0,h),(L/2,0,h),(L/2,0,.17)],.14,7),.0175,KOL,10); pipe('basso',[(-L/2,0,.19),(L/2,0,.19)],.0135,KOL,8)
    for i in range(1,n):
        if HI or i%2==0: pipe('tondino',[(-L/2+L*i/n,0,.19),(-L/2+L*i/n,0,h)],.0065 if HI else .0085,KOL,6)
    for s in(-1,1):
        pipe('gamba',[(s*L/2,0,.02),(s*L/2,0,.18)],.0175,KOL,10); box('piede',(s*L/2,0,.012),(.06,.52,.008),KOL,.003); box('nervatura',(s*L/2,0,.034),(.008,.34,.045),KOL,0)
        for z in(.45,.92):
            if s>0: tube('gancio',[(L/2+.012,0,z),(L/2+.045,0,z+.005),(L/2+.055,0,z-.03),(L/2+.05,0,z-.065)],.0065,KOL)
            else: tube('anello',[(-L/2-.012,0,z-.02),(-L/2-.045,.018,z-.02),(-L/2-.058,0,z-.02),(-L/2-.045,-.018,z-.02),(-L/2-.012,0,z-.02)],.0055,KOL)
    box('targhetta',(0,-.0195,.72),(.46,.004,.15),BIC,0); box('riga',(0,-.0225,.72),(.40,.002,.05),RED,0)
# ---------- gradoni: spigolo del gradone in y=0, z=0, pedata verso +Y
def paraspigolo(L=2):
    box('paraspigolo',(0,.022,.002),(L,.052,.005),ALG,0); box('risvolto',(0,-.003,-.018),(L,.005,.042),ALG,0)
    for k in(.012,.024,.036) if HI else(): box('gomma',(0,k,.0055),(L,.006,.003),GOM,0)
def giallo(L=1):
    box('fascia',(0,.03,.003),(L,.07,.006),YEL,0); box('risvolto',(0,-.004,-.02),(L,.005,.046),YEL,0)
    for q in(.014,.030,.046) if HI else(): box('gomma',(0,q,.007),(L-.02,.007,.003),GOM,0)
def asse(L=2.4):
    for i,k in enumerate((-.105,.105)):
        o=box('asse',(0,k,-.018),(L-.004,.19,.036),LEG,.007,3); uv=o.data.uv_layers.new(name='u')
        for f in o.data.polygons:
            for li in f.loop_indices: v=o.data.vertices[o.data.loops[li].vertex_index].co; uv.data[li].uv=((v.y+(v.z if abs(f.normal.y)>.7 else 0))/2.4+i*.37,v.x/2.4)
        for x in(-.8,0,.8):
            for d in(-.045,.045): tondo((x,k+d,0),.012)
def staffa():
    box('ritto',(0,0,.49),(.05,.05,.98),STEEL,.004); box('braccio',(0,0,.955),(.045,.40,.09),STEEL,0); box('piastra',(0,0,.012),(.14,.16,.024),STEEL,0)
    for dx in(-.045,.045):
        for dy in(-.055,.055): bolt((dx,dy,.026),.009)
# ---------- stoffa: 1 x 1, appesa a z=0; le pieghe escono solo verso la sala, la parete resta dietro
def telo(fn,nu,nv):
    if not HI: nu,nv=max(10,nu//3),max(4,nv//6)
    bm=bmesh.new(); G=[[bm.verts.new((i/nu-.5,-fn(i/nu,j/nv),-j/nv)) for i in range(nu+1)] for j in range(nv+1)]
    for j in range(nv):
        for i in range(nu): bm.faces.new((G[j+1][i],G[j+1][i+1],G[j][i+1],G[j][i]))
    me=bpy.data.meshes.new('telo'); bm.to_mesh(me); bm.free(); me.materials.append(STO); me.shade_smooth(); o=bpy.data.objects.new('telo',me); COL.objects.link(o); uv=me.uv_layers.new(name='u')
    for l in me.loops: v=me.vertices[l.vertex_index].co; uv.data[l.index].uv=(v.x+.5,1+v.z)
def stretto(ph):
    f=lambda u,v:(.034*math.sin(u*11+ph)+.015*math.sin(u*23+ph*2.1+v*2.5))*(.25+.75*v)+.007*math.sin(v*6+ph)*v+.03*v*v
    lo=min(f(i/60,j/60)-.0 for i in range(61) for j in range(61)); return lambda u,v:.012+f(u,v)-lo
def largo(n,ph):          # pieghe che partono dagli occhielli e si spengono in basso
    f=lambda u,v:.016*math.sin(u*n*2*math.pi+ph+v*1.5)*(1-.55*v)+.013*math.sin((u*3.1+v*2.2)*2+ph)+.008*math.sin(u*n*4.3*math.pi+v*3)*(1-v)
    lo=min(f(i/120,j/30) for i in range(121) for j in range(31)); return lambda u,v:.010+f(u,v)-lo
def asta(): pipe('asta',[(-.5,0,0),(.5,0,0)],.0125,ALG,10)
def pomolo(): cyl('pomolo',(.015,0,0),.02,.03,NER,'X',14,bev=.006)
def gancio():             # fissaggio a parete (parete a y=0) e, sotto, l'asola della corda a 20 cm
    tube('gancio',[(0,0,0),(0,-.06,0),(0,-.10,0),(0,-.115,-.03),(0,-.10,-.05)],.006,INOX); cyl('rosetta',(0,-.004,0),.028,.008,INOX,'Y',16)
def fune(): pipe('fune',[(-.5,0,0),(.5,0,0)],.0045,COR,6)
def funeacc(): pipe('fune',[(-.5,0,0),(.5,0,0)],.0065,ZNG,6)
def occhiello():          # occhiello in ottone chiaro con il laccio annodato verso l'alto
    cyl('occhiello',(0,-.003,0),.017,.006,INOX,'Y',14); cyl('foro',(0,-.0065,0),.009,.001,NER,'Y',10); tube('laccio',[(0,-.010,0),(.010,-.016,.04),(.004,-.008,.085),(-.006,.004,.05),(-.004,-.008,.004)],.0045,COR); tube('capo',[(.004,-.010,.085),(.018,-.022,.03),(.026,-.018,-.05)],.0038,COR)
def tenditore(): cyl('occhio',(0,0,.42),.022,.02,INOX,'Y',12); pipe('asta',[(0,0,.0),(0,0,.42)],.005,INOX,6); cyl('corpo',(0,0,.17),.014,.15,ZNG,seg=10,bev=.003)
# ---------- portoni sezionali: pannelli del colore del palazzetto, parete a y=0
def portone(W,H,n,fin,col):
    h=H/n
    for i in range(n):
        z=(i+.5)*h
        if i!=fin:
            box('pannello',(0,-.04,z),(W,.045,h-.006),KOL,.006)
            nd=max(3,round(h/.14))
            for q in range(nd): box('doga',(0,-.0655,z-h/2+h*(q+.5)/nd),(W-.01,.007,h/nd*.64),KOL,.003)
        else:
            tr=(h-.19)/2; pw=(W-.18)/col
            for s in(-1,1): box('trav',(0,-.04,z+s*(h/2-tr/2-.003)),(W,.045,tr),KOL,.004)
            for k in range(col+1): box('mont',(-W/2+.09+pw*k,-.04,z),(.18,.045,.19),KOL,0)
            for k in range(col):
                X=-W/2+.09+pw*(k+.5); w=pw-.18; box('vetro',(X,-.040,z),(w,.006,.19),SMK,0)
                if HI: pipe('guarnizione',[(X+a,-.066,z+b_) for a,b_ in((-w/2,-.095),(w/2,-.095),(w/2,.095),(-w/2,.095))],.009,GOM,6,1)
        if i<n-1:
            box('giunto',(0,-.050,(i+1)*h),(W,.02,.006),NER,0)
            for k in range(col):
                X=-W/2+.12+(W-.24)*k/(col-1); box('cerniera',(X,-.0715,(i+1)*h),(.075,.008,.13),ZNG,0); cyl('perno',(X,-.078,(i+1)*h),.008,.09,INOX,'X',8)
    box('gomma',(0,-.04,.012),(W,.05,.03),GOM,0)
    for s in(-1,1):
        X=s*(W/2+.045); box('stipite',(X+s*.05,-.05,H/2+.05),(.14,.10,H+.1),SCU,.006); box('guida',(X-s*.012,-.115,H/2),(.006,.055,H),ZNG,0); box('guida2',(X-s*.035,-.139,H/2),(.05,.005,H),ZNG,0)
        for k in range(8): box('paracolpi',(s*(W/2+.20),-.10,.075+k*.15),(.09,.09,.149),YEL if k%2 else NER,.008)
        cyl('tamburo',(s*(W/2+.06),-.17,H+.36),.085,.10,ALG,'X',20,bev=.006); box('staffa',(s*(W/2+.18),-.09,H+.33),(.012,.20,.22),ZNG,0); pipe('cavo_f',[(s*(W/2+.06),-.10,.1),(s*(W/2+.06),-.10,H+.3)],.003,ZNG,6)
        if HI: pipe('molla',[(s*(.25+i*.0065*W/3.6),-.17+.052*math.cos(i*1.047),H+.36+.052*math.sin(i*1.047)) for i in range(190)],.0065,SCU,5)
        else: cyl('molla',(s*(.25+.62*W/3.6),-.17,H+.36),.055,1.23*W/3.6,SCU,'X',18)
        if HI:
            for i in range(n+1): z=min(H-.05,max(.08,i*h)); cyl('rullo',(X-s*.035,-.112,z),.022,.020,BIC,'X',14); box('supp',(X-s*.12,-.085,z),(.06,.04,.07),ZNG,0)
    box('architrave',(0,-.05,H+.10),(W+.38,.10,.16),SCU,.006); cyl('albero',(0,-.17,H+.36),.0165,W+.5,ZNG,'X',12); box('centrale',(0,-.10,H+.36),(.012,.20,.20),ZNG,0)
    box('motore',(-W/2-.42,-.17,H+.30),(.20,.20,.36),SCU,.02,3); cyl('riduttore',(-W/2-.26,-.17,H+.36),.05,.10,ALG,'X',18)
    box('maniglia_b',(0,-.075,.42),(.22,.012,.09),NER,.004); tube('maniglia',[(-.07,-.075,.42),(-.06,-.115,.42),(.06,-.115,.42),(.07,-.075,.42)],.009,INOX)
    X=W/2+.55; box('pulsantiera',(X,-.04,1.35),(.09,.07,.24),YEL,.012,3); [cyl('puls',(X,-.08,1.35+q),.02,.02,c,'Y',14) for q,c in((.07,VER),(0,NER),(-.07,RED))]; pipe('cavo_p',[(X,-.02,1.46),(X,-.02,H+.2)],.009,BIC,6)
def porta_ferr(W=.95,H=2.10):          # si posa attorno alla porta che c'è
    for s in(-1,1): box('stipite',(s*(W/2+.03),-.03,H/2+.02),(.07,.08,H+.04),SCU,.004)
    box('traverso',(0,-.03,H+.045),(W+.13,.08,.07),SCU,.004)
    for z in(.24,1.05,1.86): cyl('cerniera',(-W/2+.006,-.066,z),.0105,.13,INOX,seg=12)
    box('placca',(W/2-.075,-.012,1.02),(.045,.012,.23),INOX,.003); pipe('leva',curva([(W/2-.075,-.012,1.07),(W/2-.075,-.07,1.07),(W/2-.205,-.07,1.07)],.018,5),.0095,INOX,10); cyl('cilindro',(W/2-.075,-.020,.965),.010,.010,INOX,'Y',12)
    box('zoccolo',(0,-.010,.15),(W-.06,.006,.24),INOX,0); box('chiudi',(-W/2+.26,-.035,H-.075),(.26,.05,.065),ALG,.008,3); pipe('braccio',[(-W/2+.32,-.065,H-.075),(-W/2+.56,-.10,H-.03),(-W/2+.36,-.075,H+.04)],.006,ALG,6)
    box('soglia',(0,-.05,.006),(W,.14,.012),ALG,0)

OUT={}; PZ=dict(ring_palo=ring_palo,ring_nodo=ring_nodo,ring_capo=ring_capo,ring_tubo=ring_tubo,ring_corr=ring_corr,ring_campata=ring_campata,transenna=transenna,paraspigolo=paraspigolo,giallo=giallo,asse=asse,staffa=staffa,
    telo_a=lambda:telo(stretto(0),40,36),telo_b=lambda:telo(stretto(2.3),40,36),telo_c=lambda:telo(stretto(4.1),40,36),telo_largo=lambda:telo(largo(3,.4),60,18),telo_lungo=lambda:telo(largo(9,2.0),150,14),
    asta=asta,pomolo=pomolo,gancio=gancio,fune=fune,fune_acciaio=funeacc,occhiello=occhiello,tenditore=tenditore,portone_a=lambda:portone(3.6,3.4,6,3,5),portone_b=lambda:portone(9,6.5,10,4,9),porta_ferr=porta_ferr)
for HI in(True,False):
    for n,f in PZ.items(): piece(n); f(); count(n); bpy.context.view_layer.update(); OUT.setdefault(n,{})['hi' if HI else 'lo']=export(n+('_hi' if HI else '_lo'))
js='// --- src/graphics/Stands3DModel.js ---\n// Generato da tools/generate_stands3d.py: non modificare a mano.\nwindow.HIL_STANDS3D_MODEL = '+json.dumps({'scale':1/SC,'srgb':1,'palette':PAL,'pieces':OUT},separators=(',',':'))+';\n'
open(R+'/src/graphics/Stands3DModel.js','w',encoding='utf8',newline='\n').write(js); print('TRIANGOLI scritto',len(js)//1024,'KB',TRI)
x=0
for c in list(S.collection.children):
    for o in c.objects: o.location.x+=x
    x+=3
bpy.context.preferences.filepaths.save_version=0; bpy.ops.wm.save_as_mainfile(filepath=R+'/models/tribune.blend',compress=True)
