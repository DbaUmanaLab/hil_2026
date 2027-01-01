// =====================================================================
// PERSONE MODELLATE: pubblico, cronometristi, allenatori, attrezzista e giocatore in riscaldamento.
// Un solo corpo con pelle per persona, un materiale, vestiti ricolorabili, tre livelli di dettaglio.
// Dati: src/game/people3d/<modello>.js, assets/people3d/ (tools/generate_people3d.py).
//
//   const p = HIL_PEOPLE3D.create({ model: 'uomo_1', lod: 'crowd', colors: { top: '#dc2626', pants: '#1e293b', hair: '#3b2a1c' } });
//   scene.add(p.root); p.pivots.armL.rotation.x = 2.6;
//   HIL_PEOPLE3D.create({ model: 'donna_1', badge: { role: 'CRONOMETRISTA' } });           // cartellino al collo
//   HIL_PEOPLE3D.create({ model: 'coach_1', colors: { top: '#172554' }, crest: 'assets/logos/cittadella.png' });
//   HIL_PEOPLE3D.create({ model: 'warmup', head: { face: 'm_cau_y2' }, helmet: 'cage' });  // volto e casco del giocatore
//
// model: uomo_1 | uomo_2 | uomo_3 | uomo_anziano_1 | donna_1 | bimbo_1 | coach_1..coach_7 | coach_woman_1 | mascot_1 | todd | isabella | labrador (tools/generate_dog3d.py) | attrezzista | red_cross_man | red_cross_woman | cleaner | panca_puniti | warmup;  lod: 'hi' | 'lo' | 'crowd'
// colors: top, trim (profili o maglia sotto la giacca), pants, hair, cap, skin; quelli non indicati restano della foto.
// Perni (davanti -Z, sinistra -X): hip, body, head, arm/elbow/hand, leg/knee/skate con L e R. Le ossa hanno le misure
// di ogni modello: per appoggiarlo a terra bastano i piedi (vedi preview/people3d.html).
// 'warmup' richiede src/game/Player3D.js, caricato prima.
// =====================================================================
(function () {
    if (typeof THREE === 'undefined') return;
    const DIR = 'assets/people3d/', LODS = ['hi', 'lo', 'crowd'];
    const all = () => window.HIL_PEOPLE3D_DATA || {};
    const managed = () => THREE.ColorManagement.enabled;

    function decode(b64, Type) {
        const bin = atob(b64), u8 = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        return new Type(u8.buffer);
    }
    const texCache = {};
    function tex(path, color) {
        if (!texCache[path]) {
            const t = new THREE.TextureLoader().load(path);
            t.anisotropy = 8;
            if (color && managed()) t.colorSpace = THREE.SRGBColorSpace;
            texCache[path] = t;
        }
        return texCache[path];
    }

    // ---------- geometrie
    const geoCache = {};
    function geometry(model, lod, part) {
        const key = [model, lod, part].join('|');
        if (geoCache[key]) return geoCache[key];
        const D = all()[model], P = D.lods[lod][part], n = P.n, [lo, hi] = D.range;
        const q = decode(P.pos, Int16Array), m = decode(P.nrm, Int8Array), t = decode(P.uv, Uint16Array);
        const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), uv = new Float32Array(n * 2);
        for (let i = 0; i < n * 3; i++) { pos[i] = lo[i % 3] + (q[i] + 32768) / 65535 * (hi[i % 3] - lo[i % 3]); nrm[i] = m[i] / 127; }
        // qualche vertice ha la normale nulla (darebbe pixel neri): si prende quella del vertice più vicino
        for (let i = 0; i < n * 3; i += 3) {
            if (m[i] || m[i + 1] || m[i + 2]) continue;
            let best = 1e9, k = -1;
            for (let j = 0; j < n * 3; j += 3) {
                if (!m[j] && !m[j + 1] && !m[j + 2]) continue;
                const d = (pos[i] - pos[j]) ** 2 + (pos[i + 1] - pos[j + 1]) ** 2 + (pos[i + 2] - pos[j + 2]) ** 2;
                if (d < best) { best = d; k = j; }
            }
            if (k < 0) nrm[i + 1] = 1; else for (let c = 0; c < 3; c++) nrm[i + c] = m[k + c] / 127;
        }
        for (let i = 0; i < n * 2; i++) uv[i] = t[i] / 65535;
        const g = new THREE.BufferGeometry();
        g.setIndex(new THREE.BufferAttribute(decode(P.index, Uint16Array), 1));
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
        g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        g.setAttribute('hilZone', new THREE.BufferAttribute(new Float32Array(decode(P.zone, Uint8Array)), 1));
        g.setAttribute('skinIndex', new THREE.BufferAttribute(decode(P.si, Uint8Array), 4));
        g.setAttribute('skinWeight', new THREE.BufferAttribute(decode(P.sw, Uint8Array), 4, true));
        return (geoCache[key] = g);
    }

    // ---------- materiale
    // zone dei vertici: 0 com'è, 1 busto (top/trim), 2 pantaloni (pants/trim), 3 testa (hair/skin), 4 berretto (cap),
    // 5 pelle di mani, braccia e gambe. La maschera dice quanto: rosso il primo colore, verde il secondo.
    // La stoffa nella texture è luminanza / 1,6; la pelle resta quella della foto e si corregge col rapporto dei toni.
    const maskOf = (model, lod) => DIR + model + (all()[model].loMask && lod !== 'hi' ? '_mask_lo.png' : '_mask.png');       // loMask: i livelli ridotti hanno UV loro
    const matCache = {}, blank = () => matCache.blank || (matCache.blank = new THREE.DataTexture(new Uint8Array(4), 1, 1));
    function material(model, colors, crest, lod) {
        const D = all()[model], c = Object.assign({}, D.tones), given = colors || {};
        for (const k in given) if (given[k] != null) c[k] = given[k];
        const hex = {}; for (const k in c) hex[k] = '#' + new THREE.Color(c[k]).getHexString();
        const key = [model, lod === 'hi', JSON.stringify(hex), crest || ''].join('|');
        if (matCache[key]) return matCache[key];
        const gain = managed() ? 1.6 : 1.24, flat = k => new THREE.Color(hex[k] || '#808080').multiplyScalar(gain), white = new THREE.Color(1, 1, 1);
        const s = new THREE.Color(hex.skin || '#ffffff'), s0 = new THREE.Color(D.tones.skin || '#ffffff');
        const skin = new THREE.Color(s.r / Math.max(s0.r, .01), s.g / Math.max(s0.g, .01), s.b / Math.max(s0.b, .01));
        const m = new THREE.MeshStandardMaterial({ map: tex(DIR + model + (lod === 'hi' ? '.jpg' : '_lo.jpg'), true), roughness: 0.74, side: THREE.DoubleSide });
        m.onBeforeCompile = sh => {
            sh.uniforms.hilMask = { value: tex(maskOf(model, lod)) };
            sh.uniforms.hilA = { value: [white, flat('top'), flat('pants'), flat('hair'), flat('cap'), white] };
            sh.uniforms.hilB = { value: [white, flat('trim'), flat('trim'), skin, white, skin] };
            sh.uniforms.hilCrest = { value: crest ? tex(crest, true) : blank() };
            sh.uniforms.hilCrestAt = { value: new THREE.Vector3(...D.crest) };
            sh.vertexShader = 'attribute float hilZone;\nuniform vec3 hilA[6];\nuniform vec3 hilB[6];\nvarying vec3 vHilA;\nvarying vec3 vHilB;\nvarying vec4 vHilP;\n' +
                sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nint hz = int(hilZone + 0.5);\nvHilA = hilA[hz]; vHilB = hilB[hz];\nvHilP = vec4(position.xy, normal.z, hz == 1 ? 1.0 : 0.0);');
            sh.fragmentShader = 'uniform sampler2D hilMask;\nuniform sampler2D hilCrest;\nuniform vec3 hilCrestAt;\nvarying vec3 vHilA;\nvarying vec3 vHilB;\nvarying vec4 vHilP;\n' +
                sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
{
    vec2 k = texture2D(hilMask, vMapUv).rg;
    vec3 photo = diffuseColor.rgb;
    diffuseColor.rgb = mix(photo * mix(vec3(1.0), vHilB, k.g), photo * vHilA, k.r);
    // stemma sul petto, proiettato da davanti: resta dritto anche sulle pieghe
    vec2 q = vec2(hilCrestAt.x - vHilP.x, vHilP.y - hilCrestAt.y) / hilCrestAt.z + 0.5;
    vec4 e = texture2D(hilCrest, q);
    if (vHilP.w > 0.5 && vHilP.z < -0.25 && all(greaterThan(q, vec2(0.0))) && all(lessThan(q, vec2(1.0)))) diffuseColor.rgb = mix(diffuseColor.rgb, e.rgb, e.a);
    if (!gl_FrontFacing) diffuseColor.rgb *= 0.45;
}`);
        };
        m.customProgramCacheKey = () => 'hilPeople3D';
        return (matCache[key] = m);
    }

    // ---------- cartellino al collo: tessera disegnata qui, con ruolo e (facoltativo) nome
    function badgeMaterial(badge) {
        const b = badge === true ? {} : badge, role = String(b.role || 'CRONOMETRISTA').toUpperCase(), name = String(b.name || ''), col = b.color || '#c8102e', key = ['badge', role, name, col].join('|');
        if (matCache[key]) return matCache[key];
        const cv = document.createElement('canvas'); cv.width = 256; cv.height = 512;
        const x = cv.getContext('2d'), box = (c, ...r) => { x.fillStyle = c; x.fillRect(...r); };
        box('#f8fafc', 0, 0, 256, 384); box(col, 0, 0, 256, 96); box(col, 0, 372, 256, 12);
        x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.font = '900 44px Arial, sans-serif'; x.fillText('HIL 2026', 128, 54, 230);
        box('#cbd5e1', 78, 112, 100, 116); x.fillStyle = '#64748b'; x.beginPath(); x.arc(128, 156, 24, 0, 7); x.fill(); x.beginPath(); x.ellipse(128, 228, 42, 40, 0, Math.PI, 0); x.fill();
        x.fillStyle = '#0f172a'; x.font = '900 34px Arial, sans-serif'; x.fillText(role, 128, 262, 236);
        if (name) { x.font = '600 28px Arial, sans-serif'; x.fillText(name, 128, 298, 230); }
        for (let i = 0; i < 34; i++) if ((i * 7) % 5 < 3) box('#0f172a', 40 + i * 5.2, 320, (i % 3) + 1.5, 34);
        box(col, 0, 384, 256, 64); box('#9aa3ad', 0, 448, 256, 64);         // sotto: il nastro e il metallo del gancio
        const t = new THREE.CanvasTexture(cv); t.anisotropy = 8; if (managed()) t.colorSpace = THREE.SRGBColorSpace;
        return (matCache[key] = new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, side: THREE.DoubleSide }));
    }

    // ---------- montaggio
    function createPivots(root, D) {
        const P = {};
        D.joints.forEach((j, i) => {
            const q = P[j] = new THREE.Object3D(), up = D.parent[i];
            q.position.fromArray(D.rest[i]); (up < 0 ? root : P[D.joints[up]]).add(q);
        });
        return P;
    }

    function create(opts) {
        const o = Object.assign({ model: 'uomo_1', colors: {} }, opts), D = all()[o.model];
        if (!D) throw new Error('HIL_PEOPLE3D: modello non caricato: ' + o.model);
        let lod = LODS.includes(o.lod) ? o.lod : 'hi';
        const root = new THREE.Group(), pivots = createPivots(root, D), meshes = {}, own = [];
        const inverses = D.bind.map(b => new THREE.Matrix4().fromArray(b).invert());
        const skeleton = new THREE.Skeleton(D.joints.map(j => pivots[j]), inverses);
        const add = (name, geo, mat, sk) => {
            const m = new THREE.SkinnedMesh(geo, mat); m.bind(sk || skeleton, new THREE.Matrix4()); m.name = 'people3d_' + name;
            m.frustumCulled = false; m.castShadow = m.receiveShadow = name !== 'glass';
            root.add(m); return (meshes[name] = m);
        };
        add('body', geometry(o.model, lod, 'body'), material(o.model, o.colors, o.crest, lod));
        if (D.lods[lod].badge) add('badge', geometry(o.model, lod, 'badge'), badgeMaterial(o.badge || true)).visible = !!o.badge;

        // riscaldamento: testa e casco sono quelli del giocatore di movimento, portati sul collo di questo corpo
        const P3 = D.headFit && window.HIL_PLAYER3D;
        let headBones = null;
        if (P3 && P3.headPieces) {
            const F = D.headFit, M = new THREE.Matrix4().makeScale(F.scale, F.scale, F.scale).setPosition(...F.pos), J = P3.data.joints;
            const mine = J.map(j => (j === 'head' ? 'head' : 'body'));
            headBones = new THREE.Skeleton(mine.map(j => pivots[j]), mine.map(j => inverses[D.joints.indexOf(j)].clone().multiply(M))); own.push(headBones);
        }
        const headLook = () => {
            if (!headBones) return;
            if (meshes.beard) meshes.beard.visible = false;
            for (const q of P3.headPieces({ lod: lod === 'hi' ? 'hi' : 'lo', head: o.head || {}, colors: { helmet: o.colors.helmet } })) {
                if (!meshes[q.name]) add(q.name, q.geometry, q.material, headBones); else { meshes[q.name].geometry = q.geometry; meshes[q.name].material = q.material; meshes[q.name].visible = true; }
            }
            meshes.glass.renderOrder = 3;
            const cage = o.helmet === 'cage';
            meshes.cage.visible = cage; meshes.visor.visible = meshes.glass.visible = !cage;
        };
        headLook();

        return {
            root, pivots, meshes, skeleton, data: D, height: D.height,
            setLook(look) {
                Object.assign(o, look); meshes.body.material = material(o.model, o.colors, o.crest, lod);
                if (meshes.badge) { meshes.badge.visible = !!o.badge; if (o.badge) meshes.badge.material = badgeMaterial(o.badge); }
                headLook();
            },
            // stesse ossa, altra geometria (e texture piena solo per 'hi')
            // false: la texture piena non è ancora arrivata (si vedrebbe nera), riprovare al prossimo giro
            setLod(l) {
                const T = tex(DIR + o.model + (l === 'hi' ? '.jpg' : '_lo.jpg'), true); const K = tex(maskOf(o.model, l)); if (![T, K].every(t => t.image && t.image.complete)) return false;
                lod = l; meshes.body.geometry = geometry(o.model, l, 'body'); meshes.body.material = material(o.model, o.colors, o.crest, l);
                if (meshes.badge && D.lods[l].badge) meshes.badge.geometry = geometry(o.model, l, 'badge');
                headLook(); return true;
            },
            dispose() { root.removeFromParent(); skeleton.dispose(); own.forEach(s => s.dispose()); }     // geometrie e materiali sono condivisi
        };
    }

    // ---------------------------------------------------------------- vestiti dello staff
    // main, second: colori dello staff della squadra (numero o '#rrggbb'). Solo la tuta è in coordinato (coach_1, coach_3 e attrezzista): giacca e
    // pantaloni uguali. L'allenatore col giubbotto (coach_2) ha giubbotto, pantaloni e berretto di colori diversi fra loro.
    const COACH_PANTS = [0x2b2f36, 0x8a7a5c, 0x2f4468, 0x6b7280, 0x4a3b2e], COACH_CAPS = [0x111214, 0xe5e7eb, 0x7f1d1d, 0x1e3a5f];
    function apart(a, b) {                                       // quanto si distinguono a occhio due colori (0..~1,7)
        const d = s => ((a >> s) & 255) / 255 - ((b >> s) & 255) / 255;
        return Math.hypot(d(16), d(8) * 1.2, d(0));
    }
    // il primo della lista abbastanza lontano da tutti quelli già usati, altrimenti il più lontano
    function distinct(list, used) {
        const far = c => Math.min(...used.map(u => apart(c, u)));
        return list.find(c => far(c) > 0.3) ?? list.reduce((a, c) => (far(c) > far(a) ? c : a));
    }
    function staffColors(model, mainColor, secondColor) {
        const main = new THREE.Color(mainColor).getHex(), second = new THREE.Color(secondColor).getHex();
        const n = (main ^ (second >> 3)) >>> 0, k = n % COACH_PANTS.length, trim = 0xe5e7eb;
        if (model === 'coach_4') return { top: main, pants: distinct([...COACH_PANTS.slice(k), ...COACH_PANTS.slice(0, k)], [main]), trim: 0x9aa3ad };     // felpa grigia sotto la giacca
        if (model === 'coach_6') return { top: main, pants: distinct([0x15181f, 0x2b2f36, 0x4b5563], [main]), trim: 0x9aa3ad };      // barba, felpa grigia: pantaloni scuri
        if (model === 'coach_7' || model === 'coach_woman_1') return { top: main, trim };                                          // jeans della foto
        if (model !== 'coach_2') return { top: main, pants: main, trim, cap: distinct([second, ...COACH_CAPS], [main]) };
        const pants = distinct([...COACH_PANTS.slice(k), ...COACH_PANTS.slice(0, k)], [main]);
        return { top: main, pants, trim, cap: distinct([second, ...COACH_CAPS], [main, pants]) };
    }

    window.HIL_PEOPLE3D = { create, staffColors, lods: LODS, models: () => Object.keys(all()), data: m => all()[m],
        textures: () => Object.values(texCache) };
})();
