"""Pattinata ricavata dal video videos/skating.mp4 -> tools/skate_motion.json (la usa tools/build_skating3d_preview.py).

1. track: MediaPipe Pose (gratuito, gira sul PC) riconosce le articolazioni in ogni fotogramma -> tools/.cache/skating_pose.json
2. ciclo: le falcate dei quattro tratti sono allineate e mediate in un ciclo solo (serie di Fourier, i fotogrammi sbagliati pesano
   poco); sinistra e destra si completano a vicenda, perché la telecamera ne vede bene una alla volta
3. scheletro: direzioni di coscia, tibia, busto e braccia portate sui perni del gioco; pattino a terra durante la spinta, pala a terra
SEG: tratti senza stacchi del video e fotogrammi di massima spinta della gamba destra: sono da rifare per un altro video.
Uso (dalla cartella del progetto):  python tools/generate_skate_motion.py . [pose_landmarker_heavy.task]
Il modello e il pacchetto mediapipe servono solo se manca il file in .cache.
"""
import json, os, sys
import numpy as np
from scipy.ndimage import gaussian_filter1d as gf
from scipy.spatial.transform import Rotation

R = lambda f: os.path.join(sys.argv[1], f)
RAW = R('tools/.cache/skating_pose.json')

def track():
    import cv2, mediapipe as mp
    from mediapipe.tasks import python as P
    from mediapipe.tasks.python import vision as V
    def mk(): return V.PoseLandmarker.create_from_options(V.PoseLandmarkerOptions(base_options=P.BaseOptions(model_asset_buffer=open(sys.argv[2],'rb').read()),running_mode=V.RunningMode.IMAGE,min_pose_detection_confidence=.3,min_pose_presence_confidence=.3))
    c=cv2.VideoCapture(R('videos/skating.mp4'));F=[]
    while True:
        ok,f=c.read()
        if not ok:break
        F.append(cv2.cvtColor(f,cv2.COLOR_BGR2RGB))
    small=[cv2.resize(f[300:],(90,122)).astype(float) for f in F]
    d=[0]+[abs(a-b).mean() for a,b in zip(small,small[1:])]
    L=mk();out=[];box=None
    def det(im):
        r=L.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=np.ascontiguousarray(im)));return r if r.pose_landmarks else None
    for i,f in enumerate(F):
        H,W=f.shape[:2];res=None
        for k in range(3):
            if box is None or k==2 or d[i]>18 and k==0: x0,y0,s=-280,0,1280
            else: x0,y0,s=box
            pad=np.full((s,s,3),200,np.uint8);xa,ya,xb,yb=max(0,x0),max(0,y0),min(W,x0+s),min(H,y0+s)
            pad[ya-y0:yb-y0,xa-x0:xb-x0]=f[ya:yb,xa:xb]
            r=det(cv2.resize(pad,(768,768),interpolation=cv2.INTER_CUBIC))
            if not r: box=None;continue
            p=np.array([[l.x*s+x0,l.y*s+y0,l.visibility] for l in r.pose_landmarks[0]])
            lo,hi=p[:,:2].min(0),p[:,:2].max(0);cc=(lo+hi)/2;ss=int(max(hi-lo)*1.35)
            nb=(int(cc[0]-ss/2),int(cc[1]-ss/2),ss);first=s==1280;box=nb
            res=(p,np.array([[l.x,l.y,l.z] for l in r.pose_world_landmarks[0]]))
            if not first:break
        out.append(None if res is None else dict(p=res[0].round(2).tolist(),w=res[1].round(4).tolist()))
    json.dump(dict(cuts=[i for i,v in enumerate(d) if v>18],f=out),open(RAW,'w'))
    print('persi',sum(o is None for o in out))

if not os.path.exists(RAW): track()

# ------------------------------------------------------------ ciclo
d=json.load(open(RAW));W=np.array([f['w'] for f in d['f']]);P=np.array([f['p'] for f in d['f']])
V=np.stack([W[:,:,0],-W[:,:,1],-W[:,:,2]],-1)
SEG=[((0,76),[3,33,64]),((78,152),[85,104.5,125.5,145]),((153,200),[160,178,193]),((219,262),[220,236,251.5,269])]
MIR=np.arange(33)
for a,b in((11,12),(13,14),(15,16),(17,18),(19,20),(21,22),(23,24),(25,26),(27,28),(29,30),(31,32),(7,8),(2,5),(1,4),(3,6),(9,10)):MIR[a],MIR[b]=b,a
def frame(e):
    X,Y,Z=V[...,0],V[...,1],V[...,2];c,s=np.cos(e),np.sin(e);return np.stack([X,Y*c+Z*s,-Y*s+Z*c],-1)
