"""Palazzetto di Asiago, modellato in Blender dalle foto in due livelli di dettaglio (hi, lo).
  as_bar       vetrata verso il cielo dietro la porta, sopra la galleria, 6,2 x 1,85 m: quattro campate con il sopraluce (origine a parete, in basso al centro)
Lato panchine: sotto la parete in perline, sopra il bar. Moduli da 3,5 m, origine a terra sul filo della parete:
  as_parete    perline con la finestra a due luci           as_parete_p  lo stesso con la porta dello spogliatoio (as_parete_ps specchiato)
  as_doghe     parete a doghe verticali, 4,6 m              as_doghe_alte  solo la metà alta
  as_compensato  due pannelli di compensato bullonati sopra le perline       as_fianco  risvolto della parete, 1,1 m
  as_corridoio corridoio illuminato dietro le finestre      as_soppalco  trave di facciata, travetti, tavolato e vetrata del bar
  as_panca     panchina in legno, 3,9 m                     as_porta     porta verde      as_porta_g  porta grigia
  as_colonna   colonna bianca col piede rosso               as_acciaio   trave bianca in acciaio sotto il soffitto coi tubi, 5 m
  as_tubo      paracolpi bianco in testa ai vetri
Bar: as_tavolo, as_sedia, as_sgabello, as_banco (6 m), as_scaffale (6 m, bottiglie), as_lampada, as_treppiede
Assi: X lungo l'elemento, -Y verso la pista, Z in alto. Nel gioco li mette src/arenas/asiago.js con HIL_FITTINGS.place.
Uscite: src/graphics/Asiago3DModel.js, models/asiago.blend.
Gruppi: k verde dei telai, m colori fissi, e luce, v vetro scuro, a vetro chiaro; legni con le immagini di tools/generate_asiago_materials.py:
w perline, z doghe, q compensato, y travi.
Uso:  blender -b --factory-startup -P tools/generate_asiago3d.py -- .
"""
import sys,os
_t=os.path.join(os.path.abspath(sys.argv[sys.argv.index('--')+1]),'tools'); _src=open(_t+'/generate_fittings3d.py',encoding='utf8').read(); _st=open(_t+'/generate_structures3d.py',encoding='utf8').read()
exec(_src[:_src.index('# ---------- laptop')]); exec(_src[_src.index('LUX=None'):_src.index('OUT={}')]); exec(_st[_st.index('def pipe('):_st.index('# ---------- finestra')])
SC=2000; OUTDIR=os.environ.get('HIL_OUT') or R
def M_(n,c,g='m',r=.5): return mat(n,c,r,g=g)
K=M_('verde',(1,1,1),'k'); K2=M_('verde in ombra',(.66,.68,.66),'k'); GOM=M_('guarnizione',(.015,.016,.017)); INX=M_('inox',(.62,.63,.65)); PIE=M_('davanzale',(.56,.54,.50)); IMB=M_('imbotte',(.70,.69,.66))

def telaio(W,H,TZ,apri):          # TZ quota della traversa; apri: ante basse a vasistas
    f=.085; n=4; p=.12
    for z in(f/2,H-f/2): box('telaio',(0,-p/2+.03,z),(W,p,f),K,.008)
    for s in(-1,1): box('telaio',(s*(W/2-f/2),-p/2+.03,H/2),(f,p,H-2*f),K,.008)
    c=(W-2*f)/n
    for i in range(1,n): box('montante',(-W/2+f+i*c,-p/2+.03,H/2),(.075,p-.01,H-2*f),K,.008)
    box('traversa',(0,-p/2+.034,TZ),(W-2*f,p-.02,.07),K,.006)
    for i in range(n):
        x=-W/2+f+(i+.5)*c; w=c-.075
        for z0,z1,a in((f,TZ-.035,apri),(TZ+.035,H-f,not apri)):
            h=z1-z0; zc=(z0+z1)/2; b=.045 if a else .018; m=K2 if a else GOM; y=-.042 if a else -.02
            for s in(-1,1):
                box('anta',(x+s*(w/2-b/2),y,zc),(b,.05 if a else .03,h),m,.004 if a else 0); box('anta',(x,y,zc+s*(h/2-b/2)),(w-2*b,.05 if a else .03,b),m,.004 if a else 0)
            if HI and a:
                for s in(-1,1):
                    box('gomma',(x+s*(w/2-b-.005),-.03,zc),(.01,.03,h-2*b),GOM,0); box('gomma',(x,-.03,zc+s*(h/2-b-.005)),(w-2*b,.03,.01),GOM,0)
                zm=z1-.03 if apri else z0+.03
                box('piastrina',(x,-.072,zm),(.09,.012,.03),INX,.003); box('leva',(x+.03,-.088,zm),(.11,.014,.018),INX,.004)
                for s in(-1,1): cyl('cerniera',(x+s*w*.33,-.075,z0+.01 if apri else z1-.01),.011,.07,INX,'X',10)
    box('davanzale',(0,-.09,-.03),(W+.16,.24,.05),PIE,.008)
