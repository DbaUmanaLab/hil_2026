"""Alberi e palazzi attorno ai palazzetti, modellati in Blender, in due livelli di dettaglio (hi, lo).
  Alberi   al_olivo, al_pino (domestico), al_ficus, al_tiglio, al_abete, al_palma, al_cipresso, al_betulla
           tronco e rami veri; chioma di rametti con la trasparenza (assets/textures/outdoor/foglie.png) attaccati ai rami
  Palazzi  pz_balconi    condominio anni '60, balconi lunghi, tapparelle e tende da sole
           pz_moderno    condominio bianco con logge sfalsate e parapetti di vetro
           pz_storico    palazzo d'epoca con cornici, persiane, botteghe a terra e tetto in coppi
           pz_mattoni    palazzina in mattoni a quattro piani, balconcini e tetto a padiglione
           pz_torre      torre residenziale anni '70, 30 piani
           pz_vetro      edificio recente a fasce, finestre a nastro e attico arretrato
           pz_lamelle    casa in pannelli dell'Europa centrale, fasce colorate e vani scala vetrati
           pz_villetta   casa a due piani col tetto in coppi e il camino
           pz_palazzina  il condominio moderno largo 40 m e alto quattro piani, solo facciata (Dome)
Origine a terra al centro, fronte verso -Y (nel gioco +z).
Gruppi: k muro (colore dato dal palazzetto), j seconda tinta (idem), m colori fissi, r coppi, f finestre (stanze_notte / stanze_giorno, 4 x 4), t foglie.
Uscite: src/graphics/Outdoor3DModel.js, models/esterni.blend. Prima: tools/generate_outdoor_textures.py.
Uso:  blender -b --factory-startup -P tools/generate_outdoor3d.py -- .
"""
import sys,os,random
_t=os.path.join(os.path.abspath(sys.argv[sys.argv.index('--')+1]),'tools'); _src=open(_t+'/generate_fittings3d.py',encoding='utf8').read()
exec(_src[:_src.index('# ---------- laptop')]); exec(_src[_src.index('LUX=None'):_src.index('OUT={}')])
def M_(n,c,g='m',r=.6): return mat(n,c,r,g=g)
MUR=M_('muro',(1,1,1),'k',.9); MU2=M_('muro in ombra',(.80,.80,.81),'k',.9); TIN=M_('seconda tinta',(1,1,1),'j',.8); TI2=M_('seconda tinta in ombra',(.74,.74,.76),'j',.8); COP=M_('coppi',(1,1,1),'r',.85); FIN=M_('finestre',(1,1,1),'f',.2); FOG=M_('foglie',(1,1,1),'t',.7); FO2=M_('foglie in ombra',(.55,.58,.55),'t',.7); FO3=M_('foglie al sole',(1.0,1.0,.9),'t',.7)
BIA=M_('bianco',(.72,.71,.68)); GRI=M_('grigio',(.36,.37,.38)); SCU=M_('ferro',(.045,.05,.055)); LEG=M_('persiana verde',(.035,.10,.06)); MAR=M_('legno scuro',(.13,.065,.03)); PIE=M_('pietra',(.46,.43,.38)); CEM=M_('cemento',(.42,.41,.39)); TAP=M_('tapparella',(.50,.46,.38)); ARA=M_('tenda arancio',(.55,.17,.04)); VEN=M_('tenda verde',(.06,.20,.12)); VTR=M_('vetro parapetto',(.30,.40,.44)); CLI=M_('condizionatore',(.62,.62,.60)); INS=M_('insegna',(.10,.16,.32)); INR=M_('insegna rossa',(.42,.05,.05)); MAT=M_('zoccolo',(.20,.19,.18))
COR=M_('corteccia',(.13,.095,.065)); COO=M_('corteccia olivo',(.20,.17,.13)); COP_=M_('corteccia pino',(.20,.105,.06)); BET=M_('corteccia betulla',(.62,.60,.54)); COL_=M_('tronco palma',(.21,.155,.10))
class Me:
    def __init__(s): s.v=[]; s.f=[]; s.m=[]; s.uv=[]; s.n=[]; s.idx={}
    def mi(s,m): return s.idx.setdefault(m.name,(len(s.idx),m))[0]
    def poly(s,P,m,uv=None,N=None):
        n=len(s.v); s.v+=[tuple(p) for p in P]; s.f.append(tuple(range(n,n+len(P)))); s.m.append(s.mi(m)); s.uv.append(uv or [(0,0)]*len(P)); s.n.append(N)
    def fine(s,name):
        me=bpy.data.meshes.new(name); me.from_pydata(s.v,[],s.f); [me.materials.append(m) for _,m in sorted(s.idx.values(),key=lambda x:x[0])]; me.polygons.foreach_set('material_index',s.m)
        if any(any(q!=(0,0) for q in u) for u in s.uv): me.uv_layers.new(name='u').data.foreach_set('uv',[c for u in s.uv for q in u for c in q])
        me.update()
        if any(s.n): me.normals_split_custom_set([tuple(n) for p,N in zip(me.polygons,s.n) for n in (N or [p.normal]*len(p.vertices))])
        o=bpy.data.objects.new(name,me); COL.objects.link(o); return o
# ================================================================ palazzi
class Lato:                                  # facciata: u lungo il muro, v in alto, n verso fuori
    def __init__(s,o,U,N): s.o=V(o); s.U=V(U); s.N=V(N)
    def P(s,u,v,n=0): return s.o+s.U*u+s.N*n+V((0,0,v))
