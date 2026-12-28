// =====================================================================
// PORTIERE MODELLATO: maschera con gabbia, maglia larga, gambali, guantone, bloccatore, pattini in linea.
// Dati: src/game/Goalie3DModel.js, assets/goalie3d/ (tools/generate_characters3d.py). Motore: src/game/Player3D.js.
// La grafica è quella del gioco: maschera da src/game/GoalieMask.js, stili dei guanti da src/game/GoalieGloves.js,
// gambali come goaliePadTexture (index.html). Un'immagine sola per portiere (ART), una chiamata di disegno.
//
//   const g = HIL_GOALIE3D.create({ kit: 'cittadella_1', colors: { pants: '#dc2626', accent: '#dc2626' }, club: 'cittadella',
//                                   number: '1', name: 'BORTOLI', head: { face: 'm_asi_y' }, mask: 'flames', gloves: 'pro-red' });
//   const b = HIL_GOALIE3D.attach(root, pivots, opts);     // sui perni di un portiere di createSkater
//   HIL_GOALIE3D.gripPoint(b, new THREE.Vector3())         // dove la mano del bloccatore tiene il bastone (mondo)
// mask e gloves sono facoltativi: senza, li sceglie il gioco dal nome del portiere, come oggi.
// =====================================================================
(function () {
    const P3 = window.HIL_PLAYER3D, DATA = window.HIL_GOALIE3D_DATA;
    if (!P3 || !DATA) return;
    const ART = DATA.art;

    const styleOf = o => {
        const G = window.HIL_GOALIE_GLOVES;
        if (!G) return { id: 'none', base: '#f5f6f8', accent: '#1b1b1f', trim: '#1b1b1f', design: 'clean' };
        return o.gloves ? G.styleById(o.gloves) : G.pickStyle(o.name, o.club);
    };
    function maskArt(o) {
        const M = window.HIL_GOALIE_MASK;
        if (!M) return null;
        const g = M.build({ clubId: o.club, name: o.name, design: o.mask, logo: o.logo || null });
        let img = null;
        g.traverse(m => { if (!img && m.isMesh && m.material.map) img = m.material.map.image; });
        return img && { img, id: g.userData.maskDesign };
    }
    // gambale visto da davanti: due bande a V nel colore della squadra con filetti neri, punta nera, marchio sul lato esterno
    function paintPad(g, [x, y, w, h], accent, outerRight) {
        g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); g.scale(w / 256, h / 640);
        g.fillStyle = '#f4f5f7'; g.fillRect(0, 0, 256, 640);
        for (const k of [1, -1]) {
            g.save(); if (k < 0) { g.translate(256, 0); g.scale(-1, 1); }
            g.beginPath(); g.moveTo(18, -4); g.lineTo(64, -4); g.lineTo(142, 455); g.lineTo(114, 455); g.closePath();
            g.fillStyle = accent; g.fill(); g.lineWidth = 5; g.strokeStyle = '#111114'; g.stroke(); g.restore();
        }
        g.fillStyle = '#111114'; g.fillRect(0, 606, 256, 34);
        g.save(); g.translate(outerRight ? 236 : 20, 330); g.rotate(outerRight ? Math.PI / 2 : -Math.PI / 2);
        g.font = 'italic 900 27px "Arial Black", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BOREAL', 0, 0); g.restore();
        g.restore();
    }
    // tavola del bloccatore e paletta del guantone: disegni di GoalieGloves.js (STYLES[].design), con le scritte dritte
    function paintPlate(g, [x, y, w, h], S, text) {
        g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); g.scale(w / 256, h / 440);
        g.fillStyle = S.base; g.fillRect(0, 0, 256, 440); g.strokeStyle = g.fillStyle = S.accent; g.lineCap = 'round';
        const line = (lw, ...p) => { g.lineWidth = lw; g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(p[2], p[3], p[4], p[5]); g.stroke(); };
        if (S.design === 'lines') { line(14, 30, 420, 110, 200, 220, 30); line(8, 70, 420, 150, 230, 236, 90); }
        else if (S.design === 'chevron') { g.lineWidth = 24; for (const q of [150, 250]) { g.beginPath(); g.moveTo(0, q); g.lineTo(128, q - 70); g.lineTo(256, q); g.stroke(); } }
        else if (S.design === 'split') { g.beginPath(); g.moveTo(256, 0); g.lineTo(256, 440); g.lineTo(141, 440); g.lineTo(205, 0); g.fill(); }
        else if (S.design === 'retro') { g.lineWidth = 12; g.strokeRect(28, 28, 200, 384); g.lineWidth = 5; g.strokeRect(46, 46, 164, 348); }
        else { g.lineWidth = 4; g.strokeRect(24, 24, 208, 392); }
        g.strokeStyle = S.trim; g.lineWidth = 12; g.strokeRect(6, 6, 244, 428);
        if (text) {
            g.fillStyle = S.design === 'clean' ? '#6b7280' : S.accent; g.font = '900 40px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
            g.lineWidth = 10; g.strokeStyle = S.base; g.lineJoin = 'round'; g.strokeText(text, 128, 380); g.fillText(text, 128, 380);
        }
        g.restore();
    }

    function gear(o, lib) {
        const S = styleOf(o), M = maskArt(o), pants = (o.colors && o.colors.pants) || '#1a1a1d', accent = (o.colors && o.colors.accent) || pants;
        return lib.cached(['gear', S.id, M ? M.id : '', o.club, pants, accent, o.logo ? 1 : 0].join('|'), () => {
            const cv = document.createElement('canvas'), g = cv.getContext('2d');
            [cv.width, cv.height] = ART.size;
            const flat = (k, c) => { g.fillStyle = c; g.fillRect(...ART[k]); };
            if (M) g.drawImage(M.img, ...ART.mask); else flat('mask', '#f4f5f7');
            paintPad(g, ART.padL, accent, true); paintPad(g, ART.padR, accent, false);
            paintPlate(g, ART.blocker, S, 'HIL'); paintPlate(g, ART.cuff, S, null);
            flat('pants', pants); flat('white', '#f1f2f4'); flat('chrome', '#f3f5f8'); flat('glove', S.base); flat('dark', '#131316'); flat('trim', '#eef0f3');
            const art = new THREE.CanvasTexture(cv);
            art.anisotropy = 8;
            if (THREE.ColorManagement.enabled) art.colorSpace = THREE.SRGBColorSpace;
            const [cx, cy, cw, ch] = ART.chrome, box = new THREE.Vector4(cx / cv.width, 1 - (cy + ch) / cv.height, (cx + cw) / cv.width, 1 - cy / cv.height);
            const m = new THREE.MeshStandardMaterial({ map: lib.tex(lib.dir + 'gear.jpg', true), roughness: 0.55, side: THREE.DoubleSide });
            m.onBeforeCompile = sh => {
                Object.assign(sh.uniforms, { hilGearMask: { value: lib.tex(lib.dir + 'gear_mask.png') }, hilArtMap: { value: art }, hilChrome: { value: box }, hilGain: { value: THREE.ColorManagement.enabled ? 1.6 : 1.24 } });
                sh.vertexShader = 'attribute vec2 hilArt;\nvarying vec2 vHilArt;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHilArt = hilArt;');
                sh.fragmentShader = 'uniform sampler2D hilGearMask;\nuniform sampler2D hilArtMap;\nuniform vec4 hilChrome;\nuniform float hilGain;\nvarying vec2 vHilArt;\n' +
                    sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
float hilSteel = step(hilChrome.x, vHilArt.x) * step(vHilArt.x, hilChrome.z) * step(hilChrome.y, vHilArt.y) * step(vHilArt.y, hilChrome.w);
float hilShell = step(vHilArt.x, 0.499) * step(0.501, vHilArt.y);
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * texture2D(hilArtMap, vHilArt).rgb * hilGain, texture2D(hilGearMask, vMapUv).r);
if (!gl_FrontFacing) diffuseColor.rgb *= 0.12;`)
                        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(roughnessFactor, 0.3, hilShell), 0.13, hilSteel);')
                        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 1.0, hilSteel);')
                        // gabbia: acciaio lucido. Senza mappa d'ambiente (qualità bassa e media) il metallo non avrebbe nulla da
                        // riflettere: luci del soffitto, fascia scura all'orizzonte e pista si calcolano dalla direzione riflessa
                        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
#ifndef USE_ENVMAP
if (hilSteel > 0.5) {
    vec3 hilR = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
    float hilSide = 0.5 + 0.5 * sin(5.0 * atan(hilR.x, hilR.z) + 0.8);
    totalEmissiveRadiance += diffuseColor.rgb * (mix(vec3(0.42, 0.45, 0.50), vec3(0.16, 0.17, 0.19), smoothstep(-0.7, 0.0, hilR.y)) + vec3(0.42) * hilSide * hilSide * (1.0 - abs(hilR.y)) + vec3(0.85, 0.87, 0.90) * smoothstep(0.1, 0.55, hilR.y));
}
#endif`);
            };
            m.customProgramCacheKey = () => 'hilGoalie3DGear';
            m.userData.art = art;
            return m;
        });
    }

    // ---------- polsi: nella posa d'attesa del gioco (setSkaterHockeyReadyPose) il guantone è aperto verso il tiratore con
    // le dita in su, la tavola del bloccatore guarda avanti. Direzioni della mano nel suo perno, dalla posa a T:
    // dita -Y; tasca del guantone -Z; tavola del bloccatore BOARD
    const V = (x, y, z) => new THREE.Vector3(x, y, z), BOARD = V(0.82, -0.14, 0.55).normalize();
    const basis = (f, n) => { const y = f.clone().normalize(), z = n.clone().addScaledVector(y, -n.dot(y)).normalize(); return new THREE.Matrix4().makeBasis(V(0, 0, 0).crossVectors(y, z), y, z); };
    function wrist(arm, elbow, body, fingers, normal, localNormal) {
        const q = new THREE.Quaternion(), e = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
        q.multiply(e(...body)).multiply(e(...arm)).multiply(e(...elbow));
        const world = basis(fingers, normal).multiply(basis(V(0, -1, 0), localNormal).transpose());
        return q.invert().multiply(new THREE.Quaternion().setFromRotationMatrix(world));
    }
    const hands = {
        L: wrist([0.35, -0.3, -0.75], [0.9, 0.5, 0], [-0.2, 0, 0], V(-0.62, 0.42, -0.66), V(0.1, 0.15, -1), V(0, 0, -1)),
        R: wrist([0.08, 0.15, 0.3], [0.55, 0, 0], [-0.2, 0, 0], V(0.05, -0.86, -0.5), V(0.1, 0.35, -1), BOARD)
    };
    const GRIP = V(-0.055, -0.115, 0.0);                    // centro del pugno nel perno del polso destro

    window.HIL_GOALIE3D = Object.assign(P3.define(DATA, {
        dir: 'assets/goalie3d/', prefix: 'goalie3d_', helmets: null, gear, hands, apart: true,
        rest: { head: 0.72, shoulder: 0.31, elbow: 0.26, knee: 0.35, skate: 0.37 }
    }), { wrist: hands, grip: GRIP, gripPoint: (g, out) => g.hands.R.localToWorld(out.copy(GRIP)) });
})();
