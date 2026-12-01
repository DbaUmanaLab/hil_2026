// --- src/graphics/PeopleLod.js ---
// Livelli di dettaglio per le persone (pubblico, giocatori, arbitri): lontano dalla telecamera ogni mesh usa
// una copia semplificata della sua geometria e i dettagli minuscoli (dita, viti, decalcomanie) si nascondono.
//
// - Semplificazione per raggruppamento dei vertici su una griglia (vertex clustering): una volta sola per
//   geometria (le geometrie di teste, capelli, braccia... sono condivise fra molte persone), in cache.
//   Si tengono posizione media, normale media e UV/colore del primo vertice del gruppo.
// - Restano intatte: mesh con più materiali, SkinnedMesh, InstancedMesh, geometrie con morph.
// - La distanza è "apparente": moltiplicata per tan(fov/2) rispetto a una lente normale, così i primi
//   piani col teleobiettivo (puck cam, zoom del replay) restano al dettaglio pieno.
// - Isteresi del 10% e aggiornamento a rotazione (pochi gruppi per fotogramma): niente sfarfallii.
//
// Uso: HIL_LOD.update(camera, [{ list: [...oggetti con .mesh o Object3D], near: m, cell: k, abs: m }, ...])
(function () {
    if (typeof THREE === 'undefined') return;

    const REF_TAN = Math.tan(THREE.MathUtils.degToRad(28));
    const simpCache = new WeakMap();          // geometria -> { [cell]: geometria semplificata | null }

    // cellK: lato della cella come frazione del raggio della geometria; cellAbs: lato minimo in metri
    function simplify(g, cellK, cellAbs = 0) {
        let byCell = simpCache.get(g);
        if (!byCell) { byCell = {}; simpCache.set(g, byCell); }
        const key = cellK + '|' + cellAbs;
        if (key in byCell) return byCell[key];
        let out = null;
        try { out = clusterGeometry(g, cellK, cellAbs); } catch (e) { out = null; }
        byCell[key] = out;
        return out;
    }

    function clusterGeometry(g, cellK, cellAbs) {
        const pos = g.attributes.position;
        if (!pos || pos.count < 60 || (g.morphAttributes && Object.keys(g.morphAttributes).length) || g.groups.length > 1) return null;
        if (!g.boundingSphere) g.computeBoundingSphere();
        const cell = Math.max(1e-4, g.boundingSphere.radius * cellK, cellAbs);
        const n = pos.count;
        const idx = g.index ? g.index.array : null;
        const triCount = idx ? idx.length / 3 : n / 3;
        const nrm = g.attributes.normal, uv = g.attributes.uv, col = g.attributes.color;
        const map = new Map();
        const cid = new Int32Array(n);
        const sx = [], sy = [], sz = [], nx = [], ny = [], nz = [], cnt = [], first = [];
        for (let i = 0; i < n; i++) {
            const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
            const key = Math.floor(x / cell) + ',' + Math.floor(y / cell) + ',' + Math.floor(z / cell);
            let c = map.get(key);
            if (c === undefined) {
                c = cnt.length; map.set(key, c);
                sx.push(0); sy.push(0); sz.push(0); nx.push(0); ny.push(0); nz.push(0); cnt.push(0); first.push(i);
            }
            cid[i] = c;
            sx[c] += x; sy[c] += y; sz[c] += z; cnt[c]++;
            if (nrm) { nx[c] += nrm.getX(i); ny[c] += nrm.getY(i); nz[c] += nrm.getZ(i); }
        }
        const m = cnt.length;
        if (m >= n * 0.8) return null;                  // non conviene
        const tris = [], seen = new Set();
        for (let t = 0; t < triCount; t++) {
            const a = cid[idx ? idx[t * 3] : t * 3], b = cid[idx ? idx[t * 3 + 1] : t * 3 + 1], c = cid[idx ? idx[t * 3 + 2] : t * 3 + 2];
            if (a === b || b === c || a === c) continue;
            // stesso triangolo (anche con l'altro verso: le due facce di una superficie sottile restano)
            const k = a < b ? (b < c ? [a, b, c] : a < c ? [a, c, b] : [c, a, b]) : (a < c ? [b, a, c] : b < c ? [b, c, a] : [c, b, a]);
            const s = k.join(',') + (((b - a) * (c - a) > 0) ? '+' : '-');
            if (seen.has(s)) continue;
            seen.add(s);
            tris.push(a, b, c);
        }
        if (tris.length < 3) return null;
        const P = new Float32Array(m * 3), N = new Float32Array(m * 3);
        for (let c = 0; c < m; c++) {
            P[c * 3] = sx[c] / cnt[c]; P[c * 3 + 1] = sy[c] / cnt[c]; P[c * 3 + 2] = sz[c] / cnt[c];
            const l = Math.hypot(nx[c], ny[c], nz[c]) || 1;
            N[c * 3] = nx[c] / l; N[c * 3 + 1] = ny[c] / l; N[c * 3 + 2] = nz[c] / l;
        }
        const out = new THREE.BufferGeometry();
        out.setAttribute('position', new THREE.BufferAttribute(P, 3));
        if (nrm) out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
        if (uv) {
            const U = new Float32Array(m * 2);
            for (let c = 0; c < m; c++) { U[c * 2] = uv.getX(first[c]); U[c * 2 + 1] = uv.getY(first[c]); }
            out.setAttribute('uv', new THREE.BufferAttribute(U, 2));
        }
        if (col) {
            const C = new Float32Array(m * col.itemSize);
            for (let c = 0; c < m; c++) for (let k = 0; k < col.itemSize; k++) C[c * col.itemSize + k] = col.getComponent(first[c], k);
            out.setAttribute('color', new THREE.BufferAttribute(C, col.itemSize));
        }
        out.setIndex(m > 65535 ? new THREE.Uint32BufferAttribute(tris, 1) : new THREE.Uint16BufferAttribute(tris, 1));
        if (!nrm) out.computeVertexNormals();
        out.computeBoundingSphere();
        out.userData.hilLod = true;
        return out;
    }

    // mesh della persona, raccolte una volta (e di nuovo se cambia il numero di figli, es. casco aggiunto dopo)
    function partsOf(root) {
        const ud = root.userData;
        let n = 0;
        root.traverse(() => { n++; });
        if (ud.lodParts && ud.lodCount === n) return ud.lodParts;
        const parts = [];
        root.traverse(o => {
            if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || Array.isArray(o.material) || !o.geometry) return;
            if (o.geometry.userData && o.geometry.userData.hilLod) return;
            parts.push({ mesh: o, hi: o.geometry });
        });
        ud.lodParts = parts; ud.lodCount = n;
        return parts;
    }

    // livello 0: dettaglio pieno; 1: lontano; 2: molto lontano (oltre il doppio della distanza), grana più grossa
    function applyLevel(root, level, gr) {
        const parts = partsOf(root);
        parts.forEach(p => {
            const o = p.mesh;
            p.lo = p.lo || [];
            // la geometria può essere cambiata da altro codice (es. applyHead): quella nuova diventa il dettaglio pieno
            if (o.geometry !== p.hi && !p.lo.includes(o.geometry)) { p.hi = o.geometry; p.lo = []; }
            if (level > 0) {
                const i = level - 1;
                if (p.lo[i] === undefined) p.lo[i] = simplify(p.hi, gr.cell * (level === 2 ? 1.8 : 1), (gr.abs || 0) * (level === 2 ? 1.8 : 1)) || null;
                o.geometry = p.lo[i] || p.hi;
            } else {
                o.geometry = p.hi;
            }
        });
        root.userData.lodLevel = level;
    }

    const tmp = new THREE.Vector3();
    let cursor = 0;
    // groups: [{ list, near, cell }]; ogni chiamata aggiorna una fetta delle persone (tutte in ~6 fotogrammi)
    function update(camera, groups) {
        if (!camera) return;
        const lensK = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / REF_TAN;
        const all = [];
        groups.forEach(gr => (gr.list || []).forEach(it => { const m = it && (it.mesh || it); if (m && m.isObject3D) all.push([m, gr]); }));
        if (!all.length) return;
        const slice = Math.max(8, Math.ceil(all.length / 6));
        for (let k = 0; k < slice; k++) {
            const [m, gr] = all[(cursor + k) % all.length];
            if (!m.visible || !m.parent) continue;
            m.getWorldPosition(tmp);
            const d = tmp.distanceTo(camera.position) * lensK;
            const cur = m.userData.lodLevel || 0;
            // isteresi: per tornare al livello più dettagliato bisogna avvicinarsi del 10% oltre la soglia
            const lvlAt = k => d > gr.near * 2 * k ? 2 : d > gr.near * k ? 1 : 0;
            const up = lvlAt(1), down = lvlAt(0.9);
            const level = up > cur ? up : down < cur ? down : cur;
            if (level !== cur) applyLevel(m, level, gr);
        }
        cursor = (cursor + slice) % all.length;
    }
    // torna al dettaglio pieno (es. prima di una cerimonia o di un cambio di grafica)
    function reset(list) { (list || []).forEach(it => { const m = it && (it.mesh || it); if (m && m.userData.lodLevel) applyLevel(m, 0, {}); }); }

    window.HIL_LOD = { update, reset, simplify };
})();
