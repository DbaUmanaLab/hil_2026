"""Arredi dei palazzetti, modellati in Blender: laptop dei cronometristi, panchine, parete dietro le panchine, montanti dei
vetri e fari (pannello LED, LED tondo, campana, proiettore), in due livelli di dettaglio (hi, lo).

Nel gioco li monta src/graphics/Fittings3D.js. Uscite: src/graphics/Fittings3DModel.js, models/arredi.blend.
Uso:  blender -b --factory-startup -P tools/generate_fittings3d.py -- .
"""
import json,base64
import numpy as np
import bpy,bmesh,math,sys,os
from mathutils import Vector as V,Matrix
A=sys.argv[sys.argv.index('--')+1:]; R=os.path.abspath(A[0]); T=R+'/assets/textures/'; HI=True
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
PAL=[]; SC=8000      # SC: unità per metro nei vertici esportati
def mat(n,c,r,m=0,**k):
    x=bpy.data.materials.new(n); x.use_nodes=True; b=x.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=r; b.inputs['Metallic'].default_value=m
    x['i']=len(PAL); PAL.append([round(v,4) for v in c]); x['g']=k.get('g','m')
    if 'em' in k: b.inputs['Emission Color'].default_value=(*k.get('ec',c),1); b.inputs['Emission Strength'].default_value=k['em']
    return x
def tex(n,f,size,tint=(1,1,1),metal=0,rot=0,bump=.35,rs=1):
    x=mat(n,(1,1,1),.5,metal,g='w' if f=='bench_wood' else 'p'); t=x.node_tree; b=t.nodes['Principled BSDF']; L=t.links.new
    co=t.nodes.new('ShaderNodeTexCoord'); mp=t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1/size,)*3; mp.inputs['Rotation'].default_value=(rot if rot<9 else 0,0,math.pi/2 if rot>9 else 0)
    L(co.outputs['UV' if n.startswith('uv') else 'Object'],mp.inputs['Vector'])
    def im(s,cs):
        i=t.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(T+'common/%s_%s.jpg'%(f,s),check_existing=True); i.image.colorspace_settings.name=cs; i.projection='BOX'; i.projection_blend=.1; L(mp.outputs[0],i.inputs[0]); return i
    mx=t.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1; L(im('color','sRGB').outputs[0],mx.inputs[6]); mx.inputs[7].default_value=(*tint,1); L(mx.outputs[2],b.inputs['Base Color'])
    L(im('rough','Non-Color').outputs[0],b.inputs['Roughness'])
    bp=t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.004; L(im('color','Non-Color').outputs[0],bp.inputs['Height']); L(bp.outputs[0],b.inputs['Normal']); return x
STEEL=mat('acciaio verniciato',(.05,.055,.065),.42,.2); ZN=mat('zincato',(.55,.57,.6),.38,.9); INOX=mat('inox',(.78,.79,.81),.22,1); ALU=mat('alluminio',(.62,.64,.67),.3,.95); BLK=mat('plastica nera',(.012,.012,.014),.5); GOM=mat('gomma',(.02,.02,.022),.85)
LAP=mat('scocca laptop',(.2,.21,.225),.36,.85); KEY=mat('tasti',(.018,.019,.021),.55); KB=mat('vano tastiera',(.045,.047,.05),.5,.3); PAD=mat('touchpad',(.16,.168,.18),.28,.6); BEZ=mat('cornice schermo',(.006,.006,.007),.25)
ASSE=tex('assi','bench_wood',2.4,rot=0); GUM=tex('pedana','rubber',.75); PAR=tex('pannello','painted_wood',1.3,(.09,.16,.42)); ZOC=mat('zoccolo',(.03,.034,.045),.6)
COL=None; TRI={}
def obj(n,bm,m,smooth=0,origin=None):
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new(n); bm.to_mesh(me); bm.free()
    for q in (m if isinstance(m,list) else [m]): me.materials.append(q)
    o=bpy.data.objects.new(n,me); COL.objects.link(o)
    if smooth: me.shade_smooth(); me.shade_auto_smooth(angle=math.radians(smooth)) if hasattr(me,'shade_auto_smooth') else me.set_sharp_from_angle(angle=math.radians(smooth))
    if origin is not None: me.transform(Matrix.Translation(-V(origin))); o.location=origin
    return o
