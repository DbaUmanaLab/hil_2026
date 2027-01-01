"""Gymnase Fernand Schwartz di Villeneuve, modellato in Blender dalle foto in due livelli di dettaglio (hi, lo).
Assi: X lungo l'elemento, -Y verso la pista, Z in alto. Nel gioco li mette src/arenas/villeneuve.js con HIL_FITTINGS.place.
  vl_trave       trave centinata in lamellare da parete a parete, con le scarpe in acciaio (X = larghezza, origine al centro, a terra)
  vl_campata     un passo di copertura: isolante blu, arcarecci, lamiera grecata ai bordi (stessa origine, Y = lunghezza)
  vl_finestra    finestrone dai profili gialli, 7,46 x 4,35 m, tre campi per cinque ordini (origine sul filo del muro, in basso)
  vl_pilastro    pilastro in lamellare fra i finestroni col pluviale bianco         vl_proiettori  staffa con tre proiettori
  vl_croce       tiranti bianchi incrociati davanti a un finestrone               vl_testata     montanti e controventi della testata
  vl_canestro    canestro a parete col tabellone rettangolare        vl_ventaglio  tabellone a ventaglio sul braccio girevole
  vl_sospeso     canestro trasparente ripiegato sotto le travi        vl_clima      climatizzatore        vl_neon  plafoniera del portico
  vl_colonna     pilastro in cemento del portico                       vl_vetrata    2 m di parete vetrata dietro le panchine
  vl_fascia      cornice della fascia pubblicitaria, un passo          vl_cavo       cavo d'acciaio che regge le reti, un passo
  vl_porta       porta gialla a due ante col cartello dell'uscita
Gruppi: m colori fissi, y lamellare, r isolante, a vetro chiaro, e luce. Le misure XW, XE, PASSO valgono anche nel modulo del palazzetto.
Uscite: src/graphics/Villeneuve3DModel.js, models/villeneuve.blend.   Uso:  blender -b --factory-startup -P tools/generate_villeneuve3d.py -- .
"""
import sys,os
_t=os.path.join(os.path.abspath(sys.argv[sys.argv.index('--')+1]),'tools'); _src=open(_t+'/generate_fittings3d.py',encoding='utf8').read(); _st=open(_t+'/generate_structures3d.py',encoding='utf8').read(); _as=open(_t+'/generate_asiago3d.py',encoding='utf8').read()
exec(_src[:_src.index('# ---------- laptop')]); exec(_src[_src.index('LUX=None'):_src.index('OUT={}')]); exec(_st[_st.index('def pipe('):_st.index('# ---------- finestra')])
OUTDIR=os.environ.get('HIL_OUT') or R
exec(_as[_as.index('def legno('):_as.index('PER=legno(')].replace('/assets/textures/asiago/legno_','/assets/textures/villeneuve/')); ALT={'y':.9}
import random
RN=random.Random(47); exec(_as[_as.index('def tav('):_as.index("BIA=M_('bianco'")].replace('/2.4','/3.0').replace('.3 if','.9 if'))
def M_(n,c,g='m',r=.5): return mat(n,c,r,g=g)
LAM=legno('lamellare','lamellare','y'); ISO=legno('isolante','isolante','r')
GIA=M_('giallo',(.80,.50,.03)); GI2=M_('giallo in ombra',(.56,.34,.02)); GOM=M_('guarnizione',(.015,.016,.017)); BIA=M_('bianco',(.72,.73,.72)); BI2=M_('bianco in ombra',(.45,.47,.48)); ACC=M_('acciaio',(.34,.36,.38)); ZIN=M_('lamiera',(.42,.44,.46)); NER=M_('nero',(.016,.017,.02)); ARA=M_('ferro arancione',(.72,.13,.02)); BLU=M_('blu',(.012,.035,.16)); CEM=M_('cemento',(.36,.34,.31)); ALB=M_('frangisole',(.55,.58,.60)); VCH=M_('vetro chiaro',(1,1,1),'a'); LUC=M_('luce',(1,.97,.88),'e'); PVC=M_('rete bianca',(.70,.70,.68))
XW,XE,PASSO=-22.0,22.2,8.01; LX=XE-XW; XC=(XW+XE)/2; HB=1.15
def yb(x): return 9.5+2.7*(1-((x)/(LX/2))**2)          # intradosso; x dal centro della sala
def strisce(n,q,m,uv):                                  # facce (lista di quadrilateri) con le coordinate immagine
    bm=bmesh.new(); l_=bm.loops.layers.uv.new('u')
    for P,U in zip(q,uv):
        f=bm.faces.new([bm.verts.new(p) for p in P])
        for l,c in zip(f.loops,U): l[l_].uv=c
    bm.normal_update(); me=bpy.data.meshes.new(n); bm.to_mesh(me); bm.free(); me.materials.append(m); o=bpy.data.objects.new(n,me); COL.objects.link(o); return o      # il verso delle facce è già quello giusto
