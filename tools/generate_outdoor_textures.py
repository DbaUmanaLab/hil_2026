"""Immagini per gli esterni dei palazzetti, renderizzate in Blender (EEVEE):
  foglie.png        8 rametti con la trasparenza (4 x 2): olivo, pino, ficus, tiglio, abete, palma, cipresso, betulla
  stanze_notte.jpg  16 finestre viste da fuori (4 x 4): dieci stanze con le luci accese, sei al buio
  stanze_giorno.jpg le stesse di giorno, con il cielo riflesso nel vetro
Le usano i modelli di tools/generate_outdoor3d.py. Uscita: assets/textures/outdoor/.
Uso:  blender -b --factory-startup -P tools/generate_outdoor_textures.py -- . [foglie|notte|giorno]
"""
import bpy,bmesh,math,random,sys,os
import numpy as np
from mathutils import Vector as V,Matrix
A=sys.argv[sys.argv.index('--')+1:]; R=os.path.abspath(A[0]); OUT=R+'/assets/textures/outdoor/'; COSA=A[1:] or ['foglie','notte','giorno']
TMP=os.path.join(bpy.app.tempdir,'c.png')
def nuova(w,h,sp,trasp):
    S=bpy.context.scene; r=S.render; r.engine='BLENDER_EEVEE'; S.eevee.taa_render_samples=sp; S.eevee.use_raytracing=True
    for x in (bpy.data.objects,bpy.data.meshes,bpy.data.materials,bpy.data.lights,bpy.data.cameras,bpy.data.worlds): [x.remove(k) for k in list(x)]
   
    r.resolution_x,r.resolution_y=w,h; r.film_transparent=trasp; r.image_settings.file_format='PNG'; r.image_settings.color_mode='RGBA'; r.filepath=TMP; S.view_settings.view_transform='Standard'
    S.world=bpy.data.worlds.new('w'); S.world.use_nodes=True; return S
def cielo(S,c,k): b=S.world.node_tree.nodes['Background']; b.inputs[0].default_value=(*c,1); b.inputs[1].default_value=k
def mat(c,r=.6,em=0,tr=0):
    m=bpy.data.materials.new('m'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=r
    if em: b.inputs['Emission Color'].default_value=(*c,1); b.inputs['Emission Strength'].default_value=em
    if tr: b.inputs['Transmission Weight'].default_value=tr
    return m
def mesh(n,vs,fs,m,mi=None):
    me=bpy.data.meshes.new(n); me.from_pydata(vs,[],fs); [me.materials.append(x) for x in (m if isinstance(m,list) else [m])]
    if mi: me.polygons.foreach_set('material_index',mi)
    o=bpy.data.objects.new(n,me); bpy.context.scene.collection.objects.link(o); return o
def box(c,s,m,rz=0):
    x,y,z=(k/2 for k in s); vs=[(a*x,b*y,d*z) for a in(-1,1) for b in(-1,1) for d in(-1,1)]
    o=mesh('b',vs,[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],m); o.location=c; o.rotation_euler=(0,0,rz); return o
def cam(S,loc,to,orto=None,lens=50):
    c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); S.collection.objects.link(o); o.location=loc; o.rotation_euler=(V(to)-V(loc)).to_track_quat('-Z','Y').to_euler(); S.camera=o
    if orto: c.type='ORTHO'; c.ortho_scale=orto
    else: c.lens=lens
    return o
def luce(S,t,loc,e,c,size=.2,rot=None):
    l=bpy.data.lights.new('l',t); l.energy=e; l.color=c
    if t=='SUN': l.angle=.3
    else: l.shadow_soft_size=size
    o=bpy.data.objects.new('l',l); o.location=loc; S.collection.objects.link(o)
    if rot: o.rotation_euler=rot
def scatta():
    bpy.ops.render.render(write_still=True); i=bpy.data.images.load(TMP,check_existing=False); w,h=i.size; a=np.empty(w*h*4,np.float32); i.pixels.foreach_get(a); bpy.data.images.remove(i); return a.reshape(h,w,4)   # riga 0 in basso
