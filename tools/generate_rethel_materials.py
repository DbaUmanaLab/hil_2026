"""Materiali del Gymnase André Chausson (Rethel): nodi di Blender cotti in immagini con Cycles, come i legni di Asiago.
  doghe      rivestimento della parete lunga, doghe orizzontali di pino, 3,0 x 1,2 m, 10 doghe
  lamellare  travi e arcarecci in lamellare ambrato, 3,0 x 0,9 m        arrampicata  lastre grigie della parete d'arrampicata, 3,0 x 3,0 m
Per ognuno <nome>.jpg (colore) e <nome>_n.jpg (rilievo). Si ripetono senza stacchi nei due versi.
Uscite: assets/textures/rethel/, models/rethel_materiali.blend.   Uso:  blender -b --factory-startup -P tools/generate_rethel_materials.py -- . [nome]
"""
import os,sys
_t=os.path.join(os.path.abspath(sys.argv[sys.argv.index('--')+1]),'tools'); _s=open(_t+'/generate_asiago_materials.py',encoding='utf8').read(); _v=open(_t+'/generate_villeneuve_materials.py',encoding='utf8').read()
exec(_s[_s.index('import bpy'):_s.index('def perline()')].replace('L=2.4','L=3.0')); exec(_v[_v.index('def anello('):_v.index('def lamellare()')])
def doghe(): return legno(1.2,10,(.66,.335,.115),(.43,.175,.050),14,ring=130.,gap=.0042,tint=.20,seed=31)
def lamellare(): return legno(.9,20,(.56,.270,.085),(.36,.140,.038),14,ring=120.,gap=.0009,tint=.18,cracks=.45,seed=23)
def arrampicata():
    H=3.0; U,VV=coords(); m=anello(.9,H,2.,3.); g=anello(38.,H,6.,4.,.75); b=anello(7.,H,18.,3.,.6); x=((U/1.5).op('FRACT')-.5)*1.5; y=((VV/1.5).op('FRACT')-.5)*1.5
    col=mix(m,(.235,.240,.245),(.315,.318,.318)); col=mix(smooth(g,.52,.70)*.30,col,(.42,.42,.41)); col=mix(smooth(b,.56,.74)*.25,col,(.16,.165,.17)); ht=g*.9+b*1.1; dots=None
    for dx in(-.5,0.,.5):                                # boccole filettate
        for dy in(-.5,0.,.5):
            p=x-dx; q=y-dy; k=smooth(sqrt(p*p+q*q),.011,.006); dots=k if dots is None else dots.op('MAXIMUM',k)
    col=mix(dots*.9,col,(.03,.03,.032)); e=(.75-ab(x)).op('MINIMUM',.75-ab(y)); j=smooth(e,.003,.008); col=mix(j,(.06,.06,.065),col); return col,ht+j*1.5-dots
TEX=dict(doghe=(doghe,1.2,1536,614),lamellare=(lamellare,.9,1536,461),arrampicata=(arrampicata,3.0,1024,1024))
exec(_s[_s.index("D=O+"):].replace('textures/asiago/','textures/rethel/').replace('asiago_legni','rethel_materiali'))