def trave():
    n=36 if HI else 18; w=.14; q=[]; uv=[]; H=LX/2
    X=[-H+LX*i/n for i in range(n+1)]
    for a,b in zip(X,X[1:]):
        za,zb=yb(a),yb(b); u0,u1=a/3.0,b/3.0; v=HB/.9
        q.append([(a,-w,za),(b,-w,zb),(b,-w,zb+HB),(a,-w,za+HB)]); uv.append([(u0,0),(u1,0),(u1,v),(u0,v)])
        q.append([(b,w,zb),(a,w,za),(a,w,za+HB),(b,w,zb+HB)]); uv.append([(u1+.3,.03),(u0+.3,.03),(u0+.3,v+.03),(u1+.3,v+.03)])
        q.append([(a,w,za),(b,w,zb),(b,-w,zb),(a,-w,za)]); uv.append([(u0,.036),(u1,.036),(u1,.014),(u0,.014)])
    strisce('trave',q,LAM,uv)
    for s in(-1,1):
        x=s*(H-.32); z=yb(x)
        for y in(-1,1): box('scarpa',(x,y*(w+.008),z+.42),(.52,.014,.86),ACC,.003)
        box('scarpa',(x,0,z-.012),(.56,.34,.024),ACC,.003)
        if HI:
            for i in range(3):
                for k in range(2): bolt((x+(k-.5)*.28,-w-.02,z+.14+i*.28),.02,'Y')
    if HI:                                              # due nodi bullonati lungo la trave
        for x in(-7.4,7.4):
            for i in range(3): bolt((x,-w-.006,yb(x)+.2+i*.36),.022,'Y')
PX=[-19.8+i*2.2 for i in range(19)]
def campata():
    H=LX/2; n=40 if HI else 20; q=[]; uv=[]; L=PASSO/2
    X=[-H+LX*i/n for i in range(n+1)]
    for a,b in zip(X,X[1:]):
        q.append([(a,L,yb(a)+HB+.02),(b,L,yb(b)+HB+.02),(b,-L,yb(b)+HB+.02),(a,-L,yb(a)+HB+.02)]); uv.append([(L/3.0,a/3.0),(L/3.0,b/3.0),(-L/3.0,b/3.0),(-L/3.0,a/3.0)])
    strisce('isolante',q,ISO,uv)
    for x in PX:                                        # arcarecci
        t=math.atan((yb(x+.1)-yb(x-.1))/.2); M=Matrix.Rotation(-t,3,'Y'); z=yb(x)+HB-.17
        tav((x,0,z),(.11,PASSO-.28,.32),LAM,1,False,.004,M)
        if HI:
            for s in(-1,1): box('scarpetta',(x,s*(L-.20),z-.03),(.135,.10,.27),ACC,.002,1,M)
    for s in(-1,1):                                     # lamiera grecata lungo le pareti
        for i in range(10 if HI else 5):
            x=s*(H-.12-i*(.215 if HI else .43)); box('greca',(x,0,yb(x)+HB-.03),(.10 if HI else .2,PASSO,.06),ZIN,0)
    pipe('cavo',[(-3.1,L,yb(3.1)+HB-.38),(-3.1,-L,yb(3.1)+HB-.38)],.018,BI2,6); pipe('cavo',[(9.0,L,yb(9)+HB-.38),(9.0,-L,yb(9)+HB-.38)],.018,BI2,6)