class Pal(Me):
    def __init__(s,W,D,seed): super().__init__(); s.W=W; s.D=D; s.r=random.Random(seed); s.L=[(Lato((-W/2,-D/2,0),(1,0,0),(0,-1,0)),W),(Lato((W/2,-D/2,0),(0,1,0),(1,0,0)),D),(Lato((W/2,D/2,0),(-1,0,0),(0,1,0)),W),(Lato((-W/2,D/2,0),(0,-1,0),(-1,0,0)),D)]; s.cel=list(range(16))
    def q(s,L,u0,u1,v0,v1,n,m,uv=None): s.poly([L.P(u0,v0,n),L.P(u1,v0,n),L.P(u1,v1,n),L.P(u0,v1,n)],m,uv)
    def b(s,L,u0,u1,v0,v1,n0,n1,m,sotto=1,fianchi=1):       # scatola sporgente dal muro, senza il retro
        s.q(L,u0,u1,v0,v1,n1,m); s.poly([L.P(u0,v1,n1),L.P(u1,v1,n1),L.P(u1,v1,n0),L.P(u0,v1,n0)],m)
        if fianchi: s.poly([L.P(u0,v0,n0),L.P(u0,v0,n1),L.P(u0,v1,n1),L.P(u0,v1,n0)],m); s.poly([L.P(u1,v0,n1),L.P(u1,v0,n0),L.P(u1,v1,n0),L.P(u1,v1,n1)],m)
        if sotto: s.poly([L.P(u0,v0,n0),L.P(u1,v0,n0),L.P(u1,v0,n1),L.P(u0,v0,n1)],m)
    def vetro(s,L,a,b,c,d,n,cella=None):
        k=s.r.randrange(16) if cella is None else cella; x,y=k%4,3-k//4; e=.012; r=(b-a)/(d-c)      # la stanza riempie l'altezza; le finestre larghe ne tagliano una fetta
        h=1 if r<=.8 else max(.35,.8/r); w=1 if r>=.8 else r/.8; x0=x+.5-w/2; y0=y+(1-h)*.55; U=lambda p,q:((x0+e+p*(w-2*e))/4,(y0+e+q*(h-2*e))/4)
        s.q(L,a,b,c,d,n,FIN,[U(0,0),U(1,0),U(1,1),U(0,1)])
    def cella(s,L,u0,u1,v0,v1,a,b,c,d,m=None,rev=.20,tel=None,ante=2,tapp=0,davanz=1,persiane=None,cella=None):
        m=m or MUR; tel=tel or BIA
        for x in((u0,a,v0,v1),(b,u1,v0,v1),(a,b,v0,c),(a,b,d,v1)):
            if x[1]-x[0]>.001 and x[3]-x[2]>.001: s.q(L,*x,0,m)
        o=MU2 if m is MUR else TI2; P=L.P
        s.poly([P(a,c,0),P(a,c,-rev),P(a,d,-rev),P(a,d,0)],o); s.poly([P(b,c,-rev),P(b,c,0),P(b,d,0),P(b,d,-rev)],o); s.poly([P(a,d,-rev),P(b,d,-rev),P(b,d,0),P(a,d,0)],o); s.poly([P(a,c,0),P(b,c,0),P(b,c,-rev),P(a,c,-rev)],PIE)
        n=max(1,round((b-a)/.95)) if ante==0 else ante
        if HI:
            w=(b-a)/n
            s.vetro(L,a,b,c,d,-rev,cella); f=.055
            for z0,z1 in((c,c+f),(d-f,d)): s.q(L,a,b,z0,z1,-rev+.03,tel)
            for i in range(n+1): x=a+i*w; s.q(L,max(a,x-f*(.5 if 0<i<n else 1)),min(b,x+f*(.5 if 0<i<n else 1)),c,d,-rev+.03,tel)
        else: s.vetro(L,a,b,c,d,-rev,cella)
        if tapp: s.q(L,a,b,d-(d-c)*tapp,d,-rev+.07,TAP); 
        if tapp and HI: s.q(L,a,b,d-(d-c)*tapp-.03,d-(d-c)*tapp+.02,-rev+.075,GRI)
        if davanz: s.b(L,a-.08,b+.08,c-.07,c,0,.09,PIE)
        if persiane:
            for x0,x1 in((a-(b-a)/2-.02,a-.02),(b+.02,b+(b-a)/2+.02)):
                s.b(L,x0,x1,c,d,0,.05,persiane,1,1)
                if HI:
                    for i in range(1,int((d-c)/.16)): s.q(L,x0+.06,x1-.06,c+i*.16,c+i*.16+.035,.053,SCU)
    def balcone(s,L,u0,u1,v,prof,stile,m=None):
        s.b(L,u0,u1,v-.18,v,0,prof,BIA)
        lati=[(L,u0,u1,prof)]; F=[Lato(L.P(u1,0,prof),-L.N,L.U),Lato(L.P(u0,0,0),L.N,-L.U)]; T=[(L.P(u0,0,0),L.U,L.N,u1-u0,prof)]
        def tratto(A,U,N,l):
            X=Lato(A,U,N)
            if stile=='ferro':
                n=int(l/(.13 if HI else .4)); e=.011 if HI else .03
                for i in range(1,n): x=l*i/n; s.q(X,x-e,x+e,v+.08,v+.98,0,SCU)
                s.b(X,0,l,v+.98,v+1.03,-.05,.01,SCU,1,0); s.q(X,0,l,v+.06,v+.10,.005,SCU)
            elif stile=='vetro': s.q(X,.02,l-.02,v+.08,v+.98,0,VTR); s.b(X,0,l,v+.98,v+1.03,-.05,.01,GRI,1,0)
            else: s.b(X,0,l,v-.02,v+1.0,-.10,0,m or TIN,1,0); s.q(Lato(X.P(l,0,-.1),-X.U,-X.N),0,l,v,v+1.0,0,TI2)
        tratto(L.P(u0,0,prof),L.U,L.N,u1-u0); tratto(L.P(u1,0,prof),-L.N,L.U,prof); tratto(L.P(u0,0,0),L.N,-L.U,prof)
        if stile!='muro' and HI:                       # qualche balcone vissuto: vasi, stenditoio
            if s.r.random()<.4: x=s.r.uniform(u0+.3,u1-.9); s.b(L,x,x+.6,v,v+.22,prof-.35,prof-.12,INR,0); s.b(L,x+.05,x+.55,v+.2,v+.45,prof-.33,prof-.14,LEG,0)
    def tendasole(s,L,a,b,z,prof,m): P=L.P; s.poly([P(a,z-.75,prof),P(b,z-.75,prof),P(b,z,.02),P(a,z,.02)],m); s.poly([P(a,z,.02),P(b,z,.02),P(b,z-.75,prof),P(a,z-.75,prof)],m); s.q(L,a,b,z-.97,z-.75,prof,m); s.poly([P(b,z-.97,prof),P(a,z-.97,prof),P(a,z-.75,prof),P(b,z-.75,prof)],m)
    def clima(s,L,u,v):
        s.b(L,u,u+.8,v,v+.55,.05,.35,CLI)
        if HI: s.q(L,u+.08,u+.50,v+.07,v+.48,.352,GRI)
    def blocco(s,x0,x1,y0,y1,z0,z1,m,sopra=None):
        for L,l in((Lato((x0,y0,0),(1,0,0),(0,-1,0)),x1-x0),(Lato((x1,y0,0),(0,1,0),(1,0,0)),y1-y0),(Lato((x1,y1,0),(-1,0,0),(0,1,0)),x1-x0),(Lato((x0,y1,0),(0,-1,0),(-1,0,0)),y1-y0)): s.q(L,0,l,z0,z1,0,m)
        s.poly([(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)],sopra or m)
    def piano(s,H,par=.9,m=None):            # tetto piano: parapetto, vano scala, camini, antenne
        W,D=s.W/2,s.D/2; m=m or MUR
        for L,l in s.L: s.q(L,0,l,H,H+par,0,m); s.b(L,-.08,l+.08,H+par,H+par+.09,-.32,.08,PIE); s.q(Lato(L.P(l,0,-.25),-L.U,-L.N),.25,l-.25,H,H+par,0,MU2)
        s.poly([(-W,-D,H+.02),(W,-D,H+.02),(W,D,H+.02),(-W,D,H+.02)],CEM); r=s.r; x=r.uniform(-W*.4,W*.2); s.blocco(x,x+3.6,-1.2,2.4,H,H+2.9,m,CEM)
        for _ in range(3 if HI else 1): cx,cy=r.uniform(-W+1.5,W-1.5),r.choice((-1,1))*r.uniform(2.8,D-1); s.blocco(cx-.35,cx+.35,cy-.3,cy+.3,H,H+1.9,MU2,SCU)
        for _ in range(4 if HI else 0): s.antenna(r.uniform(-W+1,W-1),r.uniform(-D+1,D-1),H)
        if HI: s.lampo(x+1.8,H)
    def lampo(s,x,H): pass
    def antenna(s,x,y,z,h=2.6):
        for a,b in(((1,0),(0,-1)),((0,1),(1,0))): X=Lato((x,y,z),(*a,0),(*b,0)); s.q(X,-.025,.025,0,h,0,GRI); s.q(X,-.5,.5,h-.25,h-.21,0,GRI); s.q(X,-.35,.35,h-.55,h-.51,0,GRI)
    def padiglione(s,H,alt,sp=.7,m=None):       # tetto a padiglione in coppi con gronda
        W,D=s.W/2+sp,s.D/2+sp; k=max(0,W-D); A_=[(-W,-D,H),(W,-D,H),(W,D,H),(-W,D,H)]; c=[(-k,0,H+alt),(k,0,H+alt)]; l=2.6; sl=math.hypot(D,alt)
        s.poly([A_[0],A_[1],c[1],c[0]],COP,[(0,0),(2*W/l,0),((W+k)/l,sl/l),((W-k)/l,sl/l)]); s.poly([A_[2],A_[3],c[0],c[1]],COP,[(0,0),(2*W/l,0),((W+k)/l,sl/l),((W-k)/l,sl/l)])
        for a,b,q in((1,2,1),(3,0,0)): s.poly([A_[a],A_[b],c[q]],COP,[(0,0),(2*D/l,0),(D/l,sl/l)])
        s.poly(A_[::-1],m or BIA)
        for L,w in s.L: s.b(L,-sp,w+sp,H-.03,H+.11,sp-.06,sp+.06,MAR)
        for x in(-W*.45,W*.35): s.blocco(x-.4,x+.4,-1.4,-.7,H+alt*.4,H+alt+.9,MUR,PIE); s.blocco(x-.5,x+.5,-1.5,-.6,H+alt+.9,H+alt+1.02,COP)
        if HI: s.antenna(W*.1,0,H+alt-.2,2.4)
