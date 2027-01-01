"""Materiali del Gymnase Fernand Schwartz (Villeneuve): nodi di Blender cotti in immagini con Cycles, come i legni di Asiago.
  lamellare   legno lamellare di travi e arcarecci, 3,0 x 0,9 m, 20 lamelle       isolante  materassino blu del tetto, 3,0 x 3,0 m
  blocchi     parete in blocchi tortora sotto la fascia, 3,0 x 1,6 m              pannelli  lastre beige delle testate, 3,0 x 3,0 m
Per ognuno <nome>.jpg (colore) e <nome>_n.jpg (rilievo). Si ripetono senza stacchi nei due versi.
Uscite: assets/textures/villeneuve/, models/villeneuve_materiali.blend.
Uso:  blender -b --factory-startup -P tools/generate_villeneuve_materials.py -- . [nome]
"""
import os,sys
_t=os.path.join(os.path.abspath(sys.argv[sys.argv.index('--')+1]),'tools'); _s=open(_t+'/generate_asiago_materials.py',encoding='utf8').read()
exec(_s[_s.index('import bpy'):_s.index('def perline()')].replace('L=2.4','L=3.0'))
def anello(f,H,w=0.,d=3.,r=.55):                       # rumore periodico nei due versi
    U,VV=coords(); a=U*(2*math.pi/L); q=L/2/math.pi; b=VV*(2*math.pi/H); p=H/2/math.pi
    return noise(cos(a)*q*f,sin(a)*q*f,cos(b)*p*f,sin(b)*p*f+w,d,r)
def lamellare(): return legno(.9,20,(.70,.40,.155),(.50,.235,.075),16,ring=120.,gap=.0009,tint=.20,cracks=.35,seed=21)
def isolante():
    H=3.0; U,VV=coords(); m=anello(1.1,H,0.,3.); g=anello(9.,H,5.,4.,.65); f=anello(34.,H,9.,3.,.7); pie=anello(13.,H,14.,4.,.7)
    col=mix(m,(.020,.040,.082),(.040,.066,.118)); col=mix(smooth(g,.50,.64)*.75,col,(.085,.120,.180)); col=mix(smooth(f,.60,.72)*.55,col,(.26,.31,.37)); col=mix(smooth(f,.40,.30)*.5,col,(.008,.014,.030))
    cr=smooth(ab(pie-.5),.030,.004); col=mix(cr*.16,col,(.15,.19,.25)); ht=g*.9+f*.35+cr*.7
    e=(H/4-ab((VV/(H/2)).op('FRACT')*(H/2)-H/4)); j=smooth(e,.004,.02); col=mix(j,(.008,.012,.022),col); return col,ht*2.5+j*1.5
def blocchi():
    H=1.6; U,VV=coords(); h=.2; w=.5; r=(VV/h).op('FLOOR'); sh=(r*.5).op('FRACT')*w; q=(U+sh)/w; c=q.op('FLOOR').op('MODULO',L/w); x=(q.op('FRACT')-.5)*w; y=((VV/h).op('FRACT')-.5)*h
    k=white(c*7.13+r*31.7,3.); g=anello(60.,H,3.,4.,.75); m=anello(.9,H,8.,3.); p=anello(26.,H,20.,2.)
    col=mix(m,(.275,.225,.178),(.345,.290,.232)); col=mix(1.,col,grey(.90+k*.16),'MULTIPLY'); col=mix(smooth(g,.50,.68)*.35,col,(.45,.39,.32)); col=mix(smooth(p,.64,.74)*.5,col,(.13,.10,.078))
    e=(w/2-ab(x)).op('MINIMUM',h/2-ab(y)); j=smooth(e,.0025,.007); col=mix(j,(.205,.170,.138),col); return col,g*.9-smooth(p,.62,.74)*.9+j*1.4
def pannelli():
    H=3.0; U,VV=coords(); h=.6; y=((VV/h).op('FRACT')-.5)*h; r=(VV/h).op('FLOOR'); k=white(r,11.); m=anello(.8,H,2.,3.); g=anello(45.,H,6.,3.,.7); co=anello(2.4,H,30.,3.)
    col=mix(m,(.47,.435,.37),(.56,.525,.455)); col=mix(1.,col,grey(.95+k*.09),'MULTIPLY'); col=mix(smooth(co,.56,.74)*.22,col,(.36,.33,.28)); col=mix(smooth(g,.58,.70)*.18,col,(.33,.30,.25))
    rib=ab(sin(VV*(2*math.pi/.1))); e=h/2-ab(y); j=smooth(e,.004,.014); col=mix(1.,col,grey(.94+rib*.06),'MULTIPLY'); col=mix(j,(.22,.20,.17),col); return col,g*.35+rib*.5+j*1.6
TEX=dict(lamellare=(lamellare,.9,1536,461),isolante=(isolante,3.0,1024,1024),blocchi=(blocchi,1.6,1536,819),pannelli=(pannelli,3.0,1024,1024))
_e=_s[_s.index("D=O+"):].replace('textures/asiago/','textures/villeneuve/').replace('asiago_legni','villeneuve_materiali')
exec(_e)