def finestra():
    W,H,f,p=7.46,4.35,.10,.13
    for z in(f/2,H-f/2): box('telaio',(0,-p/2+.03,z),(W,p,f),GIA,.006)
    for s in(-1,1): box('telaio',(s*(W/2-f/2),-p/2+.03,H/2),(f,p,H-2*f),GIA,.006)
    c=(W-2*f)/3; rz=(H-2*f)/5
    for i in(1,2): box('montante',(-W/2+f+i*c,-p/2+.03,H/2),(.10,p,H-2*f),GIA,.006)
    for j in range(1,5): box('traverso',(0,-p/2+.045,f+j*rz),(W-2*f,p-.04,.055),GIA,.005)
    for i in range(3):
        x=-W/2+f+(i+.5)*c; w=c-.10
        box('vetro',(x,.02,H/2),(w,.008,H-2*f),VCH,0)
        for j in((3,) if i!=1 else (3,1)):              # ante a vasistas
            z=f+(j+.5)*rz; h=rz-.055
            for s in(-1,1): box('anta',(x+s*(w/2-.03),-.045,z),(.06,.06,h),GI2,.004); box('anta',(x,-.045,z+s*(h/2-.03)),(w-.12,.06,.06),GI2,.004)
            if HI: box('leva',(x,-.085,z-h/2+.04),(.14,.02,.02),ACC,.004)
        if HI:
            for j in range(5):
                for s in(-1,1): box('guarnizione',(x,-.008,f+(j+.5)*rz+s*(rz/2-.032)),(w,.02,.012),GOM,0)
    for j in range(15 if HI else 7): box('frangisole',(0,.16,.2+j*(H-.4)/((15 if HI else 7)-1)),(W,.05,.022),ALB,0)
    box('davanzale',(0,-.08,-.03),(W+.12,.22,.05),BI2,.006)
def pilastro(H=5.3):
    tav((0,-.02,H/2),(.42,.36,H),LAM,2,False,.01); cyl('pluviale',(.31,-.06,H/2),.055,H,BIA,'Z',14)
    if HI:
        for z in(.5,2.4,4.3): cyl('collare',(.31,-.06,z),.064,.04,ACC,'Z',14)
    box('piastra',(0,-.02,H-.03),(.5,.44,.05),ACC,.004)
def proiettori():                                       # origine sul pilastro; i fasci scendono verso la pista
    pipe('braccio',[(0,0,0),(0,-.75,.10)],.035,ACC,10); box('piastra',(0,-.01,0),(.22,.03,.3),ACC,.004); box('barra',(0,-.78,.10),(2.3,.07,.07),ACC,.006); pipe('tirante',[(0,0,-.34),(0,-.70,.08)],.02,ACC,8)
    for i in(-1,0,1):
        M=Matrix.Rotation(math.radians(-42),3,'X'); o=V((i*.86,-.92,-.06))
        def b(n,c,s,m,bv=.006): box(n,o+M@V(c),s,m,bv,1,M)
        b('corpo',(0,0,0),(.60,.17,.44),NER,.03); b('cornice',(0,-.095,0),(.64,.03,.48),ACC,.008); b('lente',(0,-.113,0),(.54,.008,.38),LUC,0); b('alimentatore',(0,.13,0),(.30,.10,.24),ACC,.01)
        if HI:
            for k in range(6): b('aletta',(-.24+k*.096,.10,0),(.012,.06,.38),ACC,0)
            for s in(-1,1): pipe('forcella',[o+M@V((s*.33,0,0)),V((i*.86+s*.30,-.80,.10))],.014,ACC,6)
