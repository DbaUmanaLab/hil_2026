"""Legni del lato panchine di Asiago: materiali a nodi di Blender (venature, nodi, fessure, fughe) cotti in immagini con Cycles.
  legno_perline     perline di abete orizzontali, 2,4 x 1,2 m, 8 tavole      legno_doghe   doghe strette, 2,4 x 1,2 m, 12 tavole (nel gioco in verticale)
  legno_compensato  pannelli di compensato bullonati, 2,4 x 1,2 m             legno_trave   travi squadrate, 2,4 x 0,6 m, due travi
Per ognuno <nome>.jpg (colore) e <nome>_n.jpg (rilievo). Si ripetono senza stacchi nei due versi.
Uscite: assets/textures/asiago/legno_*.jpg, models/asiago_legni.blend.   Uso:  blender -b --factory-startup -P tools/generate_asiago_materials.py -- . [nome]
"""
import bpy,sys,os,math,random
A=sys.argv[sys.argv.index('--')+1:]; R=os.path.abspath(A[0]); O=os.environ.get('HIL_OUT') or R; ONLY=A[1:]
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.samples=int(os.environ.get('HIL_SAMPLES') or 4); S.cycles.use_denoising=False; S.view_settings.view_transform='Standard'
S.render.bake.margin=0
def scheda():                  # la scheda grafica, se c'è: in un attimo invece che in minuti
    P=bpy.context.preferences.addons['cycles'].preferences
    for k in('OPTIX','CUDA','HIP','ONEAPI'):
        try: P.compute_device_type=k
        except TypeError: continue
        P.get_devices(); D=[d for d in P.devices if d.type==k]
        if D:
            for d in P.devices: d.use=d.type==k
            return k
Q=scheda(); S.cycles.device='GPU' if Q else 'CPU'; print('COTTO con',Q or 'CPU',flush=True); RID=int(os.environ.get('HIL_RID') or 1)
T=None
class X:                       # espressioni -> nodi Math
    def __init__(s,k): s.k=k
    def op(a,o,*b,clamp=False):
        n=T.nodes.new('ShaderNodeMath'); n.operation=o; n.use_clamp=clamp
        for i,v in enumerate((a,)+b):
            if isinstance(v,X): T.links.new(v.k,n.inputs[i])
            else: n.inputs[i].default_value=v
        return X(n.outputs[0])
    def __add__(a,b): return a.op('ADD',b)
    __radd__=__add__
    def __mul__(a,b): return a.op('MULTIPLY',b)
    __rmul__=__mul__
    def __sub__(a,b): return a.op('SUBTRACT',b)
    def __rsub__(a,b): return a.op('MULTIPLY_ADD',-1.,b)
    def __truediv__(a,b): return a.op('DIVIDE',b)
    def __pow__(a,b): return a.op('POWER',b)
def sin(a): return a.op('SINE')
def cos(a): return a.op('COSINE')
def sqrt(a): return a.op('SQRT')
def ab(a): return a.op('ABSOLUTE')
def smooth(a,lo,hi):           # 0..1
    n=T.nodes.new('ShaderNodeMapRange'); n.interpolation_type='SMOOTHSTEP'; T.links.new(a.k,n.inputs['Value'])
    inv=lo>hi
    if inv: lo,hi=hi,lo
    n.inputs['From Min'].default_value=lo; n.inputs['From Max'].default_value=hi
    if inv: n.inputs['To Min'].default_value=1; n.inputs['To Max'].default_value=0
    return X(n.outputs['Result'])
def noise(x,y,z,w,det=3.,rough=.55,dist=0.):
    c=T.nodes.new('ShaderNodeCombineXYZ')
    for i,v in enumerate((x,y,z)):
        if isinstance(v,X): T.links.new(v.k,c.inputs[i])
        else: c.inputs[i].default_value=v
    n=T.nodes.new('ShaderNodeTexNoise'); n.noise_dimensions='4D'; n.inputs['Scale'].default_value=1; n.inputs['Detail'].default_value=det; n.inputs['Roughness'].default_value=rough; n.inputs['Distortion'].default_value=dist
    T.links.new(c.outputs[0],n.inputs['Vector'])
    if isinstance(w,X): T.links.new(w.k,n.inputs['W'])
    else: n.inputs['W'].default_value=w
    return X(n.outputs[0])
def white(a,k=0.):
    n=T.nodes.new('ShaderNodeTexWhiteNoise'); n.noise_dimensions='1D'; T.links.new((a+k).k,n.inputs['W']); return X(n.outputs['Value'])
