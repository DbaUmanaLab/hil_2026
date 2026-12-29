"""Anteprima di tutte le animazioni, da combinare in sequenza: preview/animations3d.html, da aprire con un doppio clic.

Giocatore, portiere e arbitro si muovono con il codice vero del gioco (index.html, src/game/SkateAnimator.js) e i suoi raccordi
(src/game/PoseBlend.js). In più: frenate, tiri, passaggi e
finte (gruppo "Nuove, dai video"); contrasti, cadute, panchina e compagni di src/game/ContactMovesData.js; il portiere dopo la presa (src/game/SaveMovesData.js). Uso (dalla cartella del progetto):  python tools/build_animations3d_preview.py .
"""
import base64, json, os, re, sys

root = sys.argv[1]
R = lambda *a: os.path.join(root, *a)
text = lambda f: open(R(f), encoding='utf-8').read()
data = lambda f, name: json.loads(re.split(r'window\.' + name + r'\s*=\s*', text(f), maxsplit=1)[1].rstrip().rstrip(';'))
def uri(f): return 'data:image/%s;base64,' % ('png' if f.endswith('png') else 'jpeg') + base64.b64encode(open(f, 'rb').read()).decode()
J = lambda x: json.dumps(x, separators=(',', ':'), ensure_ascii=False).replace('</', '<\\/')
game = text('index.html').replace('\r\n', '\n')
def function(name):
    i = game.index('        function ' + name + '('); return game[i:game.index('\n        }\n', i) + 10]

