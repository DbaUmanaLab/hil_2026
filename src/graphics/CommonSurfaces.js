// Superfici con texture reali per gli elementi uguali in tutti i palazzetti: panchine, panca puniti, tavolo dei
// cronometristi, balaustre e plexiglass. Immagini: tools/generate_common_textures.py (ambientCG, CC0).
//   HIL_SURFACES.material(nome, colore)          rubber, bench_wood, painted_wood, desk_wood, metal; il colore tinge
//   HIL_SURFACES.box(w, h, d, nome)              parallelepipedo con la texture in misura reale (metri), venature lungo il lato lungo
//   HIL_SURFACES.scratchBoard(mat, lunghezza)    graffi sulle balaustre: rilievo e zone opache, le grafiche non cambiano
//   HIL_SURFACES.scratchGlass(mat)               graffi sul plexiglass (geometria da box(..., 'glass'))
(function () {
    'use strict';
    const DIR = 'assets/textures/common/';
    // size: metri coperti da una ripetizione; grain: direzione delle venature nell'immagine
    const S = {
        rubber: { size: 0.75, grain: 'v', bump: 0.8, metalness: 0 },
        bench_wood: { size: 2.4, grain: 'v', bump: 1, metalness: 0 },
        painted_wood: { size: 1.3, grain: 'u', bump: 0.7, metalness: 0 },
        desk_wood: { size: 1, grain: 'u', bump: 0.5, metalness: 0 },
        metal: { size: 0.5, grain: 'u', bump: 0.4, metalness: 0.35 },
        glass: { size: 1.6, grain: 'u' }
    };
    const cache = {};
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
        const k = S[name];
        return new THREE.MeshStandardMaterial({
            map: tex(name + '_color', true), normalMap: tex(name + '_normal'), roughnessMap: tex(name + '_rough'),
            normalScale: new THREE.Vector2(k.bump, k.bump), roughness: 1, metalness: k.metalness, color: color != null ? color : 0xffffff
        });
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
    function repeated(file, u, v) {
        const t = tex(file).clone(); t.repeat.set(u, v); t.needsUpdate = true;
        return t;
    }
    function scratchBoard(mat, len) {
        const u = len / 1.7, v = 1.15 / 1.7;
        mat.roughnessMap = repeated('scratch_rough', u, v); mat.normalMap = repeated('scratch_normal', u, v);
        mat.normalScale = new THREE.Vector2(0.5, 0.5); mat.roughness = 0.95;
        mat.needsUpdate = true;
        return mat;
    }
    function scratchGlass(mat) {
        mat.alphaMap = tex('scratch_glass'); mat.opacity = Math.min(1, mat.opacity / 0.42);
        mat.needsUpdate = true;
        return mat;
    }
    window.HIL_SURFACES = { material, box, scratchBoard, scratchGlass, S };
})();
