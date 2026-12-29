// =====================================================================
// BARBE E BAFFI 3D: volume e ciocche modellati in Blender (tools/generate_beards.py -> src/game/Beards3DModel.js)
// Barba di pochi giorni e volti senza questo file restano dipinti (src/game/Heads.js).
// I vertici sono legati ai punti della testa del giocatore, che ha la stessa rete in tutti i volti: la barba si adatta da sola.
// Usato da src/game/Player3D.js, che la monta come pezzo del corpo ("beard") sul perno della testa.
// =====================================================================
(function () {
    'use strict';
    const D = window.HIL_BEARD_DATA;
    if (!D || typeof THREE === 'undefined') return;
    // da lontano: tutto il volume e solo una parte delle ciocche (sono in ordine sparso)
    const FAR_LOCKS = 0.35;
    // barba dipinta sulla pelle sotto quella 3D: sfuma il bordo
    const PAINT = { beard: 'beard', mustache: 'mustache', full: 'full', long: 'full', goatee: 'mustache' };

    const raw = {}, dec = (b, T) => new T(Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer);
    function data(style) {
        if (raw[style]) return raw[style];
        const S = D.styles[style];
        return (raw[style] = {
            n: S.count, base: S.baseIndex, pos: dec(S.pos, Int16Array), nrm: dec(S.nrm, Int8Array), bi: dec(S.bi, Uint16Array), bw: dec(S.bw, Uint8Array),
            uv: new THREE.BufferAttribute(Float32Array.from(dec(S.uv, Int16Array), x => x / 8192), 2), index: new THREE.BufferAttribute(dec(S.index, Uint16Array), 1),
            ao: Float32Array.from(dec(S.ao, Uint8Array), x => x / 255 * 1.25)
        });
    }
    // head: geometria della testa da vestire; ref: quella del volto D.ref nello stesso corpo; HD: { scale, pos } della testa; joint: indice del perno
    const geos = new WeakMap();
    function geometry(style, head, ref, HD, joint, lod) {
        let c = geos.get(head);
        if (!c) geos.set(head, c = {});
        const key = style + (lod === 'lo' ? '|lo' : '|hi');
        if (c[key]) return c[key];
        const S = data(style), k = D.posRange / 32767, s = HD.scale, o = HD.pos, A = head.attributes.position.array, R = ref.attributes.position.array, K = D.k;
        const pos = new Float32Array(S.n * 3), nrm = new Float32Array(S.n * 3), col = new Float32Array(S.n * 3), si = new Uint8Array(S.n * 4), sw = new Uint8Array(S.n * 4);
        for (let i = 0; i < S.n; i++) {
            const j = i * 3;
            let w = 0, x = 0, y = 0, z = 0;
            for (let q = i * K; q < i * K + K; q++) { const a = S.bi[q] * 3, g = S.bw[q]; w += g; x += (A[a] - R[a]) * g; y += (A[a + 1] - R[a + 1]) * g; z += (A[a + 2] - R[a + 2]) * g; }
            pos[j] = S.pos[j + 2] * k * s + o[0] + x / w; pos[j + 1] = S.pos[j + 1] * k * s + o[1] + y / w; pos[j + 2] = -S.pos[j] * k * s + o[2] + z / w;      // volto +X -> davanti -Z
            nrm[j] = S.nrm[j + 2] / 127; nrm[j + 1] = S.nrm[j + 1] / 127; nrm[j + 2] = -S.nrm[j] / 127;
            col[j] = col[j + 1] = col[j + 2] = S.ao[i]; si[i * 4] = joint; sw[i * 4] = 255;
        }
        const A3 = a => new THREE.BufferAttribute(a, 3), at = { position: A3(pos), normal: A3(nrm), color: A3(col), uv: S.uv, skinIndex: new THREE.BufferAttribute(si, 4), skinWeight: new THREE.BufferAttribute(sw, 4, true) };
        for (const l of ['hi', 'lo']) {
            const g = c[style + '|' + l] = new THREE.BufferGeometry(), locks = S.index.count - S.base;
            g.setIndex(S.index);
            for (const n in at) g.setAttribute(n, at[n]);
            g.addGroup(0, S.base, 0); g.addGroup(S.base, l === 'hi' ? locks : Math.floor(locks * FAR_LOCKS / 6) * 6, 1);
        }
        return c[key];
    }
    // quattro ciocche affiancate: peli che si stringono verso la punta; sotto (v negativa) tinta piena per il volume
    let strands = null;
    function texture() {
        if (strands) return strands; const W = 512, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
        g.fillStyle = 'rgb(128,128,128)'; g.globalAlpha = .004; g.fillRect(0, 0, W, H); g.globalAlpha = 1; g.lineCap = 'round';
        for (let l = 0; l < 4; l++) for (let i = 0; i < 120; i++) {
            const m = l * 128 + 64, a = (r() - .5) * 112, tip = a * (.25 + .6 * r()) + (r() - .5) * 16, len = H * (.45 + .54 * Math.sqrt(r())), v = Math.round(70 + 185 * Math.pow(r(), .8) * (.35 + .65 * i / 120)), b = (r() - .5) * 22;
            const N = 16, w = 1.5 + 2.1 * r(); const y0 = Math.pow(r(), 2) * 120; let px = m + a, py = y0;
            for (let k = 1; k <= N; k++) { const t = k / N, x = m + a + (tip - a) * t * t + b * Math.sin(t * 3.1), y = y0 + (len - y0) * t; g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = w * (1.25 - t * .85); g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke(); px = x; py = y; }
        }
        const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; return (strands = t);
    }
    const mats = {};
    function materials(hair) {
        const c = new THREE.Color(hair == null ? '#2a1d14' : hair), key = c.getHexString();
        if (mats[key]) return mats[key];
        const lift = THREE.ColorManagement.enabled ? 1.75 : 1.2;                      // la grana delle ciocche scurisce: si compensa
        c.setRGB(c.r * lift + .006, c.g * lift + .004, c.b * lift + .003);
        const base = new THREE.MeshStandardMaterial({ color: c, vertexColors: true, roughness: .88, envMapIntensity: .5 });
        const locks = new THREE.MeshStandardMaterial({ color: c, vertexColors: true, roughness: .62, envMapIntensity: .55, map: texture(), alphaTest: .33, alphaToCoverage: true, side: THREE.DoubleSide });
        locks.onBeforeCompile = sh => {                                               // le due facce della ciocca prendono luce come il volume
            sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', 'vec4 lk = texture2D(map, vMapUv); diffuseColor.a *= lk.a; diffuseColor.rgb *= .30 + 1.5 * lk.r;')
                .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
        };
        locks.customProgramCacheKey = () => 'hil-beard';
        return (mats[key] = [base, locks]);
    }
    window.HIL_BEARDS = { has: s => !!D.styles[s], paint: s => PAINT[s] || s, ref: D.ref, geometry, materials, triangles: (s, l) => geometryCount(s, l) };
    function geometryCount(s, l) { const S = data(s), n = S.index.count - S.base; return (S.base + (l === 'lo' ? n * FAR_LOCKS : n)) / 3; }
})();
