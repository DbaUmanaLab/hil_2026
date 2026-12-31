// --- src/graphics/Rinkside3D.js ---
// Bordo pista dai modelli di Blender (src/graphics/Rinkside3DModel.js, tools/generate_rinkside3d.py): tavolo dei cronometristi
// con sedie, consolle e oggetti, panca dei puniti, ferramenta delle porte, attrezzi in panchina.
//   HIL_RINKSIDE.desk(group, consoleTex)                 origine del gruppo: centro della pedana, pista verso +x
//   HIL_RINKSIDE.penalty(group, x, cz, framed)           x = asse della balaustra, box verso -x; framed: telaio attorno ai vetri
//   HIL_RINKSIDE.door(group, pivot, x, z, out, dir)      porta da 1,5 m: cerniera in (x, z); out = verso esterno lungo x, dir = verso della porta lungo z
//   HIL_RINKSIDE.gear(x, cz, team, clubId)               attrezzi di una panchina; restituisce il gruppo
(function () {
    'use strict';
    const M = (x, y, z, half) => new THREE.Matrix4().makeRotationY(half ? Math.PI : 0).setPosition(x, y, z);
    const cache = {}, surf = (name, color) => cache[name] || (cache[name] = window.HIL_SURFACES.material(name, color));
    let desk = null, papers = null;
    const put = (group, piece, m, o) => window.HIL_FITTINGS.place(group, piece, [m], Object.assign({ near: 11, cast: true }, o));

    function deskAt(group, consoleTex) {
        if (window.HIL_LINEAR && consoleTex.colorSpace !== THREE.SRGBColorSpace) { consoleTex.colorSpace = THREE.SRGBColorSpace; consoleTex.needsUpdate = true; }
        desk = desk || new THREE.MeshStandardMaterial({ map: consoleTex, roughness: 0.5, emissive: 0xffffff, emissiveMap: consoleTex, emissiveIntensity: 0.08 });
        if (!papers) {
            const map = loadFileTexture('assets/textures/common/referto.jpg');
            if (window.HIL_LINEAR) map.colorSpace = THREE.SRGBColorSpace;
            papers = new THREE.MeshStandardMaterial({ map, roughness: 0.85, side: THREE.DoubleSide });
        }
        put(group, 'tavolo', M(0.28, 0, 0, true), { near: 14, mats: { w: surf('desk_wood'), q: desk, r: papers } });
    }
    function penalty(group, x, cz, framed) {
        put(group, 'puniti', M(x, 0, cz, true), { mats: { w: surf('bench_wood'), p: surf('painted_wood', 0x222a38) } });
        if (framed) put(group, 'puniti_vetri', M(x, 0, cz, true));
        put(group, 'borracce', M(x, 0, cz - Math.sign(cz) * 1.02, true));      // dal lato del tavolo: dall'altro sta l'addetto alla porta
    }
    function door(group, pivot, x, z, out, dir) {
        const half = out < 0, kind = dir * (half ? 1 : -1) > 0 ? 'a' : 'b';      // nel modello la porta va verso +y: nel gioco -z, +z se girato
        put(pivot, 'porta_' + kind, M(0, 0, 0, half), { near: 9 });
        put(group, 'telaio_' + kind, M(x, 0, z, half), { near: 9 });
    }
    function gear(x, cz, team, clubId) {
        const g = new THREE.Group(), theme = ROSTER_THEMES[clubId], color = new THREE.Color(theme ? theme.primary : '#1e3a8a');
        const cloth = new THREE.MeshStandardMaterial({ color, vertexColors: true, roughness: 0.88, side: THREE.DoubleSide });
        put(g, cz > 0 ? 'attrezzi_b' : 'attrezzi_a', M(x, 0, cz), { near: 13, mats: { k: cloth } });
        g.name = 'attrezzi_' + team;
        return g;
    }
    window.HIL_RINKSIDE = { desk: deskAt, penalty, door, gear };
})();