def bar():
    telaio(6.2,1.85,1.27,False)
    for s in(-1,1): box('imbotte',(s*3.11,.10,.925),(.02,.18,1.85),IMB,0)
    box('imbotte',(0,.10,1.86),(6.24,.18,.02),IMB,0); box('imbotte',(0,.10,-.01),(6.24,.18,.02),IMB,0)

# ---------------------------------------------------------------- legno con le sue immagini
def legno(n,f,g):
    x=mat(n,(1,1,1),.62,g=g); t=x.node_tree; b=t.nodes['Principled BSDF']; u=t.nodes.new('ShaderNodeUVMap'); u.uv_map='u'
    def im(suf,cs):
        p=OUTDIR+'/assets/textures/asiago/legno_'+f+suf+'.jpg'; i=t.nodes.new('ShaderNodeTexImage'); t.links.new(u.outputs[0],i.inputs[0])
        if os.path.exists(p): i.image=bpy.data.images.load(p,check_existing=True); i.image.colorspace_settings.name=cs
        return i.outputs[0]
    t.links.new(im('','sRGB'),b.inputs['Base Color']); nm=t.nodes.new('ShaderNodeNormalMap'); nm.uv_map='u'; t.links.new(im('_n','Non-Color'),nm.inputs['Color']); t.links.new(nm.outputs[0],b.inputs['Normal']); return x
def ombra(m,n,k): x=m.copy(); x.name=n; x['i']=len(PAL); PAL.append([k,k,k]); x['g']=m['g']; return x
PER=legno('perline','perline','w'); DOG=legno('doghe','doghe','z'); COM=legno('compensato','compensato','q'); TRA=legno('trave','trave','y')
PE2=ombra(PER,'perline in ombra',.55); TR2=ombra(TRA,'travetti',.78); TR3=ombra(TRA,'trave scura',.42)
ALT={'w':1.2,'z':1.2,'q':1.2,'y':.6}
import random
RN=random.Random(47)
def tav(c,s,m,ax=0,muro=False,bev=.004,M=None,off=0.):     # legno: venature lungo l'asse ax; muro: le tavole seguono la parete, altrimenti un pezzo solo
    H=ALT[m['g']]; bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,vec=s,verts=bm.verts)
    if bev and HI: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=min(bev,min(s)*.4),segments=1,affect='EDGES')
    bm.normal_update(); uv=bm.loops.layers.uv.new('u'); o=RN.random(); pz=.3 if m['g']=='y' else H; k=RN.randrange(2)
    for f in bm.faces:
        n=[abs(x) for x in f.normal]; a=n.index(max(n)); T_=[i for i in range(3) if i!=a]
        for l in f.loops:
            p=l.vert.co
            if muro: u=(p[ax]+c[ax])/2.4+off; w=[i for i in range(3) if i not in(ax,1)][0]; v=(p[w]+c[w])/H+(p[1]*.02 if a!=1 else 0)
            elif a==ax: u=o+p[T_[0]]*.05; v=(k+.5)*pz/H+p[T_[1]]/H*.6
            else:
                w=[i for i in T_ if i!=ax][0]; q=min(1,pz*.94/s[w]); u=o+p[ax]/2.4; v=(k+.5)*pz/H+p[w]*q/H
            l[uv].uv=(u,v)
    if M: bmesh.ops.transform(bm,matrix=M.to_4x4(),verts=bm.verts)
    bmesh.ops.translate(bm,vec=c,verts=bm.verts); return obj('legno',bm,m)
