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
    const BLUE_CAP = new Set(['forli', 'valladolid', 'vierzon', 'dubnica', 'roana', 'monleale', 'empoli', 'zlin', 'villeneuve']);

    const CAP_COLOR = { edera_trieste: 0xdcdcd0 };            // bordo dello stesso crema dei pannelli

    // retro delle balaustre dove non è di lamiera zincata: lastra, telaio (Rethel: pannelli crema nel telaio scuro)
    const BACK = { rethel: [[0.80, 0.77, 0.68], [0.085, 0.092, 0.105]] };

    // Balaustre trasparenti: corrimano e telaio li mette il modulo del palazzetto. In questi si interrompono davanti a
    // panchine e puniti (tratti "gate"): lì il bordo si aggiunge qui, nel colore del corrimano
    const GATE_CAP = { riccione: 0xece2c8, samb: 0x34363a, espanya: GREY };

    // Lastre trasparenti nel telaio di sempre: montanti, correnti, corrimano e zoccolo colorati (Forlì e Trieste, lato tribuna)
    const CLEAR_FRAME = { forli: 0x2a66b4, edera_trieste: 0x86aede, villeneuve: 0x23376e };

    // zoccolo: la fascia colorata in basso, che ogni palazzetto ha già nelle sue immagini, sporge di 9 mm (altezza in metri)
    const KICK = { angers: 0.207, anglet: 0.153, aranda: 0.171, arona: 0.135, asiago: 0.088, bari: 0.081, beroun: 0.135, biwi: 0.099, caen: 0.063, carpentier: 0.099, castellon: 0.099,
        cittadella: 0.234, dome: 0.18, dubnica: 0.117, edera_trieste: 0.19, empoli: 0.099, epernay: 0.072, ferrara: 0.193, forli: 0.063, fox_legnaro: 0.117, grenoble: 0.063,
        irvine: 0.153, kemarin: 0.229, kraken_camaiore: 0.189, metropolitano: 0.162, metz: 0.198, milano: 0.207, molina: 0.27, monleale: 0.171, montague: 0.135, novi: 0.081,
        padova: 0.153, palermo: 0.153, piacenza: 0.117, prague_rats: 0.135, rethel: 0.135, roana: 0.18, roma: 0.117, rubi: 0.09, sagunto: 0.153, time42: 0.216, torre_pellice: 0.234,
        tres_cantos: 0.153, treviso: 0.193, valence: 0.162, valladolid: 0.135, vicenza: 0.225, vierzon: 0.18, villeneuve: 0.162, zlin: 0.135 };
    // passo dei giunti fra i pannelli, dove le immagini li hanno già disegnati (2 m negli altri palazzetti; 0: pannelli di misure diverse)
    const JOINT = { cittadella: 2.3125, milano: 2.3125, vicenza: 2.3125, asiago: 2.3125, forli: 2.3125, angers: 1.22, metz: 1.22, carpentier: 2.44, biwi: 0, kemarin: 0, bari: 0 };
    const STRIP = 18.5;                                  // metri coperti da un'immagine delle balaustre

    // profili [distanza dal filo interno, altezza]: faccia interna in su, sopra, faccia esterna in giù
    const PANEL = [[0, 0], [0, HEIGHT - CAP + 0.01], [THICK, HEIGHT - CAP + 0.01], [THICK, 0]];
    const KICK_OUT = 0.009, SKIN = 0.018;
    const front = b => [[-KICK_OUT, 0], [-KICK_OUT, b - 0.007], [-0.002, b], [0, b + 0.001], [0, HEIGHT - CAP + 0.01], [SKIN, HEIGHT - CAP + 0.01], [SKIN, 0]];
    // corrimano tondo e, dietro, il telaio: lastra grigia, tre correnti, un montante ogni metro e un quarto con la sua piastra
    const ROUND = [[-LIP, HEIGHT - CAP], [-LIP, HEIGHT - 0.022], [-0.008, HEIGHT - 0.009], [0.002, HEIGHT - 0.002], [0.014, HEIGHT],
        [THICK - 0.014, HEIGHT], [THICK - 0.002, HEIGHT - 0.002], [THICK + 0.008, HEIGHT - 0.009], [THICK + LIP, HEIGHT - 0.022], [THICK + LIP, HEIGHT - CAP]];
    const BAR = y => [[SKIN + 0.002, y - 0.025], [SKIN + 0.002, y + 0.025], [0.073, y + 0.025], [0.073, y - 0.025]];
    const POST_STEP = 1.25, ZINC = [0.50, 0.52, 0.54], SHEET = [0.60, 0.62, 0.64], BOLT = [0.66, 0.67, 0.69];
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
        // pannello: sopra c'è il bordo, sotto il pavimento; con lo zoccolo il retro è la lastra del telaio
        const sides = !isPanel ? profile.map((_, i) => i) : profile.length === 4 ? [0, 2] : [0, 1, 2, 3];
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

    // corrimano e telaio in una geometria sola, coi colori sui vertici. bolts: dadi delle piastre (non in Bassa)
    function backFrame(pts, ends, wear0, capColor, bolts, clear, look = [SHEET, ZINC]) {
        const parts = [], total = pts[pts.length - 1].s;
        const tint = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(g); };
        const lin = c => [c.r, c.g, c.b], tone = c => window.HIL_LINEAR ? c.map(v => Math.pow(v, 1.25)) : c;
        tint(extrude(pts, ROUND, false, ends, wear0), lin(new THREE.Color(capColor)));
        const back = clear ? extrude(pts, [[-KICK_OUT, 0], [-KICK_OUT, 0.13], [SKIN, 0.13], [SKIN, 0]], false, ends, wear0) : extrude(pts, [[SKIN, 0], [SKIN, 0.001], [SKIN + 0.001, HEIGHT - CAP], [SKIN + 0.001, 0]], false, false, wear0);
        tint(back, clear ? lin(new THREE.Color(capColor)) : tone(look[0]));
        (clear ? [0.06, 1.06] : [0.06, 0.58, 1.06]).forEach(y => tint(extrude(pts, BAR(y), false, ends, wear0), tone(look[1])));
        // punto e direzioni del filo interno a s metri dall'inizio
        const at = s => {
            let i = 1; while (i < pts.length - 1 && pts[i].s < s) i++;
            const a = pts[i - 1], b = pts[i], t = (s - a.s) / (b.s - a.s), l = (p, q) => p + (q - p) * t, nx = l(a.nx, b.nx), nz = l(a.nz, b.nz), k = 1 / Math.hypot(nx, nz);
            return { x: l(a.x, b.x), z: l(a.z, b.z), nx: nx * k, nz: nz * k };
        };
        const P = { pos: [], nor: [], uv: [], uv1: [], wear: [], idx: [], col: [] };
        const block = (o, s, d0, d1, w, y0, y1, c) => {            // parallelepipedo: da d0 a d1 verso l'esterno, largo w, senza la faccia sotto
            const e = [o.nx, 0, o.nz], r = [-o.nz, 0, o.nx], V = (d, q, y) => [o.x + e[0] * d + r[0] * q, y - HEIGHT / 2, o.z + e[2] * d + r[2] * q], h = w / 2;
            const quad = (a, b, cc, dd, n) => { const k = P.pos.length / 3; [a, b, cc, dd].forEach(p => { P.pos.push(...p); P.nor.push(...n); P.uv.push(0, 0); P.uv1.push(p[0] / 1.7, p[1] / 1.7); P.wear.push(wear0 + s, p[1] + HEIGHT / 2); P.col.push(...c); }); P.idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
            const neg = v => v.map(q => -q);
            quad(V(d1, h, y0), V(d1, -h, y0), V(d1, -h, y1), V(d1, h, y1), e);
            quad(V(d0, h, y0), V(d1, h, y0), V(d1, h, y1), V(d0, h, y1), r);
            quad(V(d1, -h, y0), V(d0, -h, y0), V(d0, -h, y1), V(d1, -h, y1), neg(r));
            quad(V(d0, h, y1), V(d1, h, y1), V(d1, -h, y1), V(d0, -h, y1), [0, 1, 0]);
        };
        const n = Math.max(1, Math.round(total / POST_STEP)), zinc = tone(look[1]), steel = tone(BOLT);
        for (let i = 0; i <= n; i++) {
            const s = 0.026 + (total - 0.052) * i / n, o = at(s);
            block(o, s, SKIN + 0.002, 0.077, 0.05, 0, HEIGHT - CAP, zinc);
            if (total < 1.6) continue;                             // le porte non hanno piastre a terra
            block(o, s, 0.077, 0.168, 0.10, 0, 0.008, zinc);
            if (bolts) [-0.03, 0.03].forEach(q => { const b = { x: o.x - o.nz * q, z: o.z + o.nx * q, nx: o.nx, nz: o.nz }; block(b, s, 0.127, 0.143, 0.016, 0.008, 0.02, steel); });
        }
        const g = new THREE.BufferGeometry(), out = { position: [], normal: [], uv: [], uv1: [], aWear: [], color: [] }, size = { position: 3, normal: 3, uv: 2, uv1: 2, aWear: 2, color: 3 }, idx = [];
        parts.forEach(p => { const off = out.position.length / 3; Object.keys(out).forEach(k => { for (const v of p.attributes[k].array) out[k].push(v); }); for (const v of p.index.array) idx.push(v + off); p.dispose(); });
        const off = out.position.length / 3;
        [['position', P.pos], ['normal', P.nor], ['uv', P.uv], ['uv1', P.uv1], ['aWear', P.wear], ['color', P.col]].forEach(([k, a]) => a.forEach(v => out[k].push(v)));
        P.idx.forEach(v => idx.push(v + off));
        Object.keys(out).forEach(k => g.setAttribute(k, new THREE.Float32BufferAttribute(out[k], size[k])));
        g.setIndex(idx);
        return g;
    }

    // ---------------------------------------------------------------- usura
    // R segni di gomma, G graffi, B sporco. Una lettura in scala vera e una più grande, spostata e specchiata:
    // la ripetizione ogni 9 metri non si riconosce.
    // giunti fra i pannelli e viti a testa tonda: 6 mm e 13 mm, da lontano sfumano invece di sfarfallare
    const PANEL_GLSL = `
        uniform vec4 hilPanel;
        void hilScrew(inout vec3 c, vec2 d, float px) {
            float r = length(d), f = clamp(0.012 / px, 0.0, 1.0);
            c *= 1.0 - 0.45 * f * (1.0 - smoothstep(0.0075, 0.0105 + px, length(d + vec2(0.0, 0.0015))));
            vec3 steel = vec3(0.52 + 0.22 * clamp(d.y / 0.0065, -1.0, 1.0));
            steel *= 1.0 - 0.6 * (1.0 - smoothstep(0.0012, 0.0012 + px, min(abs(d.x), abs(d.y)))) * step(r, 0.0042);
            c = mix(c, steel, f * (1.0 - smoothstep(0.0065, 0.0065 + px, r)));
        }
        vec3 hilPanels(vec3 c) {
            #ifdef USE_MAP
            float m = vMapUv.x * hilPanel.x, y = vWear.y, px = max(fwidth(m), fwidth(y)) + 1e-5, st = hilPanel.y;
            float edge = min(vAlong, 1.0 - vAlong) * hilPanel.z, j = st > 0.0 ? abs(mod(m + st * 0.5, st) - st * 0.5) : 9.0;
            float gap = min(j, edge), f = clamp(0.007 / px, 0.0, 1.0);
            c *= 1.0 - 0.72 * f * (1.0 - smoothstep(0.0022, 0.0034 + px, gap));
            c += 0.10 * f * (1.0 - smoothstep(0.0, 0.0015 + px, abs(gap - 0.0065)));
            float B = hilPanel.w;
            if (px < 0.03) {
                if (y > B) { if (st > 0.0) { float h = y < B + 0.34 ? B + 0.10 : y < 0.84 ? 0.66 : 1.03; hilScrew(c, vec2(gap - 0.05, y - h), px); } }
                else { float k = B > 0.12 ? (y < B * 0.5 ? 0.04 : B - 0.032) : B * 0.5; hilScrew(c, vec2(mod(m + 0.25, 0.5) - 0.25 + 0.11, y - k), px); }
                c *= 1.0 - 0.30 * clamp(0.02 / px, 0.0, 1.0) * smoothstep(B + 0.022, B, y) * step(B, y);
            }
            #endif
            return c;
        }
`;
    const uWear = { value: null };
    // panel { scale: metri per unità di coordinata, step: passo dei giunti, len: lunghezza del tratto, kick: altezza dello zoccolo }
    function wear(mat, panel) {
        if (mat.userData.boardWear) return mat;
        mat.userData.boardWear = true;
        if (!uWear.value) {
            const t = uWear.value = new THREE.TextureLoader().load('assets/textures/common/board_wear.png');
            t.wrapS = THREE.RepeatWrapping;
            t.anisotropy = 8;
        }
        mat.onBeforeCompile = sh => {
            sh.uniforms.hilWear = uWear;
            if (panel) sh.uniforms.hilPanel = { value: new THREE.Vector4(panel.scale, panel.step, panel.len, panel.kick) };
            sh.vertexShader = 'attribute vec2 aWear;\nvarying vec2 vWear;\nvarying float vAlong;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvWear = aWear;\n\tvAlong = uv.x;');
            sh.fragmentShader = 'uniform sampler2D hilWear;\nvarying vec2 vWear;\nvarying float vAlong;\nfloat hilGrime;\n' + sh.fragmentShader
                .replace('void main() {', (panel ? PANEL_GLSL : '') + 'void main() {')
                .replace('#include <map_fragment>', `#include <map_fragment>
                {
                    vec2 wuv = vec2(vWear.x / 9.2, vWear.y / 1.15);
                    vec3 w = texture2D(hilWear, wuv).rgb;
                    vec3 w2 = texture2D(hilWear, vec2(0.37 - wuv.x * 0.71, wuv.y)).rgb;
                    float rubber = max(w.r, w2.r * 0.8), scratch = max(w.g, w2.g * 0.7);
                    hilGrime = max(w.b, w2.b * 0.8);
                    #ifdef HIL_BACK
                        rubber *= 0.08; scratch *= 0.35;     // dietro non arrivano i dischi: solo polvere
                    #endif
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
                        #ifdef HIL_PANEL
                            c = hilPanels(c);
                        #endif
                        diffuseColor.rgb = mix(c, vec3(0.025, 0.024, 0.026), min(1.0, rubber * 1.15) * 0.88);
                    #endif
                }`)
                .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n\troughnessFactor = min(1.0, roughnessFactor + hilGrime * 0.25);');
        };
        if (mat.transparent) mat.defines = Object.assign(mat.defines || {}, { HIL_CLEAR: '' });
        if (panel) mat.defines = Object.assign(mat.defines || {}, { HIL_PANEL: '' });
        mat.customProgramCacheKey = () => panel ? 'hilBoardsPanel' : 'hilBoards';
        return mat;
    }

    const caps = {};
    function capMat(color) {
        return caps[color] || (caps[color] = wear(new THREE.MeshStandardMaterial({ color, roughness: 0.55 })));
    }

    let piece = 0;
    let frameMat = null;
    function build(pts, mat, arenaId, ends, gate) {
        const w0 = (piece++ * 3.37) % 9.2;                                    // ogni tratto comincia in un punto diverso dei segni
        const S = window.HIL_SURFACES, shadows = getActiveQualityPreset().shadows, low = getActiveQualityPreset().id === 'low';
        const frame = () => {
            if (!frameMat) {
                frameMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
                frameMat.defines = Object.assign(frameMat.defines || {}, { HIL_BACK: '' });
                wear(frameMat);
            }
            return frameMat;
        };
        if (mat.transparent && CLEAR_FRAME[arenaId]) {                        // la lastra sta sul filo interno, davanti al telaio
            const m = new THREE.Mesh(extrude(pts, [[0, 0.1], [0, HEIGHT - CAP + 0.01], [0.008, HEIGHT - CAP + 0.01], [0.008, 0.1]], true, false, w0), wear(S ? S.scratchBoard(mat) : mat));
            const f = new THREE.Mesh(backFrame(pts, ends, w0, CLEAR_FRAME[arenaId], !low, true), frame());
            f.name = 'board_cap';
            f.receiveShadow = f.castShadow = shadows;
            m.add(f);
            return m;
        }
        if (mat.transparent) {                                                // lastra trasparente: spessore e corrimano di sempre
            const m = new THREE.Mesh(extrude(pts, PANEL, true, ends, w0), wear(S ? S.scratchBoard(mat) : mat)), color = gate ? GATE_CAP[arenaId] : undefined;
            if (color !== undefined) {
                const cap = new THREE.Mesh(extrude(pts, RAIL, false, ends, w0), capMat(color));
                cap.name = 'board_cap';
                cap.receiveShadow = shadows;
                m.add(cap);
            }
            return m;
        }
        const kick = KICK[arenaId] || 0.18, len = pts[pts.length - 1].s, step = JOINT[arenaId] === undefined ? 2 : JOINT[arenaId];
        // nelle curve l'immagine si ripete 2,6 volte
        const skin = wear(S ? S.scratchBoard(mat) : mat, low ? null : { scale: ends ? STRIP : len / 2.6, step: ends ? step : step && len / 2.6, len, kick });
        const m = new THREE.Mesh(extrude(pts, front(kick), true, ends, w0), skin);
        const back = new THREE.Mesh(backFrame(pts, ends, w0, CAP_COLOR[arenaId] || (BLUE_CAP.has(arenaId) ? BLUE : GREY), !low, false, BACK[arenaId]), frame());
        back.name = 'board_cap';
        back.receiveShadow = back.castShadow = shadows;
        m.add(back);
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
