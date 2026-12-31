"""Pareti dei palazzetti, modellate in Blender in due livelli di dettaglio (hi, lo):
  pa_grecata   1 m di lamiera grecata alta 3,2 m (Cittadella): quattro greche, sormonto, viti con guarnizione, profilo alla base
  pa_osb       pannello di truciolare 2,44 x 1,22 m (Torre Pellice): bordi smussati, fuga attorno, viti
  pa_cordolo   1 m di cordolo in cemento alla base della parete
  pa_pannello  1 m di pannelli metallici alti 5,2 m (Forli'): nervature, giunto con sormonto in alto, viti
  pa_fascia    1 m di fascia argentata alta 1,2 m (Forli'): lamiera piegata a punte di diamante, mensola sotto e chiusura sopra
  pa_zoccolo   1 m di battiscopa per le pareti intonacate (Trieste, Forli')
  pa_giunto    giunto di dilatazione verticale, alto 1 m (si allunga)
Assi: X lungo la parete, -Y verso la sala, Z in alto; origine a terra, al centro, sul filo della parete.
Uscite: src/graphics/Walls3DModel.js, models/pareti.blend.   Gruppi: k superficie (colore dal palazzetto), m colori fissi, g cemento.
Uso:  blender -b --factory-startup -P tools/generate_walls3d.py -- .
"""
import sys,os
_t=os.path.join(os.path.abspath(sys.argv[sys.argv.index('--')+1]),'tools'); _src=open(_t+'/generate_fittings3d.py',encoding='utf8').read()
exec(_src[:_src.index('# ---------- laptop')]); exec(_src[_src.index('LUX=None'):_src.index('OUT={}')])
SC=2000
def M_(n,c,g='m',r=.5): return mat(n,c,r,g=g)
K=M_('superficie',(1,1,1),'k'); K2=M_('superficie in ombra',(.45,.45,.45),'k'); VIT=M_('vite',(.42,.43,.45)); GOM=M_('guarnizione',(.02,.02,.022)); CEM=M_('cemento',(.46,.45,.43),'g'); ALL=M_('alluminio',(.55,.57,.59)); BAT=M_('battiscopa',(.16,.18,.20))

def foglio(n,F,m):                   # facce date per punti, girate verso la sala (-Y)
    bm=bmesh.new()
    for f in F:
        q=bm.faces.new([bm.verts.new(p) for p in f]); q.normal_update()
        if q.normal.y>1e-6: q.normal_flip()
    me=bpy.data.meshes.new(n); bm.to_mesh(me); bm.free(); me.materials.append(m); o=bpy.data.objects.new(n,me); COL.objects.link(o); return o
def nastro(n,P,z0,z1,m):             # profilo in pianta [(x, y)] tirato in altezza
    return foglio(n,[[(a[0],a[1],z0),(b[0],b[1],z0),(b[0],b[1],z1),(a[0],a[1],z1)] for a,b in zip(P,P[1:])],m)
def vite(x,y,z):
    if HI: cyl('rondella',(x,y-.0015,z),.011,.003,GOM,'Y',8); cyl('testa',(x,y-.006,z),.007,.007,VIT,'Y',6)
def grecata(H=3.2,d=.042,p=.25):
    P=[(-.5,0)]
    for i in range(4):
        x=-.5+i*p; P+=[(x+.055,0),(x+.085,-d),(x+.195,-d),(x+.225,0)]
        if HI: P[-2:-2]=[(x+.130,-d),(x+.134,-d+.005),(x+.146,-d+.005),(x+.150,-d)]      # nervatura in cima alla greca
    P.append((.5,0)); nastro('lamiera',P,0,H,K)
    if HI: nastro('sormonto',[(.462,-.0005),(.463,-.004),(.5,-.004)],0,H,K2)
    box('base',(0,-.024,.05),(1,.048,.10),K2,.004)
    for z in(.35,1.6,2.9):
        for i in range(4): vite(-.5+i*p+.012,0,z)
