// =====================================================================
// SEGGIOLINI DA TRIBUNA: la mesh di Tripo della foto "model images/seat.png" (tools/generate_seat3d.py, Seats3DModel.js).
//
//   HIL_SEATS.add(gruppo, [[x, y, z, rotY], ...], 0x1a2f6b, { seatH: 0.42, roughness: 0.4 });
//
// x, y, z: punto sul gradino sotto il centro del seggiolino; rotY 0 = guarda verso +x (come le tribune sul lato -x).
// seatH: altezza del piano di seduta dal gradino. I posti si dividono in blocchi di pochi metri: ogni blocco è un THREE.LOD
// con un InstancedMesh per livello, così la mesh fitta si disegna solo per i seggiolini vicini alla camera.
// Il colore è nei vertici (guscio, targhetta bianca, sostegno grigio): un solo programma per tutti i palazzetti.
// =====================================================================
(function () {
    const DATA = window.HIL_SEATS3D_DATA;
    if (!DATA) return;
    const CHUNK = 7, geos = {};
    const raw = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };

    function geometry(lod, color, seatH) {
        const key = [lod, color, seatH].join('|');
        if (geos[key]) return geos[key];
        const L = DATA.lods[lod], p = raw(L.pos, Int16Array), nr = raw(L.nrm, Int8Array), ix = raw(L.index, Uint16Array), n = p.length / 3, lift = seatH - DATA.pan;
        const pos = [], nor = [], col = [], idx = Array.from(ix), shell = new THREE.Color(color), plate = new THREE.Color(0xf1f2ee), steel = new THREE.Color(0x6d7278);
        for (let i = 0; i < n; i++) {
            const c = i >= L.plate ? plate : shell;
            pos.push(p[i * 3] / 32767 * DATA.range, p[i * 3 + 1] / 32767 * DATA.range + lift, p[i * 3 + 2] / 32767 * DATA.range);
            nor.push(nr[i * 3] / 127, nr[i * 3 + 1] / 127, nr[i * 3 + 2] / 127);
            col.push(c.r, c.g, c.b);
        }
        // sostegno: il guscio si avvita a un piede d'acciaio fissato al gradino
        const top = seatH - 0.02;
        [new THREE.BoxGeometry(0.06, top, 0.12).translate(-0.03, top / 2, 0), lod === 'far' ? null : new THREE.BoxGeometry(0.2, 0.02, 0.16).translate(-0.03, 0.01, 0)].forEach(g => {
            if (!g) return;
            const o = pos.length / 3;
            pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
            for (let i = 0; i < g.attributes.position.count; i++) col.push(steel.r, steel.g, steel.b);
            for (const i of g.index.array) idx.push(i + o);
            g.dispose();
        });
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        geo.setIndex(idx);
        geo.computeBoundingSphere();
        return (geos[key] = geo);
    }

    function add(group, list, color, opts = {}) {
        if (!list.length) return null;
        const seatH = opts.seatH || 0.42, preset = getActiveQualityPreset(), low = preset.id === 'low';
        const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: opts.roughness || 0.4 });
        const LEVELS = low ? [['mid', 0], ['far', 9]] : [['hi', 0], ['mid', 9], ['far', 24]];
        const chunks = {};
        list.forEach(s => { const k = Math.floor(s[0] / CHUNK) + ',' + Math.floor(s[2] / CHUNK); (chunks[k] || (chunks[k] = [])).push(s); });
        const root = new THREE.Group(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
        root.name = 'seggiolini';
        Object.values(chunks).forEach(c => {
            const lod = new THREE.LOD(), at = [0, 1, 2].map(k => c.reduce((a, s) => a + s[k], 0) / c.length);
            lod.position.set(...at);
            LEVELS.forEach(([name, dist]) => {
                const im = new THREE.InstancedMesh(geometry(name, color, seatH), mat, c.length);
                c.forEach((s, i) => im.setMatrixAt(i, m.compose(v.set(s[0] - at[0], s[1] - at[1], s[2] - at[2]), q.setFromAxisAngle(up, s[3] || 0), one)));
                im.instanceMatrix.needsUpdate = true;
                im.computeBoundingSphere();
                im.receiveShadow = !!preset.shadows;
                lod.addLevel(im, dist);
            });
            root.add(lod);
        });
        group.add(root);
        return root;
    }

    window.HIL_SEATS = { add, geometry };
})();