BIA=M_('bianco',(.74,.75,.74)); BI2=M_('bianco in ombra',(.50,.52,.53)); ROS=M_('rosso',(.60,.03,.03)); GRP=M_('porta grigia',(.60,.60,.58)); GR2=M_('telaio grigio',(.33,.34,.35)); VEP=M_('porta verde',(.016,.10,.06)); NER=M_('nero',(.014,.014,.016)); CRO=M_('cromo',(.58,.60,.62),r=.25)
MON=M_('montante vetro',(.10,.11,.12)); BUI=M_('buio',(.02,.019,.018)); TUB=M_('neon',(1,.93,.78),'e'); CAL=M_('lampada',(1,.80,.50),'e'); VSC=M_('vetro scuro',(1,1,1),'v'); VCH=M_('vetro chiaro',(1,1,1),'a')
GRA=M_('piano in granito',(.075,.07,.068)); CAV=M_('cavo',(.05,.10,.42)); CBI=M_('carta',(.80,.80,.77)); BOT=[M_('bottiglia %d'%i,c,r=.2) for i,c in enumerate(((.02,.10,.03),(.30,.09,.015),(.55,.50,.38),(.03,.05,.16),(.42,.02,.02),(.60,.36,.05)))]
W_=3.5; HP=2.5
def foro(x0,x1,z0,z1,H=HP):                          # parete di perline attorno a un'apertura
    t=.045; y=t/2
    for a,b,c,d in((-W_/2,x0,0,H),(x1,W_/2,0,H),(x0,x1,0,z0),(x0,x1,z1,H)):
        if b-a>.01 and d-c>.01: tav(((a+b)/2,y,(c+d)/2),(b-a,t,d-c),PER,0,True,0)
def fin(x,z0,z1,w):                                   # due ante dal telaio chiaro
    f=.065; zc=(z0+z1)/2; h=z1-z0
    for s in(-1,1): tav((x+s*(w/2+f/2-.01),-.012,zc),(f,.075,h+2*f-.02),TRA,2)
    for z in(z0-f/2+.01,z1+f/2-.01): tav((x,-.014,z),(w+2*f,.08,f),TRA,0)
    tav((x,-.004,zc),(.11,.05,h),TRA,2)
    for s in(-1,1):
        c=x+s*(w/4+.02); q=w/2-.06; box('vetro',(c,.022,zc),(q,.006,h),VSC,0)
        if HI:
            for e in(-1,1): box('guarnizione',(c+e*(q/2-.006),.014,zc),(.012,.012,h),GOM,0); box('guarnizione',(c,.014,zc+e*(h/2-.006)),(q,.012,.012),GOM,0)
def finiture():
    tav((-W_/2,-.02,HP/2),(.09,.05,HP),TRA,2); tav((0,-.022,HP-.05),(W_,.055,.10),TRA,0); tav((0,-.012,.06),(W_,.03,.12),TR2,0)
    if HI:
        for z in(.45,1.1,1.75,2.25):
            for s in(-1,1): bolt((-W_/2+s*.03,-.047,z),.006,'Y')
def parete(): foro(-.85,.85,1.56,2.10); fin(0,1.56,2.10,1.7); finiture()
def anta(x,m,num=0,H=2.06,w=.92):
    for s in(-1,1): box('stipite',(x+s*(w/2+.03),-.015,H/2),(.06,.10,H),GR2,.006)
    box('stipite',(x,-.015,H+.03),(w+.12,.10,.06),GR2,.006); box('anta',(x,.0,H/2),(w,.045,H-.01),m,.004)
    box('placca',(x+w*.40,-.026,1.02),(.045,.008,.20),CRO,.002); pipe('maniglia',[(x+w*.40,-.03,1.05),(x+w*.40,-.075,1.05),(x+w*.40-.11,-.075,1.05)],.009,CRO,8)
    if HI:
        for z in(.25,1.05,1.85): cyl('cerniera',(x-w/2-.005,-.03,z),.010,.10,CRO,'Z',10)
def parete_p(s=1): foro(*((-1.52,-.48) if s>0 else (.48,1.52)),0,2.10); foro2(s); anta(-1.0*s,GRP); finiture()
def parete_ps(): parete_p(-1)
def foro2(s):                                          # finestra piccola accanto alla porta: applicata sulla parete
    fin(.72*s,1.58,2.10,1.25); box('fondo',(.72*s,-.001,1.84),(1.24,.004,.52),BUI,0)
    if HI: box('avviso',(-.18*s,-.004,1.50),(.21,.004,.297),CBI,0)
