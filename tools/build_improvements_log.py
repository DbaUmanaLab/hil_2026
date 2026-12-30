"""Diario dei miglioramenti ricavati dai video: da tools/improvements_log.json (e dai fotogrammi dei video) scrive
videos/miglioramenti.md (elenco puntato) e videos/miglioramenti.html (visualizzazione). Uso: python tools/build_improvements_log.py"""
import base64, json, os, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V = os.path.join(R, 'videos')
D = json.load(open(os.path.join(R, 'tools', 'improvements_log.json'), encoding='utf-8'))
CACHE = os.path.join(V, '.miglioramenti_foto.json')
cache = json.load(open(CACHE, encoding='utf-8')) if os.path.exists(CACHE) else {}
def frame(name, sec):
    if sec is None:                                          # foto dal gioco, in tools/improvements
        return 'data:image/jpeg;base64,' + base64.b64encode(open(os.path.join(R, 'tools', 'improvements', name), 'rb').read()).decode()
    k = '%s@%s' % (name, sec)
    if k not in cache:
        import cv2
        c = cv2.VideoCapture(os.path.join(V, name)); c.set(0, sec * 1000); ok, f = c.read()
        cache[k] = 'data:image/jpeg;base64,' + base64.b64encode(cv2.imencode('.jpg', f, [1, 80])[1]).decode() if ok else ''
    return cache[k]
md = ['# Miglioramenti dai video', '', 'Stato: **%s**' % D['stato'], '']
area = None
for v in D['voci']:
    if v['area'] != area: area = v['area']; md += ['## ' + area, '']
    md.append('- **%s** (%s)' % (v['titolo'], v['stato']))
    md += ['  - ' + p for p in v.get('punti', [])]
    for k, t in (('prima', 'Prima'), ('dopo', 'Dopo')):
        if v.get(k): md.append('  - %s: %s' % (t, v[k]))
    if v.get('file'): md.append('  - File: ' + ', '.join('`%s`' % f for f in v['file']))
    md.append('')
open(os.path.join(V, 'miglioramenti.md'), 'w', encoding='utf-8', newline='\n').write('\n'.join(md))
out = json.loads(json.dumps(D))
for v in out['voci']:
    v['foto'] = [{'src': frame(a, s), 'cap': c} for a, s, c in v.get('foto', [])]
    if v.get('scena'):
        p = os.path.join(R, 'tools', 'improvements', v['scena'])
        v['scena'] = json.load(open(p, encoding='utf-8')) if os.path.exists(p) else None
json.dump(cache, open(CACHE, 'w', encoding='utf-8'))
T = open(os.path.join(R, 'tools', 'improvements_log.template.html'), encoding='utf-8').read()
open(os.path.join(V, 'miglioramenti.html'), 'w', encoding='utf-8', newline='\n').write(T.replace('/*DATI*/null', json.dumps(out, ensure_ascii=False).replace('</', '<\\/')))
print('scritti videos/miglioramenti.md e videos/miglioramenti.html:', len(D['voci']), 'voci')
