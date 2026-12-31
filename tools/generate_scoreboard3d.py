"""Tabellone segnapunti 3D: cassa vera (cornice in alluminio, angolari, viti, visiera, feritoie, sirena) e staffe a muro.

Modellato in Blender in background, una volta per ogni misura usata nel gioco:
  cassa    il tabellone; la schermata la disegna src/graphics/Scoreboard.js e sta incassata nella cornice
  telaio   montanti zincati, traverse e morsetti dietro la cassa
  corta    bracci con piastre bullonate, fazzoletti, scatola elettrica e cavo (muro a REF['corta'] dal fronte)
  lunga    come sopra, con diagonali e controventi, per i muri lontani (REF['lunga'])
Nel gioco src/graphics/Scoreboard3D.js allunga o accorcia i bracci fino alla distanza vera del muro.
Uscite: src/graphics/Scoreboard3DModel.js, models/tabellone.blend.
Uso:  blender -b --factory-startup -P tools/generate_scoreboard3d.py -- .
"""
import bpy, bmesh, sys, math, os, json, base64
import numpy as np
from mathutils import Vector as V, Matrix
ROOT = os.path.abspath(sys.argv[sys.argv.index('--') + 1])
# misure (Scoreboard.js; le due foto sono i tabelloni fissi di Vicenza e di Biwi)
KINDS = {'multisport': (3.0, 2.66), 'modular': (2.06, 1.635), 'foto_vicenza': (3.9, 2.44), 'foto_biwi': (3.6, 3.0)}
REF = {'corta': .48, 'lunga': 1.60}
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
PAL = []
def mat(n, c, r, m):
    x = bpy.data.materials.new(n); x.use_nodes = True; b = x.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = m; x['i'] = len(PAL); PAL.append(c); return x
ALU=mat('alluminio',(.42,.44,.47),.34,.9); CASE=mat('lamiera',(.075,.085,.105),.45,.3); ZN=mat('zincato',(.52,.54,.56),.42,.9); BLK=mat('plastica',(.012,.012,.014),.55,0); INOX=mat('bulloni',(.75,.76,.78),.25,1); DARK=mat('fondo',(.004,.004,.005),.8,0); GREY=mat('scatola',(.42,.43,.44),.6,0)
def obj(n,bm,m,smooth=False):
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new(n); bm.to_mesh(me); bm.free(); me.materials.append(m); o=bpy.data.objects.new(n,me); S.collection.objects.link(o)
    if smooth: me.shade_smooth()
    return o
def box(n,c,s,m,bev=.004,rot=None):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,vec=s,verts=bm.verts)
    if bev: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=min(bev,min(s)*.4),segments=1,affect='EDGES',profile=.7)
    if rot: bmesh.ops.rotate(bm,matrix=rot,verts=bm.verts)
    bmesh.ops.translate(bm,vec=c,verts=bm.verts); return obj(n,bm,m)
def cyl(n,c,r,l,m,ax='Y',seg=20,r2=None,bev=0):
    bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=seg,radius1=r,radius2=r if r2 is None else r2,depth=l)
    if ax!='Z': bmesh.ops.rotate(bm,matrix=Matrix.Rotation(math.pi/2,3,'X' if ax=='Y' else 'Y'),verts=bm.verts)
    bmesh.ops.translate(bm,vec=c,verts=bm.verts); return obj(n,bm,m)
def bar(n,a,b,w,h,m):
    a,b=V(a),V(b); d=b-a; q=d.to_track_quat('Z','X').to_matrix(); return box(n,(a+b)/2,(w,h,d.length),m,.005,q)
def sweep(n,W,H,z,prof,m,y0=0,cap=False):
    bm=bmesh.new(); R=[[bm.verts.new((sx*(W/2-i),y0+y,z+sz*(H/2-i))) for sx,sz in ((-1,-1),(1,-1),(1,1),(-1,1))] for i,y in prof]
    for a,b in zip(R,R[1:]):
        for k in range(4): bm.faces.new((a[k],a[(k+1)%4],b[(k+1)%4],b[k]))
    if cap: bm.faces.new(R[-1])
    return obj(n,bm,m)
