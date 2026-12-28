// Balaustre della pista: pannelli, bordo superiore e usura, uguali per lati, curve, panchine e porte.
//   HIL_BOARDS.straight(len, nx, nz, mat, arenaId, gate)   tratto dritto; (nx, nz) = verso l'esterno; gate = panchine e puniti
//   HIL_BOARDS.corner(raggio, inizio, mat, arenaId)    curva di 90° (angoli come CylinderGeometry), centrata nel suo centro
//   HIL_BOARDS.wear(mat)                               segni d'uso sopra le grafiche (tools/generate_board_wear.py)
// Il filo interno è lo stesso ovunque (metà pista sui lati, raggio della curva negli angoli) e l'altezza è una sola:
// lungo il perimetro non ci sono gradini. L'origine è a metà altezza e, nei tratti dritti, a metà spessore.
(function () {
    'use strict';
    const THICK = 0.17, HEIGHT = 1.15, CAP = 0.045, LIP = 0.012, BEVEL = 0.012;
    const GREY = 0x2b3038, BLUE = 0x1c4a96;
    // bordo blu dove il palazzetto ha già il blu sulle balaustre o nelle finiture; altrove grigio scuro
    const BLUE_CAP = new Set(['forli', 'edera_trieste', 'valladolid', 'vierzon', 'dubnica', 'roana', 'monleale', 'empoli', 'zlin']);

    // Balaustre trasparenti: corrimano e telaio li mette il modulo del palazzetto. In questi si interrompono davanti a
    // panchine e puniti (tratti "gate"): lì il bordo si aggiunge qui, nel colore del corrimano
    const GATE_CAP = { riccione: 0xece2c8, samb: 0x34363a, espanya: GREY };

    // profili [distanza dal filo interno, altezza]: faccia interna in su, sopra, faccia esterna in giù
    const PANEL = [[0, 0], [0, HEIGHT - CAP + 0.01], [THICK, HEIGHT - CAP + 0.01], [THICK, 0]];
    const RAIL = [[-LIP, HEIGHT - CAP], [-LIP, HEIGHT - BEVEL], [BEVEL - LIP, HEIGHT], [THICK + LIP - BEVEL, HEIGHT],
        [THICK + LIP, HEIGHT - BEVEL], [THICK + LIP, HEIGHT - CAP]];

    // estrude un profilo lungo i punti del filo interno, ordinati da sinistra a destra per chi guarda dalla pista
    function extrude(pts, profile, isPanel, ends, wear0) {
        const pos = [], nor = [], uv = [], uv1 = [], wear = [], idx = [], total = pts[pts.length - 1].s;
        const put = (p, d, y, n, u, w) => {
            pos.push(p.x + p.nx * d, y - HEIGHT / 2, p.z + p.nz * d);
            nor.push(n[0], n[1], n[2]); uv.push(u, y / HEIGHT); wear.push(wear0 + p.s, w); uv1.push((wear0 + p.s) / 1.7, w / 1.7);
            return pos.length / 3 - 1;
        };
        const sides = isPanel ? [0, 2] : profile.map((_, i) => i);          // pannello: sopra c'è il bordo, sotto il pavimento
        sides.forEach(k => {
            const a = profile[k], b = profile[(k + 1) % profile.length];
            const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nd = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
            let prev = null;
            pts.forEach(p => {
                const t = p.s / total, u = nd > 0.5 ? 1 - t : t, n = [p.nx * nd, ny, p.nz * nd];   // dietro la scritta si legge dritta
                const w = q => isPanel ? q[1] : 0.6 + q[0] + q[1] - HEIGHT;
                const cur = [put(p, a[0], a[1], n, u, w(a)), put(p, b[0], b[1], n, u, w(b))];
                if (prev) idx.push(prev[0], cur[0], prev[1], prev[1], cur[0], cur[1]);
                prev = cur;
            });
        });
        if (ends) [pts[0], pts[pts.length - 1]].forEach((p, right) => {     // testate: si vedono quando si apre una porta
            const s = right ? 1 : -1, n = [-p.nz * s, 0, p.nx * s];
            const f = profile.map(q => put(p, q[0], q[1], n, 0.002, q[1]));
            for (let k = 1; k < f.length - 1; k++) idx.push(f[0], right ? f[k + 1] : f[k], right ? f[k] : f[k + 1]);
        });
        const g = new THREE.BufferGeometry(), attr = (name, a, size) => g.setAttribute(name, new THREE.Float32BufferAttribute(a, size));
        attr('position', pos, 3); attr('normal', nor, 3); attr('uv', uv, 2); attr('uv1', uv1, 2); attr('aWear', wear, 2);
        g.setIndex(idx);
        return g;
    }

    // ---------------------------------------------------------------- usura
    // R segni di gomma, G graffi, B sporco. Una lettura in scala vera e una più grande, spostata e specchiata:
    // la ripetizione ogni 9 metri non si riconosce.
    const uWear = { value: null };
    function wear(mat) {
        if (mat.userData.boardWear) return mat;
        mat.userData.boardWear = true;
        if (!uWear.value) {
            const t = uWear.value = new THREE.TextureLoader().load('assets/textures/common/board_wear.png');
            t.wrapS = THREE.RepeatWrapping;
            t.anisotropy = 8;
        }
        mat.onBeforeCompile = sh => {
            sh.uniforms.hilWear = uWear;
            sh.vertexShader = 'attribute vec2 aWear;\nvarying vec2 vWear;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvWear = aWear;');
            sh.fragmentShader = 'uniform sampler2D hilWear;\nvarying vec2 vWear;\nfloat hilGrime;\n' + sh.fragmentShader
                .replace('#include <map_fragment>', `#include <map_fragment>
                {
                    vec2 wuv = vec2(vWear.x / 9.2, vWear.y / 1.15);
                    vec3 w = texture2D(hilWear, wuv).rgb;
                    vec3 w2 = texture2D(hilWear, vec2(0.37 - wuv.x * 0.71, wuv.y)).rgb;
                    float rubber = max(w.r, w2.r * 0.8), scratch = max(w.g, w2.g * 0.7);
                    hilGrime = max(w.b, w2.b * 0.8);
                    vec3 c = diffuseColor.rgb;
                    #ifdef HIL_CLEAR
                        // lastra trasparente: i segni la rendono opaca
                        diffuseColor.rgb = mix(c, vec3(0.06), rubber * 0.8);
                        diffuseColor.a = clamp(diffuseColor.a + rubber * 0.55 + scratch * 0.3 + hilGrime * 0.14, 0.0, 1.0);
                    #else
                        c *= mix(vec3(1.0), vec3(0.62, 0.56, 0.46), hilGrime * 0.95);
                        // il graffio scopre il fondo: chiaro sui colori scuri, scuro su quelli chiari
                        float l = dot(c, vec3(0.299, 0.587, 0.114));
                        c = mix(c, l < 0.25 ? c + 0.22 : c * 0.55, scratch * 0.9);
                        diffuseColor.rgb = mix(c, vec3(0.025, 0.024, 0.026), min(1.0, rubber * 1.15) * 0.88);
                    #endif
                }`)
                .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n\troughnessFactor = min(1.0, roughnessFactor + hilGrime * 0.25);');
        };
        if (mat.transparent) mat.defines = Object.assign(mat.defines || {}, { HIL_CLEAR: '' });
        mat.customProgramCacheKey = () => 'hilBoards';
        return mat;
    }

    const caps = {};
    function capMat(color) {
        return caps[color] || (caps[color] = wear(new THREE.MeshStandardMaterial({ color, roughness: 0.55 })));
    }

    let piece = 0;
    function build(pts, mat, arenaId, ends, gate) {
        const w0 = (piece++ * 3.37) % 9.2;                                    // ogni tratto comincia in un punto diverso dei segni
        const m = new THREE.Mesh(extrude(pts, PANEL, true, ends, w0), wear(window.HIL_SURFACES ? window.HIL_SURFACES.scratchBoard(mat) : mat));
        const color = !mat.transparent ? (BLUE_CAP.has(arenaId) ? BLUE : GREY) : gate ? GATE_CAP[arenaId] : undefined;
        if (color !== undefined) {
            const cap = new THREE.Mesh(extrude(pts, RAIL, false, ends, w0), capMat(color));
            cap.name = 'board_cap';
            cap.receiveShadow = getActiveQualityPreset().shadows;
            m.add(cap);
        }
        return m;
    }
    function straight(len, nx, nz, mat, arenaId, gate) {
        const h = THICK / 2;                                                 // destra di chi guarda verso l'esterno: (-nz, nx)
        return build([-0.5, 0.5].map(t => ({ x: -nz * len * t - nx * h, z: nx * len * t - nz * h, nx, nz, s: (t + 0.5) * len })), mat, arenaId, true, gate);
    }
    function corner(R, start, mat, arenaId) {
        const n = 32, arc = Math.PI / 2, pts = [];
        for (let i = 0; i <= n; i++) {
            const a = start + arc * (1 - i / n), x = Math.sin(a), z = Math.cos(a);
            pts.push({ x: x * R, z: z * R, nx: x, nz: z, s: i / n * arc * R });
        }
        return build(pts, mat, arenaId, false);
    }

    window.HIL_BOARDS = { THICK, HEIGHT, straight, corner, wear };
})();
