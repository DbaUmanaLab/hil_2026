// --- src/graphics/Fittings3D.js ---
// Arredi dei palazzetti dai modelli di Blender (src/graphics/Fittings3DModel.js, tools/generate_fittings3d.py): laptop dei
// cronometristi, panchine, parete dietro le panchine, montanti dei vetri, fari.
//   HIL_FITTINGS.bench(group, { x, z, len, wallX, wallLen, seatMat, wallMat })     panchina e parete, lungo z, pista verso -x
//   HIL_FITTINGS.laptop(screenMaterial)                                            origine sul tavolo, schermo verso -x
//   HIL_FITTINGS.glass(group, { x0, z0, x1, z1, nx, nz, h })     tratto con il vetro sopra la balaustra; (nx, nz) = fuori dalla pista
//   HIL_FITTINGS.arc(group, { cx, cz, r, from, arc, h })         lo stesso in curva (angoli come CylinderGeometry)
//   HIL_FITTINGS.flush(group)                                    mette guide e montanti dei tratti dichiarati finora
//   HIL_FITTINGS.lamps(group)                                    cambia i fari costruiti dal palazzetto con i modelli
//   HIL_FITTINGS.place(group, pezzo, matrici, { cell, near, cast, mats })          copie di un pezzo delle strutture (finestre, ringhiere,
//                                                                impalcatura...: tools/generate_structures3d.py; dotazioni; casetta del bar);
//                                                                mats: materiale per gruppo
//   HIL_FITTINGS.mesh(pezzo)                                     un pezzo solo, da muovere
//   HIL_FITTINGS.glowing(nome, crea)                             materiale che somma la luce calda precalcolata sui vertici
// I montanti stanno solo dove c'è un vetro visibile: chi costruisce il vetro dichiara il tratto, nient'altro li aggiunge.
// I fari tengono posizione, misura e materiale luminoso di quelli del palazzetto: accensione, giorno e bagliori non cambiano.
(function () {
    'use strict';
    const M = window.HIL_FITTINGS_MODEL, GLASS_T = 0.012, POST_STEP = 2, BASE_H = 1.05;
    const raw = {}, geos = {};
    const bytes = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
    // le strutture servono in pochi palazzetti: il file arriva con il loro modulo (index.html, loadArenaModule)
    const owner = piece => [M, window.HIL_EQUIPMENT_MODEL, window.HIL_STRUCTURES_MODEL, window.HIL_BAR_MODEL, window.HIL_RINKSIDE_MODEL, window.HIL_STANDS3D_MODEL, window.HIL_PADOVA_MODEL, window.HIL_OUTDOOR_MODEL, window.HIL_ASIAGO_MODEL, window.HIL_MILANO_MODEL, window.HIL_FORLI_MODEL, window.HIL_PIKELC_MODEL, window.HIL_VILLENEUVE_MODEL, window.HIL_RETHEL_MODEL, window.HIL_WINDOWS_MODEL, window.HIL_WALLS_MODEL, window.HIL_ROOF_MODEL, window.HIL_SCENEPROPS_MODEL].find(m => m && m.pieces[piece]);
    function data(piece, lod, part) {
        const key = piece + lod + part, src = owner(piece).pieces[piece][lod][part];
        if (!src) return null;
        return raw[key] || (raw[key] = { p: bytes(src.p, Int16Array), n: bytes(src.n, Int8Array), c: bytes(src.c, Uint8Array), i: bytes(src.i, Uint16Array), u: src.u && bytes(src.u, Int16Array), l: src.l && bytes(src.l, Uint8Array) });
    }
    // stretch: metri in più per ciò che sta sopra il mezzo vetro (vetri più alti dietro le porte)
    function geometry(piece, lod, part, stretch) {
        const key = [piece, lod, part, stretch || 0].join('|');
        if (geos[key]) return geos[key];
        const d = data(piece, lod, part);
        if (!d) return null;
        const O = owner(piece), K = O.pieces[piece].s || O.scale, lit = part === 'l' && piece !== 'faro_campana', n = d.p.length / 3, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) {
            for (let k = 0; k < 3; k++) { pos[i * 3 + k] = d.p[i * 3 + k] * K; nor[i * 3 + k] = d.n[i * 3 + k] / 127; col[i * 3 + k] = O.palette[d.c[i]][k]; }
            if (stretch && pos[i * 3 + 1] > 1.6) pos[i * 3 + 1] += stretch;
            if (lit) pos[i * 3 + 1] -= 0.004;            // LED staccati dal fondo: a mezzo millimetro sfarfallavano
        }
        // tinte scelte in Blender, con più luce attorno: nel gioco si schiariscono, le scure più delle chiare
        if (O.srgb) for (let i = 0; i < n * 3; i++) col[i] = Math.pow(col[i], window.HIL_LINEAR ? 0.72 : 0.7);
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
        g.setAttribute('color', new THREE.BufferAttribute(col, 3));
        if (d.u) g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(d.u, x => x / 4096), 2));
        if (d.l) g.setAttribute('glow', new THREE.BufferAttribute(d.l, 1, true));
        if (part === 'b') {                              // telo con l'immagine: coordinate dall'ingombro, visto da +x
            const lo = [Infinity, Infinity], hi = [-Infinity, -Infinity], uv = new Float32Array(n * 2);
            for (let i = 0; i < n; i++) [-pos[i * 3 + 2], pos[i * 3 + 1]].forEach((v, k) => { lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); uv[i * 2 + k] = v; });
            for (let i = 0; i < n * 2; i++) uv[i] = (uv[i] - lo[i % 2]) / (hi[i % 2] - lo[i % 2]);
            g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
            g.deleteAttribute('color');
        }
        g.setIndex(new THREE.BufferAttribute(d.i, 1));
        g.computeBoundingSphere();
        return (geos[key] = g);
    }
    let paint = null, plate = null;
    const metal = () => paint || (paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.08 }));
    const lensPlate = () => plate || (plate = new THREE.MeshBasicMaterial({ color: 0xa2a29e }));      // fondo fra un LED e l'altro
    const quality = () => getActiveQualityPreset();
    const levels = near => quality().id === 'low' ? [['lo', 0]] : [['hi', 0], ['lo', near]];

    // copie di un pezzo in blocchi di pochi metri, ognuno con i due livelli di dettaglio
    function scatter(group, list, cell, near, parts, name, cast) {
        const chunks = {}, v = new THREE.Vector3(), m = new THREE.Matrix4();
        list.forEach(t => { v.setFromMatrixPosition(t); const k = Math.floor(v.x / cell) + ',' + Math.floor(v.z / cell); (chunks[k] || (chunks[k] = [])).push(t); });
        const root = new THREE.Group();
        root.name = name;
        Object.values(chunks).forEach(c => {
            const at = new THREE.Vector3();
            c.forEach(t => at.add(v.setFromMatrixPosition(t)));
            at.divideScalar(c.length);
            const lod = new THREE.LOD(), back = new THREE.Matrix4().makeTranslation(-at.x, -at.y, -at.z);
            lod.position.copy(at);
            levels(near).forEach(([q, dist]) => {
                const g = new THREE.Group();
                parts(q).forEach(([geo, mat]) => {
                    if (!geo) return;
                    const im = new THREE.InstancedMesh(geo, mat, c.length);
                    c.forEach((t, i) => im.setMatrixAt(i, m.multiplyMatrices(back, t)));
                    im.instanceMatrix.needsUpdate = true;
                    im.computeBoundingSphere();
                    im.receiveShadow = !!quality().shadows && !mat.isMeshBasicMaterial;
                    im.castShadow = !!cast && !!quality().shadows && !mat.transparent;
                    g.add(im);
                });
                lod.addLevel(g, dist);
            });
            root.add(lod);
        });
        group.add(root);
        return root;
    }

    // ---------------------------------------------------------------- strutture (src/graphics/Structures3DModel.js)
    let stone = null, cloth = null;
    const matte = () => stone || (stone = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }));
    const sheet = () => cloth || (cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }));
    const smoked = () => new THREE.MeshStandardMaterial({ color: 0x2b3238, transparent: true, opacity: 0.45, roughness: 0.18, side: THREE.DoubleSide, depthWrite: false });
    const clear = () => new THREE.MeshStandardMaterial({ color: 0xb9c8d0, transparent: true, opacity: 0.16, roughness: 0.12, side: THREE.DoubleSide, depthWrite: false });
    // luce delle lampade interne, precalcolata sui vertici (attributo glow, LUX nei generatori): si somma come luce propria
    const warm = {};
    function glowing(key, make) {
        if (warm[key]) return warm[key];
        const m = warm[key] = make(), k = window.HIL_LINEAR ? '0.62, 0.43, 0.24' : '0.95, 0.70, 0.40';
        m.onBeforeCompile = s => {
            s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow;\nvarying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
            s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGlow * vec3(' + k + ');');
        };
        m.customProgramCacheKey = () => 'glow' + k;
        return m;
    }
    let lampMat = null;
    function place(group, piece, list, o = {}) {
        const mats = Object.assign({ m: metal(), g: matte(), t: sheet() }, o.mats), parts = Object.keys(owner(piece).pieces[piece].hi);
        if (parts.includes('e')) mats.e = lampMat || (lampMat = new THREE.MeshBasicMaterial({ vertexColors: true }));
        if (parts.includes('v') && !mats.v) mats.v = smoked();
        if (parts.includes('a') && !mats.a) mats.a = clear();
        return scatter(group, list, o.cell || 12, o.near || 12, l => parts.map(p => [data(piece, l, p) && geometry(piece, l, p), mats[p]]), piece, o.cast);
    }

    // un pezzo solo, da muovere (oggetti delle scene, src/game/MatchMoments.js)
    function mesh(piece) {
        const g = new THREE.Group(), lod = quality().id === 'low' ? 'lo' : 'hi', mats = { m: metal(), g: matte(), t: sheet() };
        Object.keys(owner(piece).pieces[piece][lod]).forEach(p => { const m = new THREE.Mesh(geometry(piece, lod, p), mats[p]); m.castShadow = m.receiveShadow = true; g.add(m); });
        return g;
    }

    // ---------------------------------------------------------------- panchina e parete
    // legno e pannelli: moduli in fila in una geometria sola, con la texture in metri che continua da un modulo all'altro
    function row(piece, lod, part, count, step, k, mat) {
        const d = data(piece, lod, part), n = d.p.length / 3, name = mat.userData.surface || 'painted_wood', size = window.HIL_SURFACES.S[name].size, along = window.HIL_SURFACES.S[name].grain === 'v';
        const pos = [], nor = [], uv = [], idx = [];
        for (let c = 0; c < count; c++) {
            const z0 = (c - (count - 1) / 2) * step;
            for (let i = 0; i < n; i++) {
                const x = d.p[i * 3] * M.scale, y = d.p[i * 3 + 1] * M.scale, z = (d.p[i * 3 + 2] * M.scale + z0) * k;
                const nx = Math.abs(d.n[i * 3]), ny = Math.abs(d.n[i * 3 + 1]);
                const plank = part === 'w' ? Math.round((x + 0.25) / 0.1677) * 0.37 : 0;       // ogni asse ha le sue venature
                const across = (ny > nx ? x : y) / size + plank, l = z / size + plank * 1.7;
                pos.push(x, y, z); nor.push(d.n[i * 3] / 127, d.n[i * 3 + 1] / 127, d.n[i * 3 + 2] / 127);
                if (along) uv.push(across, l); else uv.push(l, across);
            }
            for (const i of d.i) idx.push(i + c * n);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        g.setIndex(idx);
        return g;
    }
    function strip(piece, part, len, step, mat, x, z, near) {
        const lod = new THREE.LOD(), n = Math.max(1, Math.round(len / step)), k = len / (n * step), t = new THREE.Matrix4();
        lod.position.set(x, 0, z);
        lod.name = piece;
        levels(near).forEach(([q, dist]) => {
            const g = new THREE.Group(), body = new THREE.Mesh(row(piece, q, part, n, step, k, mat), mat), im = new THREE.InstancedMesh(geometry(piece, q, 'm'), metal(), n);
            for (let i = 0; i < n; i++) im.setMatrixAt(i, t.makeScale(1, 1, k).setPosition(0, 0, (i - (n - 1) / 2) * step * k));
            im.instanceMatrix.needsUpdate = true;
            im.computeBoundingSphere();
            [body, im].forEach(o => { o.receiveShadow = !!quality().shadows; o.castShadow = !!quality().shadows; g.add(o); });
            lod.addLevel(g, dist);
        });
        return lod;
    }
    function bench(group, o) {
        group.add(strip('panchina', 'w', o.len, 3.9, o.seatMat, o.x, o.z, 15));
        if (!o.noWall) group.add(strip('parete', 'p', o.wallLen, 1.2, o.wallMat, o.wallX, o.z, 15));
    }

    // ---------------------------------------------------------------- laptop
    function laptop(screenMat) {
        const g = new THREE.Group(), q = quality().id === 'low' ? 'lo' : 'hi';
        const body = new THREE.Mesh(geometry('laptop', q, 'm'), metal());
        // schermo: il rettangolo del modello, con le coordinate per l'immagine
        const s = geometry('laptop', q, 's').clone(), P = s.attributes.position, uv = [];
        let y0 = Infinity, y1 = -Infinity;
        for (let i = 0; i < P.count; i++) { y0 = Math.min(y0, P.getY(i)); y1 = Math.max(y1, P.getY(i)); }
        for (let i = 0; i < P.count; i++) uv.push(P.getX(i) > 0 ? 1 : 0, P.getY(i) > (y0 + y1) / 2 ? 1 : 0);
        s.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        s.deleteAttribute('color');
        const screen = new THREE.Mesh(s, screenMat);
        g.add(body, screen);
        g.rotation.y = -Math.PI / 2;
        g.scale.setScalar(1.12);
        const root = new THREE.Group();
        root.name = 'laptop';
        root.add(g);
        root.screen = screen;
        return root;
    }

    // ---------------------------------------------------------------- vetri delle balaustre
    const runs = new WeakMap();
    const store = g => { if (!runs.has(g)) runs.set(g, { posts: [], rails: [], panes: [] }); return runs.get(g); };
    function post(S, x, z, nx, nz, h) { if (!S.posts.some(p => Math.hypot(p.x - x, p.z - z) < 0.3)) S.posts.push({ x, z, a: Math.atan2(-nz, nx), h }); }
    function glass(group, o) {
        const S = store(group), dx = o.x1 - o.x0, dz = o.z1 - o.z0, L = Math.hypot(dx, dz), n = Math.max(1, Math.round(L / POST_STEP));
        S.panes.push(o);
        S.rails.push({ x: (o.x0 + o.x1) / 2, z: (o.z0 + o.z1) / 2, a: Math.atan2(-o.nz, o.nx), len: L });
        for (let i = 0; i <= n; i++) post(S, o.x0 + dx * i / n, o.z0 + dz * i / n, o.nx, o.nz, o.h);
    }
    function arc(group, o) {
        const S = store(group), L = o.r * o.arc, n = Math.max(1, Math.round(L / POST_STEP)), c = Math.max(2, Math.round(L / 0.9));
        const at = a => [Math.sin(a), Math.cos(a)];
        for (let i = 0; i <= n; i++) { const [s, k] = at(o.from + o.arc * i / n); post(S, o.cx + s * o.r, o.cz + k * o.r, s, k, o.h); }
        for (let i = 0; i < c; i++) { const w = o.arc / c, [s, k] = at(o.from + w * (i + 0.5)), r = o.r * Math.cos(w / 4); S.rails.push({ x: o.cx + s * r, z: o.cz + k * r, a: Math.atan2(-k, s), len: 2 * o.r * Math.sin(w / 2) + 0.01 }); }
    }
    function flush(group) {
        const S = runs.get(group);
        if (!S) return;
        runs.delete(group);
        const up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), T = o => new THREE.Matrix4().compose(new THREE.Vector3(o.x, 0, o.z), q.setFromAxisAngle(up, o.a), new THREE.Vector3(1, 1, o.len || 1));
        [...new Set(S.posts.map(p => p.h))].forEach(h => scatter(group, S.posts.filter(p => p.h === h).map(T), 12, 11, l => [[geometry('vetro', l, 'm', h - BASE_H), metal()]], 'montanti_vetro'));
        scatter(group, S.rails.map(T), 40, 14, l => [[geometry('guida', l, 'm'), metal()]], 'guide_vetro');
        stats.posts = S.posts.length; stats.rails = S.rails.length; stats.panes = S.panes;      // panes: i tratti diritti col vetro (src/game/MatchMoments.js)
    }

    // ---------------------------------------------------------------- fari
    // misure del modello: ingombro (x, z) e quota del vetro acceso rispetto all'origine
    const LAMP = { faro_pannello: [1.15, 0.436, -0.328], faro_modulo: [0.4, 0.436, -0.328], faro_ufo: [0.496, 0.496, -0.211], faro_campana: [0.516, 0.516, -0.5], faro_proiettore: [0.576, 0.4, -0.048] };
    const isLens = m => m && m.isMeshBasicMaterial && !m.map && !m.transparent && (m.userData.fxBoost || (Math.max(m.color.r, m.color.g, m.color.b) > 0.82 && Math.min(m.color.r, m.color.g, m.color.b) > 0.55));
    const bounds = g => { if (!g.boundingBox) g.computeBoundingBox(); return g.boundingBox; };
    const copies = o => o.isInstancedMesh ? o.count : 1;
    const local = (o, i, m) => { o.updateMatrix(); return o.isInstancedMesh ? (o.getMatrixAt(i, m), m.premultiply(o.matrix)) : m.copy(o.matrix); };
    function lamps(group) {
        const found = [], bodies = [], out = [];
        group.updateMatrixWorld(true);
        group.traverse(o => {
            if (!o.isMesh || Array.isArray(o.material) || !o.geometry.attributes.position || o.geometry.attributes.position.count > 400) return;
            const s = bounds(o.geometry).getSize(new THREE.Vector3());
            const d = [s.x, s.y, s.z].sort((a, b) => a - b);
            if (d[1] < 0.14 || d[2] > 2) return;
            (isLens(o.material) ? found : bodies).push(o);
        });
        const A = new THREE.Matrix4(), B = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Vector3(), sum = {};
        found.forEach(lens => {
            const n = copies(lens), lb = bounds(lens.geometry), ls = lb.getSize(new THREE.Vector3()), lc = lb.getCenter(new THREE.Vector3());
            if (n > 1 || lens.isInstancedMesh) { p.setFromMatrixPosition(local(lens, 0, A)); if (p.y < 3.5) return; }
            else if (lens.getWorldPosition(p).y < 6) return;
            // corpo del faro: stesso gruppo, stesso numero, sempre alla stessa distanza dal vetro
            let body = null, best = 0.75;
            bodies.forEach(b => {
                if (b.parent !== lens.parent || copies(b) !== n) return;
                const bs = bounds(b.geometry).getSize(new THREE.Vector3()), foot = [bs.x, bs.y, bs.z].sort((x, y) => y - x);
                if (foot[1] < 0.6 * [ls.x, ls.y, ls.z].sort((x, y) => y - x)[1]) return;
                const dist = i => q.setFromMatrixPosition(local(b, i, B)).distanceTo(p.setFromMatrixPosition(local(lens, i, A)));
                const d = Math.max(dist(0), dist(n - 1));
                if (d < best) { best = d; body = b; }
            });
            if (!body) return;
            // verso della luce, nello spazio del vetro
            const inv = local(lens, 0, A).clone().invert(), rel = inv.multiply(local(body, 0, B)), bb = bounds(body.geometry).clone().applyMatrix4(rel), bc = bb.getCenter(new THREE.Vector3()), bs = bb.getSize(new THREE.Vector3());
            const ax = ['x', 'y', 'z'], sphere = lens.geometry.type === 'SphereGeometry';
            const thin = sphere ? 'y' : ax.reduce((a, b) => ls[b] < ls[a] ? b : a), dir = Math.sign(lc[thin] - bc[thin]) || -1;
            const flat = ax.filter(a => a !== thin), long = bs[flat[0]] >= bs[flat[1]] ? flat[0] : flat[1], short = long === flat[0] ? flat[1] : flat[0];
            const D = new THREE.Vector3(), X = new THREE.Vector3(); D[thin] = -dir; X[long] = 1;
            const G = body.geometry.parameters || {}, round = /Cylinder/.test(body.geometry.type), tilted = Math.abs(D.clone().transformDirection(local(lens, 0, A)).y) < 0.985;
            const ratio = bs[long] / bs[short];
            const kind = tilted ? 'faro_proiettore' : round ? (G.openEnded || G.radiusTop / G.radiusBottom < 0.72 || sphere ? 'faro_campana' : 'faro_ufo') : ratio > 1.7 ? 'faro_pannello' : 'faro_modulo';
            const [w, d, ly] = LAMP[kind], sx = bs[long] / w, sz = bs[short] / d, sy = Math.min(1.25, (sx + sz) / 2);
            const base = new THREE.Matrix4().makeBasis(X, D, new THREE.Vector3().crossVectors(X, D)).scale(new THREE.Vector3(sx, sy, sz)).multiply(new THREE.Matrix4().makeTranslation(0, -ly, 0));
            const c = lc.clone(); if (sphere) c.y = lb.max.y; else c[thin] = dir > 0 ? lb.max[thin] : lb.min[thin];
            base.premultiply(new THREE.Matrix4().makeTranslation(c.x, c.y, c.z));
            const host = n === 1 && !lens.isInstancedMesh ? lens.parent : null, target = host && host !== group ? host.parent : lens.parent;
            const key = kind + '|' + target.uuid + '|' + lens.material.uuid + '|' + (host ? 'm' : lens.uuid), S = sum[key] || (sum[key] = { kind, target, mat: lens.material, list: [] });
            for (let i = 0; i < n; i++) { const m = local(lens, i, new THREE.Matrix4()).multiply(base); if (host && host !== group) { host.updateMatrix(); m.premultiply(host.matrix); } S.list.push(m); }
            out.push([lens, body]);
        });
        out.forEach(l => l.forEach(o => { if (o.parent) o.parent.remove(o); }));
        Object.values(sum).forEach(S => scatter(S.target, S.list, 14, 11, l => [[geometry(S.kind, l, 'm'), metal()], [geometry(S.kind, l, 'l'), S.mat], [geometry(S.kind, l, 'o'), lensPlate()]], S.kind));
        stats.lamps = Object.values(sum).map(S => S.kind.slice(5) + ' ' + S.list.length);
    }

    const stats = {};
    window.HIL_FITTINGS = { GLASS_T, bench, laptop, glass, arc, flush, lamps, place, mesh, glowing, stats, geometry };
})();
