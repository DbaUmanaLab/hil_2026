"""Dotazioni di tutti i palazzetti, modellate in Blender in due livelli di dettaglio (hi, lo):
  estintore, estintore_terra   a parete col cartello sopra, e su piantana
  soccorso                     piantana col cartello DAE/AED, la teca del defibrillatore e la cassetta del pronto soccorso
  cassa, cassa_staffa          cassa acustica (origine nello snodo) e braccio che la regge

Nel gioco li mette src/graphics/Equipment3D.js. Uscite: src/graphics/Equipment3DModel.js, models/dotazioni.blend.
Cartelli: gruppo 'q', assets/textures/common/safety_signs.jpg (tools/generate_safety_signs.py). Tutto guarda verso +X.
Uso:  blender -b --factory-startup -P tools/generate_equipment3d.py -- .
"""
import sys,os
_t=os.path.join(os.path.abspath(sys.argv[sys.argv.index('--')+1]),'tools'); _src=open(_t+'/generate_fittings3d.py',encoding='utf8').read(); _st=open(_t+'/generate_structures3d.py',encoding='utf8').read()
exec(_src[:_src.index('# ---------- laptop')]); exec(_src[_src.index('LUX=None'):_src.index('OUT={}')]); exec(_st[_st.index('from mathutils import noise'):_st.index('# ---------- finestra')])
LAT=[g_('lattina%d'%i,c,'m',.3,.3) for i,c in enumerate(((.55,.02,.03),(.75,.33,.02),(.05,.16,.42),(.10,.32,.10),(.72,.72,.70)))]
CER=g_('ceramica',(.86,.85,.82),'m',.2); INX=g_('acciaio',(.60,.61,.62),'m',.25,.6)
RX=lambda a: Matrix.Rotation(a,4,'X')
# ---------- sicurezza: visti da +X; origine a terra sul filo della parete
ATL=dict(aed=(800,0,224,224),dae=(0,0,384,512),est=(400,0,384,384),ps=(0,528,384,480),eti=(400,528,600,400))
ROE=g_('rosso estintore',(.50,.012,.016),'m',.3); GRG=g_('grigio',(.34,.355,.37),'m',.45); BIAN=g_('bianco verniciato',(.80,.81,.79),'m',.4); ALM=g_('alluminio',(.52,.54,.56),'m',.35); GAL=g_('spina',(.70,.45,.02),'m'); GMM=g_('gomma nera',(.016,.016,.018),'g'); FOG=mat('foglio',(1,1,1),.45,0,g='q')
def cartello(tile,x,y,z,w,h,spes=.004,m=None):       # lastra con l'immagine davanti
    a,b,c,d=ATL[tile]
    if spes: box('lastra',(x-spes/2-.0005,y,z),(spes,w,h),m or BIAN,0)
    bm=bmesh.new(); uv=bm.loops.layers.uv.new('u'); q=[(-1,-1),(1,-1),(1,1),(-1,1)]; f=bm.faces.new([bm.verts.new((x,y+s*w/2,z+t*h/2)) for s,t in q])
    for l,(s,t) in zip(f.loops,q): l[uv].uv=((a+c*(.5+.498*s))/1024,1-(b+d*(.5-.498*t))/1024)
    me=bpy.data.meshes.new('cartello'); bm.to_mesh(me); bm.free(); me.materials.append(FOG); COL.objects.link(bpy.data.objects.new('cartello',me))
