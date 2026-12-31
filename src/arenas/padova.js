// Palazzetto "padova": architettura caricata on demand da index.html (loadArenaModule).
// Script classico: usa THREE e gli helper globali definiti in index.html
// (loadFileTexture, getActiveQualityPreset, CIT_TEX, crowdMembers, mergeBeamGeometry, ...).
(function () {
    // =====================================================================
    // PALARACITI — IMPIANTO POLIFUNZIONALE FILIPPO RACITI, PADOVA (casa dei Ghosts Padova).
    // Grande sala rettangolare: tetto piano in lamiera grecata sorretto da un reticolo spaziale rosso con i fari
    // tondi appesi ai nodi e due lunghi teli bianchi stesi dentro. Fra il muro e il tetto gira una fascia alta:
    // policarbonato verde traslucido in qualche tratto, teli verde scuro nel resto. Muri in cemento beige con
    // pilastri e trave di coronamento; a ovest la tribuna (sei file di panche gialle) e, dietro i pilastri, la
    // passerella con i pannelli di ringhiera rossi, la tettoia ambrata e il telo scuro sul fondo; a est le
    // bocche rosse dell'aria a T e i cartelli LOCALI / OSPITI sopra le panchine. Pavimento verde attorno alla
    // pista azzurra, striscioni degli sponsor sulle testate.
    // Pezzi in Blender: tools/generate_padova3d.py (src/graphics/Padova3DModel.js). La sala vera è più bassa:
    // qui il reticolo sta a 12,9 m perché la telecamera di gioco (11,6 m) ci passi sotto.
    // Texture in assets/textures/padova/ (tools/generate_padova_textures.py).
    // =====================================================================
    function buildPadovaArchitecture(targetGroup) {
        const preset = getActiveQualityPreset();
        const lowQ = preset.id === 'low';
        const T = 'assets/textures/padova/';
        const XW = -33, XE = 26, ZN = -44, ZS = 44;
        const HW = 12.5, YB = 12.9, YT = 15.3;                      // cima dei muri, correnti inferiori e superiori del reticolo
        const ROWS = 6, DEPTH = 0.9, RISE = 0.45, FX = -21.6, Z0 = -32, Z1 = 32, AISLE = 1.3, AISLES = [-16, 0, 16];
        const GX0 = FX - ROWS * DEPTH, GY = ROWS * RISE;          // bordo e piano della passerella
        const W0 = GX0 - 0.4, CX = (W0 + XE) / 2, BAY = 8.8;      // filo del muro ovest, passo dei pilastri
        const FIT = window.HIL_FITTINGS;
        const at = (x, y, z, ry, sx, sy, sz) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ry || 0), V(sx || 1, sy || 1, sz || 1));
        const V = (x, y, z) => new THREE.Vector3(x, y, z);
        const std = (c, r, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r }, o || {}));
        // texture ripetuta in metri senza toccare la texture condivisa in cache: UV scalate
        const meterPlane = (mat, w, h, uw, uh) => {
            const g = new THREE.PlaneGeometry(w, h);
            const uv = g.attributes.uv;
            for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / uw, uv.getY(i) * h / uh);
            return new THREE.Mesh(g, mat);
        };
        const place = (m, x, y, z, rotY) => { m.position.set(x, y, z); m.rotation.y = rotY || 0; targetGroup.add(m); return m; };
        const box = (mat, w, h, d, x, y, z) => place(new THREE.Mesh(HIL_SURFACES.geo(w, h, d, mat), mat), x, y, z);

        // reticolo, tetto e fari: nascosti se una telecamera sale sopra le correnti inferiori
        const ceilGroup = new THREE.Group();
        targetGroup.add(ceilGroup);
        arenaCeilingHide = { group: ceilGroup, y: YB - 0.25 };

        // ---------- 1. reticolo spaziale rosso, un modulo per nodo inferiore
        const M = lowQ ? 4.45 : 2.97;
        const nx = Math.round((XE - W0) / M), nz = Math.round((ZS - ZN) / M);
        const mx = (XE - W0) / nx, mz = (ZS - ZN) / nz;
        const bot = (i, j) => V(W0 + (i + 0.5) * mx, YB, ZN + (j + 0.5) * mz);
        const mods = [];
        for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const b = bot(i, j); mods.push(at(b.x, b.y, b.z, 0, mx / 3, (YT - YB) / 2.4, mz / 3)); }
        FIT.place(ceilGroup, 'pd_reticolo', mods, { cell: 18, near: 11, mats: { k: std(0xa8323a, 0.5, { metalness: 0.2 }) } });

        // ---------- 2. tetto in lamiera grecata (sopra il reticolo) e teli bianchi stesi fra le aste
        const roofMat = new THREE.MeshStandardMaterial({ map: loadFileTexture(T + 'roof.jpg', { wrap: true }), color: 0xc6c6c0, emissive: 0x6a6860, emissiveIntensity: 0.32, roughness: 0.7, metalness: 0.15, side: THREE.DoubleSide });
        const roof = meterPlane(roofMat, XE - W0, ZS - ZN, 1.0, 4);
        roof.rotation.x = Math.PI / 2;
        roof.position.set(CX, YT + 0.12, 0);
        ceilGroup.add(roof);
        const veils = [];
        [CX - 9, CX + 9].forEach(x => { for (let k = 0; k < 14; k++) veils.push(at(x, YB + 1.75, ZN + 5 + (k + 0.5) * 78 / 14, Math.PI / 2, 78 / 14 / 6, 1, 1)); });
        FIT.place(ceilGroup, 'pd_velo', veils, { cell: 24, near: 10 });

        // ---------- 3. riflettori tondi, caldi, appesi ai nodi: cinque file lungo la sala, tre spenti come nelle foto
        const lampM = new THREE.MeshBasicMaterial({ color: 0xffe2b4, transparent: true, side: THREE.DoubleSide });   // transparent: tiene il modello di Padova (HIL_FITTINGS.lamps); la tinta calda li lascia accesi anche di giorno, come nelle foto
        const lamps = [], off = [];
        for (let a = 0; a < 5; a++) for (let b = 0; b < 8; b++) {
            const p = bot(Math.round((a + 0.5) * nx / 5 - 0.5), Math.round((b + 0.5) * nz / 8 - 0.5));
            ([12, 21, 33].includes(a * 8 + b) ? off : lamps).push(p);
        }
        const hang = p => at(p.x, p.y + 0.25, p.z, 0, 1.25, 1, 1.25);
        FIT.place(ceilGroup, 'pd_faro', lamps.map(hang), { cell: 18, near: 10, mats: { l: lampM } });
        FIT.place(ceilGroup, 'pd_faro', off.map(hang), { cell: 30, near: 10, mats: { l: std(0x7d7a72, 0.3) } });
        if (!lowQ) {
            const glowTex = loadFileTexture(CIT_TEX + 'glow.png');
            const halo = (c, o) => new THREE.SpriteMaterial({ map: glowTex, color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor });     // additivo, ma acceso anche di giorno (index.html spegne gli AdditiveBlending)
            const near = halo(0xfff0d0, 1), wide = halo(0xffb870, window.HIL_LINEAR ? 0.18 : 0.3);
            // la telecamera di gioco passa poco sotto i fari: da vicino gli aloni si spengono
            const halos = [[near, 1.7], [near, 4.4], [wide, 10]];
            lamps.forEach(p => {
                const lod = new THREE.LOD();
                lod.position.set(p.x, p.y - 0.8, p.z);
                [0, 4, 9, 14].forEach((dist, n) => {
                    const g = new THREE.Group();
                    halos.slice(0, n).forEach(([m, size]) => { const spr = new THREE.Sprite(m); spr.scale.set(size, size, 1); g.add(spr); });
                    lod.addLevel(g, dist);
                });
                ceilGroup.add(lod);
            });
        }

        // ---------- 4. muri in cemento beige a grandi pannelli, pilastri, trave di coronamento, filo rosso
        const concMat = new THREE.MeshStandardMaterial({ map: loadFileTexture(T + 'muro.jpg', { wrap: true }), color: 0xf4f0e6, roughness: 0.88, side: THREE.DoubleSide });
        const LY0 = 6.0, LY1 = 7.0;                                   // architrave sopra le aperture della tribuna
        place(meterPlane(concMat, ZS - ZN, HW, 4.4, 4), XE, HW / 2, 0, -Math.PI / 2);
        place(meterPlane(concMat, XE - W0, HW, 4.4, 4), CX, HW / 2, ZN, 0);
        place(meterPlane(concMat, XE - W0, HW, 4.4, 4), CX, HW / 2, ZS, Math.PI);
        place(meterPlane(concMat, ZS - ZN, HW - LY1, 4.4, 4), W0, (HW + LY1) / 2, 0, Math.PI / 2);
        const pil = HIL_SURFACES.material('concrete', 0xd2ccbe);
        const beamsZ = [[XE - 0.4, 0.8, HW - 0.5, 1.0], [W0 + 0.05, 0.8, HW - 0.5, 1.0], [W0 + 0.05, 0.75, (LY0 + LY1) / 2, LY1 - LY0]];
        beamsZ.forEach(([x, w, y, h]) => box(pil, w, h, ZS - ZN, x, y, 0));
        [ZN + 0.4, ZS - 0.4].forEach(z => box(pil, XE - W0, 1.0, 0.8, CX, HW - 0.5, z));
        const PZ = [];
        for (let k = -5; k <= 5; k++) PZ.push(Math.max(-43.6, Math.min(43.6, k * BAY)));
        PZ.forEach(z => { box(pil, 0.7, HW - 1, 0.8, XE - 0.35, (HW - 1) / 2, z); box(pil, 0.7, HW - 1, 0.8, W0 + 0.05, (HW - 1) / 2, z); });
        const PX = [];
        for (let k = 1; k < 6; k++) PX.push(W0 + k * (XE - W0) / 6);
        PX.forEach(x => { box(pil, 0.8, HW - 1, 0.7, x, (HW - 1) / 2, ZN + 0.35); box(pil, 0.8, HW - 1, 0.7, x, (HW - 1) / 2, ZS - 0.35); });
        // smussi fra pilastro e architrave
        const hs = new THREE.Shape(); hs.moveTo(0, 0); hs.lineTo(0.75, 0); hs.lineTo(0, -0.6); hs.lineTo(0, 0);
        const hg = new THREE.ExtrudeGeometry(hs, { depth: 0.6, bevelEnabled: false }); hg.translate(0, 0, -0.3);
        const haunch = new THREE.InstancedMesh(hg, new THREE.MeshStandardMaterial({ color: 0xbdb7a9, roughness: 0.9 }), PZ.length * 2 - 2);
        let hk = 0;
        PZ.forEach((z, i) => { if (i < PZ.length - 1) haunch.setMatrixAt(hk++, at(W0 + 0.05, LY0, z + 0.4, -Math.PI / 2)); if (i) haunch.setMatrixAt(hk++, at(W0 + 0.05, LY0, z - 0.4, Math.PI / 2)); });
        haunch.computeBoundingSphere();
        targetGroup.add(haunch);
        const line = [];
        [ZN + 0.04, ZS - 0.04].forEach(z => line.push([V(W0, 3.55, z), V(XE, 3.55, z), 0.05]));
        line.push([V(XE - 0.04, 3.9, ZN), V(XE - 0.04, 3.9, ZS), 0.05]);
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(line), std(0xa83238, 0.6)));

        // ---------- 4b. fascia alta fra muro e tetto: policarbonato verde nei tratti aperti, teli verde scuro negli altri
        const greenT = loadFileTexture(T + 'vetro_verde.jpg', { wrap: true });
        const green = new THREE.MeshStandardMaterial({ map: greenT, emissive: 0xffffff, emissiveMap: greenT, emissiveIntensity: 0.62, roughness: 0.5, side: THREE.DoubleSide });
        green.userData.sunWindow = true;            // finestra verso l'esterno: di giorno ci entra il sole (index.html)
        const CH = YT + 0.1 - HW, curtains = [], frames = [], slit = new THREE.MeshBasicMaterial({ color: 0xb4b6a6, side: THREE.DoubleSide });
        const band = (len, n, open, pos, ry) => {                     // pos(t) = punto a t metri dall'inizio del lato
            const w = len / n, runs = [];
            for (let k = 0; k < n; k++) {
                if (!open.includes(k)) { const [x, z] = pos((k + 0.5) * w); curtains.push(at(x, HW, z, ry, w / 4.4, (CH - 0.14) / 2.4, 1)); continue; }
                const last = runs[runs.length - 1];
                if (last && last[1] === k) last[1] = k + 1; else runs.push([k, k + 1]);
            }
            runs.forEach(([a, b]) => {
                const [x, z] = pos((a + b) / 2 * w);
                place(meterPlane(green, (b - a) * w, CH, 4.4, CH), x, HW + CH / 2, z, ry);
                for (let q = 0; q <= (b - a) * 2; q++) { const [px, pz] = pos((a + q / 2) * w); frames.push([V(px, HW, pz), V(px, HW + CH, pz), 0.07]); }
            });
            const [sx, sz] = pos(len / 2);
            place(new THREE.Mesh(new THREE.PlaneGeometry(len, 0.5), slit), sx + Math.sin(ry) * 0.02, HW + CH - 0.25, sz + Math.cos(ry) * 0.02, ry);
        };
        band(ZS - ZN, 20, [2, 3, 4, 5, 13, 14, 15, 16], t => [XE - 0.06, ZN + t], -Math.PI / 2);
        band(ZS - ZN, 20, [1, 2, 3, 16, 17, 18], t => [W0 + 0.06, ZN + t], Math.PI / 2);
        band(XE - W0, 12, [4, 5, 6, 7], t => [W0 + t, ZN + 0.06], 0);
        band(XE - W0, 12, [5, 6], t => [W0 + t, ZS - 0.06], Math.PI);
        FIT.place(targetGroup, 'pd_tenda', curtains, { cell: 24, near: 10 });
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(frames), std(0x2c4a38, 0.6)));

        // ---------- 5. pavimento verde attorno alla pista
        const apron = new THREE.Mesh(new THREE.PlaneGeometry(XE - W0, ZS - ZN), HIL_WALLS.floor(0x2f8a4c, 0.7));
        apron.rotation.x = -Math.PI / 2;
        apron.position.set(CX, -0.01, 0);
        targetGroup.add(apron);

        // ---------- 6. tribuna a ovest: sei file di panche giallo-arancio, scalette grigie anche alle estremità
        const riser = HIL_SURFACES.material('concrete', 0xbcb8ae), yellow = std(0xf09c14, 0.5), redMat = std(0xc81e24, 0.45, { metalness: 0.2 });
        const ZT0 = Z0 - AISLE, ZT1 = Z1 + AISLE, seatsM = [], halfSteps = [...AISLES, ZT0 + AISLE / 2, ZT1 - AISLE / 2];
        for (let r = 0; r < ROWS; r++) {
            const h = RISE * (r + 1), fx = FX - r * DEPTH;
            box(riser, DEPTH, h, ZT1 - ZT0, fx - DEPTH / 2, h / 2, 0);
            halfSteps.forEach(z => box(riser, DEPTH / 2, RISE / 2, AISLE, fx + DEPTH / 4, h - RISE * 0.75, z));
        }
        const cuts = [Z0, ...AISLES.flatMap(z => [z - AISLE / 2, z + AISLE / 2]), Z1];
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < cuts.length; c += 2) {
            const len = cuts[c + 1] - cuts[c], n = Math.round(len / 3.6);           // assi lunghe con una fessura fra l'una e l'altra
            for (let k = 0; k < n; k++) seatsM.push(at(FX - r * DEPTH - 0.44, RISE * (r + 1), cuts[c] + (k + 0.5) * len / n, Math.PI / 2, len / n / 2.4, 1, 1));
        }
        FIT.place(targetGroup, 'pd_panca', seatsM, { cell: 16, near: 11, cast: true, mats: { k: yellow } });
        HIL_TERRACE.steps(targetGroup, { front: FX, y: RISE, d: DEPTH, rise: RISE, n: ROWS, v0: ZT0, v1: ZT1, aisles: AISLES, w: AISLE });
        // passerella dietro i pilastri: piano, fondo in telo scuro con le finestrelle, tettoia ambrata in pendenza
        const LENP = ZS - ZN - 0.2, RY0 = 5.95, RY1 = 5.0;
        box(riser, GX0 - XW, GY, LENP, (GX0 + XW) / 2, GY / 2, 0);
        const tarp = std(0x16241f, 0.85, { side: THREE.DoubleSide });
        place(new THREE.Mesh(new THREE.PlaneGeometry(LENP, RY1 - GY + 0.3), tarp), XW, (GY + RY1) / 2, 0, Math.PI / 2);
        [ZN + 0.1, ZS - 0.1].forEach(z => place(new THREE.Mesh(new THREE.PlaneGeometry(W0 - XW, RY0 - GY), concMat), (W0 + XW) / 2, (GY + RY0) / 2, z, 0));
        const folds = [];
        for (let k = 0; k < 20; k++) folds.push(at(XW + 0.02, GY, ZN + 0.1 + (k + 0.5) * LENP / 20, Math.PI / 2, LENP / 20 / 4.4, (RY1 - GY) / 2.4, 1));
        FIT.place(targetGroup, 'pd_tenda', folds, { cell: 24, near: 10 });
        const amberT = loadFileTexture(T + 'tettoia.jpg', { wrap: true });
        const amber = new THREE.MeshStandardMaterial({ map: amberT, emissive: 0xffffff, emissiveMap: amberT, emissiveIntensity: 0.42, roughness: 0.6, side: THREE.DoubleSide });
        const slope = Math.atan2(RY0 - RY1, W0 - XW), canopy = meterPlane(amber, LENP, Math.hypot(W0 - XW, RY0 - RY1), 3.2, 2.4);
        canopy.matrixAutoUpdate = false;
        canopy.matrix.makeBasis(V(0, 0, 1), V(Math.cos(slope), Math.sin(slope), 0), V(-Math.sin(slope), Math.cos(slope), 0)).setPosition((W0 + XW) / 2, (RY0 + RY1) / 2 + 0.12, 0);
        targetGroup.add(canopy);
        const ribs = [];
        for (let z = ZN + 1.1; z < ZS; z += 2.2) ribs.push([V(XW, RY1, z), V(W0, RY0, z), 0.09]);
        [0.25, 0.6].forEach(t => ribs.push([V(XW + (W0 - XW) * t, RY1 + (RY0 - RY1) * t + 0.07, ZN + 0.1), V(XW + (W0 - XW) * t, RY1 + (RY0 - RY1) * t + 0.07, ZS - 0.1), 0.07]));
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(ribs), std(0x5a2322, 0.6)));
        const pane = new THREE.MeshStandardMaterial({ color: 0xdfe8ea, emissive: 0xcfdcdf, emissiveIntensity: 0.5, roughness: 0.3 });
        pane.userData.sunWindow = true;             // finestra verso l'esterno: di giorno ci entra il sole (index.html)
        FIT.place(targetGroup, 'pd_finestra', [-39.6, -22, -4.4, 13.2, 30.8].map(z => at(XW + 0.2, GY + 1.05, z - 1.2, Math.PI / 2)), { cell: 100, near: 12, mats: { k: redMat, v: pane } });
        // pannelli di ringhiera rossi, uno accanto all'altro, aperti dove sbocca una scaletta
        const panels = [], nP = 42, pw = LENP / nP;
        for (let k = 0; k < nP; k++) { const z = -LENP / 2 + (k + 0.5) * pw; if (!halfSteps.some(a => Math.abs(z - a) < pw / 2 + 0.05)) panels.push(at(GX0 - 0.04, GY, z, Math.PI / 2, (pw - 0.08) / 1.9, 1, 1)); }
        FIT.place(targetGroup, 'pd_ringhiera', panels, { cell: 18, near: 12, cast: true, mats: { k: redMat } });
        // corrimano delle scalette: rossi, bianco quello centrale
        const slant = z => [V(FX, RISE + 0.9, z), V(GX0 + DEPTH, GY + 0.9, z), 0.05];
        HIL_TERRACE.rail(targetGroup, [[[-16, 16].map(z => slant(z - AISLE / 2)), redMat], [[-1, 1].map(s => slant(s * AISLE / 2)), std(0xe9e6de, 0.5)]]);

        // ---------- 7. lato est: bocche rosse dell'aria a T sotto la trave, spalliere
        FIT.place(targetGroup, 'pd_condotto', [-22, -4.4, 13.2, 30.8].map(z => at(XE, 5.75, z, -Math.PI / 2)), { cell: 12, near: 16, cast: true, mats: { k: std(0xb8242a, 0.45, { metalness: 0.15 }) } });
        const wood = std(0xc89a5c, 0.6);
        const wallBars = (x, z0, rot) => {
            const bars = [];
            for (let k = 0; k <= 4; k++) { const z = z0 + k * 0.9; bars.push([V(0, 0, z), V(0, 2.6, z), 0.08]); }
            for (let y = 0.3; y <= 2.5; y += 0.16) bars.push([V(0, y, z0), V(0, y, z0 + 3.6), 0.035]);
            const m = new THREE.Mesh(mergeBeamGeometry(bars), wood);
            m.position.set(x, 0, 0); m.rotation.y = rot || 0;
            targetGroup.add(m);
        };
        wallBars(XE - 0.15, 27.2);
        wallBars(XE - 0.15, -31);

        // ---------- 8. striscioni, cartelli e uscite
        const bMats = {};
        const bMat = f => bMats[f] || (bMats[f] = (() => { const t = loadFileTexture(T + f); return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.12, roughness: 0.85, side: THREE.DoubleSide }); })());
        const banner = (f, w, h, x, y, z, rotY) => place(new THREE.Mesh(new THREE.PlaneGeometry(w, h), bMat(f)), x, y, z, rotY);
        const E = -Math.PI / 2;
        banner('banner_ghosts.jpg', 7.0, 2.0, XE - 0.1, 4.6, 4.4, E);                // sopra le panchine
        banner('sign_locali.jpg', 2.4, 0.6, XE - 0.1, 3.3, -10.8, E);
        banner('sign_ospiti.jpg', 2.4, 0.6, XE - 0.1, 3.3, 10.8, E);
        banner('banner_coppa.jpg', 4.2, 1.65, XE - 0.1, 2.6, -22, E);
        banner('banner_coppa.jpg', 4.2, 1.65, XE - 0.1, 2.6, 22, E);
        // testata sud: sponsor (foto della premiazione)
        const S = Math.PI, zs = ZS - 0.76;          // davanti ai pilastri
        banner('banner_panasonic.jpg', 7.0, 1.6, -11, 4.6, zs, S);
        banner('banner_4clima.jpg', 5.0, 1.55, -11.5, 2.8, zs, S);
        banner('banner_forclima.jpg', 5.6, 1.5, -2, 4.4, zs, S);
        banner('banner_advertendo.jpg', 3.6, 1.05, -4.5, 2.7, zs, S);
        banner('banner_4elettro.jpg', 3.2, 1.36, 8, 4.4, zs, S);
        banner('banner_bedeschi.jpg', 3.4, 0.98, 3, 2.7, zs, S);
        // testata nord: Coppa Italia e i Ghosts ai lati del tabellone
        banner('banner_coppa.jpg', 4.2, 1.65, -12, 2.8, ZN + 0.76, 0);
        banner('banner_coppa.jpg', 4.2, 1.65, 12, 2.8, ZN + 0.76, 0);
        banner('banner_ghosts.jpg', 5.6, 1.6, -9, 6.6, ZN + 0.76, 0);
        // porte d'uscita rosse sulle testate
        [[-23, ZN + 0.06, 0], [13, ZN + 0.06, 0], [-23, ZS - 0.06, S], [13, ZS - 0.06, S]].forEach(([x, z, ry]) => HIL_DOORS.add(targetGroup, { x, z, ry, w: 1.9, color: 0xb01c22 }));

        // ---------- 9. pubblico: seduto sui gradoni e in piedi sulla passerella
        const outfits = [0x161616, 0xc8102e, 0xf8fafc, 0x6b7280, 0x1e3a8a, 0x7c2d12, 0x374151, 0x5c1a24];
        const jm = outfits.map(c => std(c, 0.65));
        const pantsM = std(0x1e293b, 0.8), handM = std(0xc99178, 0.6), hairM = std(0x2a1d14, 0.8);
        const fan = (x, y, z, seated) => {
            const root = new THREE.Group();
            const mat = jm[Math.floor(Math.random() * jm.length)];
            const bodyPivot = new THREE.Group();
            if (seated) {
                [-0.11, 0.11].forEach(lz => {
                    const th = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.072, 0.36, 7), pantsM); th.rotation.z = Math.PI / 2; th.position.set(0.14, 0.36, lz);
                    const cf = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.062, 0.38, 7), pantsM); cf.position.set(0.3, 0.19, lz);
                    root.add(th, cf);
                });
                bodyPivot.position.set(-0.04, 0.38, 0);
            } else {
                [-0.11, 0.11].forEach(lz => { const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.07, 0.82, 7), pantsM); lg.position.set(0, 0.41, lz); root.add(lg); });
                bodyPivot.position.set(0, 0.82, 0);
            }
            root.add(bodyPivot);
            const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.19, 0.55, 10), mat); torso.position.y = 0.27; bodyPivot.add(torso);
            const headGroup = new THREE.Group(); headGroup.position.y = 0.69;
            const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), getCrowdHeadPlaceholderMaterial());
            const hair = new THREE.Mesh(new THREE.SphereGeometry(0.148, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hairM); hair.position.x = -0.015;
            headGroup.add(head, hair); bodyPivot.add(headGroup);
            const arm = sz => { const ap = new THREE.Group(); ap.position.set(0, 0.48, sz); const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.42, 7), mat); sl.position.y = -0.21; const hd = new THREE.Mesh(new THREE.SphereGeometry(0.05, 7, 7), handM); hd.position.y = -0.44; ap.add(sl, hd); bodyPivot.add(ap); return ap; };
            const leftArmPivot = arm(-0.24), rightArmPivot = arm(0.24);
            root.position.set(x, y, z);
            root.rotation.y = Math.atan2(z, 40) * 0.3 + (Math.random() - 0.5) * 0.2;
            const childLift = maybeMakeCrowdChild(root, headGroup, seated);
            targetGroup.add(root);
            crowdMembers.push({ mesh: root, bodyPivot, headGroup, leftArmPivot, rightArmPivot, baseY: y + childLift, phase: Math.random() * Math.PI * 2, standing: !seated });
        };
        const keep = preset.crowdKeepRatio * crowdAttendanceScale();   // pubblico in base all'importanza della partita (index.html)
        for (let r = 0; r < ROWS; r++) {
            const h = RISE * (r + 1), fx = FX - r * DEPTH;
            for (let z = Z0 + 0.6; z <= Z1 - 0.6; z += 0.66) {
                if (AISLES.some(a => Math.abs(z - a) < 0.95)) continue;          // scalette
                HIL_STANDS.offer(keep * (0.74 - r * 0.04), fan, fx - 0.62, h, z + (Math.random() - 0.5) * 0.12, true);
            }
        }
        for (let z = -38; z <= 38; z += 0.8) if (!PZ.some(p => Math.abs(p - z) < 0.95)) HIL_STANDS.offer(keep * 0.35, fan, GX0 - 0.45 + (Math.random() - 0.5) * 0.2, GY, z + (Math.random() - 0.5) * 0.2, false);
    }

    registerArenaBuilder('padova', buildPadovaArchitecture);
})();
