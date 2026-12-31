// --- src/graphics/Windows3D.js ---
// Finestre, vetrate e lucernari veri (modelli di src/graphics/Windows3DModel.js, tools/generate_windows3d.py).
//   HIL_WINDOWS.pane({ top, bottom, trees, glow })     vetro verso l'esterno: cielo (e profilo degli alberi), di giorno ci entra il sole, di sera è buio
//   HIL_WINDOWS.frames(group, pezzo, [[x, y, z, ry, sx, sz]], { color, metal, near, cell })     telai, colore k
(function () {
    'use strict';
    const maps = {};
    function view(o) {
        const key = [o.top, o.bottom, o.trees].join();
        if (maps[key]) return maps[key];
        const c = document.createElement('canvas'); c.width = 512; c.height = 256;
        const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
        gr.addColorStop(0, o.top); gr.addColorStop(1, o.bottom);
        g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
        if (o.trees) {                                                  // alberi lontani, sfocati dal vetro
            let a = 911; const r = () => ((a = (a * 16807) % 2147483647) / 2147483647);
            g.filter = 'blur(3px)'; g.fillStyle = o.trees;
            for (let i = 0; i < 60; i++) { const x = r() * 512, s = 14 + r() * 26, y = 236 - r() * 34; [-512, 0, 512].forEach(d => { g.beginPath(); g.ellipse(x + d, y, s, s * 0.9, 0, 0, 7); g.fill(); }); }
            g.fillRect(0, 226, 512, 30); g.filter = 'none';
        }
        const t = maps[key] = new THREE.CanvasTexture(c);
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
        if (window.HIL_LINEAR) t.colorSpace = THREE.SRGBColorSpace;
        return t;
    }
    function pane(o) {
        const t = view(o), m = new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: o.glow || 0.45, roughness: 0.25, side: THREE.DoubleSide });
        m.userData.sunWindow = true;            // finestra verso l'esterno: di giorno ci entra il sole (index.html)
        registerArenaNightHook(isNight => [m.color, m.emissive].forEach(c => c.set(isNight ? 0x10182a : 0xffffff)));
        return m;
    }
    function frames(group, piece, list, o = {}) {
        const k = new THREE.MeshStandardMaterial({ color: o.color != null ? o.color : 0xffffff, vertexColors: true, roughness: 0.5, metalness: o.metal != null ? o.metal : 0.25 });
        const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65 });
        const mats = list.map(([x, y, z, ry, sx, sz]) => new THREE.Matrix4().makeRotationY(ry || 0).scale(new THREE.Vector3(sx || 1, 1, sz || 1)).setPosition(x, y, z));
        return window.HIL_FITTINGS.place(group, piece, mats, { cell: o.cell || 14, near: o.near || 24, mats: { k, m } });
    }
    window.HIL_WINDOWS = { pane, frames };
})();