def bolt(c,r=.013,ax='Y',s=-1):
    d={'Y':V((0,1,0)),'X':V((1,0,0)),'Z':V((0,0,1))}[ax]*s; c=V(c); cyl('rondella',c+d*.002,r*1.5,.004,INOX,ax,10); cyl('dado',c+d*.009,r,.011,INOX,ax,6)
D=.22; E=.07
def cassa(w,h,z):
    W,H=w+2*E,h+2*E
    sweep('cornice',W,H,z,[(.068,.03),(.068,.008),(.060,0),(.034,0),(.031,.004),(.026,.004),(.023,0),(.010,0),(0,.010),(0,.052),(.012,.052)],ALU)
    sweep('cassa',W,H,z,[(.012,.05),(.012,D-.018),(.03,D)],CASE,cap=True)
    for sx in(-1,1):
        for sz in(-1,1):
            c=(sx*(W/2-.04),.024,z+sz*(H/2-.04)); box('angolare',c,(.092,.060,.092),BLK,.014); 
            cyl('vite',(sx*(W/2-.04),-.008,z+sz*(H/2-.04)),.011,.006,INOX,'Y',10); box('taglio',(sx*(W/2-.04),-.0115,z+sz*(H/2-.04)),(.016,.002,.003),DARK,0)
        # feritoie laterali
        for zc in ((z+H*.24,z-H*.24) if h>1 else (z,)):
            L=min(.62,H*.36); box('vano',(sx*(W/2-.011),.13,zc),(.003,.082,L),DARK,0); n=int(L/.036)
            for i in range(n): box('lamella',(sx*(W/2-.006),.13,zc-L/2+(i+.5)*L/n),(.020,.080,.004),CASE,0,Matrix.Rotation(sx*.7,3,'Y'))
    k=max(3,round(w/.55)); 
    for i in range(k):
        for sz in(-1,1): cyl('vite',(-w/2+w*(i+.5)/k,-.001,z+sz*(H/2-.0165)),.007,.006,INOX,'Y',6)
    k=max(2,round(h/.5))
    for i in range(k):
        for sx in(-1,1): cyl('vite',(sx*(W/2-.0165),-.001,z-h/2+h*(i+.5)/k),.007,.006,INOX,'Y',6)
    # nervature sul retro
    for i in range(1,4): box('nervatura',(-W/2+W*i/4,D+.006,z),(.05,.014,H*.86),CASE,.006)
    return W,H
def visiera(W,z):
    box('visiera',(0,-.035,z+.008),(W-.10,.15,.005),ALU,.002,Matrix.Rotation(.10,3,'X')); box('visiera_bordo',(0,-.108,z-.004),(W-.10,.004,.022),ALU,.001)