T = json.loads(text('src/data/teams.json'))['teams']; team = next(t for t in (T.values() if isinstance(T, dict) else T) if t['id'] == 'cittadella')
q = [p for p in team['players'] if p['pos'] != 'G'][0]
gk = [p for p in team['players'] if p['pos'] == 'G'][0]
others = [p for p in team['players'] if p['pos'] != 'G'][1:14]                     # avversari e compagni
faces = {q['face'], gk['face'], 'm_cau_a'} | {p['face'] for p in others}
hd = data('src/game/HeadModels.js', 'HIL_HEAD_DATA'); H3 = data('src/game/Player3DHeads.js', 'HIL_PLAYER3D_HEADS')
slim = {'variants': [{k: v[k] for k in ('id', 'sex', 'age', 'eth', 'tex', 'hair')} for v in hd['variants'] if v['id'] in faces], 'masks': hd['masks'], 'posRange': hd['posRange'], 'hair': {'index': hd['hair']['index']}}
heads = dict(H3, variants=[v for v in H3['variants'] if v['id'] in faces])
import glob
EXTRA = [f.replace(os.sep, '/')[len(root.rstrip('/\\')) + 1:] for p in ('goalie3d/kits/cittadella_[12]_*', 'referee3d/kits/referee_italia*') for f in glob.glob(R('assets', p))]
img = {f: uri(R(f)) for f in ['assets/player3d/gear.jpg', 'assets/player3d/gear_mask.png', 'assets/player3d/kits/cittadella_1_body.jpg', 'assets/player3d/kits/cittadella_1_sleeve.jpg', 'assets/player3d/kits/cittadella_2_body.jpg', 'assets/player3d/kits/cittadella_2_sleeve.jpg'] + ['assets/%s/%s' % (d, f) for d in ('goalie3d', 'referee3d') for f in ('gear.jpg', 'gear_mask.png')] + ['assets/people3d/%s%s' % (m, e) for m in ('bimbo_1', 'donna_1', 'coach_1', 'warmup') for e in ('.jpg', '_mask.png')] + ['assets/people3d/warmup_lo.jpg', 'assets/logos/cittadella.png', 'assets/goal3d/goal.jpg'] + EXTRA + hd['masks'] + [v['tex'] for v in slim['variants']]}
js = [text('src/vendor/three.min.js'),
      'window.HIL_HEAD_DATA=' + J(slim) + ';window.HIL_PLAYER3D_HEADS=' + J(heads) + ';window.HIL_HELMET_DATA=' + J({'stick': data('src/game/HelmetModels.js', 'HIL_HELMET_DATA')['stick']}) +
      ';window.PREVIEW=' + J({'player': {k: q.get(k) for k in ('num', 'name', 'face', 'facialHair', 'hairColor')}, 'goalie': {k: gk.get(k) for k in ('num', 'name', 'face', 'facialHair', 'hairColor')}, 'others': [{k: p.get(k) for k in ('num', 'name', 'face', 'facialHair', 'hairColor')} for p in others], 'kits': team['kits']}) + ';window.CONTACT_MOVES=' + J(data('src/game/ContactMovesData.js', 'HIL_CONTACT_MOVES')) + ';window.PLAY_MOVES=' + J(data('src/game/PlayMotionsData.js', 'HIL_PLAY_MOVES')) + ';window.SHOT=' + J(json.loads(text('tools/shot_motion.json'))) + ';',
      'window.HIL_PLAY_MOVES=window.PLAY_MOVES;',
      'window.PREVIEW_IMG=' + J(img) + ''';
(function () {   // immagini dal file stesso; le foto sono sRGB, le maschere (png) dati
    const load = THREE.TextureLoader.prototype.load;
    THREE.TextureLoader.prototype.load = function (u, ...a) {
        const t = load.call(this, window.PREVIEW_IMG[u] || u, ...a);
        if (/\\.jpg$/.test(u)) t.colorSpace = THREE.SRGBColorSpace;
        return t;
    };
})();''',
      text('src/game/GoalieStickModel.js'), text('src/game/Player3DModel.js'), text('src/game/Goalie3DModel.js'), text('src/game/Referee3DModel.js'), text('src/game/Heads.js'), text('src/game/Helmets.js'), text('src/game/Player3D.js'), text('src/game/Goalie3D.js'), text('src/game/Referee3D.js'), text('src/game/Bodies3D.js'), text('src/game/PoseContact.js'), text('src/game/MotionClipsData.js'), text('src/game/MotionClips.js'), text('src/game/PoseBlend.js'),
      # il piccolo tifoso al vetro
      text('src/game/people3d/bimbo_1.js'), text('src/game/people3d/coach_1.js'), text('src/game/people3d/donna_1.js'), text('src/game/people3d/warmup.js'), text('src/game/People3D.js'), text('src/game/Crowd3D.js'), text('src/game/FanMovesData.js'), text('src/game/SaveMovesData.js'), text('src/game/WinMovesData.js'), text('src/game/WinParty.js'), text('src/game/MatchMovesData.js'), text('src/game/GoalMovesData.js'), text('src/game/GoalScenes.js'), text('src/game/GoalieMovesData.js'), text('src/game/GoalieSkate.js'), 'window.HIL_CONTACT = window.HIL_CONTACT || { goal: () => new THREE.Group() };', text('src/game/Goal3DModel.js'), text('src/game/Goal3D.js'), text('src/game/FoulMovesData.js'), text('src/game/LineupMovesData.js'), text('src/game/FanMeet.js'), text('src/game/Warmup.js'),
      # le pose del gioco, senza modifiche
      "var gameState = 'playing', puck = null, clock = { t: 0, getElapsed() { return this.t; } };\n" + ''.join(next(l for l in game.split('\n') if k in l) + '\n' for k in ('const LEG_UPPER', 'const SHOT_ANIM_TIME', 'const STICK_DOWN_STATES', 'const _gs =')) +
      game[game.index('        const GOAL_CELEBRATIONS'):game.index('        let celebrationHistory')] +
      '\n'.join(function(f) for f in ('setSkaterHockeyReadyPose', 'skatingLegs', 'resetLegHeight', 'updateSkaterStickPose', 'placeModelGoalieStick', 'applySkaterBodyDynamics',
                                         'setSkaterBenchPose', 'applyGoalCelebrationPose', 'applyGoalBracePose')),
      text('src/game/SkateMotion.js'), text('src/game/SkateAnimator.js')]
html = text('tools/animations3d_preview.template.html').replace('/*SCRIPTS*/', '\n'.join('<script>' + s.replace('</script', '<\\/script') + '</script>' for s in js))
out = R('preview', 'animations3d.html'); open(out, 'w', encoding='utf-8', newline='\n').write(html)
print(out, round(os.path.getsize(out) / 1e6, 1), 'MB')
