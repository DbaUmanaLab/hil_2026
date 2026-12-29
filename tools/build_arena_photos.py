"""Foto dei palazzetti per la schermata di scelta (src/ui/ArenaPick.js): assets/arenas/screen/<id>.jpg

Parte dall'originale in assets/arenas/ se è più nitido della miniatura (640 x 400), altrimenti dalla miniatura.
Da rilanciare quando si aggiunge o si sostituisce una foto:  python tools/build_arena_photos.py  (dalla cartella del progetto)
"""
import glob, json, os
from PIL import Image

A = json.load(open('src/data/arenas.json', encoding='utf-8')); A = A.get('arenas', A)
os.makedirs('assets/arenas/screen', exist_ok=True)
tot = 0
for i in A:
    src = f'assets/arenas/thumbs/{i}.jpg'
    for f in glob.glob(f'assets/arenas/{i}.*'):
        w, h = Image.open(f).size
        if min(w, h * 1.6) > 640: src = f
    im = Image.open(src).convert('RGB'); im.thumbnail((1600, 1600))
    out = f'assets/arenas/screen/{i}.jpg'; im.save(out, 'JPEG', quality=84, optimize=True, progressive=True)
    tot += os.path.getsize(out)
print(len(A), 'foto', round(tot / 1e6, 1), 'MB')