def bombola(x,y,z):          # estintore a polvere da 6 kg, base in z
    r=.080; lathe('bombola',(x,y,z),[(.070,0),(.076,.0),(.077,.022),(r,.028),(r,.375),(.076,.402),(.062,.427),(.040,.443),(.024,.448),(.024,.462),(.0001,.462)] if HI else [(r,0),(r,.38),(.03,.45),(.0001,.45)],ROE,28,50)
    n=16 if HI else 4; a,b,c,d=ATL['eti']; bm=bmesh.new(); uv=bm.loops.layers.uv.new('u'); R_=r+.0012; A_=1.12; pr=None      # etichetta avvolta sul davanti
    for i in range(n+1):
        t=i/n; g=-A_+2*A_*t; p=[bm.verts.new((x+R_*math.cos(g),y+R_*math.sin(g),z+h)) for h in(.115,.235)]
        if pr:
            f=bm.faces.new((pr[0],p[0],p[1],pr[1]))
            for l,(tt,v) in zip(f.loops,((t-1/n,0),(t,0),(t,1),(t-1/n,1))): l[uv].uv=((a+c*(.004+.992*tt))/1024,1-(b+d*(1-(.004+.992*v)))/1024)
        pr=p
    me=bpy.data.meshes.new('etichetta'); bm.to_mesh(me); bm.free(); me.materials.append(FOG); me.shade_smooth(); COL.objects.link(bpy.data.objects.new('etichetta',me))
    k=z+.462; cyl('ghiera',(x,y,k+.010),.027,.024,ALM,seg=16); box('valvola',(x,y,k+.040),(.036,.032,.044),ALM,.005,2)
    if HI:
        cyl('manometro',(x+.026,y,k+.036),.0155,.016,ALM,'X',16); cyl('quadrante',(x+.0345,y,k+.036),.0125,.001,CER,'X',14); box('settore',(x+.0353,y+.002,k+.040),(.0006,.010,.006),LAT[3],0)
        pipe('spina',[(x+.004,y-.026,k+.066),(x+.004,y+.030,k+.066)],.0022,GAL,6); pipe('anello',[(x+.004,y+.030+.014-.014*math.cos(t),k+.066+.014*math.sin(t)) for t in(i*math.pi/5 for i in range(10))],.0018,GAL,5,1)
    for z_,l,t in((.040,.150,-4),(.064,.165,11)):         # maniglia e leva: sporgono di lato, verso -Y
        box('leva',(x,y-l/2+.022,k+z_+math.sin(math.radians(t))*l/2*.8),(.026,l,.007),NERO if t<0 else ROE,.002,1,RX(math.radians(-t)).to_3x3())
    pipe('manichetta',curva([(x,y+.018,k+.040),(x+.004,y+.070,k+.052),(x+.010,y+.116,k-.02),(x+.012,y+.102,k-.20),(x+.012,y+.094,k-.30)],.06,6),.0095,GMM,10)
    lathe('cono',(x+.012,y+.093,k-.385),[(.021,0),(.016,.05),(.011,.09),(.0001,.092)],GMM,12)
    if HI: box('reggi',(x+.010,y+.088,k-.255),(.016,.022,.012),NERO,.002)
def estintore():             # appeso alla parete, col cartello sopra
    piece('estintore'); z=.62; x=.112; bombola(x,0,z); box('piastra',(.004,0,z+.40),(.008,.05,.22),ALM,.002); box('gancio',(.045,0,z+.475),(.09,.022,.006),ALM,.001)
    box('sella',(.018,0,z+.07),(.03,.06,.03),ALM,.003)
    if HI:
        for dz in(.32,.48): bolt((.008,0,z+dz),.005,'X')
    cartello('est',.012,0,1.72,.30,.30,.003); count('estintore')
def estintore_terra():       # su piantana, dove non c'è una parete vicina
    piece('estintore_terra'); lathe('base',(0,0,0),[(.19,0),(.19,.012),(.182,.022),(.05,.030),(.0001,.030)],ROE,32); pipe('asta',[(-.095,0,.02),(-.095,0,1.62)],.0125,ALM,12); lathe('appoggio',(0,0,.03),[(.088,0),(.088,.014),(.084,.014),(.084,.004),(.0001,.004)],NERO,24)
    bombola(0,0,.036); box('fascetta',(-.055,0,.30),(.07,.05,.02),NERO,.003); cartello('est',-.076,0,1.60,.30,.30,.004); 
    if HI:
        for dz in(-.10,.10): box('morsetto',(-.092,0,1.60+dz),(.030,.05,.022),ALM,.003)
    count('estintore_terra')
