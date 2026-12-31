"""Casetta di legno del bar di Cittadella, modellata in Blender in due livelli di dettaglio (hi, lo): colmo verso la tribuna, falde
basse e sporgenti, assi di bordo chiare e faretto al colmo, come nelle foto; dentro il banco, la macchina del caffè, le bottiglie.
Niente scritte.

Nel gioco la monta src/arenas/cittadella.js (HIL_FITTINGS.place). Uscite: src/graphics/Bar3DModel.js, models/casetta_bar.blend.
Origine a terra al centro; X di Blender = x del gioco, Z = y, Y = -z. Legno: gruppo 'w', texture common/bench_wood con UV proprie.
Uso:  blender -b --factory-startup -P tools/generate_bar3d.py -- .
"""
import sys,os
_t=os.path.join(os.path.abspath(sys.argv[sys.argv.index('--')+1]),'tools'); _src=open(_t+'/generate_fittings3d.py',encoding='utf8').read(); _st=open(_t+'/generate_structures3d.py',encoding='utf8').read()
exec(_src[:_src.index('# ---------- laptop')]); exec(_src[_src.index('LUX=None'):_src.index('OUT={}')]); exec(_st[_st.index('from mathutils import noise'):_st.index('# ---------- finestra')])
import random
RN=random.Random(7)
def wood(n,c): 
    x=mat(n,c,.62,0,g='w'); return x
LEG=[wood('tronco%d'%i,c) for i,c in enumerate(((.52,.22,.10),(.45,.185,.08),(.58,.26,.12),(.48,.20,.09)))]      # pareti: impregnante rossiccio
CHIA=[wood('chiaro%d'%i,c) for i,c in enumerate(((.95,.66,.36),(.88,.60,.32),(1,.72,.42)))]                        # bordi del tetto, cornici, banco
PERL=[wood('perlina%d'%i,c) for i,c in enumerate(((1,.80,.52),(.93,.74,.47),(1,.86,.58)))]                         # dentro
SCU=[wood('scuro%d'%i,c) for i,c in enumerate(((.20,.095,.05),(.17,.08,.042)))]
SHI=[g_('scandola%d'%i,c,'g',.92) for i,c in enumerate(((.105,.060,.045),(.085,.048,.038),(.125,.074,.055),(.095,.058,.048)))]
def asse(c,s,ms,bev=.006,M=None,cut=(),seg=1,ax=None):      # una tavola: venature sul lato lungo, ognuna presa da un listello diverso della foto
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,vec=s,verts=bm.verts)
    if bev and HI: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=min(bev,min(s)*.45),segments=seg,affect='EDGES',profile=.6)
    L=ax if ax is not None else max(range(3),key=lambda i:s[i]); uv=bm.loops.layers.uv.new('u'); k=RN.randrange(16); o=RN.random(); fl=RN.choice((-1,1))
    X=(Matrix.Translation(c)@(M or Matrix()))
    if cut:                                             # tagli (punto, normale) già nelle coordinate del pezzo finito
        I=X.inverted()
        for p,n in cut:
            q=I@V(p); m=(X.to_3x3().transposed()@V(n)).normalized(); r=bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=q,plane_no=m,clear_outer=True)
            e=[e for e in bm.edges if e.is_boundary]
            if e: bmesh.ops.holes_fill(bm,edges=e,sides=0)
    if not bm.faces: bm.free(); return
    bm.normal_update()
    for f in bm.faces:
        n=[abs(x) for x in f.normal]; a=n.index(max(n)); T=[i for i in range(3) if i!=a]
        for l in f.loops:
            p=l.vert.co
            if a==L: u,v=(k+.5)/16+max(-.03,min(.03,p[T[0]]/2.4*.4)),o+p[T[1]]*.1      # testa della tavola
            else: t=[i for i in T if i!=L][0]; w=s[t]; g=min(1,.14/w); u,v=(k+.5)/16+p[t]*g/2.4*fl,o+p[L]/2.4
            l[uv].uv=(u,v)
    bmesh.ops.transform(bm,matrix=X,verts=bm.verts); me=bpy.data.meshes.new('asse'); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free(); me.materials.append(RN.choice(ms)); ob=bpy.data.objects.new('asse',me); COL.objects.link(ob)
    if seg>1 and HI: me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(35))
    return ob
