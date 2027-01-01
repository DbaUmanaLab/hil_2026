// --- src/graphics/Walls3D.js ---
// Pareti e pavimenti dei palazzetti: moduli di src/graphics/Walls3DModel.js (tools/generate_walls3d.py) e superfici con l'usura.
//   HIL_WALLS.skin(materiale, { size, wear, joints, drip, sheets })     texture in metri dalla posizione nel palazzetto (continua da un
//                                                 modulo all'altro) e segni d'uso: macchie larghe, sporco vicino a terra, colature
//   HIL_WALLS.plaster(colore)                     intonaco tinteggiato
//   HIL_WALLS.osb(colore)                         truciolare: ogni pannello ha le sue scaglie e la sua tinta
//   HIL_WALLS.floor(colore, ruvidezza)            pavimento attorno alla pista: cemento con i tagli dei giunti, o resina se è colorato
//   HIL_WALLS.run(group, pezzo, { x0, z0, x1, z1, y, step, sy, rows, color, metal, rough, mat, near })     moduli in fila da un punto
//                                                 all'altro; la sala è a sinistra di chi va dal primo al secondo
(function () {
    'use strict';
    const f = x => Number(x).toFixed(4);
    const COMMON = `
varying vec3 vHw; varying vec3 vHwN; varying vec2 vHwS;`;
    // macchie in un'immagine sola che si ripete ogni 16 m: r larghe, g fini, b colature
    let stains = null;
    function stainMap() {
        if (stains) return stains;
        const N = 256, px = new Uint8Array(N * N * 4);
        let seed = 4177; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
        const noise = (cx, cy) => {
            const g = Float32Array.from({ length: cx * cy }, r), e = q => q * q * (3 - 2 * q);
            return (x, y) => {
                const u = x / N * cx, v = y / N * cy, i = Math.floor(u), j = Math.floor(v), a = e(u - i), b = e(v - j), at = (m, n) => g[(n % cy) * cx + m % cx];
                return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
            };
        };
        const big = noise(7, 7), mid = noise(21, 21), fine = noise(80, 80), drip = noise(42, 3);
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
            const k = (y * N + x) * 4;
            px[k] = 255 * (big(x, y) * 0.6 + mid(x, y) * 0.4); px[k + 1] = 255 * fine(x, y); px[k + 2] = 255 * drip(x, y); px[k + 3] = 255;
        }
        stains = new THREE.DataTexture(px, N, N);
        stains.wrapS = stains.wrapT = THREE.RepeatWrapping; stains.magFilter = THREE.LinearFilter; stains.minFilter = THREE.LinearMipmapLinearFilter;
        stains.generateMipmaps = true; stains.anisotropy = 4; stains.needsUpdate = true;
        return stains;
    }
    const NOISE = `
uniform sampler2D hwStains;
float hwH(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float hwJ(float x, float s, float w){ float d = abs(fract(x / s + 0.5) - 0.5) * s, a = fwidth(x) * 0.75; return (1.0 - smoothstep(w, w + a, d)) * min(1.0, w / a * 1.6); }`;
    function skin(m, o = {}) {
        const wear = o.wear != null ? o.wear : 1, size = o.size || 3;
        m.onBeforeCompile = s => {
            s.uniforms.hwStains = { value: stainMap() };
            s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + COMMON).replace('#include <uv_vertex>', `#include <uv_vertex>
    {
        vec4 hw = vec4(position, 1.0); vec3 hn = normal; vHwS = vec2(0.0);
        #ifdef USE_INSTANCING
            hw = instanceMatrix * hw; hn = mat3(instanceMatrix) * hn;
        #endif
        hw = modelMatrix * hw; hn = normalize(mat3(modelMatrix) * hn); vHw = hw.xyz; vHwN = hn;
        vec3 ha = abs(hn);
        vec2 hu = ha.y > 0.75 ? hw.xz : (ha.x > ha.z ? hw.zy : hw.xy);
        #if defined(USE_INSTANCING) && ${o.sheets ? 1 : 0}
            vec3 ho = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
            vHwS = fract(vec2(dot(ho, vec3(0.731, 3.17, 0.913)), dot(ho, vec3(1.37, 1.91, 0.577))) * 3.7);
            hu += vHwS * ${f(size)};
        #endif
        hu /= ${f(size)};
        #ifdef USE_MAP
            vMapUv = ${o.turn ? 'hu.yx' : 'hu'};
        #endif
        #ifdef USE_NORMALMAP
            vNormalMapUv = ${o.turn ? 'hu.yx' : 'hu'};
        #endif
        #ifdef USE_ROUGHNESSMAP
            vRoughnessMapUv = ${o.turn ? 'hu.yx' : 'hu'};
        #endif
    }`);
            const floor = !!o.floor;
            s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + COMMON + NOISE).replace('#include <map_fragment>', `#include <map_fragment>
    float hwDirt = 0.0, hwCut = 0.0;
    {
        vec2 p = ${floor ? 'vHw.xz' : '(abs(vHwN.x) > abs(vHwN.z) ? vHw.zy : vHw.xy)'};
        vec3 st = texture2D(hwStains, p / 16.0).rgb; float big = st.r, fine = st.g;
        ${floor ? `
        hwDirt = smoothstep(0.50, 0.85, big) * (0.45 + 0.55 * fine);
        ${o.joints ? `hwCut = max(hwJ(p.x, ${f(o.joints)}, 0.006), hwJ(p.y, ${f(o.joints)}, 0.006));
        vec2 slab = floor(p / ${f(o.joints)} + 0.5); diffuseColor.rgb *= 0.96 + 0.08 * hwH(slab + 0.5);
        hwDirt += 0.35 * max(hwJ(p.x, ${f(o.joints)}, 0.05), hwJ(p.y, ${f(o.joints)}, 0.05)) * fine;` : ''}
        ` : `
        hwDirt = smoothstep(0.55, 0.95, big) * 0.3 + (1.0 - smoothstep(0.05, 0.9, p.y + 0.35 * fine)) * (0.35 + 0.5 * fine);
        ${o.drip ? 'hwDirt += smoothstep(0.66, 0.98, st.b * 0.8 + 0.2 * fine) * 0.3;' : ''}
        `}
        ${o.sheets ? 'diffuseColor.rgb *= mix(vec3(0.86, 0.84, 0.80), vec3(1.08, 1.06, 1.02), vHwS.x);' : ''}
        diffuseColor.rgb *= 1.0 + ${f(0.10 * wear)} * (big - 0.5);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.66, 0.63, 0.58), clamp(hwDirt, 0.0, 1.0) * ${f(0.55 * wear)});
        diffuseColor.rgb *= 1.0 - 0.58 * hwCut;
    }`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
    roughnessFactor = clamp(roughnessFactor + 0.18 * hwDirt + 0.3 * hwCut, 0.05, 1.0);`);
        };
        const key = 'pareti' + JSON.stringify(o);
        m.customProgramCacheKey = () => key;
        return m;
    }
    const S = () => window.HIL_SURFACES;
    const plaster = c => { const m = skin(S().material('plaster', c), { size: 3, drip: 1, wear: 0.7 }); if (m.normalMap) m.normalScale.set(1.5, 1.5); m.side = THREE.DoubleSide; return m; };
    function osb(c) {
        const m = S().material('osb', c);
        m.side = THREE.DoubleSide;
        return skin(m, { size: 1.3, sheets: 1, turn: 1, wear: 0.7 });
    }
    function floor(c, rough) {
        const m = S().material('concrete', c), col = new THREE.Color(c), top = Math.max(col.r, col.g, col.b), sat = top ? 1 - Math.min(col.r, col.g, col.b) / top : 0;
        m.color.multiplyScalar(window.HIL_LINEAR ? 0.95 : 0.93);        // la tinta resta quella del palazzetto
        const resin = sat > (window.HIL_LINEAR ? 0.45 : 0.25);
        if (m.normalMap) m.normalScale.set(resin ? 0.35 : 0.8, resin ? 0.35 : 0.8);
        if (rough != null) m.roughness = m.roughnessMap ? Math.min(1, rough * 1.25) : rough;
        return skin(m, { size: 4.2, floor: 1, joints: resin ? 0 : 5, wear: resin ? 0.6 : 1 });
    }
    function run(group, piece, o) {
        const dx = o.x0 - o.x1, dz = o.z0 - o.z1, L = Math.hypot(dx, dz), step = o.step || 1, n = Math.max(1, Math.round(L / step)), k = L / (n * step), ry = Math.atan2(-dz, dx), list = [], rows = o.rows || 1, sy = o.sy || 1;
        for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
            const t = (i + 0.5) / n;
            list.push(new THREE.Matrix4().makeRotationY(ry).scale(new THREE.Vector3(k, sy, 1)).setPosition(o.x1 + dx * t, (o.y || 0) + r * (o.dy || 0), o.z1 + dz * t));
        }
        let mat = o.mat;
        if (!mat) mat = skin(new THREE.MeshStandardMaterial({ color: o.color != null ? o.color : 0xffffff, vertexColors: true, metalness: o.metal || 0, roughness: o.rough != null ? o.rough : 0.6, side: THREE.DoubleSide }), { drip: 1, wear: o.wear });
        return window.HIL_FITTINGS.place(group, piece, list, { cell: o.cell || 16, near: o.near || 13, cast: o.cast, mats: { k: mat } });
    }
    window.HIL_WALLS = { stains: stainMap, skin, plaster, osb, floor, run };
})();