def doghe(z0=0,H=4.6):                                # doghe verticali
    tav((0,.0225,(z0+H)/2),(W_,.045,H-z0),DOG,2,True,0); tav((0,-.014,H-.05),(W_,.05,.10),TRA,0)
    for s in(-1,1): tav((s*(W_/2-.03),-.014,(z0+H)/2),(.06,.05,H-z0),TRA,2)
    if z0: tav((0,-.014,z0+.06),(W_,.055,.12),TRA,0)
def doghe_alte(): doghe(HP)
def compensato():
    for i,(a,b,h) in enumerate(((-W_/2,-.02,4.48),(0,W_/2-.01,4.62))):
        for z0,z1 in((HP,HP+1.2),(HP+1.205,h)): 
            b1=b
            if i==0 and z1>4 : tav((a+.17,.008,z1+.0),(.30,.02,.28),COM,0,True,0)            # un ritaglio in più
            tav(((a+b1)/2,.0,(z0+z1)/2),(b1-a,.024,z1-z0),COM,0,True,0,off=i*.37+(.21 if z0>HP else 0)+z0/2.4)
        if HI:
            for z in(HP+.10,HP+1.10,h-.12):
                for k in(.08,.5,.92): bolt((a+(b-a)*k,-.016,z),.011,'Y')
    for x in(-W_/2,0): tav((x,.06,3.75),(.09,.09,2.6),TR2,2)
def fianco(): tav((0,.55,HP/2),(.045,1.1,HP),PER,1,False,0); tav((0,-.02,HP/2),(.10,.06,HP),TRA,2)
def corridoio():
    tav((0,1.66,1.25),(W_,.04,2.5),PE2,0,True,0); box('pavimento',(0,.85,.005),(W_,1.65,.01),GR2,0)
    box('plafoniera',(0,1.60,2.03),(1.52,.05,.11),BIA,.004); cyl('neon',(0,1.55,2.03),.026,1.46,TUB,'X',8)
    if HI:                                            # rete dietro il vetro
        for i in range(12): cyl('filo',(-.85+i*.155,.10,1.83),.003,.56,GR2,'Z',5)
        for i in range(4): cyl('filo',(0,.10,1.63+i*.14),.003,1.7,GR2,'X',5)
YF=-2.3; ZB,ZT=2.42,2.94
def soppalco():
    for z in(ZB+.13,ZB+.39): tav((0,YF+.08,z),(W_-.004,.16,.257),TRA,0,False,.008)
    n=6
    for i in range(n):
        x=-W_/2+(i+.5)*W_/n; tav((x,-.1,2.66),(.09,4.25,.19),TR2,1,False,.005)
    tav((0,-.1,2.775),(W_,4.4,.035),PE2,0,False,0); tav((0,-.1,2.895),(W_,4.4,.09),TR2,0,False,0)
    pipe('canalina',[(-W_/2,YF+.24,2.50),(W_/2,YF+.24,2.50)],.018,GR2,8)
    box('guida',(0,YF+.05,ZT+.02),(W_,.06,.04),MON,.004); box('guida',(0,YF+.05,4.44),(W_,.06,.05),MON,.004)
    for i in range(2):
        x=-W_/2+i*W_/2; box('montante',(x,YF+.05,3.69),(.045,.05,1.48),MON,.004); box('vetro',(x+W_/4,YF+.05,3.69),(W_/2-.05,.012,1.46),VCH,0)
    if HI:
        for i in range(2):
            x=-W_/2+i*W_/2+.5; pipe('cavo',[(x,YF+.10,ZT+.03),(x+.18,YF+.22,ZT+.06),(x+.5,YF+.16,ZT+.03),(x+.8,YF+.25,ZT+.03)],.008,(CAV,CBI)[i],5)
        for s in(-1,1): bolt((s*(W_/2-.09),YF-.004,ZB+.13),.014,'Y'); bolt((s*(W_/2-.09),YF-.004,ZB+.39),.014,'Y')
def panca(L=3.9):
    z=.57
    for i in range(3): tav((0,-.22+i*.22,z-.025),(L-.012,.205,.05),TRA,0,False,.010)
    for x in(-L/2+.3,0,L/2-.3):
        tav((x,0,z-.095),(.09,.62,.09),TR2,1)
        for y in(-.23,.23): tav((x,y,(z-.14+.12)/2),(.09,.09,z-.14-.12),TR2,2)
    for h in(.92,1.14): tav((0,.50,h),(L-.01,.035,.16),TRA,0,False,.008)        # schienale sulla parete
    tav((0,.55,1.72),(L-.01,.03,.14),TRA,0,False,.006)
    n=8 if HI else 4
    for i in range(n): x=-L/2+(i+.5)*L/n; pipe('gancio',[(x,.53,1.74),(x,.45,1.72),(x,.43,1.77)],.007,NER,6)
