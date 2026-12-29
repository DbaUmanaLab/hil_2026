"""Anteprima dei colori del pubblico: preview/crowd_colors.html, da aprire con un doppio clic.

Foto degli spalti prese dal gioco vero, prima e dopo src/game/CrowdColors.js (tools/crowd_colors_draft/):
<palazzetto>_<oggi|nuovo>_<vicina|larga>.jpg e dati.json con le quote contate nelle stesse partite.
Uso (dalla cartella del progetto):  python tools/build_crowd_colors_preview.py .
"""
import base64, json, os, sys

R = lambda *a: os.path.join(sys.argv[1], *a)
D = json.load(open(R('tools/crowd_colors_draft/dati.json'), encoding='utf-8'))
for k, d in D.items():
    for q in ('oggi', 'nuovo'):
        for v in ('vicina', 'larga'):
            b = open(R('tools/crowd_colors_draft', f'{k}_{q}_{v}.jpg'), 'rb').read()
            d[q][v] = 'data:image/jpeg;base64,' + base64.b64encode(b).decode()
s = open(R('tools/crowd_colors_preview.template.html'), encoding='utf-8').read().replace('/*DATI*/', json.dumps(D, ensure_ascii=False))
o = R('preview/crowd_colors.html'); open(o, 'w', encoding='utf-8', newline='\n').write(s); print(o, round(os.path.getsize(o) / 1e6, 1), 'MB')
