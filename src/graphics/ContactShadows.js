// Ombre di contatto: macchie scure sfumate a filo del pavimento, che ancorano a terra giocatori, portieri, arbitri e porte.
// Funzionano in ogni qualità grafica, anche dove le ombre dinamiche sono spente (Bassa).
//   HIL_CONTACT.person(root, isGoalie)   macchia sotto una persona: figlia di root, ma sempre piatta sul pavimento
//   HIL_CONTACT.evenOut(materiale)      stessa intensità con e senza la resa in luce lineare
//   HIL_CONTACT.goal(geometry)           macchia lungo la base della porta, ricavata dai vertici vicini a terra
(function () {
    'use strict';
    const Y = 0.012;                                   // sopra la pista, sotto le ruote
    const material = map => evenOut(new THREE.MeshBasicMaterial({ map, color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    // Con Ultra e con la profondità di campo la scena si disegna in luce lineare e la resa filmica arriva dopo: la
    // stessa trasparenza scurirebbe molto meno che sullo schermo. Lì (niente TONE_MAPPING nello shader) si rinforza.
    function evenOut(mat) {
        if (!window.HIL_LINEAR) return mat;
        mat.onBeforeCompile = sh => {
            sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
                #ifndef TONE_MAPPING
                    gl_FragColor.a = 1.0 - pow(1.0 - min(gl_FragColor.a, 0.98), 2.3);
                #endif`);
        };
        mat.customProgramCacheKey = () => 'hilContact';
        return mat;
    }

    // Lo stesso per l'alone del disco, che ha il centro chiaro e il bordo scuro: in luce lineare il chiaro coprirebbe
    // troppo e lo scuro sparirebbe (e sul bianco è proprio il bordo a far trovare il disco)
    function evenOutHalo(mat) {
        if (!window.HIL_LINEAR) return mat;
        mat.onBeforeCompile = sh => {
            sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
                #ifndef TONE_MAPPING
                    {
                        float a = min(gl_FragColor.a, 0.98);
                        gl_FragColor.a = mix(1.0 - pow(1.0 - a, 2.3), pow(a, 1.7), clamp(dot(gl_FragColor.rgb, vec3(0.3333)), 0.0, 1.0));
                    }
                #endif`);
        };
        mat.customProgramCacheKey = () => 'hilHalo';
        return mat;
    }

    let blobGeo = null, blobMat = null;
    function personAssets() {
        if (blobMat) return;
        const c = document.createElement('canvas'); c.width = c.height = 128;
        const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
        // nucleo scuro sotto i pattini, poi un alone largo che si spegne senza bordo
        [[0, 0.72], [0.22, 0.6], [0.45, 0.33], [0.7, 0.11], [0.88, 0.025], [1, 0]].forEach(([p, a]) => g.addColorStop(p, `rgba(0,0,0,${a})`));
        x.fillStyle = g; x.fillRect(0, 0, 128, 128);
        blobMat = material(new THREE.CanvasTexture(c));
        blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    }

    // La matrice si calcola nel mondo: il corpo si piega e si inclina, l'ombra resta orizzontale. Se la persona è a
    // terra la macchia si allunga lungo il corpo.
    const up = new THREE.Vector3(), fwd = new THREE.Vector3(), pos = new THREE.Vector3();
    function layFlat() {
        const e = this.parent.matrixWorld.elements, k = Math.hypot(e[0], e[1], e[2]) || 1;
        up.set(e[4], e[5], e[6]).normalize(); fwd.set(e[8], 0, e[10]);
        const flat = Math.hypot(up.x, up.z), t = Math.min(1, Math.max(0, (flat - 0.55) / 0.35)), lying = t * t * (3 - 2 * t);
        if (lying > 0.5) fwd.set(up.x, 0, up.z);
        if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, 1);
        fwd.normalize();
        pos.set(e[12] + up.x * lying * 0.85 * k, e[13] * (1 - lying) + Y, e[14] + up.z * lying * 0.85 * k);
        const w = this.userData.w * k, l = (this.userData.l + lying * 1.1) * k;
        this.matrixWorld.set(fwd.z * w, 0, fwd.x * l, pos.x, 0, 1, 0, pos.y, -fwd.x * w, 0, fwd.z * l, pos.z, 0, 0, 0, 1);
        this.matrixWorldNeedsUpdate = false;
    }
    function person(root, isGoalie) {
        personAssets();
        const m = new THREE.Mesh(blobGeo, blobMat);
        m.name = 'contact_shadow'; m.renderOrder = 1; m.matrixAutoUpdate = false;
        m.userData.w = isGoalie ? 1.75 : 1.3; m.userData.l = isGoalie ? 1.4 : 1.3;
        m.updateMatrixWorld = layFlat;
        root.add(m);
        return m;
    }

    let goalPart = null;
    function goal(geometry) {
        if (!goalPart) {
            const p = geometry.attributes.position, pts = [], v = new THREE.Vector3(), seen = new Set();
            for (let i = 0; i < p.count; i++) {
                v.fromBufferAttribute(p, i);
                const key = Math.round(v.x * 40) + ',' + Math.round(v.z * 40);          // un punto ogni 2,5 cm basta
                if (v.y < 0.1 && !seen.has(key)) { seen.add(key); pts.push(v.x, v.z); }
            }
            let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
            for (let i = 0; i < pts.length; i += 2) { x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); z0 = Math.min(z0, pts[i + 1]); z1 = Math.max(z1, pts[i + 1]); }
            const PAD = 0.32; x0 -= PAD; x1 += PAD; z0 -= PAD; z1 += PAD;
            const W = 256, H = Math.max(16, Math.round(W * (z1 - z0) / (x1 - x0))), c = document.createElement('canvas'); c.width = W; c.height = H;
            const x = c.getContext('2d'), img = x.createImageData(W, H);
            for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
                const px = x0 + (i + 0.5) / W * (x1 - x0), pz = z0 + (j + 0.5) / H * (z1 - z0);
                let d = Infinity;
                for (let k = 0; k < pts.length; k += 2) { const a = pts[k] - px, b = pts[k + 1] - pz, q = a * a + b * b; if (q < d) d = q; }
                const f = Math.max(0, 1 - Math.sqrt(d) / (PAD * 0.95));
                img.data[(j * W + i) * 4 + 3] = 255 * 0.62 * Math.pow(f, 2.4);
            }
            x.putImageData(img, 0, 0);
            const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, Y * 0.7, (z0 + z1) / 2);
            goalPart = [g, material(new THREE.CanvasTexture(c))];
        }
        const m = new THREE.Mesh(...goalPart);
        m.name = 'goal_contact'; m.renderOrder = 1;
        return m;
    }
    window.HIL_CONTACT = { person, goal, evenOut, evenOutHalo };
})();