def porta(): anta(0,VEP)
def porta_g(): anta(0,GRP)
def colonna():
    box('colonna',(0,0,2.6),(.42,.42,5.2),BIA,.012); box('piede',(0,0,.55),(.43,.43,1.1),ROS,.012)
def acciaio(L=5.0):
    z=4.575; h=.23
    for s in(-1,1): box('ala',(0,0,z+s*(h/2-.011)),(L,.20,.022),BIA,0)
    box('anima',(0,0,z),(L,.014,h-.04),BI2,0)
    for x in(-1.25,1.25): box('costola',(x,0,z),(.014,.18,h-.04),BIA,0); box('staffa',(x+.3,-.05,z+.14),(.16,.10,.06),BI2,.004)
    pipe('tubo',[(-L/2,-.30,4.62),(L/2,-.30,4.62)],.035,BIA,10); pipe('tubo',[(-L/2,-.16,4.42),(L/2,-.16,4.42)],.018,BI2,8)
    if HI:
        for x in(-2,-.7,.7,2): cyl('collare',(x,-.30,4.62),.042,.03,GR2,'X',12); pipe('pendino',[(x,-.30,4.66),(x,-.30,5.19)],.006,GR2,5); cyl('collare',(x,-.16,4.42),.024,.02,GR2,'X',10)
def tubo(): cyl('paracolpi',(0,0,.52),.062,1.04,BIA,'Z',20,bev=.01); cyl('montante',(0,0,.53),.03,1.10,GR2,'Z',10)
def tavolo():
    cyl('piano',(0,0,.735),.36,.03,TR_,'Z',28,bev=.006); cyl('gambo',(0,0,.37),.03,.72,NER,'Z',12); cyl('base',(0,0,.015),.22,.03,NER,'Z',24,bev=.008)
    for x,y,m in((.12,.08,BOT[5]),(-.14,-.05,BOT[5]),(.02,-.18,BOT[2])): cyl('bicchiere',(x,y,.81),.032,.12,m,'Z',12)
TR_=M_('piano del tavolo',(.34,.17,.065))
def sedia():
    box('seduta',(0,0,.45),(.44,.42,.04),NER,.015,2); box('schienale',(0,.21,.76),(.42,.03,.30),NER,.012,2,Matrix.Rotation(-.14,3,'X'))
    for s in(-1,1): pipe('telaio',[(s*.21,-.20,0),(s*.20,-.18,.43),(s*.20,.16,.43),(s*.21,.24,.92)],.011,CRO,8); pipe('gamba',[(s*.20,.12,.43),(s*.21,.22,0)],.011,CRO,8)
def sgabello():
    cyl('seduta',(0,0,.76),.17,.05,NER,'Z',24,bev=.012); cyl('gambo',(0,0,.38),.025,.74,CRO,'Z',12); cyl('base',(0,0,.012),.20,.024,CRO,'Z',24); cyl('poggiapiedi',(0,0,.28),.14,.02,CRO,'Z',20)
def banco(L=6.0):
    tav((0,0,.52),(L,.55,1.04),DOG,2,True,.0); box('piano',(0,-.04,1.07),(L+.1,.72,.05),GRA,.012,2); box('zoccolo',(0,-.28,.06),(L,.02,.12),NER,0); pipe('poggiapiedi',[(-L/2,-.42,.22),(L/2,-.42,.22)],.02,CRO,10)
    box('spina',(-1.4,0,1.22),(.10,.10,.26),CRO,.01); box('spina',(-1.4,0,1.38),(.42,.11,.09),CRO,.02,2)
    for i in(-1,0,1): pipe('rubinetto',[(-1.4+i*.13,-.05,1.37),(-1.4+i*.13,-.13,1.36),(-1.4+i*.13,-.13,1.30)],.010,CRO,8); pipe('leva',[(-1.4+i*.13,-.05,1.43),(-1.4+i*.13,-.07,1.56)],.013,BOT[(0,4,5)[i+1]],8)
    box('macchina caffè',(1.5,.02,1.32),(.72,.46,.42),CRO,.03,2); box('griglia',(1.5,-.2,1.14),(.66,.16,.04),NER,.004); box('fascia',(1.5,-.214,1.42),(.66,.01,.12),ROS,0)
    for i in range(6): cyl('tazza',(1.24+i*.10,0,1.56),.032,.05,BIA,'Z',12)
    for i in range(7): cyl('bicchiere',(-.5+i*.11,.12,1.16),.03,.13,CRO,'Z',10)
