"""Anteprima delle telecamere nuove del replay: preview/replay_cameras.html, da aprire con un doppio clic.

Un gol giocato e ripreso dal gioco vero con tre inquadrature (tools/replay_cameras_draft/*.webm). Le telecamere sono in
tools/replay_cameras_draft/cameras.js; nel gioco sono in replayTvCamera() di index.html.
Uso (dalla cartella del progetto):  python tools/build_replay_cameras_preview.py .
"""
import base64, json, os, sys

R = lambda *a: os.path.join(sys.argv[1], *a)
D = json.load(open(R('tools/replay_cameras_draft/clip.json'), encoding='utf-8'))
clip = {k: base64.b64encode(open(R('tools/replay_cameras_draft', k + '.webm'), 'rb').read()).decode() for k in ('lat', 'porta', 'tv')}
s = open(R('tools/replay_cameras_preview.template.html'), encoding='utf-8').read()
s = s.replace('/*CLIP*/', json.dumps(clip)).replace('/*STACCO*/', str(D['stacco']))
o = R('preview/replay_cameras.html'); open(o, 'w', encoding='utf-8', newline='\n').write(s); print(o, round(os.path.getsize(o) / 1e6, 1), 'MB')
