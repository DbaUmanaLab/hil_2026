"""Anteprima delle telecamere nuove del replay: preview/replay_cameras.html, da aprire con un doppio clic.

Un gol giocato e ripreso dal gioco vero (tools/replay_cameras_draft/regia.webm): laterale, dietro la porta e dall'alto.
Le riprese sono in replayTvCamera() e replayTopView() di index.html. clip.json: secondi in cui comincia ogni ripresa.
Uso (dalla cartella del progetto):  python tools/build_replay_cameras_preview.py .
"""
import base64, json, os, sys

R = lambda *a: os.path.join(sys.argv[1], *a)
D = json.load(open(R('tools/replay_cameras_draft/clip.json'), encoding='utf-8'))
clip = base64.b64encode(open(R('tools/replay_cameras_draft/regia.webm'), 'rb').read()).decode()
s = open(R('tools/replay_cameras_preview.template.html'), encoding='utf-8').read()
s = s.replace('/*CLIP*/', json.dumps(clip)).replace('/*TEMPI*/', json.dumps(D))
o = R('preview/replay_cameras.html'); open(o, 'w', encoding='utf-8', newline='\n').write(s); print(o, round(os.path.getsize(o) / 1e6, 1), 'MB')