GIAL=g_('giallo apparecchio',(.72,.50,.02),'m',.4); ARA=g_('arancio',(.75,.16,.01),'m',.4); VED=g_('verde',(.0,.22,.07),'m',.4); LEDV=g_('spia verde',(.10,.95,.30),'e'); CLR=g_('sportello trasparente',(1,1,1),'a')
def soccorso():              # piantana: cartello DAE/AED, teca col defibrillatore, cassetta del pronto soccorso
    piece('soccorso'); prism('base',rr(.40,.46,.05,5),.012,GRG,(0,0,0),.003)
    for s in(-1,1): pipe('asta',[(-.05,s*.13,.012),(-.05,s*.13,2.07)],.0145,ALM,12); (cyl('tappo',(-.05,s*.13,2.072),.017,.012,NERO,seg=12), cyl('flangia',(-.05,s*.13,.018),.032,.014,ALM,seg=16)) if HI else 0
    for z in(.22,.55,1.20): pipe('traverso',[(-.05,-.13,z),(-.05,.13,z)],.010,ALM,8)
    # cassetta di lamiera bianca, sportello appena staccato, serratura e cerniere
    x,z,w,h,dp=.028,.68,.36,.45,.13; box('cassetta',(x,0,z),(dp,w,h),BIAN,.012,2); box('fessura',(x+dp/2+.0015,0,z),(.003,w-.012,h-.012),GRG,0); box('sportello',(x+dp/2+.010,0,z),(.016,w,h),BIAN,.006,2); cartello('ps',x+dp/2+.0186,0,z,w-.03,h-.0375,0)
    cyl('serratura',(x+dp/2+.022,w/2-.030,z-.16),.011,.008,INX,'X',14); box('maniglia',(x+dp/2+.026,w/2-.028,z-.02),(.016,.016,.09),GRG,.005,2)
    if HI:
        for dz in(-.15,.15): cyl('cerniera',(x+dp/2+.004,-w/2-.004,z+dz),.007,.06,INX,seg=10)
    # teca: guscio bianco aperto davanti, fondo verde, sportello trasparente con la cornice e la maniglia
    z,w,h,dp=1.19,.38,.42,.19; x0=-.035; xf=x0+dp; t=.014
    box('fondo',(x0+.006,0,z),(.012,w,h),BIAN,0); box('fodera',(x0+.0135,0,z),(.003,w-.03,h-.03),VED,0)
    for s in(-1,1): box('fianco',(x0+dp/2,s*(w/2-t/2),z),(dp,t,h),BIAN,.003); box('cielo',(x0+dp/2,0,z+s*(h/2-t/2)),(dp,w,t),BIAN,.003)
    for s in(-1,1): box('cornice',(xf+.008,s*(w/2-.017),z),(.016,.034,h),VED,.004); box('cornice',(xf+.008,0,z+s*(h/2-.017)),(.016,w-.06,.034),VED,.004)
    box('lastra',(xf+.006,0,z),(.004,w-.06,h-.06),CLR,0); box('maniglia',(xf+.026,w/2-.017,z),(.020,.016,.10),NERO,.005,2)
    if HI:
        for dz in(-.14,.14): cyl('cerniera',(xf+.004,-w/2-.004,z+dz),.007,.055,INX,seg=10)
    box('spia',(xf+.017,-w/2+.035,z+h/2-.017),(.003,.014,.010),LEDV,0)
    # defibrillatore: guscio giallo con la maniglia, pannello, schermo, tasti verde e arancio, piastre nella busta
    a=x0+.085; zz=z-.045; box('mensola',(x0+.075,0,z-h/2+.045),(.12,w-.05,.008),INX,0); box('corpo',(a,0,zz),(.085,.255,.225),GIAL,.022,3); box('pannello',(a+.0435,0,zz-.005),(.004,.205,.170),NERO,.002)
    pipe('manico',curva([(a,-.085,zz+.105),(a,-.075,zz+.160),(a,.075,zz+.160),(a,.085,zz+.105)],.035,4),.012,NERO,10)
    cartello('aed',a+.0462,-.046,zz+.030,.088,.088,0); box('schermo',(a+.0462,.052,zz+.040),(.002,.082,.050),LAT[2],0); cyl('tasto',(a+.048,.028,zz-.040),.017,.008,VED,'X',18); cyl('tasto',(a+.048,.076,zz-.040),.017,.008,ARA,'X',18); box('busta',(a+.047,-.046,zz-.058),(.004,.085,.045),CER,.001)
    cartello('dae',-.022,0,1.76,.36,.48,.005)
    if HI:
        for s in(-1,1):
            for dz in(-.17,.17): box('morsetto',(-.040,s*.13,1.76+dz),(.034,.036,.024),ALM,.003)
    count('soccorso')

# ---------- cassa acustica a due vie: origine nello snodo dietro il mobile, guarda verso +X
CAB=g_('mobile della cassa',(.030,.031,.034),'g',.8); CON=g_('cono',(.055,.056,.060),'m',.5); BOR=g_('bordo',(.012,.012,.013),'m',.5); TRO=g_('tromba',(.040,.041,.045),'m',.45); CUP=g_('cupola',(.10,.10,.11),'m',.35)
def disco(prof,x,z,m,seg=28):      # profilo (raggio, sporgenza) attorno all'asse X
    o=lathe('disco',(0,0,0),prof,m,seg,50); o.data.transform(Matrix.Translation((x,0,z))@Matrix.Rotation(math.pi/2,4,'Y')); return o
