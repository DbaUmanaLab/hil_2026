// --- src/graphics/Scoreboard3D.js ---
// Cassa e sostegni dei tabelloni segnapunti: modello di src/graphics/Scoreboard3DModel.js (Blender,
// tools/generate_scoreboard3d.py). La schermata resta quella di src/graphics/Scoreboard.js.
//   HIL_SCOREBOARD3D.panels(styleId)              -> centro in altezza della schermata di ogni modulo
//   HIL_SCOREBOARD3D.mount(group, styleId, arena, lato) -> cassa, telaio e sostegni; accosta il gruppo al muro
//   HIL_SCOREBOARD3D.photo(targetGroup, mesh, kind)     -> cassa e staffe attorno a un tabellone fotografato
// Unità del gruppo: metri, fronte verso +z, schermata a z = SCREEN_Z.
(function () {
    'use strict';
    const M = window.HIL_SCOREBOARD3D_MODEL;
    const SCREEN_Z = 0.085, Y0 = SCREEN_Z + 0.024;       // nel modello il fronte è a z = 0 e la schermata a -0,024
    const NEAR = 0.26, FAR = 2.6, LONG = 0.79, SNUG = 0.37;   // distanze centro-muro: minima, oltre cui si accosta, staffa lunga, accostato

    // Distanza (metri) fra il centro del tabellone, dove lo mette applyScoreboardLayout, e il muro dietro alle
    // quattro staffe: [alto sx, alto dx, basso sx, basso dx] visto di fronte, o un numero solo. pali: x dei pali, distanza dietro, altezze delle traverse.
    const WALLS = {
        cittadella: { n: 1.6, s: 3.45 }, vicenza: { n: [4.05, 4.05, 4.45, 4.45], s: [4.05, 4.05, 4.45, 4.45] },
        cus_verona: { n: 0.25, s: 3.45 },
        roma: { n: [3.74, 3.44, 4.76, 4.49] }, novi: { n: [8.08, 8.49, 8.88, 9.29] }, piacenza: { n: [1.24, 1.19, 2.27, 2.21] },
        asiago: { n: 0.3 }, forli: { n: 0.45 }, fox_legnaro: { n: 0.2 }, edera_trieste: { n: 0.1 }, kraken_camaiore: { n: 0.1 },
        villeneuve: { n: 0.2 }, treviso: { n: 0.2 }, empoli: { n: 0.6 }, ferrara: { n: [0.11, 0.11, 0.2, 0.2] }, parma: { n: 0.6 },
        padova: { n: 0.6 }, espanya: { n: [0.05, 0.05, 0.4, 0.4] }, aranda: { n: 0.5 }, anglet: { n: 0.36 }, angers: { n: 0.7 },
        vierzon: { n: [0.4, 0.4, 0.34, 0.34] }, metz: { n: [0.4, 0.4, 0.34, 0.34] }, riccione: { n: 0.3 }, bari: { n: 0.3 },
        zlin: { n: [0.36, 0.36, 0.4, 0.4] }, beroun: { n: [0.32, 0.32, 0.4, 0.4] }, irvine: { n: 0.8 }, dubnica: { n: 0.98 },
        carpentier: { n: 0.2 }, biwi: { n: [0.25, 0.25, 0.23, 0.23] }, dome: { n: 0.45 }
    };
    const POLES = {
        samb: { x: 1.8, back: 0.25, bars: [-0.6, 0.6] },
        palermo: { x: 1.8, back: 0.2, bars: [-0.6, 0.6] },
        kemarin: { x: 1.8, back: 0.45, bars: [-0.6, 0.6] },
        torre_pellice: { x: 1.6, back: 0, bars: [0.95] }      // appeso alla capriata
    };
    const REST = { prague_rats: 0.3 };       // coi montanti piantati in cima alla galleria: quanto si alza
    const DEFAULT = 0.4;

    const cache = {};
    function bytes(b64) { const s = atob(b64), a = new Uint8Array(s.length); for (let i = 0; i < a.length; i++) a[i] = s.charCodeAt(i); return a.buffer; }
    // facce piane: vertici separati per triangolo, colore per faccia. wall: muro dal fronte, alle quattro staffe
    function geometry(kind, part, wall) {
        const src = M.kinds[kind].parts[part], key = kind + part;
        const raw = cache[key] || (cache[key] = { p: new Int16Array(bytes(src.p)), i: new Uint16Array(bytes(src.i)), c: new Uint8Array(bytes(src.c)) });
        const n = raw.i.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), ref = M.ref[part], X = (M.kinds[kind].size[0] + 0.14) * 0.31;
        for (let k = 0; k < n; k++) {
            const v = raw.i[k] * 3, y = raw.p[v + 1] * M.scale;
            let z = raw.p[v + 2] * M.scale;
            if (ref && wall) {     // si allunga solo il tratto fra il telaio e la piastra
                const q = Math.min(1, Math.max(0, raw.p[v] * M.scale / X * 0.5 + 0.5)), i = y > 0 ? 0 : 2;
                const d = wall[i] * (1 - q) + wall[i + 1] * q - ref, a = 0.30, b = Math.max(0.36, ref - 0.14);
                z -= d * Math.min(1, Math.max(0, (-z - a) / (b - a)));
            }
            pos[k * 3] = raw.p[v] * M.scale; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z + Y0;
            const c = M.palette[raw.c[(k / 3) | 0]];
            col[k * 3] = c[0]; col[k * 3 + 1] = c[1]; col[k * 3 + 2] = c[2];
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        g.setAttribute('color', new THREE.BufferAttribute(col, 3));
        g.computeVertexNormals();
        return g;
    }
    const material = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.08 });
    let shared = null;
    const mat = () => shared || (shared = material());

    function bar(x, y, z, w, h, d) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: 0xbfc3c8, roughness: 0.45, metalness: 0.08 }));
        m.position.set(x, y, z); return m;
    }
    function parts(kind, wall) {
        const g = new THREE.Group(), add = (p, w) => g.add(new THREE.Mesh(geometry(kind, p, w), mat()));
        g.name = 'tabellone3d';
        add('cassa'); add('telaio');
        if (wall) add(M.kinds[kind].parts.lunga && Math.max(...wall) > LONG + Y0 ? 'lunga' : 'corta', wall);
        return g;
    }
    function mount(group, kind, arena, side) {
        const old = group.getObjectByName('tabellone3d'), k = group.scale.x;
        const front = new THREE.Vector3(0, 0, 1).applyQuaternion(group.quaternion);
        if (old) { group.remove(old); if (!old.userData.own) old.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material !== shared) o.material.dispose(); }); }
        const own = !M.kinds[kind] && window.HIL_SCOREBOARD.STYLES[kind].own;      // cassa fatta apposta per un palazzetto, che la appoggia dove serve
        if (own) { const g = window.HIL_FITTINGS.mesh(own); g.name = 'tabellone3d'; g.userData.own = true; group.add(g); return; }
        const pole = POLES[arena];
        if (pole) {
            group.position.addScaledVector(front, 0.26 * k - pole.back);
            const g = parts(kind, null);
            pole.bars.forEach(y => g.add(bar(0, y / k, -0.225, pole.x * 2 / k + 0.16, 0.08, 0.08)));
            group.add(g); return;
        }
        if (REST[arena]) { group.position.y += REST[arena]; group.add(parts(kind, null)); return; }
        const w = (WALLS[arena] || {})[side] || DEFAULT;
        let d = (Array.isArray(w) ? w : [w, w, w, w]).map(v => v / k);
        const lo = Math.min(...d), move = lo > FAR ? SNUG - lo : lo < NEAR ? NEAR - lo : 0;
        d = d.map(v => v + move);
        group.position.addScaledVector(front, move * k);
        group.add(parts(kind, d.map(v => v + Y0)));
    }
    // tabellone fotografato su un piano a filo del muro: si porta avanti il piano e si mette la cassa vera
    function photo(target, mesh, kind) {
        const g = new THREE.Group(), front = new THREE.Vector3(0, 0, 1).applyQuaternion(mesh.quaternion);
        g.position.copy(mesh.position).addScaledVector(front, SNUG); g.quaternion.copy(mesh.quaternion);
        mesh.position.copy(g.position).addScaledVector(front, SCREEN_Z);
        const p = parts(kind, [0, 1, 2, 3].map(() => SNUG + Y0));
        p.children.forEach(c => { c.material = c.material === shared ? (g.userData.mat || (g.userData.mat = material())) : c.material; });   // il palazzetto libera i suoi materiali
        g.add(p); target.add(g);
        return g;
    }
    window.HIL_SCOREBOARD3D = {
        mount, photo, WALLS, POLES, REST, SCREEN_Z,
        panels: kind => M.kinds[kind] ? M.kinds[kind].panels : [0]
    };
})();