def divide(l,w): n=max(1,round(l/w)); return [(l*i/n,l*(i+1)/n) for i in range(n)]
def portone(s,L,c,w=1.6,h=2.5): s.b(L,c-w/2-.35,c+w/2+.35,h+.12,h+.28,0,1.0,BIA); s.vetro(L,c-w/2,c+w/2,.05,h,.02,6); [s.b(L,x-.05,x+.05,0,h+.05,.0,.06,SCU) for x in(c-w/2,c,c+w/2)]
def bottega(s,L,a,b,aperta,ins,m=PIE):
    s.cella(L,a,b,0,3.6,a+.25,b-.25,.35,2.75,m,.15,SCU,0,0 if aperta else .96,0,cella=s.r.choice((1,6,9)))
    s.b(L,a+.2,b-.2,2.85,3.35,0,.14,ins)
def pz_balconi(F=8):
    s=Pal(22,13,1); fh=3.0; g=3.6; H=g+F*fh
    for i,(L,l) in enumerate(s.L):
        B=divide(l,2.75); lungo=i%2==0; n=len(B)
        for j,(a,b) in enumerate(B):
            c=(a+b)/2
            if lungo and j==n//2: s.q(L,a,b,0,g,0,PIE); portone(s,L,c)
            elif lungo: bottega(s,L,a,b,s.r.random()<.6,s.r.choice((INS,INR,LEG,MAR)))
            else: s.cella(L,a,b,0,g,c-.5,c+.5,1.6,2.5,PIE)
        for f in range(F):
            z=g+f*fh
            for j,(a,b) in enumerate(B):
                c=(a+b)/2; bal=lungo and j not in(n//2,); tp=s.r.choice((0,0,.18,.4,.65,1))
                if bal: s.cella(L,a,b,z,z+fh,c-.8,c+.8,z+.04,z+2.4,None,.22,BIA,2,tp,0)
                elif lungo: s.cella(L,a,b,z,z+fh,c-.45,c+.45,z+1.1,z+2.4,None,.22,BIA,1,0,1,cella=6)
                elif j in(0,n-1): s.q(L,a,b,z,z+fh,0,MUR); s.r.random()<.35 and s.clima(L,c-.4,z+1.0)
                else: s.cella(L,a,b,z,z+fh,c-.6,c+.6,z+.95,z+2.4,None,.2,BIA,2,tp,1)
            if lungo:
                k=n//2
                for a,b in((B[0][0]+.3,B[k-1][1]-.15),(B[k+1][0]+.15,B[-1][1]-.3)):
                    s.balcone(L,a,b,z,1.25,'ferro' if f%1==0 and i==0 else 'muro')
                    for _ in range(2):
                        if s.r.random()<.33: x=s.r.uniform(a,b-2.6); s.tendasole(L,x,x+2.5,z+fh-.2,1.2,s.r.choice((ARA,ARA,VEN)))
                    if s.r.random()<.4: s.clima(L,s.r.uniform(a+.2,b-1),z+.05)
            s.b(L,0,l,z-.10,z+.06,0,.05,TIN,1,0) if not lungo else None
    s.piano(H); return s
def pz_moderno(F=7,W=20,D=14):
    s=Pal(W,D,2); fh=3.1; g=3.4; H=g+F*fh
    for i,(L,l) in enumerate(s.L):
        B=divide(l,3.3); n=len(B); lungo=i%2==0
        for j,(a,b) in enumerate(B):
            if lungo and j==1: s.q(L,a,b,0,g,0,TIN); portone(s,L,(a+b)/2,1.9)
            else: s.cella(L,a,b,0,g,a+.4,b-.4,.5,2.7,TIN,.25,SCU,0,s.r.choice((0,0,1)),0)
        for f in range(F):
            z=g+f*fh
            for j,(a,b) in enumerate(B):
                pieno=(j+f)%3==0; m=TIN if (j*2+f)%5==0 else MUR
                if lungo and not pieno: s.cella(L,a,b,z,z+fh,a+.35,b-.35,z+.04,z+2.55,m,.18,SCU,0,s.r.choice((0,0,0,.3,.7)),0)
                else: s.cella(L,a,b,z,z+fh,a+.9,b-.9,z+.75 if lungo else z+.95,z+2.55,m,.18,SCU,1,s.r.choice((0,0,.5)),0)
            if lungo:
                j=0
                while j<n:
                    k=j
                    while k<n and (k+f)%3: k+=1
                    if k>j: s.balcone(L,B[j][0]+.12,B[k-1][1]-.12,z,1.5,'vetro')
                    j=k+1
            s.b(L,-.04,l+.04,z-.14,z+.04,0,.07,BIA,1,0)
    s.piano(H,1.1) if D>8 else [s.b(L,-.05,l+.05,H-.1,H+1.1,0,.10,MUR) for L,l in s.L]; return s
def pz_storico(F=4):
    s=Pal(19,14,3); fh=3.7; g=4.6; H=g+F*fh
    for i,(L,l) in enumerate(s.L):
        B=divide(l,2.75); n=len(B); lungo=i%2==0
        for j,(a,b) in enumerate(B):
            c=(a+b)/2
            if lungo and j==n//2: s.cella(L,a,b,0,g,c-1.0,c+1.0,.05,3.4,PIE,.35,MAR,2,0,0,cella=6); s.b(L,c-1.25,c+1.25,3.45,3.75,0,.18,BIA)
            elif lungo: s.cella(L,a,b,0,g,a+.35,b-.35,.45,3.0,PIE,.3,MAR,0,s.r.choice((0,0,.97)),0,cella=s.r.choice((1,5,9))); s.r.random()<.7 and s.tendasole(L,a+.25,b-.25,3.55,1.3,s.r.choice((VEN,INR,ARA)))
            else: s.cella(L,a,b,0,g,c-.5,c+.5,1.6,3.0,PIE,.3,MAR,1,0,1)
        s.b(L,-.12,l+.12,g-.35,g-.05,0,.16,PIE)
        for f in range(F):
            z=g+f*fh; hw=(2.35,2.2,2.0,1.45)[min(f,3)]
            for j,(a,b) in enumerate(B):
                c=(a+b)/2; d0=z+(.08 if f==0 and lungo and j%2==0 else .95); s.cella(L,a,b,z,z+fh,c-.55,c+.55,d0,z+.95+hw,None,.28,BIA,2,0,1,LEG if s.r.random()<.85 else None)
                s.b(L,c-.72,c+.72,z+.95+hw,z+1.10+hw,0,.10,PIE)
                if f==0: s.b(L,c-.85,c+.85,z+1.32+hw,z+1.45+hw,0,.24,PIE)
                if f==0 and lungo and j%2==0: s.balcone(L,c-1.0,c+1.0,z+.05,.95,'ferro')
            s.b(L,-.06,l+.06,z+fh-.16,z+fh,0,.08,PIE,1,0)
        for a in(0,l-.55):                 # bugnato d'angolo
            for k in range(int((H-g)/.62)): 
                if HI: s.b(L,a+(0 if k%2 else (.12 if a else 0)),a+.55-(0 if k%2 or a else .12),g+k*.62+.04,g+k*.62+.58,0,.05,PIE,0)
        s.b(L,-.35,l+.35,H-.05,H+.25,0,.40,BIA)
        if HI: [s.b(L,x,x+.18,H-.32,H-.05,0,.32,BIA) for x in [q*.75+.2 for q in range(int(l/.75))]]
    s.padiglione(H+.25,3.0,.55); return s
def pz_mattoni(F=4):
    s=Pal(17,12,4); fh=3.0; H=F*fh+.6
    for i,(L,l) in enumerate(s.L):
        B=divide(l,2.85); n=len(B); lungo=i%2==0; s.q(L,0,l,0,.6,0,MAT)
        for f in range(F):
            z=.6+f*fh
            for j,(a,b) in enumerate(B):
                c=(a+b)/2; bal=lungo and j in(1,n-2)
                if lungo and j==n//2: s.cella(L,a,b,z,z+fh,c-.7,c+.7,z+(.0 if f==0 else .6),z+2.5,TIN,.2,GRI,2,0,0,cella=6)
                elif bal: s.cella(L,a,b,z,z+fh,c-.75,c+.75,z+.05,z+2.4,None,.2,BIA,2,s.r.choice((0,.3,.6)),0)
                elif not lungo and j==0: s.q(L,a,b,z,z+fh,0,MUR)
                else: s.cella(L,a,b,z,z+fh,c-.6,c+.6,z+.95,z+2.35,None,.2,BIA,2,s.r.choice((0,0,.35,1)),1)
                if bal: s.balcone(L,a-.3,b+.3,z+.02,1.3,'ferro' if j==1 else 'muro'); 
                if bal and s.r.random()<.3: s.tendasole(L,a,b,z+2.8,1.2,VEN)
            s.b(L,-.02,l+.02,z-.12,z+.10,0,.04,TIN,1,0)
        if lungo and i==0: s.b(L,l/2-1.6,l/2+1.6,3.1,3.3,0,1.3,BIA)
    s.padiglione(H,2.4,.8); return s
def pz_torre(F=30):
    s=Pal(24,17,5); fh=3.0; g=4.5; H=g+F*fh
    for i,(L,l) in enumerate(s.L):
        B=divide(l,3.0); n=len(B)
        for a,b in B: s.cella(L,a,b,0,g,a+.3,b-.3,.2,3.7,CEM if 0 else TIN,.4,SCU,0,0,0,cella=s.r.choice((6,1)))
        for f in range(F):
            z=g+f*fh
            s.q(L,0,l,z,z+.95,0,MUR if f%6 else TIN); s.q(L,0,l,z+2.45,z+fh,0,MUR)
            if HI: s.poly([L.P(0,z+.95,0),L.P(l,z+.95,0),L.P(l,z+.95,-.18),L.P(0,z+.95,-.18)],PIE)
            for j,(a,b) in enumerate(B):
                log=j%3==1
                s.vetro(L,a,b,z+.95,z+2.45,-.18)
                if s.r.random()<.2: s.q(L,a+.15,b-.15,z+1.6,z+2.45,-.14,TAP)
                if HI: s.q(L,(a+b)/2-.04,(a+b)/2+.04,z+.95,z+2.45,-.13,BIA)
                if log: s.b(L,a+.05,b-.05,z-.05,z+1.0,0,.75,TIN if HI else TIN,HI,1)
        for a,b in B[1:]: s.b(L,a-.16,a+.16,g,H,-.2,.12,MU2 if 0 else MUR,0)
        s.b(L,0,.32,g,H,-.2,.12,MUR,0); s.b(L,l-.32,l,g,H,-.2,.12,MUR,0)
    s.piano(H,1.3); s.blocco(-6,6,-4,4,H,H+4.2,MU2,CEM)
    for x in(-5,5): s.antenna(x,0,H+4.2,7)
    return s
def pz_vetro(F=6):
    s=Pal(26,15,6); fh=3.5; g=4.4; H=g+F*fh
    for i,(L,l) in enumerate(s.L):
        B=divide(l,2.2); n=len(B)
        for j,(a,b) in enumerate(B): s.cella(L,a,b,0,g,a+.06,b-.06,.12,3.9,TIN,.5,SCU,1,0,0,cella=s.r.choice((6,1,5,9)))
        for f in range(F):
            z=g+f*fh; s.b(L,-.1,l+.1,z-.25,z+.85,0,.22,MUR,1,1)
            piano=s.r.choice((0,1,2))
            for j,(a,b) in enumerate(B):
                s.vetro(L,a,b,z+.85,z+3.25,-.05,s.r.choice(((1,6,5),(12,14,11,6),(13,15,1,11))[piano])); 
                if HI or j%2==0: s.b(L,a-.035,a+.035,z+.85,z+3.25,-.05,.06,SCU,0)
                if s.r.random()<.3: s.q(L,a+.05,b-.05,z+3.25-s.r.uniform(.4,1.7),z+3.25,-.03,BIA)
                if HI and (j+f*2)%7==0: s.b(L,a+.04,a+.46,z+.85,z+3.25,-.05,.20,TIN,0)
        s.b(L,-.1,l+.1,H-.25,H+.7,0,.22,MUR)
    W,D=s.W/2,s.D/2; s.poly([(-W,-D,H+.3),(W,-D,H+.3),(W,D,H+.3),(-W,D,H+.3)],CEM)
    a=Pal(18,9,7); a.v,a.f,a.m,a.uv,a.n,a.idx=s.v,s.f,s.m,s.uv,s.n,s.idx          # attico arretrato
    for L,l in a.L:
        for x,y in divide(l,2.6): a.cella(L,x,y,H+.3,H+3.4,x+.15,y-.15,H+.45,H+2.9,TIN,.15,SCU,1,0,0)
        a.b(L,-1,l+1,H+3.4,H+3.65,-.5,1,BIA)
    a.poly([(-9,-4.5,H+3.6),(9,-4.5,H+3.6),(9,4.5,H+3.6),(-9,4.5,H+3.6)],CEM)
    for x in(-5,-1,4): s.blocco(x,x+2,-1,1,H+3.6,H+4.8,CLI,GRI)
    return s
def pz_lamelle(F=8):
    s=Pal(30,12,8); fh=2.8; g=2.6; H=g+F*fh
    for i,(L,l) in enumerate(s.L):
        B=divide(l,3.0); lungo=i%2==0
        for f in range(-1,F):
            z=g+f*fh if f>=0 else 0; h=fh if f>=0 else g
            for j,(a,b) in enumerate(B):
                c=(a+b)/2; sc=lungo and j%5==2
                if not lungo and j!=1: s.q(L,a,b,z,z+h,0,MUR if j else TIN); continue
                if f<0: 
                    if sc and i==0: s.q(L,a,b,0,g,0,TIN); portone(s,L,c,1.6,2.2)
                    else: s.cella(L,a,b,0,g,c-.7,c+.7,1.5,2.1,TIN,.12,BIA,1,0,0,cella=12)
                elif sc: s.cella(L,a,b,z,z+h,c-.9,c+.9,z+.25,z+2.5,TIN,.12,BIA,2,0,0,cella=6)
                else: s.cella(L,a,b,z,z+h,c-1.0,c+1.0,z+.85,z+2.3,MUR if (j+(f//2))%4 else TIN,.12,BIA,3,s.r.choice((0,0,0,.4)),1)
                if lungo and i==0 and j%5 in(0,4) and f>=0: s.balcone(L,a+.15,b-.15,z+.02,1.2,'muro')
        if HI:
            for f in range(F): s.q(L,0,l,g+f*fh-.02,g+f*fh+.02,.004,GRI)
    s.piano(H,.7); return s
def pz_villetta():
    s=Pal(11,9,9); fh=3.0; H=6.3
    for i,(L,l) in enumerate(s.L):
        B=divide(l,2.75); n=len(B); s.q(L,0,l,0,.3,0,PIE)
        for f in range(2):
            z=.3+f*fh
            for j,(a,b) in enumerate(B):
                c=(a+b)/2
                if i==0 and f==0 and j==1: s.cella(L,a,b,z,z+fh,c-.55,c+.55,z,z+2.25,None,.2,MAR,1,0,0,cella=6)
                elif i==0 and f==0 and j==3: s.cella(L,a,b,z,z+fh,c-1.1,c+1.1,z,z+2.3,None,.2,MAR,0,1,0)
                elif i==0 and f==1 and j in(1,2): s.cella(L,a,b,z,z+fh,c-.6,c+.6,z+.04,z+2.3,None,.2,BIA,2,0,0,LEG)
                elif i%2 and j==1: s.q(L,a,b,z,z+fh,0,MUR)
                else: s.cella(L,a,b,z,z+fh,c-.5,c+.5,z+.95,z+2.3,None,.2,BIA,2,0,1,LEG)
        if i==0: s.balcone(L,B[1][0]+.1,B[2][1]-.1,.3+fh+.02,1.3,'ferro')
    s.padiglione(H,2.5,.8); return s
# ================================================================ alberi
CELLE=dict(olivo=0,pino=1,ficus=2,tiglio=3,abete=4,palma=5,cipresso=6,betulla=7)
class Alb(Me):
    def __init__(s,cel,seed): super().__init__(); s.r=random.Random(seed); s.c=CELLE[cel]; s.cen=V((0,0,0))
    def tubo(s,P,R_,m,lati=7):
        lati=lati if HI else max(3,lati//2); P=[V(p) for p in P]; up=V((1,0,0)); Q=[]
        for i,p in enumerate(P):
            t=((P[min(i+1,len(P)-1)]-P[max(i-1,0)])).normalized(); u=(up-t*up.dot(t)); u=u.normalized() if u.length>.05 else V((0,1,0)); w=t.cross(u); up=u
            Q.append([(p+(u*math.cos(2*math.pi*k/lati)+w*math.sin(2*math.pi*k/lati))*R_[i]) for k in range(lati)])
        for i,(a,b) in enumerate(zip(Q,Q[1:])):
            for k in range(lati):
                j=(k+1)%lati; s.poly([a[k],a[j],b[j],b[k]],m,None,[(a[k]-P[i]).normalized(),(a[j]-P[i]).normalized(),(b[j]-P[i+1]).normalized(),(b[k]-P[i+1]).normalized()])
    def ramo(s,a,b,r0,r1,m,storto=.12,lati=6,k=5):
        a,b=V(a),V(b); L=(b-a).length; k=k if HI else 2; P=[]
        for i in range(k+1): t=i/k; o=V((s.r.uniform(-1,1),s.r.uniform(-1,1),s.r.uniform(-.6,.6)))*L*storto*(0 if i in(0,k) else 1)*.6; P.append(a.lerp(b,t)+o+V((0,0,-L*.10*math.sin(math.pi*t))))
        s.tubo(P,[r0+(r1-r0)*i/k for i in range(k+1)],m,lati); return P
    def carta(s,base,su,nor,L,W,m=FOG,curva=0):            # rametto: base, direzione, faccia
        su=su.normalized(); x=su.cross(nor); x=x.normalized() if x.length>.01 else V((1,0,0)); c=s.c; X,Y=c%4,1-c//4; e=.006
        p0,p1=base-x*W/2,base+x*W/2; p2,p3=p1+su*L,p0+su*L; U=lambda a,b:((X+e+a*(1-2*e))/4,(Y+e+b*(1-2*e))/2); N=[((p-s.cen).normalized()*.8+V((0,0,.35))+nor*.15).normalized() for p in(p0,p1,p2,p3)]
        s.poly([p0,p1,p2,p3],m,[U(0,0),U(1,0),U(1,1),U(0,1)],N)
    def fogliame(s,lobi,n,L,vuoto=.55,giu=.0):             # lobi: (centro, raggi); i rametti partono da dentro e escono dalla superficie
        n=n if HI else max(12,int(n*.17)); L=L if HI else L*2.2; vol=[a[1][0]*a[1][1]+a[1][0]*a[1][2] for a in lobi]; zs=[c[2]+r[2] for c,r in lobi]; zi=[c[2]-r[2] for c,r in lobi]
        for (c,r),v in zip(lobi,vol):
            c=V(c)
            for i in range(max(4,round(n*v/sum(vol)))):
                k=i+.5; ph=math.acos(1-2*k/max(4,round(n*v/sum(vol)))); th=math.pi*(1+5**.5)*k+s.r.uniform(-.3,.3); d=V((math.sin(ph)*math.cos(th),math.sin(ph)*math.sin(th),math.cos(ph)))
                q=s.r.uniform(vuoto,.92); p=c+V((d.x*r[0],d.y*r[1],d.z*r[2]))*q
                if any(((p-V(c2))/1).length<min(r2)*.55 for c2,r2 in lobi if V(c2)!=c): continue
                su=(d+V((s.r.uniform(-.5,.5),s.r.uniform(-.5,.5),s.r.uniform(-.1,.6)-giu))).normalized(); nor=(d.cross(su)+V((s.r.uniform(-1,1),s.r.uniform(-1,1),s.r.uniform(-1,1)))*.9).normalized(); nor=(nor-su*nor.dot(su)).normalized()
                t=(p.z-min(zi))/(max(zs)-min(zi)); m=FO2 if q<vuoto+.10 or t<.22 else FO3 if t>.72 and q>.7 else FOG
                s.carta(p-su*L*.45,su,nor,L*s.r.uniform(.8,1.15),L*s.r.uniform(.85,1.1),m)
def al_olivo():
    s=Alb('olivo',1); s.cen=V((0,0,2.6)); lobi=[((.9,.2,3.1),(1.35,1.3,1.0)),((-.8,.7,3.3),(1.3,1.2,1.05)),((-.4,-.9,3.0),(1.35,1.25,.95)),((.2,.1,3.9),(1.2,1.2,.9))]
    s.tubo([(0,0,-.1),(.05,.03,.35),(-.08,.05,.8),(.06,-.02,1.25)],[.42,.30,.25,.27],COO,10); 
    for c,r in lobi: P=s.ramo((.03,0,1.15),(c[0]*.75,c[1]*.75,c[2]-.2),.16,.05,COO,.25); [s.ramo(P[-2],V(c)+V((s.r.uniform(-1,1),s.r.uniform(-1,1),s.r.uniform(-.2,.6)))*r[0]*.7,.05,.015,COO,.1,4,3) for _ in range(3 if HI else 1)]
    s.fogliame(lobi,620,.70); return s
def al_pino():
    s=Alb('pino',2); H=9.2; s.cen=V((0,0,H-1.8)); lobi=[((2.0*math.cos(a),2.0*math.sin(a),H+.15*math.sin(a*3)),(1.9,1.9,.85)) for a in [i*2*math.pi/6+.3 for i in range(6)]]+[((0,0,H+.55),(2.2,2.2,.95))]
    P=s.ramo((0,0,-.1),(.35,.2,H-2.2),.34,.22,COP_,.035,10,7)
    for c,r in lobi: s.ramo(P[-1],(c[0]*1.15,c[1]*1.15,c[2]-.45),.12,.04,COP_,.08); s.ramo(P[-1],(c[0]*.6-c[1]*.4,c[1]*.6+c[0]*.4,c[2]-.4),.09,.03,COP_,.08)
    s.fogliame(lobi,680,.88,.45,-.55); return s
def al_ficus():
    s=Alb('ficus',3); s.cen=V((0,0,4.2)); lobi=[((2.0*math.cos(a),2.0*math.sin(a),4.6+.35*math.cos(a*2)),(1.95,1.95,1.6)) for a in [i*2*math.pi/5 for i in range(5)]]+[((0,0,5.8),(2.3,2.3,1.6))]
    s.tubo([(0,0,-.1),(0,0,.5),(.05,.05,1.6),(0,0,2.4)],[.52,.38,.33,.36],COR,10)
    for c,r in lobi: s.ramo((0,0,2.2),(c[0]*.85,c[1]*.85,c[2]),.19,.05,COR,.12)
    s.fogliame(lobi,980,.82); return s
def al_tiglio():
    s=Alb('tiglio',4); s.cen=V((0,0,5.6)); lobi=[((0,0,4.2),(2.6,2.6,1.6)),((1.1,.5,5.8),(2.0,2.0,1.7)),((-1.1,.4,6.0),(2.0,2.0,1.7)),((.1,-1.1,5.9),(2.0,2.0,1.7)),((.1,.2,7.7),(1.7,1.7,1.7)),((0,.1,9.0),(1.0,1.0,1.2))]
    P=s.ramo((0,0,-.1),(.1,0,7.6),.30,.08,COR,.03,9,7)
    for c,r in lobi[:4]:
        for a in(0,2.1,4.2): s.ramo((0,0,c[2]-1.4),(c[0]*.6+r[0]*.7*math.cos(a),c[1]*.6+r[1]*.7*math.sin(a),c[2]+.3),.09,.02,COR,.08,5,4)
    s.fogliame(lobi,980,.78); return s
def al_betulla():
    s=Alb('betulla',5); s.cen=V((0,0,6.5)); s.ramo((0,0,-.1),(.2,.1,10.4),.17,.03,BET,.03,8,8); lobi=[((.5*math.cos(i*2.4),.5*math.sin(i*2.4),3.6+i*.95),(1.45-.10*i,1.45-.10*i,1.0)) for i in range(8)]
    for c,r in lobi:
        for a in(0,2.1,4.2): s.ramo((.03,.01,c[2]-.5),(c[0]+r[0]*.8*math.cos(a+c[2]),c[1]+r[1]*.8*math.sin(a+c[2]),c[2]+.4),.035,.01,BET if a else COR,.08,4,3)
    s.fogliame(lobi,640,.64,.35,.45); return s
def al_abete():
    s=Alb('abete',6); H=13.5; s.tubo([(0,0,-.1),(0,0,H*.5),(0,0,H)],[.27,.15,.02],COR,8); T=23 if HI else 12
    for i in range(T):
        t=i/(T-1); z=1.3+(H-1.7)*t**.94; R_=(2.9*(1-t)**.85+.25); n=max(4,round((11 if HI else 6)*(1-t*.55)))
        for k in range(n):
            a=2*math.pi*k/n+i*1.1+s.r.uniform(-.2,.2); d=V((math.cos(a),math.sin(a),-.30+.55*t+s.r.uniform(-.08,.08))); s.cen=V((0,0,z-1.2)); lat=V((-math.sin(a),math.cos(a),0)); L=R_*s.r.uniform(.88,1.12)*1.08
            up=lat.cross(d.normalized()); up=up if up.z>0 else -up; w=min(L*1.05,1.5 if HI else 2.4)
            s.carta(V((0,0,z)),d,(up+lat*s.r.uniform(-.35,.35)).normalized(),L,w,FO3 if t>.8 else FOG if i%2 else FO2)
            if HI and t<.9: s.carta(V((0,0,z))+d*L*.25,d+V((0,0,-.28)),(up+lat*s.r.choice((-1,1))*1.3).normalized(),L*.75,w*.8,FO2)
    s.cen=V((0,0,H-2)); [s.carta(V((0,0,H-.9)),V((0,0,1)),V((math.cos(a),math.sin(a),0)),1.4,.7,FO3) for a in(0,1.57)]; return s
def al_cipresso():
    s=Alb('cipresso',7); H=11; s.tubo([(0,0,-.1),(0,0,2),(0,0,H*.8)],[.24,.18,.04],COR,7); n=560 if HI else 100
    for i in range(n):
        t=(i+.5)/n; z=.5+(H-1.4)*t; R_=1.15*math.sin(math.pi*min(1,.16+t*.80))**.6*(1-.25*t); a=i*2.39996; q=s.r.uniform(.55,.95); p=V((math.cos(a)*R_*q,math.sin(a)*R_*q,z)); s.cen=V((0,0,z-.3)); su=V((math.cos(a)*.22,math.sin(a)*.22,1)); L=(1.1 if HI else 2.3)*(1-.25*t)
        s.carta(p-su*L*.4,su,V((math.cos(a+s.r.uniform(-1.2,1.2)),math.sin(a+s.r.uniform(-1.2,1.2)),.1)).normalized(),L,L*.95,FO2 if q<.68 else FO3 if t>.7 and q>.85 else FOG)
    return s
def al_palma():
    s=Alb('palma',8); H=7.6; k=26 if HI else 6; P=[V((.45*(i/k)**2,.1*math.sin(i/k*3),H*i/k-.1*(i==0))) for i in range(k+1)]; s.tubo(P,[(.30-.09*i/k+(.10*(1-i/k)**8))*(1.10 if i%2 else .92) for i in range(k+1)],COL_,9); c=P[-1]; s.cen=c-V((0,0,1.5)); n=34 if HI else 16
    s.tubo([c-V((0,0,.55)),c-V((0,0,.1)),c+V((0,0,.35))],[.24,.40,.10],COL_,8)
    for i in range(n):
        a=i*2.39996; t=i/(n-1); e=1.25-1.75*t+s.r.uniform(-.1,.1); L=2.9+s.r.uniform(-.3,.3); g=6 if HI else 3; p=c+V((0,0,.15)); h=V((math.cos(a),math.sin(a),0)); lat=V((-math.sin(a),math.cos(a),0)); Q=[]
        for j in range(g+1): Q.append(p.copy()); an=e-1.55*(j/g)**1.3; p=p+(h*math.cos(an)+V((0,0,math.sin(an))))*L/g
        X,Y=s.c%4,1-s.c//4
        for j in range(g):                          # fronda ad arco, piegata a V lungo la nervatura
            for q in(-1,1):
                w=.72; U=lambda x,y:((X+.5+x*.49)/4,(Y+.02+y*.96)/2); dz=V((0,0,-.22)); A_,B_=Q[j],Q[j+1]; pts=[A_,A_+lat*w*q+dz,B_+lat*w*q+dz,B_]; uv=[U(0,j/g),U(q,j/g),U(q,(j+1)/g),U(0,(j+1)/g)]; N=[(V((0,0,.8))+h*.35+lat*q*.3).normalized()]*4
                if q<0: pts,uv=pts[::-1],uv[::-1]
                s.poly(pts,FO2 if t>.8 else FO3 if t<.3 else FOG,uv,N)
    return s
ALB=dict(al_olivo=al_olivo,al_pino=al_pino,al_ficus=al_ficus,al_tiglio=al_tiglio,al_abete=al_abete,al_palma=al_palma,al_cipresso=al_cipresso,al_betulla=al_betulla)
PZZ=dict(pz_balconi=pz_balconi,pz_moderno=pz_moderno,pz_storico=pz_storico,pz_mattoni=pz_mattoni,pz_torre=pz_torre,pz_vetro=pz_vetro,pz_lamelle=pz_lamelle,pz_villetta=pz_villetta,pz_palazzina=lambda:pz_moderno(3,40,4))
OUT={}; import time; t0=time.time()
for HI in(True,False):
    for D_,k in((ALB,2000),(PZZ,300)):
        SC=k
        for n,f in D_.items(): piece(n); f().fine(n+('_hi' if HI else '_lo')); bpy.context.view_layer.update(); o=OUT.setdefault(n,{'s':1/k}); TRI[n+('_hi' if HI else '_lo')]=sum(len(p.vertices)-2 for x in COL.objects for p in x.data.polygons); o['hi' if HI else 'lo']=export(n+('_hi' if HI else '_lo'))
js='// --- src/graphics/Outdoor3DModel.js ---\n// Generato da tools/generate_outdoor3d.py: non modificare a mano.\nwindow.HIL_OUTDOOR_MODEL = '+json.dumps({'scale':1/2000,'srgb':1,'palette':PAL,'pieces':OUT},separators=(',',':'))+';\n'
open(R+'/src/graphics/Outdoor3DModel.js','w',encoding='utf8',newline='\n').write(js); print('TRIANGOLI scritto',len(js)//1024,'KB','%.0fs'%(time.time()-t0),TRI)
x=0
for c in list(S.collection.children):
    for o in c.objects: o.location.x+=x
    x+=32 if c.name.startswith('pz') else 11
bpy.context.preferences.filepaths.save_version=0; bpy.ops.wm.save_as_mainfile(filepath=R+'/models/esterni.blend',compress=True)