def croce():
    for s in(-1,1): pipe('tirante',[(s*3.6,-.14,.1),(-s*3.6,-.14,4.3)],.03,BIA,8)
    cyl('piastra',(0,-.14,2.2),.16,.03,BIA,'Y',18)
def testata():
    h=5.0
    for i in range(1,11):
        x=XC-XC-LX/2+i*LX/11; box('montante',(x,-.09,(h+yb(x)+.9)/2),(.16,.18,yb(x)+.9-h),BIA,.008)
    for s in(-1,1):
        for a,b in((s*LX*(.5-1/11),s*LX*(.5-3/11)),(s*LX*(.5-3/11),s*LX*(.5-4/11))): pipe('controvento',[(a,-.20,h+.15),(b,-.20,yb(b)-.3)],.06,BIA,10)
        pipe('controvento',[(s*(LX/2-.3),-.20,yb(LX/2)-.2),(s*LX*(.5-1/11),-.20,h+.15)],.06,BIA,10)
def rete_(x,y,z,r=.225):
    n=12 if HI else 6
    for i in range(n):
        a=2*math.pi*i/n; b=a+2*math.pi/n
        for s in(a,b): pipe('rete',[(x+r*math.cos(a),y+r*math.sin(a),z),(x+r*.72*math.cos((a+s)/2+.13),y+r*.72*math.sin((a+s)/2+.13),z-.2),(x+r*.55*math.cos(s),y+r*.55*math.sin(s),z-.42)],.0035,PVC,4)
def ferro(x,y,z):
    n=24 if HI else 12; pipe('ferro',[(x+.225*math.cos(2*math.pi*i/n),y+.225*math.sin(2*math.pi*i/n),z) for i in range(n)],.010,ARA,8,1); box('attacco',(x,y+.30,z-.03),(.16,.14,.06),ARA,.006); rete_(x,y,z)
def quadro(y,z):
    for s in(-1,1): box('segno',(s*.27,y,z),(.05,.004,.45),NER,0); box('segno',(0,y,z+s*.2),(.59,.004,.05),NER,0)
def canestro():                                         # origine a parete, all'altezza del ferro
    box('tabellone',(0,-1.22,.40),(1.8,.05,1.05),BIA,.01); quadro(-1.248,.38)
    for s in(-1,1): box('bordo',(s*.875,-1.248,.40),(.05,.004,1.05),NER,0); box('bordo',(0,-1.248,.40+s*.5),(1.8,.004,.05),NER,0)
    ferro(0,-1.62,0)
    for s in(-1,1):
        pipe('braccio',[(s*.55,0,.75),(s*.45,-1.19,.72)],.03,ACC,8); pipe('braccio',[(s*.55,0,-.1),(s*.45,-1.19,.12)],.03,ACC,8); pipe('diagonale',[(s*.55,0,-.1),(s*.45,-1.19,.72)],.018,ACC,6); box('piastra',(s*.55,-.01,.33),(.12,.03,1.15),ACC,.004)
def ventaglio():
    bm=bmesh.new(); n=18; P=[(-.45,-.25)]+[(.90*math.sin(t),.10+.80*math.cos(t)) for t in(-1.75+3.5*i/n for i in range(n+1))]+[(.45,-.25)]
    a=[bm.verts.new((x,-1.50,z+.2)) for x,z in P]; b=[bm.verts.new((x,-1.46,z+.2)) for x,z in P]; bm.faces.new(a); bm.faces.new(b[::-1])
    for i in range(len(P)): j=(i+1)%len(P); bm.faces.new((a[j],a[i],b[i],b[j]))
    bm.normal_update(); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); obj('ventaglio',bm,BIA); quadro(-1.503,.30); ferro(0,-1.88,-.02)
    pipe('braccio',curva([(1.3,0,1.1),(1.1,-.5,1.0),(0,-1.45,.45)],.3),.055,BIA,12); pipe('braccio',curva([(1.3,0,-.9),(1.2,-.5,-.7),(0,-1.45,.2)],.3),.055,BIA,12); box('imbottitura',(1.3,-.12,-2.2),(.5,.2,2.0),BLU,.04,2); pipe('palo',[(1.3,-.06,-3.2),(1.3,-.06,1.3)],.06,BIA,12)