def salva(a,n,png):
    h,w=a.shape[:2]; i=bpy.data.images.new('o',w,h,alpha=png); i.pixels.foreach_set(a.astype(np.float32).ravel()); i.filepath_raw=OUT+n; i.file_format='PNG' if png else 'JPEG'
    s=bpy.context.scene.render.image_settings; s.quality=88; i.save(quality=88) if not png else i.save(); print('scritto',n,w,h,os.path.getsize(OUT+n)//1024,'KB',flush=True)

# ---------- rametti: base in basso al centro, crescono verso l'alto nel piano XZ
def foglia(L,W,piega=.25,punta=1):          # sagoma con la nervatura, lungo +Y
    P=[(0,0,0),(-W*.42,L*.28,W*piega),(-W*.5,L*.52,W*piega),(-W*.28,L*.80,W*piega*.6),(0,L,0),(W*.28,L*.80,W*piega*.6),(W*.5,L*.52,W*piega),(W*.42,L*.28,W*piega),(0,L*.28,0),(0,L*.52,0),(0,L*.80,0)]
    return P,[(0,8,1),(1,8,9,2),(2,9,10,3),(3,10,4),(0,7,8),(7,6,9,8),(6,5,10,9),(5,4,10)]
class Ramo:
    def __init__(s,rnd): s.v=[]; s.f=[]; s.m=[]; s.r=rnd
    def leaf(s,p,a,L,W,mi,tilt=.7):
        P,F=foglia(L,W); M=Matrix.Translation(p)@Matrix.Rotation(a,4,'Y')@Matrix.Rotation(math.pi/2,4,'X')@Matrix.Rotation(s.r.uniform(-tilt,tilt),4,'Y')@Matrix.Rotation(s.r.uniform(-tilt*.6,tilt*.6),4,'X'); n=len(s.v)
        s.v+=[M@V(q) for q in P]; s.f+=[tuple(i+n for i in f) for f in F]; s.m+=[mi]*len(F)
    def stelo(s,P,r):
        for a,b in zip(P,P[1:]):
            d=(b-a).normalized(); w=V((d.z,0,-d.x))*r; n=len(s.v); s.v+=[a-w,a+w,b+w*.8,b-w*.8]; s.f.append((n,n+1,n+2,n+3)); s.m.append(0)
def curva(p,a,L,rnd,k=8,g=.10):
    P=[V(p)]
    for i in range(k): a+=rnd.uniform(-g,g); P.append(P[-1]+V((math.sin(a),0,math.cos(a)))*L/k)
    return P,a
def rametto(tipo,rnd):
    R_=Ramo(rnd)
    if tipo in('olivo','ficus','tiglio','betulla'):
        L,W,n,per,ang={'olivo':(.13,.030,13,13,.7),'ficus':(.135,.066,12,9,.85),'tiglio':(.145,.115,12,7,.9),'betulla':(.085,.062,14,10,.8)}[tipo]
        for k in range(n):
            a=(k/(n-1)-.5)*2.5+rnd.uniform(-.1,.1); P,e=curva((rnd.uniform(-.03,.03),0,.02+rnd.uniform(0,.12)),a*.75,.80*(1-.22*abs(a)),rnd); y=rnd.uniform(-.05,.05)
            for q in P: q.y=y
            R_.stelo(P,.005)
            for i in range(1,len(P)):
                d=P[i]-P[i-1]; ad=math.atan2(d.x,d.z)
                for j in range(max(2,per//4)):
                    for s in(-1,1): R_.leaf(P[i-1].lerp(P[i],j/max(2,per//4))+V((0,rnd.uniform(-.05,.05),0)),ad+s*rnd.uniform(ang*.6,ang*1.3),L*rnd.uniform(.75,1.15),W*rnd.uniform(.85,1.1),rnd.choice((1,1,2,3)))
            R_.leaf(P[-1],e,L,W,2)
    elif tipo in('pino','abete','cipresso'):
        if tipo=='pino':
            for k in range(13):
                a=(k/12-.5)*2.5; P,e=curva((0,0,.03),a*.8,rnd.uniform(.5,.68),rnd,6); R_.stelo(P,.009)
                for i in range(2,len(P)):
                    for j in range(26): R_.leaf(P[i],e+rnd.uniform(-1.25,1.25),rnd.uniform(.15,.24),.0085,rnd.choice((1,2,3)),.3)
        elif tipo=='abete':
            P,e=curva((0,0,.0),0,.95,rnd,14,.03); R_.stelo(P,.012)
            for i in range(1,len(P)):
                for s in(-1,1):
                    l=.46*(1-i/len(P))**.7+.06; Q,b=curva(P[i],s*rnd.uniform(.85,1.05),l,rnd,8,.06); R_.stelo(Q,.006)
                    for q in Q:
                        for t in(-1,1):
                            for j in range(3): R_.leaf(q+V((0,rnd.uniform(-.02,.02),0)),b+t*rnd.uniform(.4,1.0),rnd.uniform(.045,.075),.010,rnd.choice((1,1,2,3)),.3)
        else:
            for k in range(26):
                a=(k/25-.5)*1.5; P,e=curva((rnd.uniform(-.16,.16),0,rnd.uniform(0,.30)),a*.6,rnd.uniform(.45,.66),rnd,9,.12); R_.stelo(P,.008)
                for q in P[1:]:
                    for j in range(7): R_.leaf(q,e+rnd.uniform(-.9,.9),rnd.uniform(.05,.095),.022,rnd.choice((1,1,2,3)),.4)
    else:                                   # fronda di palma: rachide e foglioline a V
        P=[V((0,0,.98*i/24)) for i in range(25)]; R_.stelo(P,.012)
        for i in range(1,96):
            t=i/96; z=.98*t; l=.47*math.sin(math.pi*min(1,.16+t*.86))**.7
            for s in(-1,1): R_.leaf(V((0,rnd.uniform(-.01,.01),z)),s*(1.12-.75*t+rnd.uniform(-.06,.06)),l*rnd.uniform(.9,1.05),.026,rnd.choice((1,2,3)),.35)
    return R_
if 'foglie' in COSA:
    C=512; at=np.zeros((C*2,C*4,4),np.float32)
    TINTE=dict(olivo=((.10,.13,.07),(.16,.20,.12),(.30,.34,.25)),pino=((.030,.075,.022),(.055,.12,.035),(.09,.16,.05)),ficus=((.022,.065,.016),(.04,.11,.025),(.075,.16,.04)),tiglio=((.045,.11,.018),(.085,.18,.030),(.15,.26,.05)),
        abete=((.016,.050,.026),(.028,.075,.036),(.05,.11,.05)),palma=((.05,.095,.025),(.085,.15,.035),(.14,.20,.055)),cipresso=((.018,.050,.020),(.032,.078,.030),(.055,.11,.04)),betulla=((.08,.14,.02),(.14,.22,.035),(.24,.31,.06)))
    for i,(t,c) in enumerate(TINTE.items()):
        S=nuova(C,C,24,True); cielo(S,(.75,.85,1),.9); r=rametto(t,random.Random(11+i)); mesh(t,r.v,r.f,[mat((.10,.075,.05))]+[mat(k,.55) for k in c],r.m)
        luce(S,'SUN',(0,0,0),3.2,(1,.95,.85),rot=(math.radians(50),0,math.radians(25))); cam(S,(0,-5,.53),(0,0,.53),1.20); a=scatta(); rgb,al=a[...,:3],a[...,3:]
        rgb=np.where(al>.02,rgb,0); m=(al>.35).astype(np.float32); f=rgb*m; w=m.copy()           # il colore si allarga sotto il trasparente: niente bordi scuri nelle mipmap
        for _ in range(40):
            nf=sum(np.roll(f,s,x) for s in(-1,1) for x in(0,1)); nw=sum(np.roll(w,s,x) for s in(-1,1) for x in(0,1)); g=(w<.5)&(nw>0); f=np.where(g,nf/np.maximum(nw,1e-6),f); w=np.where(g,1,w)
        f=np.where(w>.5,f,(rgb*m).sum((0,1))/max(1,m.sum())); at[C*(1-i//4):C*(2-i//4),C*(i%4):C*(i%4+1)]=np.concatenate([f,al],2); print(t,'copertura %.2f'%m.mean(),flush=True)
    a=at[...,3:]; q=lambda x: (x[::2,::2]+x[1::2,::2]+x[::2,1::2]+x[1::2,1::2])/4
    salva(np.concatenate([q(at[...,:3]),q(a)],2),'foglie.png',True)       # meta' misura: gli alberi si vedono da lontano

# ---------- stanze: il vetro e' in y=0, la stanza verso +Y; si guarda da sotto, come dalla strada
MURI=[(.78,.66,.48),(.70,.72,.66),(.55,.62,.70),(.80,.58,.46),(.74,.70,.62),(.62,.70,.58)]
def tende(m,q,W=1.5,H=2.0):                 # q = quanto e' chiusa ogni meta'
    for s in(-1,1):
        n=40; w=W/2*q; vs=[]; 
        for i in range(n+1): x=s*(W/2+.05-w*i/n); y=.10+.035*math.sin(i*1.35); vs+=[(x,y,-.05),(x,y,H+.05)]
        mesh('tenda',vs,[(2*i,2*i+2,2*i+3,2*i+1) for i in range(n)],m)
def stanza(i,notte):
    rnd=random.Random(100+i); W,H,D=3.4,2.75,3.8; z0=-.45; mu=mat(MURI[i%6],.8); bi=mat((.80,.79,.75),.8); le=mat((.30,.17,.08),.5); sc=mat((.10,.09,.09),.6); col=mat([(.45,.08,.06),(.08,.20,.35),(.55,.40,.12),(.12,.28,.16)][i%4],.8)
    box((0,D,z0+H/2),(W,.05,H),mu); [box((s*W/2,D/2,z0+H/2),(.05,D,H),mu) for s in(-1,1)]; box((0,D/2,z0+H),(W,D,.05),bi); box((0,D/2,z0),(W,D,.05),le)
    box((0,-.05,-.6),(W,.1,1.2),sc); box((0,-.05,2.6),(W,.1,1.2),sc); [box((s*1.75,-.05,1),(2,.1,3),sc) for s in(-1,1)]
    T=lambda c,a=1: mat(c,.9)
    def libreria(x,y,n=5):
        box((x,y,z0+1.1),(1.1,.30,2.2),le)
        for f in range(n):
            u=x-.48
            while u<x+.45: w=rnd.uniform(.03,.07); h=rnd.uniform(.20,.31); box((u,y-.17,z0+.18+f*.42+h/2),(w,.10,h),mat([rnd.uniform(.05,.6) for _ in range(3)],.7)); u+=w+.006
    def quadro(x,z,w,h): box((x,D-.05,z),(w,.04,h),sc); box((x,D-.08,z),(w-.08,.03,h-.08),mat([rnd.uniform(.2,.8) for _ in range(3)],.6))
    def sospesa(x,y,z,e,c):
        box((x,y,(z+z0+H)/2),(.015,.015,z0+H-z),sc); bpy.ops.mesh.primitive_uv_sphere_add(radius=.17,location=(x,y,z)); bpy.context.object.data.materials.append(mat(c,.4,9 if notte else 0)); bpy.context.object.visible_shadow=False
        if notte: luce(bpy.context.scene,'POINT',(x,y,z-.25),e,c,.2)
    caldo,neutro,freddo=(1,.62,.30),(1,.80,.56),(.80,.90,1)
    k=i if notte else i
    if i==0: sospesa(.1,1.7,1.55,75,caldo); libreria(-1.05,D-.25); quadro(.8,1.25,.9,.6); box((.6,D-.7,z0+.45),(1.7,.8,.5),col); tende(T((.80,.74,.62)),.28)
    elif i==1:
        for f in(.45,1.75): box((0,D-.22,z0+f),(3.2,.45,.75),bi); [box((-1.3+.65*q,D-.46,z0+f),(.012,.02,.72),sc) for q in range(5)]
        box((0,D-.3,z0+.87),(3.2,.6,.04),sc); box((1.0,D-.45,z0+1.1),(.4,.3,.3),sc); sospesa(-.3,1.9,1.50,95,neutro)
    elif i==2:
        box((-.5,D-.15,z0+1.2),(1.35,.06,.78),mat((.25,.45,1),.3,5 if notte else 0)); box((-.5,D-.3,z0+.4),(1.9,.45,.45),le); quadro(1.0,1.2,.4,.6); tende(T((.30,.36,.46)),.22)
        if notte: luce(bpy.context.scene,'POINT',(-.4,D-.6,z0+1.2),38,(.35,.55,1),.4)
    elif i==3: 
        box((.7,D-.45,z0+.95),(.32,.32,.30),mat(caldo,.6,8 if notte else 0)); box((.7,D-.45,z0+.4),(.45,.4,.7),le); box((-.6,D-.9,z0+.45),(1.7,1.8,.55),col); box((-.6,D-.12,z0+.9),(1.8,.1,1.0),le); quadro(-.6,1.55,1.1,.5); tende(T((.75,.60,.55)),.45)
        if notte: luce(bpy.context.scene,'POINT',(.7,D-.8,z0+1.35),42,caldo,.15)
    elif i in(4,10): tende(mat([(.90,.72,.46),(.75,.55,.50)][i==10],.9,0,.0),1.04); sospesa(0,1.2,1.5,60,caldo); [setattr(m,'blend_method','HASHED') for m in ()]
    elif i==5: libreria(-1.05,D-.25); libreria(.1,D-.25); box((1.05,D-1.2,z0+.72),(.8,1.4,.05),le); box((1.05,D-1.3,z0+1.05),(.55,.03,.34),mat((.6,.8,1),.3,3 if notte else 0)); sospesa(.9,2.0,1.35,60,neutro)
    elif i==6: 
        for q in range(9): box((.2,1.3+q*.27,z0+.09+q*.18),(1.9,.27,.18),bi)
        box((0,1.6,z0+H-.06),(.9,.25,.06),mat(freddo,.4,12 if notte else 0))
        if notte: luce(bpy.context.scene,'POINT',(0,1.6,z0+H-.35),75,freddo,.3)
    elif i==7: sospesa(-.4,1.8,1.35,85,caldo); quadro(.5,1.2,1.2,.75); box((0,D-.6,z0+.4),(1.4,.9,.75),le); [box((0,.06,2.02-q*.055),(1.6,.02,.050),mat((.62,.58,.50),.6)) for q in range(20)]
    elif i==8: sospesa(.5,1.4,1.62,70,neutro); quadro(-.7,1.3,.7,.9); box((-.3,D-.6,z0+.45),(2.0,.8,.5),col); box((1.35,D-.4,z0+.7),(.35,.35,1.4),mat((.05,.16,.05),.8)); tende(T((.85,.84,.80)),.55)
    elif i==9: sospesa(-.6,1.6,1.55,55,caldo); sospesa(.6,1.6,1.45,55,caldo); box((0,1.9,z0+.75),(1.9,.9,.05),le); quadro(0,1.35,1.3,.8); box((1.3,D-.3,z0+1),(.6,.5,2),bi)
    elif i==11: tende(T((.42,.44,.48)),.7)
    elif i==12: [box((0,.06,2.02-q*.055),(1.6,.02,.050),mat((.50,.48,.44),.6)) for q in range(37)]
    elif i==13: tende(T((.66,.62,.55)),.3); libreria(.9,D-.25)
    elif i==14: tende(T((.70,.70,.70)),1.04)
    else: [box((0,.06,2.02-q*.055),(1.6,.02,.050),mat((.42,.36,.28),.6)) for q in range(12)]; quadro(0,1.1,.8,.6)
def tendina(i):                              # le tende chiuse lasciano passare la luce
    if i in(4,10,14):
        for o in bpy.data.objects:
            if o.name.startswith('tenda'):
                m=o.data.materials[0]; t=m.node_tree; b=t.nodes['Principled BSDF']; tl=t.nodes.new('ShaderNodeBsdfTranslucent'); tl.inputs[0].default_value=b.inputs['Base Color'].default_value; mx=t.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value=.6
                t.links.new(b.outputs[0],mx.inputs[1]); t.links.new(tl.outputs[0],mx.inputs[2]); t.links.new(mx.outputs[0],t.nodes['Material Output'].inputs[0])
for q in('notte','giorno'):
    if q not in COSA: continue
    w,h=256,320; at=np.zeros((h*4,w*4,4),np.float32)
    for i in range(16):
        S=nuova(w,h,40,False); buio=q=='notte'; cielo(S,(.10,.14,.26) if buio else (.62,.76,1),.10 if buio else 1.1); stanza(i,buio and i<11); tendina(i)
        if buio: luce(S,'POINT',(2,-5,-2),30,(1,.7,.4),.5)
        else: luce(S,'SUN',(0,0,0),1.6,(1,.95,.85),rot=(math.radians(58),0,math.radians(20)))
        cam(S,(0,-7.5,-.55),(0,0,1.0),lens=36*7.7/2.0); a=scatta()[...,:3]      # inquadra 1,6 x 2 m di finestra
        if not buio:                        # riflesso del cielo nel vetro, piu' forte in alto, con una sagoma di tetti
            y=np.linspace(0,1,h)[:,None]; x=np.linspace(0,1,w)[None,:]; tet=.34+.09*(np.sin(x*7+i)>0)+.05*(np.sin(x*17+i*2)>.3); sky=np.where(y>tet,1.0,.22)[...,None]*np.array([.55,.68,.82]); a=a*.34+sky*(.10+.34*y[...,None])
        if buio and i in(4,10): a=a*np.array([2.3,2.1,1.9])
        a=np.clip(a,0,1); at[h*(3-i//4):h*(4-i//4),w*(i%4):w*(i%4+1),:3]=a; at[...,3]=1; print(q,i,'media %.2f'%a.mean(),flush=True)
    salva(at,'stanze_%s.jpg'%q,False)
