"""Foglio unico dei cartelli di sicurezza: cartello dell'estintore, cartello DAE/AED, sportello del pronto soccorso, etichetta
della bombola. Le coordinate dei riquadri sono in ATLANTE (tools/generate_equipment3d.py).
Uso (dalla cartella del progetto): python tools/generate_safety_signs.py ."""
import sys,math
import numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter
K=2; N=1024
F=lambda n,s: ImageFont.truetype('C:/Windows/Fonts/'+n,int(s*K))
im=Image.new('RGB',(N*K,N*K),(235,236,234)); d=ImageDraw.Draw(im)
def P(o,*p): return [((o[0]+x)*K,(o[1]+y)*K) for x,y in p]
def txt(o,x,y,s,f,z,c): d.text(((o[0]+x)*K,(o[1]+y)*K),s,font=F(f,z),fill=c,anchor='mm')
def rr(o,x0,y0,x1,y1,r,c,out=None,w=0): d.rounded_rectangle(P(o,(x0,y0),(x1,y1)),r*K,fill=c,outline=out,width=w*K)
WH=(246,248,246)
# ---- DAE / AED, 384 x 512
o=(0,0); G=(0,128,72); d.rectangle(P(o,(0,0),(384,512)),fill=G); rr(o,9,9,375,503,16,None,WH,5)
cx,cy,s=182,178,8.6      # cuore
h=[(cx+s*16*math.sin(t)**3,cy-s*(13*math.cos(t)-5*math.cos(2*t)-2*math.cos(3*t)-math.cos(4*t))) for t in (i*2*math.pi/160 for i in range(160))]
d.polygon(P(o,*h),fill=WH)
d.polygon(P(o,(200,128),(150,200),(182,200),(162,268),(220,180),(188,180),(214,128)),fill=G)
d.rectangle(P(o,(322,40),(340,100)),fill=WH); d.rectangle(P(o,(301,61),(361,79)),fill=WH)
txt(o,192,378,'DAE','ariblk.ttf',112,WH); txt(o,192,462,'AED','arialbd.ttf',50,WH)
# ---- estintore, 384 x 384
o=(400,0); R=(196,18,28); d.rectangle(P(o,(0,0),(384,384)),fill=R); rr(o,9,9,375,375,14,None,WH,5)
rr(o,196,118,284,340,20,WH); d.pieslice(P(o,(196,88),(284,160)),180,360,fill=WH); d.rectangle(P(o,(228,66),(252,100)),fill=WH)
d.polygon(P(o,(214,70),(306,40),(312,54),(252,80),(214,84)),fill=WH); d.line(P(o,(228,74),(190,82),(172,112),(168,170),(172,236)),fill=WH,width=11*K,joint='curve')
d.polygon(P(o,(162,226),(182,226),(192,274),(156,274)),fill=WH); d.rectangle(P(o,(210,180),(270,190)),fill=R)
fl=[(78,342),(46,316),(44,272),(70,232),(72,180),(108,218),(112,244),(122,226),(146,276),(140,318),(112,342),(116,312),(98,276),(84,306),(90,342)]
for _ in range(3): fl=[q for a,b in zip(fl,fl[1:]+fl[:1]) for q in ((a[0]*.8+b[0]*.2,a[1]*.8+b[1]*.2),(a[0]*.2+b[0]*.8,a[1]*.2+b[1]*.8))]
d.polygon(P(o,*fl),fill=WH)
# ---- sportello del pronto soccorso, 384 x 480
o=(0,528); d.rectangle(P(o,(0,0),(384,480)),fill=(238,239,236)); rr(o,92,66,292,266,14,G); d.rectangle(P(o,(170,92),(214,240)),fill=WH); d.rectangle(P(o,(118,144),(266,188)),fill=WH)
txt(o,192,330,'PRONTO','arialbd.ttf',52,G); txt(o,192,386,'SOCCORSO','arialbd.ttf',52,G)
# ---- etichetta della bombola, 600 x 400
o=(400,528); d.rectangle(P(o,(0,0),(600,400)),fill=(240,238,228)); d.rectangle(P(o,(0,0),(600,86)),fill=(24,24,26)); txt(o,300,44,'ESTINTORE','ariblk.ttf',54,WH)
txt(o,300,118,'6 kg  POLVERE  ABC','arialbd.ttf',34,(20,20,20))
for i in range(3):
    x=40+i*180; rr(o,x,146,x+160,286,8,(255,255,255),(30,30,30),3); q=(o[0]+x,o[1]+146)
    rr(q,24,44,66,122,8,R); d.rectangle(P(q,(38,28),(52,46)),fill=(30,30,30))
    if i==0: d.ellipse(P(q,(74,18),(104,48)),outline=(30,30,30),width=5*K); d.line(P(q,(56,34),(74,33)),fill=(30,30,30),width=4*K)
    if i==1: d.line(P(q,(52,36),(92,50),(108,84)),fill=(30,30,30),width=6*K)
    if i==2: d.line(P(q,(52,36),(84,56)),fill=(30,30,30),width=6*K); d.polygon(P(q,(88,54),(146,96),(146,124),(88,68)),fill=(150,170,190))
for i,(l,c) in enumerate((('A',(30,120,60)),('B',(200,30,30)),('C',(30,80,160)))):
    x=60+i*70; rr(o,x,306,x+56,362,6,c); txt(o,x+28,334,l,'arialbd.ttf',38,WH)
for k in range(6): d.rectangle(P(o,(290,308+k*10),(290+[250,230,245,200,240,150][k],312+k*10)),fill=(120,120,118))
# ---- cuore piccolo, sul defibrillatore, 224 x 224
o=(800,0); d.rectangle(P(o,(0,0),(224,224)),fill=G); d.polygon(P(o,*[(112+(x-cx)*.66,112+(y-cy)*.66) for x,y in h]),fill=WH); d.polygon(P(o,(124,72),(88,120),(110,120),(96,166),(136,106),(114,106),(134,72)),fill=G)
im=im.resize((N,N),Image.LANCZOS); a=np.asarray(im).astype(float); rng=np.random.default_rng(3); a+=rng.normal(0,1.2,a.shape[:2])[...,None]
Image.fromarray(a.clip(0,255).astype('uint8')).save(sys.argv[1]+'/assets/textures/common/safety_signs.jpg',quality=92)