def box(n,c,s,m,bev=.004,seg=1,rot=None,origin=0):
    if not HI: bev=0; seg=1
    elif seg==3: seg=2
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,vec=s,verts=bm.verts)
    if bev: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=min(bev,min(s)*.45),segments=seg,affect='EDGES',profile=.6)
    if rot: bmesh.ops.rotate(bm,matrix=rot,verts=bm.verts)
    bmesh.ops.translate(bm,vec=c,verts=bm.verts); return obj(n,bm,m,35 if seg>1 else 0,c if origin else None)
def cyl(n,c,r,l,m,ax='Z',seg=16,r2=None,sm=40,bev=0):
    if not HI:
        if n in('vite','webcam'): return
        seg=max(6,seg//3); bev=0
    seg=min(seg,24)
    bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=seg,radius1=r,radius2=r if r2 is None else r2,depth=l)
    if bev: bmesh.ops.bevel(bm,geom=[e for e in bm.edges if abs(e.verts[0].co.z-e.verts[1].co.z)<1e-6],offset=bev,segments=2,affect='EDGES')
    if ax!='Z': bmesh.ops.rotate(bm,matrix=Matrix.Rotation(math.pi/2,3,'X' if ax=='Y' else 'Y'),verts=bm.verts)
    bmesh.ops.translate(bm,vec=c,verts=bm.verts); return obj(n,bm,m,sm)
