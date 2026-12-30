// Porte antipanico dei palazzetti, dalla foto "model images/porta antipanico.png": telaio in alluminio, pannello cieco in
// basso, maniglione rosso con i bracci curvi, scrocchi e asta sul lato, e in alto il plexiglass semi opaco.
//
//   HIL_DOORS.add(group, { x, z, ry, y, w, h, color, frame, inside, sign, pool });
//     x, z sul filo della parete; ry: verso la sala, come per un PlaneGeometry; w: larghezza del vano (da 1,5 m due ante,
//     mai più larghe di 1,2 m); color: pannello; frame: telaio; inside: dà su un locale interno; sign, pool: false senza cartello, senza alone sul pavimento (gradoni)
//   HIL_DOORS.sync({ day, sun, linear })     da applyTimeOfDay: costruisce le porte nuove e mette la luce del momento
//
// Luce: il plexiglass è smerigliato, il sole ci passa diffuso, senza chiazze nette. Di giorno il vetro è chiaro (di più e più
// caldo dal lato del sole) e davanti alla porta c'è un alone tenue sul pavimento; di sera il vetro è scuro. Per questo non è una
// "sunWindow" di index.html: non buca il guscio d'ombra e non sposta il lato del sole.
(function () {
    'use strict';
    if (typeof THREE === 'undefined') return;
    const MAX_LEAF = 1.2, GAP = 0.004;
    let pending = [], live = [], placed = [], owner = null;

    // ---------- geometria: triangoli raccolti per materiale
    const bag = () => ({ pos: [], nrm: [], uv: [], col: [] });
    const m4 = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new THREE.Vector3(), c3 = new THREE.Color();
    function put(b, geo, M, color) {
        const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
        nm.getNormalMatrix(M); c3.set(color == null ? 0xffffff : color);
        for (let i = 0; i < P.count; i++) {
            v.fromBufferAttribute(P, i).applyMatrix4(M); b.pos.push(v.x, v.y, v.z);
            v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); b.nrm.push(v.x, v.y, v.z);
            b.uv.push(U.getX(i), U.getY(i)); b.col.push(c3.r, c3.g, c3.b);
        }
    }
    function mesh(b, mat) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nrm, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
        const m = new THREE.Mesh(g, mat); m.name = 'panic_door'; m.receiveShadow = true; return m;
    }
    // profilo visto da davanti, con gli spigoli smussati (il retro è nel muro)
    const barCache = {};
    function bar(w, h, d, ch) {
        const key = [w, h, d, ch].map(n => n.toFixed(4)).join();
        if (barCache[key]) return barCache[key];
        const X = w / 2, Y = h / 2, x = X - ch, y = Y - ch, e = d - ch, pos = [], uv = [];
        const quad = (...q) => [0, 1, 2, 0, 2, 3].forEach(i => { pos.push(...q[i]); uv.push(q[i][0] / w + 0.5, q[i][1] / h + 0.5); });
        quad([-x, -y, d], [x, -y, d], [x, y, d], [-x, y, d]);
        quad([-X, -Y, e], [X, -Y, e], [x, -y, d], [-x, -y, d]); quad([X, Y, e], [-X, Y, e], [-x, y, d], [x, y, d]);
        quad([X, -Y, e], [X, Y, e], [x, y, d], [x, -y, d]); quad([-X, Y, e], [-X, -Y, e], [-x, -y, d], [-x, y, d]);
        quad([-X, -Y, 0], [X, -Y, 0], [X, -Y, e], [-X, -Y, e]); quad([X, Y, 0], [-X, Y, 0], [-X, Y, e], [X, Y, e]);
        quad([X, -Y, 0], [X, Y, 0], [X, Y, e], [X, -Y, e]); quad([-X, Y, 0], [-X, -Y, 0], [-X, -Y, e], [-X, Y, e]);
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
        return (barCache[key] = g);
    }
    const tube = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true);
    const elbow = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.05, 0), new THREE.Vector3(0, 0, 0.055), new THREE.Vector3(0.075, 0, 0.055)), 8, 0.015, 8);

    // ---------- texture disegnate qui
    const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace; return t; };
    let T = null;
    const textures = () => T || (T = {
        // fuori, sfocato dal plexiglass smerigliato: cielo, una fascia di verde, il chiaro del piazzale
        glass: canvas(64, 128, (g, w, h) => {
            const s = g.createLinearGradient(0, 0, 0, h);
            [[0, '#ffffff'], [0.5, '#f4f7f8'], [0.66, '#d3e0d6'], [0.82, '#c9d8cd'], [0.93, '#e9eceb'], [1, '#dfe3e3']].forEach(([k, c]) => s.addColorStop(k, c));
            g.fillStyle = s; g.fillRect(0, 0, w, h);
            [[14, 70, 26, 'rgba(236,214,170,.45)'], [50, 60, 24, 'rgba(255,255,255,.7)'], [40, 100, 20, 'rgba(150,185,165,.4)']].forEach(([x, y, r, c]) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); });
        }),
        // doghe verticali del pannello
        panel: canvas(256, 64, (g, w, h) => {
            g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
            for (let i = 1; i < 10; i++) { const x = Math.round(i * w / 10); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x, 0, 2, h); g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(x - 3, 0, 3, h); }
        }),
        sign: canvas(256, 128, (g, w, h) => {
            g.fillStyle = '#0b8f4d'; g.fillRect(0, 0, w, h); g.fillStyle = '#f4fff8'; g.fillRect(150, 18, 70, 96); g.fillStyle = '#0b8f4d'; g.fillRect(160, 28, 50, 86);
            g.strokeStyle = g.fillStyle = '#f4fff8'; g.lineWidth = 11; g.lineCap = g.lineJoin = 'round';
            g.beginPath(); g.arc(126, 28, 10, 0, 7); g.fill();
            const line = (...p) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
            line([112, 46], [98, 74]); line([112, 48], [136, 56], [148, 46]); line([110, 48], [88, 48], [76, 62]); line([98, 74], [120, 86], [114, 110]); line([98, 74], [84, 92], [58, 94]);
        }),
        // alone sul pavimento: nasce alla soglia e si perde verso la sala
        pool: canvas(64, 64, (g, w, h) => {
            const im = g.createImageData(w, h);
            for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
                const a = Math.pow(Math.sin(Math.PI * (x + 0.5) / w), 1.6), k = 1 - y / h, f = 255 * a * Math.pow(1 - k, 1.7) * Math.min(1, k * 8 + 0.35);
                im.data.set([f, f, f, 255], (y * w + x) * 4);
            }
            g.putImageData(im, 0, 0);
        })
    });

    // ---------- una porta, in coordinate sue: pavimento y = 0, parete z = 0, sala verso +z
    function build(o, B) {
        const n = o.w >= 1.5 ? 2 : 1, F = 0.055, H = o.h, leaf = Math.min(MAX_LEAF, (o.w - 2 * F) / n), W = leaf * n + 2 * F;
        const base = new THREE.Matrix4().makeRotationY(o.ry).setPosition(o.x, o.y, o.z);
        const at = (x, y, z = 0) => new THREE.Matrix4().makeTranslation(x, y, z).premultiply(base);
        const metal = (w, h, d, x, y, z, ch = 0.006, c) => put(B.metal, bar(w, h, d, ch), at(x, y, z), c == null ? o.frame : c);
        // telaio fisso e soglia
        metal(F, H, 0.09, -W / 2 + F / 2, H / 2); metal(F, H, 0.09, W / 2 - F / 2, H / 2); metal(W - 2 * F, F, 0.09, 0, H - F / 2);
        metal(W - 2 * F, 0.012, 0.1, 0, 0.006, 0, 0.004, 0x5b5f62);
        for (let i = 0; i < n; i++) {
            const cx = (i - (n - 1) / 2) * leaf, w = leaf - 2 * GAP, h = H - F - 0.02, y0 = 0.014, S = 0.075, D = 0.06, side = n === 2 ? (i ? -1 : 1) : -1;
            const mid = y0 + h * 0.5, iw = w - 2 * S;
            put(B.dark, bar(leaf, h + 0.01, 0.012, 0.001), at(cx, y0 + h / 2), 0x101213);            // fessure fra anta e telaio
            metal(S, h, D, cx - w / 2 + S / 2, y0 + h / 2); metal(S, h, D, cx + w / 2 - S / 2, y0 + h / 2);
            metal(iw, S, D, cx, y0 + h - S / 2, 0); metal(iw, 0.1, D, cx, mid, 0); metal(iw, 0.14, D, cx, y0 + 0.07, 0);
            // pannello cieco e plexiglass, ognuno con la sua guarnizione scura
            const p0 = y0 + 0.14, p1 = mid - 0.05, g0 = mid + 0.05, g1 = y0 + h - S;
            put(B.dark, bar(iw, p1 - p0, 0.03, 0.001), at(cx, (p0 + p1) / 2), 0x15171a); put(B.dark, bar(iw, g1 - g0, 0.026, 0.001), at(cx, (g0 + g1) / 2), 0x2a2d30);
            put(B.panel, bar(iw - 0.016, p1 - p0 - 0.016, 0.036, 0.003), at(cx, (p0 + p1) / 2), o.color);
            put(B.glass, bar(iw - 0.014, g1 - g0 - 0.014, 0.031, 0.002), at(cx, (g0 + g1) / 2));
            // maniglione: tubo rosso, bracci curvi, scatole; sul lato di chiusura l'asta con gli scrocchi in alto e in basso
            const by = y0 + h * 0.42, L = w - 0.24, hw = 0xb9bcbd;
            put(B.red, tube, at(cx, by, D + 0.055).multiply(m4.makeRotationZ(Math.PI / 2)).multiply(new THREE.Matrix4().makeScale(0.017, L, 0.017)));
            [-1, 1].forEach(s => {
                put(B.metal, elbow, at(cx + s * (w / 2 - 0.05), by, D).multiply(new THREE.Matrix4().makeRotationY(s > 0 ? Math.PI : 0)).multiply(new THREE.Matrix4().makeScale(1, 1, s > 0 ? -1 : 1)), hw);
                metal(0.05, 0.15, 0.045, cx + s * (w / 2 - 0.04), by + 0.05, D, 0.014, hw);
            });
            const rx = cx + side * (w / 2 - 0.036);
            metal(0.016, h - 0.3, 0.018, rx, y0 + h / 2, D, 0.005, hw);
            metal(0.046, 0.12, 0.04, rx, y0 + h - 0.24, D, 0.013, hw); metal(0.046, 0.12, 0.04, rx, y0 + 0.2, D, 0.013, hw);
        }
        if (o.sign) { metal(0.5, 0.26, 0.05, 0, H + 0.24, 0, 0.006, 0x3a3f42); put(B.sign, bar(0.47, 0.235, 0.004, 0.001), at(0, H + 0.24, 0.05)); }
        if (o.inside || !o.pool) return;
        // alone sul pavimento, che si allarga verso la sala
        const len = 4.2, g = new THREE.PlaneGeometry(1, 1, 6, 8), P = g.attributes.position;
        for (let i = 0; i < P.count; i++) { const k = 0.5 - P.getY(i); P.setXYZ(i, P.getX(i) * (W * 1.1 + k * 2.4), 0.028, 0.06 + k * len); }
        put(B.pool, g, base);
    }

    const solids = {};
    const solid = (k, o) => solids[k] || (solids[k] = new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true }, o)));
    function flush() {
        const byGroup = new Map();
        pending.forEach(([g, o]) => { if (!byGroup.has(g)) byGroup.set(g, []); byGroup.get(g).push(o); });
        pending = [];
        const t = textures();
        byGroup.forEach((doors, group) => {
            const all = { metal: bag(), dark: bag(), panel: bag(), red: bag(), sign: bag() }, sides = {};
            doors.forEach(o => {
                // vetro e alone hanno un materiale per lato del palazzetto: la luce dipende da dove sta il sole
                const nx = -Math.sin(o.ry), nz = -Math.cos(o.ry), key = o.inside ? 'in' : [Math.round(nx * 2), Math.round(nz * 2)].join();
                const s = sides[key] || (sides[key] = { out: o.inside ? null : [nx, nz], glass: bag(), pool: bag() });
                build(o, Object.assign({ glass: s.glass, pool: s.pool }, all));
            });
            const put3 = (b, m) => { if (!b.pos.length) return null; const q = mesh(b, m); group.add(q); return q; };
            put3(all.metal, solid('metal', { roughness: 0.42, metalness: 0.35 })); put3(all.dark, solid('dark', { roughness: 0.8 }));
            put3(all.panel, solid('panel', { roughness: 0.55, metalness: 0.1, map: t.panel })); put3(all.red, solid('red', { roughness: 0.35, color: 0xb3121c }));
            put3(all.sign, solids.sign || (solids.sign = new THREE.MeshBasicMaterial({ map: t.sign, color: 0xe2e2e2 })));
            Object.values(sides).forEach(s => {
                const gm = new THREE.MeshStandardMaterial({ map: t.glass, emissiveMap: t.glass, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.38 });
                const pm = s.out && new THREE.MeshBasicMaterial({ map: t.pool, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
                const glass = put3(s.glass, gm), pool = pm && put3(s.pool, pm);
                if (pool) { pool.userData.arenaOutside = true; pool.renderOrder = 2; pool.visible = false; }      // gli aloni dei fari si spengono di giorno, questo fa il contrario
                live.push({ out: s.out, glass, pool });
            });
        });
    }

    window.HIL_DOORS = {
        add(group, o) {
            if (group !== owner) { owner = group; pending = []; live = []; placed = []; }          // palazzetto nuovo
            placed.push(o = Object.assign({ y: 0, ry: 0, w: 2.2, h: 2.2, color: 0xb9b6a4, frame: 0xc3c6c4, inside: false, sign: true, pool: true }, o));
            pending.push([group, o]);
        },
        get doors() { return placed; },             // le porte del palazzetto aperto
        sync({ day, sun, linear }) {
            if (pending.length) flush();
            const L = Math.hypot(sun ? sun[0] : 1, sun ? sun[2] : 0) || 1;
            live.forEach(d => {
                const k = day && d.out && sun ? Math.max(0, (d.out[0] * sun[0] + d.out[1] * sun[2]) / L) : 0, m = d.glass.material;      // 1 = il sole ci batte sopra
                if (!d.out) { m.color.setHex(0x8f9290); m.emissive.setHex(0xfff0d8); m.emissiveIntensity = 0.12; return; }
                m.color.setHex(day ? 0x8f979b : 0x39434f);
                m.emissive.setHex(k > 0.3 ? 0xfff3dc : 0xeaf2fb); m.emissiveIntensity = day ? (0.42 + 0.3 * k) * (linear ? 1 : 0.85) : 0.012;
                if (!d.pool) return;
                d.pool.visible = !!day;
                d.pool.material.color.setHex(k > 0.3 ? 0xffe9c8 : 0xdce8f6).multiplyScalar((0.34 + 0.34 * k) * (linear ? 1 : 0.8));
            });
        }
    };
})();