def scaffale(L=6.0):
    tav((0,.17,1.05),(L,.03,2.1),DOG,2,True,0)
    for z in(.9,1.28,1.66,2.04): tav((0,0,z),(L,.30,.035),TRA,0,False,.004)
    for x in(-L/2,-L/6,L/6,L/2): tav((x,0,1.05),(.04,.30,2.1),TRA,2,False,.004)
    box('mobile',(0,0,.45),(L,.34,.88),NER,.006); r=random.Random(5); n=34 if HI else 17
    for z in(.918,1.298,1.678):
        for i in range(n):
            x=-L/2+.12+i*(L-.24)/(n-1)
            if min(abs(x-q) for q in(-L/6,L/6))<.06 or r.random()<.10: continue
            h=r.uniform(.20,.30); m=r.choice(BOT)
            if HI: lathe('bottiglia',(x,r.uniform(-.05,.04),z),[(0,0),(.034,0),(.036,h*.55),(.030,h*.68),(.012,h*.80),(.012,h)],m,8)
            else: box('bottiglia',(x,0,z+h*.42),(.06,.06,h*.84),m,0)
def lampada():
    cyl('filo',(0,0,-.30),.005,.60,NER,'Z',5); lathe('campana',(0,0,-.84),[(.03,.26),(.05,.24),(.07,.16),(.17,.03),(.18,0),(.165,.01),(.06,.15),(.03,.20)],NER,22); lathe('bulbo',(0,0,-.83),[(0,0),(.04,.015),(.055,.06),(.03,.12),(0,.14)],CAL,12)
def treppiede():
    for i in range(3): a=math.radians(90+120*i); pipe('gamba',[(0,0,1.22),(.42*math.cos(a),.42*math.sin(a),0)],.016,NER,8)
    cyl('colonna',(0,0,1.28),.022,.24,CRO,'Z',10); box('testa',(0,0,1.43),(.09,.12,.07),NER,.01); pipe('manico',[(.03,.05,1.43),(.06,.38,1.34)],.010,NER,8)
    box('telecamera',(0,0,1.56),(.11,.30,.13),NER,.015,2); cyl('obiettivo',(0,-.22,1.56),.045,.16,NER,'Y',20); cyl('lente',(0,-.302,1.56),.034,.004,BOT[3],'Y',16); box('monitor',(.11,.06,1.60),(.10,.012,.07),NER,.003)
import random
OUT={}; PZ=dict(as_bar=bar,as_parete=parete,as_parete_p=parete_p,as_parete_ps=parete_ps,as_doghe=doghe,as_doghe_alte=doghe_alte,as_compensato=compensato,as_fianco=fianco,as_corridoio=corridoio,as_soppalco=soppalco,as_panca=panca,as_porta=porta,as_porta_g=porta_g,as_colonna=colonna,as_acciaio=acciaio,as_tubo=tubo,as_tavolo=tavolo,as_sedia=sedia,as_sgabello=sgabello,as_banco=banco,as_scaffale=scaffale,as_lampada=lampada,as_treppiede=treppiede)
for HI in(True,False):
    for n,f in PZ.items(): piece(n); f(); count(n); bpy.context.view_layer.update(); OUT.setdefault(n,{})['hi' if HI else 'lo']=export(n+('_hi' if HI else '_lo'))
js='// --- src/graphics/Asiago3DModel.js ---\n// Generato da tools/generate_asiago3d.py: non modificare a mano.\nwindow.HIL_ASIAGO_MODEL = '+json.dumps({'scale':1/SC,'srgb':1,'palette':PAL,'pieces':OUT},separators=(',',':'))+';\n'
os.makedirs(OUTDIR+'/src/graphics',exist_ok=True); open(OUTDIR+'/src/graphics/Asiago3DModel.js','w',encoding='utf8',newline='\n').write(js); print('TRIANGOLI scritto',len(js)//1024,'KB',TRI)
x=0
for c in list(S.collection.children):
    for o in c.objects: o.location.x+=x
    x+=8
bpy.context.preferences.filepaths.save_version=0; bpy.ops.wm.save_as_mainfile(filepath=OUTDIR+'/models/asiago.blend',compress=True)
