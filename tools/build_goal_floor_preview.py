"""Anteprima dell'effetto del gol sulla pista: preview/goal_floor.html, da aprire con un doppio clic.

Riprese dal gioco vero (tools/goal_floor_draft/<palazzetto>_<stile>.webm) con src/game/GoalFloor.js.
Uso (dalla cartella del progetto):  python tools/build_goal_floor_preview.py .
"""
import base64, glob, json, os, sys

R = lambda *a: os.path.join(sys.argv[1], *a)
clip = {os.path.basename(f)[:-5]: base64.b64encode(open(f, 'rb').read()).decode() for f in sorted(glob.glob(R('tools/goal_floor_draft/*.webm')))}
s = open(R('tools/goal_floor_preview.template.html'), encoding='utf-8').read().replace('/*CLIP*/', json.dumps(clip))
o = R('preview/goal_floor.html'); open(o, 'w', encoding='utf-8', newline='\n').write(s); print(o, round(os.path.getsize(o) / 1e6, 1), 'MB')