def sospeso():                                          # origine sotto la trave, il tabellone è ripiegato quasi orizzontale
    M=Matrix.Rotation(math.radians(68),3,'X'); o=V((0,0,-1.0))
    def b(n,c,s,m,bv=.004): box(n,o+M@V(c),s,m,bv,1,M)
    b('lastra',(0,0,0),(1.8,.015,1.05),VCH,0)
    for s in(-1,1): b('telaio',(s*.90,0,0),(.05,.05,1.1),ACC); b('telaio',(0,0,s*.525),(1.8,.05,.05),ACC); b('segno',(s*.27,-.012,-.1),(.05,.004,.45),BIA,0); b('segno',(0,-.012,-.1+s*.2),(.59,.004,.05),BIA,0)
    for s in(-1,1): pipe('asta',[o+M@V((s*.6,.03,.3)),(s*.9,.55,.05)],.025,ACC,8); pipe('asta',[o+M@V((s*.6,.03,-.4)),(s*.9,-.75,.05)],.025,ACC,8)
    c=o+M@V((0,-.38,-.38)); n=16; pipe('ferro',[c+M@V((.225*math.cos(2*math.pi*i/n),.225*math.sin(2*math.pi*i/n),0)) for i in range(n)],.010,ARA,8,1)
def clima():
    box('cassa',(0,-.28,.40),(1.15,.48,.78),BIA,.03,2); box('griglia',(0,-.525,.42),(.98,.01,.60),BI2,0)
    for i in range(11 if HI else 5): box('lamella',(0,-.535,.15+i*(.54/(10 if HI else 4))),(.96,.025,.014),BIA,0)
    for s in(-1,1): box('mensola',(s*.42,-.22,-.02),(.05,.44,.05),ACC,.004)
    pipe('tubo',[(.5,-.1,.1),(.75,-.06,.1),(.75,-.04,-.9)],.03,BIA,8)
def neon():
    box('plafoniera',(0,0,-.05),(1.56,.16,.08),BIA,.01); cyl('tubo',(0,0,-.115),.032,1.48,LUC,'X',10)
def colonna(H=4.05): box('colonna',(0,0,H/2),(.40,.40,H),CEM,.02); box('zoccolo',(0,0,.5),(.43,.43,1.0),BLU,.02)
def vetrata(W=2.0,H=2.35):
    for s in(-1,1): box('montante',(s*W/2,0,H/2),(.07,.07,H),ACC,.008); box('piastra',(s*W/2,0,.01),(.18,.18,.02),ACC,.003); cyl('tappo',(s*W/2,0,H+.02),.03,.06,ACC,'Z',12)
    for z in(.10,1.02,1.72,H-.05): box('corrente',(0,0,z),(W-.07,.05,.06 if z!=1.72 else .04),ACC if z!=1.02 else BLU,.006)
    box('lastra',(0,0,.56),(W-.07,.012,.86),VCH,0); box('lastra',(0,0,1.68),(W-.07,.012,1.26),VCH,0)
    if HI:
        for z in(.2,.9,1.2,2.2):
            for s in(-1,1): box('morsetto',(s*(W/2-.06),-.02,z),(.06,.05,.05),BI2,.006)
def fascia():
    for z in(-.03,.78): box('cornice',(0,-.05,z),(PASSO,.12,.06),ACC,.006)
    box('cassonetto',(0,.02,.375),(PASSO,.06,.75),NER,0); box('canalina',(0,-.08,.86),(PASSO,.10,.07),BI2,.006)
    if HI:
        for i in range(4): box('staffa',(-3+i*2,-.10,.82),(.04,.14,.05),ACC,.003)