RZ=lambda a: Matrix.Rotation(a,4,'Z'); RY=lambda a: Matrix.Rotation(a,4,'Y'); RX=lambda a: Matrix.Rotation(a,4,'X')

BOT=[g_('vetro bottiglia%d'%i,c,'m',.12) for i,c in enumerate(((.03,.10,.035),(.18,.07,.015),(.55,.50,.42),(.32,.03,.02),(.60,.28,.03),(.05,.09,.16)))]
LAT=[g_('lattina%d'%i,c,'m',.3,.3) for i,c in enumerate(((.55,.02,.03),(.75,.33,.02),(.05,.16,.42),(.10,.32,.10),(.72,.72,.70)))]
ETI=g_('carta',(.80,.76,.66),'g'); CER=g_('ceramica',(.86,.85,.82),'m',.2); ROM=g_('macchina rossa',(.46,.025,.02),'m',.3); CAF=g_('caffe',(.05,.022,.01),'g'); INX=g_('acciaio',(.60,.61,.62),'m',.25,.6)
LUC=g_('luce calda',(1,.78,.48),'e'); FAR=g_('luce faro',(1,.93,.80),'e'); FRG=g_('luce frigo',(.62,.72,.80),'e'); PAN=g_('pane',(.62,.36,.13),'g'); SAL=g_('ripieno',(.50,.12,.07),'g'); INS=g_('insalata',(.18,.34,.06),'g'); SMA=g_('smalto',(.035,.075,.06),'m',.35); PAV=g_('pavimento',(.14,.115,.095),'g'); VTR=g_('vetrina',(1,1,1),'a')
def bottiglia(x,y,z,k,h=.29,r=.037):
    m=BOT[k%len(BOT)]; lathe('bottiglia',(x,y,z),[(r*.9,0),(r,.01),(r,h*.58),(r*.8,h*.68),(r*.36,h*.80),(r*.34,h*.97),(.0001,h)] if HI else [(r,0),(r,h*.6),(r*.35,h*.8),(.0001,h)],m,10 if HI else 15,50)
    if HI: lathe('eti',(x,y,z),[(r*1.02,h*.18),(r*1.02,h*.48)],ETI,10); cyl('tappo',(x,y,z+h),r*.42,.02,BOT[(k*5+3)%6] ,seg=8)
def tazza(x,y,z,r=.036,h=.062):
    lathe('tazza',(x,y,z),[(r*.55,0),(r*.9,h*.45),(r,h),(r*.9,h),(r*.75,h*.4),(.0001,h*.2)] if HI else [(r*.6,0),(r,h),(.0001,h)],CER,12)