def mix(f,a,b,mode='MIX'):
    n=T.nodes.new('ShaderNodeMix'); n.data_type='RGBA'; n.blend_type=mode
    if isinstance(f,X): T.links.new(f.k,n.inputs[0])
    else: n.inputs[0].default_value=f
    for i,v in((6,a),(7,b)):
        if isinstance(v,tuple): n.inputs[i].default_value=(*v,1)
        else: T.links.new(v,n.inputs[i])
    return n.outputs[2]
def grey(x):
    c=T.nodes.new('ShaderNodeCombineColor')
    for i in range(3): T.links.new(x.k,c.inputs[i])
    return c.outputs[0]
L=2.4
def coords():
    c=T.nodes.new('ShaderNodeTexCoord'); s=T.nodes.new('ShaderNodeSeparateXYZ'); T.links.new(c.outputs['Object'],s.inputs[0]); return X(s.outputs[0]),X(s.outputs[1])
def legno(H,n,pale,dark,knots,ring=150.,gap=.0022,tint=.16,cracks=0.,seed=3):
    """tavole lungo u; restituisce (colore, altezza)"""
    U,VV=coords(); w=H/n; a=U*(2*math.pi/L); q=L/2/math.pi; cu=cos(a)*q; su=sin(a)*q
    b=(VV/w).op('FLOOR'); t=(VV/w).op('FRACT')-.5; v=t*w; s1=white(b,seed+.5); s2=white(b,seed+20.5); s3=white(b,seed+40.5); W=s1*91.
    warp=X(T.nodes.new('ShaderNodeValue').outputs[0]); kn=None; kr=None; rnd=random.Random(seed)
    for i in range(knots):                                 # nodi: la vena gli gira attorno
        bi=rnd.randrange(n); u0=rnd.random()*L; v0=(bi+.5+rnd.uniform(-.28,.28))*w; r=rnd.uniform(.006,.0135)*(1.5 if w>.2 else 1)
        du=ab((U-u0+L*1.5).op('MODULO',L)-L/2); dv=VV-v0; same=smooth(ab(dv),w*.9,w*.5)
        d=sqrt(du*du*.45+dv*dv); g=(d*d*(-1/(r*2.6)**2)).op('EXPONENT')*same; warp=warp+g*(r*1.5)
        k=smooth(d+(noise(cu*40,su*40,VV*40,i*3.1,1.)-.5)*r*.5,r*1.08,r*.82)*same; kn=k if kn is None else kn.op('MAXIMUM',k); f=d*same; kr=k*d if kr is None else kr+k*d
    c0=(s2-.5)*w*1.3; h=noise(cu*.9,su*.9,s3*9.,W,2.)*.16+.004
    wob=(noise(cu*2.2,su*2.2,VV*9,W+5.,2.)-.5)*.022
    r=sqrt((v-c0)*(v-c0)+h*h*.55)+wob+warp
    sw=sin(r*(2*math.pi*ring))*.5+.5; lat=sw**2.6
    fib=noise(cu*7,su*7,VV*520,W,3.,.6); fib2=noise(cu*2.5,su*2.5,VV*95,W+9,3.)
    wide=noise(cu*1.1,su*1.1,VV*6,W+31,3.)
    col=mix(lat*.62+fib2*.18,pale,dark); col=mix((fib-.35)*.55,col,tuple(x*.55 for x in dark)); col=mix(wide*.35,col,tuple(x*.86 for x in pale))
    ht=lat*.25+fib*.25
    if kn is not None:
        kc=mix(sin(kr*1700.)*.5+.5,(.16,.055,.017),(.075,.024,.008)); col=mix(kn*.92,col,kc); ht=ht-kn*.35
    br=1-tint/2+s1*tint; col=mix(1.,col,grey(br),'MULTIPLY')
    warm=mix(s2*.5,(1,1,1),(1.,.88,.72)); col=mix(1.,col,warm,'MULTIPLY')
    if cracks:                                             # fessure da ritiro, lungo la vena
        z=noise(cu*.8,su*.8,VV*26,W+70,1.5,.4); ck=smooth(ab(z-.5),.011,.002)*smooth(noise(cu*1.6,su*1.6,VV*3,W+50,1.),.55,.66); col=mix(ck*cracks,col,(.03,.012,.005)); ht=ht-ck*1.2
    e=(.5-ab(t))*w; j=smooth(e,gap*.5,gap*1.9) if gap else None
    if j is not None: col=mix(j,(.045,.018,.007),col); ht=ht+smooth(e,0.,gap*3.2)*1.5
    return col,ht
