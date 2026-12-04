// Palazzetto "roana": architettura caricata on demand da index.html (loadArenaModule).
// Script classico: usa THREE e gli helper globali definiti in index.html
// (loadFileTexture, getActiveQualityPreset, CIT_TEX, crowdMembers, mergeBeamGeometry, makeStadiumSeatGeometry, ...).
(function () {
    // =====================================================================
    // PALAROBEAN — ROANA (VI), casa della nazionale italiana. Palazzetto del ghiaccio dell'Altopiano dei
    // Sette Comuni con la pista per l'in-line: copertura reticolare spaziale gialla (due griglie di tubi
    // sfalsate di mezzo modulo con le diagonali, travi principali più grosse) e file di lampade tonde, pareti
    // color crema in basso con gli striscioni, pannelli di legno chiaro con le bandiere delle nazioni divisi da
    // lesene, fascia di finestre sotto il tetto (col tricolore sulla testata nord). Lato tribuna (-x): gradinata
    // in cemento con le panche di legno, prima fila di seggiolini gialli, ringhiera gialla e transenna grigia
    // verso la pista; sulla testata sud il box vetrato. Vetro dietro le porte, niente sopra le balaustre laterali.
    // Texture in assets/textures/roana/ (tools/generate_roana_textures.py); foto in assets/arenas/roana*.jpg.
    // =====================================================================
    function buildRoanaArchitecture(targetGroup) {
        const preset = getActiveQualityPreset();
        const lowQ = preset.id === 'low', highQ = preset.id === 'high';
        const T = 'assets/textures/roana/';
        const XL = -29, XR = 24.5, ZE = 42;      // pareti: lato tribuna (-x), lato panchine (+x), testate a z = ±ZE
        const Y_LOW = 3.4, Y_WOOD = 6.8, Y_WIN = 8.3;   // crema fino a 3,4 m, legno fino a 6,8, finestre fino a 8,3
        const Y_B = 8.5, Y_T = 10.2, Y_CEIL = 10.5;      // reticolare: griglia bassa, griglia alta, controsoffitto
        const CX = (XL + XR) / 2, LX = XR - XL;
        const V = (x, y, z) => new THREE.Vector3(x, y, z);
        const tmpM = new THREE.Matrix4();
        const std = (color, rough, metal) => new THREE.MeshStandardMaterial({ color, roughness: rough == null ? 0.7 : rough, metalness: metal || 0 });
        const tex = (f, rx, ry) => loadFileTexture(T + f, { wrap: true, repeat: [rx || 1, ry || 1] });

        const ceilGroup = new THREE.Group();
        targetGroup.add(ceilGroup);
        // la reticolare è bassa: con la camera sopra la griglia inferiore il tetto si nasconde
        arenaCeilingHide = { group: ceilGroup, y: Y_B - 0.2 };

        // ---------- 1. pareti: crema in basso, legno chiaro, fascia di finestre
        const lowMat = new THREE.MeshStandardMaterial({ map: tex('wall_low.jpg'), roughness: 0.85, side: THREE.DoubleSide });
        const woodMat = new THREE.MeshStandardMaterial({ map: tex('wall_wood.jpg'), roughness: 0.7, side: THREE.DoubleSide });
        const winMat = new THREE.MeshBasicMaterial({ map: tex('windows.jpg'), side: THREE.DoubleSide });
        winMat.userData.sunWindow = true;            // finestre verso l'esterno: di giorno ci entra il sole (index.html)
        const triMat = new THREE.MeshBasicMaterial({ map: tex('windows_tricolore.jpg'), side: THREE.DoubleSide });
        triMat.userData.sunWindow = true;
        const band = (mat, len, y0, y1, x, z, ry, uvW) => {
            const g = new THREE.PlaneGeometry(len, y1 - y0);
            const uv = g.attributes.uv;
            for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len / uvW, uv.getY(i));
            const m = new THREE.Mesh(g, mat);
            m.position.set(x, (y0 + y1) / 2, z);
            m.rotation.y = ry;
            targetGroup.add(m);
            return m;
        };
        // [lunghezza, x, z, rotazione] delle quattro pareti
        const walls = [[2 * ZE, XL, 0, Math.PI / 2], [2 * ZE, XR, 0, -Math.PI / 2], [LX, CX, -ZE, 0], [LX, CX, ZE, Math.PI]];
        walls.forEach(([len, x, z, ry], i) => {
            band(lowMat, len, 0, Y_LOW, x, z, ry, 4);
            band(woodMat, len, Y_LOW, Y_WOOD, x, z, ry, 6);
            band(i === 2 ? triMat : winMat, len, Y_WOOD, Y_WIN, x, z, ry, 6);
            band(lowMat, len, Y_WIN, Y_CEIL + 0.1, x, z, ry, 4);
        });
        // lesene color crema che dividono i pannelli di legno (lato panchine e testate)
        const pil = [];
        for (let z = -ZE + 7; z <= ZE - 7; z += 7) pil.push([V(XR - 0.2, 0, z), V(XR - 0.2, Y_WIN, z), 0.55]);
        for (let x = XL + 6; x <= XR - 4; x += 7) [-1, 1].forEach(s => pil.push([V(x, 0, s * (ZE - 0.2)), V(x, Y_WIN, s * (ZE - 0.2)), 0.55]));
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(pil), std(0xe8dfb4, 0.85)));
        // fascia di legno scuro sopra la crema (come nelle foto)
        const trim = [];
        walls.forEach(([len, x, z, ry]) => {
            const dx = Math.cos(ry) * len / 2, dz = -Math.sin(ry) * len / 2;
            trim.push([V(x - dx, Y_LOW, z - dz), V(x + dx, Y_LOW, z + dz), 0.12]);
        });
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(trim), std(0x7a5634, 0.7)));

        // ---------- 2. controsoffitto chiaro e copertura reticolare spaziale gialla
        const ceil = new THREE.Mesh(new THREE.PlaneGeometry(LX, 2 * ZE).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex('roof.jpg', LX / 4, 2 * ZE / 4), roughness: 0.8, side: THREE.DoubleSide }));
        ceil.position.set(CX, Y_CEIL, 0);
        ceilGroup.add(ceil);
        const M = lowQ ? 4.5 : highQ ? 3.0 : 3.6;            // modulo della reticolare
        const nx = Math.floor((LX - 1) / M), nz = Math.floor((2 * ZE - 1) / M);
        const x0 = CX - nx * M / 2, z0 = -nz * M / 2;
        const tubes = [], mains = [];
        const top = (i, j) => V(x0 + i * M, Y_T, z0 + j * M);
        const bot = (i, j) => V(x0 + (i + 0.5) * M, Y_B, z0 + (j + 0.5) * M);
        const MAIN_EVERY = 3;                                 // travi principali (più grosse) ogni 3 moduli lungo z
        for (let j = 0; j <= nz; j++) for (let i = 0; i < nx; i++) (j % MAIN_EVERY === 0 ? mains : tubes).push([top(i, j), top(i + 1, j), j % MAIN_EVERY === 0 ? 0.3 : 0.12]);
        for (let i = 0; i <= nx; i++) for (let j = 0; j < nz; j++) tubes.push([top(i, j), top(i, j + 1), 0.12]);
        for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
            const b = bot(i, j);
            if (i < nx - 1) tubes.push([b, bot(i + 1, j), j % MAIN_EVERY === 1 ? 0.22 : 0.14]);
            if (j < nz - 1) tubes.push([b, bot(i, j + 1), 0.14]);
            [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([a, c]) => tubes.push([b, top(i + a, j + c), 0.1]));
        }
        const yellow = std(0xf2c418, 0.45, 0.3);
        ceilGroup.add(new THREE.Mesh(mergeBeamGeometry(tubes), yellow));
        ceilGroup.add(new THREE.Mesh(mergeBeamGeometry(mains), yellow));
        // appoggi della reticolare sulle pareti lunghe (mensole gialle)
        const brackets = [];
        for (let j = 0; j <= nz; j += MAIN_EVERY) [XL + 0.3, XR - 0.3].forEach(x => brackets.push([V(x, Y_WIN - 0.4, z0 + j * M), V(x, Y_T, z0 + j * M), 0.32]));
        ceilGroup.add(new THREE.Mesh(mergeBeamGeometry(brackets), yellow));

        // ---------- 3. lampade tonde appese sotto la griglia bassa
        const lampSpots = [];
        for (let j = 1; j < nz; j += 2) for (let i = 1; i < nx - 1; i += 2) lampSpots.push(V(x0 + (i + 0.5) * M, Y_B - 0.35, z0 + (j + 0.5) * M));
        const lampMat = new THREE.MeshBasicMaterial({ color: 0xfffdf4 });
        const housing = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.38, 0.42, 0.16, 16), std(0xd8dade, 0.4, 0.5), lampSpots.length);
        const lens = new THREE.InstancedMesh(new THREE.CircleGeometry(0.34, 16).rotateX(Math.PI / 2), lampMat, lampSpots.length);
        const glowTex = loadFileTexture(CIT_TEX + 'glow.png');
        lampSpots.forEach((p, k) => {
            tmpM.makeTranslation(p.x, p.y, p.z); housing.setMatrixAt(k, tmpM);
            tmpM.makeTranslation(p.x, p.y - 0.09, p.z); lens.setMatrixAt(k, tmpM);
            if (!lowQ && k % 2 === 0) {
                const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff8e6, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
                spr.scale.set(2.2, 2.2, 1);
                spr.position.set(p.x, p.y - 0.35, p.z);
                ceilGroup.add(spr);
            }
        });
        housing.instanceMatrix.needsUpdate = true; lens.instanceMatrix.needsUpdate = true;
        ceilGroup.add(housing, lens);

        // ---------- 4. bandiere delle nazioni sui pannelli di legno, striscioni sulla fascia crema
        const fMats = {};
        const fMat = f => fMats[f] || (fMats[f] = (() => { const t = loadFileTexture(T + f); return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.14, roughness: 0.85, side: THREE.DoubleSide }); })());
        const hang = (f, w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), fMat(f)); m.position.set(x, y, z); m.rotation.y = ry || 0; targetGroup.add(m); };
        const FLAGS = ['italia', 'europa', 'svizzera', 'cechia', 'francia', 'germania', 'austria', 'ungheria', 'olanda', 'belgio', 'svezia', 'finlandia', 'danimarca', 'norvegia', 'polonia', 'irlanda', 'spagna', 'giappone'];
        let fk = 0;
        // lato panchine: una bandiera per pannello, fra una lesena e l'altra
        for (let z = -ZE + 3.5; z <= ZE - 3.5; z += 3.5) hang(`flag_${FLAGS[fk++ % FLAGS.length]}.jpg`, 1.7, 1.15, XR - 0.08, 5.2, z, -Math.PI / 2);
        // testate
        [-1, 1].forEach(s => { for (let x = XL + 3; x <= XR - 3; x += 3.5) hang(`flag_${FLAGS[fk++ % FLAGS.length]}.jpg`, 1.7, 1.15, x, 5.2, s * (ZE - 0.08), s < 0 ? 0 : Math.PI); });
        // sopra la tribuna, sulla parete del lato -x
        for (let z = -27; z <= 27; z += 4.5) hang(`flag_${FLAGS[fk++ % FLAGS.length]}.jpg`, 1.7, 1.15, XL + 0.08, 5.6, z, Math.PI / 2);
        hang('banner_nazionale.jpg', 6.0, 2.25, XR - 0.1, 2.0, -9, -Math.PI / 2);
        hang('banner_robean.jpg', 5.0, 1.56, XR - 0.1, 2.0, 12, -Math.PI / 2);
        hang('banner_robean.jpg', 5.6, 1.75, -6, 2.3, -ZE + 0.1, 0);
        hang('banner_nazionale.jpg', 5.0, 1.9, 8, 2.3, ZE - 0.1, Math.PI);

        // ---------- 5. tribuna (-x): gradinata in cemento, panche di legno, prima fila di seggiolini gialli
        const Z0 = -31, Z1 = 31, SL = Z1 - Z0;
        const X_FRONT = -22.4, STEP_D = 0.85, STEP_H = 0.42, TIERS = lowQ ? 5 : 7, FRONT_H = 0.9;
        const concrete = std(0xb9bbbd, 0.9);
        const wood = new THREE.MeshStandardMaterial({ map: getPhotorealisticPBRMaps().woodDiffuse, color: 0xe2b26a, roughness: 0.6 });
        const front = new THREE.Mesh(new THREE.BoxGeometry(0.3, FRONT_H, SL), concrete);
        front.position.set(X_FRONT, FRONT_H / 2, 0);
        targetGroup.add(front);
        const seatSpots = [], benchRows = [];
        for (let k = 0; k < TIERS; k++) {
            const h = FRONT_H + k * STEP_H, xa = X_FRONT - 0.15 - k * STEP_D;     // bordo anteriore del gradino
            const step = new THREE.Mesh(new THREE.BoxGeometry(STEP_D, h, SL), concrete);
            step.position.set(xa - STEP_D / 2, h / 2, 0);
            targetGroup.add(step);
            if (k === 0) { for (let z = Z0 + 0.5; z < Z1 - 0.3; z += 0.52) seatSpots.push(V(xa - 0.5, h, z)); }
            else {
                // panca: asse di legno su due sostegni gialli a ogni campata
                const plank = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, SL - 0.4), wood);
                plank.position.set(xa - 0.55, h + 0.42, 0);
                targetGroup.add(plank);
                benchRows.push({ xa, h });
            }
        }
        // sostegni gialli delle panche (un pezzo solo)
        const legs = [];
        benchRows.forEach(({ xa, h }) => { for (let z = Z0 + 0.4; z <= Z1 - 0.4; z += 2.4) legs.push([V(xa - 0.55, h, z), V(xa - 0.55, h + 0.4, z), 0.05]); });
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(legs), std(0xf2c418, 0.5, 0.3)));
        // seggiolini gialli a guscio, rivolti verso la pista (+x)
        const seats = new THREE.InstancedMesh(makeStadiumSeatGeometry({ seatH: 0.42, width: 0.44, facing: '+x' }), std(0xf6c91c, 0.45), seatSpots.length);
        seatSpots.forEach((p, i) => { tmpM.makeTranslation(p.x, p.y, p.z); seats.setMatrixAt(i, tmpM); });
        seats.instanceMatrix.needsUpdate = true;
        targetGroup.add(seats);
        // muro di fondo della gradinata e corridoio in alto
        const backX = X_FRONT - 0.15 - TIERS * STEP_D, topH = FRONT_H + TIERS * STEP_H;
        const back = new THREE.Mesh(new THREE.BoxGeometry(backX - XL, topH, 2 * ZE), concrete);
        back.position.set((XL + backX) / 2, topH / 2, 0);
        targetGroup.add(back);
        // ringhiera gialla sul fronte della tribuna e ai lati
        const ySteel = std(0xf2c418, 0.45, 0.35);
        const rail = [[V(X_FRONT, FRONT_H + 1.0, Z0), V(X_FRONT, FRONT_H + 1.0, Z1), 0.06], [V(X_FRONT, FRONT_H + 0.5, Z0), V(X_FRONT, FRONT_H + 0.5, Z1), 0.04]];
        for (let z = Z0; z <= Z1 + 0.01; z += 1.6) rail.push([V(X_FRONT, FRONT_H, z), V(X_FRONT, FRONT_H + 1.0, z), 0.04]);
        [Z0, Z1].forEach(z => rail.push([V(X_FRONT, FRONT_H + 1.0, z), V(backX, topH + 1.0, z), 0.06]));
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(rail), ySteel));
        // transenna grigia fra il corridoio e la pista (montanti e grigliato)
        const XF = -20.9;
        const fence = [[V(XF, 1.15, -33), V(XF, 1.15, 33), 0.04], [V(XF, 0.1, -33), V(XF, 0.1, 33), 0.04]];
        for (let z = -33; z <= 33.01; z += lowQ ? 0.6 : 0.3) fence.push([V(XF, 0.1, z), V(XF, 1.15, z), 0.018]);
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(fence), std(0x9aa0a6, 0.4, 0.6)));

        // ---------- 6. testate: box vetrato (sud), ingresso (nord)
        const box = new THREE.Mesh(new THREE.BoxGeometry(6, 2.6, 2.4), std(0xd9cfa0, 0.8));
        box.position.set(XL + 3.4, 4.6, ZE - 1.2);
        targetGroup.add(box);
        const boxGlass = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.6), new THREE.MeshBasicMaterial({ color: 0xe9f1f6 }));
        boxGlass.material.userData.sunWindow = true;
        boxGlass.position.set(XL + 3.4, 4.8, ZE - 2.42);
        boxGlass.rotation.y = Math.PI;
        targetGroup.add(boxGlass);
        const doorMat = std(0x3a3f46, 0.6, 0.2);
        [[-3, -ZE + 0.06, 0], [14, ZE - 0.06, Math.PI]].forEach(([x, z, ry]) => { const d = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.8), doorMat); d.position.set(x, 1.4, z); d.rotation.y = ry; targetGroup.add(d); });

        // ---------- 7. vetro dietro le porte (sopra le balaustre di fondo, nel tratto dritto)
        const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xe6f2fa, transparent: true, opacity: 0.18, roughness: 0.06, clearcoat: 0.8, depthWrite: false, side: THREE.DoubleSide });
        const frames = [];
        [-1, 1].forEach(s => {
            const z = s * (rinkLength / 2 + 0.05);
            const g = new THREE.Mesh(new THREE.BoxGeometry(24, 1.7, 0.03), glassMat);
            g.position.set(0, 1.15 + 0.85, z);
            targetGroup.add(g);
            for (let x = -12; x <= 12.01; x += 2) frames.push([V(x, 1.15, z), V(x, 2.85, z), 0.035]);
            frames.push([V(-12, 2.85, z), V(12, 2.85, z), 0.04]);
        });
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(frames), std(0xc8cdd2, 0.4, 0.6)));

        // ---------- 8. pavimento di servizio (corridoi attorno alla pista)
        const apron = new THREE.Mesh(new THREE.PlaneGeometry(LX, 2 * ZE), std(0x9aa3aa, 0.8));
        apron.rotation.x = -Math.PI / 2;
        apron.position.set(CX, -0.01, 0);
        targetGroup.add(apron);

        // ---------- 9. pubblico in tribuna, in piedi davanti a panche e seggiolini, rivolto alla pista (+x)
        const outfits = [0x1f5fd1, 0xf8fafc, 0x1f5fd1, 0x009b48, 0xce2b37, 0x141416, 0x1f5fd1, 0x4b5563];
        const jm = outfits.map(c => std(c, 0.65));
        const pantsM = std(0x1e293b, 0.8), handM = std(0xc99178, 0.6), hairM = std(0x2a1d14, 0.8);
        const fan = (x, y, z) => {
            const root = new THREE.Group();
            const mat = jm[Math.floor(Math.random() * jm.length)];
            [-0.11, 0.11].forEach(lz => { const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.07, 0.82, 7), pantsM); lg.position.set(0, 0.41, lz); root.add(lg); });
            const bodyPivot = new THREE.Group();
            bodyPivot.position.set(0, 0.82, 0);
            root.add(bodyPivot);
            const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.19, 0.55, 10), mat); torso.position.y = 0.27; bodyPivot.add(torso);
            const headGroup = new THREE.Group(); headGroup.position.y = 0.69;
            const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), getCrowdHeadPlaceholderMaterial());
            const hair = new THREE.Mesh(new THREE.SphereGeometry(0.148, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hairM); hair.position.x = -0.015;
            headGroup.add(head, hair); bodyPivot.add(headGroup);
            const arm = sz => { const ap = new THREE.Group(); ap.position.set(0, 0.48, sz); const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.42, 7), mat); sl.position.y = -0.21; const hd = new THREE.Mesh(new THREE.SphereGeometry(0.05, 7, 7), handM); hd.position.y = -0.44; ap.add(sl, hd); bodyPivot.add(ap); return ap; };
            const leftArmPivot = arm(-0.24), rightArmPivot = arm(0.24);
            root.position.set(x, y, z);
            root.rotation.y = (Math.random() - 0.5) * 0.4;      // 0 = guarda la pista (+x)
            const childLift = maybeMakeCrowdChild(root, headGroup, false);
            targetGroup.add(root);
            crowdMembers.push({ mesh: root, bodyPivot, headGroup, leftArmPivot, rightArmPivot, baseY: y + childLift, phase: Math.random() * Math.PI * 2, standing: true });
        };
        const keep = preset.crowdKeepRatio * crowdAttendanceScale();   // pubblico in base all'importanza della partita (index.html)
        seatSpots.forEach(p => { if (Math.random() < keep * 0.35) fan(p.x + 0.32, p.y, p.z); });
        benchRows.forEach(({ xa, h }) => { for (let z = Z0 + 0.6; z <= Z1 - 0.6; z += 0.75) if (Math.random() < keep * 0.3) fan(xa - 0.18, h, z + (Math.random() - 0.5) * 0.2); });
    }

    registerArenaBuilder('roana', buildRoanaArchitecture);
})();
