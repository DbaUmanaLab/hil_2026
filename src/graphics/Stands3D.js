// --- src/graphics/Stands3D.js ---
// Tribune e contorno dai modelli di Blender (src/graphics/Stands3DModel.js, tools/generate_stands3d.py): ringhiere, transenne, bordi dei
// gradoni, panche, stendardi, striscioni, reti, portoni. Ogni pezzo sta solo dove il palazzetto lo aveva già, col suo colore.
//   HIL_TERRACE.rail(group, tratti, materiale, { bars })      tratti come per mergeBeamGeometry: [da, a, spessore]. I verticali diventano montanti
//                                                             con la flangia, gli orizzontali in cima il corrimano, gli inclinati i corrimano delle scale;
//                                                             bars: false = senza tondini (correnti dove sono). Più colori: [[tratti, materiale], ...]
//   HIL_TERRACE.steps(group, { face, front, y, d, rise, n, v0, v1, aisles, w, yellow, lift })   bordi in alluminio e sporco negli angoli di n gradoni:
//                                                             face = verso in cui guarda il pubblico (0 = +x, come i tifosi), front = coordinata del primo
//                                                             (oppure rows: [[rientro, quota], ...]) spigolo, y = quota della prima pedata, v0..v1 = tratto; aisles = centri delle scalette larghe w
//   HIL_TERRACE.bench(group, { face, at, y, top, v0, v1, cuts, w, mat, depth })           panca: at = mezzeria, y = pedata, top = altezza del sedile sopra la pedata
//   HIL_TERRACE.edges(group, [[x, y, z, ux, uz, len], ...])   bordi in alluminio sciolti, per le tribune in curva
//   HIL_TERRACE.fence(group, x0, z0, x1, z1, materiale)       transenne in fila
//   HIL_TERRACE.gate(group, { x, y, z, ry, w, h, mat, kind }) portone sezionale; kind 'porta' = cornice e ferramenta attorno a una porta piana
//   HIL_TERRACE.dress(group)                                  dopo la costruzione: stoffa vera al posto dei teli piani (stendardi, bandiere, striscioni)
//                                                             e reti annodate che pendono dalla fune. mesh.userData.cloth: false = lascia com'è,
//                                                             { hook: true } = appeso al muro anche se ondeggia, { style: 'asta' | 'lacci' }
(function () {
    'use strict';
    const FIT = () => window.HIL_FITTINGS, UP = new THREE.Vector3(0, 1, 0), low = () => getActiveQualityPreset().id === 'low';
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const T = (x, y, z, ry, sx, sy, sz) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, ry || 0), V(sx || 1, sy || 1, sz || 1));
    const along = (a, b, extra) => {                        // pezzo lungo 1 m su X, steso fra due punti
        const d = b.clone().sub(a), len = d.length();
        return new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), d.normalize()), V(len + (extra || 0), 1, 1));
    };
    const yaw = (dx, dz) => Math.atan2(-dz, dx);

    // ---------------------------------------------------------------- ringhiere
    function rail(group, segs, mat, o = {}) {
        const sets = Array.isArray(segs[0]) && Array.isArray(segs[0][0]) ? segs : [[segs, mat]];
        const bags = sets.map(() => ({})), rest = sets.map(() => []), add = (s, piece, m) => (bags[s][piece] || (bags[s][piece] = [])).push(m);
        const posts = [], flat = [], slant = [];
        sets.forEach(([list], s) => list.forEach(g => {
            const [a, b] = g, dy = Math.abs(a.y - b.y), dh = Math.hypot(a.x - b.x, a.z - b.z);
            if (dh < 0.03) {
                if (dy < 0.25 || dy > 1.5) rest[s].push(g);
                else posts.push({ s, x: a.x, z: a.z, y0: Math.min(a.y, b.y), y1: Math.max(a.y, b.y) });
            } else (dy < 0.03 ? flat : slant).push({ s, a: a.clone(), b: b.clone(), len: dh });
        }));
        // corrimano: l'orizzontale su cui finiscono i montanti
        flat.forEach(f => {
            const ux = (f.b.x - f.a.x) / f.len, uz = (f.b.z - f.a.z) / f.len;
            f.ux = ux; f.uz = uz;
            f.on = posts.map(p => ({ p, t: (p.x - f.a.x) * ux + (p.z - f.a.z) * uz, off: Math.abs((p.x - f.a.x) * -uz + (p.z - f.a.z) * ux) })).filter(q => q.off < 0.13 && q.t > -0.12 && q.t < f.len + 0.12).sort((q, r) => q.t - r.t);
            f.top = f.on.length > 1 && f.on.filter(q => Math.abs(q.p.y1 - f.a.y) < 0.13).length > 1;
        });
        flat.filter(f => f.top).forEach(f => {
            const y = f.a.y, on = f.on.filter(q => Math.abs(q.p.y1 - y) < 0.13), ry = yaw(f.ux, f.uz);
            // dove il corrimano prosegue in un altro tratto (curve) il montante è un nodo, non un'estremità
            const goes = p => flat.some(g => g !== f && Math.min(g.a.distanceTo(p), g.b.distanceTo(p)) < 0.06), ja = goes(f.a), jb = goes(f.b);
            const at = t => V(f.a.x + f.ux * t, y, f.a.z + f.uz * t);
            let t0 = 0, t1 = f.len;
            on.forEach((q, i) => {
                const h = y - q.p.y0, first = !ja && i === 0 && q.t < 0.35, last = !jb && i === on.length - 1 && q.t > f.len - 0.35, had = q.p.used;
                q.p.used = true;
                const p = at(q.t);
                if (first) { add(q.p.s, 'ring_capo', T(p.x, q.p.y0, p.z, ry, 1, h, 1)); t0 = q.t + 0.25; }
                else if (last) { add(q.p.s, 'ring_capo', T(p.x, q.p.y0, p.z, ry + Math.PI, 1, h, 1)); t1 = q.t - 0.25; }
                else if (!had) add(q.p.s, 'ring_nodo', T(p.x, q.p.y0, p.z, ry, 1, h, 1));
                const nx = on[i + 1];
                if (nx && o.bars !== false) {
                    const w = nx.t - q.t, n = Math.max(1, Math.round(w / 2.1)), c = w / n;
                    if (w > 0.3) for (let k = 0; k < n; k++) { const m = at(q.t + c * (k + 0.5)); add(q.p.s, 'ring_campata', T(m.x, q.p.y0, m.z, ry, c / 2, h, 1)); }
                }
            });
            if (t1 > t0) add(f.s, 'ring_tubo', along(at(t0), at(t1)));
            f.base = Math.min(...on.map(q => q.p.y0));
        });
        // correnti intermedi: li sostituiscono i tondini; senza tondini restano dove sono
        flat.filter(f => !f.top).forEach(f => {
            const under = flat.find(g => g.top && g.base != null && f.a.y < g.a.y && f.a.y > g.base && Math.abs(f.ux * g.ux + f.uz * g.uz) > 0.99 && Math.abs((f.a.x - g.a.x) * -g.uz + (f.a.z - g.a.z) * g.ux) < 0.13 && g.len > f.len - 0.3);
            if (under && o.bars !== false) return;
            add(f.s, under || f.len > 60 ? 'ring_corr' : 'ring_tubo', along(f.a, f.b));
        });
        // corrimano delle scale: sostegni alle estremità e ogni paio di metri, piantati nel gradone
        slant.forEach(f => {
            add(f.s, 'ring_tubo', along(f.a, f.b, 0.03));
            const n = Math.max(1, Math.round(f.len / 1.9)), ry = yaw(f.b.x - f.a.x, f.b.z - f.a.z);
            if (o.legs === false) return;
            for (let i = 0; i <= n; i++) {
                const p = f.a.clone().lerp(f.b, i / n);
                if (posts.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 0.4 && q.y1 > p.y - 0.5 && q.y0 < p.y)) continue;
                add(f.s, 'ring_palo', T(p.x, p.y - 1.0, p.z, ry, 1, 1, 1));
            }
        });
        posts.filter(p => !p.used).forEach(p => add(p.s, 'ring_palo', T(p.x, p.y0, p.z, 0, 1, p.y1 - p.y0, 1)));
        sets.forEach(([, m], s) => {
            Object.keys(bags[s]).forEach(k => FIT().place(group, k, bags[s][k], { cell: k === 'ring_tubo' || k === 'ring_corr' ? 40 : 10, near: k === 'ring_campata' ? 14 : 11, mats: { k: m } }));
            if (rest[s].length) group.add(new THREE.Mesh(mergeBeamGeometry(rest[s]), m));
        });
    }
    function fence(group, x0, z0, x1, z1, mat) {
        const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 2.37)), c = L / n, ux = (x1 - x0) / L, uz = (z1 - z0) / L, list = [];
        for (let i = 0; i < n; i++) list.push(T(x0 + ux * c * (i + 0.5), 0, z0 + uz * c * (i + 0.5), yaw(ux, uz), c / 2.37));
        FIT().place(group, 'transenna', list, { cell: 10, near: 13, mats: { k: mat }, cast: true });
    }

    // ---------------------------------------------------------------- gradoni e panche
    // u = quanto si sale dal primo spigolo, v = lungo la fila. Pubblico verso +x: face 0; verso -z: face PI/2 (come HIL_STANDS.offer)
    const frame = face => {
        const fx = Math.round(Math.cos(face)), fz = Math.round(-Math.sin(face));
        return { ry: Math.atan2(fx, fz), at: (front, u, v) => fx ? [front - fx * u, v] : [v, front - fz * u] };
    };
    const spans = (v0, v1, cuts, w) => {
        const out = []; let a = v0;
        (cuts || []).slice().sort((p, q) => p - q).forEach(c => { if (c - w / 2 > a) out.push([a, c - w / 2]); a = Math.max(a, c + w / 2); });
        if (v1 > a + 0.05) out.push([a, v1]);
        return out;
    };
    let dirt = null;
    function grime() {
        if (dirt) return dirt;
        const c = document.createElement('canvas'); c.width = 128; c.height = 64;
        const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 64);
        g.addColorStop(0, 'rgba(18,15,12,0.62)'); g.addColorStop(0.35, 'rgba(18,15,12,0.26)'); g.addColorStop(1, 'rgba(18,15,12,0)');
        x.fillStyle = g; x.fillRect(0, 0, 128, 64);
        for (let i = 0; i < 70; i++) { x.fillStyle = 'rgba(18,15,12,' + (0.04 + Math.random() * 0.08) + ')'; const w = 3 + Math.random() * 14; x.fillRect(Math.random() * 128, 0, w, 4 + Math.random() * 30); }
        const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping;
        return (dirt = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    }
    function steps(group, o) {
        const F = frame(o.face || 0), edge = [], yellow = [], pos = [], uv = [], idx = [], w = o.w || 1.2;
        const quad = (a, b, c, d, len) => { const n = pos.length / 3; [a, b, c, d].forEach(p => pos.push(...p)); uv.push(0, 1, len / 2, 1, len / 2, 0, 0, 0); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); };
        const P = (u, v, y) => { const [x, z] = F.at(o.front, u, v); return [x, y, z]; };
        // il verso dei triangoli dipende dall'orientamento della tribuna
        const flip = (() => { const a = P(0, 0, 0), b = P(0, 1, 0), c = P(1, 0, 0); return ((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2])) < 0; })();
        const rows = o.rows || Array.from({ length: o.n }, (_, k) => [k * o.d, o.y + k * o.rise]);
        rows.forEach(([u, y], k) => {
            const up = rows[k + 1], dn = rows[k - 1];
            spans(o.v0, o.v1, o.yellow && o.aisles, w).forEach(([a, b]) => {
                const n = Math.max(1, Math.round((b - a) / 2)), c = (b - a) / n;
                for (let i = 0; i < n; i++) { const [x, z] = F.at(o.front, u, a + c * (i + 0.5)); edge.push(T(x, y, z, F.ry, c / 2)); }
            });
            if (o.yellow) o.aisles.forEach(a => { const [x, z] = F.at(o.front, u, a); yellow.push(T(x, y + (o.lift || 0), z, F.ry, w - 0.04)); });
            if (o.dirt !== false && !low()) {
                const L = o.v1 - o.v0, e = 0.004, A = flip ? o.v1 : o.v0, B = flip ? o.v0 : o.v1;
                if (up) quad(P(up[0] - e, B, y + e), P(up[0] - e, A, y + e), P(up[0] - 0.24, A, y + e), P(up[0] - 0.24, B, y + e), L);
                if (dn) quad(P(u - e, A, dn[1] + e), P(u - e, B, dn[1] + e), P(u - e, B, dn[1] + 0.17), P(u - e, A, dn[1] + 0.17), L);
            }
        });
        if (edge.length) FIT().place(group, 'paraspigolo', edge, { cell: 14, near: 12 });
        if (yellow.length) FIT().place(group, 'giallo', yellow, { cell: 14, near: 12 });
        if (idx.length) {
            const g = new THREE.BufferGeometry();
            g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
            g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
            g.setIndex(idx);
            const m = new THREE.Mesh(g, grime()); m.name = 'sporco'; m.renderOrder = 1; group.add(m);
        }
    }
    function bench(group, list) {                            // una panca o un elenco: quelle dello stesso materiale vanno insieme
        const sets = new Map(), legs = [];
        [].concat(list).forEach(o => {
            const F = frame(o.face || 0), dz = (o.depth || 0.4) / 0.4, planks = sets.get(o.mat) || sets.set(o.mat, []).get(o.mat);
            spans(o.v0, o.v1, o.cuts, o.w || 1.2).forEach(([a, b], s) => {
                const L = b - a, n = Math.max(1, Math.round(L / 2.4)), c = L / n, m = Math.max(2, Math.round(L / 1.4) + 1);
                for (let i = 0; i < n; i++) { const [x, z] = F.at(o.at, 0, a + c * (i + 0.5)); planks.push(T(x, o.y + o.top, z, F.ry + (i + s) % 2 * Math.PI, c / 2.4, 1, dz)); }
                if (o.legs !== false) for (let i = 0; i < m; i++) { const [x, z] = F.at(o.at, 0, a + 0.25 + (L - 0.5) * i / (m - 1)); legs.push(T(x, o.y, z, F.ry, 1, o.top - 0.036, dz)); }
            });
        });
        sets.forEach((planks, mat) => FIT().place(group, 'asse', planks, { cell: 14, near: 11, mats: { w: mat }, cast: true }));
        if (legs.length) FIT().place(group, 'staffa', legs, { cell: 14, near: 10 });
    }
    // bordi singoli, per le tribune in curva: [x, y, z, verso di salita x, z, lunghezza]
    const edges = (group, list) => FIT().place(group, 'paraspigolo', list.map(([x, y, z, ux, uz, len]) => T(x, y, z, Math.atan2(-ux, -uz), len / 2)), { cell: 14, near: 12 });

    // ---------------------------------------------------------------- portoni
    function gate(group, o) {
        if (o.kind === 'porta') { FIT().place(group, 'porta_ferr', [T(o.x, o.y || 0, o.z, o.ry, o.w / 0.95, o.h / 2.1)], { near: 14 }); return; }
        const big = o.w > 6, W = big ? 9 : 3.6, H = big ? 6.5 : 3.4;
        FIT().place(group, big ? 'portone_b' : 'portone_a', [T(o.x, o.y || 0, o.z, o.ry, o.w / W, o.h / H)], { near: 18, cast: true, mats: { k: o.mat } });
    }

    // ---------------------------------------------------------------- stoffa e reti
    let tape = null;
    const bolts = () => tape || (tape = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.1 }));
    // pezzi della ferramenta in una geometria sola
    function merged(list) {
        const pos = [], nor = [], col = [], idx = [], v = new THREE.Vector3(), nm = new THREE.Matrix3();
        list.forEach(([piece, m]) => {
            const g = FIT().geometry(piece, low() ? 'lo' : 'hi', 'm'); if (!g) return;
            const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, off = pos.length / 3; nm.getNormalMatrix(m);
            for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); col.push(C.getX(i), C.getY(i), C.getZ(i)); }
            for (const i of g.index.array) idx.push(i + off);
        });
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        g.setIndex(idx);
        return new THREE.Mesh(g, bolts());
    }
    const CLOTH = /(banner|pennant|flag|bandier|striscion|stendard|gonfalon|fan_|retired|curva|umberto|impalc)/i, SKIP = /(board|glass|led|screen|_net|flags_atlas|flags_vert|feather|curtain|carraresi|wall)/i, NET = /(netting|net_white|net_black|\/net)\.png/i;
    const file = m => { const t = m && m.map; if (!t) return ''; const i = t.image; return t.userData.path || (i && (i.currentSrc || i.src)) || ''; };
    const shaded = new Map(), shared = new Set();       // shared: materiali usati anche da altri oggetti, che non hanno l'ombra sui vertici
    let turn = 0;
    function cloth(mesh, pool, own) {
        const opt = mesh.userData.cloth || {}, g = mesh.geometry, p = g.parameters, w = p.width * mesh.scale.x, h = p.height * mesh.scale.y, name = file(mesh.material);
        const rod = opt.style ? opt.style === 'asta' : h > w * 0.95 || (/flag|bandier/i.test(name) && w < 4.6);
        const piece = rod ? 'telo_' + 'abc'[turn++ % 3] : w > 7 ? 'telo_lungo' : 'telo_largo', src = FIT().geometry(piece, low() ? 'lo' : 'hi', 'c');
        const c = src.clone(), out = rod ? 0.055 : 0, U = g.attributes.uv, P = c.attributes.position, uv = c.attributes.uv, N = c.attributes.normal;
        const deep = Math.min(1, 0.45 + (rod ? w : h) * 0.5);        // teli piccoli, pieghe più basse
        c.applyMatrix4(new THREE.Matrix4().makeScale(w, h, deep).setPosition(0, h / 2, out));
        for (let i = 0; i < uv.count; i++) {                         // stessa porzione d'immagine del telo piano (atlanti, ripetizioni)
            const a = uv.getX(i), b = 1 - uv.getY(i), k = (1 - a) * (1 - b), l = a * (1 - b), m = (1 - a) * b, n = a * b;
            uv.setXY(i, U.getX(0) * k + U.getX(1) * l + U.getX(2) * m + U.getX(3) * n, U.getY(0) * k + U.getY(1) * l + U.getY(2) * m + U.getY(3) * n);
        }
        // le pieghe si leggono anche con poca luce diretta: ombra leggera dai vertici
        const col = c.attributes.color;
        for (let i = 0; i < col.count; i++) { const s = Math.max(0.5, Math.min(1, 0.45 + 0.55 * N.getZ(i) + 0.55 * N.getX(i))); col.setXYZ(i, s, s, s); }
        const old = mesh.material;
        if (shared.has(old)) { if (!shaded.has(old)) { const m = old.clone(); m.userData = old.userData; m.vertexColors = true; shaded.set(old, m); } mesh.material = shaded.get(old); }
        else if (!old.vertexColors) { old.vertexColors = true; old.needsUpdate = true; }
        mesh.scale.set(1, 1, 1);
        mesh.geometry = c;
        // ferramenta, nello spazio del telo
        const kit = [], put = (n, m) => kit.push([n, m]), top = h / 2;
        if (rod) {
            const z = out + 0.012, e = w / 2 + 0.05;
            put('asta', T(0, top, z, 0, w + 0.12));
            put('pomolo', T(e, top, z)); put('pomolo', T(-e, top, z, Math.PI));
            if (opt.hook || (own && opt.hook !== false)) {
                const y = top + Math.min(0.24, 0.1 + w * 0.12);
                [-1, 1].forEach(s => put('fune', along(V(s * (w / 2 + 0.02), top + 0.008, z), V(0, y - 0.04, z - 0.005))));
                put('gancio', T(0, y, z - 0.115));
            }
        } else {
            const n = Math.max(2, Math.round(w / 1.25)), q = c.attributes.position, near = (x, y) => { let b = 1e9, r = 0; for (let i = 0; i < q.count; i++) { const d = Math.hypot(q.getX(i) - x, q.getY(i) - y); if (d < b) { b = d; r = q.getZ(i); } } return r; };
            for (let i = 0; i <= n; i++) { const x = (i / n - 0.5) * (w - 0.09), y = top - 0.045; put('occhiello', T(x, y, near(x, y) + 0.004)); }
            [-1, 1].forEach(s => { const x = s * (w / 2 - 0.045), y = -top + 0.045; put('occhiello', new THREE.Matrix4().makeRotationZ(Math.PI).setPosition(x, y, near(x, y) + 0.004)); });
        }
        if (own) { mesh.updateMatrix(); kit.forEach(k => { k[1].premultiply(mesh.matrix); pool.push(k); }); }
        else { const m = merged(kit); m.name = 'ferramenta'; mesh.add(m); }
    }
    let knot = null;
    function knotTexture() {                                        // una maglia: due fili ritorti che si annodano al centro
        if (knot) return knot;
        const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
        const x = c.getContext('2d'), w = 5.5;
        const cord = v => { for (let i = -4; i < S + 4; i += 4) { x.strokeStyle = (i / 4) % 2 ? '#ffffff' : '#b9b9b9'; x.lineWidth = w; x.beginPath(); if (v) { x.moveTo(S / 2 - 1, i); x.lineTo(S / 2 + 1, i + 5); } else { x.moveTo(i, S / 2 - 1); x.lineTo(i + 5, S / 2 + 1); } x.stroke(); } };
        cord(false); cord(true);
        x.fillStyle = '#d8d8d8'; x.beginPath(); x.ellipse(S / 2, S / 2, 8.5, 7, 0.7, 0, 7); x.fill();
        x.strokeStyle = '#8c8c8c'; x.lineWidth = 1.6; x.beginPath(); x.ellipse(S / 2, S / 2, 5.5, 3.2, -0.7, 0, 7); x.stroke();
        const im = x.getImageData(0, 0, S, S), d = im.data;         // il colore anche dove è trasparente: niente alone scuro sui fili
        for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 20) { d[i] = d[i + 1] = d[i + 2] = 225; }
        x.putImageData(im, 0, 0);
        knot = new THREE.CanvasTexture(c); knot.wrapS = knot.wrapT = THREE.RepeatWrapping; knot.anisotropy = getActiveQualityPreset().anisotropy;
        return knot;
    }
    // tinta dei fili nelle immagini di prima
    const TINT = { cittadella: 0x1f1f1f, angers: 0x222d22, arona: 0xebebe5, caen: 0x15151b, epernay: 0xeaeadf, metropolitano: 0xc2b697, metz: 0x111111, monleale: 0xe8e8e8, rubi: 0x1c1c22, sagunto: 0x16161c, valence: 0xf5f5f0, valladolid: 0x252b2b, novi: 0x101414 };
    const netMats = new Map();
    function net(mesh, pool, own) {
        const p = mesh.geometry.parameters, w = p.width, h = p.height, old = mesh.material, src = file(old);
        if (!netMats.has(old.uuid)) {
            const m = old.clone(), dir = (src.match(/textures\/([a-z_0-9]+)\//) || [])[1];
            m.map = knotTexture(); m.alphaTest = 0; m.opacity = Math.min(1, old.opacity * 1.12);
            m.color.multiply(new THREE.Color(TINT[dir] || 0xf2f2f2));
            netMats.set(old.uuid, m);
        }
        const q = new THREE.Quaternion(); mesh.getWorldQuaternion(q);
        const hang = Math.abs(V(0, 1, 0).applyQuaternion(q).y) > 0.9, nx = hang ? Math.max(4, Math.round(w / (low() ? 1 : 0.5))) : 1, ny = hang ? Math.max(3, Math.round(h / (low() ? 1.4 : 0.7))) : 1;
        const g = new THREE.PlaneGeometry(w, h, nx, ny), P = g.attributes.position, U = g.attributes.uv, bays = Math.max(1, Math.round(w / 4)), bay = w / bays;
        const drop = (x, t) => 0.085 * Math.abs(Math.sin(Math.PI * (x + w / 2) / bay)) * Math.pow(Math.max(0, t), 0.8) + 0.02 * Math.sin(x * 2.3) * (1 - t) * t;
        for (let i = 0; i < P.count; i++) {
            const x = P.getX(i), y = P.getY(i), t = (y + h / 2) / h;
            U.setXY(i, x / 0.12, y / 0.12);
            if (hang) { P.setY(i, y - drop(x, t)); P.setZ(i, 0.07 * Math.sin(Math.PI * t) * Math.sin(x * 1.3 + 0.6) + 0.018 * Math.sin(x * 3.1 + y * 2) * Math.sin(Math.PI * t)); }
        }
        g.computeVertexNormals();
        mesh.geometry = g; mesh.material = netMats.get(old.uuid);
        if (!hang) return;
        const kit = [], n = bays * (low() ? 2 : 6);
        for (let i = 0; i < n; i++) { const a = -w / 2 + w * i / n, b = a + w / n; kit.push(['fune_acciaio', along(V(a, h / 2 - drop(a, 1), 0), V(b, h / 2 - drop(b - 1e-6, 1), 0))]); }
        for (let i = 0; i <= bays; i++) kit.push(['tenditore', T(-w / 2 + bay * i, h / 2, 0)]);
        if (own) { mesh.updateMatrix(); kit.forEach(k => { k[1].premultiply(mesh.matrix); pool.push(k); }); }
        else { const m = merged(kit); m.name = 'fune'; mesh.add(m); }
    }
    function dress(group) {
        const found = [], pool = [], box = new THREE.Box3(); turn = 0; netMats.clear(); shaded.clear();
        group.updateMatrixWorld(true);
        group.traverse(o => {
            if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || !o.material.map || o.userData.cloth === false) return;
            const f = file(o.material), g = o.geometry, p = g.parameters;
            if (NET.test(f)) { if (g.type === 'PlaneGeometry' && g.attributes.uv.count === 4 && p.width > 1.5 && p.height > 1.2) found.push([net, o]); return; }
            if (g.type !== 'PlaneGeometry' || g.attributes.uv.count !== 4) return;
            const base = f.split('/').slice(-1)[0], dir = f.split('/').slice(-2)[0];
            if (!o.userData.cloth && (!(CLOTH.test(base) || /^(banners|flags)$/.test(dir)) || SKIP.test(base))) return;
            if (p.width < 0.6 || p.height < 0.5) return;
            const y = new THREE.Vector3(0, 1, 0).transformDirection(o.matrixWorld).y;
            if (box.setFromObject(o).min.y < 0.95 || Math.abs(y) < 0.6) return;     // targhe sulle balaustre, teli a soffitto
            found.push([cloth, o]);
        });
        const mine = new Set(found.filter(f => f[0] === cloth).map(f => f[1]));
        shared.clear();
        group.traverse(o => { if (o.material && !mine.has(o)) [].concat(o.material).forEach(m => shared.add(m)); });
        found.forEach(([fn, o]) => fn(o, pool, o.parent === group));
        if (pool.length) {                                          // a blocchi, per non disegnare tutta la ferramenta insieme
            const cells = {}, v = new THREE.Vector3();
            pool.forEach(k => { v.setFromMatrixPosition(k[1]); const c = Math.floor(v.x / 20) + ',' + Math.floor(v.z / 20); (cells[c] || (cells[c] = [])).push(k); });
            Object.values(cells).forEach(l => { const m = merged(l); m.name = 'ferramenta'; group.add(m); });
        }
        stats.cloth = found.filter(f => f[0] === cloth).map(f => file(f[1].material).split('/').slice(-1)[0]); stats.nets = found.length - stats.cloth.length;
    }

    const stats = {};
    window.HIL_TERRACE = { rail, fence, steps, edges, bench, gate, dress, knotTexture, stats };
})();
