// --- src/graphics/Roof3D.js ---
// Coperture e impianti dei palazzetti: pezzi di src/graphics/Roof3DModel.js (tools/generate_roof3d.py).
//   HIL_ROOF.members(aste, tipo, lod)             geometria unica di aste [da, a, lato, tipo]: ca_angolari, ca_angolare, ca_scatolare, ca_tubo
//   HIL_ROOF.trusses(group, aste, nodi, z, o)     capriate uguali, una per z: da vicino profilati, fazzoletti e bulloni ([x, y, giro, scala, z]), da lontano le aste semplici
//   HIL_ROOF.duct(group, o)                       condotto da un punto all'altro: { piece, x0, z0, x1, z1, y, r, mat, top, out, every, drop, caps }
//   HIL_ROOF.services(group, o)                   canaline (trays) e tubi antincendio (pipes) lungo la sala, alle x date, appesi a y
//   HIL_ROOF.fabric(materiale, o)                 telo: saldature fra i ferzi ogni `pan` metri e grinze vicino agli archi (uno ogni `bay` metri);
//                                                 scale: metri per unità delle coordinate dell'immagine, off: posizione del primo arco
(function () {
    'use strict';
    const FIT = () => window.HIL_FITTINGS, low = () => getActiveQualityPreset().id === 'low';
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    function merge(list) {                       // [[geometria, matrice], ...]
        const pos = [], nor = [], col = [], idx = [], v = new THREE.Vector3(), nm = new THREE.Matrix3();
        list.forEach(([g, m]) => {
            const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, off = pos.length / 3;
            nm.getNormalMatrix(m);
            for (let i = 0; i < p.count; i++) {
                v.fromBufferAttribute(p, i).applyMatrix4(m); pos.push(v.x, v.y, v.z);
                v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
                col.push(c.getX(i), c.getY(i), c.getZ(i));
            }
            for (const i of g.index.array) idx.push(i + off);
        });
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        g.setIndex(idx);
        return g;
    }
    function lay([a, b, t]) {                    // asta di lunghezza 1 lungo X -> da a verso b, con il dorso in alto
        const X = b.clone().sub(a), L = X.length(); X.divideScalar(L);
        const ref = Math.abs(X.y) > 0.98 ? V(1, 0, 0) : V(0, 1, 0), Z = X.clone().cross(ref).normalize(), Y = Z.clone().cross(X);
        return new THREE.Matrix4().makeBasis(X, Y, Z).scale(V(L, t, t)).setPosition(a.clone().add(b).multiplyScalar(0.5));
    }
    const members = (beams, kind, lod) => merge(beams.filter(b => b[0].distanceTo(b[1]) > 1e-3).map(b => [FIT().geometry(b[3] || kind || 'ca_scatolare', lod, 'k'), lay(b)]));
    const tint = (m, extra) => { const k = m.clone(); k.vertexColors = true; k.side = THREE.DoubleSide; return Object.assign(k, extra || {}); };
    const bolts = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.3, side: THREE.DoubleSide });
    function trusses(group, beams, nodes, zs, o) {
        const mat = tint(o.mat), far = mergeBeamGeometry(beams.map(b => [b[0], b[1], b[2]])), box = new THREE.Box3().setFromBufferAttribute(far.attributes.position), c = box.getCenter(new THREE.Vector3());
        const at = [new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z)], back = ([a, b, t, k]) => [a.clone().sub(c), b.clone().sub(c), t, k];
        far.applyMatrix4(at[0]);
        let near = null, bolt = null;
        if (!low()) {
            const plates = nodes.map(([x, y, turn, s, z]) => new THREE.Matrix4().makeRotationZ(turn || 0).scale(V(s || 1, s || 1, 1)).setPosition(x - c.x, y - c.y, (z || 0) - c.z));
            const F = FIT().geometry('ca_fazzoletto', 'hi', 'k'), B = FIT().geometry('ca_fazzoletto', 'hi', 'm');
            near = merge(beams.map(back).filter(b => b[0].distanceTo(b[1]) > 1e-3).map(b => [FIT().geometry(b[3] || o.kind, 'hi', 'k'), lay(b)]).concat(plates.map(m => [F, m])));
            bolt = merge(plates.map(m => [B, m]));
        }
        const bm = bolts();
        zs.forEach(z => {
            const lod = new THREE.LOD(); lod.position.set(c.x, c.y, c.z + z);
            const f = new THREE.Mesh(far, o.mat);
            if (near) { const g = new THREE.Group(); g.add(new THREE.Mesh(near, mat), new THREE.Mesh(bolt, bm)); lod.addLevel(g, 0); lod.addLevel(f, o.near || 24); } else lod.addLevel(f, 0);
            group.add(lod);
        });
    }
    const STEP = { co_tondo: 1.5, co_rett: 1.5, co_tessuto: 2.5 };
    function duct(group, o) {
        const dx = o.x1 - o.x0, dz = o.z1 - o.z0, L = Math.hypot(dx, dz), ry = Math.atan2(-dz, dx), step = STEP[o.piece], n = Math.max(1, Math.round(L / step)), k = L / (n * step), r = o.r || 1;
        const mat = tint(o.mat), mats = { k: mat, m: bolts() }, at = (t, y, sx, sy, sz, turn) => new THREE.Matrix4().makeRotationY(ry + (turn || 0)).scale(V(sx, sy, sz)).setPosition(o.x0 + dx * t, y, o.z0 + dz * t);
        const put = (p, list, near) => list.length && FIT().place(group, p, list, { cell: 14, near: near || 13, mats });
        put(o.piece, Array.from({ length: n }, (_, i) => at((i + 0.5) / n, o.y, k, r, r)));
        if (o.top) {                              // collare e tirante fino alla copertura
            const hang = [], rod = [], m = Math.max(1, Math.round(L / (o.hang || 3)));
            for (let i = 0; i < m; i++) {
                const t = (i + 0.5) / m, y1 = typeof o.top === 'function' ? o.top(o.x0 + dx * t, o.z0 + dz * t) : o.top, y0 = o.y + r * 1.12;
                if (y1 - y0 < 0.05) continue;
                hang.push(at(t, o.y, 1, r, r)); rod.push(at(t, y0, 1, y1 - y0, 1));
            }
            if (o.piece !== 'co_rett') put('co_pendino', hang);
            put('co_tirante', rod);
        }
        if (o.out) {
            const m = Math.max(1, Math.round(L / (o.every || 6))), list = [];
            for (let i = 0; i < m; i++) list.push(at((i + 0.5) / m, o.y - (o.out === 'co_diffusore' ? r * 0.94 : 0), 1, 1, 1));
            put(o.out, list);
        }
        if (o.caps) put('co_tappo', [at(1, o.y, r, r, r), at(0, o.y, r, r, r, Math.PI)]);
    }
    function services(group, o) {
        const line = (xs, step, y) => xs.flatMap(x => { const n = Math.round((o.z1 - o.z0) / step), k = (o.z1 - o.z0) / (n * step); return Array.from({ length: n }, (_, i) => new THREE.Matrix4().makeRotationY(Math.PI / 2).scale(V(k, 1, 1)).setPosition(x, y, o.z0 + (i + 0.5) * step * k)); });
        const mats = { m: bolts() };
        if (o.trays) FIT().place(group, 'im_canalina', line(o.trays, 2, o.y - 0.55), { cell: 14, near: 12, mats });
        if (o.pipes) FIT().place(group, 'im_antincendio', line(o.pipes, 3, o.y - 0.42), { cell: 14, near: 12, mats });
    }
    const f = x => Number(x).toFixed(4);
    function fabric(m, o) {
        const s = o.scale || [1, 1], force = o.force != null ? o.force : 1;
        m.onBeforeCompile = sh => {
            sh.uniforms.hwStains = { value: window.HIL_WALLS.stains() };
            sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D hwStains;
vec3 telaBump(vec3 P, vec3 N, float h, float face){ vec3 X = dFdx(P), Y = dFdy(P), R1 = cross(Y, N), R2 = cross(N, X); float D = dot(X, R1) * face; vec3 g = sign(D) * (dFdx(h) * R1 + dFdy(h) * R2); return normalize(abs(D) * N - g); }`)
                .replace('#include <map_fragment>', `#include <map_fragment>
    float telaH = 0.0, telaS = 1.0;
    {
        vec2 q = vMapUv * vec2(${f(s[0])}, ${f(s[1])}); float px = max(fwidth(q.x), fwidth(q.y));
        float w = 0.0;
        ${o.bay ? `float d = abs(fract((q.x - ${f(o.off || 0)}) / ${f(o.bay)} + 0.5) - 0.5) * ${f(o.bay)};
        float g1 = texture2D(hwStains, vec2(q.y * 0.075, q.x * 0.02)).b - 0.5, g2 = texture2D(hwStains, vec2(q.y * 0.031 + 0.4, q.x * 0.013)).b - 0.5;
        w = (exp(-d * 1.1) * g1 * 1.1 + exp(-d * 0.45) * g2 * 1.2) * (1.0 - smoothstep(0.12, 0.5, px));` : ''}
        float e = abs(fract(q.x / ${f(o.pan || 2.5)} + 0.5) - 0.5) * ${f(o.pan || 2.5)}, a = max(px, 0.004);
        float band = 1.0 - smoothstep(0.035, 0.035 + a, e), edge = band * smoothstep(0.022 - a, 0.022, e), vis = min(1.0, 0.05 / a);
        vec3 st = texture2D(hwStains, q / 16.0).rgb;
        telaH = ${f(0.05 * force)} * w + 0.002 * band * vis;
        telaS = 1.0 + ${f(0.42 * force)} * w - 0.14 * band * vis - 0.16 * edge * vis + 0.07 * (st.r - 0.5) - 0.05 * smoothstep(0.7, 0.95, st.b);
        diffuseColor.rgb *= telaS;
    }`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    normal = telaBump(-vViewPosition, normal, telaH, gl_FrontFacing ? 1.0 : -1.0);`)
                .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n    totalEmissiveRadiance *= telaS;');
        };
        const key = 'telo' + JSON.stringify(o);
        m.customProgramCacheKey = () => key;
        return m;
    }
    window.HIL_ROOF = { members, trusses, duct, services, fabric, tint, bolts };
})();
