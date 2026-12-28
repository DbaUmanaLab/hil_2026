// Superfici con texture reali per gli elementi uguali in tutti i palazzetti: panchine, panca puniti, tavolo dei
// cronometristi, balaustre e plexiglass; spalti e gradoni. Immagini: tools/generate_common_textures.py (ambientCG, CC0).
//   HIL_SURFACES.material(nome, colore)          rubber, bench_wood, painted_wood, desk_wood, metal, concrete; il colore tinge
//   HIL_SURFACES.box(w, h, d, nome)              parallelepipedo con la texture in misura reale (metri), venature lungo il lato lungo
//   HIL_SURFACES.geo(w, h, d, mat)               come box, ma sceglie da sé secondo il materiale (moduli in src/arenas/)
//   HIL_SURFACES.scratchBoard(mat)               graffi sulle balaustre: rilievo e zone opache, le grafiche non cambiano (lo chiama RinkBoards.js)
//   HIL_SURFACES.scratchGlass(mat)               graffi sul plexiglass (geometria da box(..., 'glass'))
(function () {
    'use strict';
    const DIR = 'assets/textures/common/';
    // flat: ruvidezza senza immagine (grafica Bassa). size: metri coperti da una ripetizione; grain: direzione delle venature nell'immagine
    const S = {
        rubber: { size: 0.75, grain: 'v', bump: 0.8, metalness: 0, flat: 0.9 },
        bench_wood: { size: 2.4, grain: 'v', bump: 1, metalness: 0, flat: 0.5 },
        painted_wood: { size: 1.3, grain: 'u', bump: 0.7, metalness: 0, flat: 0.7 },
        desk_wood: { size: 1, grain: 'u', bump: 0.5, metalness: 0, flat: 0.5 },
        metal: { size: 0.5, grain: 'u', bump: 0.4, metalness: 0.35, flat: 0.4 },
        concrete: { size: 3.2, grain: 'u', bump: 0.9, metalness: 0, flat: 0.85 },
        glass: { size: 1.6, grain: 'u' }
    };
    const LIFT = { painted_wood: [1.17, 1.4], concrete: [1.25, 1.6] };      // Media, colore lineare
    const cache = {};
    // grafica Bassa: solo le foto a colori, niente rilievo né graffi
    const detailed = () => getActiveQualityPreset().usePhysicalMat;
    function tex(file, color) {
        if (cache[file]) return cache[file];
        const t = cache[file] = new THREE.TextureLoader().load(DIR + file + '.jpg');
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = 8;
        // con il colore lineare (Alta e Ultra) le foto sono sRGB; altrimenti il gioco usa i valori così come sono
        if (color && window.HIL_LINEAR) t.colorSpace = THREE.SRGBColorSpace;
        return t;
    }
    function material(name, color) {
        const k = S[name], m = new THREE.MeshStandardMaterial({ map: tex(name + '_color', true), roughness: k.flat, metalness: k.metalness, color: color != null ? color : 0xffffff });
        m.userData.surface = name;
        if (LIFT[name]) m.color.multiplyScalar(LIFT[name][window.HIL_LINEAR ? 1 : 0]);      // foto grigie da tingere, un po' scure: così resta la tinta chiesta
        if (detailed()) {
            m.normalMap = tex(name + '_normal'); m.normalScale.set(k.bump, k.bump);
            m.roughnessMap = tex(name + '_rough'); m.roughness = 1;
        } else {                                      // in Bassa le luci sono più forti: legno e cemento chiari si brucerebbero
            m.color.multiplyScalar(0.72);
            const top = Math.max(m.color.r, m.color.g, m.color.b);
            if (name === 'concrete' && top > 0.47) m.color.multiplyScalar(0.47 / top);
        }
        return m;
    }
    function box(w, h, d, name) {
        const g = new THREE.BoxGeometry(w, h, d), k = S[name], P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, dim = [w, h, d];
        for (let i = 0; i < P.count; i++) {
            const n = [N.getX(i), N.getY(i), N.getZ(i)].map(Math.abs), p = [P.getX(i), P.getY(i), P.getZ(i)];
            const f = n.indexOf(Math.max(...n)), [a, b] = [0, 1, 2].filter(x => x !== f), long = dim[a] >= dim[b] ? a : b, across = long === a ? b : a;
            const l = p[long] / k.size, c = p[across] / k.size;
            if (k.grain === 'u') U.setXY(i, l, c); else U.setXY(i, c, l);
        }
        return g;
    }
    // parallelepipedo per un materiale qualsiasi: in metri se è uno di questi, altrimenti normale
    const geo = (w, h, d, mat) => mat.userData.surface ? box(w, h, d, mat.userData.surface) : new THREE.BoxGeometry(w, h, d);
    // geometrie curve (vetri degli angoli): coordinate 0-1 portate in metri
    function fit(g, w, h, name) {
        const U = g.attributes.uv, k = S[name].size;
        for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * w / k, U.getY(i) * h / k);
        return g;
    }
    // tubo lungo Y: venature nel verso della lunghezza
    function tube(r, len, name, seg) {
        const g = new THREE.CylinderGeometry(r, r, len, seg || 10), U = g.attributes.uv, k = S[name].size;
        for (let i = 0; i < U.count; i++) U.setXY(i, U.getY(i) * len / k, U.getX(i) * 6.283 * r / k);
        return g;
    }
    // coordinate in metri dei pannelli: secondo canale (uv1), scritto da RinkBoards.js; il primo è delle grafiche
    function onBoards(file) {
        const key = file + '|uv1';
        if (!cache[key]) {
            const t = cache[key] = new THREE.TextureLoader().load(DIR + file + '.jpg');
            t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.channel = 1;
        }
        return cache[key];
    }
    function scratchBoard(mat) {
        if (!detailed() || mat.transparent || mat.userData.scratched) return mat;
        mat.userData.scratched = true;
        mat.roughnessMap = onBoards('scratch_rough'); mat.normalMap = onBoards('scratch_normal');
        mat.normalScale = new THREE.Vector2(0.5, 0.5); mat.roughness = 0.95;
        return mat;
    }
    function scratchGlass(mat) {
        if (!detailed()) return mat;
        mat.alphaMap = tex('scratch_glass'); mat.opacity = Math.min(1, mat.opacity / 0.42);     // il fondo dell'immagine vale 0,42
        return mat;
    }
    window.HIL_SURFACES = { material, box, geo, fit, tube, scratchBoard, scratchGlass, S };
})();
