// PORTA DA HOCKEY (window.HIL_GOAL3D), dalla foto "model images/porta.jpg".
// Struttura (telaio rosso imbottito, base fasciata, ripiano, montante) dal modello di Tripo, alleggerita e portata alle misure
// del gioco; la rete è rifatta: una superficie semplice con lo stesso drappeggio e le maglie disegnate qui.
// Dati: src/game/Goal3DModel.js e assets/goal3d/goal.jpg (tools/generate_goal3d.py).
//   HIL_GOAL3D.create()      -> Group: origine a terra al centro della linea di porta, bocca verso +Z, pali a x = ±1,85
// Due mesh, con geometrie e materiali condivisi fra le due porte.
(function () {
    if (typeof THREE === 'undefined') return;
    const CELL = 0.06, TILE = 8;                                    // maglia della rete in metri; maglie per ripetizione della texture
    function decode(b64, Type) {
        const bin = atob(b64), u8 = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        return new Type(u8.buffer);
    }
    const srgb = t => { t.anisotropy = 8; if (THREE.ColorManagement.enabled) t.colorSpace = THREE.SRGBColorSpace; return t; };
    function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }

    function geometry(P, [lo, hi], uvScale) {
        const g = new THREE.BufferGeometry(), pos = Float32Array.from(decode(P.pos, Int16Array), q => lo + (q + 32768) / 65535 * (hi - lo));
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        g.setAttribute('uv', new THREE.BufferAttribute(P.nrm ? Float32Array.from(decode(P.uv, Uint16Array), q => q / 65535) : decode(P.uv, Float32Array).map(q => q * uvScale), 2));
        g.setIndex(new THREE.BufferAttribute(decode(P.index, Uint16Array), 1));
        if (P.nrm) g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(decode(P.nrm, Int8Array), q => q / 127), 3)); else g.computeVertexNormals();
        if (!P.nrm) {                                               // rete: più sporca verso terra
            const c = new Float32Array(pos.length);
            for (let i = 0; i < pos.length; i += 3) {
                const low = Math.pow(Math.max(0, 1 - pos[i + 1] / 0.75), 1.5), k = 1 - 0.32 * low + 0.05 * Math.sin(pos[i] * 5 + pos[i + 1] * 7);
                c[i] = k; c[i + 1] = k * (1 - 0.04 * low); c[i + 2] = k * (1 - 0.13 * low);
            }
            g.setAttribute('color', new THREE.BufferAttribute(c, 3));
        }
        return g;
    }
    // corda a maglie quadrate, un poco irregolare: écru ingrigito dall'uso, non bianco
    function netMap() {
        const S = 512, q = S / TILE, [c, x] = canvas(S, S); x.lineCap = 'butt';
        const cord = (w, col, off) => {
            x.strokeStyle = col; x.lineWidth = w; x.beginPath();
            for (let i = 0; i <= TILE; i++) for (const flip of [0, 1]) for (let k = 0; k <= 16; k++) {
                const t = k / 16 * S, o = i * q + Math.sin(t / S * Math.PI * 4 + (i % TILE) * 1.7 + flip) * 2.4 + off;
                (k ? x.lineTo : x.moveTo).call(x, flip ? t : o, flip ? o : t);
            }
            x.stroke();
        };
        cord(8, '#989080', 0.8); cord(5.5, '#ddd5c1', -0.4);
        for (let i = 0; i <= TILE; i++) for (let j = 0; j <= TILE; j++) {      // nodi
            const a = i * q + Math.sin(j / TILE * Math.PI * 4 + (i % TILE) * 1.7) * 2.4, b = j * q + Math.sin(i / TILE * Math.PI * 4 + (j % TILE) * 1.7 + 1) * 2.4;
            x.fillStyle = '#c2b9a4'; x.beginPath(); x.arc(a, b, 6, 0, 7); x.fill();
        }
        // macchie: solo sulla corda, i buchi restano vuoti
        let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        x.globalCompositeOperation = 'source-atop';
        for (let i = 0; i < 70; i++) { x.fillStyle = rnd() < 0.7 ? 'rgba(84,72,54,.20)' : 'rgba(226,220,204,.25)'; x.beginPath(); x.arc(rnd() * S, rnd() * S, 10 + rnd() * 38, 0, 7); x.fill(); }
        x.globalCompositeOperation = 'source-over';
        const t = srgb(new THREE.CanvasTexture(c)); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
    }

    let parts = null;
    function create() {
        const D = window.HIL_GOAL3D_DATA;
        if (!parts) {
            const map = srgb(new THREE.TextureLoader().load('assets/goal3d/goal.jpg')), linear = !!window.HIL_LINEAR;
            parts = {
                frame: [geometry(D.frame, D.range), linear       // con i riflessi (Alta e Ultra) lo strato lucido della similpelle
                    ? new THREE.MeshPhysicalMaterial({ map, roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.16 })
                    : new THREE.MeshStandardMaterial({ map, roughness: 0.4 })],
                net: [geometry(D.net, D.range, 1 / CELL / TILE), new THREE.MeshStandardMaterial({ map: netMap(), vertexColors: true, roughness: 0.95, transparent: true, alphaTest: 0.06, depthWrite: false, side: THREE.DoubleSide })]
            };
        }
        const root = new THREE.Group();
        for (const k in parts) {
            const m = new THREE.Mesh(...parts[k]); m.name = 'goal_' + k; m.castShadow = m.receiveShadow = k !== 'net'; root.add(m);
        }
        root.add(window.HIL_CONTACT.goal(parts.frame[0]));      // ombra di contatto sotto pali e base
        return root;
    }
    window.HIL_GOAL3D = { create };
})();
