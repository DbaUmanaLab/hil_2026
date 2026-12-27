// =====================================================================
// GIOCATORE DI MOVIMENTO MODELLATO (v2): un solo corpo con pelle sui perni di createSkater, testa a piena densità
// e casco a griglia o a visiera, scelto per giocatore.
// Dati: src/game/Player3DModel.js, src/game/Player3DHeads.js, assets/player3d/ (tools/generate_player3d.py).
// Pelle, sopracciglia e barba vengono da src/game/Heads.js, che va caricato prima.
//
//   const p = HIL_PLAYER3D.create({ kit: 'cittadella_1', colors: { pants: '#dc2626', glove: '#dc2626', helmet: '#dc2626' },
//                                   helmet: 'cage', head: { face: 'm_cau_y2', facial: 'none', hair: '#15100d' },
//                                   number: '21', name: 'LAGO', lod: 'hi' });
//   scene.add(p.root); p.pivots.armL.rotation.x = 0.6; p.setHelmet('visor');
//   const b = HIL_PLAYER3D.attach(root, pivots, opts);     // sui perni di un pattinatore già esistente
//
// Lo stesso motore serve a portiere e arbitro: HIL_PLAYER3D.define(DATI, SPEC), vedi src/game/Goalie3D.js e
// src/game/Referee3D.js.
// =====================================================================
(function () {
    const HEADS = window.HIL_PLAYER3D_HEADS;
    if (!window.HIL_PLAYER3D_DATA || !HEADS || typeof THREE === 'undefined') return;
    const HELMETS = ['visor', 'cage'];
    const DEFAULT_HELMET = 'visor';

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
            if (color && THREE.ColorManagement.enabled) t.colorSpace = THREE.SRGBColorSpace;
            texCache[path] = t;
        }
        return texCache[path];
    }

    // SPEC: { dir, prefix, helmets: elenco delle varianti di casco o null, defaultHelmet, rest: perni a riposo,
    //         gear(o, lib): materiale dell'attrezzatura, hands: { L, R } quaternioni dei polsi (perni aggiunti ai gomiti) }
    function define(DATA, SPEC) {
    const DIR = SPEC.dir;

    // ---------- geometrie: le parti che condividono il materiale sono unite (una chiamata di disegno ciascuna)
    // tint: quale colore della squadra riceve la parte (0 pantaloni, 1 guanti, 2 casco, 3 nessuno)
    const TINT = { pants: 0, glove: 1, helmet: 2, gear: 3 };
    const HARD = { steel: 0x26262a, pad: 0x141416, strap: 0xe4e4e2 };
    const GROUPS = {
        body: P => P.mat === 'body',
        sleeve: P => P.mat === 'sleeve',
        gear: P => P.mat in TINT,
        shell: P => P.mat === 'helmet',                     // solo il casco, per chi ha un altro corpo (src/game/People3D.js)
        cage: (P, n) => n === 'Cage' || n === 'Cage_Cup' || n === 'Strap',
        visor: (P, n) => n === 'Visor_Edge' || n === 'Strap',
        glass: P => P.mat === 'visor'
    };
    const geoCache = {};
    function geometry(group, lod) {
        const key = group + '|' + lod;
        if (geoCache[key]) return geoCache[key];
        const tinted = group === 'gear' || group === 'shell';
        const L = DATA.lods[lod], parts = Object.keys(L).filter(n => GROUPS[group](L[n], n)).map(n => L[n]);
        const n = parts.reduce((s, P) => s + P.n, 0), [lo, hi] = DATA.range;
        const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), uv = new Float32Array(n * 2);
        const si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), extra = new Float32Array(tinted ? n : n * 3);
        const index = [], c = new THREE.Color(), art = group === 'gear' && parts.some(P => P.art) ? new Float32Array(n * 2) : null;
        let o = 0;
        for (const P of parts) {
            const q = decode(P.pos, Int16Array), m = decode(P.nrm, Int8Array), t = decode(P.uv, Uint16Array);
            for (let i = 0; i < q.length; i++) {
                const k = i % 3;
                pos[o * 3 + i] = lo[k] + (q[i] + 32768) / 65535 * (hi[k] - lo[k]);
                nrm[o * 3 + i] = m[i] / 127;
            }
            for (let i = 0; i < t.length; i++) uv[o * 2 + i] = t[i] / 65535;
            if (art && P.art) { const w = decode(P.art, Uint16Array); for (let i = 0; i < w.length; i++) art[o * 2 + i] = w[i] / 65535; }
            si.set(decode(P.si, Uint8Array), o * 4);
            sw.set(decode(P.sw, Uint8Array), o * 4);
            if (tinted) extra.fill(TINT[P.mat], o, o + P.n);
            else if (HARD[P.mat] !== undefined) {
                c.setHex(HARD[P.mat]);
                for (let i = 0; i < P.n; i++) c.toArray(extra, (o + i) * 3);
            }
            for (const i of decode(P.index, Uint16Array)) index.push(i + o);
            o += P.n;
        }
        const g = new THREE.BufferGeometry();
        g.setIndex(index);
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
        g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
        g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true));
        if (tinted) g.setAttribute('hilTint', new THREE.BufferAttribute(extra, 1));
        if (art) g.setAttribute('hilArt', new THREE.BufferAttribute(art, 2));
        if (group === 'cage' || group === 'visor') {
            g.setAttribute('color', new THREE.BufferAttribute(extra, 3));
            g.userData.hilLinearColors = true;              // già nello spazio giusto (src/graphics/three-compat.js)
        }
        return (geoCache[key] = g);
    }

    function headIndex(face) {
        const i = typeof face === 'number' ? face : HEADS.variants.findIndex(v => v.id === face);
        return HEADS.variants[i] ? i : 0;
    }
    // la testa è rigida sul suo perno; il collo passa gradualmente al busto e resta nel colletto
    const headCache = {};
    let headShared = null;
    function headGeometry(face) {
        const v = headIndex(face);
        if (headCache[v]) return headCache[v];
        if (!headShared) {
            const u = decode(HEADS.uv, Uint16Array), uv = new Float32Array(u.length);
            for (let i = 0; i < u.length; i++) uv[i] = u[i] / 65535;
            headShared = { index: new THREE.BufferAttribute(decode(HEADS.index, Uint16Array), 1), uv: new THREE.BufferAttribute(uv, 2) };
        }
        const q = decode(HEADS.variants[v].pos, Int16Array), m = decode(HEADS.variants[v].nrm, Int8Array);
        const k = HEADS.posRange / 32767, s = DATA.head.scale, o = DATA.head.pos, jh = DATA.joints.indexOf('head'), jb = DATA.joints.indexOf('body');
        const N = DATA.head.neck, sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
        const pos = new Float32Array(q.length), nrm = new Float32Array(q.length), si = new Uint8Array(q.length / 3 * 4), sw = new Uint8Array(si.length);
        for (let i = 0, j = 0; i < q.length; i += 3, j += 4) {      // volto verso +X -> davanti -Z
            const y = q[i + 1] * k, t = Math.min(1, Math.max(0, (-1.1 - y) / 0.95)), w = Math.round(t * t * (3 - 2 * t) * 255);
            let f = q[i] * k, w1 = 1;
            if (N) {                                                // collo dentro il colletto, nuca sotto la maschera (NECK nel generatore)
                const u = sm(-1.15, -1.75, y);
                w1 = 1 - u * (1 - N.k); f = (f + u * N.fwd) * w1;
                if (f < 0) f *= 1 - (1 - N.skull) * sm(-0.75, -0.35, y);
            }
            pos[i] = q[i + 2] * k * w1 * s + o[0]; pos[i + 1] = y * s + o[1]; pos[i + 2] = -f * s + o[2];
            nrm[i] = m[i + 2] / 127; nrm[i + 1] = m[i + 1] / 127; nrm[i + 2] = -m[i] / 127;
            si[j] = jh; si[j + 1] = jb; sw[j] = 255 - w; sw[j + 1] = w;
        }
        const g = new THREE.BufferGeometry();
        g.setIndex(headShared.index);
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
        g.setAttribute('uv', headShared.uv);
        g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
        g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true));
        return (headCache[v] = g);
    }

    // ---------- materiali
    const matCache = {};
    const cached = (key, make) => matCache[key] || (matCache[key] = make());

    // attrezzatura: la texture nelle zone della maschera è luminanza / 1,6 da moltiplicare per il colore della squadra
    function gearMaterial(colors) {
        const c = ['pants', 'glove', 'helmet'].map(k => new THREE.Color(colors[k] || '#1a1a1d'));
        return cached('gear|' + c.map(x => x.getHexString()).join('|'), () => {
            const m = new THREE.MeshStandardMaterial({ map: tex(DIR + 'gear.jpg', true), roughness: 0.62 });
            m.onBeforeCompile = sh => {
                sh.uniforms.hilGearMask = { value: tex(DIR + 'gear_mask.png') };
                sh.uniforms.hilTeam = { value: c };
                sh.uniforms.hilGain = { value: THREE.ColorManagement.enabled ? 1.6 : 1.24 };
                sh.vertexShader = 'attribute float hilTint;\nvarying float vHilTint;\n' +
                    sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHilTint = hilTint;');
                sh.fragmentShader = 'uniform sampler2D hilGearMask;\nuniform vec3 hilTeam[3];\nuniform float hilGain;\nvarying float vHilTint;\n' +
                    sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
{
    vec3 team = vHilTint < 0.5 ? hilTeam[0] : vHilTint < 1.5 ? hilTeam[1] : hilTeam[2];
    float k = vHilTint > 2.5 ? 0.0 : texture2D(hilGearMask, vMapUv).r;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * team * hilGain, k);
}`)
                        // il guscio del casco è plastica lucida, la stoffa no
                        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (vHilTint > 1.5 && vHilTint < 2.5) roughnessFactor = 0.42;');
            };
            m.customProgramCacheKey = () => 'hilPlayer3DGear';
            return m;
        });
    }

    // nome e numero: sovrapposizione per giocatore sulla metà destra (dietro) della texture condivisa della divisa
    const gear = o => SPEC.gear ? SPEC.gear(o, lib) : gearMaterial(o.colors);
    function bodyMaterial(kit, num, name, lod) {
        num = num == null ? '' : String(num); name = String(name || '').toUpperCase();
        return cached(['body', kit, num, name, lod].join('|'), () => {
            const m = new THREE.MeshStandardMaterial({ map: tex(DIR + 'kits/' + kit + '_body.jpg', true), roughness: 0.78, side: THREE.DoubleSide });
            if (!num && !name) return m;
            const S = lod === 'lo' ? 256 : 1024, k = S / 1024, cv = document.createElement('canvas');
            cv.width = cv.height = S;
            const x = cv.getContext('2d'), K = DATA.kits[kit] || { num: '#f5f5f5', edge: '#141416' };
            // proporzioni in metri di stoffa: il quadrato copre il dietro, dalla cima all'orlo (DATA.geo)
            const G = DATA.geo, tall = G.top - G.bottom, f = (G.collar - G.bottom) / tall;
            x.scale(0.6 / (2 * G.half / 0.994), 0.83 / tall);
            const cx = S / 2 / (0.6 / (2 * G.half / 0.994));
            const line = (text, at, size, stroke, max) => {
                const y = (1 - f + f * at) * S / (0.83 / tall);
                x.font = `900 ${size * k}px "Arial Black", Arial, sans-serif`;
                x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
                x.lineWidth = stroke * 2 * k; x.strokeStyle = K.edge; x.fillStyle = K.num;
                x.strokeText(text, cx, y, max * k); x.fillText(text, cx, y, max * k);
            };
            if (name) line(name, 0.23, 100, 7, 620);
            if (num) line(num, 0.515, 430, 13, 640);
            const o = new THREE.CanvasTexture(cv);
            o.anisotropy = 8;
            if (THREE.ColorManagement.enabled) o.colorSpace = THREE.SRGBColorSpace;
            m.onBeforeCompile = sh => {
                sh.uniforms.hilNum = { value: o };
                sh.fragmentShader = 'uniform sampler2D hilNum;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
{
    vec4 nc = texture2D(hilNum, vec2(vMapUv.x * 2.0 - 1.0, vMapUv.y));
    if (vMapUv.x > 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, nc.rgb, nc.a);
}`);
            };
            m.customProgramCacheKey = () => 'hilPlayer3DBody';
            m.userData.overlay = o;
            return m;
        });
    }
    const sleeveMaterial = kit => cached('sleeve|' + kit, () =>
        new THREE.MeshStandardMaterial({ map: tex(DIR + 'kits/' + kit + '_sleeve.jpg', true), roughness: 0.78, side: THREE.DoubleSide }));
    const hardMaterial = () => cached('hard', () =>
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.15 }));
    const glassMaterial = () => cached('glass', () => new THREE.MeshPhysicalMaterial({
        color: 0xe6f1ff, transparent: true, opacity: 0.16, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03,
        side: THREE.DoubleSide, depthWrite: false
    }));

    // head: { face: id della variante, facial, hair, skin: percorso o THREE.Texture di una pelle dipinta (UV di
    // models/player_head_uv.png) al posto di quella della variante }
    function headMaterial(head) {
        const H = window.HIL_HEADS, id = HEADS.variants[headIndex(head.face)].id;
        const base = H.material(H.findVariant(id), { facial: head.facial, hair: head.hair == null ? undefined : new THREE.Color(head.hair).getHex() });
        if (!head.skin) return base;
        const m = base.clone();                             // clone() non copia gli agganci dello shader
        m.onBeforeCompile = base.onBeforeCompile;
        m.customProgramCacheKey = base.customProgramCacheKey;
        m.map = typeof head.skin === 'string' ? tex(head.skin, true) : head.skin;
        return m;
    }

    // ---------- montaggio
    const JOINTS = DATA.joints;
    const inverses = JOINTS.map((_, i) => new THREE.Matrix4().fromArray(DATA.bind[i]).invert());

    // polsi: posizione nel sistema del gomito, dalle matrici di legame
    const HAND = {};
    for (const s of 'LR') {
        const h = JOINTS.indexOf('hand' + s);
        if (h >= 0) HAND['hand' + s] = new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().fromArray(DATA.bind[h])).applyMatrix4(inverses[JOINTS.indexOf('elbow' + s)]);
    }

    // pivots: { hip, body, head, armL, elbowL, armR, elbowR, legL, kneeL, skateL, legR, kneeR, skateR }
    function attach(root, pivots, opts = {}) {
        const lod = opts.lod === 'lo' ? 'lo' : 'hi', o = Object.assign({ kit: Object.keys(DATA.kits)[0], colors: {}, head: {} }, opts), added = [], hands = {};
        const bones = JOINTS.map(j => {
            if (HAND[j] && !pivots[j]) {                    // polso: perno in più in fondo all'avambraccio, il gioco non lo conosce
                const h = hands[j.slice(-1)] = new THREE.Object3D();
                h.position.copy(HAND[j]); if (SPEC.hands) h.quaternion.copy(SPEC.hands[j.slice(-1)]);
                pivots['elbow' + j.slice(-1)].add(h); added.push(h);
                return h;
            }
            const p = pivots[j], s = p.scale.x;
            if (Math.abs(s - 1) < 1e-4) return p;           // il perno del pattino nel gioco è ingrandito: si compensa
            const b = new THREE.Object3D();
            b.scale.setScalar(1 / s); p.add(b); added.push(b);
            return b;
        });
        const skeleton = new THREE.Skeleton(bones, inverses), meshes = {};
        const skinned = (name, mat, geo) => {
            const m = new THREE.SkinnedMesh(geo || geometry(name, lod), mat);
            m.bind(skeleton, new THREE.Matrix4());
            m.name = SPEC.prefix + name;
            m.frustumCulled = false; m.castShadow = name !== 'glass'; m.receiveShadow = name !== 'glass';
            root.add(m); added.push(m);
            return (meshes[name] = m);
        };
        skinned('body', bodyMaterial(o.kit, o.number, o.name, lod));
        skinned('sleeve', sleeveMaterial(o.kit));
        skinned('gear', gear(o));
        const H = SPEC.helmets || [];
        if (H.includes('cage')) skinned('cage', hardMaterial());
        if (H.includes('visor')) { skinned('visor', hardMaterial()); skinned('glass', glassMaterial()).renderOrder = 3; }
        const head = skinned('head', headMaterial(o.head), headGeometry(o.head.face));

        const api = {
            root, pivots, meshes, hands,
            setHelmet(h) {
                if (!SPEC.helmets) return;
                h = SPEC.helmets.includes(h) ? h : SPEC.defaultHelmet;
                api.helmet = h;
                if (meshes.cage) meshes.cage.visible = h === 'cage';
                if (meshes.visor) meshes.visor.visible = meshes.glass.visible = h === 'visor';
            },
            setKit(kit, colors) {
                o.kit = kit; if (colors) o.colors = colors;
                meshes.body.material = bodyMaterial(o.kit, o.number, o.name, lod);
                meshes.sleeve.material = sleeveMaterial(o.kit);
                meshes.gear.material = gear(o);
            },
            setPlayer(number, name, h) {
                o.number = number; o.name = name; o.head = h || o.head;
                meshes.body.material = bodyMaterial(o.kit, o.number, o.name, lod);
                head.geometry = headGeometry(o.head.face);
                head.material = headMaterial(o.head);
                meshes.gear.material = gear(o);
            },
            setLook(look) {                                 // tutte le opzioni di create insieme
                Object.assign(o, look);
                api.setPlayer(o.number, o.name, o.head);
                meshes.sleeve.material = sleeveMaterial(o.kit);
            },
            dispose() {                                     // geometrie e materiali sono condivisi: restano
                added.forEach(x => x.parent && x.parent.remove(x));
                skeleton.dispose();
            }
        };
        api.setHelmet(o.helmet);
        return api;
    }

    // perni con le stesse posizioni a riposo di createSkater (index.html)
    function createPivots(root) {
        const P = {}, add = (n, parent, x, y, z) => { const q = P[n] = new THREE.Object3D(); q.position.set(x, y, z); parent.add(q); return q; };
        const R = SPEC.rest;
        add('hip', root, 0, 0.88, 0); add('body', P.hip, 0, 0.10, 0); add('head', P.body, 0, R.head, 0);
        for (const [s, g] of [['L', -1], ['R', 1]]) {
            add('arm' + s, P.body, g * R.shoulder, 0.58, 0); add('elbow' + s, P['arm' + s], 0, -R.elbow, 0);
            add('leg' + s, root, g * 0.128, 0.85, 0); add('knee' + s, P['leg' + s], 0, -R.knee, 0); add('skate' + s, P['knee' + s], 0, -R.skate, 0);
        }
        return P;
    }
    function create(opts) {
        const root = new THREE.Group();
        return attach(root, createPivots(root), opts);
    }

    // testa e caschi da montare su un altro corpo: [{ name, geometry, material }], pelle sui perni di data.joints
    function headPieces(o) {
        const lod = o.lod === 'lo' ? 'lo' : 'hi', all = [['head', headGeometry(o.head.face), headMaterial(o.head)], ['shell', geometry('shell', lod), gearMaterial(o.colors || {})],
            ['cage', geometry('cage', lod), hardMaterial()], ['visor', geometry('visor', lod), hardMaterial()], ['glass', geometry('glass', lod), glassMaterial()]];
        return all.map(([name, geometry, material]) => ({ name, geometry, material }));
    }

    const lib = { decode, tex, cached, dir: DIR, data: DATA };
    return { create, attach, createPivots, headPieces, hands: HAND, rest: SPEC.rest, kits: Object.keys(DATA.kits), data: DATA };
    }

    window.HIL_PLAYER3D = Object.assign(define(window.HIL_PLAYER3D_DATA, {
        dir: 'assets/player3d/', prefix: 'player3d_', helmets: HELMETS, defaultHelmet: DEFAULT_HELMET,
        rest: { head: 0.72, shoulder: 0.265, elbow: 0.29, knee: 0.35, skate: 0.2825 }
    }), {
        define,
        grip: window.HIL_PLAYER3D_DATA.grip,                // presa della stecca nel sistema dei gomiti (asta lungo Z)
        helmets: HELMETS, defaultHelmet: DEFAULT_HELMET,
        // campo facoltativo "helmet" del giocatore in src/data/teams.json: 'visor' | 'cage'
        helmetFor: player => (player && HELMETS.includes(player.helmet) ? player.helmet : DEFAULT_HELMET)
    });
})();
