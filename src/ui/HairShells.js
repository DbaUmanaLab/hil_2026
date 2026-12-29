// Capelli corti credibili per chi si vede da vicino a capo scoperto (scelta delle maglie).
// Parte dalla cuffia del volto (HIL_HEADS.hairGeometry): la ripete in strati sempre più alti e radi, con ciocche pettinate
// in avanti, e sfuma l'attaccatura in modo irregolare. HIL_HAIR.dress(giocatore) dopo avergli tolto il casco.
(function () {
    'use strict';
    const LAYERS = 14, cache = new WeakMap();
    // distanza di ogni vertice dal bordo della cuffia, lungo la superficie
    function edges(g) {
        const p = g.attributes.position, ix = g.index, n = p.count, id = new Map(), same = new Int32Array(n), use = new Map(), near = [];
        for (let i = 0; i < n; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 1e5)).join(); if (!id.has(k)) id.set(k, i); same[i] = id.get(k); near[i] = []; }
        for (let t = 0; t < ix.count; t += 3) for (let e = 0; e < 3; e++) { const a = same[ix.getX(t + e)], b = same[ix.getX(t + (e + 1) % 3)]; if (a === b) continue; const k = a < b ? a + ',' + b : b + ',' + a; use.set(k, (use.get(k) || 0) + 1); near[a].push(b); near[b].push(a); }
        const d = new Float32Array(n).fill(9), len = (a, b) => Math.hypot(p.getX(a) - p.getX(b), p.getY(a) - p.getY(b), p.getZ(a) - p.getZ(b)); let open = [];
        use.forEach((c, k) => { if (c === 1) k.split(',').forEach(v => { d[+v] = 0; open.push(+v); }); });
        while (open.length) { const next = []; for (const a of open) for (const b of near[a]) { const v = d[a] + len(a, b); if (v < d[b] - 1e-6) { d[b] = v; next.push(b); } } open = next; }
        for (let i = 0; i < n; i++) d[i] = d[same[i]];
        return d;
    }
    function shells(g) {
        if (cache.has(g)) return cache.get(g);
        g.computeBoundingBox(); const p = g.attributes.position, nr = g.attributes.normal, n = p.count, d = edges(g), y0 = g.boundingBox.min.y, y1 = g.boundingBox.max.y;
        const pos = new Float32Array(n * LAYERS * 3), nor = new Float32Array(n * LAYERS * 3), base = new Float32Array(n * LAYERS * 3), look = new Float32Array(n * LAYERS * 2), index = [];
        for (let l = 0; l < LAYERS; l++) {
            const k = l / (LAYERS - 1);
            for (let i = 0; i < n; i++) {
                const o = l * n + i, up = Math.max(0, (p.getY(i) - y0) / (y1 - y0) - 0.45) / 0.55, tall = (0.0025 + 0.015 * up * up) * Math.min(1, d[i] / 0.035), P = [p.getX(i), p.getY(i), p.getZ(i)], N = [nr.getX(i), nr.getY(i), nr.getZ(i)];
                for (let c = 0; c < 3; c++) { base[o * 3 + c] = P[c]; nor[o * 3 + c] = N[c]; pos[o * 3 + c] = P[c] + N[c] * tall * k; }
                look[o * 2] = k; look[o * 2 + 1] = d[i];
            }
            for (let i = 0; i < g.index.count; i++) index.push(g.index.getX(i) + l * n);
        }
        const s = new THREE.BufferGeometry(); s.setIndex(index);
        s.setAttribute('position', new THREE.BufferAttribute(pos, 3)); s.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); s.setAttribute('aBase', new THREE.BufferAttribute(base, 3)); s.setAttribute('aLook', new THREE.BufferAttribute(look, 2));
        cache.set(g, s); return s;
    }
    function material(color) {
        const m = new THREE.MeshStandardMaterial({ color, roughness: 0.72, transparent: true, depthWrite: false, envMapIntensity: 0.6 });
        m.onBeforeCompile = sh => {
            sh.vertexShader = 'attribute vec3 aBase; attribute vec2 aLook; varying vec3 vBase; varying vec2 vLook;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBase = aBase; vLook = aLook;');
            sh.fragmentShader = `varying vec3 vBase; varying vec2 vLook;
float hsh(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float ns(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hsh(i), hsh(i + vec3(1,0,0)), f.x), mix(hsh(i + vec3(0,1,0)), hsh(i + vec3(1,1,0)), f.x), f.y), mix(mix(hsh(i + vec3(0,0,1)), hsh(i + vec3(1,0,1)), f.x), mix(hsh(i + vec3(0,1,1)), hsh(i + vec3(1,1,1)), f.x), f.y), f.z); }
` + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
{ float k = vLook.x; vec3 q = vBase - vec3(0.012, -0.004, 0.0) * k;                 // x: verso la fronte
  vec3 w = q + 0.006 * vec3(ns(q * 60.0), ns(q * 60.0 + 7.0), ns(q * 60.0 + 13.0));
  float lock = ns(w * vec3(75.0, 75.0, 330.0)) * 0.62 + ns(w * vec3(150.0, 150.0, 700.0) + 3.0) * 0.38;   // ciocche lunghe avanti-indietro
  float line = vLook.y + (ns(q * 190.0) - 0.5) * 0.012 + (ns(q * 520.0) - 0.5) * 0.009;                      // attaccatura irregolare
  float a = smoothstep(0.0, 0.024, line);
  a *= k < 0.01 ? 0.94 : smoothstep(k * 0.62 + 0.10, k * 0.62 + 0.30, lock) * 0.8;
  diffuseColor.a *= a; diffuseColor.rgb *= (0.42 + 0.75 * k) * (0.6 + 0.95 * lock); }`);
        };
        m.customProgramCacheKey = () => 'hilHairShells'; return m;
    }
    function dress(s) {
        const b = s.body3D, head = s.headGroup; if (!b || !head) return;
        b.skeleton.update();                                                            // a capo scoperto il corpo crea la sua cuffia
        const cap = head.children.find(o => o.isMesh && o.material && o.material.customProgramCacheKey && o.material.customProgramCacheKey() === 'hilHair'); if (!cap || cap.userData.shells) return;
        const m = new THREE.Mesh(shells(cap.geometry), material(cap.material.color)); m.renderOrder = 3; cap.add(m); cap.userData.shells = m;
        cap.material = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });         // resta solo per l'ombra
    }
    window.HIL_HAIR = { dress };
})();