def cavo():
    pipe('cavo',[(-PASSO/2,0,0),(-PASSO/4,0,-.05),(0,0,-.07),(PASSO/4,0,-.05),(PASSO/2,0,0)],.010,ACC,6)
    for i in range(16 if HI else 4): cyl('moschettone',(-PASSO/2+(i+.5)*PASSO/(16 if HI else 4),0,-.07),.02,.05,ACC,'Z',6)
VER=M_('verde uscita',(.02,.42,.16),'e'); VBU=M_('oblò',(.05,.06,.07),r=.15); GRI=M_('telaio porta',(.50,.51,.51))
def porta():                                            # due ante gialle con l'oblò, maniglione e cartello dell'uscita
    for s in(-1,1): box('stipite',(s*.97,-.02,1.08),(.07,.12,2.16),GRI,.006)
    box('stipite',(0,-.02,2.17),(2.01,.12,.07),GRI,.006); box('fessura',(0,.0,1.07),(1.87,.02,2.13),NER,0)
    for s in(-1,1):
        x=s*.466; box('anta',(x,-.03,1.07),(.915,.045,2.11),GIA,.006); box('cornice',(x+s*.05,-.056,1.58),(.30,.012,.62),GRI,.004); box('vetro',(x+s*.05,-.063,1.58),(.23,.008,.55),VBU,0)
        cyl('maniglione',(x,-.13,1.02),.018,.72,ACC,'X',12); box('zoccolo',(x,-.056,.13),(.86,.008,.22),ACC,.002)
        for k in(-1,1): box('scatola',(x+k*.37,-.09,1.02),(.05,.09,.12),NER,.01)
        if HI:
            for z in(.25,1.07,1.9): cyl('cerniera',(s*.93,-.06,z),.014,.11,ACC,'Z',10)
    box('cassetta',(0,-.05,2.46),(.52,.08,.26),BIA,.01); box('cartello',(0,-.093,2.46),(.47,.006,.21),VER,0)
    box('freccia',(.06,-.098,2.46),(.16,.004,.035),BIA,0); box('figura',(-.12,-.098,2.46),(.05,.004,.13),BIA,0)
OUT={}; GR=dict(vl_trave=700,vl_campata=700,vl_testata=700)
PZ=dict(vl_trave=trave,vl_campata=campata,vl_finestra=finestra,vl_pilastro=pilastro,vl_proiettori=proiettori,vl_croce=croce,vl_testata=testata,vl_canestro=canestro,vl_ventaglio=ventaglio,vl_sospeso=sospeso,vl_clima=clima,vl_neon=neon,vl_colonna=colonna,vl_vetrata=vetrata,vl_fascia=fascia,vl_cavo=cavo,vl_porta=porta)
for HI in(True,False):
    for n,f in PZ.items():
        SC=GR.get(n,2000); piece(n); f(); count(n); bpy.context.view_layer.update(); OUT.setdefault(n,{})['hi' if HI else 'lo']=export(n+('_hi' if HI else '_lo'))
        if n in GR: OUT[n]['s']=1/SC
js='// --- src/graphics/Villeneuve3DModel.js ---\n// Generato da tools/generate_villeneuve3d.py: non modificare a mano.\nwindow.HIL_VILLENEUVE_MODEL = '+json.dumps({'scale':1/2000,'srgb':1,'palette':PAL,'pieces':OUT},separators=(',',':'))+';\n'
os.makedirs(OUTDIR+'/src/graphics',exist_ok=True); open(OUTDIR+'/src/graphics/Villeneuve3DModel.js','w',encoding='utf8',newline='\n').write(js); print('TRIANGOLI scritto',len(js)//1024,'KB',TRI)
x=0
for c in list(S.collection.children):
    for o in c.objects: o.location.x+=x
    x+=46 if c.name.rsplit('_',1)[0] in GR else 9
os.makedirs(OUTDIR+'/models',exist_ok=True); bpy.context.preferences.filepaths.save_version=0; bpy.ops.wm.save_as_mainfile(filepath=OUTDIR+'/models/villeneuve.blend',compress=True)
