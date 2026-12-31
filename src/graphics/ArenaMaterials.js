// Materiali dei palazzetti: piastrelle della pista, legno lamellare, plexiglass delle balaustre.
//   HIL_ARENA_MATS.floorMaps(tile, anisotropy)  texture procedurali del fondo (tile: lato della piastrella in metri, 0 = senza griglia)
//   HIL_ARENA_MATS.applyTiles(mat, arenaId, anisotropy)   piastrelle lucide da hockey in-line
//   HIL_ARENA_MATS.beam(colore)                 lamellare con le lamelle vere (common/glulam_beam.jpg); coordinate con beamUv e beamGeo
//   HIL_ARENA_MATS.wood(mat)                    legno opaco e caldo, con il tono che cambia da trave a trave
//   HIL_ARENA_MATS.plexiglass(opts)             lastra trasparente delle balaustre
(function () {
    'use strict';
    const RINK_W = 36, RINK_L = 72, SIZE = 1024, N = 16;          // la texture copre N x N piastrelle e si ripete
    // passo delle fughe disegnate in rink_color.jpg (tools/generate_*_textures.py): partono tutte dal bordo pista
    const TILE = { cittadella: 0.305, vicenza: 0.305, milano: 0.305, novi: 0.305, asiago: 17 * 36 / 2048, bari: 0.33 };
    ['arona', 'dubnica', 'edera_trieste', 'grenoble', 'montague', 'padova', 'roana', 'sagunto', 'tres_cantos'].forEach(a => { TILE[a] = 0.25; });
    ['beroun', 'ferrara', 'irvine', 'zlin'].forEach(a => { TILE[a] = 0.3; });
    ['angers', 'aranda', 'caen', 'castellon', 'dome', 'epernay', 'espanya', 'metropolitano', 'metz', 'monleale', 'rethel', 'valence', 'valladolid', 'vierzon'].forEach(a => { TILE[a] = 0.3048; });

    const cache = {};
    function floorMaps(tile, anisotropy) {
        if (cache[tile]) return cache[tile];
        let seed = 20260;
        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        const canvas = () => { const c = document.createElement('canvas'); c.width = c.height = SIZE; return c; };
        const T = SIZE / N, G = Math.max(2, Math.round(0.011 / (tile || 0.3) * T));       // piastrella e fuga in pixel
        // disegna anche oltre i bordi, così la ripetizione non ha giunte
        const wrap = (g, draw) => { for (const x of [-SIZE, 0, SIZE]) for (const y of [-SIZE, 0, SIZE]) { g.save(); g.translate(x, y); draw(); g.restore(); } };

        // --- rugosità (canale verde, moltiplica roughness e clearcoatRoughness): più chiaro = più opaco
        const rc = canvas(), r = rc.getContext('2d');
        const grey = (v, a) => `rgba(${v},${v},${v},${a})`;
        r.fillStyle = grey(218, 1); r.fillRect(0, 0, SIZE, SIZE);
        if (tile) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { r.fillStyle = grey(196 + Math.round(rnd() * 40), 1); r.fillRect(x * T, y * T, T, T); }
        for (let i = 0; i < 46; i++) {                        // zone consumate (più opache) e zone lucidate dal passaggio
            const x = rnd() * SIZE, y = rnd() * SIZE, R = 50 + rnd() * 130, v = rnd() < 0.55 ? 250 : 176, a = 0.16 + rnd() * 0.2;
            wrap(r, () => { const k = r.createRadialGradient(x, y, 0, x, y, R); k.addColorStop(0, grey(v, a)); k.addColorStop(1, grey(v, 0)); r.fillStyle = k; r.fillRect(x - R, y - R, 2 * R, 2 * R); });
        }
        r.lineCap = 'round';
        for (let i = 0; i < 150; i++) {                       // passate delle ruote: archi lunghi, a volte a coppie (i due pattini)
            const x = rnd() * SIZE, y = rnd() * SIZE, a = rnd() * 6.283, L = 60 + rnd() * 260, bend = (rnd() - 0.5) * 0.5 * L, w = 1.2 + rnd() * 2.4, al = 0.14 + rnd() * 0.34, v = rnd() < 0.8 ? 255 : 170, pair = rnd() < 0.35 ? 9 + rnd() * 10 : 0;
            const dx = Math.cos(a), dy = Math.sin(a);
            wrap(r, () => {
                r.strokeStyle = grey(v, al); r.lineWidth = w;
                for (const o of pair ? [0, pair] : [0]) { const sx = x - dy * o, sy = y + dx * o; r.beginPath(); r.moveTo(sx, sy); r.quadraticCurveTo(sx + dx * L / 2 - dy * bend, sy + dy * L / 2 + dx * bend, sx + dx * L, sy + dy * L); r.stroke(); }
            });
        }
        const grid = (g, style) => { g.fillStyle = style; for (let i = 0; i < N; i++) { g.fillRect(i * T, 0, G, SIZE); g.fillRect(0, i * T, SIZE, G); } };
        if (tile) grid(r, grey(255, 1));                      // nelle fughe si ferma la polvere: niente riflesso

        const finish = c => {
            const t = new THREE.CanvasTexture(c);
            t.wrapS = t.wrapT = THREE.RepeatWrapping;
            const P = N * (tile || 0.3), v = RINK_L / P;
            t.repeat.set(RINK_W / P, v);
            t.offset.set(0, Math.ceil(v) - v);               // prima riga di piastrelle sul bordo alto dell'immagine della pista
            t.anisotropy = anisotropy || 1;
            return t;
        };
        const maps = { roughnessMap: finish(rc) };

        if (tile) {
            // --- rilievo: piastrella piana con il bordo smussato, fuga incavata, graffi appena accennati
            const bc = canvas(), b = bc.getContext('2d');
            b.fillStyle = grey(214, 1); b.fillRect(0, 0, SIZE, SIZE);
            for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { b.fillStyle = grey(206 + Math.round(rnd() * 16), 1); b.fillRect(x * T, y * T, T, T); }
            for (let i = 0; i < 90; i++) {
                const x = rnd() * SIZE, y = rnd() * SIZE, a = rnd() * 6.283, L = 20 + rnd() * 120;
                wrap(b, () => { b.strokeStyle = grey(150, 0.16 + rnd() * 0.12); b.lineWidth = 1 + rnd(); b.beginPath(); b.moveTo(x, y); b.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); b.stroke(); });
            }
            b.fillStyle = grey(150, 0.55); for (let i = 0; i < N; i++) for (const o of [-1, G]) { wrap(b, () => { b.fillRect(i * T + o, 0, 1, SIZE); b.fillRect(0, i * T + o, SIZE, 1); }); }
            grid(b, grey(56, 1));
            maps.bumpMap = finish(bc);

            // --- lo strato lucido non legge bumpMap: stessa griglia come normali, e ogni piastrella un filo inclinata,
            //     così le luci riflesse si spezzano da una piastrella all'altra
            const src = b.getImageData(0, 0, SIZE, SIZE).data, nc = canvas(), n = nc.getContext('2d'), out = n.createImageData(SIZE, SIZE), d = out.data;
            const tilt = Array.from({ length: N * N * 2 }, () => (rnd() + rnd() + rnd() - 1.5) * 0.022);
            const h = (x, y) => src[(((y + SIZE) % SIZE) * SIZE + (x + SIZE) % SIZE) * 4] / 255;
            for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
                const k = (Math.floor(y / T) * N + Math.floor(x / T)) * 2, i = (y * SIZE + x) * 4;
                const nx = -(h(x + 1, y) - h(x - 1, y)) * 0.5 + tilt[k], ny = (h(x, y + 1) - h(x, y - 1)) * 0.5 + tilt[k + 1], q = 127.5 / Math.hypot(nx, ny, 1);
                d[i] = nx * q + 127.5; d[i + 1] = ny * q + 127.5; d[i + 2] = q + 127.5; d[i + 3] = 255;
            }
            n.putImageData(out, 0, 0);
            maps.clearcoatNormalMap = finish(nc);
        }
        return (cache[tile] = maps);
    }

    // Piastrelle lucide: la base è satinata, i riflessi stanno in un velo di vernice sottile. La texture vale 0,75-1,
    // quindi la rugosità effettiva va da 0,34 a 0,45.
    function applyTiles(mat, arenaId, anisotropy) {
        const tile = TILE[arenaId] || 0, maps = floorMaps(tile, anisotropy);
        mat.roughness = 0.45; mat.metalness = 0;
        mat.clearcoat = 0.3; mat.clearcoatRoughness = 0.25;
        mat.roughnessMap = mat.clearcoatRoughnessMap = maps.roughnessMap;
        if (tile) {
            mat.normalMap = null;                            // con normalMap three.js ignora bumpMap
            mat.bumpMap = maps.bumpMap; mat.bumpScale = 0.004;
            mat.clearcoatNormalMap = maps.clearcoatNormalMap;
        }
        return mat;
    }

    // Legno lamellare: opaco, mai metallico. Con la grafica alta il tono varia secondo la posizione nel palazzetto
    // (ogni arco un po' diverso dal vicino, e zone più ambrate lungo la trave), senza toccare geometrie e texture.
    function wood(mat) {
        mat.roughness = 0.75; mat.metalness = 0;
        if (!window.HIL_LINEAR) return mat;
        mat.onBeforeCompile = sh => {
            sh.vertexShader = 'varying vec3 vHilWood;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
                {
                    vec4 hw = vec4(transformed, 1.0);
                    #ifdef USE_INSTANCING
                        hw = instanceMatrix * hw;
                    #endif
                    vHilWood = (modelMatrix * hw).xyz;
                }`);
            sh.fragmentShader = `varying vec3 vHilWood;
                float hilH(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
                float hilN(vec3 p) {
                    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 e = vec2(0.0, 1.0);
                    return mix(mix(mix(hilH(i), hilH(i + e.yxx), f.x), mix(hilH(i + e.xyx), hilH(i + e.yyx), f.x), f.y),
                               mix(mix(hilH(i + e.xxy), hilH(i + e.yxy), f.x), mix(hilH(i + e.xyy), hilH(i + e.yyy), f.x), f.y), f.z);
                }\n` + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
                {
                    float tone = hilN(vHilWood * vec3(0.22, 0.22, 0.9) + 40.0) * 0.65 + hilN(vHilWood * vec3(1.1, 1.1, 2.3) + 90.0) * 0.35;
                    diffuseColor.rgb *= mix(vec3(0.80, 0.74, 0.66), vec3(1.16, 1.12, 1.02), smoothstep(0.15, 0.85, tone));
                }`);
        };
        mat.customProgramCacheKey = () => 'hilWood';
        return mat;
    }

    // Travi in lamellare: l'immagine copre 7,2 m di trave; il fianco (24 lamelle da 4 cm) sta fra v 0,25 e 1, la lamella
    // singola di intradosso e testa fra 0 e 0,25. beamUv(metri lungo la trave, 0-1 di traverso, fianco?) dà le coordinate.
    const beamUv = (l, k, side) => [l / 7.2, side ? 0.25 + 0.75 * k : 0.012 + 0.226 * k];
    const beamTex = file => { const t = loadFileTexture('assets/textures/common/' + file, { wrap: true }); return t; };
    function beam(color) {
        const m = new THREE.MeshStandardMaterial({ map: beamTex('glulam_beam.jpg'), color: color != null ? color : 0xffffff, roughness: 0.6 });
        if (getActiveQualityPreset().usePhysicalMat) { m.normalMap = beamTex('glulam_beam_n.jpg'); m.normalScale = new THREE.Vector2(0.8, 0.8); }
        return wood(m);
    }
    // trave dritta w x h, lunga len su z; lams: quante lamelle si vedono sui fianchi (0: legno intero)
    function beamGeo(w, h, len, lams, shift) {
        const g = new THREE.BoxGeometry(w, h, len), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, part = Math.min(1, (lams || 0) / 24);
        for (let i = 0; i < P.count; i++) {
            const side = Math.abs(N.getX(i)) > 0.5, end = Math.abs(N.getZ(i)) > 0.5, k = side ? P.getY(i) / h + 0.5 : P.getX(i) / w + 0.5;
            const uv = beamUv(end ? P.getY(i) : P.getZ(i) + (shift || 0), side && part ? k * part : k, side && part);
            U.setXY(i, uv[0], uv[1]);
        }
        return g;
    }

    // tinta grigio-azzurra: con il bianco la luce diffusa della lastra velerebbe chi sta dietro
    function plexiglass(opts) {
        return new THREE.MeshPhysicalMaterial(Object.assign({
            color: 0x8fa6b4, transparent: true, opacity: 0.2, roughness: 0.1, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.05,
            depthWrite: false, side: THREE.DoubleSide
        }, opts));
    }

    window.HIL_ARENA_MATS = { floorMaps, applyTiles, wood, beam, beamUv, beamGeo, plexiglass, TILE };
})();