def body(e,peaks):
    G=frame(e);B=[];PH=[];ID=[];FR=[]
    for k,((a,b),_) in enumerate(SEG):
        g=G[a:b];T=np.mean(np.diff(peaks[k]))
        hv=(g[:,24]-g[:,23])[:,[0,2]];sv=(g[:,12]-g[:,11])[:,[0,2]]
        u=hv/np.linalg.norm(hv,axis=1)[:,None]+.7*sv/np.linalg.norm(sv,axis=1)[:,None]
        ang=np.unwrap(np.arctan2(u[:,1],u[:,0]));t=np.arange(len(ang));A=np.stack([np.ones_like(t),t],1).astype(float)
        co=np.linalg.lstsq(A,ang,rcond=None)[0];ang=.6*(A@co)+.4*gf(ang,T*.6)
        r=np.stack([np.cos(ang),0*ang,np.sin(ang)],1);f=np.stack([r[:,2],0*ang,-r[:,0]],1)   # avanti = su x destra
        c=(g[:,23]+g[:,24])/2;q=g-c[:,None]
        B.append(np.stack([np.einsum('ijk,ik->ij',q,r),q[...,1],np.einsum('ijk,ik->ij',q,f)],-1))
        p=np.array(peaks[k]);n=np.arange(len(p));fr=np.arange(a,b)
        ph=np.interp(fr,p,n);ph=np.where(fr<p[0],(fr-p[0])/T,ph);ph=np.where(fr>p[-1],n[-1]+(fr-p[-1])/T,ph)
        PH.append(ph);ID.append(np.full(b-a,k));FR.append(fr)
    return np.concatenate(B),np.concatenate(PH),np.concatenate(FR)
K=3
def basis(ph):return np.stack([np.ones_like(ph)]+[f(2*np.pi*k*ph) for k in range(1,K+1) for f in(np.cos,np.sin)],1)
def fit(B,ph,vis,mirror=True,it=12):
    X=basis(ph);Y=B;w0=vis
    if mirror:
        M=B[:,MIR]*np.array([-1,1,1]);X=np.concatenate([X,basis(ph+.5)]);Y=np.concatenate([B,M]);w0=np.concatenate([vis,vis[:,MIR]])
    C=np.zeros((X.shape[1],33,3));w=w0.copy()
    for _ in range(it):
        for j in range(33):
            s=np.sqrt(w[:,j])[:,None];C[:,j]=np.linalg.lstsq(X*s,Y[:,j]*s,rcond=None)[0]
        r=np.linalg.norm(Y-np.einsum('ab,bjk->ajk',X,C),axis=-1);w=w0/(1+(r/.09)**2)
    return C,r,w
VIS=lambda fr:np.clip(P[fr][:,:,2],.05,1)**1.5
KEY=[11,12,23,24,25,26,27,28,29,30,31,32]
def cost(x):
    pk=[];i=1
    for (_,p) in SEG: pk.append(np.array(p,float)+x[i:i+len(p)]*4);i+=len(p)
    B,ph,fr=body(x[0],pk);C,r,w=fit(B,ph,VIS(fr),it=5);v=VIS(fr);v=np.concatenate([v,v[:,MIR]])
    return float((np.log1p((r/.09)**2)*v)[:,KEY].sum()/v[:,KEY].sum())+.002*float((x[1:]**2).sum())
n=1+sum(len(p) for _,p in SEG)
x=np.zeros(n);x[0]=.17
# discesa per coordinate
st=np.full(n,.35);st[0]=.06;best=cost(x)
for rnd in range(5):
    for i in range(n):
        for s in(1,-1):
            y=x.copy();y[i]+=s*st[i];c=cost(y)
            if c<best:x,best=y,c;break
    st*=.65
print('costo',best,'tilt gradi',np.degrees(x[0]));pk=[];i=1
for (_,p) in SEG: pk.append((np.array(p)+x[i:i+len(p)]*4).round(1).tolist());i+=len(p)
print(pk);B,ph,fr=body(x[0],pk);C,r,w=fit(B,ph,VIS(fr));CA,_,_=fit(B,ph,VIS(fr),mirror=False)