CW,CL,DK,EA=4.4,5.2,.16,2.44        # larghezza (x), lunghezza (y), pavimento, filo della parete
PIT=math.tan(math.radians(19)); OE,OW,OG=.66,.24,.74     # sporti: verso la pista, verso la parete, sui frontoni
def casetta():
    RN.seed(7); piece('casetta'); hx,hy=CW/2,CL/2; H=.135; T=.075; n=17
    ridge=DK+n*H+hx*PIT; slope=lambda x: ridge-abs(x)*PIT
    # pavimento: pedana di assi e zoccolo
    box('zoccolo',(0,0,.05),(CW+.10,CL+.10,.10),CAF,0)
    for i in range(33): asse((-hx-.1+.07+i*.14,0,.13),(.134,CL+.36,.055),SCU,.005)
    box('pavimento',(0,0,DK+.003),(CW-.1,CL-.1,.006),PAV,0)
    # aperture: banco verso la tribuna (-Y), banco verso la pista (+X), porta di servizio dietro (+Y)
    z0,z1=DK+8*H,DK+15*H; B1=(-1.42,1.42); B2=(-1.36,1.76); PO=(-.55,.35)
    def parete(ax,sg,ap,az0,az1,off,trian):
        W=CW if ax==0 else CL; fix=sg*((hy if ax==0 else hx)-T/2); e=.13
        for k in range(n+(6 if trian else 0)):
            z=DK+H*(k+.5)-(0 if ax==0 else 0); a,b=-W/2-e,W/2+e
            if k>=n: q=(ridge-(z-H/2))/PIT; a,b=-q,q
            seg_=[(a,b)]
            if ap and az0-.01<z<az1+.01: seg_=[(a,ap[0]),(ap[1],b)]
            for u,v in seg_:
                if v-u<.05: continue
                c=((u+v)/2,fix,z) if ax==0 else (fix,(u+v)/2,z); s=(v-u,T,H+.003) if ax==0 else (T,v-u,H+.003)
                cut=[((0,0,ridge-.012),(sx*PIT,0,1)) for sx in(-1,1)] if k>=n-1 and trian else ()
                asse(c,s,LEG,.017,None,cut)
    parete(0,-1,B1,z0,z1,0,1); parete(0,1,PO,DK,DK+15*H,0,1); parete(1,1,B2,z0,z1,0,0); parete(1,-1,None,0,0,0,0)
    # cornici chiare delle aperture
    def cornice(ax,fix,a,b,c0,c1,sotto=1):
        w=.10; f=fix
        for u in(a+.0,b-.0): asse((u,f,(c0+c1)/2) if ax==0 else (f,u,(c0+c1)/2),(w,.12,c1-c0+.06) if ax==0 else (.12,w,c1-c0+.06),CHIA,.008)
        asse(((a+b)/2,f,c1+.035) if ax==0 else (f,(a+b)/2,c1+.035),(b-a+.30,.14,.11) if ax==0 else (.14,b-a+.30,.11),CHIA,.010)
    cornice(0,-hy+T/2-.01,*B1,z0,z1); cornice(1,hx-T/2+.01,*B2,z0,z1); cornice(0,hy-T/2+.01,*PO,DK,DK+15*H)
    # porta di servizio: doghe, traverse, maniglia
    pw=(PO[1]-PO[0]-.10)/6
    for i in range(6): asse((PO[0]+.05+pw*(i+.5),hy-.03,DK+.99),(pw-.004,.035,1.93),LEG,.005)
    for z in(.35,1.0,1.65): asse((sum(PO)/2,hy-.005,DK+z),(PO[1]-PO[0]-.16,.024,.11),CHIA,.004)
    box('piastra',(PO[0]+.14,hy+.012,DK+1.0),(.04,.008,.20),NERO,.002); pipe('maniglia',curva([(PO[0]+.14,hy+.01,DK+1.05),(PO[0]+.14,hy+.06,DK+1.05),(PO[0]+.26,hy+.06,DK+1.05)],.02,3),.009,NERO,8)
    # banchi: due assi ciascuno, mensole sotto
    zt=1.285
    for j in range(2): asse((.0,-hy-.20+.19*j,zt-.024),(3.22,.186,.048),CHIA,.009,None,(),2)
    for j in range(2): asse((hx+.20-.19*j,.20,zt-.024),(.186,3.50,.048),CHIA,.009,None,(),2)
    for x in(-1.2,-.4,.4,1.2): asse((x,-hy-.135,zt-.075),(.05,.27,.05),CHIA,.004); asse((x,-hy-.03,zt-.21),(.05,.05,.32),CHIA,.004); asse((x,-hy-.135,zt-.20),(.045,.30,.045),CHIA,.004,RX(math.radians(-45)))
    for y in(-1.2,-.3,.6,1.6): asse((hx+.135,y,zt-.075),(.27,.05,.05),CHIA,.004); asse((hx+.03,y,zt-.21),(.05,.05,.32),CHIA,.004); asse((hx+.135,y,zt-.20),(.30,.045,.045),CHIA,.004,RY(math.radians(-45)))
    # scuri aperti contro la parete, con la traversa a Z
    def scuro(ax,cen,c0,c1,w):
        f=(-hy-.035) if ax==0 else (hx+.035); k=4; p=w/k; o=-1 if ax==0 else 1
        for i in range(k): u=cen-w/2+p*(i+.5); asse((u,f,(c0+c1)/2) if ax==0 else (f,u,(c0+c1)/2),(p-.004,.028,c1-c0) if ax==0 else (.028,p-.004,c1-c0),CHIA,.004)
        g=f+o*.026
        for z in(c0+.13,c1-.13): asse((cen,g,z) if ax==0 else (g,cen,z),(w-.03,.024,.085) if ax==0 else (.024,w-.03,.085),CHIA,.004)
        L=math.hypot(w-.10,c1-c0-.34); an=math.atan2(c1-c0-.34,w-.10); asse((cen,g,(c0+c1)/2) if ax==0 else (g,cen,(c0+c1)/2),(L,.024,.08) if ax==0 else (.024,L,.08),CHIA,.004,RY(-an) if ax==0 else RX(an))
        if HI:
            for z in(c0+.13,c1-.13): box('bandella',(cen,g+o*.014,z) if ax==0 else (g+o*.014,cen,z),(w*.7,.004,.03) if ax==0 else (.004,w*.7,.03),NERO,0)
    scuro(0,-hx+.36,z0+.02,z1,.56); scuro(0,hx-.36,z0+.02,z1,.56); scuro(1,-hy+.55,z0+.02,z1,.66)
    # tetto: arcarecci a vista, tavolato, scandole
    y0,y1=-hy-OG,hy+.34; ly=y1-y0; yc=(y0+y1)/2; tt=.16
    for x in(0,-1.15,1.15,-hx+.04,hx-.04): asse((x,yc,slope(x)-(.10 if x else .11)-.0),(.11,ly-.05,.17),CHIA if abs(x)>2 or 1 else LEG,.008)
    for s in(-1,1):
        run=hx+(OE if s>0 else OW); L=run/math.cos(math.atan(PIT)); a=math.atan(PIT)*s; M=RY(a); nrm=V((math.sin(a),0,math.cos(a))); dirx=V((s*math.cos(a),0,-abs(math.sin(a)))); mid=V((0,yc,ridge))+dirx*(L/2)
        nb=int(ly/.145)
        for i in range(nb if HI else 1):
            w=ly/nb if HI else ly; asse(mid+V((0,y0-yc+w*(i+.5),0))+nrm*.012,(L,w-.005,.022),PERL,0,M)
        # scandole bitumate a corsi sfalsati
        r=21; st=(L+.03)/r
        if HI:
            bm=bmesh.new(); mi=[]
            for k in range(r):
                d=st*(k+.5); tw=.31; m=int((ly+.06)/tw)+2
                for i in range(m):
                    ya=max(y0-.03,y0-.03+(i-.5*(k%2))*tw); yb=min(y1+.03,y0-.03+(i+1-.5*(k%2))*tw)-.007
                    if yb-ya<.03: continue
                    lift=.004*RN.random(); A_=dirx*(d-st/2-.02); B_=dirx*(d+st/2+.004); O_=V((0,0,ridge))+nrm*.024
                    q=[O_+A_+nrm*.004,O_+B_+nrm*(.014+lift),O_+B_+nrm*.001]
                    vs=[[bm.verts.new(p+V((0,y,0))) for p in q] for y in(ya,yb)]; i_=RN.randrange(4)
                    for F_ in((vs[0][0],vs[0][1],vs[1][1],vs[1][0]),(vs[0][1],vs[0][2],vs[1][2],vs[1][1]),tuple(vs[0]),tuple(vs[1][::-1])): f=bm.faces.new(F_); f.material_index=i_
            bm.normal_update(); me=bpy.data.meshes.new('scandole'); 
            for f in bm.faces:
                if len(f.verts)==4 and f.normal.dot(nrm)<-.2: f.normal_flip()
            bm.to_mesh(me); bm.free(); [me.materials.append(q) for q in SHI]; COL.objects.link(bpy.data.objects.new('scandole',me))
        else: box('scandole',tuple(mid+nrm*.034),(L+.03,ly+.06,.02),SHI[0],0,rot=M.to_3x3())
        # tavola di gronda e assi di bordo dei due frontoni
        e_=V((0,yc,ridge))+dirx*(L-.012)+nrm*-.045; asse(e_,(.026,ly,.13),CHIA,.004,M)
        for y in(y0+.0,y1-.0): asse(V((0,y,ridge))+dirx*(L/2)-nrm*.055,(L+.0,.032,.19),CHIA,.007,M,[((0,0,0),(-s,0,0))])
    for i in range(22 if HI else 1):
        w=(ly+.06)/(22 if HI else 1)
        for s in(-1,1): box('colmo',(s*.075,y0-.03+w*(i+.5),ridge+.034-.026+.004*(i%2)),(.17,w+.02,.010),SHI[i%4],0,rot=RY(math.atan(PIT)*s).to_3x3())
    # faretto al colmo, come nella foto
    yb=y0-.02; box('staffa',(0,yb-.03,ridge-.16),(.05,.08,.05),NERO,.005); box('faro',(0,yb-.12,ridge-.20),(.24,.07,.17),NERO,.010,2,RX(math.radians(-28)).to_3x3()); box('luce',(0,yb-.151,ridge-.217),(.205,.006,.135),FAR,0,rot=RX(math.radians(-28)).to_3x3())
    if HI: pipe('cavo',curva([(0,yb-.03,ridge-.14),(.05,yb+.10,ridge-.21),(.07,-hy+.0,ridge-.25)],.05,3),.005,NERO,5)
    # ---- dentro
    q=.012
    for k in range(17 if HI else 0): z=DK+H*(k+.5); asse((-hx+T+q,0,z),(.014,CL-.18,H-.004),PERL,0); asse((-1.32,hy-T-q,z),(1.55,.014,H-.004),PERL,0) ; asse((1.22,hy-T-q,z),(1.75,.014,H-.004),PERL,0)
    for k in range(4 if HI else 0): z=DK+15*H+H*(k-1.5+.5); 
    if not HI: box('fodera',(-hx+T+.02,0,1.3),(.01,CL-.2,2.2),PAN,0)
    xb=-hx+.40; box('mobile',(xb,-.38,DK+.44),(.60,4.15,.88),SMA,.004); asse((xb+.01,-.38,DK+.90),(.66,4.20,.045),CHIA,.006)
    if HI:
        for i in range(7): y=-2.12+i*.58; box('anta',(xb+.306,y,DK+.46),(.014,.54,.74),SMA,.006); pipe('pomo',[(xb+.32,y+.20,DK+.72),(xb+.345,y+.20,DK+.72)],.012,INX,8)
    zc=DK+.922
    for z in(1.62,1.98):
        asse((-hx+.21,-.38,z),(.24,4.1,.032),CHIA,.005)
        if HI:
            for y in(-2.2,-.8,.6,1.5): asse((-hx+.17,y,z-.07),(.15,.035,.11),CHIA,.003)
    for j,z in enumerate((1.636,1.996)):
        y=-2.32; k=j*3
        while y<1.55:
            if (k+j)%9 in(6,7,8) and HI:
                for i in range(2): tazza(-hx+.17+.09*i,y,z); tazza(-hx+.17+.09*i,y,z+.05)
                y+=.095
            elif HI or k%2==0: bottiglia(-hx+.19+.05*RN.random(),y,z,RN.randrange(6),.25+.06*RN.random())
            y+=.105; k+=1
    # macchina del caffè a due gruppi, macinino, piattini
    mx,my,mz=xb+.02,.55,zc
    box('base',(mx,my,mz+.045),(.50,.74,.06),INX,.010,2); box('griglia',(mx+.13,my,mz+.078),(.22,.62,.008),NERO,0); box('dorso',(mx-.13,my,mz+.24),(.23,.72,.36),ROM,.025,2); box('testa',(mx+.04,my,mz+.385),(.44,.76,.15),ROM,.035,2); box('fascia',(mx+.262,my,mz+.385),(.012,.60,.075),INX,.003)
    for s in(-1,1):
        cyl('gruppo',(mx+.15,my+s*.16,mz+.285),.038,.07,INX,seg=16); cyl('portafiltro',(mx+.15,my+s*.16,mz+.235),.036,.03,INX,seg=16); pipe('manico',[(mx+.18,my+s*.16,mz+.235),(mx+.32,my+s*.16,mz+.215)],.013,NERO,8); pipe('beccuccio',[(mx+.15,my+s*.16,mz+.22),(mx+.15,my+s*.16,mz+.19)],.012,INX,6)
        pipe('vapore',[(mx+.22,my+s*.335,mz+.32),(mx+.25,my+s*.345,mz+.22),(mx+.23,my+s*.345,mz+.12)],.006,INX,6); cyl('manopola',(mx+.272,my+s*.33,mz+.39),.022,.03,NERO,'X',12); pipe('ringhierina',[(mx-.16,my+s*.36,mz+.49),(mx+.22,my+s*.36,mz+.49)],.005,INX,5)
    for i in range(3 if HI else 0):
        if i<2: cyl('manometro',(mx+.27,my-.06+.12*i,mz+.39),.024,.012,CER,'X',16)
    pipe('ringhierina',[(mx+.22,my-.36,mz+.49),(mx+.22,my+.36,mz+.49)],.005,INX,5)
    for i in range(12 if HI else 0): tazza(mx-.12+.10*(i%3),my-.26+.17*(i//3),mz+.462); (i%2) and tazza(mx-.12+.10*(i%3),my-.26+.17*(i//3),mz+.51)
    tazza(mx+.15,my-.16,mz+.083)
    gy=my+.60; box('macinino',(mx,gy,mz+.14),(.18,.17,.26),NERO,.014,2); lathe('campana',(mx,gy,mz+.27),[(.05,0),(.085,.10),(.085,.20),(.0001,.205)],CAF,16); box('leva',(mx+.12,gy,mz+.17),(.07,.05,.03),INX,.005)
    # frigo delle bibite, con la porta di vetro
    fx,fy=xb+.02,2.10; box('frigo',(fx-.02,fy,DK+.94),(.58,.66,1.88),NERO,.012,2); box('vano',(fx+.272,fy,DK+1.02),(.01,.54,1.50),FRG,0)
    for z in(.32,.68,1.04,1.40):
        box('ripiano',(fx+.31,fy,DK+z),(.09,.54,.008),INX,0)
        for i in range(7 if HI else 0): cyl('lattina',(fx+.315,fy-.228+i*.076,DK+z+.075),.031,.13,LAT[int(z*3+i//2)%5],seg=9)
        if not HI: box('lattine',(fx+.315,fy,DK+z+.075),(.06,.50,.13),LAT[int(z*3)%5],0)
    for y in(-1,1): box('telaio',(fx+.365,fy+y*.29,DK+1.0),(.03,.045,1.62),NERO,.005)
    for z in(.19,1.80): box('telaio',(fx+.365,fy,DK+z),(.03,.62,.05),NERO,.005)
    box('vetro',(fx+.366,fy,DK+1.0),(.004,.54,1.56),VTR,0); pipe('maniglia',[(fx+.40,fy-.27,DK+.8),(fx+.40,fy-.27,DK+1.2)],.010,INX,8)
    # sul banco verso la tribuna: vetrinetta dei panini, spina, tovaglioli, bicchieri
    vx,vy=-.88,-hy+.10; box('base',(vx,vy,zt+.02),(.72,.34,.04),INX,.005)
    for dz in(.045,.20): box('piano',(vx,vy,zt+dz),(.68,.30,.008),INX,0)
    for j,dz in enumerate((.05,.205)):
        for i in range(5):
            px,pz=vx-.26+i*.13,zt+dz; 
            if HI:
                for k,(m,h,w) in enumerate(((PAN,.030,.050),(INS,.008,.053),(SAL,.010,.050),(PAN,.034,.048))): z_=[0,.030,.038,.048][k]; o=lathe('panino',(0,0,0),[(w*.9,0),(w,h*.5),(w*.75,h),(.0001,h*1.08)] if m is PAN else [(w,0),(w*.98,h)],m,9); o.matrix_world=Matrix.Translation((px,vy,pz+z_))@Matrix.Diagonal((1,2.1 if j else 1.7,1,1))
            else: box('panino',(px,vy,pz+.035),(.09,.18,.07),PAN,0)
    for x in(-1,1): box('vetro',(vx+x*.355,vy,zt+.19),(.004,.33,.34),VTR,0)
    for y in(-1,1): box('vetro',(vx,vy+y*.165,zt+.19),(.70,.004,.34),VTR,0)
    box('coperchio',(vx,vy,zt+.365),(.73,.35,.014),INX,.003)
    sx,sy=1.02,-hy+.12; cyl('colonna',(sx,sy,zt+.16),.036,.32,INX,seg=18); cyl('traversa',(sx,sy,zt+.34),.040,.34,INX,'X',18); cyl('base',(sx,sy,zt+.012),.075,.024,INX,seg=20)
    for i,m in enumerate((ROM,CER)): dx=-.09+.18*i; pipe('rubinetto',[(sx+dx,sy+.03,zt+.34),(sx+dx,sy+.10,zt+.335),(sx+dx,sy+.105,zt+.27)],.010,INX,8); pipe('leva',[(sx+dx,sy+.07,zt+.35),(sx+dx,sy+.05,zt+.47)],.014,m,8)
    box('raccogli',(sx,sy+.10,zt+.008),(.32,.16,.016),INX,.004)
    for i in range(8 if HI else 0): lathe('bicchiere',(.42+.075*(i%4),-hy+.09+.08*(i//4),zt),[(.024,0),(.032,.12),(.030,.12),(.022,.006),(.0001,.006)],CER,10)
    box('tovaglioli',(.10,-hy-.10,zt+.05),(.12,.09,.10),INX,.006); box('carta',(.10,-hy-.10,zt+.10),(.095,.055,.03),CER,0)
    # sul banco verso la pista: tazzine, zucchero, piantina no: solo quel che serve
    for y in(-.55,-.38): cyl('piattino',(hx+.10,y,zt+.006),.062,.010,CER,seg=16); tazza(hx+.10,y,zt+.010)
    lathe('zucchero',(hx+.06,-.10,zt),[(.034,0),(.036,.09),(.030,.10),(.012,.125),(.0001,.127)],INX,12); box('tovaglioli',(hx+.10,.45,zt+.05),(.09,.12,.10),INX,.006); box('carta',(hx+.10,.45,zt+.10),(.055,.095,.03),CER,0)
    # tre lampade smaltate sopra i banchi
    for x,y in((-.75,-hy+.55),(.75,-hy+.55),(hx-.60,.55)):
        zl=2.17; pipe('filo',[(x,y,zl+.16),(x,y,slope(x)-.03)],.004,NERO,5); cyl('portalampada',(x,y,zl+.15),.022,.05,NERO,seg=10)
        lathe('paralume',(x,y,zl),[(.030,.14),(.055,.125),(.10,.075),(.155,.005),(.160,0),(.152,.003),(.095,.066),(.05,.112),(.0001,.115)],SMA,24,50); lathe('lampadina',(x,y,zl),[(.018,.10),(.040,.055),(.042,.03),(.028,.004),(.0001,0)],LUC,14)
    count('casetta')


# luce calda delle lampade su ciò che sta dentro, e di riflesso sui banchi: si precalcola, nel gioco non servono altre luci
LAMPS=[V((-.75,-CL/2+.55,2.13)),V((.75,-CL/2+.55,2.13)),V((CW/2-.60,.55,2.13)),V((-.7,.4,2.3))]
def LUX(p,n):
    hx,hy=CW/2-.06,CL/2-.06; din=abs(p.x)<hx and abs(p.y)<hy and p.z>DK-.01
    if not din and not(1.18<p.z<2.35 and p.x<hx+.42 and p.y>-hy-.42 and p.y<hy and p.x>-hx): return 0
    t=.10 if din else 0
    for l,w in zip(LAMPS,(1,1,1,.8)):
        d=l-p; r=max(.25,d.length); t+=w*max(0,.3+.7*n.dot(d/r))*1.05/(1+.55*r*r)
    return t*(1 if din else .55)

OUT={}
for HI in(True,False):
    for n,f in dict(casetta=casetta).items(): f(); OUT.setdefault(n,{})['hi' if HI else 'lo']=export(n+('_hi' if HI else '_lo'))
js='// --- src/graphics/Bar3DModel.js ---\n// Generato da tools/generate_bar3d.py: non modificare a mano.\nwindow.HIL_BAR_MODEL = '+json.dumps({'scale':1/SC,'srgb':1,'palette':PAL,'pieces':OUT},separators=(',',':'))+';\n'
open(R+'/src/graphics/Bar3DModel.js','w',encoding='utf8',newline='\n').write(js); print('TRIANGOLI scritto',len(js)//1024,'KB')
x=0
for c in list(S.collection.children):
    for o in c.objects: o.location.x+=x
    x+=7
bpy.context.preferences.filepaths.save_version=0; bpy.ops.wm.save_as_mainfile(filepath=R+'/models/casetta_bar.blend',compress=True)
