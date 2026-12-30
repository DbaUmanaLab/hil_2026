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
    // tint: quale colore della squadra riceve la parte (0 pantaloni, 1 guanti, 2 casco, 3 nessuno, 4 calze, 5 pelle, 6 capelli)
    const TINT = { pants: 0, glove: 1, helmet: 2, gear: 3, sock: 4, skin: 5, hair: 6 };
    const HARD = { steel: 0x26262a, pad: 0x141416, strap: 0xe4e4e2, chrome: 0x9a9da0 };
    const HEADGEAR = (P, n) => P.mat === 'helmet' || (P.mat === 'gear' && /^(Mask|Mask_Cage|Neck_Guard|Helmet|Liner)$/.test(n));
    const GROUPS = {
        body: P => P.mat === 'body',
        sleeve: P => P.mat === 'sleeve',
        gear: P => P.mat in TINT,
        bare: (P, n) => P.mat in TINT && !HEADGEAR(P, n),   // senza casco: resta staccato sul perno della testa (looseHelmet)
        shell: HEADGEAR,                                    // solo casco o maschera
        cage: (P, n) => n === 'Cage' || n === 'Cage_Cup' || n === 'Strap',
        visor: (P, n) => n === 'Visor_Edge' || n === 'Strap',
        glass: P => P.mat === 'visor'
    };
    const geoCache = {};
    function geometry(group, lod) {
        const key = group + '|' + lod;
        if (geoCache[key]) return geoCache[key];
        const tinted = group === 'gear' || group === 'bare' || group === 'shell';
        const L = DATA.lods[lod], parts = Object.keys(L).filter(n => GROUPS[group](L[n], n)).map(n => L[n]);
        const n = parts.reduce((s, P) => s + P.n, 0), [lo, hi] = DATA.range;
        const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), uv = new Float32Array(n * 2);
        const si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), extra = new Float32Array(tinted ? n : n * 3);
        const index = [], c = new THREE.Color(), art = tinted && parts.some(P => P.art) ? new Float32Array(n * 2) : null;
        // SPEC.apart: parti che si toccano solo a gambe chiuse (gambali del portiere): via i triangoli che le uniscono
        const LEG = { kneeL: -1, skateL: -1, kneeR: 1, skateR: 1 };
        const sides = v => { let k = 0; for (let j = 1; j < 4; j++) if (sw[v * 4 + j] > sw[v * 4 + k]) k = j; return LEG[DATA.joints[si[v * 4 + k]]] || 0; };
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
                const own = P.col && decode(P.col, Uint8Array);         // colori della foto, uno per vertice (griglia della giocatrice)
                for (let i = 0; i < P.n; i++) {
                    if (own) c.setRGB(own[i * 3] / 255, own[i * 3 + 1] / 255, own[i * 3 + 2] / 255, THREE.ColorManagement.enabled ? THREE.SRGBColorSpace : undefined);
                    c.toArray(extra, (o + i) * 3);
                }
            }
            const ix = decode(P.index, Uint16Array), side = SPEC.apart ? sides : null;
            for (let i = 0; i < ix.length; i += 3) {
                const a = ix[i] + o, b = ix[i + 1] + o, d = ix[i + 2] + o;
                if (side && side(a) * side(b) + side(b) * side(d) + side(a) * side(d) < 0) continue;       // salda una gamba all'altra
                index.push(a, b, d);
            }
            o += P.n;
        }
        const g = new THREE.BufferGeometry();
        g.setIndex(index);
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
        g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
        g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true));
        if (group === 'sleeve') g.setAttribute('hilArm', around(pos, uv));
        if (tinted && parts.some(P => P.mat === 'pants')) g.setAttribute('hilLeg', legSpace(pos, extra));
        if (tinted) g.setAttribute('hilTint', new THREE.BufferAttribute(extra, 1));
        if (art) g.setAttribute('hilArt', new THREE.BufferAttribute(art, 2));
        if (group === 'cage' || group === 'visor') {
            g.setAttribute('color', new THREE.BufferAttribute(extra, 3));
            g.userData.hilLinearColors = true;              // già nello spazio giusto (src/graphics/three-compat.js)
        }
        g.userData.hilLod = true;                           // ha già i suoi livelli: src/graphics/PeopleLod.js non lo tocca
        return (geoCache[key] = g);
    }

    // Coordinate della stoffa ricavate dalla posa a riposo (braccia a T, gambe dritte), per le grafiche a giro intero.
    // Manica: direzione attorno al braccio, x = 1 sul lato esterno, y verso il bordo destro dell'immagine: le scritte si
    // leggono dritte su tutti e due i bracci.
    const mids = (pos, use, key, val, from, step, n) => {   // centro fra minimo e massimo per fette, con i vuoti riempiti
        const lo = new Array(n).fill(9), hi = new Array(n).fill(-9);
        for (let i = 0; i < pos.length; i += 3) if (use(i / 3)) {
            const k = Math.round((key(i) - from) / step), v = val(i);
            for (let j = Math.max(0, k - 1); j <= Math.min(n - 1, k + 1); j++) { lo[j] = Math.min(lo[j], v); hi[j] = Math.max(hi[j], v); }
        }
        const mid = lo.map((l, j) => (hi[j] < l ? null : (l + hi[j]) / 2));
        return x => {
            const f = Math.max(0, Math.min(n - 1.001, (x - from) / step)), a = Math.floor(f), p = mid[a], q = mid[a + 1];
            return p == null ? q || 0 : q == null ? p : p + (q - p) * (f - a);
        };
    };
    function around(pos, uv) {
        const n = uv.length / 2, out = new Float32Array(n * 2), arm = i => Math.abs(pos[i]);
        const zc = mids(pos, () => true, arm, i => pos[i + 2], 0.26, 0.035, 16), yc = mids(pos, () => true, arm, i => pos[i + 1], 0.26, 0.035, 16);
        for (let v = 0; v < n; v++) {
            const i = v * 3, x = pos[i + 1] - yc(arm(i)), y = (zc(arm(i)) - pos[i + 2]) * (pos[i] < 0 ? -1 : 1), l = Math.hypot(x, y) || 1;
            out[v * 2] = x / l; out[v * 2 + 1] = y / l;
        }
        return new THREE.BufferAttribute(out, 2);
    }
    // Pantaloni: direzione attorno alla gamba (x = 1 sul fianco) e altezza t come in tools/generate_pants_textures.py
    function legSpace(pos, tint) {
        const out = new Float32Array(pos.length), use = i => tint[i] === 0, ys = [];
        for (let i = 0; i < tint.length; i++) if (use(i)) ys.push(pos[i * 3 + 1]);
        ys.sort((a, b) => a - b);
        const hem = ys[Math.floor(ys.length * 0.04)], Y = [hem - 0.02, 0.56, 0.79, 1.13], T = [1, 0.60, 0.39, 0];
        const step = 0.05, zc = mids(pos, use, i => pos[i + 1], i => pos[i + 2], 0.3, step, 18), xc = mids(pos, use, i => Math.min(pos[i + 1], 0.74), i => Math.abs(pos[i]), 0.3, step, 10);
        for (let v = 0; v < tint.length; v++) {
            if (!use(v)) continue;
            const i = v * 3, y = pos[i + 1], x = Math.abs(pos[i]) - xc(Math.min(y, 0.74)), z = pos[i + 2] - zc(y), l = Math.hypot(x, z) || 1;
            const k = y < Y[1] ? 0 : y < Y[2] ? 1 : 2;
            out[i] = x / l; out[i + 1] = z / l; out[i + 2] = T[k] + (T[k + 1] - T[k]) * (y - Y[k]) / (Y[k + 1] - Y[k]);
        }
        return new THREE.BufferAttribute(out, 3);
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
    // (calze: come i pantaloni se non indicate; avambracci nudi: DATA.tones, la carnagione del volto)
    // hair: colore della coda di cavallo (Player3DW)
    function gearMaterial(colors, face, hair) {
        const c = ['pants', 'glove', 'helmet'].map(k => new THREE.Color(colors[k] || '#1a1a1d'));
        c.push(new THREE.Color(colors.sock || colors.pants || '#1a1a1d'));
        c.push(new THREE.Color((DATA.tones && (DATA.tones[HEADS.variants[headIndex(face)].id] || Object.values(DATA.tones)[0])) || '#c79a80'));
        c.push(new THREE.Color(hair == null ? '#2a1d14' : hair));
        // stile dei pantaloni (src/game/PantsStyles.js): colors.pantsStyle e colors.pantsColors, i colori oltre al primo
        const style = SPEC.pants !== false && window.HIL_PANTS_STYLES && window.HIL_PANTS_STYLES[colors.pantsStyle] ? colors.pantsStyle : '';
        const more = style ? [0, 1, 2].map(i => new THREE.Color((colors.pantsColors || [])[i] || '#f2f2f2')) : [];
        return cached('gear|' + style + '|' + c.concat(more).map(x => x.getHexString()).join('|'), () => {
            const m = new THREE.MeshStandardMaterial({ map: tex(DIR + 'gear.jpg', true), roughness: 0.62 });
            m.onBeforeCompile = sh => {
                sh.uniforms.hilGearMask = { value: tex(DIR + 'gear_mask.png') };
                sh.uniforms.hilTeam = { value: c };
                sh.uniforms.hilGain = { value: THREE.ColorManagement.enabled ? 1.6 : 1.24 };
                sh.vertexShader = 'attribute float hilTint;\nvarying float vHilTint;\n' +
                    sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHilTint = hilTint;');
                sh.fragmentShader = 'uniform sampler2D hilGearMask;\nuniform vec3 hilTeam[6];\nuniform float hilGain;\nvarying float vHilTint;\n' +
                    sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
{
    vec3 team = vHilTint < 0.5 ? hilTeam[0] : vHilTint < 1.5 ? hilTeam[1] : vHilTint < 2.5 ? hilTeam[2] : vHilTint < 4.5 ? hilTeam[3] : vHilTint < 5.5 ? hilTeam[4] : hilTeam[5];
    float k = vHilTint > 2.5 && vHilTint < 3.5 ? 0.0 : texture2D(hilGearMask, vMapUv).r;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * team * hilGain, k);
}`)
                        // il guscio del casco è plastica lucida, la stoffa no
                        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (vHilTint > 1.5 && vHilTint < 2.5) roughnessFactor = 0.42;');
            };
            const plain = m.onBeforeCompile;
            if (style) m.onBeforeCompile = sh => {
                plain(sh);
                sh.uniforms.hilPants = { value: tex('assets/player3d/pants/' + style + '.png') }; sh.uniforms.hilPantsCol = { value: more };
                sh.vertexShader = 'attribute vec3 hilLeg;\nvarying vec3 vHilLeg;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHilLeg = hilLeg;');
                sh.fragmentShader = 'uniform sampler2D hilPants;\nuniform vec3 hilPantsCol[3];\nvarying vec3 vHilLeg;\n' + sh.fragmentShader.replace('vec3 team = vHilTint < 0.5 ? hilTeam[0]', `vec3 dye = hilTeam[0];
    if (vHilTint < 0.5) {
        vec2 q = vec2(clamp(atan(abs(vHilLeg.y), vHilLeg.x) / 3.14159265, 0.002, 0.998) * 0.5, 1.0 - clamp(vHilLeg.z, 0.002, 0.998));
        vec3 z = texture2D(hilPants, q).rgb; float seam = texture2D(hilPants, q + vec2(0.5, 0.0)).r * 2.0 - 0.004;
        dye = (dye * max(0.0, 1.0 - z.r - z.g - z.b) + hilPantsCol[0] * z.r + hilPantsCol[1] * z.g + hilPantsCol[2] * z.b) * seam;
    }
    vec3 team = vHilTint < 0.5 ? dye`);
            };
            m.customProgramCacheKey = () => 'hilPlayer3DGear' + (style ? 'Style' : '');
            return m;
        });
    }

    const TAIL = Object.values(DATA.lods.hi).some(P => P.mat === 'hair');
    // nome e numero: sovrapposizione per giocatore sulla metà destra (dietro) della texture condivisa della divisa
    const gear = o => SPEC.gear ? SPEC.gear(o, lib) : gearMaterial(o.colors, DATA.tones && o.head.face, TAIL ? o.head.hair : null);
    // divise senza una texture propria di questo corpo: quella del giocatore (src/game/Kits3D.js), riportata sulle
    // misure di questa stoffa (DATA.geo): [scala u, scala v, scarto v] per busto e maniche
    const BASE = window.HIL_PLAYER3D_DATA.geo, KITS = () => window.HIL_KITS3D || {};
    const FIT = (() => {
        const g = DATA.geo, b = BASE, k = (b.collar - b.bottom) / (g.collar - g.bottom), hb = b.top - b.bottom, ab = b.arm1 - b.arm0, ag = g.arm1 - g.arm0;
        return { body: [g.half / b.half * k / (g.wide || 1), (g.top - g.bottom) * k / hb, (b.collar - (g.collar - g.bottom) * k - b.bottom) / hb], sleeve: [1, ag / ab, 1 - (g.arm0 + ag - b.arm0) / ab] };
    })();
    const hasKit = kit => !!(DATA.kits[kit] || KITS()[kit]);
    const kitTex = (kit, part) => tex((DATA.kits[kit] ? DIR : 'assets/player3d/') + 'kits/' + kit + '_' + part + '.jpg', true);
    // map_fragment con la texture della divisa adattata. Le misure sono in un uniform (hilFit; 1, 1, 0 se la texture è già di
    // questo corpo): così tutti i corpi usano gli stessi programmi della scheda grafica, lenti da compilare al primo avvio
    const fitOf = (kit, part) => ({ value: new THREE.Vector3(...(DATA.kits[kit] || DATA === window.HIL_PLAYER3D_DATA ? [1, 1, 0] : FIT[part])) });
    const FIT_MAP = {
        body: '(vMapUv.x < 0.5 ? 0.25 : 0.75) + clamp((vMapUv.x - (vMapUv.x < 0.5 ? 0.25 : 0.75)) * hilFit.x, -0.2499, 0.2499)', sleeve: 'vMapUv.x'
    };
    const fitMap = part => `diffuseColor *= textureGrad(map, vec2(${FIT_MAP[part]}, clamp(vMapUv.y * hilFit.y + hilFit.z, 0.0005, 0.9995)), dFdx(vMapUv), dFdy(vMapUv));`;

    function bodyMaterial(kit, num, name, lod) {
        num = num == null ? '' : String(num); name = String(name || '').toUpperCase();
        return cached(['body', kit, num, name, lod].join('|'), () => {
            const m = new THREE.MeshStandardMaterial({ map: kitTex(kit, 'body'), roughness: 0.78, side: THREE.DoubleSide });
            if (!num && !name) return fitted(m, kit, 'body');
            const S = lod === 'lo' ? 512 : 1024, k = S / 1024, cv = document.createElement('canvas');
            cv.width = cv.height = S;
            const x = cv.getContext('2d'), K = DATA.kits[kit] || KITS()[kit] || { num: '#f5f5f5', edge: '#141416' };
            // proporzioni in metri di stoffa: il quadrato copre il dietro, dalla cima all'orlo (DATA.geo)
            const G = DATA.geo, tall = G.top - G.bottom, f = (G.collar - G.bottom) / tall;
            x.scale(0.6 / (2 * G.half / 0.994), 0.83 / tall);
            const cx = S / 2 / (0.6 / (2 * G.half / 0.994));
            const line = (text, at, size, stroke, max, swap) => {
                const y = (1 - f + f * at) * S / (0.83 / tall);
                x.font = `900 ${size * k}px "Arial Black", Arial, sans-serif`;
                x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
                x.lineWidth = stroke * 2 * k; x.strokeStyle = swap ? K.num : K.edge; x.fillStyle = swap ? K.edge : K.num;
                x.strokeText(text, cx, y, max * k); x.fillText(text, cx, y, max * k);
            };
            if (name) line(name, 0.23, 100, 7, 620, K.swap);      // swap: carré del colore dei numeri
            if (num) line(num, 0.515, 430, 13, 640);
            const o = new THREE.CanvasTexture(cv);
            o.anisotropy = 8;
            if (THREE.ColorManagement.enabled) o.colorSpace = THREE.SRGBColorSpace;
            m.onBeforeCompile = sh => {
                sh.uniforms.hilNum = { value: o }; sh.uniforms.hilFit = fitOf(kit, 'body');
                sh.fragmentShader = 'uniform sampler2D hilNum;\nuniform vec3 hilFit;\n' + sh.fragmentShader.replace('#include <map_fragment>', `${fitMap('body')}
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
    function fitted(m, kit, part) {
        m.onBeforeCompile = sh => { sh.uniforms.hilFit = fitOf(kit, part); sh.fragmentShader = 'uniform vec3 hilFit;\n' + sh.fragmentShader.replace('#include <map_fragment>', fitMap(part)); };
        m.customProgramCacheKey = () => 'hilPlayer3DFit' + part;
        return m;
    }
    // manica a giro intero (src/game/Sleeves3D.js), con il numero del giocatore sul lato esterno
    function armNumber(num, A) {
        const cv = document.createElement('canvas'); cv.width = cv.height = 256;
        const x = cv.getContext('2d'); x.font = '900 150px "Arial Black", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.lineJoin = 'round';
        const b = x.measureText(num), h = b.actualBoundingBoxAscent + b.actualBoundingBoxDescent, k = 200 / h, w = Math.min(k, 226 / b.width);
        x.translate(128, 128); x.scale(w, k); const y = (b.actualBoundingBoxAscent - b.actualBoundingBoxDescent) / 2;
        if (A.ring) { x.lineWidth = 24; x.strokeStyle = A.ring; x.strokeText(num, 0, y); }
        x.lineWidth = A.ring ? 15 : 17; x.strokeStyle = A.edge; x.strokeText(num, 0, y); x.fillStyle = A.num; x.fillText(num, 0, y);
        const t = new THREE.CanvasTexture(cv); t.anisotropy = 8;
        if (THREE.ColorManagement.enabled) t.colorSpace = THREE.SRGBColorSpace;
        return t;
    }
    function armMaterial(kit, num) {
        const A = window.HIL_SLEEVES3D[kit]; num = num == null || !A.t ? '' : String(num);
        return cached('arm|' + kit + '|' + num, () => {
            const m = new THREE.MeshStandardMaterial({ map: tex('assets/player3d/kits/' + kit + '_arm.jpg', true), roughness: 0.78, side: THREE.DoubleSide });
            const box = num ? new THREE.Vector4(1 - (0.0327 + 0.943 * A.t), A.h * 0.943 * 1.28, A.h * 1.28 * 300 / 360, 1) : new THREE.Vector4(0, 1, 1, 0), ink = num ? armNumber(num, A) : m.map;
            m.onBeforeCompile = sh => {
                sh.uniforms.hilFit = fitOf('', 'sleeve'); sh.uniforms.hilArmNum = { value: ink }; sh.uniforms.hilArmBox = { value: box };
                sh.vertexShader = 'attribute vec2 hilArm;\nvarying vec2 vHilArm;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHilArm = hilArm;');
                sh.fragmentShader = 'uniform vec3 hilFit;\nuniform sampler2D hilArmNum;\nuniform vec4 hilArmBox;\nvarying vec2 vHilArm;\n' + sh.fragmentShader.replace('#include <map_fragment>', `{
    float r2 = max(dot(vHilArm, vHilArm), 0.0001);
    vec2 q = vec2(0.5 + atan(vHilArm.y, vHilArm.x) / 6.2831853, clamp(vMapUv.y * hilFit.y + hilFit.z, 0.0005, 0.9995));
    vec2 gx = dFdx(vHilArm), gy = dFdy(vHilArm);
    vec2 dx = vec2((vHilArm.x * gx.y - vHilArm.y * gx.x) / r2 / 6.2831853, dFdx(vMapUv.y) * hilFit.y), dy = vec2((vHilArm.x * gy.y - vHilArm.y * gy.x) / r2 / 6.2831853, dFdy(vMapUv.y) * hilFit.y);
    diffuseColor *= textureGrad(map, q, dx, dy);
    vec2 n = (q - vec2(0.5, hilArmBox.x)) / hilArmBox.zy + 0.5;
    vec4 c = textureGrad(hilArmNum, n, dx / hilArmBox.zy, dy / hilArmBox.zy);
    if (hilArmBox.w > 0.5 && all(greaterThan(n, vec2(0.0))) && all(lessThan(n, vec2(1.0)))) diffuseColor.rgb = mix(diffuseColor.rgb, c.rgb, c.a);
}`);
            };
            m.customProgramCacheKey = () => 'hilPlayer3DArm';
            if (num) m.userData.overlay = ink;
            return m;
        });
    }
    const sleeveMaterial = (kit, num) => window.HIL_SLEEVES3D && window.HIL_SLEEVES3D[kit] ? armMaterial(kit, num) : cached('sleeve|' + kit, () =>
        fitted(new THREE.MeshStandardMaterial({ map: kitTex(kit, 'sleeve'), roughness: 0.78, side: THREE.DoubleSide }), kit, 'sleeve'));
    const hardMaterial = () => cached('hard', () =>
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.15 }));
    const glassMaterial = () => cached('glass', () => {
        const m = new THREE.MeshPhysicalMaterial({
            color: 0xe6f1ff, transparent: true, opacity: 0.16, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03,
            side: THREE.DoubleSide, depthWrite: false
        });
        m.userData.hilVisor = true;                          // riceve l'ombra anche se trasparente (applyTimeOfDay)
        // con il colore lineare la trasparenza vale solo per la plastica: i riflessi restano pieni, come su un vetro vero
        // (altrimenti l'opacità 0,16 spegnerebbe anche quelli)
        if (window.HIL_LINEAR) {
            m.onBeforeCompile = sh => {
                sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
                    {
                        vec3 refl = max(outgoingLight - totalDiffuse, vec3(0.0));
                        float a = clamp(diffuseColor.a + max(refl.r, max(refl.g, refl.b)), 0.0, 1.0);
                        // la plastica è trasparente: anche in pieno sole non diventa un pannello bianco
                        gl_FragColor = vec4((min(totalDiffuse, vec3(0.7)) * diffuseColor.a + refl) / max(a, 0.001), a);
                    }`);
            };
            m.customProgramCacheKey = () => 'hilVisorGlass';
        }
        return m;
    });

    // barba e baffi folti: modello 3D (src/game/Beards3D.js); head.painted: solo dipinti, come senza quel file
    const beardOf = head => (window.HIL_BEARDS && !head.painted && window.HIL_BEARDS.has(head.facial) ? head.facial : null);
    function beardPiece(head, lod) {
        const B = window.HIL_BEARDS, s = beardOf(head);
        return s ? { geometry: B.geometry(s, headGeometry(head.face), headGeometry(B.ref), DATA.head, DATA.joints.indexOf('head'), lod), material: B.materials(head.hair) } : null;
    }
    // la barba dipinta si ferma alla mascella: più in basso la maschera si stirerebbe in righe lungo il collo
    const jawed = new Map();
    function jawLine(m, facial) {
        if (!facial || facial === 'none' || facial === 'mustache') return m;
        if (jawed.has(m)) return jawed.get(m);
        const c = m.clone(), own = m.onBeforeCompile, s = DATA.head.scale.toFixed(5), o = DATA.head.pos.map(v => '(' + v.toFixed(5) + ')');
        c.onBeforeCompile = sh => {
            own(sh);
            sh.vertexShader = 'varying vec2 vJaw;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvJaw = vec2(${o[2]} - position.z, position.y - ${o[1]}) / ${s};`);
            sh.fragmentShader = 'varying vec2 vJaw;\n' + sh.fragmentShader.replace('diffuseColor.rgb = mix(diffuseColor.rgb, hilBrow, brow);', `$&
    float jaw = -0.92 - 0.40 * smoothstep(-0.15, 0.75, vJaw.x);
    diffuseColor.rgb = mix(texture2D(map, vMapUv).rgb, diffuseColor.rgb, smoothstep(jaw - 0.10, jaw + 0.08, vJaw.y));`);
        };
        c.customProgramCacheKey = () => 'hil-head-jaw' + s + o[1] + o[2];
        jawed.set(m, c);
        return c;
    }
    // head: { face: id della variante, facial, hair, skin: percorso o THREE.Texture di una pelle dipinta (UV di
    // models/player_head_uv.png) al posto di quella della variante }
    function headMaterial(head) {
        const H = window.HIL_HEADS, id = HEADS.variants[headIndex(head.face)].id;
        const facial = beardOf(head) ? window.HIL_BEARDS.paint(head.facial) : head.facial;
        const base = jawLine(H.material(H.findVariant(id), { facial, hair: head.hair == null ? undefined : new THREE.Color(head.hair).getHex() }), facial);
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

    // opts.looseHelmet: casco o maschera come pezzo rigido a parte, figlio del perno della testa (api.helmetObj): si
    // può togliere, alzare, lanciare. opts.lod si può cambiare dopo con setLod.
    // Bacino, busto e cosce hanno un osso proprio dentro il perno: la corporatura (setWidth) non tocca i perni figli.
    // pivots: { hip, body, head, armL, elbowL, armR, elbowR, legL, kneeL, skateL, legR, kneeR, skateR }
    const SPHERE = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.7);         // comprende ogni posa: niente ricalcolo a ogni fotogramma
    function attach(root, pivots, opts = {}) {
        let lod = opts.lod === 'lo' ? 'lo' : 'hi';
        const o = Object.assign({ kit: Object.keys(DATA.kits)[0], colors: {}, head: {} }, opts), added = [], hands = {}, wide = {}, loose = !!opts.looseHelmet;
        const bones = JOINTS.map(j => {
            if (HAND[j] && !pivots[j]) {                    // polso: perno in più in fondo all'avambraccio, il gioco non lo conosce
                const h = hands[j.slice(-1)] = new THREE.Object3D();
                h.position.copy(HAND[j]); if (SPEC.hands) h.quaternion.copy(SPEC.hands[j.slice(-1)]);
                pivots['elbow' + j.slice(-1)].add(h); added.push(h);
                return h;
            }
            const p = pivots[j], s = p.scale.x;
            if (j === 'hip' || j === 'body' || j === 'legL' || j === 'legR') { const b = wide[j] = new THREE.Object3D(); p.add(b); added.push(b); return b; }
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
            m.boundingSphere = SPHERE; m.castShadow = name !== 'glass'; m.receiveShadow = name !== 'glass';
            root.add(m); added.push(m);
            return (meshes[name] = m);
        };
        skinned('body', bodyMaterial(o.kit, o.number, o.name, lod));
        skinned('sleeve', sleeveMaterial(o.kit, o.number));
        skinned('gear', gear(o), geometry(loose ? 'bare' : 'gear', lod));
        const H = SPEC.helmets || [];
        const helmetObj = loose ? new THREE.Group() : null, toHead = inverses[JOINTS.indexOf('head')];
        const rigid = (name, mat) => {
            const m = new THREE.Mesh(geometry(name, lod), mat);
            m.matrixAutoUpdate = false; m.matrix.copy(toHead); m.name = SPEC.prefix + name;
            m.castShadow = m.receiveShadow = name !== 'glass';
            helmetObj.add(m); return (meshes[name] = m);
        };
        if (loose) { rigid('shell', gear(o)); pivots.head.add(helmetObj); added.push(helmetObj); }
        const piece = loose ? rigid : skinned;
        if (H.includes('cage')) piece('cage', hardMaterial());
        if (H.includes('visor')) { piece('visor', hardMaterial()); piece('glass', glassMaterial()).renderOrder = 3; }
        const head = skinned('head', headMaterial(o.head), headGeometry(o.head.face));
        const dressBeard = () => {
            const q = beardPiece(o.head, lod);
            if (!q) { if (meshes.beard) meshes.beard.visible = false; return; }
            if (!meshes.beard) skinned('beard', q.material, q.geometry);
            meshes.beard.geometry = q.geometry; meshes.beard.material = q.material; meshes.beard.visible = true;
        };
        dressBeard();

        const dressGear = () => { meshes.gear.material = gear(o); if (meshes.shell) meshes.shell.material = meshes.gear.material; };
        const api = {
            root, pivots, meshes, hands, skeleton, helmetObj, look: o,
            get lod() { return lod; },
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
                meshes.sleeve.material = sleeveMaterial(o.kit, o.number);
                dressGear();
            },
            setLod(l) {
                l = l === 'lo' ? 'lo' : 'hi';
                if (l === lod) return;
                lod = l;
                for (const n in meshes) if (n !== 'head' && n !== 'beard') meshes[n].geometry = geometry(n === 'gear' && loose ? 'bare' : n, lod);
                meshes.body.material = bodyMaterial(o.kit, o.number, o.name, lod);
                dressBeard();
            },
            // w: larghezza del busto rispetto alla media (People.applySkaterLook)
            setWidth(w) {
                const d = 1 + (w - 1) * 0.85, l = 1 + (w - 1) * 0.7;
                wide.body.scale.set(w, 1, d); wide.hip.scale.set(w, 1, d); wide.legL.scale.set(l, 1, l); wide.legR.scale.set(l, 1, l);
            },
            setPlayer(number, name, h) {
                o.number = number; o.name = name; o.head = h || o.head;
                meshes.sleeve.material = sleeveMaterial(o.kit, o.number);
                meshes.body.material = bodyMaterial(o.kit, o.number, o.name, lod);
                head.geometry = headGeometry(o.head.face);
                head.material = headMaterial(o.head);
                dressBeard();
                dressGear();
            },
            setLook(look) {                                 // tutte le opzioni di create insieme
                Object.assign(o, look);
                api.setPlayer(o.number, o.name, o.head);
                meshes.sleeve.material = sleeveMaterial(o.kit, o.number);
            },
            // geometrie e materiali sono condivisi: restano in cache; own: libera anche la grafica di nome e numero (editor)
            dispose(own) {
                if (own) for (const m of [meshes.body.material, meshes.sleeve.material]) if (m.userData.overlay) { for (const k in matCache) if (matCache[k] === m) delete matCache[k]; m.userData.overlay.dispose(); m.dispose(); }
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
        const b = beardPiece(o.head, lod);
        if (b) all.push(['beard', b.geometry, b.material]);
        return all.map(([name, geometry, material]) => ({ name, geometry, material }));
    }

    const lib = { decode, tex, cached, dir: DIR, data: DATA };
    return { create, attach, createPivots, headPieces, hasKit, hands: HAND, rest: SPEC.rest, kits: Object.keys(DATA.kits), data: DATA };
    }

    const isWoman = p => /^(f|female|donna|femmina)$/i.test(String((p && p.gender) || ''));
    window.HIL_PLAYER3D = Object.assign(define(window.HIL_PLAYER3D_DATA, {
        dir: 'assets/player3d/', prefix: 'player3d_', helmets: HELMETS, defaultHelmet: DEFAULT_HELMET,
        rest: { head: 0.72, shoulder: 0.265, elbow: 0.29, knee: 0.35, skate: 0.2825 }
    }), {
        define, textures: () => Object.values(texCache),    // immagini già chieste: l'editor aspetta che ci siano tutte
        grip: window.HIL_PLAYER3D_DATA.grip,                // presa della stecca nel sistema dei gomiti (asta lungo Z)
        helmets: HELMETS, defaultHelmet: DEFAULT_HELMET,
        // corpo del giocatore: 3 = giocatrice (src/game/Player3DW.js, per tutte le donne), 2 = campo facoltativo "model",
        // maniche arrotolate (src/game/Player3D2.js), altrimenti 1
        modelFor: player => (isWoman(player) ? 3 : player && +player.model === 2 ? 2 : 1),
        // campo facoltativo "helmet" del giocatore in src/data/teams.json: 'visor' | 'cage' (le donne giocano sempre con la griglia)
        helmetFor: player => (isWoman(player) ? 'cage' : player && HELMETS.includes(player.helmet) ? player.helmet : DEFAULT_HELMET),
        // campo facoltativo "skating": 'one' = pattina con la stecca in una mano, altrimenti a due mani
        skatingFor: player => (player && player.skating === 'one' ? 'one' : 'two')
    });
})();