# ------------------------------------------------------------ scheletro
N=32;t=np.arange(N)/N;B=basis(t)
rig=lambda A:A*np.array([1,1,-1])                 # laterale, su, avanti -> x, y, -z
Q=rig(np.einsum('ab,bjk->ajk',B,C))
nz=lambda v:v/np.linalg.norm(v,axis=-1,keepdims=True)
def smooth(y,k):                                  # periodico: tiene le prime k armoniche
    F=np.fft.rfft(y,axis=0);F[k+1:]=0;return np.fft.irfft(F,n=N,axis=0)
ss=lambda a,b,v:(lambda u:u*u*(3-2*u))(np.clip((v-a)/(b-a),0,1))
mat=lambda X,Y,Z:np.stack([X,Y,Z],-1)
q4=lambda M:(lambda q:np.where((np.cumsum(np.r_[0,(np.sum(q[1:]*q[:-1],1)<0)])%2)[:,None]==1,-q,q))(Rotation.from_matrix(M).as_quat())
UPL,LOW,SK=.35,.2825,.2135
UP=np.array([0,1,0.])
# bacino
hipv=nz(smooth(Q[:,24]-Q[:,23],2));yaw=np.arctan2(-hipv[:,2],hipv[:,0])*.8;roll=np.arcsin(np.clip(hipv[:,1],-1,1))*.8
tilt=-np.radians(14)
Hip=Rotation.from_euler('YXZ',np.stack([yaw,np.full(N,tilt),roll],1)).as_matrix()
# fase di appoggio: destra tocca da ~.33 e stacca a ~.98
con={'R':ss(.31,.42,t)*(1-ss(.86,.98,t))}
con['R']=con['R'];con['L']=np.roll(con['R'],N//2)
J={'L':(23,25,27,29,31,-1),'R':(24,26,28,30,32,1)}
leg={}
for s,(h,k,a,he,to,g) in J.items():
    d1=nz(Q[:,k]-Q[:,h]);d2=nz(Q[:,a]-Q[:,k])
    off=np.einsum('nij,j->ni',Hip,np.array([g*.128,-.03,0]))
    leg[s]=dict(d1=d1,d2=d2,off=off,an=off+UPL*d1+LOW*d2,foot=Q[:,to]-Q[:,he])
# altezza del bacino: il pattino in appoggio tocca terra
num=den=0
for s in 'LR':
    lean=np.degrees(np.arctan2(np.linalg.norm(leg[s]['d2'][:,[0]],axis=1),-leg[s]['d2'][:,1]))
    leg[s]['roll']=np.arctan2(leg[s]['d2'][:,0],-leg[s]['d2'][:,1])           # tibia inclinata di lato
    leg[s]['edge']=leg[s]['roll']*.62
    leg[s]['ah']=SK*np.cos(leg[s]['edge'])
    H=leg[s]['ah']-leg[s]['an'][:,1];w=con[s]**2*(1.02-ss(.8,1,np.roll(t,0) if s=='R' else np.roll(t,N//2)))+1e-3;num=num+w*H;den=den+w
H=smooth(num/den,2);print('bacino y',H.round(3).min(),H.round(3).max(),'spinta: reach')
out={}
hipP=np.zeros((N,3));hipP[:,1]=H
tr={}
def ik(S,T,pole,U,F):
    v=T-S;L=np.linalg.norm(v,axis=1);d=np.minimum(L,(U+F)*.992);n=v/L[:,None]
    e=pole-np.sum(pole*n,1)[:,None]*n;e=nz(e);ca=(U*U+d*d-F*F)/(2*U*d);sa=np.sqrt(1-ca**2)
    u=n*ca[:,None]+e*sa[:,None];f=(n*d[:,None]-u*U)/F;return u,f,L-d
rep={}
for s,(h,k,a,he,to,g) in J.items():
    l=leg[s];S=l['off']+hipP;A=l['an']+hipP;c=con[s];fl=l['ah']
    low=A[:,1].copy();sw=np.maximum(low,fl+.05*(1-c)*np.where(c<.02,1,1-c));A[:,1]=sw*(1-c)+fl*c
    A=np.stack([smooth(A[:,i],5) for i in range(3)],1);A[:,1]=A[:,1]*(1-c)+fl*c
    pole=nz(l['d1']-l['d2']);pole=nz(smooth(pole,3))
    u,f,miss=ik(S,A,pole,UPL,LOW);rep[s]=miss.max()
    zl=nz(f-np.sum(f*u,1)[:,None]*u);y=-u;xl=np.cross(y,zl);ML=mat(xl,y,zl)
    kn=np.arccos(np.clip(np.sum(u*f,1),-1,1))
    tr['leg'+s]=dict(q=q4(ML),p=S);tr['knee'+s]=dict(q=q4(Rotation.from_euler('x',-kn).as_matrix()))
    Kn=ML@Rotation.from_euler('x',-kn).as_matrix()
    # pattino: a terra piatto con la lama girata in fuori e sul filo interno; in volo segue la caviglia
    F=nz(smooth(l['foot'],3));tt=t if s=='R' else np.roll(t,N//2);fy=np.radians(smooth(6+8*ss(.3,.45,tt)*(1-ss(.98,1,tt))+22*ss(.6,.92,tt)*(1-ss(.99,1,tt))+30*(1-ss(0,.22,tt))*(tt<.5),4))
    fh=np.stack([g*np.sin(fy),0*fy,-np.cos(fy)],1)
    side=np.cross(fh,UP);e=l['edge'];sideL=np.stack([np.ones(N),0*e,0*e],1)
    up=nz(UP-np.outer(np.tan(e),[1,0,0]));up=nz(up-np.sum(up*fh,1)[:,None]*fh);Mst=mat(np.cross(up,-fh),up,-fh)
    rel=Rotation.from_matrix(np.transpose(Kn,(0,2,1))@Mst)
    pitch=np.clip(np.arctan2(F[:,1],np.hypot(F[:,0],F[:,2])),-1.1,.25)
    upS=nz(-f);fS=nz(fh-np.sum(fh*upS,1)[:,None]*upS);Msw=mat(np.cross(upS,-fS),upS,-fS)@Rotation.from_euler('x',np.full(N,-.18)).as_matrix()
    qa,qb=Rotation.from_matrix(Mst),Rotation.from_matrix(Msw);wr=(qa.inv()*qb).as_rotvec();Ms=(qa*Rotation.from_rotvec(wr*(1-c)[:,None])).as_matrix()
    tr['skate'+s]=dict(q=q4(np.transpose(Kn,(0,2,1))@Ms))
    rep['kn'+s]=np.degrees(kn).round().astype(int).tolist();rep['toe'+s]=np.degrees(fy).round().astype(int).tolist()
    rep['cav'+s]=np.degrees(np.arccos(np.clip(np.einsum('ni,ni->n',Ms[:,:,1],Kn[:,:,1]),-1,1))).round().astype(int).tolist()
for k,v in rep.items():print(k,v)
# busto
tv=smooth((Q[:,11]+Q[:,12])/2,2);ty=nz(tv);sv=nz(smooth(Q[:,12]-Q[:,11],2))
bk=np.radians(-4);ty=nz(np.einsum('ij,nj->ni',Rotation.from_euler('x',bk).as_matrix(),ty))
sx=nz(sv-np.sum(sv*ty,1)[:,None]*ty);sx=nz(.8*sx+.2*np.array([1,0,0]));sx=nz(sx-np.sum(sx*ty,1)[:,None]*ty)
Bw=mat(sx,ty,np.cross(sx,ty));HT=np.transpose(Hip,(0,2,1));BT=np.transpose(Bw,(0,2,1))
tr['hip']=dict(p=hipP+np.array([0,.03,0])*0+np.array([0,.03,0]),q=q4(Hip));tr['body']=dict(q=q4(HT@Bw))
Hd=Rotation.from_euler('YXZ',np.tile([0,-.17,0],(N,1))).as_matrix();tr['head']=dict(q=q4(BT@Hd))
bp=tr['hip']['p']+Hip@np.array([0,.10,0]);toB=lambda P:np.einsum('nij,nj->ni',BT,P-bp);dB=lambda V:np.einsum('nij,nj->ni',BT,V)
sh={'L':np.array([-.265,.58,0]),'R':np.array([.265,.58,0])}
def arm(s,T,pole):                               # T nel mondo -> perni guida
    S=np.tile(sh[s],(N,1));u,f,m=ik(S,toB(T),dB(pole),.29,.35);zl=-nz(f-np.sum(f*u,1)[:,None]*u);y=-u
    kn=np.arccos(np.clip(np.sum(u*f,1),-1,1));return dict(arm=q4(mat(np.cross(y,zl),y,zl)),elbow=q4(Rotation.from_euler('x',kn).as_matrix()),miss=float(m.max()))
W=lambda P:bp+np.einsum('nij,nj->ni',Bw,P)
s1=np.sin(2*np.pi*(t-.02));c1=np.cos(2*np.pi*(t-.02))
REACH=1.262-.12
def stick(top,dx,dz):                            # dalla mano alta alla pala, pala a terra
    h=top[:,1]-.03;hz=np.sqrt(np.maximum(.05,REACH**2-h*h));d=nz(np.stack([dx,0*dx,dz],1));return nz(d*hz[:,None]-UP*h[:,None])
A={}
# a due mani: la mano alta vicino all'anca sinistra, tutto oscilla col passo
top=W(np.tile([0,.58,0],(N,1)))+np.stack([-.13+.03*c1,-.36+.015*np.cos(4*np.pi*t),.06-.05*c1],1);d=stick(top,.42+.10*c1,-np.ones(N));bot=top+d*.30
a=arm('L',top,np.tile([-.8,-.35,.5],(N,1)));b=arm('R',bot,np.tile([.75,-.6,.45],(N,1)));print('due mani, scarto',a['miss'],b['miss'],'mano alta y',top[:,1].min().round(2),top[:,1].max().round(2))
A['two']=dict(armL=a['arm'],elbowL=a['elbow'],armR=b['arm'],elbowR=b['elbow'],top=top,dir=d)
# a una mano, dal video (lui tiene la stecca con la destra: qui specchiato, la mano alta del gioco è la sinistra)
QA=rig(np.einsum('ab,bjk->ajk',basis(t+.5),CA))[:,MIR]*np.array([-1,1,1])
sA=(QA[:,11]+QA[:,12])/2
arms={}
for s,(i,j,k) in {'L':(11,13,15),'R':(12,14,16)}.items():
    u=nz(smooth(QA[:,j]-QA[:,i],3));f=nz(smooth(QA[:,k]-QA[:,j],3));S=W(np.tile(sh[s],(N,1)));arms[s]=(S+.29*u+.35*f,u-f)
topO=arms['L'][0];print('una mano: mano alta',topO.min(0).round(2),topO.max(0).round(2),'libera',arms['R'][0].min(0).round(2),arms['R'][0].max(0).round(2))
topO[:,1]=np.clip(topO[:,1],.5,1.0);dO=stick(topO,.38+.16*c1,-np.ones(N))
a=arm('L',topO,arms['L'][1]);b=arm('R',arms['R'][0],arms['R'][1])
A['one']=dict(armL=a['arm'],elbowL=a['elbow'],armR=b['arm'],elbowR=b['elbow'],top=topO,dir=dO)
# video: fase e direzione della telecamera per ogni fotogramma
G=frame(x[0]);sync=[]
END=[78,153,219,275]
for k,((a_,b_),_) in enumerate(SEG):
    g=G[a_:b_];T=np.mean(np.diff(pk[k]));hv=(g[:,24]-g[:,23])[:,[0,2]];sv=(g[:,12]-g[:,11])[:,[0,2]]
    u=hv/np.linalg.norm(hv,axis=1)[:,None]+.7*sv/np.linalg.norm(sv,axis=1)[:,None];ang=np.unwrap(np.arctan2(u[:,1],u[:,0]))
    tt=np.arange(len(ang));co=np.polyfit(tt,ang,1);p=np.array(pk[k]);n=np.arange(len(p))
    s0=[0,78,153,219][k]
    for i in range(s0,END[k]):
        q=(i-p[0])/T if i<p[0] else n[-1]+(i-p[-1])/T if i>p[-1] else np.interp(i,p,n)
        sync.append([round(float(q),3),round(float(np.polyval(co,i-a_)),3),k])
r=lambda v,n=4:np.asarray(v).round(n).tolist()
o=dict(n=N,cycle=[round(float(np.mean(np.diff(p)))/30,3) for p in pk],kmh=[23,25,29,32],sync=sync,tracks={k:{a:r(b) for a,b in v.items()} for k,v in tr.items()},arms={k:{a:r(b) for a,b in v.items()} for k,v in A.items()})
json.dump(o,open(R('tools/skate_motion.json'),'w'),separators=(',',':'));print(o['cycle'],len(sync))
# dati per il gioco e l'editor: come sopra, senza l'aggancio al video
g={k:o[k] for k in ('n','cycle','kmh','tracks','arms')}
open(R('src/game/SkateMotion.js'),'w',encoding='utf-8',newline='\n').write("// Pattinata in avanti ricavata da un video: file generato da tools/generate_skate_motion.py, non modificare a mano.\nwindow.HIL_SKATE_MOTION = "+json.dumps(g,separators=(',',':'))+';\n')