def osb(W=2.44,H=1.22,t=.018,f=.004,b=.004):
    a,c=W/2-f,H-f; F=lambda x0,x1,z0,z1,y:[(x0,y,z0),(x1,y,z0),(x1,y,z1),(x0,y,z1)]
    e=F(-a,a,f,c,0); i=F(-a+b,a-b,f+b,c-b,-t); m=F(-a,a,f,c,-t+b)
    foglio('pannello',[i]+[[m[k],m[(k+1)%4],i[(k+1)%4],i[k]] for k in range(4)],K)
    foglio('fianchi',[[e[k],e[(k+1)%4],m[(k+1)%4],m[k]] for k in range(4)],K2)
    if HI:
        for x in(-1.17,-.6,0,.6,1.17):
            for z in(.05,.61,1.17): cyl('testa',(x,-t-.0005,z),.0055,.002,VIT,'Y',6)
def cordolo(): box('cordolo',(0,-.03,.09),(1,.06,.18),CEM,.010)
def pannello(H=5.2,d=.026):
    P=[(-.5,0)]
    for i in(0,1):
        x=-.5+i*.5; P+=[(x+.02,0),(x+.035,-d),(x+.075,-d),(x+.09,0)]
        if HI:
            for g in(.21,.33): P+=[(x+g,0),(x+g+.006,.005),(x+g+.020,.005),(x+g+.026,0)]
    P.append((.5,0)); nastro('lamiera',P,0,H,K)
    nastro('giunto',[(q[0],q[1]-.004) for q in P],H-.10,H-.012,K) if HI else None; nastro('ombra',[(q[0],q[1]-.0045) for q in P],H-.012,H,K2)
    for z in(.15,1.75,3.45,H-.06):
        for i in(0,1): vite(-.5+i*.5+.055,-d-(.004 if z>5 else 0),z)
def fascia(H=1.2,D=.30,r=.095):      # punte di diamante: ogni casella 0,5 x 0,6 ha il vertice alto in rilievo e scende a punta
    F=[]; G=[]
    for i in(0,1):
        for j in(0,1):
            x0,x1=-.5+i*.5,i*.5; z0,z1=j*H/2+.0,(j+1)*H/2; w=x1-x0; h=z1-z0; up=(i+j)%2==0; y=-D
            A,B,C_,E=(x0,y,z0),(x1,y,z0),(x1,y,z1),(x0,y,z1); Q=(x0+w/2,y-(r if up else r*.55),z0+h*(.62 if up else .40)); m=K
            F+=[[A,B,Q],[B,C_,Q],[C_,E,Q],[E,A,Q]]
    foglio('punte',F,K)
    if HI:
        for x in(-.5,0): box('fuga',(x,-D-.002,H/2),(.008,.006,H),K2,0)
        box('fuga',(0,-D-.002,H/2),(1,.006,.008),K2,0)
    box('mensola',(0,-D/2-.03,-.03),(1,D+.06,.06),ALL,.008); box('gocciolatoio',(0,-D-.055,-.05),(1,.012,.10),ALL,.003); box('chiusura',(0,-D/2-.015,H+.015),(1,D+.03,.03),ALL,.006)
def zoccolo(): box('zoccolo',(0,-.010,.06),(1,.020,.12),BAT,.006)
def giunto(): box('giunto',(0,-.004,.5),(.030,.008,1),ALL,.002); box('gomma',(0,-.0085,.5),(.010,.002,1),GOM,0)
OUT={}; PZ=dict(pa_grecata=grecata,pa_osb=osb,pa_cordolo=cordolo,pa_pannello=pannello,pa_fascia=fascia,pa_zoccolo=zoccolo,pa_giunto=giunto)
for HI in(True,False):
    for n,f in PZ.items(): piece(n); f(); count(n); bpy.context.view_layer.update(); OUT.setdefault(n,{})['hi' if HI else 'lo']=export(n+('_hi' if HI else '_lo'))
js='// --- src/graphics/Walls3DModel.js ---\n// Generato da tools/generate_walls3d.py: non modificare a mano.\nwindow.HIL_WALLS_MODEL = '+json.dumps({'scale':1/SC,'srgb':1,'palette':PAL,'pieces':OUT},separators=(',',':'))+';\n'
open(R+'/src/graphics/Walls3DModel.js','w',encoding='utf8',newline='\n').write(js); print('TRIANGOLI scritto',len(js)//1024,'KB',TRI)
x=0
for c in list(S.collection.children):
    for o in c.objects: o.location.x+=x
    x+=4
bpy.context.preferences.filepaths.save_version=0; bpy.ops.wm.save_as_mainfile(filepath=R+'/models/pareti.blend',compress=True)