def staffe(W,z0,z1,cases,wall,part):
    X=W*.31; yb=D+.013; ym=yb+.03; top,bot=z1+.26,z0-.26; far=wall>.9; T=part=='telaio'
    for s in(-1,1):
        x=s*X
        if T: box('montante',(x,ym,(top+bot)/2),(.07,.06,top-bot),ZN,.006); 
        for zz in(top,bot) if T else (): box('tappo',(x,ym,zz),(.064,.054,.012),BLK,.004)
        for (cz,ch) in cases if T else ():
            for sz in(-1,1):    # morsetti cassa-montante
                ze=cz+sz*ch/2; box('morsetto',(x,D/2+.055,ze+sz*.004),(.13,D-.03,.009),ZN,.002)
                for dx in(-.042,.042): bolt((x+dx,D/2+.04,ze+sz*.0085),.010,'Z',sz)
                box('morsetto_ala',(x,D+.004,ze+sz*.028),(.13,.009,.056),ZN,.002)
                for dx in(-.05,.05): bolt((x+dx,D-.001,ze+sz*.032),.0085,'Y',-1)
        for zz,sg in ((top-.07,1),(bot+.07,-1)) if not T else ():
            box('braccio',(x,(ym+.03+wall)/2,zz),(.06,wall-ym-.03,.06),ZN,.006)
            box('piastra',(x,wall-.007,zz),(.20,.014,.24),ZN,.004)
            for dx in(-.07,.07):
                for dz in(-.09,.09): bolt((x+dx,wall-.014,zz+dz),.013)
            g=min(.10,(wall-ym-.03)*.8)
            for sz in(-1,1):   # fazzoletti
                bm=bmesh.new(); P=[(wall-.012,zz+sz*.03),(wall-.012-g,zz+sz*.03),(wall-.012,zz+sz*.105)]; a=[bm.verts.new((x-.004,y,q)) for y,q in P]; b=[bm.verts.new((x+.004,y,q)) for y,q in P]; bm.faces.new(a); bm.faces.new(b[::-1])
                for i in range(3): bm.faces.new((a[i],a[(i+1)%3],b[(i+1)%3],b[i]))
                obj('fazzoletto',bm,ZN)
            for dz in(-.018,.018): bolt((x+s*.035,ym,zz+dz),.009,'X',s)
        if far and not T:
            n=max(1,round((wall-ym)/ (top-bot)*1.3)); L=(wall-ym-.05)/n
            for i in range(n):
                y0,y1=ym+.03+i*L,ym+.03+(i+1)*L; a,b=(top-.10,bot+.10) if i%2 else (bot+.10,top-.10); bar('diagonale',(x,y0,a),(x,y1,b),.04,.04,ZN)
                if i<n-1: box('montantino',(x,y1,(top+bot)/2),(.04,.04,top-bot-.2),ZN,.004)
    for zz in(top-.07,bot+.07) if T else (): box('traversa',(0,ym,zz),(2*X-.07,.045,.045),ZN,.005)
    if far and not T:
        for zz in(top-.07,): bar('controvento',(-X,ym+.05,zz),(X,wall-.05,zz),.04,.04,ZN); bar('controvento',(X,ym+.05,zz),(-X,wall-.05,zz-.001),.04,.04,ZN)
    return top,bot,X