def cassa():
    piece('cassa'); H,W,Wb,D,x0=.72,.45,.29,.40,.075; xf=x0+D
    prism('mobile',[(x0,-Wb/2),(xf-.02,-W/2),(xf-.02,W/2),(x0,Wb/2)],H,CAB,(0,0,-H/2),.012,2)
    for s in(-1,1): box('cornice',(xf-.005,s*(W/2-.012),0),(.030,.024,H),CAB,.004); box('cornice',(xf-.005,0,s*(H/2-.012)),(.030,W-.03,.024),CAB,.004)
    # woofer, tromba e condotti; niente griglia, così la cassa si riconosce anche da lontano
    zw=-.115; disco([(.185,-.002),(.185,.010),(.170,.012),(.162,.004)],xf-.02,zw,BOR); disco([(.165,.004),(.156,.013),(.144,.004)],xf-.02,zw,GOM); disco([(.146,.004),(.070,-.0)] if not HI else [(.146,.004),(.110,-.006),(.060,-.0)],xf-.012,zw,CON); disco([(.060,-.002),(.048,.014),(.026,.024),(.0001,.027)],xf-.012,zw,CUP,20)
    for k in range(8 if HI else 0): a=2*math.pi*(k+.5)/8; cyl('vite',(xf-.008,.177*math.cos(a),zw+.177*math.sin(a)),.005,.005,INOX,'X',8)
    zt=.205; w2,h2=.175,.092; bm=bmesh.new(); A_=[bm.verts.new((xf-.012,s*w2,zt+t*h2)) for s,t in((-1,-1),(1,-1),(1,1),(-1,1))]; B_=[bm.verts.new((xf-.055+.0,s*.045,zt+t*.022)) for s,t in((-1,-1),(1,-1),(1,1),(-1,1))]
    for k in range(4): bm.faces.new((A_[k],A_[(k+1)%4],B_[(k+1)%4],B_[k]))
    bm.faces.new(B_); bm.normal_update(); me=bpy.data.meshes.new('tromba')
    for f in bm.faces:
        if f.normal.x<0: f.normal_flip()
    # la tromba rientra: il mobile dietro resta chiuso, quindi il fondo va portato davanti al pannello
    for v in B_: v.co.x=xf-.0185
    bm.to_mesh(me); bm.free(); me.materials.append(TRO); COL.objects.link(bpy.data.objects.new('tromba',me)); box('gola',(xf-.0175,0,zt),(.002,.088,.042),BOR,0)
    for s in(-1,1): box('labbro',(xf-.010,s*(w2+.006),zt),(.014,.012,2*h2+.024),BOR,.003); box('labbro',(xf-.010,0,zt+s*(h2+.006)),(.014,2*w2,.012),BOR,.003)
    # forcella d'acciaio con le manopole, snodo dietro
    for s in(-1,1): box('forcella',(x0+.10,0,s*(H/2+.010)),(.24,.05,.006),NERO,0)
    box('forcella',(x0-.030,0,0),(.006,.05,H+.026),NERO,0); [box('forcella',(x0-.005,0,s*(H/2+.010)),(.05,.05,.006),NERO,0) for s in(-1,1)]
    if HI: [cyl('manopola',(x0+.20,0,s*(H/2+.022)),.022,.018,GMM,seg=14) for s in(-1,1)]
    cyl('snodo',(.020,0,0),.028,.05,ALM,'X',16); count('cassa')
def cassa_staffa():          # piastra sulla struttura e braccio lungo 1 m verso +X (il gioco lo accorcia fino allo snodo)
    piece('cassa_staffa'); box('piastra',(.0,0,0),(.016,.16,.20),NERO,0); pipe('braccio',[(0,0,0),(1.0,0,0)],.019,NERO,12)
    for a in(-1,1):
        for b_ in(-1,1): bolt((.008,a*.055,b_*.075),.007,'X')
    count('cassa_staffa')

OUT={}
for HI in(True,False):
    for n,f in dict(estintore=estintore,estintore_terra=estintore_terra,soccorso=soccorso,cassa=cassa,cassa_staffa=cassa_staffa).items(): f(); OUT.setdefault(n,{})['hi' if HI else 'lo']=export(n+('_hi' if HI else '_lo'))
js='// --- src/graphics/Equipment3DModel.js ---\n// Generato da tools/generate_equipment3d.py: non modificare a mano.\nwindow.HIL_EQUIPMENT_MODEL = '+json.dumps({'scale':1/SC,'srgb':1,'palette':PAL,'pieces':OUT},separators=(',',':'))+';\n'
open(R+'/src/graphics/Equipment3DModel.js','w',encoding='utf8',newline='\n').write(js); print('TRIANGOLI scritto',len(js)//1024,'KB')
x=0
for c in list(S.collection.children):
    for o in c.objects: o.location.x+=x
    x+=7
bpy.context.preferences.filepaths.save_version=0; bpy.ops.wm.save_as_mainfile(filepath=R+'/models/dotazioni.blend',compress=True)
