"""Anteprima della difesa che arretra: preview/defence.html, da aprire con un doppio clic.

Azioni simulate dal motore del gioco (tools/defence_draft/azioni.json), viste dall'alto: stessa partenza con la difesa
di prima e con src/game/Defence.js.   Uso (dalla cartella del progetto):  python tools/build_defence_preview.py .
"""
import os, sys

R = lambda *a: os.path.join(sys.argv[1], *a)
s = open(R('tools/defence_preview.template.html'), encoding='utf-8').read()
s = s.replace('/*DATI*/', open(R('tools/defence_draft/azioni.json'), encoding='utf-8').read())
o = R('preview/defence.html'); open(o, 'w', encoding='utf-8', newline='\n').write(s); print(o, round(os.path.getsize(o) / 1e3), 'kB')