def tubo(P,r,m):
    c=bpy.data.curves.new('guaina','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=1; c.resolution_u=5; s=c.splines.new('BEZIER'); s.bezier_points.add(len(P)-1)
    for q,p in zip(s.bezier_points,P): q.co=p; q.handle_left_type=q.handle_right_type='AUTO'
    o=bpy.data.objects.new('guaina',c); S.collection.objects.link(o); c.materials.append(m)
def tromba(x,z):
    box('tromba_staffa',(x,.10,z-.03),(.05,.04,.06),ZN,.003); bm=bmesh.new(); P=[(.03,.145),(.034,.11),(.034,.07),(.05,.03),(.085,-.01),(.108,-.028),(.112,-.03),(.104,-.026),(.08,-.004),(.045,.03),(.02,.06)]; R=[]
    for r,y in P: R.append([bm.verts.new((x+r*math.cos(a)*1.35,y,z-.135+r*math.sin(a))) for a in [2*math.pi*i/20 for i in range(20)]])
    for a,b in zip(R,R[1:]):
        for k in range(20): bm.faces.new((a[k],a[(k+1)%20],b[(k+1)%20],b[k]))
    bm.faces.new(R[0]); bm.faces.new(R[-1]); obj('tromba',bm,GREY,True)

def layout(kind):
    w,h=KINDS[kind]
    if kind!='modular': return w+2*E,[(0,h+2*E,h)]
    k=h/654; h1,h2=396*k,244*k; g=MODGAP; H1,H2=h1+2*E,h2+2*E; t=H1+H2+g; return w+2*E,[(t/2-H1/2,H1,h1),(-t/2+H2/2,H2,h2)]
def build(kind,part):
    w,h=KINDS[kind]; W,cs=layout(kind); z0=min(c-H/2 for c,H,_ in cs); z1=max(c+H/2 for c,H,_ in cs)
    if part=='cassa':
        for c,H,hh in cs: cassa(w,hh,c)
        visiera(W,z1); tromba(0,z0); return
    wall=REF.get(part,.48); top,bot,X=staffe(W,z0,z1,[(c,H) for c,H,_ in cs],wall,part)
    if part=='telaio': return
    x=W*.12; box('scatola',(x,wall-.045,top+.10),(.22,.09,.16),GREY,.010)
    tubo([(x-.03,D-.03,z1-.02),(x-.03,D+.03,z1+.09),(x-.03,wall-.10,top+.0),(x-.03,wall-.05,top+.03)],.014,BLK)
    # il tubo del cavo rientra nel muro poco sopra (non esce mai dal tetto)
    tubo([(x+.04,wall-.03,top+.17),(x+.04,wall-.03,top+.45),(x+.04,wall-.03,top+.70),(x+.04,wall+.03,top+.76)],.016,GREY)
    box('fermatubo',(x+.04,wall-.012,top+.45),(.07,.03,.025),ZN,.003)
MODGAP=.03; OUT={}; n0=0
for kind in KINDS:
    W,cs=layout(kind); OUT[kind]={'size':KINDS[kind],'panels':[round(c,4) for c,_,_ in cs],'parts':{}}
    for part in ('cassa','telaio','corta')+(('lunga',) if kind=='multisport' else ()):
        old=set(bpy.data.objects); build(kind,part); new=[o for o in bpy.data.objects if o not in old]
        dg=bpy.context.evaluated_depsgraph_get(); P=[];I=[];C=[];base=0
        for o in new:
            e=o.evaluated_get(dg); m=e.to_mesh(); m.calc_loop_triangles()
            v=np.array([(o.matrix_world@x.co)[:] for x in m.vertices]); t=np.array([x.vertices[:] for x in m.loop_triangles])
            # la cassa contro il muro non si vede da dietro: niente da togliere, i triangoli sono pochi
            P.append(v); I.append(t+base); C+= [o.data.materials[0]['i']]*len(t); base+=len(v); e.to_mesh_clear()
        P=np.concatenate(P); I=np.concatenate(I); q=np.round(np.stack([P[:,0],P[:,2],-P[:,1]],1)*5000).astype('<i2')     # x, y su, z verso la pista; 0,2 mm
        assert np.abs(P).max()*5000<32767 and len(P)<65536
        b=lambda a:base64.b64encode(a.tobytes()).decode()
        OUT[kind]['parts'][part]={'p':b(q),'i':b(I.astype('<u2')),'c':b(np.array(C,np.uint8))}; print(kind,part,'triangoli',len(I))
        col=bpy.data.collections.new(kind+'_'+part); S.collection.children.link(col)
        for o in new: S.collection.objects.unlink(o); col.objects.link(o); o.location.x+=n0*7
    n0+=1
js='// --- src/graphics/Scoreboard3DModel.js ---\n// Generato da tools/generate_scoreboard3d.py: non modificare a mano.\nwindow.HIL_SCOREBOARD3D_MODEL = '+json.dumps({'scale':1/5000,'ref':REF,'palette':PAL,'kinds':OUT},separators=(',',':'))+';\n'
p=os.path.join(ROOT,'src','graphics','Scoreboard3DModel.js'); open(p,'w',encoding='utf8',newline='\n').write(js); print('scritto',len(js)//1024,'KB')
bpy.context.preferences.filepaths.save_version=0; bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT,'models','tabellone.blend'),compress=True)
