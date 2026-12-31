// --- src/graphics/Outdoor3D.js ---
// Alberi e palazzi attorno ai palazzetti, dai modelli di Blender (src/graphics/Outdoor3DModel.js, tools/generate_outdoor3d.py).
//   const out = HIL_OUTDOOR.scene(group, { outside, lit })     outside: paesaggio oltre le vetrate, che il giorno generico non deve contare (arenaOutside);
//                                                         lit: palazzo al chiuso, di sera resta illuminato dai fari
//   out.tree(specie, x, z, scala, ry)                     olivo, pino, ficus, tiglio, abete, palma, cipresso, betulla
//   out.building(tipo, { x, z, y, ry, w, h, d, wall, tint, brick, windows })
//                                                         tipo: balconi, moderno, storico, mattoni, torre, vetro, lamelle, villetta, palazzina; ry 0 = fronte verso +z;
//                                                         w, h, d = misure volute (metri), wall e tint = colori di muro e seconda tinta
//   out.done()                                            monta gli alberi raccolti
//   out.facades, out.dim                                  da passare a setupOutdoorNight (piste all'aperto)
//   out.night(isNight)                                    sera per i palazzetti chiusi: fuori buio, finestre accese
(function () {
    'use strict';
    const DIR = 'assets/textures/outdoor/', UP = new THREE.Vector3(0, 1, 0);
    // larghezza, altezza al tetto, profondità dei modelli
    const SIZE = { balconi: [22, 28, 13], moderno: [20, 25, 14], storico: [19, 19.5, 14], mattoni: [17, 12.6, 12], torre: [24, 95, 17], vetro: [26, 25.5, 15], lamelle: [30, 25, 12], villetta: [11, 6.3, 9], palazzina: [40, 13.8, 4] };
    const raw = {};
    // muri: coordinate in metri sulla geometria del modello, per la texture dell'intonaco
    const wallGeo = (piece, lod, part) => {
        const key = piece + lod + part;
        if (raw[key]) return raw[key];
        const g = window.HIL_FITTINGS.geometry(piece, lod, part);
        if (!g) return null;
        const p = window.HIL_SURFACES.project(g, 'plaster');
        p.computeBoundingSphere();
        return (raw[key] = p);
    };
    // le due facce di ogni rametto hanno la stessa luce: le normali guardano già fuori dalla chioma
    const LEAF_NORMAL = THREE.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing \? 1\.0 : -\s*1\.0/, '1.0');

    function scene(group, o = {}) {
        const low = getActiveQualityPreset().id === 'low', fine = !!window.HIL_LINEAR, FIT = window.HIL_FITTINGS;
        const root = new THREE.Group(), trees = {}, dim = [], facades = [], windows = [];
        root.name = 'esterni';
        group.add(root);
        const std = x => { const m = new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.9 }, x)); dim.push(m); return m; };
        const leaves = std({ map: loadFileTexture(DIR + 'foglie.png'), vertexColors: true, alphaTest: 0.38, side: THREE.DoubleSide, color: o.outside ? (fine ? 0xc4ccb8 : 0xa6b096) : fine ? 0xffffff : 0xe2e6da });   // oltre le vetrate il sole è più forte
        leaves.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', LEAF_NORMAL); };
        leaves.customProgramCacheKey = () => 'foglie';
        const paint = std({ vertexColors: true, roughness: 0.75 }), tiles = std({ map: loadFileTexture('assets/textures/kemarin/roof_tiles.jpg', { wrap: true }) });
        const panes = {};
        const glass = k => {                                      // quattro disposizioni delle stanze: palazzi uguali, finestre accese diverse
            if (panes[k]) return panes[k];
            const opt = { wrap: true, offset: [[0, 0], [0.25, 0], [0.5, 0.25], [0.75, 0.5]][k] };
            const day = loadFileTexture(DIR + 'stanze_giorno.jpg', opt), lights = loadFileTexture(DIR + 'stanze_notte.jpg', opt);
            const m = new THREE.MeshStandardMaterial({ map: day, roughness: 0.3, emissive: 0xffffff, emissiveMap: lights, emissiveIntensity: 0 });
            facades.push({ mat: m, lights });
            windows.push(m);
            return (panes[k] = m);
        };
        const mark = g => { g.traverse(m => { if (m.isMesh) { m.receiveShadow = false; if (o.outside) m.userData.arenaOutside = true; } }); return g; };
        let nb = 0;
        const at = (x, y, z, ry, sx, sy, sz) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, ry || 0), new THREE.Vector3(sx, sy, sz));

        const api = {
            root, dim, facades,
            tree(kind, x, z, s = 1, ry = 0) { (trees[kind] || (trees[kind] = [])).push(at(x, 0, z, ry, s, s, s)); },
            building(kind, b) {
                const piece = 'pz_' + kind, S = SIZE[kind], wall = surface(b.wall, b.brick), tint = surface(b.tint != null ? b.tint : b.wall);
                const list = [at(b.x, b.y || 0, b.z, b.ry, (b.w || S[0]) / S[0], (b.h || S[1]) / S[1], (b.d || S[2]) / S[2])];
                const mats = { m: paint, r: tiles, f: glass(b.windows != null ? b.windows : nb++ % 4) };
                const lod = new THREE.LOD();
                list[0].decompose(lod.position, lod.quaternion, lod.scale);
                (low ? [['lo', 0]] : [['hi', 0], ['lo', 85]]).forEach(([q, dist]) => {
                    const g = new THREE.Group();
                    ['k', 'j', 'm', 'r', 'f'].forEach(p => {
                        const geo = p === 'k' || p === 'j' ? wallGeo(piece, q, p) : FIT.geometry(piece, q, p);
                        if (geo) g.add(new THREE.Mesh(geo, p === 'k' ? wall : p === 'j' ? tint : mats[p]));
                    });
                    lod.addLevel(g, dist);
                });
                lod.name = piece;
                root.add(mark(lod));
                return lod;
            },
            done() {
                Object.entries(trees).forEach(([kind, list]) => root.add(mark(FIT.place(root, 'al_' + kind, list, { cell: 16, near: 26, mats: { m: paint, t: leaves } }))));
            },
            night(isNight) {
                if (!o.lit) dim.forEach(m => {
                    const c = m.userData.dayColor || (m.userData.dayColor = m.color.clone());
                    m.color.copy(c);
                    if (isNight) m.color.multiplyScalar(0.2).lerp(new THREE.Color(0x0b1424), 0.25);
                });
                windows.forEach(m => { m.emissiveIntensity = isNight ? 1.15 : 0; m.color.setHex(isNight ? 0x262b36 : 0xffffff); });
            }
        };
        const walls = {};
        function surface(color, brick) {
            const key = color + '|' + !!brick;
            if (walls[key]) return walls[key];
            const m = brick ? new THREE.MeshStandardMaterial({ map: loadFileTexture('assets/textures/vierzon/brick.jpg', { wrap: true, repeat: [0.75, 0.75] }), roughness: 0.92, color }) : window.HIL_SURFACES.material('plaster', color);
            m.vertexColors = true;
            dim.push(m);
            return (walls[key] = m);
        }
        return api;
    }
    window.HIL_OUTDOOR = { scene, SIZE };
})();