def lathe(n,c,prof,m,seg=32,sm=40):
    seg=min(seg,28) if HI else max(8,min(12,seg//3))
    bm=bmesh.new(); Q=[[bm.verts.new((c[0]+r*math.cos(2*math.pi*i/seg),c[1]+r*math.sin(2*math.pi*i/seg),c[2]+z)) for i in range(seg)] for r,z in prof]
    for a,b in zip(Q,Q[1:]):
        for i in range(seg): bm.faces.new((a[i],a[(i+1)%seg],b[(i+1)%seg],b[i]))
    return obj(n,bm,m,sm)
def prism(n,P,h,m,c=(0,0,0),bev=0,seg=2,sm=35):      # sagoma nel piano XY, alta h
    bm=bmesh.new(); f=bm.faces.new([bm.verts.new((x,y,0)) for x,y in P]); r=bmesh.ops.extrude_face_region(bm,geom=[f]); bmesh.ops.translate(bm,vec=(0,0,h),verts=[v for v in r['geom'] if isinstance(v,bmesh.types.BMVert)])
    if bev: bmesh.ops.bevel(bm,geom=[e for e in bm.edges if abs(e.verts[0].co.z-e.verts[1].co.z)<1e-6],offset=bev,segments=seg,affect='EDGES',profile=.6)
    bmesh.ops.translate(bm,vec=c,verts=bm.verts); return obj(n,bm,m,sm)
def rr(w,d,r,k=5):
    P=[]
    for cx,cy,a in((w/2-r,d/2-r,0),(-w/2+r,d/2-r,90),(-w/2+r,-d/2+r,180),(w/2-r,-d/2+r,270)): P+=[(cx+r*math.cos(math.radians(a+90*i/k)),cy+r*math.sin(math.radians(a+90*i/k))) for i in range(k+1)]
    return P
def tube(n,P,r,m,res=1):
    if not HI: return
    c=bpy.data.curves.new(n,'CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=res; c.resolution_u=4; s=c.splines.new('BEZIER'); s.bezier_points.add(len(P)-1)
    for q,p in zip(s.bezier_points,P): q.co=p; q.handle_left_type=q.handle_right_type='AUTO'
    o=bpy.data.objects.new(n,c); COL.objects.link(o); c.materials.append(m); return o
def bolt(c,r=.008,ax='Z',s=1):
    if not HI: return
    d={'X':V((1,0,0)),'Y':V((0,1,0)),'Z':V((0,0,1))}[ax]*s; c=V(c); cyl('rondella',c+d*.001,r*1.6,.002,INOX,ax,12); cyl('dado',c+d*.005,r,.007,INOX,ax,6,sm=20)
def tondo(c,r=.011):   # bullone a testa tonda sulle assi
    if not HI: return
    lathe('testa',c,[(r,0),(r*.92,.0025),(r*.6,.0045),(.0001,.0052)],INOX,12)
def piece(name):
    global COL; COL=bpy.data.collections.new(name+('_hi' if HI else '_lo')); S.collection.children.link(COL)
def count(name):
    name+='_hi' if HI else '_lo'; dg=bpy.context.evaluated_depsgraph_get(); n=0
    for o in bpy.data.collections[name].objects:
        e=o.evaluated_get(dg); me=e.to_mesh(); me.calc_loop_triangles(); n+=len(me.loop_triangles); e.to_mesh_clear()
    TRI[name]=n; print('TRIANGOLI',name,n,flush=True)
# ---------- laptop (fronte verso -Y)
SCR=mat('schermo',(1,1,1),.3,0,g='s')
def laptop():
    piece('laptop'); W,D=.345,.236
    prism('base',rr(W,D,.012),.0135,LAP,(0,0,.003),.003,2)
    for sx in(-1,1):
        for sy in(-1,1): box('piedino',(sx*.14,sy*.095,.002),(.03,.008,.004),GOM,.001)
    top=.0165; box('vano',(0,.028,top),(.292,.118,.0008),KB,0)
    rows=[(14,.0105,.0),(14,.0165,0),(14,.0165,.4),(13,.0165,.6),(12,.0165,.9)]; y=.028+.054
    bm=bmesh.new()
    def key(x,y,w,h):
        r=bmesh.ops.create_cube(bm,size=1); vs=r['verts']; bmesh.ops.scale(bm,vec=(w,h,.0022),verts=vs)
        for v in vs:
            if v.co.z>0: v.co.x*=(w-.0022)/w; v.co.y*=(h-.0022)/h
        bmesh.ops.translate(bm,vec=(x,y,top+.0013),verts=vs)
    U=.284
    for n,h,off in rows if HI else ():
        y-=h/2; wide=1+off; p=U/(n-2+2*wide) if off else U/n; x=-U/2
        for k in range(n):
            w=p*wide if off and k in(0,n-1) else p; key(x+w/2,y,w-.0026,h-.0026); x+=w
        y-=h/2+.0015
    y-=.0165/2; x=-U/2
    for w in(.02,.02,.02,.022,.106,.022,.02,.018,.018,.018) if HI else (): key(x+w/2,y,w-.0026,.0139); x+=w
    if HI: obj('tasti',bm,KEY)
    prism('touchpad',rr(.108,.066,.004,3),.0006,PAD,(0,-.074,top-.0001))
    for sx in(-1,1):
        for i in range(2): box('presa',(sx*W/2,.06-i*.03,.0098),(.0012,.014,.005),BLK,0)
        cyl('cerniera',(sx*.10,D/2-.002,top+.0005),.0052,.052,BLK,'X',14)
    # coperchio: ruotato attorno alla cerniera
    old=set(COL.objects); prism('coperchio',rr(W,.232,.012),.0052,LAP,(0,.116,0),.002,2); prism('cornice',rr(W-.006,.226,.010),.0006,BEZ,(0,.116,.0052))
    bm=bmesh.new(); bm.faces.new([bm.verts.new(p) for p in((-.163,.024,.00605),(.163,.024,.00605),(.163,.2278,.00605),(-.163,.2278,.00605))]); obj('schermo',bm,SCR)
    if HI: cyl('webcam',(0,.2302,.0059),.0014,.0006,BLK,seg=10)
    M=Matrix.Translation((0,D/2-.002,top+.002))@Matrix.Rotation(math.radians(180-108),4,'X')
    # il coperchio chiuso guarda in basso: da aperto lo schermo guarda la tastiera
    M=Matrix.Translation((0,D/2+.001,top+.001))@Matrix.Rotation(math.radians(72),4,'X')
    for o in COL.objects:
        if o not in old: o.matrix_world=M@o.matrix_world
    count('laptop')
# ---------- panchina: modulo lungo L lungo Y, piano a 0,57
def panca(L=3.9,name='panchina'):
    piece(name); z=.57; w=.147
    for i in range(4):
        x=-.325+w/2+i*(w+.0207)
        o=box('asse',(x,0,z-.0225),(w,L-.012,.045),ASSE,.009,3)
        o.data.transform(Matrix.Translation((0,i*1.37,i*.61))); o.location=(0,-i*1.37,-i*.61)       # venature diverse da asse ad asse
    n=3; ys=[-L/2+.28+(L-.56)*k/(n-1) for k in range(n)]
    for y in ys:
        box('traverso',(0,y,z-.045-.02),(.60,.04,.04),STEEL,.005,2)
        for sx in(-1,1):
            x=sx*.25; box('gamba',(x,y,(z-.085+.12+.008)/2),(.04,.04,z-.085-.128),STEEL,.005,2); box('piastra',(x,y,.124),(.12,.10,.008),STEEL,.002)
            for dx in(-.042,.042): bolt((x+dx,y+.033,.128),.0075)
            bm=bmesh.new(); P=[(x-sx*.02,z-.085),(x-sx*.11,z-.085),(x-sx*.02,z-.19)]; a=[bm.verts.new((p,y-.003,q)) for p,q in P]; b=[bm.verts.new((p,y+.003,q)) for p,q in P]; bm.faces.new(a); bm.faces.new(b[::-1])
            for i in range(3): bm.faces.new((a[i],a[(i+1)%3],b[(i+1)%3],b[i]))
            obj('fazzoletto',bm,STEEL)
        box('catena',(0,y,.24),(.46,.03,.03),STEEL,.004)
        for i in range(4):
            for dx in(-.04,.04): tondo((-.325+w/2+i*(w+.0207)+dx,y,z))
    count(name)
# ---------- parete dietro le panchine: modulo da 1,2 m, fronte verso -X, spessore 0,25
def parete(L=1.2,H=2.5):
    piece('parete')
    box('anima',(.02,0,H/2),(.21,L,H-.02),ZOC,0)
    o=box('pannello',(-.092,0,(H+.2)/2),(.018,L-.03,H-.24),PAR,.003)
    for sy in(-1,1): 
        box('profilo',(-.0945,sy*L/2,H/2+.06),(.021,.042,H-.15),ALU,.004,2) if sy<0 else None
    for zz in(.2,): box('profilo basso',(-.100,0,zz),(.028,L,.03),ALU,.004,2)
    box('zoccolo',(-.095,0,.155),(.024,L-.004,.075),ZOC,.003)
    box('cimasa',(0,0,H-.012),(.262,L+.0005,.05),ALU,.012,3)
    for k in range(5):
        cyl('vite',(-.1055,-L/2,.36+k*(H-.5)/4.4),.0055,.003,INOX,'X',10)
    # asta portacasco: tubo su mensole, ganci doppi
    zz=1.82; cyl('asta',(-.17,0,zz),.0125,L+.001,INOX,'Y',14)
    box('mensola',(-.105,.25,zz),(.012,.05,.10),STEEL,.004,2); tube('braccio',[(-.108,.25,zz-.02),(-.14,.25,zz-.02),(-.17,.25,zz-.004)],.007,STEEL)
    for dz in(-.035,.035): bolt((-.111,.25,zz+dz),.006,'X',-1)
    for y in(-.42,-.05,.42): tube('gancio',[(-.17,y,zz+.014),(-.186,y,zz),(-.178,y,zz-.05),(-.205,y,zz-.085),(-.235,y,zz-.06),(-.238,y,zz-.035)],.0045,INOX); lathe('pomolo',(-.238,y,zz-.036),[(.0045,-.004),(.0085,0),(.0085,.005),(.0001,.009)],BLK,10)
    count('parete')
# ---------- vetro: modulo lungo L lungo Y; balaustra alta 1,15 con x da -.085 a .085, pista verso -X
def vetro_mod(L=2.0,H=1.05):
    piece('vetro'); z0=1.15; t=.012
    y=0
    # montante: profilo ad H con scanalature e tappo
    P=[(-.026,-.024),(.034,-.024),(.034,-.018),(.027,-.014),(.027,.014),(.034,.018),(.034,.024),(-.026,.024),(-.026,.008),(-.010,.008),(-.010,-.008),(-.026,-.008)] if HI else [(-.026,-.024),(.034,-.024),(.034,.024),(-.026,.024)]
    prism('montante',[(px,py+y) for px,py in P],H+.03,ALU,(0,0,z0)); 
    for sy in(-1,1) if HI else (): box('labbro',(0,y+sy*.026,z0+H/2+.01),(.024,.006,H-.01),GOM,.002)
    box('tappo',(.004,y,z0+H+.034),(.068,.056,.012),BLK,.004,2)
    box('staffa',(.088,y,z0-.17),(.010,.11,.32),STEEL,.003); box('scarpa',(.052,y,z0+.006),(.082,.11,.010),STEEL,.003); box('scarpa_su',(.040,y,z0+.06),(.008,.075,.11),STEEL,.003)
    for dz in(-.27,-.07):
        for dy in(-.033,.033): bolt((.093,y+dy,z0+dz),.009,'X',1)
    for dz in(.04,.09): bolt((.044,y,z0+dz),.007,'X',1)
    count('vetro')
def guida():
    piece('guida'); box('guarnizione',(0,0,1.160),(.026,1,.022),GOM,.004); box('canalina',(0,0,1.156),(.044,1,.012),ALU,.003); count('guida')
# ---------- quattro corpi illuminanti (origine: punto di aggancio; la luce guarda in basso)
LED=mat('chip led',(1,1,1),.4,0,g='l',em=5,ec=(1,.97,.9)); LENS=mat('lente led',(.62,.62,.60),.3,0,g='o',em=.32,ec=(1,.97,.9)); BULB=mat('bulbo',(1,1,1),.3,0,g='l',em=6,ec=(1,.90,.72)); GREY=mat('grigio polvere',(.36,.375,.39),.45,.35); RIF=mat('riflettore',(.82,.83,.85),.18,1); BIA=mat('smalto bianco',(.8,.8,.78),.35)
def dot(c,r,ax='Z'):
    bm=bmesh.new(); bm.faces.new([bm.verts.new((c[0]+r*math.cos(2*math.pi*k/8),c[1]+(r*math.sin(2*math.pi*k/8) if ax=='Z' else 0),c[2]+(0 if ax=='Z' else r*math.sin(2*math.pi*k/8)))) for k in range(8)]); obj('led',bm,LED)
def gancio(z=0): tube('moschettone',[(0,-.012,z-.05),(0,-.020,z-.02),(0,0,z),(0,.020,z-.02),(0,.012,z-.05)],.005,INOX)
def faro_pannello(N=3,name='faro_pannello'):
    piece(name); W,D=.4+(N-1)*.375,.42
    for sx in(-1,1) if N>1 else ():
        box('staffa',(sx*.36,0,-.225),(.035,D*.72,.006),ZN,.002)
        for sy in(-1,1): box('staffa_ala',(sx*.36,sy*D*.36,-.25),(.035,.006,.055),ZN,.002)
    for i in range(N):
        x=(i-(N-1)/2)*.375; box('modulo',(x,0,-.30),(.345,D,.028),GREY,.006,2)
        for k in range(12 if HI else 0): box('aletta',(x-.156+k*.0284,0,-.268),(.0035,D-.03,.045),GREY,0)
        prism('ottica',rr(.31,D-.045,.02,3 if HI else 1),.006,LENS if HI else LED,(x,0,-.322))
        for a in range(5 if HI else 0):
            for b in range(6): dot((x-.12+a*.06,-.15+b*.06,-.3225),.021)
        for sx in(-1,1):
            for sy in(-1,1): cyl('vite',(x+sx*.162,sy*(D/2-.012),-.3155),.005,.004,INOX,seg=8)
    for sy in(-1,1): box('longherone',(0,sy*(D/2+.008),-.30),(W,.016,.05),ALU,.004)
    if N>1: box('alimentatore',(0,0,-.215),(.32,.10,.05),BLK,.008,2)
    count(name)
def faro_ufo():
    piece('faro_ufo'); gancio(); cyl('collo',(0,0,-.065),.014,.03,INOX); cyl('driver',(0,0,-.115),.088,.075,GREY,seg=40,bev=.012)
    n=24 if HI else 0; bm=bmesh.new()
    for k in range(n):
        a=2*math.pi*k/n; P=[(.095,-.165),(.10,-.105),(.15,-.118),(.232,-.158),(.232,-.178),(.095,-.178)]; c,s=math.cos(a),math.sin(a); f=[]
        for t in(-.0022,.0022): f.append([bm.verts.new((r*c-t*s,r*s+t*c,z)) for r,z in P])
        bm.faces.new(f[0]); bm.faces.new(f[1][::-1])
        for i in range(len(P)): bm.faces.new((f[0][i],f[0][(i+1)%len(P)],f[1][(i+1)%len(P)],f[1][i]))
    if n: obj('alette',bm,GREY)
    lathe('corpo',(0,0,0),[(.0001,-.15),(.10,-.15),(.12,-.172),(.236,-.176),(.248,-.184),(.248,-.204),(.240,-.212),(.226,-.212),(.222,-.205),(.0001,-.205)],GREY,48)
    lathe('lente',(0,0,-.207),[(.221,0),(.218,-.004),(.0001,-.004)],LENS if HI else LED,48)
    for R0,N in((.05,6),(.105,12),(.16,18),(.205,24)) if HI else ():
        for k in range(N): a=2*math.pi*k/N; dot((R0*math.cos(a),R0*math.sin(a),-.2125),.018)
    for k in range(8): a=2*math.pi*(k+.5)/8; cyl('vite',(.236*math.cos(a),.236*math.sin(a),-.213),.005,.004,INOX,seg=8)
    count('faro_ufo')
def faro_campana():
    piece('faro_campana'); gancio(); cyl('collo',(0,0,-.06),.012,.03,INOX); cyl('cassetta',(0,0,-.155),.082,.17,GREY,seg=32,bev=.012)
    for k in range(5): lathe('nervatura',(0,0,-.10-k*.024),[(.082,.004),(.089,.002),(.089,-.002),(.082,-.004)],GREY,32)
    cyl('collare',(0,0,-.255),.062,.04,ZN,seg=28); P=[(.066,-.27),(.085,-.29),(.13,-.335),(.185,-.40),(.225,-.47),(.245,-.545),(.252,-.55),(.258,-.545)]
    if not HI: lathe('lente',(0,0,-.50),[(.238,0),(.0001,-.001)],LED)
    lathe('campana',(0,0,0),P+[(.236,-.468),(.196,-.395),(.140,-.328),(.092,-.281),(.066,-.262)],BIA,56,60); lathe('dentro',(0,0,0),[(r-.004,z) for r,z in P[:6]],RIF,56,60)
    cyl('portalampada',(0,0,-.30),.026,.06,BIA,seg=20); lathe('bulbo',(0,0,-.33),[(.020,0),(.030,-.02),(.046,-.055),(.050,-.085),(.040,-.118),(.020,-.133),(.0001,-.136)],BULB,24)
    for k in range(3): a=2*math.pi*k/3; bolt((.065*math.cos(a),.065*math.sin(a),-.2355),.006)
    count('faro_campana')
def faro_proiettore():
    piece('faro_proiettore'); box('corpo',(0,0,0),(.52,.40,.075),STEEL,.014,2)
    for k in range(13 if HI else 0): box('aletta',(-.225+k*.0375,0,.062),(.004,.35,.052),STEEL,0)
    box('cornice',(0,0,-.040),(.50,.38,.012),GREY,.006); box('vetro',(0,0,-.0465),(.455,.335,.003),LENS if HI else LED,0)
    for a in range(8 if HI else 0):
        for b in range(6): dot((-.189+a*.054,-.135+b*.054,-.0485),.019)
    for sx in(-1,1):
        for sy in(-1,1): cyl('vite',(sx*.238,sy*.178,-.047),.006,.004,INOX,seg=8)
        box('staffa',(sx*.285,0,.09),(.006,.045,.22),ZN,.002); cyl('perno',(sx*.275,0,0),.02,.03,ZN,'X',12); bolt((sx*.288,0,0),.011,'X',sx)
    box('staffa_su',(0,0,.20),(.576,.045,.006),ZN,.002); count('faro_proiettore')

# ---------- esportazione: vertici per gruppo di materiale
# (questa parte e gli strumenti qui sopra li usano anche generate_structures3d.py, generate_equipment3d.py, generate_bar3d.py)
# Facoltativi: 'u', coordinate della texture (mesh con lo strato UV 'u', in 4096esimi); 'l', luce calda sul vertice (funzione LUX)
LUX=None
def export(name):
    dg=bpy.context.evaluated_depsgraph_get(); G={}
    for o in bpy.data.collections[name].objects:
        e=o.evaluated_get(dg); me=e.to_mesh(); me.calc_loop_triangles(); M=o.matrix_world; N=M.to_3x3().inverted().transposed(); cn=me.corner_normals; UV=me.uv_layers.get('u')
        for t in me.loop_triangles:
            m=o.data.materials[t.material_index if t.material_index<len(o.data.materials) else 0]; g=G.setdefault(m['g'],({},[],[])); 
            for vi,li in zip(t.vertices,t.loops):
                p=M@me.vertices[vi].co; n=(N@V(cn[li].vector)).normalized(); k=(round(p.x*SC),round(p.z*SC),round(-p.y*SC),round(n.x*127),round(n.z*127),round(-n.y*127),m['i'])+((round(UV.data[li].uv[0]*4096),round(UV.data[li].uv[1]*4096)) if UV else (0,0))+((round(255*max(0,min(1,LUX(p,n)))),) if LUX else ())
                g[2].append(g[0].setdefault(k,len(g[0])))
        e.to_mesh_clear()
    out={}; b=lambda a:base64.b64encode(a.tobytes()).decode()
    for g,(v,_,ix) in G.items():
        a=np.array(list(v),dtype=int); assert len(a)<65536 and abs(a[:,:3]).max()<32767
        out[g]={'p':b(a[:,:3].astype('<i2')),'n':b(a[:,3:6].astype(np.int8)),'c':b(a[:,6].astype(np.uint8)),'i':b(np.array(ix,'<u2'))}
        if a[:,7:9].any(): out[g]['u']=b(a[:,7:9].astype('<i2'))
        if LUX: out[g]['l']=b(a[:,9].astype(np.uint8))
    return out
OUT={}
for HI in(True,False):
    laptop(); panca(); parete(); vetro_mod(); guida(); faro_pannello(); faro_pannello(1,'faro_modulo'); faro_ufo(); faro_campana(); faro_proiettore()
    q='hi' if HI else 'lo'
    for n in('laptop','panchina','parete','vetro','guida','faro_pannello','faro_modulo','faro_ufo','faro_campana','faro_proiettore'): OUT.setdefault(n,{})[q]=export(n+'_'+q)
js='// --- src/graphics/Fittings3DModel.js ---\n// Generato da tools/generate_fittings3d.py: non modificare a mano.\nwindow.HIL_FITTINGS_MODEL = '+json.dumps({'scale':1/SC,'palette':PAL,'pieces':OUT},separators=(',',':'))+';\n'
open(R+'/src/graphics/Fittings3DModel.js','w',encoding='utf8',newline='\n').write(js); print('TRIANGOLI scritto',len(js)//1024,'KB')
x=0
for c in list(S.collection.children):
    for o in c.objects: o.location.x+=x*1.6
    x+=1
bpy.context.preferences.filepaths.save_version=0; bpy.ops.wm.save_as_mainfile(filepath=R+'/models/arredi.blend',compress=True)
