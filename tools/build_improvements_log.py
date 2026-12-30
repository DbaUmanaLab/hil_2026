"""Diario dei miglioramenti ricavati dai video: da tools/improvements_log.json (e dai fotogrammi dei video) scrive
videos/miglioramenti.md (elenco puntato) e videos/miglioramenti.html (visualizzazione). Uso: python tools/build_improvements_log.py"""
import base64, json, os, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V = os.path.join(R, 'videos')
D = json.load(open(os.path.join(R, 'tools', 'improvements_log.json'), encoding='utf-8'))
FONT = {'Montserrat 900': 'f04.woff2', 'Oswald 700': 'f09.woff2'}                  # le scritte delle scene come nel gioco
cache = {}
def b64(*p): return base64.b64encode(open(os.path.join(R, *p), 'rb').read()).decode()
def anim(name):                                              # animazione registrata dal gioco, in tools/improvements/anim
    return 'data:image/webp;base64,' + base64.b64encode(open(os.path.join(R, 'tools', 'improvements', 'anim', name + '.webp'), 'rb').read()).decode()
def clip(k):                                                 # spezzone del video come animazione: [secondo iniziale, durata, x0, y0, x1, y1]
    a, q = 'clip@' + json.dumps(k), cache
    if a not in q:
        import cv2, io
        from PIL import Image
        t, d, x0, y0, x1, y1 = k; c = cv2.VideoCapture(os.path.join(V, D['video'])); c.set(0, t * 1000); im = []; skip = max(1, round(c.get(5) / 12.5)) - 1
        for i in range(int(d * 12.5)):
            ok, f = c.read(); [c.grab() for _ in range(skip)]
            if not ok: break
            im.append(Image.fromarray(cv2.resize(f[y0:y1, x0:x1], (400, int(400 * (y1 - y0) / (x1 - x0))), interpolation=cv2.INTER_AREA)[:, :, ::-1]))
        b = io.BytesIO(); im[0].save(b, 'WEBP', save_all=True, append_images=im[1:], duration=80, loop=0, quality=45, method=4); q[a] = 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()
    return cache[a]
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
    for a, c in v.get('anim', []): md.append('  - Animazione nel diario HTML: ' + c)
    if v.get('cine'): md.append('  - Scena da vedere nel diario HTML')
    if v.get('file'): md.append('  - File: ' + ', '.join('`%s`' % f for f in v['file']))
    md.append('')
open(os.path.join(V, 'miglioramenti.md'), 'w', encoding='utf-8', newline='\n').write('\n'.join(md))
out = json.loads(json.dumps(D))
for v in out['voci']:
    v['foto'] = [{'src': frame(a, s), 'cap': c} for a, s, c in v.get('foto', [])]
    v['anim'] = [{'src': anim(a), 'cap': c} for a, c in v.get('anim', [])]
    v['clip'] = [{'src': clip(k), 'cap': c} for k, c in v.get('clip', [])]
    if v.get('cine'): v['cine']['src'] = 'data:video/mp4;base64,' + b64('tools', 'improvements', 'anim', v['cine']['src'] + '.mp4')     # scena registrata dal gioco, con le scritte sopra
    if v.get('scena'):
        p = os.path.join(R, 'tools', 'improvements', v['scena'])
        v['scena'] = json.load(open(p, encoding='utf-8')) if os.path.exists(p) else None
if any(v.get('cine') for v in D['voci']): out['font'] = {k: 'data:font/woff2;base64,' + b64('src', 'vendor', 'fonts', f) for k, f in FONT.items()}
T = open(os.path.join(R, 'tools', 'improvements_log.template.html'), encoding='utf-8').read()
open(os.path.join(V, 'miglioramenti.html'), 'w', encoding='utf-8', newline='\n').write(T.replace('/*DATI*/null', json.dumps(out, ensure_ascii=False).replace('</', '<\\/')))
print('scritti videos/miglioramenti.md e videos/miglioramenti.html:', len(D['voci']), 'voci')