def perline(): return legno(1.2,8,(.64,.325,.125),(.37,.145,.042),15,seed=3)
def doghe(): return legno(1.2,12,(.52,.275,.105),(.31,.128,.038),17,gap=.0034,tint=.12,seed=11)
def trave(): return legno(.6,2,(.66,.370,.155),(.43,.190,.060),9,ring=120.,gap=.0016,cracks=.85,tint=.10,seed=5)
def compensato():
    H=1.2; U,VV=coords(); a=U*(2*math.pi/L); q=L/2/math.pi; cu=cos(a)*q; su=sin(a)*q; bb=VV*(2*math.pi/H); p=H/2/math.pi; cv=cos(bb)*p; sv=sin(bb)*p
    n4=lambda f,g,w,d=3.: noise(cu*f,su*f,cv*g,sv*g+w,d)            # periodico nei due versi
    base=n4(.75,3.1,0.,2.); fiam=sin(base*(2*math.pi*15)+(n4(9.,30.,4.)-.5)*1.6)*.5+.5
    fib=noise(cu*9,su*9,VV*430,2.,3.); mac=n4(2.2,3.6,9.,4.); mac2=n4(6.,8.,15.,2.)
    col=mix((fiam**1.7)*.6,(.37,.195,.082),(.185,.078,.026)); col=mix((fib-.35)*.7,col,(.11,.045,.016)); col=mix(smooth(mac,.50,.72)*.42,col,(.20,.092,.036)); col=mix(smooth(mac2,.60,.74)*.30,col,(.46,.27,.13))
    ht=fiam*.25+fib*.4; rnd=random.Random(8); dots=None
    P=[(.10+.55*i,y) for i in range(5) for y in(.09,.60,1.11)]+[(rnd.random()*2.3+.05,rnd.random()*1.1+.05) for _ in range(9)]
    for i,(x,y) in enumerate(P):                           # bulloni del pannello e qualche nodo
        dx=U-x; dy=VV-y; d=sqrt(dx*dx+dy*dy); R0=.0105 if i<15 else rnd.uniform(.006,.016); k=smooth(d,R0*1.15,R0*.8); dots=k if dots is None else dots.op('MAXIMUM',k)
    col=mix(dots*.9,col,(.035,.016,.008)); ht=ht-dots*.8
    e=(H/2-ab(VV-H/2)).op('MINIMUM',L/2-ab(U-L/2)); j=smooth(e,.0012,.005); col=mix(j,(.03,.013,.006),col); ht=ht+smooth(e,0.,.008)*1.4
    return col,ht
TEX=dict(legno_perline=(perline,1.2,1536,768),legno_doghe=(doghe,1.2,1536,768),legno_compensato=(compensato,1.2,1536,768),legno_trave=(trave,.6,1536,384))
D=O+'/assets/textures/asiago/'; os.makedirs(D,exist_ok=True); y0=0
for name,(fn,H,w,h) in TEX.items():
    if ONLY and name not in ONLY: continue
    w//=RID; h//=RID
    me=bpy.data.meshes.new(name); me.from_pydata([(0,0,0),(L,0,0),(L,H,0),(0,H,0)],[],[(0,1,2,3)]); uv=me.uv_layers.new(name='u')
    for l,c in zip(uv.data,((0,0),(1,0),(1,1),(0,1))): l.uv=c
    o=bpy.data.objects.new(name,me); S.collection.objects.link(o); o.location.y=y0; y0+=H+.2
    m=bpy.data.materials.new(name); m.use_nodes=True; T=m.node_tree; me.materials.append(m); P=T.nodes['Principled BSDF']; OUT=T.nodes['Material Output']; P.inputs['Roughness'].default_value=.62
    col,ht=fn(); T.links.new(col,P.inputs['Base Color']); bp=T.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.55; bp.inputs['Distance'].default_value=.0016; T.links.new(ht.k,bp.inputs['Height']); T.links.new(bp.outputs[0],P.inputs['Normal'])
    em=T.nodes.new('ShaderNodeEmission'); T.links.new(col,em.inputs[0]); ti=T.nodes.new('ShaderNodeTexImage'); T.nodes.active=ti; o.select_set(True); bpy.context.view_layer.objects.active=o
    for suf,kind in(('','EMIT'),('_n','NORMAL')):
        im=bpy.data.images.new(name+suf,w,h); im.colorspace_settings.name='Non-Color' if suf else 'sRGB'; ti.image=im
        T.links.new(em.outputs[0] if kind=='EMIT' else P.outputs[0],OUT.inputs['Surface']); bpy.ops.object.bake(type=kind)
        im.filepath_raw=D+name+suf+'.jpg'; im.file_format='JPEG'; im.save(quality=90)
    T.links.new(P.outputs[0],OUT.inputs['Surface']); T.nodes.remove(ti); o.select_set(False); print('COTTO',name,len(T.nodes),'nodi',flush=True)
if not ONLY:
    os.makedirs(O+'/models',exist_ok=True); bpy.context.preferences.filepaths.save_version=0; bpy.ops.wm.save_as_mainfile(filepath=O+'/models/asiago_legni.blend',compress=True)
